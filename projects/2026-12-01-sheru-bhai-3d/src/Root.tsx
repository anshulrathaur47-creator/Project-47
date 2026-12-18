import { Composition } from "remotion";
import { SheruBhai3D, DURATION } from "./SheruBhai3D";
export const RemotionRoot: React.FC = () => <Composition id="SheruBhai3D" component={SheruBhai3D} durationInFrames={DURATION} fps={30} width={1080} height={1920} />;
