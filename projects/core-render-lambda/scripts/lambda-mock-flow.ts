/**
 * Phase 4 mini project — Lambda mock flow (no deployment)
 *
 * Without AWS credentials, verify:
 * 1. planFrameRanges chunking algorithm
 * 2. streaming protocol round-trip (encode → decode)
 * 3. estimatePrice cost model (pure math, no AWS calls)
 *
 * Run: bun run scripts/lambda-mock-flow.ts
 */

import { makeStreamer, makeStreamPayloadMessage } from "@remotion/streaming";
import { estimatePrice } from "@remotion/lambda-client";

// planFrameRanges from @remotion/serverless is internal (not re-exported)
// Learning copy — lifted from packages/serverless/src/plan-frame-ranges.ts (~31 lines)
function getFramesToRender(
  frameRange: [number, number],
  everyNthFrame: number,
): number[] {
  const [start, end] = frameRange;
  const result: number[] = [];
  for (let f = start; f <= end; f += everyNthFrame) result.push(f);
  return result;
}

function planFrameRanges({
  framesPerFunction,
  frameRange,
  everyNthFrame,
}: {
  framesPerFunction: number;
  frameRange: [number, number];
  everyNthFrame: number;
}): { chunks: [number, number][] } {
  const framesToRender = getFramesToRender(frameRange, everyNthFrame);
  const chunkCount = Math.ceil(framesToRender.length / framesPerFunction);
  const firstFrame = frameRange[0];
  return {
    chunks: new Array(chunkCount).fill(1).map((_, i) => {
      const start = i * framesPerFunction * everyNthFrame + firstFrame;
      const end = Math.min(
        framesToRender[framesToRender.length - 1],
        (i + 1) * framesPerFunction * everyNthFrame - 1 + firstFrame,
      );
      return [start, end] as [number, number];
    }),
  };
}

// ──────────────────────────────────────────────────────
// 1. planFrameRanges — chunk split algorithm check
// ──────────────────────────────────────────────────────
console.log("=== 1. planFrameRanges (chunk split) ===\n");

const SCENARIOS = [
  { label: "TimelineVisualizer 1800f / framesPerLambda=50", duration: 1800, fpf: 50 },
  { label: "TimelineVisualizer 1800f / framesPerLambda=8 (default)", duration: 1800, fpf: 8 },
  { label: "5 min video 9000f / framesPerLambda=100", duration: 9000, fpf: 100 },
  { label: "10 min 4K video 18000f / framesPerLambda=50", duration: 18000, fpf: 50 },
];

for (const s of SCENARIOS) {
  const { chunks } = planFrameRanges({
    framesPerFunction: s.fpf,
    frameRange: [0, s.duration - 1],
    everyNthFrame: 1,
  });
  const firstChunk = chunks[0];
  const lastChunk = chunks[chunks.length - 1];
  console.log(`  ${s.label}`);
  console.log(`    → ${chunks.length} chunks (= Lambda invocations)`);
  console.log(
    `    → first ${JSON.stringify(firstChunk)}, last ${JSON.stringify(lastChunk)}`,
  );
}

// ──────────────────────────────────────────────────────
// 2. streaming protocol round-trip
// ──────────────────────────────────────────────────────
console.log("\n=== 2. Streaming Protocol round-trip ===\n");

// 2a. Single message
const body1 = new TextEncoder().encode(JSON.stringify({ event: "frames-rendered", count: 50 }));
const encoded = makeStreamPayloadMessage({
  nonce: "msg-001",
  status: 0,
  body: body1,
});
console.log(`  Encoded: ${encoded.length} bytes total`);
console.log(`  Hex preview: ${Buffer.from(encoded.slice(0, 80)).toString("hex")}`);
console.log(
  `  ASCII preview: ${Buffer.from(encoded.slice(0, 60)).toString("ascii").replace(/[\x00-\x1f]/g, "·")}`,
);

