import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { build } from "esbuild";
import { chromium } from "playwright-core";
import { extractText } from "unpdf";
import postcss from "postcss";
import tailwind from "@tailwindcss/postcss";

// Mount the real client on a browser-only origin. No server routes or account required.
const bundle = await build({
  stdin: {
    contents: `
      import { createRoot } from "react-dom/client";
      import { PlancheckApp } from "@/components/PlancheckApp";
      import { Providers } from "@/components/providers";
      createRoot(document.getElementById("app")).render(
        <Providers><PlancheckApp userEmail="test@example.org" /></Providers>
      );`,
    loader: "tsx",
    resolveDir: process.cwd(),
  },
  alias: { "@napi-rs/canvas": "./src/lib/pdf/canvas-stub.ts" },
  bundle: true, minify: true, write: false, jsx: "automatic", format: "esm", platform: "browser",
  define: { "process.env.NODE_ENV": '"production"' },
});
const from = "src/app/globals.css";
const { css } = await postcss([tailwind()]).process(await readFile(from, "utf8"), { from });
const fonts = ["sans", "mono"].map(family => {
  const name = family === "sans" ? "Geist" : "GeistMono";
  return `@font-face{font-family:${name};src:url("/${name}.woff2");font-weight:100 900}
    :root{--font-geist-${family}:${name}}`;
}).join("\n");
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium" });
try {
  const page = await browser.newPage();
  page.setDefaultTimeout(30000);
  const errors = [];
  page.on("pageerror", error => { errors.push(error); console.error(error); });
  page.on("dialog", dialog => dialog.accept());
  await page.route("**/*", route => {
    const pathname = new URL(route.request().url()).pathname;
    switch (pathname) {
      case "/": return route.fulfill({ contentType: "text/html", body: `<!doctype html><html class="dark"><meta name="viewport" content="width=device-width, initial-scale=1"><style>${fonts}${css}</style><div id="app"></div><script type="module" src="/app.js"></script>` });
      case "/app.js": return route.fulfill({ contentType: "application/javascript", body: Buffer.from(bundle.outputFiles[0].contents) });
      case "/Geist.woff2": return route.fulfill({ path: "node_modules/geist/dist/fonts/geist-sans/Geist-Variable.woff2" });
      case "/GeistMono.woff2": return route.fulfill({ path: "node_modules/geist/dist/fonts/geist-mono/GeistMono-Variable.woff2" });
      case "/fonts/DejaVuSans.ttf":
      case "/fonts/GeistMono-SemiBold.ttf":
      case "/brand/lockup.png":
      case "/brand/lockup.svg":
      case "/brand/scan.svg":
        return route.fulfill({ path: `public${pathname}` });
      default: return route.abort();
    }
  });
  const click = name => page.getByRole("button", { name, exact: true }).first().click();
  const openPdf = async (name, action = "Open PDF") => {
    const chooser = page.waitForEvent("filechooser");
    await click(action);
    await (await chooser).setFiles(`fixtures/samples/${name}.pdf`);
  };
  const tick = page.getByRole("checkbox").first();
  const save = async () => {
    await click("Save on this device");
    await page.getByText(/Saved on this device\. Review/).waitFor();
  };
  const capture = async name => {
    if (process.env.REVIEW_CAPTURE) await page.screenshot({path: `${process.env.REVIEW_CAPTURE}-${name}.png`});
  };
  for (const width of [390, 1280]) {
    await page.setViewportSize({width, height: 844});
    await page.goto("https://review.test/");
    await page.getByRole("button", { name: "Open PDF" }).waitFor();
    assert.doesNotMatch(await page.locator("main").innerText(), /sample|Courtyard house|747 Villa/i);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await page.waitForFunction(() => performance.getEntriesByName("https://review.test/brand/lockup.svg").length > 0);
    await page.evaluate(() => document.fonts.ready);
    await capture(`start-${width}`);
    const model = page.getByRole("button", { name: "Exploded view" });
    await model.click();
    assert.equal(await model.getAttribute("aria-pressed"), "false");
    await model.click();
    assert.equal(await model.getAttribute("aria-pressed"), "true");
    await page.locator('input[type=file]').first().setInputFiles({name:"invalid.txt",mimeType:"text/plain",buffer:Buffer.from("test")});
    assert.equal(await page.getByRole("alert").textContent(), "Please choose a PDF.");
    await openPdf("courtyard-set");
    await page.locator("canvas").waitFor();
    await capture(`review-${width}`);
    const jump = page.getByRole("combobox", { name: "Jump to failed check" });
    await jump.selectOption("1");
    await page.locator(".finding-row:focus").getByRole("heading", { name: "Window schedule", exact: true }).waitFor();
    await page.getByRole("button", { name: "Clear source selection" }).waitFor();
    assert.ok(await page.locator("canvas").evaluate(canvas => canvas.getBoundingClientRect().bottom > 0));
    await click("Clear source selection");
    await jump.selectOption("0");
    await click("Clear source selection");
    await page.locator("fieldset").evaluate(el => { el.scrollTop = 0; });
    const theme = page.getByRole("button", { name: "Toggle dark and light mode" });
    await theme.click();
    await page.waitForFunction(() => document.documentElement.classList.contains("light"));
    await page.waitForFunction(() => !document.documentElement.matches(":active-view-transition"));
    await page.locator("canvas").waitFor();
    await capture(`paper-${width}`);
    await theme.press("Space");
    await page.waitForFunction(() => document.documentElement.classList.contains("dark"));
    assert.equal(await page.evaluate(() => document.documentElement.matches(":active-view-transition")), false);
    await click("Next sheet");
    await page.getByText("Sheet 2 of 2", {exact:true}).waitFor();
    await click("Previous sheet");
    await page.getByRole("button", {name: /Show on sheet/}).first().click();
    await page.getByRole("button", {name: "Clear source selection"}).waitFor();
    await page.locator("canvas").waitFor();
    const highlight = page.getByRole("img", {name: /Highlighted on sheet/});
    await highlight.waitFor();
    assert.ok((await highlight.boundingBox()).height >= 14);
    await capture(`source-${width}`);
    await click("Fit page");
    await page.getByText("100%", {exact:true}).waitFor();
    await click("Clear source selection");
    await page.getByRole("button", {name: /^Review /}).click();
    await page.getByRole("button", {name: /^Passed /}).click();
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await click("New drawing");
    if (width === 1280) {
      await openPdf("747-villa");
      await page.locator("canvas").waitFor();
      await capture("villa-1280");
      await click("Zoom in");
      await page.getByText("125%", {exact:true}).waitFor();
      await click("Zoom in");
      await page.getByText("156%", {exact:true}).waitFor();
      await capture("villa-detail-1280");
    }
  }
  await page.goto("https://review.test/");
  await openPdf("marine-drive-notes");
  await tick.click();
  assert.equal(await tick.getAttribute("aria-checked"), "true");
  assert.deepEqual(await page.evaluate(() => indexedDB.databases()), []);
  await save();
  await openPdf("marine-drive-set", "Compare revised PDF");
  await page.getByText(/Compared with marine-drive-notes.pdf/).first().waitFor();
  assert.equal(await tick.getAttribute("aria-checked"), "false");
  await save();
  await tick.click();
  await click("Project history");
  await page.getByRole("button", { name: "Reopen" }).first().waitFor();
  await page.reload();
  await page.getByRole("button", {name:"Project history"}).waitFor();
  await page.keyboard.press("Tab");
  assert.equal(await page.locator(":focus").getAttribute("aria-label"), "Project history");
  await page.keyboard.press("Enter");
  await page.getByRole("dialog").waitFor();
  await page.keyboard.press("Escape");
  assert.equal(await page.locator(":focus").getAttribute("aria-label"), "Project history");
  await click("Project history");
  await click("Reopen");
  await page.getByText(/Compared with marine-drive-notes.pdf/).first().waitFor();
  assert.equal(await tick.getAttribute("aria-checked"), "true");
  for (const [name, suffix] of [["Download audit PDF", "-audit.pdf"], ["Download annotated PDF", "-annotated.pdf"], ["Download checklist", "-checklist.txt"]]) {
    const download = page.waitForEvent("download");
    await click("Export");
    await page.getByRole("menuitem", { name, exact: true }).click();
    const file = await download;
    assert.ok(file.suggestedFilename().endsWith(suffix));
    const bytes = await readFile(await file.path());
    assert.ok(bytes.length > 100);
    if (suffix === "-audit.pdf") {
      const { text, totalPages } = await extractText(new Uint8Array(bytes), { mergePages: true });
      assert.ok(totalPages > 1);
      assert.match(text, /PlanCheck/);
      assert.match(text, /Drawing audit/);
      assert.match(text, /Verify OCR against the original sheet/);
      assert.match(text, /Revision comparison/);
      assert.match(text, /Marked done/);
      console.log(`Downloaded and read ${totalPages} audit pages`);
    }
  }
  await page.setViewportSize({ width: 390, height: 844 });
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await click("Project history");
  await click("Delete");
  await click("Delete");
  await page.getByText("No projects saved on this device.").waitFor();
  assert.deepEqual(errors, []);
  console.log("Review workflow passed");
} finally {
  await browser.close();
}
