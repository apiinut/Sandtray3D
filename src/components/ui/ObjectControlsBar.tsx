import { memo, useEffect, useRef } from 'react';
import { ArrowDownToLine, Cloud, Copy, RotateCcw, SlidersHorizontal, Trash2, X } from 'lucide-react';
import { getLocalizedItemName } from '../../i18n/catalogNamesTh';
import { useLanguage } from '../../i18n/LanguageContext';
import type { CatalogItem, PlacedObject } from '../../types/sandtray';

interface ObjectControlsBarProps {
  selected: PlacedObject | null;
  catalog: CatalogItem[];
  isFineTuneOpen: boolean;
  isCompact: boolean;
  isLandscapeCompact: boolean;
  onToggleFineTune: () => void;
  onToggleFloat: (id: string) => void;
  onBeginEdit: () => void;
  onUpdate: (id: string, patch: Partial<PlacedObject>) => void;
  onDuplicate: (id: string) => void;
  onDelete: (id: string) => void;
  onClose: () => void;
}

export const ObjectControlsBar = memo(function ObjectControlsBar({
  selected,
  catalog,
  isFineTuneOpen,
  isCompact,
  isLandscapeCompact,
  onToggleFineTune,
  onToggleFloat,
  onBeginEdit,
  onUpdate,
  onDuplicate,
  onDelete,
  onClose,
}: ObjectControlsBarProps) {
  const { lang, t } = useLanguage();
  const activeSliderRef = useRef<'scale' | 'heightOffset' | null>(null);

  useEffect(() => {
    activeSliderRef.current = null;
  }, [selected?.id]);

  if (!selected) return null;

  const isFloating = Boolean(selected.isFloating) || selected.heightOffset > 0.05;

  const handleSliderChange = (field: 'scale' | 'heightOffset', value: number) => {
    if (activeSliderRef.current !== field) {
      activeSliderRef.current = field;
      onBeginEdit();
    }
    if (field === 'heightOffset') {
      onUpdate(selected.id, { heightOffset: value, isFloating: value > 0.05 });
    } else {
      onUpdate(selected.id, { scale: value });
    }
  };

  const handleSliderEnd = () => {
    activeSliderRef.current = null;
  };

  const meta = catalog.find((c) => c.id === selected.catalogId);
  const displayName = getLocalizedItemName(meta, lang, selected.catalogId);
  const hasAnyRotation =
    Math.abs(selected.rotationX ?? 0) > 1e-3 ||
    Math.abs(selected.rotationY) > 1e-3 ||
    Math.abs(selected.rotationZ ?? 0) > 1e-3;

  const handleResetRotation = () => {
    onBeginEdit();
    onUpdate(selected.id, { rotationX: 0, rotationY: 0, rotationZ: 0 });
  };

  // ==================== COMPACT HINT BAR WHEN SLIDERS ARE COLLAPSED ====================
  if (!isFineTuneOpen) {
    return (
      <div className="pointer-events-none fixed bottom-4 left-1/2 z-20 max-w-[96vw] -translate-x-1/2 px-3">
        <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-x-2 gap-y-1 rounded-2xl border border-stone-200/90 bg-white/95 px-3.5 py-2 text-xs text-stone-600 shadow-lg ring-1 ring-black/5 backdrop-blur-md">
          <span className="font-semibold text-stone-800">{displayName}</span>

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
              onClick={() => onToggleFloat(selected.id)}
              title={isFloating ? t.dropObject : t.floatObject}
              className={`flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-medium transition-colors ${
                isFloating
                  ? 'border-sky-500 bg-sky-500 text-white hover:bg-sky-600'
                  : 'border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100'
              }`}
            >
              {isFloating ? (
                <ArrowDownToLine className="h-3 w-3" />
              ) : (
                <Cloud className="h-3 w-3" />
              )}
              <span>{isFloating ? t.dropObject : t.floatObject}</span>
            </button>
            <button
              type="button"
              onClick={onToggleFineTune}
              title={t.fineTune}
              className="flex items-center gap-1 rounded-lg border border-stone-200 bg-stone-50 px-2 py-1 text-[11px] font-medium text-stone-700 transition-colors hover:bg-stone-100"
            >
              <SlidersHorizontal className="h-3 w-3" />
              <span>
                {t.scale} / {t.height}
              </span>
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

  // ==================== PHONE PORTRAIT: COMPACT 2-ROW CARD ====================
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
              <span className="truncate text-xs font-semibold text-stone-800">{displayName}</span>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={() => onToggleFloat(selected.id)}
                title={isFloating ? t.dropObject : t.floatObject}
                className={`flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-medium transition-colors ${
                  isFloating
                    ? 'border-sky-500 bg-sky-500 text-white'
                    : 'border-stone-200 bg-stone-50 text-stone-700'
                }`}
              >
                {isFloating ? (
                  <ArrowDownToLine className="h-3.5 w-3.5" />
                ) : (
                  <Cloud className="h-3.5 w-3.5" />
                )}
                <span>{isFloating ? t.dropObject : t.floatObject}</span>
              </button>
              <button
                type="button"
                onClick={handleResetRotation}
                disabled={!hasAnyRotation}
                title={t.resetRotation}
                className={`flex h-7 w-7 items-center justify-center rounded-lg border transition-colors ${
                  hasAnyRotation
                    ? 'border-stone-200 bg-stone-50 text-stone-600 hover:bg-stone-100'
                    : 'cursor-not-allowed border-stone-200/60 bg-stone-50/50 text-stone-300'
                }`}
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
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

          <div className="grid grid-cols-2 gap-2.5 border-t border-stone-200/70 pt-2">
            <label className="flex flex-col gap-0.5 text-[10px] text-stone-600">
              <span className="flex justify-between font-medium">
                <span>{t.scale}</span>
                <span className="font-mono text-stone-500">{selected.scale.toFixed(1)}x</span>
              </span>
              <input
                type="range"
                min={0.4}
                max={6.0}
                step={0.05}
                value={selected.scale}
                onChange={(e) => handleSliderChange('scale', parseFloat(e.target.value))}
                onPointerUp={handleSliderEnd}
                onPointerCancel={handleSliderEnd}
                onKeyUp={handleSliderEnd}
                onBlur={handleSliderEnd}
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
                max={6.0}
                step={0.05}
                value={selected.heightOffset}
                onChange={(e) => handleSliderChange('heightOffset', parseFloat(e.target.value))}
                onPointerUp={handleSliderEnd}
                onPointerCancel={handleSliderEnd}
                onKeyUp={handleSliderEnd}
                onBlur={handleSliderEnd}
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
            <span className="text-[11px] font-semibold text-stone-800">{displayName}</span>
          </div>

          <label className="flex shrink-0 items-center gap-1 text-[11px] text-stone-600">
            <span className="font-medium">S</span>
            <input
              type="range"
              min={0.4}
              max={6.0}
              step={0.05}
              value={selected.scale}
              onChange={(e) => handleSliderChange('scale', parseFloat(e.target.value))}
              onPointerUp={handleSliderEnd}
              onPointerCancel={handleSliderEnd}
              onKeyUp={handleSliderEnd}
              onBlur={handleSliderEnd}
              className="w-16 cursor-pointer"
            />
          </label>

          <label className="flex shrink-0 items-center gap-1 text-[11px] text-stone-600">
            <span className="font-medium">H</span>
            <input
              type="range"
              min={-0.8}
              max={6.0}
              step={0.05}
              value={selected.heightOffset}
              onChange={(e) => handleSliderChange('heightOffset', parseFloat(e.target.value))}
              onPointerUp={handleSliderEnd}
              onPointerCancel={handleSliderEnd}
              onKeyUp={handleSliderEnd}
              onBlur={handleSliderEnd}
              className="w-16 cursor-pointer"
            />
          </label>

          <div className="flex shrink-0 items-center gap-1 border-l border-stone-200 pl-2">
            <button
              type="button"
              onClick={() => onToggleFloat(selected.id)}
              title={isFloating ? t.dropObject : t.floatObject}
              className={`flex h-7 w-7 items-center justify-center rounded-lg border transition-colors ${
                isFloating
                  ? 'border-sky-500 bg-sky-500 text-white'
                  : 'border-stone-200 bg-stone-50 text-stone-700'
              }`}
            >
              {isFloating ? (
                <ArrowDownToLine className="h-3.5 w-3.5" />
              ) : (
                <Cloud className="h-3.5 w-3.5" />
              )}
            </button>
            <button
              type="button"
              onClick={handleResetRotation}
              disabled={!hasAnyRotation}
              title={t.resetRotation}
              className={`flex h-7 w-7 items-center justify-center rounded-lg border transition-colors ${
                hasAnyRotation
                  ? 'border-stone-200 bg-stone-50 text-stone-600 hover:bg-stone-100'
                  : 'cursor-not-allowed border-stone-200/60 bg-stone-50/50 text-stone-300'
              }`}
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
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

  // ==================== DESKTOP SINGLE-ROW BAR ====================
  return (
    <div className="pointer-events-none fixed bottom-4 left-1/2 z-20 -translate-x-1/2 px-4 max-w-[96vw]">
      <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-3 rounded-2xl border border-stone-300/90 bg-white/95 px-4 py-2.5 shadow-xl ring-1 ring-black/5 backdrop-blur-md">
        <div className="flex items-center gap-2 border-r border-stone-200 pr-3">
          <span
            className="h-2.5 w-2.5 rounded-full"
            style={{ backgroundColor: meta?.color ?? '#b45309' }}
          />
          <span className="text-xs font-semibold text-stone-800">{displayName}</span>
        </div>

        <label className="flex items-center gap-1.5 text-xs text-stone-700">
          <span className="font-medium">{t.scale}</span>
          <input
            type="range"
            min={0.4}
            max={6.0}
            step={0.05}
            value={selected.scale}
            onChange={(e) => handleSliderChange('scale', parseFloat(e.target.value))}
            onPointerUp={handleSliderEnd}
            onPointerCancel={handleSliderEnd}
            onKeyUp={handleSliderEnd}
            onBlur={handleSliderEnd}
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
            max={6.0}
            step={0.05}
            value={selected.heightOffset}
            onChange={(e) => handleSliderChange('heightOffset', parseFloat(e.target.value))}
            onPointerUp={handleSliderEnd}
            onPointerCancel={handleSliderEnd}
            onKeyUp={handleSliderEnd}
            onBlur={handleSliderEnd}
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
            onClick={() => onToggleFloat(selected.id)}
            title={isFloating ? t.dropObject : t.floatObject}
            className={`flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
              isFloating
                ? 'border-sky-500 bg-sky-500 text-white hover:bg-sky-600'
                : 'border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100'
            }`}
          >
            {isFloating ? (
              <ArrowDownToLine className="h-3.5 w-3.5" />
            ) : (
              <Cloud className="h-3.5 w-3.5" />
            )}
            <span>{isFloating ? t.dropObject : t.floatObject}</span>
          </button>
          <button
            type="button"
            onClick={handleResetRotation}
            disabled={!hasAnyRotation}
            title={t.resetRotation}
            className={`flex items-center gap-1 rounded-lg border px-2 py-1.5 text-xs font-medium transition-colors ${
              hasAnyRotation
                ? 'border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100'
                : 'cursor-not-allowed border-stone-200/60 bg-stone-50/50 text-stone-300'
            }`}
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>0°</span>
          </button>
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
    </div>
  );
});
