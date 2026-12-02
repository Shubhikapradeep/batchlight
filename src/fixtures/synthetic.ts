// SYNTHETIC FIXTURES: design previews and tests only.
// None of these are real CDSCO records. Batches use the "SYN-" prefix,
// sources have no URL, and hashes are all zeros so they can never be
// mistaken for a stored official document. Lint blocks imports of this
// folder outside src/app/preview and test files. Delete the folder and
// src/app/preview to remove them.

import type { AlertMatch, DataFreshness, VerifyResponse } from "@/lib/api/types";

export const SYNTHETIC_BATCH = "SYN-24A-001";
export const SYNTHETIC_PRODUCT = "Example Tablet 500";

const ZERO_HASH = "0".repeat(64);

const source = (page: number): AlertMatch["source"] => ({
  authority: "Synthetic fixture",
  document_title: "Synthetic fixture, not a real CDSCO alert",
  url: null,
  page,
  record_key: "sn:B:17",
  alert_period: "2026-08",
  published_on: null,
  sha256: ZERO_HASH,
});

const freshCurrent: DataFreshness = {
  as_of: "2026-10-20T09:00:00+05:30",
  state: "current",
  last_successful_check: "2026-10-20T09:00:00+05:30",
  expected_period: "2026-08",
  newest_period: "2026-08",
  next_period_due_by: "2026-11-14",
  coverage: { "2026-08": "partial_pending_states" },
};

const base = {
  statement: "Synthetic fixture.",
  discarded_candidates: 0,
  limits: "Synthetic fixture.",
};

export const SYNTHETIC_RESPONSES: Record<VerifyResponse["status"], VerifyResponse> = {
  confirmed_alert_match: {
    ...base,
    request_id: "synthetic-confirmed",
    status: "confirmed_alert_match",
    reason_codes: [],
    ambiguities: [],
    matches: [
      {
        alert_id: 1001,
        assessment: "confirmed",
        comparison: {
          batch: { outcome: "agree", level: "exact" },
          product: { outcome: "agree" },
          manufacturer: { outcome: "missing_query" },
        },
        record_review: "verified",
        action: "nsq",
        action_text: "Dissolution (synthetic)",
        batch_as_published: SYNTHETIC_BATCH,
        product_as_published: "Example Tablet 500 (synthetic)",
        source: source(3),
      },
    ],
    data_freshness: freshCurrent,
  },
  possible_alert_match: {
    ...base,
    request_id: "synthetic-possible",
    status: "possible_alert_match",
    reason_codes: ["record_not_reviewed"],
    ambiguities: [],
    matches: [
      {
        alert_id: 1002,
        assessment: "possible",
        comparison: {
          batch: { outcome: "agree", level: "normalized" },
          product: { outcome: "agree" },
          manufacturer: { outcome: "missing_query" },
        },
        record_review: "unreviewed",
        action: "nsq",
        action_text: "Assay (synthetic)",
        batch_as_published: "SYN/24A/001",
        product_as_published: "Example Tablet 500 (synthetic)",
        source: source(5),
      },
    ],
    data_freshness: freshCurrent,
  },
  no_match_found_in_available_records: {
    ...base,
    request_id: "synthetic-no-match",
    status: "no_match_found_in_available_records",
    reason_codes: [],
    ambiguities: [],
    matches: [],
    data_freshness: freshCurrent,
  },
  inconclusive: {
    ...base,
    request_id: "synthetic-inconclusive",
    status: "inconclusive",
    reason_codes: ["conflicting_evidence"],
    ambiguities: [],
    matches: [
      {
        alert_id: 1003,
        assessment: "conflicting",
        comparison: {
          batch: { outcome: "agree", level: "exact" },
          product: { outcome: "conflict", query: SYNTHETIC_PRODUCT, record: "Other Syrup 100 (synthetic)" },
          manufacturer: { outcome: "missing_query" },
        },
        record_review: "verified",
        action: "nsq",
        action_text: "Assay (synthetic)",
        batch_as_published: SYNTHETIC_BATCH,
        product_as_published: "Other Syrup 100 (synthetic)",
        source: source(7),
      },
    ],
    data_freshness: freshCurrent,
  },
  data_unavailable: {
    ...base,
    request_id: "synthetic-unavailable",
    status: "data_unavailable",
    reason_codes: [],
    ambiguities: [],
    matches: [],
    data_freshness: {
      ...freshCurrent,
      as_of: "2026-11-20T09:00:00+05:30",
      state: "overdue",
      last_successful_check: "2026-11-20T09:00:00+05:30",
      expected_period: "2026-09",
      newest_period: "2026-08",
      next_period_due_by: "2026-12-15",
    },
  },
};
