import {
  SAND_MAX_HEIGHT,
  SAND_MIN_HEIGHT,
  SAND_SEGMENTS,
  TRAY_DEPTH,
  TRAY_WIDTH,
} from '../constants/sandtray';
import type { SculptTool, TrayShapeId } from '../types/sandtray';
import { clampToTrayShape, signedDistanceToTray } from './trayShape';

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
 * Clamp a world X/Z coordinate inside the active sand tray shape bounds.
 */
export function clampToTray(
  x: number,
  z: number,
  margin = 0,
  trayShape: TrayShapeId = 'rectangle'
): { x: number; z: number } {
  return clampToTrayShape(x, z, margin, trayShape);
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
 * Clamp a raw heightmap value to the visual rim taper near the wooden tray wall
 * so mountains never poke over the walls and placed objects sit flush on the sand.
 */
export function applyWallHeightCap(rawH: number, signedDist: number): number {
  const wallTaper = Math.min(1, Math.max(0, -signedDist / 0.85));
  const localMaxH = 0.72 + (SAND_MAX_HEIGHT - 0.72) * wallTaper;
  return Math.min(rawH, localMaxH);
}

/**
 * Sample the visual sand height at world (x, z), including the border wall taper
 * applied by SandMesh so objects near walls do not float above the visible surface.
 */
export function sampleVisualSandHeight(
  heightmap: Float32Array,
  worldX: number,
  worldZ: number,
  trayShape: TrayShapeId = 'rectangle'
): number {
  const rawH = sampleSandHeight(heightmap, worldX, worldZ);
  const sd = signedDistanceToTray(worldX, worldZ, trayShape);
  return applyWallHeightCap(rawH, sd);
}

export interface DirtyRegion {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

/**
 * Apply a sculpting brush to the heightmap at world (worldX, worldZ).
 * Returns the modified grid bounds if any vertex changed, or null otherwise.
 */
export function applyBrush(
  heightmap: Float32Array,
  worldX: number,
  worldZ: number,
  tool: SculptTool,
  radius: number,
  strength: number,
  trayShape: TrayShapeId = 'rectangle'
): DirtyRegion | null {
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

  if (minX > maxX || minZ > maxZ) return null;

  // For smooth tool: precompute brush-area mean + fast 7x7 separable Gaussian blur
  let brushMean = 0;
  let blurred: Float32Array | null = null;
  const boxW = maxX - minX + 1;
  const boxH = maxZ - minZ + 1;

  if (tool === 'smooth') {
    let meanSum = 0;
    let meanWeight = 0;
    const radiusSq = radius * radius;

    for (let iz = minZ; iz <= maxZ; iz++) {
      const vz = (iz / SAND_SEGMENTS - 0.5) * TRAY_DEPTH;
      const dz = vz - worldZ;
      for (let ix = minX; ix <= maxX; ix++) {
        const vx = (ix / SAND_SEGMENTS - 0.5) * TRAY_WIDTH;
        const dx = vx - worldX;
        const dSq = dx * dx + dz * dz;
        if (dSq >= radiusSq) continue;
        if (signedDistanceToTray(vx, vz, trayShape) > 0.1) continue;
        const w = 1 - Math.sqrt(dSq) / radius;
        meanSum += heightmap[iz * GRID_SIZE + ix] * (0.25 + 0.75 * w);
        meanWeight += 0.25 + 0.75 * w;
      }
    }
    brushMean = meanWeight > 0 ? meanSum / meanWeight : 0;

    // 7-tap Gaussian weights: [1, 6, 15, 20, 15, 6, 1] / 64
    const G_WEIGHTS = [1, 6, 15, 20, 15, 6, 1];
    const K = 3;
    const padMinZ = Math.max(0, minZ - K);
    const padMaxZ = Math.min(SAND_SEGMENTS, maxZ + K);
    const padH = padMaxZ - padMinZ + 1;

    // Pass 1: Horizontal blur for rows [padMinZ..padMaxZ], cols [minX..maxX]
    const horiz = new Float32Array(boxW * padH);
    for (let iz = padMinZ; iz <= padMaxZ; iz++) {
      const rowOffset = iz * GRID_SIZE;
      const outRow = (iz - padMinZ) * boxW;
      for (let ix = minX; ix <= maxX; ix++) {
        let s = 0;
        let wSum = 0;
        for (let k = -K; k <= K; k++) {
          const nx = ix + k;
          if (nx < 0 || nx > SAND_SEGMENTS) continue;
          const w = G_WEIGHTS[k + K];
          s += heightmap[rowOffset + nx] * w;
          wSum += w;
        }
        horiz[outRow + (ix - minX)] = s / wSum;
      }
    }

    // Pass 2: Vertical blur for rows [minZ..maxZ], cols [minX..maxX]
    blurred = new Float32Array(boxW * boxH);
    for (let iz = minZ; iz <= maxZ; iz++) {
      const outRow = (iz - minZ) * boxW;
      for (let ix = minX; ix <= maxX; ix++) {
        const lx = ix - minX;
        let s = 0;
        let wSum = 0;
        for (let k = -K; k <= K; k++) {
          const nz = iz + k;
          if (nz < padMinZ || nz > padMaxZ) continue;
          const w = G_WEIGHTS[k + K];
          s += horiz[(nz - padMinZ) * boxW + lx] * w;
          wSum += w;
        }
        blurred[outRow + lx] = s / wSum;
      }
    }
  }

  let modified = false;
  const deltaScale = 0.075 * strength;

  for (let iz = minZ; iz <= maxZ; iz++) {
    const vz = (iz / SAND_SEGMENTS - 0.5) * TRAY_DEPTH;
    const dz = vz - worldZ;

    for (let ix = minX; ix <= maxX; ix++) {
      const vx = (ix / SAND_SEGMENTS - 0.5) * TRAY_WIDTH;
      const dx = vx - worldX;
      const distSq = dx * dx + dz * dz;

      if (distSq >= radius * radius) continue;

      // Signed distance to active tray wall (negative inside, positive outside)
      const sd = signedDistanceToTray(vx, vz, trayShape);
      if (sd > 0.25) continue;

      const t = Math.sqrt(distSq) / radius;
      // Smooth cosine/cubic falloff
      const falloff = 0.5 * (1 + Math.cos(Math.PI * t));
      const distInsideWall = Math.max(0, -sd);
      const edgeFactor = Math.max(0.15, Math.min(1, distInsideWall / 0.38));

      const idx = iz * GRID_SIZE + ix;
      const current = heightmap[idx];
      let next = current;

      if (tool === 'raise') {
        next = current + falloff * deltaScale * edgeFactor;
      } else if (tool === 'dig') {
        next = current - falloff * deltaScale * edgeFactor;
      } else if (tool === 'smooth' && blurred) {
        const localBlur = blurred[(iz - minZ) * boxW + (ix - minX)];
        // Blend wide Gaussian smoothing with gentle palm-leveling toward brushMean
        const targetHeight = localBlur * 0.62 + brushMean * 0.38;
        const blend = Math.min(0.85, falloff * (0.24 + strength * 0.6));
        next = current + (targetHeight - current) * blend;
      }

      // Smoothly taper max height near tray rim so tall mountains never poke over the wooden wall
      const wallTaper = Math.min(1, Math.max(0, -sd / 0.85));
      const localMaxH = 0.72 + (SAND_MAX_HEIGHT - 0.72) * wallTaper;
      next = Math.max(SAND_MIN_HEIGHT, Math.min(localMaxH, next));
      if (Math.abs(next - current) > 1e-6) {
        heightmap[idx] = next;
        modified = true;
      }
    }
  }

  return modified ? { minX, maxX, minZ, maxZ } : null;
}

/**
 * Apply a Zen sand-rake stroke from (fromX, fromZ) to (toX, toZ) along direction (dirX, dirZ).
 * Carves smooth parallel grooves and raised ridges perpendicular to the drag direction,
 * matching a real wooden Zen garden rake.
 */
export function applyRake(
  heightmap: Float32Array,
  fromX: number,
  fromZ: number,
  toX: number,
  toZ: number,
  dirX: number,
  dirZ: number,
  grooves: number,
  strength: number,
  trayShape: TrayShapeId = 'rectangle'
): DirtyRegion | null {
  const halfW = TRAY_WIDTH / 2;
  const halfD = TRAY_DEPTH / 2;

  const numTines = Math.max(3, Math.min(5, Math.round(grooves)));
  const tineSpacing = 0.36;
  const halfWidth = (numTines * tineSpacing) * 0.5;
  const halfThick = 0.11;
  const amplitude = 0.044 + 0.062 * strength;
  const perpX = -dirZ;
  const perpZ = dirX;

  const segDist = Math.hypot(toX - fromX, toZ - fromZ);
  if (segDist < 1e-4) return null;

  const pad = halfWidth + halfThick + 0.1;
  const segMinX = Math.min(fromX, toX) - pad;
  const segMaxX = Math.max(fromX, toX) + pad;
  const segMinZ = Math.min(fromZ, toZ) - pad;
  const segMaxZ = Math.max(fromZ, toZ) + pad;

  const minX = Math.max(0, Math.floor(((segMinX + halfW) / TRAY_WIDTH) * SAND_SEGMENTS));
  const maxX = Math.min(SAND_SEGMENTS, Math.ceil(((segMaxX + halfW) / TRAY_WIDTH) * SAND_SEGMENTS));
  const minZ = Math.max(0, Math.floor(((segMinZ + halfD) / TRAY_DEPTH) * SAND_SEGMENTS));
  const maxZ = Math.min(SAND_SEGMENTS, Math.ceil(((segMaxZ + halfD) / TRAY_DEPTH) * SAND_SEGMENTS));
  if (minX > maxX || minZ > maxZ) return null;

  // Compute a smooth local baseline terrain surface over the rake footprint using a fast
  // separable blur (radius K=4 cells ≈ 1 tine wavelength). This erases previous micro-grooves
  // while preserving curved mountain peaks, slopes, and valleys without flat stair-stepping.
  const K = 4;
  const padMinX = Math.max(0, minX - K);
  const padMaxX = Math.min(SAND_SEGMENTS, maxX + K);
  const padMinZ = Math.max(0, minZ - K);
  const padMaxZ = Math.min(SAND_SEGMENTS, maxZ + K);
  const boxW = maxX - minX + 1;
  const boxH = maxZ - minZ + 1;
  const padH = padMaxZ - padMinZ + 1;

  const hBlur = new Float32Array(boxW * padH);
  for (let iz = padMinZ; iz <= padMaxZ; iz++) {
    const rowOffset = iz * GRID_SIZE;
    const dstRow = (iz - padMinZ) * boxW;
    for (let ix = minX; ix <= maxX; ix++) {
      let s = 0;
      let wSum = 0;
      for (let ox = -K; ox <= K; ox++) {
        const nx = ix + ox;
        if (nx < padMinX || nx > padMaxX) continue;
        const w = K + 1 - Math.abs(ox);
        s += heightmap[rowOffset + nx] * w;
        wSum += w;
      }
      hBlur[dstRow + (ix - minX)] = s / wSum;
    }
  }

  const localBase = new Float32Array(boxW * boxH);
  for (let iz = minZ; iz <= maxZ; iz++) {
    const dstRow = (iz - minZ) * boxW;
    for (let ix = minX; ix <= maxX; ix++) {
      const lx = ix - minX;
      let s = 0;
      let wSum = 0;
      for (let oz = -K; oz <= K; oz++) {
        const nz = iz + oz;
        if (nz < padMinZ || nz > padMaxZ) continue;
        const w = K + 1 - Math.abs(oz);
        s += hBlur[(nz - padMinZ) * boxW + lx] * w;
        wSum += w;
      }
      localBase[dstRow + lx] = s / wSum;
    }
  }

  const stepX = TRAY_WIDTH / SAND_SEGMENTS;
  const stepZ = TRAY_DEPTH / SAND_SEGMENTS;

  let dirtyMinX = SAND_SEGMENTS;
  let dirtyMaxX = 0;
  let dirtyMinZ = SAND_SEGMENTS;
  let dirtyMaxZ = 0;
  let modified = false;

  for (let iz = minZ; iz <= maxZ; iz++) {
    const vz = (iz / SAND_SEGMENTS - 0.5) * TRAY_DEPTH;
    const dz = vz - fromZ;
    const rowOffset = iz * GRID_SIZE;
    const localRow = (iz - minZ) * boxW;

    for (let ix = minX; ix <= maxX; ix++) {
      const vx = (ix / SAND_SEGMENTS - 0.5) * TRAY_WIDTH;
      const dx = vx - fromX;

      const proj = dx * dirX + dz * dirZ;
      const dEnd = proj < 0 ? -proj : proj > segDist ? proj - segDist : 0;
      if (dEnd >= halfThick) continue;

      const across = dx * perpX + dz * perpZ;
      const absAcross = Math.abs(across);
      if (absAcross >= halfWidth) continue;

      const sd = signedDistanceToTray(vx, vz, trayShape);
      if (sd > 0.22) continue;

      // Smooth cap falloff past the start/end of the swept segment
      const alongFalloff = dEnd <= 0 ? 1 : 0.5 * (1 + Math.cos((Math.PI * dEnd) / halfThick));
      // Smoothstep edge fade on the outer rim so grooves blend organically into mountain slopes
      const edgeRatio = Math.min(1, Math.max(0, (halfWidth - absAcross) / (tineSpacing * 0.45)));
      const edgeFade = edgeRatio * edgeRatio * (3 - 2 * edgeRatio);

      // Estimate local terrain slope from smooth baseline so steep mountains get natural, non-jagged grooves
      const lx = ix - minX;
      const lz = iz - minZ;
      const bL = localBase[localRow + Math.max(0, lx - 1)];
      const bR = localBase[localRow + Math.min(boxW - 1, lx + 1)];
      const bU = localBase[Math.max(0, lz - 1) * boxW + lx];
      const bD = localBase[Math.min(boxH - 1, lz + 1) * boxW + lx];
      const slopeX = (bR - bL) / (Math.max(1, Math.min(boxW - 1, lx + 1) - Math.max(0, lx - 1)) * stepX);
      const slopeZ = (bD - bU) / (Math.max(1, Math.min(boxH - 1, lz + 1) - Math.max(0, lz - 1)) * stepZ);
      const slopeMag = Math.hypot(slopeX, slopeZ);
      const slopeDamp = 1 / (1 + slopeMag * 0.45);

      // Parallel sinusoidal tine grooves (-1) and sand ridges (+1) draped over the local terrain surface
      const u = (across + halfWidth) / tineSpacing;
      const wave = Math.cos(u * Math.PI * 2);

      const wallEdgeFactor = Math.max(0.2, Math.min(1, Math.max(0, -sd) / 0.35));
      const baseH = localBase[localRow + lx];
      const targetH = baseH + wave * amplitude * slopeDamp * edgeFade * wallEdgeFactor;

      const idx = rowOffset + ix;
      const current = heightmap[idx];
      const blend = Math.min(0.88, alongFalloff * (0.48 + 0.4 * strength) * (0.35 + 0.65 * edgeFade));
      let next = current + (targetH - current) * blend;

      const wallTaper = Math.min(1, Math.max(0, -sd / 0.85));
      const localMaxH = 0.72 + (SAND_MAX_HEIGHT - 0.72) * wallTaper;
      next = Math.max(SAND_MIN_HEIGHT, Math.min(localMaxH, next));

      if (Math.abs(next - current) > 1e-6) {
        heightmap[idx] = next;
        modified = true;
        if (ix < dirtyMinX) dirtyMinX = ix;
        if (ix > dirtyMaxX) dirtyMaxX = ix;
        if (iz < dirtyMinZ) dirtyMinZ = iz;
        if (iz > dirtyMaxZ) dirtyMaxZ = iz;
      }
    }
  }

  return modified
    ? { minX: dirtyMinX, maxX: dirtyMaxX, minZ: dirtyMinZ, maxZ: dirtyMaxZ }
    : null;
}
