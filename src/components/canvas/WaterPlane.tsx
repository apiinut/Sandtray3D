import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { SAND_SEGMENTS, TRAY_DEPTH, TRAY_WIDTH } from '../../constants/sandtray';
import type { TrayShapeId } from '../../types/sandtray';
import { GRID_SIZE } from '../../utils/heightmap';
import { NO_WATER } from '../../utils/water';

interface WaterPlaneProps {
  waterMapRef: React.MutableRefObject<Float32Array>;
  waterVersion: number;
  trayShape: TrayShapeId;
}

/**
 * Renders localized reflective water surfaces ONLY in grid basins that have been filled
 * with water. Shoreline triangles tuck smoothly under the sloping dry sand banks.
 */
export function WaterPlane({ waterMapRef, waterVersion, trayShape }: WaterPlaneProps) {
  const geometry = useMemo(() => {
    const geo = new THREE.PlaneGeometry(TRAY_WIDTH, TRAY_DEPTH, SAND_SEGMENTS, SAND_SEGMENTS);
    geo.rotateX(-Math.PI / 2);
    geo.setIndex([]);
    return geo;
  }, []);

  useEffect(() => {
    return () => {
      geometry.dispose();
    };
  }, [geometry]);

  useEffect(() => {
    const waterMap = waterMapRef.current;
    const pos = geometry.attributes.position as THREE.BufferAttribute;
    const count = GRID_SIZE * GRID_SIZE;

    // Assign Y height for wet cells; for dry shoreline cells next to a wet cell,
    // inherit the neighbor's water level so shoreline triangles stay flat and tuck cleanly under sand.
    const effectiveY = new Float32Array(count);
    effectiveY.fill(NO_WATER);

    for (let i = 0; i < count; i++) {
      if (waterMap[i] < NO_WATER - 1) {
        effectiveY[i] = waterMap[i];
      }
    }

    for (let iz = 0; iz <= SAND_SEGMENTS; iz++) {
      for (let ix = 0; ix <= SAND_SEGMENTS; ix++) {
        const idx = iz * GRID_SIZE + ix;
        if (effectiveY[idx] < NO_WATER - 1) continue;

        let neighborLevel = NO_WATER;
        for (let oz = -1; oz <= 1 && neighborLevel >= NO_WATER - 1; oz++) {
          const nz = iz + oz;
          if (nz < 0 || nz > SAND_SEGMENTS) continue;
          for (let ox = -1; ox <= 1; ox++) {
            const nx = ix + ox;
            if (nx < 0 || nx > SAND_SEGMENTS) continue;
            const wl = waterMap[nz * GRID_SIZE + nx];
            if (wl < NO_WATER - 1) {
              neighborLevel = wl;
              break;
            }
          }
        }
        if (neighborLevel < NO_WATER - 1) {
          effectiveY[idx] = neighborLevel;
        }
      }
    }

    for (let i = 0; i < count; i++) {
      pos.setY(i, effectiveY[i] < NO_WATER - 1 ? effectiveY[i] : -10);
    }
    pos.needsUpdate = true;

    // Emit triangles only where at least one vertex is wet (and all 3 have valid water height)
    const indices: number[] = [];
    for (let iz = 0; iz < SAND_SEGMENTS; iz++) {
      for (let ix = 0; ix < SAND_SEGMENTS; ix++) {
        const a = iz * GRID_SIZE + ix;
        const b = a + 1;
        const c = (iz + 1) * GRID_SIZE + ix;
        const d = c + 1;

        const wa = waterMap[a] < NO_WATER - 1;
        const wb = waterMap[b] < NO_WATER - 1;
        const wc = waterMap[c] < NO_WATER - 1;
        const wd = waterMap[d] < NO_WATER - 1;

        // Triangle 1: (a, c, b)
        if (
          (wa || wc || wb) &&
          effectiveY[a] < NO_WATER - 1 &&
          effectiveY[c] < NO_WATER - 1 &&
          effectiveY[b] < NO_WATER - 1
        ) {
          indices.push(a, c, b);
        }

        // Triangle 2: (b, c, d)
        if (
          (wb || wc || wd) &&
          effectiveY[b] < NO_WATER - 1 &&
          effectiveY[c] < NO_WATER - 1 &&
          effectiveY[d] < NO_WATER - 1
        ) {
          indices.push(b, c, d);
        }
      }
    }

    geometry.setIndex(indices);
    geometry.computeVertexNormals();
  }, [geometry, waterMapRef, waterVersion, trayShape]);

  return (
    <mesh geometry={geometry} receiveShadow raycast={() => null}>
      <meshPhysicalMaterial
        color="#2f93c9"
        roughness={0.1}
        metalness={0.12}
        transmission={0.18}
        transparent
        opacity={0.86}
        reflectivity={0.92}
        clearcoat={1.0}
        clearcoatRoughness={0.08}
      />
    </mesh>
  );
}
