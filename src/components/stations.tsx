/**
 * Shared blocks for pages built from the power station database: the sourced
 * spec table, the "what it runs" table with its working, the store link and
 * the list of places where a maker contradicts itself.
 */

import Link from "next/link";
import type { Station, SpecKey } from "@/data/stations";
import { PlainLink } from "@/components/guide-ui";
import { citationUrl } from "@/data/affiliates";
import { PARTNER_REL } from "@/components/affiliate";
import { BRAND_NAME, FIT_TEXT, fitWhy, fmtHours, fmtW, fmtWh, runTable, stationName, type RunRow } from "@/lib/stations";
import { USABLE_FRACTION } from "@/lib/station-runtime";

const SPEC_LABEL: { key: SpecKey; label: string; fmt: (v: unknown, s: Station) => string }[] = [
  { key: "capacityWh", label: "Battery capacity", fmt: (v) => fmtWh(v as number) },
  { key: "chemistry", label: "Battery chemistry", fmt: (v) => String(v) },
  { key: "cycles", label: "Rated cycles", fmt: (v, s) => `${(v as number).toLocaleString("en-US")}${s.specs.cyclesToPct?.v ? ` to ${s.specs.cyclesToPct.v}% capacity` : ""}` },
  { key: "acContinuousW", label: "Continuous AC output", fmt: (v) => fmtW(v as number) },
  { key: "acSurgeW", label: "Surge (peak)", fmt: (v) => fmtW(v as number) },
  { key: "acBoostW", label: "Boost mode (heating loads only)", fmt: (v) => fmtW(v as number) },
  { key: "acVolts", label: "AC voltage", fmt: (v) => String(v) },
  { key: "acOutlets", label: "AC outlets", fmt: (v) => String(v) },
  { key: "tt30", label: "TT-30 outlets", fmt: (v) => String(v) },
  { key: "l1430", label: "L14-30 outlets", fmt: (v) => String(v) },
  { key: "usbCPorts", label: "USB-C ports", fmt: (v) => String(v) },
  { key: "usbCMaxW", label: "Fastest USB-C port", fmt: (v) => fmtW(v as number) },
  { key: "usbAPorts", label: "USB-A ports", fmt: (v) => String(v) },
  { key: "car12vOutlets", label: "12 V car outlets", fmt: (v) => String(v) },
  { key: "solarInputW", label: "Max solar input", fmt: (v) => fmtW(v as number) },
  { key: "solarVocMin", label: "Solar voltage, lowest", fmt: (v) => `${v} V` },
  { key: "solarVocMax", label: "Solar voltage, highest", fmt: (v) => `${v} V` },
  { key: "solarInputs", label: "Solar inputs", fmt: (v) => String(v) },
  { key: "acChargeW", label: "Max wall charging", fmt: (v) => fmtW(v as number) },
  { key: "acChargeTimeMin", label: "Wall charge, 0-100%", fmt: (v) => `${v} minutes` },
  { key: "acChargeTo80Min", label: "Wall charge, 0-80%", fmt: (v) => `${v} minutes` },
  { key: "upsMs", label: "Backup switchover (UPS)", fmt: (v) => `${v} ms` },
  { key: "expandable", label: "Takes add-on batteries", fmt: (v) => (v ? "Yes" : "No") },
  { key: "maxCapacityWh", label: "Expands to", fmt: (v) => fmtWh(v as number) },
  { key: "weightLb", label: "Weight", fmt: (v) => `${v} lb` },
  { key: "warrantyYears", label: "Warranty (standard)", fmt: (v) => `${v} years` },
  { key: "launchYear", label: "First sold", fmt: (v) => String(v) },
];

function SourceLink({ src, pg }: { src: string; pg?: number | null }) {
  const link = citationUrl(src);
  return (
    <a href={link.href} rel={link.tracked ? PARTNER_REL : "noopener"} className="underline underline-offset-2 hover:text-spark-orange">
      {/\.pdf/i.test(src) ? `manual${pg ? ` p.${pg}` : ""}` : "maker page"}
    </a>
  );
}

