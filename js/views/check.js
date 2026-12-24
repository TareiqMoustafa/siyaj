/* SIYAJ — password analyzer */
(function (S) {
  'use strict';
  const { h } = S;
  const state = { info: {}, visible: false };
  const revealed = () => state.visible || S.session.demo; // the demo password is fictional

  function record(a) {
    const history = S.store.get('history', []);
    history.unshift({ score: a.score, length: a.length, bits: a.bits, time: Date.now() });
    S.store.set('history', history.slice(0, 30));
  }

  S.view('check', {
    title: ['فحص كلمة المرور', 'Password check'], icon: 'key', group: 'scan',
    render(el) {
      const L = S.L;
      const output = h('div.stack');
      const leak = h('div.leak');
      let saveTimer = null;

      const input = h('input.big-input', {
        id: 'pw', type: revealed() ? 'text' : 'password', value: S.session.password, autocomplete: 'off', spellcheck: 'false', dir: 'auto',
        'aria-label': L('كلمة المرور', 'Password'), placeholder: L('اكتب كلمة مرور للفحص…', 'Type a password to check…'),
        oninput: (e) => { S.session.password = e.target.value; S.fill(leak); update(); clearTimeout(saveTimer); saveTimer = setTimeout(() => { if (S.session.password) record(S.session.analysis); }, 1500); }
      });

      const toggle = S.ui.btn(state.visible ? L('إخفاء', 'Hide') : L('إظهار', 'Show'), () => { state.visible = !state.visible; input.type = state.visible ? 'text' : 'password'; toggle.textContent = state.visible ? L('إخفاء', 'Hide') : L('إظهار', 'Show'); });

      async function checkLeak() {
        if (!S.session.password) return S.toast(L('اكتب كلمة مرور أولاً', 'Type a password first'), 'warn');
        const password = S.session.password;
        const ok = await S.net.consent('api.pwnedpasswords.com', L('أول 5 خانات فقط من بصمة SHA-1', 'Only the first 5 characters of the SHA-1 hash'));
        if (!ok) return;
        S.fill(leak, h('p.muted', L('جارٍ الفحص…', 'Checking…')));
        try {
          const r = await S.leaks.pwnedCount(password, { allowed: true });
          if (password !== S.session.password) return;
          S.session.leakCount = r.count;
          S.fill(leak, r.count
            ? S.ui.note(L(`مسرّبة! ظهرت ${S.num(r.count)} مرة في تسريبات معروفة. لا تستخدمها أبداً.`, `Leaked! Seen ${S.num(r.count)} times in known breaches. Never use it.`), 'bad')
            : S.ui.note(L('لم تظهر في قاعدة Pwned Passwords. هذا لا يضمن أنها آمنة.', 'Not found in Pwned Passwords. That does not prove it is safe.'), 'good'),
            h('p.mono.small', L('ما أُرسل: ', 'Sent: ') + r.prefix + ' ' + L('— والباقي قورن على جهازك.', '— the rest was compared on your device.')));
        } catch (_) { S.fill(leak, S.ui.note(L('تعذّر الاتصال بالخدمة. التحليل المحلي ما زال يعمل.', 'Could not reach the service. Local analysis still works.'), 'warn')); }
      }

      function update() {
        const pw = S.session.password;
        const a = S.engine.analyze(pw, state.info);
        S.session.analysis = a;
        if (!pw) { S.fill(output, S.ui.empty(L('ستظهر هنا النتيجة وسبب كل نقطة ضعف.', 'Your result and the reason for each weakness will appear here.'))); return; }
        const tone = S.toneFor(a.score);
        const chars = Array.from(pw.normalize('NFC').replace(/[\u0610-\u061A\u064B-\u065F\u0670\u0640]/g, '')).slice(0, 128);
        const flag = chars.map(() => null);
        a.findings.forEach((f) => { for (let i = f.i; i <= f.j; i++) flag[i] = f.severity; });
        const C = a.classic;
        const rule = (ok, text) => h('li' + (ok ? '.yes' : '.no'), text);

        S.fill(output,
          S.ui.card(null,
            h('div.result-head',
              S.ui.ring(a.score, S.engine.label(a.score, S.lang), tone),
              h('div.grid.g3.tight',
                S.ui.stat(S.num(a.length), L('حرفاً', 'characters')),
                S.ui.stat(S.num(a.bits), L('بت فعلي', 'effective bits'), tone),
                S.ui.stat(S.num(a.theoreticalBits), L('بت نظري', 'theoretical bits')))),
            S.ui.meter(a.score, tone, L('القوة', 'Strength')),
            C.passes && a.score <= 40 ? S.ui.note(L('لاحظ: تجتاز قواعد «حرف كبير ورقم ورمز» التقليدية، ومع ذلك يسهل تخمينها.', 'Note: it passes classic “upper, digit, symbol” rules yet is easy to guess.'), 'warn') : null),
          S.ui.card(L('تشريح كلمة المرور', 'Password anatomy'),
            h('div.anatomy', { dir: 'ltr' }, chars.map((c, i) => h('span' + (flag[i] ? '.' + flag[i] : ''), revealed() ? c : '•'))),
            a.findings.length
              ? h('ul.findings', a.findings.map((f) => h('li.' + f.severity, h('b', S.L(f.ar, f.en)), revealed() ? h('code', { dir: 'auto' }, f.token) : null)))
              : h('p.muted', L('لم يُكتشف نمط معروف.', 'No known pattern detected.'))),
          S.ui.card(L('كم يستغرق تخمينها؟', 'How long to guess it?'),
            h('dl.times', a.times.map((t) => [h('dt', L(t.ar, t.en)), h('dd', S.engine.formatDuration(t.seconds, S.lang))])),
            h('p.muted.small', L('تقدير تعليمي بمعدلات ثابتة، وليس ضماناً.', 'An educational estimate at fixed rates, not a guarantee.'))),
          S.ui.card(L('ماذا تفعل؟', 'What to do'),
            a.tips.length ? h('ul.tips', a.tips.map((t) => h('li', L(t.ar, t.en)))) : h('p', L('ممتازة. احفظها في مدير كلمات مرور.', 'Excellent. Keep it in a password manager.')),
            h('h3', L('القواعد التقليدية', 'Classic rules')),
            h('ul.rules', rule(C.length, L('15 حرفاً فأكثر', '15+ characters')), rule(C.lower, L('حروف', 'letters')), rule(C.upper, L('حرف كبير', 'uppercase')), rule(C.number, L('رقم', 'digit')), rule(C.symbol, L('رمز', 'symbol')))));
      }

      const personalField = (key, label) => S.ui.field(label, h('input', { type: 'text', value: state.info[key] || '', autocomplete: 'off', oninput: (e) => { state.info[key] = e.target.value; update(); } }));

      S.add(el,
        S.ui.head(L('فحص كلمة المرور', 'Password check'), L('التحليل يتم على جهازك، ولا تُحفظ الكلمة نفسها.', 'Analysed on your device. The password itself is never stored.')),
        S.ui.card(null,
          h('div.input-row', input, toggle),
          h('div.row', S.ui.btn(L('افحص في التسريبات', 'Check breaches'), checkLeak, 'primary'), S.ui.btn(L('ولّد بديلاً قوياً', 'Generate a strong one'), () => S.go('generate')), S.ui.btn(L('مسح', 'Clear'), () => { S.session.password = ''; input.value = ''; S.fill(leak); update(); })),
          leak,
          h('details', h('summary', L('أضف معلوماتك ليكشف المحرك ما يعرفه المهاجم عنك (اختياري، لا تُحفظ)', 'Add your details so the engine can spot them (optional, never stored)')),
            h('div.grid.g3', personalField('name', L('اسمك أو أسماء أسرتك', 'Your or family names')), personalField('year', L('سنة ميلادك', 'Birth year')), personalField('phone', L('رقم هاتفك', 'Phone number'))))),
        output);
      update();
    }
  });
})(window.S);
