import React from 'react';
import {
  AbsoluteFill,
  Audio,
  CalculateMetadataFunction,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import {SafeArea, SceneCard} from './components';
import {jakarta, jetbrainsMono} from './fonts';
import {COLORS, getThemeColors, LAYOUT} from './theme';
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

const Backdrop: React.FC<{frame: number}> = ({frame}) => {
  const dt = getThemeColors('light');
  const gridX = (frame * 0.3) % 48;
  const gridY = (frame * 0.2) % 48;

  return (
    <AbsoluteFill style={{pointerEvents: 'none'}}>
      <AbsoluteFill
        style={{
          backgroundImage: `linear-gradient(${dt.gridColor} 1.5px, transparent 1.5px), linear-gradient(90deg, ${dt.gridColor} 1.5px, transparent 1.5px)`,
          backgroundSize: '48px 48px',
          backgroundPosition: `${gridX}px ${gridY}px`,
          opacity: 1,
        }}
      />

      <AbsoluteFill
        style={{
          background:
            'radial-gradient(circle at 50% 40%, rgba(24,24,27,0) 40%, rgba(24,24,27,0.08) 100%)',
        }}
      />
    </AbsoluteFill>
  );
};

const WindowTopBar: React.FC<{
  frame: number;
  totalDurationInFrames: number;
  topBar?: ExplainerProps['topBar'];
}> = ({frame, totalDurationInFrames, topBar}) => {
  const progress = totalDurationInFrames <= 1 ? 1 : frame / (totalDurationInFrames - 1);
  const dt = getThemeColors('light');
  const yOffset = 0;

  return (
    <div
      style={{
        position: 'relative',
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
        transform: `translateY(${yOffset}px)`,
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

      {/* Title & folder icon */}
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
            color: dt.mainText,
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
          }}
        >
          {topBar?.title ? topBar.title : 'ID / WARTA KINI — BERITA INDONESIA'}
        </div>
      </div>

      {/* Right pill badge */}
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

      {/* bottom progress bar */}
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

const KineticSubtitle: React.FC<{
  tMs: number;
  frame: number;
  fps: number;
  scene: RemotionScene;
  sceneIndex: number;
  wordTimestamps: WordTimestamp[];
}> = ({tMs, frame, fps, scene, sceneIndex, wordTimestamps}) => {
  const dt = getThemeColors('light');
  const sceneWords = wordTimestamps.filter((w) => w.scene_index === sceneIndex);

  const enteredMs = tMs - (scene.startMs ?? 0);
  const enterEase = clamp01(enteredMs / TRANSITION_MS);
  const enterOpacity = 0.35 + 0.65 * enterEase;

  const lastSpokenIndex = (() => {
    let idx = -1;
    for (let i = 0; i < sceneWords.length; i += 1) {
      if (tMs >= sceneWords[i].start_ms) idx = i;
    }
    return idx;
  })();

  // Anti sliding: tampilkan chunk kata statis 5 kata
  const CHUNK_SIZE = 5;
  const chunkCount = Math.ceil(sceneWords.length / CHUNK_SIZE);

  // Pilih chunk berdasarkan kata terakhir chunk yang sudah selesai.
  // Ganti chunk HANYA setelah kata terakhir di chunk tersebut selesai.
  let chunkIndex = 0;
  for (let c = 0; c < chunkCount; c += 1) {
    const chunkStartMs = c * CHUNK_SIZE;
    const chunkWords = sceneWords.slice(chunkStartMs, chunkStartMs + CHUNK_SIZE);
    const last = chunkWords[chunkWords.length - 1];
    const chunkEndMs = last?.end_ms ?? 0;

    if (tMs < chunkEndMs) {
      chunkIndex = c;
      break;
    }

    chunkIndex = c;
  }

  const chunkStart = chunkIndex * CHUNK_SIZE;
  const chunkWords = sceneWords.slice(chunkStart, chunkStart + CHUNK_SIZE);

  // Tidak ada sliding/rolling window: posisi kata dalam chunk tetap.

  return (
    <div style={{width: '100%', marginTop: 18, padding: '0 10px 0 10px', boxSizing: 'border-box'}}>
      {/* Line 1: label konteks (28px) */}
      <div
        style={{
          fontFamily: jakarta,
          fontSize: 28,
          fontWeight: 700,
          letterSpacing: '-0.01em',
          color: dt.secondaryText,
          textTransform: 'none',
          wordWrap: 'break-word',
          whiteSpace: 'normal',
          lineHeight: 1.2,
          opacity: enterOpacity,
        }}
      >
        {(scene.type === 'dark_impact' ? scene.badge : scene.context) ?? scene.badge ?? ''}
      </div>

      {/* Line 2: kinetic subtitle word-level (46-56px => 48px) */}
      <div
        style={{
          marginTop: 10,
          fontFamily: jakarta,
          fontSize: 48,
          fontWeight: 900,
          letterSpacing: '-0.025em',
          textTransform: 'none',
          lineHeight: 1.15,
          display: 'flex',
          flexWrap: 'wrap',
          gap: '8px 12px',
          alignItems: 'center',
          wordWrap: 'break-word',
          whiteSpace: 'normal',
          opacity: enterOpacity,
        }}
      >
        {chunkWords.length === 0 ? (
          <span style={{color: dt.mainText}}>{scene.keyword ?? ''}</span>
        ) : (
          chunkWords.map((w, i) => {
            const idx = chunkStart + i;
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
                  color: active ? COLORS.ink : dt.mainText,
                  opacity,
                  wordBreak: 'break-word',
                }}
              >
                {w.text}
              </span>
            );
          })
        )}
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
  const {fps, durationInFrames} = useVideoConfig();
  const tMs = (frame / fps) * 1000;

  const index = findSceneIndex(props.scenes, tMs);
  const scene = props.scenes[index] ?? FALLBACK_SCENE;

  // Guardrail revision: HAPUS DARK MODE => paksa semua theme jadi light
  const sceneLight: RemotionScene = {
    ...scene,
    theme: 'light',
  };

  return (
    <AbsoluteFill style={{backgroundColor: getThemeColors('light').background}}>
      <Audio src={staticFile('vo.mp3')} />
      <Backdrop frame={frame} />

      <SafeArea>
        <div
          style={{
            width: '100%',
            height: '100%',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
          }}
        >
          <WindowTopBar frame={frame} totalDurationInFrames={durationInFrames} topBar={props.topBar} />

          {/* Main Card */}
          <div style={{width: '100%', marginTop: 18, flexShrink: 0}}>
            <SceneCard
              scene={sceneLight}
              localFrame={(sceneLight.startMs ? (tMs - sceneLight.startMs) / 1000 : 0) * fps}
              progress={clamp01(
                sceneLight.endMs > sceneLight.startMs
                  ? (tMs - sceneLight.startMs) / (sceneLight.endMs - sceneLight.startMs)
                  : 1,
              )}
            />
          </div>

          {/* Teks narasi/kinetic subtitle DI BAWAH Main Card */}
          <div style={{width: '100%', flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'flex-start'}}>
            <KineticSubtitle
              tMs={tMs}
              frame={frame}
              fps={fps}
              scene={sceneLight}
              sceneIndex={index}
              wordTimestamps={props.wordTimestamps}
            />
          </div>
        </div>
      </SafeArea>
    </AbsoluteFill>
  );
};
