"""The test videos: Wikimedia Commons clips (scripts/media/picks.json), cut as the app's demos are.
Also what a phone would do with one: small frames every half second, and where the picture jumps."""
import json, os, subprocess, urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
PICKS = json.load(open(os.path.join(HERE, "../media/picks.json"))) + json.load(open(os.path.join(HERE, "longer.json")))
UA = {"User-Agent": "salt-app-media/1.0 (https://github.com/davschen/salt)"}
# name -> (title starts with, seconds kept). The first six are the app's demo recipes.
VIDEOS = {
    "chicken": ("如何烹調地道街頭小吃", 59),
    "biscuit": ("Test Kitchen- Pork Belly", 42),
    "soup": ("Preparation of Bitterleaf", 47),
    "onigiri": ("料理研究家がいつも", 56),
    "curry": ("このカレー", 33),
    "lavash": ("Kuirado de lavaŝo en tandiro (Armenio) 01", 48),
    "ugandan": ("Preparation of a traditional Ugandan", 72),
    "applesauce": ("Test Kitchen- Pork Roast", 26),
    "mealprep": ("Simple Meal Prep", 40),
    "prawns": ("蒜蓉粉絲蒸蝦", 40),
    "ganache": ("Ganache", 45),
    "pasta": ("How to make pasta sauce", 59),
    # Two and a half minutes each.
    "hollandaise": ("The Food Lab - How To Make 1-Minute", 153),
    "berrycake": ("Easy Berry Cake", 147),
    "tortilla": ("Patata tortilla", 159),
}
STEP = 0.5  # seconds between frames
W, H = 48, 48  # what the comparison sees


def fetch(name, folder):
    path = os.path.join(folder, name + ".mp4")
    if os.path.exists(path):
        return path
    prefix, keep = VIDEOS[name]
    url = next(p["url"] for p in PICKS if p["title"].startswith(prefix))
    src = path + ".src"
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=300) as r, open(src, "wb") as f:
        f.write(r.read())
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", src, "-t", str(keep), "-c:v", "libx264", "-preset",
                    "veryfast", "-crf", "24", "-pix_fmt", "yuv420p", "-vf", "scale='min(540,iw)':-2",
                    "-c:a", "aac", path], check=True)
    os.remove(src)
    return path


def seconds(path):
    out = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", path],
                         capture_output=True, text=True, check=True).stdout
    return float(out)


def tiny(path):
    """Tiny RGB frames, one every STEP seconds."""
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-vf", f"fps={1 / STEP}:round=up,scale={W}:{H}",
                          "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], capture_output=True, check=True).stdout
    size = W * H * 3
    return [raw[i:i + size] for i in range(0, len(raw) - size + 1, size)]


def difference(a, b):
    """How different two frames look, 0 to 1: colours moved between coarse bins, in 4 x 4 areas, so
    a hand moving counts for little and a new shot for a lot."""
    total = 0
    cell = W // 4
    for cy in range(4):
        for cx in range(4):
            ha, hb = [0] * 24, [0] * 24
            for y in range(cy * cell, (cy + 1) * cell):
                for x in range(cx * cell, (cx + 1) * cell):
                    i = (y * W + x) * 3
                    for c in range(3):
                        ha[c * 8 + (a[i + c] >> 5)] += 1
                        hb[c * 8 + (b[i + c] >> 5)] += 1
            total += sum(abs(p - q) for p, q in zip(ha, hb)) / (2 * 3 * cell * cell)
    return total / 16


def hard_cuts(frames):
    """[time, strength] wherever the picture changes far more than it does around then."""
    d = [difference(a, b) for a, b in zip(frames, frames[1:])]
    cuts = []
    for i, v in enumerate(d):
        near = sorted(d[max(0, i - 4):i] + d[i + 1:i + 5])
        usual = near[len(near) // 2] if near else 0
        # Fast editing hides itself in `usual`; a change this big is a cut whatever is around it.
        if v > 0.45 or (v > 0.3 and v > usual * 1.6):
            # The cut is somewhere between the two frames: say the middle.
            cuts.append([round((i + 0.5) * STEP, 2), round(v, 2)])
    return cuts


def frames(path, folder, width=240):
    """[(time, jpeg)] every STEP seconds, read in one go so each frame's time is exact."""
    os.makedirs(folder, exist_ok=True)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", path, "-vf", f"fps={1 / STEP}:round=up,scale={width}:-2",
                    "-q:v", "3", f"{folder}/%04d.jpg"], check=True, stderr=subprocess.DEVNULL)
    return [(i * STEP, f"{folder}/{f}") for i, f in enumerate(sorted(os.listdir(folder)))]
