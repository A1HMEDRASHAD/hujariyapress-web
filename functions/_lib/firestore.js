// =============================================================================
// موصّل Firestore REST عالي السرعة مع تخزين طرفي (Edge Cache) وذاكرة عملية (L1)
// وحماية من استنزاف الحصة: رجوع لآخر نسخة ناجحة وقاطع مؤقت عند خطأ 429
// موقع «حجرية برس» العام — يعمل مباشرة على Cloudflare Pages Functions دون SDK ثقيل
// =============================================================================

const DEFAULT_TIMEOUT_MS = 6500;
const SYNTHETIC_CACHE_ORIGIN = 'https://hp-firestore-cache.internal';

function buildFirestoreBaseUrl(projectId) {
  const cleanId = String(projectId || '').trim();
  if (!cleanId) {
    throw new Error('FIREBASE_PROJECT_ID غير مضبوط في إعدادات البيئة.');
  }
  return `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    cleanId
  )}/databases/(default)/documents`;
}

// =============================================================================
// 1. فك ترميز وترميز قيم Firestore REST القياسية
// =============================================================================

export function decodeFirestoreValue(val) {
  if (!val || typeof val !== 'object') return null;

  if ('nullValue' in val) return null;
  if ('booleanValue' in val) return Boolean(val.booleanValue);
  if ('integerValue' in val) return Number(val.integerValue);
  if ('doubleValue' in val) return Number(val.doubleValue);
  if ('stringValue' in val) return String(val.stringValue);
  if ('timestampValue' in val) return String(val.timestampValue);
  if ('referenceValue' in val) return String(val.referenceValue);
  if ('bytesValue' in val) return String(val.bytesValue);

  if ('geoPointValue' in val && val.geoPointValue) {
    return {
      latitude: Number(val.geoPointValue.latitude || 0),
      longitude: Number(val.geoPointValue.longitude || 0),
    };
  }

  if ('arrayValue' in val) {
    const arr = Array.isArray(val.arrayValue?.values) ? val.arrayValue.values : [];
    return arr.map((item) => decodeFirestoreValue(item));
  }

  if ('mapValue' in val) {
    const fields = val.mapValue?.fields || {};
    const out = {};
    for (const [k, v] of Object.entries(fields)) {
      out[k] = decodeFirestoreValue(v);
    }
    return out;
  }

  return null;
}

export function decodeFirestoreDocument(docObj) {
  if (!docObj || typeof docObj !== 'object' || !docObj.name) return null;
  const parts = String(docObj.name).split('/');
  const id = parts[parts.length - 1] || '';
  const fields = docObj.fields || {};
  const data = {};

  for (const [k, v] of Object.entries(fields)) {
    data[k] = decodeFirestoreValue(v);
  }

  return {
    id,
    data,
    createTime: docObj.createTime || null,
    updateTime: docObj.updateTime || null,
  };
}

export function encodeFirestoreValue(value) {
  if (value === null || value === undefined) {
    return { nullValue: null };
  }
  if (typeof value === 'boolean') {
    return { booleanValue: value };
  }
  if (typeof value === 'number') {
    if (Number.isInteger(value)) {
      return { integerValue: String(value) };
    }
    return { doubleValue: value };
  }
  if (value instanceof Date) {
    return { timestampValue: value.toISOString() };
  }
  if (typeof value === 'string') {
    return { stringValue: value };
  }
  if (Array.isArray(value)) {
    return {
      arrayValue: {
        values: value.map((item) => encodeFirestoreValue(item)),
      },
    };
  }
  if (typeof value === 'object') {
    const fields = {};
    for (const [k, v] of Object.entries(value)) {
      if (v !== undefined) {
        fields[k] = encodeFirestoreValue(v);
      }
    }
    return { mapValue: { fields } };
  }
  return { stringValue: String(value) };
}

// =============================================================================
// 2. طبقة التخزين الطرفي في Cloudflare (Edge Cache) ومهلة الشبكة
// =============================================================================

