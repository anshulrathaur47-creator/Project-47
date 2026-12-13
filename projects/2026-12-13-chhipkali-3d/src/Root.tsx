import { Composition } from "remotion";
import { Chhipkali, DURATION } from "./Chhipkali";
export const RemotionRoot: React.FC = () => <Composition id="Chhipkali" component={Chhipkali} durationInFrames={DURATION} fps={30} width={1080} height={1920} />;
