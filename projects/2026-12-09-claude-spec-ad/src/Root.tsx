import React from "react";
import { Composition } from "remotion";
import { SpecAd } from "./SpecAd";

export const RemotionRoot: React.FC = () => (
  <Composition id="SpecAd" component={SpecAd} durationInFrames={1530} fps={30} width={1440} height={2560} />
);
