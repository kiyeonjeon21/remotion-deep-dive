# Phase 2 — Render pipeline

Duration: 2 weeks  
One-line summary: **React tree → static site → headless Chrome tab pool → CDP screenshots → PNGs on disk → FFmpeg image2 → mp4.** The Rust compositor handles frame extraction for `OffthreadVideo`.

## Big picture

```
renderMedia()
 ├─ internalRenderFrames()
 │   ├─ HeadlessBrowser.create()
 │   ├─ Pool<Page> (concurrency-tab pooling)
 │   ├─ for each frame:
 │   │   ├─ pool.acquire()
 │   │   ├─ page.evaluate(setFrame)
 │   │   ├─ waitForFunction(remotion_renderReady)
 │   │   ├─ Page.captureScreenshot (CDP)
 │   │   └─ collectAssets()  // Video/Audio meta
 │   └─ write frame_%08d.png to disk
 └─ internalStitchFramesToVideo()
     ├─ ffmpeg -f image2 -i 'frame_%08d.png' -c:v libx264 ...
     ├─ extract audio via Rust compositor
     └─ muxVideoAndAudio()
```

## Deep-dive reading order

1. [ ] `packages/bundler/src/bundle.ts:63-131` + `index-html.ts:9-157`
2. [ ] `packages/renderer/src/render-media.ts` — entry
3. [ ] `packages/renderer/src/render-frames.ts` + `internalRenderFrames`
4. [ ] `packages/renderer/src/browser/Browser.ts:44-77` + `pool.ts`
5. [ ] `packages/renderer/src/seek-to-frame.ts:19-100` — `renderReady` polling
6. [ ] `packages/renderer/src/screenshot-task.ts:6-107` — CDP `captureScreenshot`
7. [ ] `packages/renderer/src/render-frame-with-option-to-reject.ts`
8. [ ] `packages/renderer/src/stitch-frames-to-video.ts` + `ffmpeg-args.ts`
9. [ ] `packages/renderer/src/mux-video-and-audio.ts`, `extract-audio.ts`, `combine-video-streams-seamlessly.ts`

### Rust compositor

10. [ ] `packages/compositor/rust/main.rs`
11. [ ] `packages/compositor/rust/long_running_process.rs`
12. [ ] `packages/compositor/rust/commands/mod.rs`
13. [ ] `packages/compositor/rust/payloads.rs`
14. [ ] `packages/renderer/src/compositor/compositor.ts:33-57` — Node-side wrapper

## Deep-dive docs

> Notation: `packages/docs/docs/foo.mdx` = local MDX. Web view: `https://www.remotion.dev/docs/foo`.

**Render entry guide**
- [ ] `packages/docs/docs/render.mdx`
- [ ] `packages/docs/docs/ssr.mdx`, `ssr-node.mdx`, `ssr-legacy.mdx`
- [ ] `packages/docs/docs/docker.mdx`, `gpu.mdx`, `hardware-acceleration.mdx`
- [ ] `packages/docs/docs/distributed-rendering.mdx`, `compare.mdx`

**"Rendering" sidebar group** (not a directory — scattered single MDX files)
- [ ] `encoding.mdx`, `quality.mdx`, `stills.mdx`, `still.mdx`
- [ ] `render-as-gif.mdx`, `parameterized-rendering.mdx`, `dataset-render.mdx`
- [ ] `transparent-videos.mdx`, `overlay.mdx`
- [ ] `artifacts.mdx`, `artifact.mdx`, `metadata.mdx`, `hdr.mdx`, `sample-rate.mdx`
- (all directly under `packages/docs/docs/`)

**Renderer API (directory)** — `packages/docs/docs/renderer/` (17 MDX files)
- [ ] The whole directory. Core: `render-media.mdx`, `render-frames.mdx`, `render-still.mdx`, `stitch-frames-to-video.mdx`, `get-compositions.mdx`, `open-browser.mdx`, `ensure-browser.mdx`

