# Builds TWISTER's wreckage for APEX DROP (jump 2, plans/boss-jumps/overhaul/three-jumps) with
# Blender's Python module (pip install bpy):
#   python3 art/landmarks/twister-build.py  [OUT=public/assets/landmarks/twister.glb]
# One GLB, one root node per piece (src/render/boss/landmarks/twister.js clones them by name).
# Fully procedural, flat materials, no textures, exported without normals. Frame: see lowpoly.py
# (after export: x across, y up, the course runs down -z, so "forward" is -z).
#
#   cow       the cow, barn sized: 16 m from rump to chest, her back's top at y = 0 at the origin
#             (LEGEND lands on it, rides tail to head). Moving nodes: legFL legFR legBL legBR
#             (pivot at the hip), head (pivot at the neck), tail (pivot at the rump), udder.
#   barnroof  a torn-off barn roof, 18 m wide, 16 m long, ridge along the course at y = 0
#             (ROOKIE rides the ridge), torn rafters hanging under it.
#   bus       a school bus, 20 m long, its roof's top at y = 0 (PRO rides it front to back... no:
#             rear to front, the hood points down the course). Moving node: door (hinged).
#   windmill (blades node), outhouse, tractor, sofa, haybale, fence, sign, chicken: the small set.
import os, sys, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lowpoly import reset, mat, Part, Root, export

OUT = os.environ.get('OUT', 'public/assets/landmarks/twister.glb')
reset()
M = [
    mat('Hide', '#f4f1ea'),             # 0 the cow's white
    mat('Spot', '#1c1a1c'),             # 1 black patches, hooves, tyres
    mat('Pink', '#f2a0a8'),             # 2 muzzle, udder
    mat('Horn', '#e8d8b0'),             # 3 horns, bone
    mat('RoofRed', '#b8302a'),          # 4 barn red
    mat('Trim', '#f2efe6'),             # 5 white trim
    mat('Timber', '#7a5434'),           # 6 rafters, posts
    mat('BusYellow', '#ffb81c'),        # 7 school bus
    mat('Glass', '#2a3a48', rough=0.3), # 8 windows
    mat('Steel', '#8a929a', metal=0.5, rough=0.4),  # 9
    mat('StopRed', '#d8201c'),          # 10
    mat('Lamp', '#fff2b0', em='#ffd060', ems=2.0),  # 11 lights
    mat('Green', '#3c8a3a'),            # 12 tractor
    mat('Hay', '#e8c050'),              # 13
    mat('Sofa', '#d86a2a'),             # 14
    mat('Comb', '#e02a2a'),             # 15
    mat('Bell', '#ffcc33', metal=0.6, rough=0.35),  # 16
]
rnd = random.Random(7)

# ---------------- the cow ----------------
cow = Root('cow')
body = Part('cow_body', M, parent=cow)
# torso: a long ellipsoid, back flattened a little so the ride reads as a ridge, top at z = 0
body.blob((0, 0, -4.6), (4.6, 8.4, 4.6), 0, seg=14, rings=9, squash=lambda z: 1.0 - 0.15 * max(0, z - 0.7) / 0.3)
# rump and shoulders: hip bones and withers
for sx in (-1, 1):
    body.blob((sx * 2.6, -6.0, -1.6), (1.6, 2.0, 1.4), 0, seg=8, rings=5)
body.blob((0, 6.4, -1.4), (3.2, 2.2, 1.6), 0, seg=10, rings=5)
# Holstein patches: thin shells laid on the hide (flank patches thin across, back patches thin
# vertically), sunk in so only a sliver stands proud
def patch(x, y, z, a, b, thick, seed):
    if abs(x) > 2.5:   # on a flank: thin in x, pushed just under the surface
        body.blob((x, y, z), (thick, a, b), 1, seg=9, rings=5, jitter=0.1, seed=seed)
    else:              # on the back
        body.blob((x, y, z), (a, b, thick), 1, seg=9, rings=5, jitter=0.1, seed=seed)
for (x, y, z, a, b, sd) in [(4.25, 1.5, -4.4, 3.4, 2.6, 1), (-4.25, -2.0, -4.8, 3.8, 2.8, 2), (3.7, -5.4, -3.4, 2.2, 2.0, 3),
                            (-3.9, 4.6, -3.0, 2.4, 2.0, 4), (4.0, 5.6, -5.8, 1.6, 1.8, 5), (-4.1, -6.4, -5.2, 1.6, 1.6, 6)]:
    patch(x * 1.0, y, z, a, b, 0.55, sd)
