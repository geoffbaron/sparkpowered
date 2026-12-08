#!/usr/bin/env node
/**
 * Turns Google autocomplete suggestions (US English) into the list of
 * "will it run" and "alternatives" pages people actually search for.
 *   node scripts/station-intent.mjs <autocomplete.json>  -> src/data/stations/search-intent.json
 * Input: { "<query>": { id, sugg: [suggestions] } }, gathered with an honest
 * user agent at one request every ~1.6 s from suggestqueries.google.com.
 * A suggestion counts only if it names the model itself and the device.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const ac = JSON.parse(readFileSync(process.argv[2], "utf8"));
const stations = JSON.parse(readFileSync(join(ROOT, "src/data/stations/stations.json"), "utf8"));

// Order matters: specific before general.
const DEVICES = [
  [/mini[- ]?fridge/, "mini-fridge"], [/starlink mini/, "starlink-mini"], [/starlink/, "starlink"],
  [/refrigerator|fridge/, "fridge"], [/freezer/, "freezer"], [/cpap|bipap/, "cpap"],
  [/space heater|\bheater\b/, "space-heater"], [/sump pump/, "sump-half"], [/well pump/, "well-pump"],
  [/portable (ac|air conditioner)/, "portable-ac"], [/window (ac|unit)|air conditioner|\bac unit\b/, "window-ac"],
  [/microwave/, "microwave"], [/furnace/, "furnace-blower"],
];
const words = (s) => s.toLowerCase().replace(/^solix /, "").split(/\s+/).filter((w) => w.length > 0);

const models = {};
for (const [q, { id, sugg }] of Object.entries(ac)) {
  const s = stations.find((x) => x.id === id);
  if (!s) continue;
  const key = words(s.model);
  // The model's words in order, not followed by a longer variant's word ("delta 3" must not match "delta 3 plus").
  const esc = (w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const re = new RegExp(`\\b${key.map(esc).join("\\s*")}\\b(?!\\s*(plus|max|pro|ultra|classic|mini|lite|air|x|s|dc|v2|gen ?\\d|\\d))`);
  const namesModel = (t) => re.test(t.replace(/gen 2/g, "gen2"));
  for (const t of sugg) {
    const low = t.toLowerCase();
    if (!namesModel(low) || low === q.toLowerCase()) continue;
    if (/alternative/.test(low) && !/alternativen|alternative zu/.test(low)) {
      (models[id] ??= {}).alternatives = [...new Set([...(models[id].alternatives ?? []), t])];
    }
    if (/\brun|power|last|how long/.test(low)) {
      const hit = DEVICES.find(([re]) => re.test(low));
      if (hit) {
        const m = (models[id] ??= {});
        m.run = m.run ?? [];
        if (!m.run.some((r) => r.query === t)) m.run.push({ device: hit[1], query: t });
      }
    }
  }
}
writeFileSync(join(ROOT, "src/data/stations/search-intent.json"), JSON.stringify({ checked: new Date().toISOString().slice(0, 10), source: "Google autocomplete suggestions, US English (suggestqueries.google.com), for '<model>', '<model> run', 'can <model> run', '<model> vs', '<model> alternative'", models }, null, 1));
const runs = Object.values(models).reduce((n, m) => n + new Set((m.run ?? []).map((r) => r.device)).size, 0);
const alts = Object.values(models).filter((m) => m.alternatives).length;
console.log(`${Object.keys(models).length} models with intent; ${runs} model x device run searches; ${alts} alternatives searches`);
