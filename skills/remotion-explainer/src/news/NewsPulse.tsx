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
import {jakarta, jetbrainsMono, manrope} from '../fonts';

/* ------------------------------------------------------------------ *
 * NewsPulse — template berita 1080x1920 yang cair (bukan kartu kaku).
 * Lapisan: gradient mesh hidup -> rail progres -> headline besar
 * -> isi scene -> caption kinetik -> ticker sumber.
 * ------------------------------------------------------------------ */

const P = {
  ink: '#070B14',
  ink2: '#0D1729',
  lime: '#C8F751',
  coral: '#FF6A4D',
  cream: '#F6F3EA',
  dim: 'rgba(246,243,234,0.60)',
  line: 'rgba(246,243,234,0.16)',
} as const;

const SAFE = {top: 150, side: 100, width: 880, bottom: 1512} as const;

export type NewsSceneType = 'breaking' | 'stat' | 'list' | 'quote' | 'cta';

export type NewsStat = {
  value: number;
  decimals?: number;
  prefix?: string;
  suffix?: string;
  unit?: string;
  label: string;
  delta?: string;
};

export type NewsScene = {
  type: NewsSceneType;
  narration: string;
  kicker?: string;
  accent?: string;
  headline?: string;
  sub?: string;
  stat?: NewsStat;
  items?: string[];
  quote?: string;
  quoteBy?: string;
  profile?: {name: string; handle: string; role?: string; url?: string};
  cta?: string;
  source?: string;
  // diisi generator
  startMs?: number;
  endMs?: number;
};

export type NewsWord = {
  text: string;
  start_ms: number;
  end_ms: number;
  scene_index: number;
  scene_start_ms: number;
  scene_end_ms: number;
};

export type NewsJobProps = {
  title: string;
  dateLabel?: string;
  sources?: string[];
  ticker?: string;
  scenes: NewsScene[];
  wordTimestamps: NewsWord[];
  audioDuration: number;
  fps: number;
  width: number;
  height: number;
};

export const calculateNewsMetadata: CalculateMetadataFunction<NewsJobProps> = ({props}) => {
  const fps = props.fps || 30;
  return {
    durationInFrames: Math.max(1, Math.ceil(((props.audioDuration || 0) + 0.5) * fps)),
    fps,
    width: props.width || 1080,
    height: props.height || 1920,
  };
};

const clamp = (v: number) => Math.min(1, Math.max(0, v));
const ease = (t: number) => 1 - Math.pow(1 - t, 3);

/* ---------------------------- latar ---------------------------- */

const Mesh: React.FC<{frame: number; fps: number}> = ({frame, fps}) => {
  const t = frame / fps;
  const bx = 50 + Math.sin(t * 0.55) * 18;
  const by = 34 + Math.cos(t * 0.42) * 12;
  const cx = 78 + Math.cos(t * 0.33) * 14;
  const cy = 76 + Math.sin(t * 0.47) * 10;
  const dx = 24 + Math.sin(t * 0.29 + 1.2) * 10;
  const dy = 94 + Math.cos(t * 0.36 + 0.4) * 6;

  return (
    <AbsoluteFill style={{backgroundColor: P.ink}}>
      <AbsoluteFill
        style={{
          background: `radial-gradient(46% 30% at ${bx}% ${by}%, rgba(200,247,81,0.20) 0%, rgba(200,247,81,0) 62%),
            radial-gradient(52% 34% at ${cx}% ${cy}%, rgba(255,106,77,0.20) 0%, rgba(255,106,77,0) 64%),
            radial-gradient(60% 40% at ${dx}% ${dy}%, rgba(60,120,255,0.22) 0%, rgba(60,120,255,0) 66%),
            linear-gradient(168deg, #070B14 0%, #0B1526 52%, #05080F 100%)`,
        }}
      />
      <AbsoluteFill
        style={{
          backgroundImage:
            'repeating-linear-gradient(0deg, rgba(255,255,255,0.028) 0px, rgba(255,255,255,0.028) 1px, transparent 1px, transparent 4px)',
          opacity: 0.7,
        }}
      />
      <AbsoluteFill
        style={{
          background: 'radial-gradient(58% 42% at 50% 46%, rgba(0,0,0,0) 40%, rgba(0,0,0,0.55) 100%)',
        }}
      />
    </AbsoluteFill>
  );
};