for (x, y, a, b, sd) in [(0.9, -1.5, 2.4, 2.8, 7), (-1.3, 4.0, 1.8, 2.0, 8)]:
    patch(x, y, -0.15, a, b, 0.4, sd)
# collar and bell under the neck
body.cyl((-2.8, 7.4, -3.0), (2.8, 7.4, -3.0), 0.5, 0.5, 6, seg=6)
body.cyl((0, 7.6, -6.6), (0, 7.6, -8.4), 0.9, 1.3, 16, seg=8)
body.build()
# head on the neck (pivot at the neck's root): skull, pink muzzle, horns, ears, eyes
head = Part('head', M, loc=(0, 7.6, -2.2), parent=cow)
head.blob((0, 3.0, -1.2), (2.4, 3.2, 2.6), 0, seg=10, rings=6)
head.blob((0, 5.6, -2.6), (2.1, 1.6, 1.7), 2, seg=10, rings=5)
for sx in (-1, 1):
    head.blob((sx * 0.8, 6.9, -2.3), (0.35, 0.2, 0.45), 1, seg=6, rings=4)     # nostrils
    head.cyl((sx * 1.6, 2.4, 0.8), (sx * 3.4, 2.0, 2.4), 0.45, 0.12, 3, seg=6)  # horns
    head.blob((sx * 3.0, 1.8, -0.2), (1.6, 0.6, 0.8), 0, seg=8, rings=4, rz=sx * 0.3)  # ears
    head.blob((sx * 1.9, 4.0, 0.0), (0.55, 0.5, 0.6), 5, seg=8, rings=5)        # eye whites
    head.blob((sx * 2.25, 4.25, 0.05), (0.3, 0.3, 0.38), 1, seg=6, rings=4)     # pupils
head.blob((-1.0, 2.6, 0.6), (1.4, 1.6, 0.9), 1, seg=8, rings=4, jitter=0.1, seed=3)  # a patch over one eye
head.build()
# legs: pivot at the hip / shoulder, hanging down (code swings them)
for nm, sx, sy in (('legFL', -1, 1), ('legFR', 1, 1), ('legBL', -1, -1), ('legBR', 1, -1)):
    leg = Part(nm, M, loc=(sx * 2.9, sy * 5.4, -6.2), parent=cow)
    leg.cyl((0, 0, 0.6), (0, 0.2 * sy, -4.6), 1.35, 1.0, 0, seg=7)
    leg.cyl((0, 0.2 * sy, -4.6), (0, 0.3 * sy, -7.6), 0.95, 0.85, 0, seg=7)
    leg.cyl((0, 0.3 * sy, -7.6), (0, 0.35 * sy, -8.8), 1.0, 1.1, 1, seg=7)      # hoof
    if sy < 0: leg.blob((0, 0, -1.2), (1.2, 1.4, 1.6), 1, seg=6, rings=4, jitter=0.15, seed=sx + 5)
    leg.build()
tail = Part('tail', M, loc=(0, -8.2, -1.6), parent=cow)
tail.cyl((0, 0, 0), (0, -1.0, -5.5), 0.35, 0.22, 0, seg=6)
tail.blob((0, -1.2, -6.6), (0.8, 0.8, 1.4), 1, seg=7, rings=4, jitter=0.2, seed=11)
tail.build()
udder = Part('udder', M, loc=(0, -3.0, -8.6), parent=cow)
udder.blob((0, 0, -0.6), (2.0, 1.8, 1.3), 2, seg=10, rings=5)
for sx in (-1, 1):
    for sy in (-1, 1):
        udder.cyl((sx * 0.8, sy * 0.7, -1.4), (sx * 0.85, sy * 0.75, -2.5), 0.3, 0.22, 2, seg=6)
udder.build()

