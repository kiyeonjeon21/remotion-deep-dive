# Phase 3 — Player + Studio customization

Duration: 1.5 weeks  
One-line summary: **The Player registers a fake composition (`id: 'player-comp'`) to satisfy the core.** Studio pushes dev events over SSE.

## Study order

### Player

1. [ ] `packages/player/src/Player.tsx:117-497` — props validation, context layering
2. [ ] `packages/player/src/SharedPlayerContext.tsx:19-187` — **composition synthesis trick** (`id: 'player-comp'`)
3. [ ] `packages/player/src/use-playback.ts:13-231` — RAF loop + audio anchor
4. [ ] `packages/player/src/use-player.ts:25-80` — play/pause/seek API

### Studio frontend

5. [ ] `packages/studio/src/Studio.tsx`, `Editor.tsx` — context stack
6. [ ] `packages/studio/src/state/` slices (timeline, modals, sidebar, in-out, keybindings)

### Studio server

7. [ ] `packages/studio-server/src/preview-server/start-server.ts`
8. [ ] `packages/studio-server/src/preview-server/live-events.ts:37-96` — SSE
9. [ ] `packages/studio-server/src/preview-server/hot-middleware/` — HMR adapter
10. [ ] `packages/studio-server/src/preview-server/routes/` — REST endpoints

## Study docs

> Notation: `packages/docs/docs/foo.mdx` = local MDX. Web view: `https://www.remotion.dev/docs/foo`.

**Player (directory)** — `packages/docs/docs/player/` 18 mdx  
- [ ] The whole directory. Highlights: `installation.mdx`, `player.mdx`, `examples.mdx`, `scaling.mdx`, `autoplay.mdx`, `current-time.mdx`, `buffer-state.mdx`, `preloading.mdx`, `premounting.mdx`, `best-practices.mdx`, `drag-and-drop.mdx`, `custom-controls.mdx`, `media-keys.mdx`, `playback-issues.mdx`, `thumbnail.mdx`

**Studio (directory)** — `packages/docs/docs/studio/` 23 mdx  
- [ ] The whole directory. Highlights: `studio.mdx`, `shortcuts.mdx`, `quick-switcher.mdx`, `deploy-static.mdx`, `deploy-server.mdx`, `visual-control.mdx`
- [ ] Studio API pages live in the same directory: `get-static-files.mdx`, `watch-static-file.mdx`, `write-static-file.mdx`, `delete-static-file.mdx`, `restart-studio.mdx`, `play.mdx`, `pause.mdx`, `seek.mdx`, `toggle.mdx`

**“Building Apps” sidebar group** (not a directory — scattered single MDX files)  
- [ ] `packages/docs/docs/brownfield-installation.mdx`
- [ ] `packages/docs/docs/studio-app.mdx`
- [ ] `packages/docs/docs/player-into-remotion-project.mdx`
- [ ] `packages/docs/docs/building-a-timeline.mdx`
- [ ] `packages/docs/docs/font-picker.mdx`
- [ ] `packages/docs/docs/presigned-urls.mdx`
- [ ] `packages/docs/docs/video-uploads.mdx`
- [ ] `packages/docs/docs/multiple-fps.mdx`
- [ ] `packages/docs/docs/electron.mdx`, `angular.mdx`, `svelte.mdx`, `vue.mdx`, `react-native.mdx` (framework integrations)

## Key findings

### Player magic
```ts
// SharedPlayerContext.tsx:55-72 (approx.)
const composition = {
  id: 'player-comp',
  component: userComponent,
  ...userProps
};
// Register once with CompositionManagerContext → core thinks things are normal
```

### Playback loop
- Active tab: `requestAnimationFrame`
- Background: `setTimeout(1000/fps)`
- Pin frame position with Web Audio API `currentTime` via `setGlobalTimeAnchor()`

### Studio SSE
- Not WebSocket
- `text/event-stream` content-type
- `data: {...}\n\n` frames
- Multi-tab via `clientId` per client

## Mini project: `player-parser-capstone`

