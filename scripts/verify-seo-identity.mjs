/**
 * فحص محلي مؤقت لدوال هوية SEO النقية.
 * التشغيل: node scripts/verify-seo-identity.mjs
 */
import assert from 'node:assert/strict';
import {
  CANONICAL_HOME_TITLE,
  CANONICAL_SITE_NAME,
  normalizeBrandName,
  normalizeHomeTitle,
  normalizeSeoText,
  STALE_SITE_NAME_ALIASES,
} from '../lib/seo-identity.ts';

const liveStaleHomeTitle =
  'نقدم لكم أفضل الحلول خبراء في تركيب جميع أنواع السواتر والمظلات بأعلى معايير الجودة والاحترافية';

// الاسم: القيم الفارغة والأسماء القديمة المعروفة تعود للاسم الرسمي.
assert.equal(normalizeBrandName(''), CANONICAL_SITE_NAME);
assert.equal(normalizeBrandName('   '), CANONICAL_SITE_NAME);
assert.equal(normalizeBrandName(null), CANONICAL_SITE_NAME);
for (const alias of STALE_SITE_NAME_ALIASES) {
  assert.equal(normalizeBrandName(alias), CANONICAL_SITE_NAME, `alias must normalize: ${alias}`);
  assert.equal(normalizeBrandName(`  ${alias}  `), CANONICAL_SITE_NAME, `padded alias must normalize: ${alias}`);
}

// الاسم المخصص السليم لا يُستبدل.
assert.equal(normalizeBrandName('مظلات النخبة'), 'مظلات النخبة');
assert.equal(normalizeBrandName('  مظلات   النخبة  '), 'مظلات النخبة');

// العنوان: الفارغ والعنوان القديم المرصود يعودان لعنوان SEO الرسمي.
assert.equal(normalizeHomeTitle(''), CANONICAL_HOME_TITLE);
assert.equal(normalizeHomeTitle('   '), CANONICAL_HOME_TITLE);
assert.equal(normalizeHomeTitle(liveStaleHomeTitle), CANONICAL_HOME_TITLE);
assert.equal(
  normalizeHomeTitle('  نقدم لكم أفضل الحلول   خبراء في تركيب جميع أنواع السواتر والمظلات بأعلى معايير الجودة والاحترافية '),
  CANONICAL_HOME_TITLE
);

// العنوان المخصص السليم يبقى كما هو بعد تطبيع المسافات فقط.
assert.equal(normalizeHomeTitle('مظلات سيارات جدة — تصميم وتنفيذ'), 'مظلات سيارات جدة — تصميم وتنفيذ');

// تطبيع النصوص يزيل الفراغات المتكررة دون تغيير المحتوى.
assert.equal(normalizeSeoText('  شركة   متخصصة\tفي\nتركيب  المظلات  '), 'شركة متخصصة في تركيب المظلات');
assert.equal(normalizeSeoText(null), '');
assert.equal(normalizeSeoText(undefined), '');

console.log('✅ SEO identity checks passed');
