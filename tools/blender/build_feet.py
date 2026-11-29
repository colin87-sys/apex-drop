#!/usr/bin/env python3
"""
Apex Drop — Modular Footwear 3D Generator (10 Mix-and-Match Pairs)
Blender 4.0.2 Python script.

Generates 10 stylized modular footwear GLBs into public/assets/wearables/:
  1. feet_snow_boots.glb      — Pro Snowboard Boots
  2. feet_skate_kicks.glb     — Chunky Skate Kicks
  3. feet_led_hightops.glb    — DJ Mello LED High-Tops
  4. feet_shark_stompers.glb  — Apex Shark Stompers
  5. feet_cyber_thrusters.glb — Cyber-Droid Thruster Boots
  6. feet_retro_runners.glb   — 80s Retro Runners
  7. feet_yeti_paws.glb       — Alpine Yeti Monster Paws
  8. feet_viking_boots.glb    — Frost Viking Fur Boots
  9. feet_samurai_tabi.glb    — Cyber-Samurai Tabi Boots
 10. feet_moon_boots.glb      — Puffer Moon-Boots

Shared Anatomical Seams (Blender Z-up, +Y forward -> glTF Y-up, -Z forward):
  - Grounded: Soles rest cleanly on Z = 0.000 (glTF Y = 0.000)
  - Pair spacing: Left/Right centers at X = +/-0.135m
  - Ankle cuff: Cuffs rise to Z = 0.24-0.28m, inner ankle plug to Z = 0.24m (r = 0.062m)
  - Standardized 7 materials ONLY:
    mat_primary, mat_secondary, mat_accent, mat_dark, mat_emissive, mat_metal, mat_white

Usage:
  blender --background --python tools/blender/build_feet.py -- --version v1
"""

import os
import sys
import math
import argparse
import bpy
import bmesh
from mathutils import Vector, Euler, Matrix

# =============================================================================
# PATHS & CONFIGURATION
# =============================================================================

REPO_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
EXPORT_DIR = os.path.join(REPO_ROOT, "public", "assets", "wearables")
DEFAULT_CRITIC_DIR = (
    "/home/antigravity/.gemini/jetski/brain/"
    "v1/default/jetski_remote_agents_3p_devbox/"
    "6b4eeb67-5a15-43e7-8554-f83ced5b27d8/scratch/critic"
)

FOOT_X = 0.135        # Left/Right foot center offset (X = +/-0.135m)
ANKLE_PLUG_Z = 0.242  # Inner ankle plug top height
ANKLE_PLUG_R = 0.062  # Inner ankle plug radius

# Standardized 7 materials ONLY
DEFAULT_PALETTE = {
    "mat_primary":   ((0.04, 0.36, 0.88, 1.0), 0.04, 0.62, None, 0.0),
    "mat_secondary": ((0.06, 0.08, 0.13, 1.0), 0.05, 0.72, None, 0.0),
    "mat_accent":    ((0.98, 0.28, 0.04, 1.0), 0.10, 0.34, None, 0.0),
    "mat_dark":      ((0.018, 0.020, 0.028, 1.0), 0.12, 0.42, None, 0.0),
    "mat_emissive":  ((0.02, 0.94, 1.00, 1.0), 0.10, 0.08, (0.02, 0.94, 1.00, 1.0), 5.5),
    "mat_metal":     ((0.76, 0.81, 0.88, 1.0), 0.92, 0.20, None, 0.0),
    "mat_white":     ((0.93, 0.94, 0.97, 1.0), 0.02, 0.36, None, 0.0),
}

# Distinct, high-contrast showcase colorways per footwear pair
SHOWCASE_PALETTES = {
    "feet_snow_boots": {
        "mat_primary":   ((0.04, 0.38, 0.92, 1.0), 0.06, 0.52, None, 0.0),
        "mat_secondary": ((0.08, 0.10, 0.15, 1.0), 0.05, 0.70, None, 0.0),
        "mat_accent":    ((1.00, 0.30, 0.03, 1.0), 0.10, 0.34, None, 0.0),
        "mat_dark":      ((0.018, 0.020, 0.026, 1.0), 0.08, 0.56, None, 0.0),
        "mat_emissive":  ((0.04, 0.95, 1.00, 1.0), 0.10, 0.08, (0.04, 0.95, 1.00, 1.0), 5.5),
        "mat_metal":     ((0.78, 0.83, 0.90, 1.0), 0.92, 0.18, None, 0.0),
        "mat_white":     ((0.92, 0.94, 0.97, 1.0), 0.02, 0.40, None, 0.0),
    },
    "feet_skate_kicks": {
        "mat_primary":   ((0.84, 0.07, 0.14, 1.0), 0.02, 0.76, None, 0.0),
        "mat_secondary": ((0.09, 0.10, 0.14, 1.0), 0.03, 0.78, None, 0.0),
        "mat_accent":    ((0.98, 0.74, 0.05, 1.0), 0.06, 0.42, None, 0.0),
        "mat_dark":      ((0.020, 0.022, 0.028, 1.0), 0.05, 0.62, None, 0.0),
        "mat_emissive":  ((1.00, 0.76, 0.08, 1.0), 0.10, 0.10, (1.00, 0.76, 0.08, 1.0), 4.5),
        "mat_metal":     ((0.82, 0.85, 0.90, 1.0), 0.92, 0.18, None, 0.0),
        "mat_white":     ((0.95, 0.95, 0.94, 1.0), 0.02, 0.34, None, 0.0),
    },
    "feet_led_hightops": {
        "mat_primary":   ((0.94, 0.95, 0.98, 1.0), 0.04, 0.24, None, 0.0),
        "mat_secondary": ((0.10, 0.12, 0.18, 1.0), 0.10, 0.40, None, 0.0),
        "mat_accent":    ((0.98, 0.10, 0.56, 1.0), 0.20, 0.22, None, 0.0),
        "mat_dark":      ((0.015, 0.018, 0.025, 1.0), 0.15, 0.24, None, 0.0),
        "mat_emissive":  ((0.02, 0.96, 1.00, 1.0), 0.10, 0.06, (0.02, 0.96, 1.00, 1.0), 7.2),
        "mat_metal":     ((0.84, 0.88, 0.94, 1.0), 0.94, 0.16, None, 0.0),
        "mat_white":     ((0.95, 0.96, 0.99, 1.0), 0.03, 0.24, None, 0.0),
    },
    "feet_shark_stompers": {
        "mat_primary":   ((0.08, 0.40, 0.64, 1.0), 0.10, 0.32, None, 0.0),
        "mat_secondary": ((0.03, 0.15, 0.30, 1.0), 0.10, 0.42, None, 0.0),
        "mat_accent":    ((0.94, 0.16, 0.22, 1.0), 0.08, 0.36, None, 0.0),
        "mat_dark":      ((0.012, 0.015, 0.022, 1.0), 0.18, 0.10, None, 0.0),
        "mat_emissive":  ((1.00, 0.70, 0.04, 1.0), 0.10, 0.08, (1.00, 0.66, 0.02, 1.0), 5.8),
        "mat_metal":     ((0.76, 0.82, 0.88, 1.0), 0.90, 0.20, None, 0.0),
        "mat_white":     ((0.96, 0.96, 0.95, 1.0), 0.04, 0.24, None, 0.0),
    },
    "feet_cyber_thrusters": {
        "mat_primary":   ((0.72, 0.78, 0.86, 1.0), 0.72, 0.22, None, 0.0),
        "mat_secondary": ((0.08, 0.11, 0.18, 1.0), 0.58, 0.28, None, 0.0),
        "mat_accent":    ((0.02, 0.64, 0.96, 1.0), 0.42, 0.22, None, 0.0),
        "mat_dark":      ((0.020, 0.024, 0.034, 1.0), 0.45, 0.30, None, 0.0),
        "mat_emissive":  ((0.02, 0.96, 1.00, 1.0), 0.10, 0.06, (0.02, 0.96, 1.00, 1.0), 7.5),
        "mat_metal":     ((0.82, 0.86, 0.92, 1.0), 0.94, 0.16, None, 0.0),
        "mat_white":     ((0.90, 0.93, 0.96, 1.0), 0.15, 0.30, None, 0.0),
    },
    "feet_retro_runners": {
        "mat_primary":   ((0.02, 0.68, 0.66, 1.0), 0.03, 0.68, None, 0.0),
        "mat_secondary": ((0.36, 0.10, 0.68, 1.0), 0.04, 0.66, None, 0.0),
        "mat_accent":    ((1.00, 0.24, 0.36, 1.0), 0.08, 0.38, None, 0.0),
        "mat_dark":      ((0.025, 0.025, 0.035, 1.0), 0.06, 0.58, None, 0.0),
        "mat_emissive":  ((1.00, 0.84, 0.08, 1.0), 0.08, 0.16, (1.00, 0.82, 0.06, 1.0), 3.8),
        "mat_metal":     ((0.78, 0.82, 0.88, 1.0), 0.88, 0.22, None, 0.0),
        "mat_white":     ((0.95, 0.94, 0.91, 1.0), 0.02, 0.42, None, 0.0),
    },
    "feet_yeti_paws": {
        "mat_primary":   ((0.68, 0.84, 0.95, 1.0), 0.02, 0.84, None, 0.0),
        "mat_secondary": ((0.22, 0.40, 0.54, 1.0), 0.02, 0.82, None, 0.0),
        "mat_accent":    ((0.52, 0.26, 0.10, 1.0), 0.04, 0.66, None, 0.0),
        "mat_dark":      ((0.04, 0.06, 0.09, 1.0), 0.05, 0.72, None, 0.0),
        "mat_emissive":  ((0.10, 0.96, 0.88, 1.0), 0.10, 0.08, (0.10, 0.96, 0.88, 1.0), 5.2),
        "mat_metal":     ((0.76, 0.82, 0.88, 1.0), 0.90, 0.24, None, 0.0),
        "mat_white":     ((0.94, 0.97, 0.99, 1.0), 0.03, 0.28, None, 0.0),
    },
    "feet_viking_boots": {
        "mat_primary":   ((0.38, 0.18, 0.08, 1.0), 0.04, 0.64, None, 0.0),
        "mat_secondary": ((0.22, 0.11, 0.05, 1.0), 0.04, 0.70, None, 0.0),
        "mat_accent":    ((0.74, 0.14, 0.12, 1.0), 0.05, 0.62, None, 0.0),
        "mat_dark":      ((0.06, 0.04, 0.03, 1.0), 0.06, 0.62, None, 0.0),
        "mat_emissive":  ((0.08, 0.86, 1.00, 1.0), 0.10, 0.08, (0.08, 0.86, 1.00, 1.0), 5.5),
        "mat_metal":     ((0.88, 0.66, 0.18, 1.0), 0.92, 0.22, None, 0.0),
        "mat_white":     ((0.86, 0.81, 0.73, 1.0), 0.02, 0.86, None, 0.0),
    },
    "feet_samurai_tabi": {
        "mat_primary":   ((0.78, 0.06, 0.10, 1.0), 0.28, 0.22, None, 0.0),
        "mat_secondary": ((0.08, 0.10, 0.18, 1.0), 0.12, 0.56, None, 0.0),
        "mat_accent":    ((0.94, 0.72, 0.14, 1.0), 0.86, 0.22, None, 0.0),
        "mat_dark":      ((0.020, 0.022, 0.030, 1.0), 0.20, 0.36, None, 0.0),
        "mat_emissive":  ((1.00, 0.10, 0.24, 1.0), 0.10, 0.06, (1.00, 0.10, 0.24, 1.0), 6.8),
        "mat_metal":     ((0.76, 0.80, 0.86, 1.0), 0.92, 0.18, None, 0.0),
        "mat_white":     ((0.92, 0.93, 0.96, 1.0), 0.04, 0.38, None, 0.0),
    },
    "feet_moon_boots": {
        "mat_primary":   ((1.00, 0.32, 0.08, 1.0), 0.08, 0.26, None, 0.0),
        "mat_secondary": ((0.06, 0.09, 0.18, 1.0), 0.08, 0.44, None, 0.0),
        "mat_accent":    ((0.04, 0.76, 0.98, 1.0), 0.12, 0.26, None, 0.0),
        "mat_dark":      ((0.022, 0.024, 0.032, 1.0), 0.08, 0.54, None, 0.0),
        "mat_emissive":  ((0.06, 0.94, 1.00, 1.0), 0.10, 0.08, (0.06, 0.94, 1.00, 1.0), 5.2),
        "mat_metal":     ((0.82, 0.86, 0.92, 1.0), 0.92, 0.18, None, 0.0),
        "mat_white":     ((0.95, 0.96, 0.98, 1.0), 0.06, 0.24, None, 0.0),
    },
}


# =============================================================================
# SCENE & MATERIAL UTILITIES
# =============================================================================

def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def create_materials(overrides=None):
    """Create the 7 standardized materials with exact required names."""
    mats = {}
    spec = dict(DEFAULT_PALETTE)
    if overrides:
        spec.update(overrides)

    for name, (color, metallic, roughness, em_col, em_str) in spec.items():
        mat = bpy.data.materials.new(name=name)
        mat.use_nodes = True
        nt = mat.node_tree
        bsdf = nt.nodes.get("Principled BSDF")
        bsdf.inputs["Base Color"].default_value = color
        bsdf.inputs["Metallic"].default_value = metallic
        bsdf.inputs["Roughness"].default_value = roughness
        if em_col is not None and em_str > 0.0:
            bsdf.inputs["Emission Color"].default_value = em_col
            bsdf.inputs["Emission Strength"].default_value = em_str
        mats[name] = mat
    return mats


def set_smooth(obj, angle_deg=40.0):
    mesh = obj.data
    for poly in mesh.polygons:
        poly.use_smooth = True
    if hasattr(mesh, "set_sharp_from_angle"):
        mesh.set_sharp_from_angle(angle=math.radians(angle_deg))
    else:
        mesh.use_auto_smooth = True
        mesh.auto_smooth_angle = math.radians(angle_deg)


def apply_modifiers_and_join(objs, name):
    """Apply all modifiers on objects and join them into a single clean mesh object."""
    bpy.ops.object.select_all(action='DESELECT')
    valid = []
    for o in objs:
        if o is None or o.type != 'MESH':
            continue
        bpy.context.view_layer.objects.active = o
        o.select_set(True)
        for mod in list(o.modifiers):
            try:
                bpy.ops.object.modifier_apply(modifier=mod.name)
            except Exception:
                pass
        o.select_set(False)
        valid.append(o)

    if not valid:
        return None

    for o in valid:
        o.select_set(True)
    bpy.context.view_layer.objects.active = valid[0]
    if len(valid) > 1:
        bpy.ops.object.join()
    joined = bpy.context.view_layer.objects.active
    joined.name = name
    joined.data.name = name + "_mesh"
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    set_smooth(joined, 40.0)
    return joined


