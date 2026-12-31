#!/usr/bin/env python3
"""Classify a PR's changed files. Usage: pr_classify.py <base-ref>. Output JSON to stdout."""
import json, re, subprocess, sys
base = sys.argv[1]
def run(*a): return subprocess.run(a, capture_output=True, text=True).stdout
files = [l.split("\t") for l in run("git", "diff", "--name-status", base + "...HEAD").splitlines() if l]
COMMERCIAL = re.compile(r"^(index\.html|thank-you\.html|(sidr|wild|puttu|litchi|amla|garlic|ginger|black-forest)-honey\.html|js/(products|ref|analytics)\.js|"
    r"(privacy-policy|terms|refund-policy|shipping-policy)\.html|CNAME|\.github/.*|scripts/.*|assets/img/(jars|chapters|scene)/.*|.*\.(webp|png|jpg|jpeg|svg|pdf))$")
CONTENT = re.compile(r"^(faq|about|contact|honey-guide|christmas-honey-gift|buy-.*|honey-.*|how-.*|which-.*|why-.*|what-.*|sidr-.*|raw-.*|llms)\.(html|txt)$")
reasons = []; tier = 1
def bump(t, why):
    global tier
    tier = max(tier, t); reasons.append(why)
patch = run("git", "diff", "-U0", base + "...HEAD")
for st, *rest in files:
    f = rest[-1]
    if COMMERCIAL.match(f): bump(3, f"{f}: commercially significant path")
    elif f == "sitemap.xml" or f == "robots.txt": 
        pass
    elif CONTENT.match(f): bump(2, f"{f}: content page")
    else: bump(3, f"{f}: unclassified path, treated as commercial")
added = [l[1:] for l in patch.splitlines() if l.startswith("+") and not l.startswith("+++")]
removed = [l[1:] for l in patch.splitlines() if l.startswith("-") and not l.startswith("---")]
if any(re.search(r"₹\s*\d|Rs\.?\s*\d|\bprice\b|\"price\"", l, re.I) for l in added + removed):
    bump(3, "diff touches a price or price-related line")
if any(re.search(r"deliver|shipping|cancel|refund|origin|packed in|ingredient|certif", l, re.I) for l in added + removed):
    bump(3 if tier >= 3 else 2, "diff mentions delivery, origin, ingredient or policy wording; review facts")
if any("<h1" in l or "<title>" in l or "name=\"description\"" in l for l in added + removed) and tier < 2:
    bump(2, "title, description or heading text changed")
if tier == 1 and not reasons: reasons.append("only sitemap, robots or non-content changes")
names = {1: "Routine technical maintenance", 2: "Content change (review)", 3: "Commercially significant (Alan merges manually)"}
print(json.dumps({"tier": tier, "label": names[tier], "files": [f[-1] for f in files], "reasons": sorted(set(reasons))}))
