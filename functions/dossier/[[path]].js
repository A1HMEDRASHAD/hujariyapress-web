// =============================================================================
// الصفحة التفصيلية لملف القضية الحيّة — موقع «حجرية برس» (Cloudflare Pages Edge SSR)
// المسار: /dossier/{id} — الخط الزمني العام + أبرز الوقائع + التقارير المرتبطة
// + فريق التحقيق المصرّح بظهوره + ملفات أخرى + JSON-LD CollectionPage/ItemList
// =============================================================================

import {
  CACHE_TTLS,
  SITE_DEFAULTS,
  buildAbsoluteUrl,
  resolveRuntimeConfig,
} from '../_lib/config.js';
import {
  escapeHtmlBasic,
  getDossierDetail,
  getPublicDossiers,
  getPublicLiveCoverages,
  getPublicSiteSettings,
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

// =============================================================================
// 1. أدوات مساعدة للمسار والحالة والأحرف الأولى
// =============================================================================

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

function getArabicInitials(name = '') {
  const parts = String(name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'ح';
  if (parts.length === 1) return parts[0].slice(0, 2);
  return `${parts[0][0] || ''}${parts[1][0] || ''}`;
}

function formatCountAr(count, singular, dual, plural3To10, plural11Plus) {
  const n = Math.max(0, Number(count) || 0);
  if (n === 1) return singular;
  if (n === 2) return dual;
  if (n >= 3 && n <= 10) return `${n} ${plural3To10}`;
  return `${n} ${plural11Plus}`;
}

// =============================================================================
// 2. مكونات صفحة ملف القضية (أبرز الوقائع، الخط الزمني، التقارير، الفريق)
// =============================================================================

function renderShareBarHtml(dossier, canonicalUrl) {
  const sharePayload = `${dossier.title}\n${canonicalUrl}`;
  const waUrl = `https://wa.me/?text=${encodeURIComponent(sharePayload)}`;
  const xUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(
    dossier.title
  )}&url=${encodeURIComponent(canonicalUrl)}`;

  return `
    <div class="hp-share-bar" aria-label="أدوات مشاركة الملف">
      <button
        type="button"
        class="hp-share-btn"
        data-hp-share
        data-share-url="${escapeHtmlBasic(canonicalUrl)}"
        data-share-title="${escapeHtmlBasic(dossier.title)}"
        data-share-text="${escapeHtmlBasic(dossier.summary || '')}"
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
        aria-label="نسخ رابط الملف"
      >
        ${svgIcon('copy', 'hp-ico hp-ico-xs')}
        <span>نسخ الرابط</span>
      </button>
    </div>
  `;
}

function renderKeyFactsHtml(keyFacts = []) {
  if (!Array.isArray(keyFacts) || keyFacts.length === 0) return '';

  return `
    <section
      id="dossier-facts"
      class="hp-article-card"
      style="padding:20px 22px;background:linear-gradient(160deg,#ffffff 0%,#fff7f8 100%);border-color:var(--hp-border-rose);"
      aria-label="أبرز الوقائع الموثّقة"
    >
      <div class="hp-section-head" style="padding-bottom:8px;">
        <h2 class="hp-section-title" style="font-size:1.08rem;">
          ${svgIcon('bookmark', 'hp-ico hp-ico-sm')}
          <span>أبرز الوقائع والنقاط المحورية</span>
        </h2>
      </div>
      <ol style="padding-inline-start:20px;display:flex;flex-direction:column;gap:10px;font-size:0.96rem;line-height:1.78;color:var(--hp-ink);">
        ${keyFacts
          .map(
            (fact) =>
              `<li style="padding-inline-start:4px;">${escapeHtmlBasic(fact)}</li>`
          )
          .join('')}
      </ol>
    </section>
  `;
}

function renderTimelineSectionHtml(timeline = []) {
  if (!Array.isArray(timeline) || timeline.length === 0) return '';

  return `
    <section id="dossier-timeline" class="hp-section-block" aria-label="الخط الزمني للأحداث">
      <div class="hp-section-head">
        <h2 class="hp-section-title">
          ${svgIcon('clock', 'hp-ico')}
          <span>الخط الزمني لتطورات القضية</span>
        </h2>
        <span class="hp-chip is-section">
          ${escapeHtmlBasic(formatCountAr(timeline.length, 'محطة واحدة', 'محطتان', 'محطات', 'محطة'))}
        </span>
      </div>

      <div class="hp-timeline">
        ${timeline
          .map((item, idx) => {
            const displayDate =
              item.dateLabel ||
              (item.dateMs ? formatArabicDate(item.dateMs) : '');
            return `
              <article
                class="hp-timeline-item"
                id="milestone-${escapeHtmlBasic(item.id)}"
                style="border-inline-start-color:${idx === 0 ? 'var(--hp-crimson)' : 'var(--hp-border-strong)'};"
              >
                ${
                  displayDate
                    ? `
                      <div class="hp-card-meta" style="padding-top:0;margin-top:0;">
                        <span class="hp-chip ${idx === 0 ? 'is-breaking' : 'is-section'}">
                          ${svgIcon('calendar', 'hp-ico hp-ico-xs')}
                          <span style="margin-inline-start:4px;">${escapeHtmlBasic(displayDate)}</span>
                        </span>
                        ${
                          item.dateIso
                            ? `<time datetime="${escapeHtmlBasic(item.dateIso)}" style="font-size:0.74rem;">${escapeHtmlBasic(
                                formatRelativeArabicTime(item.dateMs)
                              )}</time>`
                            : ''
                        }
                      </div>
                    `
                    : ''
                }
                ${
                  item.title
                    ? `<h3 style="font-family:var(--hp-font-heading);font-size:1.05rem;font-weight:800;line-height:1.48;color:var(--hp-ink);">${escapeHtmlBasic(
                        item.title
                      )}</h3>`
                    : ''
                }
                ${
                  item.summary
                    ? `<p style="font-size:0.94rem;color:var(--hp-ink-2);line-height:1.78;">${escapeHtmlBasic(
                        item.summary
                      )}</p>`
                    : ''
                }
              </article>
            `;
          })
          .join('')}
      </div>
    </section>
  `;
}

function renderLinkedPostsSectionHtml(posts = []) {
  return `
    <section id="dossier-reports" class="hp-section-block" aria-label="التقارير والأخبار المرتبطة بالملف">
      <div class="hp-section-head">
        <h2 class="hp-section-title">
          ${svgIcon('book-open', 'hp-ico')}
          <span>التقارير والأخبار المرتبطة بالملف</span>
        </h2>
        <span class="hp-chip is-section">
          ${escapeHtmlBasic(formatCountAr(posts.length, 'تقرير واحد', 'تقريران', 'تقارير', 'تقريراً'))}
        </span>
      </div>

      ${
        posts.length === 0
          ? `
            <div class="hp-empty-box" style="padding:26px 20px;">
              <p style="font-size:0.92rem;color:var(--hp-ink-muted);">
                لم تُربط مواد إخبارية منشورة بهذا الملف بعد؛ ستظهر هنا تلقائياً فور نشرها وربطها من غرفة الأخبار.
              </p>
            </div>
          `
          : `
            <div class="hp-grid-2">
              ${posts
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
      }
    </section>
  `;
}

function renderTeamPanelHtml(team = [], publicWriterIds = new Set()) {
  if (!Array.isArray(team) || team.length === 0) return '';

  return `
    <div id="dossier-team" class="hp-wire-panel">
      <div class="hp-wire-head">
        <h2 class="hp-wire-title">
          ${svgIcon('feather', 'hp-ico hp-ico-sm')}
          <span>فريق التحقيق والمتابعة</span>
        </h2>
      </div>
      <div class="hp-wire-list">
        ${team
          .map((member) => {
            const hasPublicProfile = Boolean(member.uid && publicWriterIds.has(member.uid));
            const inner = `
              <div style="display:flex;align-items:center;gap:11px;">
                <span class="hp-writer-avatar" style="width:42px;height:42px;border-radius:12px;font-size:0.9rem;">
                  ${
                    member.photoUrl && /^https?:\/\//i.test(member.photoUrl)
                      ? `<img src="${escapeHtmlBasic(member.photoUrl)}" alt="${escapeHtmlBasic(
                          member.displayName
                        )}" loading="lazy" decoding="async">`
                      : escapeHtmlBasic(getArabicInitials(member.displayName))
                  }
                </span>
                <div style="min-width:0;display:flex;flex-direction:column;gap:2px;">
                  <span class="hp-writer-name" style="font-size:0.88rem;">${escapeHtmlBasic(
                    member.displayName
                  )}</span>
                  <span class="hp-writer-role" style="font-size:0.74rem;">${escapeHtmlBasic(
                    member.roleLabel
                  )}</span>
                </div>
              </div>
            `;

            if (hasPublicProfile) {
              return `<a class="hp-wire-item" href="/writer/${encodeURIComponent(
                member.uid
              )}">${inner}</a>`;
            }
            return `<div class="hp-wire-item">${inner}</div>`;
          })
          .join('')}
      </div>
    </div>
  `;
}

function renderOtherDossiersAsideHtml(otherDossiers = []) {
  if (!Array.isArray(otherDossiers) || otherDossiers.length === 0) return '';

  return `
    <div class="hp-wire-panel">
      <div class="hp-wire-head">
        <h2 class="hp-wire-title">
          ${svgIcon('folder', 'hp-ico hp-ico-sm')}
          <span>ملفات قضايا أخرى</span>
        </h2>
        <a class="hp-section-more" href="/dossiers">الكل</a>
      </div>
      <div class="hp-wire-list">
        ${otherDossiers
          .slice(0, 6)
          .map((d) => {
            const active = isDossierActiveStatus(d.status);
            return `
              <a class="hp-wire-item" href="${escapeHtmlBasic(d.path)}">
                <div class="hp-wire-item-top">
                  <span class="${active ? 'hp-wire-item-sec' : ''}">
                    ${active ? 'ملف نشط' : 'أرشيف'}
                  </span>
                  <span class="hp-meta-sep">•</span>
                  <span>${escapeHtmlBasic(d.sectionName)}</span>
                </div>
                <div class="hp-wire-item-title">${escapeHtmlBasic(d.title)}</div>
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
        Location: new URL('/dossiers', context.request.url).toString(),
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

  const dossierId = safeDecode(segments[0]);

  const [allPosts, allDossiers, liveList, writersList] = await Promise.all([
    getPublishedPosts(runtime, {
      limit: 220,
      sections: settings.visibleSections,
      waitUntil,
      ttlSeconds: CACHE_TTLS.HOME_LIST,
    }),
    getPublicDossiers(runtime, { limit: 20, waitUntil }),
    getPublicLiveCoverages(runtime, { limit: 12, waitUntil }),
    getPublicWriters(runtime, { limit: 60, waitUntil }),
  ]);

  const dossier = await getDossierDetail(runtime, dossierId, {
    allPosts,
    sections: settings.visibleSections,
    waitUntil,
  });

  if (!dossier) {
    return renderNotFoundPage({
      settings,
      origin,
      title: 'ملف القضية غير موجود',
      message: 'تعذّر العثور على ملف القضية المطلوب؛ يمكنك تصفح جميع الملفات المفتوحة والمؤرشفة.',
    });
  }

  // توحيد الرابط الدلالي /dossier/{id} لمنع أي تكرار في محركات البحث
  if (segments.length > 1) {
    return new Response(null, {
      status: 301,
      headers: {
        Location: new URL(dossier.path, context.request.url).toString(),
        'Cache-Control': 'public, max-age=300',
      },
    });
  }

  const statusMeta = getDossierStatusMeta(dossier.status);
  const activeLives = liveList.filter((l) => l.isLiveNow);
  const breakingPosts = allPosts.filter((p) => p.isBreaking).slice(0, 8);
  const otherDossiers = allDossiers.filter((d) => d.id !== dossier.id);
  const publicWriterIds = new Set(writersList.map((w) => w.id));

  const brandName = settings.branding?.brandName || SITE_DEFAULTS.brandName;
  const canonicalUrl = buildAbsoluteUrl(origin, dossier.path);
  const hasCover = Boolean(dossier.coverImageUrl && /^https?:\/\//i.test(dossier.coverImageUrl));

  // روابط قفز داخلية ذكية للأقسام الموجودة فعلياً في هذا الملف
  const jumpLinks = [];
  if (dossier.keyFacts.length > 0) {
    jumpLinks.push('<a class="hp-tag-pill" href="#dossier-facts">أبرز الوقائع</a>');
  }
  if (dossier.timeline.length > 0) {
    jumpLinks.push(
      `<a class="hp-tag-pill" href="#dossier-timeline">الخط الزمني (${dossier.timeline.length})</a>`
    );
  }
  jumpLinks.push(
    `<a class="hp-tag-pill" href="#dossier-reports">التقارير (${dossier.posts.length})</a>`
  );
  if (dossier.team.length > 0) {
    jumpLinks.push(
      `<a class="hp-tag-pill" href="#dossier-team">فريق التحقيق (${dossier.team.length})</a>`
    );
  }

  const contentHtml = `
    <div class="hp-container">
      <nav class="hp-breadcrumb" aria-label="مسار التنقل">
        <a href="/">الرئيسية</a>
        ${svgIcon('chevron-left', 'hp-ico hp-ico-xs')}
        <a href="/dossiers">ملفات القضايا الحية</a>
        ${svgIcon('chevron-left', 'hp-ico hp-ico-xs')}
        <span>${escapeHtmlBasic(dossier.title)}</span>
      </nav>

      <header class="hp-page-hero">
        <div class="hp-card-chips">
          <span class="hp-chip ${statusMeta.chipClass}">${escapeHtmlBasic(statusMeta.label)}</span>
          ${
            dossier.sectionId
              ? `<a class="hp-chip is-section" href="/section/${encodeURIComponent(
                  dossier.sectionId
                )}">${escapeHtmlBasic(dossier.sectionName)}</a>`
              : `<span class="hp-chip is-section">${escapeHtmlBasic(dossier.sectionName)}</span>`
          }
          <span class="hp-chip" style="background:#ffffff;color:var(--hp-ink-muted);">
            ${escapeHtmlBasic(formatCountAr(dossier.posts.length, 'تقرير واحد', 'تقريران', 'تقارير', 'تقريراً'))}
          </span>
          ${
            dossier.timeline.length > 0
              ? `<span class="hp-chip" style="background:#ffffff;color:var(--hp-ink-muted);">${escapeHtmlBasic(
                  formatCountAr(dossier.timeline.length, 'محطة زمنية', 'محطتان زمنيتان', 'محطات زمنية', 'محطة زمنية')
                )}</span>`
              : ''
          }
        </div>

        <h1>${escapeHtmlBasic(dossier.title)}</h1>
        ${dossier.summary ? `<p>${escapeHtmlBasic(dossier.summary)}</p>` : ''}

        <div class="hp-search-suggestions" style="margin-top:4px;">
          <span>انتقال سريع:</span>
          ${jumpLinks.join('')}
        </div>

        <div class="hp-article-byline" style="border-bottom:0;padding-bottom:0;margin-top:4px;">
          <div class="hp-byline-group">
            <span>تاريخ فتح الملف: ${escapeHtmlBasic(formatArabicDate(dossier.createdAtMs))}</span>
            <span class="hp-meta-sep">•</span>
            <time datetime="${escapeHtmlBasic(dossier.updatedAtIso)}">
              آخر تحديث: ${escapeHtmlBasic(formatRelativeArabicTime(dossier.updatedAtMs))}
            </time>
          </div>
          ${renderShareBarHtml(dossier, canonicalUrl)}
        </div>
      </header>

      <div class="hp-article-shell" style="margin-top:24px;">
        <div style="display:flex;flex-direction:column;gap:26px;">
          ${
            hasCover
              ? `
                <figure class="hp-article-hero-figure">
                  <img
                    src="${escapeHtmlBasic(dossier.coverImageUrl)}"
                    alt="${escapeHtmlBasic(dossier.title)}"
                    loading="eager"
                    decoding="async"
                    fetchpriority="high"
                  >
                </figure>
              `
              : ''
          }

          ${renderKeyFactsHtml(dossier.keyFacts)}
          ${renderTimelineSectionHtml(dossier.timeline)}
          ${renderAdSlot(settings.ads, 'article')}
          ${renderLinkedPostsSectionHtml(dossier.posts)}
        </div>

        <aside class="hp-article-aside" aria-label="ملخص الملف وفريق العمل">
          <div class="hp-wire-panel">
            <div class="hp-wire-head">
              <h2 class="hp-wire-title">
                ${svgIcon('bookmark', 'hp-ico hp-ico-sm')}
                <span>بطاقة الملف</span>
              </h2>
            </div>
            <div class="hp-wire-list">
              <div class="hp-wire-item">
                <div class="hp-wire-item-top">حالة التغطية</div>
                <div class="hp-wire-item-title">${escapeHtmlBasic(statusMeta.label)}</div>
              </div>
              <div class="hp-wire-item">
                <div class="hp-wire-item-top">المواد المنشورة</div>
                <div class="hp-wire-item-title">${escapeHtmlBasic(
                  formatCountAr(dossier.posts.length, 'تقرير واحد', 'تقريران', 'تقارير ومواد', 'تقريراً ومادة')
                )}</div>
              </div>
              <div class="hp-wire-item">
                <div class="hp-wire-item-top">الخط الزمني العام</div>
                <div class="hp-wire-item-title">${escapeHtmlBasic(
                  formatCountAr(dossier.timeline.length, 'محطة موثّقة', 'محطتان موثّقتان', 'محطات موثّقة', 'محطة موثّقة')
                )}</div>
              </div>
            </div>
          </div>

          ${renderTeamPanelHtml(dossier.team, publicWriterIds)}
          ${renderOtherDossiersAsideHtml(otherDossiers)}
        </aside>
      </div>
    </div>
  `;

  // بيانات مهيكلة CollectionPage + ItemList لتعزيز فهم محركات البحث لملف القضية وتقاريره
  const dossierJsonLd = {
    '@type': 'CollectionPage',
    '@id': `${canonicalUrl}#dossier`,
    url: canonicalUrl,
    name: dossier.title,
    description: dossier.summary || `ملف قضية: ${dossier.title} على منصة ${brandName}.`,
    inLanguage: 'ar',
    dateCreated: dossier.createdAtIso,
    dateModified: dossier.updatedAtIso,
    image: [
      hasCover ? dossier.coverImageUrl : buildAbsoluteUrl(origin, SITE_DEFAULTS.defaultOgImagePath),
    ],
    isPartOf: { '@id': `${origin}/#website` },
    publisher: { '@id': `${origin}/#organization` },
    ...(dossier.posts.length > 0
      ? {
          mainEntity: {
            '@type': 'ItemList',
            numberOfItems: dossier.posts.length,
            itemListElement: dossier.posts.slice(0, 25).map((p, idx) => ({
              '@type': 'ListItem',
              position: idx + 1,
              url: buildAbsoluteUrl(origin, p.path),
              name: p.title,
            })),
          },
        }
      : {}),
  };

  const html = renderHtmlDocument({
    settings,
    origin,
    path: dossier.path,
    title: `${dossier.title} — ملف قضية`,
    description: dossier.summary || `تابع ملف قضية «${dossier.title}» بالخط الزمني والتقارير الكاملة على ${brandName}.`,
    ogType: 'article',
    ogImage: hasCover ? dossier.coverImageUrl : '',
    ogImageAlt: dossier.title,
    articleMeta: {
      publishedTime: dossier.createdAtIso,
      modifiedTime: dossier.updatedAtIso,
      section: dossier.sectionName,
    },
    breadcrumbs: [
      { name: 'الرئيسية', path: '/' },
      { name: 'ملفات القضايا الحية', path: '/dossiers' },
      { name: dossier.title, path: dossier.path },
    ],
    extraJsonLd: [dossierJsonLd],
    currentNav: 'dossiers',
    activeLiveCount: activeLives.length,
    breakingPosts,
    showReadingProgress: true,
    contentHtml,
  });

  return createHtmlResponse(html, {
    status: 200,
    ttlSeconds: CACHE_TTLS.DOSSIER,
    method,
  });
}

// === END OF functions/dossier/[[path]].js ===
