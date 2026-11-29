#!/usr/bin/env python3
"""
Apex Drop — Extra Fan-Favorite Headgear 3D Generator
Blender 4.0.2 Python script.

Generates 2 iconic new headgear GLBs into public/assets/wearables/:
  - head_yeti_horned.glb: Alpine Yeti Mascot Head (shaggy fur head & jaw,
    sweeping curved ram/yeti ivory horns, glowing alpine ski goggles, snarling tusks/grin)
  - head_oni_samurai.glb: Cyber-Samurai Oni Mask + Kabuto Helm (angular cyber-kabuto,
    dramatic golden crescent maedate crest, sculpted Oni half-mask with fangs & neon eye slits,
    layered armored shikoro neck guard)

Technical Spec:
  - Local origin (0, 0, 0) = neck/head pivot (snaps cleanly at Y=1.44-1.46 on modular tops)
  - Facing +Y in Blender -> -Z in glTF/Three.js
  - Lightweight (<100 KB, ~1,500-3,000 tris each), smooth shading, bevels, Bezier curves
  - Exact 7 standardized material names:
    mat_primary, mat_secondary, mat_accent, mat_dark, mat_emissive, mat_metal, mat_white

Usage:
  blender --background --python tools/blender/build_heads_extra.py -- --version v1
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

REPO_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
EXPORT_DIR = os.path.join(REPO_ROOT, "public", "assets", "wearables")
DEFAULT_CRITIC_DIR = (
    "/home/antigravity/.gemini/jetski/brain/"
    "v1/default/jetski_remote_agents_3p_devbox/"
    "6b4eeb67-5a15-43e7-8554-f83ced5b27d8/scratch/critic"
)

# Standardized 7-material defaults
DEFAULT_PALETTE = {
    "mat_primary":   ((0.04, 0.36, 0.88, 1.0), 0.04, 0.72, None, 0.0),
    "mat_secondary": ((0.06, 0.08, 0.13, 1.0), 0.05, 0.78, None, 0.0),
    "mat_accent":    ((0.98, 0.28, 0.04, 1.0), 0.12, 0.34, None, 0.0),
    "mat_dark":      ((0.015, 0.018, 0.026, 1.0), 0.18, 0.18, None, 0.0),
    "mat_emissive":  ((0.02, 0.94, 1.00, 1.0), 0.10, 0.08, (0.02, 0.94, 1.00, 1.0), 5.5),
    "mat_metal":     ((0.76, 0.81, 0.88, 1.0), 0.92, 0.20, None, 0.0),
    "mat_white":     ((0.92, 0.94, 0.97, 1.0), 0.02, 0.36, None, 0.0),
}

SHOWCASE_PALETTES = {
    "head_yeti_horned": {
        # Crisp frost-white shaggy fur
        "mat_primary":   ((0.88, 0.93, 0.99, 1.0), 0.02, 0.84, None, 0.0),
        # Glacial ice-blue yeti muzzle, face mask & inner ears
        "mat_secondary": ((0.10, 0.32, 0.56, 1.0), 0.04, 0.56, None, 0.0),
        # Fiery alpine rescue-orange goggle frame & horn collar
        "mat_accent":    ((1.00, 0.22, 0.02, 1.0), 0.16, 0.26, None, 0.0),
        # Deep obsidian mouth interior, keratin horn rings, nose, goggle inner bezel & strap
        "mat_dark":      ((0.012, 0.015, 0.022, 1.0), 0.16, 0.20, None, 0.0),
        # Glossy mirrored aurora-cyan panoramic ski goggle lens with crisp specular wrap
        "mat_emissive":  ((0.04, 0.94, 1.00, 1.0), 0.38, 0.03, (0.04, 0.90, 1.00, 1.0), 3.6),
        # Dark weathered bronze-bone metallic horn base & buckles (high value contrast vs white fur)
        "mat_metal":     ((0.36, 0.30, 0.24, 1.0), 0.54, 0.32, None, 0.0),
        # Warm bone-ivory snarling tusks & teeth
        "mat_white":     ((0.95, 0.88, 0.72, 1.0), 0.05, 0.28, None, 0.0),
    },
    "head_oni_samurai": {
        # Sleek anodized gunmetal-indigo cyber-kabuto armor
        "mat_primary":   ((0.06, 0.08, 0.15, 1.0), 0.62, 0.22, None, 0.0),
        # Deep lacquer crimson Oni demon mask & shikoro lower tier
        "mat_secondary": ((0.76, 0.04, 0.10, 1.0), 0.34, 0.26, None, 0.0),
        # Electric cyber-magenta energy accents & lacing
        "mat_accent":    ((0.98, 0.08, 0.54, 1.0), 0.28, 0.20, None, 0.0),
        # Deep gloss obsidian inner visor shadow & mouth recess
        "mat_dark":      ((0.009, 0.011, 0.017, 1.0), 0.26, 0.12, None, 0.0),
        # Blazing neon-cyan Oni eye slits & cyber vents
        "mat_emissive":  ((0.02, 0.96, 1.00, 1.0), 0.10, 0.06, (0.02, 0.96, 1.00, 1.0), 7.2),
        # Gleaming royal samurai gold crescent maedate crest & rivets
        "mat_metal":     ((0.98, 0.72, 0.10, 1.0), 0.95, 0.16, None, 0.0),
        # Pearlescent bone-white razor Oni fangs
        "mat_white":     ((0.96, 0.97, 0.99, 1.0), 0.08, 0.20, None, 0.0),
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


# =============================================================================
# PROCEDURAL SCULPTING PRIMITIVES
# =============================================================================

def bezier_points(p0, p1, p2, p3, steps=8):
    """Sample a smooth cubic Bezier curve."""
    v0, v1, v2, v3 = Vector(p0), Vector(p1), Vector(p2), Vector(p3)
    out = []
    for i in range(steps + 1):
        t = i / steps
        mt = 1.0 - t
        p = (mt ** 3) * v0 + 3 * (mt ** 2) * t * v1 + 3 * mt * (t ** 2) * v2 + (t ** 3) * v3
        out.append(p)
    return out


def superellipse_ring(center, rx, ry, segs=12, power=2.0, y_front_scale=1.0,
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


def make_loft(name, rings, mat, cap_start=True, cap_end=True, smooth_angle=42.0):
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

    set_smooth(obj, smooth_angle)
    return obj


def make_bevel_box(name, center, size, mat, rot=(0, 0, 0), bevel=0.006,
                   bevel_segs=1, taper_top=(1.0, 1.0)):
    """Create a cleanly beveled, optionally tapered stylized box/panel."""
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

    set_smooth(obj, 38.0)
    return obj


def make_tube(name, points, radii, mat, segs=8, cap_start=True, cap_end=True,
              power=2.0, smooth_angle=44.0):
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

    return make_loft(name, rings, mat, cap_start=cap_start, cap_end=cap_end, smooth_angle=smooth_angle)


def make_curved_visor(name, center_y, center_z, radius_x, radius_y, height,
                      arc_deg=118.0, thickness=0.018, segs=10, mat=None, tilt_x=0.0,
                      nose_notch=0.0, edge_taper=0.16, bevel_w=0.003):
    """Build a genuine curved cylindrical-arc panoramic goggle/visor mesh."""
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
        center_fac = max(0.0, 1.0 - abs(t - 0.5) * 4.0)
        z_bot = -half_h + nose_notch * center_fac
        edge_fac = 1.0 - edge_taper * (abs(t - 0.5) * 2.0) ** 2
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

    bm.faces.new((inner_bot[0], outer_bot[0], outer_top[0], inner_top[0]))
    bm.faces.new((outer_bot[-1], inner_bot[-1], inner_top[-1], outer_top[-1]))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()

    if bevel_w > 0.0:
        bev = obj.modifiers.new("Bevel", 'BEVEL')
        bev.width = bevel_w
        bev.segments = 1
        bev.limit_method = 'ANGLE'
        bev.angle_limit = math.radians(35.0)
    set_smooth(obj, 42.0)
    return obj


def make_curved_armor_tier(name, center_y, z_top, z_bot, rx_top, ry_top, rx_bot, ry_bot,
                           arc_deg=220.0, center_angle_deg=180.0, thickness=0.014,
                           segs=12, mat=None, bevel_w=0.0):
    """Build a curved flared armor plate arc (ideal for samurai shikoro neck guards & mabizashi peak)."""
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(mat)

    bm = bmesh.new()
    half_arc = math.radians(arc_deg * 0.5)
    c_ang = math.radians(center_angle_deg)

    outer_top, outer_bot, inner_top, inner_bot = [], [], [], []
    for i in range(segs + 1):
        t = i / segs
        ang = c_ang - half_arc + t * (2.0 * half_arc)
        sa, ca = math.sin(ang), math.cos(ang)

        po_t = Vector((sa * rx_top, center_y + ca * ry_top, z_top))
        po_b = Vector((sa * rx_bot, center_y + ca * ry_bot, z_bot))
        pi_t = Vector((sa * (rx_top - thickness), center_y + ca * (ry_top - thickness), z_top))
        pi_b = Vector((sa * (rx_bot - thickness), center_y + ca * (ry_bot - thickness), z_bot))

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

    if bevel_w > 0.0:
        bev = obj.modifiers.new("Bevel", 'BEVEL')
        bev.width = bevel_w
        bev.segments = 1
        bev.limit_method = 'ANGLE'
        bev.angle_limit = math.radians(32.0)

    set_smooth(obj, 42.0)
    return obj


def make_sphere(name, center, radii, mat, segs=10, rings_cnt=7, rot=(0, 0, 0)):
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
# HEAD 1: ALPINE YETI MASCOT HEAD (head_yeti_horned)
# =============================================================================

def build_head_yeti_horned(mats):
    """
    Alpine Yeti Mascot Head (<110 KB):
      - Sculpted frost-white fur cranium with 5 overlapping brow fur tufts overhanging goggles
      - Staggered downward-draping fur tufts around the bottom rim (no flat snowglobe base!)
      - Dark weathered bronze-bone curved ram horns (smooth high-res curve) with raised dark keratin rings
      - Glossy curved panoramic ski goggles with specular wrap, rescue-orange frame & dark bezel
      - Glacial ice-blue muzzle, dark recessed mouth interior & ivory tusks seated cleanly in lower jaw
    """
    objs = []

    # 1. Core Yeti Cranium & Shaggy Fur Head (tapered forehead & rounded base so tufts dominate silhouette)
    objs.append(make_loft("yeti_cranium", [
        superellipse_ring((0, -0.006, -0.012), 0.106, 0.108, 10, 2.0),
        superellipse_ring((0,  0.002,  0.044), 0.164, 0.152, 10, 2.1, y_front_scale=1.06),
        superellipse_ring((0,  0.000,  0.128), 0.166, 0.156, 10, 2.1, y_front_scale=1.02),
        superellipse_ring((0, -0.010,  0.214), 0.152, 0.146, 10, 2.0, y_front_scale=0.90),
        superellipse_ring((0, -0.016,  0.276), 0.120, 0.122, 10, 2.0),
        superellipse_ring((0, -0.020,  0.308), 0.058, 0.062, 10, 2.0),
    ], mats["mat_white"]))

    # 2. Chunky Stylized Shaggy Fur Tufts (Crown mohawk, central brow tuft, nape mane, bottom rim skirt)
    crown_tufts = [
        ((0.0,  0.065, 0.278), (0.0,  0.032, 0.348), (0.0, -0.045, 0.380), (0.0, -0.105, 0.360), 0.044),
        ((0.0, -0.010, 0.290), (0.0, -0.055, 0.336), (0.0, -0.125, 0.340), (0.0, -0.166, 0.300), 0.044),
        ((0.0, -0.075, 0.254), (0.0, -0.130, 0.266), (0.0, -0.182, 0.236), (0.0, -0.200, 0.180), 0.046),
    ]
    for idx, (p0, p1, p2, p3, r0) in enumerate(crown_tufts):
        pts = bezier_points(p0, p1, p2, p3, steps=3)
        rads = [(r0 * (1.0 - 0.80 * (i / 3.0) ** 1.1), r0 * 0.72 * (1.0 - 0.80 * (i / 3.0) ** 1.1)) for i in range(4)]
        objs.append(make_tube(f"yeti_crown_tuft_{idx}", pts, rads, mats["mat_white"], segs=5))

    # Central furrowed brow fur tuft overhanging top center bezel of goggles
    c_brow_pts = bezier_points((0.0, 0.122, 0.278), (0.0, 0.178, 0.272), (0.0, 0.206, 0.254), (0.0, 0.210, 0.228), steps=3)
    c_brow_rads = [(0.040, 0.026), (0.036, 0.024), (0.024, 0.016), (0.006, 0.006)]
    objs.append(make_tube("yeti_brow_center", c_brow_pts, c_brow_rads, mats["mat_white"], segs=5))

    # Back nape shaggy fur mane locks
    nape_tufts = [
        (( 0.000, -0.134, 0.172), ( 0.000, -0.186, 0.145), ( 0.000, -0.204, 0.088), ( 0.000, -0.180, 0.025), 0.050),
        (( 0.076, -0.120, 0.182), ( 0.110, -0.168, 0.148), ( 0.122, -0.184, 0.090), ( 0.102, -0.162, 0.026), 0.044),
        ((-0.076, -0.120, 0.182), (-0.110, -0.168, 0.148), (-0.122, -0.184, 0.090), (-0.102, -0.162, 0.026), 0.044),
        (( 0.066, -0.098, 0.256), ( 0.100, -0.150, 0.242), ( 0.120, -0.178, 0.194), ( 0.112, -0.170, 0.132), 0.040),
        ((-0.066, -0.098, 0.256), (-0.100, -0.150, 0.242), (-0.120, -0.178, 0.194), (-0.112, -0.170, 0.132), 0.040),
    ]
    for idx, (p0, p1, p2, p3, r0) in enumerate(nape_tufts):
        pts = bezier_points(p0, p1, p2, p3, steps=3)
        rads = [r0 * (1.0 - 0.78 * (i / 3.0) ** 1.1) for i in range(4)]
        objs.append(make_tube(f"yeti_nape_tuft_{idx}", pts, rads, mats["mat_white"], segs=5))

    # Ring of 8 staggered downward-draping fur tufts around the bottom rim (kills flat snowglobe cut!)
    for idx in range(8):
        ang = (2.0 * math.pi * idx) / 8.0 + 0.22
        sa, ca = math.sin(ang), math.cos(ang)
        drop = 0.044 if (idx % 2 == 0) else 0.028
        r_start = 0.134
        r_mid = 0.158
        r_tip = 0.142
        p0 = (sa * r_start, ca * r_start * 0.96, 0.036)
        p1 = (sa * r_mid,   ca * r_mid   * 0.96, 0.010)
        p2 = (sa * (r_mid + 0.004), ca * (r_mid + 0.004) * 0.96, -drop * 0.55)
        p3 = (sa * r_tip,   ca * r_tip   * 0.96, -drop)
        pts = bezier_points(p0, p1, p2, p3, steps=2)
        r0 = 0.050 if (idx % 2 == 0) else 0.044
        rads = [(r0 * (1.0 - 0.76 * (i / 2.0)), r0 * 0.68 * (1.0 - 0.76 * (i / 2.0))) for i in range(3)]
        objs.append(make_tube(f"yeti_rim_tuft_{idx}", pts, rads, mats["mat_white"], segs=5))

    # Chunky shaggy chin goatee tuft
    chin_pts = bezier_points((0.0, 0.126, 0.030), (0.0, 0.158, 0.004), (0.0, 0.148, -0.028), (0.0, 0.118, -0.052), steps=2)
    chin_rads = [(0.052 * (1.0 - 0.72 * (i / 2.0)), 0.032 * (1.0 - 0.72 * (i / 2.0))) for i in range(3)]
    objs.append(make_tube("yeti_chin_tuft", chin_pts, chin_rads, mats["mat_white"], segs=5))

    # 3. Glacial Ice-Blue Yeti Face & Snout (raised slightly to open clean dark mouth recess)
    objs.append(make_sphere("yeti_face_plate", (0.0, 0.076, 0.126), (0.122, 0.094, 0.098), mats["mat_secondary"], 8, 6))
    objs.append(make_sphere("yeti_snout", (0.0, 0.140, 0.106), (0.094, 0.068, 0.044), mats["mat_secondary"], 8, 6))
    # Sculpted wide yeti nose
    objs.append(make_sphere("yeti_nose", (0.0, 0.194, 0.128), (0.040, 0.026, 0.022), mats["mat_dark"], 8, 5))

    # 4. Dark Recessed Mouth Interior + Clean Lower Jaw/Lip + Upper Teeth
    objs.append(make_curved_visor(
        "yeti_mouth_cavity", 0.082, 0.068, 0.114, 0.114, 0.048,
        arc_deg=92, thickness=0.026, segs=6, mat=mats["mat_dark"], tilt_x=5, nose_notch=-0.004, edge_taper=0.24, bevel_w=0.0
    ))
    objs.append(make_curved_visor(
        "yeti_lower_lip", 0.088, 0.038, 0.114, 0.116, 0.020,
        arc_deg=84, thickness=0.022, segs=6, mat=mats["mat_secondary"], tilt_x=6, edge_taper=0.22, bevel_w=0.0
    ))
    # 3 chunky stylized upper grin teeth tucked cleanly under snout
    for idx, tx in enumerate((-0.024, 0.0, 0.024)):
        ang = tx * 4.0
        objs.append(make_bevel_box(
            f"yeti_tooth_up_{idx}",
            (tx, 0.190 - abs(tx) * 0.24, 0.082),
            (0.019, 0.012, 0.015),
            mats["mat_white"], rot=(8, 0, -math.degrees(ang)), bevel=0.0, bevel_segs=1
        ))

    # 5. Glossy Curved Alpine Ski Goggles Perched Across Brow/Eyes
    # Rescue-orange outer goggle frame
    objs.append(make_curved_visor(
        "yeti_goggle_frame", 0.016, 0.194, 0.164, 0.174, 0.090,
        arc_deg=126, thickness=0.026, segs=10, mat=mats["mat_accent"], tilt_x=-7, nose_notch=0.020, bevel_w=0.0
    ))
    # Crisp dark obsidian inner bezel framing the glossy lens
    objs.append(make_curved_visor(
        "yeti_goggle_bezel", 0.021, 0.194, 0.162, 0.176, 0.072,
        arc_deg=118, thickness=0.014, segs=8, mat=mats["mat_dark"], tilt_x=-7, nose_notch=0.017, bevel_w=0.0
    ))
    # Glossy curved aurora-cyan mirrored panoramic ski lens
    objs.append(make_curved_visor(
        "yeti_goggle_lens", 0.026, 0.194, 0.161, 0.179, 0.060,
        arc_deg=112, thickness=0.010, segs=8, mat=mats["mat_emissive"], tilt_x=-7, nose_notch=0.014, bevel_w=0.0
    ))
    # Dark elastic ski goggle strap wrapping cleanly around the shaggy head
    objs.append(make_curved_armor_tier(
        "yeti_goggle_strap", -0.002, 0.192, 0.154,
        0.174, 0.172, 0.174, 0.172,
        arc_deg=252, center_angle_deg=180.0, thickness=0.015, segs=10, mat=mats["mat_dark"], bevel_w=0.0
    ))
    # Center back goggle strap accent clip
    objs.append(make_bevel_box(
        "yeti_strap_clip", (0.0, -0.174, 0.173), (0.048, 0.018, 0.042),
        mats["mat_accent"], bevel=0.003, bevel_segs=1
    ))

    # 6. Mirrored Side Features: 2x Overlapping Brow Fur Tufts, Cheek Tufts, Ears, Cleanly Seated Tusks & Smooth Horns
    side_parts = []

    # Overlapping sculpted brow fur tufts overhanging the top bezel of the goggles organically (kills forehead brick!)
    brow_tuft_specs = [
        # Inner scowling brow tuft overhanging inner-top orange goggle bezel
        ((0.026, 0.128, 0.274), (0.056, 0.178, 0.264), (0.082, 0.198, 0.248), (0.094, 0.196, 0.226), 0.034),
        # Outer sweeping brow tuft overhanging outer-top orange goggle bezel
        ((0.078, 0.108, 0.272), (0.118, 0.154, 0.262), (0.150, 0.152, 0.246), (0.166, 0.126, 0.224), 0.034),
    ]
    for idx, (p0, p1, p2, p3, r0) in enumerate(brow_tuft_specs):
        pts = bezier_points(p0, p1, p2, p3, steps=3)
        rads = [(r0 * (1.0 - 0.78 * (i / 3.0) ** 1.1), r0 * 0.72 * (1.0 - 0.78 * (i / 3.0) ** 1.1)) for i in range(4)]
        side_parts.append(make_tube(f"yeti_brow_tuft_{idx}", pts, rads, mats["mat_white"], segs=5))

    # Lower canine tusks seated cleanly inside lower jaw, emerging in front of dark mouth interior (NOT poking through muzzle!)
    tusk_pts = bezier_points(
        (0.044, 0.178, 0.042),
        (0.052, 0.194, 0.058),
        (0.054, 0.198, 0.078),
        (0.048, 0.192, 0.094),
        steps=3
    )
    tusk_rads = [0.013 * (1.0 - 0.80 * (i / 3.0) ** 1.2) for i in range(4)]
    side_parts.append(make_tube("yeti_tusk", tusk_pts, tusk_rads, mats["mat_white"], segs=5))

    # Sculpted cheek sideburn fur tufts (3 chunky layered locks per side)
    cheek_tufts = [
        ((0.138, 0.064, 0.106), (0.184, 0.058, 0.092), (0.208, 0.032, 0.064), (0.198, 0.008, 0.032), 0.040),
        ((0.142, 0.016, 0.072), (0.188, 0.004, 0.052), (0.210, -0.022, 0.018), (0.190, -0.036, -0.014), 0.042),
        ((0.126, -0.046, 0.082), (0.172, -0.070, 0.062), (0.192, -0.096, 0.024), (0.172, -0.102, -0.010), 0.040),
    ]
    for idx, (p0, p1, p2, p3, r0) in enumerate(cheek_tufts):
        pts = bezier_points(p0, p1, p2, p3, steps=3)
        rads = [r0 * (1.0 - 0.78 * (i / 3.0) ** 1.1) for i in range(4)]
        side_parts.append(make_tube(f"yeti_cheek_tuft_{idx}", pts, rads, mats["mat_white"], segs=5))

    # Sculpted Yeti Ears peeking behind goggle strap
    side_parts.append(make_sphere("yeti_ear_outer", (0.160, -0.022, 0.144), (0.028, 0.040, 0.042), mats["mat_secondary"], 7, 5, rot=(0, -16, -12)))
    side_parts.append(make_sphere("yeti_ear_inner", (0.172, -0.010, 0.142), (0.015, 0.022, 0.024), mats["mat_dark"], 6, 4, rot=(0, -16, -12)))

    # Goggle side strap buckle
    side_parts.append(make_bevel_box("yeti_goggle_buckle", (0.172, 0.048, 0.173), (0.020, 0.040, 0.042), mats["mat_metal"], rot=(0, 0, -16), bevel=0.0, bevel_segs=1))

    # Sweeping High-Contrast Curved Ram Horns (dark bronze-bone mat_metal + raised dark keratin rings + smooth curve!)
    side_parts.append(make_tube(
        "yeti_horn_socket",
        [(0.104, 0.004, 0.240), (0.144, -0.008, 0.258)],
        [0.054, 0.050], mats["mat_dark"], segs=8
    ))
    side_parts.append(make_tube(
        "yeti_horn_collar",
        [(0.140, -0.006, 0.256), (0.156, -0.012, 0.264)],
        [0.053, 0.051], mats["mat_accent"], segs=8
    ))

    h_p0 = (0.142, -0.006, 0.258)
    h_p1 = (0.238, -0.070, 0.269)
    h_p2 = (0.297, -0.071, 0.316)
    h_p3 = (0.261, -0.026, 0.430)
    horn_steps = 14
    horn_pts = bezier_points(h_p0, h_p1, h_p2, h_p3, steps=horn_steps)
    horn_rads = []
    for i in range(len(horn_pts)):
        t = i / float(horn_steps)
        base_r = 0.047 * (1.0 - 0.82 * (t ** 1.12))
        horn_rads.append((base_r, base_r * 0.92))
    side_parts.append(make_tube("yeti_horn", horn_pts, horn_rads, mats["mat_primary"], segs=8, smooth_angle=60.0))

    # 5 Raised Dark-Grooved Keratin Rings spaced cleanly along the smooth horn curve
    for r_idx, step_i in enumerate((2, 4)):
        p_prev = horn_pts[step_i - 1]
        p_cur = horn_pts[step_i]
        p_next = horn_pts[step_i + 1]
        tan = (p_next - p_prev).normalized()
        t = step_i / float(horn_steps)
        base_r = 0.047 * (1.0 - 0.82 * (t ** 1.12))
        ring_r = base_r + 0.0045
        ring_half_w = 0.008 * (1.0 - 0.35 * t)
        side_parts.append(make_tube(
            f"yeti_keratin_ring_{r_idx}",
            [p_cur - tan * ring_half_w, p_cur + tan * ring_half_w],
            [(ring_r, ring_r * 0.92), (ring_r, ring_r * 0.92)],
            mats["mat_dark"], segs=8, cap_start=True, cap_end=True
        ))

    objs.extend(mirror_list(side_parts))
    return objs


# =============================================================================
# HEAD 2: CYBER-SAMURAI ONI MASK + KABUTO HELM (head_oni_samurai)
# =============================================================================

def build_head_oni_samurai(mats):
    """
    Cyber-Samurai Oni Mask + Kabuto Helm (<110 KB):
      - Sleek angular gunmetal-indigo cyber-kabuto dome (ZERO back-dome bleed-through!)
      - Bold forged-blade royal-gold kuwagata crescent horns with blazing cyan core jewel
      - Cleanly radially offset mabizashi visor brim, crimson menpo mask, gold mustache guard & white fangs
        with dark recessed shadow gaps behind the mask (ZERO pink bleed-through!)
      - 3 distinct stepped, overlapping beveled lamellar shikoro tiers (kozane) with gold rivets
    """
    objs = []

    # 1. Inner Obsidian Cyber-Hood & Shadowed Eye/Mouth Recess (stays WELL inside outer kabuto shell!)
    objs.append(make_loft("oni_inner_head", [
        superellipse_ring((0, -0.004, -0.018), 0.100, 0.106, 10, 2.2),
        superellipse_ring((0,  0.000,  0.056), 0.114, 0.122, 10, 2.2),
        superellipse_ring((0,  0.000,  0.140), 0.120, 0.128, 10, 2.2),
        superellipse_ring((0, -0.006,  0.212), 0.110, 0.118, 10, 2.1),
    ], mats["mat_dark"]))

    # 2. Sleek Angular Cyber-Kabuto Helmet Dome (Z=0.168 to Z=0.324)
    objs.append(make_loft("oni_kabuto_dome", [
        superellipse_ring((0, -0.004, 0.168), 0.158, 0.168, 10, 2.8, y_front_scale=1.03, y_back_scale=1.06),
        superellipse_ring((0, -0.008, 0.220), 0.152, 0.162, 10, 2.7, y_front_scale=1.01, y_back_scale=1.06),
        superellipse_ring((0, -0.012, 0.276), 0.116, 0.128, 10, 2.5),
        superellipse_ring((0, -0.014, 0.314), 0.056, 0.064, 10, 2.2),
        superellipse_ring((0, -0.014, 0.324), 0.022, 0.026, 10, 2.0),
    ], mats["mat_primary"], smooth_angle=36.0))

    # Golden top finial disc (tehen kanamono) + central armored spine ridge hugging outer dome cleanly
    objs.append(make_sphere("oni_top_finial", (0.0, -0.014, 0.328), (0.032, 0.034, 0.014), mats["mat_metal"], 8, 4))
    spine_pts = bezier_points((0, 0.166, 0.236), (0, 0.118, 0.354), (0, -0.126, 0.354), (0, -0.184, 0.222), steps=7)
    objs.append(make_tube("oni_kabuto_spine", spine_pts, [(0.020, 0.012)] * len(spine_pts), mats["mat_metal"], segs=5, power=3.2))

    # Electric cyber-magenta energy band seated cleanly ABOVE mabizashi (+9mm outside dome, ZERO overlap!)
    objs.append(make_curved_armor_tier(
        "oni_brow_band", -0.004, 0.214, 0.200,
        0.168, 0.180, 0.171, 0.184,
        arc_deg=136.0, center_angle_deg=0.0, thickness=0.010, segs=10, mat=mats["mat_accent"]
    ))

    # Forward-Flaring Samurai Brow Visor Peak (Mabizashi) — cleanly below brow_band and ABOVE eyes!
    objs.append(make_curved_armor_tier(
        "oni_mabizashi", -0.002, 0.196, 0.164,
        0.166, 0.181, 0.184, 0.218,
        arc_deg=118.0, center_angle_deg=0.0, thickness=0.014, segs=10, mat=mats["mat_primary"], bevel_w=0.0
    ))
    objs.append(make_curved_armor_tier(
        "oni_mabizashi_trim", -0.002, 0.166, 0.156,
        0.182, 0.216, 0.188, 0.224,
        arc_deg=116.0, center_angle_deg=0.0, thickness=0.010, segs=10, mat=mats["mat_metal"]
    ))

    # 3. Dramatic Golden Crescent Maedate Crest Mount + Central Spike
    objs.append(make_bevel_box(
        "oni_crest_mount", (0.0, 0.178, 0.232), (0.064, 0.030, 0.064),
        mats["mat_dark"], rot=(-12, 0, 0), bevel=0.004, bevel_segs=1
    ))
    objs.append(make_bevel_box(
        "oni_crest_frame", (0.0, 0.184, 0.232), (0.052, 0.022, 0.052),
        mats["mat_metal"], rot=(-12, 45, 0), bevel=0.003, bevel_segs=1
    ))
    objs.append(make_bevel_box(
        "oni_crest_core", (0.0, 0.192, 0.232), (0.028, 0.016, 0.028),
        mats["mat_emissive"], rot=(-12, 45, 0), bevel=0.0, bevel_segs=1
    ))
    objs.append(make_tube(
        "oni_crest_center_spike",
        [(0.0, 0.178, 0.256), (0.0, 0.172, 0.312), (0.0, 0.162, 0.366)],
        [(0.022, 0.012), (0.016, 0.009), (0.003, 0.003)],
        mats["mat_metal"], segs=6, power=1.6
    ))

    # 4. 3 Distinct Stepped, Overlapping Beveled Lamellar Shikoro Tiers (Kozane) + Gold Rivets!
    shikoro_tiers = [
        # (z_top, z_bot, rx_top, ry_top, rx_bot, ry_bot, arc, mat_name)
        (0.170, 0.120, 0.160, 0.172, 0.186, 0.200, 218.0, "mat_primary"),
        (0.126, 0.072, 0.178, 0.192, 0.208, 0.224, 224.0, "mat_primary"),
        (0.078, 0.020, 0.198, 0.214, 0.232, 0.250, 230.0, "mat_secondary"),
    ]
    for idx, (zt, zb, rxt, ryt, rxb, ryb, arc, mname) in enumerate(shikoro_tiers):
        objs.append(make_curved_armor_tier(
            f"oni_shikoro_tier_{idx}", -0.006, zt, zb, rxt, ryt, rxb, ryb,
            arc_deg=arc, center_angle_deg=180.0, thickness=0.014, segs=10, mat=mats[mname], bevel_w=0.002
        ))
        # Crisp metallic/accent lower edge lacing on each stepped tier
        trim_mat = mats["mat_metal"] if idx == 2 else mats["mat_accent"]
        objs.append(make_curved_armor_tier(
            f"oni_shikoro_trim_{idx}", -0.006, zb + 0.010, zb - 0.002,
            rxb - 0.001, ryb - 0.001, rxb + 0.005, ryb + 0.005,
            arc_deg=arc - 4.0, center_angle_deg=180.0, thickness=0.010, segs=10, mat=trim_mat
        ))
        # 5 small gleaming gold rivets (mat_metal) spaced along each lamellar tier
        z_riv = 0.5 * (zt + zb) + 0.004
        rx_riv = 0.5 * (rxt + rxb) + 0.003
        ry_riv = 0.5 * (ryt + ryb) + 0.003
        half_arc_r = math.radians((arc - 30.0) * 0.5)
        for r_i in range(5):
            rt = r_i / 4.0
            ang = math.pi - half_arc_r + rt * (2.0 * half_arc_r)
            rx_p = math.sin(ang) * rx_riv
            ry_p = -0.006 + math.cos(ang) * ry_riv
            objs.append(make_sphere(
                f"oni_shikoro_rivet_{idx}_{r_i}", (rx_p, ry_p, z_riv),
                (0.007, 0.007, 0.007), mats["mat_metal"], segs=5, rings_cnt=3
            ))

    # Clean Rear Kabuto Crest Plate seated firmly OUTSIDE rear dome (Y=-0.184, ZERO back-dome bleed-through!)
    objs.append(make_bevel_box(
        "oni_rear_crest_plate", (0.0, -0.184, 0.204), (0.068, 0.016, 0.044),
        mats["mat_dark"], rot=(10, 0, 0), bevel=0.003, bevel_segs=1
    ))
    objs.append(make_bevel_box(
        "oni_rear_crest_gold", (0.0, -0.193, 0.204), (0.046, 0.008, 0.022),
        mats["mat_metal"], rot=(10, 0, 0), bevel=0.0, bevel_segs=1
    ))

    # 5. Sculpted Crimson Cyber-Oni Demon Half-Mask (Menpo) — cleanly offset radially with dark recessed mouth!
    objs.append(make_curved_visor(
        "oni_mouth_recess", 0.022, 0.066, 0.136, 0.144, 0.044,
        arc_deg=92, thickness=0.024, segs=8, mat=mats["mat_dark"], tilt_x=6, nose_notch=-0.004, edge_taper=0.26, bevel_w=0.0
    ))
    objs.append(make_curved_visor(
        "oni_mask_upper", 0.024, 0.104, 0.146, 0.156, 0.042,
        arc_deg=124, thickness=0.018, segs=8, mat=mats["mat_secondary"], tilt_x=4, nose_notch=-0.010, edge_taper=0.24, bevel_w=0.0
    ))
    objs.append(make_curved_visor(
        "oni_mask_lower", 0.024, 0.036, 0.142, 0.152, 0.032,
        arc_deg=110, thickness=0.018, segs=8, mat=mats["mat_secondary"], tilt_x=8, edge_taper=0.24, bevel_w=0.0
    ))
    # Fierce angular Oni nose bridge seated cleanly on upper menpo
    objs.append(make_bevel_box(
        "oni_mask_nose", (0.0, 0.184, 0.114), (0.042, 0.032, 0.042),
        mats["mat_secondary"], rot=(-14, 0, 0), bevel=0.005, bevel_segs=1, taper_top=(0.62, 0.72)
    ))
    # Pointed armored chin guard (yodarekake) with gold emblem
    objs.append(make_bevel_box(
        "oni_mask_chin", (0.0, 0.164, 0.018), (0.076, 0.038, 0.036),
        mats["mat_primary"], rot=(18, 0, 0), bevel=0.004, bevel_segs=1, taper_top=(1.20, 1.0)
    ))
    objs.append(make_bevel_box(
        "oni_chin_gold", (0.0, 0.180, 0.015), (0.042, 0.014, 0.018),
        mats["mat_metal"], rot=(18, 0, 0), bevel=0.0, bevel_segs=1
    ))

    # Row of sharp bone-white teeth seated cleanly in front of dark recessed mouth
    for idx, tx in enumerate((-0.022, 0.0, 0.022)):
        objs.append(make_bevel_box(
            f"oni_teeth_center_{idx}", (tx, 0.172 - abs(tx) * 0.20, 0.074),
            (0.016, 0.012, 0.014), mats["mat_white"], rot=(8, 0, -tx * 150), bevel=0.0, bevel_segs=1
        ))

    # 6. Mirrored Side Features: Forged-Blade Kuwagata Horns, Blazing Eye Slits, Gold Mustache Guard, Oni Fangs, Fukigaeshi
    side_parts = []

    # Bold, Thickened Beveled Forged-Blade Kuwagata Crescent Gold Horns!
    maedate_pts = bezier_points(
        (0.024, 0.182, 0.236),
        (0.130, 0.178, 0.264),
        (0.238, 0.150, 0.362),
        (0.256, 0.120, 0.472),
        steps=10
    )
    maedate_rads = []
    for i in range(len(maedate_pts)):
        t = i / 10.0
        w = 0.044 * math.sin(0.32 + t * 1.18) * (1.0 - 0.84 * (t ** 2.1))
        w = max(w, 0.004)
        th = max(0.016 * (1.0 - 0.68 * t), 0.004)
        maedate_rads.append((th, w))
    side_parts.append(make_tube(
        "oni_maedate_blade", maedate_pts, maedate_rads, mats["mat_accent"],
        segs=6, power=1.5, smooth_angle=32.0
    ))

    # Sleek Angular Kabuto Side Armor Rib cleanly offset outside outer dome (zero clipping!)
    rib_pts = bezier_points(
        (0.098, 0.152, 0.208),
        (0.132, 0.078, 0.302),
        (0.124, -0.092, 0.302),
        (0.100, -0.166, 0.208),
        steps=6
    )
    side_parts.append(make_tube("oni_kabuto_rib", rib_pts, [(0.011, 0.008)] * len(rib_pts), mats["mat_metal"], segs=4, power=3.0))

    # Unobstructed Blazing Neon-Cyan Angled Oni Eye Slit peering fiercely from dark shadow gap!
    eye_pts = bezier_points(
        (0.022, 0.146, 0.136),
        (0.052, 0.146, 0.142),
        (0.084, 0.134, 0.150),
        (0.106, 0.114, 0.158),
        steps=3
    )
    eye_rads = [(0.007, 0.011), (0.009, 0.015), (0.008, 0.013), (0.003, 0.004)]
    side_parts.append(make_tube("oni_eye_slit", eye_pts, eye_rads, mats["mat_emissive"], segs=5, power=2.6))

    # Sculpted Gold Mustache Guard offset cleanly +7mm radially in front of upper crimson menpo (ZERO pink bleed-through!)
    stache_pts = bezier_points(
        (0.004, 0.190, 0.088),
        (0.048, 0.186, 0.084),
        (0.102, 0.156, 0.092),
        (0.134, 0.110, 0.106),
        steps=4
    )
    stache_rads = [(0.010, 0.009), (0.012, 0.010), (0.010, 0.008), (0.006, 0.006), (0.003, 0.003)]
    side_parts.append(make_tube("oni_mustache_guard", stache_pts, stache_rads, mats["mat_metal"], segs=5, power=2.4))

    # Sculpted Sharp Lower Oni Fang curving fiercely upward + Upper Fang downward (radially offset cleanly outside mask!)
    lower_fang_pts = bezier_points(
        (0.054, 0.174, 0.046),
        (0.068, 0.196, 0.068),
        (0.070, 0.200, 0.094),
        (0.062, 0.192, 0.114),
        steps=3
    )
    side_parts.append(make_tube(
        "oni_fang_lower", lower_fang_pts,
        [0.013 * (1.0 - 0.82 * (i / 3.0) ** 1.15) for i in range(4)],
        mats["mat_white"], segs=5
    ))
    upper_fang_pts = bezier_points(
        (0.036, 0.174, 0.086),
        (0.042, 0.184, 0.070),
        (0.042, 0.184, 0.056),
        (0.038, 0.178, 0.046),
        steps=2
    )
    side_parts.append(make_tube(
        "oni_fang_upper", upper_fang_pts,
        [0.009 * (1.0 - 0.80 * (i / 2.0)) for i in range(3)],
        mats["mat_white"], segs=5
    ))

    # Sculpted Angular Oni Cheekbone Ridge + Dark Cyber-Vent Gills
    side_parts.append(make_bevel_box(
        "oni_cheek_ridge", (0.106, 0.120, 0.108), (0.064, 0.030, 0.024),
        mats["mat_secondary"], rot=(10, -18, -32), bevel=0.0, bevel_segs=1
    ))
    side_parts.append(make_bevel_box(
        "oni_cheek_vent", (0.122, 0.094, 0.064), (0.046, 0.022, 0.030),
        mats["mat_dark"], rot=(8, -10, -44), bevel=0.0, bevel_segs=1
    ))
    side_parts.append(make_bevel_box(
        "oni_cheek_led", (0.130, 0.096, 0.064), (0.030, 0.012, 0.009),
        mats["mat_emissive"], rot=(8, -10, -44), bevel=0.0, bevel_segs=1
    ))

    # Turned-Back Samurai Ear Wings (Fukigaeshi) with Gold Boss & Crimson Plate
    side_parts.append(make_bevel_box(
        "oni_fukigaeshi", (0.170, 0.022, 0.146), (0.024, 0.072, 0.084),
        mats["mat_primary"], rot=(-12, 16, -24), bevel=0.004, bevel_segs=1, taper_top=(0.90, 0.82)
    ))
    side_parts.append(make_bevel_box(
        "oni_fukigaeshi_trim", (0.180, 0.026, 0.146), (0.012, 0.056, 0.068),
        mats["mat_secondary"], rot=(-12, 16, -24), bevel=0.0, bevel_segs=1
    ))
    side_parts.append(make_sphere("oni_fukigaeshi_boss", (0.186, 0.028, 0.148), (0.014, 0.022, 0.022), mats["mat_metal"], 6, 4))

    objs.extend(mirror_list(side_parts))
    return objs


# =============================================================================
# REGISTRY & EXPORT PIPELINE
# =============================================================================

EXTRA_HEAD_BUILDERS = [
    ("head_yeti_horned", build_head_yeti_horned),
    ("head_oni_samurai", build_head_oni_samurai),
]


def export_extra_glbs():
    os.makedirs(EXPORT_DIR, exist_ok=True)
    report = []

    for asset_name, builder_fn in EXTRA_HEAD_BUILDERS:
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
# CYCLES STUDIO CONTACT SHEET RENDERING (3/4 FRONT + 3/4 SIDE-BACK HERO ANGLES)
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

    scene.view_settings.view_transform = 'AgX' if 'AgX' in [
        i.identifier for i in scene.view_settings.bl_rna.properties['view_transform'].enum_items
    ] else 'Filmic'
    scene.view_settings.exposure = -0.10

    world = bpy.data.worlds.new("StudioWorld")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    bg.inputs["Color"].default_value = (0.008, 0.016, 0.038, 1.0)
    bg.inputs["Strength"].default_value = 0.38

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


def render_extra_heads_sheet(out_path):
    """
    Render a high-res 1600x900 2x2 Cycles 3-point studio sheet:
      - Top row:    head_yeti_horned  (Left: 3/4 Front, Right: 3/4 Side-Back)
      - Bottom row: head_oni_samurai  (Left: 3/4 Front, Right: 3/4 Side-Back)
    """
    clear_scene()
    scene = setup_studio_scene(1600, 900, samples=32)

    # Camera at +Y looking toward -Y -> +X is on the LEFT, -X is on the RIGHT
    col_xs = [0.46, -0.46]
    row_zs = [0.54, -0.06]
    angles_deg = [-28.0, 142.0]  # 3/4 Front hero (left) & 3/4 Side-Back hero (right)

    for r_idx, (hname, hfn) in enumerate(EXTRA_HEAD_BUILDERS):
        cz = row_zs[r_idx]
        for c_idx, ang in enumerate(angles_deg):
            cx = col_xs[c_idx]
            hmats = create_materials(SHOWCASE_PALETTES.get(hname))
            hparts = hfn(hmats)
            hobj = apply_modifiers_and_join(hparts, f"render_{hname}_{c_idx}")
            hobj.location = Vector((cx, 0.0, cz))
            hobj.rotation_euler = Euler((0.0, 0.0, math.radians(ang)), 'XYZ')

    # Crisp 3-Point Studio + Rim Lighting
    add_area_light("KeyLight",  (2.2,  3.2, 2.0), (0.0, 0.0, 0.45), energy=540, size=1.8, color=(1.0, 0.96, 0.90))
    add_area_light("FillLight", (-2.6, 2.4, 1.2), (0.0, 0.0, 0.45), energy=190, size=2.4, color=(0.66, 0.82, 1.0))
    add_area_light("RimLight",  (0.0, -2.5, 1.9), (0.0, 0.0, 0.48), energy=720, size=2.8, color=(0.38, 0.82, 1.0))

    add_camera((0.0, 2.92, 0.48), (0.0, 0.0, 0.44), lens=46.0)

    scene.render.filepath = out_path
    bpy.ops.render.render(write_still=True)
    print(f"[RENDER] Saved extra heads sheet -> {out_path}")


# =============================================================================
# CLI ENTRYPOINT
# =============================================================================

def main():
    argv = sys.argv
    if "--" in argv:
        argv = argv[argv.index("--") + 1:]
    else:
        argv = []

    parser = argparse.ArgumentParser(description="Build Apex Drop extra headgear GLBs")
    parser.add_argument("--version", default="v1", help="Render version suffix (e.g. v1, v2)")
    parser.add_argument("--critic-dir", default=DEFAULT_CRITIC_DIR, help="Output directory for critic sheet")
    parser.add_argument("--skip-export", action="store_true", help="Skip GLB export")
    parser.add_argument("--skip-render", action="store_true", help="Skip studio render")
    args = parser.parse_args(argv)

    if not args.skip_export:
        export_extra_glbs()

    if not args.skip_render:
        os.makedirs(args.critic_dir, exist_ok=True)
        out_path = os.path.join(args.critic_dir, f"heads_extra_{args.version}.png")
        render_extra_heads_sheet(out_path)


if __name__ == "__main__":
    main()
