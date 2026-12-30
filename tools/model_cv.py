"""Optional Shortfuse asset checks. Never loaded by a game client."""
import argparse
import json
import math
from pathlib import Path
import struct
import subprocess

import cv2 as cv
import numpy as np

from grip_cv import audit

TOOLS = Path(__file__).resolve().parent


def decode(raw):
    image = cv.imdecode(np.frombuffer(raw, np.uint8), cv.IMREAD_UNCHANGED)
    if image is None:
        raise ValueError('Image could not be decoded')
    return image


def mask(path):
    img = decode(path.read_bytes())
    if img.ndim == 3 and img.shape[2] == 4:
        img = img[:, :, 3]
    if img.ndim != 2 or img.dtype not in (np.uint8, np.uint16):
        raise ValueError('Use a grayscale mask or an image with transparency')
    out = cv.compare(img, int(np.iinfo(img.dtype).max / 2), cv.CMP_GT)
    if not 0 < cv.countNonZero(out) < out.size:
        raise ValueError('Mask requires both foreground and background')
    return out


def contours(binary, epsilon):
    paths, hierarchy = cv.findContours(binary, cv.RETR_CCOMP, cv.CHAIN_APPROX_SIMPLE)
    if hierarchy is None:
        raise ValueError('No contour found')
    loops = {}
    for i, path in enumerate(paths):
        curve = cv.approxPolyDP(path, epsilon, True)
        if len(curve) >= 3 and cv.contourArea(curve) > 0:
            loops[i] = curve.reshape(-1, 2).tolist()
    regions = {i: [p] for i, p in loops.items() if hierarchy[0, i, 3] < 0}
    for i, path in loops.items():
        parent = hierarchy[0, i, 3]
        if parent in regions:
            regions[parent].append(path)
    if not regions:
        raise ValueError('No polygon remaining. Reduce --epsilon')
    return list(regions.values())


def blockout(args):
    if not all(math.isfinite(v) and v > 0 for v in (args.width_mm, args.depth_mm, args.epsilon)):
        raise ValueError('Dimensions and simplification tolerance must be positive')
    payload = dict(regions=contours(mask(args.image), args.epsilon), width=args.width_mm, depth=args.depth_mm)
    subprocess.run(['node', str(TOOLS / 'model-blockout.mjs'), str(args.output / 'blockout.glb')],
                   input=json.dumps(payload), text=True, check=True)


def compare(args):
    a, b = mask(args.reference), mask(args.current)
    if a.shape != b.shape:
        raise ValueError('Use the same resolution and camera framing')
    overlap = cv.bitwise_and(a, b)
    iou = cv.countNonZero(overlap) / cv.countNonZero(cv.bitwise_or(a, b))
    preview = np.full((*a.shape, 3), (35, 23, 15), np.uint8)
    preview[a > 0] = (80, 150, 249)
    preview[b > 0] = (205, 224, 70)
    preview[overlap > 0] = (170, 151, 129)
    (args.output / 'overlay.png').write_bytes(cv.imencode('.png', preview)[1].tobytes())
    print(f'IoU {iou:.4f}, changed pixels {cv.countNonZero(cv.bitwise_xor(a, b))}')


def glb_images(path):
    raw = path.read_bytes()
    magic, version, size, n, tag = struct.unpack_from('<4s4I', raw)
    if (magic, version, size, tag) != (b'glTF', 2, len(raw), 0x4E4F534A):
        raise ValueError('Expected GLB 2.0')
    doc = json.loads(raw[20:20+n])
    if not doc.get('images'):
        return
    length, kind = struct.unpack_from('<II', raw, 20+n)
    if kind != 0x004E4942 or 28+n+length > size:
        raise ValueError('Invalid binary chunk')
    for i, image in enumerate(doc['images']):
        if 'bufferView' not in image:
            yield i, None
            continue
        view = doc['bufferViews'][image['bufferView']]
        offset, count = view.get('byteOffset', 0), view['byteLength']
        if view['buffer'] != 0 or offset < 0 or count <= 0 or offset + count > length:
            raise ValueError('Invalid embedded image bounds')
        yield i, raw[28+n+offset:28+n+offset+count]


def textures(args):
    if args.preview_size is not None and args.preview_size < 1:
        raise ValueError('Preview size must be positive')
    results = []
    for path in args.files:
        source = glb_images(path) if path.suffix.lower() == '.glb' else [(0, path.read_bytes())]
        for i, raw in source:
            entry = dict(file=str(path), index=i)
            results.append(entry)
            if raw is None:
                entry['issue'] = 'Not embedded'
                continue
            try:
                im = decode(raw)
            except (ValueError, cv.error):
                entry['issue'] = 'Could not decode'
                continue
            h, w = im.shape[:2]
            channels = im.shape[2] if im.ndim == 3 else 1
            entry.update(width=w, height=h, channels=channels)
            if channels == 4 and not cv.countNonZero(im[:, :, 3]):
                entry['issue'] = 'Fully transparent'
            if args.preview_size:
                factor = min(1, args.preview_size / max(h, w))
                small = cv.resize(im, (max(1, round(w*factor)), max(1, round(h*factor))), interpolation=cv.INTER_AREA)
                target = args.output / f'{len(results):03}-{path.stem}-{i}.png'
                target.write_bytes(cv.imencode('.png', small)[1].tobytes())
    (args.output / 'textures.json').write_text(json.dumps(results, indent=2), encoding='utf-8')
    errors = sum('issue' in x for x in results)
    print(f'{len(results)} images, {errors} issues')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(required=True)

    def command(name, handler):
        cmd = commands.add_parser(name)
        cmd.add_argument('--output', type=Path, default=Path('.model-build'))
        cmd.set_defaults(func=handler)
        return cmd

    grip = command('grips', audit)
    grip.add_argument('--agent', default='')
    grip.add_argument('--weapon', default='')
    grip.add_argument('--all-skins', action='store_true')
    def fit(args):
        from fit_grip import bake
        bake(args.agent, args.output)

    fitter = command('fit', fit)
    fitter.add_argument('--agent', required=True)
    draft = command('blockout', blockout)
    draft.add_argument('image', type=Path)
    draft.add_argument('--width-mm', type=float, required=True)
    draft.add_argument('--depth-mm', type=float, required=True)
    draft.add_argument('--epsilon', type=float, default=1.0)
    diff = command('compare', compare)
    diff.add_argument('reference', type=Path)
    diff.add_argument('current', type=Path)
    check = command('textures', textures)
    check.add_argument('files', type=Path, nargs='+')
    check.add_argument('--preview-size', type=int)
    args = parser.parse_args()
    args.output.mkdir(exist_ok=True, parents=True)
    args.func(args)


if __name__ == '__main__':
    main()
