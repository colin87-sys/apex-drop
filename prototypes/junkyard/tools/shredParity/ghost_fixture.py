# Shredders parity: reduce the Peak Park developer ghost (three-lines/peakpark_top/line/ghost_recording.npz, the PeakParkRace mission ghost,
# SbController + camera poses, ~30 Hz) to the numbers the parity tests compare against. Line frames only (345..2110, TP0 to the end of the line).
# Run: python3 -I tools/shredParity/ghost_fixture.py <ghost_recording.npz> <ghost_events.json> > tests/shredParity/data/ghostPeak.json
import sys, json, math
import numpy as np
d = np.load(sys.argv[1]); ev = json.load(open(sys.argv[2]))
t = d['time']; st = d['state']; sb = d['sb']; cam = d['cam']
N = len(t); idx = np.arange(N); LINE = (idx >= 345) & (idx <= 2110)
def qrot(q, v):
    x, y, z, w = q; u = np.array([x, y, z]); return v + 2 * np.cross(u, np.cross(u, v) + w * v)
P = sb[:, :3]; k = 3; V = np.zeros((N, 3))
for i in range(k, N - k): V[i] = (P[i + k] - P[i - k]) / (t[i + k] - t[i - k])
vh = np.hypot(V[:, 0], V[:, 2]); sp = np.linalg.norm(V, axis=1)
hdg = np.arctan2(V[:, 0], V[:, 2]); tpitch = np.arctan2(V[:, 1], vh)
yr = np.zeros(N)
for i in range(k, N - k): yr[i] = ((hdg[i + k] - hdg[i - k] + 3 * math.pi) % (2 * math.pi) - math.pi) / (t[i + k] - t[i - k])
land = np.zeros(N, bool); jump = st == 6
for i in range(1, N):
    if st[i - 1] == 6 and st[i] == 1: land |= (t >= t[i]) & (t < t[i] + 1.0)
ride = (st == 1) & (vh > 4) & LINE & ~land
alat = np.abs(vh * yr)
turn = []
for lo in (10, 14, 18, 22):
    b = ride & (vh >= lo) & (vh < lo + 4)
    if b.sum() < 20: continue
    thr = np.percentile(alat[b], 98); bb = b & (alat >= thr)
    turn.append({'vFrom': lo, 'vTo': lo + 4, 'n': int(b.sum()), 'aLatTop2pct': round(float(np.median(alat[bb])), 2), 'aLatMax': round(float(alat[b].max()), 2),
                 'radiusMin': round(float((vh[b] ** 2 / np.maximum(alat[b], 1e-3)).min()), 1)})
# camera (relative to the rider; the ride surface is ~0.95 m under the SbController)
cf = np.array([qrot(cam[i, 3:], np.array([0, 0, 1.])) for i in range(N)])
rel = cam[:, :3] - P
dist3 = np.linalg.norm(rel, axis=1)
hx, hz = np.sin(hdg), np.cos(hdg)
behind = -(rel[:, 0] * hx + rel[:, 2] * hz)
overSnow = rel[:, 1] + 0.95 + behind * np.tan(tpitch)  # height over the snow plane under the camera (the slope continued behind the rider)
cpitch = np.arcsin(np.clip(cf[:, 1], -1, 1)); relPitch = cpitch - tpitch
chdg = np.arctan2(cf[:, 0], cf[:, 2]); yawOff = (chdg - hdg + 3 * math.pi) % (2 * math.pi) - math.pi
def pct(a, m): x = a[m]; return {p: round(float(np.percentile(x, p)), 3) for p in (5, 50, 95)}
rideC = (st == 1) & (vh > 4) & LINE
cams = {'dist3': pct(dist3, rideC), 'behind': pct(behind, rideC), 'overSnow': pct(overSnow, rideC), 'pitchDeg': pct(np.degrees(cpitch), rideC),
        'pitchVsTravelDeg': pct(np.degrees(relPitch), rideC), 'yawOffDeg': pct(np.degrees(yawOff), rideC),
        'airBehind': pct(behind, jump & LINE), 'airOverRider': pct(rel[:, 1], jump & LINE), 'airPitchVsTravelDeg': pct(np.degrees(relPitch), jump & LINE)}
dv = []
for lo in (8, 12, 16, 20, 24, 28):
    b = rideC & (vh >= lo) & (vh < lo + 4)
    if b.sum() > 20: dv.append({'vFrom': lo, 'vTo': lo + 4, 'dist3': round(float(np.median(dist3[b])), 2), 'behind': round(float(np.median(behind[b])), 2)})
cams['byspeed'] = dv
# camera yaw lag: the delay that best lines the camera's heading up with the travel's (cross-correlation of their unwrapped rates)
ch = np.unwrap(chdg); th = np.unwrap(hdg); m = idx[rideC]; lo, hi = m.min(), m.max()
ts = np.arange(t[lo], t[hi], 1 / 60); a = np.interp(ts, t, th); c = np.interp(ts, t, ch)
best = min(((float(np.mean((np.interp(ts - L, ts, a) - c) ** 2)), L) for L in np.arange(0, 1.5, 1 / 60)))
cams['yawLagS'] = round(float(best[1]), 3)
# skids: riding frames slowing faster than drag + friction can (speed checks); median deceleration
acc = np.gradient(sp, t)
sk = rideC & (acc < -3.0)
skid = {'frames': int(sk.sum()), 'decelMedian': round(float(-np.median(acc[sk])), 2) if sk.sum() else None}
events = [{k2: e[k2] for k2 in ('t_takeoff', 's_takeoff', 's_landing', 'duration_s', 'v_takeoff', 'vh', 'vy', 'angle_deg', 'v_after_landing', 'feature_order')} for e in ev['events_tp0_to_end']]
out = {'source': 'PeakParkRace developer ghost (Shredders), line frames 345..2110; tools/shredParity/ghost_fixture.py', 'turn': turn, 'camera': cams, 'skid': skid,
       'events': events, 'line': {'speedMedian': round(float(np.median(vh[rideC])), 2), 'yawRateP95Deg': round(float(np.degrees(np.percentile(np.abs(yr[ride]), 95))), 1),
       'aLatP95': round(float(np.percentile(alat[ride], 95)), 2)}}
print(json.dumps(out, indent=1))
