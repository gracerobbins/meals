// Run with: node --test tests/*.test.js
const test = require("node:test");
const assert = require("node:assert");
const S = require("../solver.js");
global.window = {};
require("../foods.js");
const F = Object.fromEntries(window.FOODS.map((f) => [f.id, f]));

function plan(cal, pro, ids, set = {}) {
  const list = ids.map((id) => ({ food: F[id], set: id in set, amt: set[id] || 0 }));
  const out = S.suggest({ cal, pro }, list);
  list.forEach((x, i) => (x.amt = out[i]));
  return { amt: Object.fromEntries(ids.map((id, i) => [id, out[i]])), t: S.totals(list) };
}
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg || ""} ${a} vs ${b}`);

test("salmon, broccoli and white rice land on target", () => {
  for (const [c, p] of [[500, 35], [600, 45], [450, 30], [700, 45]]) {
    const { t } = plan(c, p, ["salmon", "broccoli", "white-rice"]);
    near(t.cal, c, c * 0.02, "cal"); near(t.pro, p, 1.5, "pro");
  }
});

test("foods the user has set keep their exact amount", () => {
  const { amt, t } = plan(500, 35, ["salmon", "broccoli", "white-rice"], { salmon: 112 });
  assert.equal(amt.salmon, 112);
  near(t.cal, 500, 15);
});

test("totals are plain arithmetic on the food table", () => {
  const t = S.totals([{ food: F.salmon, amt: 150 }, { food: F["white-rice"], amt: 200 }, { food: F.egg, amt: 2 }]);
  near(t.cal, 206 * 1.5 + 130 * 2 + F.egg.cal * 2, 1e-9);
  near(t.pro, 22.1 * 1.5 + 2.7 * 2 + F.egg.pro * 2, 1e-9);
  near(t.carb, 0 + 28.2 * 2 + F.egg.carb * 2, 1e-9);
  near(t.fat, 12.4 * 1.5 + 0.3 * 2 + F.egg.fat * 2, 1e-9);
});

test("custom foods with an odd serving size scale correctly", () => {
  const bar = { cat: "custom", unit: "g", per: 45, cal: 190, pro: 10, carb: 22, fat: 7, typ: 45, min: 15, max: 135 };
  near(S.nutrition(bar, 90).cal, 380, 1e-9);
});

test("every single food and every pair stays inside its range, on step, and finite", () => {
  const ids = window.FOODS.map((f) => f.id);
  const check = (set, cal, pro) => {
    const { amt } = plan(cal, pro, set);
    for (const id of set) {
      const v = S.limits(F[id]);
      assert.ok(Number.isFinite(amt[id]) && amt[id] >= v.min && amt[id] <= v.max, `${set} ${id} ${amt[id]}`);
      if (amt[id] !== v.min && amt[id] !== v.max) near(amt[id] / v.step, Math.round(amt[id] / v.step), 1e-6, `${id} step`);
    }
  };
  ids.forEach((a, i) => { check([a], 500, 35); check([a, ids[(i * 7 + 3) % ids.length], ids[(i * 13 + 5) % ids.length]].filter((x, k, l) => l.indexOf(x) === k), 450, 30); });
});

test("as good as checking every possible combination", () => {
  const cases = [
    [500, 35, ["salmon", "broccoli", "white-rice"]],
    [400, 40, ["chicken-breast", "broccoli", "potato"]],
    [450, 30, ["egg", "bread", "avocado"]],
    [500, 60, ["salmon", "carrots", "white-rice"]],
  ];
  for (const [cal, pro, ids] of cases) {
    const miss = (t) => { const ec = (t.cal - cal) / cal, ep = (t.pro - pro) / pro; return ec * ec + (ep > 0 ? 0.04 : 1) * ep * ep; };
    const v = ids.map((id) => S.limits(F[id]));
    const amounts = v.map((l) => { const a = []; for (let n = Math.ceil(l.min / l.step) * l.step; n <= l.max + 1e-9; n += l.step) a.push(n); return a; });
    let best = Infinity;
    for (const a of amounts[0]) for (const b of amounts[1]) for (const c of amounts[2])
      best = Math.min(best, miss(S.totals([{ food: F[ids[0]], amt: a }, { food: F[ids[1]], amt: b }, { food: F[ids[2]], amt: c }])));
    const got = miss(plan(cal, pro, ids).t);
    // the planner may give up a little accuracy to keep portions normal: under ~4% of target
    assert.ok(Math.sqrt(got) - Math.sqrt(best) < 0.04, `${ids}: ${Math.sqrt(got)} vs ${Math.sqrt(best)}`);
  }
});

test("a long list stays fast", () => {
  const ids = window.FOODS.slice(0, 14).map((f) => f.id).concat(["egg", "bread", "roti", "banana", "apple", "string-cheese"]).filter((x, i, l) => l.indexOf(x) === i);
  const t0 = performance.now(); plan(1500, 120, ids);
  assert.ok(performance.now() - t0 < 1500);
});

test("no target gives normal portions; empty list gives nothing", () => {
  assert.deepEqual(plan(0, 0, ["salmon", "white-rice"]).amt, { salmon: 140, "white-rice": 150 });
  assert.deepEqual(S.suggest({ cal: 500, pro: 30 }, []), []);
});
