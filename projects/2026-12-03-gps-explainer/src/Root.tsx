import { Composition } from "remotion";
import { GPS3D, DURATION } from "./GPS3D";
export const RemotionRoot: React.FC = () => <Composition id="GPS3D" component={GPS3D} durationInFrames={DURATION} fps={30} width={1080} height={1920} />;
