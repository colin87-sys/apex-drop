#!/usr/bin/env python3
"""
Apex Drop — 10 Modular Mix-and-Match Tops 3D Generator (Blender 4.0.2) — v2 Rework

Generates 10 distinct stylized tops into public/assets/wearables/:
  1. top_alpine_shell.glb   — Alpine Pro Shell
  2. top_street_hoodie.glb  — Street Shredder Hoodie
  3. top_dj_bomber.glb      — DJ Mello LED Bomber
  4. top_shark_parka.glb    — Apex Shark Parka
  5. top_cyber_mech.glb     — Cyber-Droid Mech Chest
  6. top_varsity_jacket.glb — Retro Arcade Varsity
  7. top_yeti_vest.glb      — Alpine Yeti Fur + Vest
  8. top_viking_armor.glb   — Frost Viking Plate & Fur
  9. top_samurai_haori.glb  — Cyber-Samurai Haori
 10. top_puffer_down.glb    — Puffer Mascot Down

Shared Anatomical Seams (Blender +Y forward -> glTF -Z; Blender +Z up -> glTF +Y):
  - Neck/Collar opening: centered at (0, 0, 1.44), inner gaiter r~0.095m rising to Z=1.475
  - Waist hem: Z=0.72 to Z=1.44, waist half-width ~0.19-0.22m (cleanly overlaps Z=0.84 bottoms)
  - Arms: heroic athletic slight-bend snowboard stance (+12% lengthened, smoothly blended deltoids)
  - Standardized 7 materials ONLY:
      mat_primary, mat_secondary, mat_accent, mat_dark, mat_emissive, mat_metal, mat_white

Usage:
  blender --background --python tools/blender/build_tops.py -- --version v2
"""

import os
import sys
import math
import argparse
import bpy
import bmesh
from mathutils import Vector, Euler

# =============================================================================
# PATHS & CONSTANTS
# =============================================================================

REPO_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
EXPORT_DIR = os.path.join(REPO_ROOT, "public", "assets", "wearables")
DEFAULT_CRITIC_DIR = (
    "/home/antigravity/.gemini/jetski/brain/"
    "v1/default/jetski_remote_agents_3p_devbox/"
    "6b4eeb67-5a15-43e7-8554-f83ced5b27d8/scratch/critic"
)

NECK_Z = 1.44
GAITER_TOP_Z = 1.475
WAIST_HEM_Z = 0.72

# Standardized 7 materials (exact names required by Three.js)
DEFAULT_PALETTE = {
    "mat_primary":   ((0.04, 0.36, 0.88, 1.0), 0.04, 0.72, None, 0.0),
    "mat_secondary": ((0.06, 0.08, 0.13, 1.0), 0.05, 0.78, None, 0.0),
    "mat_accent":    ((0.98, 0.28, 0.04, 1.0), 0.12, 0.34, None, 0.0),
    "mat_dark":      ((0.015, 0.018, 0.026, 1.0), 0.16, 0.28, None, 0.0),
    "mat_emissive":  ((0.02, 0.94, 1.00, 1.0), 0.10, 0.08, (0.02, 0.94, 1.00, 1.0), 5.5),
    "mat_metal":     ((0.76, 0.81, 0.88, 1.0), 0.92, 0.20, None, 0.0),
    "mat_white":     ((0.92, 0.94, 0.97, 1.0), 0.02, 0.36, None, 0.0),
}

# Distinct high-contrast colorways per top (stored as clean GLB defaults)
TOP_PALETTES = {
    "top_alpine_shell": {
        "mat_primary":   ((0.03, 0.40, 0.94, 1.0), 0.06, 0.58, None, 0.0),
        "mat_secondary": ((0.07, 0.09, 0.14, 1.0), 0.06, 0.74, None, 0.0),
        "mat_accent":    ((1.00, 0.30, 0.03, 1.0), 0.12, 0.32, None, 0.0),
        "mat_dark":      ((0.02, 0.024, 0.034, 1.0), 0.16, 0.30, None, 0.0),
        "mat_emissive":  ((0.04, 0.96, 1.00, 1.0), 0.10, 0.08, (0.04, 0.96, 1.00, 1.0), 6.0),
        "mat_metal":     ((0.78, 0.82, 0.88, 1.0), 0.92, 0.20, None, 0.0),
        "mat_white":     ((0.94, 0.96, 0.98, 1.0), 0.02, 0.36, None, 0.0),
    },
    "top_street_hoodie": {
        "mat_primary":   ((0.78, 0.05, 0.13, 1.0), 0.02, 0.84, None, 0.0),
        "mat_secondary": ((0.10, 0.11, 0.15, 1.0), 0.03, 0.82, None, 0.0),
        "mat_accent":    ((0.98, 0.72, 0.06, 1.0), 0.08, 0.42, None, 0.0),
        "mat_dark":      ((0.02, 0.022, 0.03, 1.0), 0.12, 0.36, None, 0.0),
        "mat_emissive":  ((1.00, 0.76, 0.10, 1.0), 0.10, 0.10, (1.00, 0.76, 0.10, 1.0), 5.0),
        "mat_metal":     ((0.82, 0.84, 0.88, 1.0), 0.92, 0.18, None, 0.0),
        "mat_white":     ((0.94, 0.93, 0.90, 1.0), 0.02, 0.76, None, 0.0),
    },
    "top_dj_bomber": {
        "mat_primary":   ((0.06, 0.07, 0.15, 1.0), 0.22, 0.28, None, 0.0),
        "mat_secondary": ((0.14, 0.16, 0.26, 1.0), 0.18, 0.38, None, 0.0),
        "mat_accent":    ((0.98, 0.08, 0.56, 1.0), 0.20, 0.22, None, 0.0),
        "mat_dark":      ((0.015, 0.016, 0.024, 1.0), 0.24, 0.18, None, 0.0),
        "mat_emissive":  ((0.02, 0.96, 1.00, 1.0), 0.10, 0.06, (0.02, 0.96, 1.00, 1.0), 7.2),
        "mat_metal":     ((0.84, 0.86, 0.92, 1.0), 0.95, 0.14, None, 0.0),
        "mat_white":     ((0.94, 0.95, 0.98, 1.0), 0.04, 0.26, None, 0.0),
    },
    "top_shark_parka": {
        "mat_primary":   ((0.08, 0.36, 0.58, 1.0), 0.10, 0.42, None, 0.0),
        "mat_secondary": ((0.04, 0.14, 0.26, 1.0), 0.08, 0.62, None, 0.0),
        "mat_accent":    ((0.96, 0.18, 0.26, 1.0), 0.10, 0.32, None, 0.0),
        "mat_dark":      ((0.018, 0.022, 0.032, 1.0), 0.18, 0.28, None, 0.0),
        "mat_emissive":  ((1.00, 0.72, 0.04, 1.0), 0.12, 0.08, (1.00, 0.68, 0.02, 1.0), 5.6),
        "mat_metal":     ((0.62, 0.68, 0.76, 1.0), 0.90, 0.24, None, 0.0),
        "mat_white":     ((0.95, 0.96, 0.98, 1.0), 0.04, 0.26, None, 0.0),
    },
    "top_cyber_mech": {
        "mat_primary":   ((0.72, 0.78, 0.86, 1.0), 0.72, 0.22, None, 0.0),
        "mat_secondary": ((0.09, 0.12, 0.18, 1.0), 0.58, 0.28, None, 0.0),
        "mat_accent":    ((0.02, 0.66, 0.96, 1.0), 0.42, 0.22, None, 0.0),
        "mat_dark":      ((0.02, 0.025, 0.035, 1.0), 0.38, 0.26, None, 0.0),
        "mat_emissive":  ((0.02, 0.96, 1.00, 1.0), 0.10, 0.05, (0.02, 0.96, 1.00, 1.0), 7.5),
        "mat_metal":     ((0.86, 0.90, 0.95, 1.0), 0.96, 0.14, None, 0.0),
        "mat_white":     ((0.92, 0.94, 0.97, 1.0), 0.12, 0.24, None, 0.0),
    },
    "top_varsity_jacket": {
        "mat_primary":   ((0.04, 0.38, 0.24, 1.0), 0.02, 0.84, None, 0.0),
        "mat_secondary": ((0.06, 0.09, 0.16, 1.0), 0.04, 0.78, None, 0.0),
        "mat_accent":    ((0.98, 0.74, 0.08, 1.0), 0.06, 0.48, None, 0.0),
        "mat_dark":      ((0.02, 0.022, 0.030, 1.0), 0.14, 0.34, None, 0.0),
        "mat_emissive":  ((1.00, 0.80, 0.14, 1.0), 0.10, 0.10, (1.00, 0.76, 0.10, 1.0), 4.6),
        "mat_metal":     ((0.94, 0.74, 0.22, 1.0), 0.94, 0.18, None, 0.0),
        "mat_white":     ((0.94, 0.91, 0.82, 1.0), 0.04, 0.40, None, 0.0),
    },
    "top_yeti_vest": {
        "mat_primary":   ((0.68, 0.84, 0.94, 1.0), 0.02, 0.88, None, 0.0),
        "mat_secondary": ((0.08, 0.16, 0.24, 1.0), 0.08, 0.66, None, 0.0),
        "mat_accent":    ((1.00, 0.34, 0.03, 1.0), 0.08, 0.44, None, 0.0),
        "mat_dark":      ((0.02, 0.025, 0.035, 1.0), 0.18, 0.30, None, 0.0),
        "mat_emissive":  ((0.12, 1.00, 0.52, 1.0), 0.10, 0.08, (0.12, 1.00, 0.52, 1.0), 6.2),
        "mat_metal":     ((0.76, 0.80, 0.86, 1.0), 0.92, 0.22, None, 0.0),
        "mat_white":     ((0.92, 0.96, 0.99, 1.0), 0.02, 0.84, None, 0.0),
    },
    "top_viking_armor": {
        "mat_primary":   ((0.16, 0.22, 0.32, 1.0), 0.48, 0.30, None, 0.0),
        "mat_secondary": ((0.30, 0.22, 0.16, 1.0), 0.02, 0.88, None, 0.0),
        "mat_accent":    ((0.92, 0.66, 0.12, 1.0), 0.88, 0.22, None, 0.0),
        "mat_dark":      ((0.08, 0.05, 0.035, 1.0), 0.12, 0.48, None, 0.0),
        "mat_emissive":  ((0.04, 0.90, 1.00, 1.0), 0.10, 0.06, (0.04, 0.90, 1.00, 1.0), 7.0),
        "mat_metal":     ((0.72, 0.78, 0.86, 1.0), 0.94, 0.20, None, 0.0),
        "mat_white":     ((0.80, 0.76, 0.70, 1.0), 0.02, 0.84, None, 0.0),
    },
    "top_samurai_haori": {
        "mat_primary":   ((0.08, 0.09, 0.16, 1.0), 0.06, 0.72, None, 0.0),
        "mat_secondary": ((0.16, 0.18, 0.26, 1.0), 0.46, 0.26, None, 0.0),
        "mat_accent":    ((0.88, 0.08, 0.18, 1.0), 0.16, 0.34, None, 0.0),
        "mat_dark":      ((0.016, 0.018, 0.026, 1.0), 0.22, 0.26, None, 0.0),
        "mat_emissive":  ((1.00, 0.10, 0.44, 1.0), 0.10, 0.06, (1.00, 0.10, 0.44, 1.0), 7.2),
        "mat_metal":     ((0.76, 0.80, 0.86, 1.0), 0.92, 0.20, None, 0.0),
        "mat_white":     ((0.94, 0.94, 0.96, 1.0), 0.04, 0.42, None, 0.0),
    },
    "top_puffer_down": {
        "mat_primary":   ((0.98, 0.56, 0.04, 1.0), 0.08, 0.32, None, 0.0),
        "mat_secondary": ((0.06, 0.11, 0.26, 1.0), 0.06, 0.62, None, 0.0),
        "mat_accent":    ((0.96, 0.12, 0.46, 1.0), 0.10, 0.32, None, 0.0),
        "mat_dark":      ((0.02, 0.024, 0.034, 1.0), 0.14, 0.34, None, 0.0),
        "mat_emissive":  ((0.04, 0.94, 1.00, 1.0), 0.10, 0.08, (0.04, 0.94, 1.00, 1.0), 5.4),
        "mat_metal":     ((0.82, 0.86, 0.92, 1.0), 0.94, 0.16, None, 0.0),
        "mat_white":     ((0.95, 0.96, 0.98, 1.0), 0.04, 0.32, None, 0.0),
    },
}


# =============================================================================
# SCENE & MATERIAL UTILITIES
# =============================================================================

def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def create_materials(overrides=None):
    """Create the exact 7 standardized materials."""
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
    """Apply all modifiers and join into a single clean mesh."""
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
# PROCEDURAL SCULPTING PRIMITIVES & EXACT SURFACE-OFFSET PROFILE
# =============================================================================

def superellipse_ring(center, rx, ry, segs=18, power=2.4, y_front_scale=1.0,
                      y_back_scale=1.0, tilt_x=0.0, tilt_y=0.0, rot_z=0.0):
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


