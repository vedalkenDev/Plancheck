import type { ReactNode } from "react";
import { BrandLockup } from "@/components/brand";
import { ThemeToggle } from "@/components/theme-toggle";
import styles from "./access.module.css";

export function Access({ children }: { children: ReactNode }) {
  return (
    <main className={`public-screen ${styles.access}`}>
      <div className={styles.panel}>
        <header>
          <BrandLockup />
          <ThemeToggle className="size-10 rounded-full border-0 bg-transparent shadow-none" />
        </header>
        <section className={styles.content}>{children}</section>
        <footer>Pre-submission review only. Municipal approval and professional sign-off remain separate.</footer>
      </div>
      <figure className={styles.drawing}>
        <div className={styles.index}>
          <span>PC–01 &nbsp; / &nbsp; House study</span>
          <span>Axonometric</span>
        </div>
        <div className={styles.house} role="img" aria-label="Exploded architectural drawing of a two-storey house with an orange screened facade" />
        <figcaption>
          <strong>More architecture.<br />Less paperwork.</strong>
          <p>Check your PDF against selected SANS 10400 requirements before it leaves the practice.</p>
        </figcaption>
      </figure>
    </main>
  );
}
