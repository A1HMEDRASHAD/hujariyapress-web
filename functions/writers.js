// =============================================================================
// فهرس «أقلام حجرية برس» — موقع «حجرية برس» (Cloudflare Pages Edge SSR)
// المسار: /writers — يعرض الكتّاب والمراسلين المعتمدين في public_writers
// يحسب المواد الموقّعة بالاسم الشخصي فقط + آخر مقال لكل كاتب + Person JSON-LD
// =============================================================================

import {
  CACHE_TTLS,
  SITE_DEFAULTS,
  buildAbsoluteUrl,
  resolveRuntimeConfig,
} from './_lib/config.js';
import {
  escapeHtmlBasic,
  getPublicLiveCoverages,
  getPublicSiteSettings,
  getPublicWriters,
  getPublishedPosts,
} from './_lib/data.js';
import {
  createHtmlResponse,
  formatRelativeArabicTime,
  renderAdSlot,
  renderHtmlDocument,
  renderMaintenancePage,
  renderPostCard,
  svgIcon,
} from './_lib/layout.js';

// =============================================================================
// 1. أدوات مساعدة للأحرف الأولى وتنسيق العدادات
// =============================================================================

function getArabicInitials(name = '') {
  const parts = String(name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'ح';
  if (parts.length === 1) return parts[0].slice(0, 2);
  return `${parts[0][0] || ''}${parts[1][0] || ''}`;
}

function formatArticlesCountAr(count = 0) {
  const n = Math.max(0, Number(count) || 0);
  if (n === 0) return 'عضو في هيئة الأقلام';
  if (n === 1) return 'مادة واحدة منشورة';
  if (n === 2) return 'مادتان منشورتان';
  if (n >= 3 && n <= 10) return `${n} مواد منشورة`;
  return `${n} مادة منشورة`;
}

// =============================================================================
// 2. بناء بطاقة الكاتب الثرية (الصورة + الصفة + النبذة + آخر مقال)
// =============================================================================

function renderWriterDirectoryCard(entry) {
  const { writer, postsCount, latestPost } = entry;
  const hasPhoto = Boolean(writer.photoUrl && /^https?:\/\//i.test(writer.photoUrl));

  return `
    <article class="hp-card" style="padding:18px;gap:14px;">
      <div style="display:flex;align-items:center;gap:13px;">
        <a
          class="hp-writer-avatar"
          style="width:62px;height:62px;border-radius:18px;font-size:1.18rem;"
          href="${escapeHtmlBasic(writer.path)}"
          tabindex="-1"
          aria-hidden="true"
        >
          ${
            hasPhoto
              ? `<img src="${escapeHtmlBasic(writer.photoUrl)}" alt="${escapeHtmlBasic(
                  writer.displayName
                )}" loading="lazy" decoding="async">`
              : escapeHtmlBasic(getArabicInitials(writer.displayName))
          }
        </a>

        <div style="min-width:0;flex:1;display:flex;flex-direction:column;gap:4px;">
          <h2 class="hp-writer-name" style="font-size:1.02rem;line-height:1.35;">
            <a href="${escapeHtmlBasic(writer.path)}">${escapeHtmlBasic(writer.displayName)}</a>
          </h2>
          <div class="hp-writer-role" style="font-size:0.8rem;">
            ${escapeHtmlBasic(writer.jobTitle)}
          </div>
          <div class="hp-card-chips" style="margin-top:2px;">
            <span class="hp-chip is-section">${escapeHtmlBasic(
              formatArticlesCountAr(postsCount)
            )}</span>
          </div>
        </div>
      </div>

      ${
        writer.bio
          ? `<p style="font-size:0.87rem;color:var(--hp-ink-2);line-height:1.68;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden;">${escapeHtmlBasic(
              writer.bio
            )}</p>`
          : ''
      }

      ${
        latestPost
          ? `
            <div style="padding:10px 12px;border-radius:12px;background:var(--hp-bg);border:1px solid var(--hp-border);display:flex;flex-direction:column;gap:4px;">
              <span style="font-family:var(--hp-font-heading);font-size:0.7rem;font-weight:800;color:var(--hp-crimson);">
                أحدث مادة منشورة
              </span>
              <a
                href="${escapeHtmlBasic(latestPost.path)}"
                style="font-family:var(--hp-font-heading);font-size:0.86rem;font-weight:700;line-height:1.48;color:var(--hp-ink);"
              >${escapeHtmlBasic(latestPost.title)}</a>
              <span style="font-size:0.74rem;color:var(--hp-ink-muted);display:inline-flex;align-items:center;gap:4px;">
                ${svgIcon('clock', 'hp-ico hp-ico-xs')}
                <time datetime="${escapeHtmlBasic(latestPost.publishedAtIso)}">${escapeHtmlBasic(
                  formatRelativeArabicTime(latestPost.publishedAtMs)
                )}</time>
              </span>
            </div>
          `
          : ''
      }

      <div class="hp-card-meta" style="padding-top:10px;border-top:1px solid var(--hp-border);justify-content:flex-end;">
        <a class="hp-section-more" href="${escapeHtmlBasic(writer.path)}">
          <span>عرض الملف والأرشيف</span>
          ${svgIcon('arrow-left', 'hp-ico hp-ico-xs')}
        </a>
      </div>
    </article>
  `;
}

// =============================================================================
// 3. معالج الطلب الرئيسي (GET / HEAD)
// =============================================================================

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

  if (settings.publicSite?.maintenanceMode) {
    return renderMaintenancePage({ settings, origin });
  }

  const [writers, allPosts, liveList] = await Promise.all([
    getPublicWriters(runtime, { limit: 100, waitUntil }),
    getPublishedPosts(runtime, {
      limit: 240,
      sections: settings.visibleSections,
      waitUntil,
      ttlSeconds: CACHE_TTLS.HOME_LIST,
    }),
    getPublicLiveCoverages(runtime, { limit: 12, waitUntil }),
  ]);

  // تجميع المقالات الموقّعة بالاسم الشخصي فقط لكل كاتب
  const postsByWriter = new Map();
  const signedPosts = [];
  const writerIdSet = new Set(writers.map((w) => w.id));

  for (const post of allPosts) {
    if (!post.publicAuthorUid) continue;
    if (writerIdSet.has(post.publicAuthorUid)) {
      signedPosts.push(post);
    }
    const list = postsByWriter.get(post.publicAuthorUid);
    if (list) list.push(post);
    else postsByWriter.set(post.publicAuthorUid, [post]);
  }

  const reqUrl = new URL(context.request.url);
  const sortParam = String(reqUrl.searchParams.get('sort') || '').trim().toLowerCase();
  const sortMode = sortParam === 'alpha' ? 'alpha' : 'active';
  const hasSortQuery = reqUrl.searchParams.has('sort');

  const enrichedWriters = writers.map((writer) => {
    const wPosts = postsByWriter.get(writer.id) || [];
    const latestPost = wPosts[0] || null;
    return {
      writer,
      postsCount: wPosts.length,
      latestPost,
      lastPublishedMs: latestPost ? latestPost.publishedAtMs : 0,
    };
  });

  if (sortMode === 'alpha') {
    enrichedWriters.sort((a, b) =>
      a.writer.displayName.localeCompare(b.writer.displayName, 'ar')
    );
  } else {
    enrichedWriters.sort((a, b) => {
      if (b.lastPublishedMs !== a.lastPublishedMs) {
        return b.lastPublishedMs - a.lastPublishedMs;
      }
      if (b.postsCount !== a.postsCount) {
        return b.postsCount - a.postsCount;
      }
      return a.writer.displayName.localeCompare(b.writer.displayName, 'ar');
    });
  }

  const activeLives = liveList.filter((l) => l.isLiveNow);
  const breakingPosts = allPosts.filter((p) => p.isBreaking).slice(0, 8);
  const brandName = settings.branding?.brandName || SITE_DEFAULTS.brandName;
  const recentSignedPosts = signedPosts.slice(0, 6);

  const sortControlsHtml =
    enrichedWriters.length > 1
      ? `
        <div class="hp-search-suggestions" style="margin-top:6px;">
          <span>الترتيب:</span>
          <a
            class="hp-tag-pill"
            href="/writers"
            style="${sortMode === 'active' ? 'background:var(--hp-crimson);color:#fff;border-color:transparent;' : ''}"
          >الأحدث نشاطاً</a>
          <a
            class="hp-tag-pill"
            href="/writers?sort=alpha"
            style="${sortMode === 'alpha' ? 'background:var(--hp-crimson);color:#fff;border-color:transparent;' : ''}"
          >أبجدياً</a>
        </div>
      `
      : '';

  const contentHtml = `
    <div class="hp-container">
      <nav class="hp-breadcrumb" aria-label="مسار التنقل">
        <a href="/">الرئيسية</a>
        ${svgIcon('chevron-left', 'hp-ico hp-ico-xs')}
        <span>أقلام ${escapeHtmlBasic(brandName)}</span>
      </nav>

      <header class="hp-page-hero">
        <div class="hp-card-chips">
          <span class="hp-chip is-section">هيئة الكتّاب والمراسلين</span>
          <span class="hp-chip" style="background:#ffffff;color:var(--hp-ink-muted);">
            ${enrichedWriters.length} كاتب وصحفي
          </span>
        </div>
        <h1>أقلام ${escapeHtmlBasic(brandName)}</h1>
        <p>
          نخبة من الصحفيين والمراسلين والكتّاب المساهمين في تغطية الأحداث والتحقيقات والمقالات الرصينة على منصة ${escapeHtmlBasic(
            brandName
          )}.
        </p>
        ${sortControlsHtml}
      </header>

      <div class="hp-home-stack">
        ${renderAdSlot(settings.ads, 'header')}

        ${
          enrichedWriters.length === 0
            ? `
              <section class="hp-empty-box">
                <span class="hp-state-icon">${svgIcon('feather', 'hp-ico hp-ico-lg')}</span>
                <h2>زاوية الأقلام قيد التحديث</h2>
                <p>سيظهر هنا ملف كل كاتب ومراسل فور تفعيل بطاقته العامة من إدارة الكادر في الاستوديو.</p>
                <a class="hp-btn-primary" href="/">العودة إلى الرئيسية</a>
              </section>
            `
            : `
              <section class="hp-section-block" aria-label="قائمة الكتّاب والمراسلين">
                <div class="hp-grid-3">
                  ${enrichedWriters.map(renderWriterDirectoryCard).join('')}
                </div>
              </section>
            `
        }

        ${
          recentSignedPosts.length > 0
            ? `
              <section class="hp-section-block" aria-label="أحدث المواد الموقّعة بأسماء الكتّاب">
                <div class="hp-section-head">
                  <h2 class="hp-section-title">
                    ${svgIcon('book-open', 'hp-ico')}
                    <span>أحدث ما كتبته أقلام ${escapeHtmlBasic(brandName)}</span>
                  </h2>
                </div>
                <div class="hp-grid-3">
                  ${recentSignedPosts
                    .map((p) =>
                      renderPostCard(p, {
                        variant: 'standard',
                        showExcerpt: true,
                        eagerImg: false,
                      })
                    )
                    .join('')}
                </div>
              </section>
            `
            : ''
        }
      </div>
    </div>
  `;

  const canonicalPath = '/writers';
  const canonicalUrl = buildAbsoluteUrl(origin, canonicalPath);

  // بيانات مهيكلة CollectionPage + ItemList من نوع Person لتقوية موثوقية الكتّاب (E-E-A-T)
  const extraJsonLd = [
    {
      '@type': 'CollectionPage',
      '@id': `${canonicalUrl}#collection`,
      url: canonicalUrl,
      name: `أقلام ${brandName}`,
      description: `دليل الكتّاب والمراسلين والصحفيين المعتمدين في ${brandName}.`,
      inLanguage: 'ar',
      isPartOf: { '@id': `${origin}/#website` },
      mainEntity: {
        '@type': 'ItemList',
        numberOfItems: enrichedWriters.length,
        itemListElement: enrichedWriters.slice(0, 40).map((entry, idx) => ({
          '@type': 'ListItem',
          position: idx + 1,
          item: {
            '@type': 'Person',
            name: entry.writer.displayName,
            jobTitle: entry.writer.jobTitle,
            url: buildAbsoluteUrl(origin, entry.writer.path),
            ...(entry.writer.bio ? { description: entry.writer.bio } : {}),
            ...(entry.writer.photoUrl && /^https?:\/\//i.test(entry.writer.photoUrl)
              ? { image: entry.writer.photoUrl }
              : {}),
            worksFor: { '@id': `${origin}/#organization` },
          },
        })),
      },
    },
  ];

  const html = renderHtmlDocument({
    settings,
    origin,
    path: canonicalPath,
    title: `أقلام ${brandName}`,
    description: `تعرّف على كتّاب ومراسلي ${brandName} وتصفّح أرشيف مقالاتهم وتقاريرهم الميدانية.`,
    ogType: 'website',
    ogImage: enrichedWriters[0]?.writer?.photoUrl || '',
    ogImageAlt: `أقلام ${brandName}`,
    breadcrumbs: [
      { name: 'الرئيسية', path: '/' },
      { name: `أقلام ${brandName}`, path: '/writers' },
    ],
    extraJsonLd,
    noindex: hasSortQuery,
    currentNav: 'writers',
    activeLiveCount: activeLives.length,
    breakingPosts,
    contentHtml,
  });

  return createHtmlResponse(html, {
    status: 200,
    ttlSeconds: CACHE_TTLS.WRITERS,
    method,
  });
}

// === END OF functions/writers.js ===
