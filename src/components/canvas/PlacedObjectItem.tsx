import type { ThreeEvent } from '@react-three/fiber';
import type { CatalogItem, InteractionMode, PlacedObject } from '../../types/sandtray';
import { sampleSandHeight } from '../../utils/heightmap';
import { GLTFModelWithFallback } from './GLTFModel';
import { ProceduralModel } from './ProceduralModels';

interface PlacedObjectItemProps {
  item: PlacedObject;
  catalogItem: CatalogItem | undefined;
  heightmapRef: React.MutableRefObject<Float32Array>;
  terrainVersion: number;
  mode: InteractionMode;
  isSelected: boolean;
  onSelect: (id: string) => void;
  onStartDrag: (id: string, grabOffsetX: number, grabOffsetZ: number) => void;
}

export function PlacedObjectItem({
  item,
  catalogItem,
  heightmapRef,
  terrainVersion: _terrainVersion,
  mode,
  isSelected,
  onSelect,
  onStartDrag,
}: PlacedObjectItemProps) {
  const sandY = sampleSandHeight(heightmapRef.current, item.x, item.z);
  const finalY = sandY + item.heightOffset;

  const handlePointerDown = (e: ThreeEvent<PointerEvent>) => {
    if (mode !== 'select' || e.button !== 0) return;
    e.stopPropagation();
    onSelect(item.id);
    onStartDrag(item.id, item.x - e.point.x, item.z - e.point.z);
  };

  const fallbackModel = (
    <ProceduralModel type={item.catalogId} color={catalogItem?.color} />
  );

  return (
    <group
      position={[item.x, finalY, item.z]}
      rotation={[0, item.rotationY, 0]}
      scale={item.scale}
      onPointerDown={handlePointerDown}
    >
      {catalogItem?.modelUrl ? (
        <GLTFModelWithFallback url={catalogItem.modelUrl} fallback={fallbackModel} />
      ) : (
        fallbackModel
      )}

      {/* Subtle highlight ring on the ground when selected */}
      {isSelected && (
        <mesh
          position={[0, 0.03 - item.heightOffset / Math.max(0.2, item.scale), 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          raycast={() => null}
        >
          <ringGeometry args={[0.56, 0.68, 40]} />
          <meshBasicMaterial color="#d97706" transparent opacity={0.9} depthWrite={false} />
        </mesh>
      )}
    </group>
  );
}
