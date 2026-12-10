# الظل الراقي — موقع المظلات والسواتر

Next.js (App Router) + Prisma + PostgreSQL + Auth.js + Vercel Blob.
**كل محتوى الموقع العام يأتي من قاعدة البيانات** ويُدار من لوحة الإدارة `/admin`.

## التشغيل لأول مرة

```bash
npm install
cp .env.example .env.local          # عبّئ المتغيرات
npm run db:migrate                   # تطبيق ترحيلات Prisma (إنشاء الجداول)
npm run db:seed                      # ترحيل المحتوى الأولي + إنشاء المدير
npm run db:repair-production         # (للقواعد القديمة) معاينة إصلاح البيانات
npm run db:repair-production -- --apply --force-settings  # تطبيق الإصلاح الكامل
npm run dev
```

- `db:seed` آمن للتكرار: لا يكتب فوق تعديلاتك، ويُضيف فقط الناقص (بما في ذلك صور الخدمات والمشاريع والمعرض)، وينسخ صور الخدمات غير الموجودة إلى المعرض، ويعيد ترتيب الصور المرجعية مع إبقاء إضافات لوحة الإدارة بعدها. أي صورة جديدة تُرفع داخل خدمة أو مشروع تُضاف تلقائيًا إلى المعرض أيضًا.
- بيانات البداية في `prisma/seed-data/*.json` (تُستخدم مرة واحدة فقط عند الترحيل؛ الموقع لا يقرأ منها).
- `db:repair-production` يعاين افتراضيًا ولا يكتب شيئًا: يفحص الإعدادات، ويوحّد روابط `-riyadh` القديمة إلى `-Jeddah` مع تحويلات 301، ويضيف الصور الناقصة ويعيد ترتيبها، وينسخ صور الخدمات إلى المعرض، ويعيد اسم المدينة إلى النصوص التي فقدته.
- `--force-settings` يعيد ضبط مفاتيح الإعدادات المرجعية (الاسم، المدينة، الوصف، OG، التحليلات) من `site.json` — استخدمه فقط عند فساد الإعدادات.

### إنشاء أو إعادة تعيين مدير

```bash
npm run db:admin -- --email admin@example.com --password "كلمةمرورقوية123"
```

- يعمل على قاعدة البيانات الحالية، ويحدّث الحساب إذا كان البريد موجودًا.
- كلمة المرور: 10 أحرف على الأقل وتحتوي على حروف وأرقام.
- يمكن تمرير الاسم اختياريًا: `--name "اسم المدير"`.

## قاعدة البيانات والترحيلات

- المخطط في `prisma/schema.prisma`، والترحيلات في `prisma/migrations/`.
- `npm run db:migrate` يطبّق الترحيلات. على قاعدة بيانات قديمة (جداول موجودة بلا سجل ترحيلات) يسجّل الترحيل الأساسي تلقائيًا ثم يطبّق الناقص فقط، دون حذف البيانات.
- `npm run build` — وكذلك النشر على Vercel — يشغّل خطوة الترحيل نفسها قبل `next build`، فلا حاجة لأمر يدوي عند النشر.
- لتعديل المخطط محليًا: عدّل `schema.prisma` ثم `npm run db:migrate:dev`.
- لتخطي الترحيل في بناء لا يصل إلى قاعدة البيانات: `SKIP_DB_MIGRATE=1 npm run build`.

## لوحة الإدارة

| القسم | الوظيفة |
|---|---|
| الخدمات | محتوى كامل، مقال بأقسام، جدول مقارنة، خدمات ذات صلة، صور (رئيسية/ترتيب/Alt)، أسئلة شائعة، سلة محذوفات |
| الأعمال المنفذة / المقالات / التصنيفات | إدارة كاملة مع رفع صور مباشر |
| معرض الأعمال | رفع جماعي، تصنيف، ربط بخدمة، إخفاء/ترتيب |
| محتوى الرئيسية | المميزات، خطوات العمل، شارات الثقة، الإحصائيات، نقاط الهيرو، آراء العملاء |
| إعدادات الموقع | بيانات التواصل، المدن ومناطق الخدمة، السيو، التواصل الاجتماعي، نصوص الأقسام، التحليلات |
| التحويلات | 301 تلقائي عند تغيير slug + إضافة يدوية |
| المستخدمون / حسابي | أدوار (مدير/محرر) وكلمات المرور |

