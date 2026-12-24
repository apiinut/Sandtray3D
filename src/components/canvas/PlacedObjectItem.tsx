import { memo } from 'react';
import type { ThreeEvent } from '@react-three/fiber';
import type { CatalogItem, InteractionMode, PlacedObject } from '../../types/sandtray';
import { GLTFModelWithFallback } from './GLTFModel';
import { ProceduralModel } from './ProceduralModels';

interface PlacedObjectItemProps {
  item: PlacedObject;
  catalogItem: CatalogItem | undefined;
  sandY: number;
  mode: InteractionMode;
  isSelected: boolean;
  onSelect: (id: string) => void;
  onStartDrag: (id: string, clientX: number, clientY: number) => void;
}

export const PlacedObjectItem = memo(function PlacedObjectItem({
  item,
  catalogItem,
  sandY,
  mode,
  isSelected,
  onSelect,
  onStartDrag,
}: PlacedObjectItemProps) {
  const finalY = sandY + item.heightOffset;
  const sizeFactor = catalogItem?.sizeFactor ?? 1;
  const ringFactor = Math.max(0.45, Math.min(1.4, sizeFactor));

  const handlePointerDown = (e: ThreeEvent<PointerEvent>) => {
    if (mode !== 'select' || e.button !== 0) return;
    e.stopPropagation();
    onSelect(item.id);
    onStartDrag(item.id, e.nativeEvent.clientX, e.nativeEvent.clientY);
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
        <GLTFModelWithFallback
          url={catalogItem.modelUrl}
          sizeFactor={sizeFactor}
          fallback={fallbackModel}
        />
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
          <ringGeometry args={[0.56 * ringFactor, 0.68 * ringFactor, 40]} />
          <meshBasicMaterial color="#d97706" transparent opacity={0.9} depthWrite={false} />
        </mesh>
      )}
    </group>
  );
});
