from model import *
from scipy.interpolate import CubicHermiteSpline, PchipInterpolator
import sys, functools


def smooth(x):
    x = max(0, min(1, x))
    return x * x * (3 - 2 * x)


def ramp(x, a, b):
    return smooth((x - a) / (b - a))


def win(x, a, b, c, d):
    return ramp(x, a, b) - ramp(x, c, d)


def mix(a, b, u):
    return a + (b - a) * u


def legSolve(hip, ankle, pole, a, b):
    D = ankle - hip
    d = np.linalg.norm(D)
    axis = D / d
    x = (d * d + a * a - b * b) / (2 * d)
    return hip + axis * x + unit(pole - axis * (pole @ axis)) * sqrt(max(0, a * a - x * x))


def putPose(m, k, P, R):
    a = m.clips[k]
    ii = tr(R[:, m.par])
    r = ii @ R
    p = mult(ii, P - P[:, m.par])
    p[:, 0] = P[:, 0]
    r[:, 0] = R[:, 0]
    qt = Rot.from_matrix(r.reshape(-1, 3, 3)).as_quat().reshape(len(P), -1, 4)
    qt[1:] *= np.cumprod(np.where((qt[1:] * qt[:-1]).sum(-1) < 0, -1, 1), axis=0)[..., None]
    existing = {
        (c["target"]["node"], c["target"]["path"]): a["samplers"][c["sampler"]]["output"]
        for c in a["channels"]
    }
    for j, name in enumerate(m.names):
        for key, x, default in [
            ("rotation", qt[:, j], [0, 0, 0, 1]),
            ("translation", p[:, j], m.nodes[j].get("translation", [0, 0, 0])),
        ]:
            if (j, key) in existing:
                m.acc(existing[j, key])[:] = x
                continue
            if np.max(abs(x - default)) < 1.2e-6 and not (
                m.n == "Trooper"
                and (name == "Magazine" or name in ("Slide", "Arm_R") and key == "translation")
            ):
                continue
            x = np.asarray(x, "<f4")
            q = m.j
            new = len(q["accessors"])
            q["accessors"].append(
                dict(
                    bufferView=len(q["bufferViews"]),
                    componentType=5126,
                    type="VEC" + str(x.shape[1]),
                    count=len(x),
                )
            )
            q["bufferViews"].append(dict(buffer=0, byteOffset=len(m.b), byteLength=x.nbytes))
            m.b.extend(x.tobytes())
            a["channels"].append(dict(sampler=len(a["samplers"]), target=dict(node=j, path=key)))
            a["samplers"].append(dict(input=a["samplers"][0]["input"], output=new))


# Distances in metres per full left-to-left cycle. Last numbers are lateral placement and stance duration.
tuning = {
    "Engineer": (1.93, 1.18, 0.086, 0.344, 0.892, 0.051),
    "Bulwark": (2.22, 1.32, 0.113, 0.366, 1.013, 0.054),
    "Specter": (2.448, 1.30, 0.069, 0.30, 0.908, 0.060),
    "Marksman": (2.41, 1.30, 0.081, 0.332, 0.931, 0.052),
    "Trooper": (2.22, 1.24, 0.082, 0.344, 0.917, 0.049),
}


def dimensions(n, k):
    step, walk, width, hold, y, drop = tuning[n]
    if k == "Walk":
        return walk, width + 0.026, 0.608, y + 0.046, 0.030
    if k == "Sprint":
        return step, width, 0.281, y + 0.017, 0.056
    return step, width, hold, y + 0.034, drop


class Sole:
    def __init__(self, m, s):
        from scipy.spatial import ConvexHull

        v = m.shoe(s)[:, 1:].copy()
        v = v[ConvexHull(v).vertices]
        self.points = v
        ang = np.linspace(-24, 80, 1041) * pi / 180
        self.h = -(v @ np.array([np.cos(ang), -np.sin(ang)])).min(0)
        u = np.cumsum(self.h) * 0.1 * pi / 180
        self.g = u - u[240]
        self.ang = ang * 180 / pi

    def roll(self, ang):
        d = np.interp(ang, self.ang, self.g)
        return np.interp(ang, self.ang, self.h), d


