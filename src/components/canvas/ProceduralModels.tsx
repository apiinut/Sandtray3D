import { useEffect, useMemo } from 'react';
import * as THREE from 'three';

function TreeModel() {
  return (
    <group>
      <mesh position={[0, 0.35, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.09, 0.14, 0.7, 10]} />
        <meshStandardMaterial color="#7c5436" roughness={0.85} />
      </mesh>
      <mesh position={[0, 0.92, 0]} castShadow receiveShadow>
        <dodecahedronGeometry args={[0.48, 1]} />
        <meshStandardMaterial color="#518253" roughness={0.8} />
      </mesh>
      <mesh position={[0.24, 0.78, 0.15]} castShadow receiveShadow>
        <dodecahedronGeometry args={[0.3, 1]} />
        <meshStandardMaterial color="#5e925d" roughness={0.8} />
      </mesh>
      <mesh position={[-0.22, 0.82, -0.14]} castShadow receiveShadow>
        <dodecahedronGeometry args={[0.28, 1]} />
        <meshStandardMaterial color="#467349" roughness={0.8} />
      </mesh>
    </group>
  );
}

function PineModel() {
  return (
    <group>
      <mesh position={[0, 0.22, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.08, 0.11, 0.44, 8]} />
        <meshStandardMaterial color="#6e4a30" roughness={0.88} />
      </mesh>
      <mesh position={[0, 0.58, 0]} castShadow receiveShadow>
        <coneGeometry args={[0.48, 0.65, 8]} />
        <meshStandardMaterial color="#2f6547" roughness={0.82} />
      </mesh>
      <mesh position={[0, 0.95, 0]} castShadow receiveShadow>
        <coneGeometry args={[0.37, 0.58, 8]} />
        <meshStandardMaterial color="#387352" roughness={0.82} />
      </mesh>
      <mesh position={[0, 1.28, 0]} castShadow receiveShadow>
        <coneGeometry args={[0.24, 0.46, 8]} />
        <meshStandardMaterial color="#43835f" roughness={0.82} />
      </mesh>
    </group>
  );
}

function HouseModel() {
  return (
    <group>
      <mesh position={[0, 0.34, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.92, 0.68, 0.78]} />
        <meshStandardMaterial color="#efe5d5" roughness={0.78} />
      </mesh>
      <mesh position={[0, 0.9, 0]} rotation={[0, Math.PI / 4, 0]} castShadow receiveShadow>
        <coneGeometry args={[0.74, 0.52, 4]} />
        <meshStandardMaterial color="#c45c42" roughness={0.7} />
      </mesh>
      <mesh position={[0.22, 0.95, -0.14]} castShadow receiveShadow>
        <boxGeometry args={[0.14, 0.38, 0.14]} />
        <meshStandardMaterial color="#9e5340" roughness={0.82} />
      </mesh>
      <mesh position={[0, 0.2, 0.4]} castShadow>
        <boxGeometry args={[0.22, 0.38, 0.04]} />
        <meshStandardMaterial color="#7d4f32" roughness={0.75} />
      </mesh>
      <mesh position={[-0.27, 0.4, 0.4]}>
        <boxGeometry args={[0.16, 0.16, 0.03]} />
        <meshStandardMaterial color="#f6d186" emissive="#d99a36" emissiveIntensity={0.25} roughness={0.35} />
      </mesh>
      <mesh position={[0.27, 0.4, 0.4]}>
        <boxGeometry args={[0.16, 0.16, 0.03]} />
        <meshStandardMaterial color="#f6d186" emissive="#d99a36" emissiveIntensity={0.25} roughness={0.35} />
      </mesh>
    </group>
  );
}