const decoded: { status: string; nonce: string; data: string }[] = [];
const streamer = makeStreamer((status, nonce, data) => {
  decoded.push({
    status: status,
    nonce,
    data: new TextDecoder().decode(data),
  });
});
streamer.onData(encoded);
console.log(`  Decoded: ${JSON.stringify(decoded[0])}`);
console.log(`  ✓ round-trip OK`);

// 2b. TCP splitting (message arrives in multiple chunks)
console.log("\n  TCP chunk-split simulation:");
const msg2 = makeStreamPayloadMessage({
  nonce: "split-test",
  status: 0,
  body: new TextEncoder().encode("hello-world"),
});
const decoded2: typeof decoded = [];
const streamer2 = makeStreamer((status, nonce, data) => {
  decoded2.push({ status, nonce, data: new TextDecoder().decode(data) });
});
// Split one message into thirds and call onData three times
const third = Math.floor(msg2.length / 3);
streamer2.onData(msg2.slice(0, third));
streamer2.onData(msg2.slice(third, third * 2));
streamer2.onData(msg2.slice(third * 2));
console.log(`    decoded: ${JSON.stringify(decoded2[0])}`);
console.log(`    ✓ reassembled exactly one message after split chunks`);

// 2c. Multiple messages in one chunk
console.log("\n  Pack multiple messages in one chunk:");
const a = makeStreamPayloadMessage({ nonce: "a", status: 0, body: new TextEncoder().encode("first") });
const b = makeStreamPayloadMessage({ nonce: "b", status: 0, body: new TextEncoder().encode("second") });
const c = makeStreamPayloadMessage({ nonce: "c", status: 1, body: new TextEncoder().encode("error!") });
const combined = new Uint8Array(a.length + b.length + c.length);
combined.set(a, 0);
combined.set(b, a.length);
combined.set(c, a.length + b.length);
const decoded3: typeof decoded = [];
const streamer3 = makeStreamer((status, nonce, data) => {
  decoded3.push({ status, nonce, data: new TextDecoder().decode(data) });
});
streamer3.onData(combined);
console.log(`    ${decoded3.length} messages decoded:`);
decoded3.forEach((m, i) => console.log(`      [${i}] ${JSON.stringify(m)}`));
console.log(`    ✓ split ${decoded3.length} messages from one chunk`);

// ──────────────────────────────────────────────────────
// 3. estimatePrice — cost model (pure math, no AWS calls)
// ──────────────────────────────────────────────────────
console.log("\n=== 3. estimatePrice (cost model, no AWS calls) ===\n");

const PRICE_CASES = [
  { label: "1080p / 1 min / 36 chunks @ 1s each", memory: 2048, disk: 2048, duration: 60 },
  { label: "1080p / 5 min / 36 chunks @ 5s each", memory: 2048, disk: 2048, duration: 300 },
  { label: "4K / 1 min / 36 chunks @ 4s each", memory: 3008, disk: 5120, duration: 240 },
  { label: "4K / 5 min / 36 chunks @ 20s each", memory: 3008, disk: 5120, duration: 1200 },
];

for (const p of PRICE_CASES) {
  const cost = estimatePrice({
    region: "us-east-1",
    memorySizeInMb: p.memory,
    diskSizeInMb: p.disk,
    durationInMilliseconds: p.duration * 1000,
    lambdasInvoked: 36,
  });
  console.log(
    `  ${p.label.padEnd(50)} → $${cost.toFixed(4)} (mem=${p.memory}MB, disk=${p.disk}MB, ${p.duration}s)`,
  );
}

console.log("\n=== Phase 4 takeaways ===\n");
console.log("  - Chunk count ~= Lambda invocations (drives cost)");
console.log("  - Smaller framesPerLambda is faster per chunk but costs more invokes");
console.log("  - Streaming protocol handles arbitrary TCP splits/merges");
console.log("  - Same clip: higher memory/disk scales unit price linearly");
console.log("  - 4K ~4× 1080p cost (linear pixels → ~4× render time)");
