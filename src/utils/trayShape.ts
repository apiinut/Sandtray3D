import * as THREE from 'three';
import {
  STANDARD_TRAY_DEPTH,
  STANDARD_TRAY_WIDTH,
  TRAY_DEPTH,
  TRAY_WIDTH,
} from '../constants/sandtray';
import type { TrayShapeId } from '../types/sandtray';

// All 6 shapes fit cleanly within the 14 x 10 heightmap grid (halfW=7, halfD=5)
const STD_HALF_W = STANDARD_TRAY_WIDTH / 2; // 7.0 (72 cm)
const STD_HALF_D = STANDARD_TRAY_DEPTH / 2; // 4.8125 (49.5 cm)
const RECT_HALF_W = TRAY_WIDTH / 2; // 7.0
const RECT_HALF_D = TRAY_DEPTH / 2; // 5.0
const SQUARE_HALF = 5.0;            // 10 x 10
const CIRCLE_RADIUS = 5.0;          // diameter 10
const HEX_APOTHEM = 4.85;           // circumradius ~5.60
const OCT_APOTHEM = 5.0;            // circumradius ~5.41

interface Vec2 {
  x: number;
  z: number;
}

function getPolygonNormals(sides: number, startAngle: number): Vec2[] {
  const normals: Vec2[] = [];
  for (let i = 0; i < sides; i++) {
    const a = startAngle + (i * Math.PI * 2) / sides;
    normals.push({ x: Math.cos(a), z: Math.sin(a) });
  }
  return normals;
}

// Hexagon: flat top & bottom edges (normals at 90°, 150°, 210°, 270°, 330°, 30°)
const HEX_NORMALS = getPolygonNormals(6, Math.PI / 2);
// Octagon: flat top, bottom, left, right edges (normals at 0°, 45°, 90°, ...)
const OCT_NORMALS = getPolygonNormals(8, 0);

function getPolygonVerticesXZ(sides: number, apothem: number, vertexStartAngle: number): Vec2[] {
  const circumradius = apothem / Math.cos(Math.PI / sides);
  const verts: Vec2[] = [];
  for (let i = 0; i < sides; i++) {
    const a = vertexStartAngle + (i * Math.PI * 2) / sides;
    verts.push({
      x: Math.cos(a) * circumradius,
      z: Math.sin(a) * circumradius,
    });
  }
  return verts;
}

function pointToSegmentDist(px: number, pz: number, ax: number, az: number, bx: number, bz: number): number {
  const abx = bx - ax;
  const abz = bz - az;
  const apx = px - ax;
  const apz = pz - az;
  const abLenSq = abx * abx + abz * abz;
  const t = abLenSq > 0 ? Math.max(0, Math.min(1, (apx * abx + apz * abz) / abLenSq)) : 0;
  const cx = ax + abx * t;
  const cz = az + abz * t;
  return Math.hypot(px - cx, pz - cz);
}

function signedDistanceToRegularPolygon(
  x: number,
  z: number,
  normals: Vec2[],
  verts: Vec2[],
  apothem: number
): number {
  let maxHalfPlane = -Infinity;
  for (let i = 0; i < normals.length; i++) {
    const d = x * normals[i].x + z * normals[i].z - apothem;
    if (d > maxHalfPlane) maxHalfPlane = d;
  }

  if (maxHalfPlane <= 0) {
    // Inside the convex polygon: exact distance to nearest edge is maxHalfPlane
    return maxHalfPlane;
  }

  // Outside: exact Euclidean distance to nearest edge segment
  let minDist = Infinity;
  for (let i = 0; i < verts.length; i++) {
    const a = verts[i];
    const b = verts[(i + 1) % verts.length];
    const d = pointToSegmentDist(x, z, a.x, a.z, b.x, b.z);
    if (d < minDist) minDist = d;
  }
  return minDist;
}

const HEX_VERTS = getPolygonVerticesXZ(6, HEX_APOTHEM, 0);
const OCT_VERTS = getPolygonVerticesXZ(8, OCT_APOTHEM, Math.PI / 8);

/**
 * Signed distance from (x, z) to the inner boundary of the given tray shape.
 * Negative = inside tray, 0 = on inner wall, Positive = outside inner wall.
 */
export function signedDistanceToTray(x: number, z: number, shape: TrayShapeId): number {
  switch (shape) {
    case 'standard': {
      const qx = Math.abs(x) - STD_HALF_W;
      const qz = Math.abs(z) - STD_HALF_D;
      return Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0);
    }
    case 'rectangle': {
      const qx = Math.abs(x) - RECT_HALF_W;
      const qz = Math.abs(z) - RECT_HALF_D;
      return Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0);
    }
    case 'square': {
      const qx = Math.abs(x) - SQUARE_HALF;
      const qz = Math.abs(z) - SQUARE_HALF;
      return Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0);
    }
    case 'circle': {
      return Math.hypot(x, z) - CIRCLE_RADIUS;
    }
    case 'hexagon': {
      return signedDistanceToRegularPolygon(x, z, HEX_NORMALS, HEX_VERTS, HEX_APOTHEM);
    }
    case 'octagon': {
      return signedDistanceToRegularPolygon(x, z, OCT_NORMALS, OCT_VERTS, OCT_APOTHEM);
    }
  }
}

