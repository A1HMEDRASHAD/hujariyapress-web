// =============================================================================
// الصفحة الرئيسية الإخبارية المؤسسية — موقع «حجرية برس» (Cloudflare Pages Edge SSR)
// شبكة متعددة المناطق: التغطيات الحية + الصدارة + النشرة السريعة + الأقسام
// + ملفات القضايا الحية + أقلام حجرية برس + JSON-LD CollectionPage/ItemList
// =============================================================================

import {
  CACHE_TTLS,
  SITE_DEFAULTS,
  buildAbsoluteUrl,
  resolveRuntimeConfig,
} from './_lib/config.js';
import {
  escapeHtmlBasic,
  getPublicDossiers,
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
// 1. أدوات مساعدة لاختيار مواد الصدارة وتنسيق الأحرف الأولى للكتّاب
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

function pickHomepageHeroSelection(posts = []) {
  if (!Array.isArray(posts) || posts.length === 0) {
    return { leadPost: null, subHeroPosts: [], usedIds: new Set() };
  }

  // أولوية الخبر الرئيسي: المثبّت أولاً ← المميّز المصوّر ← الأحدث المصوّر ← الأحدث مطلقاً
  const leadPost =
    posts.find((p) => p.isPinned && p.coverImageUrl) ||
    posts.find((p) => p.isPinned) ||
    posts.find((p) => p.isFeatured && p.coverImageUrl) ||
    posts.find((p) => p.coverImageUrl) ||
    posts[0];

  const usedIds = new Set([leadPost.id]);

  // الأخبار المحورية الأربعة أسفل الخبر الرئيسي
  const remaining = posts.filter((p) => !usedIds.has(p.id));
  const prioritized = [
    ...remaining.filter((p) => p.isPinned || p.isFeatured),
    ...remaining.filter((p) => !p.isPinned && !p.isFeatured),
  ];

  const subHeroPosts = [];
  for (const item of prioritized) {
    if (usedIds.has(item.id)) continue;
    subHeroPosts.push(item);
    usedIds.add(item.id);
    if (subHeroPosts.length >= 4) break;
  }

  return { leadPost, subHeroPosts, usedIds };
}

// =============================================================================
// 2. بناء مقاطع الصفحة الرئيسية (التغطيات الحية، الصدارة، الأقسام، القضايا، الأقلام)
// =============================================================================

function renderActiveLiveStrip(activeLives = []) {
  if (!Array.isArray(activeLives) || activeLives.length === 0) return '';

  return `
    <section class="hp-live-strip" aria-label="التغطيات الحية المباشرة الآن">
      <div class="hp-live-strip-head">
        <div class="hp-live-strip-title">
          <span class="hp-live-dot" aria-hidden="true"></span>
          <span>تغطيات حية مباشرة الآن</span>
        </div>
        <a class="hp-utility-link" href="/live">
          <span>كل التغطيات</span>
          ${svgIcon('arrow-left', 'hp-ico hp-ico-xs')}
        </a>
      </div>

      <div class="hp-live-strip-grid">
        ${activeLives
          .slice(0, 3)
          .map(
            (live) => `
              <a class="hp-live-card" href="${escapeHtmlBasic(live.path)}">
                <span class="hp-live-badge">
                  <span class="hp-live-dot" aria-hidden="true"></span>
                  <span>مباشر • ${escapeHtmlBasic(live.sectionName)}</span>
                </span>
                <div class="hp-live-card-title">${escapeHtmlBasic(live.title)}</div>
                <div class="hp-live-card-meta">
                  آخر تحديث: ${escapeHtmlBasic(formatRelativeArabicTime(live.updatedAtMs))}
                </div>
              </a>
            `
          )
          .join('')}
      </div>
    </section>
  `;
}

function renderHeroZone(leadPost, subHeroPosts, wirePosts) {
  if (!leadPost) return '';

  const hasCover = Boolean(
    leadPost.coverImageUrl && /^https?:\/\//i.test(leadPost.coverImageUrl)
  );

  const leadChips = [];
  if (leadPost.isBreaking) {
    leadChips.push('<span class="hp-chip is-breaking">عاجل</span>');
  }
  if (leadPost.isSponsored) {
    leadChips.push('<span class="hp-chip is-sponsor">إعلاني</span>');
  }
  leadChips.push(`<span class="hp-chip is-section">${escapeHtmlBasic(leadPost.sectionName)}</span>`);

  return `
    <section class="hp-hero-zone" aria-label="الأخبار الرئيسية">
      <div class="hp-hero-primary">
        <article class="hp-lead-card">
          ${
            hasCover
              ? `
                <a class="hp-lead-media" href="${escapeHtmlBasic(leadPost.path)}" tabindex="-1" aria-hidden="true">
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
          <div class="hp-lead-body">
            <div class="hp-card-chips">${leadChips.join('')}</div>
            <h1 class="hp-lead-title">
              <a href="${escapeHtmlBasic(leadPost.path)}">${escapeHtmlBasic(leadPost.title)}</a>
            </h1>
            ${
              leadPost.excerpt
                ? `<p class="hp-lead-excerpt">${escapeHtmlBasic(leadPost.excerpt)}</p>`
                : ''
            }
            <div class="hp-card-meta">
              <time datetime="${escapeHtmlBasic(leadPost.publishedAtIso)}">
                ${svgIcon('clock', 'hp-ico hp-ico-xs')}
                <span>${escapeHtmlBasic(formatRelativeArabicTime(leadPost.publishedAtMs))}</span>
              </time>
              <span class="hp-meta-sep">•</span>
              <span>${escapeHtmlBasic(leadPost.publicAuthorName)}</span>
              ${
                leadPost.governorateName
                  ? `<span class="hp-meta-sep">•</span><span>${escapeHtmlBasic(leadPost.governorateName)}</span>`
                  : ''
              }
            </div>
          </div>
        </article>

        ${
          subHeroPosts.length > 0
            ? `
              <div class="hp-hero-subgrid">
                ${subHeroPosts
                  .map((p) =>
                    renderPostCard(p, {
                      variant: 'standard',
                      showExcerpt: false,
                      eagerImg: false,
                    })
                  )
                  .join('')}
              </div>
            `
            : ''
        }
      </div>

      <aside class="hp-wire-panel" aria-label="آخر الأخبار">
        <div class="hp-wire-head">
          <h2 class="hp-wire-title">
            ${svgIcon('zap', 'hp-ico hp-ico-sm')}
            <span>آخر الأخبار</span>
          </h2>
          <a class="hp-section-more" href="/search">الأرشيف</a>
        </div>
        <div class="hp-wire-list">
          ${wirePosts
            .slice(0, 9)
            .map(
              (item) => `
                <a class="hp-wire-item" href="${escapeHtmlBasic(item.path)}">
                  <div class="hp-wire-item-top">
                    ${
                      item.isBreaking
                        ? '<span class="hp-chip is-breaking">عاجل</span>'
                        : `<span class="hp-wire-item-sec">${escapeHtmlBasic(item.sectionName)}</span>`
                    }
                    <span class="hp-meta-sep">•</span>
                    <time datetime="${escapeHtmlBasic(item.publishedAtIso)}">${escapeHtmlBasic(
                      formatRelativeArabicTime(item.publishedAtMs)
                    )}</time>
                  </div>
                  <div class="hp-wire-item-title">${escapeHtmlBasic(item.title)}</div>
                </a>
              `
            )
            .join('')}
        </div>
      </aside>
    </section>
  `;
}

function renderSectionBlocks(sections = [], allPosts = [], heroUsedIds = new Set()) {
  const blocks = [];
  const displayedSectionPostIds = new Set(heroUsedIds);

  for (const sec of sections) {
    const secPosts = allPosts.filter((p) => p.sectionId === sec.id);
    if (secPosts.length === 0) continue;

    // تفضيل الأخبار التي لم تظهر في الصدارة أولاً، ثم إكمال الصف من أحدث أخبار القسم
    const fresh = secPosts.filter((p) => !heroUsedIds.has(p.id));
    const chosen = [...fresh, ...secPosts.filter((p) => heroUsedIds.has(p.id))].slice(0, 3);

    for (const c of chosen) {
      displayedSectionPostIds.add(c.id);
    }

    blocks.push(`
      <section class="hp-section-block" aria-labelledby="sec-head-${escapeHtmlBasic(sec.id)}">
        <div class="hp-section-head">
          <h2 class="hp-section-title" id="sec-head-${escapeHtmlBasic(sec.id)}">
            <span>${escapeHtmlBasic(sec.name)}</span>
          </h2>
          <a class="hp-section-more" href="/section/${encodeURIComponent(sec.id)}">
            <span>المزيد من ${escapeHtmlBasic(sec.name)}</span>
            ${svgIcon('arrow-left', 'hp-ico hp-ico-xs')}
          </a>
        </div>
        <div class="hp-grid-3">
          ${chosen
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
    `);
  }

  // إضافة شبكة «أخبار أخرى» لأي منشورات إضافية لم تندرج ضمن الأقسام المعروضة
  const leftover = allPosts.filter((p) => !displayedSectionPostIds.has(p.id)).slice(0, 6);
  if (leftover.length > 0) {
    blocks.push(`
      <section class="hp-section-block" aria-label="المزيد من الأخبار والتقارير">
        <div class="hp-section-head">
          <h2 class="hp-section-title"><span>المزيد من الأخبار والتقارير</span></h2>
          <a class="hp-section-more" href="/search">
            <span>تصفح الأرشيف</span>
            ${svgIcon('arrow-left', 'hp-ico hp-ico-xs')}
          </a>
        </div>
        <div class="hp-grid-3">
          ${leftover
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
    `);
  }

  return blocks.join('\n');
}

function renderDossiersBand(dossiers = []) {
  if (!Array.isArray(dossiers) || dossiers.length === 0) return '';

  return `
    <section class="hp-dossiers-band" aria-label="ملفات القضايا الحية">
      <div class="hp-section-head">
        <h2 class="hp-section-title">
          ${svgIcon('folder', 'hp-ico')}
          <span>ملفات القضايا الحية</span>
        </h2>
        <a class="hp-section-more" href="/dossiers">
          <span>جميع الملفات</span>
          ${svgIcon('arrow-left', 'hp-ico hp-ico-xs')}
        </a>
      </div>

      <div class="hp-grid-3">
        ${dossiers
          .slice(0, 3)
          .map(
            (d) => `
              <a class="hp-dossier-card" href="${escapeHtmlBasic(d.path)}">
                <div class="hp-dossier-media">
                  ${
                    d.coverImageUrl && /^https?:\/\//i.test(d.coverImageUrl)
                      ? `<img src="${escapeHtmlBasic(d.coverImageUrl)}" alt="${escapeHtmlBasic(
                          d.title
                        )}" loading="lazy" decoding="async">`
                      : ''
                  }
                </div>
                <div class="hp-dossier-body">
                  <span class="hp-dossier-kicker">ملف قضية • ${escapeHtmlBasic(d.sectionName)}</span>
                  <h3 class="hp-dossier-title">${escapeHtmlBasic(d.title)}</h3>
                  ${
                    d.summary
                      ? `<p class="hp-dossier-summary">${escapeHtmlBasic(d.summary)}</p>`
                      : ''
                  }
                </div>
              </a>
            `
          )
          .join('')}
      </div>
    </section>
  `;
}

function renderWritersSection(writers = []) {
  if (!Array.isArray(writers) || writers.length === 0) return '';

  return `
    <section class="hp-section-block" aria-label="أقلام حجرية برس">
      <div class="hp-section-head">
        <h2 class="hp-section-title">
          ${svgIcon('feather', 'hp-ico')}
          <span>أقلام حجرية برس</span>
        </h2>
        <a class="hp-section-more" href="/writers">
          <span>جميع الكتّاب والمراسلين</span>
          ${svgIcon('arrow-left', 'hp-ico hp-ico-xs')}
        </a>
      </div>

      <div class="hp-writers-grid">
        ${writers
          .slice(0, 8)
          .map(
            (w) => `
              <a class="hp-writer-card" href="${escapeHtmlBasic(w.path)}">
                <span class="hp-writer-avatar">
                  ${
                    w.photoUrl && /^https?:\/\//i.test(w.photoUrl)
                      ? `<img src="${escapeHtmlBasic(w.photoUrl)}" alt="${escapeHtmlBasic(
                          w.displayName
                        )}" loading="lazy" decoding="async">`
                      : escapeHtmlBasic(getArabicInitials(w.displayName))
                  }
                </span>
                <div style="min-width:0;display:flex;flex-direction:column;gap:2px;">
                  <div class="hp-writer-name">${escapeHtmlBasic(w.displayName)}</div>
                  <div class="hp-writer-role">${escapeHtmlBasic(w.jobTitle)}</div>
                </div>
              </a>
            `
          )
          .join('')}
      </div>
    </section>
  `;
}

function renderEmptyLaunchState(brandName) {
  return `
    <div class="hp-state-wrap">
      <section class="hp-empty-box">
        <span class="hp-state-icon">${svgIcon('radio', 'hp-ico hp-ico-lg')}</span>
        <h1>مرحباً بك في ${escapeHtmlBasic(brandName)}</h1>
        <p>
          غرفة الأخبار جاهزة ومربوطة بالسحابة؛ ستظهر الأخبار والتقارير هنا فور نشر أول مادة من استوديو التحرير.
        </p>
      </section>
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

  const waitUntil =
    typeof context.waitUntil === 'function' ? (p) => context.waitUntil(p) : null;
  const runtime = resolveRuntimeConfig(context.env, context.request.url);
  const settings = await getPublicSiteSettings(runtime, waitUntil);
  const origin = settings.publicSite?.publicOrigin || runtime.siteOrigin;

  if (settings.publicSite?.maintenanceMode) {
    return renderMaintenancePage({ settings, origin });
  }

  const [posts, liveList, dossiers, writers] = await Promise.all([
    getPublishedPosts(runtime, {
      limit: 120,
      sections: settings.visibleSections,
      waitUntil,
      ttlSeconds: CACHE_TTLS.HOME_LIST,
    }),
    getPublicLiveCoverages(runtime, { limit: 12, waitUntil }),
    getPublicDossiers(runtime, { limit: 6, waitUntil }),
    getPublicWriters(runtime, { limit: 12, waitUntil }),
  ]);

  const activeLives = liveList.filter((l) => l.isLiveNow);
  const breakingPosts = posts.filter((p) => p.isBreaking).slice(0, 8);
  const { leadPost, subHeroPosts, usedIds } = pickHomepageHeroSelection(posts);

  const brandName = settings.branding?.brandName || SITE_DEFAULTS.brandName;

  const contentHtml =
    posts.length === 0
      ? `<div class="hp-container">${renderActiveLiveStrip(activeLives)}${renderEmptyLaunchState(brandName)}</div>`
      : `
        <div class="hp-container hp-home-stack">
          ${renderActiveLiveStrip(activeLives)}
          ${renderAdSlot(settings.ads, 'header')}
          ${renderHeroZone(leadPost, subHeroPosts, posts)}
          ${renderSectionBlocks(settings.visibleSections, posts, usedIds)}
          ${renderDossiersBand(dossiers)}
          ${renderWritersSection(writers)}
        </div>
      `;

  const extraJsonLd = [];
  if (posts.length > 0) {
    extraJsonLd.push({
      '@type': 'CollectionPage',
      '@id': `${origin}/#homepage`,
      url: `${origin}/`,
      name: `${brandName} — ${settings.branding?.tagline || SITE_DEFAULTS.tagline}`,
      inLanguage: 'ar',
      isPartOf: { '@id': `${origin}/#website` },
      mainEntity: {
        '@type': 'ItemList',
        itemListElement: posts.slice(0, 12).map((p, idx) => ({
          '@type': 'ListItem',
          position: idx + 1,
          url: buildAbsoluteUrl(origin, p.path),
          name: p.title,
        })),
      },
    });
  }

  const html = renderHtmlDocument({
    settings,
    origin,
    path: '/',
    title: '',
    description: SITE_DEFAULTS.description,
    ogType: 'website',
    ogImage: leadPost?.coverImageUrl || '',
    ogImageAlt: leadPost?.title || brandName,
    extraJsonLd,
    currentNav: 'home',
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

// === END OF functions/index.js ===