/** Every spec we hold for one model, each with its maker source and read date. */
export function SpecTable({ s }: { s: Station }) {
  const dims = s.specs.lengthIn?.v && s.specs.widthIn?.v && s.specs.heightIn?.v ? `${s.specs.lengthIn.v} x ${s.specs.widthIn.v} x ${s.specs.heightIn.v} in` : null;
  return (
    <div className="overflow-x-auto rounded-xl border border-black/8 bg-surface">
      <table className="w-full text-sm">
        <caption className="sr-only">{stationName(s)} specifications with sources</caption>
        <thead className="bg-surface-light text-left">
          <tr>
            <th scope="col" className="p-3 font-semibold">Spec</th>
            <th scope="col" className="p-3 font-semibold">{stationName(s)}</th>
            <th scope="col" className="p-3 font-semibold">Source</th>
          </tr>
        </thead>
        <tbody>
          {SPEC_LABEL.filter(({ key }) => s.specs[key]).map(({ key, label, fmt }) => {
            const sp = s.specs[key]!;
            return (
              <tr key={key} className="border-t border-black/6 align-top">
                <th scope="row" className="p-3 font-medium text-stone-700">{label}</th>
                <td className="p-3 tabular-nums">
                  {sp.v == null ? <span className="text-muted">Not published by {BRAND_NAME[s.brand]}</span> : fmt(sp.v, s)}
                  {sp.note && sp.v != null && /kg|mm|convert|x 2\.2|\/ 25\.4/i.test(sp.note) && <span className="block text-xs text-muted">{sp.note}</span>}
                </td>
                <td className="p-3 text-xs text-muted whitespace-nowrap">
                  <SourceLink src={sp.src} pg={sp.pg} />, {sp.at}
                </td>
              </tr>
            );
          })}
          {dims && (
            <tr className="border-t border-black/6">
              <th scope="row" className="p-3 font-medium text-stone-700">Size (L x W x H)</th>
              <td className="p-3 tabular-nums">{dims}</td>
              <td className="p-3 text-xs text-muted"><SourceLink src={s.specs.lengthIn!.src} pg={s.specs.lengthIn!.pg} />, {s.specs.lengthIn!.at}</td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

const FIT_CLASS = { runs: "text-leaf font-semibold", "start-unconfirmed": "text-spark-amber font-semibold", "too-big": "text-red-700 font-semibold", unknown: "text-muted" } as const;

/** Run time and start-up check for the common outage loads, with the working on every row. */
export function RunTable({ s, rows = runTable(s) }: { s: Station; rows?: RunRow[] }) {
  return (
    <>
      <div className="overflow-x-auto rounded-xl border border-black/8 bg-surface">
        <table className="w-full text-sm">
          <caption className="sr-only">Estimated run times on the {stationName(s)}</caption>
          <thead className="bg-surface-light text-left">
            <tr>
              <th scope="col" className="p-3 font-semibold">Device</th>
              <th scope="col" className="p-3 font-semibold">Estimated run time</th>
              <th scope="col" className="p-3 font-semibold">Can it start and carry it?</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.device.id} className="border-t border-black/6 align-top">
                <th scope="row" className="p-3 font-medium text-stone-700">
                  {r.device.label}
                  <span className="block text-xs font-normal text-muted">{r.device.basis}</span>
                </th>
                <td className="p-3 tabular-nums">
                  {r.fit === "too-big" ? <span className="text-muted">Not possible</span> : fmtHours(r.hours)}
                  {r.fit !== "too-big" && <span className="block text-xs text-muted">{r.working}</span>}
                </td>
                <td className="p-3">
                  <span className={FIT_CLASS[r.fit]}>{FIT_TEXT[r.fit]}</span>
                  <span className="block text-xs text-muted">{fitWhy(s, r.device, r.fit)}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-muted mt-3 max-w-3xl">
        Estimates, not measurements: rated capacity x {USABLE_FRACTION} (inverter and conversion losses) divided by the device&apos;s
        watts. Fridges, freezers and TVs use their yearly energy spread over the day. The start-up check is the generator-sizing
        rule: running watts under continuous output, plus the biggest motor start under the stated surge. Device figures and their
        sources are on the{" "}
        <Link href="/methodology" className="underline underline-offset-2">methodology</Link> page. Check your own device&apos;s label.
      </p>
    </>
  );
}

/** "See today's price at <maker>": tracked only when the maker is a partner. */
/** One look for every store link, partner or not, so lists don't visibly favour partners. */
const STORE_LINK_CLASS = "underline underline-offset-2 text-stone-800 hover:text-spark-orange";

export function StoreLink({ s, className }: { s: Station; className?: string }) {
  return (
    <PlainLink href={s.makerUrl} className={className ?? STORE_LINK_CLASS}>
      See today&apos;s price at {BRAND_NAME[s.brand]}
    </PlainLink>
  );
}

/** Where the maker's own sources disagree, and what we did about it. */
export function ConflictList({ s }: { s: Station }) {
  const items = s.conflicts.filter((c) => c.values?.length && !/site product data|older copy|earlier stored/i.test(c.note ?? ""));
  if (!items.length) return null;
  return (
    <ul className="list-disc pl-5 text-sm text-stone-700 space-y-1">
      {items.map((c, i) => {
        const r = (c as { resolved?: string }).resolved;
        return (
          <li key={i}>
            <strong>{String(c.field)}</strong>: {c.values.map(String).join(" vs ")}. {c.note}
            {r ? ` Decision: ${r.replace(/^unresolved: /i, "left out, because ")}` : ""}
          </li>
        );
      })}
    </ul>
  );
}