**Troubleshooting (directory)** — `packages/docs/docs/troubleshooting/` (21 MDX files)
- [ ] Skim the directory once. You will hit these often: `target-closed.mdx`, `timeout.mdx`, `flickering.mdx`, `webpack-dynamic-imports.mdx`, `version-mismatch.mdx`, `performance.mdx`, `cors-issues.mdx`, `media-playback-error.mdx`

## Official Agent Skills deep dive

Location: `~/dev/oss/remotion/packages/skills/skills/remotion/rules/`

- [ ] `ffmpeg.md` — patterns for calling FFmpeg directly (compare with how the renderer builds args)
- [ ] `silence-detection.md` — detect/remove silent segments with FFmpeg `silencedetect`
- [ ] `transparent-videos.md` — choosing codecs that preserve the alpha channel (overlaps with Phase 1)

## Key takeaways

### Chrome tab pool model
- Not threads but a **page (tab) pool** — `concurrency` is the number of tabs
- React does not remount every frame; **only frame state changes on the same page**
- So React mounts once and re-renders N times

### PNGs on disk vs pipes
- The FFmpeg `-f image2` demuxer **reads a sequence from disk** (not from a pipe)
- Saves memory and makes intermediate debugging easier

### Rust compositor IPC
- Long-lived process, JSON commands over stdio
- Commands: `ExtractFrameCommand`, `GetVideoMetadata`, `GetSilences`, `ExtractAudio`
- Worker thread pool + per-video decoder cache

## Mini project: Render internals lab

Checklist:
- [ ] Call the Phase 1 composition via the `renderMedia()` Node API directly (no CLI)
- [ ] Use the `onFrameUpdate` callback to visualize progress in the console
- [ ] Compare logs of FFmpeg args for H.264 / ProRes / WebM-style outputs
- [ ] Node script that sends a command straight to the Rust compositor (`ExtractFrameCommand` for one frame)
- [ ] Benchmark table: concurrency 1 vs 8

## Self-check

**Q1.** Why pool Chrome tabs, and why is concurrency nonlinear with throughput?  
A. (fill in)

**Q2.** Example of one line of Rust compositor stdout (format)?  
A. (fill in)

**Q3.** Which function composes frame extraction from `<OffthreadVideo>` `src`?  
A. (fill in)

## FFmpeg args notes

(common args grouped by codec)

---

## Phase 2 Day 1 — Bundler deep dive

### Biggest takeaway from `bundle.ts` — entry trick (lines 100–130)

```ts
// bundler/src/bundle.ts:100-110
entry: path.join(
  require.resolve('@remotion/studio/renderEntry'),
  '..', 'esm', 'renderEntry.mjs',
),
userDefinedComponent: entryPoint,  // ← user entry injected via webpack DefinePlugin
```

→ **The entry webpack builds is Remotion’s `@remotion/studio/renderEntry.mjs`**, not user code (`src/Root.tsx`, etc.).

**Why**: Studio UI + user compositions live in the same React tree. `renderEntry`:
1. Mounts `Internals.RemotionRootContexts` providers
2. Dynamically imports the user entry (or resolves via webpack alias)
3. Mounts the `RemotionRoot` returned after `registerRoot()`
4. In Studio mode, also mounts sidebar/timeline UI; in render mode, only `<Composition>`s

→ Users only need `registerRoot(MyRoot)` in `src/Root.tsx`; everything else is handled by `renderEntry`.

### `webpackOverride` function (line 110)

```ts
webpackOverride: options?.webpackOverride ?? ((f) => f)
```

Users can do this in `remotion.config.ts`:
```ts
Config.overrideWebpackConfig(enableTailwind);
// or
Config.overrideWebpackConfig((config) => ({...config, /* custom */}));
```

→ Applied directly to the webpack config — Tailwind, SCSS, Babel, etc.

### `rspack` vs `webpack` branch (lines 126–130)

```ts
if (options.rspack) return rspackConfig(configArgs);
return webpackConfig(configArgs);
```

→ Rust-based rspack is optional — faster builds, but webpack remains the default.

### `looksLikeCacheCorruption` (lines 19–34)

