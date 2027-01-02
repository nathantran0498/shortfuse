"""Paths for original ECHO assets and regenerated revisions."""

import os
from pathlib import Path
import json, struct

root = Path(os.environ["ECHO_ROOT"]).resolve()
dest = Path(os.environ.get("ECHO_OUT", root / "Movement")).resolve()
cast = "Engineer Trooper Specter Marksman Bulwark".split()


def orig(n):
    return root / n / "Motion" / (n + ("-STV380" if n == "Trooper" else "-Motion") + ".glb")


def read(p):
    b = p.read_bytes()
    l = struct.unpack_from("<I", b, 12)[0]
    return json.loads(b[20 : 20 + l]), b[28 + l :]
