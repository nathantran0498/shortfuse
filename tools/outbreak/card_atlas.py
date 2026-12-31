"""Bake the single-channel card sprites with Bob 1.4 and OpenCV, offline."""
from pathlib import Path
import subprocess
import tempfile
import numpy as np
import cv2 as cv

src = Path(__file__).resolve().parent
out = src.parents[1] / 'assets/textures/outbreak/card-fx.png'
N = 192
rng = np.random.default_rng(107)
y, x = np.mgrid[-1:1:complex(N), -1:1:complex(N)]
r, a = np.hypot(x, y), np.arctan2(y, x)
tiles = np.zeros((20, N, N), np.float32)


def blur(mask, sd):
    return cv.GaussianBlur(mask, (0, 0), sd)


def noise(nx, ny):
    return cv.resize(rng.normal(size=(ny, nx)), (N, N), interpolation=cv.INTER_CUBIC)


def glyphs():
    # Project the top and bevels. The fracture has two disjoint halves by design.
    with tempfile.TemporaryDirectory() as tmp:
        mesh = Path(tmp) / 'glyphs.obj'
        subprocess.run(['bob', 'eval', str(src / 'card-glyphs.pipe'), '--scene', '--out', str(mesh)], check=True)
        verts = [None]
        layers = {}
        for line in mesh.read_text().splitlines():
            kind, *args = line.split()
            if kind == 'o':
                layer = layers[args[0]] = np.zeros((N*2, N*2), np.float32)
            elif kind == 'v':
                verts.append(list(map(float, args)))
            elif kind == 'f':
                v = np.array([verts[int(i)] for i in args])
                n = np.cross(v[1]-v[0], v[2]-v[0])
                if n[2] <= 0:
                    continue
                light = np.dot(n / np.linalg.norm(n), [-.35, .52, .88])
                pts = (N*(1+v[:, :2]*[1, -1])).round().astype(np.int32)
                cv.fillPoly(layer, [pts], float(max(.26, light)))
        for i, name in enumerate(('plus','shield','fracture','focus','chevron'), 4):
            g = cv.resize(layers[name], (N, N), interpolation=cv.INTER_AREA)
            tiles[i] = .77*g + .32*blur(g, 5) + .36*blur(g, 14)


def filament(mask, points, width):
    pts = ((np.array(points)+1)*(N-1)*.5).round().astype(np.int32)
    cv.polylines(mask, [pts], False, 1, width)


glyphs()
# Hot spark, a tapered streak, a wind-blown flame and a swept crescent.
tiles[0] = .72*np.exp(-5*r) + np.exp(-70*r*r)
tiles[1] = np.exp(-abs(y)*14)*np.maximum(0,1-x*x)**2 + .46*np.exp(-x*x*5-y*y*18)
t = (1-y)*.5
warp = .13*np.sin(y*7)+.08*noise(4,6)+noise(10,14)*.037
gas = np.clip(1-abs(x-warp)/(.11+.59*(1-t)),0,1)
gas *= np.clip(1.65-t*1.9+noise(9,5)*.4+noise(27,11)*.21,0,1)
gas *= np.clip((1-t)*5,0,1)*np.clip(t*12,0,1)
tiles[2] = (.71*gas+blur(gas,9)*.41)*np.clip(.93+noise(18,6)*.26,0,1)
arc = np.exp(-np.abs(r-.66-.083*a)*29)
tiles[3] = (arc + .42*blur(arc,7))*np.cos(a*.5)**2
# The impact and lightning have white cores over wider coloured penumbrae.
for i in range(13):
    ang = i*2.4
    length = rng.uniform(.34,.93)
    filament(tiles[9],[(d*np.cos(ang),d*np.sin(ang)) for d in (.04,length)],rng.integers(1,4).item())
