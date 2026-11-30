"""MTB clips (rider animation plan, section 6.3): standing attack position over the frame, facing forward.

Body space = rider-root frame here (no stance yaw): x = the rider's right, y up, z backward (travel is -z).
Feet ride the pedals (the runtime turns the crank and re-solves the legs), hands ride the grips (the runtime steers
the fork and re-solves the arms). Bike tricks move the BIKE bones (whips, tailwhips, tabletops), not just the rider.
Wheel spin and pedalling are procedural at runtime; clips keep the crank level unless they say otherwise.
"""
import math
from posekit import Clip, merge, PI

V = 'bike'

HANDS = {'ikHandL': 'gripL', 'ikHandR': 'gripR', 'elbowLPole': (-1.0, -0.1, 0.25), 'elbowRPole': (1.0, -0.1, 0.25)}
FEET = {'ikFootL': 'pedalL', 'ikFootR': 'pedalR', 'kneeLPole': (-0.35, 0.0, -1.0), 'kneeRPole': (0.35, 0.0, -1.0)}

# attack position: standing on level pedals, knees and elbows bent and out, hips back over the saddle, chin over the stem
RIDE = merge(HANDS, FEET, {
    'root': (0.0, 0.17, 0.2),
    'hips': (-0.15, 0.0, 0.0), 'torso': (-0.62, 0.0, 0.0), 'chest': (-0.15, 0.0, 0.0), 'head': (0.62, 0.0, 0.0),
    'handL': (0.0, 0.0, 0.25), 'handR': (0.0, 0.0, -0.25),
})
# seated pedalling (slow, climbs): hips on the saddle, back straighter
SEATED = merge(RIDE, {'root': (0.0, 0.14, 0.28), 'hips': (-0.05, 0, 0), 'torso': (-0.56, 0, 0), 'chest': (-0.1, 0, 0), 'head': (0.55, 0, 0),
                      'kneeLPole': (-0.2, 0.2, -1.0), 'kneeRPole': (0.2, 0.2, -1.0)})


def corner(sx):
    """Bike leans more than the rider, outside pedal down, inside elbow out, bars steer into the turn."""
    return merge(RIDE, {
        'bikeE': (0.0, 0.0, -sx * 0.42), 'bikeP': (sx * 0.0, 0.0, 0.0), 'steer': -sx * 0.12,
        'crank': sx * -PI / 2 if sx > 0 else PI / 2,        # outside pedal at the bottom
        'root': (sx * 0.14, 0.12, 0.2), 'rootE': (0.0, 0.0, -sx * 0.24),
        'torso': (-0.62, -sx * 0.1, sx * 0.1), 'head': (0.62, -sx * 0.25, -sx * 0.25),
        'elbowLPole': (-1.0 - (0.5 if sx < 0 else 0), 0.0, 0.2), 'elbowRPole': (1.0 + (0.5 if sx > 0 else 0), 0.0, 0.2),
        'kneeLPole': (-0.35 + sx * 0.4, 0, -1.0), 'kneeRPole': (0.35 + sx * 0.4, 0, -1.0),
    })


CORNER_L, CORNER_R = corner(-1), corner(1)
TUCK = merge(RIDE, {'root': (0.0, 0.1, 0.26), 'torso': (-0.95, 0, 0), 'chest': (-0.25, 0, 0), 'head': (0.95, 0, 0),
                    'elbowLPole': (-1.0, 0.3, 0.1), 'elbowRPole': (1.0, 0.3, 0.1), 'kneeLPole': (-0.1, 0, -1.0), 'kneeRPole': (0.1, 0, -1.0)})
PRELOAD = merge(RIDE, {'root': (0.0, 0.0, 0.24), 'torso': (-0.85, 0, 0), 'head': (0.85, 0, 0),
                       'elbowLPole': (-1.0, 0.2, 0.0), 'elbowRPole': (1.0, 0.2, 0.0)})
