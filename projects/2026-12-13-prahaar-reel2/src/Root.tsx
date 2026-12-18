import { Composition } from "remotion";
import { END, FPS, Prahaar } from "./Prahaar";

export const RemotionRoot: React.FC = () => (
  <Composition id="Prahaar" component={Prahaar} durationInFrames={Math.floor(END * FPS)} fps={FPS} width={1080} height={1920} />
);
