// =============================================================================
// فقاعة التواصل الزجاجية العائمة «منعدمة الجاذبية» — موقع «حجرية برس»
// المسار: /assets/js/social-hub.js (ملف مستقل بالكامل — CSS + DOM + تفاعل)
// =============================================================================

(function () {
  'use strict';

  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  if (document.getElementById('hp-social-hub-root')) return;

  var scriptEl =
    document.currentScript ||
    document.querySelector('script[src*="social-hub.js"]');

  var CONTACT_EMAIL =
    (scriptEl && scriptEl.getAttribute('data-hp-contact-email')) ||
    'hujariyapress@gmail.com';
  var MESSENGER_URL =
    (scriptEl && scriptEl.getAttribute('data-hp-messenger-url')) ||
    'https://m.me/hujariyapress.yem';
  var INSTAGRAM_URL =
    (scriptEl && scriptEl.getAttribute('data-hp-instagram-url')) ||
    'https://www.instagram.com/hujariyapress';

  var SOCIAL_PLATFORMS = [
    {
      id: 'facebook',
      name: 'فيسبوك',
      sub: 'hujariyapress.yem',
      url: 'https://www.facebook.com/hujariyapress.yem',
      color: '#1877f2',
      icon: 'facebook',
    },
    {
      id: 'whatsapp',
      name: 'قناة واتساب',
      sub: 'للمتابعة فقط',
      url: 'https://whatsapp.com/channel/0029VbABZYxICVffSHDb2c2V',
      color: '#16a34a',
      icon: 'whatsapp',
    },
    {
      id: 'telegram',
      name: 'تليجرام',
      sub: '@hujariyapress_ye',
      url: 'https://t.me/hujariyapress_ye',
      color: '#0284c7',
      icon: 'telegram',
    },
    {
      id: 'instagram',
      name: 'إنستغرام',
      sub: '@hujariyapress',
      url: INSTAGRAM_URL,
      color: '#db2777',
      icon: 'instagram',
    },
    {
      id: 'x',
      name: 'منصة X',
      sub: '@hujariyapress',
      url: 'https://x.com/hujariyapress',
      color: '#111827',
      icon: 'x-social',
    },
    {
      id: 'tiktok',
      name: 'تيك توك',
      sub: '@hujariyapress',
      url: 'https://www.tiktok.com/@hujariyapress',
      color: '#18121a',
      icon: 'tiktok',
    },
  ];

  var ICONS = {
    hub: '<circle cx="18" cy="5" r="2.7"/><circle cx="6" cy="12" r="2.7"/><circle cx="18" cy="19" r="2.7"/><line x1="8.4" y1="13.4" x2="15.6" y2="17.6"/><line x1="15.6" y1="6.4" x2="8.4" y2="10.6"/>',
    close: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
    facebook: '<path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z"/>',
    messenger:
      '<path d="M12 2C6.48 2 2 6.15 2 11.27c0 2.9 1.44 5.5 3.7 7.21V22l3.38-1.86c.92.25 1.9.39 2.92.39 5.52 0 10-4.15 10-9.26S17.52 2 12 2z"/><path d="m8 14 3-3.5 2 2L16 9"/>',
    whatsapp:
      '<path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/><path d="M9.5 8.8c.2-.3.5-.3.7 0l.9 1.4c.1.2.1.5-.1.7l-.5.5c.6 1.1 1.5 2 2.6 2.6l.5-.5c.2-.2.5-.2.7-.1l1.4.9c.3.2.3.5 0 .7-.5.5-1.3.7-2 .5-2.1-.6-4.1-2.6-4.7-4.7-.2-.7 0-1.5.5-2z"/>',
    telegram: '<path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/>',
    instagram:
      '<rect width="20" height="20" x="2" y="2" rx="5" ry="5"/><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/><line x1="17.5" x2="17.51" y1="6.5" y2="6.5"/>',
    'x-social':
      '<path d="M4 4l11.733 16h4.267l-11.733-16z"/><path d="M4 20l6.768-6.768m2.46-2.46L20 4"/>',
    tiktok: '<path d="M9 12a4 4 0 1 0 4 4V4a5 5 0 0 0 5 5"/>',
    mail: '<rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>',
    copy: '<rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>',
    check: '<polyline points="20 6 9 17 4 12"/>',
  };

  function esc(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function svg(name, size) {
    var px = size || 18;
    var path = ICONS[name] || ICONS.hub;
    return (
      '<svg width="' +
      px +
      '" height="' +
      px +
      '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.95" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      path +
      '</svg>'
    );
  }

  function injectStyles() {
    if (document.getElementById('hp-social-hub-style')) return;
    var style = document.createElement('style');
    style.id = 'hp-social-hub-style';
    style.textContent = [
      '.hp-sh-root{position:fixed;left:18px;bottom:calc(18px + env(safe-area-inset-bottom,0px));z-index:840;direction:rtl;font-family:var(--hp-font-body,"Almarai",sans-serif);pointer-events:none;}',
      '.hp-sh-trigger{pointer-events:auto;position:relative;width:48px;height:48px;border-radius:999px;border:1px solid rgba(190,18,60,0.22);background:rgba(255,255,255,0.68);backdrop-filter:blur(14px) saturate(160%);-webkit-backdrop-filter:blur(14px) saturate(160%);color:#be123c;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;box-shadow:0 8px 24px rgba(24,18,26,0.10),inset 0 1px 0 rgba(255,255,255,0.85);opacity:0.86;transition:transform .28s cubic-bezier(.22,1,.36,1),background-color .22s ease,border-color .22s ease,opacity .22s ease,box-shadow .22s ease;animation:hpShFloat 5.6s ease-in-out infinite;}',
      '.hp-sh-trigger:hover,.hp-sh-trigger:focus-visible{opacity:1;background:rgba(255,255,255,0.92);border-color:rgba(190,18,60,0.42);box-shadow:0 10px 28px rgba(190,18,60,0.16),inset 0 1px 0 rgba(255,255,255,0.95);outline:none;}',
      '.hp-sh-root.is-open .hp-sh-trigger{animation:none;opacity:1;background:rgba(190,18,60,0.92);border-color:rgba(190,18,60,0.95);color:#ffffff;transform:scale(0.96);}',
      '.hp-sh-trigger .hp-sh-ico-close{display:none;}',
      '.hp-sh-root.is-open .hp-sh-trigger .hp-sh-ico-hub{display:none;}',
      '.hp-sh-root.is-open .hp-sh-trigger .hp-sh-ico-close{display:inline-flex;}',
      '.hp-sh-card{pointer-events:auto;position:absolute;left:0;bottom:60px;width:min(338px,calc(100vw - 28px));max-height:min(76vh,540px);overflow-y:auto;padding:16px;border-radius:20px;background:rgba(255,255,255,0.84);backdrop-filter:blur(20px) saturate(175%);-webkit-backdrop-filter:blur(20px) saturate(175%);border:1px solid rgba(255,255,255,0.85);box-shadow:0 18px 46px rgba(24,18,26,0.16),0 1px 0 rgba(190,18,60,0.08) inset;color:#18121a;transform-origin:bottom left;opacity:0;transform:translateY(10px) scale(0.96);visibility:hidden;transition:opacity .22s ease,transform .26s cubic-bezier(.22,1,.36,1),visibility .22s ease;}',
      '.hp-sh-root.is-open .hp-sh-card{opacity:1;transform:translateY(0) scale(1);visibility:visible;}',
      '.hp-sh-head{display:flex;align-items:center;justify-content:space-between;gap:8px;padding-bottom:11px;margin-bottom:12px;border-bottom:1px solid rgba(24,18,26,0.08);}',
      '.hp-sh-title{margin:0;font-family:var(--hp-font-heading,"Alexandria",sans-serif);font-size:0.93rem;font-weight:800;color:#18121a;}',
      '.hp-sh-sub{margin:2px 0 0;font-size:0.74rem;color:#645968;}',
      '.hp-sh-page-link{font-size:0.74rem;font-weight:700;color:#be123c;text-decoration:none;white-space:nowrap;padding:4px 9px;border-radius:999px;background:rgba(190,18,60,0.08);transition:background-color .18s ease;}',
      '.hp-sh-page-link:hover{background:rgba(190,18,60,0.15);}',
      '.hp-sh-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;}',
      '.hp-sh-item{display:flex;align-items:center;gap:9px;padding:9px 10px;border-radius:13px;text-decoration:none;color:#18121a;background:rgba(255,255,255,0.72);border:1px solid rgba(24,18,26,0.08);transition:transform .18s ease,border-color .18s ease,background-color .18s ease,box-shadow .18s ease;}',
      '.hp-sh-item:hover,.hp-sh-item:focus-visible{background:#ffffff;border-color:rgba(190,18,60,0.28);transform:translateY(-1px);box-shadow:0 6px 16px rgba(24,18,26,0.07);outline:none;}',
      '.hp-sh-item-ico{flex-shrink:0;width:32px;height:32px;border-radius:10px;display:inline-flex;align-items:center;justify-content:center;background:rgba(248,247,249,0.92);border:1px solid rgba(24,18,26,0.06);}',
      '.hp-sh-item-meta{min-width:0;display:flex;flex-direction:column;gap:1px;}',
      '.hp-sh-item-name{font-family:var(--hp-font-heading,"Alexandria",sans-serif);font-size:0.79rem;font-weight:700;color:#18121a;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}',
      '.hp-sh-item-handle{font-size:0.68rem;color:#645968;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}',
      '.hp-sh-contact{margin-top:12px;padding:12px;border-radius:14px;background:linear-gradient(155deg,rgba(255,241,242,0.85) 0%,rgba(255,255,255,0.78) 100%);border:1px solid rgba(190,18,60,0.16);}',
      '.hp-sh-contact-label{display:inline-block;font-family:var(--hp-font-heading,"Alexandria",sans-serif);font-size:0.72rem;font-weight:800;color:#be123c;margin-bottom:4px;}',
      '.hp-sh-contact-note{margin:0 0 10px;font-size:0.76rem;line-height:1.62;color:#3d3341;}',
      '.hp-sh-actions{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px;margin-bottom:8px;}',
      '.hp-sh-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;height:34px;padding:0 10px;border-radius:10px;font-family:var(--hp-font-heading,"Alexandria",sans-serif);font-size:0.75rem;font-weight:700;text-decoration:none;cursor:pointer;border:1px solid rgba(24,18,26,0.10);background:rgba(255,255,255,0.9);color:#18121a;transition:background-color .18s ease,border-color .18s ease,color .18s ease;}',
      '.hp-sh-btn:hover,.hp-sh-btn:focus-visible{border-color:rgba(190,18,60,0.34);color:#be123c;background:#ffffff;outline:none;}',
      '.hp-sh-btn.is-primary{background:#be123c;border-color:#be123c;color:#ffffff;}',
      '.hp-sh-btn.is-primary:hover,.hp-sh-btn.is-primary:focus-visible{background:#9f1239;border-color:#9f1239;color:#ffffff;}',
      '.hp-sh-email-row{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:7px 9px;border-radius:10px;background:rgba(255,255,255,0.86);border:1px solid rgba(24,18,26,0.08);}',
      '.hp-sh-email-link{display:inline-flex;align-items:center;gap:6px;min-width:0;font-size:0.75rem;font-weight:700;color:#18121a;text-decoration:none;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}',
      '.hp-sh-email-link:hover{color:#be123c;}',
      '.hp-sh-copy-btn{flex-shrink:0;display:inline-flex;align-items:center;gap:4px;height:28px;padding:0 9px;border-radius:8px;border:1px solid rgba(190,18,60,0.22);background:rgba(255,241,242,0.8);color:#be123c;font-family:var(--hp-font-heading,"Alexandria",sans-serif);font-size:0.7rem;font-weight:700;cursor:pointer;transition:background-color .18s ease,color .18s ease;}',
      '.hp-sh-copy-btn:hover{background:#be123c;color:#ffffff;}',
      '.hp-sh-copy-btn.is-copied{background:#15803d;border-color:#15803d;color:#ffffff;}',
      '@keyframes hpShFloat{0%,100%{transform:translateY(0px);}50%{transform:translateY(-6px);}}',
      '@media (prefers-reduced-motion:reduce){.hp-sh-trigger{animation:none !important;}.hp-sh-card,.hp-sh-trigger,.hp-sh-item{transition:none !important;}}',
      '@media (max-width:480px){.hp-sh-root{left:14px;bottom:calc(14px + env(safe-area-inset-bottom,0px));}.hp-sh-trigger{width:44px;height:44px;}}',
      '@media print{.hp-sh-root{display:none !important;}}',
    ].join('');
    document.head.appendChild(style);
  }

  function buildCardMarkup() {
    var mailHref =
      'mailto:' +
      encodeURIComponent(CONTACT_EMAIL) +
      '?subject=' +
      encodeURIComponent('تواصل وإعلانات — حجرية برس');

    var itemsHtml = SOCIAL_PLATFORMS.map(function (p) {
      return (
        '<a class="hp-sh-item" href="' +
        esc(p.url) +
        '" target="_blank" rel="noopener noreferrer">' +
        '<span class="hp-sh-item-ico" style="color:' +
        esc(p.color) +
        ';">' +
        svg(p.icon, 17) +
        '</span>' +
        '<span class="hp-sh-item-meta">' +
        '<span class="hp-sh-item-name">' +
        esc(p.name) +
        '</span>' +
        '<span class="hp-sh-item-handle" dir="ltr">' +
        esc(p.sub) +
        '</span>' +
        '</span>' +
        '</a>'
      );
    }).join('');

    return (
      '<div id="hp-social-hub-card" class="hp-sh-card" role="dialog" aria-modal="false" aria-label="منصات التواصل الرسمية لحجرية برس" aria-hidden="true">' +
      '  <div class="hp-sh-head">' +
      '    <div>' +
      '      <h3 class="hp-sh-title">منصات حجرية برس</h3>' +
      '      <p class="hp-sh-sub">حساباتنا الرسمية الموثّقة</p>' +
      '    </div>' +
      '    <a class="hp-sh-page-link" href="/page/contact">اتصل بنا</a>' +
      '  </div>' +
      '  <div class="hp-sh-grid">' +
      itemsHtml +
      '  </div>' +
      '  <div class="hp-sh-contact">' +
      '    <span class="hp-sh-contact-label">التواصل والإعلانات</span>' +
      '    <p class="hp-sh-contact-note">نستقبل الأخبار وطلبات التصحيح والإعلانات عبر فيسبوك ماسنجر، إنستغرام، والبريد الإلكتروني فقط.</p>' +
      '    <div class="hp-sh-actions">' +
      '      <a class="hp-sh-btn is-primary" href="' +
      esc(MESSENGER_URL) +
      '" target="_blank" rel="noopener noreferrer">' +
      svg('messenger', 14) +
      '<span>ماسنجر</span></a>' +
      '      <a class="hp-sh-btn" href="' +
      esc(INSTAGRAM_URL) +
      '" target="_blank" rel="noopener noreferrer">' +
      svg('instagram', 14) +
      '<span>إنستغرام</span></a>' +
      '    </div>' +
      '    <div class="hp-sh-email-row">' +
      '      <a class="hp-sh-email-link" href="' +
      esc(mailHref) +
      '" dir="ltr" title="إرسال بريد إلكتروني">' +
      svg('mail', 14) +
      '<span>' +
      esc(CONTACT_EMAIL) +
      '</span></a>' +
      '      <button type="button" class="hp-sh-copy-btn" data-hp-sh-copy aria-label="نسخ البريد الإلكتروني">' +
      svg('copy', 12) +
      '<span>نسخ</span></button>' +
      '    </div>' +
      '  </div>' +
      '</div>' +
      '<button type="button" class="hp-sh-trigger" data-hp-sh-toggle aria-expanded="false" aria-controls="hp-social-hub-card" aria-label="فتح منصات التواصل الرسمية">' +
      '  <span class="hp-sh-ico-hub" style="display:inline-flex;">' +
      svg('hub', 20) +
      '</span>' +
      '  <span class="hp-sh-ico-close">' +
      svg('close', 20) +
      '</span>' +
      '</button>'
    );
  }

  function copyText(text) {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      return navigator.clipboard.writeText(text);
    }
    return new Promise(function (resolve, reject) {
      try {
        var ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        var ok = document.execCommand('copy');
        document.body.removeChild(ta);
        if (ok) resolve();
        else reject(new Error('copy_failed'));
      } catch (err) {
        reject(err);
      }
    });
  }

  function mountSocialHub() {
    if (!document.body || document.getElementById('hp-social-hub-root')) return;

    injectStyles();

    var root = document.createElement('div');
    root.id = 'hp-social-hub-root';
    root.className = 'hp-sh-root';
    root.innerHTML = buildCardMarkup();
    document.body.appendChild(root);

    var toggleBtn = root.querySelector('[data-hp-sh-toggle]');
    var card = document.getElementById('hp-social-hub-card');
    var copyBtn = root.querySelector('[data-hp-sh-copy]');
    var copyTimer = null;

    function setOpen(open) {
      root.classList.toggle('is-open', open);
      if (toggleBtn) toggleBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
      if (card) card.setAttribute('aria-hidden', open ? 'false' : 'true');
    }

    if (toggleBtn) {
      toggleBtn.addEventListener('click', function (e) {
        e.stopPropagation();
        setOpen(!root.classList.contains('is-open'));
      });
    }

    if (copyBtn) {
      copyBtn.addEventListener('click', function (e) {
        e.preventDefault();
        e.stopPropagation();
        copyText(CONTACT_EMAIL)
          .then(function () {
            copyBtn.classList.add('is-copied');
            copyBtn.innerHTML = svg('check', 12) + '<span>تم النسخ</span>';
            clearTimeout(copyTimer);
            copyTimer = setTimeout(function () {
              copyBtn.classList.remove('is-copied');
              copyBtn.innerHTML = svg('copy', 12) + '<span>نسخ</span>';
            }, 2200);
          })
          .catch(function () {
            window.location.href = 'mailto:' + encodeURIComponent(CONTACT_EMAIL);
          });
      });
    }

    document.addEventListener('click', function (e) {
      if (!root.classList.contains('is-open')) return;
      if (!root.contains(e.target)) setOpen(false);
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && root.classList.contains('is-open')) {
        setOpen(false);
        if (toggleBtn) toggleBtn.focus();
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mountSocialHub, { once: true });
  } else {
    mountSocialHub();
  }
})();

// === END OF assets/js/social-hub.js ===
