# Power station database: status at pause (Dec 4 2026)

Paused by Geoff on Dec 4 ("pause this work till Monday"). Resume Dec 7.

## Done on this branch (station-db)
- src/data/stations/stations.json: 123 models from 11 brands, every value with maker source URL and read date. Rules: src/data/stations/SCHEMA.md. Loader: src/data/stations/index.ts.
- data/station-prices/prices.json + history.jsonl: maker US prices read Dec 4 (outside src; the live site still lists no prices).
- src/lib/station-runtime.ts: hours = capacity x 0.85 (site's USABLE_FRACTION) / watts, EWEB surge check. 29 sourced devices in src/data/stations/devices.ts (+ devices-extra.json). Tests: tests/station-runtime.test.ts, tests/stations.test.ts.
- scripts/station-price-check.mjs: weekly read-only price and new-model check (not scheduled).
- scripts/station-db-report.mjs -> docs/station-db-quality.md.

## Left to do
1. ALLPOWERS, Growatt and Renogy: not collected (agent stopped at pause). About 18 models.
2. Fill gaps: maker spec tables are script-rendered and Shopify stores rate-limited automated reads (HTTP 429), so most records come from the feed text only. Next pass: read spec tables in Chrome (own tab) and download large manuals with curl + pdftotext. Biggest gaps: weight, size, outlet counts, solar voltage, AC charge time, warranty, expandable. Thinnest records: EcoFlow DELTA 3800 Gen4 / Pro 3 / Pro Ultra, Bluetti Elite 300/400 and Apex 300, Jackery (no manuals), Pecron/Oupes/Vtoman (feed only).
3. Not yet added: EcoFlow TITAN 5000 and RIVER 3 Plus, DJI Power 500, OUPES UPS units.
4. Resolve the 36 conflicts in docs/station-db-quality.md (17 are Dec 4 read vs older src/data/products.ts values).
5. Amazon prices: none read. Needs the Product Advertising API (if Geoff's Associates account qualifies) or a manual pass.
6. Seed data/station-prices/ignore-handles.json with reviewed non-station handles so the weekly report shows only new ones.
7. Target 150 models; tests/stations.test.ts thresholds (100 models, 85% with capacity and AC output) should rise as gaps close.

Note: the test files for affiliate links, ask-spark, ev-safety, no-prices and structured-data fail in this worktree only because the symlinked node_modules lacks next and @anthropic-ai/sdk; run npm install in the worktree before trusting a full npm test.
