import 'server-only';
import { cache } from 'react';
import { prisma } from '@/lib/db/prisma';

/** كتل الصفحة الرئيسية القابلة للتحرير من لوحة الإدارة */
export const getFeatures = cache(() =>
  prisma.feature.findMany({ where: { isActive: true }, orderBy: [{ order: 'asc' }, { title: 'asc' }] })
);

export const getProcessSteps = cache(() =>
  prisma.processStep.findMany({ where: { isActive: true }, orderBy: [{ order: 'asc' }, { title: 'asc' }] })
);

export const getTrustBadges = cache(() =>
  prisma.trustBadge.findMany({ where: { isActive: true }, orderBy: [{ order: 'asc' }, { title: 'asc' }] })
);

export const getStats = cache(() =>
  prisma.stat.findMany({ where: { isActive: true }, orderBy: [{ order: 'asc' }, { label: 'asc' }] })
);

export const getHeroBadges = cache(() =>
  prisma.heroBadge.findMany({ where: { isActive: true }, orderBy: [{ order: 'asc' }, { text: 'asc' }] })
);

export const getTestimonials = cache(() =>
  prisma.testimonial.findMany({ where: { isActive: true }, orderBy: [{ order: 'asc' }, { createdAt: 'asc' }] })
);
