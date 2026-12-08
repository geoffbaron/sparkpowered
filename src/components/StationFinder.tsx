"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { pillClass } from "@/components/guide-ui";
import { runtime, USABLE_FRACTION } from "@/lib/station-runtime";
import type { SlimDevice, SlimStation } from "@/lib/stations";

const HOURS = [8, 24, 48, 72];
const LIFT: [string, number][] = [["Up to 30 lb", 30], ["Up to 60 lb", 60], ["Up to 120 lb", 120], ["Weight doesn't matter", Infinity]];

function hoursText(h: number) {
  if (h < 48) return `about ${(Math.round(h * 2) / 2).toLocaleString("en-US")} hours`;
  return `about ${(Math.round((h / 24) * 2) / 2).toLocaleString("en-US")} days`;
}

/** Devices offered as choices (the common outage loads). */
const CHOICES = ["fridge", "freezer", "cpap", "starlink", "tv", "laptop", "led", "microwave", "space-heater", "sump-half", "well-pump", "furnace-blower", "window-ac"];

export default function StationFinder({ stations, devices }: { stations: SlimStation[]; devices: SlimDevice[] }) {
  const [chosen, setChosen] = useState<string[]>(["fridge", "led"]);
  const [hours, setHours] = useState(24);
  const [lift, setLift] = useState(Infinity);
  const [need240, setNeed240] = useState(false);

  const options = CHOICES.map((id) => devices.find((d) => d.id === id)).filter((d): d is SlimDevice => !!d);
  const loads = chosen.map((id) => devices.find((d) => d.id === id)!).filter(Boolean);

  const { fits, closest } = useMemo(() => {
    const all = stations
      .filter((s) => !need240 || s.volts240)
      .filter((s) => lift === Infinity || (s.weightLb != null && s.weightLb <= lift))
      .map((s) => ({ s, r: runtime({ capacityWh: s.capacityWh, acContinuousW: s.acContinuousW, acSurgeW: s.acSurgeW }, loads) }));
    const ok = all.filter((x) => x.r.fit === "runs" && x.r.hours >= hours);
    // "Just enough": the smallest battery that does the job, then the lighter one.
    ok.sort((a, b) => a.s.capacityWh - b.s.capacityWh || (a.s.weightLb ?? 999) - (b.s.weightLb ?? 999));
    const near = all.filter((x) => x.r.fit === "runs").sort((a, b) => b.r.hours - a.r.hours)[0] ?? null;
    return { fits: ok.slice(0, 3), closest: near };
  }, [stations, loads, hours, lift, need240]);

  const toggle = (id: string) => setChosen((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id]));

  return (
    <div className="rounded-2xl border border-black/10 bg-surface p-5 sm:p-6 space-y-6" data-testid="station-finder">
      <fieldset>
        <legend className="font-semibold mb-2">1. What must it run at the same time?</legend>
        <div className="flex flex-wrap gap-2">
          {options.map((d) => (
            <button key={d.id} type="button" aria-pressed={chosen.includes(d.id)} onClick={() => toggle(d.id)} className={pillClass(chosen.includes(d.id))}>
              {d.label}
            </button>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend className="font-semibold mb-2">2. For how long without recharging?</legend>
        <div className="flex flex-wrap gap-2">
          {HOURS.map((h) => (
            <button key={h} type="button" aria-pressed={hours === h} onClick={() => setHours(h)} className={pillClass(hours === h)}>
              {h < 48 ? `${h} hours` : `${h / 24} days`}
            </button>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend className="font-semibold mb-2">3. How much can you lift?</legend>
        <div className="flex flex-wrap gap-2">
          {LIFT.map(([label, v]) => (
            <button key={label} type="button" aria-pressed={lift === v} onClick={() => setLift(v)} className={pillClass(lift === v)}>{label}</button>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend className="font-semibold mb-2">4. Do you need 240 V (well pump, dryer, a home&apos;s transfer switch)?</legend>
        <div className="flex gap-2">
          <button type="button" aria-pressed={!need240} onClick={() => setNeed240(false)} className={pillClass(!need240)}>No, 120 V is fine</button>
          <button type="button" aria-pressed={need240} onClick={() => setNeed240(true)} className={pillClass(need240)}>Yes, 240 V</button>
        </div>
      </fieldset>

      <div aria-live="polite">
        <h2 className="text-xl font-bold mb-2">The {fits.length === 1 ? "one" : fits.length || ""} that fit{fits.length === 1 ? "s" : ""}</h2>
        {loads.length === 0 ? (
          <p className="text-sm">Pick at least one device.</p>
        ) : fits.length === 0 ? (
          <p className="text-sm text-stone-700">
            Nothing in the database does all of that on its own.{" "}
            {closest
              ? `The longest that can start and carry those loads is the ${closest.s.name}, at ${hoursText(closest.r.hours)}. Add batteries, cut a load, or plan to recharge from solar.`
              : "No unit can start and carry all of those loads at once. Drop the biggest motor load or run it on its own."}
          </p>
        ) : (
          <ol className="space-y-3">
            {fits.map(({ s, r }) => (
              <li key={s.id} className="rounded-xl border border-black/8 bg-white p-4">
                <Link href={`/power-stations/${s.id}`} className="font-semibold underline underline-offset-2">{s.name}</Link>
                <span className="block text-sm text-stone-700 mt-1">
                  {hoursText(r.hours)} ({s.capacityWh.toLocaleString("en-US")} Wh x {USABLE_FRACTION} / {Math.round(r.avgW)} W). Running together {Math.round(r.runningW).toLocaleString("en-US")} W of its {s.acContinuousW.toLocaleString("en-US")} W;
                  peak {Math.round(r.peakW).toLocaleString("en-US")} W against {s.acSurgeW != null ? `${s.acSurgeW.toLocaleString("en-US")} W surge` : "its continuous rating"}.
                  {s.weightLb != null ? ` ${s.weightLb} lb.` : ""}
                </span>
              </li>
            ))}
          </ol>
        )}
        <p className="text-xs text-muted mt-3">
          Picks the smallest batteries that do the job, so you don&apos;t pay to carry more than you need. Estimates from the makers&apos; stated figures; no brand pays to be shown.
        </p>
      </div>
    </div>
  );
}
