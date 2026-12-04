# Power station database: schema and rules

Phase 1 of the Spark Powered rebuild (plan: `~/Grant/projects/sparkpowered-rebuild-plan.md`, approved Dec 4 2026).

Files:
- `src/data/stations/stations.json`: every model and its specs. One record per model.
- `src/data/stations/index.ts`: typed loader (`STATIONS`, `station(id)`, `specValue`).
- `data/station-prices/prices.json` (repo root, outside `src`): latest US price per model at the maker and Amazon, with date and link. Kept outside `src` on purpose: the live site lists no product prices (Nov 24 2026, `tests/no-prices.test.ts`), and nothing in `src` may read this file until Geoff decides how prices show.
- `data/station-prices/history.jsonl`: one line per price reading, append-only.

## Rules
- Every spec value comes from the maker: its US product page, spec sheet or user manual. `src` is the exact URL; `pg` is the manual page number when the value came from a PDF.
- `at` is the date (YYYY-MM-DD) the value was read.
- A value the maker does not publish is `null`, never a guess, never a reseller's or reviewer's figure.
- When two maker sources disagree, keep the value from the most specific source (manual over marketing page, unless the manual is older than a hardware revision) and list both in `conflicts`.
- No prose written for pages. `notes` hold only short facts copied from the maker (e.g. "surge figure is for resistive loads only").

## Record
```json
{
  "id": "ecoflow-delta-3-plus",
  "brand": "ecoflow",
  "model": "DELTA 3 Plus",
  "kind": "station",                 // station | expansion-battery | home-backup
  "makerUrl": "https://us.ecoflow.com/products/delta-3-plus-portable-power-station",
  "manualUrl": "https://...pdf",      // or null
  "shopify": { "host": "us.ecoflow.com", "handle": "delta-3-plus-portable-power-station", "variant": "base unit variant title or null" },
  "amazonAsin": null,
  "specs": {
    "capacityWh":      { "v": 1024, "src": "https://...", "pg": null, "at": "2026-12-04" },
    ...
  },
  "conflicts": [ { "field": "acSurgeW", "values": [2000, 2400], "srcs": ["https://a", "https://b"], "note": "manual p.12 vs product page" } ],
  "notes": []
}
```

## Spec fields (all optional keys; missing key = not yet looked up, `v: null` = maker does not publish it)
| key | unit / type |
|---|---|
| capacityWh | Wh, rated |
| chemistry | "LFP" \| "NMC" \| "NCA" \| "Na-ion" \| "semi-solid LFP" |
| cycles | count to the stated % |
| cyclesToPct | % capacity remaining at `cycles` |
| acContinuousW | W, rated continuous AC output (normal mode, not boost/lifting) |
| acSurgeW | W, peak/surge |
| acBoostW | W, resistive "X-Boost" / "Power Lifting" / "SurgePad" figure, if any |
| acVolts | "120V" \| "120/240V" |
| acOutlets | count of AC outlets (all types) |
| tt30 | count of TT-30 RV outlets |
| l1430 | count of L14-30 outlets |
| usbCPorts | count |
| usbCMaxW | W, highest single USB-C port |
| usbAPorts | count |
| car12vOutlets | count of 12 V car outlets |
| dcOutlets | count of other DC outlets (5521, Anderson out) |
| wirelessCharging | true/false |
| solarInputW | W, maximum total solar input |
| solarVocMin | V, lowest solar input voltage |
| solarVocMax | V, highest solar input voltage |
| solarInputs | count of separate solar inputs |
| acChargeW | W, maximum AC charging input |
| acChargeTimeMin | minutes 0-100% on AC at the fastest stated setting |
| acChargeTo80Min | minutes 0-80% on AC, if stated |
| weightLb | lb (convert from kg x 2.20462, round to 0.1, say so in `note`) |
| lengthIn, widthIn, heightIn | inches (convert from mm / 25.4, round to 0.1) |
| warrantyYears | years, standard US warranty (not extended registration offers; put those in notes) |
| upsMs | ms switchover in UPS/EPS mode; null if the maker states no figure |
| expandable | true/false |
| maxCapacityWh | Wh with the most add-on batteries |
| compatibleBatteries | array of record ids of add-on batteries |
| launchYear | year first sold in the US (from the maker's launch news or the feed's publish date; say which in `note`) |

Each spec object may carry `"note"` for a conversion or a caveat.
