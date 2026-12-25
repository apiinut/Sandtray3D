import { useState } from 'react';
import {
  Check,
  Copy,
  Eye,
  Link2,
  LogIn,
  Power,
  Radio,
  Users,
  X,
} from 'lucide-react';
import type { LiveConnectionStatus, LiveRole } from '../../hooks/useLiveSession';
import { useLanguage } from '../../i18n/LanguageContext';

interface LiveSessionModalProps {
  mode: 'host' | 'join';
  role: LiveRole;
  roomCode: string;
  status: LiveConnectionStatus;
  viewerCount: number;
  onStartHosting: () => void;
  onStopHosting: () => void;
  onJoinRoom: (code: string) => void;
  onCopyCode: () => void;
  onCopyLink: () => void;
  onClose: () => void;
}

export function formatRoomCodeDisplay(code: string): string {
  if (code.length !== 6) return code;
  return `${code.slice(0, 3)} ${code.slice(3)}`;
}

export function LiveSessionModal({
  mode,
  role,
  roomCode,
  status,
  viewerCount,
  onStartHosting,
  onStopHosting,
  onJoinRoom,
  onCopyCode,
  onCopyLink,
  onClose,
}: LiveSessionModalProps) {
  const { t } = useLanguage();
  const [joinInput, setJoinInput] = useState('');
  const [copiedType, setCopiedType] = useState<'code' | 'link' | null>(null);

  const shareUrl = roomCode ? `${window.location.origin}/?join=${roomCode}` : '';

  const triggerCopied = (kind: 'code' | 'link') => {
    setCopiedType(kind);
    if (kind === 'code') onCopyCode();
    else onCopyLink();
    window.setTimeout(() => {
      setCopiedType((curr) => (curr === kind ? null : curr));
    }, 1800);
  };

  const handleJoinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onJoinRoom(joinInput);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-stone-900/45 backdrop-blur-[2px]"
        onClick={onClose}
      />

      <div className="relative z-10 w-full max-w-md overflow-hidden rounded-3xl border border-stone-300/90 bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between border-b border-stone-200/80 bg-gradient-to-r from-amber-50/80 via-white to-sky-50/70 px-5 py-4">
          <div className="flex items-center gap-3">
            <div
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl shadow-sm ${
                role === 'host'
                  ? 'bg-emerald-600 text-white'
                  : 'bg-amber-100 text-amber-800'
              }`}
            >
              <Radio className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold tracking-tight text-stone-800">
                {t.liveModalTitle}
              </h2>
              <p className="mt-0.5 text-xs text-stone-500">{t.liveModalSubtitle}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-xl text-stone-400 transition-colors hover:bg-stone-100 hover:text-stone-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {role === 'host' ? (
          /* ==================== ACTIVE HOST VIEW ==================== */
          <div className="flex flex-col gap-4 p-5">
            {/* Status & Viewer Counter */}
            <div className="flex items-center justify-between rounded-2xl border border-emerald-200 bg-emerald-50/80 px-3.5 py-2.5">
              <div className="flex items-center gap-2">
                <span
                  className={`h-2.5 w-2.5 rounded-full ${
                    status === 'connected'
                      ? 'animate-pulse bg-emerald-500'
                      : 'animate-ping bg-amber-500'
                  }`}
                />
                <span className="text-xs font-bold uppercase tracking-wider text-emerald-800">
                  {status === 'connected'
                    ? t.liveBadge
                    : status === 'reconnecting'
                      ? t.reconnectingLive
                      : t.connectingLive}
                </span>
              </div>
              <div className="flex items-center gap-1.5 rounded-full bg-white px-2.5 py-1 text-xs font-semibold text-stone-700 shadow-sm">
                <Users className="h-3.5 w-3.5 text-emerald-600" />
                <span>{t.viewersCount(viewerCount)}</span>
              </div>
            </div>

            {/* Big 6-Digit Room Code */}
            <div className="rounded-2xl border border-stone-200 bg-stone-50/90 p-4 text-center">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-stone-500">
                {t.roomCodeLabel}
              </div>
              <div className="mt-1.5 font-mono text-3xl font-extrabold tracking-[0.2em] text-stone-900">
                {formatRoomCodeDisplay(roomCode)}
              </div>
              <div className="mt-3 flex justify-center">
                <button
                  type="button"
                  onClick={() => triggerCopied('code')}
                  className="flex items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-stone-700 shadow-sm transition-all hover:bg-stone-100 active:scale-95"
                >
                  {copiedType === 'code' ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                      <span className="text-emerald-700">{t.copied}</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5 text-stone-500" />
                      <span>{t.copyCode}</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Shareable Direct URL */}
            <div className="flex flex-col gap-1.5">
              <label className="text-[11px] font-semibold uppercase tracking-wider text-stone-500">
                {t.shareLinkLabel}
              </label>
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  readOnly
                  value={shareUrl}
                  onFocus={(e) => e.currentTarget.select()}
                  className="min-w-0 flex-1 rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-xs font-medium text-stone-700 outline-none"
                />
                <button
                  type="button"
                  onClick={() => triggerCopied('link')}
                  className="flex shrink-0 items-center gap-1.5 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition-all hover:bg-amber-700 active:scale-95"
                >
                  {copiedType === 'link' ? (
                    <>
                      <Check className="h-3.5 w-3.5" />
                      <span>{t.copied}</span>
                    </>
                  ) : (
                    <>
                      <Link2 className="h-3.5 w-3.5" />
                      <span>{t.copyShareLink}</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Footer actions */}
            <div className="flex items-center justify-between gap-2 border-t border-stone-200/80 pt-3">
              <button
                type="button"
                onClick={onStopHosting}
                className="flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-semibold text-red-700 transition-colors hover:bg-red-100"
              >
                <Power className="h-3.5 w-3.5" />
                <span>{t.stopHosting}</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl bg-stone-800 px-4 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-stone-900"
              >
                {t.done}
              </button>
            </div>
          </div>
        ) : (
          /* ==================== START HOSTING OR JOIN ROOM ==================== */
          <div className="flex flex-col gap-4 p-5">
            {mode === 'host' ? (
              /* Host Live Session */
              <div className="rounded-2xl border border-amber-200/90 bg-amber-50/50 p-4">
                <div className="flex items-center gap-2 text-sm font-bold text-stone-800">
                  <Radio className="h-4 w-4 text-amber-700" />
                  <span>{t.hostTabTitle}</span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-stone-600">{t.hostTabDesc}</p>
                <button
                  type="button"
                  onClick={onStartHosting}
                  className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-amber-600 px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition-all hover:bg-amber-700 active:scale-[0.99]"
                >
                  <Radio className="h-4 w-4" />
                  <span>{t.startLiveSession}</span>
                </button>
              </div>
            ) : (
              /* Join as Viewer */
              <form
                onSubmit={handleJoinSubmit}
                className="rounded-2xl border border-sky-200/90 bg-sky-50/40 p-4"
              >
                <div className="flex items-center gap-2 text-sm font-bold text-stone-800">
                  <Eye className="h-4 w-4 text-sky-700" />
                  <span>{t.joinTabTitle}</span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-stone-600">{t.joinTabDesc}</p>

                <div className="mt-3 flex items-center gap-2">
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={7}
                    autoFocus
                    value={joinInput}
                    onChange={(e) => setJoinInput(e.target.value.replace(/[^\d\s]/g, ''))}
                    placeholder={t.enterRoomCodePlaceholder}
                    className="min-w-0 flex-1 rounded-xl border border-stone-300 bg-white px-3 py-2 text-center font-mono text-sm font-bold tracking-widest text-stone-800 outline-none transition-colors focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20"
                  />
                  <button
                    type="submit"
                    className="flex shrink-0 items-center gap-1.5 rounded-xl bg-sky-600 px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition-all hover:bg-sky-700 active:scale-95"
                  >
                    <LogIn className="h-4 w-4" />
                    <span>{t.joinRoomBtn}</span>
                  </button>
                </div>
              </form>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
