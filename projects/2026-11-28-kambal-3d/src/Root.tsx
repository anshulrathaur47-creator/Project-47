import { Composition } from "remotion";
import { Kambal3D, DURATION } from "./Kambal3D";
export const RemotionRoot: React.FC = () => (
  <Composition id="Kambal3D" component={Kambal3D} durationInFrames={DURATION} fps={30} width={1080} height={1920} />
);
