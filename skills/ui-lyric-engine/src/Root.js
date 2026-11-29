const React = require('react');
const { Composition } = require('remotion');
const UiLyricVideo = require('./UiLyricVideo');
const plan = require('../public/ui_plan.json');

const lastFrame = (plan.end_card && plan.end_card.end_frame) || 0;
const totalFrames = Math.max(1, lastFrame + 15); // tail 0,5 detik

module.exports = function Root() {
  return React.createElement(Composition, {
    id: 'UiLyricVideo',
    component: UiLyricVideo,
    durationInFrames: totalFrames,
    fps: 30,
    width: 1080,
    height: 1920,
    defaultProps: plan,
  });
};
