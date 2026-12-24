import * as THREE from 'three';
import {
  STANDARD_TRAY_WALL_HEIGHT,
  TRAY_FLOOR_Y,
  TRAY_WALL_HEIGHT,
  TRAY_WALL_THICKNESS,
} from '../constants/sandtray';
import type { CatalogItem, PlacedObject, TrayShapeId } from '../types/sandtray';
import { sampleVisualSandHeight } from './heightmap';
import { clampBoxToTrayShape, signedDistanceToTray } from './trayShape';

export const PLAY_AREA_HALF_W = 16;
export const PLAY_AREA_HALF_D = 13;
export const TABLETOP_Y = TRAY_FLOOR_Y - 0.17;

export interface ModelBounds {
  width: number;
  height: number;
  depth: number;
}

export interface RotatedExtents {
  halfX: number;
  halfZ: number;
  height: number;
  offsetX: number;
  offsetZ: number;
  /** World Y of the object's geometric center relative to bottomY (= height / 2). */
  centerY: number;
  /** Unscaled local Y of the object's geometric center (= bounds.height / 2). */
  localCenterY: number;
  /** Legacy alias kept for compatibility. */
  liftY: number;
}

export interface ObjectWorldBox {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  bottomY: number;
  topY: number;
  sandY: number;
  supportY: number;
  isStacked: boolean;
  extents: RotatedExtents;
}

const boundsRegistry = new Map<string, ModelBounds>();
const boundsListeners = new Set<() => void>();

export function registerModelBounds(catalogId: string, bounds: ModelBounds): void {
  const prev = boundsRegistry.get(catalogId);
  if (
    prev &&
    Math.abs(prev.width - bounds.width) < 0.005 &&
    Math.abs(prev.height - bounds.height) < 0.005 &&
    Math.abs(prev.depth - bounds.depth) < 0.005
  ) {
    return;
  }
  boundsRegistry.set(catalogId, {
    width: Math.max(0.12, bounds.width),
    height: Math.max(0.1, bounds.height),
    depth: Math.max(0.12, bounds.depth),
  });
  for (const fn of boundsListeners) {
    fn();
  }
}

export function subscribeModelBounds(listener: () => void): () => void {
  boundsListeners.add(listener);
  return () => {
    boundsListeners.delete(listener);
  };
}

export function getModelBounds(catalogId: string, catalogItem?: CatalogItem): ModelBounds {
  const registered = boundsRegistry.get(catalogId);
  if (registered) return registered;
  const sf = catalogItem?.sizeFactor ?? 1;
  return {
    width: 0.65 * sf,
    height: 0.9 * sf,
    depth: 0.65 * sf,
  };
}

const _euler = new THREE.Euler();
const _quat = new THREE.Quaternion();
const _vec = new THREE.Vector3();

/**
 * Compute world-aligned extents of a model box centered at its geometric center
 * [-w/2..w/2, -h/2..h/2, -d/2..d/2], scaled by `scale` and rotated by Euler (rotX, rotY, rotZ).
 * Because rotation is around the exact center of the object, offsetX = offsetZ = 0 and
 * the object spins smoothly in place without drifting sideways.
 */
export function computeRotatedExtents(
  bounds: ModelBounds,
  scale: number,
  rotX = 0,
  rotY = 0,
  rotZ = 0
): RotatedExtents {
  const hw = (bounds.width * scale) / 2;
  const hh = (bounds.height * scale) / 2;
  const hd = (bounds.depth * scale) / 2;
  const localCenterY = bounds.height / 2;

  // Fast path when only rotating around Y
  if (Math.abs(rotX) < 1e-5 && Math.abs(rotZ) < 1e-5) {
    const c = Math.abs(Math.cos(rotY));
    const s = Math.abs(Math.sin(rotY));
    return {
      halfX: hw * c + hd * s,
      halfZ: hw * s + hd * c,
      height: hh * 2,
      offsetX: 0,
      offsetZ: 0,
      centerY: hh,
      localCenterY,
      liftY: 0,
    };
  }

  _euler.set(rotX, rotY, rotZ, 'XYZ');
  _quat.setFromEuler(_euler);

  let maxX = 0;
  let maxY = 0;
  let maxZ = 0;

  const xs = [-hw, hw];
  const ys = [-hh, hh];
  const zs = [-hd, hd];

  for (let ix = 0; ix < 2; ix++) {
    for (let iy = 0; iy < 2; iy++) {
      for (let iz = 0; iz < 2; iz++) {
        _vec.set(xs[ix], ys[iy], zs[iz]).applyQuaternion(_quat);
        const ax = Math.abs(_vec.x);
        const ay = Math.abs(_vec.y);
        const az = Math.abs(_vec.z);
        if (ax > maxX) maxX = ax;
        if (ay > maxY) maxY = ay;
        if (az > maxZ) maxZ = az;
      }
    }
  }

  return {
    halfX: maxX,
    halfZ: maxZ,
    height: maxY * 2,
    offsetX: 0,
    offsetZ: 0,
    centerY: maxY,
    localCenterY,
    liftY: maxY - hh,
  };
}

