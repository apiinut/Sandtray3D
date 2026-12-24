import { useState } from 'react';
import { Box, Loader2, Pencil, Save, X } from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';
import type { CatalogItem, CatalogOverrides } from '../../types/sandtray';

interface EditCatalogItemModalProps {
  item: CatalogItem;
  allCategories: string[];
  categoryRenames: Record<string, string>;
  adminPassword: string;
  onSaved: (overrides: CatalogOverrides, updatedName: string) => void;
  onClose: () => void;
}

const SUBCATEGORIES_BY_CATEGORY: Record<string, string[]> = {
  People: ['Figures', 'Military & Weapons'],
  'Household Items': ['Objects & Furniture', 'Food & Drinks'],
};

export function EditCatalogItemModal({
  item,
  allCategories,
  categoryRenames,
  adminPassword,
  onSaved,
  onClose,
}: EditCatalogItemModalProps) {
  const { t } = useLanguage();
  const [name, setName] = useState(item.name);
  const [category, setCategory] = useState(item.category);
  const [subcategory, setSubcategory] = useState(item.subcategory ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const availableSubcategories = SUBCATEGORIES_BY_CATEGORY[category] ?? [];

  const getCategoryLabel = (cat: string) =>
    categoryRenames[cat] ?? t.categories[cat] ?? cat;

  const handleCategoryChange = (nextCat: string) => {
    setCategory(nextCat);
    const subs = SUBCATEGORIES_BY_CATEGORY[nextCat];
    setSubcategory(subs ? subs[0] : '');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;

    setSaving(true);
    setError(null);
    try {
      const res = await fetch('/api/admin/overrides', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminPassword}`,
        },
        body: JSON.stringify({
          action: 'updateItem',
          id: item.id,
          name: trimmed,
          category,
          subcategory: availableSubcategories.length > 0 ? subcategory || availableSubcategories[0] : null,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        overrides?: CatalogOverrides;
        error?: string;
      };
      if (!res.ok || !data.ok || !data.overrides) {
        setError(data.error || t.adminSaveFailed);
        return;
      }
      onSaved(data.overrides, trimmed);
    } catch {
      setError(t.adminSaveFailed);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/40 p-4 backdrop-blur-[2px]">
      <div className="w-full max-w-sm overflow-hidden rounded-3xl border border-stone-300/90 bg-white shadow-2xl ring-1 ring-black/5">
        <div className="flex items-center justify-between border-b border-stone-200/70 px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-100 text-amber-800">
              <Pencil className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-stone-800">{t.editObjectTitle}</h2>
              <p className="text-[11px] text-stone-500">{t.editObjectSubtitle}</p>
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

        <form onSubmit={handleSubmit} className="flex flex-col gap-3.5 p-5">
          {/* Thumbnail preview */}
          <div className="flex items-center gap-3 rounded-2xl border border-stone-200/80 bg-stone-50 p-2.5">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white border border-stone-200">
              {item.thumbnailUrl ? (
                <img
                  src={item.thumbnailUrl}
                  alt={item.name}
                  className="h-10 w-10 object-contain"
                />
              ) : (
                <Box className="h-5 w-5 text-stone-400" />
              )}
            </div>
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-stone-800">{item.name}</p>
              <p className="truncate text-[11px] text-stone-400">{item.id}</p>
            </div>
          </div>

          {/* Rename Object */}
          <label className="flex flex-col gap-1 text-xs font-medium text-stone-700">
            <span>{t.importModelName}</span>
            <input
              type="text"
              required
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-xs text-stone-800 outline-none transition-colors focus:border-amber-500 focus:bg-white"
            />
          </label>

          {/* Move Category */}
          <label className="flex flex-col gap-1 text-xs font-medium text-stone-700">
            <span>{t.importCategory}</span>
            <select
              value={category}
              onChange={(e) => handleCategoryChange(e.target.value)}
              className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-xs text-stone-800 outline-none transition-colors focus:border-amber-500 focus:bg-white"
            >
              {allCategories.map((cat) => (
                <option key={cat} value={cat}>
                  {getCategoryLabel(cat)}
                </option>
              ))}
            </select>
          </label>

          {/* Subcategory if applicable */}
          {availableSubcategories.length > 0 && (
            <label className="flex flex-col gap-1 text-xs font-medium text-stone-700">
              <span>{t.importSubcategory}</span>
              <select
                value={subcategory || availableSubcategories[0]}
                onChange={(e) => setSubcategory(e.target.value)}
                className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-xs text-stone-800 outline-none transition-colors focus:border-amber-500 focus:bg-white"
              >
                {availableSubcategories.map((sub) => (
                  <option key={sub} value={sub}>
                    {t.subcategories[sub] ?? sub}
                  </option>
                ))}
              </select>
            </label>
          )}

          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 border-t border-stone-200/70 pt-3">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="rounded-xl border border-stone-200 bg-stone-50 px-3.5 py-2 text-xs font-medium text-stone-700 hover:bg-stone-100"
            >
              {t.cancel}
            </button>
            <button
              type="submit"
              disabled={saving || !name.trim()}
              className="flex items-center gap-1.5 rounded-xl bg-amber-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-amber-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {saving ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Save className="h-3.5 w-3.5" />
              )}
              <span>{t.save}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
