import Link from "next/link";
import { ArrowDown, ArrowUp, ArrowRight, Plus, LockKeyhole } from "lucide-react";
import { ThemeToggle } from "@/components/theme-toggle";
import { BrandLockup } from "@/components/brand";
import { DrawingPreview } from "./drawing-preview";
import { FooterPulse, DotAccent } from "./brand-pulse";
import { FilmPlayer } from "./film-player";
import { PavilionMotion } from "./pavilion-motion";
import { RevisionExample } from "./revision-example";
import styles from "./landing.module.css";

export const metadata = {
  title: "PlanCheck — PDF plan checks for South African architects",
};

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
    <div className={styles.landing} id="top">
      <header className={styles.header}>
        <nav aria-label="Main" className={styles.wrap}>
          <BrandLockup />
          <a className={styles.jump} href="#workflow">How it works</a>
          <a className={styles.jump} href="#revisions">Revisions</a>
          <a className={styles.jump} href="#questions">FAQ</a>
          <ThemeToggle className="size-10 border-0 bg-transparent shadow-none" />
          <Link href="/login">Sign in</Link>
          <Join />
        </nav>
      </header>
      <main>
        <section className={`${styles.wrap} ${styles.hero}`}>
          <div>
            <p className={styles.label}><DotAccent />For South African architects</p>
            <h1>Catch drawing issues before submission.</h1>
          </div>
          <div>
            <p className={styles.lead}>Review your PDF against selected SANS 10400 requirements. Find missing dimensions and conflicting notes before your plans go to council.</p>
            <div className={styles.actions} data-theme-actions>
              <Join />
              <a href="#demo">Try the demo <ArrowDown size={17} aria-hidden /></a>
              <FilmPlayer />
            </div>
          </div>
        </section>
        <DrawingPreview />
        <section className={styles.band} id="workflow">
          <div className={styles.wrap}>
            <div className={styles.row}>
              <h2>How the review works</h2>
              <p><LockKeyhole size={15} aria-hidden /> Your PDF stays on your device</p>
            </div>
            <p className={styles.intro}>Open the PDF you export from CAD. PlanCheck reads the sheets together and separates failed checks from items that need your judgement. Select a source to find the note on the drawing.</p>
            <div className={styles.feature}>
              <div className={styles.copy}>
                <p className={styles.label}>Part XA / Fenestration</p>
                <h2>Does the schedule agree with the title block?</h2>
                <p>The title block says 12% glazing. The overall window sizes and quantities add up to 10.8 m² on a 60 m² floor. That puts the figure at 18%.</p>
                <p>PlanCheck calculates the ratio by storey when the schedule and floor areas provide enough detail. You can see which figures to check before changing the drawing.</p>
              </div>
              <figure className={styles.schedule} data-theme-panel>
                <figcaption className={styles.caption}><span>Example / A–601</span><span>Ground floor</span></figcaption>
                <svg viewBox="0 0 540 200" stroke="currentColor" fill="none" aria-hidden="true">
                  <path d="M16 161H524M55 161V53H217V161M59 157V57H213V157ZM134 57V157M138 57V157M345 161V80H453V161M349 157V84H449V157Z" strokeWidth="2" />
                  <path d="M59 57L134 107L59 157M349 157L399 84L449 157" strokeDasharray="5 4" />
                  <path d="M55 47V22M217 47V22M43 33H229M49 39L61 27M211 39L223 27M345 74V49M453 74V49M333 60H465M339 66L351 54M447 66L459 54" opacity=".65" />
                  <g stroke="none" fill="currentColor" fontSize="16" textAnchor="middle">
                    <text x="136" y="22">1 800</text><text x="399" y="49">1 200</text>
                    <text x="136" y="187">W02</text><text x="399" y="187">W03</text>
                  </g>
                </svg>
                <table aria-label="Example window schedule">
                  <thead><tr><th>Type</th><th>Size (mm)</th><th>Qty</th><th>Area</th></tr></thead>
                  <tbody>
                    <tr><th scope="row">W02</th><td>1 800 × 1 200</td><td>4</td><td>8.64 m²</td></tr>
                    <tr><th scope="row">W03</th><td>1 200 × 900</td><td>2</td><td>2.16 m²</td></tr>
                  </tbody>
                </table>
                <dl><div><dt>Title block</dt><dd>12%</dd></div><div><dt>Calculated</dt><dd>18%</dd></div></dl>
              </figure>
            </div>
          </div>
        </section>
        <section className={styles.revisions} id="revisions">
          <div className={`${styles.wrap} ${styles.feature}`}>
            <div className={styles.copy}>
              <p className={styles.label}>Part M / Stair example</p>
              <h2>What changed since the last review?</h2>
              <p>On A–101, the first stair note gives the riser height but leaves out the going. Switch between revisions to see how the extra dimension changes the result.</p>
              <p>Compare the revised PDF with the previous set. A tick records work done. Only a passing check can resolve a finding. Missing evidence stays flagged for review.</p>
            </div>
            <RevisionExample />
          </div>
        </section>
        <section className={styles.band} id="handover">
          <div className={`${styles.wrap} ${styles.feature}`}>
            <div className={styles.copy}>
              <p className={styles.label}>Review handover</p>
              <h2>Give the team a list of what’s left.</h2>
              <dl className={styles.exports}>
                <dt>Annotated PDF</dt>
                <dd>Show the drafter what to fix. PlanCheck places notes in clear space or adds a notes sheet when space is tight.</dd>
                <dt>Audit PDF</dt>
                <dd>Send the principal the findings, supporting evidence and revision comparison for review.</dd>
                <dt>Text checklist</dt>
                <dd>Copy the outstanding actions into your practice’s task list.</dd>
              </dl>
            </div>
            <figure className={styles.report} data-theme-panel>
              <figcaption className={styles.caption}><BrandLockup />Example audit</figcaption>
              <h3>Courtyard house</h3>
              <p>Revision 02 compared with revision 01</p>
              <dl>
                <dt>Resolved</dt><dd><strong>Stair dimensions</strong>Going added at 260 mm. Riser remains 175 mm.</dd>
                <dt>Remaining</dt><dd><strong>Ground floor glazing</strong>Check the 12% in the title block against the 18% calculated from the schedule.</dd>
                <dt>Remaining</dt><dd><strong>Window schedule</strong>W02 has an overall size. Add its individual pane sizes.</dd>
                <dt>Remaining</dt><dd><strong>Pool enclosure</strong>Show the barrier and gate on A–101.</dd>
              </dl>
            </figure>
          </div>
        </section>
        <section className={`${styles.wrap} ${styles.faq}`} id="questions">
          <h2>Common questions</h2>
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
            <PavilionMotion />
          </div>
        </section>
      </main>
      <footer className={styles.colophon}>
        <nav aria-label="Footer" className={styles.wrap}>
          <a href="#demo">Try the demo</a>
          <a href="#workflow">How it works</a>
          <a href="#revisions">Revisions</a>
          <a href="#questions">FAQ</a>
          <Link href="/login">Sign in</Link>
        </nav>
        <div className={styles.signature} role="img" aria-label="PlanCheck" />
        <FooterPulse />
        <div className={`${styles.wrap} ${styles.credit}`}>
          <span>By Vedalken Dev</span>
          <a href="#top">Back to top <ArrowUp size={16} aria-hidden /></a>
        </div>
      </footer>
    </div>
  );
}
