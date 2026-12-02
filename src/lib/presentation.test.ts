import { describe, expect, it } from "vitest";
import { SYNTHETIC_RESPONSES } from "@/fixtures/synthetic";
import { VERIFY_STATUSES } from "./api/types";
import { LIMITS_LINE, STATUS_COPY, toResultView } from "./presentation";

const views = VERIFY_STATUSES.map((s) => toResultView(SYNTHETIC_RESPONSES[s], { enteredBatch: "SYN-24A-001" }));

// Any sentence that mentions safety or authenticity must be a negation.
const RISKY = /\b(safe|safety|genuine|authentic|authenticate[sd]?|verified|approved|certified)\b/i;
const sentences = (s: string) => s.split(/(?<=[.!?])\s+/);

describe("safety copy", () => {
  const allCopy = [
    ...Object.values(STATUS_COPY).flatMap((c) => [c.label, c.eyebrow, c.meaning]),
    ...views.flatMap((v) => [v.label, v.eyebrow, ...v.guidance, ...v.reasons]),
    LIMITS_LINE,
  ];

  it("never states that a medicine is safe, genuine or authenticated", () => {
    for (const text of allCopy) {
      for (const s of sentences(text)) {
        if (RISKY.test(s)) expect(s, s).toMatch(/\bnot\b|\bdoes not\b|\bnever\b/i);
      }
    }
  });

  it("says a no-match is not proof of safety", () => {
    const v = views.find((x) => x.status === "no_match_found_in_available_records")!;
    expect(v.label).toBe("No matching alert in the records checked");
    expect(v.guidance.join(" ")).toMatch(/does not mean the medicine is safe, genuine or suitable/);
    expect(v.tone).toBe("none");
  });

  it("says a confirmed match does not authenticate the pack", () => {
    const v = views.find((x) => x.status === "confirmed_alert_match")!;
    expect(v.guidance.join(" ")).toMatch(/does not test or authenticate the pack/);
    expect(v.guidance.join(" ")).toMatch(/pharmacist or your prescribing clinician/);
  });

  it("never tells anyone to stop a medicine", () => {
    for (const t of allCopy) expect(t).not.toMatch(/\bstop (taking|using)\b/i);
  });
});

describe("toResultView", () => {
  it("maps statuses to beam states", () => {
    expect(views.map((v) => v.beamState)).toEqual(["result", "result", "result", "inconclusive", "inconclusive"]);
  });

  it("shows official provenance for matches", () => {
    const v = views[0]!;
    const labels = v.facts.map((f) => f.label);
    expect(labels).toEqual(expect.arrayContaining(["Alert type", "Source", "Batch as published", "Records current to"]));
    expect(v.facts.find((f) => f.label === "Source")?.value).toMatch(/Synthetic fixture/);
  });

  it("explains partial coverage and overdue data", () => {
    const none = views[2]!;
    expect(none.reasons.join(" ")).toMatch(/Some states had not reported for August 2026/);
    const unavailable = views[4]!;
    expect(unavailable.reasons.join(" ")).toMatch(/Records for September 2026 were due/);
  });

  it("explains a conflict instead of hiding it", () => {
    expect(views[3]!.reasons.join(" ")).toMatch(/other details you entered disagree/);
  });

  it("marks synthetic views only when asked", () => {
    expect(views.every((v) => !v.synthetic)).toBe(true);
    expect(toResultView(SYNTHETIC_RESPONSES.inconclusive, { synthetic: true }).synthetic).toBe(true);
  });
});

describe("suspected fake alerts", () => {
  const base = SYNTHETIC_RESPONSES.possible_alert_match;
  const view = toResultView({ ...base, matches: [{ ...base.matches[0]!, action: "purported_spurious" }] });

  it("says suspected fake without calling it confirmed", () => {
    expect(view.label).toBe("Possible suspected-fake alert, not confirmed");
    expect(view.guidance.join(" ")).toContain("show it to your pharmacist or doctor");
    for (const s of view.guidance.flatMap(sentences).filter((x) => RISKY.test(x))) expect(s).toMatch(/\b(not|no|never)\b/i);
  });
});
