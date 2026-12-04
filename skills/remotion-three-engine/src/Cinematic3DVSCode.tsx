/**
 * TEMPLATE TERKUNCI — Standar Visual B: Cinematic 3D VS Code (/lirik, /vscode).
 *
 * ATURAN: file ini TIDAK boleh dirombak saat ganti lagu. Semua variabel (judul,
 * tab, breadcrumb, palet warna, log terminal, lirik, timing per kata) dibaca dari
 * `src/data/songConfig.json` yang dihasilkan scripts/gen_song_config.py.
 *
 * Deterministik penuh: useCurrentFrame()/useVideoConfig() + spring/interpolate.
 * Tidak ada Math.random(), Date.now(), useFrame(), atau state antar-frame.
 * Tidak ada subtitle overlay di bawah layar — lirik hanya hidup di editor.
 */
import React, {useEffect, useState} from 'react';
import {
  AbsoluteFill,
  Audio,
  continueRender,
  delayRender,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import songConfigJson from './data/songConfig.json';
import cameraPlanJson from './data/camera_plan.json';
import {camAt, type CameraPlan} from './camPlan';

type Word = {text: string; startMs: number; endMs: number};
type CodeToken = {text: string; style?: string};
type Line = {
  id: string;
  key: string;
  text: string;
  style: string;
  startMs: number;
  endMs: number;
  words: Word[];
  /** Konsep 1 (code-as-lyrics): awalan sintaks per baris, mis. Stream.broadcast( */
  code?: {lead?: CodeToken[]; tail?: string; note?: string};
};
type TerminalRow = {label: string; text: string; atMs: number};
type Palette = Record<string, string>;
type SongConfig = {
  title: string;
  tab: string;
  breadcrumb: string;
  audioFile: string;
  durationSeconds: number;
  fps: number;
  palette: Palette;
  terminal: TerminalRow[];
  endCard: {cta: string; note: string; atMs: number};
  lines: Line[];
};

const cfg = songConfigJson as unknown as SongConfig;
const PAL: Palette = cfg.palette ?? {};
// Plan kamera (snapOut / whip / zolly / float) dari scripts/gen_camera_plan.py.
// Kosong = perilaku template lama (gimbal sinus), jadi job lama tetap aman.
const CAM = cameraPlanJson as unknown as CameraPlan;
const HAS_CAM_PLAN = (CAM.shots ?? []).length > 0;
const FONT_STACK = '"JetBrains Mono", "DejaVu Sans Mono", monospace';

const CODE_KEYWORD = 'await';
const CODE_FN = 'typeString';
const LINE_PREFIX = `${CODE_KEYWORD} ${CODE_FN}<string>(`;

// ---------------- font eksplisit (metrik kursor presisi di Linux runner) ------
const FONT_FILES: Array<{file: string; weight: string}> = [
  {file: 'fonts/JetBrainsMono-Regular.ttf', weight: '400'},
  {file: 'fonts/JetBrainsMono-Bold.ttf', weight: '700'},
  {file: 'fonts/JetBrainsMono-ExtraBold.ttf', weight: '800'},
];
let fontPromise: Promise<void> | null = null;

const ensureFonts = (): Promise<void> => {
  if (fontPromise) return fontPromise;
  fontPromise = (async () => {
    if (typeof document === 'undefined' || !('fonts' in document)) return;
    await Promise.all(
      FONT_FILES.map(async ({file, weight}) => {
        try {
          const face = new FontFace('JetBrains Mono', `url(${staticFile(file)})`, {
            weight,
            style: 'normal',
          });
          const loaded = await face.load();
          ((document.fonts as unknown) as {add: (f: FontFace) => void}).add(loaded);
        } catch {
          // Jatuh ke DejaVu Sans Mono (font sistem runner) bila file hilang.
        }
      }),
    );
    await (document.fonts as FontFaceSet).ready;
  })();
  return fontPromise;
};

// ---------------- util deterministik ----------------------------------------
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

const hash01 = (i: number, salt = 0) => {
  const a = Math.sin((i + 1) * 12.9898 + salt * 78.233) * 43758.5453;
  return a - Math.floor(a);
};

const colorFor = (style: string): string => {
  const map: Record<string, string | undefined> = {
    string: PAL.string,
    keyword: PAL.keyword,
    method: PAL.method,
    variable: PAL.variable,
    accent: PAL.accent,
    pink: PAL.pink,
    comment: PAL.comment,
  };
  return map[style] ?? PAL.string ?? '#E5C07B';
};

const activeLineIndex = (tMs: number): number => {
  const {lines} = cfg;
  for (let i = 0; i < lines.length; i += 1) {
    if (tMs >= lines[i].startMs && tMs < lines[i].endMs + 1) return i;
  }
  for (let i = lines.length - 1; i >= 0; i -= 1) {
    if (tMs >= lines[i].startMs) return i;
  }
  return 0;
};

const activeWordIndex = (line: Line | undefined, tMs: number): number => {
  if (!line) return -1;
  for (let i = 0; i < line.words.length; i += 1) {
    if (tMs >= line.words[i].startMs && tMs <= line.words[i].endMs) return i;
  }
  return -1;
};

/** Jeda instrumen: jarak antara kata terakhir yang selesai & kata berikutnya. */
const gapState = (tMs: number) => {
  let lastEnd = 0;
  let nextStart = cfg.durationSeconds * 1000;
  for (const line of cfg.lines) {
    for (const w of line.words) {
      if (w.endMs <= tMs && w.endMs > lastEnd) lastEnd = w.endMs;
      if (w.startMs > tMs && w.startMs < nextStart) nextStart = w.startMs;
    }
  }
  const gap = nextStart - lastEnd;
  // Zoom hanya saat jeda cukup panjang, dan transisinya dibuat lebih landai
  // supaya tidak terasa "tergesa-gesa".
  const GAP_MS = 1000;
  if (gap <= GAP_MS) return 0;
  const RAMP_MS = 340;
  const inStart = clamp01((tMs - lastEnd) / RAMP_MS);
  const inEnd = clamp01((nextStart - tMs) / RAMP_MS);
  return Math.min(inStart, inEnd);
};

// ---------------- latar belakang Z = -220px --------------------------------
const GRID_COLOR = 'rgba(97,175,239,0.16)';
const DUST = Array.from({length: 26}, (_, i) => ({
  x: hash01(i, 1) * 1080,
  y: hash01(i, 2) * 1920,
  z: -260 - hash01(i, 3) * 620,
  r: 1.4 + hash01(i, 4) * 2.6,
  speed: 0.25 + hash01(i, 5) * 0.7,
  phase: hash01(i, 6) * Math.PI * 2,
  tint: i % 3 === 0 ? PAL.accent : PAL.method,
}));

const BackgroundLayer: React.FC<{frame: number; fps: number}> = ({frame, fps}) => {
  const t = frame / fps;
  const gridOffset = (frame * 0.6) % 110;

  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        transform: 'translateZ(-220px) scale(1.24)',
        transformStyle: 'preserve-3d',
      }}
    >
      {/* lantai wireframe 3D */}
      <div
        style={{
          position: 'absolute',
          left: '-45%',
          width: '190%',
          height: 1100,
          bottom: -300,
          transform: 'rotateX(68deg)',
          transformOrigin: '50% 100%',
          backgroundImage: `linear-gradient(${GRID_COLOR} 1.5px, transparent 1.5px), linear-gradient(90deg, ${GRID_COLOR} 1.5px, transparent 1.5px)`,
          backgroundSize: '110px 110px',
          backgroundPosition: `0px ${gridOffset}px`,
          opacity: 0.85,
          maskImage: 'linear-gradient(to top, rgba(0,0,0,0.95) 12%, rgba(0,0,0,0) 88%)',
          WebkitMaskImage:
            'linear-gradient(to top, rgba(0,0,0,0.95) 12%, rgba(0,0,0,0) 88%)',
        }}
      />

      {/* partikel debu bercahaya, paralaks per kedalaman */}
      {DUST.map((p, i) => {
        const drift = Math.sin(t * p.speed + p.phase) * 26;
        const rise = ((t * 8 * p.speed + p.y) % 1980) - 60;
        const depthScale = 1 + (p.z + 260) / -900;
        return (
          <div
            key={`dust-${i}`}
            style={{
              position: 'absolute',
              left: p.x + drift,
              top: rise,
              width: p.r * 2,
              height: p.r * 2,
              borderRadius: 999,
              background: p.tint,
              opacity: 0.18 + 0.32 * (1 - depthScale),
              transform: `translateZ(${p.z}px)`,
              filter: 'blur(0.4px)',
              boxShadow: `0 0 ${p.r * 6}px ${p.tint}`,
            }}
          />
        );
      })}

      {/* glow horizon */}
      <div
        style={{
          position: 'absolute',
          left: '50%',
          top: 980,
          width: 1400,
          height: 520,
          marginLeft: -700,
          background: `radial-gradient(ellipse at 50% 50%, ${PAL.method}22 0%, rgba(10,11,16,0) 70%)`,
        }}
      />
    </div>
  );
};

