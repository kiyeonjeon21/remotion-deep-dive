import { Composition } from "remotion";
import { CapstoneComposition, type CapstoneProps } from "./CapstoneComposition";

const FPS = 30;

const defaultCapstoneProps: CapstoneProps = {
  title: "Phase 6 — Capstone",
  subtitle: "All Phase 1–5 patterns combined",
  themeFrom: "#1a4d6e",
  themeTo: "#2d3748",
  chapterRatios: [3, 2, 2, 1],
};

export const RemotionRoot: React.FC = () => {
  return (
    <Composition
      id="Capstone"
      component={CapstoneComposition}
      durationInFrames={15 * FPS}
      fps={FPS}
      width={1280}
      height={720}
      defaultProps={defaultCapstoneProps}
    />
  );
};
