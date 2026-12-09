/** A Google News edition: one country's feed in one language. */
export interface EditionDef {
  id: string;
  gl: string;
  hl: string;
  ceid: string;
  lang: string;
  ko: string;
  en: string;
}

export const EDITIONS: EditionDef[] = [
  { id: 'kr', gl: 'KR', hl: 'ko', ceid: 'KR:ko', lang: 'ko', ko: '한국', en: 'Korea' },
  { id: 'gb', gl: 'GB', hl: 'en-GB', ceid: 'GB:en', lang: 'en', ko: '영국', en: 'UK' },
  { id: 'us', gl: 'US', hl: 'en', ceid: 'US:en', lang: 'en', ko: '미국', en: 'US' },
  { id: 'jp', gl: 'JP', hl: 'ja', ceid: 'JP:ja', lang: 'ja', ko: '일본', en: 'Japan' },
  { id: 'de', gl: 'DE', hl: 'de', ceid: 'DE:de', lang: 'de', ko: '독일', en: 'Germany' },
  { id: 'fr', gl: 'FR', hl: 'fr', ceid: 'FR:fr', lang: 'fr', ko: '프랑스', en: 'France' },
  { id: 'in', gl: 'IN', hl: 'en', ceid: 'IN:en', lang: 'en', ko: '인도', en: 'India' },
  { id: 'br', gl: 'BR', hl: 'pt', ceid: 'BR:pt-BR', lang: 'pt', ko: '브라질', en: 'Brazil' },
  { id: 'tw', gl: 'TW', hl: 'zh', ceid: 'TW:zh-TW', lang: 'zh', ko: '대만', en: 'Taiwan' },
  { id: 'sa', gl: 'SA', hl: 'ar', ceid: 'SA:ar', lang: 'ar', ko: '사우디', en: 'Saudi' },
  { id: 'ng', gl: 'NG', hl: 'en', ceid: 'NG:en', lang: 'en', ko: '나이지리아', en: 'Nigeria' },
];

export function editionById(id: string): EditionDef | undefined {
  return EDITIONS.find((edition) => edition.id === id);
}

/** Editions whose feed language matches a language filter. */
export function editionsForLang(pref: LangPref): string[] {
  if (pref === 'both') return EDITIONS.map((edition) => edition.id);
  return EDITIONS.filter((edition) => edition.lang === pref).map((edition) => edition.id);
}

export type NewsLang = 'ko' | 'en';
export type LangPref = NewsLang | 'both';

export interface CategoryDef {
  id: string;
  kind: 'field' | 'country';
  ko: string;
  en: string;
  /** edition id → Google News topic code */
  topics: Partial<Record<string, string>>;
}

/** Every field category pulls the same topic across all editions, so a
 *  field's top 5 is a genuinely global mix rather than anglophone-only. */
const FIELD_TOPICS = (topic: string): Partial<Record<string, string>> =>
  Object.fromEntries(EDITIONS.map((edition) => [edition.id, topic]));

export const CATEGORIES: CategoryDef[] = [
  { id: 'korea', kind: 'country', ko: '한국', en: 'Korea', topics: { kr: 'NATION' } },
  { id: 'uk', kind: 'country', ko: '영국', en: 'UK', topics: { gb: 'NATION' } },
  { id: 'us', kind: 'country', ko: '미국', en: 'US', topics: { us: 'NATION' } },
  { id: 'japan', kind: 'country', ko: '일본', en: 'Japan', topics: { jp: 'NATION' } },
  { id: 'germany', kind: 'country', ko: '독일', en: 'Germany', topics: { de: 'NATION' } },
  { id: 'france', kind: 'country', ko: '프랑스', en: 'France', topics: { fr: 'NATION' } },
  { id: 'india', kind: 'country', ko: '인도', en: 'India', topics: { in: 'NATION' } },
  { id: 'brazil', kind: 'country', ko: '브라질', en: 'Brazil', topics: { br: 'NATION' } },
  { id: 'taiwan', kind: 'country', ko: '대만', en: 'Taiwan', topics: { tw: 'NATION' } },
  { id: 'saudi', kind: 'country', ko: '사우디', en: 'Saudi', topics: { sa: 'NATION' } },
  { id: 'nigeria', kind: 'country', ko: '나이지리아', en: 'Nigeria', topics: { ng: 'NATION' } },
  { id: 'world', kind: 'field', ko: '세계', en: 'World', topics: FIELD_TOPICS('WORLD') },
  { id: 'business', kind: 'field', ko: '경제', en: 'Business', topics: FIELD_TOPICS('BUSINESS') },
  { id: 'tech', kind: 'field', ko: '기술', en: 'Tech', topics: FIELD_TOPICS('TECHNOLOGY') },
  { id: 'science', kind: 'field', ko: '과학', en: 'Science', topics: FIELD_TOPICS('SCIENCE') },
  { id: 'health', kind: 'field', ko: '건강', en: 'Health', topics: FIELD_TOPICS('HEALTH') },
  { id: 'culture', kind: 'field', ko: '문화', en: 'Culture', topics: FIELD_TOPICS('ENTERTAINMENT') },
  { id: 'sports', kind: 'field', ko: '스포츠', en: 'Sports', topics: FIELD_TOPICS('SPORTS') },
];

export const CATEGORY_IDS = CATEGORIES.map((category) => category.id);

export function categoryById(id: string): CategoryDef | undefined {
  return CATEGORIES.find((category) => category.id === id);
}

/** Whether a category can produce items for the chosen language filter. */
export function categoryCoversLang(category: CategoryDef, pref: LangPref): boolean {
  return Object.keys(category.topics).some((ed) => editionsForLang(pref).includes(ed));
}