def ground_mesh_to_zero(obj):
    """Ensure the lowest vertex of the joined footwear pair sits strictly at Z = 0.000."""
    min_z = min((obj.matrix_world @ v.co).z for v in obj.data.vertices)
    if abs(min_z) > 1e-5:
        for v in obj.data.vertices:
            v.co.z -= min_z
        obj.data.update()


# =============================================================================
# PROCEDURAL SCULPTING PRIMITIVES
# =============================================================================

def superellipse_ring(center, rx, ry, segs=12, power=2.2, y_front_scale=1.0,
                      y_back_scale=1.0, tilt_x=0.0, tilt_y=0.0, rot_z=0.0,
                      x_in_scale=1.0, x_out_scale=1.0, side=1, achilles_dip=0.0):
    """Generate a 3D ring using a superellipse profile, with optional medial/lateral shaping & Achilles dip."""
    pts = []
    cx, cy, cz = center
    rot = Euler((math.radians(tilt_x), math.radians(tilt_y), math.radians(rot_z)), 'XYZ').to_matrix()
    for i in range(segs):
        a = (2.0 * math.pi * i) / segs
        ca, sa = math.cos(a), math.sin(a)
        px = math.copysign(abs(ca) ** (2.0 / power), ca) * rx
        py = math.copysign(abs(sa) ** (2.0 / power), sa) * ry
        if py > 0:
            py *= y_front_scale
        else:
            py *= y_back_scale
        # side=+1 -> +X is outer (lateral), -X is inner (medial)
        if px * side > 0:
            px *= x_out_scale
        else:
            px *= x_in_scale
        dz = 0.0
        if achilles_dip != 0.0 and sa < 0.0:
            dz = -achilles_dip * ((-sa) ** 1.4)
        v = rot @ Vector((px, py, dz))
        pts.append(Vector((cx + v.x, cy + v.y, cz + v.z)))
    return pts


def shoe_footprint_ring(cx, z, rx_heel, rx_toe, y_back, y_front, segs=12,
                        power=2.4, arch_pinch=0.08, side=1, toe_round=0.92,
                        tilt_x=0.0):
    """
    Generate an anatomical stylized shoe/boot horizontal cross-section ring!
    - Wider rounded forefoot, sleeker heel, subtle medial arch pinch.
    - Mirrored properly for side=-1 (left) and side=+1 (right).
    """
    pts = []
    y_mid = 0.5 * (y_back + y_front)
    ry = 0.5 * (y_front - y_back)
    rot = Euler((math.radians(tilt_x), 0.0, 0.0), 'XYZ').to_matrix()

    for i in range(segs):
        a = (2.0 * math.pi * i) / segs
        ca, sa = math.cos(a), math.sin(a)
        # Parameter t_y from 0 (heel) to 1 (toe)
        py_norm = math.copysign(abs(sa) ** (2.0 / power), sa)
        t_y = 0.5 * (py_norm + 1.0)
        # Smooth width interpolation from heel to forefoot, then round at toe
        rx_here = rx_heel * (1.0 - t_y) + rx_toe * t_y
        if t_y > 0.72:
            # Slight toe taper for sneaker shape
            toe_t = (t_y - 0.72) / 0.28
            rx_here *= (1.0 - (1.0 - toe_round) * (toe_t ** 1.6))

        px = math.copysign(abs(ca) ** (2.0 / power), ca) * rx_here
        py = py_norm * ry

        # Subtle medial arch pinch around mid-foot (t_y ~ 0.35-0.55)
        is_medial = (px * side) < 0
        if is_medial and 0.18 < t_y < 0.65:
            arch_w = math.sin(((t_y - 0.18) / 0.47) * math.pi)
            px *= (1.0 - arch_pinch * arch_w)

        v = rot @ Vector((px, py, 0.0))
        pts.append(Vector((cx + v.x, y_mid + v.y, z + v.z)))
    return pts


def make_loft(name, rings, mat, cap_start=True, cap_end=True, subsurf=0,
              bevel_width=0.0, smooth_angle=40.0):
    """Build a clean quad-topology mesh from a sequence of 3D rings."""
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(mat)

    bm = bmesh.new()
    bm_rings = []
    for ring in rings:
        bm_rings.append([bm.verts.new(p) for p in ring])

    segs = len(bm_rings[0])
    for r_idx in range(len(bm_rings) - 1):
        r0 = bm_rings[r_idx]
        r1 = bm_rings[r_idx + 1]
        for i in range(segs):
            ni = (i + 1) % segs
            bm.faces.new((r0[i], r0[ni], r1[ni], r1[i]))

    if cap_start:
        c0 = sum((v.co for v in bm_rings[0]), Vector()) / segs
        vc0 = bm.verts.new(c0)
        for i in range(segs):
            ni = (i + 1) % segs
            bm.faces.new((bm_rings[0][ni], bm_rings[0][i], vc0))

    if cap_end:
        c1 = sum((v.co for v in bm_rings[-1]), Vector()) / segs
        vc1 = bm.verts.new(c1)
        for i in range(segs):
            ni = (i + 1) % segs
            bm.faces.new((bm_rings[-1][i], bm_rings[-1][ni], vc1))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()

    if bevel_width > 0.0:
        bev = obj.modifiers.new("Bevel", 'BEVEL')
        bev.width = bevel_width
        bev.segments = 1
        bev.limit_method = 'ANGLE'
        bev.angle_limit = math.radians(34.0)

    if subsurf > 0:
        sub = obj.modifiers.new("Subsurf", 'SUBSURF')
        sub.levels = subsurf
        sub.render_levels = subsurf

    set_smooth(obj, smooth_angle)
    return obj


def make_bevel_box(name, center, size, mat, rot=(0, 0, 0), bevel=0.008,
                   bevel_segs=1, taper_top=(1.0, 1.0), taper_y=(1.0, 1.0)):
    """Create a beveled, optionally tapered stylized box/panel."""
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(mat)

    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    sx, sy, sz = size
    tx, ty = taper_top
    fx, fz = taper_y
    for v in bm.verts:
        x = v.co.x * sx
        y = v.co.y * sy
        z = v.co.z * sz
        if v.co.z > 0:
            x *= tx
            y *= ty
        if v.co.y > 0:
            x *= fx
            z *= fz
        v.co = Vector((x, y, z))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()

    obj.location = Vector(center)
    obj.rotation_euler = Euler(tuple(math.radians(a) for a in rot), 'XYZ')

    if bevel > 0.0:
        bev = obj.modifiers.new("Bevel", 'BEVEL')
        bev.width = bevel
        bev.segments = bevel_segs
        bev.harden_normals = False

    set_smooth(obj, 38.0)
    return obj


def make_cylinder(name, center, radius_bot, radius_top, height, mat,
                  segs=12, rot=(0, 0, 0), bevel=0.0):
    """Create a clean beveled cylinder/disc/dial."""
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(mat)

    bm = bmesh.new()
    bmesh.ops.create_cone(
        bm,
        cap_ends=True,
        cap_tris=False,
        segments=segs,
        radius1=radius_bot,
        radius2=radius_top,
        depth=height,
    )
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()

    obj.location = Vector(center)
    obj.rotation_euler = Euler(tuple(math.radians(a) for a in rot), 'XYZ')

    if bevel > 0.0:
        bev = obj.modifiers.new("Bevel", 'BEVEL')
        bev.width = bevel
        bev.segments = 1
        bev.limit_method = 'ANGLE'
        bev.angle_limit = math.radians(35.0)

    set_smooth(obj, 40.0)
    return obj


def make_tube(name, points, radii, mat, segs=6, cap_start=True, cap_end=True,
              power=2.0):
    """Sweep a circular/squircle cross-section along a 3D polyline."""
    pts = [Vector(p) for p in points]
    rings = []
    n = len(pts)

    u = None
    for i in range(n):
        if i == 0:
            t = (pts[1] - pts[0]).normalized()
        elif i == n - 1:
            t = (pts[-1] - pts[-2]).normalized()
        else:
            t = (pts[i + 1] - pts[i - 1]).normalized()

        if u is None:
            ref = Vector((0, 0, 1)) if abs(t.z) < 0.90 else Vector((1, 0, 0))
            u = ref.cross(t).normalized()
        else:
            u_proj = u - t * u.dot(t)
            if u_proj.length < 1e-6:
                ref = Vector((0, 0, 1)) if abs(t.z) < 0.90 else Vector((1, 0, 0))
                u = ref.cross(t).normalized()
            else:
                u = u_proj.normalized()
        v = t.cross(u).normalized()

        r = radii[i] if isinstance(radii, (list, tuple)) else radii
        rx, ry = r if isinstance(r, (list, tuple)) else (r, r)

        ring = []
        for s in range(segs):
            a = (2.0 * math.pi * s) / segs
            ca, sa = math.cos(a), math.sin(a)
            px = math.copysign(abs(ca) ** (2.0 / power), ca) * rx
            py = math.copysign(abs(sa) ** (2.0 / power), sa) * ry
            ring.append(pts[i] + u * px + v * py)
        rings.append(ring)

    return make_loft(name, rings, mat, cap_start=cap_start, cap_end=cap_end)


def make_wedge_fin(name, verts_2d_yz, thickness_x, cx, mat, taper_tip=0.25):
    """Build a sculpted fin / shark tooth / claw wedge extruded in X from a 2D (y, z) profile."""
    # verts_2d_yz: list of (y, z) around perimeter in CCW order
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(mat)

    bm = bmesh.new()
    n = len(verts_2d_yz)
    z_min = min(p[1] for p in verts_2d_yz)
    z_max = max(p[1] for p in verts_2d_yz)
    z_span = max(z_max - z_min, 1e-4)

    left_v = []
    right_v = []
    for y, z in verts_2d_yz:
        t = (z - z_min) / z_span
        hx = 0.5 * thickness_x * (1.0 - (1.0 - taper_tip) * t)
        left_v.append(bm.verts.new((cx - hx, y, z)))
        right_v.append(bm.verts.new((cx + hx, y, z)))

    bm.faces.new(left_v)
    bm.faces.new(list(reversed(right_v)))
    for i in range(n):
        ni = (i + 1) % n
        bm.faces.new((left_v[i], right_v[i], right_v[ni], left_v[ni]))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    set_smooth(obj, 36.0)
    return obj


def make_ankle_plug(cx, mat, z_bot=0.10, z_top=ANKLE_PLUG_Z, r=ANKLE_PLUG_R, segs=10):
    """Shared anatomical inner ankle plug so ANY modular bottoms (Y=0.18) connects with ZERO gap."""
    rings = [
        superellipse_ring((cx, -0.012, z_bot), r * 0.96, r * 1.00, segs=segs, power=2.0),
        superellipse_ring((cx, -0.012, 0.5 * (z_bot + z_top)), r, r * 1.02, segs=segs, power=2.0),
        superellipse_ring((cx, -0.012, z_top), r * 0.98, r * 1.00, segs=segs, power=2.0),
    ]
    return make_loft("ankle_plug", rings, mat, cap_start=False, cap_end=True)


def make_laces(cx, y_start, y_end, z_start, z_end, half_w_start, half_w_end,
               count, radius, mat, arch_z=0.008):
    """Build crisp criss-cross shoe laces across the vamp/instep."""
    parts = []
    for i in range(count):
        t0 = i / max(count, 1)
        t1 = (i + 0.72) / max(count, 1)
        y0 = y_start + (y_end - y_start) * t0
        y1 = y_start + (y_end - y_start) * t1
        z0 = z_start + (z_end - z_start) * t0
        z1 = z_start + (z_end - z_start) * t1
        w0 = half_w_start + (half_w_end - half_w_start) * t0
        w1 = half_w_start + (half_w_end - half_w_start) * t1
        ym = 0.5 * (y0 + y1)
        zm = 0.5 * (z0 + z1) + arch_z
        # Diagonal A
        pts_a = [(cx - w0, y0, z0), (cx, ym, zm), (cx + w1, y1, z1)]
        parts.append(make_tube(f"lace_a_{i}", pts_a, radius, mat, segs=5))
        # Diagonal B
        pts_b = [(cx + w0, y0, z0), (cx, ym, zm + 0.002), (cx - w1, y1, z1)]
        parts.append(make_tube(f"lace_b_{i}", pts_b, radius, mat, segs=5))
    return parts


def make_sphere(name, center, radii, mat, segs=8, rings_cnt=6, rot=(0, 0, 0)):
    """Create a smooth sculpted ellipsoid."""
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(mat)

    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=segs, v_segments=rings_cnt, radius=1.0)
    rx, ry, rz = radii if isinstance(radii, (list, tuple)) else (radii, radii, radii)
    for v in bm.verts:
        v.co.x *= rx
        v.co.y *= ry
        v.co.z *= rz
    bm.to_mesh(mesh)
    bm.free()

    obj.location = Vector(center)
    obj.rotation_euler = Euler(tuple(math.radians(a) for a in rot), 'XYZ')
    set_smooth(obj, 48.0)
    return obj


def make_chunky_fur_clump(name, base_pos, tip_pos, width, depth, mat):
    """Build a chunky, rounded, overlapping sculpted fur tuft (6-sided plump lobe, NOT paper-thin shards)."""
    b = Vector(base_pos)
    t = Vector(tip_pos)
    d = t - b
    length = d.length
    if length < 1e-4:
        return None
    fwd = d.normalized()
    ref = Vector((0, 0, 1)) if abs(fwd.z) < 0.85 else Vector((1, 0, 0))
    right = ref.cross(fwd).normalized()
    out = fwd.cross(right).normalized()

    mid = b + d * 0.48 + out * (depth * 0.42)
    tip_r = b + d * 0.96 + out * (depth * 0.08)

    def lobe_ring(c, rw, rd):
        pts = []
        for s in range(5):
            a = (2.0 * math.pi * s) / 5.0
            ca, sa = math.cos(a), math.sin(a)
            pts.append(c + right * (ca * rw) + out * (sa * rd))
        return pts

    rings = [
        lobe_ring(b, width * 0.48, depth * 0.42),
        lobe_ring(mid, width * 0.56, depth * 0.50),
        lobe_ring(tip_r, width * 0.22, depth * 0.20),
    ]
    return make_loft(name, rings, mat, cap_start=True, cap_end=True, smooth_angle=58.0)


