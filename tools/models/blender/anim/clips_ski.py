"""Ski clips (rider animation plan, section 6.2): square to the fall line, facing forward, poles in the gloves.

Rider-root frame = body space here (no stance yaw): x = the rider's right, y up, z backward (the rider faces -z).
Skis follow the feet (each ski is its own bone, so they edge, splay, cross and daffy independently); the poles ride
the gloves (pole rotation is in the glove frame: the default (-1.25, 0, 0) angles the pole back along the forearm).
"""
from posekit import Clip, merge, PI

V = 'ski'

FEET = {'ikFootL': 'bindL', 'ikFootR': 'bindR', 'kneeLPole': (-0.12, 0.0, -1.0), 'kneeRPole': (0.12, 0.0, -1.0)}

# athletic stance: ankles and knees flexed, hands forward at hip width, poles angled back
RIDE = merge(FEET, {
    'root': (0.0, -0.11, 0.02),
    'hips': (-0.05, 0.0, 0.0), 'torso': (-0.28, 0.0, 0.0), 'chest': (-0.05, 0.0, 0.0), 'head': (0.32, 0.0, 0.0),
    'armL': (0.55, 0.12, -0.32), 'elbowL': (0.75, 0.0, 0.0), 'handL': (0.25, 0.0, 0.0),
    'armR': (0.55, -0.12, 0.32), 'elbowR': (0.75, 0.0, 0.0), 'handR': (0.25, 0.0, 0.0),
    'poleL': (-1.2, 0.0, -0.12), 'poleR': (-1.2, 0.0, 0.12),
})
# idle: leaning on the poles planted in front, small bounce, head looks around
IDLE = merge(FEET, {
    'root': (0.0, -0.06, 0.03), 'torso': (-0.3, 0.0, 0.0), 'chest': (-0.05, 0.0, 0.0), 'head': (0.25, 0.0, 0.0),
    'armL': (0.75, 0.15, -0.35), 'elbowL': (0.35, 0.0, 0.0), 'handL': (-0.4, 0.0, 0.0),
    'armR': (0.75, -0.15, 0.35), 'elbowR': (0.35, 0.0, 0.0), 'handR': (-0.4, 0.0, 0.0),
    'poleL': (-0.55, 0.0, -0.1), 'poleR': (-0.55, 0.0, 0.1),
})


def carve(sx):
    """sx = -1 left turn, +1 right turn: hips inside, chest level and facing downhill, skis on edge, inside hand up."""
    return merge(RIDE, {
        'root': (sx * 0.12, -0.17, 0.02), 'rootE': (0.0, 0.0, -sx * 0.32),
        'skiLE': (0.0, -sx * 0.05, -sx * 0.42), 'skiRE': (0.0, -sx * 0.05, -sx * 0.42),
        'skiLP': (0.0, 0.03 if sx < 0 else 0.0, -0.06 if sx < 0 else 0.04), 'skiRP': (0.0, 0.03 if sx > 0 else 0.0, -0.06 if sx > 0 else 0.04),
        'hips': (-0.05, -sx * 0.12, 0.0), 'torso': (-0.28, -sx * 0.12, sx * 0.3), 'chest': (-0.05, -sx * 0.1, sx * 0.12), 'head': (0.32, -sx * 0.2, -sx * 0.12),
        # inside hand forward and up ready to plant, outside hand low and back
        'armL': (0.75 if sx < 0 else 0.4, 0.12, -0.45), 'armR': (0.75 if sx > 0 else 0.4, -0.12, 0.45),
        'kneeLPole': (sx * 0.5 - 0.1, 0.0, -1.0), 'kneeRPole': (sx * 0.5 + 0.1, 0.0, -1.0),
    })


