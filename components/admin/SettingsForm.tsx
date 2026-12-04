'use client';

import { useActionState } from 'react';
import { updateSettings } from '@/features/settings/actions';

type Field = { key: string; label: string; hint?: string; multiline?: boolean; dir?: 'ltr' };
type Group = { title: string; description?: string; fields: Field[] };

export const SETTINGS_GROUPS: Group[] = [
  {
    title: 'بيانات الشركة والتواصل',
    fields: [
      { key: 'company_name', label: 'اسم الشركة' },
      { key: 'site_name', label: 'اسم الموقع (يظهر في عناوين الصفحات)' },
      { key: 'company_tagline', label: 'الشعار / الوصف القصير' },
      { key: 'company_phone', label: 'رقم الهاتف', hint: 'مثال: 0578272979', dir: 'ltr' },
      { key: 'company_whatsapp', label: 'رقم الواتساب بالصيغة الدولية', hint: 'مثال: 966578272979 (بدون + أو مسافات)', dir: 'ltr' },
      { key: 'company_email', label: 'البريد الإلكتروني', dir: 'ltr' },
      { key: 'company_address', label: 'العنوان' },
      { key: 'company_working_hours', label: 'ساعات العمل (نص للعرض)' },
      { key: 'hours_opens', label: 'وقت الفتح (للسيو)', hint: 'مثال: 08:00', dir: 'ltr' },
      { key: 'hours_closes', label: 'وقت الإغلاق (للسيو)', hint: 'مثال: 20:00', dir: 'ltr' },
    ],
  },
  {
    title: 'المدن ومناطق الخدمة',
    description: 'تدخل في Schema والنصوص — تأكد أنها مطابقة للواقع.',
    fields: [
      { key: 'city', label: 'المدينة الرئيسية', hint: 'مثال: جدة' },
      { key: 'service_areas', label: 'مناطق الخدمة', hint: 'افصل بينها بفاصلة: مكة المكرمة، جدة، الطائف' },
    ],
  },
  {
    title: 'السيو (SEO)',
    fields: [
      { key: 'site_url', label: 'رابط الموقع الأساسي', hint: 'https://www.example.com — بدون / في النهاية', dir: 'ltr' },
      { key: 'home_title', label: 'عنوان الصفحة الرئيسية (Title)', hint: 'الأفضل 50–60 حرفًا' },
      { key: 'company_seo_description', label: 'الوصف العام (Meta Description)', multiline: true, hint: 'الأفضل 120–160 حرفًا' },
      { key: 'home_keywords', label: 'الكلمات المفتاحية للرئيسية', hint: 'افصل بينها بفاصلة' },
      { key: 'og_image', label: 'صورة المشاركة الافتراضية (OG)', hint: 'مسار أو رابط — مقاس مقترح 1200×630', dir: 'ltr' },
      { key: 'twitter_handle', label: 'حساب إكس (تويتر)', hint: '@name', dir: 'ltr' },
      { key: 'google_site_verification', label: 'كود التحقق من Google Search Console', dir: 'ltr' },
    ],
  },
  {
    title: 'وسائل التواصل الاجتماعي',
    fields: [
      { key: 'social_instagram', label: 'انستغرام', dir: 'ltr' },
      { key: 'social_twitter', label: 'إكس (تويتر)', dir: 'ltr' },
      { key: 'social_facebook', label: 'فيسبوك', dir: 'ltr' },
      { key: 'social_tiktok', label: 'تيك توك', dir: 'ltr' },
      { key: 'social_snapchat', label: 'سناب شات', dir: 'ltr' },
    ],
  },
  {
    title: 'الصفحة الرئيسية — الهيرو',
    fields: [
      { key: 'hero_badge', label: 'الشارة العلوية' },
      { key: 'hero_title_line1', label: 'العنوان — السطر الأول' },
      { key: 'hero_title_line2', label: 'العنوان — السطر الثاني' },
      { key: 'hero_description', label: 'الوصف', multiline: true },
      { key: 'hero_warranty_years', label: 'سنوات الضمان (رقم)' },
      { key: 'hero_projects_count', label: 'عدد المشاريع (رقم)' },
      { key: 'hero_projects_caption', label: 'نص بطاقة المشاريع' },
    ],
  },
  {
    title: 'الصفحة الرئيسية — عناوين الأقسام',
    fields: [
      { key: 'services_badge', label: 'الخدمات: الشارة' },
      { key: 'services_title', label: 'الخدمات: العنوان' },
      { key: 'services_subtitle', label: 'الخدمات: الوصف', multiline: true },
      { key: 'process_badge', label: 'خطوات العمل: الشارة' },
      { key: 'process_title', label: 'خطوات العمل: العنوان' },
      { key: 'features_badge', label: 'المميزات: الشارة' },
      { key: 'features_title', label: 'المميزات: العنوان' },
      { key: 'features_subtitle', label: 'المميزات: الوصف', multiline: true },
      { key: 'testimonials_badge', label: 'الآراء: الشارة' },
      { key: 'testimonials_title', label: 'الآراء: العنوان' },
      { key: 'testimonials_subtitle', label: 'الآراء: الوصف', multiline: true },
      { key: 'contact_title', label: 'قسم التواصل: العنوان' },
      { key: 'contact_subtitle', label: 'قسم التواصل: الوصف', multiline: true },
      { key: 'footer_cta_title', label: 'الفوتر: عنوان الدعوة للإجراء' },
      { key: 'footer_cta_subtitle', label: 'الفوتر: وصف الدعوة للإجراء' },
    ],
  },
  {
    title: 'المعرض والمدونة',
    fields: [
      { key: 'gallery_title', label: 'عنوان معرض الأعمال' },
      { key: 'gallery_description', label: 'وصف معرض الأعمال', multiline: true },
      { key: 'blog_title', label: 'عنوان المدونة' },
      { key: 'blog_description', label: 'وصف المدونة', multiline: true },
    ],
  },
  {
    title: 'التحليلات والإعلانات',
    description: 'اترك أي حقل فارغًا لتعطيله. تُرسل أحداث العملاء المحتملين (اتصال/واتساب/نموذج) إلى dataLayer باسم generate_lead.',
    fields: [
      { key: 'google_tag_manager_id', label: 'معرّف Google Tag Manager', hint: 'مثال: GTM-XXXXXXX — الحاوية تُحمَّل بالطريقة الصحيحة', dir: 'ltr' },
      { key: 'ga4_measurement_id', label: 'معرّف Google Analytics 4', hint: 'مثال: G-XXXXXXXXXX — اختياري إن كانت GA4 داخل GTM', dir: 'ltr' },
      { key: 'google_ads_id', label: 'معرّف Google Ads', hint: 'مثال: AW-XXXXXXXXX — اتركه فارغًا لتعطيله', dir: 'ltr' },
      { key: 'ahrefs_key', label: 'مفتاح Ahrefs Analytics', dir: 'ltr' },
    ],
  },
];

