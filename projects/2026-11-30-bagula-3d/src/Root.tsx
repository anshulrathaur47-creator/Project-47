import { Composition } from "remotion";
import { Bagula3D, DURATION } from "./Bagula3D";
export const RemotionRoot: React.FC = () => (
  <Composition id="Bagula3D" component={Bagula3D} durationInFrames={DURATION} fps={30} width={1080} height={1920} />
);
