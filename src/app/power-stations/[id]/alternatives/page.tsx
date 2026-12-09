import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Byline from "@/components/Byline";
import { AffiliateDisclosure } from "@/components/affiliate";
import { Breadcrumbs, Disclaimer, RelatedLinks, Section, Sources } from "@/components/content";
import { QuickAnswer } from "@/components/guide-ui";
import { StoreLink } from "@/components/stations";
import { ALT_PAGES, alternativesPath } from "@/lib/station-pages";
import {
  COMPARE_ROWS, STATIONS_PAGES_UPDATED, differences, hasComparePage, pageStation, rivalsFor, rivalOf, sourcesFor, stationName, stationPath,
} from "@/lib/stations";
import { pageMetadata } from "@/lib/seo";

export function generateStaticParams() {
  return ALT_PAGES.map((p) => ({ id: p.id }));
}

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const s = pageStation(id);
  if (!s || !ALT_PAGES.some((p) => p.id === id)) return {};
  const n = rivalsFor(id).length;
  return pageMetadata({
    title: `${stationName(s)} Alternatives: ${n} Same-Size Rivals`,
    description: `${n} power stations the same size and price band as the ${stationName(s)}, and the specs where each one beats it or falls short, from the makers' own figures.`,
    path: alternativesPath(id),
    type: "article",
  });
}

export default async function AlternativesPage({ params }: Props) {
  const { id } = await params;
  const page = ALT_PAGES.find((p) => p.id === id);
  const s = pageStation(id);
  if (!page || !s) notFound();
  const name = stationName(s);
  const path = alternativesPath(id);
  const rivals = rivalsFor(id).map((p) => ({ p, r: pageStation(rivalOf(p, id))! }));
  const title = `${name} alternatives`;

  return (
    <article className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <Breadcrumbs items={[{ name: "Power stations", path: "/power-stations" }, { name, path: stationPath(id) }, { name: "Alternatives", path }]} />
      <header className="mb-6">
        <h1 className="text-3xl sm:text-4xl font-extrabold leading-tight">{title}</h1>
      </header>
      <Byline path={path} updated={STATIONS_PAGES_UPDATED} article={{ headline: title, description: `Same-size rivals to the ${name}, from the makers' figures.` }} />
      <QuickAnswer>
        <ul className="list-disc pl-5 space-y-1">
          {rivals.map(({ r }) => {
            const d = differences(s, r);
            const better = d.filter((x) => x.winner.id === r.id).map((x) => x.row.phrase!);
            const worse = d.filter((x) => x.winner.id === s.id).map((x) => x.row.phrase!);
            return (
              <li key={r.id}>
                <strong>{stationName(r)}</strong>: {better.length ? `has ${better.join(", ")}` : "no clear spec advantage"}
                {worse.length ? `; the ${name} has ${worse.join(", ")}` : ""}.
              </li>
            );
          })}
        </ul>
      </QuickAnswer>

      <Section title="All of them side by side">
        <div className="overflow-x-auto rounded-xl border border-black/8 bg-surface">
          <table className="w-full text-sm">
            <caption className="sr-only">{name} and its alternatives</caption>
            <thead className="bg-surface-light text-left">
              <tr>
                <th scope="col" className="p-3 font-semibold">Spec</th>
                <th scope="col" className="p-3 font-semibold">{name}</th>
                {rivals.map(({ r }) => (
                  <th key={r.id} scope="col" className="p-3 font-semibold"><Link href={stationPath(r.id)} className="underline underline-offset-2">{stationName(r)}</Link></th>
                ))}
              </tr>
            </thead>
            <tbody>
              {COMPARE_ROWS.map((row) => (
                <tr key={row.key} className="border-t border-black/6">
                  <th scope="row" className="p-3 font-medium text-stone-700 whitespace-nowrap">{row.label}</th>
                  <td className="p-3 tabular-nums">{row.show(s)}</td>
                  {rivals.map(({ r }) => <td key={r.id} className="p-3 tabular-nums">{row.show(r)}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-xs text-muted mt-3">Listed: models within 25% of its capacity and 30% of its price at the maker&apos;s US store, where at least three specs differ by 10% or more. All brands we track are included, partner or not.</p>
      </Section>

      {rivals.some(({ p }) => hasComparePage(p)) && (
      <Section title="Head to head">
        <ul className="list-disc pl-5 space-y-1">
          {rivals.filter(({ p }) => hasComparePage(p)).map(({ p, r }) => (
            <li key={p.slug}><Link href={`/compare/${p.slug}`} className="underline underline-offset-2">{name} vs {stationName(r)}</Link></li>
          ))}
        </ul>
      </Section>
      )}

      <Section title="Where to buy">
        <AffiliateDisclosure className="mb-4" />
        <ul className="space-y-1">
          {[s, ...rivals.map((x) => x.r)].map((x) => <li key={x.id}><StoreLink s={x} /> ({stationName(x)})</li>)}
        </ul>
      </Section>
      {/* Built because people search for it: see page.queries (Google suggestions, checked INTENT_CHECKED). */}
      <Disclaimer>Specs from the makers&apos; US pages and manuals on the dates in the sources. I haven&apos;t tested these units.</Disclaimer>
      <RelatedLinks links={[{ href: stationPath(id), label: name, desc: "Every spec, sourced, and what it runs" }, { href: "/power-stations/finder", label: "Power station finder", desc: "Four questions, three that fit" }]} />
      <Sources checked={STATIONS_PAGES_UPDATED} items={sourcesFor([s, ...rivals.map((x) => x.r)])} />
    </article>
  );
}