/* ------------------------- teks kinetik ------------------------- */

const WordIn: React.FC<{
  text: string;
  index: number;
  accent?: boolean;
  fontSize?: number;
  delayMs?: number;
  localMs: number;
  fps: number;
}> = ({text, index, accent, fontSize = 88, delayMs = 0, localMs, fps}) => {
  const local = localMs - delayMs - index * 70;
  const enter = spring({
    frame: (Math.max(0, local) / 1000) * fps,
    fps,
    config: {damping: 16, stiffness: 190, mass: 0.7},
  });
  const out = clamp(local / 120);

  return (
    <span
      style={{
        display: 'inline-block',
        fontFamily: jakarta,
        fontSize,
        fontWeight: 800,
        letterSpacing: '-0.035em',
        lineHeight: 1.02,
        color: accent ? P.lime : P.cream,
        opacity: ease(enter) * out,
        transform: `translateY(${(1 - ease(enter)) * 46}px) scale(${0.965 + 0.035 * ease(enter)})`,
        marginRight: fontSize * 0.22,
      }}
    >
      {text}
    </span>
  );
};

const Headline: React.FC<{
  text: string;
  localMs: number;
  fps: number;
  accent?: string;
  fontSize?: number;
  delayMs?: number;
}> = ({text, localMs, fps, accent, fontSize = 88, delayMs = 0}) => {
  const words = text.split(' ').filter(Boolean);
  const accentWords = (accent ?? '')
    .toLowerCase()
    .split(' ')
    .filter(Boolean);

  return (
    <div style={{display: 'flex', flexWrap: 'wrap', alignItems: 'baseline'}}>
      {words.map((w, i) => (
        <WordIn
          key={`${w}-${i}`}
          text={w}
          index={i}
          accent={accentWords.includes(w.toLowerCase().replace(/[^a-z0-9%.,–-]/gi, ''))}
          fontSize={fontSize}
          delayMs={delayMs}
          localMs={localMs}
          fps={fps}
        />
      ))}
    </div>
  );
};

/* ------------------------- potongan UI ------------------------- */

const Kicker: React.FC<{text?: string; localMs: number; fps: number; tone?: 'lime' | 'coral'}> = ({
  text,
  localMs,
  fps,
  tone = 'coral',
}) => {
  if (!text) return null;
  const enter = spring({frame: (localMs / 1000) * fps, fps, config: {damping: 18, stiffness: 180}});
  const pulse = 0.7 + 0.3 * Math.sin((localMs / 1000) * Math.PI * 1.6);

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 14,
        opacity: ease(enter),
        transform: `translateY(${(1 - ease(enter)) * -14}px)`,
      }}
    >
      <div
        style={{
          width: 14,
          height: 14,
          borderRadius: 999,
          background: tone === 'lime' ? P.lime : P.coral,
          opacity: pulse,
          boxShadow: `0 0 ${18 + pulse * 16}px ${tone === 'lime' ? P.lime : P.coral}`,
        }}
      />
      <div
        style={{
          fontFamily: jetbrainsMono,
          fontSize: 26,
          fontWeight: 600,
          letterSpacing: '0.16em',
          textTransform: 'uppercase',
          color: tone === 'lime' ? P.lime : P.coral,
        }}
      >
        {text}
      </div>
    </div>
  );
};

