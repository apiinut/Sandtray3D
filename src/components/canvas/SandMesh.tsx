import { Suspense, useCallback, useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import type { ThreeEvent } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import {
  SAND_MAX_HEIGHT,
  SAND_SEGMENTS,
  TRAY_DEPTH,
  TRAY_WIDTH,
} from '../../constants/sandtray';
import { SAND_THEMES } from '../../data/catalog';
import type { BrushSettings, InteractionMode, SandThemeId, TrayShapeId } from '../../types/sandtray';
import {
  applyBrush,
  applyRake,
  applyWallHeightCap,
  type DirtyRegion,
  GRID_SIZE,
  sampleVisualSandHeight,
} from '../../utils/heightmap';
import type { LiveCursorState } from '../../utils/liveCodec';
import { createSandTextures } from '../../utils/sandTexture';
import { signedDistanceToTray } from '../../utils/trayShape';
import { NO_WATER } from '../../utils/water';

const CLICK_DRAG_THRESHOLD_PX = 5;
const GRID_STEP_X = TRAY_WIDTH / SAND_SEGMENTS;
const GRID_STEP_Z = TRAY_DEPTH / SAND_SEGMENTS;
const ZEN_RAKE_MODEL_URL = '/assets/tools/zen_rake.glb';
const NOOP_RAYCAST = () => {};

/**
 * Loads the realistic handcrafted wooden Zen sand rake GLB generated via Tripo Studio,
 * rotates it so the crossbar & 5 teeth span the X axis (perpendicular to drag direction)
 * with the handle trailing behind along -Z, places the teeth tips at (0, 0, 0),
 * and scales the crossbar width to match the active rake brush size.
 */
function ZenRakeToolModel({ width }: { width: number }) {
  const { scene } = useGLTF(ZEN_RAKE_MODEL_URL);

  const { alignedGroup, baseWidth } = useMemo(() => {
    const clone = scene.clone(true);
    clone.updateMatrixWorld(true);

    clone.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        child.castShadow = true;
        child.receiveShadow = true;
        child.raycast = NOOP_RAYCAST;
      }
    });

    const box = new THREE.Box3().setFromObject(clone);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    // In zen_rake.glb: handle runs along X (from +X head toward -X handle end),
    // and the 5-tooth crossbar spans Z. Find the exact X position of the teeth tips.
    const tipYThreshold = box.min.y + size.y * 0.14;
    let tipXSum = 0;
    let tipCount = 0;
    const v = new THREE.Vector3();
    clone.traverse((child) => {
      const mesh = child as THREE.Mesh;
      if (!mesh.isMesh || !mesh.geometry) return;
      const posAttr = mesh.geometry.attributes.position;
      if (!posAttr) return;
      for (let i = 0; i < posAttr.count; i++) {
        v.fromBufferAttribute(posAttr, i).applyMatrix4(mesh.matrixWorld);
        if (v.y <= tipYThreshold) {
          tipXSum += v.x;
          tipCount++;
        }
      }
    });

    const teethX = tipCount > 0 ? tipXSum / tipCount : box.max.x;
    const wrapper = new THREE.Group();

    // Rotate +90 deg around Y: (x, y, z) -> (+z, y, -x)
    // Crossbar (originally along Z) now spans X; handle (originally toward -X) now leads forward (+Z)
    // so dragging pulls the rake naturally by its handle rather than plowing.
    clone.rotation.y = Math.PI / 2;
    clone.position.set(-center.z, -box.min.y, teethX);

    wrapper.add(clone);
    return {
      alignedGroup: wrapper,
      baseWidth: Math.max(0.01, size.z),
    };
  }, [scene]);

  const scaleX = width / baseWidth;
  return <primitive object={alignedGroup} scale={[scaleX, scaleX * 0.72, scaleX * 0.82]} />;
}

useGLTF.preload(ZEN_RAKE_MODEL_URL);

