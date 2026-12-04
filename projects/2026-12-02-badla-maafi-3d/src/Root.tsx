import { Composition } from "remotion";
import { BadlaMaafi3D, DURATION } from "./BadlaMaafi3D";
export const RemotionRoot: React.FC = () => <Composition id="BadlaMaafi3D" component={BadlaMaafi3D} durationInFrames={DURATION} fps={30} width={1080} height={1920} />;
