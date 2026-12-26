import * as THREE from 'three';

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Generates a subtle procedural wood-grain CanvasTexture (zero external assets).
 */
export function createWoodTexture(
  baseHex: string,
  grainHex: string,
  seed: number,
  options?: { size?: number; strength?: number; horizontal?: boolean; repeat?: number }
): THREE.CanvasTexture {
  const size = options?.size ?? 256;
  const strength = options?.strength ?? 0.24;
  const horizontal = options?.horizontal ?? true;
  const repeat = options?.repeat ?? 1;

  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, size, size);

    const rand = mulberry32(seed);

    // Soft broad tonal bands
    for (let i = 0; i < 24; i++) {
      const pos = rand() * size;
      const thickness = 8 + rand() * 28;
      ctx.globalAlpha = strength * (0.12 + rand() * 0.25);
      ctx.fillStyle = grainHex;
      if (horizontal) {
        ctx.fillRect(0, pos, size, thickness);
      } else {
        ctx.fillRect(pos, 0, thickness, size);
      }
    }

    // Fine organic wood fibers
    ctx.strokeStyle = grainHex;
    for (let i = 0; i < 65; i++) {
      ctx.globalAlpha = strength * (0.14 + rand() * 0.32);
      ctx.lineWidth = 0.8 + rand() * 1.8;
      const base = rand() * size;
      const amp = 1.5 + rand() * 5.0;
      const freq = 0.01 + rand() * 0.025;
      const phase = rand() * Math.PI * 2;
      ctx.beginPath();
      for (let t = 0; t <= size; t += 8) {
        const offset = Math.sin(t * freq + phase) * amp;
        if (horizontal) {
          if (t === 0) ctx.moveTo(t, base + offset);
          else ctx.lineTo(t, base + offset);
        } else {
          if (t === 0) ctx.moveTo(base + offset, t);
          else ctx.lineTo(base + offset, t);
        }
      }
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.anisotropy = 4;
  return tex;
}

/**
 * Generates a warm radial-vignetted walnut tabletop texture matching Opening Atlas.
 */
export function createTabletopTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = '#291910';
    ctx.fillRect(0, 0, size, size);

    const rand = mulberry32(4049);

    // Subtle rich horizontal walnut planks & grain
    for (let i = 0; i < 110; i++) {
      const y = rand() * size;
      const amp = 1.5 + rand() * 5;
      const freq = 0.008 + rand() * 0.018;
      const phase = rand() * Math.PI * 2;
      ctx.strokeStyle = rand() > 0.4 ? '#180d07' : '#3d2517';
      ctx.globalAlpha = 0.14 + rand() * 0.22;
      ctx.lineWidth = 1 + rand() * 2.5;
      ctx.beginPath();
      for (let x = 0; x <= size; x += 12) {
        const dy = Math.sin(x * freq + phase) * amp;
        if (x === 0) ctx.moveTo(x, y + dy);
        else ctx.lineTo(x, y + dy);
      }
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // Gentle warm spotlight pool in center fading into espresso edges
    const grad = ctx.createRadialGradient(
      size * 0.48,
      size * 0.46,
      size * 0.08,
      size * 0.5,
      size * 0.5,
      size * 0.52
    );
    grad.addColorStop(0, 'rgba(130, 82, 48, 0.22)');
    grad.addColorStop(0.55, 'rgba(32, 18, 10, 0.10)');
    grad.addColorStop(1, 'rgba(10, 6, 4, 0.72)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Generates crisp serif italic coordinate decal textures for the walnut board frame.
 */
export function createCoordinateTexture(label: string): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.clearRect(0, 0, size, size);
    ctx.fillStyle = '#e7d5bc';
    ctx.font = 'italic 500 72px Georgia, "Times New Roman", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, size / 2, size / 2 + 4);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}
