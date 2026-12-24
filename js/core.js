/* SIYAJ — core runtime. Vanilla JS, no dependencies, no innerHTML anywhere. */
(function (S) {
  'use strict';

  S.VERSION = '5.0.0';
  const PREFIX = 'siyaj.';

  /* ------------------------------ storage ------------------------------ */
  S.store = {
    get(key, fallback) {
      try {
        const raw = localStorage.getItem(PREFIX + key);
        return raw === null ? fallback : JSON.parse(raw);
      } catch (_) { return fallback; }
    },
    set(key, value) {
      try { localStorage.setItem(PREFIX + key, JSON.stringify(value)); return true; }
      catch (_) { return false; }
    },
    remove(key) { try { localStorage.removeItem(PREFIX + key); } catch (_) {} },
    keys() {
      try { return Object.keys(localStorage).filter((k) => k.startsWith(PREFIX)); }
      catch (_) { return []; }
    },
    wipe() { this.keys().forEach((k) => { try { localStorage.removeItem(k); } catch (_) {} }); }
  };

  /* ------------------------------ language ----------------------------- */
  S.lang = S.store.get('lang', 'ar') === 'en' ? 'en' : 'ar';
  S.L = (ar, en) => (S.lang === 'ar' ? ar : en);
  S.locale = () => (S.lang === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB');
  S.num = (n) => Number(n || 0).toLocaleString(S.lang === 'ar' ? 'ar-EG-u-nu-latn' : 'en-US');

  /* ------------------------------ DOM ---------------------------------- */
  const SVG_NS = 'http://www.w3.org/2000/svg';

  function append(el, kids) {
    for (const kid of kids) {
      if (kid === null || kid === undefined || kid === false) continue;
      if (Array.isArray(kid)) append(el, kid);
      else el.appendChild(kid instanceof Node ? kid : document.createTextNode(String(kid)));
    }
  }

  function setProps(el, props) {
    if (!props) return;
    for (const [key, value] of Object.entries(props)) {
      if (value === null || value === undefined || value === false) continue;
      if (key.startsWith('on')) el.addEventListener(key.slice(2), value);
      else if (key === 'vars') Object.entries(value).forEach(([k, v]) => el.style.setProperty(k, v));
      else if (key === 'value' || key === 'checked' || key === 'selected' || key === 'disabled') el[key] = value;
      else el.setAttribute(key, value === true ? '' : String(value));
    }
  }

  /** h('div.card.big', {id:'x', onclick}, child, …) */
  S.h = function (spec, props, ...kids) {
    const [tag, ...classes] = spec.split('.');
    const el = document.createElement(tag || 'div');
    if (classes.length) el.className = classes.join(' ');
    if (props && (props instanceof Node || Array.isArray(props) || typeof props !== 'object')) {
      kids.unshift(props);
      props = null;
    }
    if (props && props.class) { el.className = (el.className + ' ' + props.class).trim(); props = Object.assign({}, props); delete props.class; }
    setProps(el, props);
    append(el, kids);
    return el;
  };

  S.s = function (tag, attrs, ...kids) {
    const el = document.createElementNS(SVG_NS, tag);
    setProps(el, attrs);
    append(el, kids);
    return el;
  };

  S.add = (el, ...kids) => { append(el, kids); return el; };
  S.clear = (el) => { while (el.firstChild) el.removeChild(el.firstChild); return el; };
  S.fill = (el, ...kids) => { S.clear(el); append(el, kids); return el; };

  /* ------------------------------ icons -------------------------------- */
  const ICONS = {
    home: 'M3 11l9-7 9 7M5 10v10h5v-6h4v6h5V10',
    key: 'M14.5 9.5a4.5 4.5 0 11-9 0 4.5 4.5 0 019 0zM13 12.5l8 8M17 16.5l2-2',
    dice: 'M5 4h14a1 1 0 011 1v14a1 1 0 01-1 1H5a1 1 0 01-1-1V5a1 1 0 011-1zM8.5 8.5h.01M15.5 15.5h.01M12 12h.01M15.5 8.5h.01M8.5 15.5h.01',
    vault: 'M4 4h16v15H4zM7 19v2M17 19v2M12 11.5a2.5 2.5 0 100 .01M12 9V7M12 16v-2M14.5 11.500H16M8 11.500h1.5',
    mail: 'M3 6h18v12H3zM3 7l9 7 9-7',
    database: 'M12 3c4.400 0 8 1.300 8 3s-3.600 3-8 3-8-1.300-8-3 3.600-3 8-3zM4 6v12c0 1.700 3.600 3 8 3s8-1.300 8-3V6M4 12c0 1.700 3.600 3 8 3s8-1.300 8-3',
    siren: 'M7 18v-6a5 5 0 0110 0v6M5 21h14M5 18h14M12 2v2M4.500 5.500L6 7M19.500 5.500L18 7',
    radar: 'M12 12l6-6M12 3a9 9 0 109 9M12 7a5 5 0 105 5M12 12h.01',
    book: 'M12 6c-2-1.500-5-2-9-1.500v14c4-.500 7 0 9 1.500 2-1.500 5-2 9-1.500v-14c-4-.500-7 0-9 1.500zM12 6v14',
    flask: 'M9 3h6M10 3v6l-5.500 9.500A1.700 1.700 0 006 21h12a1.700 1.700 0 001.500-2.500L14 9V3M7.500 15h9',
    shield: 'M12 3l8 3v6c0 5-3.500 8-8 9-4.500-1-8-4-8-9V6zM8.500 12l2.500 2.500 4.500-5',
    doc: 'M6 3h8l5 5v13H6zM14 3v5h5M9 13h7M9 17h7',
    chart: 'M4 20V4M4 20h16M8 16v-5M12 16V8M16 16v-8',
    eye: 'M2 12s3.500-6.500 10-6.500S22 12 22 12s-3.500 6.500-10 6.500S2 12 2 12zM12 9a3 3 0 100 6 3 3 0 000-6z',
    gear: 'M12 8.500a3.500 3.500 0 100 7 3.500 3.500 0 000-7zM12 2v3M12 19v3M2 12h3M19 12h3M4.900 4.900L7 7M17 17l2.100 2.100M19.100 4.900L17 7M7 17l-2.100 2.100',
    info: 'M12 3a9 9 0 100 18 9 9 0 000-18zM12 11v6M12 7.500h.01',
    search: 'M10.500 4a6.500 6.500 0 100 13 6.500 6.500 0 000-13zM15.500 15.500L21 21',
    menu: 'M4 7h16M4 12h16M4 17h16',
    sun: 'M12 8a4 4 0 100 8 4 4 0 000-8zM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.500 1.500M17.500 17.500L19 19M19 5l-1.500 1.500M6.500 17.500L5 19',
    moon: 'M20 14.500A8.500 8.500 0 019.500 4 8.500 8.500 0 1020 14.500z',
    play: 'M7 4l13 8-13 8z',
    copy: 'M9 9h11v11H9zM5 15H4V4h11v1',
    close: 'M6 6l12 12M18 6L6 18'
  };
  S.icon = (name, cls) => S.s('svg', { viewBox: '0 0 24 24', class: 'ico ' + (cls || ''), 'aria-hidden': 'true', fill: 'none', stroke: 'currentColor', 'stroke-width': '1.7', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' },
    S.s('path', { d: ICONS[name] || ICONS.info }));

  /* ------------------------------ feedback ----------------------------- */
  S.toast = function (message, type) {
    let host = document.getElementById('toasts');
    if (!host) { host = S.h('div', { id: 'toasts', 'aria-live': 'polite' }); document.body.appendChild(host); }
    const item = S.h('div.toast.' + (type || 'info'), { role: 'status' }, message);
    host.appendChild(item);
    setTimeout(() => item.classList.add('out'), 3400);
    setTimeout(() => item.remove(), 3900);
  };

  /** Accessible modal. Returns a promise resolving with the chosen action value. */
  S.modal = function ({ title, body, actions, wide }) {
    return new Promise((resolve) => {
      const previous = document.activeElement;
      let dialog;
      const done = (value) => {
        dialog.remove();
        document.removeEventListener('keydown', onKey);
        if (previous && previous.focus) previous.focus();
        resolve(value);
      };
      const onKey = (e) => {
        if (e.key === 'Escape') done(null);
        if (e.key === 'Tab') {
          const f = dialog.querySelectorAll('button,input,select,textarea,a[href]');
          if (!f.length) return;
          const first = f[0], last = f[f.length - 1];
          if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
          else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
        }
      };
      dialog = S.h('div.overlay', { onclick: (e) => { if (e.target === dialog) done(null); } },
        S.h('div.modal' + (wide ? '.wide' : ''), { role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
          S.h('h3', title),
          S.h('div.modal-body', body),
          S.h('div.row.end', (actions || [{ label: S.L('حسناً', 'OK'), value: true, primary: true }]).map((a) =>
            S.h('button.btn' + (a.primary ? '.primary' : ''), { type: 'button', onclick: () => done(a.value) }, a.label)))));
      document.body.appendChild(dialog);
      document.addEventListener('keydown', onKey);
      const focusable = dialog.querySelector('button.primary') || dialog.querySelector('button');
      if (focusable) focusable.focus();
    });
  };

  S.copy = async function (text) {
    try { await navigator.clipboard.writeText(text); S.toast(S.L('تم النسخ', 'Copied'), 'success'); }
    catch (_) { S.toast(S.L('تعذّر النسخ من هذا المتصفح', 'Copy is not available here'), 'warn'); }
  };

  S.download = function (name, content, type) {
    const url = URL.createObjectURL(new Blob([content], { type: type || 'application/json;charset=utf-8' }));
    const a = S.h('a', { href: url, download: name });
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  /** Print a node without window.open/document.write (blocked by our CSP). */
  S.print = function (node) {
    const area = S.h('div', { id: 'print-area', dir: S.lang === 'ar' ? 'rtl' : 'ltr' }, node);
    document.body.appendChild(area);
    document.body.classList.add('printing');
    const cleanup = () => { document.body.classList.remove('printing'); area.remove(); window.removeEventListener('afterprint', cleanup); };
    window.addEventListener('afterprint', cleanup);
    window.print();
    setTimeout(cleanup, 60000);
  };

  /* ------------------------------ network gate ------------------------- */
  // Every outbound request in the app goes through here, so the privacy
  // switch and the "what left my browser" monitor cannot be bypassed.
  S.net = {
    log: [],
    isLocked() { return S.store.get('zeroCloud', true) !== false; },
    setLocked(on) { S.store.set('zeroCloud', !!on); document.dispatchEvent(new CustomEvent('siyaj:privacy')); },
    async consent(service, whatIsSent) {
      if (!this.isLocked()) return true;
      const choice = await S.modal({
        title: S.L('وضع العزل مفعّل', 'Isolation mode is on'),
        body: [
          S.h('p', S.L('هذه الخطوة تحتاج اتصالاً خارجياً واحداً.', 'This step needs an outside connection.')),
          S.h('dl.kv', S.h('dt', S.L('الوجهة', 'Destination')), S.h('dd', service), S.h('dt', S.L('ما سيُرسل', 'What is sent')), S.h('dd', whatIsSent))
        ],
        actions: [
          { label: S.L('إلغاء', 'Cancel'), value: null },
          { label: S.L('السماح هذه المرة', 'Allow this once'), value: 'once', primary: true },
          { label: S.L('إيقاف العزل', 'Turn isolation off'), value: 'off' }
        ]
      });
      if (choice === 'off') this.setLocked(false);
      return choice === 'once' || choice === 'off';
    },
    async request(url, opts) {
      const { allowed, purpose, sent, timeout, ...init } = opts || {};
      if (this.isLocked() && !allowed) { const e = new Error('privacy'); e.code = 'PRIVACY'; throw e; }
      const u = new URL(url, location.href);
      const entry = { time: new Date().toISOString(), host: u.host, path: u.pathname.replace(/[^/]*(%40|@)[^/]*/g, '•••'), purpose: purpose || '', sent: sent || '', status: '…' };
      this.log.unshift(entry);
      if (this.log.length > 50) this.log.pop();
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeout || 15000);
      try {
        const res = await fetch(url, Object.assign({ cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer', signal: controller.signal }, init));
        entry.status = res.status;
        return res;
      } catch (err) {
        entry.status = 'failed';
        throw err;
      } finally {
        clearTimeout(timer);
        document.dispatchEvent(new CustomEvent('siyaj:net'));
      }
    }
  };

  /* ------------------------------ views -------------------------------- */
  S.views = {};
  S.view = (id, def) => { S.views[id] = def; };
  S.go = (id, params) => {
    S.params = params || null;
    if (location.hash === '#/' + id) S.renderRoute();
    else location.hash = '#/' + id;
  };

  /* in-memory only: never persisted */
  S.session = { password: '', analysis: null, vault: null, demo: false };

  /* ------------------------------ UI helpers --------------------------- */
  S.ui = {
    head(title, sub, ...actions) {
      return S.h('header.page-head', S.h('div', S.h('h1', title), sub ? S.h('p.lead', sub) : null), actions.length ? S.h('div.row', actions) : null);
    },
    card(title, ...kids) { return S.h('section.card', title ? S.h('h2.card-title', title) : null, kids); },
    btn(label, onclick, cls, extra) { return S.h('button.btn' + (cls ? '.' + cls : ''), Object.assign({ type: 'button', onclick }, extra || {}), label); },
    stat(value, label, tone) { return S.h('div.stat' + (tone ? '.' + tone : ''), S.h('b', value), S.h('span', label)); },
    badge(text, tone) { return S.h('span.badge' + (tone ? '.' + tone : ''), text); },
    meter(pct, tone, label) {
      return S.h('div.meter' + (tone ? '.' + tone : ''), { role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': Math.round(pct), 'aria-label': label || '' },
        S.h('i', { vars: { '--v': Math.max(0, Math.min(100, pct)) + '%' } }));
    },
    ring(score, caption, tone) {
      const C = 2 * Math.PI * 52;
      return S.h('div.ring' + (tone ? '.' + tone : ''),
        S.s('svg', { viewBox: '0 0 120 120', 'aria-hidden': 'true' },
          S.s('circle', { cx: 60, cy: 60, r: 52, class: 'ring-bg' }),
          S.s('circle', { cx: 60, cy: 60, r: 52, class: 'ring-fg', 'stroke-dasharray': C, 'stroke-dashoffset': C * (1 - Math.max(0, Math.min(100, score || 0)) / 100) })),
        S.h('div.ring-center', S.h('b', score === null || score === undefined ? '—' : S.num(score)), S.h('span', caption)));
    },
    tabs(items, active, onPick) {
      const bar = S.h('div.tabs', { role: 'tablist' });
      items.forEach(([id, label]) => bar.appendChild(S.h('button.tab' + (id === active ? '.on' : ''), { type: 'button', role: 'tab', 'aria-selected': String(id === active), 'data-tab': id, onclick: () => onPick(id) }, label)));
      return bar;
    },
    check(label, checked, onchange, extra) {
      return S.h('label.check', S.h('input', Object.assign({ type: 'checkbox', checked, onchange: (e) => onchange(e.target.checked) }, extra || {})), S.h('span', label));
    },
    field(label, control, hint) { return S.h('label.field', S.h('span', label), control, hint ? S.h('small', hint) : null); },
    empty(text) { return S.h('p.empty', text); },
    note(text, tone) { return S.h('div.note' + (tone ? '.' + tone : ''), text); },
    link(href, label) { return S.h('a.ext', { href, target: '_blank', rel: 'noopener noreferrer' }, label + ' ↗'); }
  };

  S.toneFor = (score) => (score === null || score === undefined ? '' : score <= 40 ? 'bad' : score <= 60 ? 'warn' : 'good');
})(window.S = window.S || {});
