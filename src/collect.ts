import { CATEGORIES, editionById } from './categories';
import {
  dedupItems,
  kstDate,
  type Edition,
  type EditionCategoryBucket,
  type EditionItem,
} from './edition';
import { parseGoogleNewsRss } from './rss';

const PER_FEED_LIMIT = 8;
const FETCH_TIMEOUT_MS = 15_000;
const BATCH_SIZE = 4;
const USER_AGENT =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.4 Safari/605.1.15';

// Canonical Google News topic feed URLs, resolved per edition. The
// /rss/headlines/section/topic/* endpoints only 302 to these; calling them
// directly halves request count — Google rate-limits Workers egress IPs.
const TOPIC_IDS: Record<string, Record<string, string>> = {
  kr: {
    NATION: 'CAAqIQgKIhtDQkFTRGdvSUwyMHZNRFp4WkRNU0FtdHZLQUFQAQ',
    WORLD: 'CAAqJggKIiBDQkFTRWdvSUwyMHZNRGx1YlY4U0FtdHZHZ0pMVWlnQVAB',
    BUSINESS: 'CAAqJggKIiBDQkFTRWdvSUwyMHZNRGx6TVdZU0FtdHZHZ0pMVWlnQVAB',
    TECHNOLOGY: 'CAAqJggKIiBDQkFTRWdvSUwyMHZNRGRqTVhZU0FtdHZHZ0pMVWlnQVAB',
    SCIENCE: 'CAAqJggKIiBDQkFTRWdvSUwyMHZNRFp0Y1RjU0FtdHZHZ0pMVWlnQVAB',
    HEALTH: 'CAAqIQgKIhtDQkFTRGdvSUwyMHZNR3QwTlRFU0FtdHZLQUFQAQ',
    ENTERTAINMENT: 'CAAqJggKIiBDQkFTRWdvSUwyMHZNREpxYW5RU0FtdHZHZ0pMVWlnQVAB',
    SPORTS: 'CAAqJggKIiBDQkFTRWdvSUwyMHZNRFp1ZEdvU0FtdHZHZ0pMVWlnQVAB',
  },
  gb: {
    NATION: 'CAAqJQgKIh9DQkFTRVFvSUwyMHZNRGR6YzJNU0JXVnVMVWRDS0FBUAE',
    WORLD: 'CAAqKggKIiRDQkFTRlFvSUwyMHZNRGx1YlY4U0JXVnVMVWRDR2dKSFFpZ0FQAQ',
    BUSINESS: 'CAAqKggKIiRDQkFTRlFvSUwyMHZNRGx6TVdZU0JXVnVMVWRDR2dKSFFpZ0FQAQ',
    TECHNOLOGY: 'CAAqKggKIiRDQkFTRlFvSUwyMHZNRGRqTVhZU0JXVnVMVWRDR2dKSFFpZ0FQAQ',
    SCIENCE: 'CAAqKggKIiRDQkFTRlFvSUwyMHZNRFp0Y1RjU0JXVnVMVWRDR2dKSFFpZ0FQAQ',
    HEALTH: 'CAAqJQgKIh9DQkFTRVFvSUwyMHZNR3QwTlRFU0JXVnVMVWRDS0FBUAE',
    ENTERTAINMENT: 'CAAqKggKIiRDQkFTRlFvSUwyMHZNREpxYW5RU0JXVnVMVWRDR2dKSFFpZ0FQAQ',
    SPORTS: 'CAAqKggKIiRDQkFTRlFvSUwyMHZNRFp1ZEdvU0JXVnVMVWRDR2dKSFFpZ0FQAQ',
  },
  us: {
    NATION: 'CAAqIggKIhxDQkFTRHdvSkwyMHZNRGxqTjNjd0VnSmxiaWdBUAE',
    WORLD: 'CAAqJggKIiBDQkFTRWdvSUwyMHZNRGx1YlY4U0FtVnVHZ0pWVXlnQVAB',
    BUSINESS: 'CAAqJggKIiBDQkFTRWdvSUwyMHZNRGx6TVdZU0FtVnVHZ0pWVXlnQVAB',
    TECHNOLOGY: 'CAAqJggKIiBDQkFTRWdvSUwyMHZNRGRqTVhZU0FtVnVHZ0pWVXlnQVAB',
    SCIENCE: 'CAAqJggKIiBDQkFTRWdvSUwyMHZNRFp0Y1RjU0FtVnVHZ0pWVXlnQVAB',
    HEALTH: 'CAAqIQgKIhtDQkFTRGdvSUwyMHZNR3QwTlRFU0FtVnVLQUFQAQ',
    ENTERTAINMENT: 'CAAqJggKIiBDQkFTRWdvSUwyMHZNREpxYW5RU0FtVnVHZ0pWVXlnQVAB',
    SPORTS: 'CAAqJggKIiBDQkFTRWdvSUwyMHZNRFp1ZEdvU0FtVnVHZ0pWVXlnQVAB',
  },
  jp: { NATION: 'CAAqIQgKIhtDQkFTRGdvSUwyMHZNRE5mTTJRU0FtcGhLQUFQAQ', WORLD: 'CAAqJggKIiBDQkFTRWdvSUwyMHZNRGx1YlY4U0FtcGhHZ0pLVUNnQVAB', BUSINESS: 'CAAqJggKIiBDQkFTRWdvSUwyMHZNRGx6TVdZU0FtcGhHZ0pLVUNnQVAB', TECHNOLOGY: 'CAAqJggKIiBDQkFTRWdvSUwyMHZNRGRqTVhZU0FtcGhHZ0pLVUNnQVAB', SCIENCE: 'CAAqJggKIiBDQkFTRWdvSUwyMHZNRFp0Y1RjU0FtcGhHZ0pLVUNnQVAB', HEALTH: 'CAAqIQgKIhtDQkFTRGdvSUwyMHZNR3QwTlRFU0FtcGhLQUFQAQ', ENTERTAINMENT: 'CAAqJggKIiBDQkFTRWdvSUwyMHZNREpxYW5RU0FtcGhHZ0pLVUNnQVAB', SPORTS: 'CAAqJggKIiBDQkFTRWdvSUwyMHZNRFp1ZEdvU0FtcGhHZ0pLVUNnQVAB' },
  de: { NATION: 'CAAqIQgKIhtDQkFTRGdvSUwyMHZNRE0wTldnU0FtUmxLQUFQAQ', WORLD: 'CAAqJggKIiBDQkFTRWdvSUwyMHZNRGx1YlY4U0FtUmxHZ0pFUlNnQVAB', BUSINESS: 'CAAqJggKIiBDQkFTRWdvSUwyMHZNRGx6TVdZU0FtUmxHZ0pFUlNnQVAB', TECHNOLOGY: 'CAAqJggKIiBDQkFTRWdvSUwyMHZNRGRqTVhZU0FtUmxHZ0pFUlNnQVAB', SCIENCE: 'CAAqJggKIiBDQkFTRWdvSUwyMHZNRFp0Y1RjU0FtUmxHZ0pFUlNnQVAB', HEALTH: 'CAAqIQgKIhtDQkFTRGdvSUwyMHZNR3QwTlRFU0FtUmxLQUFQAQ', ENTERTAINMENT: 'CAAqJggKIiBDQkFTRWdvSUwyMHZNREpxYW5RU0FtUmxHZ0pFUlNnQVAB', SPORTS: 'CAAqJggKIiBDQkFTRWdvSUwyMHZNRFp1ZEdvU0FtUmxHZ0pFUlNnQVAB' },
  fr: { NATION: 'CAAqIggKIhxDQkFTRHdvSkwyMHZNR1k0YkRsakVnSm1jaWdBUAE', WORLD: 'CAAqJggKIiBDQkFTRWdvSUwyMHZNRGx1YlY4U0FtWnlHZ0pHVWlnQVAB', BUSINESS: 'CAAqJggKIiBDQkFTRWdvSUwyMHZNRGx6TVdZU0FtWnlHZ0pHVWlnQVAB', TECHNOLOGY: 'CAAqJggKIiBDQkFTRWdvSUwyMHZNRGRqTVhZU0FtWnlHZ0pHVWlnQVAB', SCIENCE: 'CAAqJggKIiBDQkFTRWdvSUwyMHZNRFp0Y1RjU0FtWnlHZ0pHVWlnQVAB', HEALTH: 'CAAqIQgKIhtDQkFTRGdvSUwyMHZNR3QwTlRFU0FtWnlLQUFQAQ', ENTERTAINMENT: 'CAAqJggKIiBDQkFTRWdvSUwyMHZNREpxYW5RU0FtWnlHZ0pHVWlnQVAB', SPORTS: 'CAAqJggKIiBDQkFTRWdvSUwyMHZNRFp1ZEdvU0FtWnlHZ0pHVWlnQVAB' },
  in: { NATION: 'CAAqIQgKIhtDQkFTRGdvSUwyMHZNRE55YXpBU0FtVnVLQUFQAQ', WORLD: 'CAAqJggKIiBDQkFTRWdvSUwyMHZNRGx1YlY4U0FtVnVHZ0pKVGlnQVAB', BUSINESS: 'CAAqJggKIiBDQkFTRWdvSUwyMHZNRGx6TVdZU0FtVnVHZ0pKVGlnQVAB', TECHNOLOGY: 'CAAqJggKIiBDQkFTRWdvSUwyMHZNRGRqTVhZU0FtVnVHZ0pKVGlnQVAB', SCIENCE: 'CAAqJggKIiBDQkFTRWdvSUwyMHZNRFp0Y1RjU0FtVnVHZ0pKVGlnQVAB', HEALTH: 'CAAqIQgKIhtDQkFTRGdvSUwyMHZNR3QwTlRFU0FtVnVLQUFQAQ', ENTERTAINMENT: 'CAAqJggKIiBDQkFTRWdvSUwyMHZNREpxYW5RU0FtVnVHZ0pKVGlnQVAB', SPORTS: 'CAAqJggKIiBDQkFTRWdvSUwyMHZNRFp1ZEdvU0FtVnVHZ0pKVGlnQVAB' },
  br: { NATION: 'CAAqIQgKIhtDQkFTRGdvSUwyMHZNREUxWm5JU0FuQjBLQUFQAQ', WORLD: 'CAAqJggKIiBDQkFTRWdvSUwyMHZNRGx1YlY4U0FuQjBHZ0pDVWlnQVAB', BUSINESS: 'CAAqJggKIiBDQkFTRWdvSUwyMHZNRGx6TVdZU0FuQjBHZ0pDVWlnQVAB', TECHNOLOGY: 'CAAqJggKIiBDQkFTRWdvSUwyMHZNRGRqTVhZU0FuQjBHZ0pDVWlnQVAB', SCIENCE: 'CAAqJggKIiBDQkFTRWdvSUwyMHZNRFp0Y1RjU0FuQjBHZ0pDVWlnQVAB', HEALTH: 'CAAqIQgKIhtDQkFTRGdvSUwyMHZNR3QwTlRFU0FuQjBLQUFQAQ', ENTERTAINMENT: 'CAAqJggKIiBDQkFTRWdvSUwyMHZNREpxYW5RU0FuQjBHZ0pDVWlnQVAB', SPORTS: 'CAAqJggKIiBDQkFTRWdvSUwyMHZNRFp1ZEdvU0FuQjBHZ0pDVWlnQVAB' },
  tw: { NATION: 'CAAqIQgKIhtDQkFTRGdvSUwyMHZNRFptTXpJU0FucG9LQUFQAQ', WORLD: 'CAAqJggKIiBDQkFTRWdvSUwyMHZNRGx1YlY4U0FucG9HZ0pVVnlnQVAB', BUSINESS: 'CAAqJggKIiBDQkFTRWdvSUwyMHZNRGx6TVdZU0FucG9HZ0pVVnlnQVAB', TECHNOLOGY: 'CAAqJggKIiBDQkFTRWdvSUwyMHZNRGRqTVhZU0FucG9HZ0pVVnlnQVAB', SCIENCE: 'CAAqJggKIiBDQkFTRWdvSUwyMHZNRFp0Y1RjU0FucG9HZ0pVVnlnQVAB', HEALTH: 'CAAqIQgKIhtDQkFTRGdvSUwyMHZNR3QwTlRFU0FucG9LQUFQAQ', ENTERTAINMENT: 'CAAqJggKIiBDQkFTRWdvSUwyMHZNREpxYW5RU0FucG9HZ0pVVnlnQVAB', SPORTS: 'CAAqJggKIiBDQkFTRWdvSUwyMHZNRFp1ZEdvU0FucG9HZ0pVVnlnQVAB' },
  sa: { NATION: 'CAAqIggKIhxDQkFTRHdvSkwyMHZNREY2TWpFMUVnSmhjaWdBUAE', WORLD: 'CAAqJggKIiBDQkFTRWdvSUwyMHZNRGx1YlY4U0FtRnlHZ0pUUVNnQVAB', BUSINESS: 'CAAqJggKIiBDQkFTRWdvSUwyMHZNRGx6TVdZU0FtRnlHZ0pUUVNnQVAB', TECHNOLOGY: 'CAAqJggKIiBDQkFTRWdvSUwyMHZNRGRqTVhZU0FtRnlHZ0pUUVNnQVAB', SCIENCE: 'CAAqJggKIiBDQkFTRWdvSUwyMHZNRFp0Y1RjU0FtRnlHZ0pUUVNnQVAB', HEALTH: 'CAAqIQgKIhtDQkFTRGdvSUwyMHZNR3QwTlRFU0FtRnlLQUFQAQ', ENTERTAINMENT: 'CAAqJggKIiBDQkFTRWdvSUwyMHZNREpxYW5RU0FtRnlHZ0pUUVNnQVAB', SPORTS: 'CAAqJggKIiBDQkFTRWdvSUwyMHZNRFp1ZEdvU0FtRnlHZ0pUUVNnQVAB' },
  ng: { NATION: 'CAAqIQgKIhtDQkFTRGdvSUwyMHZNRFZqWjNZU0FtVnVLQUFQAQ', WORLD: 'CAAqJggKIiBDQkFTRWdvSUwyMHZNRGx1YlY4U0FtVnVHZ0pPUnlnQVAB', BUSINESS: 'CAAqJggKIiBDQkFTRWdvSUwyMHZNRGx6TVdZU0FtVnVHZ0pPUnlnQVAB', TECHNOLOGY: 'CAAqJggKIiBDQkFTRWdvSUwyMHZNRGRqTVhZU0FtVnVHZ0pPUnlnQVAB', SCIENCE: 'CAAqJggKIiBDQkFTRWdvSUwyMHZNRFp0Y1RjU0FtVnVHZ0pPUnlnQVAB', HEALTH: 'CAAqIQgKIhtDQkFTRGdvSUwyMHZNR3QwTlRFU0FtVnVLQUFQAQ', ENTERTAINMENT: 'CAAqJggKIiBDQkFTRWdvSUwyMHZNREpxYW5RU0FtVnVHZ0pPUnlnQVAB', SPORTS: 'CAAqJggKIiBDQkFTRWdvSUwyMHZNRFp1ZEdvU0FtVnVHZ0pPUnlnQVAB' },
};

