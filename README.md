# Plancheck

Architects upload a drawing and get a SANS 10400 checklist before they submit. Plancheck separates passed checks, failed checks, and items requiring review.

The live line is [github.com/vedalkenDev/Plancheck](https://github.com/vedalkenDev/Plancheck). Path discussed: [vedalken.dev/plancheck](https://vedalken.dev/plancheck).

Plancheck accepts PDF drawings only. Vector text and scanned sheets are read in the browser. Not a stamp. Not municipal approval. Competent person and owner signatures still required.

Product, engine pipeline, SANS drawing rules, and sample ground truth: [`docs/BLG-HANDOFF.md`](docs/BLG-HANDOFF.md). This week: [`docs/WEEK-PLAN.md`](docs/WEEK-PLAN.md). Dark dashboard is the UI.

## Run locally

```bash
npm install
cp .env.example .env.local
npm run dev
```

Fill `.env.local` with the PlanCheck Supabase URL and publishable key, plus `WAITLIST_SHEET_URL` and `WAITLIST_SECRET`. Sign-in is an email field; it does not use Google.

Open [http://127.0.0.1:43173/login](http://127.0.0.1:43173/login). Unauthenticated visits to `/` and `/plancheck` redirect there.

```bash
npm test
npm run build
```

## Sign-in

Write an email on `/login`. Allowed addresses open `/plancheck`. Any other address lands on `/waitlist`, where we collect name, email, and position into the waitlist sheet.

## Flow

1. Enter an allowed email, or leave a name on the list.
2. Choose a council PDF, or run a sample.
3. Read the findings and warnings. Failed checks include proposed changes. Review items identify evidence to verify, such as unreadable sheets and incomplete stair measurements.
4. Expand **Evidence** or **Calculation and sources** in a finding. Select a quoted line to open its sheet and highlight the source. The same controls are available in fullscreen review.
5. Select **Save on this device** to keep a version. Select **Compare revised PDF** to check the next version against the open drawing.
6. Download the paginated **audit PDF**, a `.txt` checklist or an annotated PDF. The audit PDF includes the revision comparison and action status. All exports include warnings and review items. The annotated PDF uses available space on eligible vector sheets and adds notes pages for overflow. Pages containing raster images or incomplete path data are excluded from placement.

## Revisions and privacy

Every new PDF starts in memory with a fresh checklist. A tick records a review action and never changes the audit verdict. Comparison matches checks by rule ID. New failures, unchanged failures, changed findings, explicit passes and uncertain results appear separately. Missing results, lost observation labels and unreadable sheets cannot establish a resolution. Confirm that both drawings cover the same project and scope.

Save the original before comparing and save the revision separately to reopen the comparison. **Project history** lists saved versions and offers **Reopen** and **Delete**. Removing a baseline also removes its link to the comparison. Reopening reuses the saved extraction, reruns the current rules and restores ticks only for unchanged failures. Upload again to run newer extraction or OCR.

Saving stores the PDF, extracted drawing data, audit and review ticks in IndexedDB for the current sign-in on this browser. Ticks then save automatically for that version. Data persists after sign-out and is accessible to people with access to the browser profile. Use a trusted device. Clearing site data or browser eviction can remove these copies. Keep original drawings separately.

## Reading the evidence

Sheet numbers follow PDF page order. Highlights cover reconstructed lines or OCR boxes. A missing note may have no source location. Scans, rotated lettering and tightly spaced dimensions can require manual checking.

Select a quote and use the previous and next source arrows to compare evidence across sheets. On appended PDF notes pages, blue quotes link to the original sheet. OCR scores reflect recognition confidence. Plancheck drops lines below 40 and sends otherwise passing checks with cited OCR scores below 70 to review. Matching vector and OCR text counts once when the boxes overlap at the same location.

Parking compares the printed provided and required counts. A slash pair reads as provided / required. Incomplete or conflicting counts need review. A shortfall shows the extra bays needed against the printed requirement. Plancheck does not look up municipal parking limits.

Printed percentages and calculated glazing areas are shown separately. The calculation uses the schedule dimensions, quantities and nett floor area for each storey. Identical schedule entries count once. Confirm quantities explicitly when the same type is used several times. Conflicting inputs go to review.

Try **Courtyard house** for two stair flights, a missing pane schedule and a printed percentage that differs from the calculation. Try **Office** to inspect conflicting revisions.

## Test environment

CI uses Node 22. Run `npm test` to check PDF extraction, OCR, audit results and annotated exports. The Marine Drive and Hartley regression tests use the same PDFs available in the app.

Before release, run `npm test`, `npm run lint`, `npm run build`, `npm run test:browser` and `npm run benchmark:pdf`. The Chromium smoke test uses `/usr/bin/chromium` or `CHROMIUM_PATH`. It mounts the real client with application CSS in an isolated browser, uploads two vector fixtures, checks opt-in storage, saves and reopens a comparison, reads downloaded report text, checks both other downloads and deletes the versions. It also checks for horizontal overflow at 390 px. Test authenticated routing and scanned uploads separately in staging.

The benchmark times extraction and rule evaluation separately for three vector samples and one scan in a single Node process. The first sample includes PDF engine startup. OCR needs English trained data and may download it on first use. Compare repeated runs on the same host with the same cache state.

Run `npx tsx scripts/build-sample-pdfs.ts` to regenerate the eight synthetic PDF samples. Pass an output directory to write copies elsewhere. The original sheets in [public/samples](public/samples/SOURCES.md) are static fixtures.

PDF export loads [DejaVu Sans](public/fonts/DejaVuSans.ttf) locally and embeds the glyphs used in the annotations. Keep the [font license](public/fonts/DejaVu-LICENSE.txt) with the font.
