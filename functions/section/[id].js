// =============================================================================
// صفحة القسم الإخباري — موقع «حجرية برس» (Cloudflare Pages Edge SSR)
// المسار: /section/{id} مع دعم التصنيفات الفرعية (?sub=) وترقيم الصفحات (?page=)
// وسوم CollectionPage + ItemList + BreadcrumbList لفهرسة أرشيف كل قسم بدقة
// =============================================================================

import {
  CACHE_TTLS,
  SITE_DEFAULTS,
  buildAbsoluteUrl,
  resolveRuntimeConfig,
} from '../_lib/config.js';
import {
  escapeHtmlBasic,
  getPublicLiveCoverages,
  getPublicSiteSettings,
  getPublishedPosts,
} from '../_lib/data.js';
import {
  createHtmlResponse,
  formatRelativeArabicTime,
  renderAdSlot,
  renderHtmlDocument,
  renderMaintenancePage,
  renderNotFoundPage,
  renderPostCard,
  svgIcon,
} from '../_lib/layout.js';

const POSTS_PER_PAGE = 12;

function safeDecode(raw = '') {
  try {
    return decodeURIComponent(String(raw || '')).trim();
  } catch {
    return String(raw || '').trim();
  }
}

function buildSectionPageUrl(sectionId, { sub = '', page = 1 } = {}) {
  const base = `/section/${encodeURIComponent(sectionId)}`;
  const params = new URLSearchParams();
  if (sub) params.set('sub', sub);
  if (page > 1) params.set('page', String(page));
  const qs = params.toString();
  return qs ? `${base}?${qs}` : base;
}

