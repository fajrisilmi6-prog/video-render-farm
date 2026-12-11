const tokens = (text) => text.toLocaleLowerCase('id-ID').match(/[\p{L}\p{N}]+/gu) ?? [];

function cueFrame(words, phrase, sceneStartMs, fps) {
  const wanted = tokens(phrase);
  if (wanted.length === 0) return null;
  const stream = words.flatMap((word) => tokens(word.text).map((token) => ({token, start: word.start_ms})));
  for (let i = 0; i <= stream.length - wanted.length; i += 1) {
    if (wanted.every((token, j) => stream[i + j].token === token)) {
      return Math.max(0, (stream[i].start - sceneStartMs) * fps / 1000);
    }
  }
  return null;
}

function captionAt(words, tMs, size = 5) {
  let spoken = -1;
  for (let i = 0; i < words.length; i += 1) {
    if (tMs >= words[i].start_ms) spoken = i;
  }
  const start = Math.floor(Math.max(0, spoken) / size) * size;
  return {words: words.slice(start, start + size), active: spoken < 0 ? -1 : spoken - start};
}

module.exports = {cueFrame, captionAt};
