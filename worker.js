// =============================================================================
// نقطة الدخول الموحّدة لـ Cloudflare Workers — موقع «حجرية برس»
// يربط كل مسارات الموقع بملفات functions/ الموجودة ويعزل /assets/ كأصول ثابتة
// =============================================================================

import { resolveRuntimeConfig } from './functions/_lib/config.js';
import { getPublicSiteSettings } from './functions/_lib/data.js';
import { renderNotFoundPage } from './functions/_lib/layout.js';

import { onRequest as homeHandler } from './functions/index.js';
import { onRequest as robotsHandler } from './functions/robots.txt.js';
import { onRequest as sitemapHandler } from './functions/sitemap.xml.js';
import { onRequest as newsSitemapHandler } from './functions/news-sitemap.xml.js';
import { onRequest as rssHandler } from './functions/rss.xml.js';
import { onRequest as dossiersHandler } from './functions/dossiers.js';
import { onRequest as writersHandler } from './functions/writers.js';
import { onRequest as searchHandler } from './functions/search.js';
import { onRequest as articleHandler } from './functions/article/[[path]].js';
import { onRequest as dossierHandler } from './functions/dossier/[[path]].js';
import { onRequest as liveHandler } from './functions/live/[[path]].js';
import { onRequest as writerHandler } from './functions/writer/[[path]].js';
import { onRequest as sectionHandler } from './functions/section/[id].js';
import { onRequest as pageHandler } from './functions/page/[slug].js';

function splitPathSegments(pathname, prefix) {
  return pathname.slice(prefix.length).split('/').filter(Boolean);
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const rawPath = url.pathname || '/';
    const cleanPath = rawPath.length > 1 ? rawPath.replace(/\/+$/, '') : '/';


    if (cleanPath === '/3612f710c39f7893f99a77c88188786d.txt') {
      return new Response('3612f710c39f7893f99a77c88188786d', { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=86400' } });
    }

    if (cleanPath === '/yandex_78f019ae1ade4de8.html') {
      return new Response('<html>\n    <head>\n        <meta http-equiv="Content-Type" content="text/html; charset=UTF-8">\n    </head>\n    <body>Verification: 78f019ae1ade4de8</body>\n</html>', { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=86400' } });
    }

    if (cleanPath === '/favicon.ico') {
      return Response.redirect(new URL('/assets/img/logo-mark.svg', url.origin).toString(), 302);
    }

    if (cleanPath.startsWith('/assets/') && env?.ASSETS && typeof env.ASSETS.fetch === 'function') {
      return env.ASSETS.fetch(request);
    }

    const waitUntil =
      ctx && typeof ctx.waitUntil === 'function' ? (p) => ctx.waitUntil(p) : undefined;
    const baseContext = { request, env, waitUntil, params: {} };

    // 1) المسارات الثابتة وخرائط الفهرسة
    if (cleanPath === '/') return homeHandler(baseContext);
    if (cleanPath === '/robots.txt') return robotsHandler(baseContext);
    if (cleanPath === '/sitemap.xml') return sitemapHandler(baseContext);
    if (cleanPath === '/news-sitemap.xml') return newsSitemapHandler(baseContext);
    if (cleanPath === '/rss.xml') return rssHandler(baseContext);
    if (cleanPath === '/dossiers') return dossiersHandler(baseContext);
    if (cleanPath === '/writers') return writersHandler(baseContext);
    if (cleanPath === '/search') return searchHandler(baseContext);

    // 2) المسارات الديناميكية متعددة المقاطع
    if (cleanPath === '/live' || cleanPath.startsWith('/live/')) {
      const segments = cleanPath === '/live' ? [] : splitPathSegments(cleanPath, '/live/');
      return liveHandler({ ...baseContext, params: { path: segments } });
    }

    if (cleanPath === '/article' || cleanPath.startsWith('/article/')) {
      const segments = cleanPath === '/article' ? [] : splitPathSegments(cleanPath, '/article/');
      return articleHandler({ ...baseContext, params: { path: segments } });
    }

    if (cleanPath === '/dossier' || cleanPath.startsWith('/dossier/')) {
      const segments = cleanPath === '/dossier' ? [] : splitPathSegments(cleanPath, '/dossier/');
      return dossierHandler({ ...baseContext, params: { path: segments } });
    }

    if (cleanPath === '/writer' || cleanPath.startsWith('/writer/')) {
      const segments = cleanPath === '/writer' ? [] : splitPathSegments(cleanPath, '/writer/');
      return writerHandler({ ...baseContext, params: { path: segments } });
    }

    // 3) مسارات الأقسام والصفحات المؤسسية
    if (cleanPath.startsWith('/section/')) {
      const segments = splitPathSegments(cleanPath, '/section/');
      if (segments.length === 1) {
        return sectionHandler({ ...baseContext, params: { id: segments[0] } });
      }
    }

    if (cleanPath.startsWith('/page/')) {
      const segments = splitPathSegments(cleanPath, '/page/');
      if (segments.length === 1) {
        return pageHandler({ ...baseContext, params: { slug: segments[0] } });
      }
    }

    // 4) صفحة 404 منسّقة لأي رابط غير موجود
    const runtime = resolveRuntimeConfig(env, request.url);
    const settings = await getPublicSiteSettings(runtime, waitUntil);
    const origin = settings.publicSite?.publicOrigin || runtime.siteOrigin;
    return renderNotFoundPage({ settings, origin });
  },
};

// === END OF worker.js ===