# ---------------- the barn roof ----------------
roof = Root('barnroof')
rp = Part('barnroof_shell', M, parent=roof)
W2, L2, DROP, TH = 9.0, 8.0, 4.0, 0.45
# two corrugated slopes: strips of red with a darker groove between (alternating height)
NS = 14
for sx in (-1, 1):
    for i in range(NS):
        y0 = -L2 + 2 * L2 * i / NS; y1 = y0 + 2 * L2 / NS
        # the near end (y < 0) is torn: ragged lengths
        if i == 0: y0 -= rnd.uniform(-0.6, 0.6)
        lift = 0.12 if i % 2 else 0.0
        rp.loft([[(0, y0, lift), (sx * W2, y0, -DROP + lift), (sx * W2, y0, -DROP - TH), (0, y0, -TH)],
                 [(0, y1, lift), (sx * W2, y1, -DROP + lift), (sx * W2, y1, -DROP - TH), (0, y1, -TH)]], 4)
# white trim: the ridge cap, the barge boards at the gable end, a hay-door frame on the far gable
rp.box((0, 0, 0.18), (0.9, 2 * L2 + 0.4, 0.3), 5)
for sx in (-1, 1):
    a = math.atan2(DROP, W2)
    rp.box((sx * W2 / 2, L2 + 0.2, -DROP / 2 + 0.1), (math.hypot(W2, DROP) + 0.4, 0.4, 0.5), 5, ry=sx * a)
# the far gable's triangle (red boards, white X brace), hanging under the ridge
rp.loft([[(-W2, L2, -DROP), (W2, L2, -DROP), (0, L2, -0.3)], [(-W2, L2 - 0.3, -DROP), (W2, L2 - 0.3, -DROP), (0, L2 - 0.3, -0.3)]], 4)
rp.box((0, L2 + 0.05, -DROP + 1.6), (3.2, 0.2, 2.6), 5)
rp.box((0, L2 + 0.1, -DROP + 1.6), (2.4, 0.2, 1.8), 6)
# rafters under the roof, several snapped and hanging (dark timber)
for i in range(7):
    y = -L2 + 1 + i * (2 * L2 - 2) / 6
    for sx in (-1, 1):
        a = math.atan2(DROP, W2)
        if i in (1, 4) and sx > 0:
            rp.box((sx * 3.0, y, -TH - 2.4), (0.5, 0.5, 4.8), 6, ry=0.4 * sx, rx=0.25)        # snapped, hanging
        else:
            rp.box((sx * W2 / 2, y, -DROP / 2 - TH - 0.25), (math.hypot(W2, DROP), 0.45, 0.45), 6, ry=sx * a)
    if i % 2 == 0: rp.box((0, y, -DROP - TH + 0.2), (2 * W2 - 1, 0.4, 0.4), 6)                  # tie beam
# a weathervane on the ridge (a rooster), and torn boards at the near end
rp.cyl((0, 4.0, 0.3), (0, 4.0, 3.0), 0.12, 0.08, 9, seg=5)
rp.box((0, 4.0, 3.2), (0.15, 1.6, 0.9), 1)
for k in range(6):
    x = rnd.uniform(-7, 7)
    rp.box((x, -L2 - rnd.uniform(0.3, 1.0), -DROP * abs(x) / W2 - TH - rnd.uniform(0.8, 2.0)), (0.35, 0.3, rnd.uniform(2, 3.5)), 6, rx=rnd.uniform(-0.5, 0.5), ry=rnd.uniform(-0.6, 0.6))
rp.build()

# ---------------- the school bus ----------------
bus = Root('bus')
bp = Part('bus_body', M, parent=bus)
BL, BW, BH = 20.0, 4.6, 5.0   # roof length, width, body height under the roof
# the body: a box with a rounded roof edge (roof top at z = 0); the hood points down the course (+y)
bp.box((0, -0.5, -BH / 2 - 0.3), (BW, BL - 1, BH - 0.6), 7)
bp.box((0, -0.5, -0.3), (BW - 0.8, BL - 1, 0.6), 7)
for sx in (-1, 1):
    bp.box((sx * (BW / 2 - 0.25), -0.5, -0.45), (0.5, BL - 1, 0.5), 7, ry=sx * 0.6)
# hood and grille
bp.box((0, BL / 2 + 1.6, -BH + 1.3), (BW - 0.4, 3.2, 2.6), 7, taper=0.92)
bp.box((0, BL / 2 + 3.25, -BH + 1.2), (BW - 1.4, 0.2, 2.0), 9)
bp.box((0, BL / 2 + 3.3, -BH - 0.1), (BW + 0.2, 0.6, 0.6), 1)            # bumper
for sx in (-1, 1):
    bp.blob((sx * 1.6, BL / 2 + 3.3, -BH + 2.0), (0.4, 0.15, 0.4), 11, seg=8, rings=4)  # headlights
