"""Snowboard clips (rider animation plan, section 6.1). Regular stance; goofy riders use the runtime mirror.

The rider stands ACROSS the board (root yaw -90 degrees, facing the toe edge at +X body), left foot on the front
binding, hips and shoulders roughly in line with the board, head turned ~70 degrees to look down the hill over
the front (left) shoulder, front arm leading over the nose, back arm loose behind the back hip.
Timings from BFCM Skate where the plan names one (ollie 0.46 s, grab intros 0.30-0.45 s, outros 0.34-0.44 s,
soft landing -35% by 0.12 s, hard -45% by 0.2 s).

Rider-root frame (for 'body' hand / foot targets and knee / elbow poles): x = the rider's right (the tail side),
y up from the root, z = behind the rider (the heel edge side); the rider faces -z (the toe edge).
"""
from posekit import Clip, merge, PI

V = 'board'

# ---------------------------------------------------------------------------------------------
# key poses
# ---------------------------------------------------------------------------------------------
FEET = {'ikFootL': 'bindFront', 'ikFootR': 'bindBack', 'kneeLPole': (-0.35, 0.0, -1.0), 'kneeRPole': (0.25, 0.0, -1.0)}

RIDE = merge(FEET, {
    'root': (0.0, -0.11, 0.0),
    'hips': (0.0, 0.14, 0.0),          # pelvis opens a little toward the nose
    'torso': (-0.16, 0.12, 0.02),
    'chest': (-0.06, 0.18, 0.0),
    'head': (0.18, 1.0, 0.06),         # + chest/torso/hips yaw ~ 1.44 rad (70+ degrees) toward the nose
    'armL': (0.35, 0.25, -1.0),        # front arm forward over the nose, chest height
    'elbowL': (0.45, 0.0, 0.0),
    'handL': (0.0, 0.0, -0.2),
    'armR': (-0.3, -0.1, 0.42),        # back arm relaxed behind the back hip
    'elbowR': (0.5, 0.0, 0.0),
    'handR': (0.0, 0.0, 0.15),
})

IDLE = merge(RIDE, {'root': (0.0, -0.05, 0.0), 'torso': (-0.06, 0.05, 0.0), 'chest': (0.0, 0.1, 0.0),
                    'head': (0.1, 0.6, 0.0), 'armL': (0.1, 0.0, -0.38), 'elbowL': (0.3, 0, 0),
                    'armR': (0.0, 0.0, 0.3), 'elbowR': (0.3, 0, 0)})

