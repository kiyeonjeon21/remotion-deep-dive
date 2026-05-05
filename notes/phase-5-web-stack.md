# Phase 5 — Greenfield web stack (browser-only)

Duration: 1.5 weeks  
One-line summary: **The Chrome+FFmpeg model was pulled entirely into the browser.** media-parser (parsing) + WebCodecs (decode/encode) + Mediabunny (mux) → transcoding/rendering without a server.

## Reading order

### media-parser

1. [ ] `packages/media-parser/src/parse-media.ts` + `internal-parse-media.ts` — callback API
2. [ ] `packages/media-parser/src/containers/iso-base-media/` — MP4 parser (most complex)
3. [ ] `packages/media-parser/src/containers/iso-base-media/make-track.ts:32-40` — `WEBCODECS_TIMESCALE`

### webcodecs

4. [ ] `packages/webcodecs/src/convert-media.ts:78-155` — demux→decode→encode→mux
5. [ ] `packages/webcodecs/src/create-media.ts` — Mediabunny calls

### web-renderer

6. [ ] `packages/web-renderer/src/render-media-on-web.tsx:155` — entry
7. [ ] `packages/web-renderer/src/add-sample.ts`, `create-audio-sample-source.ts`

### media

8. [ ] `packages/media/src/video/video.tsx`, `audio/audio.tsx` — differences in the new components

## Docs to read

> Notation: `packages/docs/docs/foo.mdx` = local MDX. Web view: `https://www.remotion.dev/docs/foo`.

**Client-side rendering (directory)** — `packages/docs/docs/client-side-rendering/` 7 mdx  
- [ ] The whole directory. Concepts → limitations → migration → telemetry → cancellation → html-in-canvas

**Web renderer (directory)** — `packages/docs/docs/web-renderer/` 8 mdx  
- [ ] Focus: `render-media-on-web.mdx`, `render-still-on-web.mdx`, `can-render.mdx`, `encodable-codecs.mdx`

**Mediabunny (directory)** — `packages/docs/docs/mediabunny/` 9 mdx  
- [ ] Focus: `new-video.mdx`, `metadata.mdx`, `extract-thumbnail.mdx`, `extract-frames.mdx`, `can-decode.mdx`, `formats.mdx`, `webcodecs-bugs.mdx`, `version.mdx`

**Media parser (directory)** — `packages/docs/docs/media-parser/` 32 mdx  
- [ ] Higher priority: `parse-media.mdx`, `metadata.mdx`, and other entry functions. Per-container parsers as needed when spiking.

**Webcodecs (directory)** — `packages/docs/docs/webcodecs/` 36 mdx  
- [ ] Focus: `convert-media.mdx`, `audio-codec.mdx`, `video-codec.mdx`, `container.mdx`, `lossy-conversions.mdx`

**Media (directory)** — `packages/docs/docs/media/` 7 mdx  
- [ ] New `<Video>`/`<Audio>` components (different from the core `<Video>` in Phase 1; SKILL.md recommends these)

**Mediabunny-based utilities (standalone MDX)**  
- [ ] `packages/docs/docs/get-audio-duration-in-seconds.mdx`
- [ ] `packages/docs/docs/get-video-metadata.mdx`
- [ ] `packages/docs/docs/get-image-dimensions.mdx`

## Official Agent Skills reading

Location: `~/dev/oss/remotion/packages/skills/skills/remotion/rules/`

Mediabunny-based metadata extraction patterns — core usage patterns for the new web stack:

- [ ] `get-audio-duration.md` — `getAudioDurationInSeconds` pattern
- [ ] `get-video-duration.md`
- [ ] `get-video-dimensions.md`

## Key takeaways

### media-parser callback model

```ts
parseMedia(src, {
  onVideoTrack(track) { ... },
  onAudioTrack(track) { ... },
  onFps(fps) { ... },
  onDurationInSeconds(d) { ... },
});
```

- Partial download via HTTP byte-range → metadata-only reads stay fast even for large files
- Fragmented MP4 uses the `mfra` atom for fast seeking

### convertMedia pipeline

