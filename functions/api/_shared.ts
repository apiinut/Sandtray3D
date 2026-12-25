export interface Env {
  SANDTRAY_ASSETS?: R2Bucket;
  SANDTRAY_ROOMS?: DurableObjectNamespace;
  ADMIN_PASSWORD?: string;
}

export interface StoredCatalogItem {
  id: string;
  name: string;
  category: string;
  subcategory?: string;
  modelUrl: string;
  thumbnailUrl?: string | null;
  defaultScale: number;
  sizeFactor?: number;
  color: string;
  isThesisKey?: boolean;
  isCustom?: boolean;
}

export const CUSTOM_CATALOG_KEY = 'custom-catalog.json';
export const CATALOG_OVERRIDES_KEY = 'catalog-overrides.json';

export interface CatalogItemOverride {
  name?: string;
  category?: string;
  subcategory?: string | null;
}

export interface CatalogOverrides {
  customCategories: string[];
  categoryRenames: Record<string, string>;
  itemOverrides: Record<string, CatalogItemOverride>;
}

export const EMPTY_OVERRIDES: CatalogOverrides = {
  customCategories: [],
  categoryRenames: {},
  itemOverrides: {},
};

export const CATEGORY_COLORS: Record<string, string> = {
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

export function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

/** Constant-time string comparison for admin password verification. */
export function verifyPassword(provided: string | null | undefined, expected: string | undefined): boolean {
  if (!provided || !expected) return false;
  const a = new TextEncoder().encode(provided);
  const b = new TextEncoder().encode(expected);
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

export function extractAdminPassword(request: Request): string | null {
  const auth = request.headers.get('Authorization');
  if (auth && auth.toLowerCase().startsWith('bearer ')) {
    return auth.slice(7).trim();
  }
  return request.headers.get('X-Admin-Password');
}

export function toSlug(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/\.glb$/i, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return base || `model_${Date.now()}`;
}

export async function readCustomCatalog(bucket: R2Bucket): Promise<StoredCatalogItem[]> {
  const obj = await bucket.get(CUSTOM_CATALOG_KEY);
  if (!obj) return [];
  try {
    const parsed = await obj.json();
    return Array.isArray(parsed) ? (parsed as StoredCatalogItem[]) : [];
  } catch {
    return [];
  }
}

export async function writeCustomCatalog(
  bucket: R2Bucket,
  items: StoredCatalogItem[]
): Promise<void> {
  await bucket.put(CUSTOM_CATALOG_KEY, JSON.stringify(items, null, 2), {
    httpMetadata: {
      contentType: 'application/json; charset=utf-8',
      cacheControl: 'no-store',
    },
  });
}

export async function readCatalogOverrides(bucket: R2Bucket): Promise<CatalogOverrides> {
  const obj = await bucket.get(CATALOG_OVERRIDES_KEY);
  if (!obj) return { customCategories: [], categoryRenames: {}, itemOverrides: {} };
  try {
    const parsed = (await obj.json()) as Partial<CatalogOverrides>;
    return {
      customCategories: Array.isArray(parsed.customCategories)
        ? parsed.customCategories.filter((c): c is string => typeof c === 'string' && c.trim().length > 0)
        : [],
      categoryRenames:
        parsed.categoryRenames && typeof parsed.categoryRenames === 'object'
          ? parsed.categoryRenames
          : {},
      itemOverrides:
        parsed.itemOverrides && typeof parsed.itemOverrides === 'object'
          ? parsed.itemOverrides
          : {},
    };
  } catch {
    return { customCategories: [], categoryRenames: {}, itemOverrides: {} };
  }
}

export async function writeCatalogOverrides(
  bucket: R2Bucket,
  overrides: CatalogOverrides
): Promise<void> {
  await bucket.put(CATALOG_OVERRIDES_KEY, JSON.stringify(overrides, null, 2), {
    httpMetadata: {
      contentType: 'application/json; charset=utf-8',
      cacheControl: 'no-store',
    },
  });
}
