"""Reader for HELIOS GLBs with joint-first nodes, float weights and shared clip timelines."""

from inventory import *
import numpy as np, math
from scipy.spatial.transform import Rotation as Rot
from math import cos, sin, tau, pi, sqrt


def V(*v):
    return np.array(v, float)


I = np.eye(3)
X, Y, Z = I


def RX(a):
    c = cos(a * pi / 180)
    s = sin(a * pi / 180)
    return np.array([[1.0, 0, 0], [0, c, -s], [0, s, c]])


def RY(a):
    c = cos(a * pi / 180)
    s = sin(a * pi / 180)
    return np.array([[c, 0, s], [0, 1.0, 0], [-s, 0, c]])


def RZ(a):
    c = cos(a * pi / 180)
    s = sin(a * pi / 180)
    return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1.0]])


def unit(a):
    return a / max(np.linalg.norm(a), 1e-9)


def blend(a, b, u):
    return a @ Rot.from_rotvec(Rot.from_matrix(a.T @ b).as_rotvec() * u).as_matrix()


def orient(a, b):
    a = unit(a)
    b = unit(b)
    v = np.cross(a, b)
    d = a @ b
    if d < -0.99999:
        return Rot.from_rotvec(pi * unit(np.cross(a, Y))).as_matrix()
    x, y, z = v
    m = V(0, -z, y, z, 0, -x, -y, x, 0).reshape(3, 3)
    return I + m + m @ m / (1 + d)


def frame(a, b):
    a = unit(a)
    c = unit(np.cross(a, b))
    return np.column_stack((a, np.cross(c, a), c))


def rotvec(v, deg):
    return Rot.from_rotvec(unit(v) * deg * pi / 180).as_matrix()


def mult(a, b):
    return (a @ b[..., None])[..., 0]


def tr(a):
    return a.swapaxes(-2, -1)


def out(n):
    return dest / (n + "-Motion.glb")


class Rig:
    def __init__(self, n, path=None):
        self.n = n
        self.j, b = read(path or orig(n))
        self.b = bytearray(b)
        self.nodes = self.j["nodes"]
        self.names = [self.nodes[i]["name"] for i in self.j["skins"][0]["joints"]]
        self.idx = {key: i for i, key in enumerate(self.names)}
        self.par = np.zeros(len(self.names), int)
        for i, k in enumerate(self.names):
            for z in self.nodes[i].get("children", []):
                self.par[z] = i
        self.bind = (
            -self.acc(self.j["skins"][0]["inverseBindMatrices"]).reshape(-1, 4, 4)[:, 3, :3].astype(float)
        )
        self.clips = {a["name"]: a for a in self.j["animations"]}
        self.groups = {m["name"]: m["primitives"][0] for m in self.j["meshes"]}
        self.mesh = {}

    def acc(self, i):
        a = self.j["accessors"][i]
        v = self.j["bufferViews"][a["bufferView"]]
        return np.frombuffer(
            self.b,
            dtype={5126: "f", 5121: "B", 5123: "H", 5125: "I"}[a["componentType"]],
            count=a["count"] * dict(VEC3=3, VEC2=2, VEC4=4, SCALAR=1, MAT4=16)[a["type"]],
            offset=v.get("byteOffset", 0) + a.get("byteOffset", 0),
        ).reshape(a["count"], -1)

    def clip(self, k):
        a = self.clips[k]
        N = len(self.names)
        t = self.acc(a["samplers"][0]["input"])[:, 0].copy()
        p = np.tile([j.get("translation", [0.0, 0.0, 0.0]) for j in self.nodes[:N]], (len(t), 1, 1)).astype(
            float
        )
        r = np.tile(np.eye(3), (len(t), N, 1, 1))
        for c in a["channels"]:
            j = c["target"]["node"]
            key = c["target"]["path"]
            x = self.acc(a["samplers"][c["sampler"]]["output"])
            if key == "rotation":
                r[:, j] = Rot.from_quat(x).as_matrix()
            elif key == "translation":
                p[:, j] = x
        for j, h in enumerate(self.par):
            if j:
                assert j > h
                p[:, j] = p[:, h] + mult(r[:, h], p[:, j])
                r[:, j] = r[:, h] @ r[:, j]
        return t, p, r

    def geo(self, key):
        if key not in self.mesh:
            q = self.groups[key]
            a = q["attributes"]
            self.mesh[key] = [self.acc(a[z]).copy() for z in ["POSITION", "JOINTS_0", "WEIGHTS_0"]] + [
                self.acc(q["indices"]).reshape(-1, 3).copy()
            ]
        return self.mesh[key]

    def points(self, key, p, r):
        v, j, w, tri = self.geo(key)
        return np.sum((mult(r[j], v[:, None] - self.bind[j]) + p[j]) * w[..., None], axis=1)

    def shoe(self, s):
        l = "_L" if s == 1 else "_R"
        i = self.idx["Ankle" + l]
        v, j, w, _ = self.geo(self.n + ("_Leg." if self.n == "Trooper" else "_Boot.") + l[-1])
        return v[np.any((j == i) & (w > 0.7), axis=1)] - self.bind[i]

    def save(self, path):
        self.j["buffers"][0]["byteLength"] = len(self.b)
        h = json.dumps(self.j, separators=(",", ":")).encode()
        h += b" " * (-len(h) % 4)
        path.write_bytes(
            struct.pack("<4sIII4s", b"glTF", 2, 28 + len(h) + len(self.b), len(h), b"JSON")
            + h
            + struct.pack("<I4s", len(self.b), b"BIN\0")
            + self.b
        )


def angles(a, b):
    x = (a * b).sum(-1) / np.linalg.norm(a, axis=-1) / np.linalg.norm(b, axis=-1)
    return np.arccos(x.clip(-1, 1)) * 180 / pi
