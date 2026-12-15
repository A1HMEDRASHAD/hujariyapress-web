// =============================================================================
// الإعدادات المركزية لموقع «حجرية برس» العام — Cloudflare Workers / Pages Edge SSR
// مصدر الحقيقة الموحّد للهوية، الأقسام، قنوات التواصل الرسمية، وحسابات المنصات
// =============================================================================

export const SITE_DEFAULTS = Object.freeze({
  brandName: 'حجرية برس',
  tagline: 'منصة إخبارية مستقلة — نرصد الحدث ونكشف الحقيقة',
  description:
    'صحيفة ومنصة إخبارية مستقلة تغطي أخبار الحجرية وتعز واليمن بمهنية وموضوعية، مع تغطيات حية وملفات استقصائية متكاملة.',
  defaultOrigin: 'https://hujariyapress.rawi-ye.com',
  firebaseProjectId: 'rawi-01',
  language: 'ar',
  locale: 'ar_YE',
  themeColor: '#be123c',
  twitterHandle: '@hujariyapress',
  defaultAuthorName: 'حجرية برس',
  defaultLogoPath: '/assets/img/logo-mark.svg',
  defaultOgImagePath: 'https://pub-2dcfd502148d4e73970c604e181b194e.r2.dev/general/2026/12/1797359466168-4e210fe5b08f-og-default.webp',
});

/**
 * قنوات التواصل الرسمية المعتمدة لغرفة الأخبار والإعلانات (ماسنجر + إنستغرام + بريد فقط).
 */
export const OFFICIAL_CONTACT = Object.freeze({
  email: 'hujariyapress@gmail.com',
  messengerUrl: 'https://m.me/hujariyapress.yem',
  messengerHandle: 'hujariyapress.yem',
  instagramUrl: 'https://www.instagram.com/hujariyapress',
  instagramHandle: '@hujariyapress',
  policyNotice:
    'نستقبل الأخبار، طلبات التصحيح وحق الرد، والاستفسارات الإعلانية عبر فيسبوك ماسنجر، إنستغرام، والبريد الإلكتروني فقط.',
});

/**
 * قائمة منصات التواصل الاجتماعي الرسمية القابلة للضغط المباشر والمستخدمة في sameAs.
 */
export const OFFICIAL_SOCIALS = Object.freeze([
  {
    id: 'facebook',
    name: 'فيسبوك',
    handle: 'hujariyapress.yem',
    role: 'الأخبار والتغطيات والتواصل عبر ماسنجر',
    url: 'https://www.facebook.com/hujariyapress.yem',
    icon: 'facebook',
    accent: '#1877f2',
    includeInSameAs: true,
  },
  {
    id: 'whatsapp',
    name: 'قناة واتساب',
    handle: 'قناة حجرية برس',
    role: 'تنبيهات الأخبار العاجلة (للمتابعة فقط)',
    url: 'https://whatsapp.com/channel/0029VbABZYxICVffSHDb2c2V',
    icon: 'whatsapp',
    accent: '#16a34a',
    includeInSameAs: false,
  },
  {
    id: 'telegram',
    name: 'تليجرام',
    handle: '@hujariyapress_ye',
    role: 'النشرة الفورية والأرشيف السريع',
    url: 'https://t.me/hujariyapress_ye',
    icon: 'telegram',
    accent: '#0284c7',
    includeInSameAs: true,
  },
  {
    id: 'instagram',
    name: 'إنستغرام',
    handle: '@hujariyapress',
    role: 'البطاقات الإخبارية والرسائل المباشرة',
    url: 'https://www.instagram.com/hujariyapress',
    icon: 'instagram',
    accent: '#db2777',
    includeInSameAs: true,
  },
  {
    id: 'x',
    name: 'منصة X',
    handle: '@hujariyapress',
    role: 'متابعة التطورات العاجلة لحظة بلحظة',
    url: 'https://x.com/hujariyapress',
    icon: 'x-social',
    accent: '#111827',
    includeInSameAs: true,
  },
  {
    id: 'tiktok',
    name: 'تيك توك',
    handle: '@hujariyapress',
    role: 'المقاطع الإخبارية والتقارير المصوّرة',
    url: 'https://www.tiktok.com/@hujariyapress',
    icon: 'tiktok',
    accent: '#18121a',
    includeInSameAs: true,
  },
]);

export const DEFAULT_SECTIONS = Object.freeze([
  { id: 'local', name: 'أخبار محلية', icon: 'map-pin', visible: true, order: 0 },
  { id: 'politics', name: 'سياسة', icon: 'landmark', visible: true, order: 1 },
  { id: 'economy', name: 'اقتصاد', icon: 'trending-up', visible: true, order: 2 },
  { id: 'reports', name: 'تقارير وتحقيقات', icon: 'newspaper', visible: true, order: 3 },
  { id: 'society', name: 'مجتمع', icon: 'users', visible: true, order: 4 },
  { id: 'opinion', name: 'آراء ومقالات', icon: 'book-open', visible: true, order: 5 },
  { id: 'sports', name: 'رياضة', icon: 'trophy', visible: true, order: 6 },
]);

