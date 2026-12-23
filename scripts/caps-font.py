"""Instrument Serif where small letters are drawn as capitals: text stays as typed, only its look is caps.
python3 scripts/caps-font.py node_modules/@expo-google-fonts/instrument-serif/400Regular/InstrumentSerif_400Regular.ttf assets/fonts/SaltDisplayCaps-Regular.ttf"""
import sys
from fontTools.ttLib import TTFont
src, out = sys.argv[1:3]
f = TTFont(src); best = f.getBestCmap(); n = 0; left = []
for table in f['cmap'].tables:
    if not table.isUnicode(): continue
    for code in list(table.cmap):
        up = chr(code).upper()
        if up == chr(code): continue
        if len(up) == 1 and ord(up) in best: table.cmap[code] = best[ord(up)]; n += 1
        else: left.append(chr(code))
for r in f['name'].names:
    if r.nameID in (1, 3, 4, 16): r.string = 'Salt Display Caps'
    if r.nameID == 6: r.string = 'SaltDisplayCaps-Regular'
# Room for tails that capitals don't have: a field's cursor spans the font's line, and sat below the letters.
DOWN = 120
f['hhea'].descent = f['OS/2'].sTypoDescender = -DOWN; f['OS/2'].usWinDescent = DOWN
f.save(out); print('mapped', n, 'left as they are:', ''.join(sorted(set(left))))
