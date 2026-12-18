import { Composition } from "remotion";
import { GPS3D, DURATION } from "./GPS3D";
import { GPSStory, DURATION as STORY_DURATION } from "./GPSStory";
import { GPSDoc, DOC_DURATION } from "./GPSDoc";
export const RemotionRoot: React.FC = () => (
  <>
    <Composition id="GPSStory" component={GPSStory} durationInFrames={STORY_DURATION} fps={30} width={1080} height={1920} />
    <Composition id="GPSDoc" component={GPSDoc} durationInFrames={DOC_DURATION} fps={30} width={1920} height={1080} />
    <Composition id="GPS3D" component={GPS3D} durationInFrames={DURATION} fps={30} width={1080} height={1920} />
  </>
);
