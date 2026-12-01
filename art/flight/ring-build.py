# The HALF RING gate for the flight (plans/flight-paths/VARIETY.md sections 4 and 5; round 3, the
# person: "the arch is actually just a ring to fly through but like half"):
#   python3 art/flight/ring-build.py  [OUT=public/assets/flight/arch-ring.glb]
# A clean half ring that grows out of whatever it stands on: the floor of the canyon, a slope or
# a canyon wall (the game turns it on its side for those). A slim faceted band in two tones, swept
# fins along its back that give it a crown from far off, an inner edge of lit segments (the 'Trim'
# mesh, which the game tints: next target, taken, missed), and an anchor at each foot: a collar on a
# cluster of rock and snow that sinks into the surface, so it never ends in a clean cut.
# Blender axes: X across the opening, Y along the flight (the rider flies toward +Y), Z out of the
# surface it stands on; the surface at z = 0. The opening's inner radius is R = 7 m; the game
# scales by its own radius / 7.
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
from mathutils import Vector
from kit import Kit, mat, export

OUT = os.environ.get('OUT', 'public/assets/flight/arch-ring.glb')
R = 7.0     # inner radius: the opening
T = 0.75    # band thickness (radial)
D = 1.1     # band depth (along the flight)
N = 30      # segments round the half
GAP = 0.012 # radians between the lit segments

bpy.ops.wm.read_factory_settings(use_empty=True)
MATS = [
    mat('Band', '#2f3f5f', rough=0.55, metal=0.35), mat('Band light', '#43597f', rough=0.55, metal=0.35),
    mat('Fin', '#e9eef6', rough=0.4), mat('Collar', '#1d2638', rough=0.5, metal=0.5),
    mat('Rock', '#5d6a80'), mat('Rock dark', '#465166'), mat('Snow', '#eef4fb', rough=0.95),
]
BAND, BAND2, FIN, COLLAR, ROCK, ROCK2, SNOW = range(7)
TRIM_MAT = mat('Trim', '#ffb02e', em='#ffb02e', ems=4.0)

def P(rad, a, y):
    return Vector((math.cos(a) * rad, y, math.sin(a) * rad))

body = Kit(seed=31)
r = body.rng

# --- the band: N faceted segments, alternating tone, a chamfer on the outer back edge so the
# silhouette has a bevel catching the light
for i in range(N):
    a0, a1 = math.pi * i / N, math.pi * (i + 1) / N
    pts = []
    for a in (a0, a1):
        for y in (-D / 2, D / 2):
            pts += [P(R, a, y), P(R + T * 0.8, a, y)]
        pts += [P(R + T, a, -D / 2 + 0.18), P(R + T, a, D / 2 - 0.18)]
    body.hull(pts, BAND if i % 2 else BAND2)

# --- swept fins along the back of the band: white blades that lean back along the flight, bigger
# toward the crown, so the ring reads from far off and has a direction (you fly through the front)
for i in range(1, 10):
    a = math.pi * i / 10
    crown = math.sin(a) ** 2
    h = 0.3 + 0.5 * crown
    base0, base1 = P(R + T - 0.05, a - 0.05, -0.2), P(R + T - 0.05, a + 0.05, -0.2)
    back0, back1 = P(R + T - 0.05, a - 0.05, D / 2 + 0.05), P(R + T - 0.05, a + 0.05, D / 2 + 0.05)
    tip = P(R + T + h, a, D / 2 + 0.9 + 0.5 * crown)
    body.hull([base0, base1, back0, back1, tip, tip + Vector((0, 0.02, 0))], FIN)

# --- the feet: a collar where the band meets the surface, on a cluster of rock and snow that
# sinks below z = 0 (into the floor, the slope or the wall)
for sx in (-1, 1):
    xc = sx * (R + T / 2)
    pts = []
    for y in (-D / 2 - 0.25, D / 2 + 0.25):
        for x in (xc - T / 2 - 0.25, xc + T / 2 + 0.25):
            for z in (-0.2, 0.75):
                pts.append(Vector((x, y, z)))
    body.hull(pts, COLLAR)
    body.box((xc, 0, 0.82), (T + 0.7, D + 0.7, 0.12), BAND2)
    body.rock((xc + sx * 0.4, 0, -0.5), (1.9, 1.6, 0.9), ROCK, n=14, jag=0.2)
    body.rock((xc + sx * 1.5, 0.5, -0.8), (1.4, 1.3, 0.9), ROCK2, n=12, jag=0.25)
    body.rock((xc - sx * 0.6, -0.7, -0.6), (1.1, 0.9, 0.7), ROCK2, n=10, jag=0.25)
    body.rock((xc + sx * 0.6, -0.2, 0.0), (1.5, 1.4, 0.45), SNOW, n=12, jag=0.12)
    body.rock((xc + sx * 1.6, 0.6, -0.15), (1.0, 1.0, 0.4), SNOW, n=10, jag=0.15)

body_o = body.to_object('Body', MATS)

# --- the lit edge: segments of light along the inside of the band, front and back, with small
# gaps so it reads as a gate, not a tube; and a bar of light on each fin's leading edge near the crown
trim = Kit()
for y in (-D / 2 + 0.17, D / 2 - 0.17):
    for i in range(N):
        a0, a1 = math.pi * i / N + GAP, math.pi * (i + 1) / N - GAP
        pts = []
        for a in (a0, a1):
            for dy in (-0.11, 0.11):
                pts += [P(R - 0.08, a, y + dy), P(R + 0.04, a, y + dy)]
        trim.hull(pts, 0)
for i in range(3, 8):
    a = math.pi * i / 10
    trim.beam(P(R + T + 0.02, a, -D / 2 - 0.02), P(R + T + 0.02, a, D / 2 - 0.25), 0.12, 0, h=0.12)
trim_o = trim.to_object('Trim', [TRIM_MAT])

os.makedirs(os.path.dirname(OUT), exist_ok=True)
export(OUT, [body_o, trim_o])