// ---------------- editor Z = 0 ---------------------------------------------
type LineProps = {
  line: Line;
  index: number;
  active: boolean;
  activeWord: number;
  frame: number;
  fps: number;
  gap: number;
  tMs: number;
};

const CodeLine: React.FC<LineProps> = ({
  line,
  index,
  active,
  activeWord,
  frame,
  fps,
  gap,
  tMs,
}) => {
  const local = frame - Math.round((line.startMs / 1000) * fps);
  const enter = spring({frame: local, fps, config: {damping: 16, mass: 0.6}});
  const baseColor = colorFor(line.style);

  const z = active ? 42 * clamp01(enter) * (1 - 0.55 * gap) : 0;
  const scaleLine = active ? 1 + 0.012 * clamp01(enter) * (1 - gap) : 1;

  const sungCount = line.words.filter((w) => tMs >= w.startMs).length;
  const fullText = line.text;
  // Awalan/tail sintaks per baris (Konsep 1). Tanpa `code`, perilaku lama
  // (await typeString<string>(...)) tetap dipakai supaya job lama identik.
  const leadText = line.code?.lead?.length
    ? line.code.lead.map((tok) => tok.text).join('')
    : LINE_PREFIX;
  const tailText = line.code?.tail ?? "');";
  // Auto-fit: kolom kode editor ±740px, JetBrains Mono Bold ±0.60em/char.
  // Baris sangat panjang turun font-nya lalu wrap di batas kata seperti editor
  // sungguhan; tanpa ini baris 60+ karakter menabrak tepi kanan jendela.
  const totalChars = Math.max(
    1,
    leadText.length + fullText.length + tailText.length + (line.code?.note ? line.code.note.length + 3 : 0),
  );
  const fontSize = totalChars <= 44 ? 28 : totalChars <= 58 ? 25 : 22;
  const lineHeight = Math.round(fontSize * 1.42);

  return (
    <div
      style={{
        position: 'relative',
        display: 'flex',
        alignItems: 'flex-start',
        gap: 18,
        padding: '8px 18px',
        borderRadius: 12,
        background: active ? 'rgba(255,255,255,0.055)' : 'transparent',
        borderLeft: active ? `3px solid ${baseColor}` : '3px solid transparent',
        opacity: active ? 1 : 0.35,
        filter: active ? 'none' : 'blur(0.8px)',
        transform: `translateZ(${z}px) scale(${scaleLine})`,
        transformStyle: 'preserve-3d',
        willChange: 'transform',
      }}
    >
      <div
        style={{
          width: 46,
          flexShrink: 0,
          textAlign: 'right',
          fontFamily: FONT_STACK,
          fontSize: 24,
          lineHeight: '30px',
          fontWeight: 400,
          color: active ? 'rgba(196,195,205,0.95)' : 'rgba(196,195,205,0.5)',
        }}
      >
        {index + 1}
      </div>

      <div
        style={{
          flex: 1,
          minWidth: 0,
          fontFamily: FONT_STACK,
          fontSize,
          lineHeight: `${lineHeight}px`,
          fontWeight: 700,
          letterSpacing: '-0.01em',
          color: baseColor,
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'baseline',
          columnGap: 0,
          rowGap: 4,
          transformStyle: 'preserve-3d',
        }}
      >
        {line.code?.lead?.length ? (
          line.code.lead.map((tok, ti) => (
            <span key={`lead-${ti}`} style={{color: colorFor(tok.style ?? 'method')}}>
              {tok.text}
            </span>
          ))
        ) : (
          <>
            <span style={{color: PAL.keyword ?? '#C678DD'}}>{CODE_KEYWORD}&nbsp;</span>
            <span style={{color: PAL.method ?? '#61AFEF'}}>{CODE_FN}</span>
            <span style={{color: PAL.comment ?? '#5C6370'}}>{'<string>('}</span>
          </>
        )}

        {line.words.map((w, i) => {
          const isActive = i === activeWord;
          const sung = tMs >= w.startMs;
          const startFrame = Math.round((w.startMs / 1000) * fps);
          const pop = spring({
            frame: frame - startFrame,
            fps,
            config: {damping: 13, mass: 0.45, stiffness: 140},
          });
          const wordZ = isActive ? 78 * clamp01(pop) * (1 - 0.9 * gap) : 0;
          const wordScale = isActive ? 1 + 0.24 * clamp01(pop) * (1 - 0.9 * gap) : 1;
          const glow = isActive ? 0.85 * clamp01(pop) * (1 - gap) : 0;

          return (
            <span
              key={`${line.id}-w${i}`}
              style={{
                display: 'inline-block',
                position: 'relative',
                whiteSpace: 'pre',
                color: sung ? baseColor : 'rgba(229,192,123,0.32)',
                opacity: isActive ? 1 : sung ? 0.94 : 0.5,
                transform: `translateZ(${wordZ}px) scale(${wordScale})`,
                transformStyle: 'preserve-3d',
                textShadow: isActive
                  ? `0 0 18px ${baseColor}${Math.round(glow * 255)
                      .toString(16)
                      .padStart(2, '0')}, 0 0 44px ${baseColor}55`
                  : 'none',
              }}
            >
              {w.text}
              {i < line.words.length - 1 ? ' ' : ''}
              {isActive ? (
                <span
                  style={{
                    display: 'inline-block',
                    width: 4,
                    height: 30,
                    marginLeft: 2,
                    marginBottom: -4,
                    background: PAL.cursor ?? PAL.method,
                    transform: 'translateZ(6px)',
                    boxShadow: `0 0 16px ${PAL.cursor ?? PAL.method}, 0 0 34px ${
                      PAL.cursor ?? PAL.method
                    }88`,
                    opacity: 0.92,
                  }}
                />
              ) : null}
            </span>
          );
        })}

        <span style={{color: PAL.comment ?? '#5C6370'}}>
          {sungCount >= line.words.length ? line.code?.tail ?? ');' : ''}
        </span>
        {line.code?.note ? (
          <span
            style={{
              marginLeft: 14,
              fontSize: 19,
              color: PAL.comment ?? '#5C6370',
              alignSelf: 'center',
            }}
          >
            {`// ${line.code.note}`}
          </span>
        ) : null}
      </div>

      {/* refleksi kaca miring di bawah baris aktif */}
      {active ? (
        <div
          aria-hidden
          style={{
            position: 'absolute',
            left: 64,
            right: 18,
            top: '100%',
            height: 74,
            transformOrigin: '50% 0%',
            transform: 'rotateX(-58deg) scaleY(-1) translateZ(-6px)',
            opacity: 0.28 * clamp01(enter) * (1 - gap),
            fontFamily: FONT_STACK,
            fontSize,
            lineHeight: `${lineHeight}px`,
            fontWeight: 700,
            color: baseColor,
            backgroundImage: `linear-gradient(to bottom, ${baseColor} 0%, rgba(10,11,16,0) 92%)`,
            WebkitBackgroundClip: 'text',
            backgroundClip: 'text',
            maskImage: 'linear-gradient(to bottom, rgba(0,0,0,0.9), rgba(0,0,0,0) 85%)',
            WebkitMaskImage:
              'linear-gradient(to bottom, rgba(0,0,0,0.9), rgba(0,0,0,0) 85%)',
            pointerEvents: 'none',
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
          }}
        >
          {`${leadText}${fullText}${tailText}`}
        </div>
      ) : null}
    </div>
  );
};

