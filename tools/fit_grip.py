"""Bake two additive grip profiles into a COPY of a Shortfuse arm GLB.

The input is the rig used in the game. No hand drawing or external scene is
required. Units in the fitter are millimetres. The byte encoding is decoded
by src/agents/grip-volume.js. Only the fit command needs SciPy.
"""

import base64
import json
import struct
import subprocess

import cv2 as cv
import numpy as np
from scipy.sparse import coo_matrix, diags
from scipy.spatial import cKDTree

from grip_cv import TOOLS, outline, sections, transforms, unpack


def clearance(pos, surface, faces):
    """Approximate distance for locking contact patches, not collision QA."""
    margin = 16
    lo, hi = pos.min(0) - margin, pos.max(0) + margin
    tri = surface[faces]
    tri = tri[((tri.max(1) >= lo) & (tri.min(1) <= hi)).all(1)]
    if not len(tri):
        return np.full(len(pos), margin)
    points = [tri.reshape(-1, 3)]
    # Bisect the longest edge until the spacing is below the contact margin.
    for _ in range(12):
        d = np.sum((np.roll(tri, 1, axis=1) - tri) ** 2, axis=2)
        take = d.max(axis=1) > 1.5**2
        if not take.any():
            break
        i = d[take].argmax(axis=1)
        a, b, c = tri[take][np.arange(len(i))[:, None], (i[:, None] + np.arange(3)) % 3].transpose(1, 0, 2)
        mid = (a + c) * 0.5
        points.append(mid)
        tri = np.concatenate([np.stack([a, mid, b], axis=1), np.stack([c, mid, b], axis=1)])
    return cKDTree(np.vstack(points)).query(pos, distance_upper_bound=margin)[0]


def samples(records):
    hands, guns = {}, {}
    for record in records:
        if 'model' in record:
            guns[record['time']] = record
            continue
        side = record['side']
        if 'rest' in record:
            labels = np.frombuffer(base64.b64decode(record['labels']), np.uint8)
            selected = np.where((labels > 0) & (labels <= 20))[0]
            hands[side] = dict(
                mesh=record,
                select=selected,
                gun=np.full(len(labels), 1000.0),
                rifle=np.full(len(labels), 1000.0),
                pose={'gun': [], 'rifle': []},
            )
            continue
        if side == 'R':
            right = record
            continue
        kind = 'gun' if record['pistol'] else 'rifle'
        for r, l in zip(right['frames'], record['frames']):
            if kind == 'rifle' and r['time']:
                # The fired and idle grips share their shoulder and grip targets.
                continue
            gun = guns[r['time']]
            for key, frame, other in [('R', r, l), ('L', l, r)]:
                hand = hands[key]
                idx = hand['select']
                points = unpack(frame['xyz'])[idx]
                dist = clearance(points, unpack(gun['xyz']), unpack(gun['index'], '<u4'))
                if record['skin'] == 'stock':
                    if not frame['time']:
                        hand['pose'][kind].append(np.linalg.inv(transforms(frame['toRest'])))
                    if record['pistol']:
                        faces = unpack(hands['L' if key == 'R' else 'R']['mesh']['index'], '<u4')
                        dist = np.minimum(dist, clearance(points, unpack(other['xyz']), faces))
                hand[kind][idx] = np.minimum(dist, hand[kind][idx])
        guns.clear()
    return hands


def unit(v):
    return v / np.maximum(1.0e-8, np.linalg.norm(v, axis=-1, keepdims=True))


def smooth(x):
    t = np.clip(x, 0, 1)
    return t * t * (3 - 2 * t)


