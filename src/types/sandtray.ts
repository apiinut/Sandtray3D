export type InteractionMode = 'sculpt' | 'select';

export type SculptTool = 'raise' | 'dig' | 'smooth' | 'water';

export type CameraPreset = 'perspective' | 'topDown' | 'eyeLevel';

export type SandThemeId = 'natural' | 'zen' | 'earth' | 'snow';

export type TrayShapeId = 'rectangle' | 'square' | 'circle' | 'hexagon' | 'octagon';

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
}

export interface PlacedObject {
  id: string;
  catalogId: string;
  x: number;
  z: number;
  rotationY: number;    // radians
  scale: number;        // uniform scale multiplier
  heightOffset: number; // Y offset relative to sand surface
}

export interface SavedSandtrayScene {
  version: number;
  savedAt: string;
  sandTheme: SandThemeId;
  trayShape?: TrayShapeId;
  trayColor?: string;
  waterMap?: number[] | null;
  heightmap: number[];
  objects: PlacedObject[];
}