class TorsoProfile:
    """
    Exact parametric torso shell profile.
    Guarantees ZERO surface clipping / z-fighting by computing exact superellipse
    front/back/radial coordinates for all pockets, zippers, straps, bands, and panels.
    specs: list of (z, cy, rx, ry, power, y_front_scale, y_back_scale) sorted by z ascending.
    """
    def __init__(self, specs):
        self.specs = sorted(specs, key=lambda s: s[0])

    def sample(self, z):
        if z <= self.specs[0][0]:
            return self.specs[0][1:]
        if z >= self.specs[-1][0]:
            return self.specs[-1][1:]
        for i in range(len(self.specs) - 1):
            s0, s1 = self.specs[i], self.specs[i + 1]
            if s0[0] <= z <= s1[0]:
                t = (z - s0[0]) / max(s1[0] - s0[0], 1e-6)
                return tuple(s0[j] * (1.0 - t) + s1[j] * t for j in range(1, 7))
        return self.specs[-1][1:]

    def ring_at(self, z, segs=18, dr=0.0):
        cy, rx, ry, pw, yf, yb = self.sample(z)
        return superellipse_ring(
            (0.0, cy, z), rx + dr, ry + dr, segs=segs, power=pw,
            y_front_scale=yf, y_back_scale=yb
        )

    def build_loft(self, name, mat, segs=18, dr=0.0):
        rings = [self.ring_at(s[0], segs=segs, dr=dr) for s in self.specs]
        return make_loft(name, rings, mat, cap_start=True, cap_end=True)

    def build_offset_band(self, name, z0, z1, dr, mat, segs=18, steps=4):
        """Build a clean outer band strictly offset +dr radially outside the torso shell."""
        zs = [z0 + (z1 - z0) * (k / max(steps - 1, 1)) for k in range(steps)]
        # Also include any internal profile knots inside (z0, z1) so curvature matches exactly
        for s in self.specs:
            if z0 + 0.004 < s[0] < z1 - 0.004:
                zs.append(s[0])
        zs = sorted(set(round(v, 5) for v in zs))
        rings = [self.ring_at(z, segs=segs, dr=dr) for z in zs]
        return make_loft(name, rings, mat, cap_start=True, cap_end=True)

    def front_y(self, z, x=0.0, dr=0.0):
        cy, rx, ry, pw, yf, _ = self.sample(z)
        rx_e = rx + dr
        ry_e = (ry + dr) * yf
        u = min(abs(x) / max(rx_e, 1e-4), 0.995)
        py = ry_e * ((1.0 - u ** pw) ** (1.0 / pw))
        return cy + py

    def back_y(self, z, x=0.0, dr=0.0):
        cy, rx, ry, pw, _, yb = self.sample(z)
        rx_e = rx + dr
        ry_e = (ry + dr) * yb
        u = min(abs(x) / max(rx_e, 1e-4), 0.995)
        py = ry_e * ((1.0 - u ** pw) ** (1.0 / pw))
        return cy - py

    def front_yaw_deg(self, z, x):
        """Approximate tangent yaw angle (around Z) on the front torso surface at (x, z)."""
        dx = 0.008
        y0 = self.front_y(z, x - dx)
        y1 = self.front_y(z, x + dx)
        return math.degrees(math.atan2(y1 - y0, 2.0 * dx))

    def front_pitch_deg(self, z, x=0.0):
        """Approximate vertical pitch angle (around X) on the front torso surface at (x, z)."""
        dz = 0.015
        y0 = self.front_y(z - dz, x)
        y1 = self.front_y(z + dz, x)
        return math.degrees(math.atan2(y0 - y1, 2.0 * dz))

    def surface_pt(self, z, ang_deg, dr=0.0):
        """Point on torso at angle ang_deg (0=+X, 90=+Y front, -90=-Y back), offset +dr."""
        cy, rx, ry, pw, yf, yb = self.sample(z)
        a = math.radians(ang_deg)
        ca, sa = math.cos(a), math.sin(a)
        px = math.copysign(abs(ca) ** (2.0 / pw), ca) * (rx + dr)
        py = math.copysign(abs(sa) ** (2.0 / pw), sa) * (ry + dr)
        py *= yf if py >= 0 else yb
        return Vector((px, cy + py, z))

    def front_strip_pts(self, z0, z1, x=0.0, offset=0.010, steps=9):
        """Sample a clean vertical curve hugging the front torso at +offset."""
        return [
            (x, self.front_y(z0 + (z1 - z0) * (i / (steps - 1)), x) + offset,
             z0 + (z1 - z0) * (i / (steps - 1)))
            for i in range(steps)
        ]

    def build_curved_front_patch(self, name, z0, z1, arc_deg, offset, thickness, mat,
                                 segs=10, center_ang_deg=90.0):
        """
        Build a thick curved 3D patch (e.g. chest graphic, kangaroo pocket, armor plate)
        that conforms EXACTLY to the torso superellipse profile with inner surface at
        +offset (or slightly embedded -0.003 for solid seat) and outer at +offset+thickness.
        """
        mesh = bpy.data.meshes.new(name)
        obj = bpy.data.objects.new(name, mesh)
        bpy.context.collection.objects.link(obj)
        obj.data.materials.append(mat)

        bm = bmesh.new()
        z_steps = 4
        a0 = center_ang_deg - arc_deg * 0.5
        a1 = center_ang_deg + arc_deg * 0.5

        outer_grid = []
        inner_grid = []
        for zi in range(z_steps):
            z = z0 + (z1 - z0) * (zi / (z_steps - 1))
            row_o, row_i = [], []
            for ai in range(segs + 1):
                ang = a0 + (a1 - a0) * (ai / segs)
                po = self.surface_pt(z, ang, dr=offset + thickness)
                pi = self.surface_pt(z, ang, dr=offset)
                row_o.append(bm.verts.new(po))
                row_i.append(bm.verts.new(pi))
            outer_grid.append(row_o)
            inner_grid.append(row_i)

        for zi in range(z_steps - 1):
            for ai in range(segs):
                bm.faces.new((outer_grid[zi][ai], outer_grid[zi][ai + 1],
                              outer_grid[zi + 1][ai + 1], outer_grid[zi + 1][ai]))
                bm.faces.new((inner_grid[zi][ai + 1], inner_grid[zi][ai],
                              inner_grid[zi + 1][ai], inner_grid[zi + 1][ai + 1]))

        # Perimeter walls
        for ai in range(segs):
            bm.faces.new((inner_grid[0][ai], inner_grid[0][ai + 1],
                          outer_grid[0][ai + 1], outer_grid[0][ai]))
            bm.faces.new((outer_grid[-1][ai], outer_grid[-1][ai + 1],
                          inner_grid[-1][ai + 1], inner_grid[-1][ai]))
        for zi in range(z_steps - 1):
            bm.faces.new((outer_grid[zi][0], outer_grid[zi + 1][0],
                          inner_grid[zi + 1][0], inner_grid[zi][0]))
            bm.faces.new((inner_grid[zi][-1], inner_grid[zi + 1][-1],
                          outer_grid[zi + 1][-1], outer_grid[zi][-1]))

        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        bm.to_mesh(mesh)
        bm.free()

        bev = obj.modifiers.new("Bevel", 'BEVEL')
        bev.width = min(thickness * 0.30, 0.004)
        bev.segments = 1
        bev.limit_method = 'ANGLE'
        bev.angle_limit = math.radians(35.0)
        set_smooth(obj, 42.0)
        return obj


def make_loft(name, rings, mat, cap_start=True, cap_end=True, subsurf=0,
              bevel_width=0.0, smooth_angle=42.0):
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(mat)

    bm = bmesh.new()
    bm_rings = [[bm.verts.new(p) for p in ring] for ring in rings]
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

    if subsurf > 0:
        sub = obj.modifiers.new("Subsurf", 'SUBSURF')
        sub.levels = subsurf
        sub.render_levels = subsurf

    set_smooth(obj, smooth_angle)
    return obj


def make_bevel_box(name, center, size, mat, rot=(0, 0, 0), bevel=0.008,
                   bevel_segs=1, taper_top=(1.0, 1.0), taper_bot=(1.0, 1.0)):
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


def make_tube(name, points, radii, mat, segs=10, cap_start=True, cap_end=True,
              power=2.0, subsurf=0):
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

    return make_loft(name, rings, mat, cap_start=cap_start, cap_end=cap_end, subsurf=subsurf)


def make_sphere(name, center, radii, mat, segs=10, rings_cnt=7, rot=(0, 0, 0)):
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


def make_cylinder(name, center, radius, height, mat, segs=12, rot=(0, 0, 0), bevel=0.0):
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(mat)

    bm = bmesh.new()
    bmesh.ops.create_cone(
        bm, cap_ends=True, cap_tris=False, segments=segs,
        radius1=radius, radius2=radius, depth=height
    )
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


def make_fur_tuft(name, base_pos, tip_pos, r_base, r_mid, mat, segs=8):
    """Chunky sculpted organic fur tuft (soft rounded volume, zero sharp cone edges)."""
    p0 = Vector(base_pos)
    p3 = Vector(tip_pos)
    p1 = p0.lerp(p3, 0.35)
    p2 = p0.lerp(p3, 0.72)
    return make_tube(
        name, [p0, p1, p2, p3],
        [r_base, r_mid, r_mid * 0.72, r_base * 0.25],
        mat, segs=segs, power=2.1
    )


def mirror_copy(obj):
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
# SHARED ANATOMICAL SEAMS, HEROIC ARMS (+12%), & HANDS
# =============================================================================

def build_shared_neck_gaiter(mats, mat_name="mat_dark", rx=0.095, ry=0.094,
                             z_bot=1.35, z_top=GAITER_TOP_Z):
    """Shared neck/gaiter seam centered at (0, 0, 1.44), r~0.095m rising to 1.475."""
    rings = [
        superellipse_ring((0, 0.0, z_bot), rx * 1.24, ry * 1.20, 14, 2.3),
        superellipse_ring((0, 0.002, 1.40), rx * 1.06, ry * 1.04, 14, 2.2),
        superellipse_ring((0, 0.002, NECK_Z), rx * 0.98, ry * 0.96, 14, 2.2),
        superellipse_ring((0, 0.0, z_top), rx * 0.88, ry * 0.86, 14, 2.1),
    ]
    return make_loft("shared_neck_gaiter", rings, mats[mat_name], cap_start=True, cap_end=True)


# Heroic athletic snowboard stance arm path (+12% lengthened, smoothly anchored into deltoid!)
# Wrist ends at (0.394, 0.084, 0.895), hand centered around (0.425, 0.130, 0.845).
STD_ARM_PTS = [
    (0.162,  0.006, 1.324),  # deep clavicular/shoulder anchor (blends seamlessly into torso)
    (0.246,  0.002, 1.298),  # deltoid crest
    (0.306, -0.012, 1.192),  # bicep
    (0.348, -0.022, 1.062),  # athletic elbow bend
    (0.376,  0.042, 0.950),  # forearm
    (0.394,  0.084, 0.895),  # wrist
]
STD_HAND_DIR = (Vector((0.428, 0.138, 0.838)) - Vector(STD_ARM_PTS[-1])).normalized()


def build_blended_deltoid(name, mat, cx=0.228, cy=0.004, cz=1.300, radii=(0.105, 0.108, 0.088)):
    """Smoothly blended deltoid transition bridging torso shoulder into upper arm."""
    return make_sphere(name, (cx, cy, cz), radii, mat, segs=12, rings_cnt=8, rot=(0, 22, 0))


