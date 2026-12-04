/**
 * camPlan.ts — solver kamera data-driven untuk Cinematic3DVSCode.
 *
 * Kontrak: file ini MURNI fungsi deterministik (tanpa React, tanpa state,
 * tanpa Math.random / Date.now) supaya aman dirender paralel di runner.
 * Masukan: `src/data/camera_plan.json` (dibuat scripts/gen_camera_plan.py).
 *
 * Kosakata kurva mengikuti grammar After Effects Graph Editor:
 *   snapOut : ease-out eksponensial (1 - 2^(-7.2u)) — dive lalu diam macro
 *   whip    : S quintic + whipEnergy — transisi antar baris/act
 *   zolly   : S kubik dengan dist & fov berlawanan — Hitchcock dolly-zoom
 *   float   : drift Steadicam Catmull-Rom — bacaan lirik santai
 *
 * Tanpa plan (shots kosong) solver mengembalikan state netral sehingga
 * template lama tetap berjalan seperti sebelumnya.
 */

export type CamCurve = 'snapOut' | 'whip' | 'zolly' | 'float' | 'ease';

export type CamShot = {
  t: number; // detik
  curve?: CamCurve;
  dist?: number; // jarak kamera ke fokus (satuan world)
  yaw?: number; // derajat, horizontal orbit
  pitch?: number; // derajat
  roll?: number; // derajat
  fov?: number; // derajat
  trackX?: number; // 0..1 bobot kamera mengikuti caret
  section?: string;
  hold?: string;
};

export type CameraPlan = {
  version?: number;
  camBold?: number;
  shots?: CamShot[];
  impacts?: Array<{t: number; s: number}>;
  forbidden?: string[];
};

export type CamState = {
  dist: number;
  scale: number;
  perspPx: number;
  yawDeg: number;
  pitchDeg: number;
  rollDeg: number;
  shiftX: number;
  blurPx: number;
  whipEnergy: number;
};

const NEUTRAL: CamState = {
  dist: 345,
  scale: 1,
  perspPx: 780,
  yawDeg: 0,
  pitchDeg: 0,
  rollDeg: 0,
  shiftX: 0,
  blurPx: 0,
  whipEnergy: 0,
};

const BASE = {dist: 345, yaw: 0, pitch: 0, roll: 0, fov: 40, trackX: 0.45};

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const clamp01 = (v: number) => clamp(v, 0, 1);

const easeInOutQuint = (u: number) =>
  u < 0.5 ? 16 * u * u * u * u * u : 1 - Math.pow(-2 * u + 2, 5) / 2;

const easeInOutCubic = (u: number) =>
  u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;

// Dive pembuka: smootherstep (bukan ease-out eksponensial).
// Eksponen (1 - 2^-ku) mulai di kecepatan MAKSIMUM pada frame pertama, jadi
// zoom terasa menyentak walau amplitudonya kecil. smootherstep punya turunan
// nol di kedua ujung: percepatan per frame 11x lebih kecil (jerk 0.12 vs 1.36
// %/frame^2) pada durasi yang sama, sehingga dive terbaca tenang.
const easeOutExpo = (u: number) => {
  const x = clamp01(u);
  return x * x * x * (x * (x * 6 - 15) + 10);
};

/** Easing untuk bergerak dari shot i menuju shot i+1. */
export const easeFor = (curve: CamCurve, u: number): number => {
  const x = clamp01(u);
  if (curve === 'snapOut') return easeOutExpo(x);
  if (curve === 'whip') return easeInOutQuint(x);
  if (curve === 'zolly') return easeInOutCubic(x);
  if (curve === 'ease') return easeInOutCubic(x); // transisi lembut dua ujung
  return x; // float: linear, dipoles oleh drift sinus di bawah
};

/** Energi whip (0..1) di titik u pada kurva — penggerak blur rana. */
const whipEnergyFor = (curve: CamCurve, u: number): number => {
  if (curve === 'whip') return Math.sin(clamp01(u) * Math.PI);
  if (curve === 'snapOut') return Math.pow(1 - clamp01(u), 2.2);
  if (curve === 'zolly') return Math.sin(clamp01(u) * Math.PI) * 0.75;
  return 0.15;
};

const lerp = (a: number, b: number, e: number) => a + (b - a) * e;

const readShot = (s: CamShot) => ({
  dist: s.dist ?? BASE.dist,
  yaw: s.yaw ?? BASE.yaw,
  pitch: s.pitch ?? BASE.pitch,
  roll: s.roll ?? BASE.roll,
  fov: s.fov ?? BASE.fov,
  trackX: s.trackX ?? BASE.trackX,
});

/** Indeks shot aktif: shot terakhir yang t <= t, dibatasi. */
const shotIndexAt = (shots: CamShot[], t: number): number => {
  if (t <= shots[0].t) return 0;
  let lo = 0;
  let hi = shots.length - 1;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    if (shots[mid].t <= t) lo = mid;
    else hi = mid - 1;
  }
  return lo;
};

/**
 * State kamera mentah (belum damping, belum impact) pada detik t.
 * Kalau plan kosong => NEUTRAL.
 */
