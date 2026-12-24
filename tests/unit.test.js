'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const nodeCrypto = require('node:crypto');

const engine = require('../js/engine.js');
const generator = require('../js/generator.js');
const vault = require('../js/vaultcore.js');
const lab = require('../js/cryptolab.js');
const inspect = require('../js/inspect.js');
const data = require('../js/data.js');

const types = (p, info) => engine.analyze(p, info).findings.map((f) => f.type);

test('engine: empty input', () => {
  const r = engine.analyze('');
  assert.equal(r.length, 0);
  assert.equal(r.score, 0);
});

test('engine: predictable passwords that pass composition rules still score low', () => {
  for (const p of ['P@ssw0rd!', 'Ahmed@1990', 'Password1!', 'Mostafa_2003!']) {
    assert.equal(engine.passesComposition(p), true, p);
    assert.ok(engine.analyze(p).score <= 40, `${p} scored ${engine.analyze(p).score}`);
  }
});

test('engine: Arabic context (Franco, keyboard swap, Egyptian numbers, Arabic words)', () => {
  assert.ok(types('7abibi2000').includes('franco'));
  assert.ok(types('lpl]123').some((t) => t.startsWith('layout')));
  assert.ok(types('01012345678').includes('phone'));
  assert.ok(types('29901011234567').includes('national-id'));
  assert.ok(engine.analyze('محمد123').score <= 40);
});

test('engine: personal details supplied by the user are penalised', () => {
  const plain = engine.analyze('Zyxandra77', {}).bits;
  const known = engine.analyze('Zyxandra77', { name: 'Zyxandra' }).bits;
  assert.ok(known < plain);
});

test('engine: strong random strings and passphrases score high', () => {
  assert.ok(engine.analyze('xK9#mQ2vLp8$wZ4nRt6Y').score >= 90);
  assert.ok(engine.analyze('قمر-جسر-نسيم-بوصلة-زعتر-مرساة').score > 60);
});

test('engine: long repetitive input stays fast (input is capped)', () => {
  const start = process.hrtime.bigint();
  engine.analyze('a'.repeat(5000));
  engine.analyze('abcabc123123'.repeat(400));
  assert.ok(Number(process.hrtime.bigint() - start) / 1e6 < 1500);
});

test('engine: durations are human readable in both languages', () => {
  assert.equal(engine.formatDuration(0.1, 'en'), 'under a second');
  assert.match(engine.formatDuration(7200, 'en'), /2 hours/);
  assert.match(engine.formatDuration(7200, 'ar'), /2 ساعة/);
});

test('word lists are present and free of duplicates where generation depends on them', () => {
  for (const key of ['english', 'arabic']) {
    assert.equal(new Set(data[key]).size, data[key].length, key);
    assert.ok(data[key].length >= 256, key);
  }
});

test('generator: respects options and never emits look-alikes when asked', () => {
  for (let i = 0; i < 200; i++) {
    const r = generator.random({ upper: true, lower: true, number: true, symbol: true, noAmbiguous: true, length: 16 });
    assert.equal(r.value.length, 16);
    assert.match(r.value, /[A-Z]/);
    assert.match(r.value, /\d/);
    assert.doesNotMatch(r.value, /[O0Il1|]/);
  }
  assert.equal(generator.random({ length: 12 }), null);
});

test('generator: passphrase and PIN shapes', () => {
  const p = generator.passphrase({ language: 'en', words: 6, separator: '.', number: false });
  assert.equal(p.value.split('.').length, 6);
  for (let i = 0; i < 300; i++) {
    const pin = generator.pin({ length: 6 }).value;
    assert.match(pin, /^\d{6}$/);
    assert.doesNotMatch(pin, /^(\d)\1+$|^123456$|^654321$/);
  }
});

test('generator: randomIndex stays in range and covers it', () => {
  const seen = new Set();
  for (let i = 0; i < 2000; i++) { const n = generator.randomIndex(10); assert.ok(n >= 0 && n < 10); seen.add(n); }
  assert.equal(seen.size, 10);
  assert.throws(() => generator.randomIndex(0), RangeError);
});

test('vault: quoted CSV, header variants and errors', () => {
  assert.deepEqual(vault.parseCSV('a,b\n"x,1","say ""hi"""\n'), [['a', 'b'], ['x,1', 'say "hi"']]);
  const bw = vault.readExport('name,login_uri,login_username,login_password\nMail,https://mail.example.com,u@example.com,secret-1');
  assert.equal(bw.entries[0].domain, 'mail.example.com');
  assert.equal(vault.readExport('').error, 'empty');
  assert.equal(vault.readExport('a,b\n1,2').error, 'no-password-column');
});

test('vault: reuse, blast radius and health', () => {
  const csv = 'name,url,username,password\n'
    + 'Mail,https://example-mail.com,u@example-mail.com,Sami@1995\n'
    + 'Shop,https://shop.example.com,u@example-mail.com,Sami@1995\n'
    + 'Bank,https://bank.example.net,u@example-mail.com,Qm!7rT2v#Lx9wZ4p';
  const { entries } = vault.readExport(csv);
  const result = vault.audit(entries);
  assert.equal(result.items[0].reused, 2);
  const reach = vault.blastRadius(entries, 0);
  assert.equal(reach.length, 3);
  assert.deepEqual(reach.map((n) => n.via).slice(1).sort(), ['reset', 'same']);
  const health = vault.health(result);
  assert.ok(health >= 0 && health < 70, String(health));
  assert.equal(vault.maskUser('someone@example.com'), 'so•••@example.com');
});

