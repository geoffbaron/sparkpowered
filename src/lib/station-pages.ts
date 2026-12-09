/**
 * Which "will it run" and "alternatives" pages exist. Built only where people
 * search for them: src/data/stations/search-intent.json holds the Google
 * autocomplete suggestions (US English) that justify each page, written by
 * scripts/station-intent.mjs.
 */

import intent from "@/data/stations/search-intent.json";
import { OLD_WHAT_IT_RUNS, isPageStation, rivalsFor } from "@/lib/stations";

interface Intent {
  checked: string;
  source: string;
  models: Record<string, { run?: { device: string; query: string }[]; alternatives?: string[] }>;
}
const I = intent as Intent;

export const INTENT_CHECKED = I.checked;

/** Devices that get a page: the device id and the label used in the URL and title. */
export const RUN_DEVICE_SLUG: Record<string, { slug: string; noun: string }> = {
  fridge: { slug: "refrigerator", noun: "a refrigerator" },
  freezer: { slug: "freezer", noun: "a freezer" },
  cpap: { slug: "cpap", noun: "a CPAP" },
  starlink: { slug: "starlink", noun: "Starlink" },
  "starlink-mini": { slug: "starlink-mini", noun: "Starlink Mini" },
  "space-heater": { slug: "space-heater", noun: "a space heater" },
  "sump-half": { slug: "sump-pump", noun: "a sump pump" },
  "well-pump": { slug: "well-pump", noun: "a well pump" },
  "window-ac": { slug: "air-conditioner", noun: "an air conditioner" },
  "portable-ac": { slug: "portable-air-conditioner", noun: "a portable air conditioner" },
  microwave: { slug: "microwave", noun: "a microwave" },
  "furnace-blower": { slug: "furnace", noun: "a furnace blower" },
};

export const runPagePath = (id: string, device: string) => `/power-stations/${id}/runs/${RUN_DEVICE_SLUG[device].slug}`;

/** [stationId, deviceId, the searches that justify it] */
export const RUN_PAGES = Object.entries(I.models).flatMap(([id, m]) => {
  // The five models with a hand-built "what it runs" page already answer these there.
  if (!isPageStation(id) || OLD_WHAT_IT_RUNS[id]) return [];
  const byDevice = new Map<string, string[]>();
  for (const r of m.run ?? []) if (RUN_DEVICE_SLUG[r.device]) byDevice.set(r.device, [...(byDevice.get(r.device) ?? []), r.query]);
  return [...byDevice.entries()].map(([device, queries]) => ({ id, device, queries }));
});

export const runPage = (id: string, slug: string) => RUN_PAGES.find((p) => p.id === id && RUN_DEVICE_SLUG[p.device].slug === slug) ?? null;
export const runPagesFor = (id: string) => RUN_PAGES.filter((p) => p.id === id);

/** Alternatives pages: searched, and at least three same-band rivals to list. */
export const ALT_PAGES = Object.entries(I.models)
  .filter(([id, m]) => isPageStation(id) && (m.alternatives?.length ?? 0) > 0 && rivalsFor(id).length >= 3)
  .map(([id, m]) => ({ id, queries: m.alternatives! }));

export const hasAlternativesPage = (id: string) => ALT_PAGES.some((p) => p.id === id);
export const alternativesPath = (id: string) => `/power-stations/${id}/alternatives`;
