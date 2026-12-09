import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Byline from "@/components/Byline";
import { AffiliateDisclosure } from "@/components/affiliate";
import { Breadcrumbs, Disclaimer, RelatedLinks, Section, Sources } from "@/components/content";
import { QuickAnswer } from "@/components/guide-ui";
import { ConflictList, RunTable, SpecTable, StoreLink } from "@/components/stations";
import { STATIONS } from "@/data/stations";
import {
  BRAND_NAME, OLD_WHAT_IT_RUNS, PAGE_STATIONS, STATIONS_PAGES_UPDATED, device, differences, fmtHours, fmtW, fmtWh,
  hasComparePage, pageStation, rivalsFor, rivalOf, runRow, runTable, sourcesFor, specNum, stationName, stationPath,
} from "@/lib/stations";
import { alternativesPath, hasAlternativesPage } from "@/lib/station-pages";
import { pageMetadata } from "@/lib/seo";

export function generateStaticParams() {
  return PAGE_STATIONS.map((s) => ({ id: s.id }));
}

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const s = pageStation(id);
  if (!s) return {};
  const fridge = runRow(s, device("fridge"))!;
  return pageMetadata({
    title: `${stationName(s)} Specs: Solar Input, Weight, Run Times`,
    description: `${stationName(s)}: ${fmtWh(specNum(s, "capacityWh")!)}, ${fmtW(specNum(s, "acContinuousW")!)} continuous. Runs a typical fridge ${fmtHours(fridge.hours)} (estimate, working shown). Every spec linked to ${BRAND_NAME[s.brand]}'s own page or manual.`,
    path: stationPath(s.id),
    type: "article",
  });
}

const list = (xs: string[]) => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);

