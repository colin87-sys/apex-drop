# The half-circle ARCH for the flight (plans/flight-paths/VARIETY.md sections 4 and 5):
#   python3 art/flight/arch-build.py  [VARIANT=stone|ice] [OUT=public/assets/flight/arch-stone.glb]
# A built arch standing on the ground: wedge blocks with a keystone, feet set into plinths that are
# buried in rubble and snow, and a lit edge round the inside of the opening (the 'Trim' mesh, which
# the game tints: next target, taken, missed).
# Blender axes: X across the opening, Y along the flight (the rider flies toward +Y), Z up, the
# ground at z = 0. The opening's inner radius is R = 5.5 m (the game's arch radius), centred on
# x = 0, z = 0; the game scales by its own radius / 5.5. Everything below z = 0 is the buried base
# so the arch sits on a slope without floating.
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
from mathutils import Vector
from kit import Kit, mat, export

VARIANT = os.environ.get('VARIANT', 'stone')
OUT = os.environ.get('OUT', f'public/assets/flight/arch-{VARIANT}.glb')
R = 5.5     # inner radius: the opening
T = 1.35    # ring thickness (radial)
D = 2.3     # depth along the flight
N = 13      # wedge blocks (odd: the middle one is the keystone)
GAP = 0.035 # radians of mortar between blocks

bpy.ops.wm.read_factory_settings(use_empty=True)
if VARIANT == 'ice':
    PAL = dict(a='#9fc9e6', b='#7fb0d6', core='#2d4f74', base='#5a6b82', base2='#47566b', snow='#eef5fc', ice='#c9ecff')
else:
    PAL = dict(a='#7d8ca3', b='#68778f', core='#2a3140', base='#59657a', base2='#485366', snow='#eef4fb', ice='#bfe6fa')
MATS = [
    mat('Block A', PAL['a']), mat('Block B', PAL['b']), mat('Mortar', PAL['core']),
    mat('Plinth', PAL['base']), mat('Rubble', PAL['base2']), mat('Snow', PAL['snow'], rough=0.95),
    mat('Ice', PAL['ice'], rough=0.2),
]
BA, BB, CORE, PLINTH, RUBBLE, SNOW, ICE = range(7)
TRIM_MAT = mat('Trim', '#ffb02e', em='#ffb02e', ems=4.0)

body = Kit(seed=7 if VARIANT == 'stone' else 11)
r = body.rng

def P(rad, a, y):
    return Vector((math.cos(a) * rad, y, math.sin(a) * rad))

# --- the ring: wedge blocks round a dark mortar core
body_core = []
for i in range(N):
    a0 = math.pi * i / N + GAP / 2
    a1 = math.pi * (i + 1) / N - GAP / 2
    key = i == N // 2
    to = T + (0.55 if key else r.uniform(-0.08, 0.14))   # outer face wanders a little: hand-cut
    dd = D / 2 + (0.3 if key else (0.12 if i % 2 else 0.0) + r.uniform(-0.04, 0.06))   # every other block stands proud
    ri = R - (0.06 if key else 0)
    pts = []
    for a in (a0, a1):
        for y in (-dd, dd):
            pts += [P(ri, a, y), P(R + to, a, y)]
    # bevel the outer corners so blocks read as cut stone, not boxes
    for a in (a0 + 0.012, a1 - 0.012):
        for y in (-dd - 0.08, dd + 0.08):
            pts.append(P(R + to * 0.55, a, y))
    body.hull(pts, BA if (i % 2 == 0) != key else BB)
# the core behind the gaps (thin, so the mortar lines read dark)
segs = 26
for i in range(segs):
    a0, a1 = math.pi * i / segs, math.pi * (i + 1) / segs
    pts = []
    for a in (a0, a1):
        for y in (-D / 2 + 0.25, D / 2 - 0.25):
            pts += [P(R + 0.1, a, y), P(R + T - 0.15, a, y)]
    body.hull(pts, CORE)

# --- snow lying on the top of the ring (only where the extrados faces up)
for i in range(N):
    a0 = math.pi * i / N + 0.01
    a1 = math.pi * (i + 1) / N - 0.01
    am = (a0 + a1) / 2
    if abs(am - math.pi / 2) > 0.95: continue
    key = i == N // 2
    to = T + (0.55 if key else 0.1)
    th = 0.45 * math.cos((am - math.pi / 2) * 1.4)
    pts = []
    for a in (a0, a1):
        for y in (-D / 2 - 0.12, D / 2 + 0.12):
            pts += [P(R + to - 0.05, a, y * 0.96), P(R + to + th, a, y * 0.8)]
    body.hull(pts, SNOW)

