import React from 'react';
import {AbsoluteFill, Audio, continueRender, delayRender, Img, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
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

type SketchbookProps = {scenes: SceneTiming[]; words: WordTimestamp[]; captions?: boolean; renderMode?: string};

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
const springBump = (t: number) => {
  const x = clamp(t);
  const c = 1.70158;
  const c3 = c + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2);
};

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

// --- Generik: turunkan judul/tag/doodle dari teks segmen bila meta kosong ---
// Kata kunci -> doodle. Urutan penting: yang paling spesifik lebih dulu.
const DOODLE_KEYWORDS: Array<[RegExp, string]> = [
  [/\b(deadline|mepet|telat|besok|pagi|tadi|kemarin|lupa)\b/i, 'clock'],
  [/\b(notif|notifikasi|chat|pesan|masuk|bunyi|alert)\b/i, 'notify'],
  [/\b(editor|edit|potong|montase|timeline)\b/i, 'laptop'],
  [/\b(cari|aset|asset|gambar|foto|video|file|dokumen)\b/i, 'magnifier'],
  [/\b(render|loading|tunggu|nunggu|proses|lama)\b/i, 'loader'],
  [/\b(ide|cerita|ceritakan|konsep)\b/i, 'filmstrip'],
  [/\b(klien|client|atasan|bos|guru|murid)\b/i, 'client'],
  [/\b(otomatis|jadi|siap|tayang|posting|upload)\b/i, 'checklist'],
];

