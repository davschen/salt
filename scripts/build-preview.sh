#!/usr/bin/env bash
# Builds a web preview of the app that the owner can open on their phone as a Claude artifact.
# Usage: scripts/build-preview.sh [output-dir]   (default: preview/)
# Then publish every file in the output dir with the artifact's publish tool.
#
# The artifact host serves the page from a subpath, so this script:
# - keeps only the files the page needs (bundles, CSS, the font faces we load, favicon)
# - makes asset URLs relative
# - pins a <base> to the page's folder and resets the URL path to "/" so Expo Router matches
#   the home route
set -euo pipefail

OUT="${1:-preview}"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

# The artifact host serves the page from a subfolder, where lazily loaded route chunks resolve
# against the wrong path. Bundle every route up front for the preview only: switch off web async
# routes in app.json for the export, then put app.json back.
cp app.json /tmp/salt-app.json.bak
trap 'cp /tmp/salt-app.json.bak "$ROOT/app.json"' EXIT
python3 - <<'PY'
import json
p = 'app.json'
d = json.load(open(p))
d['expo'].setdefault('extra', {}).setdefault('router', {})['asyncRoutes'] = False
json.dump(d, open(p, 'w'), indent=2)
PY
EXPO_PUBLIC_DATA=sample EXPO_OFFLINE=1 CI=1 npx expo export --platform web --output-dir dist >/dev/null

rm -rf "$OUT"
mkdir -p "$OUT"
cd dist
cp -r --parents index.html favicon.ico _expo/static "$ROOT/$OUT/"
for face in InstrumentSerif_400Regular Inter_400Regular Inter_500Medium Inter_600SemiBold; do
  cp --parents $(find assets -name "$face.*.ttf") "$ROOT/$OUT/"
done
cd "$ROOT/$OUT"

grep -rl '"/_expo/\|"/assets/\|"/favicon' . | xargs sed -i \
  's#"/_expo/#"./_expo/#g; s#"/assets/#"./assets/#g; s#"/favicon.ico#"./favicon.ico#g'

# The artifact host reserves names starting with "_": rename _expo/ to expo/ and drop leading
# underscores from bundle file names, updating every reference.
mv _expo expo
for f in expo/static/js/web/_*; do
  [ -e "$f" ] || continue
  base="$(basename "$f")"
  new="$(echo "$base" | sed 's/^_*//')"
  mv "$f" "expo/static/js/web/$new"
  grep -rl "$base" . | xargs sed -i "s#$base#$new#g"
done
grep -rl '_expo/static' . | xargs sed -i 's#\./_expo/static#./expo/static#g; s#/_expo/static#/expo/static#g'

python3 - <<'PY'
p = 'index.html'
s = open(p).read()
fix = ("<script>(function(){try{var d=location.href.split('#')[0].split('?')[0].replace(/[^/]*$/,'');"
       "var b=document.createElement('base');b.href=d;document.head.prepend(b);"
       "if(location.pathname!=='/'){history.replaceState(null,'','/'+location.hash);}}catch(e){}})();</script>")
meta = ('<title>Salt preview</title><meta name="claude:search" content="A web preview of the salt recipe '
        'app in progress, for reviewing its design on a phone in light and dark mode.">')
s = s.replace('<head>', '<head>' + fix + meta, 1)
open(p, 'w').write(s)
PY

echo "Preview built in $OUT/"