def prefilter(rest, faces):
    # Weld UV seams for diffusion only. Preserve the exporter topology.
    _, weld = np.unique(rest.round(4), axis=0, return_inverse=True)
    weld = weld.ravel()
    f = weld[faces]
    a, b, c = rest[faces].transpose(1, 0, 2)
    n = np.cross(b - a, c - a)
    normal = np.zeros((weld.max() + 1, 3))
    for j in range(3):
        np.add.at(normal, f[:, j], n)
    u = f.ravel()
    v = f[:, [1, 2, 0]].ravel()
    mat = coo_matrix((np.ones(len(u)), (u, v)), (len(normal),) * 2).tocsr()
    mat = mat + mat.T
    mat = diags(1 / np.maximum(1, mat.sum(1).A1)) @ mat

    def blur(a, steps=3):
        for _ in range(steps):
            a = 0.45 * a + 0.55 * (mat @ a)
        return a

    direction = unit(blur(unit(normal), 2))[weld]

    def fade(a, steps=3):
        agg = np.bincount(weld, a) / np.bincount(weld)
        return blur(agg, steps)[weld]

    return direction, fade


def compute(obj):
    m = obj['mesh']
    rest = unpack(m['rest'])
    faces = unpack(m['index'], '<u4')
    rings = sections(m)
    joints = np.frombuffer(base64.b64decode(m['joints']), np.uint8).reshape(-1, 4)
    w = np.frombuffer(base64.b64decode(m['weights']), np.float32).reshape(-1, 4)
    label = np.frombuffer(base64.b64decode(m['labels']), np.uint8)
    names = m['bones']
    # Shift toward the dominant joint only within the original four influences.
    dn = w * w / (w * w).sum(1)[:, None] - w
    xyz = np.c_[rest, np.ones(len(rest))]
    n, fade = prefilter(rest, faces)
    for kind in ['gun', 'rifle']:
        dist = obj[kind]
        poses = obj['pose'][kind]
        loss = []
        rs = []
        shift = []
        for p in poses:
            M = p[joints, :3, :]
            A = np.einsum('ij,ijab->iab', w, M)
            q = np.einsum('iab,ib->ia', A, xyz)
            # Volume contraction of the blended transform estimates local pinching.
            loss.append(np.clip(1 - np.sqrt(np.abs(np.linalg.det(A[:, :, :3]))), 0, 0.6))
            rs.append([1 - r.measure(q)[0] / r.diameter for r in rings])
            shift.append(np.linalg.norm(np.einsum('ij,ijab,ib->ia', dn, M, xyz), axis=1))
        # Fit each pad from all its weapons. The contact side is locked.
        rs = np.array(rs)
        loss = fade(np.mean(loss, 0))
        shift = np.max(shift, axis=0)
        pad = np.zeros(len(names))
        for i, r in enumerate(rings):
            if r.name in ['cuff', 'forearm']:
                continue
            k = names.index(r.name)
            pad[k] = np.clip(
                (0.68 * np.mean(rs[:, i]) + 0.32 * np.max(rs[:, i]) - 0.012) * r.diameter * 0.58, 0, 2.3
            )
            if r.name == 'wrist':
                for z, s in enumerate(names):
                    if s.endswith('meta'):
                        pad[z] = pad[k] * 0.72
        amount = fade(pad[label], 4)
        mask = smooth((dist - 2.4) / 5.2) * smooth(fade(smooth((dist - 1.8) / 5.2), 2) * 1.2)
        mask *= (label > 0) & (label <= 20)
        blend = mask * np.minimum(0.29, 0.62 / np.maximum(shift, 0.01))
        size = mask * np.minimum(2.35, 0.68 * amount + np.minimum(0.93, loss * 4.4))
        # Weight rebalance and offset share a bounded travel budget.
        size[amount < 0.02] *= 0.22
        offset = n * size[:, None]
        # Follow the most compressed cross-sections. Residuals are measured
        # in each posed plane, unrotated and diffused along the connected
        # surface, not across adjacent fingers.
        addition = np.zeros_like(offset)
        sizes = np.zeros(len(xyz))
        for p in poses:
            A = np.einsum('ij,ijab->iab', w + blend[:, None] * dn, p[joints, :3, :])
            q = np.einsum('iab,ib->ia', A, xyz) + np.einsum('ijk,ik->ij', A[:, :, :3], offset)
            for ring in rings:
                if ring.name in ['forearm', 'wrist', 'cuff']:
                    continue
                sample = ring.sample(q)
                flat, diam = outline(sample)
                gain = np.clip(ring.diameter / diam - 1.018, -0.08, 0.215)
                if abs(gain) < 0.02:
                    continue
                _, axes = cv.PCACompute(sample.astype('f4'), mean=None, maxComponents=2)
                residual = (flat @ axes) * gain
                strength = 0.95 if ring.name.startswith('thumb') else 0.78
                for k in (ring.a, ring.b):
                    vec = np.einsum('ik,ikj->ij', residual, A[k, :, :3])
                    np.add.at(addition, k, strength * vec / len(poses))
                    np.add.at(sizes, k, 1 / len(poses))
        amount = fade(sizes, 5)
        extra = np.stack([fade(v, 5) for v in addition.T], axis=1) / np.maximum(0.45, amount[:, None])
        offset += mask[:, None] * extra
        offset = unit(offset) * np.minimum(np.linalg.norm(offset, axis=1), 2.95)[:, None]
        payload = np.round(np.column_stack((offset / 0.025, blend * 127))).astype('i1')
        yield payload