Next.js app:  
- [ ] Embed `<Player>`
- [ ] Custom controls (scrub bar, time, chapter markers)
- [ ] `playerRef.seekTo() / getCurrentFrame() / pause()`
- [ ] Media keys (space/arrows) handling
- [ ] Studio API: `getStaticFiles`, `writeStaticFile` for uploads → immediate Player update
- [ ] `BufferingContextReact` buffering overlay

## Self-check

**Q1.** How does the Player work without registering `<Composition>`?  
A. (fill in)

**Q2.** During Studio dev, file change → client push flow (one SSE payload example)?  
A. (fill in)

**Q3.** Where does the Player clamp `inFrame` / `outFrame`?  
A. (fill in)

## Confusing bits

(fill in)

## Phase 3 Day 1 — Player fake composition trick

### `PLAYER_COMP_ID = 'player-comp'` (SharedPlayerContext.tsx:17)

When the Player receives the user component — **without `<Composition>`, it builds one fake composition object and injects it into CompositionManager Context**:

```ts
// SharedPlayerContext.tsx:53-89
const compositionManagerContext: CompositionManagerContext = {
  compositions: [{
    id: PLAYER_COMP_ID,                  // fixed 'player-comp'
    component,                            // Player props.component
    durationInFrames, fps, width, height, // from Player props
    nonce: [[0, 777]],                   // arbitrary nonce (mimics Phase 1 Day 1 nonce.get())
    folderName: null,
    schema: null,
    calculateMetadata: null,              // Player takes props directly
    stack: null,
  }],
  folders: [],
  currentCompositionMetadata: {durationInFrames, fps, ..., props: inputProps},
  canvasContent: {type: 'composition', compositionId: 'player-comp'},
};
```

→ Bypasses **entirely** the Phase 1 Day 1 `<Composition>` useEffect `registerComposition()` path. The core believes “one composition already registered” and keeps working.

**Why**: Player runs standalone in the browser, with neither RemotionRoot nor Studio. `<Composition>` only works in Studio context, so **only Context is built and injected directly**.

### env (fourth environment — `isPlayer`)

```ts
env = {
  isPlayer: true,            // ← new branch in Phase 1 environment switching
  isRendering: false,
  isStudio: false,
  isClientSideRendering: false,
  isReadOnlyStudio: false,
};
```

→ This `env` is injected into Phase 1’s Internals.RemotionEnvironmentContext.Provider. So:  
- `<Audio>` → uses `AudioForPreview` (Day 5 shared-audio-tags trick enabled)  
- `<OffthreadVideo>` → `VideoForPreview` (Phase 1 Day 4 env branch)  
- `delayRender` timeouts not hit (`isRendering: false`)  
- Nested `<Composition>` inside `<Composition>` → `if (isPlayer) throw 'cannot use inside Player'` (Phase 1 Day 1 finding — that branch)

### Provider stack (12 layers)

```
RemotionEnvironmentContext (env: {isPlayer:true,...})
└─ LogLevelContext
  └─ CanUseRemotionHooksProvider  ← children pass hook gate
    └─ AbsoluteTimeContext
      └─ TimelineContext            ← Phase 1 Day 1 frame state
        └─ CompositionManager       ← inject fake single composition
          └─ PrefetchProvider
            └─ DurationsContextProvider
              └─ MediaVolumeContext
                └─ SetMediaVolumeContext
                  └─ BufferingProvider
                    └─ SharedAudioContextProvider     ← Web Audio API
                      └─ SharedAudioTagsContextProvider ← Day 5 trick
                        └─ {children}
```

→ Phase 1 Internals.* contexts are set up here. **Player = `<RemotionRoot>` + fake single composition mini-Studio**.

---

## Phase 3 Day 1 — RAF playback loop (use-playback.ts ~295 lines)

### `setGlobalTimeAnchor` — Audio context sync (lines 60-89)

**On every frame change, update the audio context anchor**:
```ts
useLayoutEffect(() => {
  setGlobalTimeAnchor({
    audioContext: sharedAudioContext.audioContext,
    audioSyncAnchor: sharedAudioContext.audioSyncAnchor,
    absoluteTimeInSeconds: frame / config.fps,         // ← React state frame
    globalPlaybackRate: timelineContext.playbackRate,
  });
  if (changed) sharedAudioContext.audioSyncAnchorEmitter.dispatch('changed');
}, [frame, ...]);
```

