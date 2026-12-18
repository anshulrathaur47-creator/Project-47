import { Composition } from "remotion";
import { Lakha3D, DURATION } from "./Lakha3D";
export const RemotionRoot: React.FC = () => <Composition id="Lakha3D" component={Lakha3D} durationInFrames={DURATION} fps={30} width={1080} height={1920} />;