```
demux (media-parser)
  → decode (WebCodecs VideoDecoder/AudioDecoder)
  → user transform (onVideoFrame, onAudioData)
  → encode (WebCodecs VideoEncoder/AudioEncoder)
  → mux (Mediabunny)
```

### web-renderer differences

- Traditional: launch Chrome, screenshot → FFmpeg
- web-renderer: React → Canvas → WebCodecs → Mediabunny → OPFS/ArrayBuffer
- Zero external processes

## Mini project: Media parser demo

Checklist:

- [ ] Upload mp4 → `parseMedia()` metadata immediately (try byte-range)
- [ ] `convertMedia()` mp4 → webm transcode + progress
- [ ] `renderMediaOnWeb()` Phase 1 composition → mp4 → OPFS → download
- [ ] Compatibility matrix:

  | Feature | Chrome | Safari | Firefox |
  |---|---|---|---|
  | parseMedia | | | |
  | convertMedia (h264) | | | |
  | renderMediaOnWeb | | | |
  | OPFS | | | |

## Self-check

**Q1.** Which codecs does WebCodecs `VideoEncoder` support? Remotion fallback?  
A. (fill in)

**Q2.** Why does web-renderer prefer OffscreenCanvas?  
A. (fill in)

**Q3.** Three limitations of web-renderer vs the traditional renderer  
A. 1. 2. 3.

## Confusing bits

(fill in)

## Phase 5 Day 1 — media-parser

### `parseMedia` (parse-media.ts, line 69) — callback API

```ts
parseMedia({
  src,                                 // string URL | URL | File | Blob
  reader: webReader,                   // default — HTTP byte-range
  controller: mediaParserController(), // abort signal
  // 30+ callbacks (query mode)
  onAudioTrack, onVideoTrack, onAudioCodec, onVideoCodec,
  onDimensions, onFps, onDurationInSeconds, onSampleRate,
  onIsHdr, onKeyframes, onLocation, onMetadata, onMimeType,
  onName, onNumberOfAudioChannels, onParseProgress, onRotation,
  onSize, onTracks, onUnrotatedDimensions,
  // "Slow" variants — accurate values (full scan required)
  onSlowAudioBitrate, onSlowDurationInSeconds, onSlowFps,
  onSlowKeyframes, onSlowNumberOfFrames, onSlowVideoBitrate,
  // M3U (HLS)
  onM3uStreams, selectM3uStream, selectM3uAssociatedPlaylists,
  seekingHints,                        // atom cache for fast seeking
});
```

→ **The public API is `query` mode only**. Discovered information streams out via callbacks.

### `internalParseMedia` (230 lines) — actual implementation

Core flow:

1. **`reader.read({src, range: null, controller})`** → metadata:
   - `contentLength` (required; throws if missing)
   - `contentType`, `name`
   - `supportsContentRange`, `needsContentRange` ← HTTP capability
2. **Content-Length required**: `Cannot read media without a content length`
3. **`prefetchCache`** = Map<string, fetchRequest> — reuse the same byte range
4. **`makeParserState`** merges all callbacks + state
5. **`parseLoop`** walks atoms (not deep-read here)

### `webReader` — default reader

HTTP byte-range based. Partial downloads via the Range header → parsing works without the whole file.

### ISO Base Media (MP4) parser — 30+ files

`packages/media-parser/src/containers/iso-base-media/`:

```
ftyp.ts, mdhd.ts, elst.ts            — atom parsing
trak/, moov/, mdat/, mfra/, meta/    — subdirectories
get-keyframes.ts, get-moov-atom.ts   — keyframe locations
get-mfra-seeking-box.ts              — fast seeking (fragmented MP4)
make-track.ts                        — TrakBox → MediaParserVideoTrack/AudioTrack
get-video-codec-from-iso-track.ts    — codec identification
parse-boxes.ts                       — atom tree walking
```

→ **Each MP4 atom type handled in its own file**. Full read-through is time-heavy; knowing the structure is enough.

**`WEBCODECS_TIMESCALE` normalization**: each track can use a different timescale (e.g. audio 44100 vs video 30000); unify to a timescale WebCodecs accepts easily.

### Other containers

