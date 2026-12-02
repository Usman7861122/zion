#!/usr/bin/env python3
"""ZION PT: put the older articles into the new site design. Same address, same article text.
Safe by default: PREVIEW only. Add --apply to write. A backup of each file is saved first.
  python3 restyle-articles.py --only rib-subluxations-are-they-real            (preview)
  python3 restyle-articles.py --only rib-subluxations-are-they-real --apply    (do one page)
  python3 restyle-articles.py --apply                                          (do all articles)
  python3 restyle-articles.py --restore                                        (put the old pages back)
Run it from the server. It needs add-related-links.py in the same folder.
"""
import os, re, sys, shutil, argparse, importlib.util
HERE = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location("rel", os.path.join(HERE, "add-related-links.py"))
src = open(os.path.join(HERE, "add-related-links.py"), encoding="utf-8").read().split("ap = argparse")[0]
rel = type(sys)("rel"); exec(compile(src, "rel", "exec"), rel.__dict__)
ROOT = rel.ROOT
TEMPLATE = os.path.join(os.path.dirname(HERE), "ops", "article-shell", "index.html")
BACKUP = os.path.expanduser("~/backup-legacy-pre-restyle")

def widget(h, name):
    m = re.search(r'<div class="elementor-element [^"]*elementor-widget-%s[^"]*"[^>]*>' % name, h)
    if not m: return None
    depth, i = 1, m.end()
    for t in re.finditer(r"<(/?)div\b", h[i:]):
        depth += -1 if t.group(1) else 1
        if depth == 0: return h[i:i + t.start()]
    return None

def build(slug, i, old):
    body = widget(old, "theme-post-content")
    if not body or len(re.sub(r"<[^>]+>", "", body).strip()) < 300: return None, "NO BODY"
    h1s = re.findall(r'<h1 class="elementor-heading-title[^>]*>(.*?)</h1>', old, re.S)
    h1 = type("M", (), {"group": lambda self, n: h1s[-1]})() if h1s else None
    title = re.search(r"<title>([^<]*)</title>", old)
    if not h1 or not title: return None, "NO TITLE"
    desc = re.search(r'<meta name="description" content="([^"]*)"', old)
    feat = widget(old, "theme-post-featured-image") or ""
    if feat and feat.strip().count("<img") != 1: feat = ""
    ld = "".join(re.findall(r'<script type="application/ld\+json"[^>]*>.*?</script>', old, re.S))
    t = open(TEMPLATE, encoding="utf-8").read()
    canon = "https://zionpt.com/%s/" % slug
    t = t.replace('<meta name="robots" content="noindex">', "")
    t = t.replace("https://zionpt.com/ops/article-shell/", canon)
    t = t.replace("__TITLE__", title.group(1)).replace("__H1__", re.sub(r"<[^>]+>", "", h1.group(1)).strip() or title.group(1))
    if desc and desc.group(1).strip(): t = t.replace("__DESC__", desc.group(1))
    else: t = re.sub(r'<meta (name="description"|property="og:description"|name="twitter:description") content="__DESC__" ?/?>', "", t)
    block = rel.block(i)
    t = t.replace("__BODY__", feat + body + block)
    t = t.replace("</head>", ld + "</head>", 1)
    return t, "ok (body %d chars, featured image %s, schema blocks %d)" % (len(body), "yes" if feat else "no", len(re.findall("ld\\+json", ld)))

def main():
    ap = argparse.ArgumentParser(); ap.add_argument("--apply", action="store_true"); ap.add_argument("--restore", action="store_true"); ap.add_argument("--only", action="append")
    a = ap.parse_args()
    if a.restore:
        for s, _, _ in rel.ARTICLES:
            b = os.path.join(BACKUP, s, "index.html")
            if os.path.isfile(b): shutil.copy2(b, os.path.join(ROOT, s, "index.html")); print("restored", s)
        return
    if not os.path.isfile(TEMPLATE): sys.exit("Template not found: " + TEMPLATE)
    for i, (s, _, _) in enumerate(rel.ARTICLES):
        if a.only and s not in a.only: continue
        p = os.path.join(ROOT, s, "index.html")
        if not os.path.isfile(p): print("MISSING", s); continue
        old = open(p, encoding="utf-8").read()
        if "ZION-BODY" in old: print("already done", s); continue
        new, msg = build(s, i, old)
        if new is None: print("SKIP", s, "-", msg); continue
        print(("WRITE " if a.apply else "would restyle ") + s, "|", msg)
        if a.apply:
            d = os.path.join(BACKUP, s); os.makedirs(d, exist_ok=True)
            if not os.path.exists(os.path.join(d, "index.html")): shutil.copy2(p, os.path.join(d, "index.html"))
            open(p, "w", encoding="utf-8").write(new)
main()
