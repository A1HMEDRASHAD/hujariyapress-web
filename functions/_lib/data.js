// =============================================================================
// طبقة جلب وتطبيع البيانات العامة — موقع «حجرية برس» (Cloudflare Pages Edge SSR)
// متطابقة مع حقول استوديو حجرية برس: system_settings + posts + live_coverages
// + dossiers + public_writers — مع عزل تام للبيانات الداخلية والمسودات
// =============================================================================

import {
  CACHE_TTLS,
  DEFAULT_SECTIONS,
  SITE_DEFAULTS,
  buildArticlePath,
} from './config.js';
import {
  buildFieldFilter,
  getFirestoreDoc,
  listFirestoreCollection,
  runFirestoreQuery,
} from './firestore.js';

// =============================================================================
// 1. أدوات التواريخ والنصوص وتحويل Markdown الاحتياطي إلى HTML آمن
// =============================================================================

export function parseDateMs(raw) {
  if (!raw) return 0;
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    return raw > 1e12 ? raw : raw * 1000;
  }
  if (raw instanceof Date) {
    return Number.isNaN(raw.getTime()) ? 0 : raw.getTime();
  }
  if (typeof raw === 'string') {
    const parsed = Date.parse(raw);
    return Number.isNaN(parsed) ? 0 : parsed;
  }
  return 0;
}

export function toIsoStringSafe(raw) {
  const ms = parseDateMs(raw);
  return ms > 0 ? new Date(ms).toISOString() : '';
}

export function escapeHtmlBasic(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function stripTagsToText(raw = '') {
  return String(raw || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]+\)/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/[#>*_`]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function renderInlineMarkdown(line = '') {
  let out = escapeHtmlBasic(line);
  out = out.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/gi, (_m, label, url) => {
    const safeUrl = escapeHtmlBasic(url.replace(/&amp;/g, '&'));
    return `<a href="${safeUrl}" target="_blank" rel="noopener noreferrer">${label}</a>`;
  });
  out = out.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  return out;
}

/**
 * تحويل متن Markdown إلى HTML آمن كخطة احتياطية إذا كان bodyHtml فارغاً.
 */
export function renderMarkdownFallbackHtml(markdownText = '') {
  const raw = String(markdownText || '').replace(/\r\n/g, '\n').trim();
  if (!raw) return '';

  const lines = raw.split('\n');
  const parts = [];
  let inList = false;

  const closeList = () => {
    if (inList) {
      parts.push('</ul>');
      inList = false;
    }
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      closeList();
      continue;
    }

    const imgMatch = line.match(/^!\[([^\]]*)\]\((https?:\/\/[^\s)]+)\)$/i);
    if (imgMatch) {
      closeList();
      const cap = imgMatch[1].trim();
      const url = imgMatch[2].trim();
      parts.push(
        `<figure class="hp-article-figure"><img src="${escapeHtmlBasic(url)}" alt="${escapeHtmlBasic(
          cap || 'صورة توضيحية'
        )}" loading="lazy" decoding="async">${
          cap ? `<figcaption>${escapeHtmlBasic(cap)}</figcaption>` : ''
        }</figure>`
      );
      continue;
    }

    if (line.startsWith('### ')) {
      closeList();
      parts.push(`<h3>${renderInlineMarkdown(line.slice(4))}</h3>`);
      continue;
    }
    if (line.startsWith('## ')) {
      closeList();
      parts.push(`<h2>${renderInlineMarkdown(line.slice(3))}</h2>`);
      continue;
    }
    if (line.startsWith('> ')) {
      closeList();
      parts.push(`<blockquote>${renderInlineMarkdown(line.slice(2))}</blockquote>`);
      continue;
    }
    if (line.startsWith('- ') || line.startsWith('* ')) {
      if (!inList) {
        parts.push('<ul>');
        inList = true;
      }
      parts.push(`<li>${renderInlineMarkdown(line.slice(2))}</li>`);
      continue;
    }

    closeList();
    parts.push(`<p>${renderInlineMarkdown(line)}</p>`);
  }

  closeList();
  return parts.join('\n');
}

