/**
 * "Best" lists ranked straight from the station database. Each list states its
 * method in plain words, and the ranking is that method and nothing else: no
 * brand pays for a place, and brands we have no partner deal with are ranked
 * the same way. Models missing a figure the method needs are left out and
 * counted, so the reader knows the list is only as complete as the data.
 */

import type { Station } from "@/data/stations";
import { PAGE_STATIONS, device, fmtHours, fmtW, fmtWh, runRow, specNum } from "@/lib/stations";

export interface BestColumn {
  label: string;
  show: (s: Station) => string;
}

export interface BestList {
  slug: string;
  title: string;
  /** One line under the title: what the list answers. */
  question: string;
  /** The method, in plain words, shown on the page. */
  method: string;
  /** Who is in the pool (before ranking). Return false to leave a model out. */
  eligible: (s: Station) => boolean;
  /** The figure the list ranks by; null = missing data (counted, not ranked). */
  score: (s: Station) => number | null;
  /** Higher score first unless "low". */
  order?: "high" | "low";
  /** Tie-break: lighter first. */
  columns: BestColumn[];
  limit?: number;
}

const lb = (s: Station) => specNum(s, "weightLb");
const cap = (s: Station) => specNum(s, "capacityWh")!;
const runs = (s: Station, d: string) => runRow(s, device(d))!.fit === "runs";
const hours = (s: Station, d: string) => runRow(s, device(d))!.hours;
const C = {
  capacity: { label: "Capacity", show: (s: Station) => fmtWh(cap(s)) },
  output: { label: "Continuous / surge", show: (s: Station) => `${fmtW(specNum(s, "acContinuousW")!)} / ${specNum(s, "acSurgeW") != null ? fmtW(specNum(s, "acSurgeW")!) : "not stated"}` },
  weight: { label: "Weight", show: (s: Station) => (lb(s) != null ? `${lb(s)} lb` : "not stated") },
  ups: { label: "UPS switchover", show: (s: Station) => (specNum(s, "upsMs") != null ? `${specNum(s, "upsMs")} ms` : "not stated") },
  hoursOf: (d: string, label: string) => ({ label, show: (s: Station) => fmtHours(hours(s, d)) }),
};

