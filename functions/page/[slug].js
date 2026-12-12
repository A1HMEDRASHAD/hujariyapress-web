// =============================================================================
// الصفحات المؤسسية الأربع — موقع «حجرية برس» (Cloudflare Workers / Pages Edge SSR)
// المسارات: /page/about | /page/editorial-policy | /page/privacy | /page/contact
// بيانات حقيقية 100% + قنوات التواصل والإعلانات المعتمدة + بطاقات المنصات الرسمية
// =============================================================================

import {
  CACHE_TTLS,
  INSTITUTIONAL_PAGES,
  OFFICIAL_CONTACT,
  OFFICIAL_SOCIALS,
  SITE_DEFAULTS,
  buildAbsoluteUrl,
  buildMailtoHref,
  resolveContactEmail,
  resolveRuntimeConfig,
} from '../_lib/config.js';
import {
  escapeHtmlBasic,
  getPublicLiveCoverages,
  getPublicSiteSettings,
  getPublicWriters,
  getPublishedPosts,
} from '../_lib/data.js';
import {
  createHtmlResponse,
  renderHtmlDocument,
  renderMaintenancePage,
  renderNotFoundPage,
  svgIcon,
} from '../_lib/layout.js';

// =============================================================================
// 1. أدوات مساعدة للمسار
// =============================================================================

function safeDecode(raw = '') {
  try {
    return decodeURIComponent(String(raw || '')).trim();
  } catch {
    return String(raw || '').trim();
  }
}

// =============================================================================
// 2. محتوى الصفحات المؤسسية الأربع
// =============================================================================

function buildAboutBodyHtml({ brandName, stats, origin }) {
  return `
    <p>
      <strong>${escapeHtmlBasic(brandName)}</strong> منصة إخبارية وصحفية مستقلة تُعنى بتغطية أخبار الحجرية وتعز واليمن عموماً، وتسعى إلى تقديم خدمة إخبارية دقيقة وسريعة وموثّقة تجمع بين التغطية الميدانية المباشرة والتحليل الرصين وملفات القضايا الممتدة.
    </p>

    <h2>رسالتنا ورؤيتنا التحريرية</h2>
    <p>
      نعمل انطلاقاً من التزام مهني صارم بنقل الوقائع كما هي على الأرض، وإعلاء قيم الدولة الشرعية وسيادتها ومؤسساتها الدستورية والمصلحة العامة للمواطن، بعيداً عن التبعية الحزبية أو الإثارة المضلِّلة، مع فتح مساحة للرأي المسؤول والتحقيق الميداني المعمّق.
    </p>

    <h2>مسارات التغطية في المنصة</h2>
    <ul>
      <li><strong>الأخبار الميدانية واليومية:</strong> رصد متواصل للأحداث المحلية والسياسية والاقتصادية والخدمية في الحجرية وتعز ومختلف المحافظات.</li>
      <li><strong>التغطيات الحية المباشرة:</strong> غرف متابعة لحظية للأحداث العاجلة والتطورات الكبرى بتحديث متتابع ومنضبط.</li>
      <li><strong>ملفات القضايا الحية:</strong> ملفات استقصائية وتوثيقية تجمع الخط الزمني والوقائع المحورية وكافة التقارير المرتبطة بكل قضية في مرجع واحد.</li>
      <li><strong>أقلام ${escapeHtmlBasic(brandName)}:</strong> نافذة للكتّاب والصحفيين والمراسلين المعتمدين لتقديم المقالات والتحليلات والتقارير الموقّعة.</li>
    </ul>

    <div class="hp-grid-2" style="margin-top:6px;">
      <div class="hp-context-box" style="flex-direction:column;align-items:flex-start;gap:4px;">
        <span class="hp-chip is-section">الأقسام الإخبارية النشطة</span>
        <strong style="font-family:var(--hp-font-heading);font-size:1.35rem;color:var(--hp-ink);">
          ${stats.sectionsCount} أقسام متخصصة
        </strong>
      </div>
      <div class="hp-context-box" style="flex-direction:column;align-items:flex-start;gap:4px;">
        <span class="hp-chip is-section">الأرشيف الرقمي</span>
        <strong style="font-family:var(--hp-font-heading);font-size:1.35rem;color:var(--hp-ink);">
          ${stats.postsCount > 0 ? `${stats.postsCount}+ مادة منشورة` : 'بث إخباري متجدد'}
        </strong>
      </div>
    </div>

    <h2>المساءلة والشفافية</h2>
    <p>
      تخضع جميع المواد المنشورة على نطاق <strong>${escapeHtmlBasic(origin)}</strong> لميثاقنا التحريري المعلن، ونرحّب دائماً بملاحظات القراء والجهات المعنية وطلبات التصحيح وحق الرد عبر <a href="/page/contact">قنوات التواصل الرسمية</a>.
    </p>

    <div class="hp-state-actions" style="justify-content:flex-start;margin-top:8px;">
      <a class="hp-btn-primary" style="text-decoration:none;" href="/page/editorial-policy">
        ${svgIcon('book-open', 'hp-ico hp-ico-sm')}
        <span>السياسة التحريرية ومعايير التحقق</span>
      </a>
      <a class="hp-btn-soft" style="text-decoration:none;" href="/writers">
        ${svgIcon('feather', 'hp-ico hp-ico-sm')}
        <span>تعرّف على أقلام ${escapeHtmlBasic(brandName)}</span>
      </a>
    </div>
  `;
}