const Rail: React.FC<{sceneIndex: number; total: number; frame: number; fps: number}> = ({
  sceneIndex,
  total,
  frame,
  fps,
}) => {
  const t = frame / fps;
  return (
    <div
      style={{
        position: 'absolute',
        left: 44,
        top: 360,
        width: 3,
        height: 900,
        background: P.line,
        borderRadius: 999,
      }}
    >
      <div
        style={{
          width: '100%',
          height: `${((sceneIndex + 1) / total) * 100}%`,
          background: `linear-gradient(180deg, ${P.lime}, ${P.coral})`,
          borderRadius: 999,
          transition: 'none',
        }}
      />
      {Array.from({length: total}).map((_, i) => (
        <div
          key={i}
          style={{
            position: 'absolute',
            top: `${((i + 0.5) / total) * 100}%`,
            left: -4,
            width: 11,
            height: 11,
            borderRadius: 999,
            background: i <= sceneIndex ? P.lime : 'rgba(246,243,234,0.28)',
            boxShadow: i === sceneIndex ? `0 0 ${14 + Math.sin(t * 4) * 6}px ${P.lime}` : undefined,
          }}
        />
      ))}
    </div>
  );
};

const Counter: React.FC<{stat: NewsStat; localMs: number}> = ({stat, localMs}) => {
  const p = clamp((localMs - 220) / 950);
  const eased = ease(p);
  const shown = stat.value * eased;
  const decimals = stat.decimals ?? 0;
  const text = shown.toLocaleString('id-ID', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });

  return (
    <div style={{display: 'flex', alignItems: 'baseline', flexWrap: 'wrap', gap: 10}}>
      {stat.prefix ? (
        <span style={{fontFamily: jakarta, fontSize: 60, fontWeight: 800, color: P.dim}}>{stat.prefix}</span>
      ) : null}
      <span
        style={{
          fontFamily: jakarta,
          fontSize: 188,
          fontWeight: 800,
          letterSpacing: '-0.06em',
          lineHeight: 0.92,
          color: P.lime,
          textShadow: `0 0 ${60 * eased}px rgba(200,247,81,0.35)`,
        }}
      >
        {text}
      </span>
      {stat.unit ? (
        <span
          style={{
            fontFamily: jakarta,
            fontSize: 54,
            fontWeight: 800,
            color: P.cream,
            letterSpacing: '-0.03em',
          }}
        >
          {stat.unit}
        </span>
      ) : null}
      {stat.suffix ? (
        <span style={{fontFamily: jakarta, fontSize: 54, fontWeight: 800, color: P.cream}}>{stat.suffix}</span>
      ) : null}
    </div>
  );
};

const PulseBars: React.FC<{localMs: number; count?: number}> = ({localMs, count = 16}) => {
  const t = localMs / 1000;
  return (
    <div style={{display: 'flex', alignItems: 'flex-end', gap: 8, height: 120}}>
      {Array.from({length: count}).map((_, i) => {
        const wave = 0.5 + 0.5 * Math.sin(t * 2.4 + i * 0.55);
        const appear = clamp((localMs - 260 - i * 28) / 320);
        return (
          <div
            key={i}
            style={{
              flex: 1,
              height: `${(0.22 + wave * 0.78) * 100 * ease(appear)}%`,
              borderRadius: 6,
              background: i % 5 === 0 ? P.coral : 'rgba(200,247,81,0.55)',
              opacity: 0.35 + 0.65 * ease(appear),
            }}
          />
        );
      })}
    </div>
  );
};

const ListRows: React.FC<{items: string[]; localMs: number; fps: number}> = ({items, localMs, fps}) => (
  <div style={{display: 'flex', flexDirection: 'column', gap: 26}}>
    {items.map((item, i) => {
      const local = localMs - 180 - i * 190;
      const enter = spring({
        frame: (Math.max(0, local) / 1000) * fps,
        fps,
        config: {damping: 17, stiffness: 175, mass: 0.8},
      });
      const side = i % 2 === 0 ? -1 : 1;
      return (
        <div
          key={`${item}-${i}`}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 22,
            paddingBottom: 22,
            borderBottom: `1px solid ${P.line}`,
            opacity: ease(enter),
            transform: `translateX(${(1 - ease(enter)) * 42 * side}px)`,
          }}
        >
          <div
            style={{
              fontFamily: jetbrainsMono,
              fontSize: 26,
              fontWeight: 600,
              color: P.lime,
              minWidth: 46,
            }}
          >
            {String(i + 1).padStart(2, '0')}
          </div>
          <div
            style={{
              fontFamily: jakarta,
              fontSize: 44,
              fontWeight: 800,
              letterSpacing: '-0.02em',
              lineHeight: 1.22,
              color: P.cream,
              wordBreak: 'break-word',
            }}
          >
            {item}
          </div>
        </div>
      );
    })}
  </div>
);

