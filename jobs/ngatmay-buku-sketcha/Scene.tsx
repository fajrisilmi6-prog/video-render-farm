import * as THREE from 'three';
import {useThree} from '@react-three/fiber';
import React, {useLayoutEffect, useMemo, useRef} from 'react';
import {useCurrentFrame, useVideoConfig} from 'remotion';
import type {SceneTiming} from './types';
import {EZ, evalCamChain, type CamMove} from './lib/mograph_kit';

type SceneProps = {sceneTimings: SceneTiming[]};
type V3 = [number, number, number];

const FONT = '"DejaVu Sans", Arial, sans-serif';
const HAND_FONT = '"Comic Sans MS", "Chalkboard SE", "DejaVu Sans", cursive';
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

const C = {
  paper: '#F7F5F1',
  line: '#D4D0C8',
  margin: '#E86C6C',
  ink: '#1A1A2E',
  highlight: '#FFE84A',
  accent: '#E86C6C',
  sticky: '#FFF4A3',
  red: '#E03E3E',
  blue: '#3B82F6',
  green: '#22C55E',
};

const findIndex = (timings: SceneTiming[], frame: number) => {
  for (let i = 0; i < timings.length; i += 1) {
    if (frame < timings[i].end_frame) return i;
  }
  return Math.max(0, timings.length - 1);
};

const makeTex = (
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D) => void
): THREE.CanvasTexture => {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const ctx = cv.getContext('2d');
  if (ctx) draw(ctx);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
};

const paperTex = (page: number): THREE.CanvasTexture =>
  makeTex(1080, 1920, (ctx) => {
    ctx.fillStyle = C.paper;
    ctx.fillRect(0, 0, 1080, 1920);

    // horizontal ruled lines
    ctx.strokeStyle = C.line;
    ctx.lineWidth = 2;
    for (let y = 140; y <= 1780; y += 70) {
      ctx.beginPath();
      ctx.moveTo(140, y);
      ctx.lineTo(940, y);
      ctx.stroke();
    }
    // vertical red margin line
    ctx.strokeStyle = C.margin;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(140, 0);
    ctx.lineTo(140, 1920);
    ctx.stroke();

    // page indicator
    ctx.fillStyle = '#A09C94';
    ctx.font = '500 36px ' + FONT;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'bottom';
    ctx.fillText(`hal. ${page}`, 1000, 1860);
  });

const tagTex = (text: string): THREE.CanvasTexture =>
  makeTex(600, 120, (ctx) => {
    const padX = 24, padY = 12;
    ctx.font = '700 52px ' + HAND_FONT;
    const w = ctx.measureText(text).width + padX * 2;
    const h = 96;
    const x = (600 - w) / 2;
    // yellow highlighter streak
    ctx.fillStyle = C.highlight;
    ctx.beginPath();
    ctx.roundRect(x, 8, w, h, 16);
    ctx.fill();
    ctx.fillStyle = C.ink;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 300, 56);
  });

const titleTex = (text: string, accentWord?: string): THREE.CanvasTexture =>
  makeTex(1080, 280, (ctx) => {
    ctx.fillStyle = C.highlight;
    const yBase = 100;
    // highlight streak behind title
    ctx.beginPath();
    ctx.roundRect(120, yBase, 840, 140, 20);
    ctx.fill();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (accentWord && text.includes(accentWord)) {
      const parts = text.split(accentWord);
      ctx.font = '800 84px ' + HAND_FONT;
      const prefixW = ctx.measureText(parts[0]).width;
      const accentW = ctx.measureText(accentWord).width;
      const suffixW = ctx.measureText(parts[1]).width;
      const totalW = prefixW + accentW + suffixW;
      let x = (1080 - totalW) / 2;
      ctx.fillStyle = C.ink;
      ctx.fillText(parts[0], x + prefixW / 2, yBase + 70);
      x += prefixW;
      ctx.fillStyle = C.accent;
      ctx.fillText(accentWord, x + accentW / 2, yBase + 70);
      x += accentW;
      ctx.fillStyle = C.ink;
      ctx.fillText(parts[1], x + suffixW / 2, yBase + 70);
    } else {
      ctx.fillStyle = C.ink;
      ctx.font = '800 84px ' + HAND_FONT;
      ctx.fillText(text, 540, yBase + 70);
    }
  });

