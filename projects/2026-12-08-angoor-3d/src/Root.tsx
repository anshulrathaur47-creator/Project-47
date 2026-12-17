import { Composition } from "remotion";
import { Angoor, DURATION } from "./Angoor";

export const RemotionRoot: React.FC = () => (
  <Composition id="Angoor" component={Angoor} durationInFrames={DURATION} fps={30} width={1440} height={2560} />
);