- `containers/webm/` — Matroska-based
- `containers/riff/` — WAV, AVI
- `containers/mp3/`, `containers/aac/`, `containers/flac/`
- `containers/m3u/` — HLS playlist
- `containers/transport-stream/` — MPEG-TS

→ Separate directory per container; each has independent parsing logic.

---

## Phase 5 Day 2 — WebCodecs convertMedia pipeline

### `convertMedia` (convert-media.ts, 369 lines)

```ts
convertMedia({
  src,
  container,        // 'mp4' | 'webm' | 'mkv' | 'wav'
  videoCodec,       // 'h264' | 'h265' | 'vp8' | 'vp9' | 'av1'
  audioCodec,       // 'aac' | 'mp3' | 'opus' | 'flac' | 'pcm-...'
  // transform hooks
  onVideoFrame,     // VideoFrame → user transform → new VideoFrame
  onAudioData,      // AudioData → user transform → new AudioData
  rotate, resize,   // built-in transforms
  // 50+ other options (same callbacks as parseMedia)
  controller, writer, fields, signal, ...
}): Promise<ConvertMediaResult>
```

### Five-stage pipeline

```
1. parseMedia(src, {onAudioTrack, onVideoTrack, ...})  ← demux
       ↓ tracks discovered
2. VideoDecoder / AudioDecoder (WebCodecs)              ← decode
       ↓ raw VideoFrame / AudioData
3. onVideoFrame / onAudioData user transform (optional) ← transform
       ↓ new VideoFrame / AudioData
4. VideoEncoder / AudioEncoder (WebCodecs)              ← encode
       ↓ EncodedVideoChunk / EncodedAudioChunk
5. createMedia({container, writer, ...}) → mediabunny  ← mux
       ↓ ArrayBuffer or OPFS file
```

### `createMedia` call (lines 206–227)

```ts
const state = await createMedia({
  container,
  filename: generateOutputFilename(src, container),
  writer: await autoSelectWriter(writer, logLevel),
  onBytesProgress: bytes => throttledState.update({...prev, bytesWritten: bytes}),
  onMillisecondsProgress: ms => throttledState.update({...prev, millisecondsWritten: ms}),
});
```

→ **Mediabunny muxes**. Remotion does not mux itself; it uses an external library.

### `withResolversAndWaitForReturn` pattern (lines 176–177)

```ts
const {resolve, reject, getPromiseToImmediatelyReturn} = withResolversAndWaitForReturn();
```

→ Promise control inversion: resolve/reject callable from outside + separate promise returned immediately. Pattern for folding async callback chains into a final result.

### Abort signal propagation (lines 156–196)

```ts
controller._internals._mediaParserController._internals.signal
  .addEventListener('abort', onUserAbort)
```

→ One controller propagates abort across parseMedia/decode/encode/mux. User cancel → all stages stop.

---

## Phase 5 Day 3 — `renderMediaOnWeb`

### `renderMediaOnWeb` (749 lines, largest)

```ts
renderMediaOnWeb({
  composition,                          // user's React component
  inputProps, schema,                   // Phase 1 props
  videoCodec, audioCodec, container,    // output format
  videoBitrate, audioBitrate, sampleRate,
  hardwareAcceleration,
  keyframeIntervalInSeconds,            // default 5
  frameRange, transparent, scale,
  onProgress, onArtifact, onFrame,
  outputTarget,                         // 'web-fs' (OPFS) | 'arraybuffer' | null (auto)
  allowHtmlInCanvas,                    // Chromium drawElementImage experiment
  signal, licenseKey, isProduction, muted,
}): Promise<RenderMediaOnWebResult>
```

### `onlyOneRenderAtATimeQueue` (line 715)

```ts
onlyOneRenderAtATimeQueue.ref = onlyOneRenderAtATimeQueue.ref
  .catch(() => Promise.resolve())
  .then(() => internalRenderMediaOnWeb({...}));
```

→ **Only one concurrent render per tab**. Multiple WebCodecs encoders pressure GPU memory. Serialized via a Promise chain.

### Container ↔ codec auto-mapping (lines 711–713)

```ts
const container = options.container ?? 'mp4';
const codec = options.videoCodec ?? getDefaultVideoCodecForContainer(container) ?? null;
```