When webpack cache is broken (`wasm-hash`, `DeserializeError`, `PackFileCacheStrategy`, etc.), auto-detect → clear cache and retry — **recovery without users noticing.**

---

### `index-html.ts` — injecting `window.remotion_*` globals (~160 lines)

HTML for the built static site — this single file is the **bundler ↔ runtime interface**.

**Roughly ~20 globals**:
| Variable | Purpose |
|---|---|
| `remotion_numberOfAudioTags`, `remotion_audioLatencyHint` | Day 5 shared-audio-tags trick |
| `remotion_staticBase`, `remotion_publicPath` | Base URL for `staticFile()` asset lookups |
| `remotion_inputProps` | CLI `--props` or default props |
| `remotion_renderDefaults` | Defaults for codec, fps, dimensions |
| `remotion_staticFiles` | List of `public/` files |
| `remotion_audioEnabled`, `remotion_videoEnabled` | Media enable flags |
| `remotion_logLevel` | Dev-mode log level |
| `remotion_isStudio`, `remotion_isReadOnlyStudio` | Studio vs render |
| `remotion_editorName` | Studio “Open in editor” |
| `remotion_gitSource` | Git remote info, “View source” links |
| `remotion_installedPackages`, `remotion_packageManager` | “Add package” |
| `remotion_renderReady` | Day 1 render sync (not visible in HTML; set by runtime) |
| `remotion_delayRenderHandles` | Array of active handles |

**Portal areas in HTML `body`**:
```html
<div id="video-container"></div>                              <!-- portalNode() target -->
<div id="REMOTION_STUDIO_CONTAINER_ELEMENT"></div>            <!-- Studio UI container -->
<div id="menuportal-0"></div>...<div id="menuportal-5"></div> <!-- context menu, modal -->
<div id="remotion-error-overlay"></div>
<div id="server-disconnected-overlay"></div>
<script src="${publicPath}bundle.js"></script>                <!-- single bundle: user code + Remotion runtime -->
```

→ **`#video-container` is the portal target from Phase 1 Day 1**. InnerComposition for `<Composition>` mounts here via `createPortal` when active.

### Bundler ↔ renderer interface

- Bundler outputs `outDir/index.html` + `outDir/bundle.js` + asset folders
- Renderer HTTP-serves `outDir` (localhost arbitrary port), launches Chrome, opens `?composition=Foo&frame=42&...`
- Globals in HTML + React in `bundle.js` mount automatically → frame image

**So bundler output is a self-contained SPA.** If users statically host `outDir`, Studio can deploy as-is.

## Phase 2 Day 2 — Renderer entry (`render-media` + `render-frames`)

### `renderMedia` — huge options object (~40 fields)

```ts
// renderer/src/render-media.ts:955-1015
renderMedia({
  composition, codec, outputLocation, serveUrl,
  // progress / callbacks
  onProgress, onStart, onDownload, onBrowserLog, onArtifact, onBrowserDownload,
  // concurrency / cancel
  concurrency, cancelSignal, puppeteerInstance,
  // encoding quality
  proResProfile, x264Preset, crf, audioBitrate, videoBitrate,
  encodingMaxRate, encodingBufferSize, jpegQuality, preferLossless,
  // Chrome
  chromiumOptions, chromeMode, hardwareAcceleration, browserExecutable,
  // video trim
  frameRange, everyNthFrame, compositionStart,
  // cache
  offthreadVideoCacheSizeInBytes, mediaCacheSizeInBytes, offthreadVideoThreads,
  // meta
  metadata, scale, port, sampleRate, colorSpace, pixelFormat, imageFormat,
  // ...
  apiKey | licenseKey,
}): Promise<RenderMediaResult>
```

→ **Three-layer wrapping**:
```
renderMedia (public API, line 955)
  → internalRenderMedia = wrapWithErrorHandling(internalRenderMediaRaw) (line 947)
    → internalRenderMediaRaw (actual implementation)
```

`wrapWithErrorHandling` converts errors into clearer messages + adds Remotion doc links.

### `apiKey | licenseKey` (line 1014)

