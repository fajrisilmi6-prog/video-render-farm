import React from 'react';
import {
  AbsoluteFill,
  Audio,
  CalculateMetadataFunction,
  Img,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import {jakarta} from './fonts';
import {SAFE_ZONE, SUBTITLE_TOP, TOP_PILL_TOP, TOP_PILL_LEFT, TOP_PILL_RIGHT, CARD_LEFT, CARD_WIDTH, CARD_TOP} from './theme';
import type {WordTimestamp} from './types';

export type FlatChapterId = 0 | 1 | 2 | 3 | 4 | 5;

export type FlatPose =
  | 'neutral'
  | 'happy'
  | 'surprised'
  | 'inviting'
  | 'pointing'
  | 'thumb'
  | 'crossed';

export type FlatCard = {
  id: string;
  label: string;
  sub?: string;
  icon: CardIconName;
  primary?: boolean;
  highlight?: boolean;
  triggerWord?: string;
  burst?: string;
  /** Angka raksasa hook (scene 0): font besar di frame pertama agar hook terbaca tanpa suara. */
  heroNumber?: string;
  /** Teks kecil di samping angka raksasa, mis. "miliar / 3 hari". */
  heroUnit?: string;
};

export type FlatScene = {
  chapter: FlatChapterId;
  chunkId: string;
  title: string;
  narration: string;
  cards: FlatCard[];
  pose: FlatPose;
  flow?: boolean;
  startMs: number;
  endMs: number;
};

export type FlatChapter = {
  id: number;
  title: string;
  sky: string;
};

export type FlatExplainerProps = {
  title: string;
  voice: string;
  fps: number;
  width: number;
  height: number;
  audioDuration: number;
  chapters: FlatChapter[];
  scenes: FlatScene[];
  wordTimestamps: WordTimestamp[];
  profile?: {
    name: string;
    handle: string;
    bio?: string;
  };
  cta?: string;
  /** Maskot tetap untuk semua video berita (2026-12-09). Default "fajri". */
  persona?: string;
};

export type CardIconName =
  | 'target'
  | 'bolt'
  | 'folder'
  | 'file'
  | 'code'
  | 'spark'
  | 'gear'
  | 'shield'
  | 'check'
  | 'star'
  | 'video'
  | 'book'
  | 'upload'
  | 'search'
  | 'thumbs-up'
  | 'download'
  | 'message';

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

const hexToRgb = (hex: string): [number, number, number] => {
  const h = hex.replace('#', '');
  return [
    parseInt(h.slice(0, 2), 16),
    parseInt(h.slice(2, 4), 16),
    parseInt(h.slice(4, 6), 16),
  ];
};

const mixHex = (a: string, b: string, t: number): string => {
  const ca = hexToRgb(a);
  const cb = hexToRgb(b);
  const k = clamp01(t);
  const m = ca.map((v, i) => Math.round(v + (cb[i] - v) * k));
  return `#${m.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
};

const getActiveSceneIndex = (scenes: FlatScene[], tMs: number): number => {
  if (scenes.length === 0) return 0;
  for (let i = 0; i < scenes.length; i++) {
    if (tMs < scenes[i].endMs) return i;
  }
  return scenes.length - 1;
};

const Icon: React.FC<{name: CardIconName; size?: number}> = ({name, size = 52}) => {
  const NAVY = '#1B2A49';
  // ponytail: stroke-only base tanpa fill agar fill eksplisit per ikon tidak tertimpa.
  const props = {
    stroke: NAVY,
    strokeWidth: 3.4,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
  };
  switch (name) {
    case 'target':
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden>
          <circle cx="32" cy="32" r="22" fill="#F5A623" {...props} />
          <circle cx="32" cy="32" r="12" fill="#FFFFFF" {...props} />
          <circle cx="32" cy="32" r="4.5" fill={NAVY} />
        </svg>
      );
    case 'bolt':
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden>
          <path d="M36 4 L14 36 L29 36 L24 60 L50 26 L34 26 Z" fill="#FFD23F" {...props} />
        </svg>
      );
    case 'folder':
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden>
          <path d="M6 14 h18 l6 8 h28 v28 H6 Z" fill="#FFD23F" {...props} />
        </svg>
      );
    case 'file':
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden>
          <path d="M14 6 h24 l12 12 v40 H14 Z" fill="#FFFFFF" {...props} />
          <path d="M38 6 v12 h12" fill="#FFD23F" {...props} />
          <path d="M22 30 h20 M22 40 h20 M22 50 h12" fill="none" {...props} />
        </svg>
      );
    case 'code':
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden>
          <rect x="6" y="12" width="52" height="40" rx="8" fill="#1B2A49" {...props} />
          <path d="M22 26 l-8 6 8 6 M42 26 l8 6 -8 6" fill="none" stroke="#FFFFFF" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'spark':
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden>
          <path d="M32 4 L38 24 L58 32 L38 40 L32 60 L26 40 L6 32 L26 24 Z" fill="#FFD23F" {...props} />
        </svg>
      );
    case 'gear':
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden>
          <circle cx="32" cy="32" r="10" fill="#FFFFFF" {...props} />
          <path d="M32 6 v10 M32 48 v10 M6 32 h10 M48 32 h10 M14 14 l7 7 M43 43 l7 7 M50 14 l-7 7 M21 43 l-7 7" fill="none" {...props} />
        </svg>
      );
    case 'shield':
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden>
          <path d="M32 4 L54 12 V32 C54 48 44 56 32 60 C20 56 10 48 10 32 V12 Z" fill="#7BC043" {...props} />
          <path d="M22 32 l8 8 l14 -16" fill="none" stroke="#FFFFFF" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'check':
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden>
          <circle cx="32" cy="32" r="24" fill="#7BC043" {...props} />
          <path d="M20 34 l9 9 l16 -18" fill="none" stroke="#FFFFFF" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'star':
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden>
          <path d="M32 4 l8 18 20 2 -15 13 4 20 -17 -10 -17 10 4 -20 -15 -13 20 -2 Z" fill="#FFD23F" {...props} />
        </svg>
      );
    case 'video':
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden>
          <rect x="6" y="14" width="36" height="36" rx="8" fill="#FFFFFF" {...props} />
          <path d="M42 28 l16 -10 v28 l-16 -10 Z" fill="#F5A623" {...props} />
        </svg>
      );
    case 'book':
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden>
          <path d="M12 10 h40 v44 H12 Z" fill="#FFFFFF" {...props} />
          <path d="M20 22 h24 M20 32 h24 M20 42 h16" {...props} />
        </svg>
      );
    case 'upload':
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden>
          <path d="M32 54 V14 M16 28 l16 -16 16 16" fill="none" {...props} />
          <path d="M10 54 h44" {...props} />
        </svg>
      );
    case 'search':
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden>
          <circle cx="28" cy="28" r="18" fill="#FFFFFF" {...props} />
          <path d="M42 42 l14 14" fill="none" {...props} />
        </svg>
      );
    case 'thumbs-up':
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden>
          <path d="M16 28 v26 H8 V28 Z M16 54 h24 c6 0 10 -4 10 -10 v-6 l4 -6 c1 -2 0 -6 -3 -6 H22 l3 -12 c0 -4 -8 -4 -10 0 l-4 12 -7 3 Z" fill="#FFD23F" {...props} />
        </svg>
      );
    case 'download':
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden>
          <path d="M32 10 v32 M16 28 l16 16 16 -16" fill="none" {...props} />
          <path d="M10 54 h44" {...props} />
        </svg>
      );
    case 'message':
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden>
          <path d="M8 10 h48 v36 H28 l-14 12 v-12 H8 Z" fill="#FFFFFF" {...props} />
          <path d="M18 24 h28 M18 34 h18" {...props} />
        </svg>
      );
    default:
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden>
          <circle cx="32" cy="32" r="22" fill="#FFD23F" {...props} />
        </svg>
      );
  }
};

const hairColorForPersona = (persona?: string): string => {
  switch (persona) {
    case 'budi':
      return '#3B2416';
    case 'sari':
      return '#2B1A12';
    default:
      return '#141414';
  }
};

const Mascot: React.FC<{
  pose: FlatPose;
  prevPose: FlatPose;
  poseAge: number;
  frame: number;
  fps: number;
  speaking: boolean;
  /** 0..1 kesiapan bicara untuk frame ini (dari word timestamps). */
  speechAmount: number;
  width?: number;
  /** Identitas maskot tetap semua video berita (2026-12-09): "fajri" = satu persona. */
  persona?: string;
}> = ({pose, prevPose, poseAge, frame, fps, speaking, speechAmount, width = 380, persona}) => {
  const isFajri = persona === 'fajri';
  // Palet persona Fajri: kulit sawo matang, rambut hitam pekat, jas navy, kemeja putih, dasi lime.
  const skin = isFajri ? '#B07A4E' : '#C9976B';
  const hair = isFajri ? '#141414' : hairColorForPersona(persona);
  const suit = isFajri ? '#1B2A49' : '#17171F';
  const shirt = '#FFFFFF';
  const tie = isFajri ? '#B8F266' : '#FFD23F';
  const breath = Math.sin((frame / fps) * Math.PI * 2 * 0.9) * 2;
  const blinkCycle = Math.floor(frame / (fps * 3.5));
  const inBlink = (frame % (fps * 3.5)) < 4 && blinkCycle % 2 === 0;
  // Mulut mengikuti edge-tts: speechAmount naik turun per kata, bukan sinus bebas.
  const mouthOpen = speaking ? Math.round(3 + speechAmount * 7) : 0;

  const browY = pose === 'surprised' ? -4 : pose === 'crossed' ? 2 : 0;
  const browTilt = pose === 'crossed' ? 'rotate(-6 100 92)' : '';

  const arms: Record<FlatPose, {left: string; right: string; leftHand: [number, number]; rightHand: [number, number]}> = {
    neutral: {left: 'M78 250 Q58 318 70 372', right: 'M222 250 Q244 318 232 372', leftHand: [70, 380], rightHand: [232, 380]},
    happy: {left: 'M78 250 Q48 300 42 240', right: 'M222 250 Q254 300 262 240', leftHand: [42, 232], rightHand: [262, 232]},
    surprised: {left: 'M78 250 Q44 280 40 210', right: 'M222 250 Q258 280 262 210', leftHand: [40, 202], rightHand: [262, 202]},
    inviting: {left: 'M78 250 Q58 318 70 372', right: 'M222 250 Q268 282 268 232', leftHand: [70, 380], rightHand: [272, 226]},
    pointing: {left: 'M78 250 Q58 318 70 372', right: 'M222 250 Q286 262 316 238', leftHand: [70, 380], rightHand: [324, 234]},
    thumb: {left: 'M78 250 Q58 318 70 372', right: 'M222 250 Q262 262 274 216', leftHand: [70, 380], rightHand: [278, 210]},
    crossed: {left: 'M78 250 Q110 320 168 326 Q206 328 224 306', right: 'M222 250 Q192 320 134 326 Q100 328 82 306', leftHand: [166, 334], rightHand: [136, 334]},
  };
  const poseArm = arms[pose];
  const poseBlend = prevPose !== pose ? clamp01(poseAge / 10) : 1;
  const prevArm = prevPose !== pose ? arms[prevPose] : poseArm;
  const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
  const lerpHand = (a: [number, number], b: [number, number]): [number, number] => [
    Math.round(lerp(a[0], b[0], poseBlend)),
    Math.round(lerp(a[1], b[1], poseBlend)),
  ];
  const blendLeftHand = lerpHand(prevArm.leftHand, poseArm.leftHand);
  const blendRightHand = lerpHand(prevArm.rightHand, poseArm.rightHand);
  const poseScale = prevPose !== pose ? interpolate(clamp01(poseAge / 12), [0, 1], [0.96, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}) : 1;

  return (
    <svg width={width} height={width * 1.32} viewBox="0 0 300 396" aria-hidden="true" style={{overflow: 'visible'}}>
      <g transform={`translate(0 ${breath})`}>
        {/* kaki + sepatu */}
        <rect x="112" y="338" width="30" height="36" rx="8" fill="#16161F" stroke="#1B2A49" strokeWidth="4" />
        <rect x="164" y="338" width="30" height="36" rx="8" fill="#16161F" stroke="#1B2A49" strokeWidth="4" />
        <ellipse cx="122" cy="382" rx="30" ry="12" fill="#0E0E14" stroke="#1B2A49" strokeWidth="4" />
        <ellipse cx="182" cy="382" rx="30" ry="12" fill="#0E0E14" stroke="#1B2A49" strokeWidth="4" />
        <path d="M108 376 l10 -5 l6 4" fill="none" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" />
        <path d="M168 376 l10 -5 l6 4" fill="none" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" />

        {/* badan */}
        <path
          d="M86 206 Q150 190 214 206 L228 344 Q150 360 72 344 Z"
          fill={suit}
          stroke="#1B2A49"
          strokeWidth="4"
          strokeLinejoin="round"
        />
        <path d="M126 208 L150 278 L174 208 L164 336 L136 336 Z" fill={shirt} stroke="#1B2A49" strokeWidth="3.5" strokeLinejoin="round" />
        <path d="M150 222 L140 234 L150 306 L160 234 Z" fill={tie} stroke="#1B2A49" strokeWidth="3" strokeLinejoin="round" />
        <path d="M96 224 Q110 260 104 320" fill="none" stroke="#3A3A4A" strokeWidth="3.5" strokeLinecap="round" />
        <path d="M204 224 Q190 260 196 320" fill="none" stroke="#3A3A4A" strokeWidth="3.5" strokeLinecap="round" />
        <rect x="182" y="248" width="24" height="14" rx="4" fill="#FFFFFF" stroke="#1B2A49" strokeWidth="3" />

        {/* lengan dinamis: tangan interpolasi antar pose, path lengan tetap per pose */}
        <path d={prevPose !== pose && poseBlend < 1 ? prevArm.left : poseArm.left} fill="none" stroke={suit} strokeWidth="34" strokeLinecap="round" />
        <path d={prevPose !== pose && poseBlend < 1 ? prevArm.right : poseArm.right} fill="none" stroke={suit} strokeWidth="34" strokeLinecap="round" />
        <path d={prevPose !== pose && poseBlend < 1 ? prevArm.left : poseArm.left} fill="none" stroke="#1B2A49" strokeWidth="38" strokeLinecap="round" opacity="0.12" />
        <g transform={`scale(${poseScale}) translate(${150 - 150 * poseScale} 380)`}>
          <circle cx={blendLeftHand[0]} cy={blendLeftHand[1]} r="15" fill="#C68863" stroke="#1B2A49" strokeWidth="4" />
          <circle cx={blendRightHand[0]} cy={blendRightHand[1]} r="15" fill="#C68863" stroke="#1B2A49" strokeWidth="4" />
        </g>
        {pose === 'thumb' && (
          <path d="M278 210 q10 -18 2 -26 q-8 6 -8 16" fill="#C68863" stroke="#1B2A49" strokeWidth="4" strokeLinecap="round" />
        )}

        {/* kepala */}
        <path
          d="M78 108 Q78 44 150 44 Q222 44 222 108 Q222 172 150 180 Q78 172 78 108 Z"
          fill={skin}
          stroke="#1B2A49"
          strokeWidth="4"
          strokeLinejoin="round"
        />
        <path
          d="M74 104 Q70 36 150 32 Q232 34 228 100 Q210 58 168 56 Q120 62 104 82 Q86 96 74 104 Z"
          fill={hair}
          stroke="#1B2A49"
          strokeWidth="4"
          strokeLinejoin="round"
        />
        <g transform={`translate(0 ${browY}) ${browTilt}`}>
          <path d="M94 104 Q114 96 132 102" fill="none" stroke="#1B2A49" strokeWidth="6" strokeLinecap="round" />
          <path d="M168 102 Q186 96 206 104" fill="none" stroke="#1B2A49" strokeWidth="6" strokeLinecap="round" />
        </g>
        {inBlink ? (
          <>
            <path d="M98 122 Q114 128 130 122" fill="none" stroke="#1B2A49" strokeWidth="5" strokeLinecap="round" />
            <path d="M172 122 Q188 128 204 122" fill="none" stroke="#1B2A49" strokeWidth="5" strokeLinecap="round" />
          </>
        ) : (
          <>
            <circle cx="114" cy="120" r="6" fill="#1B2A49" />
            <circle cx="188" cy="120" r="6" fill="#1B2A49" />
          </>
        )}
        <path d="M150 122 Q146 138 152 144 Q158 148 164 144" fill="none" stroke="#1B2A49" strokeWidth="4" strokeLinecap="round" />
        {pose === 'surprised' && !speaking ? (
          <ellipse cx="150" cy="160" rx="12" ry={mouthOpen > 0 ? 9 : 7} fill="#FFFFFF" stroke="#1B2A49" strokeWidth="4" />
        ) : pose === 'crossed' ? (
          <path d="M128 160 Q150 154 172 160" fill="none" stroke="#1B2A49" strokeWidth="5" strokeLinecap="round" />
        ) : (
          <path
            d={`M124 156 Q150 ${162 + mouthOpen} 176 156`}
            fill="none"
            stroke="#1B2A49"
            strokeWidth="5"
            strokeLinecap="round"
          />
        )}
      </g>
    </svg>
  );
};

const Cloud: React.FC<{x: number; y: number; scale?: number}> = ({x, y, scale = 1}) => (
  <svg width={300 * scale} height={110 * scale} viewBox="0 0 300 110" style={{position: 'absolute', left: x, top: y}} aria-hidden>
    <path
      d="M30 82 a38 30 0 0 1 22 -56 a52 38 0 0 1 86 -16 a44 32 0 0 1 54 24 a32 28 0 0 1 78 16 a26 26 0 0 1 -2 32 Z"
      fill="#FFFFFF"
      stroke="#1B2A49"
      strokeWidth="4"
      strokeLinejoin="round"
    />
  </svg>
);

const Sun: React.FC<{frame: number}> = ({frame}) => {
  const rot = (frame / 30) * 8;
  return (
    <svg width="190" height="190" viewBox="0 0 190 190" style={{position: 'absolute', right: 70, top: 150}} aria-hidden>
      <g transform={`rotate(${rot} 95 95)`}>
        {Array.from({length: 12}).map((_, i) => {
          const a = (i * Math.PI) / 6;
          const x1 = 95 + Math.cos(a) * 48;
          const y1 = 95 + Math.sin(a) * 48;
          const x2 = 95 + Math.cos(a) * 78;
          const y2 = 95 + Math.sin(a) * 78;
          return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#FFD23F" strokeWidth="9" strokeLinecap="round" />;
        })}
      </g>
      <circle cx="95" cy="95" r="42" fill="#FFD23F" stroke="#1B2A49" strokeWidth="5" />
    </svg>
  );
};

const TopPill: React.FC<{title: string; chapter: number; totalChapters: number}> = ({title, chapter, totalChapters}) => (
  <div
    style={{
      position: 'absolute',
      left: TOP_PILL_LEFT,
      right: TOP_PILL_RIGHT,
      top: TOP_PILL_TOP,
      height: 92,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      padding: '0 28px',
      background: '#FFFFFF',
      border: '4px solid #1B2A49',
      borderRadius: 999,
      boxSizing: 'border-box',
    }}
  >
    <div
      style={{
        fontFamily: jakarta,
        fontSize: 32,
        fontWeight: 800,
        letterSpacing: '-0.01em',
        color: '#1B2A49',
        whiteSpace: 'nowrap',
        overflow: 'hidden',
        textOverflow: 'ellipsis',
        flex: 1,
        minWidth: 0,
      }}
    >
      {title}
    </div>
    <div style={{display: 'flex', gap: 10, marginLeft: 18, flexShrink: 0}}>
      {Array.from({length: totalChapters}).map((_, i) => (
        <div
          key={i}
          style={{
            width: 18,
            height: 18,
            borderRadius: 999,
            background: i <= chapter ? '#F5A623' : '#C8C8C8',
            border: '3px solid #1B2A49',
          }}
        />
      ))}
    </div>
  </div>
);

const Card: React.FC<{
  card: FlatCard;
  localFrame: number;
  frame: number;
  fps: number;
  style?: React.CSSProperties;
  hero?: boolean;
}> = ({card, localFrame, frame, fps, style, hero = false}) => {
  const pop = spring({frame: Math.max(0, localFrame), fps, config: {damping: 12, stiffness: 220, mass: 0.9}});
  const scale = interpolate(pop, [0, 1], [0.6, 1]);
  const overshoot = 1 + 0.08 * Math.sin(Math.min(1, Math.max(0, localFrame / 10)) * Math.PI);
  const burstScale = card.burst ? 1 + 0.08 * Math.sin((frame / 30) * Math.PI * 2) : 1;
  const primaryBg = card.primary ? '#FFD23F' : '#FFFFFF';
  // Frame 0 hook fix (2026-12-09): hero card memakai angka raksasa, bukan label 34px.
  const heroScale = hero ? interpolate(clamp01(localFrame / 8), [0, 1], [0.5, 1]) : 1;
  return (
    <div
      style={{
        transform: `scale(${scale * overshoot * burstScale * heroScale})`,
        opacity: clamp01(localFrame / 6),
        background: primaryBg,
        border: card.highlight ? '5px solid #F5A623' : '4px solid #1B2A49',
        borderRadius: 28,
        padding: hero ? '30px 28px' : '22px 24px',
        boxSizing: 'border-box',
        display: 'flex',
        alignItems: 'center',
        gap: 18,
        position: 'relative',
        ...style,
      }}
    >
      <div
        style={{
          width: hero ? 92 : 78,
          height: hero ? 92 : 78,
          borderRadius: 22,
          background: '#FFFFFF',
          border: '3.5px solid #1B2A49',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
        }}
      >
        <Icon name={card.icon} size={hero ? 64 : 52} />
      </div>
      <div style={{minWidth: 0, flex: 1}}>
        {hero && card.heroNumber ? (
          <>
            <div
              style={{
                fontFamily: jakarta,
                fontSize: 72,
                fontWeight: 800,
                lineHeight: 0.95,
                color: '#1B2A49',
                letterSpacing: '-0.02em',
                whiteSpace: 'normal',
                overflowWrap: 'anywhere',
              }}
            >
              {card.heroNumber}
              {card.heroUnit ? (
                <span style={{fontSize: 30, fontWeight: 800, marginLeft: 10}}>{card.heroUnit}</span>
              ) : null}
            </div>
            <div
              style={{
                marginTop: 2,
                fontFamily: jakarta,
                fontSize: 34,
                fontWeight: 800,
                lineHeight: 1.05,
                color: '#1B2A49',
                letterSpacing: '-0.01em',
              }}
            >
              {card.label}
            </div>
          </>
        ) : (
          <div
            style={{
              fontFamily: jakarta,
              fontSize: 34,
              fontWeight: 800,
              lineHeight: 1.05,
              color: '#1B2A49',
              letterSpacing: '-0.01em',
            }}
          >
            {card.label}
          </div>
        )}
        {card.sub ? (
          <div
            style={{
              marginTop: 6,
              fontFamily: jakarta,
              fontSize: 25,
              fontWeight: 700,
              color: '#5A4A1F',
              lineHeight: 1.15,
            }}
          >
            {card.sub}
          </div>
        ) : null}
      </div>
      {card.burst ? (
        <div
          style={{
            position: 'absolute',
            top: -26,
            right: -18,
            background: '#F5A623',
            color: '#FFFFFF',
            border: '3.5px solid #1B2A49',
            borderRadius: 999,
            padding: '8px 16px',
            fontFamily: jakarta,
            fontSize: 22,
            fontWeight: 800,
            letterSpacing: '0.02em',
            transform: 'rotate(8deg)',
          }}
        >
          {card.burst}
        </div>
      ) : null}
    </div>
  );
};

const Subtitle: React.FC<{
  tMs: number;
  scene: FlatScene;
  sceneIndex: number;
  wordTimestamps: WordTimestamp[];
}> = ({tMs, scene, sceneIndex, wordTimestamps}) => {
  const sceneWords = wordTimestamps.filter((w) => w.scene_index === sceneIndex);
  const lastSpoken = (() => {
    let idx = -1;
    for (let i = 0; i < sceneWords.length; i++) {
      if (tMs >= sceneWords[i].start_ms) idx = i;
    }
    return idx;
  })();
  const CHUNK = 6;
  const chunkIdx = Math.min(CHUNK - 1, Math.max(0, Math.floor(Math.max(0, lastSpoken) / CHUNK)));
  const chunkWords = sceneWords.slice(chunkIdx * CHUNK, chunkIdx * CHUNK + CHUNK);

  return (
    <div
      style={{
        position: 'absolute',
        left: 56,
        right: 56,
        top: SUBTITLE_TOP,
        zIndex: 5,
        minHeight: 128,
        maxHeight: SAFE_ZONE.bottom - SUBTITLE_TOP - 8,
        overflow: 'hidden',
        // Solid (bukan 88%): landscape di belakang tidak boleh membayang menembus teks subtitle.
        background: '#111726',
        border: '4px solid #1B2A49',
        borderRadius: 34,
        padding: '22px 28px',
        boxSizing: 'border-box',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'center',
          gap: '10px 14px',
          fontFamily: jakarta,
          fontSize: 42,
          fontWeight: 800,
          lineHeight: 1.05,
          color: '#FFFFFF',
          textAlign: 'center',
        }}
      >
        {chunkWords.length === 0 ? (
          <span>{scene.title}</span>
        ) : (
          chunkWords.map((w, i) => {
            const idx = chunkIdx * CHUNK + i;
            const active = idx === lastSpoken;
            const spoken = tMs >= w.end_ms;
            return (
              <span
                key={`${w.start_ms}-${w.text}-${i}`}
                style={{
                  display: 'inline-block',
                  padding: '6px 14px',
                  borderRadius: 14,
                  background: active ? '#F5A623' : 'transparent',
                  color: active ? '#1B2A49' : '#FFFFFF',
                  opacity: active || spoken ? 1 : 0.72,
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

export const calculateFlatMetadata: CalculateMetadataFunction<FlatExplainerProps> = ({props}) => {
  const fps = props.fps || 30;
  return {
    durationInFrames: Math.max(1, Math.ceil(((props.audioDuration || 0) + 0.5) * fps)),
    fps,
    width: props.width || 1080,
    height: props.height || 1920,
  };
};

export const FlatVectorVideo: React.FC<FlatExplainerProps> = (props) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const tMs = (frame / fps) * 1000;

  const chapters = props.chapters.length > 0 ? props.chapters : [{id: 0, title: props.title, sky: '#8FD3F4'}];
  const sceneIndex = getActiveSceneIndex(props.scenes, tMs);
  const scene = props.scenes[sceneIndex];
  if (!scene) {
    return <AbsoluteFill style={{backgroundColor: '#8FD3F4'}} />;
  }

  const chapter = chapters[scene.chapter] ?? chapters[chapters.length - 1];
  const prevChapter = sceneIndex > 0 ? chapters[props.scenes[sceneIndex - 1].chapter] : chapter;
  const chapterChanged = prevChapter.id !== chapter.id;
  const chapterLocalFrame = Math.max(0, frame - Math.round((scene.startMs / 1000) * fps));
  const skyMix = chapterChanged ? clamp01(chapterLocalFrame / 12) : 1;
  const sky = mixHex(prevChapter.sky, chapter.sky, skyMix);
  const cloudWipe = chapterChanged && chapterLocalFrame < 12 ? clamp01(chapterLocalFrame / 12) : 0;
  const cloudX = interpolate(cloudWipe, [0, 1], [-520, 1120]);

  const sceneWords = props.wordTimestamps.filter((w) => w.scene_index === sceneIndex);
  const speaking = sceneWords.some((w) => tMs >= w.start_ms && tMs <= w.end_ms);
  // Mulut mengikuti kata aktif: speechAmount 0..1 dari posisi tMs di dalam kata.
  const activeWord = sceneWords.find((w) => tMs >= w.start_ms && tMs <= w.end_ms);
  const speechAmount = activeWord
    ? clamp01((tMs - activeWord.start_ms) / Math.max(1, activeWord.end_ms - activeWord.start_ms))
    : 0;
  const prevPose: FlatPose = sceneIndex > 0 ? props.scenes[sceneIndex - 1].pose : scene.pose;
  const poseAge = Math.max(0, Math.round(((tMs - scene.startMs) / 1000) * fps));

  const localFrame = Math.max(0, Math.round(((tMs - scene.startMs) / 1000) * fps));
  // Kartu multi muncul saat kata triggernya diucapkan (fallback: delay tetap).
  const cardLocalFrame = (cardIndex: number, card: FlatCard): number => {
    const trigger = card.triggerWord
      ? sceneWords.find((w) => w.text.toLowerCase() === card.triggerWord!.toLowerCase())
      : undefined;
    if (trigger) {
      return Math.max(0, Math.round(((tMs - trigger.start_ms) / 1000) * fps));
    }
    return localFrame - cardIndex * (scene.cards.length > 1 ? 14 : 0);
  };

  const mascotLeft = 64;
  // Ground contact per job: sepatu maskot (viewBox y≈394, skala 380/300 ≈ +499px
  // dari top) harus napak tepat di garis batas lantai landscape job ini.
  // Job kantor ini batas lantainya y=1400 -> top 890 menaruh sepatu di 1389
  // (napak ±11px di atas garis). Job lain pakai batasnya sendiri.
  const mascotTop = 890;

  const handle = props.profile?.handle ?? '@mhfajri_silmi';

  return (
    <AbsoluteFill style={{backgroundColor: sky, overflow: 'hidden'}}>
      <Audio src={staticFile('vo.mp3')} />

      <Sun frame={frame} />
      <Cloud x={-40 + ((frame / fps) * 14) % 140} y={220} scale={0.9} />
      <Cloud x={640 - ((frame / fps) * 8) % 180} y={320} scale={1.15} />
      <Cloud x={180 + ((frame / fps) * 10) % 120} y={410} scale={0.72} />

      <Img
        src={staticFile('job-assets/landscape.svg')}
        width={1080}
        height={1920}
        style={{position: 'absolute', left: 0, top: 0}}
      />

      <div style={{position: 'absolute', left: mascotLeft, top: mascotTop}}>
        {/* bayangan tanah di bawah sepatu — tanpa ini maskot selalu terlihat melayang */}
        <svg
          width={380}
          height={44}
          viewBox="0 0 300 36"
          style={{position: 'absolute', left: 0, top: 470, overflow: 'visible'}}
          aria-hidden
        >
          <ellipse cx="152" cy="18" rx="128" ry="13" fill="#1B2A49" opacity="0.28" />
        </svg>
        <Mascot
          pose={scene.pose}
          prevPose={prevPose}
          poseAge={poseAge}
          frame={frame}
          fps={fps}
          speaking={speaking}
          speechAmount={speechAmount}
          width={380}
          persona={props.persona ?? 'fajri'}
        />
      </div>

      <TopPill title={chapter.title} chapter={scene.chapter} totalChapters={chapters.length} />

      <div style={{position: 'absolute', left: CARD_LEFT, top: CARD_TOP, width: CARD_WIDTH}}>
        {scene.cards.map((card, i) => (
          <div key={card.id} style={{marginBottom: i < scene.cards.length - 1 ? 22 : 0}}>
            <Card card={card} localFrame={cardLocalFrame(i, card)} frame={frame} fps={fps} hero={sceneIndex === 0 && i === 0} />
          </div>
        ))}

        {scene.flow ? (
          <div
            style={{
              marginTop: 18,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 14,
            }}
          >
            <div style={{height: 6, width: 110, background: '#1B2A49', borderRadius: 999}} />
            <svg width="34" height="34" viewBox="0 0 34 34" aria-hidden>
              <path d="M8 17 H24 M18 8 L26 17 L18 26" fill="none" stroke="#1B2A49" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <div style={{height: 6, width: 110, background: '#1B2A49', borderRadius: 999}} />
          </div>
        ) : null}

        {scene.chapter === 4 ? (
          <div style={{position: 'absolute', right: -8, top: -34}}>
            <svg width="120" height="72" viewBox="0 0 120 72" aria-hidden>
              <path d="M10 36 L20 14 L36 30 L52 8 L68 30 L84 14 L96 34 L112 16 L108 52 Q60 66 12 52 Z" fill="#FFD23F" stroke="#1B2A49" strokeWidth="4" strokeLinejoin="round" />
            </svg>
          </div>
        ) : null}
      </div>

      {cloudWipe > 0 ? (
        <div
          style={{
            position: 'absolute',
            left: cloudX,
            top: 0,
            width: 520,
            height: '100%',
            background: '#FFFFFF',
            opacity: 0.92 * (1 - cloudWipe * 0.35),
            transform: 'skewX(-12deg)',
          }}
        />
      ) : null}

      <Subtitle tMs={tMs} scene={scene} sceneIndex={sceneIndex} wordTimestamps={props.wordTimestamps} />

      <div
        style={{
          position: 'absolute',
          left: SAFE_ZONE.left,
          // Tepat di bawah sepatu maskot (berakhir y1391), di atas kotak subtitle
          // (mulai 1444). right:880 sebelumnya memotong teks di tepi kiri frame.
          top: SUBTITLE_TOP - 48,
          zIndex: 4,
          fontFamily: jakarta,
          fontSize: 24,
          fontWeight: 800,
          color: '#1B2A49',
          // Pill putih: navy polos tenggelam di atas bukit hijau landscape.
          background: '#FFFFFF',
          border: '3px solid #1B2A49',
          borderRadius: 999,
          padding: '5px 16px',
        }}
      >
        {handle}
      </div>
    </AbsoluteFill>
  );
};
