// Port CommonJS dari kinetic-mograph-master/scripts/mograph_kit.tsx.
// Engine ui-lyric-engine memakai plain JS (webpack Remotion), jadi helper TSX
// tidak bisa di-require langsung. File ini menjaga API dan fisika yang sama:
// additive keyframe overlapping, kurva Alight Motion, Trans anti-black-flash,
// dan LiveWaveform dari envelope RMS 30 fps.
// Deterministik: tidak ada Math.random(), Date.now(), atau pengukuran font
// yang bergantung pada host render.
const React = require('react');
const {AbsoluteFill, Easing, interpolate} = require('remotion');

const h = React.createElement;

const CLAMP = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'};

/** Kurva cubicBezier standar Alight Motion (bedah New Project 22 & 23.xml). */
const EZ = {
  amTail: Easing.bezier(0.42, 0.0, 0.356, 1.0),  // masuk tegas, ekor pengereman panjang
  amMid: Easing.bezier(0.42, 0.0, 0.439, 1.0),   // standar kamera estafet
  amSym: Easing.bezier(0.42, 0.0, 0.58, 1.0),    // S-curve seimbang
  amSmooth: Easing.bezier(0.42, 0.0, 0.498, 1.0),// settle halus
  amOut: Easing.bezier(0.42, 0.0, 0.0, 1.0),     // pop cepat, melambat panjang
  whip: Easing.bezier(0.68, 0.0, 0.28, 1.0),     // whip-pan antar scene
};

/** Satu segmen gerak aditif. */
function add(f, start, end, delta, easing = EZ.amMid) {
  if (!delta) return 0;
  if (end <= start) return f >= end ? delta : 0;
  return interpolate(f, [start, end], [0, delta], {easing, ...CLAMP});
}

/**
 * Evaluator rantai kamera estafet (ping-pong null rig).
 * P_total(t) = P0 + sum(dP_i) => V_total = sum(V_i), sehingga momentum tidak
 * pernah jatuh ke nol dan belokan membentuk busur inersia, bukan siku 90deg.
 */
function evalCamChain(f, moves, base = {}) {
  let x = base.x ?? 0;
  let y = base.y ?? 0;
  let s = base.s ?? 1;
  let r = base.r ?? 0;
  for (const m of moves) {
    const ez = m.ez ?? EZ.amMid;
    if (m.dx) x += add(f, m.s, m.e, m.dx, ez);
    if (m.dy) y += add(f, m.s, m.e, m.dy, ez);
    if (m.ds) s += add(f, m.s, m.e, m.ds, ez);
    if (m.dr) r += add(f, m.s, m.e, m.dr, ez);
  }
  return {x, y, s, r};
}

/**
 * Susun rantai kamera dari anchor frame (awal tiap scene).
 * Tiap segmen berakhir 1,3x jarak ke anchor berikutnya => gerak berikutnya
 * mulai pada 1/1,3 = 76,9% progres segmen sebelumnya (di dalam rentang 65-84%).
 */
function buildCamMoves(anchors, gapHint = 48) {
  const list = [...new Set((anchors || []).map((a) => Math.max(0, Math.round(a))))]
    .sort((a, b) => a - b);
  if (!list.length) list.push(0);
  return list.map((s, i) => {
    const gap = i < list.length - 1 ? Math.max(1, list[i + 1] - list[i]) : Math.max(24, gapHint);
    const e = s + Math.round(gap * 1.3);
    const k = i % 4;
    const dir = k % 2 === 0 ? 1 : -1;
    return {
      s,
      e,
      dx: dir * (110 + 20 * k),
      dy: dir * (-70 + 45 * k),
      ds: dir * (0.03 + 0.008 * k),
      dr: dir * 0.45,
      ez: i === 0 ? EZ.amTail : (k === 3 ? EZ.whip : EZ.amMid),
    };
  });
}

/** Besar kecepatan kamera, dipakai untuk blur proporsional (blur = V * konstanta). */
function speedAt(f, moves) {
  const a = evalCamChain(Math.max(0, f - 1), moves);
  const b = evalCamChain(f, moves);
  return Math.hypot(b.x - a.x, b.y - a.y) + Math.abs(b.s - a.s) * 120;
}

/** Hook frame lokal per scene (di JS engine frame sudah lokal di dalam Sequence). */
function useF(sceneStartFrame) {
  const {useCurrentFrame} = require('remotion');
  return useCurrentFrame() - sceneStartFrame;
}

/** Ukuran teks deterministik (fallback; Row tidak dipakai engine lirik). */
function measureTextWidth(text, _font) {
  return String(text || '').length * 36;
}

