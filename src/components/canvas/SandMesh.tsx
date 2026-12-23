import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import type { ThreeEvent } from '@react-three/fiber';
import {
  SAND_MAX_HEIGHT,
  SAND_SEGMENTS,
  TRAY_DEPTH,
  TRAY_WIDTH,
  WATER_LEVEL,
} from '../../constants/sandtray';
import { SAND_THEMES } from '../../data/catalog';
import type { BrushSettings, InteractionMode, SandThemeId } from '../../types/sandtray';
import { applyBrush, GRID_SIZE, sampleSandHeight } from '../../utils/heightmap';
import { createSandTextures } from '../../utils/sandTexture';

interface SandMeshProps {
  heightmapRef: React.MutableRefObject<Float32Array>;
  terrainVersion: number;
  sandTheme: SandThemeId;
  mode: InteractionMode;
  brush: BrushSettings;
  onTerrainChanged: () => void;
  onSculptStateChange: (sculpting: boolean) => void;
  onBackgroundClick: () => void;
  sandMeshRef: React.MutableRefObject<THREE.Mesh | null>;
}

export function SandMesh({
  heightmapRef,
  terrainVersion,
  sandTheme,
  mode,
  brush,
  onTerrainChanged,
  onSculptStateChange,
  onBackgroundClick,
  sandMeshRef,
}: SandMeshProps) {
  const isSculptingRef = useRef(false);
  const [hoverPoint, setHoverPoint] = useState<[number, number, number] | null>(null);

  const themeConfig = SAND_THEMES[sandTheme];
  const textures = useMemo(() => createSandTextures(sandTheme), [sandTheme]);

  // Build 128x128 PlaneGeometry rotated flat onto XZ plane with vertex colors for wet-sand & elevation shading
  const geometry = useMemo(() => {
    const geo = new THREE.PlaneGeometry(TRAY_WIDTH, TRAY_DEPTH, SAND_SEGMENTS, SAND_SEGMENTS);
    geo.rotateX(-Math.PI / 2);
    const vertexCount = GRID_SIZE * GRID_SIZE;
    const colors = new Float32Array(vertexCount * 3);
    colors.fill(1);
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    return geo;
  }, []);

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
    const count = GRID_SIZE * GRID_SIZE;

    // Wet sand band starts slightly above WATER_LEVEL and deepens below it
    const wetStart = WATER_LEVEL + 0.14;
    const wetFull = WATER_LEVEL - 0.08;

    for (let i = 0; i < count; i++) {
      const h = data[i];
      pos.setY(i, h);

      // Smooth wet-sand darkening near water + subtle dry-ridge warmth on peaks
      let r = 1.0;
      let g = 1.0;
      let b = 1.0;

      if (h < wetStart) {
        const t = Math.max(0, Math.min(1, (wetStart - h) / (wetStart - wetFull)));
        // Smoothstep wet transition
        const wet = t * t * (3 - 2 * t);
        if (sandTheme === 'snow') {
          // Damp slushy blue-tint near water
          r = 1.0 - wet * 0.22;
          g = 1.0 - wet * 0.16;
          b = 1.0 - wet * 0.08;
        } else {
          // Warm golden-brown damp beach sand near water
          r = 1.0 - wet * 0.24;
          g = 1.0 - wet * 0.29;
          b = 1.0 - wet * 0.35;
        }
      } else if (h > 0.05) {
        // Subtle sun-lit dry peak lift so ridges read crisply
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
  }, [terrainVersion, sandTheme]);

  useEffect(() => {
    const handleWindowPointerUp = () => {
      if (isSculptingRef.current) {
        isSculptingRef.current = false;
        onSculptStateChange(false);
      }
    };
    window.addEventListener('pointerup', handleWindowPointerUp);
    return () => window.removeEventListener('pointerup', handleWindowPointerUp);
  }, [onSculptStateChange]);

  const sculptAtPoint = (point: THREE.Vector3) => {
    const changed = applyBrush(
      heightmapRef.current,
      point.x,
      point.z,
      brush.tool,
      brush.size,
      brush.strength
    );
    if (changed) {
      syncGeometryFromHeightmap();
      onTerrainChanged();
    }
  };

  const handlePointerDown = (e: ThreeEvent<PointerEvent>) => {
    if (e.button !== 0) return;

    if (mode === 'sculpt') {
      e.stopPropagation();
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
    brush.tool === 'raise' ? '#d97706' : brush.tool === 'dig' ? '#0284c7' : '#059669';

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
          <ringGeometry args={[Math.max(0.08, brush.size - 0.06), brush.size, 48]} />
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
