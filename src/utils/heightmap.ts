import {
  SAND_MAX_HEIGHT,
  SAND_MIN_HEIGHT,
  SAND_SEGMENTS,
  TRAY_DEPTH,
  TRAY_WIDTH,
} from '../constants/sandtray';
import type { SculptTool } from '../types/sandtray';

export const GRID_SIZE = SAND_SEGMENTS + 1;

/**
 * Create a fresh heightmap with very subtle natural micro-undulation
 * so the sand feels organic right away while remaining nearly flat (~0).
 */
export function createInitialHeightmap(): Float32Array {
  const data = new Float32Array(GRID_SIZE * GRID_SIZE);
  resetHeightmap(data);
  return data;
}

export function resetHeightmap(heightmap: Float32Array): void {
  for (let iz = 0; iz < GRID_SIZE; iz++) {
    const v = iz / SAND_SEGMENTS;
    for (let ix = 0; ix < GRID_SIZE; ix++) {
      const u = ix / SAND_SEGMENTS;
      // Gentle organic ripple (~±0.015)
      const ripple =
        Math.sin(u * Math.PI * 3.0) * Math.cos(v * Math.PI * 2.0) * 0.012 +
        Math.sin((u + v) * Math.PI * 5.0) * 0.006;
      heightmap[iz * GRID_SIZE + ix] = ripple;
    }
  }
}

/**
 * Clamp a world X/Z coordinate inside the sand tray bounds.
 */
export function clampToTray(x: number, z: number, margin = 0): { x: number; z: number } {
  const halfW = TRAY_WIDTH / 2 - margin;
  const halfD = TRAY_DEPTH / 2 - margin;
  return {
    x: Math.max(-halfW, Math.min(halfW, x)),
    z: Math.max(-halfD, Math.min(halfD, z)),
  };
}

/**
 * Sample the sand height at any world (x, z) using bilinear interpolation.
 */
export function sampleSandHeight(heightmap: Float32Array, worldX: number, worldZ: number): number {
  const u = (worldX / TRAY_WIDTH + 0.5) * SAND_SEGMENTS;
  const v = (worldZ / TRAY_DEPTH + 0.5) * SAND_SEGMENTS;

  const gx = Math.max(0, Math.min(SAND_SEGMENTS, u));
  const gz = Math.max(0, Math.min(SAND_SEGMENTS, v));

  const x0 = Math.floor(gx);
  const z0 = Math.floor(gz);
  const x1 = Math.min(SAND_SEGMENTS, x0 + 1);
  const z1 = Math.min(SAND_SEGMENTS, z0 + 1);

  const fx = gx - x0;
  const fz = gz - z0;

  const h00 = heightmap[z0 * GRID_SIZE + x0];
  const h10 = heightmap[z0 * GRID_SIZE + x1];
  const h01 = heightmap[z1 * GRID_SIZE + x0];
  const h11 = heightmap[z1 * GRID_SIZE + x1];

  const h0 = h00 + (h10 - h00) * fx;
  const h1 = h01 + (h11 - h01) * fx;
  return h0 + (h1 - h0) * fz;
}

/**
 * Apply a sculpting brush to the heightmap at world (worldX, worldZ).
 * Returns true if any vertex changed.
 */
export function applyBrush(
  heightmap: Float32Array,
  worldX: number,
  worldZ: number,
  tool: SculptTool,
  radius: number,
  strength: number
): boolean {
  const halfW = TRAY_WIDTH / 2;
  const halfD = TRAY_DEPTH / 2;

  const minX = Math.max(0, Math.floor(((worldX - radius + halfW) / TRAY_WIDTH) * SAND_SEGMENTS));
  const maxX = Math.min(
    SAND_SEGMENTS,
    Math.ceil(((worldX + radius + halfW) / TRAY_WIDTH) * SAND_SEGMENTS)
  );
  const minZ = Math.max(0, Math.floor(((worldZ - radius + halfD) / TRAY_DEPTH) * SAND_SEGMENTS));
  const maxZ = Math.min(
    SAND_SEGMENTS,
    Math.ceil(((worldZ + radius + halfD) / TRAY_DEPTH) * SAND_SEGMENTS)
  );

  if (minX > maxX || minZ > maxZ) return false;

  // For smooth tool, read from a local snapshot so smoothing is isotropic
  let snapshot: Float32Array | null = null;
  if (tool === 'smooth') {
    snapshot = new Float32Array(heightmap);
  }

  let modified = false;
  const deltaScale = 0.055 * strength;

  for (let iz = minZ; iz <= maxZ; iz++) {
    const vz = (iz / SAND_SEGMENTS - 0.5) * TRAY_DEPTH;
    const dz = vz - worldZ;
    // Soft edge damping near tray border so sand meets walls neatly
    const edgeZ = Math.min(halfD - Math.abs(vz), 0.35) / 0.35;

    for (let ix = minX; ix <= maxX; ix++) {
      const vx = (ix / SAND_SEGMENTS - 0.5) * TRAY_WIDTH;
      const dx = vx - worldX;
      const distSq = dx * dx + dz * dz;

      if (distSq >= radius * radius) continue;

      const t = Math.sqrt(distSq) / radius;
      // Smooth cosine/cubic falloff
      const falloff = 0.5 * (1 + Math.cos(Math.PI * t));
      const edgeX = Math.min(halfW - Math.abs(vx), 0.35) / 0.35;
      const edgeFactor = Math.max(0.15, Math.min(edgeX, edgeZ));

      const idx = iz * GRID_SIZE + ix;
      const current = heightmap[idx];
      let next = current;

      if (tool === 'raise') {
        next = current + falloff * deltaScale * edgeFactor;
      } else if (tool === 'dig') {
        next = current - falloff * deltaScale * edgeFactor;
      } else if (tool === 'smooth' && snapshot) {
        let sum = 0;
        let count = 0;
        for (let oz = -1; oz <= 1; oz++) {
          const nz = iz + oz;
          if (nz < 0 || nz > SAND_SEGMENTS) continue;
          for (let ox = -1; ox <= 1; ox++) {
            const nx = ix + ox;
            if (nx < 0 || nx > SAND_SEGMENTS) continue;
            sum += snapshot[nz * GRID_SIZE + nx];
            count++;
          }
        }
        const avg = sum / count;
        const blend = Math.min(0.65, falloff * strength * 0.45);
        next = current + (avg - current) * blend;
      }

      next = Math.max(SAND_MIN_HEIGHT, Math.min(SAND_MAX_HEIGHT, next));
      if (Math.abs(next - current) > 1e-6) {
        heightmap[idx] = next;
        modified = true;
      }
    }
  }

  return modified;
}