function getEdgeCache() {
  try {
    if (typeof caches !== 'undefined' && caches.default) {
      return caches.default;
    }
  } catch {
    // بيئة محلية بدون caches.default
  }
  return null;
}

function hashCacheKey(rawKey) {
  let h1 = 0xdeadbeef ^ rawKey.length;
  let h2 = 0x41c6ce57 ^ rawKey.length;
  for (let i = 0; i < rawKey.length; i += 1) {
    const ch = rawKey.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 =
    Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^
    Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 =
    Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^
    Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return `${(h2 >>> 0).toString(36)}-${(h1 >>> 0).toString(36)}`;
}

async function readFromEdgeCache(cacheKey) {
  const cache = getEdgeCache();
  if (!cache) return undefined;
  try {
    const req = new Request(`${SYNTHETIC_CACHE_ORIGIN}/${hashCacheKey(cacheKey)}`, {
      method: 'GET',
    });
    const hit = await cache.match(req);
    if (!hit) return undefined;
    return await hit.json();
  } catch {
    return undefined;
  }
}

function writeToEdgeCache(cacheKey, payload, ttlSeconds, waitUntil = null) {
  const cache = getEdgeCache();
  const ttl = Math.max(0, Number(ttlSeconds) || 0);
  if (!cache || ttl <= 0) return;

  try {
    const req = new Request(`${SYNTHETIC_CACHE_ORIGIN}/${hashCacheKey(cacheKey)}`, {
      method: 'GET',
    });
    const res = new Response(JSON.stringify(payload), {
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': `public, max-age=${ttl}`,
      },
    });
    const putPromise = cache.put(req, res).catch(() => {});
    if (typeof waitUntil === 'function') {
      waitUntil(putPromise);
    }
  } catch {
    // تجاهل أي فشل عابر في التخزين الطرفي
  }
}

// -----------------------------------------------------------------------------
// ذاكرة L1 داخل العملية + قاطع حماية الحصة (429)
// caches.default محلي لكل مركز بيانات ويُتجاهل على *.pages.dev و*.workers.dev،
// فتغطي L1 هذه الفجوات داخل عمر نسخة الـ Worker الواحدة، وتحتفظ بآخر نسخة
// ناجحة للرجوع إليها عند الفشل بدل إفراغ الصفحة أو ضرب Firestore بلا توقف.
// -----------------------------------------------------------------------------
const L1_MAX_ENTRIES = 256;
const QUOTA_CIRCUIT_MS = 60_000;
const l1Cache = new Map(); // cacheKey -> { payload, expiresAt }
let quotaBlockedUntil = 0;

function readFreshFromL1(cacheKey) {
  const entry = l1Cache.get(cacheKey);
  if (!entry || entry.expiresAt <= Date.now()) return undefined;
  return entry.payload;
}

function readStaleFromL1(cacheKey) {
  const entry = l1Cache.get(cacheKey);
  return entry ? entry.payload : undefined;
}

function writeToL1(cacheKey, payload, ttlSeconds) {
  const ttl = Math.max(0, Number(ttlSeconds) || 0);
  if (ttl <= 0) return;
  if (!l1Cache.has(cacheKey) && l1Cache.size >= L1_MAX_ENTRIES) {
    // إخلاء الأقدم إدخالاً حتى لا تنمو الذاكرة بلا حد
    l1Cache.delete(l1Cache.keys().next().value);
  }
  l1Cache.set(cacheKey, { payload, expiresAt: Date.now() + ttl * 1000 });
}

function isQuotaCircuitOpen() {
  return Date.now() < quotaBlockedUntil;
}

function tripQuotaCircuit() {
  quotaBlockedUntil = Date.now() + QUOTA_CIRCUIT_MS;
}

