"use client";

import { useMemo, useState } from "react";
import { runtime, USABLE_FRACTION, type Fit } from "@/lib/station-runtime";
import type { SlimDevice, SlimStation } from "@/lib/stations";

const FIT: Record<Fit, string> = {
  runs: "Output and start-up both fit",
  "start-unconfirmed": "Running load fits, but the biggest motor start is not confirmed by the stated surge",
  "too-big": "Too much at once for its continuous output",
  unknown: "Output not stated",
};

function hoursText(h: number) {
  if (!Number.isFinite(h)) return "no limit (nothing is drawing power)";
  if (h < 1) return `about ${Math.max(1, Math.round(h * 60))} minutes`;
  if (h < 48) return `about ${(Math.round(h * 2) / 2).toLocaleString("en-US")} hours`;
  return `about ${(Math.round((h / 24) * 2) / 2).toLocaleString("en-US")} days`;
}

type Row = { key: string; label: string; avgW: number; runW: number; startW: number; count: number };

export default function RuntimeCalculator({ stations, devices, initial }: { stations: SlimStation[]; devices: SlimDevice[]; initial?: string }) {
  const [stationId, setStationId] = useState(initial ?? "");
  const [manualWh, setManualWh] = useState("1000");
  const [rows, setRows] = useState<Row[]>([]);
  const [pick, setPick] = useState(devices[0]?.id ?? "");
  const [customName, setCustomName] = useState("");
  const [customW, setCustomW] = useState("");

  const st = stations.find((s) => s.id === stationId) ?? null;
  const capacity = st ? st.capacityWh : Number(manualWh) || 0;

  const result = useMemo(() => {
    if (!(capacity > 0)) return null;
    return runtime(
      { capacityWh: capacity, acContinuousW: st ? st.acContinuousW : null, acSurgeW: st ? st.acSurgeW : null },
      rows.map((r) => ({ avgW: r.avgW, runW: r.runW, startW: r.startW, count: r.count })),
    );
  }, [capacity, st, rows]);

  const add = () => {
    const d = devices.find((x) => x.id === pick);
    if (!d) return;
    setRows((rs) => (rs.some((r) => r.key === d.id) ? rs.map((r) => (r.key === d.id ? { ...r, count: r.count + 1 } : r)) : [...rs, { key: d.id, label: d.label, avgW: d.avgW, runW: d.runW, startW: d.startW, count: 1 }]));
  };
  const addCustom = () => {
    const w = Number(customW);
    if (!(w > 0)) return;
    const label = customName.trim() || `My device (${w} W)`;
    setRows((rs) => [...rs, { key: `c${rs.length}-${w}`, label, avgW: w, runW: w, startW: 0, count: 1 }]);
    setCustomName("");
    setCustomW("");
  };

  const brands = [...new Set(stations.map((s) => s.brand))].sort();

  return (
    <div className="rounded-2xl border border-black/10 bg-surface p-5 sm:p-6 space-y-6" data-testid="runtime-calculator">
      <div>
        <label htmlFor="rc-station" className="block font-semibold mb-1">1. Power station</label>
        <select id="rc-station" value={stationId} onChange={(e) => setStationId(e.target.value)} className="w-full rounded-lg border border-black/15 bg-white p-2">
          <option value="">Type a capacity instead</option>
          {brands.map((b) => (
            <optgroup key={b} label={b}>
              {stations.filter((s) => s.brand === b).map((s) => (
                <option key={s.id} value={s.id}>{s.name} ({s.capacityWh.toLocaleString("en-US")} Wh)</option>
              ))}
            </optgroup>
          ))}
        </select>
        {!st && (
          <p className="mt-2 text-sm">
            <label htmlFor="rc-wh">Capacity in Wh: </label>
            <input id="rc-wh" type="number" min={1} value={manualWh} onChange={(e) => setManualWh(e.target.value)} className="w-28 rounded-lg border border-black/15 bg-white p-1.5" />
            <span className="text-muted"> (without a model we can&apos;t check output or start-up)</span>
          </p>
        )}
      </div>

      <div>
        <p className="font-semibold mb-1">2. What you&apos;ll run</p>
        <div className="flex flex-wrap gap-2 items-center">
          <label htmlFor="rc-device" className="sr-only">Device</label>
          <select id="rc-device" value={pick} onChange={(e) => setPick(e.target.value)} className="rounded-lg border border-black/15 bg-white p-2 max-w-full">
            {devices.map((d) => <option key={d.id} value={d.id}>{d.label}</option>)}
          </select>
          <button type="button" onClick={add} className="px-3 py-2 rounded-lg bg-spark-orange text-white text-sm font-semibold">Add</button>
        </div>
        <div className="flex flex-wrap gap-2 items-center mt-2 text-sm">
          <label htmlFor="rc-cname" className="sr-only">Your device name</label>
          <input id="rc-cname" placeholder="Or your own device" value={customName} onChange={(e) => setCustomName(e.target.value)} className="rounded-lg border border-black/15 bg-white p-1.5" />
          <label htmlFor="rc-cw" className="sr-only">Watts</label>
          <input id="rc-cw" type="number" min={1} placeholder="watts" value={customW} onChange={(e) => setCustomW(e.target.value)} className="w-24 rounded-lg border border-black/15 bg-white p-1.5" />
          <button type="button" onClick={addCustom} className="px-3 py-1.5 rounded-lg border border-black/20 font-semibold">Add</button>
        </div>
        {rows.length > 0 && (
          <ul className="mt-3 divide-y divide-black/6 text-sm">
            {rows.map((r) => (
              <li key={r.key} className="flex items-center justify-between gap-2 py-2">
                <span>{r.label} <span className="text-muted">({r.avgW.toLocaleString("en-US")} W average)</span></span>
                <span className="flex items-center gap-1">
                  <button type="button" aria-label={`One fewer ${r.label}`} onClick={() => setRows((rs) => rs.map((x) => (x.key === r.key ? { ...x, count: Math.max(0, x.count - 1) } : x)).filter((x) => x.count > 0))} className="w-7 h-7 rounded border border-black/20">-</button>
                  <span className="w-6 text-center tabular-nums">{r.count}</span>
                  <button type="button" aria-label={`One more ${r.label}`} onClick={() => setRows((rs) => rs.map((x) => (x.key === r.key ? { ...x, count: x.count + 1 } : x)))} className="w-7 h-7 rounded border border-black/20">+</button>
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div aria-live="polite" className="rounded-xl bg-amber-50 border border-amber-200 p-4">
        <p className="font-semibold">3. Estimated run time</p>
        {!result || rows.length === 0 ? (
          <p className="text-sm text-stone-700 mt-1">Add at least one device.</p>
        ) : (
          <>
            <p className="text-2xl font-extrabold mt-1">{result.fit === "too-big" ? "Too much at once" : hoursText(result.hours)}</p>
            <p className="text-sm text-stone-700 mt-1">
              Working: {capacity.toLocaleString("en-US")} Wh x {USABLE_FRACTION} = {Math.round(result.usableWh).toLocaleString("en-US")} Wh usable, divided by{" "}
              {Math.round(result.avgW).toLocaleString("en-US")} W on average = {hoursText(result.hours).replace(/^about /, "")}. This is an estimate, not a measurement.
            </p>
            {st && (
              <p className="text-sm mt-2">
                <strong>{FIT[result.fit]}.</strong> Running together: {Math.round(result.runningW).toLocaleString("en-US")} W against {st.acContinuousW.toLocaleString("en-US")} W continuous; peak with the biggest motor start:{" "}
                {Math.round(result.peakW).toLocaleString("en-US")} W against {st.acSurgeW != null ? `${st.acSurgeW.toLocaleString("en-US")} W surge` : "no stated surge"}.
              </p>
            )}
          </>
        )}
      </div>
    </div>
  );
}
