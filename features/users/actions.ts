'use server';

import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { prisma } from '@/lib/db/prisma';
import { requireAdmin, requireSession } from '@/lib/auth/guard';
import type { ActionResult } from '@/features/services/actions';

const passwordSchema = z
  .string()
  .min(10, 'كلمة المرور يجب ألا تقل عن 10 أحرف')
  .regex(/[A-Za-z]/, 'يجب أن تحتوي كلمة المرور على حروف')
  .regex(/\d/, 'يجب أن تحتوي كلمة المرور على أرقام');

const createSchema = z.object({
  name: z.string().min(2, 'الاسم قصير جدًا'),
  email: z.string().email('البريد الإلكتروني غير صالح').transform((v) => v.toLowerCase()),
  password: passwordSchema,
  role: z.enum(['ADMIN', 'EDITOR']),
});

export async function createUser(formData: FormData): Promise<ActionResult> {
  await requireAdmin();
  const parsed = createSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) return { success: false, error: parsed.error.issues[0]?.message ?? 'بيانات غير صالحة' };

  if (await prisma.user.findUnique({ where: { email: parsed.data.email } })) {
    return { success: false, error: 'هذا البريد مستخدم بالفعل' };
  }
  const { password, ...rest } = parsed.data;
  await prisma.user.create({ data: { ...rest, passwordHash: await bcrypt.hash(password, 12) } });
  return { success: true };
}

export async function updateUserRole(id: string, role: 'ADMIN' | 'EDITOR'): Promise<ActionResult> {
  const session = await requireAdmin();
  if (session.user.id === id) return { success: false, error: 'لا يمكنك تغيير صلاحيتك بنفسك' };
  await prisma.user.update({ where: { id }, data: { role } });
  return { success: true };
}

export async function deleteUser(id: string): Promise<ActionResult> {
  const session = await requireAdmin();
  if (session.user.id === id) return { success: false, error: 'لا يمكنك حذف حسابك بنفسك' };
  await prisma.user.delete({ where: { id } });
  return { success: true };
}

export async function resetUserPassword(id: string, formData: FormData): Promise<ActionResult> {
  await requireAdmin();
  const parsed = passwordSchema.safeParse(String(formData.get('password') ?? ''));
  if (!parsed.success) return { success: false, error: parsed.error.issues[0]?.message ?? 'كلمة مرور غير صالحة' };
  await prisma.user.update({ where: { id }, data: { passwordHash: await bcrypt.hash(parsed.data, 12) } });
  return { success: true };
}

export async function changeOwnPassword(formData: FormData): Promise<ActionResult> {
  const session = await requireSession();
  const current = String(formData.get('current') ?? '');
  const next = passwordSchema.safeParse(String(formData.get('next') ?? ''));
  if (!next.success) return { success: false, error: next.error.issues[0]?.message ?? 'كلمة مرور غير صالحة' };
  if (String(formData.get('confirm') ?? '') !== next.data) return { success: false, error: 'تأكيد كلمة المرور غير مطابق' };

  const user = await prisma.user.findUnique({ where: { id: session.user.id } });
  if (!user || !(await bcrypt.compare(current, user.passwordHash))) {
    return { success: false, error: 'كلمة المرور الحالية غير صحيحة' };
  }
  await prisma.user.update({ where: { id: user.id }, data: { passwordHash: await bcrypt.hash(next.data, 12) } });
  return { success: true };
}
