"""Every video as sheets of frames half a second apart, and its hard cuts: to label by eye."""
import json, os, sys
from videos import *

out = os.environ["OUT"]
os.makedirs("/tmp/videos", exist_ok=True)
info = {}
for name in VIDEOS:
    path = fetch(name, "/tmp/videos")
    length = seconds(path)
    info[name] = {"seconds": length, "cuts": hard_cuts(tiny(path))}
    print(name, info[name], flush=True)
    for n in range(0, int((length - 0.6) / 0.5) + 1, 40):
        grid(path, f"{out}/{name}-{n // 40}.jpg", n * 0.5, 0.5, 40, 10, 150)
json.dump(info, open(f"{out}/cuts.json", "w"), indent=1)
