import {
  ArrowDownToLine,
  ArrowUpFromLine,
  Hand,
  Mountain,
  RotateCcw,
  Waves,
} from 'lucide-react';
import type { BrushSettings, InteractionMode, SculptTool } from '../../types/sandtray';

interface TopBarProps {
  mode: InteractionMode;
  brush: BrushSettings;
  onModeChange: (mode: InteractionMode) => void;
  onBrushChange: (patch: Partial<BrushSettings>) => void;
  onResetSand: () => void;
}

const SCULPT_TOOLS: { id: SculptTool; label: string; icon: typeof ArrowUpFromLine }[] = [
  { id: 'raise', label: 'Raise', icon: ArrowUpFromLine },
  { id: 'dig', label: 'Dig', icon: ArrowDownToLine },
  { id: 'smooth', label: 'Smooth', icon: Waves },
];

export function TopBar({
  mode,
  brush,
  onModeChange,
  onBrushChange,
  onResetSand,
}: TopBarProps) {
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

      {/* Right: Sculpt Controls (shown when in Sculpt mode) */}
      {mode === 'sculpt' ? (
        <div className="pointer-events-auto flex flex-wrap items-center gap-2.5 rounded-2xl border border-stone-300/80 bg-white/95 px-3 py-1.5 shadow-md backdrop-blur-md">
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
        <div className="pointer-events-auto hidden sm:flex items-center gap-2 rounded-2xl border border-stone-200/80 bg-white/80 px-3.5 py-2 text-xs text-stone-600 shadow-sm backdrop-blur-md">
          <span>Click an object to select · Drag across sand to move · Drag empty space to orbit</span>
        </div>
      )}
    </header>
  );
}
