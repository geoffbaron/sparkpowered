/** Every page built from the power station database, for the sitemap and tests. */
import { COMPARISONS } from "@/data/comparisons";
import { BEST_LISTS, bestPath, rankBest } from "@/lib/station-best";
import { ALT_PAGES, RUN_PAGES, alternativesPath, runPagePath } from "@/lib/station-pages";
import { PAGE_STATIONS, PAIRS, stationPath } from "@/lib/stations";

export function STATION_ROUTES(): string[] {
  const curated = new Set(COMPARISONS.map((c) => c.slug));
  const best = BEST_LISTS.filter((b) => rankBest(b).total >= 3);
  return [
    "/power-stations",
    "/power-stations/runtime-calculator",
    "/power-stations/finder",
    "/best",
    ...PAGE_STATIONS.map((s) => stationPath(s.id)),
    ...PAIRS.filter((p) => !curated.has(p.slug)).map((p) => `/compare/${p.slug}`),
    ...RUN_PAGES.map((p) => runPagePath(p.id, p.device)),
    ...ALT_PAGES.map((p) => alternativesPath(p.id)),
    ...best.map((b) => bestPath(b.slug)),
  ];
}
