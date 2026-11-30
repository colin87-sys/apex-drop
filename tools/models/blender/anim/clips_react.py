"""Reactions (polish pass): short upper-body moves played ADDITIVELY over whatever the rider is doing, on any vehicle.

Every clip starts and ends on the same neutral standing pose N. The runtime takes each frame's difference from
frame 0 and adds it on top of the live pose (the riding stance, the tuck, the bike grips stay; the reaction rides
on them). Clips are authored for an obstacle / rival on the rider's LEFT; the runtime mirrors them for the right.

tags: 'free:L' / 'free:R' / 'free:LR' say which hands leave the bike grips (the other stays locked).
Conventions (game space, rider faces -z): x+ tips a bone back (head up), y+ turns it to the rider's left,
armR z+ / armL z- lift the arms out sideways, arm x+ swings forward.
"""
import math
from posekit import Clip, merge

V = 'wing'

FEET = {'ikFootL': 'ground', 'footLPos': (-0.15, 0.161, 0.0), 'ikFootR': 'ground', 'footRPos': (0.15, 0.161, 0.0)}
N = merge(FEET, {'root': (0.0, 0.0, 0.0), 'torso': (-0.04, 0, 0), 'chest': (0.02, 0, 0), 'head': (0.08, 0, 0),
                 'armL': (0.05, 0.1, -0.3), 'elbowL': (0.25, 0, 0), 'armR': (0.05, -0.1, 0.3), 'elbowR': (0.25, 0, 0)})


def L(t, spec, e='smooth'):
    return (t, spec, e)


def R(name, keys, free='', tags=()):
    # end exactly on a frame so the last baked frame IS the rest pose (an additive clip must end on zero)
    t_end, spec, e = keys[-1]
    keys = keys[:-1] + [(math.ceil(t_end * 24 - 1e-6) / 24.0, spec, e)]
    t = ['react'] + (['free:' + free] if free else []) + list(tags)
    return Clip(name, V, keys, mask='upper', tags=t)


