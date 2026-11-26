'use server';

import { prisma } from '@/lib/db/prisma';
import { requireSession } from '@/lib/auth/guard';
import { revalidateSite } from '@/lib/revalidate';
import { uploadImage, deleteImage } from '@/lib/storage/blob';
import type { ActionResult } from '@/features/services/actions';

/** رفع جماعي: عدة صور بنفس النوع والوصف الأساسي، ويمكن تعديل كل صورة لاحقًا */
export async function addGalleryItems(formData: FormData): Promise<ActionResult> {
  await requireSession();

  const files = formData.getAll('files').filter((f): f is File => f instanceof File && f.size > 0);
  const alt = String(formData.get('alt') ?? '').trim();
  const type = String(formData.get('type') ?? '').trim() || 'أعمال متنوعة';
  const serviceId = String(formData.get('serviceId') ?? '') || null;

  if (files.length === 0) return { success: false, error: 'اختر صورة واحدة على الأقل' };
  if (files.length > 20) return { success: false, error: 'الحد الأقصى 20 صورة في المرة الواحدة' };
  if (alt.length < 3) return { success: false, error: 'الوصف (Alt Text) مطلوب — 3 أحرف على الأقل' };

  try {
    const last = await prisma.galleryItem.aggregate({ _max: { order: true } });
    let order = (last._max.order ?? -1) + 1;
    for (const file of files) {
      const uploaded = await uploadImage(file, 'gallery');
      await prisma.galleryItem.create({
        data: { url: uploaded.url, blobId: uploaded.blobId, alt, caption: alt, type, serviceId, order: order++ },
      });
    }
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : 'فشل رفع الصور' };
  }

  revalidateSite();
  return { success: true };
}

export async function updateGalleryItem(id: string, formData: FormData): Promise<ActionResult> {
  await requireSession();
  const alt = String(formData.get('alt') ?? '').trim();
  if (alt.length < 3) return { success: false, error: 'Alt Text مطلوب (3 أحرف على الأقل)' };
  const order = Number(formData.get('order') ?? 0);

  await prisma.galleryItem.update({
    where: { id },
    data: {
      alt,
      caption: String(formData.get('caption') ?? '').trim() || null,
      type: String(formData.get('type') ?? '').trim() || 'أعمال متنوعة',
      serviceId: String(formData.get('serviceId') ?? '') || null,
      order: Number.isFinite(order) ? Math.trunc(order) : 0,
      isActive: formData.get('isActive') === 'on',
    },
  });
  revalidateSite();
  return { success: true };
}

export async function deleteGalleryItem(id: string): Promise<ActionResult> {
  await requireSession();
  const item = await prisma.galleryItem.findUnique({ where: { id } });
  if (!item) return { success: false, error: 'الصورة غير موجودة' };
  await deleteImage(item.url).catch(() => null);
  await prisma.galleryItem.delete({ where: { id } });
  revalidateSite();
  return { success: true };
}
