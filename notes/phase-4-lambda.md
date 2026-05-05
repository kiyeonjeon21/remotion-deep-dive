# Phase 4 — Lambda distributed rendering

Duration: 2 weeks  
One-line summary: **Split the frame range into chunks, invoke N Lambdas in parallel, each replies via streaming; the orchestrator FFmpeg-concats the results.**

## Deep-read order

1. [ ] `packages/serverless-client/src/constants.ts:31-167` — `ServerlessRoutines`, `ServerlessStartPayload`
2. [ ] `packages/serverless/src/plan-frame-ranges.ts:3` — chunk splitting
3. [ ] `packages/serverless/src/stream-renderer.ts:28-100` — message types
4. [ ] `packages/serverless/src/merge-chunks.ts:26-64` — concat
5. [ ] `packages/streaming/src/make-streamer.ts` — `remotion_buffer:<nonce>:<length>:<status>:<data>` framing
6. [ ] `packages/lambda-client/src/call-lambda-streaming.ts:179` — Lambda Streaming API
7. [ ] `packages/lambda/src/api/` — `deployFunction`, `deploySite`, `renderMediaOnLambda`, `getRenderProgress`
8. [ ] `packages/serverless-client/src/types.ts:3-22` — `CloudProvider` abstraction

## Deep-read docs

> Notation: `packages/docs/docs/foo.mdx` = local MDX. Web view: `https://www.remotion.dev/docs/foo`.

**Lambda (directory)** — `packages/docs/docs/lambda/` 75 MDX files (including subdirectories)
- [ ] Guide essentials: `setup.mdx`, `permissions.mdx`, `region-selection.mdx`, `concurrency.mdx`, `runtime.mdx`, `disk-size.mdx`, `cost-example.mdx`, `light-client.mdx`, `custom-layers.mdx`, `webhooks.mdx`, `autodelete.mdx`, `checklist.mdx`, `multiple-buckets.mdx`
- [ ] API essentials: `deployfunction.mdx`, `deletefunction.mdx`, `deploysite.mdx`, `getfunctions.mdx`, `rendermediaonlambda.mdx`, `renderstillonlambda.mdx`, `getrenderprogress.mdx`, `validatewebhooksignature.mdx`, `presignurl.mdx`, `simulatepermissions.mdx`, `estimateprice.mdx`
- [ ] Subdirectories: `lambda/cli/` 10 MDX, `lambda/troubleshooting/` 7 MDX, `lambda/without-iam/` 3 MDX
- [ ] External integrations: `serverless-framework.mdx`, `supabase.mdx`, `r2.mdx`, `proxy.mdx`

**Comparisons / alternatives**
- [ ] `packages/docs/docs/distributed-rendering.mdx`
- [ ] `packages/docs/docs/compare.mdx` — originally named "compare-ssr" but the file is `compare`
- [ ] `packages/docs/docs/compare/` directory also exists (bundled comparison pages)
- [ ] `packages/docs/docs/cloudrun.mdx` + `packages/docs/docs/cloudrun/` directory (Lambda alternative)
- [ ] `packages/docs/docs/vercel.mdx` + `packages/docs/docs/vercel/` directory

## Key findings

### Streaming protocol
```
remotion_buffer:<nonce>:<length>:<status>:<binary-data>
                                  ↑
                                  0=success, 1=error
```
- Send chunks straight through the Lambda Streaming API without touching S3 → lower latency

### Message types
- `'lambda-invoked'`
- `'frames-rendered'`
- `'video-chunk-rendered'`
- `'audio-chunk-rendered'`

### CloudProvider interface
```ts
{
  callFunctionSync<T>(),
  callFunctionWithStreaming(),
  writeFile(), readFile(), listObjects()
}
```
Lambda and Cloud Run share the same orchestration code.

## Mini project: Lambda mock flow

Checklist:
- [ ] On your AWS account: `bunx remotion lambda functions deploy`
- [ ] Phase 1 composition → distributed render of a 5-minute video with `renderMediaOnLambda()`
- [ ] Poll `getRenderProgress` per chunk → console visualization
- [ ] `webhooks/express.ts` handler + signature verification
- [ ] Cost measurement table:
  | Resolution | Length | Chunk count | Cost |
  |---|---|---|---|
  | 1080p | 1 min | | |
  | 1080p | 5 min | | |
  | 4K | 1 min | | |
  | 4K | 5 min | | |
