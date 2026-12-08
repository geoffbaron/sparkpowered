import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Byline from "@/components/Byline";
import { AffiliateDisclosure } from "@/components/affiliate";
import { Breadcrumbs, Disclaimer, RelatedLinks, Section, Sources } from "@/components/content";
import { QuickAnswer } from "@/components/guide-ui";
import { StoreLink } from "@/components/stations";
import { BEST_LISTS, bestBySlug, bestPath, rankBest } from "@/lib/station-best";
import { STATIONS_PAGES_UPDATED, sourcesFor, stationName, stationPath } from "@/lib/stations";
import { pageMetadata } from "@/lib/seo";

export function generateStaticParams() {
  return BEST_LISTS.filter((b) => rankBest(b).total >= 3).map((b) => ({ slug: b.slug }));
}

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const b = bestBySlug(slug);
  if (!b) return {};
  const { ranked } = rankBest(b);
  return pageMetadata({
    title: b.title,
    description: `${b.question} Ranked from makers' own specs: ${ranked.slice(0, 3).map(stationName).join(", ")}. Method written out; brands that don't pay us included.`,
    path: bestPath(b.slug),
    type: "article",
  });
}

export default async function BestPage({ params }: Props) {
  const { slug } = await params;
  const b = bestBySlug(slug);
  if (!b) notFound();
  const { ranked, total, missing } = rankBest(b);
  if (total < 3) notFound();
  const path = bestPath(b.slug);

  return (
    <article className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <Breadcrumbs items={[{ name: "Best lists", path: "/best" }, { name: b.title, path }]} />
      <header className="mb-6">
        <h1 className="text-3xl sm:text-4xl font-extrabold leading-tight">{b.title}</h1>
      </header>
      <Byline path={path} updated={STATIONS_PAGES_UPDATED} article={{ headline: b.title, description: b.question }} />
      <QuickAnswer>
        <p>
          From the makers&apos; own figures: <strong>{stationName(ranked[0])}</strong> first, then {ranked.slice(1, 3).map(stationName).join(" and ")}.
        </p>
        <p className="text-sm text-stone-600"><strong>Method:</strong> {b.method}</p>
      </QuickAnswer>

      <Section title={`The top ${ranked.length} of ${total}`}>
        <div className="overflow-x-auto rounded-xl border border-black/8 bg-surface">
          <table className="w-full text-sm">
            <caption className="sr-only">{b.title}</caption>
            <thead className="bg-surface-light text-left">
              <tr>
                <th scope="col" className="p-3 font-semibold">#</th>
                <th scope="col" className="p-3 font-semibold">Model</th>
                {b.columns.map((c) => <th key={c.label} scope="col" className="p-3 font-semibold">{c.label}</th>)}
              </tr>
            </thead>
            <tbody>
              {ranked.map((s, i) => (
                <tr key={s.id} className="border-t border-black/6">
                  <td className="p-3 tabular-nums">{i + 1}</td>
                  <th scope="row" className="p-3 font-medium"><Link href={stationPath(s.id)} className="underline underline-offset-2">{stationName(s)}</Link></th>
                  {b.columns.map((c) => <td key={c.label} className="p-3 tabular-nums">{c.show(s)}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-xs text-muted mt-3">
          Run times are estimates: rated capacity x 0.85 divided by the device&apos;s watts (<Link href="/methodology" className="underline underline-offset-2">methodology</Link>).
          {missing.length > 0 && ` ${missing.length} more models met the conditions but the maker doesn't publish the figure this list ranks by, so they aren't ranked: ${missing.map(stationName).join(", ")}.`}
        </p>
      </Section>

      <Section title="Where to buy">
        <AffiliateDisclosure className="mb-4" />
        <ul className="space-y-1">
          {ranked.map((s) => <li key={s.id}><StoreLink s={s} /> ({stationName(s)})</li>)}
        </ul>
        <p className="text-sm text-muted mt-2">No brand pays for a place on this list. We earn a commission from some of these makers and not others; the ranking is the method above either way.</p>
      </Section>
      <Disclaimer>Specs from the makers&apos; US pages and manuals. I haven&apos;t tested these units.</Disclaimer>
      <RelatedLinks
        links={[
          ...BEST_LISTS.filter((o) => o.slug !== b.slug).slice(0, 4).map((o) => ({ href: bestPath(o.slug), label: o.title, desc: o.question })),
          { href: "/power-stations/finder", label: "Power station finder", desc: "Four questions, three that fit" },
        ]}
      />
      <Sources checked={STATIONS_PAGES_UPDATED} items={sourcesFor(ranked)} />
    </article>
  );
}
