// Runtime validation for /v1/verify responses. The UI fails closed: a
// response that is malformed, or that breaks the plan's safety rules, is
// rejected and no result is shown.

import {
  ACTION_TYPES,
  ASSESSMENTS,
  BATCH_LEVELS,
  COVERAGE_STATES,
  FIELD_OUTCOMES,
  FRESHNESS_STATES,
  REVIEW_STATES,
  VERIFY_STATUSES,
  type AlertMatch,
  type DataFreshness,
  type FieldComparison,
  type SourceRef,
  type VerifyResponse,
} from "./types";

export type ParseResult<T> = { ok: true; value: T } | { ok: false; issues: string[] };

type Obj = Record<string, unknown>;

const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
const isStr = (v: unknown): v is string => typeof v === "string";
const isNullableStr = (v: unknown): v is string | null => v === null || isStr(v);
const isOneOf = <T extends string>(list: readonly T[], v: unknown): v is T => isStr(v) && (list as readonly string[]).includes(v);
const PERIOD = /^\d{4}-(0[1-9]|1[0-2])$/;
const SHA256 = /^[0-9a-f]{64}$/;

class Issues {
  list: string[] = [];
  add(path: string, msg: string) {
    this.list.push(`${path}: ${msg}`);
  }
}

function field(v: unknown, path: string, is: Issues, batch = false): FieldComparison | undefined {
  if (!isObj(v)) return void is.add(path, "expected object");
  if (!isOneOf(FIELD_OUTCOMES, v.outcome)) is.add(`${path}.outcome`, "unknown outcome");
  if (v.level !== undefined && !isOneOf(BATCH_LEVELS, v.level)) is.add(`${path}.level`, "unknown level");
  if (batch && v.outcome === "agree" && v.level === undefined) is.add(`${path}.level`, "required when batch agrees");
  if (v.query !== undefined && !isStr(v.query)) is.add(`${path}.query`, "expected string");
  if (v.record !== undefined && !isStr(v.record)) is.add(`${path}.record`, "expected string");
  return v as unknown as FieldComparison;
}

