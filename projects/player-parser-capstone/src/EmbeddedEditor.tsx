import { Player, type PlayerRef } from "@remotion/player";
import { useCallback, useEffect, useRef, useState } from "react";
import { MyComp } from "./MyComp";

const CHAPTERS = [
  { label: "Intro", color: "#1a365d" },
  { label: "Setup", color: "#553c9a" },
  { label: "Demo", color: "#742a2a" },
  { label: "Outro", color: "#1a4d2e" },
];

const FPS = 30;
const CHAPTER_FRAMES = 60;
const TOTAL_FRAMES = CHAPTERS.length * CHAPTER_FRAMES;

export const EmbeddedEditor: React.FC = () => {
  const playerRef = useRef<PlayerRef>(null);
  const [frame, setFrame] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);

  // Subscribe to Player frameUpdate → sync React state
  useEffect(() => {
    const player = playerRef.current;
    if (!player) return;

    const onFrameUpdate = (e: { detail: { frame: number } }) => {
      setFrame(e.detail.frame);
    };
    const onPlay = () => setIsPlaying(true);
    const onPause = () => setIsPlaying(false);

    // PlayerEmitter dispatchFrameUpdate every frame (as in use-playback.ts)
    player.addEventListener("frameupdate", onFrameUpdate);
    player.addEventListener("play", onPlay);
    player.addEventListener("pause", onPause);

    return () => {
      player.removeEventListener("frameupdate", onFrameUpdate);
      player.removeEventListener("play", onPlay);
      player.removeEventListener("pause", onPause);
    };
  }, []);

  // Media keys
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const player = playerRef.current;
      if (!player) return;
      if (
        document.activeElement?.tagName === "INPUT" ||
        document.activeElement?.tagName === "TEXTAREA"
      )
        return;

      if (e.code === "Space") {
        e.preventDefault();
        player.toggle();
      } else if (e.code === "ArrowLeft") {
        e.preventDefault();
        player.seekTo(Math.max(0, player.getCurrentFrame() - (e.shiftKey ? 30 : 1)));
      } else if (e.code === "ArrowRight") {
        e.preventDefault();
        player.seekTo(
          Math.min(TOTAL_FRAMES - 1, player.getCurrentFrame() + (e.shiftKey ? 30 : 1)),
        );
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const seekToChapter = useCallback((idx: number) => {
    playerRef.current?.seekTo(idx * CHAPTER_FRAMES);
  }, []);

  const togglePlay = useCallback(() => {
    playerRef.current?.toggle();
  }, []);

  // Current chapter from frame
  const currentChapter = Math.floor(frame / CHAPTER_FRAMES);
  const seconds = (frame / FPS).toFixed(1);
  const totalSeconds = (TOTAL_FRAMES / FPS).toFixed(1);

  return (
    <div
      style={{
        maxWidth: 960,
        margin: "0 auto",
        padding: 24,
        fontFamily: "system-ui",
        color: "white",
        background: "#0a0a0a",
        minHeight: "100vh",
      }}
    >
      <h1 style={{ fontSize: 24, marginBottom: 8 }}>
        Phase 3 Mini — Embedded Editor
      </h1>
      <p style={{ color: "#888", marginBottom: 16, fontFamily: "monospace" }}>
        Player + custom controls. Space: play/pause · ← →: 1f · Shift + ← →: 30f
      </p>

      {/* Embedded Player */}
      <div style={{ position: "relative", aspectRatio: "16/9", background: "black" }}>
        <Player
          ref={playerRef}
          component={MyComp}
          inputProps={{ chapters: CHAPTERS }}
          durationInFrames={TOTAL_FRAMES}
          fps={FPS}
          compositionWidth={1280}
          compositionHeight={720}
          style={{ width: "100%", height: "100%" }}
          // controls={false} → custom controls below
          loop
          clickToPlay={false}
        />
      </div>

      {/* Custom controls */}
      <div style={{ marginTop: 16 }}>
        {/* Progress bar + chapter markers */}
        <div
          style={{
            position: "relative",
            height: 24,
            background: "#222",
            borderRadius: 4,
            marginBottom: 8,
            cursor: "pointer",
          }}
          onClick={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const ratio = (e.clientX - rect.left) / rect.width;
            playerRef.current?.seekTo(Math.floor(ratio * TOTAL_FRAMES));
          }}
        >
          {/* Progress fill */}
          <div
            style={{
              position: "absolute",
              left: 0,
              top: 0,
              bottom: 0,
              width: `${(frame / TOTAL_FRAMES) * 100}%`,
              background: "#4fd1c5",
              borderRadius: 4,
            }}
          />
          {/* Chapter ticks */}
          {CHAPTERS.map((c, i) => (
            <div
              key={c.label}
              style={{
                position: "absolute",
                left: `${(i / CHAPTERS.length) * 100}%`,
                top: 0,
                bottom: 0,
                width: 2,
                background: i === currentChapter ? "white" : "#888",
              }}
            />
          ))}
        </div>

        {/* Play/pause + time */}
        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <button
            onClick={togglePlay}
            style={{
              padding: "8px 16px",
              background: "#4fd1c5",
              border: "none",
              borderRadius: 4,
              color: "black",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            {isPlaying ? "Pause" : "Play"}
          </button>
          <div style={{ fontFamily: "monospace", fontSize: 14, color: "#888" }}>
            frame {frame} / {TOTAL_FRAMES} · {seconds}s / {totalSeconds}s ·
            chapter {currentChapter + 1}/{CHAPTERS.length}
          </div>
        </div>

        {/* Chapter jump */}
        <div style={{ marginTop: 16, display: "flex", gap: 8 }}>
          {CHAPTERS.map((c, i) => (
            <button
              key={c.label}
              onClick={() => seekToChapter(i)}
              style={{
                padding: "6px 12px",
                background: i === currentChapter ? c.color : "#222",
                border: `1px solid ${i === currentChapter ? "white" : "#444"}`,
                borderRadius: 4,
                color: "white",
                fontFamily: "monospace",
                cursor: "pointer",
                fontSize: 14,
              }}
            >
              {i + 1}. {c.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
