/* SIYAJ — scam message and link inspector (local only) */
(function (S) {
  'use strict';
  const { h } = S;
  const state = { mode: 'message', message: '', link: '' };
  const SAMPLES = {
    message: 'عزيزي العميل، مبروك كسبت جائزة 50000 جنيه! ابعت الكود اللي وصلك فوراً قبل ما حسابك يتقفل http://palm-bank.rewards-verify.xyz/login',
    link: 'http://paypal.com.secure-login.example.xyz/verify'
  };

  const verdict = (risk) => risk >= 60 ? ['bad', 'خطر مرتفع — لا تتفاعل', 'High risk — do not engage'] : risk >= 25 ? ['warn', 'مريبة — تحقق من مصدر آخر', 'Suspicious — verify another way'] : ['good', 'لم تظهر علامات واضحة', 'No clear warning signs'];

  function report(risk, reasons, extra) {
    const L = S.L, v = verdict(risk);
    return S.ui.card(null,
      h('div.result-head', S.ui.ring(risk, L('درجة الخطر', 'Risk'), v[0]), h('div.stack', h('h2', L(v[1], v[2])), reasons.length ? h('ul.findings', reasons.map((r) => h('li.' + (r.weight >= 35 ? 'bad' : 'warn'), h('b', L(r.ar, r.en))))) : h('p.muted', L('غياب العلامات لا يعني أنها آمنة.', 'No signs does not mean it is safe.')))),
      extra);
  }

  S.view('scam', {
    title: ['كاشف الاحتيال', 'Scam detector'], icon: 'radar', group: 'protect',
    render(el) {
      const L = S.L, out = h('div.stack', { 'aria-live': 'polite' });
      if (S.params && S.params.example) { state.mode = 'message'; state.message = SAMPLES.message; }

      function analyse() {
        if (state.mode === 'message') {
          const r = S.inspect.message(state.message);
          if (!r) return S.fill(out);
          S.fill(out, report(r.risk, r.reasons, r.links.length ? h('div', h('h3', L('الروابط داخل الرسالة', 'Links inside')), r.links.map((l) => h('p', h('code', { dir: 'ltr' }, l.text), ' — ', (l.reasons || []).map((x) => L(x.ar, x.en)).join(' ') || L('لا علامات', 'no signs')))) : null));
        } else {
          const r = S.inspect.link(state.link);
          if (!r) return S.fill(out);
          if (r.error) return S.fill(out, S.ui.note(L('هذا ليس رابطاً صالحاً.', 'That is not a valid link.'), 'warn'));
          S.fill(out, report(r.risk, r.reasons, h('dl.kv', h('dt', L('الوجهة الحقيقية', 'Real destination')), h('dd', { dir: 'ltr' }, r.domain))));
        }
      }

      const box = state.mode === 'message'
        ? h('textarea', { id: 'scamText', rows: 6, dir: 'auto', placeholder: L('الصق الرسالة المشبوهة هنا…', 'Paste the suspicious message…'), oninput: (e) => { state.message = e.target.value; } }, state.message)
        : h('input', { id: 'scamLink', type: 'text', dir: 'ltr', value: state.link, placeholder: 'https://…', 'aria-label': L('الرابط', 'Link'), oninput: (e) => { state.link = e.target.value; } });

      const example = () => {
        state[state.mode] = SAMPLES[state.mode];
        box.value = SAMPLES[state.mode];
        analyse();
      };

      S.add(el,
        S.ui.head(L('كاشف الاحتيال', 'Scam detector'), L('يفحص النص والرابط على جهازك. لا يفتح الرابط ولا يرسله.', 'Checks text and links on your device. The link is never opened or sent.')),
        S.ui.card(null,
          S.ui.tabs([['message', L('رسالة', 'Message')], ['link', L('رابط', 'Link')]], state.mode, (id) => { state.mode = id; S.renderRoute(); }),
          box,
          h('div.row', S.ui.btn(L('حلّل', 'Analyse'), analyse, 'primary'), S.ui.btn(L('مثال', 'Example'), example))),
        out,
        S.ui.note(L('قاعدة ذهبية: أي رسالة تطلب كوداً أو مالاً أو سرعة — أغلقها واتصل بالجهة على رقمها الرسمي.', 'Golden rule: if it asks for a code, money or speed, close it and call the official number.')));
      analyse();
    }
  });
})(window.S);
