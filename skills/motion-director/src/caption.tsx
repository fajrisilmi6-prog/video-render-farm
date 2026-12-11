import React from 'react';
import {AbsoluteFill, Audio, staticFile} from 'remotion';
import {jakarta, jetbrainsMono} from './fonts';
import type {MotionTheme} from './theme';
import type {WordTimestamp} from './types';
import {clamp01} from './primitives';

const CHUNK = 5;

export const KineticCaption: React.FC<{
  tMs: number;
  sceneIndex: number;
  wordTimestamps: WordTimestamp[];
  theme: MotionTheme;
  fallback: string;
}> = ({tMs, sceneIndex, wordTimestamps, theme, fallback}) => {
  const words = wordTimestamps.filter((w) => w.scene_index === sceneIndex);
  let spoken = -1;
  for (let i = 0; i < words.length; i++) {
    if (tMs >= words[i].start_ms) spoken = i;
  }
  let chunk = 0;
  if (spoken >= 0) chunk = Math.floor(spoken / CHUNK);
  const chunkWords = words.slice(chunk * CHUNK, chunk * CHUNK + CHUNK);
  return (
    <div
      style={{
        position: 'absolute',
        left: 90,
        right: 90,
        bottom: 168,
        minHeight: 170,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '24px 26px',
        boxSizing: 'border-box',
        background: theme.dark ? 'rgba(5,8,13,0.78)' : 'rgba(255,255,255,0.88)',
        border: `2px solid ${theme.border}`,
        borderRadius: 28,
        boxShadow: theme.shadow,
      }}
    >
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: '8px 12px',
          justifyContent: 'center',
          alignContent: 'center',
          fontFamily: jakarta,
          fontSize: 42,
          fontWeight: 800,
          lineHeight: 1.18,
          textAlign: 'center',
          letterSpacing: '-0.025em',
        }}
      >
        {chunkWords.length === 0 ? (
          <span style={{color: theme.ink}}>{fallback}</span>
        ) : (
          chunkWords.map((w, i) => {
            const idx = chunk * CHUNK + i;
            const active = idx === spoken;
            const already = tMs >= w.end_ms;
            return (
              <span
                key={`${w.start_ms}-${w.text}-${i}`}
                style={{
                  display: 'inline-block',
                  padding: '3px 11px',
                  borderRadius: 10,
                  background: active ? theme.accent : 'transparent',
                  color: active ? theme.accentInk : theme.ink,
                  border: active ? `2px solid ${theme.border}` : '2px solid transparent',
                  opacity: active || already ? 1 : 0.42,
                  boxSizing: 'border-box',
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

export const Hud: React.FC<{theme: MotionTheme; title: string; frame: number; total: number}> = ({
  theme,
  title,
  frame,
  total,
}) => {
  const p = clamp01(total <= 1 ? 0 : frame / (total - 1));
  return (
    <div
      style={{
        position: 'absolute',
        left: 90,
        right: 90,
        top: 176,
        height: 62,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 18,
        padding: '0 20px',
        boxSizing: 'border-box',
        border: `2px solid ${theme.border}`,
        borderRadius: 18,
        background: theme.dark ? 'rgba(9,13,20,0.72)' : 'rgba(255,255,255,0.78)',
        color: theme.ink,
      }}
    >
      <div
        style={{
          fontFamily: jetbrainsMono,
          fontWeight: 700,
          fontSize: 20,
          whiteSpace: 'nowrap',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
        }}
      >
        {title}
      </div>
      <div style={{fontFamily: jetbrainsMono, fontWeight: 700, fontSize: 19, flexShrink: 0}}>
        @mhfajri_silmi
      </div>
      <div
        style={{
          position: 'absolute',
          left: 0,
          bottom: -2,
          height: 4,
          width: `${p * 100}%`,
          background: theme.accent,
          borderRadius: 999,
        }}
      />
    </div>
  );
};

export const SceneAudio: React.FC<{src?: string}> = ({src}) => (
  src ? <Audio src={src} /> : <Audio src={staticFile('vo.mp3')} />
);

export const SafeFrame: React.FC<{children: React.ReactNode}> = ({children}) => (
  <AbsoluteFill style={{pointerEvents: 'none'}}>{children}</AbsoluteFill>
);
