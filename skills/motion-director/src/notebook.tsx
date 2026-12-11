import React from 'react';
import {AbsoluteFill} from 'remotion';
import {caveat, patrickHand} from './fonts';
import type {MotionTheme} from './theme';
import type {NotebookElement, NotebookIllustration, NotebookMood, WordTimestamp} from './types';
import {clamp01, easeOut, enter} from './primitives';

/**
 * Tema buku_sketcha — tiruan gaya Ngatmay "buku sketcha":
 * kertas bergaris + margin merah, stick figure doodle, ikon hand-drawn,
 * speech/thought bubble, caption pill putih highlight per-kata.
 * Semua animasi murni dari frame (deterministik, Remotion-safe).
 */

const INK = '#26221C';
const PAPER = '#F7F2E7';
const LINE = '#DCD3BE';
const MARGIN = '#E86C6C';
const HIGHLIGHT = '#FFE84A';
const RED_STRESS = '#E86C6C';
const BLUE_CIRCLE = '#3B82F6';
const MUTED_CAPTION = '#9A958A';

/** Progress 0..1 di window [start, start+duration] frame; semua terlihat saat frame>=start+duration. */
const prog = (frame: number, start: number, duration: number) =>
  clamp01((frame - start) / Math.max(1, duration));

const drawIn = (frame: number, fps: number, start: number, duration = 22) =>
  easeOut(prog(frame, start, duration * (30 / fps)));

/* ------------------------------------------------------------------ */
/* Mood stick figure                                                   */
/* ------------------------------------------------------------------ */

const MoodFace: React.FC<{mood: NotebookMood}> = ({mood}) => {
  if (mood === 'surprised') {
    return (
      <g stroke={INK} strokeWidth={5} strokeLinecap="round" fill="none">
        <circle cx={-14} cy={-58} r={9} />
        <circle cx={14} cy={-58} r={9} />
        <circle cx={-14} cy={-58} r={3.2} fill={INK} stroke="none" />
        <circle cx={14} cy={-58} r={3.2} fill={INK} stroke="none" />
        <ellipse cx={0} cy={-26} rx={11} ry={14} />
      </g>
    );
  }
  if (mood === 'worried' || mood === 'stressed') {
    return (
      <g stroke={INK} strokeWidth={5} strokeLinecap="round" fill="none">
        {/* satu alis terangkat */}
        <path d="M-22 -70 Q-13 -80 -4 -70" />
        <path d="M6 -64 Q13 -58 22 -64" />
        <circle cx={-13} cy={-54} r={4} fill={INK} stroke="none" />
        <circle cx={13} cy={-54} r={4} fill={INK} stroke="none" />
        {/* mulut wavy */}
        <path d="M-13 -22 Q-6 -29 0 -22 T13 -22" />
      </g>
    );
  }
  if (mood === 'thinking') {
    return (
      <g stroke={INK} strokeWidth={5} strokeLinecap="round" fill="none">
        <circle cx={-13} cy={-54} r={4} fill={INK} stroke="none" />
        <circle cx={13} cy={-54} r={4} fill={INK} stroke="none" />
        <path d="M-8 -24 L8 -24" />
        <text
          x={62}
          y={-20}
          fontFamily={patrickHand}
          fontSize={64}
          fontWeight={700}
          fill={INK}
          stroke="none"
        >
          ?
        </text>
      </g>
    );
  }
  return (
    <g stroke={INK} strokeWidth={5} strokeLinecap="round" fill="none">
      <circle cx={-13} cy={-54} r={4} fill={INK} stroke="none" />
      <circle cx={13} cy={-54} r={4} fill={INK} stroke="none" />
      <path d="M-9 -26 L9 -26" />
    </g>
  );
};

const StressHair: React.FC = () => (
  <path
    d="M-28 -88 L-16 -108 L-6 -88 L6 -110 L16 -88 L26 -104 L32 -84"
    fill="none"
    stroke={RED_STRESS}
    strokeWidth={6}
    strokeLinecap="round"
    strokeLinejoin="round"
    opacity={0.95}
  />
);

