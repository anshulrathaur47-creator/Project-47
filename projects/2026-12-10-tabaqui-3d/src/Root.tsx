import { Composition } from "remotion";
import { Tabaqui, DURATION } from "./Tabaqui";
export const RemotionRoot: React.FC = () => <Composition id="Tabaqui" component={Tabaqui} durationInFrames={DURATION} fps={30} width={1080} height={1920} />;
