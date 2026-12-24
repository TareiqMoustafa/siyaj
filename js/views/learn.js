/* SIYAJ — security academy: phishing trainer, quiz, articles, glossary */
(function (S) {
  'use strict';
  const { h } = S;
  const state = { tab: 'phish', i: 0, score: 0, picked: null, order: null, q: '' };

  // Synthetic messages from fictional organisations. [ar text, en text, is phishing, ar why, en why]
  const PHISH = [
    ['بنك النخلة: تم إيقاف حسابك. ادخل خلال ساعة: http://palmbank.verify-now.example/login', 'Palm Bank: your account is suspended. Log in within an hour: http://palmbank.verify-now.example/login', true, 'استعجال وتهديد ورابط على نطاق غير نطاق البنك.', 'Urgency, threat and a domain that is not the bank’s.'],
    ['كود التحقق الخاص بك 482913. لا تشاركه مع أي شخص. إن لم تطلبه فتجاهل الرسالة.', 'Your code is 482913. Share it with no one. Ignore this if you did not request it.', false, 'رسالة رمز عادية: لا تطلب منك شيئاً. الخطر فيمن يطلب منك الكود بعدها.', 'A normal code message: it asks nothing. Danger is whoever asks you for it next.'],
    ['أنا ماما، ده رقمي الجديد. محتاجة 2000 جنيه ضروري دلوقتي على المحفظة.', 'It’s mum, new number. I urgently need money to this wallet.', true, 'انتحال قريب مع رقم جديد واستعجال مالي. اتصل بالرقم القديم.', 'Impersonation, new number, urgent money. Call the old number.'],
    ['متجر السحاب: طلبك رقم 5521 خرج للتوصيل اليوم. تتبّعه من داخل التطبيق.', 'Cloud Shop: order 5521 is out for delivery. Track it inside the app.', false, 'لا رابط ولا طلب بيانات، ويوجهك للتطبيق الرسمي.', 'No link, no data request; points you to the app.'],
    ['حولتلك 500 بالغلط على فودافون كاش، رجّعهم على الرقم ده لو سمحت. ربنا يكرمك.', 'I sent you money by mistake, please send it back to this number.', true, 'تحقّق من رصيدك في التطبيق؛ رسائل الإيداع تُزوَّر. الرد يكون عبر خدمة العملاء.', 'Deposit messages are forged. Check your balance and go through support.'],
    ['قسم الدعم: لحماية حسابك أرسل لنا كلمة المرور الحالية لنتأكد من هويتك.', 'Support: to protect your account, send us your current password.', true, 'لا توجد جهة شرعية تطلب كلمة مرورك.', 'No legitimate body asks for your password.'],
    ['تم تسجيل دخول جديد لحسابك. إن لم تكن أنت، افتح إعدادات الأمان من التطبيق.', 'New sign-in to your account. If this wasn’t you, open security settings in the app.', false, 'تنبيه سليم الصياغة: لا رابط، ويطلب المراجعة من التطبيق.', 'A well-formed alert: no link, review in the app.'],
    ['وظيفة من البيت: 800 جنيه يومياً! رسوم التسجيل 150 جنيه فقط. الأماكن محدودة.', 'Work from home: earn daily! Only a small registration fee. Limited places.', true, 'ربح سهل ورسوم مقدمة وندرة مصطنعة.', 'Easy money, upfront fee, fake scarcity.'],
    ['مكتبة الجامعة: نذكّرك بإرجاع الكتاب قبل الخميس بمقر المكتبة.', 'University library: please return your book at the desk by Thursday.', false, 'لا طلب بيانات ولا روابط ولا ضغط غير معتاد.', 'No data request, link or unusual pressure.'],
    ['مسح كود QR هذا لتجديد اشتراك الواي فاي وإلا سيُقطع الليلة.', 'Scan this QR to renew Wi-Fi or it is cut tonight.', true, 'رمز QR رابط مخفي، ومعه تهديد واستعجال.', 'A QR code is a hidden link, plus a threat.']
  ];

  const QUIZ = [
    ['أيهما أقوى غالباً؟', 'Which is usually stronger?', [['P@ssw0rd1!', 'P@ssw0rd1!'], ['ست كلمات عشوائية', 'Six random words'], ['اسمك وسنة ميلادك', 'Your name and birth year']], 1, 'الطول والعشوائية يغلبان التعقيد الشكلي.', 'Length and randomness beat decorative complexity.'],
    ['ماذا يُرسل في فحص K-Anonymity؟', 'What does a K-Anonymity check send?', [['كلمة المرور', 'The password'], ['البصمة كاملة', 'The full hash'], ['أول 5 خانات من البصمة', 'First 5 hash characters']], 2, 'تعود آلاف اللواحق وتتم المقارنة على جهازك.', 'Many suffixes return and you compare locally.'],
    ['ما رأي NIST SP 800-63B-4 في إلزام الرموز والأرقام؟', 'What does NIST SP 800-63B-4 say about composition rules?', [['إلزامية', 'Required'], ['ممنوع فرضها', 'Must not be imposed'], ['للمدراء فقط', 'Admins only']], 1, 'المطلوب طول كافٍ وحظر الكلمات المسرّبة.', 'Require length and block known-bad values instead.'],
    ['ما «حشو بيانات الاعتماد»؟', 'What is credential stuffing?', [['تجربة بيانات مسرّبة على مواقع أخرى', 'Trying leaked logins on other sites'], ['تشفير الملفات', 'Encrypting files'], ['إغراق الخادم', 'Flooding a server']], 0, 'ولهذا لا تكرر كلمة المرور.', 'This is why you never reuse passwords.'],
    ['لماذا تقاوم مفاتيح المرور التصيّد؟', 'Why do passkeys resist phishing?', [['لأنها طويلة', 'They are long'], ['لأنها مربوطة بنطاق الموقع', 'They are bound to the site’s domain'], ['لأنها تُرسل برسالة', 'They arrive by SMS']], 1, 'الموقع المزيف لا يستطيع طلب مفتاح الموقع الحقيقي.', 'A fake site cannot use the real site’s key.'],
    ['أضعف وسيلة تحقق ثانية هنا؟', 'Weakest second factor here?', [['رسالة SMS', 'SMS'], ['تطبيق مصادقة', 'Authenticator app'], ['مفتاح أمان', 'Security key']], 0, 'الرسائل عرضة لسرقة الشريحة، لكنها أفضل من لا شيء.', 'SMS can be SIM-swapped, but beats nothing.'],
    ['ما فائدة «الملح» عند تخزين كلمات المرور؟', 'What does a salt do?', [['يخفي الموقع', 'Hides the site'], ['يجعل بصمة كل مستخدم مختلفة', 'Makes each user’s hash unique'], ['يسرّع الدخول', 'Speeds up login']], 1, 'فلا تنفع الجداول المحسوبة مسبقاً.', 'So precomputed tables stop working.'],
    ['وصلك رابط من صديق يطلب تسجيل الدخول. ماذا تفعل؟', 'A friend’s link asks you to log in. You…', [['تدخل بسرعة', 'Log in quickly'], ['تتأكد من صديقك بطريقة أخرى', 'Confirm with them another way'], ['ترسله لآخرين', 'Forward it']], 1, 'حسابه قد يكون مسروقاً.', 'Their account may be hijacked.']
  ];

  const ARTICLES = [
    ['الإنتروبيا دون تعقيد', 'Entropy, simply', 'الإنتروبيا تقيس عدد الاحتمالات التي على المهاجم تجربتها. كل بت إضافي يضاعفها. لكنها تصدق فقط على الاختيار العشوائي؛ كلمة يختارها إنسان تُخمَّن أسرع بكثير من حسابها النظري.', 'Entropy counts the possibilities an attacker must try; each bit doubles them. It only holds for random choice — human choices fall far faster than the theory says.'],
    ['كيف تُسرق كلمات المرور فعلاً', 'How passwords are really stolen', 'أغلب السرقات ليست «تخميناً» على شاشة الدخول: تسريب قاعدة موقع ثم كسرها، أو صفحة تصيّد تكتب فيها بيانتك بيدك، أو برنامج خبيث يقرأ المحفوظ في المتصفح، أو إعادة استخدام كلمة تسرّبت من موقع آخر.', 'Mostly not by guessing at a login screen: a site database leaks and is cracked, a phishing page collects what you type, malware reads saved logins, or a reused password from elsewhere is tried.'],
    ['مدير كلمات المرور', 'Password managers', 'يولّد كلمة مختلفة لكل موقع ويملؤها فقط على النطاق الصحيح، فيحميك من إعادة الاستخدام ومن كثير من التصيّد. احمِ المدير نفسه بعبارة مرور طويلة وتحقق ثانٍ.', 'It creates a unique password per site and fills it only on the right domain, covering reuse and much phishing. Protect the manager with a long passphrase and a second factor.'],
    ['مفاتيح المرور', 'Passkeys', 'زوج مفاتيح: الخاص يبقى في جهازك ويُفتح ببصمتك، والعام عند الموقع. لا يوجد سر يمكن تسريبه من الموقع أو خداعك لكتابته.', 'A key pair: the private half stays on your device behind your fingerprint; the site keeps the public half. There is no shared secret to leak or be tricked into typing.'],
    ['الواي فاي العام', 'Public Wi-Fi', 'تأكد من اسم الشبكة، وتجنب العمليات المالية، ولا تقبل تثبيت شهادات أو تطبيقات للدخول. بيانات الهاتف أأمن للعمليات الحساسة.', 'Confirm the network name, avoid money operations and never install certificates or apps to connect. Mobile data is safer for sensitive tasks.'],
    ['النسخ الاحتياطي', 'Backups', 'قاعدة 3-2-1: ثلاث نسخ، على وسيطين مختلفين، إحداها خارج المكان. هي دفاعك الأخير ضد برامج الفدية وضياع الهاتف.', 'The 3-2-1 rule: three copies, two media, one elsewhere. Your last defence against ransomware and a lost phone.'],
    ['خصوصيتك على التواصل', 'Social privacy', 'تاريخ ميلادك واسم مدرستك وحيوانك الأليف مادة تخمين وأسئلة استعادة. قلّل المنشور للعامة وراجع من يرى قائمة أصدقائك.', 'Birthdays, schools and pet names feed guessing and recovery questions. Share less publicly and review who sees your friends.'],
    ['حقك في بياناتك', 'Your data rights', 'في مصر ينظم قانون حماية البيانات الشخصية رقم 151 لسنة 2020 ولائحته التنفيذية (قرار 816 لسنة 2025) جمع بياناتك ومعالجتها، ويمنحك حقوقاً منها العلم والاطلاع والتصحيح والمحو.', 'In Egypt, Personal Data Protection Law 151/2020 and its executive regulations (Decree 816/2025) govern your data and grant rights including access, correction and erasure.']
  ];

  const GLOSSARY = [['MFA', 'تحقق متعدد العوامل: شيء تعرفه وشيء تملكه أو بصمتك.', 'Multi-factor authentication.'], ['Phishing', 'التصيّد: رسالة أو صفحة تنتحل جهة لسرقة بياناتك.', 'Impersonation to steal data.'], ['Smishing', 'تصيّد عبر الرسائل القصيرة.', 'Phishing by SMS.'], ['Vishing', 'تصيّد عبر المكالمات.', 'Phishing by phone call.'], ['Hash', 'بصمة أحادية الاتجاه للبيانات.', 'One-way fingerprint of data.'], ['Salt', 'قيمة عشوائية تضاف قبل التجزئة.', 'Random value added before hashing.'], ['TOTP', 'رمز مؤقت يتغير كل 30 ثانية (RFC 6238).', 'Time-based one-time code.'], ['Passkey', 'مفتاح مرور بمعيار WebAuthn.', 'A WebAuthn credential.'], ['Ransomware', 'برنامج يشفّر ملفاتك ويطلب فدية.', 'Malware that encrypts for ransom.'], ['Spyware', 'برنامج تجسس.', 'Software that spies on you.'], ['SIM swap', 'استخراج شريحة برقمك للاستيلاء على رسائلك.', 'Stealing your number via a new SIM.'], ['Zero-day', 'ثغرة لم يصدر لها إصلاح بعد.', 'A flaw with no patch yet.'], ['Encryption', 'تحويل البيانات بمفتاح فلا يقرؤها غير مالكه.', 'Scrambling data with a key.'], ['Credential stuffing', 'تجربة بيانات دخول مسرّبة على مواقع أخرى.', 'Replaying leaked logins.']];

  function trainer(box, items, kind) {
    const L = S.L;
    if (state.i >= items.length) {
      const best = S.store.get('best.' + kind, 0);
      if (state.score > best) S.store.set('best.' + kind, state.score);
      return S.fill(box, S.ui.card(null, h('div.center', S.ui.ring(Math.round((state.score / items.length) * 100), `${S.num(state.score)} / ${S.num(items.length)}`, S.toneFor((state.score / items.length) * 100)), h('p', L('أعد المحاولة حتى تصبح الإجابة تلقائية.', 'Repeat until the answers are second nature.')), S.ui.btn(L('من البداية', 'Start over'), () => { reset(); S.renderRoute(); }, 'primary'))));
    }
    const item = items[state.i];
    const answer = (value, correct) => { if (state.picked !== null) return; state.picked = value; if (correct) state.score++; S.renderRoute(); };
    let body, correctValue, why;
    if (kind === 'phish') {
      correctValue = item[2]; why = L(item[3], item[4]);
      body = [h('blockquote.sms', { dir: 'auto' }, L(item[0], item[1])),
        h('div.row', [[true, L('احتيال', 'Scam')], [false, L('سليمة', 'Legitimate')]].map(([v, t]) => h('button.option' + (state.picked !== null && v === correctValue ? '.right' : state.picked === v ? '.wrong' : ''), { type: 'button', 'data-answer': String(v), onclick: () => answer(v, v === correctValue) }, t)))];
    } else {
      correctValue = item[3]; why = L(item[4], item[5]);
      body = [h('h3', L(item[0], item[1])), h('div.stack', item[2].map((o, n) => h('button.option' + (state.picked !== null && n === correctValue ? '.right' : state.picked === n ? '.wrong' : ''), { type: 'button', onclick: () => answer(n, n === correctValue) }, L(o[0], o[1]))))];
    }
    S.fill(box, S.ui.card(null,
      h('div.between', h('span.muted', `${S.num(state.i + 1)} / ${S.num(items.length)}`), h('span', L('النقاط: ', 'Score: ') + S.num(state.score))),
      body,
      state.picked !== null ? [S.ui.note(why, state.picked === correctValue ? 'good' : 'bad'), S.ui.btn(L('التالي', 'Next'), () => { state.i++; state.picked = null; S.renderRoute(); }, 'primary')] : null));
  }

  function reset() { state.i = 0; state.score = 0; state.picked = null; }

  S.view('learn', {
    title: ['الأكاديمية', 'Academy'], icon: 'book', group: 'protect',
    render(el) {
      const L = S.L, box = h('div.stack');
      S.add(el, S.ui.head(L('أكاديمية سِياج', 'SIYAJ Academy'), L('تدرّب قبل أن يختبرك محتال حقيقي.', 'Practise before a real scammer tests you.')),
        S.ui.tabs([['phish', L('مدرّب التصيّد', 'Phishing trainer')], ['quiz', L('اختبار المعرفة', 'Quiz')], ['read', L('مقالات', 'Articles')], ['terms', L('القاموس', 'Glossary')]], state.tab, (id) => { state.tab = id; reset(); S.renderRoute(); }),
        box);
      if (state.tab === 'phish') trainer(box, PHISH, 'phish');
      else if (state.tab === 'quiz') trainer(box, QUIZ, 'quiz');
      else if (state.tab === 'read') S.fill(box, ARTICLES.map((a) => h('details.card', h('summary', L(a[0], a[1])), h('p', L(a[2], a[3])))));
      else {
        const list = h('dl.glossary');
        const draw = () => S.fill(list, GLOSSARY.filter((g) => (g.join(' ')).toLowerCase().includes(state.q.toLowerCase())).map((g) => [h('dt', g[0]), h('dd', L(g[1], g[2]))]));
        S.fill(box, S.ui.card(null, h('input', { type: 'search', value: state.q, placeholder: L('ابحث عن مصطلح', 'Search a term'), 'aria-label': L('بحث', 'Search'), oninput: (e) => { state.q = e.target.value; draw(); } }), list));
        draw();
      }
    }
  });
})(window.S);
