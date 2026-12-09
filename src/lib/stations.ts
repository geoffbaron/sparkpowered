/**
 * Helpers for the pages built from the power station database
 * (src/data/stations). Every number shown comes from a spec record with its
 * maker source; run times come only from src/lib/station-runtime.ts (the
 * site's one formula). No prices: the database's prices live outside src.
 */

import { STATIONS, specValue, runtimeStation, type Station, type SpecKey, type StationBrand } from "@/data/stations";
import { DEVICES, type Device } from "@/data/stations/devices";
import { runtimeFor, USABLE_FRACTION, type Fit } from "@/lib/station-runtime";
import pairs from "@/data/stations/pairs.json";
import { REMOVED } from "@/lib/removed";

const REMOVED_SOURCES = new Set(REMOVED.map((r) => r.source));

export const BRAND_NAME: Record<StationBrand, string> = {
  ecoflow: "EcoFlow", bluetti: "BLUETTI", jackery: "Jackery", anker: "Anker SOLIX", goalzero: "Goal Zero",
  dji: "DJI", pecron: "PECRON", oupes: "OUPES", vtoman: "VTOMAN", allpowers: "ALLPOWERS", growatt: "Growatt",
  renogy: "Renogy", fossibot: "FOSSiBOT", zendure: "Zendure",
};

/** Date the pages built from the database were last regenerated against it. */
export const STATIONS_PAGES_UPDATED = "2026-12-08";

export const stationName = (s: Station) => `${BRAND_NAME[s.brand]} ${s.model.replace(/^SOLIX /, "")}`;

const num = (s: Station, k: SpecKey) => {
  const v = specValue(s, k);
  return typeof v === "number" ? v : null;
};
export { num as specNum };

const discontinued = (s: Station) => s.notes.some((n) => /discontinued/i.test(n));

/**
 * Models that get pages: whole units (not add-on batteries) with a stated
 * capacity and a stated continuous AC rating, still sold. DC-only units are
 * left out: the site is about running a home's AC appliances in an outage.
 */
export const PAGE_STATIONS: Station[] = STATIONS.filter(
  (s) => s.kind !== "expansion-battery" && num(s, "capacityWh") != null && num(s, "acContinuousW") != null && !discontinued(s),
);

export const isPageStation = (id: string) => PAGE_STATIONS.some((s) => s.id === id);
export const pageStation = (id: string) => PAGE_STATIONS.find((s) => s.id === id) ?? null;
export const stationPath = (id: string) => `/power-stations/${id}`;

/** The five older hand-built "what it runs" pages, keyed by database id. */
export const OLD_WHAT_IT_RUNS: Record<string, string> = {
  "anker-solix-c1000-gen2": "/power-stations/anker-solix-c1000-gen-2/what-it-runs",
  "anker-solix-c2000-gen2": "/power-stations/anker-solix-c2000-gen-2/what-it-runs",
  "bluetti-ac180": "/power-stations/bluetti-ac180/what-it-runs",
  "bluetti-elite-200-v2": "/power-stations/bluetti-elite-200-v2/what-it-runs",
  "bluetti-elite-300": "/power-stations/bluetti-elite-300/what-it-runs",
};

/* ---------- formatting ---------- */

export const fmtWh = (wh: number) => (wh >= 1000 ? `${(wh / 1000).toLocaleString("en-US", { maximumFractionDigits: 2 })} kWh` : `${Math.round(wh).toLocaleString("en-US")} Wh`);
export const fmtW = (w: number) => `${Math.round(w).toLocaleString("en-US")} W`;
export function fmtHours(h: number): string {
  if (!Number.isFinite(h)) return "no limit";
  if (h < 1) return `about ${Math.max(1, Math.round(h * 60))} minutes`;
  if (h < 10) {
    const v = Math.round(h * 2) / 2;
    return `about ${v.toLocaleString("en-US")} ${v === 1 ? "hour" : "hours"}`;
  }
  if (h < 48) return `about ${Math.round(h)} hours`;
  return `about ${(Math.round((h / 24) * 2) / 2).toLocaleString("en-US")} days`;
}

/* ---------- run times ---------- */

