/* SIYAJ — dashboard */
(function (S) {
  'use strict';
  const { h } = S;

  S.posture = function () {
    const parts = [];
    const vault = S.session.vault;
    if (vault) parts.push({ id: 'vault', ar: 'صحة الخزنة', en: 'Vault health', score: S.vaultcore.health(vault.result), weight: 40 });
    const harden = S.store.get('hardenScore', null);
    if (harden !== null) parts.push({ id: 'harden', ar: 'تحصين حساباتك', en: 'Hardening', score: harden, weight: 40 });
    if (S.session.analysis && S.session.password) parts.push({ id: 'check', ar: 'آخر كلمة مفحوصة', en: 'Last checked password', score: S.session.analysis.score, weight: 20 });
    const total = parts.reduce((s, p) => s + p.weight, 0);
    return { parts, score: total ? Math.round(parts.reduce((s, p) => s + p.score * p.weight, 0) / total) : null };
  };

  S.view('home', {
    title: ['الرئيسية', 'Overview'], icon: 'home', group: 'main',
    render(el) {
      const L = S.L, posture = S.posture();
      const tile = (id, icon, title, text) => h('button.tile', { type: 'button', onclick: () => S.go(id) }, S.icon(icon), h('b', title), h('span', text));
      S.add(el,
        h('section.hero',
          h('div.hero-text',
            h('span.eyebrow', L('منصة أمن الهوية الرقمية', 'Digital identity security platform')),
            h('h1', L('سِياج يحمي ما بداخله', 'SIYAJ guards what is inside')),
            h('p', L('افحص كلمات مرورك وحساباتك، اعرف ما الذي تسرّب، وتعلّم كيف تتصرف — والتحليل كله على جهازك.', 'Check your passwords and accounts, see what leaked and learn what to do — analysis stays on your device.')),
            h('div.row',
              S.ui.btn(L('ابدأ بفحص كلمة مرور', 'Check a password'), () => S.go('check'), 'primary.lg'),
              S.ui.btn(L('عرض تقديمي سريع', 'Guided demo'), () => S.demo.start(), 'lg'))),
          h('div.hero-ring', S.ui.ring(posture.score, L('مؤشر الأمان', 'Security index'), S.toneFor(posture.score)),
            posture.parts.length
              ? h('ul.mini', posture.parts.map((p) => h('li', h('span', L(p.ar, p.en)), h('b', S.num(p.score)))))
              : h('p.muted.center', L('يظهر المؤشر بعد أول فحص أو بعد قائمة التحصين.', 'Appears after your first check or the hardening list.')))),
        h('div.grid.g3',
          tile('vault', 'vault', L('فاحص الخزنة', 'Vault audit'), L('افحص كل كلمات مرورك دفعة واحدة وارسم خريطة الخطر.', 'Audit every saved password and map the risk.')),
          tile('email', 'mail', L('هل تسرّب بريدك؟', 'Was your email leaked?'), L('فحص حقيقي في قواعد التسريبات المعروفة.', 'A real lookup in known breach data.')),
          tile('emergency', 'siren', L('حسابي اتسرق!', 'I was hacked!'), L('خطوات فورية حسب نوع المشكلة وأرقام الإبلاغ.', 'Immediate steps and who to call.')),
          tile('scam', 'radar', L('كاشف الاحتيال', 'Scam detector'), L('الصق رسالة أو رابطاً قبل أن تضغط عليه.', 'Paste a message or link before you tap it.')),
          tile('harden', 'shield', L('حصّن حساباتك', 'Harden accounts'), L('قائمة مخصّصة لك: طالب، موظف، أسرة، منشأة.', 'A checklist for students, staff, families, firms.')),
          tile('labs', 'flask', L('مختبرات التشفير', 'Crypto labs'), L('TOTP ومفاتيح المرور والتجزئة — تجارب حقيقية.', 'TOTP, passkeys and hashing — real experiments.'))),
        h('div.strip',
          h('div', h('b', L('لا حسابات ولا تتبّع', 'No accounts, no tracking')), h('span', L('لا توجد إعلانات أو تحليلات.', 'No ads or analytics.'))),
          h('div', h('b', S.net.isLocked() ? L('وضع العزل مفعّل', 'Isolation on') : L('الاتصال مسموح', 'Connections allowed')), h('span', L('كل طلب خارجي يظهر في سجل الخصوصية.', 'Every outside request is listed under Privacy.'))),
          h('div', h('b', L('يعمل دون إنترنت', 'Works offline')), h('span', L('الفحص المحلي والتعليم متاحان دائماً.', 'Local checks and lessons always work.')))));
    }
  });
})(window.S);
