/**
 * Common devices for the power station runtime function
 * (src/lib/station-runtime.ts). Each figure is copied from the source named
 * on it; `at` is the date it was read. Cycling loads (fridges, freezers, TVs)
 * use the yearly kWh from EIA's survey spread over 8,760 hours as `avgW`, and
 * the EWEB running and starting watts for the output check.
 *
 * Figures already used elsewhere on the site come from the same constants, so
 * the two never drift apart.
 */

import { CPAP_NO_HUMIDIFIER_W, COOLER_WH_DAY, FRIDGE_KWH_YEAR, LOADS } from "@/lib/everyday";
import extra from "@/data/stations/devices-extra.json";

export interface DeviceSource {
  name: string;
  url: string;
  /** Page number when the figure is in a PDF. */
  pg?: number | null;
  /** The figure as the source states it. */
  quote: string;
  /** YYYY-MM-DD read. */
  at: string;
}

export interface Device {
  id: string;
  label: string;
  /** Average watts for run time (all-day average for cycling loads). */
  avgW: number;
  /** Running watts for the output check. */
  runW: number;
  /** Extra watts for a moment when a motor starts (0 if the source gives none). */
  startW: number;
  /** How avgW was arrived at, in a few words. */
  basis: string;
  source: DeviceSource;
}

const EWEB = {
  name: "Eugene Water & Electric Board, Generator sizing considerations",
  url: "https://www.eweb.org/documents/emergency-preparedness/generator-sizing-considerations.pdf",
  pg: 1,
  at: "2026-12-04",
};
const RECS_CE53B = {
  name: "EIA Residential Energy Consumption Survey 2020, table CE5.3b",
  url: "https://www.eia.gov/consumption/residential/data/2020/c&e/xls/ce5.3b.xlsx",
  pg: null,
  at: "2026-11-11",
};
const RESMED = {
  name: "ResMed battery guide (AirSense 10)",
  url: "https://document.resmed.com/documents/products/serviceandsupport/battery-guide/battery-guide_glo_eng.pdf",
  pg: null,
  at: "2026-11-11",
};

/** Hours in a year, for turning yearly kWh into an all-day average. */
const HOURS_PER_YEAR = 8760;
const avgFromKwhYear = (kwh: number) => (kwh * 1000) / HOURS_PER_YEAR;
/** EIA's conversion, 3,412 Btu per kWh; CE5.3b reports million Btu. */
const mmbtuToKwh = (m: number) => (m * 1e6) / 3412;

const eweb = (id: string, label: string, runW: number, startW: number, quote: string, basis = "Running the whole time"): Device => ({
  id, label, avgW: runW, runW, startW, basis, source: { ...EWEB, quote },
});

