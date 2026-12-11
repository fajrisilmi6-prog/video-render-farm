import React, {useRef, useState} from 'react';
import {AbsoluteFill} from 'remotion';
import {evolvePath} from '@remotion/paths';
import {Highlight} from '@remotion/rough-notation';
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
  <g stroke={INK} strokeWidth={3.5} strokeLinecap="round" fill="none">
    {mood === 'surprised' ? (
      <>
        <circle cx={-12} cy={-50} r={7} />
        <circle cx={12} cy={-50} r={7} />
        <ellipse cx={0} cy={-24} rx={8} ry={11} />
      </>
    ) : (
      <>
        <circle cx={-12} cy={-48} r={2.7} fill={INK} />
        <circle cx={12} cy={-48} r={2.7} fill={INK} />
        {mood === 'stressed' || mood === 'worried' ? (
          <>
            <path d="M-21 -62 Q-12 -70 -3 -62 M5 -59 L21 -54" />
            <path d="M-12 -23 Q-6 -30 0 -24 T12 -24" />
            <ellipse cx={-26} cy={-34} rx={7} ry={4.5} fill="#F3A8B8" stroke="none" opacity={0.8} />
            <ellipse cx={26} cy={-34} rx={7} ry={4.5} fill="#F3A8B8" stroke="none" opacity={0.8} />
            <path d="M38 -66 Q46 -52 38 -44 Q30 -52 38 -66 Z" fill="#7FB3E8" stroke="#3477C8" strokeWidth={2} />
          </>
        ) : <path d={mood === 'thinking' ? 'M-8 -23 L8 -23' : 'M-11 -27 Q0 -15 11 -27'} />}
      </>
    )}
  </g>
);

