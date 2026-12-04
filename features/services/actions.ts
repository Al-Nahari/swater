'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { revalidateSite } from '@/lib/revalidate';
import { recordSlugChange } from '@/lib/redirects';
import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/db/prisma';
import { requireSession, requireAdmin } from '@/lib/auth/guard';
import { serviceSchema, faqSchema } from '@/lib/validation/service';
import { uploadImage, deleteImage } from '@/lib/storage/blob';

export type ActionResult = { success: true } | { success: false; error: string };

function revalidateServicePages(_slug?: string) {
  revalidateSite();
  revalidatePath('/sitemap.xml');
}

const articleBlocksSchema = z.array(z.object({ heading: z.string().min(1), body: z.string().min(1) }));
const comparisonSchema = z.object({
  title: z.string(),
  leftLabel: z.string(),
  rightLabel: z.string(),
  rows: z.array(z.object({ feature: z.string().min(1), left: z.string(), right: z.string() })),
});

function parseJsonField<T>(value: FormDataEntryValue | null, schema: z.ZodType<T>): T | null {
  if (typeof value !== 'string' || !value.trim()) return null;
  try {
    const parsed = schema.safeParse(JSON.parse(value));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

function parseServiceForm(formData: FormData) {
  const raw = Object.fromEntries(formData.entries());
  const parsed = serviceSchema.safeParse({
    ...raw,
    keywords: formData.getAll('keywords').map(String).filter((v) => v.trim()),
    features: formData.getAll('features').map(String).filter((v) => v.trim()),
    regions: formData.getAll('regions').map(String).filter((v) => v.trim()),
    relatedServiceIds: formData.getAll('relatedServiceIds').map(String),
  });
  const blocks = parseJsonField(formData.get('articleBlocks'), articleBlocksSchema);
  const comparison = parseJsonField(formData.get('comparisonTable'), comparisonSchema);
  return { parsed, blocks, comparison };
}

export async function createService(formData: FormData): Promise<ActionResult> {
  await requireSession();

  const { parsed, blocks, comparison } = parseServiceForm(formData);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? 'بيانات غير صالحة' };
  }

  const existing = await prisma.service.findUnique({ where: { slug: parsed.data.slug } });
  if (existing) {
    return { success: false, error: 'الرابط (slug) مستخدم بالفعل، اختر رابطًا آخر' };
  }

  await prisma.service.create({
    data: {
      ...parsed.data,
      articleBlocks: blocks && blocks.length ? blocks : undefined,
      comparisonTable: comparison && comparison.rows.length ? comparison : undefined,
    },
  });
  revalidateServicePages(parsed.data.slug);
  return { success: true };
}

export async function updateService(id: string, formData: FormData): Promise<ActionResult> {
  await requireSession();

  const { parsed, blocks, comparison } = parseServiceForm(formData);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? 'بيانات غير صالحة' };
  }

  const current = await prisma.service.findUnique({ where: { id }, select: { slug: true } });
  if (!current) return { success: false, error: 'الخدمة غير موجودة' };

  const duplicate = await prisma.service.findFirst({
    where: { slug: parsed.data.slug, NOT: { id } },
  });
  if (duplicate) {
    return { success: false, error: 'الرابط (slug) مستخدم بالفعل، اختر رابطًا آخر' };
  }

  await prisma.service.update({
    where: { id },
    data: {
      ...parsed.data,
      relatedServiceIds: parsed.data.relatedServiceIds.filter((rid) => rid !== id),
      articleBlocks: blocks && blocks.length ? blocks : Prisma.DbNull,
      comparisonTable: comparison && comparison.rows.length ? comparison : Prisma.DbNull,
    },
  });
  await recordSlugChange('', current.slug, parsed.data.slug);
  revalidateServicePages(parsed.data.slug);
  return { success: true };
}

/** حذف ناعم (Soft Delete) — لا يحذف السجل فعليًا، فقط يخفيه من الموقع ولوحة الإدارة. */
export async function deleteService(id: string): Promise<ActionResult> {
  await requireAdmin();
  const service = await prisma.service.update({
    where: { id },
    data: { deletedAt: new Date(), status: 'ARCHIVED' },
  });
  revalidateServicePages(service.slug);
  return { success: true };
}

export async function setServiceStatus(
  id: string,
  status: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED'
): Promise<ActionResult> {
  await requireSession();
  const service = await prisma.service.update({ where: { id }, data: { status } });
  revalidateServicePages(service.slug);
  return { success: true };
}