/**
 * تنظيف وقائي إضافي لـ HTML القادم من Firestore قبل طباعته في الصفحة.
 */
export function sanitizePublicHtml(html = '') {
  return String(html || '')
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<(iframe|object|embed|form|input|button)\b[\s\S]*?(?:<\/\1>|\/?>)/gi, '')
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/javascript:/gi, '');
}

// =============================================================================
// 2. جلب وتطبيع إعدادات المنظومة (الهوية، الأقسام، الخطوط، الطوارئ، الإعلانات)
// =============================================================================

export async function getPublicSiteSettings(runtime, waitUntil = null) {
  const pid = runtime.projectId;
  const ttl = CACHE_TTLS.SETTINGS;

  const [brandingDoc, sectionsDoc, fontsDoc, publicSiteDoc, adsDoc, emergencyDoc] =
    await Promise.all([
      getFirestoreDoc(pid, 'system_settings/branding', { ttlSeconds: ttl, waitUntil }),
      getFirestoreDoc(pid, 'system_settings/sections', { ttlSeconds: ttl, waitUntil }),
      getFirestoreDoc(pid, 'system_settings/fonts', { ttlSeconds: ttl, waitUntil }),
      getFirestoreDoc(pid, 'system_settings/public_site', { ttlSeconds: ttl, waitUntil }),
      getFirestoreDoc(pid, 'system_settings/ads', { ttlSeconds: ttl, waitUntil }),
      getFirestoreDoc(pid, 'system_settings/emergency', { ttlSeconds: ttl, waitUntil }),
    ]);

  const b = brandingDoc?.data || {};
  const secData = sectionsDoc?.data || {};
  const fntData = fontsDoc?.data || {};
  const ps = publicSiteDoc?.data || {};
  const ads = adsDoc?.data || {};
  const em = emergencyDoc?.data || {};

  const rawSections =
    Array.isArray(secData.items) && secData.items.length > 0
      ? secData.items
      : Array.isArray(secData.sections) && secData.sections.length > 0
      ? secData.sections
      : DEFAULT_SECTIONS;

  const sections = rawSections
    .filter((s) => s && typeof s === 'object' && s.id && s.name)
    .map((s, idx) => ({
      id: String(s.id).trim(),
      name: String(s.name).trim(),
      icon: String(s.icon || 'newspaper').trim(),
      visible: s.visible !== false,
      order: Number.isFinite(Number(s.order)) ? Number(s.order) : idx,
      subcategories: Array.isArray(s.subcategories) ? s.subcategories.map(String) : [],
    }))
    .sort((a, bItem) => a.order - bItem.order);

  const visibleSections = sections.filter((s) => s.visible);

  const rawFonts = Array.isArray(fntData.items) ? fntData.items : [];
  const fonts = rawFonts
    .filter((f) => f && typeof f === 'object' && f.url && (f.family || f.name))
    .map((f) => ({
      id: String(f.id || ''),
      name: String(f.family || f.name).trim(),
      label: String(f.label || f.name || '').trim(),
      url: String(f.url).trim(),
      format: String(f.format || '').trim(),
      source: f.source === 'r2' ? 'r2' : 'link',
    }));

  const brandName =
    String(b.publicBrandName || b.templateBrandName || SITE_DEFAULTS.brandName).trim() ||
    SITE_DEFAULTS.brandName;

  const publicLogoUrl = String(
    b.publicLogoUrl || b.siteLogoUrl || b.horizontalLogoUrl || b.squareLogoUrl || ''
  ).trim();

  return {
    branding: {
      brandName,
      tagline: String(b.templateBrandTagline || SITE_DEFAULTS.tagline).trim(),
      publicLogoUrl,
      squareLogoUrl: String(b.squareLogoUrl || '').trim(),
      horizontalLogoUrl: String(b.horizontalLogoUrl || '').trim(),
    },
    sections,
    visibleSections: visibleSections.length > 0 ? visibleSections : DEFAULT_SECTIONS,
    fonts,
    emergency: {
      active: Boolean(em.active),
      themeId: String(em.themeId || 'crimson-alert'),
      title: String(em.title || 'حالة طوارئ تحريرية').trim(),
      message: String(em.message || '').trim(),
    },
    ads: {
      enabled: Boolean(ads.enabled),
      headerSlotEnabled: Boolean(ads.headerSlotEnabled),
      articleSlotEnabled: Boolean(ads.articleSlotEnabled),
      sponsorBadgeText: String(ads.sponsorBadgeText || 'محتوى إعلاني').trim(),
      contactWhatsApp: String(ads.contactWhatsApp || '').trim(),
    },
    publicSite: {
      publicOrigin: String(ps.publicOrigin || runtime.siteOrigin || SITE_DEFAULTS.defaultOrigin)
        .trim()
        .replace(/\/+$/, ''),
      vapidPublicKey: String(ps.vapidPublicKey || '').trim(),
      maintenanceMode: Boolean(ps.maintenanceMode),
    },
  };
}

