#!/usr/bin/env python3
"""List the live URLs to tell IndexNow about.
Usage: indexnow_urls.py changed <git-ref-before> <git-ref-after>   pages (.html) changed between two commits
       indexnow_urls.py all                                         every URL in sitemap.xml
Prints one URL per line. Read-only: it sends nothing."""
import re, subprocess, sys
SITE = "https://thesoulgoodlife.in/"
SKIP = {"404.html", "thank-you.html"}

def url_for(path):
    if path in SKIP or re.fullmatch(r"google[0-9a-f]+\.html", path): return None
    if not path.endswith(".html") or "/" in path: return None
    return SITE if path == "index.html" else SITE + path

def main():
    mode = sys.argv[1] if len(sys.argv) > 1 else ""
    if mode == "all":
        urls = re.findall(r"<loc>([^<]+)</loc>", open("sitemap.xml", encoding="utf-8").read())
    elif mode == "changed" and len(sys.argv) == 4:
        before, after = sys.argv[2], sys.argv[3]
        if set(before) == {"0"}: return  # first push of a branch: nothing to compare
        out = subprocess.run(["git", "diff", "--name-only", "--diff-filter=AM", before, after],
                             capture_output=True, text=True, check=True).stdout.split()
        urls = [u for u in map(url_for, out) if u]
    else:
        sys.exit(__doc__)
    for u in dict.fromkeys(urls): print(u)

if __name__ == "__main__":
    main()
