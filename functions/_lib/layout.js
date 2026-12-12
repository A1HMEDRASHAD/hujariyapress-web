// =============================================================================
// القالب المؤسسي الموحّد ومحرك SEO / JSON-LD — موقع «حجرية برس» (Edge SSR)
// ترويسة زجاجية نهارية + شريط طوارئ وعاجل + حقن خطوط R2 + أيقونات SVG فورية
// + روابط المنصات الرسمية القابلة للضغط + sameAs و ContactPoint لـ Google News
// =============================================================================

import {
  INSTITUTIONAL_PAGES,
  OFFICIAL_CONTACT,
  OFFICIAL_SOCIALS,
  SITE_DEFAULTS,
  buildAbsoluteUrl,
  buildMailtoHref,
  resolveContactEmail,
} from './config.js';
import { escapeHtmlBasic } from './data.js';

const EMERGENCY_COLORS = Object.freeze({
  'crimson-alert': '#dc2626',
  'amber-warning': '#d97706',
  'dark-breaking': '#18121a',
  crimson: '#dc2626',
});

// =============================================================================
// 1. أيقونات SVG هندسية مدمجة (تُطبع من الخادم مباشرة بلا تأخير أو CLS)
// =============================================================================

const SVG_PATHS = Object.freeze({
  search:
    '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
  menu:
    '<line x1="4" x2="20" y1="6" y2="6"/><line x1="4" x2="20" y1="12" y2="12"/><line x1="4" x2="20" y1="18" y2="18"/>',
  x:
    '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
  clock:
    '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
  calendar:
    '<rect width="18" height="18" x="3" y="4" rx="2"/><line x1="16" x2="16" y1="2" y2="6"/><line x1="8" x2="8" y1="2" y2="6"/><line x1="3" x2="21" y1="10" y2="10"/>',
  radio:
    '<path d="M4.9 19.1C1 15.2 1 8.8 4.9 4.9"/><path d="M7.8 16.2c-2.3-2.3-2.3-6.1 0-8.5"/><circle cx="12" cy="12" r="2"/><path d="M16.2 7.8c2.3 2.3 2.3 6.1 0 8.5"/><path d="M19.1 4.9C23 8.8 23 15.1 19.1 19"/>',
  folder:
    '<path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"/>',
  feather:
    '<path d="M12.67 19a2 2 0 0 0 1.416-.588l6.154-6.172a6 6 0 0 0-8.49-8.49L5.586 9.914A2 2 0 0 0 5 11.328V18a1 1 0 0 0 1 1z"/><path d="M16 8 2 22"/><path d="M17.5 15H9"/>',
  zap:
    '<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>',
  alert:
    '<polygon points="7.86 2 16.14 2 22 7.86 22 16.14 16.14 22 7.86 22 2 16.14 2 7.86 7.86 2"/><line x1="12" x2="12" y1="8" y2="12"/><line x1="12" x2="12.01" y1="16" y2="16"/>',
  'chevron-left':
    '<path d="m15 18-6-6 6-6"/>',
  'arrow-left':
    '<path d="m12 19-7-7 7-7"/><path d="M19 12H5"/>',
  share:
    '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" x2="15.42" y1="13.51" y2="17.49"/><line x1="15.41" x2="8.59" y1="6.51" y2="10.49"/>',
  copy:
    '<rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>',
  rss:
    '<path d="M4 11a9 9 0 0 1 9 9"/><path d="M4 4a16 16 0 0 1 16 16"/><circle cx="5" cy="19" r="1"/>',
  'map-pin':
    '<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',
  eye:
    '<path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>',
  bookmark:
    '<path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z"/>',
  tag:
    '<path d="M12 2H2v10l9.29 9.29c.94.94 2.48.94 3.42 0l6.58-6.58c.94-.94.94-2.48 0-3.42L12 2Z"/><path d="M7 7h.01"/>',
  'external-link':
    '<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
  'book-open':
    '<path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>',
  home:
    '<path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/>',
  mail:
    '<rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>',
  facebook:
    '<path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z"/>',
  messenger:
    '<path d="M12 2C6.48 2 2 6.15 2 11.27c0 2.9 1.44 5.5 3.7 7.21V22l3.38-1.86c.92.25 1.9.39 2.92.39 5.52 0 10-4.15 10-9.26S17.52 2 12 2z"/><path d="m8 14 3-3.5 2 2L16 9"/>',
  instagram:
    '<rect width="20" height="20" x="2" y="2" rx="5" ry="5"/><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/><line x1="17.5" x2="17.51" y1="6.5" y2="6.5"/>',
  whatsapp:
    '<path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/><path d="M9.5 8.8c.2-.3.5-.3.7 0l.9 1.4c.1.2.1.5-.1.7l-.5.5c.6 1.1 1.5 2 2.6 2.6l.5-.5c.2-.2.5-.2.7-.1l1.4.9c.3.2.3.5 0 .7-.5.5-1.3.7-2 .5-2.1-.6-4.1-2.6-4.7-4.7-.2-.7 0-1.5.5-2z"/>',
  telegram:
    '<path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/>',
  'x-social':
    '<path d="M4 4l11.733 16h4.267l-11.733-16z"/><path d="M4 20l6.768-6.768m2.46-2.46L20 4"/>',
  tiktok:
    '<path d="M9 12a4 4 0 1 0 4 4V4a5 5 0 0 0 5 5"/>',
});

