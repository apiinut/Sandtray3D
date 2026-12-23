import * as THREE from 'three';
import { SAND_THEMES } from '../data/catalog';
import type { SandThemeId } from '../types/sandtray';

export interface SandTextures {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

function createTileableNoise(gridSize: number, seedStart: number): Float32Array {
  const table = new Float32Array(gridSize * gridSize);
  let seed = seedStart;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < table.length; i++) {
    table[i] = rand();
  }
  return table;
}

function sampleTileableNoise(
  table: Float32Array,
  gridSize: number,
  u: number,
  v: number
): number {
  const gx = u * gridSize;
  const gy = v * gridSize;
  const x0 = Math.floor(gx) % gridSize;
  const y0 = Math.floor(gy) % gridSize;
  const x1 = (x0 + 1) % gridSize;
  const y1 = (y0 + 1) % gridSize;

  const fx = gx - Math.floor(gx);
  const fy = gy - Math.floor(gy);
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);

  const n00 = table[y0 * gridSize + x0];
  const n10 = table[y0 * gridSize + x1];
  const n01 = table[y1 * gridSize + x0];
  const n11 = table[y1 * gridSize + x1];

  const nx0 = n00 + (n10 - n00) * sx;
  const nx1 = n01 + (n11 - n01) * sx;
  return nx0 + (nx1 - nx0) * sy;
}

/**
 * Generates ultra-fine, silky beach-sand textures:
 * - Soft, powdery albedo with subtle organic warmth (no harsh static or repeating stripes)
 * - Softly pre-smoothed micro-grain normal map for realistic fine-sand light catch
 * - Subtle roughness variation with faint sunlit quartz micro-sparkles
 */