@functools.lru_cache(None)
def curves(n, k):
    step, width, sup, y, drop = dimensions(n, k)
    walk = k == "Walk"
    heavy = n == "Bulwark"
    sprint = k == "Sprint"
    # Keep horizontal velocity continuous through lift and set-down. Heel comes up behind before the leg threads past the support leg.
    length = step * sup
    z0 = length * (0.49 if walk else 0.389 if heavy else 0.371)
    z1 = z0 - length
    sp = -step * (1 - sup)
    if walk:
        z = CubicHermiteSpline(
            [0, 0.14, 0.56, 0.875, 1],
            [z1, z1 + 0.5 * 0.14 * sp, -0.013, z0 - 0.06 * sp, z0],
            [sp, 0, 1.43, 0, sp],
        )
        a = PchipInterpolator([0, 0.22, 0.52, 0.796, 1], [21, 37, 11, -13, -10])
        h = PchipInterpolator([0, 0.35, 0.69, 0.87, 1], [0, 0.083, 0.046, 0.027, 0])
    else:
        z = CubicHermiteSpline(
            [0, 0.177, 0.565, 0.852, 1],
            [z1, z1 + 0.083 * sp, -0.115, z0 - 0.073 * sp, z0],
            [sp, 0, 1.95 if not heavy else 2.12, 0, sp],
        )
        a = PchipInterpolator([0, 0.198, 0.396, 0.64, 0.867, 1], [38, 64 if heavy else 70, 56, 19, -8, -5])
        up = 0.24 if sprint else 0.197 if n in ("Specter", "Trooper") else 0.176 if not heavy else 0.161
        h = PchipInterpolator([0, 0.16, 0.38, 0.639, 0.854, 1], [0, 0.48 * up, up, 0.56 * up, 0.32 * up, 0])
    return z0, z, a, h


def stepPose(n, k, u, s, sole):
    step, width, sup, y, drop = dimensions(n, k)
    walk = k == "Walk"
    z0, Zpath, Apath, Hpath = curves(n, k)
    if u <= sup:
        q = u / sup
        z = z0 - step * u
        a = (-10 if walk else -5) * (1 - ramp(q, 0, 0.204)) + (21 if walk else 38) * ramp(
            q, 0.617 if walk else 0.534, 1
        )
        h = 0
    else:
        q = (u - sup) / (1 - sup)
        a = Apath(q).item()
        z = Zpath(q).item()
        h = Hpath(q).item()
        width += (0.016 if walk else 0.03) * sin(pi * q) ** 2
    y, d = sole.roll(a)
    Y0 = RY(s * (4.8 if walk else 4.3))
    return V(s * width, y + h, z) + Y0 @ Z * d, Y0 @ RX(a)


def matrixAt(m, p, r, tgt, p0, r0):
    for j in tgt:
        h = m.par[j]
        R = r[h] @ r0[h].T
        p[j] = p[h] + R @ (p0[j] - p0[h])
        r[j] = R @ r0[j]


def kids(m, parent):
    S = {m.idx[parent]}
    for j, h in enumerate(m.par):
        if h in S:
            S.add(j)
    return sorted(S)[1:]


