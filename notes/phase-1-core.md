# Phase 1 — Core React model

Duration: 1.5 weeks  
One-line summary: **Time flows through React Context.** `useCurrentFrame()` is really one line: `frame - cumulatedFrom - relativeFrom`.

## Deep-read order

1. [ ] `packages/core/src/Composition.tsx:1-330` — registration pattern (`registerComposition`)
2. [ ] `packages/core/src/Sequence.tsx:1-468` — time context accumulation
3. [ ] `packages/core/src/SequenceContext.tsx`, `TimelineContext.tsx`
4. [ ] `packages/core/src/use-current-frame.ts:11-35` — the core one-liner
5. [ ] `packages/core/src/series/index.tsx`, `loop/index.tsx`, `freeze.tsx`
6. [ ] `packages/core/src/delay-render.ts` in full + `use-delay-render.tsx`
7. [ ] `packages/core/src/interpolate.ts:121-181`, `spring/index.ts:13-96`, `random.ts`
8. [ ] `packages/core/src/internals.ts:184-296`
9. [ ] `packages/core/src/Img.tsx`, `audio/`, `video/VideoForRendering.tsx` vs `OffthreadVideoForRendering.tsx`

## Deep-read docs

> Notation: `packages/docs/docs/foo.mdx` = local MDX (relative to monorepo root). Web: `https://www.remotion.dev/docs/foo`. For notation rules, see the README section on docs notation.

**Basics**
- [ ] `packages/docs/docs/the-fundamentals.mdx`
- [ ] `packages/docs/docs/animating-properties.mdx`
- (Note: `reusability` in `sidebars.ts` has no actual MDX file — ignore)

**"Designing Visuals" sidebar group** (not a directory — scattered single MDX files)
- [ ] `packages/docs/docs/transforms.mdx`
- [ ] `packages/docs/docs/importing-assets.mdx` ← originally called "assets" but filename is `importing-assets`
- [ ] `packages/docs/docs/layers.mdx`
- [ ] `packages/docs/docs/measuring.mdx`
- [ ] `packages/docs/docs/using-randomness.mdx` ← "random" naming, file is `using-randomness`
- [ ] `packages/docs/docs/maps.mdx`
- [ ] `packages/docs/docs/animation-math.mdx`
- [ ] `packages/docs/docs/transitions.mdx`
- [ ] `packages/docs/docs/fonts.mdx`
- [ ] `packages/docs/docs/shaders.mdx`
- [ ] `packages/docs/docs/html-in-canvas-guide.mdx`

**Parametrization / dynamic metadata**
- [ ] `packages/docs/docs/passing-props.mdx`
- [ ] `packages/docs/docs/schemas.mdx`
- [ ] `packages/docs/docs/dynamic-metadata.mdx`
- [ ] `packages/docs/docs/calculate-metadata.mdx`
- [ ] `packages/docs/docs/data-fetching.mdx`

**Terminology glossary (directory)** — `packages/docs/docs/terminology/` (14 MDX files)
- [ ] Read the whole directory. Focus: `composition.mdx`, `sequence.mdx`, `input-props.mdx`, `root-file.mdx`, `public-dir.mdx`, `entry-point.mdx`, `bundle.mdx`, `serve-url.mdx`, `concurrency.mdx`, `remotion-root.mdx`

## Official Agent Skills deep read (highest priority)

Location: `~/dev/oss/remotion/packages/skills/skills/remotion/rules/`

Core categories — these files cover almost everything in phase 1:

- [ ] `compositions.md` — Composition / stills / folders / defaultProps / nested compositions
- [ ] `sequencing.md` — advanced Sequence patterns (delay, trim, limit duration)
- [ ] `timing.md` — interpolate + Bézier + spring deep dive (~4.5KB)
- [ ] `calculate-metadata.md` — dynamic metadata (fetch → `durationInFrames` calculation)
- [ ] `parameters.md` — input props with Zod schemas
- [ ] `trimming.md` — trimming patterns
- [ ] `images.md` — advanced `<Img>` (sizing, dynamic paths, dimensions)
- [ ] `videos.md` — advanced `<Video>` (volume, speed, loop, pitch)
- [ ] `gifs.md` — synced GIF embed
- [ ] `transparent-videos.md` — transparent background rendering
- [ ] `html-in-canvas.md` — `<HtmlInCanvas>` to capture DOM and apply WebGL effects
- [ ] `measuring-text.md`, `measuring-dom-nodes.md` — measurement patterns
- [ ] `text-animations.md` (+ `assets/text-animations-typewriter.tsx`, `text-animations-word-highlight.tsx`)
- [ ] `audio.md` — audio trim/volume/speed/pitch
- [ ] `audio-visualization.md` — visualizer (+ `assets/charts-bar-chart.tsx`)
- [ ] `sfx.md` — sound effects
- [ ] `voiceover.md` — ElevenLabs TTS

