/* SIYAJ — incident response guide */
(function (S) {
  'use strict';
  const { h } = S;
  const state = { current: null };

  // Each scenario: now = first minutes, then = recovery, never = common mistakes.
  const SCENARIOS = [
    { id: 'email', ar: 'بريدي الإلكتروني اختُرق', en: 'My email was hacked', level: 'critical',
      now: [['من جهاز موثوق، استخدم صفحة استعادة الحساب الرسمية لمزوّد البريد.', 'From a trusted device, use your provider’s official recovery page.'], ['غيّر كلمة المرور إلى عبارة مرور جديدة لم تستخدمها من قبل.', 'Set a brand-new passphrase you have never used.'], ['سجّل الخروج من كل الأجهزة والجلسات.', 'Sign out of all devices and sessions.'], ['فعّل التحقق بخطوتين بتطبيق مصادقة أو مفتاح مرور.', 'Turn on two-step verification with an app or passkey.']],
      then: [['راجع قواعد إعادة التوجيه والفلاتر — المهاجم يتركها ليقرأ رسائلك لاحقاً.', 'Check forwarding rules and filters — attackers leave them to keep reading.'], ['راجع رقم الاستعادة وبريد الاستعادة والتطبيقات المرتبطة.', 'Check recovery phone, recovery email and connected apps.'], ['غيّر كلمات مرور الحسابات المسجلة بهذا البريد، بدءاً بالبنك.', 'Change passwords of accounts registered with it, starting with banking.'], ['نبّه جهات اتصالك ألا يثقوا بطلبات أموال أو روابط وصلتهم.', 'Warn your contacts not to trust money requests or links.']],
      never: [['لا تدفع لمن يعرض «استرجاع» الحساب.', 'Do not pay anyone offering to “recover” the account.']],
      links: [['Google', 'https://accounts.google.com/signin/recovery'], ['Microsoft', 'https://account.live.com/acsr'], ['Yahoo', 'https://login.yahoo.com/forgot']] },
    { id: 'social', ar: 'حساب فيسبوك أو إنستغرام مسروق', en: 'Social account taken over', level: 'high',
      now: [['افتح صفحة «الحساب المخترق» الرسمية فقط.', 'Use only the official “hacked account” page.'], ['ابحث في بريدك عن رسالة تغيير البريد أو الرقم — فيها غالباً رابط للتراجع.', 'Look for the “your email changed” message — it usually has an undo link.'], ['أمّن بريدك المرتبط أولاً.', 'Secure the linked mailbox first.']],
      then: [['احذف الجلسات والتطبيقات غير المعروفة.', 'Remove unknown sessions and apps.'], ['راجع الإعلانات ووسائل الدفع المرتبطة وأبلغ البنك عن أي خصم.', 'Check ads and payment methods; report charges to your bank.'], ['أعلم أصدقاءك من رقم أو حساب آخر.', 'Tell friends from another account or number.']],
      never: [['لا ترسل هويتك لصفحات «دعم» تراسلك على واتساب.', 'Never send ID to “support” accounts messaging you.']],
      links: [['Facebook', 'https://www.facebook.com/hacked'], ['Instagram', 'https://www.instagram.com/hacked/']] },
    { id: 'whatsapp', ar: 'واتساب اتسرق', en: 'WhatsApp stolen', level: 'high',
      now: [['أعد تسجيل رقمك في واتساب على هاتفك — الرمز الذي يصلك يطرد المهاجم.', 'Re-register your number on your phone — the SMS code removes the intruder.'], ['إن طُلب رمز التحقق بخطوتين ولا تعرفه، استخدم خيار إعادة التعيين وانتظر المهلة.', 'If a two-step PIN you do not know is requested, use reset and wait out the period.'], ['أبلغ أهلك وأصدقاءك فوراً ألا يحوّلوا أي مال.', 'Tell family and friends at once to send no money.']],
      then: [['فعّل «التحقق بخطوتين» وأضف بريداً للاستعادة.', 'Enable two-step verification with a recovery email.'], ['راجع «الأجهزة المرتبطة» وافصل ما لا تعرفه.', 'Review “Linked devices” and remove unknown ones.']],
      never: [['لا تشارك رمز الستة أرقام مع أي أحد، حتى لو ادّعى أنه من واتساب أو صديقك.', 'Never share the 6-digit code, even with “WhatsApp” or a “friend”.']], links: [] },
    { id: 'bank', ar: 'بطاقة أو محفظة: خصم لا أعرفه', en: 'Unknown card or wallet charge', level: 'critical',
      now: [['اتصل بالبنك أو الشركة على الرقم المطبوع على البطاقة أو داخل التطبيق الرسمي، وأوقف البطاقة.', 'Call the number on your card or in the official app and block it.'], ['اطلب رقم بلاغ واعترض على العملية كتابةً.', 'Get a case number and dispute the charge in writing.'], ['غيّر الرقم السري وكلمة مرور التطبيق.', 'Change the PIN and app password.']],
      then: [['احتفظ برسائل الخصم ولقطات الشاشة.', 'Keep the alerts and screenshots.'], ['قدّم بلاغاً لمكافحة جرائم الإنترنت.', 'File a cybercrime report.']],
      never: [['لا تعطِ رمز OTP لمن يتصل مدّعياً أنه من البنك.', 'Never give an OTP to a caller claiming to be your bank.']], links: [] },
    { id: 'blackmail', ar: 'ابتزاز أو تهديد بنشر صور', en: 'Blackmail or threats', level: 'critical',
      now: [['لا تدفع. الدفع يطيل الابتزاز غالباً.', 'Do not pay. Paying usually prolongs it.'], ['وثّق كل شيء: لقطات شاشة تظهر الحساب والتاريخ والرابط، دون حذف المحادثة.', 'Capture everything: account, dates and links. Do not delete the chat.'], ['أبلغ الخط الساخن 108 أو أقرب قسم مباحث الإنترنت.', 'Call 108 or visit the cybercrime police.'], ['أخبر شخصاً تثق به — لست وحدك ولست المذنب.', 'Tell someone you trust — you are not alone and not to blame.']],
      then: [['أبلغ المنصة عن الحساب المبتز.', 'Report the account to the platform.'], ['اقفل خصوصية حساباتك وقوائم أصدقائك.', 'Lock down your profiles and friend lists.'], ['إن كان الضحية طفلاً: خط نجدة الطفل 16000.', 'If a child is involved: child helpline 16000.']],
      never: [['لا ترسل أي صور أو أموال إضافية.', 'Send no more images or money.']], links: [['StopNCII', 'https://stopncii.org'], ['Take It Down', 'https://takeitdown.ncmec.org']] },
    { id: 'sim', ar: 'الشبكة اختفت فجأة من خطي', en: 'My line suddenly lost service', level: 'critical',
      now: [['اتصل بشركة المحمول من خط آخر واسأل: هل استُخرجت شريحة بديلة؟ أوقفها.', 'Call your operator from another line: was a replacement SIM issued? Block it.'], ['اتصل بالبنك وأوقف رسائل التحويل والمحافظ.', 'Ask your bank to freeze transfers and wallets.'], ['غيّر كلمة مرور البريد من اتصال Wi-Fi موثوق.', 'Change your email password over trusted Wi-Fi.']],
      then: [['اشكُ للجهاز القومي لتنظيم الاتصالات على 155 إن لم تُحل.', 'Escalate to the telecom regulator on 155.'], ['انقل التحقق بخطوتين من الرسائل إلى تطبيق مصادقة.', 'Move two-step verification from SMS to an authenticator app.']],
      never: [['لا تنتظر «حتى تعود الشبكة».', 'Do not wait for the signal to come back.']], links: [] },
    { id: 'phone', ar: 'هاتفي ضاع أو سُرق', en: 'Phone lost or stolen', level: 'high',
      now: [['من جهاز آخر: حدّد الموقع واقفل الهاتف عن بُعد.', 'From another device, locate and remotely lock it.'], ['أوقف الشريحة عند شركة المحمول.', 'Block the SIM with your operator.'], ['أخرج الهاتف من جلسات البريد والبنوك والتطبيقات.', 'Remove the phone from mail, bank and app sessions.']],
      then: [['حرّر محضراً بالرقم التسلسلي IMEI.', 'File a police report with the IMEI.'], ['امسح الجهاز عن بُعد إن تعذّر استرجاعه.', 'Erase it remotely if it cannot be recovered.']],
      never: [['لا تذهب لمواجهة السارق بنفسك.', 'Do not confront a thief yourself.']], links: [['Google Find', 'https://www.google.com/android/find'], ['Apple Find', 'https://www.icloud.com/find']] },
    { id: 'link', ar: 'ضغطت رابطاً مشبوهاً أو ثبّتّ تطبيقاً', en: 'I clicked a bad link or installed an app', level: 'high',
      now: [['افصل الإنترنت عن الجهاز.', 'Disconnect the device from the internet.'], ['احذف التطبيق، وراجع صلاحيات «إمكانية الوصول» و«مسؤول الجهاز».', 'Delete the app; check Accessibility and Device Admin permissions.'], ['إن أدخلت كلمة مرور، غيّرها من جهاز آخر.', 'If you typed a password, change it from another device.']],
      then: [['افحص الجهاز بأداة حماية موثوقة وحدّث النظام.', 'Scan with a trusted tool and update the system.'], ['إن ظهرت سلوكيات غريبة، أعد ضبط المصنع بعد نسخ صورك.', 'If behaviour stays odd, factory-reset after saving photos.']],
      never: [['لا تثبّت «منظفات» من نوافذ منبثقة.', 'Do not install “cleaners” from pop-ups.']], links: [] }
  ];

  const CONTACTS = [
    ['108', 'الخط الساخن لمباحث الإنترنت (مصر)', 'Cybercrime hotline (Egypt)'],
    ['122', 'شرطة النجدة', 'Police emergency'],
    ['155', 'الجهاز القومي لتنظيم الاتصالات', 'Telecom regulator'],
    ['16000', 'خط نجدة الطفل', 'Child helpline']
  ];
  S.emergencyData = { SCENARIOS, CONTACTS };

  S.view('emergency', {
    title: ['دليل الطوارئ', 'Emergency guide'], icon: 'siren', group: 'protect',
    render(el) {
      const L = S.L;
      if (S.params && S.params.scenario) state.current = S.params.scenario;
      const sc = SCENARIOS.find((x) => x.id === state.current);
      S.add(el, S.ui.head(L('دليل الطوارئ', 'Emergency guide'), L('اهدأ. اختر ما حدث واتبع الخطوات بالترتيب.', 'Stay calm. Pick what happened and follow the steps in order.')));
      S.add(el, h('div.contacts', CONTACTS.map(([n, ar, en]) => h('a.contact', { href: 'tel:' + n }, h('b', { dir: 'ltr' }, n), h('span', L(ar, en))))));

      if (!sc) {
        S.add(el, h('div.grid.g2', SCENARIOS.map((x) => h('button.tile.row-tile', { type: 'button', 'data-scenario': x.id, onclick: () => { state.current = x.id; S.renderRoute(); } }, S.ui.badge(x.level === 'critical' ? L('عاجل', 'Urgent') : L('مهم', 'Important'), x.level), h('b', L(x.ar, x.en))))));
        return;
      }

      const done = S.store.get('incident.' + sc.id, {});
      let total = 0, ticked = 0;
      const steps = (key, list) => h('ul.steps', list.map((t, i) => {
        const id = key + i; total++; if (done[id]) ticked++;
        return h('li', S.ui.check(L(t[0], t[1]), !!done[id], (v) => { done[id] = v; S.store.set('incident.' + sc.id, done); S.renderRoute(); }));
      }));
      const now = steps('n', sc.now), then = steps('t', sc.then);

      S.add(el,
        h('div.row', S.ui.btn(L('← كل الحالات', '← All cases'), () => { state.current = null; S.renderRoute(); }), S.ui.btn(L('اطبع الخطوات', 'Print steps'), () => S.print(h('div', h('h1', L(sc.ar, sc.en)), h('h2', L('الآن', 'Now')), h('ol', sc.now.map((t) => h('li', L(t[0], t[1])))), h('h2', L('بعد ذلك', 'Then')), h('ol', sc.then.map((t) => h('li', L(t[0], t[1])))), h('h2', L('أرقام', 'Contacts')), h('ul', CONTACTS.map(([n, ar, en]) => h('li', n + ' — ' + L(ar, en))))))), S.ui.btn(L('ابدأ من جديد', 'Reset ticks'), () => { S.store.remove('incident.' + sc.id); S.renderRoute(); })),
        S.ui.card(L(sc.ar, sc.en), S.ui.meter(total ? (ticked / total) * 100 : 0, 'good', L('التقدم', 'Progress')), h('h3', L('الآن — في الدقائق الأولى', 'Right now')), now, h('h3', L('بعد ذلك', 'Then')), then),
        S.ui.card(L('لا تفعل', 'Do not'), h('ul.tips', sc.never.map((t) => h('li', L(t[0], t[1]))))),
        sc.links.length ? S.ui.card(L('الروابط الرسمية', 'Official links'), h('div.row', sc.links.map(([n, u]) => S.ui.link(u, n)))) : null);
    }
  });
})(window.S);
