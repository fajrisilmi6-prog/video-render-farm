import React from 'react';
import {AbsoluteFill} from 'remotion';
import {caveat, patrickHand} from './fonts';
import {captionAt, cueFrame} from './notebookTimeline.cjs';
import {clamp01, easeOut} from './primitives';
import type {MotionTheme} from './theme';
import type {CtaFollowScene, NotebookElement, NotebookIllustration, NotebookMood, WordTimestamp} from './types';

const INK = '#26221C';
const PAPER = '#F7F2E7';
const LINE = '#DCD3BE';
const RED = '#D45959';
const HIGHLIGHT = '#FFE84A';
const MUTED = '#706A5F';

const drawIn = (frame: number, fps: number, start: number, seconds = 0.45) =>
  easeOut(clamp01((frame - start) / Math.max(1, fps * seconds)));

const MoodFace: React.FC<{mood: NotebookMood}> = ({mood}) => (
  <g stroke={INK} strokeWidth={4} strokeLinecap="round" fill="none">
    {mood === 'surprised' ? (
      <>
        <circle cx={-14} cy={-58} r={8} />
        <circle cx={14} cy={-58} r={8} />
        <ellipse cx={0} cy={-28} rx={9} ry={12} />
      </>
    ) : (
      <>
        <circle cx={-14} cy={-55} r={3} fill={INK} />
        <circle cx={14} cy={-55} r={3} fill={INK} />
        {mood === 'stressed' || mood === 'worried' ? (
          <>
            <path d="M-24 -70 Q-14 -80 -4 -70 M6 -67 L24 -62" />
            <path d="M-14 -26 Q-6 -34 0 -27 T14 -27" />
          </>
        ) : <path d={mood === 'thinking' ? 'M-9 -26 L9 -26' : 'M-12 -30 Q0 -18 12 -30'} />}
      </>
    )}
  </g>
);

export const StickFigure: React.FC<{mood: NotebookMood; frame: number; fps: number; start?: number; activeMood?: NotebookMood}> = ({mood, frame, fps, start = 0, activeMood}) => {
  const p = drawIn(frame, fps, start, 0.6);
  const currentMood = frame >= start && activeMood ? activeMood : mood;
  return (
    <g opacity={p}>
      <path d="M0 -6 L0 96 M-52 22 L0 30 L54 18 M0 96 L-30 150 M0 96 L32 148"
        stroke={INK} strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" fill="none"
        strokeDasharray={420} strokeDashoffset={420 * (1 - p)} />
      <circle cx={0} cy={-52} r={46} fill={PAPER} stroke={INK} strokeWidth={6} />
      <MoodFace mood={currentMood} />
      {currentMood === 'stressed' || currentMood === 'worried' ? (
        <path d="M-30 -87 L-19 -107 L-8 -88 L3 -109 L15 -87 L26 -103 L33 -85"
          fill="none" stroke={RED} strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" />
      ) : null}
      {currentMood === 'thinking' ? (
        <text x={62} y={-50} fontFamily={patrickHand} fontSize={58} fill={INK}>?</text>
      ) : null}
    </g>
  );
};

