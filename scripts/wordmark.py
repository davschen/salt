import glob,sys
from fontTools.ttLib import TTFont
from fontTools.pens.basePen import BasePen
from shapely.geometry import Polygon
from shapely.ops import unary_union
from shapely import affinity
f=TTFont(glob.glob('/home/claude/salt/node_modules/@expo-google-fonts/instrument-serif/400Regular/*.ttf')[0])
upm=f['head'].unitsPerEm;gs=f.getGlyphSet();cmap=f.getBestCmap();hmtx=f['hmtx']
class Flat(BasePen):
    def __init__(s,gs):super().__init__(gs);s.contours=[];s.cur=[]
    def _moveTo(s,p):s.cur=[p]
    def _lineTo(s,p):s.cur.append(p)
    def _curveToOne(s,a,b,c):
        p0=s.cur[-1]
        for i in range(1,13):
            t=i/12;u=1-t
            s.cur.append((u**3*p0[0]+3*u*u*t*a[0]+3*u*t*t*b[0]+t**3*c[0],u**3*p0[1]+3*u*u*t*a[1]+3*u*t*t*b[1]+t**3*c[1]))
    def _qCurveToOne(s,a,b):
        p0=s.cur[-1]
        for i in range(1,11):
            t=i/10;u=1-t
            s.cur.append((u*u*p0[0]+2*u*t*a[0]+t*t*b[0],u*u*p0[1]+2*u*t*a[1]+t*t*b[1]))
    def _closePath(s):
        if len(s.cur)>2:s.contours.append(s.cur)
        s.cur=[]
    _endPath=_closePath
def glyph(ch):
    p=Flat(gs);gs[cmap[ord(ch)]].draw(p)
    g=None
    for c in p.contours:
        poly=Polygon(c).buffer(0)
        g=poly if g is None else g.symmetric_difference(poly)
    return g,hmtx[cmap[ord(ch)]][0]
def build(track=-0.1,close=0.016,dot=0.11,dotgap=0.025):
    x=0;parts=[]
    for ch in 'salt':
        g,adv=glyph(ch)
        if ch=='l':
            # stretch the l down from its top so its foot meets the same bottom line as the a and t
            lo=min(glyph(c)[0].bounds[1] for c in 'at');top=g.bounds[3]
            g=affinity.scale(g,1,(top-lo)/(top-g.bounds[1]),origin=(0,top))
        parts.append(affinity.translate(g,x,0));x+=adv+track*upm
    word=unary_union(parts)
    # smooth the joins where letters touch: close small crevices (grow, then shrink back)
    d=close*upm
    word=word.buffer(d,join_style=1,quad_segs=12).buffer(-d,join_style=1,quad_segs=12)
    # the full stop: a salt cube turned 45 degrees, sitting on the baseline
    s=dot*upm;cx=word.bounds[2]+dotgap*upm+s*0.7;cy=s*0.72
    cube=affinity.rotate(Polygon([(-s/2,-s/2),(s/2,-s/2),(s/2,s/2),(-s/2,s/2)]),45)
    cube=affinity.translate(cube,cx,cy)
    return word,cube
def path(geom):
    out=[]
    geoms=getattr(geom,'geoms',[geom])
    for g in geoms:
        for ring in [g.exterior,*g.interiors]:
            pts=list(ring.coords)
            out.append('M'+' L'.join(f'{px:.1f} {-py:.1f}' for px,py in pts)+' Z')
    return ''.join(out)
word,cube=build()
minx=min(word.bounds[0],cube.bounds[0]);maxx=max(word.bounds[2],cube.bounds[2])
top=0.74*upm;bot=0.02*upm
vb=f'{minx:.1f} {-top:.1f} {maxx-minx:.1f} {top+bot:.1f}'
d=path(word)+path(cube)
open('/tmp/wordmark.svgpath','w').write(d);open('/tmp/wordmark.vb','w').write(vb)
print(vb, len(d), (maxx-minx)/upm, (top+bot)/upm)
