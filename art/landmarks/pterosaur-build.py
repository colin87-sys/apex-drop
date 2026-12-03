# Builds WINGSPAN's pterosaur for APEX DROP (jump 10, plans/boss-jumps/overhaul/three-jumps) with
# Blender's Python module (pip install bpy):
#   python3 art/landmarks/pterosaur-build.py  [OUT=public/assets/landmarks/pterosaur.glb]
# Procedural, flat materials, no textures, no normals. Frame: see lowpoly.py (after export: x
# across, y up, the head points down the course, -z).
#
#   pterosaur  110 m wingspan, body 30 m from chest to rump, the back about 8 m wide. Origin at the
#              top of the back, in the middle (LEGEND rides it from the tail end to the neck).
#              Moving nodes, each pivoted where it bends:
#                wingL1 / wingR1  the inner wing (shoulder to wrist), flap about the course axis
#                wingL2 / wingR2  the outer wing (wrist to tip), children of the inner wing
#                neck > head > jaw, the crest on the head
#                clawL / clawR    the feet under the hips (PRO hangs from them)
#                tail
# The small run-in pterosaurs are the same model scaled down.
import os, sys, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lowpoly import reset, mat, Part, Root, export

OUT = os.environ.get('OUT', 'public/assets/landmarks/pterosaur.glb')
reset()
M = [
    mat('Hide', '#c8642e'),        # 0 the back, rust orange
    mat('Belly', '#f0d8a8'),       # 1 the belly and throat, cream
    mat('Membrane', '#8a3420', rough=0.95),  # 2 wing skin, dark red brown
    mat('Bone', '#e8d8b0'),        # 3 claws, teeth, wing fingers
    mat('Crest', '#e8a020'),       # 4 the crest and the stripes on the wings
    mat('Eye', '#ffe040', em='#ffb000', ems=2.0),  # 5 glowing eyes
    mat('Dark', '#2a1410'),        # 6 pupils, mouth
    mat('Saddle', '#3a2a20'),      # 7 the ridged back (where LEGEND lands)
]

P = Root('pterosaur')
body = Part('body', M, parent=P)
# the torso: a long tear drop, deeper at the chest, top at z = 0, 30 m chest to rump
body.blob((0, 1.0, -4.6), (4.8, 15.5, 4.6), 0, seg=14, rings=9)
body.blob((0, 2.0, -7.0), (4.0, 12.0, 3.0), 1, seg=12, rings=6)      # the pale belly
body.blob((0, 12.0, -3.0), (5.2, 5.0, 3.6), 0, seg=12, rings=6)      # shoulders
# a row of dark ridge plates down the back (the ride reads as a spine)
for i in range(9):
    y = -11 + i * 2.8
    body.box((0, y, 0.15), (2.4 - abs(i - 4) * 0.12, 1.6, 0.6), 7, taper=0.6)
body.build()

def wing(side):
    sx = side
    w1 = Part('wingL1' if side < 0 else 'wingR1', M, loc=(sx * 4.2, 10.0, -2.4), parent=P)
    # arm bone: shoulder to wrist, 26 m out
    w1.cyl((0, 0, 0), (sx * 26.0, 2.0, 0.6), 1.6, 1.0, 0, seg=7)
    w1.blob((sx * 26.0, 2.0, 0.6), (1.6, 1.6, 1.4), 0, seg=8, rings=5)
    # inner membrane: leading edge along the arm, trailing edge back to the hip (thin slab)
    lead = [(sx * 0.0, 0.0, 0.0), (sx * 9.0, 0.8, 0.3), (sx * 18.0, 1.5, 0.5), (sx * 26.0, 2.0, 0.6)]
    trail = [(sx * 0.0, -20.0, -1.0), (sx * 9.0, -17.0, -0.6), (sx * 18.0, -12.0, -0.2), (sx * 26.0, -5.0, 0.4)]
    for i in range(3):
        a, b, c, d = lead[i], lead[i + 1], trail[i + 1], trail[i]
        for dz, mi in ((0.25, 2), (-0.25, 2)):
            w1.quad([(p[0], p[1], p[2] + dz) for p in ((a, b, c, d) if dz > 0 else (d, c, b, a))], mi)
    # a pale stripe along the arm bone's trailing side
    w1.cyl((sx * 2.0, -1.2, 0.35), (sx * 25.0, 0.2, 0.75), 0.6, 0.4, 4, seg=5)
    w1.build()
    w2 = Part('wingL2' if side < 0 else 'wingR2', M, loc=(sx * 26.0, 2.0, 0.6), parent=w1)
    # the long wing finger, 25 m out to the tip, swept back a little
    w2.cyl((0, 0, 0), (sx * 25.0, -6.0, -0.6), 1.0, 0.25, 3, seg=6)
    # three small claws at the wrist
    for k in range(3):
        w2.cyl((0, 0.6, 0.6), (sx * 0.6, 2.6 + k * 0.4, 1.6 - k * 0.6), 0.25, 0.02, 3, seg=4)
    # outer membrane: a triangle from the finger back to the trailing edge
    pts = [(0, 0, 0), (sx * 12.0, -2.8, -0.2), (sx * 25.0, -6.0, -0.6), (sx * 10.0, -9.0, -0.3), (0, -7.0, -0.2)]
    for dz in (0.2, -0.2):
        ring = [(p[0], p[1], p[2] + dz) for p in pts]
        w2.quad(ring if (dz > 0) == (side > 0) else list(reversed(ring)), 2)
    w2.box((sx * 13.0, -5.6, 0.0), (6.0, 1.0, 0.18), 4, rz=0.25 * side)
    w2.build()

