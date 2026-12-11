import React from 'react';
import {AbsoluteFill, CalculateMetadataFunction, useCurrentFrame, useVideoConfig} from 'remotion';
import {Hud, KineticCaption, SceneAudio} from './caption';
import {NotebookBackdrop, NotebookCaption, NotebookCta, NotebookIllustrationView, NotebookTitle} from './notebook';
import {SceneEnter, SceneBackdrop} from './primitives';
import {SceneSwitch} from './scenes';
import {resolveTheme} from './theme';
import type {DirectorScene, MotionJobProps} from './types';

export const findSceneIndex = (scenes: DirectorScene[], tMs: number): number => {
  if (scenes.length === 0) return 0;
  for (let i = 0; i < scenes.length; i++) {
    if (tMs < (scenes[i].endMs ?? 0)) return i;
  }
  return scenes.length - 1;
};

export const calculateMotionMetadata: CalculateMetadataFunction<MotionJobProps> = ({props}) => {
  const fps = props.fps || 30;
  return {
    durationInFrames: Math.max(1, Math.ceil(((props.audioDuration || 0) + 0.45) * fps)),
    fps,
    width: props.width || 1080,
    height: props.height || 1920,
  };
};

export const MotionDirectorVideo: React.FC<MotionJobProps> = (props) => {
  const frame = useCurrentFrame();
  const {fps, durationInFrames} = useVideoConfig();
  const tMs = (frame / fps) * 1000;
  const theme = resolveTheme(props.themeId);
  const scenes = props.scenes;
  const index = findSceneIndex(scenes, tMs);
  const scene = scenes[index];

  if (!scene) {
    return (
      <AbsoluteFill style={{backgroundColor: theme.bg}}>
        <SceneBackdrop theme={theme} frame={frame} fps={fps} seed={1} />
        <Hud theme={theme} title={props.title} frame={frame} total={durationInFrames} />
        <SceneAudio />
      </AbsoluteFill>
    );
  }

  const sceneStartFrame = Math.round(((scene.startMs ?? 0) / 1000) * fps);
  const sceneEndFrame = Math.round(((scene.endMs ?? props.audioDuration * 1000) / 1000) * fps);
  const sceneDuration = Math.max(1, sceneEndFrame - sceneStartFrame);
  const localFrame = Math.max(0, frame - sceneStartFrame);

  if (props.themeId === 'buku_sketcha') {
    return (
      <AbsoluteFill style={{backgroundColor: theme.bg}}>
        <NotebookBackdrop theme={theme} page={scene.illustration?.page ?? index + 1} kicker={scene.kicker} />
        <SceneAudio />
        <NotebookTitle
          title={scene.title ?? scene.narration}
          accentWord={scene.accentWord}
          frame={localFrame}
          fps={fps}
        />
        {scene.kind === 'cta_follow' ? <NotebookCta scene={scene} frame={localFrame} fps={fps} illustration={scene.illustration} /> : null}
        {scene.kind === 'cta_follow' ? null : (
          <NotebookIllustrationView
            illustration={scene.illustration}
            frame={localFrame}
            fps={fps}
            words={props.wordTimestamps.filter((w) => w.scene_index === index)}
            sceneStartMs={scene.startMs ?? 0}
          />
        )}
        <NotebookCaption
          tMs={tMs}
          sceneIndex={index}
          wordTimestamps={props.wordTimestamps}
          fallback={scene.narration}
        />
      </AbsoluteFill>
    );
  }

  return (
    <AbsoluteFill style={{backgroundColor: theme.bg}}>
      <SceneBackdrop theme={theme} frame={frame} fps={fps} seed={index + 1} />
      <SceneAudio />
      <SceneEnter
        frame={Math.max(0, frame - sceneStartFrame)}
        fps={fps}
        transition={scene.transition ?? 'slide'}
        durationInFrames={sceneDuration}
      >
        <SceneSwitch
          key={scene.id}
          frame={Math.max(0, frame - sceneStartFrame)}
          fps={fps}
          durationInFrames={sceneDuration}
          theme={theme}
          scene={scene}
        />
      </SceneEnter>
      <Hud theme={theme} title={props.title} frame={frame} total={durationInFrames} />
      <KineticCaption
        tMs={tMs}
        sceneIndex={index}
        wordTimestamps={props.wordTimestamps}
        theme={theme}
        fallback={scene.title ?? scene.narration}
      />
    </AbsoluteFill>
  );
};
