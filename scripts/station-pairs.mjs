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
 *  - people search for it: Google's suggestions for "<a> vs" or "<b> vs" name the other
 *    model exactly ("delta 3" does not count for "delta 3 classic");
 *  - at most 8 pairs per model, nearest in size and price first.
 * Prices are read here only to choose pairs. pairs.json holds ids, never prices.
 */

import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const stations = JSON.parse(readFileSync(join(ROOT, "src/data/stations/stations.json"), "utf8"));
const prices = JSON.parse(readFileSync(join(ROOT, "data/station-prices/prices.json"), "utf8"));
const SUGG_FILE = "data/station-search-suggestions-2026-12-08.json";
const sugg = JSON.parse(readFileSync(join(ROOT, SUGG_FILE), "utf8"));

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

// Search demand: which "<a> vs <b>" pairs Google suggests.
const esc = (w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const norm = (t) => t.toLowerCase().replace(/gen 2/g, "gen2").replace(/\s+/g, " ").trim();
const VARIANT = "(?!\\s*(plus|max|pro|ultra|classic|mini|lite|air|x|s|dc|v2|v3|gen ?\\d|gen2|\\d|-))";
const BRAND_WORDS = { jackery: "jackery", ecoflow: "ecoflow", bluetti: "bluetti", anker: "anker|solix", "anker-solix": "anker|solix", goal_zero: "goal zero", allpowers: "allpowers", renogy: "renogy", growatt: "growatt", dji: "dji", oupes: "oupes", vtoman: "vtoman", pecron: "pecron", fossibot: "fossibot", zendure: "zendure" };
const brandRe = (s) => new RegExp(`\\b(${BRAND_WORDS[s.brand] ?? esc(s.brand.replace(/-/g, " "))})\\b`);
function aliases(s) {
  const w = norm(s.model).replace(/^solix /, "").split(" ");
  const out = [{ re: new RegExp(`\\b${w.map(esc).join("\\s*")}\\b${VARIANT}`), full: true }];
  const firstNum = w.findIndex((x) => /\d/.test(x));
  // Short form ("jackery 2000 v2", "vs 1500 ultra"): only right after the brand name or at the start.
  if (firstNum > 0) out.push({ re: new RegExp(`(?:^|\\b(?:${BRAND_WORDS[s.brand] ?? esc(s.brand.replace(/-/g, " "))})\\s+)${w.slice(firstNum).map(esc).join("\\s*")}\\b${VARIANT}`), full: false });
  return out;
}
// The models a suggestion's tail names. A full-name match wins; a short form that fits more than one model is ambiguous and counts for none.
function namedIn(tail, askerBrand) {
  const full = pool.filter((o) => aliases(o).some((a) => a.full && a.re.test(tail)));
  if (full.length) return full;
  const short = pool.filter((o) => aliases(o).some((a) => !a.full && a.re.test(tail) && (brandRe(o).test(tail) || o.brand === askerBrand)));
  return short.length === 1 ? short : [];
}
const searched = new Set();
const evidence = {};
for (const [q, { id, sugg: list }] of Object.entries(sugg)) {
  if (!/ vs$/.test(q)) continue;
  const asker = stations.find((x) => x.id === id);
  if (!asker) continue;
  for (const t of list) {
    const tail = norm(t).split(" vs ").slice(1).join(" vs ");
    if (!tail) continue;
    for (const o of namedIn(tail, asker.brand)) {
      if (o.id === id) continue;
      const k = [id, o.id].sort().join("|");
      searched.add(k);
      (evidence[k] ??= []).push(t);
    }
  }
}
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
    cand.push({ ids: [a.id, b.id].sort(), dist: (size - 1) + (band - 1), d, searched: searched.has([a.id, b.id].sort().join("|")) });
  }
}
cand.sort((x, y) => x.dist - y.dist);
function cap(list) {
  const count = new Map();
  const out = [];
  for (const c of list) {
    const [a, b] = c.ids;
    if ((count.get(a) ?? 0) >= PER_MODEL || (count.get(b) ?? 0) >= PER_MODEL) continue;
    count.set(a, (count.get(a) ?? 0) + 1);
    count.set(b, (count.get(b) ?? 0) + 1);
    out.push(c.ids);
  }
  return out.sort((x, y) => x.join().localeCompare(y.join()));
}
// rivals: every same-size, same-price-band match (for model and alternatives pages).
// pairs: the rivals people also search head to head; only these get a /compare page.
// Searched pairs go first so every /compare page is also listed as a rival.
const rivals = cap([...cand.filter((c) => c.searched), ...cand.filter((c) => !c.searched)]);
const out = cap(cand.filter((c) => c.searched));
writeFileSync(join(ROOT, "data/station-pair-searches.json"), JSON.stringify(Object.fromEntries(out.map((ids) => [ids.join(" vs "), evidence[ids.join("|")]])), null, 1));
const noPrice = pool.filter((s) => price(s) == null).map((s) => s.id);
writeFileSync(
  join(ROOT, "src/data/stations/pairs.json"),
  JSON.stringify({
    rule: `rivals: same size (<=${MAX_SIZE}x capacity), same price band (<=${MAX_PRICE}x maker price), >=${MIN_DIFFS} specs differ by >=${MIN_PCT}%, <=${PER_MODEL} per model. pairs: rivals also searched head to head in Google suggestions (${SUGG_FILE})`,
    made: new Date().toISOString().slice(0, 10), pairs: out, rivals,
  }, null, 1),
);
console.log(`${searched.size} searched pairs; ${pool.length} eligible models, ${cand.length} qualifying, ${rivals.length} rivals, ${out.length} searched pairs kept. No price (no pairs): ${noPrice.join(", ") || "none"}`);