def clips():
    out = []
    # close call (obstacle on the left): shoulders up, duck and lean right, head snaps toward it then away
    DUCK = merge(N, {'torso': (-0.25, -0.15, -0.18), 'chest': (-0.1, -0.1, -0.12), 'head': (-0.15, 0.5, 0.1),
                     'armL': (0.6, 0.3, -0.5), 'elbowL': (1.7, 0, 0), 'armR': (0.2, -0.1, 0.7), 'elbowR': (0.6, 0, 0)})
    out.append(R('react_flinch', [L(0, N), L(0.09, DUCK, 'snap'), L(0.3, merge(DUCK, head=(-0.05, 0.2, 0.05))), L(0.65, N)], free='L'))

    # look back over the left shoulder at a rider just passed
    BACK = merge(N, {'torso': (0.0, 0.35, 0.0), 'chest': (0.05, 0.4, 0.05), 'head': (0.1, 0.85, 0.0),
                     'armL': (0.0, 0.1, -0.45), 'armR': (0.25, -0.1, 0.35)})
    out.append(R('react_lookback', [L(0, N), L(0.22, BACK, 'out'), L(0.75, merge(BACK, head=(0.15, 0.9, 0.05))), L(1.05, N, 'in')]))

    # bumped / shoved from the left: torso jolts right, arms fly out, head whips
    J1 = merge(N, {'torso': (0.1, -0.2, -0.35), 'chest': (0.1, -0.15, -0.2), 'head': (0.2, 0.3, 0.35),
                   'armL': (0.4, 0.2, -1.5), 'elbowL': (0.3, 0, 0), 'armR': (-0.2, -0.3, 1.4), 'elbowR': (0.5, 0, 0)})
    J2 = merge(N, {'torso': (-0.1, 0.1, 0.15), 'chest': (-0.05, 0.1, 0.1), 'head': (-0.1, -0.2, -0.15),
                   'armL': (0.9, 0.3, -1.1), 'elbowL': (0.8, 0, 0), 'armR': (0.6, -0.3, 1.2), 'elbowR': (0.9, 0, 0)})
    out.append(R('react_stumble', [L(0, N), L(0.08, J1, 'snap'), L(0.28, J2), L(0.5, merge(J1, torso=(0, -0.05, -0.1), head=(0.1, 0.1, 0.1))), L(0.85, N)], free='LR'))

    # shove a rival on the left: left arm punches out sideways, torso leans into it
    PUSH0 = merge(N, {'torso': (0.0, -0.25, 0.1), 'chest': (0, -0.2, 0.0), 'head': (0.05, 0.4, 0),
                      'armL': (0.9, 0.2, -0.6), 'elbowL': (1.9, 0, 0), 'handL': (0, 0, -0.3)})
    PUSH1 = merge(N, {'torso': (0.0, 0.25, 0.25), 'chest': (0, 0.2, 0.15), 'head': (0.1, 0.5, 0),
                      'armL': (0.25, 0.0, -1.45), 'elbowL': (0.05, 0, 0), 'handL': (0, 0, -0.6)})
    out.append(R('react_shove', [L(0, N), L(0.12, PUSH0, 'in'), L(0.22, PUSH1, 'snap'), L(0.42, PUSH1), L(0.7, N)], free='L'))

    # smash through a crate: forearms crossed in front of the face, head tucked
    BRACE = merge(N, {'torso': (-0.25, 0, 0), 'chest': (-0.1, 0, 0), 'head': (-0.35, 0, 0),
                      'armL': (1.45, -0.4, -0.15), 'elbowL': (2.1, 0, 0), 'armR': (1.45, 0.4, 0.15), 'elbowR': (2.1, 0, 0)})
    out.append(R('react_brace', [L(0, N), L(0.1, BRACE, 'snap'), L(0.3, BRACE), L(0.6, N)], free='LR'))

    # turbo pad / slipstream burst: tuck in, then the head is thrown back by the kick
    TUCK = merge(N, {'torso': (-0.3, 0, 0), 'chest': (-0.15, 0, 0), 'head': (0.15, 0, 0),
                     'armL': (0.35, 0.3, -0.15), 'elbowL': (1.4, 0, 0), 'armR': (0.35, -0.3, 0.15), 'elbowR': (1.4, 0, 0)})
    WHOA = merge(N, {'torso': (0.18, 0, 0), 'chest': (0.15, 0, 0), 'head': (0.45, 0, 0),
                     'armL': (-0.5, 0.1, -0.55), 'elbowL': (0.4, 0, 0), 'armR': (-0.5, -0.1, 0.55), 'elbowR': (0.4, 0, 0)})
    out.append(R('react_boost', [L(0, N), L(0.12, TUCK, 'in'), L(0.24, WHOA, 'snap'), L(0.5, merge(WHOA, head=(0.3, 0, 0))), L(0.95, N)]))

    # collect / clean gate streak: a quick right fist pump
    PUMP_UP = merge(N, {'chest': (0.1, -0.1, 0), 'head': (0.15, -0.1, 0), 'armR': (0.9, -0.2, 0.6), 'elbowR': (1.9, 0, 0), 'handR': (0, 0, 0.3)})
    PUMP_DN = merge(PUMP_UP, {'armR': (0.4, -0.2, 0.45), 'elbowR': (2.2, 0, 0), 'chest': (-0.05, -0.15, 0), 'head': (0.0, -0.1, 0)})
    out.append(R('react_fistpump', [L(0, N), L(0.12, PUMP_UP, 'out'), L(0.24, PUMP_DN, 'snap'), L(0.34, PUMP_UP), L(0.6, N)], free='R'))

    # apex ignite: power-up flex, chest out, both biceps
    FLEX = merge(N, {'torso': (0.1, 0, 0), 'chest': (0.25, 0, 0), 'head': (0.3, 0, 0),
                     'armL': (0.1, 0.1, -1.45), 'elbowL': (2.0, 0, 0), 'handL': (-0.4, 0, 0),
                     'armR': (0.1, -0.1, 1.45), 'elbowR': (2.0, 0, 0), 'handR': (-0.4, 0, 0)})
    out.append(R('react_flex', [L(0, N), L(0.16, merge(FLEX, chest=(-0.1, 0, 0), head=(-0.1, 0, 0)), 'in'), L(0.3, FLEX, 'snap'),
                                L(0.65, merge(FLEX, elbowL=(2.15, 0, 0), elbowR=(2.15, 0, 0))), L(0.95, N)], free='LR'))

    # combo banked: a small satisfied nod
    out.append(R('react_nod', [L(0, N), L(0.12, merge(N, head=(-0.25, 0, 0), chest=(-0.05, 0, 0))), L(0.26, merge(N, head=(0.15, 0, 0))),
                               L(0.4, merge(N, head=(-0.15, 0, 0))), L(0.6, N)]))

    # ---- overtake taunts (one per character, played after the look back; the rival is on the left) ----
    WAVE0 = merge(BACK, {'armL': (0.2, 0.2, -2.5), 'elbowL': (0.7, 0, 0), 'handL': (0, 0, 0)})
    WAVE1 = merge(WAVE0, {'elbowL': (0.3, 0, 0), 'handL': (0, 0, -0.5), 'armL': (0.2, 0.3, -2.7)})
    out.append(R('react_wave', [L(0, N), L(0.2, WAVE0, 'out'), L(0.35, WAVE1), L(0.5, WAVE0), L(0.65, WAVE1), L(0.8, WAVE0), L(1.1, N)], free='L'))

    SAL0 = merge(BACK, {'armR': (1.6, -0.3, 1.05), 'elbowR': (2.3, 0, 0), 'handR': (0, 0, 0.2)})
    SAL1 = merge(BACK, {'armR': (1.2, -0.6, 1.6), 'elbowR': (0.6, 0, 0), 'handR': (0, 0, 0.4)})
    out.append(R('react_salute', [L(0, N), L(0.2, SAL0, 'out'), L(0.45, SAL0), L(0.6, SAL1, 'snap'), L(0.8, SAL1), L(1.1, N)], free='R'))

    POINT = merge(BACK, {'armL': (-0.6, 0.6, -1.1), 'elbowL': (0.05, 0, 0), 'handL': (0, 0, 0)})
    out.append(R('react_point', [L(0, N), L(0.22, POINT, 'out'), L(0.45, merge(POINT, armL=(-0.7, 0.6, -1.15))), L(0.6, POINT), L(0.9, POINT), L(1.15, N)], free='L'))

    BOWB = merge(BACK, {'torso': (-0.35, 0.3, 0), 'chest': (-0.15, 0.3, 0), 'head': (-0.2, 0.6, 0)})
    out.append(R('react_bow', [L(0, N), L(0.25, BACK, 'out'), L(0.5, BOWB), L(0.75, BOWB), L(1.05, N)]))

    CLAW0 = merge(BACK, {'chest': (0.15, 0.35, 0), 'head': (0.3, 0.8, 0), 'armL': (1.2, 0.3, -1.4), 'elbowL': (1.4, 0, 0), 'handL': (-0.7, 0, 0)})
    CLAW1 = merge(CLAW0, {'armL': (0.6, 0.0, -0.8), 'elbowL': (0.6, 0, 0), 'torso': (0.0, 0.2, -0.1)})
    out.append(R('react_claw', [L(0, N), L(0.2, CLAW0, 'out'), L(0.36, CLAW1, 'snap'), L(0.5, CLAW0), L(0.64, CLAW1, 'snap'), L(1.0, N)], free='L'))

    JO = merge(BACK, {'armL': (2.2, 0.3, -0.25), 'elbowL': (0.1, 0, 0), 'armR': (0.9, -0.1, 0.1), 'elbowR': (0.6, 0, 0)})
    JC = merge(JO, {'armL': (1.5, 0.3, -0.2), 'armR': (1.4, -0.1, 0.2), 'elbowR': (0.2, 0, 0)})
    out.append(R('react_chomp', [L(0, N), L(0.18, JO, 'out'), L(0.3, JC, 'snap'), L(0.45, JO), L(0.57, JC, 'snap'), L(0.9, N)], free='LR'))

    ROOF_UP = merge(BACK, {'armL': (0.1, 0.2, -2.75), 'elbowL': (0.4, 0, 0), 'armR': (0.1, -0.2, 2.75), 'elbowR': (0.4, 0, 0), 'head': (0.3, 0.6, 0)})
    ROOF_DN = merge(ROOF_UP, {'elbowL': (1.6, 0, 0), 'elbowR': (1.6, 0, 0), 'head': (-0.05, 0.6, 0)})
    out.append(R('react_raise_roof', [L(0, N), L(0.18, ROOF_DN, 'out'), L(0.3, ROOF_UP, 'snap'), L(0.45, ROOF_DN, 'snap'), L(0.6, ROOF_UP, 'snap'), L(0.95, N)], free='LR'))

    BEAT_L = merge(BACK, {'chest': (0.25, 0.3, 0), 'head': (0.35, 0.7, 0), 'armL': (1.0, -0.5, -0.1), 'elbowL': (2.0, 0, 0), 'armR': (0.6, 0.3, 0.4), 'elbowR': (1.8, 0, 0)})
    BEAT_R = merge(BEAT_L, {'armL': (0.6, -0.3, -0.4), 'elbowL': (1.8, 0, 0), 'armR': (1.0, 0.5, 0.1), 'elbowR': (2.0, 0, 0)})
    out.append(R('react_beat_chest', [L(0, N), L(0.18, BEAT_L, 'out'), L(0.3, BEAT_R, 'snap'), L(0.42, BEAT_L, 'snap'), L(0.54, BEAT_R, 'snap'), L(0.9, N)], free='LR'))

    PEACE = merge(BACK, {'armL': (0.6, 0.4, -2.1), 'elbowL': (0.9, 0, 0), 'handL': (0, -0.3, 0), 'head': (0.15, 0.75, -0.2)})
    out.append(R('react_peace', [L(0, N), L(0.2, PEACE, 'out'), L(0.4, merge(PEACE, head=(0.15, 0.75, 0.2))), L(0.6, PEACE), L(0.85, PEACE), L(1.1, N)], free='L'))
    return out