def locomote(m, k, u, p0, r0):
    n = m.n
    step, width, sup, y, drop = dimensions(n, k)
    walk = k == "Walk"
    fast = k == "Sprint"
    heavy = n == "Bulwark"
    eng = n == "Engineer"
    stealth = n == "Specter"
    p = p0.copy()
    r = r0.copy()
    i = m.idx
    b = m.bind
    f = tau * u
    lead = cos(f + 0.28)
    dip = 0.5 + 0.5 * cos(2 * (f - (1.48 if walk else 0.875)))
    yaw = {"Engineer": 1, "Bulwark": 3, "Marksman": -5, "Trooper": -6, "Specter": 0}[n]
    hp = V((0.026 if walk else 0.013) * sin(f + 0.417), y - drop * dip, -0.013 if walk else -0.046)
    pelvis = RY(yaw - (6 if walk else 8.2) * lead) @ RZ(1.65 * sin(f + 0.49))
    p[i["Hips"]] = hp
    r[i["Hips"]] = pelvis
    targets = {}
    for s, l in [(1, "_L"), (-1, "_R")]:
        a, A = stepPose(n, k, (u + 0.5 * (s < 0)) % 1, s, m.sol[s])
        j, h, e = [i[z + l] for z in ("Thigh", "Shin", "Ankle")]
        hip = pelvis @ (b[j] - b[i["Hips"]])
        la = np.linalg.norm(b[h] - b[j])
        lb = np.linalg.norm(b[e] - b[h])
        if n == "Trooper":
            la = 0.402
            lb = 0.452
        mx = a[1] - hip[1] + sqrt(max(0, (la + lb - 0.011) ** 2 - np.sum((hp + hip - a)[[0, 2]] ** 2)))
        hp[1] = mx - 0.008 * np.logaddexp(0, (mx - hp[1]) / 0.008)
        targets[l] = a, A, hip, la, lb
    p[i["Hips"]] = hp
    for s, l in [(1, "_L"), (-1, "_R")]:
        a, A, hip, la, lb = targets[l]
        hip = hp + hip
        j, h, e = [i[z + l] for z in ("Thigh", "Shin", "Ankle")]
        knee = legSolve(hip, a, V(s * (0.108 if not heavy else 0.173), 0, 1), la, lb)
        p[j] = hip
        p[e] = a
        p[h] = p[i["Knee" + l]] = knee
        r[j] = orient(b[h] - b[j], knee - hip) @ rotvec(b[h] - b[j], -s * 4)
        r[h] = orient(b[e] - b[h], a - knee) @ rotvec(b[e] - b[h], -s * 5)
        r[e] = A
        r[i["Knee" + l]] = blend(r[j], r[h], 0.55)
    # Apply a smaller counter-rotation at the shoulders than the hips. The head keeps sight of the destination.
    base, rot, lean = {
        "Engineer": (1, 12.0, 15.0),
        "Trooper": (-22, 4.8, 14.0),
        "Specter": (0, 13.0, 21.0),
        "Marksman": (-18, 5.0, 14.0),
        "Bulwark": (11, 6.0, 13.0),
    }[n]
    lean = (lean * 0.52 if walk else lean) + (4 if fast else 0)
    twist = cos(f + 0.052)
    torso = (
        RY(base + rot * (0.65 if walk else 1) * twist)
        @ RX(lean + 1.28 * sin(2 * f - 0.8))
        @ RZ((-1.4 if heavy else 0) - 2.1 * sin(f + 0.355))
    )
    chest = i["Chest"]
    c = p0[chest]
    sp = i["Spine"]
    r[sp] = blend(pelvis, torso, 0.56)
    p[sp] = hp + pelvis @ (b[sp] - b[i["Hips"]])
    p[chest] = p[sp] + r[sp] @ (b[chest] - b[sp])
    r[chest] = torso
    matrixAt(m, p, r, kids(m, "Chest"), p0, r0)
    if "Neck" in i:
        r[i["Neck"]] = blend(torso, RY(1) @ RX(lean * 0.38), 0.56)
        matrixAt(m, p, r, [i["Head"]], p0, r0)
    r[i["Head"]] = (
        RY(-2.45 * twist)
        @ RX(lean * 0.435 + 0.88 * sin(2 * f - 0.2))
        @ RZ((3 if n == "Trooper" else 0) + 0.95 * sin(f))
    )
    if eng:
        j = i["Rack"]
        h = i["Hips"]
        v = pelvis.T @ (p[i["Shin_L"]] - p[i["Thigh_L"]])
        r[j] = pelvis @ RX(-max(0, math.degrees(math.atan2(v[2], -v[1])) - 6) * 1.13)
        p[j] = hp + pelvis @ (b[j] - b[h])
        p[i["Spanner"]] = p[j] + r[j] @ (b[i["Spanner"]] - b[j])
        r[i["Spanner"]] = r[j]
        matrixAt(m, p, r, [i["Jaw"]], p0, r0)
    elif heavy:
        # Restore the entire shield/forearm system with a small translation only.
        for j in [i["Arm_L"]] + kids(m, "Arm_L"):
            p[j] = p0[j] + p[chest] - c
            r[j] = r0[j]
        if "Shield" in i:
            for j in [i["Shield"]] + kids(m, "Shield"):
                p[j] = p0[j] + p[chest] - c
                r[j] = r0[j]
    elif not stealth:
        rifle(m, k, u, p, r, p0, r0)
    if stealth:
        for s, l in [(1, "_L"), (-1, "_R")]:
            swingArm(m, s, l, k, u, p, r, p0, r0)
    if heavy or eng:
        for s, l in [(1, "_L"), (-1, "_R")]:
            if not heavy or s < 0:
                swingArm(m, s, l, k, u, p, r, p0, r0)
    return p, r