export const NotebookElementIcon: React.FC<{element: NotebookElement; frame: number; fps: number; start?: number}> = ({element, frame, fps, start = 0}) => {
  const p = drawIn(frame, fps, start);
  let shape: React.ReactNode;
  switch (element) {
    case 'alarm_clock':
      shape = <>
        <path d="M-78 -84 L-46 -116 M70 -88 L42 -117" stroke={HIGHLIGHT} strokeWidth={18} strokeLinecap="round" />
        <circle cx={-57} cy={-77} r={27} fill={RED} stroke={INK} strokeWidth={5} />
        <circle cx={57} cy={-77} r={27} fill={RED} stroke={INK} strokeWidth={5} />
        <circle r={76} fill={RED} stroke={INK} strokeWidth={6} />
        <circle r={57} fill="#FFFDF8" stroke={INK} strokeWidth={4} />
        <path d="M0 -36 V0 L30 16" fill="none" stroke={INK} strokeWidth={6} strokeLinecap="round" />
        <path d="M-42 74 L-58 104 M42 74 L58 104" stroke={INK} strokeWidth={7} strokeLinecap="round" />
        <path d="M-100 50 Q-120 75 -101 87 Q-82 76 -100 50 M101 50 Q80 75 100 87 Q120 76 101 50" fill="#DB921D" />
      </>;
      break;
    case 'laptop':
      shape = <>
        <rect x={-106} y={-76} width={212} height={140} rx={14} fill="#FFFDF8" stroke={INK} strokeWidth={6} />
        <rect x={-86} y={-56} width={172} height={98} rx={8} fill={INK} />
        <path d="M-65 -30 H65 M-65 -8 H45 M-65 14 H60" stroke="#FFFDF8" strokeWidth={5} strokeLinecap="round" />
        <path d="M-124 66 H124" stroke={INK} strokeWidth={15} strokeLinecap="round" />
      </>;
      break;
    case 'magnifier':
      shape = <>
        <path d="M-35 -95 L-23 -121 M4 -98 L17 -122" stroke={HIGHLIGHT} strokeWidth={10} strokeLinecap="round" />
        <circle r={67} fill="#DFF3FF" stroke={INK} strokeWidth={7} />
        <path d="M48 48 L102 102" stroke={INK} strokeWidth={20} strokeLinecap="round" />
        <path d="M-32 -25 Q-6 -45 23 -32" fill="none" stroke="#FFFFFF" strokeWidth={10} strokeLinecap="round" />
      </>;
      break;
    case 'notification':
      shape = <>
        <rect x={-78} y={-78} width={156} height={156} rx={27} fill="#BFEFE2" stroke={INK} strokeWidth={6} />
        <path d="M-42 -29 H42 M-42 0 H42 M-42 29 H17" stroke={INK} strokeWidth={7} strokeLinecap="round" />
        <circle cx={65} cy={-65} r={31} fill={RED} stroke="#FFFDF8" strokeWidth={5} />
        <text x={65} y={-54} textAnchor="middle" fontFamily={patrickHand} fontSize={31} fill="#FFFFFF">9+</text>
      </>;
      break;
    case 'loading_ring':
      shape = <g transform={`rotate(${frame / fps * 200})`}>
        <circle r={43} fill="none" stroke={INK} strokeWidth={9} strokeDasharray="205 65" strokeLinecap="round" />
      </g>;
      break;
    case 'filmstrip':
      shape = <>
        <path d="M-92 -72 Q-4 -80 92 -68 L92 72 Q0 78 -92 69 Z" fill="#F3B1C5" stroke={INK} strokeWidth={6} strokeLinejoin="round" />
        <path d="M-92 -23 H92 M-92 24 H92 M-45 -72 V72 M45 -72 V72" stroke={INK} strokeWidth={4} />
        {[-56, -30, -4, 22, 48].map((y) => <path key={y} d={`M-75 ${y} H-60 M60 ${y} H75`} stroke="#FFFDF8" strokeWidth={7} />)}
      </>;
      break;
  }
  return <g opacity={p} transform={`scale(${0.9 + p * 0.1})`}>{shape}</g>;
};

export const NotebookBubble: React.FC<{
  bubble: NonNullable<NotebookIllustration['bubble']>;
  frame: number;
  fps: number;
  start: number;
}> = ({bubble, frame, fps, start}) => {
  const p = drawIn(frame, fps, start);
  return (
    <g transform={`translate(565 742) scale(${0.92 + p * 0.08})`} opacity={p}>
      {bubble.type === 'thought' ? <>
        <path d="M-178 -72 Q-184 -130 -108 -126 Q-62 -168 7 -129 Q95 -153 143 -111 Q218 -100 199 -30 Q237 31 176 70 Q146 121 70 100 Q8 146 -54 111 Q-146 131 -165 68 Q-224 37 -190 -21 Q-216 -49 -178 -72 Z"
          fill="#FFFDF8" stroke={INK} strokeWidth={5} />
        <circle cx={-178} cy={127} r={20} fill="#FFFDF8" stroke={INK} strokeWidth={5} />
        <circle cx={-226} cy={163} r={12} fill="#FFFDF8" stroke={INK} strokeWidth={4} />
      </> : <>
        <path d="M-199 -97 Q0 -110 199 -95 L199 91 Q29 111 -110 96 L-235 160 L-170 93 L-199 91 Z"
          fill="#FFFDF8" stroke={INK} strokeWidth={5} strokeLinejoin="round" />
      </>}
      {/* Children paint after the opaque bubble so embedded icons cannot disappear behind it. */}
      {bubble.icon ? (
        <g transform={`translate(0 ${bubble.lines.length ? -24 : 0}) scale(${bubble.lines.length ? 0.7 : 1})`}>
          <NotebookElementIcon element={bubble.icon} frame={frame} fps={fps} start={start + fps * 0.1} />
        </g>
      ) : null}
      {bubble.lines.map((line, i) => (
        <text key={`${line}-${i}`} x={0}
          y={bubble.icon ? 80 + i * 43 : 15 + (i - (bubble.lines.length - 1) / 2) * 48}
          textAnchor="middle" fontFamily={patrickHand} fontSize={43} fill={INK}>{line}</text>
      ))}
    </g>
  );
};