// =============================================================================
// 3. تطبيع وجلب المنشورات العامة (posts) — مع الترتيب الذكي ومنع تسريب المسودات
// =============================================================================

export function normalizePublicPost(docObj, sectionsList = DEFAULT_SECTIONS) {
  if (!docObj || !docObj.data) return null;
  const d = docObj.data;
  const status = String(d.status || '').trim().toLowerCase();

  // قبول المنشورات المنشورة فقط، أو المجدولة التي حان موعد نشرها فعلياً
  const nowMs = Date.now();
  const scheduledMs = parseDateMs(d.scheduledFor);
  const isPublishedNow =
    status === 'published' || (status === 'scheduled' && scheduledMs > 0 && scheduledMs <= nowMs);
  if (!isPublishedNow) return null;

  const title = String(d.title || '').trim();
  if (!title) return null;

  const sectionId = String(d.sectionId || 'local').trim();
  const matchedSection = sectionsList.find((s) => s.id === sectionId);
  const sectionName =
    String(d.sectionName || matchedSection?.name || 'أخبار محلية').trim();

  const authorVisibility =
    d.authorVisibility === 'personal' ? 'personal' : 'institution';
  const publicAuthorName =
    String(d.publicAuthorName || '').trim() ||
    (authorVisibility === 'personal'
      ? String(d.authorName || SITE_DEFAULTS.defaultAuthorName).trim()
      : SITE_DEFAULTS.defaultAuthorName);

  const publishedAtMs =
    parseDateMs(d.publishedAt) ||
    (status === 'scheduled' ? scheduledMs : 0) ||
    parseDateMs(d.createdAt) ||
    parseDateMs(docObj.createTime) ||
    nowMs;

  const updatedAtMs =
    parseDateMs(d.updatedAt) || parseDateMs(docObj.updateTime) || publishedAtMs;

  const lead = String(d.lead || '').trim();
  const body = String(d.body || '');
  const rawHtml = String(d.bodyHtml || '').trim();
  const bodyHtml = rawHtml
    ? sanitizePublicHtml(rawHtml)
    : renderMarkdownFallbackHtml(body);

  const excerpt =
    String(d.excerpt || '').trim() ||
    lead ||
    stripTagsToText(bodyHtml || body).slice(0, 220);

  const tags = Array.isArray(d.tags)
    ? d.tags.map((t) => String(t || '').trim()).filter(Boolean).slice(0, 12)
    : [];

  const wordCount =
    Number(d.wordCount) > 0
      ? Number(d.wordCount)
      : Math.max(1, stripTagsToText(`${title} ${lead} ${body}`).split(/\s+/).filter(Boolean).length);
  const readingMinutes = Math.max(1, Number(d.readingMinutes) || Math.ceil(wordCount / 180));

  const post = {
    id: String(docObj.id),
    title,
    slug: String(d.slug || '').trim(),
    lead,
    excerpt,
    bodyHtml,
    sectionId,
    sectionName,
    subcategory: String(d.subcategory || '').trim(),
    governorateId: String(d.governorateId || '').trim(),
    governorateName: String(d.governorateName || '').trim(),
    sourceLabel: String(d.sourceLabel || '').trim(),
    tags,
    coverImageUrl: String(d.coverImageUrl || '').trim(),
    coverImageCaption: String(d.coverImageCaption || '').trim(),
    authorVisibility,
    publicAuthorName,
    // نمرّر معرّف الكاتب فقط عندما يختار الظهور باسمه الشخصي لربط بطاقته بـ /writer/{id}
    publicAuthorUid: authorVisibility === 'personal' ? String(d.authorUid || '').trim() : '',
    isBreaking: Boolean(d.isBreaking),
    isPinned: Boolean(d.isPinned),
    isFeatured: Boolean(d.isFeatured),
    isSponsored: Boolean(d.isSponsored),
    sponsorName: String(d.sponsorName || '').trim(),
    dossierId: String(d.dossierId || '').trim(),
    liveCoverageId: String(d.liveCoverageId || '').trim(),
    wordCount,
    readingMinutes,
    viewsCount: Math.max(0, Number(d.viewsCount ?? d.views) || 0),
    publishedAtMs,
    publishedAtIso: new Date(publishedAtMs).toISOString(),
    updatedAtMs,
    updatedAtIso: new Date(updatedAtMs).toISOString(),
  };

  post.path = buildArticlePath(post);
  return post;
}

