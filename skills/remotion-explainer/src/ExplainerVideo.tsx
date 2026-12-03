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
import {EASE_OUT, SafeArea, SceneCard} from './components';
import {jakarta, jetbrainsMono} from './fonts';
import {COLORS, getThemeColors, LAYOUT, SAFE, themeColors} from './theme';
import type {ExplainerProps, RemotionScene, WordTimestamp} from './types';

const TRANSITION_MS = 240;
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

// Stable grid paper backdrop per Guardrail #5 (anti-wobble)
const Backdrop: React.FC<{frame: number; theme: RemotionScene['theme']}> = ({frame, theme}) => {
  const dt = getThemeColors(theme);
  const gridX = (frame * 0.3) % 48;
  const gridY = (frame * 0.2) % 48;

  return (
    <AbsoluteFill style={{pointerEvents: 'none'}}>
      <AbsoluteFill
        style={{
          backgroundImage: `linear-gradient(${dt.gridColor} 1.5px, transparent 1.5px), linear-gradient(90deg, ${dt.gridColor} 1.5px, transparent 1.5px)`,
          backgroundSize: '48px 48px',
          backgroundPosition: `${gridX}px ${gridY}px`,
          opacity: dt.isDark ? 0.35 : 1,
        }}
      />

      <AbsoluteFill
        style={{
          background: dt.isDark
            ? 'radial-gradient(circle at 50% 40%, rgba(0,0,0,0) 40%, rgba(0,0,0,0.4) 100%)'
            : 'radial-gradient(circle at 50% 40%, rgba(24,24,27,0) 40%, rgba(24,24,27,0.08) 100%)',
        }}
      />
    </AbsoluteFill>
  );
};

// Guardrail #1 & #2: Centered Top Bar with dynamic colors & contrast
const WindowTopBar: React.FC<{
  frame: number;
  totalDurationInFrames: number;
  scene: RemotionScene;
  topBar?: ExplainerProps['topBar'];
}> = ({frame, totalDurationInFrames, scene, topBar}) => {
  const {fps} = useVideoConfig();
  const enter = spring({frame, fps, config: {damping: 14, stiffness: 180, mass: 0.8}});
  const yOffset = -50 * (1 - enter); // Animates once on entry, then stays still

  const progress = totalDurationInFrames <= 1 ? 1 : frame / (totalDurationInFrames - 1);
  const dt = getThemeColors(scene.theme);

  return (
    <div
      style={{
        position: 'absolute',
        left: 0,
        top: yOffset,
        width: '100%',
        height: LAYOUT.hudHeight,
        background: dt.background,
        border: `2px solid ${dt.border}`,
        borderRadius: '12px 12px 0px 0px',
        boxShadow: dt.shadow,
        overflow: 'hidden',
        display: 'flex',
        alignItems: 'center',
        padding: '0 18px',
        boxSizing: 'border-box',
      }}
    >
      {/* macOS window control buttons */}
      <div style={{display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0}}>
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
            background: COLORS.success,
            border: '1.5px solid #1A1A1A',
          }}
        />
      </div>

      {/* Title & folder icon with proper contrast per Guardrail #1 */}
      <div style={{display: 'flex', alignItems: 'center', gap: 10, marginLeft: 16, flex: 1, minWidth: 0}}>
        <svg width={18} height={18} viewBox="0 0 24 24" style={{flexShrink: 0}}>
          <path
            d="M3 7h6l2 2h10v12H3V7z"
            fill="#FFE45E"
            stroke="#1A1A1A"
            strokeWidth={2}
            strokeLinejoin="round"
          />
        </svg>

        <div
          style={{
            fontFamily: jetbrainsMono,
            fontSize: 16,
            fontWeight: 800,
            letterSpacing: '0.04em',
            textTransform: 'uppercase',
            color: dt.mainText, // Dynamic: white in dark mode, dark ink in light mode
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
          }}
        >
          {(topBar?.title ?? 'ID / WARTA KINI') + ' — BERITA INDONESIA'}
        </div>
      </div>

      {/* Right pill badge @mhfajri_silmi */}
      <div
        style={{
          flexShrink: 0,
          padding: '4px 14px',
          background: COLORS.hero,
          border: '1.5px solid #1A1A1A',
          boxShadow: '2px 2px 0px #1A1A1A',
          borderRadius: 999,
          color: COLORS.ink,
          fontFamily: jetbrainsMono,
          fontWeight: 900,
          fontSize: 15,
          letterSpacing: '0.02em',
        }}
      >
        {topBar?.badge ?? '@mhfajri_silmi'}
      </div>

      {/* Guardrail #5: Smooth progress bar at the bottom */}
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