const QuoteBlock: React.FC<{scene: NewsScene; localMs: number; fps: number}> = ({scene, localMs, fps}) => {
  const enter = spring({frame: (localMs / 1000) * fps, fps, config: {damping: 20, stiffness: 150}});
  return (
    <div
      style={{
        borderLeft: `6px solid ${P.lime}`,
        paddingLeft: 34,
        opacity: ease(enter),
        transform: `translateX(${(1 - ease(enter)) * -28}px)`,
      }}
    >
      <div
        style={{
          fontFamily: jakarta,
          fontSize: 66,
          fontWeight: 800,
          letterSpacing: '-0.035em',
          lineHeight: 1.14,
          color: P.cream,
          wordBreak: 'break-word',
        }}
      >
        “{scene.quote ?? scene.headline ?? ''}”
      </div>
      {scene.quoteBy ? (
        <div
          style={{
            marginTop: 26,
            fontFamily: manrope,
            fontSize: 30,
            fontWeight: 600,
            color: P.dim,
          }}
        >
          {scene.quoteBy}
        </div>
      ) : null}
    </div>
  );
};

const SourceChip: React.FC<{text?: string; localMs: number}> = ({text, localMs}) => {
  if (!text) return null;
  const o = clamp((localMs - 300) / 400);
  return (
    <div
      style={{
        alignSelf: 'flex-start',
        marginTop: 34,
        padding: '12px 22px',
        borderRadius: 999,
        border: `1px solid ${P.line}`,
        background: 'rgba(246,243,234,0.06)',
        fontFamily: jetbrainsMono,
        fontSize: 22,
        fontWeight: 500,
        color: P.dim,
        opacity: o,
      }}
    >
      {text}
    </div>
  );
};

const CtaCard: React.FC<{scene: NewsScene; localMs: number; fps: number}> = ({scene, localMs, fps}) => {
  const profile = scene.profile ?? {
    name: 'Muhammad Al-Fajri Silmi',
    handle: '@mhfajri_silmi',
    role: 'AI Engineer',
  };
  const enter = spring({frame: (localMs / 1000) * fps, fps, config: {damping: 18, stiffness: 160}});
  const initial = profile.name.slice(0, 1).toUpperCase();

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'flex-start',
        gap: 30,
        opacity: ease(enter),
        transform: `translateY(${(1 - ease(enter)) * 34}px)`,
      }}
    >
      <div style={{display: 'flex', alignItems: 'center', gap: 26}}>
        <div
          style={{
            width: 132,
            height: 132,
            borderRadius: 999,
            background: `linear-gradient(140deg, ${P.lime}, ${P.coral})`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontFamily: jakarta,
            fontSize: 62,
            fontWeight: 800,
            color: P.ink,
          }}
        >
          {initial}
        </div>
        <div>
          <div style={{fontFamily: jakarta, fontSize: 46, fontWeight: 800, color: P.cream, letterSpacing: '-0.03em'}}>
            {profile.name}
          </div>
          <div style={{fontFamily: jetbrainsMono, fontSize: 28, fontWeight: 600, color: P.lime, marginTop: 8}}>
            {profile.handle}
          </div>
          {profile.role ? (
            <div style={{fontFamily: manrope, fontSize: 26, fontWeight: 600, color: P.dim, marginTop: 4}}>
              {profile.role}
            </div>
          ) : null}
        </div>
      </div>

      <div
        style={{
          marginTop: 6,
          padding: '20px 34px',
          borderRadius: 999,
          background: P.lime,
          color: P.ink,
          fontFamily: jakarta,
          fontSize: 34,
          fontWeight: 800,
          letterSpacing: '-0.02em',
        }}
      >
        {scene.cta ?? 'Follow @mhfajri_silmi'}
      </div>
    </div>
  );
};

/* ---------------------------- caption ---------------------------- */