→ **Core of scrubbing**. User drags timeline → React frame state updates → audio context `currentTime` follows immediately. Web Audio and React stay in sync.

**Why `useLayoutEffect`**: runs before `useEffect` → audio anchor updates before paint.

### RAF loop (lines 91-272) — multi-branch scheduling

```ts
const queueNextFrame = () => {
  // 1. If audio context is resuming, wait
  if (sharedAudioContext.getIsResumingAudioContext()) {
    getIsResumingAudioContext.then(() => {/* re-set anchor then queue again */});
    return;
  }
  // 2. If buffering, suspend + wait to resume
  if (context.buffering.current && !muted) {
    sharedAudioContext.suspend();
    context.listenForResume(() => {/* queue again on resume */});
    return;
  }
  // 3. Tab in background → setTimeout (RAF does not run)
  if (isBackgroundedRef.current) {
    reqAnimFrameCall = {type:'timeout', id: setTimeout(callback, 1000/fps)};
    return;
  }
  // 4. Normal path — RAF
  reqAnimFrameCall = {type:'raf', id: requestAnimationFrame(callback)};
};
```

**`callback()` essentials (lines 130-177)**:
```ts
const time = performance.now() - startedTime;     // elapsed (ms)
const {nextFrame, framesToAdvance, hasEnded} = calculateNextFrame({
  time, currentFrame, playbackSpeed: playbackRate, fps,
  actualFirstFrame: inFrame ?? 0,
  actualLastFrame: outFrame ?? config.durationInFrames - 1,
  framesAdvanced, shouldLoop: loop,
});
framesAdvanced += framesToAdvance;
if (nextFrame !== currentFrame) setFrame((c) => ({...c, [config.id]: nextFrame}));
if (hasEnded) { stop(); pause(); emitter.dispatchEnded(); return; }
queueNextFrame();
```

→ **Wall-clock synced playback**. Elapsed time since `startedTime` → jump to the frame that should be at that instant. At 60Hz RAF, 30fps video advances ~1 frame per tick (or `framesToAdvance > 1`).

### `visibilitychange` handling (lines 236-247)

```ts
window.addEventListener('visibilitychange', onVisibilityChange);
const onVisibilityChange = () => {
  if (document.visibilityState === 'visible') return;
  // Tab background → RAF stops → call callback() immediately → switch to setTimeout mode
  cancelQueuedFrame();
  callback();
};
```

→ Chrome throttles RAF in background tabs (~1Hz), so switch to `setTimeout` to keep ~1000/fps spacing.

### Throttled emitter (lines 274-294)

```ts
useEffect(() => {
  const timeSinceLastUpdate = now - lastTimeUpdateTimestamp.current;
  if (timeSinceLastUpdate >= 250) {
    emitter.dispatchTimeUpdate({frame});  // every 250ms
    return;
  }
  setTimeout(() => emitter.dispatchTimeUpdate({frame}), 250 - timeSinceLastUpdate);
}, [emitter, frame]);

useEffect(() => {
  emitter.dispatchFrameUpdate({frame});   // every frame
}, [emitter, frame]);
```

→ **Two event types**:  
- `timeUpdate` — 250ms throttle (for UI labels, avoids 60fps thrashing)  
- `frameUpdate` — every frame (for custom handlers that need precision)

---

## Phase 3 Day 1 — `usePlayer` API (use-player.ts 100+ lines)

### Method list (lines 7-23)

```ts
{
  frameBack(frames),         // N frames back
  frameForward(frames),      // N frames forward
  isLastFrame, isFirstFrame, // booleans
  emitter,                   // event emitter
  playing,                   // boolean
  play(e?), pause(), pauseAndReturnToPlayStart(),
  seek(newFrame),
  getCurrentFrame(),
  isPlaying(), isBuffering(),
  hasPlayed,                 // has play() ever been called
  toggle(e?),
}
```

