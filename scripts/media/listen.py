"""Listen to the videos in talk_picks.json (plus a few searched for here) and keep those where someone
gives cooking instructions in English. Writes talkers.json (with the transcript) and sheet<i>.jpg."""
import json, os, re, site, subprocess, sys, time, urllib.parse, urllib.request, wave

OUT = os.environ["OUT"]
HERE = os.path.dirname(os.path.abspath(__file__))
UA = "salt-app-media-scout/1.0 (https://github.com/davschen/salt)"
BEGAN = time.time()
rows = json.load(open(f"{HERE}/talk_picks.json"))


def get(url, path=None):
    for wait in (3, 15, 40, 60):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": UA}), timeout=120) as r:
                data = r.read()
            if path:
                open(path, "wb").write(data)
            return data
        except Exception as e:  # noqa: BLE001
            last = e
            time.sleep(wait)
    raise RuntimeError(repr(last)[:100])


def q(**p):
    for wait in (0, 10, 30):
        time.sleep(wait)
        d = json.loads(get("https://commons.wikimedia.org/w/api.php?" + urllib.parse.urlencode({**p, "format": "json"})))
        if "query" in d:
            return d["query"]
    return {}


more = {"File:The Best Way Of Making The Ultimate Grilled Cheese Sandwich.webm",
        "File:How To Make Perfect Kenyan Beef Kebabs-- Beef Kebab Recipe- Restaurant Style Kenyan Kebab.webm"}
for s in ['"English Final" USDA', '"English Rd3"', 'USDAgov "Food Demo"', "USDAgov recipe", '"Serious Eats"', '"Food Lab"',
          "recipe cook English", '"in this video" recipe', '"easy recipe"', '"how to cook"']:
    got = [m["title"] for m in q(action="query", list="search", srsearch="filetype:video " + s, srnamespace=6, srlimit=60).get("search", [])]
    print("search", s, len(got), flush=True)
    more.update(got)
have = {r["title"] for r in rows} | {r["title"] for r in json.load(open(f"{HERE}/talk_seen.json"))}
more = [t for t in more if t.removeprefix("File:") not in have]
for i in range(0, len(more), 8):
    try:
        pages = q(action="query", titles="|".join(more[i:i + 8]), prop="videoinfo", viprop="url|size|mediatype|extmetadata|derivatives",
                  viextmetadatafilter="LicenseShortName|Artist|ImageDescription").get("pages", {})
    except RuntimeError as e:
        print(e, flush=True)
        continue
    for p in pages.values():
        v = (p.get("videoinfo") or [{}])[0]
        if v.get("mediatype") != "VIDEO" or not 30 <= (v.get("duration") or 0) <= 330 or (v.get("height") or 0) < 360:
            continue
        m = v.get("extmetadata", {})
        val = lambda k: re.sub("<[^>]+>", "", str(m.get(k, {}).get("value") or "")).strip()
        small = sorted((x for x in v.get("derivatives", []) if (x.get("height") or 0) >= 200 and x.get("src")), key=lambda x: x["height"])
        if re.match(r"(?i)cc0|cc by|public domain", val("LicenseShortName")) and not re.search("NC|ND", val("LicenseShortName")):
            rows.append({"source": "commons", "title": p["title"].removeprefix("File:"), "licence": val("LicenseShortName"),
                         "author": val("Artist")[:120], "duration": round(v["duration"], 1), "width": v["width"], "height": v["height"],
                         "url": v["url"], "small": small[0]["src"] if small else v["url"], "page": v["descriptionurl"],
                         "desc": val("ImageDescription")[:600]})
print(len(rows), "to listen to", flush=True)

subprocess.run([sys.executable, "-m", "pip", "install", "-q", "--break-system-packages", "faster-whisper", "numpy"], check=True)
sys.path.append(site.getusersitepackages())
import numpy as np  # noqa: E402
from faster_whisper import WhisperModel  # noqa: E402

DO = re.compile(r"\b(add|mix|stir|chop|slice|cook|bake|heat|pour|combine|whisk|place|put|season|cut|fry|boil|simmer|preheat|spread|"
                r"fold|roll|drain|serve|take|melt|toast|grill|sprinkle|blend|cover|flip)\b", re.I)
model, kept, said = WhisperModel("base", compute_type="int8"), [], []
for i, r in enumerate(rows):
    if time.time() - BEGAN > 25 * 60:
        print("out of time at", i, r["title"], flush=True)
        break
    src, wav = f"/tmp/v{i}", f"/tmp/v{i}.wav"
    try:
        get(r["small"], src)
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", src, "-vn", "-ac", "1", "-ar", "16000", wav], check=True, capture_output=True)
        with wave.open(wav) as w:
            pcm = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float32) / 32768
        segs, info = model.transcribe(pcm, vad_filter=True, beam_size=1)
        cues = [[round(s.start, 1), round(s.end, 1), s.text.strip()] for s in segs]
        words = " ".join(c[2] for c in cues)
        rate, does = round(len(words.split()) / r["duration"] * 60), len(DO.findall(words))
        said.append([r["title"], info.language, rate, does])
        ok = info.language == "en" and rate >= 45 and does >= 5
        print("KEEP" if ok else "no  ", i, round(r["duration"]), info.language, rate, does, r["title"][:90], flush=True)
        if ok:
            every, n = r["duration"] / 24, len(kept)
            subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", src, "-vf", f"fps=1/{every},scale=240:-2,drawtext=text='%{{pts\\:hms}}':"
                            "x=4:y=4:fontsize=16:fontcolor=yellow:box=1:boxcolor=black@0.6,tile=6x4", "-frames:v", "1", "-q:v", "4",
                            f"{OUT}/sheet{n}.jpg"])
            kept.append({**r, "sheet": n, "rate": rate, "does": does, "cues": cues})
            json.dump(kept, open(f"{OUT}/talkers.json", "w"), indent=1, ensure_ascii=False)
    except Exception as e:  # noqa: BLE001
        print("skip", i, r["title"][:60], repr(e)[:160], flush=True)
    for f in (src, wav):
        if os.path.exists(f):
            os.remove(f)
json.dump(said, open(f"{OUT}/said.json", "w"), ensure_ascii=False)
print(len(kept), "kept")
