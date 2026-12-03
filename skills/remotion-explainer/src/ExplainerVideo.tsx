import React from 'react';
import {
  AbsoluteFill,
  Audio,
  CalculateMetadataFunction,
  interpolateColors,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import {EASE_OUT, Mascot, SafeArea, SceneCard} from './components';
import {jakarta, manrope} from './fonts';
import {COLORS, LAYOUT, SUBTITLE, themeColors} from './theme';
import type {ExplainerProps, RemotionScene, WordTimestamp} from './types';

const TRANSITION_MS = 260;
const MAX_VISIBLE_WORDS = 5;

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));

const findSceneIndex = (scenes: RemotionScene[], tMs: number) => {
  if (scenes.length === 0) return 0;
  for (let i = 0; i < scenes.length; i += 1) {
    if (tMs < scenes[i].endMs) return i;
  }
  return scenes.length - 1;
};

const FALLBACK_SCENE: RemotionScene = {
  type: 'checklist_card',
  theme: 'light',
  title: '',
  narration: '',
  items: [],
  startMs: 0,
  endMs: 1,
};

const Backdrop: React.FC<{frame: number; theme: RemotionScene['theme']}> = ({frame, theme}) => {
  const c = themeColors(theme);
  const gridX = (frame * 0.35) % 48;
  const gridY = (frame * 0.25) % 48;
  const breath = 1 + 0.02 * Math.sin(frame / 28);

  return (
    <AbsoluteFill style={{pointerEvents: 'none'}}>
      <AbsoluteFill
        style={{
          backgroundImage: `linear-gradient(${c.grid} 1px, transparent 1px), linear-gradient(90deg, ${c.grid} 1px, transparent 1px)`,
          backgroundSize: '48px 48px',
          backgroundPosition: `${gridX}px ${gridY}px`,
        }}
      />
      <AbsoluteFill style={{background: c.vignette, opacity: breath}} />
      <AbsoluteFill
        style={{
          opacity: c.grain,
          mixBlendMode: 'overlay',
          transform: `translate(${(frame % 6) * 2}px, ${((frame * 3) % 6) * 1}px)`,
        }}
      >
        <svg width="100%" height="100%">
          <filter id="explainer-grain">
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.82"
              numOctaves={2}
              stitchTiles="stitch"
            />
          </filter>
          <rect width="100%" height="100%" filter="url(#explainer-grain)" />
        </svg>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

const SceneLayer: React.FC<{
  scene: RemotionScene;
  sceneIndex: number;
  localFrame: number;
  opacity: number;
  translateY: number;
  scale: number;
  blur: number;
  words: WordTimestamp[];
  tMs: number;
  title: string;
  total: number;
}> = ({scene, sceneIndex, localFrame, opacity, translateY, scale, blur, words, tMs, title, total}) => {
  const {fps} = useVideoConfig();
  const colors = themeColors(scene.theme);
  const localMs = (localFrame / fps) * 1000;
  const durationMs = Math.max(1, scene.endMs - scene.startMs);
  const progress = clamp01(localMs / durationMs);
  const easedProgress = EASE_OUT(progress);
  const cardScale = 1 + 0.014 * easedProgress;

  const sceneWords = words.filter((w) => w.scene_index === sceneIndex);
  const visibleWords = sceneWords.filter((w) => tMs >= w.start_ms);
  const activeWordIndex = visibleWords.length - 1;
  const recentWords = visibleWords.slice(-MAX_VISIBLE_WORDS);
  const firstRecentIndex = visibleWords.length - recentWords.length;

  const titleEnter = spring({
    frame: localFrame,
    fps,
    config: {damping: 15, stiffness: 165, mass: 0.9},
  });

  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        opacity,
        transform: `translateY(${translateY}px) scale(${scale})`,
        filter: blur > 0.05 ? `blur(${blur}px)` : undefined,
      }}
    >
      <div
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          width: '100%',
          height: LAYOUT.hudHeight,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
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
          {title || 'Video Explainer'}
        </div>
        <div style={{display: 'flex', gap: 8, alignItems: 'center'}}>
          {Array.from({length: total}).map((_, i) => {
            const fill = i < sceneIndex ? 1 : i === sceneIndex ? progress : 0;
            return (
              <div
                key={i}
                style={{
                  width: 34,
                  height: 6,
                  borderRadius: 3,
                  background: colors.border,
                  overflow: 'hidden',
                }}
              >
                <div
                  style={{
                    width: `${fill * 100}%`,
                    height: '100%',
                    borderRadius: 3,
                    background: COLORS.accent,
                  }}
                />
              </div>
            );
          })}
        </div>
      </div>

      <div
        style={{
          position: 'absolute',
          top: LAYOUT.titleTop,
          left: 0,
          width: '100%',
          height: LAYOUT.titleHeight,
          overflow: 'hidden',
          fontFamily: jakarta,
          fontSize: 60,
          fontWeight: 800,
          lineHeight: 1,
          letterSpacing: '-0.03em',
          color: colors.foreground,
          opacity: titleEnter,
          transform: `translateY(${24 * (1 - titleEnter)}px)`,
        }}
      >
        {scene.title}
      </div>

      <div
        style={{
          position: 'absolute',
          top: LAYOUT.cardTop,
          left: 0,
          width: '100%',
          height: LAYOUT.cardHeight,
          transform: `scale(${cardScale})`,
          transformOrigin: 'center top',
        }}
      >
        <SceneCard scene={scene} progress={progress} localFrame={localFrame} />
      </div>

      <Mascot
        expression={scene.expression ?? 'idle'}
        theme={scene.theme}
        localFrame={localFrame}
      />

      <div
        style={{
          position: 'absolute',
          top: LAYOUT.subtitleTop,
          left: 0,
          width: '100%',
          height: LAYOUT.subtitleHeight,
          padding: 30,
          boxSizing: 'border-box',
          borderRadius: 30,
          background: colors.subtitlePill,
          border: `2px solid ${scene.theme === 'dark' ? 'rgba(255,255,255,0.10)' : 'rgba(255,255,255,0.16)'}`,
          display: 'flex',
          flexWrap: 'wrap',
          alignContent: 'center',
          alignItems: 'center',
          gap: '4px 14px',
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
                color: active ? SUBTITLE.active : SUBTITLE.base,
                opacity: active ? 1 : 0.74,
                lineHeight: 1.22,
              }}
            >
              {w.text}
            </span>
          );
        })}
      </div>
    </div>
  );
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
  const scene = props.scenes[index] ?? FALLBACK_SCENE;

  const enteredMs = tMs - scene.startMs;
  const enterT = clamp01(enteredMs / TRANSITION_MS);
  const enterEase = EASE_OUT(enterT);

  const prevIndex = index > 0 && enteredMs < TRANSITION_MS ? index - 1 : -1;
  const prevScene = prevIndex >= 0 ? props.scenes[prevIndex] : null;

  const currentBg = themeColors(scene.theme).background;
  const background = prevScene
    ? interpolateColors(enterT, [0, 1], [themeColors(prevScene.theme).background, currentBg])
    : currentBg;

  const layerOpacity = prevScene ? enterEase : 1;
  const layerTranslate = 28 * (1 - enterEase);

  return (
    <AbsoluteFill style={{backgroundColor: background}}>
      <Audio src={staticFile('vo.mp3')} />
      <Backdrop frame={frame} theme={scene.theme} />

      <SafeArea>
        {prevScene ? (
          <SceneLayer
            scene={prevScene}
            sceneIndex={prevIndex}
            localFrame={((tMs - prevScene.startMs) / 1000) * fps}
            opacity={1}
            translateY={0}
            scale={1 - 0.03 * enterEase}
            blur={4 * enterEase}
            words={props.wordTimestamps}
            tMs={tMs}
            title={props.title}
            total={props.scenes.length}
          />
        ) : null}

        <SceneLayer
          scene={scene}
          sceneIndex={index}
          localFrame={(enteredMs / 1000) * fps}
          opacity={layerOpacity}
          translateY={layerTranslate}
          scale={1}
          blur={0}
          words={props.wordTimestamps}
          tMs={tMs}
          title={props.title}
          total={props.scenes.length}
        />
      </SafeArea>
    </AbsoluteFill>
  );
};
