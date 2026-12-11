import React from 'react';
import {AbsoluteFill, Audio, continueRender, delayRender, staticFile, useCurrentFrame, useVideoConfig, interpolate} from 'remotion';
import type {SceneTiming, WordTimestamp} from './types';

const PAPER = '#FCF9F3';
const PAPER_EDGE = '#E8E0C8';
const RULE = '#D9D1BE';
const MARGIN_RED = '#F08080';
const INK = '#23223B';
const INK_SOFT = '#4A4862';
const INK_FADED = '#A5AAB5';
const HIGHLIGHT = '#FFDF2F';
const HILIGHT_SOFT = '#FFE45E';
const RED = '#E63946';
const PINK = '#F3A6B2';
const TEAL = '#3AA79C';
const WHITE = '#FFFFFF';
// Referensi: judul/bubble/caption = marker handwritten tebal; label = sans bold.
const FONT_H = '"Caveat", "Comic Sans MS", cursive';
const FONT_MARK = '"Lato", "DejaVu Sans", Arial, sans-serif';

type SketchbookProps = {scenes: SceneTiming[]; words: WordTimestamp[]};

// Font eksplisit: runner Linux tidak punya Caveat/Lato sistem, jadi dimuat
// dari public/fonts/ (pola sama seperti Cinematic3DVSCode). Tanpa ini canvas
// diam-diam fallback ke DejaVu Sans.
const SKETCH_FAMILIES = [
  {family: 'Caveat', file: 'fonts/Caveat-Bold.ttf', weight: '700', style: 'normal'},
  {family: 'Lato', file: 'fonts/Lato-Regular.ttf', weight: '400', style: 'normal'},
  {family: 'Lato', file: 'fonts/Lato-Bold.ttf', weight: '700', style: 'normal'},
  {family: 'Lato', file: 'fonts/Lato-Black.ttf', weight: '900', style: 'normal'},
  {family: 'Lato', file: 'fonts/Lato-Italic.ttf', weight: '400', style: 'italic'},
  {family: 'Lato', file: 'fonts/Lato-BoldItalic.ttf', weight: '700', style: 'italic'},
];
let sketchFontPromise: Promise<void> | null = null;
const ensureSketchFonts = (): Promise<void> => {
  if (sketchFontPromise) return sketchFontPromise;
  sketchFontPromise = (async () => {
    if (typeof document === 'undefined' || !('fonts' in document)) return;
    await Promise.all(
      SKETCH_FAMILIES.map(async ({family, file, weight, style}) => {
        try {
          const face = new FontFace(family, `url(${staticFile(file)})`, {weight, style});
          const loaded = await face.load();
          (document.fonts as unknown as {add: (f: FontFace) => void}).add(loaded);
        } catch {
          // Fallback ke font sistem runner bila file hilang.
        }
      }),
    );
    await (document.fonts as FontFaceSet).ready;
  })();
  return sketchFontPromise;
};
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const easeOut = (t: number) => 1 - Math.pow(1 - clamp(t), 3);
const easeInOut = (t: number) => t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
const springBump = (t: number, a = 0.45) => {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  const overshoot = 1.08;
  return interpolate(t, [0, 0.65, 1], [smallest(0, easeOut(t)), 1.14, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
};
function smallest(a: number, b: number) { return Math.min(a, b); }

const findSceneIndex = (items: SceneTiming[], frame: number) => {
  if (!items.length) return 0;
  for (let i = 0; i < items.length; i++) if (frame < items[i].end_frame) return i;
  return items.length - 1;
};

type DrawOpts = {sketch?: boolean; wobbleSeed?: number};

function roughLine(ctx: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number, opt: DrawOpts = {}) {
  const seed = opt.wobbleSeed ?? 1;
  const dx = x2 - x1, dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len, ny = dx / len;
  const wob = opt.sketch ? 2.2 : 1.2;
  const j = (i: number, amp: number) => Math.sin(seed * 13.7 + i * 2.13) * amp;
  const pts = 9;

  ctx.beginPath();
  for (let i = 0; i <= pts; i++) {
    const t = i / pts;
    const px = x1 + dx * t + nx * j(i, wob);
    const py = y1 + dy * t + ny * j(i, wob);
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.stroke();
}

function roughCircle(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, opt: DrawOpts = {}) {
  const seed = opt.wobbleSeed ?? 2;
  const wob = opt.sketch ? 3.5 : 1.8;
  ctx.beginPath();
  const steps = 40;
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const rr = r + Math.sin(seed * 7.1 + a * 3) * wob;
    const px = cx + Math.cos(a) * rr;
    const py = cy + Math.sin(a) * rr;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.stroke();
}

function roughRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number, opt: DrawOpts = {}) {
  ctx.beginPath();
  ctx.moveTo(x + r + Math.sin((opt.wobbleSeed ?? 3) * 5) * 2, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
  ctx.stroke();
}

function drawPaper(ctx: CanvasRenderingContext2D, W: number, H: number) {
  ctx.clearRect(0, 0, W, H);
  // Kertas full-bleed seperti referensi: garis dari tepi ke tepi, tanpa bingkai.
  ctx.fillStyle = '#F6F1E6';
  ctx.fillRect(0, 0, W, H);

  ctx.strokeStyle = '#DDD8C8';
  ctx.lineWidth = 2.5;
  for (let y = 60; y <= H - 40; y += 64) {
    ctx.beginPath();
    ctx.moveTo(10, y);
    ctx.lineTo(W - 10, y);
    ctx.stroke();
  }
  ctx.strokeStyle = '#E8A6AB';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(PosX(W, 92), 0);
  ctx.lineTo(PosX(W, 92), H);
  ctx.stroke();
}

function PosX(W: number, x: number) { return (x * W) / 1080; }

function drawWasTag(ctx: CanvasRenderingContext2D, W: number, text: string, highlight = '#FFDF2F') {
  const cx = PosX(W, 885), cy = 120, tw = 210, th = 84;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-0.06);
  ctx.fillStyle = 'rgba(0,0,0,0.08)';
  ctx.fillRect(-tw / 2 + 8, -th / 2 + 8, tw, th);
  ctx.fillStyle = highlight;
  ctx.beginPath();
  ctx.roundRect(-tw / 2, -th / 2, tw, th, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.12)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(-tw / 2, -th / 2, tw, th, 12);
  ctx.stroke();
  ctx.fillStyle = INK;
  ctx.font = '900 34px ' + FONT_MARK;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 0, 4);
  ctx.restore();
}

function drawTitle(ctx: CanvasRenderingContext2D, W: number, text: string, reveal: number, accentWord?: string) {
  // Referensi: rata kiri mulai tepat di kanan margin merah (x=11%),
  // stabilo tinggi di belakang teks, huruf marker Caveat tidak rata baseline.
  const left = PosX(W, 118), top = 190;
  const wordsArr = text.split(' ');
  const fontSize = 92;
  ctx.font = '700 ' + fontSize + 'px ' + FONT_H;
  const maxTitleWidth = PosX(W, 118 + 880);
  const initialWidth = wordsArr.reduce((s, w) => s + ctx.measureText(w + ' ').width, 0);
  const fitSize = initialWidth > maxTitleWidth
    ? Math.max(44, Math.floor(fontSize * maxTitleWidth / initialWidth))
    : fontSize;
  if (fitSize !== fontSize) ctx.font = '700 ' + fitSize + 'px ' + FONT_H;
  const totalW = wordsArr.reduce((s, w) => s + ctx.measureText(w + ' ').width, 0);
  const bandW = Math.min(maxTitleWidth, totalW + 60);
  // highlight band sized to the measured title, inside the paper safe area
  ctx.fillStyle = '#F9DC6B';
  ctx.globalAlpha = 0.9 * reveal;
  ctx.beginPath();
  ctx.roundRect(left - 18, top - 14, bandW + 36, fitSize + 30, 16);
  ctx.fill();
  ctx.globalAlpha = 1;

  // rough underline-ish bottom edge of band
  ctx.strokeStyle = INK_FADED;
  ctx.lineWidth = 3;
  if (reveal > 0.3) {
    ctx.beginPath();
    ctx.arc(left - 40, top + fitSize - 10, 46, 0.45 * Math.PI, 1.35 * Math.PI);
    ctx.stroke();
  }

  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  let x = left;
  const y = top + fitSize / 2 + 8;
  wordsArr.forEach((w, wi) => {
    const isAccent = accentWord && accentWord.toLowerCase() === w.toLowerCase();
    const shown = w.length * reveal;
    const shownText = w.slice(0, Math.floor(shown));
    if (shownText) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(((wi * 37) % 5 - 2) * 0.012);
      ctx.fillStyle = isAccent ? RED : INK;
      ctx.globalAlpha = clamp(reveal * 3, 0, 1);
      ctx.fillText(shownText, 0, 0);
      ctx.restore();
    }
    x += ctx.measureText(w + ' ').width;
  });
}

