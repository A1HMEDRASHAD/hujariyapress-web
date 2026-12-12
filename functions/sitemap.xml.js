// =============================================================================
// خريطة الموقع الشاملة (sitemap.xml) مع دعم صور المقالات — موقع «حجرية برس»
// تتحدّث تلقائياً من Firestore وتُحفظ طرفياً في Cloudflare لسرعة الفهرسة
// =============================================================================

import {
  CACHE_TTLS,
  INSTITUTIONAL_PAGES,
  buildAbsoluteUrl,
  resolveRuntimeConfig,
} from './_lib/config.js';
import {
  getPublicDossiers,
  getPublicLiveCoverages,
  getPublicSiteSettings,
  getPublicWriters,
  getPublishedPosts,
} from './_lib/data.js';

function escapeXml(raw = '') {
  return String(raw || '')
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function buildUrlNode({ loc, lastmod = '', changefreq = '', priority = '', image = null }) {
  const parts = ['  <url>', `    <loc>${escapeXml(loc)}</loc>`];
  if (lastmod) parts.push(`    <lastmod>${escapeXml(lastmod)}</lastmod>`);
  if (changefreq) parts.push(`    <changefreq>${escapeXml(changefreq)}</changefreq>`);
  if (priority) parts.push(`    <priority>${escapeXml(priority)}</priority>`);

  if (image && image.url && /^https?:\/\//i.test(image.url)) {
    parts.push('    <image:image>');
    parts.push(`      <image:loc>${escapeXml(image.url)}</image:loc>`);
    if (image.title) {
      parts.push(`      <image:title>${escapeXml(image.title.slice(0, 160))}</image:title>`);
    }
    if (image.caption) {
      parts.push(`      <image:caption>${escapeXml(image.caption.slice(0, 220))}</image:caption>`);
    }
    parts.push('    </image:image>');
  }

  parts.push('  </url>');
  return parts.join('\n');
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

  const [posts, liveList, dossiers, writers] = await Promise.all([
    getPublishedPosts(runtime, {
      limit: 300,
      sections: settings.visibleSections,
      waitUntil,
      ttlSeconds: CACHE_TTLS.SITEMAP,
    }),
    getPublicLiveCoverages(runtime, { limit: 30, waitUntil }),
    getPublicDossiers(runtime, { limit: 40, waitUntil }),
    getPublicWriters(runtime, { limit: 60, waitUntil }),
  ]);

  const latestPostIso = posts[0]?.updatedAtIso || posts[0]?.publishedAtIso || new Date().toISOString();
  const nodes = [];

  // 1) الصفحة الرئيسية
  nodes.push(
    buildUrlNode({
      loc: buildAbsoluteUrl(origin, '/'),
      lastmod: latestPostIso,
      changefreq: 'hourly',
      priority: '1.0',
    })
  );

  // 2) صفحات الأقسام الإخبارية الظاهرة
  for (const sec of settings.visibleSections) {
    nodes.push(
      buildUrlNode({
        loc: buildAbsoluteUrl(origin, `/section/${encodeURIComponent(sec.id)}`),
        lastmod: latestPostIso,
        changefreq: 'hourly',
        priority: '0.85',
      })
    );
  }

  // 3) صفحات الفهارس المتخصصة (التغطيات الحية، ملفات القضايا، أقلام حجرية برس)
  nodes.push(
    buildUrlNode({
      loc: buildAbsoluteUrl(origin, '/live'),
      lastmod: liveList[0]?.updatedAtIso || latestPostIso,
      changefreq: 'hourly',
      priority: '0.8',
    }),
    buildUrlNode({
      loc: buildAbsoluteUrl(origin, '/dossiers'),
      lastmod: dossiers[0]?.updatedAtIso || latestPostIso,
      changefreq: 'daily',
      priority: '0.8',
    }),
    buildUrlNode({
      loc: buildAbsoluteUrl(origin, '/writers'),
      lastmod: latestPostIso,
      changefreq: 'weekly',
      priority: '0.7',
    })
  );

  // 4) المقالات المنشورة (مع وسوم الصور لفهرسة Google Images)
  for (const post of posts) {
    nodes.push(
      buildUrlNode({
        loc: buildAbsoluteUrl(origin, post.path),
        lastmod: post.updatedAtIso || post.publishedAtIso,
        changefreq: 'daily',
        priority: post.isPinned || post.isFeatured ? '0.95' : '0.9',
        image: post.coverImageUrl
          ? {
              url: post.coverImageUrl,
              title: post.title,
              caption: post.coverImageCaption || post.excerpt,
            }
          : null,
      })
    );
  }

  // 5) صفحات التغطيات الحية المفردة
  for (const live of liveList) {
    nodes.push(
      buildUrlNode({
        loc: buildAbsoluteUrl(origin, live.path),
        lastmod: live.updatedAtIso,
        changefreq: live.isLiveNow ? 'always' : 'weekly',
        priority: live.isLiveNow ? '0.95' : '0.75',
        image: live.coverImageUrl
          ? { url: live.coverImageUrl, title: live.title, caption: live.summary }
          : null,
      })
    );
  }

  // 6) صفحات ملفات القضايا المفردة
  for (const dossier of dossiers) {
    nodes.push(
      buildUrlNode({
        loc: buildAbsoluteUrl(origin, dossier.path),
        lastmod: dossier.updatedAtIso,
        changefreq: 'daily',
        priority: '0.85',
        image: dossier.coverImageUrl
          ? { url: dossier.coverImageUrl, title: dossier.title, caption: dossier.summary }
          : null,
      })
    );
  }

  // 7) صفحات الكتّاب والمراسلين
  for (const writer of writers) {
    nodes.push(
      buildUrlNode({
        loc: buildAbsoluteUrl(origin, writer.path),
        changefreq: 'weekly',
        priority: '0.65',
      })
    );
  }

  // 8) الصفحات المؤسسية (من نحن، السياسة التحريرية، الخصوصية، اتصل بنا)
  for (const page of Object.values(INSTITUTIONAL_PAGES)) {
    nodes.push(
      buildUrlNode({
        loc: buildAbsoluteUrl(origin, `/page/${page.slug}`),
        changefreq: 'monthly',
        priority: '0.5',
      })
    );
  }

  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.0">',
    ...nodes,
    '</urlset>',
    '',
  ].join('\n');

  const ttl = CACHE_TTLS.SITEMAP;
  return new Response(method === 'HEAD' ? null : xml, {
    status: 200,
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': `public, max-age=${ttl}, s-maxage=${ttl}, stale-while-revalidate=300`,
    },
  });
}

// === END OF functions/sitemap.xml.js ===
