import { Composition } from "remotion";
import { DebugView, Machhar3D, DURATION } from "./Machhar3D";
export const RemotionRoot: React.FC = () => (
  <>
    <Composition id="Machhar3D" component={Machhar3D} durationInFrames={DURATION} fps={30} width={1080} height={1920} />
    <Composition id="Debug" component={DebugView} durationInFrames={3} fps={30} width={1080} height={1920} />
  </>
);
