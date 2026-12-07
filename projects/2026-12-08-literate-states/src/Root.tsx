import { Composition } from "remotion";
import { Busts, CHARS, POSES } from "./Busts";
import { MapRank, DURATION } from "./MapRank";
import { Map3D, DURATION3D, RES } from "./Map3D";

export const RemotionRoot: React.FC = () => (
  <>
    <Composition id="Busts" component={Busts} durationInFrames={CHARS.length * POSES.length} fps={30} width={900} height={1100} />
    <Composition id="MapRank" component={MapRank} durationInFrames={DURATION} fps={30} width={1080} height={1920} />
    <Composition id="Map3D" component={Map3D} durationInFrames={DURATION3D} fps={30} width={1080 * RES} height={1920 * RES} />
  </>
);