def rifle(m, k, u, p, r, p0, r0):
    # Weapon and grips are a single rigid frame. Reposition upper arms about it.
    i = m.idx
    b = m.bind
    troop = m.n == "Trooper"
    key = "STV_380" if troop else "SVD"
    j = i[key]
    ch = i["Chest"]
    walk = k == "Walk"
    sway = cos(tau * u - 0.19)
    if k in ("Run", "Walk"):
        refP, refR = m.rifleRef[k]
        B = (
            RY((2.5 if walk else 4.1) * sway)
            @ RX((1 if walk else 2.3) * sin(tau * u + 0.27) - (6 if troop and not walk else 0))
            @ RZ(1.8 * sin(tau * u))
        )
        g = (
            p[ch]
            + refP
            + V(
                -0.009 * sway,
                -0.02 * (not walk) + 0.009 * cos(tau * u * 2 + 0.45),
                0.016 if troop else 0.01,
            )
        )
        if troop:
            g += V(-0.016, -0.022, 0.06)
        target = B @ refR
        R = target @ r0[j].T
    else:
        g = p0[j].copy()
        R = I
        if troop:
            R = RY(11) @ RX(-2)
            g += V(-0.05, -0.014, 0.044)
    for a in [j] + kids(m, key) + [i["Spare"]]:
        p[a] = g + R @ (p0[a] - p0[j])
        r[a] = R @ r0[a]
    for s, l in [(1, "_L"), (-1, "_R")]:
        a, e, w = [i[n + l] for n in ("Arm", "Forearm", "Wrist")]
        for h in [w] + kids(m, "Wrist" + l):
            p[h] = g + R @ (p0[h] - p0[j])
            r[h] = R @ r0[h]
        if troop:
            fit = m.fit[l]
            J = fit["j"]
            p[J] = g + fit["o"] @ r[j].T
            r[J] = r[j] @ fit["u"]
        la = np.linalg.norm(b[e] - b[a])
        lb = np.linalg.norm(b[w] - b[e])
        if troop:
            la, lb = 0.277, 0.266
        if troop and s > 0:
            p[a] += V(0.007, 0, 0.03)
        d = p[w] - p[a]
        delta = np.linalg.norm(d) - la - lb + 0.009
        p[a] += unit(d) * (0.006 * np.logaddexp(0, delta / 0.006))
        principal = r[w] @ unit(b[w] - b[e])
        pole = unit(V(s * 0.62, -0.96, -0.15))
        pole = unit(pole - principal * (0.6 if s < 0 else 0.49))
        aim = legSolve(p[a], p[w], pole, la, lb)
        p[e] = aim
        p[i["Elbow" + l]] = aim
        r[a] = orient(r[a] @ (b[e] - b[a]), p[e] - p[a]) @ r[a]
        r[e] = orient(r[e] @ (b[w] - b[e]), p[w] - p[e]) @ r[e]
        r[i["Elbow" + l]] = blend(r[a], r[e], 0.5)
        if troop:
            j0 = i["Armor" + l]
            p[j0] = p[a] + V(0, 0.015, 0)
            r[j0] = blend(r[ch], r[a], 0.55)
            j0 = i["Cuff" + l]
            p[j0] = p[w]
            r[j0] = r[e]