/** The devices shown in "what it runs" tables, in this order. */
export const TABLE_DEVICES = [
  "fridge", "freezer", "cpap", "cpap-dry", "starlink", "tv", "laptop", "led", "microwave", "coffee-maker",
  "space-heater", "sump-third", "sump-half", "well-pump", "furnace-blower", "window-ac",
] as const;

export const device = (id: string) => {
  const d = DEVICES.find((x) => x.id === id);
  if (!d) throw new Error(`Unknown device ${id}`);
  return d;
};

export interface RunRow {
  device: Device;
  hours: number;
  fit: Fit;
  /** "1,024 Wh x 0.85 = 870 Wh usable, / 95 W = about 9 hours" */
  working: string;
}

export function runRow(s: Station, d: Device): RunRow | null {
  const rs = runtimeStation(s);
  if (!rs) return null;
  const r = runtimeFor(rs, d);
  const working = `${Math.round(rs.capacityWh).toLocaleString("en-US")} Wh x ${USABLE_FRACTION} = ${Math.round(r.usableWh).toLocaleString("en-US")} Wh usable, / ${Math.round(d.avgW).toLocaleString("en-US")} W = ${fmtHours(r.hours).replace(/^about /, "")}`;
  return { device: d, hours: r.hours, fit: r.fit, working };
}

export const runTable = (s: Station) => TABLE_DEVICES.map((id) => runRow(s, device(id))).filter((r): r is RunRow => r != null);

export const FIT_TEXT: Record<Fit, string> = {
  runs: "Runs it",
  "start-unconfirmed": "Start not confirmed",
  "too-big": "Too big",
  unknown: "Output not stated",
};

/** One line on why a fit came out the way it did, from the same numbers. */
export function fitWhy(s: Station, d: Device, fit: Fit): string {
  const cont = num(s, "acContinuousW");
  const surge = num(s, "acSurgeW");
  if (d.runW === 0) return "a small load; the source gives an average, not a running-watts figure";
  if (fit === "too-big") return `needs ${fmtW(d.runW)} running; this unit's continuous output is ${fmtW(cont ?? 0)}`;
  if (fit === "start-unconfirmed")
    return surge == null
      ? `needs ${fmtW(d.runW + d.startW)} for a moment to start; the maker states no surge figure`
      : `needs ${fmtW(d.runW + d.startW)} for a moment to start; the stated surge is ${fmtW(surge)}`;
  if (d.startW > 0) return `${fmtW(d.runW)} running + ${fmtW(d.startW)} to start fits under ${fmtW(surge ?? cont ?? 0)}`;
  return `${fmtW(d.runW)} running fits under ${fmtW(cont ?? 0)}`;
}

/* ---------- comparisons ---------- */

export type Pair = { a: string; b: string; slug: string };

/** Same size, same price band, numbers that differ, and searched head to head: chosen by scripts/station-pairs.mjs. */
export const PAIRS: Pair[] = (pairs as unknown as { pairs: [string, string][] }).pairs
  .filter(([a, b]) => isPageStation(a) && isPageStation(b))
  .map(([a, b]) => ({ a, b, slug: `${a}-vs-${b}` }))
  // Keep the Nov 24 2026 cuts: a comparison that was removed and redirected stays removed.
  .filter((p) => !REMOVED_SOURCES.has(`/compare/${p.slug}`));

/** Every same-size, same-price-band rival (model and alternatives pages). Only those in PAIRS get a /compare page. */
export const RIVALS: Pair[] = (pairs as unknown as { rivals: [string, string][] }).rivals
  .filter(([a, b]) => isPageStation(a) && isPageStation(b))
  .map(([a, b]) => ({ a, b, slug: `${a}-vs-${b}` }));
export const rivalsFor = (id: string) => RIVALS.filter((p) => p.a === id || p.b === id);
export const hasComparePage = (p: Pair) => PAIRS.some((x) => x.slug === p.slug);

export const pairBySlug = (slug: string) => PAIRS.find((p) => p.slug === slug) ?? null;
export const pairsFor = (id: string) => PAIRS.filter((p) => p.a === id || p.b === id);
export const rivalOf = (p: Pair, id: string) => (p.a === id ? p.b : p.a);

