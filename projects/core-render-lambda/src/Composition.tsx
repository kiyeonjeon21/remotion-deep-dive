import {AbsoluteFill, useCurrentFrame, interpolate, delayRender, continueRender} from "remotion";
import {useEffect, useState} from "react";

// Safe async — cleanup included (Strict Mode safe)
const SafeAsync = () => {
  const [data, setData] = useState<string | null>(null);

  useEffect(() => {
    const handle = delayRender("safe-fetch");
    const t = setTimeout(() => {
      setData("loaded after 1s");
      continueRender(handle);
    }, 1000);
    return () => {
      clearTimeout(t);
      continueRender(handle);
    };
  }, []);

  return (
    <div style={{color: "lime", fontSize: 32, fontFamily: "monospace"}}>
      {data ?? "(loading...)"}
    </div>
  );
};

const FadingTitle = () => {
  const frame = useCurrentFrame();
  const opacity = interpolate(frame, [0, 30], [0, 1], {
    extrapolateRight: "clamp",
  });

  return (
    <div style={{
      color: "white",
      fontSize: 48,
      fontFamily: "system-ui",
      opacity,
    }}>
      Phase 1 — Core React model
    </div>
  );
};

export const MyComposition = () => {
  return (
    <AbsoluteFill style={{
      background: "#1a1a1a",
      padding: 60,
      gap: 24,
      justifyContent: "center",
    }}>
      <FadingTitle />
      <SafeAsync />
    </AbsoluteFill>
  );
};
