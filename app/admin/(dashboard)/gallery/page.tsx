import Link from 'next/link';
import { prisma } from '@/lib/db/prisma';
import GalleryManager, { GalleryUploader } from '@/components/admin/GalleryManager';

export const dynamic = 'force-dynamic';
const PAGE_SIZE = 40;

export default async function AdminGalleryPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; type?: string }>;
}) {
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const type = sp.type || undefined;
  const where = type ? { type } : {};

  const [items, total, typeRows, services] = await Promise.all([
    prisma.galleryItem.findMany({ where, orderBy: [{ order: 'asc' }, { createdAt: 'asc' }], skip: (page - 1) * PAGE_SIZE, take: PAGE_SIZE }),
    prisma.galleryItem.count({ where }),
    prisma.galleryItem.groupBy({ by: ['type'], _count: true }),
    prisma.service.findMany({ where: { deletedAt: null }, select: { id: true, title: true }, orderBy: { title: 'asc' } }),
  ]);
  const types = typeRows.map((t) => t.type).sort((a, b) => a.localeCompare(b, 'ar'));
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const link = (p: number, t = type) => `/admin/gallery?page=${p}${t ? `&type=${encodeURIComponent(t)}` : ''}`;

  return (
    <div>
      <h1 className="text-2xl font-bold text-neutral-900 mb-1">معرض الأعمال</h1>
      <p className="text-sm text-neutral-500 mb-6">{total} صورة — تظهر في صفحة /gallery</p>
      <GalleryUploader types={types} services={services} />

      <div className="flex flex-wrap gap-2 mb-4 text-sm">
        <Link href="/admin/gallery" className={`rounded-full px-3 py-1 border ${!type ? 'bg-neutral-900 text-white' : 'bg-white'}`}>الكل</Link>
        {types.map((t) => (
          <Link key={t} href={link(1, t)} className={`rounded-full px-3 py-1 border ${type === t ? 'bg-neutral-900 text-white' : 'bg-white'}`}>{t}</Link>
        ))}
      </div>

      <GalleryManager items={items} types={types} services={services} />

      {pages > 1 && (
        <div className="flex justify-center gap-3 mt-6 text-sm">
          {page > 1 && <Link href={link(page - 1)} className="underline">السابق</Link>}
          <span>{page} / {pages}</span>
          {page < pages && <Link href={link(page + 1)} className="underline">التالي</Link>}
        </div>
      )}
    </div>
  );
}
