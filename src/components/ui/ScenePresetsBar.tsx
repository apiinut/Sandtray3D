import { memo, useRef, useState } from 'react';
import {
  Camera,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Download,
  Droplets,
  Eye,
  FolderOpen,
  LogIn,
  Mic,
  MicOff,
  Paintbrush,
  Palette,
  Radio,
  Save,
  Shapes,
  Shield,
  ShieldCheck,
  SlidersHorizontal,
  Square,
  Video,
  X,
} from 'lucide-react';
import {
  CAMERA_PRESET_LIST,
  SAND_THEME_LIST,
  TRAY_COLOR_PRESETS,
  TRAY_INNER_COLOR_PRESETS,
  TRAY_SHAPE_LIST,
} from '../../data/catalog';
import { formatDuration } from '../../hooks/useVideoRecorder';
import type { LiveRole } from '../../hooks/useLiveSession';
import { useLanguage } from '../../i18n/LanguageContext';
import type { CameraPreset, SandThemeId, TrayShapeId } from '../../types/sandtray';
import { TrayShapeIcon } from './TrayShapeIcon';

interface ScenePresetsBarProps {
  cameraPreset: CameraPreset;
  sandTheme: SandThemeId;
  trayShape: TrayShapeId;
  trayColor: string;
  trayInnerColor: string;
  trayFloorColor: string;
  hasWater: boolean;
  isWaterToolActive: boolean;
  isRecording: boolean;
  isMicEnabled: boolean;
  isRecordingAudio: boolean;
  recordingSeconds: number;
  isAdminMode: boolean;
  liveRole: LiveRole;
  liveRoomCode: string;
  liveViewerCount: number;
  isCompact: boolean;
  isLandscapeCompact: boolean;
  onSelectCameraPreset: (preset: CameraPreset) => void;
  onSelectSandTheme: (theme: SandThemeId) => void;
  onSelectTrayShape: (shape: TrayShapeId) => void;
  onSelectTrayColor: (color: string) => void;
  onSelectTrayInnerColor: (color: string) => void;
  onSelectTrayFloorColor: (color: string) => void;
  onActivateWaterTool: () => void;
  onDrainAllWater: () => void;
  onSaveScene: () => void;
  onLoadScene: (file: File) => void;
  onTakeSnapshot: () => void;
  onToggleRecordVideo: () => void;
  onToggleRecordMic: () => void;
  onToggleAdminMode: () => void;
  onOpenLiveModal: (mode: 'host' | 'join') => void;
  mobileOpen: boolean;
  onMobileClose: () => void;
}

