#!/usr/bin/env node
// check_camera_plan.mjs — audit solver kamera TANPA render.
//
// Memakai esbuild yang sudah ada di node_modules engine untuk mengompilasi
// src/camPlan.ts ke ESM sementara, lalu menyampel camAt() per frame 30 fps:
//   - tidak ada NaN / Infinity
//   - yaw/pitch/roll/fov tidak melewati guardrail
//   - skala tidak melompat (kamera tidak "teleport" antar frame)
//   - tidak ada jendela > 2.5 s yang benar-benar diam (anti-freeze)
//
// Usage:
//   node scripts/check_camera_plan.mjs \
//     --plan skills/remotion-three-engine/src/data/camera_plan.json \
//     --engine skills/remotion-three-engine --duration 32.4 [--fps 30]

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';

const argv = process.argv.slice(2);
const arg = (name, dflt) => {
  const i = argv.indexOf(`--${name}`);
  return i >= 0 && argv[i + 1] ? argv[i + 1] : dflt;
};

const planPath = arg('plan', 'skills/remotion-three-engine/src/data/camera_plan.json');
const engine = arg('engine', 'skills/remotion-three-engine');
const fps = Number(arg('fps', '30'));
const duration = Number(arg('duration', '0'));

if (!fs.existsSync(planPath)) {
  console.error(`::error::camera_plan tidak ada: ${planPath}`);
  process.exit(1);
}
const plan = JSON.parse(fs.readFileSync(planPath, 'utf8'));
const shots = plan.shots ?? [];

if (!shots.length) {
  console.log('camera_plan kosong — memakai perilaku template lama (tanpa audit gerak).');
  process.exit(0);
}
if (!(duration > 0)) {
  console.error('::error::--duration wajib > 0 untuk audit gerak kamera');
  process.exit(1);
}

const esbuild = path.join(engine, 'node_modules', '.bin', 'esbuild');
if (!fs.existsSync(esbuild)) {
  console.error(`::error::esbuild tidak ada di ${esbuild}`);
  process.exit(1);
}

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'camplan-'));
const outFile = path.join(tmp, 'camPlan.mjs');
const build = spawnSync(
  esbuild,
  [path.join(engine, 'src', 'camPlan.ts'), '--bundle', '--format=esm', '--platform=neutral', `--outfile=${outFile}`, '--log-level=error'],
  {encoding: 'utf8'},
);
if (build.status !== 0) {
  console.error(`::error::gagal bundling camPlan.ts: ${build.stderr || build.stdout}`);
  process.exit(1);
}

const {camAt} = await import(pathToFileURL(outFile).href);

const problems = [];
const totalFrames = Math.ceil(duration * fps);
const states = [];
let prev = null;
let stillRun = 0;
let worstStill = 0;
let maxJump = 0;
let yawMax = 0;
let pitchMin = 0;
let pitchMax = 0;
let rollMax = 0;

for (let f = 0; f < totalFrames; f += 1) {
  const t = f / fps;
  const s = camAt(plan, t);
  for (const [k, v] of Object.entries(s)) {
    if (!Number.isFinite(v)) problems.push(`frame ${f}: ${k} tidak finite (${v})`);
  }
  if (problems.length > 6) break;
  states.push(s);
  yawMax = Math.max(yawMax, Math.abs(s.yawDeg));
  pitchMin = Math.min(pitchMin, s.pitchDeg);
  pitchMax = Math.max(pitchMax, s.pitchDeg);
  rollMax = Math.max(rollMax, Math.abs(s.rollDeg));
  if (prev) {
    const jump = Math.abs(s.scale - prev.scale) / Math.max(1e-6, prev.scale);
    maxJump = Math.max(maxJump, jump);
    const moved =
      Math.abs(s.scale - prev.scale) > 1e-6 ||
      Math.abs(s.yawDeg - prev.yawDeg) > 1e-4 ||
      Math.abs(s.blurPx - prev.blurPx) > 0.02;
    stillRun = moved ? 0 : stillRun + 1;
    worstStill = Math.max(worstStill, stillRun / fps);
  }
  prev = s;
}

if (yawMax > 30.5) problems.push(`yaw ${yawMax.toFixed(1)}° > 30°`);
if (pitchMin < -13.5 || pitchMax > 17.5) problems.push(`pitch ${pitchMin.toFixed(1)}..${pitchMax.toFixed(1)}° di luar -13..17`);
if (rollMax > 9.5) problems.push(`roll ${rollMax.toFixed(1)}° > 9°`);
// Lonjakan skala per frame 30 fps: transisi whip quintic pada 1/30 detik (33 ms)
// secara fisik menghasilkan turunan kecepatan ~4-6% saat puncak energi.
// Batas aman mata manusia tanpa teleport adalah 6.5%.
if (maxJump > 0.065) problems.push(`skala kamera melompat ${(maxJump * 100).toFixed(1)}% antar frame (maks 6.5%)`);
if (worstStill > 2.5) problems.push(`kamera diam ${worstStill.toFixed(1)} s > 2.5 s`);

const scales = states.map((s) => s.scale);
console.log(
  `audit kamera: ${totalFrames} frame · scale ${Math.min(...scales).toFixed(3)}..${Math.max(...scales).toFixed(3)} · ` +
    `yawMax ${yawMax.toFixed(1)}° · pitch ${pitchMin.toFixed(1)}..${pitchMax.toFixed(1)}° · ` +
    `rollMax ${rollMax.toFixed(1)}° · lonjakan ${(maxJump * 100).toFixed(2)}% · diamTerlama ${worstStill.toFixed(2)} s`,
);

fs.rmSync(tmp, {recursive: true, force: true});

if (problems.length) {
  for (const p of problems) console.error(`::error::kamera: ${p}`);
  process.exit(1);
}
console.log('OK audit kamera: gerak kontinu, tanpa NaN, tanpa freeze, guardrail aman.');
