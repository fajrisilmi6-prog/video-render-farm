const React = require('react');
const { AbsoluteFill, Sequence, useCurrentFrame } = require('remotion');
const components = require('./components');

const h = React.createElement;

function Scene({ scene, assets, track }) {
  const frame = useCurrentFrame();
  const duration = Math.max(1, scene.end_frame - scene.start_frame);
  const progress = Math.min(1, Math.max(0, frame / duration));
  const Renderer = components[scene.component] || components.notepad_highlight;
  const opacity = scene.transition === 'cut'
    ? 1
    : Math.min(1, frame / 8, (duration - frame) / 8);
  return h(
    AbsoluteFill,
    { style: { opacity: Math.max(0, opacity) } },
    h(Renderer, { scene, progress, frame, duration, assets, track })
  );
}

function Cta({ card, assets, branding }) {
  const frame = useCurrentFrame();
  const duration = Math.max(1, card.end_frame - card.start_frame);
  const progress = Math.min(1, Math.max(0, frame / duration));
  return h(components.end_card, {
    scene: card,
    progress,
    frame,
    duration,
    assets,
    branding,
  });
}

module.exports = function UiLyricVideo({ scenes = [], end_card, assets = {}, track = {}, branding = {} }) {
  const children = scenes.map((scene) =>
    h(
      Sequence,
      {
        key: scene.id,
        from: scene.start_frame,
        durationInFrames: Math.max(1, scene.end_frame - scene.start_frame),
        layout: 'none',
      },
      h(Scene, { scene, assets, track })
    )
  );
  if (end_card) {
    children.push(
      h(
        Sequence,
        {
          key: end_card.id,
          from: end_card.start_frame,
          durationInFrames: Math.max(1, end_card.end_frame - end_card.start_frame),
          layout: 'none',
        },
        h(Cta, { card: end_card, assets, branding })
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
    ...children
  );
};
