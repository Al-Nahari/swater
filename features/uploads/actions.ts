'use server';

import { requireSession } from '@/lib/auth/guard';
import { uploadImage } from '@/lib/storage/blob';

export type UploadResult = { success: true; url: string } | { success: false; error: string };

export async function uploadImageAction(
  folder: 'services' | 'projects' | 'articles' | 'gallery',
  formData: FormData
): Promise<UploadResult> {
  await requireSession();
  const file = formData.get('file');
  if (!(file instanceof File) || file.size === 0) return { success: false, error: 'لم يتم اختيار ملف' };
  try {
    const { url } = await uploadImage(file, folder);
    return { success: true, url };
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : 'فشل رفع الصورة' };
  }
}