export function svgIcon(name, className = 'hp-ico') {
  const path = SVG_PATHS[name] || SVG_PATHS['chevron-left'];
  return `<svg class="${escapeHtmlBasic(className)}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;
}

// =============================================================================
// 2. تنسيق التواريخ والأوقات العربية بتوقيت اليمن/السعودية (UTC+3)
// =============================================================================

export function formatArabicDate(ms, { includeTime = false } = {}) {
  const ts = Number(ms) || 0;
  if (!ts) return '';
  try {
    const opts = includeTime
      ? {
          timeZone: 'Asia/Aden',
          year: 'numeric',
          month: 'long',
          day: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        }
      : {
          timeZone: 'Asia/Aden',
          year: 'numeric',
          month: 'long',
          day: 'numeric',
        };
    return new Intl.DateTimeFormat('ar-SA-u-ca-gregory', opts).format(new Date(ts));
  } catch {
    return new Date(ts).toISOString().slice(0, 10);
  }
}

export function formatTodayHeaderDate() {
  try {
    return new Intl.DateTimeFormat('ar-SA-u-ca-gregory', {
      timeZone: 'Asia/Aden',
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(new Date());
  } catch {
    return '';
  }
}

export function formatRelativeArabicTime(ms) {
  const ts = Number(ms) || 0;
  if (!ts) return '';
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return 'الآن';
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return mins === 1 ? 'منذ دقيقة' : mins === 2 ? 'منذ دقيقتين' : `منذ ${mins} دقيقة`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return hours === 1 ? 'منذ ساعة' : hours === 2 ? 'منذ ساعتين' : `منذ ${hours} ساعة`;
  const days = Math.floor(hours / 24);
  if (days < 7) return days === 1 ? 'منذ يوم' : days === 2 ? 'منذ يومين' : `منذ ${days} أيام`;
  return formatArabicDate(ts);
}

// =============================================================================
// 3. حقن الخطوط المخصّصة من الاستوديو + بناء JSON-LD آمن ضد XSS
// =============================================================================

function safeJsonLd(obj) {
  return JSON.stringify(obj)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

function buildCustomFontsHeadHtml(fonts = []) {
  if (!Array.isArray(fonts) || fonts.length === 0) return '';
  const tags = [];
  const faces = [];

  for (const f of fonts) {
    if (!f?.url || !f?.name) continue;
    const family = String(f.name).replace(/["'`;\\{}]/g, '').trim();
    const url = String(f.url).trim();
    if (!family || !/^https?:\/\//i.test(url)) continue;

    if (/\.css($|\?)|fonts\.googleapis\.com/i.test(url)) {
      tags.push(`<link rel="stylesheet" href="${escapeHtmlBasic(url)}">`);
    } else {
      const fmt = f.format ? ` format("${escapeHtmlBasic(f.format)}")` : '';
      faces.push(
        `@font-face{font-family:"${escapeHtmlBasic(family)}";src:url("${escapeHtmlBasic(
          url
        )}")${fmt};font-weight:100 900;font-style:normal;font-display:swap;}`
      );
    }
  }

  if (faces.length > 0) {
    tags.push(`<style>${faces.join('')}</style>`);
  }
  return tags.join('\n');
}

/**
 * شريط أيقونات المنصات الرسمية القابلة للضغط المباشر (للتذييل ودرج الجوال).
 */
function buildSocialIconsRowHtml(contactEmail, { compact = false } = {}) {
  const size = compact ? '34px' : '38px';
  const radius = compact ? '10px' : '12px';
  const btnStyle = `display:inline-flex;align-items:center;justify-content:center;width:${size};height:${size};border-radius:${radius};background:var(--hp-bg);border:1px solid var(--hp-border-strong);color:var(--hp-ink-2);transition:transform .18s ease,border-color .18s ease,color .18s ease;`;
  const mailHref = buildMailtoHref(contactEmail, `تواصل مع ${SITE_DEFAULTS.brandName}`);

  return `
    <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;" aria-label="حسابات حجرية برس الرسمية">
      ${OFFICIAL_SOCIALS.map(
        (item) => `
          <a
            href="${escapeHtmlBasic(item.url)}"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="${escapeHtmlBasic(item.name)}"
            title="${escapeHtmlBasic(`${item.name} — ${item.handle}`)}"
            style="${btnStyle}"
          >${svgIcon(item.icon, 'hp-ico hp-ico-sm')}</a>
        `
      ).join('')}
      <a
        href="${escapeHtmlBasic(mailHref)}"
        aria-label="البريد الإلكتروني الرسمي"
        title="${escapeHtmlBasic(contactEmail)}"
        style="${btnStyle}"
      >${svgIcon('mail', 'hp-ico hp-ico-sm')}</a>
    </div>
  `;
}

