import {
  AbsoluteFill,
  Series,
  Loop,
  Freeze,
  Img,
  OffthreadVideo,
  staticFile,
  interpolate,
  spring,
  random,
  useCurrentFrame,
  useVideoConfig,
  Easing,
} from "remotion";

export type TimelineVisualizerProps = {
  title: string;
  subtitle: string;
  chapters: { label: string; seconds: number }[];
};

// ────────────────────────────────────────────────────────────
// Chapter 1 — time context (Day 1)
// FadingTitle + smooth ease-in
// ────────────────────────────────────────────────────────────
const Chapter1: React.FC<{ title: string; subtitle: string }> = ({
  title,
  subtitle,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const titleOpacity = interpolate(frame, [0, fps], [0, 1], {
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.16, 1, 0.3, 1),
  });
  const subtitleOpacity = interpolate(frame, [fps, fps * 2], [0, 1], {
    extrapolateRight: "clamp",
    extrapolateLeft: "clamp",
  });
  const titleY = interpolate(frame, [0, fps], [40, 0], {
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.16, 1, 0.3, 1),
  });

  return (
    <AbsoluteFill
      style={{
        background: "linear-gradient(135deg, #1a202c 0%, #2d3748 100%)",
        justifyContent: "center",
        alignItems: "center",
        padding: 60,
        gap: 24,
        textAlign: "center",
      }}
    >
      <div
        style={{
          fontSize: 72,
          fontWeight: 700,
          color: "white",
          fontFamily: "system-ui",
          opacity: titleOpacity,
          transform: `translateY(${titleY}px)`,
        }}
      >
        {title}
      </div>
      <div
        style={{
          fontSize: 28,
          color: "#a0aec0",
          fontFamily: "monospace",
          opacity: subtitleOpacity,
          maxWidth: 1000,
        }}
      >
        {subtitle}
      </div>
      <div
        style={{
          fontSize: 18,
          color: "#4fd1c5",
          fontFamily: "monospace",
          opacity: subtitleOpacity,
          marginTop: 40,
        }}
      >
        useCurrentFrame() = {frame} · interpolate + Bézier easing
      </div>
    </AbsoluteFill>
  );
};

// ────────────────────────────────────────────────────────────
// Chapter 2 — Loop + math (Day 2 + 3)
// Different particles each loop iteration via noise/interpolate motion
// ────────────────────────────────────────────────────────────
const Particle: React.FC<{ index: number }> = ({ index }) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const ctx = Loop.useLoop();
  const iter = ctx?.iteration ?? 0;

  // deterministic random per particle + iteration
  const seedX = random(`p-${index}-x-${iter}`);
  const seedY = random(`p-${index}-y-${iter}`);

  const cx = width / 2 + (seedX - 0.5) * width * 0.7;
  const cy = height / 2 + (seedY - 0.5) * height * 0.5;

  const scale = interpolate(frame, [0, fps], [0, 1], {
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.34, 1.56, 0.64, 1),
  });
  const fadeOut = interpolate(frame, [fps * 1.5, fps * 2], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const colors = ["#fc8181", "#f6ad55", "#68d391", "#4fd1c5", "#63b3ed", "#b794f4"];
  const color = colors[(index + iter) % colors.length];

  return (
    <div
      style={{
        position: "absolute",
        left: cx,
        top: cy,
        width: 60,
        height: 60,
        background: color,
        borderRadius: "50%",
        transform: `translate(-50%, -50%) scale(${scale * fadeOut})`,
      }}
    />
  );
};

const ParticleField = () => {
  const ctx = Loop.useLoop();
  return (
    <AbsoluteFill style={{ background: "#0a0a0a" }}>
      <div
        style={{
          position: "absolute",
          top: 24,
          left: 24,
          color: "white",
          fontFamily: "monospace",
          fontSize: 22,
        }}
      >
        Chapter 2 — Loop + random(seed) + interpolate
        <br />
        iteration {ctx?.iteration} · 8 particles per cycle
      </div>
      {Array.from({ length: 8 }, (_, i) => (
        <Particle key={i} index={i} />
      ))}
    </AbsoluteFill>
  );
};

const Chapter2 = () => (
  <Loop durationInFrames={60}>
    <ParticleField />
  </Loop>
);

