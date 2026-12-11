import React from 'react';
import {Composition} from 'remotion';
import {MotionDirectorVideo, calculateMotionMetadata} from './MotionEngine';
import type {MotionJobProps} from './types';

const defaults: MotionJobProps = {
  title: 'Motion Director',
  fps: 30,
  width: 1080,
  height: 1920,
  audioDuration: 1,
  themeId: 'brand_lime',
  scenes: [],
  wordTimestamps: [],
};

export const MotionRoot: React.FC = () => (
  <Composition
    id="MotionDirectorVideo"
    component={MotionDirectorVideo}
    durationInFrames={30}
    fps={30}
    width={1080}
    height={1920}
    defaultProps={defaults}
    calculateMetadata={calculateMotionMetadata}
  />
);
