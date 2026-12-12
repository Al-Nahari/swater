import type { Metadata } from 'next';
import Header from '@/components/Header';
import Hero from '@/components/Hero';
import Services from '@/components/Services';
import Footer from '@/components/Footer';
import ContactButton from '@/components/Contact';
import ContactSection from '@/components/ContactSection';
import TrustBadges from '@/components/TrustBadges';
import ProcessSteps from '@/components/ProcessSteps';
import Features from '@/components/Features';
import HomeArticles from '@/components/HomeArticles';
import Testimonials from '@/components/Testimonials';
import { getSiteConfig } from '@/lib/site-config';
import { buildPageMetadata } from '@/lib/seo';
import { getServiceViewModels } from '@/lib/content/public';

// الصفحة تُبنى ثابتة وتُجدَّد فورًا عند أي حفظ من لوحة الإدارة (revalidatePath)،
// وكشبكة أمان تُجدَّد تلقائيًا كل ساعة.
export const revalidate = 3600;

export async function generateMetadata(): Promise<Metadata> {
  const site = await getSiteConfig();
  return buildPageMetadata(site, {
    title: site.home_title || site.company_name,
    description: site.company_seo_description,
    path: '/',
    keywords: site.home_keywords
      .split(/[,،]/)
      .map((k) => k.trim())
      .filter(Boolean),
  });
}

export default async function Home() {
  const [site, services] = await Promise.all([getSiteConfig(), getServiceViewModels()]);

  return (
    <>
      <Header />
      <main id="main-content">
        <Hero />
        <TrustBadges />
        <Services
          services={services.map((s) => ({
            id: s.id,
            slug: s.slug,
            title: s.title,
            shortTitle: s.shortTitle,
            description: s.description,
            features: s.features,
            image: s.image,
            imageAlt: s.imageAlt,
          }))}
          badge={site.services_badge}
          title={site.services_title}
          subtitle={site.services_subtitle}
        />
        <ProcessSteps />
        <Features />
        <HomeArticles />
        <Testimonials />
        <ContactSection />
      </main>
      <Footer />
      <ContactButton />
    </>
  );
}