// =============================================================================
// 4. مكونات البطاقات المشتركة (مقال قياسي، مساحة إعلان عبر البريد الإلكتروني)
// =============================================================================

export function renderPostCard(post, { variant = 'standard', showExcerpt = true, eagerImg = false } = {}) {
  if (!post) return '';
  const hasImg = Boolean(post.coverImageUrl && /^https?:\/\//i.test(post.coverImageUrl));
  const loadingAttr = eagerImg ? 'eager' : 'lazy';
  const fetchPriorityAttr = eagerImg ? ' fetchpriority="high"' : '';

  const badges = [];
  if (post.isBreaking) {
    badges.push('<span class="hp-chip is-breaking">عاجل</span>');
  }
  if (post.isSponsored) {
    badges.push('<span class="hp-chip is-sponsor">إعلاني</span>');
  }
  badges.push(`<span class="hp-chip is-section">${escapeHtmlBasic(post.sectionName)}</span>`);

  return `
    <article class="hp-card is-${escapeHtmlBasic(variant)}">
      ${
        hasImg
          ? `
            <a class="hp-card-media" href="${escapeHtmlBasic(post.path)}" tabindex="-1" aria-hidden="true">
              <img
                src="${escapeHtmlBasic(post.coverImageUrl)}"
                alt="${escapeHtmlBasic(post.title)}"
                loading="${loadingAttr}"
                decoding="async"${fetchPriorityAttr}
              >
              ${post.isBreaking ? '<span class="hp-media-flag">عاجل</span>' : ''}
            </a>
          `
          : ''
      }
      <div class="hp-card-body">
        <div class="hp-card-chips">${badges.join('')}</div>
        <h3 class="hp-card-title">
          <a href="${escapeHtmlBasic(post.path)}">${escapeHtmlBasic(post.title)}</a>
        </h3>
        ${
          showExcerpt && post.excerpt
            ? `<p class="hp-card-excerpt">${escapeHtmlBasic(post.excerpt)}</p>`
            : ''
        }
        <div class="hp-card-meta">
          <time datetime="${escapeHtmlBasic(post.publishedAtIso)}">
            ${svgIcon('clock', 'hp-ico hp-ico-xs')}
            <span>${escapeHtmlBasic(formatRelativeArabicTime(post.publishedAtMs))}</span>
          </time>
          ${
            post.governorateName
              ? `<span class="hp-meta-sep">•</span><span>${escapeHtmlBasic(post.governorateName)}</span>`
              : ''
          }
        </div>
      </div>
    </article>
  `;
}

export function renderAdSlot(adsConfig, slotType = 'header') {
  if (!adsConfig || !adsConfig.enabled) return '';
  if (slotType === 'header' && !adsConfig.headerSlotEnabled) return '';
  if (slotType === 'article' && !adsConfig.articleSlotEnabled) return '';

  const contactEmail = resolveContactEmail(adsConfig);
  const adMailHref = buildMailtoHref(
    contactEmail,
    'استفسار عن الإعلان والرعاية — حجرية برس',
    'مرحباً فريق حجرية برس، أرغب في الاستفسار عن مساحات الإعلان والرعاية على المنصة.'
  );

  return `
    <aside class="hp-ad-slot is-${escapeHtmlBasic(slotType)}" aria-label="${escapeHtmlBasic(
      adsConfig.sponsorBadgeText || 'مساحة إعلانية'
    )}">
      <div class="hp-ad-inner">
        <span class="hp-ad-tag">${escapeHtmlBasic(adsConfig.sponsorBadgeText || 'مساحة إعلانية')}</span>
        <p class="hp-ad-copy">مساحة مخصّصة للرعاية والإعلان المؤسسي على منصة حجرية برس</p>
        <a
          class="hp-ad-cta"
          href="${escapeHtmlBasic(adMailHref)}"
          aria-label="أعلن معنا عبر البريد الإلكتروني"
        >
          ${svgIcon('mail', 'hp-ico hp-ico-xs')}
          <span>أعلن معنا</span>
          ${svgIcon('arrow-left', 'hp-ico hp-ico-xs')}
        </a>
      </div>
    </aside>
  `;
}

// =============================================================================
// 5. بناء الترويسة المؤسسية، شريط الطوارئ، شريط العاجل، والتذييل
// =============================================================================

function buildEmergencyBarHtml(emergency) {
  if (!emergency || !emergency.active) return '';
  const bg = EMERGENCY_COLORS[emergency.themeId] || '#dc2626';
  return `
    <div class="hp-emergency-bar" style="--hp-em-bg:${escapeHtmlBasic(bg)};" role="alert">
      <div class="hp-container hp-emergency-inner">
        <span class="hp-emergency-badge">
          ${svgIcon('alert', 'hp-ico hp-ico-sm')}
          <span>${escapeHtmlBasic(emergency.title || 'حالة طوارئ تحريرية')}</span>
        </span>
        ${
          emergency.message
            ? `<p class="hp-emergency-msg">${escapeHtmlBasic(emergency.message)}</p>`
            : ''
        }
      </div>
    </div>
  `;
}

function buildBreakingTickerHtml(breakingPosts = []) {
  if (!Array.isArray(breakingPosts) || breakingPosts.length === 0) return '';
  const items = breakingPosts.slice(0, 8);

  return `
    <div class="hp-ticker-bar" aria-label="شريط الأخبار العاجلة">
      <div class="hp-container hp-ticker-inner">
        <span class="hp-ticker-label">
          <span class="hp-live-dot" aria-hidden="true"></span>
          <span>عاجل</span>
        </span>
        <div class="hp-ticker-track" data-hp-ticker>
          <div class="hp-ticker-rail">
            ${items
              .map(
                (p) => `
                  <a class="hp-ticker-item" href="${escapeHtmlBasic(p.path)}">
                    <span>${escapeHtmlBasic(p.title)}</span>
                    <span class="hp-ticker-time">${escapeHtmlBasic(
                      formatRelativeArabicTime(p.publishedAtMs)
                    )}</span>
                  </a>
                `
              )
              .join('<span class="hp-ticker-sep" aria-hidden="true">◆</span>')}
          </div>
        </div>
      </div>
    </div>
  `;
}

function buildHeaderHtml({
  settings,
  contactEmail,
  currentNav = 'home',
  activeLiveCount = 0,
  breakingPosts = [],
}) {
  const brand = settings.branding;
  const sections = settings.visibleSections || [];
  const logoSrc = brand.publicLogoUrl || SITE_DEFAULTS.defaultLogoPath;
  const todayStr = formatTodayHeaderDate();

  const navLinks = [
    { id: 'home', href: '/', label: 'الرئيسية' },
    ...sections.slice(0, 7).map((s) => ({
      id: `section:${s.id}`,
      href: `/section/${encodeURIComponent(s.id)}`,
      label: s.name,
    })),
    { id: 'dossiers', href: '/dossiers', label: 'ملفات القضايا' },
    { id: 'writers', href: '/writers', label: 'أقلام' },
  ];

  return `
    ${buildEmergencyBarHtml(settings.emergency)}

    <header class="hp-site-header" data-hp-header>
      <div class="hp-utility-strip">
        <div class="hp-container hp-utility-inner">
          <div class="hp-utility-right">
            <span class="hp-utility-date">
              ${svgIcon('calendar', 'hp-ico hp-ico-xs')}
              <span>${escapeHtmlBasic(todayStr)}</span>
            </span>
            <span class="hp-utility-sep" aria-hidden="true">|</span>
            <span class="hp-utility-tagline">${escapeHtmlBasic(brand.tagline)}</span>
          </div>
          <div class="hp-utility-left">
            <a class="hp-utility-link ${activeLiveCount > 0 ? 'is-live-on' : ''}" href="/live">
              ${activeLiveCount > 0 ? '<span class="hp-live-dot" aria-hidden="true"></span>' : svgIcon('radio', 'hp-ico hp-ico-xs')}
              <span>${activeLiveCount > 0 ? `تغطية حية (${activeLiveCount})` : 'التغطيات الحية'}</span>
            </a>
            <a class="hp-utility-link" href="/rss.xml" title="خلاصة RSS">
              ${svgIcon('rss', 'hp-ico hp-ico-xs')}
              <span>RSS</span>
            </a>
          </div>
        </div>
      </div>

      <div class="hp-masthead-bar">
        <div class="hp-container hp-masthead-inner">
          <button
            type="button"
            class="hp-icon-action hp-mobile-only"
            data-hp-open-drawer
            aria-label="فتح قائمة الأقسام"
            aria-expanded="false"
          >
            ${svgIcon('menu', 'hp-ico')}
          </button>

          <a class="hp-brand-lockup" href="/" aria-label="${escapeHtmlBasic(brand.brandName)} — الصفحة الرئيسية">
            <img
              class="hp-brand-logo"
              src="${escapeHtmlBasic(logoSrc)}"
              alt="${escapeHtmlBasic(brand.brandName)}"
              width="38"
              height="38"
              decoding="async"
            >
            <div class="hp-brand-text">
              <span class="hp-brand-name">${escapeHtmlBasic(brand.brandName)}</span>
              <span class="hp-brand-sub">HUJARIYA PRESS</span>
            </div>
          </a>

          <div class="hp-masthead-actions">
            ${
              activeLiveCount > 0
                ? `
                  <a class="hp-live-pill" href="/live">
                    <span class="hp-live-dot" aria-hidden="true"></span>
                    <span>مباشر</span>
                  </a>
                `
                : ''
            }
            <button
              type="button"
              class="hp-search-trigger"
              data-hp-open-search
              aria-label="البحث في الأخبار"
            >
              ${svgIcon('search', 'hp-ico hp-ico-sm')}
              <span class="hp-desktop-only">ابحث في الأخبار...</span>
            </button>
          </div>
        </div>
      </div>

      <nav class="hp-primary-nav" aria-label="الأقسام الرئيسية">
        <div class="hp-container hp-nav-scroll">
          ${navLinks
            .map(
              (item) => `
                <a
                  class="hp-nav-link ${currentNav === item.id ? 'is-active' : ''}"
                  href="${escapeHtmlBasic(item.href)}"
                  ${currentNav === item.id ? 'aria-current="page"' : ''}
                >${escapeHtmlBasic(item.label)}</a>
              `
            )
            .join('')}
          <a
            class="hp-nav-link is-live-nav ${currentNav === 'live' ? 'is-active' : ''}"
            href="/live"
            ${currentNav === 'live' ? 'aria-current="page"' : ''}
          >
            ${svgIcon('radio', 'hp-ico hp-ico-xs')}
            <span>مباشر</span>
          </a>
        </div>
      </nav>
    </header>

    ${buildBreakingTickerHtml(breakingPosts)}

    <!-- درج التنقل الجانبي للهواتف -->
    <div class="hp-drawer-backdrop" data-hp-drawer hidden>
      <div class="hp-drawer-panel" role="dialog" aria-modal="true" aria-label="قائمة التنقل">
        <div class="hp-drawer-head">
          <span class="hp-drawer-title">${escapeHtmlBasic(brand.brandName)}</span>
          <button type="button" class="hp-icon-action" data-hp-close-drawer aria-label="إغلاق القائمة">
            ${svgIcon('x', 'hp-ico')}
          </button>
        </div>
        <div class="hp-drawer-body">
          <div class="hp-drawer-group-title">الأقسام الإخبارية</div>
          <div class="hp-drawer-links">
            <a class="hp-drawer-link ${currentNav === 'home' ? 'is-active' : ''}" href="/">
              ${svgIcon('home', 'hp-ico hp-ico-sm')}
              <span>الصفحة الرئيسية</span>
            </a>
            ${sections
              .map(
                (s) => `
                  <a
                    class="hp-drawer-link ${currentNav === `section:${s.id}` ? 'is-active' : ''}"
                    href="/section/${encodeURIComponent(s.id)}"
                  >
                    ${svgIcon('chevron-left', 'hp-ico hp-ico-sm')}
                    <span>${escapeHtmlBasic(s.name)}</span>
                  </a>
                `
              )
              .join('')}
          </div>

          <div class="hp-drawer-group-title">مسارات تحريرية</div>
          <div class="hp-drawer-links">
            <a class="hp-drawer-link ${currentNav === 'live' ? 'is-active' : ''}" href="/live">
              ${svgIcon('radio', 'hp-ico hp-ico-sm')}
              <span>التغطيات الحية</span>
            </a>
            <a class="hp-drawer-link ${currentNav === 'dossiers' ? 'is-active' : ''}" href="/dossiers">
              ${svgIcon('folder', 'hp-ico hp-ico-sm')}
              <span>ملفات القضايا الحية</span>
            </a>
            <a class="hp-drawer-link ${currentNav === 'writers' ? 'is-active' : ''}" href="/writers">
              ${svgIcon('feather', 'hp-ico hp-ico-sm')}
              <span>أقلام حجرية برس</span>
            </a>
          </div>

          <div class="hp-drawer-group-title">المؤسسة</div>
          <div class="hp-drawer-links">
            ${Object.values(INSTITUTIONAL_PAGES)
              .map(
                (p) => `
                  <a class="hp-drawer-link" href="/page/${escapeHtmlBasic(p.slug)}">
                    ${svgIcon('book-open', 'hp-ico hp-ico-sm')}
                    <span>${escapeHtmlBasic(p.title)}</span>
                  </a>
                `
              )
              .join('')}
          </div>

          <div class="hp-drawer-group-title">تابعنا وتواصل معنا</div>
          <div style="padding:4px 2px 10px;">
            ${buildSocialIconsRowHtml(contactEmail, { compact: true })}
          </div>
        </div>
      </div>
    </div>

    <!-- نافذة البحث الفوري -->
    <div class="hp-search-backdrop" data-hp-search-modal hidden>
      <div class="hp-search-dialog" role="dialog" aria-modal="true" aria-label="البحث في حجرية برس">
        <form class="hp-search-form" action="/search" method="get">
          <span class="hp-search-form-ico">${svgIcon('search', 'hp-ico')}</span>
          <input
            type="search"
            name="q"
            class="hp-search-input"
            placeholder="ابحث عن خبر، قضية، كاتب، أو منطقة..."
            autocomplete="off"
            required
            data-hp-search-input
          >
          <button type="submit" class="hp-search-submit">بحث</button>
          <button type="button" class="hp-icon-action" data-hp-close-search aria-label="إغلاق البحث">
            ${svgIcon('x', 'hp-ico')}
          </button>
        </form>
        <div class="hp-search-suggestions">
          <span>أقسام شائعة:</span>
          ${sections
            .slice(0, 5)
            .map(
              (s) =>
                `<a class="hp-suggest-chip" href="/section/${encodeURIComponent(s.id)}">${escapeHtmlBasic(
                  s.name
                )}</a>`
            )
            .join('')}
        </div>
      </div>
    </div>
  `;
}

function buildFooterHtml({ settings, contactEmail }) {
  const brand = settings.branding;
  const sections = settings.visibleSections || [];
  const year = new Date().getFullYear();

  return `
    <footer class="hp-site-footer">
      <div class="hp-container hp-footer-grid">
        <div class="hp-footer-brand">
          <div class="hp-footer-logo-row">
            <img
              src="${escapeHtmlBasic(brand.publicLogoUrl || SITE_DEFAULTS.defaultLogoPath)}"
              alt="${escapeHtmlBasic(brand.brandName)}"
              width="34"
              height="34"
              loading="lazy"
            >
            <strong>${escapeHtmlBasic(brand.brandName)}</strong>
          </div>
          <p class="hp-footer-desc">${escapeHtmlBasic(SITE_DEFAULTS.description)}</p>
          ${buildSocialIconsRowHtml(contactEmail)}
          <div class="hp-footer-feeds">
            <a href="/rss.xml">${svgIcon('rss', 'hp-ico hp-ico-xs')}<span>خلاصة RSS</span></a>
            <a href="/sitemap.xml">خريطة الموقع</a>
            <a href="/news-sitemap.xml">خريطة الأخبار</a>
          </div>
        </div>

        <div class="hp-footer-col">
          <h4>الأقسام الإخبارية</h4>
          <ul>
            ${sections
              .slice(0, 8)
              .map(
                (s) =>
                  `<li><a href="/section/${encodeURIComponent(s.id)}">${escapeHtmlBasic(
                    s.name
                  )}</a></li>`
              )
              .join('')}
          </ul>
        </div>

        <div class="hp-footer-col">
          <h4>التغطيات والملفات</h4>
          <ul>
            <li><a href="/live">التغطيات الحية المباشرة</a></li>
            <li><a href="/dossiers">ملفات القضايا الحية</a></li>
            <li><a href="/writers">أقلام حجرية برس</a></li>
            <li><a href="/search">الأرشيف والبحث</a></li>
          </ul>
        </div>

        <div class="hp-footer-col">
          <h4>عن المنصة</h4>
          <ul>
            ${Object.values(INSTITUTIONAL_PAGES)
              .map(
                (p) =>
                  `<li><a href="/page/${escapeHtmlBasic(p.slug)}">${escapeHtmlBasic(
                    p.title
                  )}</a></li>`
              )
              .join('')}
          </ul>
        </div>
      </div>

      <div class="hp-footer-bottom">
        <div class="hp-container hp-footer-bottom-inner">
          <span>© ${year} ${escapeHtmlBasic(brand.brandName)} — جميع الحقوق محفوظة.</span>
          <a dir="ltr" href="${escapeHtmlBasic(buildMailtoHref(contactEmail))}" style="color:inherit;">
            ${escapeHtmlBasic(contactEmail)}
          </a>
        </div>
      </div>
    </footer>
  `;
}

// =============================================================================
// 6. مولّد وثيقة HTML الكاملة مع وسوم الفهرسة الشاملة (SEO + OG + JSON-LD)
// =============================================================================

export function renderHtmlDocument({
  settings,
  origin,
  path = '/',
  title = '',
  description = '',
  ogType = 'website',
  ogImage = '',
  ogImageAlt = '',
  articleMeta = null,
  breadcrumbs = [],
  extraJsonLd = [],
  noindex = false,
  currentNav = 'home',
  activeLiveCount = 0,
  breakingPosts = [],
  showReadingProgress = false,
  contentHtml = '',
}) {
  const brandName = settings.branding?.brandName || SITE_DEFAULTS.brandName;
  const fullTitle = title
    ? `${title} | ${brandName}`
    : `${brandName} — ${settings.branding?.tagline || SITE_DEFAULTS.tagline}`;
  const cleanDesc = String(description || SITE_DEFAULTS.description).trim().slice(0, 260);
  const canonicalUrl = buildAbsoluteUrl(origin, path);
  const contactEmail = resolveContactEmail(settings.ads);
  const resolvedOgImage =
    ogImage && /^https?:\/\//i.test(ogImage)
      ? ogImage
      : buildAbsoluteUrl(origin, SITE_DEFAULTS.defaultOgImagePath);
  const resolvedLogo =
    settings.branding?.publicLogoUrl && /^https?:\/\//i.test(settings.branding.publicLogoUrl)
      ? settings.branding.publicLogoUrl
      : buildAbsoluteUrl(origin, SITE_DEFAULTS.defaultLogoPath);

  const robotsContent = noindex
    ? 'noindex, follow'
    : 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1';

  const sameAsUrls = OFFICIAL_SOCIALS.filter((s) => s.includeInSameAs).map((s) => s.url);

  // بناء الرسم البياني الدلالي (Schema.org JSON-LD @graph)
  const graph = [
    {
      '@type': 'NewsMediaOrganization',
      '@id': `${origin}/#organization`,
      name: brandName,
      url: origin,
      email: contactEmail,
      sameAs: sameAsUrls,
      logo: {
        '@type': 'ImageObject',
        url: resolvedLogo,
      },
      publishingPrinciples: buildAbsoluteUrl(origin, '/page/editorial-policy'),
      contactPoint: [
        {
          '@type': 'ContactPoint',
          contactType: 'editorial',
          email: contactEmail,
          url: buildAbsoluteUrl(origin, '/page/contact'),
          availableLanguage: ['ar'],
        },
        {
          '@type': 'ContactPoint',
          contactType: 'advertising',
          email: contactEmail,
          url: buildAbsoluteUrl(origin, '/page/contact#ads-contact'),
          availableLanguage: ['ar'],
        },
      ],
    },
    {
      '@type': 'WebSite',
      '@id': `${origin}/#website`,
      url: origin,
      name: brandName,
      inLanguage: 'ar',
      publisher: { '@id': `${origin}/#organization` },
      potentialAction: {
        '@type': 'SearchAction',
        target: `${origin}/search?q={search_term_string}`,
        'query-input': 'required name=search_term_string',
      },
    },
  ];

  if (Array.isArray(breadcrumbs) && breadcrumbs.length > 0) {
    graph.push({
      '@type': 'BreadcrumbList',
      itemListElement: breadcrumbs.map((crumb, idx) => ({
        '@type': 'ListItem',
        position: idx + 1,
        name: crumb.name,
        item: buildAbsoluteUrl(origin, crumb.path),
      })),
    });
  }

  for (const node of extraJsonLd || []) {
    if (node && typeof node === 'object') graph.push(node);
  }

  const articleMetaTags = [];
  if (ogType === 'article' && articleMeta) {
    if (articleMeta.publishedTime) {
      articleMetaTags.push(
        `<meta property="article:published_time" content="${escapeHtmlBasic(articleMeta.publishedTime)}">`
      );
    }
    if (articleMeta.modifiedTime) {
      articleMetaTags.push(
        `<meta property="article:modified_time" content="${escapeHtmlBasic(articleMeta.modifiedTime)}">`
      );
    }
    if (articleMeta.section) {
      articleMetaTags.push(
        `<meta property="article:section" content="${escapeHtmlBasic(articleMeta.section)}">`
      );
    }
    for (const tag of (articleMeta.tags || []).slice(0, 6)) {
      articleMetaTags.push(`<meta property="article:tag" content="${escapeHtmlBasic(tag)}">`);
    }
  }

  const customFontsHtml = buildCustomFontsHeadHtml(settings.fonts);

  return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <meta name="theme-color" content="${escapeHtmlBasic(SITE_DEFAULTS.themeColor)}">
  <title>${escapeHtmlBasic(fullTitle)}</title>
  <meta name="description" content="${escapeHtmlBasic(cleanDesc)}">
  <meta name="robots" content="${escapeHtmlBasic(robotsContent)}">
  <link rel="canonical" href="${escapeHtmlBasic(canonicalUrl)}">
  <link rel="alternate" type="application/rss+xml" title="${escapeHtmlBasic(brandName)} RSS" href="${escapeHtmlBasic(buildAbsoluteUrl(origin, '/rss.xml'))}">
  <link rel="icon" type="image/svg+xml" href="${escapeHtmlBasic(SITE_DEFAULTS.defaultLogoPath)}">

  <meta property="og:type" content="${escapeHtmlBasic(ogType)}">
  <meta property="og:site_name" content="${escapeHtmlBasic(brandName)}">
  <meta property="og:locale" content="${escapeHtmlBasic(SITE_DEFAULTS.locale)}">
  <meta property="og:title" content="${escapeHtmlBasic(title || brandName)}">
  <meta property="og:description" content="${escapeHtmlBasic(cleanDesc)}">
  <meta property="og:url" content="${escapeHtmlBasic(canonicalUrl)}">
  <meta property="og:image" content="${escapeHtmlBasic(resolvedOgImage)}">
  <meta property="og:image:alt" content="${escapeHtmlBasic(ogImageAlt || title || brandName)}">
  ${articleMetaTags.join('\n  ')}

  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:site" content="${escapeHtmlBasic(SITE_DEFAULTS.twitterHandle)}">
  <meta name="twitter:title" content="${escapeHtmlBasic(title || brandName)}">
  <meta name="twitter:description" content="${escapeHtmlBasic(cleanDesc)}">
  <meta name="twitter:image" content="${escapeHtmlBasic(resolvedOgImage)}">

  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Alexandria:wght@600;700;800&family=Almarai:wght@400;700;800&display=swap">
  ${customFontsHtml}
  <link rel="stylesheet" href="/assets/css/newsroom.css">

  <script type="application/ld+json">${safeJsonLd({
    '@context': 'https://schema.org',
    '@graph': graph,
  })}</script>
</head>
<body>
  ${showReadingProgress ? '<div class="hp-reading-progress" data-hp-progress aria-hidden="true"></div>' : ''}
  <a class="hp-skip-link" href="#main-content">الانتقال إلى المحتوى</a>

  ${buildHeaderHtml({ settings, contactEmail, currentNav, activeLiveCount, breakingPosts })}

  <main id="main-content" class="hp-main">
    ${contentHtml}
  </main>

  ${buildFooterHtml({ settings, contactEmail })}

  <div class="hp-lightbox" data-hp-lightbox hidden role="dialog" aria-modal="true" aria-label="عرض الصورة">
    <button type="button" class="hp-lightbox-close" data-hp-lightbox-close aria-label="إغلاق الصورة">
      ${svgIcon('x', 'hp-ico')}
    </button>
    <figure class="hp-lightbox-figure">
      <img data-hp-lightbox-img alt="">
      <figcaption data-hp-lightbox-cap></figcaption>
    </figure>
  </div>

  <div class="hp-toast" data-hp-toast role="status" aria-live="polite" hidden></div>
  <script src="/assets/js/site.js" defer></script>
  <script
    src="/assets/js/social-hub.js"
    defer
    data-hp-contact-email="${escapeHtmlBasic(contactEmail)}"
    data-hp-messenger-url="${escapeHtmlBasic(OFFICIAL_CONTACT.messengerUrl)}"
    data-hp-instagram-url="${escapeHtmlBasic(OFFICIAL_CONTACT.instagramUrl)}"
  ></script>
</body>
</html>`;
}

// =============================================================================
// 7. صفحات الحالات الخاصة (الصيانة و 404) ومساعد إرسال استجابة HTML المخزّنة
// =============================================================================

export function renderMaintenancePage({ settings, origin }) {
  const html = renderHtmlDocument({
    settings,
    origin,
    path: '/',
    title: 'تحديث مؤقت للموقع',
    description: 'نجري تحديثاً تقنياً قصيراً لتحسين تجربة القراءة؛ نعود خلال لحظات.',
    noindex: true,
    contentHtml: `
      <div class="hp-container hp-state-wrap">
        <section class="hp-state-card">
          <span class="hp-state-icon">${svgIcon('radio', 'hp-ico hp-ico-lg')}</span>
          <h1>تحديث تقني سريع قيد التنفيذ</h1>
          <p>تعمل فرق ${escapeHtmlBasic(
            settings.branding?.brandName || SITE_DEFAULTS.brandName
          )} على تحديث المنصة؛ نعود للبث الإخباري الكامل خلال دقائق قليلة.</p>
        </section>
      </div>
    `,
  });

  return createHtmlResponse(html, { status: 503, ttlSeconds: 15 });
}

export function renderNotFoundPage({ settings, origin, title = 'الصفحة غير موجودة', message = '' }) {
  const html = renderHtmlDocument({
    settings,
    origin,
    path: '/404',
    title,
    description: message || 'تعذّر العثور على المحتوى المطلوب في أرشيف حجرية برس.',
    noindex: true,
    contentHtml: `
      <div class="hp-container hp-state-wrap">
        <section class="hp-state-card">
          <span class="hp-state-icon">${svgIcon('alert', 'hp-ico hp-ico-lg')}</span>
          <h1>${escapeHtmlBasic(title)}</h1>
          <p>${escapeHtmlBasic(
            message || 'ربما تم نقل الخبر أو تعديل رابطه، يمكنك العودة إلى الرئيسية أو البحث في الأرشيف.'
          )}</p>
          <div class="hp-state-actions">
            <a class="hp-btn-primary" href="/">العودة إلى الرئيسية</a>
            <a class="hp-btn-soft" href="/search">البحث في الأرشيف</a>
          </div>
        </section>
      </div>
    `,
  });

  return createHtmlResponse(html, { status: 404, ttlSeconds: 30 });
}

export function createHtmlResponse(
  html,
  { status = 200, ttlSeconds = 60, method = 'GET' } = {}
) {
  const ttl = Math.max(0, Number(ttlSeconds) || 0);
  const cacheHeader =
    ttl > 0
      ? `public, max-age=${ttl}, s-maxage=${ttl}, stale-while-revalidate=${Math.min(600, ttl * 4)}`
      : 'no-store';

  return new Response(String(method).toUpperCase() === 'HEAD' ? null : html, {
    status,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': cacheHeader,
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'strict-origin-when-cross-origin',
    },
  });
}

// === END OF functions/_lib/layout.js ===
