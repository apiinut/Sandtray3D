import { TRAY_DEPTH, TRAY_WIDTH, WATER_LEVEL } from '../../constants/sandtray';

export function WaterPlane() {
  return (
    <mesh
      rotation={[-Math.PI / 2, 0, 0]}
      position={[0, WATER_LEVEL, 0]}
      receiveShadow
    >
      <planeGeometry args={[TRAY_WIDTH - 0.04, TRAY_DEPTH - 0.04]} />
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