- [ ] (Optional) Cloud Run comparison

## AWS environment notes

- Region: 
- Function name: 
- IAM policy location:
- S3 bucket:

## Self-check

**Q1.** 1000 frames + framesPerFunction=50 → how many invocations?  
A. (fill in)

**Q2.** Draw the byte layout of one streaming chunk  
A. (fill in)

**Q3.** Why streaming instead of going through S3?  
A. (fill in)

## Cold start measurement

(First invoke vs second invoke time delta)

## Phase 4 Day 1 — Chunk splitting + ServerlessRoutines

### `planFrameRanges` (31 lines, simplest algorithm)

```ts
// serverless/src/plan-frame-ranges.ts
planFrameRanges({framesPerFunction, frameRange, everyNthFrame}): {chunks: [number, number][]}

const framesToRender = getFramesToRender(frameRange, everyNthFrame);
const chunkCount = Math.ceil(framesToRender.length / framesPerFunction);
chunks = Array(chunkCount).fill(1).map((_, i) => [
  i * framesPerFunction * everyNthFrame + firstFrame,
  Math.min(lastFrame, (i + 1) * framesPerFunction * everyNthFrame - 1 + firstFrame),
]);
```

**Examples**:
- 1800 frames (60s @ 30fps) + `framesPerLambda: 50` → **36 chunks** (50 frames each; the last is shorter)
- 1800 frames + `framesPerLambda: 8` (default) → **225 chunks** (Lambda count scales; cost goes up)
- `everyNthFrame: 2` (e.g. GIF) → multiply all indices by 2

**Takeaway**: one chunk = one Lambda invocation. More splits = faster but higher invocation cost. **Balance is the key.**

### `ServerlessRoutines` (constants.ts:31-39)

```ts
enum ServerlessRoutines {
  info,           // Lambda version / metadata (health check)
  start,          // User-facing entry → returns renderId immediately
  launch,         // self-invoke to start the real orchestrator
  status,         // progress polling
  renderer,       // per-chunk worker (orchestrator invokes N times)
  still,          // still image
  compositions,   // composition list
}
```

**Why split `start` vs `launch`**:
- User call → `start` Lambda → immediate `renderId` (client gets it right away)
- The same function self-invokes with the `launch` routine → real work begins
- User invocation is not blocked by the long timeout (`start` ends fast; `launch` can run up to 15 minutes)

### `ServerlessStartPayload` (50+ fields)

Essentials only:
| Field | Role |
|---|---|
| `framesPerLambda` | Chunk size (default 8) |
| `concurrencyPerLambda` | Chrome tabs per Lambda |
| `inputProps: SerializedInputProps` | `'bucket-url'` or `'payload'` |
| `webhook: {url, secret, customData} \| null` | Completion notification |
| `privacy: 'public' \| 'private' \| 'no-acl'` | S3 ACL |
| `deleteAfter: '1-day' \| '3-days' \| '7-days' \| '30-days'` | Auto cleanup |
| `outName` | Output location (string or {bucketName, key, s3OutputProvider}) |
| `forceWidth/Height/Fps/DurationInFrames` | Composition metadata overrides |
| `licenseKey` | Commercial license |

### `SerializedInputProps` — avoiding payload size limits

```ts
type SerializedInputProps =
  | {type: 'bucket-url'; hash: string; bucketName: string}  // large props → pre-upload to S3
  | {type: 'payload'; payload: string};                      // small props → inline
```

→ **Avoids the Lambda payload limit (256 KB)**. Large `inputProps` are stored in S3 under a hash first; only the hash is passed on invoke. Lambda loads from S3.

→ Same idea as Phase 1 `calculateMetadata` fetch + Phase 2 `serveUrl` pattern — large data in external storage; metadata inline.

---

## Phase 4 Day 2 — Streaming Protocol (`@remotion/streaming`)

### Frame format

```
remotion_buffer:<nonce>:<length>:<status>:<binary-data>
```

