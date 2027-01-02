import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Package, SlidersHorizontal, Video, X } from 'lucide-react';
import {
  DEFAULT_BRUSH,
  SAND_MAX_HEIGHT,
  SAND_MIN_HEIGHT,
} from './constants/sandtray';
import {
  DEFAULT_CATALOG,
  DEFAULT_TRAY_COLOR,
  DEFAULT_TRAY_INNER_COLOR,
  SAND_THEMES,
  THESIS_CATEGORY_ORDER,
  TRAY_SHAPE_LIST,
} from './data/catalog';
import { useLanguage } from './i18n/LanguageContext';
import type {
  BrushSettings,
  CameraPreset,
  CatalogItem,
  CatalogOverrides,
  InteractionMode,
  PlacedObject,
  SandThemeId,
  SavedSandtrayScene,
  TrayShapeId,
} from './types/sandtray';
import {
  createInitialHeightmap,
  type DirtyRegion,
  GRID_SIZE,
  resetHeightmap,
} from './utils/heightmap';
import {
  applyTerrainPatchB64,
  decodeHeightmapB64,
  decodeSparseWater,
  type LiveCameraState,
  type LiveCursorState,
  type LiveDragPreview,
  type LiveFullStateMessage,
} from './utils/liveCodec';
import {
  computeWorldBoxes,
  findNonOverlappingPosition,
  PLAY_AREA_HALF_D,
  PLAY_AREA_HALF_W,
  resolveObjectPlacement,
  sampleSurfaceHeight,
} from './utils/objectPhysics';
import { getNextPosture, type PostureConfig } from './utils/posture';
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
import { AdminAuthModal } from './components/ui/AdminAuthModal';
import { ImportGlbModal } from './components/ui/ImportGlbModal';
import { EditCatalogItemModal } from './components/ui/EditCatalogItemModal';
import { ManageCategoriesModal } from './components/ui/ManageCategoriesModal';
import { LiveSessionModal } from './components/ui/LiveSessionModal';
import { LiveSessionBanner } from './components/ui/LiveSessionBanner';
import {
  ConfirmActionModal,
  type DestructiveActionType,
} from './components/ui/ConfirmActionModal';
import { useLiveSession, type LiveRole } from './hooks/useLiveSession';
import { useLiveVoice } from './hooks/useLiveVoice';
import { useViewportMode } from './hooks/useViewportMode';
import { useVideoRecorder } from './hooks/useVideoRecorder';

const MAX_HISTORY = 40;
const AUTOSAVE_KEY = 'sandtray3d:autosave:v1';
const ADMIN_SESSION_KEY = 'sandtray3d:admin_pw:v1';

const EMPTY_OVERRIDES: CatalogOverrides = {
  customCategories: [],
  categoryRenames: {},
  itemOverrides: {},
};

function mergeAndSortCatalog(
  baseItems: CatalogItem[],
  customItems: CatalogItem[],
  overrides: CatalogOverrides = EMPTY_OVERRIDES
): CatalogItem[] {
  const byId = new Map<string, CatalogItem>();
  for (const item of baseItems) byId.set(item.id, { ...item });
  for (const item of customItems) byId.set(item.id, { ...item, isCustom: true });

  // Apply admin item overrides (renames & category moves)
  for (const [id, ov] of Object.entries(overrides.itemOverrides)) {
    const existing = byId.get(id);
    if (!existing) continue;
    if (ov.name) existing.name = ov.name;
    if (ov.category) existing.category = ov.category;
    if (ov.subcategory === null) delete existing.subcategory;
    else if (ov.subcategory) existing.subcategory = ov.subcategory;
  }

  const orderedCats = [...THESIS_CATEGORY_ORDER, ...overrides.customCategories];
  const catOrder = new Map<string, number>(orderedCats.map((c, idx) => [c, idx]));
  return Array.from(byId.values()).sort((a, b) => {
    const ca = catOrder.get(a.category) ?? 99;
    const cb = catOrder.get(b.category) ?? 99;
    if (ca !== cb) return ca - cb;
    return a.name.localeCompare(b.name);
  });
}

interface HistorySnapshot {
  heightmap: Float32Array;
  waterMap: Float32Array;
  objects: PlacedObject[];
  sandTheme: SandThemeId;
  trayShape: TrayShapeId;
  trayColor: string;
  trayInnerColor: string;
  trayFloorColor: string;
}

interface AutoSavedSession {
  version: 1;
  savedAt: string;
  sandTheme: SandThemeId;
  trayShape: TrayShapeId;
  trayColor: string;
  trayInnerColor?: string;
  trayFloorColor?: string;
  waterMap?: number[] | null;
  heightmap: number[];
  objects: PlacedObject[];
  hasCompletedSetup: boolean;
}

function sanitizeHeightmap(raw: unknown): number[] | null {
  if (!Array.isArray(raw) || raw.length === 0) return null;
  const expectedLen = GRID_SIZE * GRID_SIZE;
  if (raw.length === expectedLen) {
    const out = new Array<number>(expectedLen);
    for (let i = 0; i < expectedLen; i++) {
      const v = raw[i];
      if (typeof v !== 'number' || !Number.isFinite(v)) return null;
      out[i] = Math.max(SAND_MIN_HEIGHT, Math.min(SAND_MAX_HEIGHT, v));
    }
    return out;
  }

  // Bilinearly resample older saved square heightmaps (e.g. 129x129 -> 193x193)
  const oldSize = Math.round(Math.sqrt(raw.length));
  if (oldSize < 2 || oldSize * oldSize !== raw.length) return null;
  for (let i = 0; i < raw.length; i++) {
    if (typeof raw[i] !== 'number' || !Number.isFinite(raw[i])) return null;
  }
  const out = new Array<number>(expectedLen);
  const oldMax = oldSize - 1;
  const newMax = GRID_SIZE - 1;
  for (let iz = 0; iz < GRID_SIZE; iz++) {
    const gz = (iz / newMax) * oldMax;
    const z0 = Math.floor(gz);
    const z1 = Math.min(oldMax, z0 + 1);
    const tz = gz - z0;
    for (let ix = 0; ix < GRID_SIZE; ix++) {
      const gx = (ix / newMax) * oldMax;
      const x0 = Math.floor(gx);
      const x1 = Math.min(oldMax, x0 + 1);
      const tx = gx - x0;
      const h00 = raw[z0 * oldSize + x0] as number;
      const h10 = raw[z0 * oldSize + x1] as number;
      const h01 = raw[z1 * oldSize + x0] as number;
      const h11 = raw[z1 * oldSize + x1] as number;
      const h0 = h00 + (h10 - h00) * tx;
      const h1 = h01 + (h11 - h01) * tx;
      const h = h0 + (h1 - h0) * tz;
      out[iz * GRID_SIZE + ix] = Math.max(SAND_MIN_HEIGHT, Math.min(SAND_MAX_HEIGHT, h));
    }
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

    const clampedX = Math.max(-PLAY_AREA_HALF_W, Math.min(PLAY_AREA_HALF_W, o.x));
    const clampedZ = Math.max(-PLAY_AREA_HALF_D, Math.min(PLAY_AREA_HALF_D, o.z));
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

    const rotationX =
      typeof o.rotationX === 'number' && Number.isFinite(o.rotationX) ? o.rotationX : 0;
    const rotationY =
      typeof o.rotationY === 'number' && Number.isFinite(o.rotationY) ? o.rotationY : 0;
    const rotationZ =
      typeof o.rotationZ === 'number' && Number.isFinite(o.rotationZ) ? o.rotationZ : 0;
    const scale =
      typeof o.scale === 'number' && Number.isFinite(o.scale)
        ? Math.max(0.4, Math.min(6.0, o.scale))
        : 1;
    const heightOffset =
      typeof o.heightOffset === 'number' && Number.isFinite(o.heightOffset)
        ? Math.max(-0.8, Math.min(6.0, o.heightOffset))
        : 0;

    const isFloating = typeof o.isFloating === 'boolean' ? o.isFloating : heightOffset > 0.05;
    const noteText =
      typeof o.noteText === 'string' && o.noteText.length > 0
        ? o.noteText.slice(0, 300)
        : undefined;

    objects.push({
      id,
      catalogId,
      x: clampedX,
      z: clampedZ,
      rotationX,
      rotationY,
      rotationZ,
      scale,
      heightOffset,
      ...(isFloating ? { isFloating: true } : {}),
      ...(noteText !== undefined ? { noteText } : {}),
    });
  }

  return { objects, unknownCount };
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
    const validInnerColor =
      typeof parsed.trayInnerColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(parsed.trayInnerColor)
        ? parsed.trayInnerColor
        : DEFAULT_TRAY_INNER_COLOR;
    const validFloorColor =
      typeof parsed.trayFloorColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(parsed.trayFloorColor)
        ? parsed.trayFloorColor
        : validInnerColor;

    const { objects: sanitizedObjects } = sanitizePlacedObjects(parsed.objects);
    const validWaterMap = sanitizeWaterMap(parsed.waterMap);

    return {
      version: 1,
      savedAt: typeof parsed.savedAt === 'string' ? parsed.savedAt : new Date().toISOString(),
      sandTheme: validTheme,
      trayShape: validShape,
      trayColor: validColor,
      trayInnerColor: validInnerColor,
      trayFloorColor: validFloorColor,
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

function getInitialJoinCode(): string {
  try {
    const code = new URLSearchParams(window.location.search).get('join')?.trim() ?? '';
    return /^\d{6}$/.test(code) ? code : '';
  } catch {
    return '';
  }
}

function dataUrlToBlob(dataUrl: string): Blob | null {
  try {
    const commaIdx = dataUrl.indexOf(',');
    if (commaIdx < 0) return null;
    const header = dataUrl.slice(0, commaIdx);
    const mimeMatch = header.match(/data:([^;]+)/);
    const mime = mimeMatch ? mimeMatch[1] : 'image/png';
    const b64 = dataUrl.slice(commaIdx + 1);
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) {
      bytes[i] = bin.charCodeAt(i);
    }
    return new Blob([bytes], { type: mime });
  } catch {
    return null;
  }
}

function isIOSDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  return (
    /iPad|iPhone|iPod/i.test(ua) ||
    (navigator.platform === 'MacIntel' && (navigator.maxTouchPoints ?? 0) > 1)
  );
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.rel = 'noopener';
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 15_000);
}