export const CACHE_TTLS = Object.freeze({
  SETTINGS: 900,     // 15 دقيقة لإعدادات الهوية والأقسام والخطوط والطوارئ (نادراً ما تتغير)
  HOME_LIST: 300,    // 5 دقائق لقائمة الأخبار الرئيسية (توازن بين حداثة الخبر وحماية حصة Firestore)
  ARTICLE: 600,      // 10 دقائق لصفحة المقال المفرد
  LIVE: 90,          // دقيقة ونصف للتغطيات الحية المباشرة
  DOSSIER: 600,      // 10 دقائق لملفات القضايا
  WRITERS: 900,      // 15 دقيقة لأقلام حجرية برس
  SITEMAP: 900,      // 15 دقيقة لخرائط الفهرسة و RSS
});

export const INSTITUTIONAL_PAGES = Object.freeze({
  about: {
    slug: 'about',
    title: 'من نحن',
    description: 'التعريف بمنصة حجرية برس الإخبارية ورسالتها المهنية واستقلاليتها التحريرية.',
  },
  'editorial-policy': {
    slug: 'editorial-policy',
    title: 'السياسة التحريرية ومعايير التحقق',
    description: 'ميثاق العمل الصحفي ومعايير الدقة والتحقق وتصحيح الأخطاء في حجرية برس.',
  },
  privacy: {
    slug: 'privacy',
    title: 'سياسة الخصوصية',
    description: 'سياسة حماية بيانات القراء وملفات الارتباط والإشعارات في موقع حجرية برس.',
  },
  contact: {
    slug: 'contact',
    title: 'اتصل بنا',
    description:
      'قنوات التواصل الرسمية وطلبات الإعلان ومنصات المتابعة المعتمدة لمنصة حجرية برس.',
  },
});

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * استخراج البريد الإلكتروني المعتمد للتواصل والإعلانات:
 * يقبل البريد تلقائياً حتى لو تم إدخاله في خانة التواصل داخل إعدادات الإعلانات بالاستوديو.
 */
export function resolveContactEmail(adsConfig = null) {
  const candidates = [
    adsConfig?.contactEmail,
    adsConfig?.contactWhatsApp,
    OFFICIAL_CONTACT.email,
  ];
  for (const raw of candidates) {
    const cleaned = String(raw || '').trim();
    if (cleaned && EMAIL_PATTERN.test(cleaned)) {
      return cleaned;
    }
  }
  return OFFICIAL_CONTACT.email;
}

/**
 * إنشاء رابط بريد إلكتروني مباشر (mailto:) مع عنوان ونص مبدئي منظّم.
 */
export function buildMailtoHref(email, subject = '', body = '') {
  const safeEmail = EMAIL_PATTERN.test(String(email || '').trim())
    ? String(email).trim()
    : OFFICIAL_CONTACT.email;
  const parts = [];
  if (subject) parts.push(`subject=${encodeURIComponent(subject)}`);
  if (body) parts.push(`body=${encodeURIComponent(body)}`);
  return parts.length > 0 ? `mailto:${safeEmail}?${parts.join('&')}` : `mailto:${safeEmail}`;
}

/**
 * استخراج إعدادات البيئة الحالية مع تحصين النطاق الرسمي ضد روابط pages.dev و workers.dev.
 */
export function resolveRuntimeConfig(env = {}, requestUrl = '') {
  let derivedOrigin = SITE_DEFAULTS.defaultOrigin;
  if (env?.SITE_ORIGIN && /^https?:\/\//i.test(String(env.SITE_ORIGIN))) {
    derivedOrigin = String(env.SITE_ORIGIN).trim().replace(/\/+$/, '');
  } else if (requestUrl) {
    try {
      const parsed = new URL(requestUrl);
      if (parsed.hostname && !/(?:pages|workers)\.dev$/i.test(parsed.hostname)) {
        derivedOrigin = parsed.origin;
      }
    } catch {
      // الإبقاء على النطاق الرسمي الافتراضي للـ Canonical و Sitemap
    }
  }

  return {
    projectId: String(env?.FIREBASE_PROJECT_ID || SITE_DEFAULTS.firebaseProjectId).trim(),
    siteOrigin: derivedOrigin,
    bridgeOrigin: String(env?.BRIDGE_ORIGIN || '').trim().replace(/\/+$/, ''),
    r2PublicUrl: String(env?.R2_PUBLIC_URL || '').trim().replace(/\/+$/, ''),
  };
}

/**
 * بناء رابط المقال الدلالي الموحّد (Canonical) لضمان فهرسة نظيفة بدون تكرار روابط.
 */
export function buildArticlePath(post = {}) {
  const id = encodeURIComponent(String(post.id || '').trim());
  if (!id) return '/';
  const slug = String(post.slug || '').trim();
  return slug ? `/article/${id}/${encodeURIComponent(slug)}` : `/article/${id}`;
}

export function buildAbsoluteUrl(origin, path = '/') {
  const cleanOrigin = String(origin || SITE_DEFAULTS.defaultOrigin).replace(/\/+$/, '');
  if (/^https?:\/\//i.test(String(path || ''))) return String(path);
  const cleanPath = String(path || '/').startsWith('/') ? String(path) : `/${path}`;
  return `${cleanOrigin}${cleanPath}`;
}

// === END OF functions/_lib/config.js ===
