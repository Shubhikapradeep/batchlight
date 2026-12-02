"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import type { BeamState } from "@/lib/presentation";
import styles from "./BatchlightBeam.module.css";

export interface BatchlightBeamProps {
  /**
   * idle: nothing pending. scanning: ONLY while a real request is in flight.
   * result / inconclusive: a response has arrived and `card` shows it.
   */
  state: BeamState;
  /** The batch the user typed, printed on the illustrated pack. */
  packBatch?: string | null;
  /** Card that emerges from the light (pending skeleton or result). */
  card?: ReactNode;
  /** The lookup UI. Placed under the scene on wide screens, above it on phones. */
  children?: ReactNode;
  className?: string;
}

const cx = (...c: Array<string | false | null | undefined>) => c.filter(Boolean).join(" ");

function shortBatch(b?: string | null): string | null {
  const t = b?.trim();
  if (!t) return null;
  return t.length > 14 ? `${t.slice(0, 13)}…` : t;
}

/* ---------- illustrated scene (decorative, aria-hidden) ---------- */

function Pack({ lit, batch }: { lit: boolean; batch: string | null }) {
  return (
    <g className={lit ? styles.lit : styles.dim}>
      <rect className={styles.carton} x="210" y="64" width="340" height="232" rx="12" />
      <path className={styles.band} d="M222 64h316a12 12 0 0 1 12 12v38H210V76a12 12 0 0 1 12-12z" />
      <text className={styles.rx} x="230" y="97">Rx</text>
      <rect className={styles.bandBar} x="268" y="84" width="92" height="9" rx="2" />
      <rect className={styles.ink} x="232" y="132" width="168" height="14" rx="3" />
      <rect className={styles.inkSoft} x="232" y="154" width="96" height="9" rx="2" />
      <rect className={styles.hair} x="232" y="174" width="150" height="4" rx="2" />
      <rect className={styles.hair} x="232" y="184" width="122" height="4" rx="2" />
      <rect className={styles.window} x="424" y="132" width="104" height="96" rx="10" />
      <circle className={styles.pocket} cx="452" cy="160" r="14" />
      <circle className={styles.pocket} cx="500" cy="160" r="14" />
      <circle className={styles.pocket} cx="452" cy="201" r="14" />
      <circle className={styles.pocket} cx="500" cy="201" r="14" />
      <rect className={styles.panel} x="228" y="208" width="204" height="74" rx="6" />
      <text className={styles.label} x="240" y="231">B.No.</text>
      {batch ? (
        <text className={styles.code} x="288" y="231">{batch}</text>
      ) : (
        <rect className={styles.ink} x="288" y="222" width="104" height="11" rx="2" />
      )}
      <text className={styles.label} x="240" y="252">Mfd. by</text>
      <rect className={styles.inkSoft} x="296" y="244" width="110" height="9" rx="2" />
      <text className={styles.label} x="240" y="272">Exp.</text>
      <rect className={styles.inkSoft} x="288" y="264" width="58" height="9" rx="2" />
    </g>
  );
}

function Torch() {
  return (
    <g>
      <rect className={styles.torchBody} x="52" y="204" width="80" height="20" rx="7" />
      <rect className={styles.torchGrip} x="66" y="204" width="3" height="20" />
      <rect className={styles.torchGrip} x="74" y="204" width="3" height="20" />
      <rect className={styles.torchGrip} x="82" y="204" width="3" height="20" />
      <rect className={styles.torchSwitch} x="104" y="200" width="12" height="5" rx="2" />
      <path className={styles.torchHead} d="M130 202h12l8-6v36l-8-6h-12z" />
      <rect className={styles.torchLens} x="148" y="198" width="4" height="32" rx="2" />
    </g>
  );
}

function Scene({ uid, batch }: { uid: string; batch: string | null }) {
  const id = (s: string) => `bl-${uid}-${s}`;
  const cone = "150,208 560,150 560,278 150,220";
  return (
    <svg className={styles.svg} viewBox="0 0 640 360" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={id("beam")} gradientUnits="userSpaceOnUse" x1="150" y1="0" x2="560" y2="0">
          <stop offset="0" stopColor="var(--bl-light)" stopOpacity="0.55" />
          <stop offset="0.6" stopColor="var(--bl-light)" stopOpacity="0.16" />
          <stop offset="1" stopColor="var(--bl-light)" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={id("mask")} gradientUnits="userSpaceOnUse" x1="150" y1="0" x2="560" y2="0">
          <stop offset="0" stopColor="#fff" stopOpacity="1" />
          <stop offset="0.75" stopColor="#fff" stopOpacity="0.85" />
          <stop offset="1" stopColor="#fff" stopOpacity="0.2" />
        </linearGradient>
        <linearGradient id={id("scan")} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="var(--bl-light)" stopOpacity="0" />
          <stop offset="0.5" stopColor="var(--bl-light-core)" stopOpacity="0.95" />
          <stop offset="1" stopColor="var(--bl-light)" stopOpacity="0" />
        </linearGradient>
        <filter id={id("soft")} x="-20%" y="-40%" width="140%" height="180%">
          <feGaussianBlur stdDeviation="7" />
        </filter>
        <mask id={id("reveal")} maskUnits="userSpaceOnUse" x="0" y="0" width="640" height="360">
          <g className={styles.aim}>
            <polygon points={cone} fill={`url(#${id("mask")})`} filter={`url(#${id("soft")})`} />
          </g>
        </mask>
        <clipPath id={id("batchline")}>
          <rect x="234" y="218" width="190" height="18" rx="3" />
        </clipPath>
      </defs>

      <Pack lit={false} batch={batch} />
      <g className={styles.revealLayer} mask={`url(#${id("reveal")})`}>
        <Pack lit batch={batch} />
      </g>

      <g clipPath={`url(#${id("batchline")})`}>
        <rect className={styles.scan} x="214" y="218" width="22" height="18" fill={`url(#${id("scan")})`} />
      </g>

      <g className={styles.aim}>
        <polygon className={styles.beam} points={cone} fill={`url(#${id("beam")})`} filter={`url(#${id("soft")})`} />
        <Torch />
        <circle className={styles.flare} cx="152" cy="214" r="9" />
      </g>
    </svg>
  );
}

/* ---------- component ---------- */

export function BatchlightBeam({ state, packBatch, card, children, className }: BatchlightBeamProps) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const rootRef = useRef<HTMLDivElement>(null);
  const [inView, setInView] = useState(true);

  // Pause the scene's animations while it is off screen.
  useEffect(() => {
    const el = rootRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([entry]) => setInView(entry?.isIntersecting ?? true), { threshold: 0 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div ref={rootRef} className={cx(styles.root, className)} data-state={state} data-inview={inView ? "true" : "false"}>
      <div className={styles.stageWrap} data-card={card ? "true" : "false"}>
        <div className={styles.stage}>
          <Scene uid={uid} batch={shortBatch(packBatch)} />
          {state === "idle" && <p className={styles.caption}>Looks up a batch in indexed official alerts</p>}
        </div>
        {card ?? (
          <div className={styles.slot} aria-hidden="true">
            <p className={styles.slotEyebrow}>Official record</p>
            <p className={styles.slotText}>After a check, the record appears here with the document it comes from.</p>
          </div>
        )}
      </div>
      {children && <div className={styles.ui}>{children}</div>}
    </div>
  );
}

export default BatchlightBeam;
