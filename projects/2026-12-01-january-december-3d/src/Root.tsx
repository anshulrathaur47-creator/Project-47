import { Composition } from "remotion";
import { JanDec3D, DURATION } from "./JanDec3D";
export const RemotionRoot: React.FC = () => <Composition id="JanDec3D" component={JanDec3D} durationInFrames={DURATION} fps={30} width={1080} height={1920} />;
