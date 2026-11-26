import { getSiteConfig } from '@/lib/site-config';
import HeaderClient from './HeaderClient';

/** مكوّن خادم: يقرأ الإعدادات من قاعدة البيانات ويمررها للمكوّن التفاعلي */
export default async function Header() {
  const site = await getSiteConfig();
  return (
    <HeaderClient
      name={site.company_name || site.siteName}
      subtitle={site.hero_badge}
      phoneHref={site.phoneHref || '#contact'}
      whatsappHref={site.whatsappHref || '#contact'}
    />
  );
}