- **magic word**: `remotion_buffer:` (16 bytes, ASCII)
- **nonce**: unique string to match request/response
- **length**: byte count of body (ASCII digits)
- **status**: `0` = success, `1` = error
- **separator**: `:` (0x3a)
- **binary-data**: exactly `length` bytes

→ **Framing similar to HTTP `transfer-encoding: chunked`**, but simpler (not HTTP-standard; custom).

### `makeStreamer(onMessage)` — client-side parser (lines 3-164)

**State machine**:
```ts
state = {
  unprocessedBuffers: Uint8Array[],       // pushed raw chunks not yet processed
  outputBuffer: Uint8Array,                // merged cumulative buffer
  missingData: {dataMissing: number} | null,  // wait counter when body is incomplete
};

onData(data):
  unprocessedBuffers.push(data)
  if (missingData) missingData.dataMissing -= data.length
  if (missingData?.dataMissing > 0) return     // still incomplete
  // merge everything into outputBuffer and processInput()
```

**Four-stage parsing in `processInput()`** (lines 43-124):
```
1. findSeparatorIndex() → locate 'remotion_buffer:'
2. read until ':' → nonceString
3. read until ':' → lengthString
4. read until ':' → statusString
5. verify body length → if short, set missingData and return
6. extract body → onMessage(status, nonce, data) callback
7. slice outputBuffer and recurse (multiple messages in one chunk possible)
```

**Why recursion (line 123)**: one TCP chunk can carry several messages. After each message, process the remainder.

### `makeStreamPayloadMessage` — server-side encoder (lines 166-212)

```ts
makeStreamPayloadMessage({nonce, status, body: Uint8Array}): Uint8Array

const totalLength = magicWord + nonce + ':' + length + ':' + status + ':' + body;
const concat = new Uint8Array(totalLength);
// set in order: magicWord, nonce, ':', lengthStr, ':', statusStr, ':', body
```

→ Simple concat. When sending, the server turns nonce/length/status to ASCII and appends the binary body.

### Same protocol as the Phase 2 Day 5 Rust compositor!

The Rust compositor’s stdout also uses the `remotion_buffer:` format. **Shared streaming package**:
- Rust → Node (Phase 2)
- Lambda → orchestrator (Phase 4)

→ One implementation, reused in multiple places.

---

## Phase 4 Day 3 — `CloudProvider` abstraction

### CloudProvider interface (types.ts:3-22)

```ts
interface CloudProvider<
  Region extends string,                   // 'us-east-1', 'us-central1', ...
  ReceivedArtifactType extends Record<string, unknown>,  // per-provider artifact metadata
  CreateFunctionSpecifics extends Record<string, unknown>, // deploy-time options
  StorageClass extends string,             // S3 storage class
  RequestHandler extends object,
> {
  type: string;
  region: Region;
  receivedArtifactType: ReceivedArtifactType;
  creationFunctionOptions: CreateFunctionSpecifics;
  storageClass: StorageClass;
  requestHandler: RequestHandler | null;
}
```

→ **Five type parameters encapsulate provider differences**. Lambda, Cloud Run, and Vercel all implement this interface.

### `ChunkRetry`, `ParsedTiming` (types.ts:51-61)

```ts
type ChunkRetry = {chunk: number, attempt: number, time: number};
type ParsedTiming = {chunk: number, start: number, rendered: number};
type ObjectChunkTimingData = {chunk, frameRange, startDate, timings: {[frame]: ms}};
```

→ **Per-chunk timing/retry tracking** — which chunk was slow, how many retries — for cost analysis and debugging.

### `CallFunctionOptions` (types.ts:63-73)

```ts
type CallFunctionOptions<T extends ServerlessRoutines, Provider extends CloudProvider> = {
  functionName, type: T,
  payload: ServerlessPayloads<Provider>[T],   // payload per the 7 routines
  region, timeoutInTest, requestHandler,
};
```

→ **Type-safe invocation**. Payload type inferred per routine.

## Phase 4 Day 4 — Lambda public API + merge-chunks

### Lambda public API files (`packages/lambda/src/api/`)

