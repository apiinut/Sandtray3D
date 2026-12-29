import { memo, useState } from 'react';
import {
  AlignJustify,
  ArrowDownToLine,
  ArrowUpFromLine,
  Droplets,
  Hand,
  Languages,
  Lock,
  Mountain,
  Redo2,
  RefreshCw,
  RotateCcw,
  SlidersHorizontal,
  Trash2,
  Undo2,
  Unlock,
  Waves,
} from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';
import type { BrushSettings, InteractionMode, SculptTool } from '../../types/sandtray';

interface TopBarProps {
  mode: InteractionMode;
  brush: BrushSettings;
  canUndo: boolean;
  canRedo: boolean;
  hasObjects: boolean;
  isViewerMode?: boolean;
  isCameraLocked?: boolean;
  isCompact: boolean;
  isLandscapeCompact: boolean;
  onModeChange: (mode: InteractionMode) => void;
  onBrushChange: (patch: Partial<BrushSettings>) => void;
  onResetSand: () => void;
  onClearObjects: () => void;
  onRestart: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onToggleCameraLock?: () => void;
}

const SCULPT_TOOL_ICONS: { id: SculptTool; icon: typeof ArrowUpFromLine }[] = [
  { id: 'raise', icon: ArrowUpFromLine },
  { id: 'dig', icon: ArrowDownToLine },
  { id: 'smooth', icon: Waves },
  { id: 'rake', icon: AlignJustify },
  { id: 'water', icon: Droplets },
];