function renderPaginationHtml(sectionId, { sub = '', currentPage = 1, totalPages = 1 }) {
  if (totalPages <= 1) return '';

  const links = [];
  if (currentPage > 1) {
    links.push(
      `<a class="hp-btn-soft" href="${escapeHtmlBasic(
        buildSectionPageUrl(sectionId, { sub, page: currentPage - 1 })
      )}">الصفحة السابقة</a>`
    );
  }

  const start = Math.max(1, currentPage - 2);
  const end = Math.min(totalPages, currentPage + 2);
  for (let p = start; p <= end; p += 1) {
    const isCurrent = p === currentPage;
    links.push(
      `<a class="${isCurrent ? 'hp-btn-primary' : 'hp-btn-soft'}" href="${escapeHtmlBasic(
        buildSectionPageUrl(sectionId, { sub, page: p })
      )}" ${isCurrent ? 'aria-current="page"' : ''}>${p}</a>`
    );
  }

  if (currentPage < totalPages) {
    links.push(
      `<a class="hp-btn-soft" href="${escapeHtmlBasic(
        buildSectionPageUrl(sectionId, { sub, page: currentPage + 1 })
      )}">الصفحة التالية</a>`
    );
  }

  return `
    <nav class="hp-state-actions" style="margin-top:26px;" aria-label="التنقل بين صفحات القسم">
      ${links.join('')}
    </nav>
  `;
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

  if (settings.publicSite?.maintenanceMode) {
    return renderMaintenancePage({ settings, origin });
  }

  const sectionId = safeDecode(context.params?.id || '');
  const matchedSection =
    settings.sections.find((s) => s.id === sectionId) ||
    settings.visibleSections.find((s) => s.id === sectionId);

  const [allPosts, liveList] = await Promise.all([
    getPublishedPosts(runtime, {
      limit: 220,
      sections: settings.visibleSections,
      waitUntil,
      ttlSeconds: CACHE_TTLS.HOME_LIST,
    }),
    getPublicLiveCoverages(runtime, { limit: 12, waitUntil }),
  ]);

  const sectionPostsAll = allPosts.filter((p) => p.sectionId === sectionId);
  if (!matchedSection && sectionPostsAll.length === 0) {
    return renderNotFoundPage({
      settings,
      origin,
      title: 'القسم غير موجود',
      message: 'لم يُعثر على القسم المطلوب؛ يمكنك تصفح الأقسام المتاحة من الشريط العلوي.',
    });
  }

  const sectionName = matchedSection?.name || sectionPostsAll[0]?.sectionName || sectionId;
  const reqUrl = new URL(context.request.url);
  const activeSub = safeDecode(reqUrl.searchParams.get('sub') || '');
  const rawPage = Number(reqUrl.searchParams.get('page') || '1');
  const requestedPage = Number.isFinite(rawPage) && rawPage >= 1 ? Math.floor(rawPage) : 1;

  // جمع التصنيفات الفرعية من إعدادات القسم + المنشورات الفعلية
  const subSet = new Set(
    Array.isArray(matchedSection?.subcategories) ? matchedSection.subcategories : []
  );
  for (const p of sectionPostsAll) {
    if (p.subcategory) subSet.add(p.subcategory);
  }
  const subcategories = Array.from(subSet).filter(Boolean);

  const filteredPosts = activeSub
    ? sectionPostsAll.filter((p) => p.subcategory === activeSub)
    : sectionPostsAll;

  const totalPages = Math.max(1, Math.ceil(filteredPosts.length / POSTS_PER_PAGE));
  const currentPage = Math.min(requestedPage, totalPages);
  const startIdx = (currentPage - 1) * POSTS_PER_PAGE;
  const pagePosts = filteredPosts.slice(startIdx, startIdx + POSTS_PER_PAGE);

  const activeLives = liveList.filter((l) => l.isLiveNow);
  const breakingPosts = allPosts.filter((p) => p.isBreaking).slice(0, 8);
  const brandName = settings.branding?.brandName || SITE_DEFAULTS.brandName;

  // إبراز أول خبر في الصفحة الأولى كخبر متصدر للقسم
  const leadPost = currentPage === 1 && pagePosts.length > 0 ? pagePosts[0] : null;
  const gridPosts = leadPost ? pagePosts.slice(1) : pagePosts;

  const subFilterHtml =
    subcategories.length > 0
      ? `
        <div class="hp-search-suggestions" style="margin-top:6px;">
          <a
            class="hp-tag-pill"
            href="${escapeHtmlBasic(buildSectionPageUrl(sectionId))}"
            style="${!activeSub ? 'background:var(--hp-crimson);color:#fff;border-color:transparent;' : ''}"
          >الكل (${sectionPostsAll.length})</a>
          ${subcategories
            .map(
              (sub) => `
                <a
                  class="hp-tag-pill"
                  href="${escapeHtmlBasic(buildSectionPageUrl(sectionId, { sub }))}"
                  style="${
                    activeSub === sub
                      ? 'background:var(--hp-crimson);color:#fff;border-color:transparent;'
                      : ''
                  }"
                >${escapeHtmlBasic(sub)}</a>
              `
            )
            .join('')}
        </div>
      `
      : '';

  const leadCardHtml = leadPost
    ? `
      <article class="hp-card is-horizontal" style="margin-bottom:20px;">
        ${
          leadPost.coverImageUrl && /^https?:\/\//i.test(leadPost.coverImageUrl)
            ? `
              <a class="hp-card-media" style="width:min(46%,420px);" href="${escapeHtmlBasic(
                leadPost.path
              )}" tabindex="-1" aria-hidden="true">
                <img
                  src="${escapeHtmlBasic(leadPost.coverImageUrl)}"
                  alt="${escapeHtmlBasic(leadPost.title)}"
                  loading="eager"
                  decoding="async"
                  fetchpriority="high"
                >
                ${leadPost.isBreaking ? '<span class="hp-media-flag">عاجل</span>' : ''}
              </a>
            `
            : ''
        }
        <div class="hp-card-body" style="padding:20px 22px;justify-content:center;">
          <div class="hp-card-chips">
            ${leadPost.isBreaking ? '<span class="hp-chip is-breaking">عاجل</span>' : ''}
            <span class="hp-chip is-section">${escapeHtmlBasic(sectionName)}</span>
            ${
              leadPost.subcategory
                ? `<span class="hp-chip" style="background:var(--hp-bg);color:var(--hp-ink-2);">${escapeHtmlBasic(
                    leadPost.subcategory
                  )}</span>`
                : ''
            }
          </div>
          <h2 class="hp-lead-title" style="font-size:clamp(1.2rem,2.1vw,1.55rem);">
            <a href="${escapeHtmlBasic(leadPost.path)}">${escapeHtmlBasic(leadPost.title)}</a>
          </h2>
          ${
            leadPost.excerpt
              ? `<p class="hp-lead-excerpt" style="font-size:0.94rem;">${escapeHtmlBasic(
                  leadPost.excerpt
                )}</p>`
              : ''
          }
          <div class="hp-card-meta">
            <time datetime="${escapeHtmlBasic(leadPost.publishedAtIso)}">
              ${svgIcon('clock', 'hp-ico hp-ico-xs')}
              <span>${escapeHtmlBasic(formatRelativeArabicTime(leadPost.publishedAtMs))}</span>
            </time>
            <span class="hp-meta-sep">•</span>
            <span>${escapeHtmlBasic(leadPost.publicAuthorName)}</span>
          </div>
        </div>
      </article>
    `
    : '';

  const contentHtml = `
    <div class="hp-container">
      <nav class="hp-breadcrumb" aria-label="مسار التنقل">
        <a href="/">الرئيسية</a>
        ${svgIcon('chevron-left', 'hp-ico hp-ico-xs')}
        <span>${escapeHtmlBasic(sectionName)}</span>
        ${
          activeSub
            ? `${svgIcon('chevron-left', 'hp-ico hp-ico-xs')}<span>${escapeHtmlBasic(
                activeSub
              )}</span>`
            : ''
        }
      </nav>

      <header class="hp-page-hero">
        <div class="hp-card-chips">
          <span class="hp-chip is-section">قسم إخباري</span>
          <span class="hp-chip" style="background:#ffffff;color:var(--hp-ink-muted);">${filteredPosts.length} مادة منشورة</span>
        </div>
        <h1>${escapeHtmlBasic(activeSub ? `${sectionName} — ${activeSub}` : sectionName)}</h1>
        <p>تغطية متواصلة وأحدث الأخبار والتقارير المنشورة ضمن قسم «${escapeHtmlBasic(
          sectionName
        )}» على منصة ${escapeHtmlBasic(brandName)}.</p>
        ${subFilterHtml}
      </header>

      <div class="hp-home-stack">
        ${renderAdSlot(settings.ads, 'header')}

        ${
          pagePosts.length === 0
            ? `
              <section class="hp-empty-box">
                <span class="hp-state-icon">${svgIcon('book-open', 'hp-ico hp-ico-lg')}</span>
                <h2>لا توجد مواد منشورة في هذا القسم حالياً</h2>
                <p>سيظهر هنا كل خبر أو تقرير جديد يُنشر ضمن قسم «${escapeHtmlBasic(
                  sectionName
                )}» فور اعتماده.</p>
                <a class="hp-btn-primary" href="/">العودة إلى الرئيسية</a>
              </section>
            `
            : `
              <div>
                ${leadCardHtml}
                ${
                  gridPosts.length > 0
                    ? `
                      <div class="hp-grid-3">
                        ${gridPosts
                          .map((p) =>
                            renderPostCard(p, {
                              variant: 'standard',
                              showExcerpt: true,
                              eagerImg: false,
                            })
                          )
                          .join('')}
                      </div>
                    `
                    : ''
                }
                ${renderPaginationHtml(sectionId, {
                  sub: activeSub,
                  currentPage,
                  totalPages,
                })}
              </div>
            `
        }
      </div>
    </div>
  `;

  const canonicalPath = buildSectionPageUrl(sectionId, {
    sub: activeSub,
    page: currentPage,
  });
  const canonicalUrl = buildAbsoluteUrl(origin, canonicalPath);

  const pageTitle = activeSub
    ? `${activeSub} — ${sectionName}`
    : currentPage > 1
    ? `${sectionName} — صفحة ${currentPage}`
    : sectionName;

  const extraJsonLd = [
    {
      '@type': 'CollectionPage',
      '@id': `${canonicalUrl}#collection`,
      url: canonicalUrl,
      name: `${pageTitle} | ${brandName}`,
      inLanguage: 'ar',
      isPartOf: { '@id': `${origin}/#website` },
      mainEntity: {
        '@type': 'ItemList',
        itemListElement: pagePosts.map((p, idx) => ({
          '@type': 'ListItem',
          position: startIdx + idx + 1,
          url: buildAbsoluteUrl(origin, p.path),
          name: p.title,
        })),
      },
    },
  ];

  const breadcrumbs = [
    { name: 'الرئيسية', path: '/' },
    { name: sectionName, path: `/section/${encodeURIComponent(sectionId)}` },
  ];

  const html = renderHtmlDocument({
    settings,
    origin,
    path: canonicalPath,
    title: pageTitle,
    description: `أحدث أخبار وتقارير قسم ${sectionName} على منصة ${brandName}.`,
    ogType: 'website',
    ogImage: pagePosts[0]?.coverImageUrl || '',
    ogImageAlt: pageTitle,
    breadcrumbs,
    extraJsonLd,
    currentNav: `section:${sectionId}`,
    activeLiveCount: activeLives.length,
    breakingPosts,
    contentHtml,
  });

  return createHtmlResponse(html, {
    status: 200,
    ttlSeconds: CACHE_TTLS.HOME_LIST,
    method,
  });
}

// === END OF functions/section/[id].js ===
