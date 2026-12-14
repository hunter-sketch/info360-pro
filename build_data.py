#!/usr/bin/env python3
"""Convert Singer_Information.xlsx (+ content/*) into data/*.json for Info360 Pro.
Usage: python scripts/build_data.py [path/to/workbook.xlsx]      (needs: pip install openpyxl)
"""
import hashlib, json, pathlib, re, sys, datetime
from collections import Counter
from urllib.parse import urlparse
from openpyxl import load_workbook

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "source" / "Singer_Information.xlsx"
OUT = ROOT / "data"; OUT.mkdir(exist_ok=True)
DEFAULTS = {"include_service_center_phones": False, "include_service_center_emails": False,
            "include_paid_job": False, "include_links": False, "link_allow_domains": ["expirydate.net"]}
CFG = {**DEFAULTS, **json.loads((ROOT / "config.json").read_text(encoding="utf-8"))}
wb = load_workbook(SRC)
issues = []
FORMULA_BN = re.compile(r'"\),"(.*)"\)$', re.S)   # Bangla text kept inside =IFERROR(GOOGLETRANSLATE...)

def s(v):
    if v is None: return ""
    if isinstance(v, float) and v.is_integer(): v = int(v)
    return re.sub(r"\s+", " ", str(v)).strip()

def norm(t): return re.sub(r"[^a-z0-9]", "", s(t).lower())

def bn(v):
    if isinstance(v, str) and v.startswith("="):
        m = FORMULA_BN.search(v)
        if not m: issues.append(f"Unparsable translation formula: {v[:60]}"); return ""
        return s(m.group(1).replace('""', '"'))
    return s(v)

def phone(v):
    t = s(v)
    if t.isdigit() and len(t) == 10: t = "0" + t   # Excel dropped the leading zero of a numeric cell
    return t

def num(v): return v if isinstance(v, (int, float)) else (s(v) or None)

def rows(name):
    return [r for r in wb[name].iter_rows(values_only=True) if any(c not in (None, "") for c in r)]

def dedupe(recs, label):
    seen, out = set(), []
    for r in recs:
        k = json.dumps(r, sort_keys=True, ensure_ascii=False)
        if k in seen: issues.append(f"{label}: exact duplicate row removed: {k[:120]}"); continue
        seen.add(k); out.append(r)
    return out

def dump(name, data): (OUT / f"{name}.json").write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
counts = {}

# ---- 17 Service Center (details block + code list block) ----
sc = rows("17 Service Center"); days = [s(h) for h in sc[0][8:15]]
centers, labels = [], {}
for r in sc[1:]:
    if s(r[0]):
        c = {"code": s(r[0]), "name": s(r[1]), "address": s(r[2]), "locality": s(r[3]), "area": s(r[4]),
             "hours": {d: s(x) for d, x in zip(days, r[8:15])}}
        if CFG["include_service_center_phones"]: c["phone1"], c["phone2"] = phone(r[5]), phone(r[6])
        if CFG["include_service_center_emails"]: c["email"] = s(r[7])
        centers.append(c)
    elif s(r[3]) and s(r[3]) != "Code": labels[s(r[3])] = s(r[2])
for c in centers: c["list_label"] = labels.get(c["code"], "")
for k in set(labels) - {c["code"] for c in centers}: issues.append(f"Service Center code list has '{k}' with no details row")
dump("service_centers", centers); counts["service_centers"] = len(centers)

# ---- Model & Warranty (title rows are sections; blank category inherits the section) ----
cur, mw = "", []
for r in rows("Model & Warranty"):
    a, b, c, d = (s(x) for x in r[:4])
    if not a and not b and c and not d: cur = c; continue
    if a == "Category": continue
    if b or c: mw.append({"category": a or cur, "product": b, "model": c, "warranty": d})
mw = dedupe(mw, "Model & Warranty"); dump("warranty", mw); counts["warranty"] = len(mw)

# ---- Model (+ Beko 'Model Name' list, + warranty fallback from Model & Warranty) ----
models = []
for r in rows("Model")[1:]:
    m = {"sku": s(r[0]), "code": s(r[1]), "keyword": s(r[2]), "warranty": s(r[3]), "product": s(r[4]), "brand": s(r[5])}
    if m["sku"] or m["code"] or m["keyword"]: models.append(m)
    else: issues.append(f"Model: completely empty row left out: {m}")
    if not m["sku"] and not m["code"] and m["keyword"]: issues.append(f"Model: '{m['keyword']}' has no SKU or marketing code (kept, shown by keyword)")
for k, v in Counter(m["sku"] for m in models if m["sku"]).items():
    if v > 1: issues.append(f"Model: SKU {k} appears {v} times (kept)")
