import { parseMedia } from "@remotion/media-parser";
import { useCallback, useState, type ReactNode } from "react";

type ParsedMeta = {
  videoCodec: string | null;
  audioCodec: string | null;
  dimensions: { width: number; height: number } | null;
  durationInSeconds: number | null;
  fps: number | null;
  sampleRate: number | null;
  numberOfAudioChannels: number | null;
  size: number | null;
  isHdr: boolean | null;
  rotation: number | null;
  mimeType: string | null;
  parseProgress: number; // 0~1
  elapsed: number;
};

const initial: ParsedMeta = {
  videoCodec: null,
  audioCodec: null,
  dimensions: null,
  durationInSeconds: null,
  fps: null,
  sampleRate: null,
  numberOfAudioChannels: null,
  size: null,
  isHdr: null,
  rotation: null,
  mimeType: null,
  parseProgress: 0,
  elapsed: 0,
};

const formatBytes = (bytes: number) => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
};

const Row = ({ label, value }: { label: string; value: ReactNode }) => (
  <div
    style={{
      display: "flex",
      gap: 16,
      padding: "8px 0",
      borderBottom: "1px solid #222",
    }}
  >
    <div style={{ width: 220, color: "#888" }}>{label}</div>
    <div style={{ color: value === null || value === undefined ? "#444" : "white" }}>
      {value === null || value === undefined ? "(waiting...)" : value}
    </div>
  </div>
);

export const MediaParserDemo: React.FC = () => {
  const [meta, setMeta] = useState<ParsedMeta>(initial);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleFile = useCallback(async (file: File) => {
    setError(null);
    setBusy(true);
    setMeta(initial);
    const t0 = performance.now();

    try {
      // ╔════════════════════════════════════════════════╗
      // ║ Phase 5 Day 1 — parseMedia callback pattern ║
      // ╚════════════════════════════════════════════════╝
      await parseMedia({
        src: file,
        acknowledgeRemotionLicense: true,
        onVideoCodec: (videoCodec) =>
          setMeta((m) => ({ ...m, videoCodec, elapsed: performance.now() - t0 })),
        onAudioCodec: (audioCodec) =>
          setMeta((m) => ({ ...m, audioCodec, elapsed: performance.now() - t0 })),
        onDimensions: (dimensions) =>
          setMeta((m) => ({ ...m, dimensions, elapsed: performance.now() - t0 })),
        onDurationInSeconds: (durationInSeconds) =>
          setMeta((m) => ({
            ...m,
            durationInSeconds,
            elapsed: performance.now() - t0,
          })),
        onFps: (fps) =>
          setMeta((m) => ({ ...m, fps, elapsed: performance.now() - t0 })),
        onSampleRate: (sampleRate) =>
          setMeta((m) => ({ ...m, sampleRate, elapsed: performance.now() - t0 })),
        onNumberOfAudioChannels: (numberOfAudioChannels) =>
          setMeta((m) => ({
            ...m,
            numberOfAudioChannels,
            elapsed: performance.now() - t0,
          })),
        onSize: (size) =>
          setMeta((m) => ({ ...m, size, elapsed: performance.now() - t0 })),
        onIsHdr: (isHdr) =>
          setMeta((m) => ({ ...m, isHdr, elapsed: performance.now() - t0 })),
        onRotation: (rotation) =>
          setMeta((m) => ({ ...m, rotation, elapsed: performance.now() - t0 })),
        onMimeType: (mimeType) =>
          setMeta((m) => ({ ...m, mimeType, elapsed: performance.now() - t0 })),
        onParseProgress: ({ percentage }) =>
          setMeta((m) => ({
            ...m,
            parseProgress: percentage ?? 0,
            elapsed: performance.now() - t0,
          })),
      });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }, []);

  return (
    <div
      style={{
        maxWidth: 720,
        margin: "0 auto",
        padding: 24,
        fontFamily: "monospace",
        color: "white",
        background: "#0a0a0a",
        minHeight: "100vh",
      }}
    >
      <h1 style={{ fontSize: 24, marginBottom: 4 }}>
        Phase 5 — media-parser callback demo
      </h1>
      <p style={{ color: "#888", marginBottom: 24 }}>
        Pick mp4/webm/mov → metadata appears in discovery order (per callback timing)
      </p>

      <input
        type="file"
        accept="video/*,audio/*"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handleFile(f);
        }}
        disabled={busy}
        style={{
          display: "block",
          marginBottom: 24,
          padding: 12,
          background: "#222",
          border: "1px dashed #555",
          color: "white",
          width: "100%",
          cursor: busy ? "not-allowed" : "pointer",
        }}
      />

      {error && (
        <div
          style={{
            background: "#742a2a",
            padding: 12,
            borderRadius: 4,
            marginBottom: 16,
          }}
        >
          {error}
        </div>
      )}

      <div>
        <Row label="MIME type" value={meta.mimeType} />
        <Row label="Size" value={meta.size !== null ? formatBytes(meta.size) : null} />
        <Row label="Video codec" value={meta.videoCodec} />
        <Row label="Audio codec" value={meta.audioCodec} />
        <Row
          label="Dimensions"
          value={
            meta.dimensions
              ? `${meta.dimensions.width} × ${meta.dimensions.height}`
              : null
          }
        />
        <Row label="Rotation" value={meta.rotation !== null ? `${meta.rotation}°` : null} />
        <Row label="HDR" value={meta.isHdr === null ? null : meta.isHdr ? "Yes" : "No"} />
        <Row
          label="Duration"
          value={
            meta.durationInSeconds !== null
              ? `${meta.durationInSeconds.toFixed(2)}s`
              : null
          }
        />
        <Row label="FPS" value={meta.fps !== null ? meta.fps.toFixed(2) : null} />
        <Row
          label="Sample rate"
          value={meta.sampleRate !== null ? `${meta.sampleRate} Hz` : null}
        />
        <Row label="Audio channels" value={meta.numberOfAudioChannels} />
        <Row
          label="Parse progress"
          value={`${Math.floor(meta.parseProgress * 100)}%`}
        />
        <Row label="Elapsed" value={`${meta.elapsed.toFixed(0)}ms`} />
      </div>

      <div style={{ marginTop: 32, color: "#666", fontSize: 12 }}>
        ◆ Callbacks fire as facts are discovered (during parse) → MIME/dimensions first; duration/fps arrive later<br />
        ◆ Large files (1GB+) use byte-range partial reads for metadata → no full download
      </div>
    </div>
  );
};
