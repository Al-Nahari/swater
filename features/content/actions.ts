'use server';

import { prisma } from '@/lib/db/prisma';
import { requireSession } from '@/lib/auth/guard';
import { revalidateSite } from '@/lib/revalidate';
import { CONTENT_CONFIG, isContentKind, type ContentKind } from './config';
import type { ActionResult } from '@/features/services/actions';

type Delegate = {
  create(args: { data: Record<string, unknown> }): Promise<unknown>;
  update(args: { where: { id: string }; data: Record<string, unknown> }): Promise<unknown>;
  delete(args: { where: { id: string } }): Promise<unknown>;
};

function delegateFor(kind: ContentKind): Delegate {
  const map: Record<ContentKind, unknown> = {
    features: prisma.feature,
    'process-steps': prisma.processStep,
    'trust-badges': prisma.trustBadge,
    stats: prisma.stat,
    'hero-badges': prisma.heroBadge,
    testimonials: prisma.testimonial,
  };
  return map[kind] as Delegate;
}

function parse(kind: ContentKind, formData: FormData): { data: Record<string, unknown> } | { error: string } {
  const data: Record<string, unknown> = {};
  for (const field of CONTENT_CONFIG[kind].fields) {
    const raw = String(formData.get(field.name) ?? '').trim();
    if (field.required && !raw) return { error: `الحقل "${field.label}" مطلوب` };
    if (field.type === 'number') {
      const n = Number(raw || field.min || 0);
      if (!Number.isInteger(n) || (field.min != null && n < field.min) || (field.max != null && n > field.max)) {
        return { error: `قيمة "${field.label}" غير صالحة` };
      }
      data[field.name] = n;
    } else if (field.name === 'location') {
      data[field.name] = raw || null;
    } else {
      data[field.name] = raw;
    }
  }
  const order = Number(formData.get('order') ?? 0);
  data.order = Number.isFinite(order) ? Math.trunc(order) : 0;
  data.isActive = formData.get('isActive') === 'on';
  return { data };
}

export async function saveContentItem(kind: string, id: string | null, formData: FormData): Promise<ActionResult> {
  await requireSession();
  if (!isContentKind(kind)) return { success: false, error: 'نوع غير معروف' };

  const parsed = parse(kind, formData);
  if ('error' in parsed) return { success: false, error: parsed.error };

  const delegate = delegateFor(kind);
  if (id) await delegate.update({ where: { id }, data: parsed.data });
  else await delegate.create({ data: parsed.data });

  revalidateSite();
  return { success: true };
}

export async function deleteContentItem(kind: string, id: string): Promise<ActionResult> {
  await requireSession();
  if (!isContentKind(kind)) return { success: false, error: 'نوع غير معروف' };
  await delegateFor(kind).delete({ where: { id } });
  revalidateSite();
  return { success: true };
}
