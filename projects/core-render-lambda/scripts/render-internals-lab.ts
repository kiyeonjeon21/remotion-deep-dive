/**
 * Phase 2 mini project — render-internals lab
 *
 * Call @remotion/renderer Node APIs directly (bypass CLI).
 * Every step seen in Phase 2 reading shows up on the console.
 *
 * Run: bun run scripts/render-internals-lab.ts
 */

import { bundle } from "@remotion/bundler";
import {
  getCompositions,
  renderMedia,
  selectComposition,
  openBrowser,
} from "@remotion/renderer";
import path from "node:path";
import { performance } from "node:perf_hooks";

const ROOT = path.resolve(process.cwd());
const ENTRY = path.join(ROOT, "src", "index.ts");
const OUT_DIR = path.join(ROOT, "out");

async function main() {
  const t0 = performance.now();

  // ──────────────────────────────────────────────────────
  // 1. Bundle — webpack/rspack build from Phase 2 Day 1
  // ──────────────────────────────────────────────────────
  console.log("\n[1/5] Bundling user code → static site…");
  const t1 = performance.now();
  const bundleLocation = await bundle({
    entryPoint: ENTRY,
    onProgress: (progress) => {
      if (progress === 100) console.log(`        bundling complete`);
    },
  });
  console.log(`        bundleLocation: ${bundleLocation}`);
  console.log(`        elapsed: ${(performance.now() - t1).toFixed(0)}ms`);

  // ──────────────────────────────────────────────────────
  // 2. openBrowser — one puppeteer chrome (reuse)
  // ──────────────────────────────────────────────────────
  console.log("\n[2/5] openBrowser — create one Chrome instance (reuse)…");
  const t2 = performance.now();
  const browser = await openBrowser("chrome");
  console.log(`        elapsed: ${(performance.now() - t2).toFixed(0)}ms`);

  // ──────────────────────────────────────────────────────
  // 3. getCompositions — list composition meta from bundle
  // ──────────────────────────────────────────────────────
  console.log(
    "\n[3/5] getCompositions — list all compositions from bundle…",
  );
  const t3 = performance.now();
  const compositions = await getCompositions(bundleLocation, {
    puppeteerInstance: browser,
  });
  console.log(`        ${compositions.length} compositions found:`);
  for (const c of compositions) {
    console.log(
      `          - ${c.id.padEnd(24)} ${c.durationInFrames}f @ ${c.fps}fps · ${c.width}×${c.height}`,
    );
  }
  console.log(`        elapsed: ${(performance.now() - t3).toFixed(0)}ms`);

  // ──────────────────────────────────────────────────────
  // 4. selectComposition — runs calculateMetadata for dynamic comps
  // ──────────────────────────────────────────────────────
  console.log(
    "\n[4/5] selectComposition('TimelineVisualizer') — calculateMetadata…",
  );
  const t4 = performance.now();
  const tv = await selectComposition({
    serveUrl: bundleLocation,
    id: "TimelineVisualizer",
    inputProps: {},
    puppeteerInstance: browser,
  });
  console.log(
    `        resolved: ${tv.durationInFrames}f @ ${tv.fps}fps (${(tv.durationInFrames / tv.fps).toFixed(1)}s)`,
  );
  console.log(
    `        injected props: title="${(tv.props as { title?: string }).title}"`,
  );
  console.log(`        elapsed: ${(performance.now() - t4).toFixed(0)}ms`);

  // ──────────────────────────────────────────────────────
  // 5. renderMedia — same browser, three codecs
  // ──────────────────────────────────────────────────────
  console.log(
    "\n[5/5] renderMedia — reuse browser for 3 codec renders (avoid cold start)…",
  );

  // Short composition for comparison (MathUtils, 120 frames)
  const mu = compositions.find((c) => c.id === "MathUtils");
  if (!mu) throw new Error("MathUtils not found");

  const codecs: Array<"h264" | "vp8" | "prores"> = ["h264", "vp8", "prores"];
  for (const codec of codecs) {
    const ext = codec === "h264" ? "mp4" : codec === "vp8" ? "webm" : "mov";
    const out = path.join(OUT_DIR, `lab-mathutils-${codec}.${ext}`);
    const tc = performance.now();
    let lastProgress = -1;
    await renderMedia({
      composition: mu,
      serveUrl: bundleLocation,
      codec,
      outputLocation: out,
      puppeteerInstance: browser, // reuse
      concurrency: 4,
      onProgress: ({ progress }) => {
        const pct = Math.floor(progress * 10) * 10;
        if (pct !== lastProgress) {
          lastProgress = pct;
          process.stdout.write(`\r        [${codec}] ${pct}%`);
        }
      },
    });
    process.stdout.write("\n");
    console.log(
      `        [${codec}] ${out.split("/").pop()} (${(performance.now() - tc).toFixed(0)}ms)`,
    );
  }

  await browser.close({ silent: false });
  console.log(
    `\n✅ Total elapsed: ${((performance.now() - t0) / 1000).toFixed(1)}s`,
  );
  console.log("\nTakeaways:");
  console.log("  - bundle() once → all three renders share output");
  console.log("  - openBrowser() once → skip cold-start (Lambda pattern)");
  console.log("  - Same composition, swap codec → compare size/speed");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