/** Stick figure penuh, proporsi seperti frame referensi (kepala besar, garis tangan). */
export const StickFigure: React.FC<{mood: NotebookMood; frame: number; fps: number; start?: number}> = ({
  mood,
  frame,
  fps,
  start = 0,
}) => {
  const d = drawIn(frame, fps, start, 20);
  const bob = Math.sin(frame / fps * Math.PI * 2 * 0.9) * 3;
  const strokeDash = 420;
  return (
    <g transform={`translate(0 ${bob})`}>
      {/* body, lengan, kaki */}
      <path
        d="M0 -6 L0 96 M-52 22 L0 30 L54 18 M0 96 L-30 150 M0 96 L32 148"
        stroke={INK}
        strokeWidth={7}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
        strokeDasharray={strokeDash}
        strokeDashoffset={strokeDash * (1 - d)}
      />
      {/* kepala */}
      <circle
        cx={0}
        cy={-52}
        r={46}
        fill="none"
        stroke={INK}
        strokeWidth={6}
        strokeDasharray={320}
        strokeDashoffset={320 * (1 - d)}
      />
      <g opacity={d}>{mood === 'stressed' || mood === 'worried' ? <StressHair /> : null}</g>
      <g opacity={d}>
        <MoodFace mood={mood} />
      </g>
    </g>
  );
};

/* ------------------------------------------------------------------ */
/* Ikon hand-drawn                                                     */
/* ------------------------------------------------------------------ */

const AlarmClock: React.FC<{frame: number; fps: number; start: number}> = ({frame, fps, start}) => {
  const p = drawIn(frame, fps, start, 16);
  const ring = Math.sin(frame / fps * Math.PI * 2 * 4 * 0.25) * (1 - p) * 2;
  return (
    <g transform={`translate(300 430) rotate(${ring}) scale(${0.9 + p * 0.1})`} opacity={p}>
      {/* lonceng + tape kuning */}
      <path d="M-70 -86 L-40 -122 M70 -86 L40 -122" stroke={HIGHLIGHT} strokeWidth={16} strokeLinecap="round" opacity={0.9} />
      <circle cx={-58} cy={-84} r={26} fill={RED_STRESS} stroke={INK} strokeWidth={5} />
      <circle cx={58} cy={-84} r={26} fill={RED_STRESS} stroke={INK} strokeWidth={5} />
      <circle cx={0} cy={0} r={78} fill={RED_STRESS} stroke={INK} strokeWidth={6} />
      <circle cx={0} cy={0} r={58} fill="#FFFFFF" stroke={INK} strokeWidth={4} />
      <path d="M0 0 L0 -38 M0 0 L30 18" stroke={INK} strokeWidth={6} strokeLinecap="round" />
      <path d="M-40 78 L-58 118 M40 78 L58 118" stroke="#F59E0B" strokeWidth={12} strokeLinecap="round" />
      <circle cx={-58} cy={126} r={12} fill="#F59E0B" stroke={INK} strokeWidth={4} />
      <circle cx={58} cy={126} r={12} fill="#F59E0B" stroke={INK} strokeWidth={4} />
    </g>
  );
};

const LaptopIcon: React.FC<{frame: number; fps: number; start: number}> = ({frame, fps, start}) => {
  const p = drawIn(frame, fps, start, 16);
  return (
    <g transform="translate(300 420)" opacity={p}>
      <rect x={-105} y={-78} width={210} height={140} rx={16} fill="#FFFFFF" stroke={INK} strokeWidth={6} />
      <rect x={-86} y={-58} width={172} height={96} rx={10} fill={INK} />
      <path d="M-70 -32 H70 M-70 -10 H50 M-70 12 H66" stroke="#FFFFFF" strokeWidth={5} strokeLinecap="round" opacity={0.85} />
      <path d="M-125 62 L125 62" stroke={INK} strokeWidth={8} strokeLinecap="round" />
      <rect x={-125} y={54} width={250} height={16} rx={8} fill={INK} />
    </g>
  );
};

