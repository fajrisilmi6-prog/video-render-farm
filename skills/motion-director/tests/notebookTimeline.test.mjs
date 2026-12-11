import assert from 'node:assert/strict';
import test from 'node:test';
import {createRequire} from 'node:module';

const require = createRequire(import.meta.url);
const timeline = require('../src/notebookTimeline.cjs');

test('cue resolves from measured word timing and ignores punctuation', () => {
  const words = [
    {text: 'Notifikasi,', start_ms: 2050, end_ms: 2400},
    {text: 'klien', start_ms: 2440, end_ms: 2700},
    {text: 'masuk.', start_ms: 2750, end_ms: 3040},
  ];
  assert.equal(timeline.cueFrame(words, 'NOTIFIKASI klien', 1800, 30), 7.5);
});

test('missing cue fails closed instead of starting an unrelated animation', () => {
  assert.equal(timeline.cueFrame([{text: 'video', start_ms: 900}], 'deadline', 0, 30), null);
  assert.equal(timeline.cueFrame([], '', 0, 30), null);
});

test('cue before the scene clamps to frame zero', () => {
  assert.equal(timeline.cueFrame([{text: 'video', start_ms: 100}], 'video', 400, 30), 0);
});

test('caption chunk positions stay fixed while the active word advances', () => {
  const words = Array.from({length: 7}, (_, i) => ({text: `kata${i}`, start_ms: i * 500, end_ms: i * 500 + 400}));
  const first = timeline.captionAt(words, 100, 5);
  const third = timeline.captionAt(words, 1100, 5);
  assert.deepEqual(first.words, third.words);
  assert.equal(first.active, 0);
  assert.equal(third.active, 2);
  assert.equal(timeline.captionAt(words, 2600, 5).words[0].text, 'kata5');
});