function buildEditorialPolicyBodyHtml({ brandName }) {
  return `
    <p>
      تلتزم غرفة أخبار <strong>${escapeHtmlBasic(brandName)}</strong> بمجموعة من المعايير المهنية والأخلاقية التي تحكم عملية جمع الأخبار والتحقق منها وتحريرها ونشرها وتصحيحها، بما يضمن ثقة القارئ ومصداقية المحتوى.
    </p>

    <h2>1. الدقة والتحقق قبل السبق</h2>
    <ul>
      <li>لا يُنشر أي خبر ميداني أو تصريح إلا بعد التحقق من مصدره ومقاطعته بمصدر ثانٍ أو بوثيقة أو شهادة موثوقة كلما أمكن ذلك.</li>
      <li>في التغطيات العاجلة التي تتطور وقائعها لحظياً، تُميَّز المعلومات الأولية بوضوح وتُحدَّث المادة مع توضيح وقت آخر تحديث.</li>
      <li>تُفحَص الصور والوسائط قبل نشرها للتأكد من سياقها الزمني والمكاني وتجنّب إعادة تدوير مواد قديمة أو مضلّلة.</li>
    </ul>

    <h2>2. الاستقلالية والانحياز المهني للمصلحة العامة</h2>
    <p>
      تعمل <strong>${escapeHtmlBasic(brandName)}</strong> كمنصة صحفية مستقلة غير تابعة لأي حزب أو تكتل سياسي، وتنحاز في خطها التحريري إلى قيم الدولة الشرعية وسيادتها وسيادة القانون وحقوق المواطنين، مع الالتزام بتمثيل مختلف الآراء ذات الصلة بموضوعية وتوازن.
    </p>

    <h2>3. التفريق بين الخبر والرأي والمحتوى الإعلاني</h2>
    <ul>
      <li>تُفصَل التقارير الإخبارية الخالصة عن مقالات الرأي والتحليلات الشخصية، وتُعبّر المقالات الموقّعة بأسماء كتّابها عن آرائهم ولا تعكس بالضرورة الموقف المؤسسي للمنصة.</li>
      <li>تُوسَم أي مادة إعلانية أو برعاية تجارية بشارة صريحة وواضحة تفرّقها تماماً عن المحتوى الصحفي المستقل.</li>
    </ul>

    <h2>4. التوقيع التحريري ونسبة المصادر</h2>
    <p>
      تُنسب الأخبار والتقارير الجماعية الصادرة عن غرفة الأخبار إلى <strong>${escapeHtmlBasic(brandName)}</strong>، بينما تحمل التحقيقات والمقالات والمراسلات الميدانية الفردية اسم كاتبها أو مراسلها عند اعتماد ظهوره في سجل «أقلام ${escapeHtmlBasic(brandName)}». كما نلتزم بحماية سرية المصادر التي تطلب عدم الكشف عن هويتها لأسباب أمنية أو مهنية مشروعة.
    </p>

    <h2>5. سياسة التصحيح وحق الرد</h2>
    <blockquote>
      الاعتراف بالخطأ وتصحيحه بشفافية جزء أصيل من أمانة العمل الصحفي وليس انتقاصاً منها.
    </blockquote>
    <ul>
      <li>عند اكتشاف خطأ جوهري في معلومة أو اسم أو رقم، يُصحَّح النص فوراً مع تحديث تاريخ التعديل وإيضاح التصحيح متى أثّر في جوهر الخبر.</li>
      <li>نكفل حق الرد والتوضيح للأفراد والمؤسسات الواردة أسماؤهم في تقاريرنا، ويمكن إرسال طلبات التصحيح أو الرد مباشرة عبر صفحة <a href="/page/contact">اتصل بنا</a>.</li>
    </ul>
  `;
}