# --- feet: plinths buried in rubble and a snow drift, so nothing ends in a straight cut
for sx in (-1, 1):
    xc = sx * (R + T / 2)
    # a pier of three courses of rough-cut stones, wider than the ring and all of it outside the
    # opening (its inner face at x = R), stepping in as it rises
    pw = T + 1.6
    for c, (z0, z1, inset) in enumerate(((-1.8, -0.1, 0.0), (-0.1, 0.75, 0.15), (0.75, 1.5, 0.55))):
        w = pw - inset
        for j, (ya, yb) in enumerate(((-(D / 2 + 0.5), 0.05), (-0.05, D / 2 + 0.5))):
            x0, x1 = R + inset * 0.3 + 0.02, R + w
            jit = lambda: r.uniform(-0.09, 0.09)
            pts = []
            for x in (x0, x1):
                for y in (ya, yb):
                    for z in (z0, z1):
                        pts.append(Vector((sx * (x + jit()), y + jit(), z + (jit() if z == z1 else 0))))
            body.hull(pts, PLINTH if (c + j) % 2 == 0 else BB)
    body.box((sx * (R + pw * 0.55), 0, 1.62), (pw - 0.5, D + 0.7, 0.28), SNOW)   # snow on the top step
    for k in range(7):
        a = r.uniform(0, 6.283)
        d = r.uniform(1.3, 2.4)
        c = (sx * (R + 1.2 + abs(math.cos(a)) * d), math.sin(a) * (D / 2 + d * 0.6), r.uniform(-0.3, 0.05))
        s = r.uniform(0.5, 0.95)
        body.rock(c, (s, s * r.uniform(0.7, 1.1), s * 0.7), RUBBLE, n=9)
    # drift banked against the outside of the foot, and a lower one inside
    body.rock((sx * (R + T + 1.5), 0, -0.1), (2.0, D + 1.2, 1.0), SNOW, n=14, jag=0.12)
    body.rock((sx * (R + 1.0), -(D / 2 + 0.9), -0.2), (1.6, 0.9, 0.7), SNOW, n=12, jag=0.12)

# --- icicles off the front and back edges of the ring's underside, near the crown (short: the
# opening stays clear), and a few hanging off the keystone
for y in (-1, 1):
    for k in range(9):
        a = math.pi / 2 + (k - 4) * 0.13 + r.uniform(-0.03, 0.03)
        top = P(R + 0.05, a, y * (D / 2 - 0.05))
        body.spike(top, r.uniform(0.25, 0.6) * (1.3 if k == 4 else 1), 0.09, ICE)
    for k in range(4):
        body.spike(P(R + T + 0.6, math.pi / 2 + (k - 1.5) * 0.06, y * (D / 2 + 0.3)) + Vector((0, 0, -0.95)),
                   r.uniform(0.3, 0.55), 0.08, ICE)

body_o = body.to_object('Body', MATS)

# --- the lit edge: two bands round the inside of the opening, front and back, set into the
# underside of the ring, down to the cap stones
trim = Kit()
segs = 40
for y in (-D / 2 + 0.16, D / 2 - 0.16):
    for i in range(segs):
        a0, a1 = math.pi * i / segs, math.pi * (i + 1) / segs
        pts = []
        for a in (a0, a1):
            for dy in (-0.13, 0.13):
                pts += [P(R - 0.09, a, y + dy), P(R + 0.06, a, y + dy)]
        trim.hull(pts, 0)
    for sx in (-1, 1):
        trim.box((sx * (R - 0.0), y, 0.32), (0.16, 0.26, 0.4), 0)
for y in (-1, 1):
    yy = y * (D / 2 + 0.33)
    for sx in (-1, 1):
        trim.beam((0, yy, R + 1.25), (sx * 0.42, yy, R + 1.62), 0.17, 0, h=0.06)
trim_o = trim.to_object('Trim', [TRIM_MAT])

os.makedirs(os.path.dirname(OUT), exist_ok=True)
export(OUT, [body_o, trim_o])
