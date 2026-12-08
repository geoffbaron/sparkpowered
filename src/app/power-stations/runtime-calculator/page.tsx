import type { Metadata } from "next";
import Link from "next/link";
import Byline from "@/components/Byline";
import { Breadcrumbs, PageIntro, RelatedLinks, Section, Sources } from "@/components/content";
import RuntimeCalculator from "@/components/RuntimeCalculator";
import { DEVICES } from "@/data/stations/devices";
import { PAGE_STATIONS, STATIONS_PAGES_UPDATED, slimDevices, slimStations } from "@/lib/stations";
import { pageMetadata } from "@/lib/seo";

const PATH = "/power-stations/runtime-calculator";
const TITLE = "Power Station Run Time Calculator";
const DESCRIPTION = `How long will a power station run your devices? Pick one of ${PAGE_STATIONS.length} models or type a capacity, add devices, and see the hours with the working and a start-up check.`;

export const metadata: Metadata = pageMetadata({ title: TITLE, description: DESCRIPTION, path: PATH });

export default function RuntimeCalculatorPage() {
  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <Breadcrumbs items={[{ name: "Power stations", path: "/power-stations" }, { name: "Run time calculator", path: PATH }]} />
      <PageIntro
        eyebrow="Calculator"
        title="Power station run time calculator"
        lede="Run time = rated capacity x 0.85 / the watts you draw. Pick a station to also check whether it can carry everything at once and start the biggest motor."
      />
      <Byline path={PATH} updated={STATIONS_PAGES_UPDATED} article={{ headline: TITLE, description: DESCRIPTION }} />
      <RuntimeCalculator stations={slimStations()} devices={slimDevices()} />
      <Section title="How it works">
        <div className="text-stone-700 leading-relaxed space-y-3 text-sm max-w-3xl">
          <p>
            Usable energy is the rated capacity times 0.85, allowing for inverter and conversion losses on the AC outlets. Run time is that divided by the average watts of
            everything you add. Fridges, freezers and TVs use their yearly energy spread over the day, so the figure already allows for the compressor cycling on and off.
          </p>
          <p>
            The start-up check uses the generator-sizing rule: everything running together must fit under the continuous output, and that plus the single biggest motor&apos;s
            extra starting watts must fit under the stated surge. Boost modes for kettles and heaters don&apos;t count. Full details on the{" "}
            <Link href="/methodology" className="underline underline-offset-2">methodology</Link> page.
          </p>
          <p>These are estimates. Cold batteries, high loads and older batteries give less. Check your device&apos;s own label for its watts.</p>
        </div>
      </Section>
      <RelatedLinks
        links={[
          { href: "/power-stations/finder", label: "Power station finder", desc: "Four questions, three that fit" },
          { href: "/power-stations", label: "All power stations", desc: "The full database, by size" },
        ]}
      />
      <Sources checked={STATIONS_PAGES_UPDATED} items={[...new Map(DEVICES.map((d) => [d.source.url, { name: d.source.name, url: d.source.url, detail: `read ${d.source.at}` }])).values()]} />
    </div>
  );
}
