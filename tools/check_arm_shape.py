"""Compare an arm scan to its skinned GLB in bind space. Requires NumPy.

Run with python3 tools/check_arm_shape.py Arm_Warden.glb assets/models/WardenArms.glb
for a scan that keeps the original UVs and topology. Each arm can have its
own rigid transform. Both hands should use the same uniform scale.
"""
import argparse
import json
import struct
from collections import defaultdict
from pathlib import Path

import numpy as np


def meshes(path):
    data = path.read_bytes()
    magic, version, size, length, kind = struct.unpack_from('<4s4I', data)
    if magic != b'glTF' or version != 2 or size != len(data) or kind != 0x4E4F534A:
        raise ValueError(f'Expected a GLB 2.0 file at {path}')
    doc = json.loads(data[20:20 + length])

    def read(index, columns):
        a = doc['accessors'][index]
        v = doc['bufferViews'][a['bufferView']]
        if a['componentType'] != 5126 or 'sparse' in a:
            raise ValueError('Expected uncompressed float positions and UVs')
        offset = 28 + length + v.get('byteOffset', 0) + a.get('byteOffset', 0)
        stride = v.get('byteStride', columns * 4)
        return np.ndarray((a['count'], columns), '<f4', data, offset, (stride, 4))

    # A separate rigid cuff or sleeve on the control rig isn't part of the scan.
    skinned = {n['mesh'] for n in doc['nodes'] if 'skin' in n and 'mesh' in n}
    for index, mesh in enumerate(doc['meshes']):
        if skinned and index not in skinned:
            continue
        xyz, uv, corners = [], [], 0
        for part in mesh['primitives']:
            attr = part['attributes']
            corners += doc['accessors'][part.get('indices', attr['POSITION'])]['count']
            xyz.append(read(attr['POSITION'], 3))
            uv.extend(row.tobytes() for row in read(attr['TEXCOORD_0'], 2))
        yield mesh.get('name', 'arm'), np.vstack(xyz).astype(float), uv, corners


def align(source, target):
    # Procrustes fit with one scalar. Reflections would hide a swapped hand.
    x, y = source.mean(0), target.mean(0)
    a, b = source - x, target - y
    u, _, vt = np.linalg.svd(a.T @ b)
    if np.linalg.det(u @ vt) < 0:
        u[:, -1] *= -1
    turn = u @ vt
    scale = ((a @ turn) * b).sum() / (a * a).sum()
    return scale, turn * scale, y - x @ turn * scale


def compare(scan, rig, tolerance):
    lookup = defaultdict(list)
    corners = 0
    for _, points, keys, size in meshes(scan):
        corners += size
        for p, key in zip(points, keys):
            lookup[key].append(p)
    # Different exporters can split a vertex at a normal seam. Require full
    # coverage of every distinct position/UV pair and the same triangle count.
    missing = {(key, p.tobytes()) for key, positions in lookup.items() for p in positions}
    scales, worst = [], 0
    for name, points, keys, size in meshes(rig):
        corners -= size
        unique = [i for i, key in enumerate(keys) if len(lookup[key]) == 1]
        if len(unique) < 4 or any(not lookup[k] for k in keys):
            raise ValueError(f'Cannot match {name} to the source UV layout')
        _, matrix, shift = align(np.array([lookup[keys[i]][0] for i in unique]), points[unique])
        # Mirrored UV islands may share coordinates at different positions.
        source = np.array([min(lookup[k], key=lambda p: np.linalg.norm(p @ matrix + shift - q))
                           if len(lookup[k]) > 1 else lookup[k][0] for k, q in zip(keys, points)])
        scale, matrix, shift = align(source, points)
        error = np.linalg.norm(source @ matrix + shift - points, axis=1) * 1000
        scales.append(scale)
        worst = max(worst, error.max())
        missing.difference_update((k, p.tobytes()) for k, p in zip(keys, source))
        print(f'{name}  {len(points)} vertices  scale {scale:.6f}  '
              f'max error {error.max():.5f} mm at vertex {error.argmax()}')
    if missing or corners:
        raise SystemExit(f'Unmatched source vertices {len(missing)}, triangle corner difference {corners}')
    if not scales or not np.allclose(scales, scales[0], rtol=1e-4) or worst > tolerance:
        raise SystemExit('Arm geometry differs from the source. Inspect the affected vertices.')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('scan', type=Path)
    parser.add_argument('rig', type=Path)
    parser.add_argument('--tolerance-mm', type=float, default=0.1)
    args = parser.parse_args()
    compare(args.scan, args.rig, args.tolerance_mm)
