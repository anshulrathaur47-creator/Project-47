import { Composition } from "remotion";
import { DEMO, Reel, Spec } from "./Reel";

export const RemotionRoot: React.FC = () => (
  <Composition
    id="PhoneWall"
    component={Reel}
    durationInFrames={120}
    fps={30}
    width={1080}
    height={1920}
    defaultProps={DEMO}
    calculateMetadata={({ props }: { props: Spec }) => ({ durationInFrames: Math.ceil(props.duration * 30) })}
  />
);
