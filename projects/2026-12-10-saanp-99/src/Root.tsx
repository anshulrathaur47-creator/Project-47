import { Composition } from "remotion";
import { Saanp, DURATION } from "./Saanp";
export const RemotionRoot: React.FC = () => <Composition id="Saanp" component={Saanp} durationInFrames={DURATION} fps={30} width={1080} height={1920} />;
