import {
  SAND_SEGMENTS,
  TRAY_DEPTH,
  TRAY_WIDTH,
  WATER_LEVEL,
} from '../constants/sandtray';
import type { TrayShapeId } from '../types/sandtray';
import { GRID_SIZE } from './heightmap';
import { signedDistanceToTray } from './trayShape';

/** Sentinel value meaning a grid cell is dry (no water). */
export const NO_WATER = 99;

// Reusable BFS scratch buffers to avoid allocating 16,641-element typed arrays on every sculpt/click
const BFS_QUEUE = new Int32Array(GRID_SIZE * GRID_SIZE);
const BFS_VISITED = new Uint8Array(GRID_SIZE * GRID_SIZE);

export function createEmptyWaterMap(): Float32Array {
  const arr = new Float32Array(GRID_SIZE * GRID_SIZE);
  arr.fill(NO_WATER);
  return arr;
}

export function clearWaterMap(waterMap: Float32Array): void {
  waterMap.fill(NO_WATER);
}

export function hasAnyWater(waterMap: Float32Array): boolean {
  for (let i = 0; i < waterMap.length; i++) {
    if (waterMap[i] < NO_WATER - 1) return true;
  }
  return false;
}

function worldToGrid(worldX: number, worldZ: number): { ix: number; iz: number } {
  const ix = Math.max(
    0,
    Math.min(SAND_SEGMENTS, Math.round((worldX / TRAY_WIDTH + 0.5) * SAND_SEGMENTS))
  );
  const iz = Math.max(
    0,
    Math.min(SAND_SEGMENTS, Math.round((worldZ / TRAY_DEPTH + 0.5) * SAND_SEGMENTS))
  );
  return { ix, iz };
}

function gridToWorld(ix: number, iz: number): { x: number; z: number } {
  return {
    x: (ix / SAND_SEGMENTS - 0.5) * TRAY_WIDTH,
    z: (iz / SAND_SEGMENTS - 0.5) * TRAY_DEPTH,
  };
}

export type WaterToggleResult = 'filled' | 'drained' | 'too_shallow';

/**
 * Click inside a dry dug hole -> flood-fill ONLY that connected basin with water.
 * Click inside a filled basin -> drain ONLY that connected basin.
 * Click on flat sand/hills -> returns 'too_shallow' without flooding the tray.
 */
export function toggleWaterAtPoint(
  heightmap: Float32Array,
  waterMap: Float32Array,
  worldX: number,
  worldZ: number,
  trayShape: TrayShapeId
): WaterToggleResult {
  const { ix: cx, iz: cz } = worldToGrid(worldX, worldZ);

  // 1. Check if the clicked cell (or immediate 3x3) already has water -> drain ONLY this lake
  let wetSeedIdx = -1;
  for (let oz = -1; oz <= 1 && wetSeedIdx === -1; oz++) {
    const nz = cz + oz;
    if (nz < 0 || nz > SAND_SEGMENTS) continue;
    for (let ox = -1; ox <= 1; ox++) {
      const nx = cx + ox;
      if (nx < 0 || nx > SAND_SEGMENTS) continue;
      const idx = nz * GRID_SIZE + nx;
      if (waterMap[idx] < NO_WATER - 1) {
        wetSeedIdx = idx;
        break;
      }
    }
  }

  if (wetSeedIdx !== -1) {
    let head = 0;
    let tail = 0;
    waterMap[wetSeedIdx] = NO_WATER;
    BFS_QUEUE[tail++] = wetSeedIdx;

    while (head < tail) {
      const cur = BFS_QUEUE[head++];
      const curX = cur % GRID_SIZE;
      const curZ = (cur - curX) / GRID_SIZE;

      if (curX > 0) {
        const n = cur - 1;
        if (waterMap[n] < NO_WATER - 1) {
          waterMap[n] = NO_WATER;
          BFS_QUEUE[tail++] = n;
        }
      }
      if (curX < SAND_SEGMENTS) {
        const n = cur + 1;
        if (waterMap[n] < NO_WATER - 1) {
          waterMap[n] = NO_WATER;
          BFS_QUEUE[tail++] = n;
        }
      }
      if (curZ > 0) {
        const n = cur - GRID_SIZE;
        if (waterMap[n] < NO_WATER - 1) {
          waterMap[n] = NO_WATER;
          BFS_QUEUE[tail++] = n;
        }
      }
      if (curZ < SAND_SEGMENTS) {
        const n = cur + GRID_SIZE;
        if (waterMap[n] < NO_WATER - 1) {
          waterMap[n] = NO_WATER;
          BFS_QUEUE[tail++] = n;
        }
      }
    }
    return 'drained';
  }

  // 2. Otherwise find the deepest point in a small 5x5 neighborhood around the click
  let bestIdx = cz * GRID_SIZE + cx;
  let minH = heightmap[bestIdx];
  for (let oz = -2; oz <= 2; oz++) {
    const nz = cz + oz;
    if (nz < 0 || nz > SAND_SEGMENTS) continue;
    for (let ox = -2; ox <= 2; ox++) {
      const nx = cx + ox;
      if (nx < 0 || nx > SAND_SEGMENTS) continue;
      const pos = gridToWorld(nx, nz);
      if (signedDistanceToTray(pos.x, pos.z, trayShape) > 0.05) continue;
      const idx = nz * GRID_SIZE + nx;
      if (heightmap[idx] < minH) {
        minH = heightmap[idx];
        bestIdx = idx;
      }
    }
  }

  // Flat sand ripples reach around -0.018; require an actual dug basin (< -0.045)
  if (minH >= -0.045) {
    return 'too_shallow';
  }

  // Deep hole -> classic WATER_LEVEL (-0.15); shallower hole -> neatly below flat ground (-0.04)
  const fillLevel = minH <= -0.22 ? WATER_LEVEL : Math.min(-0.04, minH + 0.09);

  BFS_VISITED.fill(0);
  let head = 0;
  let tail = 0;

  BFS_VISITED[bestIdx] = 1;
  waterMap[bestIdx] = fillLevel;
  BFS_QUEUE[tail++] = bestIdx;

  while (head < tail) {
    const cur = BFS_QUEUE[head++];
    const curX = cur % GRID_SIZE;
    const curZ = (cur - curX) / GRID_SIZE;

    const tryVisit = (nx: number, nz: number) => {
      const n = nz * GRID_SIZE + nx;
      if (BFS_VISITED[n]) return;
      if (heightmap[n] >= fillLevel) return;
      const pos = gridToWorld(nx, nz);
      if (signedDistanceToTray(pos.x, pos.z, trayShape) > 0.14) return;
      BFS_VISITED[n] = 1;
      waterMap[n] = fillLevel;
      BFS_QUEUE[tail++] = n;
    };

    if (curX > 0) tryVisit(curX - 1, curZ);
    if (curX < SAND_SEGMENTS) tryVisit(curX + 1, curZ);
    if (curZ > 0) tryVisit(curX, curZ - 1);
    if (curZ < SAND_SEGMENTS) tryVisit(curX, curZ + 1);
  }

  return 'filled';
}

