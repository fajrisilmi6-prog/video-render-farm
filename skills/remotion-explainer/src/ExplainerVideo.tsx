import React from 'react';
import {
  AbsoluteFill,
  Audio,
  CalculateMetadataFunction,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import {SceneCard, Mascot, SafeArea, sceneOpacity} from './components';
import {jakarta, manrope} from './fonts';
import {COLORS, themeColors} from './theme';
import type {ExplainerProps, RemotionScene, WordTimestamp} from './types';

const findSceneIndex = (scenes: RemotionScene[], tMs: number) => {
  if (scenes.length === 0) return 0;
  for (let i = 0; i < scenes.length; i += 1) {
    if (tMs < scenes[i].endMs) return i;
  }
  return scenes.length - 1;
};

export const calculateMetadata: CalculateMetadataFunction<ExplainerProps> = ({props}) => {
  const fps = props.fps || 30;
  const durationInFrames = Math.max(1, Math.ceil(((props.audioDuration || 0) + 0.5) * fps));
  return {
    durationInFrames,
    fps,
    width: props.width || 1080,
    height: props.height || 1920,
  };
};

export const ExplainerVideo: React.FC<ExplainerProps> = (props) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const tMs = (frame / fps) * 1000;
  const index = findSceneIndex(props.scenes, tMs);
  const scene = props.scenes[index];

  const startMs = scene?.startMs ?? 0;
  const endMs = scene?.endMs ?? Math.max(startMs + 1, tMs);
  const localMs = tMs - startMs;
  const progress = Math.min(1, Math.max(0, localMs / Math.max(1, endMs - startMs)));
  const opacity = scene ? sceneOpacity(localMs, endMs - startMs) : 0;
  const colors = themeColors(scene?.theme ?? 'light');

  const words: WordTimestamp[] = props.wordTimestamps.filter((w) => w.scene_index === index);
  const visibleWords = words.filter((w) => tMs >= w.start_ms);
  const activeWordIndex = visibleWords.length - 1;
  const MAX_VISIBLE_WORDS = 5;
  const recentWords = visibleWords.slice(-MAX_VISIBLE_WORDS);
  const firstRecentIndex = visibleWords.length - recentWords.length;

  return (
    <AbsoluteFill style={{backgroundColor: colors.background}}>
      <Audio src={staticFile('vo.mp3')} />

      <SafeArea>
        <div style={{opacity, display: 'flex', flexDirection: 'column', height: '100%'}}>
          <div
            style={{
              fontFamily: manrope,
              fontSize: 24,
              fontWeight: 600,
              letterSpacing: 3,
              color: COLORS.accent,
              textTransform: 'uppercase',
            }}
          >
            {props.title || 'Video Explainer'}
          </div>

          <div
            style={{
              marginTop: 18,
              fontFamily: jakarta,
              fontSize: 66,
              fontWeight: 800,
              lineHeight: 1.05,
              color: colors.foreground,
            }}
          >
            {scene?.title ?? ''}
          </div>

          <div style={{position: 'absolute', top: 300, left: 0, width: '100%', height: 620}}>
            <SceneCard
              scene={scene ?? {
                type: 'checklist_card',
                theme: 'light',
                title: '',
                narration: '',
                items: [],
                startMs: 0,
                endMs: 1,
              }}
              progress={progress}
            />
          </div>

          <Mascot expression={scene?.expression ?? 'idle'} theme={scene?.theme ?? 'light'} progress={progress} />

          <div
            style={{
              position: 'absolute',
              top: 1150,
              left: 0,
              width: '100%',
              height: 270,
              padding: 30,
              boxSizing: 'border-box',
              borderRadius: 30,
              background: scene?.theme === 'dark' ? 'rgba(255,255,255,0.06)' : 'rgba(224,99,42,0.07)',
              border: `2px solid ${scene?.theme === 'dark' ? 'rgba(255,255,255,0.10)' : 'rgba(224,99,42,0.14)'}`,
              display: 'flex',
              flexWrap: 'wrap',
              alignContent: 'center',
              alignItems: 'center',
              gap: '0 14px',
            }}
          >
            {recentWords.map((w, i) => {
              const active = firstRecentIndex + i === activeWordIndex && tMs <= w.end_ms + 90;
              return (
                <span
                  key={`${w.scene_index}-${w.start_ms}-${w.text}`}
                  style={{
                    fontFamily: jakarta,
                    fontSize: active ? 48 : 44,
                    fontWeight: active ? 800 : 600,
                    color: active ? '#FACC15' : '#fffdf4',
                    opacity: active ? 1 : 0.72,
                    lineHeight: 1.25,
                  }}
                >
                  {w.text}
                </span>
              );
            })}
          </div>
        </div>
      </SafeArea>
    </AbsoluteFill>
  );
};
