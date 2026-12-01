import * as THREE from 'three';

export function createSignTexture(
  text: string,
  bg = '#161a23',
  fg = '#ffe8a3'
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 256;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    // fallback: 1x1 transparent texture
    const empty = document.createElement('canvas');
    empty.width = 1;
    empty.height = 1;
    return new THREE.CanvasTexture(empty);
  }

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // frame
  ctx.strokeStyle = '#d4a359';
  ctx.lineWidth = 10;
  ctx.strokeRect(12, 12, canvas.width - 24, canvas.height - 24);

  // text
  ctx.fillStyle = fg;
  ctx.font = 'bold 74px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, canvas.width / 2, canvas.height / 2);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

export function createWoodPlankTexture(
  baseColor = '#7a5136',
  lineColor = '#5c3a28'
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d');

  if (!ctx) {
    const empty = document.createElement('canvas');
    empty.width = 1;
    empty.height = 1;
    return new THREE.CanvasTexture(empty);
  }

  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // grain: vertical planks + subtle noise stripes (deterministic)
  const plankW = 90;
  for (let x = 0; x < canvas.width; x += plankW) {
    // plank seam
    ctx.strokeStyle = lineColor;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(x + 10, 0);
    ctx.lineTo(x + 10, canvas.height);
    ctx.stroke();

    // inner ridges
    ctx.strokeStyle = 'rgba(0,0,0,0.08)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x + 30, 0);
    ctx.lineTo(x + 30, canvas.height);
    ctx.stroke();
  }

  // vignette
  const grad = ctx.createRadialGradient(
    canvas.width / 2,
    canvas.height / 2,
    80,
    canvas.width / 2,
    canvas.height / 2,
    canvas.width / 1.1
  );
  grad.addColorStop(0, 'rgba(255,255,255,0.06)');
  grad.addColorStop(1, 'rgba(0,0,0,0.28)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.needsUpdate = true;
  return tex;
}
