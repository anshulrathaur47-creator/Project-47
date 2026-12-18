import { Composition } from "remotion";
import { MuseYT, DURATION } from "./MuseYT";
export const RemotionRoot: React.FC = () => <Composition id="MuseYT" component={MuseYT} durationInFrames={DURATION} fps={30} width={1920} height={1080} />;
