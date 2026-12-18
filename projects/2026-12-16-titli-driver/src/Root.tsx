import { Composition } from "remotion";
import { Titli, DURATION } from "./Titli";
export const RemotionRoot: React.FC = () => <Composition id="Titli" component={Titli} durationInFrames={DURATION} fps={30} width={1080} height={1920} />;