export const ScenePresetsBar = memo(function ScenePresetsBar({
  cameraPreset,
  sandTheme,
  trayShape,
  trayColor,
  trayInnerColor,
  trayFloorColor,
  hasWater,
  isWaterToolActive,
  isRecording,
  isMicEnabled,
  isRecordingAudio,
  recordingSeconds,
  isAdminMode,
  liveRole,
  liveRoomCode,
  liveViewerCount,
  isCompact,
  isLandscapeCompact,
  onSelectCameraPreset,
  onSelectSandTheme,
  onSelectTrayShape,
  onSelectTrayColor,
  onSelectTrayInnerColor,
  onSelectTrayFloorColor,
  onActivateWaterTool,
  onDrainAllWater,
  onSaveScene,
  onLoadScene,
  onTakeSnapshot,
  onToggleRecordVideo,
  onToggleRecordMic,
  onToggleAdminMode,
  onOpenLiveModal,
  mobileOpen,
  onMobileClose,
}: ScenePresetsBarProps) {
  const { t } = useLanguage();
  const isViewerMode = liveRole === 'viewer';
  const [collapsed, setCollapsed] = useState(false);
  const [openTrayColor, setOpenTrayColor] = useState(false);
  const [openSandTheme, setOpenSandTheme] = useState(false);
  const [openTrayShape, setOpenTrayShape] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const activeSandThemeConfig = SAND_THEME_LIST.find((th) => th.id === sandTheme);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onLoadScene(file);
      onMobileClose();
    }
    e.target.value = '';
  };

  const renderSections = (isBottomSheet: boolean) => (
    <div className="min-h-0 flex-1 flex flex-col gap-3 overflow-y-auto p-3">
      {/* Live Session Launcher: split into Live (Host) & Join (Viewer) buttons */}
      {!isViewerMode && (
        liveRole === 'host' ? (
          <button
            type="button"
            onClick={() => {
              onOpenLiveModal('host');
              if (isCompact) onMobileClose();
            }}
            className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-2.5 py-2 text-xs font-semibold text-white shadow-sm transition-all hover:bg-emerald-700 active:scale-[0.98]"
          >
            <span className="h-2 w-2 animate-pulse rounded-full bg-white" />
            <span>
              {t.liveSessionHosting} · {liveRoomCode} ({liveViewerCount})
            </span>
          </button>
        ) : (
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => {
                onOpenLiveModal('host');
                if (isCompact) onMobileClose();
              }}
              className="flex items-center justify-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50/90 px-2 py-2 text-xs font-semibold text-emerald-800 shadow-sm transition-all hover:bg-emerald-100 active:scale-[0.98]"
            >
              <Radio className="h-3.5 w-3.5 shrink-0 text-emerald-700" />
              <span>{t.liveBtn}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onOpenLiveModal('join');
                if (isCompact) onMobileClose();
              }}
              className="flex items-center justify-center gap-1.5 rounded-xl border border-sky-200 bg-sky-50/90 px-2 py-2 text-xs font-semibold text-sky-800 shadow-sm transition-all hover:bg-sky-100 active:scale-[0.98]"
            >
              <LogIn className="h-3.5 w-3.5 shrink-0 text-sky-700" />
              <span>{t.joinBtn}</span>
            </button>
          </div>
        )
      )}

      {/* Camera Presets */}
      <section>
        <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-stone-500">
          <Eye className="h-3.5 w-3.5 text-amber-700" />
          <span>{t.cameraView}</span>
        </div>
        <div className={isBottomSheet ? 'grid grid-cols-3 gap-1.5' : 'flex flex-col gap-1'}>
          {CAMERA_PRESET_LIST.map((preset) => {
            const active = cameraPreset === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => onSelectCameraPreset(preset.id)}
                className={`rounded-xl px-2.5 py-1.5 text-xs font-medium transition-all ${
                  isBottomSheet ? 'text-center' : 'text-left'
                } ${
                  active
                    ? 'bg-amber-600 text-white shadow-sm'
                    : 'bg-stone-100/90 text-stone-700 hover:bg-stone-200/80'
                }`}
              >
                {t.cameraPresets[preset.id] ?? preset.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* Tray Color (collapsible dropdown, collapsed by default; hidden for View-Only observers) */}
      {!isViewerMode && (
      <>
      <section className="border-t border-stone-200/70 pt-2.5">
        <button
          type="button"
          onClick={() => setOpenTrayColor((v) => !v)}
          className="flex w-full items-center justify-between rounded-lg py-0.5 text-[11px] font-semibold uppercase tracking-wider text-stone-500 transition-colors hover:text-stone-800"
        >
          <span className="flex items-center gap-1.5">
            <Paintbrush className="h-3.5 w-3.5 text-amber-700" />
            <span>{t.trayColor}</span>
          </span>
          <span className="flex items-center gap-1">
            <span
              className="h-3 w-3 rounded-full border border-black/15 shadow-inner"
              style={{ backgroundColor: trayColor }}
              title={t.trayRimColor}
            />
            <span
              className="h-3 w-3 rounded-full border border-black/15 shadow-inner"
              style={{ backgroundColor: trayInnerColor }}
              title={t.trayInnerColor}
            />
            <span
              className="h-3 w-3 rounded-full border border-black/15 shadow-inner"
              style={{ backgroundColor: trayFloorColor }}
              title={t.trayFloorColor}
            />
            {openTrayColor ? (
              <ChevronUp className="h-3.5 w-3.5 text-stone-400" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5 text-stone-400" />
            )}
          </span>
        </button>

        {openTrayColor && (
          <div className="mt-2 flex flex-col gap-2.5">
            {/* Outer Rim Color */}
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-semibold text-stone-500">{t.trayRimColor}</span>
                <label
                  title={t.pickCustomColor}
                  className="flex cursor-pointer items-center gap-1 rounded-md border border-stone-200 bg-stone-50 px-1.5 py-0.5 text-[10px] font-medium text-stone-600 hover:bg-stone-100"
                >
                  <span
                    className="h-2.5 w-2.5 rounded-full border border-stone-300"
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
              <div className={isBottomSheet ? 'grid grid-cols-8 gap-1.5' : 'grid grid-cols-4 gap-1.5'}>
                {TRAY_COLOR_PRESETS.map((preset) => {
                  const active = trayColor.toLowerCase() === preset.color.toLowerCase();
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      title={t.trayColors[preset.id] ?? preset.label}
                      onClick={() => onSelectTrayColor(preset.color)}
                      className={`group flex h-7 items-center justify-center rounded-lg border transition-all ${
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
            </div>

            {/* Inner Tray Basin Color */}
            <div className="flex flex-col gap-1.5 border-t border-stone-200/60 pt-2">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-semibold text-stone-500">{t.trayInnerColor}</span>
                <label
                  title={t.pickCustomInnerColor}
                  className="flex cursor-pointer items-center gap-1 rounded-md border border-stone-200 bg-stone-50 px-1.5 py-0.5 text-[10px] font-medium text-stone-600 hover:bg-stone-100"
                >
                  <span
                    className="h-2.5 w-2.5 rounded-full border border-stone-300"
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
              <div className={isBottomSheet ? 'grid grid-cols-8 gap-1.5' : 'grid grid-cols-4 gap-1.5'}>
                {TRAY_INNER_COLOR_PRESETS.map((preset) => {
                  const active = trayInnerColor.toLowerCase() === preset.color.toLowerCase();
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      title={t.trayInnerColors[preset.id] ?? preset.label}
                      onClick={() => onSelectTrayInnerColor(preset.color)}
                      className={`group flex h-7 items-center justify-center rounded-lg border transition-all ${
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
            </div>
            {/* Tray Floor / Bottom Color */}
            <div className="flex flex-col gap-1.5 border-t border-stone-200/60 pt-2">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-semibold text-stone-500">{t.trayFloorColor}</span>
                <label
                  title={t.pickCustomFloorColor}
                  className="flex cursor-pointer items-center gap-1 rounded-md border border-stone-200 bg-stone-50 px-1.5 py-0.5 text-[10px] font-medium text-stone-600 hover:bg-stone-100"
                >
                  <span
                    className="h-2.5 w-2.5 rounded-full border border-stone-300"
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
              <div className={isBottomSheet ? 'grid grid-cols-8 gap-1.5' : 'grid grid-cols-4 gap-1.5'}>
                {TRAY_INNER_COLOR_PRESETS.map((preset) => {
                  const active = trayFloorColor.toLowerCase() === preset.color.toLowerCase();
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      title={t.trayInnerColors[preset.id] ?? preset.label}
                      onClick={() => onSelectTrayFloorColor(preset.color)}
                      className={`group flex h-7 items-center justify-center rounded-lg border transition-all ${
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
            </div>
          </div>
        )}
      </section>

      {/* Sand Themes (collapsible dropdown, collapsed by default) */}
      <section className="border-t border-stone-200/70 pt-2.5">
        <button
          type="button"
          onClick={() => setOpenSandTheme((v) => !v)}
          className="flex w-full items-center justify-between rounded-lg py-0.5 text-[11px] font-semibold uppercase tracking-wider text-stone-500 transition-colors hover:text-stone-800"
        >
          <span className="flex items-center gap-1.5">
            <Palette className="h-3.5 w-3.5 text-amber-700" />
            <span>{t.sandTheme}</span>
          </span>
          <span className="flex items-center gap-1.5">
            {activeSandThemeConfig && (
              <span
                className="h-3 w-3 rounded-full border border-stone-300 shadow-inner"
                style={{ backgroundColor: activeSandThemeConfig.swatch }}
              />
            )}
            {openSandTheme ? (
              <ChevronUp className="h-3.5 w-3.5 text-stone-400" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5 text-stone-400" />
            )}
          </span>
        </button>

        {openSandTheme && (
          <div className="mt-2">
            <div className={isBottomSheet ? 'grid grid-cols-2 gap-1.5' : 'grid grid-cols-1 gap-1'}>
              {SAND_THEME_LIST.map((theme) => {
                const active = sandTheme === theme.id;
                return (
                  <button
                    key={theme.id}
                    type="button"
                    onClick={() => onSelectSandTheme(theme.id)}
                    className={`flex items-center gap-2 rounded-xl border px-2.5 py-1.5 text-left text-xs font-medium transition-all ${
                      active
                        ? 'border-amber-500 bg-amber-50/90 text-amber-900 shadow-sm'
                        : 'border-transparent bg-stone-100/80 text-stone-700 hover:bg-stone-200/70'
                    }`}
                  >
                    <span
                      className="h-4 w-4 shrink-0 rounded-full border border-stone-300 shadow-inner"
                      style={{ backgroundColor: theme.swatch }}
                    />
                    <span className="truncate">{t.sandThemes[theme.id] ?? theme.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Water Tool & Drain All */}
            <div className="mt-2 flex flex-col gap-1">
              <button
                type="button"
                onClick={() => {
                  onActivateWaterTool();
                  if (isCompact) onMobileClose();
                }}
                className={`flex w-full items-center justify-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-medium transition-all ${
                  isWaterToolActive
                    ? 'border-sky-500 bg-sky-500 text-white shadow-sm'
                    : 'border-sky-200 bg-sky-50/80 text-sky-700 hover:bg-sky-100'
                }`}
              >
                <Droplets className="h-3.5 w-3.5" />
                <span>{t.fillWater}</span>
              </button>
              {hasWater && (
                <button
                  type="button"
                  onClick={onDrainAllWater}
                  className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-stone-200 bg-stone-50 px-2.5 py-1 text-[11px] font-medium text-stone-600 transition-colors hover:bg-stone-100"
                >
                  <span>{t.drainAllWater}</span>
                </button>
              )}
            </div>
          </div>
        )}
      </section>

      {/* Tray Shape (collapsible dropdown, collapsed by default) */}
      <section className="border-t border-stone-200/70 pt-2.5">
        <button
          type="button"
          onClick={() => setOpenTrayShape((v) => !v)}
          className="flex w-full items-center justify-between rounded-lg py-0.5 text-[11px] font-semibold uppercase tracking-wider text-stone-500 transition-colors hover:text-stone-800"
        >
          <span className="flex items-center gap-1.5">
            <Shapes className="h-3.5 w-3.5 text-amber-700" />
            <span>{t.trayShape}</span>
          </span>
          <span className="flex items-center gap-1.5">
            <TrayShapeIcon shape={trayShape} className="h-3.5 w-3.5 text-amber-700" />
            {openTrayShape ? (
              <ChevronUp className="h-3.5 w-3.5 text-stone-400" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5 text-stone-400" />
            )}
          </span>
        </button>

        {openTrayShape && (
          <div className={`mt-2 ${isBottomSheet ? 'grid grid-cols-2 gap-1.5' : 'grid grid-cols-1 gap-1'}`}>
            {TRAY_SHAPE_LIST.map((shape) => {
              const active = trayShape === shape.id;
              return (
                <button
                  key={shape.id}
                  type="button"
                  onClick={() => onSelectTrayShape(shape.id)}
                  className={`flex items-center gap-2 rounded-xl border px-2.5 py-1.5 text-left text-xs font-medium transition-all ${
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
                  <span className="truncate">{t.trayShapes[shape.id] ?? shape.label}</span>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Persistence, Snapshot & Record Video */}
      </>
      )}
      <section className="border-t border-stone-200/70 pt-3">
        <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-stone-500">
          <Download className="h-3.5 w-3.5 text-amber-700" />
          <span>{t.exportAndSave}</span>
        </div>
        <div className="flex flex-col gap-1.5">
          {isViewerMode ? (
            <button
              type="button"
              onClick={onSaveScene}
              className="flex items-center justify-center gap-1.5 rounded-xl border border-stone-200 bg-stone-50 px-2.5 py-1.5 text-xs font-medium text-stone-700 transition-colors hover:bg-stone-100"
            >
              <Save className="h-3.5 w-3.5" />
              {t.save}
            </button>
          ) : (
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={onSaveScene}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-stone-200 bg-stone-50 px-2 py-1.5 text-xs font-medium text-stone-700 transition-colors hover:bg-stone-100"
              >
                <Save className="h-3.5 w-3.5" />
                {t.save}
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-stone-200 bg-stone-50 px-2 py-1.5 text-xs font-medium text-stone-700 transition-colors hover:bg-stone-100"
              >
                <FolderOpen className="h-3.5 w-3.5" />
                {t.load}
              </button>
            </div>
          )}
          <button
            type="button"
            onClick={() => {
              onTakeSnapshot();
              if (isCompact) onMobileClose();
            }}
            className="flex items-center justify-center gap-1.5 rounded-xl bg-stone-800 px-2.5 py-1.5 text-xs font-medium text-white shadow-sm transition-colors hover:bg-stone-900"
          >
            <Camera className="h-3.5 w-3.5" />
            {t.takeSnapshot}
          </button>
          <div className="flex items-stretch gap-1.5">
            <button
              type="button"
              onClick={() => {
                onToggleRecordVideo();
                if (isCompact && !isRecording) onMobileClose();
              }}
              className={`flex min-w-0 flex-1 items-center justify-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-medium shadow-sm transition-all ${
                isRecording
                  ? 'bg-red-600 text-white hover:bg-red-700'
                  : 'border border-red-200 bg-red-50 text-red-700 hover:bg-red-100'
              }`}
            >
              {isRecording ? (
                <>
                  <span className="h-2 w-2 shrink-0 animate-pulse rounded-full bg-white" />
                  <Square className="h-3 w-3 shrink-0 fill-current" />
                  <span className="truncate">
                    {t.stopRecording} ({formatDuration(recordingSeconds)})
                  </span>
                </>
              ) : (
                <>
                  <Video className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{t.recordVideo}</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={onToggleRecordMic}
              title={
                (isRecording ? isRecordingAudio : isMicEnabled)
                  ? t.recordMicOn
                  : t.recordMicOff
              }
              aria-label={
                (isRecording ? isRecordingAudio : isMicEnabled)
                  ? t.recordMicOn
                  : t.recordMicOff
              }
              aria-pressed={isRecording ? isRecordingAudio : isMicEnabled}
              className={`flex w-9 shrink-0 items-center justify-center rounded-xl border transition-all active:scale-95 ${
                (isRecording ? isRecordingAudio : isMicEnabled)
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                  : 'border-stone-200 bg-stone-100 text-stone-400 hover:bg-stone-200 hover:text-stone-600'
              }`}
            >
              {(isRecording ? isRecordingAudio : isMicEnabled) ? (
                <Mic className="h-3.5 w-3.5" />
              ) : (
                <MicOff className="h-3.5 w-3.5" />
              )}
            </button>
          </div>
          {!isViewerMode && (
            <button
              type="button"
              onClick={() => {
                onToggleAdminMode();
                if (isCompact) onMobileClose();
              }}
              title={isAdminMode ? t.adminExitTooltip : t.adminModeTooltip}
              className={`flex items-center justify-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-medium transition-all ${
                isAdminMode
                  ? 'border-emerald-600 bg-emerald-600 text-white shadow-sm hover:bg-emerald-700'
                  : 'border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100'
              }`}
            >
              {isAdminMode ? (
                <ShieldCheck className="h-3.5 w-3.5" />
              ) : (
                <Shield className="h-3.5 w-3.5 text-stone-500" />
              )}
              <span>{isAdminMode ? t.adminModeActive : t.adminMode}</span>
            </button>
          )}
        </div>
      </section>

      {/* Credit */}
      <div className="border-t border-stone-200/70 pt-2.5 text-center text-[11px] font-medium tracking-wide text-stone-400">
        Muzzy@2026
      </div>
    </div>
  );

  // ==================== COMPACT MODE: BOTTOM SHEET (PORTRAIT) OR RIGHT SLIDE-OVER (LANDSCAPE) ====================
  if (isCompact) {
    return (
      <>
        <input
          ref={fileInputRef}
          type="file"
          accept="application/json,.json"
          onChange={handleFileChange}
          className="hidden"
        />
        {mobileOpen && (
          <div
            className={`fixed inset-0 z-40 flex ${
              isLandscapeCompact ? 'flex-row justify-end' : 'flex-col justify-end'
            }`}
          >
            <div
              className="absolute inset-0 bg-stone-900/35 backdrop-blur-[1px]"
              onClick={onMobileClose}
            />
            <div
              className={`relative z-10 flex flex-col overflow-hidden bg-white shadow-2xl ${
                isLandscapeCompact
                  ? 'h-full w-64 max-w-[78vw] rounded-l-3xl border-l border-stone-300'
                  : 'max-h-[76dvh] w-full rounded-t-3xl border-t border-stone-300'
              }`}
            >
              <div className="flex shrink-0 items-center justify-between border-b border-stone-200/70 px-4 py-2.5">
                <div className="flex items-center gap-2">
                  <SlidersHorizontal className="h-4 w-4 text-amber-700" />
                  <span className="text-xs font-semibold uppercase tracking-wider text-stone-700">
                    {t.sceneSettings}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={onMobileClose}
                  aria-label={t.closeSceneSettings}
                  className="flex h-7 w-7 items-center justify-center rounded-lg text-stone-500 hover:bg-stone-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              {renderSections(!isLandscapeCompact)}
            </div>
          </div>
        )}
      </>
    );
  }

  // ==================== DESKTOP RIGHT COLLAPSIBLE PANEL ====================
  return (
    <>
      <input
        ref={fileInputRef}
        type="file"
        accept="application/json,.json"
        onChange={handleFileChange}
        className="hidden"
      />
      <aside className="pointer-events-none fixed top-[4.5rem] right-3 bottom-4 z-20 flex items-start">
        <div
          className={`pointer-events-auto flex max-h-full flex-col rounded-2xl border border-stone-300/80 bg-white/95 shadow-md backdrop-blur-md transition-all duration-200 ${
            collapsed ? 'w-11' : 'w-56'
          }`}
        >
          <div className="flex shrink-0 items-center justify-between border-b border-stone-200/70 px-2.5 py-2">
            <button
              type="button"
              onClick={() => setCollapsed((c) => !c)}
              title={collapsed ? t.expandScene : t.collapseScene}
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
                  {t.scene}
                </span>
              </div>
            )}
          </div>

          {!collapsed && renderSections(false)}
        </div>
      </aside>
    </>
  );
});
