"""Character celebrations (rider animation plan, sections 7.2 and 8): one signature each, full body (1.5 to 2 s, the
lobby and the finish) plus an upper-body version (0.8 s, played on the upper-body mask while riding any vehicle).

Standing, facing -z, feet planted in body space ('ground' IK) so the root can bounce, crouch and spin. No vehicle
bones (the pack uses the wingsuit's empty vehicle rig), so the runtime can lay these over any vehicle's pose.
"""
from posekit import Clip, merge, PI

V = 'wing'

FEET = {'ikFootL': 'ground', 'footLPos': (-0.15, 0.161, 0.0), 'ikFootR': 'ground', 'footRPos': (0.15, 0.161, 0.0)}
N = merge(FEET, {'root': (0.0, 0.0, 0.0), 'torso': (-0.04, 0, 0), 'chest': (0.02, 0, 0), 'head': (0.08, 0, 0),
                 'armL': (0.05, 0.1, -0.3), 'elbowL': (0.25, 0, 0), 'armR': (0.05, -0.1, 0.3), 'elbowR': (0.25, 0, 0)})
WIDE = merge(N, {'footLPos': (-0.26, 0.161, 0.0), 'footRPos': (0.26, 0.161, 0.0)})


def L(t, spec, e='smooth'):
    return (t, spec, e)


def pair(name, full_keys, up_keys):
    return [Clip(name, V, full_keys, tags=['celebrate', 'full']), Clip(name + '_up', V, up_keys, mask='upper', tags=['celebrate'])]


