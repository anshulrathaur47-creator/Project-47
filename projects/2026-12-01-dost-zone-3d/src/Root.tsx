import { Composition } from "remotion";
import { DostZone3D, DURATION } from "./DostZone3D";
export const RemotionRoot: React.FC = () => <Composition id="DostZone3D" component={DostZone3D} durationInFrames={DURATION} fps={30} width={1080} height={1920} />;
