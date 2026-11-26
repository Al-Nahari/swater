import ChangePasswordForm from '@/components/admin/ChangePasswordForm';

export default function AccountPage() {
  return (
    <div>
      <h1 className="text-2xl font-bold text-neutral-900 mb-6">حسابي</h1>
      <ChangePasswordForm />
    </div>
  );
}