| Container | default videoCodec |
|---|---|
| mp4 | h264 |
| webm | vp9 |
| mkv | h264 |

### `outputTarget` auto-selection (lines 211–216)

```ts
outputTarget = userDesiredOutputTarget === null
  ? (await canUseWebFsWriter()) ? 'web-fs' : 'arraybuffer'
  : userDesiredOutputTarget;

if (outputTarget === 'web-fs') await cleanupStaleOpfsFiles();
```

→ **OPFS (Origin Private File System)** when available; otherwise ArrayBuffer (RAM). OPFS suits large video (no huge RAM spike).

→ Chromium has stable OPFS support; Safari/Firefox fall back to ArrayBuffer.

### HTML-in-canvas experiment (lines 191–209)

```ts
allowHtmlInCanvas?: boolean;
// When set, uses Chromium's experimental drawElementImage API
// → native API when drawing DOM to canvas (fast and accurate)
// → otherwise fallback: html2canvas or SVG foreignObject tricks
```

→ Same line as Phase 1 Day 4’s `<HtmlInCanvas>` component; integrates WebGL/WebGPU effects into Remotion.

### Comparison with the traditional renderer

| | Traditional renderer (Phase 2) | web-renderer (Phase 5) |
|---|---|---|
| Environment | Node + Chrome launched | Browser only |
| Encoding | FFmpeg child_process | WebCodecs API |
| Media parsing | Rust compositor | media-parser (pure JS) |
| Output | mp4 on disk | OPFS / ArrayBuffer |
| Concurrent renders | concurrency = N tabs | One only (queued serialization) |
| Limits | essentially none | codec/browser compatibility |
| Cost | server cost | $0 (user device) |

→ **web-renderer compresses the traditional pipeline into the browser**. Phase 1–4 components (delayRender, Composition, OffthreadVideo) behave the same — only the encoding stage switches to WebCodecs.

## Phase 5 Day 4 — `@remotion/media` new components

### `<Video>` (media/src/video/video.tsx, 348 lines) — same environment split pattern as Phase 1 Day 4

```tsx
// User code — recommended in SKILL.md
import { Video } from "@remotion/media";
<Video src={staticFile("clip.mp4")} />
```

**Environment split** (lines 128, 161):

```tsx
if (environment.isRendering) {
  return <VideoForRendering ... fallbackOffthreadVideoProps={...} />;
}
return <VideoForPreview ... fallbackOffthreadVideoProps={...} />;
```

→ Same split as Phase 1 Day 4’s core `<OffthreadVideo>`, with new props:

### Two new props — fallback mechanism

```ts
disallowFallbackToOffthreadVideo?: boolean;        // throw vs fallback when codec unsupported
fallbackOffthreadVideoProps?: OffthreadVideoProps; // extra props when falling back
```

**Scenario**:

1. `@remotion/media` `<Video>` tries to decode `src` with WebCodecs
2. Fails (unsupported codec, HDR, etc.) → automatically falls back to core `<OffthreadVideo>`
3. With `disallowFallbackToOffthreadVideo: true`, no fallback → throw

→ **Backward compatibility**. Use the new component while incompatible clips auto-fallback.

### `videoSchema` (lines 17–62)

```ts
{
  volume: {min: 0, max: 20, step: 0.01},
  playbackRate: {min: 0.1, step: 0.01},
  loop: {boolean},
  'style.translate', 'style.scale', 'style.rotate', 'style.opacity',
}
```

→ Studio Visual Editor edits `<Video>` props in the GUI. Same pattern as Phase 1 Day 1’s Img schema.

### Core `<Video>` vs `@remotion/media`

| | Core (legacy) | `@remotion/media` (new) |
|---|---|---|
| Basis | HTML5 `<video>` or OffthreadVideo (Rust) | WebCodecs |
| Environment | Studio + Render | Studio + Render + **web-renderer** |
| Unsupported codec | fail | OffthreadVideo fallback |
| Sample-accurate | partial | full (WebCodecs precision) |
| HDR / tone mapping | limited | full support |
| SKILL.md recommendation | no | yes |

→ **New projects should use `@remotion/media`** (SKILL.md convention). Without web-renderer the gap is smaller.

