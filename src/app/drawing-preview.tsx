"use client";

import { useState } from "react";
import { ArrowLeft, ArrowRight, LocateFixed } from "lucide-react";
import styles from "./landing.module.css";

const findings = [
  { part: "M", title: "Stair dimensions", detail: "The stair note gives a riser height but no going. Add the tread dimension to the drawing.", x: 340, y: 138, width: 118, height: 102 },
  { part: "N", title: "Window schedule", detail: "W02 is marked on the plan. Add its pane sizes to the window schedule for review.", x: 125, y: 68, width: 139, height: 51 },
  { part: "D", title: "Pool enclosure", detail: "The pool is shown without enclosure notes. Identify the barrier and gate on the sheet.", x: 326, y: 323, width: 174, height: 75 },
];

export function DrawingPreview() {
  const [index, setIndex] = useState(0);
  const issue = findings[index];
  return (
    <figure className={styles.preview} aria-label="Illustrative drawing review">
      <div className={styles.caption}>
        <span>Illustrative review</span><span>A–101 / Ground floor</span>
      </div>
      <div className={styles.drawing}>
      <svg viewBox="0 0 590 425" className={styles.plan} aria-hidden="true" fill="none" stroke="currentColor">
        <defs>
          <pattern id="water" width="9" height="9" patternUnits="userSpaceOnUse">
            <path d="M0 9L9 0" strokeWidth=".7" opacity=".5" />
          </pattern>
        </defs>
        <g opacity=".42" strokeWidth=".9">
          <path d="M74 12V411M299 12V411M510 12V411M36 91H560M36 258H560M36 304H560" strokeDasharray="9 4 2 4"/>
          <path d="M58 33H525M58 60H525M48 75V326M65 69L83 51M290 69L308 51M501 69L519 51M65 42L83 24M501 42L519 24M40 99L56 83M40 312L56 296"/>
          <path d="M109 304V379H297V304M297 358H335M490 358H535V48H510" />
          {Array.from({length: 11}, (_, i) => <path key={i} d={`M109 ${310+i*6}h188`}/>)}
        </g>
        <g strokeWidth="6" strokeLinecap="square">
          <path d="M129 91H74V304H112M264 304H299V260M299 217V91H258M299 91H339M464 91H510V150M510 202V304H478M344 304H299M74 197H157M202 197H231V91M299 256H443M486 256H510"/>
        </g>
        <g strokeWidth="1.4">
          <path d="M129 87H258V95H129ZM129 91H258M193 87V95M339 87H464V95H339ZM339 91H464M402 87V95M506 150H514V202H506Z"/>
          <path d="M112 300H264V308H112ZM112 304H264M188 299V309M344 300H478V308H344ZM344 304H478M411 300V308"/>
          <path d="M159 197V155A42 42 0 0 1 201 197M299 258H258A41 41 0 0 1 299 217M444 256V298A42 42 0 0 0 486 256"/>
          <path d="M351 149H447V216H351ZM351 182H431M430 149V216M350 165H434V198H350M359 192L350 198L359 204"/>
          {Array.from({length: 7}, (_,i)=><path key={i} d={`M${361+10*i} 149v67`}/>)}
          <path d="M337 334H489V388H337Z M343 340H483V382H343Z" fill="url(#water)" />
        </g>
        <g opacity=".66">
          <path d="M87 111H165V177H87ZM87 128H165M92 116H121V124H92ZM130 116H160V124H130ZM177 104H219V123H177ZM198 104V123"/>
          <rect x="91" y="212" width="94" height="32" rx="4" />
          <path d="M91 219H185M98 219V244M177 219V244M138 219V244M111 255H166V278H111ZM236 212H279V286H236Z"/>
          {[225,249,273].map(y=><g key={y}><circle cx="227" cy={y} r="6"/><circle cx="288" cy={y} r="6"/></g>)}
          <circle cx="154" cy="344" r="21"/><circle cx="154" cy="344" r="15"/>
          <path d="M119 344H189M154 314V374M224 315H251V365H224ZM259 315H286V365H259Z"/>
        </g>
        <g stroke="none" fill="currentColor" textAnchor="middle" fontSize="11">
          <text x="292" y="26">12 000</text><text x="187" y="54">6 200</text><text x="405" y="54">5 800</text>
          <text transform="translate(41 197) rotate(-90)">5 860</text>
          <text x="193" y="111">W02</text><text x="403" y="111">W03</text>
          <text x="399" y="232">RISER 175</text><text x="414" y="365">POOL</text>
        </g>
        <g className={styles.highlight}>
          <rect x={issue.x} y={issue.y} width={issue.width} height={issue.height} fill="currentColor" fillOpacity=".14" strokeWidth="2"/>
        </g>
      </svg>
      {findings.map((finding, i) => (
        <button
          key={finding.part}
          type="button"
          className={styles.pin}
          style={{ left: `${100 * (finding.x + finding.width) / 590}%`, top: `${100 * finding.y / 425}%` }}
          aria-pressed={i === index}
          aria-label={`Inspect ${finding.title.toLowerCase()}`}
          onClick={() => setIndex(i)}
        >
          {String(i+1).padStart(2, "0")}
        </button>
      ))}
      </div>
      <figcaption>
        <div className={styles.controls}>
          <span><LocateFixed size={15} aria-hidden /> 0{index+1} / 0{findings.length} &nbsp; Part {issue.part}</span>
          <button type="button" aria-label="Previous finding" onClick={()=>setIndex((index+findings.length-1)%findings.length)}><ArrowLeft size={17}/></button>
          <button type="button" aria-label="Next finding" onClick={()=>setIndex((index+1)%findings.length)}><ArrowRight size={17}/></button>
        </div>
        <div aria-live="polite" aria-atomic="true"><h3>{issue.title}</h3><p>{issue.detail}</p></div>
      </figcaption>
    </figure>
  );
}