def clips():
    out = []
    # Super Shred: fist punched to the sky, a hop, then the superhero landing on one knee with a fist down
    PUNCH = merge(N, {'root': (0, -0.04, 0), 'chest': (0.25, 0, 0), 'head': (0.35, 0, 0), 'armR': (0.4, -0.2, 2.85), 'elbowR': (0.05, 0, 0),
                      'armL': (0.3, 0.3, -0.5), 'elbowL': (1.9, 0, 0), 'handL': (0, 0, 0.5)})
    HOP = merge(PUNCH, {'root': (0, 0.28, 0), 'ikFootL': None, 'ikFootR': None, 'hipL': (0.3, 0, -0.1), 'kneeL': (-0.6, 0, 0), 'hipR': (-0.1, 0, 0.1)})
    KNEEL = merge(N, {'root': (0.0, -0.38, 0.0), 'footLPos': (-0.16, 0.161, -0.28), 'footRPos': (0.16, 0.161, 0.3), 'kneeRPole': (0.1, -0.8, -0.6),
                      'torso': (-0.8, 0, 0), 'chest': (0.1, 0, 0), 'head': (0.6, 0, 0),
                      'ikHandR': 'body', 'handRPos': (0.2, 0.5, -0.4), 'elbowRPole': (1.0, 0.3, 0.2), 'armL': (0.2, 0.3, -1.0), 'elbowL': (0.4, 0, 0)})
    out += pair('char_super_shred',
                [L(0, N), L(0.25, PUNCH, 'out'), L(0.55, HOP, 'out'), L(0.8, KNEEL, 'in'), L(1.3, KNEEL), L(1.8, N)],
                [L(0, N), L(0.2, PUNCH, 'out'), L(0.55, merge(PUNCH, armR=(0.4, -0.2, 2.95))), L(0.8, N)])
    # Samurai: a deep bow, then the sword-draw stance
    BOW = merge(N, {'torso': (-0.85, 0, 0), 'chest': (-0.1, 0, 0), 'head': (-0.1, 0, 0), 'armL': (0.0, 0, -0.08), 'armR': (0.0, 0, 0.08), 'elbowL': (0.05, 0, 0), 'elbowR': (0.05, 0, 0)})
    DRAW0 = merge(WIDE, {'root': (0, -0.2, 0), 'torso': (-0.2, -0.4, 0), 'head': (0.1, 0.4, 0),
                         'ikHandR': 'body', 'handRPos': (-0.12, 0.98, -0.22), 'ikHandL': 'body', 'handLPos': (-0.26, 0.82, -0.05)})
    DRAW1 = merge(WIDE, {'root': (0, -0.22, 0), 'torso': (-0.15, 0.3, 0), 'head': (0.1, -0.1, 0),
                         'armR': (1.5, -0.4, 0.9), 'elbowR': (0.05, 0, 0), 'handR': (0, 0, 0.3), 'armL': (0.2, 0.2, -0.6)})
    out += pair('char_samurai',
                [L(0, N), L(0.4, BOW, 'smooth'), L(0.8, BOW), L(1.05, DRAW0), L(1.2, DRAW1, 'snap'), L(1.7, DRAW1), L(2.0, N)],
                [L(0, N), L(0.15, merge(N, ikHandR='body', handRPos=(-0.12, 1.0, -0.22))), L(0.3, merge(N, armR=(1.5, -0.4, 0.9), elbowR=(0.05, 0, 0)), 'snap'), L(0.6, merge(N, armR=(1.5, -0.4, 0.9))), L(0.8, N)])
    # Rawr: roar with claws up and a stomp
    ROAR = merge(WIDE, {'root': (0, -0.12, 0), 'chest': (0.3, 0, 0), 'head': (0.5, 0, 0), 'torso': (0.1, 0, 0),
                        'armL': (0.9, 0.0, -1.3), 'elbowL': (1.6, 0, 0), 'handL': (-0.6, 0, 0), 'armR': (0.9, 0.0, 1.3), 'elbowR': (1.6, 0, 0), 'handR': (-0.6, 0, 0)})
    STOMP_UP = merge(ROAR, {'footRPos': (0.26, 0.4, -0.05), 'root': (0, -0.05, 0), 'rootE': (0, 0, -0.08)})
    out += pair('char_rawr',
                [L(0, N), L(0.2, merge(ROAR, chest=(-0.2, 0, 0), head=(-0.1, 0, 0)), 'in'), L(0.4, ROAR, 'snap'), L(0.7, merge(ROAR, head=(0.6, 0.2, 0))),
                 L(0.9, STOMP_UP), L(1.05, merge(ROAR, root=(0, -0.2, 0)), 'in'), L(1.3, merge(ROAR, head=(0.6, -0.2, 0))), L(1.8, N)],
                [L(0, N), L(0.15, merge(N, chest=(-0.2, 0, 0)), 'in'), L(0.3, merge(N, **{k: v for k, v in ROAR.items() if k[:3] in ('arm', 'elb', 'han', 'che', 'hea')}), 'snap'), L(0.6, merge(N, **{k: v for k, v in ROAR.items() if k[:3] in ('arm', 'elb', 'han', 'che', 'hea')})), L(0.8, N)])
    # Shark: "chomp" with both arms like jaws, three bites
    JAW_O = merge(N, {'root': (0, -0.08, 0), 'torso': (-0.25, 0, 0), 'head': (0.3, 0, 0),
                      'armR': (2.4, 0.0, 0.15), 'elbowR': (0.1, 0, 0), 'armL': (0.7, 0.0, -0.15), 'elbowL': (0.1, 0, 0)})
    JAW_C = merge(JAW_O, {'armR': (1.55, 0.0, 0.15), 'armL': (1.45, 0.0, -0.15), 'torso': (-0.35, 0, 0)})
    out += pair('char_shark',
                [L(0, N), L(0.25, JAW_O, 'out'), L(0.4, JAW_C, 'snap'), L(0.6, JAW_O), L(0.75, JAW_C, 'snap'), L(0.95, JAW_O), L(1.1, JAW_C, 'snap'), L(1.6, N)],
                [L(0, N), L(0.15, JAW_O, 'out'), L(0.28, JAW_C, 'snap'), L(0.45, JAW_O), L(0.58, JAW_C, 'snap'), L(0.8, N)])
    # Bass Drop: one hand on the headphones, fist pumping to the beat, head bobbing
    DJ = merge(N, {'ikHandL': 'body', 'handLPos': (-0.3, 1.42, 0.0), 'elbowLPole': (-1.0, 0.3, 0.0), 'head': (0.2, 0.2, 0.1)})
    UP = merge(DJ, {'armR': (0.3, -0.2, 2.7), 'elbowR': (0.6, 0, 0), 'root': (0, 0.0, 0), 'head': (-0.05, 0.2, 0.1)})
    DOWN = merge(DJ, {'armR': (0.6, -0.2, 2.0), 'elbowR': (1.6, 0, 0), 'root': (0, -0.1, 0), 'head': (0.35, 0.2, 0.1)})
    keys = [L(0, N), L(0.2, DOWN, 'out')]
    t = 0.2
    for i in range(6):
        t += 0.22
        keys.append(L(t, UP if i % 2 == 0 else DOWN, 'snap'))
    keys.append(L(t + 0.3, N))
    out += pair('char_bass_drop', keys, [L(0, N), L(0.15, DOWN, 'out'), L(0.3, UP, 'snap'), L(0.45, DOWN, 'snap'), L(0.6, UP, 'snap'), L(0.8, N)])
    # Rainbow Unicorn: a light hop into a full twirl, arms wide
    TW = merge(N, {'armL': (0.2, 0.3, -1.6), 'elbowL': (0.2, 0, 0), 'armR': (0.2, -0.3, 1.6), 'elbowR': (0.2, 0, 0), 'head': (0.3, 0, 0), 'chest': (0.15, 0, 0)})
    keys = [L(0, N), L(0.2, merge(TW, root=(0, -0.1, 0)), 'out')]
    for i in range(1, 7):
        a = 2 * PI * i / 6
        keys.append(L(0.2 + 0.9 * i / 6, merge(TW, rootE=(0, a, 0), root=(0, 0.12 if 0 < i < 6 else 0.0, 0), ikFootL=None, ikFootR=None,
                                               hipL=(0.2, 0, -0.1), kneeL=(-0.4, 0, 0), hipR=(0.0, 0, 0.15), kneeR=(-0.2, 0, 0)), 'linear'))
    keys[-1] = L(1.1, merge(TW, rootE=(0, 0, 0)), 'linear')
    keys.append(L(1.6, N))
    out += pair('char_unicorn', keys, [L(0, N), L(0.2, merge(TW, chest=(0.15, 0.4, 0)), 'out'), L(0.45, merge(TW, chest=(0.15, -0.4, 0))), L(0.8, N)])
    # Pirate Captain: telescope to the eye, then the "arr" lean with a fist
    SCOPE = merge(WIDE, {'ikHandR': 'body', 'handRPos': (0.05, 1.42, -0.32), 'ikHandL': 'body', 'handLPos': (0.0, 1.38, -0.42),
                         'elbowRPole': (1.0, -0.2, 0.0), 'elbowLPole': (-1.0, -0.3, 0.0), 'head': (0.05, 0, 0), 'chest': (0.05, 0.1, 0)})
    ARR = merge(WIDE, {'root': (0, -0.15, 0), 'torso': (-0.4, 0, 0), 'head': (0.4, 0, 0.15),
                       'armR': (1.2, -0.3, 0.6), 'elbowR': (1.5, 0, 0), 'ikHandL': 'body', 'handLPos': (-0.28, 0.78, 0.05)})
    out += pair('char_pirate_captain',
                [L(0, N), L(0.3, SCOPE, 'out'), L(0.6, merge(SCOPE, chest=(0.05, -0.25, 0), head=(0.05, -0.2, 0))), L(0.9, merge(SCOPE, chest=(0.05, 0.3, 0))),
                 L(1.15, ARR, 'out'), L(1.5, merge(ARR, head=(0.5, 0, -0.1))), L(1.9, N)],
                [L(0, N), L(0.2, SCOPE, 'out'), L(0.5, merge(SCOPE, chest=(0.05, -0.25, 0))), L(0.8, N)])
    # Yeti: heavy chest beat, alternating fists, with a big bounce
    BEAT_L = merge(WIDE, {'root': (0, -0.14, 0), 'chest': (0.25, 0, 0), 'head': (0.35, 0, 0),
                          'ikHandL': 'body', 'handLPos': (-0.12, 1.12, -0.32), 'armR': (0.9, -0.3, 0.9), 'elbowR': (1.4, 0, 0)})
    BEAT_R = merge(WIDE, {'root': (0, -0.08, 0), 'chest': (0.3, 0, 0), 'head': (0.4, 0, 0),
                          'ikHandR': 'body', 'handRPos': (0.12, 1.12, -0.32), 'armL': (0.9, 0.3, -0.9), 'elbowL': (1.4, 0, 0)})
    keys = [L(0, N), L(0.25, merge(WIDE, root=(0, -0.25, 0)), 'in')]
    t = 0.25
    for i in range(6):
        t += 0.18
        keys.append(L(t, BEAT_L if i % 2 == 0 else BEAT_R, 'snap'))
    keys.append(L(t + 0.4, N))
    out += pair('char_yeti', keys, [L(0, N), L(0.15, BEAT_L, 'snap'), L(0.33, BEAT_R, 'snap'), L(0.51, BEAT_L, 'snap'), L(0.8, N)])
    # Retro TV: stiff robot dance, stepped keys
    R1 = merge(N, {'armL': (0.0, 0, -1.57), 'elbowL': (1.57, 0, 0), 'armR': (0.0, 0, 1.57), 'elbowR': (0.0, 0, 0), 'head': (0, 0.5, 0), 'torso': (0, 0.3, 0)})
    R2 = merge(N, {'armL': (0.0, 0, -1.57), 'elbowL': (0.0, 0, 0), 'armR': (0.0, 0, 1.57), 'elbowR': (1.57, 0, 0), 'head': (0, -0.5, 0), 'torso': (0, -0.3, 0)})
    R3 = merge(N, {'armL': (1.57, 0, 0.0), 'elbowL': (0.0, 0, 0), 'armR': (1.57, 0, 0.0), 'elbowR': (0.0, 0, 0), 'head': (0.2, 0, 0), 'root': (0, -0.1, 0)})
    out += pair('char_retro_tv',
                [L(0, N), L(0.25, R1, 'step'), L(0.5, R2, 'step'), L(0.75, R1, 'step'), L(1.0, R3, 'step'), L(1.25, R2, 'step'), L(1.5, R3, 'step'), L(1.75, N, 'step')],
                [L(0, N), L(0.2, R1, 'step'), L(0.4, R2, 'step'), L(0.6, R3, 'step'), L(0.8, N, 'step')])
    # Flame Puffer: double biceps flex, chest puffed, a little bounce between flexes
    # fists up beside the head, elbows out at shoulder height (hand IK: the toy's short arms need it)
    FLEX = merge(WIDE, {'root': (0, -0.1, 0), 'chest': (0.3, 0, 0), 'head': (0.25, 0, 0),
                        'ikHandL': 'body', 'handLPos': (-0.47, 1.5, -0.05), 'elbowLPole': (-1.0, -0.7, 0.2),
                        'ikHandR': 'body', 'handRPos': (0.47, 1.5, -0.05), 'elbowRPole': (1.0, -0.7, 0.2)})
    FLEX2 = merge(FLEX, {'root': (0, -0.16, 0), 'handLPos': (-0.42, 1.52, -0.12), 'handRPos': (0.42, 1.52, -0.12), 'chest': (0.35, 0.2, 0), 'head': (0.3, 0.3, 0)})
    out += pair('char_flame_puffer',
                [L(0, N), L(0.3, FLEX, 'back'), L(0.6, FLEX2), L(0.85, FLEX), L(1.1, merge(FLEX2, chest=(0.35, -0.2, 0), head=(0.3, -0.3, 0))), L(1.4, FLEX), L(1.8, N)],
                [L(0, N), L(0.2, FLEX, 'back'), L(0.5, FLEX2), L(0.8, N)])
    return out
