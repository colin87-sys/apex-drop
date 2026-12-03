# The BALLOON for POP (plans/flight-paths/VARIETY.md sections 4 and 5, lap 2 on):
#   python3 art/flight/balloon-build.py  [OUT=public/assets/flight/balloon.glb]
# A small hot-air balloon drifting across the dive: a faceted envelope in gores of two colours
# ('Envelope' is tinted per balloon by the game; 'Envelope light' stays cream), a crown cap, a
# basket on four lines, and two streamers trailing off the basket toward -X, so which way it is
# drifting reads at a glance (the game mirrors it to trail behind its drift). The 'Trim' mesh is
# a ring of lights round the envelope's widest point: the pop ring, tinted like the rings.
# Blender axes: Z up, X across the flight (its drift), Y along it. The envelope's centre (what you
# fly through: a 4 m pop radius) is at the origin.
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
from mathutils import Vector
from kit import Kit, mat, export

OUT = os.environ.get('OUT', 'public/assets/flight/balloon.glb')
G = 12   # gores round
RINGS = [(-3.3, 0.55), (-2.6, 1.6), (-1.6, 2.6), (-0.5, 3.15), (0.6, 3.35), (1.7, 3.2), (2.7, 2.6), (3.4, 1.6), (3.8, 0.7)]

bpy.ops.wm.read_factory_settings(use_empty=True)
MATS = [
    mat('Envelope', '#e8434f', rough=0.6), mat('Envelope light', '#f6efe2', rough=0.6),
    mat('Cap', '#2b3550', rough=0.5), mat('Basket', '#8a5a33'), mat('Basket dark', '#5e3c22'),
    mat('Line', '#2b2b33'), mat('Streamer', '#ffd23f', rough=0.5),
]
ENV, ENV2, CAP, BASK, BASK2, LINE, STREAM = range(7)
TRIM_MAT = mat('Trim', '#38f2ff', em='#38f2ff', ems=4.0)

k = Kit(seed=9)
rng = k.rng

def P(z, r, a):
    return Vector((math.cos(a) * r, math.sin(a) * r, z))

# --- envelope: gores between consecutive rings, alternating colours, each gore slightly puffed
for g in range(G):
    a0, a1 = 2 * math.pi * g / G, 2 * math.pi * (g + 1) / G
    am = (a0 + a1) / 2
    for j in range(len(RINGS) - 1):
        (z0, r0), (z1, r1) = RINGS[j], RINGS[j + 1]
        pts = [P(z0, r0, a0), P(z0, r0, a1), P(z1, r1, a0), P(z1, r1, a1),
               P((z0 + z1) / 2, (r0 + r1) / 2 * 1.06, am)]
        k.hull(pts + [Vector((0, 0, (z0 + z1) / 2))], ENV if g % 2 == 0 else ENV2)
# crown cap and the mouth's skirt
k.hull([P(3.75, 0.8, 2 * math.pi * i / 8) for i in range(8)] + [Vector((0, 0, 4.15))], CAP)
k.hull([P(-3.25, 0.62, 2 * math.pi * i / 8) for i in range(8)] + [P(-3.7, 0.5, 2 * math.pi * i / 8) for i in range(8)], CAP)

# --- basket on four lines
BZ = -5.6
k.box((0, 0, BZ), (1.2, 1.2, 0.9), BASK)
k.box((0, 0, BZ + 0.5), (1.32, 1.32, 0.14), BASK2)
for sx in (-1, 1):
    for sy in (-1, 1):
        k.beam((sx * 0.5, sy * 0.5, -3.45), (sx * 0.55, sy * 0.55, BZ + 0.5), 0.06, LINE)

# --- streamers: two ribbons trailing toward -X off the basket, rippling
for n, (zo, yo) in enumerate(((BZ - 0.3, 0.3), (BZ - 0.55, -0.3))):
    prev = Vector((-0.6, yo, zo))
    for s in range(5):
        x = -0.6 - 1.1 * (s + 1)
        z = zo - 0.25 * (s + 1) + 0.35 * math.sin(s * 1.7 + n)
        cur = Vector((x, yo + 0.15 * math.sin(s * 2.1 + n), z))
        w = 0.32 * (1 - s / 6)
        k.hull([prev + Vector((0, 0, w)), prev - Vector((0, 0, w)), cur + Vector((0, 0.05, w * 0.85)), cur - Vector((0, -0.05, w * 0.85))], STREAM)
        prev = cur

body_o = k.to_object('Body', MATS)

# --- the pop ring: lights round the widest point
t = Kit(seed=2)
zr, rr = 0.6, 3.38
for i in range(16):
    a = 2 * math.pi * i / 16
    p = P(zr, rr, a)
    n = Vector((math.cos(a), math.sin(a), 0))
    tg = Vector((-math.sin(a), math.cos(a), 0))
    t.hull([p + tg * 0.32 + Vector((0, 0, 0.14)), p - tg * 0.32 + Vector((0, 0, 0.14)),
            p + tg * 0.32 - Vector((0, 0, 0.14)), p - tg * 0.32 - Vector((0, 0, 0.14)), p + n * 0.12], 0)
trim_o = t.to_object('Trim', [TRIM_MAT])

os.makedirs(os.path.dirname(OUT), exist_ok=True)
export(OUT, [body_o, trim_o])
