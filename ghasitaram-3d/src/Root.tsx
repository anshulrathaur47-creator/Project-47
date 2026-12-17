import { Composition } from "remotion";
import { Ghasitaram, DURATION } from "./Ghasitaram";
export const RemotionRoot: React.FC = () => (<>
  <Composition id="Ghasitaram" component={Ghasitaram} durationInFrames={DURATION} fps={30} width={1080} height={1920} />
</>);
