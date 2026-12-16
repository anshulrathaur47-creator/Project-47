import { Composition } from "remotion";
import { Bauna, DURATION } from "./Bauna";
export const RemotionRoot: React.FC = () => <Composition id="Bauna" component={Bauna} durationInFrames={DURATION} fps={30} width={1080} height={1920} />;
