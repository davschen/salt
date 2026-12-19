"""Download each clip in picks.json and save a contact sheet (a frame every 2 s, time stamped)
plus ffprobe details, so an agent can see what happens when and write chapters."""
import json, os, subprocess, urllib.request

OUT = os.environ["OUT"]
UA = {"User-Agent": "salt-app-media/1.0 (https://github.com/davschen/salt)"}
picks = json.load(open(os.path.join(os.path.dirname(__file__), "picks.json")))
info = []
for i, p in enumerate(picks):
    src = f"/tmp/clip{i}"
    try:
        with urllib.request.urlopen(urllib.request.Request(p["url"], headers=UA), timeout=300) as r, open(src, "wb") as f:
            f.write(r.read())
        probe = json.loads(subprocess.run(["ffprobe", "-v", "quiet", "-print_format", "json", "-show_format",
                                           "-show_streams", src], capture_output=True, text=True).stdout)
        v = next(s for s in probe["streams"] if s["codec_type"] == "video")
        rows = -(-int(float(probe["format"]["duration"]) / 2 + 1) // 6)
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", src, "-vf",
                        "fps=1/2,scale=240:-2,drawtext=text='%{pts\\:hms}':x=4:y=4:fontsize=18:fontcolor=yellow:box=1:boxcolor=black@0.6,"
                        f"tile=6x{rows}", "-frames:v", "1", "-q:v", "4", f"{OUT}/sheet{i}.jpg"], check=True)
        info.append({"i": i, "title": p["title"], "codec": v["codec_name"], "w": v["width"], "h": v["height"],
                     "duration": float(probe["format"]["duration"]),
                     "audio": any(s["codec_type"] == "audio" for s in probe["streams"])})
    except Exception as e:  # noqa: BLE001
        info.append({"i": i, "title": p["title"], "error": str(e)})
    print(info[-1])
json.dump(info, open(f"{OUT}/info.json", "w"), indent=1, ensure_ascii=False)
