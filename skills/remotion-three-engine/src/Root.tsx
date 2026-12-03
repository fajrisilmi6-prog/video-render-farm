import React from 'react';
import {CalculateMetadataFunction, Composition} from 'remotion';
import audioDuration from '../public/audio_duration.json';
import renderModeJson from '../public/render_mode.json';
import {MainComposition} from './MainComposition';
import type {ThreeProps} from './types';

const renderMode = renderModeJson as {mode?: string; template?: string};
// /lirik & /vscode: durasi komposisi = durasi lagu PERSIS (tanpa ekor freeze).
// Mode TTS lama tetap memakai padding 0,5 s agar VO tidak terpotong.
const exactDuration =
  renderMode.mode === 'no_tts' || renderMode.template === 'cinematic_3d_vscode';

const calculateMetadata: CalculateMetadataFunction<ThreeProps> = ({props}) => {
  const fps = props.fps ?? 30;
  const seconds = Number((audioDuration as {duration: number}).duration) || 1;
  const pad = exactDuration ? 0 : 0.5;
  const durationInFrames = Math.max(1, Math.ceil((seconds + pad) * fps));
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
