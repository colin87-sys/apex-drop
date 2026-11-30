"""Headless clip check (no Blender scene): every clip's IK reach at each key, joint limits, foot penetration.

  $PY tools/models/blender/anim/check.py board      # prints clips whose hands / feet fall short of their targets
"""
import sys, os, importlib
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import bpy  # noqa: F401  (mathutils comes with the bpy module)
from builders import build

def main(v):
    mod = importlib.import_module('clips_' + v)
    bad = 0
    names = []
    for clip in mod.clips():
        names.append(clip.name)
        for (t, _spec, *_e) in clip.keys:
            sp = clip.spec_at(t)
            p = build(clip.vehicle, sp)
            wt = lambda b: sp.get('ik%s%sW' % ('Hand' if b.startswith('hand') else 'Foot', b[-1]), 1.0)
            short = {b: round(e, 3) for b, e in p.reach.items() if e > 0.02 and wt(b) > 0.5}
            W = p.world()
            low = {b: round(W[b].to_translation().y, 3) for b in ('handL', 'handR', 'head', 'hips') if W[b].to_translation().y < (0.02 if b.startswith('hand') else 0.1)}
            if short or low:
                bad += 1
                print('%-28s t=%.2f short=%s low=%s' % (clip.name, t, short, low))
    print(v, len(names), 'clips;', bad, 'keys flagged')
    print(' '.join(names))

if __name__ == '__main__':
    for v in sys.argv[1:] or ['board']:
        main(v)
    sys.stdout.flush()
    os._exit(0)