def build_stylized_hand(mats, wrist_pos, dir_vec, style="glove", scale=1.0,
                        mat_main="mat_dark", mat_cuff="mat_accent", mat_detail="mat_metal"):
    """Chunky stylized hands anchored at wrist_pos."""
    parts = []
    wp = Vector(wrist_pos)
    d = Vector(dir_vec).normalized()
    s = scale

    p_c0 = wp - d * (0.036 * s)
    p_c1 = wp + d * (0.020 * s)
    if style == "mitten":
        parts.append(make_tube("hand_cuff", [p_c0, p_c1], [0.068 * s, 0.064 * s], mats[mat_cuff], segs=10, power=2.3))
        p_mid = wp + d * (0.068 * s)
        p_tip = wp + d * (0.128 * s)
        parts.append(make_tube(
            "mitten_body", [p_c1, p_mid, p_tip],
            [(0.066 * s, 0.056 * s), (0.088 * s, 0.070 * s), (0.054 * s, 0.044 * s)],
            mats[mat_main], segs=10, power=2.2
        ))
        tb = wp + d * (0.050 * s) + Vector((-0.028 * s, 0.042 * s, 0.008 * s))
        tt = tb + d * (0.045 * s) + Vector((-0.018 * s, 0.036 * s, 0.004 * s))
        parts.append(make_tube("mitten_thumb", [tb, tt], [0.036 * s, 0.026 * s], mats[mat_main], segs=8))
    elif style == "fingerless":
        parts.append(make_tube("mitt_wrist", [p_c0, p_c1], [0.062 * s, 0.058 * s], mats[mat_cuff], segs=10, power=2.5))
        p_knuck = wp + d * (0.074 * s)
        p_tip = wp + d * (0.118 * s)
        parts.append(make_tube(
            "mitt_palm", [p_c1, p_knuck],
            [(0.058 * s, 0.044 * s), (0.068 * s, 0.048 * s)],
            mats[mat_main], segs=10, power=2.8
        ))
        parts.append(make_tube(
            "mitt_fingers", [p_knuck, p_tip],
            [(0.058 * s, 0.038 * s), (0.048 * s, 0.030 * s)],
            mats[mat_detail], segs=10, power=2.7
        ))
        tb = wp + d * (0.046 * s) + Vector((-0.026 * s, 0.036 * s, 0.006 * s))
        tt = tb + d * (0.038 * s) + Vector((-0.016 * s, 0.028 * s, 0.002 * s))
        parts.append(make_tube("mitt_thumb", [tb, tt], [0.026 * s, 0.020 * s], mats[mat_main], segs=8))
    elif style == "cyber":
        parts.append(make_tube("cyber_wrist", [p_c0, p_c1], [0.064 * s, 0.056 * s], mats[mat_detail], segs=8, power=3.2))
        p_mid = wp + d * (0.068 * s)
        p_tip = wp + d * (0.122 * s)
        parts.append(make_tube(
            "cyber_palm", [p_c1, p_mid, p_tip],
            [(0.056 * s, 0.044 * s), (0.068 * s, 0.048 * s), (0.048 * s, 0.032 * s)],
            mats[mat_main], segs=8, power=3.4
        ))
        parts.append(make_bevel_box(
            "cyber_knuckle", p_mid + Vector((0.022 * s, 0.014 * s, 0.014 * s)),
            (0.024 * s, 0.064 * s, 0.024 * s), mats[mat_cuff], rot=(0, 22, -26), bevel=0.004 * s
        ))
        tb = wp + d * (0.046 * s) + Vector((-0.026 * s, 0.038 * s, 0.004 * s))
        tt = tb + d * (0.044 * s) + Vector((-0.016 * s, 0.030 * s, 0.0))
        parts.append(make_tube("cyber_thumb", [tb, tt], [0.026 * s, 0.018 * s], mats[mat_detail], segs=8, power=3.0))
    elif style == "clawed":
        parts.append(make_tube("yeti_wrist", [p_c0, p_c1], [0.076 * s, 0.072 * s], mats[mat_cuff], segs=10, power=2.2))
        p_mid = wp + d * (0.068 * s)
        p_tip = wp + d * (0.118 * s)
        parts.append(make_tube(
            "yeti_paw", [p_c1, p_mid, p_tip],
            [(0.072 * s, 0.060 * s), (0.086 * s, 0.066 * s), (0.064 * s, 0.046 * s)],
            mats[mat_main], segs=10, power=2.3
        ))
        for ci, off_y in enumerate((-0.030, 0.0, 0.030)):
            cb = p_tip + Vector((-0.008 * s, off_y * s, -0.004 * s))
            ct = cb + d * (0.042 * s) + Vector((-0.008 * s, off_y * 0.25 * s, -0.014 * s))
            parts.append(make_tube(f"yeti_claw_{ci}", [cb, ct], [0.014 * s, 0.003 * s], mats[mat_detail], segs=6))
        tb = wp + d * (0.052 * s) + Vector((-0.032 * s, 0.044 * s, 0.006 * s))
        tt = tb + d * (0.042 * s) + Vector((-0.018 * s, 0.034 * s, 0.0))
        parts.append(make_tube("yeti_thumb", [tb, tt], [0.032 * s, 0.012 * s], mats[mat_detail], segs=7))
    elif style == "gauntlet":
        parts.append(make_tube("gaunt_cuff", [p_c0 - d * 0.025 * s, p_c1], [0.080 * s, 0.066 * s], mats[mat_cuff], segs=10, power=2.8))
        p_mid = wp + d * (0.068 * s)
        p_tip = wp + d * (0.124 * s)
        parts.append(make_tube(
            "gaunt_palm", [p_c1, p_mid, p_tip],
            [(0.062 * s, 0.048 * s), (0.074 * s, 0.054 * s), (0.052 * s, 0.036 * s)],
            mats[mat_main], segs=10, power=2.9
        ))
        parts.append(make_bevel_box(
            "gaunt_plate", p_mid + Vector((0.024 * s, 0.012 * s, 0.016 * s)),
            (0.022 * s, 0.068 * s, 0.030 * s), mats[mat_detail], rot=(0, 20, -24), bevel=0.005 * s
        ))
        tb = wp + d * (0.048 * s) + Vector((-0.026 * s, 0.038 * s, 0.004 * s))
        tt = tb + d * (0.042 * s) + Vector((-0.016 * s, 0.030 * s, 0.0))
        parts.append(make_tube("gaunt_thumb", [tb, tt], [0.028 * s, 0.020 * s], mats[mat_main], segs=8))
    else:
        parts.append(make_tube("glove_cuff", [p_c0, p_c1], [0.070 * s, 0.060 * s], mats[mat_cuff], segs=10, power=2.5))
        p_mid = wp + d * (0.066 * s)
        p_tip = wp + d * (0.122 * s)
        parts.append(make_tube(
            "glove_body", [p_c1, p_mid, p_tip],
            [(0.058 * s, 0.046 * s), (0.072 * s, 0.052 * s), (0.050 * s, 0.034 * s)],
            mats[mat_main], segs=10, power=2.7
        ))
        tb = wp + d * (0.048 * s) + Vector((-0.026 * s, 0.036 * s, 0.004 * s))
        tt = tb + d * (0.042 * s) + Vector((-0.016 * s, 0.030 * s, 0.0))
        parts.append(make_tube("glove_thumb", [tb, tt], [0.028 * s, 0.020 * s], mats[mat_main], segs=8))

    return parts


# =============================================================================
# 1. TOP_ALPINE_SHELL — Alpine Pro Shell (Tailored Athletic V-Taper)
# =============================================================================

def make_front_mark(name, profile, outline, mat, width, offset):
    points = [Vector(point) for point in outline]
    edges = []
    for i, point in enumerate(points):
        prev = points[max(0, i - 1)]
        next_point = points[min(len(points) - 1, i + 1)]
        tangent = (next_point - prev).normalized()
        normal = Vector((-tangent.y, tangent.x)) * width * 0.5
        edges.append((point - normal, point + normal))

    verts = []
    for i, edge in enumerate(edges):
        samples = [edge] if i == len(edges) - 1 else [
            (edge[0].lerp(edges[i + 1][0], step / 4),
             edge[1].lerp(edges[i + 1][1], step / 4))
            for step in range(4)
        ]
        for left, right in samples:
            for x, z in (left, right):
                verts.append((x, profile.front_y(z, x) + offset, z))

    faces = []
    for i in range(0, len(verts) - 2, 2):
        faces.append((i, i + 1, i + 3, i + 2))
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(mat)
    set_smooth(obj)
    return obj


def build_top_alpine_shell(mats):
    objs = []
    objs.append(build_shared_neck_gaiter(mats, "mat_dark"))

    # Crisp athletic V-taper technical ski shell
    prof = TorsoProfile([
        (0.720, 0.004, 0.198, 0.146, 2.6, 1.06, 1.00),
        (0.810, 0.008, 0.180, 0.134, 2.5, 1.08, 1.00),
        (0.950, 0.012, 0.186, 0.138, 2.5, 1.12, 1.00),
        (1.110, 0.016, 0.222, 0.152, 2.6, 1.16, 1.00),
        (1.260, 0.014, 0.252, 0.158, 2.6, 1.14, 1.00),
        (1.360, 0.006, 0.202, 0.132, 2.4, 1.04, 1.02),
        (1.428, 0.000, 0.118, 0.110, 2.3, 1.00, 1.02),
    ])
    objs.append(prof.build_loft("alpine_torso", mats["mat_primary"], segs=18))

    # Structured high storm collar + white rim piping (offset cleanly)
    objs.append(make_loft("alpine_collar", [
        superellipse_ring((0, 0.002, 1.360), 0.140, 0.128, 16, 2.4),
        superellipse_ring((0, 0.004, 1.422), 0.126, 0.122, 16, 2.4, y_back_scale=1.14),
        superellipse_ring((0, 0.002, 1.464), 0.112, 0.110, 16, 2.3, y_back_scale=1.12),
    ], mats["mat_secondary"]))
    objs.append(make_loft("alpine_collar_trim", [
        superellipse_ring((0, 0.003, 1.452), 0.118, 0.116, 16, 2.3, y_back_scale=1.12),
        superellipse_ring((0, 0.002, 1.468), 0.114, 0.112, 16, 2.3, y_back_scale=1.12),
    ], mats["mat_white"]))

    # Non-clipping racing chest yoke (+10mm) & crisp white racing stripe (+11mm)
    objs.append(make_front_mark("alpine_ridge", prof, [(-0.197, 1.034), (-0.113, 1.139), (-0.054, 1.071), (0.032, 1.173), (0.186, 1.022)], mats["mat_white"], 0.024, 0.01))

    # Contoured waterproof front zipper placket hugging exact torso surface (+12mm)
    zip_pts = prof.front_strip_pts(0.730, 1.415, x=0.0, offset=0.012, steps=10)
    objs.append(make_tube("alpine_zip", zip_pts, (0.014, 0.008), mats["mat_dark"], segs=8, power=3.2))
    pull_y = prof.front_y(1.385, 0.0) + 0.022
    objs.append(make_bevel_box("alpine_zip_pull", (0.0, pull_y, 1.385), (0.016, 0.014, 0.032), mats["mat_metal"], rot=(-12, 0, 0), bevel=0.003))

    # Beveled chest alpine radio (+14mm outside yoke!) + glowing LED + whip antenna
    rx_rad, rz_rad = 0.118, 1.215
    ry_rad = prof.front_y(rz_rad, rx_rad) + 0.024
    yaw_rad = prof.front_yaw_deg(rz_rad, rx_rad)
    objs.append(make_bevel_box("alpine_radio", (rx_rad, ry_rad, rz_rad), (0.056, 0.028, 0.082), mats["mat_dark"], rot=(-4, 0, yaw_rad), bevel=0.006))
    objs.append(make_bevel_box("alpine_radio_led", (rx_rad, ry_rad + 0.015, rz_rad + 0.020), (0.030, 0.010, 0.016), mats["mat_emissive"], rot=(-4, 0, yaw_rad), bevel=0.002))
    objs.append(make_tube("alpine_antenna", [(rx_rad + 0.016, ry_rad, rz_rad + 0.042), (rx_rad + 0.036, ry_rad - 0.010, rz_rad + 0.155)], [0.006, 0.003], mats["mat_metal"], segs=6))

    # Waist snow-skirt cinch belt (+10mm) + brushed steel buckle (+18mm)
    objs.append(prof.build_offset_band("alpine_belt", 0.725, 0.785, 0.010, mats["mat_dark"], segs=18))
    bkl_y = prof.front_y(0.755, 0.0) + 0.018
    objs.append(make_bevel_box("alpine_buckle", (0.0, bkl_y, 0.755), (0.086, 0.024, 0.054), mats["mat_metal"], bevel=0.006))

    # Sleek contoured hydration backpack (-Y, strictly outside back torso)
    objs.append(make_loft("alpine_pack", [
        superellipse_ring((0, -0.198, 0.88), 0.138, 0.068, 14, 3.0),
        superellipse_ring((0, -0.226, 1.09), 0.156, 0.088, 14, 3.0),
        superellipse_ring((0, -0.214, 1.28), 0.144, 0.078, 14, 2.8),
        superellipse_ring((0, -0.184, 1.38), 0.104, 0.048, 14, 2.6),
    ], mats["mat_secondary"]))
    objs.append(make_bevel_box("alpine_pack_panel", (0, -0.314, 1.15), (0.150, 0.024, 0.165), mats["mat_accent"], bevel=0.007))
    objs.append(make_bevel_box("alpine_pack_led", (0, -0.328, 1.21), (0.102, 0.012, 0.018), mats["mat_emissive"], bevel=0.003))

    side_parts = []
    # Beveled angled lower pocket flaps cleanly offset outside front torso (+12mm)
    px_f, pz_f = 0.115, 0.925
    py_f = prof.front_y(pz_f, px_f) + 0.014
    side_parts.append(make_bevel_box(
        "alpine_pocket_flap", (px_f, py_f, pz_f), (0.084, 0.020, 0.032),
        mats["mat_secondary"], rot=(0, -14, prof.front_yaw_deg(pz_f, px_f)), bevel=0.005
    ))
    # Backpack ergonomic shoulder straps hugging strictly outside torso (+13mm)
    strap_pts = [
        (0.125, prof.back_y(1.32, 0.125) - 0.016, 1.32),
        (0.135, 0.000, 1.392),
        (0.132, prof.front_y(1.28, 0.132) + 0.016, 1.28),
        (0.124, prof.front_y(1.06, 0.124) + 0.016, 1.06),
        (0.145, prof.front_y(0.88, 0.145) + 0.014, 0.88),
    ]
    side_parts.append(make_tube("alpine_strap", strap_pts, (0.022, 0.011), mats["mat_dark"], segs=8, power=3.0))

    # Smoothly blended deltoid + heroic +12% sculpted technical sleeves
    side_parts.append(build_blended_deltoid("alpine_deltoid", mats["mat_secondary"], cx=0.232, cy=0.004, cz=1.298, radii=(0.102, 0.104, 0.084)))
    arm_rad = [(0.088, 0.090), (0.092, 0.094), (0.080, 0.084), (0.070, 0.074), (0.064, 0.066), (0.056, 0.058)]
    side_parts.append(make_tube("alpine_arm", STD_ARM_PTS, arm_rad, mats["mat_primary"], segs=12, power=2.4))
    side_parts.append(make_tube("alpine_sh_yoke", STD_ARM_PTS[1:3], [(0.096, 0.098), (0.085, 0.088)], mats["mat_secondary"], segs=12, power=2.5))
    side_parts.append(make_tube("alpine_arm_band", STD_ARM_PTS[3:5], [0.076, 0.070], mats["mat_accent"], segs=12))
    side_parts.extend(build_stylized_hand(mats, STD_ARM_PTS[-1], STD_HAND_DIR, style="glove", scale=1.02, mat_main="mat_dark", mat_cuff="mat_accent"))

    objs.extend(mirror_list(side_parts))
    return objs


# =============================================================================
# 2. TOP_STREET_HOODIE — Street Shredder Hoodie (Oversized Boxy Drop-Shoulder)
# =============================================================================

