import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Byline from "@/components/Byline";
import { AffiliateDisclosure } from "@/components/affiliate";
import { Breadcrumbs, Callout, Disclaimer, RelatedLinks, Section, Sources } from "@/components/content";
import { QuickAnswer } from "@/components/guide-ui";
import { StoreLink } from "@/components/stations";
import { DEVICES } from "@/data/stations/devices";
import { RUN_DEVICE_SLUG, RUN_PAGES, runPage, runPagePath } from "@/lib/station-pages";
import {
  FIT_TEXT, STATIONS_PAGES_UPDATED, device, fitWhy, fmtHours, fmtW, pageStation, rivalsFor, rivalOf, runRow, sourcesFor,
  specNum, stationName, stationPath,
} from "@/lib/stations";
import { pageMetadata } from "@/lib/seo";

export function generateStaticParams() {
  return RUN_PAGES.map((p) => ({ id: p.id, device: RUN_DEVICE_SLUG[p.device].slug }));
}

type Props = { params: Promise<{ id: string; device: string }> };

function load(id: string, slug: string) {
  const p = runPage(id, slug);
  const s = pageStation(id);
  if (!p || !s) return null;
  const d = device(p.device);
  return { p, s, d, r: runRow(s, d)!, noun: RUN_DEVICE_SLUG[p.device].noun };
}

/** Most searches behind these pages ask "how long", so the title asks it too when they do. */
const asksHowLong = (queries: string[]) => queries.some((q) => /how long|run ?time|last/i.test(q));
const tc = (noun: string) => noun.replace(/\b(?!an?\b)\w/g, (c) => c.toUpperCase());
const headline = (name: string, noun: string, queries: string[]) =>
  asksHowLong(queries) ? `How Long Will the ${name} Run ${tc(noun)}?` : `Can the ${name} Run ${tc(noun)}?`;
/** Use the word people typed: "fridge" if that is what the searches say. */
const searchNoun = (noun: string, queries: string[]) => (noun === "a refrigerator" && queries.some((q) => /fridge/i.test(q)) ? "a fridge" : noun);

const answer = (fit: string) => (fit === "runs" ? "Yes" : fit === "too-big" ? "No" : "Probably not reliably");

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id, device: slug } = await params;
  const x = load(id, slug);
  if (!x) return {};
  const { s, r, noun, p } = x;
  return pageMetadata({
    title: headline(stationName(s), noun, p.queries),
    description: `${answer(r.fit)}. ${r.fit === "too-big" ? "" : `About ${fmtHours(r.hours)} on ${searchNoun(noun, p.queries)} (estimate): ${r.working}. `}Start-up checked against the ${stationName(s)}'s stated surge, working shown.`,
    path: runPagePath(s.id, x.p.device),
    type: "article",
  });
}

