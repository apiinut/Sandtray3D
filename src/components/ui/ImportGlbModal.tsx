import { useRef, useState } from 'react';
import { Box, CheckCircle2, FileUp, Loader2, Upload, X } from 'lucide-react';
import { THESIS_CATEGORY_ORDER } from '../../data/catalog';
import { useLanguage } from '../../i18n/LanguageContext';
import type { CatalogItem } from '../../types/sandtray';
import { generateGlbThumbnail } from '../../utils/glbThumbnail';

interface ImportGlbModalProps {
  adminPassword: string;
  allCategories: string[];
  categoryRenames: Record<string, string>;
  onImported: (item: CatalogItem) => void;
  onClose: () => void;
}

const SUBCATEGORIES_BY_CATEGORY: Record<string, string[]> = {
  People: ['Figures', 'Military & Weapons'],
  'Household Items': ['Objects & Furniture', 'Food & Drinks'],
};

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function defaultNameFromFile(fileName: string): string {
  return fileName
    .replace(/\.glb$/i, '')
    .replace(/[._-]+/g, ' ')
    .trim()
    .split(/\s+/)
    .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : ''))
    .join(' ');
}

export function ImportGlbModal({
  adminPassword,
  allCategories,
  categoryRenames,
  onImported,
  onClose,
}: ImportGlbModalProps) {
  const { t } = useLanguage();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [file, setFile] = useState<File | null>(null);
  const [name, setName] = useState('');
  const [category, setCategory] = useState<string>(allCategories[0] ?? THESIS_CATEGORY_ORDER[0]);
  const [subcategory, setSubcategory] = useState<string>('Figures');
  const [sizeFactor, setSizeFactor] = useState<number>(1.0);

  const [thumbUrl, setThumbUrl] = useState<string | null>(null);
  const [thumbBlob, setThumbBlob] = useState<Blob | null>(null);
  const [renderingThumb, setRenderingThumb] = useState(false);

  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const availableSubcategories = SUBCATEGORIES_BY_CATEGORY[category] ?? [];

  const handleCategoryChange = (nextCategory: string) => {
    setCategory(nextCategory);
    const subs = SUBCATEGORIES_BY_CATEGORY[nextCategory];
    setSubcategory(subs ? subs[0] : '');
  };

  const handleSelectFile = async (selected: File | null) => {
    setError(null);
    if (!selected) return;

    if (!selected.name.toLowerCase().endsWith('.glb')) {
      setError(t.importGlbOnlyError);
      return;
    }

    if (selected.size > 25 * 1024 * 1024) {
      setError(t.importFileTooLarge);
      return;
    }

    setFile(selected);
    setName(defaultNameFromFile(selected.name));
    setThumbUrl(null);
    setThumbBlob(null);
    setRenderingThumb(true);

    try {
      const generated = await generateGlbThumbnail(selected);
      if (generated) {
        setThumbUrl(generated.dataUrl);
        setThumbBlob(generated.blob);
      }
    } catch {
      // Non-fatal: model can still upload even if thumbnail preview fails
    } finally {
      setRenderingThumb(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0] ?? null;
    void handleSelectFile(selected);
    e.target.value = '';
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const dropped = e.dataTransfer.files?.[0] ?? null;
    void handleSelectFile(dropped);
  };

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file || !name.trim()) return;

    setUploading(true);
    setError(null);

    try {
      const form = new FormData();
      form.append('file', file, file.name);
      form.append('name', name.trim());
      form.append('category', category);
      if (availableSubcategories.length > 0 && subcategory) {
        form.append('subcategory', subcategory);
      }
      form.append('sizeFactor', String(sizeFactor));
      if (thumbBlob) {
        form.append('thumbnail', thumbBlob, 'thumbnail.png');
      }

      const res = await fetch('/api/admin/upload', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${adminPassword}`,
        },
        body: form,
      });

      const data = (await res.json().catch(() => ({}))) as {
        item?: CatalogItem;
        error?: string;
      };

      if (!res.ok || !data.item) {
        setError(data.error || t.importUploadFailed);
        return;
      }

      onImported(data.item);
    } catch {
      setError(t.importUploadFailed);
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/40 p-3 sm:p-4 backdrop-blur-[2px]">
      <div className="flex max-h-[92dvh] w-full max-w-md flex-col overflow-hidden rounded-3xl border border-stone-300/90 bg-white/95 shadow-2xl ring-1 ring-black/5 backdrop-blur-md">
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between border-b border-stone-200/70 px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-100 text-amber-800">
              <FileUp className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-stone-800">{t.importGlbTitle}</h2>
              <p className="text-[11px] text-stone-500">{t.importGlbSubtitle}</p>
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

        {/* Form Body */}
        <form onSubmit={handleUpload} className="flex flex-col gap-3.5 overflow-y-auto p-5">
          {/* File Dropzone / Browse */}
          <input
            ref={fileInputRef}
            type="file"
            accept=".glb,model/gltf-binary"
            onChange={handleFileChange}
            className="hidden"
          />

          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`flex cursor-pointer items-center gap-3.5 rounded-2xl border-2 border-dashed p-3.5 transition-all ${
              file
                ? 'border-amber-400 bg-amber-50/50'
                : 'border-stone-300 bg-stone-50/80 hover:border-amber-400 hover:bg-amber-50/40'
            }`}
          >
            {/* Preview Box */}
            <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-stone-200 bg-white shadow-inner">
              {renderingThumb ? (
                <Loader2 className="h-5 w-5 animate-spin text-amber-600" />
              ) : thumbUrl ? (
                <img
                  src={thumbUrl}
                  alt="Preview"
                  className="h-14 w-14 object-contain"
                />
              ) : (
                <Box className="h-7 w-7 text-stone-300" />
              )}
            </div>

            <div className="min-w-0 flex-1">
              {file ? (
                <>
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-stone-800">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                    <span className="truncate">{file.name}</span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-stone-500">
                    {formatFileSize(file.size)} · {t.importChangeFile}
                  </p>
                </>
              ) : (
                <>
                  <p className="text-xs font-semibold text-stone-700">{t.importBrowsePrompt}</p>
                  <p className="mt-0.5 text-[11px] text-stone-400">{t.importBrowseHint}</p>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                fileInputRef.current?.click();
              }}
              className="shrink-0 rounded-xl border border-stone-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-stone-700 shadow-sm hover:bg-stone-50"
            >
              {t.browse}
            </button>
          </div>

          {/* Model Name */}
          <label className="flex flex-col gap-1 text-xs font-medium text-stone-700">
            <span>{t.importModelName}</span>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t.importModelNamePlaceholder}
              className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-xs text-stone-800 outline-none transition-colors focus:border-amber-500 focus:bg-white"
            />
          </label>

          {/* Category */}
          <label className="flex flex-col gap-1 text-xs font-medium text-stone-700">
            <span>{t.importCategory}</span>
            <select
              value={category}
              onChange={(e) => handleCategoryChange(e.target.value)}
              className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-xs text-stone-800 outline-none transition-colors focus:border-amber-500 focus:bg-white"
            >
              {allCategories.map((cat) => (
                <option key={cat} value={cat}>
                  {categoryRenames[cat] ?? t.categories[cat] ?? cat}
                </option>
              ))}
            </select>
          </label>

          {/* Subcategory (if applicable) */}
          {availableSubcategories.length > 0 && (
            <label className="flex flex-col gap-1 text-xs font-medium text-stone-700">
              <span>{t.importSubcategory}</span>
              <select
                value={subcategory}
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

          {/* Relative Size Factor */}
          <label className="flex flex-col gap-1 text-xs font-medium text-stone-700">
            <span className="flex justify-between">
              <span>{t.importSizeFactor}</span>
              <span className="font-mono text-[11px] text-stone-500">
                {sizeFactor.toFixed(2)}x
              </span>
            </span>
            <input
              type="range"
              min={0.25}
              max={2.0}
              step={0.05}
              value={sizeFactor}
              onChange={(e) => setSizeFactor(parseFloat(e.target.value))}
              className="w-full cursor-pointer"
            />
          </label>

          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {error}
            </div>
          )}

          {/* Actions */}
          <div className="flex items-center justify-end gap-2 border-t border-stone-200/70 pt-3">
            <button
              type="button"
              onClick={onClose}
              disabled={uploading}
              className="rounded-xl border border-stone-200 bg-stone-50 px-3.5 py-2 text-xs font-medium text-stone-700 hover:bg-stone-100"
            >
              {t.cancel}
            </button>
            <button
              type="submit"
              disabled={!file || !name.trim() || uploading}
              className="flex items-center gap-1.5 rounded-xl bg-amber-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-amber-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {uploading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Upload className="h-3.5 w-3.5" />
              )}
              <span>{uploading ? t.importUploading : t.importSubmit}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