Remotion commercial features. Spread `apiKeyOrLicenseKey` last → either `licenseKey` (self-hosted) or `apiKey` (Remotion Cloud).

### `renderFrames` — frames only (`internalRenderFramesRaw`)

```ts
// renderer/src/render-frames.ts:457-498
internalRenderFramesRaw({
  composition,                              // Already resolved after calculateMetadata
  outputDir,                                // PNG frames (vs renderMedia outputLocation)
  concurrency, frameRange, everyNthFrame,
  imageFormat, jpegQuality, scale,
  webpackBundleOrServeUrl,                  // Bundler output URL
  onFrameUpdate, onFrameBuffer,             // Per-frame callbacks
  serializedInputPropsWithCustomSchema,     // Serialized input props
  serializedResolvedPropsWithCustomSchema,  // Props from calculateMetadata
  // ...
}): Promise<RenderFramesOutput>
```

### Start of `internalRenderFramesRaw` (lines 498–555)

1. **Validation**: height, width, fps, durationInFrames, jpegQuality, scale
2. **Create or reuse browser**:
   ```ts
   const browserInstance = puppeteerInstance ?? makeBrowser();
   ```
   → Reuse externally supplied Puppeteer instance (better for multi-render)
3. **Resolve concurrency**:
   ```ts
   const resolvedConcurrency = resolveConcurrency(concurrency);
   ```
   → `null` → CPU count; explicit value otherwise
4. **`Promise.race` with cancelSignal**:
   ```ts
   Promise.race([
     new Promise((_, rej) => cancelSignal?.(() => rej(...))),
     Promise.all([makeOrReuseServer(...), /* main render */]),
   ]);
   ```
   → Cancellable via `cancelSignal` (AbortController-like)
5. **`makeOrReuseServer`** — HTTP-serve bundler output; reuse if a server already runs (e.g. Studio)

### Reusing `puppeteerInstance` from outside — perf trick

```ts
import { openBrowser, renderMedia } from '@remotion/renderer';

const browser = await openBrowser('chrome');
for (const job of jobs) {
  await renderMedia({
    puppeteerInstance: browser,  // reuse → skip cold start
    // ...
  });
}
await browser.close();
```

→ Big difference in Lambda/SaaS when one function renders many videos.

### `renderMedia` vs `renderFrames` vs `renderStill`

| API | Output | Use case |
|---|---|---|
| `renderMedia` | Single mp4/webm/mov | **Default**, one video |
| `renderFrames` | PNG sequence (disk) | Post-processing / custom encode |
| `renderStill` | Single PNG | Thumbnail, poster |
| `renderMedia` + `imageSequencePattern` | PNG + auto FFmpeg | Combination of the above |

`renderMedia` calls `internalRenderFrames` + `internalStitchFramesToVideo` internally — i.e. `renderMedia` = `renderFrames` + FFmpeg stitching.

## Phase 2 Day 3 — Chrome pooling + seek + screenshot

### Pool (`pool.ts`, ~33 lines) — simplest concurrency pattern

```ts
class Pool {
  resources: Page[];          // free pages
  waiters: ((r: Page) => void)[];

  acquire(): Promise<Page> {
    const resource = this.resources.shift();
    if (resource) return Promise.resolve(resource);
    return new Promise(resolve => this.waiters.push(resolve));
  }

  release(resource: Page): void {
    const waiter = this.waiters.shift();
    if (waiter) waiter(resource);     // waiters first
    else this.resources.push(resource);
  }
}
```

→ **Race-free thanks to JavaScript single-threading**. Minimal ~33-line implementation.

**Why a page pool, not a thread pool**: Multiple tabs (`Page`) in one Chrome instance. Tabs can be more memory-efficient than CPU cores — multiple pages in one process keep IPC costs lower.

### `waitForReady` (`seek-to-frame.ts` ~line 19)

**Where Phase 1 Day 1 `delayRender` meets the renderer**:

```ts
page.mainFrame()._mainWorld.waitForFunction({
  timeout: timeoutInMilliseconds + 3000,  // delayRender timeout (28s) + 3s
  pageFunction: `
    window.remotion_renderReady === true ? "ready"
    : window.remotion_cancelledError !== undefined ? "cancelled"
    : false
  `,
});
```

