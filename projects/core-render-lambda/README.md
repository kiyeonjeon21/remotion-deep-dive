# core-render-lambda

Standalone Remotion lab project for phases 1, 2, and 4.

## Contents

- `src/TimelineVisualizer.tsx` — Phase 1 capstone composition combining `Composition`, `Sequence`, `Series`, `Loop`, `Freeze`, `delayRender`, `calculateMetadata`, seeded randomness, image/video media, `interpolate`, and `spring`.
- `scripts/render-internals-lab.ts` — Phase 2 Node API flow: `bundle()`, `openBrowser()`, `getCompositions()`, `selectComposition()`, `renderMedia()`.
- `scripts/lambda-mock-flow.ts` — Phase 4 local-only Lambda model: frame chunking, streaming protocol round-trip, and `estimatePrice()`.

## Commands

```bash
bun install
bun run dev
bun run lint
bun run build
bun run scripts/lambda-mock-flow.ts
bun run scripts/render-internals-lab.ts
```

`build/` and `out/` are generated outputs and are intentionally ignored.
