import { Composition } from "remotion";
import { DURATION, FPS, Notebook } from "./Notebook";
export const RemotionRoot: React.FC = () => (
  <Composition id="Notebook" component={Notebook} durationInFrames={DURATION} fps={FPS} width={1080} height={1920} />
);
