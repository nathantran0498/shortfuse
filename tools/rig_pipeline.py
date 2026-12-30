"""Bake a pair of corrective profiles from the game's hand poses for each agent."""

import argparse
import base64
import json
import os
import struct
import subprocess
import sys
from pathlib import Path

import numpy as np
from scipy.optimize import lsq_linear
from scipy.spatial import cKDTree
from fit_grip import attach, prefilter, smooth, unit
from grip_cv import TOOLS, outline, sections, transforms, unpack

ROOT = TOOLS.parent
PROFILES = ('_PISTOL_FIT', '_RIFLE_FIT')


def array(text, dtype):
    return np.frombuffer(base64.b64decode(text), dtype)


def records(path):
    hands = {}
    with path.open() as stream:
        for line in stream:
            row = json.loads(line)
            if 'rest' in row:
                if row['side'] == 'R' and hands:
                    yield hands
                    hands = {}
                hands[row['side']] = (row, [[], []])
            else:
                hands[row['side']][1][int(not row['pistol'])].append(row)
    if hands:
        yield hands


def profiles(path, selected=None):
    for hands in records(path):
        if selected and hands['R'][0]['hero'] not in selected:
            continue
        for side, (m, groups) in hands.items():
            rest = unpack(m['rest'])
            faces = unpack(m['index'], '<u4')
            labels = array(m['labels'], 'u1')
            joints = array(m['joints'], 'u1').reshape(-1, 4)
            w = array(m['weights'], 'f4').reshape(-1, 4).astype(float)
            n, fade = prefilter(rest, faces)
            for mode, rows in enumerate(groups):
                if not m['fits']:
                    raise ValueError('Run model:cv fit first')
                fit = array(m['fits'][mode], 'i1').reshape(-1, 4).copy()
                weights = w * (1 + fit[:, 3, None] / 127 * (w / (w * w).sum(1)[:, None] - 1))
                base = rest + fit[:, :3] * 0.025
                stock = [r for r in rows if r['skin'] == 'stock']
                if not stock:
                    raise ValueError('Incomplete pose group')
                frames = [r['frames'][0] for r in stock]
                # Distances include variants, recoil poses and the other hand.
                clearance = (
                    np.minimum.reduce([array(f['distance'], 'u1') for r in rows for f in r['frames']])
                    * 0.025
                )
                mask = smooth((clearance - 1.6) / 3.6) * smooth(
                    fade(smooth((clearance - 1.25) / 4), 2) * 1.35
                )
                mask *= (labels > 0) & (labels <= 20)
                name = m['hero'] + side + PROFILES[mode]
                ref = next(r['frames'][0] for r in stock if r['weapon'] == ('ak' if mode else 'usp'))
                source = dict(
                    base=base,
                    faces=faces,
                    joints=joints,
                    weights=weights,
                    mask=mask,
                    heads=np.linalg.inv(transforms(m['inverse']))[:, :3, 3],
                    names=np.array(m['bones']),
                    transforms=np.linalg.inv(transforms(ref['toRest'])),
                    sample=unpack(ref['xyz']),
                )
                by_weapon = [
                    (
                        r['weapon'],
                        r['frames'][0],
                        [
                            array(f['distance'], 'u1')
                            for t in rows
                            if t['weapon'] == r['weapon']
                            for f in t['frames']
                        ],
                    )
                    for r in stock
                ]
                yield name, m, mode, fit, source, frames, n, fade, by_weapon


def prepare(folder, only=''):
    out = folder / 'sculpts'
    out.mkdir(exist_ok=True)
    for name, m, mode, fit, data, *_ in profiles(folder / 'contacts.jsonl'):
        if not only or name.startswith(only):
            np.savez(out / (name + '.npz'), **data)
        if only and name.startswith(only) and mode == 1 and m['side'] == 'L':
            break


