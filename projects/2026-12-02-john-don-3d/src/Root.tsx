import { Composition } from "remotion";
import { JohnDon3D, DURATION } from "./JohnDon3D";
export const RemotionRoot: React.FC = () => <Composition id="JohnDon3D" component={JohnDon3D} durationInFrames={DURATION} fps={30} width={1080} height={1920} />;
