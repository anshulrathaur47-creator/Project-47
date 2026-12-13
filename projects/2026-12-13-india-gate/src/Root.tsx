import { Composition } from "remotion";
import { Gate, DURATION } from "./Gate";
export const RemotionRoot: React.FC = () => <Composition id="Gate" component={Gate} durationInFrames={DURATION} fps={30} width={1440} height={2560} />;
