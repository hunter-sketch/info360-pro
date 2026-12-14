"use strict";
const $ = (s, e = document) => e.querySelector(s);
const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const PAGE = 30;
const money = v => typeof v === "number" ? v.toLocaleString("en-US") : esc(v ?? "");
const contact = r => [r.phone1, r.phone2].filter(Boolean).map(p => `<a href="tel:${esc(p)}">${esc(p)}</a>`).join("<br>")
  + (r.email ? `<br><a href="mailto:${esc(r.email)}">${esc(r.email)}</a>` : "");
// Columns whose data is absent from every record (e.g. phones, Paid Job when not approved) are hidden automatically.
const SECTIONS = {
  models:  {t:"Model Finder", d:"Model, marketing code, SKU, product, brand, keyword", file:"models", chips:["product","brand"], date:true, card:true, filters:[]},
  warranty:{t:"Model & Warranty", d:"Warranty terms by category and model", file:"warranty", filters:["category"],
    cols:[["category","Category"],["product","Product"],["model","Model"],["warranty","Warranty"]]},
  policy:  {t:"Warranty Policy", d:"Standard policy by product category", file:"policy", filters:["coverage"],
    cols:[["category","Category"],["coverage","Coverage"],["parts","Parts & Service"],["main","Main part"],["standard","Standard policy"],
          ["explanation","Explanation",r=>`<span class="bn">${esc(r.explanation)}</span>`],["return","Return"]]},
  centers: {t:"Service Centers", d:"Code, name, locality, address, opening hours", file:"service_centers", filters:["area"],
    cols:[["code","Code"],["name","Name"],["address","Address"],["locality","Locality"],
          ["hours","Opening hours",r=>Object.entries(r.hours).map(([d,h])=>`${esc(d.slice(0,3))}: ${esc(h)}`).join("<br>")],["phone1","Contact",contact]]},
  shops:   {t:"Shop Address", d:"Shop code, district, police station, English & Bangla address", file:"shops", filters:["district_norm","center"],
    cols:[["code","Shop code"],["center","Service center"],["zone","Zone"],["district","District"],["police_station","Police station"],
          ["addr_en","Address (English)",r=>esc(r.addr_en)+(r.addr_en_alt?`<span class="alt">Shop Code sheet: ${esc(r.addr_en_alt)}</span>`:"")],
          ["addr_bn","ঠিকানা (বাংলা)",r=>`<span class="bn">${esc(r.addr_bn)}</span>`]]},
  charge:  {t:"Service Charge", d:"Service charges by product category", file:"service_charge", filters:["category"],
    cols:[["category","Product category"],["serial","#"],["job","Job description"],["rate","Customer rate (with VAT)",r=>money(r.rate)],["paid","Paid job",r=>money(r.paid)],["note","Note"]]},
  sirius:  {t:"Sirius Problems", d:"ID, application type, issue type, Bangla translation", file:"sirius", filters:["issue","group"],
    cols:[["id","ID"],["application","Application type"],["issue","Issue type"],["group","Group"],["overlap","Also in"],["bn","বাংলা",r=>`<span class="bn">${esc(r.bn)}</span>`]]},
  links:   {t:"Useful Links", d:"Approved public links", file:"links", filters:[],
    cols:[["title","Title"],["url","Link",r=>`<a href="${esc(r.url)}" target="_blank" rel="noopener noreferrer">${esc(r.url)}</a>`]]}
};
const FL = {category:"Category",coverage:"Coverage",area:"Area",district_norm:"District",center:"Service center",issue:"Issue type",group:"Group"};
const cache = {};
const load = f => cache[f] ||= fetch(`data/${f}.json`).then(r => { if (!r.ok) throw new Error(f + ": HTTP " + r.status); return r.json(); })
  .then(d => d.map(r => ({r, h: JSON.stringify(Object.values(r)).toLowerCase()}))).catch(e => { delete cache[f]; throw e; });
const loadMeta = () => cache.meta ||= fetch("data/meta.json").then(r => r.json());
const debounce = (f, ms = 200) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => f(...a), ms); }; };
const tokens = q => q.toLowerCase().split(/\s+/).filter(Boolean);
const hit = (x, tk) => tk.every(t => x.h.includes(t));
const uniq = (a, k) => [...new Set(a.map(x => x.r[k]).filter(Boolean))].sort((x, y) => String(x).localeCompare(String(y), undefined, {numeric: true}));
let RID = 0;   // bumps on every navigation so late callbacks from an old page do nothing
const href = k => k === "models" ? "#" : "#" + k;

