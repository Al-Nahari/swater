'use server';

import { prisma } from '@/lib/db/prisma';
import { requireAdmin } from '@/lib/auth/guard';
import { revalidateSite } from '@/lib/revalidate';
import { SETTING_KEYS } from '@/lib/site-config';
import type { ActionResult } from '@/features/services/actions';

export async function updateSettings(formData: FormData): Promise<ActionResult> {
  await requireAdmin();

  const siteUrl = String(formData.get('site_url') ?? '').trim();
  if (siteUrl && !/^https?:\/\/[^\s/]+/.test(siteUrl)) {
    return { success: false, error: 'رابط الموقع يجب أن يبدأ بـ https://' };
  }
  for (const key of ['social_instagram', 'social_twitter', 'social_facebook', 'social_tiktok', 'social_snapchat']) {
    const v = String(formData.get(key) ?? '').trim();
    if (v && !/^https?:\/\//.test(v)) return { success: false, error: 'روابط التواصل الاجتماعي يجب أن تبدأ بـ https://' };
  }

  const updates = SETTING_KEYS.filter((key) => formData.has(key)).map((key) => {
    const value = String(formData.get(key)).trim();
    return prisma.siteSetting.upsert({ where: { key }, create: { key, value }, update: { value } });
  });

  await prisma.$transaction(updates);
  revalidateSite();
  return { success: true };
}
