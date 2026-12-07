(function () {
  const A = (window.AD = {});
  const loc = d3.timeFormatLocale({dateTime: "%A %e %B %Y", date: "%d/%m/%Y", time: "%H:%M:%S", periods: ["", ""],
    days: ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"], shortDays: ["dim", "lun", "mar", "mer", "jeu", "ven", "sam"],
    months: ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"],
    shortMonths: ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."]});
  A.fDay = loc.utcFormat("%e %b");
  A.fDate = loc.utcFormat("%e %b %Y");
  A.date = (s) => new Date(String(s).slice(0, 10) + "T00:00:00Z");
  A.num = (v) => (v === null || v === undefined || v === "" ? null : +v);
  A.n = (v, d) => (v === null || v === undefined || v === "" || isNaN(v) ? "—" : (+v).toLocaleString("fr-FR", {maximumFractionDigits: d || 0, minimumFractionDigits: 0}));
  A.signed = (v, d) => (v === null || v === undefined ? "—" : (v > 0 ? "+" : v < 0 ? "−" : "") + A.n(Math.abs(v), d));
  A.pace = (v, per) => { if (!v) return "—"; const s = Math.round(per / v); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); };
  A.dur = (s) => (s < 60 ? s + " s" : s < 3600 ? Math.round(s / 60) + " min" : (s / 3600).toLocaleString("fr-FR", {maximumFractionDigits: 1}) + " h");
  A.clock = (s) => { s = Math.round(s); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60; return (h ? h + " h " + String(m).padStart(2, "0") : m) + (h ? "" : ":" + String(r).padStart(2, "0")); };
  A.hours = (h) => { if (h === null || h === undefined) return "—"; const m = Math.round(h * 60); return Math.floor(m / 60) + " h " + String(m % 60).padStart(2, "0"); };

  A.rows = (id) => { const g = dash.data(id); return g.status === "ok" && Array.isArray(g.data) ? g.data : []; };
  A.ready = (el, ids) => {
    const bad = ids.find((id) => { const s = dash.data(id).status; return s !== "ok"; });
    if (!bad) return true;
    const failed = dash.data(bad).status === "error";
    if (["TBODY", "SELECT", "TABLE", "UL"].includes(el.tagName)) el.replaceChildren(); else el.replaceChildren(failed ? "Données indisponibles." : "—");
    return false;
  };
  const groups = new WeakMap();
  A.by = (id) => { const d = A.rows(id); if (!groups.has(d)) groups.set(d, d3.group(d, (r) => +r.a)); return groups.get(d); };
  A.sel = () => { const v = dash.params().athlete; return v ? +v : null; };
  A.mine = (id) => A.by(id).get(A.sel()) || [];
  A.prefs = () => new Map(A.rows("prefs").map((r) => [String(r.id), r]));
  A.visible = () => { const p = A.prefs(); return A.rows("athletes").filter((r) => !(p.get(String(r.a)) || {}).hidden); };
  A.open = (a) => { dash.setParams({athlete: String(a), view: "fiche"}); dash.setLink("fiche"); window.scrollTo(0, 0); };
  A.wa = (v) => { v = String(v || "").trim(); if (!v) return null; if (/^https:\/\//.test(v)) return v; const d = v.replace(/\D/g, ""); return d.length >= 8 ? "https://wa.me/" + d.replace(/^0(?=\d{9}$)/, "33") : null; };
  A.tone = (score) => (score === null || score === undefined ? "none" : score >= 90 ? "ok" : score >= 70 ? "warn" : "bad");
  A.toneColor = (t) => (t === "ok" ? "var(--color-ok)" : t === "warn" ? "var(--color-warn)" : t === "bad" ? "var(--color-bad)" : "var(--color-fg-muted)");

  A.h = (tag, props, ...kids) => {
    const e = document.createElement(tag);
    for (const k in props || {}) {
      const v = props[k];
      if (v === null || v === undefined || v === false) continue;
      if (k === "class") e.className = v; else if (k === "text") e.textContent = v; else e.setAttribute(k, v === true ? "" : v);
    }
    for (const c of kids.flat()) if (c !== null && c !== undefined && c !== false) e.append(c);
    return e;
  };
  A.initials = (name) => String(name || "").split(/\s+/).filter(Boolean).map((w) => w[0]).slice(0, 2).join("").toUpperCase();
  A.meter = (done, plan) => { const i = A.h("i"); i.style.width = (plan > 0 ? Math.max(0, Math.min(100, (done / plan) * 100)) : 0) + "%"; return A.h("div", {class: "ad-meter", role: "img", "aria-label": "Part du programme réalisée"}, i); };
  A.go = (href) => { const a = A.h("a", {href, target: "_blank", rel: "noopener"}); document.body.append(a); a.click(); a.remove(); };
  A.link = (href, text, cls) => A.h("a", {href, target: "_blank", rel: "noopener", class: cls || "ad-link", text});

  function tipFor(box) {
    const t = A.h("div", {class: "ad-tip", hidden: true});
    box.append(t);
    return {
      show(x, y, lines) {
        t.replaceChildren(...lines.filter(Boolean).map((l, i) => A.h("div", {class: i ? null : "ad-tip-h", text: l})));
        t.hidden = false;
        t.style.left = Math.max(0, Math.min(box.clientWidth - t.offsetWidth, x + 12)) + "px";
        t.style.top = Math.max(0, y - t.offsetHeight - 8) + "px";
      },
      hide() { t.hidden = true; }
    };
  }
  function legend(el, items) {
    el.append(A.h("div", {class: "ad-legend"}, items.map((s) => { const sw = A.h("i"); sw.style.background = s.color; return A.h("span", null, sw, s.name); })));
  }
  function empty(el, text) { el.replaceChildren(A.h("p", {class: "ad-empty", text: text || "Pas de données sur cette période."})); }
  function thin(ticks, room, each) { const max = Math.max(2, Math.floor(room / each)); if (ticks.length <= max) return ticks; const k = Math.ceil(ticks.length / max); return ticks.filter((_, i) => i % k === 0); }

  // Courbes : o = {series:[{name,color,pts:[{x,y,label}],dots,labels,noLine,width,opacity}], x:"time"|"log", yFmt, xFmt, xTicks, height, bands, tip, label, empty, yZero}
  A.chart = (el, o) => {
    const series = o.series.filter((s) => s.pts.length);
    if (!series.length) return empty(el, o.empty);
    el.replaceChildren();
    if (series.length > 1 || o.legend) legend(el, series.filter((s) => !s.hideLegend));
    const box = A.h("div", {class: "ad-plot"});
    el.append(box);
    const W = Math.max(240, el.clientWidth), H = o.height || 220, top = 16, bot = 24;
    const all = series.flatMap((s) => s.pts);
    let [y0, y1] = d3.extent(all, (p) => p.y);
    const pad = (y1 - y0) * 0.1 || Math.abs(y1) * 0.05 || 1;
    const y = d3.scaleLinear().domain([o.yZero ? Math.min(0, y0) : y0 - pad, y1 + pad]).range([H - bot, top]);
    const yf = o.yFmt || ((v) => A.n(v, 1));
    const yt = y.ticks(4);
    const ml = 12 + d3.max(yt, (t) => String(yf(t)).length) * 6.2, mr = 22;
    const x = (o.x === "log" ? d3.scaleLog() : d3.scaleUtc()).domain(o.xDomain || d3.extent(all, (p) => p.x)).range([ml, W - mr]);
    const xf = o.xFmt || A.fDay;
    const dom = x.domain();
    const xt = thin(o.xTicks ? o.xTicks.filter((t) => t >= +dom[0] && t <= +dom[1]) : x.ticks(Math.max(2, Math.floor((W - ml) / 90))), W - ml, 58);
    const svg = d3.select(box).append("svg").attr("width", W).attr("height", H).attr("role", "img").attr("aria-label", o.label || "Graphique");
    svg.append("g").selectAll("line").data(yt).join("line").attr("x1", ml).attr("x2", W - mr).attr("y1", (d) => y(d)).attr("y2", (d) => y(d)).style("stroke", "var(--cds-chart-grid)");
    svg.append("g").attr("class", "ad-axis").selectAll("text").data(yt).join("text").attr("x", ml - 6).attr("y", (d) => y(d)).attr("dy", "0.32em").attr("text-anchor", "end").text((d) => yf(d));
    svg.append("g").attr("class", "ad-axis").selectAll("text").data(xt).join("text").attr("x", (d) => x(d)).attr("y", H - 7).attr("text-anchor", "middle").text((d) => xf(d));
    for (const b of o.bands || []) svg.append("rect").attr("x", x(b.x0)).attr("width", Math.max(2, x(b.x1) - x(b.x0))).attr("y", top).attr("height", H - bot - top).style("fill", "var(--color-bad)").style("opacity", 0.16);
    if (o.zero && y.domain()[0] < 0 && y.domain()[1] > 0) svg.append("line").attr("x1", ml).attr("x2", W - mr).attr("y1", y(0)).attr("y2", y(0)).style("stroke", "var(--cds-chart-axis)");
    const line = d3.line().x((p) => x(p.x)).y((p) => y(p.y));
    for (const s of series) {
      const g = svg.append("g");
      if (s.area) g.append("path").attr("d", d3.area().x((p) => x(p.x)).y0(H - bot).y1((p) => y(p.y))(s.pts)).style("fill", s.color).style("opacity", 0.12);
      if (!s.noLine) g.append("path").attr("d", line(s.pts)).attr("fill", "none").style("stroke", s.color).style("stroke-width", s.width || 1.8).style("opacity", s.opacity || 1).style("stroke-linejoin", "round");
      if (s.dots) g.selectAll("circle").data(s.pts).join("circle").attr("cx", (p) => x(p.x)).attr("cy", (p) => y(p.y)).attr("r", s.r || 3).style("fill", s.color);
      if (s.labels) g.selectAll("text").data(s.pts.filter((p) => p.label)).join("text").attr("class", "ad-ptlabel").attr("x", (p) => Math.min(W - mr, Math.max(ml + 14, x(p.x)))).attr("y", (p) => y(p.y) - 8).attr("text-anchor", "middle").text((p) => p.label);
    }
    const tip = tipFor(box);
    let cur = null;
    const mark = svg.append("circle").attr("r", 4.5).style("fill", "none").style("stroke", "var(--color-fg)").attr("visibility", "hidden");
    const pts = series.flatMap((s) => s.pts.map((p) => ({p, s, px: x(p.x), py: y(p.y)})));
    svg.on("pointermove", (ev) => {
      const [mx, my] = d3.pointer(ev);
      let b = null, bd = Infinity;
      for (const q of pts) { const d = Math.abs(q.px - mx) * 3 + Math.abs(q.py - my); if (d < bd) { bd = d; b = q; } }
      if (!b) return;
      mark.attr("cx", b.px).attr("cy", b.py).attr("visibility", "visible");
      cur = b;
      tip.show(b.px, b.py, o.tip ? o.tip(b.p, b.s) : [b.s.name, yf(b.p.y), xf(b.p.x)]);
    }).on("pointerleave", () => { cur = null; tip.hide(); mark.attr("visibility", "hidden"); });
    if (o.click) svg.style("cursor", "pointer").on("click", (ev) => {
      const [mx, my] = d3.pointer(ev);
      let b = cur, bd = Infinity;
      if (!b) for (const q of pts) { const d = Math.abs(q.px - mx) * 3 + Math.abs(q.py - my); if (d < bd) { bd = d; b = q; } }
      if (b) o.click(b.p, b.s);
    });
  };

  // Barres empilées ou superposées : o = {rows:[{x:Date, vals:[..]}], names, colors, overlay, fmt, label, height, xFmt}
  A.bars = (el, o) => {
    if (!o.rows.length) return empty(el, o.empty);
    el.replaceChildren();
    legend(el, o.names.map((name, i) => ({name, color: o.colors[i]})));
    const box = A.h("div", {class: "ad-plot"});
    el.append(box);
    const W = Math.max(240, el.clientWidth), H = o.height || 220, top = 12, bot = 24;
    const fmt = o.fmt || ((v) => A.n(v));
    const max = d3.max(o.rows, (r) => (o.overlay ? d3.max(r.vals, (v) => v || 0) : d3.sum(r.vals, (v) => v || 0))) || 1;
    const y = d3.scaleLinear().domain([0, max * 1.05]).range([H - bot, top]);
    const yt = y.ticks(4);
    const ml = 12 + d3.max(yt, (t) => String(fmt(t)).length) * 6.2, mr = 8;
    const x = d3.scaleBand().domain(o.rows.map((r) => +r.x)).range([ml, W - mr]).padding(0.22);
    const svg = d3.select(box).append("svg").attr("width", W).attr("height", H).attr("role", "img").attr("aria-label", o.label || "Graphique");
    svg.append("g").selectAll("line").data(yt).join("line").attr("x1", ml).attr("x2", W - mr).attr("y1", (d) => y(d)).attr("y2", (d) => y(d)).style("stroke", "var(--cds-chart-grid)");
    svg.append("g").attr("class", "ad-axis").selectAll("text").data(yt).join("text").attr("x", ml - 6).attr("y", (d) => y(d)).attr("dy", "0.32em").attr("text-anchor", "end").text((d) => fmt(d));
    const xt = thin(o.rows.map((r) => r.x), W - ml, 58);
    svg.append("g").attr("class", "ad-axis").selectAll("text").data(xt).join("text").attr("x", (d) => x(+d) + x.bandwidth() / 2).attr("y", H - 7).attr("text-anchor", "middle").text((d) => (o.xFmt || A.fDay)(d));
    const bw = x.bandwidth();
    for (const r of o.rows) {
      let acc = 0;
      r.vals.forEach((v, i) => {
        if (v === null || v === undefined || !(v > 0)) return;
        const inset = o.overlay && i > 0 ? bw * 0.22 : 0;
        const y1 = o.overlay ? y(v) : y(acc + v), h = o.overlay ? y(0) - y(v) : y(acc) - y(acc + v);
        svg.append("rect").attr("x", x(+r.x) + inset).attr("width", Math.max(1, bw - 2 * inset)).attr("y", y1).attr("height", Math.max(0, h)).style("fill", o.colors[i]);
        if (!o.overlay) acc += v;
      });
    }
    const tip = tipFor(box);
    svg.on("pointermove", (ev) => {
      const [mx] = d3.pointer(ev);
      const r = o.rows.find((q) => mx >= x(+q.x) - 1 && mx <= x(+q.x) + bw + 1);
      if (!r) return tip.hide();
      tip.show(x(+r.x), top + 30, [(o.tipTitle || ((d) => "Semaine du " + A.fDate(d)))(r.x)].concat(r.vals.map((v, i) => o.names[i] + " : " + (v === null || v === undefined ? "—" : fmt(v)))).concat(r.note || []));
    }).on("pointerleave", () => tip.hide());
  };

  // Petite ligne de la semaine : pts = [{dow, score}]
  A.spark = (pts, tone) => {
    const W = 112, H = 30, ns = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("width", W); svg.setAttribute("height", H); svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "img"); svg.setAttribute("aria-label", "Indice d'exécution jour par jour");
    const x = (d) => 6 + d * ((W - 12) / 6), y = (s) => 4 + (100 - Math.max(0, Math.min(100, s))) * ((H - 8) / 100);
    const g = d3.select(svg);
    g.append("line").attr("x1", 4).attr("x2", W - 4).attr("y1", y(100)).attr("y2", y(100)).style("stroke", "var(--cds-chart-grid)");
    for (let d = 0; d < 7; d++) g.append("line").attr("x1", x(d)).attr("x2", x(d)).attr("y1", H - 3).attr("y2", H - 1).style("stroke", "var(--cds-chart-axis)");
    const ok = pts.filter((p) => p.score !== null && p.score !== undefined && p.score !== "");
    if (ok.length) {
      g.append("path").attr("d", d3.area().x((p) => x(+p.dow)).y0(H - 3).y1((p) => y(+p.score))(ok)).style("fill", A.toneColor(tone)).style("opacity", 0.16);
      g.append("path").attr("d", d3.line().x((p) => x(+p.dow)).y((p) => y(+p.score))(ok)).attr("fill", "none").style("stroke", A.toneColor(tone)).style("stroke-width", 2).style("stroke-linejoin", "round");
      const last = ok[ok.length - 1];
      g.append("circle").attr("cx", x(+last.dow)).attr("cy", y(+last.score)).attr("r", 3).style("fill", A.toneColor(tone));
    }
    return svg;
  };
})();
