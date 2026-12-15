import { Composition } from "remotion";
import { TobaToba, DURATION } from "./TobaToba";
export const RemotionRoot: React.FC = () => <Composition id="TobaToba" component={TobaToba} durationInFrames={DURATION} fps={30} width={1080} height={1920} />;
