import { describe, expect, it, vi } from "vitest";
import { SYNTHETIC_RESPONSES } from "@/fixtures/synthetic";
import { createVerifyClient, normaliseBaseUrl } from "./client";
import type { VerifyRequest } from "./types";

const req: VerifyRequest = {
  product_name: "Example Tablet 500",
  batch: "SYN-24A-001",
  manufacturer: null,
  expiry: null,
  input_source: "manual",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

describe("normaliseBaseUrl", () => {
  it("accepts http(s) and trims trailing slashes", () => {
    expect(normaliseBaseUrl("http://localhost:8000/v1/")).toBe("http://localhost:8000/v1");
  });
  it("rejects empty, malformed and non-http values", () => {
    expect(normaliseBaseUrl(undefined)).toBeNull();
    expect(normaliseBaseUrl("  ")).toBeNull();
    expect(normaliseBaseUrl("not a url")).toBeNull();
    expect(normaliseBaseUrl("javascript:alert(1)")).toBeNull();
  });
});

describe("createVerifyClient", () => {
  it("makes no request when not configured", async () => {
    const fetchImpl = vi.fn();
    const c = createVerifyClient({ baseUrl: undefined, fetchImpl });
    expect(c.configured).toBe(false);
    expect(await c.verify(req)).toEqual({ kind: "not_configured" });
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("posts JSON to /verify and returns a validated response", async () => {
    const fetchImpl = vi.fn(async () => json(SYNTHETIC_RESPONSES.possible_alert_match));
    const c = createVerifyClient({ baseUrl: "http://api.test/v1", fetchImpl });
    const out = await c.verify(req);
    expect(out.kind).toBe("ok");
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("http://api.test/v1/verify");
    expect(init.method).toBe("POST");
    expect(JSON.parse(init.body as string)).toEqual(req);
  });

  it("returns http_error with the problem detail", async () => {
    const fetchImpl = vi.fn(async () => json({ title: "Too many", detail: "Slow down" }, 429));
    const out = await createVerifyClient({ baseUrl: "http://api.test/v1", fetchImpl }).verify(req);
    expect(out).toEqual({ kind: "http_error", status: 429, detail: "Slow down" });
  });

  it("refuses a response that breaks the safety rules", async () => {
    const bad = structuredClone(SYNTHETIC_RESPONSES.no_match_found_in_available_records);
    bad.data_freshness.state = "check_failed";
    const fetchImpl = vi.fn(async () => json(bad));
    const out = await createVerifyClient({ baseUrl: "http://api.test/v1", fetchImpl }).verify(req);
    expect(out.kind).toBe("invalid_response");
  });

  it("refuses a non-JSON body", async () => {
    const fetchImpl = vi.fn(async () => new Response("<html>", { status: 200 }));
    const out = await createVerifyClient({ baseUrl: "http://api.test/v1", fetchImpl }).verify(req);
    expect(out.kind).toBe("invalid_response");
  });

  it("reports a cancelled request as aborted", async () => {
    const fetchImpl = vi.fn(
      (_: RequestInfo | URL, init?: RequestInit) =>
        new Promise<Response>((_, reject) => {
          init?.signal?.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")));
        }),
    );
    const ctrl = new AbortController();
    const p = createVerifyClient({ baseUrl: "http://api.test/v1", fetchImpl }).verify(req, { signal: ctrl.signal });
    ctrl.abort();
    expect(await p).toEqual({ kind: "aborted" });
  });

  it("times out", async () => {
    const fetchImpl = vi.fn(
      (_: RequestInfo | URL, init?: RequestInit) =>
        new Promise<Response>((_, reject) => {
          init?.signal?.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")));
        }),
    );
    const out = await createVerifyClient({ baseUrl: "http://api.test/v1", fetchImpl, timeoutMs: 10 }).verify(req);
    expect(out).toEqual({ kind: "timeout" });
  });

  it("reports network failures", async () => {
    const fetchImpl = vi.fn(async () => {
      throw new TypeError("Failed to fetch");
    });
    const out = await createVerifyClient({ baseUrl: "http://api.test/v1", fetchImpl }).verify(req);
    expect(out).toEqual({ kind: "network_error", message: "Failed to fetch" });
  });
});
