"""Run with python3 -B tools/test_model_cv.py from the Shortfuse root."""
import tempfile
import unittest
from pathlib import Path

import cv2 as cv
import numpy as np

from grip_cv import Section
from model_cv import contours, mask


class Checks(unittest.TestCase):
    def test_rotating_or_scaling_a_closed_section(self):
        a = np.linspace(0, 2*np.pi, 24, endpoint=False)
        ring = np.stack([np.cos(a), np.sin(a), np.ones_like(a)], axis=1)
        rest = np.vstack([ring, ring * [1, 1, -1]])
        tris = []
        for i in range(24):
            j = (i+1) % 24
            tris.extend([(i, j, i+24), (j, j+24, i+24)])
        allowed = np.ones(len(rest), dtype=bool)
        section = Section('test', np.asarray(tris), rest[:, 2], rest, allowed)
        self.assertFalse(section.partial)
        rotated = rest @ cv.Rodrigues(np.array([.55, -.3, 1.2]))[0] + [23, 45, 67]
        self.assertAlmostEqual(section.measure(rotated)[0], section.diameter, places=5)
        self.assertAlmostEqual(section.measure(rotated * .8)[0] / section.diameter, .8, places=5)
        allowed[0] = False
        self.assertTrue(Section('test', np.asarray(tris), rest[:, 2], rest, allowed).partial)

    def test_cutout_and_opaque_background(self):
        image = np.zeros((64, 64, 4), dtype=np.uint8)
        image[4:60, 4:60, 3] = 255
        image[24:40, 24:40, 3] = 0
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / 'sample.png'
            cv.imwrite(str(path), image)
            regions = contours(mask(path), .5)
            self.assertEqual([len(r) for r in regions], [2])
            image[:, :, 3] = 255
            cv.imwrite(str(path), image)
            with self.assertRaises(ValueError):
                mask(path)


if __name__ == '__main__':
    unittest.main()
