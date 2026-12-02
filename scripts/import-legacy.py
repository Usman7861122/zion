#!/usr/bin/env python3
"""One-time import of the older WordPress pages into the new site.
Input: the export from the server (pages.json + images/). Output: src/data/legacy/pages.json and public/images/blog/.
Usage: python3 scripts/import-legacy.py /path/to/legacy-export"""
import sys, os, re, json, shutil, html
from bs4 import BeautifulSoup, NavigableString
src = sys.argv[1]
HERE = os.path.dirname(os.path.abspath(__file__)); REPO = os.path.dirname(HERE)
KEEP = {"h2","h3","h4","h5","h6","p","ul","ol","li","a","img","strong","b","em","i","br","table","thead","tbody","tr","th","td","blockquote","figure","figcaption","hr","sup","sub","iframe"}
ATTR = {"a": ["href","target","rel","title"], "img": ["src","alt","width","height","loading"], "td": ["colspan","rowspan"], "th": ["colspan","rowspan"], "iframe": ["src","title","loading","allowfullscreen"]}

def yt_id(u):
    u = u.replace("\\/", "/")
    m = re.search(r"(?:youtu\.be/|v=|embed/)([A-Za-z0-9_-]{6,})", u)
    return m.group(1) if m else None

def clean(raw):
    raw = html.unescape(raw) if False else raw
    soup = BeautifulSoup(raw, "lxml")
    for t in soup.select("[data-widget_type='video.default']"):
        m = re.search(r'"youtube_url":"([^"]+)"', t.get("data-settings", ""))
        vid = yt_id(m.group(1)) if m else None
        if vid:
            f = soup.new_tag("iframe", src="https://www.youtube-nocookie.com/embed/" + vid, title="Zion Physical Therapy exercise video", loading="lazy"); f["allowfullscreen"] = ""
            t.replace_with(f)
        else: t.decompose()
    for t in soup.find_all(["script","style","noscript","form","button","svg","h1"]): t.decompose()
    for t in soup.find_all(True):
        if t.name in KEEP:
            t.attrs = {k: v for k, v in t.attrs.items() if k in ATTR.get(t.name, [])}
            if t.name == "a" and t.get("href", "").startswith("tel:"): pass
        else:
            t.unwrap()
    out = str(soup.body.decode_contents()) if soup.body else str(soup)
    out = re.sub(r"<(p|h[2-6]|li|a)\b[^>]*>(\s|&nbsp;|<br\s*/?>)*</\1>", "", out)
    out = re.sub(r"\n\s*\n+", "\n", out).strip()
    return out

def key(tag):
    m = re.search(r'src="([^"]+)"', tag)
    return re.sub(r"-\d+x\d+(?=\.[a-z0-9]+$)", "", m.group(1).rsplit("/", 1)[-1].lower()) if m else None

def dedupe(body, feat):
    seen = set()
    if feat and key(feat): seen.add(key(feat))
    def one(m):
        k = key(m.group(0))
        if k and k in seen: return ""
        if k: seen.add(k)
        return m.group(0)
    body = re.sub(r"<img\b[^>]*>", one, body)
    for _ in range(3):
        body = re.sub(r"<a\b[^>]*>\s*</a>", "", body); body = re.sub(r"<(figure|p)\b[^>]*>\s*</\1>", "", body)
    return body

pages = json.load(open(os.path.join(src, "pages.json"), encoding="utf-8"))
res = []
for p in pages:
    body = clean(p["body"]); feat = clean(p["feature"]) if p["feature"] else ""
    fm = re.search(r"<img\b[^>]*>", feat)
    f = fm.group(0) if fm else ""
    res.append({"slug": p["slug"], "mode": p["mode"], "title": p["title"], "description": p["description"], "h1": p["h1"], "feature": f, "body": dedupe(body, f) if p["mode"] == "post" else body})
os.makedirs(os.path.join(REPO, "src/data/legacy"), exist_ok=True)
json.dump(res, open(os.path.join(REPO, "src/data/legacy/pages.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=0)
dst = os.path.join(REPO, "public/images/blog"); os.makedirs(dst, exist_ok=True)
for f in os.listdir(os.path.join(src, "images/blog")): shutil.copy2(os.path.join(src, "images/blog", f), dst)
print(len(res), "pages;", len(os.listdir(dst)), "images")
