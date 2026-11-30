"""Wingsuit clips (rider animation plan, section 6.4). The membrane is skinned to the rider (wingMembrane.js), so
these poses ARE the wing shape: glide (arms ~83 degrees out and in line, legs spread ~17 degrees each), dive (arms
swept back toward the hips, legs together), flare (arms forward and wide, chest and chin up, knees bent).

Flight is prone: the root pitches -86 degrees (face down, head toward travel), the same placement today's flight
pose uses, so rotPivot's pitch and bank from the sim still apply on top. Rider-root frame: y runs from the feet to
the head (along travel when prone), -z is the belly side (down when prone), x = the rider's right.
"""
from posekit import Clip, merge, PI

V = 'wing'
PRONE = (-1.508, 0.0, 0.0)
FLY_ROOT = (0.0, 0.9, 0.78)

# standing with the suit folded (the few frames on the ground before the auto swap, and the lobby)
STAND = {'root': (0.0, 0.0, 0.0), 'hips': (0, 0, 0), 'torso': (-0.05, 0, 0), 'chest': (0.02, 0, 0), 'head': (0.1, 0, 0),
         'armL': (0.05, 0.1, -0.32), 'elbowL': (0.25, 0, 0), 'armR': (0.05, -0.1, 0.32), 'elbowR': (0.25, 0, 0),
         'ikFootL': 'ground', 'footLPos': (-0.14, 0.161, 0.0), 'ikFootR': 'ground', 'footRPos': (0.14, 0.161, 0.0)}

GLIDE = {'root': FLY_ROOT, 'rootE': PRONE,
         'hips': (0.0, 0, 0), 'torso': (0.02, 0, 0), 'chest': (0.04, 0, 0), 'head': (0.58, 0, 0),
         'armL': (-0.05, 0.1, -1.45), 'elbowL': (0.05, 0, -0.02), 'handL': (0, 0, -0.1),
         'armR': (-0.05, -0.1, 1.45), 'elbowR': (0.05, 0, 0.02), 'handR': (0, 0, 0.1),
         'hipL': (0.02, 0, -0.3), 'kneeL': (-0.04, 0, 0), 'footL': (0.5, 0, 0),
         'hipR': (0.02, 0, 0.3), 'kneeR': (-0.04, 0, 0), 'footR': (0.5, 0, 0)}
DIVE = merge(GLIDE, {'rootE': (-1.6, 0, 0), 'torso': (-0.06, 0, 0), 'chest': (-0.02, 0, 0), 'head': (0.28, 0, 0),
                     'armL': (-0.13, 0.25, -0.83), 'armR': (-0.13, -0.25, 0.83), 'elbowL': (0.08, 0, 0), 'elbowR': (0.08, 0, 0),
                     'hipL': (0.0, 0, -0.08), 'hipR': (0.0, 0, 0.08), 'kneeL': (-0.06, 0, 0), 'kneeR': (-0.06, 0, 0)})
FLARE = merge(GLIDE, {'rootE': (-1.3, 0, 0), 'hips': (-0.13, 0, 0), 'torso': (0.12, 0, 0), 'chest': (0.16, 0, 0), 'head': (0.78, 0, 0),
                      'armL': (0.17, 0.1, -1.6), 'armR': (0.17, -0.1, 1.6), 'elbowL': (0.25, 0, 0), 'elbowR': (0.25, 0, 0),
                      'handL': (0, 0, -0.25), 'handR': (0, 0, 0.25),
                      'hipL': (-0.13, 0, -0.38), 'hipR': (-0.13, 0, 0.38), 'kneeL': (-0.6, 0, 0), 'kneeR': (-0.6, 0, 0)})


def bank(sx):
    """sx = +1 right turn: inside shoulder dips, outside arm up, inside arm sweeps back, hips twist, head into the turn."""
    o, i = ('armL', 'armR') if sx > 0 else ('armR', 'armL')
    so = -1 if o == 'armL' else 1
    return merge(GLIDE, {
        'rootE': (PRONE[0], sx * 0.28, 0.0),
        'torso': (0.02, -sx * 0.12, -sx * 0.16), 'chest': (0.04, -sx * 0.1, -sx * 0.08), 'head': (0.58, -sx * 0.32, 0.0),
        'hips': (0.0, sx * 0.1, 0.0),
        o: (0.07, -so * 0.1, so * 1.25), i: (-0.22, so * 0.15, -so * 1.6),
        'hipL': (0.02 + max(0, sx) * 0.12, 0, -0.3), 'hipR': (0.02 + max(0, -sx) * 0.12, 0, 0.3),
        'kneeL': (-0.04 - max(0, sx) * 0.15, 0, 0), 'kneeR': (-0.04 - max(0, -sx) * 0.15, 0, 0),
    })


