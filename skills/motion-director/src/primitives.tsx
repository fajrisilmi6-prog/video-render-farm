import React from 'react';
import {AbsoluteFill, spring} from 'remotion';
import {jakarta} from './fonts';
import type {MotionTheme} from './theme';
import type {TransitionKind} from './types';

export const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
export const easeOut = (t: number) => 1 - Math.pow(1 - clamp01(t), 3);

export const enter = (frame: number, fps: number, delay = 0, damping = 15) =>
  spring({
    frame: Math.max(0, frame - delay),
    fps,
    config: {damping, stiffness: 170, mass: 0.8},
  });

export const cardBase = (theme: MotionTheme): React.CSSProperties => ({
  background: theme.card,
  border: `2px solid ${theme.border}`,
  borderRadius: 28,
  boxShadow: theme.shadow,
  color: theme.ink,
  boxSizing: 'border-box',
});

export const SceneBackdrop: React.FC<{theme: MotionTheme; frame: number; fps: number; seed: number}> = ({
  theme,
  frame,
  fps,
  seed,
}) => {
  const t = frame / fps;
  const x = 16 + ((seed * 17) % 42);
  const y = 18 + ((seed * 23) % 35);
  const drift = Math.sin(t * 0.55 + seed) * 4;
  return (
    <AbsoluteFill style={{backgroundColor: theme.bg, overflow: 'hidden'}}>
      <AbsoluteFill
        style={{
          background: `radial-gradient(52% 36% at ${x + drift}% ${y}%, ${theme.accent}2B 0%, transparent 68%),
            radial-gradient(46% 32% at ${92 - drift}% ${76 - y / 8}%, ${theme.accent2}33 0%, transparent 66%),
            linear-gradient(155deg, ${theme.bg} 0%, ${theme.bg2} 100%)`,
        }}
      />
      <AbsoluteFill
        style={{
          backgroundImage: `linear-gradient(${theme.border}12 1px, transparent 1px), linear-gradient(90deg, ${theme.border}12 1px, transparent 1px)`,
          backgroundSize: '52px 52px',
          opacity: theme.dark ? 0.38 : 0.55,
        }}
      />
      <div
        style={{
          position: 'absolute',
          width: 360,
          height: 360,
          borderRadius: 999,
          border: `2px solid ${theme.border}22`,
          left: -190 + Math.sin(t * 0.4) * 16,
          top: 420 + ((seed * 47) % 360),
        }}
      />
      <div
        style={{
          position: 'absolute',
          width: 210,
          height: 210,
          borderRadius: 999,
          border: `2px solid ${theme.border}1C`,
          right: -90,
          top: 240 + ((seed * 31) % 280),
        }}
      />
    </AbsoluteFill>
  );
};

export const SceneEnter: React.FC<{
  frame: number;
  fps: number;
  transition: TransitionKind;
  durationInFrames: number;
  children: React.ReactNode;
}> = ({frame, fps, transition, durationInFrames, children}) => {
  const p = easeOut(enter(frame, fps, 0, transition === 'whip' ? 11 : 15));
  const out = clamp01((durationInFrames - frame) / 8);
  let transform = 'none';
  if (transition === 'slide') transform = `translateX(${(1 - p) * 110}px)`;
  if (transition === 'whip') transform = `translateX(${(1 - p) * 240}px) skewX(${(1 - p) * -9}deg)`;
  if (transition === 'zoom') transform = `scale(${0.84 + p * 0.16})`;
  return (
    <AbsoluteFill
      style={{
        opacity: Math.min(p, out),
        transform,
        transformOrigin: '50% 50%',
      }}
    >
      {children}
    </AbsoluteFill>
  );
};

export const Badge: React.FC<{text?: string; theme: MotionTheme; mono?: string}> = ({text, theme, mono}) => {
  if (!text) return null;
  return (
    <div
      style={{
        alignSelf: 'flex-start',
        padding: '9px 18px',
        borderRadius: 999,
        border: `2px solid ${theme.border}`,
        background: theme.accent,
        color: theme.accentInk,
        fontFamily: mono || jakarta,
        fontSize: 22,
        fontWeight: 800,
        letterSpacing: '0.05em',
        textTransform: 'uppercase',
      }}
    >
      {text}
    </div>
  );
};

export const Kicker: React.FC<{text?: string; theme: MotionTheme}> = ({text, theme}) => {
  if (!text) return null;
  return (
    <div
      style={{
        fontFamily: jakarta,
        fontSize: 27,
        lineHeight: 1.2,
        fontWeight: 700,
        color: theme.muted,
        letterSpacing: '-0.01em',
      }}
    >
      {text}
    </div>
  );
};
