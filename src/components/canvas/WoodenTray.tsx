import {
  TRAY_DEPTH,
  TRAY_FLOOR_Y,
  TRAY_WALL_HEIGHT,
  TRAY_WALL_THICKNESS,
  TRAY_WIDTH,
} from '../../constants/sandtray';

export function WoodenTray() {
  const outerW = TRAY_WIDTH + TRAY_WALL_THICKNESS * 2;
  const outerD = TRAY_DEPTH + TRAY_WALL_THICKNESS * 2;
  const wallCenterY = TRAY_FLOOR_Y + TRAY_WALL_HEIGHT / 2;
  const baseBottomY = TRAY_FLOOR_Y - 0.16;

  // Classic warm honey/walnut wood tones
  const woodColor = '#b77f4d';
  const trimColor = '#a66f3f';
  const innerFloorColor = '#2d6f96'; // traditional sandtray blue bottom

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
      <mesh position={[0, baseBottomY + 0.01, 0]} receiveShadow>
        <boxGeometry args={[outerW + 0.25, 0.04, outerD + 0.25]} />
        <meshStandardMaterial color="#c9bfb0" roughness={0.95} />
      </mesh>

      {/* Outer wooden base slab */}
      <mesh position={[0, TRAY_FLOOR_Y - 0.08, 0]} castShadow receiveShadow>
        <boxGeometry args={[outerW, 0.18, outerD]} />
        <meshStandardMaterial color={trimColor} roughness={0.62} metalness={0.04} />
      </mesh>

      {/* Inner blue sandtray floor (visible if digging deep) */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, TRAY_FLOOR_Y + 0.015, 0]}
        receiveShadow
      >
        <planeGeometry args={[TRAY_WIDTH, TRAY_DEPTH]} />
        <meshStandardMaterial color={innerFloorColor} roughness={0.75} metalness={0.05} />
      </mesh>

      {/* North wall (-Z) */}
      <mesh
        position={[0, wallCenterY, -(TRAY_DEPTH / 2 + TRAY_WALL_THICKNESS / 2)]}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[outerW, TRAY_WALL_HEIGHT, TRAY_WALL_THICKNESS]} />
        <meshStandardMaterial color={woodColor} roughness={0.55} metalness={0.04} />
      </mesh>

      {/* South wall (+Z) */}
      <mesh
        position={[0, wallCenterY, TRAY_DEPTH / 2 + TRAY_WALL_THICKNESS / 2]}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[outerW, TRAY_WALL_HEIGHT, TRAY_WALL_THICKNESS]} />
        <meshStandardMaterial color={woodColor} roughness={0.55} metalness={0.04} />
      </mesh>

      {/* West wall (-X) */}
      <mesh
        position={[-(TRAY_WIDTH / 2 + TRAY_WALL_THICKNESS / 2), wallCenterY, 0]}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[TRAY_WALL_THICKNESS, TRAY_WALL_HEIGHT, TRAY_DEPTH]} />
        <meshStandardMaterial color={woodColor} roughness={0.55} metalness={0.04} />
      </mesh>

      {/* East wall (+X) */}
      <mesh
        position={[TRAY_WIDTH / 2 + TRAY_WALL_THICKNESS / 2, wallCenterY, 0]}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[TRAY_WALL_THICKNESS, TRAY_WALL_HEIGHT, TRAY_DEPTH]} />
        <meshStandardMaterial color={woodColor} roughness={0.55} metalness={0.04} />
      </mesh>

      {/* Top rim bevel accents for warm handcrafted feel */}
      <mesh
        position={[0, TRAY_FLOOR_Y + TRAY_WALL_HEIGHT + 0.03, -(TRAY_DEPTH / 2 + TRAY_WALL_THICKNESS / 2)]}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[outerW + 0.08, 0.06, TRAY_WALL_THICKNESS + 0.08]} />
        <meshStandardMaterial color={trimColor} roughness={0.48} metalness={0.05} />
      </mesh>
      <mesh
        position={[0, TRAY_FLOOR_Y + TRAY_WALL_HEIGHT + 0.03, TRAY_DEPTH / 2 + TRAY_WALL_THICKNESS / 2]}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[outerW + 0.08, 0.06, TRAY_WALL_THICKNESS + 0.08]} />
        <meshStandardMaterial color={trimColor} roughness={0.48} metalness={0.05} />
      </mesh>
      <mesh
        position={[-(TRAY_WIDTH / 2 + TRAY_WALL_THICKNESS / 2), TRAY_FLOOR_Y + TRAY_WALL_HEIGHT + 0.03, 0]}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[TRAY_WALL_THICKNESS + 0.08, 0.06, TRAY_DEPTH]} />
        <meshStandardMaterial color={trimColor} roughness={0.48} metalness={0.05} />
      </mesh>
      <mesh
        position={[TRAY_WIDTH / 2 + TRAY_WALL_THICKNESS / 2, TRAY_FLOOR_Y + TRAY_WALL_HEIGHT + 0.03, 0]}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[TRAY_WALL_THICKNESS + 0.08, 0.06, TRAY_DEPTH]} />
        <meshStandardMaterial color={trimColor} roughness={0.48} metalness={0.05} />
      </mesh>
    </group>
  );
}