def attach(doc, data, part, key, fit):
    attrs = part['attributes']
    if key in attrs:
        # Replace existing tables on a re-bake, without growing the GLB.
        a = doc['accessors'][attrs[key]]
        v = doc['bufferViews'][a['bufferView']]
        if (a['componentType'], a['type'], a['count'], v['byteLength']) != (
            5120,
            'VEC4',
            len(fit),
            fit.nbytes,
        ):
            raise ValueError('Unexpected existing grip attribute')
        start = v.get('byteOffset', 0)
        data[start : start + fit.nbytes] = fit.tobytes()
    else:
        attrs[key] = len(doc['accessors'])
        doc['accessors'].append(
            dict(bufferView=len(doc['bufferViews']), componentType=5120, count=len(fit), type='VEC4')
        )
        doc['bufferViews'].append(dict(buffer=0, byteOffset=len(data), byteLength=fit.nbytes, target=34962))
        data.extend(fit.tobytes())


def bake(agent, output):
    command = ['node', str(TOOLS / 'grip-samples.mjs'), agent, '', 'skins', 'unfitted']
    with subprocess.Popen(command, stdout=subprocess.PIPE) as proc:
        try:
            hands = samples(json.loads(line) for line in proc.stdout)
        finally:
            proc.stdout.close()
        if proc.wait() or set(hands) != {'R', 'L'}:
            raise ValueError('Expected two fitted hands')
    hero = hands['R']['mesh']['hero']
    path = TOOLS.parent / 'assets/models' / (hero + 'Arms.glb')
    dest = output / path.name
    if dest.resolve() == path.resolve():
        raise ValueError('Choose a separate output directory for the fitted copy')
    raw = path.read_bytes()
    n = struct.unpack_from('<I', raw, 12)[0]
    doc = json.loads(raw[20 : 20 + n])
    data = bytearray(raw[28 + n :])
    for side, hand in hands.items():
        mesh = next(m for m in doc['meshes'] if m['name'] == hero + 'Glove' + side)
        part = mesh['primitives'][0]
        part.get('extras', {}).pop('gripPads', None)
        a = doc['accessors'][part['attributes']['POSITION']]
        view = doc['bufferViews'][a['bufferView']]
        offset = view.get('byteOffset', 0) + a.get('byteOffset', 0)
        positions = np.ndarray((a['count'], 3), '<f4', data, offset, (view.get('byteStride', 12), 4))
        if not np.allclose(positions * 1000, unpack(hand['mesh']['rest']), atol=1e-4):
            raise ValueError('The bind vertices do not match the input mesh')
        del positions
        for key, fit in zip(('_PISTOL_FIT', '_RIFLE_FIT'), compute(hand)):
            attach(doc, data, part, key, fit)
    doc['buffers'][0]['byteLength'] = len(data)
    meta = json.dumps(doc, separators=(',', ':')).encode()
    meta += b' ' * (-len(meta) % 4)
    header = struct.pack('<4s4I', b'glTF', 2, 28 + len(data) + len(meta), len(meta), 0x4E4F534A)
    dest.write_bytes(header + meta + struct.pack('<I4s', len(data), b'BIN\0') + data)
    print(dest)
