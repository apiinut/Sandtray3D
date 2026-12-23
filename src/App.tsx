import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { DEFAULT_BRUSH, PLACEMENT_MARGIN } from './constants/sandtray';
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
import { SandtrayScene, type SceneBridge } from './components/canvas/SandtrayScene';
import { TopBar } from './components/ui/TopBar';
import { ObjectSidebar } from './components/ui/ObjectSidebar';
import { ObjectControlsBar } from './components/ui/ObjectControlsBar';
import { ScenePresetsBar } from './components/ui/ScenePresetsBar';
import { SetupModal } from './components/ui/SetupModal';

let nextIdCounter = 1;
function createObjectId(): string {
  return `obj_${Date.now()}_${nextIdCounter++}`;
}

export default function App() {
  const heightmapRef = useRef<Float32Array>(createInitialHeightmap());
  const sceneBridgeRef = useRef<SceneBridge | null>(null);

  const [terrainVersion, setTerrainVersion] = useState(0);
  const [catalog, setCatalog] = useState<CatalogItem[]>(DEFAULT_CATALOG);
  const [mode, setMode] = useState<InteractionMode>('sculpt');
  const [brush, setBrush] = useState<BrushSettings>(DEFAULT_BRUSH);
  const [sandTheme, setSandTheme] = useState<SandThemeId>('natural');
  const [trayShape, setTrayShape] = useState<TrayShapeId>('rectangle');
  const [trayColor, setTrayColor] = useState<string>(DEFAULT_TRAY_COLOR);
  const [showSetupModal, setShowSetupModal] = useState<boolean>(true);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('perspective');
  const [cameraRequestNonce, setCameraRequestNonce] = useState(0);
  const [objects, setObjects] = useState<PlacedObject[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 2600);
    return () => window.clearTimeout(timer);
  }, [toast]);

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
    setTerrainVersion((v) => v + 1);
  }, []);

  const handleBrushChange = useCallback((patch: Partial<BrushSettings>) => {
    setBrush((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleResetSand = useCallback(() => {
    resetHeightmap(heightmapRef.current);
    setTerrainVersion((v) => v + 1);
    showToast('Sand reset to flat');
  }, [showToast]);

  const handleSelectTrayShape = useCallback((nextShape: TrayShapeId) => {
    setTrayShape(nextShape);
    setObjects((prev) =>
      prev.map((obj) => {
        const clamped = clampToTray(obj.x, obj.z, PLACEMENT_MARGIN, nextShape);
        return clamped.x === obj.x && clamped.z === obj.z
          ? obj
          : { ...obj, x: clamped.x, z: clamped.z };
      })
    );
  }, []);

  const placeObjectAt = useCallback(
    (catalogId: string, x: number, z: number) => {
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
    [catalog, trayShape]
  );

  // Clicking a sidebar item places it at the center of the tray (with gentle spiral offset if center is busy)
  const handleQuickPlace = useCallback(
    (catalogId: string) => {
      if (objects.length === 0) {
        placeObjectAt(catalogId, 0, 0);
        return;
      }
      const angle = (objects.length * 2.39996) % (Math.PI * 2);
      const radius = Math.min(2.4, 0.65 + (objects.length % 5) * 0.38);
      placeObjectAt(catalogId, Math.cos(angle) * radius, Math.sin(angle) * radius);
    },
    [objects.length, placeObjectAt]
  );

  const handleMoveObject = useCallback((id: string, x: number, z: number) => {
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
      setObjects((prev) => {
        const target = prev.find((o) => o.id === id);
        if (!target) return prev;
        const clamped = clampToTray(target.x + 0.75, target.z + 0.55, PLACEMENT_MARGIN, trayShape);
        const copy: PlacedObject = {
          ...target,
          id: createObjectId(),
          x: clamped.x,
          z: clamped.z,
        };
        setSelectedId(copy.id);
        return [...prev, copy];
      });
    },
    [trayShape]
  );

  const handleDeleteObject = useCallback((id: string) => {
    setObjects((prev) => prev.filter((o) => o.id !== id));
    setSelectedId((curr) => (curr === id ? null : curr));
  }, []);

  const handleSelectCameraPreset = useCallback((preset: CameraPreset) => {
    setCameraPreset(preset);
    setCameraRequestNonce((n) => n + 1);
  }, []);

  const handleSaveScene = useCallback(() => {
    const payload: SavedSandtrayScene = {
      version: 2,
      savedAt: new Date().toISOString(),
      sandTheme,
      trayShape,
      trayColor,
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
          const expectedLen = GRID_SIZE * GRID_SIZE;

          if (!Array.isArray(parsed.heightmap) || parsed.heightmap.length !== expectedLen) {
            showToast('Invalid scene file: heightmap mismatch');
            return;
          }

          heightmapRef.current.set(parsed.heightmap);
          setTerrainVersion((v) => v + 1);

          if (parsed.sandTheme && parsed.sandTheme in SAND_THEMES) {
            setSandTheme(parsed.sandTheme);
          }

          if (parsed.trayShape && TRAY_SHAPE_LIST.some((s) => s.id === parsed.trayShape)) {
            setTrayShape(parsed.trayShape);
          }

          if (typeof parsed.trayColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(parsed.trayColor)) {
            setTrayColor(parsed.trayColor);
          }

          if (Array.isArray(parsed.objects)) {
            const sanitized: PlacedObject[] = parsed.objects
              .filter((o) => o && typeof o.x === 'number' && typeof o.z === 'number')
              .map((o) => ({
                id: typeof o.id === 'string' ? o.id : createObjectId(),
                catalogId:
                  typeof o.catalogId === 'string'
                    ? o.catalogId
                    : String((o as unknown as { type?: string }).type ?? 'rock'),
                x: o.x,
                z: o.z,
                rotationY: typeof o.rotationY === 'number' ? o.rotationY : 0,
                scale: typeof o.scale === 'number' ? o.scale : 1,
                heightOffset: typeof o.heightOffset === 'number' ? o.heightOffset : 0,
              }));
            setObjects(sanitized);
          } else {
            setObjects([]);
          }

          setSelectedId(null);
          showToast('Scene loaded');
        } catch {
          showToast('Could not parse JSON scene file');
        }
      };
      reader.readAsText(file);
    },
    [showToast]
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

  // Keyboard Delete / Backspace / Escape shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!selectedId) return;
      if (
        document.activeElement?.tagName === 'INPUT' ||
        document.activeElement?.tagName === 'TEXTAREA'
      ) {
        return;
      }
      if (e.key === 'Delete' || e.key === 'Backspace') {
        handleDeleteObject(selectedId);
      } else if (e.key === 'Escape') {
        setSelectedId(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedId, handleDeleteObject]);

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[#eae3d8]">
      <TopBar
        mode={mode}
        brush={brush}
        onModeChange={setMode}
        onBrushChange={handleBrushChange}
        onResetSand={handleResetSand}
      />

      <ObjectSidebar catalog={catalog} onQuickPlace={handleQuickPlace} />

      <ScenePresetsBar
        cameraPreset={cameraPreset}
        sandTheme={sandTheme}
        trayShape={trayShape}
        trayColor={trayColor}
        onSelectCameraPreset={handleSelectCameraPreset}
        onSelectSandTheme={setSandTheme}
        onSelectTrayShape={handleSelectTrayShape}
        onSelectTrayColor={setTrayColor}
        onSaveScene={handleSaveScene}
        onLoadScene={handleLoadScene}
        onTakeSnapshot={handleTakeSnapshot}
      />

      <SandtrayScene
        heightmapRef={heightmapRef}
        terrainVersion={terrainVersion}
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
        onSelectObject={setSelectedId}
        onMoveObject={handleMoveObject}
        onDropCatalogItem={placeObjectAt}
        sceneBridgeRef={sceneBridgeRef}
      />

      <ObjectControlsBar
        selected={selectedObject}
        catalog={catalog}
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
          onSelectTrayColor={setTrayColor}
          onSelectSandTheme={setSandTheme}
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