def swingArm(m, s, l, k, u, p, r, p0, r0, amt=1):
    i = m.idx
    b = m.bind
    n = m.n
    heavy = n == "Bulwark"
    eng = n == "Engineer"
    stealth = n == "Specter"
    a, e, w = [i[n + l] for n in ("Arm", "Forearm", "Wrist")]
    f = tau * u
    walk = k == "Walk"
    run = k in ("Run", "Sprint")
    boost = k == "Sprint"
    alpha = -s * cos(f + 0.025)
    if run:
        ang = -18 + (29 if heavy else 42 if stealth else 38) * alpha
        bend = 84 + 8 * alpha - 5 * s * sin(f) + boost * 4
        lat = 0.32 if heavy else 0.33 if stealth else (0.39 if s < 0 else 0.255)
        curl = 0.86 + 0.055 * alpha
        inward = 0.09 + 0.28 * alpha + 0.102 * alpha**2 if not heavy else 0.03 + 0.19 * alpha
        if not heavy and not stealth:
            inward -= 0.084 + 0.09 * (s < 0)
    elif walk:
        ang = -10 + 21 * alpha
        bend = 36 + 8 * alpha
        lat = 0.35 if heavy or s < 0 else 0.295
        inward = 0.05 + 0.217 * alpha
        curl = 0.49 + alpha * 0.063
    else:
        ang = -8 + (3 if s < 0 else 0) + 1.89 * sin(f + 0.14 * s)
        bend = 31 + (4 if s > 0 else 0) + 1.7 * cos(f)
        lat = 0.436 if s < 0 else 0.305
        inward = -0.063 if s < 0 else -0.042
        curl = 0.42 + 0.038 * sin(f - 0.32)
        if heavy:
            lat = 0.32
            inward = 0.01
            bend += 8

    def axis(angle, x):
        return unit(V(x, -cos(angle * pi / 180), sin(angle * pi / 180)))

    du = axis(ang, s * lat)
    dv = axis(ang + bend, -s * inward)
    # Guide the elbow around thigh pockets. Use less clearance when the fist is forward.
    U = np.linalg.norm(b[e] - b[a])
    D = np.linalg.norm(b[w] - b[e])
    if run:
        span = 0.30 if stealth else 0.433 if heavy else 0.338 if s < 0 else 0.300
        tight = 0.153 if stealth else 0.27 if heavy else 0.167
        access = ramp(alpha, -0.32, 0.89)
        if stealth:
            access = ramp(alpha, 0.12, 0.95)
        if eng and s > 0:
            access = ramp(alpha, -0.15, 0.91)
        goal = span + (tight - span) * access
    elif walk:
        span = 0.295 if stealth else 0.426 if heavy else 0.359 if s < 0 else 0.310
        goal = span - (0.069 if not stealth else 0.033) * ramp(alpha, 0.38, 0.98)
    else:
        goal = (0.392 if heavy else 0.366 if s < 0 else 0.313) + 0.005 * cos(f + 0.82)
    if eng:
        if walk:
            goal += (0.033 if s < 0 else 0.052) * (1 - ramp(alpha, 0.47, 0.93))
        if run:
            goal += (0.044 if s < 0 else 0.038) * (1 - ramp(alpha, 0.04, 0.74))
    if stealth and walk:
        goal += 0.028
    if eng and walk and s == 1:
        goal += 0.018 * win(u, 0.285, 0.395, 0.463, 0.547)
    d0 = goal - s * p[a, 0]
    ex = np.clip((d0 + 0.045 + 0.026 * max(alpha, 0) * int(run or walk)) * 0.593, 0.042, U * 0.62)
    du = unit(du - du[0] * X) * sqrt(1 - (ex / U) ** 2) + s * ex / U * X
    vx = np.clip((d0 - ex) / D, -0.74, 0.74)
    dv = unit(dv - dv[0] * X) * sqrt(1 - vx * vx) + s * vx * X
    A = orient(b[e] - b[a], du) @ rotvec(b[e] - b[a], s * 6)
    if stealth:
        # Carry the pair of blades outboard with locked wrist, with no twist discontinuity at high cadence.
        tip = b[i["Tip" + l]] - b[i["Knife" + l]]
        F = frame(dv, V(s * 0.63, 0.86 if run else 0.55, 0.1)) @ frame(b[w] - b[e], r0[e].T @ r0[w] @ tip).T
        W = F @ r0[e].T @ r0[w]
    else:
        # The two glove scans have opposite palm conventions. Align the dorsal side with the outside of the body.
        normal = unit(V(s, 0, 0.11) if heavy else V(s, 0, 0.12))
        axis0 = b[w] - b[e]
        dorsal = -Z if heavy else Z
        F = frame(dv, normal) @ frame(axis0, dorsal).T
        handDir = b[i["Middle1" + l]] - b[w]
        W = (
            frame(rotvec(unit(np.cross(dv, normal)), (-5 if not run else -3)) @ dv, normal)
            @ frame(handDir, dorsal).T
        )
    if amt < 1:
        A = blend(r[a], A, amt)
        F = blend(r[e], F, amt)
        W = blend(r[w], W, amt)
    r[a] = A
    r[e] = F
    r[w] = W
    p[e] = p[a] + A @ (b[e] - b[a])
    p[w] = p[e] + F @ (b[w] - b[e])
    p[i["Elbow" + l]] = p[e]
    r[i["Elbow" + l]] = blend(A, F, 0.51)
    if "Shell" + l in i:
        r[i["Shell" + l]] = blend(r[i["Chest"]], A, 0.60 if not heavy else 0.36)
    matrixAt(m, p, r, kids(m, "Wrist" + l), p0, r0)
    if stealth:
        return
    if eng and s > 0:
        matrixAt(m, p, r, [i["Scanner"]], p0, r0)
    # Bend toward the palm, following a separate axis for each MCP joint. Thumb opposes without a backward kink.
    mid = unit(handDir)
    span = unit(b[i["Index1" + l]] - b[i["Little1" + l]])
    palm = unit(np.cross(mid, span)) * (-s)
    toward = Z if heavy else -Z
    if palm @ toward < 0:
        palm = -palm
    flex = unit(np.cross(mid, palm))
    for z, key in enumerate(("Index", "Middle", "Ring", "Little", "Thumb")):
        q = W
        for j in range(3):
            jj = i[key + str(j + 1) + l]
            h = m.par[jj]
            p[jj] = p[h] + r[h] @ (b[jj] - b[h])
            if key != "Thumb":
                ang0 = ([42, 59, 25] if not heavy else [29, 44, 19])[j] * (0.90 + 0.068 * z) * curl
                q = q @ rotvec(flex, ang0) @ rotvec(palm, (1.5 - z) * 1.15 * curl)
            elif heavy:
                q = q @ RY([22, 11, 9][j] * curl) @ RZ([16, 12, 10][j] * curl)
            else:
                init = (b[i["Thumb" + str(j + 2) + l]] - b[jj]) if j < 2 else V(-s * 0.009, -0.022, -0.006)
                direction = unit(
                    mid * [0.94, 0.94, 0.61][j]
                    + palm * [0.46, 0.62, 0.81][j]
                    + span * [0.32, -0.11, -0.49][j]
                )
                q = W @ blend(I, orient(init, direction), min(1, 0.47 + 0.63 * curl))
            r[jj] = q if amt >= 1 else r[h] @ blend(r0[h].T @ r0[jj], (W if not j else oldQ).T @ q, amt)
            oldQ = q
    if eng and s < 0:
        matrixAt(m, p, r, [i["Touch"]], p0, r0)


