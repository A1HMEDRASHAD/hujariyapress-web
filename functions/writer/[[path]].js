// =============================================================================
// الصفحة الشخصية للكاتب والمراسل — موقع «حجرية برس» (Cloudflare Pages Edge SSR)
// المسار: /writer/{id} — البطاقة التعريفية + أرشيف المواد الموقّعة بالاسم الشخصي
// + تصفية حسب القسم (?section=) وترقيم الصفحات (?page=) + ProfilePage/Person JSON-LD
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
  getPublicWriterById,
  getPublicWriters,
  getPublishedPosts,
} from '../_lib/data.js';
import {
  createHtmlResponse,
  formatArabicDate,
  formatRelativeArabicTime,
  renderAdSlot,
  renderHtmlDocument,
  renderMaintenancePage,
  renderNotFoundPage,
  renderPostCard,
  svgIcon,
} from '../_lib/layout.js';

const POSTS_PER_PAGE = 12;

// =============================================================================
// 1. أدوات مساعدة للمسار والأحرف الأولى والروابط والعدادات
// =============================================================================

function safeDecode(raw = '') {
  try {
    return decodeURIComponent(String(raw || '')).trim();
  } catch {
    return String(raw || '').trim();
  }
}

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
  if (n === 0) return 'لا توجد مواد موقّعة بعد';
  if (n === 1) return 'مادة واحدة منشورة';
  if (n === 2) return 'مادتان منشورتان';
  if (n >= 3 && n <= 10) return `${n} مواد منشورة`;
  return `${n} مادة منشورة`;
}

function buildWriterPageUrl(writerId, { section = '', page = 1 } = {}) {
  const base = `/writer/${encodeURIComponent(writerId)}`;
  const params = new URLSearchParams();
  if (section) params.set('section', section);
  if (page > 1) params.set('page', String(page));
  const qs = params.toString();
  return qs ? `${base}?${qs}` : base;
}

// =============================================================================
// 2. مكونات العرض (المشاركة، ترقيم الصفحات، والعمود الجانبي)
// =============================================================================

function renderShareBarHtml(writer, canonicalUrl, brandName) {
  const shareTitle = `${writer.displayName} — ${brandName}`;
  const sharePayload = `${shareTitle}\n${canonicalUrl}`;
  const waUrl = `https://wa.me/?text=${encodeURIComponent(sharePayload)}`;
  const xUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(
    shareTitle
  )}&url=${encodeURIComponent(canonicalUrl)}`;

  return `
    <div class="hp-share-bar" aria-label="مشاركة ملف الكاتب">
      <button
        type="button"
        class="hp-share-btn"
        data-hp-share
        data-share-url="${escapeHtmlBasic(canonicalUrl)}"
        data-share-title="${escapeHtmlBasic(shareTitle)}"
        data-share-text="${escapeHtmlBasic(writer.bio || writer.jobTitle || '')}"
      >
        ${svgIcon('share', 'hp-ico hp-ico-xs')}
        <span>مشاركة</span>
      </button>
      <a
        class="hp-share-btn"
        href="${escapeHtmlBasic(waUrl)}"
        target="_blank"
        rel="noopener noreferrer"
        aria-label="مشاركة عبر واتساب"
      >
        ${svgIcon('external-link', 'hp-ico hp-ico-xs')}
        <span>واتساب</span>
      </a>
      <a
        class="hp-share-btn"
        href="${escapeHtmlBasic(xUrl)}"
        target="_blank"
        rel="noopener noreferrer"
        aria-label="مشاركة عبر منصة X"
      >
        ${svgIcon('external-link', 'hp-ico hp-ico-xs')}
        <span>X</span>
      </a>
      <button
        type="button"
        class="hp-share-btn"
        data-hp-copy-url="${escapeHtmlBasic(canonicalUrl)}"
        aria-label="نسخ رابط الملف الشخصي"
      >
        ${svgIcon('copy', 'hp-ico hp-ico-xs')}
        <span>نسخ الرابط</span>
      </button>
    </div>
  `;
}

function renderPaginationHtml(writerId, { section = '', currentPage = 1, totalPages = 1 }) {
  if (totalPages <= 1) return '';

  const links = [];
  if (currentPage > 1) {
    links.push(
      `<a class="hp-btn-soft" href="${escapeHtmlBasic(
        buildWriterPageUrl(writerId, { section, page: currentPage - 1 })
      )}">الصفحة السابقة</a>`
    );
  }

  const start = Math.max(1, currentPage - 2);
  const end = Math.min(totalPages, currentPage + 2);
  for (let p = start; p <= end; p += 1) {
    const isCurrent = p === currentPage;
    links.push(
      `<a class="${isCurrent ? 'hp-btn-primary' : 'hp-btn-soft'}" href="${escapeHtmlBasic(
        buildWriterPageUrl(writerId, { section, page: p })
      )}" ${isCurrent ? 'aria-current="page"' : ''}>${p}</a>`
    );
  }

  if (currentPage < totalPages) {
    links.push(
      `<a class="hp-btn-soft" href="${escapeHtmlBasic(
        buildWriterPageUrl(writerId, { section, page: currentPage + 1 })
      )}">الصفحة التالية</a>`
    );
  }

  return `
    <nav class="hp-state-actions" style="margin-top:26px;" aria-label="التنقل بين صفحات أرشيف الكاتب">
      ${links.join('')}
    </nav>
  `;
}

