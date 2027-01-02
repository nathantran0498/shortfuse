from model import *
from scipy.optimize import minimize
import sys


# Relax existing pairs of textile skin weights near moving joints with a penalty on edge extension.
# Keep hardware, grip vertices, cuffs and single-joint vertices rigid. Share solutions at UV splits.
def fabric(m, g, P, R):
    v, j, w, f = m.geo(g)
    allowed = [
        i
        for i, k in enumerate(m.names)
        if k.split("_")[0] in {"Thigh", "Shin", "Knee", "Elbow", "Arm", "Forearm", "Hips", "Shoulder"}
    ]
    soft = np.flatnonzero(np.isin(j[:, :2], allowed).all(1) & (w[:, 1] > 0.0001) & (w[:, 2] == 0))
    if not len(soft):
        return
    # Use a signed transfer between the same two joint ids, consistently at coincident seams.
    js = np.sort(j[soft, :2], axis=1)
    sig = np.column_stack((np.round(v[soft] * 100000), js.astype(int)))
    _, h, ind = np.unique(sig, axis=0, return_index=True, return_inverse=True)
    ind = ind.flatten()
    sign = np.where(j[soft, 0] == js[:, 0], 1, -1)
    pair_w = np.where(sign == 1, w[soft, 0], w[soft, 1])[h]
    edges = np.unique(np.sort(np.vstack((f[:, [0, 1]], f[:, [1, 2]], f[:, [0, 2]])), axis=1), axis=0)
    edges = edges[np.isin(edges, soft).any(1)]
    a, b = edges.T
    length = np.linalg.norm(v[a] - v[b], axis=1)
    a = a[length > 0.0008]
    b = b[length > 0.0008]
    length = length[length > 0.0008]
    if not len(a):
        return
    base = []
    delta = []
    for p, r in zip(P, R):
        x = m.points(g, p, r)
        base.append(x[a] - x[b])
        e = np.zeros_like(x)
        dx = mult(r[js], v[soft, None, :] - m.bind[js]) + p[js]
        e[soft] = dx[:, 0] - dx[:, 1]
        delta.append(e)
    base = np.array(base)
    D = np.array(delta)
    da = D[:, a]
    db = D[:, b]
    limit = np.minimum(0.185, 0.013 / (np.linalg.norm(D[:, soft[h]], axis=2).max(axis=0) + 1e-8))
    index = np.full(len(v), len(h))
    index[soft] = ind
    A = index[a]
    B = index[b]

    def objective(t):
        x = np.append(t, 0)
        d = base + da * x[A, None] - db * x[B, None]
        norms = np.sqrt((d * d).sum(-1) + 1e-12)
        error = norms / length - 1
        stretch = np.maximum(error - 0.35, 0)
        change = np.minimum(error + 0.37, 0)
        f = (stretch**2 + 0.085 * error**2 + 0.4 * change**2).sum() / len(P) + 0.22 * (t * t).sum()
        grad = d * ((stretch + 0.085 * error + 0.4 * change) * 2 / (norms * length * len(P)))[:, :, None]
        gradA = np.bincount(A, weights=(grad * da).sum((0, 2)), minlength=len(x))
        gradB = np.bincount(B, weights=(grad * db).sum((0, 2)), minlength=len(x))
        return f, (gradA - gradB)[:-1] + 0.44 * t

    bounds = list(zip(np.maximum(-limit, 0.00001 - pair_w), np.minimum(limit, 1 - 0.00001 - pair_w)))
    res = minimize(
        objective,
        np.zeros(len(h)),
        method="L-BFGS-B",
        bounds=bounds,
        jac=True,
        options=dict(maxiter=60, ftol=1e-9),
    )
    new_w = m.acc(m.groups[g]["attributes"]["WEIGHTS_0"])
    new_w[soft, 0] += sign * res.x[ind]
    new_w[soft, 1] = 1 - new_w[soft, 0]
    print(g, len(soft), round(res.fun, 3), res.nit, flush=True)


def rebalance(m):
    samples = []
    for k in m.clips:
        t, p, r = m.clip(k)
        ids = np.linspace(
            0, len(t) - 2, 14 if k == "Run" else 5 if k in ("Walk", "Sprint") else 2, dtype=int
        )
        samples.extend((p[i], r[i]) for i in ids)
    P, R = zip(*samples)
    for g in m.groups:
        if g.replace(m.n + "_", "").startswith(("Arm.", "Sleeve.", "Leg.")):
            fabric(m, g, P, R)
