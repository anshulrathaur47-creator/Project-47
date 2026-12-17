import { Composition } from "remotion";
import { Kalia, DURATION } from "./Kalia";

export const RemotionRoot: React.FC = () => (
  <Composition id="Kalia" component={Kalia} durationInFrames={DURATION} fps={30} width={2160} height={3840} />
);
