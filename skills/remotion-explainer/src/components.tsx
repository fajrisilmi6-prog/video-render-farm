import React from 'react';
import {Easing, interpolate, spring, useVideoConfig} from 'remotion';
import {jakarta, jetbrainsMono, manrope} from './fonts';
import {COLORS, LAYOUT, SAFE, SUBTITLE, themeColors} from './theme';
import type {Expression, RemotionScene} from './types';

export const EASE_OUT = Easing.bezier(0.22, 1, 0.36, 1);

export const SafeArea: React.FC<{children: React.ReactNode}> = ({children}) => (
  <div
    style={{
      position: 'absolute',
      left: SAFE.left,
      top: SAFE.top,
      width: SAFE.width,
      height: SAFE.height,
      overflow: 'hidden',
    }}
  >
    {children}
  </div>
);

const Card: React.FC<{
  children: React.ReactNode;
  theme: RemotionScene['theme'];
  style?: React.CSSProperties;
}> = ({children, theme, style}) => {
  const c = themeColors(theme);
  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        borderRadius: 36,
        background: c.card,
        border: `2px solid ${c.border}`,
        boxShadow: `0 24px 60px ${theme === 'dark' ? 'rgba(0,0,0,0.35)' : 'rgba(31,27,23,0.08)'}`,
        padding: 40,
        boxSizing: 'border-box',
        display: 'flex',
        flexDirection: 'column',
        ...style,
      }}
    >
      {children}
    </div>
  );
};

const Kicker: React.FC<{
  text?: string;
  theme: RemotionScene['theme'];
  localFrame: number;
}> = ({text, theme, localFrame}) => {
  const {fps} = useVideoConfig();
  if (!text) return null;
  const pop = spring({
    frame: localFrame,
    fps,
    config: {damping: 14, stiffness: 170, mass: 0.8},
  });
  return (
    <div
      style={{
        alignSelf: 'flex-start',
        background: COLORS.accent,
        color: '#FFFFFF',
        fontFamily: manrope,
        fontSize: 24,
        fontWeight: 600,
        letterSpacing: 1,
        padding: '10px 22px',
        borderRadius: 999,
        marginBottom: 26,
        transform: `scale(${0.9 + 0.1 * pop})`,
        transformOrigin: 'left center',
        opacity: pop,
      }}
    >
      {text}
    </div>
  );
};

export const Mascot: React.FC<{
  expression: Expression;
  theme: RemotionScene['theme'];
  localFrame: number;
}> = ({expression, theme, localFrame}) => {
  const bob = Math.sin(localFrame / 18) * 8;
  const tilt = Math.sin(localFrame / 26) * 2.5;
  const c = themeColors(theme);
  const eye = (cx: number) => (
    <circle
      cx={cx}
      cy={expression === 'thinking' ? 70 : 74}
      r={expression === 'alert' ? 10 : 8}
      fill={COLORS.ink}
    />
  );
  const mouth =
    expression === 'happy'
      ? 'M56 100 Q80 124 104 100'
      : expression === 'alert'
        ? 'M68 108 Q80 96 92 108'
        : expression === 'thinking'
          ? 'M64 106 L92 104'
          : 'M66 104 L94 104';

  return (
    <div
      style={{
        position: 'absolute',
        left: SAFE.width - LAYOUT.mascotSize - 20,
        top: LAYOUT.mascotTop,
        transform: `translateY(${bob}px) rotate(${tilt}deg)`,
        filter: 'drop-shadow(0 10px 14px rgba(0,0,0,0.18))',
      }}
    >
      <svg width={LAYOUT.mascotSize} height={LAYOUT.mascotSize} viewBox="0 0 160 160">
        <circle cx="80" cy="80" r="72" fill={COLORS.accent} />
        <circle cx="80" cy="80" r="60" fill={theme === 'dark' ? '#FFE7D6' : '#FFF3E8'} />
        {eye(60)}
        {eye(100)}
        {expression === 'thinking' ? (
          <path
            d="M52 56 Q60 48 68 55"
            stroke={COLORS.ink}
            strokeWidth={5}
            fill="none"
            strokeLinecap="round"
          />
        ) : null}
        {expression === 'alert' ? (
          <g stroke={COLORS.ink} strokeWidth={5} strokeLinecap="round">
            <path d="M50 54 L68 58" />
            <path d="M110 54 L92 58" />
          </g>
        ) : null}
        <path d={mouth} stroke={COLORS.ink} strokeWidth={6} fill="none" strokeLinecap="round" />
        <circle cx="34" cy="94" r="8" fill={COLORS.fail} opacity={expression === 'alert' ? 0.7 : 0.25} />
        <circle
          cx="126"
          cy="94"
          r="8"
          fill={COLORS.success}
          opacity={expression === 'happy' ? 0.7 : 0.25}
        />
      </svg>
    </div>
  );
};

