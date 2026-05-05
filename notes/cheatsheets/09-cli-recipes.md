# Cheatsheet — CLI detail + recipes

High-signal CLI commands plus patterns lifted from `docs/miscellaneous/snippets/`.

## CLI cheat sheet

```bash
# === Core ===
npx remotion studio                          # Studio (default :3000)
npx remotion render <comp-id> [out.mp4]      # Video render
npx remotion still <comp-id> [out.png]       # Still PNG
npx remotion compositions                    # List roots
npx remotion bundle                          # Static bundle only

# === Utilities ===
npx remotion ffmpeg -i in.mp4 out.mp3        # Bundled FFmpeg binary
npx remotion ffprobe input.mp4               # Probe metadata
npx remotion benchmark <comp-id>             # Perf sweep (vary concurrency)
npx remotion versions                        # Ensure matching @remotion/* versions
npx remotion upgrade                         # Bump every @remotion package
npx remotion upgrade 4.0.457                 # Pin a release
npx remotion add @remotion/lottie            # Install + wire Remotion imports
npx remotion gpu                             # GPU / HW acceleration probes
npx remotion browser ensure                  # Prefetch Chrome headless (~93 MB)
npx remotion help                            # Command list
```

## Common flags

```bash
npx remotion render MyComp out.mp4 \
  --codec=h264                # h264 | h265 | vp8 | vp9 | prores | gif | audio codecs…
  --concurrency=8             # Puppeteer tabs (defaults to CPU cores)
  --jpeg-quality=80           # JPEG still quality (lighter than PNG)
  --image-format=jpeg         # png | jpeg | webp
  --frames=0-300              # Partial frame span
  --every-nth-frame=2         # Downsampling for GIF-era frame rates
  --scale=0.5                 # Half-res smoke tests
  --crf=18                    # H.264/H.265 quality (lower better, default 18)
  --pixel-format=yuv420p      # yuva420p for alpha WebM outputs
  --props='{"name":"world"}'  # Inline JSON props
  --props=./props.json        # Or file-backed props
  --output-location=out.mp4   # Alias for positional arg #2
  --browser-executable=/path # Custom Chromium
  --gl=swiftshader            # swiftshader | egl | swangle | angle | vulkan
  --hardware-acceleration=if-possible
  --log=verbose
```

## `still` snapshots

```bash
npx remotion still MyComp out.png \
  --frame=42
  --scale=0.25
  --image-format=jpeg
  --jpeg-quality=70
```

Sub-second—great for art-direction iteration on single frames.

## FFmpeg trimming via CLI wrapper

```bash
# Slice 5–10 s with reencode (avoid frozen-tail artifacts)
npx remotion ffmpeg -ss 00:00:05 -i input.mp4 -to 00:00:10 \
  -c:v libx264 -c:a aac output.mp4
```

Prefer in-composition trims (`trimBefore` / `trimAfter` on `<Video>`) when you want nondestructive timelines.

---

## Recipes (`docs/miscellaneous/snippets/`)

### 1. Combine compositions — concatenate scenes

```tsx
import {Series} from "remotion";

// Stitch exported components from multiple compositions
<Series>
  <Series.Sequence durationInFrames={300}><Intro /></Series.Sequence>
  <Series.Sequence durationInFrames={600}><Main /></Series.Sequence>
  <Series.Sequence durationInFrames={150}><Outro /></Series.Sequence>
</Series>
```

Register one `<Composition id="Full">` that wraps everything—`bunx remotion render Full` renders the whole reel.

### 2. Jump cuts — skip dead air

```tsx
import {OffthreadVideo, Series, staticFile} from "remotion";

// 0–5s then 10–15s (skip middle 5s)
<Series>
  <Series.Sequence durationInFrames={5*fps}>
    <OffthreadVideo src={staticFile("video.mp4")} trimBefore={0} trimAfter={5*fps} />
  </Series.Sequence>
  <Series.Sequence durationInFrames={5*fps}>
    <OffthreadVideo src={staticFile("video.mp4")} trimBefore={10*fps} trimAfter={15*fps} />
  </Series.Sequence>
</Series>
```

**Notes**
- Jumps `<0.45 s` may need lowering `acceptableTimeshiftInSeconds` (default skips micro seeks)
- Premount trailing clips for smooth Player previews; renders stay frame-perfect

### 3. Freeze segments — emphasize beats

```tsx
import {Freeze, Series} from "remotion";

<Series>
  <Series.Sequence durationInFrames={60}>
    <NormalAnimation />
  </Series.Sequence>
  <Series.Sequence durationInFrames={30}>
    <Freeze frame={59}>
      <NormalAnimation />
    </Freeze>
  </Series.Sequence>
  <Series.Sequence durationInFrames={60}>
    <NormalAnimation />
  </Series.Sequence>
</Series>
```

Phase 1 Freeze + Series pattern—great for presenter decks / ads.

### 4. Variable playback rate demo

```tsx
import {OffthreadVideo, useCurrentFrame, useVideoConfig} from "remotion";

const speeds: [number, number, number][] = [
  [0, 30, 1], [30, 60, 4], [60, 90, 2],
];

const frame = useCurrentFrame();
const seg = speeds.find(([s, e]) => frame >= s && frame < e)!;
const playbackRate = seg[2];

<OffthreadVideo src={staticFile("video.mp4")} playbackRate={playbackRate} />
```

For pixel-perfect ramps, bake time maps in `calculateMetadata` instead.

### 5. Editorial speed ramps via segment table

```tsx
const segments = [
  {fromVideo: 0,  toVideo: 10, output: 10},
  {fromVideo: 10, toVideo: 30, output: 5},
  {fromVideo: 30, toVideo: 35, output: 5},
];
```

Classic NLE-style “speed ramps” expressed as data.

### 6. Player inside iframes

```tsx
// Parent site
<iframe src="https://my-app.com/player?videoId=abc" width="640" height="360" />

// Player route (Vite/Next/etc.)
<Player component={MyComp} inputProps={{videoId: getURLParam('videoId')}} ... />
```

Variant of Phase 3 embeds—mind CORS on asset hosts.

---

## Gotchas

1. Mixing `--frames` with `--every-nth-frame` can desync numbering—verify outputs.
2. `--gl=swiftshader` sacrifices speed for deterministic CI/Lambda GPUs.
3. First render downloads Chromium—warm CI caches via `browser ensure`.
4. `upgrade` rewires **all** `@remotion/*`; partial bumps cause mismatches (`versions` to audit).

## Read more

- Docs `/cli/` (~19 command pages)
- Docs `/miscellaneous/snippets/` (~7 curated recipes)
- Official skills `ffmpeg.md`, `silence-detection.md`
- `packages/cli/src/` dispatch implementation
