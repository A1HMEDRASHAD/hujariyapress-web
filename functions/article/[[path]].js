// =============================================================================
// صفحة المقال الإخباري الكاملة ومحرك SEO — موقع «حجرية برس» (Edge SSR)
// يدعم /article/{id} و /article/{id}/{slug} مع تحويل 301 للرابط الدلالي الموحّد
// وسوم NewsArticle JSON-LD + OpenGraph + BreadcrumbList + شريط تقدم القراءة
// + مشاركة مباشرة + ربط القضايا والتغطيات الحية + بطاقة الكاتب + مواد ذات صلة
// =============================================================================

import {
  CACHE_TTLS,
  SITE_DEFAULTS,
  buildAbsoluteUrl,
  resolveRuntimeConfig,
} from '../_lib/config.js';
import {
  escapeHtmlBasic,
  getPublicDossiers,
  getPublicLiveCoverages,
  getPublicSiteSettings,
  getPublicWriterById,
  getPublishedPostById,
  getPublishedPosts,
  selectRelatedPosts,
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
// 1. أدوات مساعدة للمسار وتنسيق وقت القراءة والأحرف الأولى للكاتب
// =============================================================================

function safeDecodeSegment(seg = '') {
  try {
    return decodeURIComponent(String(seg || '')).trim();
  } catch {
    return String(seg || '').trim();
  }
}

function formatReadingMinutesAr(minutes = 1) {
  const n = Math.max(1, Number(minutes) || 1);
  if (n === 1) return 'دقيقة قراءة';
  if (n === 2) return 'دقيقتان للقراءة';
  if (n >= 3 && n <= 10) return `${n} دقائق قراءة`;
  return `${n} دقيقة قراءة`;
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

// =============================================================================
// 2. بناء مكونات صفحة المقال (التنقل، الرأس، المشاركة، الربط السياقي، الكاتب)
// =============================================================================

function renderBreadcrumbHtml(post) {
  return `
    <nav class="hp-breadcrumb" aria-label="مسار التنقل">
      <a href="/">الرئيسية</a>
      ${svgIcon('chevron-left', 'hp-ico hp-ico-xs')}
      <a href="/section/${encodeURIComponent(post.sectionId)}">${escapeHtmlBasic(post.sectionName)}</a>
      ${
        post.subcategory
          ? `${svgIcon('chevron-left', 'hp-ico hp-ico-xs')}<span>${escapeHtmlBasic(
              post.subcategory
            )}</span>`
          : ''
      }
    </nav>
  `;
}

function renderShareBarHtml(post, canonicalUrl) {
  const sharePayload = `${post.title}\n${canonicalUrl}`;
  const waUrl = `https://wa.me/?text=${encodeURIComponent(sharePayload)}`;
  const xUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(
    post.title
  )}&url=${encodeURIComponent(canonicalUrl)}`;

  return `
    <div class="hp-share-bar" aria-label="أدوات مشاركة الخبر">
      <button
        type="button"
        class="hp-share-btn"
        data-hp-share
        data-share-url="${escapeHtmlBasic(canonicalUrl)}"
        data-share-title="${escapeHtmlBasic(post.title)}"
        data-share-text="${escapeHtmlBasic(post.excerpt || post.lead || '')}"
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
        aria-label="نسخ رابط المقال"
      >
        ${svgIcon('copy', 'hp-ico hp-ico-xs')}
        <span>نسخ الرابط</span>
      </button>
    </div>
  `;
}

function renderContextLinksHtml(linkedDossier, linkedLive) {
  const boxes = [];

  if (linkedLive) {
    boxes.push(`
      <div class="hp-context-box">
        <div style="display:flex;flex-direction:column;gap:4px;min-width:0;">
          <span class="hp-chip ${linkedLive.isLiveNow ? 'is-breaking' : 'is-section'}" style="align-self:flex-start;">
            ${linkedLive.isLiveNow ? 'تغطية حية مستمرة الآن' : 'من أرشيف التغطيات الحية'}
          </span>
          <strong style="font-family:var(--hp-font-heading);font-size:0.95rem;">
            ${escapeHtmlBasic(linkedLive.title)}
          </strong>
        </div>
        <a class="hp-btn-primary" href="${escapeHtmlBasic(linkedLive.path)}">
          ${svgIcon('radio', 'hp-ico hp-ico-sm')}
          <span>متابعة التغطية</span>
        </a>
      </div>
    `);
  }

  if (linkedDossier) {
    boxes.push(`
      <div class="hp-context-box">
        <div style="display:flex;flex-direction:column;gap:4px;min-width:0;">
          <span class="hp-chip is-section" style="align-self:flex-start;">ضمن ملف قضية</span>
          <strong style="font-family:var(--hp-font-heading);font-size:0.95rem;">
            ${escapeHtmlBasic(linkedDossier.title)}
          </strong>
        </div>
        <a class="hp-btn-soft" href="${escapeHtmlBasic(linkedDossier.path)}">
          ${svgIcon('folder', 'hp-ico hp-ico-sm')}
          <span>فتح الملف الكامل</span>
        </a>
      </div>
    `);
  }

  return boxes.join('\n');
}

function renderAuthorBoxHtml(post, writer, brandName) {
  if (writer) {
    return `
      <section class="hp-context-box" aria-label="عن الكاتب">
        <div style="display:flex;align-items:center;gap:12px;min-width:0;flex:1;">
          <span class="hp-writer-avatar">
            ${
              writer.photoUrl && /^https?:\/\//i.test(writer.photoUrl)
                ? `<img src="${escapeHtmlBasic(writer.photoUrl)}" alt="${escapeHtmlBasic(
                    writer.displayName
                  )}" loading="lazy" decoding="async">`
                : escapeHtmlBasic(getArabicInitials(writer.displayName))
            }
          </span>
          <div style="min-width:0;display:flex;flex-direction:column;gap:3px;">
            <a class="hp-writer-name" href="${escapeHtmlBasic(writer.path)}">${escapeHtmlBasic(
              writer.displayName
            )}</a>
            <span class="hp-writer-role">${escapeHtmlBasic(writer.jobTitle)}</span>
            ${
              writer.bio
                ? `<p style="font-size:0.84rem;color:var(--hp-ink-muted);line-height:1.55;">${escapeHtmlBasic(
                    writer.bio
                  )}</p>`
                : ''
            }
          </div>
        </div>
        <a class="hp-btn-soft" href="${escapeHtmlBasic(writer.path)}">
          <span>مواد الكاتب</span>
          ${svgIcon('arrow-left', 'hp-ico hp-ico-xs')}
        </a>
      </section>
    `;
  }

  return `
    <section class="hp-context-box" aria-label="المصدر التحريري">
      <div style="display:flex;flex-direction:column;gap:3px;">
        <strong style="font-family:var(--hp-font-heading);font-size:0.92rem;">
          إعداد: ${escapeHtmlBasic(post.publicAuthorName || brandName)}
        </strong>
        <p style="font-size:0.83rem;color:var(--hp-ink-muted);">
          تلتزم غرفة أخبار ${escapeHtmlBasic(brandName)} بمعايير الدقة والتحقق الميداني وتصحيح أي معلومة فور ثبوت تحديثها.
        </p>
      </div>
      <a class="hp-btn-soft" href="/page/editorial-policy">
        <span>السياسة التحريرية</span>
        ${svgIcon('arrow-left', 'hp-ico hp-ico-xs')}
      </a>
    </section>
  `;
}

function renderSidebarHtml(latestPosts = [], currentPostId = '') {
  const wire = latestPosts.filter((p) => p.id !== currentPostId).slice(0, 8);
  if (wire.length === 0) return '';

  return `
    <aside class="hp-article-aside" aria-label="أخبار وتقارير أخرى">
      <div class="hp-wire-panel">
        <div class="hp-wire-head">
          <h2 class="hp-wire-title">
            ${svgIcon('zap', 'hp-ico hp-ico-sm')}
            <span>آخر الأخبار</span>
          </h2>
          <a class="hp-section-more" href="/">الرئيسية</a>
        </div>
        <div class="hp-wire-list">
          ${wire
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
      </div>
    </aside>
  `;
}

function renderRelatedSectionHtml(relatedPosts = [], sectionId = '', sectionName = '') {
  if (!Array.isArray(relatedPosts) || relatedPosts.length === 0) return '';

  return `
    <section class="hp-section-block" style="margin-top:34px;" aria-label="مواد ذات صلة">
      <div class="hp-section-head">
        <h2 class="hp-section-title">
          ${svgIcon('book-open', 'hp-ico')}
          <span>مواد ذات صلة</span>
        </h2>
        ${
          sectionId
            ? `
              <a class="hp-section-more" href="/section/${encodeURIComponent(sectionId)}">
                <span>المزيد من ${escapeHtmlBasic(sectionName || 'القسم')}</span>
                ${svgIcon('arrow-left', 'hp-ico hp-ico-xs')}
              </a>
            `
            : ''
        }
      </div>
      <div class="hp-grid-4">
        ${relatedPosts
          .map((p) =>
            renderPostCard(p, {
              variant: 'standard',
              showExcerpt: false,
              eagerImg: false,
            })
          )
          .join('')}
      </div>
    </section>
  `;
}

// =============================================================================
// 3. معالج الطلب الرئيسي للمقالات (GET / HEAD)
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
    return Response.redirect(new URL('/', context.request.url).toString(), 302);
  }

  const waitUntil =
    typeof context.waitUntil === 'function' ? (p) => context.waitUntil(p) : null;
  const runtime = resolveRuntimeConfig(context.env, context.request.url);
  const settings = await getPublicSiteSettings(runtime, waitUntil);
  const origin = settings.publicSite?.publicOrigin || runtime.siteOrigin;

  if (settings.publicSite?.maintenanceMode) {
    return renderMaintenancePage({ settings, origin });
  }

  const postId = safeDecodeSegment(segments[0]);
  const incomingSlug = segments.length > 1 ? safeDecodeSegment(segments[1]) : '';

  const [post, allPosts, liveList] = await Promise.all([
    getPublishedPostById(runtime, postId, {
      sections: settings.visibleSections,
      waitUntil,
    }),
    getPublishedPosts(runtime, {
      limit: 80,
      sections: settings.visibleSections,
      waitUntil,
      ttlSeconds: CACHE_TTLS.HOME_LIST,
    }),
    getPublicLiveCoverages(runtime, { limit: 12, waitUntil }),
  ]);

  if (!post) {
    return renderNotFoundPage({
      settings,
      origin,
      title: 'الخبر غير موجود أو لم يُنشر بعد',
      message: 'تعذّر العثور على هذه المادة في الأرشيف العام؛ يمكنك العودة للرئيسية أو البحث.',
    });
  }

  // تحويل 301 للرابط الدلالي الموحّد (Canonical) لمنع تكرار الفهرسة في جوجل
  const needsCanonicalRedirect = post.slug
    ? segments.length !== 2 || incomingSlug !== post.slug
    : segments.length > 1;

  if (needsCanonicalRedirect) {
    const redirectTarget = new URL(post.path, context.request.url).toString();
    return new Response(null, {
      status: 301,
      headers: {
        Location: redirectTarget,
        'Cache-Control': 'public, max-age=300',
      },
    });
  }

  // جلب بيانات الكاتب أو ملف القضية المرتبط فقط عند الحاجة
  const [writer, dossiersList] = await Promise.all([
    post.publicAuthorUid
      ? getPublicWriterById(runtime, post.publicAuthorUid, { waitUntil })
      : Promise.resolve(null),
    post.dossierId
      ? getPublicDossiers(runtime, { limit: 30, waitUntil })
      : Promise.resolve([]),
  ]);

  const linkedLive = post.liveCoverageId
    ? liveList.find((l) => l.id === post.liveCoverageId) || null
    : null;
  const linkedDossier = post.dossierId
    ? dossiersList.find((d) => d.id === post.dossierId) || null
    : null;

  const activeLives = liveList.filter((l) => l.isLiveNow);
  const breakingPosts = allPosts.filter((p) => p.isBreaking).slice(0, 8);
  const relatedPosts = selectRelatedPosts(post, allPosts, 4);

  const brandName = settings.branding?.brandName || SITE_DEFAULTS.brandName;
  const canonicalUrl = buildAbsoluteUrl(origin, post.path);
  const hasCover = Boolean(post.coverImageUrl && /^https?:\/\//i.test(post.coverImageUrl));
  const showUpdatedDate =
    post.updatedAtMs > 0 && post.updatedAtMs - post.publishedAtMs > 10 * 60 * 1000;

  const chips = [];
  if (post.isBreaking) chips.push('<span class="hp-chip is-breaking">عاجل</span>');
  if (post.isSponsored) {
    chips.push(
      `<span class="hp-chip is-sponsor">${escapeHtmlBasic(
        post.sponsorName || settings.ads?.sponsorBadgeText || 'محتوى إعلاني'
      )}</span>`
    );
  }
  chips.push(
    `<a class="hp-chip is-section" href="/section/${encodeURIComponent(
      post.sectionId
    )}">${escapeHtmlBasic(post.sectionName)}</a>`
  );
  if (post.governorateName) {
    chips.push(
      `<span class="hp-chip" style="background:var(--hp-bg);color:var(--hp-ink-2);">${escapeHtmlBasic(
        post.governorateName
      )}</span>`
    );
  }

  const authorInlineHtml = writer
    ? `<a class="hp-byline-author" href="${escapeHtmlBasic(writer.path)}">${escapeHtmlBasic(
        writer.displayName
      )}</a>`
    : `<span class="hp-byline-author">${escapeHtmlBasic(post.publicAuthorName || brandName)}</span>`;

  const contentHtml = `
    <div class="hp-container">
      ${renderBreadcrumbHtml(post)}

      <div class="hp-article-shell">
        <article class="hp-article-card" data-hp-article-id="${escapeHtmlBasic(post.id)}">
          <header style="display:flex;flex-direction:column;gap:14px;">
            <div class="hp-card-chips">${chips.join('')}</div>
            <h1 class="hp-article-title">${escapeHtmlBasic(post.title)}</h1>
            ${post.lead ? `<p class="hp-article-lead">${escapeHtmlBasic(post.lead)}</p>` : ''}

            <div class="hp-article-byline">
              <div class="hp-byline-group">
                ${authorInlineHtml}
                <span class="hp-meta-sep">•</span>
                <time datetime="${escapeHtmlBasic(post.publishedAtIso)}">
                  ${escapeHtmlBasic(formatArabicDate(post.publishedAtMs, { includeTime: true }))}
                </time>
                ${
                  showUpdatedDate
                    ? `<span class="hp-meta-sep">•</span><span>آخر تحديث: ${escapeHtmlBasic(
                        formatRelativeArabicTime(post.updatedAtMs)
                      )}</span>`
                    : ''
                }
                <span class="hp-meta-sep">•</span>
                <span>${escapeHtmlBasic(formatReadingMinutesAr(post.readingMinutes))}</span>
                ${
                  post.sourceLabel
                    ? `<span class="hp-meta-sep">•</span><span>المصدر: ${escapeHtmlBasic(
                        post.sourceLabel
                      )}</span>`
                    : ''
                }
              </div>

              ${renderShareBarHtml(post, canonicalUrl)}
            </div>
          </header>

          ${
            hasCover
              ? `
                <figure class="hp-article-hero-figure">
                  <img
                    src="${escapeHtmlBasic(post.coverImageUrl)}"
                    alt="${escapeHtmlBasic(post.coverImageCaption || post.title)}"
                    loading="eager"
                    decoding="async"
                    fetchpriority="high"
                  >
                  ${
                    post.coverImageCaption
                      ? `<figcaption>${escapeHtmlBasic(post.coverImageCaption)}</figcaption>`
                      : ''
                  }
                </figure>
              `
              : ''
          }

          ${renderContextLinksHtml(linkedDossier, linkedLive)}

          <div class="hp-article-content">
            ${post.bodyHtml || `<p>${escapeHtmlBasic(post.excerpt || '')}</p>`}
          </div>

          ${renderAdSlot(settings.ads, 'article')}

          ${
            post.tags.length > 0
              ? `
                <div class="hp-article-tags" aria-label="الوسوم">
                  ${svgIcon('tag', 'hp-ico hp-ico-xs')}
                  ${post.tags
                    .map(
                      (tag) =>
                        `<a class="hp-tag-pill" href="/search?q=${encodeURIComponent(
                          tag
                        )}">#${escapeHtmlBasic(tag)}</a>`
                    )
                    .join('')}
                </div>
              `
              : ''
          }

          ${renderAuthorBoxHtml(post, writer, brandName)}
        </article>

        ${renderSidebarHtml(allPosts, post.id)}
      </div>

      ${renderRelatedSectionHtml(relatedPosts, post.sectionId, post.sectionName)}
    </div>
  `;

  // البيانات المهيكلة الرسمية لـ Google News و Google Discover
  const authorSchema =
    post.authorVisibility === 'personal'
      ? {
          '@type': 'Person',
          name: post.publicAuthorName,
          ...(writer ? { url: buildAbsoluteUrl(origin, writer.path) } : {}),
        }
      : {
          '@type': 'Organization',
          '@id': `${origin}/#organization`,
          name: post.publicAuthorName || brandName,
          url: origin,
        };

  const newsArticleJsonLd = {
    '@type': 'NewsArticle',
    '@id': `${canonicalUrl}#article`,
    mainEntityOfPage: {
      '@type': 'WebPage',
      '@id': canonicalUrl,
    },
    headline: post.title,
    description: post.excerpt || post.lead || post.title,
    image: [
      hasCover ? post.coverImageUrl : buildAbsoluteUrl(origin, SITE_DEFAULTS.defaultOgImagePath),
    ],
    datePublished: post.publishedAtIso,
    dateModified: post.updatedAtIso || post.publishedAtIso,
    inLanguage: 'ar',
    articleSection: post.sectionName,
    wordCount: post.wordCount,
    isAccessibleForFree: true,
    author: authorSchema,
    publisher: { '@id': `${origin}/#organization` },
    ...(post.tags.length > 0 ? { keywords: post.tags.join(', ') } : {}),
  };

  const breadcrumbs = [
    { name: 'الرئيسية', path: '/' },
    { name: post.sectionName, path: `/section/${encodeURIComponent(post.sectionId)}` },
    { name: post.title, path: post.path },
  ];

  const html = renderHtmlDocument({
    settings,
    origin,
    path: post.path,
    title: post.title,
    description: post.excerpt || post.lead || post.title,
    ogType: 'article',
    ogImage: hasCover ? post.coverImageUrl : '',
    ogImageAlt: post.coverImageCaption || post.title,
    articleMeta: {
      publishedTime: post.publishedAtIso,
      modifiedTime: post.updatedAtIso || post.publishedAtIso,
      section: post.sectionName,
      tags: post.tags,
    },
    breadcrumbs,
    extraJsonLd: [newsArticleJsonLd],
    currentNav: `section:${post.sectionId}`,
    activeLiveCount: activeLives.length,
    breakingPosts,
    showReadingProgress: true,
    contentHtml,
  });

  return createHtmlResponse(html, {
    status: 200,
    ttlSeconds: CACHE_TTLS.ARTICLE,
    method,
  });
}

// === END OF functions/article/[[path]].js ===