def make_tread_details(prefix, cx, side, rx_heel, rx_toe, y_back, y_front,
                       mat_tread, mat_bumper=None, lug_h=0.011,
                       toe_bumper=True, heel_bumper=True, lug_ys=None):
    """Add chunky stylized tread lugs along bottom/sides + rubber toe & heel bumpers."""
    parts = []
    if mat_bumper is None:
        mat_bumper = mat_tread
    if lug_ys is None:
        lug_ys = (
            y_back + (y_front - y_back) * 0.14,
            y_back + (y_front - y_back) * 0.38,
            y_back + (y_front - y_back) * 0.64,
            y_back + (y_front - y_back) * 0.86,
        )
    for idx, ly in enumerate(lug_ys):
        t_y = max(0.0, min(1.0, (ly - y_back) / max(y_front - y_back, 1e-4)))
        rx_here = rx_heel * (1.0 - t_y) + rx_toe * t_y
        # Chunky cross-sole lug protruding subtly on both sides and grounded at Z=0.000
        parts.append(make_bevel_box(
            f"{prefix}_lug_{idx}", (cx, ly, lug_h * 0.5),
            (rx_here * 2.08, 0.020, lug_h),
            mat_tread, bevel=0.0, taper_top=(1.03, 0.92)
        ))
    if toe_bumper:
        parts.append(make_bevel_box(
            f"{prefix}_toe_bump", (cx, y_front + 0.002, 0.022),
            (rx_toe * 1.18, 0.018, 0.028),
            mat_bumper, rot=(-16.0, 0.0, 0.0), bevel=0.004, taper_top=(0.82, 0.78)
        ))
    if heel_bumper:
        parts.append(make_bevel_box(
            f"{prefix}_heel_bump", (cx, y_back - 0.002, 0.024),
            (rx_heel * 1.24, 0.016, 0.032),
            mat_bumper, rot=(12.0, 0.0, 0.0), bevel=0.004, taper_top=(0.90, 0.82)
        ))
    return parts


def make_curved_strap(name, cx, cy, z_bot, z_top, rx, ry, mat, tilt_x=0.0, segs=12, power=2.2):
    """Build a snug, curved lofted ankle/cuff strap that hugs the boot collar with zero box overhang."""
    rings = [
        superellipse_ring((cx, cy, z_bot), rx * 0.97, ry * 0.97, segs=segs, power=power, tilt_x=tilt_x),
        superellipse_ring((cx, cy, z_bot + 0.003), rx, ry, segs=segs, power=power, tilt_x=tilt_x),
        superellipse_ring((cx, cy, z_top - 0.003), rx, ry, segs=segs, power=power, tilt_x=tilt_x),
        superellipse_ring((cx, cy, z_top), rx * 0.97, ry * 0.97, segs=segs, power=power, tilt_x=tilt_x),
    ]
    return make_loft(name, rings, mat, cap_start=False, cap_end=False)


def make_flush_heel_wrap(name, cx, cy, z_bot, z_top, rx_bot, ry_bot, rx_top, ry_top,
                         mat, arc_deg=156.0, thickness=0.010, segs=8):
    """Build a flush curved heel counter / stabilizer wrap seated snugly against the rear heel."""
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(mat)

    bm = bmesh.new()
    half_arc = math.radians(arc_deg * 0.5)
    c_ang = math.pi  # rear (-Y)

    outer_top, outer_bot, inner_top, inner_bot = [], [], [], []
    for i in range(segs + 1):
        t = i / float(segs)
        ang = c_ang - half_arc + t * (2.0 * half_arc)
        sa, ca = math.sin(ang), math.cos(ang)
        # Taper height slightly toward front edges for organic sneaker wing-tab silhouette
        edge_fac = 1.0 - 0.30 * (abs(t - 0.5) * 2.0) ** 2
        zt_here = z_bot + (z_top - z_bot) * edge_fac

        po_t = Vector((cx + sa * rx_top, cy + ca * ry_top, zt_here))
        po_b = Vector((cx + sa * rx_bot, cy + ca * ry_bot, z_bot))
        pi_t = Vector((cx + sa * (rx_top - thickness), cy + ca * (ry_top - thickness), zt_here))
        pi_b = Vector((cx + sa * (rx_bot - thickness), cy + ca * (ry_bot - thickness), z_bot))

        outer_top.append(bm.verts.new(po_t))
        outer_bot.append(bm.verts.new(po_b))
        inner_top.append(bm.verts.new(pi_t))
        inner_bot.append(bm.verts.new(pi_b))

    for i in range(segs):
        bm.faces.new((outer_bot[i], outer_bot[i + 1], outer_top[i + 1], outer_top[i]))
        bm.faces.new((inner_top[i], inner_top[i + 1], inner_bot[i + 1], inner_bot[i]))
        bm.faces.new((outer_top[i], outer_top[i + 1], inner_top[i + 1], inner_top[i]))
        bm.faces.new((inner_bot[i], inner_bot[i + 1], outer_bot[i + 1], outer_bot[i]))

    bm.faces.new((inner_bot[0], outer_bot[0], outer_top[0], inner_top[0]))
    bm.faces.new((outer_bot[-1], inner_bot[-1], inner_top[-1], outer_top[-1]))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    set_smooth(obj, 42.0)
    return obj


def make_lace_eyelets(cx, y_start, y_end, z_start, z_end, half_w_start, half_w_end, count, mat):
    """Add crisp metallic lace eyelets along both sides of the sneaker eyestay."""
    parts = []
    for i in range(count):
        t = i / max(count - 1, 1)
        y = y_start + (y_end - y_start) * t
        z = z_start + (z_end - z_start) * t
        w = half_w_start + (half_w_end - half_w_start) * t
        for fl in (-1, 1):
            parts.append(make_cylinder(
                f"eyelet_{i}_{fl}", (cx + fl * w, y, z),
                0.0055, 0.0055, 0.005, mat, segs=6, rot=(0.0, fl * 70.0, 0.0)
            ))
    return parts


# =============================================================================
# 1. PRO SNOWBOARD BOOTS (feet_snow_boots)
# =============================================================================

def build_snow_boots(mats):
    parts = []
    for side in (-1, 1):
        cx = side * FOOT_X

        # Shared inner ankle plug
        parts.append(make_ankle_plug(cx, mats["mat_dark"], z_bot=0.14, z_top=ANKLE_PLUG_Z))

        # Sculpted lugged tread outsole (Z = 0.004 - 0.022) + chunky tread lugs & toe/heel bumpers
        sole_rings = [
            shoe_footprint_ring(cx, 0.004, 0.056, 0.064, -0.104, 0.172, segs=10, power=2.5, arch_pinch=0.04, side=side),
            shoe_footprint_ring(cx, 0.022, 0.060, 0.068, -0.108, 0.178, segs=10, power=2.5, arch_pinch=0.04, side=side),
        ]
        parts.append(make_loft("snow_outsole", sole_rings, mats["mat_dark"]))
        parts.extend(make_tread_details(
            "snow", cx, side, 0.058, 0.066, -0.106, 0.176,
            mats["mat_dark"], mats["mat_dark"], lug_h=0.012
        ))

        # Distinct beveled cushioned white midsole (Z = 0.020 - 0.050)
        mid_rings = [
            shoe_footprint_ring(cx, 0.020, 0.058, 0.066, -0.105, 0.175, segs=10, power=2.5, arch_pinch=0.05, side=side),
            shoe_footprint_ring(cx, 0.028, 0.061, 0.069, -0.108, 0.178, segs=10, power=2.5, arch_pinch=0.05, side=side),
            shoe_footprint_ring(cx, 0.046, 0.060, 0.068, -0.106, 0.174, segs=10, power=2.4, arch_pinch=0.05, side=side),
            shoe_footprint_ring(cx, 0.050, 0.056, 0.064, -0.102, 0.170, segs=10, power=2.4, arch_pinch=0.05, side=side),
        ]
        parts.append(make_loft("snow_midsole", mid_rings, mats["mat_white"]))

        # Orange heel shock-pod insert in midsole
        parts.append(make_bevel_box(
            "snow_heel_pod", (cx, -0.062, 0.036), (0.122, 0.052, 0.016),
            mats["mat_accent"], bevel=0.003
        ))

        # Sculpted main snowboard boot shell (Z = 0.046 - 0.272)
        boot_rings = [
            shoe_footprint_ring(cx, 0.046, 0.056, 0.064, -0.100, 0.168, segs=10, power=2.4, arch_pinch=0.05, side=side),
            shoe_footprint_ring(cx, 0.095, 0.058, 0.062, -0.096, 0.152, segs=10, power=2.3, arch_pinch=0.04, side=side),
            shoe_footprint_ring(cx, 0.140, 0.060, 0.056, -0.090, 0.095, segs=10, power=2.2, arch_pinch=0.02, side=side),
            superellipse_ring((cx, -0.008, 0.195), 0.068, 0.076, segs=10, power=2.2, tilt_x=6.0),
            superellipse_ring((cx, 0.000, 0.255), 0.072, 0.078, segs=10, power=2.2, tilt_x=8.0),
            superellipse_ring((cx, 0.002, 0.270), 0.066, 0.072, segs=10, power=2.2, tilt_x=8.0),
        ]
        parts.append(make_loft("snow_shell", boot_rings, mats["mat_secondary"]))

        # Armored matte-black rubber toe cap
        toe_rings = [
            shoe_footprint_ring(cx, 0.046, 0.054, 0.067, 0.060, 0.175, segs=10, power=2.2, arch_pinch=0.0, side=side),
            shoe_footprint_ring(cx, 0.088, 0.052, 0.060, 0.072, 0.160, segs=10, power=2.1, arch_pinch=0.0, side=side),
            shoe_footprint_ring(cx, 0.112, 0.044, 0.045, 0.088, 0.132, segs=10, power=2.0, arch_pinch=0.0, side=side),
        ]
        parts.append(make_loft("snow_toecap", toe_rings, mats["mat_dark"]))

        # Padded forward-leaning tongue (mat_secondary)
        tongue_rings = [
            superellipse_ring((cx, 0.078, 0.112), 0.042, 0.024, segs=8, power=2.2, tilt_x=-38.0),
            superellipse_ring((cx, 0.056, 0.178), 0.046, 0.022, segs=8, power=2.2, tilt_x=-14.0),
            superellipse_ring((cx, 0.064, 0.248), 0.048, 0.020, segs=8, power=2.2, tilt_x=-6.0),
            superellipse_ring((cx, 0.062, 0.280), 0.042, 0.015, segs=8, power=2.2, tilt_x=-4.0),
        ]
        parts.append(make_loft("snow_tongue", tongue_rings, mats["mat_secondary"]))

        # Rolled orange cuff collar trim
        cuff_rings = [
            superellipse_ring((cx, -0.002, 0.246), 0.075, 0.081, segs=10, power=2.2, tilt_x=8.0),
            superellipse_ring((cx, 0.002, 0.266), 0.076, 0.082, segs=10, power=2.2, tilt_x=8.0),
            superellipse_ring((cx, 0.003, 0.276), 0.069, 0.074, segs=10, power=2.2, tilt_x=8.0),
        ]
        parts.append(make_loft("snow_cuff", cuff_rings, mats["mat_primary"]))

        # Snug curved top power-strap hugging the cuff + lateral metallic side buckle clasp (NO floating box!)
        parts.append(make_curved_strap(
            "snow_strap_high", cx, -0.003, 0.214, 0.240, 0.076, 0.083,
            mats["mat_accent"], tilt_x=7.0, segs=10, power=2.2
        ))
        parts.append(make_bevel_box(
            "snow_buckle_top", (cx + side * 0.077, 0.024, 0.227), (0.014, 0.036, 0.026),
            mats["mat_metal"], rot=(7.0, 0.0, side * -12.0), bevel=0.002
        ))

        # 2 Lower Metallic Ratchet Buckles + flush curved instep straps across the instep!
        for r_idx, (rz, ry, rx_s, ry_s, tilt) in enumerate((
            (0.152, 0.026, 0.067, 0.068, -18.0),
            (0.114, 0.056, 0.065, 0.058, -32.0),
        )):
            parts.append(make_curved_strap(
                f"snow_instep_strap_{r_idx}", cx, ry, rz - 0.010, rz + 0.010, rx_s, ry_s,
                mats["mat_secondary"], tilt_x=tilt, segs=10, power=2.2
            ))
            # Metallic ratchet buckle clasp across front-lateral instep
            parts.append(make_bevel_box(
                f"snow_ratchet_clasp_{r_idx}", (cx + side * 0.044, ry + ry_s * 0.78, rz + 0.004),
                (0.036, 0.016, 0.022), mats["mat_metal"], rot=(tilt, 0.0, side * -28.0), bevel=0.002
            ))
            # Dark ratchet ladder tongue
            parts.append(make_bevel_box(
                f"snow_ratchet_tongue_{r_idx}", (cx, ry + ry_s * 0.96, rz + 0.003),
                (0.054, 0.010, 0.012), mats["mat_dark"], rot=(tilt, 0.0, 0.0), bevel=0.0
            ))

        for fl in (-1, 1):
            parts.append(make_bevel_box(f"snow_heel_guard_{fl}", (cx + fl * 0.063, -0.059, 0.086),
                (0.021, 0.065, 0.071), mats["mat_primary"], rot=(15, 0, 0), bevel=0.006))

        # Signature BOA Dial on outer lateral ankle!
        boa_x = cx + side * 0.070
        parts.append(make_cylinder(
            "snow_boa_base", (boa_x, -0.012, 0.178), 0.022, 0.020, 0.012,
            mats["mat_dark"], segs=10, rot=(0.0, side * 90.0, 0.0)
        ))
        parts.append(make_cylinder(
            "snow_boa_dial", (boa_x + side * 0.007, -0.012, 0.178), 0.017, 0.015, 0.010,
            mats["mat_metal"], segs=8, rot=(0.0, side * 90.0, 0.0)
        ))
        parts.append(make_cylinder(
            "snow_boa_cap", (boa_x + side * 0.012, -0.012, 0.178), 0.008, 0.008, 0.005,
            mats["mat_emissive"], segs=6, rot=(0.0, side * 90.0, 0.0)
        ))

        # Flush curved heel counter armor wrap
        parts.append(make_flush_heel_wrap(
            "snow_heel_guard", cx, -0.004, 0.050, 0.132,
            0.060, 0.098, 0.062, 0.094, mats["mat_dark"], arc_deg=148.0, thickness=0.009, segs=8
        ))

    return parts