def L(t, spec, e='smooth'):
    return (t, spec, e)


def clips():
    out = []
    add = out.append
    add(Clip('wing_stand', V, [L(0, STAND), L(1.5, merge(STAND, root=(0, -0.015, 0), head=(0.1, 0.3, 0))), L(3.0, merge(STAND, head=(0.15, -0.3, 0))), L(4.0, STAND)],
             loop=True, tags=['base']))
    add(Clip('wing_glide', V, [L(0, GLIDE), L(0.9, merge(GLIDE, armL=(-0.03, 0.1, -1.42), armR=(-0.07, -0.1, 1.47))), L(1.8, GLIDE)], loop=True, tags=['base']))
    add(Clip('wing_dive', V, [L(0, DIVE), L(1.0, DIVE)], loop=True, tags=['base']))
    add(Clip('wing_flare', V, [L(0, FLARE), L(1.0, FLARE)], loop=True, tags=['base']))
    add(Clip('wing_bank_l', V, [L(0, bank(-1)), L(1.0, bank(-1))], loop=True, tags=['base']))
    add(Clip('wing_bank_r', V, [L(0, bank(1)), L(1.0, bank(1))], loop=True, tags=['base']))
    # proximity (close to terrain): tighter, flatter glide, arms a touch lower and swept
    PROX = merge(GLIDE, {'rootE': (-1.55, 0, 0), 'armL': (-0.1, 0.18, -1.25), 'armR': (-0.1, -0.18, 1.25), 'hipL': (0.0, 0, -0.2), 'hipR': (0.0, 0, 0.2),
                         'head': (0.75, 0, 0)})
    add(Clip('wing_proximity', V, [L(0, PROX), L(0.5, merge(PROX, armL=(-0.08, 0.18, -1.28), armR=(-0.12, -0.18, 1.22))), L(1.0, PROX)], loop=True, tags=['base']))
    # exit (launch off the lip): dive off head first with the arms swept back 0.3 s, then open to glide over 0.4 s
    EXIT1 = merge(STAND, {'root': (0.0, 0.2, -0.1), 'rootE': (-0.6, 0, 0), 'ikFootL': None, 'ikFootR': None,
                          'armL': (-0.5, 0.2, -0.5), 'armR': (-0.5, -0.2, 0.5), 'torso': (-0.3, 0, 0), 'head': (0.4, 0, 0),
                          'hipL': (-0.2, 0, -0.05), 'hipR': (-0.3, 0, 0.05)})
    add(Clip('wing_exit', V, [L(0, STAND), L(0.12, EXIT1, 'out'), L(0.3, merge(DIVE, rootE=(-1.75, 0, 0), armL=(-0.2, 0.3, -0.55), armR=(-0.2, -0.3, 0.55))),
                              L(0.7, GLIDE, 'out')], events={'release': 0.0}))
    add(Clip('wing_open', V, [L(0, merge(DIVE, armL=(-0.2, 0.3, -0.55), armR=(-0.2, -0.3, 0.55))), L(0.4, GLIDE, 'out')]))
    # flare burst (the sim's dive-to-flare): snap into a big flare, hold, settle
    BIG = merge(FLARE, {'rootE': (-1.15, 0, 0), 'armL': (0.3, 0.1, -1.7), 'armR': (0.3, -0.1, 1.7), 'head': (0.9, 0, 0), 'chest': (0.25, 0, 0)})
    add(Clip('wing_flare_burst', V, [L(0, GLIDE), L(0.12, BIG, 'snap'), L(0.4, BIG), L(0.7, GLIDE)]))
    # ---- tricks (tricks.js wing list) ----
    # AERO ROLL: barrel roll about the long axis, arms half tucked through the roll, open at the end
    TUCKED = merge(GLIDE, {'armL': (0.0, 0.2, -0.9), 'armR': (0.0, -0.2, 0.9), 'elbowL': (0.6, 0, 0), 'elbowR': (0.6, 0, 0),
                           'hipL': (0.0, 0, -0.12), 'hipR': (0.0, 0, 0.12)})
    keys = [L(0, GLIDE), L(0.2, TUCKED, 'out')]
    for i in range(1, 9):
        keys.append(L(0.2 + 0.6 * i / 8, merge(TUCKED, rootE=(PRONE[0], 2 * PI * i / 8, 0.0)), 'linear'))
    keys[-1] = L(0.8, merge(TUCKED, rootE=PRONE), 'linear')
    keys.append(L(1.15, GLIDE))
    add(Clip('wing_trick_roll', V, keys, hold=(0.2, 0.8), tags=['grab']))
    # KNIFE EDGE: rolled 90 degrees onto the side, top arm up, bottom arm along the body
    KNIFE = merge(GLIDE, {'rootE': (PRONE[0], PI / 2, 0.0), 'armR': (0.0, -0.1, 2.4), 'armL': (-0.1, 0.2, -0.45), 'elbowL': (0.2, 0, 0),
                          'head': (0.5, 0.4, 0.0), 'hipL': (0.0, 0, -0.1), 'hipR': (0.05, 0, 0.35)})
    add(Clip('wing_trick_knife', V, [L(0, GLIDE), L(0.3, KNIFE, 'out'), L(0.65, merge(KNIFE, rootE=(PRONE[0], PI / 2 + 0.12, 0.0))), L(1.0, KNIFE), L(1.35, GLIDE)],
             hold=(0.3, 1.0), tags=['grab']))
    # SKY FLARE: the biggest spread, pitched up, chin up, legs wide
    SKY = merge(FLARE, {'rootE': (-0.95, 0, 0), 'armL': (0.35, 0.1, -1.85), 'armR': (0.35, -0.1, 1.85), 'hipL': (-0.2, 0, -0.5), 'hipR': (-0.2, 0, 0.5),
                        'head': (1.0, 0, 0), 'chest': (0.3, 0, 0)})
    add(Clip('wing_trick_skyflare', V, [L(0, GLIDE), L(0.3, SKY, 'out'), L(0.65, merge(SKY, armL=(0.4, 0.1, -1.95), armR=(0.4, -0.1, 1.95))), L(1.0, SKY), L(1.35, GLIDE)],
             hold=(0.3, 1.0), tags=['grab']))
    # COBRA DIVE: head-down tuck, then snap open
    COBRA = merge(DIVE, {'rootE': (-2.2, 0, 0), 'armL': (-0.3, 0.3, -0.3), 'armR': (-0.3, -0.3, 0.3), 'elbowL': (0.3, 0, 0), 'elbowR': (0.3, 0, 0),
                         'hipL': (0.6, 0, -0.05), 'hipR': (0.6, 0, 0.05), 'kneeL': (-1.2, 0, 0), 'kneeR': (-1.2, 0, 0), 'head': (0.0, 0, 0), 'torso': (-0.3, 0, 0)})
    add(Clip('wing_trick_cobra', V, [L(0, GLIDE), L(0.3, COBRA, 'out'), L(0.65, merge(COBRA, rootE=(-2.3, 0, 0))), L(1.0, COBRA), L(1.15, BIG, 'snap'), L(1.5, GLIDE)],
             hold=(0.3, 1.0), tags=['grab']))
    # über: jet barrel-roll, two quick rolls with the arms open
    keys = [L(0, GLIDE), L(0.15, merge(GLIDE, armL=(0.1, 0.1, -1.6), armR=(0.1, -0.1, 1.6)), 'out')]
    for i in range(1, 13):
        keys.append(L(0.15 + 0.85 * i / 12, merge(GLIDE, rootE=(PRONE[0], -4 * PI * i / 12, 0.0), armL=(0.1, 0.1, -1.6), armR=(0.1, -0.1, 1.6)), 'linear'))
    keys[-1] = L(1.0, merge(GLIDE, armL=(0.1, 0.1, -1.6), armR=(0.1, -0.1, 1.6)), 'linear')
    keys.append(L(1.3, GLIDE))
    add(Clip('wing_uber_barrel', V, keys, hold=(0.15, 1.0), tags=['uber']))
    # wing skim (low pass over a rail): flatter, legs drawn up a little, arms swept
    SKIM = merge(PROX, {'hipL': (0.3, 0, -0.2), 'hipR': (0.3, 0, 0.2), 'kneeL': (-0.5, 0, 0), 'kneeR': (-0.5, 0, 0)})
    add(Clip('wing_skim', V, [L(0, SKIM), L(0.6, merge(SKIM, rootE=(-1.55, 0.08, 0))), L(1.2, merge(SKIM, rootE=(-1.55, -0.08, 0))), L(1.8, SKIM)], loop=True, tags=['rail']))
    # land: flare, legs swing down, two run-out steps while the suit folds (0.6 s... 0.9 with the steps)
    UP = merge(STAND, {'root': (0.0, 0.0, 0.05), 'rootE': (0.2, 0, 0), 'ikFootL': None, 'ikFootR': None, 'hipL': (0.5, 0, -0.1), 'kneeL': (-0.6, 0, 0),
                       'hipR': (0.1, 0, 0.1), 'kneeR': (-0.2, 0, 0), 'armL': (0.4, 0, -1.3), 'armR': (0.4, 0, 1.3)})
    S1 = merge(STAND, {'root': (0.0, -0.06, -0.15), 'footLPos': (-0.14, 0.161, -0.35), 'footRPos': (0.14, 0.3, 0.05), 'torso': (-0.2, 0, 0),
                       'armL': (-0.3, 0, -0.8), 'armR': (0.6, 0, 0.8)})
    S2 = merge(STAND, {'root': (0.0, -0.06, -0.35), 'footLPos': (-0.14, 0.26, -0.2), 'footRPos': (0.14, 0.161, -0.6), 'torso': (-0.15, 0, 0),
                       'armL': (0.5, 0, -0.6), 'armR': (-0.2, 0, 0.6)})
    add(Clip('wing_land', V, [L(0, FLARE), L(0.15, UP, 'out'), L(0.32, S1), L(0.52, S2), L(0.75, merge(STAND, root=(0, -0.08, -0.45), footLPos=(-0.14, 0.161, -0.45), footRPos=(0.14, 0.161, -0.5))),
                              L(0.9, merge(STAND, root=(0, 0, -0.45), footLPos=(-0.14, 0.161, -0.45), footRPos=(0.14, 0.161, -0.45)))], events={'contact': 0.0}))
    # bail: spin-out cartwheel, flapping, then on the back
    keys = [L(0, GLIDE)]
    flail = [(2.6, -0.4), (0.4, -2.2), (2.2, -1.2), (0.8, -2.6)]
    for i in range(1, 5):
        a, b = flail[i - 1]
        keys.append(L(0.12 * i, merge(GLIDE, rootE=(PRONE[0] - 2 * PI * i / 4, 0.4 * i, 0.0), root=(0.0, 0.9 - 0.15 * i, 0.78),
                                     armL=(a, 0, b), armR=(b + 2.5, 0, -b), hipL=(0.6 * (i % 2), 0, -0.4), hipR=(0.6 * ((i + 1) % 2), 0, 0.4)), 'linear'))
    LIE = merge(STAND, {'root': (0.0, 0.18, 0.0), 'rootE': (PI / 2 - 0.1, 0.4, 0.0), 'ikFootL': None, 'ikFootR': None,
                        'armL': (0.4, 0, -1.3), 'armR': (0.3, 0, 1.4), 'hipL': (0.3, 0, -0.3), 'kneeL': (-0.5, 0, 0), 'hipR': (0.1, 0, 0.3), 'head': (0.5, 0, 0)})
    keys.append(L(0.62, LIE, 'out'))
    keys.append(L(0.75, LIE))
    add(Clip('wing_bail_spin', V, keys, ik={'feet': False}, tags=['bail']))
    SIT = merge(STAND, {'root': (0.0, -0.45, 0.2), 'rootE': (0.3, 0, 0), 'torso': (-0.6, 0, 0), 'ikFootL': 'ground', 'ikFootR': 'ground',
                        'footLPos': (-0.16, 0.161, -0.3), 'footRPos': (0.16, 0.161, -0.25), 'armL': (0.9, 0, -0.5), 'armR': (0.9, 0, 0.5)})
    add(Clip('wing_recover', V, [L(0, LIE), L(0.16, SIT, 'out'), L(0.3, merge(STAND, root=(0, -0.2, 0.0), torso=(-0.4, 0, 0))), L(0.4, STAND)]))
    # celebration in flight (upper): a big wave with the right arm
    W1 = merge(GLIDE, {'armR': (1.4, -0.3, 1.2), 'elbowR': (0.9, 0, 0.0), 'handR': (0, 0, 0.3), 'head': (0.5, -0.4, 0)})
    W2 = merge(W1, {'armR': (1.4, -0.3, 0.7), 'handR': (0, 0, -0.3)})
    add(Clip('wing_celebrate', V, [L(0, GLIDE), L(0.15, W1, 'out'), L(0.3, W2), L(0.45, W1), L(0.6, W2), L(0.9, GLIDE)], mask='upper', tags=['celebrate']))
    return out
