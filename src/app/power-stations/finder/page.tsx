import type { Metadata } from "next";
import Link from "next/link";
import Byline from "@/components/Byline";
import { Breadcrumbs, PageIntro, RelatedLinks, Section } from "@/components/content";
import StationFinder from "@/components/StationFinder";
import { PAGE_STATIONS, STATIONS_PAGES_UPDATED, slimDevices, slimStations } from "@/lib/stations";
import { pageMetadata } from "@/lib/seo";

const PATH = "/power-stations/finder";
const TITLE = "Power Station Finder: What Size Do I Need?";
const DESCRIPTION = `Tell us what you need to run in an outage, for how long, what you can lift and whether you need 240 V. We check ${PAGE_STATIONS.length} models and show the three smallest that do the job.`;

export const metadata: Metadata = pageMetadata({ title: TITLE, description: DESCRIPTION, path: PATH });

export default function FinderPage() {
  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <Breadcrumbs items={[{ name: "Power stations", path: "/power-stations" }, { name: "Finder", path: PATH }]} />
      <PageIntro eyebrow="Finder" title="Which power station do I need?" lede="Four questions. We check every model in the database and show the three smallest that run it all, for as long as you need." />
      <Byline path={PATH} updated={STATIONS_PAGES_UPDATED} article={{ headline: TITLE, description: DESCRIPTION }} />
      <StationFinder stations={slimStations()} devices={slimDevices()} />
      <Section title="How it picks">
        <p className="text-sm text-stone-700 leading-relaxed max-w-3xl">
          A model qualifies when everything you picked fits under its continuous output, the biggest motor start fits under its stated surge, its battery lasts the time you
          chose (rated capacity x 0.85 / your average watts), it meets your weight limit by the maker&apos;s stated weight, and it has 240 V if you need it. Of those, it shows
          the smallest batteries first. Add-on batteries aren&apos;t counted. See the <Link href="/methodology" className="underline underline-offset-2">methodology</Link>.
        </p>
      </Section>
      <RelatedLinks links={[{ href: "/power-stations/runtime-calculator", label: "Run time calculator", desc: "Your own devices and watts" }, { href: "/best", label: "Best lists", desc: "Ranked from the data, method shown" }]} />
    </div>
  );
}
