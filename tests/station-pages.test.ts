import { readFileSync } from "node:fs";
import { test } from "node:test";
import assert from "node:assert/strict";
import { REMOVED } from "../src/lib/removed";
import { ROUTES } from "../src/lib/seo";
import { STATION_ROUTES } from "../src/lib/station-routes";
import { BEST_LISTS, rankBest } from "../src/lib/station-best";
import { ALT_PAGES, RUN_PAGES } from "../src/lib/station-pages";
import { PAGE_STATIONS, PAIRS, RIVALS, differences, device, pageStation, runRow, specNum, stationName } from "../src/lib/stations";

test("station routes are unique and don't collide with redirects or hand-built pages", () => {
  const routes = STATION_ROUTES();
  assert.equal(new Set(routes).size, routes.length);
  const redirected = new Set(REMOVED.map((r) => r.source));
  const built = new Set(ROUTES.map((r) => r.path));
  for (const r of routes) {
    assert.ok(!redirected.has(r), `${r} is a redirect source`);
    assert.ok(!built.has(r) || r === "/compare", `${r} already in ROUTES`);
  }
  assert.ok(routes.length > 200, `only ${routes.length} routes`);
});

test("every model page has capacity and continuous output", () => {
  assert.ok(PAGE_STATIONS.length >= 100);
  for (const s of PAGE_STATIONS) {
    assert.ok(specNum(s, "capacityWh")! > 0, s.id);
    assert.ok(specNum(s, "acContinuousW")! > 0, s.id);
    assert.notEqual(s.kind, "expansion-battery");
  }
});

test("pairs are same size and differ on at least three specs", () => {
  for (const p of PAIRS) {
    const a = pageStation(p.a)!, b = pageStation(p.b)!;
    const ca = specNum(a, "capacityWh")!, cb = specNum(b, "capacityWh")!;
    assert.ok(Math.max(ca, cb) / Math.min(ca, cb) <= 1.25, p.slug);
    assert.ok(differences(a, b).length >= 3, `${p.slug} differs on ${differences(a, b).length}`);
    assert.ok(p.a < p.b, p.slug);
  }
});

test("every head-to-head page is a searched pair, and a rival", () => {
  const ev = JSON.parse(readFileSync(new URL("../data/station-pair-searches.json", import.meta.url), "utf8"));
  const rivals = new Set(RIVALS.map((p) => p.slug));
  for (const p of PAIRS) {
    assert.ok((ev[`${p.a} vs ${p.b}`] ?? []).length > 0, `${p.slug} has no search`);
    assert.ok(rivals.has(p.slug), `${p.slug} is not a rival`);
  }
});

test("run and alternatives pages are backed by searches", () => {
  for (const p of RUN_PAGES) assert.ok(p.queries.length > 0, p.id);
  for (const p of ALT_PAGES) assert.ok(p.queries.length > 0, p.id);
});

test("run times are finite and the working matches the formula", () => {
  for (const s of PAGE_STATIONS) {
    const r = runRow(s, device("fridge"))!;
    assert.ok(Number.isFinite(r.hours) && r.hours > 0, s.id);
    const usable = Math.round(specNum(s, "capacityWh")! * 0.85).toLocaleString("en-US");
    assert.ok(r.working.includes(`= ${usable} Wh usable`), `${s.id}: ${r.working}`);
    assert.doesNotMatch(stationName(s), /undefined|null/);
  }
});

test("best lists rank by their own score, in order", () => {
  for (const b of BEST_LISTS) {
    const { ranked } = rankBest(b);
    const scores = ranked.map((s) => b.score(s)!);
    for (let i = 1; i < scores.length; i++) {
      assert.ok(b.order === "low" ? scores[i] >= scores[i - 1] : scores[i] <= scores[i - 1], `${b.slug} out of order at ${i}`);
    }
    for (const s of ranked) assert.ok(b.eligible(s), `${b.slug}: ${s.id} not eligible`);
  }
});
