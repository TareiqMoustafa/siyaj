/* SIYAJ — application shell: routing, navigation, command palette, themes, guided demo */
(function (S) {
  'use strict';
  const { h } = S;

  const ORDER = ['home', 'check', 'generate', 'vault', 'email', 'breaches', 'emergency', 'scam', 'learn', 'labs', 'harden', 'policy', 'reports', 'privacy', 'settings', 'about'];
  const GROUPS = { main: null, scan: ['الفحص', 'Assess'], protect: ['الوقاية والتعليم', 'Protect & learn'], org: ['المنشآت والتقارير', 'Organisation'], system: ['النظام', 'System'] };
  const BOTTOM = [['home', 'الرئيسية', 'Home'], ['check', 'الفحص', 'Check'], ['vault', 'الخزنة', 'Vault'], ['emergency', 'الطوارئ', 'Help']];
  const ACCENTS = ['gold', 'emerald', 'sapphire', 'rose'];

  let current = null, disposers = [], main, sidebar, scrim, pageTitle, isolation;

  const ids = () => ORDER.filter((id) => S.views[id]);
  const titleOf = (id) => S.L(S.views[id].title[0], S.views[id].title[1]);
  const routeId = () => { const id = location.hash.replace(/^#\/?/, ''); return S.views[id] ? id : 'home'; };
  const theme = () => (S.store.get('theme', 'dark') === 'light' ? 'light' : 'dark');

  /* ------------------------------ appearance ---------------------------- */
  S.applyTheme = function () {
    const root = document.documentElement;
    root.lang = S.lang;
    root.dir = S.lang === 'ar' ? 'rtl' : 'ltr';
    root.dataset.theme = theme();
    const accent = S.store.get('accent', 'gold');
    root.dataset.accent = ACCENTS.includes(accent) ? accent : 'gold';
    root.dataset.size = S.store.get('large', false) ? 'large' : 'normal';
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme() === 'light' ? '#f5f2ea' : '#090c13');
  };
  const rebuild = () => { S.applyTheme(); buildShell(); S.renderRoute(); if (S.demo.running) drawDemo(); };
  S.setTheme = (v) => { S.store.set('theme', v); rebuild(); };
  S.setAccent = (v) => { S.store.set('accent', v); S.applyTheme(); };
  S.setLang = (v) => { S.lang = v === 'en' ? 'en' : 'ar'; S.store.set('lang', S.lang); rebuild(); };

  /* ------------------------------ router -------------------------------- */
  const focusables = () => Array.from(main.querySelectorAll('button,input,select,textarea,a[href],summary'));
  let pendingFocus = -1;

  S.renderRoute = function () {
    const id = routeId();
    const same = id === current;
    const scroll = window.scrollY;
    const focusIndex = pendingFocus >= 0 ? pendingFocus : same ? focusables().indexOf(document.activeElement) : -1;
    pendingFocus = -1;
    disposers.forEach((fn) => { try { fn(); } catch (_) {} });
    disposers = [];
    current = id;
    S.clear(main);
    try {
      S.views[id].render(main, { onDispose: (fn) => disposers.push(fn) });
    } catch (error) {
      console.error(error);
      S.fill(main, S.ui.note(S.L('تعذّر عرض هذه الصفحة. أعد التحميل.', 'This page failed to load. Please refresh.'), 'bad'));
    }
    S.params = null;
    pageTitle.textContent = titleOf(id);
    document.title = titleOf(id) + ' — ' + S.L('سِياج', 'SIYAJ');
    document.querySelectorAll('[data-nav]').forEach((b) => {
      const on = b.getAttribute('data-nav') === id;
      b.classList.toggle('on', on);
      if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    });
    if (same) {
      window.scrollTo(0, scroll);
      const target = focusIndex >= 0 ? focusables()[focusIndex] : null;
      if (target) target.focus({ preventScroll: true });
    } else {
      closeDrawer();
      window.scrollTo(0, 0);
      main.focus({ preventScroll: true });
    }
  };

  /* ------------------------------ shell --------------------------------- */
  function openDrawer() {
    sidebar.classList.add('open');
    scrim.classList.add('on');
    const first = sidebar.querySelector('button');
    if (first) first.focus();
  }
  function closeDrawer() {
    if (!sidebar) return;
    sidebar.classList.remove('open');
    scrim.classList.remove('on');
  }

  const navButton = (id, cls, label) => h('button.' + cls, { type: 'button', 'data-nav': id, onclick: () => { closeDrawer(); S.go(id); } }, S.icon(S.views[id].icon), h('span', label || titleOf(id)));

  function drawIsolation() {
    const locked = S.net.isLocked();
    isolation.className = 'pill' + (locked ? ' good' : ' warn');
    S.fill(isolation, h('i.dot'), h('span', locked ? S.L('معزول', 'Isolated') : S.L('متصل', 'Online')));
    isolation.setAttribute('aria-label', locked ? S.L('وضع العزل مفعّل', 'Isolation mode is on') : S.L('الاتصال الخارجي مسموح', 'Outside connections allowed'));
  }

  function buildShell() {
    const app = document.getElementById('app');
    if (main && current) pendingFocus = focusables().indexOf(document.activeElement);

    sidebar = h('aside.sidebar', { id: 'sidebar', 'aria-label': S.L('القائمة الرئيسية', 'Main menu') },
      h('button.brand', { type: 'button', onclick: () => { closeDrawer(); S.go('home'); } },
        h('img', { src: 'assets/icon.svg', alt: '', width: 42, height: 42 }),
        h('span', h('b', S.L('سِياج', 'SIYAJ')), h('small', S.L('أمن الهوية الرقمية', 'Identity security')))),
      h('nav', Object.keys(GROUPS).map((g) => h('div.nav-group',
        GROUPS[g] ? h('h2', S.L(GROUPS[g][0], GROUPS[g][1])) : null,
        ids().filter((id) => S.views[id].group === g).map((id) => navButton(id, 'nav-item'))))),
      h('div.side-foot', h('small', S.L('تصميم وتطوير', 'Designed and developed by')), h('b', S.L('طارق مصطفى', 'Tareiq Moustafa')), h('small', 'SIYAJ v' + S.VERSION)));

    scrim = h('div.scrim', { onclick: closeDrawer });
    pageTitle = h('strong.page-title');
    isolation = h('button.pill', { type: 'button', id: 'isolation', onclick: () => S.go('privacy') });

    const topbar = h('header.topbar',
      h('button.icon-btn.menu', { type: 'button', 'aria-label': S.L('القائمة', 'Menu'), 'aria-controls': 'sidebar', onclick: openDrawer }, S.icon('menu')),
      h('button.top-brand', { type: 'button', 'aria-label': S.L('سِياج — الرئيسية', 'SIYAJ home'), onclick: () => S.go('home') }, h('img', { src: 'assets/icon.svg', alt: '', width: 30, height: 30 }), h('span', S.L('سِياج', 'SIYAJ'))),
      pageTitle,
      h('div.top-actions',
        h('button.search-btn', { type: 'button', id: 'searchBtn', 'aria-label': S.L('بحث سريع', 'Quick search'), onclick: openPalette }, S.icon('search'), h('span', S.L('ابحث أو نفّذ…', 'Search or run…')), h('kbd', { dir: 'ltr' }, 'Ctrl K')),
        isolation,
        h('button.pill.sos', { type: 'button', onclick: () => S.go('emergency') }, S.icon('siren'), h('span', S.L('طوارئ', 'SOS'))),
        h('button.icon-btn', { type: 'button', id: 'langBtn', 'aria-label': S.L('Switch to English', 'التبديل إلى العربية'), onclick: () => S.setLang(S.lang === 'ar' ? 'en' : 'ar') }, S.lang === 'ar' ? 'EN' : 'ع'),
        h('button.icon-btn', { type: 'button', id: 'themeBtn', 'aria-label': S.L('تبديل الوضع الليلي والنهاري', 'Toggle dark and light'), onclick: () => S.setTheme(theme() === 'light' ? 'dark' : 'light') }, S.icon(theme() === 'light' ? 'moon' : 'sun'))));

    const skip = h('button.skip', { type: 'button', onclick: () => main.focus() }, S.L('تخطَّ إلى المحتوى', 'Skip to content'));
    main = h('main', { id: 'main', tabindex: '-1' });
    const bottom = h('nav.bottom-nav', { 'aria-label': S.L('تنقل سريع', 'Quick navigation') },
      BOTTOM.map(([id, ar, en]) => navButton(id, 'bottom-item', S.L(ar, en))),
      h('button.bottom-item', { type: 'button', id: 'moreBtn', onclick: openDrawer }, S.icon('menu'), h('span', S.L('المزيد', 'More'))));

    S.fill(app, skip, sidebar, scrim, h('div.column', topbar, main), bottom);
    drawIsolation();
  }

  /* ------------------------------ command palette ----------------------- */
  function openPalette() {
    if (document.querySelector('.palette-overlay')) return;
    const previous = document.activeElement;
    const actions = ids().map((id) => ({ label: titleOf(id), words: S.views[id].title.join(' '), icon: S.views[id].icon, run: () => S.go(id) })).concat([
      { label: S.L('العرض التقديمي السريع', 'Guided demo'), words: 'demo عرض', icon: 'play', run: () => S.demo.start() },
      { label: S.L('تبديل الوضع الليلي والنهاري', 'Toggle dark and light'), words: 'theme مظهر dark light', icon: 'sun', run: () => S.setTheme(theme() === 'light' ? 'dark' : 'light') },
      { label: S.L('Switch to English', 'التبديل إلى العربية'), words: 'language لغة english عربي', icon: 'gear', run: () => S.setLang(S.lang === 'ar' ? 'en' : 'ar') }
    ]);
    let selected = 0, shown = actions, overlay;
    const list = h('ul.palette-list', { role: 'listbox', id: 'paletteList' });
    const close = () => { overlay.remove(); if (previous && previous.isConnected && previous.focus) previous.focus(); };
    const choose = (action) => { if (!action) return; close(); action.run(); };
    const draw = () => {
      S.fill(list, shown.length ? shown.map((a, i) => h('li', h('button' + (i === selected ? '.on' : ''), { type: 'button', role: 'option', 'aria-selected': String(i === selected), onclick: () => choose(a) }, S.icon(a.icon), h('span', a.label)))) : h('li.empty', S.L('لا نتائج', 'No results')));
      const on = list.querySelector('.on');
      if (on) on.scrollIntoView({ block: 'nearest' });
    };
    const input = h('input', {
      type: 'text', id: 'paletteInput', autocomplete: 'off', 'aria-controls': 'paletteList', 'aria-label': S.L('ابحث عن صفحة أو أمر', 'Search pages and commands'), placeholder: S.L('ابحث عن صفحة أو أمر…', 'Search pages and commands…'),
      oninput: () => { const q = input.value.trim().toLowerCase(); shown = actions.filter((a) => (a.label + ' ' + a.words).toLowerCase().includes(q)); selected = 0; draw(); },
      onkeydown: (e) => {
        if (e.key === 'ArrowDown') { e.preventDefault(); selected = Math.min(shown.length - 1, selected + 1); draw(); }
        else if (e.key === 'ArrowUp') { e.preventDefault(); selected = Math.max(0, selected - 1); draw(); }
        else if (e.key === 'Enter') { e.preventDefault(); choose(shown[selected]); }
        else if (e.key === 'Tab') { e.preventDefault(); }
      }
    });
    overlay = h('div.overlay.palette-overlay', { onclick: (e) => { if (e.target === overlay) close(); }, onkeydown: (e) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } } },
      h('div.modal.palette', { role: 'dialog', 'aria-modal': 'true', 'aria-label': S.L('بحث سريع', 'Quick search') }, input, list));
    document.body.appendChild(overlay);
    draw();
    input.focus();
  }

  /* ------------------------------ guided demo --------------------------- */
  // Uses fictional data only; the visitor's own session is put aside and restored afterwards.
  const STEPS = [
    { ar: ['كلمة تجتاز القواعد… وتسقط', 'فيها حرف كبير ورقم ورمز، لكنها اسم وسنة. المحرك يكشف ذلك ويشرح السبب.'], en: ['Passes the rules, still falls', 'Upper case, digits and a symbol — yet it is a name and a year. The engine explains why.'], run: async () => { S.session.password = 'Ahmed@1990'; S.go('check'); } },
    { ar: ['خريطة نطاق الانفجار', 'حسابات وهمية: لو سقط البريد سقطت معه حسابات أخرى. هذه أولوية الإصلاح.'], en: ['The blast-radius map', 'Fictional accounts: when the mailbox falls, others follow. That is your fix order.'], run: async () => { if (!S.session.vault) await S.loadSampleVault(); S.go('vault'); } },
    { ar: ['من الفحص إلى الاستجابة', 'دليل طوارئ خطوة بخطوة مع أرقام الإبلاغ المحلية.'], en: ['From checking to responding', 'A step-by-step incident guide with local reporting numbers.'], run: async () => S.go('emergency', { scenario: 'email' }) },
    { ar: ['كشف رسائل الاحتيال', 'تحليل على الجهاز يبيّن علامات الخداع دون فتح الرابط.'], en: ['Spotting scams', 'On-device analysis shows the warning signs without opening the link.'], run: async () => S.go('scam', { example: true }) },
    { ar: ['خصوصية يمكن التحقق منها', 'كل طلب خارجي يظهر في السجل. خلال هذا العرض لم يغادر جهازك شيء.'], en: ['Privacy you can verify', 'Every outside request is logged. This demo sent nothing anywhere.'], run: async () => S.go('privacy') }
  ];
  let demoBox = null, step = 0, saved = null;

  function drawDemo() {
    const text = STEPS[step][S.lang];
    const last = step === STEPS.length - 1;
    S.fill(demoBox,
      h('div.between', h('b', text[0]), h('span.muted', `${S.num(step + 1)} / ${S.num(STEPS.length)}`)),
      h('p', text[1]),
      h('div.row',
        S.ui.btn(last ? S.L('إنهاء', 'Finish') : S.L('التالي', 'Next'), () => (last ? stopDemo() : goStep(step + 1)), 'primary', { id: 'demoNext' }),
        step ? S.ui.btn(S.L('السابق', 'Back'), () => goStep(step - 1)) : null,
        last ? null : S.ui.btn(S.L('إيقاف', 'Stop'), stopDemo, '', { id: 'demoStop' })));
  }
  async function goStep(n) {
    step = n;
    await STEPS[n].run();
    if (S.demo.running) drawDemo();
  }
  function stopDemo() {
    S.demo.running = false;
    S.session.demo = false;
    if (saved) Object.assign(S.session, saved);
    saved = null;
    if (demoBox) demoBox.remove();
    demoBox = null;
    document.body.classList.remove('demoing');
    S.go('home');
  }
  S.demo = {
    running: false,
    start() {
      if (this.running) return;
      this.running = true;
      saved = { password: S.session.password, analysis: S.session.analysis, vault: S.session.vault };
      S.session.vault = null;
      S.session.demo = true;
      demoBox = h('div.demo-card', { role: 'dialog', 'aria-label': S.L('العرض التقديمي', 'Guided demo') });
      document.body.appendChild(demoBox);
      document.body.classList.add('demoing');
      goStep(0);
    }
  };

  /* ------------------------------ boot ---------------------------------- */
  function registerWorker() {
    if (!('serviceWorker' in navigator) || !/^https?:$/.test(location.protocol)) return;
    let url = './sw.js';
    if (window.trustedTypes && window.trustedTypes.createPolicy) {
      const policy = window.trustedTypes.createPolicy('siyaj', { createScriptURL: (u) => { if (u !== './sw.js') throw new TypeError('blocked'); return u; } });
      url = policy.createScriptURL(url);
    }
    navigator.serviceWorker.register(url).catch(() => {});
  }

  S.applyTheme();
  buildShell();
  window.addEventListener('hashchange', () => S.renderRoute());
  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && (e.code === 'KeyK' || String(e.key).toLowerCase() === 'k')) { e.preventDefault(); openPalette(); }
    else if (e.key === 'Escape') closeDrawer();
  });
  document.addEventListener('siyaj:privacy', drawIsolation);
  S.renderRoute();
  registerWorker();
})(window.S);
