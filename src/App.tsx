import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Package, SlidersHorizontal } from 'lucide-react';
import {
  DEFAULT_BRUSH,
  PLACEMENT_MARGIN,
  SAND_MAX_HEIGHT,
  SAND_MIN_HEIGHT,
} from './constants/sandtray';
import { DEFAULT_CATALOG, DEFAULT_TRAY_COLOR, SAND_THEMES, TRAY_SHAPE_LIST } from './data/catalog';
import type {
  BrushSettings,
  CameraPreset,
  CatalogItem,
  InteractionMode,
  PlacedObject,
  SandThemeId,
  SavedSandtrayScene,
  TrayShapeId,
} from './types/sandtray';
import {
  clampToTray,
  createInitialHeightmap,
  GRID_SIZE,
  resetHeightmap,
} from './utils/heightmap';
import {
  clearWaterMap,
  createEmptyWaterMap,
  hasAnyWater,
  NO_WATER,
  syncWaterWithTerrain,
  toggleWaterAtPoint,
} from './utils/water';
import { SandtrayScene, type SceneBridge } from './components/canvas/SandtrayScene';
import { TopBar } from './components/ui/TopBar';
import { ObjectSidebar } from './components/ui/ObjectSidebar';
import { ObjectControlsBar } from './components/ui/ObjectControlsBar';
import { ScenePresetsBar } from './components/ui/ScenePresetsBar';
import { SetupModal } from './components/ui/SetupModal';
import { useViewportMode } from './hooks/useViewportMode';

const MAX_HISTORY = 40;
const AUTOSAVE_KEY = 'sandtray3d:autosave:v1';

interface HistorySnapshot {
  heightmap: Float32Array;
  waterMap: Float32Array;
  objects: PlacedObject[];
  sandTheme: SandThemeId;
  trayShape: TrayShapeId;
  trayColor: string;
}

interface AutoSavedSession {
  version: 1;
  savedAt: string;
  sandTheme: SandThemeId;
  trayShape: TrayShapeId;
  trayColor: string;
  waterMap?: number[] | null;
  heightmap: number[];
  objects: PlacedObject[];
  hasCompletedSetup: boolean;
}

function sanitizeHeightmap(raw: unknown): number[] | null {
  const expectedLen = GRID_SIZE * GRID_SIZE;
  if (!Array.isArray(raw) || raw.length !== expectedLen) return null;
  const out = new Array<number>(expectedLen);
  for (let i = 0; i < expectedLen; i++) {
    const v = raw[i];
    if (typeof v !== 'number' || !Number.isFinite(v)) return null;
    out[i] = Math.max(SAND_MIN_HEIGHT, Math.min(SAND_MAX_HEIGHT, v));
  }
  return out;
}

function sanitizeWaterMap(raw: unknown): number[] | null {
  const expectedLen = GRID_SIZE * GRID_SIZE;
  if (!Array.isArray(raw) || raw.length !== expectedLen) return null;
  const out = new Array<number>(expectedLen);
  for (let i = 0; i < expectedLen; i++) {
    const v = raw[i];
    if (typeof v !== 'number' || !Number.isFinite(v)) return null;
    out[i] = v >= NO_WATER - 1 ? NO_WATER : Math.max(SAND_MIN_HEIGHT, Math.min(SAND_MAX_HEIGHT, v));
  }
  return out;
}

