import { Composition } from "remotion";
import { Train, DURATION } from "./Train";
export const RemotionRoot: React.FC = () => <Composition id="Train" component={Train} durationInFrames={DURATION} fps={30} width={1440} height={2560} />;
