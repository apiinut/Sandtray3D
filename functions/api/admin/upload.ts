import {
  CATEGORY_COLORS,
  extractAdminPassword,
  jsonResponse,
  readCustomCatalog,
  toSlug,
  verifyPassword,
  writeCustomCatalog,
  type Env,
  type StoredCatalogItem,
} from '../_shared';

const MAX_GLB_BYTES = 25 * 1024 * 1024; // 25 MB
const MAX_THUMB_BYTES = 2 * 1024 * 1024; // 2 MB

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
      { error: 'R2 bucket binding SANDTRAY_ASSETS is not configured on Cloudflare Pages' },
      503
    );
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return jsonResponse({ error: 'Expected multipart/form-data' }, 400);
  }

  const file = form.get('file');
  if (!(file instanceof File)) {
    return jsonResponse({ error: 'Missing .glb file' }, 400);
  }

  if (!file.name.toLowerCase().endsWith('.glb')) {
    return jsonResponse({ error: 'Only .glb files are supported' }, 400);
  }

  if (file.size === 0 || file.size > MAX_GLB_BYTES) {
    return jsonResponse({ error: 'GLB file must be between 1 byte and 25 MB' }, 400);
  }

  const glbBuffer = await file.arrayBuffer();
  // Verify binary glTF magic header: "glTF" (0x67, 0x6C, 0x54, 0x46)
  const header = new Uint8Array(glbBuffer, 0, Math.min(4, glbBuffer.byteLength));
  if (
    header.length < 4 ||
    header[0] !== 0x67 ||
    header[1] !== 0x6c ||
    header[2] !== 0x54 ||
    header[3] !== 0x46
  ) {
    return jsonResponse({ error: 'Invalid GLB binary header' }, 400);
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
    return jsonResponse({ error: 'Category is required' }, 400);
  }

  const rawSubcategory = String(form.get('subcategory') ?? '').trim();
  const subcategory = rawSubcategory || undefined;

  const rawSizeFactor = parseFloat(String(form.get('sizeFactor') ?? '1'));
  const sizeFactor =
    Number.isFinite(rawSizeFactor) && rawSizeFactor >= 0.2 && rawSizeFactor <= 2.5
      ? Math.round(rawSizeFactor * 100) / 100
      : 1.0;

  const isThesisKey = String(form.get('isThesisKey') ?? '') === 'true';

  const existing = await readCustomCatalog(env.SANDTRAY_ASSETS);
  const usedIds = new Set(existing.map((i) => i.id));
  const rawSlug = toSlug(displayName || file.name);
  const baseSlug = rawSlug.startsWith('custom_') ? rawSlug : `custom_${rawSlug}`;
  let id = baseSlug;
  let counter = 2;
  while (usedIds.has(id)) {
    id = `${baseSlug}_${counter++}`;
  }

  // Upload GLB to R2
  const modelKey = `models/${id}.glb`;
  await env.SANDTRAY_ASSETS.put(modelKey, glbBuffer, {
    httpMetadata: {
      contentType: 'model/gltf-binary',
      cacheControl: 'public, max-age=31536000, immutable',
    },
  });

  // Upload optional thumbnail to R2
  let thumbnailUrl: string | null = null;
  const thumb = form.get('thumbnail');
  if (thumb instanceof File && thumb.size > 0 && thumb.size <= MAX_THUMB_BYTES) {
    const ext = thumb.type === 'image/webp' ? 'webp' : 'png';
    const safeContentType = ext === 'webp' ? 'image/webp' : 'image/png';
    const thumbKey = `thumbnails/${id}.${ext}`;
    await env.SANDTRAY_ASSETS.put(thumbKey, await thumb.arrayBuffer(), {
      httpMetadata: {
        contentType: safeContentType,
        cacheControl: 'public, max-age=31536000, immutable',
      },
    });
    thumbnailUrl = `/api/assets/${thumbKey}`;
  }

  const newItem: StoredCatalogItem = {
    id,
    name: displayName,
    category,
    ...(subcategory ? { subcategory } : {}),
    modelUrl: `/api/assets/${modelKey}`,
    thumbnailUrl,
    defaultScale: 1.0,
    ...(sizeFactor !== 1.0 ? { sizeFactor } : {}),
    color: CATEGORY_COLORS[category] ?? '#7c7872',
    ...(isThesisKey ? { isThesisKey: true } : {}),
    isCustom: true,
  };

  existing.push(newItem);
  await writeCustomCatalog(env.SANDTRAY_ASSETS, existing);

  return jsonResponse({ item: newItem }, 201);
};
