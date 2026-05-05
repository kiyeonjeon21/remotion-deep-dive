# Phase 6 — Capstone: Integrated Mini SaaS

Duration: 2 weeks  
One-line summary: **Merge 5 phases into one product and prove you “really know this.”**

## Deliverables concept

Baseline plan: **Personalized Year-in-Review SaaS** (GitHub Unwrapped–style)
- User enters a GitHub account
- Generate a ~1 minute video from account data
- Free / paid tier split

You can also do a domain-specific variant (e.g. workout logs → video, household ledger → video, etc.). **You must use all 5 areas.**

## Mapping the 5 areas

| Area | Where |
|---|---|
| Phase 1 (Core) | Fetch user data with `calculateMetadata` → inject props, chapters with Series |
| Phase 2 (Renderer) | Short length / low resolution → Node `renderMedia()` |
| Phase 3 (Player+Studio) | Frontend = Next.js + `<Player>` + custom controls. `/admin` uses Studio API |
| Phase 4 (Lambda) | Long length / 4K → `renderMediaOnLambda()` + webhook |
| Phase 5 (web-renderer) | Free tier = browser-only encoding; paid only Lambda |

## Architecture sketch

```
[User]
  ↓ form input
[Next.js]
  ├─ <Player> preview (RAF playback)
  ├─ /api/render
  │   ├─ length < 30s, 720p → Node renderMedia (server)
  │   ├─ length ≥ 30s or 4K → renderMediaOnLambda
  │   └─ free tier → web-renderer (client)
  ↓ webhook
[S3] → CloudFront → download link
```

## Checklist

### Features
- [ ] User form input + Player preview
- [ ] Fetch external API data with `calculateMetadata`
- [ ] Series chapter layout (intro / 4–5 chapters / outro)
- [ ] Short videos = server Node render
- [ ] Long videos = Lambda distributed + webhook
- [ ] Free tier = web-renderer client encoding
- [ ] /admin Studio API page (operators upload template assets)

### Operations
- [ ] Load test ~100 concurrent jobs
- [ ] Cancel mid-render (delayRender + AbortSignal)
- [ ] Measure Lambda cold start + mitigate (provisioned concurrency?)
- [ ] Cost dashboard: N cents per job

### External validation
- [ ] At least one external user actually uses it
- [ ] One Remotion GitHub issue comment or PR submission
- [ ] Rewrite AGENTS.md in your own words (attach to this file)
- [ ] Can do a 30-minute live coding demo: “How does Remotion work?”

## “AGENTS.md — my version”

(Write here)

## Remotion issue analysis / PR notes

Link:  
Summary:  

## Live coding demo scenario

(Show a minimal renderer in 30 minutes — in what order?)

1. (fill in)
2. (fill in)
...

## Phase 6 capstone — core integration PoC (Option B)

Location: `projects/player-parser-capstone/src/{Capstone.tsx, CapstoneComposition.tsx}`  
Run: `bun run dev` → http://localhost:5173 → “Phase 6 — Capstone” tab

### Structure — all 5 phases on one page

```
Capstone.tsx
├─ 1. Input form
│   ├─ title (text input)
│   ├─ subtitle (text input)
│   ├─ theme (4 options — Ocean / Sunset / Forest / Cyber)
│   └─ duration (5–60s slider)
│
├─ 2. Player preview (Phase 1 + 3)
│   └─ <Player component={CapstoneComposition} inputProps={form} ... />
│       └─ Series + interpolate + Easing.bezier (Phase 1 pattern)
│
├─ 3. Lambda cost estimate (Phase 4)
│   └─ 3 scenarios: 1080p/fpl=50, 1080p/fpl=8, 4K/fpl=50
│
└─ 4. Actual render command (Phase 2)
    └─ bun x remotion render src/remotion-entry.ts Capstone --props='{...}'
```

### Phase integration mapping

