/* SIYAJ — public breach catalogue explorer (HIBP, CC BY 4.0) */
(function (S) {
  'use strict';
  const { h, s } = S;
  const state = { q: '', sort: 'date', cls: '', page: 0, open: null };
  const PAGE = 20;

  function chart(list) {
    const years = new Map();
    list.forEach((b) => { const y = String(b.BreachDate || '').slice(0, 4); if (y >= '2008') years.set(y, (years.get(y) || 0) + 1); });
    const data = Array.from(years).sort();
    if (!data.length) return null;
    const max = Math.max(...data.map((d) => d[1])), W = 720, H = 200, bw = W / data.length;
    return h('div.chart', s('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': S.L('عدد التسريبات بالسنة', 'Breaches per year') },
      data.map(([y, n], i) => {
        const hh = (n / max) * (H - 40);
        return s('g', null, s('title', null, `${y}: ${n}`), s('rect', { class: 'bar', x: i * bw + 3, y: H - 20 - hh, width: Math.max(1, bw - 6), height: hh, rx: 3 }), s('text', { x: i * bw + bw / 2, y: H - 6, 'text-anchor': 'middle' }, y.slice(2)), s('text', { class: 'val', x: i * bw + bw / 2, y: H - 25 - hh, 'text-anchor': 'middle' }, String(n)));
      })));
  }

  async function refresh() {
    const L = S.L;
    const ok = await S.net.consent('haveibeenpwned.com', L('لا شيء عنك — طلب القائمة العامة', 'Nothing about you — the public list'));
    if (!ok) return;
    S.toast(L('جارٍ التنزيل…', 'Downloading…'));
    try { await S.leaks.fetchBreaches({ allowed: true }); S.renderRoute(); }
    catch (_) { S.toast(L('تعذّر تنزيل القائمة', 'Could not download the list'), 'warn'); }
  }

  S.view('breaches', {
    title: ['مستكشف التسريبات', 'Breach explorer'], icon: 'database', group: 'scan',
    render(el) {
      const L = S.L, cache = S.leaks.cachedBreaches();
      S.add(el, S.ui.head(L('مستكشف التسريبات', 'Breach explorer'), L('الفهرس العام للتسريبات المعروفة.', 'The public catalogue of known breaches.'), S.ui.btn(cache ? L('تحديث', 'Refresh') : L('تنزيل القاعدة', 'Download catalogue'), refresh, 'primary')));
      if (!cache) { S.add(el, S.ui.card(null, S.ui.empty(L('لم تُنزَّل القاعدة بعد. التنزيل لا يرسل أي بيانات عنك.', 'Not downloaded yet. Downloading sends nothing about you.')))); return; }
      const all = cache.list;
      const total = all.reduce((a, b) => a + (b.PwnCount || 0), 0);
      const classes = new Map();
      all.forEach((b) => b.DataClasses.forEach((c) => classes.set(c, (classes.get(c) || 0) + 1)));
      const top = Array.from(classes).sort((a, b) => b[1] - a[1]).slice(0, 12);
      const table = h('div.stack');

      function draw() {
        const q = state.q.toLowerCase();
        const list = all.filter((b) => (!q || (b.Title + ' ' + b.Name + ' ' + b.Domain).toLowerCase().includes(q)) && (!state.cls || b.DataClasses.includes(state.cls)));
        list.sort((a, b) => state.sort === 'size' ? b.PwnCount - a.PwnCount : state.sort === 'name' ? a.Title.localeCompare(b.Title) : String(b.BreachDate).localeCompare(String(a.BreachDate)));
        const pages = Math.max(1, Math.ceil(list.length / PAGE));
        state.page = Math.min(state.page, pages - 1);
        S.fill(table,
          h('p.muted', L(`${S.num(list.length)} نتيجة`, `${list.length} results`)),
          list.slice(state.page * PAGE, (state.page + 1) * PAGE).map((b) => {
            const open = state.open === b.Name;
            return h('div.row-item' + (open ? '.open' : ''),
              h('button', { type: 'button', 'aria-expanded': String(open), onclick: () => { state.open = open ? null : b.Name; draw(); } },
                h('span.avatar', b.Title.slice(0, 1).toUpperCase()), h('span.grow', h('b', { dir: 'auto' }, b.Title), h('small', { dir: 'ltr' }, b.Domain || '—')), h('span.num', S.num(b.PwnCount)), h('small', b.BreachDate)),
              open ? h('div.detail', h('p', { dir: 'auto' }, b.Description), h('div.chips', b.DataClasses.map((c) => S.ui.badge(c, c === 'Passwords' ? 'bad' : ''))), h('p.small.muted', b.IsVerified ? L('تسريب موثّق', 'Verified breach') : L('غير موثّق', 'Unverified'))) : null);
          }),
          h('div.row', S.ui.btn(L('السابق', 'Previous'), () => { state.page = Math.max(0, state.page - 1); draw(); }), h('span', `${S.num(state.page + 1)} / ${S.num(pages)}`), S.ui.btn(L('التالي', 'Next'), () => { state.page++; draw(); })));
      }

      S.add(el,
        h('div.grid.g3', S.ui.stat(S.num(all.length), L('تسريباً', 'breaches')), S.ui.stat(S.num(total), L('حساباً متأثراً', 'affected accounts'), 'bad'), S.ui.stat(new Date(cache.at).toLocaleDateString(S.locale()), L('آخر تحديث', 'last updated'))),
        S.ui.card(L('التسريبات عبر السنين', 'Breaches over time'), chart(all)),
        S.ui.card(null,
          h('div.grid.g2',
            h('input', { id: 'breachSearch', type: 'search', value: state.q, placeholder: L('ابحث باسم الموقع أو النطاق', 'Search by site or domain'), 'aria-label': L('بحث', 'Search'), oninput: (e) => { state.q = e.target.value; state.page = 0; draw(); } }),
            h('select', { 'aria-label': L('ترتيب', 'Sort'), onchange: (e) => { state.sort = e.target.value; draw(); } }, [['date', L('الأحدث', 'Newest')], ['size', L('الأكبر', 'Largest')], ['name', L('الاسم', 'Name')]].map(([v, t]) => h('option', { value: v, selected: state.sort === v }, t)))),
          h('select', { 'aria-label': L('نوع البيانات', 'Data type'), onchange: (e) => { state.cls = e.target.value; state.page = 0; draw(); } }, h('option', { value: '' }, L('كل أنواع البيانات', 'All data types')), top.map(([c, n]) => h('option', { value: c, selected: state.cls === c }, `${c} (${n})`))),
          table),
        h('p.muted.small', L('البيانات من ', 'Data from '), S.ui.link('https://haveibeenpwned.com', 'Have I Been Pwned'), ' — CC BY 4.0'));
      draw();
    }
  });
})(window.S);
