import { Composition } from "remotion";
import { Raju, DURATION } from "./Raju";
export const RemotionRoot: React.FC = () => <Composition id="Raju" component={Raju} durationInFrames={DURATION} fps={30} width={1440} height={2560} />;
