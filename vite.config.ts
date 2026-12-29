import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Duplex } from 'node:stream';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

const CATEGORY_COLORS: Record<string, string> = {
  People: '#c97a53',
  Animals: '#c88c4a',
  Vegetation: '#4d7c4f',
  Buildings: '#9c6639',
  Vehicles: '#4f7ea8',
  'Fences & Signs': '#a8764a',
  'Natural Items': '#7c7872',
  Fantasy: '#7d5ba6',
  'Spiritual / Mystical': '#b5893e',
  Landscaping: '#6a8455',
  'Household Items': '#cf6a4c',
};

function sendJson(res: ServerResponse, status: number, data: unknown) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(data));
}

async function readBodyBuffer(req: IncomingMessage): Promise<Buffer> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  return Buffer.concat(chunks);
}

function toSlug(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/\.glb$/i, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return base || `model_${Date.now()}`;
}

// ==================== LOCAL DEV RFC-6455 WEBSOCKET LIVE ROOM HUB ====================
interface LocalWsClient {
  clientId: string;
  socket: Duplex;
  role: 'host' | 'viewer';
  send: (text: string) => void;
  close: () => void;
}

interface LocalLiveRoom {
  hostToken: string;
  snapshot: string | null;
  clients: Set<LocalWsClient>;
}

function encodeWsTextFrame(text: string): Buffer {
  const payload = Buffer.from(text, 'utf-8');
  const len = payload.length;
  let header: Buffer;
  if (len < 126) {
    header = Buffer.from([0x81, len]);
  } else if (len <= 65535) {
    header = Buffer.alloc(4);
    header[0] = 0x81;
    header[1] = 126;
    header.writeUInt16BE(len, 2);
  } else {
    header = Buffer.alloc(10);
    header[0] = 0x81;
    header[1] = 127;
    header.writeBigUInt64BE(BigInt(len), 2);
  }
  return Buffer.concat([header, payload]);
}