const inputClass = 'w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm';
const initial = { success: false as boolean, error: undefined as string | undefined, saved: false };

export default function SettingsForm({ values }: { values: Record<string, string> }) {
  const [state, action, pending] = useActionState(async (_p: typeof initial, fd: FormData) => {
    const r = await updateSettings(fd);
    return r.success ? { success: true, error: undefined, saved: true } : { success: false, error: r.error, saved: false };
  }, initial);

  return (
    <form action={action} className="space-y-6 max-w-3xl">
      {SETTINGS_GROUPS.map((g) => (
        <fieldset key={g.title} className="rounded-xl border border-neutral-200 bg-white p-5 space-y-4">
          <legend className="px-2 font-semibold text-neutral-900">{g.title}</legend>
          {g.description && <p className="text-xs text-neutral-500 -mt-2">{g.description}</p>}
          {g.fields.map((f) => (
            <div key={f.key}>
              <label htmlFor={f.key} className="block text-sm font-medium mb-1">{f.label}</label>
              {f.multiline ? (
                <textarea id={f.key} name={f.key} defaultValue={values[f.key] ?? ''} rows={3} className={inputClass} />
              ) : (
                <input id={f.key} name={f.key} defaultValue={values[f.key] ?? ''} dir={f.dir} className={inputClass} />
              )}
              {f.hint && <p className="text-xs text-neutral-500 mt-1">{f.hint}</p>}
            </div>
          ))}
        </fieldset>
      ))}

      <div className="sticky bottom-0 bg-neutral-50/90 backdrop-blur py-3 flex items-center gap-4">
        <button type="submit" disabled={pending} className="rounded-lg bg-neutral-900 px-5 py-2.5 text-sm font-medium text-white hover:bg-neutral-800 disabled:opacity-50">
          {pending ? 'جارٍ الحفظ...' : 'حفظ الإعدادات'}
        </button>
        {state.saved && !pending && <span className="text-sm text-green-700">✓ تم الحفظ وتحديث الموقع</span>}
        {state.error && <span className="text-sm text-red-600">{state.error}</span>}
      </div>
    </form>
  );
}
