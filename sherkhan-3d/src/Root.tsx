import { Composition } from "remotion";
import { Sherkhan, DURATION } from "./Sherkhan";
import { TigerTest } from "./TigerTest";
export const RemotionRoot: React.FC = () => (<>
  <Composition id="Sherkhan" component={Sherkhan} durationInFrames={DURATION} fps={30} width={1080} height={1920} />
  <Composition id="TigerTest" component={TigerTest} durationInFrames={4} fps={30} width={1080} height={1920} />
</>);