def optimize(mesh, fit, data, frames, normal, fade, sculpt):
    # Each control affects neighbouring vertices on a single joint. Move
    # outwards/inwards along smoothed surface normals, never stretch bones.
    rings = [s for s in sections(mesh) if s.name not in ('forearm', 'cuff')]
    joints, weights = data['joints'], data['weights']
    mask = data['mask']
    field = np.stack([fade(d, 2) for d in sculpt.T], axis=1)
    field *= mask[:, None] * 0.72
    labels = array(mesh['labels'], 'u1')
    control = []
    for r in rings:
        select = [mesh['bones'].index(r.name)]
        if r.name == 'wrist':
            select += [i for i, n in enumerate(mesh['bones']) if n.endswith('meta')]
        # Blend across the joint according to topology, not Euclidean
        # distance, so corrections cannot jump onto adjacent fingers.
        control.append(fade(np.isin(labels, select).astype(float), 5) * mask)
    control = np.stack(control, axis=1)
    # Linearise the effect of pad pressure on equivalent diameter in each
    # observed plane, then solve a bounded fit shared by all the weapons.
    ids = np.unique(np.concatenate([a for r in rings for a in (r.a, r.b)]))
    x = np.zeros(len(rings))
    trials = []
    for frame in frames:
        rot = np.linalg.inv(transforms(frame['toRest']))[:, :3, :3]
        deform = np.einsum('ij,ijab->iab', weights[ids], rot[joints[ids]])
        original = unpack(frame['xyz'])
        base = original.copy()
        base[ids] += np.einsum('ijk,ik->ij', deform, field[ids])
        direction = np.zeros_like(base)
        direction[ids] = np.einsum('ijk,ik->ij', deform, normal[ids])
        trials.append((base, direction))
    for step in range(3):
        design = []
        target = []
        for base, direction in trials:
            pose = base + direction * (control @ x)[:, None]
            for r in rings:
                # Perturb only the sampled contour, in the same local frame
                # as the exact in-game linear blend. Open patches weigh less.
                sample = r.sample(pose)
                diameter = outline(sample)[1]
                gain = 100 / r.diameter * (0.62 if r.partial else 1.0)
                rhs = gain * (r.diameter - diameter)
                influences = np.zeros(len(x))
                a, b, t = r.a, r.b, r.t
                for k in np.where(control[np.r_[a, b]].max(0) > 0.005)[0]:
                    delta = (
                        direction[a] * control[a, k, None] * (1 - t)
                        + direction[b] * control[b, k, None] * t
                    ) * 0.08
                    influences[k] = gain * (outline(sample + delta)[1] - outline(sample - delta)[1]) / 0.16
                # Emphasise the worst bends without sacrificing other grips.
                weight = np.sqrt(1 + min(4, abs(rhs) * 0.52))
                design.append(influences * weight)
                target.append((rhs + influences @ x) * weight)
        a = np.vstack((design, 1.45 * np.eye(len(x))))
        b = np.r_[target, np.zeros(len(x))]
        optimum = lsq_linear(a, b, bounds=(-1.05, 1.48)).x
        x += 0.85 * (optimum - x)
    correction = field + normal * (control @ x)[:, None]
    correction = unit(correction) * np.minimum(1.6, np.linalg.norm(correction, axis=1))[:, None]
    out = fit.copy()
    out[:, :3] = np.clip(np.round(fit[:, :3] + correction / 0.025), -126, 126).astype('i1')
    if np.any(out[mask == 0] != fit[mask == 0]):
        raise RuntimeError('Contact drift')
    return out


def per_weapon(mesh, fit, new, data, frames, normal, fade):
    # A single correction can pinch on a thin handguard yet bulge on a
    # thick one. Store sparse deviations only where the shared fit misses.
    rings = [r for r in sections(mesh) if r.name not in ('forearm', 'cuff')]
    labels = array(mesh['labels'], 'u1')
    names = mesh['bones']
    controls = []
    for ring in rings:
        ids = [names.index(ring.name)]
        if ring.name == 'wrist':
            ids.extend(i for i, n in enumerate(names) if n.endswith('meta'))
        controls.append(fade(np.isin(labels, ids).astype(float), 4))
    controls = np.stack(controls, axis=1)
    shared = (new[:, :3].astype(float) - fit[:, :3]) * 0.025
    outputs = {}
    for weapon, frame, dist in frames:
        rot = np.linalg.inv(transforms(frame['toRest']))[:, :3, :3]
        deform = np.einsum('ij,ijab->iab', data['weights'], rot[data['joints']])
        direction = np.einsum('ijk,ik->ij', deform, normal)
        clearance = np.minimum.reduce(dist) * 0.025
        mask = smooth((clearance - 1.45) / 3.2) * smooth(fade(smooth((clearance - 1.15) / 3), 2) * 1.32)
        control = controls * mask[:, None]
        q = unpack(frame['xyz']) + np.einsum('ijk,ik->ij', deform, shared)
        # Optimise just the exceptional bends. Penalise large excursions
        # and include neighbouring sections in the objective.
        active = [
            i
            for i, r in enumerate(rings)
            if abs(1 - r.measure(q)[0] / r.diameter) > (0.023 if r.partial else 0.0095)
        ]
        if not active:
            continue
        basis = control[:, active]
        x = np.zeros(len(active))
        for _ in range(3):
            pose = q + direction * (basis @ x)[:, None]
            design = []
            target = []
            for r in rings:
                a, b, t = r.a, r.b, r.t
                if not basis[a].any() and not basis[b].any():
                    continue
                sample = r.sample(pose)
                diameter = outline(sample)[1]
                gain = 100 / r.diameter * (0.55 if r.partial else 1.0)
                deriv = np.zeros(len(x))
                for k in np.where(basis[np.r_[a, b]].max(0) > 0.005)[0]:
                    delta = (
                        direction[a] * basis[a, k, None] * (1 - t) + direction[b] * basis[b, k, None] * t
                    ) * 0.08
                    deriv[k] = gain * (outline(sample + delta)[1] - outline(sample - delta)[1]) / 0.16
                design.append(deriv)
                target.append(gain * (r.diameter - diameter) + deriv @ x)
            if not design:
                break
            a = np.vstack((design, 1.55 * np.eye(len(x))))
            b = np.r_[target, np.zeros(len(x))]
            x += 0.86 * (lsq_linear(a, b, bounds=(-1.24, 1.45)).x - x)
        diff = normal * (basis @ x)[:, None]
        # Stay within a small local envelope. The signed bytes are stored
        # separately from the existing tables so no vertex indices change.
        total = diff + shared
        diff = unit(total) * np.minimum(1.95, np.linalg.norm(total, axis=1))[:, None] - shared
        extra = np.round(diff / 0.025).astype('i1')
        take = np.where(np.any(extra, axis=1))[0]
        if not len(take):
            continue
        if take[-1] > 65535:
            raise ValueError('Grip needs 32-bit indices')
        packed = np.column_stack([take & 255, take >> 8, extra[take]]).astype('u1')
        outputs[weapon] = base64.b64encode(packed.tobytes()).decode()
    return outputs


