import { Composition } from "remotion";
import { Kaliya3D, DURATION } from "./Kaliya3D";
export const RemotionRoot: React.FC = () => <Composition id="Kaliya3D" component={Kaliya3D} durationInFrames={DURATION} fps={30} width={1080} height={1920} />;
