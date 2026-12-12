// =============================================================================
// توليد ملف robots.txt ديناميكياً — موقع «حجرية برس» (Cloudflare Pages Edge)
// يوجّه عناكب محركات البحث إلى خريطة الموقع الشاملة وخريطة أخبار جوجل
// =============================================================================

import {
  CACHE_TTLS,
  buildAbsoluteUrl,
  resolveRuntimeConfig,
} from './_lib/config.js';
import { getPublicSiteSettings } from './_lib/data.js';

export async function onRequest(context) {
  const method = context.request.method.toUpperCase();
  if (method !== 'GET' && method !== 'HEAD') {
    return new Response('Method Not Allowed', { status: 405 });
  }

  const waitUntil =
    typeof context.waitUntil === 'function' ? (p) => context.waitUntil(p) : null;
  const runtime = resolveRuntimeConfig(context.env, context.request.url);
  const settings = await getPublicSiteSettings(runtime, waitUntil);
  const origin = settings.publicSite?.publicOrigin || runtime.siteOrigin;

  const lines = [
    'User-agent: *',
    'Allow: /',
    'Disallow: /api/',
    'Disallow: /search',
    '',
    `Sitemap: ${buildAbsoluteUrl(origin, '/sitemap.xml')}`,
    `Sitemap: ${buildAbsoluteUrl(origin, '/news-sitemap.xml')}`,
    '',
  ];

  const body = lines.join('\n');
  const ttl = CACHE_TTLS.SITEMAP;

  return new Response(method === 'HEAD' ? null : body, {
    status: 200,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': `public, max-age=${ttl}, s-maxage=${ttl}, stale-while-revalidate=300`,
    },
  });
}

// === END OF functions/robots.txt.js ===