export const NotebookBox: React.FC<{
  box: NonNullable<NotebookIllustration['box']>;
  frame: number;
  fps: number;
  start: number;
}> = ({box, frame, fps, start}) => {
  const p = drawIn(frame, fps, start, 0.6);
  return (
    <g transform="translate(455 700)" opacity={p}>
      <path d="M-282 -125 Q0 -132 280 -123 L284 123 Q0 131 -284 122 Z" fill={PAPER}
        stroke={INK} strokeWidth={5} strokeDasharray={1650} strokeDashoffset={1650 * (1 - p)} />
      <text x={-245} y={-56} fontFamily={patrickHand} fontSize={58} fill={INK}>{box.title}</text>
      {box.desc ? <text x={-245} y={8} fontFamily={patrickHand} fontSize={43} fill={MUTED}>{box.desc}</text> : null}
      {box.circledWord ? <>
        <text x={-245} y={83} fontFamily={patrickHand} fontSize={43} fill={INK}>{box.circledWord}</text>
        <ellipse cx={-135} cy={68} rx={128} ry={37} fill="none" stroke="#3477C8" strokeWidth={5}
          strokeDasharray={600} strokeDashoffset={600 * (1 - drawIn(frame, fps, start + fps * 0.45))} transform="rotate(-3 -135 68)" />
      </> : null}
    </g>
  );
};

export const NotebookBackdrop: React.FC<{theme: MotionTheme; page: number; kicker?: string}> = ({page, kicker}) => (
  <AbsoluteFill style={{backgroundColor: PAPER, overflow: 'hidden'}}>
    <svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{position: 'absolute', inset: 0}}>
      {Array.from({length: 28}, (_, i) => 140 + i * 62).map((y) => (
        <line key={y} x1={125} y1={y} x2={970} y2={y} stroke={LINE} strokeWidth={2} />
      ))}
      <line x1={125} y1={0} x2={125} y2={1920} stroke={RED} strokeWidth={3} opacity={0.7} />
    </svg>
    {kicker ? <div style={{position: 'absolute', top: 290, right: 196, padding: '4px 13px',
      fontFamily: patrickHand, fontSize: 28, color: INK, background: HIGHLIGHT, transform: 'rotate(-2deg)'}}>{kicker}</div> : null}
    <div style={{position: 'absolute', top: 1270, right: 200, fontFamily: caveat, fontSize: 32, color: MUTED}}>hal. {page}</div>
  </AbsoluteFill>
);

export const NotebookTitle: React.FC<{title: string; accentWord?: string; frame: number; fps: number}> = ({title, accentWord, frame, fps}) => {
  const p = drawIn(frame, fps, 0, 0.4);
  const parts = accentWord && title.includes(accentWord) ? title.split(accentWord) : null;
  return (
    <div style={{position: 'absolute', left: 148, right: 200, top: 355, opacity: p,
      transform: `translateY(${(1 - p) * 15}px)`, fontFamily: patrickHand, fontSize: title.length > 23 ? 61 : 71,
      fontWeight: 400, lineHeight: 1.1, color: INK}}>
      <span style={{background: HIGHLIGHT, padding: '3px 10px 8px', boxDecorationBreak: 'clone',
        WebkitBoxDecorationBreak: 'clone', borderRadius: '5px 9px 4px 7px'}}>
        {parts ? <>{parts[0]}<span style={{color: INK}}>{accentWord}</span>{parts.slice(1).join(accentWord)}</> : title}
      </span>
    </div>
  );
};

const labels: Partial<Record<NotebookElement, string>> = {
  alarm_clock: 'waktunya mepet', laptop: 'editor', magnifier: 'cari aset', notification: 'notifikasi', loading_ring: 'nunggu render',
};
const positions: Record<NotebookElement, [number, number]> = {
  alarm_clock: [310, 605], laptop: [278, 578], magnifier: [762, 578], notification: [760, 900],
  loading_ring: [720, 980], filmstrip: [660, 660],
};

