"""Measure a material ring on the fitted mesh, tracking the exact same edge
fractions through skinning. A bent finger is shorter in a screenshot even if
its thickness and bone lengths have not changed.
"""
import base64
import gzip
import json
import math
from pathlib import Path
import subprocess

import cv2 as cv
import numpy as np

TOOLS = Path(__file__).resolve().parent
DIGITS = ('thumb', 'index', 'middle', 'ring', 'little')


def unpack(data, dtype='<f4'):
    return np.frombuffer(base64.b64decode(data), dtype).reshape(-1, 3)


def transforms(values):
    m = np.asarray(values).reshape(-1, 4, 4).transpose(0, 2, 1).copy()
    m[:, :3, 3] *= 1000
    return m


def outline(points):
    # Use the ring's own best fit plane to avoid camera foreshortening.
    mean, axes = cv.PCACompute(points.astype(np.float32), mean=None, maxComponents=2)
    flat = ((points - mean) @ axes.T).astype(np.float32)
    hull = cv.convexHull(flat)
    diameter = 2 * math.sqrt(cv.contourArea(hull) / math.pi)
    return flat, diameter


class Section:
    def __init__(self, name, faces, distance, rest, allowed):
        self.name = name
        low = distance[faces] < 0
        cuts = faces[low.any(axis=1) & ~low.all(axis=1)]
        a, b = cuts.ravel(), cuts[:, [1, 2, 0]].ravel()
        crosses = (distance[a] < 0) != (distance[b] < 0)
        a, b = a[crosses], b[crosses]
        # Reject edges belonging to an adjacent finger or an accessory.
        # A contour that joins the palm is an open patch, not a full ring.
        keep = allowed[a] & allowed[b]
        self.partial = bool(np.any(keep[::2] != keep[1::2]))
        self.a, self.b = a[keep], b[keep]
        self.t = (distance[self.a] / (distance[self.a] - distance[self.b]))[:, None]
        self.reference = None
        if len(self.a) >= 12:
            samples = self.sample(rest)
            self.reference, self.diameter = outline(samples)
            # A boundary in the input mesh also opens the section.
            _, counts = np.unique(samples.round(2), axis=0, return_counts=True)
            self.partial |= bool((counts % 2).any())

    def sample(self, pos):
        return pos[self.a] * (1 - self.t) + pos[self.b] * self.t

    def measure(self, pos):
        flat, diameter = outline(self.sample(pos))
        # PCA can reverse signs or swap axes. Align the paired samples with
        # an orthogonal transform only. Never rescale the fitted section.
        u, _, vt = np.linalg.svd(flat.T @ self.reference)
        return diameter, flat @ (u @ vt)


def sections(mesh):
    rest, faces = unpack(mesh['rest']), unpack(mesh['index'], '<u4')
    labels = np.frombuffer(base64.b64decode(mesh['labels']), np.uint8)
    names = mesh['bones']
    bind = transforms(mesh['inverse'])
    origins = np.linalg.inv(bind)[:, :3, 3]
    out = []
    for name in ('forearm', 'cuff', 'wrist', *(d + '0' + str(k) for d in DIGITS for k in range(1, 4))):
        j = names.index('forearm' if name == 'cuff' else name)
        if name == 'wrist':
            allowed = [i for i, n in enumerate(names) if n == 'wrist' or n.endswith('meta')]
            end = origins[names.index('middle01')]
        elif name in ('forearm', 'cuff'):
            allowed = [j]
            end = origins[names.index('wrist')]
        else:
            allowed = [i for i, n in enumerate(names) if n.startswith(name[:-2]) and not n.endswith('meta')]
            end = origins[j + 1] if not name.endswith('03') else None
        use = np.isin(labels, allowed)
        # Last phalanges have no end bone. Use the longitudinal extent of
        # this glove's tip rather than a common guessed digit length.
        if end is None:
            axis = bind[j, 1, :3]
            length = np.percentile((rest[labels == j] - origins[j]) @ axis, 99)
        else:
            delta = end - origins[j]
            length = np.linalg.norm(delta)
            axis = delta / length
        fraction = {'forearm': .75, 'cuff': .95}.get(name, .5)
        distance = (rest - origins[j]) @ axis - length * fraction
        ring = Section(name, faces, distance, rest, use)
        if ring.reference is not None and ring.diameter > 1:
            out.append(ring)
    return out


def hull_xy(points):
    return cv.approxPolyDP(cv.convexHull(points), .07, True).reshape(-1, 2).astype(float).round(2).tolist()


def measure(records, assets):
    meshes = {}
    for data in records:
        if 'model' in data:
            assets[data['model'] + ('1' if data['time'] else '0')] = data
            continue
        side = data['side']
        if 'rest' in data:
            meshes[side] = sections(data)
            assets[data['hero'] + side] = data
            continue
        rings = meshes[side]
        for frame in data['frames']:
            pos = unpack(frame.pop('xyz'))
            frame['toRest'] = np.asarray(frame['toRest']).round(9).tolist()
            if not np.isfinite(pos).all():
                raise ValueError('Non-finite glove vertex')
            result = {}
            for ring in rings:
                diameter, flat = ring.measure(pos)
                result[ring.name] = [round(ring.diameter, 4), round(diameter, 4),
                                     hull_xy(ring.reference), hull_xy(flat), ring.partial]
            frame['sections'] = result
        yield data


def sample_rigs(agent, weapon, skins, assets):
    command = ['node', str(TOOLS / 'grip-samples.mjs'), agent, weapon, 'all' if skins else '']
    with subprocess.Popen(command, stdout=subprocess.PIPE) as proc:
        try:
            yield from measure((json.loads(line) for line in proc.stdout), assets)
        finally:
            proc.stdout.close()
        if proc.wait():
            raise RuntimeError('Could not sample in-game rigs')


def encode(data):
    raw = json.dumps(data, ensure_ascii=False, allow_nan=False, separators=(',', ':')).encode()
    return base64.b64encode(gzip.compress(raw, compresslevel=4, mtime=0)).decode()


def report(rows, assets, path):
    # Bundle Three.js for offline inspection. Neither the geometry nor OpenCV
    # is referenced from a game entry point.
    bundle = subprocess.check_output(
        ['node', '-e', """require('esbuild').buildSync({entryPoints:['tools/grip-view.js'],
           bundle:true,minify:true,legalComments:'inline',write:true})"""],
        cwd=TOOLS.parent, text=True)
    license_text = (TOOLS.parent / 'vendor/LICENSE').read_text(encoding='utf-8')
    page = (TOOLS / 'grip-view.html').read_text(encoding='utf-8')
    page = page.replace('</head>', '<!--\n' + license_text + '\n--></head>')
    packed = {key: encode(asset) for key, asset in assets.items()}
    packed['rows'] = encode(rows)
    page = page.replace('/* DATA */', json.dumps(packed)).replace('/* VIEW */', bundle.replace('</script', r'<\/script'))
    path.write_text(page, encoding='utf-8')
    collisions = [r for r in rows if any(p['collisions'] for p in r['frames'])]
    print(f"{len(rows)} hands, {sum(len(r['frames']) for r in rows)} poses. "
          f"{len(collisions)} hand/weapon pairs with intersections.")
    for row in collisions:
        print(row['hero'], row['side'], row['name'], sorted({c for p in row['frames'] for c in p['collisions']}))


def audit(args):
    assets = {}
    rows = list(sample_rigs(args.agent, args.weapon, args.all_skins, assets))
    report(rows, assets, args.output / 'grips.html')
