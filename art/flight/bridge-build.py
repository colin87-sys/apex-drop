# The BRIDGE across the canyon for the flight (plans/flight-paths/VARIETY.md sections 4 and 5):
#   python3 art/flight/bridge-build.py  [OUT=public/assets/flight/bridge-rope.glb]
# A rope-and-plank footbridge slung between two rock ledges: a sagging deck of frosted planks, hand
# ropes with suspenders, pennants and icicles hanging underneath that whip past as you dive under,
# and lanterns along the deck's underside (the 'Trim' mesh, which the game tints) marking the gap.
# Blender axes: X across the canyon (the span), Y along the flight (the rider flies toward +Y),
# Z up. The span is SPAN m between the two posts' faces at x = +-SPAN/2; the game stretches X to its
# canyon's width so the ledges sink into the walls. z = 0 is the underside of the deck at mid-span
# (its lowest point); the deck rises SAG m to the ends.
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
from mathutils import Vector
from kit import Kit, mat, export

OUT = os.environ.get('OUT', 'public/assets/flight/bridge-rope.glb')
SPAN = 40.0
SAG = 1.3
DW = 2.2      # deck width (along the flight)
RAIL = 1.25   # hand rope height over the deck
PT = 0.14     # plank thickness

bpy.ops.wm.read_factory_settings(use_empty=True)
MATS = [
    mat('Plank', '#8a6446'), mat('Plank dark', '#6b4b35'), mat('Rope', '#c7b08a'),
    mat('Post', '#5a3e2c'), mat('Rock', '#5d6a80'), mat('Rock dark', '#465166'),
    mat('Snow', '#eef4fb', rough=0.95), mat('Ice', '#c4e8fb', rough=0.2),
    mat('Pennant red', '#e2463f'), mat('Pennant teal', '#2fb8b0'), mat('Pennant gold', '#f0b53a'),
    mat('Iron', '#2c2e36', rough=0.5, metal=0.6),
]
PLANK, PLANK2, ROPE, POST, ROCK, ROCK2, SNOW, ICE, PRED, PTEAL, PGOLD, IRON = range(12)
TRIM_MAT = mat('Trim', '#ffb02e', em='#ffb02e', ems=4.0)

k = Kit(seed=23)
r = k.rng
H = SPAN / 2

def zdeck(x):
    """Underside of the deck at x."""
    u = max(-1.0, min(1.0, x / H))
    return SAG * u * u

def rope(pts, w, m):
    for a, b in zip(pts, pts[1:]):
        k.beam(a, b, w, m)

# --- the deck: planks across its width, a few missing and a few askew
x = -H + 0.3
i = 0
while x < H - 0.3:
    i += 1
    if r.random() < 0.06 and abs(x) < H - 3:   # a missing plank (never at the ends)
        x += 0.5
        continue
    z = zdeck(x) + PT / 2
    slope = math.atan(2 * SAG * x / (H * H))
    w = r.uniform(0.3, 0.38)
    k.box((x, r.uniform(-0.06, 0.06), z), (w, DW + r.uniform(-0.15, 0.1), PT), PLANK if i % 3 else PLANK2,
          ry=-slope, rz=r.uniform(-0.05, 0.05))
    # frost on the top of some planks
    if r.random() < 0.45:
        k.box((x, r.uniform(-0.3, 0.3), z + PT / 2 + 0.03), (w * 0.85, r.uniform(0.6, 1.6), 0.06), SNOW, ry=-slope)
    x += w + r.uniform(0.07, 0.14)

# two stringers under the planks, and the hand ropes, sagging with the deck
N = 20
xs = [-H + SPAN * j / N for j in range(N + 1)]
# timber edge beams under the plank ends: the deck's silhouette from far off
for y in (-DW / 2 + 0.12, DW / 2 - 0.12):
    for a, b in zip(xs, xs[1:]):
        k.beam((a, y, zdeck(a) - 0.12), (b, y, zdeck(b) - 0.12), 0.26, PLANK2, h=0.3)
for y in (-DW / 2 - 0.05, DW / 2 + 0.05):
    rope([(xx, y, zdeck(xx) + RAIL + 0.2 * (1 - (xx / H) ** 2) * 0 + 0.15 * abs(xx / H)) for xx in xs], 0.14, ROPE)
    # suspenders from hand rope to deck edge
    for j in range(1, N):
        xx = xs[j]
        k.beam((xx, y, zdeck(xx) + PT), (xx, y, zdeck(xx) + RAIL + 0.15 * abs(xx / H)), 0.06, ROPE)
    # a diagonal lacing every other bay, so the side reads as netting from far away
    for j in range(0, N, 2):
        a, b = xs[j], xs[j + 1]
        k.beam((a, y, zdeck(a) + PT), (b, y, zdeck(b) + RAIL + 0.15 * abs(b / H)), 0.05, ROPE)

