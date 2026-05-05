# Cheatsheet — Lottie (`@remotion/lottie`)

Embed After Effects JSON (via bodymovin) inside Remotion.

## One-liner

`<Lottie animationData={json} />`. Prepare JSON via fetch/import ahead of time and pair with `delayRender` unless you statically bundle it.

## Key exports (`src/index.ts`)

| Name | Role |
|---|---|
| `Lottie` | Main component consuming `animationData` |
| `LottieAnimationData` | JSON typing |
| `LottieProps` | Component props typing |
| `getLottieMetadata` | Dimensions / frame count / fps from JSON |

## Basic pattern (fetch loading)

```tsx
import {Lottie, type LottieAnimationData} from "@remotion/lottie";
import {useEffect, useState} from "react";
import {cancelRender, continueRender, delayRender} from "remotion";

export const MyAnimation = () => {
  const [handle] = useState(() => delayRender("Loading Lottie"));
  const [data, setData] = useState<LottieAnimationData | null>(null);

  useEffect(() => {
    fetch("https://assets4.lottiefiles.com/packages/lf20_zyquagfl.json")
      .then((r) => r.json())
      .then((json) => {
        setData(json);
        continueRender(handle);
      })
      .catch((err) => cancelRender(err));
  }, [handle]);

  if (!data) return null;
  return <Lottie animationData={data} style={{width: 400, height: 400}} />;
};
```

Same choreography as Phase 1 `delayRender` + Day 4 `Img` retries.

## Static import (preferred—faster)

```tsx
import {Lottie} from "@remotion/lottie";
import animationData from "./my-animation.json";

<Lottie animationData={animationData} />
```

Bundled at build time—no runtime fetch / `delayRender`. **Local assets → this route.**

## `getLottieMetadata` for dynamic metadata

```tsx
import {getLottieMetadata} from "@remotion/lottie";
import {CalculateMetadataFunction} from "remotion";
import animationData from "./animation.json";

const calculateMetadata: CalculateMetadataFunction<...> = ({props}) => {
  const meta = getLottieMetadata(animationData);
  return {
    durationInFrames: meta.durationInFrames,
    fps: meta.fps,
    width: meta.width,
    height: meta.height,
  };
};
```

Pull native Lottie fps/duration straight into composition metadata—skip hand math.

## Props (`LottieProps`)

```ts
{
  animationData: LottieAnimationData;
  className?: string;
  style?: CSSProperties;
  loop?: boolean;            // false = play once then stop
  direction?: 1 | -1;        // -1 = reverse
  playbackRate?: number;     // 1 = realtime
  loopBehavior?: 'pause' | 'restart' | 'continue';
  onAnimationLoaded?: () => void;
}
```

## Common uses

- Spinners / success bursts
- Icon morphs (burger → close)
- Lightweight character rigs
- Handoff from AE designers

## Gotchas

1. **`fetch` without `delayRender` flashes empty frames**
2. **Huge JSONs decode slowly** — consider exporting mp4 instead
3. **Frame sync** mismatched composition fps vs Lottie fps can skip frames
4. **No interactivity** — static render only (no hover/click rigs)

## Asset sources

- [LottieFiles](https://lottiefiles.com)
- [IconScout](https://iconscout.com)
- AE + bodymovin plugin

## Read more

- Official skill `~/dev/oss/remotion/packages/skills/skills/remotion/rules/lottie.md`
- Docs `/lottie/*` (~6 pages)
- `packages/lottie/src/Lottie.tsx` (~200 lines)
