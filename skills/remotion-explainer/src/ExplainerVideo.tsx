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
import {COLORS, LAYOUT, themeColors} from './theme';
import type {ExplainerProps, RemotionScene, WordTimestamp} from './types';

const TRANSITION_MS = 260;
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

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
  narration: '',
  startMs: 0,
  endMs: 1,
};

const Backdrop: React.FC<{frame: number; theme: RemotionScene['theme']}> = ({frame, theme}) => {
  const c = themeColors(theme);
  const gridX = (frame * 0.4) % 48;
  const gridY = (frame * 0.25) % 48;
  const breath = 1 + 0.02 * Math.sin(frame / 28);

  return (
    <AbsoluteFill style={{pointerEvents: 'none'}}>
      <AbsoluteFill
        style={{
          backgroundImage: `linear-gradient(${COLORS.grid} 1.5px, transparent 1.5px), linear-gradient(90deg, ${COLORS.grid} 1.5px, transparent 1.5px)`,
          backgroundSize: '48px 48px',
          backgroundPosition: `${gridX}px ${gridY}px`,
          opacity: theme === 'dark' ? 0.42 : 1,
        }}
      />

      <AbsoluteFill style={{background: c.vignette, opacity: breath}} />

      <AbsoluteFill
        style={{
          opacity: c.grainOpacity,
          mixBlendMode: 'multiply',
          transform: `translate(${(frame % 6) * 2}px, ${((frame * 3) % 6) * 1}px)`,
        }}
      >
        <svg width="100%" height="100%">
          <filter id="explainer-grain">
            <feTurbulence type="fractalNoise" baseFrequency="0.82" numOctaves={2} stitchTiles="stitch" />
          </filter>
          <rect width="100%" height="100%" filter="url(#explainer-grain)" />
        </svg>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

const WindowTopBar: React.FC<{
  frame: number;
  totalDurationInFrames: number;
  scene: RemotionScene;
  topBar?: ExplainerProps['topBar'];
}> = ({frame, totalDurationInFrames, scene, topBar}) => {
  const {fps} = useVideoConfig();
  const enter = spring({frame, fps, config: {damping: 14, stiffness: 180, mass: 0.8}});
  const yOffset = -60 * (1 - enter);

  const progress = totalDurationInFrames <= 1 ? 1 : frame / (totalDurationInFrames - 1);

  const livePulseT = (frame % 60) / 60;
  const livePulse =
    livePulseT < 0.5
      ? 1 + 0.25 * (livePulseT / 0.5)
      : 1 + 0.25 * (1 - (livePulseT - 0.5) / 0.5);

  const bg = scene.theme === 'dark' ? COLORS.dark : '#FFFFFF';

  return (
    <div
      style={{
        position: 'absolute',
        left: 0,
        top: yOffset,
        width: '100%',
        height: LAYOUT.hudHeight,
        background: bg,
        border: `2px solid ${COLORS.ink}`,
        borderRadius: '10px 10px 0px 0px',
        boxShadow: '4px 4px 0px #1A1A1A',
        overflow: 'hidden',
      }}
    >
      <div style={{position: 'absolute', inset: 0, borderTop: '0px solid transparent'}} />

      <div style={{position: 'absolute', left: 20, top: 22, display: 'flex', gap: 10}}>
        <div
          style={{
            width: 12,
            height: 12,
            borderRadius: 999,
            background: COLORS.fail,
            border: '1.5px solid #1A1A1A',
          }}
        />
        <div
          style={{
            width: 12,
            height: 12,
            borderRadius: 999,
            background: '#FFBD2E',
            border: '1.5px solid #1A1A1A',
          }}
        />
        <div
          style={{
            width: 12,
            height: 12,
            borderRadius: 999,
            background: '#27C93F',
            border: '1.5px solid #1A1A1A',
            transform: `scale(${topBar?.liveDot ? livePulse : 1})`,
            transformOrigin: 'center',
          }}
        />
      </div>

      <div style={{position: 'absolute', left: 58, top: 16, display: 'flex', alignItems: 'center', gap: 10}}>
        <svg width={18} height={18} viewBox="0 0 24 24" style={{flex: '0 0 auto'}}>
          <path
            d="M3 7h6l2 2h10v12H3V7z"
            fill="#FFE45E"
            stroke="#1A1A1A"
            strokeWidth={2}
            strokeLinejoin="round"
          />
          <path
            d="M3 7V5h7l2 2"
            fill="#FFE45E"
            stroke="#1A1A1A"
            strokeWidth={2}
            strokeLinejoin="round"
          />
        </svg>

        <div
          style={{
            fontFamily: 'monospace',
            fontSize: 18,
            fontWeight: 800,
            letterSpacing: 0.06 + 'em',
            textTransform: 'uppercase',
            color: COLORS.ink,
            whiteSpace: 'nowrap',
          }}
        >
          {(topBar?.title ?? 'ID / WARTA KINI') + ' — BERITA INDONESIA'}
        </div>
      </div>

      <div
        style={{
          position: 'absolute',
          right: 0,
          top: 10,
          width: 224,
          height: 36,
          marginRight: 20,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: COLORS.hero,
          border: '1.5px solid #1A1A1A',
          boxShadow: '2px 2px 0px #1A1A1A',
          borderRadius: 999,
          color: COLORS.ink,
          fontFamily: 'monospace',
          fontWeight: 900,
          fontSize: 16,
          letterSpacing: 0.02 + 'em',
        }}
      >
        {topBar?.badge ?? '@mhfajri_silmi'}
      </div>

      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 0,
          height: 3,
          background: '#000000',
          opacity: 0.12,
        }}
      />
      <div
        style={{
          position: 'absolute',
          left: 0,
          bottom: 0,
          height: 3,
          width: `${progress * 100}%`,
          background: COLORS.hero,
        }}
      />
    </div>
  );
};

