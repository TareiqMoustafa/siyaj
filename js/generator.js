/* SIYAJ — unbiased secure generation with Web Crypto. */
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) module.exports = factory(require('./data.js'), require('crypto').webcrypto);
  else root.generator = factory(root.data, window.crypto);
})(typeof window !== 'undefined' ? (window.S = window.S || {}) : {}, function (D, crypto) {
  'use strict';

  function randomIndex(max) {
    if (!Number.isInteger(max) || max < 1 || max > 0x100000000) throw new RangeError('range');
    const limit = Math.floor(0x100000000 / max) * max; // rejection sampling: no modulo bias
    const buf = new Uint32Array(1);
    do { crypto.getRandomValues(buf); } while (buf[0] >= limit);
    return buf[0] % max;
  }
  const pick = (list) => list[randomIndex(list.length)];
  function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = randomIndex(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; }

  const SETS = { upper: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', lower: 'abcdefghijklmnopqrstuvwxyz', number: '0123456789', symbol: '!@#$%^&*()-_=+[]{};:,.?' };
  const AMBIGUOUS = /[O0Il1|]/g;

  function random(opts) {
    const length = Math.max(8, Math.min(64, opts.length || 20));
    const sets = Object.keys(SETS).filter((k) => opts[k]).map((k) => (opts.noAmbiguous ? SETS[k].replace(AMBIGUOUS, '') : SETS[k]));
    if (!sets.length) return null;
    const all = sets.join('');
    const out = sets.map((s) => s[randomIndex(s.length)]);
    while (out.length < length) out.push(all[randomIndex(all.length)]);
    return { value: shuffle(out).join(''), bits: Math.floor(length * Math.log2(all.length)) };
  }

  function passphrase(opts) {
    const count = Math.max(4, Math.min(12, opts.words || 6));
    const list = opts.language === 'ar' ? D.arabic : D.english;
    const parts = Array.from({ length: count }, () => pick(list));
    let bits = count * Math.log2(list.length);
    if (opts.number) { const at = randomIndex(count); parts[at] += String(randomIndex(100)).padStart(2, '0'); bits += Math.log2(100 * count); }
    return { value: parts.join(opts.separator === undefined ? '-' : opts.separator), bits: Math.floor(bits), listSize: list.length };
  }

  const WEAK_PIN = /^(\d)\1+$|^(?:19|20)\d\d$|^(\d\d)\2+$/;
  function pin(opts) {
    const length = Math.max(4, Math.min(12, opts.length || 6));
    let value;
    do { value = Array.from({ length }, () => randomIndex(10)).join(''); }
    while (WEAK_PIN.test(value) || '01234567890123456789'.includes(value) || '98765432109876543210'.includes(value));
    return { value, bits: Math.floor(length * Math.log2(10)) };
  }

  return { random, passphrase, pin, randomIndex };
});