wing(-1); wing(1)

neck = Part('neck', M, loc=(0, 15.5, -2.8), parent=P)
neck.cyl((0, 0, 0), (0, 7.0, 3.0), 2.6, 1.6, 0, seg=8)
neck.cyl((0, 0.5, -1.0), (0, 6.5, 2.0), 2.0, 1.2, 1, seg=8)
neck.build()
head = Part('head', M, loc=(0, 7.0, 3.0), parent=neck)
head.blob((0, 2.0, 0.6), (2.4, 4.0, 2.4), 0, seg=10, rings=6)
head.cyl((0, 4.0, 0.4), (0, 15.0, -0.6), 1.6, 0.15, 0, seg=6)           # the upper beak
head.cyl((0, 0.0, 1.6), (0, -9.0, 5.2), 1.3, 0.1, 4, seg=5)              # the crest swept back
head.box((0, -3.0, 3.0), (0.4, 6.0, 2.6), 4, rx=-0.35, taper=0.5)
for sx in (-1, 1):
    head.blob((sx * 1.9, 2.8, 1.4), (0.6, 0.8, 0.7), 5, seg=8, rings=5)
    head.blob((sx * 2.25, 3.0, 1.45), (0.25, 0.35, 0.45), 6, seg=6, rings=4)
    for k in range(4):
        head.cyl((sx * 0.9, 6.0 + k * 1.8, -0.4), (sx * 0.9, 6.0 + k * 1.8, -1.2), 0.2, 0.02, 3, seg=4)
head.build()
jaw = Part('jaw', M, loc=(0, 3.0, -0.8), parent=head)
jaw.cyl((0, 0, 0), (0, 10.5, -0.4), 1.4, 0.15, 1, seg=6)
jaw.cyl((0, 1.0, 0.3), (0, 9.0, 0.1), 0.9, 0.1, 6, seg=6)
jaw.build()

for nm, sx in (('clawL', -1), ('clawR', 1)):
    c = Part(nm, M, loc=(sx * 2.6, -9.0, -8.0), parent=P)
    c.cyl((0, 0, 0), (0, -1.0, -4.0), 1.1, 0.7, 0, seg=6)
    c.blob((0, -1.0, -4.4), (1.2, 1.4, 0.8), 0, seg=7, rings=4)
    for k in (-1, 0, 1):
        c.cyl((k * 0.6, -0.4, -4.6), (k * 1.0, 1.4, -5.8), 0.3, 0.05, 3, seg=4)
    c.cyl((0, -1.8, -4.6), (0, -2.8, -5.6), 0.3, 0.05, 3, seg=4)
    c.build()

tail = Part('tail', M, loc=(0, -14.0, -2.6), parent=P)
tail.cyl((0, 0, 0), (0, -16.0, 1.2), 1.4, 0.2, 0, seg=6)
tail.box((0, -16.5, 1.3), (3.2, 2.6, 0.2), 4, rz=math.pi / 4)
tail.build()

export(OUT)
