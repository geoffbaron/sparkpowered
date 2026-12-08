#!/usr/bin/env node
/**
 * Picks the "X vs Y" pairs for /compare/<a>-vs-<b> from the station database.
 *   node scripts/station-pairs.mjs   -> src/data/stations/pairs.json
 *
 * A pair is built only when:
 *  - both are whole units with stated capacity and continuous AC output, still sold;
 *  - same size: the bigger battery is at most 25% bigger;
 *  - same price band: the dearer maker price is at most 30% above the cheaper
 *    (both prices read from the makers' US stores; models without a price get no pairs);
 *  - the numbers really differ: at least 3 of the ranked specs differ by 10% or more;
 *  - at most 8 pairs per model, nearest in size and price first.
 * Prices are read here only to choose pairs. pairs.json holds ids, never prices.
 */

import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const stations = JSON.parse(readFileSync(join(ROOT, "src/data/stations/stations.json"), "utf8"));
const prices = JSON.parse(readFileSync(join(ROOT, "data/station-prices/prices.json"), "utf8"));

const MAX_SIZE = 1.25;
const MAX_PRICE = 1.3;
const MIN_DIFFS = 3;
const MIN_PCT = 10;
const PER_MODEL = 8;
const RANKED = { capacityWh: "high", acContinuousW: "high", acSurgeW: "high", acOutlets: "high", solarInputW: "high", acChargeTimeMin: "low", upsMs: "low", weightLb: "low", maxCapacityWh: "high", warrantyYears: "high" };

const num = (s, k) => (typeof s.specs[k]?.v === "number" ? s.specs[k].v : null);
const price = (s) => prices[s.id]?.makerUsd?.v ?? null;
const ok = (s) => s.kind !== "expansion-battery" && num(s, "capacityWh") != null && num(s, "acContinuousW") != null && !s.notes.some((n) => /discontinued/i.test(n));
const ratio = (x, y) => Math.max(x, y) / Math.min(x, y);

function diffs(a, b) {
  let n = 0;
  for (const k of Object.keys(RANKED)) {
    const va = num(a, k), vb = num(b, k);
    if (va == null || vb == null || va === vb) continue;
    const lo = Math.min(va, vb);
    if (lo > 0 && ((Math.max(va, vb) - lo) / lo) * 100 < MIN_PCT) continue;
    n++;
  }
  return n;
}

const pool = stations.filter(ok);
const cand = [];
for (let i = 0; i < pool.length; i++) {
  for (let j = i + 1; j < pool.length; j++) {
    const a = pool[i], b = pool[j];
    const pa = price(a), pb = price(b);
    if (pa == null || pb == null) continue;
    const size = ratio(num(a, "capacityWh"), num(b, "capacityWh"));
    const band = ratio(pa, pb);
    if (size > MAX_SIZE || band > MAX_PRICE) continue;
    const d = diffs(a, b);
    if (d < MIN_DIFFS) continue;
    cand.push({ ids: [a.id, b.id].sort(), dist: (size - 1) + (band - 1), d });
  }
}
cand.sort((x, y) => x.dist - y.dist);
const count = new Map();
const out = [];
for (const c of cand) {
  const [a, b] = c.ids;
  if ((count.get(a) ?? 0) >= PER_MODEL || (count.get(b) ?? 0) >= PER_MODEL) continue;
  count.set(a, (count.get(a) ?? 0) + 1);
  count.set(b, (count.get(b) ?? 0) + 1);
  out.push(c.ids);
}
out.sort((x, y) => x.join().localeCompare(y.join()));
const noPrice = pool.filter((s) => price(s) == null).map((s) => s.id);
writeFileSync(
  join(ROOT, "src/data/stations/pairs.json"),
  JSON.stringify({ rule: `same size (<=${MAX_SIZE}x capacity), same price band (<=${MAX_PRICE}x maker price), >=${MIN_DIFFS} specs differ by >=${MIN_PCT}%, <=${PER_MODEL} per model`, made: new Date().toISOString().slice(0, 10), pairs: out }, null, 1),
);
console.log(`${pool.length} eligible models, ${cand.length} qualifying pairs, ${out.length} kept. No price (no pairs): ${noPrice.join(", ") || "none"}`);
