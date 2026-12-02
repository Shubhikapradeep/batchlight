import { LookupExperience } from "@/components/LookupExperience/LookupExperience";
import { SiteFooter, SiteHeader } from "@/components/Site/Site";
import { normaliseBaseUrl } from "@/lib/api/client";
import { STATUS_COPY } from "@/lib/presentation";
import { VERIFY_STATUSES } from "@/lib/api/types";
import styles from "./page.module.css";

export default function Home() {
  const connected = normaliseBaseUrl(process.env.NEXT_PUBLIC_BATCHLIGHT_API_URL) !== null;

  return (
    <>
      <SiteHeader />
      <main className={styles.main}>
        <section className={styles.hero} aria-labelledby="hero-title">
          <div className={styles.heroText}>
            <p className={styles.status}>
              <span className={styles.dot} data-connected={connected ? "true" : "false"} aria-hidden="true" />
              {connected ? "Research prototype" : "Research prototype · lookups not connected yet"}
            </p>
            <h1 id="hero-title" className={styles.title}>
              Batchlight
            </h1>
            <p className={styles.tagline}>A little light on every batch.</p>
            <p className={styles.lede}>
              Check a medicine batch against indexed official Indian drug-quality alerts. Every result names the
              official document it comes from, and none of them call a medicine safe.
            </p>
          </div>
          <div id="check" className={styles.check} tabIndex={-1}>
            <LookupExperience />
          </div>
        </section>

        <section id="results" className={styles.section} aria-labelledby="results-title">
          <h2 id="results-title" className={styles.h2}>
            What a result means
          </h2>
          <p className={styles.intro}>
            Batchlight reports what official alert records say about a batch. It does not test the pack in your hand.
          </p>
          <dl className={styles.legend}>
            {VERIFY_STATUSES.map((s) => (
              <div key={s} className={styles.legendRow}>
                <dt>
                  <span className={styles.pill} data-tone={STATUS_COPY[s].tone}>
                    {STATUS_COPY[s].label}
                  </span>
                </dt>
                <dd>{STATUS_COPY[s].meaning}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section id="records" className={styles.section} aria-labelledby="records-title">
          <h2 id="records-title" className={styles.h2}>
            Where the records come from
          </h2>
          <div className={styles.prose}>
            <p>
              Batchlight is being built to index the monthly alerts that the Central Drugs Standard Control Organisation
              (CDSCO) publishes for drug samples found not of standard quality or spurious.
            </p>
            <p>
              {connected
                ? "Each result card names the document, page and reporting period it comes from, and how recently the records were checked."
                : "That index is not built yet. Until it is, lookups are not connected and this page gives no results."}
            </p>
            <p>
              A laboratory finding applies to the batch that was tested. Only sampled batches are tested, so most
              batches never appear in any alert, and an absent alert says nothing about quality.
            </p>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