→ Polls in Chrome until `remotion_renderReady` is true or a cancelled error is set.

**Timeout layering**:
- `delayRender` timeout: `puppeteerTimeout - 2000` (e.g. 28s)
- `waitForReady` timeout: `puppeteerTimeout + 3000` (e.g. 33s)

→ `delayRender` fires 5s earlier — in that window a cancelled error can be set → renderer turns it into `SymbolicateableError`.

**`SymbolicateableError`**: Symbolicate stack frames with user component source maps for clearer errors. `parseStack(val.split('\n'))` + `stackFrame: parseStack(...)`.

### `screenshotTask` (`screenshot-task.ts` lines 6–107) — direct CDP

**Three-step flow**:
1. `Target.activateTarget` — activate even for background tabs (CDP)
2. When `omitBackground`: `Emulation.setDefaultBackgroundColorOverride({color: {r:0,g:0,b:0,a:0}})` — transparent background
3. `Page.captureScreenshot` (or `Page.printToPDF` for PDF)

```ts
client.send('Page.captureScreenshot', {
  format,                      // 'png' | 'jpeg' | 'webp'
  quality: jpegQuality,        // jpeg only
  clip: {x, y, width: width * scaleFactor, height: height * scaleFactor, scale: 1},
  captureBeyondViewport: true,  // outside viewport too
  optimizeForSpeed: true,
  fromSurface,                  // ↓
});
```

### `fromSurface` — most interesting detail

```ts
const fromSurface =
  !process.env.DISABLE_FROM_SURFACE || height > 8192 || width > 8192;
const scaleFactor = fromSurface ? 1 : scale;
```

| Mode | Limit | Memory |
|---|---|---|
| `fromSurface: false` | 8192×8192 max | More efficient |
| `fromSurface: true` | Unbounded | Uses more |

Code comment (Lambda framedrop issue):
> "We find that there is a 0.1% framedrop when rendering under memory pressure which can be circumvented by disabling this option on Lambda."
> "We already found out that the problem is not a general Linux problem."

→ Lambda-specific mitigated with `DISABLE_FROM_SURFACE`.

### Error handling — low memory (lines 95–103)

```ts
if (err.message.includes('Unable to capture screenshot')) {
  throw new Error(
    process.env.__RESERVED_IS_INSIDE_REMOTION_LAMBDA
      ? 'Deploy a new Lambda function with more memory or disk space.'
      : 'Decrease the concurrency to use less RAM.'
  );
}
```

→ Different guidance for Lambda vs regular Node — memory pressure is a common failure mode.

### Phase 1 ↔ Phase 2 connection — one frame render path

```
1. pool.acquire() → get a free Page
2. page.evaluate(window.remotion_setFrame(N))           ← Phase 1 TimelineContext frame
3. waitForReady({timeout, ...})                          ← wait for Phase 1 delayRender to release
   ↳ in-page React rerender, delayRender pending → continueRender → renderReady=true
4. screenshotTask({format, jpegQuality, ...})            ← CDP captureScreenshot
   ↳ write frame_00042.png to disk
5. pool.release(page)                                    ← hand off to next frame worker
```

→ **Core Remotion render loop** — these five steps per frame.

## Phase 2 Day 4 — Stitching + FFmpeg invocation

### `callFfNative` (`call-ffmpeg.ts` lines 52–90) — `child_process` spawn

```ts
callFfNative({bin: 'ffmpeg' | 'ffprobe', args, cancelSignal}) {
  const executablePath = getExecutablePath({type: bin, binariesDirectory});
  makeFileExecutableIfItIsNot(executablePath);  // chmod +x if needed
  const task = spawn(executablePath, args.filter(truthy), {
    cwd: dirname(executablePath),
    env: getExplicitEnv(cwd),
  });
  cancelSignal?.(() => task.kill());  // SIGTERM on cancel
  return task;
}
```

→ Node `child_process.spawn`. Very simple — the complexity is argument generation (`generateFfmpegArgs`).