function buildPrivacyBodyHtml({ brandName, origin }) {
  return `
    <p>
      نحترم في <strong>${escapeHtmlBasic(brandName)}</strong> خصوصية قرائنا وزوارنا؛ وقد صُمّم موقع <strong>${escapeHtmlBasic(origin)}</strong> ليوفّر تجربة قراءة سريعة وآمنة بأقل قدر ممكن من البيانات التقنية، دون تتبّع تطفّلي أو بيع لبيانات المستخدمين.
    </p>

    <h2>1. البيانات التقنية الأساسية والأمان</h2>
    <p>
      تعمل المنصة عبر بنية الحوسبة الطرفية لشبكة <strong>Cloudflare</strong> لتسريع التصفح وحماية الموقع من الهجمات الإلكترونية. قد تُعالج خوادم الشبكة مؤقتاً بيانات تقنية قياسية (مثل عنوان IP ونوع المتصفح والصفحة المطلوبة) لغرض الحماية من الهجمات وقياس استقرار الخدمة ومنع إساءة الاستخدام فقط.
    </p>

    <h2>2. ملفات الارتباط والتخزين المحلي</h2>
    <ul>
      <li>لا نستخدم ملفات ارتباط إعلانية تتبعية عابرة للمواقع لملاحقة القراء.</li>
      <li>قد يحتفظ المتصفح ببعض الملفات المخزّنة مؤقتاً (Cache) لتسريع تحميل الصفحات والخطوط والصور عند تصفح الموقع مجدداً.</li>
    </ul>

    <h2>3. سرية المراسلات والمصادر الصحفية</h2>
    <p>
      تُعامل جميع الرسائل والبلاغات والوثائق التي تُرسل إلى غرفة الأخبار عبر قنوات التواصل الرسمية بسرية تامة، ولا تُشارَك بيانات المرسلين مع أي طرف ثالث إلا بموافقتهم الصريحة أو بموجب التزام قانوني ملزم.
    </p>

    <h2>4. الروابط الخارجية ومنصات التواصل</h2>
    <p>
      تتضمن المنصة روابط لحساباتنا الرسمية على منصات التواصل الاجتماعي وللمصادر الخارجية. تخضع تلك المنصات لسياسات الخصوصية الخاصة بها ولا تتحمّل <strong>${escapeHtmlBasic(brandName)}</strong> مسؤولية ممارساتها.
    </p>

    <h2>5. تحديثات سياسة الخصوصية</h2>
    <p>
      قد نقوم بتحديث هذه السياسة مستقبلاً عند إضافة ميزات جديدة، وسيُنشَر أي تعديل في هذه الصفحة بوضوح. للاستفسار حول الخصوصية يمكنك التواصل معنا عبر صفحة <a href="/page/contact">اتصل بنا</a>.
    </p>
  `;
}