const Caption: React.FC<{
  words: NewsWord[];
  tMs: number;
  sceneIndex: number;
}> = ({words, tMs, sceneIndex}) => {
  const mine = words.filter((w) => w.scene_index === sceneIndex);
  if (mine.length === 0) return null;

  const CHUNK = 4;
  let chunk = 0;
  for (let c = 0; c < Math.ceil(mine.length / CHUNK); c += 1) {
    const group = mine.slice(c * CHUNK, c * CHUNK + CHUNK);
    const last = group[group.length - 1];
    if (tMs < (last?.end_ms ?? 0)) {
      chunk = c;
      break;
    }
    chunk = c;
  }

  let active = 0;
  for (let i = 0; i < mine.length; i += 1) {
    if (tMs >= mine[i].start_ms) active = i;
  }

  const group = mine.slice(chunk * CHUNK, chunk * CHUNK + CHUNK);

  return (
    <div
      style={{
        position: 'absolute',
        left: SAFE.side,
        width: SAFE.width,
        top: 1198,
        padding: '22px 26px',
        boxSizing: 'border-box',
        borderRadius: 26,
        border: `1px solid ${P.line}`,
        background: 'linear-gradient(150deg, rgba(13,23,41,0.82), rgba(7,11,20,0.92))',
        boxShadow: '0 18px 60px rgba(0,0,0,0.45)',
        display: 'flex',
        flexWrap: 'wrap',
        gap: '8px 12px',
        justifyContent: 'center',
        alignItems: 'center',
        minHeight: 176,
      }}
    >
      {group.map((w, i) => {
        const idx = chunk * CHUNK + i;
        const isActive = idx === active;
        const spoken = tMs >= w.end_ms;
        return (
          <span
            key={`${w.start_ms}-${idx}`}
            style={{
              fontFamily: jakarta,
              fontSize: 50,
              fontWeight: 800,
              letterSpacing: '-0.03em',
              lineHeight: 1.12,
              padding: '4px 12px',
              borderRadius: 14,
              color: isActive ? P.ink : spoken ? P.cream : 'rgba(246,243,234,0.40)',
              background: isActive ? P.lime : 'transparent',
              transform: isActive ? 'translateY(-3px) scale(1.03)' : 'none',
            }}
          >
            {w.text}
          </span>
        );
      })}
    </div>
  );
};

/* cahaya menyapu pelan + orb mengambang: menjaga frame tetap hidup tanpa goyang */
const LivingLight: React.FC<{frame: number; fps: number}> = ({frame, fps}) => {
  const t = frame / fps;
  const sweep = ((t * 0.16) % 1) * 140 - 20;
  const orbY = 62 + Math.sin(t * 0.6) * 6;
  const orbY2 = 30 + Math.cos(t * 0.44 + 0.9) * 5;

  return (
    <AbsoluteFill style={{pointerEvents: 'none'}}>
      <div
        style={{
          position: 'absolute',
          left: `${sweep}%`,
          top: 0,
          width: '28%',
          height: '100%',
          background:
            'linear-gradient(102deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.045) 46%, rgba(255,255,255,0) 100%)',
          transform: 'skewX(-9deg)',
        }}
      />
      <div
        style={{
          position: 'absolute',
          right: -130,
          top: `${orbY}%`,
          width: 420,
          height: 420,
          borderRadius: 999,
          background: 'radial-gradient(circle, rgba(255,106,77,0.20) 0%, rgba(255,106,77,0) 70%)',
        }}
      />
      <div
        style={{
          position: 'absolute',
          left: -160,
          top: `${orbY2}%`,
          width: 460,
          height: 460,
          borderRadius: 999,
          background: 'radial-gradient(circle, rgba(60,120,255,0.20) 0%, rgba(60,120,255,0) 70%)',
        }}
      />
    </AbsoluteFill>
  );
};

/* ---------------------------- komposisi ---------------------------- */

