(function () {
  const A = window.AD, h = A.h, C = A.colors;
  const SPORT = {swim: "Natation", bike: "Vélo", run: "Course à pied", all: "Tous sports"};
  const WINS = [["All time", C[0]], ["12 mois", C[1]], ["90 j", C[2]]];
  const me = () => (A.by("athletes").get(A.sel()) || [])[0];
  const since = () => Date.now() - (+dash.params().per || 180) * 864e5;
  const val = (unit, sport, v) => (v === null || v === undefined || v === "" ? "—" : unit === "m/s" ? (sport === "swim" ? A.pace(+v, 100) + " /100 m" : A.pace(+v, 1000) + " /km") : unit === "kg" ? A.n(v, 1) + " kg" : unit === "W" || unit === "bpm" ? A.n(v) + " " + unit : A.n(v, 2) + " " + unit);
  const tile = (label, value, sub, tone) => h("div", {class: "ad-tile"}, h("div", {class: "ad-tile-l", text: label}), h("div", {class: "ad-tile-v" + (tone ? " ad-tone-" + tone : ""), text: value}), sub ? h("div", {class: "ad-sub", text: sub}) : null);

  dash.draw("fiche-select", (sel) => {
    const rows = A.rows("athletes");
    sel.replaceChildren(...rows.map((r) => new Option(r.name, String(r.a))));
    sel.value = String(A.sel() || "");
    sel.onchange = () => A.open(sel.value);
  });
  dash.draw("fiche-portrait", (el) => { const r = A.ready(el, ["athletes"]) && me(); if (r) A.portrait(el, r); });
  dash.draw("fiche-nom", (el) => { const r = A.ready(el, ["athletes"]) && me(); if (r) el.textContent = r.name; });
  dash.draw("fiche-meta", (el) => {
    const r = A.ready(el, ["athletes"]) && me();
    if (!r) return;
    el.textContent = [r.phase, r.age ? r.age + " ans" : null].filter(Boolean).join(" · ");
  });
  dash.draw("fiche-liens", (el) => {
    const r = A.ready(el, ["athletes"]) && me();
    if (!r) return;
    const pf = A.prefs().get(String(r.a)) || {}, wa = A.wa(pf.wa);
    el.replaceChildren(...A.icons(r, wa, A.cl(pf.cl)).filter(Boolean), wa ? "" : h("span", {class: "ad-sub", text: "WhatsApp : numéro à renseigner dans Gérer"}), r.tl ? "" : h("span", {class: "ad-sub", text: " · Triathlon Lab : profil introuvable"}));
  });
  dash.draw("fiche-capteurs", (el) => {
    const r = A.ready(el, ["athletes"]) && me();
    if (!r) return;
    const s = String(r.sensors || "").split(", ").filter(Boolean);
    el.replaceChildren(...(s.length ? s.map((x) => h("span", {class: "ad-chip ad-tone-info", text: x})) : [h("span", {class: "ad-sub", text: "Aucun capteur détecté sur 90 jours"})]));
  });
  dash.draw("tuiles", (el) => {
    const r = A.ready(el, ["athletes"]) && me();
    if (!r) return;
    const none = (v) => v === null || v === undefined || v === "";
    el.replaceChildren(
      tile("Exécution de la semaine", none(r.score) ? "—" : r.score + " /100", (none(r.score_s) ? "" : "Séances " + r.score_s + " · volume " + r.score_v + " · ") + "semaine dernière : " + (none(r.score_prev) ? "—" : r.score_prev + " /100"), A.tone(none(r.score) ? null : r.score)),
      tile("VDOT course, 12 mois", none(r.vdot) ? "—" : A.n(r.vdot, 1), "Formule de Daniels, meilleur effort"),
      tile("Charge (CTL)", A.n(r.ctl), none(r.ctl_d28) ? null : A.signed(r.ctl_d28, 1) + " sur 28 jours"),
      tile("Forme (TSB)", A.signed(r.tsb), "Fatigue (ATL) : " + A.n(r.atl)),
      tile("HRV, moyenne 7 jours", A.n(r.hrv7), none(r.hrv60) ? "Non mesurée" : "Norme 60 jours : " + A.n(r.hrv60) + (r.hrv_status ? " · " + r.hrv_status : ""), r.hrv_status === "basse" ? "bad" : null),
      tile("FC de repos, 7 jours", none(r.rhr7) ? "—" : A.n(r.rhr7) + " bpm"),
      tile("Sommeil, 7 jours", none(r.sleep7) ? "—" : A.hours(+r.sleep7)),
      tile("Poids", none(r.wt) ? "—" : A.n(r.wt, 1) + " kg", r.wt_date ? "Pesée du " + A.fDate(A.date(r.wt_date)) : "Aucune pesée enregistrée"),
      tile("Confiance des données", none(r.conf) ? "—" : r.conf + " %", r.retest ? "À remettre en question : " + r.retest : r.undef ? "À définir : " + r.undef : "Cohérent avec l'entraînement", A.confTone(r.conf)));
  });
  dash.draw("fiche-courses", (el) => {
    if (!A.ready(el, ["events"])) return;
    const ev = A.mine("events").filter((r) => +r.days >= 0).sort((x, y) => (x.prio === "A" ? 0 : 1) - (y.prio === "A" ? 0 : 1) || String(x.date).localeCompare(String(y.date)));
    if (!ev.length) return el.replaceChildren(h("p", {class: "ad-empty", text: "Aucune course prévue dans TrainingPeaks."}));
    el.replaceChildren(...ev.map((r, i) => h("div", {class: "ad-race" + (i === 0 && r.prio === "A" ? " is-main" : "")},
      h("div", {class: "ad-race-n", text: A.jminus(A.inDays(r.date))}),
      h("div", null, h("div", null, h("span", {class: "ad-prio", text: r.prio}), " ", h("b", null, /^https:\/\//.test(r.url || "") ? A.link(r.url, r.name) : r.name)), h("div", {class: "ad-sub", text: A.fDate(A.date(r.date)) + (r.dist ? " · " + r.dist : "")})))));
  });

  dash.draw("confiance", (el) => {
    if (!A.ready(el, ["confidence"])) return;
    el.replaceChildren(...A.mine("confidence").map((r) => h("tr", null,
      h("td", null, h("b", {text: r.item})),
      h("td", {class: "ad-nowrap", text: val(r.unit, r.sport, r.set)}),
      h("td", {class: "ad-nowrap", text: val(r.unit, r.sport, r.est)}),
      h("td", {class: "ad-nowrap", text: r.dev === null || r.dev === undefined ? "—" : A.signed(r.dev, 1) + " %"}),
      h("td", {class: "ad-nowrap", text: r.last ? A.fDate(A.date(r.last)) : "—"}),
      h("td", null, h("span", {class: "ad-chip ad-tone-" + A.confTone(r.conf), text: r.conf + " % · " + r.status})),
      h("td", {class: "ad-sub", text: r.why}))));
  });

  dash.draw("profil", (el) => {
    if (!A.ready(el, ["profile"])) return;
    const rows = A.mine("profile");
    if (!rows.length) return el.replaceChildren(h("p", {class: "ad-empty", text: "Pas assez d'efforts sur 12 semaines pour dégager une tendance."}));
    el.replaceChildren(...["swim", "bike", "run"].filter((s) => rows.some((r) => r.sport === s)).map((s) => h("div", {class: "ad-card"},
      h("h4", {class: "ad-h4", text: SPORT[s]}),
      h("table", {class: "ad-table"}, h("tbody", null, rows.filter((r) => r.sport === s).map((r) => h("tr", null,
        h("td", {text: r.q}), h("td", {class: "ad-nowrap", text: val(r.unit, s, r.now)}),
        h("td", {class: "ad-nowrap ad-tone-" + (+r.change >= 2 ? "ok" : +r.change <= -2 ? "bad" : "none"), text: A.signed(+r.change, 1) + " %"}),
        h("td", {class: "ad-sub", text: r.verdict}))))))));
  });
  dash.draw("profil-courbes", (el) => {
    if (!A.ready(el, ["trends"])) return;
    const rows = A.mine("trends").filter((r) => +A.date(r.week) >= since());
    const sports = ["swim", "bike", "run"].filter((s) => rows.some((r) => r.sport === s));
    if (!sports.length) return el.replaceChildren(h("p", {class: "ad-empty", text: "Pas de données sur cette période."}));
    const boxes = sports.map((s) => h("div", {class: "ad-card"}, h("h4", {class: "ad-h4", text: SPORT[s]}), h("div", {class: "ad-chart"})));
    el.replaceChildren(...boxes);
    sports.forEach((s, i) => {
      const byQ = d3.group(rows.filter((r) => r.sport === s), (r) => r.q);
      const series = [...byQ].map(([q, v], k) => { const max = d3.max(v, (r) => +r.v); return {name: q, color: C[k % C.length], pts: v.map((r) => ({x: A.date(r.week), y: (+r.v / max) * 100, raw: +r.v, unit: r.unit})).sort((a, b) => a.x - b.x)}; });
      A.chart(boxes[i].querySelector(".ad-chart"), {series, height: 200, yFmt: (v) => A.n(v) + " %", label: "Tendances " + SPORT[s],
        tip: (p, sr) => [sr.name, val(p.unit, s, p.raw) + " (" + A.n(p.y) + " % du meilleur)", "6 semaines au " + A.fDate(new Date(+p.x + 6 * 864e5))]});
    });
  });
  dash.draw("intensite", (el) => {
    if (!A.ready(el, ["intensity"])) return;
    const rows = A.mine("intensity").filter((r) => +A.date(r.week) >= since() - 7 * 864e5).map((r) => ({x: A.date(r.week), vals: [+r.lo, +r.mid, +r.hi]})).sort((a, b) => a.x - b.x);
    A.bars(el, {rows, names: ["Basse (sous 90 % de la FC seuil)", "Tempo à seuil", "Au-dessus du seuil"], colors: [C[0], C[1], C[2]], fmt: (v) => A.n(v, 1) + " h", label: "Heures par zone d'intensité et par semaine", height: 200});
  });

  dash.draw("charge", (el) => {
    if (!A.ready(el, ["weeks"])) return;
    const p = dash.params(), unit = p.unite === "h" ? "h" : "tss", sp = p.sport || "all", now = Date.now();
    const byW = d3.rollup(A.mine("weeks").filter((r) => (sp === "all" || r.sport === sp) && +A.date(r.week) >= since() - 7 * 864e5), (v) => [d3.sum(v, (r) => +r[unit + "_p"]), d3.sum(v, (r) => +r[unit + "_a"])], (r) => r.week);
    const rows = [...byW].sort((a, b) => a[0].localeCompare(b[0])).map(([w, v]) => {
      const future = +A.date(w) > now;
      return {x: A.date(w), vals: [v[0], future ? null : v[1]], note: !future && v[0] > 0 ? ["Respect du programme : " + A.n((v[1] / v[0]) * 100) + " %"] : []};
    });
    A.bars(el, {rows, names: ["Programmé", "Réalisé"], colors: ["var(--cds-chart-muted)", C[0]], overlay: true, fmt: unit === "h" ? (v) => A.n(v, 1) + " h" : (v) => A.n(v), label: "Charge hebdomadaire programmée et réalisée"});
  });

  const dcache = new WeakMap();
  function daily() {
    const src = A.rows("daily"), a = A.sel();
    let m = dcache.get(src);
    if (!m) dcache.set(src, (m = new Map()));
    if (!m.has(a)) m.set(a, (A.by("daily").get(a) || []).map((r) => { const o = {x: A.date(r.d)}; for (const k in r) if (k !== "a" && k !== "d") o[k] = A.num(r[k]); return o; }).sort((p, q) => p.x - q.x));
    return m.get(a);
  }
  dash.draw("forme", (el) => {
    if (!A.ready(el, ["daily"])) return;
    const d = daily().filter((r) => +r.x >= since() && r.ctl !== null);
    const mk = (k, name, color, width) => ({name, color, width, pts: d.map((r) => ({x: r.x, y: r[k]}))});
    A.chart(el, {series: [mk("ctl", "Charge (CTL)", C[0], 2.2), mk("atl", "Fatigue (ATL)", C[1], 1.3), mk("tsb", "Forme (TSB)", C[2], 1.3)], zero: true, yFmt: (v) => A.n(v), xFmt: A.fDay, label: "Charge, fatigue et forme", height: 240,
      tip: (p, s) => [s.name, A.n(p.y, 1), A.fDate(p.x)]});
  });

  const METRICS = [["Poids", [["wt", "Poids", "kg", 1]]], ["HRV et FC de repos", [["hrv", "HRV", "ms", 0], ["rhr", "FC de repos", "bpm", 0]]],
    ["Sommeil : total et profond", [["sleep", "Sommeil total", "h", 1], ["deep", "Sommeil profond", "h", 1]]],
    ["Body Battery et stress", [["bbhi", "Body Battery, maximum du jour", "", 0], ["stress", "Stress moyen", "", 0]]],
    ["SpO2", [["spo2", "SpO2", "%", 0]]], ["Pas", [["steps", "Pas", "", 0]]], ["Qualité du sommeil", [["sq", "Qualité du sommeil", "", 0]]]];
  const tpUrl = (r) => (r && /^\d{4}-\d{2}-\d{2}$/.test(String(r.date || "")) && +r.a ? "https://app.trainingpeaks.com/#calendar/athletes/" + +r.a + "/" + r.date : null);
  const openRec = (p) => { const u = tpUrl(p.row); if (u) A.go(u); };
  dash.draw("metriques", (el) => {
    if (!A.ready(el, ["daily"])) return;
    const all = daily(), d = all.filter((r) => +r.x >= since());
    const bands = [];
    for (const r of d) if (r.mens) { const b = bands[bands.length - 1]; if (b && +r.x - +b.x1 <= 864e5) b.x1 = new Date(+r.x + 864e5); else bands.push({x0: r.x, x1: new Date(+r.x + 864e5)}); }
    // une carte par groupe ; plusieurs mesures d'un même groupe partagent le graphique, une couleur chacune
    const cards = [];
    for (const [title, keys] of METRICS) {
      const parts = keys.map(([k, name, unit, dec], i) => {
        const pts = d.filter((r) => r[k] !== null && r[k] !== undefined).map((r) => ({x: r.x, y: r[k]}));
        const mean7 = pts.map((p) => { const w = pts.filter((q) => +q.x <= +p.x && +p.x - +q.x < 7 * 864e5); return w.length >= 3 ? {x: p.x, y: d3.mean(w, (q) => q.y)} : null; }).filter(Boolean);
        return {k, name, unit, dec, pts, mean7, color: C[i]};
      }).filter((p) => p.pts.length);
      if (!parts.length && title !== "Poids") continue;
      const last = parts.map((p) => { const l = p.pts[p.pts.length - 1]; return (parts.length > 1 ? p.name + " " : "Dernier : ") + A.n(l.y, p.dec) + (p.unit ? " " + p.unit : "") + (parts.length > 1 ? "" : " · " + A.fDay(l.x)); }).join(" · ");
      const card = h("div", {class: "ad-card"}, h("div", {class: "ad-card-h"}, h("h4", {class: "ad-h4", text: title}), h("span", {class: "ad-sub", text: last})), h("div", {class: "ad-chart"}));
      cards.push({card, parts, title});
    }
    el.replaceChildren(...cards.map((c) => c.card));
    for (const c of cards) {
      const multi = c.parts.length > 1, series = [];
      for (const p of c.parts) {
        const sparse = p.pts.length < 20;
        series.push({name: multi ? p.name + ", valeur du jour" : "Valeur du jour", color: p.color, opacity: sparse ? 1 : 0.3, width: 1.2, dots: sparse, hideLegend: multi, unit: p.unit, dec: p.dec, pts: p.pts});
        series.push({name: multi ? p.name + " (moyenne 7 jours)" : "Moyenne 7 jours", color: p.color, width: 2.4, area: !multi, unit: p.unit, dec: p.dec, pts: p.mean7});
      }
      const dec = d3.max(c.parts, (p) => p.dec) || 0;
      A.chart(c.card.querySelector(".ad-chart"), {height: multi ? 200 : 170, bands, legend: multi, label: c.title, empty: c.title === "Poids" ? "Aucune pesée enregistrée sur cette période." : null, xDomain: [new Date(since()), new Date()],
        series, yFmt: (v) => A.n(v, dec), tip: (p, s) => [s.name, A.n(p.y, s.dec) + (s.unit ? " " + s.unit : ""), A.fDate(p.x)]});
    }
  });
  dash.draw("cycle", (el) => {
    if (!A.ready(el, ["daily"])) return;
    const starts = [];
    let prev = null;
    for (const r of daily()) if (r.mens) { if (prev === null || +r.x - prev > 3 * 864e5) starts.push(r.x); prev = +r.x; }
    if (!starts.length) return el.replaceChildren();
    const gaps = d3.pairs(starts, (a, b) => (b - a) / 864e5).filter((g) => g >= 15 && g <= 60);
    el.replaceChildren(h("p", {class: "ad-note", text: "Cycle menstruel : dernières règles commencées le " + A.fDate(starts[starts.length - 1]) + (gaps.length ? " · cycle moyen de " + A.n(d3.mean(gaps)) + " jours sur " + gaps.length + " cycles" : "") + ". Les jours de règles sont en bandes colorées sur les courbes."}));
  });

  // ----- Records
  const recs = (f) => A.mine("records").filter(f);
  const info = (r) => (r.date ? A.fDate(A.date(r.date)) + (r.title ? " · " + r.title : "") : r.title);
  function curves(el, rows, o) {
    const series = WINS.map(([w, color]) => ({name: w, color, dots: true, r: 2.5, labels: w === "All time" && !o.official, pts: rows.filter((r) => r.win === w && r.secs).map((r) => ({x: +r.secs, y: +r.v, row: r, label: o.pointLabel ? o.pointLabel(r) : null})).sort((a, b) => a.x - b.x)}));
    for (const [w, color] of o.official ? WINS : []) series.push({name: w + " (distances officielles)", color, noLine: true, dots: true, r: 5, hideLegend: true, labels: w === "All time", pts: o.official.filter((r) => r.win === w).map((r) => ({x: +r.secs, y: +r.v, row: r, label: r.label}))});
    A.chart(el, {series, x: "log", xTicks: o.ticks, xFmt: A.dur, yFmt: o.yFmt, height: 260, legend: true, label: o.label, empty: "Pas de record enregistré pour ce sport.", click: openRec,
      tip: (p, s) => [s.name.replace(" (distances officielles)", "") + " · " + (p.row.kind === "sd" || p.row.kind === "official" ? p.row.label + " en " + A.clock(p.x) : A.dur(p.x)), o.tipVal(p.y), info(p.row), tpUrl(p.row) ? "Cliquer pour ouvrir ce jour dans TrainingPeaks" : null]});
  }
  function table(el, rows, cell) {
    const keys = [...new Map(rows.map((r) => [r.kind + r.x, r])).values()].sort((a, b) => (a.kind === "ride" ? 1e9 : 0) + +a.x - ((b.kind === "ride" ? 1e9 : 0) + +b.x));
    el.replaceChildren(...keys.map((k) => h("tr", null, h("td", null, h("b", {text: k.label})), WINS.map(([w]) => { const r = rows.find((q) => q.win === w && q.kind === k.kind && +q.x === +k.x); return h("td", {class: "ad-nowrap", title: r ? info(r) : null}, r ? (tpUrl(r) ? A.link(tpUrl(r), cell(r), "ad-reclink") : cell(r)) : "—"); }))));
  }
  const swimEnv = () => (dash.params().env === "open" ? "open" : "pool");
  dash.draw("rec-swim", (el) => {
    if (!A.ready(el, ["records"])) return;
    const env = swimEnv();
    curves(el, recs((r) => r.sport === "swim" && r.kind === "sp" && r.env === env), {official: recs((r) => r.sport === "swim" && r.kind === "official" && r.env === env), ticks: [60, 120, 300, 600, 1200, 1800, 3600, 5400], yFmt: (v) => A.pace(v, 100), tipVal: (v) => A.pace(v, 100) + " /100 m", label: "Records natation : allure selon la durée"});
  });
  dash.draw("rec-swim-t", (el) => { if (A.ready(el, ["records"])) table(el, recs((r) => r.sport === "swim" && r.kind === "official" && r.env === swimEnv()), (r) => A.clock(+r.secs) + " (" + A.pace(+r.v, 100) + " /100 m)"); });
  dash.draw("rec-bike", (el) => {
    if (!A.ready(el, ["records"])) return;
    curves(el, recs((r) => r.sport === "bike" && r.kind === "pw"), {ticks: [5, 30, 60, 300, 1200, 3600, 10800], yFmt: (v) => A.n(v), tipVal: (v) => A.n(v) + " W", pointLabel: (r) => (+r.x === 1200 ? "20 min" : +r.x === 3600 ? "1 h" : null), label: "Records vélo : puissance selon la durée"});
  });
  dash.draw("rec-bike-t", (el) => { if (A.ready(el, ["records"])) table(el, recs((r) => r.sport === "bike" && ((r.kind === "pw" && [300, 1200, 3600, 5400, 10800].includes(+r.x)) || r.kind === "ride")), (r) => A.n(r.v) + " W"); });
  dash.draw("rec-run", (el) => {
    if (!A.ready(el, ["records"])) return;
    if (dash.params().runy === "pw") return curves(el, recs((r) => r.sport === "run" && r.kind === "pw"), {ticks: [5, 30, 60, 300, 1200, 3600, 10800], yFmt: (v) => A.n(v), tipVal: (v) => A.n(v) + " W", pointLabel: (r) => (+r.x === 1200 ? "20 min" : +r.x === 3600 ? "1 h" : null), label: "Records course à pied : puissance selon la durée"});
    curves(el, recs((r) => r.sport === "run" && r.kind === "sd"), {ticks: [60, 180, 600, 1200, 2400, 3600, 7200, 10800, 14400], yFmt: (v) => A.pace(v, 1000), tipVal: (v) => A.pace(v, 1000) + " /km", pointLabel: (r) => ([1000, 5000, 10000, 21097, 42195].includes(+r.x) ? r.label : null), label: "Records course à pied : allure selon le temps"});
  });
  dash.draw("rec-run-t", (el) => { if (A.ready(el, ["records"])) table(el, recs((r) => r.sport === "run" && r.kind === "sd" && [1000, 5000, 10000, 21097, 42195].includes(+r.x)), (r) => A.clock(+r.secs) + " (" + A.pace(+r.v, 1000) + " /km)"); });
  dash.draw("rec-vdot-t", (el) => { if (A.ready(el, ["records"])) table(el, recs((r) => r.sport === "run" && r.kind === "vdot"), (r) => A.n(r.v, 1) + " (" + A.clock(+r.secs) + ")"); });
  dash.draw("rec-cda", (el) => {
    if (!A.ready(el, ["records"])) return;
    const rows = recs((r) => r.kind === "cda").sort((x, y) => String(y.date).localeCompare(String(x.date)));
    el.replaceChildren(...rows.map((r) => h("tr", null,
      h("td", {class: "ad-nowrap"}, tpUrl(r) ? A.link(tpUrl(r), A.fDate(A.date(r.date)), "ad-reclink") : A.fDate(A.date(r.date))),
      h("td", {text: r.label}), h("td", {class: "ad-nowrap", text: A.n(r.km, 1) + " km"}), h("td", {class: "ad-nowrap", text: A.n(r.kmh, 1) + " km/h"}),
      h("td", {class: "ad-nowrap", text: A.n(r.w) + " W"}), h("td", {class: "ad-nowrap"}, h("b", {text: A.n(r.v, 3)})),
      h("td", {class: "ad-nowrap", text: A.n(r.wcda)}), h("td", {class: "ad-sub ad-nowrap", text: A.n(r.kg, 1) + " kg · " + A.n(r.temp) + " °C"}))));
  });
  dash.draw("rec-cda-resume", (el) => {
    if (!A.ready(el, ["records"])) return;
    const v = recs((r) => r.kind === "cda").map((r) => +r.v);
    el.textContent = v.length ? "CdA médian sur " + v.length + (v.length > 1 ? " courses : " : " course : ") + A.n(d3.median(v), 3) + " m² (de " + A.n(d3.min(v), 3) + " à " + A.n(d3.max(v), 3) + ")." : "Aucune course avec capteur de puissance, vitesse et altitude sur 12 mois, ou poids inconnu : CdA non calculable.";
  });
  dash.draw("rec-durab", (el) => {
    if (!A.ready(el, ["records"])) return;
    const rows = recs((r) => r.kind === "durab");
    el.replaceChildren(...["run", "bike"].filter((s) => rows.some((r) => r.sport === s)).map((s) => h("tr", null, h("td", null, h("b", {text: SPORT[s]})),
      WINS.map(([w]) => { const r = rows.find((q) => q.sport === s && q.win === w); return h("td", null, r ? h("b", {text: A.n(r.v) + " %"}) : "—", r ? h("div", {class: "ad-sub", text: r.title}) : null); }))));
  });
  dash.draw("rec-hr", (el) => {
    if (!A.ready(el, ["records"])) return;
    const win = dash.params().hrwin || "12 mois";
    const series = ["swim", "bike", "run"].map((s, i) => ({name: SPORT[s], color: C[i], dots: true, r: 2.5, pts: recs((r) => r.sport === s && r.kind === "hr" && r.win === win).map((r) => ({x: +r.secs, y: +r.v, row: r})).sort((a, b) => a.x - b.x)}));
    A.chart(el, {series, x: "log", xTicks: [5, 30, 60, 300, 1200, 3600, 10800], xFmt: A.dur, yFmt: (v) => A.n(v), height: 260, legend: true, label: "Fréquence cardiaque maximale tenue selon la durée, par sport", empty: "Pas de données cardio.", click: openRec,
      tip: (p, s) => [s.name + " · " + A.dur(p.x), A.n(p.y) + " bpm", info(p.row), tpUrl(p.row) ? "Cliquer pour ouvrir ce jour dans TrainingPeaks" : null]});
  });
})();
