import React, {useLayoutEffect, useMemo, useRef} from 'react';
import {useThree} from '@react-three/fiber';
import type {PerspectiveCamera} from 'three';
import * as THREE from 'three';
import {spring, useCurrentFrame, useVideoConfig} from 'remotion';
import type {SceneTiming, WordTimestamp} from './types';
import wordTimestampsJson from '../public/word_timestamps.json';

// NOTE: Runner akan copy file ini ke
// skills/remotion-three-engine/src/ActiveScene.tsx

type Props = {
  sceneTimings: SceneTiming[];
};

const DEG = Math.PI / 180;

// VSCode editor-like: 8 baris lirik + CTA (diabaikan untuk editor)
const LINE_IDS = ['l0', 'l1', 'l2', 'l3', 'l4', 'l5', 'l6', 'l7'] as const;
const UNDERLINE_WORDS = ['RINDU', 'RASANE'] as const;

const FONT_MONO = '"DejaVu Sans Mono", "DejaVu Sans", monospace';

// Code-as-lyrics: tiap lirik tampil sebagai argumen typeString('...').
const CODE_PREFIX = "typeString('";
const CODE_SUFFIX = "');";

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

const findSceneIndex = (timings: SceneTiming[], frame: number) => {
  if (timings.length === 0) return 0;
  for (let i = 0; i < timings.length; i += 1) {
    if (frame < timings[i].end_frame) return i;
  }
  return timings.length - 1;
};

const safeUpper = (s: string) => (s ?? '').toUpperCase();

const isPunctToken = (token: string) => {
  const t = token.trim();
  if (!t) return false;
  return /^[\.,!?:;\)\]]/.test(t);
};

const joinTokens = (tokens: string[]) => {
  let out = '';
  for (const raw of tokens) {
    const token = (raw ?? '').trim();
    if (!token) continue;
    if (!out) {
      out = token;
      continue;
    }

    const prev = out;
    const prevLast = prev[prev.length - 1];
    const currFirst = token[0];

    // Respect whitespace already present
    if (/\s$/.test(prev) || /^\s/.test(raw)) {
      out += token;
      continue;
    }

    const prevEndsPunct = /[\.,!?:;\)\]]/.test(prevLast);
    const currStartsPunct = /[\.,!?:;\)\]]/.test(currFirst);
    const prevEndsDash = /[-–—]$/.test(prev);

    if (prevEndsPunct || currStartsPunct || prevEndsDash) {
      out += token;
    } else {
      out += ` ${token}`;
    }
  }
  return out;
};

const computeLineFullText = (words: WordTimestamp[]) => {
  const tokens = words.map((w) => w.text);
  return joinTokens(tokens);
};

const computeTypedTokensAtTime = (words: WordTimestamp[], tMs: number) => {
  const tokens: string[] = [];
  for (let i = 0; i < words.length; i += 1) {
    const w = words[i];
    if (tMs >= w.end_ms) {
      tokens.push(w.text);
      continue;
    }

    if (tMs >= w.start_ms && tMs < w.end_ms) {
      const dur = Math.max(1, w.end_ms - w.start_ms);
      const frac = clamp01((tMs - w.start_ms) / dur);
      const token = (w.text ?? '').trim();
      const partLen = Math.max(0, Math.min(token.length, Math.floor(token.length * frac)));
      if (partLen > 0) tokens.push(token.slice(0, partLen));
      break;
    }

    // not reached yet
    break;
  }

  return tokens;
};

const computeVocalWindowMs = (words: WordTimestamp[]) => {
  if (words.length === 0) return null;
  const start = Math.min(...words.map((w) => w.start_ms));
  const end = Math.max(...words.map((w) => w.end_ms));
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return null;
  return {start_ms: start, end_ms: end};
};

const findCurrentWordForColor = (words: WordTimestamp[], tMs: number) => {
  for (let i = 0; i < words.length; i += 1) {
    const w = words[i];
    if (tMs >= w.start_ms && tMs <= w.end_ms) return w;
  }
  // fallback: last started
  let last: WordTimestamp | null = null;
  for (let i = 0; i < words.length; i += 1) {
    const w = words[i];
    if (tMs >= w.start_ms) last = w;
  }
  return last;
};

