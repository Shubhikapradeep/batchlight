"use client";

import { useEffect, useRef, useState } from "react";
import { BatchlightBeam } from "@/components/BatchlightBeam/BatchlightBeam";
import { LookupForm } from "@/components/LookupForm/LookupForm";
import { PendingCard, ResultCard, ServiceNotice, type NoticeKind } from "@/components/ResultCard/ResultCard";
import { defaultVerifyClient, type VerifyClient } from "@/lib/api/client";
import type { VerifyRequest } from "@/lib/api/types";
import { toResultView, type BeamState, type ResultView } from "@/lib/presentation";
import styles from "./LookupExperience.module.css";

type Phase =
  | { kind: "idle" }
  | { kind: "scanning" }
  | { kind: "result"; view: ResultView }
  | { kind: "notice"; notice: NoticeKind; detail?: string | null };

export interface LookupExperienceProps {
  /** Injected for tests; the page uses the environment-configured client. */
  client?: VerifyClient;
}

export function LookupExperience({ client = defaultVerifyClient }: LookupExperienceProps) {
  const [phase, setPhase] = useState<Phase>({ kind: "idle" });
  const [batch, setBatch] = useState("");
  const [announcement, setAnnouncement] = useState("");
  const inflight = useRef<AbortController | null>(null);

  useEffect(() => () => inflight.current?.abort(), []);

  async function run(request: VerifyRequest) {
    inflight.current?.abort();

    // No backend configured: say so straight away. Never animate a check
    // that is not happening.
    if (!client.configured) {
      setPhase({ kind: "notice", notice: "not_configured" });
      setAnnouncement("Lookups are not connected yet. No result has been given.");
      return;
    }

    const ctrl = new AbortController();
    inflight.current = ctrl;
    setPhase({ kind: "scanning" });
    setAnnouncement("Checking official alert records.");

    const outcome = await client.verify(request, { signal: ctrl.signal });
    if (inflight.current !== ctrl) return; // superseded by a newer request
    inflight.current = null;

    switch (outcome.kind) {
      case "ok": {
        const view = toResultView(outcome.response, { enteredBatch: request.batch });
        setPhase({ kind: "result", view });
        setAnnouncement(`${view.label}.`);
        break;
      }
      case "aborted":
        setPhase({ kind: "idle" });
        setAnnouncement("Check cancelled.");
        break;
      case "http_error":
        setPhase({ kind: "notice", notice: "http_error", detail: outcome.detail ?? `HTTP ${outcome.status}` });
        setAnnouncement("The lookup service returned an error. No result has been given.");
        break;
      case "invalid_response":
        setPhase({ kind: "notice", notice: "invalid_response" });
        setAnnouncement("The lookup service sent an answer that could not be trusted. No result has been given.");
        break;
      default:
        setPhase({ kind: "notice", notice: outcome.kind });
        setAnnouncement("The check could not be completed. No result has been given.");
    }
  }

  function cancel() {
    inflight.current?.abort();
  }

  const beamState: BeamState =
    phase.kind === "scanning" ? "scanning" : phase.kind === "result" ? phase.view.beamState : "idle";

  const card =
    phase.kind === "scanning" ? (
      <PendingCard packBatch={batch.trim() || null} />
    ) : phase.kind === "result" ? (
      <ResultCard key={phase.view.status + batch} view={phase.view} autoScroll />
    ) : null;

  return (
    <div className={styles.wrap}>
      <BatchlightBeam state={beamState} packBatch={batch} card={card}>
        <div className={styles.ui}>
          <LookupForm pending={phase.kind === "scanning"} onSubmit={run} onCancel={cancel} onBatchChange={setBatch} />
          {phase.kind === "notice" && <ServiceNotice kind={phase.notice} detail={phase.detail} />}
        </div>
      </BatchlightBeam>
      <p className={styles.srOnly} role="status" aria-live="polite">
        {announcement}
      </p>
    </div>
  );
}
