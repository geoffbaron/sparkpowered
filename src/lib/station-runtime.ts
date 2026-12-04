/**
 * Run time and start-up check for the power station database
 * (src/data/stations). Same formula the rest of the site uses, no second one:
 *
 *   hours = usable Wh / device watts
 *   usable Wh = rated capacity x USABLE_FRACTION (0.85, src/lib/everyday.ts)
 *
 * 0.85 stands for inverter and conversion losses on the AC outlets. It is a
 * stated assumption, shown on every page that uses it; a caller may pass a
 * maker's own figure instead (e.g. BLUETTI's 0.95 x 0.9 from the Apex 300
 * manual, p.28) and the result says which was used.
 *
 * Start-up check is the EWEB generator-sizing rule already used by the outage
 * calculator (loadFit in src/lib/offgrid.ts): running watts must fit under the
 * continuous AC rating, and running plus extra starting watts under the surge
 * rating. A "boost" figure (X-Boost, Power Lifting) is for heating-type loads
 * only, so it never counts toward continuous output or motor starts.
 */

import { USABLE_FRACTION } from "@/lib/everyday";
import type { Device } from "@/data/stations/devices";

export { USABLE_FRACTION };

export interface RuntimeStation {
  capacityWh: number;
  acContinuousW: number | null;
  acSurgeW: number | null;
}

export type Fit = "runs" | "start-unconfirmed" | "too-big" | "unknown";

export interface DeviceLoad {
  /** Average watts over time (all-day average for cycling loads like fridges). */
  avgW: number;
  /** Running watts for the output check. */
  runW: number;
  /** Extra watts for a moment when a motor starts (0 if none). */
  startW: number;
}

export interface RuntimeResult {
  /** Fraction of rated capacity counted as usable. */
  efficiency: number;
  usableWh: number;
  /** Total average watts of everything listed. */
  avgW: number;
  /** Hours until the battery is empty; Infinity when nothing draws power. */
  hours: number;
  /** Running watts of everything at once, plus the single biggest motor start (EWEB method). */
  runningW: number;
  peakW: number;
  fit: Fit;
}

export const deviceLoad = (d: Pick<Device, "avgW" | "runW" | "startW">): DeviceLoad => ({ avgW: d.avgW, runW: d.runW, startW: d.startW });

/**
 * Whether a set of loads fits a station's AC output. "unknown" when the maker
 * publishes no continuous rating; "start-unconfirmed" when a motor's start
 * would exceed the stated surge (or no surge figure is published).
 */
export function fitFor(station: Pick<RuntimeStation, "acContinuousW" | "acSurgeW">, runningW: number, maxStartW: number): Fit {
  if (station.acContinuousW == null) return "unknown";
  if (runningW > station.acContinuousW) return "too-big";
  if (maxStartW > 0) {
    const surge = station.acSurgeW ?? station.acContinuousW;
    if (runningW + maxStartW > surge) return "start-unconfirmed";
  }
  return "runs";
}

/**
 * Hours a station runs a list of devices together, with the start-up check.
 * `count` defaults to 1. `efficiency` defaults to the site's 0.85.
 */
export function runtime(
  station: RuntimeStation,
  loads: Array<DeviceLoad & { count?: number }>,
  efficiency: number = USABLE_FRACTION,
): RuntimeResult {
  if (!(efficiency > 0 && efficiency <= 1)) throw new Error(`efficiency must be in (0, 1], got ${efficiency}`);
  if (!(station.capacityWh > 0)) throw new Error(`capacityWh must be positive, got ${station.capacityWh}`);
  const on = loads.filter((l) => (l.count ?? 1) > 0);
  const avgW = on.reduce((t, l) => t + l.avgW * (l.count ?? 1), 0);
  const runningW = on.reduce((t, l) => t + l.runW * (l.count ?? 1), 0);
  const maxStartW = on.reduce((m, l) => Math.max(m, l.startW), 0);
  const usableWh = station.capacityWh * efficiency;
  return {
    efficiency,
    usableWh,
    avgW,
    hours: avgW > 0 ? usableWh / avgW : Infinity,
    runningW,
    peakW: runningW + maxStartW,
    fit: fitFor(station, runningW, maxStartW),
  };
}

/** One device on its own. */
export const runtimeFor = (station: RuntimeStation, device: DeviceLoad, efficiency?: number) =>
  runtime(station, [device], efficiency);
