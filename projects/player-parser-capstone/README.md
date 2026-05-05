# player-parser-capstone

Vite app for phases 3, 5, and 6.

## Contents

- `EmbeddedEditor.tsx` — Phase 3 embedded `@remotion/player` demo with custom controls.
- `MediaParserDemo.tsx` — Phase 5 `@remotion/media-parser` callback demo.
- `Capstone.tsx` / `CapstoneComposition.tsx` — Phase 6 integrated PoC combining Player preview, cost estimates, and a real Remotion CLI render path.
- `RemotionRoot.tsx` / `remotion-entry.ts` — Remotion entry used by `render:capstone`.

## Commands

```bash
bun install
bun run dev
bun run lint
bun run build
bun run remotion:studio
bun run render:capstone
```

`dist/` and `out/` are generated outputs and are intentionally ignored.
