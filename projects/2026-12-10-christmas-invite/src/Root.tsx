import { Composition } from "remotion";
import { END, FPS, Invite } from "./Invite";
import { InviteV2 } from "./InviteV2";

export const RemotionRoot: React.FC = () => (
  <>
    <Composition id="Invite" component={Invite} durationInFrames={Math.round(END * FPS)} fps={FPS} width={1080} height={1920} />
    <Composition id="InviteV2" component={InviteV2} durationInFrames={Math.round(END * FPS)} fps={FPS} width={1080} height={1920} />
  </>
);
