import {
  AbsoluteFill,
  Img,
  OffthreadVideo,
  Sequence,
  staticFile,
  useCurrentFrame,
  interpolate,
} from "remotion";

const Label = ({ text }: { text: string }) => (
  <div
    style={{
      position: "absolute",
      left: 24,
      top: 24,
      fontFamily: "monospace",
      fontSize: 24,
      color: "white",
      background: "rgba(0,0,0,0.6)",
      padding: "6px 12px",
      borderRadius: 6,
    }}
  >
    {text}
  </div>
);

// Img — Remotion logo (from CDN)
const ImgDemo = () => {
  const frame = useCurrentFrame();
  const scale = interpolate(frame, [0, 30], [0.5, 1.2], {
    extrapolateRight: "clamp",
  });
  return (
    <AbsoluteFill
      style={{
        background: "#1a202c",
        justifyContent: "center",
        alignItems: "center",
      }}
    >
      <Label text="Img — CDN image + delayRender while loading" />
      <Img
        src="https://www.remotion.dev/img/logo.png"
        style={{
          width: 300,
          height: 300,
          transform: `scale(${scale})`,
        }}
      />
    </AbsoluteFill>
  );
};

// OffthreadVideo — yesterday's mp4 embed (video inside video)
const VideoDemo = () => {
  return (
    <AbsoluteFill style={{ background: "black" }}>
      <Label text="OffthreadVideo — staticFile, Rust compositor frame extraction" />
      <OffthreadVideo
        src={staticFile("sample.mp4")}
        style={{
          width: "100%",
          height: "100%",
          objectFit: "contain",
        }}
      />
    </AbsoluteFill>
  );
};

// Combined timeline
export const MediaDemo: React.FC = () => {
  // 90 (Img) + 90 (Video) = 180 frames @ 30fps = 6 s
  return (
    <>
      <Sequence durationInFrames={90}>
        <ImgDemo />
      </Sequence>
      <Sequence from={90} durationInFrames={90}>
        <VideoDemo />
      </Sequence>
    </>
  );
};
