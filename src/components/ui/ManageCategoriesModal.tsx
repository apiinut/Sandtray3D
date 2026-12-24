import { useState } from 'react';
import { Check, FolderCog, Loader2, Pencil, Plus, Trash2, X } from 'lucide-react';
import { THESIS_CATEGORY_ORDER } from '../../data/catalog';
import { useLanguage } from '../../i18n/LanguageContext';
import type { CatalogItem, CatalogOverrides } from '../../types/sandtray';

interface ManageCategoriesModalProps {
  catalog: CatalogItem[];
  allCategories: string[];
  overrides: CatalogOverrides;
  adminPassword: string;
  onOverridesUpdated: (overrides: CatalogOverrides, toastMsg: string) => void;
  onClose: () => void;
}

const BUILTIN_SET = new Set<string>(THESIS_CATEGORY_ORDER);

export function ManageCategoriesModal({
  catalog,
  allCategories,
  overrides,
  adminPassword,
  onOverridesUpdated,
  onClose,
}: ManageCategoriesModalProps) {
  const { t } = useLanguage();
  const [newCatName, setNewCatName] = useState('');
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [editingValue, setEditingValue] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const getCategoryLabel = (cat: string) =>
    overrides.categoryRenames[cat] ?? t.categories[cat] ?? cat;

  const countItems = (cat: string) => catalog.filter((c) => c.category === cat).length;

  const sendOverride = async (
    payload: Record<string, unknown>,
    successMsg: string
  ): Promise<boolean> => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/admin/overrides', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminPassword}`,
        },
        body: JSON.stringify(payload),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        overrides?: CatalogOverrides;
        error?: string;
      };
      if (!res.ok || !data.ok || !data.overrides) {
        setError(data.error || t.adminSaveFailed);
        return false;
      }
      onOverridesUpdated(data.overrides, successMsg);
      return true;
    } catch {
      setError(t.adminSaveFailed);
      return false;
    } finally {
      setBusy(false);
    }
  };

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newCatName.trim();
    if (!trimmed) return;
    if (allCategories.some((c) => c.toLowerCase() === trimmed.toLowerCase())) {
      setError(t.categoryAlreadyExists);
      return;
    }
    const ok = await sendOverride(
      { action: 'createCategory', name: trimmed },
      t.toastCategoryCreated(trimmed)
    );
    if (ok) setNewCatName('');
  };

  const handleStartRename = (key: string) => {
    setEditingKey(key);
    setEditingValue(getCategoryLabel(key));
    setError(null);
  };

  const handleConfirmRename = async (key: string) => {
    const trimmed = editingValue.trim();
    if (!trimmed) return;
    const ok = await sendOverride(
      { action: 'renameCategory', key, newName: trimmed },
      t.toastCategoryRenamed(trimmed)
    );
    if (ok) {
      setEditingKey(null);
      setEditingValue('');
    }
  };

  const handleDeleteCustomCategory = async (key: string) => {
    const label = getCategoryLabel(key);
    const count = countItems(key);
    if (count > 0) {
      setError(t.categoryNotEmptyError(count));
      return;
    }
    if (!window.confirm(t.confirmDeleteCategory(label))) return;
    await sendOverride(
      { action: 'deleteCategory', key },
      t.toastCategoryDeleted(label)
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/40 p-3 sm:p-4 backdrop-blur-[2px]">
      <div className="flex max-h-[88dvh] w-full max-w-md flex-col overflow-hidden rounded-3xl border border-stone-300/90 bg-white shadow-2xl ring-1 ring-black/5">
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between border-b border-stone-200/70 px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-100 text-amber-800">
              <FolderCog className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-stone-800">{t.manageCategoriesTitle}</h2>
              <p className="text-[11px] text-stone-500">{t.manageCategoriesSubtitle}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-7 w-7 items-center justify-center rounded-lg text-stone-400 hover:bg-stone-100 hover:text-stone-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Create New Category Form */}
        <form
          onSubmit={handleCreateCategory}
          className="flex shrink-0 items-center gap-2 border-b border-stone-200/70 bg-stone-50/70 px-5 py-3"
        >
          <input
            type="text"
            value={newCatName}
            onChange={(e) => setNewCatName(e.target.value)}
            placeholder={t.newCategoryPlaceholder}
            className="flex-1 rounded-xl border border-stone-200 bg-white px-3 py-1.5 text-xs text-stone-800 outline-none focus:border-amber-500"
          />
          <button
            type="submit"
            disabled={busy || !newCatName.trim()}
            className="flex shrink-0 items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
            <span>{t.createCategory}</span>
          </button>
        </form>

        {error && (
          <div className="mx-5 mt-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
            {error}
          </div>
        )}

        {/* Existing Categories List */}
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-3">
          <div className="flex flex-col gap-1.5">
            {allCategories.map((cat) => {
              const isEditing = editingKey === cat;
              const isCustomCat = !BUILTIN_SET.has(cat);
              const itemCount = countItems(cat);

              return (
                <div
                  key={cat}
                  className="flex items-center justify-between gap-2 rounded-xl border border-stone-200/80 bg-stone-50/70 px-3 py-2"
                >
                  {isEditing ? (
                    <div className="flex flex-1 items-center gap-1.5">
                      <input
                        type="text"
                        autoFocus
                        value={editingValue}
                        onChange={(e) => setEditingValue(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            void handleConfirmRename(cat);
                          } else if (e.key === 'Escape') {
                            setEditingKey(null);
                          }
                        }}
                        className="flex-1 rounded-lg border border-amber-400 bg-white px-2.5 py-1 text-xs text-stone-800 outline-none"
                      />
                      <button
                        type="button"
                        disabled={busy || !editingValue.trim()}
                        onClick={() => void handleConfirmRename(cat)}
                        className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50"
                      >
                        <Check className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingKey(null)}
                        className="flex h-7 w-7 items-center justify-center rounded-lg border border-stone-200 bg-white text-stone-500 hover:bg-stone-100"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ) : (
                    <>
                      <div className="flex min-w-0 items-center gap-2">
                        <span className="truncate text-xs font-medium text-stone-800">
                          {getCategoryLabel(cat)}
                        </span>
                        <span className="shrink-0 rounded-full bg-stone-200/80 px-1.5 py-0.5 text-[10px] font-medium text-stone-600">
                          {itemCount}
                        </span>
                      </div>

                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleStartRename(cat)}
                          title={t.renameCategory}
                          className="flex h-7 w-7 items-center justify-center rounded-lg text-stone-500 transition-colors hover:bg-white hover:text-amber-700"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        {isCustomCat && (
                          <button
                            type="button"
                            onClick={() => void handleDeleteCustomCategory(cat)}
                            title={t.delete}
                            className="flex h-7 w-7 items-center justify-center rounded-lg text-stone-400 transition-colors hover:bg-red-50 hover:text-red-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <div className="flex shrink-0 justify-end border-t border-stone-200/70 px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-stone-800 px-4 py-1.5 text-xs font-semibold text-white hover:bg-stone-900"
          >
            {t.done}
          </button>
        </div>
      </div>
    </div>
  );
}
