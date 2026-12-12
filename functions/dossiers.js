// =============================================================================
// فهرس «ملفات القضايا الحية» — موقع «حجرية برس» (Cloudflare Pages Edge SSR)
// المسار: /dossiers مع دعم التصفية (?status=active|closed و ?section=)
// يعرض الملف المتصدر، عدد التقارير المرتبطة بكل ملف، وأبرز الحقائق مع JSON-LD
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
  getPublishedPosts,
} from './_lib/data.js';
import {
  createHtmlResponse,
  formatArabicDate,
  formatRelativeArabicTime,
  renderAdSlot,
  renderHtmlDocument,
  renderMaintenancePage,
  svgIcon,
} from './_lib/layout.js';

function safeDecode(raw = '') {
  try {
    return decodeURIComponent(String(raw || '')).trim();
  } catch {
    return String(raw || '').trim();
  }
}

function isDossierActiveStatus(status = '') {
  const s = String(status || '').trim().toLowerCase();
  return !['closed', 'completed', 'ended', 'resolved'].includes(s);
}

function getDossierStatusMeta(status = '') {
  if (isDossierActiveStatus(status)) {
    return { label: 'ملف نشط ومتابع', chipClass: 'is-breaking', isActive: true };
  }
  return { label: 'ملف مكتمل — أرشيف', chipClass: 'is-section', isActive: false };
}

function formatPostsCountAr(count = 0) {
  const n = Math.max(0, Number(count) || 0);
  if (n === 0) return 'ملف قيد التوثيق';
  if (n === 1) return 'تقرير واحد';
  if (n === 2) return 'تقريران';
  if (n >= 3 && n <= 10) return `${n} تقارير ومواد`;
  return `${n} تقريراً ومادة`;
}

function buildDossiersFilterUrl({ status = '', section = '' } = {}) {
  const params = new URLSearchParams();
  if (status) params.set('status', status);
  if (section) params.set('section', section);
  const qs = params.toString();
  return qs ? `/dossiers?${qs}` : '/dossiers';
}

// =============================================================================
// 1. مكونات عرض البطاقة المتصدرة وبطاقات الشبكة
// =============================================================================

