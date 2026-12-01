// EHRDyn website: static page. Reads data/*.json (aggregate camera-ready results), data/site.json (links, citation)
// and data/copy.json (page text, written separately).
(function () {
  "use strict";
  const state = { tab: "controlled", heatFamily: "controlled", allControlled: false, allFitted: false };
  let copy = {}, site = {}, board = [], perTask = [], ope = [], main = [], settings = [];

  const $ = (sel, root = document) => root.querySelector(sel);
  const el = (tag, attrs = {}, text) => {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  };
  const svgEl = (tag, attrs = {}, text) => {
    const node = document.createElementNS("http://www.w3.org/2000/svg", tag);
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
    if (text !== undefined) node.textContent = text;
    return node;
  };
  const fmt = (x, d = 3) => (x === null || x === undefined || Number.isNaN(x) ? "—" : Number(x).toFixed(d));
  const signed = (x) => (Math.abs(x) < 5e-4 ? "0.000" : (x > 0 ? "+" : "−") + Math.abs(x).toFixed(3));
  const interval = (lo, hi) => `[${signed(lo)}, ${signed(hi)}]`;
  const nmaeFmt = (x) => (Math.abs(x) >= 1000 ? Number(x).toExponential(1).replace("e+", "e") : Number(x).toFixed(3));
  const setText = (id, key) => { const n = document.getElementById(id); if (n) n.textContent = copy[key] || ""; };

  // Display names: the shared four-step planner is named once in the group heading, not on every row.
  const SHORT = {
    "Persistence + planner": "Persistence", "HGB residual + planner": "HGB residual",
    "Deterministic GRU-D + planner": "Deterministic GRU-D", "Causal Transformer + planner": "Causal Transformer",
    "Categorical RSSM + planner": "Categorical RSSM", "Single Gaussian + planner": "Single-Gaussian GRU-D",
    "Gaussian ensemble + planner": "Gaussian ensemble",
  };
  const short = (m) => SHORT[m] || m;
  const GROUP_OF = { "Fixed control": "fixed", "Model-free": "modelfree", "Latent imagination": "latent",
    "Transition model + planner": "model" };
  const groupOf = (r) => (r.method === "Persistence + planner" ? "baseline" : GROUP_OF[r.family]);
  const GROUP_ORDER = ["reference", "baseline", "model", "modelfree", "latent", "fixed"];
  const COLOR = { reference: "var(--ref)", baseline: "var(--baseline)", model: "var(--accent)",
    modelfree: "var(--modelfree)", latent: "var(--modelfree)", fixed: "var(--muted-mark)" };

  // ---------- masthead, findings, static sections ----------
  function fillStatic() {
    $("#eyebrow").textContent = site.eyebrow || "";
    setText("tagline", "tagline");
    $("#authors").textContent = (site.authors || []).join(", ") + (site.affiliation ? " · " + site.affiliation : "");
    $("#actions").replaceChildren(...(site.links || []).map((l) => {
      const label = l.key === "paper" ? copy.paper_pending : l.label;
      if (!l.href) return el("span", { class: "action pending", "aria-disabled": "true" }, label);
      const external = /^https?:/.test(l.href);
      const a = el("a", { class: "action" + (l.key === "code" ? " primary" : ""), href: l.href }, label);
      if (external) { a.setAttribute("target", "_blank"); a.setAttribute("rel", "noopener"); }
      return a;
    }));
    $("#findings").replaceChildren(...(copy.findings || []).map((f) => {
      const card = el("article", { class: "finding" });
      card.append(el("h3", {}, f.label), el("p", { class: "finding-value" }, f.value), el("p", { class: "finding-detail" }, f.detail));
      return card;
    }));
    for (const [id, key] of [["leaderboard-heading", "leaderboard_heading"], ["leaderboard-intro", "leaderboard_intro"],
      ["controlled-note", "controlled_note"], ["fitted-note", "fitted_note"], ["per-task-note", "per_task_note"],
      ["ope-note", "ope_note"], ["ope-fitted-title", "ope_fitted_title"], ["ope-controlled-title", "ope_controlled_title"],
      ["scale-low", "scale_low"], ["scale-high", "scale_high"], ["howto-summary", "howto_summary"],
      ["tasks-heading", "tasks_heading"], ["tasks-intro", "tasks_intro"], ["use-heading", "use_heading"],
      ["use-intro", "use_intro"], ["use-credentialed", "use_credentialed_note"], ["submit-heading", "submit_heading"],
      ["submit-text", "submit_text"], ["caveats-heading", "caveats_heading"], ["cite-heading", "cite_heading"],
      ["copy-bib", "copy_label"], ["footer", "footer"]]) setText(id, key);
    setText("why-heading", "why_heading"); setText("why-text", "why_text"); setText("access-note", "access_note");
    setText("audience-heading", "audience_heading");
    $("#audience").replaceChildren(...(copy.audience || []).flatMap((a) => [el("dt", {}, a.who), el("dd", {}, a.use)]));
    for (const t of ["controlled", "fitted", "per_task", "ope"]) setText("tab-" + t, "tab_" + t);
    $("#heat-controlled").textContent = copy.tab_controlled || "";
    $("#heat-fitted").textContent = copy.tab_fitted || "";
    $("#reading-guide").replaceChildren(...(copy.reading_guide || []).map((t) => el("li", {}, t)));
    setText("robustness-heading", "robustness_heading"); setText("robustness-text", "robustness_text");
    $("#ope-tips").replaceChildren(...["nmae", "cov90", "spearman", "pairwise"].flatMap((k) => [el("dt", {}, copy["col_" + k]), el("dd", {}, copy["tip_" + k])]));
    $("#how-to-read").replaceChildren(...(copy.how_to_read || []).map((t) => el("li", {}, t)));
    $("#caveats").replaceChildren(...(copy.caveats || []).map((t) => el("li", {}, t)));
    $("#bibtex").textContent = site.bibtex || "";

    $("#settings").replaceChildren(...settings.map((s) => {
      const key = s.setting === "standard" ? "standard" : "stronger";
      const card = el("article", { class: "setting " + (s.methods_above_zero > 0 ? "pos" : "neutral") });
      card.append(el("h3", {}, copy[`setting_${key}_title`]),
        el("p", { class: "setting-value" }, `${signed(s.gain)} ${interval(s.lo, s.hi)}`),
        el("p", {}, copy[`setting_${key}_text`]));
      return card;
    }));

    const tasks = copy.tasks || [];
    $("#task-grid").replaceChildren(...tasks.map((t, i) => {
      const scale = (site.task_scale || [])[i] || {};
      const card = el("article", { class: "task" });
      const dl = el("dl");
      dl.append(el("dt", {}, copy.task_action_label), el("dd", {}, t.action),
        el("dt", {}, copy.task_reward_label), el("dd", {}, t.reward),
        el("dt", {}, copy.task_scale_label),
        el("dd", { class: "data" }, `${scale.subjects} / ${scale.episodes} / ${scale.decisions}`));
      card.append(el("h3", {}, t.name), dl);
      return card;
    }));

    $("#use-steps").replaceChildren(...(site.steps || []).map((s) => {
      const li = el("li");
      const block = el("div", { class: "code-block" });
      const pre = el("pre"); pre.append(el("code", {}, s.code));
      block.append(pre);
      li.append(el("p", {}, copy[s.key]), block);
      return li;
    }));

    $("#copy-bib").addEventListener("click", () => {
      const done = () => { $("#copy-bib").textContent = copy.copied_label || ""; setTimeout(() => setText("copy-bib", "copy_label"), 1800); };
      const select = () => { const r = document.createRange(); r.selectNodeContents($("#bibtex")); const s = getSelection(); s.removeAllRanges(); s.addRange(r); };
      try {
        navigator.clipboard.writeText(site.bibtex).then(done, select);
      } catch (e) { select(); }
    });
  }

  // ---------- shared chart helpers ----------
  function niceStep(raw) {
    const p = Math.pow(10, Math.floor(Math.log10(raw)));
    const n = raw / p;
    return (n < 1.5 ? 1 : n < 3 ? 2 : n < 7 ? 5 : 10) * p;
  }
  function splitLabel(text, max) {
    if (text.length <= max) return [text];
    const words = text.split(" "); const lines = [""];
    for (const w of words) {
      const cur = lines[lines.length - 1];
      if (cur && (cur + " " + w).length > max) lines.push(w); else lines[lines.length - 1] = cur ? cur + " " + w : w;
    }
    return lines.slice(0, 2);
  }
  // rows: [{label, group, header?}] with points [{v, lo, hi, shape}]; returns svg
  function drawRows(fig, rows, domain, opts) {
    const width = Math.max(300, Math.round(fig.clientWidth || 720));
    const narrow = width < 560;
    const labelW = narrow ? Math.round(width * 0.36) : 210, right = narrow ? 10 : 24;
    const rowH = narrow ? 30 : 26, headH = 24, top = 30, bottom = 40;
    let y = top; const layout = [];
    for (const r of rows) {
      if (r.header) { layout.push({ ...r, y: y + headH - 8 }); y += headH; continue; }
      const h = rowH;
      layout.push({ ...r, y: y + h / 2 }); y += h;
    }
    const height = y + bottom;
    const [lo, hi] = domain;
    const x0 = labelW + 8, x1 = width - right;
    const sx = (v) => x0 + ((v - lo) / (hi - lo)) * (x1 - x0);
    const svg = svgEl("svg", { viewBox: `0 0 ${width} ${height}`, width, height, role: "img", "aria-label": copy.chart_axis_label || "" });
    if (opts.band) {
      const [b0, b1] = opts.band;
      const ys = layout.filter((r) => !r.header && (r.group === "model" || r.group === "baseline")).map((r) => r.y);
      if (ys.length) {
        const yb0 = Math.min(...ys) - rowH / 2 + 2, yb1 = Math.max(...ys) + rowH / 2 - 2;
        svg.append(svgEl("rect", { x: sx(b0), y: yb0, width: Math.max(2, sx(b1) - sx(b0)), height: yb1 - yb0, class: "band" }));
        if (copy.band_label && !narrow) svg.append(svgEl("text", { x: sx(b1) + 6, y: yb1 - 4, class: "annot" }, copy.band_label));
      }
    }
    const step = niceStep((hi - lo) / (narrow ? 4 : 8));
    for (let t = Math.ceil(lo / step) * step; t <= hi + 1e-9; t += step) {
      const x = sx(t), zero = Math.abs(t) < 1e-9;
      svg.append(svgEl("line", { x1: x, x2: x, y1: top - 8, y2: height - bottom + 4, class: zero ? "zero" : "grid" }));
      svg.append(svgEl("text", { x, y: height - bottom + 18, "text-anchor": "middle", class: "tick" },
        zero ? "0" : (t > 0 ? "+" : "−") + Math.abs(t).toFixed(step < 0.1 ? 2 : 1)));
    }
    svg.append(svgEl("text", { x: (x0 + x1) / 2, y: height - 6, "text-anchor": "middle", class: "axis-label" }, copy.chart_axis_label || ""));
    if (opts.zeroLabel) svg.append(svgEl("text", { x: sx(0) + 4, y: top - 12, class: "annot" }, opts.zeroLabel));
    for (const r of layout) {
      if (r.header) { svg.append(svgEl("text", { x: 0, y: r.y, class: "group-label" }, r.label)); continue; }
      const lines = splitLabel(r.label, narrow ? 18 : 30).map((s) => [s, "row-label"]);
      const t = svgEl("text", { x: labelW, y: r.y + 4 - (lines.length - 1) * 6.5, "text-anchor": "end" });
      lines.forEach(([ln, cls], i) => t.append(svgEl("tspan", { x: labelW, dy: i ? "1.15em" : "0", class: cls }, ln)));
      svg.append(t);
      const color = r.color || COLOR[r.group];
      for (const p of r.points) {
        const yy = r.y + (p.dy || 0);
        if (p.lo !== undefined) svg.append(svgEl("line", { x1: sx(p.lo), x2: sx(p.hi), y1: yy, y2: yy, stroke: color, "stroke-width": 2, "stroke-linecap": "round" }));
        const cx = sx(p.v);
        if (p.shape === "tri") svg.append(svgEl("path", { d: `M${cx},${yy - 4.6} L${cx + 4.4},${yy + 3.2} L${cx - 4.4},${yy + 3.2} Z`, fill: color }));
        else if (p.shape === "sq") svg.append(svgEl("rect", { x: cx - 3.6, y: yy - 3.6, width: 7.2, height: 7.2, fill: color }));
        else if (p.shape === "open") svg.append(svgEl("circle", { cx, cy: yy, r: 4, fill: "var(--surface)", stroke: color, "stroke-width": 1.8 }));
        else svg.append(svgEl("circle", { cx, cy: yy, r: 4.2, fill: color }));
      }
    }
    if (opts.arrow) {
      const a = layout.find((r) => r.key === opts.arrow.from), b = layout.find((r) => r.key === opts.arrow.to);
      if (a && b) {
        const ya = a.y - rowH / 2 + 3;
        svg.append(svgEl("line", { x1: sx(opts.arrow.v0), x2: sx(opts.arrow.v1) - 6, y1: ya, y2: ya, class: "arrow", "marker-end": "url(#head)" }));
        const defs = svgEl("defs"); const m = svgEl("marker", { id: "head", viewBox: "0 0 10 10", refX: 8, refY: 5, markerWidth: 7, markerHeight: 7, orient: "auto" });
        m.append(svgEl("path", { d: "M0,0 L10,5 L0,10 Z", class: "arrow-head" })); defs.append(m); svg.prepend(defs);
        if (copy.gap_label && !narrow) svg.append(svgEl("text", { x: (sx(opts.arrow.v0) + sx(opts.arrow.v1)) / 2, y: ya - 5, "text-anchor": "middle", class: "annot" }, copy.gap_label));
      }
    }
    fig.replaceChildren(svg);
  }

  // ---------- controlled: headroom ladder + grouped table ----------
  const POPULAR = ["Dreamer V3", "Decision Transformer", "Discrete CQL", "Discrete IQL"];
  const popularRows = () => POPULAR.map((m) => board.find((r) => r.method === m)).filter(Boolean).sort((a, b) => b.controlled_diff - a.controlled_diff);
  function controlledRows() {
    const byGroup = (g) => main.filter((r) => r.group === g);
    const out = [];
    for (const g of ["reference", "baseline", "model", "modelfree"]) {
      const rs = byGroup(g); if (!rs.length) continue;
      if (g === "reference") rs.sort((a, b) => b.public - a.public);
      out.push({ header: true, label: copy["group_" + g] });
      for (const r of rs) {
        const desc = (copy.method_desc || {})[r.method];
        out.push({ key: r.method, label: r.method, desc, group: g, points: [{ v: r.public, shape: "dot" }] });
      }
    }
    out.push({ header: true, label: copy.group_popular });
    for (const r of popularRows()) out.push({ key: r.method, label: r.method, desc: (copy.method_desc || {})[r.method], group: "modelfree", points: [{ v: r.controlled_diff, shape: "dot" }] });
    return out;
  }
  function drawLadder() {
    const rows = controlledRows();
    const planners = main.filter((r) => r.group === "model" || r.group === "baseline");
    const vals = planners.map((r) => r.public);
    const persistence = main.find((r) => r.group === "baseline"), truth = main.find((r) => r.paper_name === "History-only planner");
    drawRows($("#ladder"), rows, [-0.5, 0.75], {
      band: [Math.min(...vals), Math.max(...vals)],
      arrow: persistence && truth ? { from: truth.method, to: truth.method, v0: persistence.public, v1: truth.public } : null,
      zeroLabel: copy.zero_label || "",
    });

  }
  function groupRow(g, span) {
    const tr = el("tr", { class: "group" });
    const th = el("th", { scope: "rowgroup", colspan: String(span) }, copy["group_" + g]);
    const d = (copy.group_desc || {})[g];
    if (d) th.append(el("span", { class: "group-desc" }, " · " + d));
    tr.append(th); return tr;
  }
  function methodCell(name) {
    const td = el("td", { class: "method" }, name);
    const d = (copy.method_desc || {})[name];
    if (d) td.append(el("span", { class: "method-desc" }, d));
    return td;
  }
  function drawControlledTable() {
    const head = el("tr");
    head.append(el("th", { scope: "col" }, copy.col_method), el("th", { scope: "col", class: "num" }, copy.col_public));
    $("#controlled-table thead").replaceChildren(head);
    const body = [];
    const shown = new Set(main.map((r) => r.site_key).filter(Boolean));
    for (const g of ["reference", "baseline", "model", "modelfree"]) {
      const rs = main.filter((r) => r.group === g).sort((a, b) => b.public - a.public);
      if (!rs.length) continue;
      body.push(groupRow(g, 2));
      for (const r of rs) { const tr = el("tr", { class: "g-" + g }); tr.append(methodCell(r.method), el("td", { class: "num" }, signed(r.public))); body.push(tr); }
    }
    body.push(groupRow("popular", 2));
    for (const r of popularRows()) { shown.add(r.method); const tr = el("tr", { class: "g-modelfree" }); tr.append(methodCell(r.method), el("td", { class: "num" }, signed(r.controlled_diff))); body.push(tr); }
    if (state.allControlled) {
      for (const g of ["modelfree", "latent", "fixed"]) {
        const rs = board.filter((r) => groupOf(r) === g && !shown.has(r.method)).sort((a, b) => b.controlled_diff - a.controlled_diff);
        if (!rs.length) continue;
        body.push(groupRow(g, 2));
        for (const r of rs) { const tr = el("tr", { class: "g-" + g }); tr.append(methodCell(short(r.method)), el("td", { class: "num" }, signed(r.controlled_diff))); body.push(tr); }
      }
    }
    $("#controlled-table tbody").replaceChildren(...body);
    const more = $("#controlled-more");
    more.textContent = state.allControlled ? copy.show_fewer : copy.show_all;
    more.setAttribute("aria-expanded", String(state.allControlled));

    const rh = el("tr");
    for (const [label, num] of [[copy.col_method, false], [copy.col_public, true], [copy.col_fresh, true], [copy.col_withheld, true]]) rh.append(el("th", { scope: "col", class: num ? "num" : "" }, label));
    $("#robust-table thead").replaceChildren(rh);
    const ci = (x) => (x ? `${signed(x[0])} ${interval(x[1], x[2])}` : "—");
    const rb = [];
    for (const g of ["reference", "baseline", "model"]) {
      const rs = main.filter((r) => r.group === g && r.fresh).sort((a, b) => b.public - a.public);
      if (!rs.length) continue;
      rb.push(groupRow(g, 4));
      for (const r of rs) { const tr = el("tr", { class: "g-" + g }); tr.append(el("td", { class: "method" }, r.method), el("td", { class: "num" }, signed(r.public)), el("td", { class: "num" }, ci(r.fresh)), el("td", { class: "num" }, ci(r.withheld))); rb.push(tr); }
    }
    $("#robust-table tbody").replaceChildren(...rb);
    setText("robust-legend", "legend_interval");
  }

  // ---------- fitted: forest plot + grouped table ----------
  function fittedSelection() {
    if (state.allFitted) return board.slice();
    const pick = new Set(["Behavior policy", "Persistence + planner"]);
    for (const r of board) if (groupOf(r) === "model") pick.add(r.method);
    for (const g of ["modelfree", "latent"]) {
      const best = board.filter((r) => groupOf(r) === g).sort((a, b) => b.fitted_diff - a.fitted_diff)[0];
      if (best) pick.add(best.method);
    }
    return board.filter((r) => pick.has(r.method));
  }
  function drawFitted() {
    const sel = fittedSelection();
    const rows = [];
    for (const g of ["baseline", "model", "modelfree", "latent", "fixed"]) {
      const rs = sel.filter((r) => groupOf(r) === g).sort((a, b) => b.fitted_diff - a.fitted_diff);
      if (!rs.length) continue;
      rows.push({ header: true, label: copy["group_" + g] });
      for (const r of rs) {
        const color = r.fitted_lo > 0 ? "var(--accent)" : r.fitted_hi < 0 ? "var(--below)" : COLOR[g];
        rows.push({ key: r.method, label: short(r.method), group: g, color, points: [{ v: r.fitted_diff, lo: r.fitted_lo, hi: r.fitted_hi, shape: "dot" }] });
      }
    }
    const lo = Math.min(...sel.map((r) => r.fitted_lo)), hi = Math.max(...sel.map((r) => r.fitted_hi));
    drawRows($("#forest"), rows, [Math.floor((lo - 0.02) * 10) / 10, Math.ceil((hi + 0.02) * 10) / 10], { zeroLabel: copy.zero_label || "" });

    const head = el("tr");
    for (const [label, num] of [[copy.col_method, false], [copy.col_mean, true], [copy.col_gain, true], [copy.col_interval, true]]) head.append(el("th", { scope: "col", class: num ? "num" : "" }, label));
    $("#fitted-table thead").replaceChildren(head);
    const body = [];
    for (const g of ["baseline", "model", "modelfree", "latent", "fixed"]) {
      const rs = sel.filter((r) => groupOf(r) === g).sort((a, b) => b.fitted_diff - a.fitted_diff);
      if (!rs.length) continue;
      body.push(groupRow(g, 4));
      for (const r of rs) {
        const s = r.fitted_lo > 0 ? "above" : r.fitted_hi < 0 ? "below" : "zero";
        const tr = el("tr", { class: "g-" + g });
        const cell = el("td", { class: "num" }); cell.append(el("span", { class: "pill " + s }, interval(r.fitted_lo, r.fitted_hi)));
        tr.append(el("td", { class: "method" }, short(r.method)), el("td", { class: "num" }, fmt(r.fitted_mean)), el("td", { class: "num" }, signed(r.fitted_diff)), cell);
        body.push(tr);
      }
    }
    $("#fitted-table tbody").replaceChildren(...body);
    const more = $("#fitted-more");
    more.textContent = state.allFitted ? copy.show_fewer : copy.show_all;
    more.setAttribute("aria-expanded", String(state.allFitted));
  }

  // ---------- per task heat table ----------
  function drawHeat() {
    const fam = state.heatFamily === "fitted" ? "EHR-fitted" : "Controlled";
    const units = ["Sepsis", "Respiratory", "Shock", "AKI", "HF"];
    const rows = perTask.filter((r) => r.family === fam);
    const vals = rows.map((r) => r.control_scaled);
    const vmax = Math.max(1, ...vals), vmin = Math.min(0, ...vals);
    $("#heat-table thead tr").replaceChildren(el("th", { scope: "col" }, copy.col_method || ""), ...units.map((u) => el("th", { scope: "col", class: "num" }, u)));
    const cs = getComputedStyle(document.documentElement);
    const lo = cs.getPropertyValue("--heat-lo").trim(), hi = cs.getPropertyValue("--heat-hi").trim(), onHi = cs.getPropertyValue("--on-heat").trim();
    const ordered = [];
    for (const g of ["baseline", "model", "modelfree", "latent", "fixed"]) ordered.push(...board.filter((r) => groupOf(r) === g));
    $("#heat-table tbody").replaceChildren(...ordered.map((b) => {
      const tr = el("tr", { class: "g-" + groupOf(b) });
      tr.append(el("td", { class: "method" }, short(b.method)));
      for (const u of units) {
        const cell = rows.find((r) => r.method === b.method && r.unit === u);
        const v = cell ? cell.control_scaled : NaN;
        const t = Math.max(0, Math.min(1, (v - vmin) / (vmax - vmin)));
        const td = el("td", { class: "num" }, fmt(v, 2));
        td.style.background = `color-mix(in srgb, ${hi} ${Math.round(t * 85)}%, ${lo})`;
        if (t > 0.6) td.style.color = onHi;
        tr.append(td);
      }
      return tr;
    }));
    for (const b of document.querySelectorAll("#per_task .toggle button")) b.setAttribute("aria-pressed", String(b.dataset.family === state.heatFamily));
  }

  // ---------- OPE tables ----------
  function drawOpe() {
    for (const table of document.querySelectorAll(".ope-table")) {
      const rows = ope.filter((r) => r.family === table.dataset.family);
      const best = {
        nmae: Math.min(...rows.map((r) => r.nmae)),
        cov: rows.reduce((a, r) => (Math.abs(r.coverage90 - 0.9) < Math.abs(a - 0.9) ? r.coverage90 : a), rows[0].coverage90),
        sp: Math.max(...rows.map((r) => r.spearman)), pw: Math.max(...rows.map((r) => r.pairwise_order)),
      };
      table.querySelector("thead tr").replaceChildren(el("th", { scope: "col" }, copy.col_estimator || ""),
        ...["nmae", "cov90", "spearman", "pairwise"].map((k) => el("th", { scope: "col", class: "num", title: copy["tip_" + k] || "" }, copy["col_" + k] || "")));
      table.querySelector("tbody").replaceChildren(...rows.map((r) => {
        const tr = el("tr");
        tr.append(el("td", { class: "method" }, r.estimator),
          el("td", { class: "num" + (r.nmae === best.nmae ? " best" : "") }, nmaeFmt(r.nmae)),
          el("td", { class: "num" + (r.coverage90 === best.cov ? " best" : "") }, fmt(r.coverage90)),
          el("td", { class: "num" + (r.spearman === best.sp ? " best" : "") }, fmt(r.spearman)),
          el("td", { class: "num" + (r.pairwise_order === best.pw ? " best" : "") }, fmt(r.pairwise_order)));
        return tr;
      }));
    }
  }

  const TABS = ["controlled", "fitted", "per_task", "ope"];
  function render() {
    for (const b of document.querySelectorAll(".tabs button")) b.setAttribute("aria-selected", String(b.dataset.tab === state.tab));
    for (const id of TABS) document.getElementById(id).hidden = id !== state.tab;
    if (state.tab === "controlled") { drawLadder(); drawControlledTable(); }
    if (state.tab === "fitted") drawFitted();
    if (state.tab === "per_task") drawHeat();
    if (state.tab === "ope") drawOpe();
  }

  function wire() {
    for (const b of document.querySelectorAll(".tabs button")) b.addEventListener("click", () => { state.tab = b.dataset.tab; render(); });
    $("#controlled-more").addEventListener("click", () => { state.allControlled = !state.allControlled; drawControlledTable(); });
    $("#fitted-more").addEventListener("click", () => { state.allFitted = !state.allFitted; drawFitted(); });
    for (const b of document.querySelectorAll("#per_task .toggle button")) b.addEventListener("click", () => { state.heatFamily = b.dataset.family; drawHeat(); });
    let pending, lastW = window.innerWidth;
    window.addEventListener("resize", () => { if (window.innerWidth === lastW) return; lastW = window.innerWidth; clearTimeout(pending); pending = setTimeout(render, 120); });
  }

  const names = ["copy", "site", "leaderboard", "per_task", "ope_estimators", "main_leaderboard", "fitted_settings"];
  Promise.all(names.map((n) => fetch(`data/${n}.json`).then((r) => { if (!r.ok) throw new Error(n); return r.json(); })))
    .then(([c, s, b, p, o, m, f]) => {
      copy = c; site = s; board = b; perTask = p; ope = o; main = m.rows; settings = f.settings;
      fillStatic(); wire(); render();
    })
    .catch(() => { const t = document.getElementById("tagline"); if (t) t.textContent = "The benchmark data could not be loaded. Reload the page to try again."; });
})();