export interface CompareRow {
  key: SpecKey | "runFridge";
  label: string;
  /** How a lead on this row reads in a sentence: "a bigger battery". */
  phrase?: string;
  better?: "high" | "low";
  show: (s: Station) => string;
  value: (s: Station) => number | string | boolean | null;
}

const yesNo = (v: boolean | null) => (v == null ? "Not stated" : v ? "Yes" : "No");
const stated = <T,>(s: Station, k: SpecKey, f: (v: T) => string) => {
  const sp = s.specs[k];
  if (!sp) return "Not found";
  if (sp.v == null) return "Not published";
  return f(sp.v as T);
};

export const COMPARE_ROWS: CompareRow[] = [
  { key: "capacityWh", label: "Battery capacity", phrase: "a bigger battery", better: "high", value: (s) => num(s, "capacityWh"), show: (s) => stated<number>(s, "capacityWh", fmtWh) },
  { key: "acContinuousW", label: "Continuous AC output", phrase: "more continuous output", better: "high", value: (s) => num(s, "acContinuousW"), show: (s) => stated<number>(s, "acContinuousW", fmtW) },
  { key: "acSurgeW", label: "Surge (peak)", phrase: "a higher surge rating", better: "high", value: (s) => num(s, "acSurgeW"), show: (s) => stated<number>(s, "acSurgeW", fmtW) },
  { key: "chemistry", label: "Battery chemistry", value: (s) => specValue(s, "chemistry") as string | null, show: (s) => stated<string>(s, "chemistry", (v) => v) },
  { key: "cycles", label: "Rated cycles", value: (s) => num(s, "cycles"), show: (s) => stated<number>(s, "cycles", (v) => `${v.toLocaleString("en-US")}${num(s, "cyclesToPct") ? ` to ${num(s, "cyclesToPct")}%` : ""}`) },
  { key: "acOutlets", label: "AC outlets", phrase: "more AC outlets", better: "high", value: (s) => num(s, "acOutlets"), show: (s) => stated<number>(s, "acOutlets", String) },
  { key: "acVolts", label: "AC voltage", value: (s) => specValue(s, "acVolts") as string | null, show: (s) => stated<string>(s, "acVolts", (v) => v) },
  { key: "solarInputW", label: "Max solar input", phrase: "more solar input", better: "high", value: (s) => num(s, "solarInputW"), show: (s) => stated<number>(s, "solarInputW", fmtW) },
  { key: "acChargeTimeMin", label: "Wall charge, 0-100%", phrase: "faster wall charging", better: "low", value: (s) => num(s, "acChargeTimeMin"), show: (s) => stated<number>(s, "acChargeTimeMin", (v) => `${v} min`) },
  { key: "upsMs", label: "Backup switchover (UPS)", phrase: "faster backup switchover", better: "low", value: (s) => num(s, "upsMs"), show: (s) => stated<number>(s, "upsMs", (v) => `${v} ms`) },
  { key: "weightLb", label: "Weight", phrase: "less weight", better: "low", value: (s) => num(s, "weightLb"), show: (s) => stated<number>(s, "weightLb", (v) => `${v} lb`) },
  { key: "maxCapacityWh", label: "Expands to", phrase: "more room to expand", better: "high", value: (s) => num(s, "maxCapacityWh"), show: (s) => (num(s, "maxCapacityWh") != null ? fmtWh(num(s, "maxCapacityWh")!) : specValue(s, "expandable") === false ? "Not expandable" : stated<number>(s, "maxCapacityWh", fmtWh)) },
  { key: "warrantyYears", label: "Warranty", phrase: "a longer warranty", better: "high", value: (s) => num(s, "warrantyYears"), show: (s) => stated<number>(s, "warrantyYears", (v) => `${v} years`) },
];

/** Rows where both have a number and one is better by at least `minPct` percent. */
export function differences(a: Station, b: Station, minPct = 10) {
  const out: { row: CompareRow; winner: Station; loser: Station; va: number; vb: number }[] = [];
  for (const row of COMPARE_ROWS) {
    if (!row.better) continue;
    const va = row.value(a);
    const vb = row.value(b);
    if (typeof va !== "number" || typeof vb !== "number" || va === vb) continue;
    const hi = Math.max(va, vb);
    const lo = Math.min(va, vb);
    if (lo > 0 && ((hi - lo) / lo) * 100 < minPct) continue;
    const aWins = row.better === "high" ? va > vb : va < vb;
    out.push({ row, winner: aWins ? a : b, loser: aWins ? b : a, va, vb });
  }
  return out;
}