export function feedUrl(topic: string, editionId: string): string {
  const edition = editionById(editionId);
  if (!edition) throw new Error(`unknown edition: ${editionId}`);
  const ceid = encodeURIComponent(edition.ceid);
  const id = TOPIC_IDS[editionId]?.[topic];
  if (id) {
    return `https://news.google.com/rss/topics/${id}?hl=${edition.hl}&gl=${edition.gl}&ceid=${ceid}`;
  }
  return `https://news.google.com/rss/headlines/section/topic/${topic}?hl=${edition.hl}&gl=${edition.gl}&ceid=${ceid}`;
}

export { kstDate };

async function fetchFeed(
  fetchImpl: typeof fetch,
  topic: string,
  editionId: string,
  retryDelayMs = 4_000,
): Promise<EditionItem[]> {
  const edition = editionById(editionId)!;
  let lastError: unknown;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const response = await fetchImpl(feedUrl(topic, editionId), {
        headers: {
          'User-Agent': USER_AGENT,
          'Accept-Language': `${edition.hl},${edition.lang};q=0.9`,
        },
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
        // Warm the shared edge cache: identical Google News feeds fetched by
        // other Cloudflare properties may be served without hitting Google,
        // which matters because Google 503s Workers egress IPs.
        cf: { cacheTtl: 1800, cacheEverything: true },
      } as RequestInit);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const xml = await response.text();
      return dedupItems(
        parseGoogleNewsRss(xml).map((item) => ({
          title: item.title,
          url: item.link,
          source: item.source,
          publishedAt: item.publishedAt,
          lang: edition.lang,
          ed: editionId,
        })),
      ).slice(0, PER_FEED_LIMIT);
    } catch (error) {
      lastError = error;
      if (attempt === 0) await new Promise((resolve) => setTimeout(resolve, retryDelayMs));
    }
  }
  throw lastError;
}

