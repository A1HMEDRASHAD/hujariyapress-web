// =============================================================================
// محرك البحث الخوارزمي العميق والأرشيف الشامل — موقع «حجرية برس» (Edge SSR)
// المسار: /search — معالجة لغوية عربية + تجذيع خفيف + ترتيب BM25/IDF متعدد الحقول
// + بحث داخل المتن الكامل + مشغّلات ("عبارة" و -استبعاد) + تسامح إملائي (هل تقصد؟)
// + بحث موحّد (مقالات، ملفات قضايا، تغطيات حية، أقلام) + فلاتر وترقيم صفحات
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
  formatArabicDate,
  formatRelativeArabicTime,
  renderAdSlot,
  renderHtmlDocument,
  renderMaintenancePage,
  renderPostCard,
  svgIcon,
} from './_lib/layout.js';

const RESULTS_PER_PAGE = 12;
const DAY_MS = 24 * 60 * 60 * 1000;

const ARABIC_STOP_WORDS = new Set([
  'في', 'من', 'الي', 'علي', 'عن', 'مع', 'هذا', 'هذه', 'هؤلاء', 'ذلك', 'تلك',
  'التي', 'الذي', 'الذين', 'اللاتي', 'هو', 'هي', 'هم', 'هن', 'ان', 'انه', 'انها',
  'كان', 'كانت', 'يكون', 'تكون', 'قد', 'لقد', 'لم', 'لن', 'لا', 'ما', 'ماذا',
  'متي', 'اين', 'كيف', 'هل', 'او', 'ثم', 'بل', 'حتي', 'منذ', 'بين', 'خلال',
  'بعد', 'قبل', 'حول', 'ضد', 'نحو', 'عند', 'لدى', 'لدي', 'كما', 'بينما',
  'تم', 'تتم', 'يتم', 'كل', 'بعض', 'غير', 'اي', 'ايه', 'اليوم', 'امس', 'غدا',
  'the', 'and', 'for', 'with', 'from', 'that', 'this',
]);

const ARABIC_PREFIXES = ['وال', 'بال', 'كال', 'فال', 'لل', 'ال'];
const ARABIC_SUFFIXES = ['ون', 'ين', 'ات', 'ان', 'ها', 'هم', 'هن', 'كم', 'كن', 'نا', 'يه', 'ه', 'ي'];

// =============================================================================
// 1. نواة المعالجة اللغوية العربية والتجذيع الخفيف (Arabic NLP Core)
// =============================================================================

function safeDecode(raw = '') {
  try {
    return decodeURIComponent(String(raw || '')).trim();
  } catch {
    return String(raw || '').trim();
  }
}

