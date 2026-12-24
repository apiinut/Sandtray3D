import { ArrowRight, Languages, Mountain, Paintbrush, Palette, Shapes } from 'lucide-react';
import {
  SAND_THEME_LIST,
  TRAY_COLOR_PRESETS,
  TRAY_INNER_COLOR_PRESETS,
  TRAY_SHAPE_LIST,
} from '../../data/catalog';
import { useLanguage } from '../../i18n/LanguageContext';
import type { SandThemeId, TrayShapeId } from '../../types/sandtray';
import { TrayShapeIcon } from './TrayShapeIcon';

interface SetupModalProps {
  trayShape: TrayShapeId;
  trayColor: string;
  trayInnerColor: string;
  trayFloorColor: string;
  sandTheme: SandThemeId;
  onSelectTrayShape: (shape: TrayShapeId) => void;
  onSelectTrayColor: (color: string) => void;
  onSelectTrayInnerColor: (color: string) => void;
  onSelectTrayFloorColor: (color: string) => void;
  onSelectSandTheme: (theme: SandThemeId) => void;
  onStart: () => void;
}

export function SetupModal({
  trayShape,
  trayColor,
  trayInnerColor,
  trayFloorColor,
  sandTheme,
  onSelectTrayShape,
  onSelectTrayColor,
  onSelectTrayInnerColor,
  onSelectTrayFloorColor,
  onSelectSandTheme,
  onStart,
}: SetupModalProps) {
  const { lang, t, toggleLang } = useLanguage();

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/35 p-3 sm:p-4 backdrop-blur-[2px]">
      <div className="flex max-h-[92dvh] w-full max-w-lg flex-col overflow-hidden rounded-3xl border border-stone-300/90 bg-white/95 shadow-2xl ring-1 ring-black/5 backdrop-blur-md">
        {/* Header */}
        <div className="shrink-0 border-b border-stone-200/70 px-4 py-3.5 sm:px-6 sm:py-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex h-9 w-9 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-2xl bg-amber-100 text-amber-800 shadow-sm">
                <Mountain className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <h1 className="text-base sm:text-lg font-bold tracking-tight text-stone-800">
                  {t.appTitle}{' '}
                  <span className="text-xs font-medium text-stone-400">{t.byAuthor}</span>
                </h1>
                <p className="text-[11px] sm:text-xs text-stone-500">
                  {t.setupSubtitle}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={toggleLang}
              className="flex shrink-0 items-center gap-1 rounded-xl border border-stone-200 bg-stone-50 px-2.5 py-1.5 text-xs font-semibold text-stone-700 transition-colors hover:bg-stone-100"
              title="Switch Language / สลับภาษา"
            >
              <Languages className="h-3.5 w-3.5 text-amber-700" />
              <span>{lang === 'th' ? 'TH' : 'EN'}</span>
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex flex-col gap-4 overflow-y-auto px-4 py-4 sm:gap-5 sm:px-6 sm:py-5">
          {/* 1. Tray Shape */}
          <section>
            <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-stone-600">
              <Shapes className="h-3.5 w-3.5 text-amber-700" />
              <span>{t.step1TrayShape}</span>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {TRAY_SHAPE_LIST.map((shape) => {
                const active = trayShape === shape.id;
                return (
                  <button
                    key={shape.id}
                    type="button"
                    onClick={() => onSelectTrayShape(shape.id)}
                    className={`flex flex-col items-center justify-center gap-1 rounded-2xl border px-2 py-2.5 text-center transition-all ${
                      active
                        ? 'border-amber-500 bg-amber-50 text-amber-900 shadow-sm ring-2 ring-amber-500/25'
                        : 'border-stone-200 bg-stone-50/80 text-stone-600 hover:border-stone-300 hover:bg-stone-100'
                    }`}
                  >
                    <TrayShapeIcon
                      shape={shape.id}
                      className={`h-5 w-5 sm:h-6 sm:w-6 ${
                        active ? 'text-amber-700' : 'text-stone-500'
                      }`}
                    />
                    <span className="text-[11px] font-semibold leading-tight">
                      {t.trayShapes[shape.id] ?? shape.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 2. Choose Tray Color */}
          <section>
            <div className="mb-2 flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-stone-600">
              <span className="flex items-center gap-1.5">
                <Paintbrush className="h-3.5 w-3.5 text-amber-700" />
                <span>{t.step2TrayColor}</span>
              </span>
              <label className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-stone-200 bg-stone-50 px-2 py-1 text-[11px] font-medium normal-case text-stone-600 hover:bg-stone-100">
                <span
                  className="h-3.5 w-3.5 rounded-full border border-black/15"
                  style={{ backgroundColor: trayColor }}
                />
                <span>{t.custom}</span>
                <input
                  type="color"
                  value={trayColor}
                  onChange={(e) => onSelectTrayColor(e.target.value)}
                  className="sr-only"
                />
              </label>
            </div>
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4 sm:gap-2">
              {TRAY_COLOR_PRESETS.map((preset) => {
                const active = trayColor.toLowerCase() === preset.color.toLowerCase();
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => onSelectTrayColor(preset.color)}
                    className={`flex items-center gap-2 rounded-xl border px-2.5 py-2 text-left text-xs font-medium transition-all ${
                      active
                        ? 'border-amber-500 bg-amber-50 text-amber-900 shadow-sm ring-2 ring-amber-500/25'
                        : 'border-stone-200 bg-stone-50/80 text-stone-700 hover:border-stone-300 hover:bg-stone-100'
                    }`}
                  >
                    <span
                      className="h-4 w-4 shrink-0 rounded-full border border-black/15 shadow-inner"
                      style={{ backgroundColor: preset.color }}
                    />
                    <span className="truncate text-[11px]">
                      {t.trayColors[preset.id] ?? preset.label}
                    </span>
                  </button>
                );
              })}
            </div>
            {/* Inner Tray Basin Color */}
            <div className="mt-3 pt-3 border-t border-stone-200/70">
              <div className="mb-2 flex items-center justify-between text-[11px] font-semibold text-stone-600">
                <span>{t.trayInnerColor}</span>
                <label className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-stone-200 bg-stone-50 px-2 py-1 text-[11px] font-medium text-stone-600 hover:bg-stone-100">
                  <span
                    className="h-3.5 w-3.5 rounded-full border border-black/15"
                    style={{ backgroundColor: trayInnerColor }}
                  />
                  <span>{t.custom}</span>
                  <input
                    type="color"
                    value={trayInnerColor}
                    onChange={(e) => onSelectTrayInnerColor(e.target.value)}
                    className="sr-only"
                  />
                </label>
              </div>
              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4 sm:gap-2">
                {TRAY_INNER_COLOR_PRESETS.map((preset) => {
                  const active = trayInnerColor.toLowerCase() === preset.color.toLowerCase();
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => onSelectTrayInnerColor(preset.color)}
                      className={`flex items-center gap-2 rounded-xl border px-2.5 py-2 text-left text-xs font-medium transition-all ${
                        active
                          ? 'border-amber-500 bg-amber-50 text-amber-900 shadow-sm ring-2 ring-amber-500/25'
                          : 'border-stone-200 bg-stone-50/80 text-stone-700 hover:border-stone-300 hover:bg-stone-100'
                      }`}
                    >
                      <span
                        className="h-4 w-4 shrink-0 rounded-full border border-black/15 shadow-inner"
                        style={{ backgroundColor: preset.color }}
                      />
                      <span className="truncate text-[11px]">
                        {t.trayInnerColors[preset.id] ?? preset.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
            {/* Tray Floor / Bottom Color */}
            <div className="mt-3 pt-3 border-t border-stone-200/70">
              <div className="mb-2 flex items-center justify-between text-[11px] font-semibold text-stone-600">
                <span>{t.trayFloorColor}</span>
                <label className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-stone-200 bg-stone-50 px-2 py-1 text-[11px] font-medium text-stone-600 hover:bg-stone-100">
                  <span
                    className="h-3.5 w-3.5 rounded-full border border-black/15"
                    style={{ backgroundColor: trayFloorColor }}
                  />
                  <span>{t.custom}</span>
                  <input
                    type="color"
                    value={trayFloorColor}
                    onChange={(e) => onSelectTrayFloorColor(e.target.value)}
                    className="sr-only"
                  />
                </label>
              </div>
              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4 sm:gap-2">
                {TRAY_INNER_COLOR_PRESETS.map((preset) => {
                  const active = trayFloorColor.toLowerCase() === preset.color.toLowerCase();
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => onSelectTrayFloorColor(preset.color)}
                      className={`flex items-center gap-2 rounded-xl border px-2.5 py-2 text-left text-xs font-medium transition-all ${
                        active
                          ? 'border-amber-500 bg-amber-50 text-amber-900 shadow-sm ring-2 ring-amber-500/25'
                          : 'border-stone-200 bg-stone-50/80 text-stone-700 hover:border-stone-300 hover:bg-stone-100'
                      }`}
                    >
                      <span
                        className="h-4 w-4 shrink-0 rounded-full border border-black/15 shadow-inner"
                        style={{ backgroundColor: preset.color }}
                      />
                      <span className="truncate text-[11px]">
                        {t.trayInnerColors[preset.id] ?? preset.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          {/* 3. Sand Theme */}
          <section>
            <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-stone-600">
              <Palette className="h-3.5 w-3.5 text-amber-700" />
              <span>{t.step3SandTheme}</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {SAND_THEME_LIST.map((theme) => {
                const active = sandTheme === theme.id;
                return (
                  <button
                    key={theme.id}
                    type="button"
                    onClick={() => onSelectSandTheme(theme.id)}
                    className={`flex items-center gap-2 rounded-xl border px-2.5 py-2 sm:px-3 sm:py-2.5 text-left text-xs font-medium transition-all ${
                      active
                        ? 'border-amber-500 bg-amber-50 text-amber-900 shadow-sm ring-2 ring-amber-500/25'
                        : 'border-stone-200 bg-stone-50/80 text-stone-700 hover:border-stone-300 hover:bg-stone-100'
                    }`}
                  >
                    <span
                      className="h-4 w-4 sm:h-5 sm:w-5 shrink-0 rounded-full border border-stone-300 shadow-inner"
                      style={{ backgroundColor: theme.swatch }}
                    />
                    <span className="truncate">
                      {t.sandThemes[theme.id] ?? theme.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        </div>

        {/* Sticky Footer CTA */}
        <div className="flex shrink-0 items-center justify-between border-t border-stone-200/80 bg-white/95 px-4 py-3 sm:px-6 sm:py-4">
          <span className="text-[11px] font-medium text-stone-400">Muzzy@2026</span>
          <button
            type="button"
            onClick={onStart}
            className="flex items-center gap-2 rounded-xl bg-amber-600 px-5 py-2.5 text-sm font-semibold text-white shadow-md transition-all hover:bg-amber-700 active:scale-[0.98]"
          >
            <span>{t.startSandtray}</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
