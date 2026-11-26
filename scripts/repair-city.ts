/**
 * يصلح في قاعدة البيانات الحالية النصوص التي فقدت اسم المدينة (مسافات مزدوجة).
 *
 *   npm run db:repair-city            ← معاينة فقط (لا يكتب شيئًا)
 *   npm run db:repair-city -- --apply ← تطبيق التعديلات
 *
 * المدينة تُؤخذ من إعداد "city" (الافتراضي: جدة).
 */
import { PrismaClient, Prisma } from '@prisma/client';
import { restoreCity } from '../prisma/lib/city-repair';

const prisma = new PrismaClient();
const APPLY = process.argv.includes('--apply');

let totalChanged = 0;

function fixString(value: string, city: string): string {
  return restoreCity(value, city);
}

function fixJson(value: Prisma.JsonValue, city: string): Prisma.JsonValue {
  if (typeof value === 'string') return fixString(value, city);
  if (Array.isArray(value)) return value.map((v) => fixJson(v, city));
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value).map(([k, v]) => [k, fixJson(v as Prisma.JsonValue, city)])
    );
  }
  return value;
}

async function run<T extends { id: string }>(
  label: string,
  rows: T[],
  fields: { str?: (keyof T)[]; arr?: (keyof T)[]; json?: (keyof T)[] },
  update: (id: string, data: Record<string, unknown>) => Promise<unknown>,
  city: string
) {
  let changed = 0;
  for (const row of rows) {
    const data: Record<string, unknown> = {};
    for (const f of fields.str ?? []) {
      const v = row[f];
      if (typeof v === 'string') {
        const fixed = fixString(v, city);
        if (fixed !== v) data[f as string] = fixed;
      }
    }
    for (const f of fields.arr ?? []) {
      const v = row[f];
      if (Array.isArray(v)) {
        const fixed = (v as string[]).map((x) => fixString(x, city));
        if (JSON.stringify(fixed) !== JSON.stringify(v)) data[f as string] = fixed;
      }
    }
    for (const f of fields.json ?? []) {
      const v = row[f] as Prisma.JsonValue | null;
      if (v != null) {
        const fixed = fixJson(v, city);
        if (JSON.stringify(fixed) !== JSON.stringify(v)) data[f as string] = fixed as Prisma.InputJsonValue;
      }
    }
    if (Object.keys(data).length === 0) continue;
    changed++;
    if (APPLY) await update(row.id, data);
  }
  totalChanged += changed;
  console.log(`${APPLY ? '✅' : '🔎'} ${label}: ${changed} سجل ${APPLY ? 'تم إصلاحه' : 'يحتاج إصلاحًا'}`);
}

async function main() {
  const cityRow = await prisma.siteSetting.findUnique({ where: { key: 'city' } });
  const city = cityRow?.value?.trim() || 'جدة';
  console.log(`المدينة المستخدمة: ${city} — الوضع: ${APPLY ? 'تطبيق' : 'معاينة'}\n`);

  await run('الخدمات', await prisma.service.findMany(),
    { str: ['title', 'shortTitle', 'description', 'fullDescription', 'coverImageAlt', 'metaTitle', 'metaDescription'],
      arr: ['keywords', 'features', 'regions'], json: ['articleBlocks', 'comparisonTable'] },
    (id, data) => prisma.service.update({ where: { id }, data }), city);
  await run('الأسئلة الشائعة', await prisma.faq.findMany(), { str: ['question', 'answer'] },
    (id, data) => prisma.faq.update({ where: { id }, data }), city);
  await run('صور الخدمات', await prisma.serviceImage.findMany(), { str: ['alt', 'caption'] },
    (id, data) => prisma.serviceImage.update({ where: { id }, data }), city);
  await run('المشاريع', await prisma.project.findMany(),
    { str: ['title', 'summary', 'description', 'region', 'coverImageAlt', 'metaTitle', 'metaDescription'], arr: ['keywords'] },
    (id, data) => prisma.project.update({ where: { id }, data }), city);
  await run('صور المشاريع', await prisma.projectImage.findMany(), { str: ['alt', 'caption'] },
    (id, data) => prisma.projectImage.update({ where: { id }, data }), city);
  await run('الشهادات', await prisma.testimonial.findMany(), { str: ['location', 'text'] },
    (id, data) => prisma.testimonial.update({ where: { id }, data }), city);

  console.log(`\nالإجمالي: ${totalChanged} سجل ${APPLY ? 'تم تحديثه' : 'سيتم تحديثه — أضف --apply للتطبيق'}`);
}

main().catch((e) => { console.error(e); process.exit(1); }).finally(() => prisma.$disconnect());
