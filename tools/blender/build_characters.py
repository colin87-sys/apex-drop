#!/usr/bin/env python3
"""
Apex Drop — Stylized Character Archetypes & Wacky Headgear 3D Generator (v2)
Blender 4.0.2 Python script.

Generates:
  - 6 Character Archetype Bodies (grounded at Z=0, neck pivot at Z=1.46, facing +Y -> glTF -Z)
  - 8 Wacky & Pro Headgear (centered at local origin (0,0,0) = neck pivot, facing +Y -> glTF -Z)
  - High-res (1600x900) Cycles studio contact sheets for visual QA.

Usage:
  blender --background --python tools/blender/build_characters.py -- --version v2
"""

import os
import sys
import math
import argparse
import bpy
import bmesh
from mathutils import Vector, Euler

# =============================================================================
# PATHS & CONFIGURATION
# =============================================================================

REPO_ROOT = "/home/antigravity/colin87-sys/apex-drop"
EXPORT_DIR = os.path.join(REPO_ROOT, "public", "assets", "wearables")
DEFAULT_CRITIC_DIR = (
    "/home/antigravity/.gemini/jetski/brain/"
    "v1/default/jetski_remote_agents_3p_devbox/"
    "6b4eeb67-5a15-43e7-8554-f83ced5b27d8/scratch/critic"
)

NECK_Z = 1.46

# Standardized material palette defaults (exact 7 names required by Three.js)
# Rich PBR separation: matte fabrics (0.72-0.84) vs glossy dark visors/trim vs crisp metals & punchy emissives
DEFAULT_PALETTE = {
    "mat_primary":   ((0.04, 0.36, 0.88, 1.0), 0.04, 0.72, None, 0.0),
    "mat_secondary": ((0.06, 0.08, 0.13, 1.0), 0.05, 0.78, None, 0.0),
    "mat_accent":    ((0.98, 0.28, 0.04, 1.0), 0.12, 0.34, None, 0.0),
    "mat_dark":      ((0.015, 0.018, 0.026, 1.0), 0.18, 0.18, None, 0.0),
    "mat_emissive":  ((0.02, 0.94, 1.00, 1.0), 0.10, 0.08, (0.02, 0.94, 1.00, 1.0), 5.5),
    "mat_metal":     ((0.76, 0.81, 0.88, 1.0), 0.92, 0.20, None, 0.0),
    "mat_white":     ((0.92, 0.94, 0.97, 1.0), 0.02, 0.36, None, 0.0),
}

