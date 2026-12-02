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
import html as _h2
HERE = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location("rel", os.path.join(HERE, "add-related-links.py"))
src = open(os.path.join(HERE, "add-related-links.py"), encoding="utf-8").read().split("ap = argparse")[0]
rel = type(sys)("rel"); exec(compile(src, "rel", "exec"), rel.__dict__)
ROOT = rel.ROOT
TEMPLATE = os.path.join(os.path.dirname(HERE), "ops", "article-shell", "index.html")
BACKUP = os.path.expanduser("~/backup-legacy-pre-restyle")
TOPIC = {k: v for k, v in zip("wmaoevkg", ["Women’s health", "Men’s pelvic health", "Bladder and bowel", "Orthopedic and running", "Ehlers-Danlos and hypermobility", "Dizziness and vestibular", "Children and development", "General care"])}

TITLES = {'10-reasons-to-see-a-pelvic-health-physical-therapist-after-c-section': '10 Reasons to See a Pelvic PT After C-Section', '106-2': 'Abdominophrenic Dyssynergia: A Case Study', '5-exercises-to-re-establish-core-strength-after-vaginal-delivery-or-c-section': '5 Core Exercises After Birth or C-Section', '8-things-you-should-know-about-trigger-point-dry-needling-intramuscular-manual-therapy-tpdn': 'Trigger Point Dry Needling: 8 Things to Know', 'attention-male-cyclists-10-signs-its-time-to-speak-to-a-pelvic-floor-pt': 'Male Cyclists: 10 Signs to See a Pelvic PT', 'dry-needling-for-tight-neck-muscles-near-me-targeted-relief-for-chronic-neck-pain-stiffness': 'Dry Needling for Tight Neck Muscles', 'e-sports-preventing-orthopedic-injuries-and-improving-performance-in-video-games': 'E-Sports: Preventing Orthopedic Injuries', 'how-can-pediatric-physical-therapy-help-children-with-core-strength': 'Pediatric PT and Core Strength in Children', 'osgood-schlatters-disease-the-role-of-physical-therapy-in-recovery': 'Osgood-Schlatter’s Disease and PT', 'pain-with-sex-during-menopause-understanding-and-overcoming-intimacy-challenges': 'Pain with Sex During Menopause', 'physical-therapy-telehealth-visits-what-can-be-accomplished': 'Physical Therapy Telehealth Visits', 'postnatal-core-separation-assessment-on-the-uws-restoring-your-abdominal-strength-after-childbirth': 'Postnatal Core Separation Assessment', 'running-strong-through-the-trimesters-a-therapists-perspective': 'Running Strong Through the Trimesters', 'sharp-tailbone-pain-when-sitting-how-upper-east-side-physical-therapy-restores-comfort': 'Sharp Tailbone Pain When Sitting?', 'the-female-pelvic-floor-adapted-from-herman-and-wallace-institute': 'The Female Pelvic Floor'}

def widget(h, name):
    m = re.search(r'<div class="elementor-element [^"]*elementor-widget-%s[^"]*"[^>]*>' % name, h)
    if not m: return None
    depth, i = 1, m.end()
    for t in re.finditer(r"<(/?)div\b", h[i:]):
        depth += -1 if t.group(1) else 1
        if depth == 0: return h[i:i + t.start()]
    return None

def imgkey(tag):
    m = re.search(r'\bsrc="([^"]+)"', tag)
    if not m: return None
    u = m.group(1).split("?")[0]
    return re.sub(r"-\d+x\d+(?=\.[a-z]+$)", "", u.rsplit("/", 1)[-1].lower())

def dedupe(body, feat):
    """Remove images that show the same picture twice (also the featured image repeated in the text)."""
    seen = set()
    fm = re.search(r"<img\b[^>]*>", feat or "")
    if fm and imgkey(fm.group(0)): seen.add(imgkey(fm.group(0)))
    removed = [0]
    def one(m):
        k = imgkey(m.group(0))
        if k and k in seen: removed[0] += 1; return ""
        if k: seen.add(k)
        return m.group(0)
    body = re.sub(r"<img\b[^>]*>", one, body)
    for _ in range(3):
        body = re.sub(r"<a\b[^>]*>\s*</a>", "", body)
        body = re.sub(r"<(figure|p|div)\b[^>]*>\s*(<br\s*/?>\s*)*</\1>", "", body)
    return body, removed[0]

def make_desc(body, old_desc):
    import html as _h
    text = _h.unescape(re.sub(r"<[^>]+>", " ", body)); text = re.sub(r"\s+", " ", text).strip()
    od = _h.unescape(old_desc or "").strip()
    if 110 <= len(od) <= 160 and text[:50].lower() not in od.lower(): return _h.escape(od, quote=True), "kept"
    sents = [x.strip() for x in re.split(r"(?<=[.!?])\s+", text) if len(x.strip()) > 25 and not x.strip().startswith(("“", '"', "‘"))]
    out = ""
    for x in sents:
        cand = (out + " " + x).strip()
        if len(cand) > 160: break
        out = cand
        if len(out) >= 110: break
    if len(out) < 110:
        nxt = next((x for x in sents if x not in out), "")
        out = (out + " " + nxt).strip()[:157].rsplit(" ", 1)[0].rstrip(",;:.") + "…"
    if not 110 <= len(out) <= 160:
        out = (sents[0] if sents else text)[:157].rsplit(" ", 1)[0].rstrip(",;:") + "…"
    return _h.escape(out, quote=True), "new"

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
    body, dups = dedupe(body, feat)
    t = open(TEMPLATE, encoding="utf-8").read()
    canon = "https://zionpt.com/%s/" % slug
    t = t.replace('<meta name="robots" content="noindex">', "")
    t = t.replace("https://zionpt.com/ops/article-shell/", canon)
    newt = (TITLES[slug] + " | Zion PT") if slug in TITLES else rel.new_title(title.group(1))
    t = t.replace("__TITLE__", newt).replace("__H1__", re.sub(r"<[^>]+>", "", h1.group(1)).strip() or title.group(1))
    dtext, dstate = make_desc(body, desc.group(1) if desc else "")
    t = t.replace("__DESC__", dtext)
    slug_, title_, g = rel.ARTICLES[i]
    sv = rel.service_for(slug_, title_, g)
    picks = rel.related(i)
    words = len(re.sub(r"<[^>]+>", " ", body).split())
    import html as _h
    rep = {"__TOPIC__": TOPIC[g], "__READ__": str(max(1, round(words / 220))), "__R1_HREF__": sv[0], "__R1_TITLE__": sv[1]}
    for n, (ps, pt, _) in enumerate(picks[:2], 2): rep["__R%d_HREF__" % n] = "/%s/" % ps; rep["__R%d_TITLE__" % n] = _h.escape(pt)
    for n in (2, 3):
        if "__R%d_HREF__" % n not in rep: rep["__R%d_HREF__" % n] = "/blog/"; rep["__R%d_TITLE__" % n] = "Browse all articles"
    for k, v in rep.items(): t = t.replace(k, v)
    t = t.replace("__FEATURED__", feat)
    if not feat: t = t.replace('<div class="article-hero', '<div hidden class="article-hero', 1)
    t = t.replace("__BODY__", body)
    t = t.replace("</head>", ld + "</head>", 1)
    return t, "ok | title: %s | description %s (%d chars): %s | body %d chars, image %s, repeats removed %d, schema %d" % (_h2.unescape(newt), dstate, len(_h2.unescape(dtext)), _h2.unescape(dtext)[:70], len(body), "yes" if feat else "no", dups, len(re.findall("ld\\+json", ld)))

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
