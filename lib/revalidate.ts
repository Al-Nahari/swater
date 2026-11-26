import { revalidatePath } from 'next/cache';

/** يُحدّث كل صفحات الموقع العام + لوحة الإدارة بعد أي تعديل (الموقع صغير فالأمر رخيص). */
export function revalidateSite() {
  revalidatePath('/', 'layout');
}