### `generateFfmpegArgs` (`ffmpeg-args.ts` from ~line 61)

**Role**: map codec / quality / pixelFormat / colorSpace / hwaccel → FFmpeg CLI argv.

```ts
const encoderSettings = getCodecName({codec, hwaccel, ...});
// e.g. 'libx264' | 'h264_videotoolbox' (mac GPU) | 'h264_nvenc' (NVIDIA)

if (!hardwareAccelerated && hwaccel === 'required') throw '...';
```

**Common flags**:
| Flag | Purpose |
|---|---|
| `-pix_fmt yuv420p` | Pixel format (compatibility); `yuva420p` = alpha |
| `-preset fast` (x264) | Speed vs compression |
| `-profile:v Main` (ProRes) | Profile |
| `-crf 18` | Quality (lower = better) |
| `-b:v 5M`, `-maxrate`, `-bufsize` | Bitrate mode |
| `-video_track_timescale 90000` | Consistent timescale everywhere (critical) |
| `-auto-alt-ref 0` (yuva420p) | Required for WebM alpha |

### Codec → encoder mapping

| Codec | software | macOS hwaccel | Linux/Windows hwaccel |
|---|---|---|---|
| h264 | libx264 | h264_videotoolbox | h264_nvenc / h264_qsv |
| h265 | libx265 | hevc_videotoolbox | hevc_nvenc |
| vp8 | libvpx | — | — |
| vp9 | libvpx-vp9 | — | — |
| av1 | libaom-av1 | — | — |
| prores | prores_ks | prores_videotoolbox | — |
| gif | gif | — | — |

→ macOS `videotoolbox` uses GPU → same-duration video ~5–10× faster and frees CPU for other work.

### `stitch-frames-to-video.ts` line ~407 — actual call

```ts
const task = callFfNative({
  bin: 'ffmpeg',
  args: [...generateFfmpegArgs(...), '-i', 'frame_%08d.png', outputPath],
});
```

→ `-i frame_%08d.png` — image2 demuxer reads PNG sequence from disk.

---

## Phase 2 Day 5 — Rust compositor

### `main.rs` (~84 lines) — ~25 modules

```rust
mod commands;            // command dispatch
mod errors;              // ErrorWithBacktrace
mod extract_audio;       // audio extraction
mod ffmpeg;              // FFmpeg lib binding
mod frame_cache;         // frame cache
mod frame_cache_manager;
mod get_silent_parts;    // silence detection
mod get_video_metadata;
mod long_running_process; // main process pattern
mod opened_stream;       // decoder stream
mod opened_video;        // video file handle
mod opened_video_manager;
mod payloads;            // JSON IPC types
mod scalable_frame;      // resolution transform
mod select_right_thread; // per-video thread routing (shared cache)
mod thread;              // WorkerThread
mod tone_map;            // HDR → SDR mapping
```

**Entry**:
```rust
fn main() {
  let args = env::args();
  let first_arg = args.skip(1).next();          // argv[1] = init JSON
  let opts: CliInputCommand = parse_init_command(&first_arg)?;
  // First command is always StartLongRunningProcess
  match opts.payload {
    StartLongRunningProcess(p) => {
      let max_cache = p.maximum_frame_cache_size_in_bytes
                       .unwrap_or(get_ideal_maximum_frame_cache_size());
      let mut process = LongRunningProcess::new(p.concurrency, max_cache);
      process.start();  // ← stdin loop starts here
    }
  }
}
```

### `LongRunningProcess` (`long_running_process.rs`)

**Structure**:
```rust
struct LongRunningProcess {
  send_to_thread_handles: Vec<Sender<CliInputAndMaxCacheSize>>,    // per-worker command channel
  receive_video_stats_in_main_thread_handles: Vec<mpsc::Receiver<OpenVideoStats>>,
  receive_close_video_in_main_thread_handles: Vec<mpsc::Receiver<()>>,
  max_thread: usize,
}
```

→ **Multi-worker over mpsc**. Each worker thread has its own command queue + bidirectional response channels.

