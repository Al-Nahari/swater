import { prisma } from '@/lib/db/prisma';
import { requireAdmin } from '@/lib/auth/guard';
import UsersManager from '@/components/admin/UsersManager';

export const dynamic = 'force-dynamic';

export default async function UsersPage() {
  const session = await requireAdmin();
  const users = await prisma.user.findMany({
    orderBy: { createdAt: 'asc' },
    select: { id: true, name: true, email: true, role: true },
  });
  return (
    <div>
      <h1 className="text-2xl font-bold text-neutral-900 mb-1">المستخدمون</h1>
      <p className="text-sm text-neutral-500 mb-6">المحرر يعدّل المحتوى فقط، المدير يتحكم بالإعدادات والمستخدمين والحذف.</p>
      <UsersManager users={users} selfId={session.user.id} />
    </div>
  );
}