# =============================================================================
# 2. CHUNKY SKATE KICKS (feet_skate_kicks)
# =============================================================================

def build_skate_kicks(mats):
    parts = []
    for side in (-1, 1):
        cx = side * FOOT_X

        # Shared inner ankle plug (tucked cleanly inside tapered crew sock)
        parts.append(make_ankle_plug(cx, mats["mat_dark"], z_bot=0.11, z_top=ANKLE_PLUG_Z, r=0.053))

        # Chunky treaded skate waffle outsole (Z = 0.004 - 0.016) + lugs & rubber toe/heel bumpers
        outsole_rings = [
            shoe_footprint_ring(cx, 0.004, 0.054, 0.064, -0.102, 0.174, segs=10, power=2.5, arch_pinch=0.05, side=side),
            shoe_footprint_ring(cx, 0.016, 0.056, 0.066, -0.104, 0.178, segs=10, power=2.5, arch_pinch=0.05, side=side),
        ]
        parts.append(make_loft("skate_outsole", outsole_rings, mats["mat_dark"]))
        parts.extend(make_tread_details(
            "skate", cx, side, 0.056, 0.066, -0.104, 0.178,
            mats["mat_dark"], mats["mat_white"], lug_h=0.010
        ))

        # Distinct beveled white vulcanized foxing midsole (Z = 0.014 - 0.048)
        fox_rings = [
            shoe_footprint_ring(cx, 0.014, 0.055, 0.065, -0.103, 0.177, segs=10, power=2.5, arch_pinch=0.05, side=side),
            shoe_footprint_ring(cx, 0.022, 0.058, 0.068, -0.106, 0.181, segs=10, power=2.5, arch_pinch=0.05, side=side),
            shoe_footprint_ring(cx, 0.044, 0.058, 0.068, -0.105, 0.180, segs=10, power=2.5, arch_pinch=0.05, side=side),
            shoe_footprint_ring(cx, 0.048, 0.054, 0.064, -0.100, 0.176, segs=10, power=2.5, arch_pinch=0.05, side=side),
        ]
        parts.append(make_loft("skate_foxing", fox_rings, mats["mat_white"]))

        # Crisp black foxing pinstripe band
        stripe_rings = [
            shoe_footprint_ring(cx, 0.036, 0.0595, 0.0695, -0.1065, 0.182, segs=10, power=2.5, arch_pinch=0.05, side=side),
            shoe_footprint_ring(cx, 0.042, 0.0595, 0.0695, -0.1065, 0.182, segs=10, power=2.5, arch_pinch=0.05, side=side),
        ]
        parts.append(make_loft("skate_fox_stripe", stripe_rings, mats["mat_dark"], cap_start=False, cap_end=False))

        # Chunky suede skate upper with sculpted Achilles dip at back cuff! (Z = 0.044 - 0.148)
        upper_rings = [
            shoe_footprint_ring(cx, 0.044, 0.054, 0.063, -0.098, 0.172, segs=10, power=2.4, arch_pinch=0.06, side=side),
            shoe_footprint_ring(cx, 0.082, 0.055, 0.060, -0.094, 0.158, segs=10, power=2.3, arch_pinch=0.06, side=side),
            shoe_footprint_ring(cx, 0.114, 0.056, 0.052, -0.090, 0.116, segs=10, power=2.2, arch_pinch=0.04, side=side),
            superellipse_ring((cx, -0.012, 0.148), 0.061, 0.071, segs=10, power=2.2, tilt_x=-6.0, achilles_dip=0.022),
        ]
        parts.append(make_loft("skate_upper", upper_rings, mats["mat_primary"]))

        # Flush curved heel counter panel seated snugly against rear heel
        parts.append(make_flush_heel_wrap(
            "skate_heel_counter", cx, -0.006, 0.048, 0.114,
            0.058, 0.094, 0.059, 0.090, mats["mat_secondary"], arc_deg=152.0, thickness=0.008, segs=8
        ))

        # Toe-box suede mudguard overlay (mat_secondary)
        toe_rings = [
            shoe_footprint_ring(cx, 0.045, 0.052, 0.065, 0.070, 0.174, segs=10, power=2.3, arch_pinch=0.0, side=side),
            shoe_footprint_ring(cx, 0.076, 0.050, 0.061, 0.080, 0.163, segs=10, power=2.2, arch_pinch=0.0, side=side),
        ]
        parts.append(make_loft("skate_toe_overlay", toe_rings, mats["mat_white"], cap_start=False, cap_end=True))

        # Sculpted puffed street-skate tongue rising proudly ABOVE the collar!
        tongue_rings = [
            superellipse_ring((cx, 0.088, 0.092), 0.044, 0.022, segs=8, power=2.0, tilt_x=-48.0),
            superellipse_ring((cx, 0.058, 0.136), 0.050, 0.026, segs=8, power=2.0, tilt_x=-28.0),
            superellipse_ring((cx, 0.048, 0.176), 0.052, 0.026, segs=8, power=2.0, tilt_x=-14.0),
            superellipse_ring((cx, 0.046, 0.196), 0.044, 0.018, segs=8, power=2.0, tilt_x=-10.0),
        ]
        parts.append(make_loft("skate_puffed_tongue", tongue_rings, mats["mat_white"]))

        # Tongue woven logo tag (gold accent)
        parts.append(make_bevel_box(
            "skate_tongue_tag", (cx, 0.070, 0.174), (0.044, 0.012, 0.024),
            mats["mat_accent"], rot=(-16.0, 0.0, 0.0), bevel=0.002
        ))

        # Puffy padded ankle collar with pronounced Achilles dip at the back cuff!
        collar_rings = [
            superellipse_ring((cx, -0.016, 0.132), 0.065, 0.076, segs=10, power=2.2, tilt_x=-6.0, achilles_dip=0.020),
            superellipse_ring((cx, -0.016, 0.152), 0.068, 0.078, segs=10, power=2.2, tilt_x=-6.0, achilles_dip=0.022),
            superellipse_ring((cx, -0.014, 0.162), 0.060, 0.070, segs=10, power=2.2, tilt_x=-6.0, achilles_dip=0.022),
        ]
        parts.append(make_loft("skate_padded_collar", collar_rings, mats["mat_secondary"]))

        # Iconic sweeping white side-stripe wave seated flush on BOTH lateral & medial flanks!
        for fl in (-1, 1):
            wave_pts = [
                (cx + fl * 0.055, -0.074, 0.096),
                (cx + fl * 0.058, -0.026, 0.082),
                (cx + fl * 0.061,  0.030, 0.068),
                (cx + fl * 0.063,  0.088, 0.074),
            ]
            parts.append(make_tube(
                f"skate_stripe_{fl}", wave_pts,
                [(0.007, 0.016), (0.007, 0.021), (0.008, 0.018), (0.005, 0.011)],
                mats["mat_white"], segs=5, power=2.6
            ))

        # Wide fat crisscross skate laces + crisp metallic eyelets!
        parts.extend(make_laces(
            cx, 0.102, 0.048, 0.092, 0.152, 0.042, 0.048, 4, 0.0052, mats["mat_white"], arch_z=0.007
        ))
        parts.extend(make_lace_eyelets(
            cx, 0.102, 0.052, 0.094, 0.152, 0.044, 0.050, 4, mats["mat_metal"]
        ))

        # Tapered anatomical ribbed crew-sock (eliminates tin-can cylinder look!)
        sock_rings = [
            superellipse_ring((cx, -0.012, 0.135), 0.056, 0.059, segs=10, power=2.0),
            superellipse_ring((cx, -0.012, 0.192), 0.057, 0.060, segs=10, power=2.0),
            superellipse_ring((cx, -0.012, 0.246), 0.061, 0.063, segs=10, power=2.0),
        ]
        parts.append(make_loft("skate_sock", sock_rings, mats["mat_white"], cap_start=False, cap_end=True))

        # Twin varsity stripes on the crew sock
        for sz, smat in ((0.194, mats["mat_primary"]), (0.216, mats["mat_accent"])):
            sr = [
                superellipse_ring((cx, -0.012, sz - 0.006), 0.0595, 0.0625, segs=10, power=2.0),
                superellipse_ring((cx, -0.012, sz + 0.006), 0.0595, 0.0625, segs=10, power=2.0),
            ]
            parts.append(make_loft(f"skate_sock_stripe_{sz:.2f}", sr, smat, cap_start=False, cap_end=False))

    return parts


# =============================================================================
# 3. DJ MELLO LED HIGH-TOPS (feet_led_hightops)
# =============================================================================

def build_led_hightops(mats):
    parts = []
    for side in (-1, 1):
        cx = side * FOOT_X

        # Shared inner ankle plug
        parts.append(make_ankle_plug(cx, mats["mat_dark"], z_bot=0.12, z_top=ANKLE_PLUG_Z))

        # Treaded dark rubber outsole (Z = 0.004 - 0.016) + lugs & toe/heel bumpers
        out_rings = [
            shoe_footprint_ring(cx, 0.004, 0.054, 0.063, -0.102, 0.174, segs=10, power=2.4, arch_pinch=0.06, side=side),
            shoe_footprint_ring(cx, 0.016, 0.056, 0.065, -0.104, 0.178, segs=10, power=2.4, arch_pinch=0.06, side=side),
        ]
        parts.append(make_loft("led_outsole", out_rings, mats["mat_dark"]))
        parts.extend(make_tread_details(
            "led", cx, side, 0.056, 0.065, -0.104, 0.178,
            mats["mat_dark"], mats["mat_dark"], lug_h=0.010
        ))

        # GLOWING NEON LED MIDSOLE STRIP (Z = 0.016 - 0.040, recessed channel!)
        led_mid_rings = [
            shoe_footprint_ring(cx, 0.016, 0.056, 0.065, -0.104, 0.178, segs=10, power=2.4, arch_pinch=0.06, side=side),
            shoe_footprint_ring(cx, 0.040, 0.056, 0.065, -0.104, 0.178, segs=10, power=2.4, arch_pinch=0.06, side=side),
        ]
        parts.append(make_loft("led_midsole_glow", led_mid_rings, mats["mat_emissive"]))

        # Distinct beveled white midsole cap ridge above LED strip
        cap_rings = [
            shoe_footprint_ring(cx, 0.039, 0.058, 0.067, -0.106, 0.180, segs=10, power=2.4, arch_pinch=0.06, side=side),
            shoe_footprint_ring(cx, 0.049, 0.058, 0.067, -0.105, 0.179, segs=10, power=2.4, arch_pinch=0.06, side=side),
            shoe_footprint_ring(cx, 0.053, 0.055, 0.064, -0.101, 0.175, segs=10, power=2.4, arch_pinch=0.06, side=side),
        ]
        parts.append(make_loft("led_midsole_cap", cap_rings, mats["mat_white"]))

        # Sculpted white high-top sneaker upper with pronounced Achilles dip at back cuff! (Z = 0.050 - 0.258)
        up_rings = [
            shoe_footprint_ring(cx, 0.050, 0.055, 0.063, -0.098, 0.170, segs=10, power=2.4, arch_pinch=0.06, side=side),
            shoe_footprint_ring(cx, 0.090, 0.055, 0.058, -0.094, 0.152, segs=10, power=2.3, arch_pinch=0.05, side=side),
            shoe_footprint_ring(cx, 0.132, 0.056, 0.050, -0.088, 0.098, segs=10, power=2.2, arch_pinch=0.03, side=side),
            superellipse_ring((cx, -0.010, 0.195), 0.063, 0.070, segs=10, power=2.2, achilles_dip=0.012),
            superellipse_ring((cx, -0.010, 0.246), 0.065, 0.072, segs=10, power=2.2, achilles_dip=0.024),
            superellipse_ring((cx, -0.010, 0.256), 0.060, 0.067, segs=10, power=2.2, achilles_dip=0.024),
        ]
        parts.append(make_loft("led_upper", up_rings, mats["mat_secondary"]))

        # Sculpted padded high-top tongue rising proudly ABOVE the collar! (mat_dark)
        tongue_rings = [
            superellipse_ring((cx, 0.084, 0.102), 0.042, 0.018, segs=8, power=2.2, tilt_x=-42.0),
            superellipse_ring((cx, 0.054, 0.178), 0.046, 0.020, segs=8, power=2.2, tilt_x=-10.0),
            superellipse_ring((cx, 0.054, 0.256), 0.048, 0.019, segs=8, power=2.2, tilt_x=-4.0),
            superellipse_ring((cx, 0.050, 0.286), 0.040, 0.014, segs=8, power=2.2, tilt_x=-4.0),
        ]
        parts.append(make_loft("led_tongue", tongue_rings, mats["mat_dark"]))

        # GLOWING NEON LED ANKLE COLLAR RING following the sculpted Achilles dip!
        collar_led = [
            superellipse_ring((cx, -0.010, 0.246), 0.067, 0.074, segs=10, power=2.2, achilles_dip=0.024),
            superellipse_ring((cx, -0.010, 0.260), 0.068, 0.075, segs=10, power=2.2, achilles_dip=0.024),
            superellipse_ring((cx, -0.010, 0.264), 0.062, 0.069, segs=10, power=2.2, achilles_dip=0.024),
        ]
        parts.append(make_loft("led_collar_glow", collar_led, mats["mat_emissive"]))

        # Snug curved black Velcro ankle strap hugging collar + flush hot-magenta clasp (NO boxy overhang!)
        parts.append(make_curved_strap(
            "led_ankle_strap", cx, -0.008, 0.198, 0.224, 0.069, 0.076,
            mats["mat_dark"], tilt_x=0.0, segs=10, power=2.2
        ))
        parts.append(make_bevel_box(
            "led_strap_accent", (cx + side * 0.068, 0.018, 0.211), (0.012, 0.040, 0.020),
            mats["mat_accent"], bevel=0.002
        ))

        # FLUSH curved magenta heel stabilizer counter seated snugly against rear heel (NO floating wing box!)
        parts.append(make_flush_heel_wrap(
            "led_heel_accent", cx, -0.006, 0.052, 0.132,
            0.059, 0.095, 0.060, 0.090, mats["mat_accent"], arc_deg=156.0, thickness=0.009, segs=8
        ))

        # Glowing DJ Equalizer bars seated flush on outer lateral flank!
        for idx, (by, bh) in enumerate(((-0.042, 0.034), (-0.020, 0.052), (0.002, 0.040), (0.024, 0.026))):
            parts.append(make_bevel_box(
                f"led_eq_{idx}", (cx + side * 0.059, by, 0.072 + bh * 0.5),
                (0.008, 0.011, bh), mats["mat_emissive"], bevel=0.0
            ))

        # Crisp dark crisscross laces + metallic eyelets!
        parts.extend(make_laces(
            cx, 0.104, 0.056, 0.096, 0.186, 0.040, 0.044, 4, 0.0042, mats["mat_dark"], arch_z=0.006
        ))
        parts.extend(make_lace_eyelets(
            cx, 0.104, 0.058, 0.098, 0.186, 0.042, 0.046, 4, mats["mat_metal"]
        ))

    return parts


