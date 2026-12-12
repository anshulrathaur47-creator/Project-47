import { Composition } from "remotion";
import { Nobita, DURATION } from "./Nobita";

export const RemotionRoot: React.FC = () => (
  <Composition id="Nobita" component={Nobita} durationInFrames={DURATION} fps={30} width={1440} height={2560} />
);
