# The BALLOON BUNCH for POP (plans/flight-paths/FEEL.md section 5.2):
#   python3 art/flight/balloons-build.py  [OUT=public/assets/flight/balloons.glb]
# Seven glossy party balloons, 1.6 to 2.2 m each, strings gathered under the bunch to a curly
# ribbon tail. Round, a little taller than wide, a tied knot under each and a shine on its upper
# side, so it reads as balloons from straight above (the dive), from behind and from the side.
# Each balloon is its own object ('Balloon0'..'Balloon6', material 'Skin' tinted per balloon by
# the game, 'Shine' white) so a rival's pass can burst one or two and the player's pop all of
# them. 'Strings' (strings and ribbon) falls away after the pop. 'Trim' is a faint ring at the
# pop radius the game tints like the rings (next target, missed).
# Blender axes: Z up, X across the flight, Y along it. The bunch's centre (what you fly through:
# a 4 m pop radius) is at the origin.
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
from mathutils import Vector
from kit import Kit, mat, export

OUT = os.environ.get('OUT', 'public/assets/flight/balloons.glb')
SEG, RINGS = 14, 9  # per balloon: round enough to read as a balloon, cheap enough for seven

bpy.ops.wm.read_factory_settings(use_empty=True)
SKIN = mat('Skin', '#e8434f', rough=0.22)
SHINE = mat('Shine', '#ffffff', em='#ffffff', ems=0.6, rough=0.1)
STRING = mat('String', '#f4f1ea', rough=0.6)
RIBBON = mat('Ribbon', '#ffd23f', rough=0.35)
TRIM = mat('Trim', '#38f2ff', em='#38f2ff', ems=3.0)

# (x, y, z, diameter): one in the middle, six round it, the top ones a little higher
BUNCH = [
    (0.0, 0.0, 0.35, 2.2),
    (1.75, 0.25, 0.75, 1.9), (-1.7, 0.35, 0.6, 2.0), (0.6, -1.55, 0.05, 1.8),
    (-0.75, -1.4, 1.15, 1.7), (0.85, 1.5, 1.3, 1.6), (-0.55, 1.45, -0.35, 1.9),
]
GATHER = Vector((0.0, 0.15, -3.0))


def balloon(k, c, d):
    """A balloon of diameter d centred at c: a sphere stretched 15% tall, pinched to a neck at the
    bottom, a knot under the neck, and a shine on the upper side facing +Y-ish and up."""
    r = d / 2
    c = Vector(c)
    verts = []
    bm = k.bm
    rows = []
    for j in range(1, RINGS):
        v = j / RINGS  # 0 top .. 1 bottom
        th = math.pi * v
        rr = math.sin(th) * r * (1 - 0.32 * max(0.0, v - 0.6) / 0.4)  # pinched toward the neck
        z = math.cos(th) * r * 1.15
        row = [bm.verts.new(c + Vector((math.cos(2 * math.pi * i / SEG) * rr, math.sin(2 * math.pi * i / SEG) * rr, z))) for i in range(SEG)]
        rows.append(row)
    top = bm.verts.new(c + Vector((0, 0, r * 1.15)))
    neck = bm.verts.new(c + Vector((0, 0, -r * 1.2)))
    faces = []
    for i in range(SEG):
        faces.append(bm.faces.new((top, rows[0][i], rows[0][(i + 1) % SEG])))
        for j in range(len(rows) - 1):
            a, b = rows[j], rows[j + 1]
            faces.append(bm.faces.new((a[i], b[i], b[(i + 1) % SEG], a[(i + 1) % SEG])))
        faces.append(bm.faces.new((rows[-1][i], neck, rows[-1][(i + 1) % SEG])))
    for f in faces:
        f.material_index = 0
    # the knot: a small flared cone under the neck
    kz = c.z - r * 1.2
    k._tag(k.hull([c + Vector((math.cos(a) * 0.13, math.sin(a) * 0.13, -r * 1.2 - 0.02)) for a in (0, 2.1, 4.2)] +
                  [c + Vector((math.cos(a) * 0.09, math.sin(a) * 0.09, -r * 1.2 - 0.22)) for a in (1, 3.1, 5.2)], 0), 0)
    # the shine: a thin lens on the upper side
    sc = c + Vector((-0.25 * r, 0.35 * r, 0.62 * r * 1.15))
    n = (sc - c).normalized()
    t1 = n.cross(Vector((0, 0, 1))).normalized()
    t2 = n.cross(t1).normalized()
    pts = [sc + n * 0.06 * r]
    for i in range(6):
        a = 2 * math.pi * i / 6
        pts.append(sc + t1 * math.cos(a) * 0.22 * r + t2 * math.sin(a) * 0.13 * r + n * 0.015 * r)
    k._tag(k.hull(pts, 1), 1)
    return Vector((c.x, c.y, kz - 0.22))


objs = []
knots = []
for n, (x, y, z, d) in enumerate(BUNCH):
    k = Kit(seed=n + 3)
    knots.append(balloon(k, (x, y, z), d))
    o = k.to_object(f'Balloon{n}', [SKIN, SHINE])
    for p in o.data.polygons:
        p.use_smooth = True
    objs.append(o)

# strings to the gather point, then the ribbon: a curly tail down and back (-Y, behind the bunch)
s = Kit(seed=21)
for kn in knots:
    s.beam(kn, GATHER, 0.035, 0)
prev = GATHER
for i in range(9):
    t = (i + 1) / 9
    cur = GATHER + Vector((0.35 * math.sin(t * 9), -0.6 * (i + 1), -0.45 * (i + 1) + 0.2 * math.cos(t * 9)))
    w = 0.16 * (1 - 0.5 * t)
    s.hull([prev + Vector((w, 0, 0)), prev - Vector((w, 0, 0)), cur + Vector((w * 0.9, 0.02, 0)), cur - Vector((w * 0.9, -0.02, 0))], 1)
    prev = cur
objs.append(s.to_object('Strings', [STRING, RIBBON]))

# the pop ring: small lights round the bunch's waist at the pop radius
t = Kit(seed=2)
R = 4.0
for i in range(12):
    a = 2 * math.pi * i / 12
    p = Vector((math.cos(a) * R, math.sin(a) * R * 0.0 + 0.0, math.sin(a) * R))  # a ring square to the flight (the XZ plane)
    t.rock(p, (0.16, 0.16, 0.16), 0, n=6, jag=0.0)
objs.append(t.to_object('Trim', [TRIM]))

os.makedirs(os.path.dirname(OUT), exist_ok=True)
export(OUT, objs)