/** قراءة طازجة: L1 أولاً ثم الكاش الطرفي، مع ترقية نتيجة الكاش الطرفي إلى L1. */
async function readFreshCachedPayload(cacheKey, ttlSeconds) {
  const fromL1 = readFreshFromL1(cacheKey);
  if (fromL1 !== undefined) return fromL1;
  const fromEdge = await readFromEdgeCache(cacheKey);
  if (fromEdge !== undefined) {
    writeToL1(cacheKey, fromEdge, ttlSeconds);
    return fromEdge;
  }
  return undefined;
}

/** كتابة مزدوجة: L1 + الكاش الطرفي. */
function writeCachedPayload(cacheKey, payload, ttlSeconds, waitUntil = null) {
  writeToL1(cacheKey, payload, ttlSeconds);
  writeToEdgeCache(cacheKey, payload, ttlSeconds, waitUntil);
}

async function fetchJsonWithTimeout(url, options = {}, timeoutMs = DEFAULT_TIMEOUT_MS) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, {
      ...options,
      signal: controller.signal,
    });
    return response;
  } finally {
    clearTimeout(timer);
  }
}

// =============================================================================
// 3. عمليات القراءة العامة من Firestore (وثيقة، مجموعة، واستعلام مهيكل)
// =============================================================================

/**
 * قراءة وثيقة واحدة من Firestore (مثل system_settings/branding أو posts/{id}).
 */
export async function getFirestoreDoc(
  projectId,
  docPath,
  { ttlSeconds = 60, waitUntil = null, bypassCache = false } = {}
) {
  const cleanPath = String(docPath || '')
    .replace(/^\/+|\/+$/g, '')
    .trim();
  if (!cleanPath) return null;

  const cacheKey = `doc:${projectId}:${cleanPath}`;
  if (!bypassCache && ttlSeconds > 0) {
    const cached = await readFreshCachedPayload(cacheKey, ttlSeconds);
    if (cached !== undefined) {
      return cached.found ? cached.doc : null;
    }
    if (isQuotaCircuitOpen()) {
      const stale = readStaleFromL1(cacheKey);
      return stale !== undefined && stale.found ? stale.doc : null;
    }
  }

  const url = `${buildFirestoreBaseUrl(projectId)}/${cleanPath
    .split('/')
    .map((seg) => encodeURIComponent(seg))
    .join('/')}`;

  try {
    const res = await fetchJsonWithTimeout(url, {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });

    if (res.status === 404) {
      writeCachedPayload(cacheKey, { found: false, doc: null }, Math.min(ttlSeconds, 30), waitUntil);
      return null;
    }
    if (!res.ok) {
      if (res.status === 429) tripQuotaCircuit();
      const stale = readStaleFromL1(cacheKey);
      return stale !== undefined && stale.found ? stale.doc : null;
    }

    const raw = await res.json();
    const decoded = decodeFirestoreDocument(raw);
    if (decoded) {
      writeCachedPayload(cacheKey, { found: true, doc: decoded }, ttlSeconds, waitUntil);
    }
    return decoded;
  } catch {
    const stale = readStaleFromL1(cacheKey);
    return stale !== undefined && stale.found ? stale.doc : null;
  }
}

/**
 * جلب وثائق مجموعة كاملة أو فرعية (مثل public_writers أو live_coverages/{id}/updates).
 */
