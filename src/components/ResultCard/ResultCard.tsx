"use client";

import { useEffect, useId, useRef } from "react";
import { LIMITS_LINE, type ResultView } from "@/lib/presentation";
import styles from "./ResultCard.module.css";

type Heading = "h2" | "h3";

function useScrollIntoViewOnMount(enabled: boolean) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!enabled || !el || typeof window === "undefined") return;
    const r = el.getBoundingClientRect();
    if (r.top >= 0 && r.bottom <= window.innerHeight) return;
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    el.scrollIntoView({ block: "nearest", behavior: reduce ? "auto" : "smooth" });
  }, [enabled]);
  return ref;
}

export interface ResultCardProps {
  view: ResultView;
  headingLevel?: Heading;
  /** Scroll the card into view when it appears (after a user's lookup). */
  autoScroll?: boolean;
}

export function ResultCard({ view, headingLevel = "h2", autoScroll = false }: ResultCardProps) {
  const headingId = useId();
  const ref = useScrollIntoViewOnMount(autoScroll);
  const H = headingLevel;
  return (
    <section ref={ref} className={styles.card} data-tone={view.tone} aria-labelledby={headingId}>
      <p className={styles.eyebrow}>
        {view.eyebrow}
        {view.synthetic && <span className={styles.synth}>Synthetic preview</span>}
      </p>
      <H id={headingId} className={styles.pill} data-tone={view.tone}>
        {view.label}
      </H>

      {view.facts.length > 0 && (
        <dl className={styles.fields}>
          {view.facts.map((f) => (
            <div key={f.label}>
              <dt>{f.label}</dt>
              <dd className={f.mono ? styles.mono : undefined}>
                {f.href ? (
                  <a href={f.href} target="_blank" rel="noopener noreferrer">
                    {f.value}
                    <span className={styles.srOnly}> (opens in a new tab)</span>
                  </a>
                ) : (
                  f.value
                )}
                {f.note && <span className={styles.quiet}> · {f.note}</span>}
              </dd>
            </div>
          ))}
        </dl>
      )}

      {view.reasons.length > 0 && (
        <ul className={styles.reasons}>
          {view.reasons.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
      )}

      <div className={styles.guidance}>
        {view.guidance.map((g) => (
          <p key={g}>{g}</p>
        ))}
      </div>
      <p className={styles.limits}>{LIMITS_LINE}</p>
    </section>
  );
}

export function PendingCard({ packBatch }: { packBatch?: string | null }) {
  return (
    <section className={`${styles.card} ${styles.pending}`} aria-hidden="true">
      <p className={styles.eyebrow}>Checking official records</p>
      <dl className={styles.fields}>
        <div>
          <dt>Source</dt>
          <dd><span className={styles.skel} style={{ width: "72%" }} /></dd>
        </div>
        <div>
          <dt>Batch</dt>
          <dd className={styles.mono}>{packBatch || <span className={styles.skel} style={{ width: "40%" }} />}</dd>
        </div>
        <div>
          <dt>Status</dt>
          <dd><span className={styles.skel} style={{ width: "55%" }} /></dd>
        </div>
      </dl>
    </section>
  );
}

export type NoticeKind = "not_configured" | "timeout" | "network_error" | "http_error" | "invalid_response";

const NOTICE: Record<NoticeKind, { title: string; body: string }> = {
  not_configured: {
    title: "Lookups are not connected yet",
    body: "This prototype does not have an index of official alerts yet, so it cannot check a batch. No result has been given.",
  },
  timeout: {
    title: "The check took too long",
    body: "The lookup service did not answer in time. No result has been given. Try again in a moment.",
  },
  network_error: {
    title: "Could not reach the lookup service",
    body: "Check your connection and try again. No result has been given.",
  },
  http_error: {
    title: "The lookup service returned an error",
    body: "No result has been given. Try again later.",
  },
  invalid_response: {
    title: "The lookup service sent an answer Batchlight could not trust",
    body: "It was incomplete or broke a safety rule, so it has not been shown. No result has been given.",
  },
};

export function ServiceNotice({ kind, detail }: { kind: NoticeKind; detail?: string | null }) {
  const n = NOTICE[kind];
  return (
    <div className={styles.notice} role="alert">
      <p className={styles.noticeTitle}>{n.title}</p>
      <p>{n.body}</p>
      {detail && <p className={styles.quiet}>Details: {detail}</p>}
    </div>
  );
}
