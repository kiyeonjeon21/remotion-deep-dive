# Phase 0 — Bootstrap

Duration: 2–3 days  
Goal: The monorepo builds/tests on your machine and every dev server starts cleanly.

## Build & run

```bash
# Repo root
cd ~/dev/oss/remotion
bun install
bunx turbo run make             # First run ~30 min

# Studio (primary dev shell)
cd packages/example
bun run dev                     # → http://localhost:3000

# Player testbed
cd packages/player-example
bun run dev

# Smoke render
cd packages/example
bunx remotion compositions
bunx remotion render <comp-id> --output ../../out/test.mp4
```

## Required reading

- [ ] `~/dev/oss/remotion/AGENTS.md`
- [ ] `~/dev/oss/remotion/CLAUDE.md`
- [ ] `~/dev/oss/remotion/CONTRIBUTING.md`
- [ ] `packages/docs/docs/getting-started.mdx`
- [ ] **`packages/skills/skills/remotion/SKILL.md`** (340 lines)—Remotion best-practice distillation  
  - Enforced constraints: ban CSS animations, ban Tailwind `animate-*`, use `@remotion/media` `<Video>`/`<Audio>`, …  
  - Links to the focused rule files so you see every category quickly  
  - Effectively “how to stay out of rendering trouble” cheat sheet.

## Issues hit during install/build

**Partial failures while building `~/dev/oss/remotion`** (5 of ~52 packages):
- Broken esbuild artifact for `@remotion/serverless-client` cascaded into `cli` / `lambda` / `studio-server`
- Symptom: `renderer/dist/esm/error-handling.mjs` exported `wrapWithErrorHandling` without defining it  
- Ran `bun run cleantypes` + forced rebuild → same breakage (not cache flake)  
- Possible causes: local bun 1.3.11 vs AGENTS recommending 1.3.3, or `@typescript/native-preview` mishandling multi-entry bundles  
  - Could indicate `main` was temporarily broken upstream

**Workaround (Phase 0 still valuable without a green OSS build)**

- Falling short of green CI doesn’t block reading core sources (Phase 1+)  
- Spun standalone lab project: `~/dev/personal/lab/remotion-deep-dive/projects/core-render-lambda/` via `npx create-video@latest --yes --blank --no-tailwind core-render-lambda` (registry pinned to 4.0.457)  
- `bun install` (~6 s) + `bun run dev` (~1.5 s bundles) ⇒ http://localhost:3001 behaved normally

Retry the full OSS monorepo build when Phase 2 (render pipeline study) starts—it may heal on `main` by then.

## First lab render recap

- Composition: `MyComp` (starter template—60 f @ 30 fps, 1280×720, ~2 s)  
- Output: `projects/core-render-lambda/out/test.mp4`, **88.6 kB** h264 (~87 K on disk)  
- Chrome concurrency: **5 tabs** • Codec default h264

**Timeline observed in CLI logs:**
1. **Headless Chromium download (~93 MB)** once  
2. **Bundle** ramps 6%→100%; cache message on subsequent renders  
3. **`getCompositions`** loads `Root.tsx` registration  
4. **Render ticks** `0/60 → 60/60` concurrently  
5. **FFmpeg** stitches frames ⇒ mp4 preview of Phase 2 internals

Perfect mental model scaffolding for Phase 2 debugging.

## Self-checklist

- [x] `packages/core/src/version.ts` reports **4.0.457**  
- [x] Studio scrub feels smooth ✅  
- [ ] Explain how turbo cache behaved in one sentence (defer until Phase 2 retry)

## Environment notes

- bun 1.3.11  
- node 24.14.0  
- macOS Darwin 25.3.0  
- Lab project path: `~/dev/personal/lab/remotion-deep-dive/projects/core-render-lambda/`  
- OSS read-only tree: `~/dev/oss/remotion/`

## `SKILL.md` highlights (condensed)

Location: `~/dev/oss/remotion/packages/skills/skills/remotion/SKILL.md`.

### Mandatory rules if you want deterministic renders

| ❌ Avoid | ✅ Prefer |
|---|---|
| CSS `transition`/`animation` | `useCurrentFrame()` + `interpolate()` + `Easing` |
| Tailwind `animate-*`, `transition-*` | Same as above |
| Legacy core `<Video>` / `<Audio>` | `@remotion/media` counterparts |
| Importing binaries from arbitrary paths | `public/` + `staticFile()` |

### New project bootstrap

```bash
npx create-video@latest --yes --blank --no-tailwind my-video
```

### Mental model for common snippets

```tsx
// Canonical motion
const frame = useCurrentFrame();
const { fps } = useVideoConfig();
const opacity = interpolate(frame, [0, 2 * fps], [0, 1], {
  extrapolateRight: "clamp",
  extrapolateLeft: "clamp",
  easing: Easing.bezier(0.16, 1, 0.3, 1),
});

// Assets
<Img src={staticFile("logo.png")} />
<Video src={staticFile("video.mp4")} />
<Audio src={staticFile("audio.mp3")} />

// Timeline shifts
<Sequence from={1*fps} durationInFrames={2*fps} layout="none">
  <Title />
</Sequence>

// Register compositions
<Composition
  id="MyComp"
  component={MyComposition}
  durationInFrames={100}
  fps={30}
  width={1080}
  height={1080}
/>
```

### Dynamic metadata sketch

```tsx
const calculateMetadata: CalculateMetadataFunction<MyProps> = async ({props, abortSignal}) => {
  const data = await fetch(`https://api.example.com/${props.id}`, {signal: abortSignal})
                     .then(r => r.json());
  return {
    durationInFrames: Math.ceil(data.duration * 30),
    props: {...props, videoUrl: data.url},
    width: 1080,
    height: 1080,
  };
};
```

### Studio vs still snaps

```bash
npx remotion studio
npx remotion still <id> --scale=0.25 --frame=30   # ~1 s thumbnail at 30 fps comps
```

### Rule index parity

Matches README’s official skill section (`Captions`, `FFmpeg`, `Silence detection`, visualization, fonts, trims, Lambda, Maps, Voiceover …).

---

### Feynman-style recap you can verbalize later

Remotion bolts four hard constraints atop “videos are React components”:  
(1) Animate purely from Remotion frames—never CSS timelines.  
(2) Playback media rides `@remotion/media`.  
(3) Assets live under `public/` and flow through `staticFile()`.  
(4) Duration/fps/dimensions come from `<Composition>` or `calculateMetadata`.  
Everything else nests under `Sequence` timelines and drills into curated rule Markdown files.

## One-line retrospective before Phase 1

The full monorepo build was not green on this machine, but the standalone lab project gave enough executable ground truth to start the source-reading phases without blocking.
