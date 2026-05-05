import {
  AbsoluteFill,
  interpolate,
  spring,
  random,
  useCurrentFrame,
  useVideoConfig,
  Easing,
} from "remotion";

const Row = ({
  label,
  x,
  color,
}: {
  label: string;
  x: number;
  color: string;
}) => (
  <div
    style={{
      position: "relative",
      height: 80,
      borderTop: "1px solid #333",
      paddingLeft: 16,
      color: "white",
      fontFamily: "monospace",
      fontSize: 16,
    }}
  >
    <div style={{ position: "absolute", left: 16, top: 8 }}>{label}</div>
    <div
      style={{
        position: "absolute",
        left: x,
        top: 36,
        width: 40,
        height: 40,
        background: color,
        borderRadius: "50%",
      }}
    />
  </div>
);

export const MathUtils: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps, width } = useVideoConfig();

  const maxX = width - 80;

  // 1. interpolate linear (default extend)
  const xLinear = interpolate(frame, [0, 60], [0, maxX]);

  // 2. interpolate + clamp
  const xClamp = interpolate(frame, [0, 60], [0, maxX], {
    extrapolateRight: "clamp",
    extrapolateLeft: "clamp",
  });

  // 3. interpolate + Easing.bezier (out-cubic)
  const xEased = interpolate(frame, [0, 60], [0, maxX], {
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.16, 1, 0.3, 1),
  });

  // 4. spring (natural length)
  const sprNatural = spring({ frame, fps, from: 0, to: maxX });

  // 5. spring + fixed 60f duration
  const sprDuration = spring({
    frame,
    fps,
    from: 0,
    to: maxX,
    durationInFrames: 60,
  });

  // 6. spring + overshootClamping
  const sprClamped = spring({
    frame,
    fps,
    from: 0,
    to: maxX,
    config: { overshootClamping: true, damping: 10, stiffness: 200 },
  });

  // 7. wrap — repeat frame 0–60
  const xWrap = interpolate(frame, [0, 60], [0, maxX], {
    extrapolateRight: "wrap",
  });

  // 8. random — deterministic seed check
  // Same seed every call on a frame; don't call new random() every frame blindly
  const seededX = random(`particle-${Math.floor(frame / 30)}`) * maxX;
  // null seed → different each time — flicker when scrubbing in Studio
  const unseededX = random(null) * maxX;

  return (
    <AbsoluteFill style={{ background: "#0a0a0a" }}>
      <div
        style={{
          color: "white",
          fontSize: 24,
          fontFamily: "monospace",
          padding: 24,
          borderBottom: "2px solid #444",
        }}
      >
        Day 3 — Math helpers compared (frame {frame})
      </div>

      <Row label="1. interpolate linear" x={xLinear} color="#fc8181" />
      <Row label="2. interpolate clamp" x={xClamp} color="#f6ad55" />
      <Row label="3. interpolate ease-out cubic" x={xEased} color="#f6e05e" />
      <Row label="4. spring (natural)" x={sprNatural} color="#68d391" />
      <Row label="5. spring duration=60" x={sprDuration} color="#4fd1c5" />
      <Row label="6. spring overshootClamping" x={sprClamped} color="#63b3ed" />
      <Row label="7. interpolate wrap (repeat)" x={xWrap} color="#b794f4" />
      <Row label="8. random seeded (stable per slice)" x={seededX} color="#f687b3" />
      <Row label="9. random null (different every time!)" x={unseededX} color="#a0aec0" />
    </AbsoluteFill>
  );
};
