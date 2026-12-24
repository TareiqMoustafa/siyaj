/* SIYAJ — privacy proof, settings and about */
(function (S) {
  'use strict';
  const { h } = S;

  S.view('privacy', {
    title: ['الخصوصية', 'Privacy'], icon: 'eye', group: 'system',
    render(el, ctx) {
      const L = S.L, log = h('div'), diag = h('ul.rules');
      const draw = () => S.fill(log, S.net.log.length
        ? h('table', h('thead', h('tr', h('th', L('الوقت', 'Time')), h('th', L('إلى', 'To')), h('th', L('ما أُرسل', 'Sent')), h('th', L('الرد', 'Status')))), h('tbody', S.net.log.map((e) => h('tr', h('td', new Date(e.time).toLocaleTimeString(S.locale())), h('td', { dir: 'ltr' }, e.host + e.path), h('td', e.sent), h('td', String(e.status))))))
        : S.ui.empty(L('لم يغادر متصفحك أي طلب في هذه الجلسة.', 'Nothing has left your browser this session.')));
      document.addEventListener('siyaj:net', draw);
      ctx.onDispose(() => document.removeEventListener('siyaj:net', draw));

      const stored = S.store.keys();
      const checks = [['Web Crypto', !!(window.crypto && crypto.subtle)], [L('سياق آمن (HTTPS)', 'Secure context (HTTPS)'), window.isSecureContext], [L('التخزين المحلي', 'Local storage'), S.store.set('probe', 1)], ['Service Worker', 'serviceWorker' in navigator], [L('الحافظة', 'Clipboard'), !!(navigator.clipboard && navigator.clipboard.writeText)], ['WebAuthn', !!window.PublicKeyCredential], ['Trusted Types', !!window.trustedTypes]];
      S.store.remove('probe');
      S.fill(diag, checks.map(([n, ok]) => h('li' + (ok ? '.yes' : '.maybe'), n)));

      S.add(el,
        S.ui.head(L('إثبات الخصوصية', 'Privacy proof'), L('لا تثق بالكلام — راقب ما يخرج من متصفحك.', 'Do not take our word — watch what leaves your browser.')),
        S.ui.card(null, h('label.switch', h('input', { type: 'checkbox', id: 'zeroCloud', checked: S.net.isLocked(), onchange: (e) => { S.net.setLocked(e.target.checked); S.renderRoute(); } }), h('i'), h('span', h('b', L('وضع العزل', 'Isolation mode')), h('small', L('يمنع كل اتصال خارجي من التطبيق إلا بإذنك لكل مرة.', 'Blocks every outside request unless you allow it each time.'))))),
        S.ui.card(L('سجل الاتصالات (هذه الجلسة)', 'Request log (this session)'), log, h('p.muted.small', L('للتحقق المستقل: افتح أدوات المطوّر ← Network. وسياسة أمان المحتوى (CSP) تمنع المتصفح من الاتصال بغير الوجهات المعلنة.', 'Verify independently in DevTools → Network. A Content Security Policy limits the browser to the declared destinations.'))),
        S.ui.card(L('الوجهات المسموحة', 'Allowed destinations'), h('table', h('tbody', [['api.pwnedpasswords.com', L('5 خانات من البصمة', '5 hash characters')], ['haveibeenpwned.com', L('تنزيل القائمة العامة', 'public list download')], ['api.xposedornot.com', L('بريدك، عند طلبك', 'your email, on request')], [L('خادمك الوسيط (‎*.vercel.app)', 'your proxy (*.vercel.app)'), L('بريدك، عند طلبك', 'your email, on request')]].map(([a, b]) => h('tr', h('td', { dir: 'auto' }, a), h('td', b)))))),
        S.ui.card(L('ما المحفوظ على هذا الجهاز', 'Stored on this device'), stored.length ? h('div.chips', stored.map((k) => S.ui.badge(k.replace('siyaj.', '')))) : S.ui.empty(L('لا شيء', 'Nothing')), h('p.muted.small', L('لا تُحفظ كلمات المرور ولا ملف الخزنة إطلاقاً.', 'Passwords and vault files are never stored.')),
          S.ui.btn(L('امسح كل بيانات سِياج', 'Erase all SIYAJ data'), async () => { const ok = await S.modal({ title: L('مسح كل البيانات؟', 'Erase everything?'), body: h('p', L('سيُحذف السجل والإعدادات والقوائم من هذا المتصفح.', 'History, settings and checklists are removed from this browser.')), actions: [{ label: L('إلغاء', 'Cancel'), value: false }, { label: L('امسح', 'Erase'), value: true, primary: true }] }); if (!ok) return; S.store.wipe(); location.reload(); }, 'danger')),
        S.ui.card(L('فحص بيئة التشغيل', 'Environment check'), diag));
      draw();
    }
  });

  S.view('settings', {
    title: ['الإعدادات', 'Settings'], icon: 'gear', group: 'system',
    render(el) {
      const L = S.L;
      const pick = (label, value, items, onchange, id) => S.ui.field(label, h('select', { id, onchange: (e) => onchange(e.target.value) }, items.map(([v, t]) => h('option', { value: v, selected: v === value }, t))));
      S.add(el,
        S.ui.head(L('الإعدادات', 'Settings')),
        S.ui.card(L('المظهر واللغة', 'Look and language'), h('div.grid.g3',
          pick(L('اللغة', 'Language'), S.lang, [['ar', 'العربية'], ['en', 'English']], (v) => S.setLang(v), 'setLang'),
          pick(L('الوضع', 'Mode'), S.store.get('theme', 'dark'), [['dark', L('ليلي', 'Dark')], ['light', L('نهاري', 'Light')]], (v) => S.setTheme(v), 'setTheme'),
          pick(L('اللون', 'Accent'), S.store.get('accent', 'gold'), [['gold', L('ذهبي', 'Gold')], ['emerald', L('زمردي', 'Emerald')], ['sapphire', L('ياقوتي أزرق', 'Sapphire')], ['rose', L('وردي', 'Rose')]], (v) => S.setAccent(v), 'setAccent')),
          S.ui.check(L('خط أكبر', 'Larger text'), S.store.get('large', false), (v) => { S.store.set('large', v); S.applyTheme(); })),
        S.ui.card(L('الخادم الوسيط', 'Proxy server'), S.ui.field(L('رابط النشر (اختياري)', 'Deployment URL (optional)'), h('input', { type: 'url', dir: 'ltr', id: 'proxyUrl', placeholder: 'https://siyaj-proxy.vercel.app', value: S.leaks.proxyUrl(), onchange: (e) => { const v = e.target.value.trim(); if (v && !/^https:\/\//.test(v)) return S.toast(L('يجب أن يبدأ الرابط بـ \u2066https://\u2069', 'The URL must start with https://'), 'warn'); S.store.set('proxy', v); S.toast(L('حُفظ', 'Saved'), 'success'); } }), L('مطلوب لمصدر HIBP، واحتياطي لفحص البريد المجاني. النطاق المخصّص غير ‎*.vercel.app يجب إضافته إلى سياسة CSP.', 'Required for HIBP; fallback for the free check. A custom domain (not *.vercel.app) must be added to the CSP.'))));
    }
  });

  const STANDARDS = [['NIST SP 800-63B-4', 'طول 15 لعامل واحد، حظر المسرّبة، لا قواعد تركيب ولا تغيير دوري', 'Length, blocklists, no composition or rotation rules'], ['OWASP ASVS 5.0', 'مرجع تصميم متطلبات المصادقة', 'Authentication requirements reference'], ['OWASP Password Storage', 'Argon2id / PBKDF2 في المختبر التعليمي', 'Argon2id / PBKDF2 in the teaching lab'], ['RFC 6238 · W3C WebAuthn', 'مختبرا TOTP ومفاتيح المرور', 'TOTP and passkey labs'], ['WCAG 2.2', 'تنقل بلوحة المفاتيح، تباين، تسميات', 'Keyboard use, contrast, labels'], ['مصر: قانون 151 لسنة 2020', 'تقليل البيانات والمعالجة المحلية والموافقة', 'Egypt PDPL: minimisation, local processing, consent']];

  S.view('about', {
    title: ['عن المشروع', 'About'], icon: 'info', group: 'system',
    render(el) {
      const L = S.L;
      S.add(el,
        h('section.hero.about', h('div.hero-text', h('img.logo-lg', { src: 'assets/icon.svg', alt: '', width: 96, height: 96 }), h('h1', L('سِياج · SIYAJ', 'SIYAJ · سِياج')), h('p', L('منصة أمن الهوية الرقمية بسياق عربي: تفحص، وتوعّي، وتساعد على الاستجابة — مع أقل قدر من البيانات.', 'An Arabic-aware digital identity security platform: check, teach and respond, with minimal data.')), h('div.dev', h('small', L('تصميم وتطوير', 'Designed and developed by')), h('b', L('طارق مصطفى', 'Tareiq Moustafa'))), h('p.muted', L(`الإصدار ${S.VERSION} — © 2026`, `Version ${S.VERSION} — © 2026`)))),
        S.ui.card(L('ما الذي يميّزه', 'What sets it apart'), h('ul.tips', h('li', L('محرك قوة يفهم الفرانكو وتبديل لوحة المفاتيح والأرقام المصرية.', 'A strength engine that knows Arabizi, keyboard-layout swaps and Egyptian number shapes.')), h('li', L('خريطة نطاق الانفجار: ماذا يسقط لو سقط حساب واحد.', 'A blast-radius map: what falls if one account falls.')), h('li', L('خصوصية يمكن التحقق منها: سجل اتصالات وسياسة أمان محتوى صارمة.', 'Verifiable privacy: a request log and a strict CSP.')), h('li', L('من الفحص إلى الاستجابة: دليل طوارئ عملي بأرقام محلية.', 'From checking to responding: a practical local emergency guide.')))),
        S.ui.card(L('المعايير المسترشد بها', 'Standards followed'), h('table', h('tbody', STANDARDS.map((r) => h('tr', h('th', { dir: 'auto' }, r[0]), h('td', L(r[1], r[2])))))), h('p.muted.small', L('استرشاد وليس اعتماداً: لم يخضع المشروع لتدقيق أو شهادة من جهة خارجية.', 'Alignment, not certification: no external audit has been performed.'))),
        S.ui.card(L('حدود صريحة', 'Honest limits'), h('ul.tips', h('li', L('الدرجات تقديرية، وقوائم الكلمات محدودة.', 'Scores are estimates; word lists are limited.')), h('li', L('عدم ظهور تسريب لا يثبت السلامة.', 'No breach found does not prove safety.')), h('li', L('كاشف الاحتيال قواعد إرشادية قد يخطئ.', 'The scam detector is heuristic and can be wrong.')), h('li', L('لا يغني عن خبير أمني عند وقوع حادثة كبيرة.', 'Not a substitute for an expert in a serious incident.')))));
    }
  });
})(window.S);