const Ticker: React.FC<{text?: string; frame: number; dateLabel?: string}> = ({text, frame, dateLabel}) => {
  const content = `${text ?? 'JURNAL HARIAN FAJRI'}   ·   ${dateLabel ?? ''}   ·   `;
  const laneWidth = 1500;
  const offset = -((frame * 2.8) % laneWidth);

  return (
    <div
      style={{
        position: 'absolute',
        left: 0,
        top: 1490,
        width: '100%',
        height: 58,
        overflow: 'hidden',
        borderTop: `1px solid ${P.line}`,
        background: 'linear-gradient(90deg, rgba(7,11,20,0.96), rgba(13,23,41,0.96))',
        display: 'flex',
        alignItems: 'center',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          whiteSpace: 'nowrap',
          transform: `translateX(${offset}px)`,
          fontFamily: jetbrainsMono,
          fontSize: 23,
          fontWeight: 500,
          letterSpacing: '0.07em',
          color: P.dim,
        }}
      >
        {Array.from({length: 3}).map((_, i) => (
          <span key={i} style={{display: 'inline-block', width: laneWidth}}>
            {content}
          </span>
        ))}
      </div>
      <div
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          height: '100%',
          width: 200,
          background: 'linear-gradient(90deg, rgba(8,13,24,1), rgba(8,13,24,0))',
          pointerEvents: 'none',
        }}
      />
      <div
        style={{
          position: 'absolute',
          right: 0,
          top: 0,
          height: '100%',
          width: 200,
          background: 'linear-gradient(270deg, rgba(8,13,24,1), rgba(8,13,24,0))',
          pointerEvents: 'none',
        }}
      />
    </div>
  );
};

/* kilatan transisi antar scene: garis warna menyapu, bukan fade polos */
const SceneWipe: React.FC<{
  startMs: number;
  tMs: number;
  sceneIndex: number;
  fps: number;
}> = ({startMs, tMs, sceneIndex, fps}) => {
  const local = tMs - startMs;
  if (sceneIndex === 0 || local < 0 || local > 420) return null;
  const p = clamp(local / 420);
  const colors = [P.lime, P.coral, '#3C78FF'];
  const c = colors[sceneIndex % colors.length];

  return (
    <AbsoluteFill style={{pointerEvents: 'none'}}>
      <div
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          width: `${(1 - ease(p)) * 100}%`,
          height: '100%',
          background: `linear-gradient(90deg, ${c}00 0%, ${c}cc 45%, ${c} 100%)`,
          opacity: 1 - ease(p),
        }}
      />
      <div
        style={{
          position: 'absolute',
          left: `${ease(p) * 100}%`,
          top: 0,
          width: 6,
          height: '100%',
          background: c,
          opacity: (1 - p) * 0.9,
          boxShadow: `0 0 40px ${c}`,
        }}
      />
    </AbsoluteFill>
  );
};