# windows down both sides and the windscreen, black stripes under them
for sx in (-1, 1):
    for i in range(8):
        y = -BL / 2 + 1.8 + i * 2.1
        bp.box((sx * (BW / 2 + 0.02), y, -1.9), (0.1, 1.7, 1.6), 8)
    for z in (-3.1, -4.0):
        bp.box((sx * (BW / 2 + 0.03), -0.5, z), (0.08, BL - 1.2, 0.22), 1)
bp.box((0, BL / 2 - 0.02, -2.0), (BW - 0.8, 0.1, 1.9), 8)
bp.box((0, -BL / 2 - 0.01, -2.2), (BW - 1.2, 0.1, 1.6), 8)               # rear window
bp.box((0, BL / 2 - 0.05, -0.55), (2.8, 0.15, 0.6), 1)                   # SCHOOL BUS board
# red and amber roof lamps, wheels, the stop arm folded on the driver's side
for sx in (-1, 1):
    for sy, mi in ((1, 10), (-1, 10)):
        bp.blob((sx * 1.4, sy * (BL / 2 - 0.6), -0.1), (0.35, 0.2, 0.3), 11 if sx > 0 else mi, seg=6, rings=4)
    for y in (BL / 2 - 3.0, -BL / 2 + 3.5, -BL / 2 + 5.4):
        bp.cyl((sx * (BW / 2 - 0.4), y, -BH - 0.6), (sx * (BW / 2 + 0.35), y, -BH - 0.6), 1.1, 1.1, 1, seg=10)
        bp.cyl((sx * (BW / 2 + 0.3), y, -BH - 0.6), (sx * (BW / 2 + 0.4), y, -BH - 0.6), 0.55, 0.55, 9, seg=8)
bp.cyl((-BW / 2 - 0.3, BL / 2 - 4.5, -2.5), (-BW / 2 - 0.3, BL / 2 - 4.5, -2.5 + 0.01), 0.9, 0.9, 10, seg=8)
bp.build()
door = Part('door', M, loc=(BW / 2 + 0.05, BL / 2 - 1.6, -2.6), parent=bus)  # hinged at its front edge
for k, z in ((0, 0.0),):
    door.box((0.05, -0.75, z), (0.12, 1.5, 4.2), 7)
    door.box((0.12, -0.75, z + 0.8), (0.06, 1.1, 1.6), 8)
    door.box((0.12, -0.75, z - 1.2), (0.06, 1.1, 1.4), 8)
door.build()

# ---------------- the small set ----------------
wm = Root('windmill')
tw = Part('windmill_tower', M, parent=wm)
for sx in (-1, 1):
    for sy in (-1, 1):
        tw.cyl((sx * 2.2, sy * 2.2, 0), (sx * 0.5, sy * 0.5, 14), 0.18, 0.14, 9, seg=4)
for z in (3, 7, 11):
    k = 1 - z / 16
    for (a, b_) in (((-2.2 * k, -2.2 * k), (2.2 * k, -2.2 * k)), ((2.2 * k, -2.2 * k), (2.2 * k, 2.2 * k)), ((2.2 * k, 2.2 * k), (-2.2 * k, 2.2 * k)), ((-2.2 * k, 2.2 * k), (-2.2 * k, -2.2 * k))):
        tw.cyl((a[0], a[1], z), (b_[0], b_[1], z), 0.1, 0.1, 9, seg=4)
tw.box((0, -0.6, 14.2), (1.0, 2.6, 0.9), 9)
tw.box((0, -2.8, 14.3), (0.1, 2.4, 1.6), 10)                           # the vane
tw.build()
bl = Part('blades', M, loc=(0, 1.0, 14.2), parent=wm)
for i in range(12):
    a = 2 * math.pi * i / 12
    bl.box((math.cos(a) * 2.4, 0, math.sin(a) * 2.4), (0.6, 0.06, 3.6), 9, ry=-a + math.pi / 2)
bl.cyl((0, -0.4, 0), (0, 0.4, 0), 0.5, 0.5, 9, seg=8)
bl.build()

