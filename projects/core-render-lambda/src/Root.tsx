import "./index.css";
import { Composition, type CalculateMetadataFunction, Folder } from "remotion";
import { MyComposition } from "./Composition";
import { DynamicMeta, type DynamicMetaProps } from "./DynamicMeta";
import { SequenceAbstractions } from "./SequenceAbstractions";
import { MathUtils } from "./MathUtils";
import { MediaDemo } from "./MediaDemo";
import { staticFile } from "remotion";
import {
  TimelineVisualizer,
  type TimelineVisualizerProps,
} from "./TimelineVisualizer";

// Mini project — calculateMetadata + mock JSON fetch (staticFile)
const tvCalculateMetadata: CalculateMetadataFunction<
  TimelineVisualizerProps
> = async ({ abortSignal }) => {
  const res = await fetch(staticFile("timeline-data.json"), {
    signal: abortSignal,
  });
  const data = (await res.json()) as TimelineVisualizerProps & {
    fps: number;
  };

  const totalSeconds = data.chapters.reduce((sum, c) => sum + c.seconds, 0);

  return {
    durationInFrames: totalSeconds * data.fps,
    fps: data.fps,
    width: 1280,
    height: 720,
    props: {
      title: data.title,
      subtitle: data.subtitle,
      chapters: data.chapters,
    },
  };
};

// Dynamic metadata: mock fetch → durationInFrames + props
const calculateMetadata: CalculateMetadataFunction<DynamicMetaProps> = async ({
  props,
  abortSignal,
}) => {
  // Mock fetch (~200 ms delay)
  await new Promise<void>((resolve, reject) => {
    const t = setTimeout(resolve, 200);
    abortSignal.addEventListener("abort", () => {
      clearTimeout(t);
      reject(new Error("aborted"));
    });
  });

  const fakeFetched = {
    title: `Fetched at ${new Date().toLocaleTimeString()}`,
    seconds: 3, // "API" recommends a 3s clip
  };

  return {
    durationInFrames: Math.ceil(fakeFetched.seconds * 30),
    width: 1280,
    height: 720,
    props: {
      ...props,
      title: fakeFetched.title,
    },
  };
};

export const RemotionRoot: React.FC = () => {
  return (
    <>
      {/* 1. Simplest — eager component */}
      <Composition
        id="MyComp"
        component={MyComposition}
        durationInFrames={60}
        fps={30}
        width={1280}
        height={720}
      />

      {/* 2. Group with Folder */}
      <Folder name="Experiments">
        {/* 2a. Dynamic meta — calculateMetadata sets duration + props */}
        <Composition
          id="DynamicMeta"
          component={DynamicMeta}
          fps={30}
          width={1280}
          height={720}
          defaultProps={{ title: "(default before fetch)" }}
          calculateMetadata={calculateMetadata}
        />

        {/* 2b. lazyComponent — code splitting (default export required) */}
        <Composition
          id="LazyComp"
          lazyComponent={() => import("./LazyComp")}
          durationInFrames={45}
          fps={30}
          width={1280}
          height={720}
        />
      </Folder>

      {/* 3. Day 2 — Series + Loop + Freeze */}
      <Folder name="Day-2-Sequence-Abstractions">
        <Composition
          id="SequenceAbstractions"
          component={SequenceAbstractions}
          durationInFrames={270}
          fps={30}
          width={1280}
          height={720}
        />
      </Folder>

      {/* 4. Day 3 — interpolate / spring / random */}
      <Folder name="Day-3-Math-Utils">
        <Composition
          id="MathUtils"
          component={MathUtils}
          durationInFrames={120}
          fps={30}
          width={1280}
          height={720}
        />
      </Folder>

      {/* 5. Day 4 — Img + OffthreadVideo */}
      <Folder name="Day-4-Media">
        <Composition
          id="MediaDemo"
          component={MediaDemo}
          durationInFrames={180}
          fps={30}
          width={1280}
          height={720}
        />
      </Folder>

      {/* 6. Mini project — Phase 1 wrap-up (all patterns) */}
      <Folder name="Mini-Project">
        <Composition
          id="TimelineVisualizer"
          component={TimelineVisualizer}
          fps={30}
          width={1280}
          height={720}
          defaultProps={{
            title: "(loading...)",
            subtitle: "(loading...)",
            chapters: [
              { label: "fetching", seconds: 1 },
              { label: "fetching", seconds: 1 },
              { label: "fetching", seconds: 1 },
              { label: "fetching", seconds: 1 },
            ],
          }}
          calculateMetadata={tvCalculateMetadata}
        />
      </Folder>
    </>
  );
};