export default async function RunPage({ params }: Props) {
  const { id, device: slug } = await params;
  const x = load(id, slug);
  if (!x) notFound();
  const { p, s, d, r, noun } = x;
  const name = stationName(s);
  const path = runPagePath(s.id, p.device);
  const title = asksHowLong(p.queries) ? `How long will the ${name} run ${noun}?` : `Can the ${name} run ${noun}?`;
  // Related devices people compare against: the other sizes of the same kind of load.
  const family = DEVICES.filter((o) => o.id !== d.id && o.id.split("-")[0] === d.id.split("-")[0]);
  const rivals = rivalsFor(s.id).map((pp) => pageStation(rivalOf(pp, s.id))!).map((o) => ({ o, rr: runRow(o, d)! })).sort((a, b) => b.rr.hours - a.rr.hours);
  const cap = specNum(s, "capacityWh")!;

  return (
    <article className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <Breadcrumbs items={[{ name: "Power stations", path: "/power-stations" }, { name, path: stationPath(s.id) }, { name: `Runs ${noun}?`, path }]} />
      <header className="mb-6">
        <h1 className="text-3xl sm:text-4xl font-extrabold leading-tight">{title}</h1>
      </header>
      <Byline path={path} updated={STATIONS_PAGES_UPDATED} article={{ headline: title, description: `${title} Estimated run time and start-up check, working shown.` }} />
      <QuickAnswer>
        <p>
          <strong>{answer(r.fit)}.</strong>{" "}
          {r.fit === "too-big"
            ? `${d.label} needs ${fmtW(d.runW)} running and the ${name} puts out ${fmtW(specNum(s, "acContinuousW")!)} continuous.`
            : `About ${fmtHours(r.hours)}. ${fitWhy(s, d, r.fit).replace(/^./, (c) => c.toUpperCase())}.`}
        </p>
        <p className="text-sm text-stone-600">This is an estimate from the maker&apos;s stated figures, not a measurement. The working is below.</p>
      </QuickAnswer>

      <Section title="The working">
        <ol className="list-decimal pl-5 space-y-2 text-stone-700">
          <li>Rated capacity: {cap.toLocaleString("en-US")} Wh ({s.specs.capacityWh?.src.includes(".pdf") ? "manual" : "maker page"}, read {s.specs.capacityWh?.at}).</li>
          <li>Usable on the AC outlets: {cap.toLocaleString("en-US")} x 0.85 = {Math.round(cap * 0.85).toLocaleString("en-US")} Wh. The 0.85 allows for inverter losses; see the <Link href="/methodology" className="underline underline-offset-2">methodology</Link>.</li>
          <li>Device: {d.label}, {Math.round(d.avgW).toLocaleString("en-US")} W on average. {d.basis}. Source: {d.source.name}.</li>
          <li>Run time: {r.working}.</li>
          <li>Start-up: {fitWhy(s, d, r.fit)}. Result: {FIT_TEXT[r.fit].toLowerCase()}.</li>
        </ol>
        {r.fit === "start-unconfirmed" && (
          <Callout tone="warn">
            <p>The stated specs don&apos;t confirm the start. Plug yours in and test it before an outage, and keep other loads off while it starts.</p>
          </Callout>
        )}
      </Section>

      {family.length > 0 && (
        <Section title="Other sizes">
          <ul className="list-disc pl-5 text-stone-700 space-y-1">
            {family.map((o) => {
              const rr = runRow(s, o)!;
              return <li key={o.id}>{o.label}: {rr.fit === "too-big" ? "too big" : `${fmtHours(rr.hours)}, ${FIT_TEXT[rr.fit].toLowerCase()}`}.</li>;
            })}
          </ul>
        </Section>
      )}

      {rivals.length > 0 && (
        <Section title="Same size rivals on the same load">
          <ul className="list-disc pl-5 text-stone-700 space-y-1">
            {rivals.map(({ o, rr }) => (
              <li key={o.id}>
                <Link href={stationPath(o.id)} className="underline underline-offset-2">{stationName(o)}</Link>: {rr.fit === "too-big" ? "too big" : `${fmtHours(rr.hours)}, ${FIT_TEXT[rr.fit].toLowerCase()}`}
              </li>
            ))}
          </ul>
        </Section>
      )}

      <Section title="Where to buy">
        <AffiliateDisclosure className="mb-4" />
        <p><StoreLink s={s} />.</p>
      </Section>
      {/* Built because people search for it: see p.queries (Google suggestions, checked INTENT_CHECKED). */}
      <Disclaimer>Run times are estimates from stated figures. I haven&apos;t tested this unit with this device.</Disclaimer>
      <RelatedLinks
        links={[
          { href: stationPath(s.id), label: `${name}: everything it runs`, desc: "16 common outage loads with the working" },
          { href: "/power-stations/runtime-calculator", label: "Run time calculator", desc: "Your own devices, your own watts" },
        ]}
      />
      <Sources
        checked={STATIONS_PAGES_UPDATED}
        items={[...sourcesFor([s], ["capacityWh", "acContinuousW", "acSurgeW"]), { name: d.source.name, url: d.source.url, detail: `"${d.source.quote}", read ${d.source.at}` }]}
      />
    </article>
  );
}
