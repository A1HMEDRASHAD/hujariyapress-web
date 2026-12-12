// =============================================================================
// فهرس وغرف التغطيات الحية المباشرة — موقع «حجرية برس» (Cloudflare Pages Edge SSR)
// /live -> فهرس التغطيات الجارية والأرشيف
// /live/{id} -> غرفة البث الحي مع LiveBlogPosting JSON-LD والتحديث التلقائي الصامت
// =============================================================================

import {
  CACHE_TTLS,
  SITE_DEFAULTS,
  buildAbsoluteUrl,
  resolveRuntimeConfig,
} from '../_lib/config.js';
import {
  escapeHtmlBasic,
  getLiveCoverageDetail,
  getPublicLiveCoverages,
  getPublicSiteSettings,
  getPublishedPosts,
} from '../_lib/data.js';
import {
  createHtmlResponse,
  formatArabicDate,
  formatRelativeArabicTime,
  renderHtmlDocument,
  renderMaintenancePage,
  renderNotFoundPage,
  renderPostCard,
  svgIcon,
} from '../_lib/layout.js';

function safeDecode(raw = '') {
  try {
    return decodeURIComponent(String(raw || '')).trim();
  } catch {
    return String(raw || '').trim();
  }
}

function getLiveStatusMeta(status = '') {
  if (status === 'live') {
    return { label: 'بث حي ومستمر الآن', chipClass: 'is-breaking', isLive: true };
  }
  if (status === 'paused') {
    return { label: 'تغطية متوقفة مؤقتاً', chipClass: 'is-sponsor', isLive: false };
  }
  return { label: 'تغطية مكتملة — أرشيف', chipClass: 'is-section', isLive: false };
}