const KineticHeadline: React.FC<{
  tMs: number;
  frame: number;
  fps: number;
  scene: RemotionScene;
  sceneIndex: number;
  wordTimestamps: WordTimestamp[];
  transitionOpacity: number;
}> = ({tMs, frame, fps, scene, sceneIndex, wordTimestamps, transitionOpacity}) => {
  const sceneWords = wordTimestamps.filter((w) => w.scene_index === sceneIndex);
  const lastSpokenIndex = (() => {
    let idx = -1;
    for (let i = 0; i < sceneWords.length; i += 1) {
      if (tMs >= sceneWords[i].start_ms) idx = i;
    }
    return idx;
  })();

  const WINDOW = 6;
  const start = Math.max(0, lastSpokenIndex - (WINDOW - 1));
  const windowWords = sceneWords.slice(start, start + WINDOW);

  const enter = spring({frame, fps, config: {damping: 14, stiffness: 170, mass: 0.9}});
  const contextOpacity = transitionOpacity * enter;

  return (
    <div style={{position: 'absolute', left: 0, top: 0, width: '100%', height: '100%'}}>
      <div
        style={{
          position: 'absolute',
          top: LAYOUT.headlineContextTop,
          left: 0,
          right: 0,
          paddingRight: 30,
          fontFamily: jakarta,
          fontSize: 32,
          fontWeight: 600,
          letterSpacing: '-0.015em',
          color: COLORS.ink,
          opacity: 0.85 * contextOpacity,
          textTransform: 'uppercase',
        }}
      >
        {scene.context ?? scene.badge ?? ''}
      </div>

      <div
        style={{
          position: 'absolute',
          top: LAYOUT.headlineKeywordTop,
          left: 0,
          right: 0,
          fontFamily: jakarta,
          fontSize: 62,
          fontWeight: 900,
          letterSpacing: '-0.035em',
          textTransform: 'uppercase',
          lineHeight: 1.08,
          display: 'flex',
          gap: 14,
          alignItems: 'baseline',
          opacity: contextOpacity,
        }}
      >
        {windowWords.length === 0
          ? (scene.keyword ?? '').toUpperCase()
          : windowWords.map((w, i) => {
              const idx = start + i;
              const active = idx === lastSpokenIndex;
              const spoken = tMs >= w.end_ms;
              const opacity = active ? 1 : spoken ? 1 : 0.35;

              return (
                <span
                  key={`${w.scene_index}-${w.start_ms}-${w.text}-${i}`}
                  style={{
                    display: 'inline-block',
                    padding: active ? '10px 14px' : '0px 0px',
                    background: active ? COLORS.hero : 'transparent',
                    border: active ? `2px solid ${COLORS.ink}` : '2px solid transparent',
                    borderRadius: 14,
                    boxSizing: 'border-box',
                    transform: active ? 'translateY(-2px)' : undefined,
                    opacity,
                  }}
                >
                  {w.text.toUpperCase()}
                </span>
              );
            })}
      </div>
    </div>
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
}> = ({scene, sceneIndex, localFrame, opacity, translateY, scale, blur, words, tMs}) => {
  const durationMs = Math.max(1, scene.endMs - scene.startMs);
  const localMs = (localFrame / 30) * 1000;
  const progress = clamp01(localMs / durationMs);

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
          top: LAYOUT.cardTop,
          left: 0,
          width: '100%',
          height: LAYOUT.cardHeight,
          transform: 'scale(1)',
          transformOrigin: 'center top',
        }}
      >
        <SceneCard scene={scene} progress={progress} localFrame={localFrame} />
      </div>

      <Mascot
        avatarMode={scene.avatarMode}
        theme={scene.theme}
        expression={scene.expression}
        localFrame={localFrame}
        fps={30}
      />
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
  const {fps, durationInFrames} = useVideoConfig();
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

  const transitionOpacity = prevScene ? enterEase : 1;

  return (
    <AbsoluteFill style={{backgroundColor: background}}>
      <Audio src={staticFile('vo.mp3')} />
      <Backdrop frame={frame} theme={scene.theme} />

      <SafeArea>
        <WindowTopBar
          frame={frame}
          totalDurationInFrames={durationInFrames}
          scene={scene}
          topBar={props.topBar}
        />

        <KineticHeadline
          tMs={tMs}
          frame={frame}
          fps={fps}
          scene={scene}
          sceneIndex={index}
          wordTimestamps={props.wordTimestamps}
          transitionOpacity={transitionOpacity}
        />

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
        />
      </SafeArea>
    </AbsoluteFill>
  );
};
