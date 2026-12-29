import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { ContactShadows, Environment, Lightformer, OrbitControls } from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { TRAY_FLOOR_Y } from '../../constants/sandtray';
import { CAMERA_PRESETS } from '../../data/catalog';
import type { Translations } from '../../i18n/translations';
import type {
  BrushSettings,
  CameraPreset,
  CatalogItem,
  InteractionMode,
  PlacedObject,
  SandThemeId,
  TrayShapeId,
} from '../../types/sandtray';
import type { DirtyRegion } from '../../utils/heightmap';
import type { LiveCameraState, LiveCursorState } from '../../utils/liveCodec';
import {
  computeWorldBoxes,
  resolveObjectPlacement,
  subscribeModelBounds,
  TABLETOP_Y,
} from '../../utils/objectPhysics';
import type { PostureConfig } from '../../utils/posture';
import { WoodenTray } from './WoodenTray';
import { WaterPlane } from './WaterPlane';
import { SandMesh } from './SandMesh';
import { PlacedObjectItem } from './PlacedObjectItem';
import { GLTFModelWithFallback } from './GLTFModel';
import { ProceduralModel } from './ProceduralModels';

interface DragPreviewState {
  catalogId: string;
  x: number;
  z: number;
  rotationY: number;
}

export interface SceneBridge {
  projectClientToSand: (clientX: number, clientY: number) => { x: number; z: number } | null;
  captureSnapshot: () => string | null;
  getCanvas: () => HTMLCanvasElement | null;
  getCameraState: () => LiveCameraState | undefined;
}

interface SandtraySceneProps {
  heightmapRef: React.MutableRefObject<Float32Array>;
  waterMapRef: React.MutableRefObject<Float32Array>;
  terrainVersion: number;
  waterVersion: number;
  hasWater: boolean;
  sandTheme: SandThemeId;
  trayShape: TrayShapeId;
  trayColor: string;
  trayInnerColor: string;
  trayFloorColor: string;
  cameraPreset: CameraPreset;
  cameraRequestNonce: number;
  mode: InteractionMode;
  brush: BrushSettings;
  catalog: CatalogItem[];
  objects: PlacedObject[];
  selectedId: string | null;
  isFineTuneOpen: boolean;
  isFreeRotateOpen: boolean;
  dragPreview: DragPreviewState | null;
  isViewerMode: boolean;
  isCameraLocked?: boolean;
  isCompact?: boolean;
  remoteCursor: LiveCursorState | null;
  remoteCamera: LiveCameraState | null;
  followHostCamera: boolean;
  remotePatchQueueRef: React.MutableRefObject<DirtyRegion[]>;
  t: Translations;
  onTerrainChanged: () => void;
  onTerrainDirty?: (dirty: DirtyRegion) => void;
  onSculptCursorChange?: (cursor: LiveCursorState) => void;
  onHostCameraChange?: (cam: LiveCameraState) => void;
  onDisableFollowCamera: () => void;
  onSculptStart: () => void;
  onSculptActiveChange?: (active: boolean) => void;
  onWaterClick: (worldX: number, worldZ: number) => void;
  onBrushChange: (patch: Partial<BrushSettings>) => void;
  onSelectObject: (id: string | null) => void;
  onObjectDragStart: (id: string) => void;
  onObjectDragEnd: () => void;
  onMoveObject: (id: string, x: number, z: number) => void;
  onBeginEdit: () => void;
  onUpdateObject: (id: string, patch: Partial<PlacedObject>) => void;
  onRotateStep: (id: string, deltaRad: number) => void;
  onSelectPosture: (id: string, posture: PostureConfig) => void;
  onToggleFineTune: () => void;
  onToggleFreeRotate: () => void;
  onToggleFloat: (id: string) => void;
  onDeleteObject: (id: string) => void;
  onDropCatalogItem: (catalogId: string, x: number, z: number) => void;
  sceneBridgeRef: React.MutableRefObject<SceneBridge | null>;
}