function renderLeadDossierHtml(dossier, linkedCount) {
  if (!dossier) return '';
  const statusMeta = getDossierStatusMeta(dossier.status);
  const hasCover = Boolean(dossier.coverImageUrl && /^https?:\/\//i.test(dossier.coverImageUrl));
  const factsPreview = Array.isArray(dossier.keyFacts) ? dossier.keyFacts.slice(0, 3) : [];

  return `
    <article class="hp-card is-horizontal" style="border-color:var(--hp-border-rose);box-shadow:var(--hp-shadow-sm);">
      <a
        class="hp-card-media"
        style="width:min(46%,440px);background:linear-gradient(135deg,#211018,#881337);"
        href="${escapeHtmlBasic(dossier.path)}"
        tabindex="-1"
        aria-hidden="true"
      >
        ${
          hasCover
            ? `
              <img
                src="${escapeHtmlBasic(dossier.coverImageUrl)}"
                alt="${escapeHtmlBasic(dossier.title)}"
                loading="eager"
                decoding="async"
                fetchpriority="high"
              >
            `
            : `
              <div style="width:100%;height:100%;min-height:220px;display:flex;align-items:center;justify-content:center;color:rgba(255,255,255,0.85);">
                ${svgIcon('folder', 'hp-ico hp-ico-lg')}
              </div>
            `
        }
        ${statusMeta.isActive ? '<span class="hp-media-flag">ملف متابع</span>' : ''}
      </a>

      <div class="hp-card-body" style="padding:22px 24px;justify-content:center;gap:12px;">
        <div class="hp-card-chips">
          <span class="hp-chip ${statusMeta.chipClass}">${escapeHtmlBasic(statusMeta.label)}</span>
          <span class="hp-chip is-section">${escapeHtmlBasic(dossier.sectionName)}</span>
          <span class="hp-chip" style="background:var(--hp-bg);color:var(--hp-ink-2);">
            ${escapeHtmlBasic(formatPostsCountAr(linkedCount))}
          </span>
        </div>

        <h2 class="hp-lead-title" style="font-size:clamp(1.24rem,2.2vw,1.65rem);">
          <a href="${escapeHtmlBasic(dossier.path)}">${escapeHtmlBasic(dossier.title)}</a>
        </h2>

        ${
          dossier.summary
            ? `<p class="hp-lead-excerpt" style="font-size:0.95rem;">${escapeHtmlBasic(
                dossier.summary
              )}</p>`
            : ''
        }

        ${
          factsPreview.length > 0
            ? `
              <ul style="padding-inline-start:18px;display:flex;flex-direction:column;gap:4px;font-size:0.86rem;color:var(--hp-ink-2);">
                ${factsPreview.map((fact) => `<li>${escapeHtmlBasic(fact)}</li>`).join('')}
              </ul>
            `
            : ''
        }

        <div class="hp-card-meta" style="justify-content:space-between;padding-top:10px;border-top:1px solid var(--hp-border);">
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <time datetime="${escapeHtmlBasic(dossier.updatedAtIso)}">
              ${svgIcon('clock', 'hp-ico hp-ico-xs')}
              <span>آخر تحديث: ${escapeHtmlBasic(formatRelativeArabicTime(dossier.updatedAtMs))}</span>
            </time>
            <span class="hp-meta-sep">•</span>
            <span>فُتح في ${escapeHtmlBasic(formatArabicDate(dossier.createdAtMs))}</span>
          </div>

          <a class="hp-btn-primary" style="height:38px;padding:0 16px;font-size:0.82rem;" href="${escapeHtmlBasic(
            dossier.path
          )}">
            <span>فتح الملف الكامل</span>
            ${svgIcon('arrow-left', 'hp-ico hp-ico-xs')}
          </a>
        </div>
      </div>
    </article>
  `;
}

function renderDossierGridCard(dossier, linkedCount) {
  const statusMeta = getDossierStatusMeta(dossier.status);
  const hasCover = Boolean(dossier.coverImageUrl && /^https?:\/\//i.test(dossier.coverImageUrl));

  return `
    <article class="hp-dossier-card">
      <a class="hp-dossier-media" href="${escapeHtmlBasic(dossier.path)}" tabindex="-1" aria-hidden="true">
        ${
          hasCover
            ? `
              <img
                src="${escapeHtmlBasic(dossier.coverImageUrl)}"
                alt="${escapeHtmlBasic(dossier.title)}"
                loading="lazy"
                decoding="async"
              >
            `
            : `
              <div style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;color:rgba(255,255,255,0.8);">
                ${svgIcon('folder', 'hp-ico hp-ico-lg')}
              </div>
            `
        }
      </a>

      <div class="hp-dossier-body" style="flex:1;padding:16px;gap:9px;">
        <div class="hp-card-chips">
          <span class="hp-chip ${statusMeta.chipClass}">${escapeHtmlBasic(statusMeta.label)}</span>
          <span class="hp-chip is-section">${escapeHtmlBasic(dossier.sectionName)}</span>
        </div>

        <h3 class="hp-dossier-title" style="font-size:1.05rem;">
          <a href="${escapeHtmlBasic(dossier.path)}">${escapeHtmlBasic(dossier.title)}</a>
        </h3>

        ${
          dossier.summary
            ? `<p class="hp-dossier-summary" style="-webkit-line-clamp:3;">${escapeHtmlBasic(
                dossier.summary
              )}</p>`
            : ''
        }

        <div class="hp-card-meta" style="padding-top:8px;border-top:1px solid var(--hp-border);justify-content:space-between;">
          <span>${escapeHtmlBasic(formatPostsCountAr(linkedCount))}</span>
          <time datetime="${escapeHtmlBasic(dossier.updatedAtIso)}">
            ${svgIcon('clock', 'hp-ico hp-ico-xs')}
            <span>${escapeHtmlBasic(formatRelativeArabicTime(dossier.updatedAtMs))}</span>
          </time>
        </div>
      </div>
    </article>
  `;
}

// =============================================================================
// 2. معالج الطلب الرئيسي (GET / HEAD)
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

  const [dossiers, allPosts, liveList] = await Promise.all([
    getPublicDossiers(runtime, { limit: 60, waitUntil }),
    getPublishedPosts(runtime, {
      limit: 220,
      sections: settings.visibleSections,
      waitUntil,
      ttlSeconds: CACHE_TTLS.HOME_LIST,
    }),
    getPublicLiveCoverages(runtime, { limit: 12, waitUntil }),
  ]);

  // حساب عدد التقارير المنشورة المرتبطة بكل ملف قضية
  const postsCountByDossier = new Map();
  for (const post of allPosts) {
    if (!post.dossierId) continue;
    postsCountByDossier.set(
      post.dossierId,
      (postsCountByDossier.get(post.dossierId) || 0) + 1
    );
  }

  const reqUrl = new URL(context.request.url);
  const statusFilterRaw = safeDecode(reqUrl.searchParams.get('status') || '').toLowerCase();
  const statusFilter =
    statusFilterRaw === 'active' || statusFilterRaw === 'closed' ? statusFilterRaw : '';
  const sectionFilter = safeDecode(reqUrl.searchParams.get('section') || '');

  // جمع الأقسام الموجودة فعلياً في ملفات القضايا
  const sectionMap = new Map();
  for (const d of dossiers) {
    if (d.sectionId && d.sectionName) {
      sectionMap.set(d.sectionId, d.sectionName);
    }
  }

  const filteredDossiers = dossiers.filter((d) => {
    const active = isDossierActiveStatus(d.status);
    if (statusFilter === 'active' && !active) return false;
    if (statusFilter === 'closed' && active) return false;
    if (sectionFilter && d.sectionId !== sectionFilter) return false;
    return true;
  });

  const activeDossiers = filteredDossiers.filter((d) => isDossierActiveStatus(d.status));
  const closedDossiers = filteredDossiers.filter((d) => !isDossierActiveStatus(d.status));

  const totalActiveCount = dossiers.filter((d) => isDossierActiveStatus(d.status)).length;
  const totalClosedCount = dossiers.length - totalActiveCount;

  const activeLives = liveList.filter((l) => l.isLiveNow);
  const breakingPosts = allPosts.filter((p) => p.isBreaking).slice(0, 8);
  const brandName = settings.branding?.brandName || SITE_DEFAULTS.brandName;

  // الملف المتصدر يظهر عند عدم وجود فلتر مقيد (أو ضمن النشطة)
  const leadDossier =
    statusFilter !== 'closed' && activeDossiers.length > 0
      ? activeDossiers[0]
      : filteredDossiers[0] || null;

  const remainingActive = leadDossier
    ? activeDossiers.filter((d) => d.id !== leadDossier.id)
    : activeDossiers;
  const remainingClosed = leadDossier
    ? closedDossiers.filter((d) => d.id !== leadDossier.id)
    : closedDossiers;

  const filterBarHtml =
    dossiers.length > 0
      ? `
        <div class="hp-search-suggestions" style="margin-top:8px;">
          <a
            class="hp-tag-pill"
            href="${escapeHtmlBasic(buildDossiersFilterUrl({ section: sectionFilter }))}"
            style="${!statusFilter ? 'background:var(--hp-crimson);color:#fff;border-color:transparent;' : ''}"
          >الكل (${dossiers.length})</a>
          <a
            class="hp-tag-pill"
            href="${escapeHtmlBasic(buildDossiersFilterUrl({ status: 'active', section: sectionFilter }))}"
            style="${statusFilter === 'active' ? 'background:var(--hp-crimson);color:#fff;border-color:transparent;' : ''}"
          >ملفات نشطة (${totalActiveCount})</a>
          ${
            totalClosedCount > 0
              ? `
                <a
                  class="hp-tag-pill"
                  href="${escapeHtmlBasic(buildDossiersFilterUrl({ status: 'closed', section: sectionFilter }))}"
                  style="${statusFilter === 'closed' ? 'background:var(--hp-crimson);color:#fff;border-color:transparent;' : ''}"
                >ملفات مكتملة (${totalClosedCount})</a>
              `
              : ''
          }
          ${
            sectionMap.size > 1
              ? Array.from(sectionMap.entries())
                  .map(
                    ([secId, secName]) => `
                      <a
                        class="hp-tag-pill"
                        href="${escapeHtmlBasic(
                          buildDossiersFilterUrl({
                            status: statusFilter,
                            section: sectionFilter === secId ? '' : secId,
                          })
                        )}"
                        style="${
                          sectionFilter === secId
                            ? 'background:var(--hp-ink);color:#fff;border-color:transparent;'
                            : ''
                        }"
                      >${escapeHtmlBasic(secName)}</a>
                    `
                  )
                  .join('')
              : ''
          }
        </div>
      `
      : '';

  const contentHtml = `
    <div class="hp-container">
      <nav class="hp-breadcrumb" aria-label="مسار التنقل">
        <a href="/">الرئيسية</a>
        ${svgIcon('chevron-left', 'hp-ico hp-ico-xs')}
        <span>ملفات القضايا الحية</span>
      </nav>

      <header class="hp-page-hero">
        <div class="hp-card-chips">
          <span class="hp-chip is-section">التحقيقات والملفات الممتدة</span>
          <span class="hp-chip" style="background:#ffffff;color:var(--hp-ink-muted);">${dossiers.length} ملف موثّق</span>
        </div>
        <h1>ملفات القضايا الحية</h1>
        <p>
          ملفات صحفية واستقصائية ممتدة تجمع الخط الزمني للأحداث، أبرز الوقائع الموثّقة، وكامل التقارير والأخبار المرتبطة بكل قضية في مكان واحد.
        </p>
        ${filterBarHtml}
      </header>

      <div class="hp-home-stack">
        ${renderAdSlot(settings.ads, 'header')}

        ${
          filteredDossiers.length === 0
            ? `
              <section class="hp-empty-box">
                <span class="hp-state-icon">${svgIcon('folder', 'hp-ico hp-ico-lg')}</span>
                <h2>لا توجد ملفات قضايا مطابقة حالياً</h2>
                <p>تُعرض هنا ملفات القضايا الحية والتحقيقات الاستقصائية فور فتحها ونشرها من غرفة الأخبار.</p>
                <div class="hp-state-actions">
                  ${
                    statusFilter || sectionFilter
                      ? '<a class="hp-btn-primary" href="/dossiers">عرض كل الملفات</a>'
                      : ''
                  }
                  <a class="hp-btn-soft" href="/">العودة إلى الرئيسية</a>
                </div>
              </section>
            `
            : `
              ${
                leadDossier
                  ? renderLeadDossierHtml(
                      leadDossier,
                      postsCountByDossier.get(leadDossier.id) || 0
                    )
                  : ''
              }

              ${
                remainingActive.length > 0
                  ? `
                    <section class="hp-section-block" aria-label="ملفات القضايا النشطة">
                      <div class="hp-section-head">
                        <h2 class="hp-section-title">
                          ${svgIcon('folder', 'hp-ico')}
                          <span>ملفات مفتوحة قيد المتابعة</span>
                        </h2>
                      </div>
                      <div class="hp-grid-3">
                        ${remainingActive
                          .map((d) =>
                            renderDossierGridCard(d, postsCountByDossier.get(d.id) || 0)
                          )
                          .join('')}
                      </div>
                    </section>
                  `
                  : ''
              }

              ${
                remainingClosed.length > 0
                  ? `
                    <section class="hp-section-block" aria-label="أرشيف الملفات المكتملة">
                      <div class="hp-section-head">
                        <h2 class="hp-section-title">
                          ${svgIcon('book-open', 'hp-ico')}
                          <span>أرشيف الملفات المكتملة</span>
                        </h2>
                      </div>
                      <div class="hp-grid-3">
                        ${remainingClosed
                          .map((d) =>
                            renderDossierGridCard(d, postsCountByDossier.get(d.id) || 0)
                          )
                          .join('')}
                      </div>
                    </section>
                  `
                  : ''
              }
            `
        }
      </div>
    </div>
  `;

  const canonicalPath = '/dossiers';
  const canonicalUrl = buildAbsoluteUrl(origin, canonicalPath);
  const hasFilters = Boolean(statusFilter || sectionFilter);

  const extraJsonLd = [
    {
      '@type': 'CollectionPage',
      '@id': `${canonicalUrl}#collection`,
      url: canonicalUrl,
      name: `ملفات القضايا الحية | ${brandName}`,
      description: `أرشيف ملفات القضايا الحية والتحقيقات الصحفية الممتدة في ${brandName}.`,
      inLanguage: 'ar',
      isPartOf: { '@id': `${origin}/#website` },
      mainEntity: {
        '@type': 'ItemList',
        itemListElement: dossiers.slice(0, 20).map((d, idx) => ({
          '@type': 'ListItem',
          position: idx + 1,
          url: buildAbsoluteUrl(origin, d.path),
          name: d.title,
        })),
      },
    },
  ];

  const html = renderHtmlDocument({
    settings,
    origin,
    path: canonicalPath,
    title: 'ملفات القضايا الحية',
    description: `ملفات استقصائية وتغطيات ممتدة موثّقة بالخط الزمني والتقارير الميدانية في ${brandName}.`,
    ogType: 'website',
    ogImage: leadDossier?.coverImageUrl || '',
    ogImageAlt: leadDossier?.title || `ملفات القضايا الحية | ${brandName}`,
    breadcrumbs: [
      { name: 'الرئيسية', path: '/' },
      { name: 'ملفات القضايا الحية', path: '/dossiers' },
    ],
    extraJsonLd,
    noindex: hasFilters,
    currentNav: 'dossiers',
    activeLiveCount: activeLives.length,
    breakingPosts,
    contentHtml,
  });

  return createHtmlResponse(html, {
    status: 200,
    ttlSeconds: CACHE_TTLS.DOSSIER,
    method,
  });
}

// === END OF functions/dossiers.js ===
