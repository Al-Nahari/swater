/**
 * إصلاح النصوص التي فقدت اسم المدينة (مسافات مزدوجة) في كل جداول المحتوى.
 * مشترك بين `scripts/repair-city.ts` وسكربت إصلاح الإنتاج.
 */
import type { Prisma, PrismaClient } from '@prisma/client';
import { restoreCity } from './city-repair';

function fixJson(value: Prisma.JsonValue, city: string): Prisma.JsonValue {
  if (typeof value === 'string') return restoreCity(value, city);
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
  city: string,
  apply: boolean,
  total: { changed: number }
) {
  let changed = 0;
  for (const row of rows) {
    const data: Record<string, unknown> = {};
    for (const f of fields.str ?? []) {
      const v = row[f];
      if (typeof v === 'string') {
        const fixed = restoreCity(v, city);
        if (fixed !== v) data[f as string] = fixed;
      }
    }
    for (const f of fields.arr ?? []) {
      const v = row[f];
      if (Array.isArray(v)) {
        const fixed = (v as string[]).map((x) => restoreCity(x, city));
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
    if (apply) await update(row.id, data);
  }
  total.changed += changed;
  console.log(`${apply ? '✅' : '🔎'} ${label}: ${changed} سجل ${apply ? 'تم إصلاحه' : 'يحتاج إصلاحًا'}`);
}

export async function repairCityContent(prisma: PrismaClient, city: string, apply: boolean): Promise<number> {
  const total = { changed: 0 };

  await run(
    'الخدمات',
    await prisma.service.findMany(),
    {
      str: ['title', 'shortTitle', 'description', 'fullDescription', 'coverImageAlt', 'metaTitle', 'metaDescription'],
      arr: ['keywords', 'features', 'regions'],
      json: ['articleBlocks', 'comparisonTable'],
    },
    (id, data) => prisma.service.update({ where: { id }, data }),
    city,
    apply,
    total
  );
  await run(
    'الأسئلة الشائعة',
    await prisma.faq.findMany(),
    { str: ['question', 'answer'] },
    (id, data) => prisma.faq.update({ where: { id }, data }),
    city,
    apply,
    total
  );
  await run(
    'صور الخدمات',
    await prisma.serviceImage.findMany(),
    { str: ['alt', 'caption'] },
    (id, data) => prisma.serviceImage.update({ where: { id }, data }),
    city,
    apply,
    total
  );
  await run(
    'المشاريع',
    await prisma.project.findMany(),
    { str: ['title', 'summary', 'description', 'region', 'coverImageAlt', 'metaTitle', 'metaDescription'], arr: ['keywords'] },
    (id, data) => prisma.project.update({ where: { id }, data }),
    city,
    apply,
    total
  );
  await run(
    'صور المشاريع',
    await prisma.projectImage.findMany(),
    { str: ['alt', 'caption'] },
    (id, data) => prisma.projectImage.update({ where: { id }, data }),
    city,
    apply,
    total
  );
  await run(
    'الشهادات',
    await prisma.testimonial.findMany(),
    { str: ['location', 'text'] },
    (id, data) => prisma.testimonial.update({ where: { id }, data }),
    city,
    apply,
    total
  );

  return total.changed;
}
