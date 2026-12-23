import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { WATER_LEVEL } from '../../constants/sandtray';
import type { TrayShapeId } from '../../types/sandtray';
import { createTray2DShape } from '../../utils/trayShape';

interface WaterPlaneProps {
  trayShape: TrayShapeId;
}

export function WaterPlane({ trayShape }: WaterPlaneProps) {
  const geometry = useMemo(() => {
    const curveSegments = trayShape === 'circle' ? 72 : 12;
    const shape = createTray2DShape(trayShape, -0.02);
    return new THREE.ShapeGeometry(shape, curveSegments);
  }, [trayShape]);

  useEffect(() => {
    return () => {
      geometry.dispose();
    };
  }, [geometry]);

  return (
    <mesh
      geometry={geometry}
      rotation={[-Math.PI / 2, 0, 0]}
      position={[0, WATER_LEVEL, 0]}
      receiveShadow
    >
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
