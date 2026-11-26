'use client';

import { useState, useTransition } from 'react';
import { createRedirect, deleteRedirect } from '@/features/redirects/actions';

type R = { id: string; fromPath: string; toPath: string; permanent: boolean };
const input = 'rounded-lg border border-neutral-300 px-3 py-2 text-sm';

export default function RedirectsManager({ redirects }: { redirects: R[] }) {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  return (
    <div className="space-y-6 max-w-3xl">
      <form
        action={(fd) => start(async () => { const r = await createRedirect(fd); setMsg(r.success ? { ok: true, text: 'تمت الإضافة' } : { ok: false, text: r.error }); })}
        className="rounded-xl border border-neutral-200 bg-white p-4 grid md:grid-cols-[1fr_1fr_auto] gap-3 items-end"
      >
        <div><label className="block text-xs mb-1">من (الرابط القديم)</label><input name="fromPath" required dir="ltr" placeholder="/old-page" className={`${input} w-full`} /></div>
        <div><label className="block text-xs mb-1">إلى (الرابط الجديد)</label><input name="toPath" required dir="ltr" placeholder="/new-page" className={`${input} w-full`} /></div>
        <button disabled={pending} className="rounded-lg bg-neutral-900 px-4 py-2 text-sm text-white disabled:opacity-50">إضافة</button>
        {msg && <p className={`text-sm md:col-span-3 ${msg.ok ? 'text-green-700' : 'text-red-600'}`}>{msg.text}</p>}
      </form>
      <p className="text-xs text-neutral-500">تُنشأ تحويلات 301 تلقائيًا عند تغيير رابط خدمة أو مشروع أو مقال. التحويل اليدوي يعمل للروابط من مستوى واحد (/اسم) وللمسارات /gallery/… و /blog/…</p>
      <div className="space-y-2">
        {redirects.length === 0 && <p className="text-sm text-neutral-500">لا توجد تحويلات.</p>}
        {redirects.map((r) => (
          <div key={r.id} className="flex items-center gap-3 rounded-lg border border-neutral-200 bg-white p-3 text-sm">
            <span dir="ltr" className="font-mono text-xs">{r.fromPath}</span>
            <span>←</span>
            <span dir="ltr" className="font-mono text-xs">{r.toPath}</span>
            <span className="text-xs text-neutral-500">{r.permanent ? '301' : '302'}</span>
            <button disabled={pending} onClick={() => start(async () => { await deleteRedirect(r.id); })} className="mr-auto text-xs text-red-600 hover:underline">حذف</button>
          </div>
        ))}
      </div>
    </div>
  );
}
