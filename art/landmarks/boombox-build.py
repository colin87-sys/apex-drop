# Builds BASS DROP's set for APEX DROP (jump 8, plans/boss-jumps/overhaul/three-jumps) with
# Blender's Python module (pip install bpy):
#   python3 art/landmarks/boombox-build.py  [OUT=public/assets/landmarks/boombox.glb]
# One GLB, one root node per piece (src/render/boss/landmarks/boombox.js clones them by name and
# fits them to the sim's tier arcs). Procedural, flat materials, no textures, no normals.
# Frame: see lowpoly.py (after export: x across, y up, the course runs down -z; the faces that
# look at the rider look up the course, +z).
#
#   boombox    84 wide, 20 deep, 40 tall, origin at the middle of its foot. An open tape bay
#              through the middle (|x| <= 13.5, foot to 33) for short flights. Speakers on the face
#              toward the rider at x = +-28; moving nodes coneL / coneR (pivot at the cone's
#              centre, they pump along the course), door (the cassette door, flipped up open over
#              the bay, hinged at the lintel).
#              The handle lies folded on the top, so the top stays a flat line 0.8 m proud.
#   meter      one level-meter bar, 1 x 1 x 1, origin at the middle of its foot (code instances
#              and scales it): a dark housing with a lit face toward the rider.
#   mirrorball radius 5, origin at its centre, a chain up 8 m.
#   arch       the truss the ball hangs from: feet 84 apart, 70 tall, origin between the feet.
#   turntable  the vinyl: a 30 m record on a deck, origin at the record's top centre. Moving
#              nodes: platter (the record and its label, spins about y), tonearm (pivot at its
#              base on the deck's back right corner, swings about y).
import os, sys, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lowpoly import reset, mat, Part, Root, export

OUT = os.environ.get('OUT', 'public/assets/landmarks/boombox.glb')
reset()
M = [
    mat('Body', '#22242c', rough=0.6),            # 0 the boombox shell
    mat('Chrome', '#c8ccd4', metal=0.8, rough=0.3),  # 1 trim, grilles, chrome
    mat('Cone', '#0c0c10', rough=0.9),            # 2 speaker cones
    mat('Neon', '#ff3b8d', em='#ff3b8d', ems=3.0),   # 3 pink light
    mat('Cyan', '#3be0ff', em='#3be0ff', ems=3.0),   # 4 cyan light
    mat('Glass', '#1a2838', rough=0.2),           # 5 the tape window
    mat('Tape', '#f2efe6'),                       # 6 the cassette label
    mat('Key', '#d8d8dc', rough=0.5),             # 7 piano keys
    mat('Red', '#e8302a'),                        # 8 record button, label
    mat('Vinyl', '#101012', rough=0.35),          # 9 the record
    mat('Groove', '#2a2a30', rough=0.25),         # 10 the record's sheen rings
    mat('Gold', '#ffd000', em='#7a5a00', ems=0.6, metal=0.5, rough=0.4),  # 11 the label, tone arm
    mat('Mirror', '#e8eef8', metal=1.0, rough=0.08),  # 12 mirror ball
    mat('Lit', '#ffffff', em='#ffffff', ems=2.0),  # 13 the meter face (code tints it)
    mat('Wood', '#5a3a26'),                       # 14 turntable plinth
]

# ---------------- the boombox ----------------
# The middle is an open tape bay (|x| <= BAYW, foot to BAY): a short flight comes off the lip
# under the boombox's top and flies through it (the cassette door is flipped up, open, on the
# bridge above). The bridge from BAY to the top carries the tape window and the keys.
BW, BD, BH = 84.0, 20.0, 40.0
BAYW, BAY = 13.5, 33.0
SPX, SPR = 28.0, 12.6          # speaker centre across, surround radius
bb = Root('boombox')
bx = Part('boombox_body', M, parent=bb)
for sx in (-1, 1):
    cw = BW / 2 - BAYW
    bx.box((sx * (BAYW + cw / 2), 0, BH / 2), (cw, BD, BH), 0)
bx.box((0, 0, (BAY + BH) / 2), (2 * BAYW, BD, BH - BAY), 0)
# chrome frame round the face, down the sides and round the bay's mouth
for sx in (-1, 1):
    bx.box((sx * (BW / 2 - 0.6), -BD / 2 - 0.3, BH / 2), (1.6, 0.8, BH - 1), 1)
    bx.box((sx * (BAYW + 0.4), -BD / 2 - 0.3, BAY / 2), (1.2, 0.8, BAY), 1)
    bx.box((sx * (BAYW + 0.2), 0, BAY / 2), (0.4, BD, BAY), 1)           # the bay's side walls
    bx.box((sx * (BAYW + 0.45), 0, BAY * 0.55), (0.2, BD - 2, 0.5), 4)   # cyan lines down the bay
    cx = sx * (BAYW + (BW / 2 - BAYW) / 2)
    bx.box((cx, -BD / 2 - 0.3, 0.8), (BW / 2 - BAYW, 0.8, 1.6), 1)
    bx.box((cx, -BD / 2 - 0.2, 4.0), (BW / 2 - BAYW - 3, 0.6, 0.4), 4)   # cyan under the speakers
