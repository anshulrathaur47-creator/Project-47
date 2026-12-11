import { Composition } from "remotion";
import { Khargosh, DURATION } from "./Khargosh";
export const RemotionRoot: React.FC = () => <Composition id="Khargosh" component={Khargosh} durationInFrames={DURATION} fps={30} width={1440} height={2560} />;