# =============================================================================
# 4. APEX SHARK STOMPERS (feet_shark_stompers)
# =============================================================================

def build_shark_stompers(mats):
    parts = []
    for side in (-1, 1):
        cx = side * FOOT_X

        # Shared inner ankle plug
        parts.append(make_ankle_plug(cx, mats["mat_secondary"], z_bot=0.12, z_top=ANKLE_PLUG_Z))

        # Aggressive stomper platform outsole (Z = 0.004 - 0.022) + chunky lugs & toe/heel bumpers
        out_rings = [
            shoe_footprint_ring(cx, 0.004, 0.058, 0.068, -0.106, 0.178, segs=10, power=2.5, arch_pinch=0.04, side=side),
            shoe_footprint_ring(cx, 0.022, 0.062, 0.072, -0.110, 0.184, segs=10, power=2.5, arch_pinch=0.04, side=side),
        ]
        parts.append(make_loft("shark_outsole", out_rings, mats["mat_dark"]))
        parts.extend(make_tread_details(
            "shark", cx, side, 0.060, 0.070, -0.108, 0.182,
            mats["mat_dark"], mats["mat_dark"], lug_h=0.012
        ))

        # Fierce crimson lower shark-jaw midsole (Z = 0.020 - 0.038)
        mid_rings = [
            shoe_footprint_ring(cx, 0.020, 0.061, 0.071, -0.108, 0.182, segs=10, power=2.5, arch_pinch=0.04, side=side),
            shoe_footprint_ring(cx, 0.036, 0.062, 0.072, -0.108, 0.182, segs=10, power=2.5, arch_pinch=0.04, side=side),
            shoe_footprint_ring(cx, 0.040, 0.056, 0.066, -0.102, 0.176, segs=10, power=2.4, arch_pinch=0.04, side=side),
        ]
        parts.append(make_loft("shark_midsole", mid_rings, mats["mat_white"]))

        # Recessed dark gum ridge channel along the midsole (teeth sit cleanly inside this dark recess!)
        gum_rings = [
            shoe_footprint_ring(cx, 0.036, 0.055, 0.065, -0.100, 0.174, segs=10, power=2.4, arch_pinch=0.04, side=side),
            shoe_footprint_ring(cx, 0.058, 0.055, 0.065, -0.100, 0.174, segs=10, power=2.4, arch_pinch=0.04, side=side),
        ]
        parts.append(make_loft("shark_gum_recess", gum_rings, mats["mat_dark"]))

        # Overhanging upper ocean-blue shark lip ridge framing top of recessed gum channel
        lip_rings = [
            shoe_footprint_ring(cx, 0.054, 0.061, 0.071, -0.105, 0.180, segs=10, power=2.4, arch_pinch=0.04, side=side),
            shoe_footprint_ring(cx, 0.062, 0.060, 0.070, -0.104, 0.178, segs=10, power=2.3, arch_pinch=0.04, side=side),
        ]
        parts.append(make_loft("shark_upper_lip", lip_rings, mats["mat_primary"]))

        # SAWTOOTH WHITE SHARK-TEETH seated cleanly INSIDE the recessed dark gum ridge!
        tooth_ys = [-0.072, -0.038, -0.004, 0.030, 0.064, 0.098, 0.130]
        for fl in (-1, 1):
            for idx, ty in enumerate(tooth_ys):
                rx_at = 0.056 + (0.066 - 0.056) * ((ty + 0.08) / 0.22)
                tx = cx + fl * (rx_at + 0.005)
                tooth_verts = [
                    (ty - 0.014, 0.057),
                    (ty + 0.014, 0.057),
                    (ty + 0.002, 0.027),
                ]
                parts.append(make_wedge_fin(
                    f"shark_tooth_{fl}_{idx}", tooth_verts, 0.011, tx, mats["mat_white"], taper_tip=0.40
                ))

        # Sculpted ocean-blue shark boot upper (Z = 0.058 - 0.264)
        up_rings = [
            shoe_footprint_ring(cx, 0.058, 0.058, 0.068, -0.102, 0.175, segs=10, power=2.3, arch_pinch=0.04, side=side),
            shoe_footprint_ring(cx, 0.100, 0.058, 0.064, -0.096, 0.160, segs=10, power=2.2, arch_pinch=0.03, side=side),
            shoe_footprint_ring(cx, 0.144, 0.060, 0.054, -0.090, 0.095, segs=10, power=2.1, arch_pinch=0.02, side=side),
            superellipse_ring((cx, -0.010, 0.205), 0.067, 0.074, segs=10, power=2.1),
            superellipse_ring((cx, -0.008, 0.258), 0.070, 0.076, segs=10, power=2.1),
        ]
        parts.append(make_loft("shark_upper", up_rings, mats["mat_primary"]))

        # Deep navy shark-belly cuff collar
        cuff_rings = [
            superellipse_ring((cx, -0.008, 0.244), 0.072, 0.078, segs=10, power=2.1),
            superellipse_ring((cx, -0.008, 0.268), 0.072, 0.078, segs=10, power=2.1),
            superellipse_ring((cx, -0.008, 0.274), 0.066, 0.072, segs=10, power=2.1),
        ]
        parts.append(make_loft("shark_cuff", cuff_rings, mats["mat_secondary"]))

        # SIGNATURE SWEPT-BACK MINI DORSAL HEEL FIN!
        fin_verts = [
            (-0.072, 0.105),
            (-0.076, 0.215),
            (-0.148, 0.258),
            (-0.128, 0.175),
            (-0.106, 0.108),
        ]
        parts.append(make_wedge_fin("shark_heel_fin", fin_verts, 0.022, cx, mats["mat_primary"], taper_tip=0.22))
        fin_trim = [
            (-0.088, 0.112),
            (-0.102, 0.180),
            (-0.144, 0.250),
            (-0.126, 0.172),
            (-0.104, 0.110),
        ]
        parts.append(make_wedge_fin("shark_fin_trim", fin_trim, 0.024, cx, mats["mat_secondary"], taper_tip=0.25))

        # 3 sculpted gill slits on lateral ankle
        for gi, gy in enumerate((-0.032, -0.010, 0.012)):
            parts.append(make_bevel_box(
                f"shark_gill_{gi}", (cx + side * 0.065, gy, 0.165),
                (0.010, 0.008, 0.052), mats["mat_dark"], rot=(12.0, 0.0, 0.0), bevel=0.0
            ))

        # GLOSSY DARK DOME SHARK EYE + CRISP WHITE SPECULAR GLINT on outer vamp!
        parts.append(make_sphere(
            "shark_eye_dome", (cx + side * 0.060, 0.074, 0.106),
            (0.011, 0.016, 0.014), mats["mat_dark"], segs=8, rings_cnt=6, rot=(-10.0, 0.0, side * -14.0)
        ))
        parts.append(make_sphere(
            "shark_eye_glint", (cx + side * 0.068, 0.080, 0.112),
            (0.0045, 0.0050, 0.0045), mats["mat_white"], segs=6, rings_cnt=4
        ))

        # Snug curved dark instep strap
        parts.append(make_curved_strap(
            "shark_strap", cx, 0.012, 0.150, 0.174, 0.066, 0.076,
            mats["mat_secondary"], tilt_x=-14.0, segs=10, power=2.2
        ))

    return parts


# =============================================================================
# 5. CYBER-DROID THRUSTER BOOTS (feet_cyber_thrusters)
# =============================================================================

def build_cyber_thrusters(mats):
    parts = []
    for side in (-1, 1):
        cx = side * FOOT_X

        # Shared inner ankle plug
        parts.append(make_ankle_plug(cx, mats["mat_dark"], z_bot=0.11, z_top=ANKLE_PLUG_Z))

        # Split-plate mechanical outsole (Z = 0.006 - 0.034) + chunky mech tread lugs & rubber bumpers
        parts.append(make_bevel_box(
            "cyber_sole_heel", (cx, -0.056, 0.020), (0.116, 0.098, 0.028),
            mats["mat_dark"], bevel=0.004
        ))
        parts.append(make_bevel_box(
            "cyber_sole_fore", (cx, 0.092, 0.019), (0.128, 0.156, 0.026),
            mats["mat_dark"], bevel=0.004, taper_y=(0.86, 0.90)
        ))
        parts.extend(make_tread_details(
            "cyber", cx, side, 0.058, 0.064, -0.104, 0.170,
            mats["mat_dark"], mats["mat_metal"], lug_h=0.010,
            lug_ys=(-0.082, -0.034, 0.052, 0.128)
        ))
        # Beveled midsole accent collar + mid-arch metal bridge bar
        parts.append(make_bevel_box(
            "cyber_sole_bridge", (cx, 0.012, 0.030), (0.096, 0.072, 0.024),
            mats["mat_metal"], bevel=0.003
        ))
        parts.append(make_bevel_box(
            "cyber_midsole_trim", (cx, 0.088, 0.036), (0.130, 0.146, 0.012),
            mats["mat_accent"], bevel=0.002, taper_y=(0.88, 0.90)
        ))

        # Inner mech boot chassis (dark gunmetal)
        chassis_rings = [
            shoe_footprint_ring(cx, 0.032, 0.052, 0.058, -0.096, 0.162, segs=10, power=3.2, arch_pinch=0.06, side=side),
            shoe_footprint_ring(cx, 0.095, 0.054, 0.054, -0.092, 0.145, segs=10, power=3.0, arch_pinch=0.04, side=side),
            superellipse_ring((cx, -0.010, 0.180), 0.062, 0.068, segs=10, power=3.0),
            superellipse_ring((cx, -0.010, 0.258), 0.064, 0.070, segs=10, power=3.0),
        ]
        parts.append(make_loft("cyber_chassis", chassis_rings, mats["mat_secondary"]))

        # BEVELED METALLIC ARMORED TOE GUARD
        parts.append(make_bevel_box(
            "cyber_toe_armor", (cx, 0.116, 0.068), (0.132, 0.124, 0.068),
            mats["mat_metal"], rot=(12.0, 0.0, 0.0), bevel=0.010, taper_top=(0.84, 0.78), taper_y=(0.80, 0.65)
        ))

        # Layered front shin greave armor plate (titanium silver)
        parts.append(make_bevel_box(
            "cyber_shin_greave", (cx, 0.048, 0.195), (0.118, 0.062, 0.158),
            mats["mat_primary"], rot=(-8.0, 0.0, 0.0), bevel=0.009, taper_top=(1.08, 0.90)
        ))
        parts.append(make_bevel_box(
            "cyber_shin_accent", (cx, 0.076, 0.215), (0.068, 0.018, 0.092),
            mats["mat_accent"], rot=(-8.0, 0.0, 0.0), bevel=0.003
        ))
        parts.append(make_bevel_box(
            "cyber_shin_glow", (cx, 0.079, 0.256), (0.088, 0.014, 0.016),
            mats["mat_emissive"], rot=(-8.0, 0.0, 0.0), bevel=0.0
        ))

        # Armored calf & ankle side plates
        for fl in (-1, 1):
            parts.append(make_bevel_box(
                f"cyber_side_plate_{fl}", (cx + fl * 0.066, -0.010, 0.165),
                (0.022, 0.104, 0.118), mats["mat_primary"], rot=(0.0, fl * -6.0, 0.0), bevel=0.005
            ))
            parts.append(make_cylinder(
                f"cyber_joint_{fl}", (cx + fl * 0.074, -0.016, 0.125),
                0.024, 0.020, 0.014, mats["mat_metal"], segs=8, rot=(0.0, fl * 90.0, 0.0)
            ))

        # SIGNATURE TWIN GLOWING HEEL THRUSTER VENTS / JET PODS!
        for fl in (-1, 1):
            tx = cx + fl * 0.036
            parts.append(make_cylinder(
                f"cyber_thruster_pod_{fl}", (tx, -0.112, 0.088),
                0.033, 0.024, 0.059, mats["mat_metal"], segs=8, rot=(58.0, 0.0, fl * -8.0)
            ))
            parts.append(make_cylinder(
                f"cyber_thruster_core_{fl}", (tx, -0.135, 0.076),
                0.024, 0.020, 0.027, mats["mat_emissive"], segs=8, rot=(58.0, 0.0, fl * -8.0)
            ))

        # Upper rear thruster intake vent
        parts.append(make_bevel_box(
            "cyber_rear_vent", (cx, -0.078, 0.205), (0.102, 0.038, 0.078),
            mats["mat_secondary"], rot=(12.0, 0.0, 0.0), bevel=0.005
        ))
        parts.append(make_bevel_box(
            "cyber_rear_glow", (cx, -0.096, 0.212), (0.072, 0.012, 0.018),
            mats["mat_emissive"], rot=(12.0, 0.0, 0.0), bevel=0.0
        ))

    return parts


# =============================================================================
# 6. 80s RETRO RUNNERS (feet_retro_runners)
# =============================================================================