function drawBubble(ctx: CanvasRenderingContext2D, W: number, x: number, y: number, r: number, type: 'speech' | 'thought') {
  const cx = PosX(W, x), cy = y;
  const rad = r * W / 1080;
  ctx.fillStyle = WHITE;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 6;
  if (type === 'thought') {
    // cloud of small arcs
    ctx.beginPath();
    const bumps = 9;
    for (let i = 0; i < bumps; i++) {
      const a1 = (i / bumps) * Math.PI * 2;
      const a2 = ((i + 1) / bumps) * Math.PI * 2;
      const am = (a1 + a2) / 2;
      const bx = cx + Math.cos(am) * rad * 1.12;
      const by = cy + Math.sin(am) * rad * 1.12;
      if (i === 0) ctx.moveTo(cx + Math.cos(a1) * rad, cy + Math.sin(a1) * rad);
      ctx.quadraticCurveTo(bx, by, cx + Math.cos(a2) * rad, cy + Math.sin(a2) * rad);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.ellipse(cx, cy, rad * 1.25, rad * 0.72, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
}

function drawSpeechInside(ctx: CanvasRenderingContext2D, W: number, x: number, y: number, lines: string[], color = INK, size = 52) {
  const cx = PosX(W, x);
  let fontSize = size;
  ctx.font = 'italic 700 ' + fontSize + 'px ' + FONT_MARK;
  const widest = lines.reduce((m, ln) => Math.max(m, ctx.measureText(ln).width), 0);
  const maxBubbleText = PosX(W, 480);
  if (widest > maxBubbleText) {
    fontSize = Math.max(30, Math.floor(fontSize * maxBubbleText / widest));
    ctx.font = 'italic 700 ' + fontSize + 'px ' + FONT_MARK;
  }
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  lines.forEach((ln, i) => {
    ctx.fillText(ln, cx, y + (i - (lines.length - 1) / 2) * (fontSize + 18));
  });
}

type Mood = 'surprised' | 'worried' | 'neutral' | 'thinking';

function drawStick(ctx: CanvasRenderingContext2D, W: number, x: number, y: number, s: number, mood: Mood) {
  const cx = PosX(W, x), cy = y;
  const sc = s * W / 1080;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(sc, sc);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.fillStyle = INK;

  // body
  roughLine(ctx, 0, 60, 0, 240, {wobbleSeed: 11});
  // arms
  if (mood === 'thinking') {
    roughLine(ctx, 0, 95, -85, 150, {wobbleSeed: 12});
    roughLine(ctx, 0, 95, 80, 115, {wobbleSeed: 13});
  } else if (mood === 'surprised') {
    roughLine(ctx, 0, 110, -95, 55, {wobbleSeed: 12});
    roughLine(ctx, 0, 110, 95, 55, {wobbleSeed: 13});
  } else if (mood === 'worried') {
    roughLine(ctx, 0, 100, -70, 60, {wobbleSeed: 12});
    roughLine(ctx, 0, 100, 60, 190, {wobbleSeed: 13});
  } else {
    roughLine(ctx, 0, 105, -70, 160, {wobbleSeed: 12});
    roughLine(ctx, 0, 105, 70, 160, {wobbleSeed: 13});
  }
  // legs
  roughLine(ctx, 0, 240, -70, 360, {wobbleSeed: 14});
  roughLine(ctx, 0, 240, 70, 360, {wobbleSeed: 15});

  // head
  roughCircle(ctx, 0, 0, 62, {wobbleSeed: 16});

  // spiky hair / stress zigzag (worried)
  if (mood === 'worried') {
    ctx.strokeStyle = RED;
    ctx.lineWidth = 5;
    ctx.beginPath();
    const spikes: Array<[number, number]> = [[-40, -48], [-22, -72], [-6, -52], [10, -78], [26, -56], [42, -72]];
    spikes.forEach(([px, py], i) => i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py));
    ctx.stroke();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 7;
  } else if (mood === 'surprised') {
    // mahkota merah 3 segitiga persis referensi
    ctx.fillStyle = RED;
    ctx.strokeStyle = RED;
    ctx.lineWidth = 4;
    [[-34, -52, 22], [-6, -58, 26], [22, -54, 22]].forEach(([bx, by, bh]) => {
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.lineTo(bx + 11, by - bh);
      ctx.lineTo(bx + 22, by);
      ctx.closePath();
      ctx.fill();
    });
    ctx.strokeStyle = INK;
    ctx.lineWidth = 7;
    ctx.fillStyle = INK;
  } else {
    // small tuft
    ctx.beginPath();
    ctx.moveTo(-6, -58);
    ctx.lineTo(2, -78);
    ctx.lineTo(16, -60);
    ctx.stroke();
  }

  // eyes
  const eyeY = -8;
  if (mood === 'surprised') {
    ctx.beginPath(); ctx.arc(-20, eyeY, 4.5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(20, eyeY, 4.5, 0, Math.PI * 2); ctx.fill();
    // open O mouth
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(0, 30, 13, 0, Math.PI * 2); ctx.stroke();
  } else if (mood === 'worried') {
    // one brow raised, one raised
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(-30, -28); ctx.quadraticCurveTo(-18, -38, -6, -26); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(6, -22); ctx.quadraticCurveTo(18, -26, 30, -18); ctx.stroke();
    ctx.beginPath(); ctx.arc(-20, eyeY, 4.5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(20, eyeY, 4.5, 0, Math.PI * 2); ctx.fill();
    // wavy mouth: small waves
    ctx.beginPath();
    ctx.moveTo(-26, 34);
    for (let i = 0; i < 5; i++) {
      ctx.quadraticCurveTo(-26 + i * 13 + 6, 34 + (i % 2 === 0 ? -8 : 8), -26 + (i + 1) * 13, 34);
    }
    ctx.stroke();
  } else if (mood === 'thinking') {
    // closed curved eyes (referensi f_001: mata melengkung tertutup)
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(-20, eyeY - 2, 9, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
    ctx.beginPath(); ctx.arc(20, eyeY - 2, 9, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(0, 28, 11, 0, Math.PI * 2); ctx.stroke();
    // ? above
    ctx.fillStyle = INK;
    ctx.font = '700 56px ' + FONT_H;
    ctx.textAlign = 'left';
    ctx.fillText('?', 78, -44);
  } else {
    ctx.beginPath(); ctx.arc(-20, eyeY, 4.5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(20, eyeY, 4.5, 0, Math.PI * 2); ctx.fill();
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(-16, 32); ctx.lineTo(16, 32); ctx.stroke();
  }

  ctx.restore();
}

function drawFilmstrip(ctx: CanvasRenderingContext2D, W: number, x: number, y: number, s: number) {
  const cx = PosX(W, x), cy = y, sc = s * W / 1080;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(sc, sc);
  ctx.fillStyle = PINK;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(-55, -65, 110, 130, 10);
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = WHITE;
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < 2; c++) {
      const px = -36 + c * 42, py = -44 + r * 52;
      ctx.beginPath(); ctx.roundRect(px, py, 30, 36, 4); ctx.fill(); ctx.stroke();
      ctx.fillStyle = 'rgba(0,0,0,0.15)';
      ctx.beginPath(); ctx.roundRect(px + 3, py + 4, 12, 12, 3); ctx.fill();
      ctx.fillStyle = WHITE;
    }
  }
  ctx.restore();
}

function drawClock(ctx: CanvasRenderingContext2D, W: number, x: number, y: number, s: number, tilt: number) {
  const cx = PosX(W, x), cy = y, sc = s * W / 1080;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(tilt);
  ctx.scale(sc, sc);
  // body
  ctx.fillStyle = RED;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(0, 0, 78, 0, Math.PI * 2);
  ctx.fill(); ctx.stroke();
  // face
  ctx.fillStyle = '#FFFBF0';
  ctx.beginPath(); ctx.arc(0, 0, 62, 0, Math.PI * 2); ctx.fill();
  // bells
  ctx.fillStyle = RED;
  ctx.beginPath(); ctx.arc(-56, -62, 26, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.arc(56, -62, 26, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  // hands ~2 o'clock-ish
  ctx.strokeStyle = INK;
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(34, -20); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-8, -40); ctx.stroke();
  ctx.fillStyle = INK;
  ctx.beginPath(); ctx.arc(0, 0, 6, 0, Math.PI * 2); ctx.fill();
  // ticks
  ctx.lineWidth = 3;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 48, Math.sin(a) * 48);
    ctx.lineTo(Math.cos(a) * 56, Math.sin(a) * 56);
    ctx.stroke();
  }
  // feet
  ctx.strokeStyle = INK; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(-46, 66); ctx.lineTo(-62, 96); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(46, 66); ctx.lineTo(62, 96); ctx.stroke();
  ctx.restore();
}

function drawSweat(ctx: CanvasRenderingContext2D, W: number, x: number, y: number, s: number) {
  const cx = PosX(W, x), cy = y, sc = s * W / 1080;
  ctx.save(); ctx.translate(cx, cy); ctx.scale(sc, sc);
  ctx.fillStyle = '#F39C4A';
  ctx.beginPath();
  ctx.moveTo(0, -26);
  ctx.bezierCurveTo(14, -6, 16, 2, 16, 10);
  ctx.bezierCurveTo(16, 22, 8, 30, 0, 30);
  ctx.bezierCurveTo(-8, 30, -16, 22, -16, 10);
  ctx.bezierCurveTo(-16, 2, -14, -6, 0, -26);
  ctx.closePath(); ctx.fill();
  ctx.restore();
}

function drawClientCard(ctx: CanvasRenderingContext2D, W: number, x: number, y: number, s: number, typing: string, alpha = 1) {
  const cx = PosX(W, x), cy = y, sc = s * W / 1080;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-0.01);
  ctx.scale(sc, sc);
  ctx.globalAlpha = alpha;
  ctx.fillStyle = WHITE;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.roundRect(-260, -140, 520, 280, 26);
  ctx.fill(); ctx.stroke();
  // shadow line bottom
  ctx.strokeStyle = INK_FADED; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(-220, 96); ctx.lineTo(220, 96); ctx.stroke();
  ctx.strokeStyle = INK;

  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillStyle = INK;
  ctx.font = '700 56px ' + FONT_H;
  ctx.fillText('Klien', -225, -88);
  ctx.fillStyle = INK_SOFT;
  ctx.font = '700 52px ' + FONT_H;
  ctx.fillText(typing, -225, -6);
  ctx.restore();
  ctx.globalAlpha = 1;
}

function drawNotifyIcon(ctx: CanvasRenderingContext2D, W: number, x: number, y: number, s: number, showBadge: boolean) {
  const cx = PosX(W, x), cy = y, sc = s * W / 1080;
  ctx.save(); ctx.translate(cx, cy); ctx.scale(sc, sc);
  ctx.fillStyle = TEAL;
  ctx.strokeStyle = 'rgba(0,0,0,0.15)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.roundRect(-58, -58, 116, 116, 26); ctx.fill(); ctx.stroke();
  // bell-ish white shape
  ctx.fillStyle = WHITE;
  ctx.beginPath();
  ctx.moveTo(-24, 18);
  ctx.quadraticCurveTo(-24, -22, 0, -28);
  ctx.quadraticCurveTo(24, -22, 24, 18);
  ctx.lineTo(30, 28); ctx.lineTo(-30, 28); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.arc(0, 38, 6, 0, Math.PI * 2); ctx.fill();
  if (showBadge) {
    ctx.fillStyle = RED;
    ctx.beginPath(); ctx.arc(44, -42, 22, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = WHITE; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(44, -42, 22, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = WHITE;
    ctx.font = '900 28px ' + FONT_MARK;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('1', 44, -40);
  }
  ctx.restore();
}

function drawLaptopSketch(ctx: CanvasRenderingContext2D, W: number, x: number, y: number, s: number) {
  const cx = PosX(W, x), cy = y, sc = s * W / 1080;
  ctx.save(); ctx.translate(cx, cy); ctx.scale(sc, sc);
  ctx.strokeStyle = INK; ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  // screen
  roughRect(ctx, -120, -90, 240, 170, 14, {sketch: true, wobbleSeed: 21});
  ctx.fillStyle = 'rgba(0,0,0,0.06)';
  ctx.beginPath(); ctx.roundRect(-120, -90, 240, 170, 14); ctx.fill();
  // messy lines inside
  ctx.lineWidth = 4;
  for (let i = 0; i < 4; i++) {
    roughLine(ctx, -92, -50 + i * 34, 70 - (i % 2) * 26, -50 + i * 34, {sketch: true, wobbleSeed: 22 + i});
  }
  // base
  ctx.beginPath();
  ctx.moveTo(-150, 108); ctx.lineTo(150, 108); ctx.lineTo(128, 84); ctx.lineTo(-128, 84);
  ctx.closePath(); ctx.fillStyle = 'rgba(0,0,0,0.08)'; ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawMagnifier(ctx: CanvasRenderingContext2D, W: number, x: number, y: number, s: number) {
  const cx = PosX(W, x), cy = y, sc = s * W / 1080;
  ctx.save(); ctx.translate(cx, cy); ctx.scale(sc, sc);
  ctx.strokeStyle = INK; ctx.lineWidth = 7; ctx.lineCap = 'round';
  roughCircle(ctx, -16, -16, 58, {sketch: true, wobbleSeed: 31});
  roughLine(ctx, 28, 28, 86, 86, {wobbleSeed: 32});
  // highlight arc inside
  ctx.strokeStyle = INK_FADED; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(-16, -16, 40, Math.PI * 1.2, Math.PI * 1.65); ctx.stroke();
  ctx.restore();
}

function drawLoaderRing(ctx: CanvasRenderingContext2D, W: number, x: number, y: number, s: number, localSec: number) {
  const cx = PosX(W, x), cy = y, sc = s * W / 1080;
  ctx.save(); ctx.translate(cx, cy); ctx.scale(sc, sc);
  ctx.strokeStyle = INK; ctx.lineWidth = 7; ctx.lineCap = 'round';
  // arc terbuka 300 derajat seperti referensi f_030, berputar perlahan
  const rot = localSec * 0.9;
  ctx.rotate(rot);
  ctx.beginPath();
  ctx.arc(0, 0, 52, -Math.PI * 0.17, Math.PI * 2 - Math.PI * 0.17);
  ctx.stroke();
  ctx.restore();
}

function drawGhostLabel(ctx: CanvasRenderingContext2D, W: number, x: number, y: number, text: string, size: number) {
  const cx = PosX(W, x);
  ctx.save();
  ctx.globalAlpha = 0.45;
  ctx.fillStyle = '#9A9A9A';
  ctx.font = '700 ' + size + 'px ' + FONT_H;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, cx, y);
  ctx.restore();
}

function drawCaptionPill(ctx: CanvasRenderingContext2D, W: number, H: number, text: string, activeIdx: number) {
  if (!text) return;
  const wordsArr = text.split(/\s+/).filter(Boolean);
  const maxWords = 5;
  const start = Math.max(0, Math.min(activeIdx - maxWords + 1, wordsArr.length - maxWords));
  const shown = wordsArr.slice(start, start + maxWords);
  // font fits
  let fontSize = 60;
  ctx.font = '700 ' + fontSize + 'px ' + FONT_H;
  const total = shown.reduce((s, w) => s + ctx.measureText(w + ' ').width, 0);
  const maxW = W - 240;
  if (total > maxW) {
    fontSize = Math.floor(fontSize * maxW / total);
    ctx.font = '700 ' + fontSize + 'px ' + FONT_H;
  }
  const padX = 42, padY = 26;
  const pillW = Math.min(W - 140, total + padX * 2);
  const pillH = fontSize + padY * 2;
  const cx = W / 2, cy = H - 300;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = 'rgba(0,0,0,0.10)';
  ctx.beginPath(); ctx.roundRect(-pillW / 2 + 6, -pillH / 2 + 8, pillW, pillH, 999); ctx.fill();
  ctx.fillStyle = WHITE;
  ctx.beginPath(); ctx.roundRect(-pillW / 2, -pillH / 2, pillW, pillH, 999); ctx.fill();
  ctx.strokeStyle = 'rgba(35,34,59,0.18)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.roundRect(-pillW / 2, -pillH / 2, pillW, pillH, 999); ctx.stroke();

  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  const totalW2 = shown.reduce((s, w) => s + ctx.measureText(w + ' ').width, 0);
  let x = -totalW2 / 2;
  shown.forEach((w, i) => {
    const gw = start + i;
    const isActive = gw === activeIdx;
    const wW = ctx.measureText(w).width;
    if (isActive) {
      ctx.fillStyle = HIGHLIGHT;
      ctx.beginPath(); ctx.roundRect(x - 12, -fontSize / 2 - 10, wW + 24, fontSize + 20, 14); ctx.fill();
    }
    ctx.fillStyle = isActive ? INK : '#9AA0AE';
    ctx.fillText(w, x, 2);
    x += wW + ctx.measureText(' ').width;
  });
  ctx.restore();
}

function drawPageNum(ctx: CanvasRenderingContext2D, W: number, H: number, page: number) {
  ctx.fillStyle = '#8E8B7E';
  ctx.font = '700 34px ' + FONT_H;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'bottom';
  ctx.fillText('hal. ' + page, W - 70, H - 80);
}

const Sketchbook: React.FC<SketchbookProps> = ({scenes, words}) => {
  const frame = useCurrentFrame();
  const {fps, width} = useVideoConfig();
  // Tahan render sampai font Caveat/Lato selesai dimuat; tanpa ini frame
  // awal digambar dengan fallback DejaVu dan metrik teks berubah di tengah.
  const [fontHandle] = React.useState(() => delayRender('Memuat font Sketchbook'));
  React.useEffect(() => {
    let cancelled = false;
    ensureSketchFonts()
      .then(() => { if (!cancelled) continueRender(fontHandle); })
      .catch(() => { if (!cancelled) continueRender(fontHandle); });
    return () => { cancelled = true; };
  }, [fontHandle]);

  const tMs = (frame / fps) * 1000;
  const idx = findSceneIndex(scenes, frame);
  const active = scenes[idx];
  const id = active?.id ?? 'p1';
  const start = active?.start_frame ?? 0;
  const dur = Math.max(1, active?.duration_frames ?? 1);
  const localFrames = Math.max(0, frame - start);
  const localSec = localFrames / fps;
  const prog = localFrames / dur;

  const sceneWords = words.filter((w) => w.scene_id === id);
  const activeWordIdx = (() => {
    let a = -1;
    sceneWords.forEach((w, i) => { if (tMs >= w.start_ms) a = i; });
    return a;
  })();
  const spoken = sceneWords.slice(0, activeWordIdx + 1).map((w) => w.text).join(' ');
  const spokenCount = activeWordIdx + 1;

  // word-count progress fractions for overlays
  const totalWords = Math.max(1, sceneWords.length);
  const frac = spokenCount / totalWords;

  const page = id === 'p1' ? 1 : id === 'cta' ? 2 : 2;

  // canvas
  const W = 1080, H = 1920;
  const [tex] = React.useState(() => {
    const cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    return cv;
  });
  const ctx = tex.getContext('2d')!;

  // draw paper
  drawPaper(ctx, W, H);

  const scaleX = (x: number) => PosX(W, x);

  if (id === 'p1') {
    drawTitle(ctx, W, 'Ide mepet deadline', easeOut(localSec / 0.7), 'deadline');
    drawWasTag(ctx, W, 'DEADLINE');

    // beat kata p1: Bayangin(0) kamu(1) punya(2) ide(3) Waktunya(4) mepet(5)
    // banget(6) Tiba-tiba(7) ada(8) notifikasi(9) Klien(10) minta(11)
    // video(12) promo(13) besok(14) pagi(15) harus(16) tayang(17)
    const idxW = activeWordIdx;

    // tokoh kecil kiri-tengah, mood per beat kata
    const p1Mood: Mood = idxW <= 3 ? 'thinking' : idxW <= 6 ? 'worried' : idxW <= 9 ? 'surprised' : 'thinking';
    drawStick(ctx, W, 324, 960, 0.72, p1Mood);

    // jam alarm muncul pada kata "banget" (idx 6), menempel di kiri atas
    const clockIn = clamp((idxW - 5.6) / 1.2);
    if (clockIn > 0) {
      const pop = springBump(clockIn) * (1 + Math.sin(localSec * 6) * 0.02 * clockIn);
      ctx.save();
      ctx.translate(scaleX(280), 548);
      ctx.scale(pop, pop);
      ctx.translate(-scaleX(280), -548);
      drawClock(ctx, W, 280, 548, 1.15, -0.06 + Math.sin(localSec * 2.2) * 0.03);
      ctx.restore();
      // dua coretan stabilo miring di atas jam (referensi f_008)
      ctx.save();
      ctx.fillStyle = '#F9DC6B';
      ctx.globalAlpha = 0.9 * clockIn;
      const tx = scaleX(200), ty = 400;
      ctx.translate(tx, ty); ctx.rotate(-0.5);
      ctx.fillRect(-55, -10, 110, 22);
      ctx.restore();
      ctx.save();
      ctx.fillStyle = '#F9DC6B';
      ctx.globalAlpha = 0.9 * clockIn;
      const tx2 = scaleX(300), ty2 = 400;
      ctx.translate(tx2, ty2); ctx.rotate(0.5);
      ctx.fillRect(-55, -10, 110, 22);
      ctx.restore();
      // sweat drops fade in
      if (clockIn > 0.5) {
        drawSweat(ctx, W, 160, 640, 0.9);
        drawSweat(ctx, W, 340, 640, 0.9);
      }
    }

    // tanda tanya di samping kepala saat worried (idx 4-6)
    if (p1Mood === 'worried') {
      ctx.fillStyle = INK;
      ctx.font = '700 80px ' + FONT_H;
      ctx.textAlign = 'center';
      ctx.fillText('?', scaleX(430), 880);
    }

    // teks "waktunya mepet" terketik di bawah jam (kata idx 4-5)
    if (idxW >= 4) {
      const full = 'waktunya mepet';
      const typed = idxW >= 5 ? full : 'waktunya ';
      ctx.save();
      ctx.fillStyle = INK;
      ctx.font = '700 52px ' + FONT_H;
      ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.fillText(typed, scaleX(108), 758);
      ctx.restore();
    }

    // thought bubble + filmstrip pada kata "ide" (idx 3)
    const bubbleIn = clamp((idxW - 2.6) / 1.2);
    if (bubbleIn > 0) {
      const pop = springBump(bubbleIn);
      ctx.save();
      ctx.translate(scaleX(626), 710);
      ctx.scale(pop, pop);
      ctx.translate(-scaleX(626), -710);
      drawBubble(ctx, W, 626, 710, 214, 'thought');
      // small trail circles to head
      ctx.fillStyle = WHITE; ctx.strokeStyle = INK; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.arc(scaleX(400), 880, 20, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(scaleX(430), 830, 28, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      drawFilmstrip(ctx, W, 626, 710, 1.45);
      ctx.restore();
    }

    // kartu klien + notifikasi pada kata "Klien" (idx 10) s.d. akhir p1
    const cardIn = clamp((idxW - 9.6) / 1.2);
    if (cardIn > 0) {
      const typedFull = 'Video promo';
      const typed = typedFull.slice(0, Math.floor(clamp((idxW - 11.4) / 1.6) * typedFull.length));
      drawClientCard(ctx, W, 500, 1180, 1, typed, clamp(cardIn * 2, 0, 1));
      if (idxW >= 11) drawNotifyIcon(ctx, W, 875, 1020, 1, true);
      drawGhostLabel(ctx, W, 330, 1470, 'notifikasi', 40);
    }
  } else if (id === 'p2' || id === 'p3') {
    drawTitle(ctx, W, 'Cara lama bikin video', easeOut(localSec / 0.7));
    drawWasTag(ctx, W, 'VIDEO');
    const idxW = activeWordIdx;

    // beat kata p2: Cara(0) lama(1) bikin(2) video(3) Biasanya(4) kamu(5)
    // harus(6) buka(7) editor(8) cari(9) aset(10) satu(11) lalu(12)
    // nunggu(13) render(14)
    // doodle laptop "editor" samar muncul pada kata "editor" (idx 8)
    const laptopIn = clamp((idxW - 7.6) / 1.2);
    if (laptopIn > 0) {
      ctx.save(); ctx.globalAlpha = 0.35 * laptopIn;
      drawLaptopSketch(ctx, W, 266, 506, 1.1);
      ctx.restore();
      drawGhostLabel(ctx, W, 266, 660, 'editor', 44);
    }
    // kaca pembesar "cari aset" samar pada kata "cari" (idx 9)
    const magIn = clamp((idxW - 8.6) / 1.2);
    if (magIn > 0) {
      ctx.save(); ctx.globalAlpha = 0.35 * magIn;
      drawMagnifier(ctx, W, 600, 520, 1.6);
      ctx.restore();
      drawGhostLabel(ctx, W, 600, 690, 'cari aset', 44);
    }

    // bubble ucapan "Biasanya kamu harus" pada kata idx 4-6
    const bubbleIn = clamp((idxW - 3.6) / 1.2);
    if (bubbleIn > 0) {
      const pop = springBump(bubbleIn);
      const lines: string[] = idxW >= 6 ? ['Biasanya', 'kamu harus'] : idxW >= 4 ? ['Biasanya'] : [];
      ctx.save();
      ctx.translate(scaleX(762), 675);
      ctx.scale(pop, pop);
      ctx.translate(-scaleX(762), -675);
      drawBubble(ctx, W, 762, 675, 220, 'speech');
      // pointer line to character
      ctx.strokeStyle = INK; ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(scaleX(560), 730);
      ctx.lineTo(scaleX(360), 920);
      ctx.stroke();
      if (lines.length) drawSpeechInside(ctx, W, 762, 672, lines, INK, 66);
      ctx.restore();
    }

    // tokoh netral/bosan menunggu; loading arc pada kata "nunggu render" (idx 13-14)
    drawStick(ctx, W, 324, 960, 0.72, 'neutral');
    if (idxW >= 13) {
      drawLoaderRing(ctx, W, 497, 920, 1.15, localSec);
    }
  } else if (id === 'p4') {
    drawTitle(ctx, W, 'Ngatmay AI: video jadi', easeOut(localSec / 0.7));
    drawWasTag(ctx, W, 'NGATMAY');
    const idxW = activeWordIdx;

    drawStick(ctx, W, 324, 960, 0.72, 'surprised');
    // speech bubble with solution, per beat kata p4:
    // Ngatmay(0) AI(1) ceritakan(2) ide(3) otomatis(4) jadi(5) video(6) 9:16(7) siap(8) pakai(9)
    const bubbleIn = clamp((idxW - 1.6) / 1.2);
    if (bubbleIn > 0) {
      const pop = springBump(bubbleIn);
      const lines: string[] = idxW >= 4 ? ['otomatis jadi', 'video 9:16'] : idxW >= 2 ? ['ceritakan ide,'] : [];
      ctx.save();
      ctx.translate(scaleX(762), 675);
      ctx.scale(pop, pop);
      ctx.translate(-scaleX(762), -675);
      drawBubble(ctx, W, 762, 675, 220, 'speech');
      ctx.strokeStyle = INK; ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(scaleX(560), 730);
      ctx.lineTo(scaleX(360), 920);
      ctx.stroke();
      if (lines.length) drawSpeechInside(ctx, W, 762, 672, lines, TEAL, 60);
      ctx.restore();
    }
    // checklist ticks, per kata mulai idx 2/5/8
    const items = ['ceritakan ide', 'otomatis jadi video', 'siap pakai'];
    const starts = [2, 5, 8];
    items.forEach((it, i) => {
      const appear = clamp((idxW - (starts[i] - 0.4)) / 1.2);
      if (appear <= 0) return;
      const y = 1250 + i * 92;
      ctx.save(); ctx.globalAlpha = appear;
      ctx.strokeStyle = INK; ctx.lineWidth = 6; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(scaleX(180), y);
      ctx.lineTo(scaleX(212), y + 28);
      ctx.lineTo(scaleX(268), y - 26);
      ctx.stroke();
      ctx.fillStyle = INK; ctx.font = '700 56px ' + FONT_H;
      ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.fillText(it, scaleX(300), y + 4);
      ctx.restore();
    });
  } else if (id === 'cta') {
    drawWasTag(ctx, W, 'CTA');
    // centered title lines
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = INK;
    ctx.font = '700 84px ' + FONT_H;
    const l1 = easeOut(localSec / 0.8);
    if (l1 > 0) {
      ctx.save(); ctx.globalAlpha = l1;
      ctx.fillText('Gak perlu repot', scaleX(540), 420);
      ctx.restore();
    }
    const l2 = easeOut((localSec - 0.5) / 0.8);
    if (l2 > 0) {
      ctx.save(); ctx.globalAlpha = l2;
      ctx.fillStyle = INK;
      ctx.fillText('edit manual.', scaleX(540), 540);
      ctx.restore();
    }
    const l3 = easeOut((localSec - 1.2) / 0.8);
    if (l3 > 0) {
      ctx.save(); ctx.globalAlpha = l3;
      ctx.fillStyle = RED;
      ctx.fillText('Coba sekarang.', scaleX(540), 700);
      ctx.restore();
    }
    // handle pill (drawn in-canvas, grouped under CTA text)
    const handleIn = easeOut((localSec - 1.9) / 0.7);
    if (handleIn > 0) {
      const label = '@mhfajri_silmi';
      ctx.font = '700 62px ' + FONT_H;
      const tw = ctx.measureText(label).width + 90;
      const cx = scaleX(540), cy = 860;
      ctx.save();
      ctx.globalAlpha = handleIn;
      ctx.fillStyle = 'rgba(0,0,0,0.12)';
      ctx.beginPath(); ctx.roundRect(cx - tw / 2 + 6, cy - 52 + 8, tw, 104, 52); ctx.fill();
      ctx.fillStyle = HIGHLIGHT;
      ctx.beginPath(); ctx.roundRect(cx - tw / 2, cy - 52, tw, 104, 52); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.15)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.roundRect(cx - tw / 2, cy - 52, tw, 104, 52); ctx.stroke();
      ctx.fillStyle = INK;
      ctx.textAlign = 'center';
      ctx.fillText(label, cx, cy + 4);
      ctx.restore();
    }

    drawStick(ctx, W, 230, 1120, 1.1, 'neutral');
  }

  // caption pill (white pill, active word highlighted)
  const captionText = sceneWords.map((w) => w.text).join(' ');
  drawCaptionPill(ctx, W, H, captionText, Math.max(0, activeWordIdx));
  drawPageNum(ctx, W, H, page);

  const dataUrl = tex.toDataURL('image/png');
  return (
    <AbsoluteFill style={{backgroundColor: PAPER}}>
      <Audio src={staticFile('vo.mp3')} />
      <img src={dataUrl} style={{position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover'}} alt="" />
    </AbsoluteFill>
  );
};

export default Sketchbook;
