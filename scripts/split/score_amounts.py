"""How close Salt's guesses at amounts and at how many it feeds come to the recipe the video's own maker
published (amounts.json: pattern, amount, unit, grams a cup, grams each). Gets the videos and what's said in them,
then score_amounts.ts asks. The makers are USDA and Serious Eats."""
import json, os, subprocess, sys, urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
UA = {"User-Agent": "salt-app-media/1.0 (https://github.com/davschen/salt)"}
KEEP = 180
truth = json.load(open(f"{HERE}/amounts.json"))
os.makedirs("/tmp/videos", exist_ok=True)
subprocess.run([sys.executable, "-m", "pip", "install", "-q", "--break-system-packages", "--target", "/tmp/py", "faster-whisper", "av<17"], check=True)
sys.path.insert(0, "/tmp/py")
from faster_whisper import WhisperModel

model = WhisperModel("small", compute_type="int8")
out = {}
for name, t in truth.items():
    path = f"/tmp/videos/amounts-{name}.mp4"
    if not os.path.exists(path):
        src = path + ".src"
        try:
            with urllib.request.urlopen(urllib.request.Request("https://upload.wikimedia.org/wikipedia/commons/" + t["file"], headers=UA), timeout=300) as r, open(src, "wb") as f:
                f.write(r.read())
        except Exception as e:
            print("MISSING", name, e)
            continue
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", src, "-t", str(KEEP), "-c:v", "libx264", "-preset", "veryfast", "-crf", "23", "-pix_fmt", "yuv420p", "-vf", "scale=-2:'min(850,ih)'", "-c:a", "aac", path], check=True)
        os.remove(src)
    probe = lambda *a: subprocess.run(["ffprobe", "-v", "error", *a, "-of", "csv=p=0", path], capture_output=True, text=True).stdout.strip()
    words = []
    if probe("-select_streams", "a", "-show_entries", "stream=index"):
        cues, _ = model.transcribe(path, vad_filter=True, word_timestamps=True)
        words = [{"start": round(w.start, 2), "end": round(w.end, 2), "text": w.word.strip()} for c in cues for w in c.words]
    out[name] = {"path": path, "length": float(probe("-show_entries", "format=duration")), "words": words}
    print(name, round(out[name]["length"]), "s,", len(words), "words")
json.dump(out, open("/tmp/amounts.json", "w"))
sys.exit(subprocess.run(["npx", "-y", "deno", "run", "-A", f"{HERE}/score_amounts.ts"]).returncode)
