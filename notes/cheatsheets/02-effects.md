# Cheatsheet — Visual Effects

Packages: `@remotion/motion-blur`, `@remotion/noise`, `@remotion/light-leaks`, `@remotion/starburst`

## One-liner

Small single-purpose helpers—motion blur (trail/camera shutter), procedural noise, light leaks, retro starburst. Most are thin `<Sequence>` wrappers you can slot anywhere.

---

## A. `@remotion/motion-blur`

### Two components

| | `<CameraMotionBlur>` | `<Trail>` |
|---|---|---|
| How | Blend neighboring frames across shutter angle | Clone child `N` times with temporal offset |
| Look | Camera-like natural blur | Ghost / streak |
| Cost | Multiply render by `samples` | Multiply DOM copies by `layers` |
| Good for | Fast titles / pans | Balls / particles / trails |

```tsx
<CameraMotionBlur shutterAngle={180} samples={10}>
  <FastBox />
</CameraMotionBlur>

<Trail layers={50} lagInFrames={0.1} trailOpacity={1}>
  <BouncingBall />
</Trail>
```

### Gotchas (the confusing part)

- **`useCurrentFrame()` in a parent above motion-blur often kills the effect**—internals read frame differently. Move `useCurrentFrame()` inside the blurred child subtree.
- **Children must use absolute stacking** inside `<AbsoluteFill>` so layered copies overlap.
- Keep `samples` around 5–10; beyond that cost explodes plus color artifacts.

### Source picks
- `packages/motion-blur/src/CameraMotionBlur.tsx:34-113`
- `packages/motion-blur/src/Trail.tsx:15-86`
- docs `/motion-blur/common-mistake.mdx` — repeats the pitfalls above

---

## B. `@remotion/noise`

### API

```ts
noise2D(seed, x, y)         // [-1, 1]
noise3D(seed, x, y, z)
noise4D(seed, x, y, z, w)
```

Simplex noise: same `(seed, coords)` → same value; neighbors interpolate smoothly.

### Common pattern

```tsx
const frame = useCurrentFrame();
const wobble = noise4D('camera', frame * 0.01, 0, 0, 0);
// Handheld feel: ±1 → ±10px translate
const tx = interpolate(wobble, [-1, 1], [-10, 10]);
```

### Gotchas

- **Coordinate scaling matters.** `frame * 1` flattens the field—almost no variation. Prefer `frame * 0.01`.
- **Output always [-1, 1]**—map via `interpolate` to pixels/degrees/etc.
- **Only ~10 seed caches**—spawning endless unique seeds hurts like a leak.

### Where it shines
- Handheld camera / paper shake
- Procedural textures / backgrounds
- Natural randomness versus raw `Math.random()` flicker per frame

### Source
- `packages/noise/src/index.ts:13-95`

---

## C. `@remotion/light-leaks`

### One-liner

WebGL light leak overlay: first half reveals, second retracts—automatic in/out choreography.

```tsx
<TransitionSeries.Overlay durationInFrames={20}>
  <LightLeak seed={3} hueShift={30} />
</TransitionSeries.Overlay>
```

Or standalone in `<Sequence>`:
```tsx
<Sequence from={120} durationInFrames={30}>
  <LightLeak seed={7} />
</Sequence>
```

### Props
- `seed` — different silhouette per seed
- `hueShift` (deg) — rotate palette
- Accepts `<Sequence>` props (`name`, `style`, …)

### Gotchas
- **Needs WebGL**—not `<Img>` pixels.
- **No children**—leaf overlay only.
- Odd durations asymmetrize reveal/retract.

### Source
- `packages/light-leaks/src/LightLeak.tsx:25-328` — skim shaders for GLSL practice

---

## D. `@remotion/starburst`

### One-liner

WebGL retro sunburst rays; tweak angle/colors/origin props for animated spins.

```tsx
<Starburst
  durationInFrames={60}
  rays={16}
  colors={['#ffdd00', '#ff8800', '#ff4400']}
  rotation={frame * 0.5}
  smoothness={0.2}
  vignette={0.8}
  originOffsetX={0}
  originOffsetY={0}
/>
```

### Gotchas
- Need ≥2 entries in `colors` or RangeError
- `rays` must stay 2–100
- `vignette = 1` is **opaque attenuation-off** edge; lower is more faded—typical band 0.5–1.0
- `originOffset*` are normalized −1…1 coords

### Use cases
- Retro title openers / 1970s frames
- Lens flare vibes

### Source
- `packages/starburst/src/Starburst.tsx:49-281`

---

## Mini experiments

- Same motion: none vs `Trail` vs `CameraMotionBlur`
- Combine `noise4D` handheld shake + `<CameraMotionBlur>`
- Light leak overlay every TransitionSeries cut
- Spin + recolor Starburst frame-by-frame

## Files worth skimming

| File | Inspect |
|---|---|
| `packages/motion-blur/src/CameraMotionBlur.tsx:34-113` | Shutter → sample timetable |
| `packages/motion-blur/src/Trail.tsx:15-86` | Layer clones + opacity falloff |
| `packages/noise/src/index.ts:13-95` | Simplex + seed cache |
| `packages/light-leaks/src/LightLeak.tsx` | GLSL fragment |
| `packages/starburst/src/Starburst.tsx:49-281` | Ray uniforms |

## Official Agent Skill

Only `~/dev/oss/remotion/packages/skills/skills/remotion/rules/light-leaks.md` exists for these effects; motion-blur, noise, and starburst are not separate rule files. This sheet fills that gap.