// ---- warranty: read each period from the model's own text and count it from the purchase date ----
const MON = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
const fmtD = d => `${String(d.getDate()).padStart(2, "0")}-${MON[d.getMonth()]}-${d.getFullYear()}`;
const addM = (d, m) => { const x = new Date(d.getFullYear(), d.getMonth() + m, d.getDate()); if (x.getDate() !== d.getDate()) x.setDate(0); return x; };
function parseW(t) {   // null when any part has no number: we then show the raw text instead of guessing
  if (!t) return null; const out = [];
  for (const p of t.split(/\s*,\s*|\s*&\s*(?=\d)/)) {
    const m = p.match(/(\d+)[\s-]*(year|yr|month)s?/i); if (!m) return null;
    const label = p.replace(m[0], "").replace(/\bwarrant(y|ies)?\b/gi, "").replace(/^[\s:-]+|[\s:-]+$/g, "").replace(/\s+/g, " ") || "Warranty";
    out.push({m: /month/i.test(m[2]) ? +m[1] : 12 * m[1], label});
  }
  return out.length ? out : null;
}
function wParts(text, ds) {
  const parts = parseW(text); if (!parts) return null;
  const [y, mo, da] = ds.split("-").map(Number), buy = new Date(y, mo - 1, da), n = new Date(), today = new Date(n.getFullYear(), n.getMonth(), n.getDate());
  return parts.map(p => { const exp = addM(buy, p.m), diff = Math.round((exp - today) / 864e5);
    return {ok: diff >= 0, text: `${p.label}: ${diff >= 0 ? `ACTIVE till ${fmtD(exp)} (${diff} days left)` : `EXPIRED ${fmtD(exp)} (${-diff} days ago)`}`}; });
}
const escRe = s => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const hlRe = tk => tk.length ? new RegExp("(" + tk.map(escRe).join("|") + ")", "giu") : null;
const hl = (t, re) => re ? String(t ?? "").split(re).map((p, i) => i % 2 ? `<mark>${esc(p)}</mark>` : esc(p)).join("") : esc(t);
const copyTxt = async t => { try { await navigator.clipboard.writeText(t); } catch { const a = document.createElement("textarea"); a.value = t; document.body.append(a); a.select(); document.execCommand("copy"); a.remove(); } };

function modelCard(r, st, re) {
  const title = r.code || r.sku || r.keyword, parts = st.date && r.warranty ? wParts(r.warranty, st.date) : null;
  let w;
  if (r.warranty) {
    w = `<div class="w"><b>Warranty:</b> ${esc(r.warranty)}</div>`;
    if (r.warranty_src) w += `<div class="d">Taken from the ${esc(r.warranty_src.replace("&", "and"))} sheet.</div>`;
    if (r.warranty_alt) w += `<div class="d warn">The Model &amp; Warranty sheet lists: ${esc(r.warranty_alt)}. Please verify.</div>`;
    w += st.date ? (parts ? `<div class="bd">${parts.map(p => `<span class="badge ${p.ok ? "ok" : "bad"}">${esc(p.text)}</span>`).join("")}</div>`
      : `<div class="d">Expiry can't be worked out automatically from this wording. Check the warranty card.</div>`)
      : `<div class="d">Enter the purchase date above to see the expiry date.</div>`;
  } else {
    w = `<div class="w d">No warranty information in the database for this model.</div>` + (r.warranty_alt ? `<div class="d warn">The Model &amp; Warranty sheet lists several values: ${esc(r.warranty_alt)}.</div>` : "");
  }
  const copy = [title, [r.brand, r.product].filter(Boolean).join(" "), r.sku && "SKU: " + r.sku, r.warranty && "Warranty: " + r.warranty, ...(parts || []).map(p => p.text)].filter(Boolean).join("\n");
  return `<article class="mc"><div class="mh"><div><h3>${hl(title, re)}</h3><div class="tags"><span class="tag">${r.brand ? hl(r.brand, re) : "Brand not specified"}</span>${r.product ? `<span class="tag">${hl(r.product, re)}</span>` : ""}${r.sku ? `<span class="d">SKU ${hl(r.sku, re)}</span>` : ""}</div></div>
  <button class="copy" data-c="${esc(copy)}">Copy</button></div>${r.keyword && r.keyword !== title ? `<div class="d">Keyword: ${hl(r.keyword, re)}</div>` : ""}${r.desc ? `<div class="desc">${hl(r.desc, re)}</div>` : ""}<div class="wbox">${w}</div></article>`;
}