CARVE_L, CARVE_R = carve(-1), carve(1)
# egg tuck: chest on the thighs, hands together in front of the face, poles tucked under the arms
TUCK = merge(FEET, {
    'root': (0.0, -0.36, 0.12),
    'hips': (-0.2, 0.0, 0.0), 'torso': (-0.95, 0.0, 0.0), 'chest': (-0.2, 0.0, 0.0), 'head': (1.05, 0.0, 0.0),
    'armL': (1.25, 0.25, 0.12), 'elbowL': (1.35, 0.0, 0.0), 'handL': (0.2, 0.0, 0.3),
    'armR': (1.25, -0.25, -0.12), 'elbowR': (1.35, 0.0, 0.0), 'handR': (0.2, 0.0, -0.3),
    'poleL': (-1.75, 0.0, 0.25), 'poleR': (-1.75, 0.0, -0.25),
})
PRELOAD = merge(RIDE, {
    'root': (0.0, -0.3, 0.06), 'torso': (-0.6, 0.0, 0.0), 'head': (0.6, 0.0, 0.0),
    'armL': (-0.45, 0.1, -0.35), 'elbowL': (0.25, 0, 0), 'armR': (-0.45, -0.1, 0.35), 'elbowR': (0.25, 0, 0),
    'poleL': (-0.6, 0.0, -0.1), 'poleR': (-0.6, 0.0, 0.1),
})
# air neutral: skis together and level, poles out like wings
AIR = merge(FEET, {
    'root': (0.0, -0.05, 0.0), 'skiLP': (0.03, 0.16, 0.0), 'skiRP': (-0.03, 0.16, 0.0),
    'torso': (-0.3, 0.0, 0.0), 'chest': (-0.05, 0.0, 0.0), 'head': (0.35, 0.0, 0.0),
    'armL': (0.45, 0.2, -0.95), 'elbowL': (0.35, 0, 0), 'armR': (0.45, -0.2, 0.95), 'elbowR': (0.35, 0, 0),
    'poleL': (-1.3, 0.0, -0.5), 'poleR': (-1.3, 0.0, 0.5),
})
AIR_TUCK = merge(AIR, {
    'root': (0.0, -0.02, 0.0), 'skiLP': (0.03, 0.45, -0.05), 'skiRP': (-0.03, 0.45, -0.05),
    'torso': (-0.85, 0.0, 0.0), 'chest': (-0.2, 0.0, 0.0), 'head': (0.2, 0.0, 0.0),
    'ikHandL': 'body', 'handLPos': (-0.17, 0.68, -0.3), 'ikHandR': 'body', 'handRPos': (0.17, 0.68, -0.3),
    'elbowLPole': (-0.9, 0.0, 0.3), 'elbowRPole': (0.9, 0.0, 0.3), 'poleL': (-1.6, 0, -0.2), 'poleR': (-1.6, 0, 0.2),
})
# layout (spins): long body, arms wide, poles level
LAYOUT = merge(AIR, {
    'root': (0.0, -0.01, 0.0), 'skiLP': (0.02, 0.08, 0.0), 'skiRP': (-0.02, 0.08, 0.0),
    'torso': (-0.05, 0.0, 0.0), 'chest': (0.05, 0.0, 0.0), 'head': (0.15, 0.0, 0.0),
    'armL': (0.2, 0.3, -1.45), 'elbowL': (0.1, 0, 0), 'armR': (0.2, -0.3, 1.45), 'elbowR': (0.1, 0, 0),
    'poleL': (-1.55, 0.0, -0.1), 'poleR': (-1.55, 0.0, 0.1),
})
SOFT = merge(RIDE, {'root': (0.0, -0.33, 0.08), 'torso': (-0.6, 0.0, 0.0), 'head': (0.55, 0.0, 0.0),
                    'armL': (0.7, 0.2, -0.75), 'armR': (0.7, -0.2, 0.75), 'poleL': (-1.4, 0, -0.4), 'poleR': (-1.4, 0, 0.4)})


def L(t, spec, e='smooth'):
    return (t, spec, e)


def grab(name, hold_pose, tweak, intro=0.34, hold=(0.34, 1.04), outro=1.4):
    h0, h1 = hold
    keys = [L(0, AIR), L(h0, hold_pose, 'out'), L((h0 + h1) / 2, merge(hold_pose, tweak)), L(h1, hold_pose),
            L(h1 + 0.14, merge(AIR, {k: v for k, v in hold_pose.items() if k.startswith('ik')}, {'ikHandLW': 0.0, 'ikHandRW': 0.0}), 'out'),
            L(outro, AIR)]
    return Clip(name, V, keys, hold=(h0, h1), events={'grab': h0 * 0.6}, tags=['grab'])