function clampToConvexPolygon(x: number, z: number, normals: Vec2[], limit: number): Vec2 {
  let cx = x;
  let cz = z;
  const safeLimit = Math.max(0.5, limit);
  for (let pass = 0; pass < 3; pass++) {
    for (let i = 0; i < normals.length; i++) {
      const n = normals[i];
      const d = cx * n.x + cz * n.z;
      if (d > safeLimit) {
        const excess = d - safeLimit;
        cx -= excess * n.x;
        cz -= excess * n.z;
      }
    }
  }
  return { x: cx, z: cz };
}

/**
 * Clamp a world (x, z) point inside the active tray shape with an optional margin.
 */
export function clampToTrayShape(
  x: number,
  z: number,
  margin = 0,
  shape: TrayShapeId = 'rectangle'
): { x: number; z: number } {
  switch (shape) {
    case 'standard': {
      const hw = Math.max(0.25, STD_HALF_W - margin);
      const hd = Math.max(0.25, STD_HALF_D - margin);
      return {
        x: Math.max(-hw, Math.min(hw, x)),
        z: Math.max(-hd, Math.min(hd, z)),
      };
    }
    case 'rectangle': {
      const hw = Math.max(0.25, RECT_HALF_W - margin);
      const hd = Math.max(0.25, RECT_HALF_D - margin);
      return {
        x: Math.max(-hw, Math.min(hw, x)),
        z: Math.max(-hd, Math.min(hd, z)),
      };
    }
    case 'square': {
      const h = Math.max(0.25, SQUARE_HALF - margin);
      return {
        x: Math.max(-h, Math.min(h, x)),
        z: Math.max(-h, Math.min(h, z)),
      };
    }
    case 'circle': {
      const maxR = Math.max(0.25, CIRCLE_RADIUS - margin);
      const r = Math.hypot(x, z);
      if (r <= maxR || r === 0) return { x, z };
      const scale = maxR / r;
      return { x: x * scale, z: z * scale };
    }
    case 'hexagon': {
      return clampToConvexPolygon(x, z, HEX_NORMALS, HEX_APOTHEM - margin);
    }
    case 'octagon': {
      return clampToConvexPolygon(x, z, OCT_NORMALS, OCT_APOTHEM - margin);
    }
  }
}

/**
 * Clamp an axis-aligned box with half-extents (halfX, halfZ) so its outer faces
 * can touch the inner wooden tray wall flush without clipping through the wall.
 */
export function clampBoxToTrayShape(
  x: number,
  z: number,
  halfX: number,
  halfZ: number,
  shape: TrayShapeId = 'rectangle'
): { x: number; z: number } {
  const eps = 0.008;
  switch (shape) {
    case 'standard': {
      const hw = Math.max(0.1, STD_HALF_W - halfX - eps);
      const hd = Math.max(0.1, STD_HALF_D - halfZ - eps);
      return {
        x: Math.max(-hw, Math.min(hw, x)),
        z: Math.max(-hd, Math.min(hd, z)),
      };
    }
    case 'rectangle': {
      const hw = Math.max(0.1, RECT_HALF_W - halfX - eps);
      const hd = Math.max(0.1, RECT_HALF_D - halfZ - eps);
      return {
        x: Math.max(-hw, Math.min(hw, x)),
        z: Math.max(-hd, Math.min(hd, z)),
      };
    }
    case 'square': {
      const hw = Math.max(0.1, SQUARE_HALF - halfX - eps);
      const hd = Math.max(0.1, SQUARE_HALF - halfZ - eps);
      return {
        x: Math.max(-hw, Math.min(hw, x)),
        z: Math.max(-hd, Math.min(hd, z)),
      };
    }
    case 'circle': {
      const r = Math.hypot(x, z);
      if (r < 1e-6) return { x, z };
      const nx = Math.abs(x / r);
      const nz = Math.abs(z / r);
      const radialExtent = Math.hypot(halfX * nx, halfZ * nz);
      const maxR = Math.max(0.1, CIRCLE_RADIUS - radialExtent - eps);
      if (r <= maxR) return { x, z };
      const scale = maxR / r;
      return { x: x * scale, z: z * scale };
    }
    case 'hexagon':
    case 'octagon': {
      const normals = shape === 'hexagon' ? HEX_NORMALS : OCT_NORMALS;
      const apothem = shape === 'hexagon' ? HEX_APOTHEM : OCT_APOTHEM;
      let cx = x;
      let cz = z;
      for (let pass = 0; pass < 3; pass++) {
        for (let i = 0; i < normals.length; i++) {
          const n = normals[i];
          const support = Math.abs(n.x) * halfX + Math.abs(n.z) * halfZ;
          const limit = Math.max(0.1, apothem - support - eps);
          const d = cx * n.x + cz * n.z;
          if (d > limit) {
            const excess = d - limit;
            cx -= excess * n.x;
            cz -= excess * n.z;
          }
        }
      }
      return { x: cx, z: cz };
    }
  }
}

