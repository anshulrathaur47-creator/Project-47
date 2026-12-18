import { Composition } from "remotion";
import { Nahana, DURATION } from "./Nahana";
export const RemotionRoot: React.FC = () => <Composition id="Nahana" component={Nahana} durationInFrames={DURATION} fps={30} width={1080} height={1920} />;