const TerminalPanel: React.FC<{tMs: number}> = ({tMs}) => {
  const rows = cfg.terminal ?? [];
  const visible = rows.filter((r) => tMs >= r.atMs);
  const lastIdx = visible.length - 1;

  return (
    <div
      style={{
        marginTop: 14,
        padding: '20px 26px 24px',
        borderTop: '1px solid rgba(255,255,255,0.08)',
        background: 'rgba(255,255,255,0.025)',
        fontFamily: FONT_STACK,
        fontSize: 25,
        lineHeight: '36px',
        transform: 'translateZ(10px)',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          marginBottom: 10,
          fontFamily: FONT_STACK,
          fontSize: 19,
          letterSpacing: '0.14em',
          textTransform: 'uppercase',
          color: 'rgba(196,195,205,0.55)',
        }}
      >
        <span style={{color: PAL.variable ?? '#98C379'}}>●</span> terminal — {cfg.tab}
      </div>

      {visible.length === 0 ? (
        <div style={{color: 'rgba(255,255,255,0.35)'}}>$ menunggu vokal pertama…</div>
      ) : null}

      {visible.map((r, i) => {
        const isLast = i === lastIdx;
        return (
          <div key={`${r.label}-${r.atMs}`} style={{display: 'flex', gap: 16}}>
            <span style={{color: isLast ? PAL.accent : 'rgba(255,255,255,0.6)', flexShrink: 0}}>
              [{r.label}]
            </span>
            <span
              style={{
                color: isLast ? '#FFFFFF' : 'rgba(255,255,255,0.62)',
                wordBreak: 'break-word',
              }}
            >
              {r.text}
            </span>
          </div>
        );
      })}

      <div style={{display: 'flex', gap: 10, marginTop: 6}}>
        <span style={{color: PAL.method}}>{'›'}</span>
        <span
          style={{
            display: 'inline-block',
            width: 11,
            height: 24,
            marginTop: 6,
            background: PAL.method,
            opacity: 0.75,
          }}
        />
      </div>
    </div>
  );
};