/**
 * Create a 2D THREE.Shape in XY plane (where shapeY maps to -worldZ when rotated -PI/2 around X).
 * `offset` expands (>0) or shrinks (<0) every edge uniformly along its outward normal.
 */
export function createTray2DShape(shape: TrayShapeId, offset = 0): THREE.Shape {
  const s = new THREE.Shape();

  switch (shape) {
    case 'standard': {
      const hw = STD_HALF_W + offset;
      const hd = STD_HALF_D + offset;
      s.moveTo(-hw, -hd);
      s.lineTo(hw, -hd);
      s.lineTo(hw, hd);
      s.lineTo(-hw, hd);
      s.closePath();
      return s;
    }
    case 'rectangle': {
      const hw = RECT_HALF_W + offset;
      const hd = RECT_HALF_D + offset;
      s.moveTo(-hw, -hd);
      s.lineTo(hw, -hd);
      s.lineTo(hw, hd);
      s.lineTo(-hw, hd);
      s.closePath();
      return s;
    }
    case 'square': {
      const h = SQUARE_HALF + offset;
      s.moveTo(-h, -h);
      s.lineTo(h, -h);
      s.lineTo(h, h);
      s.lineTo(-h, h);
      s.closePath();
      return s;
    }
    case 'circle': {
      const r = Math.max(0.2, CIRCLE_RADIUS + offset);
      s.absarc(0, 0, r, 0, Math.PI * 2, false);
      return s;
    }
    case 'hexagon': {
      const verts = getPolygonVerticesXZ(6, HEX_APOTHEM + offset, 0);
      verts.forEach((v, idx) => {
        if (idx === 0) s.moveTo(v.x, -v.z);
        else s.lineTo(v.x, -v.z);
      });
      s.closePath();
      return s;
    }
    case 'octagon': {
      const verts = getPolygonVerticesXZ(8, OCT_APOTHEM + offset, Math.PI / 8);
      verts.forEach((v, idx) => {
        if (idx === 0) s.moveTo(v.x, -v.z);
        else s.lineTo(v.x, -v.z);
      });
      s.closePath();
      return s;
    }
  }
}

/**
 * Create a THREE.Path hole (opposite winding) for hollow extruded walls/rims.
 */
export function createTray2DHolePath(shape: TrayShapeId, offset = 0): THREE.Path {
  const p = new THREE.Path();

  switch (shape) {
    case 'standard': {
      const hw = STD_HALF_W + offset;
      const hd = STD_HALF_D + offset;
      p.moveTo(-hw, -hd);
      p.lineTo(-hw, hd);
      p.lineTo(hw, hd);
      p.lineTo(hw, -hd);
      p.closePath();
      return p;
    }
    case 'rectangle': {
      const hw = RECT_HALF_W + offset;
      const hd = RECT_HALF_D + offset;
      p.moveTo(-hw, -hd);
      p.lineTo(-hw, hd);
      p.lineTo(hw, hd);
      p.lineTo(hw, -hd);
      p.closePath();
      return p;
    }
    case 'square': {
      const h = SQUARE_HALF + offset;
      p.moveTo(-h, -h);
      p.lineTo(-h, h);
      p.lineTo(h, h);
      p.lineTo(h, -h);
      p.closePath();
      return p;
    }
    case 'circle': {
      const r = Math.max(0.2, CIRCLE_RADIUS + offset);
      p.absarc(0, 0, r, 0, Math.PI * 2, true);
      return p;
    }
    case 'hexagon': {
      const verts = getPolygonVerticesXZ(6, HEX_APOTHEM + offset, 0).reverse();
      verts.forEach((v, idx) => {
        if (idx === 0) p.moveTo(v.x, -v.z);
        else p.lineTo(v.x, -v.z);
      });
      p.closePath();
      return p;
    }
    case 'octagon': {
      const verts = getPolygonVerticesXZ(8, OCT_APOTHEM + offset, Math.PI / 8).reverse();
      verts.forEach((v, idx) => {
        if (idx === 0) p.moveTo(v.x, -v.z);
        else p.lineTo(v.x, -v.z);
      });
      p.closePath();
      return p;
    }
  }
}

/**
 * Compute a slightly darker trim/accent color from any hex rim color.
 */
export function deriveTrimColor(hex: string, darkenFactor = 0.14): string {
  const c = new THREE.Color(hex);
  const hsl = { h: 0, s: 0, l: 0 };
  c.getHSL(hsl);
  c.setHSL(hsl.h, Math.min(1, hsl.s * 1.05), Math.max(0.08, hsl.l * (1 - darkenFactor)));
  return `#${c.getHexString()}`;
}
