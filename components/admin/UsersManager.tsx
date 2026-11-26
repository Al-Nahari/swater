'use client';

import { useState, useTransition } from 'react';
import { createUser, deleteUser, resetUserPassword, updateUserRole } from '@/features/users/actions';

type U = { id: string; name: string; email: string; role: 'ADMIN' | 'EDITOR' };
const input = 'rounded-lg border border-neutral-300 px-3 py-2 text-sm';

function Row({ u, isSelf }: { u: U; isSelf: boolean }) {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-lg border border-neutral-200 bg-white p-3">
      <div className="min-w-48">
        <p className="font-medium text-sm">{u.name} {isSelf && <span className="text-xs text-neutral-500">(أنت)</span>}</p>
        <p className="text-xs text-neutral-500" dir="ltr">{u.email}</p>
      </div>
      <select
        defaultValue={u.role}
        disabled={pending || isSelf}
        onChange={(e) => start(async () => { const r = await updateUserRole(u.id, e.target.value as 'ADMIN' | 'EDITOR'); setMsg(r.success ? 'تم' : r.error); })}
        className="rounded border border-neutral-300 px-2 py-1 text-sm"
      >
        <option value="ADMIN">مدير</option>
        <option value="EDITOR">محرر</option>
      </select>
      <form
        action={(fd) => start(async () => { const r = await resetUserPassword(u.id, fd); setMsg(r.success ? 'تم تغيير كلمة المرور' : r.error); })}
        className="flex gap-1"
      >
        <input name="password" type="password" placeholder="كلمة مرور جديدة" className="rounded border border-neutral-300 px-2 py-1 text-sm w-40" />
        <button disabled={pending} className="text-xs rounded border px-2">تعيين</button>
      </form>
      {!isSelf && (
        <button
          disabled={pending}
          onClick={() => { if (confirm(`حذف المستخدم ${u.name}؟`)) start(async () => { const r = await deleteUser(u.id); if (!r.success) setMsg(r.error); }); }}
          className="text-xs text-red-600 hover:underline"
        >حذف</button>
      )}
      {msg && <span className="text-xs text-neutral-500">{msg}</span>}
    </div>
  );
}

export default function UsersManager({ users, selfId }: { users: U[]; selfId: string }) {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  return (
    <div className="space-y-6 max-w-3xl">
      <div className="space-y-2">{users.map((u) => <Row key={u.id} u={u} isSelf={u.id === selfId} />)}</div>
      <form
        action={(fd) => start(async () => { const r = await createUser(fd); setMsg(r.success ? { ok: true, text: 'تم إنشاء المستخدم' } : { ok: false, text: r.error }); })}
        className="rounded-xl border border-neutral-200 bg-white p-4 space-y-3"
      >
        <p className="font-semibold text-sm">مستخدم جديد</p>
        <div className="grid md:grid-cols-2 gap-3">
          <input name="name" placeholder="الاسم" required className={input} />
          <input name="email" type="email" placeholder="البريد الإلكتروني" required dir="ltr" className={input} />
          <input name="password" type="password" placeholder="كلمة المرور (10 أحرف+ وأرقام)" required className={input} />
          <select name="role" defaultValue="EDITOR" className={input}>
            <option value="EDITOR">محرر (تعديل المحتوى فقط)</option>
            <option value="ADMIN">مدير (كل الصلاحيات)</option>
          </select>
        </div>
        <div className="flex items-center gap-3">
          <button disabled={pending} className="rounded-lg bg-neutral-900 px-4 py-2 text-sm text-white disabled:opacity-50">إضافة</button>
          {msg && <span className={`text-sm ${msg.ok ? 'text-green-700' : 'text-red-600'}`}>{msg.text}</span>}
        </div>
      </form>
    </div>
  );
}
