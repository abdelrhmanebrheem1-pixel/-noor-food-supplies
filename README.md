# نور للمجمدات والعطارة والمواد الغذائية

## هيكل المشروع
- `src/index.js`: Cloudflare Worker وواجهات API.
- `public/`: ملفات واجهة المتجر ولوحة الإدارة.
- `schema.sql`: جداول D1 والبيانات الأولية.
- `public/pricing.js`: منطق حساب الأسعار والتحقق من الكميات.

## التشغيل محليًا
1. `npm install`
2. انسخ `.dev.vars.example` إلى `.dev.vars` واضبط `ADMIN_PASSWORD` (10 أحرف على الأقل) و`SESSION_SECRET`.
3. `npm run db:local` ثم `npm run dev`.
4. المتجر على الصفحة الرئيسية ولوحة الإدارة على `/admin`.

## النشر على Cloudflare
- المستودع مرتبط بـ Cloudflare Workers Builds، وفرع الإنتاج هو `main`.
- لا يحتاج المشروع إلى أمر Build منفصل؛ أمر النشر هو `npx wrangler deploy` من جذر المستودع.
- قاعدة D1 المرتبطة في `wrangler.toml` اسمها `noor-food-supplies` ومعرّفها مضبوط بالفعل.
- أضف الأسرار `ADMIN_PASSWORD` و`SESSION_SECRET` إلى Worker Secrets؛ لا تضعهما في GitHub.
- لا تعِد تطبيق `schema.sql` على قاعدة الإنتاج لمجرد نشر تحديث للواجهة؛ قاعدة D1 الحالية تحتوي بيانات المتجر.

## ملاحظات مهمة
- الأسعار مخزنة بالقرش والأوزان بالجرام، وحساب إجمالي الطلب يتم على السيرفر.
- صور المنتجات والواجهة تُضغط في المتصفح وتُحفظ داخل D1؛ راقب سعة قاعدة البيانات وحدود الخطة. لا يستخدم المشروع R2.
- "طلباتي" محفوظة على جهاز العميل فقط.
- المنتجات الأولية والأسعار تجريبية ويجب مراجعتها قبل استقبال طلبات حقيقية.


## إنشاء تطبيق Android وملف Google Play AAB
- هوية التطبيق: `com.noor.foodsupplies`، الاسم `نور للمجمدات)، ورقم الإصدار الأول `1.0.0 (versionCode 1)`.
- يستخدم التطبيق واجهة `public/` المضمنة محليًا، ويتصل بواجهة المتجر الحية على `https://noor-food-supplies.mafiareal6.workers.dev`.
- يتطلب اتصال API السماح بأصل Android Capacitor `https://localhost`؛ لذلك يجب نشر تعديل CORS الموجود في `src/index.js` على Cloudflare قبل اختبار التطبيق.
- Google Play build workflow: `.github/workflows/android-aab.yml` (تشغيل يدوي من GitHub Actions).
- أضف Repository Actions secrets التالية: `ANDROID_KEYSTORE_BASE64`, `KEYSTORE_PASSWORD`, `KEY_ALIAS`, `KEY_PASSWORD`. لا تضع ملف المفتاح أو كلمات المرور في ملفات المشروع.
- ينشئ الـworkflow مشروع Android عبر Capacitor 8، ويضبط `minSdk 24` و`targetSdk 36`، ثم يبني AAB موقّعًا ويرفعه كـArtifact باسم `NOOR-GOOGLE-PLAY-AAB`.
- لا تستخدم `schema.sql` على قاعدة الإنتاج عند بناء التطبيق أو نشر تحديثات الواجهة.
