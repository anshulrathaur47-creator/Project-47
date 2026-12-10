import { Composition } from "remotion";
import { END, FPS, Invite } from "./Invite";

export const RemotionRoot: React.FC = () => (
  <Composition id="Invite" component={Invite} durationInFrames={Math.round(END * FPS)} fps={FPS} width={1080} height={1920} />
);
