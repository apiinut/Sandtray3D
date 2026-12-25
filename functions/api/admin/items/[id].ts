import {
  extractAdminPassword,
  jsonResponse,
  readCatalogOverrides,
  readCustomCatalog,
  verifyPassword,
  writeCatalogOverrides,
  writeCustomCatalog,
  type Env,
} from '../../_shared';

export const onRequestDelete: PagesFunction<Env> = async ({ request, env, params }) => {
  if (!env.ADMIN_PASSWORD) {
    return jsonResponse({ error: 'ADMIN_PASSWORD is not configured' }, 503);
  }

  const provided = extractAdminPassword(request);
  if (!verifyPassword(provided, env.ADMIN_PASSWORD)) {
    return jsonResponse({ error: 'Unauthorized' }, 401);
  }

  if (!env.SANDTRAY_ASSETS) {
    return jsonResponse({ error: 'R2 bucket binding SANDTRAY_ASSETS is not configured' }, 503);
  }

  const id = String(params.id ?? '').trim();
  if (!id || !/^[a-z0-9_-]+$/i.test(id)) {
    return jsonResponse({ error: 'Invalid item id' }, 400);
  }

  const existing = await readCustomCatalog(env.SANDTRAY_ASSETS);
  const idx = existing.findIndex((item) => item.id === id);
  if (idx < 0) {
    return jsonResponse({ error: 'Item not found' }, 404);
  }

  const [removed] = existing.splice(idx, 1);
  await writeCustomCatalog(env.SANDTRAY_ASSETS, existing);

  // Best-effort cleanup of R2 blobs and any stale item override
  const cleanupOverride = async () => {
    const overrides = await readCatalogOverrides(env.SANDTRAY_ASSETS!);
    if (id in overrides.itemOverrides) {
      delete overrides.itemOverrides[id];
      await writeCatalogOverrides(env.SANDTRAY_ASSETS!, overrides);
    }
  };

  await Promise.allSettled([
    env.SANDTRAY_ASSETS.delete(`models/${id}.glb`),
    env.SANDTRAY_ASSETS.delete(`thumbnails/${id}.png`),
    env.SANDTRAY_ASSETS.delete(`thumbnails/${id}.webp`),
    cleanupOverride(),
  ]);

  return jsonResponse({ ok: true, removed });
};
