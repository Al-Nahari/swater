import { getSiteConfig } from '@/lib/site-config';
import { getHeroBadges, getStats } from '@/lib/content/home';
import HeroClient from './HeroClient';

export default async function Hero() {
  const [site, stats, badges] = await Promise.all([getSiteConfig(), getStats(), getHeroBadges()]);
  return (
    <HeroClient
      badge={site.hero_badge}
      titleLine1={site.hero_title_line1}
      titleLine2={site.hero_title_line2}
      description={site.hero_description}
      phone={site.company_phone}
      phoneHref={site.phoneHref || '#contact'}
      whatsappHref={site.whatsappHref || '#contact'}
      trustBadges={badges.map((b) => b.text)}
      stats={stats.map((s) => ({ value: s.value, label: s.label }))}
      warrantyYears={site.hero_warranty_years}
      projectsCount={site.hero_projects_count}
      projectsCaption={site.hero_projects_caption}
    />
  );
}
