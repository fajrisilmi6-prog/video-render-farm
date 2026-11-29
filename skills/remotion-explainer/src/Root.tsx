import React from 'react';
import {Composition} from 'remotion';
import {ExplainerVideo, calculateMetadata} from './ExplainerVideo';
import type {ExplainerProps} from './types';

const defaultProps: ExplainerProps = {
  title: 'Video Explainer',
  voice: 'id-ID-ArdiNeural',
  fps: 30,
  width: 1080,
  height: 1920,
  audioDuration: 1,
  scenes: [],
  wordTimestamps: [],
};

export const RemotionRoot: React.FC = () => (
  <Composition
    id="ExplainerVideo"
    component={ExplainerVideo}
    durationInFrames={30}
    fps={30}
    width={1080}
    height={1920}
    defaultProps={defaultProps}
    calculateMetadata={calculateMetadata}
  />
);