# heelside: sit back over the heel edge "like sitting in a chair", arms reach forward for balance
HEEL = merge(RIDE, {
    'root': (-0.06, -0.19, 0.0), 'rootE': (0.22, 0.0, 0.0),
    'torso': (-0.42, 0.1, 0.0), 'chest': (-0.12, 0.16, 0.0), 'head': (0.42, 0.95, 0.0),
    'armL': (0.95, 0.2, -0.75), 'elbowL': (0.35, 0, 0),
    'armR': (0.9, -0.2, 0.55), 'elbowR': (0.4, 0, 0),
    'kneeLPole': (-0.2, 0.0, -1.0), 'kneeRPole': (0.2, 0.0, -1.0),
})
# toeside: knees drive into the slope, torso upright, front hand points into the turn, back hand low
TOE = merge(RIDE, {
    'root': (0.07, -0.17, 0.0), 'rootE': (-0.2, 0.0, 0.0),
    'torso': (0.02, 0.16, 0.0), 'chest': (0.04, 0.22, 0.0), 'head': (0.05, 0.95, 0.0),
    'armL': (0.5, 0.4, -1.25), 'elbowL': (0.25, 0, 0),
    'armR': (0.35, -0.3, 0.75), 'elbowR': (0.6, 0, 0),
    'kneeLPole': (-0.45, -0.1, -1.0), 'kneeRPole': (0.35, -0.1, -1.0),
})
# speed tuck: low crouch, both hands forward over the front knee, head up
TUCK = merge(RIDE, {
    'root': (0.02, -0.27, 0.0),
    'torso': (-0.55, 0.18, 0.0), 'chest': (-0.2, 0.25, 0.0), 'head': (0.62, 0.85, 0.0),
    'armL': (1.05, 0.5, -0.55), 'elbowL': (0.7, 0, 0),
    'armR': (1.25, -0.2, 0.15), 'elbowR': (0.8, 0, 0),
})
# preload while holding pop: deep crouch, arms swung back (wind-up)
PRELOAD = merge(RIDE, {
    'root': (0.0, -0.3, 0.0),
    'torso': (-0.5, 0.1, 0.0), 'chest': (-0.15, 0.12, 0.0), 'head': (0.55, 0.9, 0.0),
    'armL': (-0.5, 0.2, -0.5), 'elbowL': (0.3, 0, 0),
    'armR': (-0.7, -0.2, 0.45), 'elbowR': (0.3, 0, 0),
})
# air neutral: knees tucked, arms out for balance, the board stays on the feet
AIR = merge(RIDE, {
    'root': (0.0, -0.04, 0.0), 'boardP': (0.0, 0.16, 0.0),
    'torso': (-0.3, 0.1, 0.0), 'chest': (-0.08, 0.14, 0.0), 'head': (0.3, 0.9, 0.0),
    'armL': (0.3, 0.2, -1.35), 'elbowL': (0.3, 0, 0),
    'armR': (0.2, -0.2, 1.2), 'elbowR': (0.3, 0, 0),
})
# flip tuck: knees to the chest, hands on the shins, chin in
FLIP = merge(AIR, {
    'root': (0.0, -0.02, 0.0), 'boardP': (0.0, 0.42, 0.0),
    'torso': (-0.85, 0.05, 0.0), 'chest': (-0.25, 0.05, 0.0), 'head': (0.1, 0.7, 0.0),
    'ikHandL': 'body', 'handLPos': (-0.16, 0.66, -0.25), 'ikHandR': 'body', 'handRPos': (0.16, 0.66, -0.25),
    'elbowLPole': (-0.8, 0.0, 0.3), 'elbowRPole': (0.8, 0.0, 0.3),
})
# spin wind-ups: arms wrap toward the spin, head leads by ~20 degrees, hips follow
SPIN_L = merge(AIR, {
    'hips': (0.0, 0.3, 0.0), 'torso': (-0.25, 0.3, 0.0), 'chest': (-0.05, 0.35, 0.0), 'head': (0.3, 1.1, 0.0),
    'armL': (0.2, 0.3, -1.5), 'elbowL': (0.6, 0, 0), 'armR': (1.4, -0.2, -0.3), 'elbowR': (0.9, 0, 0),
})
SPIN_R = merge(AIR, {
    'hips': (0.0, -0.15, 0.0), 'torso': (-0.25, -0.25, 0.0), 'chest': (-0.05, -0.3, 0.0), 'head': (0.3, 0.3, 0.0),
    'armL': (1.4, 0.2, 0.25), 'elbowL': (0.9, 0, 0), 'armR': (0.2, -0.3, 1.5), 'elbowR': (0.6, 0, 0),
})

# butter / nose press on the snow: weight over the nose, back leg long, board bent
BUTTER = merge(RIDE, {
    'root': (-0.1, -0.14, 0.0), 'boardE': (-0.2, 0.0, 0.0), 'boardP': (0.0, 0.07, 0.0), 'nose': -0.18,
    'torso': (-0.3, 0.3, 0.1), 'chest': (-0.1, 0.25, 0.0), 'head': (0.3, 0.8, 0.0),
    'armL': (0.6, 0.3, -1.3), 'elbowL': (0.3, 0, 0), 'armR': (0.3, -0.2, 1.35), 'elbowR': (0.3, 0, 0),
})


def L(t, spec, e='smooth'):
    return (t, spec, e)


def grab(name, hold_pose, tweak, intro=0.34, hold=(0.34, 1.04), outro=1.4):
    """Grab: the intro brings the board to the hand, a hold loop tweaks slowly, the outro lets go back to AIR."""
    h0, h1 = hold
    keys = [L(0, AIR), L(h0, hold_pose, 'out'), L((h0 + h1) / 2, merge(hold_pose, tweak)), L(h1, hold_pose),
            L(h1 + 0.14, merge(AIR, {k: v for k, v in hold_pose.items() if k.startswith('ik')}, {'ikHandLW': 0.0, 'ikHandRW': 0.0}), 'out'),
            L(outro, AIR)]
    return Clip(name, V, keys, hold=(h0, h1), events={'grab': h0 * 0.6}, tags=['grab'])


GRAB = merge(AIR, {'root': (0.0, -0.18, 0.0), 'boardP': (0.0, 0.46, 0.0), 'torso': (-0.8, 0.1, 0.0), 'chest': (-0.25, 0.1, 0.0),
                   'head': (0.45, 0.9, 0.0)})


