import { Composition } from "remotion";
import { Prahaar, DURATION } from "./Prahaar";
export const RemotionRoot: React.FC = () => <Composition id="Prahaar" component={Prahaar} durationInFrames={DURATION} fps={30} width={1080} height={1920} />;