export const BEST_LISTS: BestList[] = [
  {
    slug: "power-station-for-cpap",
    title: "Best power stations for a CPAP in an outage",
    question: "Which power stations run a CPAP the most nights and still carry to the bedside?",
    method: "Ranked by nights of CPAP with the heated humidifier on (28 W, ResMed's AirSense 10 figure, 8 hours a night), among units the maker lists at 35 lb or less with a stated backup switchover of 30 ms or less, so the machine keeps running when the power drops.",
    eligible: (s) => (lb(s) ?? 99) <= 35 && (specNum(s, "upsMs") ?? 99) <= 30,
    score: (s) => hours(s, "cpap") / 8,
    columns: [{ label: "Nights (8 h)", show: (s) => `about ${(Math.round((hours(s, "cpap") / 8) * 2) / 2).toLocaleString("en-US")}` }, C.capacity, C.weight, C.ups],
  },
  {
    slug: "power-station-for-refrigerator",
    title: "Best power stations to run a refrigerator in an outage",
    question: "Which power stations keep a kitchen fridge running longest, with the start-up confirmed?",
    method: "Ranked by estimated hours of a typical US fridge (839 kWh a year, EIA, averaged over the day), among portable units whose stated surge covers the fridge's start (700 W running plus 2,200 W to start, EWEB). Whole-home systems are on their own list.",
    eligible: (s) => s.kind === "station" && runs(s, "fridge"),
    score: (s) => hours(s, "fridge"),
    columns: [C.hoursOf("fridge", "Fridge run time"), C.capacity, C.output, C.weight],
  },
  {
    slug: "power-station-for-sump-pump",
    title: "Best power stations for a sump pump",
    question: "Which power stations can start a 1/2 HP sump pump, and pump longest?",
    method: "Ranked by estimated hours of pumping for a 1/2 HP sump pump (1,050 W running, 2,200 W extra to start, EWEB), among units whose stated surge covers the start. A pump runs only when the pit fills, so real outages last longer than these pumping hours.",
    eligible: (s) => runs(s, "sump-half"),
    score: (s) => hours(s, "sump-half"),
    columns: [C.hoursOf("sump-half", "Pumping hours"), C.capacity, C.output, C.weight],
  },
  {
    slug: "power-station-for-well-pump",
    title: "Best power stations for a well pump",
    question: "Which power stations can start a 1/3 HP 120 V well pump?",
    method: "Ranked by estimated hours of pumping for a 1/3 HP well pump (1,000 W running, 2,000 W extra to start, EWEB), among units whose stated surge covers the start. Many deep-well pumps are 240 V: check yours, and see the 240 V list.",
    eligible: (s) => runs(s, "well-pump"),
    score: (s) => hours(s, "well-pump"),
    columns: [C.hoursOf("well-pump", "Pumping hours"), C.capacity, C.output, { label: "AC voltage", show: (s) => String(s.specs.acVolts?.v ?? "not stated") }],
  },
  {
    slug: "power-station-for-space-heater",
    title: "Best power stations to run a space heater",
    question: "Which power stations run a 1,500 W space heater on high longest?",
    method: "Ranked by estimated hours of a 1,500 W space heater on high (EWEB), among portable units with at least 1,500 W continuous output. Boost modes don't count toward output.",
    eligible: (s) => s.kind === "station" && runs(s, "space-heater"),
    score: (s) => hours(s, "space-heater"),
    columns: [C.hoursOf("space-heater", "Heater on high"), C.capacity, C.output, C.weight],
  },
  {
    slug: "power-station-for-starlink",
    title: "Best power stations for Starlink in an outage",
    question: "Which carry-size power stations keep a Starlink dish online longest?",
    method: "Ranked by estimated hours of a Starlink Standard kit at the maker's stated average draw, among units the maker lists at 30 lb or less.",
    eligible: (s) => (lb(s) ?? 99) <= 30,
    score: (s) => hours(s, "starlink"),
    columns: [C.hoursOf("starlink", "Starlink run time"), C.capacity, C.weight],
  },
  {
    slug: "home-backup-power-station",
    title: "Best home backup power stations by how far they expand",
    question: "Which whole-home units hold the most energy with their add-on batteries?",
    method: "Ranked by the most energy the maker says one unit reaches with its own add-on batteries, among units sold for home backup or with 120/240 V output. Ties go to the larger base battery.",
    eligible: (s) => s.kind === "home-backup" || /240/.test(String(s.specs.acVolts?.v ?? "")),
    score: (s) => specNum(s, "maxCapacityWh") ?? (s.specs.expandable?.v === false ? cap(s) : null),
    columns: [{ label: "Expands to", show: (s) => (specNum(s, "maxCapacityWh") ? fmtWh(specNum(s, "maxCapacityWh")!) : "not expandable") }, C.capacity, C.output, { label: "AC voltage", show: (s) => String(s.specs.acVolts?.v ?? "not stated") }],
  },
  {
    slug: "240v-power-station",
    title: "Power stations with 240 V output",
    question: "Which power stations put out 120/240 V for a well pump, dryer or a home's transfer switch?",
    method: "Every unit whose maker states 120/240 V output, ranked by continuous output.",
    eligible: (s) => /240/.test(String(s.specs.acVolts?.v ?? "")),
    score: (s) => specNum(s, "acContinuousW"),
    columns: [C.output, C.capacity, { label: "L14-30 outlets", show: (s) => String(s.specs.l1430?.v ?? "not stated") }, C.weight],
  },
  {
    slug: "lightest-1kwh-power-station",
    title: "Lightest 1 kWh power stations",
    question: "Which power stations around 1 kWh weigh the least?",
    method: "Units from 900 to 1,300 Wh, ranked by the maker's stated weight, lightest first.",
    eligible: (s) => cap(s) >= 900 && cap(s) <= 1300,
    score: (s) => lb(s),
    order: "low",
    columns: [C.weight, C.capacity, C.output, { label: "Wh per lb", show: (s) => (lb(s) ? String(Math.round(cap(s) / lb(s)!)) : "-") }],
  },
  {
    slug: "lightest-2kwh-power-station",
    title: "Lightest 2 kWh power stations",
    question: "Which power stations around 2 kWh weigh the least?",
    method: "Units from 1,800 to 2,600 Wh, ranked by the maker's stated weight, lightest first.",
    eligible: (s) => cap(s) >= 1800 && cap(s) <= 2600,
    score: (s) => lb(s),
    order: "low",
    columns: [C.weight, C.capacity, C.output, { label: "Wh per lb", show: (s) => (lb(s) ? String(Math.round(cap(s) / lb(s)!)) : "-") }],
  },
  {
    slug: "fastest-charging-power-station",
    title: "Fastest charging power stations (1 kWh and up)",
    question: "Which power stations refill from a wall outlet fastest between outages?",
    method: "Units of 1 kWh or more, ranked by the maker's stated 0-100% wall charging time at its fastest setting. Makers that state only 0-80% are left out, because the numbers don't compare.",
    eligible: (s) => cap(s) >= 1000,
    score: (s) => specNum(s, "acChargeTimeMin"),
    order: "low",
    columns: [{ label: "0-100% on the wall", show: (s) => `${specNum(s, "acChargeTimeMin")} min` }, C.capacity, { label: "Max wall input", show: (s) => (specNum(s, "acChargeW") ? fmtW(specNum(s, "acChargeW")!) : "not stated") }],
  },
  {
    slug: "power-station-ups",
    title: "Power stations with the fastest UPS switchover",
    question: "Which power stations switch to battery fastest when the power drops, for computers, routers and CPAPs?",
    method: "Ranked by the maker's stated switchover time, fastest first; ties go to the larger battery. Only stated figures count: a unit that says only \"UPS\" without a time is left out.",
    eligible: () => true,
    score: (s) => (specNum(s, "upsMs") != null ? specNum(s, "upsMs")! - cap(s) / 1e7 : null),
    order: "low",
    columns: [C.ups, C.capacity, C.output],
  },
  {
    slug: "longest-warranty-power-station",
    title: "Power stations with the longest standard warranty",
    question: "Which makers stand behind their power stations longest?",
    method: "Ranked by the standard US warranty the maker states, not extended terms that need registration or a promotion. Ties go to more rated cycles.",
    eligible: () => true,
    score: (s) => (specNum(s, "warrantyYears") != null ? specNum(s, "warrantyYears")! + (specNum(s, "cycles") ?? 0) / 1e6 : null),
    columns: [{ label: "Warranty", show: (s) => `${specNum(s, "warrantyYears")} years` }, { label: "Rated cycles", show: (s) => (specNum(s, "cycles") ? `${specNum(s, "cycles")!.toLocaleString("en-US")}${specNum(s, "cyclesToPct") ? ` to ${specNum(s, "cyclesToPct")}%` : ""}` : "not stated") }, C.capacity],
  },
  {
    slug: "most-solar-input-power-station",
    title: "Power stations that take the most solar",
    question: "For a long outage, which power stations refill fastest from solar panels?",
    method: "Ranked by solar input watts per kWh of battery (a rough guide to how fast the sun refills it), among units the maker states a solar input for.",
    eligible: () => true,
    score: (s) => (specNum(s, "solarInputW") != null ? specNum(s, "solarInputW")! / (cap(s) / 1000) : null),
    columns: [{ label: "Solar input", show: (s) => fmtW(specNum(s, "solarInputW")!) }, C.capacity, { label: "Solar W per kWh", show: (s) => String(Math.round(specNum(s, "solarInputW")! / (cap(s) / 1000))) }, { label: "Solar voltage", show: (s) => (specNum(s, "solarVocMax") ? `up to ${specNum(s, "solarVocMax")} V` : "not stated") }],
  },
];

export const bestBySlug = (slug: string) => BEST_LISTS.find((b) => b.slug === slug) ?? null;
export const bestPath = (slug: string) => `/best/${slug}`;

export function rankBest(b: BestList) {
  const pool = PAGE_STATIONS.filter(b.eligible);
  const scored = pool.map((s) => ({ s, v: b.score(s) }));
  const missing = scored.filter((x) => x.v == null).map((x) => x.s);
  const ranked = scored
    .filter((x): x is { s: Station; v: number } => x.v != null)
    .sort((x, y) => (b.order === "low" ? x.v - y.v : y.v - x.v) || (lb(x.s) ?? 999) - (lb(y.s) ?? 999))
    .map((x) => x.s);
  return { ranked: ranked.slice(0, b.limit ?? 10), total: ranked.length, missing };
}