def build_retro_runners(mats):
    parts = []
    for side in (-1, 1):
        cx = side * FOOT_X

        # Shared inner ankle plug (tucked cleanly inside tapered crew sock)
        parts.append(make_ankle_plug(cx, mats["mat_dark"], z_bot=0.11, z_top=ANKLE_PLUG_Z, r=0.053))

        # Waffle runner treaded outsole (Z = 0.004 - 0.016) + lugs & rubber toe/heel bumpers
        out_rings = [
            shoe_footprint_ring(cx, 0.004, 0.054, 0.062, -0.108, 0.172, segs=10, power=2.3, arch_pinch=0.08, side=side),
            shoe_footprint_ring(cx, 0.016, 0.056, 0.064, -0.112, 0.178, segs=10, power=2.3, arch_pinch=0.08, side=side),
        ]
        parts.append(make_loft("retro_outsole", out_rings, mats["mat_dark"]))
        parts.extend(make_tread_details(
            "retro", cx, side, 0.055, 0.063, -0.110, 0.176,
            mats["mat_dark"], mats["mat_dark"], lug_h=0.010
        ))

        # Sculpted chunky BEVELED LAYERED WEDGE MIDSOLE (thicker heel, dynamic forward rake!)
        mid_rings = [
            shoe_footprint_ring(cx, 0.014, 0.056, 0.063, -0.111, 0.175, segs=10, power=2.3, arch_pinch=0.07, side=side),
            shoe_footprint_ring(cx, 0.022, 0.059, 0.065, -0.114, 0.177, segs=10, power=2.3, arch_pinch=0.07, side=side),
            shoe_footprint_ring(cx, 0.042, 0.059, 0.063, -0.113, 0.173, segs=10, power=2.3, arch_pinch=0.07, side=side, tilt_x=4.0),
            shoe_footprint_ring(cx, 0.056, 0.055, 0.060, -0.103, 0.168, segs=10, power=2.3, arch_pinch=0.07, side=side, tilt_x=7.0),
        ]
        parts.append(make_loft("retro_midsole", mid_rings, mats["mat_white"]))

        # Bold 80s neon coral colorblock wedge insert in heel midsole
        parts.append(make_bevel_box(
            "retro_wedge_insert", (cx, -0.058, 0.038), (0.120, 0.084, 0.020),
            mats["mat_accent"], rot=(5.0, 0.0, 0.0), bevel=0.003
        ))

        # FLUSH curved purple TPU HEEL STABILIZER counter hugging the rear heel (NO floating box!)
        parts.append(make_flush_heel_wrap(
            "retro_heel_clip", cx, -0.006, 0.050, 0.112,
            0.058, 0.096, 0.058, 0.090, mats["mat_secondary"], arc_deg=156.0, thickness=0.009, segs=8
        ))

        # Electric teal retro runner upper with sculpted Achilles dip at back cuff! (Z = 0.048 - 0.144)
        up_rings = [
            shoe_footprint_ring(cx, 0.048, 0.054, 0.061, -0.098, 0.168, segs=10, power=2.2, arch_pinch=0.07, side=side, tilt_x=5.0),
            shoe_footprint_ring(cx, 0.084, 0.054, 0.056, -0.092, 0.150, segs=10, power=2.2, arch_pinch=0.06, side=side),
            shoe_footprint_ring(cx, 0.116, 0.054, 0.048, -0.086, 0.104, segs=10, power=2.1, arch_pinch=0.04, side=side),
            superellipse_ring((cx, -0.014, 0.144), 0.059, 0.069, segs=10, power=2.1, tilt_x=-6.0, achilles_dip=0.020),
        ]
        parts.append(make_loft("retro_upper", up_rings, mats["mat_accent"]))

        # Padded runner collar rim with Achilles dip
        collar_rings = [
            superellipse_ring((cx, -0.014, 0.132), 0.062, 0.072, segs=10, power=2.1, tilt_x=-6.0, achilles_dip=0.018),
            superellipse_ring((cx, -0.014, 0.148), 0.063, 0.073, segs=10, power=2.1, tilt_x=-6.0, achilles_dip=0.020),
            superellipse_ring((cx, -0.012, 0.156), 0.057, 0.066, segs=10, power=2.1, tilt_x=-6.0, achilles_dip=0.020),
        ]
        parts.append(make_loft("retro_collar", collar_rings, mats["mat_secondary"]))

        # Purple retro mudguard toe overlay
        toe_rings = [
            shoe_footprint_ring(cx, 0.048, 0.050, 0.063, 0.062, 0.171, segs=10, power=2.2, arch_pinch=0.0, side=side),
            shoe_footprint_ring(cx, 0.074, 0.048, 0.058, 0.074, 0.158, segs=10, power=2.2, arch_pinch=0.0, side=side),
        ]
        parts.append(make_loft("retro_toe_guard", toe_rings, mats["mat_secondary"], cap_start=False, cap_end=True))

        # 80s Chevron side stripes seated flush on both flanks (neon coral + yellow)
        for fl in (-1, 1):
            parts.append(make_bevel_box(
                f"retro_chevron_a_{fl}", (cx + fl * 0.056, 0.012, 0.088),
                (0.012, 0.066, 0.018), mats["mat_white"], rot=(28.0, 0.0, 0.0), bevel=0.0
            ))
            parts.append(make_bevel_box(
                f"retro_chevron_b_{fl}", (cx + fl * 0.056, -0.012, 0.092),
                (0.008, 0.054, 0.013), mats["mat_emissive"], rot=(28.0, 0.0, 0.0), bevel=0.0
            ))

        # Sculpted padded retro tongue rising proudly ABOVE the collar + neon badge!
        tongue_rings = [
            superellipse_ring((cx, 0.082, 0.094), 0.038, 0.018, segs=8, power=2.0, tilt_x=-44.0),
            superellipse_ring((cx, 0.052, 0.144), 0.044, 0.022, segs=8, power=2.0, tilt_x=-20.0),
            superellipse_ring((cx, 0.048, 0.186), 0.042, 0.018, segs=8, power=2.0, tilt_x=-10.0),
        ]
        parts.append(make_loft("retro_tongue", tongue_rings, mats["mat_white"]))
        parts.append(make_bevel_box(
            "retro_tongue_badge", (cx, 0.066, 0.168), (0.036, 0.010, 0.020),
            mats["mat_accent"], rot=(-14.0, 0.0, 0.0), bevel=0.002
        ))

        # Criss-cross white runner laces + metallic eyelets!
        parts.extend(make_laces(
            cx, 0.096, 0.048, 0.090, 0.146, 0.038, 0.044, 4, 0.0042, mats["mat_white"], arch_z=0.006
        ))
        parts.extend(make_lace_eyelets(
            cx, 0.096, 0.052, 0.092, 0.146, 0.040, 0.046, 4, mats["mat_metal"]
        ))

        # Tapered anatomical 80s ribbed crew-sock (eliminates tin-can cylinder look!)
        sock_rings = [
            superellipse_ring((cx, -0.012, 0.132), 0.055, 0.058, segs=10, power=2.0),
            superellipse_ring((cx, -0.012, 0.194), 0.057, 0.060, segs=10, power=2.0),
            superellipse_ring((cx, -0.012, 0.248), 0.061, 0.063, segs=10, power=2.0),
        ]
        parts.append(make_loft("retro_sock", sock_rings, mats["mat_white"], cap_start=False, cap_end=True))

        # Twin 80s neon stripes on crew sock
        for sz, smat in ((0.192, mats["mat_secondary"]), (0.214, mats["mat_accent"])):
            sr = [
                superellipse_ring((cx, -0.012, sz - 0.006), 0.0595, 0.0625, segs=10, power=2.0),
                superellipse_ring((cx, -0.012, sz + 0.006), 0.0595, 0.0625, segs=10, power=2.0),
            ]
            parts.append(make_loft(f"retro_sock_stripe_{sz:.2f}", sr, smat, cap_start=False, cap_end=False))

    return parts


# =============================================================================
# 7. ALPINE YETI MONSTER PAWS (feet_yeti_paws)
# =============================================================================

def build_yeti_paws(mats):
    parts = []
    for side in (-1, 1):
        cx = side * FOOT_X

        # Shared inner ankle plug
        parts.append(make_ankle_plug(cx, mats["mat_secondary"], z_bot=0.12, z_top=ANKLE_PLUG_Z))

        # Dark sculpted monster paw treaded sole pad (Z = 0.004 - 0.026) + chunky lugs & heel/toe bumpers
        pad_rings = [
            shoe_footprint_ring(cx, 0.004, 0.066, 0.084, -0.106, 0.168, segs=10, power=2.1, arch_pinch=0.02, side=side),
            shoe_footprint_ring(cx, 0.016, 0.072, 0.090, -0.112, 0.174, segs=10, power=2.1, arch_pinch=0.02, side=side),
            shoe_footprint_ring(cx, 0.026, 0.070, 0.088, -0.110, 0.172, segs=10, power=2.1, arch_pinch=0.02, side=side),
        ]
        parts.append(make_loft("yeti_paw_pad", pad_rings, mats["mat_dark"]))
        parts.extend(make_tread_details(
            "yeti", cx, side, 0.068, 0.086, -0.108, 0.170,
            mats["mat_dark"], mats["mat_secondary"], lug_h=0.011, toe_bumper=False, heel_bumper=True
        ))

        # Giant chunky rounded ice-blue furry paw core (Z = 0.024 - 0.258)
        paw_rings = [
            shoe_footprint_ring(cx, 0.024, 0.072, 0.092, -0.110, 0.172, segs=10, power=2.0, arch_pinch=0.0, side=side),
            shoe_footprint_ring(cx, 0.076, 0.074, 0.090, -0.108, 0.168, segs=10, power=2.0, arch_pinch=0.0, side=side),
            shoe_footprint_ring(cx, 0.126, 0.072, 0.074, -0.096, 0.118, segs=10, power=2.0, arch_pinch=0.0, side=side),
            superellipse_ring((cx, -0.010, 0.185), 0.076, 0.082, segs=10, power=2.0),
            superellipse_ring((cx, -0.010, 0.246), 0.074, 0.078, segs=10, power=2.0),
            superellipse_ring((cx, -0.010, 0.262), 0.066, 0.070, segs=10, power=2.0),
        ]
        parts.append(make_loft("yeti_paw_body", paw_rings, mats["mat_white"]))

        # Broad frost-blue claws sit under white knuckle tufts.
        claw_specs = [
            (-0.048, 0.154, -14.0, 0.024, 0.064),  # left claw
            ( 0.000, 0.166,   0.0, 0.028, 0.076),  # center big claw
            ( 0.048, 0.154,  14.0, 0.024, 0.064),  # right claw
        ]
        for idx, (dx, y0, yaw_deg, r_base, length) in enumerate(claw_specs):
            yaw = math.radians(yaw_deg)
            sx, sy = math.sin(yaw), math.cos(yaw)
            p0 = Vector((cx + dx, y0, 0.048))
            p1 = p0 + Vector((sx * length * 0.42, sy * length * 0.42,  0.005))
            p2 = p0 + Vector((sx * length * 0.78, sy * length * 0.78, -0.015))
            p3 = p0 + Vector((sx * length * 1.00, sy * length * 1.00, -0.036))
            parts.append(make_tube(
                f"yeti_claw_{idx}",
                [p0, p1, p2, p3],
                [(r_base * 0.78, r_base * 1.00), (r_base * 0.62, r_base * 0.78),
                 (r_base * 0.34, r_base * 0.42), (0.003, 0.004)],
                mats["mat_primary"], segs=7, power=2.2
            ))
            # Chunky rounded knuckle fur clump over each claw root
            parts.append(make_chunky_fur_clump(
                f"yeti_knuckle_fur_{idx}",
                (cx + dx, y0 - 0.038, 0.092),
                (cx + dx + sx * 0.014, y0 + 0.012, 0.056),
                0.054, 0.034, mats["mat_white"]
            ))

        # COHESIVE CHUNKY ROUNDED SCULPTED FUR CLUMPS cascading around ankle & paw (NO spiky ice shards!)
        # Upper plump shaggy collar ring (8 overlapping chunky rounded clumps)
        for i in range(8):
            ang = (2.0 * math.pi * i) / 8.0
            ca, sa = math.cos(ang), math.sin(ang)
            b_pos = (cx + ca * 0.068, -0.010 + sa * 0.074, 0.256)
            t_pos = (cx + ca * 0.086, -0.010 + sa * 0.090, 0.168 - (i % 2) * 0.016)
            fmat = mats["mat_white"] if (i % 2 == 0) else mats["mat_primary"]
            parts.append(make_chunky_fur_clump(f"yeti_fur_top_{i}", b_pos, t_pos, 0.068, 0.036, fmat))

        # Lower chunky rounded paw fur clumps (8 overlapping clumps)
        for i in range(8):
            ang = (2.0 * math.pi * (i + 0.5)) / 8.0
            ca, sa = math.cos(ang), math.sin(ang)
            b_pos = (cx + ca * 0.070, 0.002 + sa * 0.080, 0.162)
            t_pos = (cx + ca * 0.088, 0.002 + sa * 0.098, 0.074)
            parts.append(make_chunky_fur_clump(f"yeti_fur_low_{i}", b_pos, t_pos, 0.070, 0.034, mats["mat_primary"]))

        # Rugged curved alpine leather ankle strap seated CLEANLY OUTSIDE the fur (ZERO clipping!)
        parts.append(make_curved_strap(
            "yeti_strap", cx, -0.010, 0.210, 0.236, 0.098, 0.104,
            mats["mat_accent"], tilt_x=0.0, segs=12, power=2.0
        ))
        parts.append(make_cylinder(
            "yeti_rune_bezel", (cx + side * 0.099, 0.006, 0.223), 0.018, 0.017, 0.009,
            mats["mat_metal"], segs=8, rot=(0.0, side * 90.0, 0.0)
        ))
        parts.append(make_cylinder(
            "yeti_rune", (cx + side * 0.103, 0.006, 0.223), 0.012, 0.012, 0.006,
            mats["mat_emissive"], segs=8, rot=(0.0, side * 90.0, 0.0)
        ))

    return parts


# =============================================================================
# 8. FROST VIKING FUR BOOTS (feet_viking_boots)
# =============================================================================

