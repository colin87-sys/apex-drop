# The HALF RING gate for the flight (plans/flight-paths/VARIETY.md sections 4 and 5).
#   python art/flight/ring-build.py  [OUT=public/assets/flight/arch-ring.glb]
# Round 4 (flight feel plan step 3, the person: "half rings should look like full rings stuck on
# the ground or the side"): the same glowing ring as the ones in the air, driven into the surface
# it stands on (the canyon floor, a slope or, turned on its side by the game, a canyon wall). The
# ring carries on below the surface, so on a bumpy floor or a curved wall it never ends in a cut,
# and where it goes in the crust has heaved up: tilted slabs of snow, broken rock and a spray mound
# at each foot, front and back.
#   'Trim'  the ring itself (the game tints it like the air rings: next target, taken, missed)
#   'Body'  the broken ground round its feet
# Blender axes: X across the opening, Y along the flight (the rider flies toward +Y), Z out of the
# surface; the surface at z = 0 and the ring's centre on it. The opening's inner radius is R = 7 m;
# the game scales by its own radius / 7.
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
from mathutils import Vector
from kit import Kit, mat, export

OUT = os.environ.get('OUT', 'public/assets/flight/arch-ring.glb')
R = 7.0              # inner radius: the opening
TUBE = 0.6           # the ring's tube radius (the air ring's proportions: a slim, round band)
RC = R + TUBE        # the tube's centre line
N = 72               # segments round the arc
S = 10               # sides round the tube
A0, A1 = math.radians(-38), math.radians(218)  # the arc drawn: the top and a buried stretch each side

bpy.ops.wm.read_factory_settings(use_empty=True)
MATS = [
    mat('Snow', '#eef4fb', rough=0.95), mat('Snow shade', '#c9d6e6', rough=0.95),
    mat('Rock', '#5d6a80'), mat('Rock dark', '#465166'), mat('Ice', '#a9d8ef', rough=0.3),
]
SNOW, SNOW2, ROCK, ROCK2, ICE = range(5)
TRIM_MAT = mat('Trim', '#38f2ff', em='#38f2ff', ems=4.0)

# --- the ring: a round tube on an arc that runs below the surface at both feet
trim = Kit()
bm = trim.bm
rings = []
for i in range(N + 1):
    a = A0 + (A1 - A0) * i / N
    c = Vector((math.cos(a) * RC, 0, math.sin(a) * RC))
    out = Vector((math.cos(a), 0, math.sin(a)))
    side = Vector((0, 1, 0))
    rings.append([bm.verts.new(c + (out * math.cos(t) + side * math.sin(t)) * TUBE)
                  for t in (2 * math.pi * j / S for j in range(S))])
for i in range(N):
    for j in range(S):
        a, b = rings[i][j], rings[i][(j + 1) % S]
        c, d = rings[i + 1][(j + 1) % S], rings[i + 1][j]
        bm.faces.new((a, b, c, d))
for rr in (rings[0], rings[-1]):
    bm.faces.new(rr if rr is rings[-1] else list(reversed(rr)))
trim_o = trim.to_object('Trim', [TRIM_MAT])

# --- the broken ground at each foot: where the ring goes in, the crust has heaved up round it
body = Kit(seed=47)
rng = body.rng
for sx in (-1, 1):
    xc = sx * RC
    # slabs of crust tilted up against the ring, front and back and to each side of the tube,
    # leaning away from it (as if the ring punched down through them)
    for k in range(9):
        th = (k / 9) * 2 * math.pi + rng.uniform(-0.2, 0.2)
        dx, dy = math.cos(th), math.sin(th)
        dist = TUBE + 0.55 + rng.uniform(0, 0.5)
        L, W = rng.uniform(1.6, 2.6), rng.uniform(1.0, 1.7)
        cx, cy = xc + dx * (dist + L * 0.4), dy * (dist + L * 0.4)
        tilt = rng.uniform(0.5, 0.85)  # lifted on the side nearest the ring
        # rz turns the slab's long side (X) out from the ring; ry lifts its inner end
        body.box((cx, cy, 0.2 + 0.45 * tilt), (L, W, 0.4), (SNOW, ROCK2, SNOW2)[k % 3],
                 ry=-tilt, rz=th + math.pi)
    # broken rock pushed up through the snow, mostly on the outside of the ring
    body.rock((xc + sx * 1.6, 0.4, -0.15), (1.6, 1.4, 1.2), ROCK, n=12, jag=0.3)
    body.rock((xc + sx * 1.1, -1.3, -0.25), (1.2, 1.0, 1.0), ROCK2, n=10, jag=0.3)
    body.rock((xc - sx * 1.2, 1.2, -0.3), (0.7, 0.6, 0.5), ROCK2, n=9, jag=0.3)
    # a mound of spray banked against the tube, front and back, and a lip of ice where it cut in
    for y in (-1, 1):
        body.rock((xc, y * (TUBE + 0.6), 0.0), (1.5, 0.9, 0.55), SNOW, n=14, jag=0.12)
        body.rock((xc + sx * 0.3, y * (TUBE + 0.25), 0.1), (0.9, 0.35, 0.3), ICE, n=8, jag=0.2)
    body.rock((xc, 0, -0.1), (3.2, 2.9, 0.3), ROCK2, n=16, jag=0.1)  # the dark crater the ring sits in
    # a few loose chunks thrown clear
    for k in range(4):
        th = rng.uniform(0, 2 * math.pi)
        d = rng.uniform(2.6, 3.6)
        body.rock((xc + math.cos(th) * d, math.sin(th) * d, 0.05), (0.35, 0.3, 0.25), SNOW if k % 2 else ROCK, n=7, jag=0.3)
body_o = body.to_object('Body', MATS)

os.makedirs(os.path.dirname(OUT), exist_ok=True)
export(OUT, [body_o, trim_o])