/**
 * Keep existing localized lakes consistent after sculpting or changing tray shape:
 * - Cells raised above their water level dry out (creating islands/banks).
 * - Cells dug adjacent to an existing lake below its water level naturally fill from that lake.
 */
export function syncWaterWithTerrain(
  heightmap: Float32Array,
  waterMap: Float32Array,
  trayShape: TrayShapeId
): boolean {
  // Fast exit: avoid allocating BFS queue and scanning SDFs when the tray is dry
  if (!hasAnyWater(waterMap)) return false;

  let changed = false;
  let head = 0;
  let tail = 0;

  for (let iz = 0; iz <= SAND_SEGMENTS; iz++) {
    const wz = (iz / SAND_SEGMENTS - 0.5) * TRAY_DEPTH;
    for (let ix = 0; ix <= SAND_SEGMENTS; ix++) {
      const idx = iz * GRID_SIZE + ix;
      const wl = waterMap[idx];
      if (wl >= NO_WATER - 1) continue;

      const wx = (ix / SAND_SEGMENTS - 0.5) * TRAY_WIDTH;
      if (heightmap[idx] >= wl || signedDistanceToTray(wx, wz, trayShape) > 0.14) {
        waterMap[idx] = NO_WATER;
        changed = true;
      } else {
        BFS_QUEUE[tail++] = idx;
      }
    }
  }

  // Spread existing lakes into newly dug directly-connected cells
  while (head < tail) {
    const cur = BFS_QUEUE[head++];
    const wl = waterMap[cur];
    const curX = cur % GRID_SIZE;
    const curZ = (cur - curX) / GRID_SIZE;

    const spread = (nx: number, nz: number) => {
      const n = nz * GRID_SIZE + nx;
      if (waterMap[n] < NO_WATER - 1) return;
      if (heightmap[n] >= wl) return;
      const pos = gridToWorld(nx, nz);
      if (signedDistanceToTray(pos.x, pos.z, trayShape) > 0.14) return;
      waterMap[n] = wl;
      changed = true;
      BFS_QUEUE[tail++] = n;
    };

    if (curX > 0) spread(curX - 1, curZ);
    if (curX < SAND_SEGMENTS) spread(curX + 1, curZ);
    if (curZ > 0) spread(curX, curZ - 1);
    if (curZ < SAND_SEGMENTS) spread(curX, curZ + 1);
  }

  return changed;
}