const ChecklistCard: React.FC<{
  scene: RemotionScene;
  progress: number;
  localFrame: number;
}> = ({scene, progress, localFrame}) => {
  const {fps} = useVideoConfig();
  const c = themeColors(scene.theme);
  const items = scene.items ?? [];
  const done = Math.min(items.length, Math.floor(progress * (items.length + 0.6)));
  return (
    <Card theme={scene.theme}>
      <Kicker text={scene.badge} theme={scene.theme} localFrame={localFrame} />
      <div style={{flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-evenly'}}>
        {items.map((item, i) => {
        const checked = i < done;
        const enter = spring({
          frame: localFrame - i * 6,
          fps,
          config: {damping: 15, stiffness: 165, mass: 0.9},
        });
        const pulse = checked ? 1 + 0.08 * Math.max(0, Math.sin(localFrame / 7)) : 1;
        return (
          <div
            key={item}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 22,
              padding: '20px 0',
              borderBottom: i === items.length - 1 ? 'none' : `2px solid ${c.border}`,
              opacity: enter,
              transform: `translateX(${-24 * (1 - enter)}px)`,
            }}
          >
            <div
              style={{
                width: 52,
                height: 52,
                borderRadius: 999,
                background: checked ? COLORS.accent : 'transparent',
                border: `3px solid ${checked ? COLORS.accent : c.border}`,
                color: checked ? '#FFFFFF' : c.muted,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontFamily: jakarta,
                fontSize: 28,
                fontWeight: 800,
                transform: `scale(${pulse})`,
              }}
            >
              {checked ? '✓' : i + 1}
            </div>
            <div style={{fontFamily: jakarta, fontSize: 34, color: c.foreground, fontWeight: 600}}>
              {item}
            </div>
          </div>
        );
      })}
      </div>
      <div style={{marginTop: 12, fontFamily: manrope, fontSize: 22, color: c.muted}}>
        {done}/{items.length} langkah selesai
      </div>
    </Card>
  );
};

