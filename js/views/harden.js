/* SIYAJ — personalised hardening checklist */
(function (S) {
  'use strict';
  const { h } = S;

  const PROFILES = { personal: ['فرد', 'Individual'], student: ['طالب', 'Student'], employee: ['موظف', 'Employee'], family: ['أسرة', 'Family'], business: ['منشأة صغيرة', 'Small business'] };
  // [id, weight, profiles ('*' = all), ar, en, ar how, en how]
  const ITEMS = [
    ['mfa-mail', 14, '*', 'التحقق بخطوتين على البريد', 'Two-step verification on email', 'إعدادات الأمان في حساب بريدك.', 'Your mail account’s security settings.'],
    ['unique', 14, '*', 'كلمة مختلفة لكل حساب مهم', 'A unique password for each key account', 'ابدأ بالبريد ثم البنك ثم التواصل.', 'Start with mail, bank, then social.'],
    ['manager', 10, '*', 'أستخدم مدير كلمات مرور', 'I use a password manager', 'المدمج في هاتفك بداية جيدة.', 'The one built into your phone is a good start.'],
    ['passkey', 8, '*', 'فعّلت مفتاح مرور حيث يتوفر', 'Passkeys enabled where offered', 'ابحث عن Passkeys في إعدادات الأمان.', 'Look for Passkeys in security settings.'],
    ['app-mfa', 8, '*', 'تطبيق مصادقة بدل رسائل SMS', 'Authenticator app instead of SMS', 'انقل الحسابات الأهم أولاً.', 'Move the most important accounts first.'],
    ['codes', 6, '*', 'رموز الاستعادة محفوظة في مكان آمن', 'Recovery codes stored safely', 'مطبوعة أو في المدير، لا في المعرض.', 'Printed or in the manager, not in photos.'],
    ['updates', 10, '*', 'التحديثات التلقائية مفعّلة', 'Automatic updates on', 'للنظام والمتصفح والتطبيقات.', 'System, browser and apps.'],
    ['lock', 8, '*', 'قفل شاشة قوي للهاتف (6 أرقام فأكثر)', 'Strong screen lock (6+ digits)', 'مع البصمة.', 'With biometrics.'],
    ['backup', 8, '*', 'نسخة احتياطية مجرّبة', 'A tested backup', 'جرّب استرجاع ملف واحد.', 'Try restoring one file.'],
    ['recovery', 5, '*', 'رقم وبريد الاستعادة محدّثان', 'Recovery phone and email current', 'راجعهما مرة كل 6 أشهر.', 'Review twice a year.'],
    ['sessions', 5, '*', 'راجعت الأجهزة والتطبيقات المرتبطة', 'Reviewed devices and connected apps', 'احذف ما لا تعرفه.', 'Remove what you do not know.'],
    ['sim', 4, '*', 'رمز PIN على شريحة الهاتف', 'SIM PIN enabled', 'من إعدادات الهاتف — احفظ رمز PUK.', 'Phone settings — keep the PUK.'],
    ['shared', 7, 'student employee', 'لا أحفظ كلماتي على أجهزة المعمل أو العمل المشتركة', 'No saved logins on shared lab or work machines', 'استخدم نافذة خاصة وسجّل الخروج.', 'Use a private window and sign out.'],
    ['work-split', 7, 'employee business', 'حسابات العمل منفصلة عن الشخصية', 'Work and personal accounts separated', 'بريد وكلمات مرور مختلفة.', 'Different mail and passwords.'],
    ['verify-pay', 9, 'employee business', 'أي تغيير في بيانات الدفع يُؤكَّد بمكالمة', 'Payment changes confirmed by phone', 'على رقم معروف مسبقاً.', 'On a previously known number.'],
    ['offboard', 8, 'business', 'إلغاء وصول من يترك العمل في يومه', 'Leavers lose access the same day', 'قائمة بكل حساب وصلاحية.', 'Keep a list of accounts and rights.'],
    ['roles', 8, 'business', 'لا حساب مشترك بصلاحية المدير', 'No shared administrator account', 'حساب لكل شخص بأقل صلاحية.', 'One account per person, least privilege.'],
    ['kids', 8, 'family', 'رقابة أبوية وحوار مع الأبناء', 'Parental controls and open conversation', 'ليعرفوا أنهم يستطيعون إخبارك بلا عقاب.', 'So they can tell you without fear.'],
    ['safeword', 8, 'family', 'كلمة سر عائلية لطلبات المال العاجلة', 'A family safe word for urgent money requests', 'تحميكم من انتحال الصوت والأرقام.', 'Guards against voice and number impersonation.'],
    ['privacy', 4, '*', 'خصوصية حسابات التواصل مراجعة', 'Social privacy reviewed', 'أخفِ الرقم وتاريخ الميلاد.', 'Hide phone and birthday.']
  ];

  S.view('harden', {
    title: ['تحصين الحسابات', 'Hardening'], icon: 'shield', group: 'protect',
    render(el) {
      const L = S.L;
      const profile = S.store.get('profile', 'personal');
      const done = S.store.get('harden', {});
      const items = ITEMS.filter((i) => i[2] === '*' || i[2].split(' ').includes(profile));
      const total = items.reduce((s, i) => s + i[1], 0);
      const got = items.reduce((s, i) => s + (done[i[0]] ? i[1] : 0), 0);
      const score = Math.round((got / total) * 100);
      if (Object.values(done).some(Boolean)) S.store.set('hardenScore', score); else S.store.remove('hardenScore');
      const next = items.filter((i) => !done[i[0]]).sort((a, b) => b[1] - a[1]).slice(0, 3);

      S.add(el,
        S.ui.head(L('حصّن حساباتك', 'Harden your accounts'), L('قائمة حسب دورك، مرتبة بالأثر. تقييم ذاتي لا يقرأ حساباتك.', 'By role, weighted by impact. A self-assessment; it reads none of your accounts.')),
        S.ui.card(null,
          S.ui.field(L('أنا', 'I am'), h('select', { id: 'profile', onchange: (e) => { S.store.set('profile', e.target.value); S.renderRoute(); } }, Object.entries(PROFILES).map(([v, t]) => h('option', { value: v, selected: v === profile }, L(...t))))),
          h('div.result-head', S.ui.ring(score, L('التحصين', 'Hardened'), S.toneFor(score)),
            h('div', h('h3', next.length ? L('أهم ثلاث خطوات الآن', 'Your next three steps') : L('أحسنت — القائمة كاملة', 'Well done — all complete')), h('ol.tips', next.map((i) => h('li', L(i[3], i[4]))))))),
        S.ui.card(L('القائمة', 'Checklist'), h('ul.steps', items.slice().sort((a, b) => b[1] - a[1]).map((i) => h('li',
          S.ui.check(L(i[3], i[4]), !!done[i[0]], (v) => { done[i[0]] = v; S.store.set('harden', done); S.renderRoute(); }, { 'data-item': i[0] }),
          h('small', L(i[5], i[6])))))));
    }
  });
})(window.S);
