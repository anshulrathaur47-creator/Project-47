import { Composition } from "remotion";
import { Dora3D, DURATION } from "./Dora3D";
export const RemotionRoot: React.FC = () => <Composition id="Dora3D" component={Dora3D} durationInFrames={DURATION} fps={30} width={1080} height={1920} />;
