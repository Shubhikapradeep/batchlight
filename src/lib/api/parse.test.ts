import { describe, expect, it } from "vitest";
import { SYNTHETIC_RESPONSES } from "@/fixtures/synthetic";
import { parseVerifyResponse } from "./parse";
import type { VerifyResponse } from "./types";

const clone = (r: VerifyResponse): VerifyResponse => structuredClone(r);

describe("parseVerifyResponse", () => {
  it.each(Object.values(SYNTHETIC_RESPONSES))("accepts the $status fixture", (r) => {
    const out = parseVerifyResponse(r);
    expect(out.ok, out.ok ? "" : out.issues.join("; ")).toBe(true);
  });

  it("rejects non-objects and missing fields", () => {
    expect(parseVerifyResponse(null).ok).toBe(false);
    expect(parseVerifyResponse({ status: "confirmed_alert_match" }).ok).toBe(false);
  });

  it("rejects an unknown status", () => {
    const r = { ...clone(SYNTHETIC_RESPONSES.inconclusive), status: "safe" };
    expect(parseVerifyResponse(r).ok).toBe(false);
  });

  it("rejects a confirmation built on a candidate batch", () => {
    const r = clone(SYNTHETIC_RESPONSES.confirmed_alert_match);
    r.matches[0]!.comparison.batch.level = "candidate";
    const out = parseVerifyResponse(r);
    expect(out.ok).toBe(false);
  });

  it("rejects a confirmation from an unreviewed record", () => {
    const r = clone(SYNTHETIC_RESPONSES.confirmed_alert_match);
    r.matches[0]!.record_review = "unreviewed";
    expect(parseVerifyResponse(r).ok).toBe(false);
  });

  it("rejects a no-match that carries matches", () => {
    const r = clone(SYNTHETIC_RESPONSES.no_match_found_in_available_records);
    r.matches = clone(SYNTHETIC_RESPONSES.possible_alert_match).matches;
    expect(parseVerifyResponse(r).ok).toBe(false);
  });

  it("rejects a no-match when data is not current", () => {
    const r = clone(SYNTHETIC_RESPONSES.no_match_found_in_available_records);
    r.data_freshness.state = "overdue";
    expect(parseVerifyResponse(r).ok).toBe(false);
  });

  it("rejects data_unavailable with current data", () => {
    const r = clone(SYNTHETIC_RESPONSES.data_unavailable);
    r.data_freshness.state = "current";
    expect(parseVerifyResponse(r).ok).toBe(false);
  });

  it("rejects a non-http source URL", () => {
    const r = clone(SYNTHETIC_RESPONSES.confirmed_alert_match);
    r.matches[0]!.source.url = "javascript:alert(1)";
    expect(parseVerifyResponse(r).ok).toBe(false);
  });
});