function sanitizePlacedObjects(
  raw: unknown,
  trayShape: TrayShapeId,
  validCatalogIds?: Set<string>
): { objects: PlacedObject[]; unknownCount: number } {
  if (!Array.isArray(raw)) return { objects: [], unknownCount: 0 };
  const objects: PlacedObject[] = [];
  let unknownCount = 0;
  const usedIds = new Set<string>();

  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const o = item as Partial<PlacedObject> & { type?: unknown };
    if (
      typeof o.x !== 'number' ||
      !Number.isFinite(o.x) ||
      typeof o.z !== 'number' ||
      !Number.isFinite(o.z)
    ) {
      continue;
    }

    const clamped = clampToTray(o.x, o.z, PLACEMENT_MARGIN, trayShape);
    let catalogId =
      typeof o.catalogId === 'string' && o.catalogId.trim()
        ? o.catalogId
        : typeof o.type === 'string' && o.type.trim()
          ? o.type
          : 'rock';

    if (validCatalogIds && validCatalogIds.size > 0 && !validCatalogIds.has(catalogId)) {
      catalogId = 'rock';
      unknownCount++;
    }

    let id = typeof o.id === 'string' && o.id.trim() ? o.id : createObjectId();
    if (usedIds.has(id)) id = createObjectId();
    usedIds.add(id);

    const rotationY =
      typeof o.rotationY === 'number' && Number.isFinite(o.rotationY) ? o.rotationY : 0;
    const scale =
      typeof o.scale === 'number' && Number.isFinite(o.scale)
        ? Math.max(0.4, Math.min(2.4, o.scale))
        : 1;
    const heightOffset =
      typeof o.heightOffset === 'number' && Number.isFinite(o.heightOffset)
        ? Math.max(-0.8, Math.min(4.0, o.heightOffset))
        : 0;

    objects.push({
      id,
      catalogId,
      x: clamped.x,
      z: clamped.z,
      rotationY,
      scale,
      heightOffset,
    });
  }

  return { objects, unknownCount };
}

function findFreeQuickPlacePosition(
  existing: PlacedObject[],
  trayShape: TrayShapeId
): { x: number; z: number } {
  const minDistSq = 0.85 * 0.85;
  const isFree = (x: number, z: number) =>
    existing.every((o) => {
      const dx = o.x - x;
      const dz = o.z - z;
      return dx * dx + dz * dz >= minDistSq;
    });

  const center = clampToTray(0, 0, PLACEMENT_MARGIN, trayShape);
  if (isFree(center.x, center.z)) return center;

  // Golden-angle spiral outward from center to avoid stacking quick-placed miniatures
  const goldenAngle = 2.399963229728653;
  for (let i = 1; i <= 48; i++) {
    const radius = 0.72 * Math.sqrt(i);
    const angle = i * goldenAngle;
    const candidate = clampToTray(
      Math.cos(angle) * radius,
      Math.sin(angle) * radius,
      PLACEMENT_MARGIN,
      trayShape
    );
    if (isFree(candidate.x, candidate.z)) {
      return candidate;
    }
  }

  const fallbackAngle = (existing.length * goldenAngle) % (Math.PI * 2);
  return clampToTray(
    Math.cos(fallbackAngle) * 1.4,
    Math.sin(fallbackAngle) * 1.4,
    PLACEMENT_MARGIN,
    trayShape
  );
}