export const NewsPulseVideo: React.FC<NewsJobProps> = (props) => {
  const frame = useCurrentFrame();
  const {fps, durationInFrames} = useVideoConfig();
  const tMs = (frame / fps) * 1000;

  let index = 0;
  for (let i = 0; i < props.scenes.length; i += 1) {
    if (tMs < (props.scenes[i].endMs ?? 0)) {
      index = i;
      break;
    }
    index = i;
  }

  const scene = props.scenes[index] ?? props.scenes[0];
  const startMs = scene?.startMs ?? 0;
  const endMs = scene?.endMs ?? tMs + 1;
  const localMs = tMs - startMs;
  const sceneDur = Math.max(1, endMs - startMs);

  const enter = spring({frame: (Math.max(0, localMs) / 1000) * fps, fps, config: {damping: 20, stiffness: 150}});
  const exit = interpolate(localMs, [sceneDur - 260, sceneDur], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const sceneOpacity = Math.min(ease(enter), exit);

  const type = scene?.type ?? 'breaking';

  return (
    <AbsoluteFill style={{backgroundColor: P.ink}}>
      <Audio src={staticFile('vo.mp3')} />
      <Mesh frame={frame} fps={fps} />
      <LivingLight frame={frame} fps={fps} />

      <Rail sceneIndex={index} total={Math.max(1, props.scenes.length)} frame={frame} fps={fps} />

      {/* kepala halaman: kicker + tanggal */}
      <div
        style={{
          position: 'absolute',
          left: SAFE.side,
          top: SAFE.top,
          width: SAFE.width,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          opacity: sceneOpacity,
        }}
      >
        <Kicker text={scene?.kicker ?? 'Berita Pemerintah'} localMs={localMs} fps={fps} tone={index === 0 ? 'coral' : 'lime'} />
        <div
          style={{
            fontFamily: jetbrainsMono,
            fontSize: 22,
            fontWeight: 500,
            letterSpacing: '0.06em',
            color: P.dim,
          }}
        >
          {props.dateLabel ?? ''}
        </div>
      </div>

      {/* isi scene */}
      <div
        style={{
          position: 'absolute',
          left: SAFE.side,
          top: 300,
          width: SAFE.width,
          height: 860,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          opacity: sceneOpacity,
        }}
      >
        {type === 'breaking' ? (
          <div>
            <Headline
              text={scene.headline ?? ''}
              accent={scene.accent}
              localMs={localMs}
              fps={fps}
              fontSize={94}
              delayMs={120}
            />
            {scene.sub ? (
              <div
                style={{
                  marginTop: 34,
                  fontFamily: manrope,
                  fontSize: 34,
                  fontWeight: 600,
                  lineHeight: 1.4,
                  color: P.dim,
                  opacity: clamp((localMs - 500) / 450),
                }}
              >
                {scene.sub}
              </div>
            ) : null}
            <SourceChip text={scene.source} localMs={localMs} />
          </div>
        ) : null}

        {type === 'stat' && scene.stat ? (
          <div>
            <Counter stat={scene.stat} localMs={localMs} />
            <div
              style={{
                marginTop: 30,
                fontFamily: jakarta,
                fontSize: 44,
                fontWeight: 800,
                letterSpacing: '-0.02em',
                lineHeight: 1.25,
                color: P.cream,
                opacity: clamp((localMs - 500) / 400),
              }}
            >
              {scene.stat.label}
            </div>
            {scene.stat.delta ? (
              <div
                style={{
                  marginTop: 18,
                  display: 'inline-block',
                  padding: '10px 20px',
                  borderRadius: 999,
                  background: 'rgba(255,106,77,0.16)',
                  border: `1px solid rgba(255,106,77,0.42)`,
                  fontFamily: jetbrainsMono,
                  fontSize: 26,
                  fontWeight: 600,
                  color: P.coral,
                  opacity: clamp((localMs - 640) / 400),
                }}
              >
                {scene.stat.delta}
              </div>
            ) : null}
            <div style={{marginTop: 44, opacity: clamp((localMs - 400) / 500)}}>
              <PulseBars localMs={localMs} />
            </div>
            <SourceChip text={scene.source} localMs={localMs} />
          </div>
        ) : null}

        {type === 'list' ? (
          <div>
            {scene.headline ? (
              <div style={{marginBottom: 40}}>
                <Headline
                  text={scene.headline}
                  accent={scene.accent}
                  localMs={localMs}
                  fps={fps}
                  fontSize={66}
                  delayMs={60}
                />
              </div>
            ) : null}
            <ListRows items={scene.items ?? []} localMs={localMs} fps={fps} />
            <SourceChip text={scene.source} localMs={localMs} />
          </div>
        ) : null}

        {type === 'quote' ? (
          <div>
            <QuoteBlock scene={scene} localMs={localMs} fps={fps} />
            <SourceChip text={scene.source} localMs={localMs} />
          </div>
        ) : null}

        {type === 'cta' ? <CtaCard scene={scene} localMs={localMs} fps={fps} /> : null}
      </div>

      <Caption words={props.wordTimestamps ?? []} tMs={tMs} sceneIndex={index} />
      <SceneWipe startMs={startMs} tMs={tMs} sceneIndex={index} fps={fps} />
      <Ticker text={props.ticker} frame={frame} dateLabel={props.dateLabel} />

      <div
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          width: `${(frame / Math.max(1, durationInFrames - 1)) * 100}%`,
          height: 4,
          background: `linear-gradient(90deg, ${P.lime}, ${P.coral})`,
        }}
      />
    </AbsoluteFill>
  );
};