def clips():
    out = []
    add = out.append
    # ---- base locomotion (single-pose loops blended by the runtime base layer) ----
    add(Clip('board_ride', V, [L(0, RIDE), L(1.0, merge(RIDE, root=(0, -0.125, 0))), L(2.0, RIDE)], loop=True, tags=['base']))
    add(Clip('board_carve_heel', V, [L(0, HEEL), L(1.0, HEEL)], loop=True, tags=['base']))
    add(Clip('board_carve_toe', V, [L(0, TOE), L(1.0, TOE)], loop=True, tags=['base']))
    add(Clip('board_tuck', V, [L(0, TUCK), L(1.0, TUCK)], loop=True, tags=['base']))
    add(Clip('board_preload', V, [L(0, PRELOAD), L(1.0, PRELOAD)], loop=True, tags=['base']))
    add(Clip('board_air', V, [L(0, AIR), L(0.8, merge(AIR, armL=(0.4, 0.3, -1.25), armR=(0.1, -0.1, 1.3))), L(1.6, AIR)], loop=True, tags=['base']))
    add(Clip('board_flip_tuck', V, [L(0, FLIP), L(1.0, FLIP)], loop=True, tags=['base']))
    add(Clip('board_spin_l', V, [L(0, SPIN_L), L(1.0, SPIN_L)], loop=True, tags=['base']))
    add(Clip('board_spin_r', V, [L(0, SPIN_R), L(1.0, SPIN_R)], loop=True, tags=['base']))
    add(Clip('board_butter', V, [L(0, BUTTER), L(0.7, merge(BUTTER, boardE=(-0.24, 0.12, 0), nose=-0.22, hips=(0, 0.3, 0))),
                                 L(1.4, merge(BUTTER, boardE=(-0.24, -0.12, 0), nose=-0.22, hips=(0, 0.0, 0))), L(2.1, BUTTER)], loop=True, tags=['base']))
    add(Clip('board_idle', V, [
        L(0, IDLE), L(1.5, merge(IDLE, root=(0.02, -0.06, 0), head=(0.05, 0.2, 0.0))),
        L(2.2, merge(IDLE, root=(0.0, -0.06, 0), armR=(0.5, 0.0, 0.5), elbowR=(1.9, 0, 0), handR=(0, 0.5, 0))),       # glove adjust
        L(3.0, merge(IDLE, root=(-0.02, -0.04, 0), head=(0.15, 1.1, 0.0), armL=(0.3, 0, -0.5))),
        L(4.2, merge(IDLE, root=(0.0, -0.16, 0), torso=(-0.25, 0.05, 0))),                                            # little board hop: dip
        L(4.45, merge(IDLE, root=(0.0, 0.02, 0), boardP=(0, 0.12, 0), armL=(0.2, 0, -0.7), armR=(0.2, 0, 0.7)), 'out'),
        L(4.75, merge(IDLE, root=(0.0, -0.12, 0)), 'in'), L(6.0, IDLE)], loop=True, tags=['base']))
    # skate-out push: back foot out of the binding pushing beside the board (heel side), 0.9 s cycle
    PUSH = merge(RIDE, {'root': (0.0, -0.08, 0.0), 'rootE': (0.0, 0.9, 0.0), 'hips': (0, 0.2, 0), 'torso': (-0.2, 0.2, 0),
                        'chest': (-0.05, 0.2, 0), 'head': (0.15, 0.4, 0),
                        'ikFootR': 'body', 'kneeRPole': (0.2, 0.0, -1.0)})
    add(Clip('board_skate_push', V, [
        L(0, merge(PUSH, footRPos=(0.2, 0.2, -0.3), armL=(0.6, 0, -0.4), armR=(-0.4, 0, 0.3))),
        L(0.3, merge(PUSH, footRPos=(0.22, 0.17, 0.26), armL=(-0.3, 0, -0.4), armR=(0.6, 0, 0.3)), 'out'),
        L(0.6, merge(PUSH, footRPos=(0.22, 0.3, 0.1), armL=(0.1, 0, -0.4), armR=(0.1, 0, 0.3))),
        L(0.9, merge(PUSH, footRPos=(0.2, 0.2, -0.3), armL=(0.6, 0, -0.4), armR=(-0.4, 0, 0.3)))],
        loop=True, ik={'feet': False}, tags=['base']))

    # ---- pops ----
    # ollie 0.46 s: follow-through (the pop has already fired): snap the legs straight, nose up, then knees up
    POP = merge(RIDE, {'root': (0.0, 0.0, 0.0), 'boardE': (0.32, 0, 0), 'boardP': (0, 0.05, 0), 'torso': (-0.1, 0.1, 0), 'head': (0.2, 0.9, 0),
                       'armL': (1.2, 0.3, -1.2), 'armR': (0.6, -0.2, 1.1)})
    add(Clip('board_ollie', V, [L(0, PRELOAD), L(0.08, POP, 'snap'), L(0.24, merge(AIR, boardE=(0.12, 0, 0)), 'out'), L(0.46, AIR)],
             events={'release': 0.08}))
    NPOP = merge(POP, {'boardE': (-0.32, 0, 0), 'root': (-0.05, 0.0, 0.0), 'torso': (-0.25, 0.2, 0)})
    add(Clip('board_nollie', V, [L(0, merge(PRELOAD, root=(-0.08, -0.28, 0))), L(0.08, NPOP, 'snap'),
                                 L(0.24, merge(AIR, boardE=(-0.12, 0, 0)), 'out'), L(0.46, AIR)], events={'release': 0.08}))
    # start-gate hop: two little bounces in place
    add(Clip('board_gate_hop', V, [L(0, IDLE), L(0.18, merge(IDLE, root=(0, -0.2, 0), torso=(-0.3, 0.05, 0)), 'in'),
                                   L(0.36, merge(IDLE, root=(0, 0.05, 0), boardP=(0, 0.16, 0), armL=(0.3, 0, -0.9), armR=(0.3, 0, 0.9)), 'out'),
                                   L(0.56, merge(IDLE, root=(0, -0.16, 0)), 'in'), L(0.9, IDLE)]))

    # ---- landings ----
    SOFT = merge(RIDE, {'root': (0.0, -0.33, 0.0), 'torso': (-0.45, 0.1, 0), 'head': (0.4, 0.95, 0),
                        'armL': (0.5, 0.2, -1.4), 'armR': (0.4, -0.2, 1.25)})
    add(Clip('board_land_soft', V, [L(0, AIR), L(0.12, SOFT, 'out'), L(0.36, merge(RIDE, root=(0, -0.08, 0)), 'smooth'), L(0.6, RIDE)],
             events={'contact': 0.0}))
    # hard: 45% by 0.2 s, the back hand taps the snow behind the heel edge, back up by 0.85 s
    HARD = merge(RIDE, {'root': (-0.04, -0.42, 0.0), 'torso': (-0.62, 0.05, 0), 'chest': (-0.2, 0.0, 0), 'head': (0.62, 0.9, 0),
                        'armL': (0.7, 0.3, -1.5), 'elbowL': (0.2, 0, 0),
                        'torso': (-0.45, 0.0, -0.35), 'ikHandR': 'body', 'handRPos': (0.34, 0.86, 0.36), 'elbowRPole': (1.0, 0.3, 0.2)})
    add(Clip('board_land_hard', V, [L(0, AIR), L(0.2, HARD, 'out'), L(0.42, merge(HARD, root=(-0.02, -0.36, 0))),
                                    L(0.62, merge(RIDE, root=(0, -0.16, 0)), 'smooth'), L(0.85, RIDE)], events={'contact': 0.0}))
    # sketchy: torso pitches past and back, arms windmill, front hand dabs
    SK1 = merge(RIDE, {'root': (0.05, -0.3, 0.0), 'rootE': (-0.18, 0.0, 0.08), 'torso': (-0.7, 0.2, 0.1), 'head': (0.5, 0.7, 0),
                       'armL': (2.2, 0.0, -0.6), 'armR': (-0.6, 0.0, 1.7)})
    SK2 = merge(RIDE, {'root': (-0.05, -0.22, 0.0), 'rootE': (0.22, 0.0, -0.06), 'torso': (0.15, 0.0, -0.1), 'head': (0.0, 0.9, 0),
                       'armL': (-0.4, 0.0, -2.2), 'armR': (2.0, 0.0, 0.6)})
    SK3 = merge(RIDE, {'root': (0.03, -0.28, 0.0), 'rootE': (-0.08, 0.0, 0.0), 'torso': (-0.5, 0.15, 0), 'head': (0.4, 0.9, 0),
                       'torso': (-0.5, 0.15, 0.35), 'ikHandL': 'body', 'handLPos': (-0.42, 0.76, -0.3), 'elbowLPole': (-1.0, 0.3, -0.2),
                       'armR': (0.4, 0.0, 1.6)})
    add(Clip('board_land_sketchy', V, [L(0, AIR), L(0.1, SK1, 'out'), L(0.25, SK2), L(0.42, SK3), L(0.6, RIDE)], events={'contact': 0.0}))

    # ---- grabs (5 sim pose ids + Mute, Nose, Stalefish for bots and the pose sheet) ----
    FREE_L = {'armL': (0.6, 0.3, -1.9), 'elbowL': (0.2, 0, 0)}     # free front arm thrown out wide
    FREE_R = {'armR': (0.3, -0.3, 2.0), 'elbowR': (0.2, 0, 0)}     # free back arm thrown up and back
    # Indy: back hand on the toe edge between the bindings
    INDY = merge(GRAB, FREE_L, {'ikHandR': 'toeMid', 'handROff': (0.0, 0, 0.04), 'elbowRPole': (0.6, -0.2, -0.5), 'boardE': (0, 0, 0.12)})
    add(grab('board_grab_indy', INDY, {'boardE': (0.08, 0.0, 0.3), 'boardP': (0.0, 0.5, -0.02)}))
    # Method: front hand on the heel edge, board pulled up behind, back arched, free arm up
    METHOD = merge(GRAB, FREE_R, {'root': (0.0, -0.14, 0.0), 'boardP': (-0.18, 0.56, 0.0), 'boardE': (0.0, 0.0, -0.55),
                                  'torso': (-0.35, 0.4, 0.0), 'chest': (0.2, 0.2, 0.0), 'head': (0.2, 0.8, 0.0),
                                  'ikHandL': 'heelMid', 'handLOff': (0.0, 0, -0.05), 'elbowLPole': (-0.8, 0.3, 0.6),
                                  'kneeLPole': (-0.3, -0.2, 1.0), 'kneeRPole': (0.3, -0.2, 1.0)})
    add(grab('board_grab_method', METHOD, {'boardP': (-0.26, 0.6, 0.0), 'boardE': (0.1, 0.0, -0.85), 'chest': (0.3, 0.25, 0.0)}, intro=0.4, hold=(0.4, 1.1), outro=1.5))
    # Melon: front hand reaches behind the front leg to the heel edge between the bindings
    MELON = merge(GRAB, FREE_R, {'ikHandL': 'heelMid', 'handLOff': (0.0, 0, -0.04), 'elbowLPole': (-0.6, 0.0, 0.9),
                                 'torso': (-0.75, 0.3, 0.1), 'boardE': (0.0, 0.0, -0.2), 'boardP': (0.03, 0.52, 0.0)})
    add(grab('board_grab_melon', MELON, {'boardE': (-0.12, 0.0, -0.4), 'boardP': (0.06, 0.5, 0.0)}))
    # Japan: front hand on the toe edge in front of the front foot, front knee tucked down, board tweaked behind
    JAPAN = merge(GRAB, FREE_R, {'ikHandL': 'toeFront', 'elbowLPole': (-0.7, 0.0, -0.6), 'boardP': (-0.08, 0.5, 0.0),
                                 'boardE': (0.35, 0.0, -0.4), 'torso': (-0.6, 0.35, 0.0), 'kneeLPole': (-0.4, -0.6, -0.6)})
    add(grab('board_grab_japan', JAPAN, {'boardE': (0.55, 0.0, -0.7), 'boardP': (-0.16, 0.55, 0.0)}, intro=0.42, hold=(0.42, 1.12), outro=1.5))
    # Tail grab: back hand on the tail, nose drops a little
    TAIL = merge(GRAB, FREE_L, {'ikHandR': 'tailTip', 'handROff': (0.0, 0, -0.06), 'elbowRPole': (0.8, 0.0, -0.4), 'boardE': (-0.35, 0, 0),
                                'boardP': (0.0, 0.42, 0.0), 'torso': (-0.6, -0.25, 0.0), 'chest': (-0.2, -0.2, 0)})
    add(grab('board_grab_tail', TAIL, {'boardE': (-0.55, 0, 0.1)}))
    # Mute: front hand on the toe edge between the bindings
    MUTE = merge(GRAB, FREE_R, {'ikHandL': 'toeMid', 'handLOff': (0.0, 0, -0.05), 'elbowLPole': (-0.6, -0.2, -0.6), 'boardE': (0, 0, 0.15)})
    add(grab('board_grab_mute', MUTE, {'boardE': (-0.15, 0.0, 0.35)}))
    # Nose grab: front hand on the nose, nose pulled up
    NOSE = merge(GRAB, FREE_R, {'ikHandL': 'noseTip', 'handLOff': (0.0, 0, 0.06), 'elbowLPole': (-0.8, 0.0, -0.4), 'boardE': (0.4, 0, 0),
                                'boardP': (0.0, 0.42, 0.0), 'torso': (-0.6, 0.35, 0.0)})
    add(grab('board_grab_nose', NOSE, {'boardE': (0.6, 0, -0.1)}))
    # Stalefish: back hand behind the back leg to the heel edge
    STALE = merge(GRAB, FREE_L, {'ikHandR': 'heelBack', 'elbowRPole': (0.6, 0.0, 0.9), 'boardE': (0.0, 0.0, -0.3), 'torso': (-0.65, -0.2, 0.0), 'boardP': (0.0, 0.5, 0.0)})
    add(grab('board_grab_stalefish', STALE, {'boardE': (-0.15, 0.0, -0.5)}))

    # ---- übers (0.8 to 1.2 s with a hold) ----
    # superman board-spin: body stretched out flat, both hands hold the board out in front, legs trail
    SUP = {'root': (0.0, 0.25, 0.3), 'rootE': (-1.2, 0.5, 0.0), 'follow': 1.0, 'ikFootL': None, 'ikFootR': None,
           'hips': (0.0, 0.0, 0.0), 'torso': (0.05, 0.0, 0.0), 'chest': (0.1, 0.0, 0.0), 'head': (0.6, 0.0, 0.0),
           'hipL': (-0.35, 0.0, -0.15), 'kneeL': (-0.2, 0, 0), 'hipR': (-0.35, 0.0, 0.15), 'kneeR': (-0.3, 0, 0),
           'footL': (0.6, 0, 0), 'footR': (0.6, 0, 0),
           'boardP': (0.0, 1.42, 0.0), 'boardE': (0.0, 0.0, 0.0),
           'ikHandL': 'heelFront', 'ikHandR': 'heelBack', 'elbowLPole': (-0.5, 1.0, 0.0), 'elbowRPole': (0.5, 1.0, 0.0)}
    add(Clip('board_uber_superman', V, [L(0, AIR), L(0.25, merge(GRAB, {'ikHandL': 'heelFront', 'ikHandR': 'heelBack'}), 'out'),
                                        L(0.5, SUP, 'back'), L(0.75, merge(SUP, rootE=(-1.25, 0.6, 0.15))), L(1.0, SUP),
                                        L(1.35, AIR)], hold=(0.5, 1.0), ik={'feet': False}, tags=['uber']))
    # rocket air: both hands on the nose, legs straight, board vertical below
    ROCKET = merge(FEET, {'root': (0.0, -0.4, 0.0), 'boardP': (0.0, 0.0, 0.0), 'boardE': (1.25, 0.0, 0.0),
                          'hips': (0.0, 0.0, 0.0), 'torso': (-0.1, 0.0, 0.0), 'chest': (0.0, 0.0, 0.0), 'head': (0.5, 0.6, 0.0),
                          'ikHandL': 'noseTip', 'ikHandR': 'noseTip', 'handLOff': (-0.03, 0, 0.04), 'handROff': (0.03, 0, 0.04),
                          'elbowLPole': (-1.0, 0.0, 0.3), 'elbowRPole': (1.0, 0.0, 0.3)})
    add(Clip('board_uber_rocket', V, [L(0, AIR), L(0.3, ROCKET, 'out'), L(0.65, merge(ROCKET, boardE=(1.4, 0.0, 0.1))), L(1.0, ROCKET),
                                      L(1.35, AIR)], hold=(0.3, 1.0), tags=['uber']))
    # one-footer: back foot kicked off the board, board held by the front hand at the nose
    ONEF = merge(GRAB, FREE_R, {'ikFootR': 'body', 'footRPos': (0.55, 0.55, 0.25), 'kneeRPole': (1.0, 0.2, 0.0),
                                'ikHandL': 'toeFront', 'elbowLPole': (-0.7, 0.0, -0.5), 'boardE': (0.15, 0.0, 0.25)})
    add(Clip('board_uber_onefoot', V, [L(0, AIR), L(0.3, ONEF, 'out'), L(0.65, merge(ONEF, footRPos=(0.65, 0.7, 0.35))), L(1.0, ONEF),
                                       L(1.35, AIR)], hold=(0.3, 1.0), ik={'feet': False}, tags=['uber']))

    # ---- rails ----
    R5050 = merge(RIDE, {'root': (0.0, -0.17, 0.0), 'torso': (-0.3, 0.1, 0), 'head': (0.25, 1.0, 0),
                         'armL': (0.3, 0.2, -1.45), 'elbowL': (0.15, 0, 0), 'armR': (0.2, -0.2, 1.4), 'elbowR': (0.15, 0, 0)})
    add(Clip('board_rail_5050', V, [L(0, R5050), L(0.6, merge(R5050, rootE=(0.06, 0, 0.05), armL=(0.5, 0.2, -1.2), armR=(0.0, -0.2, 1.6))),
                                    L(1.2, merge(R5050, rootE=(-0.06, 0, -0.05), armL=(0.1, 0.2, -1.6), armR=(0.4, -0.2, 1.2))), L(1.8, R5050)],
             loop=True, tags=['rail']))
    # boardslide: board across the rail, hips square to it, shoulders counter-rotated down the line, arms out
    BS = merge(RIDE, {'root': (0.0, -0.15, 0.0), 'rootE': (0.0, PI / 2, 0.0), 'follow': 1.0,
                      'hips': (0.0, 0.0, 0.0), 'torso': (-0.2, -0.35, 0), 'chest': (-0.05, -0.3, 0), 'head': (0.25, -0.2, 0),
                      'armL': (0.2, 0.2, -1.4), 'elbowL': (0.2, 0, 0), 'armR': (0.1, -0.2, 1.45), 'elbowR': (0.2, 0, 0)})
    add(Clip('board_rail_boardslide', V, [L(0, BS), L(0.7, merge(BS, rootE=(0.05, PI / 2, 0.06))), L(1.4, merge(BS, rootE=(-0.05, PI / 2, -0.05))), L(2.1, BS)],
             loop=True, tags=['rail']))
    NP = merge(RIDE, {'root': (-0.16, -0.13, 0.0), 'boardE': (-0.3, 0, 0), 'boardP': (0, 0.09, 0), 'nose': -0.1,
                      'torso': (-0.35, 0.35, 0.15), 'head': (0.3, 0.75, 0), 'armL': (0.5, 0.2, -1.4), 'armR': (0.2, -0.2, 1.5)})
    add(Clip('board_rail_nosepress', V, [L(0, NP), L(0.8, merge(NP, boardE=(-0.34, 0, 0.04))), L(1.6, NP)], loop=True, tags=['rail']))
    TP = merge(RIDE, {'root': (0.16, -0.13, 0.0), 'boardE': (0.3, 0, 0), 'boardP': (0, 0.09, 0), 'tail': 0.1,
                      'torso': (-0.2, -0.1, -0.15), 'head': (0.2, 1.1, 0), 'armL': (0.6, 0.2, -1.5), 'armR': (0.0, -0.2, 1.2)})
    add(Clip('board_rail_tailpress', V, [L(0, TP), L(0.8, merge(TP, boardE=(0.34, 0, -0.04))), L(1.6, TP)], loop=True, tags=['rail']))
    add(Clip('board_rail_enter', V, [L(0, merge(AIR, boardP=(0, 0.1, 0))), L(0.1, merge(R5050, root=(0, -0.3, 0)), 'out'), L(0.3, R5050)]))
    add(Clip('board_rail_exit', V, [L(0, R5050), L(0.1, merge(POP, boardE=(0.15, 0, 0))), L(0.3, merge(SOFT, root=(0, -0.22, 0))), L(0.5, RIDE)]))

    # ---- bails (scripted tumbles; the board stays on the feet) and get-up ----
    FP1 = merge(RIDE, {'rootE': (-0.6, 0.0, 0.1), 'follow': 1.0, 'root': (0.0, -0.1, 0.0), 'torso': (-0.5, 0.1, 0), 'head': (0.6, 0.6, 0),
                       'armL': (2.4, 0.0, -0.5), 'armR': (2.2, 0.0, 0.6)})
    FP2 = merge(RIDE, {'rootE': (-1.5, 0.0, 0.15), 'follow': 1.0, 'root': (0.0, 0.18, -0.15), 'torso': (0.1, 0.1, 0), 'chest': (0.15, 0, 0), 'head': (0.7, 0.4, 0),
                       'armL': (2.8, 0.0, -0.6), 'elbowL': (0.4, 0, 0), 'armR': (2.7, 0.0, 0.7), 'elbowR': (0.4, 0, 0)})
    FP3 = merge(FP2, {'rootE': (-1.45, 0.0, 0.1), 'root': (0.0, 0.16, -0.1), 'armL': (1.6, 0.0, -0.9), 'armR': (1.5, 0.0, 1.0)})
    add(Clip('board_bail_faceplant', V, [L(0, RIDE), L(0.15, FP1, 'in'), L(0.3, FP2, 'in'), L(0.4, merge(FP2, root=(0, 0.26, -0.12)), 'out'),
                                         L(0.52, FP3, 'in'), L(0.7, FP3)], tags=['bail']))
    BK1 = merge(RIDE, {'rootE': (0.6, 0.0, -0.1), 'follow': 1.0, 'root': (0.0, -0.15, 0.0), 'torso': (0.2, 0.0, 0), 'head': (-0.2, 0.5, 0),
                       'armL': (1.6, 0.0, -1.4), 'armR': (1.5, 0.0, 1.4)})
    BK2 = merge(RIDE, {'rootE': (1.45, 0.0, -0.1), 'follow': 1.0, 'root': (0.0, 0.2, 0.15), 'torso': (0.0, 0.0, 0), 'head': (0.4, 0.3, 0),
                       'armL': (0.4, 0.0, -1.6), 'elbowL': (0.3, 0, 0), 'armR': (0.4, 0.0, 1.6), 'elbowR': (0.3, 0, 0)})
    add(Clip('board_bail_backslam', V, [L(0, RIDE), L(0.15, BK1, 'in'), L(0.3, BK2, 'in'), L(0.4, merge(BK2, root=(0, 0.28, 0.12), head=(0.9, 0.3, 0)), 'out'),
                                        L(0.52, merge(BK2, armL=(0.9, 0, -1.2), armR=(0.8, 0, 1.2)), 'in'), L(0.7, merge(BK2, armL=(0.9, 0, -1.2), armR=(0.8, 0, 1.2)))], tags=['bail']))
    # get-up 0.35 s: push off the snow with both hands and hop back onto the edge
    GU1 = merge(RIDE, {'rootE': (-0.9, 0.0, 0.0), 'follow': 1.0, 'root': (0.0, 0.0, -0.05), 'torso': (-0.3, 0.0, 0), 'head': (0.6, 0.6, 0),
                       'ikHandL': 'body', 'handLPos': (-0.25, 0.85, -0.35), 'ikHandR': 'body', 'handRPos': (0.25, 0.85, -0.35)})
    add(Clip('board_getup', V, [L(0, merge(FP3, rootE=(-1.2, 0.0, 0.0))), L(0.14, GU1, 'out'), L(0.26, merge(RIDE, root=(0, -0.2, 0), torso=(-0.5, 0.1, 0)), 'out'), L(0.35, RIDE)]))

    # ---- finish ----
    # hockey stop 0.8 s: the board slews across the fall line, the rider sits back on the uphill (heel) edge
    HS = merge(HEEL, {'rootE': (0.3, PI / 2 * 0.95, 0.0), 'follow': 1.0, 'root': (-0.04, -0.22, 0.0),
                      'armL': (1.1, 0.2, -0.9), 'armR': (1.0, -0.2, 0.7), 'head': (0.3, -0.3, 0.0), 'torso': (-0.4, -0.3, 0)})
    add(Clip('board_hockey_stop', V, [L(0, RIDE), L(0.2, merge(HS, rootE=(0.45, PI / 2 * 0.7, 0.0)), 'out'), L(0.5, HS), L(0.8, merge(HS, rootE=(0.1, PI / 2, 0), root=(0, -0.1, 0)))]))
    # riding celebration: upper body, fist pump with the front hand, then point the nose up (0.9 s)
    CEL1 = merge(RIDE, {'armL': (0.3, 0.0, -2.6), 'elbowL': (1.4, 0, 0), 'handL': (0, 0, 0), 'head': (0.0, 0.7, 0.0), 'chest': (0.15, 0.2, 0)})
    CEL2 = merge(CEL1, {'armL': (0.3, 0.0, -2.9), 'elbowL': (0.2, 0, 0)})
    add(Clip('board_celebrate', V, [L(0, RIDE), L(0.18, CEL1, 'out'), L(0.32, CEL2, 'snap'), L(0.46, CEL1), L(0.6, CEL2, 'snap'), L(0.9, RIDE)],
             mask='upper', tags=['celebrate']))
    return out
