/* SIYAJ — password-export parsing, audit and blast-radius graph. Pure functions. */
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) module.exports = factory(require('./engine.js'));
  else root.vaultcore = factory(root.engine);
})(typeof window !== 'undefined' ? (window.S = window.S || {}) : {}, function (engine) {
  'use strict';

  /** RFC 4180 CSV parser (quotes, embedded commas and newlines). */
  function parseCSV(text) {
    const rows = [];
    let row = [], field = '', quoted = false;
    const s = String(text || '').replace(/^\uFEFF/, '');
    for (let i = 0; i < s.length; i++) {
      const c = s[i];
      if (quoted) {
        if (c === '"') { if (s[i + 1] === '"') { field += '"'; i++; } else quoted = false; }
        else field += c;
      } else if (c === '"') quoted = true;
      else if (c === ',') { row.push(field); field = ''; }
      else if (c === '\n' || c === '\r') {
        if (c === '\r' && s[i + 1] === '\n') i++;
        row.push(field); field = '';
        if (row.some((v) => v !== '')) rows.push(row);
        row = [];
      } else field += c;
    }
    row.push(field);
    if (row.some((v) => v !== '')) rows.push(row);
    return rows;
  }

  const COLUMNS = {
    password: ['password', 'login_password'],
    username: ['username', 'login_username', 'user name', 'email'],
    url: ['url', 'login_uri', 'website', 'web site'],
    name: ['name', 'title', 'account'],
    totp: ['login_totp', 'totp', 'otpauth']
  };

  function domainOf(url, fallback) {
    let value = String(url || '').trim();
    if (value) {
      try {
        const u = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(value) ? value : 'https://' + value);
        if (u.hostname) return u.hostname.replace(/^www\./, '').toLowerCase();
      } catch (_) { /* fall through */ }
    }
    value = String(fallback || '').trim().toLowerCase();
    return /^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(value) ? value : '';
  }

  function readExport(text) {
    const rows = parseCSV(text);
    if (rows.length < 2) return { error: 'empty', entries: [] };
    const header = rows[0].map((h) => h.trim().toLowerCase());
    const col = {};
    Object.entries(COLUMNS).forEach(([key, names]) => { const n = names.find((x) => header.includes(x)); col[key] = n === undefined ? -1 : header.indexOf(n); });
    if (col.password < 0) return { error: 'no-password-column', entries: [] };
    const get = (row, key) => (col[key] >= 0 ? (row[col[key]] || '') : '');
    const entries = rows.slice(1, 5001).filter((r) => get(r, 'password')).map((r, id) => {
      const url = get(r, 'url'), name = get(r, 'name');
      const domain = domainOf(url, name);
      return { id, name: name || domain || ('#' + (id + 1)), domain, username: get(r, 'username').trim(), password: get(r, 'password'), totp: !!get(r, 'totp') };
    });
    return { entries, truncated: rows.length - 1 > 5000 };
  }

  const PROVIDERS = /(^|\.)(gmail\.com|google\.com|outlook\.com|hotmail\.com|live\.com|microsoftonline\.com|yahoo\.com|icloud\.com|apple\.com|proton\.me|protonmail\.com|example-mail\.com)$/;
  const PROVIDER_MAIL = { 'google.com': ['gmail.com', 'googlemail.com'], 'gmail.com': ['gmail.com'], 'outlook.com': ['outlook.com', 'hotmail.com', 'live.com'], 'live.com': ['outlook.com', 'hotmail.com', 'live.com'], 'hotmail.com': ['hotmail.com'], 'yahoo.com': ['yahoo.com'], 'icloud.com': ['icloud.com', 'me.com'], 'apple.com': ['icloud.com'], 'proton.me': ['proton.me', 'protonmail.com'] };
  const isProvider = (e) => PROVIDERS.test(e.domain);
  const base = (p) => p.toLowerCase().replace(/[\d\W_]+$/u, '');

  function group(entries, keyOf) {
    const map = new Map();
    entries.forEach((e) => { const k = keyOf(e); if (!k) return; if (!map.has(k)) map.set(k, []); map.get(k).push(e.id); });
    return Array.from(map.values()).filter((ids) => ids.length > 1);
  }

  function audit(entries, info) {
    const reuse = group(entries, (e) => e.password);
    const similar = group(entries, (e) => (base(e.password).length >= 5 ? base(e.password) : ''))
      .filter((ids) => new Set(ids.map((i) => entries[i].password)).size > 1);
    const items = entries.map((e) => {
      const a = engine.analyze(e.password, info);
      return { id: e.id, score: a.score, findings: a.findings.map((f) => f.type), reused: false, similar: false, provider: isProvider(e), leaked: null, breach: null, totp: e.totp };
    });
    reuse.forEach((ids) => ids.forEach((i) => { items[i].reused = ids.length; }));
    similar.forEach((ids) => ids.forEach((i) => { items[i].similar = true; }));
    return { items, reuse, similar };
  }

  /** Match accounts to known breaches by domain. breachList items: {Domain, Name, BreachDate, DataClasses}. */
  function matchBreaches(entries, result, breachList) {
    const byDomain = new Map();
    (breachList || []).forEach((b) => {
      const d = String(b.Domain || '').toLowerCase();
      if (!d) return;
      const prev = byDomain.get(d);
      if (!prev || String(b.BreachDate) > String(prev.BreachDate)) byDomain.set(d, b);
    });
    entries.forEach((e) => {
      const parts = e.domain.split('.');
      let hit = null;
      for (let i = 0; i < parts.length - 1 && !hit; i++) hit = byDomain.get(parts.slice(i).join('.'));
      result.items[e.id].breach = hit ? { name: hit.Title || hit.Name, date: hit.BreachDate, passwords: (hit.DataClasses || []).includes('Passwords') } : null;
    });
    return result;
  }

  function priority(item) {
    let p = 0;
    if (item.leaked) p += 100;
    if (item.reused) p += 30 + Math.min(20, item.reused * 4);
    if (item.score <= 40) p += 30;
    if (item.breach) p += item.breach.passwords ? 35 : 10;
    if (item.similar) p += 12;
    if (p && item.provider) p += 40;
    return p;
  }

  function severity(item) {
    const p = priority(item);
    return p >= 90 ? 'critical' : p >= 55 ? 'high' : p >= 25 ? 'medium' : p > 0 ? 'low' : 'ok';
  }

  function health(result) {
    const n = result.items.length;
    if (!n) return 0;
    const weights = { critical: 1, high: 0.75, medium: 0.45, low: 0.2, ok: 0 };
    const penalty = result.items.reduce((sum, it) => sum + weights[severity(it)], 0);
    return Math.round(100 * (1 - penalty / n));
  }

  /**
   * Which accounts fall if `startId` is compromised?
   * Edges: same password; similar password; mailbox -> every account registered with that address
   * (because password reset links land there). Returns BFS levels.
   */
  function blastRadius(entries, startId) {
    const seen = new Map([[startId, { depth: 0, via: null, from: null }]]);
    const queue = [startId];
    while (queue.length) {
      const id = queue.shift();
      const cur = entries[id];
      const next = [];
      entries.forEach((e) => {
        if (seen.has(e.id)) return;
        if (e.password === cur.password) next.push([e.id, 'same']);
        else if (base(e.password).length >= 5 && base(e.password) === base(cur.password)) next.push([e.id, 'similar']);
        else if (isProvider(cur) && cur.username) {
          const mail = cur.username.toLowerCase();
          const domains = PROVIDER_MAIL[cur.domain.split('.').slice(-2).join('.')] || [];
          const address = mail.includes('@') ? mail : (domains[0] ? mail + '@' + domains[0] : '');
          if (address && e.username.toLowerCase() === address) next.push([e.id, 'reset']);
        }
      });
      next.forEach(([nid, via]) => { seen.set(nid, { depth: seen.get(id).depth + 1, via, from: id }); queue.push(nid); });
    }
    return Array.from(seen, ([id, v]) => Object.assign({ id }, v));
  }

  const maskUser = (u) => { const s = String(u || ''); if (!s) return '—'; const at = s.indexOf('@'); return at > 0 ? s.slice(0, Math.min(2, at)) + '•••' + s.slice(at) : s.slice(0, 2) + '•••'; };

  return { parseCSV, readExport, domainOf, audit, matchBreaches, priority, severity, health, blastRadius, maskUser, isProvider };
});