const EndCard: React.FC<{frame: number; fps: number; progress: number}> = ({
  frame,
  fps,
  progress,
}) => {
  const startFrame = Math.round((cfg.endCard.atMs / 1000) * fps);
  const pop = spring({frame: frame - startFrame, fps, config: {damping: 15, mass: 0.6}});
  const amount = clamp01(pop) * clamp01(progress);

  if (amount <= 0) return null;

  return (
    <div
      style={{
        position: 'absolute',
        left: 0,
        right: 0,
        top: 'calc(100% + 28px)',
        padding: '24px 28px',
        background: 'rgba(10,11,16,0.96)',
        border: `2px solid ${PAL.accent ?? '#FFD166'}`,
        borderRadius: 20,
        boxShadow:
          '0 24px 70px rgba(0,0,0,0.8), 6px 6px 0px rgba(0,0,0,0.6), 0 0 45px rgba(255,209,102,0.18)',
        transform: `translateZ(68px) translateY(${(1 - amount) * 30}px)`,
        opacity: amount,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 20,
      }}
    >
      <div style={{flex: 1, minWidth: 0}}>
        <div
          style={{
            fontFamily: FONT_STACK,
            fontSize: 22,
            color: PAL.comment ?? '#5C6370',
            marginBottom: 6,
          }}
        >
          {'// '}
          {cfg.endCard.note}
        </div>
        <div
          style={{
            fontFamily: FONT_STACK,
            fontSize: 28,
            fontWeight: 800,
            color: '#FFFFFF',
            letterSpacing: '-0.01em',
          }}
        >
          Muhammad Al-Fajri Silmi
        </div>
      </div>

      <div
        style={{
          fontFamily: FONT_STACK,
          fontSize: 36,
          fontWeight: 800,
          letterSpacing: '-0.02em',
          color: '#0A0B10',
          background: PAL.accent ?? '#FFD166',
          border: '2px solid #0A0B10',
          borderRadius: 14,
          padding: '12px 22px',
          flexShrink: 0,
          boxShadow: '4px 4px 0px rgba(0,0,0,0.5)',
        }}
      >
        {cfg.endCard.cta}
      </div>
    </div>
  );
};