const BASE: Device[] = [
  {
    id: "fridge", label: "Kitchen refrigerator", avgW: avgFromKwhYear(FRIDGE_KWH_YEAR), runW: 700, startW: 2200,
    basis: `Typical US fridge, ${FRIDGE_KWH_YEAR} kWh a year averaged over the day; 700 W running and 2,200 W extra to start (EWEB)`,
    source: { name: "EIA Residential Energy Consumption Survey 2020, table CE4.6.EL.ST", url: "https://www.eia.gov/consumption/residential/data/2020/index.php?view=state", pg: null, quote: `refrigerators ${FRIDGE_KWH_YEAR} kWh per household`, at: "2026-11-11" },
  },
  {
    id: "freezer", label: "Chest or upright freezer", avgW: avgFromKwhYear(mmbtuToKwh(1.94)), runW: 700, startW: 2200,
    basis: "Typical separate freezer, 1.94 million Btu (about 569 kWh) a year averaged over the day; EWEB running and starting watts",
    source: { ...RECS_CE53B, quote: "Separate freezers 1.94 million Btu per household using" },
  },
  {
    id: "tv", label: "Main TV and its boxes", avgW: avgFromKwhYear(210), runW: 0, startW: 0,
    basis: "Most-used TV and related equipment, 210 kWh a year averaged over the day",
    source: { ...RECS_CE53B, quote: "most-used TV and related equipment 210 kWh" },
  },
  {
    id: "cpap", label: `CPAP with heated humidifier (${LOADS.cpapW} W)`, avgW: LOADS.cpapW, runW: LOADS.cpapW, startW: 0,
    basis: "AirSense 10 with heated humidifier", source: { ...RESMED, quote: "28 W with heated humidifier" },
  },
  {
    id: "cpap-dry", label: `CPAP with humidifier off (${CPAP_NO_HUMIDIFIER_W} W)`, avgW: CPAP_NO_HUMIDIFIER_W, runW: CPAP_NO_HUMIDIFIER_W, startW: 0,
    basis: "AirSense 10 at pressure 10, no humidifier", source: { ...RESMED, quote: "about 11 W without humidifier" },
  },
  {
    id: "led", label: `LED bulb (${LOADS.ledW} W)`, avgW: LOADS.ledW, runW: LOADS.ledW, startW: 0, basis: "One 1,100-lumen LED bulb",
    source: { name: "US DOE Energy Saver, Energy efficient lighting fact sheet (2021)", url: "https://www.energy.gov/sites/default/files/2021-08/ES-EE%20Lighting_080921.pdf", pg: 1, quote: "1,100-lumen LED uses as little as 9 W", at: "2026-11-11" },
  },
  {
    id: "cooler", label: "12 V compressor cooler", avgW: COOLER_WH_DAY / 24, runW: 0, startW: 0,
    basis: "Dometic CFX3 35 on a 90°F day, 0.98 Ah an hour at 12 V",
    source: { name: "Dometic CFX3 35 specifications", url: "https://www.dometic.com/en-ae/professional/product/dometic-cfx3-35-9600025317", pg: null, quote: "0.98 Ah/h at 12 V, 32°C ambient", at: "2026-11-11" },
  },
  eweb("laptop", "Laptop", 60, 0, "Laptop 60"),
  eweb("phone-charger", "Phone charger", 20, 0, "Cell Phone Battery Charger 20"),
  eweb("microwave", "Microwave (1,000 W)", 1000, 0, "Microwave Oven - 1,000 Watts 1,000"),
  eweb("toaster", "Toaster", 850, 0, "Toaster 850"),
  eweb("toaster-oven", "Toaster oven", 1200, 0, "Toaster Oven 1,200"),
  eweb("coffee-maker", "Drip coffee maker", 1000, 0, "Coffee Maker 1,000", "While brewing"),
  eweb("space-heater", "Space heater on high", 1500, 0, "Space Heater 1,500", "On high the whole time"),
  eweb("sump-third", "1/3 HP sump pump", 800, 1300, "Sump Pump - 1/3 HP 800 1,300", "While pumping"),
  eweb("sump-half", "1/2 HP sump pump", 1050, 2200, "Sump Pump - 1/2 HP 1,050 2,200", "While pumping"),
  eweb("well-pump", "1/3 HP well pump", 1000, 2000, "Water Well Pump - 1/3 HP 1,000 2,000", "While pumping"),
  eweb("furnace-blower", "1/3 HP furnace blower fan", 700, 1400, "Furnace Fan Blower - 1/3 HP 700 1,400", "While the blower runs"),
  eweb("window-ac", "12,000 BTU window AC", 3250, 3950, "Window AC - 12,000 BTU 3,250 3,950", "Compressor running"),
  eweb("water-heater", "Electric water heater", 4500, 0, "Electric Water Heater 4,500", "While heating"),
];

/** Shape of src/data/stations/devices-extra.json: devices sourced from makers, DOE and ENERGY STAR. */
interface ExtraRow {
  id: string;
  label: string;
  runW: number | null;
  startW: number | null;
  kWhPerYear?: number | null;
  basis: string;
  sourceName: string;
  sourceUrl: string;
  page?: number | null;
  quote: string;
  readDate: string;
}

const EXTRA: Device[] = (extra as ExtraRow[]).map((r) => {
  const avgW = r.kWhPerYear ? avgFromKwhYear(r.kWhPerYear) : (r.runW ?? 0);
  return {
    id: r.id, label: r.label, avgW, runW: r.runW ?? 0, startW: r.startW ?? 0, basis: r.basis,
    source: { name: r.sourceName, url: r.sourceUrl, pg: r.page ?? null, quote: r.quote, at: r.readDate },
  };
});

export const DEVICES: Device[] = [...BASE, ...EXTRA];

export const device = (id: string) => {
  const d = DEVICES.find((x) => x.id === id);
  if (!d) throw new Error(`Unknown device ${id}`);
  return d;
};
