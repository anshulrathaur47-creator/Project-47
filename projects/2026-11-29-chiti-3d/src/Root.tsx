import { Composition } from "remotion";
import { Chiti3D, DURATION } from "./Chiti3D";
export const RemotionRoot: React.FC = () => (
  <Composition id="Chiti3D" component={Chiti3D} durationInFrames={DURATION} fps={30} width={1080} height={1920} />
);