export function getObjectExtents(
  obj: Pick<PlacedObject, 'catalogId' | 'scale' | 'rotationX' | 'rotationY' | 'rotationZ'>,
  catalogMap: Map<string, CatalogItem>
): RotatedExtents {
  const bounds = getModelBounds(obj.catalogId, catalogMap.get(obj.catalogId));
  return computeRotatedExtents(
    bounds,
    obj.scale,
    obj.rotationX ?? 0,
    obj.rotationY,
    obj.rotationZ ?? 0
  );
}

/**
 * Sample the physical resting surface Y at any (x, z):
 * - Inside the tray: visual sand height
 * - On top of the wooden rim: rim top Y
 * - Outside the tray: studio tabletop Y
 */
export function sampleSurfaceHeight(
  heightmap: Float32Array,
  x: number,
  z: number,
  trayShape: TrayShapeId
): number {
  const sd = signedDistanceToTray(x, z, trayShape);
  if (sd <= 0.01) {
    return sampleVisualSandHeight(heightmap, x, z, trayShape);
  }
  if (sd <= TRAY_WALL_THICKNESS + 0.05) {
    const wallHeight = trayShape === 'standard' ? STANDARD_TRAY_WALL_HEIGHT : TRAY_WALL_HEIGHT;
    return TRAY_FLOOR_Y + wallHeight + 0.055;
  }
  return TABLETOP_Y;
}

/**
 * Clamp an object's (x, z) inside the full tabletop play area (allowing placement
 * inside the tray, on the wooden rim, or outside on the tabletop).
 */
export function clampObjectToPlayArea(
  x: number,
  z: number,
  extents: RotatedExtents
): { x: number; z: number } {
  const hw = Math.max(1, PLAY_AREA_HALF_W - extents.halfX);
  const hd = Math.max(1, PLAY_AREA_HALF_D - extents.halfZ);
  const cx = Math.max(-hw, Math.min(hw, x + extents.offsetX));
  const cz = Math.max(-hd, Math.min(hd, z + extents.offsetZ));
  return {
    x: cx - extents.offsetX,
    z: cz - extents.offsetZ,
  };
}

/**
 * Clamp an object's (x, z) so its rotated outer surface sits flush inside the tray rim.
 */
export function clampObjectToTray(
  x: number,
  z: number,
  extents: RotatedExtents,
  trayShape: TrayShapeId
): { x: number; z: number } {
  const clampedCenter = clampBoxToTrayShape(
    x + extents.offsetX,
    z + extents.offsetZ,
    extents.halfX,
    extents.halfZ,
    trayShape
  );
  return {
    x: clampedCenter.x - extents.offsetX,
    z: clampedCenter.z - extents.offsetZ,
  };
}

const XZ_TOUCH_EPS = 0.004;

function xzOverlaps(
  aMinX: number,
  aMaxX: number,
  aMinZ: number,
  aMaxZ: number,
  bMinX: number,
  bMaxX: number,
  bMinZ: number,
  bMaxZ: number
): boolean {
  return (
    aMinX < bMaxX - XZ_TOUCH_EPS &&
    aMaxX > bMinX + XZ_TOUCH_EPS &&
    aMinZ < bMaxZ - XZ_TOUCH_EPS &&
    aMaxZ > bMinZ + XZ_TOUCH_EPS
  );
}

