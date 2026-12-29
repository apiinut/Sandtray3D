export type InteractionMode = 'sculpt' | 'select';

export type SculptTool = 'raise' | 'dig' | 'smooth' | 'rake' | 'water';

export type CameraPreset = 'perspective' | 'topDown' | 'eyeLevel';

export type SandThemeId = 'natural' | 'zen' | 'earth' | 'snow';

export type TrayShapeId =
  | 'standard'
  | 'rectangle'
  | 'square'
  | 'circle'
  | 'hexagon'
  | 'octagon';

export type ProceduralObjectType =
  | 'tree'
  | 'pine'
  | 'house'
  | 'castle'
  | 'rock'
  | 'boat'
  | 'person'
  | 'cat'
  | 'bridge'
  | 'fence'
  | 'star'
  | 'heart';

export interface BrushSettings {
  tool: SculptTool;
  size: number;     // radius in world units
  strength: number; // 0.1 to 1.0
  rakeGrooves?: 3 | 4 | 5; // number of parallel Zen sand grooves for the Rake tool
}

export interface CatalogItem {
  id: string;
  name: string;
  category: string;
  modelUrl: string | null;
  thumbnailUrl?: string | null;
  defaultScale: number;
  color: string;
  isThesisKey?: boolean;
  /** Optional sub-group inside a category (e.g. "Food & Drinks" in Household Items). */
  subcategory?: string;
  /** Intrinsic size relative to a standing figure (1.0 ≈ 1.15 units max extent). */
  sizeFactor?: number;
  /** True when uploaded via Admin Mode into Cloudflare R2 / custom catalog. */
  isCustom?: boolean;
}

export interface CatalogItemOverride {
  name?: string;
  category?: string;
  subcategory?: string | null;
}

export interface CatalogOverrides {
  customCategories: string[];
  categoryRenames: Record<string, string>;
  itemOverrides: Record<string, CatalogItemOverride>;
}

export interface PlacedObject {
  id: string;
  catalogId: string;
  x: number;
  z: number;
  rotationX?: number;   // radians (default 0)
  rotationY: number;    // radians
  rotationZ?: number;   // radians (default 0)
  scale: number;        // uniform scale multiplier
  heightOffset: number; // Y offset relative to support surface (sand / rim / tabletop)
  /** When true, the object floats in mid-air; when false/omitted, it drops/rests on the surface. */
  isFloating?: boolean;
  /** Optional custom written text displayed on writable objects (e.g. Yellow Post-it). */
  noteText?: string;
}

export interface SavedSandtrayScene {
  version: number;
  savedAt: string;
  sandTheme: SandThemeId;
  trayShape?: TrayShapeId;
  trayColor?: string;
  trayInnerColor?: string;
  trayFloorColor?: string;
  waterMap?: number[] | null;
  heightmap: number[];
  objects: PlacedObject[];
}
