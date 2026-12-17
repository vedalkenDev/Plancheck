# PlanCheck identity

Open [the identity guide](index.html) after installing the project dependencies. The guide uses local Geist fonts and artwork. The Dark mode switch changes all four sheets together. It starts with the system preference and remembers your choice. Print with background graphics enabled for the four-sheet PDF in the selected theme.

## Source and exports

The 12 × 12 matrix and compact 5 × 6 letter live in [the asset generator](../../scripts/brand.py). The outlined [wordmark](../../public/brand/wordmark.svg) is its source for the lettering. Keep its spacing intact. Run `python3 scripts/brand.py` with librsvg’s `rsvg-convert` on PATH to refresh the generated files. The build uses the checked-in artwork and does not run the generator.

- Use `lockup.svg`, `mark.svg` and `house.svg` in both themes. Set CSS `color-scheme` to `light` or `dark` on their container to match the surface. The Signal logo option appears on graphite.
- Use the transparent high-resolution `lockup.png` for the PDF title block. The body font retains support for technical symbols. Keep the header off the original drawing.
- Use `app.svg` for square app icons, `favicon.ico` for legacy tabs and `favicon.svg` for scalable tabs.
- Use `scan.svg` only during active work. The 12 rows fade in sequence, 80 ms apart. Reduced motion keeps them static. The host element supplies the light or dark colour scheme and the adjacent text announces progress.
- Reserve #FF8853 for accents and dark surfaces. Use #A43C16 for actions on paper. Communicate findings with explicit status text.

## Agent handoff

Read [DESIGN.md](../../DESIGN.md) and [brand.json](../../brand.json). Run `node scripts/brand-kit.mjs` to check the asset inventory, fonts, logo geometry and contrast. Pass a new output directory to build a standalone agent kit with portable paths. The adaptive house illustration lives alongside the wordmark in the artwork directory.
