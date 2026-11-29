#!/usr/bin/env python3
"""
Apex Drop — 10 Modular Mix-and-Match Bottoms 3D Generator
Blender 4.0.2 Python script.

Generates 10 distinct modular bottoms in public/assets/wearables/:
  1. bottom_alpine_pants.glb   — Alpine Tech Snow Pants
  2. bottom_baggy_cargo.glb    — Baggy 90s Cargo Pants
  3. bottom_dj_track.glb       — DJ Mello Track Pants
  4. bottom_shark_joggers.glb  — Apex Shark Tech Joggers
  5. bottom_cyber_legs.glb     — Cyber-Droid Mech Legs
  6. bottom_denim_cuff.glb     — Retro Street Denim
  7. bottom_yeti_fur.glb       — Alpine Yeti Fur Legs
  8. bottom_viking_breeches.glb— Frost Viking Breeches
  9. bottom_samurai_hakama.glb — Cyber-Samurai Hakama
 10. bottom_puffer_pants.glb   — Puffer Quilted Snow Pants

Strict Shared Anatomical Seams (Blender +Y forward, +Z up -> glTF -Z forward, +Y up):
  - Waistband top: Z = 0.84 (rx ~ 0.185, ry ~ 0.125) -> overlaps modular tops (Y=0.72 hem) cleanly.
  - Leg centers: X = +/-0.135 with slight athletic knee flex, extending down to Z = 0.18
    (ankle seam radius ~ 0.068) -> seats cleanly into modular footwear (Y=0.00-0.28).
  - Standardized 7 materials ONLY:
    mat_primary, mat_secondary, mat_accent, mat_dark, mat_emissive, mat_metal, mat_white.

Usage:
  blender --background --python tools/blender/build_bottoms.py -- --version v1
"""

import os
import sys
import math
import argparse
import bpy
import bmesh
from mathutils import Vector, Euler

# =============================================================================
# PATHS & SHARED ANATOMICAL CONSTANTS
# =============================================================================

REPO_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
EXPORT_DIR = os.path.join(REPO_ROOT, "public", "assets", "wearables")
DEFAULT_CRITIC_DIR = (
    "/home/antigravity/.gemini/jetski/brain/"
    "v1/default/jetski_remote_agents_3p_devbox/"
    "6b4eeb67-5a15-43e7-8554-f83ced5b27d8/scratch/critic"
)

WAIST_Z = 0.84
WAIST_RX = 0.185
WAIST_RY = 0.125
ANKLE_Z = 0.18
ANKLE_X = 0.135
ANKLE_R = 0.068

# Default 7 standardized materials (exact required names)
DEFAULT_PALETTE = {
    "mat_primary":   ((0.04, 0.36, 0.88, 1.0), 0.04, 0.72, None, 0.0),
    "mat_secondary": ((0.08, 0.10, 0.15, 1.0), 0.05, 0.76, None, 0.0),
    "mat_accent":    ((0.98, 0.30, 0.04, 1.0), 0.12, 0.34, None, 0.0),
    "mat_dark":      ((0.02, 0.024, 0.032, 1.0), 0.14, 0.34, None, 0.0),
    "mat_emissive":  ((0.02, 0.94, 1.00, 1.0), 0.10, 0.08, (0.02, 0.94, 1.00, 1.0), 5.5),
    "mat_metal":     ((0.78, 0.83, 0.90, 1.0), 0.92, 0.20, None, 0.0),
    "mat_white":     ((0.92, 0.94, 0.97, 1.0), 0.02, 0.42, None, 0.0),
}