---

## Phase 5 mini project — media-parser demo in the Vite app

Location: `projects/player-parser-capstone/src/MediaParserDemo.tsx`  
Run: `bun run dev` → http://localhost:5173/ → “Phase 5 — media-parser” tab

### Structure

```
player-parser-capstone/src/
├── App.tsx              ← routes two pages (Phase 3 / Phase 5)
├── EmbeddedEditor.tsx   ← Phase 3 Player embed
├── MediaParserDemo.tsx  ← Phase 5 parseMedia callback demo
└── MyComp.tsx
```

### Eleven parseMedia callbacks used together

```ts
parseMedia({
  src: file,                                                    // File accepted directly
  acknowledgeRemotionLicense: true,
  onVideoCodec: vc => setMeta({...meta, videoCodec: vc}),       // show as soon as it arrives
  onAudioCodec: ac => ...,
  onDimensions: ({width, height}) => ...,
  onDurationInSeconds: d => ...,
  onFps: f => ...,
  onSampleRate: sr => ...,
  onNumberOfAudioChannels: ch => ...,
  onSize: bytes => ...,
  onIsHdr: isHdr => ...,
  onRotation: deg => ...,
  onMimeType: mime => ...,
  onParseProgress: ({percentage}) => ...,
});
```

→ **Metadata appears as discovered** (no waiting for full parse). MIME type/dimensions tend first (early atoms); duration/fps later (needs timestamps).

### Build output

```
dist/assets/index-Ca5ISao_.js   637 KB / gzip 190 KB
```

→ **media-parser adds ~200KB** (all container parsers bundled). For production, prefer `import()` dynamic code-splitting.

---

## Phase 5 wrap-up

### Core files read (5 + ISO BMFF ~30-file layout)

```
parse-media.ts            (69 lines)   — public callback API
internal-parse-media.ts   (230 lines)  — reader + state + parseLoop
convert-media.ts          (369 lines)  — demux→decode→transform→encode→mux
render-media-on-web.tsx   (749 lines)  — onlyOneRenderAtATime queue + outputTarget auto-selection
media/src/video/video.tsx (348 lines)  — fallback mechanism
```

### Mini-project artifacts

```
player-parser-capstone/src/MediaParserDemo.tsx — 11 callbacks together
   App.tsx — Phase 3 / Phase 5 routing
build: 637 KB / gzip 190 KB
```

### Five ideas that stuck

1. **media-parser = callback pattern** — notify as metadata is found; no full-file download (HTTP byte-range).
2. **convertMedia = five-stage pipeline** — parseMedia → WebCodecs decode → user transform → WebCodecs encode → mediabunny mux; all streaming via callbacks.
3. **renderMediaOnWeb = onlyOneRenderAtATime** — avoids WebCodecs GPU pressure; serialized via Promise chain.
4. **outputTarget auto-selection** — OPFS on Chromium when possible; otherwise ArrayBuffer; Safari/Firefox fallback.
5. **`@remotion/media` = WebCodecs + OffthreadVideo fallback** — new component with automatic fallback when codecs disagree; backward compat preserved.

### Phase 5 retrospective

**Most elegant**: callback streaming. media-parser fires as atoms appear → UI fills progressively. Better UX than `Promise<all-or-nothing>`.

**Most confusing**: meaning of `outputTarget: null` (auto). Thought it meant “unspecified” at first; it really means **auto-select** — OPFS or ArrayBuffer from `canUseWebFsWriter()`.

**Riskiest pitfall**: `onlyOneRenderAtATime`. A second render without knowing waits until the first finishes — feels like a hang. Explicit abort helps.

**Most practical**: `@remotion/media` fallback. WebCodecs does not cover every codec (e.g. ProRes) → core OffthreadVideo fallback. Migration-friendly.

**Ready for Phase 6 capstone**:

- One scenario merging Phase 1–5 patterns
- Frontend (Phase 3) + Composition (Phase 1) + server render (Phase 2) + Lambda (Phase 4) + web-renderer (Phase 5)
- Mini SaaS-style integration

## Next phase retrospective

→ Fold into the Phase 5 wrap-up above.
