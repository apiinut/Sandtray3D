import { useRef, useState } from 'react';
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  FolderOpen,
  Paintbrush,
  Palette,
  Save,
  Shapes,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import {
  CAMERA_PRESET_LIST,
  SAND_THEME_LIST,
  TRAY_COLOR_PRESETS,
  TRAY_SHAPE_LIST,
} from '../../data/catalog';
import type { CameraPreset, SandThemeId, TrayShapeId } from '../../types/sandtray';
import { TrayShapeIcon } from './TrayShapeIcon';

interface ScenePresetsBarProps {
  cameraPreset: CameraPreset;
  sandTheme: SandThemeId;
  trayShape: TrayShapeId;
  trayColor: string;
  onSelectCameraPreset: (preset: CameraPreset) => void;
  onSelectSandTheme: (theme: SandThemeId) => void;
  onSelectTrayShape: (shape: TrayShapeId) => void;
  onSelectTrayColor: (color: string) => void;
  onSaveScene: () => void;
  onLoadScene: (file: File) => void;
  onTakeSnapshot: () => void;
  mobileOpen: boolean;
  onMobileClose: () => void;
}

export function ScenePresetsBar({
  cameraPreset,
  sandTheme,
  trayShape,
  trayColor,
  onSelectCameraPreset,
  onSelectSandTheme,
  onSelectTrayShape,
  onSelectTrayColor,
  onSaveScene,
  onLoadScene,
  onTakeSnapshot,
  mobileOpen,
  onMobileClose,
}: ScenePresetsBarProps) {
  const [collapsed, setCollapsed] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onLoadScene(file);
      onMobileClose();
    }
    e.target.value = '';
  };

  const renderSections = (isMobile: boolean) => (
    <div className="flex flex-col gap-3.5 overflow-y-auto p-3.5 md:p-3">
      {/* Camera Presets */}
      <section>
        <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-stone-500">
          <Eye className="h-3.5 w-3.5 text-amber-700" />
          <span>Camera View</span>
        </div>
        <div className={isMobile ? 'grid grid-cols-3 gap-1.5' : 'flex flex-col gap-1'}>
          {CAMERA_PRESET_LIST.map((preset) => {
            const active = cameraPreset === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => onSelectCameraPreset(preset.id)}
                className={`rounded-xl px-2.5 py-2 md:py-1.5 text-xs font-medium transition-all ${
                  isMobile ? 'text-center' : 'text-left'
                } ${
                  active
                    ? 'bg-amber-600 text-white shadow-sm'
                    : 'bg-stone-100/90 text-stone-700 hover:bg-stone-200/80'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* Tray Color (above Sand Theme) */}
      <section className="border-t border-stone-200/70 pt-3">
        <div className="mb-1.5 flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-stone-500">
          <span className="flex items-center gap-1.5">
            <Paintbrush className="h-3.5 w-3.5 text-amber-700" />
            <span>Tray Color</span>
          </span>
          <label
            title="Pick custom tray rim color"
            className="flex cursor-pointer items-center gap-1 rounded-md border border-stone-200 bg-stone-50 px-1.5 py-0.5 text-[10px] font-medium normal-case text-stone-600 hover:bg-stone-100"
          >
            <span
              className="h-2.5 w-2.5 rounded-full border border-stone-300"
              style={{ backgroundColor: trayColor }}
            />
            <span>Custom</span>
            <input
              type="color"
              value={trayColor}
              onChange={(e) => onSelectTrayColor(e.target.value)}
              className="sr-only"
            />
          </label>
        </div>
        <div className={isMobile ? 'grid grid-cols-8 gap-1.5' : 'grid grid-cols-4 gap-1.5'}>
          {TRAY_COLOR_PRESETS.map((preset) => {
            const active = trayColor.toLowerCase() === preset.color.toLowerCase();
            return (
              <button
                key={preset.id}
                type="button"
                title={preset.label}
                onClick={() => onSelectTrayColor(preset.color)}
                className={`group flex h-8 md:h-7 items-center justify-center rounded-lg border transition-all ${
                  active
                    ? 'border-amber-600 bg-amber-50 ring-2 ring-amber-500/40'
                    : 'border-stone-200/90 bg-stone-50 hover:border-stone-400'
                }`}
              >
                <span
                  className="h-4 w-4 rounded-full border border-black/15 shadow-inner transition-transform group-hover:scale-110"
                  style={{ backgroundColor: preset.color }}
                />
              </button>
            );
          })}
        </div>
      </section>

      {/* Sand Themes */}
      <section className="border-t border-stone-200/70 pt-3">
        <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-stone-500">
          <Palette className="h-3.5 w-3.5 text-amber-700" />
          <span>Sand Theme</span>
        </div>
        <div className={isMobile ? 'grid grid-cols-2 gap-1.5' : 'grid grid-cols-1 gap-1'}>
          {SAND_THEME_LIST.map((theme) => {
            const active = sandTheme === theme.id;
            return (
              <button
                key={theme.id}
                type="button"
                onClick={() => onSelectSandTheme(theme.id)}
                className={`flex items-center gap-2 rounded-xl border px-2.5 py-2 md:py-1.5 text-left text-xs font-medium transition-all ${
                  active
                    ? 'border-amber-500 bg-amber-50/90 text-amber-900 shadow-sm'
                    : 'border-transparent bg-stone-100/80 text-stone-700 hover:bg-stone-200/70'
                }`}
              >
                <span
                  className="h-4 w-4 shrink-0 rounded-full border border-stone-300 shadow-inner"
                  style={{ backgroundColor: theme.swatch }}
                />
                <span className="truncate">{theme.label}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Tray Shape (below Sand Theme) */}
      <section className="border-t border-stone-200/70 pt-3">
        <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-stone-500">
          <Shapes className="h-3.5 w-3.5 text-amber-700" />
          <span>Tray Shape</span>
        </div>
        <div className={isMobile ? 'grid grid-cols-3 gap-1.5' : 'grid grid-cols-1 gap-1'}>
          {TRAY_SHAPE_LIST.map((shape) => {
            const active = trayShape === shape.id;
            return (
              <button
                key={shape.id}
                type="button"
                onClick={() => onSelectTrayShape(shape.id)}
                className={`flex items-center gap-1.5 md:gap-2 rounded-xl border px-2 md:px-2.5 py-2 md:py-1.5 text-left text-xs font-medium transition-all ${
                  active
                    ? 'border-amber-500 bg-amber-50/90 text-amber-900 shadow-sm'
                    : 'border-transparent bg-stone-100/80 text-stone-700 hover:bg-stone-200/70'
                }`}
              >
                <TrayShapeIcon
                  shape={shape.id}
                  className={`h-4 w-4 shrink-0 ${
                    active ? 'text-amber-700' : 'text-stone-500'
                  }`}
                />
                <span className="truncate">{shape.label}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Persistence & Snapshot */}
      <section className="border-t border-stone-200/70 pt-3">
        <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-stone-500">
          <Download className="h-3.5 w-3.5 text-amber-700" />
          <span>Export & Save</span>
        </div>
        <div className="flex flex-col gap-1.5">
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={onSaveScene}
              className="flex items-center justify-center gap-1.5 rounded-xl border border-stone-200 bg-stone-50 px-2 py-2 md:py-1.5 text-xs font-medium text-stone-700 transition-colors hover:bg-stone-100"
            >
              <Save className="h-3.5 w-3.5" />
              Save
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex items-center justify-center gap-1.5 rounded-xl border border-stone-200 bg-stone-50 px-2 py-2 md:py-1.5 text-xs font-medium text-stone-700 transition-colors hover:bg-stone-100"
            >
              <FolderOpen className="h-3.5 w-3.5" />
              Load
            </button>
          </div>
          <button
            type="button"
            onClick={() => {
              onTakeSnapshot();
              if (isMobile) onMobileClose();
            }}
            className="flex items-center justify-center gap-1.5 rounded-xl bg-stone-800 px-2.5 py-2 md:py-1.5 text-xs font-medium text-white shadow-sm transition-colors hover:bg-stone-900"
          >
            <Camera className="h-3.5 w-3.5" />
            Take Snapshot
          </button>
        </div>
      </section>

      {/* Credit */}
      <div className="border-t border-stone-200/70 pt-2.5 text-center text-[11px] font-medium tracking-wide text-stone-400">
        Muzzy@2026
      </div>
    </div>
  );

  return (
    <>
      <input
        ref={fileInputRef}
        type="file"
        accept="application/json,.json"
        onChange={handleFileChange}
        className="hidden"
      />

      {/* Desktop Right Collapsible Panel */}
      <aside className="pointer-events-none fixed top-[4.5rem] right-3 bottom-4 z-20 hidden md:flex items-start">
        <div
          className={`pointer-events-auto flex max-h-full flex-col rounded-2xl border border-stone-300/80 bg-white/95 shadow-md backdrop-blur-md transition-all duration-200 ${
            collapsed ? 'w-11' : 'w-52'
          }`}
        >
          {/* Header */}
          <div className="flex shrink-0 items-center justify-between border-b border-stone-200/70 px-2.5 py-2">
            <button
              type="button"
              onClick={() => setCollapsed((c) => !c)}
              title={collapsed ? 'Expand scene panel' : 'Collapse scene panel'}
              className="flex h-6 w-6 items-center justify-center rounded-lg text-stone-500 transition-colors hover:bg-stone-100 hover:text-stone-800"
            >
              {collapsed ? (
                <ChevronLeft className="h-4 w-4" />
              ) : (
                <ChevronRight className="h-4 w-4" />
              )}
            </button>
            {!collapsed && (
              <div className="flex items-center gap-1.5 pr-1">
                <SlidersHorizontal className="h-3.5 w-3.5 text-amber-700" />
                <span className="text-xs font-semibold uppercase tracking-wider text-stone-700">
                  Scene
                </span>
              </div>
            )}
          </div>

          {!collapsed && renderSections(false)}
        </div>
      </aside>

      {/* Mobile Bottom Sheet Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex flex-col justify-end md:hidden">
          <div
            className="absolute inset-0 bg-stone-900/30 backdrop-blur-[1px]"
            onClick={onMobileClose}
          />
          <div className="relative z-10 flex max-h-[75dvh] w-full flex-col rounded-t-3xl border-t border-stone-300 bg-white/98 shadow-2xl">
            <div className="flex shrink-0 items-center justify-between border-b border-stone-200/70 px-4 py-3">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="h-4 w-4 text-amber-700" />
                <span className="text-xs font-semibold uppercase tracking-wider text-stone-700">
                  Scene Settings
                </span>
              </div>
              <button
                type="button"
                onClick={onMobileClose}
                aria-label="Close scene settings"
                className="flex h-7 w-7 items-center justify-center rounded-lg text-stone-500 hover:bg-stone-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {renderSections(true)}
          </div>
        </div>
      )}
    </>
  );
}
