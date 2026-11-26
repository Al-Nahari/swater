import { getSiteConfig } from '@/lib/site-config';
import { getProcessSteps } from '@/lib/content/home';

/** مراحل تنفيذ الخدمة — المحتوى من لوحة الإدارة (جدول process_steps) */
export default async function ProcessSteps() {
  const [site, steps] = await Promise.all([getSiteConfig(), getProcessSteps()]);
  if (steps.length === 0) return null;
  return (
    <section className="py-16 md:py-20 bg-paper" aria-labelledby="process-heading">
      <div className="container mx-auto px-4">
        <div className="max-w-2xl mx-auto text-center mb-14">
          <span className="inline-block text-sm font-semibold text-indigo mb-3">{site.process_badge}</span>
          <h2 id="process-heading" className="text-2xl md:text-3xl lg:text-4xl font-display font-extrabold text-foreground">
            {site.process_title}
          </h2>
        </div>

        <div className="relative grid sm:grid-cols-2 lg:grid-cols-4 gap-8 max-w-6xl mx-auto">
          {/* خط الربط بين الخطوات — للشاشات الكبيرة */}
          <div className="hidden lg:block absolute top-8 inset-x-16 h-px bg-border" aria-hidden />

          {steps.map((step, index) => (
            <div key={step.id} className="relative flex flex-col items-center text-center">
              <div className="relative z-10 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-sun text-white font-display font-black text-xl mb-5 shadow-lg">
                {String(index + 1).padStart(2, '0')}
              </div>
              <h3 className="font-bold text-foreground mb-2">{step.title}</h3>
              <p className="text-sm text-muted-foreground leading-relaxed">{step.description}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
