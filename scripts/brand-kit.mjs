import assert from "node:assert/strict";
import { copyFile, mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { basename, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const manifest = JSON.parse(await readFile(join(root, "brand.json"), "utf8"));
const { assets, colors, themes, type, logo } = manifest;
const css = await readFile(join(root, "src/app/globals.css"), "utf8");

function luminance(hex) {
  const linear = hex.slice(1).match(/../g).map(pair => {
    const n = parseInt(pair, 16) / 255;
    return n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
}

for (const theme of Object.values(themes)) {
  assert.ok(assets[theme.logo]);
  for (const [a, b] of [["surface", "text"], ["panel", "text"], ["action", "onAction"]]) {
    const [low, high] = [a, b].map(key => luminance(colors[theme[key]])).sort((x, y) => x - y);
    assert.ok((high + 0.05) / (low + 0.05) >= 4.5, `Insufficient contrast for ${a} and ${b}`);
  }
}
for (const name of ["graphite", "paper", "signal"]) {
  assert.ok(css.toLowerCase().includes(`--${name}: ${colors[name].toLowerCase()}`), name);
}
assert.deepEqual((await readdir(join(root, "public/brand"))).sort(), Object.values(assets).map(name => basename(name)).sort());
for (const key of ["mark", "lockup", "house", "scan"]) {
  const svg = await readFile(join(root, assets[key]), "utf8");
  assert.match(svg, /@media \(prefers-color-scheme: dark\)/, `${key} must adapt to its surface`);
}
const symbol = await readFile(join(root, assets.mark), "utf8");
assert.equal(symbol.match(/<circle /g)?.length, logo.grid[0] * logo.grid[1]);
const destination = process.argv[2] && resolve(process.argv[2]);
if (destination) {
  await mkdir(destination);
  for (const dir of ["Artwork", "Fonts"]) await mkdir(join(destination, dir));
}

async function pack(file, folder = "") {
  const source = join(root, file);
  const target = folder ? folder + "/" + basename(file) : basename(file);
  assert.ok((await readFile(source)).length, file);
  if (destination) await copyFile(source, join(destination, target));
  return target;
}

for (const key of Object.keys(assets)) assets[key] = await pack(assets[key], "Artwork");
for (const style of [type.body, type.technical]) style.font = await pack(style.font, "Fonts");
for (const key of ["pdfHeading", "license"]) type[key] = await pack(type[key], "Fonts");
await pack(manifest.guidelines);
if (destination) {
  await writeFile(join(destination, "brand.json"), JSON.stringify(manifest, null, 2) + "\n");
  await writeFile(join(destination, "AGENTS.md"), "# PlanCheck\n\nRead DESIGN.md and brand.json before using this kit. Paths are relative to this directory.\n");
}
console.log(`Verified ${Object.keys(assets).length} assets, fonts, grid and theme contrast.`);
