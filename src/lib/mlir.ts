import type { CollectionEntry } from 'astro:content';
import { defaultLocale, isLocale, type Locale } from '../i18n/config.ts';

export type MlirEntry = CollectionEntry<'mlir'>;

/** 内容集合的 id 形如 `zh/overview`；URL 和文件名只取最后一段。 */
export function mlirSlug(entry: { id: string }): string {
  const parts = entry.id.split('/');
  return parts[parts.length - 1] ?? entry.id;
}

/** 从内容 id 推断语言；文件放错目录时页面会报错。 */
export function mlirLocale(entry: { id: string }): Locale {
  const [first] = entry.id.split('/');
  return isLocale(first) ? first : defaultLocale;
}

export function sortMlir(entries: MlirEntry[]): MlirEntry[] {
  return [...entries].sort((a, b) => a.data.order - b.data.order);
}

export function mlirForLocale(entries: MlirEntry[], locale: Locale): MlirEntry[] {
  return sortMlir(entries.filter((entry) => mlirLocale(entry) === locale));
}