def build_viking_boots(mats):
    parts = []
    for side in (-1, 1):
        cx = side * FOOT_X

        # Shared inner ankle plug
        parts.append(make_ankle_plug(cx, mats["mat_dark"], z_bot=0.12, z_top=ANKLE_PLUG_Z))

        # Heavy rugged lugged dark leather/iron outsole (Z = 0.004 - 0.026) + tread lugs & bumpers
        sole_rings = [
            shoe_footprint_ring(cx, 0.004, 0.056, 0.064, -0.104, 0.172, segs=10, power=2.2, arch_pinch=0.05, side=side),
            shoe_footprint_ring(cx, 0.026, 0.060, 0.068, -0.108, 0.178, segs=10, power=2.2, arch_pinch=0.05, side=side),
        ]
        parts.append(make_loft("viking_sole", sole_rings, mats["mat_dark"]))
        parts.extend(make_tread_details(
            "viking", cx, side, 0.058, 0.066, -0.106, 0.176,
            mats["mat_dark"], mats["mat_dark"], lug_h=0.012
        ))

        # Distinct protruding BEVELED LEATHER SOLE WELT between outsole & boot shaft (Z = 0.024 - 0.038)
        welt_rings = [
            shoe_footprint_ring(cx, 0.024, 0.062, 0.070, -0.110, 0.181, segs=10, power=2.2, arch_pinch=0.05, side=side),
            shoe_footprint_ring(cx, 0.034, 0.062, 0.070, -0.110, 0.181, segs=10, power=2.2, arch_pinch=0.05, side=side),
            shoe_footprint_ring(cx, 0.039, 0.057, 0.065, -0.103, 0.174, segs=10, power=2.1, arch_pinch=0.05, side=side),
        ]
        parts.append(make_loft("viking_sole_welt", welt_rings, mats["mat_secondary"]))

        # Rugged saddle-brown leather boot shaft with beveled/rounded toe profile (Z = 0.036 - 0.252)
        boot_rings = [
            shoe_footprint_ring(cx, 0.036, 0.056, 0.064, -0.100, 0.170, segs=10, power=2.0, arch_pinch=0.05, side=side, toe_round=0.86),
            shoe_footprint_ring(cx, 0.074, 0.056, 0.061, -0.096, 0.160, segs=10, power=2.0, arch_pinch=0.04, side=side, toe_round=0.84),
            shoe_footprint_ring(cx, 0.102, 0.056, 0.056, -0.093, 0.136, segs=10, power=2.0, arch_pinch=0.03, side=side, toe_round=0.82),
            shoe_footprint_ring(cx, 0.138, 0.058, 0.052, -0.088, 0.092, segs=10, power=2.0, arch_pinch=0.02, side=side),
            superellipse_ring((cx, -0.010, 0.195), 0.066, 0.072, segs=10, power=2.0),
            superellipse_ring((cx, -0.010, 0.252), 0.068, 0.074, segs=10, power=2.0),
        ]
        parts.append(make_loft("viking_leather", boot_rings, mats["mat_secondary"]))

        # Smoothly beveled & rounded reinforced dark leather toe cap (NO blocky toe box!)
        toe_rings = [
            shoe_footprint_ring(cx, 0.036, 0.052, 0.065, 0.074, 0.174, segs=10, power=2.0, arch_pinch=0.0, side=side, toe_round=0.84),
            shoe_footprint_ring(cx, 0.066, 0.051, 0.061, 0.080, 0.166, segs=10, power=2.0, arch_pinch=0.0, side=side, toe_round=0.82),
            shoe_footprint_ring(cx, 0.088, 0.047, 0.053, 0.088, 0.148, segs=10, power=2.0, arch_pinch=0.0, side=side, toe_round=0.80),
            shoe_footprint_ring(cx, 0.102, 0.038, 0.040, 0.098, 0.124, segs=10, power=2.0, arch_pinch=0.0, side=side, toe_round=0.78),
        ]
        parts.append(make_loft("viking_toecap", toe_rings, mats["mat_secondary"]))

        # THICK PLUMP SCULPTED FUR CUFF COLLAR (Z = 0.19 - 0.278)
        fur_core = [
            superellipse_ring((cx, -0.010, 0.194), 0.076, 0.082, segs=10, power=2.0),
            superellipse_ring((cx, -0.010, 0.236), 0.084, 0.090, segs=10, power=2.0),
            superellipse_ring((cx, -0.010, 0.270), 0.080, 0.086, segs=10, power=2.0),
            superellipse_ring((cx, -0.010, 0.278), 0.066, 0.072, segs=10, power=2.0),
        ]
        parts.append(make_loft("viking_fur_collar", fur_core, mats["mat_white"]))

        # CHUNKY, ROUNDED OVERLAPPING SCULPTED FUR TUFTS around the collar (replaces jagged paper shards!)
        for i in range(9):
            ang = (2.0 * math.pi * i) / 9.0
            ca, sa = math.cos(ang), math.sin(ang)
            b_pos = (cx + ca * 0.074, -0.010 + sa * 0.080, 0.254)
            t_pos = (cx + ca * 0.086, -0.010 + sa * 0.092, 0.172 - (i % 2) * 0.014)
            parts.append(make_chunky_fur_clump(f"viking_fur_lock_{i}", b_pos, t_pos, 0.064, 0.034, mats["mat_white"]))

        # Snug curved horizontal leather binding straps around lower shin & instep
        parts.append(make_curved_strap(
            "viking_strap_mid", cx, -0.006, 0.146, 0.168, 0.070, 0.076,
            mats["mat_dark"], tilt_x=4.0, segs=10, power=2.1
        ))
        parts.append(make_curved_strap(
            "viking_strap_low", cx, 0.030, 0.098, 0.118, 0.066, 0.064,
            mats["mat_dark"], tilt_x=-26.0, segs=10, power=2.1
        ))

        # Crisscrossed leather lacing on front vamp
        parts.extend(make_laces(
            cx, 0.094, 0.048, 0.094, 0.168, 0.051, 0.057, 3, 0.0090, mats["mat_metal"], arch_z=0.007
        ))

        # Chunky metallic bronze Viking buckles on lateral side!
        for bz, by, rot_x in ((0.157, 0.016, 4.0), (0.108, 0.044, -26.0)):
            parts.append(make_bevel_box(
                f"viking_buckle_{bz:.2f}", (cx + side * 0.068, by, bz),
                (0.014, 0.032, 0.028), mats["mat_metal"], rot=(rot_x, 0.0, 0.0), bevel=0.002
            ))
            parts.append(make_bevel_box(
                f"viking_pin_{bz:.2f}", (cx + side * 0.074, by, bz),
                (0.007, 0.020, 0.006), mats["mat_dark"], rot=(rot_x, 0.0, 0.0), bevel=0.0
            ))

        # Frost-rune metal medallion on front ankle strap
        parts.append(make_cylinder(
            "viking_medallion", (cx, 0.068, 0.160), 0.017, 0.015, 0.009,
            mats["mat_metal"], segs=8, rot=(86.0, 0.0, 0.0)
        ))
        parts.append(make_cylinder(
            "viking_rune_glow", (cx, 0.072, 0.160), 0.009, 0.009, 0.005,
            mats["mat_emissive"], segs=6, rot=(86.0, 0.0, 0.0)
        ))

    return parts


# =============================================================================
# 9. CYBER-SAMURAI TABI BOOTS (feet_samurai_tabi)
# =============================================================================

def build_samurai_tabi(mats):
    parts = []
    for side in (-1, 1):
        cx = side * FOOT_X

        # Shared inner ankle plug
        parts.append(make_ankle_plug(cx, mats["mat_dark"], z_bot=0.11, z_top=ANKLE_PLUG_Z))

        # Rear/mid lugged rubber tabi outsole + beveled midsole line (Z = 0.004 - 0.028)
        sole_rear = [
            shoe_footprint_ring(cx, 0.004, 0.052, 0.060, -0.102, 0.088, segs=10, power=2.5, arch_pinch=0.05, side=side),
            shoe_footprint_ring(cx, 0.018, 0.056, 0.064, -0.106, 0.092, segs=10, power=2.5, arch_pinch=0.05, side=side),
            shoe_footprint_ring(cx, 0.028, 0.053, 0.061, -0.102, 0.090, segs=10, power=2.5, arch_pinch=0.05, side=side),
        ]
        parts.append(make_loft("tabi_sole_rear", sole_rear, mats["mat_dark"]))
        parts.extend(make_tread_details(
            "tabi", cx, side, 0.054, 0.062, -0.104, 0.090,
            mats["mat_dark"], mats["mat_primary"], lug_h=0.010,
            toe_bumper=False, heel_bumper=True, lug_ys=(-0.080, -0.026, 0.042)
        ))

        # SIGNATURE SPLIT-TOE TABI FOREFOOT with treaded front lugs!
        big_x = cx - side * 0.032
        main_x = cx + side * 0.022

        # Big-toe sole + lug + armored upper lobe
        big_sole = [
            superellipse_ring((big_x, 0.128, 0.004), 0.024, 0.050, segs=8, power=2.2),
            superellipse_ring((big_x, 0.130, 0.020), 0.027, 0.053, segs=8, power=2.2),
            superellipse_ring((big_x, 0.128, 0.028), 0.025, 0.050, segs=8, power=2.2),
        ]
        parts.append(make_loft("tabi_big_sole", big_sole, mats["mat_dark"]))
        parts.append(make_bevel_box(
            "tabi_big_lug", (big_x, 0.138, 0.005), (0.050, 0.022, 0.010),
            mats["mat_dark"], bevel=0.0
        ))
        big_toe = [
            superellipse_ring((big_x, 0.128, 0.026), 0.025, 0.050, segs=8, power=2.2),
            superellipse_ring((big_x, 0.124, 0.062), 0.023, 0.044, segs=8, power=2.1),
            superellipse_ring((big_x, 0.112, 0.084), 0.018, 0.032, segs=8, power=2.0),
        ]
        parts.append(make_loft("tabi_big_toe", big_toe, mats["mat_secondary"]))

        # Main-toes sole + lug + armored upper lobe
        main_sole = [
            superellipse_ring((main_x, 0.124, 0.004), 0.034, 0.052, segs=8, power=2.3, rot_z=side * -6.0),
            superellipse_ring((main_x, 0.126, 0.020), 0.037, 0.055, segs=8, power=2.3, rot_z=side * -6.0),
            superellipse_ring((main_x, 0.124, 0.028), 0.035, 0.052, segs=8, power=2.3, rot_z=side * -6.0),
        ]
        parts.append(make_loft("tabi_main_sole", main_sole, mats["mat_dark"]))
        parts.append(make_bevel_box(
            "tabi_main_lug", (main_x, 0.134, 0.005), (0.070, 0.022, 0.010),
            mats["mat_dark"], rot=(0.0, 0.0, side * -6.0), bevel=0.0
        ))
        main_toe = [
            superellipse_ring((main_x, 0.124, 0.026), 0.035, 0.052, segs=8, power=2.3, rot_z=side * -6.0),
            superellipse_ring((main_x, 0.120, 0.064), 0.033, 0.046, segs=8, power=2.2, rot_z=side * -6.0),
            superellipse_ring((main_x, 0.106, 0.086), 0.028, 0.034, segs=8, power=2.1, rot_z=side * -6.0),
        ]
        parts.append(make_loft("tabi_main_toe", main_toe, mats["mat_secondary"]))

        # Metallic armor caps on split toes!
        parts.append(make_bevel_box(
            "tabi_big_cap", (big_x, 0.148, 0.050), (0.042, 0.056, 0.034),
            mats["mat_primary"], rot=(10.0, 0.0, 0.0), bevel=0.007
        ))
        parts.append(make_bevel_box(
            "tabi_main_cap", (main_x, 0.142, 0.052), (0.060, 0.060, 0.036),
            mats["mat_primary"], rot=(10.0, 0.0, side * -6.0), bevel=0.007
        ))

        # Sleek ninja-tabi boot shaft (Z = 0.026 - 0.258)
        shaft_rings = [
            shoe_footprint_ring(cx, 0.026, 0.052, 0.058, -0.100, 0.105, segs=10, power=2.4, arch_pinch=0.05, side=side),
            shoe_footprint_ring(cx, 0.088, 0.052, 0.054, -0.094, 0.098, segs=10, power=2.3, arch_pinch=0.04, side=side),
            superellipse_ring((cx, -0.010, 0.155), 0.060, 0.066, segs=10, power=2.2),
            superellipse_ring((cx, -0.010, 0.225), 0.064, 0.070, segs=10, power=2.2),
            superellipse_ring((cx, -0.010, 0.258), 0.065, 0.071, segs=10, power=2.2),
        ]
        parts.append(make_loft("tabi_shaft", shaft_rings, mats["mat_secondary"]))

        # Lacquered Crimson Samurai Suneate (armored shin-guard plates!)
        parts.append(make_bevel_box(
            "tabi_suneate_low", (cx, 0.046, 0.148), (0.108, 0.048, 0.076),
            mats["mat_primary"], rot=(-12.0, 0.0, 0.0), bevel=0.007, taper_top=(1.05, 0.95)
        ))
        parts.append(make_bevel_box(
            "tabi_suneate_high", (cx, 0.044, 0.232), (0.116, 0.050, 0.092),
            mats["mat_primary"], rot=(-6.0, 0.0, 0.0), bevel=0.007, taper_top=(1.08, 0.90)
        ))
        parts.append(make_bevel_box(
            "tabi_crest", (cx, 0.068, 0.232), (0.022, 0.014, 0.084),
            mats["mat_accent"], rot=(-6.0, 0.0, 0.0), bevel=0.002
        ))

        for fl in (-1, 1):
            parts.append(make_tube(f"tabi_wrap_{fl}",
                [(cx + fl * 0.056, 0.051, 0.177), (cx, 0.088, 0.125),
                 (cx - fl * 0.052, 0.090, 0.091)],
                0.007, mats["mat_metal"], segs=6))

        # 3 Metallic Kohaze Shin Clasps along outer lateral side!
        for idx, cz in enumerate((0.145, 0.188, 0.232)):
            parts.append(make_bevel_box(
                f"tabi_clasp_{idx}", (cx + side * 0.064, -0.006, cz),
                (0.016, 0.044, 0.014), mats["mat_accent"], bevel=0.0
            ))
            parts.append(make_cylinder(
                f"tabi_rivet_{idx}", (cx + side * 0.071, 0.010, cz),
                0.006, 0.006, 0.006, mats["mat_metal"], segs=6, rot=(0.0, side * 90.0, 0.0)
            ))

        # GLOWING NEON HEEL ENERGY ACCENTS & FIN!
        parts.append(make_bevel_box(
            "tabi_heel_frame", (cx, -0.090, 0.072), (0.106, 0.036, 0.064),
            mats["mat_metal"], rot=(10.0, 0.0, 0.0), bevel=0.005
        ))
        parts.append(make_bevel_box(
            "tabi_heel_glow", (cx, -0.108, 0.074), (0.078, 0.014, 0.022),
            mats["mat_emissive"], rot=(10.0, 0.0, 0.0), bevel=0.0
        ))
        for fl in (-1, 1):
            parts.append(make_bevel_box(
                f"tabi_blade_{fl}", (cx + fl * 0.062, -0.056, 0.056),
                (0.010, 0.064, 0.014), mats["mat_emissive"], rot=(-12.0, 0.0, 0.0), bevel=0.0
            ))

    return parts


# =============================================================================
# 10. PUFFER MOON-BOOTS (feet_moon_boots)
# =============================================================================

