/* SIYAJ — vault audit, site breach matching and blast-radius map. Data stays in memory only. */
(function (S) {
  'use strict';
  const { h, s } = S;
  const LABELS = { critical: ['حرج', 'Critical'], high: ['عالٍ', 'High'], medium: ['متوسط', 'Medium'], low: ['منخفض', 'Low'], ok: ['سليم', 'OK'] };
  const VIA = { same: ['نفس كلمة المرور', 'Same password'], similar: ['كلمة مشابهة', 'Similar password'], reset: ['رابط استعادة يصل لهذا البريد', 'Reset link lands in this mailbox'] };
  const view = { start: null, filter: 'all', page: 0 };

  // Entirely fictional accounts, used by the demo and the "try it" button.
  S.SAMPLE_CSV = [
    'name,url,username,password',
    'بريدي الأساسي,https://example-mail.com,sami.demo@example-mail.com,Sami@1995',
    'متجر السحاب,https://cloudshop.example.com,sami.demo@example-mail.com,Sami@1995',
    'منتدى الطلاب,https://forum.example.org,sami95,Sami@2023',
    'بنك النخلة التجريبي,https://palmbank.example.net,sami.demo@example-mail.com,Qm!7rT2v#Lx9wZ4p',
    'لعبة الفضاء,https://spacegame.example.com,sami95,123456789',
    'منصة الدورات,https://courses.example.org,sami.demo@example-mail.com,7abibi2000',
    'تخزين الملفات,https://files.example.net,sami.demo@example-mail.com,قمر-جسر-نسيم-بوصلة-زعتر-مرساة'
  ].join('\n');

  const DEMO_BREACHES = [{ Name: 'demo1', Title: 'Demo: CloudShop (fictional)', Domain: 'cloudshop.example.com', BreachDate: '2025-03-10', DataClasses: ['Passwords'] }];

  async function load(text, demo) {
    const L = S.L;
    const parsed = S.vaultcore.readExport(text);
    if (parsed.error || !parsed.entries.length) {
      S.toast(parsed.error === 'no-password-column' ? L('لم أجد عمود كلمات المرور في الملف', 'No password column found') : L('الملف فارغ أو غير مفهوم', 'The file is empty or unreadable'), 'warn');
      return false;
    }
    const result = S.vaultcore.audit(parsed.entries);
    if (demo) S.vaultcore.matchBreaches(parsed.entries, result, DEMO_BREACHES);
    S.session.vault = { entries: parsed.entries, result, demo: !!demo, truncated: parsed.truncated, leakDone: false };
    view.start = null; view.page = 0; view.filter = 'all';
    S.renderRoute();
    return true;
  }
  S.loadSampleVault = () => load(S.SAMPLE_CSV, true);

  async function runLeakCheck(status) {
    const L = S.L, v = S.session.vault;
    const unique = Array.from(new Set(v.entries.map((e) => e.password)));
    const ok = await S.net.consent('api.pwnedpasswords.com', L('أول 5 خانات من بصمة كل كلمة مرور — لا أسماء ولا مواقع', 'First 5 hash characters of each password — no names, no sites'));
    if (!ok) return;
    const counts = new Map();
    let done = 0, failed = 0, next = 0;
    async function worker() {
      while (next < unique.length && S.session.vault === v) {
        const p = unique[next++];
        try { counts.set(p, (await S.leaks.pwnedCount(p, { allowed: true })).count); } catch (_) { failed++; }
        status.textContent = L(`فُحص ${S.num(++done)} من ${S.num(unique.length)}`, `Checked ${done} of ${unique.length}`);
      }
    }
    await Promise.all([worker(), worker(), worker(), worker()]);
    if (S.session.vault !== v) return;
    v.entries.forEach((e) => { if (counts.has(e.password)) v.result.items[e.id].leaked = counts.get(e.password); });
    v.leakDone = !failed;
    if (failed) S.toast(L(`تعذّر فحص ${S.num(failed)} كلمة`, `${failed} could not be checked`), 'warn');
    S.renderRoute();
  }

  async function runSiteMatch() {
    const L = S.L, v = S.session.vault;
    let cache = S.leaks.cachedBreaches();
    if (!cache) {
      const ok = await S.net.consent('haveibeenpwned.com', L('لا شيء عنك — تنزيل القائمة العامة والمطابقة على جهازك', 'Nothing about you — the public list is downloaded and matched on your device'));
      if (!ok) return;
      try { cache = { list: await S.leaks.fetchBreaches({ allowed: true }) }; } catch (_) { return S.toast(L('تعذّر تنزيل القائمة', 'Could not download the list'), 'warn'); }
    }
    S.vaultcore.matchBreaches(v.entries, v.result, cache.list);
    const n = v.result.items.filter((i) => i.breach).length;
    S.toast(n ? L(`${S.num(n)} من مواقعك ظهرت في تسريبات معروفة`, `${n} of your sites appear in known breaches`) : L('لا تطابق مع مواقعك', 'None of your sites matched'), n ? 'warn' : 'success');
    S.renderRoute();
  }

  function reasons(item) {
    const L = S.L, out = [];
    if (item.leaked) out.push(L(`مسرّبة (${S.num(item.leaked)} مرة)`, `Leaked (${item.leaked}×)`));
    if (item.reused) out.push(L(`مكررة في ${S.num(item.reused)} حسابات`, `Reused on ${item.reused} accounts`));
    if (item.similar) out.push(L('تشبه كلمة أخرى', 'Similar to another'));
    if (item.score <= 40) out.push(L('ضعيفة', 'Weak'));
    if (item.breach) out.push(L(`الموقع تسرّب ${item.breach.date}`, `Site breached ${item.breach.date}`));
    if (item.provider) out.push(L('بريد رئيسي', 'Mailbox'));
    return out;
  }

  // on narrow screens the map scrolls sideways; start from its centre, where the chosen account is
  function centred(wrap) {
    requestAnimationFrame(() => { wrap.scrollLeft = (wrap.scrollWidth - wrap.clientWidth) / 2; });
    return wrap;
  }

  // the isolate keeps the ellipsis on the correct side of Arabic names inside the left-to-right map
  const label = (name, max) => '\u2068' + (name.length > max ? name.slice(0, max - 1) + '…' : name) + '\u2069';

  function graph(entries, items, startId) {
    const L = S.L;
    const nodes = S.vaultcore.blastRadius(entries, startId);
    // phones get a portrait map that fits the screen; large graphs keep the wide, scrollable one
    const narrow = window.matchMedia('(max-width: 640px)').matches;
    const compact = narrow && nodes.length <= 9;
    const W = compact ? 340 : 720, H = compact ? 370 : 440, cx = W / 2, cy = H / 2;
    const [sx, sy, maxName, r0, spread] = compact ? [0.95, 1.15, 12, 60, 65] : [1.55, 1, 18, 70, 110];
    const levels = new Map();
    nodes.forEach((n) => { if (!levels.has(n.depth)) levels.set(n.depth, []); levels.get(n.depth).push(n); });
    const pos = new Map([[startId, [cx, cy]]]);
    const maxDepth = Math.max(0, ...levels.keys());
    levels.forEach((list, depth) => {
      if (!depth) return;
      const r = r0 + (depth / Math.max(1, maxDepth)) * spread;
      list.slice(0, 24).forEach((n, i) => { const a = (2 * Math.PI * i) / Math.min(24, list.length) - Math.PI / 2 + depth * 0.45; pos.set(n.id, [cx + Math.cos(a) * r * sx, cy + Math.sin(a) * r * sy]); });
    });
    const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, class: compact ? 'graph compact' : 'graph', role: 'img', 'aria-label': L('خريطة نطاق الانفجار', 'Blast radius map') });
    nodes.forEach((n) => {
      if (n.from === null || !pos.has(n.id) || !pos.has(n.from)) return;
      const [x1, y1] = pos.get(n.from), [x2, y2] = pos.get(n.id);
      svg.appendChild(s('line', { x1, y1, x2, y2, class: 'edge ' + n.via }));
    });
    nodes.forEach((n) => {
      if (!pos.has(n.id)) return;
      const [x, y] = pos.get(n.id), e = entries[n.id];
      const g = s('g', { class: 'node ' + (n.id === startId ? 'origin' : S.vaultcore.severity(items[n.id])), onclick: () => { view.start = n.id; S.renderRoute(); } },
        s('title', null, `${e.name} — ${S.vaultcore.maskUser(e.username)}`),
        s('circle', { cx: x, cy: y, r: n.id === startId ? 26 : 17 }),
        s('text', { x, y: y + (n.id === startId ? 44 : 32), 'text-anchor': 'middle' }, label(e.name, n.id === startId ? 18 : maxName)));
      svg.appendChild(g);
    });
    const fallen = nodes.length - 1;
    return h('div.stack',
      h('p.impact', fallen
        ? L(`لو سقط «${entries[startId].name}» يسقط معه ${S.num(fallen)} من ${S.num(entries.length - 1)} حساباً آخر.`, `If “${entries[startId].name}” falls, ${fallen} of ${entries.length - 1} other accounts fall with it.`)
        : L(`«${entries[startId].name}» معزول: سقوطه لا يجرّ غيره.`, `“${entries[startId].name}” is isolated.`)),
      centred(h('div.graph-wrap', svg)),
      narrow && !compact ? h('p.muted', L('اسحب الخريطة أفقياً لترى بقية الحسابات.', 'Swipe the map sideways to see the rest.')) : null,
      h('div.legend', h('span.same', L(...VIA.same)), h('span.similar', L(...VIA.similar)), h('span.reset', L(...VIA.reset))),
      fallen ? h('ul.chain', nodes.slice(1, 30).map((n) => h('li', h('b', entries[n.id].name), h('span', L(...VIA[n.via]) + ' ← ' + entries[n.from].name)))) : null);
  }

  S.view('vault', {
    title: ['فاحص الخزنة', 'Vault audit'], icon: 'vault', group: 'scan',
    render(el) {
      const L = S.L, v = S.session.vault;
      S.add(el, S.ui.head(L('فاحص الخزنة', 'Vault audit'), L('ارفع ملف تصدير كلمات المرور (CSV) من Chrome أو Edge أو Firefox أو Bitwarden. يُقرأ في الذاكرة فقط.', 'Load a CSV export from Chrome, Edge, Firefox or Bitwarden. It is read in memory only.'),
        v ? S.ui.btn(L('امسح من الذاكرة', 'Wipe from memory'), () => { S.session.vault = null; S.renderRoute(); }, 'danger') : null));

      if (!v) {
        const file = h('input', { type: 'file', accept: '.csv,text/csv', id: 'vaultFile', onchange: async (e) => { const f = e.target.files[0]; if (!f) return; if (f.size > 5e6) return S.toast(L('الملف أكبر من 5 ميجابايت', 'File is over 5 MB'), 'warn'); await load(await f.text(), false); } });
        S.add(el, S.ui.card(null,
          h('label.drop', S.icon('vault', 'xl'), h('b', L('اختر ملف CSV', 'Choose a CSV file')), h('span', L('لا يُرفع إلى أي خادم', 'It is not uploaded anywhere')), file),
          h('div.row', S.ui.btn(L('جرّب ببيانات وهمية', 'Try with fictional data'), () => S.loadSampleVault(), 'primary')),
          S.ui.note(L('ملف التصدير يحتوي كلماتك نصاً صريحاً. احذفه من جهازك (وسلة المحذوفات) بعد الفحص مباشرة.', 'An export holds your passwords in plain text. Delete it (and empty the bin) right after the audit.'), 'warn'),
          h('details', h('summary', L('كيف أصدّر الملف؟', 'How do I export?')), h('ul',
            h('li', L('Chrome / Edge: الإعدادات ← مدير كلمات المرور ← الإعدادات ← تصدير.', 'Chrome / Edge: Settings → Password manager → Settings → Export.')),
            h('li', L('Firefox: كلمات المرور ← القائمة ← تصدير.', 'Firefox: Passwords → menu → Export.')),
            h('li', L('Bitwarden: الأدوات ← تصدير الخزنة ← CSV.', 'Bitwarden: Tools → Export vault → CSV.'))))));
        return;
      }

      const items = v.result.items;
      const count = (fn) => items.filter(fn).length;
      const health = S.vaultcore.health(v.result);
      const order = items.map((i) => i.id).sort((a, b) => S.vaultcore.priority(items[b]) - S.vaultcore.priority(items[a]));
      const reach = (id) => S.vaultcore.blastRadius(v.entries, id).length + (items[id].provider ? 0.5 : 0); // ties go to the mailbox
      if (view.start === null) view.start = order.slice(0, 200).sort((a, b) => reach(b) - reach(a))[0];
      const status = h('p.muted', { 'aria-live': 'polite' });
      const shown = order.filter((id) => view.filter === 'all' || S.vaultcore.severity(items[id]) === view.filter);
      const PAGE = 25, pages = Math.max(1, Math.ceil(shown.length / PAGE));
      view.page = Math.min(view.page, pages - 1);

      S.add(el,
        v.demo ? S.ui.note(L('بيانات تجريبية وهمية بالكامل.', 'Entirely fictional demo data.')) : null,
        v.truncated ? S.ui.note(L('فُحص أول 5000 حساب فقط.', 'Only the first 5000 accounts were read.'), 'warn') : null,
        S.ui.card(null,
          h('div.result-head', S.ui.ring(health, L('صحة الخزنة', 'Vault health'), S.toneFor(health)),
            h('div.grid.g3.tight',
              S.ui.stat(S.num(items.length), L('حساباً', 'accounts')),
              S.ui.stat(S.num(count((i) => i.reused)), L('بكلمة مكررة', 'reused'), 'warn'),
              S.ui.stat(S.num(count((i) => i.score <= 40)), L('ضعيفة', 'weak'), 'warn'),
              S.ui.stat(v.leakDone ? S.num(count((i) => i.leaked)) : '—', L('مسرّبة', 'leaked'), 'bad'),
              S.ui.stat(S.num(count((i) => i.breach)), L('مواقع تسرّبت', 'breached sites'), 'bad'),
              S.ui.stat(S.num(count((i) => ['critical', 'high'].includes(S.vaultcore.severity(i)))), L('أولوية عاجلة', 'urgent'), 'bad'))),
          h('div.row', S.ui.btn(L('افحص التسريبات', 'Check for leaks'), () => runLeakCheck(status), 'primary'), S.ui.btn(L('طابق مواقعي مع التسريبات', 'Match my sites'), runSiteMatch),
            S.ui.btn(L('تصدير خطة الإصلاح', 'Export fix plan'), () => S.download('siyaj-fix-plan.json', JSON.stringify({ generated: new Date().toISOString(), health, accounts: order.filter((id) => S.vaultcore.severity(items[id]) !== 'ok').map((id) => ({ account: v.entries[id].name, site: v.entries[id].domain, user: S.vaultcore.maskUser(v.entries[id].username), severity: S.vaultcore.severity(items[id]), reasons: reasons(items[id]) })) }, null, 2)))),
          status),
        S.ui.card(L('خريطة نطاق الانفجار', 'Blast radius map'),
          S.ui.field(L('لو اختُرق هذا الحساب:', 'If this account is compromised:'), h('select', { id: 'blastStart', onchange: (e) => { view.start = Number(e.target.value); S.renderRoute(); } }, order.slice(0, 200).map((id) => h('option', { value: id, selected: id === view.start }, v.entries[id].name)))),
          graph(v.entries, items, view.start)),
        S.ui.card(L('خطة الإصلاح — ابدأ من الأعلى', 'Fix plan — start at the top'),
          S.ui.tabs([['all', L('الكل', 'All')], ['critical', L(...LABELS.critical)], ['high', L(...LABELS.high)], ['medium', L(...LABELS.medium)], ['ok', L(...LABELS.ok)]], view.filter, (id) => { view.filter = id; view.page = 0; S.renderRoute(); }),
          shown.length ? h('ol.plan', { start: view.page * PAGE + 1 }, shown.slice(view.page * PAGE, (view.page + 1) * PAGE).map((id) => {
            const e = v.entries[id], it = items[id], sev = S.vaultcore.severity(it);
            return h('li', S.ui.badge(L(...LABELS[sev]), sev), h('div', h('b', e.name), h('small', { dir: 'ltr' }, (e.domain || '') + ' · ' + S.vaultcore.maskUser(e.username)), h('span.why', reasons(it).join(' · '))),
              e.domain && sev !== 'ok' && !v.demo ? S.ui.link('https://' + e.domain + '/.well-known/change-password', L('غيّرها', 'Change')) : null);
          })) : S.ui.empty(L('لا حسابات في هذا التصنيف.', 'No accounts in this group.')),
          pages > 1 ? h('div.row', S.ui.btn(L('السابق', 'Previous'), () => { view.page = Math.max(0, view.page - 1); S.renderRoute(); }), h('span', `${S.num(view.page + 1)} / ${S.num(pages)}`), S.ui.btn(L('التالي', 'Next'), () => { view.page++; S.renderRoute(); })) : null));
    }
  });
})(window.S);