**Tip**: each rule is short (~1–5KB) and code-heavy. You can read through about 5–6 per hour.

## Pitfall notes (per SKILL.md)

These are hard rules — breaking them breaks rendering:
- ❌ CSS `transition` / `animation` properties
- ❌ Tailwind `animate-*` / `transition-*` classes
- ✅ All animation via `useCurrentFrame() + interpolate()`
- ✅ Prefer new components from `@remotion/media` over core Video/Audio

## Core mental model (in your own words)

### Time context accumulation

```
TimelineContext.frame[compId]   ← absolute frame (set by renderer/player)
SequenceContext.cumulatedFrom   ← sum of all ancestor Sequences' `from`
SequenceContext.relativeFrom    ← current Sequence's `from`
useCurrentFrame() = absolute - (cumulatedFrom + relativeFrom)
```

**Why it works that way** — when Sequence wraps children it creates a new `SequenceContext`:
- `cumulatedFrom = parent.cumulatedFrom + parent.relativeFrom` (prior accumulation + immediate parent offset)
- `relativeFrom = this Sequence's from`

So even with N levels of nesting, `cumulatedFrom` is the sum of every ancestor Sequence's `from`, and `useCurrentFrame()` subtracts that plus its own `relativeFrom` to return local time for children.

**Why two fields instead of one?** Couldn't we use only `cumulatedFrom`?
→ When a child passes its `SequenceContext` to the next generation, it must fold its own `from` into the accumulation — you need the "immediate parent's `from`". Hence the split.

**Clamp logic** — a Sequence child's duration is automatically fitted inside the parent:
```ts
parentSequenceDuration = min(parent.duration - from, durationInFrames)
actualDuration = max(0, min(comp.duration - from, parentSequenceDuration))
```
→ Children cannot extend past the parent or past the end of the composition.

### delayRender synchronization

```
delayRender(label) → push handle (Math.random), remotion_renderReady = false
continueRender(handle) → remove from array; if empty, true
timeout (28000ms) → cancelRenderInternal() (server) or remotion_cancelledError (client)
```

**State (`window` or `DelayRenderScope`)**
- `remotion_renderReady: boolean` — main flag the renderer polls
- `remotion_delayRenderHandles: number[]` — active handles
- `remotion_delayRenderTimeouts`: per-handle `{label, timeout, startTime}`
- `remotion_puppeteerTimeout`: default 30000
- `remotion_attempt`: retry count (starts at 1)

**Key finding** (`delay-render.ts:79`):
```ts
const timeoutToUse = (options.timeoutInMilliseconds ?? puppeteerTimeout ?? 30000) - 2000;
```
→ `-2000` is so we **die 2s before** the Puppeteer timeout. That way we can show a helpful error instead of Puppeteer's dry "Target closed".

**Environment-specific behavior** (`delay-render.ts:75` + `98`)