// Guardrail #1, #2, #3: Centered, word-wrapped, max 2-3 lines Kinetic Headline
const KineticHeadline: React.FC<{
  tMs: number;
  frame: number;
  fps: number;
  scene: RemotionScene;
  sceneIndex: number;
  wordTimestamps: WordTimestamp[];
  transitionOpacity: number;
}> = ({tMs, frame, fps, scene, sceneIndex, wordTimestamps, transitionOpacity}) => {
  const dt = getThemeColors(scene.theme);
  const sceneWords = wordTimestamps.filter((w) => w.scene_index === sceneIndex);

  const lastSpokenIndex = (() => {
    let idx = -1;
    for (let i = 0; i < sceneWords.length; i += 1) {
      if (tMs >= sceneWords[i].start_ms) idx = i;
    }
    return idx;
  })();

  // Guardrail #3: 4-6 words window per sentence slice to avoid overflow
  const WINDOW = 5;
  const start = Math.max(0, lastSpokenIndex - (WINDOW - 1));
  const windowWords = sceneWords.slice(start, start + WINDOW);

  const enter = spring({frame, fps, config: {damping: 14, stiffness: 170, mass: 0.9}});
  const contextOpacity = transitionOpacity * enter;

  return (
    <div
      style={{
        position: 'absolute',
        left: 0,
        top: LAYOUT.hudHeight + 14,
        width: '100%',
        boxSizing: 'border-box',
      }}
    >
      {/* Line 1: Context label (28px-32px per Guardrail #3) */}
      <div
        style={{
          fontFamily: jakarta,
          fontSize: 28,
          fontWeight: 700,
          letterSpacing: '-0.01em',
          color: dt.secondaryText, // #D4D4D4 in dark, #555555 in light
          textTransform: 'uppercase',
          wordWrap: 'break-word',
          whiteSpace: 'normal',
          lineHeight: 1.2,
          opacity: contextOpacity,
        }}
      >
        {scene.context ?? scene.badge ?? ''}
      </div>

      {/* Line 2: Kinetic Headline (46px-56px per Guardrail #3, word-wrap break-word) */}
      <div
        style={{
          marginTop: 10,
          fontFamily: jakarta,
          fontSize: 48, // strictly within 46px-56px
          fontWeight: 900,
          letterSpacing: '-0.025em',
          textTransform: 'uppercase',
          lineHeight: 1.2,
          display: 'flex',
          flexWrap: 'wrap', // Guardrail #3: wrap words across 2-3 lines, no horizontal cutoff
          gap: '8px 12px',
          alignItems: 'center',
          wordWrap: 'break-word',
          whiteSpace: 'normal',
          opacity: contextOpacity,
        }}
      >
        {windowWords.length === 0 ? (
          <span style={{color: dt.mainText}}>{(scene.keyword ?? '').toUpperCase()}</span>
        ) : (
          windowWords.map((w, i) => {
            const idx = start + i;
            const active = idx === lastSpokenIndex;
            const spoken = tMs >= w.end_ms;
            const opacity = active ? 1 : spoken ? 0.95 : 0.35;

            return (
              <span
                key={`${w.scene_index}-${w.start_ms}-${w.text}-${i}`}
                style={{
                  display: 'inline-block',
                  padding: '4px 12px',
                  background: active ? COLORS.hero : 'transparent',
                  border: active ? `2px solid ${dt.border}` : '2px solid transparent',
                  borderRadius: 10,
                  boxSizing: 'border-box',
                  // Text color: active is dark ink on neon hero, inactive is white on dark / dark on light
                  color: active ? COLORS.ink : dt.mainText,
                  opacity,
                  wordBreak: 'break-word',
                }}
              >
                {w.text.toUpperCase()}
              </span>
            );
          })
        )}
      </div>
    </div>
  );
};

// Guardrail #4: Main card layer positioned cleanly below the kinetic headline
const SceneLayer: React.FC<{
  scene: RemotionScene;
  localFrame: number;
  opacity: number;
  translateY: number;
  words: WordTimestamp[];
  tMs: number;
}> = ({scene, localFrame, opacity, translateY}) => {
  const durationMs = Math.max(1, scene.endMs - scene.startMs);
  const localMs = (localFrame / 30) * 1000;
  const progress = clamp01(localMs / durationMs);

  return (
    <div
      style={{
        position: 'absolute',
        top: LAYOUT.cardTop,
        left: 0,
        width: '100%',
        opacity,
        transform: `translateY(${translateY}px)`,
        // Guardrail #5: Completely stable after entry, no continuous transform
      }}
    >
      <SceneCard scene={scene} progress={progress} localFrame={localFrame} />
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

  const currentBg = getThemeColors(scene.theme).background;
  const background = prevScene
    ? interpolateColors(enterT, [0, 1], [getThemeColors(prevScene.theme).background, currentBg])
    : currentBg;

  const layerOpacity = prevScene ? enterEase : 1;
  const layerTranslate = 20 * (1 - enterEase); // Smooth slide in on entry, then 0 (stable)
  const transitionOpacity = prevScene ? enterEase : 1;

  return (
    <AbsoluteFill style={{backgroundColor: background}}>
      <Audio src={staticFile('vo.mp3')} />
      <Backdrop frame={frame} theme={scene.theme} />

      {/* Guardrail #2: Centered container within 880px, paddingTop 180, paddingBottom 320 */}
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
            localFrame={((tMs - prevScene.startMs) / 1000) * fps}
            opacity={1 - enterEase}
            translateY={0}
            words={props.wordTimestamps}
            tMs={tMs}
          />
        ) : null}

        <SceneLayer
          scene={scene}
          localFrame={(enteredMs / 1000) * fps}
          opacity={layerOpacity}
          translateY={layerTranslate}
          words={props.wordTimestamps}
          tMs={tMs}
        />
      </SafeArea>
    </AbsoluteFill>
  );
};