const bubbleTex = (lines: string[], type: 'speech' | 'thought'): THREE.CanvasTexture =>
  makeTex(720, 320, (ctx) => {
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 6;
    if (type === 'speech') {
      ctx.beginPath();
      ctx.roundRect(20, 20, 680, 280, 40);
      ctx.fill();
      ctx.stroke();
      // tail
      ctx.beginPath();
      ctx.moveTo(120, 320);
      ctx.lineTo(80, 380);
      ctx.lineTo(160, 320);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(360, 160, 300, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // thought bubbles trail
      ctx.beginPath();
      ctx.arc(600, 290, 40, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(560, 320, 28, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.fillStyle = C.ink;
    ctx.font = '700 56px ' + HAND_FONT;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    lines.forEach((line, i) => {
      ctx.fillText(line, 360, 80 + i * 80);
    });
  });

const stickFigure = (
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  mood: 'neutral' | 'worried' | 'thinking' | 'surprised' | 'stressed'
) => {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // body
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, 100);
  ctx.stroke();
  // arms
  ctx.beginPath();
  ctx.moveTo(-50, 30);
  ctx.lineTo(0, 30);
  ctx.lineTo(50, 30);
  ctx.stroke();
  // legs
  ctx.beginPath();
  ctx.moveTo(-30, 100);
  ctx.lineTo(0, 100);
  ctx.lineTo(30, 100);
  ctx.stroke();

  // head
  ctx.beginPath();
  ctx.arc(0, -50, 45, 0, Math.PI * 2);
  ctx.stroke();

  // hair/spiky stress
  if (mood === 'stressed' || mood === 'worried') {
    ctx.fillStyle = C.red;
    for (let i = 0; i < 5; i += 1) {
      const angle = -Math.PI / 2 + (i / 4) * Math.PI;
      ctx.beginPath();
      ctx.moveTo(Math.cos(angle) * 45, Math.sin(angle) * 45 - 50);
      ctx.lineTo(Math.cos(angle) * 80, Math.sin(angle) * 80 - 50);
      ctx.lineTo(Math.cos(angle + 0.3) * 45, Math.sin(angle + 0.3) * 45 - 50);
      ctx.fill();
    }
  } else if (mood === 'thinking') {
    // question mark beside head
    ctx.fillStyle = C.ink;
    ctx.font = 'bold 60px ' + HAND_FONT;
    ctx.fillText('?', 55, -30);
  }

  // face
  if (mood === 'surprised') {
    // O mouth
    ctx.beginPath();
    ctx.arc(0, -30, 12, 0, Math.PI * 2);
    ctx.stroke();
    // wide eyes
    ctx.beginPath();
    ctx.arc(-12, -55, 8, 0, Math.PI * 2);
    ctx.arc(12, -55, 8, 0, Math.PI * 2);
    ctx.stroke();
  } else if (mood === 'worried' || mood === 'stressed') {
    // wavy mouth
    ctx.beginPath();
    ctx.moveTo(-15, -25);
    ctx.quadraticCurveTo(0, -15, 15, -25);
    ctx.quadraticCurveTo(0, -35, -15, -25);
    ctx.stroke();
    // raised brow
    ctx.beginPath();
    ctx.moveTo(-20, -65);
    ctx.quadraticCurveTo(-12, -75, -4, -65);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(4, -60);
    ctx.quadraticCurveTo(12, -55, 20, -60);
    ctx.stroke();
  } else {
    // neutral line mouth
    ctx.beginPath();
    ctx.moveTo(-10, -30);
    ctx.lineTo(10, -30);
    ctx.stroke();
    // dot eyes
    ctx.beginPath();
    ctx.arc(-12, -55, 4, 0, Math.PI * 2);
    ctx.arc(12, -55, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
};

const laptopTex = (): THREE.CanvasTexture =>
  makeTex(200, 160, (ctx) => {
    ctx.fillStyle = '#2A2A3A';
    ctx.beginPath();
    ctx.roundRect(20, 20, 160, 100, 12);
    ctx.fill();
    ctx.strokeStyle = '#444';
    ctx.lineWidth = 3;
    ctx.stroke();
    // screen
    ctx.fillStyle = '#1A1A2E';
    ctx.beginPath();
    ctx.roundRect(30, 30, 140, 80, 8);
    ctx.fill();
    // sketchy lines inside
    ctx.strokeStyle = '#666';
    ctx.lineWidth = 2;
    for (let i = 0; i < 4; i += 1) {
      ctx.beginPath();
      ctx.moveTo(40, 50 + i * 18);
      ctx.lineTo(170, 50 + i * 18);
      ctx.stroke();
    }
  });

const magnifierTex = (): THREE.CanvasTexture =>
  makeTex(160, 160, (ctx) => {
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(60, 60, 45, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(95, 95);
    ctx.lineTo(140, 140);
    ctx.stroke();
  });

const loadingRingTex = (progress: number): THREE.CanvasTexture =>
  makeTex(160, 160, (ctx) => {
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(80, 80, 60, -Math.PI / 2, -Math.PI / 2 + progress * Math.PI * 2);
    ctx.stroke();
  });

const captionPillTex = (words: {text: string; active: boolean}[]): THREE.CanvasTexture =>
  makeTex(900, 160, (ctx) => {
    ctx.fillStyle = 'rgba(26,26,46,0.85)';
    ctx.beginPath();
    ctx.roundRect(20, 20, 860, 120, 60);
    ctx.fill();
    ctx.strokeStyle = C.highlight;
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.font = '800 52px ' + FONT;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const totalW = words.reduce((sum, w) => sum + ctx.measureText(w.text + ' ').width, 0);
    let x = 450 - totalW / 2;
    words.forEach((w) => {
      if (w.active) {
        const wW = ctx.measureText(w.text).width;
        ctx.fillStyle = C.highlight;
        ctx.beginPath();
        ctx.roundRect(x - 10, 50, wW + 20, 80, 20);
        ctx.fill();
        ctx.fillStyle = C.ink;
      } else {
        ctx.fillStyle = '#8A8A9A';
      }
      ctx.fillText(w.text, x + ctx.measureText(w.text).width / 2, 90);
      x += ctx.measureText(w.text + ' ').width;
    });
  });

const NotebookScene: React.FC<SceneProps> = ({sceneTimings}) => {
  const frame = useCurrentFrame();
  const {fps, width, height} = useVideoConfig();
  const tMs = (frame / fps) * 1000;

  const index = findIndex(sceneTimings, frame);
  const active = sceneTimings[index];
  const sceneId = active?.id ?? 'p1';
  const start = active?.start_frame ?? 0;
  const local = Math.max(0, frame - start);
  const phase = local / Math.max(1, fps);

  // We render pure 2D by drawing to a full-screen quad attached to camera
  const {camera} = useThree();
  const groupRef = useRef<THREE.Group | null>(null);

  const tex = useMemo(() => {
    const cv = document.createElement('canvas');
    cv.width = 1080;
    cv.height = 1920;
    const ctx = cv.getContext('2d')!;
    ctx.fillStyle = C.paper;
    ctx.fillRect(0, 0, 1080, 1920);

    // ruled lines + margin
    ctx.strokeStyle = C.line;
    ctx.lineWidth = 2;
    for (let y = 140; y <= 1780; y += 70) {
      ctx.beginPath();
      ctx.moveTo(140, y);
      ctx.lineTo(940, y);
      ctx.stroke();
    }
    ctx.strokeStyle = C.margin;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(140, 0);
    ctx.lineTo(140, 1920);
    ctx.stroke();

    // --- SCENE SPECIFIC CONTENT ---
    if (sceneId === 'p1') {
      // "Ide mepet deadline. Tiba-tiba ada notifikasi."
      // DEADLINE tag top right
      ctx.fillStyle = C.highlight;
      ctx.beginPath();
      ctx.roundRect(800, 40, 220, 70, 16);
      ctx.fill();
      ctx.fillStyle = C.ink;
      ctx.font = '700 40px ' + HAND_FONT;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('DEADLINE', 910, 75);

      // Title
      ctx.fillStyle = C.highlight;
      ctx.beginPath();
      ctx.roundRect(160, 140, 760, 120, 20);
      ctx.fill();
      ctx.fillStyle = C.ink;
      ctx.font = '800 76px ' + HAND_FONT;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('Ide mepet', 450, 200);
      ctx.fillStyle = C.accent;
      ctx.fillText('deadline', 800, 200);

      // Stick figure left
      stickFigure(ctx, 200, 550, 1.4, 'stressed');

      // Thought bubble right
      const bubbleX = 520, bubbleY = 300;
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = C.ink;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(bubbleX, bubbleY, 180, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // trail bubbles
      ctx.beginPath();
      ctx.arc(bubbleX + 220, bubbleY + 120, 30, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(bubbleX + 260, bubbleY + 160, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // icon inside - filmstrip grid
      ctx.fillStyle = '#F8C8D8';
      for (let r = 0; r < 2; r += 1) {
        for (let c = 0; c < 3; c += 1) {
          ctx.fillRect(bubbleX - 100 + c * 70, bubbleY - 50 + r * 70, 50, 50);
        }
      }
      // "waktunya mepet" text under bubble
      ctx.fillStyle = C.ink;
      ctx.font = '600 48px ' + HAND_FONT;
      ctx.textAlign = 'center';
      ctx.fillText('waktunya mep', 200, 750);
      ctx.fillStyle = C.highlight;
      ctx.fillRect(200 - 60, 720, 120, 48);
      ctx.fillStyle = C.ink;
      ctx.fillText('et', 200, 750);

    } else if (sceneId === 'p2') {
      // "Klien minta video promo besok pagi harus tayang."
      // VIDEO tag top right
      ctx.fillStyle = C.highlight;
      ctx.beginPath();
      ctx.roundRect(800, 40, 160, 70, 16);
      ctx.fill();
      ctx.fillStyle = C.ink;
      ctx.font = '700 40px ' + HAND_FONT;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('VIDEO', 880, 75);

      // Title
      ctx.fillStyle = C.highlight;
      ctx.beginPath();
      ctx.roundRect(160, 140, 760, 120, 20);
      ctx.fill();
      ctx.fillStyle = C.ink;
      ctx.font = '800 76px ' + HAND_FONT;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('Cara lama bikin', 540, 200);
      ctx.fillStyle = C.accent;
      ctx.fillText('video', 540, 280);

      // Left: faded editor + cari aset
      ctx.globalAlpha = 0.35;
      ctx.drawImage(laptopTex().image as any, 160, 300);
      ctx.fillStyle = C.ink;
      ctx.font = '500 36px ' + HAND_FONT;
      ctx.textAlign = 'center';
      ctx.fillText('editor', 240, 480);
      ctx.drawImage(magnifierTex().image as any, 600, 300);
      ctx.fillText('cari aset', 680, 480);
      ctx.globalAlpha = 1;

      // Center stick figure with loading ring
      stickFigure(ctx, 200, 700, 1.4, 'thinking');
      ctx.drawImage(loadingRingTex(phase % 1).image as any, 400, 620);

      // Speech bubble
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = C.ink;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.roundRect(320, 400, 500, 180, 40);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(360, 580);
      ctx.lineTo(300, 640);
      ctx.lineTo(420, 580);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = C.ink;
      ctx.font = '700 52px ' + HAND_FONT;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('Biasanya kamu', 570, 470);
      ctx.fillText('harus', 570, 530);

    } else if (sceneId === 'p3') {
      // "Cara lama bikin video: buka editor cari aset, satu lalu nunggu render."
      ctx.fillStyle = C.highlight;
      ctx.beginPath();
      ctx.roundRect(800, 40, 160, 70, 16);
      ctx.fill();
      ctx.fillStyle = C.ink;
      ctx.font = '700 40px ' + HAND_FONT;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('VIDEO', 880, 75);

      // Title
      ctx.fillStyle = C.highlight;
      ctx.beginPath();
      ctx.roundRect(160, 140, 760, 120, 20);
      ctx.fill();
      ctx.fillStyle = C.ink;
      ctx.font = '800 76px ' + HAND_FONT;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('Cara lama bikin', 540, 200);
      ctx.fillStyle = C.accent;
      ctx.fillText('video', 540, 280);

      // Faded previous elements
      ctx.globalAlpha = 0.3;
      ctx.drawImage(laptopTex().image as any, 160, 300);
      ctx.fillStyle = C.ink;
      ctx.font = '500 36px ' + HAND_FONT;
      ctx.textAlign = 'center';
      ctx.fillText('editor', 240, 480);
      ctx.drawImage(magnifierTex().image as any, 600, 300);
      ctx.fillText('cari aset', 680, 480);
      ctx.globalAlpha = 1;

      // Stick figure neutral with loading
      stickFigure(ctx, 200, 700, 1.4, 'neutral');
      ctx.drawImage(loadingRingTex((phase + 0.3) % 1).image as any, 400, 620);

    } else if (sceneId === 'p4') {
      // "Ngatmay AI: ceritakan ide, otomatis jadi video 9:16 siap pakai."
      ctx.fillStyle = C.highlight;
      ctx.beginPath();
      ctx.roundRect(800, 40, 160, 70, 16);
      ctx.fill();
      ctx.fillStyle = C.ink;
      ctx.font = '700 40px ' + HAND_FONT;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('NGATMAY', 880, 75);

      // Title
      ctx.fillStyle = C.highlight;
      ctx.beginPath();
      ctx.roundRect(160, 140, 760, 120, 20);
      ctx.fill();
      ctx.fillStyle = C.ink;
      ctx.font = '800 68px ' + HAND_FONT;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('Ngatmay AI:', 350, 200);
      ctx.fillStyle = C.green;
      ctx.fillText('ceritakan ide', 800, 200);

      // Stick figure happy
      stickFigure(ctx, 200, 650, 1.4, 'surprised');

      // Speech bubble with checkmarks
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = C.green;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.roundRect(320, 350, 500, 220, 40);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(360, 570);
      ctx.lineTo(300, 630);
      ctx.lineTo(420, 570);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = C.ink;
      ctx.font = '700 48px ' + HAND_FONT;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('otomatis jadi', 570, 420);
      ctx.fillStyle = C.green;
      ctx.fillText('video 9:16', 570, 480);
      ctx.fillStyle = C.ink;
      ctx.fillText('siap pakai', 570, 540);

    } else if (sceneId === 'cta') {
      // "Gak perlu repot edit manual. Coba sekarang follow mh fajri silmi."
      ctx.fillStyle = C.highlight;
      ctx.beginPath();
      ctx.roundRect(800, 40, 160, 70, 16);
      ctx.fill();
      ctx.fillStyle = C.ink;
      ctx.font = '700 40px ' + HAND_FONT;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('CTA', 880, 75);

      ctx.fillStyle = C.ink;
      ctx.font = '700 56px ' + HAND_FONT;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('Gak perlu repot', 540, 400);
      ctx.fillText('edit manual', 540, 470);
      ctx.fillStyle = C.blue;
      ctx.fillText('Coba sekarang', 540, 580);
      ctx.fillStyle = C.ink;
      ctx.fillText('Follow @mhfajri_silmi', 540, 680);

      stickFigure(ctx, 200, 900, 1.4, 'neutral');
    }

    // page indicator
    const pageNum = sceneId === 'p1' ? 1 : sceneId === 'cta' ? 3 : 2;
    ctx.fillStyle = '#A09C94';
    ctx.font = '500 36px ' + FONT;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'bottom';
    ctx.fillText(`hal. ${pageNum}`, 1000, 1860);

    return new THREE.CanvasTexture(cv);
  }, [sceneId, phase]);

  useLayoutEffect(() => {
    const g = groupRef.current;
    if (!g) return;
    camera.add(g);
    g.position.set(0, 0, -10);
    g.rotation.set(0, 0, 0);
    return () => {
      camera.remove(g);
    };
  }, [camera]);

  return (
    <group ref={groupRef}>
      <mesh>
        <planeGeometry args={[5.625, 10]} />
        <meshBasicMaterial map={tex} toneMapped={false} />
      </mesh>
    </group>
  );
};

const Scene: React.FC<SceneProps> = ({sceneTimings}) => {
  const frame = useCurrentFrame();
  const index = findIndex(sceneTimings, frame);
  const active = sceneTimings[index];

  return (
    <>
      <color attach="background" args={[C.paper]} />
      <NotebookScene sceneTimings={sceneTimings} />
    </>
  );
};

export default Scene;
