import { prisma } from '@/lib/db/prisma';
import { requireAdmin } from '@/lib/auth/guard';
import RedirectsManager from '@/components/admin/RedirectsManager';

export const dynamic = 'force-dynamic';

export default async function RedirectsPage() {
  await requireAdmin();
  const redirects = await prisma.redirect.findMany({ orderBy: { createdAt: 'desc' } });
  return (
    <div>
      <h1 className="text-2xl font-bold text-neutral-900 mb-6">التحويلات (Redirects)</h1>
      <RedirectsManager redirects={redirects} />
    </div>
  );
}