/** The maker sources behind a set of models, one entry per distinct URL. */
export function sourcesFor(list: Station[], keys: SpecKey[] = [...COMPARE_ROWS.map((r) => r.key as SpecKey)]) {
  const seen = new Map<string, { name: string; url: string; detail: string }>();
  for (const s of list) {
    for (const k of keys) {
      const sp = s.specs[k];
      if (!sp?.src) continue;
      const key = sp.src;
      const prev = seen.get(key);
      const what = `${stationName(s)}${sp.pg ? `, p.${sp.pg}` : ""}`;
      if (prev) {
        if (!prev.detail.includes(what)) prev.detail = `${prev.detail}; ${what}`;
      } else {
        seen.set(key, { name: /\.pdf/i.test(key) ? `${BRAND_NAME[s.brand]} manual (PDF)` : `${BRAND_NAME[s.brand]} product page`, url: key, detail: `${what}, read ${sp.at}` });
      }
    }
  }
  return [...seen.values()];
}

export const byCapacity = (a: Station, b: Station) => (num(a, "capacityWh") ?? 0) - (num(b, "capacityWh") ?? 0);

/* ---------- slim data for the calculator and finder (client side) ---------- */

export interface SlimStation {
  id: string;
  name: string;
  brand: string;
  home: boolean;
  capacityWh: number;
  acContinuousW: number;
  acSurgeW: number | null;
  weightLb: number | null;
  volts240: boolean;
  upsMs: number | null;
  maxCapacityWh: number | null;
}

export interface SlimDevice {
  id: string;
  label: string;
  avgW: number;
  runW: number;
  startW: number;
}

export const slimStations = (): SlimStation[] =>
  [...PAGE_STATIONS].sort(byCapacity).map((s) => ({
    id: s.id,
    name: stationName(s),
    brand: BRAND_NAME[s.brand],
    home: s.kind === "home-backup",
    capacityWh: num(s, "capacityWh")!,
    acContinuousW: num(s, "acContinuousW")!,
    acSurgeW: num(s, "acSurgeW"),
    weightLb: num(s, "weightLb"),
    volts240: /240/.test(String(specValue(s, "acVolts") ?? "")),
    upsMs: num(s, "upsMs"),
    maxCapacityWh: num(s, "maxCapacityWh"),
  }));

export const slimDevices = (): SlimDevice[] =>
  DEVICES.map((d) => ({ id: d.id, label: d.label, avgW: Math.round(d.avgW * 10) / 10, runW: d.runW, startW: d.startW }));

/** What each spec difference is good for, in an outage. Used for the "pick it for" lines. */
export const USE_FOR: Record<string, string> = {
  capacityWh: "longer outages on one charge",
  acContinuousW: "bigger loads like a space heater or microwave",
  acSurgeW: "starting motors like a fridge or sump pump",
  acOutlets: "running more things without a power strip",
  solarInputW: "refilling from solar in a multi-day outage",
  acChargeTimeMin: "topping up fast before a storm",
  upsMs: "keeping a CPAP or computer on when the power cuts",
  weightLb: "carrying it",
  maxCapacityWh: "adding batteries later",
  warrantyYears: "a longer warranty",
};

const is240 = (s: Station) => /240/.test(String(specValue(s, "acVolts") ?? ""));

/** Up to three uses where `a` beats `b` by 10% or more, biggest gaps first, plus 240 V if only `a` has it. */
export function pickFor(a: Station, b: Station): string[] {
  const gap = (x: { va: number; vb: number }) => Math.max(x.va, x.vb) / Math.max(1, Math.min(x.va, x.vb));
  const wins = differences(a, b).filter((x) => x.winner.id === a.id).sort((x, y) => gap(y) - gap(x)).map((x) => USE_FOR[x.row.key]).filter(Boolean);
  if (is240(a) && !is240(b)) wins.unshift("240 V loads like a well pump or a transfer switch");
  return wins.slice(0, 3);
}