const MagnifierIcon: React.FC<{frame: number; fps: number; start: number}> = ({frame, fps, start}) => {
  const p = drawIn(frame, fps, start, 16);
  return (
    <g transform="translate(720 420) rotate(12)" opacity={p}>
      <path d="M-40 -120 L-24 -152 M0 -126 L16 -158" stroke={HIGHLIGHT} strokeWidth={10} strokeLinecap="round" />
      <circle cx={0} cy={0} r={82} fill="#DFF3FF" stroke={INK} strokeWidth={7} />
      <circle cx={0} cy={0} r={82} fill="none" stroke="#FFFFFF" strokeWidth={16} opacity={0.55} />
      <path d="M56 56 L128 128" stroke={INK} strokeWidth={22} strokeLinecap="round" />
      <path d="M-34 -30 Q-8 -52 24 -38" stroke={INK} strokeWidth={6} strokeLinecap="round" fill="none" opacity={0.5} />
    </g>
  );
};

const NotificationIcon: React.FC<{frame: number; fps: number; start: number}> = ({frame, fps, start}) => {
  const p = drawIn(frame, fps, start, 16);
  const pulse = p >= 1 ? 1 + Math.sin(frame / fps * Math.PI * 2 * 1.2) * 0.06 : 1;
  return (
    <g transform={`translate(720 420) scale(${pulse})`} opacity={p}>
      <rect x={-84} y={-84} width={168} height={168} rx={36} fill="#BFEFE2" stroke={INK} strokeWidth={6} />
      <path d="M-44 -30 H44 M-44 4 H44 M-44 38 H18" stroke={INK} strokeWidth={8} strokeLinecap="round" opacity={0.7} />
      <circle cx={76} cy={-76} r={34} fill={RED_STRESS} stroke="#FFFFFF" strokeWidth={5} />
      <text x={76} y={-64} textAnchor="middle" fontFamily={patrickHand} fontSize={30} fontWeight={700} fill="#FFFFFF">
        9+
      </text>
    </g>
  );
};

const FilmstripIcon: React.FC<{frame: number; fps: number; start: number}> = ({frame, fps, start}) => {
  const p = drawIn(frame, fps, start, 16);
  return (
    <g transform="translate(0 0)" opacity={p}>
      <rect x={-92} y={-72} width={184} height={144} rx={18} fill="#F8C8D8" stroke={INK} strokeWidth={6} />
      <path d="M-92 -24 H92 M-92 24 H92 M-44 -72 V72 M44 -72 V72" stroke={INK} strokeWidth={4} opacity={0.7} />
      <path d="M-70 -58 H-56 M-70 -34 H-56 M-70 -10 H-56 M-70 14 H-56 M-70 38 H-56 M56 -58 H70 M56 -34 H70 M56 -10 H70 M56 14 H70 M56 38 H70" stroke="#FFFFFF" strokeWidth={6} strokeLinecap="round" />
    </g>
  );
};

export const NotebookElementIcon: React.FC<{
  element: NotebookElement;
  frame: number;
  fps: number;
  start?: number;
}> = ({element, frame, fps, start = 0}) => {
  switch (element) {
    case 'alarm_clock':
      return <AlarmClock frame={frame} fps={fps} start={start} />;
    case 'laptop':
      return <LaptopIcon frame={frame} fps={fps} start={start} />;
    case 'magnifier':
      return <MagnifierIcon frame={frame} fps={fps} start={start} />;
    case 'notification':
      return <NotificationIcon frame={frame} fps={fps} start={start} />;
    case 'loading_ring': {
      const p = drawIn(frame, fps, start, 16);
      const rot = (frame / fps) * 360 * 0.7;
      return (
        <g transform={`translate(0 0) rotate(${rot})`} opacity={p}>
          <circle cx={0} cy={0} r={52} fill="none" stroke={INK} strokeWidth={10} strokeDasharray="240 87" strokeLinecap="round" />
        </g>
      );
    }
    case 'filmstrip':
      return <FilmstripIcon frame={frame} fps={fps} start={start} />;
  }
};