export function createSandTextures(themeId: SandThemeId = 'natural'): SandTextures {
  const theme = SAND_THEMES[themeId];
  const [baseR, baseG, baseB] = theme.baseRGB;
  const spread = theme.grainSpread;
  const size = 512;

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d')!;
  const colorImg = cCtx.createImageData(size, size);

  const normalCanvas = document.createElement('canvas');
  normalCanvas.width = size;
  normalCanvas.height = size;
  const nCtx = normalCanvas.getContext('2d')!;
  const normalImg = nCtx.createImageData(size, size);

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;
  const roughImg = rCtx.createImageData(size, size);

  // Soft multi-scale organic clouds (no artificial stripes)
  const softCloud = createTileableNoise(8, 107);
  const midCloud = createTileableNoise(24, 311);
  const microClump = createTileableNoise(96, 733);

  const rawHeight = new Float32Array(size * size);

  let seed = 7717;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const idx = y * size + x;
      const px = idx * 4;

      const c1 = sampleTileableNoise(softCloud, 8, u, v);
      const c2 = sampleTileableNoise(midCloud, 24, u, v);
      const c3 = sampleTileableNoise(microClump, 96, u, v);

      // Triangular-distributed fine grain (concentrated near center = silky, not harsh)
      const g1 = rand();
      const g2 = rand();
      const g3 = rand();
      const fineGrain = (g1 + g2 + g3) / 3;

      rawHeight[idx] = fineGrain * 0.48 + c3 * 0.34 + c2 * 0.18;

      // Gentle, natural beach-sand color variation
      const shift =
        (c1 - 0.5) * 7 +
        (c2 - 0.5) * 6 +
        (c3 - 0.5) * 5 +
        (fineGrain - 0.5) * spread;

      let r = baseR + shift;
      let g = baseG + shift * 0.96;
      let b = baseB + shift * 0.9;

      // Very subtle sunlit quartz micro-glints & faint warm mineral flecks
      let roughness = theme.roughness + (fineGrain - 0.5) * 0.06;
      if (g1 > 0.985) {
        const glint = themeId === 'snow' ? 18 : 12;
        r += glint;
        g += glint;
        b += glint * 0.95;
        roughness = themeId === 'snow' ? 0.32 : 0.48;
      } else if (g1 < 0.018 && themeId !== 'snow') {
        r -= 11;
        g -= 11;
        b -= 10;
      }

      colorImg.data[px] = Math.max(0, Math.min(255, r));
      colorImg.data[px + 1] = Math.max(0, Math.min(255, g));
      colorImg.data[px + 2] = Math.max(0, Math.min(255, b));
      colorImg.data[px + 3] = 255;

      const roughByte = Math.max(0, Math.min(255, Math.round(roughness * 255)));
      roughImg.data[px] = roughByte;
      roughImg.data[px + 1] = roughByte;
      roughImg.data[px + 2] = roughByte;
      roughImg.data[px + 3] = 255;
    }
  }

  // Soft 3x3 Gaussian blur on heightfield before normal calculation to eliminate harsh pixelated noise
  const smoothHeight = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    const ym1 = (y + size - 1) % size;
    const yp1 = (y + 1) % size;
    for (let x = 0; x < size; x++) {
      const xm1 = (x + size - 1) % size;
      const xp1 = (x + 1) % size;
      smoothHeight[y * size + x] =
        (rawHeight[ym1 * size + xm1] +
          2 * rawHeight[ym1 * size + x] +
          rawHeight[ym1 * size + xp1] +
          2 * rawHeight[y * size + xm1] +
          4 * rawHeight[y * size + x] +
          2 * rawHeight[y * size + xp1] +
          rawHeight[yp1 * size + xm1] +
          2 * rawHeight[yp1 * size + x] +
          rawHeight[yp1 * size + xp1]) /
        16;
    }
  }

  // Gentle Sobel normal map for soft, fine powdery beach sand
  const normalStrength = themeId === 'snow' ? 0.85 : themeId === 'earth' ? 1.6 : 1.15;
  for (let y = 0; y < size; y++) {
    const ym1 = (y + size - 1) % size;
    const yp1 = (y + 1) % size;
    for (let x = 0; x < size; x++) {
      const xm1 = (x + size - 1) % size;
      const xp1 = (x + 1) % size;

      const tl = smoothHeight[ym1 * size + xm1];
      const t = smoothHeight[ym1 * size + x];
      const tr = smoothHeight[ym1 * size + xp1];
      const l = smoothHeight[y * size + xm1];
      const rVal = smoothHeight[y * size + xp1];
      const bl = smoothHeight[yp1 * size + xm1];
      const bVal = smoothHeight[yp1 * size + x];
      const br = smoothHeight[yp1 * size + xp1];

      const dx = (tr + 2 * rVal + br - (tl + 2 * l + bl)) * normalStrength;
      const dy = (bl + 2 * bVal + br - (tl + 2 * t + tr)) * normalStrength;
      const dz = 1.0;

      const invLen = 1 / Math.sqrt(dx * dx + dy * dy + dz * dz);
      const nx = -dx * invLen;
      const ny = -dy * invLen;
      const nz = dz * invLen;

      const px = (y * size + x) * 4;
      normalImg.data[px] = Math.round((nx * 0.5 + 0.5) * 255);
      normalImg.data[px + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      normalImg.data[px + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      normalImg.data[px + 3] = 255;
    }
  }

  cCtx.putImageData(colorImg, 0, 0);
  nCtx.putImageData(normalImg, 0, 0);
  rCtx.putImageData(roughImg, 0, 0);

  const configureTex = (canvas: HTMLCanvasElement, isColor: boolean) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    // Higher repeat keeps grains ultra-fine like beach sand
    tex.repeat.set(14, 10);
    tex.anisotropy = 8;
    if (isColor) {
      tex.colorSpace = THREE.SRGBColorSpace;
    }
    tex.needsUpdate = true;
    return tex;
  };

  return {
    map: configureTex(colorCanvas, true),
    normalMap: configureTex(normalCanvas, false),
    roughnessMap: configureTex(roughCanvas, false),
  };
}
