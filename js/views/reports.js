/* SIYAJ — progress, engine comparison and unified report (never contains passwords) */
(function (S) {
  'use strict';
  const { h, s } = S;

  // Synthetic benchmark set: predictable passwords that satisfy classic composition rules, plus strong ones.
  const BENCH = [['Password1!', true], ['Summer2024!', true], ['Ahmed@1990', true], ['Mostafa_2003!', true], ['Qwerty123!', true], ['P@ssw0rd2025', true], ['Cairo@12345', true], ['Mohamed#2000', true], ['Aa123456!', true], ['Zamalek@1911', true], ['Admin@2026', true], ['Welcome#123', true], ['قمر-جسر-نسيم-بوصلة-زعتر-مرساة', false], ['xK9#mQ2vLp8$wZ4nRt6Y', false], ['violin-comet-harbor-tulip-anchor-mango', false], ['T7q!zW2m@Rk9pX4vB8n', false]];

  S.benchmark = function () {
    const rows = BENCH.map(([value, predictable]) => ({ predictable, composition: S.engine.passesComposition(value), siyaj: S.engine.analyze(value).score > 60 }));
    const weak = rows.filter((r) => r.predictable), strong = rows.filter((r) => !r.predictable);
    const t = performance.now();
    for (let i = 0; i < 20; i++) BENCH.forEach(([v]) => S.engine.analyze(v));
    return {
      weak: weak.length, strong: strong.length,
      compositionFooled: weak.filter((r) => r.composition).length, siyajFooled: weak.filter((r) => r.siyaj).length,
      compositionRejectsStrong: strong.filter((r) => !r.composition).length, siyajRejectsStrong: strong.filter((r) => !r.siyaj).length,
      msPerCheck: (performance.now() - t) / (20 * BENCH.length)
    };
  };

  function historyChart(list) {
    const points = list.slice().reverse();
    const W = 640, H = 180, step = points.length > 1 ? (W - 30) / (points.length - 1) : 0;
    const xy = points.map((p, i) => [15 + i * step, H - 15 - (p.score / 100) * (H - 30)]);
    return h('div.chart', s('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': S.L('تطور الدرجات', 'Score history') },
      s('polyline', { class: 'line', points: xy.map((p) => p.join(',')).join(' ') }), xy.map(([x, y], i) => s('circle', { class: 'dot', cx: x, cy: y, r: 4 }, s('title', null, String(points[i].score))))));
  }

  function collect() {
    const posture = S.posture(), vault = S.session.vault;
    return {
      product: 'SIYAJ', version: S.VERSION, developer: 'Tareiq Moustafa', generated: new Date().toISOString(),
      securityIndex: posture.score,
      components: posture.parts.map((p) => ({ id: p.id, score: p.score })),
      vault: vault ? { accounts: vault.entries.length, health: S.vaultcore.health(vault.result), reused: vault.result.items.filter((i) => i.reused).length, weak: vault.result.items.filter((i) => i.score <= 40).length, leaked: vault.leakDone ? vault.result.items.filter((i) => i.leaked).length : null, demo: vault.demo } : null,
      hardening: { profile: S.store.get('profile', 'personal'), score: S.store.get('hardenScore', null) },
      training: { phishingBest: S.store.get('best.phish', null), quizBest: S.store.get('best.quiz', null) }
    };
  }

  function reportNode(data) {
    const L = S.L, row = (k, v) => h('tr', h('th', k), h('td', v === null || v === undefined ? L('لم يُقَس', 'not measured') : String(v)));
    return h('article', h('h1', L('تقرير الوضع الأمني — سِياج', 'SIYAJ security posture report')), h('p', new Date(data.generated).toLocaleString(S.locale())),
      h('table', h('tbody', row(L('مؤشر الأمان', 'Security index'), data.securityIndex), row(L('حسابات مفحوصة', 'Accounts audited'), data.vault && data.vault.accounts), row(L('صحة الخزنة', 'Vault health'), data.vault && data.vault.health), row(L('كلمات مكررة', 'Reused'), data.vault && data.vault.reused), row(L('ضعيفة', 'Weak'), data.vault && data.vault.weak), row(L('مسرّبة', 'Leaked'), data.vault && data.vault.leaked), row(L('تحصين الحسابات', 'Hardening'), data.hardening.score), row(L('أفضل نتيجة في التصيّد (من 10)', 'Best phishing score (of 10)'), data.training.phishingBest), row(L('أفضل نتيجة في الاختبار (من 8)', 'Best quiz score (of 8)'), data.training.quizBest))),
      h('p', L('لا يحتوي هذا التقرير أي كلمة مرور. تطوير: طارق مصطفى.', 'Contains no passwords. Developed by Tareiq Moustafa.')));
  }

  S.view('reports', {
    title: ['التقارير', 'Reports'], icon: 'chart', group: 'org',
    render(el) {
      const L = S.L, history = S.store.get('history', []), data = collect(), bench = h('div.stack');
      const run = () => {
        const b = S.benchmark();
        S.fill(bench, h('table', h('thead', h('tr', h('th', L('المقياس', 'Measure')), h('th', L('القواعد التقليدية', 'Classic rules')), h('th', L('محرك سِياج', 'SIYAJ engine')))), h('tbody',
          h('tr', h('td', L(`كلمات متوقعة قُبلت (من ${b.weak})`, `Predictable accepted (of ${b.weak})`)), h('td.bad', S.num(b.compositionFooled)), h('td.good', S.num(b.siyajFooled))),
          h('tr', h('td', L(`كلمات قوية رُفضت (من ${b.strong})`, `Strong rejected (of ${b.strong})`)), h('td', S.num(b.compositionRejectsStrong)), h('td', S.num(b.siyajRejectsStrong))))),
          h('p.muted', L(`متوسط زمن التحليل على هذا الجهاز: ${b.msPerCheck.toFixed(2)} مللي ثانية. العينة صغيرة ومصنوعة للعرض، وليست دراسة إحصائية.`, `Average analysis time here: ${b.msPerCheck.toFixed(2)} ms. A small hand-made sample, not a statistical study.`)));
      };
      S.add(el,
        S.ui.head(L('التقارير والتحليلات', 'Reports and analytics'), L('ملخص قابل للطباعة والمشاركة دون أي سر.', 'A printable summary with no secrets in it.')),
        S.ui.card(L('التقرير الموحّد', 'Unified report'), reportNode(data), h('div.row', S.ui.btn(L('اطبع / احفظ PDF', 'Print / save PDF'), () => S.print(reportNode(collect())), 'primary'), S.ui.btn('JSON', () => S.download('siyaj-report.json', JSON.stringify(collect(), null, 2))))),
        S.ui.card(L('تطورك (درجات فقط)', 'Your progress (scores only)'), history.length ? [historyChart(history), h('div.row', S.ui.btn(L('تصدير السجل', 'Export history'), () => S.download('siyaj-history.txt', history.map((r) => `${new Date(r.time).toISOString()}\t${r.score}\t${r.length}`).join('\n'), 'text/plain')), S.ui.btn(L('مسح السجل', 'Clear history'), () => { S.store.remove('history'); S.renderRoute(); }))] : S.ui.empty(L('لا سجل بعد.', 'No history yet.'))),
        S.ui.card(L('مقارنة المحرك بالقواعد التقليدية', 'Engine versus classic rules'), h('p', L('تجربة تُنفَّذ الآن على جهازك.', 'An experiment run now on your device.')), S.ui.btn(L('شغّل المقارنة', 'Run comparison'), run), bench));
    }
  });
})(window.S);