export default async function StationPage({ params }: Props) {
  const { id } = await params;
  const s = pageStation(id);
  if (!s) notFound();
  const name = stationName(s);
  const path = stationPath(s.id);
  const cap = specNum(s, "capacityWh")!;
  const cont = specNum(s, "acContinuousW")!;
  const surge = specNum(s, "acSurgeW");
  const rows = runTable(s);
  const at = (d: string) => rows.find((r) => r.device.id === d)!;
  const fridge = at("fridge");
  const cpap = at("cpap");
  const sump = at("sump-half");
  const tooBig = rows.filter((r) => r.fit === "too-big").map((r) => r.device.label);
  const chem = s.specs.chemistry?.v;
  const cycles = specNum(s, "cycles");
  const batteries = ((s.specs.compatibleBatteries?.v as string[] | null) ?? []).map((b) => STATIONS.find((x) => x.id === b)).filter((x) => !!x);
  const solar = specNum(s, "solarInputW");
  const weight = specNum(s, "weightLb");
  const rivals = rivalsFor(s.id).map((p) => ({ p, r: pageStation(rivalOf(p, s.id))! }));

  return (
    <article className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <Breadcrumbs items={[{ name: "Power stations", path: "/power-stations" }, { name, path }]} />
      <header className="mb-6">
        <p className="text-sm font-semibold uppercase tracking-wide text-spark-amber mb-3">{s.kind === "home-backup" ? "Home backup battery" : "Portable power station"}</p>
        <h1 className="text-3xl sm:text-4xl font-extrabold leading-tight">{name} specs: solar input, weight and run times</h1>
      </header>
      <Byline
        path={path}
        updated={STATIONS_PAGES_UPDATED}
        article={{ headline: `${name} specs: solar input, weight and run times`, description: `${name} specs from the maker, with estimated run times for outage loads.` }}
      />
      <QuickAnswer>
        <p>
          The {name} stores {fmtWh(cap)}
          {chem ? ` (${chem}${cycles ? `, rated ${cycles.toLocaleString("en-US")} cycles` : ""})` : ""} and puts out {fmtW(cont)} continuous
          {surge ? `, ${fmtW(surge)} surge` : ""}
          {solar ? `. It takes up to ${fmtW(solar)} of solar` : ""}
          {weight ? `${solar ? " and weighs" : ". It weighs"} ${weight} lb` : ""}. In an outage that runs a typical fridge {fmtHours(fridge.hours)}
          {fridge.fit === "runs" ? "" : fridge.fit === "start-unconfirmed" ? " if it can start it, which the stated specs do not confirm" : ""}, and a CPAP with its heated
          humidifier {fmtHours(cpap.hours)}. These are estimates: {fridge.working.replace(/ = [^=]*$/, "")} for the fridge.
        </p>
        <p>
          {sump.fit === "runs" ? `It can start a 1/2 HP sump pump. ` : sump.fit === "start-unconfirmed" ? `Its stated specs do not confirm it can start a 1/2 HP sump pump. ` : `A 1/2 HP sump pump is too big for it. `}
          {tooBig.length ? `Too big for it: ${list(tooBig)}.` : "Every load in the table below fits its output."}
        </p>
      </QuickAnswer>
      {s.manualUrl && (
        <p className="text-sm mb-6">
          <a href={s.manualUrl} target="_blank" rel="noopener" className="underline underline-offset-2 text-stone-800 hover:text-spark-orange">
            Manual (PDF) from {BRAND_NAME[s.brand]}<span className="sr-only"> (opens in a new tab)</span>
          </a>
        </p>
      )}

      <Section title={`What the ${name} runs, and for how long`}>
        <RunTable s={s} rows={rows} />
        {OLD_WHAT_IT_RUNS[s.id] && (
          <p className="mt-3 text-sm">
            More on this model in an outage: <Link href={OLD_WHAT_IT_RUNS[s.id]} className="underline underline-offset-2 text-spark-orange">what the {name} can run</Link>.
          </p>
        )}
      </Section>

      <Section title="Specs, each linked to the maker">
        <SpecTable s={s} />
        <p className="text-xs text-muted mt-3">
          &quot;Not published&quot; means we checked the maker&apos;s US spec table and manual and found no figure. Missing rows were not found yet.
        </p>
      </Section>

      {batteries.length > 0 && (
        <Section title="Add-on batteries">
          <ul className="list-disc pl-5 text-stone-700 space-y-1">
            {batteries.map((b) => (
              <li key={b!.id}>
                {stationName(b!)}
                {specNum(b!, "capacityWh") ? `, ${fmtWh(specNum(b!, "capacityWh")!)}` : ""}
                {specNum(b!, "weightLb") ? `, ${specNum(b!, "weightLb")} lb` : ""}
              </li>
            ))}
          </ul>
          {specNum(s, "maxCapacityWh") && <p className="text-sm text-muted mt-2">{BRAND_NAME[s.brand]} states it expands to {fmtWh(specNum(s, "maxCapacityWh")!)} in all.</p>}
        </Section>
      )}

      {rivals.length > 0 && (
        <Section title="Same size, same price band: how it compares">
          <ul className="space-y-3">
            {rivals.map(({ p, r }) => {
              const d = differences(s, r);
              const wins = d.filter((x) => x.winner.id === s.id).map((x) => x.row.phrase!);
              const loses = d.filter((x) => x.winner.id === r.id).map((x) => x.row.phrase!);
              return (
                <li key={p.slug} className="bg-surface rounded-xl border border-black/8 p-4">
                  {hasComparePage(p) ? (
                    <Link href={`/compare/${p.slug}`} className="font-semibold underline underline-offset-2 hover:text-spark-orange">
                      {name} vs {stationName(r)}
                    </Link>
                  ) : (
                    <Link href={stationPath(r.id)} className="font-semibold underline underline-offset-2 hover:text-spark-orange">
                      {stationName(r)}
                    </Link>
                  )}
                  <span className="block text-sm text-stone-700 mt-1">
                    {wins.length ? `The ${name} has ${list(wins)}. ` : ""}
                    {loses.length ? `The ${stationName(r)} has ${list(loses)}.` : ""}
                  </span>
                </li>
              );
            })}
          </ul>
          <p className="text-xs text-muted mt-3">
            Rivals are models within 25% of its capacity and 30% of its price at the maker&apos;s US store, where at least three specs differ by 10% or more.
          </p>
          {hasAlternativesPage(s.id) && (
            <p className="mt-3 text-sm">
              <Link href={alternativesPath(s.id)} className="underline underline-offset-2 text-spark-orange">Alternatives to the {name}</Link>
            </p>
          )}
        </Section>
      )}

      <Section title="Where the maker contradicts itself">
        {s.conflicts.length ? (
          <ConflictList s={s} />
        ) : (
          <p className="text-sm text-stone-700">We found no figures where {BRAND_NAME[s.brand]}&apos;s own pages disagree for this model.</p>
        )}
      </Section>

      <Section title="Where to buy">
        <AffiliateDisclosure className="mb-4" />
        <p>
          <StoreLink s={s} />. We don&apos;t list prices; they change too often.
        </p>
      </Section>

      <Disclaimer>
        Specs are copied from {BRAND_NAME[s.brand]}&apos;s US pages and manuals on the dates shown. I haven&apos;t tested this unit. Run times are estimates from the stated capacity.
      </Disclaimer>
      <RelatedLinks
        links={[
          { href: "/power-stations", label: "All power stations", desc: "The full database, by size" },
          { href: "/power-stations/runtime-calculator", label: "Run time calculator", desc: "Pick this station, add your own devices" },
          { href: "/power-stations/finder", label: "Power station finder", desc: "Four questions, three that fit" },
          { href: "/methodology", label: "How we get the numbers", desc: "Sources and the run time formula" },
        ]}
      />
      <Sources checked={STATIONS_PAGES_UPDATED} items={sourcesFor([s], Object.keys(s.specs) as never)} />
    </article>
  );
}
