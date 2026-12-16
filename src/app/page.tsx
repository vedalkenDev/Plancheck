import Link from "next/link";
import { ArrowUpRight, ArrowRight, Plus, LockKeyhole } from "lucide-react";
import { ThemeToggle } from "@/components/theme-toggle";
import { BrandLockup } from "@/components/brand";
import { DrawingPreview } from "./drawing-preview";
import styles from "./landing.module.css";

export const metadata = {
  title: "PlanCheck — PDF plan checks for South African architects",
};

const steps = [
  ["Open your PDF", "Use the drawing set you already export from CAD. PlanCheck reads the sheets, notes and schedules on your device."],
  ["Find the fix", "Separate failed checks from items that need judgement. Follow the evidence back to the sheet where available."],
  ["Check the revision", "Compare the revised PDF with the previous set. Share an annotated PDF or an audit report with the team."],
];

const questions = [
  ["What does PlanCheck check?", "PlanCheck checks selected SANS 10400 requirements, including stair dimensions, window schedules and fenestration calculations. It uses printed values and drawing notes. Your team should verify the readings against the original sheets."],
  ["Does a pass mean council approval?", "No. PlanCheck is a pre-submission review tool. It does not cover the entire standard or replace professional sign-off, owner signatures or the municipality’s decision."],
  ["Which files can I use?", "Open a single or multi-sheet PDF up to 40 MB. Text-based exports from CAD work best. Check values read from scans carefully, especially dimensions."],
  ["Where do my drawings go?", "The drawing review runs in your browser. Your PDF stays on your device. If you choose to save a review, it stays in that browser, even after you sign out."],
];

function Join() {
  return <Link href="/waitlist" className={styles.cta}>Join the waitlist <ArrowRight size={18} aria-hidden /></Link>;
}

export default function Home() {
  return (
    <div className={styles.landing}>
      <header className={styles.header}>
        <nav aria-label="Main" className={styles.wrap}>
          <BrandLockup />
          <a className={styles.jump} href="#workflow">How it works</a>
          <a className={styles.jump} href="#questions">FAQ</a>
          <ThemeToggle className="size-10 border-0 bg-transparent shadow-none" />
          <Link href="/login">Sign in</Link>
          <Join />
        </nav>
      </header>
      <main>
        <section className={`${styles.wrap} ${styles.hero}`}>
          <div>
            <p className={styles.label}>For South African architects</p>
            <h1>Catch plan issues before council does<span>.</span></h1>
            <p className={styles.lead}>Check your PDF against selected SANS 10400 requirements. See what needs fixing and where to look on the drawing.</p>
            <Join />
            <p className={styles.note}>We’ll email you when your practice can get access.</p>
          </div>
          <DrawingPreview />
        </section>
        <section className={styles.band} id="workflow">
          <div className={styles.wrap}>
            <div className={styles.row}>
              <h2>From drawing to checklist.</h2>
              <p><LockKeyhole size={15} aria-hidden /> Your PDF stays on your device</p>
            </div>
            <ol className={styles.steps}>
              {steps.map(([title, text], i) => (
                <li key={title}>
                  <span>0{i+1}</span>
                  <h3>{title}</h3>
                  <p>{text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>
        <section className={`${styles.wrap} ${styles.faq}`} id="questions">
          <h2>Before you start</h2>
          <div>
            {questions.map(([title, answer]) => (
              <details key={title}>
                <summary>{title}<Plus aria-hidden size={19} /></summary>
                <p>{answer}</p>
              </details>
            ))}
          </div>
        </section>
        <section className={styles.end}>
          <div className={styles.wrap}>
            <div><h2>More architecture.<br />Less paperwork.</h2><Join /></div>
            <div className={styles.house} aria-hidden />
          </div>
        </section>
      </main>
      <footer className={styles.wrap}>
        <BrandLockup />
        <span>By Vedalken Dev</span>
        <Link href="/login">Sign in <ArrowUpRight size={15} aria-hidden /></Link>
      </footer>
    </div>
  );
}