bx.box((0, -BD / 2 - 0.3, BH - 0.8), (BW, 0.8, 1.6), 1)
bx.box((0, -BD / 2 - 0.3, BAY + 0.4), (2 * BAYW + 1.6, 0.8, 1.2), 1)    # the bay's lintel
bx.box((0, 0, BAY - 0.2), (2 * BAYW, BD, 0.4), 1)                        # the bay's ceiling
bx.box((0, 0, BAY - 0.5), (2 * BAYW - 4, 1.0, 0.3), 3)                   # a pink tube along it
bx.box((0, -BD / 2 - 0.2, BH - 2.2), (BW - 4, 0.6, 0.4), 3)             # pink neon across the top
# speaker surrounds (chrome rings) either side of the bay, centre height 19
for sx in (-1, 1):
    cx = sx * SPX
    bx.cyl((cx, -BD / 2 - 0.2, 19), (cx, -BD / 2 - 1.4, 19), SPR, SPR - 0.6, 1, seg=24)
    bx.cyl((cx, -BD / 2 - 1.41, 19), (cx, -BD / 2 - 1.5, 19), SPR - 1.6, SPR - 1.6, 0, seg=24)
    # tweeter above each speaker
    bx.cyl((cx, -BD / 2 - 0.2, 35.0), (cx, -BD / 2 - 1.0, 35.0), 2.6, 2.2, 1, seg=14)
    bx.cyl((cx, -BD / 2 - 1.0, 35.0), (cx, -BD / 2 - 1.6, 35.0), 1.5, 0.4, 2, seg=12)
    # a giant tape reel on each wall of the bay (the rider flies between them)
    bx.cyl((sx * (BAYW - 0.1), 0, 17), (sx * (BAYW - 0.9), 0, 17), 7.5, 7.5, 6, seg=20)
    bx.cyl((sx * (BAYW - 0.9), 0, 17), (sx * (BAYW - 1.2), 0, 17), 2.2, 2.2, 2, seg=10)
# the tape window on the bridge, the cassette in it
bx.box((0, -BD / 2 - 0.4, BAY + 3.6), (20, 1.0, 4.4), 1)
bx.box((0, -BD / 2 - 0.95, BAY + 3.6), (17, 0.3, 3.4), 5)
bx.box((0, -BD / 2 - 1.15, BAY + 3.6), (12, 0.2, 2.2), 6)
# piano keys along the top front edge, and the folded handle on the top
for i in range(10):
    x = -14 + i * 3.1
    bx.box((x, -BD / 2 + 2.0, BH + 0.4), (2.6, 3.6, 0.8), 8 if i == 3 else 7)
for sx in (-1, 1):
    bx.box((sx * 24, 4.0, BH + 0.4), (3.0, 3.0, 0.8), 1)
bx.box((0, 4.0, BH + 0.5), (48, 1.6, 0.6), 1)
# the antenna, from the back right corner, out over the side (outside the riding width)
bx.cyl((BW / 2 - 3, BD / 2 - 2, BH), (BW / 2 + 10, BD / 2 + 6, BH + 34), 0.5, 0.18, 1, seg=6)
bx.blob((BW / 2 + 10, BD / 2 + 6, BH + 34), (0.8, 0.8, 0.8), 1, seg=8, rings=5)
bx.build()
for nm, sx in (('coneL', -1), ('coneR', 1)):
    c = Part(nm, M, loc=(sx * SPX, -BD / 2 - 1.5, 19.0), parent=bb)
    c.cyl((0, 0, 0), (0, 3.0, 0), SPR - 2.0, 3.6, 2, seg=24, cap=False)    # the cone, dished in
    c.cyl((0, 3.0, 0), (0, 2.2, 0), 3.6, 3.2, 0, seg=18)                  # the dust cap
    c.cyl((0, 0.05, 0), (0, -0.4, 0), SPR - 1.7, SPR - 1.7, 1, seg=24, cap=False)  # the surround's lip
    c.blob((0, 1.9, 0), (3.2, 1.1, 3.2), 1, seg=14, rings=5)              # the chrome cap
    c.build()
# the cassette door: hinged at the lintel, flipped up and open over the bay's mouth
door = Part('door', M, loc=(0, -BD / 2 - 1.1, BAY + 0.2), parent=bb)
door.box((0, -4.0, -0.2), (16, 8.0, 0.3), 5)
door.box((0, -4.2, -0.45), (12, 5.0, 0.2), 8)
door.build()