export async function listFirestoreCollection(
  projectId,
  collectionPath,
  { pageSize = 100, orderBy = '', ttlSeconds = 60, waitUntil = null, bypassCache = false } = {}
) {
  const cleanPath = String(collectionPath || '')
    .replace(/^\/+|\/+$/g, '')
    .trim();
  if (!cleanPath) return [];

  const limit = Math.max(1, Math.min(300, Number(pageSize) || 100));
  const cacheKey = `col:${projectId}:${cleanPath}:${limit}:${orderBy}`;

  if (!bypassCache && ttlSeconds > 0) {
    const cached = await readFreshCachedPayload(cacheKey, ttlSeconds);
    if (cached !== undefined && Array.isArray(cached.items)) {
      return cached.items;
    }
    if (isQuotaCircuitOpen()) {
      const stale = readStaleFromL1(cacheKey);
      return stale !== undefined && Array.isArray(stale.items) ? stale.items : [];
    }
  }

  const encodedPath = cleanPath
    .split('/')
    .map((seg) => encodeURIComponent(seg))
    .join('/');
  const params = new URLSearchParams({ pageSize: String(limit) });
  if (orderBy) params.set('orderBy', orderBy);

  const url = `${buildFirestoreBaseUrl(projectId)}/${encodedPath}?${params.toString()}`;

  try {
    const res = await fetchJsonWithTimeout(url, {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });

    if (!res.ok) {
      if (res.status === 429) tripQuotaCircuit();
      const stale = readStaleFromL1(cacheKey);
      return stale !== undefined && Array.isArray(stale.items) ? stale.items : [];
    }

    const json = await res.json();
    const docs = Array.isArray(json.documents) ? json.documents : [];
    const items = docs.map((d) => decodeFirestoreDocument(d)).filter(Boolean);

    writeCachedPayload(cacheKey, { items }, ttlSeconds, waitUntil);
    return items;
  } catch {
    const stale = readStaleFromL1(cacheKey);
    return stale !== undefined && Array.isArray(stale.items) ? stale.items : [];
  }
}

/**
 * تنفيذ استعلام StructuredQuery متقدم على Firestore (مع تخزين طرفي في Cloudflare).
 */
export async function runFirestoreQuery(
  projectId,
  structuredQuery,
  { parentPath = '', ttlSeconds = 60, waitUntil = null, bypassCache = false } = {}
) {
  if (!structuredQuery || typeof structuredQuery !== 'object') return [];

  const cleanParent = String(parentPath || '')
    .replace(/^\/+|\/+$/g, '')
    .trim();
  const bodyString = JSON.stringify({ structuredQuery });
  const cacheKey = `qry:${projectId}:${cleanParent}:${bodyString}`;

  if (!bypassCache && ttlSeconds > 0) {
    const cached = await readFreshCachedPayload(cacheKey, ttlSeconds);
    if (cached !== undefined && Array.isArray(cached.items)) {
      return cached.items;
    }
    if (isQuotaCircuitOpen()) {
      const stale = readStaleFromL1(cacheKey);
      return stale !== undefined && Array.isArray(stale.items) ? stale.items : [];
    }
  }

  const base = buildFirestoreBaseUrl(projectId);
  const encodedParent = cleanParent
    ? `/${cleanParent
        .split('/')
        .map((seg) => encodeURIComponent(seg))
        .join('/')}`
    : '';
  const url = `${base}${encodedParent}:runQuery`;

  try {
    const res = await fetchJsonWithTimeout(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: bodyString,
    });

    if (!res.ok) {
      if (res.status === 429) tripQuotaCircuit();
      const stale = readStaleFromL1(cacheKey);
      return stale !== undefined && Array.isArray(stale.items) ? stale.items : [];
    }

    const rows = await res.json();
    if (!Array.isArray(rows)) return [];

    const items = rows
      .map((row) => (row && row.document ? decodeFirestoreDocument(row.document) : null))
      .filter(Boolean);

    writeCachedPayload(cacheKey, { items }, ttlSeconds, waitUntil);
    return items;
  } catch {
    const stale = readStaleFromL1(cacheKey);
    return stale !== undefined && Array.isArray(stale.items) ? stale.items : [];
  }
}

/**
 * مساعد مختصر لبناء فلتر حقل واحد داخل structuredQuery.
 */
export function buildFieldFilter(fieldPath, op, value) {
  return {
    fieldFilter: {
      field: { fieldPath: String(fieldPath) },
      op: String(op),
      value: encodeFirestoreValue(value),
    },
  };
}

// === END OF functions/_lib/firestore.js ===