# Rich, high-contrast showcase colorways per asset (stored as clean GLB defaults too)
SHOWCASE_PALETTES = {
    "body_human_pro": {
        "mat_primary":   ((0.03, 0.42, 0.92, 1.0), 0.05, 0.65, None, 0.0),
        "mat_secondary": ((0.07, 0.09, 0.14, 1.0), 0.04, 0.78, None, 0.0),
        "mat_accent":    ((1.00, 0.30, 0.03, 1.0), 0.12, 0.32, None, 0.0),
        "mat_dark":      ((0.02, 0.025, 0.035, 1.0), 0.15, 0.32, None, 0.0),
        "mat_emissive":  ((0.04, 0.95, 1.00, 1.0), 0.10, 0.08, (0.04, 0.95, 1.00, 1.0), 5.5),
    },
    "body_human_street": {
        "mat_primary":   ((0.78, 0.06, 0.15, 1.0), 0.02, 0.82, None, 0.0),
        "mat_secondary": ((0.09, 0.11, 0.14, 1.0), 0.03, 0.82, None, 0.0),
        "mat_accent":    ((0.98, 0.72, 0.06, 1.0), 0.08, 0.42, None, 0.0),
        "mat_dark":      ((0.02, 0.022, 0.03, 1.0), 0.12, 0.36, None, 0.0),
        "mat_emissive":  ((1.00, 0.74, 0.08, 1.0), 0.10, 0.10, (1.00, 0.74, 0.08, 1.0), 5.0),
    },
    "body_robot_cyber": {
        "mat_primary":   ((0.74, 0.80, 0.88, 1.0), 0.68, 0.22, None, 0.0),
        "mat_secondary": ((0.08, 0.11, 0.17, 1.0), 0.55, 0.30, None, 0.0),
        "mat_accent":    ((0.02, 0.68, 0.96, 1.0), 0.40, 0.22, None, 0.0),
        "mat_dark":      ((0.02, 0.025, 0.035, 1.0), 0.40, 0.28, None, 0.0),
        "mat_emissive":  ((0.02, 0.96, 1.00, 1.0), 0.10, 0.06, (0.02, 0.96, 1.00, 1.0), 6.5),
    },
    "body_yeti_beast": {
        "mat_primary":   ((0.68, 0.84, 0.94, 1.0), 0.02, 0.86, None, 0.0),
        "mat_secondary": ((0.07, 0.18, 0.26, 1.0), 0.06, 0.65, None, 0.0),
        "mat_accent":    ((1.00, 0.36, 0.04, 1.0), 0.10, 0.38, None, 0.0),
        "mat_dark":      ((0.02, 0.025, 0.035, 1.0), 0.12, 0.36, None, 0.0),
        "mat_white":     ((0.91, 0.95, 0.98, 1.0), 0.02, 0.82, None, 0.0),
        "mat_emissive":  ((0.12, 1.00, 0.58, 1.0), 0.10, 0.08, (0.12, 1.00, 0.58, 1.0), 5.5),
    },
    "body_alien_astro": {
        "mat_primary":   ((0.26, 0.08, 0.82, 1.0), 0.25, 0.28, None, 0.0),
        "mat_secondary": ((0.07, 0.06, 0.16, 1.0), 0.22, 0.42, None, 0.0),
        "mat_accent":    ((0.12, 0.96, 0.46, 1.0), 0.18, 0.24, None, 0.0),
        "mat_dark":      ((0.015, 0.018, 0.028, 1.0), 0.20, 0.20, None, 0.0),
        "mat_emissive":  ((0.16, 1.00, 0.44, 1.0), 0.10, 0.06, (0.16, 1.00, 0.44, 1.0), 6.2),
    },
    "body_plush_golem": {
        "mat_primary":   ((0.96, 0.64, 0.04, 1.0), 0.06, 0.42, None, 0.0),
        "mat_secondary": ((0.07, 0.13, 0.30, 1.0), 0.05, 0.72, None, 0.0),
        "mat_accent":    ((0.94, 0.10, 0.42, 1.0), 0.10, 0.34, None, 0.0),
        "mat_dark":      ((0.02, 0.022, 0.03, 1.0), 0.12, 0.35, None, 0.0),
        "mat_emissive":  ((1.00, 0.18, 0.54, 1.0), 0.10, 0.08, (1.00, 0.18, 0.54, 1.0), 5.5),
    },
    "head_pro_helmet": {
        "mat_primary":   ((0.04, 0.44, 0.94, 1.0), 0.24, 0.18, None, 0.0),
        "mat_accent":    ((1.00, 0.30, 0.04, 1.0), 0.18, 0.24, None, 0.0),
        "mat_dark":      ((0.015, 0.018, 0.026, 1.0), 0.15, 0.26, None, 0.0),
        "mat_emissive":  ((1.00, 0.42, 0.04, 1.0), 0.35, 0.06, (1.00, 0.34, 0.04, 1.0), 4.2),
    },
    "head_marshmello": {
        "mat_primary":   ((0.94, 0.95, 0.98, 1.0), 0.02, 0.26, None, 0.0),
        "mat_white":     ((0.94, 0.95, 0.98, 1.0), 0.02, 0.26, None, 0.0),
        "mat_accent":    ((0.98, 0.12, 0.52, 1.0), 0.20, 0.22, None, 0.0),
        "mat_dark":      ((0.012, 0.014, 0.02, 1.0), 0.18, 0.14, None, 0.0),
        "mat_emissive":  ((0.02, 0.96, 1.00, 1.0), 0.10, 0.06, (0.02, 0.96, 1.00, 1.0), 6.5),
    },
    "head_shark": {
        "mat_primary":   ((0.09, 0.36, 0.58, 1.0), 0.10, 0.30, None, 0.0),
        "mat_secondary": ((0.04, 0.16, 0.32, 1.0), 0.10, 0.34, None, 0.0),
        "mat_accent":    ((0.96, 0.20, 0.28, 1.0), 0.08, 0.32, None, 0.0),
        "mat_dark":      ((0.012, 0.015, 0.022, 1.0), 0.22, 0.10, None, 0.0),
        "mat_emissive":  ((1.00, 0.72, 0.04, 1.0), 0.15, 0.08, (1.00, 0.68, 0.02, 1.0), 5.5),
    },
    "head_crt_tv": {
        "mat_primary":   ((0.76, 0.72, 0.62, 1.0), 0.08, 0.38, None, 0.0),
        "mat_secondary": ((0.16, 0.18, 0.22, 1.0), 0.12, 0.48, None, 0.0),
        "mat_accent":    ((0.96, 0.28, 0.08, 1.0), 0.15, 0.26, None, 0.0),
        "mat_dark":      ((0.010, 0.014, 0.020, 1.0), 0.20, 0.08, None, 0.0),
        "mat_emissive":  ((0.06, 0.98, 0.76, 1.0), 0.10, 0.06, (0.06, 0.98, 0.76, 1.0), 6.2),
    },
    "head_cat_cyber": {
        "mat_primary":   ((0.12, 0.14, 0.21, 1.0), 0.45, 0.20, None, 0.0),
        "mat_accent":    ((0.98, 0.10, 0.62, 1.0), 0.25, 0.20, None, 0.0),
        "mat_dark":      ((0.010, 0.012, 0.018, 1.0), 0.30, 0.07, None, 0.0),
        "mat_emissive":  ((1.00, 0.08, 0.68, 1.0), 0.10, 0.06, (1.00, 0.08, 0.68, 1.0), 7.0),
    },
    "head_bear_beanie": {
        "mat_primary":   ((0.36, 0.17, 0.07, 1.0), 0.02, 0.80, None, 0.0),
        "mat_secondary": ((0.72, 0.50, 0.30, 1.0), 0.02, 0.76, None, 0.0),
        "mat_accent":    ((0.86, 0.12, 0.14, 1.0), 0.04, 0.78, None, 0.0),
        "mat_dark":      ((0.012, 0.014, 0.020, 1.0), 0.18, 0.12, None, 0.0),
        "mat_emissive":  ((0.04, 0.88, 1.00, 1.0), 0.30, 0.06, (0.04, 0.88, 1.00, 1.0), 4.5),
    },
    "head_viking": {
        "mat_primary":   ((0.15, 0.20, 0.30, 1.0), 0.35, 0.34, None, 0.0),
        "mat_secondary": ((0.30, 0.22, 0.16, 1.0), 0.02, 0.85, None, 0.0),
        "mat_accent":    ((0.92, 0.66, 0.12, 1.0), 0.88, 0.22, None, 0.0),
        "mat_metal":     ((0.72, 0.78, 0.86, 1.0), 0.92, 0.20, None, 0.0),
        "mat_dark":      ((0.010, 0.012, 0.018, 1.0), 0.15, 0.18, None, 0.0),
        "mat_emissive":  ((0.04, 0.88, 1.00, 1.0), 0.10, 0.06, (0.04, 0.88, 1.00, 1.0), 6.8),
    },
    "head_crown_flame": {
        "mat_primary":   ((0.06, 0.06, 0.10, 1.0), 0.18, 0.28, None, 0.0),
        "mat_secondary": ((0.12, 0.10, 0.18, 1.0), 0.18, 0.32, None, 0.0),
        "mat_accent":    ((1.00, 0.14, 0.52, 1.0), 0.25, 0.20, None, 0.0),
        "mat_dark":      ((0.012, 0.014, 0.022, 1.0), 0.28, 0.10, None, 0.0),
        "mat_metal":     ((0.98, 0.72, 0.10, 1.0), 0.95, 0.16, None, 0.0),
        "mat_emissive":  ((1.00, 0.14, 0.56, 1.0), 0.15, 0.06, (1.00, 0.14, 0.56, 1.0), 6.2),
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


# =============================================================================
# PROCEDURAL SCULPTING PRIMITIVES
# =============================================================================

def bezier_points(p0, p1, p2, p3, steps=10):
    """Sample a smooth cubic Bezier curve."""
    v0, v1, v2, v3 = Vector(p0), Vector(p1), Vector(p2), Vector(p3)
    out = []
    for i in range(steps + 1):
        t = i / steps
        mt = 1.0 - t
        p = (mt ** 3) * v0 + 3 * (mt ** 2) * t * v1 + 3 * mt * (t ** 2) * v2 + (t ** 3) * v3
        out.append(p)
    return out


def superellipse_ring(center, rx, ry, segs=16, power=2.0, y_front_scale=1.0,
                      y_back_scale=1.0, tilt_x=0.0, tilt_y=0.0, rot_z=0.0):
    """Generate a 3D ring of points using a superellipse profile (squircle/oval)."""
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
        v = rot @ Vector((px, py, 0.0))
        pts.append(Vector((cx + v.x, cy + v.y, cz + v.z)))
    return pts


def make_loft(name, rings, mat, cap_start=True, cap_end=True, subsurf=0,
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
        bev.segments = 2
        bev.limit_method = 'ANGLE'
        bev.angle_limit = math.radians(32.0)

    if subsurf > 0:
        sub = obj.modifiers.new("Subsurf", 'SUBSURF')
        sub.levels = subsurf
        sub.render_levels = subsurf

    set_smooth(obj, smooth_angle)
    return obj


def make_bevel_box(name, center, size, mat, rot=(0, 0, 0), bevel=0.015,
                   bevel_segs=2, taper_top=(1.0, 1.0), subsurf=0):
    """Create a beveled, optionally tapered stylized box/panel."""
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(mat)

    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    sx, sy, sz = size
    tx, ty = taper_top
    for v in bm.verts:
        x = v.co.x * sx
        y = v.co.y * sy
        z = v.co.z * sz
        if v.co.z > 0:
            x *= tx
            y *= ty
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

    if subsurf > 0:
        sub = obj.modifiers.new("Subsurf", 'SUBSURF')
        sub.levels = subsurf
        sub.render_levels = subsurf

    set_smooth(obj, 38.0)
    return obj


def make_tube(name, points, radii, mat, segs=10, cap_start=True, cap_end=True,
              power=2.0, subsurf=0):
    """Sweep a circular/squircle cross-section along a 3D polyline using twist-free parallel transport."""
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

    return make_loft(name, rings, mat, cap_start=cap_start, cap_end=cap_end, subsurf=subsurf)


def make_curved_visor(name, center_y, center_z, radius_x, radius_y, height,
                      arc_deg=118.0, thickness=0.018, segs=12, mat=None, tilt_x=0.0,
                      nose_notch=0.0):
    """Build a genuine curved cylindrical-arc panoramic goggle/visor mesh (zero flat boxes!)."""
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(mat)

    bm = bmesh.new()
    half_arc = math.radians(arc_deg * 0.5)
    half_h = height * 0.5
    rot = Euler((math.radians(tilt_x), 0, 0), 'XYZ').to_matrix()

    outer_top, outer_bot, inner_top, inner_bot = [], [], [], []
    for i in range(segs + 1):
        t = i / segs
        ang = -half_arc + t * (2.0 * half_arc)
        sa, ca = math.sin(ang), math.cos(ang)
        # Subtle nose bridge rise at center bottom
        center_fac = max(0.0, 1.0 - abs(t - 0.5) * 4.0)
        z_bot = -half_h + nose_notch * center_fac
        # Taper height slightly at far temples
        edge_fac = 1.0 - 0.16 * (abs(t - 0.5) * 2.0) ** 2
        z_top = half_h * edge_fac
        z_bot = z_bot * edge_fac

        po_t = rot @ Vector((sa * radius_x, ca * radius_y, z_top)) + Vector((0, center_y, center_z))
        po_b = rot @ Vector((sa * radius_x, ca * radius_y, z_bot)) + Vector((0, center_y, center_z))
        pi_t = rot @ Vector((sa * (radius_x - thickness), ca * (radius_y - thickness), z_top)) + Vector((0, center_y, center_z))
        pi_b = rot @ Vector((sa * (radius_x - thickness), ca * (radius_y - thickness), z_bot)) + Vector((0, center_y, center_z))

        outer_top.append(bm.verts.new(po_t))
        outer_bot.append(bm.verts.new(po_b))
        inner_top.append(bm.verts.new(pi_t))
        inner_bot.append(bm.verts.new(pi_b))

    for i in range(segs):
        bm.faces.new((outer_bot[i], outer_bot[i + 1], outer_top[i + 1], outer_top[i]))
        bm.faces.new((inner_top[i], inner_top[i + 1], inner_bot[i + 1], inner_bot[i]))
        bm.faces.new((outer_top[i], outer_top[i + 1], inner_top[i + 1], inner_top[i]))
        bm.faces.new((inner_bot[i], inner_bot[i + 1], outer_bot[i + 1], outer_bot[i]))

    # End caps
    bm.faces.new((inner_bot[0], outer_bot[0], outer_top[0], inner_top[0]))
    bm.faces.new((outer_bot[-1], inner_bot[-1], inner_top[-1], outer_top[-1]))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()

    bev = obj.modifiers.new("Bevel", 'BEVEL')
    bev.width = min(thickness * 0.25, 0.005)
    bev.segments = 2
    bev.limit_method = 'ANGLE'
    bev.angle_limit = math.radians(35.0)
    set_smooth(obj, 42.0)
    return obj


def make_sphere(name, center, radii, mat, segs=14, rings_cnt=10, rot=(0, 0, 0)):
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
    set_smooth(obj, 45.0)
    return obj


def mirror_copy(obj):
    """Create an X-mirrored copy of an object."""
    bpy.context.view_layer.objects.active = obj
    dup = obj.copy()
    dup.data = obj.data.copy()
    dup.name = obj.name + "_R"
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

    bm = bmesh.new()
    bm.from_mesh(dup.data)
    for v in bm.verts:
        v.co.x = -v.co.x
    bmesh.ops.reverse_faces(bm, faces=bm.faces)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(dup.data)
    bm.free()
    set_smooth(dup, 42.0)
    return dup


def mirror_list(objs):
    out = list(objs)
    for o in objs:
        out.append(mirror_copy(o))
    return out


# =============================================================================
# SHARED CHUNKY STYLIZED SUB-BUILDERS (BOMB RUSH / RIDERS REPUBLIC PROPORTIONS)
# =============================================================================

def build_neck_gaiter(mats, mat_name="mat_dark", rx=0.088, ry=0.086, z_bot=1.34, z_top=NECK_Z + 0.045):
    """Substantial sculpted neck gaiter / collar shroud (ZERO skinny pin necks or air gaps!)."""
    rings = [
        superellipse_ring((0, 0.0, z_bot), rx * 1.28, ry * 1.22, 14, 2.3),
        superellipse_ring((0, 0.002, z_bot + 0.06), rx * 1.06, ry * 1.04, 14, 2.3),
        superellipse_ring((0, 0.002, NECK_Z), rx * 0.92, ry * 0.90, 14, 2.2),
        superellipse_ring((0, 0.0, z_top), rx * 0.80, ry * 0.78, 14, 2.2),
    ]
    return make_loft("neck_gaiter", rings, mats[mat_name], cap_start=True, cap_end=True)


def build_chunky_snowboard_boot(mats, x_pos=0.145, scale=1.0, style="alpine"):
    """Oversized Bomb-Rush / Riders-Republic lug-soled snowboard boot with straps & ratchets (+X side, Z=0)."""
    parts = []
    s = scale
    rot_z = -12.0

    # Thick lugged rubber outsole (Z=0.00 to 0.058)
    sole_rings = [
        superellipse_ring((x_pos, 0.058 * s, 0.000), 0.090 * s, 0.168 * s, 14, 2.7, y_front_scale=1.16, rot_z=rot_z),
        superellipse_ring((x_pos, 0.060 * s, 0.028 * s), 0.096 * s, 0.176 * s, 14, 2.7, y_front_scale=1.18, rot_z=rot_z),
        superellipse_ring((x_pos, 0.054 * s, 0.056 * s), 0.090 * s, 0.165 * s, 14, 2.6, y_front_scale=1.14, rot_z=rot_z),
    ]
    sole_mat = mats["mat_white"] if style in ("street", "puffer", "astro") else mats["mat_dark"]
    parts.append(make_loft("boot_sole", sole_rings, sole_mat))

    # Chunky sculpted snowboard boot shell (Z=0.05 to 0.24)
    upper_rings = [
        superellipse_ring((x_pos, 0.052 * s, 0.050 * s), 0.088 * s, 0.160 * s, 14, 2.6, y_front_scale=1.14, rot_z=rot_z),
        superellipse_ring((x_pos, 0.048 * s, 0.102 * s), 0.084 * s, 0.142 * s, 14, 2.5, y_front_scale=1.08, rot_z=rot_z),
        superellipse_ring((x_pos, 0.020 * s, 0.148 * s), 0.080 * s, 0.104 * s, 14, 2.4, y_front_scale=0.98, rot_z=rot_z),
        superellipse_ring((x_pos, 0.006 * s, 0.210 * s), 0.084 * s, 0.096 * s, 14, 2.3, rot_z=rot_z),
        superellipse_ring((x_pos, 0.004 * s, 0.255 * s), 0.088 * s, 0.098 * s, 14, 2.3, rot_z=rot_z),
    ]
    upper_mat = mats["mat_metal"] if style == "cyber" else (mats["mat_primary"] if style == "astro" else mats["mat_dark"])
    parts.append(make_loft("boot_upper", upper_rings, upper_mat))

    # Dual snowboard binding straps + metal ratchet buckle!
    strap_mat = mats["mat_emissive"] if style in ("astro", "cyber") else mats["mat_accent"]
    # Upper ankle strap
    parts.append(make_loft("boot_ankle_strap", [
        superellipse_ring((x_pos, 0.014 * s, 0.158 * s), 0.088 * s, 0.104 * s, 14, 2.6, rot_z=rot_z),
        superellipse_ring((x_pos, 0.012 * s, 0.194 * s), 0.090 * s, 0.105 * s, 14, 2.6, rot_z=rot_z),
    ], strap_mat))
    # Lower toe cap strap
    parts.append(make_bevel_box(
        "boot_toe_strap",
        (x_pos + 0.016 * s, 0.132 * s, 0.076 * s),
        (0.145 * s, 0.072 * s, 0.036 * s),
        strap_mat, rot=(16, 0, rot_z), bevel=0.012 * s
    ))
    # Outer metallic ratchet buckle
    parts.append(make_bevel_box(
        "boot_ratchet",
        (x_pos + 0.088 * s, 0.028 * s, 0.175 * s),
        (0.026 * s, 0.044 * s, 0.032 * s),
        mats["mat_metal"], rot=(0, 0, rot_z), bevel=0.005 * s
    ))
    return parts


def build_chunky_glove(mats, wrist_pos, dir_vec, scale=1.0, mitten=False,
                       mat_main="mat_dark", mat_cuff="mat_accent"):
    """Oversized stylized snow glove/mitten with flared gauntlet cuff & distinct thumb."""
    parts = []
    wp = Vector(wrist_pos)
    d = Vector(dir_vec).normalized()
    s = scale

    # Flared gauntlet cuff overlapping sleeve wrist
    p_cuff0 = wp - d * (0.045 * s)
    p_cuff1 = wp + d * (0.028 * s)
    parts.append(make_tube("glove_gauntlet", [p_cuff0, p_cuff1], [0.076 * s, 0.066 * s], mats[mat_cuff], segs=10, power=2.4))

    # Chunky palm + curled fingers block
    p_palm = wp + d * (0.095 * s)
    p_tip = wp + d * (0.168 * s)
    if mitten:
        parts.append(make_tube(
            "mitten_body", [p_cuff1, p_palm, p_tip],
            [(0.068 * s, 0.058 * s), (0.092 * s, 0.074 * s), (0.058 * s, 0.046 * s)],
            mats[mat_main], segs=12, power=2.3,
        ))
        tb = wp + d * (0.070 * s) + Vector((-0.032 * s, 0.048 * s, 0.0))
        tt = tb + d * (0.055 * s) + Vector((-0.022 * s, 0.042 * s, 0.0))
        parts.append(make_tube("mitten_thumb", [tb, tt], [0.040 * s, 0.028 * s], mats[mat_main], segs=8))
    else:
        parts.append(make_tube(
            "glove_body", [p_cuff1, p_palm, p_tip],
            [(0.060 * s, 0.048 * s), (0.074 * s, 0.052 * s), (0.052 * s, 0.034 * s)],
            mats[mat_main], segs=10, power=2.7,
        ))
        tb = wp + d * (0.065 * s) + Vector((-0.028 * s, 0.038 * s, 0.0))
        tt = tb + d * (0.050 * s) + Vector((-0.018 * s, 0.034 * s, 0.0))
        parts.append(make_tube("glove_thumb", [tb, tt], [0.030 * s, 0.022 * s], mats[mat_main], segs=8))
    return parts


# =============================================================================
# 6 CHARACTER ARCHETYPE BODIES (v2 — HEROIC STYLIZED SILHOUETTES)
# =============================================================================

def build_body_human_pro(mats):
    """Athletic Alpine Pro: V-tapered technical ski shell, storm collar, radio harness, backpack, articulated snow pants & chunky boots."""
    objs = []
    objs.append(build_neck_gaiter(mats, "mat_dark", 0.082, 0.080, 1.35))

    # Heroic V-tapered alpine shell jacket (Z=0.78 to 1.40)
    torso_rings = [
        superellipse_ring((0, 0.002, 0.78), 0.182, 0.136, 18, 2.6, y_front_scale=1.08),
        superellipse_ring((0, 0.010, 0.89), 0.168, 0.126, 18, 2.6, y_front_scale=1.10),
        superellipse_ring((0, 0.016, 1.02), 0.188, 0.138, 18, 2.6, y_front_scale=1.15),
        superellipse_ring((0, 0.020, 1.15), 0.218, 0.152, 18, 2.6, y_front_scale=1.16),
        superellipse_ring((0, 0.015, 1.28), 0.242, 0.156, 18, 2.7, y_front_scale=1.12),
        superellipse_ring((0, 0.004, 1.37), 0.195, 0.130, 18, 2.5),
        superellipse_ring((0, 0.000, 1.41), 0.115, 0.105, 18, 2.2),
    ]
    objs.append(make_loft("pro_jacket_torso", torso_rings, mats["mat_primary"]))

    # Sculpted high storm collar wrapping the neck cleanly
    objs.append(make_loft("pro_collar", [
        superellipse_ring((0, 0.002, 1.36), 0.128, 0.118, 16, 2.4),
        superellipse_ring((0, 0.004, 1.425), 0.114, 0.112, 16, 2.4, y_back_scale=1.12),
        superellipse_ring((0, 0.002, 1.458), 0.098, 0.098, 16, 2.3, y_back_scale=1.10),
    ], mats["mat_secondary"]))

    # Contour-wrapped chest racing yoke & asymmetric technical zip
    objs.append(make_loft("pro_chest_band", [
        superellipse_ring((0, 0.020, 1.155), 0.226, 0.158, 18, 2.6, y_front_scale=1.15),
        superellipse_ring((0, 0.017, 1.235), 0.244, 0.161, 18, 2.7, y_front_scale=1.13),
    ], mats["mat_accent"]))
    objs.append(make_bevel_box("pro_zipper", (0, 0.178, 1.09), (0.024, 0.022, 0.56), mats["mat_dark"], rot=(-3, 0, 0), bevel=0.006))
    objs.append(make_bevel_box("pro_radio", (0.112, 0.175, 1.23), (0.052, 0.032, 0.072), mats["mat_dark"], rot=(-6, 0, -14), bevel=0.008))
    objs.append(make_bevel_box("pro_radio_led", (0.112, 0.192, 1.25), (0.026, 0.012, 0.014), mats["mat_emissive"], rot=(-6, 0, -14), bevel=0.003))

    # Waist snow-skirt belt + bold metal buckle
    objs.append(make_loft("pro_belt", [
        superellipse_ring((0, 0.004, 0.775), 0.190, 0.144, 16, 2.7, y_front_scale=1.08),
        superellipse_ring((0, 0.004, 0.835), 0.190, 0.144, 16, 2.7, y_front_scale=1.08),
    ], mats["mat_dark"]))
    objs.append(make_bevel_box("pro_buckle", (0, 0.162, 0.805), (0.084, 0.030, 0.058), mats["mat_metal"], bevel=0.008))

    # Technical Alpine Backpack (-Y)
    objs.append(make_loft("pro_backpack", [
        superellipse_ring((0, -0.195, 0.92), 0.145, 0.078, 14, 3.0),
        superellipse_ring((0, -0.220, 1.12), 0.162, 0.095, 14, 3.0),
        superellipse_ring((0, -0.205, 1.30), 0.148, 0.086, 14, 2.8),
        superellipse_ring((0, -0.175, 1.40), 0.110, 0.055, 14, 2.6),
    ], mats["mat_secondary"]))
    objs.append(make_bevel_box("pro_pack_accent", (0, -0.312, 1.18), (0.16, 0.030, 0.16), mats["mat_accent"], bevel=0.010))
    objs.append(make_bevel_box("pro_pack_led", (0, -0.328, 1.24), (0.10, 0.014, 0.022), mats["mat_emissive"], bevel=0.004))

    side_parts = []
    # Backpack harness straps over shoulders
    strap_pts = [(0.125, -0.15, 1.34), (0.135, -0.02, 1.39), (0.135, 0.135, 1.29), (0.128, 0.164, 1.06), (0.148, 0.05, 0.92)]
    side_parts.append(make_tube("pro_strap", strap_pts, [(0.028, 0.014)] * 5, mats["mat_dark"], segs=8, power=3.0))

    # Continuous sculpted technical jacket sleeve (NO exposed ball joints!)
    arm_pts = [(0.195, 0.008, 1.30), (0.265, 0.000, 1.24), (0.315, -0.012, 1.08), (0.358, 0.048, 0.93), (0.382, 0.098, 0.82)]
    arm_rad = [(0.092, 0.096), (0.084, 0.088), (0.072, 0.076), (0.068, 0.070), (0.058, 0.060)]
    side_parts.append(make_tube("pro_arm", arm_pts, arm_rad, mats["mat_primary"], segs=12, power=2.4))
    # Shoulder reinforcement yoke & sleeve stripe
    side_parts.append(make_tube("pro_sh_panel", [(0.210, 0.008, 1.31), (0.275, 0.000, 1.23)], [0.094, 0.088], mats["mat_secondary"], segs=12, power=2.5))
    side_parts.append(make_tube("pro_arm_band", [(0.328, 0.006, 1.04), (0.348, 0.032, 0.97)], [0.074, 0.072], mats["mat_accent"], segs=12))

    # Chunky winter ski glove
    hand_dir = (Vector(arm_pts[-1]) - Vector(arm_pts[-2])).normalized()
    side_parts.extend(build_chunky_glove(mats, arm_pts[-1], hand_dir, scale=1.06))

    # Athletic snow pants with bent knee & flared boot gaiter cuff
    # Athletic snow pants with dynamic stance, bent knee & flared boot gaiter cuff
    leg_pts = [(0.118, 0.00, 0.80), (0.145, 0.052, 0.53), (0.160, 0.014, 0.35), (0.168, 0.010, 0.22)]
    leg_rad = [(0.116, 0.122), (0.098, 0.106), (0.108, 0.114), (0.128, 0.132)]
    side_parts.append(make_tube("pro_leg", leg_pts, leg_rad, mats["mat_secondary"], segs=14, power=2.5))

    # Articulated beveled knee armor pad (cleanly proud of bent knee)
    side_parts.append(make_bevel_box("pro_knee_pad", (0.148, 0.146, 0.53), (0.118, 0.052, 0.146), mats["mat_dark"], rot=(12, 0, -10), bevel=0.018))
    side_parts.append(make_bevel_box("pro_knee_accent", (0.148, 0.170, 0.53), (0.072, 0.016, 0.054), mats["mat_accent"], rot=(12, 0, -10), bevel=0.005))

    # Oversized chunky snowboard boot (+22% scale!)
    side_parts.extend(build_chunky_snowboard_boot(mats, x_pos=0.168, scale=1.22, style="alpine"))

    objs.extend(mirror_list(side_parts))
    objs.append(make_sphere("pro_pelvis", (0, 0.0, 0.76), (0.184, 0.134, 0.106), mats["mat_secondary"], 14, 10))
    return objs


def build_body_human_street(mats):
    """Street Shredder: oversized drop-shoulder hoodie with CHUNKY FOLDED HOOD, kangaroo pocket, baggy cargo pants, skate boots."""
    objs = []
    objs.append(build_neck_gaiter(mats, "mat_dark", 0.084, 0.082, 1.35))

    # Oversized boxy drop-shoulder hoodie torso (Z=0.75 to 1.40)
    hoodie_rings = [
        superellipse_ring((0, 0.006, 0.75), 0.205, 0.155, 18, 2.8, y_front_scale=1.06),
        superellipse_ring((0, 0.010, 0.86), 0.232, 0.172, 18, 2.8, y_front_scale=1.12),
        superellipse_ring((0, 0.014, 1.04), 0.236, 0.174, 18, 2.8, y_front_scale=1.12),
        superellipse_ring((0, 0.010, 1.24), 0.252, 0.170, 18, 2.8, y_front_scale=1.08),
        superellipse_ring((0, 0.002, 1.36), 0.215, 0.142, 18, 2.6),
        superellipse_ring((0, 0.000, 1.41), 0.125, 0.115, 18, 2.2),
    ]
    objs.append(make_loft("street_hoodie", hoodie_rings, mats["mat_primary"]))

    # Ribbed hoodie hem
    objs.append(make_loft("street_hem", [
        superellipse_ring((0, 0.006, 0.720), 0.194, 0.146, 18, 2.7, y_front_scale=1.05),
        superellipse_ring((0, 0.006, 0.775), 0.208, 0.156, 18, 2.7, y_front_scale=1.06),
    ], mats["mat_accent"]))

    # CHUNKY FOLDED HOOD draped around neck & shoulders (clearly visible from front & 3/4 view!)
    hood_collar_pts = [
        (0.08, 0.115, 1.385), (0.145, 0.055, 1.415), (0.165, -0.055, 1.415),
        (0.095, -0.175, 1.380), (0.0, -0.210, 1.345),
        (-0.095, -0.175, 1.380), (-0.165, -0.055, 1.415), (-0.145, 0.055, 1.415), (-0.08, 0.115, 1.385)
    ]
    objs.append(make_tube("street_hood_drape", hood_collar_pts, [0.054, 0.062, 0.068, 0.072, 0.076, 0.072, 0.068, 0.062, 0.054], mats["mat_primary"], segs=10, power=2.3))

    # Chunky beveled kangaroo pocket + bold streetwear stripe
    objs.append(make_bevel_box(
        "street_kangaroo", (0, 0.184, 0.89), (0.275, 0.068, 0.170),
        mats["mat_primary"], rot=(6, 0, 0), bevel=0.022, taper_top=(0.74, 0.84)
    ))
    objs.append(make_bevel_box("street_pocket_trim", (0, 0.214, 0.968), (0.205, 0.018, 0.024), mats["mat_accent"], bevel=0.006))
    # Contour-wrapped streetwear chest stripe
    objs.append(make_loft("street_chest_band", [
        superellipse_ring((0, 0.013, 1.145), 0.244, 0.178, 18, 2.8, y_front_scale=1.11),
        superellipse_ring((0, 0.011, 1.215), 0.254, 0.177, 18, 2.8, y_front_scale=1.10),
    ], mats["mat_accent"]))

    side_parts = []
    # Thick tasseled hoodie drawstrings
    lace_pts = [(0.058, 0.135, 1.375), (0.065, 0.192, 1.29), (0.060, 0.198, 1.15)]
    side_parts.append(make_tube("street_drawstring", lace_pts, [0.014, 0.014, 0.012], mats["mat_white"], segs=8))
    side_parts.append(make_bevel_box("street_aglet", (0.060, 0.198, 1.132), (0.020, 0.020, 0.034), mats["mat_metal"], bevel=0.005))

    # Drop-shoulder oversized hoodie sleeve with forearm bunching
    arm_pts = [(0.205, 0.008, 1.28), (0.285, 0.002, 1.20), (0.338, -0.006, 1.05), (0.378, 0.052, 0.91), (0.398, 0.098, 0.81)]
    arm_rad = [(0.102, 0.104), (0.098, 0.100), (0.092, 0.094), (0.096, 0.098), (0.070, 0.072)]
    side_parts.append(make_tube("street_sleeve", arm_pts, arm_rad, mats["mat_primary"], segs=12, power=2.4))
    hand_dir = (Vector(arm_pts[-1]) - Vector(arm_pts[-2])).normalized()
    side_parts.extend(build_chunky_glove(mats, arm_pts[-1], hand_dir, scale=1.05, mat_cuff="mat_accent"))

    # Baggy stacked cargo snow pants
    leg_pts = [(0.125, 0.00, 0.78), (0.142, 0.030, 0.53), (0.150, 0.014, 0.34), (0.148, 0.008, 0.21)]
    leg_rad = [(0.128, 0.132), (0.124, 0.128), (0.136, 0.136), (0.118, 0.122)]
    side_parts.append(make_tube("street_cargo_leg", leg_pts, leg_rad, mats["mat_secondary"], segs=14, power=2.6))
    # Oversized protruding cargo thigh pocket + buckle flap
    side_parts.append(make_bevel_box("street_cargo_pocket", (0.262, 0.020, 0.54), (0.068, 0.135, 0.168), mats["mat_secondary"], rot=(0, 6, 0), bevel=0.016))
    side_parts.append(make_bevel_box("street_cargo_flap", (0.278, 0.020, 0.612), (0.056, 0.142, 0.048), mats["mat_dark"], rot=(0, 8, 0), bevel=0.010))

    # Chunky high-top skate boots
    side_parts.extend(build_chunky_snowboard_boot(mats, x_pos=0.148, scale=1.08, style="street"))

    objs.extend(mirror_list(side_parts))
    objs.append(make_sphere("street_pelvis", (0, 0.0, 0.74), (0.195, 0.145, 0.110), mats["mat_secondary"], 14, 10))
    return objs


def build_body_robot_cyber(mats):
    """Cyber-Droid: multi-plate beveled mech armor, armored neck shroud, bold pauldrons, hydraulic tapered limbs & thruster boots."""
    objs = []
    objs.append(build_neck_gaiter(mats, "mat_dark", 0.078, 0.076, 1.35))
    # Armored angular cyber neck shroud (below Z=1.45)
    objs.append(make_loft("cyber_neck_shroud", [
        superellipse_ring((0, -0.005, 1.365), 0.130, 0.118, 12, 3.4, y_back_scale=1.18),
        superellipse_ring((0, -0.008, 1.445), 0.105, 0.098, 12, 3.4, y_back_scale=1.18),
    ], mats["mat_secondary"]))

    # Tapered athletic armored abdomen (NO tin-can ribs — V-tapered hydraulic core + angled plates)
    objs.append(make_loft("cyber_abdomen", [
        superellipse_ring((0, 0, 0.78), 0.138, 0.110, 12, 3.2),
        superellipse_ring((0, 0.005, 0.94), 0.132, 0.106, 12, 3.2),
        superellipse_ring((0, 0.012, 1.09), 0.170, 0.130, 12, 3.4),
    ], mats["mat_dark"]))
    objs.append(make_bevel_box("cyber_ab_plate1", (0, 0.095, 0.99), (0.20, 0.058, 0.082), mats["mat_secondary"], rot=(-6, 0, 0), bevel=0.012, taper_top=(1.12, 1.0)))
    objs.append(make_bevel_box("cyber_ab_plate2", (0, 0.088, 0.89), (0.165, 0.052, 0.072), mats["mat_secondary"], rot=(4, 0, 0), bevel=0.012, taper_top=(1.10, 1.0)))

    # Sculpted multi-plate beveled mech chest carapace
    objs.append(make_loft("cyber_chest", [
        superellipse_ring((0, 0.012, 1.06), 0.175, 0.135, 12, 3.6, y_front_scale=1.20),
        superellipse_ring((0, 0.025, 1.20), 0.238, 0.162, 12, 3.8, y_front_scale=1.24),
        superellipse_ring((0, 0.018, 1.33), 0.248, 0.155, 12, 3.6, y_front_scale=1.16),
        superellipse_ring((0, 0.002, 1.40), 0.160, 0.115, 12, 3.2),
    ], mats["mat_primary"], bevel_width=0.008))

    # Glowing chest reactor core + layered metallic bezel
    objs.append(make_bevel_box("cyber_core_frame", (0, 0.198, 1.22), (0.135, 0.044, 0.135), mats["mat_metal"], rot=(-8, 45, 0), bevel=0.012))
    objs.append(make_bevel_box("cyber_core_dark", (0, 0.214, 1.22), (0.098, 0.022, 0.098), mats["mat_dark"], rot=(-8, 45, 0), bevel=0.006))
    objs.append(make_bevel_box("cyber_core_glow", (0, 0.222, 1.22), (0.074, 0.016, 0.074), mats["mat_emissive"], rot=(-8, 45, 0), bevel=0.005))

    # Rear jet-thruster spine pack (-Y)
    objs.append(make_bevel_box("cyber_back_pack", (0, -0.195, 1.20), (0.22, 0.110, 0.28), mats["mat_secondary"], rot=(6, 0, 0), bevel=0.018, taper_top=(1.15, 0.9)))
    objs.append(make_bevel_box("cyber_back_core", (0, -0.252, 1.22), (0.075, 0.020, 0.17), mats["mat_emissive"], rot=(6, 0, 0), bevel=0.005))

    # Angular armored pelvis
    objs.append(make_bevel_box("cyber_pelvis", (0, 0.006, 0.77), (0.30, 0.205, 0.135), mats["mat_primary"], bevel=0.020, taper_top=(1.12, 1.05)))

    side_parts = []
    # Bold angular layered shoulder pauldrons with glowing trim
    side_parts.append(make_bevel_box("cyber_pauldron", (0.275, 0.008, 1.32), (0.175, 0.195, 0.135), mats["mat_primary"], rot=(0, 20, 0), bevel=0.020, taper_top=(0.80, 0.84)))
    side_parts.append(make_bevel_box("cyber_pauldron_led", (0.312, 0.018, 1.33), (0.105, 0.202, 0.028), mats["mat_emissive"], rot=(0, 20, 0), bevel=0.005))

    # Articulated hydraulic mech arms (bent athletic pose + forearm armor gauntlets)
    arm_pts = [(0.235, 0.0, 1.27), (0.325, -0.008, 1.07), (0.378, 0.068, 0.86)]
    side_parts.append(make_tube("cyber_arm_inner", arm_pts, [0.044, 0.038, 0.038], mats["mat_dark"], segs=8))
    side_parts.append(make_tube("cyber_uarm_armor", [(0.252, -0.002, 1.23), (0.310, -0.006, 1.11)], [(0.072, 0.078), (0.062, 0.068)], mats["mat_secondary"], segs=10, power=3.4))
    side_parts.append(make_tube("cyber_farm_armor", [(0.335, 0.008, 1.03), (0.372, 0.058, 0.88)], [(0.078, 0.084), (0.064, 0.068)], mats["mat_primary"], segs=10, power=3.4))
    side_parts.append(make_sphere("cyber_el_led", (0.365, -0.008, 1.06), (0.022, 0.024, 0.024), mats["mat_emissive"], 8, 6))
    hand_dir = (Vector(arm_pts[2]) - Vector(arm_pts[1])).normalized()
    side_parts.extend(build_chunky_glove(mats, arm_pts[2], hand_dir, scale=1.04, mat_main="mat_dark", mat_cuff="mat_metal"))

    # Muscular tapered mech legs with protruding beveled knee guards & wider athletic stance
    side_parts.append(make_tube("cyber_leg_inner", [(0.125, 0.0, 0.76), (0.148, 0.045, 0.52), (0.160, 0.010, 0.21)], [0.054, 0.048, 0.048], mats["mat_dark"], segs=8))
    side_parts.append(make_tube("cyber_thigh_armor", [(0.125, 0.006, 0.76), (0.145, 0.040, 0.56)], [(0.106, 0.116), (0.088, 0.098)], mats["mat_secondary"], segs=10, power=3.4))
    side_parts.append(make_tube("cyber_shin_armor", [(0.150, 0.036, 0.47), (0.160, 0.012, 0.22)], [(0.098, 0.108), (0.092, 0.102)], mats["mat_primary"], segs=10, power=3.4))
    side_parts.append(make_bevel_box("cyber_knee_guard", (0.148, 0.124, 0.52), (0.106, 0.064, 0.128), mats["mat_metal"], rot=(14, 0, -8), bevel=0.016))
    side_parts.append(make_bevel_box("cyber_knee_led", (0.148, 0.156, 0.52), (0.060, 0.016, 0.024), mats["mat_emissive"], rot=(14, 0, -8), bevel=0.004))

    # Oversized armored thruster-boots (+20% scale!)
    side_parts.extend(build_chunky_snowboard_boot(mats, x_pos=0.160, scale=1.20, style="cyber"))

    objs.extend(mirror_list(side_parts))
    return objs


def build_body_yeti_beast(mats):
    """Alpine Yeti: MASSIVE hunched broad-shouldered fur beast with dramatic V-taper to waist, shaggy fur tufts, bent legs, and huge clawed paws."""
    objs = []
    objs.append(build_neck_gaiter(mats, "mat_white", 0.118, 0.114, 1.32))

    # Massive heroic hunched beast torso (broad 0.35m traps tapering dramatically to 0.175m waist!)
    yeti_rings = [
        superellipse_ring((0, 0.00, 0.76), 0.175, 0.140, 18, 2.3),
        superellipse_ring((0, 0.014, 0.92), 0.205, 0.162, 18, 2.3, y_front_scale=1.12),
        superellipse_ring((0, 0.028, 1.12), 0.295, 0.214, 18, 2.4, y_front_scale=1.18),
        superellipse_ring((0, 0.016, 1.31), 0.345, 0.228, 18, 2.4, y_back_scale=1.30),
        superellipse_ring((0, -0.016, 1.42), 0.260, 0.185, 18, 2.2, y_back_scale=1.28),
        superellipse_ring((0, -0.005, 1.47), 0.148, 0.138, 18, 2.1),
    ]
    objs.append(make_loft("yeti_torso", yeti_rings, mats["mat_white"]))

    # Layered bold shaggy fur ruff spikes around hunched traps/shoulders (hugs head collar cleanly!)
    for i in range(14):
        ang = (2.0 * math.pi * i) / 14.0
        tx = math.cos(ang) * 0.285
        ty = math.sin(ang) * 0.195
        p0 = Vector((tx * 0.72, ty * 0.72, 1.44))
        p1 = Vector((tx * 1.16, ty * 1.14, 1.28))
        p2 = Vector((tx * 1.28, ty * 1.22, 1.14))
        t_mat = mats["mat_primary"] if i % 2 == 0 else mats["mat_white"]
        objs.append(make_tube(f"yeti_mane_{i}", [p0, p1, p2], [0.072, 0.056, 0.014], t_mat, segs=7))

    # Tactical alpine rescue harness/vest over V-tapered beast torso
    objs.append(make_loft("yeti_vest", [
        superellipse_ring((0, 0.014, 0.85), 0.212, 0.168, 16, 2.7, y_front_scale=1.12),
        superellipse_ring((0, 0.026, 1.06), 0.286, 0.210, 16, 2.7, y_front_scale=1.16),
        superellipse_ring((0, 0.020, 1.24), 0.288, 0.208, 16, 2.7, y_front_scale=1.14),
    ], mats["mat_secondary"]))
    objs.append(make_loft("yeti_vest_stripe", [
        superellipse_ring((0, 0.026, 1.03), 0.294, 0.216, 16, 2.7, y_front_scale=1.16),
        superellipse_ring((0, 0.026, 1.09), 0.296, 0.218, 16, 2.7, y_front_scale=1.16),
    ], mats["mat_accent"]))
    objs.append(make_bevel_box("yeti_vest_zip", (0, 0.248, 1.05), (0.036, 0.024, 0.36), mats["mat_dark"], bevel=0.006))
    objs.append(make_bevel_box("yeti_beacon", (0.128, 0.238, 1.18), (0.064, 0.036, 0.078), mats["mat_dark"], bevel=0.008))
    objs.append(make_bevel_box("yeti_beacon_led", (0.128, 0.258, 1.20), (0.036, 0.012, 0.020), mats["mat_emissive"], bevel=0.003))

    side_parts = []
    side_parts.append(make_bevel_box("yeti_buckle", (0.105, 0.220, 0.90), (0.052, 0.030, 0.044), mats["mat_metal"], bevel=0.006))

    # Huge curved muscular gorilla/yeti arms with dynamic forward elbow bend
    arm_pts = [(0.265, 0.005, 1.32), (0.375, -0.005, 1.20), (0.435, -0.025, 1.02), (0.460, 0.078, 0.85), (0.468, 0.132, 0.74)]
    arm_rad = [0.128, 0.122, 0.108, 0.122, 0.102]
    side_parts.append(make_tube("yeti_arm", arm_pts, arm_rad, mats["mat_white"], segs=12, power=2.2))
    # Shaggy forearm & elbow fur tufts breaking silhouette
    for k, ang_off in enumerate((-40, 0, 45)):
        a = math.radians(ang_off)
        base = Vector((0.440, 0.020, 0.97)) + Vector((math.cos(a) * 0.07, math.sin(a) * 0.07, 0))
        tip = base + Vector((math.cos(a) * 0.105, math.sin(a) * 0.06, -0.105))
        side_parts.append(make_tube(f"yeti_arm_tuft_{k}", [base, tip], [0.048, 0.012], mats["mat_primary"], segs=6))

    # Massive wide clawed snow paws (hands)
    paw_c = Vector((0.472, 0.148, 0.695))
    side_parts.append(make_sphere("yeti_hand_paw", paw_c, (0.122, 0.114, 0.096), mats["mat_white"], 12, 8))
    for c_i in range(3):
        cx = paw_c.x + (c_i - 1) * 0.048
        side_parts.append(make_tube(
            f"yeti_hand_claw_{c_i}",
            [(cx, paw_c.y + 0.076, paw_c.z - 0.005), (cx + 0.010, paw_c.y + 0.162, paw_c.z - 0.068)],
            [0.028, 0.006], mats["mat_dark"], segs=6
        ))

    # Dynamic athletic bent beast legs (wider stance + muscular taper + shaggy tufts)
    leg_pts = [(0.132, 0.00, 0.76), (0.165, 0.062, 0.50), (0.180, 0.016, 0.30), (0.182, 0.010, 0.16)]
    leg_rad = [(0.138, 0.144), (0.118, 0.126), (0.132, 0.136), (0.118, 0.124)]
    side_parts.append(make_tube("yeti_leg", leg_pts, leg_rad, mats["mat_white"], segs=12, power=2.2))
    side_parts.append(make_tube("yeti_calf_tuft", [(0.265, -0.02, 0.42), (0.340, -0.05, 0.28)], [0.052, 0.012], mats["mat_primary"], segs=6))

    # Monster wide clawed yeti feet (grounded at Z=0.0)
    side_parts.append(make_loft("yeti_foot", [
        superellipse_ring((0.184, 0.076, 0.000), 0.142, 0.215, 14, 2.5, y_front_scale=1.18, rot_z=-14),
        superellipse_ring((0.184, 0.072, 0.062), 0.148, 0.218, 14, 2.4, y_front_scale=1.14, rot_z=-14),
        superellipse_ring((0.182, 0.038, 0.135), 0.124, 0.152, 14, 2.3, rot_z=-14),
        superellipse_ring((0.182, 0.014, 0.190), 0.116, 0.124, 14, 2.2, rot_z=-14),
    ], mats["mat_white"]))
    for c_i in range(3):
        cx = 0.184 + (c_i - 1) * 0.068
        side_parts.append(make_tube(
            f"yeti_foot_claw_{c_i}",
            [(cx, 0.242, 0.056), (cx + 0.020, 0.335, 0.014)],
            [0.032, 0.007], mats["mat_dark"], segs=6
        ))

    objs.extend(mirror_list(side_parts))
    objs.append(make_sphere("yeti_pelvis", (0, 0.0, 0.74), (0.200, 0.152, 0.112), mats["mat_white"], 14, 10))
    return objs


def build_body_alien_astro(mats):
    """Neon Astro-Alien: heroic athletic sci-fi speed-suit (NO noodle limbs!), aero shoulder/knee pads, jet-pack, chunky mag-boots."""
    objs = []
    objs.append(build_neck_gaiter(mats, "mat_dark", 0.080, 0.078, 1.35))

    # Sculpted metallic spacesuit collar yoke (below Z=1.45)
    objs.append(make_loft("astro_collar_ring", [
        superellipse_ring((0, 0.0, 1.365), 0.142, 0.132, 18, 2.3),
        superellipse_ring((0, 0.0, 1.415), 0.146, 0.136, 18, 2.3),
        superellipse_ring((0, 0.0, 1.448), 0.118, 0.112, 18, 2.2),
    ], mats["mat_metal"]))

    # Athletic V-tapered sci-fi speed-suit torso (broader heroic chest!)
    objs.append(make_loft("astro_torso", [
        superellipse_ring((0, 0.00, 0.79), 0.162, 0.122, 18, 2.4),
        superellipse_ring((0, 0.008, 0.92), 0.152, 0.116, 18, 2.4, y_front_scale=1.10),
        superellipse_ring((0, 0.016, 1.09), 0.192, 0.142, 18, 2.5, y_front_scale=1.16),
        superellipse_ring((0, 0.014, 1.25), 0.228, 0.148, 18, 2.6, y_front_scale=1.14),
        superellipse_ring((0, 0.002, 1.37), 0.180, 0.122, 18, 2.4),
    ], mats["mat_primary"]))

    # Sculpted zero-G flex waist bands
    for z_rib in (0.86, 0.92, 0.98):
        objs.append(make_loft(f"astro_rib_{z_rib}", [
            superellipse_ring((0, 0.008, z_rib - 0.015), 0.160, 0.122, 16, 2.4),
            superellipse_ring((0, 0.008, z_rib + 0.015), 0.160, 0.122, 16, 2.4),
        ], mats["mat_secondary"]))

    # Sculpted chest telemetry core (integrated angled bezel + glowing display)
    objs.append(make_bevel_box("astro_chest_box", (0, 0.162, 1.20), (0.170, 0.044, 0.118), mats["mat_metal"], rot=(-8, 0, 0), bevel=0.014, taper_top=(1.10, 0.9)))
    objs.append(make_bevel_box("astro_chest_dark", (0, 0.180, 1.204), (0.128, 0.018, 0.070), mats["mat_dark"], rot=(-8, 0, 0), bevel=0.005))
    objs.append(make_bevel_box("astro_chest_led", (0, 0.188, 1.205), (0.104, 0.012, 0.044), mats["mat_emissive"], rot=(-8, 0, 0), bevel=0.004))

    # Aero sci-fi jet/energy backpack (-Y)
    objs.append(make_bevel_box("astro_pack_base", (0, -0.190, 1.18), (0.24, 0.105, 0.34), mats["mat_secondary"], rot=(6, 0, 0), bevel=0.024, taper_top=(0.88, 0.85)))

    side_parts = []
    # Dual glowing energy canisters + thrusters on backpack
    side_parts.append(make_tube("astro_canister", [(0.088, -0.248, 1.04), (0.088, -0.230, 1.32)], [0.042, 0.042], mats["mat_emissive"], segs=10))
    side_parts.append(make_tube("astro_nozzle", [(0.088, -0.248, 1.04), (0.088, -0.256, 0.96)], [0.036, 0.048], mats["mat_metal"], segs=10))

    # Glowing suit piping down chest & torso
    pipe_pts = [(0.095, 0.132, 1.37), (0.142, 0.146, 1.22), (0.118, 0.130, 1.02), (0.106, 0.118, 0.82)]
    side_parts.append(make_tube("astro_piping", pipe_pts, 0.015, mats["mat_emissive"], segs=8))

    # Sculpted aero shoulder armor + athletic bent arms (NO noodle arms!)
    side_parts.append(make_bevel_box("astro_sh_pad", (0.242, 0.006, 1.30), (0.125, 0.148, 0.105), mats["mat_secondary"], rot=(0, 22, 0), bevel=0.022))
    arm_pts = [(0.195, 0.005, 1.28), (0.268, 0.000, 1.18), (0.315, -0.008, 1.05), (0.358, 0.052, 0.91), (0.382, 0.098, 0.81)]
    arm_rad = [0.078, 0.074, 0.064, 0.070, 0.056]
    side_parts.append(make_tube("astro_arm", arm_pts, arm_rad, mats["mat_primary"], segs=12, power=2.3))
    # Forearm bracer
    side_parts.append(make_tube("astro_bracer", [(0.335, 0.018, 0.98), (0.372, 0.078, 0.85)], [0.074, 0.064], mats["mat_secondary"], segs=12, power=2.6))
    hand_dir = (Vector(arm_pts[-1]) - Vector(arm_pts[-2])).normalized()
    side_parts.extend(build_chunky_glove(mats, arm_pts[-1], hand_dir, scale=1.02, mat_main="mat_dark", mat_cuff="mat_emissive"))

    # Athletic muscular speed-suit legs + sculpted aero knee pads + glowing leg piping
    leg_pts = [(0.116, 0.00, 0.79), (0.132, 0.032, 0.53), (0.140, 0.010, 0.34), (0.142, 0.006, 0.20)]
    leg_rad = [(0.104, 0.112), (0.086, 0.094), (0.084, 0.090), (0.078, 0.084)]
    side_parts.append(make_tube("astro_leg", leg_pts, leg_rad, mats["mat_primary"], segs=14, power=2.3))
    side_parts.append(make_bevel_box("astro_knee", (0.134, 0.106, 0.53), (0.096, 0.048, 0.128), mats["mat_secondary"], rot=(10, 0, -6), bevel=0.018))
    leg_pipe = [(0.212, 0.008, 0.75), (0.215, 0.028, 0.53), (0.216, 0.010, 0.25)]
    side_parts.append(make_tube("astro_leg_pipe", leg_pipe, 0.014, mats["mat_emissive"], segs=7))

    # Chunky magnetized astro-boots
    side_parts.extend(build_chunky_snowboard_boot(mats, x_pos=0.142, scale=1.06, style="astro"))

    objs.extend(mirror_list(side_parts))
    objs.append(make_sphere("astro_pelvis", (0, 0.0, 0.76), (0.168, 0.124, 0.098), mats["mat_secondary"], 14, 10))
    return objs


def build_body_plush_golem(mats):
    """Puffer Mascot: unified oversized down puffer jacket with crisp quilted baffle seams, full zipper placket, baggy snow pants & giant moon-boots."""
    objs = []
    objs.append(build_neck_gaiter(mats, "mat_dark", 0.092, 0.090, 1.35))

    # Unified oversized quilted down puffer torso (3 clean sculpted horizontal baffle creases!)
    puffer_rings = [
        superellipse_ring((0, 0.008, 0.750), 0.205, 0.160, 20, 2.5, y_front_scale=1.08),
        superellipse_ring((0, 0.012, 0.825), 0.254, 0.198, 20, 2.5, y_front_scale=1.12),
        superellipse_ring((0, 0.012, 0.895), 0.220, 0.172, 20, 2.5, y_front_scale=1.08),  # quilted crease 1
        superellipse_ring((0, 0.015, 0.985), 0.268, 0.208, 20, 2.5, y_front_scale=1.14),
        superellipse_ring((0, 0.015, 1.065), 0.232, 0.180, 20, 2.5, y_front_scale=1.10),  # quilted crease 2
        superellipse_ring((0, 0.015, 1.155), 0.276, 0.212, 20, 2.5, y_front_scale=1.14),
        superellipse_ring((0, 0.012, 1.235), 0.240, 0.184, 20, 2.5, y_front_scale=1.10),  # quilted crease 3
        superellipse_ring((0, 0.008, 1.315), 0.252, 0.188, 20, 2.4, y_front_scale=1.08),
        superellipse_ring((0, 0.002, 1.400), 0.150, 0.138, 20, 2.2),
    ]
    objs.append(make_loft("puffer_torso", puffer_rings, mats["mat_primary"], smooth_angle=32.0))

    # Oversized high down collar hugging neck cleanly up to Z=1.455
    objs.append(make_loft("puffer_collar", [
        superellipse_ring((0, 0.002, 1.36), 0.164, 0.152, 18, 2.3),
        superellipse_ring((0, 0.002, 1.415), 0.158, 0.148, 18, 2.3),
        superellipse_ring((0, 0.002, 1.455), 0.120, 0.116, 18, 2.2),
    ], mats["mat_accent"]))

    # Waist cinch hem + full-length front zipper placket cleanly proud of jacket!
    objs.append(make_loft("puffer_hem", [
        superellipse_ring((0, 0.008, 0.725), 0.198, 0.156, 18, 2.5, y_front_scale=1.08),
        superellipse_ring((0, 0.008, 0.770), 0.214, 0.168, 18, 2.5, y_front_scale=1.08),
    ], mats["mat_dark"]))
    zip_pts = [(0, 0.200, 0.75), (0, 0.242, 0.90), (0, 0.256, 1.07), (0, 0.248, 1.24), (0, 0.198, 1.37)]
    objs.append(make_tube("puffer_zip", zip_pts, [(0.018, 0.010)] * 5, mats["mat_dark"], segs=8, power=3.0))
    objs.append(make_bevel_box("puffer_zip_pull", (0, 0.230, 1.33), (0.028, 0.014, 0.044), mats["mat_metal"], rot=(18, 0, 0), bevel=0.004))

    side_parts = []
    # Front hand-warmer pockets cleanly proud of torso
    side_parts.append(make_bevel_box("puffer_pocket", (0.148, 0.212, 0.88), (0.088, 0.036, 0.105), mats["mat_accent"], rot=(8, 0, -26), bevel=0.014))

    # Chunky sculpted quilted down sleeves with clear stitched baffle creases!
    arm_pts = [
        (0.215, 0.008, 1.28),
        (0.278, 0.004, 1.22),
        (0.312, -0.002, 1.16),
        (0.348, 0.014, 1.08),
        (0.376, 0.038, 1.01),
        (0.400, 0.068, 0.94),
        (0.418, 0.098, 0.87),
    ]
    arm_rad = [0.106, 0.120, 0.092, 0.118, 0.090, 0.110, 0.082]
    side_parts.append(make_tube("puffer_arm", arm_pts, arm_rad, mats["mat_primary"], segs=12, power=2.3))

    # Giant playful ski mittens
    hand_dir = (Vector(arm_pts[-1]) - Vector(arm_pts[-2])).normalized()
    side_parts.extend(build_chunky_glove(mats, arm_pts[-1], hand_dir, scale=1.24, mitten=True, mat_main="mat_dark", mat_cuff="mat_accent"))

    # Baggy pleated snow pants with dynamic bent knee & flared cuff
    leg_pts = [(0.130, 0.004, 0.78), (0.152, 0.048, 0.53), (0.162, 0.016, 0.34), (0.160, 0.010, 0.21)]
    leg_rad = [(0.132, 0.138), (0.124, 0.128), (0.138, 0.140), (0.126, 0.130)]
    side_parts.append(make_tube("puffer_leg", leg_pts, leg_rad, mats["mat_secondary"], segs=14, power=2.5))
    # Knee reinforcement patch cleanly proud of bent knee (ZERO z-fighting/clipping!)
    side_parts.append(make_bevel_box("puffer_knee", (0.154, 0.172, 0.53), (0.122, 0.046, 0.138), mats["mat_dark"], rot=(12, 0, -8), bevel=0.018))

    # Giant chunky moon-boots
    side_parts.extend(build_chunky_snowboard_boot(mats, x_pos=0.160, scale=1.18, style="puffer"))

    objs.extend(mirror_list(side_parts))
    objs.append(make_sphere("puffer_pelvis", (0, 0.0, 0.74), (0.200, 0.155, 0.112), mats["mat_secondary"], 14, 10))
    return objs


# =============================================================================
# 8 WACKY & PRO HEADGEAR (v2 — ZERO FLAT BRICKS, ZERO FLOATING DISCS)
# =============================================================================

def build_head_pro_helmet(mats):
    """Pro Aero Alpine Helmet: sculpted aero shell, vents, balaclava mask, curved wrap-around mirrored goggles + strap."""
    objs = []
    # Snug dark balaclava / lower face mask seated cleanly at Z=-0.01
    objs.append(make_loft("pro_h_balaclava", [
        superellipse_ring((0, 0.0, -0.012), 0.088, 0.090, 16, 2.2),
        superellipse_ring((0, 0.010, 0.075), 0.110, 0.122, 16, 2.2, y_front_scale=1.12),
        superellipse_ring((0, 0.008, 0.165), 0.116, 0.126, 16, 2.2),
    ], mats["mat_dark"]))

    # Sculpted aero snowboard helmet shell with rear spoiler
    objs.append(make_loft("pro_h_shell", [
        superellipse_ring((0, -0.012, 0.115), 0.134, 0.148, 20, 2.3, y_back_scale=1.20),
        superellipse_ring((0, -0.010, 0.190), 0.142, 0.162, 20, 2.3, y_back_scale=1.26),
        superellipse_ring((0, -0.016, 0.258), 0.124, 0.150, 20, 2.2, y_back_scale=1.26),
        superellipse_ring((0, -0.022, 0.308), 0.074, 0.106, 20, 2.1, y_back_scale=1.18),
    ], mats["mat_primary"]))

    # Top aero fin ridge + sculpted intake vents
    objs.append(make_bevel_box("pro_h_ridge", (0, -0.032, 0.298), (0.046, 0.185, 0.040), mats["mat_accent"], rot=(-12, 0, 0), bevel=0.012, taper_top=(0.62, 0.85)))
    for vx in (-0.056, 0.056):
        objs.append(make_bevel_box(f"pro_h_vent_{vx}", (vx, 0.062, 0.278), (0.030, 0.076, 0.020), mats["mat_dark"], rot=(24, 0, -10 if vx > 0 else 10), bevel=0.005))

    # Genuine CURVED wrap-around mirrored ski goggles (frame + curved iridescent lens!)
    objs.append(make_curved_visor("pro_h_goggle_frame", 0.010, 0.164, 0.142, 0.150, 0.102, arc_deg=126, thickness=0.022, segs=14, mat=mats["mat_dark"], nose_notch=0.018))
    objs.append(make_curved_visor("pro_h_goggle_lens",  0.014, 0.164, 0.140, 0.152, 0.078, arc_deg=116, thickness=0.014, segs=14, mat=mats["mat_emissive"], nose_notch=0.014))

    # Goggle elastic strap + rear clip
    strap_pts = [(-0.132, 0.065, 0.164), (-0.146, -0.025, 0.164), (-0.105, -0.158, 0.164), (0.0, -0.186, 0.164),
                 (0.105, -0.158, 0.164), (0.146, -0.025, 0.164), (0.132, 0.065, 0.164)]
    objs.append(make_tube("pro_h_strap", strap_pts, [(0.012, 0.026)] * 7, mats["mat_accent"], segs=8, power=3.0))
    objs.append(make_bevel_box("pro_h_strap_clip", (0, -0.190, 0.164), (0.034, 0.018, 0.044), mats["mat_metal"], bevel=0.005))

    # Molded ear pads + chinstrap buckle
    side_parts = [
        make_bevel_box("pro_h_earpad", (0.128, -0.005, 0.102), (0.038, 0.095, 0.105), mats["mat_dark"], rot=(0, 8, 0), bevel=0.014),
    ]
    objs.extend(mirror_list(side_parts))
    return objs


def build_head_marshmello(mats):
    """Marshmello DJ Bucket: crisp matte-white chamfered bucket, high-contrast dark obsidian X-eyes & smile with neon LED inner glow, chunky studio DJ headphones."""
    objs = []
    # Snug dark neck gasket at Z=-0.01..0.02
    objs.append(make_loft("mello_gasket", [
        superellipse_ring((0, 0, -0.012), 0.092, 0.092, 16, 2.0),
        superellipse_ring((0, 0, 0.025), 0.125, 0.125, 16, 2.0),
    ], mats["mat_dark"]))

    # Crisp matte-white chamfered bucket cylinder (Z=0.01 to 0.34) — clean flat chamfered top!
    objs.append(make_loft("mello_bucket", [
        superellipse_ring((0, 0, 0.008), 0.138, 0.138, 24, 2.0),
        superellipse_ring((0, 0, 0.030), 0.158, 0.158, 24, 2.0),
        superellipse_ring((0, 0, 0.175), 0.160, 0.160, 24, 2.0),
        superellipse_ring((0, 0, 0.315), 0.158, 0.158, 24, 2.0),
        superellipse_ring((0, 0, 0.336), 0.138, 0.138, 24, 2.0),
    ], mats["mat_white"]))

    # Subtle top bevelled rim lip
    objs.append(make_loft("mello_top_rim", [
        superellipse_ring((0, 0, 0.308), 0.163, 0.163, 24, 2.0),
        superellipse_ring((0, 0, 0.324), 0.163, 0.163, 24, 2.0),
    ], mats["mat_white"]))

    # High-contrast deep obsidian X-eyes with crisp glowing cyan inner LED bars!
    for sx in (-1, 1):
        ex = sx * 0.060
        ey = 0.152
        ez = 0.214
        for ang in (45, -45):
            objs.append(make_bevel_box(
                f"mello_eye_bg_{sx}_{ang}", (ex, ey, ez), (0.076, 0.020, 0.028),
                mats["mat_dark"], rot=(0, ang, -sx * 20), bevel=0.004
            ))
            objs.append(make_bevel_box(
                f"mello_eye_led_{sx}_{ang}", (ex, ey + 0.010, ez), (0.062, 0.008, 0.010),
                mats["mat_emissive"], rot=(0, ang, -sx * 20), bevel=0.002
            ))

    # Wide curved obsidian smile with crisp glowing inner arc
    smile_bg, smile_led = [], []
    for i in range(11):
        t = (i / 10.0) * 2.0 - 1.0
        ang = t * math.radians(44.0)
        r = 0.158
        x = math.sin(ang) * r
        y = math.cos(ang) * r
        z = 0.098 + (t * t) * 0.048
        smile_bg.append((x, y, z))
        smile_led.append((x * 1.045, y * 1.045, z))
    objs.append(make_tube("mello_smile_bg", smile_bg, 0.018, mats["mat_dark"], segs=8))
    objs.append(make_tube("mello_smile_led", smile_led, 0.007, mats["mat_emissive"], segs=8))

    # Chunky oversized DJ studio headphones arching cleanly OVER the flat top (no grey dome!)
    band_pts = []
    for i in range(13):
        t = (i / 12.0) * math.pi
        x = math.cos(t) * 0.184
        z = 0.185 + math.sin(t) * 0.195
        band_pts.append((x, -0.005, z))
    objs.append(make_tube("mello_dj_band", band_pts, [(0.022, 0.042)] * 13, mats["mat_dark"], segs=10, power=2.8))

    side_parts = [
        make_bevel_box("mello_earcup_pad",   (0.172, -0.005, 0.175), (0.042, 0.115, 0.125), mats["mat_dark"], bevel=0.018),
        make_bevel_box("mello_earcup_shell", (0.198, -0.005, 0.175), (0.036, 0.098, 0.110), mats["mat_accent"], bevel=0.015),
        make_bevel_box("mello_earcup_led",   (0.214, -0.005, 0.175), (0.012, 0.064, 0.072), mats["mat_emissive"], bevel=0.004),
    ]
    objs.extend(mirror_list(side_parts))
    return objs


def build_head_shark(mats):
    """Apex Shark Mascot (Fortnite Chomp Sr. style): chunky sculpted shark cowl, smooth sweeping snout, clean bold teeth, dark glossy visor inside, curved dorsal fin."""
    objs = []
    # Snug shark neck cowl extending cleanly to Z=-0.015
    objs.append(make_loft("shark_neck_cowl", [
        superellipse_ring((0, -0.01, -0.015), 0.112, 0.118, 16, 2.2),
        superellipse_ring((0, -0.01, 0.065), 0.135, 0.142, 16, 2.2),
    ], mats["mat_primary"]))

    # Smooth sweeping hydrodynamic shark upper head & snout
    objs.append(make_loft("shark_upper_head", [
        superellipse_ring((0, -0.155, 0.148), 0.115, 0.126, 18, 2.2, tilt_x=90),
        superellipse_ring((0, -0.045, 0.168), 0.158, 0.162, 18, 2.2, tilt_x=90),
        superellipse_ring((0, 0.065, 0.196), 0.148, 0.118, 18, 2.3, tilt_x=86),
        superellipse_ring((0, 0.180, 0.222), 0.115, 0.074, 18, 2.3, tilt_x=82),
        superellipse_ring((0, 0.280, 0.232), 0.064, 0.038, 18, 2.2, tilt_x=78),
        superellipse_ring((0, 0.328, 0.226), 0.020, 0.016, 18, 2.0, tilt_x=76),
    ], mats["mat_primary"]))

    # Sculpted rounded white lower jaw (cleanly tapered inside cheek — zero jaw-hinge seam overlap!)
    objs.append(make_loft("shark_lower_jaw", [
        superellipse_ring((0, -0.025, 0.068), 0.112, 0.056, 16, 2.2, tilt_x=94),
        superellipse_ring((0, 0.060, 0.048), 0.116, 0.050, 16, 2.3, tilt_x=98),
        superellipse_ring((0, 0.155, 0.042), 0.086, 0.036, 16, 2.3, tilt_x=102),
        superellipse_ring((0, 0.225, 0.048), 0.044, 0.022, 16, 2.2, tilt_x=105),
    ], mats["mat_white"]))

    # Deep glossy obsidian visor inside the open shark mouth (NO clipping yellow bar!)
    objs.append(make_sphere("shark_visor_dark", (0, 0.042, 0.126), (0.112, 0.116, 0.086), mats["mat_dark"], 18, 12))

    # Thick sweeping curved Bezier dorsal fin
    fin_pts = bezier_points((0, 0.055, 0.275), (0, 0.020, 0.365), (0, -0.055, 0.435), (0, -0.155, 0.455), steps=6)
    fin_rad = [(0.034 * (1 - i / 8), 0.105 * (1 - i / 7.5)) for i in range(len(fin_pts))]
    objs.append(make_tube("shark_dorsal_fin", fin_pts, fin_rad, mats["mat_primary"], segs=10, power=2.5))

    # Clean bold stylized white triangular teeth (5 upper, 5 lower, well-spaced)
    for i in range(-2, 3):
        ang = i * math.radians(22.0)
        tx = math.sin(ang) * 0.104
        ty = 0.095 + math.cos(ang) * 0.118
        objs.append(make_tube(
            f"shark_tooth_u_{i}",
            [(tx, ty, 0.174), (tx * 0.94, ty - 0.006, 0.132)],
            [0.018, 0.003], mats["mat_white"], segs=6
        ))
        tx2 = math.sin(ang) * 0.088
        ty2 = 0.082 + math.cos(ang) * 0.100
        objs.append(make_tube(
            f"shark_tooth_l_{i}",
            [(tx2, ty2, 0.062), (tx2 * 0.94, ty2 - 0.004, 0.098)],
            [0.015, 0.003], mats["mat_white"], segs=6
        ))

    # Fierce expressive brow ridge + bold glowing eyes + sculpted gill slits (mirrored)
    side_parts = [
        make_bevel_box("shark_brow", (0.112, 0.148, 0.252), (0.048, 0.072, 0.022), mats["mat_primary"], rot=(12, -18, -24), bevel=0.008),
        make_sphere("shark_eye_socket", (0.118, 0.148, 0.232), (0.034, 0.046, 0.030), mats["mat_dark"], 12, 8, rot=(0, 0, -24)),
        make_sphere("shark_eye_glow",   (0.132, 0.160, 0.234), (0.020, 0.030, 0.018), mats["mat_emissive"], 10, 8, rot=(0, 0, -24)),
    ]
    for g in range(3):
        side_parts.append(make_bevel_box(
            f"shark_gill_{g}", (0.154 - g * 0.006, -0.028 - g * 0.038, 0.150),
            (0.020, 0.014, 0.080), mats["mat_dark"], rot=(10, 0, -10), bevel=0.004
        ))
    objs.extend(mirror_list(side_parts))
    return objs


def build_head_crt_tv(mats):
    """Retro CRT TV Monitor Head: chunky beveled cabinet, deeply recessed dark obsidian CRT glass with glowing neon pixel face, thick antennas, rear vent louvers."""
    objs = []
    # Snug dark neck mount collar at Z=-0.012..0.045
    objs.append(make_loft("crt_neck_mount", [
        superellipse_ring((0, 0, -0.012), 0.095, 0.095, 16, 2.2),
        superellipse_ring((0, 0, 0.048), 0.118, 0.110, 16, 2.6),
    ], mats["mat_dark"]))

    # Main chunky CRT cabinet (Z=0.03 to 0.33)
    objs.append(make_bevel_box("crt_body_front", (0, 0.012, 0.180), (0.352, 0.235, 0.292), mats["mat_primary"], bevel=0.026, bevel_segs=3))
    # Classic tapered rear CRT cathode-ray housing (-Y) with vent louvers
    objs.append(make_bevel_box("crt_body_rear", (0, -0.135, 0.180), (0.260, 0.130, 0.220), mats["mat_secondary"], bevel=0.024, taper_top=(0.90, 0.90)))
    for vz in (0.13, 0.17, 0.21, 0.25):
        objs.append(make_bevel_box(f"crt_vent_{vz}", (0, -0.200, vz), (0.16, 0.014, 0.012), mats["mat_dark"], bevel=0.003))

    # Deep dark obsidian CRT glass bezel & glossy curved dark screen (high contrast!)
    objs.append(make_bevel_box("crt_bezel", (-0.024, 0.128, 0.182), (0.255, 0.030, 0.228), mats["mat_dark"], bevel=0.014))
    objs.append(make_sphere("crt_glass", (-0.024, 0.124, 0.182), (0.114, 0.032, 0.096), mats["mat_dark"], 18, 12))

    # Crisp glowing neon-cyan pixel-art happy eyes (^ ^) and blocky smile POPPING off the dark glass!
    for ex in (-0.072, 0.024):
        objs.append(make_bevel_box(f"crt_eye_l_{ex}", (ex - 0.013, 0.156, 0.208), (0.034, 0.012, 0.014), mats["mat_emissive"], rot=(0, 35, 0), bevel=0.003))
        objs.append(make_bevel_box(f"crt_eye_r_{ex}", (ex + 0.013, 0.156, 0.208), (0.034, 0.012, 0.014), mats["mat_emissive"], rot=(0, -35, 0), bevel=0.003))
    objs.append(make_bevel_box("crt_smile_mid", (-0.024, 0.156, 0.146), (0.072, 0.012, 0.016), mats["mat_emissive"], bevel=0.003))
    objs.append(make_bevel_box("crt_smile_l", (-0.064, 0.154, 0.160), (0.018, 0.012, 0.022), mats["mat_emissive"], bevel=0.003))
    objs.append(make_bevel_box("crt_smile_r", (0.016, 0.154, 0.160), (0.018, 0.012, 0.022), mats["mat_emissive"], bevel=0.003))

    # Right-side rotary tuning dials + speaker grille
    for dz, mat_d in ((0.244, "mat_accent"), (0.190, "mat_metal")):
        objs.append(make_tube(f"crt_dial_{dz}", [(0.132, 0.128, dz), (0.132, 0.156, dz)], [0.022, 0.020], mats[mat_d], segs=12))
    for sz in (0.140, 0.120, 0.100):
        objs.append(make_bevel_box(f"crt_spk_{sz}", (0.132, 0.134, sz), (0.044, 0.012, 0.009), mats["mat_dark"], bevel=0.002))

    # Thickened readable rabbit-ear antennas with glowing neon bulbs
    objs.append(make_bevel_box("crt_ant_base", (0, 0.01, 0.332), (0.105, 0.070, 0.032), mats["mat_dark"], bevel=0.010))
    side_parts = [
        make_tube("crt_ant_rod", [(0.026, 0.01, 0.342), (0.145, -0.025, 0.505)], [0.015, 0.009], mats["mat_metal"], segs=8),
        make_sphere("crt_ant_tip", (0.148, -0.026, 0.515), (0.026, 0.026, 0.026), mats["mat_emissive"], 12, 8),
    ]
    objs.extend(mirror_list(side_parts))
    return objs


def build_head_cat_cyber(mats):
    """Cyber-Cat LED Helmet: faceted sci-fi helmet, HUGE glossy obsidian curved faceplate visor, glowing neon cat eyes + whiskers, mechanical LED cat ears."""
    objs = []
    # Flared cyber neck collar seated cleanly at Z=-0.012
    objs.append(make_loft("cat_collar", [
        superellipse_ring((0, 0, -0.014), 0.104, 0.112, 18, 2.3),
        superellipse_ring((0, 0, 0.035), 0.124, 0.136, 18, 2.4),
    ], mats["mat_dark"]))

    # Sculpted aerodynamic cyber helmet shell (faceted sci-fi motorcycle silhouette)
    objs.append(make_loft("cat_helmet_dome", [
        superellipse_ring((0, -0.006, 0.022), 0.118, 0.132, 20, 2.4, y_front_scale=1.08),
        superellipse_ring((0, 0.000, 0.105), 0.144, 0.160, 20, 2.5, y_front_scale=1.12),
        superellipse_ring((0, -0.006, 0.195), 0.148, 0.166, 20, 2.4, y_front_scale=1.10),
        superellipse_ring((0, -0.014, 0.270), 0.124, 0.144, 20, 2.2),
        superellipse_ring((0, -0.020, 0.320), 0.068, 0.090, 20, 2.0),
    ], mats["mat_primary"]))

    # HUGE unbroken glossy obsidian curved panoramic faceplate visor (cleanly proud of dome — zero clipping!)
    objs.append(make_curved_visor("cat_visor", 0.022, 0.162, 0.154, 0.172, 0.140, arc_deg=144, thickness=0.020, segs=16, mat=mats["mat_dark"], nose_notch=0.0))

    side_parts = []
    # Razor-sharp glowing neon-magenta cat eyes & HUD cheek whiskers set cleanly on dark obsidian visor
    side_parts.append(make_bevel_box("cat_eye_led",    (0.056, 0.194, 0.184), (0.062, 0.012, 0.022), mats["mat_emissive"], rot=(0, -18, -24), bevel=0.004))
    side_parts.append(make_bevel_box("cat_whisker_1",  (0.122, 0.148, 0.136), (0.052, 0.012, 0.012), mats["mat_emissive"], rot=(0, 8, -48), bevel=0.003))
    side_parts.append(make_bevel_box("cat_whisker_2",  (0.126, 0.140, 0.110), (0.048, 0.012, 0.012), mats["mat_emissive"], rot=(0, -6, -48), bevel=0.003))

    # Sculpted mechanical angular cat ears with recessed glowing LED channels
    side_parts.append(make_loft("cat_ear_outer", [
        superellipse_ring((0.090, -0.005, 0.278), 0.054, 0.048, 10, 3.0, rot_z=-16),
        superellipse_ring((0.122, -0.002, 0.365), 0.040, 0.034, 10, 3.0, rot_z=-16),
        superellipse_ring((0.140, 0.002, 0.442), 0.014, 0.014, 10, 2.5, rot_z=-16),
    ], mats["mat_primary"]))
    side_parts.append(make_loft("cat_ear_glow", [
        superellipse_ring((0.092, 0.028, 0.296), 0.032, 0.016, 8, 3.0, rot_z=-16),
        superellipse_ring((0.120, 0.024, 0.365), 0.022, 0.014, 8, 3.0, rot_z=-16),
        superellipse_ring((0.134, 0.018, 0.418), 0.008, 0.008, 8, 2.4, rot_z=-16),
    ], mats["mat_emissive"]))

    # Metallic cyber ear-pods with glowing trim ring
    side_parts.append(make_sphere("cat_ear_pod", (0.152, -0.012, 0.165), (0.030, 0.058, 0.058), mats["mat_metal"], 12, 8))
    side_parts.append(make_sphere("cat_ear_pod_led", (0.172, -0.012, 0.165), (0.012, 0.032, 0.032), mats["mat_emissive"], 10, 8))

    objs.extend(mirror_list(side_parts))
    return objs


def build_head_bear_beanie(mats):
    """Shredder Bear Mascot: charismatic bear head, ribbed knit slouchy beanie + fluffy pom, curved snow goggles on forehead, glossy eyes."""
    objs = []
    # Sculpted charismatic bear head & cheeks
    objs.append(make_sphere("bear_head", (0, 0.000, 0.152), (0.152, 0.148, 0.142), mats["mat_primary"], 18, 12))
    objs.append(make_sphere("bear_cheeks", (0, 0.024, 0.112), (0.162, 0.132, 0.092), mats["mat_primary"], 16, 10))
    # Contrasting snout + glossy dark nose + cute smile
    objs.append(make_sphere("bear_muzzle", (0, 0.138, 0.114), (0.076, 0.072, 0.058), mats["mat_secondary"], 16, 10))
    objs.append(make_sphere("bear_nose", (0, 0.204, 0.134), (0.034, 0.024, 0.022), mats["mat_dark"], 12, 8))
    objs.append(make_tube("bear_mouth", [(-0.030, 0.194, 0.096), (0.0, 0.204, 0.088), (0.030, 0.194, 0.096)], 0.007, mats["mat_dark"], segs=8))

    # Slouchy knit beanie with thick ribbed fold-over cuff!
    objs.append(make_loft("bear_beanie_cuff", [
        superellipse_ring((0, -0.022, 0.196), 0.160, 0.160, 20, 2.2, tilt_x=18),
        superellipse_ring((0, -0.028, 0.224), 0.166, 0.166, 20, 2.2, tilt_x=18),
        superellipse_ring((0, -0.034, 0.246), 0.156, 0.156, 20, 2.2, tilt_x=18),
    ], mats["mat_accent"]))
    objs.append(make_loft("bear_beanie", [
        superellipse_ring((0, -0.034, 0.235), 0.152, 0.152, 18, 2.2, tilt_x=22),
        superellipse_ring((0, -0.060, 0.295), 0.136, 0.138, 18, 2.2, tilt_x=26),
        superellipse_ring((0, -0.095, 0.348), 0.098, 0.102, 18, 2.1, tilt_x=30),
        superellipse_ring((0, -0.122, 0.378), 0.048, 0.050, 18, 2.0, tilt_x=32),
    ], mats["mat_accent"]))
    objs.append(make_sphere("bear_pompom", (0, -0.140, 0.398), (0.050, 0.050, 0.050), mats["mat_white"], 14, 10))

    # Genuine CURVED alpine goggles pushed up on the forehead (NOT a flat rectangle!)
    objs.append(make_curved_visor("bear_gog_frame", 0.015, 0.238, 0.154, 0.158, 0.088, arc_deg=116, thickness=0.024, segs=14, mat=mats["mat_dark"], tilt_x=-14, nose_notch=0.014))
    objs.append(make_curved_visor("bear_gog_lens",  0.020, 0.238, 0.152, 0.160, 0.064, arc_deg=106, thickness=0.014, segs=14, mat=mats["mat_emissive"], tilt_x=-14, nose_notch=0.010))

    side_parts = [
        make_sphere("bear_ear_outer", (0.132, -0.005, 0.288), (0.058, 0.036, 0.058), mats["mat_primary"], 12, 8, rot=(0, -18, 0)),
        make_sphere("bear_ear_inner", (0.132, 0.016, 0.288), (0.036, 0.022, 0.036), mats["mat_secondary"], 10, 8, rot=(0, -18, 0)),
        make_sphere("bear_eye",       (0.066, 0.132, 0.164), (0.024, 0.022, 0.026), mats["mat_dark"], 12, 8),
        make_sphere("bear_eye_shine", (0.073, 0.150, 0.174), (0.009, 0.008, 0.009), mats["mat_white"], 8, 6),
    ]
    objs.extend(mirror_list(side_parts))
    return objs


def build_head_viking(mats):
    """Frost Viking Helm: riveted steel dome + crest, silky-smooth Bezier curved ivory horns, riveted fur brow band, glowing frost eyes (compact low-seated profile!)."""
    objs = []
    # Compact dark shadowed face seated deeply into neck/traps (50% shorter exposed neck!)
    objs.append(make_loft("viking_neck_base", [
        superellipse_ring((0, 0.0, -0.015), 0.114, 0.118, 16, 2.2),
        superellipse_ring((0, 0.004, 0.048), 0.122, 0.128, 16, 2.2),
        superellipse_ring((0, 0.004, 0.112), 0.118, 0.126, 16, 2.2),
    ], mats["mat_dark"]))

    # Sculpted steel dome helmet seated low (Z=0.105 to 0.315)
    objs.append(make_loft("viking_dome", [
        superellipse_ring((0, 0.000, 0.108), 0.148, 0.158, 20, 2.2),
        superellipse_ring((0, -0.002, 0.178), 0.146, 0.156, 20, 2.2),
        superellipse_ring((0, -0.004, 0.255), 0.115, 0.125, 20, 2.1),
        superellipse_ring((0, -0.004, 0.310), 0.050, 0.056, 20, 2.0),
    ], mats["mat_metal"]))

    # Raised golden/Nordic central crest + armored noseguard
    crest_pts = bezier_points((0, 0.158, 0.132), (0, 0.128, 0.328), (0, -0.128, 0.328), (0, -0.158, 0.132), steps=10)
    objs.append(make_tube("viking_crest", crest_pts, [(0.024, 0.020)] * len(crest_pts), mats["mat_accent"], segs=8, power=3.0))
    objs.append(make_bevel_box("viking_noseguard", (0, 0.152, 0.092), (0.040, 0.024, 0.104), mats["mat_metal"], rot=(-8, 0, 0), bevel=0.006))

    # Chunky sculpted fur trim band + metallic riveted Nordic brow rim!
    objs.append(make_loft("viking_fur_band", [
        superellipse_ring((0, 0.000, 0.092), 0.160, 0.170, 20, 2.2),
        superellipse_ring((0, 0.000, 0.124), 0.172, 0.180, 20, 2.2),
        superellipse_ring((0, 0.000, 0.154), 0.156, 0.166, 20, 2.2),
    ], mats["mat_secondary"]))
    objs.append(make_loft("viking_brow_trim", [
        superellipse_ring((0, 0.000, 0.146), 0.162, 0.172, 20, 2.2),
        superellipse_ring((0, 0.000, 0.166), 0.158, 0.168, 20, 2.2),
    ], mats["mat_accent"]))

    # Metallic rivets around brow rim & steel dome
    for i in range(8):
        ang = (2.0 * math.pi * i) / 8.0 + math.pi / 8.0
        objs.append(make_sphere(
            f"viking_rivet_{i}",
            (math.cos(ang) * 0.165, math.sin(ang) * 0.175, 0.124),
            (0.015, 0.015, 0.015), mats["mat_accent"], 8, 6
        ))

    # Silky-smooth 12-segment Bezier sweeping curved ivory horns + glowing frost eyes (mirrored)
    side_parts = []
    side_parts.append(make_tube(
        "viking_horn_socket",
        [(0.126, 0.008, 0.196), (0.166, 0.016, 0.204)],
        [0.050, 0.046], mats["mat_accent"], segs=12
    ))
    horn_pts = bezier_points(
        (0.154, 0.014, 0.200),
        (0.268, 0.044, 0.216),
        (0.335, 0.100, 0.302),
        (0.288, 0.150, 0.432),
        steps=10
    )
    horn_rad = [0.044 * (1.0 - 0.86 * (i / 10.0) ** 1.15) for i in range(len(horn_pts))]
    side_parts.append(make_tube("viking_horn", horn_pts, horn_rad, mats["mat_white"], segs=12))

    # Fierce glowing frost-cyan eyes peering from obsidian shadow right under brow
    side_parts.append(make_bevel_box("viking_eye_glow", (0.052, 0.128, 0.080), (0.046, 0.018, 0.018), mats["mat_emissive"], rot=(0, -14, -20), bevel=0.004))

    objs.extend(mirror_list(side_parts))
    return objs


def build_head_crown_flame(mats):
    """Apex Gold Crown + Neon Shades: sleek dark glossy obsidian helmet/hood, wrap-around neon sport visor, chunky beveled royal gold crown with jaunty 8-deg tilt."""
    objs = []
    # Sleek sculpted dark obsidian hood/helmet seated cleanly at Z=-0.014
    objs.append(make_loft("crown_hood", [
        superellipse_ring((0, 0.000, -0.014), 0.104, 0.114, 20, 2.3),
        superellipse_ring((0, 0.000, 0.055), 0.128, 0.140, 20, 2.3),
        superellipse_ring((0, -0.004, 0.145), 0.140, 0.154, 20, 2.3, y_back_scale=1.15),
        superellipse_ring((0, -0.008, 0.232), 0.134, 0.148, 20, 2.2, y_back_scale=1.15),
        superellipse_ring((0, -0.010, 0.292), 0.090, 0.106, 20, 2.1),
    ], mats["mat_dark"]))

    # Sleek CURVED wrap-around neon sport sunglasses (152-deg wrap, thin aerodynamic shield profile!)
    objs.append(make_curved_visor("crown_shades_frame", 0.010, 0.160, 0.152, 0.164, 0.078, arc_deg=154, thickness=0.018, segs=18, mat=mats["mat_dark"], nose_notch=0.018))
    objs.append(make_curved_visor("crown_shades_lens",  0.014, 0.160, 0.150, 0.166, 0.058, arc_deg=146, thickness=0.012, segs=18, mat=mats["mat_emissive"], nose_notch=0.014))

    # Chunky beveled royal golden crown perched with bold 8-deg jaunty swagger tilt!
    tilt = Euler((math.radians(-6), math.radians(8), 0), 'XYZ').to_matrix()
    def c_pt(x, y, z):
        return (tilt @ Vector((x, y, z - 0.265))) + Vector((0, 0, 0.265))

    crown_band_rings = []
    for cz, rx, ry in ((0.250, 0.136, 0.144), (0.312, 0.150, 0.158)):
        ring = []
        for s in range(16):
            a = (2.0 * math.pi * s) / 16
            ring.append(c_pt(math.cos(a) * rx, math.sin(a) * ry, cz))
        crown_band_rings.append(ring)
    objs.append(make_loft("crown_band", crown_band_rings, mats["mat_metal"]))

    # 5 bold chunky faceted royal crown peaks + glowing inset gems
    for i in range(5):
        ang = (2.0 * math.pi * i) / 5.0 + math.pi / 10.0
        bx = math.cos(ang) * 0.140
        by = math.sin(ang) * 0.148
        is_front = (by > 0.05)
        peak_h = 0.445 if is_front else 0.415
        objs.append(make_tube(
            f"crown_peak_{i}",
            [c_pt(bx, by, 0.302), c_pt(bx * 1.10, by * 1.10, peak_h)],
            [(0.050, 0.030), (0.014, 0.012)],
            mats["mat_metal"], segs=6, power=3.2
        ))
        # Subtle gold orb finial on each crown peak
        objs.append(make_sphere(f"crown_orb_{i}", c_pt(bx * 1.11, by * 1.11, peak_h + 0.010), 0.018, mats["mat_metal"], 10, 8))
        # Glowing neon gem inset cleanly on crown band
        objs.append(make_bevel_box(
            f"crown_gem_{i}",
            c_pt(math.cos(ang) * 0.152, math.sin(ang) * 0.160, 0.284),
            (0.026, 0.020, 0.032),
            mats["mat_emissive"], rot=(0, 45, math.degrees(ang)), bevel=0.004
        ))

    return objs


# =============================================================================
# ASSET REGISTRY
# =============================================================================

BODY_BUILDERS = [
    ("body_human_pro",    build_body_human_pro),
    ("body_human_street", build_body_human_street),
    ("body_robot_cyber",  build_body_robot_cyber),
    ("body_yeti_beast",   build_body_yeti_beast),
    ("body_alien_astro",  build_body_alien_astro),
    ("body_plush_golem",  build_body_plush_golem),
]

HEAD_BUILDERS = [
    ("head_pro_helmet",  build_head_pro_helmet),
    ("head_marshmello",  build_head_marshmello),
    ("head_shark",       build_head_shark),
    ("head_crt_tv",      build_head_crt_tv),
    ("head_cat_cyber",   build_head_cat_cyber),
    ("head_bear_beanie", build_head_bear_beanie),
    ("head_viking",      build_head_viking),
    ("head_crown_flame", build_head_crown_flame),
]

ARCHETYPE_HEAD_PAIRINGS = {
    "body_human_pro":    "head_pro_helmet",
    "body_human_street": "head_marshmello",
    "body_robot_cyber":  "head_cat_cyber",
    "body_yeti_beast":   "head_viking",
    "body_alien_astro":  "head_crt_tv",
    "body_plush_golem":  "head_shark",
}


# =============================================================================
# EXPORT PIPELINE
# =============================================================================

def export_all_glbs():
    os.makedirs(EXPORT_DIR, exist_ok=True)
    report = []

    for asset_name, builder_fn in BODY_BUILDERS + HEAD_BUILDERS:
        clear_scene()
        mats = create_materials(SHOWCASE_PALETTES.get(asset_name))
        parts = builder_fn(mats)
        joined = apply_modifiers_and_join(parts, asset_name)

        bm = bmesh.new()
        bm.from_mesh(joined.data)
        bmesh.ops.triangulate(bm, faces=bm.faces)
        tri_count = len(bm.faces)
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
        report.append((asset_name, tri_count, size_kb))
        print(f"[EXPORT] {asset_name}.glb -> {tri_count} tris, {size_kb:.1f} KB")

    return report


# =============================================================================
# CYCLES STUDIO CONTACT SHEET RENDERING (HIGH-CONTRAST 3-POINT + RIM)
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

    scene.view_settings.view_transform = 'AgX' if 'AgX' in [i.identifier for i in scene.view_settings.bl_rna.properties['view_transform'].enum_items] else 'Filmic'
    scene.view_settings.exposure = -0.15

    # Deep dark-blue cinematic studio backdrop (lets neon emissives & rim highlights POP!)
    world = bpy.data.worlds.new("StudioWorld")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    bg.inputs["Color"].default_value = (0.008, 0.016, 0.038, 1.0)
    bg.inputs["Strength"].default_value = 0.35

    floor_mesh = bpy.data.meshes.new("StudioFloor")
    floor_obj = bpy.data.objects.new("StudioFloor", floor_mesh)
    bpy.context.collection.objects.link(floor_obj)
    bm = bmesh.new()
    bmesh.ops.create_grid(bm, x_segments=2, y_segments=2, size=18.0)
    bm.to_mesh(floor_mesh)
    bm.free()
    floor_mat = bpy.data.materials.new("StudioFloorMat")
    floor_mat.use_nodes = True
    bsdf = floor_mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (0.012, 0.022, 0.048, 1.0)
    bsdf.inputs["Roughness"].default_value = 0.36
    bsdf.inputs["Metallic"].default_value = 0.08
    floor_obj.data.materials.append(floor_mat)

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


def add_camera(loc, target, lens=50.0):
    cdata = bpy.data.cameras.new("StudioCam")
    cdata.lens = lens
    cobj = bpy.data.objects.new("StudioCam", cdata)
    bpy.context.collection.objects.link(cobj)
    cobj.location = Vector(loc)
    direction = Vector(target) - Vector(loc)
    cobj.rotation_euler = direction.to_track_quat('-Z', 'Y').to_euler()
    bpy.context.scene.camera = cobj
    return cobj


def render_archetypes_sheet(out_path):
    """Render all 6 bodies with fitted headgear in a 3/4 front lineup."""
    clear_scene()
    scene = setup_studio_scene(1600, 900, samples=28)

    head_map = dict(HEAD_BUILDERS)
    spacing = 1.16
    start_x = -spacing * 2.5

    for idx, (bname, bfn) in enumerate(BODY_BUILDERS):
        cx = start_x + idx * spacing
        bmats = create_materials(SHOWCASE_PALETTES.get(bname))
        bparts = bfn(bmats)
        bobj = apply_modifiers_and_join(bparts, f"render_{bname}")
        bobj.location = Vector((cx, 0.0, 0.0))
        bobj.rotation_euler = Euler((0, 0, math.radians(-24.0)), 'XYZ')

        hname = ARCHETYPE_HEAD_PAIRINGS[bname]
        hmats = create_materials(SHOWCASE_PALETTES.get(hname))
        hparts = head_map[hname](hmats)
        hobj = apply_modifiers_and_join(hparts, f"render_{hname}_{idx}")
        hobj.location = Vector((cx, 0.0, NECK_Z))
        hobj.rotation_euler = Euler((0, 0, math.radians(-24.0)), 'XYZ')

    # Dramatic 3-Point + Strong Rim Lighting
    add_area_light("KeyLight",  (4.5,  5.8, 4.6), (0.0, 0.0, 1.0), energy=1150, size=3.2, color=(1.0, 0.96, 0.90))
    add_area_light("FillLight", (-5.5, 4.2, 2.6), (0.0, 0.0, 1.0), energy=260,  size=4.2, color=(0.64, 0.80, 1.0))
    add_area_light("RimLight",  (-0.8, -4.6, 3.6), (0.0, 0.0, 1.1), energy=1500, size=4.8, color=(0.35, 0.78, 1.0))

    add_camera((0.0, 8.4, 1.32), (0.0, 0.0, 0.96), lens=36.0)

    scene.render.filepath = out_path
    bpy.ops.render.render(write_still=True)
    print(f"[RENDER] Saved archetypes sheet -> {out_path}")


def render_headgear_sheet(out_path):
    """Render all 8 headgear close-up in a clean 2x4 studio grid (NO floating discs!)."""
    clear_scene()
    scene = setup_studio_scene(1600, 900, samples=28)

    floor = bpy.data.objects.get("StudioFloor")
    if floor:
        bpy.data.objects.remove(floor, do_unlink=True)

    col_spacing = 0.66
    start_x = -col_spacing * 1.5
    row_zs = [0.64, 0.02]

    for idx, (hname, hfn) in enumerate(HEAD_BUILDERS):
        row = idx // 4
        col = idx % 4
        cx = start_x + col * col_spacing
        cz = row_zs[row]

        hmats = create_materials(SHOWCASE_PALETTES.get(hname))
        hparts = hfn(hmats)
        hobj = apply_modifiers_and_join(hparts, f"render_{hname}")
        hobj.location = Vector((cx, 0.0, cz))
        hobj.rotation_euler = Euler((0, 0, math.radians(-26.0)), 'XYZ')

    add_area_light("KeyLight",  (2.4,  3.5, 2.2), (0.0, 0.0, 0.50), energy=520, size=2.0, color=(1.0, 0.96, 0.90))
    add_area_light("FillLight", (-2.8, 2.6, 1.4), (0.0, 0.0, 0.50), energy=160, size=2.6, color=(0.66, 0.82, 1.0))
    add_area_light("RimLight",  (0.0, -2.6, 2.0), (0.0, 0.0, 0.55), energy=680, size=3.0, color=(0.35, 0.80, 1.0))

    add_camera((0.0, 3.65, 0.58), (0.0, 0.0, 0.50), lens=42.0)

    scene.render.filepath = out_path
    bpy.ops.render.render(write_still=True)
    print(f"[RENDER] Saved headgear sheet -> {out_path}")


# =============================================================================
# CLI ENTRYPOINT
# =============================================================================

def main():
    argv = sys.argv
    if "--" in argv:
        argv = argv[argv.index("--") + 1:]
    else:
        argv = []

    parser = argparse.ArgumentParser(description="Build Apex Drop characters & headgear GLBs")
    parser.add_argument("--version", default="v2", help="Render version suffix (e.g. v1, v2)")
    parser.add_argument("--critic-dir", default=DEFAULT_CRITIC_DIR, help="Output directory for critic contact sheets")
    parser.add_argument("--skip-export", action="store_true", help="Skip GLB export")
    parser.add_argument("--skip-render", action="store_true", help="Skip studio contact sheet renders")
    args = parser.parse_args(argv)

    if not args.skip_export:
        export_all_glbs()

    if not args.skip_render:
        os.makedirs(args.critic_dir, exist_ok=True)
        arch_path = os.path.join(args.critic_dir, f"archetypes_{args.version}.png")
        head_path = os.path.join(args.critic_dir, f"headgear_{args.version}.png")
        render_archetypes_sheet(arch_path)
        render_headgear_sheet(head_path)


if __name__ == "__main__":
    main()
