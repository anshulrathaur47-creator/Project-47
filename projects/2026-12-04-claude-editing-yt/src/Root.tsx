import React from "react";
import { Composition } from "remotion";
import { ClaudeYT, TOTAL } from "./Video";

export const Root: React.FC = () => (
  <Composition id="ClaudeYT" component={ClaudeYT} durationInFrames={Math.ceil(TOTAL * 30)} fps={30} width={1920} height={1080} />
);