async function renderNav() {
  const m = await loadMeta().catch(() => ({counts: {}})), cur = location.hash.slice(1).split("?")[0] || "models";
  const items = Object.entries(SECTIONS).filter(([k, s]) => (m.counts?.[s.file] ?? 1) > 0).map(([k, s]) => [k, s.t]).concat([["overview", "Overview"]]);
  $("#nav").innerHTML = items.map(([k, t]) => `<a href="${k === "overview" ? "#overview" : href(k)}" class="${k === cur ? "active" : ""}">${esc(t)}</a>`).join("");
}

async function dashboard() {
  const m = await loadMeta().catch(() => null);
  $("#main").innerHTML = `<h1>Overview</h1><p class="sub">Search everything, or jump to a section.</p>
  <form class="search" id="gf"><input type="search" id="gq" placeholder="Search everything: model, shop code, service center, problem…" aria-label="Search everything"><button>Search</button></form>
  <div id="gr"></div><div class="grid">${Object.entries(SECTIONS).filter(([k, s]) => (m?.counts?.[s.file] ?? 1) > 0).map(([k, s]) =>
    `<a class="card" href="${href(k)}"><div class="n">${m ? (m.counts[s.file] ?? "") : ""}</div><div class="t">${esc(s.t)}</div><div class="d">${esc(s.d)}</div></a>`).join("")}</div>
  <div class="note">This site is published on public hosting. Anyone with the URL can open it, so only approved information is included.</div>`;
  $("#gf").onsubmit = async e => {
    e.preventDefault(); const q = $("#gq").value.trim(), tk = tokens(q), out = $("#gr"); if (!tk.length) return;
    out.innerHTML = `<div class="state"><div class="spin"></div>Searching…</div>`;
    try {
      let html = "";
      for (const [k, s] of Object.entries(SECTIONS)) {
        let d; try { d = await load(s.file); } catch { continue; }
        const f = d.filter(x => hit(x, tk)); if (!f.length) continue;
        html += `<div class="card" style="margin-bottom:10px"><b>${esc(s.t)}</b> — ${f.length} match${f.length > 1 ? "es" : ""} · <a href="#${k}?q=${encodeURIComponent(q)}">see all</a><br>`
          + f.slice(0, 3).map(x => `<span class="d">${esc(Object.values(x.r).filter(v => typeof v === "string" && v).slice(0, 4).join(" · "))}</span>`).join("<br>") + `</div>`;
      }
      out.innerHTML = html || `<div class="state">No results for “${esc(q)}”. Try fewer or different words.</div>`;
    } catch (err) { out.innerHTML = `<div class="state err">Search failed: ${esc(err.message)}</div>`; }
  };
}

const HERO = `<section class="hero"><div class="eyebrow">SMART PRODUCT INFORMATION SYSTEM</div><h1>Singer &amp; Beko<br><span>Model &amp; Warranty Finder</span></h1><p>Search a model to see its warranty. Enter the purchase date to see every expiry date.</p><div class="hero-mark">360</div></section>`;