function source(v: unknown, path: string, is: Issues): SourceRef | undefined {
  if (!isObj(v)) return void is.add(path, "expected object");
  if (!isStr(v.authority) || !v.authority) is.add(`${path}.authority`, "required");
  if (!isStr(v.document_title) || !v.document_title) is.add(`${path}.document_title`, "required");
  if (!isNullableStr(v.url)) is.add(`${path}.url`, "expected string or null");
  else if (isStr(v.url) && !/^https?:\/\//.test(v.url)) is.add(`${path}.url`, "must be an http(s) URL");
  if (!(v.page === null || (Number.isInteger(v.page) && (v.page as number) > 0))) is.add(`${path}.page`, "expected positive integer or null");
  if (!isStr(v.record_key) || !v.record_key) is.add(`${path}.record_key`, "required");
  if (!(v.alert_period === null || (isStr(v.alert_period) && PERIOD.test(v.alert_period)))) is.add(`${path}.alert_period`, "expected YYYY-MM or null");
  if (!isNullableStr(v.published_on)) is.add(`${path}.published_on`, "expected string or null");
  if (!isStr(v.sha256) || !SHA256.test(v.sha256)) is.add(`${path}.sha256`, "expected 64 lowercase hex characters");
  return v as unknown as SourceRef;
}

function match(v: unknown, path: string, is: Issues): AlertMatch | undefined {
  if (!isObj(v)) return void is.add(path, "expected object");
  if (!Number.isInteger(v.alert_id)) is.add(`${path}.alert_id`, "expected integer");
  if (!isOneOf(ASSESSMENTS, v.assessment)) is.add(`${path}.assessment`, "unknown assessment");
  if (!isObj(v.comparison)) is.add(`${path}.comparison`, "expected object");
  else {
    field(v.comparison.batch, `${path}.comparison.batch`, is, true);
    for (const k of ["product", "manufacturer", "expiry"] as const) {
      if (v.comparison[k] !== undefined) field(v.comparison[k], `${path}.comparison.${k}`, is);
    }
  }
  if (!isOneOf(REVIEW_STATES, v.record_review)) is.add(`${path}.record_review`, "unknown review state");
  if (!isOneOf(ACTION_TYPES, v.action)) is.add(`${path}.action`, "unknown action");
  for (const k of ["action_text", "batch_as_published", "product_as_published"] as const) {
    if (!isNullableStr(v[k])) is.add(`${path}.${k}`, "expected string or null");
  }
  if (v.manufacturer_as_published !== undefined && !isNullableStr(v.manufacturer_as_published)) {
    is.add(`${path}.manufacturer_as_published`, "expected string or null");
  }
  source(v.source, `${path}.source`, is);
  return v as unknown as AlertMatch;
}

function freshness(v: unknown, path: string, is: Issues): DataFreshness | undefined {
  if (!isObj(v)) return void is.add(path, "expected object");
  if (!isStr(v.as_of)) is.add(`${path}.as_of`, "required");
  if (!isOneOf(FRESHNESS_STATES, v.state)) is.add(`${path}.state`, "unknown state");
  for (const k of ["last_successful_check", "next_period_due_by"] as const) {
    if (!isNullableStr(v[k])) is.add(`${path}.${k}`, "expected string or null");
  }
  for (const k of ["expected_period", "newest_period"] as const) {
    if (!(v[k] === null || (isStr(v[k]) && PERIOD.test(v[k] as string)))) is.add(`${path}.${k}`, "expected YYYY-MM or null");
  }
  if (!isObj(v.coverage)) is.add(`${path}.coverage`, "expected object");
  else {
    for (const [k, c] of Object.entries(v.coverage)) {
      if (!PERIOD.test(k) || !isOneOf(COVERAGE_STATES, c)) is.add(`${path}.coverage.${k}`, "invalid entry");
    }
  }
  return v as unknown as DataFreshness;
}

const isEligible = (m: AlertMatch) =>
  m.assessment === "confirmed" &&
  (m.record_review === "verified" || m.record_review === "corrected") &&
  (m.comparison.batch.level === "exact" || m.comparison.batch.level === "normalized");

export function parseVerifyResponse(json: unknown): ParseResult<VerifyResponse> {
  const is = new Issues();
  if (!isObj(json)) return { ok: false, issues: ["response: expected JSON object"] };

  if (!isStr(json.request_id)) is.add("request_id", "required");
  if (!isOneOf(VERIFY_STATUSES, json.status)) is.add("status", "unknown status");
  if (!Array.isArray(json.reason_codes) || !json.reason_codes.every(isStr)) is.add("reason_codes", "expected string array");
  if (!isStr(json.statement)) is.add("statement", "required");
  if (!Array.isArray(json.ambiguities) || !json.ambiguities.every(isStr)) is.add("ambiguities", "expected string array");
  if (!Number.isInteger(json.discarded_candidates) || (json.discarded_candidates as number) < 0) {
    is.add("discarded_candidates", "expected non-negative integer");
  }
  if (!isStr(json.limits)) is.add("limits", "required");
  if (!Array.isArray(json.matches)) is.add("matches", "expected array");
  else json.matches.forEach((m, i) => match(m, `matches[${i}]`, is));
  freshness(json.data_freshness, "data_freshness", is);

  if (is.list.length) return { ok: false, issues: is.list };

  // Safety rules from plan section D. Any breach rejects the response.
  const r = json as unknown as VerifyResponse;
  for (const [i, m] of r.matches.entries()) {
    if (m.assessment === "confirmed" && m.comparison.batch.level === "candidate") {
      is.add(`matches[${i}]`, "a candidate batch can never be confirmed");
    }
  }
  switch (r.status) {
    case "confirmed_alert_match":
      if (!r.matches.some(isEligible)) is.add("status", "confirmed status needs a confirmed, reviewed, exact or normalized match");
      break;
    case "possible_alert_match":
      if (!r.matches.some((m) => m.assessment === "possible")) is.add("status", "possible status needs a possible match");
      if (r.matches.some((m) => m.assessment === "confirmed")) is.add("status", "possible status cannot carry a confirmed match");
      break;
    case "no_match_found_in_available_records":
      if (r.matches.length) is.add("status", "no-match status cannot carry matches");
      if (r.data_freshness.state !== "current") is.add("status", "no-match requires current data");
      break;
    case "data_unavailable":
      if (r.data_freshness.state === "current") is.add("status", "data_unavailable requires non-current data");
      break;
    case "inconclusive":
      break;
  }
  return is.list.length ? { ok: false, issues: is.list } : { ok: true, value: r };
}
