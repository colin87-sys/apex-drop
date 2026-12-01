# The ROCK WINDOW for lap 2's thread (plans/flight-paths/VARIETY.md sections 4 and 5):
#   python3 art/flight/window-build.py  [OUT=public/assets/flight/rock-window.glb]
# A fin of rock standing across the flight with one hole punched through it, sky showing through.
# The hole is the flight's one tight gap: an ellipse 14 m wide and 8 m high, centred on the flight
# line, with a lit edge round its front (the 'Trim' mesh, which the game tints like the bullseye).
# The fin is blocky, stacked strata, thick at the foot and thinning to a ragged crest, snow on its
# ledges, and it sinks into the ground at both ends and below: nothing ends in a straight cut.
# Blender axes: X across the flight, Y along it (the rider flies toward +Y), Z up; the flight line
# through the hole's centre at the origin. The canyon floor is about 7 m below; the fin goes 14 m
# down so it is buried wherever it stands.
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
from mathutils import Vector
from kit import Kit, mat, export

OUT = os.environ.get('OUT', 'public/assets/flight/rock-window.glb')
A, B = 7.0, 4.0      # the hole's half width and half height
T = 3.2              # the frame's thickness round the hole
D = 2.8              # half depth of the fin at the hole (along the flight)
HALF = 42.0          # the fin's half length across the flight (the open lane at the thread is 30 m each side)
BASE = -14.0         # buried foot
CREST = 21.0         # crest height over the line at the middle

bpy.ops.wm.read_factory_settings(use_empty=True)
MATS = [
    mat('Rock', '#5b6680'), mat('Rock dark', '#434d63'), mat('Rock light', '#76829a'),
    mat('Rock warm', '#6a6878'), mat('Snow', '#eef4fb', rough=0.95), mat('Ice', '#a9dcf5', rough=0.2),
]
ROCK, ROCK2, ROCK3, ROCK4, SNOW, ICE = range(6)
TRIM_MAT = mat('Trim', '#ff3fa4', em='#ff3fa4', ems=4.0)

k = Kit(seed=77)
rng = k.rng

def ell(a, sa, sb):
    return Vector((math.cos(a) * sa, 0, math.sin(a) * sb))

def crest(x):
    """The fin's top over the line at x: a ragged ridge falling to the ground at both ends."""
    f = min(1.0, abs(x) / HALF)
    # (shoulders either side of a saddle over the hole, then falling away)
    return -7.0 + (CREST + 7.0) * (1 - f ** 2.4) - 3.0 * math.exp(-(x / 9) ** 2) + 3.0 * math.exp(-((abs(x) - 17) / 7) ** 2) + 1.2 * math.sin(x * 0.53)

# --- the frame: chunky voussoirs round the hole, a clean inner face, the lintel the heaviest
N = 16
for i in range(N):
    a0, a1 = 2 * math.pi * i / N, 2 * math.pi * (i + 1) / N
    top = math.sin((a0 + a1) / 2)
    pts = []
    for a in (a0, a1):
        tt = T * (1.0 + 0.35 * max(0.0, top)) * rng.uniform(0.9, 1.15)
        for y in (-D - 0.3, D + 0.3):
            pts.append(ell(a, A, B) + Vector((0, y, 0)))
            pts.append(ell(a, A + tt, B + tt) + Vector((0, y * rng.uniform(0.95, 1.2), 0)))
    k.hull(pts, ROCK3 if i % 4 == 0 else ROCK)

# --- the fin: big faceted rock masses stacked round the hole (left and right buttresses, the
# lintel over it, the sill under it), each a hull of jittered points, thick at the foot and
# thinning to a ragged crest; none crosses the hole
def depth(z):
    return D * (1.7 - 1.0 * max(0.0, min(1.0, (z - BASE) / (CREST - BASE))))