def build_top_street_hoodie(mats):
    objs = []
    objs.append(build_shared_neck_gaiter(mats, "mat_dark"))

    # Oversized boxy drop-shoulder skate hoodie (bloused fabric above ribbed hem)
    prof = TorsoProfile([
        (0.720, 0.004, 0.198, 0.148, 2.6, 1.06, 1.00),
        (0.785, 0.006, 0.208, 0.154, 2.6, 1.08, 1.00),
        (0.855, 0.014, 0.240, 0.174, 2.5, 1.12, 1.02),  # classic bloused boxy drape
        (1.040, 0.016, 0.242, 0.172, 2.5, 1.12, 1.02),
        (1.235, 0.014, 0.258, 0.174, 2.6, 1.10, 1.02),
        (1.350, 0.006, 0.224, 0.146, 2.5, 1.04, 1.04),
        (1.425, 0.000, 0.124, 0.116, 2.3, 1.00, 1.04),
    ])
    objs.append(prof.build_loft("hoodie_torso", mats["mat_primary"], segs=18))

    # Thick ribbed elastic hem waistband (+10mm outside lower torso)
    objs.append(prof.build_offset_band("hoodie_rib_hem", 0.720, 0.788, 0.010, mats["mat_secondary"], segs=18))

    # Real sculpted 3D folded hood resting behind collar (-Y) + front crossover cowl
    hood_back = [
        superellipse_ring((0, -0.104, 1.255), 0.196, 0.162, 16, 2.3, y_back_scale=1.32),
        superellipse_ring((0, -0.120, 1.345), 0.222, 0.176, 16, 2.3, y_back_scale=1.38),
        superellipse_ring((0, -0.095, 1.430), 0.184, 0.146, 16, 2.2, y_back_scale=1.32),
        superellipse_ring((0, -0.048, 1.478), 0.136, 0.118, 16, 2.1, y_back_scale=1.18),
    ]
    objs.append(make_loft("hoodie_folded_hood", hood_back, mats["mat_primary"]))
    # Thick inner hood fold rim & cowl neck wrap
    objs.append(make_loft("hoodie_hood_lining", [
        superellipse_ring((0, -0.036, 1.395), 0.154, 0.130, 16, 2.2, y_back_scale=1.18),
        superellipse_ring((0, -0.022, 1.462), 0.126, 0.114, 16, 2.2, y_back_scale=1.12),
    ], mats["mat_secondary"]))
    # Front cowl collar rim so hood wraps seamlessly around the neck
    objs.append(make_loft("hoodie_cowl_front", [
        superellipse_ring((0, 0.008, 1.365), 0.156, 0.142, 16, 2.3, y_front_scale=1.08),
        superellipse_ring((0, 0.004, 1.445), 0.128, 0.122, 16, 2.2, y_front_scale=1.06),
    ], mats["mat_primary"]))

    # Beveled curved 3D kangaroo pocket sitting cleanly OUTSIDE belly (+4mm to +34mm!)
    objs.append(prof.build_curved_front_patch(
        "hoodie_kangaroo", 0.815, 0.968, arc_deg=76.0, offset=0.004, thickness=0.032,
        mat=mats["mat_primary"], segs=10
    ))
    # Crisp gold top welt trim on kangaroo pocket
    objs.append(prof.build_curved_front_patch(
        "hoodie_pocket_trim", 0.954, 0.974, arc_deg=62.0, offset=0.030, thickness=0.012,
        mat=mats["mat_accent"], segs=8
    ))
    # Dark side pocket opening shadows (left/right edges of kangaroo)
    for sx in (-1, 1):
        p_open = prof.surface_pt(0.890, 90.0 - sx * 38.0, dr=0.022)
        objs.append(make_bevel_box(
            f"hoodie_pocket_open_{sx}", p_open, (0.016, 0.022, 0.120),
            mats["mat_secondary"], rot=(0, sx * 12, -sx * 36), bevel=0.004
        ))

    objs.append(make_front_mark("hoodie_flash", prof, [(0.144, 1.228), (0.060, 1.138), (0.119, 1.143), (0.035, 1.050)], mats["mat_white"], 0.031, 0.01))
    objs.append(make_front_mark("hoodie_sling", prof, [(-0.188, 1.329), (-0.109, 1.255), (0.014, 1.147), (0.171, 1.011)], mats["mat_secondary"], 0.025, 0.029))

    side_parts = []
    # Clean non-clipping drawstrings curving strictly OUTSIDE the chest (+18mm) with chrome grommets & gold aglets
    gx = 0.044
    gy = prof.front_y(1.365, gx) + 0.014
    side_parts.append(make_cylinder("hoodie_grommet", (gx, gy, 1.365), 0.011, 0.012, mats["mat_metal"], segs=8, rot=(80, 0, -12)))
    ds_zs = [1.362, 1.305, 1.266, 1.238, 1.205]
    ds_xs = [0.044, 0.048, 0.052, 0.050, 0.048]
    ds_pts = [(x, prof.front_y(z, x) + 0.022, z) for x, z in zip(ds_xs, ds_zs)]
    side_parts.append(make_tube("hoodie_drawstring", ds_pts, 0.009, mats["mat_white"], segs=7))
    p_ag0 = Vector(ds_pts[-1])
    p_ag1 = p_ag0 + Vector((0.0, 0.0, -0.036))
    side_parts.append(make_tube("hoodie_aglet", [p_ag0, p_ag1], [0.011, 0.009], mats["mat_metal"], segs=7))

    # Baggy drop-shoulder sleeves with smoothly blended deltoid & ribbed cuff
    side_parts.append(build_blended_deltoid("hoodie_deltoid", mats["mat_primary"], cx=0.238, cy=0.004, cz=1.292, radii=(0.118, 0.118, 0.096)))
    baggy_rad = [(0.104, 0.106), (0.114, 0.116), (0.104, 0.106), (0.096, 0.098), (0.090, 0.092), (0.064, 0.066)]
    side_parts.append(make_tube("hoodie_arm", STD_ARM_PTS, baggy_rad, mats["mat_primary"], segs=12, power=2.3))
    # Sleeve gold racing band cleanly offset outside sleeve (+4mm)
    side_parts.append(make_tube("hoodie_arm_stripe", STD_ARM_PTS[2:4], [0.109, 0.101], mats["mat_accent"], segs=12, power=2.4))
    # Thick ribbed cuff + fingerless skate gloves
    side_parts.append(make_tube("hoodie_cuff", STD_ARM_PTS[4:6], [0.080, 0.068], mats["mat_secondary"], segs=10, power=2.4))
    side_parts.extend(build_stylized_hand(mats, STD_ARM_PTS[-1], STD_HAND_DIR, style="fingerless", scale=1.02, mat_main="mat_dark", mat_cuff="mat_accent", mat_detail="mat_white"))

    objs.extend(mirror_list(side_parts))
    return objs


# =============================================================================
# 3. TOP_DJ_BOMBER — DJ Mello LED Bomber (Sleek Blouson Festival Jacket)
# =============================================================================

def build_top_dj_bomber(mats):
    objs = []
    objs.append(build_shared_neck_gaiter(mats, "mat_dark"))

    prof = TorsoProfile([
        (0.720, 0.004, 0.194, 0.144, 2.6, 1.06, 1.00),
        (0.785, 0.008, 0.200, 0.150, 2.6, 1.08, 1.00),
        (0.875, 0.014, 0.228, 0.168, 2.5, 1.14, 1.00),  # blouson puff
        (1.065, 0.018, 0.228, 0.166, 2.6, 1.14, 1.00),
        (1.245, 0.014, 0.248, 0.164, 2.6, 1.12, 1.00),
        (1.355, 0.006, 0.206, 0.136, 2.5, 1.04, 1.02),
        (1.428, 0.000, 0.120, 0.112, 2.3, 1.00, 1.02),
    ])
    objs.append(prof.build_loft("dj_torso", mats["mat_white"], segs=18))

    # Glossy ribbed waistband (+10mm) + neon magenta belt stripe (+14mm)
    objs.append(prof.build_offset_band("dj_waistband", 0.720, 0.786, 0.010, mats["mat_dark"], segs=18))
    objs.append(prof.build_offset_band("dj_waist_neon", 0.746, 0.764, 0.014, mats["mat_accent"], segs=18))

    # Stand-up bomber collar with glowing cyan LED rim
    objs.append(make_loft("dj_collar", [
        superellipse_ring((0, 0.002, 1.365), 0.140, 0.130, 16, 2.4),
        superellipse_ring((0, 0.004, 1.435), 0.126, 0.122, 16, 2.3, y_back_scale=1.12),
        superellipse_ring((0, 0.002, 1.464), 0.114, 0.112, 16, 2.3, y_back_scale=1.10),
    ], mats["mat_dark"]))
    objs.append(make_loft("dj_collar_led", [
        superellipse_ring((0, 0.004, 1.440), 0.130, 0.126, 16, 2.3, y_back_scale=1.12),
        superellipse_ring((0, 0.003, 1.456), 0.126, 0.122, 16, 2.3, y_back_scale=1.12),
    ], mats["mat_emissive"]))

    objs.append(make_front_mark("dj_zip_piping", prof, [(-0.032, 0.790), (-0.053, 1.110), (-0.095, 1.306), (-0.138, 1.369)], mats["mat_accent"], 0.011, 0.01))
    objs.append(make_front_mark("dj_zip_piping_right", prof, [(0.032, 0.790), (0.053, 1.110), (0.095, 1.306), (0.138, 1.369)], mats["mat_accent"], 0.011, 0.01))

    # The open front shows a separate dark stage tee. It ends above the
    # bomber hem, so the design stays on the top when any trousers are fitted.
    objs.append(prof.build_curved_front_patch("dj_tee", 0.793, 1.383, arc_deg=38,
        offset=0.007, thickness=0.014, mat=mats["mat_dark"], segs=10))
    for i, height in enumerate((0.054, 0.102, 0.078, 0.130, 0.063)):
        x = (i - 2) * 0.024
        z = 1.142
        y = prof.front_y(z, x) + 0.029
        objs.append(make_bevel_box(f"dj_tee_signal_{i}", (x, y, z), (0.014, 0.010, height),
            mats["mat_emissive"] if i % 2 else mats["mat_accent"], bevel=0.002))
    for side in (-1, 1):
        points = [(side * x, z) for x, z in ((0.055, 0.794), (0.069, 1.074),
                  (0.077, 1.230), (0.097, 1.350))]
        objs.append(make_front_mark(f"dj_zip_edge_{side}", prof, points, mats["mat_white"], 0.026, 0.031))

    # Compact festival dual-woofer speaker-pack on back (-Y)
    objs.append(make_bevel_box("dj_speaker_pack", (0, -0.236, 1.145), (0.295, 0.118, 0.245), mats["mat_dark"], bevel=0.022))
    objs.append(make_bevel_box("dj_speaker_trim", (0, -0.294, 1.145), (0.270, 0.016, 0.220), mats["mat_accent"], bevel=0.007))

    side_parts = []
    # Dual speaker cones + glowing LED rings on back pack
    side_parts.append(make_cylinder("dj_woofer_ring", (0.072, -0.300, 1.145), 0.056, 0.020, mats["mat_emissive"], segs=12, rot=(90, 0, 0)))
    side_parts.append(make_cylinder("dj_woofer_cone", (0.072, -0.306, 1.145), 0.042, 0.016, mats["mat_dark"], segs=12, rot=(90, 0, 0)))
    side_parts.append(make_sphere("dj_woofer_cap", (0.072, -0.312, 1.145), (0.018, 0.014, 0.018), mats["mat_metal"], segs=8, rings_cnt=6))

    # HERO: Cleanly offset 4-bar LED Chest Equalizer Panels (ZERO buried black flaps!)
    # Curved housing hugs the exact chest surface from +6mm to +22mm!
    side_parts.append(prof.build_curved_front_patch(
        "dj_eq_housing", 1.070, 1.225, arc_deg=34.0, offset=0.006, thickness=0.016,
        mat=mats["mat_dark"], segs=6, center_ang_deg=66.0
    ))
    eq_heights = [0.064, 0.118, 0.094, 0.052]
    eq_angs = [78.0, 70.0, 62.0, 54.0]
    for bi, (bh, ang) in enumerate(zip(eq_heights, eq_angs)):
        bz = 1.088 + bh * 0.5
        p_bar = prof.surface_pt(bz, ang, dr=0.026)
        bar_mat = mats["mat_emissive"] if bi % 2 == 0 else mats["mat_accent"]
        side_parts.append(make_bevel_box(
            f"dj_eq_bar_{bi}", p_bar, (0.018, 0.012, bh), bar_mat,
            rot=(0, 0, ang - 90.0), bevel=0.003
        ))

    # Neon shoulder piping cleanly offset above shoulder slope
    side_parts.append(make_bevel_box("dj_sh_piping", (0.168, 0.014, 1.358), (0.115, 0.032, 0.016), mats["mat_accent"], rot=(0, 20, 0), bevel=0.004))

    # Smoothly blended puffed bomber sleeves + glowing forearm LED band + bicep pocket
    side_parts.append(build_blended_deltoid("dj_deltoid", mats["mat_white"], cx=0.234, cy=0.004, cz=1.298, radii=(0.106, 0.108, 0.088)))
    arm_rad = [(0.094, 0.096), (0.102, 0.104), (0.096, 0.098), (0.086, 0.088), (0.080, 0.082), (0.060, 0.062)]
    side_parts.append(make_tube("dj_arm", STD_ARM_PTS, arm_rad, mats["mat_white"], segs=12, power=2.3))
    side_parts.append(make_tube("dj_arm_led", STD_ARM_PTS[3:5], [0.091, 0.085], mats["mat_emissive"], segs=12))
    side_parts.append(make_bevel_box("dj_arm_pocket", (0.345, 0.022, 1.185), (0.044, 0.064, 0.084), mats["mat_dark"], rot=(0, 18, 12), bevel=0.007))
    side_parts.extend(build_stylized_hand(mats, STD_ARM_PTS[-1], STD_HAND_DIR, style="fingerless", scale=1.02, mat_main="mat_dark", mat_cuff="mat_emissive", mat_detail="mat_white"))

    objs.extend(mirror_list(side_parts))
    return objs


# =============================================================================
# 4. TOP_SHARK_PARKA — Apex Shark Parka (Aggressive Athletic V-Taper)
# =============================================================================

