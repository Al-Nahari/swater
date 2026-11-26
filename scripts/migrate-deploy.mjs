/**
 * تطبيق ترحيلات Prisma قبل البناء (Vercel / CI / محليًا).
 *
 * سبب وجود السكربت بدل أمر مباشر:
 * - منصات مثل Neon وSupabase توفر رابطًا مباشرًا (غير مجمّع) للترحيلات
 *   ورابطًا مجمّعًا (pooled) للتطبيق. الترحيلات يجب أن تعمل على الاتصال المباشر.
 * - نختار أول رابط مباشر متاح، وإلا نرجع إلى DATABASE_URL.
 *
 * الاستخدام:
 *   node scripts/migrate-deploy.mjs
 *   SKIP_DB_MIGRATE=1 node scripts/migrate-deploy.mjs   # تخطي (مثلاً لبناء بدون قاعدة بيانات)
 */
import { spawnSync } from 'node:child_process';

if (process.env.SKIP_DB_MIGRATE === '1') {
  console.log('[db] SKIP_DB_MIGRATE=1 — تم تخطي الترحيلات.');
  process.exit(0);
}

const candidates = [
  ['DIRECT_URL', process.env.DIRECT_URL],
  ['DATABASE_URL_UNPOOLED', process.env.DATABASE_URL_UNPOOLED],
  ['POSTGRES_URL_NON_POOLING', process.env.POSTGRES_URL_NON_POOLING],
  ['POSTGRES_URL', process.env.POSTGRES_URL],
  ['DATABASE_URL', process.env.DATABASE_URL],
];

const selected = candidates.find(([, value]) => typeof value === 'string' && value.trim().length > 0);

if (!selected) {
  console.error(
    '[db] لا يوجد رابط قاعدة بيانات. عرّف DATABASE_URL (أو DIRECT_URL / DATABASE_URL_UNPOOLED) قبل البناء.'
  );
  process.exit(1);
}

const [envName, url] = selected;
console.log(`[db] تطبيق الترحيلات باستخدام ${envName} ...`);

const npx = process.platform === 'win32' ? 'npx.cmd' : 'npx';
const result = spawnSync(npx, ['--no-install', 'prisma', 'migrate', 'deploy'], {
  stdio: 'inherit',
  env: {
    ...process.env,
    // Prisma يقرأ DATABASE_URL من schema.prisma — نمرر الرابط المباشر هنا.
    DATABASE_URL: url,
  },
});

if (result.error) {
  console.error('[db] تعذّر تشغيل Prisma:', result.error.message);
  process.exit(1);
}

process.exit(result.status ?? 1);
