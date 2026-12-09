# big5-news-collector

Daily Google News collector for the "Today's News Big 5" page on big5.uk.
Google throttles Cloudflare Workers egress IPs, so collection runs here on
GitHub Actions and POSTs the finished edition to `https://big5.uk/api/news/ingest`.

This repo is **public on purpose**: standard GitHub-hosted runners are free and
unmetered for public repos, so the main (private) monorepo's Actions quota no
longer matters. Keep secrets out of the code — only the ingest key is needed,
and it lives in repository secrets.

## Setup

1. Settings → Secrets and variables → Actions → add `NEWS_COLLECT_KEY`
   (same value as the `COLLECT_KEY` secret on the big5-web worker).
2. Actions → collect → Run workflow to test once.

## Run locally

```bash
npm ci
COLLECT_KEY=... npm run collect          # skips if today's edition is complete
FORCE=1 COLLECT_KEY=... npm run collect  # collect regardless
```

## Keeping it in sync

`src/` is a copy of the collector code from the monorepo
(`apps/news/worker/{collect,rss}.ts`, `packages/news/lib/{categories,edition}.ts`,
`packages/shared/locale.ts`), with imports rewritten to local paths. If feeds or
categories change there, copy them here too.

## Gotcha

GitHub disables scheduled workflows in a public repo after 60 days without repo
activity. If collection stops, re-enable it in the Actions tab (or push a commit).