def build_top_shark_parka(mats):
    objs = []
    objs.append(build_shared_neck_gaiter(mats, "mat_dark"))

    prof = TorsoProfile([
        (0.720, 0.002, 0.210, 0.154, 2.6, 1.06, 1.00),
        (0.820, 0.008, 0.194, 0.144, 2.5, 1.08, 1.00),
        (0.980, 0.014, 0.204, 0.150, 2.5, 1.12, 1.00),
        (1.150, 0.018, 0.232, 0.160, 2.6, 1.14, 1.00),
        (1.280, 0.014, 0.256, 0.164, 2.6, 1.12, 1.00),
        (1.370, 0.006, 0.204, 0.134, 2.5, 1.04, 1.02),
        (1.430, 0.000, 0.120, 0.112, 2.3, 1.00, 1.02),
    ])
    objs.append(prof.build_loft("shark_torso", mats["mat_primary"], segs=18))

    # Deep navy lower hem band (+9mm) & high storm collar
    objs.append(prof.build_offset_band("shark_hem_band", 0.720, 0.805, 0.009, mats["mat_secondary"], segs=18))
    objs.append(make_loft("shark_collar", [
        superellipse_ring((0, 0.002, 1.365), 0.140, 0.130, 16, 2.4),
        superellipse_ring((0, 0.004, 1.432), 0.126, 0.122, 16, 2.4, y_back_scale=1.15),
        superellipse_ring((0, 0.002, 1.466), 0.112, 0.110, 16, 2.3, y_back_scale=1.12),
    ], mats["mat_secondary"]))

    # HERO 1: Sculpted Swept-Back Shark Dorsal Spine Fin (-Y)
    fin_rings = [
        superellipse_ring((0, -0.175, 0.98), 0.036, 0.092, 10, 2.2),
        superellipse_ring((0, -0.232, 1.14), 0.032, 0.118, 10, 2.2),
        superellipse_ring((0, -0.296, 1.30), 0.024, 0.096, 10, 2.1),
        superellipse_ring((0, -0.352, 1.44), 0.012, 0.048, 10, 2.0),
        superellipse_ring((0, -0.376, 1.50), 0.005, 0.016, 10, 2.0),
    ]
    objs.append(make_loft("shark_dorsal_fin", fin_rings, mats["mat_secondary"]))
    fin_trim = [
        superellipse_ring((0, -0.168, 1.12), 0.018, 0.028, 8, 2.2),
        superellipse_ring((0, -0.252, 1.32), 0.014, 0.024, 8, 2.1),
        superellipse_ring((0, -0.344, 1.47), 0.007, 0.014, 8, 2.0),
    ]
    objs.append(make_loft("shark_fin_trim", fin_trim, mats["mat_accent"]))

    # HERO 2: Contoured Shark-Tooth Zipper Placket (+12mm strictly outside torso!)
    zip_pts = prof.front_strip_pts(0.730, 1.410, x=0.0, offset=0.012, steps=10)
    objs.append(make_tube("shark_zip_core", zip_pts, (0.022, 0.010), mats["mat_dark"], segs=8, power=3.2))
    objs.append(make_front_mark("shark_bite_left", prof, [(-0.209, 1.226), (-0.166, 1.186), (-0.123, 1.224), (-0.083, 1.181), (-0.046, 1.215)], mats["mat_white"], 0.013, 0.01))
    objs.append(make_front_mark("shark_bite_right", prof, [(0.209, 1.226), (0.166, 1.186), (0.123, 1.224), (0.083, 1.181), (0.046, 1.215)], mats["mat_white"], 0.013, 0.01))

    side_parts = []
    # HERO 3: 3 Angled Gill-Slit Vents cleanly offset radially outside ribcage (+14mm)
    for gi in range(3):
        gz = 0.96 + gi * 0.072
        p_gill = prof.surface_pt(gz, 24.0, dr=0.014)
        p_red = prof.surface_pt(gz, 24.0, dr=0.021)
        side_parts.append(make_bevel_box(
            f"shark_gill_frame_{gi}", p_gill, (0.022, 0.084, 0.030),
            mats["mat_dark"], rot=(12, 0, -20), bevel=0.004
        ))
        side_parts.append(make_bevel_box(
            f"shark_gill_red_{gi}", p_red, (0.010, 0.068, 0.014),
            mats["mat_accent"], rot=(12, 0, -20), bevel=0.002
        ))

    # Smooth deltoid + swept pectoral-fin shoulder armor + armored gauntlets
    side_parts.append(build_blended_deltoid("shark_deltoid", mats["mat_primary"], cx=0.232, cy=0.004, cz=1.298, radii=(0.102, 0.104, 0.086)))
    side_parts.append(make_bevel_box(
        "shark_sh_fin", (0.268, -0.006, 1.335), (0.112, 0.140, 0.034),
        mats["mat_secondary"], rot=(6, 26, -8), bevel=0.008, taper_top=(0.65, 0.75)
    ))
    side_parts.append(make_bevel_box(
        "shark_sh_led", (0.278, 0.056, 1.330), (0.056, 0.014, 0.014),
        mats["mat_emissive"], rot=(6, 24, -8), bevel=0.003
    ))

    arm_rad = [(0.088, 0.090), (0.094, 0.096), (0.084, 0.088), (0.076, 0.080), (0.072, 0.074), (0.060, 0.062)]
    side_parts.append(make_tube("shark_arm", STD_ARM_PTS, arm_rad, mats["mat_primary"], segs=12, power=2.4))
    side_parts.append(make_tube("shark_forearm_pad", STD_ARM_PTS[3:6], [0.082, 0.080, 0.068], mats["mat_secondary"], segs=10, power=2.8))
    side_parts.extend(build_stylized_hand(mats, STD_ARM_PTS[-1], STD_HAND_DIR, style="gauntlet", scale=1.03, mat_main="mat_dark", mat_cuff="mat_accent", mat_detail="mat_metal"))

    objs.extend(mirror_list(side_parts))
    return objs


# =============================================================================
# 5. TOP_CYBER_MECH — Cyber-Droid Mech Chest (Sharp Faceted Armored V-Taper)
# =============================================================================

def build_top_cyber_mech(mats):
    objs = []
    objs.append(build_shared_neck_gaiter(mats, "mat_dark"))

    # Ribbed mechanical waist core (narrow heroic armored V-taper)
    waist_prof = TorsoProfile([
        (0.720, 0.002, 0.190, 0.142, 3.2, 1.04, 1.00),
        (0.805, 0.006, 0.166, 0.126, 3.2, 1.04, 1.00),
        (0.900, 0.008, 0.164, 0.124, 3.2, 1.06, 1.00),
        (0.990, 0.012, 0.188, 0.138, 3.2, 1.08, 1.00),
    ])
    objs.append(waist_prof.build_loft("mech_waist_core", mats["mat_secondary"], segs=12))

    # Crisp beveled armored waist belt plates (strictly outside waist!)
    wy = waist_prof.front_y(0.775, 0.0) + 0.022
    objs.append(make_bevel_box("mech_belt_front", (0, wy, 0.775), (0.215, 0.036, 0.092), mats["mat_primary"], bevel=0.007, taper_bot=(0.82, 0.90)))
    objs.append(make_bevel_box("mech_belt_led", (0, wy + 0.018, 0.775), (0.088, 0.012, 0.020), mats["mat_emissive"], bevel=0.002))

    # Heroic faceted armored mech chest chassis
    chest_prof = TorsoProfile([
        (0.955, 0.012, 0.196, 0.146, 3.4, 1.12, 1.00),
        (1.120, 0.020, 0.244, 0.170, 3.6, 1.16, 1.00),
        (1.270, 0.018, 0.264, 0.174, 3.6, 1.14, 1.00),
        (1.375, 0.006, 0.208, 0.140, 3.2, 1.04, 1.02),
        (1.425, 0.000, 0.122, 0.114, 2.8, 1.00, 1.04),
    ])
    objs.append(chest_prof.build_loft("mech_chest", mats["mat_primary"], segs=12))

    # Armored neck gorget + raised shoulder-to-chest collar framing!
    objs.append(make_loft("mech_gorget", [
        superellipse_ring((0, 0.002, 1.372), 0.148, 0.138, 12, 3.2),
        superellipse_ring((0, 0.002, 1.456), 0.126, 0.120, 12, 3.0, y_back_scale=1.18),
    ], mats["mat_secondary"]))
    # Raised angular collar-guard rim behind & flanking neck
    objs.append(make_bevel_box("mech_collar_back", (0, -0.118, 1.445), (0.210, 0.042, 0.068), mats["mat_primary"], rot=(-16, 0, 0), bevel=0.006))

    for i, z in enumerate((1.216, 1.148)):
        points = [(-0.173, z + 0.077), (-0.093, z + 0.033), (0, z),
                  (0.093, z + 0.033), (0.173, z + 0.077)]
        objs.append(make_front_mark(f"mech_core_frame_{i}", chest_prof, points, mats["mat_dark"], 0.051, 0.040))
        objs.append(make_front_mark(f"mech_core_light_{i}", chest_prof, points, mats["mat_emissive"], 0.026, 0.047))

    # Dual-vented cyber jet/cooling backpack (-Y)
    objs.append(make_bevel_box("mech_back_chassis", (0, -0.224, 1.18), (0.285, 0.110, 0.300), mats["mat_secondary"], bevel=0.014, taper_bot=(0.82, 0.85)))
    objs.append(make_bevel_box("mech_back_plate", (0, -0.282, 1.21), (0.210, 0.024, 0.210), mats["mat_primary"], bevel=0.006))

    side_parts = []
    # Shoulder-to-chest clavicular collar frame struts!
    side_parts.append(make_bevel_box("mech_collar_frame", (0.132, 0.055, 1.385), (0.095, 0.115, 0.036), mats["mat_accent"], rot=(12, 22, -14), bevel=0.006))
    # Back glowing vent thrusters
    side_parts.append(make_bevel_box("mech_thruster", (0.095, -0.274, 1.07), (0.068, 0.064, 0.095), mats["mat_dark"], rot=(14, 0, 0), bevel=0.007))
    side_parts.append(make_bevel_box("mech_thruster_led", (0.095, -0.296, 1.04), (0.046, 0.020, 0.024), mats["mat_emissive"], rot=(14, 0, 0), bevel=0.002))

    # Crisp beveled pec armor plates & glowing conduits strictly outside chest!
    px_m, pz_m = 0.128, 1.215
    py_m = chest_prof.front_y(pz_m, px_m) + 0.018
    yaw_m = chest_prof.front_yaw_deg(pz_m, px_m)
    side_parts.append(make_bevel_box("mech_pec_plate", (px_m, py_m, pz_m), (0.112, 0.030, 0.112), mats["mat_metal"], rot=(-6, 6, yaw_m), bevel=0.006))
    side_parts.append(make_bevel_box("mech_conduit", (0.115, chest_prof.front_y(1.292, 0.115) + 0.018, 1.292), (0.095, 0.014, 0.016), mats["mat_emissive"], rot=(-4, 18, yaw_m), bevel=0.002))

    # HERO: Layered Floating Shoulder Pauldrons (crisp bevels + cyan edge)
    side_parts.append(make_bevel_box("mech_pauldron_top", (0.274, 0.006, 1.340), (0.145, 0.166, 0.068), mats["mat_primary"], rot=(0, 24, 0), bevel=0.009, taper_top=(0.80, 0.82)))
    side_parts.append(make_bevel_box("mech_pauldron_low", (0.304, 0.004, 1.270), (0.124, 0.146, 0.052), mats["mat_accent"], rot=(0, 32, 0), bevel=0.007))
    side_parts.append(make_bevel_box("mech_pauldron_led", (0.318, 0.078, 1.330), (0.088, 0.014, 0.014), mats["mat_emissive"], rot=(0, 24, 0), bevel=0.002))

    # Armored hydraulic arms (+12% heroic length)
    arm_rad = [(0.076, 0.078), (0.080, 0.082), (0.070, 0.072), (0.060, 0.062), (0.062, 0.064), (0.054, 0.056)]
    side_parts.append(make_tube("mech_arm_frame", STD_ARM_PTS, arm_rad, mats["mat_dark"], segs=8, power=3.2))
    side_parts.append(make_tube("mech_bicep_armor", STD_ARM_PTS[2:4], [0.082, 0.074], mats["mat_primary"], segs=8, power=3.6))
    side_parts.append(make_tube("mech_vambrace", STD_ARM_PTS[3:6], [0.076, 0.078, 0.066], mats["mat_primary"], segs=8, power=3.6))
    side_parts.append(make_tube("mech_piston", [(0.354, -0.048, 1.15), (0.382, -0.008, 1.00)], [0.012, 0.012], mats["mat_metal"], segs=6))
    side_parts.extend(build_stylized_hand(mats, STD_ARM_PTS[-1], STD_HAND_DIR, style="cyber", scale=1.03, mat_main="mat_secondary", mat_cuff="mat_emissive", mat_detail="mat_metal"))

    objs.extend(mirror_list(side_parts))
    return objs


# =============================================================================
# 6. TOP_VARSITY_JACKET — Retro Arcade Varsity (Crisp Boxy Letterman)
# =============================================================================

