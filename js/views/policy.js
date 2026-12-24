/* SIYAJ — password policy auditor and document generator (NIST SP 800-63B-4 defaults) */
(function (S) {
  'use strict';
  const { h } = S;
  const DEFAULT = { name: '', minLength: 15, maxLength: 64, mfa: false, common: true, patterns: true, personal: true, composition: false, rotation: 0, denylist: '' };
  const state = { test: '' };
  const load = () => Object.assign({}, DEFAULT, S.store.get('policy', {}));

  function findingsFor(p) {
    const L = S.L, issues = [];
    const floor = p.mfa ? 8 : 15;
    const rule = (ok, level, ar, en) => issues.push({ ok, level, text: L(ar, en) });
    rule(p.minLength >= floor, 'bad', `الحد الأدنى ${p.mfa ? '8 مع تعدد العوامل' : '15 لعامل واحد'} على الأقل`, `Minimum of at least ${floor} characters (${p.mfa ? 'with MFA' : 'single factor'})`);
    rule(p.maxLength >= 64, 'bad', 'السماح بطول 64 على الأقل', 'Allow at least 64 characters');
    rule(p.common, 'bad', 'حظر كلمات المرور الشائعة والمسرّبة', 'Block common and breached passwords');
    rule(!p.composition, 'bad', 'عدم فرض قواعد تركيب (أحرف كبيرة ورموز…)', 'No composition rules');
    rule(!p.rotation, 'bad', 'عدم فرض تغيير دوري بلا سبب', 'No periodic change without cause');
    rule(p.patterns, 'warn', 'رفض أنماط لوحة المفاتيح والتكرار (موصى به)', 'Reject keyboard walks and repeats (recommended)');
    rule(p.personal, 'warn', 'رفض الأسماء المرتبطة بالخدمة أو المستخدم', 'Reject context words (service, username)');
    return issues;
  }

  function testPassword(p, value) {
    const L = S.L, a = S.engine.analyze(value), length = Array.from(value).length, out = [];
    const deny = p.denylist.split(/[\n,]+/).map((x) => x.trim().toLowerCase()).filter(Boolean);
    const add = (ok, ar, en) => out.push({ ok, text: L(ar, en) });
    add(length >= p.minLength, 'الطول الأدنى', 'Minimum length');
    add(length <= p.maxLength, 'الطول الأقصى', 'Maximum length');
    if (p.common) add(!a.isCommon, 'ليست شائعة', 'Not common');
    if (p.patterns) add(!a.findings.some((f) => ['keyboard', 'sequence', 'repeat'].includes(f.type)), 'بلا أنماط', 'No patterns');
    if (p.composition) add(a.classic.upper && a.classic.lower && a.classic.number && a.classic.symbol, 'قواعد التركيب', 'Composition rules');
    if (deny.length) add(!deny.some((d) => value.toLowerCase().includes(d)), 'لا تحتوي كلمة محظورة', 'No denied word');
    return out;
  }

  function documentNode(p) {
    const L = S.L, li = (ar, en) => h('li', L(ar, en));
    return h('article', h('h1', L('سياسة كلمات المرور', 'Password policy') + (p.name ? ' — ' + p.name : '')), h('p', new Date().toLocaleDateString(S.locale())),
      h('h2', L('1. النطاق', '1. Scope')), h('p', L('تسري على جميع الحسابات والمستخدمين.', 'Applies to all accounts and users.')),
      h('h2', L('2. المتطلبات', '2. Requirements')), h('ul', li(`الحد الأدنى ${p.minLength} حرفاً، والأقصى ${p.maxLength} أو أكثر.`, `Minimum ${p.minLength} characters; maximum ${p.maxLength} or more.`), p.common ? li('تُفحص كل كلمة جديدة مقابل قوائم المسرّبة والشائعة.', 'New passwords are screened against breached and common lists.') : null, li('تُقبل جميع المحارف بما فيها المسافة والعربية.', 'All characters, including spaces and Arabic, are accepted.'), li('يُسمح باللصق ومديري كلمات المرور.', 'Pasting and password managers are allowed.'), p.composition ? li('يُشترط تنوع المحارف.', 'Character variety is required.') : li('لا تُفرض قواعد تركيب.', 'No composition rules are imposed.'), p.rotation ? li(`تغيير كل ${p.rotation} يوماً.`, `Change every ${p.rotation} days.`) : li('لا تغيير دوري؛ يُفرض التغيير عند دليل اختراق.', 'No periodic change; change on evidence of compromise.')),
      h('h2', L('3. التحقق', '3. Authentication')), h('ul', p.mfa ? li('التحقق متعدد العوامل إلزامي، ويُفضّل المقاوم للتصيّد.', 'MFA is mandatory, preferably phishing-resistant.') : li('يُوصى بالتحقق متعدد العوامل.', 'MFA is recommended.'), li('تقييد عدد محاولات الدخول الفاشلة.', 'Failed attempts are rate limited.'), li('تُخزَّن بـ Argon2id أو ما يماثله مع ملح فريد.', 'Stored with Argon2id or similar and a unique salt.')),
      h('p', L('المرجع: NIST SP 800-63B-4 وOWASP ASVS. وثيقة إرشادية وليست شهادة امتثال.', 'Reference: NIST SP 800-63B-4 and OWASP ASVS. Guidance, not a compliance certificate.')));
  }

  S.view('policy', {
    title: ['سياسات المنشآت', 'Policy'], icon: 'doc', group: 'org',
    render(el) {
      const L = S.L, p = load();
      const audit = h('div'), trial = h('ul.rules');
      const save = () => { S.store.set('policy', p); draw(); };
      function draw() {
        const issues = findingsFor(p);
        const score = Math.round((issues.filter((i) => i.ok).length / issues.length) * 100);
        S.fill(audit, h('div.result-head', S.ui.ring(score, L('المحاذاة', 'Alignment'), S.toneFor(score)), h('ul.rules', issues.map((i) => h('li' + (i.ok ? '.yes' : i.level === 'warn' ? '.maybe' : '.no'), i.text)))));
        S.fill(trial, state.test ? testPassword(p, state.test).map((i) => h('li' + (i.ok ? '.yes' : '.no'), i.text)) : null);
      }
      const number = (key, label) => S.ui.field(label, h('input', { type: 'number', min: 0, max: 1000, value: p[key], 'data-key': key, oninput: (e) => { p[key] = Math.max(0, Number(e.target.value) || 0); save(); } }));
      const flag = (key, label) => S.ui.check(label, p[key], (v) => { p[key] = v; save(); }, { 'data-key': key });
      S.add(el,
        S.ui.head(L('مدقق سياسة كلمات المرور', 'Password policy auditor'), L('اضبط سياسة منشأتك وقارنها بإرشادات NIST SP 800-63B-4.', 'Set your policy and compare it with NIST SP 800-63B-4.')),
        S.ui.card(L('السياسة', 'Policy'),
          S.ui.field(L('اسم المنشأة (يظهر في الوثيقة)', 'Organisation (shown in document)'), h('input', { type: 'text', value: p.name, oninput: (e) => { p.name = e.target.value; save(); } })),
          h('div.grid.g3', number('minLength', L('الحد الأدنى', 'Minimum length')), number('maxLength', L('الحد الأقصى', 'Maximum length')), number('rotation', L('تغيير دوري (يوم، 0 = لا)', 'Rotation days (0 = none)'))),
          h('div.grid.g2', flag('mfa', L('التحقق متعدد العوامل إلزامي', 'MFA is mandatory')), flag('common', L('حظر الشائعة والمسرّبة', 'Block common and breached')), flag('patterns', L('رفض الأنماط', 'Reject patterns')), flag('personal', L('رفض كلمات السياق', 'Reject context words')), flag('composition', L('فرض قواعد التركيب', 'Require composition'))),
          S.ui.field(L('كلمات محظورة (مفصولة بفاصلة)', 'Denied words (comma separated)'), h('textarea', { rows: 2, oninput: (e) => { p.denylist = e.target.value; save(); } }, p.denylist))),
        S.ui.card(L('نتيجة المحاذاة', 'Alignment result'), audit),
        S.ui.card(L('جرّب كلمة مقابل السياسة', 'Try a password against it'), h('input', { type: 'password', autocomplete: 'off', value: state.test, 'aria-label': L('كلمة للتجربة', 'Password to try'), oninput: (e) => { state.test = e.target.value; draw(); } }), trial),
        h('div.row', S.ui.btn(L('اطبع وثيقة السياسة', 'Print policy document'), () => S.print(documentNode(p)), 'primary'), S.ui.btn(L('تصدير JSON', 'Export JSON'), () => S.download('siyaj-policy.json', JSON.stringify(p, null, 2))), S.ui.btn(L('القيم الافتراضية', 'Defaults'), () => { S.store.remove('policy'); S.renderRoute(); })));
      draw();
    }
  });
})(window.S);