```
create-function.ts     ← create Lambda function (low-level)
deploy-function.ts     ← deploy function (idempotent — same options reuse)
delete-function (etc.)   ← cleanup
deploy-site.ts         ← bundle() + S3 upload
delete-site.ts
download-media.ts      ← download result mp4
get-function-info.ts   ← memory/timeout/version
get-or-create-bucket.ts
get-regions.ts
iam-validation/        ← IAM permission checks (troubleshooting automation)
upload-dir.ts          ← upload bundler output to S3
```

### `deployFunction` (deploy-function.ts:51)

```ts
internalDeployFunction({
  // mandatory
  createCloudWatchLogGroup, region, timeoutInSeconds, memorySizeInMb,
  // optional
  diskSizeInMb, customRoleArn, enableLambdaInsights, vpcSubnetIds, vpcSecurityGroupIds,
  runtimePreference, requestHandler,
}): Promise<{functionName, alreadyExisted}>
```

**Highlights**:
1. **Eight validations**: memory, timeout, region, retention, disk, customRole, runtime
2. **`speculateFunctionName`**: deterministic name from memory/disk/timeout  
   → same options = same name = **idempotent**; reuse if exists (`alreadyExisted: true`)
3. **ARM64 zip** (`FUNCTION_ZIP_ARM64`) — Graviton for lower cost, better performance
4. **Existing function lookup** (`getFunctions({compatibleOnly: true})`) — match same major version only

### `renderMediaOnLambda` (lambda-client/render-media-on-lambda.ts:228)

```ts
const res = await awsImplementation.callFunctionSync({
  functionName,
  type: ServerlessRoutines.start,    // ← 'start' routine
  payload: makeLambdaRenderMediaPayload(input),
  region,
});

return {
  renderId: res.renderId,
  bucketName: res.bucketName,
  cloudWatchLogs: getCloudwatchRendererUrl(...),     // console URLs generated
  cloudWatchMainLogs: getCloudwatchMethodUrl(...),
  folderInS3Console: getS3RenderUrl(...),
  lambdaInsightsLogs: getLambdaInsightsUrl(...),
  progressJsonInConsole: getProgressJsonUrl(...),
};
```

→ **Metadata returned immediately**: `renderId` plus five debugging console URLs. Jump straight to CloudWatch/S3.

→ Then poll `getRenderProgress({renderId, bucketName})` for progress.

### Helpful error handling (lines 148-156)

```ts
catch (err) {
  if (err.stack?.includes('UnrecognizedClientException')) {
    throw new Error('UnrecognizedClientException: AWS credentials...
                     https://remotion.dev/docs/lambda/troubleshooting/unrecognizedclientexception');
  }
  throw err;
}
```

→ Common IAM issues get doc links appended. Other troubleshooting pages follow the same pattern.

### `mergeChunksAndFinishRender` (merge-chunks.ts)

```ts
mergeChunksAndFinishRender<Provider>({
  bucketName, renderId, chunkCount, fps, codec,
  files,                    // S3 keys of chunk mp4s
  overallProgress,          // overall progress helper
  insideFunctionSpecifics,  // provider-specific work
  // 64+ options
}): Promise<PostRenderData<Provider>>

const {outfile, cleanupChunksProm} = await concatVideos({
  onProgress, codec, files, ...
});
```

→ **`concatVideos`** calls ffmpeg’s concat demuxer internally. Merge chunk mp4s into one mp4 and clean up.

`PostRenderData`: final result plus cost, timing, and retry info.

---

## Phase 4 mini project — Lambda mock flow (no deploy)

Location: `core-render-lambda/scripts/lambda-mock-flow.ts`  
Run: `bun run scripts/lambda-mock-flow.ts`

### 1. Simulate planFrameRanges (31-line core algorithm implemented directly)

```
TimelineVisualizer 1800f / framesPerLambda=50  → 36 chunks
TimelineVisualizer 1800f / framesPerLambda=8   → 225 chunks (8x invocations)
5-min video 9000f / framesPerLambda=100            → 90 chunks
10-min 4K 18000f / framesPerLambda=50             → 360 chunks
```

→ **`framesPerLambda` 8x smaller ⇒ 8x invocations** = 8x cost. Smaller chunks mean lower latency but higher cost.

### 2. Streaming protocol round-trip

**Single message encoding**:
```
remotion_buffer:msg-001:38:0:{"event":"frames-rendered","count":50}
[magic word        ][nonce ][len][st][body 38 bytes              ]
```
→ 67 bytes total

