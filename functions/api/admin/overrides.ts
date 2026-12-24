import {
  extractAdminPassword,
  jsonResponse,
  readCatalogOverrides,
  verifyPassword,
  writeCatalogOverrides,
  type Env,
} from '../_shared';

type OverrideRequest =
  | {
      action: 'updateItem';
      id: string;
      name?: string;
      category?: string;
      subcategory?: string | null;
    }
  | {
      action: 'createCategory';
      name: string;
    }
  | {
      action: 'renameCategory';
      key: string;
      newName: string;
    }
  | {
      action: 'deleteCategory';
      key: string;
    };

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  if (!env.ADMIN_PASSWORD) {
    return jsonResponse({ error: 'ADMIN_PASSWORD is not configured' }, 503);
  }

  const provided = extractAdminPassword(request);
  if (!verifyPassword(provided, env.ADMIN_PASSWORD)) {
    return jsonResponse({ error: 'Unauthorized' }, 401);
  }

  if (!env.SANDTRAY_ASSETS) {
    return jsonResponse(
      { error: 'R2 bucket binding SANDTRAY_ASSETS is not configured' },
      503
    );
  }

  let body: OverrideRequest;
  try {
    body = (await request.json()) as OverrideRequest;
  } catch {
    return jsonResponse({ error: 'Invalid JSON body' }, 400);
  }

  const overrides = await readCatalogOverrides(env.SANDTRAY_ASSETS);

  switch (body.action) {
    case 'updateItem': {
      const id = String(body.id ?? '').trim();
      if (!id) return jsonResponse({ error: 'Missing item id' }, 400);

      const prev = overrides.itemOverrides[id] ?? {};
      const next = { ...prev };

      if (typeof body.name === 'string' && body.name.trim()) {
        next.name = body.name.trim();
      }
      if (typeof body.category === 'string' && body.category.trim()) {
        next.category = body.category.trim();
      }
      if (body.subcategory === null) {
        next.subcategory = null;
      } else if (typeof body.subcategory === 'string' && body.subcategory.trim()) {
        next.subcategory = body.subcategory.trim();
      }

      overrides.itemOverrides[id] = next;
      await writeCatalogOverrides(env.SANDTRAY_ASSETS, overrides);
      return jsonResponse({ ok: true, overrides });
    }

    case 'createCategory': {
      const name = String(body.name ?? '').trim();
      if (!name) return jsonResponse({ error: 'Category name is required' }, 400);
      if (!overrides.customCategories.includes(name)) {
        overrides.customCategories.push(name);
      }
      await writeCatalogOverrides(env.SANDTRAY_ASSETS, overrides);
      return jsonResponse({ ok: true, overrides });
    }

    case 'renameCategory': {
      const key = String(body.key ?? '').trim();
      const newName = String(body.newName ?? '').trim();
      if (!key || !newName) {
        return jsonResponse({ error: 'Category key and newName are required' }, 400);
      }
      overrides.categoryRenames[key] = newName;
      await writeCatalogOverrides(env.SANDTRAY_ASSETS, overrides);
      return jsonResponse({ ok: true, overrides });
    }

    case 'deleteCategory': {
      const key = String(body.key ?? '').trim();
      if (!key) return jsonResponse({ error: 'Category key is required' }, 400);
      overrides.customCategories = overrides.customCategories.filter((c) => c !== key);
      delete overrides.categoryRenames[key];
      await writeCatalogOverrides(env.SANDTRAY_ASSETS, overrides);
      return jsonResponse({ ok: true, overrides });
    }

    default:
      return jsonResponse({ error: 'Unknown action' }, 400);
  }
};
