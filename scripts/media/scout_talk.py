"""Find free-licensed recipe videos where the cook talks you through it, in English.

Searches Wikimedia Commons and DVIDS (US military, public domain), listens to each one with a small
speech model, and keeps those with enough instructions. Writes to $OUT: talkers.json (licence, link,
transcript with times) and sheet<i>.jpg (frames across the video, time stamped)."""
import json, os, re, subprocess, sys, time, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor

UA = {"User-Agent": "salt-app-media-scout/1.0 (https://github.com/davschen/salt)"}
OUT = os.environ["OUT"]
API = "https://commons.wikimedia.org/w/api.php"
BEGAN = time.time()
MIN, MAX = 30, 330  # seconds


def fetch(url):
    for wait in (2, 8, 20):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60) as r:
                return r.read().decode("utf-8", "replace")
        except Exception:  # noqa: BLE001
            time.sleep(wait)
    raise RuntimeError("no answer: " + url[:120])


def q(**p):
    d = {}
    for wait in (0, 5, 20):
        time.sleep(wait or 0.3)
        d = json.loads(fetch(API + "?" + urllib.parse.urlencode({**p, "format": "json"})))
        if "query" in d:
            return d
    print("no result:", str(p)[:120], str(d)[:200], flush=True)
    return {"query": {"search": [], "categorymembers": [], "pages": {}}}


def commons():
    titles, cats = set(), set()

    def walk(cat, depth):
        if cat in cats or depth > 3:
            return
        cats.add(cat)
        cont = {}
        while True:
            d = q(action="query", list="categorymembers", cmtitle=cat, cmlimit=500, **cont)
            for m in d["query"]["categorymembers"]:
                if m["ns"] == 6:
                    titles.add(m["title"])
                elif m["ns"] == 14:
                    walk(m["title"], depth + 1)
            if "continue" not in d:
                return
            cont = d["continue"]

    for c in ["Videos of cooking", "Videos of cooking recipes", "Videos of food preparation", "Videos of baking",
              "Videos of food", "Videos by Serious Eats", "Serious Eats", "Videos by America's Test Kitchen",
              "Videos of desserts", "Videos of meals", "Videos of cocktails"]:
        walk("Category:" + c, 0)
    for s in ["recipe", "\"how to make\"", "\"how to cook\"", "cooking", "chef", "\"food lab\"", "\"serious eats\"",
              "\"test kitchen\"", "kitchen", "baking", "homemade", "\"easy recipe\"", "ingredients tablespoon",
              "ingredients cup", "soup recipe", "salad recipe", "chicken recipe", "pasta recipe", "bread recipe",
              "cookies recipe", "cake recipe", "vegan recipe", "\"healthy recipe\"", "breakfast recipe", "sauce recipe",
              "smoothie", "tacos", "curry recipe", "\"cook with\"", "\"cooking with\"", "\"let's make\"", "grilling"]:
        for off in (0, 250):
            d = q(action="query", list="search", srsearch=f"filetype:video {s}", srnamespace=6, srlimit=250, sroffset=off)
            got = [m["title"] for m in d["query"]["search"]]
            titles.update(got)
            if len(got) < 250:
                break
    print("commons titles", len(titles), flush=True)
    rows, titles = [], sorted(titles)
    # First the lengths alone (cheap), then the details of the ones that fit.
    right = []
    for i in range(0, len(titles), 40):
        try:
            d = q(action="query", titles="|".join(titles[i:i + 40]), prop="imageinfo", iiprop="size|mediatype")
        except RuntimeError as e:
            print(str(e)[:150], flush=True)
            continue
        for p in d["query"]["pages"].values():
            v = (p.get("imageinfo") or [{}])[0]
            if v.get("mediatype") == "VIDEO" and MIN <= (v.get("duration") or 0) <= MAX and (v.get("height") or 0) >= 360:
                right.append(p["title"])
    print("right length", len(right), flush=True)
    for i in range(0, len(right), 8):
        try:
            d = q(action="query", titles="|".join(right[i:i + 8]), prop="videoinfo",
                  viprop="url|size|mediatype|extmetadata|derivatives", viextmetadatafilter="LicenseShortName|Artist|ImageDescription")
        except RuntimeError as e:
            print(str(e)[:150], flush=True)
            continue
        for p in d["query"]["pages"].values():
            v = (p.get("videoinfo") or [{}])[0]
            if v.get("mediatype") != "VIDEO" or not MIN <= (v.get("duration") or 0) <= MAX:
                continue
            meta = v.get("extmetadata", {})
            val = lambda k: re.sub("<[^>]+>", "", str(meta.get(k, {}).get("value") or "")).strip()
            small = sorted((x for x in v.get("derivatives", []) if x.get("height") and x["height"] >= 200 and x.get("src")),
                           key=lambda x: x["height"])
            rows.append({"source": "commons", "title": p["title"].removeprefix("File:"), "licence": val("LicenseShortName"),
                         "author": val("Artist")[:120], "duration": round(v["duration"], 1), "width": v.get("width"),
                         "height": v.get("height"), "url": v["url"], "small": small[0]["src"] if small else v["url"],
                         "page": v.get("descriptionurl"), "desc": val("ImageDescription")[:600]})
    return rows


