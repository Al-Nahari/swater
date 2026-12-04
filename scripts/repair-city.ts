/**
 * يصلح في قاعدة البيانات الحالية النصوص التي فقدت اسم المدينة (مسافات مزدوجة).
 *
 *   npm run db:repair-city            ← معاينة فقط (لا يكتب شيئًا)
 *   npm run db:repair-city -- --apply ← تطبيق التعديلات
 *
 * المدينة تُؤخذ من إعداد "city" (الافتراضي: جدة).
 */
import { PrismaClient } from '@prisma/client';
import { repairCityContent } from '../prisma/lib/repair-content';

const prisma = new PrismaClient();
const APPLY = process.argv.includes('--apply');

async function main() {
  const cityRow = await prisma.siteSetting.findUnique({ where: { key: 'city' } });
  const city = cityRow?.value?.trim() || 'جدة';
  console.log(`المدينة المستخدمة: ${city} — الوضع: ${APPLY ? 'تطبيق' : 'معاينة'}\n`);

  const total = await repairCityContent(prisma, city, APPLY);
  console.log(`\nالإجمالي: ${total} سجل ${APPLY ? 'تم تحديثه' : 'سيتم تحديثه — أضف --apply للتطبيق'}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
