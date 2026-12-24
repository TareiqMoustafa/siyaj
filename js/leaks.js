/* SIYAJ — breach intelligence services. All traffic goes through S.net. */
(function (S) {
  'use strict';
  const HIBP = 'https://haveibeenpwned.com/api/v3';
  const RANGE = 'https://api.pwnedpasswords.com/range/';
  const XON = 'https://api.xposedornot.com/v1';
  const rangeCache = new Map();

  const sha1Hex = async (text) => (await S.cryptolab.sha('SHA-1', text)).toUpperCase();

  /** K-Anonymity lookup: only the first 5 hex characters of the SHA-1 leave the device. */
  async function pwnedCount(password, opts) {
    const digest = await sha1Hex(password);
    const prefix = digest.slice(0, 5), suffix = digest.slice(5);
    if (!rangeCache.has(prefix)) {
      const res = await S.net.request(RANGE + prefix, { allowed: opts && opts.allowed, purpose: S.L('فحص كلمة مرور', 'Password check'), sent: S.L('أول 5 خانات من البصمة: ', 'First 5 hash characters: ') + prefix, headers: { 'Add-Padding': 'true' } });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const map = new Map();
      (await res.text()).split('\n').forEach((line) => { const [suf, count] = line.trim().split(':'); if (Number(count) > 0) map.set(suf, Number(count)); });
      rangeCache.set(prefix, map);
    }
    return { count: rangeCache.get(prefix).get(suffix) || 0, prefix, digest };
  }

  // Text only, never parsed as HTML (DOMParser is a Trusted Types sink); results are
  // inserted with text nodes, so this is presentation cleanup rather than sanitising.
  const ENTITIES = { quot: '"', amp: '&', lt: '<', gt: '>', '#39': "'", nbsp: ' ', ldquo: '“', rdquo: '”', lsquo: '‘', rsquo: '’', euro: '€', pound: '£', mdash: '—', ndash: '–' };
  const stripHtml = (html) => String(html || '').replace(/<[^>]*>/g, '').replace(/&(#39|[a-z]+);/gi, (m, k) => (k in ENTITIES ? ENTITIES[k] : m)).trim();

  function cachedBreaches() { return S.store.get('breaches', null); }

  async function fetchBreaches(opts) {
    const res = await S.net.request(HIBP + '/breaches', { allowed: opts && opts.allowed, purpose: S.L('قاعدة التسريبات العامة', 'Public breach catalogue'), sent: S.L('لا توجد بيانات عنك', 'Nothing about you'), timeout: 30000 });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const list = (await res.json()).map((b) => ({
      Name: b.Name, Title: b.Title, Domain: b.Domain, BreachDate: b.BreachDate, PwnCount: b.PwnCount,
      DataClasses: b.DataClasses || [], IsVerified: b.IsVerified, IsSensitive: b.IsSensitive,
      Description: stripHtml(b.Description).slice(0, 420)
    }));
    S.store.set('breaches', { at: Date.now(), list });
    return list;
  }

  const proxyUrl = () => String(S.store.get('proxy', (window.SIYAJ_CONFIG || {}).proxyUrl || '') || '').replace(/\/+$/, '');

  function fromXon(data) {
    const details = data && data.ExposedBreaches && data.ExposedBreaches.breaches_details;
    return (details || []).map((d) => ({
      name: d.breach || d.domain || '?', domain: d.domain || '', year: String(d.xposed_date || ''),
      records: Number(d.xposed_records) || 0,
      data: String(d.xposed_data || '').split(';').map((x) => x.trim()).filter(Boolean),
      details: stripHtml(d.details).slice(0, 420)
    }));
  }

  /**
   * Email exposure. source 'xon' is free (direct, then via the SIYAJ proxy);
   * source 'hibp' needs the proxy because HIBP does not allow browser (CORS) calls with keys.
   */
  async function checkEmail(email, source, key, opts) {
    const allowed = opts && opts.allowed;
    const masked = email.replace(/^(.{2}).*(@.*)$/, '$1•••$2');
    const proxy = proxyUrl();
    const viaProxy = async (path, headers) => {
      const res = await S.net.request(proxy + path, { allowed, method: 'POST', purpose: S.L('فحص بريد عبر الخادم الوسيط', 'Email check via proxy'), sent: masked, headers: Object.assign({ 'Content-Type': 'application/json' }, headers || {}), body: JSON.stringify({ email, consent: true }) });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) { const e = new Error(body.error || 'HTTP ' + res.status); e.code = res.status === 429 ? 'RATE' : res.status === 401 ? 'KEY' : 'HTTP'; throw e; }
      return body;
    };

    if (source === 'hibp') {
      if (!proxy) { const e = new Error('proxy'); e.code = 'NOPROXY'; throw e; }
      const body = await viaProxy('/api/hibp', key ? { 'x-hibp-key': key } : {});
      return { source: 'Have I Been Pwned', breaches: (body.breaches || []).map((b) => ({ name: b.Title || b.Name, domain: b.Domain || '', year: String(b.BreachDate || ''), records: b.PwnCount || 0, data: b.DataClasses || [], details: stripHtml(b.Description).slice(0, 420) })) };
    }

    try {
      const res = await S.net.request(XON + '/breach-analytics?email=' + encodeURIComponent(email), { allowed, purpose: S.L('فحص بريد (XposedOrNot)', 'Email check (XposedOrNot)'), sent: masked });
      if (res.status === 404) return { source: 'XposedOrNot', breaches: [] };
      if (res.status === 429) { const e = new Error('rate'); e.code = 'RATE'; throw e; }
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return { source: 'XposedOrNot', breaches: fromXon(await res.json()) };
    } catch (err) {
      if (err.code === 'RATE' || err.code === 'PRIVACY' || !proxy) throw err;
      const body = await viaProxy('/api/email');
      return { source: 'XposedOrNot', breaches: fromXon(body.data) };
    }
  }

  S.leaks = { pwnedCount, cachedBreaches, fetchBreaches, checkEmail, proxyUrl, sha1Hex, stripHtml };
})(window.S = window.S || {});
