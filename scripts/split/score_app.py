"""Scores the app's own splitting (supabase/functions/_shared/split-video.ts) on the labelled videos:
frames as a phone sends them, the words by Whisper, put in sentences as `hear` does. score_app.ts asks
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
        cues, info = model.transcribe(path, vad_filter=True, word_timestamps=True) if sound else ([], None)
        out[name] = {"length": seconds(path), "frames": frames(path, f"/tmp/prepared/{name}", 200), "language": info and info.language,
                     "words": [{"start": round(w.start, 2), "end": round(w.end, 2), "text": w.word.strip()} for c in cues for w in c.words]}
    json.dump(out, open("/tmp/prepared/all.json", "w"))
out = json.load(open("/tmp/prepared/all.json"))
os.makedirs("/tmp/videos", exist_ok=True)
for name in VIDEOS:  # the pictures are kept between runs, not always the videos
    fetch(name, "/tmp/videos")
# One scorecard for each company in PROVIDERS (supabase/functions/_shared/ai.ts), on the same day.
failed = 0
for provider in os.environ.get("PROVIDERS", "deepseek").split():
    print(f"\n===== {provider}", flush=True)
    out_dir = os.path.join(os.environ["OUT"], provider)
    os.makedirs(out_dir, exist_ok=True)
    env = {**os.environ, "AI_PROVIDER": provider, "OUT": out_dir, "TOGETHER_API_KEY": "kept-in-supabase"}
    failed |= subprocess.run(["npx", "-y", "deno", "run", "-A", f"{HERE}/score_app.ts"], env=env).returncode
sys.exit(failed)
