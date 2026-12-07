/* Tableau de bord athlètes : remplace, sur le site, le moteur de la page d'origine.
   Fournit `dash` (données, paramètres, dessins) et `claude.use("db")` (enregistrement des réglages du coach)
   aux fichiers lib.js, home.js et fiche.js, repris tels quels. Les données viennent de dashboard.php?d=… après connexion. */
(function () {
  const CFG = window.DASH_CFG || {};
  const PER = new Set(["confidence", "profile", "trends", "intensity", "weeks", "daily", "records"]);   // chargés athlète par athlète
  const KEEP = ["view", "athlete"];                                                                    // paramètres gardés dans l'adresse
  const cache = new Map(), draws = new Map(), listeners = [];
  let params = {}, pending = false;

  function readUrl() {
    const p = {};
    for (const [k, v] of new URLSearchParams(location.search)) if (KEEP.includes(k)) p[k] = v;
    return p;
  }
  function force(p) { if (CFG.role !== "coach") { p.athlete = String(CFG.athlete || ""); p.view = "fiche"; } return p; }
  params = force(readUrl());

  const key = (id) => (PER.has(id) ? id + "|" + (params.athlete || "") : id);
  const url = (id, a) => "dashboard.php?d=" + encodeURIComponent(id) + (PER.has(id) ? "&a=" + encodeURIComponent(a) : "");
  function get(id, a) {
    return fetch(url(id, a), {credentials: "same-origin", headers: {Accept: "application/json"}}).then((r) => {
      if (r.status === 401) { location.reload(); throw new Error("session"); }
      if (!r.ok) throw new Error("http " + r.status);
      return r.json();
    });
  }
  const WAIT = {status: "loading", data: null};
  function data(id) {
    if (PER.has(id) && !params.athlete) return WAIT;
    const k = key(id);
    let st = cache.get(k);
    if (st) return st;
    st = {status: "loading", data: null};
    cache.set(k, st);
    get(id, params.athlete).then((d) => { st.status = "ok"; st.data = Array.isArray(d) ? d : []; schedule(); }, () => { st.status = "error"; schedule(); });
    return st;
  }
  // après un enregistrement : relit le jeu sans repasser par l'état « chargement » (pas de clignotement)
  function reload(id) {
    const st = cache.get(id);
    if (!st) return Promise.resolve();
    return get(id).then((d) => { st.status = "ok"; st.data = Array.isArray(d) ? d : []; schedule(); }, () => {});
  }

  function render() {
    pending = false;
    for (const f of listeners) { try { f(); } catch (e) { console.error(e); } }
    document.querySelectorAll("[data-draw]").forEach((el) => {
      if (el.closest("[data-view][hidden]")) return;
      const f = draws.get(el.dataset.draw);
      if (!f) return;
      try { f(el); } catch (e) { console.error("dessin " + el.dataset.draw, e); }
    });
  }
  // requestAnimationFrame ne tourne pas dans un onglet en arrière-plan : un minuteur prend le relais
  function schedule() {
    if (pending) return;
    pending = true;
    const run = () => { if (pending) render(); };
    requestAnimationFrame(run);
    setTimeout(run, 80);
  }

  window.dash = {
    colors: ["#1f5f8b", "#b0533f", "#7b8a5e", "#5d8fa8", "#8a6fa8", "#c08a2e"],
    data,
    params: () => Object.assign({}, params),
    setParams(p) {
      const before = KEEP.map((k) => params[k] || "").join("|");
      params = force(Object.assign({}, params, p));
      for (const k in params) if (params[k] === "" || params[k] === null || params[k] === undefined) delete params[k];
      if (KEEP.map((k) => params[k] || "").join("|") !== before) {
        const q = new URLSearchParams();
        for (const k of KEEP) if (params[k] && CFG.role === "coach") q.set(k, params[k]);
        history.pushState(null, "", location.pathname + (q.toString() ? "?" + q : ""));
      }
      schedule();
    },
    setLink() {},
    onData(f) { listeners.push(f); schedule(); },
    draw(name, f) { draws.set(name, f); schedule(); }
  };
  window.addEventListener("popstate", () => { const keep = Object.assign({}, params); for (const k of KEEP) delete keep[k]; params = force(Object.assign(keep, readUrl())); schedule(); });
  let rt = null;
  window.addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(schedule, 150); });

  // Réglages du coach : mêmes appels que sur la page d'origine, enregistrés par le site
  function post(op, path, body) {
    return fetch("dashboard.php?api=save", {method: "POST", credentials: "same-origin", headers: {"Content-Type": "application/json", "X-Dash-Csrf": CFG.csrf || ""}, body: JSON.stringify({op, path, data: body || {}})})
      .then((r) => { if (!r.ok) throw new Error("http " + r.status); return r.json(); })
      .then((j) => { if (!j.ok) throw new Error("refus"); const id = path.indexOf("/merges") > 0 ? "merges" : path.indexOf("/dates") > 0 ? "dates" : "prefs"; return reload(id); });
  }
  const db = {
    doc: (path) => ({set: (d) => post("set", path, d), delete: () => post("delete", path)}),
    collection: (path) => ({add: (d) => post("add", path, d)})
  };
  window.claude = {use: (what) => Promise.resolve(what === "db" && CFG.role === "coach" ? db : null)};
})();