export const TopBar = memo(function TopBar({
  mode,
  brush,
  canUndo,
  canRedo,
  hasObjects,
  isViewerMode = false,
  isCameraLocked = false,
  isCompact,
  isLandscapeCompact,
  onModeChange,
  onBrushChange,
  onResetSand,
  onClearObjects,
  onRestart,
  onUndo,
  onRedo,
  onToggleCameraLock,
}: TopBarProps) {
  const { lang, t, toggleLang } = useLanguage();
  const [showCompactBrushSliders, setShowCompactBrushSliders] = useState(false);

  // ==================== VIEWER (READ-ONLY) HEADER ====================
  if (isViewerMode) {
    return (
      <header
        className={`pointer-events-none fixed z-30 flex items-center ${
          isCompact || isLandscapeCompact ? 'top-2 left-2 right-2 justify-between' : 'top-3 left-3'
        }`}
      >
        <div className="pointer-events-auto flex items-center gap-2 rounded-2xl border border-stone-300/80 bg-white/95 px-3 py-1.5 shadow-md backdrop-blur-md">
          <div className="flex items-center gap-2 pr-2 border-r border-stone-200">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-100 text-amber-800">
              <Mountain className="h-4 w-4" />
            </div>
            <div className="flex flex-col leading-none">
              <span className="text-xs sm:text-sm font-semibold tracking-tight text-stone-800">
                {t.appTitle}
              </span>
              <span className="mt-0.5 text-[9px] sm:text-[10px] font-medium text-stone-400">
                {t.byAuthor}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={toggleLang}
            title="Switch Language / สลับภาษา"
            className="flex h-7 items-center gap-1 rounded-xl px-2 text-xs font-semibold text-stone-700 transition-colors hover:bg-stone-100 active:scale-95"
          >
            <Languages className="h-3.5 w-3.5 text-amber-700" />
            <span>{lang === 'th' ? 'ไทย' : 'EN'}</span>
          </button>
          {onToggleCameraLock && (
            <button
              type="button"
              onClick={onToggleCameraLock}
              title={isCameraLocked ? t.unlockCamera : t.lockCamera}
              aria-label={isCameraLocked ? t.unlockCamera : t.lockCamera}
              aria-pressed={isCameraLocked}
              className={`flex h-7 w-7 items-center justify-center rounded-xl border transition-all active:scale-95 ${
                isCameraLocked
                  ? 'border-amber-500 bg-amber-500 text-white shadow-sm'
                  : 'border-stone-200 bg-stone-50 text-stone-600 hover:bg-stone-100'
              }`}
            >
              {isCameraLocked ? (
                <Lock className="h-3.5 w-3.5" />
              ) : (
                <Unlock className="h-3.5 w-3.5" />
              )}
            </button>
          )}
        </div>
      </header>
    );
  }

  const getToolLabel = (id: SculptTool) => {
    switch (id) {
      case 'raise':
        return t.raise;
      case 'dig':
        return t.dig;
      case 'smooth':
        return t.smooth;
      case 'rake':
        return t.rake;
      case 'water':
        return t.water;
    }
  };

  // ==================== PHONE LANDSCAPE: ULTRA-SLIM SINGLE ROW ====================
  if (isLandscapeCompact) {
    return (
      <header className="pointer-events-none fixed top-2 left-2 right-2 z-30 flex flex-col gap-1.5">
        <div className="flex w-full items-center justify-between gap-1.5">
          {/* Left: Compact Logo + Sculpt/Move + Undo/Redo + Lang */}
          <div className="pointer-events-auto flex items-center gap-1.5 rounded-2xl border border-stone-300/80 bg-white/95 px-2 py-1 shadow-md backdrop-blur-md">
            <div className="flex items-center gap-1.5 pr-1.5 border-r border-stone-200">
              <div className="flex h-6 w-6 items-center justify-center rounded-lg bg-amber-100 text-amber-800">
                <Mountain className="h-3.5 w-3.5" />
              </div>
              <div className="flex flex-col leading-none">
                <span className="text-[11px] font-semibold tracking-tight text-stone-800">
                  {t.appTitle}
                </span>
                <span className="text-[8px] font-medium text-stone-400">{t.byAuthor}</span>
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
                {t.sculpt}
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
                {t.move}
              </button>
            </div>

            <div className="h-4 w-px bg-stone-200" />

            <div className="flex items-center gap-0.5">
              <button
                type="button"
                onClick={onUndo}
                disabled={!canUndo}
                title={t.undo}
                aria-label={t.undo}
                className={`flex h-7 w-7 items-center justify-center rounded-xl transition-all ${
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
                title={t.redo}
                aria-label={t.redo}
                className={`flex h-7 w-7 items-center justify-center rounded-xl transition-all ${
                  canRedo
                    ? 'text-stone-700 hover:bg-stone-100 active:scale-95'
                    : 'cursor-not-allowed text-stone-300'
                }`}
              >
                <Redo2 className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={toggleLang}
                title="Switch Language / สลับภาษา"
                className="flex h-7 items-center gap-1 rounded-xl px-1.5 text-[10px] font-bold text-stone-700 hover:bg-stone-100 active:scale-95"
              >
                <Languages className="h-3 w-3 text-amber-700" />
                <span>{lang === 'th' ? 'TH' : 'EN'}</span>
              </button>
              {onToggleCameraLock && (
                <button
                  type="button"
                  onClick={onToggleCameraLock}
                  title={isCameraLocked ? t.unlockCamera : t.lockCamera}
                  aria-label={isCameraLocked ? t.unlockCamera : t.lockCamera}
                  aria-pressed={isCameraLocked}
                  className={`flex h-7 w-7 items-center justify-center rounded-xl border transition-all active:scale-95 ${
                    isCameraLocked
                      ? 'border-amber-500 bg-amber-500 text-white shadow-sm'
                      : 'border-stone-200 bg-stone-50 text-stone-600 hover:bg-stone-100'
                  }`}
                >
                  {isCameraLocked ? (
                    <Lock className="h-3.5 w-3.5" />
                  ) : (
                    <Unlock className="h-3.5 w-3.5" />
                  )}
                </button>
              )}
            </div>
          </div>

          {/* Right: Sculpt tools (if sculpt) + Reset */}
          <div className="pointer-events-auto flex items-center gap-1 rounded-2xl border border-stone-300/80 bg-white/95 p-1 shadow-md backdrop-blur-md">
            {mode === 'sculpt' && (
              <>
                {SCULPT_TOOL_ICONS.map(({ id, icon: Icon }) => {
                  const label = getToolLabel(id);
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
                      title={id === 'water' ? t.waterTooltip : label}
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
                  title={t.brushSettings}
                  aria-label={t.brushSettings}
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
              title={t.resetSandTooltip}
              className="flex items-center gap-1 rounded-xl border border-stone-200 bg-stone-50 px-2 py-1 text-[11px] font-medium text-stone-700 active:scale-95"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>{t.reset}</span>
            </button>

            <button
              type="button"
              onClick={onClearObjects}
              disabled={!hasObjects}
              title={t.clearObjectsTooltip}
              aria-label={t.clearObjects}
              className={`flex items-center gap-1 rounded-xl border px-2 py-1 text-[11px] font-medium transition-colors ${
                hasObjects
                  ? 'border-red-200 bg-red-50 text-red-700 active:scale-95'
                  : 'cursor-not-allowed border-stone-200/70 bg-stone-50 text-stone-300'
              }`}
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span className="hidden md:inline">{t.clear}</span>
            </button>

            <button
              type="button"
              onClick={onRestart}
              title={t.restartTooltip}
              aria-label={t.restart}
              className="flex items-center gap-1 rounded-xl border border-amber-200 bg-amber-50 px-2 py-1 text-[11px] font-medium text-amber-800 active:scale-95"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span className="hidden lg:inline">{t.restart}</span>
            </button>
          </div>
        </div>

        {/* Collapsible Brush Sliders Popover (right-aligned) */}
        {mode === 'sculpt' && showCompactBrushSliders && (
          <div className="pointer-events-auto ml-auto flex items-center gap-4 rounded-2xl border border-stone-300/80 bg-white/95 px-3 py-1.5 shadow-md backdrop-blur-md">
            {brush.tool === 'rake' ? (
              <div className="flex items-center gap-1.5 text-[11px] text-stone-600">
                <span className="font-medium">{t.rakeGrooves}</span>
                <div className="flex items-center rounded-lg bg-stone-100 p-0.5">
                  {([3, 4, 5] as const).map((n) => {
                    const active = (brush.rakeGrooves ?? 3) === n;
                    return (
                      <button
                        key={n}
                        type="button"
                        onClick={() => onBrushChange({ rakeGrooves: n })}
                        className={`rounded-md px-2 py-0.5 text-[11px] font-semibold transition-all ${
                          active
                            ? 'bg-amber-600 text-white shadow-sm'
                            : 'text-stone-600 hover:bg-white'
                        }`}
                      >
                        {n}
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              <label className="flex items-center gap-2 text-[11px] text-stone-600">
                <span className="font-medium">{t.size}</span>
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
            )}
            <label className="flex items-center gap-2 text-[11px] text-stone-600">
              <span className="font-medium">{t.strength}</span>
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

  // ==================== PHONE PORTRAIT: UNIFIED TOP ROW + SCULPT SUB-ROW ====================
  if (isCompact) {
    return (
      <header className="pointer-events-none fixed top-2 left-1.5 right-1.5 z-30 flex flex-col gap-1.5">
        {/* Row 1: Brand (always visible) + Sculpt/Move + Undo/Redo + Lang + Lock + Reset/Clear/Restart */}
        <div className="pointer-events-auto flex w-full items-center justify-between gap-0.5 rounded-2xl border border-stone-300/80 bg-white/95 px-1.5 py-1.5 shadow-md backdrop-blur-md">
          {/* Brand (app name + by Muzzy always visible) */}
          <div className="flex shrink-0 items-center gap-1">
            <div className="hidden min-[430px]:flex h-6 w-6 items-center justify-center rounded-lg bg-amber-100 text-amber-800">
              <Mountain className="h-3.5 w-3.5" />
            </div>
            <div className="flex flex-col leading-none">
              <span className="text-[10px] font-bold tracking-tight text-stone-800 whitespace-nowrap">
                {t.appTitle}
              </span>
              <span className="mt-0.5 text-[7.5px] font-medium text-stone-400 whitespace-nowrap">
                {t.byAuthor}
              </span>
            </div>
          </div>

          <div className="hidden min-[390px]:block h-4 w-px shrink-0 bg-stone-200" />

          {/* Sculpt / Move Toggle */}
          <div className="flex shrink-0 items-center rounded-xl bg-stone-100 p-0.5">
            <button
              type="button"
              onClick={() => onModeChange('sculpt')}
              className={`rounded-lg px-1.5 py-1 text-[9.5px] font-semibold whitespace-nowrap transition-all ${
                mode === 'sculpt'
                  ? 'bg-amber-600 text-white shadow-sm'
                  : 'text-stone-600'
              }`}
            >
              {t.sculpt}
            </button>
            <button
              type="button"
              onClick={() => {
                onModeChange('select');
                setShowCompactBrushSliders(false);
              }}
              className={`rounded-lg px-1.5 py-1 text-[9.5px] font-semibold whitespace-nowrap transition-all ${
                mode === 'select'
                  ? 'bg-amber-600 text-white shadow-sm'
                  : 'text-stone-600'
              }`}
            >
              {t.move}
            </button>
          </div>

          <div className="hidden min-[390px]:block h-4 w-px shrink-0 bg-stone-200" />

          {/* Undo / Redo */}
          <div className="flex shrink-0 items-center">
            <button
              type="button"
              onClick={onUndo}
              disabled={!canUndo}
              title={t.undo}
              aria-label={t.undo}
              className={`flex h-6 w-5 items-center justify-center rounded-lg transition-all ${
                canUndo
                  ? 'text-stone-700 hover:bg-stone-100 active:scale-95'
                  : 'cursor-not-allowed text-stone-300'
              }`}
            >
              <Undo2 className="h-3 w-3" />
            </button>
            <button
              type="button"
              onClick={onRedo}
              disabled={!canRedo}
              title={t.redo}
              aria-label={t.redo}
              className={`flex h-6 w-5 items-center justify-center rounded-lg transition-all ${
                canRedo
                  ? 'text-stone-700 hover:bg-stone-100 active:scale-95'
                  : 'cursor-not-allowed text-stone-300'
              }`}
            >
              <Redo2 className="h-3 w-3" />
            </button>
          </div>

          <div className="hidden min-[390px]:block h-4 w-px shrink-0 bg-stone-200" />

          {/* Language + Lock + Reset Sand + Clear Objects + Restart */}
          <div className="flex shrink-0 items-center gap-0.5">
            <button
              type="button"
              onClick={toggleLang}
              title="Switch Language / สลับภาษา"
              className="flex h-6 shrink-0 items-center justify-center rounded-lg border border-stone-200 bg-stone-50 px-1 text-[9.5px] font-bold text-stone-700 active:scale-95"
            >
              {lang === 'th' ? 'TH' : 'EN'}
            </button>
            {onToggleCameraLock && (
              <button
                type="button"
                onClick={onToggleCameraLock}
                title={isCameraLocked ? t.unlockCamera : t.lockCamera}
                aria-label={isCameraLocked ? t.unlockCamera : t.lockCamera}
                aria-pressed={isCameraLocked}
                className={`flex h-6 w-[22px] shrink-0 items-center justify-center rounded-lg border transition-all active:scale-95 ${
                  isCameraLocked
                    ? 'border-amber-500 bg-amber-500 text-white shadow-sm'
                    : 'border-stone-200 bg-stone-50 text-stone-600'
                }`}
              >
                {isCameraLocked ? (
                  <Lock className="h-3 w-3" />
                ) : (
                  <Unlock className="h-3 w-3" />
                )}
              </button>
            )}
            <button
              type="button"
              onClick={onResetSand}
              title={t.resetSandTooltip}
              aria-label={t.resetSand}
              className="flex h-6 w-[22px] shrink-0 items-center justify-center rounded-lg border border-stone-200 bg-stone-50 text-stone-700 active:scale-95"
            >
              <RotateCcw className="h-3 w-3" />
            </button>
            <button
              type="button"
              onClick={onClearObjects}
              disabled={!hasObjects}
              title={t.clearObjectsTooltip}
              aria-label={t.clearObjects}
              className={`flex h-6 w-[22px] shrink-0 items-center justify-center rounded-lg border transition-colors ${
                hasObjects
                  ? 'border-red-200 bg-red-50 text-red-700 active:scale-95'
                  : 'cursor-not-allowed border-stone-200/70 bg-stone-50 text-stone-300'
              }`}
            >
              <Trash2 className="h-3 w-3" />
            </button>
            <button
              type="button"
              onClick={onRestart}
              title={t.restartTooltip}
              aria-label={t.restart}
              className="flex h-6 w-[22px] shrink-0 items-center justify-center rounded-lg border border-amber-200 bg-amber-50 text-amber-800 active:scale-95"
            >
              <RefreshCw className="h-3 w-3" />
            </button>
          </div>
        </div>

        {/* Row 2 (Sculpt mode only): Compact Raise / Dig / Smooth / Water + Brush settings */}
        {mode === 'sculpt' && (
          <div className="flex w-full flex-col items-center gap-1.5">
            <div className="pointer-events-auto flex max-w-full items-center gap-1 overflow-x-auto no-scrollbar rounded-2xl border border-stone-300/80 bg-white/95 p-1 shadow-sm backdrop-blur-md">
              {SCULPT_TOOL_ICONS.map(({ id, icon: Icon }) => {
                const label = getToolLabel(id);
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
                    title={id === 'water' ? t.waterTooltip : label}
                    className={`flex shrink-0 items-center gap-1 rounded-xl px-2 py-1 text-[11px] font-medium transition-all ${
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
                title={t.brushSettings}
                aria-label={t.brushSettings}
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-xl transition-all ${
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
                {brush.tool === 'rake' ? (
                  <div className="flex flex-col gap-1 text-[11px] text-stone-600">
                    <span className="font-medium">{t.rakeGrooves}</span>
                    <div className="grid grid-cols-3 gap-1 rounded-lg bg-stone-100 p-0.5">
                      {([3, 4, 5] as const).map((n) => {
                        const active = (brush.rakeGrooves ?? 3) === n;
                        return (
                          <button
                            key={n}
                            type="button"
                            onClick={() => onBrushChange({ rakeGrooves: n })}
                            className={`rounded-md py-1 text-xs font-semibold transition-all ${
                              active
                                ? 'bg-amber-600 text-white shadow-sm'
                                : 'text-stone-600 hover:bg-white'
                            }`}
                          >
                            {n}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  <label className="flex flex-col gap-1 text-[11px] text-stone-600">
                    <span className="flex justify-between font-medium">
                      <span>{t.brushSize}</span>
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
                )}
                <label className="flex flex-col gap-1 text-[11px] text-stone-600">
                  <span className="flex justify-between font-medium">
                    <span>{t.strength}</span>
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
      {/* Left: Title + Mode Toggle + Undo/Redo + Language */}
      <div className="pointer-events-auto flex items-center gap-2 rounded-2xl border border-stone-300/80 bg-white/95 px-3 py-1.5 shadow-md backdrop-blur-md">
        <div className="flex items-center gap-2 pr-2 border-r border-stone-200">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-100 text-amber-800">
            <Mountain className="h-4 w-4" />
          </div>
          <div className="flex flex-col leading-none">
            <span className="text-sm font-semibold tracking-tight text-stone-800">
              {t.appTitle}
            </span>
            <span className="mt-0.5 text-[10px] font-medium text-stone-400">
              {t.byAuthor}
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
            {t.sculpt}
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
            {t.moveSelect}
          </button>
        </div>

        <div className="h-5 w-px bg-stone-200" />

        {/* Undo / Redo + Language Toggle attached right next to Move/Select */}
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={onUndo}
            disabled={!canUndo}
            title={t.undo}
            aria-label={t.undo}
            className={`flex h-8 w-8 items-center justify-center rounded-xl transition-all ${
              canUndo
                ? 'text-stone-700 hover:bg-stone-100 hover:text-stone-950 active:scale-95'
                : 'cursor-not-allowed text-stone-300'
            }`}
          >
            <Undo2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onRedo}
            disabled={!canRedo}
            title={t.redo}
            aria-label={t.redo}
            className={`flex h-8 w-8 items-center justify-center rounded-xl transition-all ${
              canRedo
                ? 'text-stone-700 hover:bg-stone-100 hover:text-stone-950 active:scale-95'
                : 'cursor-not-allowed text-stone-300'
            }`}
          >
            <Redo2 className="h-4 w-4" />
          </button>
          <div className="mx-0.5 h-4 w-px bg-stone-200" />
          <button
            type="button"
            onClick={toggleLang}
            title="Switch Language / สลับภาษา"
            className="flex h-8 items-center gap-1 rounded-xl px-2 text-xs font-semibold text-stone-700 transition-colors hover:bg-stone-100 hover:text-stone-950 active:scale-95"
          >
            <Languages className="h-3.5 w-3.5 text-amber-700" />
            <span>{lang === 'th' ? 'ไทย' : 'EN'}</span>
          </button>
          {onToggleCameraLock && (
            <button
              type="button"
              onClick={onToggleCameraLock}
              title={isCameraLocked ? t.unlockCamera : t.lockCamera}
              aria-label={isCameraLocked ? t.unlockCamera : t.lockCamera}
              aria-pressed={isCameraLocked}
              className={`flex h-8 w-8 items-center justify-center rounded-xl border transition-all active:scale-95 ${
                isCameraLocked
                  ? 'border-amber-500 bg-amber-500 text-white shadow-sm hover:bg-amber-600'
                  : 'border-stone-200 bg-stone-50 text-stone-600 hover:bg-stone-100 hover:text-stone-950'
              }`}
            >
              {isCameraLocked ? (
                <Lock className="h-3.5 w-3.5" />
              ) : (
                <Unlock className="h-3.5 w-3.5" />
              )}
            </button>
          )}
        </div>
      </div>

      {/* Right: Sculpt Controls or Move/Select Hint + Reset Sand */}
      {mode === 'sculpt' ? (
        <div className="pointer-events-auto flex flex-wrap items-center gap-2.5 rounded-2xl border border-stone-300/80 bg-white/95 px-3 py-1.5 shadow-md backdrop-blur-md">
          {/* Raise / Dig / Smooth / Water */}
          <div className="flex items-center gap-1 rounded-xl bg-stone-100 p-1">
            {SCULPT_TOOL_ICONS.map(({ id, icon: Icon }) => {
              const label = getToolLabel(id);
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
                  title={id === 'water' ? t.waterTooltip : label}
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

          {/* Brush Size slider (or 3/4/5 groove selector for Rake, hidden for Water) */}
          {brush.tool === 'water' ? (
            <span className="hidden lg:inline px-1 text-xs text-sky-700">
              {t.waterHint}
            </span>
          ) : (
            <>
              {brush.tool === 'rake' ? (
                <div className="flex items-center gap-1.5 text-xs text-stone-600">
                  <span className="font-medium">{t.rakeGrooves}</span>
                  <div className="flex items-center rounded-xl bg-stone-100 p-0.5">
                    {([3, 4, 5] as const).map((n) => {
                      const active = (brush.rakeGrooves ?? 3) === n;
                      return (
                        <button
                          key={n}
                          type="button"
                          onClick={() => onBrushChange({ rakeGrooves: n })}
                          className={`rounded-lg px-2 py-0.5 text-xs font-semibold transition-all ${
                            active
                              ? 'bg-amber-600 text-white shadow-sm'
                              : 'text-stone-600 hover:bg-white'
                          }`}
                        >
                          {n}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <label className="flex items-center gap-2 text-xs text-stone-600">
                  <span className="font-medium">{t.size}</span>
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
              )}

              {/* Brush Strength slider */}
              <label className="flex items-center gap-1.5 text-xs text-stone-600">
                <span className="font-medium">{t.strength}</span>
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
            title={t.resetSandTooltip}
            className="flex items-center gap-1.5 rounded-xl border border-stone-200 bg-stone-50 px-2.5 py-1.5 text-xs font-medium text-stone-700 transition-colors hover:bg-stone-100 hover:text-stone-900"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            {t.resetSand}
          </button>

          {/* Clear Objects */}
          <button
            type="button"
            onClick={onClearObjects}
            disabled={!hasObjects}
            title={t.clearObjectsTooltip}
            className={`flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-medium transition-colors ${
              hasObjects
                ? 'border-red-200 bg-red-50/80 text-red-700 hover:bg-red-100'
                : 'cursor-not-allowed border-stone-200/70 bg-stone-50 text-stone-300'
            }`}
          >
            <Trash2 className="h-3.5 w-3.5" />
            {t.clearObjects}
          </button>

          {/* Restart */}
          <button
            type="button"
            onClick={onRestart}
            title={t.restartTooltip}
            className="flex items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50/90 px-2.5 py-1.5 text-xs font-medium text-amber-800 transition-colors hover:bg-amber-100"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            {t.restart}
          </button>
        </div>
      ) : (
        <div className="pointer-events-auto flex items-center gap-2 rounded-2xl border border-stone-300/80 bg-white/95 px-3 py-1.5 shadow-md backdrop-blur-md">
          <span className="hidden 2xl:inline text-xs text-stone-500">
            {t.selectHint}
          </span>
          <button
            type="button"
            onClick={onResetSand}
            title={t.resetSandTooltip}
            className="flex items-center gap-1.5 rounded-xl border border-stone-200 bg-stone-50 px-2.5 py-1.5 text-xs font-medium text-stone-700 transition-colors hover:bg-stone-100 hover:text-stone-900"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            {t.resetSand}
          </button>
          <button
            type="button"
            onClick={onClearObjects}
            disabled={!hasObjects}
            title={t.clearObjectsTooltip}
            className={`flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-medium transition-colors ${
              hasObjects
                ? 'border-red-200 bg-red-50/80 text-red-700 hover:bg-red-100'
                : 'cursor-not-allowed border-stone-200/70 bg-stone-50 text-stone-300'
            }`}
          >
            <Trash2 className="h-3.5 w-3.5" />
            {t.clearObjects}
          </button>
          <button
            type="button"
            onClick={onRestart}
            title={t.restartTooltip}
            className="flex items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50/90 px-2.5 py-1.5 text-xs font-medium text-amber-800 transition-colors hover:bg-amber-100"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            {t.restart}
          </button>
        </div>
      )}
    </header>
  );
});
