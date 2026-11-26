'use client';

import { useRef, useState, useTransition } from 'react';
import Image from 'next/image';
import { addGalleryItems, deleteGalleryItem, updateGalleryItem } from '@/features/gallery/actions';

type Item = {
  id: string; url: string; alt: string; caption: string | null; type: string;
  serviceId: string | null; order: number; isActive: boolean;
};
type Opt = { id: string; title: string };

const input = 'w-full rounded border border-neutral-300 px-2 py-1 text-xs';

export function GalleryUploader({ types, services }: { types: string[]; services: Opt[] }) {
  const ref = useRef<HTMLFormElement>(null);
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  return (
    <form
      ref={ref}
      action={(fd) => {
        setMsg(null);
        start(async () => {
          const r = await addGalleryItems(fd);
          setMsg(r.success ? { ok: true, text: 'تم رفع الصور' } : { ok: false, text: r.error });
          if (r.success) ref.current?.reset();
        });
      }}
      className="rounded-xl border border-neutral-200 bg-white p-4 space-y-3 mb-6"
    >
      <p className="font-semibold text-sm">رفع صور جديدة (حتى 20 صورة)</p>
      <div className="grid md:grid-cols-4 gap-3">
        <input type="file" name="files" multiple required accept="image/jpeg,image/png,image/webp,image/avif" className="text-sm md:col-span-2" />
        <input name="alt" required placeholder="وصف الصور (Alt) *" className="rounded-lg border border-neutral-300 px-3 py-2 text-sm" />
        <input name="type" list="gallery-types" placeholder="النوع (مثال: مظلات سيارات)" className="rounded-lg border border-neutral-300 px-3 py-2 text-sm" />
        <select name="serviceId" className="rounded-lg border border-neutral-300 px-3 py-2 text-sm md:col-span-2">
          <option value="">بدون ربط بخدمة</option>
          {services.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
        </select>
        <datalist id="gallery-types">{types.map((t) => <option key={t} value={t} />)}</datalist>
      </div>
      <div className="flex items-center gap-3">
        <button type="submit" disabled={pending} className="rounded-lg bg-neutral-900 px-4 py-2 text-sm text-white disabled:opacity-50">
          {pending ? 'جارٍ الرفع...' : 'رفع'}
        </button>
        {msg && <span className={`text-sm ${msg.ok ? 'text-green-700' : 'text-red-600'}`}>{msg.text}</span>}
      </div>
    </form>
  );
}

function GalleryCard({ item, services }: { item: Item; services: Opt[] }) {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);
  return (
    <div className={`rounded-lg border bg-white overflow-hidden ${item.isActive ? 'border-neutral-200' : 'border-amber-300 opacity-70'}`}>
      <div className="relative aspect-[4/3]">
        <Image src={item.url} alt={item.alt} fill sizes="250px" className="object-cover" />
      </div>
      <form
        action={(fd) => start(async () => { const r = await updateGalleryItem(item.id, fd); setMsg(r.success ? 'تم الحفظ' : r.error); })}
        className="p-2 space-y-1"
      >
        <input name="alt" defaultValue={item.alt} placeholder="Alt *" className={input} />
        <input name="caption" defaultValue={item.caption ?? ''} placeholder="وصف العرض" className={input} />
        <input name="type" list="gallery-types" defaultValue={item.type} className={input} />
        <select name="serviceId" defaultValue={item.serviceId ?? ''} className={input}>
          <option value="">بدون خدمة</option>
          {services.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
        </select>
        <div className="flex items-center gap-2">
          <input name="order" type="number" defaultValue={item.order} title="الترتيب" className="w-16 rounded border border-neutral-300 px-2 py-1 text-xs" />
          <label className="text-xs flex items-center gap-1"><input type="checkbox" name="isActive" defaultChecked={item.isActive} /> ظاهر</label>
          <button type="submit" disabled={pending} className="mr-auto text-xs rounded bg-neutral-900 text-white px-2 py-1 disabled:opacity-50">حفظ</button>
        </div>
      </form>
      <div className="flex justify-between px-2 pb-2">
        <button
          type="button"
          disabled={pending}
          onClick={() => { if (confirm('حذف الصورة نهائيًا؟')) start(async () => { await deleteGalleryItem(item.id); }); }}
          className="text-xs text-red-600 hover:underline"
        >حذف</button>
        {msg && <span className="text-[11px] text-neutral-500">{msg}</span>}
      </div>
    </div>
  );
}

export default function GalleryManager({ items, types, services }: { items: Item[]; types: string[]; services: Opt[] }) {
  return (
    <>
      <datalist id="gallery-types">{types.map((t) => <option key={t} value={t} />)}</datalist>
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
        {items.map((item) => <GalleryCard key={item.id} item={item} services={services} />)}
      </div>
    </>
  );
}