### `seek` implementation (lines 61-72)

```ts
seek = useCallback((newFrame) => {
  if (video?.id) setTimelinePosition((c) => ({...c, [video.id]: newFrame}));
  frameRef.current = newFrame;
  emitter.dispatchSeek(newFrame);    // notify external listeners
}, [...]);
```

→ **Directly updates `TimelineContext.frame[video.id]`**. Sets the Phase 1 Day 1 frame Record under the `player-comp` key. `emitter.dispatchSeek` notifies externals (e.g. audio reset).

### `play(e?)` — autoplay policy workaround (lines 74-100+)

```ts
play = useCallback((e?) => {
  if (imperativePlaying.current) return;     // dedupe
  setHasPlayed(true);
  if (isLastFrame) seek(0);                  // restart from start if at end
  audioContext?.resume();                     // activate Web Audio context
  // **autoplay workaround** (lines 91-93)
  if (audioTagsContext.numberOfAudioTags > 0 && e) {
    audioTagsContext.playAllAudios();         // play all empty audios from Day 5
  }
  // **preserve user click context** (lines 99+)
  audioAndVideoTags.current.forEach((a) => a.play('user click'));
}, [...]);
```

→ **`e?` is the key**. `SyntheticEvent | PointerEvent` present = direct user click = passes autoplay policy. On iOS Safari + mobile, empty audio elements are also played to prime permissions.

→ Client-side side of Phase 1 Day 5 shared-audio-tags: core creates empty audio tags; Player plays them all on user click.

## Phase 3 Day 2 — Studio.tsx + state/ slices

### Studio.tsx (~73 lines, very short — wrapper)

```ts
Studio
└─ FastRefreshProvider                              ← HMR adapter
   └─ StudioInner
      └─ CompositionManagerProvider initialCompositions={[]}
         (unlike Player: starts empty, user registers <Composition>)
         └─ RemotionRootContexts
            (reads audioEnabled, videoEnabled, logLevel from window.remotion_*)
            └─ StaticFilesProvider
               └─ ResolveCompositionConfigInStudio   ← calculateMetadata handling
                  └─ EditorContexts
                     └─ Editor Root={rootComponent}
```

→ **Studio = big brother to Player**. Differences:  
- Player: inject fake single composition directly  
- Studio: empty array → user RemotionRoot mounts → `<Composition>` useEffect → `registerComposition`

→ Same Phase 1 Day 1 `<Composition>` registration path. Studio is the “real” user.

### `window.remotion_*` globals (lines 31-35)

```ts
audioEnabled={window.remotion_audioEnabled}
videoEnabled={window.remotion_videoEnabled}
logLevel={window.remotion_logLevel ?? 'info'}
numberOfAudioTags={window.remotion_numberOfAudioTags}
audioLatencyHint={window.remotion_audioLatencyHint ?? 'playback'}
```

→ Values injected by Phase 2 Day 1 `index-html.ts` are consumed here. **One side of the bundler ↔ runtime interface**.

### state/ slices (Context-based, not Redux)

Confirmed slices — about 20:  
```
canvas-ref, checkerboard, editor-guides, editor-rulers, editor-zoom-gestures,
folders, highest-z-index, in-out, input-dragger-click-lock,
keybindings, loop, marks, modals, mute, playbackrate,
preview-size, render-frame, sidebar, timeline-ref, timeline-zoom,
```

→ Each: React Context + useState reasons not to use Redux:  
- Small, independent slice state  
- Context is React-native  
- React DevTools enough without Redux DevTools

---

## Phase 3 Day 2 — Studio Server SSE (live-events.ts ~160 lines)

### SSE headers (lines 48-54)

```ts
{
  'content-type': 'text/event-stream;charset=utf-8',
  connection: 'keep-alive',
  'cache-control': 'no-cache',
}
```

→ **SSE, not WebSocket**. One-way server → client. Bidirectional commands use separate REST.

**Why SSE**: one-way is enough (live reload, file change). Simple. Better proxy/CDN compatibility. Avoid WebSocket complexity.