| Environment | timeout behavior | if leak |
|---|---|---|
| Server render (`isRendering`) | 28s fired | `cancelRenderInternal()` → render cancelled immediately |
| Client-side render | 28s fired | stored in `remotion_cancelledError` (setTimeout callback can't throw) |
| Studio preview | timeout **not** armed | component never appears, no error |
| Player | timeout **not** armed | same |

→ **A component that looks fine in Studio can die on render from timeout.** Common trap.

**Why boolean, not a counter** — `remotion_renderReady` is just an "is it empty?" check. Faster and race-free.

**handle = Math.random()** — collision chance is tiny but not zero. Usually fine in small apps.

### Internals pattern

Remotion packages need to share private hooks, contexts, validation, and render state without turning every internal file into a public API import. The `Internals` object centralizes that private surface so packages such as CLI, renderer, player, and studio can coordinate while avoiding fragile deep imports and cyclic package dependencies.

### Composition registration pattern

**End-to-end flow**
```
registerRoot(RemotionRoot)              ← src/index.ts (on module import)
  ↓
RemotionRoot mounts (Studio/renderer/player mount)
  ↓
<Composition id="MyComp" ... /> useEffect → registerComposition({...})
  ↓
Studio sidebar = registered composition list
  ↓
User/renderer picks active composition
  ↓
That <Composition>'s InnerComposition portals the actual video mount
  ↓
Other <Composition> nodes return null (registered only, not rendered)
```

**register-root.ts — simple global**
```ts
let Root: React.FC | null = null;
registerRoot(comp) → Root = comp; notify listeners
getRoot() / waitForRoot(fn)
```

**`<Composition>` useEffect registration args** (`Composition.tsx:192-208`):
- `id`, `durationInFrames`, `fps`, `width`, `height`
- `component: lazy` (lazy loading)
- `defaultProps` (serialize → deserialize path)
- `nonce` — identifies each instance
- `folderName`, `parentFolderName` — sidebar grouping
- `schema` — Zod
- `calculateMetadata` — dynamic metadata function
- `stack` — for debugging

**No nesting** (`Composition.tsx:169-179`):
- `<Composition>` inside `<Composition>` → throw
- `<Composition>` inside `<Player>`'s component → throw
- `CanUseRemotionHooks` context tracks "already inside a composition"

**Why portal** (`Composition.tsx:261-275`):
- `<Composition>` nodes stay in the React tree for registration (sidebar list)
- Actual video renders in separate `portalNode()` region
- Result: **N compositions can register on one RemotionRoot**, one active at a time

**Environment branching** (`Composition.tsx:246-308`)

| Environment | InnerComposition behavior |
|---|---|
| Studio + active id | portal mount + `<CompositionErrorBoundary>` + `<Suspense fallback={<Loading />}>` |
| Rendering + active id | portal mount + `<Suspense fallback={<Fallback />}>` (Fallback uses delayRender) |
| Everything else (sidebar, etc.) | returns `null` |

**`window.remotion_seenCompositionIds`** (`Composition.tsx:162-167`):
- accumulates every registered id on `window`
- referenced by sidebar overlays, etc.

**CalculateMetadataFunction signature** (`Composition.tsx:56-63`):
```ts
(options: {defaultProps, props, abortSignal, compositionId, isRendering})
  => Promise<{durationInFrames?, fps?, width?, height?, props?, defaultCodec?, ...}>
```
- `abortSignal` → cancel fetch
- `isRendering` → environment split (server vs browser)
- returned `props` are injected into the component — fetch results can be injected as props

## Mini project: Timeline visualizer

Checklist:
- [ ] `<Series>` + `<Loop>` + `<Freeze>` on one screen
- [ ] `delayRender` for fetch → `calculateMetadata` to inject props
- [ ] Same motion with both `interpolate` and `spring`; compare
- [ ] Compare `<Video>` vs `<OffthreadVideo>` same src (attach screenshots)

## Self-check answers

**Q1.** "Why does a component inside `<Sequence from={100}>` see frame 0?" — explain with context code  
A. In five steps:
1. `<Sequence from={100}>` wraps children in a new `SequenceContext.Provider` (`Sequence.tsx:192-218`)
2. That context has `relativeFrom = 100`, `cumulatedFrom = parent.cumulatedFrom + parent.relativeFrom` (0 if root)
3. Child calls `useCurrentFrame()` → `useTimelinePosition()` gives absolute frame 100 (when the renderer is drawing that frame)
4. `contextOffset = cumulatedFrom + relativeFrom = 0 + 100 = 100`
5. `return frame - contextOffset = 100 - 100 = 0` → child sees 0

→ **Shifting time is just changing accumulated context offset**. No separate "time machine" — fast and light.

**Manual check (at frame 46)**

| Location | display | formula |
|---|---|---|
| Top level | 46 | 46 - 0 |
| `from={20}` | 26 | 46 - (0 + 20) |
| `from={20}` > `from={10}` | 16 | 46 - (20 + 10) |

→ ✅ Matches the code. Time model solid.

**Q2.** Did you reproduce what happens when a delayRender handle leaks?  
A. Four outcomes by environment:

1. **Server render (`bun x remotion render`)**: after 28s, `cancelRenderInternal()` → full render cancel. Error includes label, call stack, retries left. With `retries: N`, retries that many times (`remotion_attempt` increments).
2. **Client-side render (`renderMediaOnWeb`)**: after 28s, error stored in `remotion_cancelledError`. setTimeout callback can't throw (uncaught), so a separate variable carries it.
3. **Studio preview**: timeout not armed (`isRendering` false). Component never shows — blank screen. **No error**, hard to notice.
4. **Player**: same as Studio.

→ **Trap**: fine in Studio, timeout on render. Always verify once with `bun x remotion render`.

**Debugging tools**:
- Error call stack token: `'The delayRender was called:'` + stack — find leaked call site
- `delayRender('my-label')` — label appears in timeout message → which component leaked
- `console.log(window.remotion_delayRenderHandles)` — inspect active handles

**Manual verification — real timeout message (at frame 2)**

```
An error occurred while rendering frame 2:
 Error  A delayRender() "leaked-handle" was called but not cleared after 28000ms.

at node_modules/remotion/dist/esm/index.mjs:864 (Math.random handle)
at src/Composition.tsx:24 (delayRender("leaked-handle"))
```

→ Label pinpoints which component leaked; call stack to exact line.

**Bonus — React Strict Mode and cleanup duty**

Call stack printed **twice** → React 19 dev Strict Mode double-invokes `useEffect` (mount → unmount → remount). Two handles leaked.

→ **Production code needs cleanup**:
```tsx
useEffect(() => {
  const handle = delayRender("fetch");
  const t = setTimeout(() => { setData(...); continueRender(handle); }, 1000);
  return () => {
    clearTimeout(t);
    continueRender(handle);  // release on unmount if still pending
  };
}, []);
```

Without this, the first mount's handle leaks forever under Strict Mode. Dev: no timeout → invisible; render: surfaces.

**Q3.** One sentence on `Internals.CompositionManager`  
A. **React Context holding metadata for every registered composition (id, durationInFrames, fps, width, height, defaultProps, schema, calculateMetadata, folder)** — Studio sidebar reads it for the list; `<Composition>` `useEffect` syncs via `registerComposition` / `unregisterComposition`. External packages (cli, renderer) reach it via `Internals.compositionsRef`.

## Feynman 5-minute explanation summary

Remotion renders React by making frame number the source of truth. `<Composition>` registers metadata, `<Sequence>` shifts local time through context, `useCurrentFrame()` reads that local time, and render-time async work blocks frames through `delayRender()` until media/assets/data are ready.

## Parts that confused me

- `Internals` is deliberately private yet heavily used across packages; treat it as source-reading material, not app code API.
- Core media tags, `OffthreadVideo`, and `@remotion/media` solve overlapping problems. For new work, default to `@remotion/media`; keep `OffthreadVideo` in mind for server-render fallback and historical source reading.

## Day 2 — Abstractions on top of Sequence (Series / Loop / Freeze)

### Deep-read result — checking the thesis

Thesis (from Day 1) — *"Everything is a thin abstraction over Sequence"*. Verification:

| Component | essence | matches thesis? |
|---|---|---|
| `<Series>` | auto-accumulates child `from` into a bundle of `<Sequence>` | ✅ yes |
| `<Loop>` | updates `<Sequence from>` each iteration + LoopContext | ✅ yes |
| `<Freeze>` | overrides both TimelineContext and SequenceContext | ⚠️ stronger |

→ Series/Loop are Sequence wrappers; **Freeze is more fundamental**: it overwrites the absolute frame to a fixed value and resets `cumulatedFrom = 0`. Not "on top of Sequence" — it **manipulates the prerequisite contexts** themselves.

### Key code excerpts

**Series accumulation** (`series/index.tsx:46-132`):
```ts
let startFrame = 0;
Children.map(flattenedChildren, (child) => {
  const currentStartFrame = startFrame + offset;
  startFrame += durationInFramesProp + offset;     // update accumulation
  return <Sequence from={currentStartFrame} durationInFrames={...}>{child}</Sequence>;
});
```

**Loop iteration** (`loop/index.tsx:74-77`):
```ts
const iteration = Math.floor(currentFrame / durationInFrames);
const start = iteration * durationInFrames;
const from = Math.min(start, maxFrame);
return <Sequence from={from} durationInFrames={durationInFrames}>{children}</Sequence>;
```

**Freeze context manipulation** (`freeze.tsx:67-97`):
```ts
// 1) TimelineContext: overwrite absolute frame + pause playback
timelineValue = {
  ...timelineContext,
  playing: false,
  imperativePlaying: {current: false},
  frame: {[videoConfig.id]: frameToFreeze + relativeFrom},
};
// 2) SequenceContext: reset cumulatedFrom (isolate child time flow)
newSequenceContext = {...sequenceContext, cumulatedFrom: 0};
```

### Details noticed

1. **`<Series.Sequence>` does not take a `from` prop** — Series computes it. To force spacing, use the `offset` prop (added to duration sums).
2. **`Loop.useLoop()`** gives children iteration info: `{iteration, durationInFrames}`. Handy to change color/number each loop.
3. **`<Freeze active={(f) => condition}>`** — functional `active` for dynamic toggling. Evaluated every frame → freeze only in some ranges.
4. **Only Series' last child may use `Infinity` duration** (lines 91–98) — infinite length through end of composition.

### Manual verification

- Output: `out/sequence-abstractions.mp4` (270 frames, 523.7 kB)
- Fourth composition `SequenceAbstractions` registered (4 compositions total)
- Sidebar folder `Day-2-Sequence-Abstractions`
- Chapter A (0–90): SeriesDemo — A/B/C auto-accumulation
- Chapter B (90–180): LoopDemo — color/position every 60 frames, `useLoop` iteration
- Chapter C (180–270): FreezeDemo — frames 30–50 frozen via `active` function

### Conclusion

Revised thesis: *"Series/Loop are thin abstractions over Sequence. Freeze is more fundamental: it manipulates TimelineContext, a prerequisite of Sequence."*

## Day 3 — Math utilities (interpolate / spring / random / easing)

### interpolate.ts — multi-segment + four extrapolate modes

**Signature** (line 121):
```ts
interpolate(input, inputRange, outputRange, options?: {
  easing?, extrapolateLeft?, extrapolateRight?
})
```

**Multi-segment** (lines 170–180): `findRange(input, inputRange)` finds which segment `input` falls in → interpolate within that segment only. So `interpolate(f, [0, 30, 60], [0, 100, 0])` supports **N segments**, each independent.

**Four extrapolate modes** (lines 30–58):

| mode | behavior | typical use |
|---|---|---|
| `extend` (default) | linear extrapolation | default, rarely tuned |
| `clamp` | pin to bounds | **most common** — motion stops after animation ends |
| `wrap` | modulo wrap | repeating motion |
| `identity` | return input as-is | signal "no interpolation" |

**Validation** (lines 87–96): `inputRange` must be strictly monotonically increasing; otherwise throw.

**Zero-divide guard** (lines 60–62): if `outputMin === outputMax`, return `outputMin`.

### spring/index.ts — physics simulation + natural length

**Signature** (line 13):
```ts
spring({frame, fps, config?, from?, to?, durationInFrames?, delay?, reverse?})
```

**Natural length** (lines 42–51): with `reverse` or explicit `durationInFrames`, `measureSpring()` finds when the spring settles.

**delay / reverse / duration** (lines 65–74):
```ts
reverseProcessed = reverse ? (duration ?? natural) - frame : frame;
delayProcessed = reverseProcessed + (reverse ? delay : -delay);
durationProcessed = duration === undefined
  ? delayProcessed
  : delayProcessed / (duration / natural);
```
→ explicit duration scales vs natural length → same spring shape compressed/extended.

**overshootClamping** (lines 86–90):
```ts
to >= from ? Math.min(spr.current, to) : Math.max(spr.current, to)
```
→ prevent overshoot; clamp to end value.

**from/to mapping optimization** (lines 92–93):
```ts
from === 0 && to === 1 ? inner : interpolate(inner, [0, 1], [from, to])
```
→ default [0,1] passes through; else one more `interpolate`.

### random.ts — deterministic PRNG

**Three seed types** (lines 28–46):

| seed | behavior |
|---|---|
| `null` | `Math.random()` ← **non-deterministic** |
| `number` | `seed * 1e10` → `mulberry32` |
| `string` | `hashCode(str)` (Java-style) → `mulberry32` |

**mulberry32** (lines 1–6) — five-line 32-bit PRNG; fast, good distribution.

**Pattern**: `random("scene-1")` same every time → noise / random placement. **`Math.random()` without seed differs every frame/render** → breaks video reproducibility.

### Common pitfalls

1. **inputRange/outputRange length mismatch** → throw; lengths must match.
2. **Non-monotone inputRange** (`[0, 30, 20]`) → throw; need monotonically increasing.
3. **Missing `fps` on spring** — pass `useVideoConfig().fps`; behavior drifts if fps changes otherwise.
4. **`Math.random()` breaks reproducibility** — always `random("seed")`. If scrubbing in Studio yields different values each time, suspect this.

## Day 4 — Media components (Img + Video/OffthreadVideo)

### Img.tsx (~348 lines) — delayRender + exponential backoff retry

**Mechanism**:
1. `useLayoutEffect` calls `delayRender('Loading <Img>...')` (label includes src; **data URLs truncated to 100 chars** — `truncateSrcForLabel`)
2. `imageRef.current.src = actualSrc` → `decode()` Promise → `onComplete` calls `continueRender(handle)`
3. **On error, exponential backoff** (`exponentialBackoff(n) = 1000 * 2^(n-1)`): 1s → 2s → 4s…
4. Past `maxRetries` (default 2): `cancelRender()` cancels whole render (or `onError` callback)
5. **Broken image detection**: `complete && naturalWidth > 0 && naturalHeight > 0` (404 can still be `complete=true`, hence `naturalWidth` check)
6. **Cleanup**: on unmount call `continueRender(handle)` — same Strict Mode lesson as Day 1

**`pauseWhenLoading` + `delayPlayback()`** — pause in Player preview while images load; sync outside delayRender's `isRendering` path.

**Sequence schema** (lines 61–90): `<Img>` style props editable in Studio visual editor (translate, scale, rotate, opacity).

### OffthreadVideo environment split (`OffthreadVideo.tsx`, ~214 lines)

**Three-way branch** (lines 33–103):
```ts
if (environment.isClientSideRendering) {
  throw 'Use @remotion/media <Video> in @remotion/web-renderer';
}
if (trimBefore || trimAfter) {
  return <Sequence from={-trimBefore} durationInFrames={trimAfter}>
           <InnerOffthreadVideo (trim stripped) />
         </Sequence>;  // wrap self in Sequence for trim effect
}
if (environment.isRendering) {
  return <OffthreadVideoForRendering ... />;  // register asset only
}
return <VideoForPreview ... />;  // Studio/Player: HTML5 <video>
```

**Same `<OffthreadVideo>` renders as totally different components by environment** — main takeaway.

### OffthreadVideoForRendering — asset registration pattern

**Unique id** (lines 75–86):
```ts
const id = `offthreadvideo-${random(src)}-${cumulatedFrom}-${relativeFrom}-${durationInFrames}`;
```
→ src + time context → deterministic id. **Same across workers/frames** (parallelism-safe).

**registerRenderAsset** (lines 117–122):
```ts
registerRenderAsset({
  type: 'video',
  src: getAbsoluteSrc(src),
  id,
  // volume, muted, playbackRate, etc.
});
```
→ No `<video>` in DOM. Metadata only in RenderAssetManager → **renderer uses Rust compositor to extract frames** and composite.

### Video vs OffthreadVideo recap

| | core `<Video>` | `<OffthreadVideo>` |
|---|---|---|
| DOM | inserts HTML5 `<video>` | no video in DOM |
| Frame capture | Chrome screenshot as-is | Rust compositor extract |
| Accuracy | browser seeking (imprecise) | seek-and-extract (precise) |
| Client render | OK | throws |
| Recommendation | preview only / prefer `@remotion/media` | default for server render |

### Cross-check with SKILL.md

SKILL.md recommends new `<Video>`/`<Audio>` from `@remotion/media`: web-renderer compatible, WebCodecs-based. **Core `<Video>` is legacy.** OffthreadVideo also throws on `isClientSideRendering` and points to the new `<Video>`.

### Manual verification

- Used `public/sample.mp4` (copy of yesterday's sequence-abstractions.mp4)
- `Day-4-Media` composition: Img + OffthreadVideo on one screen
- Broken URL on Img → console warning + retry → cancel after 28s (optional check)

## Day 5 — Audio (core + shared-audio-tags)

### AudioForRendering (~204 lines) — same RenderAssetManager pattern as Video

```ts
// AudioForRendering.tsx:66-77
const id = `audio-${random(src)}-${relativeFrom}-${cumulatedFrom}-${duration}`;

// line 107-118
registerRenderAsset({
  type: 'audio',
  src: getAbsoluteSrc(src),
  id, frame: absoluteFrame, volume,
  mediaFrame: frame,
  playbackRate, toneFrequency,
  audioStartFrame: Math.max(0, -(relativeFrom ?? 0)),
  audioStreamIndex,
});
```

→ **Almost the same pattern as OffthreadVideoForRendering**. All media registers via RenderAssetManager → renderer handles separately.

### shared-audio-tags.tsx (~751 lines, largest) — autoplay workaround

**Core idea** (lines 20–30):
- Pre-mount N HTML5 `<audio>` tags
- Fill with silent audio (`data:audio/mp3;base64,/+M...` — silent mp3)
- On first user interaction, play silent audio → activate audio context
- When `<Html5Audio>` mounts, render goes into **pre-mounted tags, not at that tree position**

**Why**: iOS Safari and other mobile browsers block audio without user gesture. One silent play unlocks later playback.

**Disable** with `numberOfSharedAudioTracks: 0` (`<Player>` props or `<Composition>` option).

### Web Audio integration

- `SharedAudioContext` — single `AudioContext` instance (one per browser recommended)
- `audioSyncAnchor` — reference syncing video frame and audio `currentTime`
- `audioSyncAnchorEmitter` — change notifications (Player RAF loop updates anchor each frame)

### vs new `<Audio>`/`<Video>` in `@remotion/media` (SKILL.md recommendation)

| | core `<Audio>` | `@remotion/media` `<Audio>` |
|---|---|---|
| basis | HTML5 `<audio>` + shared-tags trick | WebCodecs |
| client render | Studio/Player OK | OK (web-renderer compatible) |
| recommendation | legacy | **preferred for new work** (SKILL.md) |

→ Greenfield: use `@remotion/media`. Core `<Audio>` remains for backward compatibility.

---

## Day 6 — Internals hub (`internals.ts` ~320 lines)

### Internals object — ~110 exports

`Internals` is the **IPC hub external packages import**. By category:

| category | main exports | who imports |
|---|---|---|
| **Timeline** | `Timeline`, `useTimelinePosition`, `useTimelineContext`, `useTimelineSetFrame`, `TimelineContext`, `SetTimelineContext`, `persistCurrentFrame`, `timeValueRef` | player, studio, renderer |
| **Composition** | `CompositionManager`, `CompositionSetters`, `CompositionManagerProvider`, `compositionsRef`, `useVideo`, `useSchema`, `wrapInSchema`, `isCompositionIdValid`, `compositionSelectorRef` | studio (sidebar), cli, bundler |
| **Sequence** | `SequenceManager`, `SequenceContext`, `SequenceVisibilityToggleContext`, `addSequenceStackTraces` | studio (timeline) |
| **Media** | `RenderAssetManager`, `useMediaVolumeState`, `useMediaInTimeline`, `calculateMediaDuration`, `validateMediaProps`, `evaluateVolume` | renderer, player |
| **Audio** | `SharedAudioContext(Provider)`, `SharedAudioTagsContext(Provider)`, `AudioForPreview`, `useFrameForVolumeProp` | player |
| **Video** | `VideoForPreview`, `InnerOffthreadVideo`, `useVideoEnabled` | player |
| **Player** | `IsPlayerContextProvider`, `useIsPlayer`, `useIsPlayerBuffering` | player |
| **Buffering** | `BufferingProvider`, `BufferingContextReact` | player |
| **Studio editor** | `EditorPropsProvider`, `getInputPropsOverride`, `setInputPropsOverride`, `getPreviewDomElement`, `REMOTION_STUDIO_CONTAINER_ELEMENT`, `WATCH_REMOTION_STATIC_FILES` | studio |
| **Resolve** | `resolveVideoConfig`, `resolveCompositionsRef`, `useResolvedVideoConfig` | cli, renderer |
| **Render env** | `getRemotionEnvironment`, `RemotionEnvironmentContext` | renderer, web-renderer |
| **Hooks gating** | `CanUseRemotionHooks(Provider)`, `useRemotionContexts`, `RemotionContextProvider`, `RemotionRootContexts` | studio, player, renderer |

### Why this pattern — avoid cyclic deps

If `cli` imported Remotion internals directly:
1. `import { CompositionManager } from 'remotion'` — not public API, not exported
2. `import { CompositionManager } from 'remotion/internal/composition-manager'` — breaks when build layout changes

→ **Single `Internals` object**. Externals use `import { Internals } from 'remotion'` one line. No SemVer promise (private), but shape stays stable enough.

### Usage from `@remotion/cli` and other packages

```ts
// illustrative pattern:
import { Internals } from 'remotion';
const compositionManager = Internals.CompositionManager;
const env = Internals.getRemotionEnvironment();
const resolveVideo = Internals.resolveVideoConfig;
```

→ Consistent `Internals.X`. New exports touch `internal.ts` only → ripples everywhere.

### No SemVer guarantee

- public API: `Composition`, `Sequence`, `useCurrentFrame`, `interpolate`, `delayRender`, etc. — semver
- `Internals.*`: **private**, may break on minor bumps
- **Avoid** `Internals.X` in app code (your own risk)

## Days 7–8 — mini project: TimelineVisualizer

Location: `core-render-lambda/src/TimelineVisualizer.tsx` (folded into existing project, no new repo)

**Output**: `out/timeline-visualizer.mp4` ~4MB, 1800 frames @ 30fps = 60s

**Four chapters**:
- Chapter 1 (0–10s, 300f): FadingTitle — Day 1 (interpolate + Bézier easing)
- Chapter 2 (10–30s, 600f): ParticleField — Days 2/3 (Loop + seeded random + interpolate spring curve)
- Chapter 3 (30–45s, 450f): Bouncing ball — Days 2/3 (Freeze `active` + spring trail)
- Chapter 4 (45–60s, 450f): media — Days 4/5 (OffthreadVideo + Img + interpolate)

**Dynamic metadata via calculateMetadata**:
```ts
fetch(staticFile("timeline-data.json"))
  → totalSeconds = chapters.reduce(...) = 60
  → durationInFrames: 60 * 30 = 1800
```

**Verified**:
- ✅ `calculateMetadata` fetches then injects props (TimelineVisualizer title/subtitle/chapters from JSON)
- ✅ Series auto `from` (four chapters laid out)
- ✅ `Loop.useLoop()` for iteration
- ✅ Freeze functional `active` (freeze frames 60–110 only)
- ✅ spring + interpolate trail
- ✅ `random("seed")` deterministic — same particle positions each render
- ✅ OffthreadVideo + Img from CDN composited together

## Phase 1 wrap-up

### Core files deep-read (13 total)

```
Time model (3):    use-current-frame.ts, SequenceContext.tsx, Sequence.tsx (95~225)
Barrier (2):       delay-render.ts, use-delay-render.tsx
Registration (2): Composition.tsx (1~330), register-root.ts
Abstractions (3):  series/index.tsx, loop/index.tsx, freeze.tsx
Math (3):          interpolate.ts, spring/index.ts, random.ts
Media (3):         Img.tsx, OffthreadVideo.tsx, OffthreadVideoForRendering.tsx
Audio (2):         AudioForRendering.tsx, shared-audio-tags.tsx (head)
IPC (1):           internals.ts (Internals object)
```

### 7 compositions + 6 mp4 outputs

```
MyComp                  60f    test.mp4              88.6 kB
DynamicMeta             90f    dynamic-meta.mp4      191.6 kB  ← calculateMetadata
LazyComp                45f    -                                ← lazyComponent
SequenceAbstractions    270f   sequence-abstractions.mp4  523.7 kB
MathUtils               120f   math-utils.mp4        321.6 kB
MediaDemo               180f   media-demo.mp4        366.8 kB
TimelineVisualizer      1800f  timeline-visualizer.mp4  4 MB ← integrated output
```

### Six theorems burned in

1. **Time is accumulated React Context offset** — `frame - cumulatedFrom - relativeFrom`. Sequence is just a Context Provider.
2. **Render sync is a boolean barrier** — `delayRender` push handle, `continueRender` filter, empty array ⇒ `renderReady = true`. 28s timeout (puppeteer 30 − 2).
3. **`<Composition>` registers + portals** — `useEffect` registers; only active composition mounts in portal. Studio/Render/Player branches use different subtrees.
4. **Series/Loop wrap Sequence; Freeze is deeper** — Series/Loop compute `from` and build Sequences; Freeze edits TimelineContext frame and `SequenceContext.cumulatedFrom`.
5. **All media is environment-split** — Studio/Player use HTML elements; rendering uses RenderAssetManager. OffthreadVideo and Audio share the pattern.
6. **`Internals` is the cyclic-dep IPC hub** — one object, ~110 exports. No SemVer = private. Other packages use `Internals.X`.

### Phase 1 retro

**Most elegant**: Composition portal split. Every `<Composition>` stays in the tree for registration; one active instance portals out — N compositions on one RemotionRoot, isolated.

**Most confusing**: `<Freeze>` broke the thesis ("abstraction on Sequence"). You must touch TimelineContext and SequenceContext to truly freeze child time.

**Most dangerous trap**: fine in Studio, timeout on render. delayRender behavior differs silently by environment. **Always run `bun x remotion render` once.**

**Ready for Phase 2**:
- Retry monorepo build timing (Day 1 serverless-client blocker — `git pull` and retry)
- If stuck, bypass via `renderMedia()` Node API in `core-render-lambda` (same as Phase 2 mini-project spec)
- First Phase 2 deep read: `packages/bundler/src/bundle.ts` + `packages/renderer/src/render-media.ts`
