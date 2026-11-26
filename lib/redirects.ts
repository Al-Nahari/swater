import 'server-only';
import { prisma } from '@/lib/db/prisma';

/**
 * عند تغيير slug ننشئ تحويل 301 من الرابط القديم إلى الجديد حتى لا يضيع ترتيب جوجل أو الروابط المشاركة.
 * @param prefix مثل '' للخدمات، '/gallery' للمشاريع، '/blog' للمقالات
 */
export async function recordSlugChange(prefix: string, oldSlug: string, newSlug: string) {
  if (!oldSlug || oldSlug === newSlug) return;
  const from = `${prefix}/${oldSlug}`;
  const to = `${prefix}/${newSlug}`;

  await prisma.$transaction([
    // لا نريد حلقة: أي تحويل من الرابط الجديد يُحذف
    prisma.redirect.deleteMany({ where: { fromPath: to } }),
    // التحويلات القديمة التي كانت تشير للرابط السابق تشير الآن للجديد مباشرة
    prisma.redirect.updateMany({ where: { toPath: from }, data: { toPath: to } }),
    prisma.redirect.upsert({
      where: { fromPath: from },
      update: { toPath: to, permanent: true },
      create: { fromPath: from, toPath: to, permanent: true },
    }),
  ]);
}
