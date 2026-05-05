# Cheatsheet — Captions & transcription

Packages: `@remotion/captions`, `@remotion/whisper-web`, `@remotion/install-whisper-cpp`, `@remotion/openai-whisper`, `@remotion/elevenlabs`

## One-liner

Whisper (browser/local/API) or ElevenLabs ⇒ word-level timestamps ⇒ normalized `Caption[]` ⇒ `createTikTokStyleCaptions` ⇒ render via React helpers. Round-trip `.srt` import/export exists.

---

## End-to-end flow

```
audio
  ↓ transcription (pick one)
  ├─ whisper-web         : WASM in browser, free, models 77–487 MB
  ├─ install-whisper-cpp : native binary, fast + free
  ├─ openai-whisper      : OpenAI API, paid
  └─ elevenlabs          : flagship accuracy, paid
  ↓
provider-specific JSON
  ↓ adapter `toCaptions`
Caption[]
  ↓ createTikTokStyleCaptions({ combineTokensWithinMilliseconds: 1200 })
{pages: TikTokPage[]}
  ↓
React captions component
```

---

## Canonical `Caption`

```ts
type Caption = {
  text: string;
  startMs: number;
  endMs: number;
  timestampMs: number | null;
  confidence: number | null;
};
```

Upstream providers normalize into this envelope so downstream tooling only speaks `Caption[]`.

---

## `@remotion/captions`

```ts
parseSrt({input: string}): {captions: Caption[]}
serializeSrt({captions: Caption[]}): string

createTikTokStyleCaptions({
  captions: Caption[],
  combineTokensWithinMilliseconds: number
}): {pages: TikTokPage[]}

combineTokensWithinMilliseconds(...)
```

### `TikTokPage`

```ts
type TikTokPage = {
  text: string;
  startMs: number;
  durationMs: number;
  tokens: Caption[];
};
```

### Render sketch

```tsx
const {pages} = createTikTokStyleCaptions({
  captions, combineTokensWithinMilliseconds: 1200,
});

const currentMs = (frame / fps) * 1000;
const activePage = pages.find(p => currentMs >= p.startMs && currentMs < p.startMs + p.durationMs);

if (!activePage) return null;
return (
  <div>
    {activePage.tokens.map(t => (
      <span
        key={t.startMs}
        style={{color: currentMs >= t.startMs ? 'yellow' : 'white'}}
      >
        {t.text}
      </span>
    ))}
  </div>
);
```

### Gotchas

1. **Leading whitespace matters.** Tokens look like `" word"` so boundaries stay visible—missing spaces collapse layouts.
2. Word-level TikTok pacing needs word-level captions; coarse SRT lines won’t highlight per syllable.
3. `combineTokensWithinMilliseconds` groups tokens whose adjacent gaps fall below that threshold (~1 s splits pages).

### Source
- `packages/captions/src/caption.ts`
- `packages/captions/src/create-tiktok-style-captions.ts`
- `packages/captions/src/parse-srt.ts`

---

## `@remotion/whisper-web` — WASM Whisper

```ts
canUseWhisperWeb(model): Promise<{supported: boolean, detailedReason?: string}>
downloadWhisperModel({model, onProgress}): Promise<{alreadyDownloaded: boolean}>
resampleTo16Khz({file, onProgress?}): Promise<Float32Array>
transcribe({channelWaveform, model, language?, onProgress?, threads?}): Promise<TranscriptionJson>
toCaptions({whisperWebOutput}): {captions: Caption[]}
```

Pseudo script:

```ts
const cap = await canUseWhisperWeb('tiny.en');
if (!cap.supported) throw new Error(cap.detailedReason);

await downloadWhisperModel({model: 'tiny.en', onProgress: ...});
const waveform = await resampleTo16Khz({file: audioFile});
const result = await transcribe({channelWaveform: waveform, model: 'tiny.en', language: 'auto'});
const {captions} = toCaptions({whisperWebOutput: result});
```

### Model sizing

| Model | Footprint | Quality |
|---|---|---|
| `tiny` / `tiny.en` | 77 MB | fastest / roughest |
| `base` / `base.en` | 148 MB | balanced |
| `small` / `small.en` | 487 MB | slowest / best WASM |

### **Browser requirements**

SharedArrayBuffer needs isolation headers:

```
Cross-Origin-Opener-Policy: same-origin
Cross-Origin-Embedder-Policy: require-corp
```

Without them Whisper Web refuses to boot (configure hosts explicitly).

### More gotchas

- Package is **ESM-only** (CommonJS throws).
- First run downloads gigabytes-worth models—surface progress UX.
- Prefer explicit `'en'`, `'ko'`, … over `'auto'` when you know locale.

---

## `@remotion/install-whisper-cpp` — local native

```ts
installWhisperCpp({onProgress?}): Promise<void>
transcribe({inputPath, model, language?}): Promise<TranscriptionJson>
toCaptions({whisperOutput}): {captions: Caption[]}
```

```ts
await installWhisperCpp({onProgress: console.log});
const out = await transcribe({inputPath: 'voice.mp3', model: 'base.en'});
const {captions} = toCaptions({whisperOutput: out});
```

| | whisper-web | whisper-cpp installer |
|---|---|---|
| Runs in | Browser | Node / CI |
| Speed | WASM bound | Native SIMD |
| Extra headers | COOP/COEP | none |
| Best for | client-only POC | pipelines / cron |

---

## Hosted APIs (`openai-whisper`, `elevenlabs`)

Same downstream story—different adapters flatten to `Caption[]`.

```ts
import {openAiWhisperApiToCaptions} from '@remotion/openai-whisper';
const {captions} = openAiWhisperApiToCaptions({transcription: openAiResponse});

const result = await elevenlabsClient.speechToText.convert({...});
const {captions} = elevenLabsToCaptions({elevenLabsOutput: result});
```

---

## SRT round-trip

```ts
import {parseSrt, serializeSrt} from '@remotion/captions';

const {captions} = parseSrt({input: fs.readFileSync('subs.srt', 'utf-8')});
const srt = serializeSrt({captions: editedCaptions});
fs.writeFileSync('output.srt', srt);
```

---

## Mini experiments

- Record yourself ⇒ whisper-web ⇒ single-word TikTok pacing
- Bilingual clips with `language: 'auto'` vs forced locale
- tiny vs small accuracy/latency shootout
- Import SRT, inject emoji synonyms, serialize back out

## Frequent pitfalls

1. Missing COOP/COEP on hosting platforms
2. Stripping leading whitespace before `createTikTokStyleCaptions`
3. Calling `transcribe` before `downloadWhisperModel` resolves
4. Mixing CommonJS loaders with ESM-only packages

## Read more

- Docs `/captions/` + whisper-web guides
- Official skills (`subtitles.md`, **`display-captions.md`** (most detailed), `transcribe-captions.md`, `import-srt-captions.md`, `voiceover.md` inverse flow)