function renderSocialPlatformCardHtml(item) {
  return `
    <a
      href="${escapeHtmlBasic(item.url)}"
      target="_blank"
      rel="noopener noreferrer"
      class="hp-card"
      style="padding:14px 16px;flex-direction:row;align-items:center;gap:13px;text-decoration:none;color:inherit;"
    >
      <span
        style="flex-shrink:0;width:44px;height:44px;border-radius:13px;display:inline-flex;align-items:center;justify-content:center;background:var(--hp-bg);border:1px solid var(--hp-border-strong);color:${escapeHtmlBasic(
          item.accent
        )};"
      >
        ${svgIcon(item.icon, 'hp-ico')}
      </span>
      <div style="min-width:0;flex:1;display:flex;flex-direction:column;gap:2px;">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
          <strong style="font-family:var(--hp-font-heading);font-size:0.94rem;color:var(--hp-ink);">
            ${escapeHtmlBasic(item.name)}
          </strong>
          <span style="color:var(--hp-ink-muted);display:inline-flex;">
            ${svgIcon('external-link', 'hp-ico hp-ico-xs')}
          </span>
        </div>
        <span dir="ltr" style="font-size:0.8rem;font-weight:700;color:var(--hp-crimson);text-align:right;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">
          ${escapeHtmlBasic(item.handle)}
        </span>
        <span style="font-size:0.78rem;color:var(--hp-ink-muted);line-height:1.45;">
          ${escapeHtmlBasic(item.role)}
        </span>
      </div>
    </a>
  `;
}