/** Baris kata kinetic dengan blur-in per kata + re-center otomatis. */
function Row({words = [], f, startFrame = 0, stagger = 7, dur = 16, y = 540,
  canvasWidth = 1080, fontSize = 72, fontWeight = 700,
  fontFamily = 'Arial, Helvetica, sans-serif', color = '#111114', gap = 20}) {
  const widths = words.map((w) => measureTextWidth(w));
  const progs = words.map((_, i) => interpolate(
    f, [startFrame + i * stagger, startFrame + i * stagger + dur], [0, 1],
    {easing: EZ.amOut, ...CLAMP}
  ));
  let totalW = 0;
  words.forEach((_, i) => {
    if (progs[i] > 0.001) totalW += widths[i] * progs[i] + (i > 0 ? gap * progs[i] : 0);
  });
  let cursorX = (canvasWidth - totalW) / 2;
  return h('div', {style: {position: 'absolute', inset: 0, pointerEvents: 'none'}},
    ...words.map((word, i) => {
      const p = progs[i];
      const x = cursorX;
      cursorX += widths[i] * p + gap * p;
      if (p <= 0.001) return null;
      const blur = (1 - p) * 14;
      const ty = (1 - p) * 18;
      const sc = 0.94 + 0.06 * p;
      return h('span', {
        key: `${word}-${i}`,
        style: {
          position: 'absolute', left: x, top: y, fontFamily, fontSize, fontWeight,
          color, whiteSpace: 'nowrap', opacity: p,
          filter: blur > 0.2 ? `blur(${blur.toFixed(1)}px)` : undefined,
          transform: `translateY(${ty.toFixed(1)}px) scale(${sc.toFixed(4)})`,
          transformOrigin: 'left center',
        },
      }, word);
    })
  );
}

/** Kartu/ikon dengan bayangan berlapis. */
function Tile({width = 220, height = 220, radius = 36, bg = '#FFFFFF', style, children}) {
  return h('div', {
    style: {
      width, height, borderRadius: radius, backgroundColor: bg,
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      boxShadow: '0 4px 12px rgba(0,0,0,0.06), 0 18px 40px rgba(0,0,0,0.12), 0 32px 64px rgba(0,0,0,0.08)',
      ...style,
    },
  }, children);
}

/**
 * Pembungkus transisi tumpang tindih.
 * PENTING: scene lama TETAP opaque (opacity = inP, BUKAN inP*(1-outP)).
 * Saat keluar cukup blur + sedikit membesar; scene baru di atas fade-in dari
 * blur. Ini mencegah latar hitam tembus (black flash) di tengah crossfade.
 */
function Trans({f, dur, overlap = 8, children}) {
  if (f < -2 || f > dur + overlap + 2) return null;
  const ov = Math.max(0, overlap);
  const inP = ov === 0 ? 1 : interpolate(f, [0, ov], [0, 1], {easing: EZ.amOut, ...CLAMP});
  const outP = ov === 0 ? 0 : interpolate(f, [dur - ov, dur], [0, 1], {easing: EZ.amMid, ...CLAMP});
  const opacity = inP;
  const blur = (1 - inP) * 10 + outP * 10;
  const scale = 1 + outP * 0.04;
  return h(AbsoluteFill, {
    style: {
      opacity,
      filter: blur > 0.2 ? `blur(${blur.toFixed(1)}px)` : undefined,
      transform: `scale(${scale.toFixed(4)})`,
    },
  }, children);
}

/** Waveform SVG sinkron dengan array RMS 30 fps dari qa_and_audio_tools.py audio. */
function LiveWaveform({f, rms = [], dark = false, bottom = 420}) {
  const safeRms = rms.length ? rms : [0.2];
  const idx = Math.max(0, Math.min(safeRms.length - 1, f));
  const amp = safeRms[idx] ?? 0.2;
  const pts = [];
  const count = 44;
  const w = 360;
  const hh = 44;
  for (let i = 0; i <= count; i++) {
    const t = i / count;
    const x = t * w;
    const env = Math.sin(t * Math.PI);
    const wave = Math.sin(i * 1.65 + f * 0.65) * 0.6 + Math.cos(i * 2.9 - f * 0.9) * 0.4;
    const y = hh / 2 + wave * env * amp * 19;
    pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
  }
  return h('div', {
    style: {
      position: 'absolute', left: 0, right: 0, bottom,
      display: 'flex', justifyContent: 'center', pointerEvents: 'none', zIndex: 50,
    },
  }, h('svg', {width: w, height: hh, viewBox: `0 0 ${w} ${hh}`},
    h('polyline', {
      points: pts.join(' '),
      fill: 'none',
      stroke: dark ? 'rgba(255,255,255,0.88)' : 'rgba(18,18,22,0.85)',
      strokeWidth: '2.4',
      strokeLinecap: 'round',
      strokeLinejoin: 'round',
    })
  ));
}

module.exports = {
  CLAMP, EZ, add, evalCamChain, buildCamMoves, speedAt, useF,
  measureTextWidth, Row, Tile, Trans, LiveWaveform,
};
