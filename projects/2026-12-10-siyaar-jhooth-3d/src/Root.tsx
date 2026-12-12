import { Composition } from "remotion";
import { Siyaar, DURATION } from "./Siyaar";
export const RemotionRoot: React.FC = () => <Composition id="Siyaar" component={Siyaar} durationInFrames={DURATION} fps={30} width={1080} height={1920} />;
