import {
  AbsoluteFill,
  interpolate,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";

export type DynamicMetaProps = {
  title: string;
};

export const DynamicMeta: React.FC<DynamicMetaProps> = ({ title }) => {
  const frame = useCurrentFrame();
  const { durationInFrames, fps } = useVideoConfig();

  const opacity = interpolate(frame, [0, fps], [0, 1], {
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill
      style={{
        background: "#0a0a0a",
        justifyContent: "center",
        alignItems: "center",
        gap: 16,
        fontFamily: "monospace",
        color: "white",
      }}
    >
      <div style={{ fontSize: 64, opacity }}>DynamicMeta</div>
      <div style={{ fontSize: 32, opacity, color: "#9ae6b4" }}>{title}</div>
      <div style={{ fontSize: 20, opacity, color: "#888" }}>
        duration {durationInFrames} frames @ {fps}fps · frame {frame}
      </div>
    </AbsoluteFill>
  );
};