function sortPublicPosts(posts = []) {
  return [...posts].sort((a, b) => {
    if (a.publishedAtMs !== b.publishedAtMs) {
      return b.publishedAtMs - a.publishedAtMs;
    }
    return b.updatedAtMs - a.updatedAtMs;
  });
}

/**
 * حجم وعاء المقالات الموحّد: استعلام واحد تتشاركه الرئيسية وRSS وsitemap والقضايا،
 * بدل استعلام منفصل لكل حدّ (120/50/300/180) كان يضرب Firestore وحصته مراراً.
 */
const UNIFIED_POSTS_POOL_LIMIT = 150;

/**
 * جلب قائمة المنشورات المنشورة للواجهة الرئيسية والأقسام وخرائط الفهرسة.
 * استعلام بحقل واحد (status == 'published') لتجنّب اشتراط فهارس مركّبة في Firestore.
 * ملاحظة: يُجلب الوعاء الموحّد دائماً (150) ثم يُقتطع محلياً بالحد المطلوب،
 * فمن يطلب أكثر من 150 يحصل على 150 كحد أقصى حمايةً لحصة القراءة.
 */
export async function getPublishedPosts(
  runtime,
  { limit = 160, sections = DEFAULT_SECTIONS, waitUntil = null, ttlSeconds = CACHE_TTLS.HOME_LIST } = {}
) {
  const safeLimit = Math.max(10, Math.min(300, Number(limit) || 160));
  // مدة موحّدة للوعاء حتى لا تتنافس الصفحات على إعادة ملئه بمدد مختلفة.
  const poolTtlSeconds = Math.max(Number(ttlSeconds) || 0, CACHE_TTLS.HOME_LIST);

  const docs = await runFirestoreQuery(
    runtime.projectId,
    {
      from: [{ collectionId: 'posts' }],
      where: buildFieldFilter('status', 'EQUAL', 'published'),
      limit: UNIFIED_POSTS_POOL_LIMIT,
    },
    { ttlSeconds: poolTtlSeconds, waitUntil }
  );

  const normalized = [];
  for (const docObj of docs) {
    const post = normalizePublicPost(docObj, sections);
    if (post) normalized.push(post);
  }

  return sortPublicPosts(normalized).slice(0, safeLimit);
}

/**
 * جلب مقال مفرد بالمعرّف لصفحة المقال (/article/{id}/{slug}).
 */
export async function getPublishedPostById(
  runtime,
  postId,
  { sections = DEFAULT_SECTIONS, waitUntil = null } = {}
) {
  const cleanId = String(postId || '').trim();
  if (!cleanId || cleanId.includes('/')) return null;

  const docObj = await getFirestoreDoc(runtime.projectId, `posts/${cleanId}`, {
    ttlSeconds: CACHE_TTLS.ARTICLE,
    waitUntil,
  });

  if (!docObj) return null;
  return normalizePublicPost(docObj, sections);
}

