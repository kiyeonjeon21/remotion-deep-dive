# Cheatsheet — Shapes & Paths

`@remotion/shapes` (9 SVG primitives) + `@remotion/paths` (24 path utilities).

## One-liner

Use `<Circle>`, `<Rect>`, `<Star>`, … for markup-friendly shapes; use `getLength()` / `interpolatePath()` when you need raw `d=` strings.

---

## A. `@remotion/shapes` — 9 components + `make*` helpers

### Exports (`src/index.ts`)

| Component | `make*` helper | Typical use |
|---|---|---|
| `<Arrow>` | `makeArrow` | Arrows |
| `<Circle>` | `makeCircle` | Circle |
| `<Ellipse>` | `makeEllipse` | Ellipse |
| `<Heart>` | `makeHeart` | Hearts |
| `<Pie>` | `makePie` | Pie/donut charts |
| `<Polygon>` | `makePolygon` | N-gon |
| `<Rect>` | `makeRect` | Rounded rect |
| `<Star>` | `makeStar` | N-point star |
| `<Triangle>` | `makeTriangle` | Triangle |

### Component vs `make*`

```tsx
// 1. Component renders SVG JSX
import {Star} from "@remotion/shapes";
<Star points={5} innerRadius={50} outerRadius={120} fill="gold" />

// 2. make* returns `{path,width,height}`
import {makeStar} from "@remotion/shapes";
const {path, width, height} = makeStar({points: 5, innerRadius: 50, outerRadius: 120});
<svg viewBox={`0 0 ${width} ${height}`}>
  <path d={path} fill="gold" />
</svg>
```

`make*` shines when you need path strings for animation or custom canvases.

### Common patterns

**Countdown donut**
```tsx
const frame = useCurrentFrame();
const {fps} = useVideoConfig();
const progress = frame / (5 * fps);

<Pie radius={100} progress={progress} fill="#4fd1c5" />
```

**Rounded progress bar**
```tsx
<Rect width={400} height={20} cornerRadius={10} fill="#222" />
<Rect width={400 * progress} height={20} cornerRadius={10} fill="cyan" />
```

**Spinning star**
```tsx
const rot = interpolate(frame, [0, 60], [0, 360]);
<Star points={6} innerRadius={40} outerRadius={100} fill="orange"
  style={{transform: `rotate(${rot}deg)`}} />
```

---

## B. `@remotion/paths` — 24 path helpers (`src/index.ts`)

**Measurements**
- `getLength(d)`, `getBoundingBox(d)`, `getPointAtLength`, `getTangentAtLength`
- `getInstructionIndexAtLength`, `getSubpaths`

**Transforms**
- `parsePath`, `serializeInstructions`
- `normalizePath`, `reduceInstructions`

**Edits**
- `interpolatePath(d1, d2, progress)` — morph shapes
- `evolvePath(progress, d)` — write-on animation (0→1)
- `cutPath`, `resetPath`, `reversePath`
- `scalePath`, `translatePath`, `warpPath`
- `extendViewBox`

### `interpolatePath` highlight

```tsx
import {interpolatePath} from "@remotion/paths";

const circlePath = makeCircle({radius: 100}).path;
const starPath = makeStar({points: 5, innerRadius: 50, outerRadius: 100}).path;

const frame = useCurrentFrame();
const t = interpolate(frame, [0, 60], [0, 1]);
const morphed = interpolatePath(t, circlePath, starPath);

<svg><path d={morphed} fill="purple" /></svg>
```

Smooth transitions even when vertex counts differ (library normalizes).

### `evolvePath` — stroke reveal

```tsx
import {evolvePath} from "@remotion/paths";

const fullPath = "M 0 0 L 100 100 L 200 50 L 300 200";
const frame = useCurrentFrame();
const progress = frame / 60;

const {strokeDasharray, strokeDashoffset} = evolvePath(progress, fullPath);

<svg>
  <path d={fullPath} fill="none" stroke="cyan" strokeWidth={4}
    strokeDasharray={strokeDasharray}
    strokeDashoffset={strokeDashoffset} />
</svg>
```

Handwriting / underline sweeps.

### `getPointAtLength` locomotion

```tsx
const path = "M 0 100 Q 200 0 400 100";
const length = getLength(path);
const t = useCurrentFrame() / 60;
const {x, y} = getPointAtLength(path, length * t);
const tangent = getTangentAtLength(path, length * t);
const angle = Math.atan2(tangent.y, tangent.x) * (180 / Math.PI);
```

Ride a curve while orienting to its tangent—cars on splines.

---

## Gotchas

1. **Shape components don’t magically wrap `<svg>`** — embed them under your SVG root unless the component exposes that prop explicitly.
2. **Path helpers expect `d` strings** — convert with `parsePath` when needed.
3. **Wildly different shapes** confuse `interpolatePath`; similar topology works best.
4. **`evolvePath` emits dash props** — for filled morphing use `interpolatePath`.

## Mini drills

- Donut countdown with `<Pie>`
- Circle → heart morph
- Underline via `evolvePath`
- Object following Bézier via `getPointAtLength`

## Read more

- Docs `/shapes/` (~19 pages)
- Docs `/paths/` (~21 pages)
- `packages/shapes/src/components/`, `utils/`
- `packages/paths/src/interpolate-path/`
