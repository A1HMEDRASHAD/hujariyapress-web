// =============================================================================
// الإعدادات المركزية لموقع «حجرية برس» العام — Cloudflare Pages Edge SSR
// متوافق 100% مع قاعدة بيانات استوديو حجرية برس (Firestore + Cloudflare R2)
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
  defaultAuthorName: 'حجرية برس',
  defaultLogoPath: '/assets/img/logo-mark.svg',
  defaultOgImagePath: '/assets/img/og-default.svg',
});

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
  SETTINGS: 180,     // 3 دقائق لإعدادات الهوية والأقسام والخطوط والطوارئ
  HOME_LIST: 60,     // دقيقة واحدة لقائمة الأخبار الرئيسية (تحديث سريع + ضغط شبه معدوم)
  ARTICLE: 120,      // دقيقتان لصفحة المقال المفرد
  LIVE: 20,          // 20 ثانية للتغطيات الحية المباشرة
  DOSSIER: 120,      // دقيقتان لملفات القضايا
  WRITERS: 300,      // 5 دقائق لأقلام حجرية برس
  SITEMAP: 180,      // 3 دقائق لخرائط الفهرسة و RSS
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
    description: 'قنوات التواصل الرسمية مع غرفة أخبار وإدارة تحرير حجرية برس.',
  },
});

/**
 * استخراج إعدادات البيئة الحالية من Cloudflare Pages مع قيم احتياطية آمنة.
 */
export function resolveRuntimeConfig(env = {}, requestUrl = '') {
  let derivedOrigin = SITE_DEFAULTS.defaultOrigin;
  if (env?.SITE_ORIGIN && /^https?:\/\//i.test(String(env.SITE_ORIGIN))) {
    derivedOrigin = String(env.SITE_ORIGIN).trim().replace(/\/+$/, '');
  } else if (requestUrl) {
    try {
      const parsed = new URL(requestUrl);
      if (parsed.hostname && !/pages\.dev$/i.test(parsed.hostname)) {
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
  const cleanPath = String(path || '/').startsWith('/') ? String(path) : `/${path}`;
  return `${cleanOrigin}${cleanPath}`;
}

// === END OF functions/_lib/config.js ===