export async function addServiceImage(serviceId: string, formData: FormData): Promise<ActionResult> {
  await requireSession();

  const file = formData.get('file') as File | null;
  const alt = String(formData.get('alt') ?? '');
  const caption = formData.get('caption') ? String(formData.get('caption')) : undefined;
  const isCover = formData.get('isCover') === 'true';

  if (!file || file.size === 0) {
    return { success: false, error: 'لم يتم اختيار ملف' };
  }
  if (!alt || alt.trim().length < 3) {
    return { success: false, error: 'Alt Text مطلوب لكل صورة' };
  }

  try {
    const uploaded = await uploadImage(file, 'services');
    const service = await prisma.service.findUnique({
      where: { id: serviceId },
      select: { title: true, shortTitle: true },
    });

    if (isCover) {
      await prisma.serviceImage.updateMany({ where: { serviceId }, data: { isCover: false } });
    }

    await prisma.serviceImage.create({
      data: {
        serviceId,
        url: uploaded.url,
        blobId: uploaded.blobId,
        alt,
        caption,
        isCover,
      },
    });

    if (isCover) {
      await prisma.service.update({
        where: { id: serviceId },
        data: { coverImage: uploaded.url, coverImageAlt: alt },
      });
    }

    // كل صورة جديدة في الخدمة تظهر أيضًا في معرض الأعمال — دون تكرار لنفس الرابط.
    const galleryDuplicate = await prisma.galleryItem.findFirst({
      where: { url: uploaded.url },
      select: { id: true },
    });
    if (!galleryDuplicate) {
      const lastGalleryOrder = await prisma.galleryItem.aggregate({ _max: { order: true } });
      await prisma.galleryItem.create({
        data: {
          url: uploaded.url,
          blobId: uploaded.blobId,
          alt,
          caption: caption ?? alt,
          type: service?.shortTitle ?? service?.title ?? 'أعمال متنوعة',
          serviceId,
          order: (lastGalleryOrder._max.order ?? -1) + 1,
        },
      });
    }

    revalidateServicePages();
    return { success: true };
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : 'فشل رفع الصورة' };
  }
}

export async function deleteServiceImage(imageId: string): Promise<ActionResult> {
  await requireSession();
  const image = await prisma.serviceImage.findUnique({ where: { id: imageId } });
  if (!image) return { success: false, error: 'الصورة غير موجودة' };

  // نحذف نسخة المعرض المرتبطة بنفس الصورة قبل حذف الملف من التخزين.
  await prisma.galleryItem.deleteMany({ where: { url: image.url, serviceId: image.serviceId } });
  await deleteImage(image.url).catch(() => null); // لا نوقف العملية إن فشل الحذف من التخزين
  await prisma.serviceImage.delete({ where: { id: imageId } });
  revalidateServicePages();
  return { success: true };
}

export async function addServiceFaq(serviceId: string, formData: FormData): Promise<ActionResult> {
  await requireSession();
  const parsed = faqSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? 'بيانات غير صالحة' };
  }
  await prisma.faq.create({ data: { serviceId, ...parsed.data } });
  revalidateServicePages();
  return { success: true };
}

export async function deleteServiceFaq(faqId: string): Promise<ActionResult> {
  await requireSession();
  await prisma.faq.delete({ where: { id: faqId } });
  revalidateServicePages();
  return { success: true };
}

export async function updateServiceImage(imageId: string, formData: FormData): Promise<ActionResult> {
  await requireSession();
  const alt = String(formData.get('alt') ?? '').trim();
  const caption = String(formData.get('caption') ?? '').trim();
  const order = Number(formData.get('order') ?? 0);
  if (alt.length < 3) return { success: false, error: 'Alt Text مطلوب (3 أحرف على الأقل)' };

  const image = await prisma.serviceImage.findUnique({
    where: { id: imageId },
    select: { url: true, serviceId: true },
  });
  if (!image) return { success: false, error: 'الصورة غير موجودة' };

  await prisma.serviceImage.update({
    where: { id: imageId },
    data: { alt, caption: caption || null, order: Number.isFinite(order) ? order : 0 },
  });

  // نحدّث نسخة المعرض المرتبطة بنفس الصورة حتى تبقى الأوصاف متطابقة.
  await prisma.galleryItem.updateMany({
    where: { url: image.url, serviceId: image.serviceId },
    data: { alt, caption: caption || null },
  });

  revalidateServicePages();
  return { success: true };
}

/** يجعل الصورة هي الصورة الرئيسية للخدمة */
export async function setServiceCover(imageId: string): Promise<ActionResult> {
  await requireSession();
  const image = await prisma.serviceImage.findUnique({ where: { id: imageId } });
  if (!image) return { success: false, error: 'الصورة غير موجودة' };

  await prisma.$transaction([
    prisma.serviceImage.updateMany({ where: { serviceId: image.serviceId }, data: { isCover: false } }),
    prisma.serviceImage.update({ where: { id: imageId }, data: { isCover: true } }),
    prisma.service.update({
      where: { id: image.serviceId },
      data: { coverImage: image.url, coverImageAlt: image.alt },
    }),
  ]);
  revalidateServicePages();
  return { success: true };
}

export async function updateServiceFaq(faqId: string, formData: FormData): Promise<ActionResult> {
  await requireSession();
  const parsed = faqSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? 'بيانات غير صالحة' };
  }
  await prisma.faq.update({ where: { id: faqId }, data: parsed.data });
  revalidateServicePages();
  return { success: true };
}

export async function restoreService(id: string): Promise<ActionResult> {
  await requireAdmin();
  await prisma.service.update({ where: { id }, data: { deletedAt: null, status: 'DRAFT' } });
  revalidateServicePages();
  return { success: true };
}
