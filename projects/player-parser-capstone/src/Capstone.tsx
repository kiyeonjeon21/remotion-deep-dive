import { Player, type PlayerRef } from "@remotion/player";
import { useMemo, useRef, useState } from "react";
import { CapstoneComposition, type CapstoneProps } from "./CapstoneComposition";

const THEMES: { name: string; from: string; to: string }[] = [
  { name: "Ocean", from: "#1a4d6e", to: "#2d3748" },
  { name: "Sunset", from: "#742a2a", to: "#553c9a" },
  { name: "Forest", from: "#1a4d2e", to: "#1a365d" },
  { name: "Cyber", from: "#0a0a0a", to: "#742a2a" },
];

const FPS = 30;

const shellQuote = (value: string): string => `'${value.replace(/'/g, "'\\''")}'`;

// ──────────────────────────────────────────────────────
// Lambda cost estimate (Phase 4 estimatePrice — simplified clientside version)
// ──────────────────────────────────────────────────────
function estimateLambdaCost(opts: {
  durationSeconds: number;
  framesPerLambda: number;
  memoryMb: number;
  resolution: "1080p" | "4K";
}): { chunks: number; estimatedSeconds: number; cost: number } {
  const totalFrames = opts.durationSeconds * FPS;
  const chunks = Math.ceil(totalFrames / opts.framesPerLambda);
  // 4K ~4× the per-frame time of 1080p
  const secondsPerFrame = opts.resolution === "4K" ? 0.06 : 0.015;
  const estimatedSeconds = (totalFrames / chunks) * secondsPerFrame;
  // AWS Lambda: $0.0000166667 per GB-second (us-east-1)
  const gbSeconds = (opts.memoryMb / 1024) * estimatedSeconds * chunks;
  const cost = gbSeconds * 0.0000166667;
  // + invocation cost (negligible)
  return { chunks, estimatedSeconds, cost };
}