// ────────────────────────────────────────────────────────────
// Chapter 3 — Freeze + spring (Day 2 + 3)
// Ball springs, freezes mid-run, resumes
// ────────────────────────────────────────────────────────────
const Chapter3 = () => {
  const frame = useCurrentFrame();
  const { fps, width } = useVideoConfig();

  const ballX = spring({
    frame,
    fps,
    from: 80,
    to: width - 160,
    durationInFrames: fps * 5,
    config: { damping: 15, stiffness: 100 },
  });

  const trail = Array.from({ length: 8 }, (_, i) => {
    const frameAtTrail = Math.max(0, frame - i * 3);
    return spring({
      frame: frameAtTrail,
      fps,
      from: 80,
      to: width - 160,
      durationInFrames: fps * 5,
      config: { damping: 15, stiffness: 100 },
    });
  });

  return (
    <AbsoluteFill style={{ background: "#1a202c" }}>
      <div
        style={{
          position: "absolute",
          top: 24,
          left: 24,
          color: "white",
          fontFamily: "monospace",
          fontSize: 22,
        }}
      >
        Chapter 3 — Freeze (frame 60–110) + spring physics
        <br />
        outer frame: {frame}
      </div>

      {/* Ball held still only for frames 60–110 */}
      <Freeze frame={60} active={(f) => f >= 60 && f < 110}>
        {/* trail effect */}
        {trail.map((tx, i) => (
          <div
            key={i}
            style={{
              position: "absolute",
              left: tx,
              top: 360,
              width: 80,
              height: 80,
              background: "#48bb78",
              borderRadius: "50%",
              transform: "translate(-50%, -50%)",
              opacity: (1 - i / trail.length) * 0.5,
            }}
          />
        ))}
        <div
          style={{
            position: "absolute",
            left: ballX,
            top: 360,
            width: 80,
            height: 80,
            background: "#48bb78",
            borderRadius: "50%",
            transform: "translate(-50%, -50%)",
            boxShadow: "0 0 40px rgba(72, 187, 120, 0.8)",
          }}
        />
      </Freeze>
    </AbsoluteFill>
  );
};

// ────────────────────────────────────────────────────────────
// Chapter 4 — Media (Day 4 + 5)
// OffthreadVideo background + Img logo + Series sub-chapters
// ────────────────────────────────────────────────────────────
const Chapter4: React.FC = () => {
  const frame = useCurrentFrame();
  const overlayOpacity = interpolate(frame, [0, 15], [0, 0.7], {
    extrapolateRight: "clamp",
  });
  const logoScale = interpolate(frame, [10, 40], [0, 1], {
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.34, 1.56, 0.64, 1),
  });

  return (
    <AbsoluteFill style={{ background: "black" }}>
      {/* Background: OffthreadVideo */}
      <OffthreadVideo
        src={staticFile("sample.mp4")}
        style={{ width: "100%", height: "100%", objectFit: "cover" }}
      />
      {/* Dark overlay */}
      <AbsoluteFill style={{ background: `rgba(0,0,0,${overlayOpacity})` }} />
      {/* Logo + text */}
      <AbsoluteFill
        style={{
          justifyContent: "center",
          alignItems: "center",
          gap: 24,
        }}
      >
        <Img
          src="https://www.remotion.dev/img/logo.png"
          style={{
            width: 160,
            height: 160,
            transform: `scale(${logoScale})`,
          }}
        />
        <div
          style={{
            color: "white",
            fontFamily: "system-ui",
            fontSize: 48,
            fontWeight: 700,
            opacity: overlayOpacity / 0.7,
          }}
        >
          Phase 1 ✦ Done
        </div>
        <div
          style={{
            color: "#a0aec0",
            fontFamily: "monospace",
            fontSize: 20,
            opacity: overlayOpacity / 0.7,
          }}
        >
          OffthreadVideo + Img + Series + Loop + Freeze + spring + interpolate + random
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

// ────────────────────────────────────────────────────────────
// Composition — Series stacks 4 chapters
// ────────────────────────────────────────────────────────────
export const TimelineVisualizer: React.FC<TimelineVisualizerProps> = ({
  title,
  subtitle,
  chapters,
}) => {
  // chapters come from calculateMetadata
  const fps = 30;
  return (
    <Series>
      <Series.Sequence durationInFrames={chapters[0].seconds * fps}>
        <Chapter1 title={title} subtitle={subtitle} />
      </Series.Sequence>
      <Series.Sequence durationInFrames={chapters[1].seconds * fps}>
        <Chapter2 />
      </Series.Sequence>
      <Series.Sequence durationInFrames={chapters[2].seconds * fps}>
        <Chapter3 />
      </Series.Sequence>
      <Series.Sequence durationInFrames={chapters[3].seconds * fps}>
        <Chapter4 />
      </Series.Sequence>
    </Series>
  );
};
