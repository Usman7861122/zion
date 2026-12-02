#!/usr/bin/env python3
"""ZION PT: pack every older page (text + the images it uses) into ONE file so it can move into the new website.
Changes nothing on the server except writing /var/www/zionpt/ops/legacy-export.tgz.
  python3 /var/www/zionpt/ops/export-legacy.py
"""
import os, re, json, shutil, tarfile, html
ROOT = "/var/www/zionpt-legacy"
OUT = os.path.expanduser("~/legacy-export"); DEST = "/var/www/zionpt/ops/legacy-export.tgz"
SKIP = {"wp-content", "wp-includes", "wp-admin", "wp-json", "feed", "comments", "author", "category", "tag", "page"}

def widget(h, name):
    m = re.search(r'<div class="elementor-element [^"]*elementor-widget-%s[^"]*"[^>]*>' % name, h)
    if not m: return None
    depth, i = 1, m.end()
    for t in re.finditer(r"<(/?)div\b", h[i:]):
        depth += -1 if t.group(1) else 1
        if depth == 0: return h[i:i + t.start()]
    return None

copied = {}
def local_file(u):
    u = html.unescape(u.strip()).split("?")[0]
    u = re.sub(r"^https?://(www\.)?zionpt\.com", "", u)
    if not u.startswith("/wp-content/"): return None
    p = os.path.join(ROOT, u.lstrip("/"))
    return (u, p) if os.path.isfile(p) else None

def new_name(u):
    parts = u.split("/")  # /wp-content/uploads/2022/05/file.jpg
    stem = "-".join(x for x in parts[3:] if x)
    return re.sub(r"[^A-Za-z0-9._-]", "-", stem).lower()

def fix_imgs(frag):
    def img(m):
        tag = m.group(0)
        src = None
        for a in ("data-lazy-src", "data-src", "src"):
            mm = re.search(r'\s%s="([^"]+)"' % a, tag)
            if mm and not mm.group(1).startswith("data:"): src = mm.group(1); break
        if not src: return ""
        lf = local_file(src)
        alt = re.search(r'\salt="([^"]*)"', tag); w = re.search(r'\swidth="(\d+)"', tag); hh = re.search(r'\sheight="(\d+)"', tag)
        if lf:
            n = new_name(lf[0]); copied[n] = lf[1]; new = "/images/blog/" + n
        else: new = html.unescape(src)
        return '<img src="%s" alt="%s"%s%s loading="lazy">' % (new, alt.group(1) if alt else "", ' width="%s"' % w.group(1) if w else "", ' height="%s"' % hh.group(1) if hh else "")
    frag = re.sub(r"<img\b[^>]*>", img, frag)
    frag = re.sub(r"<noscript>.*?</noscript>", "", frag, flags=re.S)
    frag = re.sub(r"<script\b.*?</script>", "", frag, flags=re.S)
    frag = re.sub(r"<style\b.*?</style>", "", frag, flags=re.S)
    frag = re.sub(r'href="https?://(www\.)?zionpt\.com(/[^"]*)"', r'href="\2"', frag)
    return frag

pages = []
for slug in sorted(os.listdir(ROOT)):
    p = os.path.join(ROOT, slug, "index.html")
    if slug in SKIP or not os.path.isfile(p): continue
    h = open(p, encoding="utf-8", errors="replace").read()
    if "ZION-BODY" in h:  # already restyled by the earlier script: use the backup
        b = os.path.expanduser("~/backup-legacy-pre-restyle/%s/index.html" % slug)
        if os.path.isfile(b): h = open(b, encoding="utf-8", errors="replace").read()
    title = re.search(r"<title>([^<]*)</title>", h); desc = re.search(r'<meta name="description" content="([^"]*)"', h)
    h1s = re.findall(r'<h1 class="elementor-heading-title[^>]*>(.*?)</h1>', h, re.S)
    body = widget(h, "theme-post-content"); mode = "post"
    if not body:
        mode = "page"
        a = h.find("</header>"); b = h.rfind("<footer")
        body = h[a + 9:b] if a != -1 and b != -1 else ""
    feat = widget(h, "theme-post-featured-image") or ""
    date = re.search(r'property="article:published_time" content="([^"]+)"', h)
    ld = re.findall(r'<script type="application/ld\+json"[^>]*>(.*?)</script>', h, re.S)
    pages.append({"slug": slug, "mode": mode, "title": html.unescape(title.group(1)) if title else slug, "description": html.unescape(desc.group(1)) if desc else "",
                  "h1": re.sub(r"<[^>]+>", "", h1s[-1]).strip() if h1s else "", "date": date.group(1)[:10] if date else "",
                  "feature": fix_imgs(feat), "body": fix_imgs(body), "ld": ld})
shutil.rmtree(OUT, ignore_errors=True); os.makedirs(OUT + "/images/blog")
for n, src in copied.items(): shutil.copy2(src, OUT + "/images/blog/" + n)
json.dump(pages, open(OUT + "/pages.json", "w", encoding="utf-8"), ensure_ascii=False)
with tarfile.open(DEST, "w:gz") as t: t.add(OUT, arcname="legacy-export")
mb = sum(os.path.getsize(os.path.join(OUT, "images/blog", n)) for n in copied) / 1e6
print("pages:", len(pages), "| post:", sum(1 for x in pages if x["mode"] == "post"), "| other pages:", [x["slug"] for x in pages if x["mode"] != "post"])
print("images:", len(copied), "files,", round(mb, 1), "MB")
print("file:", DEST, round(os.path.getsize(DEST) / 1e6, 1), "MB")