### `start()` — main loop

```rust
loop {
  let line = stdin().read_line();
  if line == "EOF" { /* send EOF to all workers then exit */ }
  // JSON parse → route to worker via THREAD_MAP → send on channel
}
```

→ **One JSON command per stdin line** — one line = one command.

### `THREAD_MAP` — route video → thread

`select_right_thread.rs` — global `THREAD_MAP` (Mutex) tracks which worker owns the decoder for each video source. **Frame extraction for the same video always hits the same thread** → decoder cache reuse, avoid repeated decode.

### Node ↔ Rust IPC protocol

**Node side (`compositor.ts`)**:
```ts
const child = spawn(rustBinary, [JSON.stringify({StartLongRunningProcess: {...}})]);
// write one command per line to stdin
child.stdin.write(JSON.stringify({nonce: "abc", payload: {ExtractFrame: {...}}}) + '\n');
// read one response line at a time from stdout
```

**Rust side**: one stdin line → JSON parse → pick worker via `THREAD_MAP` → write result to stdout in binary form

**Stdout binary format** (roughly):
```
remotion_buffer:<nonce>:<status>:<length>:<binary-data>
```
→ Same pattern as Phase 4 Lambda streaming (`make-streamer.ts` in `@remotion/streaming`).

### Command types (from `payloads.rs`)

- `ExtractFrameCommand` — extract frames for `<OffthreadVideo>` (most common)
- `GetVideoMetadata` — duration, dimensions, codec
- `GetSilences` — silence detection (auto-trim)
- `ExtractAudio` — extract audio tracks
- `OpenVideoStats` — debugging, memory tracking
- `DeleteFramesFromCache` — eviction under cache pressure
- `FreeUpMemory` — called when `is_about_to_run_out_of_memory`
- `Eof` — shutdown signal

### Phase 1 ↔ Phase 2 ↔ Rust in one picture

```
User code (React)
  └─ <OffthreadVideo src={...}>
        └─ Phase 1 Day 4: registerRenderAsset({type:'video', src, ...})

Phase 2 Day 3 — one frame render starts
  ├─ Pool.acquire() → Page
  ├─ page.evaluate(setFrame)
  ├─ React paints its subtree (HTML)
  └─ waitForReady → captureScreenshot → frame_00042.png

Phase 2 Day 5 — Rust composites video at the same time
  ├─ Node sends ExtractFrameCommand on stdin
  ├─ Rust THREAD_MAP routes to worker
  ├─ Decoder cache pulls that frame
  └─ stdout binary returns PNG frame
  
Phase 2 Day 4 — encode once all frames exist
  └─ ffmpeg -i 'frame_%08d.png' -c:v libx264 ... output.mp4
```

→ **Full Remotion render pipeline** — end of Phase 2.

## Phase 2 mini project — render-internals lab

Location: `core-render-lambda/scripts/render-internals-lab.ts`  
Run: `bun run scripts/render-internals-lab.ts`

### Five-step flow (maps to Phase 2 reading)

| Step | API | Time | Phase 2 Day |
|---|---|---|---|
| 1. Bundle | `bundle({entryPoint, onProgress})` | 1560ms | Day 1 |
| 2. Open Browser | `openBrowser('chrome')` | 79ms | Day 3 |
| 3. List | `getCompositions(bundleLocation, {puppeteerInstance})` | 324ms | Day 2 |
| 4. Resolve | `selectComposition({serveUrl, id, puppeteerInstance})` | 86ms | Day 2 (`calculateMetadata`) |
| 5. Render | `renderMedia({composition, codec, puppeteerInstance, ...})` | 1.8–3.5s × 3 | Day 4 |

### Verification — reuse the same browser instance

```ts
const browser = await openBrowser("chrome");      // once
for (const codec of codecs) {
  await renderMedia({puppeteerInstance: browser, codec, ...});
}
```

→ Lambda/SaaS pattern — pay Chrome cold-start once.

### Codec comparison (MathUtils, 120 frames)

