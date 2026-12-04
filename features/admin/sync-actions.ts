'use server';

import { prisma } from '@/lib/db/prisma';
import { requireAdmin } from '@/lib/auth/guard';
import { revalidateSite } from '@/lib/revalidate';
import { syncSeedContent } from '@/prisma/seed-lib';

export type SyncContentResult =
  | { success: true; message: string }
  | { success: false; error: string };

/**
 * مزامنة آمنة وقابلة للتكرار من لوحة الإدارة:
 * تضيف الصور الناقصة في المعرض والخدمات والمشاريع، تعيد ترتيب الصور
 * المرجعية، وتصحح اسم الموقع/المدينة/صورة المشاركة إن كانت قديمة.
 */
export async function syncContentAction(): Promise<SyncContentResult> {
  await requireAdmin();

  try {
    const result = await syncSeedContent(prisma);
    revalidateSite();

    const parts = [
      `${result.gallery.added} صورة معرض جديدة`,
      `${result.gallery.mirrored} صورة خدمة أضيفت للمعرض`,
      `${result.services.imagesAdded} صورة خدمة`,
      `${result.projects.imagesAdded} صورة مشروع`,
      `${result.gallery.reordered + result.services.imagesReordered + result.projects.imagesReordered} صورة أُعيد ترتيبها`,
    ];
    if (result.identity.length > 0) parts.push(`${result.identity.length} إعداد هوية مصحح`);
    if (result.cityContent > 0) parts.push(`${result.cityContent} نص أُصلح فيه اسم المدينة`);

    return { success: true, message: `تمت المزامنة: ${parts.join('، ')}.` };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'تعذرت المزامنة. حاول مرة أخرى.',
    };
  }
}