def build_top_varsity_jacket(mats):
    objs = []
    objs.append(build_shared_neck_gaiter(mats, "mat_dark"))

    # Classic 80s letterman wool body (ZERO sleeve bleed-through!)
    prof = TorsoProfile([
        (0.720, 0.004, 0.198, 0.148, 2.6, 1.06, 1.00),
        (0.785, 0.008, 0.206, 0.154, 2.6, 1.08, 1.00),
        (0.875, 0.014, 0.228, 0.166, 2.5, 1.12, 1.00),
        (1.080, 0.016, 0.232, 0.166, 2.5, 1.12, 1.00),
        (1.250, 0.014, 0.244, 0.164, 2.6, 1.10, 1.00),
        (1.355, 0.006, 0.202, 0.136, 2.5, 1.04, 1.02),
        (1.428, 0.000, 0.120, 0.112, 2.3, 1.00, 1.02),
    ])
    objs.append(prof.build_loft("varsity_torso", mats["mat_accent"], segs=18))

    # Crisp 3-band striped rib-knit waistband (+9mm / +11mm strictly outside torso!)
    for idx, (z0, z1, dr, mname) in enumerate([
        (0.720, 0.742, 0.009, "mat_secondary"),
        (0.742, 0.758, 0.011, "mat_accent"),
        (0.758, 0.772, 0.011, "mat_white"),
        (0.772, 0.790, 0.009, "mat_secondary"),
    ]):
        objs.append(prof.build_offset_band(f"varsity_hem_{idx}", z0, z1, dr, mats[mname], segs=18, steps=2))

    # Striped rib-knit stand-up varsity collar
    objs.append(make_loft("varsity_collar_base", [
        superellipse_ring((0, 0.002, 1.365), 0.138, 0.130, 16, 2.4),
        superellipse_ring((0, 0.004, 1.430), 0.124, 0.120, 16, 2.3, y_back_scale=1.12),
        superellipse_ring((0, 0.002, 1.462), 0.112, 0.110, 16, 2.3, y_back_scale=1.10),
    ], mats["mat_secondary"]))
    objs.append(make_loft("varsity_collar_stripe", [
        superellipse_ring((0, 0.004, 1.426), 0.129, 0.125, 16, 2.3, y_back_scale=1.12),
        superellipse_ring((0, 0.003, 1.445), 0.125, 0.121, 16, 2.3, y_back_scale=1.12),
    ], mats["mat_accent"]))

    # Center placket strictly hugging torso (+11mm) + 6 crisp brass snap buttons (+20mm!)
    plack_pts = prof.front_strip_pts(0.792, 1.405, x=0.0, offset=0.011, steps=10)
    objs.append(make_tube("varsity_placket", plack_pts, (0.022, 0.008), mats["mat_white"], segs=8, power=3.2))
    for bi in range(6):
        bz = 0.840 + bi * 0.095
        by = prof.front_y(bz, 0.0) + 0.020
        objs.append(make_cylinder(f"varsity_snap_{bi}", (0.0, by, bz), 0.013, 0.009, mats["mat_metal"], segs=10, rot=(88, 0, 0)))

    # Raised 3D chenille "A" chest letter patch cleanly offset OUTSIDE left chest (+X)
    ex, ez = 0.106, 1.188
    ey = prof.front_y(ez, ex) + 0.016
    eyaw = prof.front_yaw_deg(ez, ex)
    objs.append(make_bevel_box("varsity_emblem_bg", (ex, ey, ez), (0.098, 0.016, 0.106), mats["mat_white"], rot=(-2, 0, eyaw), bevel=0.005))
    objs.append(make_bevel_box("varsity_A_L", (ex - 0.016, ey + 0.011, ez + 0.003), (0.020, 0.012, 0.078), mats["mat_secondary"], rot=(-2, -18, eyaw), bevel=0.002))
    objs.append(make_bevel_box("varsity_A_R", (ex + 0.016, ey + 0.005, ez + 0.003), (0.020, 0.012, 0.078), mats["mat_secondary"], rot=(-2, 18, eyaw), bevel=0.002))
    objs.append(make_bevel_box("varsity_A_bar", (ex, ey + 0.009, ez - 0.010), (0.054, 0.012, 0.018), mats["mat_secondary"], rot=(-2, 0, eyaw), bevel=0.002))

    # Back retro arcade varsity crest patch (-Y)
    by_crest = prof.back_y(1.16, 0.0) - 0.014
    objs.append(make_bevel_box("varsity_back_crest", (0, by_crest, 1.16), (0.215, 0.020, 0.185), mats["mat_accent"], bevel=0.010, taper_bot=(0.65, 1.0)))
    objs.append(make_bevel_box("varsity_back_crest_in", (0, by_crest - 0.011, 1.168), (0.155, 0.014, 0.125), mats["mat_white"], bevel=0.007, taper_bot=(0.65, 1.0)))

    side_parts = []
    # Slanted leather-trimmed welt pockets cleanly offset outside lower front (+13mm)
    px_v, pz_v = 0.130, 0.915
    py_v = prof.front_y(pz_v, px_v) + 0.013
    side_parts.append(make_bevel_box(
        "varsity_pocket", (px_v, py_v, pz_v), (0.024, 0.018, 0.114),
        mats["mat_white"], rot=(0, 24, prof.front_yaw_deg(pz_v, px_v)), bevel=0.004
    ))

    # Clean contrasting cream-white raglan leather sleeves (anchored cleanly at outer shoulder — zero chest bleed-through!)
    raglan_pts = [
        (0.218,  0.004, 1.312),  # starts cleanly at outer shoulder edge so it NEVER pokes through front/back wool!
        (0.256,  0.002, 1.292),
        (0.308, -0.012, 1.190),
        (0.348, -0.022, 1.062),
        (0.376,  0.042, 0.950),
        (0.394,  0.084, 0.895),
    ]
    arm_rad = [(0.088, 0.090), (0.096, 0.098), (0.088, 0.090), (0.078, 0.080), (0.072, 0.074), (0.058, 0.060)]
    side_parts.append(make_tube("varsity_arm", raglan_pts, arm_rad, mats["mat_white"], segs=12, power=2.4))
    # Clean deltoid cap seated neatly on shoulder seam
    side_parts.append(build_blended_deltoid("varsity_deltoid", mats["mat_white"], cx=0.246, cy=0.004, cz=1.296, radii=(0.094, 0.096, 0.082)))
    # Striped rib-knit wrist cuff (navy + gold stripe)
    side_parts.append(make_tube("varsity_cuff_1", raglan_pts[4:6], [0.076, 0.064], mats["mat_secondary"], segs=10, power=2.5))
    side_parts.append(make_tube("varsity_cuff_stripe", [
        Vector(raglan_pts[4]).lerp(Vector(raglan_pts[5]), 0.30),
        Vector(raglan_pts[4]).lerp(Vector(raglan_pts[5]), 0.70),
    ], [0.078, 0.074], mats["mat_accent"], segs=10, power=2.5))
    side_parts.extend(build_stylized_hand(mats, raglan_pts[-1], STD_HAND_DIR, style="fingerless", scale=1.02, mat_main="mat_dark", mat_cuff="mat_accent", mat_detail="mat_white"))

    objs.extend(mirror_list(side_parts))
    return objs


# =============================================================================
# 7. TOP_YETI_VEST — Alpine Yeti Fur + Tactical Rescue Vest (Zero Z-Fighting!)
# =============================================================================

def build_top_yeti_vest(mats):
    objs = []
    objs.append(build_shared_neck_gaiter(mats, "mat_white", rx=0.100, ry=0.098))

    # Broad-shouldered Yeti fur torso
    fur_prof = TorsoProfile([
        (0.720, 0.004, 0.208, 0.156, 2.4, 1.08, 1.00),
        (0.850, 0.010, 0.214, 0.160, 2.4, 1.10, 1.00),
        (1.050, 0.016, 0.236, 0.172, 2.4, 1.12, 1.02),
        (1.240, 0.018, 0.264, 0.184, 2.4, 1.12, 1.02),
        (1.368, 0.008, 0.228, 0.154, 2.3, 1.04, 1.04),
        (1.430, 0.000, 0.136, 0.126, 2.2, 1.00, 1.04),
    ])
    objs.append(fur_prof.build_loft("yeti_fur_torso", mats["mat_primary"], segs=18))

    # Sculpted shaggy collar fur ruff around neck opening (chunky organic tufts!)
    for i in range(10):
        ang = (2.0 * math.pi * i) / 10
        p0 = Vector((math.sin(ang) * 0.125, math.cos(ang) * 0.118, 1.438))
        p1 = Vector((math.sin(ang) * 0.168, math.cos(ang) * 0.158, 1.348))
        objs.append(make_fur_tuft(f"yeti_ruff_{i}", p0, p1, 0.044, 0.052, mats["mat_white"], segs=7))

    # Overlapping fur under a diagonal rescue harness.
    for row, z in enumerate((1.301, 1.193, 1.081, 0.969, 0.868)):
        for column in range(8):
            angle = column * 45 + (row % 2) * 22.5
            p0 = fur_prof.surface_pt(z, angle, dr=-0.013)
            p1 = fur_prof.surface_pt(z - 0.108, angle + 7, dr=0.056)
            mat = mats["mat_primary"] if (row + column * 2) % 5 == 1 else mats["mat_white"]
            objs.append(make_fur_tuft(f"yeti_body_tuft_{row}_{column}", p0, p1, 0.061, 0.047, mat, segs=6))
    objs.append(make_front_mark("yeti_harness", fur_prof, [(0.169, 1.372), (0.096, 1.232), (-0.042, 1.071), (-0.170, 0.924)], mats["mat_secondary"], 0.032, 0.066))

    # Heavy-duty tactical waist belt (+24mm outside fur = +8mm outside vest!) + steel buckle
    objs.append(fur_prof.build_offset_band("yeti_belt", 0.725, 0.790, 0.024, mats["mat_dark"], segs=18, steps=3))
    ybkl = fur_prof.front_y(0.758, 0.0) + 0.036
    objs.append(make_bevel_box("yeti_buckle", (0, ybkl, 0.758), (0.092, 0.024, 0.056), mats["mat_metal"], bevel=0.007))

    # Rescue radio beacon cleanly offset outside vest (+32mm outside fur)
    bx, bz = 0.124, 1.155
    by = fur_prof.front_y(bz, bx) + 0.034
    byaw = fur_prof.front_yaw_deg(bz, bx)
    objs.append(make_bevel_box("yeti_beacon", (bx, by, bz), (0.060, 0.032, 0.086), mats["mat_secondary"], rot=(-3, 0, byaw), bevel=0.007))
    objs.append(make_bevel_box("yeti_beacon_led", (bx, by + 0.017, bz + 0.020), (0.034, 0.012, 0.018), mats["mat_emissive"], rot=(-3, 0, byaw), bevel=0.002))
    objs.append(make_tube("yeti_beacon_ant", [(bx + 0.018, by, bz + 0.044), (bx + 0.038, by - 0.010, bz + 0.155)], [0.006, 0.003], mats["mat_dark"], segs=6))

    # Back rescue pack (-Y, strictly outside vest)
    by_pk = fur_prof.back_y(1.08, 0.0) - 0.052
    objs.append(make_bevel_box("yeti_back_pouch", (0, by_pk, 1.08), (0.240, 0.082, 0.255), mats["mat_secondary"], bevel=0.016))
    objs.append(make_bevel_box("yeti_back_stripe", (0, by_pk - 0.042, 1.12), (0.180, 0.014, 0.034), mats["mat_white"], bevel=0.004))

    side_parts = []
    # Lower tactical cargo pouches cleanly outside vest (+34mm outside fur)
    px_y, pz_y = 0.138, 0.905
    py_y = fur_prof.front_y(pz_y, px_y) + 0.065
    side_parts.append(make_bevel_box("yeti_cargo_pouch", (px_y, py_y, pz_y), (0.092, 0.042, 0.102), mats["mat_secondary"], rot=(-2, 0, fur_prof.front_yaw_deg(pz_y, px_y)), bevel=0.009))
    side_parts.append(make_bevel_box("yeti_carabiner", (0.142, fur_prof.front_y(1.265, 0.142) + 0.030, 1.265), (0.026, 0.018, 0.042), mats["mat_metal"], rot=(-8, 0, -14), bevel=0.004))

    # Thick shaggy Yeti arms with chunky sculpted fur tufts on shoulders & forearms + clawed paws!
    side_parts.append(build_blended_deltoid("yeti_deltoid", mats["mat_white"], cx=0.252, cy=0.004, cz=1.300, radii=(0.118, 0.120, 0.098)))
    yeti_arm_rad = [(0.104, 0.106), (0.114, 0.116), (0.104, 0.106), (0.092, 0.094), (0.086, 0.088), (0.074, 0.076)]
    side_parts.append(make_tube("yeti_arm", STD_ARM_PTS, yeti_arm_rad, mats["mat_primary"], segs=12, power=2.2))
    # Chunky sculpted overlapping fur clumps along shoulder & elbow
    side_parts.append(make_fur_tuft("yeti_sh_tuft_1", (0.268,  0.045, 1.325), (0.315,  0.060, 1.210), 0.054, 0.062, mats["mat_white"], segs=8))
    side_parts.append(make_fur_tuft("yeti_sh_tuft_2", (0.274, -0.042, 1.320), (0.322, -0.056, 1.205), 0.054, 0.062, mats["mat_white"], segs=8))
    side_parts.append(make_fur_tuft("yeti_el_tuft",   (0.342, -0.022, 1.115), (0.375, -0.015, 1.005), 0.050, 0.058, mats["mat_white"], segs=8))
    for i in range(4):
        x, y, z = STD_ARM_PTS[i + 1]
        side_parts.append(make_fur_tuft(f"yeti_sleeve_shag_{i}",
            (x + 0.024, y + 0.083, z + 0.036), (x + 0.088, y + 0.074, z - 0.098),
            0.050, 0.049, mats["mat_white"], segs=6))
    side_parts.extend(build_stylized_hand(mats, STD_ARM_PTS[-1], STD_HAND_DIR, style="clawed", scale=1.05, mat_main="mat_primary", mat_cuff="mat_white", mat_detail="mat_dark"))

    objs.extend(mirror_list(side_parts))
    return objs


# =============================================================================
# 8. TOP_VIKING_ARMOR — Frost Viking Plate & Fur (Sculpted Fur Over Steel!)
# =============================================================================

