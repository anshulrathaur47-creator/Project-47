import { Composition } from "remotion";
import { Zubaan3D, DURATION } from "./Zubaan3D";
export const RemotionRoot: React.FC = () => <Composition id="Zubaan3D" component={Zubaan3D} durationInFrames={DURATION} fps={30} width={1080} height={1920} />;
