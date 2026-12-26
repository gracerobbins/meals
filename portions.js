/* Portions tab: list what you have, get an amount for each food, then change any amount to what
   you actually plated and watch the totals follow. The math is in solver.js. */
(function () {
  "use strict";
  var $ = App.$, num = App.num, trim1 = App.trim1;
  var STARTERS = ["salmon", "white-rice", "broccoli", "chicken-breast", "carrots", "brussels", "egg", "avocado"];
  var IDEAS = "chicken breast, shrimp or egg whites";

  /* ---------- foods ---------- */
  var byId = {};
  function index() {
    byId = {};
    FOODS.concat(App.foods()).forEach(function (f) { byId[f.id] = f; });
  }
  var words = function (s) { return String(s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9%]+/g, " ").trim().split(" ").filter(Boolean); };
  var stem = function (w) { return w.length > 3 ? w.replace(/(oes|es|s)$/, function (m) { return m === "oes" ? "o" : m === "es" ? "e" : ""; }).replace(/e$/, "") : w; };
  var SKIP = { and: 1, with: 1, the: 1, a: 1, of: 1, some: 1, my: 1, g: 1 };

  function search(text) {
    var q = words(text).filter(function (w) { return !SKIP[w]; }).map(stem);
    if (!q.length) return [];
    return App.foods().concat(FOODS).map(function (f, order) {
      var head = words(f.name.split(",")[0]).map(stem), all = words(f.name).map(stem), alt = words(f.alt || "").map(stem);
      var score = 0, inHead = 0;
      for (var i = 0; i < q.length; i++) {
        var starts = function (w) { return w.indexOf(q[i]) === 0; };
        if (head.some(starts)) { score += 3; inHead++; }
        else if (all.some(starts)) score += 2;
        else if (alt.some(starts)) score += 1;
        else return null;
      }
      return { f: f, score: score + inHead / head.length, order: order };
    }).filter(Boolean).sort(function (a, b) { return b.score - a.score || a.order - b.order; }).map(function (x) { return x.f; });
  }

  /* ---------- state ---------- */
  var plate, recent;
  function load() {
    index();
    var p = App.read(App.KEYS.plate, null) || {};
    plate = {
      cal: p.cal != null ? num(p.cal) : 500,
      pro: p.pro != null ? num(p.pro) : 35,
      items: (Array.isArray(p.items) ? p.items : []).filter(function (x) { return x && byId[x.id]; })
        .map(function (x) { return { id: x.id, amt: num(x.amt), sug: num(x.sug), set: !!x.set, color: x.color }; })
    };
    plate.items.forEach(giveColor);
    recent = (Array.isArray(p.recent) ? p.recent : []).filter(function (id) { return byId[id]; });
  }
  /* a food keeps its colour while it's on the plate; the sixth and later share a neutral one */
  var COLORS = 5;
  function giveColor(x) {
    var free = function (c) { return !plate.items.some(function (y) { return y !== x && y.color === c; }); };
    if (Number.isInteger(x.color) && x.color >= 0 && x.color < COLORS && free(x.color)) return;
    x.color = 0;
    while (x.color < COLORS && !free(x.color)) x.color++;
  }
  function save() { App.write(App.KEYS.plate, { cal: plate.cal, pro: plate.pro, items: plate.items, recent: recent }); }
  var target = function () { return { cal: plate.cal, pro: plate.pro }; };
  var full = function (items) { return items.map(function (x) { return { food: byId[x.id], amt: x.amt, set: x.set }; }); };

  /* new suggestions for every food the user hasn't set */
  function resuggest() {
    var out = Solver.suggest(target(), full(plate.items));
    plate.items.forEach(function (x, i) { if (!x.set) x.amt = x.sug = out[i]; });
    hideDone(); save(); renderList(); renderChips();
  }

  /* ---------- words ---------- */
  function unitName(f, n) { return f.unit === "g" ? "g" : f.unit + (n === 1 ? "" : "s"); }
  function frac(n) {   // n is a multiple of 1/4
    var whole = Math.floor(n + 1e-9), rest = Math.round((n - whole) * 4);
    return (whole || !rest ? String(whole) : "") + ["", "¼", "½", "¾"][rest];
  }
  function household(f, amt) {
    if (f.unit !== "g" || !amt) return "";
    if (f.tbsp) {
      var tb = amt / f.tbsp;
      if (tb < 0.9) { var ts = Math.round(tb * 3 * 2) / 2; return ts ? "about " + frac(ts) + " tsp" : ""; }
      return "about " + frac(Math.round(tb * 2) / 2) + " tbsp";
    }
    if (f.cup) {
      var c = Math.round(amt / f.cup * 4) / 4;
      if (c) return "about " + frac(c) + (c > 1 ? " cups" : " cup");
    }
    return "about " + trim1(amt / 28.35) + " oz";
  }
  function shortName(f) { return f.name.split(",")[0].replace(/\s*\(.*\)/, ""); }
  function plateName() {
    var names = plate.items.filter(function (x) { return x.amt > 0; }).map(function (x, i) {
      var f = byId[x.id], n = shortName(f);
      return i && f.cat !== "custom" && !/^(Greek|Brussels|Rx|Caesar)\b/.test(n) ? n.charAt(0).toLowerCase() + n.slice(1) : n;
    });
    var out = names.length > 1 ? names.slice(0, -1).join(", ") + " and " + names[names.length - 1] : names[0] || "";
    return out.length <= 80 ? out : names.slice(0, 2).join(", ").slice(0, 60) + " + " + (names.length - 2) + " more";
  }

  function message(t) {
    var g = target();
    if (!g.cal && !g.pro) return "These are normal portions. Set a target above to get amounts that fit it.";
    var c = Solver.compare(g, t), cal = Math.round(t.cal), pro = Math.round(t.pro);
    if (plate.items.some(function (x) { return x.set; })) {
      var off = [];
      if (c.cal) off.push(Math.abs(Math.round(c.dc)) + " cal " + (c.cal > 0 ? "over" : "under"));
      if (c.pro) off.push(Math.abs(Math.round(c.dp)) + " g protein " + (c.pro > 0 ? "over" : "short"));
      return off.length ? "With your amounts, this meal is " + off.join(" and ") + "." : "With your amounts, this meal is still on target.";
    }
    if (c.pro < 0) {
      return c.cal > 0
        ? "These foods can’t reach " + trim1(g.pro) + " g of protein within " + Math.round(g.cal) + " cal. The closest fit is " + pro + " g at " + cal + " cal. A leaner protein would help, like " + IDEAS + "."
        : "At sensible portions these foods reach " + pro + " g of protein. To get to " + trim1(g.pro) + " g, add a protein like " + IDEAS + ".";
    }
    if (c.cal > 0) return "Even small portions of all these foods come to " + cal + " cal. Remove one or two to get closer to " + Math.round(g.cal) + ".";
    if (c.cal < 0) return "At sensible portions these foods come to " + cal + " cal. Add another food, like rice or avocado, to get closer to " + Math.round(g.cal) + ".";
    if (c.pro > 0) return "Calories are on target. Protein comes out higher than you asked for, at " + pro + " g.";
    return "These amounts hit your target. Change any of them to what you actually have, and the totals will follow.";
  }

  /* ---------- drawing ---------- */
  function renderTotals() {
    var t = Solver.totals(full(plate.items)), g = target(), c = Solver.compare(g, t);
    $("pvCal").textContent = Math.round(t.cal).toLocaleString();
    $("pvPro").textContent = trim1(t.pro);
    $("pvCarb").textContent = trim1(t.carb);
    $("pvFat").textContent = trim1(t.fat);
    var diff = function (el, has, off, d, unit, low) {
      el.textContent = !has ? "" : !off ? "on target" : Math.abs(Math.round(d)) + unit + (d > 0 ? " over" : " " + low);
    };
    diff($("pdCal"), g.cal, c.cal, c.dc, "", "under");
    diff($("pdPro"), g.pro, c.pro, c.dp, " g", "short");
    $("pdCal").classList.toggle("off", !!c.cal);
    $("pdPro").classList.toggle("off", c.pro < 0);
    var share = function (kcal) { return t.cal ? Math.round(kcal / t.cal * 100) + "% cal" : ""; };
    $("pdCarb").textContent = share(t.carb * 4);
    $("pdFat").textContent = share(t.fat * 9);
    $("ptMsg").textContent = message(t);
    drawBar($("pbCal"), t.cal, g.cal);
    drawBar($("pbPro"), t.pro, g.pro);
    drawPlate(t.cal);
    $("ptLog").disabled = !(t.cal > 0 || t.pro > 0);

    var anySet = plate.items.some(function (x) { return x.set; });
    var canFix = false;
    if (anySet) {
      var next = Solver.suggest(g, full(plate.items));
      canFix = plate.items.some(function (x, i) { return !x.set && Math.abs(next[i] - x.amt) > 1e-9; });
    }
    $("ptAdjust").hidden = !anySet;
    $("ptRebalance").hidden = !canFix;
  }

  function drawBar(el, value, goal) {
    el.classList.toggle("none", !goal);
    el.firstChild.style.width = goal ? Math.min(value / goal, 1) * 100 + "%" : 0;
  }

  /* slices run clockwise from the top, in the same order as the rows below */
  function drawPlate(cal) {
    var from = 0, said = [], rows = $("ptList").children;
    var at = function (p) { var a = p * 2 * Math.PI; return (60 + 44 * Math.sin(a)).toFixed(2) + " " + (60 - 44 * Math.cos(a)).toFixed(2); };
    var slices = plate.items.map(function (x, i) {
      var part = cal ? Solver.nutrition(byId[x.id], x.amt).cal / cal : 0, to = from + part;
      var pct = part > 0 && part < 0.005 ? "<1%" : Math.round(part * 100) + "%";
      var cls = 'class="slice f' + x.color + '"';
      var svg = part > 0.999 ? "<circle " + cls + ' cx="60" cy="60" r="44"/>'
        : part > 0.001 ? "<path " + cls + ' d="M60 60L' + at(from) + "A44 44 0 " + (part > 0.5 ? 1 : 0) + " 1 " + at(to) + 'Z"/>' : "";
      rows[i].querySelector(".pct").textContent = pct;
      said.push(shortName(byId[x.id]) + " " + pct);
      from = to;
      return svg;
    });
    $("ptPlate").innerHTML = '<circle class="rim" cx="60" cy="60" r="60"/><circle class="well" cx="60" cy="60" r="50"/>' + slices.join("");
    $("ptPlate").setAttribute("aria-label", "Share of calories: " + said.join(", "));
  }

  function renderList() {
    var ul = $("ptList");
    ul.textContent = "";
    $("plate").hidden = !plate.items.length;
    plate.items.forEach(function (x) { ul.appendChild(foodRow(x)); });
    renderTotals();
  }

  function foodRow(x) {
    var f = byId[x.id];
    var step = Solver.limits(f).step;
    var li = document.createElement("li");
    li.className = "food f" + x.color;
    li.innerHTML =
      '<div class="top"><div class="text"><div class="nm"></div><div class="meta"></div></div><span class="pct"></span>' +
      '<button class="icon-btn" type="button" data-a="remove">×</button></div>' +
      '<div class="ctl"><div class="stepper"><button type="button" data-a="less">−</button>' +
      '<label><input class="num" type="text" inputmode="decimal" enterkeyhint="done"><span></span></label>' +
      '<button type="button" data-a="more">+</button></div><div class="about"><b></b><span></span></div></div>';
    var q = function (s) { return li.querySelector(s); };
    var input = q("input");
    q(".nm").textContent = f.name;
    input.id = "amt-" + x.id;
    input.setAttribute("aria-label", "Amount of " + f.name + (f.unit === "g" ? " in grams" : ""));
    q('[data-a="remove"]').setAttribute("aria-label", "Remove " + f.name);
    q('[data-a="less"]').setAttribute("aria-label", "Less " + f.name);
    q('[data-a="more"]').setAttribute("aria-label", "More " + f.name);

    function draw() {
      var n = Solver.nutrition(f, x.amt);
      q(".meta").textContent = App.keep([Math.round(n.cal) + " cal", trim1(n.pro) + " g protein", trim1(n.carb) + " g carbs", trim1(n.fat) + " g fat"]);
      q("label span").textContent = unitName(f, x.amt);
      q(".about b").textContent = "Suggested " + show(x.sug) + " " + unitName(f, x.sug);
      var h = household(f, x.amt);
      q(".about span").textContent = x.set && h ? "Yours is " + h : h;
      li.classList.toggle("set", x.set);
    }
    function change(amt) { x.amt = amt; x.set = true; hideDone(); draw(); renderTotals(); save(); }
    function show(n) { return String(Math.round(n * 100) / 100); }

    input.value = show(x.amt);
    draw();
    input.addEventListener("focus", function () { setTimeout(function () { try { input.setSelectionRange(0, 99); } catch (e) {} }, 0); });
    input.addEventListener("input", function () { change(Math.min(num(input.value), 5000)); });
    input.addEventListener("blur", function () {
      if (input.value.trim() === "") { x.amt = x.sug; x.set = false; draw(); renderTotals(); save(); }
      input.value = show(x.amt);
    });
    input.addEventListener("keydown", function (e) { if (e.key === "Enter") input.blur(); });
    li.addEventListener("click", function (e) {
      var b = e.target.closest("[data-a]");
      if (!b) return;
      var a = b.getAttribute("data-a");
      if (a === "remove") {
        plate.items = plate.items.filter(function (y) { return y !== x; });
        resuggest();
        return;
      }
      /* step to the next tidy amount: 112 g goes to 115, then 120 */
      var up = a === "more", k = x.amt / step;
      var next = up ? Math.floor(k + 1e-6) + 1 : Math.ceil(k - 1e-6) - 1;
      change(Math.max(0, Math.round(next * step * 100) / 100));
      input.value = show(x.amt);
    });
    return li;
  }

  /* ---------- adding foods ---------- */
  function onPlate(id) { return plate.items.some(function (x) { return x.id === id; }); }
  function add(list) {
    list.forEach(function (f) {
      if (!onPlate(f.id)) { plate.items.push({ id: f.id, amt: 0, sug: 0, set: false }); giveColor(plate.items[plate.items.length - 1]); }
      recent = [f.id].concat(recent.filter(function (id) { return id !== f.id; })).slice(0, 16);
    });
    resuggest();
  }

  function renderChips() {
    var ids = recent.concat(STARTERS).filter(function (id, i, l) { return byId[id] && !onPlate(id) && l.indexOf(id) === i; }).slice(0, 8);
    [$("fdChips"), $("fdQuick")].forEach(function (host) {
      host.textContent = "";
      ids.forEach(function (id) {
        var b = document.createElement("button");
        b.type = "button"; b.className = "chip"; b.textContent = "+ " + shortName(byId[id]);
        b.addEventListener("click", function () { add([byId[id]]); });
        host.appendChild(b);
      });
    });
    renderPicked();
  }

  /* what's already on the plate, shown under the search field; tap to take one off */
  function renderPicked() {
    var host = $("fdPicked");
    host.textContent = "";
    host.hidden = !plate.items.length;
    plate.items.slice().reverse().forEach(function (x) {
      var b = document.createElement("button"), n = shortName(byId[x.id]);
      b.type = "button"; b.textContent = n + " ×";
      b.setAttribute("aria-label", "Remove " + n);
      b.addEventListener("click", function () {
        plate.items = plate.items.filter(function (y) { return y !== x; });
        resuggest(); renderResults();
      });
      host.appendChild(b);
    });
    host.scrollLeft = 0;
  }

  function renderResults(missed) {
    var text = $("fdSearch").value.trim();
    var ul = $("fdResults");
    ul.textContent = "";
    var hits = text ? search(text) : [];
    var open = hits.filter(function (f) { return !onPlate(f.id); }).slice(0, 20);
    open.forEach(function (f) {
      var li = document.createElement("li"), b = document.createElement("button");
      var nm = document.createElement("span"), per = document.createElement("span");
      b.type = "button";
      nm.textContent = f.name;
      per.className = "per";
      per.textContent = trim1(f.cal) + " cal / " + (f.unit === "g" ? trim1(f.per) + " g" : f.unit);
      b.appendChild(nm); b.appendChild(per);
      b.addEventListener("click", function () { $("fdSearch").value = ""; add([f]); renderResults(); $("fdSearch").focus({ preventScroll: true }); });
      li.appendChild(b); ul.appendChild(li);
    });
    var none = missed && missed.length ? missed : text && !hits.length ? [text] : [];
    none.forEach(function (name) {
      var li = document.createElement("li"), b = document.createElement("button");
      li.className = "none";
      li.textContent = "“" + name + "” isn’t in the list.";
      b.type = "button"; b.textContent = "Add it from its label";
      b.addEventListener("click", function () { closeSearch(); openCustom({ name: name.charAt(0).toUpperCase() + name.slice(1) }); });
      li.appendChild(b); ul.appendChild(li);
    });
    if (text && hits.length && !open.length) {
      var li2 = document.createElement("li");
      li2.className = "none"; li2.textContent = "Already added.";
      ul.appendChild(li2);
    }
    ul.hidden = !ul.childNodes.length;
    $("fdQuick").hidden = !!text || !ul.hidden;
    $("fdList").scrollTop = 0;
  }

  function takeParts(parts) {
    var found = [], missed = [];
    parts.map(function (p) { return p.trim(); }).filter(Boolean).forEach(function (p) {
      var hit = search(p)[0];
      if (hit) found.push(hit); else missed.push(p);
    });
    if (found.length) add(found);
    return missed;
  }
  $("fdSearch").addEventListener("input", function () {
    var v = this.value, missed = [];
    if (/[,;\n]/.test(v)) {   // "salmon, broccoli, " adds each food as you go
      var parts = v.split(/[,;\n]/);
      this.value = parts.pop().replace(/^\s+/, "");
      missed = takeParts(parts);
    }
    renderResults(missed);
  });
  /* add whatever is typed; returns false if some of it isn't a known food */
  function commit() {
    var v = $("fdSearch").value.trim();
    var missed = v ? takeParts(search(v).length ? [v] : v.split(/\s*(?:&|\+|\band\b|\bwith\b)\s*/i)) : [];
    $("fdSearch").value = "";
    renderResults(missed);
    return !missed.length;
  }
  $("fdForm").addEventListener("submit", function (e) {   // Return adds and stays; Return on an empty field closes
    e.preventDefault();
    if (!$("fdSearch").value.trim()) closeSearch(true); else commit();
  });

  /* Opening the search swaps the page for a short, fixed-height screen. iOS then has nothing to
     scroll, so the field stays put and the list gets exactly the space above the keyboard. */
  var sheet = $("fdSheet"), view = window.visualViewport, pageY = 0;
  function fit() {
    if (sheet.hidden) return;
    document.documentElement.style.setProperty("--sheet-h", Math.round(view ? view.height : window.innerHeight) + "px");
    if (window.scrollY) window.scrollTo(0, 0);
  }
  function openSearch() {
    pageY = window.scrollY;
    document.body.classList.add("searching");
    sheet.hidden = false;
    $("fdSearch").value = "";
    renderResults(); fit();
    $("fdSearch").focus({ preventScroll: true });   // must run inside the tap, or iOS won't open the keyboard
  }
  function closeSearch(toPlate) {
    $("fdSearch").blur();
    sheet.hidden = true;
    document.body.classList.remove("searching");
    window.scrollTo(0, pageY);
    if (toPlate && plate.items.length) $("plate").scrollIntoView({ block: "start" });
  }
  $("fdOpen").addEventListener("click", openSearch);
  $("fdDone").addEventListener("click", function () { if (commit()) closeSearch(true); });
  sheet.addEventListener("keydown", function (e) { if (e.key === "Escape") closeSearch(); });
  /* tapping a suggestion must not take focus off the field, or the keyboard would close and reopen */
  sheet.addEventListener("mousedown", function (e) { if (e.target !== $("fdSearch")) e.preventDefault(); });
  /* only the list and the row of added foods may be dragged */
  sheet.addEventListener("touchmove", function (e) {
    var list = e.target.closest(".sheet-list");
    if (e.target.closest(".picked") || (list && list.scrollHeight > list.clientHeight)) return;
    e.preventDefault();
  }, { passive: false });
  if (view) { view.addEventListener("resize", fit); view.addEventListener("scroll", fit); }
  window.addEventListener("resize", fit);

  /* foods from a label */
  var editing = null;
  function openCustom(f) {
    editing = f && f.id ? f : null;
    $("cfName").value = f && f.name || "";
    $("cfPer").value = editing && f.unit === "g" ? trim1(f.per) : "";
    [["cfCal", "cal"], ["cfPro", "pro"], ["cfCarb", "carb"], ["cfFat", "fat"]].forEach(function (p) { $(p[0]).value = editing ? trim1(f[p[1]]) : ""; });
    $("cfHint").textContent = "";
    $("cfForm").hidden = false; $("cfOpen").hidden = true;
    $($("cfName").value ? "cfPer" : "cfName").focus();
  }
  function closeCustom() { editing = null; $("cfForm").hidden = true; $("cfOpen").hidden = false; }
  App.editFood = openCustom;
  $("cfOpen").addEventListener("click", function () { openCustom(null); });
  $("cfCancel").addEventListener("click", closeCustom);
  $("cfForm").addEventListener("submit", function (e) {
    e.preventDefault();
    var name = $("cfName").value.trim(), per = num($("cfPer").value);
    var f = { id: editing ? editing.id : null, name: name, unit: per ? "g" : "serving", per: per || 1,
      cal: num($("cfCal").value), pro: num($("cfPro").value), carb: num($("cfCarb").value), fat: num($("cfFat").value) };
    if (!name) { $("cfHint").textContent = "Give the food a name."; return; }
    if (!f.cal && !f.pro) { $("cfHint").textContent = "Enter calories or protein from the label."; return; }
    var saved = App.saveFood(f);
    closeCustom();
    if (saved) add([saved]);
  });

  /* ---------- targets, buttons, logging ---------- */
  function renderTarget() {
    var act = document.activeElement;
    if (act !== $("ptCal")) $("ptCal").value = plate.cal ? trim1(plate.cal) : "";
    if (act !== $("ptPro")) $("ptPro").value = plate.pro ? trim1(plate.pro) : "";
  }
  function left() {
    var g = App.goals(), s = App.sum(App.today());
    return { cal: Math.round(g.cal - s.cal), pro: Math.max(0, Math.round(g.pro - s.pro)) };
  }
  function renderLeft() {
    var l = left();
    $("ptLeft").hidden = l.cal < 50;
    $("ptLeft").textContent = "Use what’s left today: " + l.cal.toLocaleString() + " cal, " + l.pro + " g protein";
  }
  [["ptCal", "cal"], ["ptPro", "pro"]].forEach(function (p) {
    $(p[0]).addEventListener("input", function () { plate[p[1]] = num(this.value); resuggest(); });
  });
  $("ptForm").addEventListener("submit", function (e) { e.preventDefault(); document.activeElement.blur(); });
  $("ptLeft").addEventListener("click", function () { var l = left(); plate.cal = l.cal; plate.pro = l.pro; renderTarget(); resuggest(); });
  $("ptRebalance").addEventListener("click", resuggest);
  $("ptReset").addEventListener("click", function () { plate.items.forEach(function (x) { x.set = false; }); resuggest(); });

  var undo = null;
  function showDone(text, fn) { undo = fn; $("ptDoneText").textContent = text; $("ptDone").hidden = false; }
  function hideDone() { undo = null; $("ptDone").hidden = true; }
  $("ptUndo").addEventListener("click", function () { var fn = undo; hideDone(); if (fn) fn(); });
  $("ptClear").addEventListener("click", function () {
    var old = plate.items;
    plate.items = [];
    resuggest();
    showDone("Foods cleared.", function () { plate.items = old; save(); renderList(); renderChips(); });
  });
  $("ptLog").addEventListener("click", function () {
    var t = Solver.totals(full(plate.items)), day = App.today();
    var id = App.addItem({ name: plateName(), cal: Math.round(t.cal), pro: App.round1(t.pro), carb: App.round1(t.carb), fat: App.round1(t.fat) }, day);
    if (!id) return;
    showDone("Added to today: " + Math.round(t.cal).toLocaleString() + " cal, " + trim1(t.pro) + " g protein.", function () { App.removeItem(id, day); });
    $("ptDone").scrollIntoView({ block: "nearest" });
  });

  /* ---------- start ---------- */
  App.onChange(function () {   // log, goals or own foods changed elsewhere
    index();
    var n = plate.items.length;
    plate.items = plate.items.filter(function (x) { return byId[x.id]; });
    if (plate.items.length !== n) resuggest();
    renderLeft(); renderChips();
  });
  load();
  renderTarget(); renderLeft(); renderList(); renderChips();
})();
