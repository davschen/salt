"""Videos as sheets of labelled frames, and their hard cuts: to say by eye where each step starts.
Which ones: look.json."""
import json, os

from split import sheet
from videos import *

out = os.environ["OUT"]
os.makedirs("/tmp/videos", exist_ok=True)
for name in json.load(open(os.path.join(HERE, "look.json"))):
    path = fetch(name, "/tmp/videos")
    print(name, seconds(path), hard_cuts(tiny(path)), flush=True)
    seen = frames(path, f"/tmp/frames/{name}")[::2]
    for n in range(0, len(seen), 80):
        open(f"{out}/{name}-{n // 80}.jpg", "wb").write(sheet(seen[n:n + 80], 10, 150))
