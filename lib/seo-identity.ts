/**
 * طبقة هوية SEO النقية — بلا اعتماد على قاعدة البيانات أو Next.js.
 * تُستخدم في الواجهة العامة وفي سكربتات الإصلاح والمزامنة معًا، حتى لا تختلف
 * القيم الظاهرة في الميتاداتا عن القيم المخزّنة.
 *
 * القاعدة: لا نستبدل أي اسم مخصص سليم. نصحح فقط القيم الفارغة والأسماء القديمة
 * المعروفة، ونطبّع المسافات المتكررة في النصوص التسويقية.
 */

export const CANONICAL_SITE_NAME = 'الظل الراقي للمظلات والسواتر';

/** الاسم القصير المسموح به كـ alternateName عند استخدام الاسم الرسمي الكامل. */
export const CANONICAL_SITE_ALTERNATE_NAME = 'الظل الراقي';

export const CANONICAL_HOME_TITLE =
  'الظل الراقي للمظلات والسواتر في جدة — تركيب احترافي بضمان';

export const CANONICAL_SITE_DESCRIPTION =
  'شركة متخصصة في تركيب المظلات والسواتر في جدة — مظلات سيارات، سواتر حديد وليزر، برجولات، ساندويش بنل. جودة عالية، أسعار منافسة، ضمان وتركيب احترافي.';

/**
 * أسماء ظهرت فعليًا في الإنتاج أو في بيانات قديمة. تُصحح إلى الاسم الرسمي،
 * بينما يبقى أي اسم مخصص آخر كما هو.
 */
export const STALE_SITE_NAME_ALIASES: ReadonlySet<string> = new Set([
  'خبراء السواتر والمظلات',
  'الظل الراقي للمظلات و السواتر',
  'الظل الراقي للمظلات و سواتر',
  'الظل الراقي للمظلات وسواتر',
  'مظلات و سواتر',
  'مظلات وسواتر',
]);

/**
 * عنوان الصفحة الرئيسية المرصود في الإنتاج: دُمج فيه عنوان قسم الخدمات مع
 * وصفه، فظهر بلا اسم العلامة. أي عنوان مخصص آخر يبقى كما هو.
 */
export const STALE_HOME_TITLES: ReadonlySet<string> = new Set([
  'نقدم لكم أفضل الحلول خبراء في تركيب جميع أنواع السواتر والمظلات بأعلى معايير الجودة والاحترافية',
]);

/** يزيل الفراغات المتكررة والمحيطية دون تغيير المعنى أو ترتيب الكلمات. */
export function normalizeSeoText(value: string | null | undefined): string {
  return (value ?? '').replace(/\s+/g, ' ').trim();
}

/** يعيد الاسم الرسمي فقط للقيم الفارغة أو الأسماء القديمة المعروفة. */
export function normalizeBrandName(value: string | null | undefined): string {
  const normalized = normalizeSeoText(value);
  if (!normalized || STALE_SITE_NAME_ALIASES.has(normalized)) return CANONICAL_SITE_NAME;
  return normalized;
}

/** يعيد عنوان SEO الرسمي فقط للقيم الفارغة أو العنوان القديم المرصود. */
export function normalizeHomeTitle(value: string | null | undefined): string {
  const normalized = normalizeSeoText(value);
  if (!normalized || STALE_HOME_TITLES.has(normalized)) return CANONICAL_HOME_TITLE;
  return normalized;
}
