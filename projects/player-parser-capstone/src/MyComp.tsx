import {
  AbsoluteFill,
  interpolate,
  Series,
  useCurrentFrame,
  useVideoConfig,
  Easing,
} from "remotion";

const Chapter = ({ label, color }: { label: string; color: string }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const opacity = interpolate(frame, [0, fps * 0.5], [0, 1], {
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.16, 1, 0.3, 1),
  });
  const scale = interpolate(frame, [0, fps * 0.5], [0.9, 1], {
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.16, 1, 0.3, 1),
  });

  return (
    <AbsoluteFill
      style={{
        background: color,
        justifyContent: "center",
        alignItems: "center",
        color: "white",
        fontFamily: "system-ui",
      }}
    >
      <div
        style={{
          fontSize: 96,
          fontWeight: 700,
          opacity,
          transform: `scale(${scale})`,
        }}
      >
        {label}
      </div>
    </AbsoluteFill>
  );
};

export const MyComp: React.FC<{ chapters: { label: string; color: string }[] }> = ({
  chapters,
}) => {
  return (
    <Series>
      {chapters.map((c) => (
        <Series.Sequence key={c.label} durationInFrames={60}>
          <Chapter label={c.label} color={c.color} />
        </Series.Sequence>
      ))}
    </Series>
  );
};
