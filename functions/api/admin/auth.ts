import { jsonResponse, verifyPassword, type Env } from '../_shared';

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  if (!env.ADMIN_PASSWORD) {
    return jsonResponse(
      { ok: false, error: 'ADMIN_PASSWORD is not configured on Cloudflare Pages' },
      503
    );
  }

  let password = '';
  try {
    const body = (await request.json()) as { password?: string };
    password = typeof body.password === 'string' ? body.password : '';
  } catch {
    return jsonResponse({ ok: false, error: 'Invalid request body' }, 400);
  }

  if (!verifyPassword(password, env.ADMIN_PASSWORD)) {
    return jsonResponse({ ok: false, error: 'Invalid admin password' }, 401);
  }

  return jsonResponse({
    ok: true,
    storageConfigured: Boolean(env.SANDTRAY_ASSETS),
  });
};
