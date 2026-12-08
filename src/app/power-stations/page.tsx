import type { Metadata } from "next";
import Link from "next/link";
import Byline from "@/components/Byline";
import { Breadcrumbs, PageIntro, RelatedLinks } from "@/components/content";
import { BRAND_NAME, PAGE_STATIONS, STATIONS_PAGES_UPDATED, byCapacity, fmtW, fmtWh, specNum, stationName, stationPath } from "@/lib/stations";
import { JsonLd, pageMetadata, url } from "@/lib/seo";

const PATH = "/power-stations";
const TITLE = "Power Stations and Home Backup Batteries Compared";
const BRANDS = [...new Set(PAGE_STATIONS.map((s) => BRAND_NAME[s.brand]))].sort();
const DESCRIPTION = `${PAGE_STATIONS.length} power stations and home backup batteries from ${BRANDS.length} brands, every spec linked to the maker's own page or manual, with estimated outage run times.`;

export const metadata: Metadata = pageMetadata({ title: TITLE, description: DESCRIPTION, path: PATH });

const BANDS: [string, number, number][] = [
  ["Under 700 Wh", 0, 700], ["700 Wh to 1.5 kWh", 700, 1500], ["1.5 to 2.5 kWh", 1500, 2500], ["2.5 to 4 kWh", 2500, 4000], ["4 kWh and up", 4000, 1e9],
];

export default function PowerStationsIndex() {
  const all = [...PAGE_STATIONS].sort(byCapacity);
  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "CollectionPage",
          "@id": `${url(PATH)}#page`,
          name: TITLE,
          description: DESCRIPTION,
          url: url(PATH),
          isPartOf: { "@id": url("/#website") },
        }}
      />
      <Breadcrumbs items={[{ name: "Power stations", path: PATH }]} />
      <PageIntro
        eyebrow="The database"
        title="Every power station and home backup battery we track"
        lede={`${all.length} models from ${BRANDS.join(", ")}. Each spec comes from the maker's US page or manual, with the link and the date we read it.`}
      />
      <Byline path={PATH} updated={STATIONS_PAGES_UPDATED} />
      <p className="mb-8">
        <Link href="/power-stations/finder" className="underline underline-offset-2 text-spark-orange font-semibold">Not sure what size? Use the finder</Link>
        {" · "}
        <Link href="/power-stations/runtime-calculator" className="underline underline-offset-2 text-spark-orange font-semibold">Run time calculator</Link>
        {" · "}
        <Link href="/best" className="underline underline-offset-2 text-spark-orange font-semibold">Best lists</Link>
      </p>
      {BANDS.map(([label, lo, hi]) => {
        const band = all.filter((s) => specNum(s, "capacityWh")! >= lo && specNum(s, "capacityWh")! < hi);
        if (!band.length) return null;
        return (
          <section key={label} className="mt-10">
            <h2 className="text-2xl font-bold mb-3">{label}</h2>
            <div className="overflow-x-auto rounded-xl border border-black/8 bg-surface">
              <table className="w-full text-sm">
                <caption className="sr-only">Power stations, {label}</caption>
                <thead className="bg-surface-light text-left">
                  <tr>
                    <th scope="col" className="p-3 font-semibold">Model</th>
                    <th scope="col" className="p-3 font-semibold">Capacity</th>
                    <th scope="col" className="p-3 font-semibold">Continuous / surge</th>
                    <th scope="col" className="p-3 font-semibold">Chemistry</th>
                    <th scope="col" className="p-3 font-semibold">Weight</th>
                    <th scope="col" className="p-3 font-semibold">Expands to</th>
                  </tr>
                </thead>
                <tbody>
                  {band.map((s) => (
                    <tr key={s.id} className="border-t border-black/6">
                      <th scope="row" className="p-3 font-medium"><Link href={stationPath(s.id)} className="underline underline-offset-2">{stationName(s)}</Link></th>
                      <td className="p-3 tabular-nums">{fmtWh(specNum(s, "capacityWh")!)}</td>
                      <td className="p-3 tabular-nums">{fmtW(specNum(s, "acContinuousW")!)} / {specNum(s, "acSurgeW") != null ? fmtW(specNum(s, "acSurgeW")!) : "-"}</td>
                      <td className="p-3">{(s.specs.chemistry?.v as string) ?? "-"}</td>
                      <td className="p-3 tabular-nums">{specNum(s, "weightLb") != null ? `${specNum(s, "weightLb")} lb` : "-"}</td>
                      <td className="p-3 tabular-nums">{specNum(s, "maxCapacityWh") != null ? fmtWh(specNum(s, "maxCapacityWh")!) : s.specs.expandable?.v === false ? "No" : "-"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        );
      })}
      <p className="text-xs text-muted mt-6">
        &quot;-&quot; means the figure isn&apos;t stated or we haven&apos;t found it yet. Prices aren&apos;t listed; each model page links to the maker for today&apos;s price.
      </p>
      <RelatedLinks
        links={[
          { href: "/compare", label: "Comparisons", desc: "Same size, same price band, head to head" },
          { href: "/methodology", label: "How we get the numbers", desc: "Sources and the run time formula" },
        ]}
      />
    </div>
  );
}
