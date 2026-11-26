import Link from 'next/link';
import { notFound } from 'next/navigation';
import { prisma } from '@/lib/db/prisma';
import ContentManager from '@/components/admin/ContentManager';
import { CONTENT_CONFIG, isContentKind, type ContentKind } from '@/features/content/config';

export const dynamic = 'force-dynamic';

async function load(kind: ContentKind) {
  const orderBy = [{ order: 'asc' as const }];
  switch (kind) {
    case 'features': return prisma.feature.findMany({ orderBy });
    case 'process-steps': return prisma.processStep.findMany({ orderBy });
    case 'trust-badges': return prisma.trustBadge.findMany({ orderBy });
    case 'stats': return prisma.stat.findMany({ orderBy });
    case 'hero-badges': return prisma.heroBadge.findMany({ orderBy });
    case 'testimonials': return prisma.testimonial.findMany({ orderBy });
  }
}

export default async function ContentKindPage({ params }: { params: Promise<{ kind: string }> }) {
  const { kind } = await params;
  if (!isContentKind(kind)) notFound();
  const config = CONTENT_CONFIG[kind];
  const items = await load(kind);

  return (
    <div>
      <Link href="/admin/content" className="text-sm text-neutral-500 hover:underline">← محتوى الصفحة الرئيسية</Link>
      <h1 className="text-2xl font-bold text-neutral-900 mt-2 mb-1">{config.label}</h1>
      <p className="text-sm text-neutral-500 mb-6">{config.description}</p>
      <ContentManager kind={kind} config={config} items={items as never} />
    </div>
  );
}
