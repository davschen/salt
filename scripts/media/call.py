"""POST scripts/media/call.json to the demo-media server function and save the answer."""
import json, os, urllib.request
body = open(os.path.join(os.path.dirname(__file__), "call.json")).read()
req = urllib.request.Request("https://ljgnbqcrkiwjvvelshoc.supabase.co/functions/v1/demo-media", data=body.encode(),
                             method="POST", headers={"Content-Type": "application/json"})
with urllib.request.urlopen(req, timeout=170) as r:
    out = r.read().decode()
print(out[:4000])
open(os.path.join(os.environ["OUT"], "answer.json"), "w").write(out)
