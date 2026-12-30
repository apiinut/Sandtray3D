import { memo, useEffect, useMemo, useRef, useState } from 'react';
import {
  Anchor,
  Box,
  Car,
  Castle,
  Cat,
  ChevronLeft,
  ChevronRight,
  Fence,
  Flame,
  FolderCog,
  Gem,
  Heart,
  Home,
  Lamp,
  Mountain,
  Package,
  PawPrint,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
  TreeDeciduous,
  TreePine,
  User,
  Waypoints,
  X,
} from 'lucide-react';
import { THESIS_CATEGORY_ORDER } from '../../data/catalog';
import { getLocalizedItemName } from '../../i18n/catalogNamesTh';
import { useLanguage } from '../../i18n/LanguageContext';
import type { CatalogItem } from '../../types/sandtray';

interface ObjectSidebarProps {
  catalog: CatalogItem[];
  allCategories: string[];
  categoryRenames: Record<string, string>;
  onQuickPlace: (catalogId: string) => void;
  onDragCatalogStart: (catalogId: string) => void;
  onDragCatalogMove: (clientX: number, clientY: number) => void;
  onDragCatalogRotate: (deltaRad: number) => void;
  onDragCatalogDrop: (catalogId: string, clientX: number, clientY: number) => void;
  onDragCatalogEnd: () => void;
  isAdminMode: boolean;
  onOpenImportModal: () => void;
  onOpenManageCategories: () => void;
  onEditItem: (item: CatalogItem) => void;
  onDeleteCustomItem: (item: CatalogItem) => void;
  isCompact: boolean;
  isLandscapeCompact: boolean;
  mobileOpen: boolean;
  onMobileClose: () => void;
}

const ICON_MAP: Record<string, typeof TreeDeciduous> = {
  tree: TreeDeciduous,
  pine: TreePine,
  rock: Mountain,
  house: Home,
  castle: Castle,
  bridge: Waypoints,
  fence: Fence,
  boat: Anchor,
  star: Sparkles,
  heart: Heart,
  person: User,
  cat: Cat,
};

const CATEGORY_ICON_MAP: Record<string, typeof Box> = {
  People: User,
  Animals: PawPrint,
  'Plants & Trees': TreeDeciduous,
  Buildings: Home,
  Vehicles: Car,
  'Food & Drinks': Sparkles,
  'Household & Tools': Lamp,
  'Weapons & Armor': Mountain,
  'Nature & Terrain': Gem,
  'Fences & Outdoors': Fence,
  Space: Sparkles,
  'Fantasy & Space': Sparkles,
  'Spiritual - Mystical': Flame,
  'Spiritual / Mystical': Flame,
};

const SUBCATEGORY_ORDER = [
  'Figures',
  'Military & Weapons',
  'Objects & Furniture',
  'Food & Drinks',
];