### Message serialization (lines 26-28)

```ts
const serializeMessage = (message) => `data: ${JSON.stringify(message)}\n\n`;
```

→ **Standard SSE protocol**. `data: ` prefix + `\n\n` terminator.

### Connection flow

1. Client GETs e.g. `/api/live`
2. Server: `response.writeHead(200, sseHeaders)` + `response.write('\n')` (header flush)
3. **Issue `clientId`** (`Math.random()`)
4. **First message** broadcast:  
   ```ts
   response.write(serializeMessage({
     type: 'init',
     clientId,                                  // client learns its id
     undoFile, redoFile,                        // initial undo/redo
   }));
   ```
5. Push to `clients`, notify `newClientListeners`
6. `request.on('close')` on disconnect:  
   - per-client watcher unsubscribe (default-props, file-existence, sequence-props)  
   - remove from `clients`  
   - if last client, after 2.5s emit “To restart” (restart guidance)

### Broadcast vs unicast (lines 98-109)

```ts
sendEventToClient(event)        // broadcast to all clients
  clients.forEach(c => c.response.write(serializeMessage(event)))

sendEventToClientId(clientId, event)  // unicast to one client
  const client = clients.find(c => c.id === clientId)
  client?.response.write(serializeMessage(event))
```

→ Unicast when **only the originating client’s tabs need an update** (e.g. user A edits a prop — only user A’s other tabs).

### Usage examples (inferred)

| event | broadcast/unicast | trigger |
|---|---|---|
| `init` | unicast (self) | on connect |
| `file-change` | broadcast | watched file changed |
| `default-props-changed` | unicast | same client’s other tab |
| `render-queue-update` | broadcast | render queue changed |
| `undo`/`redo` | unicast | user action |

### `addNewClientListener` (lines 111-116)

```ts
addNewClientListener(cb) {
  newClientListeners.push(cb);
  return () => newClientListeners.filter(...);  // unsubscribe
}
```

→ **Runs whenever a new client connects**. E.g. lazy “set up initial file watchers”.

### setLiveEventsListener / waitForLiveEventsListener (lines 138-160)

```ts
let liveEventsListener: LiveEventsServer | null = null;
const waiters: Waiter[] = [];

waitForLiveEventsListener() → Promise<LiveEventsServer>
  // resolve immediately if already set, else enqueue in waiters

setLiveEventsListener(listener)
  // set global listener + wake all waiters
```

→ **Other modules** (file watcher, render queue, etc.) get notified once the SSE listener is ready — avoids startup-order races.

## Phase 3 mini project — Embedded Editor (Vite + Player)

Location: `projects/player-parser-capstone/` (Vite + React + TypeScript)  
Run: `bun run dev` → http://localhost:5173

### Core API usage

```tsx
import { Player, type PlayerRef } from "@remotion/player";

<Player
  ref={playerRef}                      // imperative API (toggle, seekTo, ...)
  component={MyComp}                    // user React component
  inputProps={{ chapters: CHAPTERS }}   // direct props when no calculateMetadata
  durationInFrames={240}                // passed as Composition props
  fps={30}
  compositionWidth={1280}
  compositionHeight={720}
  loop                                  // loop from start at end
  clickToPlay={false}                   // no canvas click-to-play (custom controls)
/>
```

### `PlayerRef` methods (1:1 with Day 1 use-player.ts)

```ts
playerRef.current?.toggle();             // play/pause
playerRef.current?.seekTo(frame);        // Phase 3 Day 1 seek + dispatchSeek
playerRef.current?.getCurrentFrame();    // read frameRef.current
```

### Event listeners (emitter from use-playback.ts)

```ts
player.addEventListener("frameupdate", (e) => setFrame(e.detail.frame));
// → Phase 3 Day 1 emitter.dispatchFrameUpdate({frame}) every frame

player.addEventListener("play", () => setIsPlaying(true));
player.addEventListener("pause", () => setIsPlaying(false));
```

### Media keys

