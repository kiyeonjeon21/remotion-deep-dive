# remotion-deep-dive

Workspace for studying Remotion end-to-end. The original roadmap was 10-12 weeks across 6 phases; this repo is the compressed completed lab log.

This repo is a **guided reading map and executable lab for understanding Remotion internals**. It is not a replacement for the official docs or source code; it reorganizes the monorepo into a learning path and keeps small runnable projects beside the notes.

Scope verified against Remotion **4.0.457** and the upstream monorepo clone noted below.

**Two separate trees** (do not confuse them):

1. **This repo** — `notes/`, `projects/`, and this README. Personal learning outputs; not affiliated with the Remotion team.
2. **Upstream Remotion** — the official monorepo [remotion-dev/remotion](https://github.com/remotion-dev/remotion). Clone it anywhere you like and use it **read-only** for source grepping and doc MDX unless you are contributing upstream.

The path **`~/dev/oss/remotion`** below is the author’s local clone only; substitute your own root. Every `packages/...` path in these notes is **relative to that monorepo root**, not relative to `remotion-deep-dive/`.

## Directory layout

```
remotion-deep-dive/
├── README.md            ← this file (progress checklist + index)
├── notes/
│   ├── phase-0-bootstrap.md     ← deep-dive notes per phase
│   ├── phase-1-core.md
│   ├── phase-2-renderer.md
│   ├── phase-3-player-studio.md
│   ├── phase-4-lambda.md
│   ├── phase-5-web-stack.md
│   ├── phase-6-capstone.md
│   └── cheatsheets/             ← feature cheatsheets by category
│       ├── 01-transitions.md
│       ├── 02-effects.md
│       ├── 03-audio.md
│       ├── 04-captions.md
│       ├── 05-text-fonts-styling.md
│       ├── 06-3d.md
│       ├── 07-lottie.md
│       ├── 08-shapes-paths.md
│       └── 09-cli-recipes.md
└── projects/
    ├── README.md                     ← project naming / phase mapping
    ├── core-render-lambda/           ← Phase 1 core comps + Phase 2/4 scripts
    └── player-parser-capstone/       ← Phase 3 Player + Phase 5 parser + Phase 6 capstone PoC
```

## Cheatsheet index

Separate from phase study: **quick reference by feature**. Open when you're building something and wonder “how do I do this?”

| # | Area | Packages | One-liner |
|---|---|---|---|
| 01 | [Transitions](notes/cheatsheets/01-transitions.md) | `@remotion/transitions` | `<TransitionSeries>` + 9 effects |
| 02 | [Visual Effects](notes/cheatsheets/02-effects.md) | motion-blur, noise, light-leaks, starburst | small single-purpose effect packages |
| 03 | [Audio](notes/cheatsheets/03-audio.md) | core `<Audio>`, sfx, preload, media-utils | trim / volume / visualization |
| 04 | [Captions](notes/cheatsheets/04-captions.md) | captions, whisper-web/cpp, openai-whisper, elevenlabs | automated caption workflows |
| 05 | [Text & Fonts & Styling](notes/cheatsheets/05-text-fonts-styling.md) | google-fonts, layout-utils, tailwind, animation-utils | font loading + text measurement + Tailwind |
| 06 | [3D (Three + R3F)](notes/cheatsheets/06-3d.md) | `@remotion/three` | ThreeCanvas + useCurrentFrame (no useFrame) |
| 07 | [Lottie](notes/cheatsheets/07-lottie.md) | `@remotion/lottie` | JSON fetch + delayRender + getLottieMetadata |
| 08 | [Shapes & Paths](notes/cheatsheets/08-shapes-paths.md) | `@remotion/shapes`, `@remotion/paths` | 9 shapes + 24 path helpers (`interpolatePath` morphing) |
| 09 | [CLI detail + Recipes](notes/cheatsheets/09-cli-recipes.md) | CLI commands, snippets/ | option matrix + 6 recipes |

More cheatsheet ideas (add if needed):

- Cloud Run / Vercel / Docker (cloud beyond Lambda)
- AI integration (MCP, skills, dynamic compilation)
- Studio API ops (embedding Studio, static assets)
- Building apps (vue/svelte/angular/electron, presigned-urls, font-picker)
- Skia / Rive (graphics)
- Whisper transcription (deeper caption workflows)

> **Extend category cheatsheets from the official Agent Skills**—see “Official Agent Skills” below. The Remotion team maintains `SKILL.md` plus 35 focused rule files.

## Official Agent Skills (by the Remotion team)

Location (under your Remotion clone): `packages/skills/skills/remotion/`

## Doc path convention (shared across lab notes)

All phase notes use **`packages/docs/docs/foo.mdx`** for **local MDX source** paths:

- Relative to the upstream monorepo root (your clone; author uses `~/dev/oss/remotion/`—prefix omitted in prose)
- Same content on the web: `https://www.remotion.dev/docs/foo`

Read on the site for search/navigation; excerpt, grep, and pull code from local (`rg "delayRender" packages/docs/docs/`).

**Category directories** (e.g. `audio/`, `lambda/`) differ from **sidebar group labels** (e.g. “Designing Visuals”, “Rendering”, “Building Apps”):

- Directories: verify with `ls packages/docs/docs/<name>`
- Sidebar groups are Docusaurus labels only—MDX files are spread elsewhere. Map via `packages/docs/sidebars.ts`

```
SKILL.md      ← 340 lines. Core Remotion usage rules
rules/        ← 35 category rule files (~3980 lines total)
  └─ assets/  ← 3 real .tsx samples (typewriter, word-highlight, bar-chart)
```

Key rules from `SKILL.md`:

- ❌ No CSS transitions / animations (they don't work at render time)
- ❌ No Tailwind `animate-*` classes
- ✅ Animate only with `useCurrentFrame()` + `interpolate()` + `Easing`
- ✅ Assets in `public/`, reference with `staticFile()`
- ✅ Use `@remotion/media` video/audio components (not core `<Video>`/`<Audio>`)

### Lab cheatsheet ↔ official rule mapping

| My cheatsheet | Official rule (covered) |
|---|---|
| 01-transitions | `transitions.md` |
| 02-effects (light-leaks portion) | `light-leaks.md` (motion-blur/noise/starburst not in official set) |
| 03-audio | `audio.md`, `sfx.md`, `audio-visualization.md` |
| 04-captions | `subtitles.md`, `display-captions.md`, `transcribe-captions.md`, `import-srt-captions.md` |
| 05-text-fonts-styling | `google-fonts.md`, `local-fonts.md`, `measuring-text.md`, `tailwind.md`, `text-animations.md` |
| 06-3d | `3d.md` |
| 07-lottie | `lottie.md` |

### Selected rules to reference directly

**Core (read alongside Phase 1)**

- `compositions.md` — stills, folders, defaultProps, nesting
- `sequencing.md` — advanced Sequence patterns
- `timing.md` — interpolate + Bézier + spring depth
- `calculate-metadata.md` — dynamic metadata
- `parameters.md` — Zod schema parameters
- `trimming.md` — trimming patterns
- `videos.md` — advanced `<Video>` (volume/speed/loop/pitch)
- `images.md` — advanced images
- `gifs.md` — GIF embedding
- `transparent-videos.md` — transparent backgrounds
- `html-in-canvas.md` — `<HtmlInCanvas>` (DOM → canvas effects)
- `measuring-text.md`, `measuring-dom-nodes.md` — measurement patterns

**Audio workflows (Phase 1)**

- `voiceover.md` — ElevenLabs TTS
- `silence-detection.md` — silence detect/remove (FFmpeg-based; ties to Phase 2)

**Media metadata (Phase 5, Mediabunny-based)**

- `get-audio-duration.md`, `get-video-duration.md`, `get-video-dimensions.md`

**Tools (Phase 2)**

- `ffmpeg.md` — calling FFmpeg directly

**Advanced integration (spike when needed)**

- `mapbox.md` — largest rule. Map flyovers

> How to read: follow each phase note’s “official skill reading” section. In a real Remotion project, install them with `npx remotion skills add` or `npx skills add remotion-dev/skills`.

### Optional spike areas (only when needed, ~30 min–2 h each)

If you need these mid-phase, read the matching rule then:

- **3D**: `3d.md` — Three.js + R3F (`@remotion/three`)
- **Lottie**: `lottie.md` — embed `@remotion/lottie`
- **HtmlInCanvas**: `html-in-canvas.md` — DOM on canvas for shader-style effects
- **Mapbox maps**: `mapbox.md` (11.3KB, largest rule) — flyover animation
- **Light leaks**: `light-leaks.md` (already in cheatsheet 02)
- **Tailwind**: `tailwind.md` (already in cheatsheet 05)

## Big picture

```
Phase 0: Bootstrap (2–3 days)      ─── environment, monorepo build, example runs
Phase 1: Core React model (~1.5 w) ─── time flows as context
Phase 2: Render pipeline (~2 w)    ─── React → Chrome → FFmpeg → mp4
Phase 3: Player + Studio (~1.5 w) ─── same core in the browser
Phase 4: Lambda distributed render ─── chunking + streaming protocol
Phase 5: New web stack (~1.5 w)    ─── media-parser / webcodecs / web-renderer
Phase 6: Capstone (~2 w)           ─── mini SaaS combining five areas
```

## Progress checklist

Each phase: ① read docs → ② read source → ③ mini project → ④ self-check.

### Phase 0 — Bootstrap

- [ ] `bun install` + `bunx turbo run make` full build succeeds
- [ ] Run `packages/example` Studio (localhost:3000)
- [ ] Run `packages/player-example` Player testbed
- [ ] `bunx remotion compositions` + render one mp4
- [ ] Read AGENTS.md / CLAUDE.md / CONTRIBUTING.md
- [ ] Finish `notes/phase-0-bootstrap.md`

### Phase 1 — Core React model ✅ done

- [x] Docs: the-fundamentals, animating-properties, terminology/, designing-visuals—11 md files
- [x] Source deep-dive: Composition.tsx, Sequence.tsx, use-current-frame.ts, SequenceContext.tsx, delay-render.ts, use-delay-render.tsx, register-root.ts, series/, loop/, freeze.tsx, interpolate.ts, spring/, random.ts, Img.tsx, OffthreadVideo.tsx, OffthreadVideoForRendering.tsx, AudioForRendering.tsx, shared-audio-tags.tsx (head), internals.ts
- [x] Mini project: `core-render-lambda/src/TimelineVisualizer.tsx` — 1800f / 60s / 4MB / all patterns combined
- [x] 7 compositions + 6 mp4 outputs
- [x] Q1–Q3 self-check answers
- [x] Filled `notes/phase-1-core.md` Day 1–8

### Phase 2 — Render pipeline ✅ done

- [x] Source deep-dive: 8 files (bundler 2, renderer entry 2, pool/seek/screenshot 3, ffmpeg 2)
- [x] Rust compositors: main.rs, long_running_process.rs
- [x] Mini: `core-render-lambda/scripts/render-internals-lab.ts` — bundle + getCompositions + selectComposition + renderMedia (5-step flow) + 3-codec comparison
- [x] Outputs: `lab-mathutils-h264.mp4` (317KB), `-vp8.webm` (160KB), `-prores.mov` (12MB)
- [x] Phase 2 recap + 6 theses + retro
- [x] `notes/phase-2-renderer.md` Day 1–5

### Phase 3 — Player + Studio ✅ done

- [x] Source: SharedPlayerContext.tsx, use-playback.ts, use-player.ts, Studio.tsx, live-events.ts
- [x] Mini: `player-parser-capstone` Vite + Player + custom controls (193KB / 60KB gzip)
- [x] PlayerRef API + event listeners + media keys + chapter jump
- [x] Phase 3 recap + 5 theses + retro
- [x] `notes/phase-3-player-studio.md` Day 1–2 + mini write-up

### Phase 4 — Lambda distributed render ✅ done (read-only, no real deploy)

- [x] Source: constants.ts, types.ts, plan-frame-ranges.ts, make-streamer.ts, merge-chunks.ts, deploy-function.ts, render-media-on-lambda.ts
- [x] Mini: `core-render-lambda/scripts/lambda-mock-flow.ts` — planFrameRanges reimplementation + streaming round-trip (3 scenarios) + estimatePrice (4 scenarios)
- [x] Cost check: 4K 5 min = $0.0472 (95%+ margin)
- [x] Phase 4 recap + 6 theses + retro
- [x] `notes/phase-4-lambda.md` Day 1–4 + mini write-up

### Phase 5 — New web stack ✅ done

- [x] Source: parse-media.ts, internal-parse-media.ts, convert-media.ts, render-media-on-web.tsx, packages/media/src/video/video.tsx
- [x] ISO BMFF 30+ structure listing (not deep-read)
- [x] Mini: `player-parser-capstone/src/MediaParserDemo.tsx` — 11 callbacks at once + routing
- [x] Phase 5 recap + 5 theses + retro
- [x] `notes/phase-5-web-stack.md` Day 1–4 + mini write-up

### Phase 6 — Capstone ✅ done (Option B — core-integration PoC)

- [x] Capstone tab in `player-parser-capstone` Vite app (`Capstone.tsx`, `CapstoneComposition.tsx`)
- [x] Form inputs → immediate Player preview (Phase 1+3)
- [x] Client-side Lambda cost estimate (Phase 4 algorithm)
- [x] Dynamic real render command strings (Phase 2)
- [x] Five phase patterns on one screen
- [x] Build: 645 KB / gzip 192 KB
- [x] `notes/phase-6-capstone.md` recap + all-phase retro + 29 cumulative theses

### Final checks

- [x] `projects/core-render-lambda`: lint/typecheck passes
- [x] `projects/core-render-lambda`: `remotion bundle` succeeds
- [x] `projects/core-render-lambda`: render internals script succeeds
- [x] `projects/core-render-lambda`: Lambda mock flow script succeeds
- [x] `projects/player-parser-capstone`: lint passes
- [x] `projects/player-parser-capstone`: production build succeeds
- [x] `projects/player-parser-capstone`: Capstone CLI render succeeds
- [ ] Capstone used by >=1 external person
- [ ] Comment on one Remotion GitHub issue or open a PR
- [ ] Can demo a minimal renderer in a 30-minute live “how Remotion works” session

## Key files quick reference

Files you'll revisit often. While reading source, prefix with your clone root (author: `~/dev/oss/remotion/<path>`).

| File | Role |
|---|---|
| `packages/core/src/Sequence.tsx:95-357` | Time context stacking |
| `packages/core/src/use-current-frame.ts:11-35` | `frame - cumulatedFrom - relativeFrom` |
| `packages/core/src/internals.ts:184-296` | Cross-package IPC hub |
| `packages/core/src/delay-render.ts` | Async barrier |
| `packages/renderer/src/render-media.ts` | Render entry |
| `packages/renderer/src/seek-to-frame.ts:19-100` | renderReady polling |
| `packages/renderer/src/stitch-frames-to-video.ts` | FFmpeg invocation |
| `packages/compositor/rust/main.rs` | Rust IPC entry |
| `packages/bundler/src/bundle.ts:63-131` | User code → static site |
| `packages/player/src/SharedPlayerContext.tsx:55-72` | Player “fake composition” trick |
| `packages/player/src/use-playback.ts:13-231` | Playback loop |
| `packages/studio-server/src/preview-server/live-events.ts:37-96` | SSE |
| `packages/serverless/src/plan-frame-ranges.ts:3` | Chunk split |
| `packages/streaming/src/make-streamer.ts` | Lambda streaming protocol |
| `packages/web-renderer/src/render-media-on-web.tsx:155` | Browser render entry |
| `packages/webcodecs/src/convert-media.ts:78-155` | Transcode pipeline |

## Progress tracking routine

After each phase:

1. **Feynman test** — explain to someone for 5 minutes; stuck spots are gaps
2. **Issue drill** — pick one open issue in github.com/remotion-dev/remotion/issues for that area and hypothesize cause (don't peek at answers)
3. **Read changelog** — `git log --oneline packages/<area>` last ~100 commits
4. **Retro** — before the next phase, 30 minutes: what was hard and why?
