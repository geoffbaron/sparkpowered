import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { CORE_KEYS, SPEC_KEYS, STATIONS, runtimeStation } from "../src/data/stations";

const ids = new Set(STATIONS.map((s) => s.id));

test("station records are well formed", () => {
  assert.ok(STATIONS.length >= 150, `only ${STATIONS.length} models`);
  assert.equal(ids.size, STATIONS.length, "duplicate ids");
  for (const s of STATIONS) {
    assert.match(s.id, /^[a-z0-9-]+$/, s.id);
    assert.ok(s.id.startsWith(s.brand === "goalzero" ? "goal" : s.brand.slice(0, 4)), `${s.id} brand ${s.brand}`);
    assert.ok(["station", "expansion-battery", "home-backup"].includes(s.kind), s.id);
    assert.match(s.makerUrl, /^https:\/\//, s.id);
    for (const k of Object.keys(s.specs)) assert.ok((SPEC_KEYS as string[]).includes(k), `${s.id}: unknown field ${k}`);
  }
});

test("every spec value has a maker source and a read date", () => {
  const banned = /amazon\.|walmart\.|bestbuy\.|homedepot\.|youtube\.|reddit\.|wikipedia\./i;
  for (const s of STATIONS) {
    for (const [k, sp] of Object.entries(s.specs)) {
      assert.match(sp.src, /^https?:\/\//, `${s.id}.${k}`);
      assert.ok(!banned.test(sp.src), `${s.id}.${k} cites a non-maker source ${sp.src}`);
      assert.match(sp.at, /^\d{4}-\d{2}-\d{2}$/, `${s.id}.${k}`);
    }
  }
});

test("specs pass basic sanity checks", () => {
  for (const s of STATIONS) {
    const v = (k: keyof typeof s.specs) => s.specs[k]?.v as number | null | undefined;
    const cap = v("capacityWh");
    if (cap != null) assert.ok(cap >= 50 && cap <= 60000, `${s.id} capacity ${cap}`);
    const cont = v("acContinuousW");
    const surge = v("acSurgeW");
    if (cont != null && surge != null) assert.ok(surge >= cont, `${s.id} surge ${surge} < continuous ${cont}`);
    const max = v("maxCapacityWh");
    if (max != null && cap != null) assert.ok(max >= cap, `${s.id} max ${max} < base ${cap}`);
    const batts = s.specs.compatibleBatteries?.v ?? [];
    for (const b of batts) assert.ok(ids.has(b), `${s.id} lists unknown battery ${b}`);
  }
});

test("most stations have the numbers a runtime needs", () => {
  const units = STATIONS.filter((s) => s.kind !== "expansion-battery");
  const withCap = units.filter((s) => runtimeStation(s));
  assert.ok(withCap.length / units.length >= 0.98, `${withCap.length}/${units.length} have capacity`);
  // DC-only units (no inverter) have no AC rating to find.
  const ac = units.filter((s) => !/\bDC\b|\b\d+D\b/.test(s.model));
  const withAc = ac.filter((s) => s.specs.acContinuousW?.v != null);
  assert.ok(withAc.length / ac.length >= 0.9, `${withAc.length}/${ac.length} AC units have continuous output`);
  assert.ok(CORE_KEYS.every((k) => SPEC_KEYS.includes(k)));
});

test("nothing in src reads the price files (the site lists no prices)", () => {
  const walk = (d: string): string[] =>
    readdirSync(d).flatMap((f) => {
      const p = join(d, f);
      return statSync(p).isDirectory() ? walk(p) : /\.(tsx?|mjs|json)$/.test(p) ? [p] : [];
    });
  for (const f of walk("src")) assert.ok(!/["'`][^"'`\n]*station-prices/.test(readFileSync(f, "utf8")), f);
  const raw = readFileSync("src/data/stations/stations.json", "utf8");
  assert.ok(!/"price"|Usd"/.test(raw), "price fields belong in data/station-prices, not stations.json");
});
