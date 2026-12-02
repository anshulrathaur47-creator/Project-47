import { Composition } from "remotion";
import { GPS3D, DURATION } from "./GPS3D";
import { GPSStory, DURATION as STORY_DURATION } from "./GPSStory";
export const RemotionRoot: React.FC = () => (
  <>
    <Composition id="GPSStory" component={GPSStory} durationInFrames={STORY_DURATION} fps={30} width={1080} height={1920} />
    <Composition id="GPS3D" component={GPS3D} durationInFrames={DURATION} fps={30} width={1080} height={1920} />
  </>
);