export const Cinematic3DVSCode: React.FC = () => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();

  const [fontHandle] = useState(() => delayRender('JetBrains Mono'));
  useEffect(() => {
    ensureFonts()
      .catch(() => undefined)
      .then(() => continueRender(fontHandle));
  }, [fontHandle]);

  const tMs = (frame / fps) * 1000;
  const t = frame / fps;

  const lineIdx = activeLineIndex(tMs);
  const line = cfg.lines[lineIdx];
  const wordIdx = activeWordIndex(line, tMs);
  const gap = gapState(tMs);

  // Kamera: solver data-driven dari camera_plan.json. camAt() deterministik
  // (3 sampel waktu = damping Steadicam), impacts hanya di puncak vokal.
  const drift = 1 - gap;
  const cam = camAt(CAM, t);
  // Tanpa plan: pertahankan gimbal sinus lama supaya job lama tidak berubah.
  const idleYaw = HAS_CAM_PLAN
    ? 0
    : (Math.sin(t * 0.21) * 3.4 + Math.sin(t * 0.087) * 1.5) * drift;
  const idleTilt = HAS_CAM_PLAN
    ? 0
    : (Math.cos(t * 0.17) * 2.4 + Math.sin(t * 0.31) * 0.8) * drift;
  const idleRoll = HAS_CAM_PLAN ? 0 : Math.sin(t * 0.13) * 1.3 * drift;
  const settling = 0.45 + 0.55 * drift;
  const yaw = cam.yawDeg * settling + idleYaw;
  const tilt = cam.pitchDeg * settling + idleTilt;
  const roll = cam.rollDeg * settling + idleRoll;
  // Kurangi amplitudo zoom-out saat jeda kata supaya terasa lebih kalem.
  const camZoom = cam.scale * interpolate(gap, [0, 1], [1, 0.992]);
  const breathe = 1 + 0.008 * Math.sin(t * 0.42);
  // Anti-crop: editor 888px di kanvas 1080px dengan padding 96px. Di atas
  // ~1.12x tepi jendela (dan glow-nya) mulai keluar frame → zoom terlihat
  // "jelek/gepeng". Pakai soft-knee: gerak zoom tetap hidup, tapi di atas
  // 1.06 ditahan 30% supaya puncak macro tidak pernah memotong editor.
  const KNEE = 1.06;
  const raw = camZoom * breathe;
  const stageScale = raw <= KNEE ? raw : KNEE + (raw - KNEE) * 0.3;

  return (
    <AbsoluteFill
      style={{
        backgroundColor: PAL.bg ?? '#0A0B10',
        perspective: cam.perspPx,
        perspectiveOrigin: '50% 46%',
        overflow: 'hidden',
        fontFamily: FONT_STACK,
      }}
    >
      <Audio src={staticFile(cfg.audioFile)} />

      {/* kabut & warna dasar */}
      <AbsoluteFill
        style={{
          background:
            'radial-gradient(ellipse at 50% 38%, rgba(28,34,58,0.9) 0%, rgba(10,11,16,1) 62%)',
        }}
      />

      <AbsoluteFill style={{transformStyle: 'preserve-3d'}}>
        <BackgroundLayer frame={frame} fps={fps} />
      </AbsoluteFill>

      {/* panggung 3D */}
      <AbsoluteFill
        style={{
          display: 'flex',
          alignItems: 'flex-start',
          justifyContent: 'center',
          transformStyle: 'preserve-3d',
          transform: `translateX(${cam.shiftX}px) translateZ(0px) rotateY(${yaw}deg) rotateX(${tilt}deg) rotateZ(${roll}deg) scale(${stageScale})`,
          transformOrigin: '50% 46%',
          paddingTop: 210,
          paddingLeft: 96,
          paddingRight: 96,
        }}
      >
        {/* editor window, Z = 0 */}
        <div
          style={{
            width: 888,
            position: 'relative',
            transformStyle: 'preserve-3d',
            borderRadius: 20,
            background: 'rgba(10,11,16,0.96)',
            border: '1px solid rgba(120,150,220,0.22)',
            boxShadow:
              '0 40px 120px rgba(0,0,0,0.72), 0 0 0 1px rgba(10,11,16,0.9), 0 0 90px rgba(97,175,239,0.10)',
            overflow: 'visible',
          }}
        >
          {/* chrome macOS */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 9,
              height: 56,
              padding: '0 20px',
              borderBottom: '1px solid rgba(255,255,255,0.07)',
              background: 'rgba(255,255,255,0.03)',
              borderTopLeftRadius: 20,
              borderTopRightRadius: 20,
            }}
          >
            {['#FF5F56', '#FFBD2E', '#27C93F'].map((c) => (
              <span
                key={c}
                style={{
                  width: 13,
                  height: 13,
                  borderRadius: 999,
                  background: c,
                  opacity: 0.92,
                }}
              />
            ))}
            <span
              style={{
                marginLeft: 14,
                fontSize: 20,
                letterSpacing: '0.02em',
                color: 'rgba(196,195,205,0.72)',
              }}
            >
              {cfg.breadcrumb}
            </span>
            <span
              style={{
                marginLeft: 'auto',
                fontSize: 18,
                fontWeight: 700,
                color: PAL.accent ?? '#FFD166',
                border: '1px solid rgba(255,209,102,0.45)',
                borderRadius: 999,
                padding: '2px 12px',
              }}
            >
              @mhfajri_silmi
            </span>
          </div>

          {/* tab */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              padding: '10px 20px 0',
            }}
          >
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                padding: '8px 16px',
                borderTop: `2px solid ${PAL.string ?? '#E5C07B'}`,
                borderRadius: '8px 8px 0 0',
                background: 'rgba(255,255,255,0.06)',
                fontSize: 21,
                fontWeight: 700,
                color: '#E8E6E3',
              }}
            >
              <span style={{color: PAL.method, fontSize: 16}}>{'{}'}</span>
              {cfg.tab}
            </span>
            <span style={{fontSize: 19, color: 'rgba(196,195,205,0.4)'}}>
              {cfg.title}
            </span>
          </div>

          {/* area kode */}
          <div
            style={{
              padding: '16px 16px 0',
              transformStyle: 'preserve-3d',
              minHeight: 520,
            }}
          >
            {cfg.lines.map((l, i) => (
              <CodeLine
                key={l.id}
                line={l}
                index={i}
                active={i === lineIdx}
                activeWord={i === lineIdx ? wordIdx : -1}
                frame={frame}
                fps={fps}
                gap={gap}
                tMs={tMs}
              />
            ))}
          </div>

          <TerminalPanel tMs={tMs} />

          <EndCard frame={frame} fps={fps} progress={clamp01((tMs - cfg.endCard.atMs) / 400)} />
        </div>
      </AbsoluteFill>

      {/* vignette sinematik */}
      <AbsoluteFill
        style={{
          background:
            'radial-gradient(ellipse at 50% 46%, rgba(0,0,0,0) 42%, rgba(0,0,0,0.55) 100%)',
          pointerEvents: 'none',
        }}
      />
    </AbsoluteFill>
  );
};

export default Cinematic3DVSCode;