def dvids():
    ids = set()
    for term in ["recipe", "healthy recipe", "cooking demo", "how to make recipe", "nutrition kitchen recipe",
                 "commissary recipe", "dietitian recipe", "cooking tips", "history galley", "cooking with chef"]:
        for page in range(1, 5):
            try:
                html = fetch("https://www.dvidshub.net/search/?" + urllib.parse.urlencode(
                    {"q": term, "filter[type]": "video", "page": page}))
            except RuntimeError as e:
                print(e)
                break
            found = re.findall(r"/video/(\d+)", html)
            if not found:
                print("dvids", term, page, len(html), re.sub(r"\s+", " ", re.sub("<[^>]+>", " ", html))[:200], flush=True)
                break
            ids.update(found)
    print("dvids ids", len(ids), flush=True)

    def one(vid):
        try:
            html = fetch(f"https://www.dvidshub.net/video/{vid}")
        except RuntimeError:
            return None
        title = re.search(r"<title>\s*DVIDS - Video - (.*?)</title>", html, re.S)
        length = re.search(r"Length:.{0,200}?(\d\d):(\d\d):(\d\d)", html, re.S)
        mp4 = re.findall(r'https://[^"\'\s\\]+\.mp4', html)
        if not (title and length and mp4) or "contains copyrighted" in html:
            return None
        h, m, s = map(int, length.groups())
        return {"source": "dvids", "title": title.group(1).strip(), "licence": "Public domain", "author": "US military (DVIDS)",
                "duration": h * 3600 + m * 60 + s, "width": None, "height": None, "url": mp4[0], "small": mp4[0],
                "page": f"https://www.dvidshub.net/video/{vid}", "desc": ""}

    with ThreadPoolExecutor(6) as pool:
        rows = [r for r in pool.map(one, sorted(ids)) if r]
    return [r for r in rows if MIN <= r["duration"] <= MAX]


rows = []
for name, find in (("commons", commons),):
    try:
        got = find()
        print(name, len(got), "of the right length", flush=True)
        rows += got
    except Exception as e:  # noqa: BLE001
        print(name, "failed:", repr(e), flush=True)
FREE = re.compile(r"^(cc0|cc by|public domain|pd|cc-by|no restrictions)", re.I)
NOT = re.compile(r"NC|ND")
rows = [r for r in rows if FREE.match(r["licence"]) and not NOT.search(r["licence"]) and (r["height"] or 480) >= 360]
FOOD = re.compile(r"recip|cook|bak|food|kitchen|chef|sauce|soup|salad|chicken|beef|pork|fish|salmon|egg|bread|cake|cooki|pasta|"
                  r"rice|curry|cheese|sandwich|pizza|taco|smoothie|dessert|meal|breakfast|dinner|vegetable|grill|roast|"
                  r"potato|bean|noodle|pancake|chocolate|butter|dough|pie|snack|stew|dish|ingredient", re.I)
rows = [r for r in rows if FOOD.search(r["title"] + " " + r["desc"])]
rows.sort(key=lambda r: r["source"] == "dvids")
print(len(rows), "to listen to", flush=True)
json.dump(rows, open(f"{OUT}/all.json", "w"), indent=0, ensure_ascii=False)

subprocess.run([sys.executable, "-m", "pip", "install", "-q", "--break-system-packages", "faster-whisper"], check=True)
import site  # noqa: E402
sys.path.append(site.getusersitepackages())
from faster_whisper import WhisperModel  # noqa: E402

DO = re.compile(r"\b(add|mix|stir|chop|slice|cook|bake|heat|pour|combine|whisk|place|put|season|cut|fry|boil|simmer|preheat|"
                r"spread|fold|roll|drain|serve|take|melt|toast|grill|sprinkle|blend|cover|flip|let it)\b", re.I)


def sound(arg):
    i, r = arg
    wav = f"/tmp/a{i}.wav"
    done = subprocess.run(["ffmpeg", "-v", "error", "-y", "-user_agent", UA["User-Agent"], "-i", r["small"], "-vn", "-ac", "1",
                           "-ar", "16000", "-t", str(MAX), wav], capture_output=True, timeout=240)
    return wav if done.returncode == 0 and os.path.exists(wav) and os.path.getsize(wav) > 100_000 else None


tiny, good = WhisperModel("tiny", compute_type="int8"), WhisperModel("small.en", compute_type="int8")
kept = []
with ThreadPoolExecutor(3) as pool:
    jobs = [(r, pool.submit(sound, (i, r))) for i, r in enumerate(rows)]
    for r, job in jobs:
        if time.time() - BEGAN > 23 * 60:
            print("out of time at", r["title"])
            break
        try:
            wav = job.result(timeout=260)
            if not wav:
                continue
            quick, info = tiny.transcribe(wav, vad_filter=True, beam_size=1)
            if info.language != "en":
                os.remove(wav)
                continue
            words = " ".join(s.text for s in quick)
            rate, does = len(words.split()) / r["duration"] * 60, len(DO.findall(words))
            if rate < 55 or does < 6:
                os.remove(wav)
                continue
            segs, _ = good.transcribe(wav, vad_filter=True, beam_size=1)
            r["cues"] = [[round(s.start, 1), round(s.end, 1), s.text.strip()] for s in segs]
            r["words_a_minute"], r["instructions"] = round(rate), does
            n = len(kept)
            every = r["duration"] / 24
            subprocess.run(["ffmpeg", "-v", "error", "-y", "-user_agent", UA["User-Agent"], "-i", r["small"], "-vf",
                            f"fps=1/{every},scale=240:-2,drawtext=text='%{{pts\\:hms}}':x=4:y=4:fontsize=16:fontcolor=yellow:"
                            "box=1:boxcolor=black@0.6,tile=6x4", "-frames:v", "1", "-q:v", "4", f"{OUT}/sheet{n}.jpg"], timeout=240)
            r["sheet"] = n
            kept.append(r)
            print(n, round(r["duration"]), r["licence"], r["title"][:80], "|", round(rate), does, flush=True)
            json.dump(kept, open(f"{OUT}/talkers.json", "w"), indent=1, ensure_ascii=False)
            os.remove(wav)
        except Exception as e:  # noqa: BLE001
            print("skipped", r["title"][:60], repr(e)[:120], flush=True)
print(len(kept), "talkers")