export const ObjectSidebar = memo(function ObjectSidebar({
  catalog,
  allCategories,
  categoryRenames,
  onQuickPlace,
  onDragCatalogStart,
  onDragCatalogMove,
  onDragCatalogRotate,
  onDragCatalogDrop,
  onDragCatalogEnd,
  isAdminMode,
  onOpenImportModal,
  onOpenManageCategories,
  onEditItem,
  onDeleteCustomItem,
  isCompact,
  isLandscapeCompact,
  mobileOpen,
  onMobileClose,
}: ObjectSidebarProps) {
  const { lang, t } = useLanguage();
  const [collapsed, setCollapsed] = useState(false);
  const [activeCategory, setActiveCategory] = useState<string>('All');
  const [activeSubcategory, setActiveSubcategory] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [failedThumbs, setFailedThumbs] = useState<Record<string, boolean>>({});
  const sidebarPanelRef = useRef<HTMLDivElement | null>(null);
  const pointerDragRef = useRef<{
    catalogId: string;
    startX: number;
    startY: number;
    isDragging: boolean;
  } | null>(null);
  const suppressNextClickRef = useRef(false);

  const callbacksRef = useRef({
    onDragCatalogStart,
    onDragCatalogMove,
    onDragCatalogRotate,
    onDragCatalogDrop,
    onDragCatalogEnd,
  });
  callbacksRef.current = {
    onDragCatalogStart,
    onDragCatalogMove,
    onDragCatalogRotate,
    onDragCatalogDrop,
    onDragCatalogEnd,
  };

  useEffect(() => {
    let dragMoveRaf: number | null = null;
    let pendingDragMove: { x: number; y: number } | null = null;

    const cancelPendingDragMove = () => {
      if (dragMoveRaf !== null) {
        cancelAnimationFrame(dragMoveRaf);
        dragMoveRaf = null;
      }
      pendingDragMove = null;
    };

    const handlePointerMove = (e: PointerEvent) => {
      const state = pointerDragRef.current;
      if (!state) return;

      if (!state.isDragging) {
        if (Math.hypot(e.clientX - state.startX, e.clientY - state.startY) < 6) {
          return;
        }
        state.isDragging = true;
        document.body.style.cursor = 'grabbing';
        document.body.style.userSelect = 'none';
        callbacksRef.current.onDragCatalogStart(state.catalogId);
      }

      const rect = sidebarPanelRef.current?.getBoundingClientRect();
      const insideSidebar =
        rect &&
        e.clientX >= rect.left &&
        e.clientX <= rect.right &&
        e.clientY >= rect.top &&
        e.clientY <= rect.bottom;

      if (!insideSidebar) {
        pendingDragMove = { x: e.clientX, y: e.clientY };
        if (dragMoveRaf === null) {
          dragMoveRaf = requestAnimationFrame(() => {
            dragMoveRaf = null;
            const pt = pendingDragMove;
            pendingDragMove = null;
            if (pt && pointerDragRef.current?.isDragging) {
              callbacksRef.current.onDragCatalogMove(pt.x, pt.y);
            }
          });
        }
      }
    };

    const finishDrag = (e: PointerEvent | null) => {
      const state = pointerDragRef.current;
      if (!state) return;
      cancelPendingDragMove();
      pointerDragRef.current = null;

      if (state.isDragging) {
        suppressNextClickRef.current = true;
        window.setTimeout(() => {
          suppressNextClickRef.current = false;
        }, 0);
        document.body.style.cursor = '';
        document.body.style.userSelect = '';

        const rect = sidebarPanelRef.current?.getBoundingClientRect();
        const insideSidebar =
          e &&
          rect &&
          e.clientX >= rect.left &&
          e.clientX <= rect.right &&
          e.clientY >= rect.top &&
          e.clientY <= rect.bottom;

        if (e && !insideSidebar) {
          callbacksRef.current.onDragCatalogDrop(state.catalogId, e.clientX, e.clientY);
        } else {
          callbacksRef.current.onDragCatalogEnd();
        }
      }
    };

    const handleWheelWhileDragging = (e: WheelEvent) => {
      const state = pointerDragRef.current;
      if (!state || !state.isDragging) return;
      if (Math.abs(e.deltaY) < 0.01) return;
      e.preventDefault();
      const step = (e.deltaY < 0 ? 1 : -1) * (Math.PI / 12);
      callbacksRef.current.onDragCatalogRotate(step);
    };

    const handlePointerUp = (e: PointerEvent) => finishDrag(e);
    const handlePointerCancel = () => finishDrag(null);

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('wheel', handleWheelWhileDragging, { passive: false });
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerCancel);
    return () => {
      cancelPendingDragMove();
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('wheel', handleWheelWhileDragging);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerCancel);
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    };
  }, []);

  const categories = useMemo(() => {
    const present = new Set(catalog.map((c) => c.category));
    const ordered: string[] = [];
    for (const c of allCategories) {
      // Always show categories that have items, OR custom categories (so empty new categories remain visible)
      if (present.has(c) || !THESIS_CATEGORY_ORDER.includes(c)) {
        ordered.push(c);
      }
    }
    for (const c of present) {
      if (!ordered.includes(c)) ordered.push(c);
    }
    return ['All', ...ordered];
  }, [catalog, allCategories]);

  const subcategories = useMemo(() => {
    if (activeCategory === 'All') return [];
    const counts = new Map<string, number>();
    for (const item of catalog) {
      if (item.category === activeCategory && item.subcategory) {
        counts.set(item.subcategory, (counts.get(item.subcategory) ?? 0) + 1);
      }
    }
    if (counts.size <= 1) return [];
    const ordered = SUBCATEGORY_ORDER.filter((s) => counts.has(s));
    for (const s of counts.keys()) {
      if (!ordered.includes(s)) ordered.push(s);
    }
    return ordered.map((name) => ({ name, count: counts.get(name) ?? 0 }));
  }, [catalog, activeCategory]);

  const handleSelectCategory = (cat: string) => {
    setActiveCategory(cat);
    setActiveSubcategory('All');
  };

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return catalog.filter((item) => {
      const matchCategory =
        activeCategory === 'All' ? true : item.category === activeCategory;
      const matchSubcategory =
        activeSubcategory === 'All' || item.subcategory === activeSubcategory;
      const localizedName = getLocalizedItemName(item, 'th').toLowerCase();
      const matchQuery =
        q.length === 0 ||
        item.name.toLowerCase().includes(q) ||
        localizedName.includes(q) ||
        item.category.toLowerCase().includes(q) ||
        (categoryRenames[item.category]?.toLowerCase().includes(q) ?? false) ||
        (t.categories[item.category]?.toLowerCase().includes(q) ?? false) ||
        Boolean(item.subcategory && item.subcategory.toLowerCase().includes(q)) ||
        Boolean(item.subcategory && t.subcategories[item.subcategory]?.toLowerCase().includes(q));
      return matchCategory && matchSubcategory && matchQuery;
    });
  }, [catalog, activeCategory, activeSubcategory, searchQuery, categoryRenames, t]);

  const getCategoryLabel = (cat: string) => {
    if (cat === 'All') return t.all;
    return categoryRenames[cat] ?? t.categories[cat] ?? cat;
  };

  const handleItemPointerDown = (
    e: React.PointerEvent<HTMLButtonElement>,
    catalogId: string,
    isDrawer: boolean
  ) => {
    if (isDrawer || e.button !== 0) return;
    pointerDragRef.current = {
      catalogId,
      startX: e.clientX,
      startY: e.clientY,
      isDragging: false,
    };
  };

  const renderContent = (isDrawer: boolean) => (
    <>
      {/* Admin Mode: Add .glb Object & Manage Categories */}
      {isAdminMode && (
        <div className="shrink-0 flex flex-col gap-1.5 px-3 pt-2.5">
          <button
            type="button"
            onClick={() => {
              onOpenImportModal();
              if (isDrawer) onMobileClose();
            }}
            className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-emerald-700 active:scale-[0.98]"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>{t.addGlbObject}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onOpenManageCategories();
              if (isDrawer) onMobileClose();
            }}
            className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800 transition-colors hover:bg-amber-100 active:scale-[0.98]"
          >
            <FolderCog className="h-3.5 w-3.5" />
            <span>{t.manageCategories}</span>
          </button>
        </div>
      )}

      {/* Search Box */}
      <div className="shrink-0 px-3 pt-2.5">
        <div className="relative flex items-center">
          <Search className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-stone-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t.searchMiniatures}
            className="w-full rounded-xl border border-stone-200/90 bg-stone-50/80 py-1.5 pl-8 pr-7 text-xs text-stone-700 placeholder:text-stone-400 outline-none transition-colors focus:border-amber-500 focus:bg-white"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-2 text-stone-400 hover:text-stone-600"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Category Tabs */}
      <div
        className={`shrink-0 gap-1.5 px-3 pt-2 pb-1.5 ${
          isDrawer ? 'flex flex-nowrap items-center overflow-x-auto no-scrollbar' : 'flex flex-wrap'
        }`}
      >
        {categories.map((cat) => {
          const active = activeCategory === cat;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => handleSelectCategory(cat)}
              className={`shrink-0 rounded-lg px-2.5 py-1 text-[11px] font-medium transition-all ${
                active
                  ? 'bg-amber-600 text-white shadow-sm'
                  : 'bg-stone-100 text-stone-600 hover:bg-stone-200/70 hover:text-stone-900'
              }`}
            >
              {getCategoryLabel(cat)}
            </button>
          );
        })}
      </div>

      {/* Subcategory Filter Pills (when active category has sub-groups) */}
      {subcategories.length > 0 && (
        <div
          className={`shrink-0 gap-1 px-3 pb-1.5 ${
            isDrawer ? 'flex flex-nowrap items-center overflow-x-auto no-scrollbar' : 'flex flex-wrap'
          }`}
        >
          <button
            type="button"
            onClick={() => setActiveSubcategory('All')}
            className={`shrink-0 rounded-md px-2 py-0.5 text-[10px] font-medium transition-colors ${
              activeSubcategory === 'All'
                ? 'bg-stone-800 text-white'
                : 'border border-stone-200 bg-white text-stone-600 hover:bg-stone-100'
            }`}
          >
            {t.all}
          </button>
          {subcategories.map((sub) => {
            const active = activeSubcategory === sub.name;
            return (
              <button
                key={sub.name}
                type="button"
                onClick={() => setActiveSubcategory(sub.name)}
                className={`shrink-0 rounded-md px-2 py-0.5 text-[10px] font-medium transition-colors ${
                  active
                    ? 'bg-stone-800 text-white'
                    : 'border border-stone-200 bg-white text-stone-600 hover:bg-stone-100'
                }`}
              >
                {t.subcategories[sub.name] ?? sub.name} ({sub.count})
              </button>
            );
          })}
        </div>
      )}

      <p className="shrink-0 px-3 pb-1 text-[11px] text-stone-400">
        {isDrawer ? t.tapToPlace : t.clickOrDragToPlace}
      </p>

      {/* Miniature Grid */}
      <div
        className={`min-h-0 flex-1 grid content-start gap-2 overflow-y-auto p-3 pt-1.5 ${
          isDrawer ? 'grid-cols-3' : 'grid-cols-2'
        }`}
      >
        {filteredItems.length === 0 ? (
          <div className="col-span-full py-6 text-center text-xs text-stone-400">
            {t.noMiniaturesFound}
          </div>
        ) : (
          filteredItems.map((item) => {
            const Icon = ICON_MAP[item.id] ?? CATEGORY_ICON_MAP[item.category] ?? Box;
            const showThumb = Boolean(item.thumbnailUrl && !failedThumbs[item.id]);
            return (
              <button
                key={item.id}
                type="button"
                onPointerDown={(e) => handleItemPointerDown(e, item.id, isDrawer)}
                onClick={() => {
                  if (suppressNextClickRef.current) return;
                  onQuickPlace(item.id);
                  if (isDrawer) onMobileClose();
                }}
                className="catalog-card group relative flex select-none flex-col items-center justify-center gap-1 rounded-xl border border-stone-200/80 bg-stone-50/80 px-1.5 py-2 text-center transition-all hover:border-amber-400 hover:bg-amber-50/70 hover:shadow-sm active:scale-95 cursor-grab active:cursor-grabbing"
              >
                {isAdminMode && (
                  <span
                    role="button"
                    tabIndex={0}
                    title={t.editObject}
                    onClick={(e) => {
                      e.stopPropagation();
                      onEditItem(item);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        e.stopPropagation();
                        onEditItem(item);
                      }
                    }}
                    className="absolute top-1 right-1 flex h-5 w-5 items-center justify-center rounded-full bg-amber-100 text-amber-700 opacity-85 transition-opacity hover:bg-amber-600 hover:text-white group-hover:opacity-100"
                  >
                    <Pencil className="h-2.5 w-2.5" />
                  </span>
                )}
                {isAdminMode && item.isCustom && (
                  <span
                    role="button"
                    tabIndex={0}
                    title={t.deleteCustomItem}
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteCustomItem(item);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        e.stopPropagation();
                        onDeleteCustomItem(item);
                      }
                    }}
                    className="absolute top-1 left-1 flex h-5 w-5 items-center justify-center rounded-full bg-red-100 text-red-600 opacity-85 transition-opacity hover:bg-red-600 hover:text-white group-hover:opacity-100"
                  >
                    <Trash2 className="h-2.5 w-2.5" />
                  </span>
                )}
                {showThumb ? (
                  <div className="flex h-12 w-12 md:h-14 md:w-14 items-center justify-center">
                    <img
                      src={item.thumbnailUrl!}
                      alt={getLocalizedItemName(item, lang)}
                      loading="lazy"
                      draggable={false}
                      onError={() =>
                        setFailedThumbs((prev) => ({ ...prev, [item.id]: true }))
                      }
                      className="h-12 w-12 md:h-14 md:w-14 select-none object-contain drop-shadow-sm transition-transform duration-150 group-hover:scale-110"
                    />
                  </div>
                ) : (
                  <div
                    className="flex h-10 w-10 items-center justify-center rounded-xl text-white shadow-sm transition-transform group-hover:scale-105"
                    style={{ backgroundColor: item.color }}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                )}
                <span className="line-clamp-2 text-[11px] font-medium leading-tight text-stone-700 group-hover:text-stone-900">
                  {getLocalizedItemName(item, lang)}
                </span>
              </button>
            );
          })
        )}
      </div>
    </>
  );

  // ==================== COMPACT MODE: BOTTOM SHEET (PORTRAIT) OR LEFT SLIDE-OVER (LANDSCAPE) ====================
  if (isCompact) {
    if (!mobileOpen) return null;

    return (
      <div
        className={`fixed inset-0 z-40 flex ${
          isLandscapeCompact ? 'flex-row justify-start' : 'flex-col justify-end'
        }`}
      >
        <div
          className="absolute inset-0 bg-stone-900/35 backdrop-blur-[1px]"
          onClick={onMobileClose}
        />
        <div
          className={`relative z-10 flex flex-col overflow-hidden bg-white shadow-2xl ${
            isLandscapeCompact
              ? 'h-full w-80 max-w-[82vw] rounded-r-3xl border-r border-stone-300'
              : 'h-[70dvh] w-full rounded-t-3xl border-t border-stone-300'
          }`}
        >
          <div className="flex shrink-0 items-center justify-between border-b border-stone-200/70 px-4 py-2.5">
            <div className="flex items-center gap-2">
              <Package className="h-4 w-4 text-amber-700" />
              <span className="text-xs font-semibold uppercase tracking-wider text-stone-700">
                {t.miniatures}
              </span>
              <span className="rounded-full bg-stone-100 px-1.5 py-0.5 text-[10px] font-medium text-stone-500">
                {catalog.length}
              </span>
            </div>
            <button
              type="button"
              onClick={onMobileClose}
              aria-label={t.closeMiniatures}
              className="flex h-7 w-7 items-center justify-center rounded-lg text-stone-500 hover:bg-stone-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          {renderContent(true)}
        </div>
      </div>
    );
  }

  // ==================== DESKTOP LEFT COLLAPSIBLE SIDEBAR ====================
  return (
    <aside className="pointer-events-none fixed top-[4.5rem] left-3 bottom-6 z-20 flex items-start">
      <div
        ref={sidebarPanelRef}
        className={`pointer-events-auto flex max-h-full flex-col rounded-2xl border border-stone-300/80 bg-white/95 shadow-md backdrop-blur-md transition-all duration-200 ${
          collapsed ? 'w-12' : 'w-64'
        }`}
      >
        <div className="flex shrink-0 items-center justify-between border-b border-stone-200/70 px-3 py-2.5">
          {!collapsed && (
            <div className="flex items-center gap-2">
              <Package className="h-4 w-4 text-amber-700" />
              <span className="text-xs font-semibold uppercase tracking-wider text-stone-700">
                {t.miniatures}
              </span>
              <span className="rounded-full bg-stone-100 px-1.5 py-0.5 text-[10px] font-medium text-stone-500">
                {catalog.length}
              </span>
            </div>
          )}
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            title={collapsed ? t.expandLibrary : t.collapseLibrary}
            className="flex h-6 w-6 items-center justify-center rounded-lg text-stone-500 transition-colors hover:bg-stone-100 hover:text-stone-800"
          >
            {collapsed ? (
              <ChevronRight className="h-4 w-4" />
            ) : (
              <ChevronLeft className="h-4 w-4" />
            )}
          </button>
        </div>

        {!collapsed && renderContent(false)}
      </div>
    </aside>
  );
});
