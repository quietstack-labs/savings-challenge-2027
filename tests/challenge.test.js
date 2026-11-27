const test = require("node:test");
const assert = require("node:assert");
const C = require("../site/challenge.js");

const sum = (a) => Math.round(a.reduce((s, x) => s + x, 0) * 100) / 100;

test("classic $1 totals 1378", () => {
  const a = C.buildAmounts({ mode: "classic", base: 1, periods: 52 });
  assert.equal(a[0], 1); assert.equal(a[51], 52); assert.equal(sum(a), 1378);
});
test("reverse starts high", () => {
  const a = C.buildAmounts({ mode: "reverse", base: 5, periods: 52 });
  assert.equal(a[0], 260); assert.equal(sum(a), 6890);
});
test("goal-even hits goal exactly", () => {
  const a = C.buildAmounts({ mode: "goal-even", goal: 5000, periods: 52 });
  assert.equal(sum(a), 5000); assert.equal(a[0], 96.15); assert.equal(a[51], 96.35);
});
test("goal-ramp hits goal exactly and increases", () => {
  const a = C.buildAmounts({ mode: "goal-ramp", goal: 10000, periods: 26 });
  assert.equal(sum(a), 10000); assert.ok(a[25] > a[0]);
});
test("schedule dates weekly and biweekly", () => {
  const w = C.schedule({ mode: "classic", base: 1, periods: 52, start: "2027-01-04" });
  assert.equal(w[1].date, "2027-01-11"); assert.equal(w[51].date, "2027-12-27"); assert.equal(w[51].total, 1378);
  const b = C.schedule({ mode: "goal-even", goal: 10000, periods: "26", frequency: "biweekly", start: "2027-01-08" });
  assert.equal(b[1].date, "2027-01-22"); assert.equal(b[25].total, 10000);
});
test("state round trip and csv", () => {
  const s = { mode: "fixed", base: "20", periods: "3", done: [true, false, true] };
  const d = C.decodeState(C.encodeState(s));
  assert.equal(d.mode, "fixed"); assert.deepEqual(d.done, [true, false, true]);
  const csv = C.toCSV(C.schedule(d), d.done);
  assert.match(csv, /^Period,Date/); assert.match(csv, /3,2027-01-18,20.00,60.00,yes/);
});
test("bad input throws", () => {
  assert.throws(() => C.buildAmounts({ mode: "nope" }));
  assert.throws(() => C.schedule({ mode: "classic", base: 1, start: "xx" }));
});