/**
 * اختيار أخبار ذات صلة بالمقال الحالي (نفس القسم أو وسوم مشتركة، ثم الأحدث).
 */
export function selectRelatedPosts(currentPost, allPosts = [], count = 4) {
  if (!currentPost || !Array.isArray(allPosts) || allPosts.length === 0) return [];
  const currentTags = new Set((currentPost.tags || []).map((t) => t.toLowerCase()));

  const scored = [];
  for (const candidate of allPosts) {
    if (!candidate || candidate.id === currentPost.id) continue;
    let score = 0;
    if (candidate.sectionId === currentPost.sectionId) score += 4;
    if (currentPost.dossierId && candidate.dossierId === currentPost.dossierId) score += 6;
    for (const tag of candidate.tags || []) {
      if (currentTags.has(tag.toLowerCase())) score += 2;
    }
    scored.push({ post: candidate, score });
  }

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return b.post.publishedAtMs - a.post.publishedAtMs;
  });

  return scored.slice(0, count).map((item) => item.post);
}

// =============================================================================
// 4. التغطيات الحية المباشرة (live_coverages + updates)
// =============================================================================

function normalizeLiveCoverage(docObj) {
  if (!docObj || !docObj.data) return null;
  const d = docObj.data;
  const status = String(d.status || 'active').trim().toLowerCase();
  if (status === 'draft' || status === 'archived' || d.isPublic === false) return null;

  const title = String(d.title || '').trim();
  if (!title) return null;

  const createdAtMs =
    parseDateMs(d.startedAt) ||
    parseDateMs(d.createdAt) ||
    parseDateMs(docObj.createTime) ||
    Date.now();
  const updatedAtMs =
    parseDateMs(d.lastUpdateAt) ||
    parseDateMs(d.updatedAt) ||
    parseDateMs(docObj.updateTime) ||
    createdAtMs;

  const isLiveNow = status === 'active' || status === 'live' || status === 'ongoing';

  return {
    id: String(docObj.id),
    title,
    slug: String(d.slug || '').trim(),
    summary: String(d.summary || d.description || '').trim(),
    status: isLiveNow ? 'live' : status === 'paused' ? 'paused' : 'ended',
    isLiveNow,
    coverImageUrl: String(d.coverImageUrl || '').trim(),
    sectionId: String(d.sectionId || '').trim(),
    sectionName: String(d.sectionName || 'تغطية حية').trim(),
    updatesCount: Math.max(0, Number(d.updatesCount) || 0),
    createdAtMs,
    createdAtIso: new Date(createdAtMs).toISOString(),
    updatedAtMs,
    updatedAtIso: new Date(updatedAtMs).toISOString(),
    path: `/live/${encodeURIComponent(String(docObj.id))}`,
  };
}

function normalizeLiveUpdate(docObj) {
  if (!docObj || !docObj.data) return null;
  const d = docObj.data;
  if (d.status === 'draft' || d.isPublic === false) return null;

  const createdAtMs =
    parseDateMs(d.createdAt) || parseDateMs(docObj.createTime) || Date.now();
  const rawHtml = String(d.bodyHtml || '').trim();
  const body = String(d.body || d.content || d.text || '').trim();
  const bodyHtml = rawHtml
    ? sanitizePublicHtml(rawHtml)
    : renderMarkdownFallbackHtml(body);

  return {
    id: String(docObj.id),
    headline: String(d.headline || d.title || '').trim(),
    bodyHtml,
    bodyText: stripTagsToText(bodyHtml || body),
    imageUrl: String(d.imageUrl || d.mediaUrl || '').trim(),
    imageCaption: String(d.imageCaption || '').trim(),
    isKeyEvent: Boolean(d.isKeyEvent || d.isImportant || d.isPinned || d.isBreaking),
    sourceLabel: String(d.sourceLabel || '').trim(),
    authorName: String(d.publicAuthorName || d.authorName || SITE_DEFAULTS.defaultAuthorName).trim(),
    createdAtMs,
    createdAtIso: new Date(createdAtMs).toISOString(),
  };
}

