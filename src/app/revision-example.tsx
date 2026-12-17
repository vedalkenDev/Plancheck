"use client";

import { useState } from "react";
import styles from "./landing.module.css";

export function RevisionExample() {
  const [revised, setRevised] = useState(true);
  return (
    <figure className={styles.sectionDrawing} data-theme-panel>
      <div data-theme-actions className={styles.switcher} role="group" aria-label="Stair drawing revision">
        {[false, true].map((next) => (
          <button key={String(next)} type="button" aria-pressed={next === revised} onClick={() => setRevised(next)}>
            Revision 0{next ? 2 : 1}
          </button>
        ))}
      </div>
      <svg viewBox="0 0 540 285" fill="none" stroke="currentColor" aria-hidden="true">
        <defs>
          <pattern id="sectionHatch" width="6" height="6" patternUnits="userSpaceOnUse">
            <path d="M0 6L6 0" opacity=".45" />
          </pattern>
        </defs>
        <path d="M25 235H109V200H161V165H213V130H265V95H317V60H369V25H508V52H388L76 262H25Z" fill="url(#sectionHatch)" strokeWidth="2"/>
        <path d="M25 230H104V195H156V160H208V125H260V90H312V55H364V20H508" />
        <path d="M107 200H46M107 235H46M56 185V249M48 208L64 192M48 243L64 227" />
        <text x="26" y="189" stroke="none" fill="currentColor" fontSize="17">175</text>
        <g key={Number(revised)} className={styles.dimension} stroke="var(--signal)">
          <path pathLength="1" d="M213 130V51M265 130V51M189 63H289M205 71L221 55M257 71L273 55" />
          <path d="M213 130h52" strokeWidth="5" />
          <text x="239" y="45" textAnchor="middle" stroke="none" fill="var(--signal)" fontSize="21">{revised ? "260" : "?"}</text>
        </g>
        <path d="M25 235H508M369 25H400" strokeDasharray="10 4 2 4" opacity=".35" />
        <path d="M452 235l12 -14h-24Z" fill="currentColor"/>
        <text x="412" y="211" stroke="none" fill="currentColor" fontSize="16">±0.000</text>
      </svg>
      <figcaption aria-live="polite" aria-atomic="true">
        <strong>{revised ? "Dimensions passed" : "Dimensions for review"}</strong>
        <span>175 mm riser · {revised ? "260 mm going" : "Going missing"}</span>
      </figcaption>
    </figure>
  );
}