def write_copy(src, dest, hero, updates):
    if src.resolve() == dest.resolve():
        raise ValueError('Use a separate output directory')
    raw = src.read_bytes()
    n = struct.unpack_from('<I', raw, 12)[0]
    doc = json.loads(raw[20 : 20 + n])
    data = bytearray(raw[28 + n :])
    for side in 'RL':
        mesh = next(v for v in doc['meshes'] if v['name'] == hero + 'Glove' + side)
        part = mesh['primitives'][0]
        pads = part.setdefault('extras', {})['gripPads'] = {}
        for attr in PROFILES:
            old, new, extras = updates[side, attr]
            pads.update(extras)
            view = doc['bufferViews'][doc['accessors'][part['attributes'][attr]]['bufferView']]
            i = view.get('byteOffset', 0)
            if data[i : i + old.nbytes] != old.tobytes():
                raise ValueError('Stale baseline: ' + hero)
            attach(doc, data, part, attr, new)
    meta = json.dumps(doc, separators=(',', ':')).encode()
    meta += b' ' * (-len(meta) % 4)
    head = struct.pack('<4s4I', b'glTF', 2, 28 + len(meta) + len(data), len(meta), 0x4E4F534A)
    dest.write_bytes(head + meta + raw[20 + n : 28 + n] + data)


def protect_edges(m, mode, folder, flags, fit, result, pads):
    # A long triangle can cut a thin trim even if all three vertices are
    # clear. Protect a neighbourhood of the measured intersections.
    from_targets = flags.get((m['hero'], m['side'], mode), {})
    if not from_targets:
        return
    guard = np.ones(len(fit))
    with (folder / 'contacts.jsonl').open() as stream:
        for line in stream:
            r = json.loads(line)
            if r['hero'] != m['hero'] or r['side'] != m['side'] or 'frames' not in r:
                continue
            for f in r['frames']:
                hits = from_targets.get((r['weapon'], r['skin'], f['time']))
                if not hits:
                    continue
                distance = cKDTree(hits).query(unpack(f['xyz']))[0]
                guard = np.minimum(guard, smooth((distance - 8) / 8))
    result[:, :3] = np.rint(fit[:, :3] + guard[:, None] * (result[:, :3].astype(float) - fit[:, :3]))
    for name, text in pads.items():
        arr = array(text, 'i1').reshape(-1, 5).copy()
        take = arr[:, 0].astype(int) % 256 + 256 * (arr[:, 1].astype(int) % 256)
        arr[:, 2:] = np.rint(arr[:, 2:] * guard[take, None])
        pads[name] = base64.b64encode(arr[np.any(arr[:, 2:], axis=1)].tobytes()).decode()


def issues(rows):
    flags = {}
    for r in rows:
        for frame in r['frames']:
            if frame['collisions']:
                k = (r['hero'], r['side'], int(not r['pistol']))
                flags.setdefault(k, {})[r['weapon'], r['skin'], frame['time']] = frame['hits']
    return flags