/**
 * Compute world-space bounding boxes and stacking support heights for all placed objects.
 * Objects earlier in the array act as lower support surfaces when another object overlaps
 * horizontally above them; when an object rests on another object, it cannot sink below
 * the supporting object's top surface.
 */
export function computeWorldBoxes(
  objects: PlacedObject[],
  heightmap: Float32Array,
  trayShape: TrayShapeId,
  catalogMap: Map<string, CatalogItem>
): Map<string, ObjectWorldBox> {
  const result = new Map<string, ObjectWorldBox>();
  const placedBoxes: ObjectWorldBox[] = [];

  for (const obj of objects) {
    const extents = getObjectExtents(obj, catalogMap);
    const cx = obj.x + extents.offsetX;
    const cz = obj.z + extents.offsetZ;
    const minX = cx - extents.halfX;
    const maxX = cx + extents.halfX;
    const minZ = cz - extents.halfZ;
    const maxZ = cz + extents.halfZ;

    const sandY = sampleSurfaceHeight(heightmap, obj.x, obj.z, trayShape);
    const isInsideSand = signedDistanceToTray(obj.x, obj.z, trayShape) <= 0.01;
    let supportY = sandY;
    let isStacked = false;

    for (const other of placedBoxes) {
      if (xzOverlaps(minX, maxX, minZ, maxZ, other.minX, other.maxX, other.minZ, other.maxZ)) {
        if (other.topY > supportY) {
          supportY = other.topY;
          isStacked = true;
        }
      }
    }

    // When stacked on another object or resting on the solid rim/tabletop, prevent sinking inside.
    // When directly on sand, negative heightOffset still lets the user bury objects in sand.
    const effectiveOffset =
      isStacked || !isInsideSand ? Math.max(0, obj.heightOffset) : obj.heightOffset;
    const bottomY = supportY + effectiveOffset;
    const topY = bottomY + extents.height;

    const box: ObjectWorldBox = {
      id: obj.id,
      minX,
      maxX,
      minZ,
      maxZ,
      bottomY,
      topY,
      sandY,
      supportY,
      isStacked,
      extents,
    };
    placedBoxes.push(box);
    result.set(obj.id, box);
  }

  return result;
}

export interface ResolvePlacementOptions {
  /** Allow stacking on top when the object's center moves directly over another object. */
  allowStacking: boolean;
  /** Previous bottom Y of the moving object (helps keep continuous stacking smooth). */
  prevBottomY?: number;
}

/**
 * Resolve horizontal collisions for a moving/edited object against all other objects and the tray walls.
 * - If `allowStacking` is true and the moving object's center is over another object's footprint
 *   (or it is already elevated above that object), it is allowed to stack on top (no horizontal push-out).
 * - Otherwise, horizontal overlap is resolved by pushing out along the minimum penetration axis
 *   so objects touch cleanly without intersecting.
 */