export const Capstone: React.FC = () => {
  const [title, setTitle] = useState("Phase 6 — Capstone");
  const [subtitle, setSubtitle] = useState("All Phase 1–5 patterns combined");
  const [themeIdx, setThemeIdx] = useState(0);
  const [durationSeconds, setDurationSeconds] = useState(15);
  const playerRef = useRef<PlayerRef>(null);

  const theme = THEMES[themeIdx];
  const inputProps: CapstoneProps = useMemo(
    () => ({
      title,
      subtitle,
      themeFrom: theme.from,
      themeTo: theme.to,
      chapterRatios: [3, 2, 2, 1],
    }),
    [title, subtitle, theme],
  );

  const totalFrames = durationSeconds * FPS;

  // Lambda cost estimate (4 scenarios)
  const costs = useMemo(
    () => ({
      "1080p / fpl=50": estimateLambdaCost({
        durationSeconds,
        framesPerLambda: 50,
        memoryMb: 2048,
        resolution: "1080p",
      }),
      "1080p / fpl=8 (default)": estimateLambdaCost({
        durationSeconds,
        framesPerLambda: 8,
        memoryMb: 2048,
        resolution: "1080p",
      }),
      "4K / fpl=50": estimateLambdaCost({
        durationSeconds,
        framesPerLambda: 50,
        memoryMb: 3008,
        resolution: "4K",
      }),
    }),
    [durationSeconds],
  );

  // Actual Node render command
  const renderCmd = useMemo(() => {
    const propsJson = JSON.stringify(inputProps);
    return `cd projects/player-parser-capstone && \\
bun x remotion render src/remotion-entry.ts Capstone out/capstone.mp4 \\
  --props=${shellQuote(propsJson)}`;
  }, [inputProps]);

  return (
    <div
      style={{
        maxWidth: 1100,
        margin: "0 auto",
        padding: 24,
        fontFamily: "system-ui",
        color: "white",
        background: "#0a0a0a",
        minHeight: "100vh",
      }}
    >
      <h1 style={{ fontSize: 24, marginBottom: 4 }}>Phase 6 — Capstone (Mini SaaS)</h1>
      <p style={{ color: "#888", marginBottom: 24, fontFamily: "monospace" }}>
        Phase 1 (Composition + calculateMetadata) · Phase 3 (Player + custom controls) · Phase 4 (Lambda cost) · Phase 5 (web-renderer options)
      </p>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 24 }}>
        {/* ════════════ Form ════════════ */}
        <div>
          <h2 style={{ fontSize: 16, color: "#4fd1c5", marginBottom: 12 }}>1. Input</h2>

          <label style={{ display: "block", marginBottom: 12 }}>
            <div style={{ color: "#888", fontSize: 12, marginBottom: 4, fontFamily: "monospace" }}>
              title
            </div>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              style={{
                width: "100%",
                padding: 8,
                background: "#222",
                border: "1px solid #444",
                color: "white",
                fontFamily: "monospace",
              }}
            />
          </label>

          <label style={{ display: "block", marginBottom: 12 }}>
            <div style={{ color: "#888", fontSize: 12, marginBottom: 4, fontFamily: "monospace" }}>
              subtitle
            </div>
            <input
              value={subtitle}
              onChange={(e) => setSubtitle(e.target.value)}
              style={{
                width: "100%",
                padding: 8,
                background: "#222",
                border: "1px solid #444",
                color: "white",
                fontFamily: "monospace",
              }}
            />
          </label>

          <div style={{ marginBottom: 12 }}>
            <div style={{ color: "#888", fontSize: 12, marginBottom: 4, fontFamily: "monospace" }}>
              theme
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              {THEMES.map((t, i) => (
                <button
                  key={t.name}
                  onClick={() => setThemeIdx(i)}
                  style={{
                    flex: 1,
                    padding: 12,
                    background: `linear-gradient(135deg, ${t.from} 0%, ${t.to} 100%)`,
                    border: i === themeIdx ? "2px solid white" : "2px solid transparent",
                    color: "white",
                    cursor: "pointer",
                    fontFamily: "monospace",
                    fontSize: 12,
                  }}
                >
                  {t.name}
                </button>
              ))}
            </div>
          </div>

          <label style={{ display: "block", marginBottom: 12 }}>
            <div style={{ color: "#888", fontSize: 12, marginBottom: 4, fontFamily: "monospace" }}>
              duration: {durationSeconds}s ({totalFrames} frames)
            </div>
            <input
              type="range"
              min={5}
              max={60}
              value={durationSeconds}
              onChange={(e) => setDurationSeconds(Number(e.target.value))}
              style={{ width: "100%" }}
            />
          </label>
        </div>

        {/* ════════════ Player preview ════════════ */}
        <div>
          <h2 style={{ fontSize: 16, color: "#4fd1c5", marginBottom: 12 }}>
            2. Preview (Phase 3 Player + Phase 1 Composition)
          </h2>
          <div style={{ position: "relative", aspectRatio: "16/9", background: "black" }}>
            <Player
              ref={playerRef}
              component={CapstoneComposition}
              inputProps={inputProps}
              durationInFrames={totalFrames}
              fps={FPS}
              compositionWidth={1280}
              compositionHeight={720}
              style={{ width: "100%", height: "100%" }}
              controls
              loop
            />
          </div>
        </div>
      </div>

      {/* ════════════ Cost estimate ════════════ */}
      <h2 style={{ fontSize: 16, color: "#4fd1c5", marginTop: 32, marginBottom: 12 }}>
        3. Lambda cost estimate (Phase 4)
      </h2>
      <table
        style={{
          width: "100%",
          fontFamily: "monospace",
          fontSize: 14,
          borderCollapse: "collapse",
        }}
      >
        <thead>
          <tr style={{ borderBottom: "1px solid #333", color: "#888" }}>
            <th style={{ textAlign: "left", padding: 8 }}>Scenario</th>
            <th style={{ textAlign: "right", padding: 8 }}>chunks</th>
            <th style={{ textAlign: "right", padding: 8 }}>per chunk</th>
            <th style={{ textAlign: "right", padding: 8 }}>Cost (USD)</th>
          </tr>
        </thead>
        <tbody>
          {Object.entries(costs).map(([label, c]) => (
            <tr key={label} style={{ borderBottom: "1px solid #222" }}>
              <td style={{ padding: 8 }}>{label}</td>
              <td style={{ padding: 8, textAlign: "right" }}>{c.chunks}</td>
              <td style={{ padding: 8, textAlign: "right" }}>{c.estimatedSeconds.toFixed(1)}s</td>
              <td style={{ padding: 8, textAlign: "right", color: "#4fd1c5" }}>
                ${c.cost.toFixed(4)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* ════════════ Render command ════════════ */}
      <h2 style={{ fontSize: 16, color: "#4fd1c5", marginTop: 32, marginBottom: 12 }}>
        4. Real render (Phase 2)
      </h2>
      <p style={{ color: "#888", fontSize: 13, marginBottom: 8 }}>
        From the repo root, render this preview as mp4:
      </p>
      <pre
        style={{
          background: "#000",
          padding: 16,
          border: "1px solid #333",
          color: "#a0aec0",
          fontFamily: "monospace",
          fontSize: 12,
          overflow: "auto",
          whiteSpace: "pre-wrap",
          wordBreak: "break-all",
        }}
      >
        {renderCmd}
      </pre>

      <p style={{ color: "#666", fontSize: 12, marginTop: 16 }}>
        ◆ Short videos (≤30s): Node renderMedia is fast (no cold start)
        <br />
        ◆ Long videos (≥1 min) or 4K: Lambda distribution is efficient
        <br />
        ◆ Free / fast preview: web-renderer (Phase 5)—client-side encoding only
      </p>
    </div>
  );
};
