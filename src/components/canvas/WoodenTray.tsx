import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import {
  TRAY_FLOOR_Y,
  TRAY_WALL_HEIGHT,
  TRAY_WALL_THICKNESS,
} from '../../constants/sandtray';
import type { TrayShapeId } from '../../types/sandtray';
import {
  createTray2DHolePath,
  createTray2DShape,
  deriveTrimColor,
} from '../../utils/trayShape';

interface WoodenTrayProps {
  trayShape: TrayShapeId;
  trayColor: string;
}

export function WoodenTray({ trayShape, trayColor }: WoodenTrayProps) {
  const baseBottomY = TRAY_FLOOR_Y - 0.16;
  const trimColor = useMemo(() => deriveTrimColor(trayColor, 0.15), [trayColor]);
  const innerFloorColor = '#2d6f96'; // traditional sandtray blue bottom

  const geometries = useMemo(() => {
    const curveSegments = trayShape === 'circle' ? 72 : 12;

    // Felt pad under tray
    const padShape = createTray2DShape(trayShape, TRAY_WALL_THICKNESS + 0.14);
    const padGeo = new THREE.ExtrudeGeometry(padShape, {
      depth: 0.04,
      bevelEnabled: false,
      curveSegments,
    });

    // Outer wooden base slab
    const baseShape = createTray2DShape(trayShape, TRAY_WALL_THICKNESS);
    const baseGeo = new THREE.ExtrudeGeometry(baseShape, {
      depth: 0.18,
      bevelEnabled: false,
      curveSegments,
    });

    // Inner blue floor
    const innerShape = createTray2DShape(trayShape, 0.01);
    const floorGeo = new THREE.ShapeGeometry(innerShape, curveSegments);

    // Main hollow walls
    const wallShape = createTray2DShape(trayShape, TRAY_WALL_THICKNESS);
    wallShape.holes.push(createTray2DHolePath(trayShape, 0));
    const wallGeo = new THREE.ExtrudeGeometry(wallShape, {
      depth: TRAY_WALL_HEIGHT,
      bevelEnabled: false,
      curveSegments,
    });

    // Top beveled rim accent
    const rimShape = createTray2DShape(trayShape, TRAY_WALL_THICKNESS + 0.04);
    rimShape.holes.push(createTray2DHolePath(trayShape, -0.02));
    const rimGeo = new THREE.ExtrudeGeometry(rimShape, {
      depth: 0.055,
      bevelEnabled: true,
      bevelThickness: 0.018,
      bevelSize: 0.018,
      bevelSegments: 2,
      curveSegments,
    });

    return { padGeo, baseGeo, floorGeo, wallGeo, rimGeo };
  }, [trayShape]);

  useEffect(() => {
    return () => {
      geometries.padGeo.dispose();
      geometries.baseGeo.dispose();
      geometries.floorGeo.dispose();
      geometries.wallGeo.dispose();
      geometries.rimGeo.dispose();
    };
  }, [geometries]);

  return (
    <group>
      {/* Soft neutral studio tabletop surface */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, baseBottomY - 0.01, 0]}
        receiveShadow
      >
        <planeGeometry args={[90, 90]} />
        <meshStandardMaterial color="#e7e1d7" roughness={0.92} metalness={0.0} />
      </mesh>

      {/* Subtle shadow-catching felt pad under the tray */}
      <mesh
        geometry={geometries.padGeo}
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, baseBottomY - 0.01, 0]}
        receiveShadow
      >
        <meshStandardMaterial color="#c9bfb0" roughness={0.95} />
      </mesh>

      {/* Outer wooden base slab */}
      <mesh
        geometry={geometries.baseGeo}
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, TRAY_FLOOR_Y - 0.17, 0]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial color={trimColor} roughness={0.62} metalness={0.04} />
      </mesh>

      {/* Inner blue sandtray floor (visible if digging deep) */}
      <mesh
        geometry={geometries.floorGeo}
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, TRAY_FLOOR_Y + 0.015, 0]}
        receiveShadow
      >
        <meshStandardMaterial color={innerFloorColor} roughness={0.75} metalness={0.05} />
      </mesh>

      {/* Hollow tray walls */}
      <mesh
        geometry={geometries.wallGeo}
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, TRAY_FLOOR_Y, 0]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial color={trayColor} roughness={0.55} metalness={0.04} />
      </mesh>

      {/* Top rim bevel accent for warm handcrafted feel */}
      <mesh
        geometry={geometries.rimGeo}
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, TRAY_FLOOR_Y + TRAY_WALL_HEIGHT, 0]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial color={trimColor} roughness={0.48} metalness={0.05} />
      </mesh>
    </group>
  );
}
