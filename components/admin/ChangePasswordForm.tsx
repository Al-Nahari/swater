'use client';

import { useState, useTransition } from 'react';
import { changeOwnPassword } from '@/features/users/actions';

export default function ChangePasswordForm() {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const cls = 'w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm';
  return (
    <form
      action={(fd) => start(async () => { const r = await changeOwnPassword(fd); setMsg(r.success ? { ok: true, text: 'تم تغيير كلمة المرور' } : { ok: false, text: r.error }); })}
      className="max-w-md space-y-3 rounded-xl border border-neutral-200 bg-white p-5"
    >
      <input name="current" type="password" placeholder="كلمة المرور الحالية" required autoComplete="current-password" className={cls} />
      <input name="next" type="password" placeholder="كلمة المرور الجديدة (10 أحرف+ وأرقام)" required autoComplete="new-password" className={cls} />
      <input name="confirm" type="password" placeholder="تأكيد كلمة المرور الجديدة" required autoComplete="new-password" className={cls} />
      <button disabled={pending} className="rounded-lg bg-neutral-900 px-4 py-2 text-sm text-white disabled:opacity-50">تغيير كلمة المرور</button>
      {msg && <p className={`text-sm ${msg.ok ? 'text-green-700' : 'text-red-600'}`}>{msg.text}</p>}
    </form>
  );
}