for j in range(3):
    path = [(0.,-.94)]
    for k in range(1,15):
        path.append((rng.uniform(-.14,.14)+.18*np.sin(k*1.15),k*.132-.94))
    if j:
        path = [(v+(k-5)*.076*(-1)**j,w) for k,(v,w) in enumerate(path) if k>=5]
    filament(tiles[10],path,1 if j else 3)
for i in (9,10):
    g=tiles[i]
    tiles[i] = .96*blur(g,.7)+1.28*blur(g,3)+1.5*blur(g,10)
tiles[9] += tiles[0]*.74
# Tileable edge profiles. T is the distance from the inner edge of the band.
def repeat(m):
    return m*(1-x*x) + (m[:,0:1]+m[:,-1:])*.5*x*x


grain = repeat(noise(17,22)*.07+noise(7,8)*.10)
d = t-.78
rim = np.exp(-abs(d)*29)*.78+.46*np.exp(-abs(d)*6.6)
tiles[11] = .53*rim + (.56+grain*2)*np.exp(-abs(d+grain*.54)*5)+.24*np.exp(-abs(d+grain)*18)
tiles[12] = rim + .19*np.exp(-abs(d+.125)*46)
hexes = tiles[13]
for row in range(-1,7):
    for col in range(-1,6):
        poly = [(col*.5+(row%2)*.25-1+.286*np.cos(k*np.pi/3+np.pi/6),
                 row*.43-1+.286*np.sin(k*np.pi/3+np.pi/6)) for k in range(7)]
        filament(hexes,poly,2)
tiles[13] = (.14+hexes*.54+.55*blur(hexes,3)) * np.clip(1-y*y,0,1)
tiles[14] = .48*rim+np.exp(-abs(d+grain*.42)*42)+.28*np.exp(-abs(d+grain*.95)*16)
tiles[15] = np.exp(-abs(r-.71)*29)*(.55+.43*np.cos(a*3))+.23*np.exp(-abs(r-.7)*10)
tiles[[11,12,14]] *= np.clip(t*3,0,1)*np.clip((1-t)*10,0,1)
# Ground projections. Distort a cellular distance field to get ember seams.
edge = np.clip((1-r)*6,0,1)
hot = noise(8,8)*.12+noise(18,18)*.071+noise(61,61)*.056
seeds = np.full((N,N),255,np.uint8)
seeds[rng.integers(0,N,99),rng.integers(0,N,99)] = 0
_,labels = cv.distanceTransformWithLabels(seeds,cv.DIST_L2,5,labelType=cv.DIST_LABEL_PIXEL)
cracks = cv.morphologyEx(labels.astype(np.float32),cv.MORPH_GRADIENT,np.ones((2,2),np.uint8))
cracks = cv.remap((cracks>0).astype(np.float32),*((c+noise(12,12)*.053+noise(42,42)*.012+1).astype(np.float32)*N*.5 for c in (x,y)),cv.INTER_LINEAR)
tiles[16] = np.clip(.32+hot*1.64,0,1)*(.65+cracks*1.52+blur(cracks,4))*edge
phase = a*5+np.sqrt(r)*12
filaments = np.exp(-abs(np.sin(phase)) * 10)
tiles[17] = edge*(.24+.76*np.cos(phase*.5)**2)*(.83*filaments+.27*np.cos(phase)**4+.41*blur(filaments,5))
tiles[17] += tiles[0]*1.26
tiles[18] = edge*(.65*np.exp(-abs(r-.84)*14)+.34*np.exp(-abs(r-.68)*28)+.18*np.exp(-abs(r-.51)*34))
dust = np.clip(.4+hot+.17*noise(9,9),0,1)
tiles[19] = edge*dust*np.exp(-abs(r-.78)*3)*(1+.67*np.sin(27*a+hot*4)+.34*np.sin(65*a))
atlas = np.vstack([np.hstack(row) for row in np.split(tiles,5)])
assert cv.imwrite(str(out), np.clip(atlas*255,0,255).astype(np.uint8))
