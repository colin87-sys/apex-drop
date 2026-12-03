# The KISS SPIRE for the flight (plans/flight-paths/VARIETY.md sections 4 and 5):
#   python3 art/flight/spire-build.py  [OUT=public/assets/flight/spire-ice.glb]
# A thin column of rock sheathed in ice that stands through the whole height band of the flight:
# you go round it, never over it. Stacked faceted drums that taper and lean a little, each a touch
# twisted against the last so the silhouette reads as rock and not a pole; blue ice clinging to the
# windward side, snow on the ledges, a rubble skirt at the foot. The 'Trim' mesh (which the game
# tints: next target, kissed, missed) is a ring of short lit slashes at the flight line's height,
# so the kiss line is readable from far off.
# Blender axes: Z up, the canyon floor at z = 0 (everything below is the buried base). The column's
# radius at the flight line (LINE m up) is R = 1.3 m; the game places it as is.
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
from mathutils import Vector
from kit import Kit, mat, export

OUT = os.environ.get('OUT', 'public/assets/flight/spire-ice.glb')
R = 1.3      # radius at the flight line
LINE = 7.0   # flight line height over the floor
H = 26.0     # height of the column

bpy.ops.wm.read_factory_settings(use_empty=True)
MATS = [
    mat('Rock', '#55627a'), mat('Rock dark', '#3f4a5e'), mat('Rock light', '#6f7d95'),
    mat('Ice', '#a9dcf5', rough=0.2), mat('Ice deep', '#6fb6e0', rough=0.25), mat('Snow', '#eef4fb', rough=0.95),
]
ROCK, ROCK2, ROCK3, ICE, ICE2, SNOW = range(6)
TRIM_MAT = mat('Trim', '#ffb02e', em='#ffb02e', ems=4.0)

k = Kit(seed=41)
rng = k.rng

def radius(z):
    """The column's radius at height z: wide at the foot, R at the line, a slim top."""
    if z < LINE:
        return R + 1.1 * (1 - z / LINE) ** 1.6
    return R * (1 - 0.55 * ((z - LINE) / (H - LINE)) ** 1.2)

def lean(z):
    """The column's centre at height z: a slight lean back along the flight and to one side."""
    return Vector((0.35 * (z / H) ** 2, 0.6 * (z / H) ** 2, z))

# --- drums: stacked faceted chunks, each twisted against the last
z = -2.0
i = 0
drums = []
while z < H - 0.5:
    h = rng.uniform(1.6, 2.6) if z > 0 else 2.2
    z1 = min(H, z + h)
    sides = 8
    tw = rng.uniform(0, math.pi * 2)
    jit = Vector((rng.uniform(-0.22, 0.22), rng.uniform(-0.22, 0.22), 0))
    pts = []
    for zz in (z, z1):
        c = lean(zz) + jit
        rr = radius(max(0.0, zz))
        for j in range(sides):
            a = tw + j * 2 * math.pi / sides
            jag = rng.uniform(0.78, 1.18)
            pts.append(c + Vector((math.cos(a) * rr * jag, math.sin(a) * rr * jag, rng.uniform(-0.12, 0.12))))
    k.hull(pts, (ROCK, ROCK2, ROCK3)[i % 3])
    drums.append((z, z1))
    # a ledge of snow on top of some drums (where the next is narrower)
    if z1 < H - 1 and rng.random() < 0.55:
        c = lean(z1)
        rr = radius(z1) * 1.02
        a0 = rng.uniform(0, 6.28)
        k.hull([c + Vector((math.cos(a0 + d) * rr, math.sin(a0 + d) * rr, dz))
                for d in (-0.9, -0.3, 0.3, 0.9) for dz in (0.0, 0.18)], SNOW)
    z = z1
    i += 1

# a broken tip: two thin shards
top = lean(H)
k.hull([top + Vector((rng.uniform(-0.35, 0.35), rng.uniform(-0.35, 0.35), dz)) for dz in (-0.6, -0.6, -0.6, 1.6)], ROCK3)
k.hull([top + Vector((0.3, -0.1, -0.3)), top + Vector((0.55, 0.15, -0.3)), top + Vector((0.4, 0.2, -0.5)), top + Vector((0.5, 0.0, 0.9))], ROCK2)

# --- ice: plates clinging to the windward side (facing the rider, -Y), longest near the line
for j in range(9):
    zz = rng.uniform(1.0, H - 3)
    c = lean(zz)
    rr = radius(zz)
    a = -math.pi / 2 + rng.uniform(-1.1, 1.1)
    L = rng.uniform(1.2, 3.2) * (1.3 if abs(zz - LINE) < 4 else 1)
    n = Vector((math.cos(a), math.sin(a), 0))
    t = Vector((-math.sin(a), math.cos(a), 0))
    base = c + n * (rr * 0.92)
    w = rng.uniform(0.35, 0.7)
    pts = [base + t * w + Vector((0, 0, L / 2)), base - t * w + Vector((0, 0, L / 2)),
           base + t * w * 0.6 - Vector((0, 0, L / 2)), base - t * w * 0.6 - Vector((0, 0, L / 2)),
           base + n * 0.45, base + n * 0.35 - Vector((0, 0, L * 0.55)), base + n * 0.3 + Vector((0, 0, L * 0.3))]
    k.hull(pts, ICE if j % 3 else ICE2)

# --- the foot: rubble and a snow drift, sinking below the floor
for j in range(9):
    a = rng.uniform(0, 6.28)
    d = rng.uniform(2.2, 3.8)
    s = rng.uniform(0.6, 1.2)
    k.rock((math.cos(a) * d, math.sin(a) * d, rng.uniform(-0.4, 0.1)), (s, s * rng.uniform(0.7, 1.1), s * 0.7), ROCK2, n=9)
k.rock((0, 0, -0.3), (3.6, 3.4, 0.9), SNOW, n=16, jag=0.12)

body_o = k.to_object('Body', MATS)

# --- the kiss line: a ring of short lit slashes round the column at the flight line
t = Kit(seed=3)
c = lean(LINE)
rr = radius(LINE) + 0.12
for j in range(10):
    a = j * 2 * math.pi / 10
    n = Vector((math.cos(a), math.sin(a), 0))
    tg = Vector((-math.sin(a), math.cos(a), 0))
    p = c + n * rr
    t.hull([p + tg * 0.22 + Vector((0, 0, 0.5)), p - tg * 0.22 + Vector((0, 0, 0.5)),
            p + tg * 0.22 - Vector((0, 0, 0.5)), p - tg * 0.22 - Vector((0, 0, 0.5)),
            p + n * 0.1 + tg * 0.2, p + n * 0.1 - tg * 0.2], 0)
trim_o = t.to_object('Trim', [TRIM_MAT])

os.makedirs(os.path.dirname(OUT), exist_ok=True)
export(OUT, [body_o, trim_o])
