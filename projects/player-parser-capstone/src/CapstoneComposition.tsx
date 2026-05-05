import {
  AbsoluteFill,
  Series,
  interpolate,
  useCurrentFrame,
  useVideoConfig,
  Easing,
} from "remotion";

export type CapstoneProps = {
  title: string;
  subtitle: string;
  themeFrom: string;
  themeTo: string;
  // Chapter ratios 0–3 — sum = 1
  chapterRatios: [number, number, number, number];
};

const Title: React.FC<{ text: string; subtitle: string; theme: [string, string] }> = ({
  text,
  subtitle,
  theme,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const opacity = interpolate(frame, [0, fps * 0.5], [0, 1], {
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.16, 1, 0.3, 1),
  });
  const y = interpolate(frame, [0, fps * 0.5], [40, 0], {
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.16, 1, 0.3, 1),
  });

  return (
    <AbsoluteFill
      style={{
        background: `linear-gradient(135deg, ${theme[0]} 0%, ${theme[1]} 100%)`,
        justifyContent: "center",
        alignItems: "center",
        gap: 16,
        textAlign: "center",
        fontFamily: "system-ui",
        color: "white",
      }}
    >
      <div style={{ fontSize: 72, fontWeight: 700, opacity, transform: `translateY(${y}px)` }}>
        {text || "(Enter a title)"}
      </div>
      <div style={{ fontSize: 28, opacity: opacity * 0.8, color: "#e2e8f0" }}>
        {subtitle || ""}
      </div>
    </AbsoluteFill>
  );
};

const Stat: React.FC<{ label: string; value: string; color: string }> = ({
  label,
  value,
  color,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const opacity = interpolate(frame, [0, fps * 0.5], [0, 1], { extrapolateRight: "clamp" });
  const scale = interpolate(frame, [0, fps * 0.7], [0.8, 1], {
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.34, 1.56, 0.64, 1),
  });

  return (
    <AbsoluteFill
      style={{
        background: color,
        justifyContent: "center",
        alignItems: "center",
        fontFamily: "system-ui",
        color: "white",
        padding: 60,
      }}
    >
      <div
        style={{
          fontSize: 28,
          opacity: opacity * 0.7,
          transform: `scale(${scale})`,
          marginBottom: 16,
        }}
      >
        {label}
      </div>
      <div style={{ fontSize: 120, fontWeight: 800, opacity, transform: `scale(${scale})` }}>
        {value}
      </div>
    </AbsoluteFill>
  );
};

const Outro: React.FC<{ theme: [string, string] }> = ({ theme }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const opacity = interpolate(frame, [0, fps * 0.5], [0, 1], { extrapolateRight: "clamp" });
  return (
    <AbsoluteFill
      style={{
        background: `linear-gradient(225deg, ${theme[1]} 0%, ${theme[0]} 100%)`,
        justifyContent: "center",
        alignItems: "center",
        fontFamily: "system-ui",
        color: "white",
      }}
    >
      <div style={{ fontSize: 96, fontWeight: 700, opacity }}>Thank you</div>
    </AbsoluteFill>
  );
};

export const CapstoneComposition: React.FC<CapstoneProps> = ({
  title,
  subtitle,
  themeFrom,
  themeTo,
  chapterRatios,
}) => {
  const { durationInFrames } = useVideoConfig();
  const theme: [string, string] = [themeFrom, themeTo];

  // Convert ratios to frame counts
  const total = chapterRatios.reduce((sum, r) => sum + r, 0);
  const frames = chapterRatios.map((r) =>
    Math.max(1, Math.floor((r / total) * durationInFrames)),
  );

  return (
    <Series>
      <Series.Sequence durationInFrames={frames[0]}>
        <Title text={title} subtitle={subtitle} theme={theme} />
      </Series.Sequence>
      <Series.Sequence durationInFrames={frames[1]}>
        <Stat label="Total" value="1.2K" color={themeFrom} />
      </Series.Sequence>
      <Series.Sequence durationInFrames={frames[2]}>
        <Stat label="Growth" value="+47%" color={themeTo} />
      </Series.Sequence>
      <Series.Sequence durationInFrames={frames[3]}>
        <Outro theme={theme} />
      </Series.Sequence>
    </Series>
  );
};
