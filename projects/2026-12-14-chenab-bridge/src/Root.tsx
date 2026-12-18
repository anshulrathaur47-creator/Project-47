import { Composition } from "remotion";
import { Chenab, DURATION } from "./Chenab";
export const RemotionRoot: React.FC = () => <Composition id="Chenab" component={Chenab} durationInFrames={DURATION} fps={30} width={1080} height={1920} />;
