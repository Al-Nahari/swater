import { revalidatePath } from 'next/cache';
import { scheduleIndexNow } from '@/lib/indexnow-schedule';

/** يُحدّث كل صفحات الموقع العام + لوحة الإدارة بعد أي تعديل (الموقع صغير فالأمر رخيص). */
export function revalidateSite() {
  revalidatePath('/', 'layout');
  // إشعار IndexNow بعد إرسال الاستجابة — لا يؤثر على سرعة الحفظ.
  scheduleIndexNow();
}
