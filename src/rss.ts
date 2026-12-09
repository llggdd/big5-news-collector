export interface RssItem {
  title: string;
  link: string;
  source: string;
  sourceUrl: string;
  publishedAt: string;
}

function decodeEntities(text: string): string {
  return text
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex: string) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec: string) => String.fromCodePoint(parseInt(dec, 10)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}

function tagValue(block: string, tag: string): string {
  const match = block.match(new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`));
  return match ? decodeEntities(match[1].trim()) : '';
}

function tagAttr(block: string, tag: string, attr: string): string {
  const match = block.match(new RegExp(`<${tag}[^>]*\\s${attr}="([^"]*)"`));
  return match ? decodeEntities(match[1]) : '';
}

function toIso(dateText: string): string {
  const parsed = new Date(dateText);
  return Number.isFinite(parsed.getTime()) ? parsed.toISOString() : '';
}

/**
 * Google News RSS items carry the publisher name both as a `<source>` element
 * and as a " - Publisher" suffix on the title. The suffix is stripped so
 * dedup compares story text, not mastheads.
 */
export function parseGoogleNewsRss(xml: string, limit = 30): RssItem[] {
  const items: RssItem[] = [];
  for (const match of xml.matchAll(/<item>([\s\S]*?)<\/item>/g)) {
    const block = match[1];
    const source = tagValue(block, 'source');
    let title = tagValue(block, 'title');
    if (source && title.endsWith(` - ${source}`)) {
      title = title.slice(0, title.length - source.length - 3).trim();
    }
    const link = tagValue(block, 'link');
    const publishedAt = toIso(tagValue(block, 'pubDate'));
    if (!title || !link) continue;
    items.push({
      title,
      link,
      source,
      sourceUrl: tagAttr(block, 'source', 'url'),
      publishedAt,
    });
    if (items.length >= limit) break;
  }
  return items;
}
