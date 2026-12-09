/* poker-live.js — live-refresh the year leaderboard from the poker Google Sheet.
   Non-invasive: mutates window.LEAGUE_DATA.players in place (same object app.js's
   `DATA` points to), then calls the global renderAll() + rebuilds the KPI pills.
   If the sheet is private / offline, the fetch fails silently and the page keeps
   showing the static data.js snapshot — so this never makes things worse. */
(function () {
  "use strict";
  // only run on the poker dashboard
  if (!document.getElementById("leaderboard")) return;

  var SHEET_ID = "1EA6aCyculxzbCvsoluz5vYtrGIvp6flRKWXNuaEjm-s";
  var TAB = "Summary";
  var REFRESH_MS = 90000;
  var csvUrl = function () {
    return "https://docs.google.com/spreadsheets/d/" + SHEET_ID +
      "/gviz/tq?tqx=out:csv&sheet=" + encodeURIComponent(TAB) + "&t=" + Date.now();
  };

  function parseCSV(text) {
    var rows = [], row = [], val = "", q = false;
    for (var i = 0; i < text.length; i++) {
      var c = text[i];
      if (q) {
        if (c === '"') { if (text[i + 1] === '"') { val += '"'; i++; } else q = false; }
        else val += c;
      } else {
        if (c === '"') q = true;
        else if (c === ",") { row.push(val); val = ""; }
        else if (c === "\n") { row.push(val); rows.push(row); row = []; val = ""; }
        else if (c === "\r") { /* skip */ }
        else val += c;
      }
    }
    if (val.length || row.length) { row.push(val); rows.push(row); }
    return rows;
  }

  var num = function (s) { var n = parseFloat(String(s == null ? "" : s).replace(/[, %]/g, "")); return isNaN(n) ? 0 : n; };

  // Summary columns: 0 名次 | 1 參賽者 | 2 積分 | 3 出賽次數 | 4 正數次數 | 5 勝率 | ... | 9 平均積分
  function toPlayers(rows) {
    var out = [];
    for (var i = 0; i < rows.length; i++) {
      var r = rows[i];
      var rank = parseInt((r[0] || "").trim(), 10);
      var name = (r[1] || "").trim();
      if (!Number.isInteger(rank) || rank <= 0 || !name) continue;      // skip junk/header/subtotal rows
      var score = num(r[2]);
      if (!isFinite(score)) continue;
      out.push({
        name: name, rank: rank, score: score,
        games: num(r[3]), positive: num(r[4]),
        winrate: num(r[5]) / 100,           // "78%" -> 0.78
        avg: num(r[9])
      });
    }
    out.sort(function (a, b) { return a.rank - b.rank; });
    return out;
  }

  function rebuildKpis(players) {
    var el = document.getElementById("kpis");
    if (!el) return;
    var maxScore = players.reduce(function (m, p) { return Math.max(m, p.score || 0); }, 0);
    var ic = function (p) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7">' + p + "</svg>"; };
    var pills = [
      [ic('<path d="M3 7h18M3 12h18M3 17h18"/>'), "玩家", players.length],
      [ic('<path d="m12 3 2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9 6.8 19l1-5.8L3.5 9.2l5.9-.9Z"/>'), "最高分", maxScore.toLocaleString()]
    ];
    el.innerHTML = pills.map(function (a) {
      return '<div class="kpi"><span class="ic">' + a[0] + '</span><span class="kl">' + a[1] + '</span><span class="kv">' + a[2] + "</span></div>";
    }).join("");
  }

  function apply(players) {
    if (!players.length || !window.LEAGUE_DATA) return;
    window.LEAGUE_DATA.players = players;            // DATA === window.LEAGUE_DATA (app.js), same ref
    window.LEAGUE_DATA.generated = new Date().toISOString().slice(0, 16).replace("T", " ");
    window.LEAGUE_DATA.source = "Summary (即時)";
    if (typeof window.renderAll === "function") window.renderAll();
    rebuildKpis(players);
    var dot = document.querySelector(".rail-foot .live-dot");
    if (dot) dot.title = "即時讀取 Google Sheet · " + window.LEAGUE_DATA.generated;
  }

  function load() {
    fetch(csvUrl())
      .then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.text(); })
      .then(function (t) {
        if (/<!DOCTYPE html>/i.test(t)) throw new Error("not public");   // private sheet -> login page
        apply(toPlayers(parseCSV(t)));
      })
      .catch(function () { /* keep snapshot */ });
  }

  load();
  setInterval(load, REFRESH_MS);
})();
