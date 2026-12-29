import type {
  PlacedObject,
  SandThemeId,
  SculptTool,
  TrayShapeId,
} from '../types/sandtray';
import { clearWaterMap, GRID_SIZE } from './waterPatchHelper';

export interface LiveCameraState {
  pos: [number, number, number];
  target: [number, number, number];
}

export interface LiveCursorState {
  visible: boolean;
  x: number;
  z: number;
  size: number;
  tool: SculptTool;
}

export interface LiveDragPreview {
  catalogId: string;
  x: number;
  z: number;
  rotationY: number;
}

export interface LiveFullStateMessage {
  type: 'full_state';
  sandTheme: SandThemeId;
  trayShape: TrayShapeId;
  trayColor: string;
  trayInnerColor: string;
  trayFloorColor: string;
  heightmapB64: string;
  wetCells: number[]; // flat pairs [idx0, levelMilli0, idx1, levelMilli1, ...]
  objects: PlacedObject[];
  camera?: LiveCameraState;
}

export interface LiveTerrainPatchMessage {
  type: 'terrain_patch';
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  heightsB64: string;
}

export interface LiveObjectsMessage {
  type: 'objects';
  objects: PlacedObject[];
  dragPreview: LiveDragPreview | null;
}

export interface LiveWaterMessage {
  type: 'water';
  wetCells: number[];
}

export interface LiveStyleMessage {
  type: 'style';
  sandTheme: SandThemeId;
  trayShape: TrayShapeId;
  trayColor: string;
  trayInnerColor: string;
  trayFloorColor: string;
}

export interface LiveCameraMessage {
  type: 'camera';
  pos: [number, number, number];
  target: [number, number, number];
}

export interface LiveCursorMessage {
  type: 'cursor';
  cursor: LiveCursorState;
}

export interface LiveRoomStatusMessage {
  type: 'room_status';
  hostOnline: boolean;
  viewerCount: number;
}

export type LiveVoiceSignalMessage =
  | { type: 'welcome'; peerId: string; role: 'host' | 'viewer' }
  | { type: 'voice_join'; from: string; role: 'host' | 'viewer' }
  | { type: 'voice_leave'; from: string }
  | { type: 'voice_audio'; from: string; sr: number; pcm: string }
  | { type: 'rtc_offer'; from: string; payload: RTCSessionDescriptionInit }
  | { type: 'rtc_answer'; from: string; payload: RTCSessionDescriptionInit }
  | { type: 'rtc_ice'; from: string; payload: RTCIceCandidateInit };

export type LiveIncomingMessage =
  | LiveFullStateMessage
  | LiveTerrainPatchMessage
  | LiveObjectsMessage
  | LiveWaterMessage
  | LiveStyleMessage
  | LiveCameraMessage
  | LiveCursorMessage
  | LiveRoomStatusMessage
  | LiveVoiceSignalMessage
  | { type: 'request_full_state' }
  | { type: 'room_closed' }
  | { type: 'pong' };

const HEIGHT_QUANT = 2000; // 0.0005 world-unit resolution, fits [-16..+16] in Int16

function uint8ToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const sub = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...sub);
  }
  return btoa(binary);
}

