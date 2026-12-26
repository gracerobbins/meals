/* Portion math. No AI and no network: it finds the amounts that land closest to a calorie and
   protein target while keeping every food near a normal serving. */
(function (root) {
  "use strict";

  /* typ = normal portion, min/max = range the planner may suggest, hold = how strongly to stay near typ,
     grow = how much the portion grows with a bigger meal (1 if not given) */
  var CATS = {
    protein: { typ: 140, min: 50, max: 300, hold: 1 },
    beans:   { typ: 130, min: 40, max: 300, hold: 1 },
    starch:  { typ: 150, min: 40, max: 350, hold: 1 },
    veg:     { typ: 110, min: 40, max: 220, hold: 12, grow: 0.5 },
    fruit:   { typ: 100, min: 40, max: 250, hold: 1.5 },
    dairy:   { typ: 100, min: 30, max: 350, hold: 1 },
    extra:   { typ: 10,  min: 3,  max: 40,  hold: 12, grow: 0 },
    custom:  { typ: 100, min: 30, max: 300, hold: 1 }
  };
  var NUDGE = 5e-4;       // weight of "stay near a normal portion" against hitting the target
  var OVER_PROTEIN = 0.04; // going over on protein matters much less than falling short

  function limits(f) {
    var c = CATS[f.cat] || CATS.custom;
    var typ = f.typ || c.typ;
    return {
      typ: typ,
      min: f.min != null ? f.min : c.min,
      max: f.max || c.max,
      step: f.step || (typ <= 20 ? 1 : 5),
      hold: c.hold,
      grow: c.grow
    };
  }

  function nutrition(f, amt) {
    var k = (amt || 0) / f.per;
    return { cal: f.cal * k, pro: f.pro * k, carb: f.carb * k, fat: f.fat * k };
  }

  /* list: [{ food, amt }] */
  function totals(list) {
    return list.reduce(function (t, x) {
      var n = nutrition(x.food, x.amt);
      t.cal += n.cal; t.pro += n.pro; t.carb += n.carb; t.fat += n.fat;
      return t;
    }, { cal: 0, pro: 0, carb: 0, fat: 0 });
  }

  /* target: { cal, pro } (0 = no target). list: [{ food, amt, set }].
     Foods with set = true keep their amount. Returns one amount per food. */
  function suggest(target, list) {
    var Tc = target.cal > 0 ? target.cal : 0, Tp = target.pro > 0 ? target.pro : 0;
    var x = list.map(function (it) { return it.set ? it.amt : 0; });
    var free = [];
    var baseCal = 0, basePro = 0;
    list.forEach(function (it, i) {
      if (it.set) {
        var n = nutrition(it.food, it.amt);
        baseCal += n.cal; basePro += n.pro;
      } else {
        var v = limits(it.food);
        v.i = i;
        v.c = it.food.cal / it.food.per;
        v.p = it.food.pro / it.food.per;
        v.coarse = it.food.unit !== "g";
        free.push(v);
      }
    });
    if (!free.length) return x;
    if (!Tc && !Tp) {
      free.forEach(function (v) { x[v.i] = v.typ; });
      return x;
    }

    /* start from normal portions, scaled up or down to suit a bigger or smaller meal */
    var size = 1;
    if (Tc) {
      var normal = free.reduce(function (s, v) { return s + v.c * v.typ; }, 0);
      size = normal > 0 ? Math.min(1.8, Math.max(0.5, (Tc - baseCal) / normal)) : 1;
    }
    free.forEach(function (v) {
      var s = v.grow === 0 ? 1 : v.grow === 0.5 ? Math.sqrt(size) : size;
      v.base = Math.min(v.max, Math.max(v.min, v.typ * s));
      v.w = NUDGE * v.hold / (v.typ * v.typ);
      v.gc = Tc ? v.c / Tc : 0;
      v.gp = Tp ? v.p / Tp : 0;
    });

    function score(a) {
      var cal = baseCal, pro = basePro, reg = 0;
      free.forEach(function (v, k) {
        cal += v.c * a[k]; pro += v.p * a[k];
        reg += v.w * (a[k] - v.base) * (a[k] - v.base);
      });
      var ec = Tc ? (cal - Tc) / Tc : 0, ep = Tp ? (pro - Tp) / Tp : 0;
      return ec * ec + (ep > 0 ? OVER_PROTEIN : 1) * ep * ep + reg;
    }

    /* exact minimum by coordinate descent; the problem is convex, so this settles on the best answer */
    function solve(pinned) {
      var a = free.map(function (v, k) { return pinned[k] != null ? pinned[k] : v.base; });
      var ec = Tc ? (baseCal - Tc) / Tc : 0, ep = Tp ? (basePro - Tp) / Tp : 0;
      free.forEach(function (v, k) { ec += v.gc * a[k]; ep += v.gp * a[k]; });
      for (var pass = 0; pass < 4000; pass++) {
        var moved = 0;
        for (var k = 0; k < free.length; k++) {
          if (pinned[k] != null) continue;
          var v = free[k];
          var wp = ep > 0 ? OVER_PROTEIN : 1;
          var grad = ec * v.gc + wp * ep * v.gp + v.w * (a[k] - v.base);
          var curve = v.gc * v.gc + v.gp * v.gp + v.w;
          var next = Math.min(v.max, Math.max(v.min, a[k] - grad / curve));
          var d = next - a[k];
          if (!d) continue;
          a[k] = next; ec += v.gc * d; ep += v.gp * d;
          moved = Math.max(moved, Math.abs(d) / v.typ);
        }
        if (moved < 1e-6) break;
      }
      return a;
    }
    function snap(v, n) {
      var r = Math.round(n / v.step) * v.step;
      return Math.min(v.max, Math.max(v.min, r));
    }
    /* after rounding to weighable amounts, trade single steps between foods until nothing improves */
    function polish(a, pinned) {
      var best = score(a);
      for (var round = 0; round < 200; round++) {
        var move = null;
        for (var i = 0; i < free.length; i++) {
          if (pinned[i] != null) continue;
          for (var m = -3; m <= 3; m++) {
            if (!m) continue;
            var ai = a[i] + m * free[i].step;
            if (ai < free[i].min || ai > free[i].max) continue;
            for (var j = i; j < free.length; j++) {
              if (j > i && pinned[j] != null) continue;
              for (var n = j === i ? 0 : -3; n <= (j === i ? 0 : 3); n++) {
                var b = a.slice(); b[i] = ai;
                if (j !== i) {
                  b[j] = a[j] + n * free[j].step;
                  if (b[j] < free[j].min || b[j] > free[j].max) continue;
                }
                var s = score(b);
                if (s < best - 1e-12) { best = s; move = b; }
              }
            }
          }
        }
        if (!move) break;
        a = move;
      }
      return { a: a, score: best };
    }

    /* whole items (eggs, slices) can't be shaved to fit, so try rounding each one up and down */
    var ideal = solve([]);
    var coarse = [];
    free.forEach(function (v, k) { if (v.coarse) coarse.push(k); });
    var tryBoth = coarse.slice(0, 5);
    var winner = null;
    for (var mask = 0; mask < (1 << tryBoth.length); mask++) {
      var pinned = [];
      coarse.forEach(function (k, n) {
        var v = free[k];
        var lo = Math.floor(ideal[k] / v.step + 1e-9) * v.step;
        pinned[k] = n < 5
          ? Math.min(v.max, Math.max(v.min, (mask >> n) & 1 ? lo + v.step : lo))
          : snap(v, ideal[k]);
      });
      var a = solve(pinned).map(function (n, k) { return pinned[k] != null ? pinned[k] : snap(free[k], n); });
      var r = polish(a, pinned);
      if (!winner || r.score < winner.score - 1e-12) winner = r;
    }
    free.forEach(function (v, k) { x[v.i] = Math.round(winner.a[k] * 100) / 100; });
    return x;
  }

  /* how the plate compares with the target: "ok", or what is off */
  function compare(target, t) {
    var dc = target.cal > 0 ? t.cal - target.cal : 0;
    var dp = target.pro > 0 ? t.pro - target.pro : 0;
    var okC = Math.abs(dc) <= Math.max(10, target.cal * 0.03);
    var slackP = Math.max(1, target.pro * 0.04);
    return { cal: okC ? 0 : dc, pro: target.pro > 0 && dp < -slackP ? dp : dp > Math.max(5, target.pro * 0.15) ? dp : 0, dc: dc, dp: dp };
  }

  var api = { suggest: suggest, totals: totals, nutrition: nutrition, limits: limits, compare: compare };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.Solver = api;
})(typeof window !== "undefined" ? window : globalThis);