oh = Part('outhouse', M)
oh.box((0, 0, 2.2), (2.2, 2.2, 4.4), 6)
oh.box((0, 0, 4.6), (2.8, 2.8, 0.4), 4, rx=0.15)
oh.box((0, 1.12, 2.0), (1.6, 0.06, 3.6), 6)
oh.blob((0, 1.17, 3.4), (0.35, 0.05, 0.35), 13, seg=8, rings=3)       # the crescent (a round hole)
oh.build()

tr = Root('tractor')
tp = Part('tractor_body', M, parent=tr)
tp.box((0, 0.8, 1.9), (1.8, 3.6, 1.6), 10)
tp.box((0, -1.0, 2.7), (1.6, 1.8, 2.2), 10)
tp.box((0, -1.0, 4.0), (2.2, 2.2, 0.15), 1)
for sx in (-1, 1):
    tp.cyl((sx * 0.8, -1.0, 2.9), (sx * 0.8, -1.0, 3.9), 0.06, 0.06, 1, seg=4)
    tp.cyl((sx * 1.2, -1.3, 1.6), (sx * 1.9, -1.3, 1.6), 1.6, 1.6, 1, seg=12)   # big rear wheels
    tp.cyl((sx * 1.9, -1.3, 1.6), (sx * 2.0, -1.3, 1.6), 0.8, 0.8, 13, seg=8)
    tp.cyl((sx * 0.9, 2.2, 0.8), (sx * 1.4, 2.2, 0.8), 0.8, 0.8, 1, seg=10)
tp.cyl((0.5, 1.8, 2.6), (0.5, 1.8, 4.2), 0.15, 0.12, 1, seg=6)               # exhaust
tp.build()

so = Part('sofa', M)
so.box((0, 0, 0.7), (4.4, 1.8, 0.9), 14)
so.box((0, -0.75, 1.6), (4.4, 0.4, 1.6), 14)
for sx in (-1, 1): so.box((sx * 2.1, 0, 1.2), (0.45, 1.8, 1.1), 14)
for sx in (-1, 0, 1): so.box((sx * 1.4, 0.15, 1.25), (1.3, 1.3, 0.3), 5)
so.build()

hb = Part('haybale', M)
hb.cyl((-1.1, 0, 1.2), (1.1, 0, 1.2), 1.2, 1.2, 13, seg=12)
hb.cyl((-0.6, 0, 1.2), (-0.5, 0, 1.2), 1.24, 1.24, 6, seg=12, cap=False)
hb.cyl((0.5, 0, 1.2), (0.6, 0, 1.2), 1.24, 1.24, 6, seg=12, cap=False)
hb.build()

fe = Part('fence', M)
for i in range(5):
    fe.box((-6 + i * 3, 0, 0.8), (0.25, 0.25, 1.8), 5)
for z in (0.6, 1.3):
    fe.box((0, 0, z), (12.4, 0.12, 0.25), 5)
fe.box((-3.0, 0.1, 1.0), (3.2, 0.1, 0.2), 5, ry=0.5)
fe.build()

sg = Part('sign', M)
sg.cyl((0, 0, 0), (0, 0, 3.4), 0.08, 0.08, 9, seg=5)
sg.box((0, 0.05, 3.6), (1.4, 0.08, 1.4), 7, ry=math.pi / 4)
sg.box((0, 0.1, 3.6), (0.15, 0.04, 0.9), 1)
sg.build()

ch = Part('chicken', M)
ch.blob((0, 0, 0.6), (0.4, 0.55, 0.45), 5, seg=8, rings=5)
ch.blob((0, 0.45, 1.05), (0.22, 0.24, 0.26), 5, seg=7, rings=4)
ch.box((0, 0.45, 1.36), (0.08, 0.3, 0.16), 15)
ch.cyl((0, 0.66, 1.05), (0, 0.86, 1.0), 0.07, 0.0, 13, seg=4)
ch.blob((0, -0.5, 0.85), (0.25, 0.2, 0.35), 5, seg=6, rings=4)
for sx in (-1, 1):
    ch.blob((sx * 0.4, 0, 0.65), (0.1, 0.38, 0.25), 5, seg=6, rings=4)
    ch.cyl((sx * 0.15, 0, 0.25), (sx * 0.15, 0.05, 0.0), 0.04, 0.04, 13, seg=4)
ch.build()

export(OUT)