| Area | Phase | How |
|---|---|---|
| Composition (Series 4 chapters, fade/scale animations) | 1 | `<Series>` + `interpolate(... Easing.bezier)` in `CapstoneComposition.tsx` |
| Form → props reflected immediately | 1 | Pass form state into `inputProps`, recompute with `useMemo` |
| Embedded Player | 3 | `<Player ref={playerRef} component={...} inputProps={...} />` |
| Cost estimate | 4 | Client-side `estimateLambdaCost` (simplified estimatePrice algorithm) |
| Actual render | 2 | Dynamically built `bun x remotion render` (JSON-encoded props) |

### `estimateLambdaCost` (simplified Phase 4 algorithm on the client)

```ts
function estimateLambdaCost({durationSeconds, framesPerLambda, memoryMb, resolution}) {
  const totalFrames = durationSeconds * 30;
  const chunks = Math.ceil(totalFrames / framesPerLambda);
  const secondsPerFrame = resolution === "4K" ? 0.06 : 0.015;  // 4K = 4× slower
  const estimatedSeconds = (totalFrames / chunks) * secondsPerFrame;
  const gbSeconds = (memoryMb / 1024) * estimatedSeconds * chunks;
  const cost = gbSeconds * 0.0000166667;  // AWS Lambda us-east-1 rate
  return {chunks, estimatedSeconds, cost};
}
```

→ Same idea as Phase 4’s estimatePrice — memory × time × number of invocations.

### User flow

1. User enters title/subtitle → **immediately** refresh Player preview (`useMemo` + Player `inputProps`)
2. Change theme → colors update immediately
3. Duration slider → `totalFrames` changes → Player `durationInFrames` dynamic
4. Read cost table and pick a scenario
5. Copy the actual render command and run it from the repo root (`projects/player-parser-capstone` has its own Remotion entry)
6. (Optional) For Lambda distributed render, pre-validate cost with Phase 4 mini’s lambda-mock-flow

### Build output

```
dist/assets/index-*.js   645 KB / gzip 192 KB
```

→ Phase 5’s media-parser (~200KB) dominates. The capstone itself adds only ~8KB. For a real SaaS in production, prefer dynamic import and per-route code splitting.

---

## Phase 6 wrap-up

### What was built

```
projects/player-parser-capstone/   (3-page Vite app)
├── src/
│   ├── App.tsx                   ← 3-tab routing
│   ├── EmbeddedEditor.tsx        (Phase 3)
│   ├── MediaParserDemo.tsx       (Phase 5)
│   ├── Capstone.tsx              (Phase 6 — integration)
│   ├── CapstoneComposition.tsx   (Phase 6 — composition)
│   ├── RemotionRoot.tsx          (CLI render composition)
│   ├── remotion-entry.ts         (registerRoot entry)
│   └── MyComp.tsx                (for Phase 3)
└── dist/                         645 KB / 192 KB gzip
```

### Three ideas that stuck (Phase 6 specific)

1. **All 5 phases can combine on one screen** — Composition (Phase 1) → Player preview (Phase 3) → cost (Phase 4) → render command (Phase 2) → web-renderer option (Phase 5)
2. **Form → props immediately = `inputProps` + useMemo** — Form changes hit the Player within a frame even without `calculateMetadata`
3. **Render path = function of length/resolution** — Short → Node, long → Lambda, free tier → web-renderer

---

## Full learning wrap-up (Phase 0 → Phase 6)

### Core files read in depth: **40+**

```
Phase 1 Core (13)         ← use-current-frame, Sequence, delay-render, Composition, register-root,
                              series, loop, freeze, interpolate, spring, random,
                              Img, OffthreadVideo
Phase 2 Renderer (8)      ← bundle, index-html, render-media, render-frames, pool, seek-to-frame,
                              screenshot-task, ffmpeg-args
Phase 2 Rust (2)          ← main.rs, long_running_process.rs
Phase 3 Player+Studio (5) ← SharedPlayerContext, use-playback, use-player, Studio, live-events
Phase 4 Lambda (8)        ← constants, types, plan-frame-ranges, make-streamer, merge-chunks,
                              deploy-function, render-media-on-lambda
Phase 5 Web stack (5)     ← parse-media, internal-parse-media, convert-media,
                              render-media-on-web, packages/media/src/video/video.tsx
Phase 5 ISO BMFF          ← 30+ file structure listing (not read in depth)
```

