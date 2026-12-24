import type { Env } from '../_shared';

export const onRequestGet: PagesFunction<Env> = async ({ env, params }) => {
  if (!env.SANDTRAY_ASSETS) {
    return new Response('Storage not configured', { status: 404 });
  }

  const pathParam = params.path;
  const key = Array.isArray(pathParam) ? pathParam.join('/') : String(pathParam ?? '');

  // Restrict serving to models/ and thumbnails/ prefixes only
  if (!key || (!key.startsWith('models/') && !key.startsWith('thumbnails/')) || key.includes('..')) {
    return new Response('Not found', { status: 404 });
  }

  const object = await env.SANDTRAY_ASSETS.get(key);
  if (!object) {
    return new Response('Not found', { status: 404 });
  }

  const headers = new Headers();
  object.writeHttpMetadata(headers);
  if (!headers.has('Content-Type')) {
    if (key.endsWith('.glb')) headers.set('Content-Type', 'model/gltf-binary');
    else if (key.endsWith('.webp')) headers.set('Content-Type', 'image/webp');
    else if (key.endsWith('.png')) headers.set('Content-Type', 'image/png');
  }
  headers.set('Cache-Control', 'public, max-age=31536000, immutable');
  headers.set('ETag', object.httpEtag);

  return new Response(object.body, { headers });
};
