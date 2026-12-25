import { useEffect } from 'react';
import { AlertTriangle, Save, X } from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';

export type DestructiveActionType = 'resetSand' | 'clearObjects' | 'restart';

interface ConfirmActionModalProps {
  action: DestructiveActionType;
  onConfirm: () => void;
  onSaveFirst: () => void;
  onCancel: () => void;
}

export function ConfirmActionModal({
  action,
  onConfirm,
  onSaveFirst,
  onCancel,
}: ConfirmActionModalProps) {
  const { t } = useLanguage();

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onCancel();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onCancel]);

  const config =
    action === 'resetSand'
      ? {
          title: t.confirmResetSandTitle,
          message: t.confirmResetSandMessage,
          confirmLabel: t.confirmResetSandBtn,
          danger: false,
        }
      : action === 'clearObjects'
        ? {
            title: t.confirmClearObjectsTitle,
            message: t.confirmClearObjectsMessage,
            confirmLabel: t.confirmClearObjectsBtn,
            danger: true,
          }
        : {
            title: t.confirmRestartTitle,
            message: t.confirmRestartMessage,
            confirmLabel: t.confirmRestartBtn,
            danger: true,
          };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-stone-900/45 backdrop-blur-[2px]"
        onClick={onCancel}
      />

      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-action-title"
        aria-describedby="confirm-action-desc"
        className="relative z-10 w-full max-w-sm overflow-hidden rounded-3xl border border-stone-300/90 bg-white shadow-2xl"
      >
        {/* Header */}
        <div
          className={`flex items-start justify-between border-b px-5 py-4 ${
            config.danger
              ? 'border-red-100 bg-gradient-to-r from-red-50/90 via-white to-amber-50/50'
              : 'border-amber-100 bg-gradient-to-r from-amber-50/90 via-white to-stone-50/50'
          }`}
        >
          <div className="flex items-center gap-3">
            <div
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl shadow-sm ${
                config.danger
                  ? 'bg-red-100 text-red-600'
                  : 'bg-amber-100 text-amber-700'
              }`}
            >
              <AlertTriangle className="h-5 w-5" />
            </div>
            <h2
              id="confirm-action-title"
              className="text-sm font-bold tracking-tight text-stone-800"
            >
              {config.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label={t.cancel}
            className="flex h-7 w-7 items-center justify-center rounded-xl text-stone-400 transition-colors hover:bg-stone-100 hover:text-stone-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Warning Body */}
        <div className="flex flex-col gap-4 p-5">
          <p
            id="confirm-action-desc"
            className="text-xs leading-relaxed text-stone-600"
          >
            {config.message}
          </p>

          {/* Quick Save button in case user forgot to save */}
          <button
            type="button"
            onClick={onSaveFirst}
            className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-xs font-semibold text-stone-700 transition-colors hover:bg-stone-100 active:scale-[0.99]"
          >
            <Save className="h-3.5 w-3.5 text-amber-700" />
            <span>{t.confirmSaveBeforeAction}</span>
          </button>

          {/* Action Buttons */}
          <div className="flex items-center justify-end gap-2 border-t border-stone-200/80 pt-3">
            <button
              type="button"
              onClick={onCancel}
              className="rounded-xl border border-stone-200 bg-white px-4 py-2 text-xs font-semibold text-stone-700 transition-colors hover:bg-stone-100"
            >
              {t.cancel}
            </button>
            <button
              type="button"
              onClick={onConfirm}
              className={`rounded-xl px-4 py-2 text-xs font-semibold text-white shadow-sm transition-all active:scale-95 ${
                config.danger
                  ? 'bg-red-600 hover:bg-red-700'
                  : 'bg-amber-600 hover:bg-amber-700'
              }`}
            >
              {config.confirmLabel}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