function base64ToUint8(b64: string): Uint8Array {
  const binary = atob(b64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

export function encodeHeightmapB64(heightmap: Float32Array): string {
  const i16 = new Int16Array(heightmap.length);
  for (let i = 0; i < heightmap.length; i++) {
    const q = Math.round(heightmap[i] * HEIGHT_QUANT);
    i16[i] = Math.max(-32767, Math.min(32767, q));
  }
  return uint8ToBase64(new Uint8Array(i16.buffer));
}

export function decodeHeightmapB64(b64: string, target: Float32Array): boolean {
  try {
    const bytes = base64ToUint8(b64);
    if (bytes.byteLength !== target.length * 2) return false;
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    for (let i = 0; i < target.length; i++) {
      target[i] = view.getInt16(i * 2, true) / HEIGHT_QUANT;
    }
    return true;
  } catch {
    return false;
  }
}

export function encodeTerrainPatchB64(
  heightmap: Float32Array,
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number
): string {
  const w = maxX - minX + 1;
  const h = maxZ - minZ + 1;
  const i16 = new Int16Array(w * h);
  let k = 0;
  for (let iz = minZ; iz <= maxZ; iz++) {
    const row = iz * GRID_SIZE;
    for (let ix = minX; ix <= maxX; ix++) {
      const q = Math.round(heightmap[row + ix] * HEIGHT_QUANT);
      i16[k++] = Math.max(-32767, Math.min(32767, q));
    }
  }
  return uint8ToBase64(new Uint8Array(i16.buffer));
}

export function applyTerrainPatchB64(
  heightmap: Float32Array,
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number,
  b64: string
): boolean {
  try {
    if (
      !Number.isInteger(minX) ||
      !Number.isInteger(maxX) ||
      !Number.isInteger(minZ) ||
      !Number.isInteger(maxZ) ||
      minX < 0 ||
      minZ < 0 ||
      maxX >= GRID_SIZE ||
      maxZ >= GRID_SIZE ||
      minX > maxX ||
      minZ > maxZ
    ) {
      return false;
    }
    const w = maxX - minX + 1;
    const h = maxZ - minZ + 1;
    const bytes = base64ToUint8(b64);
    if (bytes.byteLength !== w * h * 2) return false;
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    let k = 0;
    for (let iz = minZ; iz <= maxZ; iz++) {
      const row = iz * GRID_SIZE;
      for (let ix = minX; ix <= maxX; ix++) {
        heightmap[row + ix] = view.getInt16(k * 2, true) / HEIGHT_QUANT;
        k++;
      }
    }
    return true;
  } catch {
    return false;
  }
}

export function encodeSparseWater(waterMap: Float32Array, noWaterVal = 99): number[] {
  const out: number[] = [];
  for (let i = 0; i < waterMap.length; i++) {
    if (waterMap[i] < noWaterVal - 1) {
      out.push(i, Math.round(waterMap[i] * 1000));
    }
  }
  return out;
}

export function decodeSparseWater(waterMap: Float32Array, wetCells: number[]): void {
  clearWaterMap(waterMap);
  for (let i = 0; i + 1 < wetCells.length; i += 2) {
    const idx = wetCells[i];
    const lvl = wetCells[i + 1] / 1000;
    if (idx >= 0 && idx < waterMap.length && Number.isFinite(lvl)) {
      waterMap[idx] = lvl;
    }
  }
}

export function generateRoomCode(): string {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  const code = 100000 + (buf[0] % 900000);
  return String(code);
}

export function generateHostToken(): string {
  const buf = new Uint8Array(24);
  crypto.getRandomValues(buf);
  return Array.from(buf, (b) => b.toString(16).padStart(2, '0')).join('');
}

export function resolveLiveEndpoints(
  roomCode: string,
  role: 'host' | 'viewer',
  token?: string
): { wsUrl: string; infoUrl: string } {
  const metaEnv = (import.meta as unknown as { env?: Record<string, string | undefined> }).env;
  const envBase = metaEnv?.VITE_LIVE_WS_URL?.trim();
  const params = new URLSearchParams({ room: roomCode, role });
  if (token) params.set('token', token);

  if (envBase) {
    const clean = envBase.replace(/\/+$/, '');
    const wsProto = clean.replace(/^http:/i, 'ws:').replace(/^https:/i, 'wss:');
    const httpProto = clean.replace(/^ws:/i, 'http:').replace(/^wss:/i, 'https:');
    return {
      wsUrl: `${wsProto}/ws?${params.toString()}`,
      infoUrl: `${httpProto}/info?room=${encodeURIComponent(roomCode)}`,
    };
  }

  const isHttps = window.location.protocol === 'https:';
  const wsOrigin = `${isHttps ? 'wss:' : 'ws:'}//${window.location.host}`;
  return {
    wsUrl: `${wsOrigin}/api/live/ws?${params.toString()}`,
    infoUrl: `/api/live/info?room=${encodeURIComponent(roomCode)}`,
  };
}
