"""Put the demo recipes' videos on Mux through the one-off `demo-media` server function:
download each clip, cut it, convert to H.264 MP4, upload it, then link it to its recipe."""
import json, os, subprocess, urllib.error, urllib.request

OUT = os.environ["OUT"]
FN = "https://ljgnbqcrkiwjvvelshoc.supabase.co/functions/v1/demo-media"
UA = {"User-Agent": "salt-app-media/1.0 (https://github.com/davschen/salt)"}
here = os.path.dirname(__file__)
picks = json.load(open(os.path.join(here, "picks.json")))
# recipe -> (clip title starts with, seconds to keep)
PLAN = {
    "r-chicken": ("如何烹調地道街頭小吃", 59),
    "r-gnocchi": ("Test Kitchen- Pork Belly", 42),
    "r-corn": ("Preparation of Bitterleaf", 47),
    "r-salmon": ("料理研究家がいつも", 56),
    "r-dal": ("このカレー", 33),
    "r-cake": ("Kuirado de lavaŝo en tandiro (Armenio) 01", 48),
}


def call(body):
    req = urllib.request.Request(FN, data=json.dumps(body).encode(), method="POST",
                                 headers={"Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=170) as r:
        return json.loads(r.read())


uploads = call({"step": "uploads"})
print("uploads for", list(uploads))
done = {}
for key, (prefix, keep) in PLAN.items():
    if key not in uploads:
        continue
    p = next(x for x in picks if x["title"].startswith(prefix))
    src, mp4 = f"/tmp/{key}.src", f"/tmp/{key}.mp4"
    with urllib.request.urlopen(urllib.request.Request(p["url"], headers=UA), timeout=300) as r, open(src, "wb") as f:
        f.write(r.read())
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", src, "-t", str(keep), "-c:v", "libx264", "-preset",
                    "veryfast", "-crf", "21", "-pix_fmt", "yuv420p", "-vf", "scale='min(1080,iw)':-2",
                    "-c:a", "aac", "-b:a", "128k", "-movflags", "+faststart", mp4], check=True)
    print(key, subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration,size", "-of", "csv=p=0", mp4],
                              capture_output=True, text=True).stdout.strip())
    try:
        with open(mp4, "rb") as f:
            req = urllib.request.Request(uploads[key]["url"], data=f.read(), method="PUT",
                                         headers={"Content-Type": "video/mp4"})
            urllib.request.urlopen(req, timeout=300).read()
    except urllib.error.HTTPError as e:
        print(key, "upload failed", e.code, e.read()[:500])
        continue
    print(key, "uploaded", os.path.getsize(mp4) // 1000, "kB")
    done[key] = uploads[key]["id"]

result = {}
for key, upload in done.items():
    result.update(call({"step": "attach", "uploads": {key: upload}}))
    print(key, result[key])
json.dump(result, open(f"{OUT}/result.json", "w"), indent=1)
