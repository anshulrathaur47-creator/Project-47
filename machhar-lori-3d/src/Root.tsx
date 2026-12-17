import { Composition } from "remotion";
import { MachharLori, DURATION } from "./MachharLori";
export const RemotionRoot: React.FC = () => <Composition id="MachharLori" component={MachharLori} durationInFrames={DURATION} fps={30} width={1080} height={1920} />;
