(function () {
  const A = window.AD, h = A.h;

  const go = (view) => { dash.setParams(view === "accueil" ? {view, athlete: ""} : {view}); dash.setLink(view); window.scrollTo(0, 0); };
  document.querySelectorAll("[data-nav]").forEach((b) => b.addEventListener("click", () => go(b.dataset.nav)));
  const rf = document.getElementById("ad-refresh");
  if (rf) rf.addEventListener("click", () => { rf.textContent = "Actualisation…"; rf.disabled = true; window.location.reload(); });
  document.querySelectorAll("select[data-param]").forEach((s) => s.addEventListener("change", () => dash.setParams({[s.dataset.param]: s.value})));
  // Commentaires des rubriques : masqués, ouverts par le « i » en face du titre
  document.querySelectorAll("[data-info]").forEach((b) => b.addEventListener("click", () => {
    const open = b.getAttribute("aria-expanded") !== "true";
    b.setAttribute("aria-expanded", String(open));
    document.querySelectorAll("[id='" + b.dataset.info + "']").forEach((e) => { e.hidden = !open; });
  }));
  dash.onData(() => {
    const p = dash.params();
    const view = p.view === "gerer" ? "gerer" : p.athlete ? "fiche" : "accueil";
    document.querySelectorAll("[data-view]").forEach((s) => { s.hidden = s.dataset.view !== view; });
    document.querySelectorAll("[data-nav]").forEach((b) => b.classList.toggle("is-on", b.dataset.nav === view));
    document.querySelectorAll("select[data-param]").forEach((s) => { const v = p[s.dataset.param]; if (document.activeElement !== s && v !== null && v !== undefined) s.value = v; });
  });

  const today = () => { const d = new Date(); return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()); };
  const inDays = (s) => Math.round((+A.date(s) - today()) / 864e5);
  const jminus = (n) => (n === 0 ? "Jour J" : n > 0 ? "J-" + n : "J+" + -n);
  const confTone = (c) => (c === null || c === undefined || c === "" ? "none" : c >= 75 ? "ok" : c >= 50 ? "warn" : "bad");
  A.jminus = jminus; A.confTone = confTone; A.inDays = inDays;
  const nameBtn = (a, text) => { const b = h("button", {type: "button", class: "ad-namebtn", text}); b.addEventListener("click", () => A.open(a)); return b; };
  A.nameBtn = nameBtn;
  // Liens en logos : TrainingPeaks (image), WhatsApp (pictogramme), Triathlon Lab (pastille TL)
  const WA_D = "M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z";
  A.ico = (href, kind, title) => {
    const a = h("a", {href, target: "_blank", rel: "noopener", class: "ad-ico", title, "aria-label": title});
    Object.assign(a.style, {display: "inline-flex", width: "30px", height: "30px", borderRadius: "8px", alignItems: "center", justifyContent: "center", overflow: "hidden", verticalAlign: "middle", marginRight: "6px", textDecoration: "none", flex: "none"});
    if (kind === "tp") { const im = h("img", {src: "assets/dash/tp.png", alt: "", width: "30", height: "30"}); im.style.display = "block"; a.append(im); }
    else if (kind === "wa") {
      a.style.background = "#25D366";
      const ns = "http://www.w3.org/2000/svg", svg = document.createElementNS(ns, "svg"), pth = document.createElementNS(ns, "path");
      svg.setAttribute("viewBox", "0 0 24 24"); svg.setAttribute("width", "21"); svg.setAttribute("height", "21"); svg.setAttribute("aria-hidden", "true");
      pth.setAttribute("d", WA_D); pth.setAttribute("fill", "#fff"); svg.append(pth); a.append(svg);
    } else {
      const im = h("img", {src: kind === "cl" ? "assets/dash/claude.png" : "assets/dash/tl.png", alt: "", width: "30", height: "30"}); im.style.display = "block"; a.append(im);
    }
    return a;
  };
  A.cl = (v) => { v = String(v || "").trim(); return /^https:\/\/claude\.ai\/\S+$/.test(v) ? v : null; };
  A.icons = (r, wa, cl) => [
    /^https:\/\//.test(r.tp || "") ? A.ico(r.tp, "tp", "Ouvrir dans TrainingPeaks") : null,
    wa ? A.ico(wa, "wa", "Conversation WhatsApp") : null,
    /^https:\/\/triathlon-lab\.app\//.test(r.tl || "") ? A.ico(r.tl, "tl", r.tl_kind === "profil" ? "Profil Triathlon Lab" : "Triathlon Lab : plusieurs homonymes, ouvrir la recherche") : null,
    cl ? A.ico(cl, "cl", "Conversation Claude") : null];
  const DISTS = ["5 km", "10 km", "Semi-marathon", "Marathon", "S", "M", "Half / 70.3", "Ironman"];
  const distOf = (d, r) => { const m = d && d.dists ? d.dists[String(r.eid)] : undefined; return String(m !== undefined && m !== null ? m : r.dist || "").trim(); };

  dash.draw("salut", (el) => { const t = new Date().getHours(); el.textContent = t >= 18 || t < 5 ? "Bonsoir" : "Bonjour"; });
  dash.draw("reacteur", (el) => {
    if (!A.ready(el, ["athletes", "days"])) return;
    const wk = dash.params().sem === "prev" ? "prev" : "cur", days = A.by("days");
    A.reactor(el, A.visible().map((r) => {
      const s = (days.get(+r.a) || []).filter((x) => x.wk === wk && x.score !== null && x.score !== undefined && x.score !== "").sort((x, y) => x.dow - y.dow);
      return {a: r.a, name: r.name, score: s.length ? +s[s.length - 1].score : null};
    }));
  });
  dash.draw("n-athletes", (el) => { if (A.ready(el, ["athletes"])) el.textContent = A.visible().length; });
  dash.draw("n-retest", (el) => { if (A.ready(el, ["athletes"])) el.textContent = A.visible().filter((r) => r.retest).length; });
  dash.draw("n-alertes", (el) => {
    if (!A.ready(el, ["athletes", "alerts"])) return;
    const vis = new Set(A.visible().map((r) => +r.a));
    el.textContent = A.rows("alerts").filter((r) => vis.has(+r.a) && +r.level === 3).length;
  });

  dash.draw("signaler", (el) => {
    if (!A.ready(el, ["athletes", "alerts"])) return;
    const names = new Map(A.rows("athletes").map((r) => [String(r.a), r.name]));
    const vis = new Set(A.visible().map((r) => +r.a));
    const items = A.rows("alerts").filter((r) => vis.has(+r.a) && r.kind !== "Test").map((r) => ({level: +r.level, kind: r.kind, a: +r.a, who: r.athlete, text: r.text, n: r.date ? inDays(r.date) : 99}));
    for (const r of A.rows("dates")) {
      if (!r.date) continue;
      const n = inDays(r.date);
      if (n < 0 || n > 30) continue;
      items.push({level: 1, kind: "Date", a: r.a ? +r.a : null, who: r.a ? names.get(String(r.a)) : null, text: String(r.label || "") + (n === 0 ? " — aujourd'hui" : " — dans " + n + " j"), n});
    }
    items.sort((x, y) => y.level - x.level || x.n - y.n);
    if (!items.length) return el.replaceChildren(h("p", {class: "ad-empty", text: "Rien à signaler pour le moment."}));
    el.replaceChildren(...items.map((it) => h("div", {class: "ad-alert"},
      h("span", {class: "ad-chip ad-tone-" + (it.level === 3 ? "bad" : it.level === 2 ? "warn" : "info"), text: it.kind}),
      it.a && it.who ? nameBtn(it.a, it.who) : null,
      h("span", {text: it.text}))));
  });

  dash.draw("liste", (el) => {
    if (!A.ready(el, ["athletes", "days"])) return;
    const p = dash.params(), wk = p.sem === "prev" ? "prev" : "cur", prefs = A.prefs(), days = A.by("days");
    const rows = A.visible().map((r) => {
      const d = (days.get(+r.a) || []).filter((x) => x.wk === wk).sort((x, y) => x.dow - y.dow);
      const scored = d.filter((x) => x.score !== null && x.score !== undefined && x.score !== "");
      return {r, d, score: scored.length ? +scored[scored.length - 1].score : null};
    });
    const last = (v) => (v === null || v === undefined || v === "" ? Infinity : +v);
    if (p.tri === "exec") rows.sort((x, y) => last(x.score) - last(y.score));
    else if (p.tri === "course") rows.sort((x, y) => last(x.r.race_in) - last(y.r.race_in));
    else if (p.tri === "conf") rows.sort((x, y) => last(x.r.conf) - last(y.r.conf));
    if (!rows.length) return el.replaceChildren(h("p", {class: "ad-empty", text: "Aucun athlète affiché. Ouvrez Gérer pour en afficher."}));
    el.replaceChildren(...rows.map(({r, d, score}) => {
      const tone = A.tone(score);
      const sum = (k) => d3.sum(d, (x) => +x[k] || 0);
      const pf = prefs.get(String(r.a)) || {}, wa = A.wa(pf.wa);
      const age = r.last_act_age;
      return h("div", {class: "ad-row ad-edge-" + tone},
        h("div", {class: "ad-cell ad-name"}, A.face(r), h("div", {class: "ad-namebox"}, nameBtn(r.a, r.name),
          h("div", {class: "ad-sub", text: r.phase + (age === null || age === undefined ? "" : age === 0 ? " · séance aujourd'hui" : " · dernière séance il y a " + age + " j")}))),
        h("div", {class: "ad-cell ad-exec"}, A.spark(d, tone), h("span", {class: "ad-score ad-tone-" + tone, text: score === null ? "—" : score})),
        h("div", {class: "ad-cell"}, h("div", {text: A.n(sum("tss_a")) + " / " + A.n(sum("tss_p")) + " TSS"}), h("div", {class: "ad-sub", text: A.hours(sum("h_a")) + " / " + A.hours(sum("h_p"))}), A.meter(sum("tss_a"), sum("tss_p"))),
        h("div", {class: "ad-cell"}, h("div", {text: "CTL " + A.n(r.ctl) + " · TSB " + A.signed(r.tsb)}),
          r.hrv_status ? h("div", {class: "ad-sub" + (r.hrv_status === "basse" ? " ad-tone-bad" : ""), text: "HRV " + r.hrv_status + " (" + A.n(r.hrv7) + ")"}) : null),
        h("div", {class: "ad-cell"}, h("span", {class: "ad-chip ad-tone-" + confTone(r.conf), text: r.conf === null || r.conf === undefined ? "—" : r.conf + " %"}),
          h("div", {class: "ad-sub", text: r.retest ? "À remettre en question : " + r.retest : r.undef ? "À définir : " + r.undef : "Cohérent avec l'entraînement"})),
        r.race ? h("div", {class: "ad-cell"}, h("div", null, h("b", {class: "ad-count", text: jminus(+r.race_in)}), " ", h("span", {class: "ad-prio", text: r.race_prio}), " ", h("span", {text: r.race})),
          r.race2 ? h("div", {class: "ad-sub", text: "Avant : " + r.race2 + " · " + jminus(+r.race2_in)}) : null) : h("div", {class: "ad-cell ad-sub", text: "Pas de course prévue"}),
        h("div", {class: "ad-cell ad-links"}, A.icons(r, wa, A.cl(pf.cl))));
    }));
  });

  const merges = () => new Map(A.rows("merges").map((r) => [String(r.id), r]));
  const topName = (g) => { const c = d3.rollups(g, (v) => v.length, (x) => x.name).sort((a, b) => b[1] - a[1] || b[0].length - a[0].length); return c.length ? c[0][0] : ""; };
  // Courses ressemblantes (même date à un jour près, mots en commun) : fusion proposée, décision enregistrée sur la page
  dash.draw("fusions", (el) => {
    if (!A.ready(el, ["events", "athletes"])) return;
    const vis = new Set(A.visible().map((r) => +r.a)), dec = merges();
    const ev = A.rows("events").filter((r) => vis.has(+r.a) && inDays(r.date) >= 0 && r.sid);
    const items = d3.groups(ev, (r) => String(r.sid)).filter(([, g]) => new Set(g.map((x) => x.gid)).size > 1).map(([sid, g]) => {
      const d = dec.get(sid), names = [...new Set(g.map((x) => x.name.trim()))];
      const head = h("div", null, h("b", {text: A.fDate(A.date(d3.min(g, (x) => x.date)))}), " · ", names.map((n) => "« " + n + " »").join(", "), " · " + new Set(g.map((x) => +x.a)).size + (new Set(g.map((x) => +x.a)).size > 1 ? " athlètes" : " athlète"));
      if (d && d.decision === "merge") {
        const undo = h("button", {type: "button", class: "ad-btn ad-btn-sm", text: "Annuler la fusion"});
        undo.addEventListener("click", () => save((db) => db.doc("data/coach/merges/" + sid).delete()));
        const per = d3.rollups(g, (v) => v.length, (x) => distOf(d, x) || "distance non précisée").map(([k, n]) => k + " (" + n + ")").join(", ");
        return h("div", {class: "ad-merge"}, head, h("div", {class: "ad-controls"}, h("span", {class: "ad-sub", text: "Fusionnées sous le titre « " + (d.name || topName(g)) + " », par distance : " + per}), undo));
      }
      if (d && d.decision === "split") return null;
      // même lieu, même date : une distance par athlète, puis regroupement par distance
      const dl = h("datalist", {id: "ad-dl-" + sid}, [...new Set(g.map((x) => x.dist).filter(Boolean).concat(DISTS))].map((v) => h("option", {value: v})));
      const lines = g.map((x) => {
        const di = h("input", {type: "text", class: "ad-input", value: x.dist || "", list: "ad-dl-" + sid, placeholder: "Distance", "aria-label": "Distance pour " + x.athlete});
        di.dataset.eid = String(x.eid);
        di.style.maxWidth = "150px";
        return h("div", {class: "ad-controls"}, h("span", {text: x.athlete + " · « " + x.name.trim() + " »"}), di);
      });
      const inp = h("input", {type: "text", class: "ad-input", value: topName(g).replace(/\s*\b\d+([.,]\d+)?\s*k(m)?\b\s*/i, " ").trim() || topName(g), "aria-label": "Titre commun de la course"});
      const yes = h("button", {type: "button", class: "ad-btn ad-btn-sm", text: "Fusionner par distance"}), no = h("button", {type: "button", class: "ad-btn ad-btn-sm", text: "Garder séparées"});
      yes.addEventListener("click", () => {
        const dists = {};
        lines.forEach((l) => { const di = l.querySelector("input"); dists[di.dataset.eid] = di.value.trim(); });
        save((db) => db.doc("data/coach/merges/" + sid).set({decision: "merge", name: inp.value.trim() || topName(g), dists, tp: "à uniformiser"}));
      });
      no.addEventListener("click", () => save((db) => db.doc("data/coach/merges/" + sid).set({decision: "split"})));
      return h("div", {class: "ad-merge"}, head, h("p", {class: "ad-sub", text: "Même lieu, même date. Indiquez la distance de chacun : les athlètes sont regroupés par distance sous un titre commun."}), dl, lines,
        h("div", {class: "ad-controls"}, h("span", {class: "ad-sub", text: "Titre commun :"}), inp, yes, no));
    }).filter(Boolean);
    el.replaceChildren(...(items.length ? [h("h3", {class: "ad-h3", text: "Courses qui se ressemblent"}), ...items] : []));
  });
  dash.draw("courses-accueil", (el) => {
    if (!A.ready(el, ["events", "athletes"])) return;
    const vis = new Set(A.visible().map((r) => +r.a));
    const ev = A.rows("events").filter((r) => vis.has(+r.a) && inDays(r.date) >= 0);
    const dec = merges();
    const merged = (r) => r.sid && (dec.get(String(r.sid)) || {}).decision === "merge";
    const dOf = (r) => distOf(dec.get(String(r.sid)), r);
    const groups = d3.groups(ev, (r) => (merged(r) ? r.sid + "|" + dOf(r).toLowerCase() : r.gid || r.date + "|" + r.name)).slice(0, 20);
    el.replaceChildren(...groups.map(([, g]) => {
      const r = g[0], when = d3.min(g, (x) => x.date);
      const title = merged(r) ? (dec.get(String(r.sid)).name || topName(g)) + (dOf(r) ? " · " + dOf(r) : "") : r.gname || r.name;
      const site = (g.find((x) => /^https:\/\//.test(x.url || "")) || {}).url;
      return h("tr", null,
        h("td", {class: "ad-nowrap", text: A.fDate(A.date(when))}), h("td", {class: "ad-nowrap"}, h("b", {text: jminus(inDays(when))})),
        h("td", null, h("b", null, site ? A.link(site, title) : title), g.length > 1 ? h("div", {class: "ad-sub", text: g.length + " athlètes sur cette course"}) : null),
        h("td", null, h("div", {class: "ad-chips"}, g.map((x) => h("span", {class: "ad-who"}, nameBtn(x.a, x.athlete), " ", h("span", {class: "ad-prio", text: x.prio}))))));
    }));
  });

  // ----- Gérer : affichage des athlètes, WhatsApp, dates importantes (enregistré sur la page)
  let dbp = null;
  async function save(fn) {
    let ok = true;
    try { dbp = dbp || claude.use("db"); const db = await dbp; if (!db) throw new Error("db"); await fn(db); } catch (e) { ok = false; }
    document.querySelectorAll(".ad-unsaved").forEach((p) => { p.hidden = ok; });
  }
  dash.draw("gerer-liste", (el) => {
    if (!A.ready(el, ["athletes"])) return;
    const prefs = A.prefs();
    const tr = d3.select(el).selectAll("tr").data(A.rows("athletes"), (r) => r.a);
    tr.exit().remove();
    const en = tr.enter().append("tr");
    en.append("td").attr("class", "ad-gn");
    en.append("td").append("input").attr("type", "checkbox").attr("aria-label", "Afficher dans l'accueil");
    en.append("td").append("input").attr("type", "text").attr("class", "ad-input").attr("placeholder", "+33 6 12 34 56 78").attr("aria-label", "Numéro ou lien WhatsApp");
    en.append("td").append("input").attr("type", "url").attr("class", "ad-input").attr("placeholder", "https://claude.ai/chat/…").attr("aria-label", "Lien de la conversation Claude");
    en.append("td").attr("class", "ad-sub ad-gp");
    en.merge(tr).each(function (r) {
      const pf = prefs.get(String(r.a)) || {};
      const [cb, wa, cl] = this.querySelectorAll("input");
      if (document.activeElement !== cl) cl.value = pf.cl || "";
      cl.onchange = () => save((db) => db.doc("data/coach/athletes/" + r.a).set({hidden: !cb.checked, wa: wa.value.trim(), cl: cl.value.trim()}));
      this.querySelector(".ad-gn").textContent = r.name;
      this.querySelector(".ad-gp").textContent = r.sensors || "";
      if (document.activeElement !== cb) cb.checked = !pf.hidden;
      if (document.activeElement !== wa) wa.value = pf.wa || "";
      const commit = () => save((db) => db.doc("data/coach/athletes/" + r.a).set({hidden: !cb.checked, wa: wa.value.trim(), cl: cl.value.trim()}));
      cb.onchange = commit; wa.onchange = commit;
    });
  });
  dash.draw("dates-athlete", (sel) => {
    const keep = sel.value;
    sel.replaceChildren(new Option("Tous les athlètes", ""), ...A.rows("athletes").map((r) => new Option(r.name, String(r.a))));
    sel.value = keep || "";
  });
  document.querySelectorAll("form.ad-date-form").forEach((f) => f.addEventListener("submit", (ev) => {
    ev.preventDefault();
    const q = (s) => f.querySelector(s);
    const date = q("[name=quand]").value, label = q("[name=quoi]").value.trim(), a = q("select").value;
    if (!date || !label) return;
    save((db) => db.collection("data/coach/dates").add({date, label, a})).then(() => { q("[name=quand]").value = ""; q("[name=quoi]").value = ""; });
  }));
  dash.draw("dates-liste", (el) => {
    const names = new Map(A.rows("athletes").map((r) => [String(r.a), r.name]));
    const rows = A.rows("dates").filter((r) => r.date).sort((x, y) => String(x.date).localeCompare(String(y.date)));
    el.replaceChildren(...rows.map((r) => {
      const b = h("button", {type: "button", class: "ad-btn ad-btn-sm", text: "Supprimer"});
      b.addEventListener("click", () => save((db) => db.doc("data/coach/dates/" + r.id).delete()));
      return h("li", null, h("span", {text: A.fDate(A.date(r.date)) + " — " + String(r.label || "") + (r.a && names.get(String(r.a)) ? " (" + names.get(String(r.a)) + ")" : "")}), " ", b);
    }));
  });
})();
