'use client';

import { useState } from 'react';

type Block = { heading: string; body: string };
type Row = { feature: string; left: string; right: string };
type Comparison = { title: string; leftLabel: string; rightLabel: string; rows: Row[] };

const input = 'w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm';

export function ArticleBlocksEditor({ initial }: { initial: Block[] }) {
  const [blocks, setBlocks] = useState<Block[]>(initial);
  const update = (i: number, patch: Partial<Block>) =>
    setBlocks(blocks.map((b, idx) => (idx === i ? { ...b, ...patch } : b)));

  return (
    <div className="space-y-3">
      <input type="hidden" name="articleBlocks" value={JSON.stringify(blocks.filter((b) => b.heading.trim() && b.body.trim()))} />
      {blocks.map((b, i) => (
        <div key={i} className="rounded-lg border border-neutral-200 p-3 space-y-2">
          <input value={b.heading} onChange={(e) => update(i, { heading: e.target.value })} placeholder="عنوان القسم" className={input} />
          <textarea value={b.body} onChange={(e) => update(i, { body: e.target.value })} placeholder="نص القسم (فقرات مفصولة بسطر فارغ)" rows={5} className={input} />
          <button type="button" onClick={() => setBlocks(blocks.filter((_, idx) => idx !== i))} className="text-xs text-red-600">حذف القسم</button>
        </div>
      ))}
      <button type="button" onClick={() => setBlocks([...blocks, { heading: '', body: '' }])} className="text-sm text-neutral-700 hover:underline">
        + إضافة قسم للمقال
      </button>
    </div>
  );
}

export function ComparisonEditor({ initial }: { initial: Comparison | null }) {
  const [data, setData] = useState<Comparison>(
    initial ?? { title: '', leftLabel: '', rightLabel: '', rows: [] }
  );
  const updateRow = (i: number, patch: Partial<Row>) =>
    setData({ ...data, rows: data.rows.map((r, idx) => (idx === i ? { ...r, ...patch } : r)) });
  const valid = data.rows.filter((r) => r.feature.trim());

  return (
    <div className="space-y-3">
      <input type="hidden" name="comparisonTable" value={valid.length ? JSON.stringify({ ...data, rows: valid }) : ''} />
      <div className="grid md:grid-cols-3 gap-2">
        <input value={data.title} onChange={(e) => setData({ ...data, title: e.target.value })} placeholder="عنوان الجدول" className={input} />
        <input value={data.leftLabel} onChange={(e) => setData({ ...data, leftLabel: e.target.value })} placeholder="العمود الأول" className={input} />
        <input value={data.rightLabel} onChange={(e) => setData({ ...data, rightLabel: e.target.value })} placeholder="العمود الثاني" className={input} />
      </div>
      {data.rows.map((r, i) => (
        <div key={i} className="grid grid-cols-[1fr_1fr_1fr_auto] gap-2">
          <input value={r.feature} onChange={(e) => updateRow(i, { feature: e.target.value })} placeholder="الميزة" className={input} />
          <input value={r.left} onChange={(e) => updateRow(i, { left: e.target.value })} placeholder="قيمة 1" className={input} />
          <input value={r.right} onChange={(e) => updateRow(i, { right: e.target.value })} placeholder="قيمة 2" className={input} />
          <button type="button" onClick={() => setData({ ...data, rows: data.rows.filter((_, idx) => idx !== i) })} className="text-red-600 text-sm px-2">حذف</button>
        </div>
      ))}
      <button type="button" onClick={() => setData({ ...data, rows: [...data.rows, { feature: '', left: '', right: '' }] })} className="text-sm text-neutral-700 hover:underline">
        + إضافة صف
      </button>
    </div>
  );
}