function buildContactBodyHtml({ brandName, origin, contactEmail }) {
  const editorialMailHref = buildMailtoHref(
    contactEmail,
    `مراسلة غرفة الأخبار — ${brandName}`,
    `مرحباً فريق ${brandName}،\n\nأود التواصل بخصوص:`
  );
  const adsMailHref = buildMailtoHref(
    contactEmail,
    `استفسار عن الإعلان والرعاية — ${brandName}`,
    `مرحباً إدارة ${brandName}،\n\nأرغب في الاستفسار عن مساحات الإعلان والرعاية على المنصة.`
  );

  return `
    <p>
      ترحّب غرفة أخبار وإدارة تحرير <strong>${escapeHtmlBasic(brandName)}</strong> بتواصل القراء والمصادر الميدانية والجهات الرسمية والكتّاب والمعلنين عبر القنوات الرسمية المعتمدة أدناه.
    </p>

    <div
      class="hp-context-box"
      style="background:linear-gradient(160deg,#ffffff 0%,#fff7f8 100%);border-color:var(--hp-border-rose);align-items:flex-start;flex-direction:column;gap:6px;"
    >
      <span class="hp-chip is-breaking">قنوات التواصل الرسمية المعتمدة فقط</span>
      <p style="margin:0;font-size:0.92rem;color:var(--hp-ink);line-height:1.72;">
        ${escapeHtmlBasic(OFFICIAL_CONTACT.policyNotice)}
      </p>
    </div>

    <div class="hp-grid-2" style="margin-top:8px;">
      <section class="hp-card" style="padding:18px;gap:12px;">
        <div class="hp-card-chips">
          <span class="hp-chip is-section">غرفة الأخبار والتحرير</span>
        </div>
        <h3 style="font-family:var(--hp-font-heading);font-size:1.04rem;font-weight:800;margin:0;">
          الأخبار، البيانات، وطلبات التصحيح
        </h3>
        <p style="font-size:0.88rem;color:var(--hp-ink-2);line-height:1.7;margin:0;">
          لإرسال البيانات الصحفية، البلاغات الميدانية الموثّقة، مساهمات المقالات، أو طلبات التصحيح وحق الرد على أي مادة منشورة.
        </p>
        <div style="margin-top:auto;padding-top:6px;display:flex;flex-direction:column;gap:8px;">
          <a
            class="hp-btn-primary"
            style="width:100%;text-decoration:none;"
            href="${escapeHtmlBasic(OFFICIAL_CONTACT.messengerUrl)}"
            target="_blank"
            rel="noopener noreferrer"
          >
            ${svgIcon('messenger', 'hp-ico hp-ico-sm')}
            <span>مراسلة عبر فيسبوك ماسنجر</span>
          </a>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
            <a
              class="hp-btn-soft"
              style="width:100%;text-decoration:none;font-size:0.82rem;padding:0 10px;"
              href="${escapeHtmlBasic(OFFICIAL_CONTACT.instagramUrl)}"
              target="_blank"
              rel="noopener noreferrer"
            >
              ${svgIcon('instagram', 'hp-ico hp-ico-xs')}
              <span>إنستغرام</span>
            </a>
            <a
              class="hp-btn-soft"
              style="width:100%;text-decoration:none;font-size:0.82rem;padding:0 10px;"
              href="${escapeHtmlBasic(editorialMailHref)}"
            >
              ${svgIcon('mail', 'hp-ico hp-ico-xs')}
              <span>البريد الإلكتروني</span>
            </a>
          </div>
        </div>
      </section>

      <section id="ads-contact" class="hp-card" style="padding:18px;gap:12px;">
        <div class="hp-card-chips">
          <span class="hp-chip is-sponsor">الإعلانات والرعاية</span>
        </div>
        <h3 style="font-family:var(--hp-font-heading);font-size:1.04rem;font-weight:800;margin:0;">
          الشراكات والمساحات الإعلانية
        </h3>
        <p style="font-size:0.88rem;color:var(--hp-ink-2);line-height:1.7;margin:0;">
          للاستفسار عن الرعايات المؤسسية والإعلانات المتوافقة مع معاييرنا التحريرية الواضحة والمفصولة تماماً عن المحتوى الإخباري.
        </p>
        <div style="margin-top:auto;padding-top:6px;display:flex;flex-direction:column;gap:8px;">
          <a
            class="hp-btn-primary"
            style="width:100%;text-decoration:none;"
            href="${escapeHtmlBasic(adsMailHref)}"
          >
            ${svgIcon('mail', 'hp-ico hp-ico-sm')}
            <span>مراسلة قسم الإعلانات بالبريد</span>
          </a>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
            <a
              class="hp-btn-soft"
              style="width:100%;text-decoration:none;font-size:0.82rem;padding:0 10px;"
              href="${escapeHtmlBasic(OFFICIAL_CONTACT.messengerUrl)}"
              target="_blank"
              rel="noopener noreferrer"
            >
              ${svgIcon('messenger', 'hp-ico hp-ico-xs')}
              <span>ماسنجر</span>
            </a>
            <a
              class="hp-btn-soft"
              style="width:100%;text-decoration:none;font-size:0.82rem;padding:0 10px;"
              href="${escapeHtmlBasic(OFFICIAL_CONTACT.instagramUrl)}"
              target="_blank"
              rel="noopener noreferrer"
            >
              ${svgIcon('instagram', 'hp-ico hp-ico-xs')}
              <span>إنستغرام</span>
            </a>
          </div>
        </div>
      </section>
    </div>

    <div class="hp-context-box" style="margin-top:4px;flex-wrap:wrap;gap:12px;">
      <div style="display:flex;align-items:center;gap:11px;min-width:0;flex:1;">
        <span
          style="width:40px;height:40px;border-radius:12px;background:var(--hp-rose-50);color:var(--hp-crimson);display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;"
        >
          ${svgIcon('mail', 'hp-ico hp-ico-sm')}
        </span>
        <div style="display:flex;flex-direction:column;gap:2px;min-width:0;">
          <strong style="font-family:var(--hp-font-heading);font-size:0.9rem;color:var(--hp-ink);">
            البريد الإلكتروني الرسمي
          </strong>
          <a
            dir="ltr"
            href="${escapeHtmlBasic(editorialMailHref)}"
            style="font-size:0.88rem;font-weight:700;color:var(--hp-crimson);word-break:break-all;text-align:right;"
          >${escapeHtmlBasic(contactEmail)}</a>
        </div>
      </div>
      <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
        <a
          class="hp-btn-soft"
          style="height:38px;padding:0 14px;font-size:0.82rem;text-decoration:none;"
          href="${escapeHtmlBasic(editorialMailHref)}"
        >
          ${svgIcon('mail', 'hp-ico hp-ico-xs')}
          <span>إرسال رسالة</span>
        </a>
        <button
          type="button"
          class="hp-btn-soft"
          style="height:38px;padding:0 14px;font-size:0.82rem;"
          data-hp-copy-url="${escapeHtmlBasic(contactEmail)}"
        >
          ${svgIcon('copy', 'hp-ico hp-ico-xs')}
          <span>نسخ البريد</span>
        </button>
      </div>
    </div>

    <h2 id="official-socials">تابعنا على منصاتنا الرسمية</h2>
    <p>
      اضغط على أي منصة أدناه للانتقال مباشرة إلى حساب <strong>${escapeHtmlBasic(brandName)}</strong> الرسمي الموثّق لمتابعة الأخبار العاجلة والتقارير اليومية:
    </p>

    <div class="hp-grid-2">
      ${OFFICIAL_SOCIALS.map(renderSocialPlatformCardHtml).join('')}
    </div>

    <h2>إرشادات سريعة قبل إرسال خبر أو طلب تصحيح</h2>
    <ul>
      <li><strong>عند طلب تصحيح أو حق رد:</strong> أرفق رابط المقال المعني وحدّد الفقرة بدقة مع المستند أو التوضيح الرسمي ليتم التعامل معه بأولوية عالية.</li>
      <li><strong>عند إرسال بلاغ ميداني:</strong> اذكر المكان والزمان بوضوح وأي وثائق أو صور أصلية غير معدّلة، مع الإشارة إن كنت ترغب في إبقاء هويتك سرية.</li>
      <li><strong>عند اقتراح مقال رأي:</strong> أرسل النص الكامل مع نبذة تعريفية مختصرة عن الكاتب.</li>
    </ul>

    <div class="hp-context-box">
      <div style="display:flex;flex-direction:column;gap:3px;min-width:0;">
        <strong style="font-family:var(--hp-font-heading);font-size:0.92rem;">
          الرابط الرسمي للمنصة
        </strong>
        <a
          dir="ltr"
          href="${escapeHtmlBasic(origin)}"
          style="font-size:0.86rem;color:var(--hp-ink-muted);word-break:break-all;text-align:right;"
        >${escapeHtmlBasic(origin)}</a>
      </div>
      <button type="button" class="hp-btn-soft" data-hp-copy-url="${escapeHtmlBasic(origin)}">
        ${svgIcon('copy', 'hp-ico hp-ico-sm')}
        <span>نسخ رابط الموقع</span>
      </button>
    </div>
  `;
}