def build_moon_boots(mats):
    parts = []
    for side in (-1, 1):
        cx = side * FOOT_X

        # Shared inner ankle plug
        parts.append(make_ankle_plug(cx, mats["mat_secondary"], z_bot=0.14, z_top=ANKLE_PLUG_Z))

        # Oversized chunky lugged platform snow outsole (Z = 0.004 - 0.022) + tread lugs & bumpers
        out_rings = [
            shoe_footprint_ring(cx, 0.004, 0.066, 0.076, -0.110, 0.180, segs=10, power=2.2, arch_pinch=0.0, side=side),
            shoe_footprint_ring(cx, 0.022, 0.070, 0.080, -0.114, 0.186, segs=10, power=2.2, arch_pinch=0.0, side=side),
        ]
        parts.append(make_loft("moon_outsole", out_rings, mats["mat_dark"]))
        parts.extend(make_tread_details(
            "moon", cx, side, 0.068, 0.078, -0.112, 0.184,
            mats["mat_dark"], mats["mat_dark"], lug_h=0.012
        ))

        # Thick beveled space-white platform midsole band (Z = 0.020 - 0.062)
        plat_rings = [
            shoe_footprint_ring(cx, 0.020, 0.069, 0.079, -0.113, 0.185, segs=10, power=2.2, arch_pinch=0.0, side=side),
            shoe_footprint_ring(cx, 0.028, 0.072, 0.082, -0.116, 0.188, segs=10, power=2.2, arch_pinch=0.0, side=side),
            shoe_footprint_ring(cx, 0.056, 0.072, 0.082, -0.115, 0.187, segs=10, power=2.2, arch_pinch=0.0, side=side),
            shoe_footprint_ring(cx, 0.062, 0.068, 0.078, -0.110, 0.182, segs=10, power=2.2, arch_pinch=0.0, side=side),
        ]
        parts.append(make_loft("moon_platform", plat_rings, mats["mat_white"]))

        # Bulbous puffer toe pillow (Z = 0.058 - 0.138, vibrant coral-orange)
        toe_puff = [
            shoe_footprint_ring(cx, 0.056, 0.068, 0.078, -0.106, 0.180, segs=10, power=2.0, arch_pinch=0.0, side=side),
            shoe_footprint_ring(cx, 0.096, 0.076, 0.084, -0.112, 0.186, segs=10, power=2.0, arch_pinch=0.0, side=side),
            shoe_footprint_ring(cx, 0.128, 0.072, 0.072, -0.102, 0.148, segs=10, power=2.0, arch_pinch=0.0, side=side),
            shoe_footprint_ring(cx, 0.138, 0.064, 0.056, -0.092, 0.108, segs=10, power=2.0, arch_pinch=0.0, side=side),
        ]
        parts.append(make_loft("moon_toe_puff", toe_puff, mats["mat_white"]))

        # STACKED QUILTED INFLATABLE PUFFER CHAMBERS (3 plump rings up the shaft!)
        chambers = [
            (0.125, 0.180, 0.096, 0.102, mats["mat_white"]),
            (0.174, 0.224, 0.093, 0.099, mats["mat_white"]),
            (0.220, 0.264, 0.088, 0.094, mats["mat_white"]),
        ]
        for idx, (z0, z1, rx, ry, cmat) in enumerate(chambers):
            zm = 0.5 * (z0 + z1)
            c_rings = [
                superellipse_ring((cx, -0.008, z0), rx * 0.86, ry * 0.86, segs=10, power=2.0),
                superellipse_ring((cx, -0.008, z0 + (z1 - z0) * 0.28), rx * 1.02, ry * 1.02, segs=10, power=2.0),
                superellipse_ring((cx, -0.008, zm), rx * 1.06, ry * 1.06, segs=10, power=2.0),
                superellipse_ring((cx, -0.008, z0 + (z1 - z0) * 0.72), rx * 1.02, ry * 1.02, segs=10, power=2.0),
                superellipse_ring((cx, -0.008, z1), rx * 0.86, ry * 0.86, segs=10, power=2.0),
            ]
            parts.append(make_loft(f"moon_chamber_{idx}", c_rings, cmat))

        # Signature branded navy collar band at top (Z = 0.248 - 0.278)
        band_rings = [
            superellipse_ring((cx, -0.008, 0.246), 0.082, 0.088, segs=10, power=2.0),
            superellipse_ring((cx, -0.008, 0.274), 0.080, 0.086, segs=10, power=2.0),
            superellipse_ring((cx, -0.008, 0.280), 0.068, 0.074, segs=10, power=2.0),
        ]
        parts.append(make_loft("moon_collar_band", band_rings, mats["mat_secondary"]))

        # Glowing cyan mission-patch stripe on collar band
        parts.append(make_bevel_box(
            "moon_collar_patch", (cx, 0.078, 0.262), (0.068, 0.014, 0.016),
            mats["mat_emissive"], bevel=0.0
        ))

        # An insulated boot can carry its own ankle buckle and rocker guards.
        for fl in (-1, 1):
            parts.append(make_bevel_box(f"moon_ankle_buckle_{fl}", (cx + fl * 0.087, 0.043, 0.185),
                (0.023, 0.057, 0.040), mats["mat_dark"], bevel=0.006))
            parts.append(make_bevel_box(f"moon_rocker_guard_{fl}", (cx + fl * 0.075, 0.093, 0.041),
                (0.019, 0.074, 0.049), mats["mat_dark"], rot=(12, 0, 0), bevel=0.007))
            parts.append(make_bevel_box(f"moon_buckle_clip_{fl}", (cx + fl * 0.099, 0.047, 0.185),
                (0.011, 0.030, 0.020), mats["mat_accent"], bevel=0.003))

        # Criss-cross cord laces on the instep.
        parts.extend(make_laces(
            cx, 0.132, 0.082, 0.118, 0.242, 0.068, 0.074, 4, 0.0065, mats["mat_accent"], arch_z=0.012
        ))

        # Metallic D-ring lace eyelets on both sides
        for ez, ey in ((0.125, 0.118), (0.165, 0.094), (0.205, 0.084), (0.242, 0.080)):
            for fl in (-1, 1):
                parts.append(make_cylinder(
                    f"moon_eyelet_{ez:.2f}_{fl}", (cx + fl * 0.070, ey, ez),
                    0.010, 0.010, 0.010, mats["mat_metal"], segs=6, rot=(0.0, fl * 90.0, 0.0)
                ))

    return parts


# =============================================================================
# REGISTRY
# =============================================================================

FEET_BUILDERS = [
    ("feet_snow_boots",      build_snow_boots),
    ("feet_skate_kicks",     build_skate_kicks),
    ("feet_led_hightops",    build_led_hightops),
    ("feet_shark_stompers",  build_shark_stompers),
    ("feet_cyber_thrusters", build_cyber_thrusters),
    ("feet_retro_runners",   build_retro_runners),
    ("feet_yeti_paws",       build_yeti_paws),
    ("feet_viking_boots",    build_viking_boots),
    ("feet_samurai_tabi",    build_samurai_tabi),
    ("feet_moon_boots",      build_moon_boots),
]


# =============================================================================
# EXPORT PIPELINE
# =============================================================================

def export_all_glbs(selected=None):
    os.makedirs(EXPORT_DIR, exist_ok=True)
    report = []

    for asset_name, builder_fn in FEET_BUILDERS:
        if selected and asset_name not in selected:
            continue
        clear_scene()
        mats = create_materials(SHOWCASE_PALETTES.get(asset_name))
        parts = builder_fn(mats)
        joined = apply_modifiers_and_join(parts, asset_name)
        ground_mesh_to_zero(joined)

        bm = bmesh.new()
        bm.from_mesh(joined.data)
        bmesh.ops.triangulate(bm, faces=bm.faces)
        tri_count = len(bm.faces)
        bm.free()

        # Verify bounding box
        verts = joined.data.vertices
        min_z = min(v.co.z for v in verts)
        max_z = max(v.co.z for v in verts)

        out_path = os.path.join(EXPORT_DIR, f"{asset_name}.glb")
        bpy.ops.object.select_all(action='DESELECT')
        joined.select_set(True)
        bpy.context.view_layer.objects.active = joined

        bpy.ops.export_scene.gltf(
            filepath=out_path,
            export_format='GLB',
            use_selection=True,
            export_yup=True,
            export_apply=True,
            export_materials='EXPORT',
            export_normals=True,
            export_texcoords=False,
        )

        size_kb = os.path.getsize(out_path) / 1024.0
        report.append((asset_name, tri_count, size_kb, min_z, max_z))
        print(
            f"[EXPORT] {asset_name}.glb -> {tri_count} tris, {size_kb:.1f} KB "
            f"(Z: {min_z:.4f}..{max_z:.3f}m)"
        )

    return report


# =============================================================================
# CYCLES STUDIO CONTACT SHEET RENDERING (2x5 SNEAKER SHOWCASE)
# =============================================================================

def setup_studio_scene(width=1600, height=900, samples=28):
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.device = 'CPU'
    scene.cycles.samples = samples
    scene.cycles.use_denoising = False
    scene.cycles.use_adaptive_sampling = True
    scene.cycles.adaptive_threshold = 0.03
    scene.cycles.max_bounces = 4
    scene.cycles.diffuse_bounces = 2
    scene.cycles.glossy_bounces = 2
    scene.cycles.transmission_bounces = 0
    scene.cycles.volume_bounces = 0
    scene.render.resolution_x = width
    scene.render.resolution_y = height
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = 'PNG'

    scene.view_settings.view_transform = (
        'AgX' if 'AgX' in [
            i.identifier for i in scene.view_settings.bl_rna.properties['view_transform'].enum_items
        ] else 'Filmic'
    )
    scene.view_settings.exposure = -0.10

    world = bpy.data.worlds.new("StudioWorld")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    bg.inputs["Color"].default_value = (0.010, 0.018, 0.042, 1.0)
    bg.inputs["Strength"].default_value = 0.42

    return scene


def add_area_light(name, loc, target, energy, size, color=(1, 1, 1)):
    ldata = bpy.data.lights.new(name=name, type='AREA')
    ldata.energy = energy
    ldata.size = size
    ldata.color = color
    lobj = bpy.data.objects.new(name=name, object_data=ldata)
    bpy.context.collection.objects.link(lobj)
    lobj.location = Vector(loc)
    direction = Vector(target) - Vector(loc)
    lobj.rotation_euler = direction.to_track_quat('-Z', 'Y').to_euler()
    return lobj


def add_camera(loc, target, lens=46.0):
    cdata = bpy.data.cameras.new("StudioCam")
    cdata.lens = lens
    cobj = bpy.data.objects.new("StudioCam", cdata)
    bpy.context.collection.objects.link(cobj)
    cobj.location = Vector(loc)
    direction = Vector(target) - Vector(loc)
    cobj.rotation_euler = direction.to_track_quat('-Z', 'Y').to_euler()
    bpy.context.scene.camera = cobj
    return cobj


def make_shelf(name, center, size):
    """Sleek dark glossy sneaker-showcase display shelf."""
    mat = bpy.data.materials.new(name + "_mat")
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (0.014, 0.024, 0.052, 1.0)
    bsdf.inputs["Roughness"].default_value = 0.24
    bsdf.inputs["Metallic"].default_value = 0.14
    return make_bevel_box(name, center, size, mat, bevel=0.008, bevel_segs=2)


def render_feet_contact_sheet(out_path):
    """Render all 10 footwear pairs in a crisp 2x5 low dramatic 3/4 sneaker-showcase grid."""
    clear_scene()
    scene = setup_studio_scene(1600, 900, samples=28)

    col_spacing = 0.56
    start_x = -col_spacing * 2.0

    # Two stepped sneaker-showcase display tiers so both rows sit grounded with contact shadows!
    row_specs = [
        (0.46, -0.18),  # Top row: Z = 0.46, slightly back
        (0.00,  0.14),  # Bottom row: Z = 0.00, slightly forward
    ]

    # Create the two sleek studio display shelves (generous width for full framing)
    make_shelf("ShelfTop", (0.0, -0.18, 0.46 - 0.016), (3.45, 0.48, 0.032))
    make_shelf("ShelfBot", (0.0,  0.14, 0.00 - 0.016), (3.45, 0.54, 0.032))

    for idx, (fname, ffn) in enumerate(FEET_BUILDERS):
        row = idx // 5
        col = idx % 5
        cx = start_x + col * col_spacing
        rz, ry = row_specs[row]

        fmats = create_materials(SHOWCASE_PALETTES.get(fname))
        fparts = ffn(fmats)
        fobj = apply_modifiers_and_join(fparts, f"render_{fname}")
        ground_mesh_to_zero(fobj)
        fobj.location = Vector((cx, ry, rz))
        # Dramatic 3/4 sneaker-showcase angle (shows side profile, toe, laces & heel!)
        fobj.rotation_euler = Euler((0.0, 0.0, math.radians(-38.0)), 'XYZ')

    # Dramatic 3-point + strong cyan-blue rim lighting
    add_area_light("KeyLight",  (2.4,  3.2, 2.2), (0.0, 0.0, 0.34), energy=620, size=2.2, color=(1.0, 0.96, 0.90))
    add_area_light("FillLight", (-2.8, 2.6, 1.3), (0.0, 0.0, 0.34), energy=190, size=2.8, color=(0.66, 0.82, 1.0))
    add_area_light("RimLight",  (0.0, -2.4, 2.1), (0.0, 0.0, 0.36), energy=820, size=3.4, color=(0.35, 0.82, 1.0))

    # Pulled-back low dramatic sneaker-showcase camera with generous breathing room for all 10 pairs
    add_camera((0.0, 3.92, 0.56), (0.0, 0.0, 0.34), lens=43.0)

    scene.render.filepath = out_path
    bpy.ops.render.render(write_still=True)
    print(f"[RENDER] Saved footwear contact sheet -> {out_path}")


# =============================================================================
# CLI ENTRYPOINT
# =============================================================================

def main():
    argv = sys.argv
    if "--" in argv:
        argv = argv[argv.index("--") + 1:]
    else:
        argv = []

    parser = argparse.ArgumentParser(description="Build Apex Drop 10 modular footwear GLBs")
    parser.add_argument("--version", default="v1", help="Render version suffix (e.g. v1, v2)")
    parser.add_argument("--critic-dir", default=DEFAULT_CRITIC_DIR, help="Output directory for critic contact sheets")
    parser.add_argument("--skip-export", action="store_true", help="Skip GLB export")
    parser.add_argument("--skip-render", action="store_true", help="Skip studio contact sheet render")
    parser.add_argument("--asset", action="append", choices=[key for key, _ in FEET_BUILDERS])
    args = parser.parse_args(argv)

    if not args.skip_export:
        export_all_glbs(args.asset)

    if not args.skip_render:
        os.makedirs(args.critic_dir, exist_ok=True)
        out_path = os.path.join(args.critic_dir, f"feet_10_{args.version}.png")
        render_feet_contact_sheet(out_path)


if __name__ == "__main__":
    main()