const rawAt = (
  plan: CameraPlan,
  t: number,
  driftOn: boolean,
): {state: CamState; curve: CamCurve; u: number} => {
  const shots = plan.shots ?? [];
  if (!shots.length) return {state: {...NEUTRAL}, curve: 'float', u: 0};

  const i = shotIndexAt(shots, t);
  const cur = shots[i];
  const nxt = shots[i + 1] ?? cur;
  const curve: CamCurve = (cur.curve ?? 'float') as CamCurve;
  const span = Math.max(0.001, nxt.t - cur.t);
  const u = clamp01((t - cur.t) / span);
  const e = easeFor(curve, u);

  const a = readShot(cur);
  const b = readShot(nxt);
  const dist = lerp(a.dist, b.dist, e);
  const fov = lerp(a.fov, b.fov, e);
  const yaw = lerp(a.yaw, b.yaw, e);
  const pitch = lerp(a.pitch, b.pitch, e);
  const roll = lerp(a.roll, b.roll, e);
  const trackX = lerp(a.trackX, b.trackX, e);

  const wh = whipEnergyFor(curve, u);
  const bold = clamp(plan.camBold ?? 1, 0.4, 2);

  // Drift Steadicam: kamera tidak pernah benar-benar diam (anti-robotik),
  // tapi meredup saat whip supaya snap tetap tajam.
  let dYaw = 0;
  let dPitch = 0;
  let dDist = 0;
  if (driftOn) {
    const w = 1 - 0.82 * clamp01(wh);
    dYaw = (Math.sin(t * 0.37) * 0.55 + Math.sin(t * 0.13 + 1.7) * 0.3) * w * bold;
    dPitch = (Math.cos(t * 0.29) * 0.4 + Math.sin(t * 0.11 + 0.6) * 0.18) * w * bold;
    dDist = (Math.sin(t * 0.19 + 2.1) * 0.012 + Math.sin(t * 0.07) * 0.006) * w * dist;
  }

  // dist 218 (macro) -> 1.39 · 345 (baca) -> 1.00 · 750 (flyover) -> 0.59
  const scale = clamp(Math.pow(BASE.dist / Math.max(60, dist + dDist), 0.64), 0.52, 1.35);
  const perspPx = clamp(780 * (fov / BASE.fov), 620, 1040);

  return {
    state: {
      dist: dist + dDist,
      scale,
      perspPx,
      yawDeg: yaw + dYaw,
      pitchDeg: pitch + dPitch,
      rollDeg: roll,
      shiftX: (trackX - 0.45) * 26,
      blurPx: 0,
      whipEnergy: wh,
    },
    curve,
    u,
  };
};

/**
 * camAt — state kamera final pada detik t.
 * Damping Steadicam ditiru deterministik dengan mencampur 3 sampel waktu
 * (t, t-0.05s, t-0.12s) sehingga transisi punya inersia tanpa state.
 */
export const camAt = (plan: CameraPlan, tSec: number): CamState => {
  if (!plan || !(plan.shots ?? []).length) return {...NEUTRAL};
  const t = Math.max(0, tSec);
  const now = rawAt(plan, t, true);
  const lag1 = rawAt(plan, Math.max(0, t - 0.05), false);
  const lag2 = rawAt(plan, Math.max(0, t - 0.12), false);
  // Damping = bobot sampel saat ini lebih besar untuk kurva cepat (snap/whip
  // tetap tajam), lebih berat ke masa lalu untuk float (inersia sinematik).
  const wh = clamp01(now.state.whipEnergy);
  const w = [0.56 + 0.3 * wh, 0.28 - 0.18 * wh, 0.16 - 0.12 * wh];

  const mix = (k: keyof CamState) =>
    now.state[k] * w[0] + lag1.state[k] * w[1] + lag2.state[k] * w[2];

  let scale = mix('scale');
  let rollDeg = mix('rollDeg');
  let blurPx = mix('whipEnergy') * 1.6;

  // Impact recoil: punch singkat, bukan beat-zoom tiap kick.
  const impacts = plan.impacts ?? [];
  for (const hit of impacts) {
    const dt = t - hit.t;
    if (dt < 0 || dt > 0.32) continue;
    const k = Math.exp(-dt / 0.085);
    const punch = Math.max(0, (hit.s ?? 1.1) - 1) * k;
    scale *= 1 + punch * 0.9;
    rollDeg += punch * 1.2 * Math.sin(dt * 34);
    blurPx += punch * 0.5;
  }

  return {
    dist: mix('dist'),
    scale,
    perspPx: mix('perspPx'),
    yawDeg: mix('yawDeg'),
    pitchDeg: mix('pitchDeg'),
    rollDeg,
    shiftX: mix('shiftX'),
    blurPx: clamp(blurPx, 0, 2.4),
    whipEnergy: mix('whipEnergy'),
  };
};

/** Ringkasan untuk log QA: jumlah shot, kurva, dan span. */
export const planSummary = (plan: CameraPlan) => {
  const shots = plan.shots ?? [];
  const counts: Record<string, number> = {};
  for (const s of shots) counts[s.curve ?? 'float'] = (counts[s.curve ?? 'float'] ?? 0) + 1;
  return {
    shots: shots.length,
    curves: counts,
    impacts: (plan.impacts ?? []).length,
    from: shots.length ? shots[0].t : 0,
    to: shots.length ? shots[shots.length - 1].t : 0,
  };
};