def solve(folder, baseline=ROOT / 'assets/models', flags=None):
    outputs = folder / 'models'
    outputs.mkdir(exist_ok=True)
    updates = {}
    for name, m, mode, fit, data, frames, normal, fade, by_weapon in profiles(
        folder / 'contacts.jsonl', {k[0] for k in flags} if flags else None
    ):
        sculpt = np.load(folder / 'sculpts' / (name + '.npy'))
        result = optimize(m, fit, data, frames, normal, fade, sculpt)
        pads = per_weapon(m, fit, result, data, by_weapon, normal, fade)
        if flags:
            protect_edges(m, mode, folder, flags, fit, result, pads)
        updates[m['side'], PROFILES[mode]] = fit, result, pads
        print(name, np.sum(np.any(fit != result, axis=1)), 'corrected', flush=True)
        if len(updates) == 4:
            src = baseline / (m['hero'] + 'Arms.glb')
            write_copy(src, outputs / src.name, m['hero'], updates)
            updates = {}


def verify(folder, agent):
    env = dict(os.environ, SHORTFUSE_RIG_INPUT=str(folder / 'models'))
    with subprocess.Popen(
        ['node', TOOLS / 'grip-samples.mjs', agent, '', 'skins'], env=env, stdout=subprocess.PIPE
    ) as proc:
        results = []
        for line in proc.stdout:
            r = json.loads(line)
            if 'frames' not in r:
                continue
            for f in r['frames']:
                f.pop('xyz')
                if f['angle'] > 80.001 or f['lengthError'] > 0.001:
                    raise ValueError('Bone limits exceeded on ' + r['hero'])
            results.append(r)
        if proc.wait() or not results:
            raise RuntimeError('Incomplete grip validation')
    (folder / 'contacts-qa.json').write_text(json.dumps(results))
    return issues(results)


def run():
    p = argparse.ArgumentParser()
    p.add_argument('--output', type=Path, default=Path('.model-build/pose'))
    p.add_argument('--agent', default='')
    p.add_argument(
        '--baseline', type=Path, help='Directory of clean family fits before per-weapon correction'
    )
    args = p.parse_args()
    folder = args.output.resolve()
    folder.mkdir(exist_ok=True, parents=True)
    if any(folder.iterdir()):
        raise ValueError('Choose a fresh output folder')
    baseline = args.baseline.resolve() if args.baseline else folder / 'baseline'
    if not args.baseline:
        # Deterministic rebuild from unmodified bind data. Never stack two
        # generations of the same correction on top of one another.
        from fit_grip import bake

        baseline.mkdir()
        for path in sorted((ROOT / 'assets/models').glob('*Arms.glb')):
            name = path.stem[:-4]
            if not args.agent or name.lower() == args.agent.lower():
                bake(name, baseline)
    for path in baseline.glob('*Arms.glb'):
        if args.agent and path.stem[:-4].lower() != args.agent.lower():
            continue
        with path.open('rb') as f:
            n = struct.unpack_from('<I', f.read(20), 12)[0]
            if b'"gripPads"' in f.read(n):
                raise ValueError('Expected a clean family fit, got ' + str(path))
    with (folder / 'contacts.jsonl').open('w') as f:
        subprocess.run(
            ['node', TOOLS / 'grip-samples.mjs', args.agent, '', 'skins', 'contacts'],
            stdout=f,
            check=True,
            env=dict(os.environ, SHORTFUSE_RIG_INPUT=str(baseline)),
        )
    subprocess.run(
        [
            sys.executable,
            TOOLS / 'rig_landmarks.py',
            folder / 'contacts.jsonl',
            folder / 'landmarks',
            '--model',
            ROOT / '.model-build/hand_landmarker.task',
        ],
        check=True,
    )
    marks = json.loads((folder / 'landmarks/landmarks.json').read_text())
    for name, entry in marks.items():
        if entry['status'] != 'ok':
            print('Inspect landmarks manually:', name)
    prepare(folder)
    env = dict(os.environ, BLENDER_USER_RESOURCES=str(ROOT / '.model-build/blender'))
    subprocess.run(
        [
            'blender',
            '-b',
            '-t',
            '3',
            '--python-exit-code',
            '1',
            '--python',
            TOOLS / 'pose_bake.py',
            '--',
            folder / 'sculpts',
        ],
        env=env,
        check=True,
    )
    solve(folder, baseline)
    flags = verify(folder, args.agent)
    if flags:
        solve(folder, baseline, flags)
        if verify(folder, args.agent):
            raise RuntimeError('Unresolved intersections. See contacts-qa.json')
    print('Validated models:', folder / 'models')


if __name__ == '__main__':
    run()
