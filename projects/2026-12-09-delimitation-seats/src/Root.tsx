import { Composition } from "remotion";
import { Seats3D, DURATION, RES } from "./Seats3D";

export const RemotionRoot: React.FC = () => (
  <Composition id="Seats3D" component={Seats3D} durationInFrames={DURATION} fps={30} width={Math.round(1080 * RES)} height={Math.round(1920 * RES)} />
);
