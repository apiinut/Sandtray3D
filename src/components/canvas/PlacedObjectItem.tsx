import { memo, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import type { ThreeEvent } from '@react-three/fiber';
import { Html, TransformControls } from '@react-three/drei';
import {
  ChevronDown,
  Move,
  Rotate3d,
  RotateCcw,
  RotateCw,
  Trash2,
} from 'lucide-react';
import type { Translations } from '../../i18n/translations';
import type { CatalogItem, InteractionMode, PlacedObject } from '../../types/sandtray';
import { registerModelBounds } from '../../utils/objectPhysics';
import { detectPosture, POSTURE_LIST, type PostureConfig } from '../../utils/posture';
import { GLTFModelWithFallback } from './GLTFModel';
import { ProceduralModel } from './ProceduralModels';

interface PlacedObjectItemProps {
  item: PlacedObject;
  catalogItem: CatalogItem | undefined;
  bottomY: number;
  centerY: number;
  localCenterY: number;
  height: number;
  halfX: number;
  halfZ: number;
  offsetX: number;
  offsetZ: number;
  mode: InteractionMode;
  isSelected: boolean;
  isFineTuneOpen: boolean;
  isFreeRotateOpen: boolean;
  t: Translations;
  onSelect: (id: string) => void;
  onStartDrag: (id: string, clientX: number, clientY: number) => void;
  onBeginEdit: () => void;
  onUpdateObject: (id: string, patch: Partial<PlacedObject>) => void;
  onRotateStep: (id: string, deltaRad: number) => void;
  onSelectPosture: (id: string, posture: PostureConfig) => void;
  onToggleFineTune: () => void;
  onToggleFreeRotate: () => void;
  onGizmoDraggingChange: (dragging: boolean) => void;
  onDelete: (id: string) => void;
}

export const PlacedObjectItem = memo(function PlacedObjectItem({
  item,
  catalogItem,
  bottomY,
  centerY,
  localCenterY,
  height,
  halfX,
  halfZ,
  offsetX,
  offsetZ,
  mode,
  isSelected,
  isFineTuneOpen,
  isFreeRotateOpen,
  t,
  onSelect,
  onStartDrag,
  onBeginEdit,
  onUpdateObject,
  onRotateStep,
  onSelectPosture,
  onToggleFineTune,
  onToggleFreeRotate,
  onGizmoDraggingChange,
  onDelete,
}: PlacedObjectItemProps) {
  const proceduralRef = useRef<THREE.Group | null>(null);
  const [pivotGroup, setPivotGroup] = useState<THREE.Group | null>(null);
  const isGizmoActiveRef = useRef(false);
  const [postureMenuOpen, setPostureMenuOpen] = useState(false);
  const sizeFactor = catalogItem?.sizeFactor ?? 1;
  const ringRadius = Math.max(0.34, Math.min(1.6, Math.max(halfX, halfZ) + 0.16));

  useEffect(() => {
    if (!isSelected) {
      setPostureMenuOpen(false);
    }
  }, [isSelected]);

  // Keep pivotGroup rotation in sync with React state when not actively dragging gizmo
  useEffect(() => {
    if (!pivotGroup || isGizmoActiveRef.current) return;
    pivotGroup.rotation.set(item.rotationX ?? 0, item.rotationY, item.rotationZ ?? 0, 'XYZ');
  }, [pivotGroup, item.rotationX, item.rotationY, item.rotationZ]);

  // Measure procedural starter models once on mount so their collision boxes match their geometry
  useEffect(() => {
    if (catalogItem?.modelUrl || !proceduralRef.current) return;
    proceduralRef.current.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(proceduralRef.current);
    if (!box.isEmpty()) {
      const size = new THREE.Vector3();
      box.getSize(size);
      const invS = item.scale > 0.01 ? 1 / item.scale : 1;
      registerModelBounds(item.catalogId, {
        width: size.x * invS,
        height: size.y * invS,
        depth: size.z * invS,
      });
    }
  }, [catalogItem?.modelUrl, item.catalogId, item.scale]);

  const handlePointerDown = (e: ThreeEvent<PointerEvent>) => {
    if (mode !== 'select' || e.button !== 0) return;
    // When Free 3D Rotate gizmo is open on this selected object, let the gizmo handle drags
    if (isSelected && isFreeRotateOpen) return;
    e.stopPropagation();
    onSelect(item.id);
    onStartDrag(item.id, e.nativeEvent.clientX, e.nativeEvent.clientY);
  };

  const fallbackModel = (
    <group ref={proceduralRef}>
      <ProceduralModel type={item.catalogId} color={catalogItem?.color} />
    </group>
  );

  const activePosture = detectPosture(item.rotationX ?? 0, item.rotationZ ?? 0);
  const postureLabel = activePosture
    ? t.postures[activePosture] ?? activePosture
    : t.customPosture;
  const displayName = catalogItem?.name ?? item.catalogId;
  const showGizmo = isSelected && isFreeRotateOpen && mode === 'select' && pivotGroup !== null;

  return (
    <group position={[item.x, bottomY, item.z]} onPointerDown={handlePointerDown}>
      {/* Pivot group centered at the exact geometric center of the object (0, centerY, 0).
          Rotation is synced imperatively in useEffect when not dragging the gizmo so
          TransformControls never fights React re-renders. */}
      <group ref={setPivotGroup} position={[0, centerY, 0]}>
        {/* Shift model down by localCenterY so its geometric center sits at the pivot origin */}
        <group scale={item.scale}>
          <group position={[0, -localCenterY, 0]}>
            {catalogItem?.modelUrl ? (
              <GLTFModelWithFallback
                url={catalogItem.modelUrl}
                sizeFactor={sizeFactor}
                catalogId={item.catalogId}
                fallback={fallbackModel}
              />
            ) : (
              fallbackModel
            )}
          </group>
        </group>
      </group>

      {/* Free 3D Rotation Gizmo (X/Y/Z rings + free trackball sphere) centered on the object */}
      {showGizmo && (
        <TransformControls
          object={pivotGroup}
          mode="rotate"
          size={0.85}
          onMouseDown={() => {
            isGizmoActiveRef.current = true;
            onGizmoDraggingChange(true);
            onBeginEdit();
          }}
          onMouseUp={() => {
            if (pivotGroup) {
              onUpdateObject(item.id, {
                rotationX: pivotGroup.rotation.x,
                rotationY: pivotGroup.rotation.y,
                rotationZ: pivotGroup.rotation.z,
              });
            }
            isGizmoActiveRef.current = false;
            onGizmoDraggingChange(false);
          }}
        />
      )}

      {/* Crisp selection ring stays flat on the support plane regardless of 3D rotation */}
      {isSelected && (
        <mesh
          position={[offsetX, 0.025, offsetZ]}
          rotation={[-Math.PI / 2, 0, 0]}
          raycast={() => null}
        >
          <ringGeometry args={[ringRadius * 0.86, ringRadius, 48]} />
          <meshBasicMaterial color="#3b82b6" transparent opacity={0.92} depthWrite={false} />
        </mesh>
      )}

      {/* Floating Contextual Menu directly above the selected 3D object */}
      {isSelected && (
        <Html
          position={[offsetX, Math.max(0.6, height) + (isFreeRotateOpen ? 0.95 : 0.48), offsetZ]}
          center
          zIndexRange={[25, 0]}
          style={{ pointerEvents: 'auto' }}
        >
          <div
            onPointerDown={(e) => e.stopPropagation()}
            onMouseDown={(e) => e.stopPropagation()}
            onClick={(e) => e.stopPropagation()}
            className="relative flex select-none items-center gap-1 whitespace-nowrap rounded-2xl border border-stone-200/90 bg-white/95 px-2.5 py-1.5 text-stone-800 shadow-lg ring-1 ring-black/5 backdrop-blur-md"
          >
            {/* Object Name (full name, no truncation) */}
            <span className="pr-1.5 text-xs font-semibold text-stone-800">
              {displayName}
            </span>

            {/* Rotate Left -45° */}
            <button
              type="button"
              title={t.rotateLeft}
              onClick={() => onRotateStep(item.id, -Math.PI / 4)}
              className="flex h-7 w-7 items-center justify-center rounded-lg text-stone-700 transition-colors hover:bg-stone-100 active:scale-95"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>

            {/* Rotate Right +45° */}
            <button
              type="button"
              title={t.rotateRight}
              onClick={() => onRotateStep(item.id, Math.PI / 4)}
              className="flex h-7 w-7 items-center justify-center rounded-lg text-stone-700 transition-colors hover:bg-stone-100 active:scale-95"
            >
              <RotateCw className="h-3.5 w-3.5" />
            </button>

            {/* Free 3D Center-Pivot Rotation Gizmo Toggle */}
            <button
              type="button"
              title={t.freeRotate}
              onClick={onToggleFreeRotate}
              className={`flex h-7 w-7 items-center justify-center rounded-lg transition-colors active:scale-95 ${
                isFreeRotateOpen
                  ? 'bg-amber-500 text-white shadow-sm'
                  : 'text-stone-700 hover:bg-stone-100'
              }`}
            >
              <Rotate3d className="h-3.5 w-3.5" />
            </button>

            {/* Posture Dropdown (opens upward, solid white background) */}
            <div className="relative">
              <button
                type="button"
                title={t.posture}
                onClick={() => setPostureMenuOpen((v) => !v)}
                className={`flex h-7 items-center gap-1 rounded-lg px-2 text-xs font-medium transition-colors ${
                  postureMenuOpen
                    ? 'bg-stone-100 text-stone-900'
                    : 'text-stone-700 hover:bg-stone-100'
                }`}
              >
                {catalogItem?.thumbnailUrl && (
                  <img
                    src={catalogItem.thumbnailUrl}
                    alt=""
                    className="h-4 w-4 object-contain"
                    draggable={false}
                  />
                )}
                <span>{postureLabel}</span>
                <ChevronDown className="h-3 w-3 text-stone-500" />
              </button>

              {postureMenuOpen && (
                <div className="absolute bottom-full left-1/2 mb-2 w-36 -translate-x-1/2 overflow-hidden rounded-xl border border-stone-200 bg-white p-1 shadow-xl ring-1 ring-black/10">
                  {POSTURE_LIST.map((p) => {
                    const active = activePosture === p.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          onSelectPosture(item.id, p);
                          setPostureMenuOpen(false);
                        }}
                        className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs font-medium transition-colors ${
                          active
                            ? 'bg-sky-50 text-sky-700 font-semibold'
                            : 'text-stone-700 hover:bg-stone-100'
                        }`}
                      >
                        <span>{t.postures[p.id] ?? p.id}</span>
                        {active && <span className="h-1.5 w-1.5 rounded-full bg-sky-500" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Fine-tune Transform Sliders Toggle */}
            <button
              type="button"
              title={t.fineTune}
              onClick={onToggleFineTune}
              className={`flex h-7 w-7 items-center justify-center rounded-lg transition-colors active:scale-95 ${
                isFineTuneOpen
                  ? 'bg-sky-100 text-sky-700'
                  : 'text-stone-700 hover:bg-stone-100'
              }`}
            >
              <Move className="h-3.5 w-3.5" />
            </button>

            {/* Delete */}
            <button
              type="button"
              title={t.delete}
              onClick={() => onDelete(item.id)}
              className="flex h-7 w-7 items-center justify-center rounded-lg text-stone-700 transition-colors hover:bg-red-50 hover:text-red-600 active:scale-95"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </Html>
      )}
    </group>
  );
});
