# Cheatsheet — Audio (full stack)

Scope: core `<Audio>`, `@remotion/sfx`, `@remotion/preload`, `@remotion/media-utils`

## One-liner

`<Audio>` layers HTML5 playback with Remotion-aware timing, trims, ducking-ready function volumes. Visualizers live in `media-utils`, CDN SFX URLs ship with `sfx`, and `preload` warms caches for `<Player>`.

---

## A. Core `<Audio>`

### Key props

```tsx
<Audio
  src={staticFile('bgm.mp3')}
  volume={0.7}
  playbackRate={1.5}
  trimBefore={2 * fps}
  trimAfter={4 * fps}
  muted={false}
  toneFrequency={1.2}
  useWebAudioApi
  crossOrigin="anonymous"
  name="bgm-track"
/>
```

Function gain example:

```tsx
<Audio
  src={staticFile('outro.mp3')}
  volume={(f) => interpolate(f, [0, fps], [0, 1], {extrapolateLeft: 'clamp'})}
/>
```

`frame` inside callbacks is **local to the subtree** (`Sequence` restarts counters).

### Operation order (v4.0.141+)

```
1. trimBefore / trimAfter
2. surrounding <Sequence from={…}>
3. playbackRate (time-stretches pitch-intact playback)
```

### Gotchas

1. **`playbackRate` ≠ pitch shift** — use `toneFrequency` for render-only pitch bends (ignored in browsers today).
2. **iOS caps `volume` ≤ 1** unless WebAudio path + proper CORS—even then Safari `playbackRate` combos can glitch.
3. **Function volumes read local frames** tied to enclosing `Sequence`.
4. **`muted` accepts functions** (`(f) => f > 60 && f < 120`).
5. Embedded `<Video>` audio routes automatically—no duplicate `<Audio>` unless you intentionally split stems.

### Source pointers
- `packages/core/src/audio/html5-audio.tsx`
- `packages/core/src/audio/AudioForRendering.tsx:79-114`
- `packages/core/src/audio/props.ts:4-57`
- `packages/core/src/volume-prop.ts`

---

## B. `@remotion/sfx` — licensed CDN hits

Exports are URL constants:

```ts
import {whip, whoosh, mouseClick, ding, vineBoom, pageTurn,
        shutterModern, shutterOld, uiSwitch, bruh, windowsXpError} from '@remotion/sfx';

<Audio src={whoosh} volume={0.5} />
```

- Licenses: CC0 / MIT attribution optional
- Format: WAV (universal playback)
- Mastered ~−3 dBFS headroom—drop straight into mixes

Use for UI flourishes, comedy stingers, transitional whooshes.

---

## C. `@remotion/preload` — warm Player timelines

```ts
preloadAudio(src: string): () => void
preloadVideo(src: string): () => void
preloadImage(src: string): () => void
preloadFont(url: string): () => void
resolveRedirect(url: string): Promise<string>
```

```tsx
useEffect(() => {
  const teardown = preloadAudio(src);
  return teardown;
}, [src]);
```

- Firefox prefers `<link rel="preload">`; others emulate via hidden `<audio preload="auto">`
- Rendering ignores this (assets already cached on disk)—focus on Preview/Studio.

**Gotcha**: `resolveRedirect` needs permissive CORS; wrap failures.

---

## D. `@remotion/media-utils` — analysis hooks

```ts
useAudioData(src, opts?): AudioData | null
getAudioData(src, opts?): Promise<AudioData>

visualizeAudio({audioData, frame, fps, numberOfSamples, smoothing?}): number[]
visualizeAudioWaveform({audioData, height, ...}): string
useWindowedAudioData(...)
getAudioDurationInSeconds(src): Promise<number>
```

`AudioData` carries decoded PCM shards + metadata.

Visualizer sketch:

```tsx
const audioData = useAudioData(staticFile('song.mp3'));
if (!audioData) return null;

const bars = visualizeAudio({
  audioData, frame, fps,
  numberOfSamples: 32,
  smoothing: true,
});

return (
  <div style={{display: 'flex', alignItems: 'flex-end', gap: 4, height}}>
    <Audio src={staticFile('song.mp3')} />
    {bars.map((mag, i) => (
      <div key={i} style={{width: width/32, height: mag * height, background: 'cyan'}} />
    ))}
  </div>
);
```

Gotchas:

1. `useAudioData` hits `delayRender`—first paint is `null`.
2. Browser-only (throws under Node SSR).
3. External audio needs permissive CORS.
4. Full-file decode ⇒ large WAVs ⇒ switch to windowed helpers.
5. `frame` is local subtree time.
6. Default analysis sampleRate 48000 Hz tunable via `options.sampleRate`.

### Source anchors
- `packages/media-utils/src/use-audio-data.ts:20-60`
- `packages/media-utils/src/get-audio-data.ts:15-50`
- `packages/media-utils/src/visualize-audio.ts:30-50`
- `packages/media-utils/src/types.ts:1-8`

---

## Common recipes

### 1. BGM + VO + sting

```tsx
<>
  <Audio src={staticFile('bgm.mp3')} volume={0.3} />
  <Audio src={staticFile('voice.mp3')} volume={1.0} />
  <Sequence from={45} durationInFrames={15}>
    <Audio src={whoosh} volume={0.6} />
  </Sequence>
</>
```

### 2. Fade envelope

```tsx
<Audio
  src={src}
  volume={(f) => {
    const fadeIn = interpolate(f, [0, fps], [0, 1], {extrapolateRight: 'clamp'});
    const fadeOut = interpolate(f, [duration - fps, duration], [1, 0], {extrapolateLeft: 'clamp'});
    return Math.min(fadeIn, fadeOut);
  }}
/>
```

### 3. Beat-synced pulses

```tsx
const audioData = useAudioData(staticFile('beat.mp3'));
if (!audioData) return null;
const [low] = visualizeAudio({audioData, frame, fps, numberOfSamples: 4});
return <div style={{transform: `scale(${1 + low * 0.5})`}}>{children}</div>;
```

## Mini experiments

- Compare `playbackRate=2` vs `toneFrequency=2` preview/render deltas
- Build audiogram overlays (waveform + captions alignment)
- Bass-only TikTok flashes via 4-bin `visualizeAudio`
- Sidechain-esque ducking tying BGN gain to narration RMS

## Read more

- Docs `/audio/` (~12 pages)—especially `order-of-operations`, `sfx`, `visualization`
- Docs `/preload/`
- Official skills (`audio.md`, `audio-visualization.md`, bundled bar chart asset, `sfx.md`, `voiceover.md`, `silence-detection.md`)