def build_top_viking_armor(mats):
    objs = []
    objs.append(build_shared_neck_gaiter(mats, "mat_dark"))

    # Forged V-taper riveted steel breastplate
    prof = TorsoProfile([
        (0.720, 0.004, 0.204, 0.150, 2.9, 1.06, 1.00),
        (0.830, 0.008, 0.188, 0.140, 2.9, 1.08, 1.00),
        (0.990, 0.014, 0.208, 0.152, 3.0, 1.14, 1.00),
        (1.180, 0.020, 0.244, 0.168, 3.0, 1.16, 1.00),
        (1.300, 0.014, 0.256, 0.170, 2.9, 1.12, 1.00),
        (1.385, 0.006, 0.204, 0.138, 2.6, 1.04, 1.02),
        (1.430, 0.000, 0.122, 0.114, 2.4, 1.00, 1.02),
    ])
    objs.append(prof.build_loft("viking_breastplate", mats["mat_metal"], segs=16))

    # Sculpted gold pectoral trim cleanly offset outside breastplate (+10mm)
    objs.append(prof.build_curved_front_patch(
        "viking_pectoral_trim", 1.185, 1.222, arc_deg=86.0, offset=0.006, thickness=0.012,
        mat=mats["mat_accent"], segs=10
    ))

    # Wide Nordic leather waist belt (+12mm) + circular rune medallion buckle
    objs.append(prof.build_offset_band("viking_belt", 0.722, 0.808, 0.012, mats["mat_dark"], segs=16, steps=3))
    ybkl = prof.front_y(0.766, 0.0) + 0.024
    objs.append(make_cylinder("viking_buckle_rim", (0, ybkl, 0.766), 0.056, 0.024, mats["mat_accent"], segs=12, rot=(90, 0, 0), bevel=0.004))
    objs.append(make_cylinder("viking_buckle_core", (0, ybkl + 0.010, 0.766), 0.036, 0.014, mats["mat_emissive"], segs=10, rot=(90, 0, 0)))

    # HERO: Thick sculpted wolf-fur shoulder mantle sitting CLEANLY ON TOP of the steel plate (+18mm)!
    mantle_rings = [
        superellipse_ring((0, -0.004, 1.295), 0.286, 0.206, 18, 2.4, y_front_scale=1.12, y_back_scale=1.22),
        superellipse_ring((0, -0.004, 1.365), 0.264, 0.188, 18, 2.4, y_front_scale=1.08, y_back_scale=1.18),
        superellipse_ring((0, -0.002, 1.430), 0.168, 0.146, 18, 2.3, y_front_scale=1.04, y_back_scale=1.12),
        superellipse_ring((0,  0.000, 1.464), 0.124, 0.116, 18, 2.2),
    ]
    objs.append(make_loft("viking_fur_mantle", mantle_rings, mats["mat_secondary"]))
    # Layer the shearling around the shoulders. Keep the first row clear
    # of the central neck so it works with wide headgear and lower helmets.
    for row, (top, end, lift) in enumerate(((1.398, 1.251, 0.039), (1.323, 1.162, 0.025))):
        for i in range(14):
            angle = (i + row * 0.5) * (360.0 / 14)
            p0 = prof.surface_pt(top, angle, dr=lift)
            p1 = prof.surface_pt(end - 0.023 * (i % 3), angle + 9, dr=lift + 0.033)
            mat = mats["mat_secondary"] if (i + row) % 4 == 0 else mats["mat_white"]
            objs.append(make_fur_tuft(f"viking_mantle_lock_{row}_{i}", p0, p1, 0.050, 0.037, mat, segs=7))

    # Offset leather X-straps (cross-baldrics) hugging strictly OUTSIDE the breastplate (+16mm!)
    def make_baldric_pts(sign):
        # Front diagonal: shoulder -> center sternum -> opposite hip -> wrap back -> shoulder
        zs_f = [1.31, 1.22, 1.135, 1.00, 0.85]
        xs_f = [sign * 0.165, sign * 0.088, 0.0, -sign * 0.095, -sign * 0.172]
        front = [(x, prof.front_y(z, x) + 0.017, z) for x, z in zip(xs_f, zs_f)]
        zs_b = [0.85, 1.00, 1.135, 1.22, 1.31]
        xs_b = [-sign * 0.172, -sign * 0.095, 0.0, sign * 0.088, sign * 0.165]
        back = [(x, prof.back_y(z, x) - 0.017, z) for x, z in zip(xs_b, zs_b)]
        return front, back

    f1, b1 = make_baldric_pts(1)
    f2, b2 = make_baldric_pts(-1)
    objs.append(make_tube("viking_baldric_f1", f1, (0.026, 0.012), mats["mat_dark"], segs=8, power=3.2))
    objs.append(make_tube("viking_baldric_f2", f2, (0.026, 0.012), mats["mat_dark"], segs=8, power=3.2))
    objs.append(make_tube("viking_baldric_b1", b1, (0.026, 0.012), mats["mat_dark"], segs=8, power=3.2))
    objs.append(make_tube("viking_baldric_b2", b2, (0.026, 0.012), mats["mat_dark"], segs=8, power=3.2))

    # Raised central Norse rune buckle boss pinning the X-straps (+26mm outside chest!)
    ymed = prof.front_y(1.135, 0.0) + 0.026
    objs.append(make_cylinder("viking_chest_medallion", (0, ymed, 1.135), 0.054, 0.024, mats["mat_accent"], segs=12, rot=(84, 0, 0), bevel=0.004))
    objs.append(make_cylinder("viking_chest_rune", (0, ymed + 0.011, 1.135), 0.034, 0.014, mats["mat_emissive"], segs=8, rot=(84, 0, 0)))

    side_parts = []
    # Riveted metal shoulder pauldrons sitting cleanly below fur mantle
    side_parts.append(make_bevel_box("viking_pauldron", (0.284, 0.004, 1.242), (0.120, 0.152, 0.064), mats["mat_metal"], rot=(0, 32, 0), bevel=0.010))
    side_parts.append(make_sphere("viking_rivet_1", (0.304, 0.054, 1.256), 0.012, mats["mat_accent"], segs=6, rings_cnt=5))
    side_parts.append(make_sphere("viking_rivet_2", (0.304, -0.048, 1.256), 0.012, mats["mat_accent"], segs=6, rings_cnt=5))

    # Armored chainmail sleeves + riveted bracers + gauntlets (+12% heroic length)
    arm_rad = [(0.088, 0.090), (0.092, 0.094), (0.084, 0.086), (0.076, 0.078), (0.072, 0.074), (0.058, 0.060)]
    side_parts.append(make_tube("viking_arm", STD_ARM_PTS, arm_rad, mats["mat_secondary"], segs=12, power=2.4))
    side_parts.append(make_tube("viking_bracer", STD_ARM_PTS[3:6], [0.084, 0.082, 0.068], mats["mat_dark"], segs=10, power=2.9))
    side_parts.append(make_tube("viking_bracer_trim", STD_ARM_PTS[4:6], [0.085, 0.072], mats["mat_accent"], segs=10, power=2.9))
    side_parts.extend(build_stylized_hand(mats, STD_ARM_PTS[-1], STD_HAND_DIR, style="gauntlet", scale=1.05, mat_main="mat_dark", mat_cuff="mat_metal", mat_detail="mat_accent"))

    objs.extend(mirror_list(side_parts))
    return objs


# =============================================================================
# 9. TOP_SAMURAI_HAORI — Cyber-Samurai Haori (Layered Sode + Crisp Lapel)
# =============================================================================

def build_top_samurai_haori(mats):
    objs = []
    objs.append(build_shared_neck_gaiter(mats, "mat_dark"))

    # Draped techwear haori coat (cinched waist -> flared skirt hem)
    prof = TorsoProfile([
        (0.720, 0.002, 0.222, 0.164, 2.7, 1.06, 1.00),
        (0.815, 0.008, 0.194, 0.144, 2.6, 1.08, 1.00),
        (0.990, 0.014, 0.212, 0.154, 2.6, 1.12, 1.00),
        (1.180, 0.016, 0.236, 0.162, 2.6, 1.12, 1.00),
        (1.300, 0.012, 0.248, 0.162, 2.6, 1.10, 1.00),
        (1.380, 0.006, 0.198, 0.134, 2.5, 1.04, 1.02),
        (1.430, 0.000, 0.118, 0.110, 2.3, 1.00, 1.02),
    ])
    objs.append(prof.build_loft("samurai_haori", mats["mat_primary"], segs=18))

    # Wide structured crimson Obi waist sash (+11mm) + glowing tech buckle knot
    objs.append(prof.build_offset_band("samurai_obi", 0.742, 0.848, 0.011, mats["mat_accent"], segs=18, steps=3))
    yobi = prof.front_y(0.795, 0.0) + 0.022
    objs.append(make_bevel_box("samurai_obi_knot", (0, yobi, 0.795), (0.112, 0.032, 0.068), mats["mat_secondary"], bevel=0.008))
    objs.append(make_bevel_box("samurai_obi_led", (0, yobi + 0.017, 0.795), (0.068, 0.010, 0.018), mats["mat_emissive"], bevel=0.002))

    # Crisp non-clipping overlapping diagonal haori lapels (eri) hugging strictly outside (+14mm!)
    lap_zs = [1.415, 1.310, 1.180, 1.030, 0.880]
    lap_L_xs = [0.088, 0.092, 0.056, 0.005, -0.048]
    lap_R_xs = [-0.088, -0.092, -0.056, -0.005, 0.036]
    lapel_L = [(x, prof.front_y(z, x) + 0.015, z) for x, z in zip(lap_L_xs, lap_zs)]
    lapel_R = [(x, prof.front_y(z, x) + 0.013, z) for x, z in zip(lap_R_xs, lap_zs)]
    objs.append(make_tube("samurai_lapel_L", lapel_L, (0.028, 0.012), mats["mat_accent"], segs=8, power=3.2))
    objs.append(make_tube("samurai_lapel_R", lapel_R, (0.028, 0.012), mats["mat_accent"], segs=8, power=3.2))

    # Glowing Cyber Chest Rig Buckle strictly outside lapels (+26mm!)
    yrig = prof.front_y(1.135, 0.0) + 0.026
    objs.append(make_bevel_box("samurai_chest_rig", (0, yrig, 1.135), (0.122, 0.024, 0.062), mats["mat_secondary"], rot=(-2, 0, 0), bevel=0.006))
    objs.append(make_bevel_box("samurai_chest_led", (0, yrig + 0.013, 1.135), (0.080, 0.010, 0.016), mats["mat_emissive"], rot=(-2, 0, 0), bevel=0.002))

    for i, z in enumerate((1.198, 1.111, 1.024, 0.937)):
        objs.append(prof.build_curved_front_patch(f"samurai_lame_{i}", z, z + 0.081,
            arc_deg=82 - i * 4, offset=0.005, thickness=0.013,
            mat=mats["mat_dark"] if i % 2 == 0 else mats["mat_secondary"], segs=8))
        objs.append(prof.build_curved_front_patch(f"samurai_lame_binding_{i}", z, z + 0.012,
            arc_deg=82 - i * 4, offset=0.017, thickness=0.004, mat=mats["mat_metal"], segs=8))

    # Back cyber-katana spine mount (-Y)
    ybk = prof.back_y(1.16, 0.0) - 0.026
    objs.append(make_bevel_box("samurai_back_spine", (0, ybk, 1.16), (0.145, 0.044, 0.265), mats["mat_secondary"], bevel=0.009))
    objs.append(make_bevel_box("samurai_back_led", (0, ybk - 0.024, 1.16), (0.022, 0.012, 0.210), mats["mat_emissive"], bevel=0.002))

    side_parts = []
    # Glowing chest harness straps hugging strictly outside torso (+18mm)
    harness_pts = [
        (0.132, prof.back_y(1.31, 0.132) - 0.016, 1.31),
        (0.138, 0.000, 1.388),
        (0.126, prof.front_y(1.24, 0.126) + 0.018, 1.24),
        (0.056, prof.front_y(1.135, 0.056) + 0.024, 1.135),
    ]
    side_parts.append(make_tube("samurai_harness", harness_pts, (0.020, 0.010), mats["mat_dark"], segs=8, power=3.0))

    # HERO: Layered 3-Tier Beveled `Sode` Samurai Shoulder Plates with glowing magenta edges!
    for ti in range(3):
        tx = 0.292 + ti * 0.026
        tz = 1.368 - ti * 0.056
        rot_y = 24 + ti * 9
        side_parts.append(make_bevel_box(
            f"samurai_sode_{ti}", (tx, 0.004, tz),
            (0.118 - ti * 0.006, 0.172 - ti * 0.010, 0.034),
            mats["mat_secondary"], rot=(0, rot_y, 0), bevel=0.006
        ))
        side_parts.append(make_bevel_box(
            f"samurai_sode_led_{ti}", (tx + 0.054 - ti * 0.003, 0.004, tz - 0.010),
            (0.016, 0.166 - ti * 0.010, 0.012),
            mats["mat_emissive"], rot=(0, rot_y, 0), bevel=0.002
        ))

    # Wide haori upper sleeve tapering into armored cyber-kote forearm (+12% length)
    side_parts.append(build_blended_deltoid("samurai_deltoid", mats["mat_primary"], cx=0.228, cy=0.004, cz=1.294, radii=(0.094, 0.098, 0.080)))
    arm_rad = [(0.088, 0.090), (0.096, 0.098), (0.094, 0.098), (0.070, 0.072), (0.072, 0.074), (0.056, 0.058)]
    side_parts.append(make_tube("samurai_arm", STD_ARM_PTS, arm_rad, mats["mat_primary"], segs=12, power=2.5))
    side_parts.append(make_tube("samurai_kote", STD_ARM_PTS[3:6], [0.080, 0.078, 0.064], mats["mat_secondary"], segs=10, power=3.2))
    side_parts.append(make_bevel_box("samurai_kote_led", (0.398, 0.036, 0.968), (0.014, 0.092, 0.014), mats["mat_emissive"], rot=(-30, 18, -22), bevel=0.002))
    side_parts.extend(build_stylized_hand(mats, STD_ARM_PTS[-1], STD_HAND_DIR, style="cyber", scale=1.02, mat_main="mat_dark", mat_cuff="mat_accent", mat_detail="mat_metal"))

    objs.extend(mirror_list(side_parts))
    return objs


# =============================================================================
# 10. TOP_PUFFER_DOWN — Puffer Mascot Down (Plush Overlapping Down Chambers)
# =============================================================================

