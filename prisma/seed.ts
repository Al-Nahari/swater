/**
 * Seed — يرحّل المحتوى الأولي (من prisma/seed-data/*.json) إلى قاعدة البيانات.
 *
 * - آمن للتشغيل أكثر من مرة: لا يكتب فوق أي شيء عدّلته من لوحة الإدارة.
 * - الإعدادات: تُضاف المفاتيح الناقصة فقط.
 * - الجداول (المميزات، الشهادات، المعرض...): تُملأ فقط إن كانت فارغة.
 * - الخدمات/المشاريع/المعرض: تُضاف الصور الناقصة بحسب الرابط.
 */
import { PrismaClient } from '@prisma/client';
import { runSeed } from './seed-lib';

const prisma = new PrismaClient();

runSeed(prisma)
  .catch((error) => {
    console.error('❌ فشل تشغيل Seed:', error);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