/* ------------------------------------------------------------------ */
/* Bubble, box draw-in                                                 */
/* ------------------------------------------------------------------ */

export const NotebookBubble: React.FC<{lines: string[]; type: 'speech' | 'thought'; frame: number; fps: number}> = ({
  lines,
  type,
  frame,
  fps,
}) => {
  const p = drawIn(frame, fps, 14, 14);
  const scaleIn = 0.82 + p * 0.18;
  return (
    <g transform={`scale(${scaleIn})`} opacity={p}>
      <g transform="translate(700 560)">
        {type === 'speech' ? (
          <>
            <rect x={-230} y={-120} width={460} height={240} rx={48} fill="#FFFFFF" stroke={INK} strokeWidth={7} />
            <path d="M-160 118 L-196 184 L-92 118" fill="#FFFFFF" stroke={INK} strokeWidth={7} strokeLinejoin="round" />
            <path d="M-160 118 L-196 184 L-92 118" fill="#FFFFFF" stroke="#FFFFFF" strokeWidth={3} />
          </>
        ) : (
          <>
            <ellipse cx={0} cy={0} rx={240} ry={150} fill="#FFFFFF" stroke={INK} strokeWidth={7} />
            <circle cx={-190} cy={130} r={26} fill="#FFFFFF" stroke={INK} strokeWidth={6} />
            <circle cx={-230} cy={168} r={16} fill="#FFFFFF" stroke={INK} strokeWidth={6} />
          </>
        )}
        {lines.map((line, i) => (
          <text
            key={`${line}-${i}`}
            x={0}
            y={-36 + i * 64}
            textAnchor="middle"
            fontFamily={patrickHand}
            fontSize={54}
            fontWeight={700}
            fill={INK}
          >
            {line}
          </text>
        ))}
      </g>
    </g>
  );
};

export const NotebookBox: React.FC<{
  title: string;
  desc?: string;
  circledWord?: string;
  frame: number;
  fps: number;
  start?: number;
}> = ({title, desc, circledWord, frame, fps, start = 8}) => {
  const d = drawIn(frame, fps, start, 20);
  const perim = 2 * (560 + 260);
  return (
    <g transform="translate(360 560)">
      <rect
        x={-280}
        y={-130}
        width={560}
        height={260}
        rx={10}
        fill="none"
        stroke={INK}
        strokeWidth={6}
        strokeDasharray={perim}
        strokeDashoffset={perim * (1 - d)}
      />
      <g opacity={d}>
        <text x={-248} y={-58} fontFamily={patrickHand} fontSize={62} fontWeight={700} fill={INK}>
          {title}
        </text>
        {desc ? (
          <text x={-248} y={8} fontFamily={patrickHand} fontSize={44} fill="#6E685B">
            {desc}
          </text>
        ) : null}
        {circledWord ? (
          <g>
            <text x={-248} y={84} fontFamily={patrickHand} fontSize={44} fill="#6E685B">
              {circledWord}
            </text>
            <ellipse
              cx={-150}
              cy={68}
              rx={118}
              ry={38}
              fill="none"
              stroke={BLUE_CIRCLE}
              strokeWidth={5}
              strokeDasharray={560}
              strokeDashoffset={560 * (1 - drawIn(frame, fps, start + 14, 14))}
              transform="rotate(-3 -150 68)"
            />
          </g>
        ) : null}
      </g>
    </g>
  );
};

/* ------------------------------------------------------------------ */
/* Backdrop kertas                                                     */
/* ------------------------------------------------------------------ */

