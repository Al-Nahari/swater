/**
 * ضغط وتصغير صور الموقع مرة واحدة (أو عند إضافة صور جديدة).
 * يعوّض غياب محسّن Vercel بعد إيقافه بسبب حصة الخطة المجانية.
 *
 * التشغيل:
 *   npm run images:optimize              # ضغط ذكي (يتخطى الصور الصغيرة)
 *   npm run images:optimize -- --dry-run # عرض ما سيُغيَّر دون كتابة
 *   npm run images:optimize -- --force   # إعادة معالجة كل الصور
 *
 * الخيارات:
 *   --max=1600      أقصى بعد للصورة (بكسل)
 *   --quality=78    جودة JPEG
 *   --min-kb=40     تجاهل الملفات الأصغر من هذا الحجم
 *
 * الأمان: تُنسخ الصورة الأصلية إلى .image-backup/ قبل استبدالها،
 * والصور متعقّبة في Git، لذا يمكن استرجاعها بأمر واحد.
 */

import { copyFile, mkdir, readdir, readFile, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const ROOT = process.cwd();
const TARGET_DIRS = ['public/img', 'public/newphoto'];
const BACKUP_DIR = path.join(ROOT, '.image-backup');

const args = process.argv.slice(2);
const flagValue = (name, fallback) => {
  const match = args.find((arg) => arg.startsWith(`--${name}=`));
  return match ? Number(match.split('=')[1]) : fallback;
};

const MAX_DIMENSION = Math.max(320, flagValue('max', 1600));
const JPEG_QUALITY = Math.min(95, Math.max(50, flagValue('quality', 78)));
const MIN_BYTES = Math.max(0, flagValue('min-kb', 40)) * 1024;
const DRY_RUN = args.includes('--dry-run');
const FORCE = args.includes('--force');

const SUPPORTED = new Set(['.jpg', '.jpeg', '.png', '.webp']);

async function walk(dir) {
  let entries;
  try {
    entries = await readdir(dir, { withFileTypes: true });
  } catch {
    return [];
  }
  const files = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) files.push(...(await walk(full)));
    else if (entry.isFile() && SUPPORTED.has(path.extname(entry.name).toLowerCase())) {
      files.push(full);
    }
  }
  return files;
}

const kb = (bytes) => `${(bytes / 1024).toFixed(0)}KB`;

function pipeline(image, format) {
  let output = image.rotate().resize({
    width: MAX_DIMENSION,
    height: MAX_DIMENSION,
    fit: 'inside',
    withoutEnlargement: true,
  });

  if (format === 'jpeg') {
    output = output.jpeg({ quality: JPEG_QUALITY, mozjpeg: true, progressive: true });
  } else if (format === 'png') {
    output = output.png({
      compressionLevel: 9,
      palette: true,
      quality: Math.min(92, JPEG_QUALITY + 12),
      effort: 8,
    });
  } else {
    output = output.webp({ quality: JPEG_QUALITY, effort: 5 });
  }
  return output;
}

async function optimize(file) {
  const relative = path.relative(ROOT, file);
  const original = await readFile(file);
  const before = original.byteLength;
  const metadata = await sharp(original, { failOn: 'none' }).metadata();

  const tooLarge = (metadata.width ?? 0) > MAX_DIMENSION || (metadata.height ?? 0) > MAX_DIMENSION;
  const heavyEnough = before >= MIN_BYTES;

  if (!FORCE && !tooLarge && !heavyEnough) {
    return { relative, status: 'skip-small', before, after: before };
  }

  const format = metadata.format === 'jpeg' ? 'jpeg' : metadata.format === 'png' ? 'png' : 'webp';
  const buffer = await pipeline(sharp(original, { failOn: 'none' }), format).toBuffer();

  // لا نستبدل صورة بنسخة أكبر: التوفير يجب أن يكون ملموسًا (3% على الأقل).
  if (buffer.byteLength >= before * 0.97) {
    return { relative, status: 'already-optimal', before, after: before };
  }

  if (DRY_RUN) {
    return {
      relative,
      status: 'would-optimize',
      before,
      after: buffer.byteLength,
      width: metadata.width,
      height: metadata.height,
    };
  }

  const backupPath = path.join(BACKUP_DIR, relative);
  await mkdir(path.dirname(backupPath), { recursive: true });
  await copyFile(file, backupPath);
  await writeFile(file, buffer);

  return {
    relative,
    status: 'optimized',
    before,
    after: buffer.byteLength,
    width: metadata.width,
    height: metadata.height,
  };
}

async function main() {
  const files = (await Promise.all(TARGET_DIRS.map((dir) => walk(path.join(ROOT, dir))))).flat();

  if (!files.length) {
    console.log('لم يتم العثور على صور في public/img أو public/newphoto.');
    return;
  }

  console.log(`\nImage optimization — ${files.length} files`);
  console.log(
    `max=${MAX_DIMENSION}px quality=${JPEG_QUALITY} min=${MIN_BYTES / 1024}KB` +
      `${DRY_RUN ? ' (dry run)' : ''}${FORCE ? ' (force)' : ''}\n`
  );

  const results = [];
  for (let index = 0; index < files.length; index += 1) {
    const file = files[index];
    try {
      results.push(await optimize(file));
    } catch (error) {
      results.push({ relative: path.relative(ROOT, file), status: 'error', error: String(error) });
    }
    if ((index + 1) % 25 === 0) process.stdout.write(`  … ${index + 1}/${files.length}\n`);
  }

  const changed = results.filter((item) => item.status === 'optimized' || item.status === 'would-optimize');
  const skipped = results.filter((item) => item.status === 'skip-small' || item.status === 'already-optimal');
  const errors = results.filter((item) => item.status === 'error');

  for (const item of changed) {
    const percent = Math.round((1 - item.after / item.before) * 100);
    console.log(
      `  ${item.status === 'optimized' ? '✓' : '·'} ${item.relative}  ` +
        `${kb(item.before)} → ${kb(item.after)}  (-${percent}%)`
    );
  }

  const beforeTotal = results.reduce((sum, item) => sum + (item.before ?? 0), 0);
  const afterTotal = results.reduce((sum, item) => sum + (item.after ?? item.before ?? 0), 0);
  const saved = beforeTotal - afterTotal;

  console.log(
    `\nSummary: ${changed.length} changed, ${skipped.length} skipped, ${errors.length} errors`
  );
  console.log(
    `Total: ${(beforeTotal / 1048576).toFixed(1)}MB → ${(afterTotal / 1048576).toFixed(1)}MB ` +
      `(saved ${(saved / 1048576).toFixed(1)}MB, ${Math.round((1 - afterTotal / beforeTotal) * 100)}%)`
  );
  if (!DRY_RUN && changed.length) console.log(`Backups: ${path.relative(ROOT, BACKUP_DIR)}/`);

  if (errors.length) {
    for (const item of errors) console.error(`  ✗ ${item.relative}: ${item.error}`);
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
