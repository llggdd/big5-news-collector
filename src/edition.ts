import { BCP47_TAGS, normalizeLocale, type SiteLocale } from './locale';
import { editionsForLang, type LangPref } from './categories';

export type { LangPref };

export interface EditionItem {
  title: string;
  url: string;
  source: string;
  publishedAt: string;
  lang: string;
  ed: string;
}

/** edition id → collected items */
export type EditionCategoryBucket = Partial<Record<string, EditionItem[]>>;

export interface Edition {
  date: string;
  generatedAt: string;
  categories: Record<string, EditionCategoryBucket>;
}

export function interleave<T>(first: T[], second: T[]): T[] {
  const merged: T[] = [];
  const length = Math.max(first.length, second.length);
  for (let index = 0; index < length; index += 1) {
    if (index < first.length) merged.push(first[index]);
    if (index < second.length) merged.push(second[index]);
  }
  return merged;
}

/** Round-robin merge across any number of lists: l1[0], l2[0], l3[0], l1[1]… */
export function mergeRoundRobin<T>(lists: T[][]): T[] {
  const merged: T[] = [];
  for (let index = 0; ; index += 1) {
    let added = false;
    for (const list of lists) {
      if (index < list.length) {
        merged.push(list[index]);
        added = true;
      }
    }
    if (!added) return merged;
  }
}

export function normalizeTitle(title: string): string {
  return title
    .toLowerCase()
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function titleTokens(title: string): Set<string> {
  return new Set(
    normalizeTitle(title)
      .split(' ')
      .filter((token) => token.length > 1),
  );
}

function jaccard(a: Set<string>, b: Set<string>): number {
  if (!a.size || !b.size) return 0;
  let shared = 0;
  for (const token of a) if (b.has(token)) shared += 1;
  return shared / (a.size + b.size - shared);
}

/** Same-story detection: token overlap catches the near-identical rewrites
 *  wire stories get across publishers. */
export function sameStory(a: string, b: string): boolean {
  return jaccard(titleTokens(a), titleTokens(b)) >= 0.5;
}

export function dedupItems(items: EditionItem[]): EditionItem[] {
  const kept: EditionItem[] = [];
  const keptTokens: Set<string>[] = [];
  for (const item of items) {
    const itemTokens = titleTokens(item.title);
    if (itemTokens.size === 0) continue;
    if (keptTokens.some((prior) => jaccard(prior, itemTokens) >= 0.5)) continue;
    kept.push(item);
    keptTokens.push(itemTokens);
  }
  return kept;
}

export function pickFive(
  bucket: EditionCategoryBucket | undefined,
  pref: LangPref,
  limit = 5,
  exclude?: ReadonlySet<string>,
): EditionItem[] {
  if (!bucket) return [];
  const allowed = editionsForLang(pref).filter((ed) => !exclude?.has(ed));
  const lists = allowed
    .map((ed) => bucket[ed])
    .filter((list): list is EditionItem[] => Boolean(list?.length));
  if (!lists.length) return [];
  // The same event often tops several same-language editions (us/gb/in/ng
  // wire coverage), so dedupe the merged list before slicing.
  return dedupItems(mergeRoundRobin(lists)).slice(0, limit);
}

export function relativeTime(
  iso: string,
  now: number,
  locale: SiteLocale,
): string {
  const time = new Date(iso).getTime();
  if (!Number.isFinite(time)) return '';
  const diffMinutes = Math.round((time - now) / 60_000);
  const formatter = new Intl.RelativeTimeFormat(BCP47_TAGS[normalizeLocale(locale)], {
    numeric: 'auto',
  });
  if (Math.abs(diffMinutes) < 60) return formatter.format(diffMinutes, 'minute');
  const diffHours = Math.round(diffMinutes / 60);
  if (Math.abs(diffHours) < 24) return formatter.format(diffHours, 'hour');
  return formatter.format(Math.round(diffHours / 24), 'day');
}

export function editionIsStale(edition: Edition, todayKst: string): boolean {
  return edition.date < todayKst;
}

export function kstDate(now = new Date()): string {
  return new Date(now.getTime() + 9 * 3_600_000).toISOString().slice(0, 10);
}
