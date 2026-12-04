# تصميم تحسين SEO والفهرسة — الظل الراقي

## النية

إزالة إشارات الزحف والعرض المربكة التي ظهرت في Google Search Console، وتحسين
ظهور الموقع العربي محليًا مع تثبيت الاسم الرسمي: **الظل الراقي للمظلات والسواتر**.

لا يَعِد هذا التصميم بالمركز الأول؛ ترتيب Google يتأثر بالمنافسة والجودة والروابط
والإشارات الخارجية. الهدف هو إزالة العوائق التقنية، توحيد الإشارات، وتحسين قابلية
الفهم والقياس.

## ما نعرفه من التدقيق

- `robots.txt` الخاص بالموقع يسمح بالزحف إلى الموقع ويمنع `/admin/` و`/api/` فقط.
- روابط `sitemap.xml` الحالية تعيد `200` وتملك canonical مطابقًا.
- موارد الإعلانات والتحليلات المحجوبة تأتي من نطاقات خارجية؛ فتحها من
  `robots.txt` الخاص بالموقع غير ممكن وغير مطلوب.
- صور `/_next/image` تعمل، لكنها تُرسل `Content-Disposition: attachment`.
- iframe الخريطة يبدأ من `maps.google.com` ويعيد توجيهًا خارجيًا، وهو مصدر خطأ
  rendering في تقرير Google.
- الإنتاج كان يعرض أسماء وعنوانًا قديمًا بدل الاسم الرسمي، ما يضعف Site Name
  وTitle Link.

## الأهداف

1. جعل الصور المحسّنة قابلة للعرض مباشرة لمحركات البحث والمتصفحات.
2. إزالة مصدر redirect الخارجي من تضمين الخريطة مع الحفاظ على رابط مفيد للمستخدم.
3. تثبيت الاسم الرسمي في الإعدادات الفعّالة، العنوان، Open Graph، و`WebSite` JSON-LD.
4. الحفاظ على canonical مطلق، sitemap نظيف، status codes صحيحة، و`index,follow`.
5. تطبيع المسافات والنصوص التي تظهر في snippets دون استبدال قيم مخصصة سليمة.
6. توفير فحوص قابلة لإعادة التشغيل قبل النشر وبعده.

## خارج النطاق

- لا يتم فتح نطاقات `doubleclick.net` أو `googleadservices.com` أو Ahrefs؛ هذه
  موارد خارجية وليست صفحات الموقع.
- لا يتم استخدام حشو الكلمات المفتاحية أو روابط مدفوعة أو أساليب مخالفة.
- لا يتم وعد المستخدم بترتيب محدد.
- لا يتم طلب بيانات دخول Search Console؛ طلبات الفهرسة النهائية ينفذها مالك
  الخاصية من حسابه.

## البدائل

### أ. تشغيل Search Console فقط

إرسال sitemap وطلب إعادة الفهرسة دون تعديل الكود. أسرع، لكنه يترك أخطاء الصور
والخريطة وهوية metadata قابلة للعودة.

### ب. إصلاح موارد العرض فقط

تعديل الصور والخريطة مع إبقاء metadata كما هي. يعالج جزءًا من التقرير لكنه لا
يحل اختلاف Site Name والعنوان الظاهر في الإنتاج.

### ج. الإصلاح الكامل — المختار

تنفيذ ب، مع تطبيع الهوية والعناوين وإضافة إشارات `WebSite` واضحة، ثم اختبار تقني
شامل وتعليمات إعادة الفهرسة. هذا يطابق الهدف المعلن ويمنع عودة الأسماء القديمة.

## التصميم المختار

### طبقة الصور

- ضبط `images.contentDispositionType` إلى `inline` في إعداد Next.js.
- إبقاء `remotePatterns` محددة لنطاق Vercel Blob.
- اختبار الصور الأصلية و`/_next/image` عبر `200` و`Content-Type` صور.

### طبقة الخريطة

- إزالة iframe الذي يعتمد على `maps.google.com/maps?...&output=embed`.
- عرض بطاقة/رابط Google Maps باستخدام Search URL مستقرة (`api=1` و`query`).
- عدم إضافة Google Maps API key أو خدمة خارجية جديدة.

### طبقة الهوية والـ metadata

- اعتبار aliases المعروفة القديمة قيمًا stale فقط، مع إبقاء أي اسم مخصص آخر كما هو.
- استخدام الاسم الرسمي عند غياب الاسم أو وجود alias قديم.
- تطبيع whitespace في title/description/OG دون تغيير المعنى.
- إضافة `alternateName` اختياري ومتماسك في `WebSite` JSON-LD.
- إبقاء canonical مطلقًا ومتطابقًا مع URL الصفحة.

### طبقة الزحف

- إبقاء `/admin/` و`/api/` محجوبين فقط.
- إبقاء sitemap مقتصرًا على الصفحات العامة المنشورة وغير المحوّلة.
- التحقق من عدم وجود `noindex` أو redirect داخل sitemap.

## التحقق والقياس

### قبل الإطلاق

- `npm run typecheck`
- `npm run lint`
- `npm run build`
- اختبار محلي للصفحة الرئيسية، المعرض، الخدمة، `robots.txt`، و`sitemap.xml`.
- فحص كل URL في sitemap: status، canonical، title، robots، وJSON-LD.

### بعد الإطلاق

- فحص `robots.txt` و`sitemap.xml` مباشرة.
- استخدام URL Inspection للصفحة الرئيسية، `/gallery`، وأهم صفحات الخدمات.
- إعادة إرسال sitemap وطلب الفهرسة للصفحات المتغيرة فقط.
- متابعة تقرير Pages وSearch appearance بعد دورة الزحف؛ Google يذكر أن إعادة
  الزحف والمعالجة قد تستغرق من أيام إلى أسابيع.

## المصادر

- Google: https://developers.google.com/search/docs/appearance/title-link
- Google: https://developers.google.com/search/docs/appearance/site-names
- Google: https://developers.google.com/search/docs/crawling-indexing/robots/intro
- Google: https://developers.google.com/search/docs/crawling-indexing/ask-google-to-recrawl
- Next.js: https://nextjs.org/docs/app/api-reference/components/image#contentdispositiontype