// =============================================================================
// 3. العمود الجانبي للتنقل بين الصفحات المؤسسية وروابط الفهرسة
// =============================================================================

function renderInstitutionalSidebarHtml(activeSlug, brandName, contactEmail) {
  const pagesList = Object.values(INSTITUTIONAL_PAGES);

  return `
    <aside class="hp-article-aside" aria-label="صفحات المؤسسة وروابط التغذية">
      <div class="hp-wire-panel">
        <div class="hp-wire-head">
          <h2 class="hp-wire-title">
            ${svgIcon('book-open', 'hp-ico hp-ico-sm')}
            <span>عن ${escapeHtmlBasic(brandName)}</span>
          </h2>
        </div>
        <div class="hp-wire-list">
          ${pagesList
            .map((item) => {
              const isCurrent = item.slug === activeSlug;
              return `
                <a
                  class="hp-wire-item"
                  href="/page/${escapeHtmlBasic(item.slug)}"
                  ${isCurrent ? 'aria-current="page" style="background:var(--hp-rose-50);"' : ''}
                >
                  <div class="hp-wire-item-title" style="${
                    isCurrent ? 'color:var(--hp-crimson-deep);font-weight:800;' : ''
                  }">${escapeHtmlBasic(item.title)}</div>
                  <div class="hp-wire-item-top" style="font-weight:500;">
                    ${escapeHtmlBasic(item.description)}
                  </div>
                </a>
              `;
            })
            .join('')}
        </div>
      </div>

      <div class="hp-wire-panel">
        <div class="hp-wire-head">
          <h2 class="hp-wire-title">
            ${svgIcon('mail', 'hp-ico hp-ico-sm')}
            <span>تواصل سريع</span>
          </h2>
        </div>
        <div class="hp-wire-list">
          <a
            class="hp-wire-item"
            href="${escapeHtmlBasic(OFFICIAL_CONTACT.messengerUrl)}"
            target="_blank"
            rel="noopener noreferrer"
          >
            <div class="hp-wire-item-top">الرسائل الفورية</div>
            <div class="hp-wire-item-title">فيسبوك ماسنجر</div>
          </a>
          <a
            class="hp-wire-item"
            href="${escapeHtmlBasic(OFFICIAL_CONTACT.instagramUrl)}"
            target="_blank"
            rel="noopener noreferrer"
          >
            <div class="hp-wire-item-top">الرسائل المباشرة</div>
            <div class="hp-wire-item-title">إنستغرام (@hujariyapress)</div>
          </a>
          <a
            class="hp-wire-item"
            href="${escapeHtmlBasic(buildMailtoHref(contactEmail, `تواصل مع ${brandName}`))}"
          >
            <div class="hp-wire-item-top">المراسلات والإعلانات</div>
            <div class="hp-wire-item-title" dir="ltr" style="text-align:right;">
              ${escapeHtmlBasic(contactEmail)}
            </div>
          </a>
        </div>
      </div>

      <div class="hp-wire-panel">
        <div class="hp-wire-head">
          <h2 class="hp-wire-title">
            ${svgIcon('rss', 'hp-ico hp-ico-sm')}
            <span>الخلاصات والشفافية التقنية</span>
          </h2>
        </div>
        <div class="hp-wire-list">
          <a class="hp-wire-item" href="/rss.xml">
            <div class="hp-wire-item-top">تحديث مستمر</div>
            <div class="hp-wire-item-title">خلاصة الأخبار (RSS 2.0)</div>
          </a>
          <a class="hp-wire-item" href="/news-sitemap.xml">
            <div class="hp-wire-item-top">Google News</div>
            <div class="hp-wire-item-title">خريطة الأخبار العاجلة (48 ساعة)</div>
          </a>
          <a class="hp-wire-item" href="/sitemap.xml">
            <div class="hp-wire-item-top">الفهرسة الشاملة</div>
            <div class="hp-wire-item-title">خريطة الموقع الكاملة</div>
          </a>
        </div>
      </div>
    </aside>
  `;
}

