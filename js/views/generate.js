/* SIYAJ — generator */
(function (S) {
  'use strict';
  const { h } = S;
  const state = { mode: 'passphrase', opts: { upper: true, lower: true, number: true, symbol: true, noAmbiguous: true, length: 20, words: 6, language: 'ar', separator: '-', pinLength: 6 }, result: null };

  S.view('generate', {
    title: ['المولّد الآمن', 'Generator'], icon: 'dice', group: 'scan',
    render(el) {
      const L = S.L, o = state.opts;
      const out = h('output.generated', { id: 'generated', dir: 'auto' });
      const meta = h('p.muted');
      const options = h('div.stack');

      function make() {
        const r = state.mode === 'random' ? S.generator.random(o) : state.mode === 'pin' ? S.generator.pin({ length: o.pinLength }) : S.generator.passphrase(o);
        state.result = r;
        if (!r) { out.textContent = '—'; meta.textContent = L('اختر مجموعة أحرف واحدة على الأقل.', 'Pick at least one character set.'); return; }
        out.textContent = r.value;
        meta.textContent = L(`قوة التوليد: ${S.num(r.bits)} بت`, `Generation strength: ${r.bits} bits`) + (r.listSize ? L(` — من قائمة بها ${S.num(r.listSize)} كلمة`, ` — from a ${r.listSize}-word list`) : '') + (state.mode === 'pin' ? L(' — استخدم PIN فقط حيث توجد حماية من كثرة المحاولات.', ' — use PINs only where attempts are limited.') : '');
      }

      const range = (key, min, max, label) => {
        const value = h('b', S.num(o[key]));
        return h('label.field', h('span', label, ' ', value), h('input', { type: 'range', min, max, value: o[key], oninput: (e) => { o[key] = Number(e.target.value); value.textContent = S.num(o[key]); make(); } }));
      };
      const flag = (key, label) => S.ui.check(label, o[key], (v) => { o[key] = v; make(); });
      const select = (key, label, items) => S.ui.field(label, h('select', { onchange: (e) => { o[key] = e.target.value; make(); } }, items.map(([v, t]) => h('option', { value: v, selected: o[key] === v }, t))));

      function drawOptions() {
        if (state.mode === 'random') S.fill(options, range('length', 8, 64, L('الطول', 'Length')), h('div.row', flag('upper', 'A-Z'), flag('lower', 'a-z'), flag('number', '0-9'), flag('symbol', '!@#'), flag('noAmbiguous', L('بدون أحرف متشابهة', 'No look-alikes'))));
        else if (state.mode === 'pin') S.fill(options, range('pinLength', 4, 12, L('عدد الأرقام', 'Digits')));
        else S.fill(options, range('words', 4, 12, L('عدد الكلمات', 'Words')), h('div.grid.g2', select('language', L('لغة الكلمات', 'Word language'), [['ar', 'العربية'], ['en', 'English']]), select('separator', L('الفاصل', 'Separator'), [['-', '-'], ['.', '.'], ['_', '_'], [' ', L('مسافة', 'space')]])), flag('number', L('أضف رقماً', 'Add a number')));
      }

      const tabs = h('div');
      function drawTabs() {
        S.fill(tabs, S.ui.tabs([['passphrase', L('عبارة مرور', 'Passphrase')], ['random', L('عشوائية', 'Random')], ['pin', 'PIN']], state.mode, (id) => { state.mode = id; drawTabs(); drawOptions(); make(); }));
      }

      S.add(el,
        S.ui.head(L('المولّد الآمن', 'Secure generator'), L('عشوائية تشفيرية من متصفحك، دون انحياز.', 'Cryptographic randomness from your browser, without bias.')),
        S.ui.card(null, tabs, out, meta,
          h('div.row', S.ui.btn(L('توليد جديد', 'Generate again'), make, 'primary'), S.ui.btn(L('نسخ', 'Copy'), () => state.result && S.copy(state.result.value)), S.ui.btn(L('حلّلها', 'Analyse it'), () => { if (!state.result) return; S.session.password = state.result.value; S.go('check'); })),
          options),
        S.ui.note(L('لماذا عبارة المرور؟ لأن ست كلمات عشوائية أسهل في التذكر وأصعب على التخمين من ثمانية رموز معقّدة.', 'Why passphrases? Six random words are easier to remember and harder to guess than eight complex symbols.')));
      drawTabs(); drawOptions(); make();
    }
  });
})(window.S);
