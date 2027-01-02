"""Regenerate selected actors in a staging directory using their original GLBs."""

from retarget import edit, dimensions
from soft import rebalance
from model import Rig, cast, orig, dest, out
from pathlib import Path
import sys, base64, subprocess


def build(n):
    if n not in cast:
        raise ValueError(n)
    dest.mkdir(exist_ok=True, parents=True)
    if out(n).resolve() == orig(n).resolve():
        raise ValueError("Output must be separate from source")
    edit(n)
    m = Rig(n, out(n))
    rebalance(m)
    strides = m.j.setdefault("extras", {}).setdefault(n.lower(), {}).setdefault("strides", {})
    for k in ("Walk", "Run", "Sprint"):
        if k in m.clips:
            strides[k] = dimensions(n, k)[0]
    m.save(out(n))
    with (dest / ("bob-" + n + ".json")).open("wb") as report:
        subprocess.run(["bob", "inspect", "--json", str(out(n))], stdout=report, check=True)
    page = orig(n).with_name(n + "-Motion.html")
    if page.exists():
        source = page.read_bytes()
        old = base64.b64encode(orig(n).read_bytes())
        if source.count(old) != 1:
            raise ValueError("The showroom does not match its source GLB")
        (dest / page.name).write_bytes(source.replace(old, base64.b64encode(out(n).read_bytes())))


if __name__ == "__main__":
    for actor in sys.argv[1:] or cast:
        build(actor)
