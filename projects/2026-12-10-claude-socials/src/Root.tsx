import React from "react";
import { Composition } from "remotion";
import { Video, Spec } from "./Video";
import spec from "./spec.json";

const S = spec as unknown as Spec;
export const RemotionRoot: React.FC = () => (
  <Composition id="Socials" component={Video} durationInFrames={Math.round(S.duration * 30)} fps={30} width={1920} height={1080} defaultProps={S} />
);
