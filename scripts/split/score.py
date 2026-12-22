"""Scores splitting on every labelled video, with and without the written recipe.

A cut counts when a step starts within 2 seconds of where it really does. The pass mark (the
owner's): 8 in 10 cuts, and the number of steps off by one at most. Settings come from score.json."""
import json, os, subprocess, sys, traceback
from concurrent.futures import ThreadPoolExecutor

from split import split
from videos import STEP, VIDEOS, difference, fetch, hard_cuts, seconds, tiny

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.environ["OUT"]
TRUTH = json.load(open(os.path.join(HERE, "truth.json")))
RUNS = json.load(open(os.path.join(HERE, "score.json")))
DEMOS = list(VIDEOS)[:6]
CLOSE = 2.0


def prepare(name):
    path = fetch(name, "/tmp/videos")
    folder = f"/tmp/frames/{name}"
    os.makedirs(folder, exist_ok=True)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", path, "-vf", f"fps={1 / STEP}:round=up,scale=240:-2",
                    "-q:v", "3", f"{folder}/%04d.jpg"], check=True, stderr=subprocess.DEVNULL)
    small = tiny(path)
    frames = [(i * STEP, f"{folder}/{f}") for i, f in enumerate(sorted(os.listdir(folder)))]
    return {"frames": frames, "cuts": [c for c, _ in hard_cuts(small)], "length": seconds(path),
            "changes": [round(difference(a, b), 3) for a, b in zip(small, small[1:])]}


def matches(truth, found, placed):
    """Which real starts were found. With a recipe, each step has to be its own; without, any cut."""
    if placed:
        return [i < len(found) and abs(found[i] - t) <= CLOSE for i, t in enumerate(truth)]
    left, hit = list(found), []
    for t in truth:
        best = min(left, key=lambda f: abs(f - t), default=None)
        ok = best is not None and abs(best - t) <= CLOSE
        if ok:
            left.remove(best)
        hit.append(ok)
    return hit


def one(job):
    run, name, with_recipe, round_ = job
    v, truth = PREPARED[name], TRUTH[name]
    starts = [s for s, _ in truth["steps"]]
    try:
        got = split(run["model"], v["frames"], v["cuts"], v["length"],
                    recipe=[t for _, t in truth["steps"]] if with_recipe else None, title=truth["title"],
                    **run.get("settings", {}))
    except Exception as e:
        traceback.print_exc()
        return {"run": run["name"], "video": name, "recipe": with_recipe, "error": str(e)[:500]}
    found = [s["start"] for s in got["steps"]]
    # A step at 0 is no cut: nothing had to be found.
    hit = [h for h, t in zip(matches(starts, found, with_recipe), starts) if t > 0]
    return {"run": run["name"], "video": name, "recipe": with_recipe, "round": round_, "truth": starts,
            "found": found, "hits": sum(hit), "cuts": len(hit), "count_off": len(found) - len(starts),
            "steps": got["steps"], "shots": got["shots"], "used": got["used"]}


os.makedirs("/tmp/videos", exist_ok=True)
names = [n for n in VIDEOS if n in RUNS.get("videos", VIDEOS)]
PREPARED = {n: prepare(n) for n in names}
json.dump({n: {k: v[k] for k in ("cuts", "length", "changes")} for n, v in PREPARED.items()},
          open(f"{OUT}/changes.json", "w"))
jobs = [(run, n, r, k) for run in RUNS["runs"] for r in (True, False) for n in names
        for k in range(RUNS.get("rounds", 1))]
with ThreadPoolExecutor(6) as pool:
    results = list(pool.map(one, jobs))
json.dump(results, open(f"{OUT}/results.json", "w"), indent=1, ensure_ascii=False)

for run in RUNS["runs"]:
    for r in (True, False):
        mine = [x for x in results if x["run"] == run["name"] and x["recipe"] == r]
        ok = [x for x in mine if "error" not in x]
        print(f"\n== {run['name']}, {'with the recipe' if r else 'no recipe'} ({len(mine) - len(ok)} failed)")
        for x in ok:
            print(f"{x['video']:<11}{x['hits']}/{x['cuts']}  steps {len(x['found'])} of {len(x['truth'])}  "
                  f"real {x['truth']}  found {x['found']}")
        for label, group in (("demos", DEMOS), ("others", [n for n in names if n not in DEMOS]), ("all", names)):
            g = [x for x in ok if x["video"] in group]
            if g:
                h, c = sum(x["hits"] for x in g), sum(x["cuts"] for x in g)
                print(f"{label}: {h}/{c} = {100 * h / c:.0f}% of cuts; count within one on "
                      f"{sum(abs(x['count_off']) <= 1 for x in g)}/{len(g)}")
        if ok:
            u = [x["used"] for x in ok]
            print("a video: " + ", ".join(f"{k} {sum(x[k] for x in u) / len(u):.1f}" for k in u[0]))