interface SandMeshProps {
  heightmapRef: React.MutableRefObject<Float32Array>;
  waterMapRef: React.MutableRefObject<Float32Array>;
  terrainVersion: number;
  waterVersion: number;
  sandTheme: SandThemeId;
  trayShape: TrayShapeId;
  mode: InteractionMode;
  brush: BrushSettings;
  readOnly?: boolean;
  remoteCursor?: LiveCursorState | null;
  remotePatchQueueRef?: React.MutableRefObject<DirtyRegion[]>;
  onTerrainChanged: () => void;
  onTerrainDirty?: (dirty: DirtyRegion) => void;
  onSculptCursorChange?: (cursor: LiveCursorState) => void;
  onSculptStart: () => void;
  onWaterClick: (worldX: number, worldZ: number) => void;
  onSculptStateChange: (sculpting: boolean) => void;
  onBackgroundClick: () => void;
  sandMeshRef: React.MutableRefObject<THREE.Mesh | null>;
}

export function SandMesh({
  heightmapRef,
  waterMapRef,
  terrainVersion,
  waterVersion,
  sandTheme,
  trayShape,
  mode,
  brush,
  readOnly = false,
  remoteCursor = null,
  remotePatchQueueRef,
  onTerrainChanged,
  onTerrainDirty,
  onSculptCursorChange,
  onSculptStart,
  onWaterClick,
  onSculptStateChange,
  onBackgroundClick,
  sandMeshRef,
}: SandMeshProps) {
  const isSculptingRef = useRef(false);
  const hoverRingRef = useRef<THREE.Mesh | null>(null);
  const rakeGroupRef = useRef<THREE.Group | null>(null);
  const lastRakePosRef = useRef<{ x: number; z: number } | null>(null);
  const rakeDirRef = useRef<{ x: number; z: number }>({ x: 1, z: 0 });
  const rakeVisualPosRef = useRef<{ x: number; y: number; z: number } | null>(null);
  const rakeVisualYawRef = useRef<number>(Math.PI / 2);
  const selectDownPosRef = useRef<{ x: number; y: number } | null>(null);
  const pendingSculptPointRef = useRef<{ x: number; z: number } | null>(null);
  const sculptRafRef = useRef<number | null>(null);
  const selfTerrainSyncPendingRef = useRef(false);
  const prevSyncDepsRef = useRef({ waterVersion, sandTheme, trayShape, initialized: false });

  // Keep latest brush / trayShape / callbacks accessible inside rAF without recreating listeners
  const brushRef = useRef(brush);
  brushRef.current = brush;
  const trayShapeRef = useRef(trayShape);
  trayShapeRef.current = trayShape;
  const onTerrainChangedRef = useRef(onTerrainChanged);
  onTerrainChangedRef.current = onTerrainChanged;
  const onTerrainDirtyRef = useRef(onTerrainDirty);
  onTerrainDirtyRef.current = onTerrainDirty;
  const onSculptCursorChangeRef = useRef(onSculptCursorChange);
  onSculptCursorChangeRef.current = onSculptCursorChange;

  const themeConfig = SAND_THEMES[sandTheme];
  const textures = useMemo(() => createSandTextures(sandTheme), [sandTheme]);

  // Build 128x128 PlaneGeometry clipped cleanly to the active tray shape
  const { geometry, vertexSignedDists } = useMemo(() => {
    const geo = new THREE.PlaneGeometry(TRAY_WIDTH, TRAY_DEPTH, SAND_SEGMENTS, SAND_SEGMENTS);
    geo.rotateX(-Math.PI / 2);

    const pos = geo.attributes.position as THREE.BufferAttribute;
    const vertexCount = GRID_SIZE * GRID_SIZE;
    const colors = new Float32Array(vertexCount * 3);
    colors.fill(1);
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const sdArr = new Float32Array(vertexCount);
    for (let i = 0; i < vertexCount; i++) {
      sdArr[i] = signedDistanceToTray(pos.getX(i), pos.getZ(i), trayShape);
    }

    // Keep triangles that stay within the inner wall + hidden overlap (wall thickness is 0.55)
    if (trayShape !== 'rectangle') {
      const origIndex = geo.getIndex();
      if (origIndex) {
        const filtered: number[] = [];
        const maxAllowedSd = 0.36;
        for (let i = 0; i < origIndex.count; i += 3) {
          const a = origIndex.getX(i);
          const b = origIndex.getX(i + 1);
          const c = origIndex.getX(i + 2);
          if (sdArr[a] <= maxAllowedSd && sdArr[b] <= maxAllowedSd && sdArr[c] <= maxAllowedSd) {
            filtered.push(a, b, c);
          }
        }
        geo.setIndex(filtered);
      }
    }

    return { geometry: geo, vertexSignedDists: sdArr };
  }, [trayShape]);

  useEffect(() => {
    return () => {
      geometry.dispose();
    };
  }, [geometry]);

  useEffect(() => {
    return () => {
      textures.map.dispose();
      textures.normalMap.dispose();
      textures.roughnessMap.dispose();
    };
  }, [textures]);

  const syncGeometryRegion = useCallback(
    (minX: number, maxX: number, minZ: number, maxZ: number, fullNormals: boolean) => {
      const pos = geometry.attributes.position as THREE.BufferAttribute;
      const col = geometry.attributes.color as THREE.BufferAttribute;
      const data = heightmapRef.current;
      const waterMap = waterMapRef.current;

      for (let iz = minZ; iz <= maxZ; iz++) {
        const rowOffset = iz * GRID_SIZE;
        for (let ix = minX; ix <= maxX; ix++) {
          const i = rowOffset + ix;
          // Smoothly taper border vertices near wooden rim so switching shapes never pokes sand over walls
          const h = applyWallHeightCap(data[i], vertexSignedDists[i]);
          pos.setY(i, h);

          // Check local water presence (cell itself or 2-cell shoreline border around filled basins)
          let localWaterLevel = waterMap[i];
          if (localWaterLevel >= NO_WATER - 1) {
            for (let oz = -2; oz <= 2 && localWaterLevel >= NO_WATER - 1; oz += 2) {
              const nz = iz + oz;
              if (nz < 0 || nz > SAND_SEGMENTS) continue;
              for (let ox = -2; ox <= 2; ox += 2) {
                const nx = ix + ox;
                if (nx < 0 || nx > SAND_SEGMENTS) continue;
                const wl = waterMap[nz * GRID_SIZE + nx];
                if (wl < NO_WATER - 1) {
                  localWaterLevel = wl;
                  break;
                }
              }
            }
          }

          // Smooth wet-sand darkening ONLY around filled basins + subtle dry-ridge warmth on peaks
          let r = 1.0;
          let g = 1.0;
          let b = 1.0;

          if (localWaterLevel < NO_WATER - 1 && h < localWaterLevel + 0.14) {
            const wetStart = localWaterLevel + 0.14;
            const wetFull = localWaterLevel - 0.08;
            const t = Math.max(0, Math.min(1, (wetStart - h) / (wetStart - wetFull)));
            // Smoothstep wet transition
            const wet = t * t * (3 - 2 * t);
            if (sandTheme === 'snow') {
              r = 1.0 - wet * 0.22;
              g = 1.0 - wet * 0.16;
              b = 1.0 - wet * 0.08;
            } else {
              r = 1.0 - wet * 0.24;
              g = 1.0 - wet * 0.29;
              b = 1.0 - wet * 0.35;
            }
          } else if (h > 0.05) {
            const lift = Math.min(1, h / SAND_MAX_HEIGHT) * 0.07;
            r = 1.0 + lift;
            g = 1.0 + lift * 0.92;
            b = 1.0 + lift * 0.78;
          }

          col.setXYZ(i, r, g, b);
        }
      }

      pos.needsUpdate = true;
      col.needsUpdate = true;

      if (fullNormals) {
        geometry.computeVertexNormals();
      } else {
        // Fast analytical heightfield normals only for the dirty region (+1 border ring)
        const norm = geometry.attributes.normal as THREE.BufferAttribute;
        const nMinX = Math.max(0, minX - 1);
        const nMaxX = Math.min(SAND_SEGMENTS, maxX + 1);
        const nMinZ = Math.max(0, minZ - 1);
        const nMaxZ = Math.min(SAND_SEGMENTS, maxZ + 1);

        for (let iz = nMinZ; iz <= nMaxZ; iz++) {
          const zU = Math.max(0, iz - 1);
          const zD = Math.min(SAND_SEGMENTS, iz + 1);
          const spanZ = (zD - zU) * GRID_STEP_Z;
          const rowOffset = iz * GRID_SIZE;
          const rowU = zU * GRID_SIZE;
          const rowD = zD * GRID_SIZE;

          for (let ix = nMinX; ix <= nMaxX; ix++) {
            const xL = Math.max(0, ix - 1);
            const xR = Math.min(SAND_SEGMENTS, ix + 1);
            const spanX = (xR - xL) * GRID_STEP_X;

            const dhx = (pos.getY(rowOffset + xR) - pos.getY(rowOffset + xL)) / spanX;
            const dhz = (pos.getY(rowD + ix) - pos.getY(rowU + ix)) / spanZ;

            const nx = -dhx;
            const nz = -dhz;
            const invLen = 1 / Math.hypot(nx, 1, nz);
            norm.setXYZ(rowOffset + ix, nx * invLen, invLen, nz * invLen);
          }
        }
        norm.needsUpdate = true;
      }
    },
    [geometry, heightmapRef, waterMapRef, vertexSignedDists, sandTheme]
  );

  useEffect(() => {
    const prev = prevSyncDepsRef.current;
    const onlyTerrainChanged =
      prev.initialized &&
      prev.waterVersion === waterVersion &&
      prev.sandTheme === sandTheme &&
      prev.trayShape === trayShape;

    prevSyncDepsRef.current = { waterVersion, sandTheme, trayShape, initialized: true };

    // Skip redundant full-mesh rebuild when this terrainVersion bump came from our own local sculpt
    if (onlyTerrainChanged && selfTerrainSyncPendingRef.current) {
      selfTerrainSyncPendingRef.current = false;
      return;
    }
    selfTerrainSyncPendingRef.current = false;

    // Fast partial geometry update when Viewer receives streamed terrain patches
    if (
      onlyTerrainChanged &&
      remotePatchQueueRef?.current &&
      remotePatchQueueRef.current.length > 0
    ) {
      const patches = remotePatchQueueRef.current.splice(0, remotePatchQueueRef.current.length);
      let uMinX = SAND_SEGMENTS;
      let uMaxX = 0;
      let uMinZ = SAND_SEGMENTS;
      let uMaxZ = 0;
      for (const p of patches) {
        if (p.minX < uMinX) uMinX = p.minX;
        if (p.maxX > uMaxX) uMaxX = p.maxX;
        if (p.minZ < uMinZ) uMinZ = p.minZ;
        if (p.maxZ > uMaxZ) uMaxZ = p.maxZ;
      }
      if (uMinX <= uMaxX && uMinZ <= uMaxZ) {
        syncGeometryRegion(
          Math.max(0, uMinX),
          Math.min(SAND_SEGMENTS, uMaxX),
          Math.max(0, uMinZ),
          Math.min(SAND_SEGMENTS, uMaxZ),
          false
        );
        return;
      }
    }

    if (remotePatchQueueRef?.current) {
      remotePatchQueueRef.current.length = 0;
    }
    syncGeometryRegion(0, SAND_SEGMENTS, 0, SAND_SEGMENTS, true);
  }, [terrainVersion, waterVersion, sandTheme, trayShape, syncGeometryRegion, remotePatchQueueRef]);

  // Hide brush indicator ring immediately when leaving sculpt mode or entering readOnly viewer mode
  useEffect(() => {
    if ((mode !== 'sculpt' || readOnly) && hoverRingRef.current) {
      hoverRingRef.current.visible = false;
    }
    if ((mode !== 'sculpt' || readOnly || brush.tool !== 'rake') && rakeGroupRef.current) {
      rakeGroupRef.current.visible = false;
      rakeVisualPosRef.current = null;
    }
    if (!readOnly && mode !== 'sculpt') {
      onSculptCursorChangeRef.current?.({
        visible: false,
        x: 0,
        z: 0,
        size: brushRef.current.size,
        tool: brushRef.current.tool,
      });
    }
  }, [mode, readOnly, brush.tool]);

  const updateHoverRing = useCallback(
    (worldX: number, worldZ: number) => {
      const ring = hoverRingRef.current;
      const rakeGroup = rakeGroupRef.current;
      const y = sampleVisualSandHeight(heightmapRef.current, worldX, worldZ, trayShapeRef.current);
      if (ring) {
        ring.position.set(worldX, y + 0.03, worldZ);
        ring.visible = brushRef.current.tool !== 'rake';
      }
      if (rakeGroup) {
        if (brushRef.current.tool === 'rake') {
          const targetY = y + (isSculptingRef.current ? -0.02 : 0.12);
          const targetYaw = Math.atan2(rakeDirRef.current.x, rakeDirRef.current.z);

          if (!rakeVisualPosRef.current) {
            rakeVisualPosRef.current = { x: worldX, y: targetY, z: worldZ };
            rakeVisualYawRef.current = targetYaw;
          } else {
            const vp = rakeVisualPosRef.current;
            // Smooth X/Z gently to absorb height-ridge raycast parallax, and smooth Y heavily
            // so the rake glides evenly without bouncing over newly carved grooves.
            const xzLerp = isSculptingRef.current ? 0.42 : 0.65;
            const yLerp = isSculptingRef.current ? 0.1 : 0.22;
            vp.x += (worldX - vp.x) * xzLerp;
            vp.z += (worldZ - vp.z) * xzLerp;
            vp.y += (targetY - vp.y) * yLerp;

            const yawDiff = Math.atan2(
              Math.sin(targetYaw - rakeVisualYawRef.current),
              Math.cos(targetYaw - rakeVisualYawRef.current)
            );
            rakeVisualYawRef.current += yawDiff * 0.15;
          }

          rakeGroup.position.set(
            rakeVisualPosRef.current.x,
            rakeVisualPosRef.current.y,
            rakeVisualPosRef.current.z
          );
          rakeGroup.rotation.set(0, rakeVisualYawRef.current, 0);
          rakeGroup.visible = true;
        } else {
          rakeGroup.visible = false;
          rakeVisualPosRef.current = null;
        }
      }
    },
    [heightmapRef]
  );

  const sculptAtWorldPoint = useCallback(
    (worldX: number, worldZ: number) => {
      const currentBrush = brushRef.current;
      let dirty: DirtyRegion | null = null;

      if (currentBrush.tool === 'rake') {
        const prev = lastRakePosRef.current;
        if (!prev) {
          lastRakePosRef.current = { x: worldX, z: worldZ };
          updateHoverRing(worldX, worldZ);
          return;
        }
        const dx = worldX - prev.x;
        const dz = worldZ - prev.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 0.08) {
          updateHoverRing(worldX, worldZ);
          return;
        }
        const nx = dx / dist;
        const nz = dz / dist;
        // Gently steer curve direction so Zen waves flow smoothly without micro-jitter
        const smooth = Math.min(0.28, dist * 0.9);
        let dirX = rakeDirRef.current.x * (1 - smooth) + nx * smooth;
        let dirZ = rakeDirRef.current.z * (1 - smooth) + nz * smooth;
        const dirLen = Math.hypot(dirX, dirZ);
        if (dirLen > 1e-4) {
          dirX /= dirLen;
          dirZ /= dirLen;
        } else {
          dirX = nx;
          dirZ = nz;
        }
        rakeDirRef.current = { x: dirX, z: dirZ };

        // Use the exact segment tangent (nx, nz) for carving so curved strokes never
        // stamp misaligned grooves, while keeping rakeDirRef smoothed for the 3D rake visual.
        dirty = applyRake(
          heightmapRef.current,
          prev.x,
          prev.z,
          worldX,
          worldZ,
          nx,
          nz,
          currentBrush.rakeGrooves ?? 3,
          currentBrush.strength,
          trayShapeRef.current
        );
        lastRakePosRef.current = { x: worldX, z: worldZ };
      } else {
        dirty = applyBrush(
          heightmapRef.current,
          worldX,
          worldZ,
          currentBrush.tool,
          currentBrush.size,
          currentBrush.strength,
          trayShapeRef.current
        );
      }

      if (dirty) {
        syncGeometryRegion(dirty.minX, dirty.maxX, dirty.minZ, dirty.maxZ, false);
        selfTerrainSyncPendingRef.current = true;
        onTerrainChangedRef.current();
        onTerrainDirtyRef.current?.(dirty);
      }
      updateHoverRing(worldX, worldZ);
      onSculptCursorChangeRef.current?.({
        visible: true,
        x: worldX,
        z: worldZ,
        size: currentBrush.size,
        tool: currentBrush.tool,
      });
    },
    [heightmapRef, syncGeometryRegion, updateHoverRing]
  );

  const cancelPendingSculpt = useCallback(() => {
    if (sculptRafRef.current !== null) {
      cancelAnimationFrame(sculptRafRef.current);
      sculptRafRef.current = null;
    }
    pendingSculptPointRef.current = null;
  }, []);

  const scheduleSculptPoint = useCallback(
    (worldX: number, worldZ: number) => {
      pendingSculptPointRef.current = { x: worldX, z: worldZ };
      if (sculptRafRef.current !== null) return;
      sculptRafRef.current = requestAnimationFrame(() => {
        sculptRafRef.current = null;
        const pt = pendingSculptPointRef.current;
        pendingSculptPointRef.current = null;
        if (pt && isSculptingRef.current) {
          sculptAtWorldPoint(pt.x, pt.z);
        }
      });
    },
    [sculptAtWorldPoint]
  );

  useEffect(() => {
    const endSculpt = () => {
      selectDownPosRef.current = null;
      lastRakePosRef.current = null;
      if (isSculptingRef.current) {
        const pending = pendingSculptPointRef.current;
        cancelPendingSculpt();
        if (pending) {
          sculptAtWorldPoint(pending.x, pending.z);
        }
        isSculptingRef.current = false;
        onSculptStateChange(false);
      }
    };
    window.addEventListener('pointerup', endSculpt);
    window.addEventListener('pointercancel', endSculpt);
    return () => {
      cancelPendingSculpt();
      window.removeEventListener('pointerup', endSculpt);
      window.removeEventListener('pointercancel', endSculpt);
    };
  }, [onSculptStateChange, cancelPendingSculpt, sculptAtWorldPoint]);

  const handlePointerDown = (e: ThreeEvent<PointerEvent>) => {
    if (readOnly || e.button !== 0) return;

    // On touch screens, if a second finger touches down (pinch-zoom / pan), yield to OrbitControls
    if (e.nativeEvent.pointerType === 'touch' && !e.nativeEvent.isPrimary) {
      if (isSculptingRef.current) {
        cancelPendingSculpt();
        isSculptingRef.current = false;
        onSculptStateChange(false);
      }
      return;
    }

    if (mode === 'sculpt') {
      e.stopPropagation();
      if (brush.tool === 'water') {
        onWaterClick(e.point.x, e.point.z);
        return;
      }
      onSculptStart();
      lastRakePosRef.current = null;
      isSculptingRef.current = true;
      onSculptStateChange(true);
      sculptAtWorldPoint(e.point.x, e.point.z);
    } else {
      // Record pointer-down position so dragging to orbit camera does not deselect the object
      selectDownPosRef.current = { x: e.nativeEvent.clientX, y: e.nativeEvent.clientY };
    }
  };

  const handlePointerMove = (e: ThreeEvent<PointerEvent>) => {
    if (readOnly || mode !== 'sculpt') {
      if (hoverRingRef.current) hoverRingRef.current.visible = false;
      return;
    }

    e.stopPropagation();
    updateHoverRing(e.point.x, e.point.z);
    onSculptCursorChangeRef.current?.({
      visible: true,
      x: e.point.x,
      z: e.point.z,
      size: brushRef.current.size,
      tool: brushRef.current.tool,
    });

    if (isSculptingRef.current) {
      scheduleSculptPoint(e.point.x, e.point.z);
    }
  };

  const handlePointerUp = (e: ThreeEvent<PointerEvent>) => {
    if (readOnly) return;
    if (isSculptingRef.current) {
      e.stopPropagation();
      const pending = pendingSculptPointRef.current;
      cancelPendingSculpt();
      if (pending) {
        sculptAtWorldPoint(pending.x, pending.z);
      }
      isSculptingRef.current = false;
      lastRakePosRef.current = null;
      onSculptStateChange(false);
      return;
    }

    if (mode === 'select' && selectDownPosRef.current) {
      const dist = Math.hypot(
        e.nativeEvent.clientX - selectDownPosRef.current.x,
        e.nativeEvent.clientY - selectDownPosRef.current.y
      );
      selectDownPosRef.current = null;
      if (dist <= CLICK_DRAG_THRESHOLD_PX) {
        onBackgroundClick();
      }
    }
  };

  const handlePointerOut = () => {
    if (hoverRingRef.current) {
      hoverRingRef.current.visible = false;
    }
    if (rakeGroupRef.current) {
      rakeGroupRef.current.visible = false;
      rakeVisualPosRef.current = null;
    }
    if (!readOnly && mode === 'sculpt') {
      onSculptCursorChangeRef.current?.({
        visible: false,
        x: 0,
        z: 0,
        size: brushRef.current.size,
        tool: brushRef.current.tool,
      });
    }
  };

  const brushRingColor =
    brush.tool === 'raise'
      ? '#d97706'
      : brush.tool === 'dig'
        ? '#0284c7'
        : brush.tool === 'water'
          ? '#0ea5e9'
          : brush.tool === 'rake'
            ? '#b45309'
            : '#059669';
  const hoverRingRadius = brush.tool === 'water' ? 0.42 : brush.size;
  const rakeNumTines = brush.rakeGrooves ?? 3;
  const rakeTineSpacing = 0.36;
  const rakeVisualWidth = rakeNumTines * rakeTineSpacing;

  const normalScaleVec = useMemo(() => {
    const s = sandTheme === 'snow' ? 0.18 : sandTheme === 'earth' ? 0.42 : 0.28;
    return new THREE.Vector2(s, s);
  }, [sandTheme]);

  const enableSculptHover = !readOnly && mode === 'sculpt';

  return (
    <group>
      <mesh
        ref={sandMeshRef}
        geometry={geometry}
        receiveShadow
        onPointerDown={readOnly ? undefined : handlePointerDown}
        onPointerMove={enableSculptHover ? handlePointerMove : undefined}
        onPointerUp={readOnly ? undefined : handlePointerUp}
        onPointerOut={enableSculptHover ? handlePointerOut : undefined}
      >
        <meshStandardMaterial
          map={textures.map}
          normalMap={textures.normalMap}
          normalScale={normalScaleVec}
          roughnessMap={textures.roughnessMap}
          roughness={themeConfig.roughness}
          metalness={sandTheme === 'snow' ? 0.08 : 0.03}
          vertexColors
        />
      </mesh>

      <mesh
        ref={hoverRingRef}
        visible={false}
        rotation={[-Math.PI / 2, 0, 0]}
        raycast={() => null}
      >
        <ringGeometry args={[Math.max(0.08, hoverRingRadius - 0.06), hoverRingRadius, 48]} />
        <meshBasicMaterial
          color={brushRingColor}
          transparent
          opacity={0.75}
          depthWrite={false}
        />
      </mesh>

      {/* 3D Wooden Zen Sand Rake Tool (Tripo Studio GLB) */}
      <group ref={rakeGroupRef} visible={false}>
        <Suspense fallback={null}>
          <ZenRakeToolModel width={rakeVisualWidth} />
        </Suspense>
      </group>

      {/* Remote Host Sculpt Cursor Ring (shown only to View-Only live observers) */}
      {readOnly && remoteCursor?.visible && (
        <mesh
          position={[
            remoteCursor.x,
            sampleVisualSandHeight(
              heightmapRef.current,
              remoteCursor.x,
              remoteCursor.z,
              trayShape
            ) + 0.035,
            remoteCursor.z,
          ]}
          rotation={[-Math.PI / 2, 0, 0]}
          raycast={() => null}
        >
          <ringGeometry
            args={[
              Math.max(0.08, (remoteCursor.tool === 'water' ? 0.42 : remoteCursor.size) - 0.07),
              remoteCursor.tool === 'water' ? 0.42 : remoteCursor.size,
              48,
            ]}
          />
          <meshBasicMaterial
            color={
              remoteCursor.tool === 'raise'
                ? '#d97706'
                : remoteCursor.tool === 'dig'
                  ? '#0284c7'
                  : remoteCursor.tool === 'water'
                    ? '#0ea5e9'
                    : '#059669'
            }
            transparent
            opacity={0.85}
            depthWrite={false}
          />
        </mesh>
      )}
    </group>
  );
}
