#!/usr/bin/env python3
"""Build the sticky PR comment from classify.json, checks-result.json and diff stats."""
import json, os, subprocess
def run(*a): return subprocess.run(a, capture_output=True, text=True).stdout
cl = json.load(open("classify.json"))
res = json.load(open("checks-result.json"))["findings"] if os.path.exists("checks-result.json") else []
errs = [f for f in res if f[0] == "error"]; warns = [f for f in res if f[0] == "warn"]
icon = {1: "🟢", 2: "🟡", 3: "🔴"}[cl["tier"]]
L = ["<!-- pr-checks-summary -->", "## PR summary and checks (trial mode, non-blocking)", "",
     f"**Classification:** {icon} {cl['label']}", "", "**Why:**"]
L += [f"- {r}" for r in cl["reasons"]] or ["- none"]
L += ["", f"**Files changed ({len(cl['files'])}):** " + ", ".join(f"`{f}`" for f in cl["files"][:25]) + (" …" if len(cl["files"]) > 25 else "")]
L += ["", f"**Site checks:** {len(errs)} errors, {len(warns)} warnings"]
for sev, f, m in (errs + warns)[:30]: L.append(f"- {'❌' if sev=='error' else '⚠️'} `{f}`: {m}")
if len(errs) + len(warns) > 30: L.append(f"- … and {len(errs)+len(warns)-30} more (see the job log)")
L += ["", "**Merge guidance:** " + ("This is commercially significant. Alan reviews and merges manually." if cl["tier"] == 3 else
      "Review as usual. Auto-merge is not enabled; this label is informational only."),
      "", "_Trial mode: these checks never block merging and nothing here deploys or publishes._"]
print("\n".join(L))
