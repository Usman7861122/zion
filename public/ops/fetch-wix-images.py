#!/usr/bin/env python3
"""ZION PT: download the pictures that still live on the old Wix site, so our website does not depend on it.
Reads /var/www/zionpt/ops/wix-images.json (list of urls), writes /var/www/zionpt/ops/wix-images.tgz. Changes nothing else.
  python3 /var/www/zionpt/ops/fetch-wix-images.py
"""
import json, os, re, sys, tarfile, shutil, urllib.request, hashlib
HERE = os.path.dirname(os.path.abspath(__file__))
urls = json.load(open(os.path.join(HERE, "wix-images.json")))
OUT = os.path.expanduser("~/wix-images"); shutil.rmtree(OUT, ignore_errors=True); os.makedirs(OUT)
ok = {}; fail = []
for u in urls:
    # ask for the biggest version Wix has: drop the /v1/fill/... resize part
    base = re.sub(r"/v1/.*$", "", u)
    name = re.sub(r"[^A-Za-z0-9._-]", "-", base.rsplit("/", 1)[-1]).lower().replace("~mv2", "")
    got = False
    for cand in (base, u):
        try:
            req = urllib.request.Request(cand, headers={"User-Agent": "Mozilla/5.0"})
            data = urllib.request.urlopen(req, timeout=30).read()
            if len(data) > 500:
                open(os.path.join(OUT, name), "wb").write(data); ok[u] = name; got = True; break
        except Exception as e: err = str(e)
    if not got: fail.append((u, err))
json.dump(ok, open(os.path.join(OUT, "map.json"), "w"))
with tarfile.open(os.path.join(HERE, "wix-images.tgz"), "w:gz") as t: t.add(OUT, arcname="wix-images")
print("downloaded:", len(ok), "of", len(urls), "| failed:", len(fail))
for u, e in fail[:5]: print("FAILED", u[:90], e)
print("size MB:", round(os.path.getsize(os.path.join(HERE, "wix-images.tgz")) / 1e6, 1))
