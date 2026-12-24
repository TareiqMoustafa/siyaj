# النشر

## 1. الموقع
1. أنشئ مستودعاً فارغاً على GitHub باسم `siyaj` وارفع محتويات هذا المجلد إليه.
2. في Vercel: **Add New → Project** واختر المستودع. Framework: Other، دون أمر بناء.
3. بعد النشر افتح الرابط وتأكد أن الصفحات تعمل.

من الطرفية:
```bash
git init && git add . && git commit -m "SIYAJ 5.0.0"
git branch -M main
git remote add origin https://github.com/<اسمك>/siyaj.git
git push -u origin main
```

## 2. الخادم الوسيط (اختياري)
اتبع `README.md` داخل مشروع `siyaj-proxy`، ثم ضع رابطه في `config.js`:
```js
window.SIYAJ_CONFIG = { proxyUrl: 'https://siyaj-proxy.vercel.app' };
```

## 3. بعد النشر
- في `index.html` و`vercel.json` استبدل `https://*.vercel.app` برابط الوسيط الفعلي.
- لنطاق مخصص للوسيط أضفه إلى `connect-src`.
- عند أي تعديل غيّر رقم `CACHE` في `sw.js` ليصل التحديث للمثبّتين.

## قبل العرض أمام اللجنة
- جرّب **العرض التقديمي السريع** من الصفحة الرئيسية.
- فحص التسريبات يحتاج إنترنت؛ نزّل فهرس التسريبات مسبقاً.
- الخدمة المجانية لفحص البريد محدودة بعدد طلبات في الساعة، فلا تستهلكها قبل العرض.
