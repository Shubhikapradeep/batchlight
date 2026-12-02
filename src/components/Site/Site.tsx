import Link from "next/link";
import styles from "./Site.module.css";

export function BrandMark() {
  return (
    <svg className={styles.mark} viewBox="0 0 32 32" aria-hidden="true" focusable="false">
      <rect width="32" height="32" rx="8" fill="#0d1830" />
      <path d="M10 15.2 28 9v14l-18-6.2z" fill="#7fe6f2" opacity="0.55" />
      <rect x="3" y="13.5" width="8" height="5" rx="1.6" fill="#d8dde5" />
      <circle cx="10.6" cy="16" r="1.8" fill="#eafdff" />
    </svg>
  );
}

export function SiteHeader({ skipTo = "#check" }: { skipTo?: string }) {
  return (
    <>
      <a className={styles.skip} href={skipTo}>
        Skip to the batch check
      </a>
      <header className={styles.header}>
        <div className={styles.inner}>
          <Link href="/" className={styles.brand}>
            <BrandMark />
            <span>Batchlight</span>
          </Link>
          <nav aria-label="Main" className={styles.nav}>
            <Link href="/#results">What results mean</Link>
            <Link href="/#records">About the records</Link>
            <Link href="/preview">Design preview</Link>
          </nav>
        </div>
      </header>
    </>
  );
}

export function SiteFooter() {
  return (
    <footer className={styles.footer}>
      <div className={styles.inner}>
        <p>
          <strong>Batchlight</strong> is a student project and research prototype. It is not affiliated with CDSCO or any government body,
          and it is not medical advice.
        </p>
        <p className={styles.quiet}>
          If you are worried about a medicine, talk to a pharmacist or your prescribing clinician.
        </p>
      </div>
    </footer>
  );
}
