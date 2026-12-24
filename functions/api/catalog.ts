import {
  EMPTY_OVERRIDES,
  jsonResponse,
  readCatalogOverrides,
  readCustomCatalog,
  type Env,
} from './_shared';

export const onRequestGet: PagesFunction<Env> = async ({ env }) => {
  if (!env.SANDTRAY_ASSETS) {
    return jsonResponse({ items: [], overrides: EMPTY_OVERRIDES, storageConfigured: false });
  }
  try {
    const [items, overrides] = await Promise.all([
      readCustomCatalog(env.SANDTRAY_ASSETS),
      readCatalogOverrides(env.SANDTRAY_ASSETS),
    ]);
    return jsonResponse({ items, overrides, storageConfigured: true });
  } catch {
    return jsonResponse({ items: [], overrides: EMPTY_OVERRIDES, storageConfigured: true });
  }
};