| Codec | File size | Observed encode time | Compression |
|---|---|---|---|
| H.264 (mp4) | 317 KB | ~1.9s | Balanced (default recommended) |
| VP8 (webm) | **160 KB** | ~4.2s | Smallest, slowest |
| ProRes (mov) | **12 MB** | ~2.2s | Near uncompressed (editorial) |

**Takeaways**:
- VP8: great compression but slow encode → good when you encode once and serve many downloads
- H.264: balanced, best compatibility across browsers/devices
- ProRes: editorial/master — disk-heavy, visually lossless, NLE-friendly (Premiere/FCP)

### `onProgress` callback behavior

```ts
onProgress: ({progress}) => { /* 0.0 ~ 1.0 */ }
```
→ Receives frame render progress 0–1; logged every 10% in the console — actually stepped at 0.1 intervals.

### Notable details

1. **`selectComposition` faster than `getCompositions`** (86ms vs 324ms): `selectComposition` resolves one composition; `getCompositions` runs `calculateMetadata` for all seven (including DynamicMeta’s ~200ms fetch + TimelineVisualizer fetch).
2. **`browser.close({silent: false})`** — option object required; omitting it causes a destructuring error.
3. **`bundleLocation` is a temp directory** (`/var/folders/.../remotion-webpack-bundle-XXX`). Set `outDir` to persist.

---

## Phase 2 wrap-up

### Core files studied (8 + 2 Rust)

```
Bundler (2):       bundle.ts (~140 lines), index-html.ts (~160 lines)
Renderer entry (2): render-media.ts (~1015 lines, excerpts), render-frames.ts (~498 lines, excerpts)
Pool/Browser (3):   pool.ts (~33 lines), seek-to-frame.ts (~100 lines), screenshot-task.ts (~107 lines)
FFmpeg (2):         call-ffmpeg.ts (~90 lines), ffmpeg-args.ts (~120 lines)
Rust compositor (2):  main.rs (~84 lines), long_running_process.rs (~100 lines)
```

### Mini-project outputs

```
out/lab-mathutils-h264.mp4    317 KB
out/lab-mathutils-vp8.webm    160 KB
out/lab-mathutils-prores.mov  12 MB
```

### Six facts that stuck

1. **Bundler entry is `@remotion/studio/renderEntry`** — user code via `userDefinedComponent`. Trick to fold Studio UI + user compositions into one React tree.
2. **Pool = ~33 lines, single-thread JS** — race-free, FIFO. Chrome **page** pool (tabs, not OS threads).
3. **`waitForReady` timeout is `delayRender` + 3s** — `delayRender` fires first so errors are clearer and cancelled errors propagate.
4. **`screenshotTask` `fromSurface`** — auto surface mode above 8192px; `DISABLE_FROM_SURFACE` for Lambda framedrops.
5. **FFmpeg via `child_process.spawn`** — simple shell-out; brains live in `generateFfmpegArgs` hwaccel/codec/quality mapping.
6. **Rust compositor = mpsc multi-worker, one JSON line per stdin command** — `THREAD_MAP` routes per-video to share decoder caches.

### Phase 2 retrospective

**Most elegant**: `wrapWithErrorHandling`. Every public API (`renderMedia`, `renderFrames`, `getCompositions`) wraps raw internals → errors auto-link to docs.

**Most confusing**: bundler entry is `renderEntry.mjs`, not the user’s `src/index.ts`. First mental model assumed user entry — Remotion wraps and dynamic-imports user components instead.

**Biggest trap**: FFmpeg flags like `-video_track_timescale 90000` forced for cross-environment consistency. Comment: “Apply a fixed a timescale across all environments” — micro-details prevent encoding quirks.

**Most practical**: `puppeteerInstance` reuse — in Lambda/SaaS, render N videos per handler with a single `openBrowser`.

**Prep for Phase 3**:
- Player RAF playback loop + audio anchor pattern
- Studio SSE dev server — how Remotion handles hot reload internally
- `puppeteerInstance` reuse lays groundwork for Lambda (Phase 4)

## Next phase retrospective

→ Phase 2 retrospective is consolidated in the section above. Separate retrospective slot merged there.
