import { useState } from 'react';
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  Droplets,
  Hand,
  Mountain,
  Redo2,
  RotateCcw,
  SlidersHorizontal,
  Trash2,
  Undo2,
  Waves,
} from 'lucide-react';
import type { BrushSettings, InteractionMode, SculptTool } from '../../types/sandtray';

interface TopBarProps {
  mode: InteractionMode;
  brush: BrushSettings;
  canUndo: boolean;
  canRedo: boolean;
  hasObjects: boolean;
  isCompact: boolean;
  isLandscapeCompact: boolean;
  onModeChange: (mode: InteractionMode) => void;
  onBrushChange: (patch: Partial<BrushSettings>) => void;
  onResetSand: () => void;
  onClearObjects: () => void;
  onUndo: () => void;
  onRedo: () => void;
}

const SCULPT_TOOLS: { id: SculptTool; label: string; icon: typeof ArrowUpFromLine }[] = [
  { id: 'raise', label: 'Raise', icon: ArrowUpFromLine },
  { id: 'dig', label: 'Dig', icon: ArrowDownToLine },
  { id: 'smooth', label: 'Smooth', icon: Waves },
  { id: 'water', label: 'Water', icon: Droplets },
];

export function TopBar({
  mode,
  brush,
  canUndo,
  canRedo,
  hasObjects,
  isCompact,
  isLandscapeCompact,
  onModeChange,
  onBrushChange,
  onResetSand,
  onClearObjects,
  onUndo,
  onRedo,
}: TopBarProps) {
  const [showCompactBrushSliders, setShowCompactBrushSliders] = useState(false);

  // ==================== PHONE LANDSCAPE: ULTRA-SLIM SINGLE ROW ====================
  if (isLandscapeCompact) {
    return (
      <header className="pointer-events-none fixed top-2 left-2 right-2 z-30 flex flex-col gap-1.5">
        <div className="flex w-full items-center justify-between gap-1.5">
          {/* Left: Compact Logo + Sculpt/Move */}
          <div className="pointer-events-auto flex items-center gap-1.5 rounded-2xl border border-stone-300/80 bg-white/95 px-2 py-1 shadow-md backdrop-blur-md">
            <div className="flex items-center gap-1.5 pr-1.5 border-r border-stone-200">
              <div className="flex h-6 w-6 items-center justify-center rounded-lg bg-amber-100 text-amber-800">
                <Mountain className="h-3.5 w-3.5" />
              </div>
              <div className="flex flex-col leading-none">
                <span className="text-[11px] font-semibold tracking-tight text-stone-800">
                  Sandtray 3D
                </span>
                <span className="text-[8px] font-medium text-stone-400">by Muzzy</span>
              </div>
            </div>

            <div className="flex items-center rounded-xl bg-stone-100 p-0.5">
              <button
                type="button"
                onClick={() => onModeChange('sculpt')}
                className={`flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium transition-all ${
                  mode === 'sculpt'
                    ? 'bg-amber-600 text-white shadow-sm'
                    : 'text-stone-600'
                }`}
              >
                <Mountain className="h-3 w-3" />
                Sculpt
              </button>
              <button
                type="button"
                onClick={() => {
                  onModeChange('select');
                  setShowCompactBrushSliders(false);
                }}
                className={`flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium transition-all ${
                  mode === 'select'
                    ? 'bg-amber-600 text-white shadow-sm'
                    : 'text-stone-600'
                }`}
              >
                <Hand className="h-3 w-3" />
                Move
              </button>
            </div>
          </div>

          {/* Center: Undo / Redo */}
          <div className="pointer-events-auto flex items-center gap-0.5 rounded-2xl border border-stone-300/80 bg-white/95 p-1 shadow-md backdrop-blur-md">
            <button
              type="button"
              onClick={onUndo}
              disabled={!canUndo}
              title="Undo (Ctrl+Z)"
              aria-label="Undo"
              className={`flex h-7 w-7 items-center justify-center rounded-xl transition-all ${
                canUndo
                  ? 'text-stone-700 hover:bg-stone-100 active:scale-95'
                  : 'cursor-not-allowed text-stone-300'
              }`}
            >
              <Undo2 className="h-3.5 w-3.5" />
            </button>
            <div className="h-3.5 w-px bg-stone-200" />
            <button
              type="button"
              onClick={onRedo}
              disabled={!canRedo}
              title="Redo (Ctrl+Y)"
              aria-label="Redo"
              className={`flex h-7 w-7 items-center justify-center rounded-xl transition-all ${
                canRedo
                  ? 'text-stone-700 hover:bg-stone-100 active:scale-95'
                  : 'cursor-not-allowed text-stone-300'
              }`}
            >
              <Redo2 className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Right: Sculpt tools (if sculpt) + Reset */}
          <div className="pointer-events-auto flex items-center gap-1 rounded-2xl border border-stone-300/80 bg-white/95 p-1 shadow-md backdrop-blur-md">
            {mode === 'sculpt' && (
              <>
                {SCULPT_TOOLS.map(({ id, label, icon: Icon }) => {
                  const active = brush.tool === id;
                  const activeCls =
                    id === 'water'
                      ? 'bg-sky-500 text-white shadow-sm'
                      : 'bg-amber-100 text-amber-900 shadow-sm';
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => onBrushChange({ tool: id })}
                      title={id === 'water' ? 'Click a hole to fill or drain water' : label}
                      className={`flex items-center gap-1 rounded-xl px-2 py-1 text-[11px] font-medium transition-all ${
                        active ? activeCls : 'text-stone-600'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">{label}</span>
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => setShowCompactBrushSliders((v) => !v)}
                  title="Brush Size & Strength"
                  aria-label="Brush settings"
                  className={`flex h-7 w-7 items-center justify-center rounded-xl transition-all ${
                    showCompactBrushSliders
                      ? 'bg-stone-800 text-white'
                      : 'bg-stone-100 text-stone-600'
                  }`}
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                </button>
                <div className="mx-0.5 h-4 w-px bg-stone-200" />
              </>
            )}

            <button
              type="button"
              onClick={onResetSand}
              title="Reset sand to flat"
              className="flex items-center gap-1 rounded-xl border border-stone-200 bg-stone-50 px-2 py-1 text-[11px] font-medium text-stone-700 active:scale-95"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset</span>
            </button>

            <button
              type="button"
              onClick={onClearObjects}
              disabled={!hasObjects}
              title="Clear all objects"
              aria-label="Clear Objects"
              className={`flex items-center gap-1 rounded-xl border px-2 py-1 text-[11px] font-medium transition-colors ${
                hasObjects
                  ? 'border-red-200 bg-red-50 text-red-700 active:scale-95'
                  : 'cursor-not-allowed border-stone-200/70 bg-stone-50 text-stone-300'
              }`}
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Clear</span>
            </button>
          </div>
        </div>

        {/* Collapsible Brush Sliders Popover (right-aligned) */}
        {mode === 'sculpt' && showCompactBrushSliders && (
          <div className="pointer-events-auto ml-auto flex items-center gap-4 rounded-2xl border border-stone-300/80 bg-white/95 px-3 py-1.5 shadow-md backdrop-blur-md">
            <label className="flex items-center gap-2 text-[11px] text-stone-600">
              <span className="font-medium">Size</span>
              <input
                type="range"
                min={0.45}
                max={2.8}
                step={0.05}
                value={brush.size}
                onChange={(e) => onBrushChange({ size: parseFloat(e.target.value) })}
                className="w-20 cursor-pointer"
              />
              <span className="w-6 text-right font-mono text-stone-500">
                {brush.size.toFixed(1)}
              </span>
            </label>
            <label className="flex items-center gap-2 text-[11px] text-stone-600">
              <span className="font-medium">Strength</span>
              <input
                type="range"
                min={0.1}
                max={1.0}
                step={0.05}
                value={brush.strength}
                onChange={(e) => onBrushChange({ strength: parseFloat(e.target.value) })}
                className="w-20 cursor-pointer"
              />
              <span className="w-8 text-right font-mono text-stone-500">
                {Math.round(brush.strength * 100)}%
              </span>
            </label>
          </div>
        )}
      </header>
    );
  }

  // ==================== PHONE PORTRAIT: UNIFIED TOP ROW ====================
  if (isCompact) {
    return (
      <header className="pointer-events-none fixed top-2 left-2 right-2 z-30 flex flex-col gap-1.5">
        {/* Row 1: Brand + Sculpt/Move + Undo/Redo + Reset all in one row */}
        <div className="pointer-events-auto flex w-full items-center justify-between gap-1 rounded-2xl border border-stone-300/80 bg-white/95 px-2 py-1.5 shadow-md backdrop-blur-md">
          {/* Brand */}
          <div className="flex shrink-0 items-center gap-1.5">
            <div className="hidden min-[410px]:flex h-6 w-6 items-center justify-center rounded-lg bg-amber-100 text-amber-800">
              <Mountain className="h-3.5 w-3.5" />
            </div>
            <div className="flex flex-col leading-none">
              <span className="text-[11px] font-bold tracking-tight text-stone-800">
                Sandtray 3D
              </span>
              <span className="mt-0.5 text-[8px] font-medium text-stone-400">
                by Muzzy
              </span>
            </div>
          </div>

          <div className="h-4 w-px shrink-0 bg-stone-200" />

          {/* Sculpt / Move Toggle */}
          <div className="flex shrink-0 items-center rounded-xl bg-stone-100 p-0.5">
            <button
              type="button"
              onClick={() => onModeChange('sculpt')}
              className={`rounded-lg px-2 py-1 text-[10px] font-semibold transition-all ${
                mode === 'sculpt'
                  ? 'bg-amber-600 text-white shadow-sm'
                  : 'text-stone-600'
              }`}
            >
              Sculpt
            </button>
            <button
              type="button"
              onClick={() => {
                onModeChange('select');
                setShowCompactBrushSliders(false);
              }}
              className={`rounded-lg px-2 py-1 text-[10px] font-semibold transition-all ${
                mode === 'select'
                  ? 'bg-amber-600 text-white shadow-sm'
                  : 'text-stone-600'
              }`}
            >
              Move
            </button>
          </div>

          <div className="h-4 w-px shrink-0 bg-stone-200" />

          {/* Undo / Redo */}
          <div className="flex shrink-0 items-center gap-0.5">
            <button
              type="button"
              onClick={onUndo}
              disabled={!canUndo}
              title="Undo (Ctrl+Z)"
              aria-label="Undo"
              className={`flex h-7 w-7 items-center justify-center rounded-lg transition-all ${
                canUndo
                  ? 'text-stone-700 hover:bg-stone-100 active:scale-95'
                  : 'cursor-not-allowed text-stone-300'
              }`}
            >
              <Undo2 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={onRedo}
              disabled={!canRedo}
              title="Redo (Ctrl+Y)"
              aria-label="Redo"
              className={`flex h-7 w-7 items-center justify-center rounded-lg transition-all ${
                canRedo
                  ? 'text-stone-700 hover:bg-stone-100 active:scale-95'
                  : 'cursor-not-allowed text-stone-300'
              }`}
            >
              <Redo2 className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="h-4 w-px shrink-0 bg-stone-200" />

          {/* Reset Sand & Clear Objects */}
          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={onResetSand}
              title="Reset sand to flat"
              aria-label="Reset Sand"
              className="flex h-7 shrink-0 items-center gap-1 rounded-lg border border-stone-200 bg-stone-50 px-1.5 text-[10px] font-semibold text-stone-700 active:scale-95"
            >
              <RotateCcw className="h-3 w-3" />
              <span className="hidden min-[395px]:inline">Reset</span>
            </button>
            <button
              type="button"
              onClick={onClearObjects}
              disabled={!hasObjects}
              title="Clear all objects"
              aria-label="Clear Objects"
              className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border transition-colors ${
                hasObjects
                  ? 'border-red-200 bg-red-50 text-red-700 active:scale-95'
                  : 'cursor-not-allowed border-stone-200/70 bg-stone-50 text-stone-300'
              }`}
            >
              <Trash2 className="h-3 w-3" />
            </button>
          </div>
        </div>

        {/* Row 2 (Sculpt mode only): Compact Raise / Dig / Smooth + Brush settings */}
        {mode === 'sculpt' && (
          <div className="flex w-full flex-col items-center gap-1.5">
            <div className="pointer-events-auto flex items-center gap-1 rounded-2xl border border-stone-300/80 bg-white/95 p-1 shadow-sm backdrop-blur-md">
              {SCULPT_TOOLS.map(({ id, label, icon: Icon }) => {
                const active = brush.tool === id;
                const activeCls =
                  id === 'water'
                    ? 'bg-sky-500 text-white shadow-sm'
                    : 'bg-amber-100 text-amber-900 shadow-sm';
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => onBrushChange({ tool: id })}
                    title={id === 'water' ? 'Click a hole to fill or drain water' : label}
                    className={`flex items-center gap-1 rounded-xl px-2 py-1 text-[11px] font-medium transition-all ${
                      active ? activeCls : 'text-stone-600'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{label}</span>
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => setShowCompactBrushSliders((v) => !v)}
                title="Brush Size & Strength"
                aria-label="Brush settings"
                className={`flex h-7 w-7 items-center justify-center rounded-xl transition-all ${
                  showCompactBrushSliders
                    ? 'bg-stone-800 text-white'
                    : 'bg-stone-100 text-stone-600'
                }`}
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
              </button>
            </div>

            {showCompactBrushSliders && (
              <div className="pointer-events-auto grid w-full grid-cols-2 gap-3 rounded-2xl border border-stone-300/80 bg-white/95 px-3 py-2 shadow-md backdrop-blur-md">
                <label className="flex flex-col gap-1 text-[11px] text-stone-600">
                  <span className="flex justify-between font-medium">
                    <span>Brush Size</span>
                    <span className="font-mono text-stone-500">{brush.size.toFixed(1)}</span>
                  </span>
                  <input
                    type="range"
                    min={0.45}
                    max={2.8}
                    step={0.05}
                    value={brush.size}
                    onChange={(e) => onBrushChange({ size: parseFloat(e.target.value) })}
                    className="w-full cursor-pointer"
                  />
                </label>
                <label className="flex flex-col gap-1 text-[11px] text-stone-600">
                  <span className="flex justify-between font-medium">
                    <span>Strength</span>
                    <span className="font-mono text-stone-500">
                      {Math.round(brush.strength * 100)}%
                    </span>
                  </span>
                  <input
                    type="range"
                    min={0.1}
                    max={1.0}
                    step={0.05}
                    value={brush.strength}
                    onChange={(e) => onBrushChange({ strength: parseFloat(e.target.value) })}
                    className="w-full cursor-pointer"
                  />
                </label>
              </div>
            )}
          </div>
        )}
      </header>
    );
  }

  // ==================== DESKTOP LAYOUT ====================
  return (
    <header className="pointer-events-none fixed top-3 left-3 right-3 z-30 flex flex-wrap items-center justify-between gap-2">
      {/* Left: Title + Mode Toggle */}
      <div className="pointer-events-auto flex items-center gap-2.5 rounded-2xl border border-stone-300/80 bg-white/95 px-3 py-1.5 shadow-md backdrop-blur-md">
        <div className="flex items-center gap-2 pr-2 border-r border-stone-200">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-100 text-amber-800">
            <Mountain className="h-4 w-4" />
          </div>
          <div className="flex flex-col leading-none">
            <span className="text-sm font-semibold tracking-tight text-stone-800">
              Sandtray 3D
            </span>
            <span className="mt-0.5 text-[10px] font-medium text-stone-400">
              by Muzzy
            </span>
          </div>
        </div>

        {/* Clear Mode Toggle: Sculpt vs Move / Select */}
        <div className="flex items-center rounded-xl bg-stone-100 p-1">
          <button
            type="button"
            onClick={() => onModeChange('sculpt')}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-all ${
              mode === 'sculpt'
                ? 'bg-amber-600 text-white shadow-sm'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            <Mountain className="h-3.5 w-3.5" />
            Sculpt
          </button>
          <button
            type="button"
            onClick={() => onModeChange('select')}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-all ${
              mode === 'select'
                ? 'bg-amber-600 text-white shadow-sm'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            <Hand className="h-3.5 w-3.5" />
            Move / Select
          </button>
        </div>
      </div>

      {/* Center: Undo / Redo */}
      <div className="pointer-events-auto flex items-center gap-1 rounded-2xl border border-stone-300/80 bg-white/95 p-1.5 shadow-md backdrop-blur-md xl:fixed xl:top-3 xl:left-1/2 xl:-translate-x-1/2">
        <button
          type="button"
          onClick={onUndo}
          disabled={!canUndo}
          title="Undo (Ctrl+Z)"
          aria-label="Undo"
          className={`flex h-8 w-8 items-center justify-center rounded-xl transition-all ${
            canUndo
              ? 'text-stone-700 hover:bg-stone-100 hover:text-stone-950 active:scale-95'
              : 'cursor-not-allowed text-stone-300'
          }`}
        >
          <Undo2 className="h-4 w-4" />
        </button>
        <div className="h-4 w-px bg-stone-200" />
        <button
          type="button"
          onClick={onRedo}
          disabled={!canRedo}
          title="Redo (Ctrl+Y)"
          aria-label="Redo"
          className={`flex h-8 w-8 items-center justify-center rounded-xl transition-all ${
            canRedo
              ? 'text-stone-700 hover:bg-stone-100 hover:text-stone-950 active:scale-95'
              : 'cursor-not-allowed text-stone-300'
          }`}
        >
          <Redo2 className="h-4 w-4" />
        </button>
      </div>

      {/* Right: Sculpt Controls or Move/Select Hint + Reset Sand */}
      {mode === 'sculpt' ? (
        <div className="pointer-events-auto flex flex-wrap items-center gap-2.5 rounded-2xl border border-stone-300/80 bg-white/95 px-3 py-1.5 shadow-md backdrop-blur-md">
          {/* Raise / Dig / Smooth / Water */}
          <div className="flex items-center gap-1 rounded-xl bg-stone-100 p-1">
            {SCULPT_TOOLS.map(({ id, label, icon: Icon }) => {
              const active = brush.tool === id;
              const activeCls =
                id === 'water'
                  ? 'bg-sky-500 text-white shadow-sm'
                  : 'bg-white text-amber-800 shadow-sm';
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onBrushChange({ tool: id })}
                  title={id === 'water' ? 'Click inside a dug hole to fill or drain water' : label}
                  className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium transition-all ${
                    active ? activeCls : 'text-stone-600 hover:text-stone-900'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {label}
                </button>
              );
            })}
          </div>

          {/* Brush Size slider (hidden when Water bucket tool is active) */}
          {brush.tool === 'water' ? (
            <span className="hidden lg:inline px-1 text-xs text-sky-700">
              Click a dug hole to fill or drain water
            </span>
          ) : (
            <>
              <label className="flex items-center gap-2 text-xs text-stone-600">
                <span className="font-medium">Size</span>
                <input
                  type="range"
                  min={0.45}
                  max={2.8}
                  step={0.05}
                  value={brush.size}
                  onChange={(e) => onBrushChange({ size: parseFloat(e.target.value) })}
                  className="w-16 cursor-pointer"
                />
                <span className="w-6 text-right font-mono text-[11px] text-stone-500">
                  {brush.size.toFixed(1)}
                </span>
              </label>

              {/* Brush Strength slider */}
              <label className="flex items-center gap-1.5 text-xs text-stone-600">
                <span className="font-medium">Strength</span>
                <input
                  type="range"
                  min={0.1}
                  max={1.0}
                  step={0.05}
                  value={brush.strength}
                  onChange={(e) => onBrushChange({ strength: parseFloat(e.target.value) })}
                  className="w-16 cursor-pointer"
                />
                <span className="w-8 text-right font-mono text-[11px] text-stone-500">
                  {Math.round(brush.strength * 100)}%
                </span>
              </label>
            </>
          )}

          {/* Reset Sand */}
          <button
            type="button"
            onClick={onResetSand}
            title="Reset sand to flat"
            className="flex items-center gap-1.5 rounded-xl border border-stone-200 bg-stone-50 px-2.5 py-1.5 text-xs font-medium text-stone-700 transition-colors hover:bg-stone-100 hover:text-stone-900"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Sand
          </button>

          {/* Clear Objects */}
          <button
            type="button"
            onClick={onClearObjects}
            disabled={!hasObjects}
            title="Clear all objects from tray"
            className={`flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-medium transition-colors ${
              hasObjects
                ? 'border-red-200 bg-red-50/80 text-red-700 hover:bg-red-100'
                : 'cursor-not-allowed border-stone-200/70 bg-stone-50 text-stone-300'
            }`}
          >
            <Trash2 className="h-3.5 w-3.5" />
            Clear Objects
          </button>
        </div>
      ) : (
        <div className="pointer-events-auto flex items-center gap-2 rounded-2xl border border-stone-300/80 bg-white/95 px-3 py-1.5 shadow-md backdrop-blur-md">
          <span className="hidden xl:inline text-xs text-stone-500">
            Click to select · Drag to move · Middle-drag to orbit
          </span>
          <button
            type="button"
            onClick={onResetSand}
            title="Reset sand to flat"
            className="flex items-center gap-1.5 rounded-xl border border-stone-200 bg-stone-50 px-2.5 py-1.5 text-xs font-medium text-stone-700 transition-colors hover:bg-stone-100 hover:text-stone-900"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Sand
          </button>
          <button
            type="button"
            onClick={onClearObjects}
            disabled={!hasObjects}
            title="Clear all objects from tray"
            className={`flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-medium transition-colors ${
              hasObjects
                ? 'border-red-200 bg-red-50/80 text-red-700 hover:bg-red-100'
                : 'cursor-not-allowed border-stone-200/70 bg-stone-50 text-stone-300'
            }`}
          >
            <Trash2 className="h-3.5 w-3.5" />
            Clear Objects
          </button>
        </div>
      )}
    </header>
  );
}
