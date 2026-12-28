import { memo, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { useThree, type ThreeEvent } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import {
  ArrowDownToLine,
  ChevronDown,
  Cloud,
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
  onStartDrag: (id: string, clientX: number, clientY: number, hitY?: number) => void;
  onBeginEdit: () => void;
  onUpdateObject: (id: string, patch: Partial<PlacedObject>) => void;
  onRotateStep: (id: string, deltaRad: number) => void;
  onSelectPosture: (id: string, posture: PostureConfig) => void;
  onToggleFineTune: () => void;
  onToggleFreeRotate: () => void;
  onToggleFloat: (id: string) => void;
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
  onToggleFloat,
  onGizmoDraggingChange,
  onDelete,
}: PlacedObjectItemProps) {
  const { camera } = useThree();
  const proceduralRef = useRef<THREE.Group | null>(null);
  const pivotGroupRef = useRef<THREE.Group | null>(null);
  const freeRotateDragRef = useRef<{
    lastX: number;
    lastY: number;
    quat: THREE.Quaternion;
  } | null>(null);
  const [postureMenuOpen, setPostureMenuOpen] = useState(false);
  const sizeFactor = catalogItem?.sizeFactor ?? 1;
  const ringRadius = Math.max(0.34, Math.min(1.6, Math.max(halfX, halfZ) + 0.16));

  useEffect(() => {
    if (!isSelected) {
      setPostureMenuOpen(false);
    }
  }, [isSelected]);

  // Keep pivotGroup rotation in sync with React state when not actively trackball-rotating
  useEffect(() => {
    if (!pivotGroupRef.current || freeRotateDragRef.current) return;
    pivotGroupRef.current.rotation.set(item.rotationX ?? 0, item.rotationY, item.rotationZ ?? 0, 'XYZ');
  }, [item.rotationX, item.rotationY, item.rotationZ]);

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

  // Clean direct 3D trackball rotation when Free Rotate mode is ON (zero rings!)
  useEffect(() => {
    if (!isSelected || !isFreeRotateOpen) return;

    const camRight = new THREE.Vector3();
    const camForward = new THREE.Vector3();
    const worldUp = new THREE.Vector3(0, 1, 0);
    const qYaw = new THREE.Quaternion();
    const qPitch = new THREE.Quaternion();
    const eulerOut = new THREE.Euler(0, 0, 0, 'XYZ');
    let rotateRafId: number | null = null;
    let pendingEuler: { x: number; y: number; z: number } | null = null;

    const flushEuler = () => {
      if (rotateRafId !== null) {
        cancelAnimationFrame(rotateRafId);
        rotateRafId = null;
      }
      if (!pendingEuler) return;
      const next = pendingEuler;
      pendingEuler = null;
      onUpdateObject(item.id, {
        rotationX: next.x,
        rotationY: next.y,
        rotationZ: next.z,
      });
    };

    const handlePointerMove = (e: PointerEvent) => {
      const drag = freeRotateDragRef.current;
      if (!drag) return;

      const dx = e.clientX - drag.lastX;
      const dy = e.clientY - drag.lastY;
      drag.lastX = e.clientX;
      drag.lastY = e.clientY;
      if (dx === 0 && dy === 0) return;

      const sensitivity = 0.012;

      if (e.shiftKey) {
        // Shift + drag rolls around camera view axis
        camera.getWorldDirection(camForward).normalize();
        qYaw.setFromAxisAngle(camForward, -dx * sensitivity);
        drag.quat.premultiply(qYaw);
      } else {
        // Horizontal drag rotates around world up; vertical drag tilts around camera right axis
        camRight.setFromMatrixColumn(camera.matrixWorld, 0).normalize();
        qYaw.setFromAxisAngle(worldUp, dx * sensitivity);
        qPitch.setFromAxisAngle(camRight, dy * sensitivity);
        drag.quat.premultiply(qYaw).premultiply(qPitch);
      }
      drag.quat.normalize();

      if (pivotGroupRef.current) {
        pivotGroupRef.current.quaternion.copy(drag.quat);
      }
      eulerOut.setFromQuaternion(drag.quat, 'XYZ');
      pendingEuler = { x: eulerOut.x, y: eulerOut.y, z: eulerOut.z };
      if (rotateRafId === null) {
        rotateRafId = requestAnimationFrame(() => {
          rotateRafId = null;
          flushEuler();
        });
      }
    };

    const handlePointerUp = () => {
      if (!freeRotateDragRef.current) return;
      flushEuler();
      freeRotateDragRef.current = null;
      document.body.style.cursor = '';
      onGizmoDraggingChange(false);
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);
    return () => {
      if (rotateRafId !== null) {
        cancelAnimationFrame(rotateRafId);
        rotateRafId = null;
      }
      pendingEuler = null;
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
      if (freeRotateDragRef.current) {
        freeRotateDragRef.current = null;
        document.body.style.cursor = '';
        onGizmoDraggingChange(false);
      }
    };
  }, [isSelected, isFreeRotateOpen, camera, item.id, onUpdateObject, onGizmoDraggingChange]);

  const handlePointerDown = (e: ThreeEvent<PointerEvent>) => {
    if (mode !== 'select' || e.button !== 0) return;
    e.stopPropagation();
    onSelect(item.id);

    // When Free 3D Rotate mode is active on this object, dragging directly spins it in 3D
    if (isSelected && isFreeRotateOpen) {
      const startQuat = new THREE.Quaternion().setFromEuler(
        new THREE.Euler(item.rotationX ?? 0, item.rotationY, item.rotationZ ?? 0, 'XYZ')
      );
      freeRotateDragRef.current = {
        lastX: e.nativeEvent.clientX,
        lastY: e.nativeEvent.clientY,
        quat: startQuat,
      };
      document.body.style.cursor = 'grabbing';
      onGizmoDraggingChange(true);
      onBeginEdit();
      return;
    }

    onStartDrag(item.id, e.nativeEvent.clientX, e.nativeEvent.clientY, e.point.y);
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

  return (
    <group position={[item.x, bottomY, item.z]} onPointerDown={handlePointerDown}>
      {/* Pivot group centered at the exact geometric center of the object (0, centerY, 0) */}
      <group ref={pivotGroupRef} position={[0, centerY, 0]}>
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

      {/* Crisp selection ring stays flat on the support plane regardless of 3D rotation */}
      {isSelected && (
        <mesh
          position={[offsetX, 0.025, offsetZ]}
          rotation={[-Math.PI / 2, 0, 0]}
          raycast={() => null}
        >
          <ringGeometry args={[ringRadius * 0.86, ringRadius, 48]} />
          <meshBasicMaterial
            color={isFreeRotateOpen ? '#d97706' : '#3b82b6'}
            transparent
            opacity={0.92}
            depthWrite={false}
          />
        </mesh>
      )}

      {/* Floating Contextual Menu above the selected 3D object */}
      {isSelected && (
        <Html
          position={[offsetX, Math.max(0.7, height) + 0.85, offsetZ]}
          center
          zIndexRange={[25, 0]}
          style={{ pointerEvents: 'auto' }}
        >
          <div
            onPointerDown={(e) => e.stopPropagation()}
            onMouseDown={(e) => e.stopPropagation()}
            onClick={(e) => e.stopPropagation()}
            className="relative -translate-y-4 flex select-none items-center gap-1 whitespace-nowrap rounded-2xl border border-stone-200/90 bg-white/95 px-2.5 py-1.5 text-stone-800 shadow-lg ring-1 ring-black/5 backdrop-blur-md"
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

            {/* Float / Drop to Ground Toggle */}
            {(() => {
              const isFloating = Boolean(item.isFloating) || item.heightOffset > 0.05;
              return (
                <button
                  type="button"
                  title={isFloating ? t.dropObject : t.floatObject}
                  onClick={() => onToggleFloat(item.id)}
                  className={`flex h-7 items-center gap-1 rounded-lg px-2 text-xs font-medium transition-colors active:scale-95 ${
                    isFloating
                      ? 'bg-sky-500 text-white shadow-sm hover:bg-sky-600'
                      : 'text-stone-700 hover:bg-stone-100'
                  }`}
                >
                  {isFloating ? (
                    <ArrowDownToLine className="h-3.5 w-3.5" />
                  ) : (
                    <Cloud className="h-3.5 w-3.5" />
                  )}
                  <span>{isFloating ? t.dropObject : t.floatObject}</span>
                </button>
              );
            })()}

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
