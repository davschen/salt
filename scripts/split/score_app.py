"""Scores the app's own splitting (supabase/functions/_shared/split-video.ts) on the labelled videos:
frames as a phone sends them, the voiceover written out by Whisper as Mux would. score_app.ts asks
the model and prints how each stage did."""
import json, os, subprocess, sys

from videos import VIDEOS, fetch, frames, seconds

HERE = os.path.dirname(os.path.abspath(__file__))
if not os.path.exists("/tmp/prepared/all.json"):  # kept between runs by the workflow
    os.makedirs("/tmp/prepared", exist_ok=True)
    subprocess.run([sys.executable, "-m", "pip", "install", "-q", "--break-system-packages", "--target", "/tmp/py", "faster-whisper", "av<17"], check=True)
    sys.path.insert(0, "/tmp/py")
    from faster_whisper import WhisperModel

    model = WhisperModel("small", compute_type="int8")
    os.makedirs("/tmp/videos", exist_ok=True)
    out = {}
    for name in VIDEOS:
        path = fetch(name, "/tmp/videos")
        sound = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "a", "-show_entries", "stream=index", "-of", "csv=p=0", path],
                               capture_output=True, text=True).stdout.strip()
        cues, info = model.transcribe(path, vad_filter=True) if sound else ([], None)
        out[name] = {"length": seconds(path), "frames": frames(path, f"/tmp/prepared/{name}", 200), "language": info and info.language,
                     "cues": [{"start": round(c.start, 2), "end": round(c.end, 2), "text": c.text.strip()} for c in cues]}
    json.dump(out, open("/tmp/prepared/all.json", "w"))
out = json.load(open("/tmp/prepared/all.json"))
json.dump({n: {"language": v["language"], "cues": v["cues"]} for n, v in out.items()},
          open(os.environ["OUT"] + "/cues.json", "w"), ensure_ascii=False, indent=1)
sys.exit(subprocess.run(["npx", "-y", "deno", "run", "-A", f"{HERE}/score_app.ts"]).returncode)
