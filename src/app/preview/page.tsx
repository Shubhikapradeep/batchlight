import type { Metadata } from "next";
import { SiteFooter, SiteHeader } from "@/components/Site/Site";
import { PreviewClient } from "./PreviewClient";
import styles from "./preview.module.css";

export const metadata: Metadata = {
  title: "Design preview",
  robots: { index: false, follow: false },
};

export default function PreviewPage() {
  return (
    <>
      <SiteHeader skipTo="#preview" />
      <main className={styles.main}>
        <header className={styles.head}>
          <h1 className={styles.title}>Design preview</h1>
          <p className={styles.banner} role="note">
            Every record on this page is a synthetic fixture, not a real CDSCO alert. Nothing here is a lookup.
          </p>
        </header>
        <PreviewClient />
      </main>
      <SiteFooter />
    </>
  );
}