def build_top_puffer_down(mats):
    objs = []
    objs.append(build_shared_neck_gaiter(mats, "mat_secondary"))

    # Plush quilted down chambers with soft rounded transitions (intermediate rings per chamber!)
    # 5 overlapping pillowy baffles from Z=0.72 to Z=1.39
    baffle_bands = [
        (0.720, 0.840, 0.214, 0.162, 0.246, 0.190),  # baffle 1
        (0.840, 0.968, 0.220, 0.168, 0.256, 0.198),  # baffle 2
        (0.968, 1.100, 0.228, 0.174, 0.264, 0.204),  # baffle 3
        (1.100, 1.240, 0.236, 0.178, 0.272, 0.210),  # baffle 4 (chest)
        (1.240, 1.380, 0.224, 0.166, 0.264, 0.194),  # baffle 5 (shoulders)
    ]
    specs = []
    for idx, (z0, z1, rxmin, rymin, rxmax, rymax) in enumerate(baffle_bands):
        if idx == 0:
            specs.append((z0, 0.008, rxmin, rymin, 2.3, 1.10, 1.02))
        specs.append((z0 + (z1 - z0) * 0.26, 0.010, rxmax * 0.96, rymax * 0.96, 2.3, 1.10, 1.02))
        specs.append((z0 + (z1 - z0) * 0.52, 0.011, rxmax, rymax, 2.3, 1.10, 1.02))
        specs.append((z0 + (z1 - z0) * 0.78, 0.010, rxmax * 0.96, rymax * 0.96, 2.3, 1.10, 1.02))
        if idx < len(baffle_bands) - 1:
            specs.append((z1, 0.009, rxmin + 0.010, rymin + 0.008, 2.3, 1.10, 1.02))
        else:
            specs.append((1.382, 0.006, 0.202, 0.146, 2.3, 1.04, 1.04))
            specs.append((1.428, 0.000, 0.132, 0.122, 2.2, 1.00, 1.04))

    prof = TorsoProfile(specs)
    objs.append(prof.build_loft("puffer_torso", mats["mat_primary"], segs=18))

    # Crisp white color-blocked chest baffle band (+7mm outside baffle 4!)
    objs.append(make_front_mark("puffer_ember", prof, [(-0.220, 1.054), (-0.130, 1.142), (-0.071, 1.092), (-0.019, 1.207), (0.064, 1.083), (0.127, 1.133), (0.221, 1.061)], mats["mat_accent"], 0.029, 0.018))
    objs.append(make_front_mark("puffer_ember_core", prof, [(-0.220, 1.053), (-0.130, 1.124), (-0.070, 1.077), (-0.018, 1.171), (0.065, 1.069), (0.127, 1.118), (0.221, 1.060)], mats["mat_white"], 0.012, 0.023))

    # Wider high plush stand-up down collar wrapping neck cleanly
    objs.append(make_loft("puffer_collar", [
        superellipse_ring((0, 0.004, 1.365), 0.172, 0.158, 16, 2.2),
        superellipse_ring((0, 0.006, 1.430), 0.178, 0.166, 16, 2.2, y_back_scale=1.14),
        superellipse_ring((0, 0.004, 1.482), 0.142, 0.136, 16, 2.1, y_back_scale=1.10),
    ], mats["mat_secondary"]))

    # Chunky insulated front storm zipper placket strictly outside baffle peaks (+14mm!)
    zip_pts = prof.front_strip_pts(0.730, 1.410, x=0.0, offset=0.014, steps=12)
    objs.append(make_tube("puffer_placket", zip_pts, (0.024, 0.012), mats["mat_secondary"], segs=8, power=3.2))
    acc_pts = prof.front_strip_pts(0.745, 1.395, x=0.0, offset=0.024, steps=12)
    objs.append(make_tube("puffer_zip_accent", acc_pts, (0.009, 0.006), mats["mat_accent"], segs=6, power=3.0))
    ypull = prof.front_y(1.372, 0.0) + 0.032
    objs.append(make_bevel_box("puffer_zip_pull", (0, ypull, 1.372), (0.022, 0.016, 0.042), mats["mat_metal"], rot=(-12, 0, 0), bevel=0.004))

    # Puffer chest logo patch cleanly outside white baffle (+20mm!)
    bx, bz = 0.122, 1.174
    by = prof.front_y(bz, bx) + 0.020
    byaw = prof.front_yaw_deg(bz, bx)
    objs.append(make_bevel_box("puffer_badge", (bx, by, bz), (0.068, 0.018, 0.054), mats["mat_accent"], rot=(-2, 0, byaw), bevel=0.006))
    objs.append(make_bevel_box("puffer_badge_dot", (bx, by + 0.010, bz), (0.034, 0.010, 0.022), mats["mat_emissive"], rot=(-2, 0, byaw), bevel=0.003))

    side_parts = []
    # Smoothly blended puffy baffled sleeves (+12% heroic length)
    side_parts.append(build_blended_deltoid("puffer_deltoid", mats["mat_primary"], cx=0.242, cy=0.004, cz=1.298, radii=(0.124, 0.124, 0.104)))
    p0, p1, p2, p3, p4, p5 = [Vector(p) for p in STD_ARM_PTS]
    puf_arm_pts = [
        p0,
        p1,
        p1.lerp(p2, 0.50),
        p2,
        p2.lerp(p3, 0.50),
        p3,
        p3.lerp(p4, 0.50),
        p4,
        p4.lerp(p5, 0.55),
        p5,
    ]
    puf_arm_rad = [
        0.102,
        0.122,  # shoulder puff
        0.104,  # soft seam
        0.118,  # bicep puff
        0.098,  # elbow seam
        0.112,  # upper forearm puff
        0.092,  # seam
        0.102,  # lower forearm puff
        0.088,  # cuff puff
        0.064,
    ]
    side_parts.append(make_tube("puffer_arm", puf_arm_pts, puf_arm_rad, mats["mat_primary"], segs=12, power=2.2))
    side_parts.extend(build_stylized_hand(mats, p5, STD_HAND_DIR, style="mitten", scale=1.08, mat_main="mat_secondary", mat_cuff="mat_accent"))

    objs.extend(mirror_list(side_parts))
    return objs


# =============================================================================
# REGISTRY & EXPORT PIPELINE
# =============================================================================

TOP_BUILDERS = [
    ("top_alpine_shell",   build_top_alpine_shell),
    ("top_street_hoodie",  build_top_street_hoodie),
    ("top_dj_bomber",      build_top_dj_bomber),
    ("top_shark_parka",    build_top_shark_parka),
    ("top_cyber_mech",     build_top_cyber_mech),
    ("top_varsity_jacket", build_top_varsity_jacket),
    ("top_yeti_vest",      build_top_yeti_vest),
    ("top_viking_armor",   build_top_viking_armor),
    ("top_samurai_haori",  build_top_samurai_haori),
    ("top_puffer_down",    build_top_puffer_down),
]


def export_all_glbs(selected=None):
    os.makedirs(EXPORT_DIR, exist_ok=True)
    report = []

    for asset_name, builder_fn in TOP_BUILDERS:
        if selected and asset_name not in selected:
            continue
        clear_scene()
        mats = create_materials(TOP_PALETTES.get(asset_name))
        parts = builder_fn(mats)
        joined = apply_modifiers_and_join(parts, asset_name)

        bm = bmesh.new()
        bm.from_mesh(joined.data)
        bmesh.ops.triangulate(bm, faces=bm.faces)
        tri_count = len(bm.faces)
        xs = [v.co.x for v in bm.verts]
        ys = [v.co.y for v in bm.verts]
        zs = [v.co.z for v in bm.verts]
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
        mat_names = [m.name for m in joined.data.materials]
        report.append((asset_name, tri_count, size_kb))
        print(
            f"[EXPORT] {asset_name}.glb -> {tri_count} tris, {size_kb:.1f} KB | "
            f"Z:[{min(zs):.2f},{max(zs):.2f}] X:[{min(xs):.2f},{max(xs):.2f}] Y:[{min(ys):.2f},{max(ys):.2f}] | "
            f"mats={len(mat_names)}"
        )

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
        'AgX'
        if 'AgX' in [i.identifier for i in scene.view_settings.bl_rna.properties['view_transform'].enum_items]
        else 'Filmic'
    )
    scene.view_settings.exposure = -0.10

    world = bpy.data.worlds.new("StudioWorld")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    bg.inputs["Color"].default_value = (0.010, 0.020, 0.046, 1.0)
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


def add_camera(loc, target, lens=45.0):
    cdata = bpy.data.cameras.new("StudioCam")
    cdata.lens = lens
    cobj = bpy.data.objects.new("StudioCam", cdata)
    bpy.context.collection.objects.link(cobj)
    cobj.location = Vector(loc)
    direction = Vector(target) - Vector(loc)
    cobj.rotation_euler = direction.to_track_quat('-Z', 'Y').to_euler()
    bpy.context.scene.camera = cobj
    return cobj


def build_reference_mannequin(mat_mannequin):
    """
    Subtle dark-matte reference mannequin head + hip/upper-thigh plug (RENDER ONLY, NOT EXPORTED)
    to prove neck seam (Z=1.44-1.47) and waist hem overlap (Z=0.72 over Z=0.84 bottoms).
    """
    parts = []
    # Smooth featureless stylized mannequin head sitting on Z=1.46 neck pivot (all 16 segs!)
    head_rings = [
        superellipse_ring((0, 0.000, 1.460), 0.072, 0.076, 16, 2.2),
        superellipse_ring((0, 0.012, 1.525), 0.118, 0.128, 16, 2.3, y_front_scale=1.08),
        superellipse_ring((0, 0.008, 1.615), 0.128, 0.138, 16, 2.3),
        superellipse_ring((0, -0.004, 1.695), 0.104, 0.116, 16, 2.2),
        superellipse_ring((0, -0.008, 1.730), 0.048, 0.056, 16, 2.1),
    ]
    parts.append(make_loft("mannequin_head", head_rings, mat_mannequin))

    # Subtle neutral hip/waist plug (Z=0.58 to 0.82) showing zero-gap waist overlap
    hip_rings = [
        superellipse_ring((0, 0.000, 0.580), 0.175, 0.125, 16, 2.6),
        superellipse_ring((0, 0.002, 0.690), 0.186, 0.136, 16, 2.6),
        superellipse_ring((0, 0.002, 0.810), 0.180, 0.132, 16, 2.6),
    ]
    parts.append(make_loft("mannequin_hips", hip_rings, mat_mannequin))
    return parts


def render_tops_contact_sheet(out_path):
    """Render all 10 modular tops in a crisp 2x5 3/4 hero studio contact sheet."""
    clear_scene()
    scene = setup_studio_scene(1600, 900, samples=32)

    mat_mannequin = bpy.data.materials.new("MannequinRefMat")
    mat_mannequin.use_nodes = True
    m_bsdf = mat_mannequin.node_tree.nodes.get("Principled BSDF")
    m_bsdf.inputs["Base Color"].default_value = (0.045, 0.055, 0.075, 1.0)
    m_bsdf.inputs["Roughness"].default_value = 0.72
    m_bsdf.inputs["Metallic"].default_value = 0.08

    col_spacing = 1.14
    start_x = -col_spacing * 2.0
    row_z_offsets = [0.68, -0.74]

    for idx, (tname, tfn) in enumerate(TOP_BUILDERS):
        row = idx // 5
        col = idx % 5
        cx = start_x + col * col_spacing
        z_off = row_z_offsets[row]

        tmats = create_materials(TOP_PALETTES.get(tname))
        tparts = tfn(tmats)
        tobj = apply_modifiers_and_join(tparts, f"render_{tname}")
        tobj.location = Vector((cx, 0.0, z_off))
        tobj.rotation_euler = Euler((0, 0, math.radians(-24.0)), 'XYZ')

        mparts = build_reference_mannequin(mat_mannequin)
        mobj = apply_modifiers_and_join(mparts, f"mannequin_{idx}")
        mobj.location = Vector((cx, 0.0, z_off))
        mobj.rotation_euler = Euler((0, 0, math.radians(-24.0)), 'XYZ')

    # Dramatic 3-Point + Strong Rim Studio Lighting
    add_area_light("KeyLight",  (4.8,  6.2, 4.2), (0.0, 0.0, 1.1), energy=1550, size=3.8, color=(1.0, 0.96, 0.90))
    add_area_light("FillLight", (-5.5, 4.6, 2.2), (0.0, 0.0, 1.1), energy=380,  size=4.6, color=(0.66, 0.82, 1.0))
    add_area_light("RimLight",  (-0.6, -4.8, 3.8), (0.0, 0.0, 1.1), energy=1900, size=5.5, color=(0.38, 0.80, 1.0))
    add_area_light("LowBounce", (0.0,  4.0, -1.8), (0.0, 0.0, 0.5), energy=220,  size=5.0, color=(0.55, 0.68, 0.92))

    add_camera((0.0, 7.60, 1.14), (0.0, 0.0, 1.10), lens=44.0)

    scene.render.filepath = out_path
    bpy.ops.render.render(write_still=True)
    print(f"[RENDER] Saved tops 2x5 studio contact sheet -> {out_path}")


# =============================================================================
# CLI ENTRYPOINT
# =============================================================================

def main():
    argv = sys.argv
    if "--" in argv:
        argv = argv[argv.index("--") + 1:]
    else:
        argv = []

    parser = argparse.ArgumentParser(description="Build Apex Drop 10 Modular Tops GLBs & Studio Sheet")
    parser.add_argument("--version", default="v2", help="Render version suffix (e.g. v1, v2)")
    parser.add_argument("--critic-dir", default=DEFAULT_CRITIC_DIR, help="Output directory for critic contact sheet")
    parser.add_argument("--skip-export", action="store_true", help="Skip GLB export")
    parser.add_argument("--skip-render", action="store_true", help="Skip studio contact sheet render")
    parser.add_argument("--asset", action="append", choices=[key for key, _ in TOP_BUILDERS])
    args = parser.parse_args(argv)

    if not args.skip_export:
        export_all_glbs(args.asset)

    if not args.skip_render:
        os.makedirs(args.critic_dir, exist_ok=True)
        out_path = os.path.join(args.critic_dir, f"tops_10_{args.version}.png")
        render_tops_contact_sheet(out_path)


if __name__ == "__main__":
    main()