async function section(key, qs) {
  const my = RID, S = SECTIONS[key], main = $("#main"), head = key === "models" ? HERO : `<h1>${esc(S.t)}</h1><p class="sub">${esc(S.d)}</p>`;
  main.innerHTML = head + `<div class="state"><div class="spin"></div>Loading…</div>`;
  let data; try { data = await load(S.file); } catch (e) { main.querySelector(".state").outerHTML = `<div class="state err">Could not load data (${esc(e.message)}). Please refresh.</div>`; return; }
  if (my !== RID) return;
  const p = new URLSearchParams(qs), st = {q: p.get("q") || "", page: 0, sort: null, dir: 1, f: {}, date: ""};
  const cols = (S.cols || []).filter(c => data.some(x => x.r[c[0]] !== undefined && x.r[c[0]] !== "" && x.r[c[0]] !== null));
  const NONE = "\u0000", PL = {product: "categories", brand: "brands"};
  const chipRow = k => { const c = {}; data.forEach(x => { const v = x.r[k] || ""; c[v] = (c[v] || 0) + 1; });
    const e = Object.entries(c).filter(([v]) => v).sort((a, b) => b[1] - a[1]); if (c[""]) e.push([NONE, c[""]]);
    return `<div class="chips" data-k="${k}"><button class="chip on" data-v="">All ${PL[k] || k}</button>${e.map(([v, n]) => `<button class="chip" data-v="${esc(v)}">${v === NONE ? "Not specified" : esc(v)} <small>${n}</small></button>`).join("")}</div>`; };
  main.innerHTML = head + `<div class="panel"><div class="search"><input type="search" id="q" placeholder="${S.card ? "Example: SRC, 180HP, a marketing code, SKU or keyword…" : "Search…"}" value="${esc(st.q)}" aria-label="Search">
   ${S.date ? `<label class="dl">Purchase date<input type="date" id="dt" max="${new Date().toLocaleDateString("en-CA")}"></label>` : ""}
   ${S.filters.map(k => `<select data-k="${k}" aria-label="${FL[k] || k}"><option value="">All ${esc(FL[k] || k)}</option>${uniq(data, k).map(v => `<option>${esc(v)}</option>`).join("")}</select>`).join("")}</div>
   ${(S.chips || []).map(chipRow).join("")}<div class="meta" id="mt"></div>${S.date ? `<div class="meta" id="dn"></div>` : ""}
   ${S.card ? `<div id="cards" class="cards"></div>` : `<div class="tw"><table><thead><tr>${cols.map((c, i) => `<th data-i="${i}" title="Sort">${esc(c[1])}</th>`).join("")}</tr></thead><tbody id="tb"></tbody></table></div>`}
   <div id="em"></div><div class="pager"><button id="pv">Previous</button><span id="pg"></span><button id="nx">Next</button></div></div>`;
  const draw = () => {
    if (my !== RID) return;
    const tk = tokens(st.q), re = hlRe(tk);
    let rows = data.filter(x => hit(x, tk) && Object.entries(st.f).every(([k, v]) => !v || (v === NONE ? !x.r[k] : x.r[k] === v)));
    if (st.sort !== null) { const k = cols[st.sort][0]; rows = [...rows].sort((a, b) => st.dir * String(a.r[k] ?? "").localeCompare(String(b.r[k] ?? ""), undefined, {numeric: true})); }
    const pages = Math.max(1, Math.ceil(rows.length / PAGE)); st.page = Math.min(st.page, pages - 1);
    const view = rows.slice(st.page * PAGE, (st.page + 1) * PAGE);
    if (S.card) $("#cards").innerHTML = view.map(({r}) => modelCard(r, st, re)).join("");
    else $("#tb").innerHTML = view.map(({r}) => `<tr>${cols.map(c => `<td data-l="${esc(c[1])}">${c[2] ? c[2](r) : esc(r[c[0]])}</td>`).join("")}</tr>`).join("");
    $("#mt").textContent = `${rows.length.toLocaleString()} of ${data.length.toLocaleString()} records`;
    if (S.date) $("#dn").textContent = st.date ? "Expiry dates are estimates: each warranty period is counted from the purchase date." : "Pick a purchase date to see the expiry date on every result.";
    $("#em").innerHTML = rows.length ? "" : `<div class="state">No matching records. Try different words or clear the filters.</div>`;
    $("#pg").textContent = `Page ${st.page + 1} of ${pages}`; $("#pv").disabled = st.page === 0; $("#nx").disabled = st.page >= pages - 1;
  };
  $("#q").oninput = debounce(e => { st.q = e.target.value; st.page = 0; draw(); });
  if (S.date) $("#dt").onchange = e => { st.date = e.target.value; draw(); };
  main.querySelectorAll("select").forEach(s => s.onchange = () => { st.f[s.dataset.k] = s.value; st.page = 0; draw(); });
  main.querySelectorAll("th").forEach(th => th.onclick = () => { const i = +th.dataset.i; st.dir = st.sort === i ? -st.dir : 1; st.sort = i; draw(); });
  main.onclick = async e => {
    const c = e.target.closest(".chip"); if (c) { const row = c.parentElement; st.f[row.dataset.k] = c.dataset.v; st.page = 0;
      row.querySelectorAll(".chip").forEach(x => x.classList.toggle("on", x === c)); draw(); return; }
    const b = e.target.closest(".copy"); if (b) { await copyTxt(b.dataset.c); b.textContent = "Copied"; setTimeout(() => b.textContent = "Copy", 1200); }
  };
  $("#pv").onclick = () => { st.page--; draw(); scrollTo(0, 0); }; $("#nx").onclick = () => { st.page++; draw(); scrollTo(0, 0); };
  draw();
}

function route() {
  const [k0, qs] = location.hash.slice(1).split("?"), k = k0 || "models"; RID++; renderNav();
  (k === "overview" ? dashboard() : section(SECTIONS[k] ? k : "models", SECTIONS[k] ? qs : "")).catch(e => $("#main").innerHTML = `<div class="state err">Something went wrong: ${esc(e.message)}</div>`);
  document.title = (k === "overview" ? "Overview" : SECTIONS[k]?.t || "Model Finder") + " · Info360 Pro";
}
addEventListener("hashchange", route); route();
loadMeta().then(m => $("#foot").textContent = ` · Singer & Beko Information Hub · data version ${m.version}`).catch(() => {});
