"""Style-lock base pieces from base_rider.png / base_helmet.png: helmet base (visor screen, ear cups
with headband), hoodie with chunky gloves, baggy pants, chunky boots.

Run:  <bpy venv>/bin/python tools/models/blender/toy/base.py [head|top|bottom|feet ...]
Writes public/assets/toy/toy_{head_base,top_hoodie,bottom_cargo,feet_boots}.glb
"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *  # noqa
import kit

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..', '..'))
OUT = os.path.join(ROOT, 'public', 'assets', 'toy')
kit.set_out(OUT)

GREY = '#8b8d92'
LIGHT = '#c9cacd'
DARK = '#55575c'


def build_head():
    new_scene()
    objs = [helmet_shell('primary'), visor()] + ear_cups('primary', cap_part='primary') + [neck('dark')]
    return finish_head(objs, 'toy_head_base', eyes='pill',
                       palette={'primary': GREY, 'visor': '#07090d', 'dark': '#2a2c31', 'glow': '#3ff0ff'})


def build_top():
    new_scene()
    objs = [torso_body(part='primary'), hem_band(), hood_back(), collar_ring()]
    objs += sleeves('primary')
    objs += gloves(part='dark')
    return finalize(objs, os.path.join(OUT, 'toy_top_hoodie.glb'), name='toy_top_hoodie',
                    palette={'primary': LIGHT, 'dark': DARK})


def build_bottom():
    new_scene()
    objs = [pelvis_body('primary')]
    objs += [baggy_leg('L'), baggy_leg('R')]
    return finalize(objs, os.path.join(OUT, 'toy_bottom_cargo.glb'), name='toy_bottom_cargo',
                    palette={'primary': DARK})


def build_feet():
    new_scene()
    objs = sneaker('L', part='primary') + sneaker('R', part='primary')
    return finalize(objs, os.path.join(OUT, 'toy_feet_boots.glb'), name='toy_feet_boots',
                    palette={'primary': '#4a4c51', 'white': '#ecebe8'})


if __name__ == '__main__':
    which = sys.argv[1:] or ['head', 'top', 'bottom', 'feet']
    for w in which:
        {'head': build_head, 'top': build_top, 'bottom': build_bottom, 'feet': build_feet}[w]()
