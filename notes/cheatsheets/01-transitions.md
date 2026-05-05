# Cheatsheet — Transitions

Package: `@remotion/transitions`

## One-liner

Inside `<TransitionSeries>`, alternate `<Sequence>` and `<Transition>` entries—both scenes overlap for the transition length and are composited automatically. Timeline length becomes `seq1 + seq2 - (overlap from transition)`.

## Key exports (`src/index.ts`)

| Name | Role |
|---|---|
| `TransitionSeries` | Main container + `.Sequence` / `.Transition` / `.Overlay` subcomponents |
| `linearTiming({durationInFrames, easing?})` | Linear progress + easing |
| `springTiming({config, durationInFrames?})` | Spring physics progress |
| `useTransitionProgress()` | Read 0–1 progress inside children |
| `presentations/{fade,slide,wipe,flip,clockWipe,iris,zoomBlur,zoomInOut,cube,none}` | Effect presenters |
| `makeHtmlInCanvasPresentation()` | Build custom WebGL transitions |

## Basic pattern

```tsx
import {TransitionSeries, linearTiming, springTiming} from '@remotion/transitions';
import {fade} from '@remotion/transitions/fade';
import {wipe} from '@remotion/transitions/wipe';

<TransitionSeries>
  <TransitionSeries.Sequence durationInFrames={60}>
    <SceneA />
  </TransitionSeries.Sequence>

  <TransitionSeries.Transition
    timing={springTiming({config: {damping: 200}})}
    presentation={fade()}
  />

  <TransitionSeries.Sequence durationInFrames={60}>
    <SceneB />
  </TransitionSeries.Sequence>

  <TransitionSeries.Transition
    timing={linearTiming({durationInFrames: 30})}
    presentation={wipe({direction: 'from-left'})}
  />

  <TransitionSeries.Sequence durationInFrames={60}>
    <SceneC />
  </TransitionSeries.Sequence>
</TransitionSeries>
```

### Overlay (flash above a cut)

```tsx
<TransitionSeries.Overlay durationInFrames={20}>
  <LightLeak seed={3} />
</TransitionSeries.Overlay>
```
- Split evenly around the cut
- Adds no timeline length—good for flashes

## When to use

- Smooth montage: travel vlog, presentation decks
- Single enter/exit at Series boundaries
- Light leaks / white flash / glitch overlays
- DIY WebGL via `makeHtmlInCanvasPresentation`

## Gotchas

1. **Sequences must be at least as long as adjacent transitions.** A 30-frame transition needs sequences ≥30 frames on both sides—or errors.
2. **Default presenter is `slide({direction:'from-left'})`**—specify `fade()` if you want a fade.
3. **Don't nest core `<Sequence>` directly inside `<TransitionSeries.Sequence>`**—keep the structure flat.
4. **`linearTiming` vs `springTiming` mindset**: linear locks exact frames; springs feel organic (tune damping/stiffness). Marketing → spring; technical demos → linear.

## Mini experiments

- Same clip with all nine presenters
- Spring vs linear with matched duration—observe end ease
- Feed `useTransitionProgress()` to text color inside a child scene
- `<TransitionSeries.Overlay>` + `<LightLeak>` white flash combo

## Source reading anchors

- `packages/transitions/src/TransitionSeries.tsx:22-675` — layout core
- `packages/transitions/src/timings/spring-timing.ts`, `linear-timing.ts`
- `packages/transitions/src/presentations/` — nine effects (~50–150 lines each)

## Read more

- Docs `/transitions/` (5 pages) + presentations category
- **Official Agent Skill**: `~/dev/oss/remotion/packages/skills/skills/remotion/rules/transitions.md` — best practices curated by the Remotion team; pair with this sheet.
