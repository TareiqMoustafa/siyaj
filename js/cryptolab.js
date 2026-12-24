/* SIYAJ — real cryptography used by the labs: hashes, PBKDF2, TOTP, AES-GCM. */
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) module.exports = factory(require('crypto').webcrypto);
  else root.cryptolab = factory(window.crypto);
})(typeof window !== 'undefined' ? (window.S = window.S || {}) : {}, function (crypto) {
  'use strict';
  const enc = new TextEncoder();
  const dec = new TextDecoder();
  const hex = (buf) => Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');
  const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)));
  const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  const random = (n) => crypto.getRandomValues(new Uint8Array(n));

  async function sha(algorithm, text) { return hex(await crypto.subtle.digest(algorithm, enc.encode(text))); }

  async function pbkdf2(password, salt, iterations) {
    const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
    return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: typeof salt === 'string' ? enc.encode(salt) : salt, iterations }, key, 256));
  }

  const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  function base32Encode(bytes) {
    let bits = 0, value = 0, out = '';
    for (const byte of bytes) {
      value = (value << 8) | byte; bits += 8;
      while (bits >= 5) { out += B32[(value >>> (bits - 5)) & 31]; bits -= 5; }
    }
    if (bits) out += B32[(value << (5 - bits)) & 31];
    return out;
  }
  function base32Decode(text) {
    let bits = 0, value = 0; const out = [];
    for (const ch of text.toUpperCase().replace(/[\s=-]/g, '')) {
      const i = B32.indexOf(ch);
      if (i < 0) throw new Error('base32');
      value = (value << 5) | i; bits += 5;
      if (bits >= 8) { out.push((value >>> (bits - 8)) & 255); bits -= 8; }
    }
    return new Uint8Array(out);
  }

  /** RFC 6238 TOTP (HMAC-SHA-1, 30 s). */
  async function totp(secretBytes, time, digits) {
    const counter = Math.floor((time === undefined ? Date.now() / 1000 : time) / 30);
    const msg = new DataView(new ArrayBuffer(8));
    msg.setUint32(0, Math.floor(counter / 0x100000000));
    msg.setUint32(4, counter >>> 0);
    const key = await crypto.subtle.importKey('raw', secretBytes, { name: 'HMAC', hash: 'SHA-1' }, false, ['sign']);
    const mac = new Uint8Array(await crypto.subtle.sign('HMAC', key, msg.buffer));
    const offset = mac[mac.length - 1] & 15;
    const code = ((mac[offset] & 127) << 24) | (mac[offset + 1] << 16) | (mac[offset + 2] << 8) | mac[offset + 3];
    const d = digits || 6;
    return String(code % Math.pow(10, d)).padStart(d, '0');
  }

  async function aesKey(passphrase, salt, usage) {
    const material = await crypto.subtle.importKey('raw', enc.encode(passphrase), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 600000 }, material, { name: 'AES-GCM', length: 256 }, false, [usage]);
  }
  async function encrypt(text, passphrase) {
    const salt = random(16), iv = random(12);
    const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await aesKey(passphrase, salt, 'encrypt'), enc.encode(text));
    return ['SIYAJ1', b64(salt), b64(iv), b64(data)].join('.');
  }
  async function decrypt(token, passphrase) {
    const [tag, salt, iv, data] = String(token).trim().split('.');
    if (tag !== 'SIYAJ1') throw new Error('format');
    return dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(iv) }, await aesKey(passphrase, unb64(salt), 'decrypt'), unb64(data)));
  }

  /** WebAuthn signatures are ASN.1 DER; WebCrypto wants raw r||s. */
  function derToRaw(der) {
    const b = new Uint8Array(der);
    let i = 2;
    if (b[1] & 0x80) i += b[1] & 0x7f;
    const read = () => {
      if (b[i++] !== 0x02) throw new Error('der');
      const len = b[i++];
      let v = b.slice(i, i + len); i += len;
      while (v.length > 32 && v[0] === 0) v = v.slice(1);
      const out = new Uint8Array(32); out.set(v, 32 - v.length);
      return out;
    };
    const raw = new Uint8Array(64);
    raw.set(read(), 0); raw.set(read(), 32);
    return raw;
  }

  return { sha, pbkdf2, hex, random, base32Encode, base32Decode, totp, encrypt, decrypt, derToRaw };
});