export default function App() {
  const { t } = useLanguage();
  const tRef = useRef(t);
  tRef.current = t;
  const { isCompact, isLandscapeCompact } = useViewportMode();
  const initialSavedRef = useRef<AutoSavedSession | null | undefined>(undefined);
  if (initialSavedRef.current === undefined) {
    initialSavedRef.current = loadAutoSavedSession();
  }
  const initialSaved = initialSavedRef.current;

  const initialJoinCodeRef = useRef<string | undefined>(undefined);
  if (initialJoinCodeRef.current === undefined) {
    initialJoinCodeRef.current = getInitialJoinCode();
  }
  const initialJoinCode = initialJoinCodeRef.current;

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
  const [baseCatalog, setBaseCatalog] = useState<CatalogItem[]>(DEFAULT_CATALOG);
  const [customCatalog, setCustomCatalog] = useState<CatalogItem[]>([]);
  const [catalogOverrides, setCatalogOverrides] = useState<CatalogOverrides>(EMPTY_OVERRIDES);

  const catalog = useMemo(
    () => mergeAndSortCatalog(baseCatalog, customCatalog, catalogOverrides),
    [baseCatalog, customCatalog, catalogOverrides]
  );

  const allCategories = useMemo(() => {
    const list: string[] = [...THESIS_CATEGORY_ORDER];
    for (const c of catalogOverrides.customCategories) {
      if (!list.includes(c)) list.push(c);
    }
    for (const item of catalog) {
      if (!list.includes(item.category)) list.push(item.category);
    }
    return list;
  }, [catalog, catalogOverrides.customCategories]);
  const [mode, setMode] = useState<InteractionMode>('sculpt');
  const [brush, setBrush] = useState<BrushSettings>(DEFAULT_BRUSH);
  const [sandTheme, setSandTheme] = useState<SandThemeId>(initialSaved?.sandTheme ?? 'natural');
  const [trayShape, setTrayShape] = useState<TrayShapeId>(initialSaved?.trayShape ?? 'standard');
  const [trayColor, setTrayColor] = useState<string>(initialSaved?.trayColor ?? DEFAULT_TRAY_COLOR);
  const [trayInnerColor, setTrayInnerColor] = useState<string>(
    initialSaved?.trayInnerColor ?? DEFAULT_TRAY_INNER_COLOR
  );
  const [trayFloorColor, setTrayFloorColor] = useState<string>(
    initialSaved?.trayFloorColor ?? initialSaved?.trayInnerColor ?? DEFAULT_TRAY_INNER_COLOR
  );
  const [showSetupModal, setShowSetupModal] = useState<boolean>(
    initialJoinCode ? false : initialSaved ? !initialSaved.hasCompletedSetup : true
  );
  const [mobileDrawer, setMobileDrawer] = useState<'none' | 'miniatures' | 'scene'>('none');
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('perspective');
  const [cameraRequestNonce, setCameraRequestNonce] = useState(0);
  const [objects, setObjects] = useState<PlacedObject[]>(initialSaved?.objects ?? []);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [isFineTuneOpen, setIsFineTuneOpen] = useState(false);
  const [isFreeRotateOpen, setIsFreeRotateOpen] = useState(false);
  const [dragPreview, setDragPreview] = useState<{
    catalogId: string;
    x: number;
    z: number;
    rotationY: number;
  } | null>(null);
  const draggingCatalogIdRef = useRef<string | null>(null);
  const dragPreviewRotYRef = useRef(0);
  const [toast, setToast] = useState<string | null>(null);
  const [adminPassword, setAdminPassword] = useState<string | null>(() => {
    try {
      return window.sessionStorage.getItem(ADMIN_SESSION_KEY);
    } catch {
      return null;
    }
  });
  const [showAdminAuthModal, setShowAdminAuthModal] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  const [showManageCategoriesModal, setShowManageCategoriesModal] = useState(false);
  const [editingCatalogItem, setEditingCatalogItem] = useState<CatalogItem | null>(null);
  const [pendingConfirmAction, setPendingConfirmAction] =
    useState<DestructiveActionType | null>(null);
  const isAdminMode = Boolean(adminPassword);

  // Live Session (Real-Time WebSocket Host / Viewer) state
  const [liveModalMode, setLiveModalMode] = useState<'host' | 'join' | null>(null);
  const [followHostCamera, setFollowHostCamera] = useState(true);
  const [isCameraLocked, setIsCameraLocked] = useState(false);
  const [remoteCursor, setRemoteCursor] = useState<LiveCursorState | null>(null);
  const [remoteCamera, setRemoteCamera] = useState<LiveCameraState | null>(null);
  const [remoteDragPreview, setRemoteDragPreview] = useState<LiveDragPreview | null>(null);
  const [fullSyncNonce, setFullSyncNonce] = useState(0);
  const remotePatchQueueRef = useRef<DirtyRegion[]>([]);
  const liveRoleRef = useRef<LiveRole>('none');
  const leaveLiveRef = useRef<(() => void) | null>(null);
  const preViewerBackupRef = useRef<{
    snapshot: HistorySnapshot;
    hadCompletedSetup: boolean;
  } | null>(null);

  // Refs mirroring latest scene state so history snapshots are never stale
  const stateRef = useRef({
    objects,
    sandTheme,
    trayShape,
    trayColor,
    trayInnerColor,
    trayFloorColor,
    showSetupModal,
  });
  stateRef.current = {
    objects,
    sandTheme,
    trayShape,
    trayColor,
    trayInnerColor,
    trayFloorColor,
    showSetupModal,
  };

  // Undo / Redo stacks
  const pastRef = useRef<HistorySnapshot[]>([]);
  const futureRef = useRef<HistorySnapshot[]>([]);
  const pendingDragSnapRef = useRef<HistorySnapshot | null>(null);
  const dragMovedRef = useRef(false);
  const isSculptingActiveRef = useRef(false);
  const selectedIdRef = useRef<string | null>(selectedId);
  selectedIdRef.current = selectedId;
  const lastColorPushRef = useRef(0);
  const [autosaveRetryNonce, setAutosaveRetryNonce] = useState(0);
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
      trayInnerColor: s.trayInnerColor,
      trayFloorColor: s.trayFloorColor,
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
    setTrayInnerColor(snap.trayInnerColor);
    setTrayFloorColor(snap.trayFloorColor);
    setSelectedId((curr) =>
      curr && clonedObjects.some((o) => o.id === curr) ? curr : null
    );
  }, []);

  const showToast = useCallback((message: string) => {
    setToast(message);
  }, []);

  const restorePreViewerBackup = useCallback(() => {
    setRemoteCursor(null);
    setRemoteCamera(null);
    setRemoteDragPreview(null);
    remotePatchQueueRef.current.length = 0;
    const backup = preViewerBackupRef.current;
    preViewerBackupRef.current = null;
    if (backup) {
      applySnapshot(backup.snapshot);
      setShowSetupModal(!backup.hadCompletedSetup);
    }
  }, [applySnapshot]);

  const getHostScene = useCallback(() => {
    const s = stateRef.current;
    return {
      heightmap: heightmapRef.current,
      waterMap: waterMapRef.current,
      objects: s.objects,
      sandTheme: s.sandTheme,
      trayShape: s.trayShape,
      trayColor: s.trayColor,
      trayInnerColor: s.trayInnerColor,
      trayFloorColor: s.trayFloorColor,
      camera: sceneBridgeRef.current?.getCameraState(),
    };
  }, []);

  const live = useLiveSession(getHostScene, {
    onFullState: (msg: LiveFullStateMessage) => {
      remotePatchQueueRef.current.length = 0;
      if (msg.sandTheme in SAND_THEMES) setSandTheme(msg.sandTheme);
      if (TRAY_SHAPE_LIST.some((s) => s.id === msg.trayShape)) setTrayShape(msg.trayShape);
      if (typeof msg.trayColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(msg.trayColor)) {
        setTrayColor(msg.trayColor);
      }
      if (
        typeof msg.trayInnerColor === 'string' &&
        /^#[0-9a-fA-F]{6}$/.test(msg.trayInnerColor)
      ) {
        setTrayInnerColor(msg.trayInnerColor);
      }
      if (
        typeof msg.trayFloorColor === 'string' &&
        /^#[0-9a-fA-F]{6}$/.test(msg.trayFloorColor)
      ) {
        setTrayFloorColor(msg.trayFloorColor);
      }
      if (decodeHeightmapB64(msg.heightmapB64, heightmapRef.current)) {
        setTerrainVersion((v) => v + 1);
      }
      decodeSparseWater(waterMapRef.current, Array.isArray(msg.wetCells) ? msg.wetCells : []);
      setWaterVersion((v) => v + 1);
      setHasWater(hasAnyWater(waterMapRef.current));
      const { objects: sanitized } = sanitizePlacedObjects(msg.objects);
      setObjects(sanitized);
      setRemoteDragPreview(null);
      if (msg.camera) {
        setRemoteCamera(msg.camera);
      }
    },
    onTerrainPatch: (minX, maxX, minZ, maxZ, heightsB64) => {
      if (applyTerrainPatchB64(heightmapRef.current, minX, maxX, minZ, maxZ, heightsB64)) {
        remotePatchQueueRef.current.push({ minX, maxX, minZ, maxZ });
        if (
          syncWaterWithTerrain(
            heightmapRef.current,
            waterMapRef.current,
            stateRef.current.trayShape
          )
        ) {
          setWaterVersion((v) => v + 1);
          setHasWater(hasAnyWater(waterMapRef.current));
        }
        setTerrainVersion((v) => v + 1);
      }
    },
    onObjects: (incomingObjects, incomingPreview) => {
      const { objects: sanitized } = sanitizePlacedObjects(incomingObjects);
      setObjects(sanitized);
      setRemoteDragPreview(incomingPreview ?? null);
    },
    onWater: (wetCells) => {
      decodeSparseWater(waterMapRef.current, Array.isArray(wetCells) ? wetCells : []);
      setWaterVersion((v) => v + 1);
      setHasWater(hasAnyWater(waterMapRef.current));
    },
    onStyle: (style) => {
      if (style.sandTheme in SAND_THEMES) setSandTheme(style.sandTheme);
      if (TRAY_SHAPE_LIST.some((s) => s.id === style.trayShape)) setTrayShape(style.trayShape);
      if (typeof style.trayColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(style.trayColor)) {
        setTrayColor(style.trayColor);
      }
      if (
        typeof style.trayInnerColor === 'string' &&
        /^#[0-9a-fA-F]{6}$/.test(style.trayInnerColor)
      ) {
        setTrayInnerColor(style.trayInnerColor);
      }
      if (
        typeof style.trayFloorColor === 'string' &&
        /^#[0-9a-fA-F]{6}$/.test(style.trayFloorColor)
      ) {
        setTrayFloorColor(style.trayFloorColor);
      }
    },
    onCamera: (cam) => {
      setRemoteCamera(cam);
    },
    onCursor: (cursor) => {
      setRemoteCursor(cursor);
    },
    onRoomClosed: () => {
      liveRoleRef.current = 'none';
      leaveLiveRef.current?.();
      restorePreViewerBackup();
      showToast(tRef.current.toastHostClosedRoom);
    },
    onRoomNotFound: () => {
      liveRoleRef.current = 'none';
      leaveLiveRef.current?.();
      restorePreViewerBackup();
      showToast(tRef.current.toastRoomNotFound);
    },
    onNotConfigured: () => {
      liveRoleRef.current = 'none';
      leaveLiveRef.current?.();
      restorePreViewerBackup();
      showToast(tRef.current.toastLiveNotConfigured);
    },
  });

  liveRoleRef.current = live.role;
  leaveLiveRef.current = live.leaveSession;
  const isViewerMode = live.role === 'viewer';

  const voice = useLiveVoice({
    isInRoom: live.role !== 'none',
    isConnected: live.status === 'connected',
    sendVoiceSignal: live.sendVoiceSignal,
    registerVoiceSignalHandler: live.registerVoiceSignalHandler,
    onMicDenied: () => showToast(tRef.current.toastVoiceMicDenied),
    onVoiceUnsupported: () => showToast(tRef.current.toastVoiceUnsupported),
  });

  const [showLiveRecordPrompt, setShowLiveRecordPrompt] = useState(false);
  const [snapshotPreview, setSnapshotPreview] = useState<{
    url: string;
    blob: Blob;
    filename: string;
  } | null>(null);
  const liveAutoRecordingRef = useRef(false);
  const isRecordingRef = useRef(false);
  const stopRecordingRef = useRef<() => void>(() => {});

  const handleStartLiveHosting = useCallback(() => {
    const code = live.startHosting();
    liveRoleRef.current = 'host';
    showToast(tRef.current.toastLiveStarted(code));
    if (!isRecordingRef.current) {
      setShowLiveRecordPrompt(true);
    }
  }, [live, showToast]);

  const handleJoinLiveRoom = useCallback(
    (rawCode: string, hadCompletedSetupOverride?: boolean) => {
      const cleaned = rawCode.replace(/\D/g, '').slice(0, 6);
      if (!/^\d{6}$/.test(cleaned)) {
        showToast(tRef.current.toastInvalidRoomCode);
        return;
      }
      if (liveRoleRef.current !== 'viewer' && !preViewerBackupRef.current) {
        preViewerBackupRef.current = {
          snapshot: captureCurrentSnapshot(),
          hadCompletedSetup:
            hadCompletedSetupOverride ?? !stateRef.current.showSetupModal,
        };
      }
      setShowSetupModal(false);
      setLiveModalMode(null);
      setSelectedId(null);
      setIsFreeRotateOpen(false);
      setDragPreview(null);
      setFollowHostCamera(true);
      liveRoleRef.current = 'viewer';
      if (live.joinRoom(cleaned)) {
        showToast(tRef.current.toastJoinedLive(cleaned));
        if (!isRecordingRef.current) {
          setShowLiveRecordPrompt(true);
        }
      }
    },
    [captureCurrentSnapshot, live, showToast]
  );

  const handleLeaveOrStopLive = useCallback(() => {
    const wasViewer = liveRoleRef.current === 'viewer';
    liveRoleRef.current = 'none';
    live.leaveSession();
    setLiveModalMode(null);
    setShowLiveRecordPrompt(false);
    if (liveAutoRecordingRef.current) {
      liveAutoRecordingRef.current = false;
      if (isRecordingRef.current) {
        stopRecordingRef.current();
      }
    }
    if (wasViewer) {
      restorePreViewerBackup();
      showToast(tRef.current.toastLeftLive);
    } else {
      showToast(tRef.current.toastLiveEnded);
    }
  }, [live, restorePreViewerBackup, showToast]);

  const handleCopyLiveCode = useCallback(() => {
    if (!live.roomCode) return;
    navigator.clipboard?.writeText(live.roomCode).catch(() => {});
    showToast(tRef.current.toastCodeCopied);
  }, [live.roomCode, showToast]);

  const handleCopyLiveLink = useCallback(() => {
    if (!live.roomCode) return;
    const shareUrl = `${window.location.origin}/?join=${live.roomCode}`;
    navigator.clipboard?.writeText(shareUrl).catch(() => {});
    showToast(tRef.current.toastLinkCopied);
  }, [live.roomCode, showToast]);

  // Auto-join when user opens a shared URL like `/?join=482910`
  const didAutoJoinRef = useRef(false);
  useEffect(() => {
    if (didAutoJoinRef.current || !initialJoinCode) return;
    didAutoJoinRef.current = true;
    handleJoinLiveRoom(initialJoinCode, Boolean(initialSaved?.hasCompletedSetup));
  }, [handleJoinLiveRoom, initialJoinCode, initialSaved]);

  // Stream Host scene changes in real time
  useEffect(() => {
    if (live.role !== 'host') return;
    live.broadcastObjects(objects, dragPreview);
  }, [live.role, objects, dragPreview, live.broadcastObjects]);

  useEffect(() => {
    if (live.role !== 'host') return;
    live.broadcastStyle({
      sandTheme,
      trayShape,
      trayColor,
      trayInnerColor,
      trayFloorColor,
    });
  }, [
    live.role,
    sandTheme,
    trayShape,
    trayColor,
    trayInnerColor,
    trayFloorColor,
    live.broadcastStyle,
  ]);

  useEffect(() => {
    if (live.role !== 'host') return;
    live.broadcastWater();
  }, [live.role, waterVersion, live.broadcastWater]);

  useEffect(() => {
    if (fullSyncNonce === 0 || live.role !== 'host') return;
    live.sendFullStateNow();
  }, [fullSyncNonce, live.role, live.sendFullStateNow]);

  const handleUndo = useCallback(() => {
    if (pastRef.current.length === 0) return;
    const previous = pastRef.current.pop()!;
    futureRef.current.push(captureCurrentSnapshot());
    applySnapshot(previous);
    syncHistoryCounts();
    setFullSyncNonce((n) => n + 1);
  }, [applySnapshot, captureCurrentSnapshot, syncHistoryCounts]);

  const handleRedo = useCallback(() => {
    if (futureRef.current.length === 0) return;
    const next = futureRef.current.pop()!;
    pastRef.current.push(captureCurrentSnapshot());
    applySnapshot(next);
    syncHistoryCounts();
    setFullSyncNonce((n) => n + 1);
  }, [applySnapshot, captureCurrentSnapshot, syncHistoryCounts]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 2600);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // Auto-save scene state to localStorage so browser refresh preserves all work
  // (Strictly skipped while viewing someone else's live session!)
  const persistAutoSave = useCallback(() => {
    if (liveRoleRef.current === 'viewer' || preViewerBackupRef.current !== null) {
      return;
    }
    try {
      const s = stateRef.current;
      const waterPresent = hasAnyWater(waterMapRef.current);
      const payload: AutoSavedSession = {
        version: 1,
        savedAt: new Date().toISOString(),
        sandTheme: s.sandTheme,
        trayShape: s.trayShape,
        trayColor: s.trayColor,
        trayInnerColor: s.trayInnerColor,
        trayFloorColor: s.trayFloorColor,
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
    type IdleWindow = Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout?: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    const w = window as IdleWindow;
    let idleId: number | null = null;
    const timer = window.setTimeout(() => {
      if (isSculptingActiveRef.current || pendingDragSnapRef.current !== null) {
        return;
      }
      if (typeof w.requestIdleCallback === 'function') {
        idleId = w.requestIdleCallback(
          () => {
            idleId = null;
            if (!isSculptingActiveRef.current && pendingDragSnapRef.current === null) {
              persistAutoSave();
            }
          },
          { timeout: 2000 }
        );
      } else {
        persistAutoSave();
      }
    }, 1200);
    return () => {
      window.clearTimeout(timer);
      if (idleId !== null && typeof w.cancelIdleCallback === 'function') {
        w.cancelIdleCallback(idleId);
      }
    };
  }, [
    terrainVersion,
    waterVersion,
    objects,
    sandTheme,
    trayShape,
    trayColor,
    trayInnerColor,
    trayFloorColor,
    showSetupModal,
    autosaveRetryNonce,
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

  // Load static catalog.json + dynamic Cloudflare R2 custom catalog (/api/catalog)
  useEffect(() => {
    let active = true;
    const staticPromise = fetch('/assets/catalog.json')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: unknown) => (Array.isArray(data) && data.length > 0 ? (data as CatalogItem[]) : DEFAULT_CATALOG))
      .catch(() => DEFAULT_CATALOG);

    const customPromise = fetch('/api/catalog')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: unknown) => {
        if (data && typeof data === 'object') {
          const d = data as { items?: unknown; overrides?: Partial<CatalogOverrides> };
          const items = Array.isArray(d.items) ? (d.items as CatalogItem[]) : [];
          const ov: CatalogOverrides = {
            customCategories: Array.isArray(d.overrides?.customCategories)
              ? d.overrides!.customCategories
              : [],
            categoryRenames:
              d.overrides?.categoryRenames && typeof d.overrides.categoryRenames === 'object'
                ? d.overrides.categoryRenames
                : {},
            itemOverrides:
              d.overrides?.itemOverrides && typeof d.overrides.itemOverrides === 'object'
                ? d.overrides.itemOverrides
                : {},
          };
          return { items, overrides: ov };
        }
        return { items: [] as CatalogItem[], overrides: EMPTY_OVERRIDES };
      })
      .catch(() => ({ items: [] as CatalogItem[], overrides: EMPTY_OVERRIDES }));

    Promise.all([staticPromise, customPromise]).then(([baseItems, customRes]) => {
      if (active) {
        setBaseCatalog(baseItems);
        setCustomCatalog(customRes.items);
        setCatalogOverrides(customRes.overrides);
      }
    });

    return () => {
      active = false;
    };
  }, []);

  const catalogMap = useMemo(() => {
    const map = new Map<string, CatalogItem>();
    for (const item of catalog) map.set(item.id, item);
    return map;
  }, [catalog]);

  const catalogMapRef = useRef(catalogMap);
  catalogMapRef.current = catalogMap;

  const selectedObject = useMemo(
    () => objects.find((o) => o.id === selectedId) ?? null,
    [objects, selectedId]
  );

  const getCanvas = useCallback(() => sceneBridgeRef.current?.getCanvas() ?? null, []);

  const {
    isRecording,
    isMicEnabled: isRecordMicEnabled,
    isAudioActive: isRecordingAudio,
    elapsedSeconds: recordingSeconds,
    startRecording,
    stopRecording,
    toggleRecording,
    toggleMic: toggleRecordMic,
  } = useVideoRecorder(getCanvas, {
    onStarted: (withAudio) =>
      showToast(
        withAudio
          ? tRef.current.toastRecordingStarted
          : tRef.current.toastRecordingStartedNoAudio
      ),
    onSaved: () => {
      liveAutoRecordingRef.current = false;
      showToast(tRef.current.toastRecordingSaved);
    },
    onUnsupported: () => showToast(tRef.current.toastRecordingUnsupported),
    onError: () => showToast(tRef.current.toastRecordingFailed),
  });

  isRecordingRef.current = isRecording;
  stopRecordingRef.current = stopRecording;

  const handleConfirmLiveRecord = useCallback(() => {
    setShowLiveRecordPrompt(false);
    liveAutoRecordingRef.current = true;
    void startRecording();
  }, [startRecording]);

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

  const executeResetSand = useCallback(() => {
    pushHistory();
    resetHeightmap(heightmapRef.current);
    clearWaterMap(waterMapRef.current);
    setTerrainVersion((v) => v + 1);
    setWaterVersion((v) => v + 1);
    setHasWater(false);
    setFullSyncNonce((n) => n + 1);
    showToast(tRef.current.toastSandReset);
  }, [pushHistory, showToast]);

  const executeClearObjects = useCallback(() => {
    if (stateRef.current.objects.length === 0) return;
    pushHistory();
    setObjects([]);
    setSelectedId(null);
    showToast(tRef.current.toastObjectsCleared);
  }, [pushHistory, showToast]);

  const executeRestart = useCallback(() => {
    resetHeightmap(heightmapRef.current);
    clearWaterMap(waterMapRef.current);
    setTerrainVersion((v) => v + 1);
    setWaterVersion((v) => v + 1);
    setHasWater(false);
    setObjects([]);
    setSelectedId(null);
    setMode('sculpt');
    setBrush(DEFAULT_BRUSH);
    setSandTheme('natural');
    setTrayShape('standard');
    setTrayColor(DEFAULT_TRAY_COLOR);
    setTrayInnerColor(DEFAULT_TRAY_INNER_COLOR);
    setTrayFloorColor(DEFAULT_TRAY_INNER_COLOR);
    setCameraPreset('perspective');
    setCameraRequestNonce((n) => n + 1);
    pastRef.current = [];
    futureRef.current = [];
    syncHistoryCounts();
    try {
      window.localStorage.removeItem(AUTOSAVE_KEY);
    } catch {
      // ignore storage errors
    }
    setShowSetupModal(true);
    setFullSyncNonce((n) => n + 1);
    showToast(tRef.current.toastRestarted);
  }, [showToast, syncHistoryCounts]);

  const handleResetSand = useCallback(() => {
    setPendingConfirmAction('resetSand');
  }, []);

  const handleClearObjects = useCallback(() => {
    if (stateRef.current.objects.length === 0) return;
    setPendingConfirmAction('clearObjects');
  }, []);

  const handleRestart = useCallback(() => {
    setPendingConfirmAction('restart');
  }, []);

  const handleConfirmDestructiveAction = useCallback(() => {
    const action = pendingConfirmAction;
    setPendingConfirmAction(null);
    if (action === 'resetSand') executeResetSand();
    else if (action === 'clearObjects') executeClearObjects();
    else if (action === 'restart') executeRestart();
  }, [pendingConfirmAction, executeResetSand, executeClearObjects, executeRestart]);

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
        showToast(tRef.current.toastDigHoleFirst);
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
      showToast(
        result === 'filled' ? tRef.current.toastHoleFilledWater : tRef.current.toastWaterDrained
      );
    },
    [captureCurrentSnapshot, showToast, syncHistoryCounts]
  );

  const handleModeChange = useCallback((nextMode: InteractionMode) => {
    setMode(nextMode);
    if (nextMode === 'sculpt') {
      setSelectedId(null);
      setIsFreeRotateOpen(false);
    }
  }, []);

  const handleActivateWaterTool = useCallback(() => {
    setMode('sculpt');
    setSelectedId(null);
    setIsFreeRotateOpen(false);
    setBrush((prev) => ({ ...prev, tool: 'water' }));
    showToast(tRef.current.toastWaterToolActive);
  }, [showToast]);

  const handleDrainAllWater = useCallback(() => {
    if (!hasAnyWater(waterMapRef.current)) return;
    pushHistory();
    clearWaterMap(waterMapRef.current);
    setWaterVersion((v) => v + 1);
    setHasWater(false);
    showToast(tRef.current.toastAllWaterDrained);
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

  const handleSelectTrayInnerColor = useCallback(
    (nextColor: string) => {
      if (nextColor.toLowerCase() === stateRef.current.trayInnerColor.toLowerCase()) return;
      if (!stateRef.current.showSetupModal) {
        const now = Date.now();
        if (now - lastColorPushRef.current > 600) {
          pushHistory();
          lastColorPushRef.current = now;
        }
      }
      setTrayInnerColor(nextColor);
    },
    [pushHistory]
  );

  const handleSelectTrayFloorColor = useCallback(
    (nextColor: string) => {
      if (nextColor.toLowerCase() === stateRef.current.trayFloorColor.toLowerCase()) return;
      if (!stateRef.current.showSetupModal) {
        const now = Date.now();
        if (now - lastColorPushRef.current > 600) {
          pushHistory();
          lastColorPushRef.current = now;
        }
      }
      setTrayFloorColor(nextColor);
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
    },
    [pushHistory]
  );

  // Compute Y-axis rotation (radians) so newly placed/dragged objects face the user's camera
  const getCameraFacingYaw = useCallback(() => {
    const cam = sceneBridgeRef.current?.getCameraState();
    if (!cam) return 0;
    const dx = cam.pos[0] - cam.target[0];
    const dz = cam.pos[2] - cam.target[2];
    if (Math.hypot(dx, dz) < 0.05) return 0;
    return Math.atan2(dx, dz);
  }, []);

  const placeObjectAt = useCallback(
    (catalogId: string, x: number, z: number, allowStacking = true, initialRotationY?: number) => {
      pushHistory();
      const meta = catalogMapRef.current.get(catalogId);
      const facingYaw = initialRotationY !== undefined ? initialRotationY : getCameraFacingYaw();
      const draft: PlacedObject = {
        id: createObjectId(),
        catalogId,
        x,
        z,
        rotationX: 0,
        rotationY: facingYaw,
        rotationZ: 0,
        scale: meta?.defaultScale ?? 1,
        heightOffset: 0,
      };
      const resolved = resolveObjectPlacement(
        draft,
        x,
        z,
        stateRef.current.objects,
        heightmapRef.current,
        trayShape,
        catalogMapRef.current,
        { allowStacking }
      );
      const newObj: PlacedObject = { ...draft, x: resolved.x, z: resolved.z };
      setObjects((prev) => [...prev, newObj]);
      setSelectedId(newObj.id);
      setMode('select');
    },
    [pushHistory, trayShape, getCameraFacingYaw]
  );

  // Clicking a sidebar item places it near center without overlapping existing miniatures
  const handleQuickPlace = useCallback(
    (catalogId: string) => {
      const meta = catalogMapRef.current.get(catalogId);
      const pos = findNonOverlappingPosition(
        catalogId,
        meta?.defaultScale ?? 1,
        stateRef.current.objects,
        heightmapRef.current,
        trayShape,
        catalogMapRef.current
      );
      placeObjectAt(catalogId, pos.x, pos.z, false);
    },
    [placeObjectAt, trayShape]
  );

  const handleObjectDragStart = useCallback(
    (id: string) => {
      pendingDragSnapRef.current = captureCurrentSnapshot();
      dragMovedRef.current = false;

      // Promote the dragged object to the end of `objects` so it stacks ON TOP of stationary
      // objects when dragged onto them — unless another object is currently stacked on top of it
      // (so pulling a base object out from under a stack lets the upper object drop cleanly).
      const current = stateRef.current.objects;
      const idx = current.findIndex((o) => o.id === id);
      if (idx >= 0 && idx < current.length - 1) {
        const boxes = computeWorldBoxes(
          current,
          heightmapRef.current,
          stateRef.current.trayShape,
          catalogMapRef.current
        );
        const myBox = boxes.get(id);
        let hasObjectAbove = false;
        if (myBox) {
          for (let i = idx + 1; i < current.length; i++) {
            const otherBox = boxes.get(current[i].id);
            if (
              otherBox &&
              otherBox.isStacked &&
              otherBox.minX < myBox.maxX &&
              otherBox.maxX > myBox.minX &&
              otherBox.minZ < myBox.maxZ &&
              otherBox.maxZ > myBox.minZ
            ) {
              hasObjectAbove = true;
              break;
            }
          }
        }
        if (!hasObjectAbove) {
          setObjects((prev) => {
            const i = prev.findIndex((o) => o.id === id);
            if (i < 0 || i === prev.length - 1) return prev;
            const next = prev.slice();
            const [item] = next.splice(i, 1);
            next.push(item);
            return next;
          });
        }
      }
    },
    [captureCurrentSnapshot]
  );

  const handleObjectDragEnd = useCallback(() => {
    const moved = Boolean(pendingDragSnapRef.current && dragMovedRef.current);
    if (moved && pendingDragSnapRef.current) {
      pastRef.current.push(pendingDragSnapRef.current);
      if (pastRef.current.length > MAX_HISTORY) {
        pastRef.current.shift();
      }
      futureRef.current = [];
      syncHistoryCounts();
    }
    pendingDragSnapRef.current = null;
    dragMovedRef.current = false;
    if (moved) {
      setAutosaveRetryNonce((n) => n + 1);
    }
  }, [syncHistoryCounts]);

  const handleSculptActiveChange = useCallback((active: boolean) => {
    isSculptingActiveRef.current = active;
    if (!active) {
      setAutosaveRetryNonce((n) => n + 1);
    }
  }, []);

  const handleMoveObject = useCallback((id: string, x: number, z: number) => {
    dragMovedRef.current = true;
    setObjects((prev) =>
      prev.map((obj) => (obj.id === id ? { ...obj, x, z } : obj))
    );
  }, []);

  const handleUpdateObject = useCallback((id: string, patch: Partial<PlacedObject>) => {
    if (pendingDragSnapRef.current) {
      dragMovedRef.current = true;
    }
    setObjects((prev) => {
      const target = prev.find((o) => o.id === id);
      if (!target) return prev;
      const updated: PlacedObject = { ...target, ...patch };
      // Re-clamp to tray walls and resolve overlaps if scale or rotation changed
      if (
        patch.scale !== undefined ||
        patch.rotationX !== undefined ||
        patch.rotationY !== undefined ||
        patch.rotationZ !== undefined
      ) {
        const prevBoxes = computeWorldBoxes(
          prev,
          heightmapRef.current,
          stateRef.current.trayShape,
          catalogMapRef.current
        );
        const resolved = resolveObjectPlacement(
          updated,
          updated.x,
          updated.z,
          prev,
          heightmapRef.current,
          stateRef.current.trayShape,
          catalogMapRef.current,
          {
            allowStacking: true,
            prevBottomY: prevBoxes.get(id)?.bottomY,
          }
        );
        updated.x = resolved.x;
        updated.z = resolved.z;
      }
      return prev.map((obj) => (obj.id === id ? updated : obj));
    });
  }, []);

  const handleDuplicateObject = useCallback(
    (id: string) => {
      const target = stateRef.current.objects.find((o) => o.id === id);
      if (!target) return;
      pushHistory();
      const pos = findNonOverlappingPosition(
        target.catalogId,
        target.scale,
        stateRef.current.objects,
        heightmapRef.current,
        trayShape,
        catalogMapRef.current,
        target.x + 0.65,
        target.z + 0.45
      );
      const copy: PlacedObject = {
        ...target,
        id: createObjectId(),
        x: pos.x,
        z: pos.z,
      };
      setObjects((prev) => [...prev, copy]);
      setSelectedId(copy.id);
    },
    [pushHistory, trayShape, getCameraFacingYaw]
  );

  const handleToggleFloat = useCallback(
    (id: string) => {
      const target = stateRef.current.objects.find((o) => o.id === id);
      if (!target) return;
      pushHistory();
      const currentlyFloating = Boolean(target.isFloating) || target.heightOffset > 0.05;
      const surfaceY = sampleSurfaceHeight(
        heightmapRef.current,
        target.x,
        target.z,
        stateRef.current.trayShape
      );
      const nextFloatY = Math.min(6.0, Math.round((Math.max(0, surfaceY) + 1.5) * 100) / 100);
      setObjects((prev) =>
        prev.map((obj) =>
          obj.id === id
            ? {
                ...obj,
                isFloating: !currentlyFloating,
                heightOffset: currentlyFloating ? 0 : nextFloatY,
              }
            : obj
        )
      );
    },
    [pushHistory]
  );

  const handleDeleteObject = useCallback(
    (id: string) => {
      pushHistory();
      setObjects((prev) => prev.filter((o) => o.id !== id));
      setSelectedId((curr) => (curr === id ? null : curr));
    },
    [pushHistory]
  );

  const handleRotateStep = useCallback(
    (id: string, deltaRad: number) => {
      const target = stateRef.current.objects.find((o) => o.id === id);
      if (!target) return;
      pushHistory();
      handleUpdateObject(id, { rotationY: target.rotationY + deltaRad });
    },
    [pushHistory, handleUpdateObject]
  );

  const handleSelectPosture = useCallback(
    (id: string, posture: PostureConfig) => {
      pushHistory();
      handleUpdateObject(id, {
        rotationX: posture.rotationX,
        rotationZ: posture.rotationZ,
      });
    },
    [pushHistory, handleUpdateObject]
  );

  const handleCyclePosture = useCallback(
    (id: string) => {
      const target = stateRef.current.objects.find((o) => o.id === id);
      if (!target) return;
      const next = getNextPosture(target.rotationX ?? 0, target.rotationZ ?? 0);
      handleSelectPosture(id, next);
    },
    [handleSelectPosture]
  );

  const handleDragCatalogStart = useCallback(
    (catalogId: string) => {
      draggingCatalogIdRef.current = catalogId;
      dragPreviewRotYRef.current = getCameraFacingYaw();
      setMode('select');
    },
    [getCameraFacingYaw]
  );

  const handleDragCatalogMove = useCallback((clientX: number, clientY: number) => {
    const catalogId = draggingCatalogIdRef.current;
    if (!catalogId) return;
    const hit = sceneBridgeRef.current?.projectClientToSand(clientX, clientY);
    if (hit) {
      setDragPreview({
        catalogId,
        x: hit.x,
        z: hit.z,
        rotationY: dragPreviewRotYRef.current,
      });
    }
  }, []);

  const handleDragCatalogRotate = useCallback((deltaRad: number) => {
    dragPreviewRotYRef.current += deltaRad;
    setDragPreview((prev) =>
      prev ? { ...prev, rotationY: dragPreviewRotYRef.current } : null
    );
  }, []);

  const handleDragCatalogDrop = useCallback(
    (catalogId: string, clientX: number, clientY: number) => {
      const finalRotY = dragPreviewRotYRef.current;
      draggingCatalogIdRef.current = null;
      dragPreviewRotYRef.current = 0;
      setDragPreview(null);
      const hit = sceneBridgeRef.current?.projectClientToSand(clientX, clientY);
      if (hit) {
        placeObjectAt(catalogId, hit.x, hit.z, true, finalRotY);
      }
    },
    [placeObjectAt]
  );

  const handleDragCatalogEnd = useCallback(() => {
    draggingCatalogIdRef.current = null;
    dragPreviewRotYRef.current = 0;
    setDragPreview(null);
  }, []);

  const handleToggleFineTune = useCallback(() => {
    setIsFineTuneOpen((v) => !v);
  }, []);

  const handleToggleFreeRotate = useCallback(() => {
    setIsFreeRotateOpen((v) => !v);
  }, []);

  const handleSelectObject = useCallback((id: string | null) => {
    if (id !== selectedIdRef.current) {
      setIsFreeRotateOpen(false);
    }
    setSelectedId(id);
  }, []);

  const handleClearSelection = useCallback(() => {
    handleSelectObject(null);
  }, [handleSelectObject]);

  const handleOpenImportModal = useCallback(() => setShowImportModal(true), []);
  const handleOpenManageCategories = useCallback(() => setShowManageCategoriesModal(true), []);
  const handleEditItem = useCallback((item: CatalogItem) => setEditingCatalogItem(item), []);
  const handleCloseMobileDrawer = useCallback(() => setMobileDrawer('none'), []);
  const handleOpenLiveModal = useCallback((nextMode: 'host' | 'join') => setLiveModalMode(nextMode), []);
  const handleOpenHostModal = useCallback(() => setLiveModalMode('host'), []);
  const handleDisableFollowCamera = useCallback(() => setFollowHostCamera(false), []);
  const handleToggleCameraLock = useCallback(() => {
    setIsCameraLocked((prev) => {
      const next = !prev;
      showToast(next ? tRef.current.toastCameraLocked : tRef.current.toastCameraUnlocked);
      return next;
    });
  }, [showToast]);

  const handleSelectCameraPreset = useCallback((preset: CameraPreset) => {
    if (liveRoleRef.current === 'viewer') {
      setFollowHostCamera(false);
    }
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
      trayInnerColor,
      trayFloorColor,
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
    showToast(tRef.current.toastSceneSaved);
  }, [objects, sandTheme, trayShape, trayColor, trayInnerColor, trayFloorColor, showToast]);

  const handleLoadScene = useCallback(
    (file: File) => {
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(String(reader.result)) as Partial<SavedSandtrayScene>;
          const validHeightmap = sanitizeHeightmap(parsed.heightmap);

          if (!validHeightmap) {
            showToast(tRef.current.toastInvalidSceneFile);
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

          if (
            typeof parsed.trayInnerColor === 'string' &&
            /^#[0-9a-fA-F]{6}$/.test(parsed.trayInnerColor)
          ) {
            setTrayInnerColor(parsed.trayInnerColor);
            if (typeof parsed.trayFloorColor !== 'string') {
              setTrayFloorColor(parsed.trayInnerColor);
            }
          }

          if (
            typeof parsed.trayFloorColor === 'string' &&
            /^#[0-9a-fA-F]{6}$/.test(parsed.trayFloorColor)
          ) {
            setTrayFloorColor(parsed.trayFloorColor);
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
            validCatalogIds
          );
          setObjects(sanitized);

          setSelectedId(null);
          setFullSyncNonce((n) => n + 1);
          showToast(
            unknownCount > 0
              ? tRef.current.toastSceneLoadedWithUnknown(unknownCount)
              : tRef.current.toastSceneLoaded
          );
        } catch {
          showToast(tRef.current.toastParseError);
        }
      };
      reader.readAsText(file);
    },
    [catalog, pushHistory, showToast]
  );

  const closeSnapshotPreview = useCallback(() => {
    setSnapshotPreview((prev) => {
      if (prev) URL.revokeObjectURL(prev.url);
      return null;
    });
  }, []);

  const handleTakeSnapshot = useCallback(() => {
    const dataUrl = sceneBridgeRef.current?.captureSnapshot();
    if (!dataUrl) {
      showToast(tRef.current.toastSnapshotFailed);
      return;
    }

    const blob = dataUrlToBlob(dataUrl);
    if (!blob) {
      showToast(tRef.current.toastSnapshotFailed);
      return;
    }

    const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
    const filename = `sandtray-snapshot-${stamp}.png`;

    // On iOS / iPadOS Safari, <a download> with large data URLs often fails silently or saves
    // to Files instead of Photos. Prefer the native Share Sheet ("Save Image" -> Photos)
    // synchronously inside the click gesture, with a long-press preview modal fallback.
    if (isIOSDevice()) {
      const file = new File([blob], filename, { type: 'image/png' });
      const nav = navigator as Navigator & {
        canShare?: (data: ShareData) => boolean;
      };
      if (typeof nav.share === 'function' && (!nav.canShare || nav.canShare({ files: [file] }))) {
        nav
          .share({ files: [file], title: filename })
          .then(() => {
            showToast(tRef.current.toastSnapshotDownloaded);
          })
          .catch((err: unknown) => {
            // User explicitly cancelled the share sheet -> do nothing
            if (err instanceof DOMException && err.name === 'AbortError') return;
            // Share blocked/unsupported (e.g. in-app WebView) -> show long-press preview modal
            const previewUrl = URL.createObjectURL(blob);
            setSnapshotPreview({ url: previewUrl, blob, filename });
          });
        return;
      }

      // Older iOS Safari without navigator.share file support -> show long-press preview modal
      const previewUrl = URL.createObjectURL(blob);
      setSnapshotPreview({ url: previewUrl, blob, filename });
      return;
    }

    triggerBlobDownload(blob, filename);
    showToast(tRef.current.toastSnapshotDownloaded);
  }, [showToast]);

  const handleToggleAdminMode = useCallback(() => {
    if (adminPassword) {
      setAdminPassword(null);
      setShowImportModal(false);
      setShowManageCategoriesModal(false);
      setEditingCatalogItem(null);
      try {
        window.sessionStorage.removeItem(ADMIN_SESSION_KEY);
      } catch {
        // ignore
      }
      showToast(tRef.current.toastAdminDisabled);
    } else {
      setShowAdminAuthModal(true);
    }
  }, [adminPassword, showToast]);

  const handleAdminAuthenticated = useCallback(
    (pw: string) => {
      setAdminPassword(pw);
      setShowAdminAuthModal(false);
      try {
        window.sessionStorage.setItem(ADMIN_SESSION_KEY, pw);
      } catch {
        // ignore
      }
      showToast(tRef.current.toastAdminEnabled);
    },
    [showToast]
  );

  const handleGlbImported = useCallback(
    (item: CatalogItem) => {
      setCustomCatalog((prev) => [...prev.filter((c) => c.id !== item.id), item]);
      setShowImportModal(false);
      showToast(tRef.current.toastGlbImported(item.name));
    },
    [showToast]
  );

  const handleCatalogItemSaved = useCallback(
    (nextOverrides: CatalogOverrides, updatedName: string) => {
      setCatalogOverrides(nextOverrides);
      setEditingCatalogItem(null);
      showToast(tRef.current.toastObjectUpdated(updatedName));
    },
    [showToast]
  );

  const handleCategoriesUpdated = useCallback(
    (nextOverrides: CatalogOverrides, toastMsg: string) => {
      setCatalogOverrides(nextOverrides);
      showToast(toastMsg);
    },
    [showToast]
  );

  const handleDeleteCustomItem = useCallback(
    async (item: CatalogItem) => {
      if (!adminPassword || !item.isCustom) return;
      if (!window.confirm(tRef.current.confirmDeleteCustomItem(item.name))) return;
      try {
        const res = await fetch(`/api/admin/items/${encodeURIComponent(item.id)}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${adminPassword}` },
        });
        if (!res.ok) {
          showToast(tRef.current.toastCustomItemDeleteFailed);
          return;
        }
        setCustomCatalog((prev) => prev.filter((c) => c.id !== item.id));
        setBaseCatalog((prev) => prev.filter((c) => c.id !== item.id));
        showToast(tRef.current.toastCustomItemDeleted(item.name));
      } catch {
        showToast(tRef.current.toastCustomItemDeleteFailed);
      }
    },
    [adminPassword, showToast]
  );

  // Keyboard shortcuts: Undo/Redo + Delete / Backspace / Escape
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (stateRef.current.showSetupModal || liveRoleRef.current === 'viewer') return;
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
      } else if (!mod && e.key.toLowerCase() === 'r') {
        e.preventDefault();
        handleRotateStep(selectedId, e.shiftKey ? -Math.PI / 4 : Math.PI / 4);
      } else if (!mod && e.key.toLowerCase() === 't') {
        e.preventDefault();
        handleCyclePosture(selectedId);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedId, handleDeleteObject, handleUndo, handleRedo, handleRotateStep, handleCyclePosture]);

  return (
    <main className="relative h-[100dvh] w-screen overflow-hidden bg-[#eae3d8]">
      <TopBar
        mode={mode}
        brush={brush}
        canUndo={historyCounts.past > 0}
        canRedo={historyCounts.future > 0}
        hasObjects={objects.length > 0}
        isViewerMode={isViewerMode}
        isCameraLocked={isCameraLocked}
        isCompact={isCompact}
        isLandscapeCompact={isLandscapeCompact}
        onModeChange={handleModeChange}
        onBrushChange={handleBrushChange}
        onResetSand={handleResetSand}
        onClearObjects={handleClearObjects}
        onRestart={handleRestart}
        onUndo={handleUndo}
        onRedo={handleRedo}
        onToggleCameraLock={handleToggleCameraLock}
      />

      <LiveSessionBanner
        role={live.role}
        roomCode={live.roomCode}
        status={live.status}
        viewerCount={live.viewerCount}
        hostOnline={live.hostOnline}
        followHostCamera={followHostCamera}
        isVoiceJoined={voice.isVoiceJoined}
        isVoiceMuted={voice.isMuted}
        voicePeers={voice.connectedPeers}
        isCompact={isCompact}
        onToggleFollowCamera={() => setFollowHostCamera((v) => !v)}
        onJoinVoice={() => {
          void voice.joinVoice();
        }}
        onToggleVoiceMute={voice.toggleMute}
        onLeaveVoice={() => voice.leaveVoice(true)}
        onCopyLink={handleCopyLiveLink}
        onOpenModal={handleOpenHostModal}
        onLeaveOrStop={handleLeaveOrStopLive}
      />

      {!isViewerMode && (
        <ObjectSidebar
          catalog={catalog}
          allCategories={allCategories}
          categoryRenames={catalogOverrides.categoryRenames}
          onQuickPlace={handleQuickPlace}
          onDragCatalogStart={handleDragCatalogStart}
          onDragCatalogMove={handleDragCatalogMove}
          onDragCatalogRotate={handleDragCatalogRotate}
          onDragCatalogDrop={handleDragCatalogDrop}
          onDragCatalogEnd={handleDragCatalogEnd}
          isAdminMode={isAdminMode}
          onOpenImportModal={handleOpenImportModal}
          onOpenManageCategories={handleOpenManageCategories}
          onEditItem={handleEditItem}
          onDeleteCustomItem={handleDeleteCustomItem}
          isCompact={isCompact}
          isLandscapeCompact={isLandscapeCompact}
          mobileOpen={mobileDrawer === 'miniatures'}
          onMobileClose={handleCloseMobileDrawer}
        />
      )}

      <ScenePresetsBar
        cameraPreset={cameraPreset}
        sandTheme={sandTheme}
        trayShape={trayShape}
        trayColor={trayColor}
        trayInnerColor={trayInnerColor}
        trayFloorColor={trayFloorColor}
        hasWater={hasWater}
        isWaterToolActive={mode === 'sculpt' && brush.tool === 'water'}
        isRecording={isRecording}
        isMicEnabled={isRecordMicEnabled}
        isRecordingAudio={isRecordingAudio}
        recordingSeconds={recordingSeconds}
        isAdminMode={isAdminMode}
        liveRole={live.role}
        liveRoomCode={live.roomCode}
        liveViewerCount={live.viewerCount}
        isCompact={isCompact}
        isLandscapeCompact={isLandscapeCompact}
        onSelectCameraPreset={handleSelectCameraPreset}
        onSelectSandTheme={handleSelectSandTheme}
        onSelectTrayShape={handleSelectTrayShape}
        onSelectTrayColor={handleSelectTrayColor}
        onSelectTrayInnerColor={handleSelectTrayInnerColor}
        onSelectTrayFloorColor={handleSelectTrayFloorColor}
        onActivateWaterTool={handleActivateWaterTool}
        onDrainAllWater={handleDrainAllWater}
        onSaveScene={handleSaveScene}
        onLoadScene={handleLoadScene}
        onTakeSnapshot={handleTakeSnapshot}
        onToggleRecordVideo={toggleRecording}
        onToggleRecordMic={toggleRecordMic}
        onToggleAdminMode={handleToggleAdminMode}
        onOpenLiveModal={handleOpenLiveModal}
        mobileOpen={mobileDrawer === 'scene'}
        onMobileClose={handleCloseMobileDrawer}
      />

      {/* Compact Bottom Dock for Mobile Portrait & Landscape */}
      {isCompact && !selectedObject && mobileDrawer === 'none' && !showSetupModal && (
        <div className="pointer-events-none fixed bottom-2.5 left-0 right-0 z-20 flex items-center justify-center gap-2 px-3">
          {!isViewerMode && (
            <button
              type="button"
              onClick={() => setMobileDrawer('miniatures')}
              className="pointer-events-auto flex items-center gap-2 rounded-2xl border border-stone-300/90 bg-white/95 px-3.5 py-2 text-xs font-semibold text-stone-800 shadow-lg backdrop-blur-md active:scale-95"
            >
              <Package className="h-4 w-4 text-amber-700" />
              <span>{t.miniatures}</span>
              <span className="rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                {catalog.length}
              </span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setMobileDrawer('scene')}
            className="pointer-events-auto flex items-center gap-2 rounded-2xl border border-stone-300/90 bg-white/95 px-3.5 py-2 text-xs font-semibold text-stone-800 shadow-lg backdrop-blur-md active:scale-95"
          >
            {isRecording ? (
              <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-red-600" />
            ) : (
              <SlidersHorizontal className="h-4 w-4 text-amber-700" />
            )}
            <span>{t.scene}</span>
          </button>
        </div>
      )}

      <SandtrayScene
        heightmapRef={heightmapRef}
        waterMapRef={waterMapRef}
        terrainVersion={terrainVersion}
        waterVersion={waterVersion}
        hasWater={hasWater}
        sandTheme={sandTheme}
        trayShape={trayShape}
        trayColor={trayColor}
        trayInnerColor={trayInnerColor}
        trayFloorColor={trayFloorColor}
        cameraPreset={cameraPreset}
        cameraRequestNonce={cameraRequestNonce}
        mode={mode}
        brush={brush}
        catalog={catalog}
        objects={objects}
        selectedId={selectedId}
        isFineTuneOpen={isFineTuneOpen}
        isFreeRotateOpen={isFreeRotateOpen}
        dragPreview={isViewerMode ? remoteDragPreview : dragPreview}
        isViewerMode={isViewerMode}
        isCameraLocked={isCameraLocked}
        isCompact={isCompact}
        remoteCursor={remoteCursor}
        remoteCamera={remoteCamera}
        followHostCamera={followHostCamera}
        remotePatchQueueRef={remotePatchQueueRef}
        t={t}
        onTerrainChanged={handleTerrainChanged}
        onTerrainDirty={live.role === 'host' ? live.broadcastTerrainPatch : undefined}
        onSculptCursorChange={live.role === 'host' ? live.broadcastCursor : undefined}
        onHostCameraChange={live.role === 'host' ? live.broadcastCamera : undefined}
        onDisableFollowCamera={handleDisableFollowCamera}
        onSculptStart={pushHistory}
        onSculptActiveChange={handleSculptActiveChange}
        onWaterClick={handleWaterClick}
        onBrushChange={handleBrushChange}
        onSelectObject={handleSelectObject}
        onObjectDragStart={handleObjectDragStart}
        onObjectDragEnd={handleObjectDragEnd}
        onMoveObject={handleMoveObject}
        onBeginEdit={pushHistory}
        onUpdateObject={handleUpdateObject}
        onRotateStep={handleRotateStep}
        onSelectPosture={handleSelectPosture}
        onToggleFineTune={handleToggleFineTune}
        onToggleFreeRotate={handleToggleFreeRotate}
        onToggleFloat={handleToggleFloat}
        onDeleteObject={handleDeleteObject}
        onDropCatalogItem={placeObjectAt}
        sceneBridgeRef={sceneBridgeRef}
      />

      {!isViewerMode && (
        <ObjectControlsBar
          selected={selectedObject}
          catalog={catalog}
          isFineTuneOpen={isFineTuneOpen}
          isCompact={isCompact}
          isLandscapeCompact={isLandscapeCompact}
          onToggleFineTune={handleToggleFineTune}
          onToggleFloat={handleToggleFloat}
          onBeginEdit={pushHistory}
          onUpdate={handleUpdateObject}
          onDuplicate={handleDuplicateObject}
          onDelete={handleDeleteObject}
          onClose={handleClearSelection}
        />
      )}

      {liveModalMode && (
        <LiveSessionModal
          mode={liveModalMode}
          role={live.role}
          roomCode={live.roomCode}
          status={live.status}
          viewerCount={live.viewerCount}
          onStartHosting={handleStartLiveHosting}
          onStopHosting={handleLeaveOrStopLive}
          onJoinRoom={(code) => handleJoinLiveRoom(code)}
          onCopyCode={handleCopyLiveCode}
          onCopyLink={handleCopyLiveLink}
          onClose={() => setLiveModalMode(null)}
        />
      )}

      {pendingConfirmAction && (
        <ConfirmActionModal
          action={pendingConfirmAction}
          onConfirm={handleConfirmDestructiveAction}
          onSaveFirst={handleSaveScene}
          onCancel={() => setPendingConfirmAction(null)}
        />
      )}

      {snapshotPreview && (
        <div className="fixed inset-0 z-[65] flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-stone-900/60 backdrop-blur-[2px]"
            onClick={closeSnapshotPreview}
          />
          <div
            role="dialog"
            aria-modal="true"
            className="relative z-10 w-full max-w-md overflow-hidden rounded-3xl border border-stone-300/90 bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-stone-200 px-5 py-3.5">
              <h2 className="text-sm font-bold text-stone-800">{t.snapshotPreviewTitle}</h2>
              <button
                type="button"
                onClick={closeSnapshotPreview}
                aria-label={t.doneNote}
                className="flex h-7 w-7 items-center justify-center rounded-xl text-stone-400 hover:bg-stone-100 hover:text-stone-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="p-4">
              <div className="overflow-hidden rounded-2xl border border-stone-200 bg-stone-100">
                <img
                  src={snapshotPreview.url}
                  alt={snapshotPreview.filename}
                  className="max-h-[55vh] w-full object-contain"
                />
              </div>
              <p className="mt-3 text-center text-xs leading-relaxed text-stone-600">
                {t.snapshotLongPressHint}
              </p>
              <div className="mt-3 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={closeSnapshotPreview}
                  className="rounded-xl border border-stone-200 bg-stone-50 px-3.5 py-2 text-xs font-semibold text-stone-600 hover:bg-stone-100"
                >
                  {t.doneNote}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    triggerBlobDownload(snapshotPreview.blob, snapshotPreview.filename);
                    showToast(tRef.current.toastSnapshotDownloaded);
                  }}
                  className="rounded-xl bg-amber-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-amber-700"
                >
                  {t.downloadImage}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showLiveRecordPrompt && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-stone-900/45 backdrop-blur-[2px]"
            onClick={() => setShowLiveRecordPrompt(false)}
          />
          <div
            role="dialog"
            aria-modal="true"
            className="relative z-10 w-full max-w-sm overflow-hidden rounded-3xl border border-stone-300/90 bg-white shadow-2xl"
          >
            <div className="flex items-start justify-between border-b border-red-100 bg-gradient-to-r from-red-50/80 via-white to-amber-50/40 px-5 py-4">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-red-100 text-red-600 shadow-sm">
                  <Video className="h-5 w-5" />
                </div>
                <h2 className="text-sm font-bold tracking-tight text-stone-800">
                  {t.liveRecordPromptTitle}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowLiveRecordPrompt(false)}
                aria-label={t.liveRecordDecline}
                className="flex h-7 w-7 items-center justify-center rounded-xl text-stone-400 transition-colors hover:bg-stone-100 hover:text-stone-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="px-5 py-4">
              <p className="text-xs leading-relaxed text-stone-600">
                {t.liveRecordPromptMessage}
              </p>

              <div className="mt-4 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowLiveRecordPrompt(false)}
                  className="rounded-xl border border-stone-200 bg-stone-50 px-3.5 py-2 text-xs font-semibold text-stone-600 transition-colors hover:bg-stone-100 active:scale-95"
                >
                  {t.liveRecordDecline}
                </button>
                <button
                  type="button"
                  onClick={handleConfirmLiveRecord}
                  className="flex items-center gap-1.5 rounded-xl bg-red-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-red-700 active:scale-95"
                >
                  <Video className="h-3.5 w-3.5" />
                  <span>{t.liveRecordConfirm}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showSetupModal && !isViewerMode && (
        <SetupModal
          trayShape={trayShape}
          trayColor={trayColor}
          trayInnerColor={trayInnerColor}
          trayFloorColor={trayFloorColor}
          sandTheme={sandTheme}
          onSelectTrayShape={handleSelectTrayShape}
          onSelectTrayColor={handleSelectTrayColor}
          onSelectTrayInnerColor={handleSelectTrayInnerColor}
          onSelectTrayFloorColor={handleSelectTrayFloorColor}
          onSelectSandTheme={handleSelectSandTheme}
          onStart={() => setShowSetupModal(false)}
        />
      )}

      {showAdminAuthModal && (
        <AdminAuthModal
          onAuthenticated={handleAdminAuthenticated}
          onClose={() => setShowAdminAuthModal(false)}
        />
      )}

      {showImportModal && adminPassword && (
        <ImportGlbModal
          adminPassword={adminPassword}
          allCategories={allCategories}
          categoryRenames={catalogOverrides.categoryRenames}
          onImported={handleGlbImported}
          onClose={() => setShowImportModal(false)}
        />
      )}

      {editingCatalogItem && adminPassword && (
        <EditCatalogItemModal
          item={editingCatalogItem}
          allCategories={allCategories}
          categoryRenames={catalogOverrides.categoryRenames}
          adminPassword={adminPassword}
          onSaved={handleCatalogItemSaved}
          onClose={() => setEditingCatalogItem(null)}
        />
      )}

      {showManageCategoriesModal && adminPassword && (
        <ManageCategoriesModal
          catalog={catalog}
          allCategories={allCategories}
          overrides={catalogOverrides}
          adminPassword={adminPassword}
          onOverridesUpdated={handleCategoriesUpdated}
          onClose={() => setShowManageCategoriesModal(false)}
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
