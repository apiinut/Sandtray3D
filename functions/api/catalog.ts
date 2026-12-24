import { jsonResponse, readCustomCatalog, type Env } from './_shared';

export const onRequestGet: PagesFunction<Env> = async ({ env }) => {
  if (!env.SANDTRAY_ASSETS) {
    return jsonResponse({ items: [], storageConfigured: false });
  }
  try {
    const items = await readCustomCatalog(env.SANDTRAY_ASSETS);
    return jsonResponse({ items, storageConfigured: true });
  } catch {
    return jsonResponse({ items: [], storageConfigured: true });
  }
};
