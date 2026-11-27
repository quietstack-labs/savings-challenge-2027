/* 52-Week Savings Challenge 2027 - pure logic + browser UI. No tracking. */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.Challenge = api;
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  function round2(n) { return Math.round(n * 100) / 100; }

  // Amounts for each period. mode: classic | reverse | goal-even | goal-ramp | fixed
  function buildAmounts(opts) {
    var periods = Math.max(1, Math.min(104, Math.floor(opts.periods || 52)));
    var mode = opts.mode || "classic";
    var base = Number(opts.base) || 0;
    var goal = Number(opts.goal) || 0;
    var out = [], i;
    if (mode === "classic" || mode === "reverse") {
      for (i = 1; i <= periods; i++) out.push(round2(base * i));
      if (mode === "reverse") out.reverse();
    } else if (mode === "fixed") {
      for (i = 0; i < periods; i++) out.push(round2(base));
    } else if (mode === "goal-even") {
      var per = Math.floor((goal / periods) * 100) / 100;
      for (i = 0; i < periods; i++) out.push(per);
      out[periods - 1] = round2(goal - per * (periods - 1));
    } else if (mode === "goal-ramp") {
      // amounts proportional to 1..n so the total hits the goal exactly
      var tri = periods * (periods + 1) / 2, acc = 0;
      for (i = 1; i <= periods; i++) {
        var v = i < periods ? Math.round((goal * i / tri) * 100) / 100 : round2(goal - acc);
        out.push(v); acc = round2(acc + v);
      }
    } else {
      throw new Error("unknown mode " + mode);
    }
    return out;
  }

  function addDays(date, days) {
    var d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
    d.setUTCDate(d.getUTCDate() + days);
    return d;
  }

  function isoDate(d) { return d.toISOString().slice(0, 10); }

  // Returns rows [{n, date, amount, total}]
  function schedule(opts) {
    var amounts = buildAmounts(opts);
    var step = opts.frequency === "biweekly" ? 14 : 7;
    var start = new Date((opts.start || "2027-01-04") + "T00:00:00Z");
    if (isNaN(start.getTime())) throw new Error("bad start date");
    var total = 0;
    return amounts.map(function (a, i) {
      total = round2(total + a);
      return { n: i + 1, date: isoDate(addDays(start, i * step)), amount: a, total: total };
    });
  }

  function toCSV(rows, done) {
    var lines = ["Period,Date,Deposit,Running total,Done"];
    rows.forEach(function (r, i) {
      lines.push([r.n, r.date, r.amount.toFixed(2), r.total.toFixed(2), done && done[i] ? "yes" : ""].join(","));
    });
    return lines.join("\n") + "\n";
  }

  function encodeState(s) {
    var p = new URLSearchParams();
    ["mode", "base", "goal", "periods", "frequency", "start", "cur"].forEach(function (k) {
      if (s[k] !== undefined && s[k] !== "") p.set(k, String(s[k]));
    });
    if (s.done) p.set("done", s.done.map(function (b) { return b ? "1" : "0"; }).join(""));
    return p.toString();
  }

  function decodeState(str) {
    var p = new URLSearchParams(str || "");
    var s = {};
    ["mode", "base", "goal", "periods", "frequency", "start", "cur"].forEach(function (k) {
      if (p.has(k)) s[k] = p.get(k);
    });
    if (p.has("done")) s.done = p.get("done").split("").map(function (c) { return c === "1"; });
    return s;
  }

  // ---------- browser UI ----------
  function initUI(doc) {
    var $ = function (id) { return doc.getElementById(id); };
    var form = $("cfg"), body = $("rows"), sumEl = $("summary");
    var KEY = "sc2027-state";
    var state = { mode: "classic", base: "1", goal: "1378", periods: "52", frequency: "weekly", start: "2027-01-04", cur: "$", done: [] };
    try { Object.assign(state, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) {}
    if (location.hash.length > 1) Object.assign(state, decodeState(location.hash.slice(1)));

    function fill() {
      ["mode", "base", "goal", "periods", "frequency", "start", "cur"].forEach(function (k) { if (form[k]) form[k].value = state[k]; });
    }
    function money(n) { return state.cur + n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
    function save() {
      try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {}
      history.replaceState(null, "", "#" + encodeState(state));
    }
    function render() {
      var goalMode = state.mode.indexOf("goal") === 0;
      $("baseWrap").hidden = goalMode; $("goalWrap").hidden = !goalMode;
      var rows;
      try { rows = schedule({ mode: state.mode, base: state.base, goal: state.goal, periods: state.periods, frequency: state.frequency, start: state.start }); }
      catch (e) { sumEl.textContent = "Check your inputs: " + e.message; return; }
      if (state.done.length !== rows.length) state.done = rows.map(function (_, i) { return !!state.done[i]; });
      var saved = 0;
      body.innerHTML = "";
      rows.forEach(function (r, i) {
        if (state.done[i]) saved = round2(saved + r.amount);
        var tr = doc.createElement("tr");
        if (state.done[i]) tr.className = "done";
        tr.innerHTML = "<td><input type='checkbox' aria-label='Mark period " + r.n + " done'" + (state.done[i] ? " checked" : "") + "></td><td>" + r.n + "</td><td>" + r.date + "</td><td>" + money(r.amount) + "</td><td>" + money(r.total) + "</td>";
        tr.querySelector("input").addEventListener("change", function (ev) { state.done[i] = ev.target.checked; save(); render(); });
        body.appendChild(tr);
      });
      var total = rows[rows.length - 1].total;
      var pct = total ? Math.round(saved / total * 100) : 0;
      sumEl.innerHTML = "Total by " + rows[rows.length - 1].date + ": <b>" + money(total) + "</b> · Saved so far: <b>" + money(saved) + "</b> (" + pct + "%)";
      $("bar").style.width = pct + "%";
      save();
    }
    form.addEventListener("input", function () {
      ["mode", "base", "goal", "periods", "frequency", "start", "cur"].forEach(function (k) { if (form[k]) state[k] = form[k].value; });
      render();
    });
    $("csv").addEventListener("click", function () {
      var rows = schedule(state);
      var blob = new Blob([toCSV(rows, state.done)], { type: "text/csv" });
      var a = doc.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "savings-challenge-2027.csv"; a.click();
    });
    $("print").addEventListener("click", function () { window.print(); });
    $("share").addEventListener("click", function () {
      save();
      if (navigator.clipboard) navigator.clipboard.writeText(location.href).then(function () { $("share").textContent = "Link copied"; });
    });
    $("reset").addEventListener("click", function () { state.done = []; render(); });
    fill(); render();
  }

  return { buildAmounts: buildAmounts, schedule: schedule, toCSV: toCSV, encodeState: encodeState, decodeState: decodeState, initUI: initUI };
});