models = dedupe(models, "Model")

bf = ROOT / "content" / "model_name.json"
if bf.exists():
    code_idx = {norm(m["code"]): m for m in models if m["code"]}; sku_idx = {m["sku"]: m for m in models if m["sku"]}
    seen, added, enriched = set(), 0, 0
    for mat, code, desc in json.loads(bf.read_text(encoding="utf-8")):
        if (mat, code, desc) in seen: issues.append(f"Model Name list: exact duplicate row removed: {mat} {code}"); continue
        seen.add((mat, code, desc))
        hit = sku_idx.get(mat) or code_idx.get(norm(code))
        if hit:
            if not hit.get("desc"): hit["desc"] = desc; enriched += 1
        else:
            models.append({"sku": mat, "code": code, "keyword": "", "warranty": "", "product": "", "brand": "BEKO", "desc": desc, "list": "Model Name"}); added += 1
    issues.append(f"Model Name list: {added} models added, {enriched} existing models enriched with a description. Brand BEKO was assumed for added models (confirm).")

mwmap = {}
for m in mw:
    if not m["warranty"]: continue
    keys = {norm(m["model"])} | {norm(p) for p in re.split(r"\s*/\s*", m["model"]) if len(norm(p)) >= 5}
    for k in keys:
        if k: mwmap.setdefault(k, set()).add(m["warranty"])
def rec_keys(m):
    ks = {norm(m["keyword"]), norm(m["code"])}
    if m["code"]:
        segs = m["code"].split("-"); ks |= {k for k in (norm(segs[-1]), norm("-".join(segs[1:]))) if len(k) >= 5}
    ks.discard(""); return ks
filled = conflicts = multi = 0
for m in models:
    vals = set()
    for k in rec_keys(m): vals |= mwmap.get(k, set())
    if m["warranty"]:
        if vals and norm(m["warranty"]) not in {norm(v) for v in vals}:
            m["warranty_alt"] = "; ".join(sorted(vals)); conflicts += 1
            issues.append(f"Warranty conflict {m['code'] or m['sku'] or m['keyword']}: Model sheet '{m['warranty']}' vs Model & Warranty '{m['warranty_alt']}' (both kept)")
    elif len(vals) == 1: m["warranty"] = next(iter(vals)); m["warranty_src"] = "Model & Warranty"; filled += 1
    elif len(vals) > 1: m["warranty_alt"] = "; ".join(sorted(vals)); multi += 1
issues.append(f"Warranty fallback: {filled} models got their warranty from Model & Warranty, {conflicts} conflicts, {multi} with several values")
dump("models", models); counts["models"] = len(models)

# ---- Area Maps & Shop Address + Shop Code ----
ALIAS = {"BARISAL": "BARISHAL", "BOGRA": "BOGURA", "CHITTAGONG": "CHATTOGRAM", "COMILLA": "CUMILLA", "JESSORE": "JASHORE",
         "HOBIGONJ": "HABIGONJ", "LAXMIPUR": "LAKSHMIPUR", "MYMENSING": "MYMENSINGH"}
def dn(d): u = s(d).upper(); return ALIAS.get(u, u)
def na(v):
    t = s(v)
    if t == "#N/A": issues.append("Area Maps: '#N/A' formula error treated as blank"); return ""
    return t
shops = {}
for r in rows("Area Maps & Shop Address")[1:]:
    code = s(r[5]).upper()
    if not code: issues.append(f"Area Maps: row without shop code: {s(r[4])[:60]}"); continue
    shops[code] = {"code": code, "zone": na(r[0]), "center": na(r[1]), "district": s(r[2]), "district_norm": dn(r[2]),
                   "police_station": s(r[3]), "addr_en": s(r[4]), "addr_bn": bn(r[6])}
only_sc = 0
for r in rows("Shop Code")[1:]:
    code = s(r[0]).upper(); en, bng = s(r[1]), bn(r[2])
    if code not in shops:
        shops[code] = {"code": code, "zone": "", "center": "", "district": "", "district_norm": "", "police_station": "", "addr_en": en, "addr_bn": bng}; only_sc += 1
    else:
        sh = shops[code]
        if norm(en) != norm(sh["addr_en"]): sh["addr_en_alt"] = en; issues.append(f"Shop {code}: address differs between sheets (both kept)")
        if not sh["addr_bn"]: sh["addr_bn"] = bng
shops = sorted(shops.values(), key=lambda x: x["code"])
issues.append(f"Shop Code sheet has {only_sc} codes missing from Area Maps (kept, without district/police station)")
dump("shops", shops); counts["shops"] = len(shops)

