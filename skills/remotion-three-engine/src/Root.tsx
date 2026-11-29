import React from 'react';
import {CalculateMetadataFunction, Composition} from 'remotion';
import audioDuration from '../public/audio_duration.json';
import {MainComposition} from './MainComposition';
import type {ThreeProps} from './types';

const calculateMetadata: CalculateMetadataFunction<ThreeProps> = ({props}) => {
  const fps = props.fps ?? 30;
  const seconds = Number((audioDuration as {duration: number}).duration) || 1;
  const durationInFrames = Math.max(1, Math.ceil((seconds + 0.5) * fps));
  return {
    durationInFrames,
    fps,
    width: props.width ?? 1080,
    height: props.height ?? 1920,
  };
};

export const RemotionRoot: React.FC = () => {
  return (
    <Composition
      id="MainComposition"
      component={MainComposition}
      calculateMetadata={calculateMetadata}
      durationInFrames={1}
      fps={30}
      width={1080}
      height={1920}
      defaultProps={{fps: 30, width: 1080, height: 1920}}
    />
  );
};
