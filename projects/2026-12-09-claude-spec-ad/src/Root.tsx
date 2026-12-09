import React from "react";
import { Composition } from "remotion";
import { SpecAd } from "./SpecAd";
import { SimpleAd } from "./SimpleAd";

export const RemotionRoot: React.FC = () => (
  <>
    <Composition id="SpecAd" component={SpecAd} durationInFrames={1530} fps={30} width={1440} height={2560} />
    <Composition id="SimpleAd" component={SimpleAd} durationInFrames={630} fps={30} width={1440} height={2560} />
  </>
);
