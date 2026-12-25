import { jsonResponse, type Env } from '../_shared';

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  if (!env.SANDTRAY_ROOMS) {
    return jsonResponse(
      { error: 'Durable Object binding SANDTRAY_ROOMS is not configured on Cloudflare Pages' },
      503
    );
  }

  const url = new URL(request.url);
  const roomCode = (url.searchParams.get('room') ?? '').trim();
  if (!/^\d{6}$/.test(roomCode)) {
    return jsonResponse({ error: 'Room code must be 6 digits' }, 400);
  }

  const id = env.SANDTRAY_ROOMS.idFromName(`room-${roomCode}`);
  const stub = env.SANDTRAY_ROOMS.get(id);
  return stub.fetch(request);
};