function renderLiveCoverageCard(live) {
  const statusMeta = getLiveStatusMeta(live.status);
  const hasCover = Boolean(live.coverImageUrl && /^https?:\/\//i.test(live.coverImageUrl));

  return `
    <article class="hp-card">
      ${
        hasCover
          ? `
            <a class="hp-card-media" href="${escapeHtmlBasic(live.path)}" tabindex="-1" aria-hidden="true">
              <img
                src="${escapeHtmlBasic(live.coverImageUrl)}"
                alt="${escapeHtmlBasic(live.title)}"
                loading="lazy"
                decoding="async"
              >
              ${statusMeta.isLive ? '<span class="hp-media-flag">مباشر</span>' : ''}
            </a>
          `
          : ''
      }
      <div class="hp-card-body">
        <div class="hp-card-chips">
          <span class="hp-chip ${statusMeta.chipClass}">${escapeHtmlBasic(statusMeta.label)}</span>
          <span class="hp-chip is-section">${escapeHtmlBasic(live.sectionName)}</span>
        </div>
        <h3 class="hp-card-title">
          <a href="${escapeHtmlBasic(live.path)}">${escapeHtmlBasic(live.title)}</a>
        </h3>
        ${
          live.summary
            ? `<p class="hp-card-excerpt">${escapeHtmlBasic(live.summary)}</p>`
            : ''
        }
        <div class="hp-card-meta">
          <time datetime="${escapeHtmlBasic(live.updatedAtIso)}">
            ${svgIcon('clock', 'hp-ico hp-ico-xs')}
            <span>آخر تحديث: ${escapeHtmlBasic(formatRelativeArabicTime(live.updatedAtMs))}</span>
          </time>
        </div>
      </div>
    </article>
  `;
}

// =============================================================================
// 1. عرض فهرس التغطيات الحية (/live)
// =============================================================================

async function handleLiveIndex({ settings, origin, liveList, breakingPosts, method }) {
  const brandName = settings.branding?.brandName || SITE_DEFAULTS.brandName;
  const activeLives = liveList.filter((l) => l.isLiveNow);
  const archivedLives = liveList.filter((l) => !l.isLiveNow);

  const contentHtml = `
    <div class="hp-container">
      <nav class="hp-breadcrumb" aria-label="مسار التنقل">
        <a href="/">الرئيسية</a>
        ${svgIcon('chevron-left', 'hp-ico hp-ico-xs')}
        <span>التغطيات الحية</span>
      </nav>

      <header class="hp-page-hero">
        <div class="hp-card-chips">
          <span class="hp-chip ${activeLives.length > 0 ? 'is-breaking' : 'is-section'}">
            ${activeLives.length > 0 ? `${activeLives.length} تغطية نشطة الآن` : 'غرفة البث الإخباري'}
          </span>
        </div>
        <h1>التغطيات الحية المباشرة</h1>
        <p>متابعة ميدانية لحظة بلحظة لأبرز التطورات والأحداث العاجلة بتحديث مستمر من غرفة أخبار ${escapeHtmlBasic(
          brandName
        )}.</p>
      </header>

      <div class="hp-home-stack">
        ${
          activeLives.length > 0
            ? `
              <section class="hp-section-block" aria-label="التغطيات المباشرة الآن">
                <div class="hp-section-head">
                  <h2 class="hp-section-title">
                    ${svgIcon('radio', 'hp-ico')}
                    <span>مباشر الآن</span>
                  </h2>
                </div>
                <div class="hp-grid-3">
                  ${activeLives.map(renderLiveCoverageCard).join('')}
                </div>
              </section>
            `
            : ''
        }

        ${
          archivedLives.length > 0
            ? `
              <section class="hp-section-block" aria-label="أرشيف التغطيات الحية">
                <div class="hp-section-head">
                  <h2 class="hp-section-title">
                    ${svgIcon('clock', 'hp-ico')}
                    <span>أرشيف التغطيات السابقة</span>
                  </h2>
                </div>
                <div class="hp-grid-3">
                  ${archivedLives.map(renderLiveCoverageCard).join('')}
                </div>
              </section>
            `
            : ''
        }

        ${
          liveList.length === 0
            ? `
              <section class="hp-empty-box">
                <span class="hp-state-icon">${svgIcon('radio', 'hp-ico hp-ico-lg')}</span>
                <h2>لا توجد تغطيات حية منشورة حالياً</h2>
                <p>عند فتح أي تغطية ميدانية مباشرة من استوديو التحرير ستظهر هنا وفي صدارة الصفحة الرئيسية تلقائياً.</p>
                <a class="hp-btn-primary" href="/">العودة إلى الرئيسية</a>
              </section>
            `
            : ''
        }
      </div>
    </div>
  `;

  const canonicalUrl = buildAbsoluteUrl(origin, '/live');
  const html = renderHtmlDocument({
    settings,
    origin,
    path: '/live',
    title: 'التغطيات الحية المباشرة',
    description: `متابعة حية ومباشرة لأهم الأحداث والتطورات في ${brandName}.`,
    ogType: 'website',
    ogImage: liveList[0]?.coverImageUrl || '',
    breadcrumbs: [
      { name: 'الرئيسية', path: '/' },
      { name: 'التغطيات الحية', path: '/live' },
    ],
    extraJsonLd: [
      {
        '@type': 'CollectionPage',
        '@id': `${canonicalUrl}#collection`,
        url: canonicalUrl,
        name: `التغطيات الحية | ${brandName}`,
        inLanguage: 'ar',
        isPartOf: { '@id': `${origin}/#website` },
      },
    ],
    currentNav: 'live',
    activeLiveCount: activeLives.length,
    breakingPosts,
    contentHtml,
  });

  return createHtmlResponse(html, {
    status: 200,
    ttlSeconds: CACHE_TTLS.LIVE,
    method,
  });
}

// =============================================================================
// 2. عرض غرفة التغطية الحية المفردة (/live/{id}) مع LiveBlogPosting JSON-LD
// =============================================================================

function renderLiveEntryHtml(update) {
  const hasImg = Boolean(update.imageUrl && /^https?:\/\//i.test(update.imageUrl));

  return `
    <article
      class="hp-live-entry ${update.isKeyEvent ? 'is-key-event' : ''}"
      id="update-${escapeHtmlBasic(update.id)}"
    >
      <div class="hp-card-meta" style="padding-top:0;margin-top:0;">
        ${
          update.isKeyEvent
            ? '<span class="hp-chip is-breaking">تطور محوري</span>'
            : '<span class="hp-chip is-section">تحديث</span>'
        }
        <time datetime="${escapeHtmlBasic(update.createdAtIso)}">
          ${svgIcon('clock', 'hp-ico hp-ico-xs')}
          <span>${escapeHtmlBasic(formatArabicDate(update.createdAtMs, { includeTime: true }))}</span>
        </time>
        <span class="hp-meta-sep">•</span>
        <span>${escapeHtmlBasic(formatRelativeArabicTime(update.createdAtMs))}</span>
        ${
          update.sourceLabel
            ? `<span class="hp-meta-sep">•</span><span>المصدر: ${escapeHtmlBasic(
                update.sourceLabel
              )}</span>`
            : ''
        }
      </div>

      ${
        update.headline
          ? `<h3 style="font-family:var(--hp-font-heading);font-size:1.12rem;font-weight:800;line-height:1.45;">${escapeHtmlBasic(
              update.headline
            )}</h3>`
          : ''
      }

      ${
        update.bodyHtml
          ? `<div class="hp-article-content" style="font-size:0.98rem;line-height:1.85;">${update.bodyHtml}</div>`
          : ''
      }

      ${
        hasImg
          ? `
            <figure style="display:flex;flex-direction:column;gap:6px;">
              <img
                src="${escapeHtmlBasic(update.imageUrl)}"
                alt="${escapeHtmlBasic(update.imageCaption || update.headline || 'صورة من التغطية الحية')}"
                loading="lazy"
                decoding="async"
                style="border-radius:12px;max-height:460px;object-fit:cover;cursor:zoom-in;"
              >
              ${
                update.imageCaption
                  ? `<figcaption style="font-size:0.8rem;color:var(--hp-ink-muted);">${escapeHtmlBasic(
                      update.imageCaption
                    )}</figcaption>`
                  : ''
              }
            </figure>
          `
          : ''
      }
    </article>
  `;
}

async function handleLiveDetail({
  runtime,
  settings,
  origin,
  liveId,
  liveList,
  allPosts,
  breakingPosts,
  isPoll,
  method,
  waitUntil,
}) {
  const coverage = await getLiveCoverageDetail(runtime, liveId, { waitUntil });
  if (!coverage) {
    return renderNotFoundPage({
      settings,
      origin,
      title: 'التغطية الحية غير موجودة',
      message: 'تعذّر العثور على غرفة التغطية المطلوبة؛ يمكنك متابعة التغطيات المتاحة الآن.',
    });
  }

  const statusMeta = getLiveStatusMeta(coverage.status);
  const activeLives = liveList.filter((l) => l.isLiveNow);
  const brandName = settings.branding?.brandName || SITE_DEFAULTS.brandName;
  const canonicalUrl = buildAbsoluteUrl(origin, coverage.path);
  const keyEvents = coverage.updates.filter((u) => u.isKeyEvent).slice(0, 10);
  const linkedPosts = allPosts.filter((p) => p.liveCoverageId === coverage.id).slice(0, 4);
  const liveSig = `${coverage.updates.length}:${coverage.updates[0]?.id || ''}:${coverage.updatedAtMs}`;
  const hasCover = Boolean(coverage.coverImageUrl && /^https?:\/\//i.test(coverage.coverImageUrl));

  const contentHtml = `
    <div class="hp-container">
      <nav class="hp-breadcrumb" aria-label="مسار التنقل">
        <a href="/">الرئيسية</a>
        ${svgIcon('chevron-left', 'hp-ico hp-ico-xs')}
        <a href="/live">التغطيات الحية</a>
        ${svgIcon('chevron-left', 'hp-ico hp-ico-xs')}
        <span>${escapeHtmlBasic(coverage.title)}</span>
      </nav>

      <header class="hp-page-hero">
        <div class="hp-card-chips">
          <span class="hp-chip ${statusMeta.chipClass}">
            ${statusMeta.isLive ? '<span class="hp-live-dot" style="margin-inline-end:6px;"></span>' : ''}
            ${escapeHtmlBasic(statusMeta.label)}
          </span>
          <span class="hp-chip is-section">${escapeHtmlBasic(coverage.sectionName)}</span>
          <span class="hp-chip" style="background:#ffffff;color:var(--hp-ink-muted);">
            <span data-hp-live-count>${coverage.updatesCount}</span> تحديث
          </span>
        </div>

        <h1>${escapeHtmlBasic(coverage.title)}</h1>
        ${coverage.summary ? `<p>${escapeHtmlBasic(coverage.summary)}</p>` : ''}

        <div class="hp-article-byline" style="border-bottom:0;padding-bottom:0;">
          <div class="hp-byline-group">
            <span>بدأت: ${escapeHtmlBasic(formatArabicDate(coverage.createdAtMs, { includeTime: true }))}</span>
            <span class="hp-meta-sep">•</span>
            <span>آخر تحديث: ${escapeHtmlBasic(formatRelativeArabicTime(coverage.updatedAtMs))}</span>
            ${
              statusMeta.isLive
                ? '<span class="hp-meta-sep">•</span><span style="color:var(--hp-crimson);font-weight:800;">تتحدّث الصفحة تلقائياً</span>'
                : ''
            }
          </div>

          <div class="hp-share-bar">
            <button
              type="button"
              class="hp-share-btn"
              data-hp-share
              data-share-url="${escapeHtmlBasic(canonicalUrl)}"
              data-share-title="${escapeHtmlBasic(coverage.title)}"
            >
              ${svgIcon('share', 'hp-ico hp-ico-xs')}
              <span>مشاركة التغطية</span>
            </button>
            <button
              type="button"
              class="hp-share-btn"
              data-hp-copy-url="${escapeHtmlBasic(canonicalUrl)}"
            >
              ${svgIcon('copy', 'hp-ico hp-ico-xs')}
              <span>نسخ الرابط</span>
            </button>
          </div>
        </div>
      </header>

      <div class="hp-article-shell" style="margin-top:22px;">
        <div style="display:flex;flex-direction:column;gap:18px;">
          ${
            hasCover
              ? `
                <figure class="hp-article-hero-figure">
                  <img
                    src="${escapeHtmlBasic(coverage.coverImageUrl)}"
                    alt="${escapeHtmlBasic(coverage.title)}"
                    loading="eager"
                    decoding="async"
                    fetchpriority="high"
                  >
                </figure>
              `
              : ''
          }

          <section
            class="hp-live-feed"
            data-hp-live-feed
            data-hp-live-active="${statusMeta.isLive ? 'true' : 'false'}"
            data-hp-live-sig="${escapeHtmlBasic(liveSig)}"
            aria-label="سجل التحديثات المباشرة"
          >
            ${
              coverage.updates.length === 0
                ? `
                  <div class="hp-empty-box">
                    <span class="hp-state-icon">${svgIcon('radio', 'hp-ico hp-ico-lg')}</span>
                    <h2>التغطية مفتوحة بانتظار أول تحديث ميداني</h2>
                    <p>ستظهر التحديثات هنا تلقائياً فور إرسالها من غرفة الأخبار.</p>
                  </div>
                `
                : coverage.updates.map(renderLiveEntryHtml).join('')
            }
          </section>
        </div>

        <aside class="hp-article-aside" aria-label="الأحداث المحورية">
          <div class="hp-wire-panel">
            <div class="hp-wire-head">
              <h2 class="hp-wire-title">
                ${svgIcon('zap', 'hp-ico hp-ico-sm')}
                <span>أبرز التطورات</span>
              </h2>
            </div>
            <div class="hp-wire-list">
              ${
                keyEvents.length > 0
                  ? keyEvents
                      .map(
                        (ev) => `
                          <a class="hp-wire-item" href="#update-${escapeHtmlBasic(ev.id)}">
                            <div class="hp-wire-item-top">
                              <span class="hp-wire-item-sec">محوري</span>
                              <span class="hp-meta-sep">•</span>
                              <time datetime="${escapeHtmlBasic(ev.createdAtIso)}">${escapeHtmlBasic(
                                formatRelativeArabicTime(ev.createdAtMs)
                              )}</time>
                            </div>
                            <div class="hp-wire-item-title">${escapeHtmlBasic(
                              ev.headline || ev.bodyText.slice(0, 110)
                            )}</div>
                          </a>
                        `
                      )
                      .join('')
                  : `
                    <div class="hp-wire-item">
                      <div class="hp-wire-item-top">متابعة لحظية</div>
                      <div class="hp-wire-item-title" style="font-weight:500;color:var(--hp-ink-muted);">
                        تُبرز هنا أهم التطورات العاجلة والمحورية فور تثبيتها ضمن التغطية.
                      </div>
                    </div>
                  `
              }
            </div>
          </div>
        </aside>
      </div>

      ${
        linkedPosts.length > 0
          ? `
            <section class="hp-section-block" style="margin-top:34px;" aria-label="تقارير مرتبطة بالتغطية">
              <div class="hp-section-head">
                <h2 class="hp-section-title">
                  ${svgIcon('book-open', 'hp-ico')}
                  <span>تقارير ومواد مرتبطة بالتغطية</span>
                </h2>
              </div>
              <div class="hp-grid-4">
                ${linkedPosts
                  .map((p) => renderPostCard(p, { variant: 'standard', showExcerpt: false }))
                  .join('')}
              </div>
            </section>
          `
          : ''
      }
    </div>
  `;

  // البيانات المهيكلة الرسمية من Google Search لغرف التغطية الحية (LiveBlogPosting)
  const liveBlogJsonLd = {
    '@type': 'LiveBlogPosting',
    '@id': `${canonicalUrl}#liveblog`,
    mainEntityOfPage: { '@type': 'WebPage', '@id': canonicalUrl },
    headline: coverage.title,
    description: coverage.summary || coverage.title,
    image: [
      hasCover ? coverage.coverImageUrl : buildAbsoluteUrl(origin, SITE_DEFAULTS.defaultOgImagePath),
    ],
    datePublished: coverage.createdAtIso,
    dateModified: coverage.updatedAtIso,
    coverageStartTime: coverage.createdAtIso,
    ...(!statusMeta.isLive ? { coverageEndTime: coverage.updatedAtIso } : {}),
    inLanguage: 'ar',
    publisher: { '@id': `${origin}/#organization` },
    author: { '@id': `${origin}/#organization` },
    liveBlogUpdate: coverage.updates.slice(0, 20).map((u) => ({
      '@type': 'BlogPosting',
      headline: u.headline || u.bodyText.slice(0, 100) || coverage.title,
      articleBody: u.bodyText,
      datePublished: u.createdAtIso,
      dateModified: u.createdAtIso,
      url: `${canonicalUrl}#update-${u.id}`,
      ...(u.imageUrl && /^https?:\/\//i.test(u.imageUrl) ? { image: [u.imageUrl] } : {}),
    })),
  };

  const html = renderHtmlDocument({
    settings,
    origin,
    path: coverage.path,
    title: `${statusMeta.isLive ? 'مباشر: ' : ''}${coverage.title}`,
    description: coverage.summary || `تغطية حية ومباشرة: ${coverage.title} على ${brandName}.`,
    ogType: 'article',
    ogImage: hasCover ? coverage.coverImageUrl : '',
    ogImageAlt: coverage.title,
    articleMeta: {
      publishedTime: coverage.createdAtIso,
      modifiedTime: coverage.updatedAtIso,
      section: coverage.sectionName,
    },
    breadcrumbs: [
      { name: 'الرئيسية', path: '/' },
      { name: 'التغطيات الحية', path: '/live' },
      { name: coverage.title, path: coverage.path },
    ],
    extraJsonLd: [liveBlogJsonLd],
    currentNav: 'live',
    activeLiveCount: activeLives.length,
    breakingPosts,
    contentHtml,
  });

  return createHtmlResponse(html, {
    status: 200,
    ttlSeconds: isPoll ? 0 : CACHE_TTLS.LIVE,
    method,
  });
}

// =============================================================================
// 3. الموزّع الرئيسي لمسار /live و /live/{id}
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

  const rawParams = context.params?.path;
  const segments = Array.isArray(rawParams)
    ? rawParams.filter(Boolean)
    : typeof rawParams === 'string' && rawParams
    ? [rawParams]
    : [];

  const reqUrl = new URL(context.request.url);
  const isPoll = reqUrl.searchParams.has('_live_poll');

  const [liveList, allPosts] = await Promise.all([
    getPublicLiveCoverages(runtime, { limit: 30, waitUntil }),
    getPublishedPosts(runtime, {
      limit: 60,
      sections: settings.visibleSections,
      waitUntil,
      ttlSeconds: CACHE_TTLS.HOME_LIST,
    }),
  ]);

  const breakingPosts = allPosts.filter((p) => p.isBreaking).slice(0, 8);

  if (segments.length === 0) {
    return handleLiveIndex({ settings, origin, liveList, breakingPosts, method });
  }

  const liveId = safeDecode(segments[0]);
  return handleLiveDetail({
    runtime,
    settings,
    origin,
    liveId,
    liveList,
    allPosts,
    breakingPosts,
    isPoll,
    method,
    waitUntil,
  });
}

// === END OF functions/live/[[path]].js ===