أي حفظ يُحدّث صفحات الموقع فورًا (`revalidatePath`).

## السيو

- `sitemap.xml` يُبنى عند كل طلب من قاعدة البيانات (`force-dynamic` + `revalidate = 0`)، ويستبعد أي رابط معروف أنه يحوّل إلى رابط آخر.
- الخريطة تتضمن **صور الصفحات** (Image Sitemap): صورة الغلاف وصور الخدمة/المشروع والمعرض، مع `lastModified` الحقيقي لكل صفحة من قاعدة البيانات.
- كل حفظ أو نشر من لوحة الإدارة يعيد بناء الصفحات والخريطة فورًا، ثم يرسل إشعار **IndexNow** بعد انتهاء الاستجابة (لا يبطئ الحفظ).
- `robots.txt` يحجب `/admin` و`/api` فقط، ويسمح لـ Googlebot بتحميل ملفات `_next`.
- Schema (LocalBusiness / Service / FAQ / Article / Breadcrumb / ImageGallery) تُبنى من إعدادات الموقع.
- تحويلات 301 تُنشأ تلقائيًا عند تغيير slug، مع تحويلات `-riyadh` القديمة إلى `-Jeddah`.
- Open Graph وTwitter Card لكل صفحة، مع صورة افتراضية محلية `public/og-default.jpg` (1200×630) إذا كانت قيمة `og_image` غير صالحة أو مسار Blob بلا نطاق.
- المدونة الفارغة تُصبح `noindex` تلقائيًا، وتُفتح للفهرسة بعد نشر أول مقال.
- الصور تُقدَّم مباشرة من `/img` و`/newphoto` (وبلوب Vercel) عبر `next/image` بوضع `unoptimized`، مع `Cache-Control` سنة كاملة. السبب: حصة Vercel Hobby (5,000 تحويلة/شهر) لا تكفي 211 صورة × نحو 14 عرضًا × صيغتين، فكانت الصور تعيد `402 Payment Required` وتنكسر بعد كل نشر.
- عند إضافة صور جديدة: `npm run images:optimize` يضغطها ويصغّرها إلى 1600px ويحفظ نسخة أصلية في `.image-backup/`، ثم `npm run seo:images` يتحقق من كل صور الخريطة على النسخة المنشورة ويفشل عند أي `402` أو نوع محتوى غير صالح.

- اسم الموقع والعنوان والوصف تُطبّع عند العرض: الأسماء القديمة المعروفة تُصحح إلى «الظل الراقي للمظلات والسواتر»، والمسافات المتكررة تُزال، دون استبدال أي اسم مخصص سليم.

### تدقيق SEO العام

```bash
npm run seo:verify
```

يفحص `robots.txt` و`sitemap.xml` وكل رابط فيه: الحالة، canonical، `noindex`، العنوان، الوصف، H1، `og:site_name`، `WebSite` JSON-LD، وصور OG/الصور المباشرة. يفشل الأمر عند أي مشكلة داخلية ويطبع الرابط والسبب.

### تدقيق الصور

```bash
SEO_BASE_URL=https://www.shadeksa.com npm run seo:images
```

يفحص كل صورة في صفحات الخريطة ويتأكد أنها تُقدَّم مباشرة (وليست عبر `/_next/image`)، بحالة `200` ونوع محتوى `image/*`. يفشل عند أي `402` أو صورة مكسورة.


لفحص نسخة محلية أثناء التطوير:

```bash
SEO_BASE_URL=http://localhost:3000 SEO_REWRITE_ORIGIN=1 npm run seo:verify
```

`SEO_REWRITE_ORIGIN=1` يحوّل روابط أصل الموقع إلى الخادم المحلي مع إبقاء canonical المتوقع كما هو.

### الفهرسة الآلية — بدون فتح Search Console كل مرة

خط الأنابيب:

1. حفظ المحتوى ← `revalidatePath` يحدّث الصفحات والخريطة.
2. `scheduleIndexNow()` يرسل الروابط المنشورة إلى IndexNow بعد الاستجابة (Bing / Yandex / Seznam / Naver).
3. `vercel.json` يشغّل `/api/seo/indexnow` يوميًا لإرسال ما تغيّر خلال 3 أيام فقط، و`/api/seo/search-console` أسبوعيًا لإعادة إرسال الخريطة.
4. `URL Inspection` متاح عند الطلب عبر المسار أو سطر الأوامر، لعرض حالة الفهرسة دون فتح اللوحة.

> Google لا تدعم IndexNow، ولا يجوز استخدام Google Indexing API لصفحات الخدمات (مخصصة لـ JobPosting/BroadcastEvent فقط). اكتشاف Google يعتمد على الخريطة و`robots.txt` والزحف، مع Search Console API للإرسال والفحص.

**الإعداد لمرة واحدة:**

1. ولّد مفتاح IndexNow وضعه في `INDEXNOW_KEY`:
   ```bash
   node -e "console.log(require('crypto').randomBytes(16).toString('hex'))"
   ```
   يُنشر المفتاح تلقائيًا على `/indexnow-key.txt`.
2. ولّد `CRON_SECRET` لحماية مسارات الأتمتة وVercel Cron:
   ```bash
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```
3. فعّل **Search Console API** و**Site Verification API** في Google Cloud، وأنشئ Service Account، ثم اضبط:
   - `GSC_SERVICE_ACCOUNT_EMAIL`
   - `GSC_PRIVATE_KEY` (المفتاح الخاص كاملًا)
   - `GSC_SITE_URL` (اختياري؛ يُكتشف تلقائيًا من خصائص الحساب، ويفضّل `sc-domain:` ثم بادئة `https://`)

   > لا تُضِف بريد حساب الخدمة من واجهة Search Console؛ الواجهة ترفضه (`email not found`) لأنها تقبل حسابات Google فقط. الحل المدعوم أن يتحقق الحساب من ملكية النطاق بنفسه:
   > 1. `POST https://www.googleapis.com/siteVerification/v1/token` بالجسم `{"verificationMethod":"DNS_TXT","site":{"type":"INET_DOMAIN","identifier":"<domain>"}}`.
   > 2. أضف `token` الناتج كسجل TXT على جذر النطاق.
   > 3. `POST https://www.googleapis.com/siteVerification/v1/webResource?verificationMethod=DNS_TXT` بنفس جسم الموقع.
   > 4. أضف الخاصية: `PUT https://www.googleapis.com/webmasters/v3/sites/sc-domain%3A<domain>`.
   > 5. تحقق: `npm run seo:gsc -- --sites`.
4. أضف المتغيرات في Vercel (Production + Preview) وأعد النشر.

**الأوامر:**

```bash
npm run seo:indexnow                         # إرسال كل روابط الخريطة
npm run seo:indexnow -- --url https://www.shadeksa.com/page
npm run seo:gsc -- --sites                   # الخصائص المتاحة لحساب الخدمة
npm run seo:gsc -- --submit                  # إرسال الخريطة إلى Google
npm run seo:gsc -- --report --limit 20       # تقرير فهرسة
npm run seo:gsc -- --inspect https://www.shadeksa.com/gallery
```

> إذا كان `.env.local` يشير إلى `http://localhost:3000`، تتجاهله الأدوات تلقائيًا وتستخدم النطاق الإنتاجي حتى لا ترسل إشعارات لعنوان محلي. مرّر `--site https://www.shadeksa.com` لتحديد الوجهة صراحة.

**المسارات المحمية (Bearer CRON_SECRET):**

- `GET /api/seo/indexnow` — يوميًا، ما تغيّر خلال 3 أيام. `?all=1` للكل، `?days=7` لتغيير النافذة.
- `GET /api/seo/search-console` — أسبوعيًا، إعادة إرسال الخريطة. `?inspect=1&limit=10` لفحص حالة الفهرسة.

### الأداء (استجابةً لتقرير PageSpeed)

