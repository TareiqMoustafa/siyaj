'use strict';
/* Reproducible comparison of four acceptance rules on a hand-written synthetic set.
   Run:  node research/experiment.js            (writes research/results.csv)
   All passwords here are invented for the experiment. None belongs to a real person. */
const fs = require('node:fs');
const path = require('node:path');
const engine = require('../js/engine.js');
const data = require('../js/data.js');

// Type Arabic words on a QWERTY layout, the way the "layout swap" habit produces them.
const toKeys = {};
Object.entries(data.layouts.qwertyToArabic).forEach(([key, letter]) => { if (!toKeys[letter]) toKeys[letter] = key; });
const swapped = (word) => Array.from(word.replace(/أ|إ|آ/g, 'ا'), (c) => toKeys[c] || c).join('');

const SETS = [
  { id: 'latin', ar: 'أنماط لاتينية تجتاز القواعد', weak: true, items: ['Password1!', 'Welcome#123', 'Admin@2026', 'P@ssw0rd2025', 'Qwerty123!', 'Summer2024!', 'Iloveyou@1', 'Dragon#2000', 'Football@10', 'Monkey!2019'] },
  { id: 'franco', ar: 'فرانكو (عربيزي)', weak: true, items: ['7abibi2000', '3amr_3ali', 'Ma7moud@99', '5aled2010', '2lby_Ma3ak1', 'Ya7ya#2001', 'Za3tar@123', 'Sa7by_2020', '3omry#2023', 'Mo3taz_1995'] },
  { id: 'layout', ar: 'عربي مكتوب على لوحة إنجليزية', weak: true, items: ['محمد', 'حبيبي', 'مصطفي', 'السلام', 'قمر', 'ياسمين', 'كريم', 'فاطمه', 'الاهلي', 'زمالك'].map((w) => swapped(w) + '123') },
  { id: 'numbers', ar: 'أرقام محمول وأرقام قومية (وهمية)', weak: true, items: ['01012345678', '01199887766', '+201234567890', '01500011122', 'Ahmed01001234567', '29901011234567', '30105152101234', '28812310101010', '01234567890a', 'a01066554433'] },
  { id: 'arabic', ar: 'كلمات وأسماء بالحروف العربية', weak: true, items: ['محمد123', 'حبيبي2020', 'مصطفى@1999', 'الاهلي1907', 'ياقمر2024', 'فاطمة_123', 'مصر2026', 'أحمد٢٠٠١', 'كريم#2000', 'السلامعليكم'] },
  { id: 'random', ar: 'عشوائية قوية', weak: false, items: ['xK9#mQ2vLp8$wZ4nRt6Y', 'T7q!zW2m@Rk9pX4vB8n', 'g4Lr-Vz8%Qn1sH6yWc3D', 'uJ5^bE9tNf2&kP7aMx4R', 'Qd8_wY3hZs6!cV1mLo9T', 'n2F$rK7jXb4@tG8pHq5S', 'Lm6*yC1vDz9#aU3eRw7J', 'e9T+hM4qBn7=kS2fXv5P', 'Wr3?pJ8gAt5~dN1zYc6K', 'b7H;xQ4lEo9)mF2uVi8G'] },
  { id: 'phrase', ar: 'عبارات مرور', weak: false, items: ['قمر-جسر-نسيم-بوصلة-زعتر-مرساة', 'نخلة-مفتاح-سحاب-برتقال-ميزان-قطار', 'violin-comet-harbor-tulip-anchor-mango', 'copper-lantern-meadow-pigeon-saddle-orbit', 'مرجان-فنار-حقيبة-غزال-مطرقة-ثلج'] }
];

const RULES = [
  { id: 'composition', ar: 'قواعد التركيب', accept: (p) => engine.passesComposition(p) },
  { id: 'entropy', ar: 'إنتروبيا نظرية ≥ 60', accept: (p) => Array.from(p).length * Math.log2(engine.poolOf(p)) >= 60 },
  { id: 'generic', ar: 'المحرك دون السياق العربي', accept: (p) => engine.analyze(p, null, { context: false }).score > 60 },
  { id: 'siyaj', ar: 'محرك سِياج', accept: (p) => engine.analyze(p).score > 60 }
];

const mean = (list) => Math.round((list.reduce((a, b) => a + b, 0) / list.length) * 10) / 10;

function run() {
  return SETS.map((set) => ({
    id: set.id, ar: set.ar, weak: set.weak, n: set.items.length,
    errors: Object.fromEntries(RULES.map((r) => [r.id, set.items.filter((p) => r.accept(p) === set.weak).length])),
    meanBits: { generic: mean(set.items.map((p) => engine.analyze(p, null, { context: false }).bits)), siyaj: mean(set.items.map((p) => engine.analyze(p).bits)) },
    missed: set.weak ? set.items.filter((p) => engine.analyze(p).score > 60) : []
  }));
}

if (require.main === module) {
  const rows = run();
  const total = (weak) => rows.filter((r) => r.weak === weak).reduce((s, r) => {
    s.n += r.n; RULES.forEach((x) => { s.errors[x.id] = (s.errors[x.id] || 0) + r.errors[x.id]; }); return s;
  }, { n: 0, errors: {} });
  const print = (label, row) => console.log([label, row.n, ...RULES.map((x) => row.errors[x.id])].join(' | '));
  console.log(['category', 'n', ...RULES.map((x) => x.id)].join(' | '));
  rows.forEach((r) => print(r.id + (r.weak ? ' (weak accepted)' : ' (strong rejected)'), r));
  print('TOTAL weak accepted', total(true));
  print('TOTAL strong rejected', total(false));
  console.log('\nmean estimated bits (generic -> SIYAJ)');
  rows.forEach((r) => console.log(`${r.id}: ${r.meanBits.generic} -> ${r.meanBits.siyaj}`));
  console.log('\nweak passwords SIYAJ still accepted:', rows.flatMap((r) => r.missed).join('  '));
  const csv = ['category,label,expected,n,' + RULES.map((x) => 'errors_' + x.id).concat(['mean_bits_generic', 'mean_bits_siyaj']).join(',')]
    .concat(rows.map((r) => [r.id, r.ar, r.weak ? 'reject' : 'accept', r.n, ...RULES.map((x) => r.errors[x.id]), r.meanBits.generic, r.meanBits.siyaj].join(',')));
  fs.writeFileSync(path.join(__dirname, 'results.csv'), '\uFEFF' + csv.join('\n') + '\n');
}

module.exports = { SETS, RULES, run };
