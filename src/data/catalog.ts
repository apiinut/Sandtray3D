import type { CameraPreset, CatalogItem, SandThemeId, TrayShapeId } from '../types/sandtray';

export const THESIS_CATEGORY_ORDER: readonly string[] = [
  'People',
  'Animals',
  'Plants & Trees',
  'Buildings',
  'Vehicles',
  'Food & Drinks',
  'Household & Tools',
  'Weapons & Armor',
  'Nature & Terrain',
  'Fences & Outdoors',
  'Fantasy & Space',
  'Spiritual - Mystical',
];

export const DEFAULT_CATALOG: CatalogItem[] = [
  { id: 'tree', name: 'Tree', category: 'Plants & Trees', modelUrl: null, defaultScale: 1.0, color: '#4d7c4f' },
  { id: 'pine', name: 'Pine', category: 'Plants & Trees', modelUrl: null, defaultScale: 1.0, color: '#2f6246' },
  { id: 'rock', name: 'Rock', category: 'Nature & Terrain', modelUrl: null, defaultScale: 1.0, color: '#7c7872' },
  { id: 'house', name: 'House', category: 'Buildings', modelUrl: null, defaultScale: 1.0, color: '#c96b4b' },
  { id: 'castle', name: 'Castle', category: 'Buildings', modelUrl: null, defaultScale: 1.0, color: '#9e9589' },
  { id: 'bridge', name: 'Bridge', category: 'Fences & Outdoors', modelUrl: null, defaultScale: 1.0, color: '#9c6639' },
  { id: 'fence', name: 'Fence', category: 'Fences & Outdoors', modelUrl: null, defaultScale: 1.0, color: '#a8764a' },
  { id: 'person', name: 'Person', category: 'People', modelUrl: null, defaultScale: 1.0, color: '#d98a5f' },
  { id: 'cat', name: 'Cat', category: 'Animals', modelUrl: null, defaultScale: 1.0, color: '#d89b5c' },
  { id: 'boat', name: 'Boat', category: 'Vehicles', modelUrl: null, defaultScale: 1.0, color: '#4f7ea8' },
  { id: 'star', name: 'Star', category: 'Fantasy & Space', modelUrl: null, defaultScale: 1.0, color: '#e2a93b' },
  { id: 'heart', name: 'Heart', category: 'Spiritual - Mystical', modelUrl: null, defaultScale: 1.0, color: '#d65a6e' },
];

export interface SandThemeConfig {
  id: SandThemeId;
  label: string;
  swatch: string;
  baseRGB: [number, number, number];
  grainSpread: number;
  roughness: number;
  bumpScale: number;
}

export const SAND_THEMES: Record<SandThemeId, SandThemeConfig> = {
  natural: {
    id: 'natural',
    label: 'Natural Sand',
    swatch: '#e8d7b9',
    baseRGB: [234, 219, 192],
    grainSpread: 11,
    roughness: 0.89,
    bumpScale: 0.02,
  },
  zen: {
    id: 'zen',
    label: 'White Zen Sand',
    swatch: '#f2efe9',
    baseRGB: [244, 241, 234],
    grainSpread: 8,
    roughness: 0.91,
    bumpScale: 0.018,
  },
  earth: {
    id: 'earth',
    label: 'Dark Earth',
    swatch: '#735a46',
    baseRGB: [118, 93, 72],
    grainSpread: 14,
    roughness: 0.93,
    bumpScale: 0.028,
  },
  snow: {
    id: 'snow',
    label: 'Snow',
    swatch: '#edf4fa',
    baseRGB: [241, 247, 252],
    grainSpread: 6,
    roughness: 0.74,
    bumpScale: 0.014,
  },
};

export const SAND_THEME_LIST: SandThemeConfig[] = [
  SAND_THEMES.natural,
  SAND_THEMES.zen,
  SAND_THEMES.earth,
  SAND_THEMES.snow,
];

export interface CameraPresetConfig {
  id: CameraPreset;
  label: string;
  position: [number, number, number];
  target: [number, number, number];
}

export const CAMERA_PRESETS: Record<CameraPreset, CameraPresetConfig> = {
  perspective: {
    id: 'perspective',
    label: 'Perspective',
    position: [0, 10.5, 11.5],
    target: [0, 0, 0],
  },
  topDown: {
    id: 'topDown',
    label: 'Top-Down',
    position: [0, 16.5, 0.05],
    target: [0, 0, 0],
  },
  eyeLevel: {
    id: 'eyeLevel',
    label: 'Eye-Level',
    position: [0, 1.45, 6.4],
    target: [0, 0.55, -2.6],
  },
};

export const CAMERA_PRESET_LIST: CameraPresetConfig[] = [
  CAMERA_PRESETS.perspective,
  CAMERA_PRESETS.topDown,
  CAMERA_PRESETS.eyeLevel,
];

export interface TrayColorPreset {
  id: string;
  label: string;
  color: string;
}

export const DEFAULT_TRAY_COLOR = '#b77f4d';
export const DEFAULT_TRAY_INNER_COLOR = '#41B6E6'; // Pantone 298 C

export const TRAY_COLOR_PRESETS: TrayColorPreset[] = [
  { id: 'honey', label: 'Honey Wood', color: '#b77f4d' },
  { id: 'walnut', label: 'Dark Walnut', color: '#5c3d28' },
  { id: 'oak', label: 'Natural Oak', color: '#d4b48c' },
  { id: 'cream', label: 'Cream White', color: '#ede7dd' },
  { id: 'sage', label: 'Sage Green', color: '#6b8772' },
  { id: 'slate', label: 'Slate Blue', color: '#4f6b84' },
  { id: 'terracotta', label: 'Terracotta', color: '#b86349' },
  { id: 'charcoal', label: 'Charcoal', color: '#3b3938' },
];

export const TRAY_INNER_COLOR_PRESETS: TrayColorPreset[] = [
  { id: 'pantone298c', label: 'Pantone 298 C', color: '#41B6E6' },
  { id: 'ocean', label: 'Classic Blue', color: '#2d6f96' },
  { id: 'sky', label: 'Soft Sky', color: '#7cc9eb' },
  { id: 'wood', label: 'Natural Wood', color: '#c99c6d' },
  { id: 'sand', label: 'Warm Sand', color: '#dfd0b0' },
  { id: 'sage', label: 'Sage Mist', color: '#7da18a' },
  { id: 'charcoal', label: 'Charcoal', color: '#3f434a' },
  { id: 'white', label: 'Pure White', color: '#f3f4f6' },
];

export interface TrayShapeConfig {
  id: TrayShapeId;
  label: string;
}

export const TRAY_SHAPE_LIST: TrayShapeConfig[] = [
  { id: 'standard', label: 'Standard (49.5×72 cm)' },
  { id: 'rectangle', label: 'Rectangle' },
  { id: 'square', label: 'Square' },
  { id: 'circle', label: 'Circle' },
  { id: 'hexagon', label: 'Hexagon' },
  { id: 'octagon', label: 'Octagon' },
];
