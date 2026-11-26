import 'server-only';
import { prisma } from '@/lib/db/prisma';
import { SETTING_DEFAULTS, SETTING_KEYS, type SettingKey } from '@/lib/site-config';

export { SETTING_KEYS };

/** كل الإعدادات (المخزنة + الافتراضية) للوحة الإدارة */
export async function getAllSettings(): Promise<Record<SettingKey, string>> {
  const rows = await prisma.siteSetting.findMany();
  const map: Record<string, string> = { ...SETTING_DEFAULTS };
  for (const r of rows) if (r.key in map) map[r.key] = r.value;
  return map as Record<SettingKey, string>;
}
