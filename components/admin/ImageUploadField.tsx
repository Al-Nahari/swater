'use client';

import { useState, useTransition } from 'react';
import Image from 'next/image';
import { uploadImageAction } from '@/features/uploads/actions';

/** حقل صورة: رفع مباشر إلى Blob (أو لصق رابط/مسار) — القيمة تُرسل مع النموذج باسم `name` */
export default function ImageUploadField({
  name,
  defaultValue = '',
  folder,
  required,
}: {
  name: string;
  defaultValue?: string;
  folder: 'services' | 'projects' | 'articles' | 'gallery';
  required?: boolean;
}) {
  const [value, setValue] = useState(defaultValue);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function onFile(file: File | undefined) {
    if (!file) return;
    setError(null);
    const fd = new FormData();
    fd.set('file', file);
    start(async () => {
      const r = await uploadImageAction(folder, fd);
      if (r.success) setValue(r.url);
      else setError(r.error);
    });
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-3">
        {value && (
          <div className="relative h-16 w-24 shrink-0 overflow-hidden rounded-lg border border-neutral-200">
            <Image src={value} alt="" fill sizes="96px" className="object-cover" unoptimized={!value.startsWith('/')} />
          </div>
        )}
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp,image/avif"
          disabled={pending}
          onChange={(e) => onFile(e.target.files?.[0])}
          className="text-sm"
        />
        {pending && <span className="text-xs text-neutral-500">جارٍ الرفع...</span>}
      </div>
      <input
        name={name}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        required={required}
        dir="ltr"
        placeholder="أو الصق رابط الصورة / مسارها"
        className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
      />
      {error && <p className="text-xs text-red-600">{error}</p>}
    </div>
  );
}
