/* Tracker, Cookbook and Settings. The Portions tab is in portions.js.
   Everything the user enters is kept in this browser's localStorage; nothing is sent anywhere. */
window.App = (function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); };
  var slug = function (s) { return String(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""); };
  var pad = function (n) { return String(n).padStart(2, "0"); };
  var fmt = function (d) { return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); };
  var parse = function (s) { var p = s.split("-").map(Number); return new Date(p[0], p[1] - 1, p[2]); };
  var addDays = function (s, n) { var d = parse(s); d.setDate(d.getDate() + n); return fmt(d); };
  var todayStr = function () { return fmt(new Date()); };
  var num = function (v) { var n = parseFloat(String(v).replace(",", ".")); return isFinite(n) && n > 0 ? n : 0; };
  var round1 = function (n) { return Math.round(n * 10) / 10; };
  var trim1 = function (n) { var r = round1(n); return Number.isInteger(r) ? String(r) : r.toFixed(1); };
  var newId = function () {
    try { if (window.crypto && crypto.randomUUID) return crypto.randomUUID(); } catch (e) {}
    return "i" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  };
  var optional = function (v) { return String(v).trim() === "" ? null : num(v); };   // blank is "not given", 0 is 0
  var isObj = function (v) { return v && typeof v === "object" && !Array.isArray(v); };

  /* ---------- storage ---------- */
  var KEYS = { days: "daily-intake-v1", weights: "daily-weight-v1", foods: "my-foods-v1", goals: "goals-v1", plate: "plate-v1", theme: "theme-v1" };
  function read(key, fallback) {
    try { var v = JSON.parse(localStorage.getItem(key)); return v == null ? fallback : v; } catch (e) { return fallback; }
  }
  function write(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch (e) { return false; }
  }

  var DATE = /^\d{4}-\d{2}-\d{2}$/;
  function cleanItem(x) {
    if (!isObj(x)) return null;
    var it = { id: String(x.id || newId()), name: String(x.name || "").slice(0, 80), cal: num(x.cal), pro: num(x.pro) };
    if (!it.cal && !it.pro) return null;
    if (x.carb != null) it.carb = num(x.carb);   // carbs and fat are optional, each on its own
    if (x.fat != null) it.fat = num(x.fat);
    return it;
  }
  function cleanDays(v) {
    var out = {};
    if (isObj(v)) Object.keys(v).forEach(function (k) {
      if (!DATE.test(k) || !Array.isArray(v[k])) return;
      var items = v[k].map(cleanItem).filter(Boolean);
      if (items.length) out[k] = items;
    });
    return out;
  }
  function cleanWeights(v) {
    var out = {};
    if (isObj(v)) Object.keys(v).forEach(function (k) { if (DATE.test(k) && num(v[k])) out[k] = num(v[k]); });
    return out;
  }
  function cleanFoods(v) {
    return (Array.isArray(v) ? v : []).map(function (f) {
      if (!isObj(f) || !f.name || !(num(f.cal) || num(f.pro))) return null;
      var grams = f.unit === "g" && num(f.per) > 0;
      var per = grams ? num(f.per) : 1;
      return {
        id: /^my-/.test(f.id) ? String(f.id) : "my-" + newId(), name: String(f.name).slice(0, 60), cat: "custom",
        unit: grams ? "g" : "serving", per: per, cal: num(f.cal), pro: num(f.pro), carb: num(f.carb), fat: num(f.fat),
        typ: per, min: grams ? Math.max(1, Math.round(per * 0.3)) : 0.5, max: per * (grams ? 3 : 4), step: grams ? (per <= 20 ? 1 : 5) : 0.5
      };
    }).filter(Boolean);
  }

  /* ---------- state ---------- */
  var days, weights, foods, goals;
  var sel = todayStr();
  var knownToday = sel;
  var editingId = null;
  var MEALS = (window.RECIPES || []).filter(function (m) { return m && Array.isArray(m.recipes); });
  var curMeal = null;
  var changed = [];   // callbacks run whenever the log, goals or foods change

  function load() {
    days = cleanDays(read(KEYS.days, {}));
    weights = cleanWeights(read(KEYS.weights, {}));
    foods = cleanFoods(read(KEYS.foods, []));
    var g = read(KEYS.goals, {}) || {};
    goals = { cal: num(g.cal) || 1800, pro: num(g.pro) || 120 };
  }
  function tell() { changed.forEach(function (fn) { fn(); }); }

  function setStatus(ok) {
    var s = $("trStatus");
    s.textContent = ok ? "Saved on this device" : "Could not save. This browser is blocking storage or is full.";
    s.className = "status" + (ok ? "" : " warn");
  }
  function saveDays() { setStatus(write(KEYS.days, days)); tell(); }

  /* ---------- tracker ---------- */
  function syncWBtn() {
    var b = $("wBtn");
    var v = round1(parseFloat(String($("fW").value).replace(",", ".")));
    var saved = weights[sel] > 0 && v === weights[sel];
    b.classList.toggle("saved", saved);
    b.textContent = saved ? "Saved" : "Save";
  }

  function renderWeight() {
    var fW = $("fW");
    if (document.activeElement !== fW) fW.value = weights[sel] ? trim1(weights[sel]) : "";
    var hint = $("wHint");
    hint.className = "hint ok";
    syncWBtn();
    if (weights[sel]) { hint.textContent = ""; return; }
    var prev = Object.keys(weights).filter(function (k) { return k < sel; }).sort().pop();
    hint.textContent = prev
      ? "Last weigh-in: " + trim1(weights[prev]) + " lb on " + parse(prev).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" })
      : "Enter your weight for this day.";
  }

  function dayLabel(s) {
    var t = todayStr();
    if (s === t) return "Today";
    if (s === addDays(t, -1)) return "Yesterday";
    return parse(s).toLocaleDateString(undefined, { weekday: "long" });
  }

  /* joins "268 cal", "29 g protein"... so a line can only break between them */
  function keep(parts) { return parts.map(function (p) { return p.replace(/ /g, "\u00a0"); }).join("\u00a0· "); }
  function itemMeta(it) {
    var parts = [trim1(it.cal) + " cal", trim1(it.pro) + " g protein"];
    if (it.carb != null) parts.push(trim1(it.carb) + " g carbs");
    if (it.fat != null) parts.push(trim1(it.fat) + " g fat");
    return keep(parts);
  }

  function makeRow(it, opts) {
    var li = document.createElement("li");
    li.className = "row";
    var text = document.createElement(opts.onEdit ? "button" : "div");
    text.className = "text";
    if (opts.onEdit) {
      text.type = "button";
      text.className = "text editable";
      text.setAttribute("aria-label", "Edit " + (it.name || "item"));
      text.addEventListener("click", opts.onEdit);
    }
    var nm = document.createElement("div");
    nm.className = "nm" + (it.name ? "" : " blank");
    nm.textContent = it.name || "Unnamed item";
    var meta = document.createElement("div");
    meta.className = "meta";
    meta.textContent = opts.meta || itemMeta(it);
    text.appendChild(nm); text.appendChild(meta);
    li.appendChild(text);
    if (opts.times > 1) {
      var t = document.createElement("span");
      t.className = "times";
      t.textContent = opts.times + "×";
      li.appendChild(t);
    }
    if (opts.move) {
      [["▲", "Move up", -1], ["▼", "Move down", 1]].forEach(function (m) {
        var mb = document.createElement("button");
        mb.type = "button";
        mb.className = "icon-btn mv";
        mb.textContent = m[0];
        mb.setAttribute("aria-label", m[1] + ": " + (it.name || "item"));
        mb.disabled = (m[2] < 0 && opts.move.first) || (m[2] > 0 && opts.move.last);
        mb.addEventListener("click", function () { opts.move.go(m[2]); });
        li.appendChild(mb);
      });
    }
    var b = document.createElement("button");
    b.type = "button";
    b.className = "icon-btn" + (opts.plus ? " plus" : "");
    b.textContent = opts.plus ? "+" : "×";
    b.setAttribute("aria-label", (opts.plus ? "Add " : "Remove ") + (it.name || "item"));
    b.addEventListener("click", opts.onClick);
    li.appendChild(b);
    return li;
  }

  function editRow(it) {
    var li = document.createElement("li");
    li.className = "row editing";
    var f = document.createElement("form");
    f.className = "editform";
    f.noValidate = true;
    f.autocomplete = "off";
    var field = function (id, label, hint) { return '<label for="' + id + '">' + label + '<input id="' + id + '" class="num" type="text" inputmode="decimal" placeholder="' + (hint || "") + '"></label>'; };
    f.innerHTML =
      '<label for="eName">Item<input id="eName" type="text" maxlength="80"></label>' +
      '<div class="grid2">' + field("eCal", "Calories") + field("ePro", "Protein (g)") +
      field("eCarb", "Carbs (g)", "Optional") + field("eFat", "Fat (g)", "Optional") + "</div>" +
      '<p class="hint" id="eHint" role="status"></p>' +
      '<div class="editbtns"><button class="add" type="submit">Save</button>' +
      '<button class="cancel" type="button" id="eCancel">Cancel</button></div>';
    li.appendChild(f);
    var q = function (id) { return f.querySelector("#" + id); };
    q("eName").value = it.name || "";
    q("eCal").value = it.cal ? trim1(it.cal) : "";
    q("ePro").value = it.pro ? trim1(it.pro) : "";
    q("eCarb").value = it.carb != null ? trim1(it.carb) : "";
    q("eFat").value = it.fat != null ? trim1(it.fat) : "";
    f.addEventListener("submit", function (ev) {
      ev.preventDefault();
      var next = cleanItem({ id: it.id, name: q("eName").value.trim(), cal: q("eCal").value, pro: q("ePro").value, carb: optional(q("eCarb").value), fat: optional(q("eFat").value) });
      if (!next) { q("eHint").textContent = "Enter calories or protein."; return; }
      days[sel] = (days[sel] || []).map(function (x) { return x.id === it.id ? next : x; });
      editingId = null;
      saveDays(); render();
    });
    q("eCancel").addEventListener("click", function () { editingId = null; render(); });
    f.addEventListener("keydown", function (ev) { if (ev.key === "Escape") { editingId = null; render(); } });
    setTimeout(function () { if (!f.contains(document.activeElement)) q("eName").focus(); }, 0);   // unless a field was already tapped
    return li;
  }

  function lastDays() {
    var map = {};
    for (var k = 1; k <= 14; k++) {
      (days[addDays(sel, -k)] || []).forEach(function (it) {
        var key = (it.name || "").trim().toLowerCase() + "|" + it.cal + "|" + it.pro;
        if (!map[key]) map[key] = { it: it, count: 0, recent: k };
        map[key].count++;
      });
    }
    return Object.keys(map).map(function (k) { return map[k]; })
      .sort(function (a, b) { return b.count - a.count || a.recent - b.recent; });
  }

  function addItem(it, date) {
    var item = cleanItem({ name: it.name, cal: it.cal, pro: it.pro, carb: it.carb, fat: it.fat });
    if (!item) return null;
    var d = date || sel;
    days[d] = (days[d] || []).concat([item]);
    saveDays();
    render();
    return item.id;
  }
  function removeItem(id, date) {
    days[date] = (days[date] || []).filter(function (x) { return x.id !== id; });
    if (!days[date].length) delete days[date];
    saveDays();
    render();
  }
  function sum(date) {
    return (days[date] || []).reduce(function (t, it) { t.cal += it.cal; t.pro += it.pro; return t; }, { cal: 0, pro: 0 });
  }

  function drawRing(el, value, goal) {
    var p = goal ? Math.min(value / goal, 1) : 0;
    el.style.strokeDashoffset = 100 - p * 100;
    el.style.opacity = p ? 1 : 0;   // or its round end would show as a dot at zero
  }

  function render() {
    var t = todayStr();
    $("dayTitle").textContent = dayLabel(sel);
    $("daySub").textContent = parse(sel).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric", year: "numeric" });
    $("next").disabled = sel >= t;
    renderWeight();

    var items = days[sel] || [];
    var s = sum(sel);
    $("totCal").textContent = Math.round(s.cal).toLocaleString();
    $("totPro").textContent = trim1(s.pro);
    $("ofCal").textContent = "of " + Math.round(goals.cal).toLocaleString();
    $("ofPro").textContent = "of " + trim1(goals.pro) + " g";
    drawRing($("ringCal"), s.cal, goals.cal);
    drawRing($("ringPro"), s.pro, goals.pro);
    $("remCal").textContent = Math.round(goals.cal - s.cal).toLocaleString() + " cal remaining";
    $("remPro").textContent = trim1(goals.pro - s.pro) + " g remaining";
    $("remCal").classList.toggle("over", s.cal > goals.cal);
    $("remPro").classList.toggle("over", s.pro > goals.pro);

    var tl = $("todayList");
    tl.textContent = "";
    if (!items.length) {
      tl.appendChild(emptyRow("Nothing logged yet. Add an item above, pick a recipe, or choose one from the last 14 days below."));
    } else {
      items.forEach(function (it, i) {
        if (it.id === editingId) { tl.appendChild(editRow(it)); return; }
        tl.appendChild(makeRow(it, {
          onEdit: function () { editingId = it.id; render(); },
          move: {
            first: i === 0, last: i === items.length - 1,
            go: function (dir) {
              var arr = (days[sel] || []).slice();
              var j = i + dir;
              if (j < 0 || j >= arr.length) return;
              var tmp = arr[i]; arr[i] = arr[j]; arr[j] = tmp;
              days[sel] = arr;
              saveDays(); render();
            }
          },
          onClick: function () { removeItem(it.id, sel); }
        }));
      });
    }

    var hl = $("history");
    hl.textContent = "";
    var past = lastDays();
    if (!past.length) {
      hl.appendChild(emptyRow("Items you log will show up here for the next 14 days so you can add them again in one tap."));
    } else {
      past.forEach(function (p) {
        hl.appendChild(makeRow(p.it, { plus: true, times: p.count, onClick: function () { addItem(p.it); } }));
      });
    }
  }
  function emptyRow(text) {
    var li = document.createElement("li");
    li.className = "empty";
    li.textContent = text;
    return li;
  }

  function renderRecipes() {
    var host = $("recipeSections");
    host.textContent = "";
    MEALS.forEach(function (m) {
      var sec = document.createElement("section");
      sec.style.marginTop = host.childNodes.length ? "20px" : "0";
      var head = document.createElement("div");
      head.className = "section-head";
      var h = document.createElement("h2");
      h.textContent = "Add a " + m.title.toLowerCase() + " recipe";
      var note = document.createElement("span");
      note.className = "note";
      note.textContent = "Tap + to add";
      head.appendChild(h); head.appendChild(note);
      var ul = document.createElement("ul");
      ul.className = "list";
      m.recipes.forEach(function (r) {
        var item = { name: r.name, cal: num(r.total[0]), pro: num(r.total[1]) };
        ul.appendChild(makeRow(item, { plus: true, onClick: function () { addItem(item); } }));
      });
      sec.appendChild(head); sec.appendChild(ul);
      host.appendChild(sec);
    });
  }

  $("addForm").addEventListener("submit", function (ev) {
    ev.preventDefault();
    var cal = num($("fCal").value), pro = num($("fPro").value);
    if (!cal && !pro) { $("hint").textContent = "Enter calories or protein."; return; }
    $("hint").textContent = "";
    addItem({ name: $("fName").value.trim(), cal: cal, pro: pro, carb: optional($("fCarb").value), fat: optional($("fFat").value) });
    ["fName", "fCal", "fPro", "fCarb", "fFat"].forEach(function (id) { $(id).value = ""; });
    $("fName").focus();
  });
  $("fW").addEventListener("input", syncWBtn);
  $("wForm").addEventListener("submit", function (ev) {
    ev.preventDefault();
    var w = round1(parseFloat(String($("fW").value).replace(",", ".")));
    if (!isFinite(w) || w < 30 || w > 900) {
      $("wHint").className = "hint";
      $("wHint").textContent = "Enter your weight as a number, like 182.4.";
      return;
    }
    weights[sel] = w;
    setStatus(write(KEYS.weights, weights));
    $("fW").blur();
    renderWeight();
  });
  function goDay(d) { editingId = null; sel = d; $("fW").blur(); render(); }
  $("prev").addEventListener("click", function () { goDay(addDays(sel, -1)); });
  $("next").addEventListener("click", function () { if (sel < todayStr()) goDay(addDays(sel, 1)); });

  /* a Home Screen app can stay open overnight: when it comes back, follow the calendar */
  function checkDate() {
    var t = todayStr();
    if (t === knownToday) return;
    if (sel === knownToday) { sel = t; editingId = null; }
    knownToday = t;
    render(); tell();
  }
  document.addEventListener("visibilitychange", function () { if (!document.hidden) checkDate(); });
  setInterval(checkDate, 60000);

  /* ---------- cookbook ---------- */
  function renderCookbook() {
    $("mealTabs").innerHTML = MEALS.map(function (m) {
      return '<button class="pill" role="tab" id="tab-' + esc(m.id) + '" data-meal="' + esc(m.id) + '" aria-selected="' + (m.id === curMeal) + '">' +
        esc(m.title) + '<span class="count">' + m.recipes.length + "</span></button>";
    }).join("");
    var d = MEALS.filter(function (m) { return m.id === curMeal; })[0];
    if (!d) return;
    var anchor = function (r) { return esc(d.id) + "-" + slug(r.name); };
    var chips = d.recipes.map(function (r) {
      return '<a class="chip" href="#' + anchor(r) + '" data-jump="' + anchor(r) + '">' + esc(r.name) + "</a>";
    }).join("");
    var cards = d.recipes.map(function (r) {
      var rows = r.rows.map(function (x) {
        return "<tr><td>" + esc(x[0]) + '</td><td class="amt">' + (esc(x[1]) || "—") + '</td><td class="n">' + (esc(x[2]) || "—") + '</td><td class="n">' + (esc(x[3]) || "—") + "</td></tr>";
      }).join("");
      return '<section class="recipe" id="' + anchor(r) + '">' +
        '<div class="recipe-head"><h2>' + esc(r.name) + '</h2><div class="stats"><span class="kcal">' + esc(r.total[0]) + ' cal</span><span class="pro">' + esc(r.total[1]) + " protein</span></div></div>" +
        '<div class="tbl-wrap"><table><thead><tr><th>Ingredient</th><th>Amount</th><th class="n">Cal</th><th class="n">Protein</th></tr></thead>' +
        "<tbody>" + rows + '<tr class="total"><td>Total</td><td></td><td class="n">' + esc(r.total[0]) + '</td><td class="n">' + esc(r.total[1]) + "</td></tr></tbody></table></div>" +
        (r.foot ? '<p class="foot">' + esc(r.foot) + "</p>" : "") + "</section>";
    }).join("");
    $("cbContent").innerHTML = (d.note ? '<p class="cb-note">' + esc(d.note) + "</p>" : "") +
      '<nav class="chips" aria-label="Recipes">' + chips + "</nav>" + cards;
    $("cbContent").setAttribute("aria-labelledby", "tab-" + d.id);
  }
  function showMeal(meal, scroll) {
    curMeal = meal;
    renderCookbook();
    write("cookbook-meal", meal);
    if (scroll) window.scrollTo({ top: 0 });
  }
  $("mealTabs").addEventListener("click", function (e) {
    var t = e.target.closest(".pill");
    if (t) showMeal(t.getAttribute("data-meal"), true);
  });
  $("cbContent").addEventListener("click", function (e) {
    var a = e.target.closest("[data-jump]");
    if (!a) return;
    e.preventDefault();
    var el = $(a.getAttribute("data-jump"));
    var still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (el) el.scrollIntoView({ behavior: still ? "auto" : "smooth", block: "start" });
  });

  /* ---------- views ---------- */
  var VIEWS = { tracker: "viewTracker", portions: "viewPortions", cookbook: "viewCookbook", settings: "viewSettings" };
  var lastTab = "tracker";
  function showView(v, scroll) {
    if (!VIEWS[v]) v = "tracker";
    Object.keys(VIEWS).forEach(function (name) {
      $(VIEWS[name]).hidden = name !== v;
      if (name !== "settings") $("tab-" + name).setAttribute("aria-selected", String(name === v));
    });
    $("gear").setAttribute("aria-pressed", String(v === "settings"));
    if (v === "settings") renderSettings();
    else { lastTab = v; write("cookbook-view", v); }
    if (scroll) window.scrollTo({ top: 0 });
  }
  document.querySelector(".tabs").addEventListener("click", function (e) {
    var t = e.target.closest(".tab");
    if (t) showView(t.getAttribute("data-view"), true);
  });
  $("gear").addEventListener("click", function () {
    showView($("viewSettings").hidden ? "settings" : lastTab, true);
  });

  /* ---------- light and dark ---------- */
  var phoneDark = window.matchMedia("(prefers-color-scheme: dark)");
  function isDark() { return (document.documentElement.dataset.theme || (phoneDark.matches ? "dark" : "light")) === "dark"; }
  function drawTheme() {
    $("theme").classList.toggle("dark", isDark());
    $("theme").setAttribute("aria-label", isDark() ? "Switch to light mode" : "Switch to dark mode");
  }
  $("theme").addEventListener("click", function () {
    var next = isDark() ? "light" : "dark";
    window.setTheme(next);
    write(KEYS.theme, next);
    drawTheme();
  });
  phoneDark.addEventListener("change", drawTheme);
  drawTheme();

  /* ---------- settings ---------- */
  function renderSettings() {
    if (document.activeElement !== $("gCal")) $("gCal").value = trim1(goals.cal);
    if (document.activeElement !== $("gPro")) $("gPro").value = trim1(goals.pro);
    var ul = $("cfList");
    ul.textContent = "";
    if (!foods.length) ul.appendChild(emptyRow("None yet. You can add one from the Portions tab."));
    foods.forEach(function (f) {
      ul.appendChild(makeRow({ name: f.name }, {
        meta: trim1(f.cal) + " cal · " + trim1(f.pro) + " g protein per " + (f.unit === "g" ? trim1(f.per) + " g" : "serving"),
        onEdit: function () { showView("portions", true); if (App.editFood) App.editFood(f); },
        onClick: function () {
          foods = foods.filter(function (x) { return x.id !== f.id; });
          write(KEYS.foods, foods); renderSettings(); tell();
        }
      }));
    });
  }
  $("goalForm").addEventListener("submit", function (ev) {
    ev.preventDefault();
    var c = num($("gCal").value), p = num($("gPro").value);
    if (!c || !p) { $("gHint").className = "hint"; $("gHint").textContent = "Enter both numbers."; return; }
    goals = { cal: c, pro: p };
    var ok = write(KEYS.goals, goals);
    $("gHint").className = ok ? "hint ok" : "hint";
    $("gHint").textContent = ok ? "Goals saved." : "Could not save the goals.";
    render(); tell();
  });

  function saveFood(f) {
    var clean = cleanFoods([f])[0];
    if (!clean) return null;
    var had = foods.some(function (x) { return x.id === clean.id; });
    foods = had ? foods.map(function (x) { return x.id === clean.id ? clean : x; }) : foods.concat([clean]);
    write(KEYS.foods, foods);
    tell();
    return clean;
  }

  function bkSay(text, bad) { $("bkHint").className = bad ? "hint" : "hint ok"; $("bkHint").textContent = text; }
  $("bkSave").addEventListener("click", function () {
    var data = JSON.stringify({ app: "meal-planning", version: 1, days: days, weights: weights, foods: foods, goals: goals }, null, 1);
    var name = "meal-planning-" + todayStr() + ".json";
    var file = null;
    try { file = new File([data], name, { type: "application/json" }); } catch (e) {}
    if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
      navigator.share({ files: [file] }).then(function () { bkSay("Backup shared."); }, function (e) {
        if (e && e.name !== "AbortError") download(data, name);
      });
    } else download(data, name);
  });
  function download(data, name) {
    var url = URL.createObjectURL(new Blob([data], { type: "application/json" }));
    var a = document.createElement("a");
    a.href = url; a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 60000);
    bkSay("Backup file created: " + name);
  }
  $("bkOpen").addEventListener("click", function () { $("bkFile").click(); });
  $("bkFile").addEventListener("change", function () {
    var file = this.files && this.files[0];
    this.value = "";
    if (!file) return;
    file.text().then(function (text) {
      var v = JSON.parse(text);
      if (!isObj(v) || v.app !== "meal-planning") throw new Error("not a backup");
      var n = merge(v);
      bkSay("Added " + n.items + (n.items === 1 ? " item" : " items") + " across " + n.days + (n.days === 1 ? " day, " : " days, ") +
        n.weights + (n.weights === 1 ? " weigh-in" : " weigh-ins") + " and " + n.foods + (n.foods === 1 ? " food." : " foods."), !n.ok);
      if (!n.ok) bkSay("The backup was read but could not be saved. This browser is blocking storage or is full.", true);
    }).catch(function () { bkSay("That file isn’t a Meal Planning backup, so nothing was changed.", true); });
  });
  function merge(v) {
    var n = { items: 0, days: 0, weights: 0, foods: 0, ok: true };
    var inDays = cleanDays(v.days), inW = cleanWeights(v.weights), inF = cleanFoods(v.foods);
    Object.keys(inDays).forEach(function (d) {
      var have = {};
      (days[d] || []).forEach(function (x) { have[x.id] = 1; });
      var add = inDays[d].filter(function (x) { return !have[x.id]; });
      if (add.length) { days[d] = (days[d] || []).concat(add); n.items += add.length; n.days++; }
    });
    Object.keys(inW).forEach(function (d) { if (!weights[d]) { weights[d] = inW[d]; n.weights++; } });
    inF.forEach(function (f) { if (!foods.some(function (x) { return x.id === f.id; })) { foods.push(f); n.foods++; } });
    if (isObj(v.goals) && num(v.goals.cal) && num(v.goals.pro) && !read(KEYS.goals, null)) {
      goals = { cal: num(v.goals.cal), pro: num(v.goals.pro) };
      n.ok = write(KEYS.goals, goals) && n.ok;
    }
    n.ok = write(KEYS.days, days) && write(KEYS.weights, weights) && write(KEYS.foods, foods) && n.ok;
    render(); renderSettings(); tell();
    return n;
  }

  /* ---------- start ---------- */
  load();
  render();
  renderRecipes();
  if (MEALS.length) {
    var want = read("cookbook-meal", null);
    showMeal(MEALS.some(function (m) { return m.id === want; }) ? want : MEALS[0].id, false);
  }
  showView(read("cookbook-view", "tracker"), false);
  window.addEventListener("storage", function (e) {
    if (!e.key || [KEYS.days, KEYS.weights, KEYS.foods, KEYS.goals].indexOf(e.key) >= 0) { load(); render(); renderSettings(); tell(); }
  });

  /* install hint, only in Safari on an iPhone or iPad */
  var ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  var installed = navigator.standalone === true || window.matchMedia("(display-mode: standalone)").matches;
  $("installNote").hidden = !ios || installed || read("install-hidden", false);
  $("installHide").addEventListener("click", function () { $("installNote").hidden = true; write("install-hidden", true); });

  /* offline support; needs https (or localhost) */
  if ("serviceWorker" in navigator && window.isSecureContext) {
    navigator.serviceWorker.addEventListener("message", function (e) {
      if (e.data === "updated") $("updateNote").hidden = false;
    });
    $("updateGo").addEventListener("click", function () { location.reload(); });
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("sw.js").then(function (reg) {
        if (reg.active) reg.active.postMessage("refresh");
        reg.update().catch(function () {});   // a new sw.js brings new files; get them for offline use now, not whenever the browser checks
      }).catch(function () {});
    });
    /* iPhones resume a Home Screen app instead of launching it, so look for a new version then too */
    var lastCheck = Date.now();
    document.addEventListener("visibilitychange", function () {
      var sw = navigator.serviceWorker.controller;
      if (document.hidden || !sw || Date.now() - lastCheck < 30000) return;
      lastCheck = Date.now();
      sw.postMessage("refresh");
    });
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () {});
  }

  return {
    $: $, keep: keep, num: num, trim1: trim1, round1: round1, read: read, write: write, KEYS: KEYS, showView: showView,
    foods: function () { return foods; }, saveFood: saveFood,
    goals: function () { return goals; }, sum: sum, today: todayStr,
    inSafari: ios && !installed,   // an iPhone browser tab, which shares no storage with the Home Screen app
    addItem: addItem, removeItem: removeItem, viewDay: goDay,
    onChange: function (fn) { changed.push(fn); }
  };
})();
