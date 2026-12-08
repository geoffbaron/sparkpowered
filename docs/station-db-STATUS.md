# Power station database: status (Dec 8 2026)

Paused by Geoff on Dec 4, restarted Dec 8 ("yes restart it"). ALLPOWERS, Growatt and Renogy added Dec 8 (139 models); same day, a Chrome and manual pass filled the gaps, settled most conflicts and added 18 models: 157 models from 14 brands.

## Done on this branch (station-db)
- src/data/stations/stations.json: 157 models from 14 brands, every value with maker source URL and read date. Rules: src/data/stations/SCHEMA.md. Loader: src/data/stations/index.ts.
- data/station-prices/prices.json + history.jsonl: maker US prices read Dec 4 (outside src; the live site still lists no prices).
- src/lib/station-runtime.ts: hours = capacity x 0.85 (site's USABLE_FRACTION) / watts, EWEB surge check. 29 sourced devices in src/data/stations/devices.ts (+ devices-extra.json). Tests: tests/station-runtime.test.ts, tests/stations.test.ts.
- scripts/station-price-check.mjs: weekly read-only price and new-model check (not scheduled).
- scripts/station-db-report.mjs -> docs/station-db-quality.md.

## Dec 8 second pass (Chrome in its own tab + maker manuals)
- Core fields done (value found, or confirmed the maker does not publish it): 79% Anker to 100% Goal Zero and Zendure; most brands 94-99%. Per-model gaps: docs/station-db-quality.md.
- Conflicts: 98 recorded, 78 settled with the reason and source in each record's `conflicts[].resolved`; 20 still open, field left empty (maker publishes two figures).
- Added 18: EcoFlow TITAN 5000 / 5000 Plus / 5000 Classic, RIVER 2 Max 500, RIVER 2 (240), RIVER 3 Plus Smart Extra Battery 300 and 600; BLUETTI AC70, AC50B, AC50P, AC180P, AC200P L, PS72, Handsfree 2, B210, B500; OUPES UPS 1200 and UPS 1800.
- Skipped: EcoFlow RIVER 3 Plus (no US product page), DJI Power 500 (not on the DJI US store), Jackery Explorer 1000 Plus and Battery Pack 1000 Plus (sold out), Goal Zero Yeti X line and Yeti 1000 Core (sold out, older generation), BLUETTI B300/B300S (end of sale), X30/X60 (no AC output).
- data/station-prices/ignore-handles.json seeded: 172 reviewed store items that are not stations, bundles, colour variants or duplicates, each with its reason under `_why`. Ten possible models stay visible in the weekly report for a person to judge (older BLUETTI AC200P, EB70S, EP500/EP500Pro, AC300/AC500 inverter modules, Handsfree 1, B70; Jackery 1000 Plus and Battery Pack 1000 Plus).
- Merge rule: an older site figure (src/data/products.ts) never fills a field we checked on Dec 8 and found unpublished or in dispute.
- Tests raised: at least 150 models, 98% with capacity, 90% of AC units with continuous output. Full npm test passes.

## Left to do
1. Anker: support pages are script-only with no manuals; S2000, S5000, BP3000, BP3800 and C1000 Gen2 chemistry still open.
2. The 20 open conflicts (list in docs/station-db-quality.md, "Still open").
3. Spot-check: OUPES UPS 1200 (read from a page shared with the UPS 1800), Zendure (store shows the EU site; figures are the 100-120 V rows), BLUETTI Elite 200 V2 weight (manual 53.35 lb kept; page now says 44.5 lb).
4. Launch year: 34 models without one (feed dates are relisting dates, so not used).
5. Amazon prices: none read. Needs the Product Advertising API or a manual pass.
6. Remove the worktree after merge.
