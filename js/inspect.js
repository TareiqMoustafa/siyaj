/* SIYAJ — local heuristics for scam messages and suspicious links. Nothing is sent anywhere. */
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) module.exports = factory();
  else root.inspect = factory();
})(typeof window !== 'undefined' ? (window.S = window.S || {}) : {}, function () {
  'use strict';

  const SHORTENERS = /^(bit\.ly|tinyurl\.com|t\.co|goo\.gl|cutt\.ly|is\.gd|rb\.gy|ow\.ly|rebrand\.ly|shorturl\.at|t\.ly|s\.id|tiny\.cc|linktr\.ee)$/;
  const ODD_TLD = /\.(zip|mov|top|xyz|click|link|tk|ml|ga|cf|gq|icu|buzz|rest|cam|monster|live|shop|win|loan|work)$/;
  const BRANDS = ['paypal', 'facebook', 'instagram', 'whatsapp', 'google', 'microsoft', 'apple', 'amazon', 'netflix', 'instapay', 'vodafone', 'orange', 'etisalat', 'fawry', 'valu', 'nbe', 'banquemisr', 'cib', 'telegram', 'tiktok'];
  const BAIT = /(login|signin|verify|verification|secure|account|update|confirm|wallet|gift|prize|free|bonus|reward|unlock)/;
  const SECOND_LEVEL = /^(com|net|org|gov|edu|co|ac)$/;

  function registrable(host) {
    const parts = host.split('.');
    if (parts.length <= 2) return host;
    return SECOND_LEVEL.test(parts[parts.length - 2]) ? parts.slice(-3).join('.') : parts.slice(-2).join('.');
  }

  function link(input) {
    const raw = String(input || '').trim();
    if (!raw) return null;
    let url;
    try { url = new URL(/^[a-z][a-z0-9+.-]*:/i.test(raw) ? raw : 'https://' + raw); } catch (_) { return { error: true }; }
    const reasons = [];
    const add = (weight, ar, en) => reasons.push({ weight, ar, en });
    if (!/^https?:$/.test(url.protocol)) add(70, 'ليس رابط ويب عادياً — لا تفتحه.', 'Not a normal web link — do not open it.');
    const host = url.hostname.toLowerCase();
    const domain = registrable(host);
    const typedHost = raw.replace(/^[a-z]+:\/\//i, '').split(/[/?#]/)[0].split('@').pop().split(':')[0];
    if (url.protocol === 'http:') add(20, 'الاتصال غير مشفّر (http).', 'Unencrypted connection (http).');
    if (url.username || url.password) add(45, 'علامة @ تخفي الوجهة الحقيقية.', 'An @ sign hides the real destination.');
    if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.startsWith('[')) add(40, 'عنوان رقمي بدل اسم موقع.', 'A numeric address instead of a site name.');
    if (host.includes('xn--')) add(45, 'اسم النطاق يحتوي حروفاً غير لاتينية قد تقلّد موقعاً آخر (Punycode).', 'Domain uses non-Latin look-alike characters (Punycode).');
    if (/[^\x00-\x7F]/.test(typedHost) && /[a-z]/i.test(typedHost)) add(40, 'خليط من أبجديتين في اسم الموقع.', 'Mixed alphabets in the site name.');
    if (SHORTENERS.test(host)) add(30, 'رابط مختصر يخفي الوجهة.', 'A shortened link hides the destination.');
    if (ODD_TLD.test(host)) add(20, 'امتداد نطاق يكثر استغلاله.', 'A domain ending often abused.');
    if (host.split('.').length > 4) add(20, 'نطاقات فرعية كثيرة بشكل مريب.', 'Suspiciously many subdomains.');
    if ((domain.match(/-/g) || []).length >= 2) add(15, 'شرطات متعددة في النطاق.', 'Several hyphens in the domain.');
    const digitSwapped = domain.replace(/0/g, 'o').replace(/1/g, 'l').replace(/3/g, 'e').replace(/5/g, 's').replace(/rn/g, 'm').replace(/vv/g, 'w');
    for (const brand of BRANDS) {
      const official = domain.split('.')[0] === brand;
      if (official) continue;
      if (host.includes(brand)) { add(35, `يذكر «${brand}» لكن النطاق الفعلي هو ${domain}.`, `Mentions "${brand}" but the real domain is ${domain}.`); break; }
      if (digitSwapped.includes(brand)) { add(45, `النطاق يقلّد «${brand}» بحروف متشابهة.`, `Domain imitates "${brand}" with look-alike characters.`); break; }
    }
    if (BAIT.test(host)) add(15, 'كلمات استدراج في اسم الموقع.', 'Bait words in the site name.');
    if (/\.(apk|exe|scr|msi|bat|cmd)($|\?)/i.test(url.pathname)) add(45, 'الرابط ينزّل برنامجاً.', 'The link downloads a program.');
    if (raw.length > 120) add(8, 'رابط طويل جداً.', 'Very long link.');
    const risk = Math.min(100, reasons.reduce((s, r) => s + r.weight, 0));
    return { risk, host, domain, reasons };
  }

  const RULES = [
    { id: 'code', weight: 45, re: /(كود|رمز)\s*(التحقق|التأكيد|اللي وصلك|الذي وصلك|من\s*\d)|ابعت(لي)?\s*(ال)?(كود|رمز)|otp|verification code|send (me )?the code/i, ar: 'يطلب رمز التحقق — لا تشاركه مع أي أحد.', en: 'Asks for a verification code — never share it.' },
    { id: 'secret', weight: 40, re: /(كلمة\s*(السر|المرور)|الرقم\s*السري|رقم\s*(البطاقة|الفيزا|القومي)|cvv|password|card number|pin code|\bpin\b)/i, ar: 'يذكر بيانات سرية لا تطلبها جهة رسمية برسالة.', en: 'Mentions secrets no official body asks for by message.' },
    { id: 'urgent', weight: 20, re: /(عاجل|فور[اًا]|الآن|حالا|خلال\s*\d+\s*(ساعة|دقيقة)|آخر فرصة|urgent|immediately|within \d+ (hours|minutes)|last chance)/i, ar: 'ضغط واستعجال لمنعك من التفكير.', en: 'Urgency meant to stop you thinking.' },
    { id: 'threat', weight: 25, re: /(سيتم\s*(إيقاف|ايقاف|حظر|غلق|تعليق)|هيتقفل|هيتوقف|إغلاق حسابك|suspended|will be (closed|blocked)|legal action)/i, ar: 'تهديد بإيقاف حساب أو خدمة.', en: 'Threatens to close an account or service.' },
    { id: 'prize', weight: 30, re: /(مبروك|كسبت|ربحت|فزت|جائزة|هدية مجانية|منحة|دعم مالي|you (have )?won|prize|free gift|lottery)/i, ar: 'وعد بمكسب أو جائزة بلا سبب.', en: 'Promises an unexplained reward.' },
    { id: 'transfer', weight: 30, re: /(حول(ت|تلك)?\s*(لك|لي|فلوس)?.{0,20}(بالغلط|بالخطأ)|(بالغلط|بالخطأ).{0,30}(رجع|ابعت)|فودافون كاش|انستا\s*باي|instapay|vodafone cash|wire transfer)/i, ar: 'تحويل أموال — تحقّق من رصيدك من التطبيق الرسمي لا من الرسالة.', en: 'Money transfer — check your balance in the official app, not the message.' },
    { id: 'job', weight: 25, re: /(وظيفة|شغل)\s*(من البيت|أونلاين|اونلاين).{0,60}(يوميا|يومياً|دولار|جنيه)|رسوم\s*(تسجيل|اشتراك)|work from home.{0,40}(daily|per day)|registration fee/i, ar: 'عرض عمل بربح سهل أو رسوم مقدمة.', en: 'Easy-money job offer or upfront fee.' },
    { id: 'family', weight: 25, re: /(أنا|انا).{0,25}(رقمي الجديد|غيرت رقمي)|(محتاج|عايز)\s*فلوس.{0,30}(ضروري|دلوقتي)|new number.{0,30}send money/i, ar: 'انتحال صفة قريب أو صديق — اتصل به على رقمه القديم.', en: 'Posing as a relative or friend — call their old number.' }
  ];

  function message(text) {
    const value = String(text || '').trim();
    if (!value) return null;
    const reasons = RULES.filter((r) => r.re.test(value)).map((r) => ({ id: r.id, weight: r.weight, ar: r.ar, en: r.en }));
    const links = (value.match(/\b(?:https?:\/\/|www\.)[^\s<>"]+|\b[a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:com|net|org|xyz|top|click|link|ly|me|info|shop|live|tk)\b[^\s<>"]*/gi) || []).slice(0, 5).map((l) => Object.assign({ text: l }, link(l)));
    if (links.length) reasons.push({ id: 'link', weight: 15, ar: 'يحتوي رابطاً.', en: 'Contains a link.' });
    const risk = Math.min(100, reasons.reduce((s, r) => s + r.weight, 0) + (links.length ? Math.round(Math.max(0, ...links.map((l) => l.risk || 0)) / 2) : 0));
    return { risk, reasons, links };
  }

  return { link, message };
});
