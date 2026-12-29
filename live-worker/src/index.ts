import { DurableObject } from 'cloudflare:workers';

interface SocketAttachment {
  role: 'host' | 'viewer';
  clientId: string;
  joinedAt: number;
}

interface RoomMetaRow {
  host_hash: string;
  snapshot: string | null;
  updated_at: number;
}

const ROOM_TTL_MS = 12 * 60 * 60 * 1000; // Auto-clean room storage 12h after last activity
const MAX_MESSAGE_BYTES = 512 * 1024; // 512 KB cap per WS frame

async function sha256Hex(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

function timingSafeHexEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

function corsHeaders(origin: string | null, allowedOrigin?: string): Record<string, string> {
  const allow = allowedOrigin || origin || '*';
  return {
    'Access-Control-Allow-Origin': allow,
    'Access-Control-Allow-Methods': 'GET, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  };
}

/**
 * One Durable Object instance per 6-digit Live Sandtray Room (`idFromName(roomCode)`).
 * Uses the WebSocket Hibernation API (`acceptWebSocket` + `serializeAttachment`) and SQLite
 * storage so idle sessions cost ~0 duration charges while preserving the latest scene snapshot.
 */
export class SandtrayRoom extends DurableObject<Env> {
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    ctx.blockConcurrencyWhile(async () => {
      this.ctx.storage.sql.exec(`
        CREATE TABLE IF NOT EXISTS room_state (
          id INTEGER PRIMARY KEY CHECK (id = 1),
          host_hash TEXT NOT NULL,
          snapshot TEXT,
          updated_at INTEGER NOT NULL
        )
      `);
    });
  }

  private getRoomRow(): RoomMetaRow | null {
    const rows = this.ctx.storage.sql
      .exec<RoomMetaRow>('SELECT host_hash, snapshot, updated_at FROM room_state WHERE id = 1')
      .toArray();
    return rows.length > 0 ? rows[0] : null;
  }

  private countSockets(): { hostOnline: boolean; viewerCount: number } {
    let hostOnline = false;
    let viewerCount = 0;
    for (const sock of this.ctx.getWebSockets()) {
      const att = sock.deserializeAttachment() as SocketAttachment | null;
      if (att?.role === 'host') hostOnline = true;
      else if (att?.role === 'viewer') viewerCount++;
    }
    return { hostOnline, viewerCount };
  }

  private broadcastStatus(): void {
    const { hostOnline, viewerCount } = this.countSockets();
    const payload = JSON.stringify({
      type: 'room_status',
      hostOnline,
      viewerCount,
    });
    for (const sock of this.ctx.getWebSockets()) {
      try {
        sock.send(payload);
      } catch {
        // Closed socket will be cleaned up by webSocketClose/Error
      }
    }
  }

  private broadcastToViewers(message: string, exclude?: WebSocket): void {
    for (const sock of this.ctx.getWebSockets('viewer')) {
      if (sock === exclude) continue;
      try {
        sock.send(message);
      } catch {
        // Ignore broken sockets
      }
    }
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);

    // Lightweight room existence check before opening WebSocket
    if (url.pathname.endsWith('/info')) {
      const row = this.getRoomRow();
      const { hostOnline, viewerCount } = this.countSockets();
      return Response.json(
        {
          exists: row !== null || hostOnline,
          hostOnline,
          viewerCount,
        },
        { headers: corsHeaders(request.headers.get('Origin'), this.env.ALLOWED_ORIGIN) }
      );
    }

    if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') {
      return new Response('Expected Upgrade: websocket', { status: 426 });
    }

    const roleParam = url.searchParams.get('role') === 'host' ? 'host' : 'viewer';
    const token = url.searchParams.get('token') ?? '';
    const row = this.getRoomRow();

    if (roleParam === 'host') {
      if (token.length < 16) {
        return new Response('Missing or invalid host token', { status: 400 });
      }
      const tokenHash = await sha256Hex(token);

      if (row && !timingSafeHexEqual(row.host_hash, tokenHash)) {
        // Room already belongs to another active host token
        const { hostOnline } = this.countSockets();
        if (hostOnline) {
          return new Response('Room code already in use', { status: 409 });
        }
        // Previous host disconnected; claim room with new host token & reset old snapshot
        this.ctx.storage.sql.exec(
          'UPDATE room_state SET host_hash = ?, snapshot = NULL, updated_at = ? WHERE id = 1',
          tokenHash,
          Date.now()
        );
      } else if (!row) {
        this.ctx.storage.sql.exec(
          'INSERT INTO room_state (id, host_hash, snapshot, updated_at) VALUES (1, ?, NULL, ?)',
          tokenHash,
          Date.now()
        );
      }

      // Close any stale host socket from an earlier tab reconnect
      for (const oldHost of this.ctx.getWebSockets('host')) {
        try {
          oldHost.close(1000, 'Replaced by reconnected host');
        } catch {
          // ignore
        }
      }
    } else {
      // Viewer joining: check that the room has been created by a host
      const { hostOnline } = this.countSockets();
      if (!row && !hostOnline) {
        return new Response('Room not found', { status: 404 });
      }
    }

    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);

    const clientId = crypto.randomUUID();
    const attachment: SocketAttachment = {
      role: roleParam,
      clientId,
      joinedAt: Date.now(),
    };

    this.ctx.acceptWebSocket(server, [roleParam]);
    server.serializeAttachment(attachment);

    try {
      server.send(JSON.stringify({ type: 'welcome', peerId: clientId, role: roleParam }));
    } catch {
      // ignore
    }

    // Refresh room TTL cleanup alarm
    await this.ctx.storage.setAlarm(Date.now() + ROOM_TTL_MS);

    // If a viewer joins and we already have a persisted full_state snapshot, deliver it immediately
    if (roleParam === 'viewer') {
      const latestRow = this.getRoomRow();
      if (latestRow?.snapshot) {
        try {
          server.send(latestRow.snapshot);
        } catch {
          // ignore
        }
      } else {
        // Ask active host (if online) to push a fresh full_state immediately
        for (const hostSock of this.ctx.getWebSockets('host')) {
          try {
            hostSock.send(JSON.stringify({ type: 'request_full_state' }));
          } catch {
            // ignore
          }
        }
      }
    }

    this.broadcastStatus();

    return new Response(null, {
      status: 101,
      webSocket: client,
    });
  }

  async webSocketMessage(ws: WebSocket, message: string | ArrayBuffer): Promise<void> {
    const att = ws.deserializeAttachment() as SocketAttachment | null;
    if (!att) return;

    const text =
      typeof message === 'string' ? message : new TextDecoder().decode(message);
    if (text.length > MAX_MESSAGE_BYTES) return;

    let parsed: { type?: string } | null = null;
    try {
      parsed = JSON.parse(text) as { type?: string };
    } catch {
      return;
    }
    if (!parsed || typeof parsed.type !== 'string') return;

    if (parsed.type === 'ping') {
      try {
        ws.send(JSON.stringify({ type: 'pong' }));
      } catch {
        // ignore
      }
      return;
    }

    // Two-way voice signaling & audio relay (allowed for both host and viewers)
    if (parsed.type === 'voice_audio') {
      const audio = parsed as { sr?: unknown; pcm?: unknown };
      if (
        typeof audio.sr !== 'number' ||
        typeof audio.pcm !== 'string' ||
        audio.pcm.length === 0 ||
        audio.pcm.length > 24_000
      ) {
        return;
      }
      const msg = JSON.stringify({
        type: 'voice_audio',
        from: att.clientId,
        sr: audio.sr,
        pcm: audio.pcm,
      });
      for (const sock of this.ctx.getWebSockets()) {
        if (sock === ws) continue;
        try {
          sock.send(msg);
        } catch {
          // ignore
        }
      }
      return;
    }

    if (parsed.type === 'voice_join' || parsed.type === 'voice_leave') {
      const msg = JSON.stringify({
        type: parsed.type,
        from: att.clientId,
        role: att.role,
      });
      for (const sock of this.ctx.getWebSockets()) {
        if (sock === ws) continue;
        try {
          sock.send(msg);
        } catch {
          // ignore
        }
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
        from: att.clientId,
        payload: sig.payload,
      });
      for (const sock of this.ctx.getWebSockets()) {
        const targetAtt = sock.deserializeAttachment() as SocketAttachment | null;
        if (targetAtt?.clientId === sig.to) {
          try {
            sock.send(forward);
          } catch {
            // ignore
          }
          break;
        }
      }
      return;
    }

    // Viewers are strictly read-only; only allow viewer 'request_full_state'
    if (att.role === 'viewer') {
      if (parsed.type === 'request_full_state') {
        const row = this.getRoomRow();
        if (row?.snapshot) {
          try {
            ws.send(row.snapshot);
          } catch {
            // ignore
          }
        } else {
          for (const hostSock of this.ctx.getWebSockets('host')) {
            try {
              hostSock.send(JSON.stringify({ type: 'request_full_state' }));
            } catch {
              // ignore
            }
          }
        }
      }
      return;
    }

    // Host messages: persist latest full_state in SQLite so late joiners & hibernated wakes get instant state
    if (parsed.type === 'full_state') {
      this.ctx.storage.sql.exec(
        'UPDATE room_state SET snapshot = ?, updated_at = ? WHERE id = 1',
        text,
        Date.now()
      );
      this.broadcastToViewers(text);
      return;
    }

    if (parsed.type === 'close_room') {
      for (const viewerSock of this.ctx.getWebSockets('viewer')) {
        try {
          viewerSock.send(JSON.stringify({ type: 'room_closed' }));
          viewerSock.close(1000, 'Host ended session');
        } catch {
          // ignore
        }
      }
      this.ctx.storage.sql.exec('DELETE FROM room_state');
      try {
        ws.close(1000, 'Room closed');
      } catch {
        // ignore
      }
      return;
    }

    // Forward real-time delta frames (terrain_patch, objects, water, style, camera, cursor) directly to all viewers
    if (
      parsed.type === 'terrain_patch' ||
      parsed.type === 'objects' ||
      parsed.type === 'water' ||
      parsed.type === 'style' ||
      parsed.type === 'camera' ||
      parsed.type === 'cursor'
    ) {
      this.broadcastToViewers(text);
    }
  }

  async webSocketClose(ws: WebSocket, code: number, reason: string): Promise<void> {
    const att = ws.deserializeAttachment() as SocketAttachment | null;
    try {
      ws.close(code, reason);
    } catch {
      // already closed
    }
    if (att?.clientId) {
      const leaveMsg = JSON.stringify({ type: 'voice_leave', from: att.clientId });
      for (const sock of this.ctx.getWebSockets()) {
        if (sock === ws) continue;
        try {
          sock.send(leaveMsg);
        } catch {
          // ignore
        }
      }
    }
    this.broadcastStatus();
  }

  async webSocketError(ws: WebSocket): Promise<void> {
    const att = ws.deserializeAttachment() as SocketAttachment | null;
    try {
      ws.close(1011, 'WebSocket error');
    } catch {
      // ignore
    }
    if (att?.clientId) {
      const leaveMsg = JSON.stringify({ type: 'voice_leave', from: att.clientId });
      for (const sock of this.ctx.getWebSockets()) {
        if (sock === ws) continue;
        try {
          sock.send(leaveMsg);
        } catch {
          // ignore
        }
      }
    }
    this.broadcastStatus();
  }

  async alarm(): Promise<void> {
    const { hostOnline, viewerCount } = this.countSockets();
    if (hostOnline || viewerCount > 0) {
      // Room still active; reschedule cleanup check
      await this.ctx.storage.setAlarm(Date.now() + ROOM_TTL_MS);
      return;
    }
    await this.ctx.storage.deleteAll();
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const origin = request.headers.get('Origin');

    if (request.method === 'OPTIONS') {
      return new Response(null, {
        status: 204,
        headers: corsHeaders(origin, env.ALLOWED_ORIGIN),
      });
    }

    if (url.pathname === '/health') {
      return Response.json(
        { ok: true, service: 'sandtray3d-live' },
        { headers: corsHeaders(origin, env.ALLOWED_ORIGIN) }
      );
    }

    // Accept /ws, /api/live/ws, /info, /api/live/info
    if (
      url.pathname === '/ws' ||
      url.pathname === '/api/live/ws' ||
      url.pathname === '/info' ||
      url.pathname === '/api/live/info'
    ) {
      const roomCode = (url.searchParams.get('room') ?? '').trim();
      if (!/^\d{6}$/.test(roomCode)) {
        return Response.json(
          { error: 'Room code must be 6 digits' },
          { status: 400, headers: corsHeaders(origin, env.ALLOWED_ORIGIN) }
        );
      }

      console.log(
        JSON.stringify({
          message: 'live_room_request',
          path: url.pathname,
          room: roomCode,
          role: url.searchParams.get('role') ?? 'viewer',
        })
      );

      // Deterministic 1-room-per-DO routing
      const id = env.SANDTRAY_ROOMS.idFromName(`room-${roomCode}`);
      const stub = env.SANDTRAY_ROOMS.get(id);
      return stub.fetch(request);
    }

    return new Response('Not found', {
      status: 404,
      headers: corsHeaders(origin, env.ALLOWED_ORIGIN),
    });
  },
} satisfies ExportedHandler<Env>;