export interface CollectResult {
  edition: Edition;
  failures: { feed: string; error: string }[];
}

/**
 * Builds the day's edition: every category's per-edition bucket is fetched
 * independently so one failing feed cannot sink the whole run. Throws when
 * nothing at all was collected so the caller keeps yesterday's edition.
 */
export async function collectEdition(
  fetchImpl: typeof fetch = fetch,
  now = new Date(),
  options: { retryDelayMs?: number } = {},
): Promise<CollectResult> {
  const jobs: { id: string; ed: string; topic: string }[] = [];
  for (const category of CATEGORIES) {
    for (const [ed, topic] of Object.entries(category.topics)) {
      if (topic) jobs.push({ id: category.id, ed, topic });
    }
  }

  // Fetch in small batches: dozens of parallel requests from one shared
  // egress IP is the fastest way to earn a 503 from Google.
  const results: PromiseSettledResult<{ id: string; ed: string; items: EditionItem[] }>[] = [];
  for (let start = 0; start < jobs.length; start += BATCH_SIZE) {
    results.push(
      ...(await Promise.allSettled(
        jobs.slice(start, start + BATCH_SIZE).map(async (job) => ({
          id: job.id,
          ed: job.ed,
          items: await fetchFeed(fetchImpl, job.topic, job.ed, options.retryDelayMs),
        })),
      )),
    );
  }

  const categories: Record<string, EditionCategoryBucket> = {};
  const failures: CollectResult['failures'] = [];
  let total = 0;
  for (const [index, result] of results.entries()) {
    if (result.status !== 'fulfilled') {
      const job = jobs[index];
      failures.push({
        feed: `${job.id}/${job.ed}`,
        error: result.reason instanceof Error ? result.reason.message : String(result.reason),
      });
      continue;
    }
    const { id, ed, items } = result.value;
    if (!items.length) continue;
    const bucket = (categories[id] ??= {});
    bucket[ed] = items;
    total += items.length;
  }
  if (total === 0) {
    const detail = failures.slice(0, 3).map((f) => `${f.feed}: ${f.error}`).join(' | ');
    throw new Error(`collect: every feed failed${detail ? ` (${detail})` : ''}`);
  }

  return {
    edition: {
      date: kstDate(now),
      generatedAt: now.toISOString(),
      categories,
    },
    failures,
  };
}
