'use server';

import { prisma } from '@/lib/db/prisma';
import { requireAdmin } from '@/lib/auth/guard';
import type { ActionResult } from '@/features/services/actions';

const isPath = (v: string) => v.startsWith('/') && !v.startsWith('//') && !/\s/.test(v);

export async function createRedirect(formData: FormData): Promise<ActionResult> {
  await requireAdmin();
  const fromPath = String(formData.get('fromPath') ?? '').trim();
  const toPath = String(formData.get('toPath') ?? '').trim();
  const permanent = formData.get('permanent') !== 'off';

  if (!isPath(fromPath) || !isPath(toPath)) return { success: false, error: 'المسارات يجب أن تبدأ بـ / ولا تحتوي مسافات' };
  if (fromPath === toPath) return { success: false, error: 'المسار المصدر والهدف متطابقان' };
  if (fromPath.startsWith('/admin')) return { success: false, error: 'لا يمكن إنشاء تحويل لمسارات الإدارة' };

  await prisma.redirect.upsert({
    where: { fromPath },
    update: { toPath, permanent },
    create: { fromPath, toPath, permanent },
  });
  return { success: true };
}

export async function deleteRedirect(id: string): Promise<ActionResult> {
  await requireAdmin();
  await prisma.redirect.delete({ where: { id } });
  return { success: true };
}
