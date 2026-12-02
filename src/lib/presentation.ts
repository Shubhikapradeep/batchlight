// Turns an API response into what a result card shows. All user-facing
// safety copy lives here so it can be reviewed and tested in one place.
// Nothing in this file may describe a medicine as safe, genuine, verified
// or authenticated.

import type {
  ActionType,
  AlertMatch,
  DataFreshness,
  FieldComparison,
  VerifyResponse,
  VerifyStatus,
} from "./api/types";

export type Tone = "alert" | "possible" | "none" | "inconclusive" | "unavailable";
export type BeamState = "idle" | "scanning" | "result" | "inconclusive";

export interface Fact {
  label: string;
  value: string;
  mono?: boolean;
  href?: string;
  note?: string;
}

export interface ResultView {
  status: VerifyStatus;
  tone: Tone;
  beamState: Exclude<BeamState, "idle" | "scanning">;
  eyebrow: string;
  label: string;
  facts: Fact[];
  reasons: string[];
  guidance: string[];
  synthetic: boolean;
}

export const LIMITS_LINE =
  "Batchlight is a research prototype that checks indexed official alerts. It is not affiliated with CDSCO or any government body, and it is not medical advice.";

const PHARMACIST =
  "Talk to a pharmacist or your prescribing clinician before changing how you take this medicine.";

export const STATUS_COPY: Record<
  VerifyStatus,
  { tone: Tone; beamState: ResultView["beamState"]; eyebrow: string; label: string; meaning: string }
> = {
  confirmed_alert_match: {
    tone: "alert",
    beamState: "result",
    eyebrow: "Official alert record",
    label: "Listed in an official alert",
    meaning:
      "An indexed official alert lists this batch, and the details you entered agree with it. It does not test or authenticate the pack in your hand.",
  },
  possible_alert_match: {
    tone: "possible",
    beamState: "result",
    eyebrow: "Similar alert record",
    label: "Possible match, not confirmed",
    meaning: "A similar batch appears in an official alert, but the details are not enough to confirm it.",
  },
  no_match_found_in_available_records: {
    tone: "none",
    beamState: "result",
    eyebrow: "Records checked",
    label: "No matching alert in the records checked",
    meaning:
      "No matching alert was found in the records checked. This does not mean the medicine is safe, genuine or suitable.",
  },
  inconclusive: {
    tone: "inconclusive",
    beamState: "inconclusive",
    eyebrow: "Check not completed",
    label: "Inconclusive",
    meaning: "The information available is not enough to decide, or the official records disagree with what was entered.",
  },
  data_unavailable: {
    tone: "unavailable",
    beamState: "inconclusive",
    eyebrow: "Check not completed",
    label: "Records unavailable",
    meaning: "The official records could not be checked reliably, so no result is given.",
  },
};

export const ACTION_LABEL: Record<ActionType, string> = {
  nsq: "Not of standard quality (NSQ)",
  spurious: "Spurious",
  purported_spurious: "Purported to be spurious",
  misbranded: "Misbranded",
  adulterated: "Adulterated",
  other: "Other regulatory action",
  unclear: "Classification unclear in source",
};

const REASON_TEXT: Record<string, string> = {
  missing_batch: "No batch number was entered, or it could not be read.",
  conflicting_evidence: "An alert lists this batch, but other details you entered disagree with it.",
  record_not_reviewed: "The matching record has not been reviewed by a person yet.",
  batch_candidate_only: "Only a similar batch number was found, not the one entered.",
};

export function formatPeriod(period: string | null | undefined): string | null {
  if (!period) return null;
  const m = /^(\d{4})-(\d{2})$/.exec(period);
  if (!m) return period;
  return new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, 1)).toLocaleDateString("en-IN", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function formatDateTime(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Kolkata",
    timeZoneName: "short",
  });
}

function describeField(name: string, c: FieldComparison | undefined): string | null {
  if (!c) return null;
  switch (c.outcome) {
    case "agree":
      return name === "batch"
        ? c.level === "exact"
          ? "batch exact"
          : c.level === "normalized"
            ? "batch matches after spacing and punctuation are ignored"
            : "batch similar only"
        : `${name} agrees`;
    case "conflict":
      return `${name} differs`;
    case "missing_query":
      return `${name} not entered`;
    case "missing_record":
      return `${name} not stated in the alert`;
    case "unparseable":
      return `${name} could not be read`;
  }
}

function comparisonSummary(m: AlertMatch): string {
  return [
    describeField("batch", m.comparison.batch),
    describeField("product", m.comparison.product),
    describeField("manufacturer", m.comparison.manufacturer),
    describeField("expiry", m.comparison.expiry),
  ]
    .filter(Boolean)
    .join(" · ");
}

