import {
  AbsoluteFill,
  Series,
  Loop,
  Freeze,
  useCurrentFrame,
  interpolate,
} from "remotion";

// ────────────────────────────────────────────────
// Chapter A: Series — auto `from` stacking
// ────────────────────────────────────────────────

const Chapter = ({ label, color }: { label: string; color: string }) => {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill
      style={{
        background: color,
        justifyContent: "center",
        alignItems: "center",
        fontFamily: "monospace",
        color: "white",
      }}
    >
      <div style={{ fontSize: 56 }}>{label}</div>
      <div style={{ fontSize: 24, opacity: 0.6 }}>local frame: {frame}</div>
    </AbsoluteFill>
  );
};

const SeriesDemo = () => (
  <Series>
    <Series.Sequence durationInFrames={30}>
      <Chapter label="A (0~30)" color="#1a365d" />
    </Series.Sequence>
    <Series.Sequence durationInFrames={30}>
      <Chapter label="B (auto: 30~60)" color="#553c9a" />
    </Series.Sequence>
    <Series.Sequence durationInFrames={30}>
      <Chapter label="C (auto: 60~90)" color="#742a2a" />
    </Series.Sequence>
  </Series>
);

// ────────────────────────────────────────────────
// Chapter B: Loop — resets `from` each iteration; useLoop() exposes iteration
// ────────────────────────────────────────────────

const LoopChild = () => {
  const frame = useCurrentFrame();             // restarts each iteration at 0
  const ctx = Loop.useLoop();                  // {iteration, durationInFrames}

  // Background color rotates with iteration
  const colors = ["#fc8181", "#f6ad55", "#68d391", "#63b3ed", "#b794f4"];
  const bg = colors[(ctx?.iteration ?? 0) % colors.length];

  // Position inside iteration via frame interpolate
  const x = interpolate(frame, [0, 60], [0, 800]);

  return (
    <AbsoluteFill
      style={{
        background: bg,
        justifyContent: "center",
        alignItems: "center",
        fontFamily: "monospace",
      }}
    >
      <div style={{ fontSize: 48, color: "white" }}>
        iteration {ctx?.iteration} · local frame {frame}
      </div>
      <div
        style={{
          position: "absolute",
          left: x,
          top: 500,
          width: 60,
          height: 60,
          borderRadius: "50%",
          background: "white",
        }}
      />
    </AbsoluteFill>
  );
};

const LoopDemo = () => (
  <Loop durationInFrames={60}>
    <LoopChild />
  </Loop>
);

// ────────────────────────────────────────────────
// Chapter C: Freeze — overrides TimelineContext (active functional toggle)
// ────────────────────────────────────────────────

const Animated = () => {
  const frame = useCurrentFrame();
  const x = interpolate(frame, [0, 90], [0, 1000]);
  return (
    <div
      style={{
        position: "absolute",
        left: x,
        top: 300,
        width: 80,
        height: 80,
        background: "#48bb78",
        borderRadius: 12,
      }}
    />
  );
};

const FreezeDemo = () => {
  const frame = useCurrentFrame();
  // Freeze only frames 30–50 inside chapter
  return (
    <AbsoluteFill style={{ background: "#1a202c", color: "white", fontFamily: "monospace" }}>
      <div style={{ position: "absolute", top: 40, left: 40, fontSize: 28 }}>
        Freeze chapter — outer frame: {frame}
      </div>
      <Freeze frame={30} active={(f) => f >= 30 && f < 50}>
        <Animated />
      </Freeze>
    </AbsoluteFill>
  );
};

// ────────────────────────────────────────────────
// Combined composition
// ────────────────────────────────────────────────

export const SequenceAbstractions: React.FC = () => {
  // 90 (Series) + 90 (Loop) + 90 (Freeze) = 270 frames @ 30fps = 9 s
  return (
    <AbsoluteFill style={{ background: "black" }}>
      <Series>
        <Series.Sequence durationInFrames={90}>
          <SeriesDemo />
        </Series.Sequence>
        <Series.Sequence durationInFrames={90}>
          <LoopDemo />
        </Series.Sequence>
        <Series.Sequence durationInFrames={90}>
          <FreezeDemo />
        </Series.Sequence>
      </Series>
    </AbsoluteFill>
  );
};