export const NotebookBackdrop: React.FC<{theme: MotionTheme; page: number; kicker?: string}> = ({page, kicker}) => {
  const lines = Array.from({length: 25}, (_, i) => 150 + i * 70);
  return (
    <AbsoluteFill style={{backgroundColor: PAPER, overflow: 'hidden'}}>
      <svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{position: 'absolute', inset: 0}}>
        {lines.map((y) => (
          <line key={y} x1={140} y1={y} x2={940} y2={y} stroke={LINE} strokeWidth={2} />
        ))}
        <line x1={140} y1={0} x2={140} y2={1920} stroke={MARGIN} strokeWidth={3} opacity={0.8} />
      </svg>
      {kicker ? (
        <div
          style={{
            position: 'absolute',
            top: 42,
            right: 56,
            background: HIGHLIGHT,
            border: `2px solid ${INK}`,
            borderRadius: 10,
            padding: '8px 18px',
            transform: 'rotate(-2deg)',
            fontFamily: patrickHand,
            fontSize: 30,
            fontWeight: 700,
            letterSpacing: '0.08em',
            color: INK,
          }}
        >
          {kicker}
        </div>
      ) : null}
      <div
        style={{
          position: 'absolute',
          right: 64,
          bottom: 44,
          fontFamily: caveat,
          fontSize: 38,
          fontWeight: 600,
          color: MUTED_CAPTION,
        }}
      >
        hal. {page}
      </div>
    </AbsoluteFill>
  );
};

/* ------------------------------------------------------------------ */
/* Judul highlighter                                                   */
/* ------------------------------------------------------------------ */

export const NotebookTitle: React.FC<{
  title: string;
  accentWord?: string;
  frame: number;
  fps: number;
}> = ({title, accentWord, frame, fps}) => {
  const p = drawIn(frame, fps, 2, 12);
  const parts = accentWord && title.includes(accentWord) ? title.split(accentWord) : null;
  return (
    <div
      style={{
        position: 'absolute',
        left: 120,
        right: 60,
        top: 150,
        opacity: p,
        transform: `translateY(${(1 - p) * 24}px) rotate(${(1 - p) * -1}deg)`,
      }}
    >
      <div
        style={{
          display: 'inline-block',
          background: HIGHLIGHT,
          padding: '14px 26px 18px',
          borderRadius: 14,
          transform: 'rotate(-0.6deg)',
          boxShadow: '3px 3px 0 rgba(38,34,28,0.18)',
        }}
      >
        <span
          style={{
            fontFamily: patrickHand,
            fontSize: 78,
            fontWeight: 700,
            lineHeight: 1.05,
            color: INK,
            letterSpacing: '-0.01em',
          }}
        >
          {parts ? (
            <>
              {parts[0]}
              <span style={{color: '#C8102E'}}>{accentWord}</span>
              {parts[1]}
            </>
          ) : (
            title
          )}
        </span>
      </div>
    </div>
  );
};

/* ------------------------------------------------------------------ */
/* Ilustrasi satu scene                                                */
/* ------------------------------------------------------------------ */

const elementLabel: Partial<Record<NotebookElement, string>> = {
  alarm_clock: 'waktunya mepet',
  laptop: 'editor',
  magnifier: 'cari aset',
  notification: 'notifikasi',
};

