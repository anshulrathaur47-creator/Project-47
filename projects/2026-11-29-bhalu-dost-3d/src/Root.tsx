import { Composition } from "remotion";
import { Bhalu3D, DURATION } from "./Bhalu3D";
export const RemotionRoot: React.FC = () => (
  <Composition id="Bhalu3D" component={Bhalu3D} durationInFrames={DURATION} fps={30} width={1080} height={1920} />
);