# ---- Service Charge (column B categories are merged cells; 'Paid Job' only if approved) ----
wsc = wb["Service Charge"]; catmap = {}
for m in wsc.merged_cells.ranges:
    if m.min_col == 2 and m.max_col == 2:
        for rr in range(m.min_row, m.max_row + 1): catmap[rr] = s(wsc.cell(m.min_row, 2).value)
cur, chg = "", []
for i, r in enumerate(wsc.iter_rows(values_only=True), 1):
    if not any(c not in (None, "") for c in r): continue
    a = s(r[0])
    if a and not any(s(x) for x in r[1:]): cur = a; continue
    if a == "Serial No": continue
    rec = {"section": cur, "category": catmap.get(i) or s(r[1]), "serial": a, "job": s(r[2]), "rate": num(r[3])}
    if CFG["include_paid_job"]: rec["paid"] = num(r[4])
    rec["note"] = s(r[5]); chg.append(rec)
dump("service_charge", chg); counts["service_charge"] = len(chg)

# ---- Sirius Problems + hidden 'Sirius Problem' (overlaps are labelled, not removed) ----
sir = [{"id": s(r[0]), "application": s(r[1]), "issue": s(r[2]), "bn": s(r[3]), "group": "", "overlap": "", "source": "Sirius Problems"}
       for r in rows("Sirius Problems")[1:] if s(r[0])]
vis = {}
for x in sir: vis.setdefault(norm(x["application"]), x["id"])
cur, ov = "", 0
for r in rows("Sirius Problem"):
    if not s(r[0]) and s(r[1]) and not s(r[2]): cur = s(r[1]); continue
    if s(r[0]) == "No": continue
    o = vis.get(norm(r[1]), ""); ov += bool(o)
    sir.append({"id": "#" + s(r[0]), "application": s(r[1]), "issue": "", "bn": s(r[2]), "group": cur, "overlap": o, "source": "Sirius Problem (hidden sheet)"})
issues.append(f"Sirius: {ov} hidden-sheet entries have the same English text as an entry in Sirius Problems (kept, labelled 'Also in')")
dump("sirius", sir); counts["sirius"] = len(sir)

# ---- Links: only allow-listed public domains, only when approved; real URL is the cell hyperlink ----
links = []
if CFG["include_links"]:
    for r in wb["🔗Link"].iter_rows():
        t, cell = s(r[2].value), r[3]
        u = cell.hyperlink.target if cell.hyperlink and cell.hyperlink.target else s(cell.value)
        host = (urlparse(u).hostname or "") if re.match(r"https?://", u) else ""
        if t and host and any(host == d or host.endswith("." + d) for d in CFG["link_allow_domains"]): links.append({"title": t, "url": u})
dump("links", links); counts["links"] = len(links)

# ---- Warranty Policy (content/warranty_policy.tsv) ----
pol = []; pf = ROOT / "content" / "warranty_policy.tsv"
if pf.exists():
    keys = ["category", "coverage", "parts", "main", "standard", "explanation", "return"]
    for l in [l.split("\t") for l in pf.read_text(encoding="utf-8").splitlines() if l.strip()][1:]:
        if len(l) != 7: issues.append(f"Policy row skipped (expected 7 columns): {l[0]}"); continue
        pol.append(dict(zip(keys, [x.strip() for x in l])))
dump("policy", pol); counts["policy"] = len(pol)

status = {"Warranty Policy (content/warranty_policy.tsv)": "published", "17 Service Center": "published (phones/emails only if approved in config.json)",
          "Model & Warranty": "published; also used as warranty fallback for models", "Area Maps & Shop Address": "published", "Service Charge": "published (Paid Job only if approved)",
          "Model": "published", "Model Name list (content/model_name.json)": "merged into models", "Sirius Problems": "published", "Shop Code": "merged into shops",
          "Number": "NOT published: staff names and mobile numbers", "🔗Link": "hidden sheet; internal portals; only allow-listed public domains, off by default",
          "Sirius Problem": "hidden sheet; published as extra Sirius records"}
digest = hashlib.sha256(SRC.read_bytes()).hexdigest(); now = datetime.datetime.now(datetime.timezone.utc)
meta = {"version": now.strftime("%Y.%m.%d") + "-" + digest[:6], "generated": now.isoformat(timespec="seconds"),
        "source_sha256": digest, "counts": counts, "sheets": status, "issue_count": len(issues)}
dump("meta", meta)
(ROOT / "validation_report.md").write_text("# Validation report\n\nVersion " + meta["version"] + "\n\n" + "\n".join("- " + i for i in dict.fromkeys(issues)) + "\n", encoding="utf-8")
print(json.dumps(counts), "| issues:", len(issues))
