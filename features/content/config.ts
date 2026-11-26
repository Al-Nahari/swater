/** تعريف كتل محتوى الصفحة الرئيسية القابلة للتحرير (مشترك بين الخادم والعميل) */
export type FieldDef = {
  name: string;
  label: string;
  type: 'text' | 'textarea' | 'number' | 'select';
  required?: boolean;
  options?: { value: string; label: string }[];
  min?: number;
  max?: number;
};

export type ContentKind = 'features' | 'process-steps' | 'trust-badges' | 'stats' | 'hero-badges' | 'testimonials';

export type ContentConfig = { label: string; description: string; fields: FieldDef[] };

export const CONTENT_CONFIG: Record<ContentKind, ContentConfig> = {
  features: {
    label: 'المميزات (ما يميزنا)',
    description: 'بطاقات قسم "ما يميزنا" في الصفحة الرئيسية.',
    fields: [
      { name: 'icon', label: 'الأيقونة (رمز/إيموجي)', type: 'text', required: true },
      { name: 'title', label: 'العنوان', type: 'text', required: true },
      { name: 'description', label: 'الوصف', type: 'textarea', required: true },
    ],
  },
  'process-steps': {
    label: 'خطوات العمل',
    description: 'مراحل "كيف نعمل" — تُرقَّم تلقائيًا حسب الترتيب.',
    fields: [
      { name: 'title', label: 'العنوان', type: 'text', required: true },
      { name: 'description', label: 'الوصف', type: 'textarea', required: true },
    ],
  },
  'trust-badges': {
    label: 'شارات الثقة',
    description: 'الشارات أسفل الهيرو مباشرة.',
    fields: [
      { name: 'title', label: 'العنوان', type: 'text', required: true },
      { name: 'description', label: 'الوصف', type: 'text', required: true },
      {
        name: 'icon',
        label: 'الأيقونة',
        type: 'select',
        options: [
          { value: 'shield', label: 'درع' },
          { value: 'bolt', label: 'برق' },
          { value: 'lock', label: 'قفل' },
          { value: 'star', label: 'نجمة' },
          { value: 'clock', label: 'ساعة' },
          { value: 'phone', label: 'هاتف' },
        ],
      },
    ],
  },
  stats: {
    label: 'الإحصائيات',
    description: 'أرقام أسفل الهيرو (مثل: 10+ سنوات خبرة).',
    fields: [
      { name: 'value', label: 'القيمة', type: 'text', required: true },
      { name: 'label', label: 'التسمية', type: 'text', required: true },
    ],
  },
  'hero-badges': {
    label: 'نقاط الهيرو',
    description: 'نقاط قصيرة تحت أزرار الهيرو.',
    fields: [{ name: 'text', label: 'النص', type: 'text', required: true }],
  },
  testimonials: {
    label: 'آراء العملاء',
    description: 'استخدم آراء حقيقية فقط من عملاء فعليين.',
    fields: [
      { name: 'name', label: 'اسم العميل', type: 'text', required: true },
      { name: 'location', label: 'الحي / المدينة', type: 'text' },
      { name: 'rating', label: 'التقييم (1-5)', type: 'number', min: 1, max: 5 },
      { name: 'text', label: 'نص الرأي', type: 'textarea', required: true },
    ],
  },
};

export function isContentKind(value: string): value is ContentKind {
  return value in CONTENT_CONFIG;
}
