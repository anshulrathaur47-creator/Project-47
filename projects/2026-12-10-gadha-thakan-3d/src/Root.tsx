import { Composition } from "remotion";
import { Gadha, DURATION } from "./Gadha";

export const RemotionRoot: React.FC = () => (
  <Composition id="Gadha" component={Gadha} durationInFrames={DURATION} fps={30} width={1440} height={2560} />
);
