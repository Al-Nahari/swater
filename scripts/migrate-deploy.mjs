/**
 * تطبيق ترحيلات Prisma قبل البناء (Vercel / CI / محليًا).
 *
 * لماذا سكربت بدل أمر مباشر؟
 * - منصات مثل Neon وSupabase توفر رابطًا مباشرًا (غير مجمّع) للترحيلات
 *   ورابطًا مجمّعًا (pooled) للتطبيق. الترحيلات يجب أن تعمل على الاتصال المباشر.
 * - قواعد البيانات الموجودة مسبقًا (بدون سجل Prisma Migrate) تحتاج "baseline":
 *   نسجّل الترحيل الأول كأنه مطبّق، ثم نطبّق ترحيل المزامنة الذي يضيف الناقص فقط.
 *   هذا ما يجعل أول نشر بعد اعتماد Migrate آمنًا دون فقدان بيانات.
 *
 * الاستخدام:
 *   node scripts/migrate-deploy.mjs
 *   SKIP_DB_MIGRATE=1 node scripts/migrate-deploy.mjs   # تخطي (مثلاً لبناء بدون قاعدة بيانات)
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

const BASELINE_MIGRATION = '20261127000000_baseline';

if (process.env.SKIP_DB_MIGRATE === '1') {
  console.log('[db] SKIP_DB_MIGRATE=1 — تم تخطي الترحيلات.');
  process.exit(0);
}

// Next.js يقرأ .env.local تلقائيًا، لكن هذا السكربت يعمل قبل `next build` كعملية
// مستقلة. نحمّل نفس الملفات هنا حتى يعمل `npm run build` و`npm run db:migrate`
// محليًا دون تصدير المتغيرات يدويًا. المتغيرات الموجودة مسبقًا (مثل Vercel) لها الأولوية.
function loadEnvFile(file) {
  if (!fs.existsSync(file)) return;
  const content = fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '');
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const match = line.match(/^(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/);
    if (!match) continue;
    const [, key, rawValue] = match;
    if (process.env[key] !== undefined) continue;
    let value = rawValue.trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    process.env[key] = value;
  }
}

// نفس أولوية Next.js: .env.local يتقدّم على .env.
loadEnvFile(path.join(process.cwd(), '.env.local'));
loadEnvFile(path.join(process.cwd(), '.env'));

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

const [envName, databaseUrl] = selected;
console.log(`[db] استخدام ${envName} لتنفيذ الترحيلات.`);

// نجعل Prisma CLI وPrisma Client يقرآن نفس الرابط المباشر.
process.env.DATABASE_URL = databaseUrl;

function runPrisma(args) {
  const cli = path.join(process.cwd(), 'node_modules', 'prisma', 'build', 'index.js');
  const result = spawnSync(process.execPath, [cli, ...args], {
    stdio: 'inherit',
    env: process.env,
  });
  if (result.error) {
    console.error('[db] تعذّر تشغيل Prisma:', result.error.message);
    process.exit(1);
  }
  return result.status ?? 1;
}

async function inspectDatabase() {
  const require = createRequire(import.meta.url);
  const { PrismaClient } = require('@prisma/client');
  const prisma = new PrismaClient();

  try {
    const [state] = await prisma.$queryRawUnsafe(
      `SELECT
         EXISTS (
           SELECT 1 FROM information_schema.tables
           WHERE table_schema = 'public' AND table_name = '_prisma_migrations'
         ) AS "hasMigrationsTable",
         (
           SELECT COUNT(*)::int FROM information_schema.tables
           WHERE table_schema = 'public' AND table_name <> '_prisma_migrations'
         ) AS "tableCount"`
    );

    let baselineApplied = false;
    if (state.hasMigrationsTable) {
      const [row] = await prisma.$queryRawUnsafe(
        `SELECT COUNT(*)::int AS "count"
         FROM "_prisma_migrations"
         WHERE migration_name = $1 AND finished_at IS NOT NULL`,
        BASELINE_MIGRATION
      );
      baselineApplied = row.count > 0;
    }

    return { hasMigrationsTable: state.hasMigrationsTable, tableCount: state.tableCount, baselineApplied };
  } finally {
    await prisma.$disconnect();
  }
}

async function main() {
  const { hasMigrationsTable, tableCount, baselineApplied } = await inspectDatabase();

  // قاعدة بيانات قائمة (جداول موجودة) لكن بدون سجل ترحيلات، أو السجل موجود
  // دون أن يكون الترحيل الأساسي مسجّلًا: نسجّله كأساس قبل التطبيق.
  if (tableCount > 0 && !baselineApplied) {
    console.log(
      `[db] قاعدة بيانات موجودة مسبقًا (${tableCount} جدولًا) — تسجيل ${BASELINE_MIGRATION} كأساس قبل المزامنة.`
    );
    const status = runPrisma(['migrate', 'resolve', '--applied', BASELINE_MIGRATION]);
    if (status !== 0) process.exit(status);
  } else if (!hasMigrationsTable) {
    console.log('[db] قاعدة بيانات جديدة — سيتم إنشاء المخطط كاملًا.');
  }

  const status = runPrisma(['migrate', 'deploy']);
  process.exit(status);
}

main().catch((error) => {
  console.error('[db] فشل تجهيز الترحيلات:', error);
  process.exit(1);
});
