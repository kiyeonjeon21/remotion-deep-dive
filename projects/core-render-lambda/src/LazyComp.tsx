import { AbsoluteFill, useCurrentFrame, interpolate } from "remotion";

const LazyComp: React.FC = () => {
  const frame = useCurrentFrame();

  const rotation = interpolate(frame, [0, 45], [0, 360]);

  return (
    <AbsoluteFill
      style={{
        background: "#0a0a0a",
        justifyContent: "center",
        alignItems: "center",
        fontFamily: "monospace",
      }}
    >
      <div
        style={{
          fontSize: 48,
          color: "#90cdf4",
          transform: `rotate(${rotation}deg)`,
        }}
      >
        Lazy ✦ Loaded
      </div>
    </AbsoluteFill>
  );
};

export default LazyComp;