function CastleModel() {
  const stone = '#b5aba0';
  const roof = '#526f8f';
  const corners: [number, number][] = [
    [-0.45, -0.45],
    [0.45, -0.45],
    [-0.45, 0.45],
    [0.45, 0.45],
  ];

  return (
    <group>
      <mesh position={[0, 0.45, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.88, 0.9, 0.88]} />
        <meshStandardMaterial color={stone} roughness={0.85} />
      </mesh>
      <mesh position={[0, 1.05, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.22, 0.25, 0.55, 10]} />
        <meshStandardMaterial color="#c2b8ad" roughness={0.82} />
      </mesh>
      <mesh position={[0, 1.48, 0]} castShadow>
        <coneGeometry args={[0.28, 0.38, 10]} />
        <meshStandardMaterial color={roof} roughness={0.62} />
      </mesh>
      {corners.map(([cx, cz], idx) => (
        <group key={idx} position={[cx, 0, cz]}>
          <mesh position={[0, 0.56, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[0.16, 0.18, 1.12, 10]} />
            <meshStandardMaterial color={stone} roughness={0.85} />
          </mesh>
          <mesh position={[0, 1.26, 0]} castShadow>
            <coneGeometry args={[0.21, 0.32, 10]} />
            <meshStandardMaterial color={roof} roughness={0.62} />
          </mesh>
        </group>
      ))}
      <mesh position={[0, 0.22, 0.45]} castShadow>
        <boxGeometry args={[0.28, 0.44, 0.05]} />
        <meshStandardMaterial color="#6e472d" roughness={0.8} />
      </mesh>
    </group>
  );
}

function RockModel() {
  return (
    <group>
      <mesh position={[0, 0.24, 0]} scale={[1.15, 0.72, 0.95]} rotation={[0.2, 0.5, 0.1]} castShadow receiveShadow>
        <dodecahedronGeometry args={[0.38, 0]} />
        <meshStandardMaterial color="#87827b" roughness={0.92} flatShading />
      </mesh>
      <mesh position={[0.3, 0.15, 0.18]} scale={[0.9, 0.65, 0.85]} rotation={[0.4, 1.1, 0.2]} castShadow receiveShadow>
        <dodecahedronGeometry args={[0.24, 0]} />
        <meshStandardMaterial color="#9b958d" roughness={0.9} flatShading />
      </mesh>
      <mesh position={[-0.28, 0.12, -0.14]} scale={[0.85, 0.58, 0.9]} rotation={[0.1, 2.0, 0.3]} castShadow receiveShadow>
        <dodecahedronGeometry args={[0.22, 0]} />
        <meshStandardMaterial color="#75706a" roughness={0.94} flatShading />
      </mesh>
    </group>
  );
}

function BoatModel() {
  return (
    <group>
      <mesh position={[0, 0.14, 0]} scale={[1.6, 0.55, 0.75]} castShadow receiveShadow>
        <cylinderGeometry args={[0.42, 0.26, 0.48, 8]} />
        <meshStandardMaterial color="#9b5f38" roughness={0.68} />
      </mesh>
      <mesh position={[0, 0.26, 0]} scale={[1.45, 0.1, 0.65]} receiveShadow>
        <cylinderGeometry args={[0.4, 0.4, 0.35, 8]} />
        <meshStandardMaterial color="#c99562" roughness={0.75} />
      </mesh>
      <mesh position={[0.05, 0.7, 0]} castShadow>
        <cylinderGeometry args={[0.025, 0.03, 0.95, 8]} />
        <meshStandardMaterial color="#6e4429" roughness={0.8} />
      </mesh>
      <mesh position={[-0.14, 0.75, 0]} rotation={[0, 0, -0.06]} castShadow>
        <boxGeometry args={[0.42, 0.64, 0.03]} />
        <meshStandardMaterial color="#f7f3eb" roughness={0.7} />
      </mesh>
      <mesh position={[0.13, 1.13, 0]} castShadow>
        <boxGeometry args={[0.16, 0.07, 0.02]} />
        <meshStandardMaterial color="#cf5343" roughness={0.6} />
      </mesh>
    </group>
  );
}

function PersonModel() {
  return (
    <group>
      <mesh position={[0, 0.04, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.2, 0.22, 0.08, 16]} />
        <meshStandardMaterial color="#8c5e3c" roughness={0.7} />
      </mesh>
      <mesh position={[0, 0.36, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.13, 0.2, 0.58, 16]} />
        <meshStandardMaterial color="#d47d57" roughness={0.62} />
      </mesh>
      <mesh position={[0, 0.79, 0]} castShadow receiveShadow>
        <sphereGeometry args={[0.16, 16, 16]} />
        <meshStandardMaterial color="#f0caa3" roughness={0.58} />
      </mesh>
    </group>
  );
}

function CatModel() {
  const fur = '#dd9c58';
  const earInner = '#f2c3a7';
  return (
    <group>
      <mesh position={[0, 0.24, 0]} castShadow receiveShadow>
        <capsuleGeometry args={[0.16, 0.22, 8, 14]} />
        <meshStandardMaterial color={fur} roughness={0.75} />
      </mesh>
      <mesh position={[0, 0.52, 0.08]} castShadow receiveShadow>
        <sphereGeometry args={[0.15, 16, 16]} />
        <meshStandardMaterial color={fur} roughness={0.72} />
      </mesh>
      <mesh position={[-0.09, 0.67, 0.08]} rotation={[0, 0, 0.22]} castShadow>
        <coneGeometry args={[0.055, 0.13, 4]} />
        <meshStandardMaterial color={fur} roughness={0.75} />
      </mesh>
      <mesh position={[0.09, 0.67, 0.08]} rotation={[0, 0, -0.22]} castShadow>
        <coneGeometry args={[0.055, 0.13, 4]} />
        <meshStandardMaterial color={fur} roughness={0.75} />
      </mesh>
      <mesh position={[0, 0.5, 0.225]}>
        <sphereGeometry args={[0.022, 8, 8]} />
        <meshStandardMaterial color={earInner} roughness={0.6} />
      </mesh>
      <mesh position={[0, 0.26, -0.2]} rotation={[-0.45, 0, 0]} castShadow>
        <capsuleGeometry args={[0.035, 0.28, 6, 10]} />
        <meshStandardMaterial color={fur} roughness={0.75} />
      </mesh>
    </group>
  );
}

function BridgeModel() {
  const slats = [-0.66, -0.44, -0.22, 0, 0.22, 0.44, 0.66];
  const posts = [-0.65, 0, 0.65];

  return (
    <group>
      {slats.map((x, idx) => {
        const norm = x / 0.72;
        const archY = 0.08 + (1 - norm * norm) * 0.22;
        const tilt = -norm * 0.34;
        return (
          <mesh
            key={idx}
            position={[x, archY, 0]}
            rotation={[0, 0, tilt]}
            castShadow
            receiveShadow
          >
            <boxGeometry args={[0.19, 0.06, 0.64]} />
            <meshStandardMaterial color="#a67244" roughness={0.78} />
          </mesh>
        );
      })}
      {[-0.29, 0.29].map((z, sIdx) => (
        <group key={sIdx}>
          {posts.map((x, pIdx) => {
            const norm = x / 0.72;
            const baseY = 0.08 + (1 - norm * norm) * 0.22;
            return (
              <mesh key={pIdx} position={[x, baseY + 0.18, z]} castShadow>
                <boxGeometry args={[0.06, 0.34, 0.06]} />
                <meshStandardMaterial color="#7e522e" roughness={0.8} />
              </mesh>
            );
          })}
          <mesh position={[-0.33, 0.43, z]} rotation={[0, 0, 0.28]} castShadow>
            <boxGeometry args={[0.72, 0.05, 0.05]} />
            <meshStandardMaterial color="#8f5f37" roughness={0.76} />
          </mesh>
          <mesh position={[0.33, 0.43, z]} rotation={[0, 0, -0.28]} castShadow>
            <boxGeometry args={[0.72, 0.05, 0.05]} />
            <meshStandardMaterial color="#8f5f37" roughness={0.76} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function FenceModel() {
  const pickets = [-0.54, -0.36, -0.18, 0, 0.18, 0.36, 0.54];
  return (
    <group>
      {/* Horizontal rails */}
      <mesh position={[0, 0.16, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.22, 0.07, 0.06]} />
        <meshStandardMaterial color="#9c6a3e" roughness={0.8} />
      </mesh>
      <mesh position={[0, 0.38, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.22, 0.07, 0.06]} />
        <meshStandardMaterial color="#9c6a3e" roughness={0.8} />
      </mesh>
      {/* Vertical pickets */}
      {pickets.map((x, idx) => (
        <group key={idx} position={[x, 0, 0.03]}>
          <mesh position={[0, 0.26, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.1, 0.52, 0.04]} />
            <meshStandardMaterial color="#b58050" roughness={0.78} />
          </mesh>
          <mesh position={[0, 0.55, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
            <coneGeometry args={[0.068, 0.08, 4]} />
            <meshStandardMaterial color="#b58050" roughness={0.78} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function StarModel() {
  const starGeo = useMemo(() => {
    const shape = new THREE.Shape();
    const spikes = 5;
    const outerR = 0.4;
    const innerR = 0.18;

    for (let i = 0; i < spikes * 2; i++) {
      const r = i % 2 === 0 ? outerR : innerR;
      const angle = (i * Math.PI) / spikes + Math.PI / 2;
      const x = Math.cos(angle) * r;
      const y = Math.sin(angle) * r;
      if (i === 0) shape.moveTo(x, y);
      else shape.lineTo(x, y);
    }
    shape.closePath();

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.12,
      bevelEnabled: true,
      bevelThickness: 0.035,
      bevelSize: 0.03,
      bevelSegments: 2,
    });
    geo.center();
    return geo;
  }, []);

  useEffect(() => () => starGeo.dispose(), [starGeo]);

  return (
    <group>
      <mesh geometry={starGeo} position={[0, 0.42, 0]} castShadow receiveShadow>
        <meshStandardMaterial
          color="#f0be4a"
          metalness={0.35}
          roughness={0.28}
          emissive="#c48a1c"
          emissiveIntensity={0.12}
        />
      </mesh>
    </group>
  );
}

function HeartModel() {
  const heartGeo = useMemo(() => {
    const shape = new THREE.Shape();
    shape.moveTo(0, -0.32);
    shape.bezierCurveTo(0.05, -0.25, 0.42, 0.02, 0.42, 0.22);
    shape.bezierCurveTo(0.42, 0.42, 0.16, 0.48, 0, 0.28);
    shape.bezierCurveTo(-0.16, 0.48, -0.42, 0.42, -0.42, 0.22);
    shape.bezierCurveTo(-0.42, 0.02, -0.05, -0.25, 0, -0.32);

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.14,
      bevelEnabled: true,
      bevelThickness: 0.05,
      bevelSize: 0.04,
      bevelSegments: 3,
    });
    geo.center();
    return geo;
  }, []);

  useEffect(() => () => heartGeo.dispose(), [heartGeo]);

  return (
    <group>
      <mesh geometry={heartGeo} position={[0, 0.42, 0]} castShadow receiveShadow>
        <meshStandardMaterial
          color="#df5c72"
          roughness={0.36}
          metalness={0.08}
          emissive="#9e2a40"
          emissiveIntensity={0.08}
        />
      </mesh>
    </group>
  );
}

function GenericFallbackModel({ color = '#b48a60' }: { color?: string }) {
  return (
    <mesh position={[0, 0.3, 0]} castShadow receiveShadow>
      <dodecahedronGeometry args={[0.3, 1]} />
      <meshStandardMaterial color={color} roughness={0.6} />
    </mesh>
  );
}

export function ProceduralModel({ type, color }: { type: string; color?: string }) {
  switch (type) {
    case 'tree':
      return <TreeModel />;
    case 'pine':
      return <PineModel />;
    case 'house':
      return <HouseModel />;
    case 'castle':
      return <CastleModel />;
    case 'rock':
      return <RockModel />;
    case 'boat':
      return <BoatModel />;
    case 'person':
      return <PersonModel />;
    case 'cat':
      return <CatModel />;
    case 'bridge':
      return <BridgeModel />;
    case 'fence':
      return <FenceModel />;
    case 'star':
      return <StarModel />;
    case 'heart':
      return <HeartModel />;
    default:
      return <GenericFallbackModel color={color} />;
  }
}
