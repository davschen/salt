"""Find candidate recipe videos (20 s to 3 min) with licences salt may use.

Sources: Wikimedia Commons cooking video categories (public domain, CC0, CC BY, CC BY-SA) and
DVIDS (US military, public domain). Writes $OUT/candidates.json, sorted vertical first.
"""
import json
import os
import re
import urllib.parse
import urllib.request

UA = {"User-Agent": "salt-app-media-scout/1.0 (https://github.com/davschen/salt)"}
OUT = os.environ["OUT"]


def fetch(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60) as r:
        return r.read().decode("utf-8", "replace")


def commons():
    api = "https://commons.wikimedia.org/w/api.php"

    def q(**p):
        return json.loads(fetch(api + "?" + urllib.parse.urlencode({**p, "format": "json"})))

    seen, files = set(), set()

    def walk(cat, depth):
        if cat in seen or depth > 2:
            return
        seen.add(cat)
        cont = {}
        while True:
            d = q(action="query", list="categorymembers", cmtitle=cat, cmlimit=500, **cont)
            for m in d["query"]["categorymembers"]:
                if m["ns"] == 6:
                    files.add(m["title"])
                elif m["ns"] == 14:
                    walk(m["title"], depth + 1)
            if "continue" not in d:
                break
            cont = d["continue"]

    for c in ["Category:Videos of cooking recipes", "Category:Videos of cooking",
              "Category:Videos of food preparation", "Category:Videos of baking"]:
        walk(c, 0)
    rows, titles = [], sorted(files)
    for i in range(0, len(titles), 40):
        d = q(action="query", titles="|".join(titles[i:i + 40]), prop="imageinfo",
              iiprop="url|size|mediatype|extmetadata")
        for p in d["query"]["pages"].values():
            ii = (p.get("imageinfo") or [{}])[0]
            if ii.get("mediatype") != "VIDEO":
                continue
            meta = ii.get("extmetadata", {})
            val = lambda k: re.sub("<[^>]+>", "", (meta.get(k, {}).get("value") or "")).strip()
            rows.append({
                "source": "commons", "title": p["title"].removeprefix("File:"),
                "licence": val("LicenseShortName"), "author": val("Artist")[:120],
                "duration": round(ii.get("duration") or 0), "width": ii.get("width"),
                "height": ii.get("height"), "size_mb": round((ii.get("size") or 0) / 1e6, 1),
                "url": ii.get("url"), "page": ii.get("descriptionurl"),
                "desc": val("ImageDescription")[:240],
            })
    return rows


def dvids():
    rows, ids = [], set()
    for term in ["nutrition kitchen recipe", "recipe", "healthy recipe", "cooking demo"]:
        for page in (1, 2):
            html = fetch("https://www.dvidshub.net/search/?" + urllib.parse.urlencode(
                {"q": term, "filter[type]": "video", "page": page}))
            ids.update(re.findall(r'href="/video/(\d+)/', html))
    for vid in sorted(ids)[:80]:
        try:
            html = fetch(f"https://www.dvidshub.net/video/{vid}")
        except Exception as e:  # noqa: BLE001
            print("dvids", vid, e)
            continue
        title = re.search(r"<title>DVIDS - Video - (.*?)</title>", html)
        length = re.search(r"Length:\s*</[^>]+>\s*<[^>]+>\s*(\d\d):(\d\d):(\d\d)", html) or \
            re.search(r"(\d\d):(\d\d):(\d\d)", html[html.find("Length"):] if "Length" in html else "")
        mp4 = re.findall(r'(https://[^"\']+\.mp4)', html)
        dur = int(length.group(1)) * 3600 + int(length.group(2)) * 60 + int(length.group(3)) if length else 0
        rows.append({
            "source": "dvids", "title": title.group(1) if title else vid, "licence": "Public domain",
            "author": "US Department of Defense (DVIDS)", "duration": dur, "width": None,
            "height": None, "size_mb": None, "url": mp4[0] if mp4 else None,
            "page": f"https://www.dvidshub.net/video/{vid}", "desc": "",
        })
    return rows


rows = []
for name, fn in (("commons", commons), ("dvids", dvids)):
    try:
        got = fn()
        print(name, len(got))
        rows += got
    except Exception as e:  # noqa: BLE001
        print(name, "failed:", e)

ok = [r for r in rows if 20 <= (r["duration"] or 0) <= 180]
ok.sort(key=lambda r: (not (r["height"] or 0) > (r["width"] or 1), r["source"], r["duration"]))
json.dump(ok, open(os.path.join(OUT, "candidates.json"), "w"), indent=1, ensure_ascii=False)
print(len(ok), "candidates between 20 s and 3 min")
