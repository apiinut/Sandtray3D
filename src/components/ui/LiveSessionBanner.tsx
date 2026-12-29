import { useState } from 'react';
import {
  Check,
  Eye,
  Link2,
  LogOut,
  Mic,
  MicOff,
  PhoneOff,
  Power,
  Radio,
  Users,
  Video,
  WifiOff,
} from 'lucide-react';
import type { LiveConnectionStatus, LiveRole } from '../../hooks/useLiveSession';
import { useLanguage } from '../../i18n/LanguageContext';
import { formatRoomCodeDisplay } from './LiveSessionModal';

interface LiveSessionBannerProps {
  role: LiveRole;
  roomCode: string;
  status: LiveConnectionStatus;
  viewerCount: number;
  hostOnline: boolean;
  followHostCamera: boolean;
  isVoiceJoined: boolean;
  isVoiceMuted: boolean;
  voicePeers: number;
  isCompact: boolean;
  onToggleFollowCamera: () => void;
  onJoinVoice: () => void;
  onToggleVoiceMute: () => void;
  onLeaveVoice: () => void;
  onCopyLink: () => void;
  onOpenModal: () => void;
  onLeaveOrStop: () => void;
}

export function LiveSessionBanner({
  role,
  roomCode,
  status,
  viewerCount,
  hostOnline,
  followHostCamera,
  isVoiceJoined,
  isVoiceMuted,
  voicePeers,
  isCompact,
  onToggleFollowCamera,
  onJoinVoice,
  onToggleVoiceMute,
  onLeaveVoice,
  onCopyLink,
  onOpenModal,
  onLeaveOrStop,
}: LiveSessionBannerProps) {
  const { t } = useLanguage();
  const [copied, setCopied] = useState(false);

  if (role === 'none') return null;

  const handleCopy = () => {
    setCopied(true);
    onCopyLink();
    window.setTimeout(() => setCopied(false), 1600);
  };

  // ==================== COMPACT MOBILE SINGLE-ROW PILL ====================
  if (isCompact) {
    const mobileVoiceBtn = isVoiceJoined ? (
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={onToggleVoiceMute}
          title={isVoiceMuted ? t.voiceMicMuted : t.voiceMicOn}
          aria-label={isVoiceMuted ? t.voiceMicMuted : t.voiceMicOn}
          className={`flex h-7 w-7 items-center justify-center rounded-full border transition-all active:scale-95 ${
            isVoiceMuted
              ? 'border-amber-300 bg-amber-50 text-amber-800'
              : 'border-emerald-500 bg-emerald-600 text-white shadow-sm'
          }`}
        >
          {isVoiceMuted ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
        </button>
        <button
          type="button"
          onClick={onLeaveVoice}
          title={t.leaveVoice}
          aria-label={t.leaveVoice}
          className="flex h-7 w-7 items-center justify-center rounded-full border border-stone-200 bg-stone-50 text-stone-600 active:scale-95"
        >
          <PhoneOff className="h-3 w-3" />
        </button>
      </div>
    ) : (
      <button
        type="button"
        onClick={onJoinVoice}
        title={t.joinVoice}
        aria-label={t.joinVoice}
        className="flex h-7 items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 text-[11px] font-semibold text-emerald-800 active:scale-95"
      >
        <Mic className="h-3.5 w-3.5 text-emerald-700" />
      </button>
    );

    if (role === 'host') {
      return (
        <div className="pointer-events-none fixed bottom-16 left-1/2 z-30 -translate-x-1/2 max-w-[96vw]">
          <div className="pointer-events-auto flex flex-nowrap items-center gap-1 whitespace-nowrap rounded-full border border-emerald-300/90 bg-white/95 px-2 py-1 shadow-lg backdrop-blur-md">
            <button
              type="button"
              onClick={onOpenModal}
              className="flex items-center gap-1 rounded-full bg-emerald-600 px-2 py-1 text-[11px] font-bold text-white shadow-sm"
            >
              <span
                className={`h-1.5 w-1.5 rounded-full bg-white ${
                  status === 'connected' ? 'animate-pulse' : 'animate-ping'
                }`}
              />
              <span className="font-mono tracking-wide">{formatRoomCodeDisplay(roomCode)}</span>
            </button>

            <button
              type="button"
              onClick={onOpenModal}
              title={t.viewersCount(viewerCount)}
              className="flex h-7 items-center gap-1 rounded-full bg-stone-100 px-2 text-[11px] font-semibold text-stone-700"
            >
              <Users className="h-3 w-3 text-emerald-700" />
              <span>{viewerCount}</span>
            </button>

            {mobileVoiceBtn}

            <button
              type="button"
              onClick={handleCopy}
              title={t.copyShareLink}
              aria-label={t.copyShareLink}
              className="flex h-7 w-7 items-center justify-center rounded-full border border-stone-200 bg-stone-50 text-stone-700 active:scale-95"
            >
              {copied ? (
                <Check className="h-3.5 w-3.5 text-emerald-600" />
              ) : (
                <Link2 className="h-3.5 w-3.5 text-amber-700" />
              )}
            </button>

            <button
              type="button"
              onClick={onLeaveOrStop}
              title={t.stopHosting}
              aria-label={t.stopHosting}
              className="flex h-7 w-7 items-center justify-center rounded-full border border-red-200 bg-red-50 text-red-700 active:scale-95"
            >
              <Power className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      );
    }

    // Mobile Viewer: sleek single-row bottom dock pill (keeps the whole top & tray unobstructed)
    return (
      <div className="pointer-events-none fixed bottom-3 left-1/2 z-30 -translate-x-1/2 max-w-[96vw]">
        <div className="pointer-events-auto flex flex-nowrap items-center gap-1.5 whitespace-nowrap rounded-full border border-sky-300/90 bg-white/95 px-2.5 py-1 shadow-lg backdrop-blur-md">
          <div className="flex items-center gap-1 rounded-full bg-sky-600 px-2 py-1 text-[11px] font-bold text-white shadow-sm">
            {status !== 'connected' ? (
              <Radio className="h-3 w-3 animate-spin" />
            ) : !hostOnline ? (
              <WifiOff className="h-3 w-3" />
            ) : (
              <Eye className="h-3 w-3" />
            )}
            <span className="font-mono tracking-wide">{formatRoomCodeDisplay(roomCode)}</span>
          </div>

          {mobileVoiceBtn}

          <button
            type="button"
            onClick={onToggleFollowCamera}
            title={followHostCamera ? t.followingHostCamera : t.followHostCamera}
            aria-label={followHostCamera ? t.followingHostCamera : t.followHostCamera}
            className={`flex h-7 items-center gap-1 rounded-full border px-2 text-[11px] font-semibold transition-all active:scale-95 ${
              followHostCamera
                ? 'border-amber-500 bg-amber-500 text-white shadow-sm'
                : 'border-stone-200 bg-stone-50 text-stone-700'
            }`}
          >
            <Video className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={onLeaveOrStop}
            title={t.leaveSession}
            aria-label={t.leaveSession}
            className="flex h-7 w-7 items-center justify-center rounded-full border border-red-200 bg-red-50 text-red-700 active:scale-95"
          >
            <LogOut className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    );
  }

  // ==================== DESKTOP BANNER ====================
  const posCls =
    role === 'host'
      ? 'fixed top-14 2xl:top-3 left-1/2 z-30 -translate-x-1/2 max-w-[92vw]'
      : 'fixed top-3 left-1/2 z-30 -translate-x-1/2 max-w-[92vw]';

  const voiceControls = isVoiceJoined ? (
    <div className="flex items-center gap-1">
      <button
        type="button"
        onClick={onToggleVoiceMute}
        title={isVoiceMuted ? t.voiceMicMuted : t.voiceMicOn}
        className={`flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-all active:scale-95 ${
          isVoiceMuted
            ? 'border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100'
            : 'border-emerald-500 bg-emerald-600 text-white shadow-sm hover:bg-emerald-700'
        }`}
      >
        {isVoiceMuted ? (
          <MicOff className="h-3.5 w-3.5" />
        ) : (
          <Mic className="h-3.5 w-3.5" />
        )}
        <span>
          {isVoiceMuted ? t.voiceMicMuted : t.voiceMicOn}
          {voicePeers > 0 ? ` (${voicePeers})` : ''}
        </span>
      </button>
      <button
        type="button"
        onClick={onLeaveVoice}
        title={t.leaveVoice}
        aria-label={t.leaveVoice}
        className="flex h-6 w-6 items-center justify-center rounded-full border border-stone-200 bg-stone-50 text-stone-600 transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-700 active:scale-95"
      >
        <PhoneOff className="h-3 w-3" />
      </button>
    </div>
  ) : (
    <button
      type="button"
      onClick={onJoinVoice}
      title={t.joinVoice}
      className="flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-800 transition-colors hover:bg-emerald-100 active:scale-95"
    >
      <Mic className="h-3.5 w-3.5 text-emerald-700" />
      <span>{t.joinVoice}</span>
    </button>
  );

  if (role === 'host') {
    return (
      <div className={`pointer-events-none ${posCls}`}>
        <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-1 rounded-full border border-emerald-300/90 bg-white/95 px-2 py-1 shadow-lg backdrop-blur-md">
          <button
            type="button"
            onClick={onOpenModal}
            className="flex items-center gap-1.5 rounded-full bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white shadow-sm transition-colors hover:bg-emerald-700"
          >
            <span
              className={`h-2 w-2 rounded-full bg-white ${
                status === 'connected' ? 'animate-pulse' : 'animate-ping'
              }`}
            />
            <span>{t.liveBadge}</span>
            <span className="font-mono tracking-wider">
              {formatRoomCodeDisplay(roomCode)}
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenModal}
            className="flex items-center gap-1 rounded-full bg-stone-100 px-2.5 py-1 text-[11px] font-semibold text-stone-700 transition-colors hover:bg-stone-200"
          >
            <Users className="h-3.5 w-3.5 text-emerald-700" />
            <span>{t.viewersCount(viewerCount)}</span>
          </button>

          {voiceControls}

          <button
            type="button"
            onClick={handleCopy}
            title={t.copyShareLink}
            className="flex items-center gap-1 rounded-full border border-stone-200 bg-stone-50 px-2.5 py-1 text-[11px] font-semibold text-stone-700 transition-colors hover:bg-stone-100 active:scale-95"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-600" />
                <span className="text-emerald-700">{t.copied}</span>
              </>
            ) : (
              <>
                <Link2 className="h-3.5 w-3.5 text-amber-700" />
                <span>{t.copyShareLink}</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onLeaveOrStop}
            title={t.stopHosting}
            className="flex items-center gap-1 rounded-full border border-red-200 bg-red-50 px-2.5 py-1 text-[11px] font-semibold text-red-700 transition-colors hover:bg-red-100 active:scale-95"
          >
            <Power className="h-3.5 w-3.5" />
            <span>{t.stopHosting}</span>
          </button>
        </div>
      </div>
    );
  }

  // ==================== DESKTOP VIEWER BANNER ====================
  return (
    <div className={`pointer-events-none ${posCls}`}>
      <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-1.5 rounded-full border border-sky-300/90 bg-white/95 px-2.5 py-1 shadow-lg backdrop-blur-md">
        <div className="flex items-center gap-1.5 rounded-full bg-sky-600 px-2.5 py-1 text-[11px] font-bold text-white shadow-sm">
          <Eye className="h-3.5 w-3.5" />
          <span>{t.viewOnlyBadge}</span>
          <span className="font-mono tracking-wider opacity-95">
            · {formatRoomCodeDisplay(roomCode)}
          </span>
        </div>

        {status !== 'connected' ? (
          <span className="flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 text-[11px] font-semibold text-amber-800">
            <Radio className="h-3 w-3 animate-spin" />
            <span>{status === 'reconnecting' ? t.reconnectingLive : t.connectingLive}</span>
          </span>
        ) : !hostOnline ? (
          <span className="flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 text-[11px] font-semibold text-amber-800">
            <WifiOff className="h-3 w-3" />
            <span>{t.hostOffline}</span>
          </span>
        ) : null}

        {voiceControls}

        <button
          type="button"
          onClick={onToggleFollowCamera}
          className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-all active:scale-95 ${
            followHostCamera
              ? 'border-amber-500 bg-amber-500 text-white shadow-sm hover:bg-amber-600'
              : 'border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100'
          }`}
        >
          <Video className="h-3.5 w-3.5" />
          <span>{followHostCamera ? t.followingHostCamera : t.followHostCamera}</span>
        </button>

        <button
          type="button"
          onClick={onLeaveOrStop}
          className="flex items-center gap-1 rounded-full border border-red-200 bg-red-50 px-2.5 py-1 text-[11px] font-semibold text-red-700 transition-colors hover:bg-red-100 active:scale-95"
        >
          <LogOut className="h-3.5 w-3.5" />
          <span>{t.leaveSession}</span>
        </button>
      </div>
    </div>
  );
}
