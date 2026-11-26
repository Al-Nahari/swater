import Link from 'next/link';
import { CONTENT_CONFIG, type ContentKind } from '@/features/content/config';

export default function ContentIndexPage() {
  return (
    <div>
      <h1 className="text-2xl font-bold text-neutral-900 mb-2">محتوى الصفحة الرئيسية</h1>
      <p className="text-sm text-neutral-500 mb-6">كل كتل الصفحة الرئيسية تُدار من هنا. عناوين الأقسام نفسها من «إعدادات الموقع».</p>
      <div className="grid sm:grid-cols-2 gap-4 max-w-3xl">
        {(Object.keys(CONTENT_CONFIG) as ContentKind[]).map((kind) => (
          <Link key={kind} href={`/admin/content/${kind}`} className="rounded-xl border border-neutral-200 bg-white p-4 hover:border-neutral-400">
            <p className="font-semibold text-neutral-900">{CONTENT_CONFIG[kind].label}</p>
            <p className="text-xs text-neutral-500 mt-1">{CONTENT_CONFIG[kind].description}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