# Distinct high-contrast showcase colorways per bottom (also saved as GLB defaults)
SHOWCASE_PALETTES = {
    "bottom_alpine_pants": {
        "mat_primary":   ((0.04, 0.42, 0.94, 1.0), 0.05, 0.64, None, 0.0),
        "mat_secondary": ((0.09, 0.13, 0.21, 1.0), 0.05, 0.72, None, 0.0),
        "mat_accent":    ((1.00, 0.34, 0.03, 1.0), 0.12, 0.32, None, 0.0),
        "mat_dark":      ((0.025, 0.03, 0.04, 1.0), 0.14, 0.38, None, 0.0),
        "mat_emissive":  ((0.04, 0.95, 1.00, 1.0), 0.10, 0.08, (0.04, 0.95, 1.00, 1.0), 5.5),
        "mat_metal":     ((0.80, 0.85, 0.92, 1.0), 0.92, 0.18, None, 0.0),
        "mat_white":     ((0.93, 0.95, 0.98, 1.0), 0.02, 0.48, None, 0.0),
    },
    "bottom_baggy_cargo": {
        "mat_primary":   ((0.20, 0.30, 0.16, 1.0), 0.02, 0.84, None, 0.0),
        "mat_secondary": ((0.12, 0.15, 0.11, 1.0), 0.03, 0.80, None, 0.0),
        "mat_accent":    ((0.98, 0.68, 0.04, 1.0), 0.08, 0.40, None, 0.0),
        "mat_dark":      ((0.025, 0.028, 0.032, 1.0), 0.10, 0.48, None, 0.0),
        "mat_emissive":  ((0.46, 1.00, 0.12, 1.0), 0.10, 0.10, (0.46, 1.00, 0.12, 1.0), 5.0),
        "mat_metal":     ((0.55, 0.58, 0.62, 1.0), 0.88, 0.28, None, 0.0),
        "mat_white":     ((0.88, 0.86, 0.78, 1.0), 0.02, 0.76, None, 0.0),
    },
    "bottom_dj_track": {
        "mat_primary":   ((0.045, 0.05, 0.075, 1.0), 0.06, 0.58, None, 0.0),
        "mat_secondary": ((0.11, 0.12, 0.17, 1.0), 0.08, 0.52, None, 0.0),
        "mat_accent":    ((0.98, 0.12, 0.56, 1.0), 0.18, 0.26, None, 0.0),
        "mat_dark":      ((0.015, 0.018, 0.025, 1.0), 0.20, 0.22, None, 0.0),
        "mat_emissive":  ((0.02, 0.96, 1.00, 1.0), 0.10, 0.06, (0.02, 0.96, 1.00, 1.0), 6.5),
        "mat_metal":     ((0.86, 0.90, 0.96, 1.0), 0.95, 0.14, None, 0.0),
        "mat_white":     ((0.95, 0.96, 0.99, 1.0), 0.02, 0.36, None, 0.0),
    },
    "bottom_shark_joggers": {
        "mat_primary":   ((0.08, 0.34, 0.52, 1.0), 0.06, 0.62, None, 0.0),
        "mat_secondary": ((0.04, 0.16, 0.28, 1.0), 0.08, 0.56, None, 0.0),
        "mat_accent":    ((0.98, 0.20, 0.26, 1.0), 0.10, 0.34, None, 0.0),
        "mat_dark":      ((0.02, 0.026, 0.036, 1.0), 0.14, 0.42, None, 0.0),
        "mat_emissive":  ((1.00, 0.72, 0.04, 1.0), 0.10, 0.08, (1.00, 0.70, 0.04, 1.0), 5.5),
        "mat_metal":     ((0.76, 0.82, 0.88, 1.0), 0.90, 0.22, None, 0.0),
        "mat_white":     ((0.94, 0.96, 0.98, 1.0), 0.02, 0.38, None, 0.0),
    },
    "bottom_cyber_legs": {
        "mat_primary":   ((0.72, 0.78, 0.86, 1.0), 0.72, 0.22, None, 0.0),
        "mat_secondary": ((0.10, 0.13, 0.20, 1.0), 0.58, 0.30, None, 0.0),
        "mat_accent":    ((0.04, 0.62, 0.98, 1.0), 0.45, 0.22, None, 0.0),
        "mat_dark":      ((0.025, 0.03, 0.04, 1.0), 0.42, 0.32, None, 0.0),
        "mat_emissive":  ((0.02, 0.98, 1.00, 1.0), 0.10, 0.06, (0.02, 0.98, 1.00, 1.0), 7.0),
        "mat_metal":     ((0.86, 0.90, 0.95, 1.0), 0.95, 0.15, None, 0.0),
        "mat_white":     ((0.92, 0.94, 0.97, 1.0), 0.22, 0.24, None, 0.0),
    },
    "bottom_denim_cuff": {
        "mat_primary":   ((0.10, 0.24, 0.48, 1.0), 0.02, 0.86, None, 0.0),
        "mat_secondary": ((0.18, 0.36, 0.60, 1.0), 0.02, 0.82, None, 0.0),
        "mat_accent":    ((0.46, 0.22, 0.08, 1.0), 0.06, 0.56, None, 0.0),
        "mat_dark":      ((0.04, 0.03, 0.025, 1.0), 0.10, 0.52, None, 0.0),
        "mat_emissive":  ((1.00, 0.76, 0.12, 1.0), 0.10, 0.10, (1.00, 0.76, 0.12, 1.0), 4.5),
        "mat_metal":     ((0.86, 0.88, 0.92, 1.0), 0.95, 0.16, None, 0.0),
        "mat_white":     ((0.76, 0.82, 0.90, 1.0), 0.02, 0.80, None, 0.0),
    },
    "bottom_yeti_fur": {
        "mat_primary":   ((0.68, 0.85, 0.95, 1.0), 0.02, 0.88, None, 0.0),
        "mat_secondary": ((0.38, 0.62, 0.78, 1.0), 0.02, 0.86, None, 0.0),
        "mat_accent":    ((0.54, 0.24, 0.09, 1.0), 0.06, 0.58, None, 0.0),
        "mat_dark":      ((0.05, 0.07, 0.10, 1.0), 0.12, 0.50, None, 0.0),
        "mat_emissive":  ((0.10, 1.00, 0.66, 1.0), 0.10, 0.08, (0.10, 1.00, 0.66, 1.0), 5.5),
        "mat_metal":     ((0.68, 0.74, 0.80, 1.0), 0.90, 0.26, None, 0.0),
        "mat_white":     ((0.92, 0.96, 0.99, 1.0), 0.02, 0.86, None, 0.0),
    },
    "bottom_viking_breeches": {
        "mat_primary":   ((0.14, 0.21, 0.32, 1.0), 0.04, 0.82, None, 0.0),
        "mat_secondary": ((0.34, 0.23, 0.15, 1.0), 0.02, 0.88, None, 0.0),
        "mat_accent":    ((0.92, 0.66, 0.14, 1.0), 0.86, 0.24, None, 0.0),
        "mat_dark":      ((0.12, 0.07, 0.04, 1.0), 0.08, 0.56, None, 0.0),
        "mat_emissive":  ((0.06, 0.88, 1.00, 1.0), 0.10, 0.06, (0.06, 0.88, 1.00, 1.0), 6.2),
        "mat_metal":     ((0.72, 0.78, 0.86, 1.0), 0.92, 0.22, None, 0.0),
        "mat_white":     ((0.86, 0.82, 0.75, 1.0), 0.02, 0.86, None, 0.0),
    },
    "bottom_samurai_hakama": {
        "mat_primary":   ((0.76, 0.07, 0.12, 1.0), 0.04, 0.74, None, 0.0),
        "mat_secondary": ((0.06, 0.07, 0.11, 1.0), 0.10, 0.54, None, 0.0),
        "mat_accent":    ((0.96, 0.72, 0.12, 1.0), 0.78, 0.24, None, 0.0),
        "mat_dark":      ((0.02, 0.022, 0.03, 1.0), 0.24, 0.34, None, 0.0),
        "mat_emissive":  ((1.00, 0.22, 0.06, 1.0), 0.10, 0.06, (1.00, 0.22, 0.06, 1.0), 6.5),
        "mat_metal":     ((0.52, 0.56, 0.64, 1.0), 0.92, 0.20, None, 0.0),
        "mat_white":     ((0.94, 0.92, 0.88, 1.0), 0.02, 0.58, None, 0.0),
    },
    "bottom_puffer_pants": {
        "mat_primary":   ((0.96, 0.34, 0.06, 1.0), 0.06, 0.36, None, 0.0),
        "mat_secondary": ((0.08, 0.14, 0.28, 1.0), 0.06, 0.44, None, 0.0),
        "mat_accent":    ((0.98, 0.82, 0.06, 1.0), 0.12, 0.30, None, 0.0),
        "mat_dark":      ((0.025, 0.028, 0.038, 1.0), 0.12, 0.40, None, 0.0),
        "mat_emissive":  ((0.04, 0.94, 1.00, 1.0), 0.10, 0.08, (0.04, 0.94, 1.00, 1.0), 5.5),
        "mat_metal":     ((0.82, 0.86, 0.92, 1.0), 0.92, 0.18, None, 0.0),
        "mat_white":     ((0.94, 0.95, 0.98, 1.0), 0.04, 0.38, None, 0.0),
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
        bsdf = mat.node_tree.nodes.get("Principled BSDF")
        bsdf.inputs["Base Color"].default_value = color
        bsdf.inputs["Metallic"].default_value = metallic
        bsdf.inputs["Roughness"].default_value = roughness
        if em_col is not None and em_str > 0.0:
            bsdf.inputs["Emission Color"].default_value = em_col
            bsdf.inputs["Emission Strength"].default_value = em_str
        mats[name] = mat
    return mats


def set_smooth(obj, angle_deg=42.0):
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
    set_smooth(joined, 42.0)
    return joined


def mirror_copy(obj):
    """Mirror an object across the X=0 plane and fix normals."""
    dup = obj.copy()
    dup.data = obj.data.copy()
    bpy.context.collection.objects.link(dup)

    bpy.ops.object.select_all(action='DESELECT')
    dup.select_set(True)
    bpy.context.view_layer.objects.active = dup
    for mod in list(dup.modifiers):
        try:
            bpy.ops.object.modifier_apply(modifier=mod.name)
        except Exception:
            pass
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

    mesh = dup.data
    bm = bmesh.new()
    bm.from_mesh(mesh)
    for v in bm.verts:
        v.co.x = -v.co.x
    bmesh.ops.reverse_faces(bm, faces=bm.faces)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    set_smooth(dup, 42.0)
    return dup


def mirror_list(objs):
    out = list(objs)
    for o in objs:
        out.append(mirror_copy(o))
    return out


# =============================================================================
# PROCEDURAL SCULPTING PRIMITIVES
# =============================================================================

def superellipse_ring(center, rx, ry, segs=14, power=2.2, y_front_scale=1.0,
                      y_back_scale=1.0, tilt_x=0.0, tilt_y=0.0, rot_z=0.0,
                      radial_mod=None):
    """Generate a 3D ring of points using a superellipse profile with optional angular modulation."""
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
        if radial_mod is not None:
            m = radial_mod(a, i, segs)
            px *= m
            py *= m
        v = rot @ Vector((px, py, 0.0))
        pts.append(Vector((cx + v.x, cy + v.y, cz + v.z)))
    return pts


def make_loft(name, rings, mat, cap_start=True, cap_end=True,
              bevel_width=0.0, smooth_angle=42.0):
    """Build a clean quad-topology sculpted mesh from a sequence of 3D rings."""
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
        bev.angle_limit = math.radians(32.0)

    set_smooth(obj, smooth_angle)
    return obj


def make_bevel_box(name, center, size, mat, rot=(0, 0, 0), bevel=0.010,
                   bevel_segs=1, taper_top=(1.0, 1.0), taper_bot=(1.0, 1.0)):
    """Create a beveled, optionally tapered stylized box/panel."""
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(mat)

    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    sx, sy, sz = size
    tx, ty = taper_top
    bx, by = taper_bot
    for v in bm.verts:
        x = v.co.x * sx
        y = v.co.y * sy
        z = v.co.z * sz
        if v.co.z > 0:
            x *= tx
            y *= ty
        else:
            x *= bx
            y *= by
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


def make_tube(name, points, radii, mat, segs=8, cap_start=True, cap_end=True, power=2.0):
    """Sweep a circular/squircle cross-section along a 3D polyline using parallel transport."""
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

        if isinstance(radii, tuple) and len(radii) == 2 and all(isinstance(x, (int, float)) for x in radii):
            rx, ry = radii
        elif isinstance(radii, (list, tuple)):
            r = radii[i]
            rx, ry = r if isinstance(r, (list, tuple)) else (r, r)
        else:
            rx, ry = radii, radii

        ring = []
        for s in range(segs):
            a = (2.0 * math.pi * s) / segs
            ca, sa = math.cos(a), math.sin(a)
            px = math.copysign(abs(ca) ** (2.0 / power), ca) * rx
            py = math.copysign(abs(sa) ** (2.0 / power), sa) * ry
            ring.append(pts[i] + u * px + v * py)
        rings.append(ring)

    return make_loft(name, rings, mat, cap_start=cap_start, cap_end=cap_end)


def make_curved_plate(name, center, radius_x, radius_y, height, arc_start_deg, arc_end_deg,
                      thickness, mat, segs=8, tilt_x=0.0, tilt_y=0.0, taper_bot=1.0):
    """Build a curved cylindrical-arc armor/pad/wrap shell around a leg or waist."""
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(mat)

    bm = bmesh.new()
    a0 = math.radians(arc_start_deg)
    a1 = math.radians(arc_end_deg)
    hh = height * 0.5
    rot = Euler((math.radians(tilt_x), math.radians(tilt_y), 0.0), 'XYZ').to_matrix()
    ctr = Vector(center)

    ot, ob, it, ib = [], [], [], []
    for i in range(segs + 1):
        t = i / segs
        ang = a0 + t * (a1 - a0)
        ca, sa = math.cos(ang), math.sin(ang)
        # Note: ang=0 is +X, ang=90 is +Y (front)
        po_t = ctr + rot @ Vector((ca * radius_x, sa * radius_y, hh))
        po_b = ctr + rot @ Vector((ca * radius_x * taper_bot, sa * radius_y * taper_bot, -hh))
        pi_t = ctr + rot @ Vector((ca * (radius_x - thickness), sa * (radius_y - thickness), hh))
        pi_b = ctr + rot @ Vector((ca * (radius_x - thickness) * taper_bot, sa * (radius_y - thickness) * taper_bot, -hh))
        ot.append(bm.verts.new(po_t))
        ob.append(bm.verts.new(po_b))
        it.append(bm.verts.new(pi_t))
        ib.append(bm.verts.new(pi_b))

    for i in range(segs):
        bm.faces.new((ob[i], ob[i + 1], ot[i + 1], ot[i]))
        bm.faces.new((it[i], it[i + 1], ib[i + 1], ib[i]))
        bm.faces.new((ot[i], ot[i + 1], it[i + 1], it[i]))
        bm.faces.new((ib[i], ib[i + 1], ob[i + 1], ob[i]))

    bm.faces.new((ib[0], ob[0], ot[0], it[0]))
    bm.faces.new((ob[-1], ib[-1], it[-1], ot[-1]))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()

    bev = obj.modifiers.new("Bevel", 'BEVEL')
    bev.width = min(thickness * 0.28, 0.004)
    bev.segments = 1
    bev.limit_method = 'ANGLE'
    bev.angle_limit = math.radians(35.0)
    set_smooth(obj, 42.0)
    return obj


def make_fur_tuft(name, base_pos, tip_pos, r_base, r_mid, mat, segs=6):
    """Chunky sculpted organic fur clump with soft rounded volume (zero sharp cone rims)."""
    p0 = Vector(base_pos)
    p2 = Vector(tip_pos)
    p1 = p0.lerp(p2, 0.45)
    return make_tube(
        name, [p0, p1, p2],
        [r_base, r_mid, r_base * 0.28],
        mat, segs=segs, power=2.1
    )


# =============================================================================
# SHARED PELVIS & ANKLE SEAM HELPERS
# =============================================================================

def build_pelvis_core(mat, rx_hip=0.208, ry_hip=0.136, z_crotch=0.615, segs=16, power=2.3):
    """Shared anatomically locked pelvis block (waist top exactly Z=0.84, rx=0.185, ry=0.125)."""
    rings = [
        superellipse_ring((0, -0.004, z_crotch), rx_hip * 0.72, ry_hip * 0.74, segs, 2.2),
        superellipse_ring((0,  0.000, z_crotch + 0.055), rx_hip * 0.98, ry_hip * 0.98, segs, power, y_back_scale=1.08),
        superellipse_ring((0,  0.002, 0.735), rx_hip, ry_hip, segs, power, y_back_scale=1.10),
        superellipse_ring((0,  0.000, 0.795), WAIST_RX * 1.03, WAIST_RY * 1.03, segs, power),
        superellipse_ring((0,  0.000, WAIST_Z), WAIST_RX, WAIST_RY, segs, power),
    ]
    return make_loft("pelvis_core", rings, mat, cap_start=True, cap_end=True)


def build_ankle_seam_core(mat, x_pos=ANKLE_X, z_bot=ANKLE_Z, z_top=0.255, r=ANKLE_R, segs=12):
    """Inner ankle gaiter/core guaranteeing clean zero-gap seating into any modular footwear."""
    rings = [
        superellipse_ring((x_pos, 0.000, z_bot), r, r * 1.02, segs, 2.2),
        superellipse_ring((x_pos, 0.002, z_top), r * 1.08, r * 1.08, segs, 2.2),
    ]
    return make_loft("ankle_core", rings, mat, cap_start=True, cap_end=True)


def build_belt_ring(mat, z_bot=0.788, z_top=0.834, rx=WAIST_RX + 0.011, ry=WAIST_RY + 0.011, segs=16):
    rings = [
        superellipse_ring((0, 0.001, z_bot), rx, ry, segs, 2.4),
        superellipse_ring((0, 0.001, (z_bot + z_top) * 0.5), rx * 1.015, ry * 1.015, segs, 2.4),
        superellipse_ring((0, 0.001, z_top), rx, ry, segs, 2.4),
    ]
    return make_loft("waist_belt", rings, mat, cap_start=True, cap_end=True)


# =============================================================================
# 1. ALPINE TECH SNOW PANTS
# =============================================================================

def build_bottom_alpine_pants(mats):
    """Articulated snow pants, belt with metal buckle, non-clipping offset knee pads + strap tabs, flared boot gaiter cuffs."""
    parts = []
    parts.append(build_pelvis_core(mats["mat_dark"], rx_hip=0.222, ry_hip=0.144, z_crotch=0.615, segs=14))

    # Waistband & alpine belt with quick-release metal buckle
    parts.append(build_belt_ring(mats["mat_dark"], z_bot=0.790, z_top=0.836, rx=WAIST_RX + 0.010, ry=WAIST_RY + 0.010, segs=14))
    for ang_deg in (-145, -90, -35, 35, 145):
        ang = math.radians(ang_deg)
        lx = math.cos(ang) * (WAIST_RX + 0.013)
        ly = math.sin(ang) * (WAIST_RY + 0.013)
        parts.append(make_bevel_box(
            f"belt_loop_{ang_deg}", (lx, ly, 0.813), (0.016, 0.014, 0.052),
            mats["mat_secondary"], rot=(0, 0, ang_deg - 90), bevel=0.003
        ))
    parts.append(make_bevel_box("belt_buckle", (0.0, WAIST_RY + 0.017, 0.813), (0.068, 0.018, 0.044), mats["mat_metal"], bevel=0.005))
    parts.append(make_bevel_box("buckle_tab", (0.0, WAIST_RY + 0.024, 0.813), (0.026, 0.010, 0.024), mats["mat_accent"], bevel=0.003))

    # Right leg (+X), mirrored — smooth hip-to-thigh blend & clean articulated knee
    rparts = []
    leg_rings = [
        superellipse_ring((0.114, 0.002, 0.700), 0.106, 0.112, 14, 2.2),
        superellipse_ring((0.130, 0.014, 0.590), 0.104, 0.110, 14, 2.2),
        superellipse_ring((0.136, 0.032, 0.475), 0.094, 0.100, 14, 2.2, tilt_x=-5),
        superellipse_ring((0.135, 0.016, 0.370), 0.092, 0.096, 14, 2.2),
        superellipse_ring((0.135, 0.006, 0.275), 0.100, 0.104, 14, 2.3),
        superellipse_ring((0.135, 0.008, 0.195), 0.116, 0.124, 14, 2.4, y_front_scale=1.10),
    ]
    rparts.append(make_loft("alpine_leg", leg_rings, mats["mat_dark"]))
    rparts.append(build_ankle_seam_core(mats["mat_dark"], r=ANKLE_R))

    # Reinforced articulated knee pad shell cleanly offset +12mm OUTSIDE leg (ZERO pant mesh bleed-through!)
    rparts.append(make_curved_plate(
        "knee_pad", (0.136, 0.034, 0.475), 0.118, 0.126, 0.118,
        36, 144, 0.014, mats["mat_dark"], segs=7, tilt_x=-5, taper_bot=0.96
    ))
    rparts.append(make_curved_plate(
        "knee_pad_trim", (0.136, 0.038, 0.526), 0.121, 0.129, 0.016,
        44, 136, 0.010, mats["mat_accent"], segs=6, tilt_x=-5
    ))
    rparts.append(make_curved_plate(
        "knee_pad_trim_bot", (0.136, 0.031, 0.422), 0.117, 0.125, 0.015,
        46, 134, 0.010, mats["mat_accent"], segs=6, tilt_x=-5
    ))
    # Dark strap-tabs anchoring knee pad around outer & inner knee sides!
    for dz in (0.032, -0.032):
        rparts.append(make_curved_plate(
            f"knee_strap_outer_{dz:.2f}", (0.136, 0.032, 0.475 + dz),
            0.108, 0.114, 0.018, -22, 42, 0.009, mats["mat_secondary"], segs=3, tilt_x=-5
        ))
        rparts.append(make_curved_plate(
            f"knee_strap_inner_{dz:.2f}", (0.136, 0.032, 0.475 + dz),
            0.108, 0.114, 0.018, 138, 202, 0.009, mats["mat_secondary"], segs=3, tilt_x=-5
        ))

    # Outer thigh waterproof vent zipper + contrasting panel cleanly offset outside thigh
    rparts.append(make_bevel_box(
        "thigh_vent_panel", (0.236, 0.020, 0.595), (0.018, 0.072, 0.140),
        mats["mat_secondary"], rot=(6, -6, 6), bevel=0.005
    ))
    rparts.append(make_bevel_box(
        "thigh_zip_strip", (0.246, 0.026, 0.595), (0.008, 0.014, 0.118),
        mats["mat_accent"], rot=(6, -6, 6), bevel=0.003
    ))

    # Inner scuff-guard kick patch + outer gaiter snap tab at flared cuff
    rparts.append(make_curved_plate(
        "cuff_scuff_guard", (0.135, 0.008, 0.232), 0.122, 0.128, 0.076,
        138, 232, 0.011, mats["mat_dark"], segs=6
    ))
    rparts.append(make_bevel_box(
        "cuff_accent_band", (0.246, 0.008, 0.215), (0.016, 0.056, 0.028),
        mats["mat_accent"], rot=(0, -6, 0), bevel=0.005
    ))
    rparts.append(make_bevel_box(
        "cuff_snap", (0.256, 0.020, 0.215), (0.008, 0.016, 0.016),
        mats["mat_metal"], bevel=0.002
    ))

    parts.extend(mirror_list(rparts))
    return parts


# =============================================================================
# 2. BAGGY 90s CARGO PANTS
# =============================================================================

def build_bottom_baggy_cargo(mats):
    """Wide-leg snowboarder cargo pants with soft draped legs, knee-bend creases, beveled 3D cargo pockets + snaps, sculpted cuffs."""
    parts = []
    parts.append(build_pelvis_core(mats["mat_secondary"], rx_hip=0.228, ry_hip=0.150, z_crotch=0.595))

    # Street webbing belt + metal buckle + hanging strap tail on left hip
    parts.append(build_belt_ring(mats["mat_dark"], z_bot=0.792, z_top=0.836, rx=WAIST_RX + 0.011, ry=WAIST_RY + 0.011))
    parts.append(make_bevel_box("cargo_buckle", (0.0, WAIST_RY + 0.018, 0.814), (0.056, 0.016, 0.040), mats["mat_metal"], bevel=0.004))
    tail_pts = [
        (-0.045, WAIST_RY + 0.018, 0.806),
        (-0.068, WAIST_RY + 0.032, 0.740),
        (-0.082, WAIST_RY + 0.036, 0.650),
        (-0.088, WAIST_RY + 0.030, 0.565),
    ]
    parts.append(make_tube("belt_tail", tail_pts, (0.018, 0.006), mats["mat_accent"], segs=6, power=3.0))
    parts.append(make_bevel_box("belt_tail_tip", (-0.088, WAIST_RY + 0.030, 0.560), (0.036, 0.014, 0.018), mats["mat_metal"], bevel=0.003))

    rparts = []
    # Soft natural relaxed baggy drape (power=2.15, 16 segs — NOT flat rectangular boxes!)
    # Includes subtle articulated knee-bend creases & sculpted stacked/cinched cuffs
    leg_rings = [
        superellipse_ring((0.118, 0.002, 0.700), 0.118, 0.122, 16, 2.15),
        superellipse_ring((0.132, 0.012, 0.585), 0.132, 0.136, 16, 2.15),
        # Upper knee crease fold
        superellipse_ring((0.136, 0.030, 0.500), 0.128, 0.134, 16, 2.15, tilt_x=-6),
        superellipse_ring((0.138, 0.036, 0.468), 0.122, 0.128, 16, 2.10, tilt_x=-7),  # knee bend tuck
        superellipse_ring((0.136, 0.022, 0.432), 0.128, 0.134, 16, 2.15, tilt_x=-4),
        superellipse_ring((0.136, 0.016, 0.345), 0.130, 0.134, 16, 2.15),
        # Soft cloth stack above sculpted cuff
        superellipse_ring((0.136, 0.014, 0.268), 0.138, 0.142, 16, 2.15, y_front_scale=1.08),
        superellipse_ring((0.135, 0.008, 0.222), 0.116, 0.120, 16, 2.20),
        superellipse_ring((0.135, 0.004, 0.188), 0.106, 0.110, 16, 2.20),
    ]
    rparts.append(make_loft("cargo_leg", leg_rings, mats["mat_secondary"]))
    # Sculpted cuff cinch hem band
    rparts.append(make_loft("cargo_cuff_band", [
        superellipse_ring((0.135, 0.004, 0.186), 0.109, 0.113, 16, 2.2),
        superellipse_ring((0.135, 0.007, 0.218), 0.118, 0.122, 16, 2.2),
    ], mats["mat_secondary"]))
    rparts.append(build_ankle_seam_core(mats["mat_dark"], r=ANKLE_R))

    # Chunky 3D beveled bellows thigh cargo pocket + overhanging flap + 2 crisp snap buttons!
    rparts.append(make_bevel_box(
        "cargo_pocket_body", (0.264, 0.016, 0.525), (0.058, 0.128, 0.162),
        mats["mat_secondary"], rot=(0, -4, 4), bevel=0.012, taper_top=(0.94, 0.96)
    ))
    rparts.append(make_bevel_box(
        "cargo_pocket_pleat", (0.294, 0.018, 0.520), (0.014, 0.030, 0.142),
        mats["mat_primary"], rot=(0, -4, 4), bevel=0.004
    ))
    rparts.append(make_bevel_box(
        "cargo_pocket_flap", (0.270, 0.018, 0.604), (0.068, 0.138, 0.046),
        mats["mat_primary"], rot=(0, -12, 4), bevel=0.009
    ))
    for dy in (-0.036, 0.036):
        rparts.append(make_bevel_box(
            f"pocket_snap_{dy:.2f}", (0.304, 0.018 + dy, 0.594), (0.012, 0.016, 0.016),
            mats["mat_metal"], bevel=0.003
        ))

    # Tactical looped webbing straps hanging under cargo pocket
    strap_pts = [
        (0.268, 0.054, 0.455),
        (0.286, 0.034, 0.395),
        (0.276, -0.015, 0.382),
        (0.260, -0.048, 0.450),
    ]
    rparts.append(make_tube("cargo_strap_loop", strap_pts, (0.011, 0.005), mats["mat_dark"], segs=6, power=3.0))
    rparts.append(make_bevel_box(
        "cargo_strap_clip", (0.288, 0.015, 0.392), (0.016, 0.028, 0.022),
        mats["mat_accent"], bevel=0.004
    ))

    # Lower calf utility mini-pocket + curved articulated knee-pleat welt
    rparts.append(make_bevel_box(
        "calf_pocket", (0.256, 0.020, 0.335), (0.036, 0.080, 0.086),
        mats["mat_secondary"], rot=(0, 2, 4), bevel=0.008
    ))
    rparts.append(make_bevel_box(
        "calf_pocket_flap", (0.260, 0.020, 0.376), (0.042, 0.086, 0.024),
        mats["mat_primary"], rot=(0, -10, 4), bevel=0.005
    ))
    rparts.append(make_curved_plate(
        "cargo_knee_dart", (0.138, 0.036, 0.472), 0.132, 0.138, 0.020,
        48, 132, 0.009, mats["mat_secondary"], segs=8, tilt_x=-7
    ))

    parts.extend(mirror_list(rparts))
    return parts


# =============================================================================
# 3. DJ MELLO TRACK PANTS
# =============================================================================

def build_bottom_dj_track(mats):
    """Relaxed white track pants with cyan piping and gathered ankle cuffs."""
    parts = []
    parts.append(build_pelvis_core(mats["mat_white"], rx_hip=0.208, ry_hip=0.136, z_crotch=0.620))

    # Ribbed athletic waistband (3 stacked subtle elastic ridges)
    for idx, zz in enumerate((0.796, 0.814, 0.832)):
        parts.append(make_loft(f"track_waist_rib_{idx}", [
            superellipse_ring((0, 0.001, zz - 0.007), WAIST_RX + 0.009, WAIST_RY + 0.009, 16, 2.3),
            superellipse_ring((0, 0.001, zz + 0.007), WAIST_RX + 0.007, WAIST_RY + 0.007, 16, 2.3),
        ], mats["mat_secondary"]))

    # Crisp white braided drawstrings with chrome aglets
    for sx in (-1, 1):
        ds_pts = [
            (sx * 0.022, WAIST_RY + 0.012, 0.814),
            (sx * 0.034, WAIST_RY + 0.024, 0.765),
            (sx * 0.044, WAIST_RY + 0.022, 0.700),
            (sx * 0.048, WAIST_RY + 0.017, 0.650),
        ]
        parts.append(make_tube(f"drawstring_{sx}", ds_pts, 0.0065, mats["mat_white"], segs=6))
        parts.append(make_bevel_box(
            f"aglet_{sx}", (sx * 0.048, WAIST_RY + 0.017, 0.642), (0.012, 0.012, 0.022),
            mats["mat_metal"], bevel=0.003
        ))

    rparts = []
    leg_rings = [
        superellipse_ring((0.114, 0.002, 0.695), 0.112, 0.122, 16, 2.2),
        superellipse_ring((0.130, 0.015, 0.580), 0.115, 0.122, 16, 2.2),
        superellipse_ring((0.136, 0.032, 0.470), 0.103, 0.109, 16, 2.2, tilt_x=-5),
        superellipse_ring((0.135, 0.016, 0.365), 0.106, 0.111, 16, 2.2),
        superellipse_ring((0.135, 0.004, 0.275), 0.100, 0.106, 16, 2.2, tilt_x=5),
        superellipse_ring((0.135, 0.004, 0.242), 0.078, 0.083, 16, 2.2),
        superellipse_ring((0.135, 0.000, ANKLE_Z), ANKLE_R, ANKLE_R * 1.02, 16, 2.2),
    ]
    rparts.append(make_loft("track_leg", leg_rings, mats["mat_white"]))

    # Fitted ribbed zippered ankle cuff
    rparts.append(make_loft("track_cuff", [
        superellipse_ring((0.135, 0.000, ANKLE_Z), ANKLE_R + 0.005, ANKLE_R + 0.006, 14, 2.3),
        superellipse_ring((0.135, 0.003, 0.245), 0.078, 0.082, 14, 2.3),
    ], mats["mat_secondary"]))

    # Side piping follows the gathered outside seam.
    stripe_base = [
        (WAIST_RX + 0.010, 0.004, 0.798),
        (0.214, 0.005, 0.718),
        (0.245, 0.015, 0.582),
        (0.239, 0.032, 0.470),
        (0.242, 0.016, 0.365),
        (0.235, 0.004, 0.275),
        (0.213, 0.004, 0.242),
        (0.206, 0.001, 0.192),
    ]
    # A slim contrast seam, like piping sewn into white tracksuit fabric.
    rparts.append(make_tube("track_piping", stripe_base, 0.013, mats["mat_accent"], segs=7))
    neon_pts = [(x + 0.011, y + 0.012, z) for x, y, z in stripe_base]
    rparts.append(make_tube("track_light_pipe", neon_pts, 0.007, mats["mat_emissive"], segs=6))

    # Diagonal hip zip pocket with magenta accent welt + metal pull
    rparts.append(make_bevel_box(
        "track_hip_zip", (0.146, 0.122, 0.725), (0.014, 0.014, 0.115),
        mats["mat_accent"], rot=(0, 26, -24), bevel=0.003
    ))
    rparts.append(make_bevel_box(
        "ankle_zip_track", (0.214, 0.036, 0.225), (0.010, 0.012, 0.082),
        mats["mat_metal"], rot=(0, -3, 18), bevel=0.002
    ))
    rparts.append(make_bevel_box(
        "ankle_zip_pull", (0.220, 0.040, 0.262), (0.010, 0.016, 0.020),
        mats["mat_accent"], rot=(0, 12, 18), bevel=0.003
    ))

    parts.extend(mirror_list(rparts))
    return parts


# =============================================================================
# 4. APEX SHARK TECH JOGGERS
# =============================================================================

def build_bottom_shark_joggers(mats):
    """Athletic tapered joggers with angular fin-chevron side panels, matte knee gussets, cinched cuffs."""
    parts = []
    parts.append(build_pelvis_core(mats["mat_secondary"], rx_hip=0.218, ry_hip=0.142, z_crotch=0.618))

    parts.append(build_belt_ring(mats["mat_secondary"], z_bot=0.790, z_top=0.838, rx=WAIST_RX + 0.009, ry=WAIST_RY + 0.009))
    parts.append(make_bevel_box("shark_clasp", (0.020, WAIST_RY + 0.016, 0.814), (0.072, 0.016, 0.038), mats["mat_dark"], bevel=0.004))
    parts.append(make_bevel_box("shark_clasp_tab", (-0.018, WAIST_RY + 0.020, 0.814), (0.022, 0.010, 0.026), mats["mat_accent"], bevel=0.003))

    rparts = []
    leg_rings = [
        superellipse_ring((0.114, 0.002, 0.695), 0.106, 0.112, 16, 2.2),
        superellipse_ring((0.132, 0.016, 0.580), 0.104, 0.110, 16, 2.2),
        superellipse_ring((0.136, 0.034, 0.470), 0.090, 0.096, 16, 2.3, tilt_x=-6),
        superellipse_ring((0.135, 0.016, 0.360), 0.084, 0.088, 16, 2.2),
        superellipse_ring((0.135, 0.005, 0.252), 0.080, 0.084, 16, 2.2),
        superellipse_ring((0.135, 0.002, 0.228), 0.070, 0.072, 16, 2.2),
        superellipse_ring((0.135, 0.000, ANKLE_Z), ANKLE_R, ANKLE_R * 1.02, 16, 2.2),
    ]
    rparts.append(make_loft("shark_leg", leg_rings, mats["mat_secondary"]))

    rparts.append(make_loft("shark_cuff", [
        superellipse_ring((0.135, 0.000, ANKLE_Z), ANKLE_R + 0.004, ANKLE_R + 0.005, 14, 2.3),
        superellipse_ring((0.135, 0.002, 0.236), 0.075, 0.077, 14, 2.3),
    ], mats["mat_dark"]))

    # Angular Shark Fin-Chevron side panels + dark recessed gill piping + coral chevrons
    rparts.append(make_bevel_box(
        "shark_fin_panel_upper", (0.234, 0.014, 0.580), (0.024, 0.098, 0.155),
        mats["mat_secondary"], rot=(12, -8, 8), bevel=0.005, taper_top=(0.8, 0.65), taper_bot=(1.0, 1.15)
    ))
    for idx, zz in enumerate((0.620, 0.582, 0.544)):
        rparts.append(make_bevel_box(
            f"shark_gill_ch_{idx}", (0.244, 0.020, zz), (0.010, 0.074, 0.022),
            mats["mat_dark"], rot=(24, -8, 8), bevel=0.002
        ))
        rparts.append(make_bevel_box(
            f"shark_gill_{idx}", (0.248, 0.020, zz), (0.008, 0.064, 0.012),
            mats["mat_accent"], rot=(24, -8, 8), bevel=0.002
        ))
    rparts.append(make_bevel_box(
        "shark_fin_panel_calf", (0.214, 0.010, 0.340), (0.022, 0.076, 0.130),
        mats["mat_secondary"], rot=(-18, 4, 6), bevel=0.005, taper_top=(0.9, 1.1), taper_bot=(0.7, 0.55)
    ))
    rparts.append(make_bevel_box(
        "shark_tooth_trim", (0.225, 0.036, 0.345), (0.010, 0.016, 0.115),
        mats["mat_white"], rot=(-18, 4, 12), bevel=0.003
    ))

    # Matte articulated ribbed knee gussets cleanly offset outside knee (+10mm)
    for idx, (dz, dy) in enumerate(((0.036, 0.004), (0.0, 0.008), (-0.036, 0.002))):
        rparts.append(make_curved_plate(
            f"knee_gusset_{idx}", (0.136, 0.034 + dy, 0.472 + dz),
            0.104, 0.112, 0.026, 38, 142, 0.014, mats["mat_dark"], segs=8, tilt_x=-6
        ))
    rparts.append(make_curved_plate(
        "knee_accent_bar", (0.136, 0.038, 0.520),
        0.106, 0.114, 0.014, 48, 132, 0.010, mats["mat_accent"], segs=6, tilt_x=-6
    ))

    parts.extend(mirror_list(rparts))
    return parts


# =============================================================================
# 5. CYBER-DROID MECH LEGS
# =============================================================================

def build_bottom_cyber_legs(mats):
    """Beveled armored thigh & shin plates, exposed dark mechanical knee-joints & glowing neon power strips."""
    parts = []
    # Armored pelvic chassis + faceted front codpiece
    parts.append(build_pelvis_core(mats["mat_dark"], rx_hip=0.194, ry_hip=0.126, z_crotch=0.625, power=2.8))
    parts.append(build_belt_ring(mats["mat_secondary"], z_bot=0.790, z_top=0.838, rx=WAIST_RX + 0.008, ry=WAIST_RY + 0.008))
    # Front pelvis armor plate + glowing core
    parts.append(make_bevel_box("mech_codpiece", (0.0, 0.128, 0.720), (0.138, 0.048, 0.145), mats["mat_primary"], rot=(10, 0, 0), bevel=0.010, taper_bot=(0.55, 0.75)))
    parts.append(make_bevel_box("mech_belt_core", (0.0, WAIST_RY + 0.016, 0.812), (0.064, 0.018, 0.034), mats["mat_emissive"], bevel=0.004))

    rparts = []
    # Exposed dark mechanical endoskeleton leg core (clearly visible at hips, knees, ankles!)
    endo_rings = [
        superellipse_ring((0.125, 0.000, 0.680), 0.068, 0.070, 10, 2.4),
        superellipse_ring((0.134, 0.014, 0.575), 0.062, 0.064, 10, 2.4),
        superellipse_ring((0.136, 0.030, 0.472), 0.056, 0.058, 10, 2.4),
        superellipse_ring((0.135, 0.014, 0.360), 0.054, 0.056, 10, 2.4),
        superellipse_ring((0.135, 0.000, ANKLE_Z), ANKLE_R, ANKLE_R, 12, 2.4),
    ]
    rparts.append(make_loft("mech_endo", endo_rings, mats["mat_dark"]))

    # Beveled armored THIGH plates (front-outer cowling + rear plate with gap showing endoskeleton)
    rparts.append(make_curved_plate(
        "mech_thigh_front", (0.134, 0.016, 0.605), 0.106, 0.114, 0.175,
        -15, 135, 0.022, mats["mat_primary"], segs=7, tilt_x=-4, taper_bot=0.88
    ))
    rparts.append(make_curved_plate(
        "mech_thigh_back", (0.134, 0.008, 0.600), 0.098, 0.102, 0.155,
        195, 330, 0.018, mats["mat_secondary"], segs=6, taper_bot=0.90
    ))
    # Glowing neon power strip on outer thigh armor
    rparts.append(make_bevel_box(
        "mech_thigh_glow", (0.236, 0.032, 0.605), (0.012, 0.022, 0.132),
        mats["mat_emissive"], rot=(4, -6, 10), bevel=0.003
    ))

    # EXPOSED MECHANICAL KNEE JOINT (transverse servo drum + chrome axle cap + rear hydraulic piston!)
    # Servo cylinder along X axis
    knee_drum_rings = [
        superellipse_ring((0.0, 0.0, -0.072), 0.044, 0.044, 12, 2.2),
        superellipse_ring((0.0, 0.0,  0.072), 0.044, 0.044, 12, 2.2),
    ]
    drum = make_loft("mech_knee_drum", knee_drum_rings, mats["mat_secondary"])
    drum.rotation_euler = Euler((0, math.radians(90), 0), 'XYZ')
    drum.location = Vector((0.136, 0.026, 0.472))
    rparts.append(drum)

    # Outer chrome servo cap + glowing cyan core ring
    rparts.append(make_bevel_box("mech_knee_cap", (0.214, 0.026, 0.472), (0.018, 0.054, 0.054), mats["mat_metal"], bevel=0.006))
    rparts.append(make_bevel_box("mech_knee_led", (0.223, 0.026, 0.472), (0.008, 0.026, 0.026), mats["mat_emissive"], bevel=0.003))
    # Angular knee-cap shield hovering cleanly in front of joint
    rparts.append(make_bevel_box("mech_kneecap_shield", (0.136, 0.102, 0.478), (0.092, 0.036, 0.088), mats["mat_accent"], rot=(-12, 0, 0), bevel=0.008, taper_bot=(0.75, 0.85)))
    # Exposed outer actuator with a dark jack body and bright piston rod.
    rparts.append(make_tube("mech_actuator", [(0.220, -0.029, 0.544), (0.218, -0.031, 0.486)],
                            [0.024, 0.020], mats["mat_dark"], segs=8))
    rparts.append(make_tube("mech_piston", [(0.218, -0.031, 0.487), (0.214, -0.042, 0.390)],
                            [0.012, 0.012], mats["mat_metal"], segs=8))

    # Beveled armored SHIN GREAVES + glowing front/side power strips
    rparts.append(make_curved_plate(
        "mech_shin_greave", (0.135, 0.014, 0.318), 0.096, 0.108, 0.195,
        -10, 145, 0.022, mats["mat_primary"], segs=7, tilt_x=5, taper_bot=0.84
    ))
    rparts.append(make_bevel_box(
        "mech_shin_crest", (0.135, 0.112, 0.325), (0.044, 0.024, 0.165),
        mats["mat_white"], rot=(6, 0, 0), bevel=0.006, taper_bot=(0.68, 0.8)
    ))
    rparts.append(make_bevel_box(
        "mech_shin_glow", (0.135, 0.123, 0.330), (0.014, 0.010, 0.125),
        mats["mat_emissive"], rot=(6, 0, 0), bevel=0.002
    ))
    # Ankle collar actuator
    rparts.append(make_curved_plate(
        "mech_ankle_guard", (0.135, 0.004, 0.205), 0.082, 0.086, 0.044,
        -30, 210, 0.014, mats["mat_secondary"], segs=8
    ))

    parts.extend(mirror_list(rparts))
    return parts


# =============================================================================
# 6. RETRO STREET DENIM
# =============================================================================

def build_bottom_denim_cuff(mats):
    """Stylized relaxed-fit cuffed jeans with pocket stitching seams, leather belt, metallic wallet chain loop on hip."""
    parts = []
    parts.append(build_pelvis_core(mats["mat_secondary"], rx_hip=0.208, ry_hip=0.136, z_crotch=0.618))

    # Classic saddle-tan leather belt + 5 denim belt loops + rectangular metal buckle
    parts.append(build_belt_ring(mats["mat_accent"], z_bot=0.790, z_top=0.834, rx=WAIST_RX + 0.010, ry=WAIST_RY + 0.010))
    for ang_deg in (-145, -90, -35, 35, 145):
        ang = math.radians(ang_deg)
        lx = math.cos(ang) * (WAIST_RX + 0.013)
        ly = math.sin(ang) * (WAIST_RY + 0.013)
        parts.append(make_bevel_box(
            f"denim_loop_{ang_deg}", (lx, ly, 0.812), (0.016, 0.014, 0.050),
            mats["mat_primary"], rot=(0, 0, ang_deg - 90), bevel=0.003
        ))
    # Classic hollow-look buckle frame + metal pin
    parts.append(make_bevel_box("denim_buckle", (0.0, WAIST_RY + 0.017, 0.812), (0.056, 0.014, 0.042), mats["mat_metal"], bevel=0.004))
    parts.append(make_bevel_box("denim_buckle_in", (0.0, WAIST_RY + 0.020, 0.812), (0.032, 0.010, 0.022), mats["mat_accent"], bevel=0.002))
    # Front fly placket seam & top denim button
    parts.append(make_bevel_box("denim_fly", (0.006, 0.134, 0.728), (0.026, 0.012, 0.115), mats["mat_secondary"], rot=(6, 0, 0), bevel=0.003))
    parts.append(make_bevel_box("denim_button", (0.0, WAIST_RY + 0.010, 0.778), (0.016, 0.010, 0.016), mats["mat_metal"], bevel=0.003))

    # METALLIC WALLET CHAIN LOOP ON RIGHT HIP (+X, visible in 3/4 hero shot!)
    # Sculpted catenary of interlocking metallic chain links sweeping from front belt loop to back pocket!
    chain_curve = [
        (0.155,  0.108, 0.798),
        (0.206,  0.094, 0.730),
        (0.236,  0.056, 0.652),
        (0.246,  0.002, 0.605),
        (0.236, -0.052, 0.618),
        (0.204, -0.098, 0.668),
        (0.150, -0.132, 0.715),
    ]
    # Main chain body + chunky alternating sculpted link beads so it reads unmistakably as a metal chain!
    parts.append(make_tube("wallet_chain_core", chain_curve, 0.0065, mats["mat_metal"], segs=6))
    for i in range(len(chain_curve) - 1):
        p0, p1 = Vector(chain_curve[i]), Vector(chain_curve[i + 1])
        for sub in (0.25, 0.75):
            pm = p0.lerp(p1, sub)
            d = (p1 - p0).normalized()
            rot_e = d.to_track_quat('Z', 'Y').to_euler()
            link = make_bevel_box(f"chain_link_{i}_{sub}", pm, (0.014, 0.022, 0.024), mats["mat_metal"], bevel=0.004)
            link.rotation_euler = rot_e
            parts.append(link)
    # Second inner shorter chain strand for extra skate/street swagger!
    chain2 = [
        (0.155,  0.108, 0.795),
        (0.214,  0.072, 0.708),
        (0.228,  0.004, 0.658),
        (0.206, -0.072, 0.684),
        (0.150, -0.132, 0.718),
    ]
    parts.append(make_tube("wallet_chain_inner", chain2, 0.0055, mats["mat_metal"], segs=6))

    rparts = []
    # Relaxed-fit straight-cut denim leg (smooth hip-to-thigh transition)
    leg_rings = [
        superellipse_ring((0.114, 0.002, 0.698), 0.106, 0.112, 16, 2.2),
        superellipse_ring((0.132, 0.014, 0.575), 0.106, 0.110, 16, 2.2),
        superellipse_ring((0.136, 0.030, 0.470), 0.100, 0.104, 16, 2.2, tilt_x=-5),
        superellipse_ring((0.135, 0.014, 0.365), 0.098, 0.102, 16, 2.2),
        superellipse_ring((0.135, 0.005, 0.275), 0.096, 0.100, 16, 2.2),
        superellipse_ring((0.135, 0.002, 0.210), 0.092, 0.096, 16, 2.2),
    ]
    rparts.append(make_loft("denim_leg", leg_rings, mats["mat_secondary"]))
    rparts.append(build_ankle_seam_core(mats["mat_dark"], r=ANKLE_R))

    # Thick rolled-up selvedge CUFF at bottom
    cuff_rings = [
        superellipse_ring((0.135, 0.004, 0.206), 0.104, 0.108, 16, 2.3),
        superellipse_ring((0.135, 0.005, 0.240), 0.110, 0.114, 16, 2.3),
        superellipse_ring((0.135, 0.005, 0.278), 0.106, 0.110, 16, 2.3),
    ]
    rparts.append(make_loft("denim_rolled_cuff", cuff_rings, mats["mat_white"]))

    # Reinforced workwear denim knee patch with crisp contrast bevel + stitched top/bottom welt seams!
    rparts.append(make_curved_plate(
        "denim_knee_patch", (0.136, 0.030, 0.472), 0.112, 0.116, 0.098,
        52, 128, 0.013, mats["mat_secondary"], segs=8, tilt_x=-5
    ))
    for dz_s in (0.044, -0.044):
        rparts.append(make_curved_plate(
            f"denim_knee_stitch_{dz_s:.2f}", (0.136, 0.030, 0.472 + dz_s), 0.115, 0.119, 0.009,
            55, 125, 0.005, mats["mat_accent"], segs=6, tilt_x=-5
        ))

    # Front scoop pocket seam + metal pocket rivets + back patch pocket
    rparts.append(make_tube("front_pocket_seam", [
        (0.092, 0.132, 0.778),
        (0.145, 0.114, 0.742),
        (0.196, 0.074, 0.728),
    ], 0.006, mats["mat_white"], segs=6))
    rparts.append(make_bevel_box("pocket_rivet", (0.194, 0.077, 0.730), (0.012, 0.012, 0.012), mats["mat_metal"], bevel=0.003))
    rparts.append(make_bevel_box(
        "back_pocket", (0.105, -0.142, 0.708), (0.106, 0.018, 0.112),
        mats["mat_secondary"], rot=(-6, 0, -14), bevel=0.005, taper_bot=(0.82, 1.0)
    ))
    # Outer leg contrast stitch seam
    rparts.append(make_tube("denim_outseam", [
        (0.216, 0.002, 0.740),
        (0.238, 0.014, 0.575),
        (0.236, 0.030, 0.470),
        (0.232, 0.014, 0.365),
        (0.230, 0.005, 0.280),
    ], 0.0045, mats["mat_accent"], segs=5))

    parts.extend(mirror_list(rparts))
    return parts


# =============================================================================
# 7. ALPINE YETI FUR LEGS (Chunky Staggered Overlapping Sculpted Fur Clumps!)
# =============================================================================

def build_bottom_yeti_fur(mats):
    """Chunky, staggered, overlapping sculpted shaggy fur clumps over thick furry legs + utility belt."""
    parts = []
    parts.append(build_pelvis_core(mats["mat_white"], rx_hip=0.222, ry_hip=0.148, z_crotch=0.605))

    # Rugged alpine leather utility belt + forged iron buckle + twin leather pouches
    parts.append(build_belt_ring(mats["mat_accent"], z_bot=0.785, z_top=0.838, rx=WAIST_RX + 0.016, ry=WAIST_RY + 0.016))
    parts.append(make_bevel_box("yeti_buckle", (0.0, WAIST_RY + 0.024, 0.812), (0.078, 0.022, 0.056), mats["mat_metal"], bevel=0.006))
    parts.append(make_bevel_box("yeti_buckle_gem", (0.0, WAIST_RY + 0.032, 0.812), (0.026, 0.010, 0.026), mats["mat_emissive"], bevel=0.003))

    # Sculpted overhanging waist fur tufts below belt (no thin lampshade cone!)
    for i in range(8):
        ang = (2.0 * math.pi * i) / 8
        ca, sa = math.cos(ang), math.sin(ang)
        p0 = (ca * 0.195, sa * 0.138, 0.785)
        p1 = (ca * 0.236, sa * 0.166, 0.675)
        tmat = mats["mat_white"] if i % 2 == 0 else mats["mat_primary"]
        parts.append(make_fur_tuft(f"yeti_waist_tuft_{i}", p0, p1, 0.052, 0.064, tmat, segs=6))

    rparts = []
    # Side leather utility pouch hanging from belt
    rparts.append(make_bevel_box(
        "yeti_belt_pouch", (0.222, 0.042, 0.768), (0.048, 0.078, 0.088),
        mats["mat_accent"], rot=(0, -10, 12), bevel=0.010
    ))
    rparts.append(make_bevel_box(
        "yeti_pouch_clasp", (0.248, 0.044, 0.768), (0.012, 0.022, 0.026),
        mats["mat_metal"], bevel=0.003
    ))

    # Thick organic inner fur leg core
    core_rings = [
        superellipse_ring((0.120, 0.002, 0.690), 0.122, 0.126, 12, 2.1),
        superellipse_ring((0.132, 0.016, 0.565), 0.124, 0.128, 12, 2.1),
        superellipse_ring((0.136, 0.032, 0.460), 0.116, 0.120, 12, 2.1, tilt_x=-5),
        superellipse_ring((0.135, 0.014, 0.340), 0.120, 0.124, 12, 2.1),
        superellipse_ring((0.135, 0.004, 0.230), 0.122, 0.126, 12, 2.1),
        superellipse_ring((0.135, 0.000, ANKLE_Z), ANKLE_R + 0.010, ANKLE_R + 0.010, 12, 2.1),
    ]
    rparts.append(make_loft("yeti_leg_core", core_rings, mats["mat_primary"]))
    rparts.append(build_ankle_seam_core(mats["mat_dark"], r=ANKLE_R))

    # Long sweeping locks vary in length and stay clear of the inside leg seam.
    tiers = [
        (0.704, 0.490, 0.132, 0.015, 0.145, 0.0),
        (0.573, 0.349, 0.136, 0.026, 0.140, 24.0),
        (0.431, 0.205, 0.136, 0.012, 0.140, 9.0),
    ]
    for row, (top, end, cx, cy, radius, phase) in enumerate(tiers):
        for column in range(6):
            angle = math.radians(phase + column * 60)
            x0, y0 = math.cos(angle), math.sin(angle)
            x1, y1 = math.cos(angle + 0.19), math.sin(angle + 0.19)
            inner = x0 < -0.45
            reach = radius * (0.74 if inner else 1.0)
            z_jitter = (column % 3 - 1) * 0.020
            p0 = (cx + x0 * 0.093, cy + y0 * 0.101, top + z_jitter)
            p1 = (cx + x1 * reach, cy + y1 * reach, max(end - z_jitter, 0.190))
            mat = mats["mat_primary"] if (column + row * 2) % 5 == 1 else mats["mat_white"]
            rparts.append(make_fur_tuft(f"yeti_fur_lock_{row}_{column}", p0, p1,
                                        0.041 if inner else 0.053, 0.036, mat, segs=6))

    parts.extend(mirror_list(rparts))
    return parts


# =============================================================================
# 8. FROST VIKING BREECHES
# =============================================================================

def build_bottom_viking_breeches(mats):
    """Layered fur-trimmed armored tassets/belt skirt over sturdy quilted trousers & strapped leather shin wraps."""
    parts = []
    parts.append(build_pelvis_core(mats["mat_secondary"], rx_hip=0.214, ry_hip=0.140, z_crotch=0.615))

    parts.append(build_belt_ring(mats["mat_dark"], z_bot=0.778, z_top=0.838, rx=WAIST_RX + 0.015, ry=WAIST_RY + 0.015))
    parts.append(make_bevel_box("viking_buckle_rim", (0.0, WAIST_RY + 0.023, 0.808), (0.088, 0.022, 0.064), mats["mat_accent"], bevel=0.007))
    parts.append(make_bevel_box("viking_rune_core", (0.0, WAIST_RY + 0.032, 0.808), (0.034, 0.010, 0.034), mats["mat_emissive"], rot=(0, 45, 0), bevel=0.003))

    def pelt_mod(a, i, segs):
        return 1.12 if (i % 2 == 0) else 0.92

    parts.append(make_loft("viking_fur_trim", [
        superellipse_ring((0, 0.0, 0.720), 0.242, 0.168, 16, 2.3, radial_mod=pelt_mod),
        superellipse_ring((0, 0.0, 0.782), 0.208, 0.144, 16, 2.3),
    ], mats["mat_secondary"]))

    parts.append(make_bevel_box("viking_front_tasset", (0.0, 0.158, 0.655), (0.128, 0.024, 0.195), mats["mat_dark"], rot=(10, 0, 0), bevel=0.006, taper_bot=(0.76, 0.9)))
    parts.append(make_bevel_box("viking_front_plate", (0.0, 0.168, 0.665), (0.094, 0.016, 0.135), mats["mat_metal"], rot=(10, 0, 0), bevel=0.005, taper_bot=(0.72, 0.9)))
    parts.append(make_bevel_box("viking_front_gold", (0.0, 0.174, 0.590), (0.082, 0.014, 0.024), mats["mat_accent"], rot=(10, 0, 0), bevel=0.004))

    rparts = []
    rparts.append(make_curved_plate(
        "viking_side_tasset_base", (0.02, 0.0, 0.655), 0.236, 0.168, 0.195,
        -48, 48, 0.022, mats["mat_dark"], segs=7, tilt_y=-8, taper_bot=1.10
    ))
    rparts.append(make_curved_plate(
        "viking_side_tasset_steel", (0.02, 0.0, 0.665), 0.246, 0.176, 0.125,
        -38, 38, 0.016, mats["mat_metal"], segs=6, tilt_y=-8, taper_bot=1.08
    ))
    rparts.append(make_curved_plate(
        "viking_side_tasset_gold", (0.02, 0.0, 0.596), 0.252, 0.180, 0.022,
        -40, 40, 0.014, mats["mat_accent"], segs=6, tilt_y=-8
    ))

    leg_rings = [
        superellipse_ring((0.118, 0.002, 0.685), 0.114, 0.118, 14, 2.3),
        superellipse_ring((0.134, 0.016, 0.565), 0.116, 0.120, 14, 2.3),
        superellipse_ring((0.136, 0.032, 0.468), 0.098, 0.104, 14, 2.3, tilt_x=-5),
        superellipse_ring((0.135, 0.014, 0.360), 0.082, 0.086, 14, 2.2),
        superellipse_ring((0.135, 0.004, 0.255), 0.074, 0.078, 14, 2.2),
        superellipse_ring((0.135, 0.000, ANKLE_Z), ANKLE_R, ANKLE_R * 1.02, 14, 2.2),
    ]
    rparts.append(make_loft("viking_trouser", leg_rings, mats["mat_secondary"]))

    rparts.append(make_loft("viking_knee_fur", [
        superellipse_ring((0.136, 0.024, 0.415), 0.104, 0.108, 12, 2.2, radial_mod=pelt_mod),
        superellipse_ring((0.136, 0.028, 0.455), 0.096, 0.100, 12, 2.2),
    ], mats["mat_white"]))

    for idx, (zz, cy, rad, tilt) in enumerate((
        (0.392, 0.018, 0.092,  10),
        (0.340, 0.012, 0.087, -10),
        (0.288, 0.007, 0.083,  10),
        (0.236, 0.003, 0.079, -10),
    )):
        rparts.append(make_loft(f"shin_wrap_{idx}", [
            superellipse_ring((0.135, cy, zz - 0.020), rad, rad * 1.03, 12, 2.3, tilt_x=tilt),
            superellipse_ring((0.135, cy, zz + 0.020), rad * 1.03, rad * 1.05, 12, 2.3, tilt_x=tilt),
        ], mats["mat_dark"]))
        rparts.append(make_bevel_box(
            f"shin_stud_{idx}", (0.135 + rad + 0.004, cy + 0.008, zz), (0.010, 0.018, 0.018),
            mats["mat_accent"], bevel=0.003
        ))

    parts.extend(mirror_list(rparts))
    return parts


# =============================================================================
# 9. CYBER-SAMURAI HAKAMA (Smooth Subdivided Pleated Cloth + Sculpted Obi Knot!)
# =============================================================================

def build_bottom_samurai_hakama(mats):
    """Smooth-shaded wide-cut cloth hakama with crisp vertical pleats, sculpted obi sash knot, non-clipping sash tail & suneate."""
    parts = []
    parts.append(build_pelvis_core(mats["mat_primary"], rx_hip=0.218, ry_hip=0.144, z_crotch=0.585))

    # Wide Cyber Obi Sash around waist (Z = 0.74 to 0.84) with glowing neon trim
    parts.append(build_belt_ring(mats["mat_secondary"], z_bot=0.744, z_top=0.838, rx=WAIST_RX + 0.015, ry=WAIST_RY + 0.015))
    for zz in (0.762, 0.822):
        parts.append(build_belt_ring(mats["mat_emissive"], z_bot=zz - 0.005, z_top=zz + 0.005, rx=WAIST_RX + 0.020, ry=WAIST_RY + 0.020))

    # Sculpted 3D Waist Obi Sash Knot (central wrapped knot + flanking folded obi bow loops + gold crest!)
    parts.append(make_bevel_box("obi_knot_center", (0.0, WAIST_RY + 0.028, 0.792), (0.072, 0.036, 0.066), mats["mat_secondary"], bevel=0.010))
    for sx in (-1, 1):
        parts.append(make_bevel_box(
            f"obi_bow_loop_{sx}", (sx * 0.062, WAIST_RY + 0.022, 0.790), (0.068, 0.026, 0.048),
            mats["mat_accent"], rot=(0, sx * 14, -sx * 16), bevel=0.009, taper_top=(0.88, 0.90)
        ))
    parts.append(make_bevel_box("obi_crest", (0.0, WAIST_RY + 0.046, 0.792), (0.036, 0.012, 0.034), mats["mat_accent"], bevel=0.004))

    # Non-clipping flowing gold obi sash tail draping cleanly OUTSIDE the pleated hakama front!
    sash_pts = [
        (-0.036, WAIST_RY + 0.032, 0.772),
        (-0.052, 0.192, 0.695),
        (-0.064, 0.214, 0.600),
        (-0.072, 0.206, 0.510),
    ]
    parts.append(make_tube("obi_sash_tail", sash_pts, (0.022, 0.007), mats["mat_accent"], segs=6, power=3.2))

    rparts = []
    # Smooth-shaded, high-res (28 segs) wide-cut cloth hakama legs with graceful vertical pleats!
    def hakama_pleat(a, i, segs):
        # 5 deep architectural vertical cloth folds (smooth cosine profile, zero sharp 8-sided pumpkin facets!)
        return 1.0 + 0.068 * math.cos(5.0 * a) + 0.020 * math.cos(10.0 * a)

    hakama_rings = [
        superellipse_ring((0.120, 0.002, 0.725), 0.124, 0.128, 28, 2.2),
        superellipse_ring((0.138, 0.010, 0.640), 0.146, 0.144, 28, 2.2, radial_mod=hakama_pleat),
        superellipse_ring((0.148, 0.020, 0.545), 0.162, 0.156, 28, 2.2, radial_mod=hakama_pleat),
        superellipse_ring((0.148, 0.024, 0.478), 0.160, 0.154, 28, 2.2, radial_mod=hakama_pleat),
        # Graceful drape cinch into armored shin greaves
        superellipse_ring((0.149, 0.022, 0.432), 0.154, 0.147, 28, 2.2, radial_mod=hakama_pleat),
        superellipse_ring((0.142, 0.016, 0.366), 0.112, 0.110, 28, 2.2, radial_mod=hakama_pleat),
    ]
    rparts.append(make_loft("hakama_pleated_thigh", hakama_rings, mats["mat_primary"], smooth_angle=68.0))

    # Matching pleated gold hem trim following the EXACT same pleat wave (+5mm offset — ZERO clipping!)
    rparts.append(make_loft("hakama_hem_gold", [
        superellipse_ring((0.144, 0.018, 0.375), 0.123, 0.123, 28, 2.2, radial_mod=hakama_pleat),
        superellipse_ring((0.146, 0.020, 0.390), 0.135, 0.132, 28, 2.2, radial_mod=hakama_pleat),
    ], mats["mat_accent"], smooth_angle=68.0))

    # Fitted dark lower leg under shin armor down to ankle seam
    shin_core = [
        superellipse_ring((0.135, 0.016, 0.410), 0.082, 0.086, 12, 2.2),
        superellipse_ring((0.135, 0.006, 0.285), 0.074, 0.078, 12, 2.2),
        superellipse_ring((0.135, 0.000, ANKLE_Z), ANKLE_R, ANKLE_R * 1.02, 12, 2.2),
    ]
    rparts.append(make_loft("hakama_shin_core", shin_core, mats["mat_dark"]))

    # ARMORED CYBER SHIN GUARDS (Suneate): 3 vertical lamellar metal splints + glowing cyber binding straps
    for ang_deg, w_arc in ((90, 26), (48, 22), (132, 22)):
        rparts.append(make_curved_plate(
            f"suneate_splint_{ang_deg}", (0.135, 0.010, 0.305),
            0.094, 0.100, 0.205, ang_deg - w_arc, ang_deg + w_arc,
            0.015, mats["mat_metal"], segs=4, tilt_x=4, taper_bot=0.86
        ))
    for zz, rad in ((0.382, 0.098), (0.295, 0.091), (0.218, 0.084)):
        rparts.append(make_loft(f"suneate_strap_{zz:.2f}", [
            superellipse_ring((0.135, 0.008, zz - 0.009), rad, rad * 1.03, 12, 2.4),
            superellipse_ring((0.135, 0.008, zz + 0.009), rad, rad * 1.03, 12, 2.4),
        ], mats["mat_emissive"] if zz > 0.35 else mats["mat_accent"]))

    parts.extend(mirror_list(rparts))
    return parts


# =============================================================================
# 10. PUFFER QUILTED SNOW PANTS (Smooth Overlapping Chambers + Side Welt + Gaiter!)
# =============================================================================

def build_bottom_puffer_pants(mats):
    """Plush overlapping quilted down snow pants with outer side-seam welt & fitted dark ankle gaiter cuffs."""
    parts = []
    parts.append(build_pelvis_core(mats["mat_primary"], rx_hip=0.222, ry_hip=0.148, z_crotch=0.610))
    parts.append(build_belt_ring(mats["mat_dark"], z_bot=0.786, z_top=0.840, rx=WAIST_RX + 0.009, ry=WAIST_RY + 0.009))
    parts.append(make_bevel_box("puffer_buckle", (0.0, WAIST_RY + 0.016, 0.814), (0.064, 0.018, 0.042), mats["mat_accent"], bevel=0.005))
    parts.append(make_bevel_box("puffer_buckle_pin", (0.0, WAIST_RY + 0.024, 0.814), (0.024, 0.010, 0.022), mats["mat_metal"], bevel=0.003))

    # Softly quilted hip baffle ring
    parts.append(make_loft("puffer_hip_baffle", [
        superellipse_ring((0, 0.002, 0.675), 0.218, 0.146, 16, 2.2),
        superellipse_ring((0, 0.003, 0.728), 0.238, 0.162, 16, 2.2),
        superellipse_ring((0, 0.001, 0.780), 0.204, 0.138, 16, 2.2),
    ], mats["mat_primary"]))

    rparts = []
    # Continuous smooth-overlapping quilted down leg (5 plush chambers, gentle seams — NO hard donut pinch gaps!)
    chambers = [
        # (z_bot, z_top, cx, cy, r_seam, r_puff)
        (0.585, 0.688, 0.126, 0.008, 0.114, 0.134),
        (0.490, 0.585, 0.134, 0.020, 0.110, 0.132),
        (0.398, 0.490, 0.136, 0.032, 0.106, 0.128),  # knee chamber
        (0.308, 0.398, 0.135, 0.018, 0.104, 0.126),
        (0.228, 0.308, 0.135, 0.008, 0.106, 0.128),  # lower shin chamber
    ]
    # Build continuous quilted loft from top to bottom
    leg_rings = []
    for cidx, (zb, zt, cx, cy, rs, rpf) in enumerate(chambers):
        if cidx == 0:
            leg_rings.append(superellipse_ring((cx, cy, zt), rs, rs * 1.02, 16, 2.2))
        leg_rings.append(superellipse_ring((cx, cy, zb + (zt - zb) * 0.76), rpf * 0.96, rpf * 0.98, 16, 2.2))
        leg_rings.append(superellipse_ring((cx, cy, zb + (zt - zb) * 0.50), rpf, rpf * 1.03, 16, 2.2))
        leg_rings.append(superellipse_ring((cx, cy, zb + (zt - zb) * 0.24), rpf * 0.96, rpf * 0.98, 16, 2.2))
        leg_rings.append(superellipse_ring((cx, cy, zb), rs, rs * 1.02, 16, 2.2))
    rparts.append(make_loft("puffer_leg_continuous", leg_rings, mats["mat_primary"], smooth_angle=52.0))

    # Contrast reinforced navy knee chamber cleanly offset +6mm over knee baffle (exact 5-ring match!)
    rparts.append(make_loft("puffer_knee_contrast", [
        superellipse_ring((0.136, 0.032, 0.400), 0.112, 0.115, 16, 2.2),
        superellipse_ring((0.136, 0.032, 0.420), 0.129, 0.132, 16, 2.2),
        superellipse_ring((0.136, 0.032, 0.444), 0.134, 0.138, 16, 2.2),
        superellipse_ring((0.136, 0.032, 0.468), 0.129, 0.132, 16, 2.2),
        superellipse_ring((0.136, 0.032, 0.488), 0.112, 0.115, 16, 2.2),
    ], mats["mat_secondary"], smooth_angle=52.0))

    rparts.append(make_tube("puffer_knee_ember",
        [(0.051, 0.141, 0.448), (0.095, 0.159, 0.467), (0.133, 0.174, 0.432),
         (0.177, 0.165, 0.469), (0.224, 0.139, 0.446)],
        0.011, mats["mat_accent"], segs=7))

    # Clean vertical outer side-seam welt running smoothly from hip to gaiter cuff!
    welt_pts = [
        (0.224, 0.004, 0.740),
        (0.260, 0.008, 0.635),
        (0.266, 0.020, 0.535),
        (0.268, 0.032, 0.444),
        (0.262, 0.018, 0.352),
        (0.263, 0.008, 0.268),
        (0.228, 0.004, 0.218),
    ]
    rparts.append(make_tube("puffer_side_welt", welt_pts, (0.009, 0.014), mats["mat_secondary"], segs=6, power=2.8))

    # Fitted dark ankle gaiter cuff tucked cleanly below the bottom quilted chamber (Z=0.18 to 0.238)!
    rparts.append(make_loft("puffer_ankle_gaiter", [
        superellipse_ring((0.135, 0.000, ANKLE_Z), ANKLE_R + 0.006, ANKLE_R + 0.008, 14, 2.3),
        superellipse_ring((0.135, 0.004, 0.214), 0.088, 0.092, 14, 2.3),
        superellipse_ring((0.135, 0.006, 0.238), 0.102, 0.106, 14, 2.3),
    ], mats["mat_dark"]))
    # Crisp white elastic snow-gaiter rim accent
    rparts.append(make_loft("puffer_gaiter_trim", [
        superellipse_ring((0.135, 0.001, 0.184), ANKLE_R + 0.009, ANKLE_R + 0.011, 14, 2.3),
        superellipse_ring((0.135, 0.002, 0.196), ANKLE_R + 0.011, ANKLE_R + 0.013, 14, 2.3),
    ], mats["mat_white"]))
    rparts.append(build_ankle_seam_core(mats["mat_dark"], r=ANKLE_R))

    # Yellow contrast thigh zip-pull + outer gaiter cinch tab
    rparts.append(make_bevel_box(
        "puffer_thigh_zip", (0.266, 0.030, 0.555), (0.012, 0.020, 0.092),
        mats["mat_accent"], rot=(8, -6, 12), bevel=0.004
    ))
    rparts.append(make_bevel_box(
        "puffer_cuff_tab", (0.228, 0.012, 0.214), (0.018, 0.042, 0.022),
        mats["mat_accent"], bevel=0.005
    ))

    parts.extend(mirror_list(rparts))
    return parts


# =============================================================================
# REGISTRY & EXPORT PIPELINE
# =============================================================================

BOTTOM_BUILDERS = [
    ("bottom_alpine_pants",    build_bottom_alpine_pants),
    ("bottom_baggy_cargo",     build_bottom_baggy_cargo),
    ("bottom_dj_track",        build_bottom_dj_track),
    ("bottom_shark_joggers",   build_bottom_shark_joggers),
    ("bottom_cyber_legs",      build_bottom_cyber_legs),
    ("bottom_denim_cuff",      build_bottom_denim_cuff),
    ("bottom_yeti_fur",        build_bottom_yeti_fur),
    ("bottom_viking_breeches", build_bottom_viking_breeches),
    ("bottom_samurai_hakama",  build_bottom_samurai_hakama),
    ("bottom_puffer_pants",    build_bottom_puffer_pants),
]


def export_all_glbs(selected=None):
    os.makedirs(EXPORT_DIR, exist_ok=True)
    report = []

    for asset_name, builder_fn in BOTTOM_BUILDERS:
        if selected and asset_name not in selected:
            continue
        clear_scene()
        mats = create_materials(SHOWCASE_PALETTES.get(asset_name))
        parts = builder_fn(mats)
        joined = apply_modifiers_and_join(parts, asset_name)

        # Verify triangle count & bounding box
        bm = bmesh.new()
        bm.from_mesh(joined.data)
        bmesh.ops.triangulate(bm, faces=bm.faces)
        tri_count = len(bm.faces)
        zs = [v.co.z for v in bm.verts]
        z_min, z_max = min(zs), max(zs)
        bm.free()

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
        report.append((asset_name, tri_count, size_kb, z_min, z_max))
        print(f"[EXPORT] {asset_name}.glb -> {tri_count} tris, {size_kb:.1f} KB, Z=[{z_min:.3f}, {z_max:.3f}]")

    return report


# =============================================================================
# CYCLES STUDIO 2x5 CONTACT SHEET RENDERING
# =============================================================================

def setup_studio_scene(width=1600, height=900, samples=32):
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
        'AgX' if 'AgX' in [i.identifier for i in scene.view_settings.bl_rna.properties['view_transform'].enum_items]
        else 'Filmic'
    )
    scene.view_settings.exposure = -0.10

    # Deep cinematic studio backdrop so bright fabrics, metals & neon emissives POP!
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


def add_camera(loc, target, lens=44.0):
    cdata = bpy.data.cameras.new("StudioCam")
    cdata.lens = lens
    cobj = bpy.data.objects.new("StudioCam", cdata)
    bpy.context.collection.objects.link(cobj)
    cobj.location = Vector(loc)
    direction = Vector(target) - Vector(loc)
    cobj.rotation_euler = direction.to_track_quat('-Z', 'Y').to_euler()
    bpy.context.scene.camera = cobj
    return cobj


def render_bottoms_sheet(out_path):
    """Render all 10 bottoms in a crisp 2x5 studio contact sheet at 3/4 hero angle."""
    clear_scene()
    scene = setup_studio_scene(1600, 900, samples=32)

    col_spacing = 0.68
    start_x = -col_spacing * 2.0
    row_z_offsets = [0.80, 0.00]  # Top row (0..4), Bottom row (5..9)

    for idx, (bname, bfn) in enumerate(BOTTOM_BUILDERS):
        row = idx // 5
        col = idx % 5
        cx = start_x + col * col_spacing
        cz = row_z_offsets[row]

        bmats = create_materials(SHOWCASE_PALETTES.get(bname))
        bparts = bfn(bmats)
        bobj = apply_modifiers_and_join(bparts, f"render_{bname}")
        bobj.location = Vector((cx, 0.0, cz))
        # Rotate -28 deg around Z so front (+Y) AND outer right side (+X: pockets, chains, fins, stripes) face camera!
        bobj.rotation_euler = Euler((0, 0, math.radians(-28.0)), 'XYZ')

    # Dramatic 3-Point + Strong Rim Lighting
    add_area_light("KeyLight",  (3.6,  5.2, 3.6), (0.0, 0.0, 0.90), energy=950,  size=2.8, color=(1.0, 0.96, 0.90))
    add_area_light("FillLight", (-4.2, 3.8, 2.0), (0.0, 0.0, 0.90), energy=260,  size=3.6, color=(0.68, 0.84, 1.0))
    add_area_light("RimLight",  (-0.5, -3.8, 2.8), (0.0, 0.0, 0.95), energy=1200, size=4.2, color=(0.40, 0.82, 1.0))

    add_camera((0.0, 4.35, 0.96), (0.0, 0.0, 0.91), lens=42.0)

    scene.render.filepath = out_path
    bpy.ops.render.render(write_still=True)
    print(f"[RENDER] Saved bottoms 2x5 sheet -> {out_path}")


# =============================================================================
# CLI ENTRYPOINT
# =============================================================================

def main():
    argv = sys.argv
    if "--" in argv:
        argv = argv[argv.index("--") + 1:]
    else:
        argv = []

    parser = argparse.ArgumentParser(description="Build Apex Drop 10 modular bottoms GLBs")
    parser.add_argument("--version", default="v1", help="Render version suffix (e.g. v1, v2)")
    parser.add_argument("--critic-dir", default=DEFAULT_CRITIC_DIR, help="Output directory for critic contact sheet")
    parser.add_argument("--skip-export", action="store_true", help="Skip GLB export")
    parser.add_argument("--skip-render", action="store_true", help="Skip studio contact sheet render")
    parser.add_argument("--asset", action="append", choices=[key for key, _ in BOTTOM_BUILDERS])
    args = parser.parse_args(argv)

    if not args.skip_export:
        export_all_glbs(args.asset)

    if not args.skip_render:
        os.makedirs(args.critic_dir, exist_ok=True)
        sheet_path = os.path.join(args.critic_dir, f"bottoms_10_{args.version}.png")
        render_bottoms_sheet(sheet_path)


if __name__ == "__main__":
    main()