export async function getPublicLiveCoverages(runtime, { limit = 24, waitUntil = null } = {}) {
  const docs = await listFirestoreCollection(runtime.projectId, 'live_coverages', {
    pageSize: limit,
    ttlSeconds: CACHE_TTLS.LIVE,
    waitUntil,
  });

  return docs
    .map(normalizeLiveCoverage)
    .filter(Boolean)
    .sort((a, b) => {
      if (a.isLiveNow !== b.isLiveNow) return a.isLiveNow ? -1 : 1;
      return b.updatedAtMs - a.updatedAtMs;
    });
}

export async function getLiveCoverageDetail(runtime, liveId, { waitUntil = null } = {}) {
  const cleanId = String(liveId || '').trim();
  if (!cleanId || cleanId.includes('/')) return null;

  const [docObj, updateDocs] = await Promise.all([
    getFirestoreDoc(runtime.projectId, `live_coverages/${cleanId}`, {
      ttlSeconds: CACHE_TTLS.LIVE,
      waitUntil,
    }),
    listFirestoreCollection(runtime.projectId, `live_coverages/${cleanId}/updates`, {
      pageSize: 120,
      ttlSeconds: CACHE_TTLS.LIVE,
      waitUntil,
    }),
  ]);

  const coverage = normalizeLiveCoverage(docObj);
  if (!coverage) return null;

  const updates = updateDocs
    .map(normalizeLiveUpdate)
    .filter(Boolean)
    .sort((a, b) => b.createdAtMs - a.createdAtMs);

  return {
    ...coverage,
    updatesCount: updates.length,
    updates,
  };
}

// =============================================================================
// 5. ملفات القضايا الحية (dossiers + timeline + members)
// =============================================================================

function normalizeDossier(docObj) {
  if (!docObj || !docObj.data) return null;
  const d = docObj.data;
  const status = String(d.status || 'active').trim().toLowerCase();
  if (status === 'draft' || status === 'archived' || d.isPublic === false) return null;

  const title = String(d.title || '').trim();
  if (!title) return null;

  const createdAtMs =
    parseDateMs(d.createdAt) || parseDateMs(docObj.createTime) || Date.now();
  const updatedAtMs =
    parseDateMs(d.updatedAt) || parseDateMs(docObj.updateTime) || createdAtMs;

  const keyFacts = Array.isArray(d.keyFacts)
    ? d.keyFacts.map((x) => String(x || '').trim()).filter(Boolean).slice(0, 12)
    : [];

  return {
    id: String(docObj.id),
    title,
    slug: String(d.slug || '').trim(),
    summary: String(d.summary || d.description || '').trim(),
    status,
    coverImageUrl: String(d.coverImageUrl || '').trim(),
    sectionId: String(d.sectionId || '').trim(),
    sectionName: String(d.sectionName || 'ملف قضية').trim(),
    keyFacts,
    createdAtMs,
    createdAtIso: new Date(createdAtMs).toISOString(),
    updatedAtMs,
    updatedAtIso: new Date(updatedAtMs).toISOString(),
    path: `/dossier/${encodeURIComponent(String(docObj.id))}`,
  };
}

export async function getPublicDossiers(runtime, { limit = 30, waitUntil = null } = {}) {
  const docs = await listFirestoreCollection(runtime.projectId, 'dossiers', {
    pageSize: limit,
    ttlSeconds: CACHE_TTLS.DOSSIER,
    waitUntil,
  });

  return docs
    .map(normalizeDossier)
    .filter(Boolean)
    .sort((a, b) => b.updatedAtMs - a.updatedAtMs);
}

