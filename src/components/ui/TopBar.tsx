import { useState } from 'react';
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  Hand,
  Mountain,
  Redo2,
  RotateCcw,
  SlidersHorizontal,
  Undo2,
  Waves,
} from 'lucide-react';
import type { BrushSettings, InteractionMode, SculptTool } from '../../types/sandtray';

interface TopBarProps {
  mode: InteractionMode;
  brush: BrushSettings;
  canUndo: boolean;
  canRedo: boolean;
  onModeChange: (mode: InteractionMode) => void;
  onBrushChange: (patch: Partial<BrushSettings>) => void;
  onResetSand: () => void;
  onUndo: () => void;
  onRedo: () => void;
}

const SCULPT_TOOLS: { id: SculptTool; label: string; icon: typeof ArrowUpFromLine }[] = [
  { id: 'raise', label: 'Raise', icon: ArrowUpFromLine },
  { id: 'dig', label: 'Dig', icon: ArrowDownToLine },
  { id: 'smooth', label: 'Smooth', icon: Waves },
];

export function TopBar({
  mode,
  brush,
  canUndo,
  canRedo,
  onModeChange,
  onBrushChange,
  onResetSand,
  onUndo,
  onRedo,
}: TopBarProps) {
  const [showMobileBrushSliders, setShowMobileBrushSliders] = useState(false);

  return (
    <header className="pointer-events-none fixed top-2 left-2 right-2 md:top-3 md:left-3 md:right-3 z-30 flex flex-col gap-1.5 md:flex-row md:flex-wrap md:items-center md:justify-between md:gap-2">
      {/* ==================== MOBILE LAYOUT (< md) ==================== */}
      <div className="flex w-full items-center justify-between gap-1.5 md:hidden">
        {/* Brand */}
        <div className="pointer-events-auto flex items-center gap-1.5 rounded-2xl border border-stone-300/80 bg-white/95 px-2.5 py-1.5 shadow-md backdrop-blur-md">
          <div className="flex h-6 w-6 items-center justify-center rounded-lg bg-amber-100 text-amber-800">
            <Mountain className="h-3.5 w-3.5" />
          </div>
          <div className="flex flex-col leading-none">
            <span className="text-xs font-semibold tracking-tight text-stone-800">
              Sandtray 3D
            </span>
            <span className="mt-0.5 text-[9px] font-medium text-stone-400">
              by Muzzy
            </span>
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
            className={`flex h-8 w-8 items-center justify-center rounded-xl transition-all ${
              canUndo
                ? 'text-stone-700 hover:bg-stone-100 active:scale-95'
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
                ? 'text-stone-700 hover:bg-stone-100 active:scale-95'
                : 'cursor-not-allowed text-stone-300'
            }`}
          >
            <Redo2 className="h-4 w-4" />
          </button>
        </div>

        {/* Top-Right: Reset Sand (always visible) */}
        <button
          type="button"
          onClick={onResetSand}
          title="Reset sand to flat"
          className="pointer-events-auto flex h-10 items-center gap-1 rounded-2xl border border-stone-300/80 bg-white/95 px-2.5 text-xs font-medium text-stone-700 shadow-md backdrop-blur-md active:scale-95"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span>Reset</span>
        </button>
      </div>

      {/* Mobile Row 2: Mode Toggle + Sculpt Tools */}
      <div className="flex w-full flex-col gap-1.5 md:hidden">
        <div className="flex items-center justify-between gap-1.5">
          {/* Mode Toggle */}
          <div className="pointer-events-auto flex items-center rounded-2xl border border-stone-300/80 bg-white/95 p-1 shadow-sm backdrop-blur-md">
            <button
              type="button"
              onClick={() => onModeChange('sculpt')}
              className={`flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-[11px] font-medium transition-all ${
                mode === 'sculpt'
                  ? 'bg-amber-600 text-white shadow-sm'
                  : 'text-stone-600'
              }`}
            >
              <Mountain className="h-3.5 w-3.5" />
              Sculpt
            </button>
            <button
              type="button"
              onClick={() => {
                onModeChange('select');
                setShowMobileBrushSliders(false);
              }}
              className={`flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-[11px] font-medium transition-all ${
                mode === 'select'
                  ? 'bg-amber-600 text-white shadow-sm'
                  : 'text-stone-600'
              }`}
            >
              <Hand className="h-3.5 w-3.5" />
              Move
            </button>
          </div>

          {/* Sculpt tools on mobile */}
          {mode === 'sculpt' && (
            <div className="pointer-events-auto flex items-center gap-1 rounded-2xl border border-stone-300/80 bg-white/95 p-1 shadow-sm backdrop-blur-md">
              {SCULPT_TOOLS.map(({ id, label, icon: Icon }) => {
                const active = brush.tool === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => onBrushChange({ tool: id })}
                    title={label}
                    className={`flex items-center gap-1 rounded-xl px-2 py-1.5 text-[11px] font-medium transition-all ${
                      active
                        ? 'bg-amber-100 text-amber-900 shadow-sm'
                        : 'text-stone-600'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span className="hidden min-[390px]:inline">{label}</span>
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => setShowMobileBrushSliders((v) => !v)}
                title="Brush Size & Strength"
                aria-label="Brush settings"
                className={`flex h-7 w-7 items-center justify-center rounded-xl transition-all ${
                  showMobileBrushSliders
                    ? 'bg-stone-800 text-white'
                    : 'bg-stone-100 text-stone-600'
                }`}
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>

        {/* Collapsible Mobile Brush Sliders */}
        {mode === 'sculpt' && showMobileBrushSliders && (
          <div className="pointer-events-auto grid grid-cols-2 gap-3 rounded-2xl border border-stone-300/80 bg-white/95 px-3 py-2 shadow-md backdrop-blur-md">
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

      {/* ==================== DESKTOP LAYOUT (md+) ==================== */}
      {/* Left: Title + Mode Toggle */}
      <div className="pointer-events-auto hidden md:flex items-center gap-2.5 rounded-2xl border border-stone-300/80 bg-white/95 px-3 py-1.5 shadow-md backdrop-blur-md">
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
      <div className="pointer-events-auto hidden md:flex items-center gap-1 rounded-2xl border border-stone-300/80 bg-white/95 p-1.5 shadow-md backdrop-blur-md xl:fixed xl:top-3 xl:left-1/2 xl:-translate-x-1/2">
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
        <div className="pointer-events-auto hidden md:flex flex-wrap items-center gap-2.5 rounded-2xl border border-stone-300/80 bg-white/95 px-3 py-1.5 shadow-md backdrop-blur-md">
          {/* Raise / Dig / Smooth */}
          <div className="flex items-center gap-1 rounded-xl bg-stone-100 p-1">
            {SCULPT_TOOLS.map(({ id, label, icon: Icon }) => {
              const active = brush.tool === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onBrushChange({ tool: id })}
                  className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium transition-all ${
                    active
                      ? 'bg-white text-amber-800 shadow-sm'
                      : 'text-stone-600 hover:text-stone-900'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {label}
                </button>
              );
            })}
          </div>

          {/* Brush Size slider */}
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
        </div>
      ) : (
        <div className="pointer-events-auto hidden md:flex items-center gap-2.5 rounded-2xl border border-stone-300/80 bg-white/95 px-3 py-1.5 shadow-md backdrop-blur-md">
          <span className="hidden lg:inline text-xs text-stone-500">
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
        </div>
      )}
    </header>
  );
}
