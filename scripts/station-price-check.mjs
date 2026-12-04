#!/usr/bin/env node
/**
 * Weekly price and new-model check for the power station database.
 *
 * Read-only. It never edits src/data/stations/stations.json or
 * data/station-prices/prices.json: it writes a report for a person to review.
 *
 *   node scripts/station-price-check.mjs            # report only
 *   node scripts/station-price-check.mjs --history  # also append today's readings to data/station-prices/history.jsonl
 *   node scripts/station-price-check.mjs --brand ecoflow --no-new
 *
 * Polite by design: an honest user agent, robots.txt honoured, one request at
 * a time with a pause between requests to the same site, a timeout, and no
 * retries beyond one after a 429. Only the makers' own public Shopify product
 * endpoints (/products/<handle>.js, /products.json) and, for non-Shopify
 * makers, the product page's own structured data. No Amazon (its terms forbid
 * automated reading; Amazon prices need the Product Advertising API or a
 * person). No paid tools, no AI calls.
 *
 * Report: data/station-prices/reports/<date>.md
 */

import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const UA = "SparkPoweredPriceCheck/1.0 (+https://sparkpowered.com; weekly, read-only)";
const PAUSE_MS = 4000;
const TIMEOUT_MS = 20000;
/** A price move smaller than this is not reported. */
const MIN_CHANGE_USD = 1;

const args = process.argv.slice(2);
const flag = (f) => args.includes(f);
const opt = (f) => (args.includes(f) ? args[args.indexOf(f) + 1] : null);
const today = new Date().toISOString().slice(0, 10);

const stations = JSON.parse(readFileSync(join(ROOT, "src/data/stations/stations.json"), "utf8"));
const pricesPath = join(ROOT, "data/station-prices/prices.json");
const prices = existsSync(pricesPath) ? JSON.parse(readFileSync(pricesPath, "utf8")) : {};
const ignorePath = join(ROOT, "data/station-prices/ignore-handles.json");
const ignore = existsSync(ignorePath) ? JSON.parse(readFileSync(ignorePath, "utf8")) : {};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const lastHit = new Map();
const robotsCache = new Map();

async function rawGet(url) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    return await fetch(url, { headers: { "user-agent": UA, accept: "application/json,text/html;q=0.9" }, signal: ctrl.signal, redirect: "follow" });
  } finally {
    clearTimeout(t);
  }
}

/** robots.txt rules for user-agent * (and ours), longest match wins. */
async function allowed(url) {
  const u = new URL(url);
  if (!robotsCache.has(u.host)) {
    let rules = [];
    try {
      const r = await rawGet(`${u.protocol}//${u.host}/robots.txt`);
      if (r.ok) {
        let applies = false;
        let lastWasAgent = false;
        for (const line of (await r.text()).split(/\r?\n/)) {
          const [k, ...rest] = line.split(":");
          const key = (k || "").trim().toLowerCase();
          const val = rest.join(":").trim();
          if (key === "user-agent") {
            const mine = val === "*" || /sparkpowered/i.test(val);
            applies = lastWasAgent ? applies || mine : mine;
            lastWasAgent = true;
          } else {
            lastWasAgent = false;
            if (applies && (key === "disallow" || key === "allow") && val) rules.push({ allow: key === "allow", path: val });
          }
        }
      }
    } catch {
      rules = [];
    }
    robotsCache.set(u.host, rules);
  }
  const path = u.pathname + u.search;
  const toRe = (p) => new RegExp("^" + p.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\\\$$/, "$"));
  let best = null;
  for (const r of robotsCache.get(u.host)) {
    if (toRe(r.path).test(path) && (!best || r.path.length > best.path.length)) best = r;
  }
  return !best || best.allow;
}

/** Polite GET: robots check, per-host pause, one retry after a 429. */
async function get(url) {
  if (!(await allowed(url))) return { blocked: "robots.txt" };
  const host = new URL(url).host;
  for (let attempt = 0; attempt < 2; attempt++) {
    const wait = (lastHit.get(host) ?? 0) + PAUSE_MS - Date.now();
    if (wait > 0) await sleep(wait);
    lastHit.set(host, Date.now());
    try {
      const r = await rawGet(url);
      if (r.status === 429 && attempt === 0) {
        await sleep(60000);
        continue;
      }
      if (!r.ok) return { error: `HTTP ${r.status}` };
      return { body: await r.text() };
    } catch (e) {
      return { error: String(e.name === "AbortError" ? "timeout" : e.message) };
    }
  }
  return { error: "HTTP 429 twice" };
}

/** Shopify prices: .js is in cents, .json in dollars as strings. */
function pickVariant(product, wanted) {
  const vs = product.variants || [];
  if (wanted) {
    const v = vs.find((x) => (x.title || x.public_title || "") === wanted) || vs.find((x) => (x.title || x.public_title || "").includes(wanted));
    if (v) return v;
    return null;
  }
  return vs.length === 1 ? vs[0] : null;
}

async function readShopify(s) {
  const { host, handle, variant } = s.shopify;
  const res = await get(`https://${host}/products/${handle}.js`);
  if (!res.body) return { status: res.blocked ? `skipped (${res.blocked})` : `not read (${res.error})` };
  let p;
  try {
    p = JSON.parse(res.body);
  } catch {
    return { status: "not read (not JSON)" };
  }
  const v = pickVariant(p, variant);
  if (!v) return { status: `variant "${variant ?? "(single)"}" not found; variants now: ${(p.variants || []).map((x) => x.title).join(" | ")}` };
  return {
    status: "ok",
    usd: v.price / 100,
    listUsd: v.compare_at_price ? v.compare_at_price / 100 : null,
    available: Boolean(v.available),
    url: `https://${host}/products/${handle}`,
  };
}