export async function getDossierDetail(
  runtime,
  dossierId,
  { allPosts = null, sections = DEFAULT_SECTIONS, waitUntil = null } = {}
) {
  const cleanId = String(dossierId || '').trim();
  if (!cleanId || cleanId.includes('/')) return null;

  const [docObj, timelineDocs, memberDocs, postsPool] = await Promise.all([
    getFirestoreDoc(runtime.projectId, `dossiers/${cleanId}`, {
      ttlSeconds: CACHE_TTLS.DOSSIER,
      waitUntil,
    }),
    listFirestoreCollection(runtime.projectId, `dossiers/${cleanId}/timeline`, {
      pageSize: 100,
      ttlSeconds: CACHE_TTLS.DOSSIER,
      waitUntil,
    }),
    listFirestoreCollection(runtime.projectId, `dossiers/${cleanId}/members`, {
      pageSize: 40,
      ttlSeconds: CACHE_TTLS.DOSSIER,
      waitUntil,
    }),
    Array.isArray(allPosts)
      ? Promise.resolve(allPosts)
      : getPublishedPosts(runtime, { limit: 180, sections, waitUntil }),
  ]);

  const dossier = normalizeDossier(docObj);
  if (!dossier) return null;

  const timeline = timelineDocs
    .filter((item) => item?.data && item.data.isPublic !== false && item.data.visibility !== 'internal')
    .map((item) => {
      const td = item.data;
      const dateMs =
        parseDateMs(td.eventDate) ||
        parseDateMs(td.date) ||
        parseDateMs(td.createdAt) ||
        parseDateMs(item.createTime);
      return {
        id: item.id,
        title: String(td.title || '').trim(),
        summary: String(td.summary || td.description || td.note || '').trim(),
        dateLabel: String(td.dateLabel || '').trim(),
        dateMs,
        dateIso: dateMs ? new Date(dateMs).toISOString() : '',
      };
    })
    .filter((t) => t.title || t.summary)
    .sort((a, b) => b.dateMs - a.dateMs);

  const team = memberDocs
    .filter((m) => m?.data && m.data.isPublic !== false && m.data.showPublic !== false)
    .map((m) => ({
      uid: String(m.data.uid || m.id),
      displayName: String(m.data.displayName || m.data.name || '').trim(),
      roleLabel: String(m.data.roleLabel || m.data.role || 'فريق التحقيق').trim(),
      photoUrl: String(m.data.photoUrl || '').trim(),
    }))
    .filter((m) => m.displayName);

  const posts = postsPool.filter((p) => p.dossierId === dossier.id);

  return {
    ...dossier,
    timeline,
    team,
    posts,
  };
}

// =============================================================================
// 6. زاوية «أقلام حجرية برس» (public_writers) — بيانات عامة آمنة فقط
// =============================================================================

function normalizePublicWriter(docObj) {
  if (!docObj || !docObj.data) return null;
  const d = docObj.data;
  const displayName = String(d.displayName || '').trim();
  if (!displayName) return null;

  return {
    id: String(docObj.id),
    displayName,
    jobTitle: String(d.jobTitle || 'كاتب وصحفي').trim(),
    bio: String(d.bio || '').trim(),
    photoUrl: String(d.photoUrl || '').trim(),
    updatedAtMs: parseDateMs(d.updatedAt) || parseDateMs(docObj.updateTime),
    path: `/writer/${encodeURIComponent(String(docObj.id))}`,
  };
}

export async function getPublicWriters(runtime, { limit = 60, waitUntil = null } = {}) {
  const docs = await listFirestoreCollection(runtime.projectId, 'public_writers', {
    pageSize: limit,
    ttlSeconds: CACHE_TTLS.WRITERS,
    waitUntil,
  });

  return docs
    .map(normalizePublicWriter)
    .filter(Boolean)
    .sort((a, b) => a.displayName.localeCompare(b.displayName, 'ar'));
}

export async function getPublicWriterById(runtime, writerId, { waitUntil = null } = {}) {
  const cleanId = String(writerId || '').trim();
  if (!cleanId || cleanId.includes('/')) return null;

  const docObj = await getFirestoreDoc(runtime.projectId, `public_writers/${cleanId}`, {
    ttlSeconds: CACHE_TTLS.WRITERS,
    waitUntil,
  });

  return normalizePublicWriter(docObj);
}

// === END OF functions/_lib/data.js ===
