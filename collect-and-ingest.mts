/**
 * Collects today's edition and POSTs it to the site's /api/news/ingest endpoint.
 * Runs outside Cloudflare because Google News throttles Workers egress IPs.
 *
 *   COLLECT_KEY=... npx tsx collect-and-ingest.mts
 *   FORCE=1 ...      collect even if today's edition is already complete
 */
import { CATEGORIES } from './src/categories';
import { kstDate, type Edition } from './src/edition';
import { collectEdition } from './src/collect';

const base = (process.env.NEWS_BASE_URL ?? 'https://big5.uk/api/news').replace(/\/$/, '');
const key = process.env.COLLECT_KEY ?? '';
if (!key) {
  console.error('COLLECT_KEY is not set');
  process.exit(1);
}

// The workflow fires a few times each morning; once a complete edition is
// live, later runs stop here so a throttled retry can't overwrite a good one.
if (!process.env.FORCE) {
  try {
    const res = await fetch(`${base}/edition?date=${kstDate()}`);
    if (res.ok) {
      const existing = (await res.json()) as Edition;
      if (CATEGORIES.every((c) => existing.categories?.[c.id])) {
        console.log('edition already complete for', existing.date, '— skipping');
        process.exit(0);
      }
    }
  } catch (error) {
    console.warn('could not check existing edition, collecting anyway:', error);
  }
}

const { edition, failures } = await collectEdition();
console.log('collected', edition.date, 'categories:', Object.keys(edition.categories).length);
if (failures.length) console.log('partial failures:', failures);

const response = await fetch(`${base}/ingest`, {
  method: 'POST',
  headers: { 'content-type': 'application/json', 'x-collect-key': key },
  body: JSON.stringify({ edition }),
});
console.log('ingest →', response.status, await response.text());
if (!response.ok) process.exit(1);