def edit(n):
    m = Rig(n)
    i = m.idx
    m.sol = {s: Sole(m, s) for s in [-1, 1]}
    m.rifleRef = {}
    if n == "Trooper":
        data = json.loads(Path(__file__).with_name("stv380-grip.json").read_text())
        m.fit = {l: {k: np.asarray(arr) for k, arr in fit.items()} for l, fit in data.items()}
    if n in ("Trooper", "Marksman"):
        for k in ("Walk", "Run"):
            t, p, r = m.clip(k)
            j = i["STV_380" if n == "Trooper" else "SVD"]
            m.rifleRef[k] = (
                (p[:-1, j] - p[:-1, i["Chest"]]).mean(0),
                Rot.from_matrix(r[:-1, j]).mean().as_matrix(),
            )
    new = {}
    for k in m.clips:
        move = k in ("Run", "Walk", "Sprint")
        if not move and n not in ("Engineer", "Bulwark", "Trooper"):
            continue
        t, p, r = m.clip(k)
        for v, tm in enumerate(t):
            u = float(tm) / float(t[-1])
            p0 = p[v].copy()
            r0 = r[v].copy()
            if move:
                p[v], r[v] = locomote(m, k, u, p0, r0)
            elif n == "Trooper":
                if k == "Ready":
                    weight = 1.0
                elif k == "Fall":
                    weight = 1 - ramp(tm, 0, 0.18)
                elif k.startswith("Hit"):
                    weight = 1 - win(tm, 0.03, 0.22, 0.42, t[-1])
                else:
                    weight = 1 - win(tm, 0, 0.32, t[-1] - 0.38, t[-1])
                if weight > 1.0e-6:
                    rifle(m, k, u, p[v], r[v], p0, r0)
                    if weight < 1:
                        p[v], r[v] = interpolate(m, (p0, r0), (p[v], r[v]), weight)
            else:
                for s, l in [(1, "_L"), (-1, "_R")]:
                    if n == "Bulwark" and s > 0:
                        continue
                    tt = float(tm)
                    end = float(t[-1])
                    if k == "Ready":
                        weight = 1.0
                    elif k == "Fall":
                        weight = 1 - ramp(tt, 0, 0.22)
                    elif k in ("Deploy", "Retract"):
                        weight = 1 - win(tt, 0.015, 0.37, 1.29, 1.77)
                    elif k == "Repair":
                        weight = (
                            1 - win(tt, 0.055, 0.384, 4.56, 4.89)
                            if s > 0
                            else 1 - win(tt, 0.59, 1.47, 3.52, 4.32)
                        )
                    elif k in ("Track", "Fire"):
                        weight = 1 - win(tt, 0.03, 0.47, end - 0.36, end - 0.04)
                    elif k.startswith("Hit"):
                        weight = 1 - win(tt, 0.08, 0.335, 0.45, end)
                    elif k == "Advance":
                        weight = 0
                    else:
                        weight = 1 - win(tt, 0.01, 0.45, end - 0.45, end - 0.025)
                    if weight > 1e-7:
                        swingArm(m, s, l, "Ready", 0 if k != "Ready" else u, p[v], r[v], p0, r0, weight)
        if move or k == "Ready":
            p[-1] = p[0]
            r[-1] = r[0]
        new[k] = (t, p, r)
        putPose(m, k, p, r)
    if n == "Specter":
        montage(m, new)
    m.save(out(n))
    print(n, flush=True)


