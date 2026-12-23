import { useMemo, useState } from 'react';
import {
  Anchor,
  Box,
  Castle,
  Cat,
  ChevronLeft,
  ChevronRight,
  Crosshair,
  Fence,
  Heart,
  Home,
  Mountain,
  Package,
  PawPrint,
  Search,
  Sparkles,
  TreeDeciduous,
  TreePine,
  User,
  Utensils,
  Waypoints,
  X,
} from 'lucide-react';
import type { CatalogItem } from '../../types/sandtray';

interface ObjectSidebarProps {
  catalog: CatalogItem[];
  onQuickPlace: (catalogId: string) => void;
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
  Animals: PawPrint,
  Characters: User,
  Food: Utensils,
  Weapons: Crosshair,
  Nature: TreeDeciduous,
  Structures: Home,
  Items: Box,
};

export function ObjectSidebar({
  catalog,
  onQuickPlace,
  mobileOpen,
  onMobileClose,
}: ObjectSidebarProps) {
  const [collapsed, setCollapsed] = useState(false);
  const [activeCategory, setActiveCategory] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [failedThumbs, setFailedThumbs] = useState<Record<string, boolean>>({});

  const categories = useMemo(() => {
    const unique = Array.from(new Set(catalog.map((c) => c.category)));
    return ['All', ...unique];
  }, [catalog]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return catalog.filter((item) => {
      const matchCategory = activeCategory === 'All' || item.category === activeCategory;
      const matchQuery =
        q.length === 0 ||
        item.name.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q);
      return matchCategory && matchQuery;
    });
  }, [catalog, activeCategory, searchQuery]);

  const handleDragStart = (e: React.DragEvent<HTMLButtonElement>, catalogId: string) => {
    e.dataTransfer.setData('application/x-sandtray-object', catalogId);
    e.dataTransfer.effectAllowed = 'copy';
  };

  const renderContent = (isMobile: boolean) => (
    <>
      {/* Search Box */}
      <div className="px-3 pt-2.5">
        <div className="relative flex items-center">
          <Search className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-stone-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search miniatures..."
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
        className={`gap-1 px-3 pt-2 pb-1 ${
          isMobile ? 'flex overflow-x-auto no-scrollbar' : 'flex flex-wrap'
        }`}
      >
        {categories.map((cat) => {
          const active = activeCategory === cat;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setActiveCategory(cat)}
              className={`shrink-0 rounded-lg px-2.5 py-1 text-[11px] font-medium transition-all ${
                active
                  ? 'bg-amber-600 text-white shadow-sm'
                  : 'bg-stone-100 text-stone-600 hover:bg-stone-200/70 hover:text-stone-900'
              }`}
            >
              {cat}
            </button>
          );
        })}
      </div>

      <p className="px-3 pt-1 text-[11px] text-stone-400">
        {isMobile ? 'Tap an item to place onto the sand' : 'Click or drag onto the sand'}
      </p>

      {/* Miniature Grid */}
      <div
        className={`grid gap-2 overflow-y-auto p-3 pt-2 ${
          isMobile ? 'grid-cols-3' : 'grid-cols-2'
        }`}
      >
        {filteredItems.length === 0 ? (
          <div className="col-span-full py-6 text-center text-xs text-stone-400">
            No miniatures found
          </div>
        ) : (
          filteredItems.map((item) => {
            const Icon = ICON_MAP[item.id] ?? CATEGORY_ICON_MAP[item.category] ?? Box;
            const showThumb = Boolean(item.thumbnailUrl && !failedThumbs[item.id]);
            return (
              <button
                key={item.id}
                type="button"
                draggable={!isMobile}
                onDragStart={(e) => handleDragStart(e, item.id)}
                onClick={() => {
                  onQuickPlace(item.id);
                  if (isMobile) onMobileClose();
                }}
                className="group relative flex flex-col items-center justify-center gap-1.5 rounded-xl border border-stone-200/80 bg-stone-50/80 px-2 py-2 text-center transition-all hover:border-amber-400 hover:bg-amber-50/70 hover:shadow-sm active:scale-95 cursor-grab active:cursor-grabbing"
              >
                {showThumb ? (
                  <div className="flex h-14 w-14 items-center justify-center">
                    <img
                      src={item.thumbnailUrl!}
                      alt={item.name}
                      loading="lazy"
                      draggable={false}
                      onError={() =>
                        setFailedThumbs((prev) => ({ ...prev, [item.id]: true }))
                      }
                      className="h-14 w-14 select-none object-contain drop-shadow-sm transition-transform duration-150 group-hover:scale-110"
                    />
                  </div>
                ) : (
                  <div
                    className="flex h-11 w-11 items-center justify-center rounded-xl text-white shadow-sm transition-transform group-hover:scale-105"
                    style={{ backgroundColor: item.color }}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                )}
                <span className="line-clamp-2 text-[11px] font-medium leading-tight text-stone-700 group-hover:text-stone-900">
                  {item.name}
                </span>
              </button>
            );
          })
        )}
      </div>
    </>
  );

  return (
    <>
      {/* Desktop Left Collapsible Sidebar */}
      <aside className="pointer-events-none fixed top-[4.5rem] left-3 bottom-6 z-20 hidden md:flex items-start">
        <div
          className={`pointer-events-auto flex max-h-full flex-col rounded-2xl border border-stone-300/80 bg-white/95 shadow-md backdrop-blur-md transition-all duration-200 ${
            collapsed ? 'w-12' : 'w-64'
          }`}
        >
          {/* Header */}
          <div className="flex items-center justify-between border-b border-stone-200/70 px-3 py-2.5">
            {!collapsed && (
              <div className="flex items-center gap-2">
                <Package className="h-4 w-4 text-amber-700" />
                <span className="text-xs font-semibold uppercase tracking-wider text-stone-700">
                  Miniatures
                </span>
                <span className="rounded-full bg-stone-100 px-1.5 py-0.5 text-[10px] font-medium text-stone-500">
                  {catalog.length}
                </span>
              </div>
            )}
            <button
              type="button"
              onClick={() => setCollapsed((c) => !c)}
              title={collapsed ? 'Expand miniature library' : 'Collapse miniature library'}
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

      {/* Mobile Bottom Sheet Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex flex-col justify-end md:hidden">
          <div
            className="absolute inset-0 bg-stone-900/30 backdrop-blur-[1px]"
            onClick={onMobileClose}
          />
          <div className="relative z-10 flex h-[68dvh] w-full flex-col rounded-t-3xl border-t border-stone-300 bg-white/98 shadow-2xl">
            <div className="flex shrink-0 items-center justify-between border-b border-stone-200/70 px-4 py-3">
              <div className="flex items-center gap-2">
                <Package className="h-4 w-4 text-amber-700" />
                <span className="text-xs font-semibold uppercase tracking-wider text-stone-700">
                  Miniatures
                </span>
                <span className="rounded-full bg-stone-100 px-1.5 py-0.5 text-[10px] font-medium text-stone-500">
                  {catalog.length}
                </span>
              </div>
              <button
                type="button"
                onClick={onMobileClose}
                aria-label="Close miniatures"
                className="flex h-7 w-7 items-center justify-center rounded-lg text-stone-500 hover:bg-stone-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {renderContent(true)}
          </div>
        </div>
      )}
    </>
  );
}