# air neutral: the bike floats under the rider, soft arms and legs, bike a touch nose-up
AIR = merge(RIDE, {'root': (0.0, 0.2, 0.18), 'bikeE': (0.08, 0, 0), 'torso': (-0.55, 0, 0), 'head': (0.55, 0, 0)})


def L(t, spec, e='smooth'):
    return (t, spec, e)


def about(pivot, e):
    """bikeP that rotates the bike by Euler e about a pivot point (rest bike space), e.g. the rear tyre contact."""
    from posekit import E
    from mathutils import Vector
    c = Vector(pivot)
    return tuple(c - E(*e) @ c)


def trick(name, hold_pose, tweak=None, intro=0.32, hold=(0.32, 1.0), outro=1.36, ik=None):
    h0, h1 = hold
    keys = [L(0, AIR), L(h0, hold_pose, 'out')]
    if tweak:
        keys.append(L((h0 + h1) / 2, merge(hold_pose, tweak)))
    keys += [L(h1, hold_pose), L(outro, AIR)]
    return Clip(name, V, keys, hold=(h0, h1), events={'grab': h0 * 0.6}, ik=ik, tags=['grab'])


def clips():
    out = []
    add = out.append
    # ---- base ----
    add(Clip('bike_ride', V, [L(0, RIDE), L(0.4, merge(RIDE, root=(0, 0.15, 0.21))), L(0.8, RIDE)], loop=True, tags=['base']))
    # idle: seated, left foot down, leaning on the bars, bike tipped onto the foot
    IDLE = merge(SEATED, {'bikeE': (0.0, 0.0, 0.18), 'bikeP': (0.0, 0.0, 0.0), 'root': (-0.12, 0.04, 0.26), 'rootE': (0, 0, 0.16),
                          'ikFootL': 'body', 'footLPos': (-0.3, 0.12, -0.05), 'kneeLPole': (-0.5, 0.2, -1.0),
                          'torso': (-0.55, 0, 0), 'head': (0.5, 0, 0)})
    add(Clip('bike_idle', V, [L(0, IDLE), L(1.6, merge(IDLE, head=(0.25, 0.55, 0.05))), L(3.2, merge(IDLE, head=(0.35, -0.45, 0))),
                              L(4.4, merge(IDLE, torso=(-0.45, 0.1, 0))), L(6.0, IDLE)], loop=True, ik={'feet': False}, tags=['base']))
    add(Clip('bike_pedal', V, [L(0, SEATED), L(0.5, merge(SEATED, root=(0.0, 0.14, 0.28), torso=(-0.45, 0.04, 0.03))),
                               L(1.0, merge(SEATED, torso=(-0.45, -0.04, -0.03))), L(1.5, SEATED)], loop=True, tags=['base']))
    add(Clip('bike_corner_l', V, [L(0, CORNER_L), L(1.0, CORNER_L)], loop=True, tags=['base']))
    add(Clip('bike_corner_r', V, [L(0, CORNER_R), L(1.0, CORNER_R)], loop=True, tags=['base']))
    add(Clip('bike_tuck', V, [L(0, TUCK), L(1.0, TUCK)], loop=True, tags=['base']))
    add(Clip('bike_preload', V, [L(0, PRELOAD), L(1.0, PRELOAD)], loop=True, tags=['base']))
    add(Clip('bike_air', V, [L(0, AIR), L(0.8, merge(AIR, bikeE=(0.12, 0.04, 0.03))), L(1.6, AIR)], loop=True, tags=['base']))
    # manual: hips far back, arms straight, front wheel up (pivot on the rear contact)
    MAN = merge(RIDE, {'bikeE': (0.42, 0, 0), 'bikeP': about((0, 0, 0.6), (0.42, 0, 0)), 'root': (0.0, 0.08, 0.42),
                       'torso': (-0.3, 0, 0), 'chest': (-0.05, 0, 0), 'head': (0.35, 0, 0),
                       'elbowLPole': (-0.6, -0.6, 0.3), 'elbowRPole': (0.6, -0.6, 0.3)})
    add(Clip('bike_manual', V, [L(0, MAN), L(0.6, merge(MAN, bikeE=(0.46, 0, 0.03), bikeP=about((0, 0, 0.6), (0.46, 0, 0.03)))),
                                L(1.2, merge(MAN, bikeE=(0.38, 0, -0.03), bikeP=about((0, 0, 0.6), (0.38, 0, -0.03)))), L(1.8, MAN)], loop=True, tags=['base']))
    # nose manual (stoppie): pivot on the front contact, hips over the bars
    STOP = merge(RIDE, {'bikeE': (-0.36, 0, 0), 'bikeP': about((0, 0, -0.64), (-0.36, 0, 0)), 'root': (0.0, 0.26, -0.2),
                        'torso': (-0.4, 0, 0), 'head': (0.5, 0, 0)})
    add(Clip('bike_nose_manual', V, [L(0, STOP), L(0.8, merge(STOP, bikeE=(-0.4, 0, 0), bikeP=about((0, 0, -0.64), (-0.4, 0, 0)))), L(1.6, STOP)], loop=True, tags=['base']))

    # ---- punch (pop) 0.5 s: compress at the face, extend at the lip, chest up ----
    PUNCH = merge(RIDE, {'root': (0.0, 0.32, 0.12), 'bikeP': (0, 0.06, 0), 'bikeE': (0.18, 0, 0), 'torso': (-0.35, 0, 0), 'head': (0.35, 0, 0)})
    add(Clip('bike_punch', V, [L(0, PRELOAD), L(0.1, PUNCH, 'snap'), L(0.3, merge(AIR, bikeP=(0, 0.12, 0)), 'out'), L(0.5, AIR)], events={'release': 0.1}))
    # pump (bikePump event): sink into the bike then extend sharply
    add(Clip('bike_pump', V, [L(0, RIDE), L(0.12, PRELOAD, 'out'), L(0.24, merge(RIDE, root=(0, 0.24, 0.16)), 'snap'), L(0.45, RIDE)]))
    # ---- landings ----
    LAND = merge(RIDE, {'root': (0.0, 0.0, 0.26), 'torso': (-0.85, 0, 0), 'head': (0.8, 0, 0),
                        'elbowLPole': (-1.0, 0.25, 0.0), 'elbowRPole': (1.0, 0.25, 0.0)})
    add(Clip('bike_land', V, [L(0, AIR), L(0.14, LAND, 'out'), L(0.4, merge(RIDE, root=(0, 0.12, 0.22))), L(0.6, RIDE)], events={'contact': 0.0}))
    # pump-perfect: deep absorb then a sharp extension
    add(Clip('bike_land_pump', V, [L(0, AIR), L(0.12, merge(LAND, root=(0, -0.04, 0.28)), 'out'), L(0.26, merge(RIDE, root=(0, 0.26, 0.15)), 'snap'),
                                   L(0.5, merge(RIDE, root=(0, 0.14, 0.2))), L(0.7, RIDE)], events={'contact': 0.0}))
    # sketchy: front wheel washes, left foot comes off and dabs
    DAB = merge(RIDE, {'bikeE': (0.0, 0.15, 0.25), 'steer': 0.25, 'root': (-0.1, 0.06, 0.22), 'rootE': (0, 0, 0.2),
                       'ikFootL': 'body', 'footLPos': (-0.36, 0.3, -0.1), 'kneeLPole': (-1.0, 0.0, -0.4),
                       'torso': (-0.6, 0.15, 0.15), 'head': (0.5, 0.2, 0)})
    add(Clip('bike_land_sketchy', V, [L(0, AIR), L(0.12, merge(LAND, bikeE=(0.0, 0.1, 0.12))), L(0.3, DAB, 'out'), L(0.45, merge(DAB, footLPos=(-0.34, 0.36, -0.05))),
                                      L(0.7, RIDE)], events={'contact': 0.0}, ik={'feet': False}))

    # ---- tricks (tricks.js bike list) ----
    # Moto Whip: the bike yaws sideways under the rider and back, rider counter-rotates
    WHIP = merge(AIR, {'bikeE': (0.1, 0.75, 0.5), 'bikeP': about((0, 0.75, -0.1), (0.1, 0.75, 0.5)), 'steer': -0.25, 'root': (0.0, 0.2, 0.12),
                       'hips': (-0.1, 0.45, 0.0), 'torso': (-0.5, -0.3, 0.1), 'head': (0.5, -0.3, 0)})
    add(trick('bike_trick_whip', WHIP, {'bikeE': (0.12, 0.9, 0.6), 'bikeP': about((0, 0.75, -0.1), (0.12, 0.9, 0.6))}, intro=0.3, hold=(0.3, 0.9), outro=1.25))
    # Superman: feet off the pedals, legs stretched back, body flat, hands on the grips
    SUP = merge(AIR, {'root': (0.0, 0.55, 0.5), 'rootE': (-1.1, 0, 0), 'bikeE': (0.05, 0, 0),
                      'ikFootL': None, 'ikFootR': None, 'hips': (0, 0, 0), 'torso': (-0.1, 0, 0), 'chest': (0, 0, 0), 'head': (0.8, 0, 0),
                      'hipL': (-0.3, 0, -0.1), 'kneeL': (-0.15, 0, 0), 'footL': (0.7, 0, 0), 'hipR': (-0.25, 0, 0.1), 'kneeR': (-0.25, 0, 0), 'footR': (0.7, 0, 0)})
    add(trick('bike_trick_superman', SUP, {'hipL': (-0.45, 0, -0.15), 'hipR': (-0.4, 0, 0.15), 'rootE': (-1.2, 0, 0)},
              intro=0.36, hold=(0.36, 1.06), outro=1.45, ik={'feet': False}))
    # Tailwhip: the frame spins round the steerer under the rider (bars and rider stay), feet off and back on
    from posekit import VEH
    from mathutils import Quaternion, Vector
    axis = Vector(VEH['bike']['steerAxis'])
    headp = Vector((0.0, 0.92, -0.53))
    T0, NF = 6 / 24, 20
    T1 = T0 + NF / 24
    keys = [L(0, AIR)]
    TW = merge(AIR, {'ikFootL': None, 'ikFootR': None, 'root': (0, 0.27, 0.04), 'hipL': (0.5, 0, -0.35), 'kneeL': (-1.2, 0, 0),
                     'hipR': (0.5, 0, 0.35), 'kneeR': (-1.2, 0, 0), 'bikeE': (0, 0, 0), 'bikeP': (0, 0, 0), 'steer': 0.0})
    keys.append(L(T0, TW, 'out'))
    for i in range(1, NF + 1):
        a = 2 * PI * i / NF
        q = Quaternion(axis, a)
        e = q.to_euler('ZYX')
        bp = headp - q @ headp
        keys.append(L(T0 + i / 24, merge(TW, {'bikeE': (e.x, e.y, e.z), 'bikeP': tuple(bp), 'steer': -a if i < NF else 0.0}), 'linear'))
    keys[-1] = L(T1, TW, 'linear')
    keys.append(L(T1 + 0.36, AIR))
    add(Clip('bike_trick_tailwhip', V, keys, hold=(T0, T1), ik={'feet': False}, tags=['grab']))
    # No-hander: arms spread wide, knees grip the saddle
    NOH = merge(AIR, {'ikHandL': None, 'ikHandR': None, 'root': (0.0, 0.25, 0.22), 'torso': (-0.15, 0, 0), 'chest': (0.15, 0, 0), 'head': (0.3, 0, 0),
                      'armL': (0.3, 0.2, -1.75), 'elbowL': (0.1, 0, 0), 'armR': (0.3, -0.2, 1.75), 'elbowR': (0.1, 0, 0),
                      'kneeLPole': (0.3, 0.0, -1.0), 'kneeRPole': (-0.3, 0.0, -1.0)})
    add(trick('bike_trick_nohander', NOH, {'armL': (0.5, 0.2, -2.1), 'armR': (0.5, -0.2, 2.1)}, ik={'hands': False}))
    # Tabletop: bike laid flat sideways, knees pushing it over, head looking at the landing
    TT = merge(AIR, {'bikeE': (0.1, 0.2, 1.0), 'bikeP': about((0, 0.34, 0.05), (0.1, 0.2, 1.0)), 'steer': 0.2, 'root': (0.0, 0.17, 0.15), 'rootE': (0, 0, 0.55),
                     'hips': (0.0, -0.2, -0.3), 'torso': (-0.45, 0.2, 0.25), 'head': (0.45, 0.3, -0.2)})
    TT = merge(TT, {'ikHandL': None, 'armL': (0.4, 0.2, -1.55), 'elbowL': (0.3, 0, 0)})   # one-handed: the free arm balances
    add(trick('bike_trick_tabletop', TT, {'bikeE': (0.1, 0.25, 1.15), 'bikeP': about((0, 0.34, 0.05), (0.1, 0.25, 1.15)), 'rootE': (0, 0, 0.62)}, ik={'hands': False}))
    # über: seat-grab backflip pose (rotPivot does the flip): one hand grabs the saddle, body extended
    SG = merge(AIR, {'ikHandR': 'saddle', 'handROff': (0.1, 0.0, 0.0), 'elbowRPole': (1.0, 0.3, 0.3), 'root': (0.0, 0.1, 0.18),
                     'ikFootL': None, 'ikFootR': None, 'hipL': (-0.2, 0, -0.2), 'kneeL': (-0.3, 0, 0), 'hipR': (0.6, 0, 0.2), 'kneeR': (-1.0, 0, 0),
                     'torso': (-0.2, 0, 0.0), 'head': (0.2, 0, 0)})
    add(Clip('bike_uber_backflip', V, [L(0, AIR), L(0.3, SG, 'out'), L(0.65, merge(SG, hipL=(-0.35, 0, -0.3))), L(1.0, SG), L(1.35, AIR)],
             hold=(0.3, 1.0), ik={'feet': False}, tags=['uber']))

    # ---- rails ----
    PEG = merge(RIDE, {'bikeP': (0.0, 0.05, 0.0), 'root': (0.0, 0.2, 0.18), 'torso': (-0.5, 0.0, 0.0), 'head': (0.5, 0, 0),
                       'elbowLPole': (-1.0, -0.3, 0.3), 'elbowRPole': (1.0, -0.3, 0.3)})
    add(Clip('bike_rail_peg', V, [L(0, PEG), L(0.6, merge(PEG, bikeE=(0, 0, 0.06), rootE=(0, 0, -0.05))), L(1.2, merge(PEG, bikeE=(0, 0, -0.06), rootE=(0, 0, 0.05))), L(1.8, PEG)],
             loop=True, tags=['rail']))
    add(Clip('bike_rail_enter', V, [L(0, AIR), L(0.12, merge(LAND, bikeP=(0, 0.05, 0)), 'out'), L(0.3, PEG)]))
    add(Clip('bike_rail_exit', V, [L(0, PEG), L(0.12, PUNCH), L(0.32, LAND), L(0.55, RIDE)]))

    # ---- bail: over the bars (rider flies, the bike tumbles its own way) and remount ----
    O1 = merge(RIDE, {'bikeE': (-0.7, 0, 0), 'bikeP': about((0, 0, -0.64), (-0.7, 0, 0)), 'root': (0.0, 0.55, -0.35), 'rootE': (-0.7, 0, 0),
                      'ikFootL': None, 'ikFootR': None, 'ikHandL': None, 'ikHandR': None,
                      'hipL': (0.3, 0, -0.2), 'kneeL': (-0.6, 0, 0), 'hipR': (0.1, 0, 0.2), 'kneeR': (-0.3, 0, 0),
                      'armL': (2.5, 0, -0.6), 'armR': (2.4, 0, 0.7)})
    O2 = merge(O1, {'bikeE': (-1.6, 0.2, 0.3), 'bikeP': about((0, 0, -0.64), (-1.6, 0.2, 0.3)), 'root': (0.0, 0.25, -1.3), 'rootE': (-1.5, 0, 0.1),
                    'torso': (0.1, 0, 0), 'head': (0.7, 0, 0), 'armL': (2.9, 0, -0.7), 'elbowL': (0.4, 0, 0), 'armR': (2.8, 0, 0.8), 'elbowR': (0.4, 0, 0),
                    'hipL': (-0.2, 0, -0.2), 'kneeL': (-0.4, 0, 0), 'hipR': (-0.1, 0, 0.2), 'kneeR': (-0.2, 0, 0)})
    O3 = merge(O2, {'bikeE': (0.0, 0.5, 1.5), 'bikeP': (0.6, 0.15, -0.3), 'root': (0.0, 0.2, -1.45), 'rootE': (-1.45, 0.1, 0.1),
                    'armL': (1.6, 0, -0.9), 'armR': (1.5, 0, 1.0)})
    add(Clip('bike_bail_otb', V, [L(0, RIDE), L(0.15, O1, 'in'), L(0.32, O2, 'in'), L(0.42, merge(O2, root=(0, 0.33, -1.38)), 'out'),
                                  L(0.55, O3, 'in'), L(0.7, O3)], ik={'feet': False, 'hands': False}, tags=['bail']))
    R1 = merge(O3, {'rootE': (-0.6, 0.0, 0.0), 'root': (0.0, 0.05, -0.6), 'bikeE': (0.0, 0.2, 0.6), 'bikeP': (0.3, 0.05, -0.1),
                    'torso': (-0.5, 0, 0), 'hipL': (0.9, 0, -0.2), 'kneeL': (-1.4, 0, 0), 'hipR': (0.6, 0, 0.2), 'kneeR': (-1.0, 0, 0)})
    add(Clip('bike_remount', V, [L(0, O3), L(0.16, R1, 'out'), L(0.3, merge(RIDE, root=(0, 0.25, 0.15))), L(0.4, RIDE)], ik={'feet': False, 'hands': False}))
    # ---- finish and celebration ----
    WH = merge(MAN, {'bikeE': (0.55, 0, 0), 'bikeP': about((0, 0, 0.6), (0.55, 0, 0)), 'root': (0.0, 0.05, 0.46),
                     'ikHandR': None, 'armR': (0.3, -0.2, 2.6), 'elbowR': (1.3, 0, 0), 'head': (0.2, 0.3, 0)})
    add(Clip('bike_finish_wheelie', V, [L(0, RIDE), L(0.35, merge(MAN, bikeE=(0.55, 0, 0), bikeP=about((0, 0, 0.6), (0.55, 0, 0))), 'out'),
                                        L(0.7, WH), L(1.0, merge(WH, armR=(0.3, -0.2, 2.9), elbowR=(0.3, 0, 0))), L(1.3, WH), L(1.8, RIDE)], ik={'hands': False}))
    C1 = merge(RIDE, {'ikHandR': None, 'armR': (0.4, -0.2, 2.5), 'elbowR': (1.5, 0, 0), 'chest': (0.1, 0.2, 0), 'head': (0.4, 0.3, 0)})
    C2 = merge(C1, {'armR': (0.4, -0.2, 2.85), 'elbowR': (0.25, 0, 0)})
    add(Clip('bike_celebrate', V, [L(0, RIDE), L(0.18, C1, 'out'), L(0.32, C2, 'snap'), L(0.46, C1), L(0.6, C2, 'snap'), L(0.9, RIDE)],
             mask='upper', ik={'hands': False}, tags=['celebrate']))
    return out
