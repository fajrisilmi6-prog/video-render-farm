import React from "react";
import {Composition} from "remotion";
import {MainComposition} from "./MainComposition";
import duration from "./duration.json";

export const Root: React.FC = () => (
  <Composition
    id="Cartoon3DShort"
    component={MainComposition}
    durationInFrames={duration.durationInFrames}
    fps={30}
    width={1080}
    height={1920}
  />
);