function loadAutoSavedSession(): AutoSavedSession | null {
  try {
    const raw = window.localStorage.getItem(AUTOSAVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AutoSavedSession>;
    const validHeightmap = sanitizeHeightmap(parsed.heightmap);
    if (!validHeightmap) {
      return null;
    }

    const validTheme: SandThemeId =
      parsed.sandTheme && parsed.sandTheme in SAND_THEMES ? parsed.sandTheme : 'natural';
    const validShape: TrayShapeId =
      parsed.trayShape && TRAY_SHAPE_LIST.some((s) => s.id === parsed.trayShape)
        ? parsed.trayShape
        : 'rectangle';
    const validColor =
      typeof parsed.trayColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(parsed.trayColor)
        ? parsed.trayColor
        : DEFAULT_TRAY_COLOR;

    const { objects: sanitizedObjects } = sanitizePlacedObjects(parsed.objects, validShape);
    const validWaterMap = sanitizeWaterMap(parsed.waterMap);

    return {
      version: 1,
      savedAt: typeof parsed.savedAt === 'string' ? parsed.savedAt : new Date().toISOString(),
      sandTheme: validTheme,
      trayShape: validShape,
      trayColor: validColor,
      waterMap: validWaterMap,
      heightmap: validHeightmap,
      objects: sanitizedObjects,
      hasCompletedSetup: Boolean(parsed.hasCompletedSetup),
    };
  } catch {
    return null;
  }
}

let nextIdCounter = 1;
function createObjectId(): string {
  return `obj_${Date.now()}_${nextIdCounter++}`;
}

export default function App() {
  const { isCompact, isLandscapeCompact } = useViewportMode();
  const initialSavedRef = useRef<AutoSavedSession | null | undefined>(undefined);
  if (initialSavedRef.current === undefined) {
    initialSavedRef.current = loadAutoSavedSession();
  }
  const initialSaved = initialSavedRef.current;

  const heightmapRef = useRef<Float32Array>(
    initialSaved ? Float32Array.from(initialSaved.heightmap) : createInitialHeightmap()
  );
  const waterMapRef = useRef<Float32Array>(
    initialSaved?.waterMap ? Float32Array.from(initialSaved.waterMap) : createEmptyWaterMap()
  );
  const sceneBridgeRef = useRef<SceneBridge | null>(null);

  const [terrainVersion, setTerrainVersion] = useState(0);
  const [waterVersion, setWaterVersion] = useState(0);
  const [hasWater, setHasWater] = useState<boolean>(() => hasAnyWater(waterMapRef.current));
  const [catalog, setCatalog] = useState<CatalogItem[]>(DEFAULT_CATALOG);
  const [mode, setMode] = useState<InteractionMode>('sculpt');
  const [brush, setBrush] = useState<BrushSettings>(DEFAULT_BRUSH);
  const [sandTheme, setSandTheme] = useState<SandThemeId>(initialSaved?.sandTheme ?? 'natural');
  const [trayShape, setTrayShape] = useState<TrayShapeId>(initialSaved?.trayShape ?? 'rectangle');
  const [trayColor, setTrayColor] = useState<string>(initialSaved?.trayColor ?? DEFAULT_TRAY_COLOR);
  const [showSetupModal, setShowSetupModal] = useState<boolean>(
    initialSaved ? !initialSaved.hasCompletedSetup : true
  );
  const [mobileDrawer, setMobileDrawer] = useState<'none' | 'miniatures' | 'scene'>('none');
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('perspective');
  const [cameraRequestNonce, setCameraRequestNonce] = useState(0);
  const [objects, setObjects] = useState<PlacedObject[]>(initialSaved?.objects ?? []);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Refs mirroring latest scene state so history snapshots are never stale
  const stateRef = useRef({
    objects,
    sandTheme,
    trayShape,
    trayColor,
    showSetupModal,
  });
  stateRef.current = { objects, sandTheme, trayShape, trayColor, showSetupModal };

  // Undo / Redo stacks
  const pastRef = useRef<HistorySnapshot[]>([]);
  const futureRef = useRef<HistorySnapshot[]>([]);
  const pendingDragSnapRef = useRef<HistorySnapshot | null>(null);
  const dragMovedRef = useRef(false);
  const lastColorPushRef = useRef(0);
  const [historyCounts, setHistoryCounts] = useState({ past: 0, future: 0 });

  const syncHistoryCounts = useCallback(() => {
    setHistoryCounts({
      past: pastRef.current.length,
      future: futureRef.current.length,
    });
  }, []);

  const captureCurrentSnapshot = useCallback((): HistorySnapshot => {
    const s = stateRef.current;
    return {
      heightmap: new Float32Array(heightmapRef.current),
      waterMap: new Float32Array(waterMapRef.current),
      objects: s.objects.map((o) => ({ ...o })),
      sandTheme: s.sandTheme,
      trayShape: s.trayShape,
      trayColor: s.trayColor,
    };
  }, []);

  const pushHistory = useCallback(() => {
    const snap = captureCurrentSnapshot();
    pastRef.current.push(snap);
    if (pastRef.current.length > MAX_HISTORY) {
      pastRef.current.shift();
    }
    futureRef.current = [];
    syncHistoryCounts();
  }, [captureCurrentSnapshot, syncHistoryCounts]);

  const applySnapshot = useCallback((snap: HistorySnapshot) => {
    heightmapRef.current.set(snap.heightmap);
    waterMapRef.current.set(snap.waterMap);
    setTerrainVersion((v) => v + 1);
    setWaterVersion((v) => v + 1);
    setHasWater(hasAnyWater(waterMapRef.current));
    const clonedObjects = snap.objects.map((o) => ({ ...o }));
    setObjects(clonedObjects);
    setSandTheme(snap.sandTheme);
    setTrayShape(snap.trayShape);
    setTrayColor(snap.trayColor);
    setSelectedId((curr) =>
      curr && clonedObjects.some((o) => o.id === curr) ? curr : null
    );
  }, []);

  const showToast = useCallback((message: string) => {
    setToast(message);
  }, []);

  const handleUndo = useCallback(() => {
    if (pastRef.current.length === 0) return;
    const previous = pastRef.current.pop()!;
    futureRef.current.push(captureCurrentSnapshot());
    applySnapshot(previous);
    syncHistoryCounts();
  }, [applySnapshot, captureCurrentSnapshot, syncHistoryCounts]);

  const handleRedo = useCallback(() => {
    if (futureRef.current.length === 0) return;
    const next = futureRef.current.pop()!;
    pastRef.current.push(captureCurrentSnapshot());
    applySnapshot(next);
    syncHistoryCounts();
  }, [applySnapshot, captureCurrentSnapshot, syncHistoryCounts]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 2600);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // Auto-save scene state to localStorage so browser refresh preserves all work
  const persistAutoSave = useCallback(() => {
    try {
      const s = stateRef.current;
      const waterPresent = hasAnyWater(waterMapRef.current);
      const payload: AutoSavedSession = {
        version: 1,
        savedAt: new Date().toISOString(),
        sandTheme: s.sandTheme,
        trayShape: s.trayShape,
        trayColor: s.trayColor,
        waterMap: waterPresent
          ? Array.from(waterMapRef.current, (v) => (v < NO_WATER - 1 ? Math.round(v * 1000) / 1000 : NO_WATER))
          : null,
        heightmap: Array.from(heightmapRef.current, (v) => Math.round(v * 1000) / 1000),
        objects: s.objects,
        hasCompletedSetup: !s.showSetupModal,
      };
      window.localStorage.setItem(AUTOSAVE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota or private-mode errors
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(persistAutoSave, 400);
    return () => window.clearTimeout(timer);
  }, [
    terrainVersion,
    waterVersion,
    objects,
    sandTheme,
    trayShape,
    trayColor,
    showSetupModal,
    persistAutoSave,
  ]);

  useEffect(() => {
    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') {
        persistAutoSave();
      }
    };
    window.addEventListener('beforeunload', persistAutoSave);
    window.addEventListener('pagehide', persistAutoSave);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.removeEventListener('beforeunload', persistAutoSave);
      window.removeEventListener('pagehide', persistAutoSave);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [persistAutoSave]);

  // Load data-driven catalog from public/assets/catalog.json
  useEffect(() => {
    let active = true;
    fetch('/assets/catalog.json')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: unknown) => {
        if (active && Array.isArray(data) && data.length > 0) {
          setCatalog(data as CatalogItem[]);
        }
      })
      .catch(() => {
        // Silently keep DEFAULT_CATALOG fallback
      });
    return () => {
      active = false;
    };
  }, []);

  const selectedObject = useMemo(
    () => objects.find((o) => o.id === selectedId) ?? null,
    [objects, selectedId]
  );

  const handleTerrainChanged = useCallback(() => {
    if (syncWaterWithTerrain(heightmapRef.current, waterMapRef.current, stateRef.current.trayShape)) {
      setWaterVersion((v) => v + 1);
      setHasWater(hasAnyWater(waterMapRef.current));
    }
    setTerrainVersion((v) => v + 1);
  }, []);

  const handleBrushChange = useCallback((patch: Partial<BrushSettings>) => {
    setBrush((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleResetSand = useCallback(() => {
    pushHistory();
    resetHeightmap(heightmapRef.current);
    clearWaterMap(waterMapRef.current);
    setTerrainVersion((v) => v + 1);
    setWaterVersion((v) => v + 1);
    setHasWater(false);
    showToast('Sand reset to flat');
  }, [pushHistory, showToast]);

  const handleClearObjects = useCallback(() => {
    if (stateRef.current.objects.length === 0) return;
    pushHistory();
    setObjects([]);
    setSelectedId(null);
    showToast('All objects cleared');
  }, [pushHistory, showToast]);

  const handleWaterClick = useCallback(
    (worldX: number, worldZ: number) => {
      const snap = captureCurrentSnapshot();
      const result = toggleWaterAtPoint(
        heightmapRef.current,
        waterMapRef.current,
        worldX,
        worldZ,
        stateRef.current.trayShape
      );

      if (result === 'too_shallow') {
        showToast('Dig a hole first, then click inside it to fill water');
        return;
      }

      pastRef.current.push(snap);
      if (pastRef.current.length > MAX_HISTORY) {
        pastRef.current.shift();
      }
      futureRef.current = [];
      syncHistoryCounts();

      setWaterVersion((v) => v + 1);
      setHasWater(hasAnyWater(waterMapRef.current));
      showToast(result === 'filled' ? 'Hole filled with water' : 'Water drained from hole');
    },
    [captureCurrentSnapshot, showToast, syncHistoryCounts]
  );

  const handleActivateWaterTool = useCallback(() => {
    setMode('sculpt');
    setBrush((prev) => ({ ...prev, tool: 'water' }));
    showToast('Click inside a dug hole to fill or drain water');
  }, [showToast]);

  const handleDrainAllWater = useCallback(() => {
    if (!hasAnyWater(waterMapRef.current)) return;
    pushHistory();
    clearWaterMap(waterMapRef.current);
    setWaterVersion((v) => v + 1);
    setHasWater(false);
    showToast('All water drained');
  }, [pushHistory, showToast]);

  const handleSelectSandTheme = useCallback(
    (nextTheme: SandThemeId) => {
      if (nextTheme === stateRef.current.sandTheme) return;
      if (!stateRef.current.showSetupModal) {
        pushHistory();
      }
      setSandTheme(nextTheme);
    },
    [pushHistory]
  );

  const handleSelectTrayColor = useCallback(
    (nextColor: string) => {
      if (nextColor.toLowerCase() === stateRef.current.trayColor.toLowerCase()) return;
      if (!stateRef.current.showSetupModal) {
        const now = Date.now();
        if (now - lastColorPushRef.current > 600) {
          pushHistory();
          lastColorPushRef.current = now;
        }
      }
      setTrayColor(nextColor);
    },
    [pushHistory]
  );

  const handleSelectTrayShape = useCallback(
    (nextShape: TrayShapeId) => {
      if (nextShape === stateRef.current.trayShape) return;
      if (!stateRef.current.showSetupModal) {
        pushHistory();
      }
      setTrayShape(nextShape);
      if (syncWaterWithTerrain(heightmapRef.current, waterMapRef.current, nextShape)) {
        setWaterVersion((v) => v + 1);
        setHasWater(hasAnyWater(waterMapRef.current));
      }
      setObjects((prev) =>
        prev.map((obj) => {
          const clamped = clampToTray(obj.x, obj.z, PLACEMENT_MARGIN, nextShape);
          return clamped.x === obj.x && clamped.z === obj.z
            ? obj
            : { ...obj, x: clamped.x, z: clamped.z };
        })
      );
    },
    [pushHistory]
  );

  const placeObjectAt = useCallback(
    (catalogId: string, x: number, z: number) => {
      pushHistory();
      const clamped = clampToTray(x, z, PLACEMENT_MARGIN, trayShape);
      const meta = catalog.find((c) => c.id === catalogId);
      const newObj: PlacedObject = {
        id: createObjectId(),
        catalogId,
        x: clamped.x,
        z: clamped.z,
        rotationY: 0,
        scale: meta?.defaultScale ?? 1,
        heightOffset: 0,
      };
      setObjects((prev) => [...prev, newObj]);
      setSelectedId(newObj.id);
      setMode('select');
    },
    [catalog, pushHistory, trayShape]
  );

  // Clicking a sidebar item places it near center without stacking on existing miniatures
  const handleQuickPlace = useCallback(
    (catalogId: string) => {
      const pos = findFreeQuickPlacePosition(stateRef.current.objects, trayShape);
      placeObjectAt(catalogId, pos.x, pos.z);
    },
    [placeObjectAt, trayShape]
  );

  const handleObjectDragStart = useCallback(() => {
    pendingDragSnapRef.current = captureCurrentSnapshot();
    dragMovedRef.current = false;
  }, [captureCurrentSnapshot]);

  const handleObjectDragEnd = useCallback(() => {
    if (pendingDragSnapRef.current && dragMovedRef.current) {
      pastRef.current.push(pendingDragSnapRef.current);
      if (pastRef.current.length > MAX_HISTORY) {
        pastRef.current.shift();
      }
      futureRef.current = [];
      syncHistoryCounts();
    }
    pendingDragSnapRef.current = null;
    dragMovedRef.current = false;
  }, [syncHistoryCounts]);

  const handleMoveObject = useCallback((id: string, x: number, z: number) => {
    dragMovedRef.current = true;
    setObjects((prev) =>
      prev.map((obj) => (obj.id === id ? { ...obj, x, z } : obj))
    );
  }, []);

  const handleUpdateObject = useCallback((id: string, patch: Partial<PlacedObject>) => {
    setObjects((prev) =>
      prev.map((obj) => (obj.id === id ? { ...obj, ...patch } : obj))
    );
  }, []);

  const handleDuplicateObject = useCallback(
    (id: string) => {
      const target = stateRef.current.objects.find((o) => o.id === id);
      if (!target) return;
      pushHistory();
      const clamped = clampToTray(target.x + 0.75, target.z + 0.55, PLACEMENT_MARGIN, trayShape);
      const copy: PlacedObject = {
        ...target,
        id: createObjectId(),
        x: clamped.x,
        z: clamped.z,
      };
      setObjects((prev) => [...prev, copy]);
      setSelectedId(copy.id);
    },
    [pushHistory, trayShape]
  );

  const handleDeleteObject = useCallback(
    (id: string) => {
      pushHistory();
      setObjects((prev) => prev.filter((o) => o.id !== id));
      setSelectedId((curr) => (curr === id ? null : curr));
    },
    [pushHistory]
  );

  const handleSelectCameraPreset = useCallback((preset: CameraPreset) => {
    setCameraPreset(preset);
    setCameraRequestNonce((n) => n + 1);
  }, []);

  const handleSaveScene = useCallback(() => {
    const waterPresent = hasAnyWater(waterMapRef.current);
    const payload: SavedSandtrayScene = {
      version: 3,
      savedAt: new Date().toISOString(),
      sandTheme,
      trayShape,
      trayColor,
      waterMap: waterPresent
        ? Array.from(waterMapRef.current, (v) => (v < NO_WATER - 1 ? Math.round(v * 1000) / 1000 : NO_WATER))
        : null,
      heightmap: Array.from(heightmapRef.current, (v) => Math.round(v * 10000) / 10000),
      objects,
    };

    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
    link.href = url;
    link.download = `sandtray-scene-${stamp}.json`;
    link.click();
    URL.revokeObjectURL(url);
    showToast('Scene saved as JSON');
  }, [objects, sandTheme, trayShape, trayColor, showToast]);

  const handleLoadScene = useCallback(
    (file: File) => {
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(String(reader.result)) as Partial<SavedSandtrayScene>;
          const validHeightmap = sanitizeHeightmap(parsed.heightmap);

          if (!validHeightmap) {
            showToast('Invalid scene file: heightmap mismatch or non-numeric values');
            return;
          }

          pushHistory();

          const nextShape: TrayShapeId =
            parsed.trayShape && TRAY_SHAPE_LIST.some((s) => s.id === parsed.trayShape)
              ? parsed.trayShape
              : stateRef.current.trayShape;
          setTrayShape(nextShape);

          heightmapRef.current.set(validHeightmap);
          setTerrainVersion((v) => v + 1);

          if (parsed.sandTheme && parsed.sandTheme in SAND_THEMES) {
            setSandTheme(parsed.sandTheme);
          }

          if (typeof parsed.trayColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(parsed.trayColor)) {
            setTrayColor(parsed.trayColor);
          }

          const validWaterMap = sanitizeWaterMap(parsed.waterMap);
          if (validWaterMap) {
            waterMapRef.current.set(validWaterMap);
            syncWaterWithTerrain(heightmapRef.current, waterMapRef.current, nextShape);
          } else {
            clearWaterMap(waterMapRef.current);
          }
          setWaterVersion((v) => v + 1);
          setHasWater(hasAnyWater(waterMapRef.current));

          const validCatalogIds = new Set(catalog.map((c) => c.id));
          const { objects: sanitized, unknownCount } = sanitizePlacedObjects(
            parsed.objects,
            nextShape,
            validCatalogIds
          );
          setObjects(sanitized);

          setSelectedId(null);
          showToast(
            unknownCount > 0
              ? `Scene loaded (${unknownCount} unknown item${unknownCount > 1 ? 's' : ''} replaced with rock)`
              : 'Scene loaded'
          );
        } catch {
          showToast('Could not parse JSON scene file');
        }
      };
      reader.readAsText(file);
    },
    [catalog, pushHistory, showToast]
  );

  const handleTakeSnapshot = useCallback(() => {
    const dataUrl = sceneBridgeRef.current?.captureSnapshot();
    if (!dataUrl) {
      showToast('Snapshot failed');
      return;
    }
    const link = document.createElement('a');
    const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
    link.href = dataUrl;
    link.download = `sandtray-snapshot-${stamp}.png`;
    link.click();
    showToast('Snapshot downloaded');
  }, [showToast]);

  // Keyboard shortcuts: Undo/Redo + Delete / Backspace / Escape
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (stateRef.current.showSetupModal) return;
      if (
        document.activeElement?.tagName === 'INPUT' ||
        document.activeElement?.tagName === 'TEXTAREA'
      ) {
        return;
      }

      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        e.preventDefault();
        handleUndo();
        return;
      }
      if (
        (mod && e.key.toLowerCase() === 'y') ||
        (mod && e.shiftKey && e.key.toLowerCase() === 'z')
      ) {
        e.preventDefault();
        handleRedo();
        return;
      }

      if (!selectedId) return;
      if (e.key === 'Delete' || e.key === 'Backspace') {
        handleDeleteObject(selectedId);
      } else if (e.key === 'Escape') {
        setSelectedId(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedId, handleDeleteObject, handleUndo, handleRedo]);

  return (
    <main className="relative h-[100dvh] w-screen overflow-hidden bg-[#eae3d8]">
      <TopBar
        mode={mode}
        brush={brush}
        canUndo={historyCounts.past > 0}
        canRedo={historyCounts.future > 0}
        hasObjects={objects.length > 0}
        isCompact={isCompact}
        isLandscapeCompact={isLandscapeCompact}
        onModeChange={setMode}
        onBrushChange={handleBrushChange}
        onResetSand={handleResetSand}
        onClearObjects={handleClearObjects}
        onUndo={handleUndo}
        onRedo={handleRedo}
      />

      <ObjectSidebar
        catalog={catalog}
        onQuickPlace={handleQuickPlace}
        isCompact={isCompact}
        isLandscapeCompact={isLandscapeCompact}
        mobileOpen={mobileDrawer === 'miniatures'}
        onMobileClose={() => setMobileDrawer('none')}
      />

      <ScenePresetsBar
        cameraPreset={cameraPreset}
        sandTheme={sandTheme}
        trayShape={trayShape}
        trayColor={trayColor}
        hasWater={hasWater}
        isWaterToolActive={mode === 'sculpt' && brush.tool === 'water'}
        isCompact={isCompact}
        isLandscapeCompact={isLandscapeCompact}
        onSelectCameraPreset={handleSelectCameraPreset}
        onSelectSandTheme={handleSelectSandTheme}
        onSelectTrayShape={handleSelectTrayShape}
        onSelectTrayColor={handleSelectTrayColor}
        onActivateWaterTool={handleActivateWaterTool}
        onDrainAllWater={handleDrainAllWater}
        onSaveScene={handleSaveScene}
        onLoadScene={handleLoadScene}
        onTakeSnapshot={handleTakeSnapshot}
        mobileOpen={mobileDrawer === 'scene'}
        onMobileClose={() => setMobileDrawer('none')}
      />

      {/* Compact Bottom Dock for Mobile Portrait & Landscape */}
      {isCompact && !selectedObject && mobileDrawer === 'none' && !showSetupModal && (
        <div className="pointer-events-none fixed bottom-2.5 left-0 right-0 z-20 flex items-center justify-center gap-2 px-3">
          <button
            type="button"
            onClick={() => setMobileDrawer('miniatures')}
            className="pointer-events-auto flex items-center gap-2 rounded-2xl border border-stone-300/90 bg-white/95 px-3.5 py-2 text-xs font-semibold text-stone-800 shadow-lg backdrop-blur-md active:scale-95"
          >
            <Package className="h-4 w-4 text-amber-700" />
            <span>Miniatures</span>
            <span className="rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
              {catalog.length}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setMobileDrawer('scene')}
            className="pointer-events-auto flex items-center gap-2 rounded-2xl border border-stone-300/90 bg-white/95 px-3.5 py-2 text-xs font-semibold text-stone-800 shadow-lg backdrop-blur-md active:scale-95"
          >
            <SlidersHorizontal className="h-4 w-4 text-amber-700" />
            <span>Scene</span>
          </button>
        </div>
      )}

      <SandtrayScene
        heightmapRef={heightmapRef}
        waterMapRef={waterMapRef}
        terrainVersion={terrainVersion}
        waterVersion={waterVersion}
        sandTheme={sandTheme}
        trayShape={trayShape}
        trayColor={trayColor}
        cameraPreset={cameraPreset}
        cameraRequestNonce={cameraRequestNonce}
        mode={mode}
        brush={brush}
        catalog={catalog}
        objects={objects}
        selectedId={selectedId}
        onTerrainChanged={handleTerrainChanged}
        onSculptStart={pushHistory}
        onWaterClick={handleWaterClick}
        onSelectObject={setSelectedId}
        onObjectDragStart={handleObjectDragStart}
        onObjectDragEnd={handleObjectDragEnd}
        onMoveObject={handleMoveObject}
        onDropCatalogItem={placeObjectAt}
        sceneBridgeRef={sceneBridgeRef}
      />

      <ObjectControlsBar
        selected={selectedObject}
        catalog={catalog}
        isCompact={isCompact}
        isLandscapeCompact={isLandscapeCompact}
        onBeginEdit={pushHistory}
        onUpdate={handleUpdateObject}
        onDuplicate={handleDuplicateObject}
        onDelete={handleDeleteObject}
        onClose={() => setSelectedId(null)}
      />

      {showSetupModal && (
        <SetupModal
          trayShape={trayShape}
          trayColor={trayColor}
          sandTheme={sandTheme}
          onSelectTrayShape={handleSelectTrayShape}
          onSelectTrayColor={handleSelectTrayColor}
          onSelectSandTheme={handleSelectSandTheme}
          onStart={() => setShowSetupModal(false)}
        />
      )}

      {/* Subtle status toast */}
      {toast && (
        <div className="pointer-events-none fixed top-16 left-1/2 z-40 -translate-x-1/2 rounded-full bg-stone-900/85 px-4 py-1.5 text-xs font-medium text-white shadow-md backdrop-blur-sm transition-all">
          {toast}
        </div>
      )}
    </main>
  );
}