export const NotebookIllustrationView: React.FC<{
  illustration?: NotebookIllustration;
  frame: number;
  fps: number;
}> = ({illustration, frame, fps}) => {
  const mood: NotebookMood = illustration?.mood ?? 'neutral';
  const elements = illustration?.elements ?? [];
  const leftEls = elements.filter((e) => e === 'alarm_clock' || e === 'laptop');
  const rightEl = elements.find((e) => e === 'notification' || e === 'magnifier');
  const hasLoading = elements.includes('loading_ring');
  return (
    <svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{position: 'absolute', inset: 0}}>
      {/* elemen kiri / kanan atas-tengah, label di bawahnya */}
      {leftEls.map((el, i) => (
        <g key={el}>
          <g transform={`translate(60 ${i * 40})`}>
            <NotebookElementIcon element={el} frame={frame} fps={fps} start={10 + i * 6} />
          </g>
          {elementLabel[el] ? (
            <text x={300} y={660 + i * 40} textAnchor="middle" fontFamily={patrickHand} fontSize={40} fill={INK}>
              {elementLabel[el]}
            </text>
          ) : null}
        </g>
      ))}
      {rightEl ? (
        <g>
          <NotebookElementIcon element={rightEl} frame={frame} fps={fps} start={16} />
          {elementLabel[rightEl] ? (
            <text x={720} y={660} textAnchor="middle" fontFamily={patrickHand} fontSize={40} fill={INK}>
              {elementLabel[rightEl]}
            </text>
          ) : null}
        </g>
      ) : null}

      {/* box brief (klien/video promo) */}
      {illustration?.box ? (
        <NotebookBox
          title={illustration.box.title}
          desc={illustration.box.desc}
          circledWord={illustration.box.circledWord}
          frame={frame}
          fps={fps}
          start={8}
        />
      ) : null}

      {/* stick figure */}
      <g transform="translate(300 980)">
        <StickFigure mood={mood} frame={frame} fps={fps} start={4} />
      </g>
      {hasLoading ? (
        <g transform="translate(600 900)">
          <NotebookElementIcon element="loading_ring" frame={frame} fps={fps} start={18} />
        </g>
      ) : null}
      {elements.includes('filmstrip') ? (
        <g transform="translate(720 520)">
          <FilmstripIcon frame={frame} fps={fps} start={22} />
        </g>
      ) : null}

      {/* bubble ke karakter */}
      {illustration?.bubble ? (
        <NotebookBubble lines={illustration.bubble.lines} type={illustration.bubble.type} frame={frame} fps={fps} />
      ) : null}
    </svg>
  );
};

/* ------------------------------------------------------------------ */
/* Caption pill tema buku_sketcha (word highlight kuning)              */
/* ------------------------------------------------------------------ */

export const NotebookCaption: React.FC<{
  tMs: number;
  sceneIndex: number;
  wordTimestamps: WordTimestamp[];
  fallback: string;
}> = ({tMs, sceneIndex, wordTimestamps, fallback}) => {
  const words = wordTimestamps.filter((w) => w.scene_index === sceneIndex);
  let spoken = -1;
  for (let i = 0; i < words.length; i += 1) {
    if (tMs >= words[i].start_ms) spoken = i;
  }
  const CHUNK = 5;
  const chunk = spoken >= 0 ? Math.floor(spoken / CHUNK) : 0;
  const chunkWords = words.slice(chunk * CHUNK, chunk * CHUNK + CHUNK);
  const display = chunkWords.length ? chunkWords : [{text: fallback, start_ms: 0, end_ms: 0, scene_index: sceneIndex, scene_start_ms: 0, scene_end_ms: 0} as WordTimestamp];
  return (
    <div
      style={{
        position: 'absolute',
        left: 60,
        right: 60,
        bottom: 150,
        display: 'flex',
        justifyContent: 'center',
        pointerEvents: 'none',
      }}
    >
      <div
        style={{
          background: 'rgba(255,255,255,0.92)',
          border: '2px solid #C9C2B2',
          borderRadius: 999,
          boxShadow: '0 10px 28px rgba(38,34,28,0.14)',
          padding: '16px 30px',
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'center',
          gap: '2px 6px',
          alignItems: 'center',
          maxWidth: 940,
        }}
      >
        {display.map((w, i) => {
          const idx = chunk * CHUNK + i;
          const active = idx === spoken && chunkWords.length > 0;
          const done = chunkWords.length > 0 && tMs >= w.end_ms;
          const upcoming = chunkWords.length > 0 && !active && !done;
          return (
            <span
              key={`${w.start_ms}-${w.text}-${i}`}
              style={{
                fontFamily: patrickHand,
                fontSize: 44,
                fontWeight: 700,
                lineHeight: 1.15,
                padding: '2px 10px',
                borderRadius: 8,
                background: active ? HIGHLIGHT : 'transparent',
                color: active ? INK : upcoming ? MUTED_CAPTION : INK,
                boxSizing: 'border-box',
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