### Deliverables

```
projects/core-render-lambda/         (Phase 1 + 2 + 4 mini)
  src/                         8 compositions (MyComp, DynamicMeta, LazyComp, SequenceAbstractions,
                                MathUtils, MediaDemo, TimelineVisualizer, Composition demo)
  scripts/                     2 mini (render-internals-lab.ts, lambda-mock-flow.ts)
  out/                         9+ mp4 outputs

projects/player-parser-capstone/   (Phase 3 + 5 + 6 mini)
  src/                         3-page Vite app (embedded Player, media-parser demo, Capstone)
  dist/                        645 KB / 192 KB gzip production build
```

### Core takeaways tally (29)

- Phase 1: 6 (time context, delayRender, Composition portal, Sequence wrapper vs Freeze, media env branching, Internals)
- Phase 2: 6 (bundler entry trick, Pool, waitForReady timeout +3s, fromSurface, FFmpeg spawn, Rust mpsc)
- Phase 3: 5 (Player fake composition, isPlayer env, RAF + audio anchor, autoplay workaround, one-way SSE)
- Phase 4: 6 (start/launch/renderer split, idempotent deploy, streaming protocol, SerializedInputProps, CloudProvider 5-param, mergeChunks ffmpeg concat)
- Phase 5: 5 (callback pattern, 5-stage pipeline, onlyOneRenderAtATime, automatic outputTarget, fallback mechanism)
- Phase 6: 3 (5-phase integration, form → props immediately, render path choice)

### Top 5 elegant discoveries

1. **Phase 1 `useCurrentFrame()` in ~4 lines** — the whole time model is a simple context accumulation
2. **Phase 2 bundler entry trick** — user code is not the entry; it lives inside a wrapper with dynamic import
3. **Phase 3 Player fake composition** — bypass `<Composition>` while the core still behaves the same
4. **Phase 4 streaming protocol** — reuses the same `remotion_buffer:` format as Phase 2’s Rust compositor
5. **Phase 5 `@remotion/media` fallback** — on WebCodecs failure, automatically falls back to core OffthreadVideo

### Top 3 dangerous pitfalls

1. **Looks fine in Studio but times out on render** (delayRender env branching — Phase 1)
2. **`fromSurface: false` 8192px limit** (Phase 2 — use surface mode automatically for large frames)
3. **Autoplay policy** — `player.play(e)` without `e` is rejected on iOS Safari (Phase 3)

### Top 3 practical discoveries

1. **Lambda 4K 5 min ≈ $0.05** — room for ~95% margin SaaS pricing (Phase 4)
2. **Reuse `puppeteerInstance`** — avoid cold start, efficient multi-render (Phase 2 mini)
3. **`@remotion/media` new components = WebCodecs + automatic fallback** — migration-friendly (Phase 5)

## Retrospective after finishing

**Time spent**: ~1 day (focused). Original plan 10–12 weeks → compressed with reading-first emphasis.

**What I gained**:
- Code-level understanding of Remotion’s 5 core areas (Core / Renderer / Player+Studio / Lambda / Web stack)
- Limits in each area (autoplay policy, fromSurface 8192px, WebCodecs codec compatibility)
- Ability to estimate real SaaS cost (Lambda pricing)
- Knowing where to look when debugging my own code

**Not done yet**:
- Phase 4 real AWS deploy (mock only)
- Phase 5 real web-renderer invocation (code written only)
- Phase 6 real SaaS operations (PoC only)

**Natural next steps**:
- Apply patterns I found to my own Remotion projects
- Try improvement PRs (e.g. small doc fixes, bug fixes)
- When starting my own SaaS, reuse this lab’s Capstone pattern as a template

**What this lab is worth**:
- Six notes (`phase-X.md`) — reread in six months to rebuild mental model
- Official Agent Skills mapping — reusable with `npx remotion skills add`
- Two runnable project folders covering the six phase exercises
- All mp4 outputs + Vite app — production-quality starting point
