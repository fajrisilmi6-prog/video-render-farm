// UiLyricVideo — engine ui-lyric-motion dengan fisika kinetic-mograph-master.
// Perubahan utama vs versi lama:
//  - kamera estafet Additive Keyframe Overlapping (evalCamChain, overlap 76,9%)
//  - Trans anti-black-flash: scene lama tetap opaque saat keluar
//  - scene tumpang tindih 8 frame (soft) / hard cut bila transition = cut
//  - LiveWaveform dari envelope RMS 30 fps (qa_and_audio_tools.py audio)
//  - blur kamera proporsional kecepatan, semua motion deterministik dari frame
const React = require('react');
const {AbsoluteFill, Sequence, useCurrentFrame, useVideoConfig} = require('remotion');
const components = require('./components');
// Ekstensi .js wajib eksplisit: webpack Remotion juga melihat mograph_kit.tsx
// di folder yang sama dan akan memilih file TS itu lebih dulu bila tanpa ekstensi.
const kit = require('./lib/mograph_kit.js');

let waveEnvelope = {fps: 30, frames: 0, rms: []};
try {
  waveEnvelope = require('../public/audio_wave.json');
} catch (err) {
  // Fallback aman bila workflow belum menulis envelope; workflow selalu menimpa ini.
  waveEnvelope = {fps: 30, frames: 0, rms: []};
}

const h = React.createElement;
const OVERLAP = 8;

function Scene({scene, assets, track}) {
  const f = useCurrentFrame(); // lokal terhadap Sequence
  const dur = Math.max(1, scene.end_frame - scene.start_frame);
  const ov = scene.transition === 'cut' ? 0 : OVERLAP;
  const progress = Math.min(1, Math.max(0, f / dur));
  const Renderer = components[scene.component] || components.notepad_highlight;
  return h(kit.Trans, {f, dur, overlap: ov},
    h(Renderer, {scene, progress, frame: f, duration: dur, assets, track})
  );
}

function Cta({card, assets, branding}) {
  const f = useCurrentFrame();
  const dur = Math.max(1, card.end_frame - card.start_frame);
  const progress = Math.min(1, Math.max(0, f / dur));
  return h(kit.Trans, {f, dur, overlap: OVERLAP},
    h(components.end_card, {scene: card, progress, frame: f, duration: dur, assets, branding})
  );
}

module.exports = function UiLyricVideo({scenes = [], end_card, assets = {}, track = {}, branding = {}}) {
  const f = useCurrentFrame();
  const {durationInFrames} = useVideoConfig();

  // Rantai kamera: satu gerak per scene + satu di CTA + satu ekor.
  const anchors = scenes.map((s) => s.start_frame);
  if (end_card) anchors.push(end_card.start_frame);
  anchors.push(Math.max(0, durationInFrames - 18));
  const gapHint = Math.max(24, Math.round(durationInFrames / Math.max(1, anchors.length)));
  const moves = kit.buildCamMoves(anchors, gapHint);
  const cam = kit.evalCamChain(f, moves);
  const speed = kit.speedAt(f, moves);
  const worldBlur = Math.min(4, speed * 0.08);

  const worldStyle = {
    position: 'absolute', inset: 0,
    transform: `translate(${cam.x.toFixed(2)}px, ${cam.y.toFixed(2)}px) scale(${(cam.s * 1.12).toFixed(4)}) rotate(${cam.r.toFixed(2)}deg)`,
    transformOrigin: '50% 50%',
    filter: worldBlur > 0.3 ? `blur(${worldBlur.toFixed(2)}px)` : undefined,
  };
  const dotStyle = {
    position: 'absolute', inset: 0,
    transform: `translate(${(cam.x * 0.45).toFixed(2)}px, ${(cam.y * 0.45).toFixed(2)}px) scale(${(cam.s * 1.16).toFixed(4)})`,
    transformOrigin: '50% 50%',
  };
  // UI hanya ikut sedikit kamera supaya teks tetap di safe zone DESIGN.md.
  const uiStyle = {
    position: 'absolute', inset: 0, width: '100%', height: '100%',
    transform: `translate(${(cam.x * 0.06).toFixed(2)}px, ${(cam.y * 0.07).toFixed(2)}px) scale(${(1 + (cam.s - 1) * 0.35).toFixed(4)})`,
    transformOrigin: '50% 50%',
  };

  const children = scenes.map((scene) => {
    const ov = scene.transition === 'cut' ? 0 : OVERLAP;
    return h(
      Sequence,
      {
        key: scene.id,
        from: scene.start_frame,
        durationInFrames: Math.max(1, scene.end_frame - scene.start_frame + ov),
        layout: 'none',
      },
      h(Scene, {scene, assets, track})
    );
  });
  if (end_card) {
    children.push(
      h(
        Sequence,
        {
          key: end_card.id,
          from: end_card.start_frame,
          durationInFrames: Math.max(1, end_card.end_frame - end_card.start_frame + OVERLAP),
          layout: 'none',
        },
        h(Cta, {card: end_card, assets, branding})
      )
    );
  }

  return h(
    AbsoluteFill,
    {
      style: {
        backgroundColor: '#07080c',
        fontFamily: 'Arial, Helvetica, sans-serif',
        overflow: 'hidden',
      },
    },
    // World layer: gradien hidup + parallax, overscan via scale (bukan inset negatif).
    h('div', {style: {position: 'absolute', inset: 0, overflow: 'hidden'}},
      h('div', {
        style: {
          ...worldStyle,
          background: 'radial-gradient(circle at 32% 28%, #1b3a2d 0%, #0d241b 38%, #07080c 100%)',
        },
      }),
      h('div', {
        style: {
          ...dotStyle,
          opacity: 0.14,
          backgroundImage: 'radial-gradient(rgba(255,255,255,0.55) 1.4px, transparent 1.5px)',
          backgroundSize: '46px 46px',
        },
      })
    ),
    h('div', {style: uiStyle}, ...children),
    h(kit.LiveWaveform, {
      f,
      rms: waveEnvelope.rms || [],
      dark: true,
      bottom: 420, // 1920-420=1500: masih dalam safe zone DESIGN.md (y ≤ 1520)
    })
  );
};