// =============================================================================
// 4. معالج الطلب الرئيسي (GET / HEAD)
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

  const slug = safeDecode(context.params?.slug || '').toLowerCase();
  const pageMeta = INSTITUTIONAL_PAGES[slug];

  if (!pageMeta) {
    return renderNotFoundPage({
      settings,
      origin,
      title: 'الصفحة المؤسسية غير موجودة',
      message: 'يمكنك تصفح صفحات «من نحن» و«السياسة التحريرية» و«سياسة الخصوصية» و«اتصل بنا» من التذييل.',
    });
  }

  const [allPosts, liveList, writersList] = await Promise.all([
    getPublishedPosts(runtime, {
      limit: 60,
      sections: settings.visibleSections,
      waitUntil,
      ttlSeconds: CACHE_TTLS.HOME_LIST,
    }),
    getPublicLiveCoverages(runtime, { limit: 12, waitUntil }),
    slug === 'about'
      ? getPublicWriters(runtime, { limit: 60, waitUntil })
      : Promise.resolve([]),
  ]);

  const activeLives = liveList.filter((l) => l.isLiveNow);
  const breakingPosts = allPosts.filter((p) => p.isBreaking).slice(0, 8);
  const brandName = settings.branding?.brandName || SITE_DEFAULTS.brandName;
  const contactEmail = resolveContactEmail(settings.ads);

  const stats = {
    sectionsCount: settings.visibleSections.length,
    postsCount: allPosts.length,
    writersCount: writersList.length,
  };

  let bodyHtml = '';
  let schemaType = 'WebPage';
  let kickerLabel = 'وثيقة مؤسسية';

  if (slug === 'about') {
    bodyHtml = buildAboutBodyHtml({ brandName, stats, origin });
    schemaType = 'AboutPage';
    kickerLabel = 'التعريف بالمنصة';
  } else if (slug === 'editorial-policy') {
    bodyHtml = buildEditorialPolicyBodyHtml({ brandName });
    schemaType = 'WebPage';
    kickerLabel = 'ميثاق العمل الصحفي';
  } else if (slug === 'privacy') {
    bodyHtml = buildPrivacyBodyHtml({ brandName, origin });
    schemaType = 'WebPage';
    kickerLabel = 'حماية البيانات';
  } else {
    bodyHtml = buildContactBodyHtml({
      brandName,
      origin,
      contactEmail,
    });
    schemaType = 'ContactPage';
    kickerLabel = 'التواصل والمنصات الرسمية';
  }

  const canonicalPath = `/page/${pageMeta.slug}`;
  const canonicalUrl = buildAbsoluteUrl(origin, canonicalPath);

  const contentHtml = `
    <div class="hp-container">
      <nav class="hp-breadcrumb" aria-label="مسار التنقل">
        <a href="/">الرئيسية</a>
        ${svgIcon('chevron-left', 'hp-ico hp-ico-xs')}
        <span>${escapeHtmlBasic(pageMeta.title)}</span>
      </nav>

      <header class="hp-page-hero">
        <div class="hp-card-chips">
          <span class="hp-chip is-section">${escapeHtmlBasic(kickerLabel)}</span>
          <span class="hp-chip" style="background:#ffffff;color:var(--hp-ink-muted);">
            ${escapeHtmlBasic(brandName)}
          </span>
        </div>
        <h1>${escapeHtmlBasic(pageMeta.title)}</h1>
        <p>${escapeHtmlBasic(pageMeta.description)}</p>
      </header>

      <div class="hp-article-shell" style="margin-top:24px;">
        <article class="hp-article-card">
          <div class="hp-article-content">
            ${bodyHtml}
          </div>
        </article>

        ${renderInstitutionalSidebarHtml(slug, brandName, contactEmail)}
      </div>
    </div>
  `;

  const extraJsonLd = [
    {
      '@type': schemaType,
      '@id': `${canonicalUrl}#page`,
      url: canonicalUrl,
      name: `${pageMeta.title} | ${brandName}`,
      description: pageMeta.description,
      inLanguage: 'ar',
      isPartOf: { '@id': `${origin}/#website` },
      about: { '@id': `${origin}/#organization` },
      ...(slug === 'contact' ? { mainEntity: { '@id': `${origin}/#organization` } } : {}),
    },
  ];

  const html = renderHtmlDocument({
    settings,
    origin,
    path: canonicalPath,
    title: pageMeta.title,
    description: pageMeta.description,
    ogType: 'website',
    breadcrumbs: [
      { name: 'الرئيسية', path: '/' },
      { name: pageMeta.title, path: canonicalPath },
    ],
    extraJsonLd,
    currentNav: `page:${slug}`,
    activeLiveCount: activeLives.length,
    breakingPosts,
    contentHtml,
  });

  return createHtmlResponse(html, {
    status: 200,
    ttlSeconds: CACHE_TTLS.WRITERS,
    method,
  });
}

// === END OF functions/page/[slug].js ===
