// =============================================================================
// خلاصة RSS 2.0 الإخبارية الكاملة (rss.xml) — موقع «حجرية برس»
// متوافقة مع Google News Publisher Center وتطبيقات الأخبار (مع الصور والمحتوى)
// =============================================================================

import {
  CACHE_TTLS,
  SITE_DEFAULTS,
  buildAbsoluteUrl,
  resolveRuntimeConfig,
} from './_lib/config.js';
import { getPublicSiteSettings, getPublishedPosts } from './_lib/data.js';

function escapeXml(raw = '') {
  return String(raw || '')
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function wrapCdata(raw = '') {
  const safe = String(raw || '')
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '')
    .replace(/\]\]>/g, ']]]]><![CDATA[>');
  return `<![CDATA[${safe}]]>`;
}

function guessImageMime(url = '') {
  const clean = String(url || '').split(/[?#]/)[0].toLowerCase();
  if (clean.endsWith('.webp')) return 'image/webp';
  if (clean.endsWith('.png')) return 'image/png';
  if (clean.endsWith('.gif')) return 'image/gif';
  return 'image/jpeg';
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
  const brandName = settings.branding?.brandName || SITE_DEFAULTS.brandName;
  const selfUrl = buildAbsoluteUrl(origin, '/rss.xml');

  const posts = await getPublishedPosts(runtime, {
    limit: 50,
    sections: settings.visibleSections,
    waitUntil,
    ttlSeconds: CACHE_TTLS.SITEMAP,
  });

  const lastBuildDate = new Date(posts[0]?.publishedAtMs || Date.now()).toUTCString();

  const itemsXml = posts
    .map((post) => {
      const link = buildAbsoluteUrl(origin, post.path);
      const pubDate = new Date(post.publishedAtMs || Date.now()).toUTCString();
      const hasCover = Boolean(post.coverImageUrl && /^https?:\/\//i.test(post.coverImageUrl));
      const mime = hasCover ? guessImageMime(post.coverImageUrl) : '';

      const lines = [
        '    <item>',
        `      <title>${escapeXml(post.title)}</title>`,
        `      <link>${escapeXml(link)}</link>`,
        `      <guid isPermaLink="true">${escapeXml(link)}</guid>`,
        `      <pubDate>${escapeXml(pubDate)}</pubDate>`,
        `      <dc:creator>${escapeXml(post.publicAuthorName || brandName)}</dc:creator>`,
        `      <category>${escapeXml(post.sectionName)}</category>`,
        `      <description>${wrapCdata(post.excerpt || post.lead || post.title)}</description>`,
      ];

      if (post.bodyHtml) {
        lines.push(`      <content:encoded>${wrapCdata(post.bodyHtml)}</content:encoded>`);
      }

      if (hasCover) {
        lines.push(
          `      <enclosure url="${escapeXml(post.coverImageUrl)}" length="0" type="${escapeXml(mime)}" />`
        );
        lines.push(
          `      <media:content url="${escapeXml(post.coverImageUrl)}" medium="image" type="${escapeXml(mime)}" />`
        );
      }

      lines.push('    </item>');
      return lines.join('\n');
    })
    .join('\n');

  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:content="http://purl.org/rss/1.0/modules/content/" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:media="http://search.yahoo.com/mrss/">',
    '  <channel>',
    `    <title>${escapeXml(brandName)}</title>`,
    `    <link>${escapeXml(origin)}</link>`,
    `    <description>${escapeXml(SITE_DEFAULTS.description)}</description>`,
    `    <language>${escapeXml(SITE_DEFAULTS.language)}</language>`,
    `    <lastBuildDate>${escapeXml(lastBuildDate)}</lastBuildDate>`,
    `    <atom:link href="${escapeXml(selfUrl)}" rel="self" type="application/rss+xml" />`,
    itemsXml,
    '  </channel>',
    '</rss>',
    '',
  ].join('\n');

  const ttl = CACHE_TTLS.SITEMAP;
  return new Response(method === 'HEAD' ? null : xml, {
    status: 200,
    headers: {
      'Content-Type': 'application/rss+xml; charset=utf-8',
      'Cache-Control': `public, max-age=${ttl}, s-maxage=${ttl}, stale-while-revalidate=300`,
    },
  });
}

// === END OF functions/rss.xml.js ===