# --- under the deck: pennants and icicles that flick past as you go under
cols = [PRED, PTEAL, PGOLD]
for j in range(1, N):
    xx = xs[j] + r.uniform(-0.3, 0.3)
    for y in (-DW / 2 - 0.05, DW / 2 + 0.05):
        if j % 2 == 0:
            # a triangular pennant hanging off the edge, a little twisted
            top = zdeck(xx) - 0.02
            L = r.uniform(0.7, 1.0)
            tw = r.uniform(-0.25, 0.25)
            pts = [Vector((xx - 0.28, y, top)), Vector((xx + 0.28, y, top)),
                   Vector((xx - 0.28, y + 0.03, top)), Vector((xx + 0.28, y + 0.03, top)),
                   Vector((xx + tw, y + 0.015 + tw * 0.4, top - L))]
            k.hull(pts, cols[(j // 2) % 3])
        else:
            for q in range(r.randint(1, 3)):
                k.spike((xx + r.uniform(-0.3, 0.3), y * r.uniform(0.5, 1.0), zdeck(xx) - 0.02),
                        r.uniform(0.2, 0.5), 0.06, ICE)

# --- the ends: timber posts on rock ledges that sink into the canyon walls
for sx in (-1, 1):
    xe = sx * H
    ze = zdeck(xe)
    # the ledge: a rough slab under the deck end, reaching back into the wall
    k.rock((sx * (H + 3.5), 0, ze - 1.4), (5.5, 3.6, 1.6), ROCK, n=16, jag=0.18)
    k.rock((sx * (H + 5.0), 0.4, ze - 3.2), (4.5, 3.0, 2.4), ROCK2, n=14, jag=0.22)
    k.rock((sx * (H + 2.0), -0.6, ze - 0.6), (2.0, 2.4, 0.5), SNOW, n=12, jag=0.12)
    k.rock((sx * (H + 4.5), 0.5, ze - 0.4), (3.0, 2.8, 0.55), SNOW, n=12, jag=0.15)
    for y in (-1, 1):
        py = y * (DW / 2 + 0.25)
        # a pair of posts lashed together, leaning back
        top = (xe + sx * 0.4, py, ze + RAIL + 1.3)
        k.beam((xe + sx * 0.05, py, ze - 1.2), top, 0.32, POST, roll=0.2)
        k.box((top[0], top[1], top[2] + 0.12), (0.42, 0.42, 0.14), SNOW)
        for h in (0.4, RAIL + 0.15):
            k.beam((xe + sx * 0.1 - 0.0, py - 0.2, ze + h), (xe + sx * 0.1, py + 0.2, ze + h), 0.12, ROPE)
        # guy rope back into the rock, and an iron ring bolt
        k.beam(top, (xe + sx * 3.2, py * 1.6, ze - 0.4), 0.08, ROPE)
        k.box((xe + sx * 3.2, py * 1.6, ze - 0.4), (0.25, 0.25, 0.25), IRON)
    # a crossbar between the posts
    k.beam((xe + sx * 0.4, -(DW / 2 + 0.25), ze + RAIL + 1.0), (xe + sx * 0.4, DW / 2 + 0.25, ze + RAIL + 1.0), 0.22, POST)


# --- the lit edge: lanterns hanging under both edges of the deck, and a lit band along each
# edge's underside, so the gap under the bridge is outlined
t = Kit(seed=5)
lan = []
for j in range(2, N - 1, 2):
    xx = xs[j]
    for y in (-DW / 2 - 0.05, DW / 2 + 0.05):
        z = zdeck(xx)
        t.box((xx, y, z - 0.55), (0.2, 0.2, 0.3), 0, rz=0.785)
        lan.append((xx, y, z))
for y in (-DW / 2 + 0.12, DW / 2 - 0.12):
    for a, b in zip(xs[2:-2], xs[3:-1]):
        t.beam((a, y, zdeck(a) - 0.3), (b, y, zdeck(b) - 0.3), 0.1, 0, h=0.05)
for (xx, y, z) in lan:
    k.box((xx, y, z - 0.37), (0.3, 0.3, 0.07), IRON, rz=0.785)   # cap
    k.box((xx, y, z - 0.73), (0.24, 0.24, 0.06), IRON, rz=0.785)  # base
    k.beam((xx, y, z), (xx, y, z - 0.37), 0.03, ROPE)
body_o = k.to_object('Body', MATS)
trim_o = t.to_object('Trim', [TRIM_MAT])

os.makedirs(os.path.dirname(OUT), exist_ok=True)
export(OUT, [body_o, trim_o])
