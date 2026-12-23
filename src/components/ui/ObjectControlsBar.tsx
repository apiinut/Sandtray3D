import { Copy, RotateCw, Trash2, X } from 'lucide-react';
import type { CatalogItem, PlacedObject } from '../../types/sandtray';

interface ObjectControlsBarProps {
  selected: PlacedObject | null;
  catalog: CatalogItem[];
  isCompact: boolean;
  isLandscapeCompact: boolean;
  onBeginEdit: () => void;
  onUpdate: (id: string, patch: Partial<PlacedObject>) => void;
  onDuplicate: (id: string) => void;
  onDelete: (id: string) => void;
  onClose: () => void;
}

export function ObjectControlsBar({
  selected,
  catalog,
  isCompact,
  isLandscapeCompact,
  onBeginEdit,
  onUpdate,
  onDuplicate,
  onDelete,
  onClose,
}: ObjectControlsBarProps) {
  if (!selected) return null;

  const meta = catalog.find((c) => c.id === selected.catalogId);
  const rotationDeg = Math.round(((selected.rotationY * 180) / Math.PI + 360) % 360);

  // ==================== PHONE PORTRAIT: COMPACT 2-ROW CARD ====================
  if (isCompact && !isLandscapeCompact) {
    return (
      <div className="pointer-events-none fixed bottom-3 left-2 right-2 z-20">
        <div className="pointer-events-auto flex flex-col gap-2.5 rounded-2xl border border-stone-300/90 bg-white/95 p-3 shadow-xl ring-1 ring-black/5 backdrop-blur-md">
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
              <button
                type="button"
                onClick={() => onDuplicate(selected.id)}
                title="Duplicate object"
                className="flex items-center gap-1 rounded-lg border border-stone-200 bg-stone-50 px-2 py-1 text-[11px] font-medium text-stone-700"
              >
                <Copy className="h-3.5 w-3.5" />
                <span>Copy</span>
              </button>
              <button
                type="button"
                onClick={() => onDelete(selected.id)}
                title="Delete object"
                className="flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2 py-1 text-[11px] font-medium text-red-700"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Delete</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                title="Deselect"
                className="flex h-7 w-7 items-center justify-center rounded-lg text-stone-400 hover:bg-stone-100 hover:text-stone-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5 border-t border-stone-200/70 pt-2">
            <label className="flex flex-col gap-1 text-[10px] text-stone-600">
              <span className="flex justify-between font-medium">
                <span>Rotate</span>
                <span className="font-mono text-stone-500">{rotationDeg}°</span>
              </span>
              <input
                type="range"
                min={0}
                max={360}
                step={1}
                value={rotationDeg}
                onPointerDown={onBeginEdit}
                onChange={(e) =>
                  onUpdate(selected.id, {
                    rotationY: (parseFloat(e.target.value) * Math.PI) / 180,
                  })
                }
                className="w-full cursor-pointer"
              />
            </label>
            <label className="flex flex-col gap-1 text-[10px] text-stone-600">
              <span className="flex justify-between font-medium">
                <span>Scale</span>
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
            <label className="flex flex-col gap-1 text-[10px] text-stone-600">
              <span className="flex justify-between font-medium">
                <span>Height</span>
                <span className="font-mono text-stone-500">
                  {selected.heightOffset >= 0 ? '+' : ''}
                  {selected.heightOffset.toFixed(1)}
                </span>
              </span>
              <input
                type="range"
                min={-0.6}
                max={1.0}
                step={0.02}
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
        <div className="pointer-events-auto flex max-w-full items-center gap-2.5 overflow-x-auto no-scrollbar rounded-2xl border border-stone-300/90 bg-white/95 px-3 py-1.5 shadow-xl ring-1 ring-black/5 backdrop-blur-md">
          <div className="flex shrink-0 items-center gap-1.5 border-r border-stone-200 pr-2">
            <span
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: meta?.color ?? '#b45309' }}
            />
            <span className="max-w-[90px] truncate text-[11px] font-semibold text-stone-800">
              {meta?.name ?? selected.catalogId}
            </span>
          </div>

          <label className="flex shrink-0 items-center gap-1 text-[11px] text-stone-600">
            <RotateCw className="h-3 w-3 text-stone-400" />
            <input
              type="range"
              min={0}
              max={360}
              step={1}
              value={rotationDeg}
              onPointerDown={onBeginEdit}
              onChange={(e) =>
                onUpdate(selected.id, {
                  rotationY: (parseFloat(e.target.value) * Math.PI) / 180,
                })
              }
              className="w-16 cursor-pointer"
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
              className="w-16 cursor-pointer"
            />
          </label>

          <label className="flex shrink-0 items-center gap-1 text-[11px] text-stone-600">
            <span className="font-medium">Y</span>
            <input
              type="range"
              min={-0.6}
              max={1.0}
              step={0.02}
              value={selected.heightOffset}
              onPointerDown={onBeginEdit}
              onChange={(e) =>
                onUpdate(selected.id, { heightOffset: parseFloat(e.target.value) })
              }
              className="w-16 cursor-pointer"
            />
          </label>

          <div className="flex shrink-0 items-center gap-1 border-l border-stone-200 pl-2">
            <button
              type="button"
              onClick={() => onDuplicate(selected.id)}
              title="Duplicate"
              className="flex h-7 w-7 items-center justify-center rounded-lg border border-stone-200 bg-stone-50 text-stone-700"
            >
              <Copy className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onDelete(selected.id)}
              title="Delete"
              className="flex h-7 w-7 items-center justify-center rounded-lg border border-red-200 bg-red-50 text-red-700"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={onClose}
              title="Deselect"
              className="flex h-7 w-7 items-center justify-center rounded-lg text-stone-400 hover:bg-stone-100"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ==================== DESKTOP SINGLE-ROW BAR ====================
  return (
    <div className="pointer-events-none fixed bottom-4 left-1/2 z-20 -translate-x-1/2 px-4 max-w-full">
      <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-3.5 rounded-2xl border border-stone-300/90 bg-white/95 px-4 py-2.5 shadow-xl ring-1 ring-black/5 backdrop-blur-md transition-all">
        <div className="flex items-center gap-2 border-r border-stone-200 pr-3">
          <span
            className="h-2.5 w-2.5 rounded-full"
            style={{ backgroundColor: meta?.color ?? '#b45309' }}
          />
          <span className="text-xs font-semibold text-stone-800">
            {meta?.name ?? selected.catalogId}
          </span>
        </div>

        <label className="flex items-center gap-1.5 text-xs text-stone-600">
          <RotateCw className="h-3.5 w-3.5 text-stone-400" />
          <span className="font-medium">Rotate</span>
          <input
            type="range"
            min={0}
            max={360}
            step={1}
            value={rotationDeg}
            onPointerDown={onBeginEdit}
            onChange={(e) =>
              onUpdate(selected.id, {
                rotationY: (parseFloat(e.target.value) * Math.PI) / 180,
              })
            }
            className="w-20 cursor-pointer"
          />
          <span className="w-8 text-right font-mono text-[11px] text-stone-500">
            {rotationDeg}°
          </span>
        </label>

        <label className="flex items-center gap-1.5 text-xs text-stone-700">
          <span className="font-medium">Scale</span>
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
          <span className="font-medium">Height</span>
          <input
            type="range"
            min={-0.6}
            max={1.0}
            step={0.02}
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
            title="Duplicate object"
            className="flex items-center gap-1 rounded-lg border border-stone-200 bg-stone-50 px-2.5 py-1.5 text-xs font-medium text-stone-700 transition-colors hover:bg-stone-100"
          >
            <Copy className="h-3.5 w-3.5" />
            Duplicate
          </button>
          <button
            type="button"
            onClick={() => onDelete(selected.id)}
            title="Delete object"
            className="flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs font-medium text-red-700 transition-colors hover:bg-red-100"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Delete
          </button>
          <button
            type="button"
            onClick={onClose}
            title="Deselect"
            className="ml-0.5 flex h-7 w-7 items-center justify-center rounded-lg text-stone-400 transition-colors hover:bg-stone-100 hover:text-stone-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