GRAB = merge(AIR, {'root': (0.0, -0.16, 0.0), 'skiLP': (0.03, 0.42, 0.0), 'skiRP': (-0.03, 0.42, 0.0),
                   'torso': (-0.75, 0.0, 0.0), 'chest': (-0.2, 0.0, 0.0), 'head': (0.5, 0.0, 0.0)})


def clips():
    out = []
    add = out.append
    # ---- base ----
    add(Clip('ski_ride', V, [L(0, RIDE), L(0.9, merge(RIDE, root=(0, -0.125, 0.02))), L(1.8, RIDE)], loop=True, tags=['base']))
    add(Clip('ski_idle', V, [L(0, IDLE), L(1.2, merge(IDLE, root=(0, -0.1, 0.03), head=(0.15, 0.5, 0))),
                             L(2.6, merge(IDLE, head=(0.2, -0.6, 0.05))), L(3.6, merge(IDLE, root=(0, -0.11, 0.03))), L(4.2, merge(IDLE, root=(0, -0.04, 0.03))),
                             L(5.0, merge(IDLE, armL=(0.4, 0.0, -0.5), elbowL=(1.6, 0, 0), handL=(0, 0.6, 0), head=(0.5, 0.2, 0))),   # goggle adjust
                             L(6.0, IDLE)], loop=True, tags=['base']))
    add(Clip('ski_carve_l', V, [L(0, CARVE_L), L(1.0, CARVE_L)], loop=True, tags=['base']))
    add(Clip('ski_carve_r', V, [L(0, CARVE_R), L(1.0, CARVE_R)], loop=True, tags=['base']))
    add(Clip('ski_tuck', V, [L(0, TUCK), L(0.8, merge(TUCK, root=(0, -0.38, 0.12))), L(1.6, TUCK)], loop=True, tags=['base']))
    add(Clip('ski_preload', V, [L(0, PRELOAD), L(1.0, PRELOAD)], loop=True, tags=['base']))
    add(Clip('ski_air', V, [L(0, AIR), L(0.8, merge(AIR, armL=(0.55, 0.2, -0.85), armR=(0.35, -0.2, 1.05))), L(1.6, AIR)], loop=True, tags=['base']))
    add(Clip('ski_air_tuck', V, [L(0, AIR_TUCK), L(1.0, AIR_TUCK)], loop=True, tags=['base']))
    add(Clip('ski_air_layout', V, [L(0, LAYOUT), L(1.0, LAYOUT)], loop=True, tags=['base']))
    # ---- pole plants (arms only, 0.25 s): the inside hand flicks forward, the tip touches the snow ----
    for side, sx in (('l', -1), ('r', 1)):
        S = side.upper()
        plant = {'arm' + S: (0.95, sx * -0.1, sx * 0.25), 'elbow' + S: (0.35, 0, 0), 'pole' + S: (-0.45, 0.0, sx * 0.1), 'hand' + S: (-0.2, 0, 0)}
        add(Clip('ski_pole_plant_' + side, V, [L(0, RIDE), L(0.08, merge(RIDE, plant), 'out'), L(0.14, merge(RIDE, plant)), L(0.25, RIDE)],
                 mask='arms', tags=['plant']))
    # ---- pop 0.4 s: poles swing back, full extension, knees pull up ----
    POP = merge(RIDE, {'root': (0.0, 0.02, 0.0), 'torso': (-0.15, 0, 0), 'head': (0.25, 0, 0), 'skiLP': (0, 0.04, 0), 'skiRP': (0, 0.04, 0),
                       'armL': (1.6, 0.1, -0.45), 'armR': (1.6, -0.1, 0.45), 'elbowL': (0.2, 0, 0), 'elbowR': (0.2, 0, 0),
                       'poleL': (-1.5, 0, -0.2), 'poleR': (-1.5, 0, 0.2)})
    add(Clip('ski_pop', V, [L(0, PRELOAD), L(0.08, POP, 'snap'), L(0.22, merge(AIR, skiLP=(0.03, 0.24, 0), skiRP=(-0.03, 0.24, 0)), 'out'), L(0.4, AIR)],
             events={'release': 0.08}))
    # ---- landings ----
    add(Clip('ski_land_soft', V, [L(0, AIR), L(0.12, SOFT, 'out'), L(0.36, merge(RIDE, root=(0, -0.16, 0.04))), L(0.6, RIDE)], events={'contact': 0.0}))
    # hard landing: four-point, both poles planted wide
    HARD = merge(RIDE, {'root': (0.0, -0.42, 0.12), 'torso': (-0.8, 0, 0), 'chest': (-0.15, 0, 0), 'head': (0.75, 0, 0),
                        'armL': (0.85, 0.2, -0.9), 'elbowL': (0.3, 0, 0), 'armR': (0.85, -0.2, 0.9), 'elbowR': (0.3, 0, 0),
                        'poleL': (-0.35, 0, -0.35), 'poleR': (-0.35, 0, 0.35)})
    add(Clip('ski_land_hard', V, [L(0, AIR), L(0.2, HARD, 'out'), L(0.45, merge(HARD, root=(0, -0.36, 0.1))), L(0.68, merge(RIDE, root=(0, -0.2, 0.05))), L(0.85, RIDE)],
             events={'contact': 0.0}))
    # sketchy: skis splay into a wedge, arms flail, one pole drags
    WEDGE = {'skiLE': (0, -0.32, -0.1), 'skiRE': (0, 0.32, 0.1), 'skiLP': (-0.06, 0, 0.0), 'skiRP': (0.06, 0, 0.0)}
    SK1 = merge(RIDE, WEDGE, {'root': (0.0, -0.3, 0.1), 'rootE': (0.15, 0, 0.1), 'torso': (-0.6, 0.2, 0.1), 'armL': (2.0, 0, -0.9), 'armR': (-0.3, 0, 1.6)})
    SK2 = merge(RIDE, WEDGE, {'root': (0.0, -0.22, 0.0), 'rootE': (-0.12, 0, -0.1), 'torso': (0.05, -0.2, -0.1), 'armL': (-0.4, 0, -1.8), 'armR': (2.1, 0, 0.7),
                              'poleR': (-0.3, 0, 0.6)})
    add(Clip('ski_land_sketchy', V, [L(0, AIR), L(0.1, SK1, 'out'), L(0.26, SK2), L(0.42, merge(RIDE, WEDGE, root=(0, -0.2, 0.04))), L(0.6, RIDE)],
             events={'contact': 0.0}))
    # ---- grabs (tricks.js ski list) ----
    FREE_L = {'armL': (0.5, 0.3, -1.6), 'elbowL': (0.2, 0, 0), 'poleL': (-1.5, 0, -0.4)}
    FREE_R = {'armR': (0.5, -0.3, 1.6), 'elbowR': (0.2, 0, 0), 'poleR': (-1.5, 0, 0.4)}
    # Mute: left hand crosses to the outside of the right ski, in front of the boot
    MUTE = merge(GRAB, FREE_R, {'root': (0.0, -0.22, 0.0), 'skiRP': (-0.03, 0.52, -0.05), 'skiLP': (0.03, 0.46, 0.0), 'ikHandL': 'skiROuter', 'handLOff': (0, 0, -0.14), 'elbowLPole': (-0.4, 0.2, -1.0),
                                'torso': (-0.8, -0.25, 0.1), 'poleL': (-1.9, 0, 0.6)})
    add(grab('ski_grab_mute', MUTE, {'skiLE': (0.0, 0, -0.2), 'skiRE': (0.0, 0, -0.25)}))
    # Safety: right hand to the outside of the right ski under the boot
    SAFE = merge(GRAB, FREE_L, {'ikHandR': 'skiROuter', 'handROff': (0.0, 0, 0.04), 'elbowRPole': (0.9, 0.0, -0.3),
                                'torso': (-0.7, 0.15, -0.2), 'poleR': (-1.9, 0, -0.4)})
    add(grab('ski_grab_safety', SAFE, {'skiRE': (0.15, 0, 0.2), 'skiLE': (0.1, 0, 0.1)}))
    # Screamin Seamen: legs straight out in front, arms spread wide
    SS = merge(AIR, {'root': (0.0, -0.2, 0.3),
                     'skiLP': (0.02, 0.45, -0.3), 'skiRP': (-0.02, 0.45, -0.3), 'skiLE': (0.45, 0, 0), 'skiRE': (0.45, 0, 0),
                     'torso': (0.25, 0, 0), 'chest': (0.15, 0, 0), 'head': (-0.1, 0, 0),
                     'armL': (0.3, 0.3, -1.85), 'elbowL': (0.1, 0, 0), 'armR': (0.3, -0.3, 1.85), 'elbowR': (0.1, 0, 0),
                     'kneeLPole': (-0.1, 1.0, -0.3), 'kneeRPole': (0.1, 1.0, -0.3)})
    add(grab('ski_grab_screamin', SS, {'armL': (0.5, 0.3, -2.1), 'armR': (0.5, -0.3, 2.1), 'torso': (0.35, 0, 0)}, intro=0.4, hold=(0.4, 1.1), outro=1.5))
    # Daffy: one ski kicked forward, one back
    DAF = merge(AIR, {'root': (0.0, 0.0, 0.0), 'skiLP': (0.03, 0.42, -0.5), 'skiLE': (0.45, 0, 0), 'skiRP': (-0.03, 0.2, 0.42), 'skiRE': (-0.4, 0, 0),
                      'torso': (-0.2, 0, 0), 'armL': (0.6, 0.2, -1.4), 'armR': (-0.2, -0.2, 1.4),
                      'kneeLPole': (0.0, 0.3, -1.0), 'kneeRPole': (0.0, -0.3, -1.0)})
    add(grab('ski_grab_daffy', DAF, {'skiLP': (0.03, 0.5, -0.58), 'skiRP': (-0.03, 0.26, 0.5)}, intro=0.3, hold=(0.3, 1.0), outro=1.32))
    # Tail Cross: skis crossed in an X behind, knees bent back, arms out
    TC = merge(AIR, {'root': (0.0, -0.08, 0.0), 'skiLP': (0.05, 0.42, 0.25), 'skiRP': (-0.05, 0.42, 0.25),
                     'skiLE': (-0.25, -0.6, 0.15), 'skiRE': (-0.25, 0.6, -0.15),
                     'torso': (-0.45, 0, 0), 'head': (0.4, 0, 0), 'armL': (0.5, 0.2, -1.5), 'armR': (0.5, -0.2, 1.5),
                     'kneeLPole': (0.3, 0.0, -1.0), 'kneeRPole': (-0.3, 0.0, -1.0)})
    add(grab('ski_grab_tailcross', TC, {'skiLE': (-0.3, -0.75, 0.2), 'skiRE': (-0.3, 0.75, -0.2)}))
    # über: heli-cork, off-axis tuck with a mute grab, body tilted
    HELI = merge(MUTE, {'rootE': (0.0, 0.0, 0.7), 'root': (0.0, 0.05, 0.0), 'follow': 1.0})
    add(Clip('ski_uber_heli', V, [L(0, AIR), L(0.3, HELI, 'out'), L(0.65, merge(HELI, rootE=(0.25, 0.0, 0.9))), L(1.0, HELI), L(1.35, AIR)],
             hold=(0.3, 1.0), tags=['uber']))
    # ---- rails: skis across the rail, upper body facing down the line, arms out ----
    RS = merge(RIDE, {'rootE': (0.0, PI / 2 * 0.9, 0.0), 'follow': 1.0, 'root': (0.0, -0.16, 0.0),
                      'hips': (0, -0.3, 0), 'torso': (-0.3, -0.45, 0.0), 'chest': (-0.05, -0.35, 0), 'head': (0.3, -0.3, 0),
                      'armL': (0.4, 0.2, -1.35), 'elbowL': (0.2, 0, 0), 'armR': (0.4, -0.2, 1.35), 'elbowR': (0.2, 0, 0),
                      'poleL': (-1.5, 0, -0.3), 'poleR': (-1.5, 0, 0.3)})
    add(Clip('ski_rail_slide', V, [L(0, RS), L(0.7, merge(RS, rootE=(0.05, PI / 2 * 0.9, 0.05))), L(1.4, merge(RS, rootE=(-0.05, PI / 2 * 0.9, -0.05))), L(2.1, RS)],
             loop=True, tags=['rail']))
    add(Clip('ski_rail_enter', V, [L(0, AIR), L(0.12, merge(RS, root=(0, -0.3, 0)), 'out'), L(0.3, RS)]))
    add(Clip('ski_rail_exit', V, [L(0, RS), L(0.12, merge(POP, rootE=(0, 0.6, 0), follow=1.0)), L(0.32, SOFT), L(0.55, RIDE)]))
    # ---- bail: toy "yard sale": skis cross, faceplant, poles fly up; get-up ----
    YS1 = merge(RIDE, {'rootE': (-0.6, 0.2, 0.2), 'follow': 1.0, 'skiLE': (0, -0.5, 0), 'skiRE': (0, 0.5, 0),
                       'armL': (2.6, 0, -0.8), 'armR': (2.4, 0, 0.9), 'poleL': (-0.2, 0, -0.5), 'poleR': (-0.2, 0, 0.6)})
    YS2 = merge(RIDE, {'rootE': (-1.48, 0.3, 0.25), 'follow': 1.0, 'root': (0.0, 0.16, 0.0), 'skiLE': (0.3, -0.7, 0), 'skiRE': (-0.2, 0.7, 0),
                       'torso': (0.1, 0, 0), 'head': (0.7, 0.3, 0), 'armL': (2.9, 0, -0.9), 'elbowL': (0.3, 0, 0), 'armR': (2.7, 0, 1.0), 'elbowR': (0.4, 0, 0),
                       'poleL': (-0.4, 0, -0.9), 'poleR': (-0.5, 0, 0.9)})
    add(Clip('ski_bail_yardsale', V, [L(0, RIDE), L(0.15, YS1, 'in'), L(0.3, YS2, 'in'), L(0.4, merge(YS2, root=(0, 0.25, 0.05)), 'out'),
                                       L(0.52, merge(YS2, armL=(1.5, 0, -1.2), armR=(1.4, 0, 1.2)), 'in'), L(0.7, merge(YS2, armL=(1.5, 0, -1.2), armR=(1.4, 0, 1.2)))],
             tags=['bail']))
    GU = merge(RIDE, {'rootE': (-0.9, 0, 0), 'follow': 1.0, 'root': (0, 0.0, 0.0), 'torso': (-0.3, 0, 0),
                      'ikHandL': 'body', 'handLPos': (-0.25, 0.85, -0.35), 'ikHandR': 'body', 'handRPos': (0.25, 0.85, -0.35)})
    add(Clip('ski_getup', V, [L(0, merge(YS2, rootE=(-1.2, 0.1, 0.1))), L(0.14, GU, 'out'), L(0.26, merge(RIDE, root=(0, -0.22, 0.05)), 'out'), L(0.35, RIDE)]))
    # ---- finish ----
    HS = merge(carve(-1), {'rootE': (0.0, PI / 2 * 0.9, 0.3), 'follow': 1.0, 'root': (-0.1, -0.24, 0.0),
                           'torso': (-0.3, -0.8, 0.25), 'chest': (0, -0.4, 0), 'head': (0.3, -0.3, 0)})
    add(Clip('ski_hockey_stop', V, [L(0, RIDE), L(0.22, merge(HS, rootE=(0, PI / 2 * 0.6, 0.4)), 'out'), L(0.5, HS), L(0.8, merge(HS, rootE=(0, PI / 2 * 0.9, 0.1), root=(0, -0.12, 0)))]))
    # celebration (upper): pole raised overhead, then both poles crossed
    C1 = merge(RIDE, {'armR': (0.2, 0.0, 2.75), 'elbowR': (0.2, 0, 0), 'poleR': (-0.1, 0, 0.0), 'head': (0.0, 0.2, 0.0), 'chest': (0.15, 0, 0)})
    C2 = merge(C1, {'armL': (0.2, 0.0, -2.75), 'elbowL': (0.2, 0, 0), 'poleL': (-0.1, 0, 0.6), 'poleR': (-0.1, 0, -0.6)})
    add(Clip('ski_celebrate', V, [L(0, RIDE), L(0.2, C1, 'out'), L(0.45, C2), L(0.65, C2), L(0.9, RIDE)], mask='upper', tags=['celebrate']))
    return out
