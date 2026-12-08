import type { MetadataRoute } from "next";
import { DATA_ROUTES, ROUTES, url } from "@/lib/seo";
import { DATA_UPDATED } from "@/lib/energy";
import { COMPARISONS } from "@/data/comparisons";
import { STATION_ROUTES } from "@/lib/station-routes";
import { STATIONS_PAGES_UPDATED } from "@/lib/stations";

/** ISO dates compare as strings. */
const later = (a: string, b: string) => (a > b ? a : b);

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    ...ROUTES.map((route) => ({ url: url(route.path), lastModified: DATA_ROUTES.has(route.path) ? later(route.lastModified, DATA_UPDATED) : route.lastModified })),
    ...COMPARISONS.map((c) => ({ url: url(`/compare/${c.slug}`), lastModified: c.updated })),
    ...STATION_ROUTES().map((path) => ({ url: url(path), lastModified: STATIONS_PAGES_UPDATED })),
  ];
}
