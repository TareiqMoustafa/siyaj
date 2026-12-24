/* SIYAJ — email exposure check */
(function (S) {
  'use strict';
  const { h } = S;
  const state = { email: '', source: 'xon', consent: false, key: null, result: null };

  S.view('email', {
    title: ['فحص البريد', 'Email check'], icon: 'mail', group: 'scan',
    render(el) {
      const L = S.L;
      if (state.key === null) state.key = S.store.get('hibpKey', '');
      const out = h('div.stack', { 'aria-live': 'polite' });
      const keyBox = h('div.stack');

      function drawResult() {
        const r = state.result;
        if (!r) return S.fill(out);
        const passwords = r.breaches.filter((b) => b.data.some((d) => /password/i.test(d))).length;
        S.fill(out,
          S.ui.card(null,
            r.breaches.length
              ? h('div.grid.g3', S.ui.stat(S.num(r.breaches.length), L('تسريباً', 'breaches'), 'bad'), S.ui.stat(S.num(passwords), L('شملت كلمات مرور', 'included passwords'), passwords ? 'bad' : 'good'), S.ui.stat(r.source, L('المصدر', 'source')))
              : S.ui.note(L('لم يظهر بريدك في بيانات هذا المصدر. لا يعني ذلك أنه لم يتسرّب قط.', 'Your address is not in this source. That does not prove it never leaked.'), 'good')),
          r.breaches.length ? S.ui.card(L('ماذا تفعل الآن؟', 'What to do now'), h('ol.tips',
            h('li', L('غيّر كلمة مرور كل موقع في القائمة، وكل موقع استخدمت فيه نفس الكلمة.', 'Change the password on each listed site and anywhere you reused it.')),
            h('li', L('فعّل التحقق بخطوتين على بريدك أولاً.', 'Turn on two-step verification for your mailbox first.')),
            h('li', L('توقّع رسائل تصيّد تستغل هذه البيانات.', 'Expect phishing that uses this data.')))) : null,
          r.breaches.slice().sort((a, b) => b.year.localeCompare(a.year)).slice(0, 60).map((b) => S.ui.card(null,
            h('div.between', h('b', b.name), S.ui.badge(b.year || '—')),
            b.domain ? h('small.muted', { dir: 'ltr' }, b.domain) : null,
            b.details ? h('p', { dir: 'auto' }, b.details) : null,
            h('div.chips', b.data.slice(0, 12).map((d) => S.ui.badge(d, /password/i.test(d) ? 'bad' : ''))))),
          h('p.muted.small', L('البيانات من ', 'Data from '), r.source === 'XposedOrNot' ? S.ui.link('https://xposedornot.com', 'XposedOrNot') : S.ui.link('https://haveibeenpwned.com', 'Have I Been Pwned')));
      }

      function drawKey() {
        if (state.source !== 'hibp') return S.fill(keyBox);
        S.fill(keyBox,
          S.leaks.proxyUrl() ? null : S.ui.note(L('هذا المصدر يحتاج الخادم الوسيط. أضف رابطه من الإعدادات.', 'This source needs the proxy. Add its URL in Settings.'), 'warn'),
          S.ui.field(L('مفتاح HIBP الخاص بك (إن لم يكن محفوظاً على الخادم)', 'Your HIBP key (unless the server holds one)'), h('input', { type: 'password', value: state.key, autocomplete: 'off', dir: 'ltr', oninput: (e) => { state.key = e.target.value.trim(); } }), L('يُحفظ في متصفحك فقط إذا ضغطت «حفظ».', 'Stored in this browser only if you press Save.')),
          h('div.row', S.ui.btn(L('حفظ المفتاح', 'Save key'), () => { S.store.set('hibpKey', state.key); S.toast(L('حُفظ', 'Saved'), 'success'); }), S.ui.btn(L('مسح المفتاح', 'Clear key'), () => { state.key = ''; S.store.remove('hibpKey'); drawKey(); })));
      }

      async function run(e) {
        e.preventDefault();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(state.email)) return S.toast(L('اكتب بريداً صحيحاً', 'Enter a valid email'), 'warn');
        if (!state.consent) return S.toast(L('أكّد أن البريد يخصك أو لديك إذن', 'Confirm the address is yours or you have permission'), 'warn');
        const ok = await S.net.consent(state.source === 'hibp' ? L('الخادم الوسيط ثم haveibeenpwned.com', 'Proxy, then haveibeenpwned.com') : 'api.xposedornot.com', L('عنوان بريدك كاملاً', 'Your full email address'));
        if (!ok) return;
        state.result = null;
        S.fill(out, h('p.muted', L('جارٍ الفحص…', 'Checking…')));
        try { state.result = await S.leaks.checkEmail(state.email, state.source, state.key, { allowed: true }); drawResult(); }
        catch (err) {
          const msg = { RATE: L('بلغت الخدمة حدّها المجاني. حاول بعد ساعة.', 'Free rate limit reached. Try again in an hour.'), KEY: L('المفتاح غير صالح.', 'The key is not valid.'), NOPROXY: L('أضف رابط الخادم الوسيط من الإعدادات.', 'Add the proxy URL in Settings.') }[err.code] || L('تعذّر الاتصال. إن كان المتصفح يمنع الاتصال المباشر فأضف الخادم الوسيط من الإعدادات.', 'Could not connect. If the browser blocks the direct call, add the proxy in Settings.');
          S.fill(out, S.ui.note(msg, 'warn'));
        }
      }

      S.add(el,
        S.ui.head(L('هل تسرّب بريدك؟', 'Was your email exposed?'), L('بحث حقيقي في تسريبات معروفة. يُرسل البريد إلى المصدر الذي تختاره فقط.', 'A real lookup in known breaches. The address goes only to the source you pick.')),
        S.ui.card(null, h('form.stack', { onsubmit: run, novalidate: true },
          S.ui.field(L('البريد الإلكتروني', 'Email address'), h('input', { id: 'email', type: 'email', value: state.email, dir: 'ltr', autocomplete: 'email', oninput: (e) => { state.email = e.target.value.trim(); state.result = null; } })),
          S.ui.field(L('المصدر', 'Source'), h('select', { onchange: (e) => { state.source = e.target.value; drawKey(); } }, h('option', { value: 'xon', selected: state.source === 'xon' }, L('XposedOrNot — مجاني', 'XposedOrNot — free')), h('option', { value: 'hibp', selected: state.source === 'hibp' }, L('Have I Been Pwned — بمفتاح مدفوع', 'Have I Been Pwned — paid key')))),
          keyBox,
          S.ui.check(L('هذا بريدي، أو لدي إذن صاحبه', 'This is my address, or I have permission'), state.consent, (v) => { state.consent = v; }, { id: 'emailConsent' }),
          h('button.btn.primary', { type: 'submit' }, L('افحص', 'Check')))),
        out);
      drawKey(); drawResult();
    }
  });
})(window.S);
