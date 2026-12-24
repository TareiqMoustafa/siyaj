/*
 * SIYAJ Context-Aware Strength Engine.
 * Pattern segmentation in the spirit of zxcvbn (Wheeler, USENIX Security 2016),
 * extended for Arabic context: Arabic words and names, Franco-Arabic (Arabizi),
 * keyboard-layout swaps (Arabic typed on an English keyboard and vice versa),
 * Egyptian mobile and national-ID shapes, and user-supplied personal tokens.
 * Pure functions: runs in the browser and in Node (for tests).
 */
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) module.exports = factory(require('./data.js'));
  else root.engine = factory(root.data);
})(typeof window !== 'undefined' ? (window.S = window.S || {}) : {}, function (D) {
  'use strict';

  const ARABIC_MARKS = /[\u0610-\u061A\u064B-\u065F\u0670\u0640]/g;

  function normalizeArabicChar(c) {
    if (c === 'أ' || c === 'إ' || c === 'آ') return 'ا';
    if (c === 'ى') return 'ي';
    if (c === 'ة') return 'ه';
    const code = c.charCodeAt(0);
    if (code >= 0x0660 && code <= 0x0669) return String(code - 0x0660);
    if (code >= 0x06F0 && code <= 0x06F9) return String(code - 0x06F0);
    return c;
  }
  const fold = (s) => Array.from(s.toLowerCase(), normalizeArabicChar).join('');
  const clean = (s) => String(s || '').normalize('NFC').replace(ARABIC_MARKS, '');

  const ranked = (list) => { const m = new Map(); list.forEach((w, i) => { const k = fold(w); if (!m.has(k)) m.set(k, i + 1); }); return m; };
  const DICTS = [
    { kind: 'common', map: ranked(D.common), base: 0 },
    { kind: 'name', map: ranked(D.franco), base: 100 },
    { kind: 'arabic', map: ranked(D.arabicDict), base: 100 },
    { kind: 'word', map: ranked(D.englishDict), base: 200 },
    { kind: 'word', map: ranked(D.english), base: 2000 },
    { kind: 'arabic', map: ranked(D.arabic), base: 2000 }
  ];

  const LEET = { '@': 'a', '4': 'a', '8': 'b', '3': 'e', '9': 'g', '1': 'i', '!': 'i', '0': 'o', '$': 's', '5': 's', '7': 't', '+': 't' };
  const FRANCO = [{ '7': 'h', '3': '', '5': 'kh', '2': '' }, { '7': 'h', '3': 'a', '5': 'kh', '2': 'a' }];
  const Q2A = D.layouts.qwertyToArabic;
  const A2Q = {};
  Object.entries(Q2A).forEach(([q, a]) => { if (a.length === 1) A2Q[normalizeArabicChar(a)] = q; A2Q[a] = q; });

  // `context` switches the Arabic-aware layer; turning it off gives the generic baseline used in research.
  const ARABIC_KINDS = new Set(['name', 'arabic']);
  function lookup(word, context) {
    let best = null;
    for (const d of DICTS) {
      if (context === false && ARABIC_KINDS.has(d.kind)) continue;
      const rank = d.map.get(word);
      if (rank !== undefined && (!best || rank + d.base < best.rank)) best = { rank: rank + d.base, kind: d.kind };
    }
    return best;
  }

  function caseVariations(token) {
    const upper = (token.match(/[A-Z]/g) || []).length;
    if (!upper) return 1;
    if (/^[A-Z][^A-Z]*$/.test(token) || /^[^A-Z]*[A-Z]$/.test(token) || token === token.toUpperCase()) return 2;
    return Math.pow(2, Math.min(upper, 8));
  }

  function dictionaryMatches(chars, personal, context) {
    const out = [];
    const n = chars.length;
    for (let i = 0; i < n; i++) {
      for (let j = i + 2; j < Math.min(n, i + 26); j++) {
        const token = chars.slice(i, j + 1).join('');
        const low = fold(token);
        const add = (hit, guesses, type, shown) => out.push({ i, j, token, type, guesses: Math.max(1, guesses), word: shown || low, kind: hit.kind });

        if (personal.has(low)) { out.push({ i, j, token, type: 'personal', guesses: 5 * caseVariations(token), word: low }); continue; }

        const direct = lookup(low, context);
        if (direct) add(direct, direct.rank * caseVariations(token), 'dictionary');

        const reversed = Array.from(low).reverse().join('');
        if (token.length >= 4 && reversed !== low) { const r = lookup(reversed, context); if (r) add(r, r.rank * 2, 'reversed', reversed); }

        if (token.length >= 3 && /[@48391!0$57+2]/.test(low) && /[a-z]/.test(low)) {
          const leet = low.replace(/[@48391!0$57+]/g, (c) => LEET[c]);
          if (leet !== low) { const l = lookup(leet, context); if (l) add(l, l.rank * 4 * caseVariations(token), 'leet', leet); }
          for (const table of context === false ? [] : FRANCO) {
            const fr = low.replace(/[7352]/g, (c) => table[c]);
            if (fr !== low && fr.length >= 3) { const f = lookup(fr, context); if (f) add(f, f.rank * 4 * caseVariations(token), 'franco', fr); }
          }
        }

        // Keyboard layout swaps.
        if (context === false) continue;
        if (token.length >= 3 && /^[a-z\[\];',./`]+$/.test(low)) {
          const swapped = fold(Array.from(low, (c) => Q2A[c] || c).join(''));
          const hit = lookup(swapped);
          if (hit && /[\u0600-\u06FF]/.test(swapped)) add(hit, hit.rank * 3, 'layout-ar', swapped);
        } else if (token.length >= 3 && /^[\u0600-\u06FF]+$/.test(low)) {
          let swapped = '';
          for (let k = 0; k < low.length; k++) {
            if (low[k] === 'ل' && low[k + 1] === 'ا') { swapped += 'b'; k++; } else swapped += A2Q[low[k]] || low[k];
          }
          const hit = lookup(swapped);
          if (hit && /^[a-z0-9]+$/.test(swapped)) add(hit, hit.rank * 3, 'layout-en', swapped);
        }
      }
    }
    return out;
  }

  const ROWS = [];
  [].concat(D.layouts.qwertyRows, D.layouts.qwertyCols, D.layouts.arabicRows.map((r) => fold(r)), D.layouts.numpad)
    .forEach((r) => { ROWS.push(r); ROWS.push(Array.from(r).reverse().join('')); });

  const LATIN_ROWS = ROWS.filter((r) => !/[\u0600-\u06FF]/.test(r));

  function keyboardMatches(chars, context) {
    const out = [];
    const low = chars.map((c) => fold(c));
    for (let i = 0; i < low.length; i++) {
      for (let j = i + 3; j < low.length; j++) {
        const token = low.slice(i, j + 1).join('');
        if ((context === false ? LATIN_ROWS : ROWS).some((r) => r.includes(token))) out.push({ i, j, token: chars.slice(i, j + 1).join(''), type: 'keyboard', guesses: 100 * token.length });
      }
    }
    return out;
  }

  const ALPHABETS = ['abcdefghijklmnopqrstuvwxyz', '0123456789', 'ابتثجحخدذرزسشصضطظعغفقكلمنهوي', 'ابجدهوزحطيكلمنسعفصقرشت'];
  function sequenceMatches(chars, context) {
    const out = [];
    const low = chars.map((c) => fold(c));
    for (let i = 0; i < low.length; i++) {
      for (let j = i + 2; j < low.length; j++) {
        const token = low.slice(i, j + 1).join('');
        const found = (context === false ? ALPHABETS.slice(0, 2) : ALPHABETS).some((a) => a.includes(token) || Array.from(a).reverse().join('').includes(token));
        if (!found) break;
        out.push({ i, j, token: chars.slice(i, j + 1).join(''), type: 'sequence', guesses: 20 * token.length });
      }
    }
    return out;
  }

  function repeatMatches(chars, personal, context) {
    const out = [];
    const n = chars.length;
    const memo = new Map();
    for (let i = 0; i < n; i++) {
      for (let len = 1; len <= Math.min(24, Math.floor((n - i) / 2)); len++) {
        const unit = chars.slice(i, i + len).join('');
        if (i >= len && chars.slice(i - len, i).join('') === unit) continue;
        let count = 1;
        while (chars.slice(i + count * len, i + (count + 1) * len).join('') === unit) count++;
        if (count < 2 || len * count < 3) continue;
        if (!memo.has(unit)) memo.set(unit, len === 1 ? Math.log2(poolOf(unit)) : estimate(unit, personal, true, context).bits);
        out.push({ i, j: i + len * count - 1, token: chars.slice(i, i + len * count).join(''), type: 'repeat', guesses: Math.pow(2, memo.get(unit)) * count });
      }
    }
    return out;
  }

  function shapeMatches(text, chars, context) {
    const out = [];
    const ascii = Array.from(chars, (c) => (c.length === 1 ? normalizeArabicChar(c) : c)).join('');
    if (ascii.length !== text.length) return out;
    const scan = (re, type, guesses, test) => {
      let m;
      while ((m = re.exec(ascii))) {
        if (!test || test(m)) out.push({ i: m.index, j: m.index + m[0].length - 1, token: text.slice(m.index, m.index + m[0].length), type, guesses });
        re.lastIndex = m.index + 1;
      }
    };
    if (context !== false) {
    scan(/(?:\+?2)?01[0125]\d{8}/g, 'phone', 4e6);
    scan(/[23]\d{13}/g, 'national-id', 1e7, (m) => { const mm = +m[0].slice(3, 5), dd = +m[0].slice(5, 7); return mm >= 1 && mm <= 12 && dd >= 1 && dd <= 31; });
    }
    scan(/(?:19|20)\d{2}/g, 'year', 120);
    scan(/(?:0?[1-9]|[12]\d|3[01])[-/._]?(?:0[1-9]|1[0-2])[-/._]?(?:19|20)?\d{2}/g, 'date', 4e4, (m) => m[0].length >= 6);
    return out;
  }

  function poolOf(text) {
    let pool = 0;
    if (/[a-z]/.test(text)) pool += 26;
    if (/[A-Z]/.test(text)) pool += 26;
    if (/\p{Nd}/u.test(text)) pool += 10;
    if (/[\x20-\x2F\x3A-\x40\x5B-\x60\x7B-\x7E]/.test(text)) pool += 33;
    if (/[\u0621-\u064A]/.test(text)) pool += 36;
    if (/[^\x00-\x7F\u0600-\u06FF]/u.test(text)) pool += 100;
    return pool || 1;
  }

  function personalTokens(info) {
    const set = new Set();
    if (!info) return set;
    Object.values(info).forEach((value) => {
      String(value || '').split(/[\s,@._-]+/).forEach((part) => {
        const k = fold(clean(part));
        if (k.length >= 3) set.add(k);
        if (/^(19|20)\d{2}$/.test(k)) set.add(k.slice(2) + k.slice(2));
        if (/^\d{10,}$/.test(k)) { set.add(k.slice(-4)); set.add(k.slice(-6)); }
      });
    });
    return set;
  }

  /** Minimum-guess segmentation by dynamic programming (bits, to avoid overflow). */
  function estimate(password, personal, nested, context) {
    const text = clean(password);
    const chars = Array.from(text);
    const n = chars.length;
    if (!n) return { bits: 0, path: [] };
    let matches = dictionaryMatches(chars, personal, context).concat(keyboardMatches(chars, context), sequenceMatches(chars, context), shapeMatches(text, chars, context));
    if (!nested && n <= 128) matches = matches.concat(repeatMatches(chars, personal, context));
    const byEnd = Array.from({ length: n }, () => []);
    matches.forEach((m) => { if (m.j < n) byEnd[m.j].push(m); });
    const perChar = Math.log2(Math.max(10, poolOf(text)));
    const best = new Array(n + 1).fill(Infinity);
    const back = new Array(n + 1).fill(null);
    best[0] = 0;
    for (let k = 1; k <= n; k++) {
      best[k] = best[k - 1] + perChar;
      back[k] = { i: k - 1, j: k - 1, token: chars[k - 1], type: 'random' };
      for (const m of byEnd[k - 1]) {
        const bits = best[m.i] + Math.log2(m.guesses + 1) + (m.i > 0 ? 1 : 0);
        if (bits < best[k]) { best[k] = bits; back[k] = m; }
      }
    }
    const path = [];
    for (let k = n; k > 0; k = back[k].i) path.unshift(back[k]);
    return { bits: best[n], path };
  }

  const SCENARIOS = [
    { id: 'online-limited', rate: 100 / 3600, ar: 'عبر الإنترنت مع حدّ للمحاولات', en: 'Online, rate limited' },
    { id: 'online', rate: 10, ar: 'عبر الإنترنت بلا حدّ', en: 'Online, unthrottled' },
    { id: 'slow', rate: 1e4, ar: 'قاعدة مسروقة بتجزئة بطيئة (Argon2/bcrypt)', en: 'Stolen database, slow hash' },
    { id: 'fast', rate: 1e10, ar: 'قاعدة مسروقة بتجزئة سريعة (GPU)', en: 'Stolen database, fast hash (GPU)' }
  ];

  function formatDuration(seconds, lang) {
    const ar = lang !== 'en';
    if (seconds < 1) return ar ? 'أقل من ثانية' : 'under a second';
    const units = [[31557600 * 100, 'قرن', 'centuries'], [31557600, 'سنة', 'years'], [2629800, 'شهر', 'months'], [86400, 'يوم', 'days'], [3600, 'ساعة', 'hours'], [60, 'دقيقة', 'minutes'], [1, 'ثانية', 'seconds']];
    if (seconds > 31557600 * 1e8) return ar ? 'أطول من مئة مليون سنة' : 'over 100 million years';
    const [size, a, e] = units.find((u) => seconds >= u[0]);
    const v = Math.floor(seconds / size);
    return ar ? `${v.toLocaleString('ar-EG-u-nu-latn')} ${a}` : `${v.toLocaleString('en-US')} ${e}`;
  }

  const LABELS = [[20, 'ضعيفة جداً', 'Very weak'], [40, 'ضعيفة', 'Weak'], [60, 'متوسطة', 'Fair'], [80, 'قوية', 'Strong'], [100, 'قوية جداً', 'Very strong']];
  function label(score, lang) { const row = LABELS.find((r) => score <= r[0]) || LABELS[4]; return lang === 'en' ? row[2] : row[1]; }

  /** The traditional composition rule, kept for comparison and research. */
  function passesComposition(p) { return p.length >= 8 && /[a-z]/.test(p) && /[A-Z]/.test(p) && /\d/.test(p) && /[^A-Za-z0-9]/.test(p); }

  const FINDINGS = {
    common: ['warn', 'من أشهر كلمات المرور المعروفة', 'One of the best-known passwords'],
    dictionary: ['warn', 'كلمة من القاموس', 'Dictionary word'],
    name: ['warn', 'اسم أو كلمة فرانكو شائعة', 'Common name or Franco-Arabic word'],
    arabic: ['warn', 'كلمة أو اسم عربي شائع', 'Common Arabic word or name'],
    reversed: ['warn', 'كلمة معروفة مكتوبة بالعكس', 'Known word written backwards'],
    leet: ['warn', 'استبدال حروف برموز لا يخدع المهاجم', 'Symbol substitution does not fool attackers'],
    franco: ['warn', 'كتابة فرانكو بأرقام (7، 3، 5) متوقعة', 'Predictable Franco-Arabic digits (7, 3, 5)'],
    'layout-ar': ['bad', 'كلمة عربية مكتوبة على لوحة إنجليزية', 'Arabic word typed on an English keyboard'],
    'layout-en': ['bad', 'كلمة إنجليزية مكتوبة على لوحة عربية', 'English word typed on an Arabic keyboard'],
    keyboard: ['bad', 'مفاتيح متجاورة على لوحة المفاتيح', 'Adjacent keys on the keyboard'],
    sequence: ['bad', 'تسلسل متتالٍ', 'Sequential run'],
    repeat: ['bad', 'تكرار', 'Repetition'],
    year: ['warn', 'سنة', 'Year'],
    date: ['warn', 'تاريخ', 'Date'],
    phone: ['bad', 'رقم هاتف محمول', 'Mobile phone number'],
    'national-id': ['bad', 'يشبه الرقم القومي — لا تستخدمه أبداً', 'Looks like a national ID — never use it'],
    personal: ['bad', 'يحتوي على معلومة شخصية عنك', 'Contains your personal information']
  };

  /** options.context === false disables the Arabic-aware layer (research baseline). */
  function analyze(password, info, options) {
    const context = !options || options.context !== false;
    const text = Array.from(clean(password)).slice(0, 128).join('');
    const chars = Array.from(text);
    const personal = personalTokens(info);
    const { bits, path } = estimate(text, personal, false, context);
    const length = chars.length;
    const pool = length ? poolOf(text) : 0;

    const findings = path.filter((m) => m.type !== 'random').map((m) => {
      let type = m.type;
      if (type === 'dictionary') type = m.kind === 'word' ? 'dictionary' : m.kind;
      const meta = FINDINGS[type];
      return { type, i: m.i, j: m.j, token: m.token, word: m.word, severity: meta[0], ar: meta[1], en: meta[2] };
    });

    const sensitive = shapeMatches(text, chars, context).filter((m) => m.type === 'phone' || m.type === 'national-id');
    sensitive.forEach((m) => {
      if (findings.some((f) => f.type === m.type)) return;
      const meta = FINDINGS[m.type];
      findings.push({ type: m.type, i: m.i, j: m.j, token: m.token, severity: meta[0], ar: meta[1], en: meta[2] });
    });

    const whole = findings.length === 1 && findings[0].i === 0 && findings[0].j === length - 1;
    const isCommon = findings.some((f) => f.type === 'common' && f.j - f.i + 1 >= length - 3);
    let score = length ? Math.min(100, Math.round((bits / 80) * 100)) : 0;
    if (isCommon) score = Math.min(score, 10);
    else if (whole) score = Math.min(score, 25);
    if (length && length < 8) score = Math.min(score, 25);
    if (sensitive.length) score = Math.min(score, 30);

    const guesses = Math.pow(2, Math.min(bits, 1000)) / 2;
    const times = SCENARIOS.map((s) => Object.assign({ seconds: guesses / s.rate }, s));

    const tips = [];
    const add = (ar, en) => tips.push({ ar, en });
    const has = (...types) => findings.some((f) => types.includes(f.type));
    if (length < 15) add('اجعلها 15 حرفاً على الأقل — الطول أهم من الرموز.', 'Make it at least 15 characters — length beats symbols.');
    if (has('common', 'dictionary', 'name', 'arabic', 'leet', 'franco', 'reversed')) add('استبدل الكلمة الواحدة بعدة كلمات عشوائية لا رابط بينها.', 'Replace the single word with several unrelated random words.');
    if (has('layout-ar', 'layout-en')) add('تبديل لغة لوحة المفاتيح حيلة معروفة للمهاجمين.', 'Switching keyboard layout is a trick attackers know.');
    if (has('keyboard', 'sequence', 'repeat')) add('تجنّب المسارات على لوحة المفاتيح والتسلسلات والتكرار.', 'Avoid keyboard walks, sequences and repeats.');
    if (has('year', 'date', 'phone', 'national-id', 'personal')) add('احذف التواريخ والأرقام والأسماء المرتبطة بك.', 'Remove dates, numbers and names tied to you.');
    if (length && score > 60) add('لا تعد استخدامها في أي موقع آخر، وفعّل التحقق بخطوتين.', 'Never reuse it elsewhere, and turn on two-step verification.');

    return {
      length, pool, bits: Math.round(bits * 10) / 10,
      theoreticalBits: length ? Math.round(length * Math.log2(pool)) : 0,
      score, isCommon, findings, times, tips,
      classic: {
        length: length >= 15, upper: /[A-Z]/.test(text), lower: /[a-z]/.test(text) || /[\u0621-\u064A]/.test(text),
        number: /\p{Nd}/u.test(text), symbol: /[^\p{L}\p{Nd}]/u.test(text), passes: passesComposition(text)
      }
    };
  }

  return { analyze, label, formatDuration, passesComposition, fold, SCENARIOS, poolOf };
});
