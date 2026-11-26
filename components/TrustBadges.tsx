import { getTrustBadges } from '@/lib/content/home';

const ICONS: Record<string, React.ReactNode> = {
  shield: (
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M9 12.75L11.25 15 15 9.75M21 12c0 4.556-3.04 8.4-7.2 9.618a1.5 1.5 0 01-1.6 0C7.04 20.4 4 16.556 4 12V6.6a1.5 1.5 0 01.9-1.373l6.5-2.8a1.5 1.5 0 011.2 0l6.5 2.8a1.5 1.5 0 01.9 1.373V12z" />
  ),
  bolt: (
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M3.75 13.5l10.5-11.25L12 10.5h8.25L9.75 21.75 12 13.5H3.75z" />
  ),
  lock: (
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M15.75 10.5V6a3.75 3.75 0 10-7.5 0v4.5m-.75 9.75h9a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25h-9A2.25 2.25 0 005.25 13.5v6.75a2.25 2.25 0 002.25 2.25z" />
  ),
  star: (
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M11.48 3.5a.56.56 0 011.04 0l2.13 5.11a.56.56 0 00.47.35l5.52.44c.5.04.7.67.32.99l-4.2 3.6a.56.56 0 00-.18.56l1.28 5.38a.56.56 0 01-.84.61l-4.73-2.89a.56.56 0 00-.58 0l-4.73 2.89a.56.56 0 01-.84-.61l1.28-5.38a.56.56 0 00-.18-.56l-4.2-3.6a.56.56 0 01.32-.99l5.52-.44a.56.56 0 00.47-.35l2.13-5.11z" />
  ),
  clock: (
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z" />
  ),
  phone: (
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M2.25 6.75c0 8.28 6.72 15 15 15h2.25a2.25 2.25 0 002.25-2.25v-1.37a1.12 1.12 0 00-.85-1.09l-4.42-1.1a1.12 1.12 0 00-1.17.42l-.97 1.29a1.05 1.05 0 01-1.36.3 12.04 12.04 0 01-5.52-5.52 1.05 1.05 0 01.3-1.36l1.29-.97c.4-.3.57-.8.42-1.17l-1.1-4.42a1.12 1.12 0 00-1.09-.85H5.25A2.25 2.25 0 003 4.5v2.25z" />
  ),
};

export const TRUST_BADGE_ICON_KEYS = Object.keys(ICONS);

/** شارات ثقة سريعة — المحتوى من لوحة الإدارة (جدول trust_badges) */
export default async function TrustBadges() {
  const badges = await getTrustBadges();
  if (badges.length === 0) return null;

  return (
    <section className="py-10 bg-paper border-y border-border" aria-label="شارات الثقة">
      <div className="container mx-auto px-4">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
          {badges.map((badge) => (
            <div key={badge.id} className="flex items-start gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-dusk/10 text-indigo">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
                  {ICONS[badge.icon] ?? ICONS.shield}
                </svg>
              </span>
              <div>
                <p className="font-bold text-foreground text-sm md:text-base">{badge.title}</p>
                <p className="text-muted-foreground text-xs md:text-sm mt-0.5 leading-relaxed">{badge.description}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
