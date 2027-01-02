from retarget import *
from collections import defaultdict


def edgeaudit(m, P, R):
    result = {}
    for g in m.groups:
        if not g.replace(m.n + "_", "").startswith(("Sleeve", "Grip", "Arm", "Leg", "Glove")):
            continue
        v, j, w, f = m.geo(g)
        a, b = np.unique(np.sort(np.vstack([f[:, [0, 1]], f[:, [1, 2]], f[:, [0, 2]]]), axis=1), axis=0).T
        # Same mesh, same material and topology. Compare stretching only, with a 1 mm cutoff.
        rest = np.linalg.norm(v[a] - v[b], axis=1)
        mask = rest >= 0.001
        a = a[mask]
        b = b[mask]
        rest = rest[mask]
        ratio = []
        for p, r in zip(P, R):
            x = m.points(g, p, r)
            ratio.append(np.linalg.norm(x[a] - x[b], axis=1) / rest)
        x = np.asarray(ratio)
        result[g] = dict(
            max=round(float(x.max()), 5),
            p99=round(float(np.percentile(x, 99)), 5),
            above_150_pct=round(float(np.mean(x > 1.5) * 100), 4),
            worst_sample=int(np.argmax(x.max(1))),
        )
    return result


def audit(m, k):
    t, P, R = m.clip(k)
    i = m.idx
    n = m.n
    stride, width, sup, y, d = dimensions(n, k)
    contact = []
    feet = []
    for s, l in [(1, "_L"), (-1, "_R")]:
        j = i["Ankle" + l]
        v = m.shoe(s)
        points = v @ tr(R[:, j]) + P[:, j, None]
        feet.append(points[:, :, 1].min(1))
        for f in range(len(t) - 1):
            a, b = points[f : f + 2]
            if max(a[:, 1].min(), b[:, 1].min()) > 0.003:
                continue
            ix = (a[:, 1] + b[:, 1]).argmin()
            delta = (b[ix] - a[ix]) + V(0, 0, stride * float((t[f + 1] - t[f]) / t[-1]))
            contact.append(float(np.linalg.norm(delta[[0, 2]]) * 1000))
    e = 1000 * np.max(np.linalg.norm(P[-1] - P[0], axis=-1))
    return dict(
        samples=len(t),
        length_s=round(float(t[-1]), 5),
        stride_m=stride,
        loop_gap_mm=round(float(e), 6),
        wrist_span_max_cm=round(float(max(abs(P[:, i["Wrist_L"], 0] - P[:, i["Wrist_R"], 0])) * 100), 2),
        sole_min_mm=round(float(np.min(feet)) * 1000, 5),
        support_pairs=len(contact),
        drift_mean_mm=round(float(np.mean(contact)), 4) if contact else None,
        drift_max_mm=round(float(np.max(contact)), 4) if contact else None,
    )


details = {}
for n in sys.argv[1:] or cast:
    m = Rig(n)
    post = Rig(n, out(n))
    details[n] = {}
    assert m.names == post.names and m.groups == post.groups and list(m.clips) == list(post.clips)
    assert m.j["materials"] == post.j["materials"]
    assert all(m.clip(k)[0].tobytes() == post.clip(k)[0].tobytes() for k in m.clips)
    for key in m.groups:
        assert all(
            np.array_equal(v, v1) for v, v1 in zip(m.geo(key), post.geo(key)) if v is not m.geo(key)[2]
        )
        _, j, w, _ = post.geo(key)
        assert np.max(abs(w.sum(axis=1) - 1)) < 0.0001 and np.min(w) >= 0 and (w > 0).sum(axis=1).max() <= 4
    for tag, obj in [("original", m), ("revised", post)]:
        details[n][tag] = {key: audit(obj, key) for key in ["Walk", "Run", "Sprint"] if key in obj.clips}
        data = details[n][tag]
        print(n, tag, data["Run"], flush=True)
        _, P, R = obj.clip("Run")
        data["edge_ratios_Run"] = e = edgeaudit(obj, P, R)
        print("edges", max(g["max"] for g in e.values()), max(g["p99"] for g in e.values()), flush=True)
    (dest / "motion_report.json").write_text(json.dumps(details, indent=2))