export function resolveObjectPlacement(
  moving: PlacedObject,
  targetX: number,
  targetZ: number,
  allObjects: PlacedObject[],
  heightmap: Float32Array,
  trayShape: TrayShapeId,
  catalogMap: Map<string, CatalogItem>,
  options: ResolvePlacementOptions
): { x: number; z: number } {
  const extents = getObjectExtents(moving, catalogMap);
  const others = allObjects.filter((o) => o.id !== moving.id);
  const otherBoxesMap = computeWorldBoxes(others, heightmap, trayShape, catalogMap);
  const otherBoxes = Array.from(otherBoxesMap.values());

  let pos = clampObjectToPlayArea(targetX, targetZ, extents);

  if (otherBoxes.length === 0) {
    return pos;
  }

  const GAP = 0.006;

  for (let iter = 0; iter < 6; iter++) {
    let pushed = false;
    const cx = pos.x + extents.offsetX;
    const cz = pos.z + extents.offsetZ;
    const minX = cx - extents.halfX;
    const maxX = cx + extents.halfX;
    const minZ = cz - extents.halfZ;
    const maxZ = cz + extents.halfZ;

    for (const other of otherBoxes) {
      if (!xzOverlaps(minX, maxX, minZ, maxZ, other.minX, other.maxX, other.minZ, other.maxZ)) {
        continue;
      }

      // Check if we should stack on top of `other` instead of pushing out horizontally
      if (options.allowStacking) {
        const centerInsideOther =
          cx >= other.minX && cx <= other.maxX && cz >= other.minZ && cz <= other.maxZ;
        const otherCenterX = (other.minX + other.maxX) / 2;
        const otherCenterZ = (other.minZ + other.maxZ) / 2;
        const otherInsideMoving =
          otherCenterX >= minX &&
          otherCenterX <= maxX &&
          otherCenterZ >= minZ &&
          otherCenterZ <= maxZ;

        const sandY = sampleSurfaceHeight(heightmap, pos.x, pos.z, trayShape);
        const alreadyAbove =
          (options.prevBottomY !== undefined && options.prevBottomY >= other.topY - 0.12) ||
          sandY + moving.heightOffset >= other.topY - 0.05;

        if (centerInsideOther || otherInsideMoving || alreadyAbove) {
          // Valid stacking on top of `other` — no horizontal push-out needed
          continue;
        }
      }

      // Compute Minimum Translation Vector (MTV) in XZ to separate cleanly without overlapping
      const otherCx = (other.minX + other.maxX) / 2;
      const otherCz = (other.minZ + other.maxZ) / 2;
      const otherHalfX = (other.maxX - other.minX) / 2;
      const otherHalfZ = (other.maxZ - other.minZ) / 2;

      const dx = cx - otherCx;
      const dz = cz - otherCz;
      const overlapX = extents.halfX + otherHalfX - Math.abs(dx);
      const overlapZ = extents.halfZ + otherHalfZ - Math.abs(dz);

      if (overlapX > 0 && overlapZ > 0) {
        if (overlapX < overlapZ) {
          const sign = dx >= 0 ? 1 : -1;
          pos.x += sign * (overlapX + GAP);
        } else {
          const sign = dz >= 0 ? 1 : -1;
          pos.z += sign * (overlapZ + GAP);
        }
        pos = clampObjectToPlayArea(pos.x, pos.z, extents);
        pushed = true;
        break;
      }
    }

    if (!pushed) break;
  }

  return pos;
}

/**
 * Find a non-overlapping free position near the center (or near a preferred anchor)
 * for quick-placing or duplicating a miniature.
 */
export function findNonOverlappingPosition(
  catalogId: string,
  scale: number,
  existing: PlacedObject[],
  heightmap: Float32Array,
  trayShape: TrayShapeId,
  catalogMap: Map<string, CatalogItem>,
  anchorX = 0,
  anchorZ = 0
): { x: number; z: number } {
  const extents = getObjectExtents(
    { catalogId, scale, rotationX: 0, rotationY: 0, rotationZ: 0 },
    catalogMap
  );
  const existingBoxes = Array.from(
    computeWorldBoxes(existing, heightmap, trayShape, catalogMap).values()
  );

  const isFree = (x: number, z: number) => {
    const cx = x + extents.offsetX;
    const cz = z + extents.offsetZ;
    const pad = 0.08;
    const minX = cx - extents.halfX - pad;
    const maxX = cx + extents.halfX + pad;
    const minZ = cz - extents.halfZ - pad;
    const maxZ = cz + extents.halfZ + pad;

    return existingBoxes.every(
      (b) => !xzOverlaps(minX, maxX, minZ, maxZ, b.minX, b.maxX, b.minZ, b.maxZ)
    );
  };

  const start = clampObjectToTray(anchorX, anchorZ, extents, trayShape);
  if (isFree(start.x, start.z)) return start;

  const goldenAngle = 2.399963229728653;
  const stepBase = Math.max(0.55, Math.max(extents.halfX, extents.halfZ) * 1.45);
  for (let i = 1; i <= 72; i++) {
    const radius = stepBase * Math.sqrt(i);
    const angle = i * goldenAngle;
    const candidate = clampObjectToTray(
      anchorX + Math.cos(angle) * radius,
      anchorZ + Math.sin(angle) * radius,
      extents,
      trayShape
    );
    if (isFree(candidate.x, candidate.z)) {
      return candidate;
    }
  }

  return start;
}
