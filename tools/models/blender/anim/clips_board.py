"""Snowboard clips (rider animation plan, section 6.1). Regular stance; goofy riders use the runtime mirror.

The rider stands ACROSS the board (root yaw -90 degrees, facing the toe edge at +X body), left foot on the front
binding, hips and shoulders roughly in line with the board, head turned ~70 degrees to look down the hill over
the front (left) shoulder, front arm leading over the nose, back arm loose behind the back hip.
Timings from BFCM Skate where the plan names one (ollie 0.46 s, grab intros 0.30-0.45 s, outros 0.34-0.44 s,
soft landing -35% by 0.12 s, hard -45% by 0.2 s).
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


def L(t, spec, e='smooth'):
    return (t, spec, e)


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
    add(Clip('board_idle', V, [
        L(0, IDLE), L(1.5, merge(IDLE, root=(0.02, -0.06, 0), head=(0.05, 0.2, 0.0))),
        L(3.0, merge(IDLE, root=(-0.02, -0.04, 0), head=(0.15, 1.1, 0.0), armL=(0.3, 0, -0.5))), L(6.0, IDLE)], loop=True, tags=['base']))
    # ---- events ----
    # ollie 0.46 s: follow-through (the pop has already fired): snap the legs straight, nose up, then knees up
    POP = merge(RIDE, {'root': (0.0, 0.04, 0.0), 'boardE': (0.32, 0, 0), 'torso': (-0.1, 0.1, 0), 'head': (0.2, 0.9, 0),
                       'armL': (1.2, 0.3, -1.2), 'armR': (0.6, -0.2, 1.1)})
    add(Clip('board_ollie', V, [L(0, PRELOAD), L(0.08, POP, 'snap'), L(0.24, merge(AIR, boardE=(0.12, 0, 0)), 'out'), L(0.46, AIR)],
             events={'release': 0.08}))
    # soft landing: hips drop 35% of leg length by 0.12 s, back by 0.36 s, small settle
    SOFT = merge(RIDE, {'root': (0.0, -0.33, 0.0), 'torso': (-0.45, 0.1, 0), 'head': (0.4, 0.95, 0),
                        'armL': (0.5, 0.2, -1.4), 'armR': (0.4, -0.2, 1.25)})
    add(Clip('board_land_soft', V, [L(0, AIR), L(0.12, SOFT, 'out'), L(0.36, merge(RIDE, root=(0, -0.08, 0)), 'smooth'), L(0.6, RIDE)],
             events={'contact': 0.0}))
    return out
