import { z } from "zod";
import { CLAUSE, type CheckId } from "../lib/sans/clauses";
import { glazingLimit, glazingScope, notice, stairLimit, stairScope } from "./checks";

type Explanation = {
  how: "measured" | "notes" | "measured or notes";
  check: string;
  why: string;
  adjustment: string;
  notChecked: string;
  limit?: string;
};

const explanations: Record<CheckId, Explanation> = {
  "readable-text": {
    how: "notes", check: "We count readable text fragments.",
    why: "An image-only sheet can hide notes and dimensions.",
    adjustment: "Export a searchable PDF from CAD.", notChecked: "Visual legibility.",
  },
  occupancy: {
    how: "notes", check: "We look for an occupancy code in the drawing text.",
    why: "The code affects which checks apply.",
    adjustment: "Confirm the use and mark its code on the titleblock.", notChecked: "Correct classification.",
  },
  address: {
    how: "notes", check: "We look for an address and conflicting numbers on the same street.",
    why: "A wrong number can link the application to another site.",
    adjustment: "Match the street and number across the set.", notChecked: "Property records.",
  },
  titleblocks: {
    how: "notes", check: "We compare likely project title lines.",
    why: "An old title can identify the wrong job.",
    adjustment: "Use the same project title on every sheet.", notChecked: "Graphical titleblocks.",
  },
  "xa-fenestration": {
    how: "measured or notes", check: "We divide window area by nett floor area for each storey. The drawing audit can also read printed percentages or a SANS 204 note.",
    why: "The ratio determines whether the simplified energy check applies.",
    adjustment: "Confirm sizes, quantities and areas. If over the limit, reduce glazing or use SANS 204.",
    limit: glazingLimit, notChecked: glazingScope,
  },
  "window-schedule": {
    how: "measured or notes", check: "We look for overall and pane sizes by type. A schedule note alone can also be detected.",
    why: "Overall dimensions alone can hide different pane sizes.",
    adjustment: "Dimension the unit and each pane on the type elevation.", notChecked: "Glass selection or support design.",
  },
  "part-r": {
    how: "notes", check: "We look for stormwater and disposal notes.",
    why: "Reviewers need to trace runoff.", adjustment: "Mark the drainage route and disposal point.",
    notChecked: "Drainage capacity.",
  },
  "part-m": {
    how: "measured", check: "We compare each flight’s riser and going with the limits.",
    why: "High risers and short goings make steps harder to use.",
    adjustment: "Dimension each flight and correct any high riser or short going.",
    limit: stairLimit, notChecked: stairScope,
  },
  "part-d": {
    how: "measured or notes", check: "We read the barrier height and look for enclosure, opening and gate wording.",
    why: "Gaps in a pool barrier can allow unintended access.",
    adjustment: "Show the barrier height, opening sizes and self-closing, self-latching gate.",
    notChecked: "Actual openings or gate operation.",
  },
  "part-k": {
    how: "notes", check: "We look for a boundary wall note.",
    why: "The reviewer needs to identify boundary work.",
    adjustment: "Show the wall location and construction detail.", notChecked: "Stability or dimensions.",
  },
  "part-s": {
    how: "notes", check: "We look for access routes, ramps or accessible facility notes.",
    why: "An access heading alone tells little about the route.",
    adjustment: "Trace the accessible route and label facilities.", notChecked: "Gradients, widths or clearances.",
  },
  "part-t": {
    how: "notes", check: "We look for fire protection and escape wording and use occupancy to flag missing notes.",
    why: "Reviewers need to find the proposed escape provisions.",
    adjustment: "Show the escape routes and protection measures for this occupancy.", notChecked: "Fire design or travel distances.",
  },
  "part-o": {
    how: "measured or notes", check: "We read lighting power density in W/m² or look for a statement about the cap.",
    why: "Conflicting figures make the lighting proposal hard to verify.",
    adjustment: "Confirm the lighting calculation and print a consistent W/m² figure.", notChecked: "Actual power demand or the applicable cap.",
  },
  parking: {
    how: "measured", check: "We compare printed bay counts provided and required.",
    why: "The drawing can show fewer bays than its own stated requirement.",
    adjustment: "Verify the local zoning requirement and show any missing bays.", notChecked: "Local rates or bay dimensions.",
  },
  coverage: {
    how: "measured or notes", check: "We read printed percentages or wording about the coverage limit.",
    why: "The proposed footprint needs a zoning comparison.",
    adjustment: "Show proposed and permitted coverage under the local scheme.", notChecked: "Footprint geometry or the zoning limit.",
  },
  "site-area": {
    how: "measured or notes", check: "We look for a stated site area in m² and compare printed figures.",
    why: "Area calculations depend on the right parcel size.",
    adjustment: "Check the survey and correct the titleblock area.", notChecked: "Survey boundaries.",
  },
  signatures: {
    how: "notes", check: "We look for names near signature fields and words indicating missing signatures.",
    why: "Blank fields can leave an application incomplete.",
    adjustment: "Check owner and competent-person signatures.", notChecked: "Signature authenticity.",
  },
  "eng-packs": {
    how: "notes", check: "We look for words saying engineering packs are attached or outstanding.",
    why: "A pending pack can delay review.",
    adjustment: "Attach the required packs and update the note.", notChecked: "Presence or contents of attachments.",
  },
};

export const checkIds = Object.keys(CLAUSE) as CheckId[];
export const explainInput = z.strictObject({
  id: z.enum(checkIds),
  detail: z.string().trim().max(2000).optional().describe("Optional PlanCheck result detail, treated as supplied context only."),
});

export function explainCheck({ id, detail }: z.infer<typeof explainInput>) {
  const info = explanations[id];
  const clause = CLAUSE[id];
  const text = [
    `${id} · ${clause} · ${info.how}`, detail && `Reported detail — ${detail}`,
    info.check, info.limit, info.why, info.adjustment, `Not checked — ${info.notChecked}`, notice,
  ].filter(Boolean).join("\n");
  return { text, data: { id, detail, clause, ...info, notice } };
}