**All three scenarios pass**:
- Single message → exactly one decoded message
- Split message into thirds; call `onData` three times → one message reassembled
- One TCP chunk bundles three messages → three separate decodes (including one with status error)

→ **`makeStreamer` handles arbitrary TCP fragmentation robustly.**

### 3. estimatePrice (real AWS cost math, no API call)

| Scenario | Memory | Lambda time | Cost |
|---|---|---|---|
| 1080p / 1 min / 36 chunks @ 1s | 2048 MB | 36s total | **$0.0016** |
| 1080p / 5 min / 36 chunks @ 5s | 2048 MB | 180s total | $0.008 |
| 4K / 1 min / 36 chunks @ 4s | 3008 MB | 144s total | $0.0094 |
| 4K / 5 min / 36 chunks @ 20s | 3008 MB | 720s total | **$0.0472** |

→ **Negligible at SaaS scale**. At $1 per job, margin 95%+ is plausible. Even 5 minutes of 4K is roughly $0.05.

### Takeaways

1. **Chunk count = Lambda invocation count = cost** — direct proportion
2. **`framesPerLambda` trade-off**: smaller = faster retry/parallelism; larger = cost efficiency
3. **Streaming protocol robustness**: TCP fragmentation handled automatically
4. **More memory scales cost** (1.5x memory ≈ 1.5x cost)
5. **4K cost ≈ 1080p × 4** (resolution squared → 4x pixels → ~4x render time)

---

## Phase 4 wrap-up

### Core files deep-read (8)

```
serverless-client (3):  constants.ts, types.ts, plan-frame-ranges.ts
streaming (1):          make-streamer.ts (encoder + decoder in one file)
serverless (1):         merge-chunks.ts
lambda (2):             api/deploy-function.ts, render-media-on-lambda.ts
api directory (1):      file listing
```

### Mini project deliverables

```
projects/core-render-lambda/scripts/lambda-mock-flow.ts
  - planFrameRanges algorithm implemented directly (31 lines)
  - streaming protocol: three scenarios, round-trip verification
  - estimatePrice: four real-cost scenarios
```

### Six facts to remember

1. **`start` vs `launch` vs `renderer`** — user call returns immediately (`start`), same function self-invokes (`launch`), chunk workers (`renderer`). Avoid Lambda timeout UX issues.
2. **`speculateFunctionName` = idempotent deploy** — same options ⇒ same name ⇒ reuse if exists.
3. **Streaming protocol = `remotion_buffer:nonce:length:status:body`** — five colon-separated fields; only body is binary. TCP fragmentation handled automatically.
4. **`SerializedInputProps`** — large props pre-uploaded to S3 (hash); small ones inline. Avoids Lambda 256 KB payload limit.
5. **`CloudProvider` five-type-parameter generic** — Lambda, Cloud Run, Vercel share one interface; `providerSpecifics` split implementations.
6. **`mergeChunksAndFinishRender` = ffmpeg concat** — chunk mp4s into one mp4; `cleanupChunksProm` deletes chunks.

### Phase 4 retrospective

**Most elegant**: `start` Lambda **returns immediately** + **self-invoke** for `launch`. Client gets `renderId` right away while another invocation runs up to 15 minutes. One function, two roles — routed by `ServerlessRoutines`.

**Most confusing**: `@remotion/serverless` does not re-export `planFrameRanges`; the exports map exposes a single entry. Deep imports blocked for learners — implementing the algorithm yourself ends up fine (only ~31 lines).

**Most practical**: `estimatePrice` results. 5 minutes of 4K ≈ $0.05. **At $1–5 SaaS pricing, compute is under 1%**. Marketing/CDN/storage can dominate.

**Biggest trap**: Tiny `framesPerLambda` explodes invocation cost (225 chunks × cold start ≈ +1 minute). Default 8 is often too small. **Prefer 50–100.**

**Heading into Phase 5**:
- web-renderer fits free tier Lambda / short clips
- WebCodecs-based — effectively bringing Phase 4’s ffmpeg/Rust compositor into the browser

## Next phase retrospective

→ Folded into the Phase 4 wrap-up above.