export default function Scene({sceneTimings}: Props) {
  const {camera} = useThree();
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();

  const words = wordTimestampsJson as unknown as WordTimestamp[];

  const activeSceneIndex = findSceneIndex(sceneTimings, frame);
  const activeScene = sceneTimings[activeSceneIndex];
  const activeSceneId = activeScene?.id;

  const wordsByScene = useMemo(() => {
    const map: Record<string, WordTimestamp[]> = {};
    for (const w of words) {
      const sid = w?.scene_id;
      if (!sid) continue;
      if (!map[sid]) map[sid] = [];
      map[sid].push(w);
    }
    for (const sid of Object.keys(map)) {
      map[sid].sort((a, b) => a.start_ms - b.start_ms);
    }
    return map;
  }, [words]);

  const wordsByLine = useMemo(() => {
    const map: Record<string, WordTimestamp[]> = {};
    for (const id of LINE_IDS) map[id] = [];
    for (const id of LINE_IDS) {
      map[id] = wordsByScene[id] ?? [];
    }
    return map;
  }, [wordsByScene]);

  const fullLineTexts = useMemo(() => {
    const map: Record<string, string> = {};
    for (const id of LINE_IDS) {
      map[id] = computeLineFullText(wordsByLine[id] ?? []);
    }
    return map;
  }, [wordsByLine]);

  const activeLineIdx = useMemo(() => {
    if (!activeSceneId) return -1;
    const idx = LINE_IDS.indexOf(activeSceneId as (typeof LINE_IDS)[number]);
    return idx;
  }, [activeSceneId]);

  const tMs = (frame / fps) * 1000;

  const typedInfo = useMemo(() => {
    const typedTextByLine: string[] = [];
    const typedCharsByLine: number[] = [];

    for (const id of LINE_IDS) {
      const w = wordsByLine[id] ?? [];
      const tokens = computeTypedTokensAtTime(w, tMs);
      const typedText = joinTokens(tokens);
      typedTextByLine.push(typedText);
      typedCharsByLine.push(typedText.length);
    }

    return {typedTextByLine, typedCharsByLine};
  }, [tMs, wordsByLine]);

  const cursorLineIdx = useMemo(() => {
    // prefer active line while it has typing
    if (activeLineIdx >= 0 && (typedInfo.typedCharsByLine[activeLineIdx] ?? 0) > 0) {
      return activeLineIdx;
    }

    // else last line that has started typing
    for (let i = LINE_IDS.length - 1; i >= 0; i -= 1) {
      if ((typedInfo.typedCharsByLine[i] ?? 0) > 0) return i;
    }
    return 0;
  }, [activeLineIdx, typedInfo.typedCharsByLine]);

  const cursorLineId = LINE_IDS[cursorLineIdx];
  const cursorTyped = typedInfo.typedCharsByLine[cursorLineIdx] ?? 0;
  const cursorTypedText = typedInfo.typedTextByLine[cursorLineIdx] ?? '';

  const cursorLineWords = wordsByLine[cursorLineId] ?? [];
  const vocalWindow = useMemo(() => computeVocalWindowMs(cursorLineWords), [cursorLineWords]);

  const vocalFade = useMemo(() => {
    if (!vocalWindow) return 0;
    const startFrame = (vocalWindow.start_ms / 1000) * fps;
    const endFrame = (vocalWindow.end_ms / 1000) * fps;
    const start = startFrame;
    const end = endFrame;

    // fade-in after VO starts
    const fadeIn = frame < start ? 0 : clamp01(
      spring({
        frame: frame - start,
        fps,
        config: {damping: 18, mass: 0.65},
      })
    );

    // fade-out after VO ends
    const fadeOut = frame < end ? 0 : clamp01(
      spring({
        frame: frame - end,
        fps,
        config: {damping: 22, mass: 0.55},
      })
    );

    // keep it in [0..1]
    return clamp01(fadeIn * (1 - fadeOut));
  }, [fps, frame, vocalWindow]);

  const groupScale = useMemo(() => {
    if (!vocalWindow) return 1.15;

    const startSec = vocalWindow.start_ms / 1000;
    const endSec = vocalWindow.end_ms / 1000;
    const prog = clamp01((tMs / 1000 - startSec) / Math.max(0.001, endSec - startSec));
    const scaleTargetIn = 2.2 + 0.4 * prog; // 2.2 → 2.6
    return 1.15 + (scaleTargetIn - 1.15) * vocalFade;
  }, [tMs, vocalFade, vocalWindow]);

  const cursorColor = useMemo(() => {
    const w = findCurrentWordForColor(cursorLineWords, tMs);
    const token = safeUpper(w?.text ?? '');

    const isEmo = UNDERLINE_WORDS.some((uw) => token.includes(uw));
    return isEmo && cursorTyped > 0 ? '#FACC15' : '#E5C07B';
  }, [cursorLineWords, cursorTyped, tMs]);

  // Cursor follow: keep cursor near the center during zoom-in
  const lineLen = fullLineTexts[cursorLineId]?.length ?? 1;
  const cursorXNorm = clamp01(cursorTyped / Math.max(1, lineLen));
  const cursorYNorm = LINE_IDS.length <= 1 ? 0.5 : clamp01(cursorLineIdx / (LINE_IDS.length - 1));

  const dx = cursorXNorm - 0.5;
  const dy = cursorYNorm - 0.5;

  const shiftX = -dx * 1.15;
  const shiftY = dy * 0.65;

  const follow = 0.35 + vocalFade * 0.65;

  const camZ = 8.0 - (groupScale - 1.15) * 2.3;

  // Editor canvas texture
  const VS_W = 980;
  const VS_H = 660;

  const editorTexRef = useRef<THREE.CanvasTexture | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const reflectionCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const editorTex = useMemo(() => {
    if (editorTexRef.current) return editorTexRef.current;

    const cv = document.createElement('canvas');
    cv.width = VS_W;
    cv.height = VS_H;
    canvasRef.current = cv;

    const tex = new THREE.CanvasTexture(cv);
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.needsUpdate = true;
    editorTexRef.current = tex;

    const rc = document.createElement('canvas');
    rc.width = VS_W;
    rc.height = VS_H;
    reflectionCanvasRef.current = rc;

    return tex;
  }, []);

  const geom = useMemo(() => {
    return {
      lineH: 44,
      yStart: 210,
      xLineNo: 38,
      xCode: 58,
    };
  }, []);

  useLayoutEffect(() => {
    const cv = canvasRef.current;
    const rc = reflectionCanvasRef.current;
    if (!cv || !rc) return;

    const ctx = cv.getContext('2d');
    if (!ctx) return;
    const rctx = rc.getContext('2d');
    if (!rctx) return;

    ctx.save();
    ctx.clearRect(0, 0, cv.width, cv.height);

    // Palette
    const BG_IDE = '#0A0B10';
    const PAL_STRING = '#E5C07B';

    // background
    ctx.fillStyle = BG_IDE;
    ctx.fillRect(0, 0, cv.width, cv.height);

    // IDE chrome
    ctx.fillStyle = 'rgba(255,255,255,0.03)';
    ctx.fillRect(0, 0, cv.width, 72);
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(0, 72, cv.width, 1);

    // breadcrumbs + tab
    ctx.fillStyle = '#61AFEF';
    ctx.font = `700 22px ${FONT_MONO}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText('home  /  fajri  /  NegoroAngin', 24, 44);

    ctx.fillStyle = PAL_STRING;
    ctx.font = `700 22px ${FONT_MONO}`;
    ctx.fillText('rindu.ts', 24, 98);

    // terminal strip divider
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.fillRect(0, 505, cv.width, 2);

    // char width for cursor/underline (font kode 26px)
    ctx.font = `700 24px ${FONT_MONO}`;
    const cwMeasured = Math.max(9, ctx.measureText('M').width);
    const prefixW = CODE_PREFIX.length * cwMeasured;

    // Cursor voice active for active line
    const activeLineId = activeLineIdx >= 0 ? LINE_IDS[activeLineIdx] : null;
    const activeLineWords = activeLineId ? (wordsByLine[activeLineId] ?? []) : [];
    const vocalActive = activeLineWords.some((w) => tMs >= w.start_ms && tMs <= w.end_ms);

    for (let i = 0; i < LINE_IDS.length; i += 1) {
      const id = LINE_IDS[i];
      const active = i === activeLineIdx;

      const fullText = fullLineTexts[id] ?? '';
      const typedText = typedInfo.typedTextByLine[i] ?? '';
      const typedChars = typedInfo.typedCharsByLine[i] ?? 0;

      const y = geom.yStart + i * geom.lineH + 26;

      // depth focus for non-active lines
      if (!active) {
        ctx.save();
        ctx.globalAlpha = 0.35;
        ctx.filter = 'blur(1px)';
      }

      // active line highlight
      if (active) {
        ctx.save();
        ctx.fillStyle = 'rgba(255,255,255,0.06)';
        ctx.fillRect(44, y - 34 + 10, cv.width - 44 - 20, 34);
        ctx.restore();
      }

      // line number
      ctx.save();
      ctx.fillStyle = active ? 'rgba(196, 195, 205, 0.9)' : 'rgba(196, 195, 205, 0.42)';
      ctx.font = `700 22px ${FONT_MONO}`;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(String(i + 1), geom.xLineNo, y);
      ctx.restore();

      // code text: typeString('<lirik>');
      ctx.save();
      ctx.font = `700 24px ${FONT_MONO}`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = active ? 'rgba(198,120,221,0.9)' : 'rgba(198,120,221,0.55)';
      ctx.fillText(CODE_PREFIX, geom.xCode, y);
      ctx.fillStyle = active ? cursorColor : '#E5C07B';
      ctx.fillText(typedText, geom.xCode + prefixW, y);
      const fullLen = (fullLineTexts[id] ?? '').length;
      if (fullLen > 0 && typedChars >= fullLen) {
        ctx.fillStyle = 'rgba(97,175,239,0.9)';
        ctx.fillText(CODE_SUFFIX, geom.xCode + prefixW + typedChars * cwMeasured, y);
      }
      ctx.restore();

      // warning squiggle underline for emo words
      if (active) {
        const upper = safeUpper(fullText);
        for (const w of UNDERLINE_WORDS) {
          const pos = upper.indexOf(w);
          if (pos < 0) continue;
          if (typedChars <= pos) continue;
          const uStart = pos;
          const uEnd = Math.min(pos + w.length, typedChars);
          const ux0 = geom.xCode + prefixW + uStart * cwMeasured;
          const ux1 = geom.xCode + prefixW + uEnd * cwMeasured;

          // squiggly underline
          ctx.save();
          ctx.strokeStyle = '#FACC15';
          ctx.lineWidth = 3;
          ctx.beginPath();
          const step = 6;
          const amp = 3;
          let x = ux0;
          let j = 0;
          while (x <= ux1 + 1) {
            const yy = y + 6 + (j % 2 === 0 ? 0 : amp);
            if (j === 0) ctx.moveTo(x, yy);
            else ctx.lineTo(x, yy);
            x += step;
            j += 1;
          }
          ctx.stroke();
          ctx.restore();
        }
      }

      // Mirror reflection
      if (active && vocalActive && typedChars > 0) {
        rctx.clearRect(0, 0, rc.width, rc.height);
        rctx.save();
        rctx.globalAlpha = 0.28;
        rctx.filter = 'blur(1.5px)';
        rctx.font = `700 24px ${FONT_MONO}`;
        rctx.fillStyle = PAL_STRING;

        const mirrorY = y + 10;
        rctx.translate(0, 2 * mirrorY);
        rctx.scale(1, -1);
        rctx.fillText(`${CODE_PREFIX}${typedText}`, geom.xCode, y);
        rctx.restore();

        // mask fade using gradient
        rctx.save();
        rctx.globalCompositeOperation = 'destination-in';
        const grad = rctx.createLinearGradient(0, mirrorY, 0, cv.height);
        grad.addColorStop(0, 'rgba(0,0,0,0.85)');
        grad.addColorStop(0.65, 'rgba(0,0,0,0.20)');
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        rctx.fillStyle = grad;
        rctx.fillRect(0, mirrorY, cv.width, cv.height - mirrorY);
        rctx.restore();

        ctx.drawImage(rc, 0, 0);
      }

      if (!active) {
        ctx.restore();
      }
    }

    // Cursor '|'
    const yCursor = geom.yStart + cursorLineIdx * geom.lineH + 26;
    const xCursor = geom.xCode + prefixW + cursorTyped * cwMeasured;
    const yTop = yCursor - 32;
    const yBot = yCursor + 6;

    ctx.save();
    ctx.shadowColor = cursorColor;
    ctx.shadowBlur = 18;
    ctx.fillStyle = cursorColor;
    ctx.globalAlpha = 0.98;
    ctx.fillRect(xCursor - 1, yTop, 2, yBot - yTop);

    ctx.shadowBlur = 34;
    ctx.globalAlpha = 0.2;
    ctx.fillRect(xCursor - 2, yTop, 4, yBot - yTop);
    ctx.restore();

    const pulse = 0.65 + 0.35 * Math.sin((frame / fps) * Math.PI * 2);
    ctx.save();
    ctx.globalAlpha = 0.12 + 0.18 * pulse;
    ctx.fillStyle = cursorColor;
    ctx.fillRect(xCursor - 4, yTop, 8, yBot - yTop);
    ctx.restore();

    // Vignette overlay
    const vignette = ctx.createRadialGradient(
      cv.width / 2,
      cv.height / 2,
      cv.width * 0.1,
      cv.width / 2,
      cv.height / 2,
      cv.width * 0.75
    );
    vignette.addColorStop(0, 'rgba(0,0,0,0)');
    vignette.addColorStop(1, 'rgba(0,0,0,0.62)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, cv.width, cv.height);

    // Terminal logs (3-4 baris)
    const logRows = [
      {id: 'l0', label: 'boot', text: 'editor membuka langit…'},
      {id: 'l2', label: 'hint', text: 'rindu disusupkan ke timeline, lalu terbang ringan'},
      {id: 'l4', label: 'warn', text: 'rasane kembali, tak mungkin kembali biasa'},
      {id: 'cta', label: 'ok', text: 'closed() — returned lines.intoString()'},
    ];

    const activeLog = logRows.find((r) => r.id === activeSceneId) ?? null;

    ctx.save();
    ctx.fillStyle = 'rgba(255,255,255,0.03)';
    ctx.fillRect(0, 505, cv.width, cv.height - 505);

    ctx.font = `700 24px ${FONT_MONO}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';

    for (let i = 0; i < logRows.length; i += 1) {
      const row = logRows[i];
      const isActive = activeLog ? row.id === activeLog.id : false;
      const yy = 548 + i * 44;
      ctx.fillStyle = isActive ? '#FACC15' : 'rgba(255,255,255,0.86)';
      ctx.fillText(`[${row.label}]`, 56, yy);
      ctx.fillStyle = isActive ? '#FFFFFF' : 'rgba(255,255,255,0.65)';
      ctx.font = `700 24px ${FONT_MONO}`;
      ctx.fillText(row.text, 240, yy);
    }

    ctx.restore();

    ctx.restore();

    editorTex.needsUpdate = true;
  }, [
    activeLineIdx,
    activeSceneId,
    cursorColor,
    cursorLineIdx,
    cursorTyped,
    editorTex,
    fps,
    typedInfo,
    wordsByLine,
    fullLineTexts,
    frame,
    geom,
  ]);

  useLayoutEffect(() => {
    const px = shiftX * follow;
    const py = shiftY * follow;
    const t = frame / fps;
    // Drift kontinu: kamera tidak pernah diam total (aturan kinetic-mograph).
    const driftX = Math.sin(t * 0.42) * 0.07 + Math.sin(t * 0.17) * 0.04;
    const driftY = Math.cos(t * 0.33) * 0.05;
    const driftZ = Math.sin(t * 0.23) * 0.09;
    (camera as PerspectiveCamera).position.set(
      px * 3.0 + driftX,
      1.6 + py * 1.6 + driftY,
      camZ + driftZ
    );
    camera.lookAt(0, 0.35, 0);
    camera.updateProjectionMatrix();
  }, [camZ, camera, follow, frame, fps, shiftX, shiftY]);

  const rot = [6 * DEG, -4 * DEG, -2 * DEG] as const;

  return (
    <>
      <ambientLight intensity={0.75} />
      <directionalLight position={[5, 6, 3]} intensity={1.8} />
      <pointLight position={[-3, 0, 5]} intensity={8} color="#4CC9F0" distance={25} />

      <group position={[0, 0, 0]} rotation={rot} scale={groupScale}>
        <mesh>
          <planeGeometry args={[9.6, 6.6, 1]} />
          <meshStandardMaterial map={editorTex} roughness={0.65} metalness={0.08} />
        </mesh>

        <mesh position={[0, -0.5, -0.1]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[12, 12]} />
          <meshStandardMaterial color="#071326" transparent opacity={0.35} />
        </mesh>
      </group>
    </>
  );
}
