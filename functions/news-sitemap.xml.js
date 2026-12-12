// =============================================================================
// خريطة أخبار جوجل (news-sitemap.xml) — موقع «حجرية برس»
// متوافقة مع معيار Google News (أخبار آخر 48 ساعة فقط + اسم المؤسسة واللغة العربية)
// =============================================================================

import {
  CACHE_TTLS,
  SITE_DEFAULTS,
  buildAbsoluteUrl,
  resolveRuntimeConfig,
} from './_lib/config.js';
import { getPublicSiteSettings, getPublishedPosts } from './_lib/data.js';

const FORTY_EIGHT_HOURS_MS = 48 * 60 * 60 * 1000;

function escapeXml(raw = '') {
  return String(raw || '')
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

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
  const pubName = settings.branding?.brandName || SITE_DEFAULTS.brandName;
  const lang = SITE_DEFAULTS.language || 'ar';

  const posts = await getPublishedPosts(runtime, {
    limit: 200,
    sections: settings.visibleSections,
    waitUntil,
    ttlSeconds: CACHE_TTLS.HOME_LIST,
  });

  const cutoffMs = Date.now() - FORTY_EIGHT_HOURS_MS;
  const recentNews = posts.filter((p) => p.publishedAtMs >= cutoffMs).slice(0, 1000);

  const nodes = recentNews.map((post) => {
    const loc = buildAbsoluteUrl(origin, post.path);
    const lines = [
      '  <url>',
      `    <loc>${escapeXml(loc)}</loc>`,
      '    <news:news>',
      '      <news:publication>',
      `        <news:name>${escapeXml(pubName)}</news:name>`,
      `        <news:language>${escapeXml(lang)}</news:language>`,
      '      </news:publication>',
      `      <news:publication_date>${escapeXml(post.publishedAtIso)}</news:publication_date>`,
      `      <news:title>${escapeXml(post.title)}</news:title>`,
      '    </news:news>',
    ];

    if (post.coverImageUrl && /^https?:\/\//i.test(post.coverImageUrl)) {
      lines.push('    <image:image>');
      lines.push(`      <image:loc>${escapeXml(post.coverImageUrl)}</image:loc>`);
      lines.push(`      <image:title>${escapeXml(post.title.slice(0, 160))}</image:title>`);
      lines.push('    </image:image>');
    }

    lines.push('  </url>');
    return lines.join('\n');
  });

  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:news="http://www.google.com/schemas/sitemap-news/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.0">',
    ...nodes,
    '</urlset>',
    '',
  ].join('\n');

  const ttl = CACHE_TTLS.HOME_LIST;
  return new Response(method === 'HEAD' ? null : xml, {
    status: 200,
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': `public, max-age=${ttl}, s-maxage=${ttl}, stale-while-revalidate=180`,
    },
  });
}

// === END OF functions/news-sitemap.xml.js ===
