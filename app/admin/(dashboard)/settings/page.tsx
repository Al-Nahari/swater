import { getAllSettings } from '@/features/settings/queries';
import SettingsForm from '@/components/admin/SettingsForm';
import SyncContentButton from '@/components/admin/SyncContentButton';
import { requireAdmin } from '@/lib/auth/guard';

export const dynamic = 'force-dynamic';

export default async function SettingsPage() {
  await requireAdmin();
  const settings = await getAllSettings();

  return (
    <div>
      <h1 className="text-2xl font-bold text-neutral-900 mb-2">إعدادات الموقع</h1>
      <p className="text-sm text-neutral-500 mb-6">
        كل نصوص وبيانات الموقع العام تُقرأ من هنا مباشرة — لا يوجد محتوى ثابت في الكود.
      </p>
      <SettingsForm values={settings} />
      <div className="mt-8">
        <SyncContentButton />
      </div>
    </div>
  );
}
