import { Composition } from "remotion";
import { Cartoon, DURATION } from "./Cartoon";

export const RemotionRoot: React.FC = () => (
  <Composition id="Cartoon" component={Cartoon} durationInFrames={Math.round(DURATION * 30)} fps={30} width={1080} height={1920} />
);