function sceneWordsText(sceneWords: WordTimestamp[]): string {
  return sceneWords.map((w) => w.text).join(' ');
}
function keywordsFromWords(sceneWords: WordTimestamp[]): string[] {
  const out: string[] = [];
  for (const [re, key] of DOODLE_KEYWORDS) {
    if (sceneWords.some((w) => re.test(w.text)) && !out.includes(key)) out.push(key);
  }
  return out;
}
function firstSentenceWords(sceneText: string, maxWords = 4): string {
  const first = sceneText.split(/[.!?]/)[0] ?? sceneText;
  const cleaned = first.replace(/[^A-Za-z0-9À-ÿ'’@:\- ]/g, ' ').replace(/\s+/g, ' ').trim();
  const parts = cleaned.split(' ').filter(Boolean);
  return parts.slice(0, Math.max(1, maxWords)).join(' ');
}
function tagFromTitle(title: string): string {
  const clean = title.replace(/[^A-Za-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
  const first = clean.split(' ')[0] ?? 'SKETSA';
  return (first || 'SKETSA').toUpperCase().slice(0, 10);
}
function splitLines(text: string, perLine = 2): string[] {
  const ws = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  for (let i = 0; i < ws.length; i += perLine) lines.push(ws.slice(i, i + perLine).join(' '));
  return lines.slice(0, 3);
}
function wordIndexOf(sceneWords: WordTimestamp[], re: RegExp): number {
  const i = sceneWords.findIndex((w) => re.test(w.text));
  return i < 0 ? 999 : i;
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
  // Chunk tetap: jendela tidak bergeser per kata (DESIGN.md §3.3).
  const chunkIdx = activeIdx < 0 ? 0 : Math.floor(activeIdx / maxWords);
  // Partisi kata bersih per chunk; chunk terakhir boleh lebih pendek.
  const start = chunkIdx * maxWords;
  const shown = wordsArr.slice(start, start + maxWords);
  // font fits, lantai 44px agar teks tidak menyusut jadi tak terbaca
  let fontSize = 58;
  ctx.font = '700 ' + fontSize + 'px ' + FONT_H;
  const total = shown.reduce((s, w) => s + ctx.measureText(w + ' ').width, 0);
  const maxW = PosX(W, 760);
  if (total > maxW) {
    fontSize = Math.max(44, Math.floor(fontSize * maxW / total));
    ctx.font = '700 ' + fontSize + 'px ' + FONT_H;
  }
  const padX = 42, padY = 24;
  const totalW = shown.reduce((s, w) => s + ctx.measureText(w + ' ').width, 0);
  const pillW = Math.min(PosX(W, 880), totalW + padX * 2);
  const pillH = fontSize + padY * 2;
  const cx = W / 2;
  // Referensi: pill di y≈77–82% H; bawah pill (≤~1580) di atas padding bawah 320.
  // Skala dari referensi 1920, BUKAN PosX (basis 1080) — PosX(H,...) overshoot frame.
  const cy = (1525 / 1920) * H;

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
  ctx.fillText('hal. ' + page, W - 70, (1635 / 1920) * H);
}

const Sketchbook: React.FC<SketchbookProps> = ({scenes, words, captions = true, renderMode}) => {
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
  const spokenCount = activeWordIdx + 1;
  const sceneText = sceneWordsText(sceneWords);
  const idxW = activeWordIdx;

  // --- Meta generik: dari narration.json bila ada, else turunkan dari teks ---
  const kind = (active?.kind as string | undefined)
    ?? (active?.doodles?.includes('checklist') ? 'solution'
      : active?.handle ? 'cta'
      : (idx === scenes.length - 1 && active?.handle ? 'cta' : 'explain'));
  const isCTA = kind === 'cta' || scenes.length - 1 === idx && !!active?.handle;
  const page = active?.page ?? (idx === 0 ? 1 : 2);
  const title = active?.title ?? firstSentenceWords(sceneText, 4) ?? 'Sketchbook';
  const tag = active?.tag ?? tagFromTitle(title);
  const autoMood: Mood = active?.mood
    ?? (/\b(banget|deadline|mepet|panik|stres|kaget)\b/i.test(sceneText) ? 'worried'
      : /\b(ide|bayangin|cerita)\b/i.test(sceneText) ? 'thinking'
      : /\b(otomatis|siap|jadi|tayang)\b/i.test(sceneText) ? 'surprised'
      : 'neutral');
  const doodleKeys: string[] = active?.doodles && active.doodles.length
    ? active.doodles
    : keywordsFromWords(sceneWords);
  const has = (k: string) => doodleKeys.includes(k);
  const bubbleKind = active?.bubble_kind ?? 'speech';
  const bubbleLinesAll: string[] = active?.bubble_lines && active.bubble_lines.length
    ? active.bubble_lines
    : splitLines(sceneText, 2);
  const typedText = active?.typed_text;
  const checklistItems: string[] = active?.checklist && active.checklist.length
    ? active.checklist
    : has('checklist') ? splitLines(sceneText, 3).slice(0, 3) : [];
  const handle = active?.handle;
  const ctaLines: string[] = active?.cta_lines && active.cta_lines.length
    ? active.cta_lines
    : isCTA ? splitLines(sceneText, 2).slice(0, 3) : [];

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

  if (isCTA) {
    drawWasTag(ctx, W, tag);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = INK;
    ctx.font = '700 84px ' + FONT_H;
    const lines = ctaLines.length ? ctaLines : splitLines(sceneText, 2).slice(0, 3);
    lines.forEach((ln, li) => {
      const a = easeOut((localSec - li * 0.5) / 0.8);
      if (a > 0) {
        ctx.save(); ctx.globalAlpha = a;
        ctx.fillStyle = li === lines.length - 1 && lines.length > 1 ? RED : INK;
        ctx.fillText(ln, scaleX(540), 420 + li * 140);
        ctx.restore();
      }
    });
    const handleIn = easeOut((localSec - 1.9) / 0.7);
    if (handle && handleIn > 0) {
      const label = handle;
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
    drawStick(ctx, W, 230, 1120, 1.1, autoMood === 'thinking' ? 'neutral' : autoMood);
  } else {
    drawTitle(ctx, W, title, easeOut(localSec / 0.7));
    drawWasTag(ctx, W, tag);
    drawStick(ctx, W, 324, 960, 0.72, autoMood);

    // doodle generik: muncul saat kata kunci pertama disebut
    if (has('clock')) {
      const kw = wordIndexOf(sceneWords, /\b(deadline|mepet|besok|pagi|tadi|kemarin|lupa)\b/i);
      const clockIn = clamp((idxW - (kw - 0.4)) / 1.2);
      if (clockIn > 0) {
        const pop = springBump(clockIn) * (1 + Math.sin(localSec * 6) * 0.02 * clockIn);
        ctx.save();
        ctx.translate(scaleX(280), 548); ctx.scale(pop, pop); ctx.translate(-scaleX(280), -548);
        drawClock(ctx, W, 280, 548, 1.15, -0.06 + Math.sin(localSec * 2.2) * 0.03);
        ctx.restore();
        ctx.save();
        ctx.fillStyle = '#F9DC6B'; ctx.globalAlpha = 0.9 * clockIn;
        const tx = scaleX(200); ctx.translate(tx, 400); ctx.rotate(-0.5);
        ctx.fillRect(-55, -10, 110, 22); ctx.restore();
        ctx.save();
        ctx.fillStyle = '#F9DC6B'; ctx.globalAlpha = 0.9 * clockIn;
        const tx2 = scaleX(300); ctx.translate(tx2, 400); ctx.rotate(0.5);
        ctx.fillRect(-55, -10, 110, 22); ctx.restore();
        if (clockIn > 0.5) { drawSweat(ctx, W, 160, 640, 0.9); drawSweat(ctx, W, 340, 640, 0.9); }
      }
    }
    if (has('filmstrip')) {
      const kw = wordIndexOf(sceneWords, /\b(ide|cerita|konsep)\b/i);
      const bubbleIn = clamp((idxW - (kw - 0.4)) / 1.2);
      if (bubbleIn > 0) {
        const pop = springBump(bubbleIn);
        ctx.save();
        ctx.translate(scaleX(626), 710); ctx.scale(pop, pop); ctx.translate(-scaleX(626), -710);
        drawBubble(ctx, W, 626, 710, 214, 'thought');
        ctx.fillStyle = WHITE; ctx.strokeStyle = INK; ctx.lineWidth = 6;
        ctx.beginPath(); ctx.arc(scaleX(400), 880, 20, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.arc(scaleX(430), 830, 28, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        drawFilmstrip(ctx, W, 626, 710, 1.45);
        ctx.restore();
      }
    }
    if (has('laptop')) {
      const kw = wordIndexOf(sceneWords, /\b(editor|edit|potong|timeline)\b/i);
      const laptopIn = clamp((idxW - (kw - 0.4)) / 1.2);
      if (laptopIn > 0) {
        ctx.save(); ctx.globalAlpha = 0.35 * laptopIn;
        drawLaptopSketch(ctx, W, 266, 506, 1.1);
        ctx.restore();
        drawGhostLabel(ctx, W, 266, 660, 'editor', 44);
      }
    }
    if (has('magnifier')) {
      const kw = wordIndexOf(sceneWords, /\b(cari|aset|asset)\b/i);
      const magIn = clamp((idxW - (kw - 0.4)) / 1.2);
      if (magIn > 0) {
        ctx.save(); ctx.globalAlpha = 0.35 * magIn;
        drawMagnifier(ctx, W, 600, 520, 1.6);
        ctx.restore();
        drawGhostLabel(ctx, W, 600, 690, 'cari aset', 44);
      }
    }
    if (has('loader')) {
      const kw = wordIndexOf(sceneWords, /\b(render|nunggu|tunggu|loading)\b/i);
      if (idxW >= kw - 1) drawLoaderRing(ctx, W, 497, 920, 1.15, localSec);
    }
    if (has('client')) {
      const kw = wordIndexOf(sceneWords, /\b(klien|client|atasan|bos)\b/i);
      const cardIn = clamp((idxW - (kw - 0.4)) / 1.2);
      if (cardIn > 0) {
        const typedFull = typedText ?? 'Video promo';
        const typed = typedFull.slice(0, Math.floor(clamp((idxW - kw) / 1.6) * typedFull.length));
        drawClientCard(ctx, W, 500, 1180, 1, typed, clamp(cardIn * 2, 0, 1));
        if (idxW >= kw + 1) drawNotifyIcon(ctx, W, 875, 1020, 1, true);
      }
    }
    if (has('notify')) {
      const kw = wordIndexOf(sceneWords, /\b(notif|notifikasi|chat|pesan)\b/i);
      const nIn = clamp((idxW - (kw - 0.4)) / 1.2);
      if (nIn > 0) {
        const pop = springBump(nIn);
        ctx.save();
        ctx.translate(scaleX(875), 1020); ctx.scale(pop, pop); ctx.translate(-scaleX(875), -1020);
        drawNotifyIcon(ctx, W, 875, 1020, 1, true);
        ctx.restore();
        drawGhostLabel(ctx, W, 330, 1470, 'notifikasi', 40);
      }
    }

    // bubble: bertumbuh mengikuti kata yang sudah terucap
    if (bubbleLinesAll.length) {
      const spokenBubble = sceneWords.slice(0, Math.max(0, spokenCount)).map((w) => w.text).join(' ');
      const shownLines = bubbleKind === 'thought' ? bubbleLinesAll
        : (() => {
            const firstWords = bubbleLinesAll.join(' ').split(/\s+/);
            const spokenWords = spokenBubble.split(/\s+/).filter(Boolean);
            const n = Math.min(firstWords.length, Math.max(1, spokenWords.length));
            // batasi baris yang sudah terucap: tampilkan baris utuh sampai kata terakhir baris itu lewat
            let count = 0;
            let acc = 0;
            for (const ln of bubbleLinesAll) {
              acc += ln.split(/\s+/).filter(Boolean).length;
              if (n >= acc) count += 1; else break;
            }
            return bubbleLinesAll.slice(0, Math.max(1, count));
          })();
      const startAt = Math.max(0, wordIndexOf(sceneWords, /\b(bayangin|biasanya|ceritakan|ide|kamu)\b/i) - 1);
      const bubbleIn = clamp((idxW - (startAt - 0.4)) / 1.2);
      if (bubbleIn > 0 && shownLines.length) {
        const pop = springBump(bubbleIn);
        // Speech bubble pembuka memudar saat thought bubble filmstrip ambil alih (hindari dua awan bertumpuk).
        const filmKw2 = has('filmstrip') ? wordIndexOf(sceneWords, /\b(ide|cerita|konsep)\b/i) : 999;
        const fade = bubbleKind === 'speech' && filmKw2 < 900
          ? 1 - clamp((idxW - (filmKw2 + 0.6)) / 1.2)
          : 1;
        ctx.save();
        ctx.globalAlpha = fade;
        ctx.translate(scaleX(762), 675); ctx.scale(pop, pop); ctx.translate(-scaleX(762), -675);
        drawBubble(ctx, W, 762, 675, 220, bubbleKind);
        ctx.strokeStyle = INK; ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(scaleX(560), 730);
        ctx.lineTo(scaleX(360), 920);
        ctx.stroke();
        const col = kind === 'solution' ? TEAL : INK;
        drawSpeechInside(ctx, W, 762, 672, shownLines, col, 62);
        ctx.restore();
      }
    }

    // checklist solution
    if (checklistItems.length) {
      checklistItems.forEach((it, i) => {
        const appear = clamp((idxW - (i * 3 - 0.4)) / 1.2);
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
    }

    // tanda tanya saat worried
    if (autoMood === 'worried') {
      ctx.fillStyle = INK;
      ctx.font = '700 80px ' + FONT_H;
      ctx.textAlign = 'center';
      ctx.fillText('?', scaleX(430), 880);
    }
    // teks terketik generik (typed_text dari meta)
    if (typedText && idxW >= wordIndexOf(sceneWords, /\b(klien|minta)\b/i)) {
      ctx.save();
      ctx.fillStyle = INK;
      ctx.font = '700 52px ' + FONT_H;
      ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.fillText(typedText, scaleX(108), 758);
      ctx.restore();
    }
  }

  // caption pill (white pill, active word highlighted)
  // Scene CTA: handle pill di tengah sudah jadi penutup; caption pill di bawah
  // akan menduplikat handle dan menutup kaki tokoh, jadi dilewati.
  if (captions && !isCTA) {
    const captionText = sceneWords.map((w) => w.text).join(' ');
    // activeWordIdx=-1 sebelum kata pertama: jangan sorot kata pertama terlalu dini.
    drawCaptionPill(ctx, W, H, captionText, activeWordIdx);
  }
  drawPageNum(ctx, W, H, page);

  const dataUrl = tex.toDataURL('image/png');
  return (
    <AbsoluteFill style={{backgroundColor: PAPER}}>
      {renderMode === 'sketchbook-preview' ? <Audio src={staticFile('vo.mp3')} /> : null}
      <Img src={dataUrl} style={{position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover'}} />
    </AbsoluteFill>
  );
};

export default Sketchbook;
