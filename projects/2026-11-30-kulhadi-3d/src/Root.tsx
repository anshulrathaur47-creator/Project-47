import { Composition } from "remotion";
import { Kulhadi3D, DURATION } from "./Kulhadi3D";
export const RemotionRoot: React.FC = () => (
  <Composition id="Kulhadi3D" component={Kulhadi3D} durationInFrames={DURATION} fps={30} width={1080} height={1920} />
);
