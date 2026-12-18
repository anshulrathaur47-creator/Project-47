import { Composition } from "remotion";
import { Muse, DURATION } from "./Muse";
export const RemotionRoot: React.FC = () => <Composition id="Muse" component={Muse} durationInFrames={DURATION} fps={30} width={1080} height={1920} />;
