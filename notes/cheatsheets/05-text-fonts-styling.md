# Cheatsheet — Text, fonts & styling

Packages: `@remotion/google-fonts`, `@remotion/fonts`, `@remotion/layout-utils`, `@remotion/rounded-text-box`, `@remotion/tailwind` (v3/v4), `@remotion/enable-scss`, `@remotion/animation-utils`

## One-liner

Load 1,400+ Google families with automatic dedupe + `delayRender`, measure/fit copy with `layout-utils`, flip Tailwind/SCSS on via one webpack hook, and compose transform strings with `animation-utils`.

---

## A. Google Fonts (`@remotion/google-fonts`)

### Import styles

```ts
// Per-font subpath (best tree-shaking)
import {loadFont} from '@remotion/google-fonts/Roboto';

// Dynamic discovery
import {getAvailableFonts} from '@remotion/google-fonts';
const all = getAvailableFonts();
const roboto = await all.find(f => f.fontFamily === 'Roboto').load();
roboto.loadFont('normal', {weights: ['400']});
```

### Typical usage

```tsx
import {loadFont} from '@remotion/google-fonts/Roboto';

const {fontFamily, waitUntilDone} = loadFont('normal', {
  weights: ['400', '700'],
  subsets: ['latin', 'latin-ext'],
});

export const MyTitle = () => (
  <h1 style={{fontFamily, fontSize: 48}}>Hello</h1>
);

await waitUntilDone(); // optional hard gate before measuring
```

### Internals

- `loadFont` calls `delayRender`, registers `FontFace`, dedupes identical requests, retries twice, 60 s per variant timeout, then `continueRender`.

### Gotchas

1. **`measureText` must follow `await waitUntilDone()`** or you measure fallback metrics.
2. Loading 20+ variants warns—pass `ignoreTooManyRequestsWarning: true` to silence.
3. Trim subsets (`['latin']`, add `'korean'` when needed) to shrink downloads.

### Source
- `packages/google-fonts/src/base.ts`
- `packages/google-fonts/src/index.ts`

---

## B. Local fonts (`@remotion/fonts`)

Host your own `woff2`/`ttf`/`otf`.

```tsx
import {loadFont} from '@remotion/fonts';
import myFont from './MyFont.woff2';

await loadFont({family: 'MyFont', url: myFont, weight: '700'});

<div style={{fontFamily: 'MyFont'}}>...</div>
```

Works with `staticFile('fonts/My.woff2')` too.

---

## C. `@remotion/layout-utils`

```ts
measureText({text, fontFamily, fontSize, fontWeight?, letterSpacing?, validateFontIsLoaded?}):
  {width: number, height: number}

fitText({text, withinWidth, fontFamily, fontWeight?}):
  {fontSize: number}

fillTextBox({maxBoxWidth, maxLines})

fitTextOnNLines({text, width, fontFamily, maxLines})
```

### `fitText` — squeeze to width

Measures at 100 px baseline then scales—fast single probe.

### `fillTextBox` — greedy word wrapping

```tsx
const box = fillTextBox({maxBoxWidth: 500, maxLines: 3});
const lines: string[][] = [[]];
words.forEach(w => {
  const {exceedsBox, newLine} = box.add({text: w, fontFamily, fontSize});
  if (exceedsBox) return;
  if (newLine) lines.push([]);
  lines[lines.length - 1].push(w);
});
```

### `fitTextOnNLines` — binary search sizing

Gotchas:

1. Browser-only (needs hidden spans).
2. `validateFontIsLoaded: true` throws if glyphs still match fallback widths.
3. Measurement cache busts per style tuple—reuse carefully.
4. Always finish Google Font loads before trusting numbers.

---

## D. `@remotion/rounded-text-box`

Build SVG contours for padded, rounded captions (multi-line widths differ per row).

```tsx
import {createRoundedTextBox} from '@remotion/rounded-text-box';

const {path} = createRoundedTextBox({
  text: 'Hello\nWorld',
  fontFamily: 'Roboto',
  fontSize: 48,
  borderRadius: 12,
  paddingX: 16,
  paddingY: 8,
});

<svg><path d={path} fill="black" /></svg>
```

