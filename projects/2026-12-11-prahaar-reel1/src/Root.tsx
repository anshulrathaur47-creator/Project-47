import { Composition } from "remotion";
import { Prahaar, DURATION, RES } from "./Prahaar";

export const RemotionRoot: React.FC = () => (
  <Composition id="Prahaar" component={Prahaar} durationInFrames={DURATION} fps={30} width={Math.round(1080 * RES)} height={Math.round(1920 * RES)} />
);
