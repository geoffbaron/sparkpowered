import Link from "next/link";
import Byline from "@/components/Byline";
import { AffiliateDisclosure } from "@/components/affiliate";
import { Breadcrumbs, Disclaimer, RelatedLinks, Section, Sources } from "@/components/content";
import { QuickAnswer } from "@/components/guide-ui";
import { StoreLink } from "@/components/stations";
import {
  COMPARE_ROWS, FIT_TEXT, STATIONS_PAGES_UPDATED, device, differences, fmtHours, pageStation, pairsFor, rivalOf,
  pickFor, runRow, sourcesFor, specNum, stationName, stationPath, TABLE_DEVICES, type Pair,
} from "@/lib/stations";
import type { Station } from "@/data/stations";

export const pairTitle = (a: Station, b: Station) => `${stationName(a)} vs ${stationName(b)}`;


/** Data-built head-to-head page for two models from the station database. */
export function StationCompare({ pair }: { pair: Pair }) {
  const a = pageStation(pair.a)!;
  const b = pageStation(pair.b)!;
  const title = pairTitle(a, b);
  const path = `/compare/${pair.slug}`;
  const d = differences(a, b);
  const aWins = d.filter((x) => x.winner.id === a.id);
  const bWins = d.filter((x) => x.winner.id === b.id);
  const fmtRow = (x: (typeof d)[number]) => `${x.row.phrase} (${x.row.show(x.winner)} vs ${x.row.show(x.loser)})`;
  const list = (xs: string[]) => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);
  const pickA = pickFor(a, b);
  const pickB = pickFor(b, a);
  // Only loads where one starts it and the other can't: elsewhere the run time just follows battery size.
  const fits = (s: typeof a, id: string) => runRow(s, device(id))?.fit;
  const splitLoads = TABLE_DEVICES.filter((id) => (fits(a, id) === "runs") !== (fits(b, id) === "runs"));
  const capA = specNum(a, "capacityWh")!;
  const capB = specNum(b, "capacityWh")!;
  const bigger = capA >= capB ? a : b;
  const capPct = Math.round((Math.max(capA, capB) / Math.min(capA, capB) - 1) * 100);
  const more = [...pairsFor(a.id), ...pairsFor(b.id)].filter((p) => p.slug !== pair.slug).slice(0, 4);

  return (
    <article className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <Breadcrumbs items={[{ name: "Comparisons", path: "/compare" }, { name: title, path }]} />
      <header className="mb-6">
        <p className="text-sm font-semibold uppercase tracking-wide text-spark-amber mb-3">Head to head</p>
        <h1 className="text-3xl sm:text-4xl font-extrabold leading-tight">{title}</h1>
      </header>
      <Byline path={path} updated={STATIONS_PAGES_UPDATED} article={{ headline: title, description: `${title}: specs side by side from both makers, with estimated run times.` }} />
      <QuickAnswer>
        {pickA.length > 0 && <p><strong>Pick the {stationName(a)}</strong> for {list(pickA)}.</p>}
        {pickB.length > 0 && <p><strong>Pick the {stationName(b)}</strong> for {list(pickB)}.</p>}
        {aWins.length > 0 && <p className="text-sm">The {stationName(a)} has {list(aWins.map(fmtRow))}.</p>}
        {bWins.length > 0 && <p className="text-sm">The {stationName(b)} has {list(bWins.map(fmtRow))}.</p>}
        <p className="text-sm text-stone-600">
          Same size class and price band at the makers&apos; US stores. Differences under 10% are left out of this summary.
        </p>
      </QuickAnswer>

      <Section title="Specs side by side">
        <div className="overflow-x-auto rounded-xl border border-black/8 bg-surface">
          <table className="w-full text-sm">
            <caption className="sr-only">{title} specifications</caption>
            <thead className="bg-surface-light text-left">
              <tr>
                <th scope="col" className="p-3 font-semibold w-1/3">Spec</th>
                <th scope="col" className="p-3 font-semibold"><Link href={stationPath(a.id)} className="underline underline-offset-2">{stationName(a)}</Link></th>
                <th scope="col" className="p-3 font-semibold"><Link href={stationPath(b.id)} className="underline underline-offset-2">{stationName(b)}</Link></th>
              </tr>
            </thead>
            <tbody>
              {COMPARE_ROWS.map((r) => {
                const win = d.find((x) => x.row.key === r.key)?.winner.id;
                return (
                  <tr key={r.key} className="border-t border-black/6">
                    <th scope="row" className="p-3 font-medium text-stone-700">{r.label}</th>
                    <td className={`p-3 tabular-nums ${win === a.id ? "font-bold text-green-800" : ""}`}>{r.show(a)}</td>
                    <td className={`p-3 tabular-nums ${win === b.id ? "font-bold text-green-800" : ""}`}>{r.show(b)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="text-xs text-muted mt-3">Bold green marks a figure that is better by 10% or more. Cycle counts are each maker&apos;s claim to its own end point, so they are not ranked.</p>
      </Section>

      <Section title="Run times in an outage (estimates)">
        <p className="text-stone-700 mb-3">
          {capPct > 0 ? `The ${stationName(bigger)} stores ${capPct}% more, so it runs any load that both can start about ${capPct}% longer.` : "Both store the same, so any load both can start runs about as long on either."}
          {splitLoads.length === 0 && " Both start every load in our 16-device table."}
        </p>
        {splitLoads.length > 0 && (
        <div className="overflow-x-auto rounded-xl border border-black/8 bg-surface">
          <table className="w-full text-sm">
            <caption className="sr-only">Loads only one of them starts</caption>
            <thead className="bg-surface-light text-left">
              <tr>
                <th scope="col" className="p-3 font-semibold">Device only one of them starts</th>
                <th scope="col" className="p-3 font-semibold">{stationName(a)}</th>
                <th scope="col" className="p-3 font-semibold">{stationName(b)}</th>
              </tr>
            </thead>
            <tbody>
              {splitLoads.map((id) => {
                const dev = device(id);
                return (
                  <tr key={id} className="border-t border-black/6 align-top">
                    <th scope="row" className="p-3 font-medium text-stone-700">{dev.label}</th>
                    {[a, b].map((s) => {
                      const r = runRow(s, dev)!;
                      return (
                        <td key={s.id} className="p-3 tabular-nums">
                          {r.fit === "too-big" ? "Too big" : fmtHours(r.hours)}
                          {r.fit !== "runs" && r.fit !== "too-big" && <span className="block text-xs text-spark-amber">{FIT_TEXT[r.fit]}</span>}
                          {r.fit !== "too-big" && <span className="block text-xs text-muted">{r.working}</span>}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        )}
        <p className="text-xs text-muted mt-3">
          Estimates: rated capacity x 0.85 divided by the device&apos;s watts; start-up checked against the stated surge. Each model&apos;s page has the full table. See the{" "}
          <Link href="/methodology" className="underline underline-offset-2">methodology</Link>.
        </p>
      </Section>

      <Section title="Where to buy">
        <AffiliateDisclosure className="mb-4" />
        <ul className="space-y-1">
          <li><StoreLink s={a} /> ({stationName(a)})</li>
          <li><StoreLink s={b} /> ({stationName(b)})</li>
        </ul>
        <p className="text-sm text-muted mt-2">We don&apos;t list prices; the links go to each maker&apos;s page.</p>
      </Section>

      <Disclaimer>Specs are copied from the makers&apos; US pages and manuals on the dates shown in the sources. I haven&apos;t tested these units.</Disclaimer>
      <RelatedLinks
        links={[
          { href: stationPath(a.id), label: stationName(a), desc: "Every spec, sourced, and what it runs" },
          { href: stationPath(b.id), label: stationName(b), desc: "Every spec, sourced, and what it runs" },
          ...more.map((p) => ({ href: `/compare/${p.slug}`, label: pairTitle(pageStation(p.a)!, pageStation(p.b)!), desc: "Same size, same price band" })),
        ]}
      />
      <Sources checked={STATIONS_PAGES_UPDATED} items={sourcesFor([a, b])} />
    </article>
  );
}

export { rivalOf };
