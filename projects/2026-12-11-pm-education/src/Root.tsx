import { Composition } from "remotion";
import { PMEdu, DURATION } from "./PMEdu";
export const RemotionRoot: React.FC = () => <Composition id="PMEdu" component={PMEdu} durationInFrames={DURATION} fps={30} width={1440} height={2560} />;