interface InnerSceneProps {
  heightmapRef: React.MutableRefObject<Float32Array>;
  waterMapRef: React.MutableRefObject<Float32Array>;
  terrainVersion: number;
  waterVersion: number;
  hasWater: boolean;
  sandTheme: SandThemeId;
  trayShape: TrayShapeId;
  trayColor: string;
  trayInnerColor: string;
  trayFloorColor: string;
  cameraPreset: CameraPreset;
  cameraRequestNonce: number;
  mode: InteractionMode;
  brush: BrushSettings;
  catalog: CatalogItem[];
  objects: PlacedObject[];
  selectedId: string | null;
  isFineTuneOpen: boolean;
  isFreeRotateOpen: boolean;
  dragPreview: DragPreviewState | null;
  isViewerMode: boolean;
  isCameraLocked?: boolean;
  isCompact?: boolean;
  remoteCursor: LiveCursorState | null;
  remoteCamera: LiveCameraState | null;
  followHostCamera: boolean;
  remotePatchQueueRef: React.MutableRefObject<DirtyRegion[]>;
  t: Translations;
  onTerrainChanged: () => void;
  onTerrainDirty?: (dirty: DirtyRegion) => void;
  onSculptCursorChange?: (cursor: LiveCursorState) => void;
  onHostCameraChange?: (cam: LiveCameraState) => void;
  onDisableFollowCamera: () => void;
  onSculptStart: () => void;
  onSculptActiveChange?: (active: boolean) => void;
  onWaterClick: (worldX: number, worldZ: number) => void;
  onSelectObject: (id: string | null) => void;
  onObjectDragStart: (id: string) => void;
  onObjectDragEnd: () => void;
  onMoveObject: (id: string, x: number, z: number) => void;
  onBeginEdit: () => void;
  onUpdateObject: (id: string, patch: Partial<PlacedObject>) => void;
  onRotateStep: (id: string, deltaRad: number) => void;
  onSelectPosture: (id: string, posture: PostureConfig) => void;
  onToggleFineTune: () => void;
  onToggleFreeRotate: () => void;
  onToggleFloat: (id: string) => void;
  onDeleteObject: (id: string) => void;
  sceneBridgeRef: React.MutableRefObject<SceneBridge | null>;
}

