import { Copy, RotateCcw, RotateCw, SlidersHorizontal, Trash2, X } from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';
import type { CatalogItem, PlacedObject } from '../../types/sandtray';

interface ObjectControlsBarProps {
  selected: PlacedObject | null;
  catalog: CatalogItem[];
  isFineTuneOpen: boolean;
  isCompact: boolean;
  isLandscapeCompact: boolean;
  onToggleFineTune: () => void;
  onBeginEdit: () => void;
  onUpdate: (id: string, patch: Partial<PlacedObject>) => void;
  onDuplicate: (id: string) => void;
  onDelete: (id: string) => void;
  onClose: () => void;
}

function toDeg(rad = 0): number {
  return Math.round(((rad * 180) / Math.PI + 360) % 360);
}

function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

export function ObjectControlsBar({
  selected,
  catalog,
  isFineTuneOpen,
  isCompact,
  isLandscapeCompact,
  onToggleFineTune,
  onBeginEdit,
  onUpdate,
  onDuplicate,
  onDelete,
  onClose,
}: ObjectControlsBarProps) {
  const { t } = useLanguage();

  if (!selected) return null;

  const meta = catalog.find((c) => c.id === selected.catalogId);
  const displayName = meta?.name ?? selected.catalogId;
  const rotXDeg = toDeg(selected.rotationX ?? 0);
  const rotYDeg = toDeg(selected.rotationY);
  const rotZDeg = toDeg(selected.rotationZ ?? 0);
  const hasAnyRotation = rotXDeg !== 0 || rotYDeg !== 0 || rotZDeg !== 0;

  const handleResetRotation = () => {
    onBeginEdit();
    onUpdate(selected.id, { rotationX: 0, rotationY: 0, rotationZ: 0 });
  };

  // ==================== COMPACT HINT BAR WHEN FINE-TUNE SLIDERS ARE COLLAPSED ====================
  if (!isFineTuneOpen) {
    return (
      <div className="pointer-events-none fixed bottom-4 left-1/2 z-20 max-w-[96vw] -translate-x-1/2 px-3">
        <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-x-2 gap-y-1 rounded-2xl border border-stone-200/90 bg-white/95 px-3.5 py-2 text-xs text-stone-600 shadow-lg ring-1 ring-black/5 backdrop-blur-md">
          <span className="font-semibold text-stone-800">
            {displayName}
          </span>

          {!isCompact && (
            <>
              <span className="text-stone-300">·</span>
              <span className="flex items-center gap-1">
                <kbd className="rounded border border-stone-200 bg-stone-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-stone-700">
                  R
                </kbd>
                <span>{t.shortcutRotate}</span>
              </span>
              <span className="text-stone-300">·</span>
              <span className="flex items-center gap-1">
                <kbd className="rounded border border-stone-200 bg-stone-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-stone-700">
                  T
                </kbd>
                <span>{t.shortcutPosture}</span>
              </span>
              <span className="text-stone-300">·</span>
              <span className="flex items-center gap-1">
                <kbd className="rounded border border-stone-200 bg-stone-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-stone-700">
                  Drag
                </kbd>
                <span>{t.shortcutMove}</span>
              </span>
              <span className="text-stone-300">·</span>
              <span className="flex items-center gap-1">
                <kbd className="rounded border border-stone-200 bg-stone-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-stone-700">
                  Del
                </kbd>
                <span>{t.shortcutRemove}</span>
              </span>
              <span className="text-stone-300">·</span>
              <span className="flex items-center gap-1">
                <kbd className="rounded border border-stone-200 bg-stone-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-stone-700">
                  Esc
                </kbd>
                <span>{t.shortcutDeselect}</span>
              </span>
            </>
          )}

          <div className="flex items-center gap-1 border-l border-stone-200 pl-2">
            <button
              type="button"
              onClick={onToggleFineTune}
              title={t.fineTune}
              className="flex items-center gap-1 rounded-lg border border-stone-200 bg-stone-50 px-2 py-1 text-[11px] font-medium text-stone-700 transition-colors hover:bg-stone-100"
            >
              <SlidersHorizontal className="h-3 w-3" />
              <span>{t.scale} / 360°</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              title={t.deselect}
              className="flex h-6 w-6 items-center justify-center rounded-lg text-stone-400 transition-colors hover:bg-stone-100 hover:text-stone-700"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ==================== PHONE PORTRAIT: COMPACT 3-ROW CARD ====================
  if (isCompact && !isLandscapeCompact) {
    return (
      <div className="pointer-events-none fixed bottom-3 left-2 right-2 z-20">
        <div className="pointer-events-auto flex flex-col gap-2 rounded-2xl border border-stone-300/90 bg-white/95 p-3 shadow-xl ring-1 ring-black/5 backdrop-blur-md">
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: meta?.color ?? '#b45309' }}
              />
              <span className="truncate text-xs font-semibold text-stone-800">
                {meta?.name ?? selected.catalogId}
              </span>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              {hasAnyRotation && (
                <button
                  type="button"
                  onClick={handleResetRotation}
                  title={t.resetRotation}
                  className="flex h-7 w-7 items-center justify-center rounded-lg border border-stone-200 bg-stone-50 text-stone-600"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={() => onDuplicate(selected.id)}
                title={t.duplicate}
                className="flex items-center gap-1 rounded-lg border border-stone-200 bg-stone-50 px-2 py-1 text-[11px] font-medium text-stone-700"
              >
                <Copy className="h-3.5 w-3.5" />
                <span>{t.copy}</span>
              </button>
              <button
                type="button"
                onClick={() => onDelete(selected.id)}
                title={t.delete}
                className="flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2 py-1 text-[11px] font-medium text-red-700"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>{t.delete}</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                title={t.deselect}
                className="flex h-7 w-7 items-center justify-center rounded-lg text-stone-400 hover:bg-stone-100 hover:text-stone-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* 360° Rotation X / Y / Z */}
          <div className="grid grid-cols-3 gap-2 border-t border-stone-200/70 pt-2">
            <label className="flex flex-col gap-0.5 text-[10px] text-stone-600">
              <span className="flex justify-between font-medium">
                <span>{t.rotX}</span>
                <span className="font-mono text-stone-500">{rotXDeg}°</span>
              </span>
              <input
                type="range"
                min={0}
                max={360}
                step={1}
                value={rotXDeg}
                onPointerDown={onBeginEdit}
                onChange={(e) =>
                  onUpdate(selected.id, { rotationX: toRad(parseFloat(e.target.value)) })
                }
                className="w-full cursor-pointer"
              />
            </label>
            <label className="flex flex-col gap-0.5 text-[10px] text-stone-600">
              <span className="flex justify-between font-medium">
                <span>{t.rotY}</span>
                <span className="font-mono text-stone-500">{rotYDeg}°</span>
              </span>
              <input
                type="range"
                min={0}
                max={360}
                step={1}
                value={rotYDeg}
                onPointerDown={onBeginEdit}
                onChange={(e) =>
                  onUpdate(selected.id, { rotationY: toRad(parseFloat(e.target.value)) })
                }
                className="w-full cursor-pointer"
              />
            </label>
            <label className="flex flex-col gap-0.5 text-[10px] text-stone-600">
              <span className="flex justify-between font-medium">
                <span>{t.rotZ}</span>
                <span className="font-mono text-stone-500">{rotZDeg}°</span>
              </span>
              <input
                type="range"
                min={0}
                max={360}
                step={1}
                value={rotZDeg}
                onPointerDown={onBeginEdit}
                onChange={(e) =>
                  onUpdate(selected.id, { rotationZ: toRad(parseFloat(e.target.value)) })
                }
                className="w-full cursor-pointer"
              />
            </label>
          </div>

          {/* Scale & Height */}
          <div className="grid grid-cols-2 gap-2.5 border-t border-stone-200/60 pt-1.5">
            <label className="flex flex-col gap-0.5 text-[10px] text-stone-600">
              <span className="flex justify-between font-medium">
                <span>{t.scale}</span>
                <span className="font-mono text-stone-500">{selected.scale.toFixed(1)}x</span>
              </span>
              <input
                type="range"
                min={0.4}
                max={2.4}
                step={0.05}
                value={selected.scale}
                onPointerDown={onBeginEdit}
                onChange={(e) =>
                  onUpdate(selected.id, { scale: parseFloat(e.target.value) })
                }
                className="w-full cursor-pointer"
              />
            </label>
            <label className="flex flex-col gap-0.5 text-[10px] text-stone-600">
              <span className="flex justify-between font-medium">
                <span>{t.height}</span>
                <span className="font-mono text-stone-500">
                  {selected.heightOffset >= 0 ? '+' : ''}
                  {selected.heightOffset.toFixed(1)}
                </span>
              </span>
              <input
                type="range"
                min={-0.8}
                max={4.0}
                step={0.05}
                value={selected.heightOffset}
                onPointerDown={onBeginEdit}
                onChange={(e) =>
                  onUpdate(selected.id, { heightOffset: parseFloat(e.target.value) })
                }
                className="w-full cursor-pointer"
              />
            </label>
          </div>
        </div>
      </div>
    );
  }

  // ==================== PHONE LANDSCAPE: ULTRA-COMPACT SINGLE ROW ====================
  if (isLandscapeCompact) {
    return (
      <div className="pointer-events-none fixed bottom-2 left-2 right-2 z-20 flex justify-center">
        <div className="pointer-events-auto flex max-w-full items-center gap-2 overflow-x-auto no-scrollbar rounded-2xl border border-stone-300/90 bg-white/95 px-3 py-1.5 shadow-xl ring-1 ring-black/5 backdrop-blur-md">
          <div className="flex shrink-0 items-center gap-1.5 border-r border-stone-200 pr-2">
            <span
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: meta?.color ?? '#b45309' }}
            />
            <span className="max-w-[80px] truncate text-[11px] font-semibold text-stone-800">
              {meta?.name ?? selected.catalogId}
            </span>
          </div>

          <label className="flex shrink-0 items-center gap-1 text-[11px] text-stone-600">
            <span className="font-medium text-rose-600">X</span>
            <input
              type="range"
              min={0}
              max={360}
              step={1}
              value={rotXDeg}
              onPointerDown={onBeginEdit}
              onChange={(e) =>
                onUpdate(selected.id, { rotationX: toRad(parseFloat(e.target.value)) })
              }
              className="w-12 cursor-pointer"
            />
          </label>

          <label className="flex shrink-0 items-center gap-1 text-[11px] text-stone-600">
            <span className="font-medium text-emerald-600">Y</span>
            <input
              type="range"
              min={0}
              max={360}
              step={1}
              value={rotYDeg}
              onPointerDown={onBeginEdit}
              onChange={(e) =>
                onUpdate(selected.id, { rotationY: toRad(parseFloat(e.target.value)) })
              }
              className="w-12 cursor-pointer"
            />
          </label>

          <label className="flex shrink-0 items-center gap-1 text-[11px] text-stone-600">
            <span className="font-medium text-sky-600">Z</span>
            <input
              type="range"
              min={0}
              max={360}
              step={1}
              value={rotZDeg}
              onPointerDown={onBeginEdit}
              onChange={(e) =>
                onUpdate(selected.id, { rotationZ: toRad(parseFloat(e.target.value)) })
              }
              className="w-12 cursor-pointer"
            />
          </label>

          <label className="flex shrink-0 items-center gap-1 text-[11px] text-stone-600">
            <span className="font-medium">S</span>
            <input
              type="range"
              min={0.4}
              max={2.4}
              step={0.05}
              value={selected.scale}
              onPointerDown={onBeginEdit}
              onChange={(e) =>
                onUpdate(selected.id, { scale: parseFloat(e.target.value) })
              }
              className="w-12 cursor-pointer"
            />
          </label>

          <label className="flex shrink-0 items-center gap-1 text-[11px] text-stone-600">
            <span className="font-medium">H</span>
            <input
              type="range"
              min={-0.8}
              max={4.0}
              step={0.05}
              value={selected.heightOffset}
              onPointerDown={onBeginEdit}
              onChange={(e) =>
                onUpdate(selected.id, { heightOffset: parseFloat(e.target.value) })
              }
              className="w-12 cursor-pointer"
            />
          </label>

          <div className="flex shrink-0 items-center gap-1 border-l border-stone-200 pl-2">
            {hasAnyRotation && (
              <button
                type="button"
                onClick={handleResetRotation}
                title={t.resetRotation}
                className="flex h-7 w-7 items-center justify-center rounded-lg border border-stone-200 bg-stone-50 text-stone-600"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={() => onDuplicate(selected.id)}
              title={t.duplicate}
              className="flex h-7 w-7 items-center justify-center rounded-lg border border-stone-200 bg-stone-50 text-stone-700"
            >
              <Copy className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onDelete(selected.id)}
              title={t.delete}
              className="flex h-7 w-7 items-center justify-center rounded-lg border border-red-200 bg-red-50 text-red-700"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={onClose}
              title={t.deselect}
              className="flex h-7 w-7 items-center justify-center rounded-lg text-stone-400 hover:bg-stone-100"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ==================== DESKTOP BAR ====================
  return (
    <div className="pointer-events-none fixed bottom-4 left-1/2 z-20 -translate-x-1/2 px-4 max-w-[96vw]">
      <div className="pointer-events-auto flex flex-col gap-2 rounded-2xl border border-stone-300/90 bg-white/95 px-4 py-2.5 shadow-xl ring-1 ring-black/5 backdrop-blur-md transition-all">
        {/* Top Row: Name + Scale + Height + Actions */}
        <div className="flex flex-wrap items-center justify-center gap-3">
          <div className="flex items-center gap-2 border-r border-stone-200 pr-3">
            <span
              className="h-2.5 w-2.5 rounded-full"
              style={{ backgroundColor: meta?.color ?? '#b45309' }}
            />
            <span className="text-xs font-semibold text-stone-800">
              {meta?.name ?? selected.catalogId}
            </span>
          </div>

          <label className="flex items-center gap-1.5 text-xs text-stone-700">
            <span className="font-medium">{t.scale}</span>
            <input
              type="range"
              min={0.4}
              max={2.4}
              step={0.05}
              value={selected.scale}
              onPointerDown={onBeginEdit}
              onChange={(e) =>
                onUpdate(selected.id, { scale: parseFloat(e.target.value) })
              }
              className="w-20 cursor-pointer"
            />
            <span className="w-9 text-right font-mono text-[11px] text-stone-600">
              {selected.scale.toFixed(2)}x
            </span>
          </label>

          <label className="flex items-center gap-1.5 text-xs text-stone-700">
            <span className="font-medium">{t.height}</span>
            <input
              type="range"
              min={-0.8}
              max={4.0}
              step={0.05}
              value={selected.heightOffset}
              onPointerDown={onBeginEdit}
              onChange={(e) =>
                onUpdate(selected.id, { heightOffset: parseFloat(e.target.value) })
              }
              className="w-20 cursor-pointer"
            />
            <span className="w-10 text-right font-mono text-[11px] text-stone-600">
              {selected.heightOffset >= 0 ? '+' : ''}
              {selected.heightOffset.toFixed(2)}
            </span>
          </label>

          <div className="flex items-center gap-1.5 border-l border-stone-200 pl-3">
            <button
              type="button"
              onClick={() => onDuplicate(selected.id)}
              title={t.duplicate}
              className="flex items-center gap-1 rounded-lg border border-stone-200 bg-stone-50 px-2.5 py-1.5 text-xs font-medium text-stone-700 transition-colors hover:bg-stone-100"
            >
              <Copy className="h-3.5 w-3.5" />
              {t.duplicate}
            </button>
            <button
              type="button"
              onClick={() => onDelete(selected.id)}
              title={t.delete}
              className="flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs font-medium text-red-700 transition-colors hover:bg-red-100"
            >
              <Trash2 className="h-3.5 w-3.5" />
              {t.delete}
            </button>
            <button
              type="button"
              onClick={onClose}
              title={t.deselect}
              className="ml-0.5 flex h-7 w-7 items-center justify-center rounded-lg text-stone-400 transition-colors hover:bg-stone-100 hover:text-stone-700"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Second Row: 360° Rotation X / Y / Z */}
        <div className="flex flex-wrap items-center justify-center gap-3 border-t border-stone-200/70 pt-2">
          <div className="flex items-center gap-1 text-xs font-medium text-stone-500">
            <RotateCw className="h-3.5 w-3.5 text-stone-400" />
            <span>{t.rotate}</span>
          </div>

          <label className="flex items-center gap-1.5 text-xs text-stone-600">
            <span className="font-semibold text-rose-600">X</span>
            <input
              type="range"
              min={0}
              max={360}
              step={1}
              value={rotXDeg}
              onPointerDown={onBeginEdit}
              onChange={(e) =>
                onUpdate(selected.id, { rotationX: toRad(parseFloat(e.target.value)) })
              }
              className="w-20 cursor-pointer"
            />
            <span className="w-8 text-right font-mono text-[11px] text-stone-500">
              {rotXDeg}°
            </span>
          </label>

          <label className="flex items-center gap-1.5 text-xs text-stone-600">
            <span className="font-semibold text-emerald-600">Y</span>
            <input
              type="range"
              min={0}
              max={360}
              step={1}
              value={rotYDeg}
              onPointerDown={onBeginEdit}
              onChange={(e) =>
                onUpdate(selected.id, { rotationY: toRad(parseFloat(e.target.value)) })
              }
              className="w-20 cursor-pointer"
            />
            <span className="w-8 text-right font-mono text-[11px] text-stone-500">
              {rotYDeg}°
            </span>
          </label>

          <label className="flex items-center gap-1.5 text-xs text-stone-600">
            <span className="font-semibold text-sky-600">Z</span>
            <input
              type="range"
              min={0}
              max={360}
              step={1}
              value={rotZDeg}
              onPointerDown={onBeginEdit}
              onChange={(e) =>
                onUpdate(selected.id, { rotationZ: toRad(parseFloat(e.target.value)) })
              }
              className="w-20 cursor-pointer"
            />
            <span className="w-8 text-right font-mono text-[11px] text-stone-500">
              {rotZDeg}°
            </span>
          </label>

          {hasAnyRotation && (
            <button
              type="button"
              onClick={handleResetRotation}
              title={t.resetRotation}
              className="flex items-center gap-1 rounded-lg border border-stone-200 bg-stone-50 px-2 py-1 text-[11px] font-medium text-stone-600 transition-colors hover:bg-stone-100 hover:text-stone-900"
            >
              <RotateCcw className="h-3 w-3" />
              <span>0°</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