function renderOtherWritersPanelHtml(otherWriters = [], brandName = '') {
  if (!Array.isArray(otherWriters) || otherWriters.length === 0) return '';

  return `
    <div class="hp-wire-panel">
      <div class="hp-wire-head">
        <h2 class="hp-wire-title">
          ${svgIcon('feather', 'hp-ico hp-ico-sm')}
          <span>أقلام أخرى في ${escapeHtmlBasic(brandName)}</span>
        </h2>
        <a class="hp-section-more" href="/writers">الكل</a>
      </div>
      <div class="hp-wire-list">
        ${otherWriters
          .slice(0, 6)
          .map((w) => {
            const hasPhoto = Boolean(w.photoUrl && /^https?:\/\//i.test(w.photoUrl));
            return `
              <a class="hp-wire-item" href="${escapeHtmlBasic(w.path)}">
                <div style="display:flex;align-items:center;gap:11px;">
                  <span class="hp-writer-avatar" style="width:42px;height:42px;border-radius:12px;font-size:0.9rem;">
                    ${
                      hasPhoto
                        ? `<img src="${escapeHtmlBasic(w.photoUrl)}" alt="${escapeHtmlBasic(
                            w.displayName
                          )}" loading="lazy" decoding="async">`
                        : escapeHtmlBasic(getArabicInitials(w.displayName))
                    }
                  </span>
                  <div style="min-width:0;display:flex;flex-direction:column;gap:2px;">
                    <span class="hp-writer-name" style="font-size:0.88rem;">${escapeHtmlBasic(
                      w.displayName
                    )}</span>
                    <span class="hp-writer-role" style="font-size:0.74rem;">${escapeHtmlBasic(
                      w.jobTitle
                    )}</span>
                  </div>
                </div>
              </a>
            `;
          })
          .join('')}
      </div>
    </div>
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

  const rawParams = context.params?.path;
  const segments = Array.isArray(rawParams)
    ? rawParams.filter(Boolean)
    : typeof rawParams === 'string' && rawParams
    ? [rawParams]
    : [];

  if (segments.length === 0) {
    return new Response(null, {
      status: 301,
      headers: {
        Location: new URL('/writers', context.request.url).toString(),
        'Cache-Control': 'public, max-age=300',
      },
    });
  }

  const waitUntil =
    typeof context.waitUntil === 'function' ? (p) => context.waitUntil(p) : null;
  const runtime = resolveRuntimeConfig(context.env, context.request.url);
  const settings = await getPublicSiteSettings(runtime, waitUntil);
  const origin = settings.publicSite?.publicOrigin || runtime.siteOrigin;

  if (settings.publicSite?.maintenanceMode) {
    return renderMaintenancePage({ settings, origin });
  }

  const writerId = safeDecode(segments[0]);

  const [writer, allWriters, allPosts, liveList] = await Promise.all([
    getPublicWriterById(runtime, writerId, { waitUntil }),
    getPublicWriters(runtime, { limit: 40, waitUntil }),
    getPublishedPosts(runtime, {
      limit: 260,
      sections: settings.visibleSections,
      waitUntil,
      ttlSeconds: CACHE_TTLS.HOME_LIST,
    }),
    getPublicLiveCoverages(runtime, { limit: 12, waitUntil }),
  ]);

  if (!writer) {
    return renderNotFoundPage({
      settings,
      origin,
      title: 'ملف الكاتب غير موجود',
      message: 'تعذّر العثور على هذا الملف في قائمة أقلام حجرية برس؛ يمكنك استعراض جميع الكتّاب والمراسلين.',
    });
  }

  // توحيد الرابط الدلالي /writer/{id} لمنع أي تكرار مسارات
  if (segments.length > 1) {
    return new Response(null, {
      status: 301,
      headers: {
        Location: new URL(writer.path, context.request.url).toString(),
        'Cache-Control': 'public, max-age=300',
      },
    });
  }

  // استخلاص المقالات الموقّعة بالاسم الشخصي لهذا الكاتب فقط
  const writerPostsAll = allPosts.filter((p) => p.publicAuthorUid === writer.id);

  // إحصاء الأقسام التي كتب فيها الكاتب
  const sectionCounts = new Map();
  for (const p of writerPostsAll) {
    const existing = sectionCounts.get(p.sectionId);
    if (existing) {
      existing.count += 1;
    } else {
      sectionCounts.set(p.sectionId, { id: p.sectionId, name: p.sectionName, count: 1 });
    }
  }
  const writerSections = Array.from(sectionCounts.values()).sort((a, b) => b.count - a.count);

  const reqUrl = new URL(context.request.url);
  const activeSection = safeDecode(reqUrl.searchParams.get('section') || '');
  const validSectionFilter = sectionCounts.has(activeSection) ? activeSection : '';
  const rawPage = Number(reqUrl.searchParams.get('page') || '1');
  const requestedPage = Number.isFinite(rawPage) && rawPage >= 1 ? Math.floor(rawPage) : 1;

  const filteredPosts = validSectionFilter
    ? writerPostsAll.filter((p) => p.sectionId === validSectionFilter)
    : writerPostsAll;

  const totalPages = Math.max(1, Math.ceil(filteredPosts.length / POSTS_PER_PAGE));
  const currentPage = Math.min(requestedPage, totalPages);
  const startIdx = (currentPage - 1) * POSTS_PER_PAGE;
  const pagePosts = filteredPosts.slice(startIdx, startIdx + POSTS_PER_PAGE);

  const activeLives = liveList.filter((l) => l.isLiveNow);
  const breakingPosts = allPosts.filter((p) => p.isBreaking).slice(0, 8);
  const otherWriters = allWriters.filter((w) => w.id !== writer.id);

  const brandName = settings.branding?.brandName || SITE_DEFAULTS.brandName;
  const canonicalPath = buildWriterPageUrl(writer.id, {
    section: validSectionFilter,
    page: currentPage,
  });
  const canonicalUrl = buildAbsoluteUrl(origin, canonicalPath);
  const baseProfileUrl = buildAbsoluteUrl(origin, writer.path);

  const hasPhoto = Boolean(writer.photoUrl && /^https?:\/\//i.test(writer.photoUrl));
  const latestPost = writerPostsAll[0] || null;
  const totalWords = writerPostsAll.reduce((acc, p) => acc + (p.wordCount || 0), 0);

  const sectionFilterHtml =
    writerSections.length > 1
      ? `
        <div class="hp-search-suggestions" style="margin-top:8px;">
          <span>تصفية الأرشيف:</span>
          <a
            class="hp-tag-pill"
            href="${escapeHtmlBasic(writer.path)}"
            style="${!validSectionFilter ? 'background:var(--hp-crimson);color:#fff;border-color:transparent;' : ''}"
          >الكل (${writerPostsAll.length})</a>
          ${writerSections
            .map(
              (sec) => `
                <a
                  class="hp-tag-pill"
                  href="${escapeHtmlBasic(buildWriterPageUrl(writer.id, { section: sec.id }))}"
                  style="${
                    validSectionFilter === sec.id
                      ? 'background:var(--hp-crimson);color:#fff;border-color:transparent;'
                      : ''
                  }"
                >${escapeHtmlBasic(sec.name)} (${sec.count})</a>
              `
            )
            .join('')}
        </div>
      `
      : '';

  const contentHtml = `
    <div class="hp-container">
      <nav class="hp-breadcrumb" aria-label="مسار التنقل">
        <a href="/">الرئيسية</a>
        ${svgIcon('chevron-left', 'hp-ico hp-ico-xs')}
        <a href="/writers">أقلام ${escapeHtmlBasic(brandName)}</a>
        ${svgIcon('chevron-left', 'hp-ico hp-ico-xs')}
        <span>${escapeHtmlBasic(writer.displayName)}</span>
      </nav>

      <header class="hp-page-hero">
        <div style="display:flex;align-items:center;gap:18px;flex-wrap:wrap;">
          <span
            class="hp-writer-avatar"
            style="width:82px;height:82px;border-radius:22px;font-size:1.55rem;box-shadow:var(--hp-shadow-sm);"
          >
            ${
              hasPhoto
                ? `<img src="${escapeHtmlBasic(writer.photoUrl)}" alt="${escapeHtmlBasic(
                    writer.displayName
                  )}" loading="eager" decoding="async">`
                : escapeHtmlBasic(getArabicInitials(writer.displayName))
            }
          </span>

          <div style="flex:1;min-width:220px;display:flex;flex-direction:column;gap:7px;">
            <div class="hp-card-chips">
              <span class="hp-chip is-section">${escapeHtmlBasic(writer.jobTitle)}</span>
              <span class="hp-chip" style="background:#ffffff;color:var(--hp-ink-muted);">
                ${escapeHtmlBasic(formatArticlesCountAr(writerPostsAll.length))}
              </span>
            </div>
            <h1>${escapeHtmlBasic(writer.displayName)}</h1>
            ${writer.bio ? `<p>${escapeHtmlBasic(writer.bio)}</p>` : ''}
          </div>
        </div>

        <div class="hp-article-byline" style="border-bottom:0;padding-bottom:0;margin-top:6px;">
          <div class="hp-byline-group">
            ${
              latestPost
                ? `
                  <span>آخر مادة منشورة:</span>
                  <time datetime="${escapeHtmlBasic(latestPost.publishedAtIso)}">
                    ${escapeHtmlBasic(formatArabicDate(latestPost.publishedAtMs))}
                  </time>
                  <span class="hp-meta-sep">•</span>
                  <span>${escapeHtmlBasic(formatRelativeArabicTime(latestPost.publishedAtMs))}</span>
                `
                : `<span>عضو معتمد في هيئة أقلام ${escapeHtmlBasic(brandName)}</span>`
            }
          </div>
          ${renderShareBarHtml(writer, baseProfileUrl, brandName)}
        </div>

        ${sectionFilterHtml}
      </header>

      <div class="hp-article-shell" style="margin-top:24px;">
        <div style="display:flex;flex-direction:column;gap:20px;">
          ${renderAdSlot(settings.ads, 'header')}

          <section class="hp-section-block" aria-label="أرشيف مواد الكاتب">
            <div class="hp-section-head">
              <h2 class="hp-section-title">
                ${svgIcon('book-open', 'hp-ico')}
                <span>${
                  validSectionFilter
                    ? `مواد الكاتب في قسم ${escapeHtmlBasic(
                        sectionCounts.get(validSectionFilter)?.name || ''
                      )}`
                    : 'الأرشيف التحريري للكاتب'
                }</span>
              </h2>
              <span class="hp-chip is-section">${filteredPosts.length}</span>
            </div>

            ${
              pagePosts.length === 0
                ? `
                  <div class="hp-empty-box">
                    <span class="hp-state-icon">${svgIcon('feather', 'hp-ico hp-ico-lg')}</span>
                    <h3>لا توجد مواد موقّعة بهذا الاسم حالياً</h3>
                    <p>ستظهر هنا جميع التقارير والمقالات التي ينشرها ${escapeHtmlBasic(
                      writer.displayName
                    )} باسمه الشخصي فور نشرها.</p>
                    <div class="hp-state-actions">
                      ${
                        validSectionFilter
                          ? `<a class="hp-btn-primary" href="${escapeHtmlBasic(
                              writer.path
                            )}">عرض كامل الأرشيف</a>`
                          : ''
                      }
                      <a class="hp-btn-soft" href="/writers">العودة إلى أقلام ${escapeHtmlBasic(
                        brandName
                      )}</a>
                    </div>
                  </div>
                `
                : `
                  <div class="hp-grid-2">
                    ${pagePosts
                      .map((p) =>
                        renderPostCard(p, {
                          variant: 'standard',
                          showExcerpt: true,
                          eagerImg: false,
                        })
                      )
                      .join('')}
                  </div>
                  ${renderPaginationHtml(writer.id, {
                    section: validSectionFilter,
                    currentPage,
                    totalPages,
                  })}
                `
            }
          </section>
        </div>

        <aside class="hp-article-aside" aria-label="ملخص الكاتب وأقلام أخرى">
          <div class="hp-wire-panel">
            <div class="hp-wire-head">
              <h2 class="hp-wire-title">
                ${svgIcon('bookmark', 'hp-ico hp-ico-sm')}
                <span>بطاقة المساهم</span>
              </h2>
            </div>
            <div class="hp-wire-list">
              <div class="hp-wire-item">
                <div class="hp-wire-item-top">الصفة التحريرية</div>
                <div class="hp-wire-item-title">${escapeHtmlBasic(writer.jobTitle)}</div>
              </div>
              <div class="hp-wire-item">
                <div class="hp-wire-item-top">إجمالي المواد الموقّعة</div>
                <div class="hp-wire-item-title">${escapeHtmlBasic(
                  formatArticlesCountAr(writerPostsAll.length)
                )}</div>
              </div>
              ${
                writerSections.length > 0
                  ? `
                    <div class="hp-wire-item">
                      <div class="hp-wire-item-top">أبرز مجالات التغطية</div>
                      <div class="hp-card-chips" style="margin-top:4px;">
                        ${writerSections
                          .slice(0, 5)
                          .map(
                            (sec) =>
                              `<a class="hp-chip is-section" href="${escapeHtmlBasic(
                                buildWriterPageUrl(writer.id, { section: sec.id })
                              )}">${escapeHtmlBasic(sec.name)} (${sec.count})</a>`
                          )
                          .join('')}
                      </div>
                    </div>
                  `
                  : ''
              }
              ${
                totalWords > 0
                  ? `
                    <div class="hp-wire-item">
                      <div class="hp-wire-item-top">رصيد الكلمات المنشورة</div>
                      <div class="hp-wire-item-title">${totalWords.toLocaleString('ar-SA')} كلمة</div>
                    </div>
                  `
                  : ''
              }
            </div>
          </div>

          ${renderOtherWritersPanelHtml(otherWriters, brandName)}
        </aside>
      </div>
    </div>
  `;

  // البيانات المهيكلة الرسمية لصفحات الملف الشخصي للمؤلفين (ProfilePage + Person)
  const profileJsonLd = {
    '@type': 'ProfilePage',
    '@id': `${baseProfileUrl}#profilepage`,
    url: canonicalUrl,
    name: `${writer.displayName} | ${brandName}`,
    inLanguage: 'ar',
    isPartOf: { '@id': `${origin}/#website` },
    ...(writer.updatedAtMs
      ? { dateModified: new Date(writer.updatedAtMs).toISOString() }
      : {}),
    mainEntity: {
      '@type': 'Person',
      '@id': `${baseProfileUrl}#person`,
      name: writer.displayName,
      jobTitle: writer.jobTitle,
      url: baseProfileUrl,
      ...(writer.bio ? { description: writer.bio } : {}),
      ...(hasPhoto ? { image: writer.photoUrl } : {}),
      worksFor: { '@id': `${origin}/#organization` },
    },
  };

  const extraJsonLd = [profileJsonLd];
  if (pagePosts.length > 0) {
    extraJsonLd.push({
      '@type': 'ItemList',
      name: `مواد ${writer.displayName}`,
      itemListElement: pagePosts.map((p, idx) => ({
        '@type': 'ListItem',
        position: startIdx + idx + 1,
        url: buildAbsoluteUrl(origin, p.path),
        name: p.title,
      })),
    });
  }

  const pageTitle =
    currentPage > 1
      ? `${writer.displayName} — صفحة ${currentPage}`
      : `${writer.displayName} — ${writer.jobTitle}`;

  const html = renderHtmlDocument({
    settings,
    origin,
    path: canonicalPath,
    title: pageTitle,
    description:
      writer.bio ||
      `صفحة الكاتب والصحفي ${writer.displayName} (${writer.jobTitle}) وأرشيف مقالاته وتقاريره على منصة ${brandName}.`,
    ogType: 'profile',
    ogImage: hasPhoto ? writer.photoUrl : latestPost?.coverImageUrl || '',
    ogImageAlt: writer.displayName,
    breadcrumbs: [
      { name: 'الرئيسية', path: '/' },
      { name: `أقلام ${brandName}`, path: '/writers' },
      { name: writer.displayName, path: writer.path },
    ],
    extraJsonLd,
    noindex: Boolean(validSectionFilter),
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

// === END OF functions/writer/[[path]].js ===
