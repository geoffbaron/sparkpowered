import { test } from "node:test";
import assert from "node:assert/strict";
import { runtime, runtimeFor, fitFor, USABLE_FRACTION, deviceLoad } from "../src/lib/station-runtime";
import { DEVICES, device } from "../src/data/stations/devices";

const st = { capacityWh: 1024, acContinuousW: 1800, acSurgeW: 2700 };

test("hours = capacity x 0.85 / watts", () => {
  assert.equal(USABLE_FRACTION, 0.85);
  const r = runtimeFor(st, { avgW: 100, runW: 100, startW: 0 });
  assert.equal(r.usableWh, 1024 * 0.85);
  assert.ok(Math.abs(r.hours - 8.704) < 1e-9);
  assert.equal(r.efficiency, 0.85);
  assert.equal(r.fit, "runs");
});

test("a stated maker efficiency can replace the default", () => {
  const r = runtimeFor(st, { avgW: 100, runW: 100, startW: 0 }, 0.95 * 0.9);
  assert.ok(Math.abs(r.hours - (1024 * 0.855) / 100) < 1e-9);
  assert.throws(() => runtimeFor(st, { avgW: 1, runW: 1, startW: 0 }, 1.2));
  assert.throws(() => runtimeFor({ ...st, capacityWh: 0 }, { avgW: 1, runW: 1, startW: 0 }));
});

test("cycling loads use the all-day average for hours, running watts for the check", () => {
  const fridge = device("fridge");
  assert.ok(fridge.avgW > 80 && fridge.avgW < 110, String(fridge.avgW));
  const r = runtimeFor(st, deviceLoad(fridge));
  assert.ok(Math.abs(r.hours - (1024 * 0.85) / fridge.avgW) < 1e-9);
  // 700 running + 2,200 starting = 2,900 > 2,700 surge
  assert.equal(r.fit, "start-unconfirmed");
  assert.equal(runtimeFor({ ...st, acSurgeW: 3000 }, deviceLoad(fridge)).fit, "runs");
});

test("surge check: EWEB rule, biggest single start on top of all running watts", () => {
  const r = runtime({ capacityWh: 2048, acContinuousW: 2400, acSurgeW: 4800 }, [
    { ...deviceLoad(device("well-pump")) },
    { ...deviceLoad(device("fridge")) },
    { ...deviceLoad(device("led")), count: 4 },
  ]);
  assert.equal(r.runningW, 1000 + 700 + 36);
  assert.equal(r.peakW, 1736 + 2200);
  assert.equal(r.fit, "runs");
});

test("too big, unknown and missing surge", () => {
  assert.equal(runtimeFor(st, deviceLoad(device("window-ac"))).fit, "too-big");
  assert.equal(fitFor({ acContinuousW: null, acSurgeW: null }, 100, 0), "unknown");
  // no surge figure published: a motor start is not confirmed against continuous alone
  assert.equal(fitFor({ acContinuousW: 1800, acSurgeW: null }, 800, 1300), "start-unconfirmed");
  assert.equal(fitFor({ acContinuousW: 1800, acSurgeW: null }, 1500, 0), "runs");
});

test("zero load runs forever, zero-count lines are ignored", () => {
  assert.equal(runtime(st, []).hours, Infinity);
  assert.equal(runtime(st, [{ avgW: 50, runW: 50, startW: 0, count: 0 }]).avgW, 0);
});

test("every device is sourced and sane", () => {
  assert.ok(DEVICES.length >= 20, `only ${DEVICES.length} devices`);
  const ids = new Set<string>();
  for (const d of DEVICES) {
    assert.ok(!ids.has(d.id), `duplicate ${d.id}`);
    ids.add(d.id);
    assert.ok(d.avgW > 0, d.id);
    assert.ok(d.runW >= 0 && d.startW >= 0, d.id);
    assert.match(d.source.url, /^https?:\/\//, d.id);
    assert.ok(d.source.name && d.source.quote, d.id);
    assert.match(d.source.at, /^\d{4}-\d{2}-\d{2}$/, d.id);
  }
});