export const StickFigure: React.FC<{mood: NotebookMood; frame: number; fps: number; start?: number; activeMood?: NotebookMood}> = ({mood, frame, fps, start = 0, activeMood}) => {
  const p = drawIn(frame, fps, start, 0.6);
  const currentMood = frame >= start && activeMood ? activeMood : mood;
  return (
    <g opacity={p}>
      {/* Pencil-thin sketch body; the inked head carries the expression. */}
      <path d="M0 -6 L0 96 M-52 22 L0 30 L54 18 M0 96 L-30 150 M0 96 L32 148"
        stroke={INK} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" fill="none"
        strokeDasharray={420} strokeDashoffset={420 * (1 - p)} />
      <circle cx={0} cy={-52} r={40} fill="#FFFDF8" stroke={INK} strokeWidth={6} />
      <MoodFace mood={currentMood} />
      {currentMood === 'stressed' || currentMood === 'worried' ? (
        <path d="M-30 -87 L-19 -107 L-8 -88 L3 -109 L15 -87 L26 -103 L33 -85"
          fill="none" stroke={RED} strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" />
      ) : null}
      {currentMood === 'thinking' ? (
        <text x={55} y={-44} fontFamily={patrickHand} fontSize={50} fill={INK}>?</text>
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
  // Draw the bubble outline stroke-by-stroke along its true path length (SketchAgent/Sketch2Diagram principle:
  // stroke order + timing are the primitives), instead of fading a pre-drawn shape in.
  const outline = bubble.type === 'thought'
    ? 'M-178 -72 Q-184 -130 -108 -126 Q-62 -168 7 -129 Q95 -153 143 -111 Q218 -100 199 -30 Q237 31 176 70 Q146 121 70 100 Q8 146 -54 111 Q-146 131 -165 68 Q-224 37 -190 -21 Q-216 -49 -178 -72 Z'
    : 'M-199 -97 Q0 -110 199 -95 L199 91 Q29 111 -110 96 L-235 160 L-170 93 L-199 91 Z';
  const tail = bubble.type === 'thought'
    ? 'M-290 140 m-14 0 a14 14 0 1 0 28 0 a14 14 0 1 0 -28 0 M-340 178 m-9 0 a9 9 0 1 0 18 0 a9 9 0 1 0 -18 0'
    : 'M-196 92 L-322 206';
  const evolved = evolvePath(p, outline);
  const tailEvolved = evolvePath(Math.max(0, p - 0.25) / 0.75, tail);
  return (
    <g transform={`translate(765 742) scale(${1.22 + p * 0.08})`}>
      <path d={outline} fill="#FFFDF8" fillOpacity={p} stroke="none" />
      <path d={outline} fill="none" stroke={INK} strokeWidth={6} strokeLinejoin="round"
        strokeDasharray={evolved.strokeDasharray} strokeDashoffset={evolved.strokeDashoffset} />
      <path d={tail} fill={bubble.type === 'thought' ? '#FFFDF8' : 'none'} fillOpacity={Math.max(0, p - 0.25) / 0.75}
        stroke={INK} strokeWidth={5} strokeLinecap="round"
        strokeDasharray={tailEvolved.strokeDasharray} strokeDashoffset={tailEvolved.strokeDashoffset} />
      {/* Children paint after the opaque bubble so embedded icons cannot disappear behind it. */}
      {bubble.icon ? (
        <g transform={`translate(0 ${bubble.lines.length ? -24 : 0}) scale(${bubble.lines.length ? 0.7 : 1})`}>
          <NotebookElementIcon element={bubble.icon} frame={frame} fps={fps} start={start + fps * 0.1} />
        </g>
      ) : null}
      {bubble.lines.map((line, i) => (
        <text key={`${line}-${i}`} x={0}
          y={bubble.icon ? 80 + i * 43 : 18 + (i - (bubble.lines.length - 1) / 2) * 96}
          textAnchor="middle" fontFamily={caveat} fontWeight={700} fontSize={58} fill={INK}>{line}</text>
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
  const textRef = useRef<SVGTextElement>(null);
  const [circled, setCircled] = useState<{x: number; y: number; w: number; h: number} | null>(null);
  React.useLayoutEffect(() => {
    const el = textRef.current;
    if (el && !circled) {
      const b = el.getBBox();
      if (b.width > 0 && b.height > 0) setCircled({x: b.x, y: b.y, w: b.width, h: b.height});
    }
  }, [circled]);
  const cp = drawIn(frame, fps, start + fps * 0.45);
  const cx = circled ? circled.x + circled.w / 2 : -120;
  const cy = circled ? circled.y + circled.h / 2 : 82;
  const rx = circled ? circled.w / 2 + 22 : 250;
  const ry = circled ? circled.h / 2 + 14 : 34;
  const circleD = [
    `M ${cx - rx} ${cy}`,
    `A ${rx} ${ry} 0 1 1 ${cx + rx} ${cy}`,
    `A ${rx} ${ry} 0 1 1 ${cx - rx} ${cy}`,
    'Z',
  ].join(' ');
  const evolved = evolvePath(cp, circleD);
  return (
    <g transform="translate(455 586)" opacity={p}>
      <path d="M-282 -125 Q0 -132 280 -123 L284 123 Q0 131 -284 122 Z" fill={PAPER}
        stroke={INK} strokeWidth={5} strokeDasharray={1650} strokeDashoffset={1650 * (1 - p)} />
      <text x={-245} y={-56} fontFamily={patrickHand} fontSize={66} fill={INK}>{box.title}</text>
      {box.desc ? <text x={-245} y={20} fontFamily={patrickHand} fontSize={46} fill={MUTED}>{box.desc}</text> : null}
      {box.circledWord ? (
        <>
          <text ref={textRef} x={-245} y={96} fontFamily={patrickHand} fontSize={46} fill={INK}>{box.circledWord}</text>
          <path d={circleD} fill="none" stroke="#3477C8" strokeWidth={6} strokeLinecap="round" strokeLinejoin="round"
            strokeDasharray={evolved.strokeDasharray} strokeDashoffset={evolved.strokeDashoffset} />
        </>
      ) : null}
    </g>
  );
};

export const NotebookBackdrop: React.FC<{theme: MotionTheme; page: number; kicker?: string}> = ({page, kicker}) => (
  <AbsoluteFill style={{backgroundColor: PAPER, overflow: 'hidden'}}>
    <svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{position: 'absolute', inset: 0}}>
      {Array.from({length: 19}, (_, i) => 106 + i * 106).map((y) => (
        <line key={y} x1={88} y1={y} x2={1040} y2={y} stroke={LINE} strokeWidth={2} />
      ))}
      <line x1={178} y1={0} x2={178} y2={1920} stroke={RED} strokeWidth={3} opacity={0.7} />
    </svg>
    {kicker ? <div style={{position: 'absolute', top: 108, right: 64, padding: '6px 16px',
      fontFamily: patrickHand, fontSize: 52, color: INK, background: HIGHLIGHT, transform: 'rotate(-2deg)'}}>{kicker}</div> : null}
    <div style={{position: 'absolute', top: 1608, right: 64, fontFamily: patrickHand, fontSize: 40, color: MUTED}}>hal. {page}</div>
  </AbsoluteFill>
);

export const NotebookTitle: React.FC<{title: string; accentWord?: string; frame: number; fps: number}> = ({title, accentWord, frame, fps}) => {
  const p = drawIn(frame, fps, 0, 0.4);
  const parts = accentWord && title.includes(accentWord) ? title.split(accentWord) : null;
  return (
    <div style={{position: 'absolute', left: 196, right: 80, top: 220, opacity: p,
      transform: `translateY(${(1 - p) * 15}px)`, fontFamily: caveat, fontSize: title.length > 23 ? 84 : 92,
      fontWeight: 700, lineHeight: 1.15, color: INK}}>
      <Highlight color={HIGHLIGHT} progress={p} seed={7}>
        <span style={{padding: '0 6px'}}>{parts ? <>{parts[0]}<span style={{color: INK}}>{accentWord}</span>{parts.slice(1).join(accentWord)}</> : title}</span>
      </Highlight>
    </div>
  );
};

const positions: Record<NotebookElement, [number, number]> = {
  alarm_clock: [330, 660], laptop: [320, 650], magnifier: [770, 650], notification: [770, 920],
  loading_ring: [730, 1000], filmstrip: [660, 660],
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
          {illustration?.labels?.[el] ? <text x={0} y={el === 'alarm_clock' ? 153 : 130} textAnchor="middle"
            fontFamily={patrickHand} fontSize={34} fill={INK}>{illustration.labels[el]}</text> : null}
        </g>;
      })}
      {illustration?.box ? <NotebookBox box={illustration.box} frame={frame} fps={fps} start={startFor('box', 0.2)} /> : null}
      <g transform="translate(330 1070) scale(1.5)"><StickFigure mood={illustration?.mood ?? 'neutral'} activeMood={illustration?.activeMood} frame={frame} fps={fps} start={0} /></g>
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
        <g transform="translate(760 1210) scale(0.9)"><StickFigure mood={illustration?.mood ?? 'surprised'} activeMood={illustration?.activeMood} frame={frame} fps={fps} start={0} /></g>
      </svg>
    </div>
  );
};

export const NotebookCaption: React.FC<{tMs: number; sceneIndex: number; wordTimestamps: WordTimestamp[]; fallback: string}> = ({tMs, sceneIndex, wordTimestamps, fallback}) => {
  const words = wordTimestamps.filter((w) => w.scene_index === sceneIndex);
  const chunk = captionAt(words, tMs, 5);
  return (
    <div style={{position: 'absolute', left: 196, right: 130, top: 1505, display: 'flex', justifyContent: 'center', pointerEvents: 'none'}}>
      <div style={{background: '#FFFDF8', border: '2px solid #A49D8E', borderRadius: 23, padding: '10px 16px',
        display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '0 2px', alignItems: 'center', maxWidth: '100%', boxSizing: 'border-box'}}>
        {chunk.words.length ? chunk.words.map((word, i) => <span key={`${word.start_ms}-${i}`} style={{
          fontFamily: patrickHand, fontSize: 42, lineHeight: 1.12, padding: '2px 5px', borderRadius: 5,
          background: i === chunk.active ? HIGHLIGHT : 'transparent', color: i > chunk.active ? MUTED : INK,
        }}>{word.text}</span>) : <span style={{fontFamily: patrickHand, fontSize: 38, color: INK}}>{fallback}</span>}
      </div>
    </div>
  );
};