/** Non-Shopify maker page: schema.org Offer price in the page's JSON-LD, if the maker publishes one. */
async function readPage(s) {
  const url = s.page || s.makerUrl;
  const res = await get(url);
  if (!res.body) return { status: res.blocked ? `skipped (${res.blocked})` : `not read (${res.error})` };
  const blocks = [...res.body.matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)].map((m) => m[1]);
  for (const b of blocks) {
    try {
      const flat = JSON.stringify(JSON.parse(b));
      const m = flat.match(/"price"\s*:\s*"?([\d.]+)"?[^}]*"priceCurrency"\s*:\s*"USD"|"priceCurrency"\s*:\s*"USD"[^}]*"price"\s*:\s*"?([\d.]+)"?/);
      if (m) return { status: "ok", usd: Number(m[1] || m[2]), listUsd: null, available: /InStock/.test(flat) ? true : /OutOfStock/.test(flat) ? false : null, url };
    } catch {
      /* not JSON */
    }
  }
  return { status: "no machine-readable price on the page; check by hand", url };
}

const STATION_WORDS = /power station|portable power|solar generator|expansion battery|extra battery|battery pack|home backup|whole[- ]home|\b\d{3,5}\s?wh\b/i;
const NOT_STATIONS = /bundle|\+|kit\b|panel|cable|adapter|bag|case|cover|cart|charger|mount|warranty|protection|plan\b|gift|accessor|refurb|renewed|open box|transfer switch|charging dock|charging pad|ring terminal/i;

async function newModels(host, knownHandles) {
  const found = [];
  for (let page = 1; page <= 6; page++) {
    const res = await get(`https://${host}/products.json?limit=250&page=${page}`);
    if (!res.body) {
      found.push({ handle: null, title: `could not read product list (${res.error || res.blocked})` });
      break;
    }
    let list;
    try {
      list = JSON.parse(res.body).products || [];
    } catch {
      break;
    }
    if (!list.length) break;
    for (const p of list) {
      const text = `${p.title} ${p.product_type || ""} ${(p.tags || []).join(" ")}`;
      if (!STATION_WORDS.test(text) || NOT_STATIONS.test(p.title)) continue;
      if (knownHandles.has(p.handle) || (ignore[host] || []).includes(p.handle)) continue;
      found.push({ handle: p.handle, title: p.title, published: (p.published_at || "").slice(0, 10) });
    }
  }
  return found;
}

const fmt = (n) => (n == null ? "-" : `$${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`);

async function main() {
  const brand = opt("--brand");
  const list = stations.filter((s) => !brand || s.brand === brand);
  const changes = [];
  const problems = [];
  const readings = [];
  let unchanged = 0;

  for (const s of list) {
    const r = s.shopify ? await readShopify(s) : s.page || s.makerUrl ? await readPage(s) : { status: "no source to read" };
    if (r.status !== "ok") {
      problems.push(`| ${s.id} | ${r.status} |`);
      continue;
    }
    readings.push({ id: s.id, at: today, store: "maker", usd: r.usd, listUsd: r.listUsd, available: r.available, src: r.url });
    const prev = prices[s.id]?.makerUsd;
    const moved = prev?.v == null || Math.abs(prev.v - r.usd) >= MIN_CHANGE_USD || prev.available !== r.available;
    if (moved) changes.push(`| ${s.id} | ${fmt(prev?.v)} (${prev?.at ?? "never"}) | ${fmt(r.usd)} | ${r.listUsd ? fmt(r.listUsd) : "-"} | ${r.available === null ? "?" : r.available ? "yes" : "no"} | ${r.url} |`);
    else unchanged++;
  }

  const added = [];
  if (!flag("--no-new")) {
    const hosts = [...new Set(list.filter((s) => s.shopify).map((s) => s.shopify.host))];
    for (const host of hosts) {
      const known = new Set(stations.filter((s) => s.shopify?.host === host).map((s) => s.shopify.handle));
      for (const m of await newModels(host, known)) added.push(`| ${host} | ${m.title} | ${m.handle ?? "-"} | ${m.published ?? ""} |`);
    }
  }

  const out = [
    `# Power station price check, ${today}`,
    "",
    `Read ${list.length} models; ${readings.length} prices read, ${unchanged} unchanged, ${changes.length} changed or new, ${problems.length} not read.`,
    "Nothing was edited. To accept a price, update data/station-prices/prices.json by hand (value, src, at).",
    "Amazon prices are not read by this script.",
    "",
    "## Changed prices",
    "",
    changes.length ? "| id | was | now | list (crossed out) | in stock | page |\n|---|---|---|---|---|---|\n" + changes.join("\n") : "None.",
    "",
    "## Possible new models (not in the database, not ignored)",
    "",
    added.length ? "| store | title | handle | published |\n|---|---|---|---|\n" + added.join("\n") : "None.",
    "",
    "To silence a handle that is not a station, add it under its host in data/station-prices/ignore-handles.json.",
    "",
    "## Not read",
    "",
    problems.length ? "| id | why |\n|---|---|\n" + problems.join("\n") : "None.",
    "",
  ].join("\n");

  const dir = join(ROOT, "data/station-prices/reports");
  mkdirSync(dir, { recursive: true });
  const file = join(dir, `${today}${brand ? `-${brand}` : ""}.md`);
  writeFileSync(file, out);
  if (flag("--history")) {
    appendFileSync(join(ROOT, "data/station-prices/history.jsonl"), readings.map((r) => JSON.stringify(r)).join("\n") + (readings.length ? "\n" : ""));
  }
  console.log(`${changes.length} changed, ${added.length} possible new, ${problems.length} not read. Report: ${file}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
