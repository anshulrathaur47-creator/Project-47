import { Composition } from "remotion";
import { END, FPS, Invite } from "./Invite";
import { InviteV2 } from "./InviteV2";
import { END3, FPS3, InviteV3 } from "./InviteV3";
import { END4, FPS4, InviteV4 } from "./InviteV4";
import { END5, FPS5, InviteV5 } from "./InviteV5";

export const RemotionRoot: React.FC = () => (
  <>
    <Composition id="Invite" component={Invite} durationInFrames={Math.round(END * FPS)} fps={FPS} width={1080} height={1920} />
    <Composition id="InviteV2" component={InviteV2} durationInFrames={Math.round(END * FPS)} fps={FPS} width={1080} height={1920} />
    <Composition id="InviteV3" component={InviteV3} durationInFrames={Math.floor(END3 * FPS3)} fps={FPS3} width={1080} height={1920} />
    <Composition id="InviteV4" component={InviteV4} durationInFrames={Math.floor(END4 * FPS4)} fps={FPS4} width={1080} height={1920} />
    <Composition id="InviteV5" component={InviteV5} durationInFrames={Math.floor(END5 * FPS5)} fps={FPS5} width={1080} height={1920} />
  </>
);