- أُزيلت مكتبة `framer-motion` بالكامل من الواجهة العامة: الهيرو يستخدم CSS فقط، و`ScrollReveal` يستخدم `IntersectionObserver` صغيرًا. أقل JavaScript = TBT أقل.
- عنوان الهيرو (LCP) لم يعد يبدأ بـ `opacity: 0`؛ يُرسم من أول HTML ثم تُحرَّك إزاحته بـ CSS، فلا ينتظر الـ hydration.
- خطوط Cairo أصبحت variable (ملف واحد لكل مجموعة محارف بدل 3 أوزان)، وIBM Plex يُحمَّل بالمجموعات المستخدمة فقط (arabic + latin) بدل كل المجموعات.
- `experimental.inlineCss` يدمج CSS في HTML ويزيل الطلب الحاجب للعرض (تحسين FCP/LCP).
- GTM وgtag وAhrefs تُحمَّل بـ `lazyOnload` بدل `afterInteractive`؛ لا تعطّل الرسم ولا تستهلك TBT مبكرًا.
- التخزين المؤقت للصور سنة كاملة، وتنسيقات AVIF/WebP مفعّلة.

### بعد النشر — Google Search Console (يدويًا عند الحاجة)

بعد النشر، افتح `/admin/settings` واضغط **«تشغيل المزامنة الآن»** مرة واحدة: تضيف الصور الناقصة إلى المعرض، وتعيد ترتيب صور الخدمات والمشاريع، وتصلح نصوص المدينة المكسورة مثل «ب  |» لتصبح «بجدة |». المزامنة آمنة للتكرار ولا تحذف إضافات لوحة الإدارة.

1. أرسل `https://www.shadeksa.com/sitemap.xml` من قسم **Sitemaps** (أو استخدم `npm run seo:gsc -- --submit`).
2. افتح **URL Inspection** للصفحة الرئيسية و`/gallery` وأهم صفحات الخدمات (أو استخدم `npm run seo:gsc -- --report`).
3. راقب **Pages** و**Search appearance** خلال الأيام والأسابيع التالية؛ إعادة الزحف ليست فورية.
4. تحذيرات موارد `doubleclick.net` أو `googleadservices.com` أو Ahrefs في تقرير العرض موارد خارجية محجوبة بسياساتها، وليست فشل فهرسة لصفحات الموقع.

## التحليلات والتحويلات

- الإعدادات تدعم: `google_tag_manager_id` (GTM-…)، `ga4_measurement_id` (G-…)، `google_ads_id` (AW-…)، ومفتاح Ahrefs.
- يتم تحميل GTM بالطريقة الرسمية، وgtag يُحمّل فقط عند وجود معرّف GA4 أو Google Ads صالح.
- `components/ConversionTracker.tsx` يدفع حدث `generate_lead` إلى `dataLayer` عند النقر على الهاتف/الواتساب/البريد أو إرسال نموذج، مع تحديد `lead_type` و`method`.
- لتحويله إلى Conversion في Google Ads: أنشئ Trigger داخل GTM على `generate_lead` ثم اربطه بوسم التحويل.

## النشر والإصلاح على الإنتاج

```bash
# 1) اسحب متغيرات بيئة Vercel (مرة واحدة)
npx vercel env pull .env.production.local

# 2) معاينة الفروق (لا يكتب شيئًا)
npx tsx --env-file=.env.production.local scripts/repair-production.ts

# 3) تطبيق الإصلاح الكامل
npx tsx --env-file=.env.production.local scripts/repair-production.ts --apply --force-settings
```

- بعد الإصلاح، أعد نشر الموقع من Vercel (أو ادفع إلى `main`) لتوليد الصفحات وخريطة الموقع بالروابط الصحيحة.
- بديل من لوحة الإدارة: بعد النشر افتح `/admin/settings` واضغط «تشغيل المزامنة الآن» بحساب `ADMIN` — يطبّق نفس المزامنة الآمنة على قاعدة بيانات الإنتاج (الصور الناقصة + الترتيب + نسخ صور الخدمات إلى المعرض + تصحيح اسم الموقع والمدينة وOG).
- تحقق من `https://www.shadeksa.com/sitemap.xml` أنه يحتوي روابط `-Jeddah` فقط، ومن أن `og:image` يعيد 200.
- `NEXT_PUBLIC_BLOB_HOST` اختياري: يساعد في تحويل مسارات Blob القديمة (بلا نطاق) إلى روابط كاملة بدل الصورة الافتراضية.
