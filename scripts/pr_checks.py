#!/usr/bin/env python3
"""Trial-mode quality checks for the static site. Read-only; prints findings.
Usage: pr_checks.py [--base <git-ref>]   Exits 0 always (non-blocking trial)."""
import glob, json, os, re, subprocess, sys, collections

SITE = "https://thesoulgoodlife.in/"
NOINDEX_OK = {"404.html", "thank-you.html"}
NO_META_OK = {"404.html", "thank-you.html"}
VERIFY_FILES = re.compile(r"^google[0-9a-f]+\.html$")
BANNED = [r"\braw\b", r"\bunfiltered\b", r"\bunheated\b", r"\bunprocessed\b", r"\borganic\b",
          r"free delivery", r"free shipping", r"\bcures?\b", r"\bheals?\b"]
# Educational pages that legitimately discuss the word "raw" (pre-existing, reviewed by Alan).
BANNED_ALLOW_FILES = {"how-to-tell-if-honey-is-raw.html", "raw-honey-kerala.html"}
PRICES = {"Sidr": 599, "Wild": 299, "Puttu": 310, "Litchi": 480, "Amla": 499, "Garlic": 449, "Ginger": 449, "Black Forest": 571}

def run(*a):
    return subprocess.run(a, capture_output=True, text=True).stdout

def read(p):
    return open(p, encoding="utf-8").read()

def main():
    findings = []  # (severity, file, message)
    def add(sev, f, m): findings.append((sev, f, m))
    pages = sorted(glob.glob("*.html"))
    sm = read("sitemap.xml") if os.path.exists("sitemap.xml") else ""
    smurls = re.findall(r"<loc>([^<]+)</loc>", sm)
    if len(smurls) != len(set(smurls)): add("error", "sitemap.xml", "duplicate URLs in sitemap")
    smfiles = set()
    for u in smurls:
        if not u.startswith(SITE): add("error", "sitemap.xml", f"URL outside site: {u}"); continue
        rel = u[len(SITE):] or "index.html"
        smfiles.add(rel)
        if not os.path.exists(rel): add("error", "sitemap.xml", f"sitemap URL has no file: {u}")
    for m in re.findall(r"<lastmod>([^<]*)</lastmod>", sm):
        if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", m): add("error", "sitemap.xml", f"bad lastmod {m}")
    titles = collections.defaultdict(list); descs = collections.defaultdict(list)
    for p in pages:
        s = read(p)
        if VERIFY_FILES.match(p): continue
        robots = re.search(r'name="robots" content="([^"]*)"', s)
        noindex = bool(robots and "noindex" in robots.group(1).lower())
        if noindex and p not in NOINDEX_OK: add("error", p, "noindex directive on an indexable page")
        if p in smfiles and noindex: add("error", p, "noindex page is listed in sitemap")
        if p not in smfiles and p not in NOINDEX_OK: add("warn", p, "page not in sitemap.xml")
        if p in NO_META_OK: continue
        t = re.search(r"<title>(.*?)</title>", s, re.S)
        d = re.search(r'name="description" content="([^"]*)"', s)
        c = re.search(r'rel="canonical" href="([^"]*)"', s)
        if not t: add("error", p, "missing <title>")
        else:
            titles[t.group(1).strip()].append(p)
            if len(t.group(1)) > 70: add("warn", p, f"title long ({len(t.group(1))} chars)")
        if not d: add("error", p, "missing meta description")
        else:
            descs[d.group(1).strip()].append(p)
            if len(d.group(1)) > 170: add("warn", p, f"description long ({len(d.group(1))} chars)")
        exp = SITE + ("" if p == "index.html" else p)
        if not c: add("error", p, "missing canonical")
        elif c.group(1) != exp: add("error", p, f"canonical is {c.group(1)}, expected {exp}")
        if len(re.findall(r"<h1[\s>]", s)) != 1: add("warn", p, "page should have exactly one <h1>")
        for blk in re.findall(r'<script type="application/ld\+json">(.*?)</script>', s, re.S):
            try: json.loads(blk)
            except Exception as e: add("error", p, f"invalid JSON-LD: {e}")
        if re.search(r"aggregateRating|\"Review\"", s): add("error", p, "ratings/review markup present (not allowed until real reviews)")
        for ref in re.findall(r'(?:href|src)="([^"#?]+)', s):
            if re.match(r"^(https?:|mailto:|tel:|data:|//|javascript:)", ref): continue
            tgt = ref.lstrip("/")
            if tgt and not os.path.exists(tgt): add("error", p, f"broken local reference: {ref}")
    for k, v in titles.items():
        if len(v) > 1: add("error", ",".join(v), f"duplicate title: {k[:60]}")
    for k, v in descs.items():
        if len(v) > 1: add("warn", ",".join(v), f"duplicate description: {k[:60]}")
    # Claims: only lines ADDED in this change (so existing text does not flood trial reports)
    base = sys.argv[sys.argv.index("--base") + 1] if "--base" in sys.argv else None
    diff = run("git", "diff", "-U0", base + "...HEAD") if base else ""
    cur = None
    for line in diff.splitlines():
        if line.startswith("+++ b/"): cur = line[6:]
        elif line.startswith("+") and not line.startswith("+++") and cur and cur not in BANNED_ALLOW_FILES and cur.endswith((".html", ".txt", ".js")):
            for pat in BANNED:
                if re.search(pat, line, re.I): add("warn", cur, f"added line matches banned claim /{pat}/: {line[1:90].strip()}")
            if re.search(r"[0-9]{10}|[\w.]+@[\w.]+\.\w+", line) and "thesoulgoodlife" not in line and "example" not in line:
                add("warn", cur, "possible phone number or email added")
    # Price consistency on product pages
    for name, price in PRICES.items():
        f = {"Sidr": "sidr-honey.html", "Wild": "wild-honey.html", "Puttu": "puttu-honey.html",
             "Litchi": "litchi-honey.html", "Amla": "amla-honey.html",
             "Garlic": "garlic-honey.html", "Ginger": "ginger-honey.html", "Black Forest": "black-forest-honey.html"}[name]
        if os.path.exists(f) and f"₹{price}" not in read(f).replace("&#8377;", "₹").replace("₹ ", "₹"):
            add("warn", f, f"approved price ₹{price} not found on page")
    out = {"findings": findings}
    json.dump(out, open("checks-result.json", "w"), indent=1)
    for sev, f, m in findings: print(f"{sev.upper():5} {f}: {m}")
    print(f"\n{sum(1 for x in findings if x[0]=='error')} errors, {sum(1 for x in findings if x[0]=='warn')} warnings (trial mode, non-blocking)")

main()
