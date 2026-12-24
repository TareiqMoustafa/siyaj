/* SIYAJ — hands-on labs: TOTP, passkey, hashing, K-anonymity, AES, attack models. */
(function (S) {
  'use strict';
  const { h } = S;
  const state = { tab: 'totp', secret: null, passkey: null, a: '', b: '', sim: { length: 12, pool: 62, rate: 1e10 } };
  const out = () => h('div.stack', { 'aria-live': 'polite' });
  const textIn = (props) => h('input', Object.assign({ type: 'text', dir: 'auto', autocomplete: 'off' }, props));

  function totp(box, onDispose) {
    const L = S.L;
    if (!state.secret) state.secret = S.cryptolab.random(20);
    const code = h('output.generated', { id: 'totpCode', dir: 'ltr' }), bar = h('div');
    const tick = async () => {
      code.textContent = await S.cryptolab.totp(state.secret);
      const left = 30 - (Math.floor(Date.now() / 1000) % 30);
      S.fill(bar, S.ui.meter((left / 30) * 100, left <= 5 ? 'bad' : 'good', L('الثواني المتبقية', 'Seconds left')), h('p.muted', L(`يتغيّر بعد ${S.num(left)} ثانية`, `Changes in ${left}s`)));
    };
    tick();
    const timer = setInterval(tick, 1000);
    onDispose(() => clearInterval(timer));
    S.add(box, S.ui.card(L('رمز التحقق المؤقت (TOTP)', 'Time-based one-time code'),
      h('p', L('هكذا يعمل تطبيق المصادقة: سر مشترك + الوقت = رمز. لا يحتاج إنترنت ولا رسالة.', 'How an authenticator app works: shared secret + time = code. No internet, no SMS.')),
      code, bar,
      h('dl.kv', h('dt', L('السر (تجريبي)', 'Demo secret')), h('dd.mono', { dir: 'ltr' }, S.cryptolab.base32Encode(state.secret))),
      h('p.muted.small', L('أضف السر يدوياً في أي تطبيق مصادقة وقارن الرمز — سيتطابقان.', 'Add the secret to any authenticator app and compare — the codes match.')),
      S.ui.btn(L('سر جديد', 'New secret'), () => { state.secret = null; S.renderRoute(); })));
  }

  function passkey(box) {
    const L = S.L, result = out();
    const supported = !!(window.PublicKeyCredential && window.isSecureContext);
    async function create() {
      try {
        const cred = await navigator.credentials.create({ publicKey: {
          challenge: S.cryptolab.random(32), rp: { name: 'SIYAJ demo' },
          user: { id: S.cryptolab.random(16), name: 'siyaj-demo', displayName: 'SIYAJ demo user' },
          pubKeyCredParams: [{ type: 'public-key', alg: -7 }],
          authenticatorSelection: { residentKey: 'preferred', userVerification: 'preferred' }, timeout: 60000 } });
        const spki = cred.response.getPublicKey && cred.response.getPublicKey();
        if (!spki) throw new Error('no key');
        state.passkey = { id: cred.rawId, key: await crypto.subtle.importKey('spki', spki, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']) };
        S.fill(result, S.ui.note(L('أُنشئ المفتاح. المفتاح الخاص بقي في جهازك؛ وصلنا العام فقط. اضغط «سجّل الدخول».', 'Created. The private key stayed on your device; only the public key came back. Now sign in.'), 'good'));
      } catch (_) { S.fill(result, S.ui.note(L('أُلغيت العملية أو لا يدعمها هذا الجهاز.', 'Cancelled or not supported on this device.'), 'warn')); }
    }
    async function signIn() {
      if (!state.passkey) return S.toast(L('أنشئ مفتاحاً أولاً', 'Create a passkey first'), 'warn');
      try {
        const challenge = S.cryptolab.random(32);
        const a = await navigator.credentials.get({ publicKey: { challenge, allowCredentials: [{ type: 'public-key', id: state.passkey.id }], timeout: 60000 } });
        const r = a.response;
        const clientHash = new Uint8Array(await crypto.subtle.digest('SHA-256', r.clientDataJSON));
        const signed = new Uint8Array(r.authenticatorData.byteLength + clientHash.length);
        signed.set(new Uint8Array(r.authenticatorData)); signed.set(clientHash, r.authenticatorData.byteLength);
        const valid = await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, state.passkey.key, S.cryptolab.derToRaw(r.signature), signed);
        const client = JSON.parse(new TextDecoder().decode(r.clientDataJSON));
        const sent = btoa(String.fromCharCode(...challenge)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
        const ok = valid && client.challenge === sent && client.origin === location.origin;
        S.fill(result, S.ui.note(ok ? L('تم التحقق: التوقيع صحيح، والتحدي مطابق، والنطاق هو ', 'Verified: signature and challenge match; origin is ') + client.origin : L('فشل التحقق', 'Verification failed'), ok ? 'good' : 'bad'),
          h('p.muted.small', L('النطاق جزء من التوقيع — لهذا لا ينفع المفتاح على موقع مزيّف.', 'The origin is signed — which is why a fake site cannot use it.')));
      } catch (_) { S.fill(result, S.ui.note(L('أُلغي تسجيل الدخول.', 'Sign-in cancelled.'), 'warn')); }
    }
    S.add(box, S.ui.card(L('مفتاح مرور حقيقي (WebAuthn)', 'A real passkey (WebAuthn)'),
      h('p', L('أنشئ مفتاحاً ببصمتك أو قفل جهازك ثم تحقّق من توقيعه. تجربة محلية لا تسجّلك في أي مكان.', 'Create a key with your fingerprint or screen lock, then verify its signature. Local only.')),
      supported ? h('div.row', S.ui.btn(L('1. أنشئ مفتاح مرور', '1. Create passkey'), create, 'primary'), S.ui.btn(L('2. سجّل الدخول', '2. Sign in'), signIn)) : S.ui.note(L('يحتاج هذا المختبر HTTPS أو localhost ومتصفحاً يدعم WebAuthn.', 'Needs HTTPS or localhost and a WebAuthn browser.'), 'warn'),
      result,
      h('p.muted.small', L('لحذف المفتاح التجريبي لاحقاً: مدير كلمات المرور في جهازك ← SIYAJ demo.', 'To remove it later: your device password manager → SIYAJ demo.'))));
  }

  function hashing(box) {
    const L = S.L, o1 = out(), o2 = out();
    let text = 'Siyaj', pw = '';
    async function hash() {
      const altered = text.slice(0, -1) + String.fromCharCode((text.charCodeAt(text.length - 1) || 65) + 1);
      const [a, b] = await Promise.all([S.cryptolab.sha('SHA-256', text), S.cryptolab.sha('SHA-256', altered)]);
      const salt1 = S.cryptolab.hex(S.cryptolab.random(8)), salt2 = S.cryptolab.hex(S.cryptolab.random(8));
      S.fill(o1, h('dl.kv', h('dt', text), h('dd.mono', { dir: 'ltr' }, a), h('dt', altered), h('dd.mono', { dir: 'ltr' }, b), h('dt', L('مع ملح ', 'salted ') + salt1), h('dd.mono', { dir: 'ltr' }, await S.cryptolab.sha('SHA-256', salt1 + text)), h('dt', L('مع ملح ', 'salted ') + salt2), h('dd.mono', { dir: 'ltr' }, await S.cryptolab.sha('SHA-256', salt2 + text))),
        h('p.muted', L('حرف واحد يغيّر البصمة كلها، والملح يجعل الكلمة نفسها تبدو مختلفة.', 'One character changes everything; salt makes equal inputs look different.')));
    }
    async function cost() {
      S.fill(o2, h('p.muted', L('جارٍ القياس…', 'Measuring…')));
      const rows = [];
      for (const n of [1, 10000, 600000]) { const t = performance.now(); await S.cryptolab.pbkdf2(pw || 'siyaj', 'demo-salt', n); rows.push([n, Math.max(0.05, performance.now() - t)]); }
      S.fill(o2, h('table', h('thead', h('tr', h('th', L('التكرارات', 'Iterations')), h('th', L('الزمن', 'Time')), h('th', L('محاولات/ثانية على هذا الجهاز', 'Guesses/s here')))), h('tbody', rows.map(([n, ms]) => h('tr', h('td', S.num(n)), h('td', ms.toFixed(1) + ' ms'), h('td', S.num(Math.round(1000 / ms))))))),
        h('p.muted', L('توصي OWASP بـ 600,000 تكرار لـ PBKDF2-SHA256، أو Argon2id. البطء المقصود هو الدفاع.', 'OWASP suggests 600,000 PBKDF2-SHA256 iterations, or Argon2id. Deliberate slowness is the defence.')));
    }
    S.add(box, S.ui.card(L('التجزئة والملح', 'Hashing and salt'), textIn({ value: text, 'aria-label': L('نص', 'Text'), oninput: (e) => { text = e.target.value || 'a'; } }), S.ui.btn(L('احسب', 'Compute'), hash, 'primary'), o1),
      S.ui.card(L('ثمن التخمين', 'The price of a guess'), textIn({ type: 'password', placeholder: L('كلمة تجريبية', 'Test word'), 'aria-label': L('كلمة تجريبية', 'Test word'), oninput: (e) => { pw = e.target.value; } }), S.ui.btn(L('قِس', 'Measure'), cost, 'primary'), o2));
  }

  function kanon(box) {
    const L = S.L, o = out();
    let pw = 'password';
    async function show() {
      const d = await S.leaks.sha1Hex(pw);
      S.fill(o, h('p', L('البصمة SHA-1 (تُحسب على جهازك):', 'SHA-1 (computed on your device):')), h('p.hash', { dir: 'ltr' }, h('mark', d.slice(0, 5)), d.slice(5)),
        h('p', L('المظلّل فقط يُرسل. تعيد الخدمة مئات اللواحق التي تبدأ به، وتبحث أنت عن لاحقتك محلياً — فلا تعرف الخدمة أي واحدة تقصد.', 'Only the highlight is sent. The service returns hundreds of suffixes; you search locally, so it never learns which is yours.')));
    }
    S.add(box, S.ui.card('K-Anonymity', textIn({ value: pw, 'aria-label': L('كلمة تجريبية', 'Test word'), oninput: (e) => { pw = e.target.value; } }), S.ui.btn(L('اعرض ما يحدث', 'Show me'), show, 'primary'), o));
    show();
  }

  function aes(box) {
    const L = S.L, o = out();
    let text = '', pass = '';
    const area = h('textarea', { rows: 4, dir: 'auto', 'aria-label': L('النص', 'Text'), placeholder: L('اكتب رسالة أو الصق نصاً مشفّراً يبدأ بـ SIYAJ1', 'Type a message or paste a SIYAJ1 token'), oninput: (e) => { text = e.target.value; } });
    const run = async (mode) => {
      if (!text || pass.length < 8) return S.toast(L('اكتب النص وعبارة سر من 8 أحرف على الأقل', 'Enter text and a passphrase of 8+ characters'), 'warn');
      try {
        const r = mode === 'enc' ? await S.cryptolab.encrypt(text, pass) : await S.cryptolab.decrypt(text, pass);
        S.fill(o, h('pre', { dir: 'auto' }, r), S.ui.btn(L('نسخ', 'Copy'), () => S.copy(r)));
      } catch (_) { S.fill(o, S.ui.note(L('تعذّر الفك: عبارة خاطئة أو نص معدّل.', 'Cannot decrypt: wrong passphrase or altered text.'), 'bad')); }
    };
    S.add(box, S.ui.card(L('خزنة رسائل (AES-256-GCM)', 'Sealed note (AES-256-GCM)'), area, textIn({ type: 'password', placeholder: L('عبارة السر', 'Passphrase'), 'aria-label': L('عبارة السر', 'Passphrase'), oninput: (e) => { pass = e.target.value; } }),
      h('div.row', S.ui.btn(L('شفّر', 'Encrypt'), () => run('enc'), 'primary'), S.ui.btn(L('فك التشفير', 'Decrypt'), () => run('dec'))), o,
      h('p.muted.small', L('المفتاح يُشتق بـ PBKDF2 (600,000 تكرار). لا توجد استعادة إن نسيت العبارة.', 'Key derived with PBKDF2 (600,000 rounds). There is no recovery.'))));
  }

  function attacks(box) {
    const L = S.L, o = out(), arena = out(), sim = state.sim;
    const calc = () => {
      const bits = sim.length * Math.log2(sim.pool);
      S.fill(o, h('div.grid.g2', S.ui.stat(bits.toFixed(1), L('بت', 'bits')), S.ui.stat(S.engine.formatDuration(Math.pow(2, bits - 1) / sim.rate, S.lang), L('متوسط زمن الإيجاد', 'average time'))));
    };
    const num = (key, label, min, max) => S.ui.field(label, h('input', { type: 'number', min, max, value: sim[key], oninput: (e) => { sim[key] = Math.min(max, Math.max(min, Number(e.target.value) || min)); calc(); } }));
    const battle = () => {
      if (!state.a || !state.b) return S.fill(arena);
      const x = S.engine.analyze(state.a), y = S.engine.analyze(state.b);
      const side = (n, r, win) => h('div.stat' + (win ? '.good' : ''), h('b', S.num(r.bits)), h('span', L(`الكلمة ${n}: ${S.engine.label(r.score, 'ar')}`, `Word ${n}: ${S.engine.label(r.score, 'en')}`)));
      S.fill(arena, h('div.grid.g2', side(1, x, x.bits > y.bits), side(2, y, y.bits > x.bits)), h('p', x.bits === y.bits ? L('تعادل', 'Draw') : L(`الأقوى: الكلمة ${x.bits > y.bits ? '1' : '2'} بفارق ${S.num(Math.abs(Math.round(x.bits - y.bits)))} بت`, `Word ${x.bits > y.bits ? 1 : 2} wins by ${Math.abs(Math.round(x.bits - y.bits))} bits`)));
    };
    const models = [['القاموس', 'Dictionary', 'يجرّب الكلمات والأسماء الشائعة والمسرّبة أولاً.', 'Common and leaked words first.'], ['القواعد الهجينة', 'Hybrid rules', 'يضيف أرقاماً ورموزاً ويبدّل الحروف على كلمات القاموس.', 'Adds digits, symbols and swaps to words.'], ['القناع', 'Mask', 'يستغل الشكل المعتاد: حرف كبير ثم حروف ثم سنة.', 'Exploits shapes like Capital-letters-year.'], ['القوة الغاشمة', 'Brute force', 'كل الاحتمالات. الطول يقتله.', 'Every combination. Length kills it.']];
    S.add(box, S.ui.card(L('كيف يفكر المهاجم', 'How attackers work'), h('div.grid.g2', models.map((m) => h('div.mini-card', h('b', L(m[0], m[1])), h('span', L(m[2], m[3])))))),
      S.ui.card(L('حاسبة مساحة البحث (عشوائي تماماً)', 'Search-space calculator (truly random)'), h('div.grid.g3', num('length', L('الطول', 'Length'), 1, 128), num('pool', L('حجم مجموعة الأحرف', 'Alphabet size'), 2, 200), num('rate', L('محاولات في الثانية', 'Guesses per second'), 1, 1e15)), o),
      S.ui.card(L('ساحة المقارنة', 'Battle arena'), h('div.grid.g2', textIn({ value: state.a, id: 'battleA', 'aria-label': '1', placeholder: L('الكلمة 1', 'Word 1'), oninput: (e) => { state.a = e.target.value; battle(); } }), textIn({ value: state.b, id: 'battleB', 'aria-label': '2', placeholder: L('الكلمة 2', 'Word 2'), oninput: (e) => { state.b = e.target.value; battle(); } })), arena));
    calc(); battle();
  }

  S.view('labs', {
    title: ['المختبرات', 'Labs'], icon: 'flask', group: 'protect',
    render(el, ctx) {
      const L = S.L, box = h('div.stack');
      S.add(el, S.ui.head(L('مختبرات سِياج', 'SIYAJ Labs'), L('تشفير حقيقي من متصفحك، لا محاكاة شكلية.', 'Real cryptography from your browser, not animations.')),
        S.ui.tabs([['totp', 'TOTP'], ['passkey', L('مفتاح المرور', 'Passkey')], ['hash', L('التجزئة', 'Hashing')], ['kanon', 'K-Anonymity'], ['aes', L('التشفير', 'Encryption')], ['attack', L('الهجمات', 'Attacks')]], state.tab, (id) => { state.tab = id; S.renderRoute(); }),
        box);
      ({ totp: () => totp(box, ctx.onDispose), passkey: () => passkey(box), hash: () => hashing(box), kanon: () => kanon(box), aes: () => aes(box), attack: () => attacks(box) })[state.tab]();
    }
  });
})(window.S);
