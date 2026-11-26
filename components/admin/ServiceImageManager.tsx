'use client';

import { useRef, useState, useTransition } from 'react';
import Image from 'next/image';
import {
  addServiceImage,
  deleteServiceImage,
  setServiceCover,
  updateServiceImage,
} from '@/features/services/actions';
import type { ServiceImage } from '@prisma/client';

export default function ServiceImageManager({ serviceId, images }: { serviceId: string; images: ServiceImage[] }) {
  const formRef = useRef<HTMLFormElement>(null);
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function handleUpload(formData: FormData) {
    setError(null);
    startTransition(async () => {
      const result = await addServiceImage(serviceId, formData);
      if (!result.success) setError(result.error);
      else formRef.current?.reset();
    });
  }

  return (
    <div className="rounded-xl border border-neutral-200 bg-white p-5">
      <h2 className="font-semibold text-neutral-900 mb-4">صور الخدمة ({images.length})</h2>

      <form ref={formRef} action={handleUpload} className="flex flex-wrap items-end gap-3 mb-6 border-b border-neutral-100 pb-6">
        <div>
          <label className="block text-xs font-medium mb-1">الصورة</label>
          <input type="file" name="file" accept="image/jpeg,image/png,image/webp,image/avif" required className="text-sm" />
        </div>
        <div>
          <label className="block text-xs font-medium mb-1">Alt Text *</label>
          <input name="alt" required className="rounded-lg border border-neutral-300 px-3 py-2 text-sm w-56" />
        </div>
        <div>
          <label className="block text-xs font-medium mb-1">وصف (Caption)</label>
          <input name="caption" className="rounded-lg border border-neutral-300 px-3 py-2 text-sm w-56" />
        </div>
        <label className="flex items-center gap-1 text-xs">
          <input type="checkbox" name="isCover" value="true" /> صورة رئيسية
        </label>
        <button type="submit" disabled={isPending} className="rounded-lg bg-neutral-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-50">
          {isPending ? 'جارٍ الرفع...' : 'رفع الصورة'}
        </button>
      </form>

      {error && <p className="text-sm text-red-600 mb-4">{error}</p>}

      {images.length === 0 ? (
        <p className="text-sm text-neutral-500">لا توجد صور بعد.</p>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {images.map((img) => (
            <ImageCard key={img.id} img={img} />
          ))}
        </div>
      )}
    </div>
  );
}

function ImageCard({ img }: { img: ServiceImage }) {
  const [isPending, startTransition] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);

  function save(formData: FormData) {
    setMsg(null);
    startTransition(async () => {
      const r = await updateServiceImage(img.id, formData);
      setMsg(r.success ? 'تم الحفظ' : r.error);
    });
  }

  return (
    <div className="relative rounded-lg overflow-hidden border border-neutral-200 bg-white">
      <div className="relative aspect-square">
        <Image src={img.url} alt={img.alt} fill sizes="200px" className="object-cover" />
      </div>
      {img.isCover && (
        <span className="absolute top-1 right-1 bg-neutral-900 text-white text-[10px] px-1.5 py-0.5 rounded">رئيسية</span>
      )}
      <form action={save} className="p-2 space-y-1">
        <input name="alt" defaultValue={img.alt} placeholder="Alt" className="w-full rounded border border-neutral-300 px-2 py-1 text-xs" />
        <input name="caption" defaultValue={img.caption ?? ''} placeholder="وصف" className="w-full rounded border border-neutral-300 px-2 py-1 text-xs" />
        <div className="flex items-center gap-1">
          <input name="order" type="number" defaultValue={img.order} title="الترتيب" className="w-14 rounded border border-neutral-300 px-2 py-1 text-xs" />
          <button type="submit" disabled={isPending} className="text-xs rounded bg-neutral-900 text-white px-2 py-1 disabled:opacity-50">حفظ</button>
        </div>
      </form>
      <div className="flex justify-between px-2 pb-2 text-xs">
        {!img.isCover && (
          <button type="button" disabled={isPending} onClick={() => startTransition(async () => { await setServiceCover(img.id); })} className="text-neutral-700 hover:underline">
            اجعلها رئيسية
          </button>
        )}
        <button
          type="button"
          disabled={isPending}
          onClick={() => {
            if (confirm('حذف هذه الصورة نهائيًا؟')) startTransition(async () => { await deleteServiceImage(img.id); });
          }}
          className="text-red-600 hover:underline"
        >
          حذف
        </button>
      </div>
      {msg && <p className="px-2 pb-2 text-[11px] text-neutral-500">{msg}</p>}
    </div>
  );
}