# ---------------- one meter bar ----------------
mt = Part('meter', M)
mt.box((0, 0, 0.5), (1.0, 1.0, 1.0), 0)
mt.box((0, -0.52, 0.5), (0.82, 0.06, 0.96), 13)
mt.box((0, 0, 1.0), (1.04, 1.04, 0.04), 1)
mt.build()

# ---------------- the mirror ball and its arch ----------------
mb = Part('mirrorball', M)
# facets: a coarse sphere of mirror tiles with dark grout lines (rings)
mb.blob((0, 0, 0), (5, 5, 5), 12, seg=20, rings=12)
for k in (-0.5, 0.0, 0.5):
    z = 5 * k; r = 5 * math.sqrt(1 - k * k) + 0.05
    mb.cyl((0, 0, z - 0.06), (0, 0, z + 0.06), r, r, 0, seg=20, cap=False)
mb.cyl((0, 0, 4.8), (0, 0, 13.0), 0.25, 0.25, 1, seg=6)
mb.box((0, 0, 5.2), (1.6, 1.6, 0.8), 1)
mb.build()

ar = Part('arch', M)
H, S = 70.0, 42.0
pts = []
N = 14
for i in range(N + 1):
    a = math.pi * i / N
    pts.append((-math.cos(a) * S, 0.0, math.sin(a) * H))
for i in range(N):
    (x0, _, z0), (x1, _, z1) = pts[i], pts[i + 1]
    for dy in (-1.6, 1.6):
        ar.cyl((x0, dy, z0), (x1, dy, z1), 0.6, 0.6, 0, seg=6)
    ar.cyl((x0, -1.6, z0), (x1, 1.6, z1), 0.25, 0.25, 1, seg=4)
    ar.cyl((x0, 1.6, z0), (x1, -1.6, z1), 0.25, 0.25, 1, seg=4)
    ar.blob(((x0 + x1) / 2, -2.4, (z0 + z1) / 2), (0.7, 0.4, 0.7), 3 if i % 2 else 4, seg=6, rings=3)
for sx in (-1, 1):
    ar.box((sx * S, 0, 1.5), (6, 6, 3), 0)
ar.build()

# ---------------- the turntable (the vinyl) ----------------
tt = Root('turntable')
R = 15.0
pl = Part('turntable_deck', M, parent=tt)
pl.box((0, 2.0, -3.4), (36, 40, 6.0), 14)        # the plinth, the record's top 0.6 over it
pl.box((0, 2.0, -0.35), (36.4, 40.4, 0.3), 1)
pl.cyl((0, 0, -0.4), (0, 0, -0.9), R + 0.8, R + 0.8, 1, seg=32)  # the platter rim
# the pitch slider, start button and a couple of neon lines on the plinth
pl.box((15.5, 9.0, 0.0), (1.6, 10, 0.4), 1)
pl.box((-14.5, -15.0, 0.0), (3.2, 3.2, 0.6), 8)
pl.box((0, -17.6, -0.3), (34, 0.4, 0.4), 3)
pl.box((0, 21.6, -0.3), (34, 0.4, 0.4), 4)
pl.cyl((14.0, 17.0, -0.3), (14.0, 17.0, 1.6), 1.8, 1.6, 1, seg=12)      # tone arm base
pl.build()
pt = Part('platter', M, parent=tt)
pt.cyl((0, 0, -0.6), (0, 0, 0), R, R, 9, seg=40)
for r in (13.2, 10.8, 8.4):
    pt.cyl((0, 0, 0.0), (0, 0, 0.04), r, r - 0.6, 10, seg=40, cap=False)
pt.cyl((0, 0, 0.0), (0, 0, 0.06), 5.0, 5.0, 8, seg=28)
pt.cyl((0, 0, 0.06), (0, 0, 0.1), 2.0, 2.0, 11, seg=20)
pt.cyl((0, 0, 0.0), (0, 0, 1.0), 0.35, 0.35, 1, seg=8)
# a white slash on the label so the spin reads
pt.box((2.8, 0, 0.1), (3.0, 0.8, 0.06), 6)
pt.build()
arm = Part('tonearm', M, loc=(14.0, 17.0, 1.6), parent=tt)
arm.cyl((0, 0, 0.6), (-4.0, -14.0, 1.0), 0.45, 0.45, 11, seg=8)
arm.cyl((-4.0, -14.0, 1.0), (-6.5, -17.0, 0.8), 0.45, 0.45, 11, seg=8)
arm.box((-6.8, -17.6, 0.4), (1.4, 2.2, 0.8), 0, rz=0.5)
arm.cyl((0, 0, 0.6), (1.0, 3.5, 0.6), 1.0, 1.0, 1, seg=10)      # the counterweight
arm.build()

export(OUT)
