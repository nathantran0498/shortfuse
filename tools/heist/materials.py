"""Bake the repeatable surfaces of Aurelia Bank from the project root."""
from pathlib import Path
import cv2 as cv
import numpy as np

out = Path('assets/textures/heist')
out.mkdir(exist_ok=True, parents=True)
rng = np.random.default_rng(1907)


def save(name, rgb, quality=89):
    pixels = np.clip(rgb, 0, 255).astype('uint8')
    assert cv.imwrite(str(out / (name + '.webp')), pixels[:, :, ::-1],
                      [cv.IMWRITE_WEBP_QUALITY, quality])


def field(n):
    y, x = np.mgrid[:n, :n].astype('f') / n

    def noise(w, h=None):
        h = h or w
        return cv.remap(rng.standard_normal((h, w), dtype='f'), x*w, y*h,
                        cv.INTER_CUBIC, borderMode=cv.BORDER_WRAP)
    return x, y, noise


def relief(name, h):
    dx = np.roll(h, 1, 1) - np.roll(h, -1, 1)
    dy = np.roll(h, -1, 0) - np.roll(h, 1, 0)
    p = np.stack([dx, dy, np.ones_like(dx)*2], axis=2)
    save(name + '-n', 128 + 127*p / np.linalg.norm(p, axis=2, keepdims=True), 93)


def stone():
    x, y, f = field(1024)
    grit = f(779)
    v = f(4) + .37*f(9) + .18*f(25) + .073*f(60) + .023*f(220) + .014*grit
    fissure = np.exp(-abs(v)*31) + .32*np.exp(-abs(v+.21)*52)
    veins = 9*f(9, 5) - 24*np.exp(-abs(v)*3.9) - 76*fissure
    quartz = 26*np.exp(-abs(v-.105)*21) + 5*f(44) + 3*grit
    slab = np.array([240, 234, 218]) + (veins + quartz)[:, :, None]
    save('marble', slab)
    # Large slabs with an inlaid bronze diamond at the junction of four corners.
    u, w = abs(x*4-np.round(x*4)), abs(y*4-np.round(y*4))
    dist = np.minimum(u, w)
    slab += rng.uniform(-11, 6, (4, 4))[(4*y).astype(int), (4*x).astype(int)][:, :, None]
    slab[dist < .005] *= .48
    slab[(dist > .005) & (dist < .009)] *= 1.12
    for radius, color in [(.111, (45, 52, 54)), (.086, (224, 169, 87)), (.064, (47, 60, 63))]:
        slab[u+w < radius] = color
    save('paving', slab)
    relief('paving', np.minimum(1, dist*115)*1.6 - .06*fissure + .009*grit)


def finishes():
    x, y, f = field(512)
    wave = 48*x + .16*f(6, 3) + .06*f(22, 6) + .55*f(3)
    shine = np.sin(2*np.pi*wave)
    fiber = 10*f(196, 7) + 6*f(72, 12) + 5*f(470)
    tone = fiber + 15*f(10, 3) - 30*np.maximum(0, shine-.35)**.6
    save('walnut', [162, 94, 64]+tone[:, :, None]*[1, .72, .5])
    brush = 7*f(9, 433) + 3*f(400) + f(3)*4 + 2*f(28)
    for i in range(84):
        u, v = rng.integers(4, 480, 2)
        brush[u, v:v+rng.integers(2, 30)] += rng.uniform(-37, 28)
    save('satin', [221, 223, 227]+brush[:, :, None])
    d = np.minimum(abs(x-.5), abs(y-.5))
    d = np.minimum(d, np.minimum(np.minimum(x, 1-x), np.minimum(y, 1-y)))
    plate = [139, 161, 174] + (brush*.83)[:, :, None]
    plate[d < .011] *= 1.19
    plate[d < .006] *= .42
    for i in range(2):
        for j in range(2):
            for a in [11, 245]:
                for b in [11, 245]:
                    for r, c in [(5, (44, 58, 71)), (3, (161, 186, 195))]:
                        cv.circle(plate, (256*i+a, 256*j+b), r, c, -1)
    save('panel', plate)
    relief('panel', 1.43*np.minimum(1, d*97) + brush*.004)


def carpet():
    n = 1024
    x, y, f = field(n)
    a = np.full((n, n, 3), (128, 27, 40), 'uint8')
    dark, gold, red, pale = (56, 19, 29), (217, 153, 74), (169, 57, 52), (255, 223, 152)
    for i in range(13):
        for j in range(13):
            for u, v in [(i*80+32, j*80+32), (i*80-8, j*80-8)]:
                cv.polylines(a, [np.int32([(u-18,v),(u,v-18),(u+18,v),(u,v+18)])], True, red, 2, cv.LINE_AA)
                cv.circle(a, (u,v), 5, red, -1)
    for i in range(4):
        a[:83] = dark
        for k in range(15):
            u = 92 + k*60
            for t in range(-4, 5):
                cv.line(a, (u, 66), (u+t*7, 20+abs(t)*5), gold, 3, cv.LINE_AA)
        a = np.ascontiguousarray(np.rot90(a))
    for d, width, col in [(6, 4, gold), (13, 2, pale), (72, 3, pale), (82, 7, gold), (91, 2, gold)]:
        cv.rectangle(a, (d,d), (n-1-d,n-1-d), col, width)
    for r in (300, 290, 281):
        cv.circle(a, (512,512), r, gold, 4, cv.LINE_AA)
    for k in range(64):
        u = k*np.pi/32
        pts = [(int(512+np.cos(t)*r),int(512+np.sin(t)*r)) for t,r in
               [(u-.04,306),(u,361 if k%4==0 else 326),(u+.04,306)]]
        cv.fillPoly(a, [np.int32(pts)], gold, cv.LINE_AA)
    save('rug', a.astype('f')+(f(n)*9+f(47)*3)[:, :, None], 91)


stone()
finishes()
carpet()
