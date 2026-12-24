export type PostureId =
  | 'standing'
  | 'faceUp'
  | 'faceDown'
  | 'leftSide'
  | 'rightSide'
  | 'upsideDown';

export interface PostureConfig {
  id: PostureId;
  rotationX: number;
  rotationZ: number;
}

export const POSTURE_LIST: PostureConfig[] = [
  { id: 'standing', rotationX: 0, rotationZ: 0 },
  { id: 'faceUp', rotationX: -Math.PI / 2, rotationZ: 0 },
  { id: 'faceDown', rotationX: Math.PI / 2, rotationZ: 0 },
  { id: 'leftSide', rotationX: 0, rotationZ: Math.PI / 2 },
  { id: 'rightSide', rotationX: 0, rotationZ: -Math.PI / 2 },
  { id: 'upsideDown', rotationX: Math.PI, rotationZ: 0 },
];

function normAngle(rad: number): number {
  let a = rad % (Math.PI * 2);
  if (a < 0) a += Math.PI * 2;
  return a;
}

function angleDiff(a: number, b: number): number {
  const d = Math.abs(normAngle(a) - normAngle(b));
  return Math.min(d, Math.PI * 2 - d);
}

/**
 * Detect which preset posture matches (rotationX, rotationZ), or null if custom angled.
 */
export function detectPosture(rotX = 0, rotZ = 0): PostureId | null {
  const tol = 0.12; // ~7 degrees
  for (const p of POSTURE_LIST) {
    if (angleDiff(rotX, p.rotationX) < tol && angleDiff(rotZ, p.rotationZ) < tol) {
      return p.id;
    }
  }
  return null;
}

/**
 * Cycle to the next posture preset when pressing T.
 */
export function getNextPosture(rotX = 0, rotZ = 0): PostureConfig {
  const current = detectPosture(rotX, rotZ);
  if (!current) return POSTURE_LIST[0];
  const idx = POSTURE_LIST.findIndex((p) => p.id === current);
  return POSTURE_LIST[(idx + 1) % POSTURE_LIST.length];
}
