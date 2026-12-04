'use client';

import { useState, useTransition } from 'react';
import { syncContentAction } from '@/features/admin/sync-actions';

export default function SyncContentButton() {
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  function run() {
    const confirmed = window.confirm(
      'سيتم إضافة كل الصور الناقصة في المعرض والخدمات والمشاريع، وإعادة ترتيب الصور حسب ترتيبها المرجعي، وتصحيح اسم الموقع والمدينة وصورة المشاركة إن كانت قديمة.\n\nالعملية آمنة وقابلة للتكرار ولا تحذف أي صورة. هل تريد المتابعة؟'
    );
    if (!confirmed) return;

    setMessage(null);
    setError(null);
    startTransition(async () => {
      const result = await syncContentAction();
      if (result.success) setMessage(result.message);
      else setError(result.error);
    });
  }

  return (
    <section className="rounded-xl border border-neutral-200 bg-white p-5">
      <h2 className="font-semibold text-neutral-900">مزامنة المحتوى والصور</h2>
      <p className="mt-2 text-sm leading-7 text-neutral-500">
        تضيف الصور الناقصة في معرض الأعمال وصور الخدمات والمشاريع، وتنسخ صور الخدمات غير الموجودة
        إلى المعرض، وتعيد ترتيبها حسب الترتيب الأصلي، وتصحح اسم الموقع والمدينة وصورة المشاركة إن
        كانت قديمة. لا تحذف صورًا أضفتها من لوحة التحكم، بل تضعها بعد الصور المرجعية.
      </p>
      <button
        type="button"
        onClick={run}
        disabled={pending}
        className="mt-4 rounded-lg bg-neutral-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-neutral-800 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {pending ? 'جارٍ المزامنة…' : 'تشغيل المزامنة الآن'}
      </button>
      {message && (
        <p className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900">
          {message}
        </p>
      )}
      {error && (
        <p className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-900">
          {error}
        </p>
      )}
    </section>
  );
}
