import { Composition } from "remotion";
import { Crash, DURATION, RES } from "./Crash";

export const RemotionRoot: React.FC = () => (
  <Composition id="Crash" component={Crash} durationInFrames={DURATION} fps={30} width={Math.round(1080 * RES)} height={Math.round(1920 * RES)} />
);
