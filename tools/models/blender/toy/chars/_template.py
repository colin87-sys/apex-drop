"""<Name> toy rider: helmet, top, bottom, boots from the <name>_*.png concept sheets.

Run:  <bpy venv>/bin/python tools/models/blender/toy/chars/<name>.py [head|top|bottom|feet ...]
"""
import sys, os, math
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))
from kit import *  # noqa
import kit

ROOT = os.path.abspath(os.path.join(HERE, '..', '..', '..', '..'))
OUT = os.path.join(ROOT, 'public', 'assets', 'toy')
kit.set_out(OUT)
NAME = 'template'  # becomes the file suffix
PAL = {'primary': '#888888'}


def build_head():
    new_scene()
    objs = [helmet_shell('primary'), visor()] + ear_cups('robot') + [neck('dark')]
    return finish_head(objs, f'toy_head_{NAME}', palette=dict(PAL, visor='#07090d', robot='#8d96a6', dark='#2a2c31', glow='#3ff0ff'), eyes='pill')


def build_top():
    new_scene()
    objs = [torso_body(), hem_band(), hood_back(), collar_ring()] + sleeves() + gloves(part='dark')
    return finalize(objs, os.path.join(OUT, f'toy_top_{NAME}.glb'), name=f'toy_top_{NAME}', palette=dict(PAL, dark='#2a2c31'))


def build_bottom():
    new_scene()
    objs = [pelvis_body(), baggy_leg('L'), baggy_leg('R')]
    return finalize(objs, os.path.join(OUT, f'toy_bottom_{NAME}.glb'), name=f'toy_bottom_{NAME}', palette=PAL)


def build_feet():
    new_scene()
    objs = sneaker('L') + sneaker('R')
    return finalize(objs, os.path.join(OUT, f'toy_feet_{NAME}.glb'), name=f'toy_feet_{NAME}', palette=dict(PAL, white='#ecebe8'))


if __name__ == '__main__':
    for w in sys.argv[1:] or ['head', 'top', 'bottom', 'feet']:
        {'head': build_head, 'top': build_top, 'bottom': build_bottom, 'feet': build_feet}[w]()