export const NotebookIllustrationView: React.FC<{
  illustration?: NotebookIllustration;
  frame: number;
  fps: number;
  words: WordTimestamp[];
  sceneStartMs: number;
}> = ({illustration, frame, fps, words, sceneStartMs}) => {
  const startFor = (key: NotebookElement | 'bubble' | 'box', fallback: number) => {
    const phrase = illustration?.reveal?.[key];
    if (!phrase) return fallback * fps;
    // A cue absent from measured audio stays hidden rather than firing at an invented time.
    return cueFrame(words, phrase, sceneStartMs, fps) ?? Number.POSITIVE_INFINITY;
  };
  const bubble = illustration?.bubble;
  const elements = illustration?.elements ?? [];
  return (
    <svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{position: 'absolute', inset: 0}}>
      {elements.filter((el) => el !== bubble?.icon).map((el, i) => {
        const start = startFor(el, 0.25 + i * 0.15);
        const [x, y] = positions[el];
        return <g key={el} transform={`translate(${x} ${y})`} opacity={drawIn(frame, fps, start)}>
          <NotebookElementIcon element={el} frame={frame} fps={fps} start={start} />
          {labels[el] ? <text x={0} y={el === 'alarm_clock' ? 153 : 130} textAnchor="middle"
            fontFamily={patrickHand} fontSize={34} fill={INK}>{labels[el]}</text> : null}
        </g>;
      })}
      {illustration?.box ? <NotebookBox box={illustration.box} frame={frame} fps={fps} start={startFor('box', 0.2)} /> : null}
      <g transform="translate(300 970)"><StickFigure mood={illustration?.mood ?? 'neutral'} activeMood={illustration?.activeMood} frame={frame} fps={fps} start={0} /></g>
      {bubble ? <NotebookBubble bubble={bubble} frame={frame} fps={fps} start={startFor('bubble', 0.35)} /> : null}
    </svg>
  );
};

export const NotebookCta: React.FC<{scene: CtaFollowScene; frame: number; fps: number; illustration?: NotebookIllustration}> = ({scene, frame, fps, illustration}) => {
  const p = drawIn(frame, fps, 0, 0.5);
  return (
    <div style={{position: 'absolute', inset: 0}}>
      <div style={{position: 'absolute', left: 148, right: 200, top: 595, opacity: p,
        transform: `translateY(${(1 - p) * 20}px) rotate(-0.5deg)`, color: INK,
        fontFamily: patrickHand, border: `4px solid ${INK}`, borderRadius: '8px 12px 7px 11px',
        padding: '30px 25px', background: '#FFFDF8', boxShadow: `6px 7px 0 ${HIGHLIGHT}`}}>
        <div style={{fontSize: 39, lineHeight: 1.2}}>{scene.name}</div>
        {scene.role ? <div style={{fontSize: 31, marginTop: 10, color: MUTED}}>{scene.role}</div> : null}
        <div style={{fontSize: 61, lineHeight: 1.2, marginTop: 22, whiteSpace: 'nowrap', background: HIGHLIGHT, width: 'fit-content'}}>{scene.handle}</div>
        {scene.url ? <div style={{fontSize: 32, marginTop: 20}}>{scene.url}</div> : null}
        <div style={{fontSize: 37, marginTop: 22, borderTop: `2px solid ${INK}`, paddingTop: 16}}>{scene.button ?? 'Follow untuk ide berikutnya'}</div>
      </div>
      <svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{position: 'absolute', inset: 0}} opacity={p}>
        <g transform="translate(832 1102) scale(0.78)"><StickFigure mood={illustration?.mood ?? 'surprised'} activeMood={illustration?.activeMood} frame={frame} fps={fps} start={0} /></g>
      </svg>
    </div>
  );
};

export const NotebookCaption: React.FC<{tMs: number; sceneIndex: number; wordTimestamps: WordTimestamp[]; fallback: string}> = ({tMs, sceneIndex, wordTimestamps, fallback}) => {
  const words = wordTimestamps.filter((w) => w.scene_index === sceneIndex);
  const chunk = captionAt(words, tMs, 5);
  return (
    <div style={{position: 'absolute', left: 148, right: 200, top: 1160, display: 'flex', justifyContent: 'center', pointerEvents: 'none'}}>
      <div style={{background: '#FFFDF8', border: '2px solid #A49D8E', borderRadius: 23, padding: '10px 16px',
        display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '0 2px', alignItems: 'center', maxWidth: '100%', boxSizing: 'border-box'}}>
        {chunk.words.length ? chunk.words.map((word, i) => <span key={`${word.start_ms}-${i}`} style={{
          fontFamily: patrickHand, fontSize: 38, lineHeight: 1.12, padding: '2px 5px', borderRadius: 5,
          background: i === chunk.active ? HIGHLIGHT : 'transparent', color: i > chunk.active ? MUTED : INK,
        }}>{word.text}</span>) : <span style={{fontFamily: patrickHand, fontSize: 34, color: INK}}>{fallback}</span>}
      </div>
    </div>
  );
};
