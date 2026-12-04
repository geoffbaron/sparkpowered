/**
 * Typed loader for the power station database (src/data/stations/stations.json).
 * Rules and field list: src/data/stations/SCHEMA.md. Prices live outside src
 * (data/station-prices/) and are not read here.
 */

import raw from "@/data/stations/stations.json";
import type { RuntimeStation } from "@/lib/station-runtime";

export type StationBrand =
  | "ecoflow" | "bluetti" | "jackery" | "anker" | "goalzero" | "dji" | "pecron"
  | "oupes" | "vtoman" | "allpowers" | "growatt" | "renogy" | "fossibot" | "zendure";

export type StationKind = "station" | "expansion-battery" | "home-backup";

export interface Spec<T> {
  /** null: the maker does not publish it. */
  v: T | null;
  src: string;
  pg?: number | null;
  at: string;
  note?: string;
}

export interface StationSpecs {
  capacityWh?: Spec<number>;
  chemistry?: Spec<string>;
  cycles?: Spec<number>;
  cyclesToPct?: Spec<number>;
  acContinuousW?: Spec<number>;
  acSurgeW?: Spec<number>;
  acBoostW?: Spec<number>;
  acVolts?: Spec<string>;
  acOutlets?: Spec<number>;
  tt30?: Spec<number>;
  l1430?: Spec<number>;
  usbCPorts?: Spec<number>;
  usbCMaxW?: Spec<number>;
  usbAPorts?: Spec<number>;
  car12vOutlets?: Spec<number>;
  dcOutlets?: Spec<number>;
  wirelessCharging?: Spec<boolean>;
  solarInputW?: Spec<number>;
  solarVocMin?: Spec<number>;
  solarVocMax?: Spec<number>;
  solarInputs?: Spec<number>;
  acChargeW?: Spec<number>;
  acChargeTimeMin?: Spec<number>;
  acChargeTo80Min?: Spec<number>;
  weightLb?: Spec<number>;
  lengthIn?: Spec<number>;
  widthIn?: Spec<number>;
  heightIn?: Spec<number>;
  warrantyYears?: Spec<number>;
  upsMs?: Spec<number>;
  expandable?: Spec<boolean>;
  maxCapacityWh?: Spec<number>;
  compatibleBatteries?: Spec<string[]>;
  launchYear?: Spec<number>;
}

export type SpecKey = keyof StationSpecs;

export interface Conflict {
  field: SpecKey;
  values: unknown[];
  srcs: string[];
  note?: string;
}

export interface Station {
  id: string;
  brand: StationBrand;
  model: string;
  kind: StationKind;
  makerUrl: string;
  manualUrl: string | null;
  shopify: { host: string; handle: string; variant: string | null } | null;
  /** Non-Shopify makers: the page the weekly check reads. */
  page?: string | null;
  amazonAsin: string | null;
  specs: StationSpecs;
  conflicts: Conflict[];
  notes: string[];
}

export const STATIONS = raw as unknown as Station[];

export const SPEC_KEYS: SpecKey[] = [
  "capacityWh", "chemistry", "cycles", "cyclesToPct", "acContinuousW", "acSurgeW", "acBoostW", "acVolts",
  "acOutlets", "tt30", "l1430", "usbCPorts", "usbCMaxW", "usbAPorts", "car12vOutlets", "dcOutlets",
  "wirelessCharging", "solarInputW", "solarVocMin", "solarVocMax", "solarInputs", "acChargeW",
  "acChargeTimeMin", "acChargeTo80Min", "weightLb", "lengthIn", "widthIn", "heightIn", "warrantyYears",
  "upsMs", "expandable", "maxCapacityWh", "compatibleBatteries", "launchYear",
];

/** Fields every page will lean on; the data-quality report counts gaps in these first. */
export const CORE_KEYS: SpecKey[] = [
  "capacityWh", "chemistry", "cycles", "acContinuousW", "acSurgeW", "acOutlets", "solarInputW",
  "solarVocMax", "acChargeTimeMin", "weightLb", "warrantyYears", "upsMs", "expandable", "launchYear",
];

export const station = (id: string) => {
  const s = STATIONS.find((x) => x.id === id);
  if (!s) throw new Error(`Unknown station ${id}`);
  return s;
};

export function specValue<K extends SpecKey>(s: Station, k: K): NonNullable<StationSpecs[K]>["v"] | null {
  const spec = s.specs[k];
  return spec ? (spec.v as NonNullable<StationSpecs[K]>["v"]) : null;
}

/** The numbers the runtime function needs; null when capacity is unknown. */
export function runtimeStation(s: Station): RuntimeStation | null {
  const capacityWh = specValue(s, "capacityWh");
  if (typeof capacityWh !== "number") return null;
  return {
    capacityWh,
    acContinuousW: (specValue(s, "acContinuousW") as number | null) ?? null,
    acSurgeW: (specValue(s, "acSurgeW") as number | null) ?? null,
  };
}
