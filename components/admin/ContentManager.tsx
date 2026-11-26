'use client';

import { useState, useTransition } from 'react';
import { deleteContentItem, saveContentItem } from '@/features/content/actions';
import type { ContentConfig } from '@/features/content/config';

type Item = Record<string, unknown> & { id: string; order: number; isActive: boolean };

const inputClass = 'w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm';

function ItemForm({ kind, config, item, onDone }: { kind: string; config: ContentConfig; item?: Item; onDone?: () => void }) {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  function submit(fd: FormData) {
    setMsg(null);
    start(async () => {
      const r = await saveContentItem(kind, item?.id ?? null, fd);
      setMsg(r.success ? { ok: true, text: 'تم الحفظ' } : { ok: false, text: r.error });
      if (r.success && !item) onDone?.();
    });
  }

  return (
    <form
      action={submit}
      key={item ? undefined : msg?.ok ? 'reset' : 'new'}
      className="rounded-xl border border-neutral-200 bg-white p-4 space-y-3"
    >
      <div className="grid md:grid-cols-2 gap-3">
        {config.fields.map((f) => (
          <div key={f.name} className={f.type === 'textarea' ? 'md:col-span-2' : ''}>
            <label className="block text-xs font-medium mb-1">{f.label}{f.required && ' *'}</label>
            {f.type === 'textarea' ? (
              <textarea name={f.name} defaultValue={String(item?.[f.name] ?? '')} rows={3} className={inputClass} />
            ) : f.type === 'select' ? (
              <select name={f.name} defaultValue={String(item?.[f.name] ?? f.options?.[0]?.value)} className={inputClass}>
                {f.options?.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            ) : (
              <input
                name={f.name}
                type={f.type}
                min={f.min}
                max={f.max}
                defaultValue={String(item?.[f.name] ?? (f.type === 'number' ? f.max ?? '' : ''))}
                className={inputClass}
              />
            )}
          </div>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-4">
        <label className="text-xs flex items-center gap-1">الترتيب
          <input type="number" name="order" defaultValue={item?.order ?? 0} className="w-20 rounded border border-neutral-300 px-2 py-1 text-sm" />
        </label>
        <label className="text-xs flex items-center gap-1">
          <input type="checkbox" name="isActive" defaultChecked={item?.isActive ?? true} /> ظاهر في الموقع
        </label>
        <button type="submit" disabled={pending} className="rounded-lg bg-neutral-900 px-4 py-1.5 text-sm text-white disabled:opacity-50">
          {pending ? '...' : item ? 'حفظ' : 'إضافة'}
        </button>
        {item && (
          <button
            type="button"
            disabled={pending}
            onClick={() => { if (confirm('حذف هذا العنصر نهائيًا؟')) start(async () => { await deleteContentItem(kind, item.id); }); }}
            className="text-sm text-red-600 hover:underline"
          >
            حذف
          </button>
        )}
        {msg && <span className={`text-xs ${msg.ok ? 'text-green-700' : 'text-red-600'}`}>{msg.text}</span>}
      </div>
    </form>
  );
}

export default function ContentManager({ kind, config, items }: { kind: string; config: ContentConfig; items: Item[] }) {
  const [adding, setAdding] = useState(false);
  return (
    <div className="space-y-4 max-w-3xl">
      {items.length === 0 && <p className="text-sm text-neutral-500">لا توجد عناصر بعد.</p>}
      {items.map((item) => <ItemForm key={item.id} kind={kind} config={config} item={item} />)}
      {adding ? (
        <div>
          <p className="text-sm font-medium mb-2">عنصر جديد</p>
          <ItemForm kind={kind} config={config} onDone={() => setAdding(false)} />
        </div>
      ) : (
        <button type="button" onClick={() => setAdding(true)} className="rounded-lg border border-neutral-300 px-4 py-2 text-sm hover:bg-neutral-100">
          + إضافة عنصر
        </button>
      )}
    </div>
  );
}
