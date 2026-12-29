export const TRAY_WIDTH = 14;
export const TRAY_DEPTH = 10;
export const TRAY_WALL_THICKNESS = 0.55;
export const TRAY_WALL_HEIGHT = 1.6;
export const TRAY_FLOOR_Y = -0.7;

// International standard sandtray: 72cm (W) x 49.5cm (D) x 7.5cm (H)
// Scaled so 72cm = 14.0 world units (1 unit ≈ 5.143 cm)
export const STANDARD_TRAY_WIDTH = 14;
export const STANDARD_TRAY_DEPTH = (14 * 49.5) / 72; // 9.625
export const STANDARD_TRAY_WALL_HEIGHT = (14 * 7.5) / 72; // ~1.458
export const PANTONE_298C_HEX = '#41B6E6';

export const SAND_SEGMENTS = 192;
export const SAND_MIN_HEIGHT = -0.58;
export const SAND_MAX_HEIGHT = 5.2;
export const WATER_LEVEL = -0.15;

export const PLACEMENT_MARGIN = 0.02;

export const DEFAULT_BRUSH = {
  tool: 'raise' as const,
  size: 1.35,
  strength: 0.55,
  rakeGrooves: 3 as const,
};
