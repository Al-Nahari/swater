import Link from 'next/link';
import { prisma } from '@/lib/db/prisma';
import { requireAdmin } from '@/lib/auth/guard';
import { restoreService } from '@/features/services/actions';
import ConfirmDeleteButton from '@/components/admin/ConfirmDeleteButton';

export const dynamic = 'force-dynamic';

export default async function ServicesTrashPage() {
  await requireAdmin();
  const items = await prisma.service.findMany({
    where: { deletedAt: { not: null } },
    orderBy: { deletedAt: 'desc' },
    select: { id: true, title: true, slug: true, deletedAt: true },
  });

  return (
    <div>
      <Link href="/admin/services" className="text-sm text-neutral-500 hover:underline">← الخدمات</Link>
      <h1 className="text-2xl font-bold text-neutral-900 mt-2 mb-6">الخدمات المحذوفة</h1>
      {items.length === 0 ? (
        <p className="text-sm text-neutral-500">لا توجد خدمات محذوفة.</p>
      ) : (
        <div className="space-y-2 max-w-2xl">
          {items.map((s) => (
            <div key={s.id} className="flex items-center justify-between rounded-lg border border-neutral-200 bg-white p-3">
              <div>
                <p className="text-sm font-medium">{s.title}</p>
                <p className="text-xs text-neutral-500" dir="ltr">{s.slug}</p>
              </div>
              <ConfirmDeleteButton
                action={restoreService.bind(null, s.id)}
                confirmMessage="استعادة هذه الخدمة كمسودة؟"
                label="استعادة"
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
