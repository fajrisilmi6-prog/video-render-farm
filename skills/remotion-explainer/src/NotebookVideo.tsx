import React from 'react';
import {
  AbsoluteFill,
  Audio,
  CalculateMetadataFunction,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import {caveat} from './fonts';
import {NOTEBOOK, NOTEBOOK_LAYOUT, SAFE_ZONE, SUBTITLE_TOP} from './theme';
import type {
  NotebookPose,
  NotebookProps,
  NotebookScene,
  NotebookSticker,
  NotebookStickerKind,
} from './types';

// Mode notebook "Buku Sketsa": kertas bergaris penuh, stick figure tinta,
// stiker katalog bertema RENDER. Narasi bebas per job (berita apa pun) —
// stiker hanya muncul saat triggerWord-nya diucapkan, jadi isi visual selalu
// mengikuti isi berita. Semua animasi fungsi frame murni (tanpa timer/random).

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

const getActiveSceneIndex = (scenes: NotebookScene[], tMs: number): number => {
  if (scenes.length === 0) return 0;
  for (let i = 0; i < scenes.length; i += 1) {
    if (tMs < scenes[i].endMs) return i;
  }
  return scenes.length - 1;
};

const seeded = (seed: number, salt: number): number => {
  const x = Math.sin(seed * 127.1 + salt * 311.7) * 43758.5453;
  return x - Math.floor(x);
};

// --- Kertas bergaris + margin merah (latar semua scene) ---
const Paper: React.FC = () => {
  const lines: React.ReactNode[] = [];
  for (let y = 120; y <= 1920; y += 56) {
    const wob = Math.round((seeded(y, 1) - 0.5) * 3);
    lines.push(
      <path
        key={`r${y}`}
        d={`M0 ${y + wob} L1080 ${y - wob}`}
        stroke={NOTEBOOK.ruledLine}
        strokeWidth={2}
        opacity={0.75}
      />,
    );
  }
  return (
    <svg
      width={1080}
      height={1920}
      viewBox="0 0 1080 1920"
      style={{position: 'absolute', left: 0, top: 0}}
      aria-hidden
    >
      <rect width={1080} height={1920} fill={NOTEBOOK.paper} />
      {lines}
      <path
        d={`M${NOTEBOOK_LAYOUT.marginX} 0 L${NOTEBOOK_LAYOUT.marginX} 1920`}
        stroke={NOTEBOOK.marginLine}
        strokeWidth={3}
      />
    </svg>
  );
};

// --- Stick figure: pose + ekspresi + rambut stres merah ---
type Arm = {x2: number; y2: number};
const POSES: Record<NotebookPose, {left: Arm; right: Arm; mouth: string; eyes: 'dot' | 'half'}> = {
  idle: {
    left: {x2: 62, y2: 168},
    right: {x2: 138, y2: 168},
    mouth: 'M84 66 L116 66',
    eyes: 'dot',
  },
  shrug: {
    left: {x2: 48, y2: 150},
    right: {x2: 152, y2: 150},
    mouth: 'M86 68 q14 6 28 0',
    eyes: 'dot',
  },
  bored: {
    left: {x2: 70, y2: 176},
    right: {x2: 130, y2: 176},
    mouth: 'M88 68 L112 68',
    eyes: 'half',
  },
  point: {
    left: {x2: 66, y2: 172},
    right: {x2: 172, y2: 128},
    mouth: 'M86 64 L114 64',
    eyes: 'dot',
  },
  surprised: {
    left: {x2: 54, y2: 120},
    right: {x2: 146, y2: 120},
    mouth: 'M94 62 q6 10 12 0 q-6 -6 -12 0',
    eyes: 'dot',
  },
  happy: {
    left: {x2: 58, y2: 112},
    right: {x2: 142, y2: 112},
    mouth: 'M84 60 q16 14 32 0',
    eyes: 'dot',
  },
};

const StickFigure: React.FC<{
  pose: NotebookPose;
  stressed: boolean;
  speaking: boolean;
  speechAmount: number;
  pop: number;
}> = ({pose, stressed, speaking, speechAmount, pop}) => {
  const p = POSES[pose];
  const mouthOpen = speaking ? 2 + speechAmount * 6 : 0;
  return (
    <svg
      width={200}
      height={290}
      viewBox="0 0 200 290"
      style={{transform: `scale(${0.6 + pop * 0.4})`, transformOrigin: '50% 100%'}}
      aria-hidden
    >
      {/* kepala */}
      <circle cx={100} cy={48} r={30} fill="none" stroke={NOTEBOOK.ink} strokeWidth={5} strokeLinecap="round" />
      {stressed ? (
        <path
          d="M82 24 l6 -14 l8 12 l8 -14 l6 14"
          fill="none"
          stroke={NOTEBOOK.hairRed}
          strokeWidth={5}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ) : (
        <path d="M84 26 l5 -8 l6 8 l5 -10 l5 10" fill="none" stroke={NOTEBOOK.ink} strokeWidth={4} strokeLinecap="round" />
      )}
      {/* mata */}
      {p.eyes === 'dot' ? (
        <>
          <circle cx={88} cy={46} r={3.4} fill={NOTEBOOK.ink} />
          <circle cx={112} cy={46} r={3.4} fill={NOTEBOOK.ink} />
        </>
      ) : (
        <>
          <path d="M82 48 h12 M106 48 h12" stroke={NOTEBOOK.ink} strokeWidth={4} strokeLinecap="round" />
        </>
      )}
      {/* mulut: bentuk pose, membesar sesaat saat bicara */}
      <path d={p.mouth} fill="none" stroke={NOTEBOOK.ink} strokeWidth={4} strokeLinecap="round" />
      {mouthOpen > 0.5 ? (
        <ellipse cx={100} cy={68} rx={5} ry={mouthOpen / 2} fill={NOTEBOOK.ink} opacity={0.85} />
      ) : null}
      {/* torso + lengan + kaki */}
      <path d="M100 78 L100 180" stroke={NOTEBOOK.ink} strokeWidth={5} strokeLinecap="round" />
      <path d={`M100 104 L${p.left.x2} ${p.left.y2}`} stroke={NOTEBOOK.ink} strokeWidth={5} strokeLinecap="round" />
      <path d={`M100 104 L${p.right.x2} ${p.right.y2}`} stroke={NOTEBOOK.ink} strokeWidth={5} strokeLinecap="round" />
      <path d="M100 180 L72 252 M100 180 L128 252" stroke={NOTEBOOK.ink} strokeWidth={5} strokeLinecap="round" />
    </svg>
  );
};

// --- Satu stiker katalog render ---
// typewriter: jumlah huruf label yang sudah "diketik" (0..full). Label pada
// speech_bubble memakai narration persis; stiker lain memakai label sendiri.
const StickerBody: React.FC<{
  kind: NotebookStickerKind;
  label?: string;
  highlightWord?: string;
  narration: string;
  progress: number; // 0..1 untuk progress_bar / percent
  typedChars: number; // huruf label yang sudah diketik (typewriter)
  frame: number;
}> = ({kind, label, highlightWord, narration, progress, typedChars, frame}) => {
  const ink = NOTEBOOK.ink;
  const hl = NOTEBOOK.highlighter;
  const font = caveat;
  const typed = (text: string) =>
    text.slice(0, Math.max(0, Math.min(text.length, typedChars)));
  const wrap: React.CSSProperties = {
    background: '#FFFFFF',
    border: `5px solid ${ink}`,
    borderRadius: 22,
    padding: '14px 22px',
    boxShadow: `6px 6px 0 ${ink}`,
    fontFamily: font,
    color: ink,
  };
  switch (kind) {
    case 'speech_bubble': {
      // Bubble meniru narasi persis, diketik huruf per huruf saat kata
      // trigger diucapkan (gaya referensi: 'Video pror' -> 'Video promo').
      const full = typed(narration.trim());
      const parts =
        highlightWord && full.toLowerCase().includes(highlightWord.toLowerCase())
          ? full.split(new RegExp(`(${highlightWord.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi'))
          : [full];
      return (
        <div style={{...wrap, maxWidth: 560, fontSize: 44, lineHeight: 1.15, textAlign: 'center'}}>
          {parts.map((part, i) =>
            part.toLowerCase() === (highlightWord ?? '').toLowerCase() ? (
              <span key={i} style={{background: hl, padding: '0 8px', borderRadius: 8}}>
                {part}
              </span>
            ) : (
              <span key={i}>{part}</span>
            ),
          )}
        </div>
      );
    }
    case 'progress_bar': {
      const pct = Math.round(progress * 100);
      return (
        <div style={{...wrap, width: 460}}>
          <div style={{fontSize: 36, fontWeight: 700, marginBottom: 8}}>{typed(label ?? `Rendering… ${pct}%`)}</div>
          <svg width={420} height={34} viewBox="0 0 420 34" aria-hidden>
            <rect x={3} y={3} width={414} height={28} rx={14} fill="#FFFFFF" stroke={ink} strokeWidth={4} />
            <rect x={6} y={6} width={Math.max(0, (408 * progress) | 0)} height={22} rx={11} fill={hl} />
          </svg>
        </div>
      );
    }
    case 'percent':
      return (
        <div style={{...wrap, fontSize: 64, fontWeight: 700, lineHeight: 1}}>
          {typed(label ?? `${Math.round(progress * 100)}%`)}
        </div>
      );
    case 'clock':
      return (
        <svg width={150} height={150} viewBox="0 0 150 150" aria-hidden>
          <circle cx={75} cy={75} r={66} fill="#FFFFFF" stroke={ink} strokeWidth={6} />
          <path d="M75 75 L75 38 M75 75 L102 90" stroke={ink} strokeWidth={7} strokeLinecap="round" />
          <circle cx={75} cy={75} r={6} fill={ink} />
        </svg>
      );
    case 'hourglass': {
      const flip = Math.floor(frame / 45) % 2 === 1;
      return (
        <svg
          width={130}
          height={170}
          viewBox="0 0 130 170"
          aria-hidden
          style={{transform: flip ? 'rotate(180deg)' : 'none'}}
        >
          <path d="M20 14 h90 M20 156 h90" stroke={ink} strokeWidth={8} strokeLinecap="round" />
          <path d="M32 20 C32 62 52 76 65 85 C78 76 98 62 98 20 M32 150 C32 108 52 94 65 85 C78 94 98 108 98 150" fill="none" stroke={ink} strokeWidth={6} strokeLinejoin="round" />
          <path d={`M48 138 h34 l-17 -18 Z`} fill={hl} stroke={ink} strokeWidth={3} />
        </svg>
      );
    }
    case 'notification':
      return (
        <div style={{...wrap, display: 'flex', alignItems: 'center', gap: 14, fontSize: 38, fontWeight: 700}}>
          <svg width={44} height={44} viewBox="0 0 64 64" aria-hidden>
            <path d="M32 8 a18 18 0 0 1 18 18 v10 l6 10 H8 l6 -10 V26 a18 18 0 0 1 18 -18 Z" fill={hl} stroke={ink} strokeWidth={4} strokeLinejoin="round" />
            <circle cx={32} cy={54} r={6} fill={ink} />
          </svg>
          {typed(label ?? 'notifikasi!')}
        </div>
      );
    case 'error_x':
      return (
        <div style={{...wrap, display: 'flex', alignItems: 'center', gap: 12, fontSize: 42, fontWeight: 700}}>
          <svg width={48} height={48} viewBox="0 0 64 64" aria-hidden>
            <circle cx={32} cy={32} r={27} fill="#FFFFFF" stroke={ink} strokeWidth={5} />
            <path d="M21 21 L43 43 M43 21 L21 43" stroke={NOTEBOOK.hairRed} strokeWidth={7} strokeLinecap="round" />
          </svg>
          {typed(label ?? 'error!')}
        </div>
      );
    case 'checklist': {
      // Label multi-baris diketik berurutan: baris 1 selesai, baru baris 2.
      const fullCheck = label ?? '';
      const shownCheck = typed(fullCheck);
      return (
        <div style={{...wrap, fontSize: 38, lineHeight: 1.35}}>
          {fullCheck.split('\n').map((line, i) => {
            const before = fullCheck.split('\n').slice(0, i).join('\n').length + (i > 0 ? 1 : 0);
            const lineShown = shownCheck.slice(before);
            return (
              <div key={i} style={{display: 'flex', gap: 10, alignItems: 'center'}}>
                <svg width={34} height={34} viewBox="0 0 64 64" aria-hidden>
                  <rect x={8} y={8} width={48} height={48} rx={10} fill="#FFFFFF" stroke={ink} strokeWidth={5} />
                  {i === 0 ? <path d="M22 34 l8 8 l14 -16" fill="none" stroke={ink} strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" /> : null}
                </svg>
                <span>{lineShown}</span>
              </div>
            );
          })}
        </div>
      );
    }
    case 'gear': {
      const rot = (frame * 2) % 360;
      return (
        <svg width={140} height={140} viewBox="0 0 140 140" aria-hidden style={{transform: `rotate(${rot}deg)`}}>
          <circle cx={70} cy={70} r={46} fill="none" stroke={ink} strokeWidth={10} strokeDasharray="14 10" />
          <circle cx={70} cy={70} r={22} fill="#FFFFFF" stroke={ink} strokeWidth={6} />
        </svg>
      );
    }
    case 'folder':
      return (
        <div style={{...wrap, fontSize: 38, fontWeight: 700, display: 'flex', gap: 12, alignItems: 'center'}}>
          <svg width={54} height={54} viewBox="0 0 64 64" aria-hidden>
            <path d="M6 14 h18 l6 8 h28 v28 H6 Z" fill={hl} stroke={ink} strokeWidth={4} strokeLinejoin="round" />
          </svg>
          {typed(label ?? 'folder')}
        </div>
      );
    case 'search':
      return (
        <svg width={150} height={150} viewBox="0 0 150 150" aria-hidden>
          <circle cx={62} cy={62} r={44} fill="#FFFFFF" opacity={0.92} stroke={ink} strokeWidth={7} />
          <path d="M94 94 L132 132" stroke={ink} strokeWidth={10} strokeLinecap="round" />
        </svg>
      );
    case 'play_button':
      return (
        <svg width={170} height={170} viewBox="0 0 170 170" aria-hidden>
          <circle cx={85} cy={85} r={76} fill={hl} stroke={ink} strokeWidth={6} />
          <path d="M66 52 L124 85 L66 118 Z" fill="#FFFFFF" stroke={ink} strokeWidth={6} strokeLinejoin="round" />
        </svg>
      );
    case 'filmstrip':
      return (
        <svg width={340} height={120} viewBox="0 0 340 120" aria-hidden>
          <rect x={4} y={4} width={332} height={112} rx={10} fill={ink} />
          {[0, 1, 2, 3, 4].map((i) => (
            <rect key={i} x={16 + i * 64} y={18} width={48} height={84} rx={6} fill={NOTEBOOK.paper} />
          ))}
          <path d={`M16 ${18 + 84 * (1 - progress)} h48`} stroke={hl} strokeWidth={0} />
        </svg>
      );
    case 'code_terminal':
      return (
        <div
          style={{
            ...wrap,
            background: '#101014',
            color: '#FFFFFF',
            fontFamily: caveat,
            fontSize: 34,
            lineHeight: 1.3,
            minWidth: 380,
          }}
        >
          {typed(label ?? '$ render').split('\n').map((line, i) => (
            <div key={i}>{line}</div>
          ))}
        </div>
      );
    case 'lightbulb':
      return (
        <div style={{display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6}}>
          <svg width={130} height={150} viewBox="0 0 130 150" aria-hidden>
            <circle cx={65} cy={60} r={44} fill={hl} stroke={ink} strokeWidth={6} />
            <path d="M50 100 h30 l4 16 h-38 Z M48 122 h34" fill="#FFFFFF" stroke={ink} strokeWidth={5} strokeLinejoin="round" />
            <path d="M52 58 q13 -14 26 0" fill="none" stroke={ink} strokeWidth={5} strokeLinecap="round" />
          </svg>
          {label ? <div style={{fontFamily: font, fontSize: 36, fontWeight: 700, color: ink}}>{typed(label)}</div> : null}
        </div>
      );
    case 'question':
      return (
        <div style={{fontFamily: font, fontSize: 120, fontWeight: 700, color: ink, lineHeight: 1}}>?</div>
      );
    case 'arrow':
      return (
        <svg width={220} height={80} viewBox="0 0 220 80" aria-hidden>
          <path d="M8 40 C70 8 140 72 188 40" fill="none" stroke={ink} strokeWidth={8} strokeLinecap="round" />
          <path d="M168 18 L196 40 L168 64" fill="none" stroke={ink} strokeWidth={8} strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'star_burst':
      return (
        <div
          style={{
            ...wrap,
            background: hl,
            fontSize: 44,
            fontWeight: 700,
            transform: 'rotate(-4deg)',
          }}
        >
          {typed(label ?? 'BAM!')}
        </div>
      );
    case 'thumbs_up':
      return (
        <svg width={150} height={150} viewBox="0 0 150 150" aria-hidden>
          <path
            d="M38 66 v58 H16 V66 Z M38 124 h52 c10 0 18 -7 18 -17 v-8 l7 -10 c3 -4 1 -11 -5 -11 H58 l6 -22 c1 -8 -12 -12 -17 -4 L34 66 Z"
            fill={hl}
            stroke={ink}
            strokeWidth={6}
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'server':
      return (
        <div style={{display: 'flex', flexDirection: 'column', gap: 10}}>
          {[0, 1].map((i) => (
            <svg key={i} width={220} height={64} viewBox="0 0 220 64" aria-hidden>
              <rect x={4} y={4} width={212} height={56} rx={12} fill="#FFFFFF" stroke={ink} strokeWidth={5} />
              <circle cx={28} cy={32} r={8} fill={i === 0 ? '#27C93F' : hl} stroke={ink} strokeWidth={3} />
              <path d="M52 24 h120 M52 40 h84" stroke={ink} strokeWidth={5} strokeLinecap="round" />
            </svg>
          ))}
          {label ? (
            <div style={{fontFamily: font, fontSize: 34, fontWeight: 700, color: ink, textAlign: 'center'}}>{typed(label)}</div>
          ) : null}
        </div>
      );
    default:
      return null;
  }
};

// Slot posisi stiker (deterministik dari urutan kemunculan di scene).
const SLOTS: Array<{left: number; top: number}> = [
  {left: 430, top: 520},
  {left: 560, top: 760},
  {left: 430, top: 980},
  {left: 600, top: 430},
  {left: 480, top: 1150},
  {left: 640, top: 1080},
];

const StickerLayer: React.FC<{
  scene: NotebookScene;
  frame: number;
  fps: number;
  tMs: number;
  sceneIndex: number;
  wordTimestamps: NotebookProps['wordTimestamps'];
}> = ({scene, frame, fps, tMs, sceneIndex, wordTimestamps}) => {
  const sceneWords = wordTimestamps.filter((w) => w.scene_index === sceneIndex);
  // Stiker samar sebelum triggernya diucapkan (prop halaman yang belum
  // disorot), penuh + pop sesudahnya. Juga membuat preview sheet
  // (sceneStart+15) menunjukkan katalog stiker scene itu.
  const localT = tMs;
  return (
    <>
      {scene.stickers.map((sticker: NotebookSticker, i) => {
        const trigger = sceneWords.find(
          (w) => w.text.toLowerCase().replace(/[^\w'-]+/g, '') === sticker.triggerWord.toLowerCase().replace(/[^\w'-]+/g, ''),
        );
        if (!trigger) return null;
        const local = Math.max(0, Math.round(((tMs - trigger.start_ms) / 1000) * fps));
        const pop = spring({frame: local, fps, config: {damping: 12, stiffness: 160}});
        // Sebelum kata trigger: stiker tampil samar (0.22) seperti prop di
        // halaman yang belum disorot. Saat trigger lewat: penuh + pop spring.
        // Ini juga membuat preview sheet (sceneStart+15) menunjukkan katalog.
        const preOpacity = tMs < trigger.start_ms ? 0.22 : 0;
        const slot = SLOTS[i % SLOTS.length];
        const progress = sticker.kind === 'progress_bar' || sticker.kind === 'percent'
          ? clamp01(local / (scene.endMs - trigger.start_ms > 0 ? ((scene.endMs - trigger.start_ms) / 1000) * fps : 1))
          : 0;
        // Typewriter: huruf label diketik selama kata trigger diucapkan,
        // lalu lengkap. speech_bubble memakai narasi persis; yang lain label
        // (fallback per-kind tetap di StickerBody). Selama masih samar
        // (pre-trigger) label kosong agar tidak terlihat setengah jadi.
        const typedFull =
          sticker.kind === 'speech_bubble'
            ? scene.narration.trim()
            : sticker.label ?? '';
        const triggerDurMs = Math.max(1, trigger.end_ms - trigger.start_ms);
        const typedChars =
          tMs < trigger.start_ms
            ? 0
            : tMs <= trigger.end_ms
              ? Math.floor(clamp01((tMs - trigger.start_ms) / triggerDurMs) * typedFull.length)
              : typedFull.length;
        return (
          <div
            key={sticker.id}
            style={{
              position: 'absolute',
              left: slot.left,
              top: slot.top,
              transform: `scale(${0.5 + pop * 0.5}) rotate(${[-3, 2, -1, 3, -2, 1][i % 6]}deg)`,
              opacity: Math.max(pop, preOpacity),
              zIndex: 3,
            }}
          >
            <StickerBody
              kind={sticker.kind}
              label={sticker.label}
              highlightWord={sticker.highlightWord}
              narration={scene.narration}
              progress={progress}
              typedChars={typedChars}
              frame={frame}
            />
          </div>
        );
      })}
    </>
  );
};

// --- Subtitle karaoke: jendela 4 kata berjalan (gaya referensi Buku Sketsa) ---
// Selalu tampil tepat 4 kata penuh. Kata aktif kuning highlighter, kata yang
// sudah lewat hitam, kata berikutnya (belum diucapkan) abu. Begitu kata ke-5
// mulai diucapkan, jendela bergeser 4 kata sekaligus.
const KaraokeSubtitle: React.FC<{
  scene: NotebookScene;
  sceneIndex: number;
  tMs: number;
  wordTimestamps: NotebookProps['wordTimestamps'];
}> = ({scene, sceneIndex, tMs, wordTimestamps}) => {
  const words = wordTimestamps.filter((w) => w.scene_index === sceneIndex);
  if (words.length === 0) return null;
  const activeIdx = words.findIndex((w) => tMs >= w.start_ms && tMs <= w.end_ms);
  const lastIdx = words.length - 1;
  const anchor = activeIdx >= 0 ? activeIdx : tMs < words[0].start_ms ? 0 : lastIdx;
  const windowStart = Math.min(words.length - Math.min(4, words.length), Math.floor(anchor / 4) * 4);
  const windowWords = words.slice(windowStart, windowStart + 4);
  return (
    <div
      style={{
        position: 'absolute',
        left: 56,
        right: 56,
        top: SUBTITLE_TOP,
        zIndex: 6,
        display: 'flex',
        justifyContent: 'center',
      }}
    >
      <div
        style={{
          background: '#FFFFFF',
          border: `4px solid ${NOTEBOOK.ink}`,
          borderRadius: 20,
          boxShadow: `5px 5px 0 ${NOTEBOOK.ink}`,
          padding: '14px 26px',
          maxWidth: 880,
          maxHeight: SAFE_ZONE.bottom - SUBTITLE_TOP - 8,
          overflow: 'hidden',
          fontFamily: caveat,
          fontSize: 46,
          fontWeight: 700,
          lineHeight: 1.2,
          textAlign: 'center',
        }}
      >
        {windowWords.map((w, i) => {
          const gi = windowStart + i;
          const active = tMs >= w.start_ms && tMs <= w.end_ms;
          const done = tMs > w.end_ms;
          return (
            <span
              key={gi}
              style={{
                color: active || done ? NOTEBOOK.ink : NOTEBOOK.grey,
                background: active ? NOTEBOOK.highlighter : 'transparent',
                padding: active ? '0 6px' : '0 2px',
                borderRadius: 8,
              }}
            >
              {w.text}{' '}
            </span>
          );
        })}
      </div>
    </div>
  );
};

const TapeAndTitle: React.FC<{scene: NotebookScene; tape?: string; title: string}> = ({scene, tape, title}) => (
  <>
    {tape ? (
      <div
        style={{
          position: 'absolute',
          right: SAFE_ZONE.right - 300,
          top: NOTEBOOK_LAYOUT.tapeTop,
          zIndex: 5,
          background: NOTEBOOK.highlighter,
          border: `4px solid ${NOTEBOOK.ink}`,
          padding: '4px 20px',
          transform: 'rotate(2deg)',
          fontFamily: caveat,
          fontSize: 38,
          fontWeight: 700,
          color: NOTEBOOK.ink,
        }}
      >
        {tape}
      </div>
    ) : null}
    <div
      style={{
        position: 'absolute',
        left: NOTEBOOK_LAYOUT.marginX + 24,
        top: NOTEBOOK_LAYOUT.titleTop + (tape ? 56 : 0),
        zIndex: 5,
        maxWidth: 760,
        fontFamily: caveat,
        fontSize: 84,
        fontWeight: 700,
        lineHeight: 1.05,
        color: NOTEBOOK.ink,
      }}
    >
      <span style={{background: NOTEBOOK.highlighter, padding: '0 14px', borderRadius: 10}}>{scene.title ?? title}</span>
    </div>
  </>
);

export const calculateNotebookMetadata: CalculateMetadataFunction<NotebookProps> = ({props}) => {
  const fps = props.fps || 30;
  return {
    durationInFrames: Math.max(1, Math.ceil(((props.audioDuration || 0) + 0.5) * fps)),
    fps,
    width: props.width || 1080,
    height: props.height || 1920,
  };
};

export const NotebookVideo: React.FC<NotebookProps> = (props) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const tMs = (frame / fps) * 1000;

  if (!props.scenes || props.scenes.length === 0) {
    return (
      <AbsoluteFill style={{backgroundColor: NOTEBOOK.paper}}>
        <Paper />
      </AbsoluteFill>
    );
  }

  const sceneIndex = getActiveSceneIndex(props.scenes, tMs);
  const scene = props.scenes[sceneIndex];
  const prevScene = sceneIndex > 0 ? props.scenes[sceneIndex - 1] : scene;
  const sceneStartFrame = Math.round((scene.startMs / 1000) * fps);
  const localFrame = Math.max(0, frame - sceneStartFrame);
  const pop = spring({frame: localFrame, fps, config: {damping: 14, stiffness: 140}});
  const ghostAlpha = interpolate(
    clamp01(localFrame / 22),
    [0, 1],
    [0.42, 0.3],
  );

  const sceneWords = props.wordTimestamps.filter((w) => w.scene_index === sceneIndex);
  const activeWord = sceneWords.find((w) => tMs >= w.start_ms && tMs <= w.end_ms);
  const speaking = Boolean(activeWord);
  const speechAmount = activeWord
    ? clamp01((tMs - activeWord.start_ms) / Math.max(1, activeWord.end_ms - activeWord.start_ms))
    : 0;
  const stressed = /deadline|error|gagal|lama|nunggu|tunggu/i.test(scene.narration);
  const handle = props.handle ?? '@mhfajri_silmi';

  return (
    <AbsoluteFill style={{backgroundColor: NOTEBOOK.paper, overflow: 'hidden'}}>
      <Audio src={staticFile('vo.mp3')} />
      <Paper />

      {/* Scene sebelumnya memudar jadi ghost pada FIGUR saja.
          Title/tape sengaja tidak di-ghost: ghost title bertabrakan langsung
          dengan title aktif (terlihat sebagai huruf hantu menumpuk). */}
      {sceneIndex > 0 ? (
        <div style={{position: 'absolute', left: 0, top: 0, opacity: ghostAlpha, zIndex: 1}}>
          <div style={{position: 'absolute', left: NOTEBOOK_LAYOUT.figureLeft, top: NOTEBOOK_LAYOUT.figureTop}}>
            <StickFigure pose={prevScene.pose ?? 'idle'} stressed={false} speaking={false} speechAmount={0} pop={1} />
          </div>
        </div>
      ) : null}

      <div style={{position: 'absolute', left: 0, top: 0, zIndex: 2}}>
        <TapeAndTitle scene={scene} title={props.title} />
      </div>

      <div
        style={{
          position: 'absolute',
          left: NOTEBOOK_LAYOUT.figureLeft,
          top: NOTEBOOK_LAYOUT.figureTop,
          zIndex: 2,
        }}
      >
        <StickFigure
          pose={scene.pose ?? 'idle'}
          stressed={stressed}
          speaking={speaking}
          speechAmount={speechAmount}
          pop={pop}
        />
      </div>

      <StickerLayer
        scene={scene}
        frame={frame}
        fps={fps}
        tMs={tMs}
        sceneIndex={sceneIndex}
        wordTimestamps={props.wordTimestamps}
      />

      <div
        style={{
          position: 'absolute',
          right: 1080 - NOTEBOOK_LAYOUT.pageNumberRight,
          top: NOTEBOOK_LAYOUT.pageNumberBottom - 48,
          zIndex: 6,
          fontFamily: caveat,
          fontSize: 34,
          color: NOTEBOOK.grey,
        }}
      >
        hal. {sceneIndex + 1}
      </div>

      <div
        style={{
          position: 'absolute',
          left: SAFE_ZONE.left,
          top: SUBTITLE_TOP - 52,
          zIndex: 6,
          background: '#FFFFFF',
          border: `3px solid ${NOTEBOOK.ink}`,
          borderRadius: 999,
          padding: '4px 16px',
          fontFamily: caveat,
          fontSize: 32,
          fontWeight: 700,
          color: NOTEBOOK.ink,
          boxShadow: `3px 3px 0 ${NOTEBOOK.ink}`,
        }}
      >
        {handle}
      </div>

      <KaraokeSubtitle scene={scene} sceneIndex={sceneIndex} tMs={tMs} wordTimestamps={props.wordTimestamps} />
    </AbsoluteFill>
  );
};
