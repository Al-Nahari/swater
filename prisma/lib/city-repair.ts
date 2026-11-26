/**
 * إصلاح نصوص فقدت اسم المدينة (بسبب "بحث واستبدال" قديم حذف الاسم وترك مسافات مزدوجة).
 * مثال: "مظلات سيارات   |" → "مظلات سيارات جدة |"  و  "ب  —" → "بجدة —".
 * آمن للتشغيل أكثر من مرة (idempotent): لا يغيّر نصًا لا يحتوي مسافات مزدوجة.
 */
const AR = '[\\u0600-\\u06FF]';

export function restoreCity(text: string, city: string): string {
  if (!text || !city) return text;
  let s = text;
  // حرف الجر "ب" الملتصق: "ب  —" => "بجدة —"
  s = s.replace(new RegExp(`(?<!${AR})ب[ \\t]{2,}(?=\\S)`, 'g'), `ب${city} `);
  s = s.replace(new RegExp(`(?<!${AR})ب[ \\t]{2,}$`, 'g'), `ب${city}`);
  // فراغات في وسط النص
  s = s.replace(/([ \t]{2,})(?=\S)/g, (_m, _g, offset: number) => (offset === 0 ? '' : ` ${city} `));
  // فراغات في آخر النص
  s = s.replace(/[ \t]{2,}$/, ` ${city}`);
  // لا مسافة بين المدينة وعلامات الترقيم
  s = s.replace(new RegExp(`${city}[ \\t]+([.،:؟!,])`, 'g'), `${city}$1`);
  // تكرار "جدة في جدة"
  s = s.replaceAll(`${city} في ${city}`, `في ${city}`);
  return s.replace(/^[ \t]+/, '');
}