def chunk(x0, x1, z0, z1, m, n=16):
    pts = []
    for i in range(n):
        x = rng.uniform(x0, x1)
        z = rng.uniform(z0, min(z1, crest(x)))
        # (corners and edges more than the middle: blockier masses)
        if i < 8:
            x = (x0, x1)[i % 2] + rng.uniform(-0.8, 0.8)
            z = (z0, min(z1, crest(x)))[(i // 2) % 2] + rng.uniform(-0.6, 0.6)
        d = depth(z) * rng.uniform(0.8, 1.15)
        y = d if (i // 4) % 2 else -d
        pts.append(push(Vector((x, y + rng.uniform(-0.3, 0.3), z))))
    k.hull(pts, m)

def push(p, m=0.4):
    """Move a point that is inside the frame's outer ellipse out onto it."""
    sa, sb = A + T - m, B + T - m
    e = (p.x / sa) ** 2 + (p.z / sb) ** 2
    if e >= 1:
        return p
    a = math.atan2(p.z / sb, p.x / sa)
    q = ell(a, sa, sb)
    return Vector((q.x, p.y, q.z))

TONES = (ROCK, ROCK4, ROCK, ROCK, ROCK2, ROCK4)
ci = 0
def stack(x0, x1, z0, z1):
    """Fill a column with chunks bottom to top (strata of 4 to 7 m)."""
    global ci
    z = z0
    while z < z1 - 0.5:
        zz = min(z1, z + rng.uniform(4, 7))
        if zz > z1 - 2:
            zz = z1
        if min(crest(x0), crest(x1)) > z + 0.5:
            chunk(x0, x1, z - 0.8, zz, TONES[ci % len(TONES)])
            ci += 1
        z = zz

# buttresses either side: columns 6 to 11 m wide out to the ends
for sx in (-1, 1):
    x = A + T - 1.0
    while x < HALF:
        w = rng.uniform(6, 11)
        xa, xb = sorted((sx * x, sx * (x + w)))
        stack(xa, xb, BASE, max(crest(xa), crest(xb)) + 1)
        x += w - 1.2
# the lintel over the hole and the sill under it
for xa, xb in ((-A - T, -1.0), (-1.5, A + T)):
    stack(xa, xb, B + T - 1.2, max(crest(xa), crest(xb)) + 1)
    stack(xa, xb, BASE, -B - T + 1.2)

# snow on the steps: a strip along each chunk row's top where the fin thins
for j in range(22):
    x = rng.uniform(-HALF + 4, HALF - 4)
    z = rng.uniform(-6, crest(x) - 2)
    if (x / (A + T + 1)) ** 2 + (z / (B + T + 1)) ** 2 < 1:
        continue
    d = depth(z) * 1.05
    w = rng.uniform(2.5, 6)
    k.hull([push(Vector((x - w / 2, -d, z))), push(Vector((x + w / 2, -d, z))), push(Vector((x - w / 2, -d + 1.4, z + 0.5))),
            push(Vector((x + w / 2, -d + 1.4, z + 0.5))), push(Vector((x, -d - 0.25, z + 0.3)))], SNOW)
# the crest: broken teeth with snow
x = -HALF + 6
while x < HALF - 6:
    w = rng.uniform(4, 8)
    c = crest(x + w / 2)
    if c > -2:
        k.hull([Vector((x, -1.4, crest(x) - 1.2)), Vector((x + w, -1.4, crest(x + w) - 1.2)),
                Vector((x, 1.4, crest(x) - 1.2)), Vector((x + w, 1.4, crest(x + w) - 1.2)),
                Vector((x + w * rng.uniform(0.3, 0.7), rng.uniform(-0.4, 0.4), c + rng.uniform(1.0, 3.0)))], ROCK3)
        k.hull([Vector((x + 0.5, -1.9, crest(x) - 1.4)), Vector((x + w - 0.5, -1.9, crest(x + w) - 1.4)),
                Vector((x + 0.5, 1.2, crest(x) + 0.3)), Vector((x + w - 0.5, 1.2, crest(x + w) + 0.3)),
                Vector((x + 0.5, -1.9, crest(x) + 0.1)), Vector((x + w - 0.5, -1.9, crest(x + w) + 0.1)),
                Vector((x + w / 2, -2.4, c - 0.6))], SNOW)
    x += w + rng.uniform(1, 3)

# --- the sill: snow drifted into the hole's lower lip, and icicles off its top edge
k.hull([ell(a, A * 0.92, B) + Vector((0, y, 0.15)) for a in (math.pi * 1.25, math.pi * 1.4, math.pi * 1.6, math.pi * 1.75)
        for y in (-D - 0.3, D + 0.3)] + [Vector((0, 0, -B + 0.55))], SNOW)
for j in range(7):
    a = math.pi * (0.25 + 0.5 * j / 6)
    p = ell(a, A + 0.1, B + 0.1)
    k.spike((p.x, -D + 0.5 + rng.uniform(0, 1.5), p.z), rng.uniform(0.6, 1.4), 0.22, ICE)

# --- rubble at both feet where the fin meets the ground (about 7 m under the line)
for sx in (-1, 1):
    for j in range(6):
        x = sx * rng.uniform(HALF - 14, HALF + 2)
        k.rock((x, rng.uniform(-6, 6), -7.5 + rng.uniform(-0.3, 0.6)), (rng.uniform(1.2, 2.6),) * 2 + (1.0,), ROCK2, n=10)
for j in range(10):
    x = rng.uniform(-HALF + 6, HALF - 6)
    if abs(x) < A + T + 1:
        continue
    k.rock((x, rng.choice((-1, 1)) * rng.uniform(4.5, 7), -7.4), (rng.uniform(0.8, 1.8), rng.uniform(0.8, 1.6), 0.8), (ROCK2, SNOW)[j % 2], n=9)

body_o = k.to_object('Body', MATS)

# --- the lit edge: segments round the front of the hole, and a thinner ring round the back
t = Kit(seed=5)
NT = 28
for y, w in ((-D - 0.35, 0.3),):
    for i in range(NT):
        a0, a1 = 2 * math.pi * i / NT + 0.02, 2 * math.pi * (i + 1) / NT - 0.02
        pts = []
        for a in (a0, a1):
            for dy in (-0.12, 0.12):
                pts += [ell(a, A - 0.05, B - 0.05) + Vector((0, y + dy, 0)), ell(a, A + w, B + w) + Vector((0, y + dy, 0))]
        t.hull(pts, 0)
trim_o = t.to_object('Trim', [TRIM_MAT])

os.makedirs(os.path.dirname(OUT), exist_ok=True)
export(OUT, [body_o, trim_o])