test('crypto lab: RFC 6238 vectors', async () => {
  const secret = new TextEncoder().encode('12345678901234567890');
  assert.equal(await lab.totp(secret, 59, 8), '94287082');
  assert.equal(await lab.totp(secret, 1111111109, 8), '07081804');
});

test('crypto lab: base32 round trip and sealed notes', async () => {
  const bytes = lab.random(20);
  assert.deepEqual(lab.base32Decode(lab.base32Encode(bytes)), bytes);
  const token = await lab.encrypt('سر صغير', 'a long passphrase');
  assert.equal(await lab.decrypt(token, 'a long passphrase'), 'سر صغير');
  await assert.rejects(lab.decrypt(token, 'wrong passphrase'));
});

test('crypto lab: DER signatures convert to the form WebCrypto verifies', async () => {
  const { publicKey, privateKey } = nodeCrypto.generateKeyPairSync('ec', { namedCurve: 'P-256' });
  const message = Buffer.from('siyaj');
  const key = await nodeCrypto.webcrypto.subtle.importKey('spki', publicKey.export({ type: 'spki', format: 'der' }), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
  for (let i = 0; i < 40; i++) {
    const der = nodeCrypto.sign('sha256', message, privateKey);
    assert.equal(await nodeCrypto.webcrypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, key, lab.derToRaw(der), message), true);
  }
});

test('inspector: look-alike links and scam messages', () => {
  assert.ok(inspect.link('http://paypal.com.secure-login.example.xyz/verify').risk >= 60);
  assert.ok(inspect.link('https://accounts.google.com').risk < 25);
  assert.ok(inspect.message('مبروك كسبت جائزة! ابعت الكود فوراً قبل ما حسابك يتقفل').risk >= 60);
  assert.equal(inspect.message('هنتقابل الساعة خمسة في المكتبة').risk, 0);
});

/* ---------- privacy guarantees of the network layer, run in an isolated context ---------- */
function loadApp() {
  const calls = [];
  const storage = new Map();
  const context = {
    console, URL, AbortController, TextEncoder, TextDecoder, setTimeout, clearTimeout, btoa, atob,
    crypto: nodeCrypto.webcrypto,
    localStorage: { getItem: (k) => (storage.has(k) ? storage.get(k) : null), setItem: (k, v) => storage.set(k, String(v)), removeItem: (k) => storage.delete(k) },
    location: { href: 'https://siyaj.test/' },
    document: { dispatchEvent: () => true },
    CustomEvent: class { constructor(type) { this.type = type; } },
    fetch: async (url, init) => {
      calls.push({ url: String(url), init });
      const digest = nodeCrypto.createHash('sha1').update('password').digest('hex').toUpperCase();
      return { ok: true, status: 200, text: async () => `${digest.slice(5)}:42\r\n${'0'.repeat(35)}:0` };
    }
  };
  context.window = context;
  vm.createContext(context);
  for (const file of ['core.js', 'cryptolab.js', 'leaks.js']) vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', file), 'utf8'), context, { filename: file });
  return { S: context.S, calls };
}

test('privacy: isolation mode is on by default and blocks requests', async () => {
  const { S, calls } = loadApp();
  assert.equal(S.net.isLocked(), true);
  await assert.rejects(S.leaks.pwnedCount('password'), { code: 'PRIVACY' });
  assert.equal(calls.length, 0);
});

test('privacy: the breach check sends only five hash characters', async () => {
  const { S, calls } = loadApp();
  const result = await S.leaks.pwnedCount('password', { allowed: true });
  assert.equal(result.count, 42);
  assert.equal(calls.length, 1);
  assert.match(calls[0].url, /\/range\/[0-9A-F]{5}$/);
  assert.equal(calls[0].init.body, undefined);
  assert.equal(calls[0].init.credentials, 'omit');
  assert.ok(!JSON.stringify(calls[0]).includes('"password"'));
  assert.equal(S.net.log.length, 1);
});

/* ---------- static guarantees ---------- */
test('source: no HTML string sinks, eval or inline styles', () => {
  const dir = path.join(__dirname, '..', 'js');
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.js')).map((f) => path.join(dir, f))
    .concat(fs.readdirSync(path.join(dir, 'views')).map((f) => path.join(dir, 'views', f)));
  for (const file of files) {
    const code = fs.readFileSync(file, 'utf8').replace(/\/\/.*$|\/\*[\s\S]*?\*\//gm, '');
    assert.doesNotMatch(code, /\.(innerHTML|outerHTML)\s*=|insertAdjacentHTML|document\.write|\beval\(|new Function\(/, file);
    assert.doesNotMatch(code, /\bstyle\s*:\s*['"`]/, file);
  }
});

test('source: every script and shell asset referenced actually exists', () => {
  const root = path.join(__dirname, '..');
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const scripts = [...html.matchAll(/<script src="([^"]+)"/g)].map((m) => m[1]);
  const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
  const shell = [...sw.matchAll(/'\.\/([^']+)'/g)].map((m) => m[1]).filter((p) => p !== 'sw.js');
  for (const file of scripts.concat(shell)) assert.ok(fs.existsSync(path.join(root, file)), file);
  for (const file of scripts) assert.ok(shell.includes(file), `${file} is missing from the offline shell`);
});

test('research: the reported ordering holds on the committed experiment set', () => {
  const rows = require('../research/experiment.js').run();
  const accepted = (rule) => rows.filter((r) => r.weak).reduce((s, r) => s + r.errors[rule], 0);
  assert.ok(accepted('siyaj') <= accepted('generic'));
  assert.ok(accepted('generic') < accepted('composition'));
  assert.equal(rows.filter((r) => !r.weak).reduce((s, r) => s + r.errors.siyaj, 0), 0);
});
