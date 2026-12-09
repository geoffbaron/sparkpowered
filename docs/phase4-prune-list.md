# Phase 4: prune and point (draft for Geoff's OK, Dec 8 2026)

Nothing on this list has been done. Each line needs Geoff's OK before it changes on the live site.

Most of the plan's prune list already happened on Nov 24 2026 (src/lib/removed.ts): kayaks, fish finders, emergency food and water, radios, Christmas lights, the 51 state pages, e-bikes, RV and boat pages all redirect now. What is left:

Traffic: LastLap, last 90 days, 996 visitors. Top pages: / (319), /off-grid-solar-calculator (60, already redirected), /best-portable-power-stations (34, already redirected), /home-backup/hookup-picker (32), /home-energy (30), /power-outage-backup-calculator (23), /compare/anker-solix-vs-ecoflow (21), /off-grid (21). Anything not listed had fewer than 21 visits in 90 days.

## Change (needs OK)

| # | What | Now | Proposed | Why |
|---|---|---|---|---|
| 1 | Home page `/` | Home backup guide hub | The finder plus the database: "Which power station do I need?" finder on top, then the size bands from /power-stations, then the home backup guides | Plan, Phase 4. The home page is the most visited page (319) |
| 2 | 5 old "what it runs" pages (`/power-stations/<id>/what-it-runs`: Anker C1000 Gen 2, C2000 Gen 2, BLUETTI AC180, Elite 200 V2, Elite 300) | Hand-built from the older product list | 301 each to its new model page (`/power-stations/anker-solix-c1000-gen2` etc.) after moving its FAQ answers across | The new model pages carry the same run table from the newer database; two pages per model on one question compete with each other |
| 3 | `/ev-charger-tripping-gfci`, `/ev-charger-extension-cord` | Live | 301 to `/home-backup` | Off topic (EV charging). Fewer than 21 visits each in 90 days (plan: keep EV pages only if they get visits) |
| 4 | `/states` | One table of state electricity prices | Keep for now | Linked from the outage calculator; recheck visits in January |
| 5 | `/generator-runtime-calculator` | Live | Keep | Same job (outage power) and a tool |
| 6 | `/ask` (Ask Spark chat) | Live, 4 uses in 90 days | Keep until the finder has a month of use, then decide | Plan: plain-words chat only if the finder gets used |
| 7 | Older product list `src/data/products.ts` | Feeds the curated comparisons and old pages | Move those pages onto the station database, then retire it | Two product lists can drift apart |
| 8 | `/methodology` | Covers energy prices, solar and the Go Electric planner | Already updated on the branch with the station database section; drop the Go Electric section if #3 goes | One real "how we get the numbers" page |

## Not touched
- Nov 24 redirects stay, except five that now point at the new data pages (Geoff OK'd the Phase 2/3 pages on Dec 9): `/best-power-station-for-cpap` to `/best/power-station-for-cpap`, and four old `/compare/...` addresses to the matching new head-to-heads (two of them now serve the new page directly).