function stripHtmlToPlain(html = '') {
  return String(html || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeArabic(raw = '') {
  return String(raw || '')
    .toLowerCase()
    .replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[^\u0600-\u06FFa-z0-9\s]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function lightStemArabic(token = '') {
  let w = String(token || '').trim();
  if (w.length < 4 || !/[\u0600-\u06FF]/.test(w)) return w;

  for (const pre of ARABIC_PREFIXES) {
    if (w.startsWith(pre) && w.length - pre.length >= 3) {
      w = w.slice(pre.length);
      break;
    }
  }

  if (w.length >= 5 && (w.startsWith('و') || w.startsWith('ف') || w.startsWith('ب') || w.startsWith('ل'))) {
    w = w.slice(1);
  }

  for (const suf of ARABIC_SUFFIXES) {
    if (w.endsWith(suf) && w.length - suf.length >= 3) {
      w = w.slice(0, -suf.length);
      break;
    }
  }

  return w;
}

function tokenizeNormalized(normalizedText = '') {
  if (!normalizedText) return [];
  return normalizedText.split(' ').filter((w) => w.length >= 2);
}

function parseSearchQuery(rawQuery = '') {
  const cleaned = String(rawQuery || '').trim().slice(0, 140);
  if (!cleaned) {
    return {
      raw: '',
      normalizedFull: '',
      phrases: [],
      excluded: [],
      terms: [],
      hasQuery: false,
    };
  }

  const phrases = [];
  let remainder = cleaned.replace(/(?:"([^"]+)"|«([^»]+)»)/g, (_m, p1, p2) => {
    const norm = normalizeArabic(p1 || p2 || '');
    if (norm.length >= 2) phrases.push(norm);
    return ' ';
  });

  const excluded = [];
  remainder = remainder.replace(/(?:^|\s)-([^\s]+)/g, (_m, exWord) => {
    const norm = normalizeArabic(exWord);
    if (norm.length >= 2) {
      excluded.push({ norm, stem: lightStemArabic(norm) });
    }
    return ' ';
  });

  const rawTokens = tokenizeNormalized(normalizeArabic(remainder));
  const nonStopTokens = rawTokens.filter((t) => !ARABIC_STOP_WORDS.has(t));
  const activeTokens = nonStopTokens.length > 0 ? nonStopTokens : rawTokens;

  for (const ph of phrases) {
    for (const w of tokenizeNormalized(ph)) {
      if (!ARABIC_STOP_WORDS.has(w)) activeTokens.push(w);
    }
  }

  const seen = new Set();
  const terms = [];
  for (const tok of activeTokens) {
    if (seen.has(tok)) continue;
    seen.add(tok);
    terms.push({
      norm: tok,
      stem: lightStemArabic(tok),
    });
    if (terms.length >= 10) break;
  }

  return {
    raw: cleaned,
    normalizedFull: normalizeArabic(cleaned),
    phrases,
    excluded,
    terms,
    hasQuery: phrases.length > 0 || terms.length > 0,
  };
}

// =============================================================================
// 2. مسافة التحرير السريعة (Bounded Levenshtein) للتسامح الإملائي و «هل تقصد؟»
// =============================================================================

function boundedLevenshtein(a, b, maxDist = 2) {
  const m = a.length;
  const n = b.length;
  if (Math.abs(m - n) > maxDist) return maxDist + 1;
  if (a === b) return 0;

  let prev = new Array(n + 1);
  let curr = new Array(n + 1);
  for (let j = 0; j <= n; j += 1) prev[j] = j;

  for (let i = 1; i <= m; i += 1) {
    curr[0] = i;
    let rowMin = curr[0];
    const ca = a.charCodeAt(i - 1);

    for (let j = 1; j <= n; j += 1) {
      const cost = ca === b.charCodeAt(j - 1) ? 0 : 1;
      const val = Math.min(
        prev[j] + 1,
        curr[j - 1] + 1,
        prev[j - 1] + cost
      );
      curr[j] = val;
      if (val < rowMin) rowMin = val;
    }

    if (rowMin > maxDist) return maxDist + 1;
    const tmp = prev;
    prev = curr;
    curr = tmp;
  }

  return prev[n];
}

function buildFieldIndex(rawText = '') {
  const norm = normalizeArabic(rawText);
  const words = tokenizeNormalized(norm);
  const wordSet = new Set(words);
  const stemSet = new Set();
  const tfMap = new Map();

  for (const w of words) {
    const s = lightStemArabic(w);
    stemSet.add(s);
    tfMap.set(w, (tfMap.get(w) || 0) + 1);
    if (s !== w) {
      tfMap.set(s, (tfMap.get(s) || 0) + 0.75);
    }
  }

  return { norm, words, wordSet, stemSet, tfMap };
}

function scoreFieldForTerm(fieldIdx, term, weight, { allowFuzzy = false } = {}) {
  if (!fieldIdx || !fieldIdx.norm) return { score: 0, matched: false, fuzzyWord: '' };

  if (fieldIdx.wordSet.has(term.norm)) {
    const tf = fieldIdx.tfMap.get(term.norm) || 1;
    const sat = (tf * 2.2) / (tf + 1.2);
    return { score: weight * sat, matched: true, fuzzyWord: '' };
  }

  if (term.stem.length >= 3 && fieldIdx.stemSet.has(term.stem)) {
    const tf = fieldIdx.tfMap.get(term.stem) || 1;
    const sat = (tf * 1.9) / (tf + 1.4);
    return { score: weight * 0.78 * sat, matched: true, fuzzyWord: '' };
  }

  if (term.norm.length >= 3) {
    for (const w of fieldIdx.wordSet) {
      if (w.startsWith(term.norm) || (term.stem.length >= 3 && w.startsWith(term.stem))) {
        return { score: weight * 0.62, matched: true, fuzzyWord: '' };
      }
    }
  }

  if (allowFuzzy && term.norm.length >= 4) {
    const maxDist = term.norm.length >= 7 ? 2 : 1;
    let bestDist = maxDist + 1;
    let bestWord = '';

    for (const w of fieldIdx.wordSet) {
      if (Math.abs(w.length - term.norm.length) > maxDist) continue;
      if (w[0] !== term.norm[0] && w[w.length - 1] !== term.norm[term.norm.length - 1]) continue;
      const dist = boundedLevenshtein(term.norm, w, maxDist);
      if (dist < bestDist) {
        bestDist = dist;
        bestWord = w;
        if (dist === 1) break;
      }
    }

    if (bestDist <= maxDist && bestWord) {
      const factor = bestDist === 1 ? 0.52 : 0.34;
      return { score: weight * factor, matched: true, fuzzyWord: bestWord };
    }
  }

  return { score: 0, matched: false, fuzzyWord: '' };
}

function containsExcludedTerms(combinedNorm, combinedStems, excluded = []) {
  for (const ex of excluded) {
    if (combinedNorm.includes(ex.norm) || combinedStems.has(ex.stem)) {
      return true;
    }
  }
  return false;
}

// =============================================================================
// 3. استخراج المقتطف السياقي الذكي وتظليل الكلمات المطابقة بأمان ضد XSS
// =============================================================================

function highlightTextSafe(rawText = '', queryObj) {
  const clean = String(rawText || '').trim();
  if (!clean) return '';
  if (!queryObj || !queryObj.hasQuery) return escapeHtmlBasic(clean);

  const termNorms = new Set(queryObj.terms.map((t) => t.norm));
  const termStems = new Set(queryObj.terms.map((t) => t.stem).filter((s) => s.length >= 3));

  const parts = clean.split(/(\s+)/);
  return parts
    .map((part) => {
      if (!part || /^\s+$/.test(part)) return part;
      const norm = normalizeArabic(part);
      if (!norm) return escapeHtmlBasic(part);

      const stem = lightStemArabic(norm);
      let isMatch = termNorms.has(norm) || (stem.length >= 3 && termStems.has(stem));

      if (!isMatch && norm.length >= 3) {
        for (const tn of termNorms) {
          if (tn.length >= 3 && norm.startsWith(tn)) {
            isMatch = true;
            break;
          }
        }
      }

      const escaped = escapeHtmlBasic(part);
      return isMatch
        ? `<mark style="background:var(--hp-rose-100);color:var(--hp-crimson-dark);padding:0 3px;border-radius:5px;font-weight:800;">${escaped}</mark>`
        : escaped;
    })
    .join('');
}

function buildSmartContextSnippet(plainBody = '', fallbackExcerpt = '', queryObj, maxChars = 230) {
  const body = String(plainBody || '').trim();
  const fallback = String(fallbackExcerpt || '').trim();

  if (!queryObj || !queryObj.hasQuery || !body) {
    const base = fallback || body;
    return base.length > maxChars ? `${base.slice(0, maxChars).replace(/\s+\S*$/, '')}...` : base;
  }

  const words = body.split(/\s+/).filter(Boolean);
  if (words.length <= 34) return body;

  const termNorms = new Set(queryObj.terms.map((t) => t.norm));
  const termStems = new Set(queryObj.terms.map((t) => t.stem).filter((s) => s.length >= 3));

  let bestIdx = -1;
  let bestScore = 0;

  for (let i = 0; i < words.length; i += 1) {
    const nw = normalizeArabic(words[i]);
    if (!nw) continue;
    const sw = lightStemArabic(nw);
    if (termNorms.has(nw) || (sw.length >= 3 && termStems.has(sw))) {
      let windowHits = 0;
      const wEnd = Math.min(words.length, i + 16);
      for (let j = i; j < wEnd; j += 1) {
        const jn = normalizeArabic(words[j]);
        const js = lightStemArabic(jn);
        if (termNorms.has(jn) || (js.length >= 3 && termStems.has(js))) {
          windowHits += 1;
        }
      }
      if (windowHits > bestScore) {
        bestScore = windowHits;
        bestIdx = i;
        if (windowHits >= queryObj.terms.length) break;
      }
    }
  }

  if (bestIdx === -1) {
    const base = fallback || body;
    return base.length > maxChars ? `${base.slice(0, maxChars).replace(/\s+\S*$/, '')}...` : base;
  }

  const startWord = Math.max(0, bestIdx - 8);
  const endWord = Math.min(words.length, startWord + 32);
  const slice = words.slice(startWord, endWord).join(' ');
  const prefix = startWord > 0 ? '... ' : '';
  const suffix = endWord < words.length ? ' ...' : '';
  return `${prefix}${slice}${suffix}`;
}

// =============================================================================
// 4. محرك الفهرسة اللحظية والتقييم الخوارزمي (IDF + Multi-Entity Ranking)
// =============================================================================

function computeCorpusIdf(queryTerms, indexedPosts) {
  const N = Math.max(1, indexedPosts.length);
  const idfMap = new Map();

  for (const term of queryTerms) {
    let df = 0;
    for (const item of indexedPosts) {
      if (
        item.allWordSet.has(term.norm) ||
        (term.stem.length >= 3 && item.allStemSet.has(term.stem))
      ) {
        df += 1;
      }
    }
    const idf = Math.log(1 + (N - df + 0.5) / (df + 0.5)) + 0.65;
    idfMap.set(term.norm, idf);
  }

  return idfMap;
}

function runDeepSearchEngine({
  queryObj,
  posts,
  dossiers,
  liveList,
  writers,
  sectionFilter,
  govFilter,
  periodFilter,
  sortMode,
}) {
  const nowMs = Date.now();
  const periodCutoffMs =
    periodFilter === '24h'
      ? nowMs - DAY_MS
      : periodFilter === '7d'
      ? nowMs - 7 * DAY_MS
      : periodFilter === '30d'
      ? nowMs - 30 * DAY_MS
      : 0;

  const prefilteredPosts = posts.filter((p) => {
    if (sectionFilter && p.sectionId !== sectionFilter) return false;
    if (govFilter && p.governorateName !== govFilter && p.governorateId !== govFilter) {
      return false;
    }
    if (periodCutoffMs > 0 && p.publishedAtMs < periodCutoffMs) return false;
    return true;
  });

  if (!queryObj.hasQuery) {
    const orderedPosts =
      sortMode === 'oldest'
        ? [...prefilteredPosts].sort((a, b) => a.publishedAtMs - b.publishedAtMs)
        : [...prefilteredPosts].sort((a, b) => b.publishedAtMs - a.publishedAtMs);

    return {
      postHits: orderedPosts.map((post) => ({
        post,
        score: 0,
        snippet: post.excerpt || post.lead || '',
        matchedInBodyOnly: false,
      })),
      dossierHits: sectionFilter
        ? dossiers.filter((d) => d.sectionId === sectionFilter)
        : dossiers.slice(0, 6),
      liveHits: sectionFilter
        ? liveList.filter((l) => l.sectionId === sectionFilter)
        : liveList.slice(0, 6),
      writerHits: writers.slice(0, 8),
      didYouMean: '',
    };
  }

  const indexedPosts = prefilteredPosts.map((post) => {
    const plainBody = stripHtmlToPlain(post.bodyHtml || '');
    const titleIdx = buildFieldIndex(post.title);
    const leadIdx = buildFieldIndex(`${post.lead} ${post.excerpt}`);
    const metaIdx = buildFieldIndex(
      `${(post.tags || []).join(' ')} ${post.sectionName} ${post.subcategory} ${post.governorateName} ${post.publicAuthorName} ${post.sourceLabel}`
    );
    const bodyIdx = buildFieldIndex(plainBody);

    const allWordSet = new Set([
      ...titleIdx.wordSet,
      ...leadIdx.wordSet,
      ...metaIdx.wordSet,
      ...bodyIdx.wordSet,
    ]);
    const allStemSet = new Set([
      ...titleIdx.stemSet,
      ...leadIdx.stemSet,
      ...metaIdx.stemSet,
      ...bodyIdx.stemSet,
    ]);
    const combinedNorm = `${titleIdx.norm} ${leadIdx.norm} ${metaIdx.norm} ${bodyIdx.norm}`;

    return {
      post,
      plainBody,
      titleIdx,
      leadIdx,
      metaIdx,
      bodyIdx,
      allWordSet,
      allStemSet,
      combinedNorm,
    };
  });

  const idfMap = computeCorpusIdf(queryObj.terms, indexedPosts);
  const fuzzyCorrectionVotes = new Map();

  const postHits = [];
  for (const item of indexedPosts) {
    if (
      queryObj.excluded.length > 0 &&
      containsExcludedTerms(item.combinedNorm, item.allStemSet, queryObj.excluded)
    ) {
      continue;
    }

    let phrasesOk = true;
    let score = 0;
    for (const ph of queryObj.phrases) {
      if (item.titleIdx.norm.includes(ph)) {
        score += 50;
      } else if (item.leadIdx.norm.includes(ph) || item.metaIdx.norm.includes(ph)) {
        score += 30;
      } else if (item.bodyIdx.norm.includes(ph)) {
        score += 18;
      } else {
        phrasesOk = false;
        break;
      }
    }
    if (!phrasesOk) continue;

    if (queryObj.terms.length >= 2 && queryObj.normalizedFull.length >= 4) {
      if (item.titleIdx.norm.includes(queryObj.normalizedFull)) score += 32;
      else if (item.leadIdx.norm.includes(queryObj.normalizedFull)) score += 16;
      else if (item.bodyIdx.norm.includes(queryObj.normalizedFull)) score += 9;
    }

    let matchedTermsCount = 0;
    let titleOrMetaMatched = false;

    for (const term of queryObj.terms) {
      const idf = idfMap.get(term.norm) || 1;
      const tRes = scoreFieldForTerm(item.titleIdx, term, 14 * idf, { allowFuzzy: true });
      const mRes = scoreFieldForTerm(item.metaIdx, term, 11 * idf, { allowFuzzy: true });
      const lRes = scoreFieldForTerm(item.leadIdx, term, 6.5 * idf, { allowFuzzy: false });
      const bRes = scoreFieldForTerm(item.bodyIdx, term, 3.2 * idf, { allowFuzzy: false });

      const termScore = tRes.score + mRes.score + lRes.score + bRes.score;
      if (termScore > 0) {
        matchedTermsCount += 1;
        score += termScore;
        if (tRes.matched || mRes.matched || lRes.matched) titleOrMetaMatched = true;

        const fuzzyPick = tRes.fuzzyWord || mRes.fuzzyWord;
        if (fuzzyPick && fuzzyPick !== term.norm) {
          const k = `${term.norm}=>${fuzzyPick}`;
          fuzzyCorrectionVotes.set(k, (fuzzyCorrectionVotes.get(k) || 0) + 1);
        }
      }
    }

    if (score <= 0) continue;

    if (queryObj.terms.length > 0) {
      const coverage = matchedTermsCount / queryObj.terms.length;
      if (coverage === 1) score *= 1.38;
      else if (coverage < 0.5 && queryObj.terms.length >= 3) score *= 0.6;
    }

    const ageDays = Math.max(0, (nowMs - item.post.publishedAtMs) / DAY_MS);
    const recencyBoost = 1 + 0.16 * Math.exp(-ageDays / 14);
    score *= recencyBoost;
    if (item.post.isBreaking && ageDays <= 3) score += 4;
    if (item.post.isPinned) score += 2;

    postHits.push({
      post: item.post,
      score,
      snippet: buildSmartContextSnippet(item.plainBody, item.post.excerpt || item.post.lead, queryObj),
      matchedInBodyOnly: !titleOrMetaMatched,
    });
  }

  if (sortMode === 'latest') {
    postHits.sort((a, b) => b.post.publishedAtMs - a.post.publishedAtMs);
  } else if (sortMode === 'oldest') {
    postHits.sort((a, b) => a.post.publishedAtMs - b.post.publishedAtMs);
  } else {
    postHits.sort((a, b) => {
      if (Math.abs(b.score - a.score) > 0.01) return b.score - a.score;
      return b.post.publishedAtMs - a.post.publishedAtMs;
    });
  }

  const dossierHits = [];
  for (const d of dossiers) {
    if (sectionFilter && d.sectionId !== sectionFilter) continue;
    if (periodCutoffMs > 0 && d.updatedAtMs < periodCutoffMs) continue;

    const tIdx = buildFieldIndex(d.title);
    const sIdx = buildFieldIndex(`${d.summary} ${(d.keyFacts || []).join(' ')} ${d.sectionName}`);
    const combinedNorm = `${tIdx.norm} ${sIdx.norm}`;
    const combinedStems = new Set([...tIdx.stemSet, ...sIdx.stemSet]);

    if (queryObj.excluded.length > 0 && containsExcludedTerms(combinedNorm, combinedStems, queryObj.excluded)) {
      continue;
    }

    let score = 0;
    let phrasesOk = true;
    for (const ph of queryObj.phrases) {
      if (combinedNorm.includes(ph)) score += 35;
      else {
        phrasesOk = false;
        break;
      }
    }
    if (!phrasesOk) continue;

    for (const term of queryObj.terms) {
      const idf = idfMap.get(term.norm) || 1;
      score +=
        scoreFieldForTerm(tIdx, term, 14 * idf, { allowFuzzy: true }).score +
        scoreFieldForTerm(sIdx, term, 7 * idf, { allowFuzzy: false }).score;
    }

    if (score > 0) dossierHits.push({ item: d, score });
  }
  dossierHits.sort((a, b) => b.score - a.score);

  const liveHits = [];
  for (const l of liveList) {
    if (sectionFilter && l.sectionId !== sectionFilter) continue;
    if (periodCutoffMs > 0 && l.updatedAtMs < periodCutoffMs) continue;

    const tIdx = buildFieldIndex(l.title);
    const sIdx = buildFieldIndex(`${l.summary} ${l.sectionName}`);
    const combinedNorm = `${tIdx.norm} ${sIdx.norm}`;
    const combinedStems = new Set([...tIdx.stemSet, ...sIdx.stemSet]);

    if (queryObj.excluded.length > 0 && containsExcludedTerms(combinedNorm, combinedStems, queryObj.excluded)) {
      continue;
    }

    let score = 0;
    let phrasesOk = true;
    for (const ph of queryObj.phrases) {
      if (combinedNorm.includes(ph)) score += 35;
      else {
        phrasesOk = false;
        break;
      }
    }
    if (!phrasesOk) continue;

    for (const term of queryObj.terms) {
      const idf = idfMap.get(term.norm) || 1;
      score +=
        scoreFieldForTerm(tIdx, term, 14 * idf, { allowFuzzy: true }).score +
        scoreFieldForTerm(sIdx, term, 7 * idf, { allowFuzzy: false }).score;
    }

    if (score > 0) liveHits.push({ item: l, score: score + (l.isLiveNow ? 8 : 0) });
  }
  liveHits.sort((a, b) => b.score - a.score);

  const writerHits = [];
  for (const w of writers) {
    const nIdx = buildFieldIndex(w.displayName);
    const bIdx = buildFieldIndex(`${w.jobTitle} ${w.bio}`);
    const combinedNorm = `${nIdx.norm} ${bIdx.norm}`;
    const combinedStems = new Set([...nIdx.stemSet, ...bIdx.stemSet]);

    if (queryObj.excluded.length > 0 && containsExcludedTerms(combinedNorm, combinedStems, queryObj.excluded)) {
      continue;
    }

    let score = 0;
    for (const ph of queryObj.phrases) {
      if (combinedNorm.includes(ph)) score += 35;
    }
    for (const term of queryObj.terms) {
      score +=
        scoreFieldForTerm(nIdx, term, 18, { allowFuzzy: true }).score +
        scoreFieldForTerm(bIdx, term, 7, { allowFuzzy: false }).score;
    }

    if (score > 0) writerHits.push({ item: w, score });
  }
  writerHits.sort((a, b) => b.score - a.score);

  let didYouMean = '';
  if (fuzzyCorrectionVotes.size > 0 && queryObj.terms.length <= 4) {
    const bestReplacementByTerm = new Map();
    for (const [pair, votes] of fuzzyCorrectionVotes.entries()) {
      const [orig, repl] = pair.split('=>');
      const cur = bestReplacementByTerm.get(orig);
      if (!cur || votes > cur.votes) {
        bestReplacementByTerm.set(orig, { repl, votes });
      }
    }

    if (bestReplacementByTerm.size > 0) {
      const suggestedTokens = queryObj.terms.map(
        (t) => bestReplacementByTerm.get(t.norm)?.repl || t.norm
      );
      const joined = suggestedTokens.join(' ');
      if (joined !== queryObj.terms.map((t) => t.norm).join(' ')) {
        didYouMean = joined;
      }
    }
  }

  return {
    postHits,
    dossierHits: dossierHits.map((x) => x.item),
    liveHits: liveHits.map((x) => x.item),
    writerHits: writerHits.map((x) => x.item),
    didYouMean,
  };
}

// =============================================================================
// 5. مكونات الواجهة (بطاقات النتائج المظلّلة، الفلاتر، الوسوم الرائجة، الترقيم)
// =============================================================================

function buildSearchUrl(paramsObj = {}) {
  const params = new URLSearchParams();
  if (paramsObj.q) params.set('q', paramsObj.q);
  if (paramsObj.type && paramsObj.type !== 'all') params.set('type', paramsObj.type);
  if (paramsObj.section) params.set('section', paramsObj.section);
  if (paramsObj.period && paramsObj.period !== 'all') params.set('period', paramsObj.period);
  if (paramsObj.gov) params.set('gov', paramsObj.gov);
  if (paramsObj.sort && paramsObj.sort !== 'relevance') params.set('sort', paramsObj.sort);
  if (paramsObj.page && paramsObj.page > 1) params.set('page', String(paramsObj.page));
  const qs = params.toString();
  return qs ? `/search?${qs}` : '/search';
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

function renderSearchResultPostCard(hit, queryObj) {
  const { post, snippet, matchedInBodyOnly } = hit;
  const hasImg = Boolean(post.coverImageUrl && /^https?:\/\//i.test(post.coverImageUrl));

  return `
    <article class="hp-card is-horizontal">
      ${
        hasImg
          ? `
            <a class="hp-card-media" href="${escapeHtmlBasic(post.path)}" tabindex="-1" aria-hidden="true">
              <img
                src="${escapeHtmlBasic(post.coverImageUrl)}"
                alt="${escapeHtmlBasic(post.title)}"
                loading="lazy"
                decoding="async"
              >
              ${post.isBreaking ? '<span class="hp-media-flag">عاجل</span>' : ''}
            </a>
          `
          : ''
      }
      <div class="hp-card-body">
        <div class="hp-card-chips">
          ${post.isBreaking ? '<span class="hp-chip is-breaking">عاجل</span>' : ''}
          <a class="hp-chip is-section" href="/section/${encodeURIComponent(post.sectionId)}">
            ${escapeHtmlBasic(post.sectionName)}
          </a>
          ${
            post.governorateName
              ? `<span class="hp-chip" style="background:var(--hp-bg);color:var(--hp-ink-2);">${escapeHtmlBasic(
                  post.governorateName
                )}</span>`
              : ''
          }
          ${
            matchedInBodyOnly && queryObj.hasQuery
              ? '<span class="hp-chip" style="background:var(--hp-rose-50);color:var(--hp-crimson);">تطابق داخل المتن</span>'
              : ''
          }
        </div>

        <h3 class="hp-card-title" style="font-size:1.08rem;">
          <a href="${escapeHtmlBasic(post.path)}">${highlightTextSafe(post.title, queryObj)}</a>
        </h3>

        ${
          snippet
            ? `<p class="hp-card-excerpt" style="-webkit-line-clamp:3;">${highlightTextSafe(
                snippet,
                queryObj
              )}</p>`
            : ''
        }

        <div class="hp-card-meta">
          <time datetime="${escapeHtmlBasic(post.publishedAtIso)}">
            ${svgIcon('clock', 'hp-ico hp-ico-xs')}
            <span>${escapeHtmlBasic(formatArabicDate(post.publishedAtMs))}</span>
          </time>
          <span class="hp-meta-sep">•</span>
          <span>${escapeHtmlBasic(formatRelativeArabicTime(post.publishedAtMs))}</span>
          <span class="hp-meta-sep">•</span>
          <span>${escapeHtmlBasic(post.publicAuthorName)}</span>
        </div>
      </div>
    </article>
  `;
}

function renderPaginationHtml(stateParams, currentPage, totalPages) {
  if (totalPages <= 1) return '';

  const links = [];
  if (currentPage > 1) {
    links.push(
      `<a class="hp-btn-soft" href="${escapeHtmlBasic(
        buildSearchUrl({ ...stateParams, page: currentPage - 1 })
      )}">الصفحة السابقة</a>`
    );
  }

  const start = Math.max(1, currentPage - 2);
  const end = Math.min(totalPages, currentPage + 2);
  for (let p = start; p <= end; p += 1) {
    const isCurrent = p === currentPage;
    links.push(
      `<a class="${isCurrent ? 'hp-btn-primary' : 'hp-btn-soft'}" href="${escapeHtmlBasic(
        buildSearchUrl({ ...stateParams, page: p })
      )}" ${isCurrent ? 'aria-current="page"' : ''}>${p}</a>`
    );
  }

  if (currentPage < totalPages) {
    links.push(
      `<a class="hp-btn-soft" href="${escapeHtmlBasic(
        buildSearchUrl({ ...stateParams, page: currentPage + 1 })
      )}">الصفحة التالية</a>`
    );
  }

  return `
    <nav class="hp-state-actions" style="margin-top:24px;" aria-label="التنقل بين صفحات النتائج">
      ${links.join('')}
    </nav>
  `;
}

function extractTrendingFacets(posts = []) {
  const tagCounts = new Map();
  const govCounts = new Map();

  for (const p of posts) {
    for (const tag of p.tags || []) {
      tagCounts.set(tag, (tagCounts.get(tag) || 0) + 1);
    }
    if (p.governorateName) {
      govCounts.set(p.governorateName, (govCounts.get(p.governorateName) || 0) + 1);
    }
  }

  const topTags = Array.from(tagCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 14)
    .map(([name, count]) => ({ name, count }));

  const topGovs = Array.from(govCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([name, count]) => ({ name, count }));

  return { topTags, topGovs };
}

// =============================================================================
// 6. معالج الطلب الرئيسي (GET / HEAD)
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

  const reqUrl = new URL(context.request.url);
  const rawQuery = safeDecode(reqUrl.searchParams.get('q') || '');
  const validTypes = new Set(['all', 'posts', 'dossiers', 'live', 'writers']);
  const typeParam = safeDecode(reqUrl.searchParams.get('type') || 'all').toLowerCase();
  const activeType = validTypes.has(typeParam) ? typeParam : 'all';

  const sectionFilter = safeDecode(reqUrl.searchParams.get('section') || '');
  const govFilter = safeDecode(reqUrl.searchParams.get('gov') || '');

  const validPeriods = new Set(['all', '24h', '7d', '30d']);
  const periodParam = safeDecode(reqUrl.searchParams.get('period') || 'all').toLowerCase();
  const periodFilter = validPeriods.has(periodParam) ? periodParam : 'all';

  const validSorts = new Set(['relevance', 'latest', 'oldest']);
  const sortParam = safeDecode(reqUrl.searchParams.get('sort') || 'relevance').toLowerCase();
  const sortMode = validSorts.has(sortParam) ? sortParam : 'relevance';

  const rawPage = Number(reqUrl.searchParams.get('page') || '1');
  const requestedPage = Number.isFinite(rawPage) && rawPage >= 1 ? Math.floor(rawPage) : 1;

  const [allPosts, dossiers, liveList, writers] = await Promise.all([
    getPublishedPosts(runtime, {
      limit: 260,
      sections: settings.visibleSections,
      waitUntil,
      ttlSeconds: CACHE_TTLS.HOME_LIST,
    }),
    getPublicDossiers(runtime, { limit: 40, waitUntil }),
    getPublicLiveCoverages(runtime, { limit: 24, waitUntil }),
    getPublicWriters(runtime, { limit: 60, waitUntil }),
  ]);

  const queryObj = parseSearchQuery(rawQuery);
  const searchResult = runDeepSearchEngine({
    queryObj,
    posts: allPosts,
    dossiers,
    liveList,
    writers,
    sectionFilter,
    govFilter,
    periodFilter,
    sortMode,
  });

  const { postHits, dossierHits, liveHits, writerHits, didYouMean } = searchResult;
  const totalAllCount =
    postHits.length + dossierHits.length + liveHits.length + writerHits.length;

  const totalPostPages = Math.max(1, Math.ceil(postHits.length / RESULTS_PER_PAGE));
  const currentPage = Math.min(requestedPage, totalPostPages);
  const startIdx = (currentPage - 1) * RESULTS_PER_PAGE;
  const pagedPostHits = postHits.slice(startIdx, startIdx + RESULTS_PER_PAGE);

  const activeLives = liveList.filter((l) => l.isLiveNow);
  const breakingPosts = allPosts.filter((p) => p.isBreaking).slice(0, 8);
  const brandName = settings.branding?.brandName || SITE_DEFAULTS.brandName;
  const { topTags, topGovs } = extractTrendingFacets(allPosts);

  const stateParams = {
    q: queryObj.raw,
    type: activeType,
    section: sectionFilter,
    period: periodFilter,
    gov: govFilter,
    sort: sortMode,
  };

  const hasAnyFilter = Boolean(
    queryObj.hasQuery || sectionFilter || govFilter || periodFilter !== 'all'
  );

  const verticalTabs = [
    { id: 'all', label: 'الكل', count: totalAllCount },
    { id: 'posts', label: 'الأخبار والتقارير', count: postHits.length },
    { id: 'dossiers', label: 'ملفات القضايا', count: dossierHits.length },
    { id: 'live', label: 'التغطيات الحية', count: liveHits.length },
    { id: 'writers', label: 'الأقلام', count: writerHits.length },
  ];

  const showPosts = activeType === 'all' || activeType === 'posts';
  const showDossiers = (activeType === 'all' || activeType === 'dossiers') && dossierHits.length > 0;
  const showLive = (activeType === 'all' || activeType === 'live') && liveHits.length > 0;
  const showWriters = (activeType === 'all' || activeType === 'writers') && writerHits.length > 0;

  const isCurrentTabEmpty =
    (activeType === 'all' && totalAllCount === 0) ||
    (activeType === 'posts' && postHits.length === 0) ||
    (activeType === 'dossiers' && dossierHits.length === 0) ||
    (activeType === 'live' && liveHits.length === 0) ||
    (activeType === 'writers' && writerHits.length === 0);

  const selectStyle =
    'height:40px;padding:0 12px;border-radius:11px;border:1px solid var(--hp-border-strong);background:#ffffff;font-size:0.84rem;font-weight:700;color:var(--hp-ink-2);';

  const contentHtml = `
    <div class="hp-container">
      <nav class="hp-breadcrumb" aria-label="مسار التنقل">
        <a href="/">الرئيسية</a>
        ${svgIcon('chevron-left', 'hp-ico hp-ico-xs')}
        <span>${queryObj.hasQuery ? `نتائج البحث: ${escapeHtmlBasic(queryObj.raw)}` : 'البحث والأرشيف'}</span>
      </nav>

      <header class="hp-page-hero">
        <div class="hp-card-chips">
          <span class="hp-chip is-section">محرك البحث العميق</span>
          <span class="hp-chip" style="background:#ffffff;color:var(--hp-ink-muted);">
            ${
              queryObj.hasQuery
                ? `${totalAllCount} نتيجة مطابقة`
                : `${allPosts.length} مادة في الأرشيف`
            }
          </span>
        </div>

        <h1>${
          queryObj.hasQuery
            ? `نتائج البحث عن «${escapeHtmlBasic(queryObj.raw)}»`
            : `البحث والأرشيف الشامل في ${escapeHtmlBasic(brandName)}`
        }</h1>

        <form action="/search" method="get" style="display:flex;flex-direction:column;gap:12px;margin-top:6px;">
          <input type="hidden" name="type" value="${escapeHtmlBasic(activeType)}">

          <div class="hp-search-form" style="flex-wrap:wrap;">
            <span class="hp-search-form-ico">${svgIcon('search', 'hp-ico')}</span>
            <input
              type="search"
              name="q"
              value="${escapeHtmlBasic(queryObj.raw)}"
              class="hp-search-input"
              style="background:#ffffff;min-width:210px;"
              placeholder='ابحث بالكلمة، أو "عبارة حرفية"، أو -كلمة للاستبعاد...'
              aria-label="عبارة البحث"
            >
            <button type="submit" class="hp-search-submit">بحث عميق</button>
          </div>

          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <select name="section" aria-label="تصفية حسب القسم" style="${selectStyle}">
              <option value="">كل الأقسام</option>
              ${settings.visibleSections
                .map(
                  (s) =>
                    `<option value="${escapeHtmlBasic(s.id)}" ${
                      sectionFilter === s.id ? 'selected' : ''
                    }>${escapeHtmlBasic(s.name)}</option>`
                )
                .join('')}
            </select>

            <select name="period" aria-label="تصفية حسب الفترة الزمنية" style="${selectStyle}">
              <option value="all" ${periodFilter === 'all' ? 'selected' : ''}>كل الأوقات</option>
              <option value="24h" ${periodFilter === '24h' ? 'selected' : ''}>آخر 24 ساعة</option>
              <option value="7d" ${periodFilter === '7d' ? 'selected' : ''}>آخر أسبوع</option>
              <option value="30d" ${periodFilter === '30d' ? 'selected' : ''}>آخر 30 يوماً</option>
            </select>

            ${
              topGovs.length > 0
                ? `
                  <select name="gov" aria-label="تصفية حسب المحافظة" style="${selectStyle}">
                    <option value="">كل المحافظات والمناطق</option>
                    ${topGovs
                      .map(
                        (g) =>
                          `<option value="${escapeHtmlBasic(g.name)}" ${
                            govFilter === g.name ? 'selected' : ''
                          }>${escapeHtmlBasic(g.name)} (${g.count})</option>`
                      )
                      .join('')}
                  </select>
                `
                : ''
            }

            <select name="sort" aria-label="ترتيب النتائج" style="${selectStyle}">
              <option value="relevance" ${sortMode === 'relevance' ? 'selected' : ''}>الأكثر صلة</option>
              <option value="latest" ${sortMode === 'latest' ? 'selected' : ''}>الأحدث أولاً</option>
              <option value="oldest" ${sortMode === 'oldest' ? 'selected' : ''}>الأقدم أولاً</option>
            </select>

            <button type="submit" class="hp-btn-soft" style="height:40px;padding:0 14px;font-size:0.82rem;">
              تطبيق التصفية
            </button>

            ${
              hasAnyFilter
                ? '<a class="hp-share-btn" style="height:40px;" href="/search">إعادة ضبط</a>'
                : ''
            }
          </div>
        </form>

        ${
          didYouMean
            ? `
              <div class="hp-search-suggestions" style="margin-top:4px;font-size:0.86rem;color:var(--hp-ink-2);">
                <span>هل تقصد البحث عن:</span>
                <a
                  class="hp-suggest-chip"
                  href="${escapeHtmlBasic(buildSearchUrl({ ...stateParams, q: didYouMean, page: 1 }))}"
                >${escapeHtmlBasic(didYouMean)}</a>
              </div>
            `
            : ''
        }

        <div class="hp-search-suggestions" style="margin-top:6px;">
          ${verticalTabs
            .map(
              (tab) => `
                <a
                  class="hp-tag-pill"
                  href="${escapeHtmlBasic(buildSearchUrl({ ...stateParams, type: tab.id, page: 1 }))}"
                  style="${
                    activeType === tab.id
                      ? 'background:var(--hp-crimson);color:#fff;border-color:transparent;'
                      : ''
                  }"
                >${escapeHtmlBasic(tab.label)} (${tab.count})</a>
              `
            )
            .join('')}
        </div>
      </header>

      <div class="hp-article-shell" style="margin-top:24px;">
        <div style="display:flex;flex-direction:column;gap:26px;">
          ${renderAdSlot(settings.ads, 'header')}

          ${
            isCurrentTabEmpty
              ? `
                <section class="hp-empty-box">
                  <span class="hp-state-icon">${svgIcon('search', 'hp-ico hp-ico-lg')}</span>
                  <h2>لم نجد نتائج مطابقة تماماً</h2>
                  <p>
                    جرّب تقليل كلمات البحث، أو إزالة بعض الفلاتر، أو استخدام كلمات مفتاحية أكثر عمومية.
                  </p>
                  <div class="hp-state-actions">
                    <a class="hp-btn-primary" href="/search">عرض كامل الأرشيف</a>
                    <a class="hp-btn-soft" href="/">العودة إلى الرئيسية</a>
                  </div>
                </section>
              `
              : `
                ${
                  showLive
                    ? `
                      <section class="hp-section-block" aria-label="نتائج التغطيات الحية">
                        <div class="hp-section-head">
                          <h2 class="hp-section-title">
                            ${svgIcon('radio', 'hp-ico')}
                            <span>التغطيات الحية (${liveHits.length})</span>
                          </h2>
                          <a class="hp-section-more" href="/live">كل التغطيات</a>
                        </div>
                        <div class="hp-grid-2">
                          ${(activeType === 'all' ? liveHits.slice(0, 2) : liveHits)
                            .map(
                              (l) => `
                                <article class="hp-card" style="padding:16px;gap:8px;">
                                  <div class="hp-card-chips">
                                    <span class="hp-chip ${l.isLiveNow ? 'is-breaking' : 'is-section'}">
                                      ${l.isLiveNow ? 'مباشر الآن' : 'تغطية مؤرشفة'}
                                    </span>
                                    <span class="hp-chip is-section">${escapeHtmlBasic(l.sectionName)}</span>
                                  </div>
                                  <h3 class="hp-card-title">
                                    <a href="${escapeHtmlBasic(l.path)}">${highlightTextSafe(
                                      l.title,
                                      queryObj
                                    )}</a>
                                  </h3>
                                  ${
                                    l.summary
                                      ? `<p class="hp-card-excerpt">${highlightTextSafe(
                                          l.summary,
                                          queryObj
                                        )}</p>`
                                      : ''
                                  }
                                </article>
                              `
                            )
                            .join('')}
                        </div>
                      </section>
                    `
                    : ''
                }

                ${
                  showDossiers
                    ? `
                      <section class="hp-section-block" aria-label="نتائج ملفات القضايا">
                        <div class="hp-section-head">
                          <h2 class="hp-section-title">
                            ${svgIcon('folder', 'hp-ico')}
                            <span>ملفات القضايا الحية (${dossierHits.length})</span>
                          </h2>
                          <a class="hp-section-more" href="/dossiers">كل الملفات</a>
                        </div>
                        <div class="hp-grid-2">
                          ${(activeType === 'all' ? dossierHits.slice(0, 2) : dossierHits)
                            .map(
                              (d) => `
                                <article class="hp-dossier-card" style="padding:16px;gap:8px;">
                                  <span class="hp-dossier-kicker">ملف قضية • ${escapeHtmlBasic(
                                    d.sectionName
                                  )}</span>
                                  <h3 class="hp-dossier-title">
                                    <a href="${escapeHtmlBasic(d.path)}">${highlightTextSafe(
                                      d.title,
                                      queryObj
                                    )}</a>
                                  </h3>
                                  ${
                                    d.summary
                                      ? `<p class="hp-dossier-summary">${highlightTextSafe(
                                          d.summary,
                                          queryObj
                                        )}</p>`
                                      : ''
                                  }
                                </article>
                              `
                            )
                            .join('')}
                        </div>
                      </section>
                    `
                    : ''
                }

                ${
                  showWriters
                    ? `
                      <section class="hp-section-block" aria-label="نتائج أقلام حجرية برس">
                        <div class="hp-section-head">
                          <h2 class="hp-section-title">
                            ${svgIcon('feather', 'hp-ico')}
                            <span>أقلام ${escapeHtmlBasic(brandName)} (${writerHits.length})</span>
                          </h2>
                          <a class="hp-section-more" href="/writers">كل الكتّاب</a>
                        </div>
                        <div class="hp-writers-grid">
                          ${(activeType === 'all' ? writerHits.slice(0, 4) : writerHits)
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
                                    <div class="hp-writer-name">${highlightTextSafe(
                                      w.displayName,
                                      queryObj
                                    )}</div>
                                    <div class="hp-writer-role">${highlightTextSafe(
                                      w.jobTitle,
                                      queryObj
                                    )}</div>
                                  </div>
                                </a>
                              `
                            )
                            .join('')}
                        </div>
                      </section>
                    `
                    : ''
                }

                ${
                  showPosts && postHits.length > 0
                    ? `
                      <section class="hp-section-block" aria-label="نتائج الأخبار والتقارير">
                        <div class="hp-section-head">
                          <h2 class="hp-section-title">
                            ${svgIcon('book-open', 'hp-ico')}
                            <span>${
                              queryObj.hasQuery
                                ? `الأخبار والتقارير (${postHits.length})`
                                : `أحدث مواد الأرشيف (${postHits.length})`
                            }</span>
                          </h2>
                        </div>

                        <div style="display:flex;flex-direction:column;gap:14px;">
                          ${pagedPostHits
                            .map((hit) =>
                              queryObj.hasQuery
                                ? renderSearchResultPostCard(hit, queryObj)
                                : renderPostCard(hit.post, {
                                    variant: 'horizontal',
                                    showExcerpt: true,
                                    eagerImg: false,
                                  })
                            )
                            .join('')}
                        </div>

                        ${renderPaginationHtml(stateParams, currentPage, totalPostPages)}
                      </section>
                    `
                    : ''
                }
              `
          }
        </div>

        <aside class="hp-article-aside" aria-label="الوسوم الرائجة وتلميحات البحث">
          ${
            topTags.length > 0
              ? `
                <div class="hp-wire-panel">
                  <div class="hp-wire-head">
                    <h2 class="hp-wire-title">
                      ${svgIcon('tag', 'hp-ico hp-ico-sm')}
                      <span>الوسوم الأكثر تداولاً</span>
                    </h2>
                  </div>
                  <div style="padding:14px 16px;display:flex;gap:7px;flex-wrap:wrap;">
                    ${topTags
                      .map(
                        (t) =>
                          `<a class="hp-tag-pill" href="${escapeHtmlBasic(
                            buildSearchUrl({ q: t.name })
                          )}">#${escapeHtmlBasic(t.name)}</a>`
                      )
                      .join('')}
                  </div>
                </div>
              `
              : ''
          }

          <div class="hp-wire-panel">
            <div class="hp-wire-head">
              <h2 class="hp-wire-title">
                ${svgIcon('zap', 'hp-ico hp-ico-sm')}
                <span>أوامر البحث المتقدم</span>
              </h2>
            </div>
            <div class="hp-wire-list">
              <div class="hp-wire-item">
                <div class="hp-wire-item-top">مطابقة عبارة حرفية</div>
                <div class="hp-wire-item-title" style="font-size:0.84rem;font-weight:600;color:var(--hp-ink-2);">
                  ضع العبارة بين علامتي تنصيص مثل: <strong>"مديرية التربة"</strong>
                </div>
              </div>
              <div class="hp-wire-item">
                <div class="hp-wire-item-top">استبعاد كلمة من النتائج</div>
                <div class="hp-wire-item-title" style="font-size:0.84rem;font-weight:600;color:var(--hp-ink-2);">
                  أضف علامة طرح قبل الكلمة مثل: <strong>الحجرية -رياضة</strong>
                </div>
              </div>
              <div class="hp-wire-item">
                <div class="hp-wire-item-top">بحث لغوي ذكي</div>
                <div class="hp-wire-item-title" style="font-size:0.84rem;font-weight:600;color:var(--hp-ink-2);">
                  يدعم البحث في المتن الكامل ويتجاوز اختلاف الهمزات والتاء المربوطة والأخطاء الإملائية البسيطة تلقائياً.
                </div>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  `;

  const pageTitle = queryObj.hasQuery
    ? `نتائج البحث: ${queryObj.raw}`
    : 'البحث والأرشيف الشامل';

  const html = renderHtmlDocument({
    settings,
    origin,
    path: '/search',
    title: pageTitle,
    description: `ابحث في أرشيف الأخبار والتقارير وملفات القضايا والتغطيات الحية في ${brandName}.`,
    ogType: 'website',
    breadcrumbs: [
      { name: 'الرئيسية', path: '/' },
      { name: 'البحث والأرشيف', path: '/search' },
    ],
    extraJsonLd: [
      {
        '@type': 'SearchResultsPage',
        '@id': `${buildAbsoluteUrl(origin, '/search')}#searchpage`,
        url: buildAbsoluteUrl(origin, '/search'),
        name: `${pageTitle} | ${brandName}`,
        inLanguage: 'ar',
        isPartOf: { '@id': `${origin}/#website` },
      },
    ],
    noindex: true,
    currentNav: 'search',
    activeLiveCount: activeLives.length,
    breakingPosts,
    contentHtml,
  });

  return createHtmlResponse(html, {
    status: 200,
    ttlSeconds: queryObj.hasQuery ? 15 : 45,
    method,
  });
}

// === END OF functions/search.js ===