```ts
useEffect(() => {
  const onKey = (e: KeyboardEvent) => {
    if (e.code === "Space") player.toggle();
    if (e.code === "ArrowLeft") player.seekTo(player.getCurrentFrame() - (e.shiftKey ? 30 : 1));
    if (e.code === "ArrowRight") player.seekTo(player.getCurrentFrame() + (e.shiftKey ? 30 : 1));
  };
  window.addEventListener("keydown", onKey);
  return () => window.removeEventListener("keydown", onKey);
}, []);
```

→ Space / arrows / Shift for 30-frame jumps. Ignore when INPUT/TEXTAREA focused (avoid edit conflicts).

### Custom controls

- **Progress bar**: `width: ${(frame/total)*100}%`; on click `seekTo(ratio * total)`
- **Chapter markers**: four chapters as white ticks on the bar
- **Play/Pause**: label follows `playing`
- **Chapter jump**: `seekTo(idx * 60)` (60 frames per chapter)

### Build output

```
dist/index-zgybtPIA.js  193 KB  (60 KB gzip)
```

→ Player + Remotion runtime + user component + custom controls → ~60 KB gzip. Fine for production embed.

### Missing piece — Studio API

Plan items like `getStaticFiles` / `writeStaticFile` only work **inside Studio** (Studio dev server + SSE). Not available in a Vite app. Options:  
- Roll your own backend (Express, Hono, …)  
- Host Remotion’s static site (`bundle()` output) separately from Vite

→ Phase 6 capstone revisits “embed Studio vs custom dev server”.

---

## Phase 3 wrap-up

### Core files studied (5)

```
SharedPlayerContext.tsx (~187 lines)  ← fake composition trick
use-playback.ts        (~295 lines)  ← RAF loop + audio anchor + visibility
use-player.ts          (100+ lines) ← seek/play/pause/toggle + autoplay workaround
Studio.tsx             (~73 lines)   ← Studio wrapper structure
live-events.ts         (~160 lines)  ← SSE router pattern
```

### Mini project output

```
projects/player-parser-capstone/
├── src/
│   ├── MyComp.tsx          ← Series 4 chapter composition
│   ├── EmbeddedEditor.tsx  ← Player + custom controls (~170 lines)
│   └── App.tsx
└── dist/                    ← production build 193KB / gzip 60KB
```

### Five takeaways

1. **Player = mini RemotionRoot + one fake composition** — inject CompositionManager Context with `id: 'player-comp'`. No `<Composition>` component.
2. **Fourth environment `isPlayer: true`** — new case in Phase 1 env branching. `<OffthreadVideo>`, `<Audio>`, `delayRender` all diverge here.
3. **Playback = RAF loop + audio anchor sync** — `setGlobalTimeAnchor` updates audio context `currentTime` on frame change. Background tab → `setTimeout`; buffering/audio resume → wait.
4. **Autoplay workaround = play all empty audio on user click** — client side of Day 5 shared-audio-tags. iOS Safari + mobile compatibility.
5. **Studio dev server = one-way SSE broadcast/unicast** — why not WebSocket (simplicity + proxy friendliness). Standard `data: ${JSON}\n\n`.

### Phase 3 retrospective

**Most elegant**: Player’s fake composition. Bypasses `<Composition>` useEffect registration yet the core still works naturally — possible because Context abstracts well.

**Most confusing**: `setGlobalTimeAnchor` `useLayoutEffect` vs `useEffect`. LayoutEffect keeps the audio anchor updated before paint → audio jumps with the frame immediately on scrub; `useEffect` would lag one frame.

**Biggest pitfall**: autoplay policy. `player.play(e?)` — `e?` preserves user-gesture context. Programmatic call (no `e`) + audio = iOS Safari may block. Always pass the event from UI buttons.

**Heading into Phase 4**:  
- Phase 4 Lambda reuses Phase 2 `puppeteerInstance` patterns in a distributed setting  
- Studio SSE broadcast is a cousin of Lambda streaming (both `data: ...\n\n`-style streams)  
- Player custom-controls pattern seeds Phase 6 capstone SaaS frontend

## Next phase retrospective

→ Fold into Phase 3 wrap-up.