const PhoneMockup: React.FC<{scene: RemotionScene; progress: number}> = ({scene, progress}) => {
  const c = themeColors(scene.theme);
  const ok = scene.status !== 'fail';
  const pulse = 1 + 0.02 * Math.sin(progress * Math.PI * 4);
  return (
    <Card theme={scene.theme} style={{alignItems: 'center', justifyContent: 'center'}}>
      <div
        style={{
          width: 330,
          height: 560,
          borderRadius: 44,
          border: `8px solid ${scene.theme === 'dark' ? '#3A3A42' : '#2B2622'}`,
          background: scene.theme === 'dark' ? '#111114' : '#FFFFFF',
          boxSizing: 'border-box',
          padding: 22,
          transform: `scale(${pulse})`,
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        <div style={{height: 16, width: 100, borderRadius: 8, background: c.border, alignSelf: 'center'}} />
        <div
          style={{
            marginTop: 26,
            fontFamily: jakarta,
            fontSize: 34,
            fontWeight: 800,
            color: c.foreground,
            textAlign: 'center',
          }}
        >
          {ok ? 'Berhasil' : 'Gagal'}
        </div>
        <div
          style={{
            marginTop: 14,
            fontFamily: manrope,
            fontSize: 22,
            color: ok ? COLORS.success : COLORS.fail,
            textAlign: 'center',
          }}
        >
          {ok ? 'Job terkirim ke runner' : 'Cek format job lagi'}
        </div>
        <div
          style={{
            marginTop: 28,
            flex: 1,
            borderRadius: 22,
            border: `3px dashed ${scene.highlightSafeZone ? COLORS.accent : c.border}`,
            background: scene.highlightSafeZone ? 'rgba(224,99,42,0.08)' : 'transparent',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 24,
            textAlign: 'center',
            fontFamily: manrope,
            fontSize: 22,
            color: c.muted,
          }}
        >
          {scene.highlightSafeZone
            ? 'Area aman: teks di dalam garis ini'
            : 'Pratinjau kartu explainer'}
        </div>
      </div>
    </Card>
  );
};

const CodeCard: React.FC<{
  scene: RemotionScene;
  progress: number;
  localFrame: number;
}> = ({scene, progress, localFrame}) => {
  const {fps} = useVideoConfig();
  const lines = scene.lines ?? [];
  const visibleLines = Math.min(lines.length, Math.floor(progress * (lines.length + 0.4)) + 1);
  const activeLine = visibleLines - 1;
  const cursorOn = Math.floor(localFrame / 12) % 2 === 0;
  return (
    <Card theme={scene.theme} style={{background: COLORS.codeCard}}>
      <Kicker text={scene.badge} theme="dark" localFrame={localFrame} />
      <div style={{display: 'flex', gap: 10, marginBottom: 26}}>
        {['#FF605C', '#FFBD44', '#00CA4E'].map((color, i) => {
          const dot = spring({
            frame: localFrame - i * 3,
            fps,
            config: {damping: 14, stiffness: 200, mass: 0.6},
          });
          return (
            <div
              key={color}
              style={{
                width: 18,
                height: 18,
                borderRadius: 999,
                background: color,
                opacity: dot,
                transform: `scale(${dot})`,
              }}
            />
          );
        })}
      </div>
      <div style={{flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center'}}>
        {lines.slice(0, visibleLines).map((line, i) => {
        const enter = EASE_OUT(
          Math.min(1, Math.max(0, (localFrame - i * 6) / 10)),
        );
        const isActive = i === activeLine;
        return (
          <div
            key={`${i}-${line}`}
            style={{
              fontFamily: jetbrainsMono,
              fontSize: 28,
              color: i === 0 ? COLORS.accent : '#E8E6E3',
              marginBottom: 18,
              lineHeight: 1.38,
              paddingLeft: 18,
              borderLeft: `3px solid ${isActive ? COLORS.accent : 'transparent'}`,
              opacity: (isActive ? 1 : 0.78) * enter,
              transform: `translateX(${18 * (1 - enter)}px)`,
            }}
          >
            {line}
            {isActive ? (
              <span
                style={{
                  display: 'inline-block',
                  width: 12,
                  height: 26,
                  marginLeft: 8,
                  verticalAlign: 'text-bottom',
                  background: COLORS.accent,
                  opacity: cursorOn ? 1 : 0,
                }}
              />
            ) : null}
          </div>
        );
      })}
      </div>
    </Card>
  );
};

const CtaProfile: React.FC<{scene: RemotionScene; localFrame: number}> = ({scene, localFrame}) => {
  const {fps} = useVideoConfig();
  const c = themeColors(scene.theme);
  const profile = scene.profile ?? {
    name: 'Muhammad Al-Fajri Silmi',
    handle: '@mhfajri_silmi',
    bio: 'AI Engineer · mhfajrisilmi.my.id',
  };
  const pop = spring({
    frame: localFrame,
    fps,
    config: {damping: 12, stiffness: 180, mass: 0.9},
  });
  const halo = 1 + 0.06 * Math.max(0, Math.sin(localFrame / 9));
  const shimmer = ((localFrame % 54) / 54) * 140 - 20;

  return (
    <Card theme={scene.theme} style={{alignItems: 'center', justifyContent: 'center'}}>
      <div
        style={{
          position: 'relative',
          width: 170,
          height: 170,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          transform: `scale(${pop})`,
        }}
      >
        <div
          style={{
            position: 'absolute',
            width: 170,
            height: 170,
            borderRadius: 999,
            border: `3px solid ${COLORS.accent}`,
            opacity: 0.45,
            transform: `scale(${halo})`,
          }}
        />
        <div
          style={{
            width: 170,
            height: 170,
            borderRadius: 999,
            background: COLORS.accent,
            color: '#FFFFFF',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontFamily: jakarta,
            fontSize: 72,
            fontWeight: 800,
          }}
        >
          {profile.name.slice(0, 1).toUpperCase()}
        </div>
      </div>
      <div style={{marginTop: 28, fontFamily: jakarta, fontSize: 46, fontWeight: 800, color: c.foreground}}>
        {profile.name}
      </div>
      <div style={{marginTop: 6, fontFamily: manrope, fontSize: 26, color: COLORS.accent}}>
        {profile.handle}
      </div>
      {profile.bio ? (
        <div style={{marginTop: 18, fontFamily: manrope, fontSize: 24, color: c.muted, textAlign: 'center'}}>
          {profile.bio}
        </div>
      ) : null}
      <div
        style={{
          marginTop: 36,
          position: 'relative',
          overflow: 'hidden',
          background: COLORS.accent,
          color: '#FFFFFF',
          fontFamily: jakarta,
          fontSize: 30,
          fontWeight: 800,
          padding: '20px 46px',
          borderRadius: 999,
        }}
      >
        <span style={{position: 'relative', zIndex: 1}}>{scene.cta ?? 'Simpan & Follow'}</span>
        <span
          style={{
            position: 'absolute',
            top: -40,
            bottom: -40,
            left: `${shimmer}%`,
            width: 60,
            transform: 'rotate(18deg)',
            background: 'rgba(255,255,255,0.22)',
          }}
        />
      </div>
    </Card>
  );
};

export const SceneCard: React.FC<{
  scene: RemotionScene;
  progress: number;
  localFrame: number;
}> = ({scene, progress, localFrame}) => {
  switch (scene.type) {
    case 'checklist_card':
      return <ChecklistCard scene={scene} progress={progress} localFrame={localFrame} />;
    case 'phone_mockup':
      return <PhoneMockup scene={scene} progress={progress} />;
    case 'code_card':
      return <CodeCard scene={scene} progress={progress} localFrame={localFrame} />;
    case 'cta_profile':
      return <CtaProfile scene={scene} localFrame={localFrame} />;
    default:
      return null;
  }
};

/** Dipertahankan untuk kompatibilitas: fade halus tanpa memudarkan ke kosong. */
export const sceneOpacity = (localMs: number, durationMs: number) =>
  interpolate(localMs, [0, 220, Math.max(221, durationMs)], [0, 1, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

export const SUBTITLE_COLORS = SUBTITLE;
