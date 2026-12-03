import type { CollectionEntry } from 'astro:content';
import { defaultLocale, isLocale, type Locale } from '../i18n/config.ts';

export type IreeEntry = CollectionEntry<'iree'>;

/** 内容集合的 id 形如 `zh/memory-planning`；URL 和文件名只取最后一段。 */
export function ireeSlug(entry: { id: string }): string {
  const parts = entry.id.split('/');
  return parts[parts.length - 1] ?? entry.id;
}

/** 从内容 id 推断语言；文件放错目录时页面会报错。 */
export function ireeLocale(entry: { id: string }): Locale {
  const [first] = entry.id.split('/');
  return isLocale(first) ? first : defaultLocale;
}

export function sortIree(entries: IreeEntry[]): IreeEntry[] {
  return [...entries].sort((a, b) => a.data.order - b.data.order);
}

export function ireeForLocale(entries: IreeEntry[], locale: Locale): IreeEntry[] {
  return sortIree(entries.filter((entry) => ireeLocale(entry) === locale));
}
