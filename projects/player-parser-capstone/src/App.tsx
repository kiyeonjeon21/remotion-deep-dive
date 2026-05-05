import { useState } from "react";
import { Capstone } from "./Capstone";
import { EmbeddedEditor } from "./EmbeddedEditor";
import { MediaParserDemo } from "./MediaParserDemo";

type Page = "phase-3-player" | "phase-5-parser" | "phase-6-capstone";

function App() {
  const [page, setPage] = useState<Page>("phase-3-player");

  return (
    <>
      <nav
        style={{
          position: "fixed",
          top: 0,
          left: 0,
          right: 0,
          background: "#000",
          padding: 12,
          display: "flex",
          gap: 16,
          zIndex: 1000,
          borderBottom: "1px solid #333",
        }}
      >
        <button
          onClick={() => setPage("phase-3-player")}
          style={{
            background: page === "phase-3-player" ? "#4fd1c5" : "#222",
            color: page === "phase-3-player" ? "black" : "white",
            border: "none",
            padding: "6px 12px",
            cursor: "pointer",
            fontFamily: "monospace",
            fontSize: 14,
          }}
        >
          Phase 3 — Player + Custom Controls
        </button>
        <button
          onClick={() => setPage("phase-5-parser")}
          style={{
            background: page === "phase-5-parser" ? "#4fd1c5" : "#222",
            color: page === "phase-5-parser" ? "black" : "white",
            border: "none",
            padding: "6px 12px",
            cursor: "pointer",
            fontFamily: "monospace",
            fontSize: 14,
          }}
        >
          Phase 5 — media-parser
        </button>
        <button
          onClick={() => setPage("phase-6-capstone")}
          style={{
            background: page === "phase-6-capstone" ? "#f6ad55" : "#222",
            color: page === "phase-6-capstone" ? "black" : "white",
            border: "none",
            padding: "6px 12px",
            cursor: "pointer",
            fontFamily: "monospace",
            fontSize: 14,
          }}
        >
          Phase 6 — Capstone
        </button>
      </nav>
      <div style={{ paddingTop: 50 }}>
        {page === "phase-3-player" && <EmbeddedEditor />}
        {page === "phase-5-parser" && <MediaParserDemo />}
        {page === "phase-6-capstone" && <Capstone />}
      </div>
    </>
  );
}

export default App;