function InnerScene({
  heightmapRef,
  waterMapRef,
  terrainVersion,
  waterVersion,
  hasWater,
  sandTheme,
  trayShape,
  trayColor,
  trayInnerColor,
  trayFloorColor,
  cameraPreset,
  cameraRequestNonce,
  mode,
  brush,
  catalog,
  objects,
  selectedId,
  isFineTuneOpen,
  isFreeRotateOpen,
  dragPreview,
  isViewerMode,
  isCameraLocked = false,
  isCompact = false,
  remoteCursor,
  remoteCamera,
  followHostCamera,
  remotePatchQueueRef,
  t,
  onTerrainChanged,
  onTerrainDirty,
  onSculptCursorChange,
  onHostCameraChange,
  onDisableFollowCamera,
  onSculptStart,
  onSculptActiveChange,
  onWaterClick,
  onSelectObject,
  onObjectDragStart,
  onObjectDragEnd,
  onMoveObject,
  onBeginEdit,
  onUpdateObject,
  onRotateStep,
  onSelectPosture,
  onToggleFineTune,
  onToggleFreeRotate,
  onToggleFloat,
  onDeleteObject,
  sceneBridgeRef,
}: InnerSceneProps) {
  const { camera, gl, scene, size } = useThree();
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const sandMeshRef = useRef<THREE.Mesh | null>(null);
  const hasFramedInitialRef = useRef(false);
  const lastOrientationRef = useRef<'portrait' | 'landscape' | null>(null);
  const [isSculpting, setIsSculpting] = useState(false);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [isGizmoDragging, setIsGizmoDragging] = useState(false);
  const [boundsVersion, setBoundsVersion] = useState(0);
  const dragOffsetRef = useRef<{ x: number; z: number }>({ x: 0, z: 0 });
  const dragPlaneYRef = useRef(0);
  const dragPlaneRef = useRef(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0));
  const ndcVecRef = useRef(new THREE.Vector2());
  const planeHitRef = useRef(new THREE.Vector3());
  const raycasterRef = useRef(new THREE.Raycaster());
  const tabletopPlaneRef = useRef(new THREE.Plane(new THREE.Vector3(0, 1, 0), -TABLETOP_Y));

  useEffect(() => {
    return subscribeModelBounds(() => {
      setBoundsVersion((v) => v + 1);
    });
  }, []);

  // Scale camera distance gently on narrow portrait mobile screens so the full tray fits
  const getResponsiveCameraPos = useCallback(
    (basePos: [number, number, number], target: [number, number, number]) => {
      const aspect = size.height > 0 ? size.width / size.height : 1.5;
      const distScale = aspect < 1 ? Math.min(1.85, 1.05 / Math.max(aspect, 0.48)) : 1;
      const tVec = new THREE.Vector3(...target);
      const pVec = new THREE.Vector3(...basePos);
      if (distScale > 1.01) {
        pVec.sub(tVec).multiplyScalar(distScale).add(tVec);
      }
      return pVec;
    },
    [size.width, size.height]
  );

  // Smooth camera transition target
  const transitionRef = useRef<{
    active: boolean;
    pos: THREE.Vector3;
    target: THREE.Vector3;
  }>({
    active: false,
    pos: new THREE.Vector3(...CAMERA_PRESETS.perspective.position),
    target: new THREE.Vector3(...CAMERA_PRESETS.perspective.target),
  });

  // Frame initial view and smoothly refit when rotating phone portrait <-> landscape
  useEffect(() => {
    if (size.width === 0 || size.height === 0) return;
    const orientation = size.width < size.height ? 'portrait' : 'landscape';

    if (!hasFramedInitialRef.current) {
      hasFramedInitialRef.current = true;
      lastOrientationRef.current = orientation;
      const preset = CAMERA_PRESETS.perspective;
      const pos = getResponsiveCameraPos(preset.position, preset.target);
      camera.position.copy(pos);
      if (controlsRef.current) {
        controlsRef.current.target.set(...preset.target);
        controlsRef.current.update();
      }
      return;
    }

    if (lastOrientationRef.current !== orientation) {
      lastOrientationRef.current = orientation;
      const preset = CAMERA_PRESETS[cameraPreset];
      transitionRef.current = {
        active: true,
        pos: getResponsiveCameraPos(preset.position, preset.target),
        target: new THREE.Vector3(...preset.target),
      };
    }
  }, [camera, cameraPreset, getResponsiveCameraPos, size.width, size.height]);

  useEffect(() => {
    if (cameraRequestNonce === 0) return;
    const preset = CAMERA_PRESETS[cameraPreset];
    transitionRef.current = {
      active: true,
      pos: getResponsiveCameraPos(preset.position, preset.target),
      target: new THREE.Vector3(...preset.target),
    };
  }, [cameraPreset, cameraRequestNonce, getResponsiveCameraPos]);

  const getCameraState = useCallback((): LiveCameraState | undefined => {
    if (!controlsRef.current) return undefined;
    const p = camera.position;
    const tg = controlsRef.current.target;
    const r = (n: number) => Math.round(n * 1000) / 1000;
    return {
      pos: [r(p.x), r(p.y), r(p.z)],
      target: [r(tg.x), r(tg.y), r(tg.z)],
    };
  }, [camera]);

  const emitHostCamera = useCallback(() => {
    if (isViewerMode || !onHostCameraChange) return;
    const state = getCameraState();
    if (state) onHostCameraChange(state);
  }, [getCameraState, isViewerMode, onHostCameraChange]);

  useFrame((_, delta) => {
    if (transitionRef.current.active && controlsRef.current) {
      const step = 1 - Math.exp(-6.5 * Math.min(delta, 0.1));
      camera.position.lerp(transitionRef.current.pos, step);
      controlsRef.current.target.lerp(transitionRef.current.target, step);
      controlsRef.current.update();

      const posDist = camera.position.distanceTo(transitionRef.current.pos);
      const tgtDist = controlsRef.current.target.distanceTo(transitionRef.current.target);
      if (posDist < 0.02 && tgtDist < 0.02) {
        camera.position.copy(transitionRef.current.pos);
        controlsRef.current.target.copy(transitionRef.current.target);
        controlsRef.current.update();
        transitionRef.current.active = false;
      }
      emitHostCamera();
      return;
    }

    // Smoothly track Host camera when Viewer toggles "Follow Host Camera"
    if (isViewerMode && followHostCamera && remoteCamera && controlsRef.current) {
      const desiredPos = getResponsiveCameraPos(remoteCamera.pos, remoteCamera.target);
      const step = 1 - Math.exp(-10 * Math.min(delta, 0.1));
      camera.position.lerp(desiredPos, step);
      controlsRef.current.target.set(
        THREE.MathUtils.lerp(controlsRef.current.target.x, remoteCamera.target[0], step),
        THREE.MathUtils.lerp(controlsRef.current.target.y, remoteCamera.target[1], step),
        THREE.MathUtils.lerp(controlsRef.current.target.z, remoteCamera.target[2], step)
      );
      controlsRef.current.update();
    }
  });

  const catalogMap = useMemo(() => {
    const map = new Map<string, CatalogItem>();
    for (const item of catalog) map.set(item.id, item);
    return map;
  }, [catalog]);

  const worldBoxes = useMemo(
    () => computeWorldBoxes(objects, heightmapRef.current, trayShape, catalogMap),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [objects, terrainVersion, trayShape, catalogMap, boundsVersion]
  );

  // Compute live 3D placement & stacking preview when dragging an object from the sidebar
  const previewPlacement = useMemo(() => {
    if (!dragPreview) return null;
    const meta = catalogMap.get(dragPreview.catalogId);
    const previewId = '__drag_preview__';
    const draft: PlacedObject = {
      id: previewId,
      catalogId: dragPreview.catalogId,
      x: dragPreview.x,
      z: dragPreview.z,
      rotationX: 0,
      rotationY: dragPreview.rotationY,
      rotationZ: 0,
      scale: meta?.defaultScale ?? 1,
      heightOffset: 0,
    };
    const resolved = resolveObjectPlacement(
      draft,
      dragPreview.x,
      dragPreview.z,
      objects,
      heightmapRef.current,
      trayShape,
      catalogMap,
      { allowStacking: true }
    );
    const placedDraft: PlacedObject = { ...draft, x: resolved.x, z: resolved.z };
    const boxes = computeWorldBoxes(
      [...objects, placedDraft],
      heightmapRef.current,
      trayShape,
      catalogMap
    );
    const box = boxes.get(previewId);
    if (!box) return null;
    return {
      item: placedDraft,
      catalogItem: meta,
      box,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dragPreview, objects, terrainVersion, trayShape, catalogMap, boundsVersion]);

  const objectsRef = useRef(objects);
  objectsRef.current = objects;
  const worldBoxesRef = useRef(worldBoxes);
  worldBoxesRef.current = worldBoxes;

  const projectClientToPlane = useCallback(
    (clientX: number, clientY: number, planeY: number): { x: number; z: number } | null => {
      const rect = gl.domElement.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return null;

      ndcVecRef.current.set(
        ((clientX - rect.left) / rect.width) * 2 - 1,
        -((clientY - rect.top) / rect.height) * 2 + 1
      );
      raycasterRef.current.setFromCamera(ndcVecRef.current, camera);
      dragPlaneRef.current.constant = -planeY;
      if (raycasterRef.current.ray.intersectPlane(dragPlaneRef.current, planeHitRef.current)) {
        return { x: planeHitRef.current.x, z: planeHitRef.current.z };
      }
      return null;
    },
    [camera, gl]
  );

  const projectClientToSand = useCallback(
    (clientX: number, clientY: number): { x: number; z: number } | null => {
      const rect = gl.domElement.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return null;

      const ndc = new THREE.Vector2(
        ((clientX - rect.left) / rect.width) * 2 - 1,
        -((clientY - rect.top) / rect.height) * 2 + 1
      );

      raycasterRef.current.setFromCamera(ndc, camera);

      if (sandMeshRef.current) {
        const hits = raycasterRef.current.intersectObject(sandMeshRef.current, false);
        if (hits.length > 0) {
          return { x: hits[0].point.x, z: hits[0].point.z };
        }
      }

      const fallbackPoint = new THREE.Vector3();
      const intersected = raycasterRef.current.ray.intersectPlane(
        tabletopPlaneRef.current,
        fallbackPoint
      );
      if (intersected) {
        return { x: fallbackPoint.x, z: fallbackPoint.z };
      }
      return null;
    },
    [camera, gl]
  );

  const captureSnapshot = useCallback((): string | null => {
    gl.render(scene, camera);
    return gl.domElement.toDataURL('image/png', 1.0);
  }, [gl, scene, camera]);

  const getCanvas = useCallback((): HTMLCanvasElement | null => {
    return gl.domElement;
  }, [gl]);

  useEffect(() => {
    sceneBridgeRef.current = { projectClientToSand, captureSnapshot, getCanvas, getCameraState };
    return () => {
      sceneBridgeRef.current = null;
    };
  }, [sceneBridgeRef, projectClientToSand, captureSnapshot, getCanvas, getCameraState]);

  useEffect(() => {
    if (!draggingId) return;

    const prevCursor = document.body.style.cursor;
    document.body.style.cursor = 'grabbing';
    let moveRafId: number | null = null;
    let pendingPointer: { x: number; y: number } | null = null;

    const applyDragAt = (clientX: number, clientY: number) => {
      const pt = projectClientToPlane(clientX, clientY, dragPlaneYRef.current);
      if (!pt) return;
      const currentObjects = objectsRef.current;
      const moving = currentObjects.find((o) => o.id === draggingId);
      if (!moving) return;

      const prevBox = worldBoxesRef.current.get(draggingId);
      const resolved = resolveObjectPlacement(
        moving,
        pt.x + dragOffsetRef.current.x,
        pt.z + dragOffsetRef.current.z,
        currentObjects,
        heightmapRef.current,
        trayShape,
        catalogMap,
        {
          allowStacking: true,
          prevBottomY: prevBox?.bottomY,
        }
      );
      onMoveObject(draggingId, resolved.x, resolved.z);
    };

    const handlePointerMove = (e: PointerEvent) => {
      pendingPointer = { x: e.clientX, y: e.clientY };
      if (moveRafId !== null) return;
      moveRafId = requestAnimationFrame(() => {
        moveRafId = null;
        const pt = pendingPointer;
        pendingPointer = null;
        if (pt) applyDragAt(pt.x, pt.y);
      });
    };

    const handleWheelWhileHolding = (e: WheelEvent) => {
      if (Math.abs(e.deltaY) < 0.01) return;
      e.preventDefault();
      const moving = objectsRef.current.find((o) => o.id === draggingId);
      if (!moving) return;
      const step = (e.deltaY < 0 ? 1 : -1) * (Math.PI / 12); // 15° per scroll tick
      onUpdateObject(draggingId, { rotationY: moving.rotationY + step });
    };

    const handlePointerUp = () => {
      if (moveRafId !== null) {
        cancelAnimationFrame(moveRafId);
        moveRafId = null;
      }
      if (pendingPointer) {
        const pt = pendingPointer;
        pendingPointer = null;
        applyDragAt(pt.x, pt.y);
      }
      setDraggingId(null);
      onObjectDragEnd();
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('wheel', handleWheelWhileHolding, { passive: false });
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);
    return () => {
      if (moveRafId !== null) {
        cancelAnimationFrame(moveRafId);
        moveRafId = null;
      }
      pendingPointer = null;
      document.body.style.cursor = prevCursor;
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('wheel', handleWheelWhileHolding);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
    };
  }, [draggingId, onMoveObject, onUpdateObject, onObjectDragEnd, projectClientToPlane, trayShape, catalogMap, heightmapRef]);

  const handleStartDrag = useCallback(
    (id: string, clientX: number, clientY: number, hitY?: number) => {
      // Disable OrbitControls synchronously on the same pointerdown tick so it never steals the drag
      if (controlsRef.current) {
        controlsRef.current.enabled = false;
      }
      const obj = objectsRef.current.find((o) => o.id === id);
      const box = worldBoxesRef.current.get(id);
      const planeY =
        typeof hitY === 'number' && Number.isFinite(hitY)
          ? hitY
          : box
            ? box.bottomY
            : 0;
      dragPlaneYRef.current = planeY;

      const startPt = projectClientToPlane(clientX, clientY, planeY);
      if (obj && startPt) {
        dragOffsetRef.current = { x: obj.x - startPt.x, z: obj.z - startPt.z };
      } else {
        dragOffsetRef.current = { x: 0, z: 0 };
      }
      onObjectDragStart(id);
      setDraggingId(id);
    },
    [onObjectDragStart, projectClientToPlane]
  );

  const handleSculptStateChange = useCallback(
    (sculpting: boolean) => {
      setIsSculpting(sculpting);
      onSculptActiveChange?.(sculpting);
    },
    [onSculptActiveChange]
  );

  const handleBackgroundClick = useCallback(() => {
    onSelectObject(null);
  }, [onSelectObject]);

  const orbitEnabled =
    isViewerMode || (!isSculpting && !draggingId && !isGizmoDragging && !dragPreview);

  return (
    <>
      <color attach="background" args={['#eae3d8']} />

      {/* Warm, soft studio lighting (procedural Environment — no external CDN HDR required) */}
      <Environment resolution={256} frames={1} environmentIntensity={0.55}>
        <Lightformer
          form="ring"
          intensity={1.6}
          color="#ffd9a8"
          position={[8, 10, 6]}
          scale={12}
          target={[0, 0, 0]}
        />
        <Lightformer
          form="rect"
          intensity={1.1}
          color="#fff3df"
          position={[0, 12, 0]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={[18, 18, 1]}
        />
        <Lightformer
          form="rect"
          intensity={0.8}
          color="#c8ddf5"
          position={[-10, 5, -8]}
          scale={[12, 8, 1]}
          target={[0, 0, 0]}
        />
        <Lightformer
          form="rect"
          intensity={0.5}
          color="#d6b48c"
          position={[0, -6, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          scale={[20, 20, 1]}
        />
      </Environment>
      <hemisphereLight args={['#fff6e8', '#c7b8a3', 0.55]} />
      <directionalLight
        position={[9, 14, 8]}
        intensity={1.55}
        color="#fff4e0"
        castShadow
        shadow-mapSize-width={isCompact ? 1024 : 2048}
        shadow-mapSize-height={isCompact ? 1024 : 2048}
        shadow-camera-near={1}
        shadow-camera-far={46}
        shadow-camera-left={-17}
        shadow-camera-right={17}
        shadow-camera-top={17}
        shadow-camera-bottom={-17}
        shadow-bias={-0.0004}
        shadow-radius={3}
      />
      <directionalLight position={[-8, 7, -6]} intensity={0.35} color="#dce7f5" />

      {/* Subtle ambient grounding shadow under the wooden tray (baked once per tray shape) */}
      <ContactShadows
        key={trayShape}
        frames={1}
        position={[0, TRAY_FLOOR_Y - 0.165, 0]}
        opacity={0.34}
        scale={24}
        blur={2.1}
        far={4}
        resolution={512}
        color="#4a3c2c"
      />

      {/* Core sandtray */}
      <WoodenTray
        trayShape={trayShape}
        trayColor={trayColor}
        trayInnerColor={trayInnerColor}
        trayFloorColor={trayFloorColor}
      />
      <WaterPlane
        waterMapRef={waterMapRef}
        waterVersion={waterVersion}
        hasWater={hasWater}
      />
      <SandMesh
        heightmapRef={heightmapRef}
        waterMapRef={waterMapRef}
        terrainVersion={terrainVersion}
        waterVersion={waterVersion}
        sandTheme={sandTheme}
        trayShape={trayShape}
        mode={mode}
        brush={brush}
        readOnly={isViewerMode}
        remoteCursor={remoteCursor}
        remotePatchQueueRef={remotePatchQueueRef}
        onTerrainChanged={onTerrainChanged}
        onTerrainDirty={onTerrainDirty}
        onSculptCursorChange={onSculptCursorChange}
        onSculptStart={onSculptStart}
        onWaterClick={onWaterClick}
        onSculptStateChange={handleSculptStateChange}
        onBackgroundClick={handleBackgroundClick}
        sandMeshRef={sandMeshRef}
      />

      {/* Placed 3D objects */}
      {objects.map((obj) => {
        const box = worldBoxes.get(obj.id);
        return (
          <PlacedObjectItem
            key={obj.id}
            item={obj}
            catalogItem={catalogMap.get(obj.catalogId)}
            bottomY={box?.bottomY ?? 0}
            centerY={box?.extents.centerY ?? 0.45}
            localCenterY={box?.extents.localCenterY ?? 0.45}
            height={box?.extents.height ?? 0.9}
            halfX={box?.extents.halfX ?? 0.35}
            halfZ={box?.extents.halfZ ?? 0.35}
            offsetX={box?.extents.offsetX ?? 0}
            offsetZ={box?.extents.offsetZ ?? 0}
            mode={isViewerMode ? 'sculpt' : mode}
            isSelected={!isViewerMode && obj.id === selectedId}
            isFineTuneOpen={!isViewerMode && isFineTuneOpen}
            isFreeRotateOpen={!isViewerMode && isFreeRotateOpen}
            t={t}
            onSelect={onSelectObject}
            onStartDrag={handleStartDrag}
            onBeginEdit={onBeginEdit}
            onUpdateObject={onUpdateObject}
            onRotateStep={onRotateStep}
            onSelectPosture={onSelectPosture}
            onToggleFineTune={onToggleFineTune}
            onToggleFreeRotate={onToggleFreeRotate}
            onToggleFloat={onToggleFloat}
            onGizmoDraggingChange={setIsGizmoDragging}
            onDelete={onDeleteObject}
          />
        );
      })}

      {/* Live 3D preview of the miniature currently being dragged from the sidebar */}
      {previewPlacement && (
        <group
          position={[
            previewPlacement.item.x,
            previewPlacement.box.bottomY,
            previewPlacement.item.z,
          ]}
        >
          <group
            position={[0, previewPlacement.box.extents.centerY, 0]}
            rotation={[0, previewPlacement.item.rotationY, 0]}
          >
            <group scale={previewPlacement.item.scale}>
              <group position={[0, -previewPlacement.box.extents.localCenterY, 0]}>
                {previewPlacement.catalogItem?.modelUrl ? (
                  <GLTFModelWithFallback
                    url={previewPlacement.catalogItem.modelUrl}
                    sizeFactor={previewPlacement.catalogItem.sizeFactor ?? 1}
                    catalogId={previewPlacement.item.catalogId}
                    fallback={
                      <ProceduralModel
                        type={previewPlacement.item.catalogId}
                        color={previewPlacement.catalogItem.color}
                      />
                    }
                  />
                ) : (
                  <ProceduralModel
                    type={previewPlacement.item.catalogId}
                    color={previewPlacement.catalogItem?.color}
                  />
                )}
              </group>
            </group>
          </group>
          <mesh position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]} raycast={() => null}>
            <ringGeometry
              args={[
                Math.max(
                  0.28,
                  Math.max(previewPlacement.box.extents.halfX, previewPlacement.box.extents.halfZ) +
                    0.06
                ),
                Math.max(
                  0.36,
                  Math.max(previewPlacement.box.extents.halfX, previewPlacement.box.extents.halfZ) +
                    0.16
                ),
                40,
              ]}
            />
            <meshBasicMaterial color="#d97706" transparent opacity={0.85} depthWrite={false} />
          </mesh>
        </group>
      )}

      <OrbitControls
        ref={controlsRef}
        makeDefault
        enabled={orbitEnabled}
        enableRotate={!isCameraLocked}
        enableZoom={isViewerMode || mode !== 'sculpt' || brush.tool === 'water'}
        mouseButtons={{
          LEFT: THREE.MOUSE.ROTATE,
          MIDDLE: THREE.MOUSE.ROTATE,
          RIGHT: THREE.MOUSE.PAN,
        }}
        enableDamping
        dampingFactor={0.07}
        rotateSpeed={0.85}
        minDistance={4}
        maxDistance={36}
        maxPolarAngle={Math.PI / 2 - 0.04}
        target={[0, 0, 0]}
        onStart={() => {
          // Immediately yield preset animation or Host Camera Follow if user manually orbits
          transitionRef.current.active = false;
          if (isViewerMode && followHostCamera) {
            onDisableFollowCamera();
          }
        }}
        onChange={emitHostCamera}
      />
    </>
  );
}

export function SandtrayScene(props: SandtraySceneProps) {
  const pointerDownPosRef = useRef<{ x: number; y: number } | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const brushRef = useRef(props.brush);
  brushRef.current = props.brush;
  const onBrushChangeRef = useRef(props.onBrushChange);
  onBrushChangeRef.current = props.onBrushChange;
  const objectsRef = useRef(props.objects);
  objectsRef.current = props.objects;
  const onUpdateObjectRef = useRef(props.onUpdateObject);
  onUpdateObjectRef.current = props.onUpdateObject;

  // Modifier + scroll on a selected object:
  // - Ctrl + Scroll: raise / lower height (heightOffset & float state)
  // - Shift + Scroll: scale up / down
  useEffect(() => {
    if (props.isViewerMode || !props.selectedId) return;
    const activeId = props.selectedId;

    const handleModifierWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.shiftKey) return;
      // On Windows/Chrome, Shift+Wheel often maps vertical wheel to deltaX
      const delta = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
      if (Math.abs(delta) < 0.01) return;

      const target = objectsRef.current.find((o) => o.id === activeId);
      if (!target) return;

      e.preventDefault();
      e.stopPropagation();

      const dir = delta < 0 ? 1 : -1;
      if (e.ctrlKey) {
        const nextHeight =
          Math.round(Math.max(-0.8, Math.min(6.0, target.heightOffset + dir * 0.15)) * 100) / 100;
        onUpdateObjectRef.current(activeId, {
          heightOffset: nextHeight,
          isFloating: nextHeight > 0.05,
        });
      } else if (e.shiftKey) {
        const step = Math.max(0.05, target.scale * 0.08);
        const nextScale =
          Math.round(Math.max(0.4, Math.min(6.0, target.scale + dir * step)) * 100) / 100;
        onUpdateObjectRef.current(activeId, { scale: nextScale });
      }
    };

    window.addEventListener('wheel', handleModifierWheel, { passive: false, capture: true });
    return () => window.removeEventListener('wheel', handleModifierWheel, { capture: true });
  }, [props.isViewerMode, props.selectedId]);

  // In Sculpt mode (Raise / Dig / Smooth), mouse wheel adjusts brush size instead of zooming camera
  useEffect(() => {
    const el = containerRef.current;
    if (!el || props.isViewerMode || props.mode !== 'sculpt' || props.brush.tool === 'water') return;

    const handleWheel = (e: WheelEvent) => {
      if (e.ctrlKey) return;
      if (Math.abs(e.deltaY) < 0.01) return;
      e.preventDefault();
      const step = e.deltaY < 0 ? 0.1 : -0.1;
      const next = Math.round(Math.max(0.45, Math.min(2.8, brushRef.current.size + step)) * 100) / 100;
      if (next !== brushRef.current.size) {
        onBrushChangeRef.current({ size: next });
      }
    };

    el.addEventListener('wheel', handleWheel, { passive: false });
    return () => el.removeEventListener('wheel', handleWheel);
  }, [props.isViewerMode, props.mode, props.brush.tool]);

  return (
    <div
      ref={containerRef}
      className={`relative w-full h-full touch-none ${
        props.isViewerMode
          ? 'cursor-grab active:cursor-grabbing'
          : props.dragPreview
            ? 'cursor-grabbing'
            : props.mode === 'sculpt'
              ? 'cursor-crosshair'
              : 'cursor-grab active:cursor-grabbing'
      }`}
      onPointerDown={(e) => {
        if (e.button === 0) {
          pointerDownPosRef.current = { x: e.clientX, y: e.clientY };
        }
      }}
      onMouseDown={(e) => {
        if (e.button === 1) e.preventDefault();
      }}
    >
      <Canvas
        shadows
        dpr={props.isCompact ? [1, 1.5] : [1, 1.75]}
        gl={{ antialias: true, powerPreference: 'high-performance' }}
        camera={{ position: [0, 10.5, 11.5], fov: 40, near: 0.1, far: 120 }}
        onPointerMissed={(e) => {
          if (props.isViewerMode || props.mode !== 'select') return;
          const down = pointerDownPosRef.current;
          pointerDownPosRef.current = null;
          if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 5) {
            return;
          }
          props.onSelectObject(null);
        }}
      >
        <InnerScene
          heightmapRef={props.heightmapRef}
          waterMapRef={props.waterMapRef}
          terrainVersion={props.terrainVersion}
          waterVersion={props.waterVersion}
          hasWater={props.hasWater}
          sandTheme={props.sandTheme}
          trayShape={props.trayShape}
          trayColor={props.trayColor}
          trayInnerColor={props.trayInnerColor}
          trayFloorColor={props.trayFloorColor}
          cameraPreset={props.cameraPreset}
          cameraRequestNonce={props.cameraRequestNonce}
          mode={props.mode}
          brush={props.brush}
          catalog={props.catalog}
          objects={props.objects}
          selectedId={props.selectedId}
          isFineTuneOpen={props.isFineTuneOpen}
          isFreeRotateOpen={props.isFreeRotateOpen}
          dragPreview={props.dragPreview}
          isViewerMode={props.isViewerMode}
          isCameraLocked={props.isCameraLocked}
          isCompact={props.isCompact}
          remoteCursor={props.remoteCursor}
          remoteCamera={props.remoteCamera}
          followHostCamera={props.followHostCamera}
          remotePatchQueueRef={props.remotePatchQueueRef}
          t={props.t}
          onTerrainChanged={props.onTerrainChanged}
          onTerrainDirty={props.onTerrainDirty}
          onSculptCursorChange={props.onSculptCursorChange}
          onHostCameraChange={props.onHostCameraChange}
          onDisableFollowCamera={props.onDisableFollowCamera}
          onSculptStart={props.onSculptStart}
          onSculptActiveChange={props.onSculptActiveChange}
          onWaterClick={props.onWaterClick}
          onSelectObject={props.onSelectObject}
          onObjectDragStart={props.onObjectDragStart}
          onObjectDragEnd={props.onObjectDragEnd}
          onMoveObject={props.onMoveObject}
          onBeginEdit={props.onBeginEdit}
          onUpdateObject={props.onUpdateObject}
          onRotateStep={props.onRotateStep}
          onSelectPosture={props.onSelectPosture}
          onToggleFineTune={props.onToggleFineTune}
          onToggleFreeRotate={props.onToggleFreeRotate}
          onToggleFloat={props.onToggleFloat}
          onDeleteObject={props.onDeleteObject}
          sceneBridgeRef={props.sceneBridgeRef}
        />
      </Canvas>
    </div>
  );
}
