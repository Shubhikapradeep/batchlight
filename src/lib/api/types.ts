// Contract for POST /v1/verify, mirroring section D of the Batchlight plan.
// No backend implements this yet. Field names are snake_case to match the
// planned FastAPI/Pydantic models.

export const VERIFY_STATUSES = [
  "confirmed_alert_match",
  "possible_alert_match",
  "no_match_found_in_available_records",
  "inconclusive",
  "data_unavailable",
] as const;
export type VerifyStatus = (typeof VERIFY_STATUSES)[number];

export const FIELD_OUTCOMES = ["agree", "conflict", "missing_query", "missing_record", "unparseable"] as const;
export type FieldOutcome = (typeof FIELD_OUTCOMES)[number];

export const BATCH_LEVELS = ["exact", "normalized", "candidate"] as const;
export type BatchLevel = (typeof BATCH_LEVELS)[number];

export const ASSESSMENTS = ["confirmed", "possible", "conflicting"] as const;
export type MatchAssessment = (typeof ASSESSMENTS)[number];

export const ACTION_TYPES = [
  "nsq",
  "spurious",
  "purported_spurious",
  "misbranded",
  "adulterated",
  "other",
  "unclear",
] as const;
export type ActionType = (typeof ACTION_TYPES)[number];

export const REVIEW_STATES = ["unreviewed", "verified", "corrected"] as const;
export type RecordReview = (typeof REVIEW_STATES)[number];

export const FRESHNESS_STATES = ["current", "overdue", "check_failed"] as const;
export type FreshnessState = (typeof FRESHNESS_STATES)[number];

export const COVERAGE_STATES = ["complete", "partial_pending_states", "unknown"] as const;
export type CoverageState = (typeof COVERAGE_STATES)[number];

export type InputSource = "manual" | "ocr_reviewed" | "qr";

export interface VerifyRequest {
  product_name: string;
  batch: string;
  manufacturer: string | null;
  expiry: string | null;
  input_source: InputSource;
}

export interface FieldComparison {
  outcome: FieldOutcome;
  /** Batch field only. */
  level?: BatchLevel;
  query?: string;
  record?: string;
}

export interface SourceRef {
  authority: string;
  document_title: string;
  url: string | null;
  page: number | null;
  record_key: string;
  /** "YYYY-MM" */
  alert_period: string | null;
  /** "YYYY-MM-DD" */
  published_on: string | null;
  sha256: string;
}

export interface AlertMatch {
  alert_id: number;
  assessment: MatchAssessment;
  comparison: {
    batch: FieldComparison;
    product?: FieldComparison;
    manufacturer?: FieldComparison;
    expiry?: FieldComparison;
  };
  record_review: RecordReview;
  action: ActionType;
  /** Result or remark verbatim from the official document. */
  action_text: string | null;
  batch_as_published: string | null;
  product_as_published: string | null;
  manufacturer_as_published?: string | null;
  source: SourceRef;
}

export interface DataFreshness {
  as_of: string;
  state: FreshnessState;
  last_successful_check: string | null;
  expected_period: string | null;
  newest_period: string | null;
  next_period_due_by: string | null;
  coverage: Record<string, CoverageState>;
}

export interface VerifyResponse {
  request_id: string;
  status: VerifyStatus;
  reason_codes: string[];
  statement: string;
  matches: AlertMatch[];
  discarded_candidates: number;
  ambiguities: string[];
  data_freshness: DataFreshness;
  limits: string;
}
