import ServiceForm from '@/components/admin/ServiceForm';
import { prisma } from '@/lib/db/prisma';

export default async function NewServicePage() {
  const otherServices = await prisma.service.findMany({
    where: { deletedAt: null },
    select: { id: true, title: true },
    orderBy: { title: 'asc' },
  });
  return (
    <div>
      <h1 className="text-2xl font-bold text-neutral-900 mb-6">إضافة خدمة جديدة</h1>
      <ServiceForm otherServices={otherServices} />
    </div>
  );
}
