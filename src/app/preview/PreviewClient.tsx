"use client";

// Design preview only. Renders synthetic fixtures through the real
// components. Never import this route's code from the live page.

import { useState } from "react";
import { BatchlightBeam } from "@/components/BatchlightBeam/BatchlightBeam";
import { LookupForm } from "@/components/LookupForm/LookupForm";
import { PendingCard, ResultCard } from "@/components/ResultCard/ResultCard";
import { SYNTHETIC_BATCH, SYNTHETIC_RESPONSES } from "@/fixtures/synthetic";
import { VERIFY_STATUSES, type VerifyStatus } from "@/lib/api/types";
import { STATUS_COPY, toResultView, type BeamState } from "@/lib/presentation";
import styles from "./preview.module.css";

type Key = "idle" | "scanning" | VerifyStatus;

const OPTIONS: Array<{ key: Key; label: string }> = [
  { key: "idle", label: "Idle" },
  { key: "scanning", label: "Scanning" },
  ...VERIFY_STATUSES.map((s) => ({ key: s as Key, label: STATUS_COPY[s].label })),
];

const view = (s: VerifyStatus) => toResultView(SYNTHETIC_RESPONSES[s], { enteredBatch: SYNTHETIC_BATCH, synthetic: true });

export function PreviewClient() {
  const [key, setKey] = useState<Key>("confirmed_alert_match");
  const [run, setRun] = useState(0);
  const [note, setNote] = useState("");

  const beamState: BeamState =
    key === "idle" ? "idle" : key === "scanning" ? "scanning" : STATUS_COPY[key].beamState;
  const card =
    key === "idle" ? null : key === "scanning" ? (
      <PendingCard packBatch={SYNTHETIC_BATCH} />
    ) : (
      <ResultCard view={view(key)} />
    );

  return (
    <div id="preview" className={styles.stack}>
      <div className={styles.switch} role="radiogroup" aria-label="Preview state">
        {OPTIONS.map((o) => (
          <button
            key={o.key}
            type="button"
            role="radio"
            aria-checked={o.key === key}
            onClick={() => {
              setKey(o.key);
              setRun((r) => r + 1);
              setNote("");
            }}
          >
            {o.label}
          </button>
        ))}
        <button type="button" className={styles.replay} onClick={() => setRun((r) => r + 1)}>
          Replay
        </button>
      </div>

      <BatchlightBeam key={run} state={beamState} packBatch={key === "idle" ? null : SYNTHETIC_BATCH} card={card}>
        <div className={styles.ui}>
          <LookupForm
            pending={key === "scanning"}
            onSubmit={() => setNote("Lookups are switched off in the design preview.")}
          />
          {note && <p className={styles.note} role="status">{note}</p>}
        </div>
      </BatchlightBeam>

      <section className={styles.gallery} aria-labelledby="gallery-title">
        <h2 id="gallery-title" className={styles.h2}>
          All result cards
        </h2>
        <div className={styles.grid}>
          {VERIFY_STATUSES.map((s) => (
            <ResultCard key={s} view={view(s)} headingLevel="h3" />
          ))}
        </div>
      </section>
    </div>
  );
}
