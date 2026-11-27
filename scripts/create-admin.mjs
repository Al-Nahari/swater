/**
 * إنشاء أو إعادة تعيين حساب مدير.
 *
 * الاستخدام:
 *   node scripts/create-admin.mjs --email admin@example.com --password "StrongPass123"
 *   ADMIN_EMAIL=... ADMIN_PASSWORD=... node scripts/create-admin.mjs
 *
 * ملاحظات:
 * - يقرأ DATABASE_URL (أو DIRECT_URL) من البيئة أو من .env.local / .env.
 * - كلمة المرور تُخزَّن مشفّرة بـ bcrypt، ولا تُطبع في السجل.
 * - يعمل على قاعدة بيانات موجودة، ويحدّث الحساب إذا كان البريد موجودًا.
 */
import fs from 'node:fs';
import path from 'node:path';
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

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

loadEnvFile(path.join(process.cwd(), '.env.local'));
loadEnvFile(path.join(process.cwd(), '.env'));

function getArg(name) {
  const index = process.argv.indexOf(`--${name}`);
  return index >= 0 ? process.argv[index + 1] : undefined;
}

const email = (getArg('email') ?? process.env.ADMIN_EMAIL ?? '').trim().toLowerCase();
const password = getArg('password') ?? process.env.ADMIN_PASSWORD ?? '';
const name = getArg('name') ?? process.env.ADMIN_NAME ?? 'المدير العام';

if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
  console.error('[admin] بريد إلكتروني غير صالح. استخدم --email أو ADMIN_EMAIL.');
  process.exit(1);
}

if (password.length < 10 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
  console.error(
    '[admin] كلمة المرور يجب أن تكون 10 أحرف على الأقل وتحتوي على حروف وأرقام. استخدم --password أو ADMIN_PASSWORD.'
  );
  process.exit(1);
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
  console.error('[admin] لا يوجد رابط قاعدة بيانات. عرّف DATABASE_URL أو DIRECT_URL.');
  process.exit(1);
}

process.env.DATABASE_URL = selected[1];

const prisma = new PrismaClient();

try {
  const passwordHash = await bcrypt.hash(password, 12);
  const user = await prisma.user.upsert({
    where: { email },
    update: { name, passwordHash, role: 'ADMIN' },
    create: { name, email, passwordHash, role: 'ADMIN' },
  });

  console.log(`✅ تم إنشاء/تحديث المدير: ${user.email}`);
  console.log('   سجّل الدخول من: /admin/login');
} catch (error) {
  console.error('[admin] تعذّر إنشاء المدير:', error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