def interpolate(m, A, B, q):
    if q <= 0:
        return A
    if q >= 1:
        return B
    a, ar = A
    b, br = B
    H = m.par
    dr = Rot.from_rotvec(Rot.from_matrix(tr(ar) @ br).as_rotvec() * q).as_matrix()
    r = ar @ dr
    d = mix(mult(tr(ar[H]), a - a[H]), mult(tr(br[H]), b - b[H]), q)
    p = mult(r[H], d)
    p[0] = mix(a[0], b[0], q)
    for j, h in enumerate(H):
        if j:
            p[j] += p[h]

    def lo(p, r):
        return min(
            p[m.idx["Ankle" + l], 1] + (m.sol[s].points @ r[m.idx["Ankle" + l], 1, 1:]).min()
            for s, l in [(1, "_L"), (-1, "_R")]
        )

    p[1:, 1] += mix(lo(a, ar), lo(b, br), q) - lo(p, r)
    return p, r


def montage(m, new):
    t, p, r = m.clip("Hunt")
    _, cp, cr = m.clip("Combo")

    def sample(p, r, phase):
        x = (phase % 1) * (len(p) - 1)
        j = int(x)
        return interpolate(m, (p[j], r[j]), (p[j + 1], r[j + 1]), x - j)

    for j, a in enumerate(t):
        if 0.34 < a < 3.38:
            f = (min(a, 2) + max(0, a - 2) * 1.35) / 0.72
            step = lambda k: sample(*new[k][1:], f)
            P = interpolate(m, step("Run"), step("Sprint"), ramp(a, 1.78, 2.22))
            if a < 0.74:
                P = interpolate(m, (p[0], r[0]), P, ramp(a, 0.34, 0.74))
            if a > 3.055:
                P = interpolate(m, P, sample(cp, cr, (a - 3.35) * 1.25 / 1.2), ramp(a, 3.055, 3.38))
            p[j], r[j] = P
            if 3.06 < a < 3.36:
                # Raise the blade elbow on the last step before the cross-body strike.
                ab = m.idx["Arm_L"]
                J = [ab] + kids(m, "Arm_L")
                turn = RZ(13 * win(a, 3.06, 3.143, 3.218, 3.36))
                p[j, J] = p[j, ab] + (p[j, J] - p[j, ab]) @ turn.T
                r[j, J] = turn @ r[j, J]
    putPose(m, "Hunt", p, r)
