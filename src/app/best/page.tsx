import type { Metadata } from "next";
import Link from "next/link";
import Byline from "@/components/Byline";
import { Breadcrumbs, PageIntro } from "@/components/content";
import { BEST_LISTS, bestPath, rankBest } from "@/lib/station-best";
import { STATIONS_PAGES_UPDATED } from "@/lib/stations";
import { pageMetadata } from "@/lib/seo";

const PATH = "/best";
const TITLE = "Best Power Stations for Home Backup, Ranked From the Data";
const DESCRIPTION = "Power stations ranked for CPAPs, fridges, sump pumps, well pumps, Starlink and more, straight from the makers' specs, each with its method written out.";

export const metadata: Metadata = pageMetadata({ title: TITLE, description: DESCRIPTION, path: PATH });

export default function BestIndex() {
  const lists = BEST_LISTS.filter((b) => rankBest(b).total >= 3);
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <Breadcrumbs items={[{ name: "Best lists", path: PATH }]} />
      <PageIntro eyebrow="Ranked from the data" title="Best power stations, by job" lede="Every list is ranked by one stated method from the makers' own figures. No brand pays for a place." />
      <Byline path={PATH} updated={STATIONS_PAGES_UPDATED} />
      <ul className="grid sm:grid-cols-2 gap-3">
        {lists.map((b) => (
          <li key={b.slug}>
            <Link href={bestPath(b.slug)} className="block h-full bg-surface rounded-xl border border-black/8 p-5 hover:border-amber-300">
              <span className="font-semibold">{b.title}</span>
              <span className="block text-sm text-muted mt-1">{b.question}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
