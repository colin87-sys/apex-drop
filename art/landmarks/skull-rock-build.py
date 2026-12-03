# Builds SKULL ROCK for APEX DROP (WINGSPAN, jump 10, plans/boss-jumps/overhaul/three-jumps) with
# Blender's Python module (pip install bpy):
#   python3 art/landmarks/skull-rock-build.py  [OUT=public/assets/landmarks/skull-rock.glb]
# A butte of canyon rock weathered into a skull, standing behind WINGSPAN's landing: the ride-out
# goes in through its open jaws. Procedural, flat materials, no textures, no normals.
# Frame: see lowpoly.py (after export: x across, y up, its face looks up the course at the rider,
# +z). Origin at the middle of the jaws' floor.
#   Clear opening between the jaws: 44 wide (x from -22 to 22), 34 tall at the centre, open to the
#   bottom of the model (no sill), so it stands over the ride-out on the ground.
#   Bounding box: about 120 wide, 110 tall, 70 deep.
import os, sys, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lowpoly import reset, mat, Part, Root, export

OUT = os.environ.get('OUT', 'public/assets/landmarks/skull-rock.glb')
reset()
M = [
    mat('Bone', '#d9b48a'),       # 0 sun-bleached sandstone
    mat('BoneDark', '#a8784e'),   # 1 shaded rock
    mat('Socket', '#140806'),     # 2 the dark holes
    mat('Glow', '#ff7a1a', em='#ff5a00', ems=3.0),  # 3 the eyes' embers
    mat('Tooth', '#f2e4c8'),      # 4 teeth
    mat('Moss', '#6a7a3a'),       # 5 a little scrub on the brow
]
rnd = random.Random(5)
S = Root('skull-rock')
k = Part('skull', M, parent=S)
OW, OH = 22.0, 34.0
# the cranium: a big jittered dome sitting on the cheek pillars
k.blob((0, 18, 74), (52, 36, 38), 0, seg=16, rings=9, jitter=0.05, seed=1, squash=lambda z: 1.0 if z > 0.3 else 0.75 + z)
k.blob((0, 26, 52), (56, 30, 26), 1, seg=14, rings=6, jitter=0.08, seed=2)
# the face plate under the brow, forward of the dome
k.box((0, -8, 58), (92, 22, 30), 0, taper=0.9)
k.box((0, -12, 76), (80, 14, 10), 0, taper=0.8)          # the brow ridge
# cheek pillars either side of the jaws, from the ground up into the face
for sx in (-1, 1):
    k.box((sx * (OW + 15), -2, 22), (30, 34, 46), 0, taper=0.92)
    k.blob((sx * (OW + 22), 6, 12), (20, 22, 16), 1, seg=10, rings=5, jitter=0.12, seed=3 + sx)
    # eye sockets: deep dark ovals with an ember at the back
    k.blob((sx * 21, -19.5, 60), (11, 3.5, 9), 2, seg=14, rings=6)
    k.blob((sx * 21, -22.6, 59), (3.2, 1.0, 2.8), 3, seg=10, rings=5)
    # the hollow temples and cracks
    k.box((sx * 42, -12, 58), (2, 4, 18), 2, ry=sx * 0.3)
# the nose: a dark upside-down triangle cut into the face
k.loft([[(-6.5, -19.2, 52.0), (6.5, -19.2, 52.0), (0, -19.2, 42.0)], [(-6.0, -19.9, 51.6), (6.0, -19.9, 51.6), (0, -19.9, 42.6)]], 2)
# the upper jaw: a bar over the opening, its teeth hanging into it
k.box((0, -14, OH + 4.0), (2 * OW + 10, 12, 8), 0)
for i in range(10):
    x = -OW + 2.2 + i * (2 * OW - 4.4) / 9
    L = 6.0 + 2.5 * math.cos(math.pi * (i - 4.5) / 9)
    k.cyl((x, -19.0, OH + 0.5), (x, -19.5, OH + 0.5 - L), 2.0, 0.2, 4, seg=5)
# the lower jaw: two jagged rows of teeth along the sides of the floor (open in the middle)
for sx in (-1, 1):
    for i in range(4):
        x = sx * (OW + 1.5 + i * 3.2)
        k.cyl((x, -19.0 + i * 0.5, 0.0), (x, -19.0 + i * 0.5, 7.0 - i * 0.8), 2.2, 0.2, 4, seg=5)
# the throat: dark walls inside the opening so it reads as a mouth
for sx in (-1, 1):
    k.box((sx * (OW + 0.6), 4, OH / 2), (1.2, 38, OH + 2), 2)
k.box((0, 4, OH + 0.4), (2 * OW + 2, 38, 1.2), 2)
# boulders round its feet and scrub on the brow
for i in range(10):
    x = rnd.uniform(-60, 60)
    if abs(x) < OW + 6: x = math.copysign(OW + 6 + rnd.uniform(0, 30), x)
    k.blob((x, rnd.uniform(-24, 10), 3), (rnd.uniform(4, 9), rnd.uniform(4, 8), rnd.uniform(3, 6)), 1, seg=7, rings=4, jitter=0.2, seed=i)
for i in range(6):
    k.blob((rnd.uniform(-40, 40), rnd.uniform(-4, 30), 104 + rnd.uniform(-4, 2)), (5, 5, 2.5), 5, seg=7, rings=4, jitter=0.2, seed=20 + i)
k.build()
export(OUT)
