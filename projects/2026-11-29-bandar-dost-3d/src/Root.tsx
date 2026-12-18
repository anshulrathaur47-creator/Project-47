import { Composition } from "remotion";
import { Bandar3D, DURATION } from "./Bandar3D";
export const RemotionRoot: React.FC = () => (
  <Composition id="Bandar3D" component={Bandar3D} durationInFrames={DURATION} fps={30} width={1080} height={1920} />
);