function matchFacts(m: AlertMatch): Fact[] {
  const facts: Fact[] = [{ label: "Alert type", value: ACTION_LABEL[m.action] }];
  if (m.action_text) facts.push({ label: "Finding as published", value: m.action_text });
  facts.push({
    label: "Source",
    value: m.source.document_title,
    href: m.source.url ?? undefined,
    note: [m.source.authority, m.source.page != null ? `p. ${m.source.page}` : null].filter(Boolean).join(" · "),
  });
  if (m.batch_as_published) facts.push({ label: "Batch as published", value: m.batch_as_published, mono: true });
  if (m.product_as_published) facts.push({ label: "Product as published", value: m.product_as_published });
  if (m.manufacturer_as_published) facts.push({ label: "Manufacturer as published", value: m.manufacturer_as_published });
  const period = formatPeriod(m.source.alert_period);
  if (period) facts.push({ label: "Alert period", value: period });
  facts.push({ label: "Compared", value: comparisonSummary(m) });
  return facts;
}

function freshnessFacts(f: DataFreshness): Fact[] {
  const facts: Fact[] = [];
  const newest = formatPeriod(f.newest_period);
  if (newest) facts.push({ label: "Records current to", value: newest });
  const last = formatDateTime(f.last_successful_check);
  if (last) facts.push({ label: "Last successful check", value: last });
  return facts;
}

function freshnessReasons(f: DataFreshness): string[] {
  const out: string[] = [];
  if (f.state === "check_failed") out.push("The most recent check of the official source did not succeed.");
  if (f.state === "overdue") {
    const exp = formatPeriod(f.expected_period);
    const newest = formatPeriod(f.newest_period);
    out.push(
      f.newest_period && f.expected_period && f.newest_period >= f.expected_period
        ? "Some months of official records are missing, so an absent alert cannot be relied on."
        : exp && newest
        ? `Records for ${exp} were due but the newest indexed records are for ${newest}.`
        : "Newer official records were due but have not been indexed.",
    );
  }
  const partial = Object.entries(f.coverage)
    .filter(([, c]) => c === "partial_pending_states")
    .map(([p]) => formatPeriod(p));
  if (partial.length) out.push(`Some states had not reported for ${partial.join(", ")}.`);
  return out;
}

const primaryMatch = (r: VerifyResponse, a: AlertMatch["assessment"]) => r.matches.find((m) => m.assessment === a);

export function toResultView(
  r: VerifyResponse,
  opts: { enteredBatch?: string; synthetic?: boolean } = {},
): ResultView {
  const copy = STATUS_COPY[r.status];
  const reasons = [...r.reason_codes.map((c) => REASON_TEXT[c]).filter((x): x is string => !!x), ...r.ambiguities];
  let facts: Fact[] = [];
  let guidance: string[] = [];

  switch (r.status) {
    case "confirmed_alert_match": {
      const m = primaryMatch(r, "confirmed");
      if (m) facts = matchFacts(m);
      guidance = [
        "The indexed official alert lists this batch, and the details you entered agree with it.",
        "This does not test or authenticate the pack in your hand. A laboratory finding applies to the batch that was tested.",
        PHARMACIST,
      ];
      break;
    }
    case "possible_alert_match": {
      const m = primaryMatch(r, "possible");
      if (m) facts = matchFacts(m);
      const level = m?.comparison.batch.level;
      guidance = [
        level === "candidate"
          ? "A similar batch appears in an official alert, but it is not confirmed."
          : "This batch number appears in an official alert, but the match is not confirmed.",
        PHARMACIST,
      ];
      break;
    }
    case "no_match_found_in_available_records":
      if (opts.enteredBatch) facts.push({ label: "Batch you entered", value: opts.enteredBatch, mono: true });
      guidance = [
        "No matching alert was found in the records checked.",
        "This does not mean the medicine is safe, genuine or suitable. Only sampled batches are ever tested, and not every alert may be indexed.",
      ];
      break;
    case "inconclusive": {
      const m = primaryMatch(r, "conflicting");
      if (m) facts = matchFacts(m);
      guidance = ["Batchlight could not reach a result with the information available. Check the details on the pack and try again."];
      break;
    }
    case "data_unavailable":
      guidance = ["The official records could not be checked reliably right now, so no result is given. Try again later."];
      break;
  }

  const shown = r.matches.find((m) => m.assessment === "confirmed") ?? r.matches.find((m) => m.assessment === "possible");
  const suspectedFake = shown?.action === "spurious" || shown?.action === "purported_spurious";
  if (suspectedFake) {
    guidance = [
      "An official list reports a suspected fake carrying this batch number.",
      ...guidance,
      "Keep the pack and show it to your pharmacist or doctor before using it again. If you feel seriously unwell, seek urgent care.",
    ];
  }
  const label = !suspectedFake
    ? copy.label
    : r.status === "confirmed_alert_match"
      ? "Reported as a suspected fake"
      : "Possible suspected-fake alert, not confirmed";

  return {
    status: r.status,
    tone: suspectedFake ? "alert" : copy.tone,
    beamState: copy.beamState,
    eyebrow: copy.eyebrow,
    label,
    facts: [...facts, ...freshnessFacts(r.data_freshness)],
    reasons: [...reasons, ...freshnessReasons(r.data_freshness)],
    guidance,
    synthetic: opts.synthetic ?? false,
  };
}
