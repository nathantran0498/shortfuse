"""Landmark QA on the native rest geometry. Optional reference clips are local only."""

import argparse
import json
from pathlib import Path

import cv2 as cv
import mediapipe as mp
import numpy as np
from mediapipe.tasks.python import vision

from grip_cv import transforms, unpack, DIGITS


def observe(detector, rgb):
    result = detector.detect(mp.Image(image_format=mp.ImageFormat.SRGB, data=np.ascontiguousarray(rgb)))
    if not result.hand_landmarks:
        return None
    return np.array([(p.x, p.y, p.z) for p in result.hand_landmarks[0]])


def check(detector, mesh, output):
    # Render the two sides with a neutral material so clothing colour isn't a prior.
    p = unpack(mesh['rest'])
    o = np.linalg.inv(transforms(mesh['inverse']))[:, :3, 3]
    names = mesh['bones']
    base = o[names.index('wrist')]
    size = np.ptp([base[1], p[:, 1].max()]) * 1.54
    faces = unpack(mesh['index'], '<u4')
    faces = faces[(p[faces, 1].max(axis=1) > base[1] - 0.3 * size)]
    a, b, c = p[faces].transpose(1, 0, 2)
    normals = np.cross(b - a, c - a)
    normals /= np.maximum(1e-6, np.linalg.norm(normals, axis=1)[:, None])
    center = base[:2] + [0, size * 0.315]
    samples = []
    for sign in (-1, 1):
        canvas = np.full((512, 512, 3), [48, 60, 76], dtype=np.uint8)
        proj = np.array([sign, -1]) * 512 / size
        xy = np.rint((p[:, :2] - center) * proj + 256).astype('i4')
        light = normals @ np.array([-0.37 * sign, 0.57, 0.69 * sign])
        colors = (np.clip(0.64 + 0.33 * light, 0.2, 1)[:, None] * [255, 203, 166]).astype('u1').tolist()
        for i in (p[faces, 2].mean(axis=1) * sign).argsort():
            cv.fillConvexPoly(canvas, xy[faces[i]], colors[i], lineType=cv.LINE_AA)
        lm = observe(detector, canvas)
        if lm is None:
            continue
        joints = (lm[:, :2] * 512 - 256) / proj + center
        indices = [1 + 4 * i + j for i in range(5) for j in range(3)]
        refs = [names.index(d + '0' + str(j)) for d in DIGITS for j in (1, 2, 3)]
        errors = np.linalg.norm(joints[indices] - o[refs, :2], axis=1)
        for pt in np.rint(lm[:, :2] * 512).astype('i4'):
            cv.circle(canvas, tuple(pt), 3, (62, 244, 214), -1)
        samples.append((float(np.median(errors)), joints.tolist(), canvas))
    if not samples:
        return {'status': 'occluded'}
    err, points, view = min(samples, key=lambda s: s[0])
    cv.imwrite(str(output / (mesh['hero'] + mesh['side'] + '.png')), cv.cvtColor(view, cv.COLOR_RGB2BGR))
    return dict(status='ok' if err < size * 0.05 else 'review', median_mm=round(err, 3), points=points)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('source', type=Path)
    parser.add_argument('output', type=Path)
    parser.add_argument('--model', default='.model-build/hand_landmarker.task')
    parser.add_argument(
        '--video',
        action='store_true',
        help='Record both hands and timestamps in an optional reference clip',
    )
    args = parser.parse_args()
    args.output.mkdir(parents=True, exist_ok=True)
    settings = vision.HandLandmarkerOptions(
        base_options=mp.tasks.BaseOptions(model_asset_path=args.model),
        num_hands=2 if args.video else 1,
        running_mode=vision.RunningMode.VIDEO if args.video else vision.RunningMode.IMAGE,
        min_hand_detection_confidence=0.35,
        min_hand_presence_confidence=0.35,
    )
    with vision.HandLandmarker.create_from_options(settings) as detector:
        if args.video:
            cap = cv.VideoCapture(str(args.source))
            if not cap.isOpened():
                raise ValueError('Unreadable clip')
            fps = cap.get(cv.CAP_PROP_FPS) or 30
            with (args.output / 'clip.jsonl').open('w') as out:
                n = 0
                while True:
                    ok, bgr = cap.read()
                    if not ok:
                        break
                    rgb = mp.Image(
                        image_format=mp.ImageFormat.SRGB, data=cv.cvtColor(bgr, cv.COLOR_BGR2RGB)
                    )
                    ms = round(n * 1000 / fps)
                    r = detector.detect_for_video(rgb, ms)
                    hands = [
                        dict(side=c[0].category_name, points=[[x.x, x.y, x.z] for x in pts])
                        for c, pts in zip(r.handedness, r.hand_world_landmarks)
                    ]
                    print(json.dumps(dict(ms=ms, hands=hands)), file=out)
                    n += 1
            cap.release()
        else:
            result = {}
            for line in args.source.open():
                if '"rest":' not in line:
                    continue
                m = json.loads(line)
                name = m['hero'] + m['side']
                result[name] = check(detector, m, args.output)
                print(name, result[name]['status'], result[name].get('median_mm'), flush=True)
            (args.output / 'landmarks.json').write_text(json.dumps(result))


if __name__ == '__main__':
    main()
