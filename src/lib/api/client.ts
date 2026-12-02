// Typed client for the Batchlight verification API. Until
// NEXT_PUBLIC_BATCHLIGHT_API_URL is set, the client reports itself as not
// configured and makes no request: there is no fallback or simulated result.

import { parseVerifyResponse } from "./parse";
import type { VerifyRequest, VerifyResponse } from "./types";

export type VerifyOutcome =
  | { kind: "ok"; response: VerifyResponse }
  | { kind: "not_configured" }
  | { kind: "aborted" }
  | { kind: "timeout" }
  | { kind: "network_error"; message: string }
  | { kind: "http_error"; status: number; detail: string | null }
  | { kind: "invalid_response"; issues: string[] };

export interface VerifyClient {
  readonly configured: boolean;
  verify(request: VerifyRequest, options?: { signal?: AbortSignal }): Promise<VerifyOutcome>;
}

export interface VerifyClientOptions {
  /** Base URL including the version prefix, e.g. "http://localhost:8000/v1". */
  baseUrl: string | null | undefined;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}

export function normaliseBaseUrl(raw: string | null | undefined): string | null {
  const v = raw?.trim();
  if (!v) return null;
  try {
    const u = new URL(v);
    if (u.protocol !== "http:" && u.protocol !== "https:") return null;
    return u.toString().replace(/\/+$/, "");
  } catch {
    return null;
  }
}

async function problemDetail(res: Response): Promise<string | null> {
  try {
    const body: unknown = await res.json();
    if (body && typeof body === "object") {
      const d = (body as Record<string, unknown>).detail ?? (body as Record<string, unknown>).title;
      if (typeof d === "string") return d.slice(0, 300);
    }
  } catch {
    // Not JSON; ignore.
  }
  return null;
}

export function createVerifyClient({ baseUrl, fetchImpl, timeoutMs = 15000 }: VerifyClientOptions): VerifyClient {
  const base = normaliseBaseUrl(baseUrl);
  return {
    configured: base !== null,
    async verify(request, options = {}) {
      if (!base) return { kind: "not_configured" };
      const doFetch = fetchImpl ?? globalThis.fetch.bind(globalThis);
      const ctrl = new AbortController();
      let timedOut = false;
      const timer = setTimeout(() => {
        timedOut = true;
        ctrl.abort();
      }, timeoutMs);
      const onAbort = () => ctrl.abort();
      options.signal?.addEventListener("abort", onAbort, { once: true });
      try {
        const res = await doFetch(`${base}/verify`, {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify(request),
          signal: ctrl.signal,
          credentials: "omit",
          cache: "no-store",
        });
        if (!res.ok) return { kind: "http_error", status: res.status, detail: await problemDetail(res) };
        let json: unknown;
        try {
          json = await res.json();
        } catch {
          return { kind: "invalid_response", issues: ["response: body is not JSON"] };
        }
        const parsed = parseVerifyResponse(json);
        return parsed.ok ? { kind: "ok", response: parsed.value } : { kind: "invalid_response", issues: parsed.issues };
      } catch (err) {
        if (timedOut) return { kind: "timeout" };
        if (options.signal?.aborted || ctrl.signal.aborted) return { kind: "aborted" };
        return { kind: "network_error", message: err instanceof Error ? err.message : String(err) };
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", onAbort);
      }
    },
  };
}

/** Client configured from the public environment variable, if set. */
export const defaultVerifyClient = createVerifyClient({
  baseUrl: process.env.NEXT_PUBLIC_BATCHLIGHT_API_URL,
});
