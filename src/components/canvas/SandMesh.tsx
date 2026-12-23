import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import type { ThreeEvent } from '@react-three/fiber';
import {
  SAND_MAX_HEIGHT,
  SAND_SEGMENTS,
  TRAY_DEPTH,
  TRAY_WIDTH,
} from '../../constants/sandtray';
import { SAND_THEMES } from '../../data/catalog';
import type { BrushSettings, InteractionMode, SandThemeId, TrayShapeId } from '../../types/sandtray';
import { applyBrush, GRID_SIZE, sampleSandHeight } from '../../utils/heightmap';
import { createSandTextures } from '../../utils/sandTexture';
import { signedDistanceToTray } from '../../utils/trayShape';
import { NO_WATER } from '../../utils/water';

interface SandMeshProps {
  heightmapRef: React.MutableRefObject<Float32Array>;
  waterMapRef: React.MutableRefObject<Float32Array>;
  terrainVersion: number;
  waterVersion: number;
  sandTheme: SandThemeId;
  trayShape: TrayShapeId;
  mode: InteractionMode;
  brush: BrushSettings;
  onTerrainChanged: () => void;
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
  onTerrainChanged,
  onSculptStart,
  onWaterClick,
  onSculptStateChange,
  onBackgroundClick,
  sandMeshRef,
}: SandMeshProps) {
  const isSculptingRef = useRef(false);
  const [hoverPoint, setHoverPoint] = useState<[number, number, number] | null>(null);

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

  const syncGeometryFromHeightmap = () => {
    const pos = geometry.attributes.position as THREE.BufferAttribute;
    const col = geometry.attributes.color as THREE.BufferAttribute;
    const data = heightmapRef.current;
    const waterMap = waterMapRef.current;
    const count = GRID_SIZE * GRID_SIZE;

    for (let i = 0; i < count; i++) {
      // Smoothly taper border vertices near wooden rim so switching shapes never pokes sand over walls
      const rawH = data[i];
      const sd = vertexSignedDists[i];
      const wallTaper = Math.min(1, Math.max(0, -sd / 0.85));
      const localMaxH = 0.72 + (SAND_MAX_HEIGHT - 0.72) * wallTaper;
      const h = Math.min(rawH, localMaxH);
      pos.setY(i, h);

      // Check local water presence (cell itself or 2-cell shoreline border around filled basins)
      let localWaterLevel = waterMap[i];
      if (localWaterLevel >= NO_WATER - 1) {
        const ix = i % GRID_SIZE;
        const iz = (i - ix) / GRID_SIZE;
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

    pos.needsUpdate = true;
    col.needsUpdate = true;
    geometry.computeVertexNormals();
  };

  useEffect(() => {
    syncGeometryFromHeightmap();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [terrainVersion, waterVersion, sandTheme, trayShape]);

  useEffect(() => {
    const endSculpt = () => {
      if (isSculptingRef.current) {
        isSculptingRef.current = false;
        onSculptStateChange(false);
      }
    };
    window.addEventListener('pointerup', endSculpt);
    window.addEventListener('pointercancel', endSculpt);
    return () => {
      window.removeEventListener('pointerup', endSculpt);
      window.removeEventListener('pointercancel', endSculpt);
    };
  }, [onSculptStateChange]);

  const sculptAtPoint = (point: THREE.Vector3) => {
    const changed = applyBrush(
      heightmapRef.current,
      point.x,
      point.z,
      brush.tool,
      brush.size,
      brush.strength,
      trayShape
    );
    if (changed) {
      syncGeometryFromHeightmap();
      onTerrainChanged();
    }
  };

  const handlePointerDown = (e: ThreeEvent<PointerEvent>) => {
    if (e.button !== 0) return;

    // On touch screens, if a second finger touches down (pinch-zoom / pan), yield to OrbitControls
    if (e.nativeEvent.pointerType === 'touch' && !e.nativeEvent.isPrimary) {
      if (isSculptingRef.current) {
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
      isSculptingRef.current = true;
      onSculptStateChange(true);
      sculptAtPoint(e.point);
      const y = sampleSandHeight(heightmapRef.current, e.point.x, e.point.z);
      setHoverPoint([e.point.x, y + 0.03, e.point.z]);
    } else {
      onBackgroundClick();
    }
  };

  const handlePointerMove = (e: ThreeEvent<PointerEvent>) => {
    if (mode !== 'sculpt') {
      if (hoverPoint) setHoverPoint(null);
      return;
    }

    e.stopPropagation();
    const y = sampleSandHeight(heightmapRef.current, e.point.x, e.point.z);
    setHoverPoint([e.point.x, y + 0.03, e.point.z]);

    if (isSculptingRef.current) {
      sculptAtPoint(e.point);
    }
  };

  const handlePointerUp = (e: ThreeEvent<PointerEvent>) => {
    if (isSculptingRef.current) {
      e.stopPropagation();
      isSculptingRef.current = false;
      onSculptStateChange(false);
    }
  };

  const handlePointerOut = () => {
    setHoverPoint(null);
  };

  const brushRingColor =
    brush.tool === 'raise'
      ? '#d97706'
      : brush.tool === 'dig'
        ? '#0284c7'
        : brush.tool === 'water'
          ? '#0ea5e9'
          : '#059669';
  const hoverRingRadius = brush.tool === 'water' ? 0.42 : brush.size;

  const normalScaleVec = useMemo(() => {
    const s = sandTheme === 'snow' ? 0.18 : sandTheme === 'earth' ? 0.42 : 0.28;
    return new THREE.Vector2(s, s);
  }, [sandTheme]);

  return (
    <group>
      <mesh
        ref={sandMeshRef}
        geometry={geometry}
        receiveShadow
        castShadow
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerOut={handlePointerOut}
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

      {mode === 'sculpt' && hoverPoint && (
        <mesh
          position={hoverPoint}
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
      )}
    </group>
  );
}
