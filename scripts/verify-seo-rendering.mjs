/**
 * فحص محلي مؤقت لإعدادات العرض المرتبطة بالزحف.
 * التشغيل: node scripts/verify-seo-rendering.mjs
 */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';

const require = createRequire(import.meta.url);
const config = require('../next.config.js');
const footer = readFileSync(new URL('../components/Footer.tsx', import.meta.url), 'utf8');

assert.equal(
  config.images?.contentDispositionType,
  'inline',
  'optimized images must be served inline so browsers/search can render them'
);

assert.ok(
  !footer.includes('output=embed'),
  'footer must not embed the redirecting maps.google.com output=embed endpoint'
);
assert.ok(
  !footer.includes('maps.google.com/maps?q='),
  'footer must not use the legacy maps.google.com iframe URL'
);
assert.ok(
  footer.includes('https://www.google.com/maps/search/?api=1&query='),
  'footer must expose a stable Google Maps search link'
);
assert.ok(
  footer.includes('noopener noreferrer'),
  'external map link must be safe'
);

console.log('✅ SEO rendering checks passed');