function attachLocalLiveWsHub(
  httpServer: import('node:http').Server | import('node:https').Server,
  rooms: Map<string, LocalLiveRoom>
) {
  const broadcastRoomStatus = (room: LocalLiveRoom) => {
    let hostOnline = false;
    let viewerCount = 0;
    for (const c of room.clients) {
      if (c.role === 'host') hostOnline = true;
      else viewerCount++;
    }
    const msg = JSON.stringify({ type: 'room_status', hostOnline, viewerCount });
    for (const c of room.clients) c.send(msg);
  };

  httpServer.on('upgrade', (req, socket, head) => {
    const reqUrl = new URL(req.url || '/', 'http://localhost');
    if (reqUrl.pathname !== '/api/live/ws') return;

    const roomCode = (reqUrl.searchParams.get('room') ?? '').trim();
    const role: 'host' | 'viewer' =
      reqUrl.searchParams.get('role') === 'host' ? 'host' : 'viewer';
    const token = reqUrl.searchParams.get('token') ?? '';
    const wsKey = req.headers['sec-websocket-key'];

    if (!/^\d{6}$/.test(roomCode) || typeof wsKey !== 'string') {
      socket.write('HTTP/1.1 400 Bad Request\r\n\r\n');
      socket.destroy();
      return;
    }

    let room = rooms.get(roomCode);
    if (role === 'host') {
      if (token.length < 16) {
        socket.write('HTTP/1.1 400 Bad Request\r\n\r\n');
        socket.destroy();
        return;
      }
      if (!room) {
        room = { hostToken: token, snapshot: null, clients: new Set() };
        rooms.set(roomCode, room);
      } else if (room.hostToken !== token) {
        const hasActiveHost = Array.from(room.clients).some((c) => c.role === 'host');
        if (hasActiveHost) {
          socket.write('HTTP/1.1 409 Conflict\r\n\r\n');
          socket.destroy();
          return;
        }
        room.hostToken = token;
        room.snapshot = null;
      }
      for (const c of Array.from(room.clients)) {
        if (c.role === 'host') c.close();
      }
    } else if (!room) {
      socket.write('HTTP/1.1 404 Not Found\r\n\r\n');
      socket.destroy();
      return;
    }

    const accept = crypto
      .createHash('sha1')
      .update(wsKey + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11')
      .digest('base64');

    socket.write(
      'HTTP/1.1 101 Switching Protocols\r\n' +
        'Upgrade: websocket\r\n' +
        'Connection: Upgrade\r\n' +
        `Sec-WebSocket-Accept: ${accept}\r\n\r\n`
    );

    const activeRoom = room;
    const clientId = crypto.randomUUID();
    let closed = false;
    const client: LocalWsClient = {
      clientId,
      socket,
      role,
      send(text: string) {
        if (closed || socket.destroyed) return;
        try {
          socket.write(encodeWsTextFrame(text));
        } catch {
          // ignore
        }
      },
      close() {
        if (closed) return;
        closed = true;
        activeRoom.clients.delete(client);
        try {
          socket.write(Buffer.from([0x88, 0x00]));
          socket.end();
        } catch {
          socket.destroy();
        }
      },
    };

    activeRoom.clients.add(client);
    client.send(JSON.stringify({ type: 'welcome', peerId: clientId, role }));

    if (role === 'viewer') {
      if (activeRoom.snapshot) {
        client.send(activeRoom.snapshot);
      } else {
        for (const c of activeRoom.clients) {
          if (c.role === 'host') c.send(JSON.stringify({ type: 'request_full_state' }));
        }
      }
    }
    broadcastRoomStatus(activeRoom);

    let recvBuf = head && head.length > 0 ? Buffer.from(head) : Buffer.alloc(0);
    let fragments: Buffer[] = [];

    const handleMessage = (text: string) => {
      let parsed: { type?: string } | null = null;
      try {
        parsed = JSON.parse(text) as { type?: string };
      } catch {
        return;
      }
      if (!parsed || typeof parsed.type !== 'string') return;

      if (parsed.type === 'ping') {
        client.send(JSON.stringify({ type: 'pong' }));
        return;
      }
      if (parsed.type === 'voice_audio') {
        const audio = parsed as { sr?: unknown; pcm?: unknown };
        if (typeof audio.sr !== 'number' || typeof audio.pcm !== 'string' || audio.pcm.length > 24000) {
          return;
        }
        const msg = JSON.stringify({
          type: 'voice_audio',
          from: clientId,
          sr: audio.sr,
          pcm: audio.pcm,
        });
        for (const c of activeRoom.clients) {
          if (c !== client) c.send(msg);
        }
        return;
      }
      if (parsed.type === 'voice_join' || parsed.type === 'voice_leave') {
        const msg = JSON.stringify({ type: parsed.type, from: clientId, role });
        for (const c of activeRoom.clients) {
          if (c !== client) c.send(msg);
        }
        return;
      }
      if (
        parsed.type === 'rtc_offer' ||
        parsed.type === 'rtc_answer' ||
        parsed.type === 'rtc_ice'
      ) {
        const sig = parsed as { type: string; to?: unknown; payload?: unknown };
        if (typeof sig.to !== 'string' || !sig.to) return;
        const forward = JSON.stringify({
          type: sig.type,
          from: clientId,
          payload: sig.payload,
        });
        for (const c of activeRoom.clients) {
          if (c.clientId === sig.to) {
            c.send(forward);
            break;
          }
        }
        return;
      }
      if (role === 'viewer') {
        if (parsed.type === 'request_full_state') {
          if (activeRoom.snapshot) client.send(activeRoom.snapshot);
          else {
            for (const c of activeRoom.clients) {
              if (c.role === 'host') c.send(JSON.stringify({ type: 'request_full_state' }));
            }
          }
        }
        return;
      }
      if (parsed.type === 'full_state') {
        activeRoom.snapshot = text;
        for (const c of activeRoom.clients) {
          if (c.role === 'viewer') c.send(text);
        }
        return;
      }
      if (parsed.type === 'close_room') {
        for (const c of Array.from(activeRoom.clients)) {
          if (c.role === 'viewer') {
            c.send(JSON.stringify({ type: 'room_closed' }));
            c.close();
          }
        }
        rooms.delete(roomCode);
        client.close();
        return;
      }
      for (const c of activeRoom.clients) {
        if (c.role === 'viewer') c.send(text);
      }
    };

    const processFrames = () => {
      while (recvBuf.length >= 2) {
        const b0 = recvBuf[0];
        const b1 = recvBuf[1];
        const fin = (b0 & 0x80) !== 0;
        const opcode = b0 & 0x0f;
        const masked = (b1 & 0x80) !== 0;
        let payloadLen = b1 & 0x7f;
        let offset = 2;

        if (payloadLen === 126) {
          if (recvBuf.length < 4) return;
          payloadLen = recvBuf.readUInt16BE(2);
          offset = 4;
        } else if (payloadLen === 127) {
          if (recvBuf.length < 10) return;
          payloadLen = Number(recvBuf.readBigUInt64BE(2));
          offset = 10;
        }

        const maskLen = masked ? 4 : 0;
        if (recvBuf.length < offset + maskLen + payloadLen) return;

        const payload = Buffer.from(
          recvBuf.subarray(offset + maskLen, offset + maskLen + payloadLen)
        );
        if (masked) {
          const mask = recvBuf.subarray(offset, offset + 4);
          for (let i = 0; i < payload.length; i++) {
            payload[i] ^= mask[i & 3];
          }
        }
        recvBuf = recvBuf.subarray(offset + maskLen + payloadLen);

        if (opcode === 0x8) {
          client.close();
          broadcastRoomStatus(activeRoom);
          return;
        }
        if (opcode === 0x9) {
          // Ping -> Pong
          try {
            socket.write(Buffer.concat([Buffer.from([0x8a, payload.length]), payload]));
          } catch {
            // ignore
          }
          continue;
        }
        if (opcode === 0x1 || opcode === 0x0) {
          fragments.push(payload);
          if (fin) {
            const fullText = Buffer.concat(fragments).toString('utf-8');
            fragments = [];
            handleMessage(fullText);
          }
        }
      }
    };

    socket.on('data', (chunk: Buffer) => {
      recvBuf = Buffer.concat([recvBuf, chunk]);
      processFrames();
    });

    const onDisconnect = () => {
      if (!closed) {
        closed = true;
        activeRoom.clients.delete(client);
        const leaveMsg = JSON.stringify({ type: 'voice_leave', from: clientId });
        for (const c of activeRoom.clients) c.send(leaveMsg);
        broadcastRoomStatus(activeRoom);
      }
    };
    socket.on('close', onDisconnect);
    socket.on('end', onDisconnect);
    socket.on('error', onDisconnect);

    if (recvBuf.length > 0) processFrames();
  });
}

/**
 * Local dev mirror of Cloudflare Pages Functions (/api/*).
 * In production on Cloudflare Pages, functions/api/* handles these routes via R2.
 */
function localAdminApiPlugin(): Plugin {
  return {
    name: 'sandtray-local-admin-api',
    configureServer(server) {
      const localPassword = process.env.ADMIN_PASSWORD || 'admin';
      const modelsDir = path.resolve('public/assets/models');
      const thumbsDir = path.resolve('public/assets/thumbnails');
      const catalogPath = path.resolve('public/assets/catalog.json');
      const overridesPath = path.resolve('public/assets/catalog-overrides.json');

      const readLocalOverrides = () => {
        if (!fs.existsSync(overridesPath)) {
          return { customCategories: [] as string[], categoryRenames: {} as Record<string, string>, itemOverrides: {} as Record<string, Record<string, unknown>> };
        }
        try {
          const parsed = JSON.parse(fs.readFileSync(overridesPath, 'utf-8'));
          return {
            customCategories: Array.isArray(parsed.customCategories) ? parsed.customCategories : [],
            categoryRenames: parsed.categoryRenames && typeof parsed.categoryRenames === 'object' ? parsed.categoryRenames : {},
            itemOverrides: parsed.itemOverrides && typeof parsed.itemOverrides === 'object' ? parsed.itemOverrides : {},
          };
        } catch {
          return { customCategories: [] as string[], categoryRenames: {} as Record<string, string>, itemOverrides: {} as Record<string, Record<string, unknown>> };
        }
      };

      const writeLocalOverrides = (data: unknown) => {
        fs.writeFileSync(overridesPath, JSON.stringify(data, null, 2) + '\n', 'utf-8');
      };

      const checkAuth = (req: IncomingMessage) => {
        const auth = req.headers.authorization;
        const provided =
          typeof auth === 'string' && auth.toLowerCase().startsWith('bearer ')
            ? auth.slice(7).trim()
            : typeof req.headers['x-admin-password'] === 'string'
              ? req.headers['x-admin-password']
              : '';
        return provided === localPassword;
      };

      const localRooms = new Map<string, LocalLiveRoom>();
      if (server.httpServer) {
        attachLocalLiveWsHub(server.httpServer, localRooms);
      }

      server.middlewares.use(async (req, res, next) => {
        const rawUrl = req.url || '';
        const urlPath = rawUrl.split('?')[0];

        // GET /api/live/info?room=123456
        if (urlPath === '/api/live/info' && req.method === 'GET') {
          const parsedUrl = new URL(rawUrl, 'http://localhost');
          const roomCode = (parsedUrl.searchParams.get('room') ?? '').trim();
          const room = localRooms.get(roomCode);
          if (!room) {
            sendJson(res, 200, { exists: false, hostOnline: false, viewerCount: 0 });
            return;
          }
          let hostOnline = false;
          let viewerCount = 0;
          for (const c of room.clients) {
            if (c.role === 'host') hostOnline = true;
            else viewerCount++;
          }
          sendJson(res, 200, { exists: true, hostOnline, viewerCount });
          return;
        }

        // GET /api/catalog (local dev returns overrides from public/assets/catalog-overrides.json)
        if (urlPath === '/api/catalog' && req.method === 'GET') {
          sendJson(res, 200, {
            items: [],
            overrides: readLocalOverrides(),
            storageConfigured: true,
            mode: 'local-dev',
          });
          return;
        }

        // POST /api/admin/overrides
        if (urlPath === '/api/admin/overrides' && req.method === 'POST') {
          if (!checkAuth(req)) {
            sendJson(res, 401, { error: 'Unauthorized' });
            return;
          }
          try {
            const raw = (await readBodyBuffer(req)).toString('utf-8');
            const body = JSON.parse(raw) as Record<string, unknown>;
            const overrides = readLocalOverrides();

            if (body.action === 'updateItem') {
              const id = String(body.id ?? '').trim();
              if (!id) {
                sendJson(res, 400, { error: 'Missing item id' });
                return;
              }
              const next: Record<string, unknown> = { ...(overrides.itemOverrides[id] ?? {}) };
              if (typeof body.name === 'string' && body.name.trim()) next.name = body.name.trim();
              if (typeof body.category === 'string' && body.category.trim()) next.category = body.category.trim();
              if (body.subcategory === null) next.subcategory = null;
              else if (typeof body.subcategory === 'string' && body.subcategory.trim()) next.subcategory = body.subcategory.trim();
              overrides.itemOverrides[id] = next;
              writeLocalOverrides(overrides);
              sendJson(res, 200, { ok: true, overrides });
              return;
            }

            if (body.action === 'createCategory') {
              const name = String(body.name ?? '').trim();
              if (!name) {
                sendJson(res, 400, { error: 'Category name is required' });
                return;
              }
              if (!overrides.customCategories.includes(name)) {
                overrides.customCategories.push(name);
              }
              writeLocalOverrides(overrides);
              sendJson(res, 200, { ok: true, overrides });
              return;
            }

            if (body.action === 'renameCategory') {
              const key = String(body.key ?? '').trim();
              const newName = String(body.newName ?? '').trim();
              if (!key || !newName) {
                sendJson(res, 400, { error: 'Category key and newName are required' });
                return;
              }
              overrides.categoryRenames[key] = newName;
              writeLocalOverrides(overrides);
              sendJson(res, 200, { ok: true, overrides });
              return;
            }

            if (body.action === 'deleteCategory') {
              const key = String(body.key ?? '').trim();
              if (!key) {
                sendJson(res, 400, { error: 'Category key is required' });
                return;
              }
              overrides.customCategories = overrides.customCategories.filter((c: string) => c !== key);
              delete overrides.categoryRenames[key];
              writeLocalOverrides(overrides);
              sendJson(res, 200, { ok: true, overrides });
              return;
            }

            sendJson(res, 400, { error: 'Unknown action' });
          } catch {
            sendJson(res, 400, { error: 'Invalid request body' });
          }
          return;
        }

        // POST /api/admin/auth
        if (urlPath === '/api/admin/auth' && req.method === 'POST') {
          try {
            const raw = (await readBodyBuffer(req)).toString('utf-8');
            const parsed = JSON.parse(raw) as { password?: string };
            if (parsed.password === localPassword) {
              sendJson(res, 200, { ok: true, storageConfigured: true, mode: 'local-dev' });
            } else {
              sendJson(res, 401, { ok: false, error: 'Invalid admin password' });
            }
          } catch {
            sendJson(res, 400, { ok: false, error: 'Invalid request body' });
          }
          return;
        }

        // POST /api/admin/upload
        if (urlPath === '/api/admin/upload' && req.method === 'POST') {
          if (!checkAuth(req)) {
            sendJson(res, 401, { error: 'Unauthorized' });
            return;
          }
          try {
            const buf = await readBodyBuffer(req);
            const contentType = req.headers['content-type'] || '';
            const webReq = new Request('http://localhost/api/admin/upload', {
              method: 'POST',
              headers: { 'content-type': contentType },
              body: new Uint8Array(buf),
            });
            const form = await webReq.formData();
            const file = form.get('file');
            if (!(file instanceof File) || !file.name.toLowerCase().endsWith('.glb')) {
              sendJson(res, 400, { error: 'Only .glb files are supported' });
              return;
            }

            const glbBuf = Buffer.from(await file.arrayBuffer());
            if (glbBuf.length < 4 || glbBuf.toString('ascii', 0, 4) !== 'glTF') {
              sendJson(res, 400, { error: 'Invalid GLB binary header' });
              return;
            }

            const rawName = String(form.get('name') ?? '').trim();
            const displayName =
              rawName ||
              file.name
                .replace(/\.glb$/i, '')
                .replace(/[._-]+/g, ' ')
                .trim();

            const category = String(form.get('category') ?? '').trim();
            if (!category) {
              sendJson(res, 400, { error: 'Category is required' });
              return;
            }

            const rawSubcategory = String(form.get('subcategory') ?? '').trim();
            const subcategory = rawSubcategory || undefined;
            const rawSizeFactor = parseFloat(String(form.get('sizeFactor') ?? '1'));
            const sizeFactor =
              Number.isFinite(rawSizeFactor) && rawSizeFactor >= 0.2 && rawSizeFactor <= 2.5
                ? Math.round(rawSizeFactor * 100) / 100
                : 1.0;
            const isThesisKey = String(form.get('isThesisKey') ?? '') === 'true';

            const catalog = fs.existsSync(catalogPath)
              ? (JSON.parse(fs.readFileSync(catalogPath, 'utf-8')) as Record<string, unknown>[])
              : [];
            const usedIds = new Set(catalog.map((c) => String(c.id)));
            const rawSlug = toSlug(displayName || file.name);
            const baseSlug = rawSlug.startsWith('custom_') ? rawSlug : `custom_${rawSlug}`;
            let id = baseSlug;
            let counter = 2;
            while (usedIds.has(id)) {
              id = `${baseSlug}_${counter++}`;
            }

            fs.mkdirSync(modelsDir, { recursive: true });
            const modelFileName = `${id}.glb`;
            fs.writeFileSync(path.join(modelsDir, modelFileName), glbBuf);

            let thumbnailUrl: string | null = null;
            const thumb = form.get('thumbnail');
            if (thumb instanceof File && thumb.size > 0) {
              fs.mkdirSync(thumbsDir, { recursive: true });
              const ext = thumb.type === 'image/webp' ? 'webp' : 'png';
              const thumbFileName = `${id}.${ext}`;
              fs.writeFileSync(
                path.join(thumbsDir, thumbFileName),
                Buffer.from(await thumb.arrayBuffer())
              );
              thumbnailUrl = `/assets/thumbnails/${encodeURIComponent(thumbFileName)}`;
            }

            const newItem = {
              id,
              name: displayName,
              category,
              ...(subcategory ? { subcategory } : {}),
              modelUrl: `/assets/models/${encodeURIComponent(modelFileName)}`,
              thumbnailUrl,
              defaultScale: 1.0,
              ...(sizeFactor !== 1.0 ? { sizeFactor } : {}),
              color: CATEGORY_COLORS[category] ?? '#7c7872',
              ...(isThesisKey ? { isThesisKey: true } : {}),
              isCustom: true,
            };

            catalog.push(newItem);
            fs.writeFileSync(catalogPath, JSON.stringify(catalog, null, 2) + '\n', 'utf-8');
            sendJson(res, 201, { item: newItem });
          } catch (err) {
            sendJson(res, 500, {
              error: err instanceof Error ? err.message : 'Upload failed',
            });
          }
          return;
        }

        // DELETE /api/admin/items/:id
        const deleteMatch = urlPath.match(/^\/api\/admin\/items\/([a-zA-Z0-9_-]+)$/);
        if (deleteMatch && req.method === 'DELETE') {
          if (!checkAuth(req)) {
            sendJson(res, 401, { error: 'Unauthorized' });
            return;
          }
          const id = deleteMatch[1];
          const catalog = fs.existsSync(catalogPath)
            ? (JSON.parse(fs.readFileSync(catalogPath, 'utf-8')) as Record<string, unknown>[])
            : [];
          const idx = catalog.findIndex((c) => c.id === id);
          if (idx < 0) {
            sendJson(res, 404, { error: 'Item not found' });
            return;
          }
          const [removed] = catalog.splice(idx, 1);
          fs.writeFileSync(catalogPath, JSON.stringify(catalog, null, 2) + '\n', 'utf-8');
          for (const p of [
            path.join(modelsDir, `${id}.glb`),
            path.join(thumbsDir, `${id}.png`),
            path.join(thumbsDir, `${id}.webp`),
          ]) {
            if (fs.existsSync(p)) fs.unlinkSync(p);
          }
          sendJson(res, 200, { ok: true, removed });
          return;
        }

        next();
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), localAdminApiPlugin()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return;
          if (id.includes('/three/')) return 'vendor-three';
          if (id.includes('/@react-three/') || id.includes('/three-stdlib/')) {
            return 'vendor-r3f';
          }
          if (id.includes('/lucide-react/')) return 'vendor-icons';
          if (id.includes('/react/') || id.includes('/react-dom/') || id.includes('/scheduler/')) {
            return 'vendor-react';
          }
        },
      },
    },
  },
});
