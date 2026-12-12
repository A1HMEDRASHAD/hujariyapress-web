// =============================================================================
// سكربت التفاعلات الخفيفة — موقع «حجرية برس» (Hujariya Press)
// الترويسة الزجاجية + شريط تقدم القراءة + درج الجوال + البحث الفوري
// + عارض الصور المكبّر (Lightbox) + المشاركة والنسخ + التحديث الصامت للتغطيات الحية
// خفيف جداً بلا مكتبات خارجية ولا يؤثر على سرعة الفهرسة أو Core Web Vitals
// =============================================================================

(() => {
  'use strict';

  const body = document.body;
  const header = document.querySelector('[data-hp-header]');
  const progressBar = document.querySelector('[data-hp-progress]');
  const drawer = document.querySelector('[data-hp-drawer]');
  const searchModal = document.querySelector('[data-hp-search-modal]');
  const searchInput = document.querySelector('[data-hp-search-input]');
  const lightbox = document.querySelector('[data-hp-lightbox]');
  const lightboxImg = document.querySelector('[data-hp-lightbox-img]');
  const lightboxCap = document.querySelector('[data-hp-lightbox-cap]');
  const toastEl = document.querySelector('[data-hp-toast]');

  let toastTimer = 0;

  // ---------------------------------------------------------------------------
  // 1. إشعار سريع خفيف (Toast) وإدارة قفل التمرير
  // ---------------------------------------------------------------------------

  function syncScrollLock() {
    const anyOpen =
      (drawer && !drawer.hidden) ||
      (searchModal && !searchModal.hidden) ||
      (lightbox && !lightbox.hidden);
    body.classList.toggle('hp-scroll-lock', Boolean(anyOpen));
  }

  function showToast(message) {
    if (!toastEl || !message) return;
    window.clearTimeout(toastTimer);
    toastEl.textContent = String(message);
    toastEl.hidden = false;
    toastTimer = window.setTimeout(() => {
      toastEl.hidden = true;
    }, 2600);
  }

  // ---------------------------------------------------------------------------
  // 2. الترويسة الزجاجية عند التمرير + شريط تقدم القراءة داخل المقالات
  // ---------------------------------------------------------------------------

  let scrollTicking = false;

  function updateScrollUi() {
    scrollTicking = false;
    const scrollY = window.scrollY || window.pageYOffset || 0;

    if (header) {
      header.classList.toggle('is-scrolled', scrollY > 14);
    }

    if (progressBar) {
      const doc = document.documentElement;
      const scrollable = Math.max(1, doc.scrollHeight - window.innerHeight);
      const pct = Math.min(100, Math.max(0, (scrollY / scrollable) * 100));
      progressBar.style.width = `${pct.toFixed(1)}%`;
    }
  }

  function onScroll() {
    if (!scrollTicking) {
      scrollTicking = true;
      window.requestAnimationFrame(updateScrollUi);
    }
  }

  if (header || progressBar) {
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    updateScrollUi();
  }

  // ---------------------------------------------------------------------------
  // 3. درج الجوال، نافذة البحث الفوري، وعارض الصور المكبّر (Lightbox)
  // ---------------------------------------------------------------------------

  function setDrawerOpen(open) {
    if (!drawer) return;
    drawer.hidden = !open;
    const trigger = document.querySelector('[data-hp-open-drawer]');
    if (trigger) trigger.setAttribute('aria-expanded', open ? 'true' : 'false');
    syncScrollLock();
  }

  function setSearchOpen(open) {
    if (!searchModal) return;
    searchModal.hidden = !open;
    syncScrollLock();
    if (open && searchInput instanceof HTMLInputElement) {
      window.setTimeout(() => {
        searchInput.focus();
        searchInput.select();
      }, 40);
    }
  }

  function openLightbox(src, caption = '') {
    if (!lightbox || !(lightboxImg instanceof HTMLImageElement) || !src) return;
    lightboxImg.src = src;
    lightboxImg.alt = caption || '';
    if (lightboxCap) {
      lightboxCap.textContent = caption || '';
      lightboxCap.hidden = !caption;
    }
    lightbox.hidden = false;
    syncScrollLock();
  }

  function closeLightbox() {
    if (!lightbox) return;
    lightbox.hidden = true;
    if (lightboxImg instanceof HTMLImageElement) {
      lightboxImg.removeAttribute('src');
    }
    syncScrollLock();
  }

  function closeAllOverlays() {
    setDrawerOpen(false);
    setSearchOpen(false);
    closeLightbox();
  }

  // ---------------------------------------------------------------------------
  // 4. النسخ والمشاركة الفورية للروابط (المقالات، التغطيات الحية، والقضايا)
  // ---------------------------------------------------------------------------

  async function copyTextSafe(text) {
    const clean = String(text || '').trim();
    if (!clean) return false;
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(clean);
        return true;
      }
    } catch {
      // الرجوع للطريقة البديلة
    }

    try {
      const ta = document.createElement('textarea');
      ta.value = clean;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return ok;
    } catch {
      return false;
    }
  }

  async function handleShareClick(btn) {
    const shareUrl = btn.getAttribute('data-share-url') || window.location.href;
    const shareTitle = btn.getAttribute('data-share-title') || document.title;
    const shareText = btn.getAttribute('data-share-text') || '';

    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: shareTitle,
          text: shareText,
          url: shareUrl,
        });
        return;
      } catch (err) {
        if (err && err.name === 'AbortError') return;
      }
    }

    const copied = await copyTextSafe(shareUrl);
    showToast(copied ? 'تم نسخ رابط الخبر للمشاركة.' : 'تعذّر نسخ الرابط.');
  }

  // ---------------------------------------------------------------------------
  // 5. معالج النقرات والاختصارات الموحّد على مستوى المستند
  // ---------------------------------------------------------------------------

  document.addEventListener('click', async (event) => {
    const el = event.target instanceof Element ? event.target : null;
    if (!el) return;

    if (el.closest('[data-hp-open-drawer]')) {
      setDrawerOpen(true);
      return;
    }
    if (el.closest('[data-hp-close-drawer]') || (drawer && el === drawer)) {
      setDrawerOpen(false);
      return;
    }

    if (el.closest('[data-hp-open-search]')) {
      setSearchOpen(true);
      return;
    }
    if (el.closest('[data-hp-close-search]') || (searchModal && el === searchModal)) {
      setSearchOpen(false);
      return;
    }

    if (el.closest('[data-hp-lightbox-close]') || (lightbox && el === lightbox)) {
      closeLightbox();
      return;
    }

    const copyBtn = el.closest('[data-hp-copy-url]');
    if (copyBtn instanceof HTMLElement) {
      const targetUrl = copyBtn.getAttribute('data-hp-copy-url') || window.location.href;
      const ok = await copyTextSafe(targetUrl);
      showToast(ok ? 'تم نسخ الرابط بنجاح.' : 'تعذّر نسخ الرابط.');
      return;
    }

    const shareBtn = el.closest('[data-hp-share]');
    if (shareBtn instanceof HTMLElement) {
      await handleShareClick(shareBtn);
      return;
    }

    // تكبير صور المقالات والتغطيات الحية بلمسة واحدة
    if (el instanceof HTMLImageElement) {
      const zoomContainer = el.closest(
        '.hp-article-hero-figure, .hp-article-content figure, .hp-live-entry figure, [data-hp-zoomable]'
      );
      if (zoomContainer && el.currentSrc) {
        const capEl = zoomContainer.querySelector('figcaption');
        openLightbox(el.currentSrc || el.src, capEl?.textContent?.trim() || el.alt || '');
      }
    }
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      closeAllOverlays();
      return;
    }

    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      setSearchOpen(searchModal ? searchModal.hidden : true);
    }
  });

  // ---------------------------------------------------------------------------
  // 6. التحديث الصامت التلقائي لصفحات التغطية الحية النشطة (كل 25 ثانية)
  // ---------------------------------------------------------------------------

  const liveFeedEl = document.querySelector('[data-hp-live-feed][data-hp-live-active="true"]');
  if (liveFeedEl) {
    let polling = false;

    const pollLiveUpdates = async () => {
      if (polling || document.visibilityState !== 'visible') return;
      polling = true;
      try {
        const sep = window.location.search ? '&' : '?';
        const res = await fetch(`${window.location.href}${sep}_live_poll=${Date.now()}`, {
          headers: { Accept: 'text/html' },
          cache: 'no-store',
        });
        if (!res.ok) return;

        const html = await res.text();
        const doc = new DOMParser().parseFromString(html, 'text/html');
        const nextFeed = doc.querySelector('[data-hp-live-feed]');
        if (!nextFeed) return;

        const prevSig = liveFeedEl.getAttribute('data-hp-live-sig') || '';
        const nextSig = nextFeed.getAttribute('data-hp-live-sig') || '';
        if (nextSig && nextSig !== prevSig) {
          liveFeedEl.innerHTML = nextFeed.innerHTML;
          liveFeedEl.setAttribute('data-hp-live-sig', nextSig);
          const countEl = document.querySelector('[data-hp-live-count]');
          const nextCountEl = doc.querySelector('[data-hp-live-count]');
          if (countEl && nextCountEl) {
            countEl.textContent = nextCountEl.textContent;
          }
          showToast('وصلت تحديثات جديدة للتغطية الحية.');
        }
      } catch {
        // تجاهل الأعطال الشبكية العابرة بصمت
      } finally {
        polling = false;
      }
    };

    window.setInterval(pollLiveUpdates, 25000);
  }
})();

// === END OF assets/js/site.js ===