Handy for YouTube/Story caption chrome.

---

## E. Tailwind / SCSS

### Tailwind v3

```ts
import {Config} from '@remotion/cli/config';
import {enableTailwind} from '@remotion/tailwind';

Config.overrideWebpackConfig(enableTailwind);
```

Replaces `.css` rules with `style → css → postcss` stack (preset-env + Tailwind + autoprefixer).

### Tailwind v4

```ts
import {enableTailwind} from '@remotion/tailwind-v4';
Config.overrideWebpackConfig(enableTailwind);
```

Uses Oxide engine—no separate PostCSS file.

### SCSS

```ts
import {enableScss} from '@remotion/enable-scss';
Config.overrideWebpackConfig(enableScss);
```

Gotchas:

1. `enableTailwind` swaps global CSS rules—watch for conflicts.
2. Point `tailwind.config.{js,ts} content` globs at Remotion compositions.
3. Works with Remotion webpack/rspack bundlers only.

Source: `packages/tailwind/src/enable.ts`, `packages/tailwind-v4/src/enable.ts`

---

## F. `@remotion/animation-utils`

### `makeTransform`

```tsx
import {makeTransform, translateX, rotateZ, scale} from '@remotion/animation-utils';

const transform = makeTransform([
  translateX(interpolate(frame, [0, 30], [0, 100])),
  rotateZ(interpolate(frame, [0, 30], [0, 360])),
  scale(interpolate(frame, [0, 30], [0.5, 1.5])),
]);
```

Helper exports span translate/rotate/scale/matrix/skew families.

### `interpolateStyles`

```tsx
const style = interpolateStyles({
  from: {opacity: 0, color: '#ff0000', transform: 'translateX(0)'},
  to: {opacity: 1, color: '#0000ff', transform: 'translateX(100px)'},
  progress: frame / totalFrames,
});
```

### Gotchas

1. Transform multiplication order matters (`translate then rotate` ≠ reverse).
2. Can't interpolate mismatched CSS units (`px` vs `%`) unless zeros imply unitless anchors.
3. Color syntax must align (`#fff` vs `rgb()` won't blend).
4. Function names inside transforms must match (`matrix` ≠ `matrix3d` tween).

Sources: `make-transform/index.ts`, `interpolate-styles/index.tsx`.

---

## Common recipes

### 1. Google Font + adaptive headline

```tsx
import {loadFont} from '@remotion/google-fonts/Inter';
import {fitText} from '@remotion/layout-utils';

const {fontFamily, waitUntilDone} = loadFont('normal', {weights: ['700']});

export const Title = ({text}: {text: string}) => {
  const {fontSize} = fitText({text, withinWidth: 1700, fontFamily});
  return (
    <AbsoluteFill style={{justifyContent: 'center', alignItems: 'center'}}>
      <h1 style={{fontFamily, fontSize, fontWeight: 700}}>{text}</h1>
    </AbsoluteFill>
  );
};
```

### 2. Tailwind card entrance

```tsx
const transform = makeTransform([
  translateY(interpolate(frame, [0, 20], [50, 0], {extrapolateRight: 'clamp'})),
  scale(interpolate(frame, [0, 20], [0.9, 1], {extrapolateRight: 'clamp'})),
]);

return (
  <div className="bg-gradient-to-br from-blue-500 to-purple-600 rounded-xl p-8" style={{transform}}>
    Card content
  </div>
);
```

### 3. Multi-line caption plaque

See `createRoundedTextBox` example above plus `<text>` overlay for glyphs.

---

## Mini experiments

- Load five fonts, await `waitUntilDone`, stagger entries
- `fitText` for wildly different name lengths inside one template
- Compare `makeTransform`, raw strings, `interpolateStyles`
- Tailwind v3 vs v4 build times for identical JSX

## Read more

- Google Fonts + layout-utils docs (`best-practices.mdx`)
- Animation utils (3 docs)
- `/docs/tailwind.mdx`
- Official skills: `google-fonts.md`, `local-fonts.md`, `measuring-text.md`, `measuring-dom-nodes.md`, `tailwind.md` (short—this sheet expands it), `text-animations.md` + sample assets
