#!/usr/bin/env python3
"""
APEX DROP — Blender 4.0.2 Procedural Vehicle Sculptor & Studio Contact Sheet Renderer (v2)
Generates 4 stylized AAA-indie quality .glb vehicles (< 200 KB each):
  - public/assets/vehicles/board.glb     (Cambered twin-tip freestyle snowboard)
  - public/assets/vehicles/ski.glb       (Pair of cambered twin-tip freestyle skis)
  - public/assets/vehicles/bike.glb      (Full-suspension downhill MTB)
  - public/assets/vehicles/wingsuit.glb  (Aerodynamic rocket wingsuit rig)

All assets:
  - Face +Y in Blender -> -Z in glTF/Three.js (export_yup=True)
  - Grounded at Z = 0 (Y = 0 in Three.js) for board/ski/bike; wingsuit centered at Z = 1.05
  - Use standardized material names:
      mat_primary, mat_secondary, mat_accent, mat_dark, mat_emissive, mat_metal, mat_white
  - Smooth shading with crisp bevels/auto-smooth, < 200 KB per .glb

Usage:
  blender --background --python tools/blender/build_vehicles.py -- [--render-out path/to/contact.png] [--samples 64]
"""

import bpy
import bmesh
import math
import os
import sys
import subprocess
from mathutils import Vector, Matrix, Euler


# ---------------------------------------------------------------------------
# CLI Argument Parsing
# ---------------------------------------------------------------------------
def parse_args():
    argv = sys.argv
    if "--" in argv:
        argv = argv[argv.index("--") + 1:]
    else:
        argv = []

    repo_root = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
    out_dir = os.path.join(repo_root, "public", "assets", "vehicles")
    render_out = None
    samples = 64
    skip_render = False

    i = 0
    while i < len(argv):
        if argv[i] == "--out-dir" and i + 1 < len(argv):
            out_dir = argv[i + 1]
            i += 2
        elif argv[i] == "--render-out" and i + 1 < len(argv):
            render_out = argv[i + 1]
            i += 2
        elif argv[i] == "--samples" and i + 1 < len(argv):
            samples = int(argv[i + 1])
            i += 2
        elif argv[i] == "--skip-render":
            skip_render = True
            i += 1
        else:
            i += 1

    return out_dir, render_out, samples, skip_render


# ---------------------------------------------------------------------------
# Scene & Material Utilities
# ---------------------------------------------------------------------------
def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


# Paint, chassis and trim for each vehicle. Colors are specified in sRGB.
VEHICLE_LIVERIES = {
    "board": ("#12356a", "#14bfc7", "#f47728"),
    "ski": ("#eae7dc", "#243447", "#ec5633"),
    "bike": ("#008a8d", "#24373b", "#ed692c"),
    "wingsuit": ("#139fa2", "#273442", "#ec7046"),
}


def linear_rgba(hex_color):
    rgb = [int(hex_color[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return (*(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in rgb), 1.0)


def create_standard_materials(vehicle):
    """Build a shared slot layout with the vehicle's own paint and surface finishes."""
    specs = {
        "mat_primary": {
            "color": (0.85, 0.08, 0.06, 1.0),   # Deep Glossy Alpine Red Lacquer
            "metallic": 0.14,
            "roughness": 0.18,
            "coat": 0.85,
            "coat_roughness": 0.06,
        },
        "mat_secondary": {
            "color": (0.04, 0.075, 0.15, 1.0),  # Deep Midnight Carbon Navy
            "metallic": 0.24,
            "roughness": 0.28,
            "coat": 0.45,
            "coat_roughness": 0.10,
        },
        "mat_accent": {
            "color": (0.0, 0.78, 0.96, 1.0),    # Vivid Anodized Electric Cyan
            "metallic": 0.35,
            "roughness": 0.18,
            "coat": 0.60,
            "coat_roughness": 0.08,
        },
        "mat_dark": {
            "color": (0.035, 0.042, 0.055, 1.0), # Matte Tire Rubber / Ripstop / Carbon
            "metallic": 0.06,
            "roughness": 0.58,
            "coat": 0.0,
            "coat_roughness": 0.2,
        },
        "mat_emissive": {
            "color": (0.10, 0.94, 1.0, 1.0),    # Glowing Afterburner / LED Cyan
            "metallic": 0.0,
            "roughness": 0.12,
            "coat": 0.0,
            "emission": (0.10, 0.94, 1.0, 1.0),
            "emission_strength": 7.0,
        },
        "mat_metal": {
            "color": (0.82, 0.86, 0.90, 1.0),   # Brushed Chrome / Stainless Steel Edges
            "metallic": 0.96,
            "roughness": 0.15,
            "coat": 0.15,
            "coat_roughness": 0.08,
        },
        "mat_white": {
            "color": (0.94, 0.96, 0.99, 1.0),   # Crisp Glossy Alpine White
            "metallic": 0.04,
            "roughness": 0.20,
            "coat": 0.75,
            "coat_roughness": 0.08,
        },
    }

    for slot, color in zip(("mat_primary", "mat_secondary", "mat_accent"), VEHICLE_LIVERIES[vehicle]):
        specs[slot]["color"] = linear_rgba(color)
    if vehicle == "wingsuit":
        for slot in ("mat_primary", "mat_secondary", "mat_accent", "mat_white"):
            specs[slot].update(roughness=0.68, metallic=0.02, coat=0.0)

    mats = {}
    for name, s in specs.items():
        mat = bpy.data.materials.new(name=name)
        mat.use_nodes = True
        bsdf = mat.node_tree.nodes.get("Principled BSDF")
        bsdf.inputs["Base Color"].default_value = s["color"]
        bsdf.inputs["Metallic"].default_value = s["metallic"]
        bsdf.inputs["Roughness"].default_value = s["roughness"]
        if "Coat Weight" in bsdf.inputs:
            bsdf.inputs["Coat Weight"].default_value = s.get("coat", 0.0)
            bsdf.inputs["Coat Roughness"].default_value = s.get("coat_roughness", 0.10)
        if "emission" in s:
            bsdf.inputs["Emission Color"].default_value = s["emission"]
            bsdf.inputs["Emission Strength"].default_value = s["emission_strength"]
        mats[name] = mat
    return mats


def finalize_mesh(mesh, auto_smooth_deg=35.0):
    mesh.polygons.foreach_set("use_smooth", [True] * len(mesh.polygons))
    if hasattr(mesh, "set_sharp_from_angle"):
        mesh.set_sharp_from_angle(angle=math.radians(auto_smooth_deg))
    else:
        mesh.use_auto_smooth = True
        mesh.auto_smooth_angle = math.radians(auto_smooth_deg)
    mesh.update()


def new_obj_from_bmesh(name, bm, mat, collection, auto_smooth_deg=35.0):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    if mat is not None:
        mesh.materials.append(mat)
    finalize_mesh(mesh, auto_smooth_deg)
    obj = bpy.data.objects.new(name, mesh)
    collection.objects.link(obj)
    return obj


def add_box(bm, size, center=(0, 0, 0), rot=(0, 0, 0)):
    """Lightweight 8-vert box (zero bevel bloat for tiny details / tire lugs)."""
    mat = (
        Matrix.Translation(Vector(center))
        @ Euler(rot, "XYZ").to_matrix().to_4x4()
        @ Matrix.Diagonal((size[0], size[1], size[2], 1.0))
    )
    res = bmesh.ops.create_cube(bm, size=1.0, matrix=mat)
    return res["verts"]


def add_tapered_lug(bm, size_bot, size_top, height, center, rot=(0, 0, 0)):
    """Clean 8-vert trapezoidal DH tire lug (ultra-lightweight & authentic Maxxis-style tread)."""
    xf = Matrix.Translation(Vector(center)) @ Euler(rot, "XYZ").to_matrix().to_4x4()
    bx, by = size_bot[0] * 0.5, size_bot[1] * 0.5
    tx, ty = size_top[0] * 0.5, size_top[1] * 0.5
    hz = height * 0.5
    coords = [
        (-bx, -by, -hz), (bx, -by, -hz), (bx, by, -hz), (-bx, by, -hz),
        (-tx, -ty, hz), (tx, -ty, hz), (tx, ty, hz), (-tx, ty, hz),
    ]
    vs = [bm.verts.new(xf @ Vector(c)) for c in coords]
    bm.faces.new((vs[0], vs[3], vs[2], vs[1]))
    bm.faces.new((vs[4], vs[5], vs[6], vs[7]))
    bm.faces.new((vs[0], vs[1], vs[5], vs[4]))
    bm.faces.new((vs[1], vs[2], vs[6], vs[5]))
    bm.faces.new((vs[2], vs[3], vs[7], vs[6]))
    bm.faces.new((vs[3], vs[0], vs[4], vs[7]))


def add_bevel_box(bm, size, center=(0, 0, 0), rot=(0, 0, 0), bevel_width=0.004, segments=1):
    mat = (
        Matrix.Translation(Vector(center))
        @ Euler(rot, "XYZ").to_matrix().to_4x4()
        @ Matrix.Diagonal((size[0], size[1], size[2], 1.0))
    )
    res = bmesh.ops.create_cube(bm, size=1.0, matrix=mat)
    verts = res["verts"]
    edges = list({e for v in verts for e in v.link_edges})
    if bevel_width > 0:
        bmesh.ops.bevel(
            bm,
            geom=edges,
            offset=bevel_width,
            segments=segments,
            profile=0.5,
            affect="EDGES",
            clamp_overlap=True,
        )
    return verts


def add_tube(bm, p0, p1, r0, r1=None, segs=10, cap=True):
    """Create a tapered cylinder/tube between p0 and p1 in an existing bmesh."""
    if r1 is None:
        r1 = r0
    p0 = Vector(p0)
    p1 = Vector(p1)
    axis = p1 - p0
    length = axis.length
    if length < 1e-6:
        return
    z_dir = axis.normalized()
    up = Vector((0, 0, 1)) if abs(z_dir.z) < 0.95 else Vector((1, 0, 0))
    x_dir = up.cross(z_dir).normalized()
    y_dir = z_dir.cross(x_dir).normalized()

    ring0 = []
    ring1 = []
    for i in range(segs):
        a = 2.0 * math.pi * i / segs
        ca, sa = math.cos(a), math.sin(a)
        radial = x_dir * ca + y_dir * sa
        ring0.append(bm.verts.new(p0 + radial * r0))
        ring1.append(bm.verts.new(p1 + radial * r1))

    for i in range(segs):
        ni = (i + 1) % segs
        bm.faces.new((ring0[i], ring0[ni], ring1[ni], ring1[i]))

    if cap:
        bm.faces.new(list(reversed(ring0)))
        bm.faces.new(ring1)


def add_polyline_tube(bm, points, radii, segs=8, cap=True, oval_ratio=1.0):
    """Sweep a circular or oval cross-section along a 3D polyline."""
    pts = [Vector(p) for p in points]
    n = len(pts)
    if isinstance(radii, (int, float)):
        radii = [radii] * n

    rings = []
    prev_x = None
    for idx in range(n):
        if idx == 0:
            tangent = (pts[1] - pts[0]).normalized()
        elif idx == n - 1:
            tangent = (pts[-1] - pts[-2]).normalized()
        else:
            t1 = (pts[idx] - pts[idx - 1]).normalized()
            t2 = (pts[idx + 1] - pts[idx]).normalized()
            tangent = (t1 + t2)
            tangent = tangent.normalized() if tangent.length > 1e-6 else t1

        if prev_x is None:
            ref = Vector((1, 0, 0)) if abs(tangent.x) < 0.9 else Vector((0, 0, 1))
            x_dir = ref.cross(tangent).normalized()
        else:
            x_dir = (prev_x - tangent * prev_x.dot(tangent))
            x_dir = x_dir.normalized() if x_dir.length > 1e-6 else Vector((1, 0, 0))
        y_dir = tangent.cross(x_dir).normalized()
        prev_x = x_dir

        r = radii[idx]
        ring = []
        for s in range(segs):
            a = 2.0 * math.pi * s / segs
            v = pts[idx] + x_dir * (math.cos(a) * r) + y_dir * (math.sin(a) * r * oval_ratio)
            ring.append(bm.verts.new(v))
        rings.append(ring)

    for idx in range(n - 1):
        r0, r1 = rings[idx], rings[idx + 1]
        for s in range(segs):
            ns = (s + 1) % segs
            bm.faces.new((r0[s], r0[ns], r1[ns], r1[s]))

    if cap:
        bm.faces.new(list(reversed(rings[0])))
        bm.faces.new(rings[-1])


def add_torus(bm, center, axis, major_r, minor_r, major_segs=24, minor_segs=8):
    """Create a clean torus oriented around `axis`."""
    center = Vector(center)
    z_dir = Vector(axis).normalized()
    ref = Vector((0, 0, 1)) if abs(z_dir.z) < 0.95 else Vector((1, 0, 0))
    x_dir = ref.cross(z_dir).normalized()
    y_dir = z_dir.cross(x_dir).normalized()

    rings = []
    for i in range(major_segs):
        theta = 2.0 * math.pi * i / major_segs
        ct, st = math.cos(theta), math.sin(theta)
        radial = x_dir * ct + y_dir * st
        c_pt = center + radial * major_r
        ring = []
        for j in range(minor_segs):
            phi = 2.0 * math.pi * j / minor_segs
            cp, sp = math.cos(phi), math.sin(phi)
            pt = c_pt + radial * (cp * minor_r) + z_dir * (sp * minor_r)
            ring.append(bm.verts.new(pt))
        rings.append(ring)

    for i in range(major_segs):
        ni = (i + 1) % major_segs
        for j in range(minor_segs):
            nj = (j + 1) % minor_segs
            bm.faces.new((rings[i][j], rings[ni][j], rings[ni][nj], rings[i][nj]))


def join_collection_to_single_object(collection, name, ground_to_zero=True, target_center_z=None):
    """Join all mesh objects in `collection` into one clean multi-material object and align Z."""
    objs = [o for o in collection.objects if o.type == "MESH"]
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    if len(objs) > 1:
        bpy.ops.object.join()
    merged = bpy.context.view_layer.objects.active
    merged.name = name
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

    zs = [v.co.z for v in merged.data.vertices]
    min_z, max_z = min(zs), max(zs)
    dz = 0.0
    if ground_to_zero:
        dz = -min_z
    elif target_center_z is not None:
        dz = target_center_z - 0.5 * (min_z + max_z)

    if abs(dz) > 1e-6:
        for v in merged.data.vertices:
            v.co.z += dz
        merged.data.update()

    finalize_mesh(merged.data, auto_smooth_deg=35.0)
    return merged


def report_bounds(obj):
    xs = [v.co.x for v in obj.data.vertices]
    ys = [v.co.y for v in obj.data.vertices]
    zs = [v.co.z for v in obj.data.vertices]
    print(
        f"  [{obj.name}] verts={len(obj.data.vertices)} tris={sum(len(p.vertices)-2 for p in obj.data.polygons)} "
        f"X:[{min(xs):.3f},{max(xs):.3f}] ({max(xs)-min(xs):.3f}m) "
        f"Y:[{min(ys):.3f},{max(ys):.3f}] ({max(ys)-min(ys):.3f}m) "
        f"Z:[{min(zs):.3f},{max(zs):.3f}] ({max(zs)-min(zs):.3f}m)"
    )


# ---------------------------------------------------------------------------
# 1. SNOWBOARD (board.glb) — v2 Upgraded Bindings, Duck Stance & Steel Edges
# ---------------------------------------------------------------------------
def board_profile_z(y, half_len=0.875, contact_y=0.56, camber=0.012, kick_h=0.095):
    ay = abs(y)
    if ay <= contact_y:
        u = ay / contact_y
        return camber * (1.0 - u * u)
    else:
        u = min(1.0, (ay - contact_y) / (half_len - contact_y))
        return kick_h * (u ** 2.1)


def board_half_width(y, half_len=0.875, contact_y=0.56, max_hw=0.170, waist_hw=0.136):
    ay = abs(y)
    if ay <= contact_y:
        u = ay / contact_y
        return waist_hw + (max_hw - waist_hw) * (u * u)
    else:
        u = min(1.0, (ay - contact_y) / (half_len - contact_y))
        return max(0.010, max_hw * ((1.0 - u ** 2.55) ** 0.44))


def board_thickness(y, half_len=0.875, contact_y=0.56):
    ay = abs(y)
    if ay <= contact_y:
        return 0.016 - 0.002 * (ay / contact_y)
    u = min(1.0, (ay - contact_y) / (half_len - contact_y))
    return 0.014 - 0.006 * u


def build_board(mats, col):
    half_len = 0.875
    n_y = 42
    ys = [-half_len + (2.0 * half_len) * i / (n_y - 1) for i in range(n_y)]

    deck_mats = [
        mats["mat_primary"],    # 0
        mats["mat_dark"],       # 1
        mats["mat_metal"],      # 2
        mats["mat_accent"],     # 3
        mats["mat_secondary"],  # 4
        mats["mat_white"],      # 5
        mats["mat_emissive"],   # 6
    ]

    bm = bmesh.new()
    rings = []
    # 10-point cross-section with a prominent gleaming steel perimeter bevel!
    for y in ys:
        z0 = board_profile_z(y)
        hw = board_half_width(y)
        th = board_thickness(y)
        edge_w = min(0.008, hw * 0.25)
        bev_w = min(0.013, hw * 0.35)
        pts_xz = [
            (-hw + edge_w, z0),
            (-hw - 0.002, z0 + 0.0005),
            (-hw - 0.003, z0 + 0.0052),      # Prominent metallic steel edge catching rim light!
            (-hw + 0.001, z0 + th - 0.0028),
            (-hw + bev_w, z0 + th + 0.0016),
            (hw - bev_w, z0 + th + 0.0016),
            (hw - 0.001, z0 + th - 0.0028),
            (hw + 0.003, z0 + 0.0052),       # Prominent metallic steel edge
            (hw + 0.002, z0 + 0.0005),
            (hw - edge_w, z0),
        ]
        rings.append([bm.verts.new((x, y, z)) for (x, z) in pts_xz])

    seg_mat = [2, 2, 3, 0, 0, 0, 3, 2, 2, 1]
    for i in range(n_y - 1):
        r0, r1 = rings[i], rings[i + 1]
        for s in range(10):
            ns = (s + 1) % 10
            f = bm.faces.new((r0[s], r0[ns], r1[ns], r1[s]))
            f.material_index = seg_mat[s]

    bm.faces.new(list(reversed(rings[0]))).material_index = 2
    bm.faces.new(rings[-1]).material_index = 2

    def add_topsheet_strip(y_start, y_end, x0_s, x1_s, x0_e, x1_e, mat_idx, lift=0.0018, steps=8):
        prev_l = prev_r = None
        for k in range(steps + 1):
            t = k / steps
            y = y_start + (y_end - y_start) * t
            z = board_profile_z(y) + board_thickness(y) + 0.0016 + lift
            hw = board_half_width(y) - 0.014
            xl = hw * (x0_s + (x0_e - x0_s) * t)
            xr = hw * (x1_s + (x1_e - x1_s) * t)
            vl = bm.verts.new((xl, y, z))
            vr = bm.verts.new((xr, y, z))
            if prev_l is not None:
                f = bm.faces.new((prev_l, prev_r, vr, vl))
                f.material_index = mat_idx
            prev_l, prev_r = vl, vr

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    # The wide turquoise slash ties the bindings together, with orange kick graphics at both ends.
    add_topsheet_strip(-0.74, 0.74, -0.88, -0.10, 0.10, 0.88, mat_idx=4, steps=24)
    add_topsheet_strip(-0.62, 0.61, -0.21, -0.05, 0.76, 0.92, mat_idx=5, lift=0.0030, steps=22)
    add_topsheet_strip(-0.78, -0.45, -0.91, 0.92, -0.90, -0.40, mat_idx=3, lift=0.0038, steps=12)
    add_topsheet_strip(0.48, 0.78, 0.31, 0.92, -0.89, 0.89, mat_idx=3, lift=0.0038, steps=12)

    mesh = bpy.data.meshes.new("BoardDeck")
    bm.to_mesh(mesh)
    bm.free()
    for m in deck_mats:
        mesh.materials.append(m)
    finalize_mesh(mesh, 38.0)
    col.objects.link(bpy.data.objects.new("BoardDeck", mesh))

    # Sculpted Freestyle Snowboard Bindings — Authentic +15 / -15 Duck Stance!
    def build_binding(y_pos, yaw_deg, tag):
        z_base = board_profile_z(y_pos) + board_thickness(y_pos) + 0.002
        rot_z = math.radians(yaw_deg)
        xf = Matrix.Translation((0.0, y_pos, z_base)) @ Matrix.Rotation(rot_z, 4, "Z")

        # Contoured baseplate + EVA footbed + gas pedal + padded asymmetric straps (mat_dark)
        bm_dark = bmesh.new()
        add_bevel_box(bm_dark, (0.245, 0.134, 0.018), (0.0, 0.0, 0.009), bevel_width=0.004, segments=1)
        for sy in (-0.066, 0.066):
            add_bevel_box(bm_dark, (0.20, 0.016, 0.044), (-0.005, sy, 0.025), bevel_width=0.003, segments=1)
        # Toe gas-pedal ramp
        add_bevel_box(bm_dark, (0.068, 0.118, 0.015), (0.112, 0.0, 0.016), rot=(0, -0.18, 0), bevel_width=0.003)

        # Ergonomically contoured, hourglass-padded ankle strap (nested cleanly between sidewalls!)
        ankle_pts = []
        for k in range(11):
            t = k / 10.0
            a = -0.05 + (math.pi + 0.10) * t
            py = math.cos(a) * 0.068
            pz = 0.036 + math.sin(a) * 0.082
            px = 0.010 + 0.022 * math.sin(math.pi * t)
            ankle_pts.append((px, py, pz))
        # Wider over instep, tapered near sidewalls
        ankle_r = [0.010, 0.014, 0.019, 0.024, 0.027, 0.028, 0.027, 0.024, 0.019, 0.014, 0.010]
        add_polyline_tube(bm_dark, ankle_pts, ankle_r, segs=8, oval_ratio=0.45)

        # Contoured cap toe strap
        toe_pts = []
        for k in range(9):
            t = k / 8.0
            a = -0.05 + (math.pi + 0.10) * t
            py = math.cos(a) * 0.062
            pz = 0.024 + math.sin(a) * 0.048
            px = 0.092 + 0.016 * math.sin(math.pi * t)
            toe_pts.append((px, py, pz))
        add_polyline_tube(bm_dark, toe_pts, [0.009, 0.012, 0.015, 0.017, 0.018, 0.017, 0.015, 0.012, 0.009], segs=8, oval_ratio=0.48)

        # Inner highback EVA cushion pad (seated snugly inside curved highback)
        add_bevel_box(bm_dark, (0.014, 0.092, 0.125), (-0.088, 0.0, 0.122), rot=(0, 0.22, 0), bevel_width=0.004)

        bmesh.ops.transform(bm_dark, matrix=xf, verts=bm_dark.verts)
        new_obj_from_bmesh(f"BindDark_{tag}", bm_dark, mats["mat_dark"], col)

        # Brushed Aluminum Heelcup + Chrome Ratchet Buckles + Mounting Disc (mat_metal)
        bm_met = bmesh.new()
        hc_pts = []
        for k in range(11):
            t = k / 10.0
            a = -math.pi * 0.50 + math.pi * 1.00 * t
            px = -0.045 - math.cos(a) * 0.072
            py = math.sin(a) * 0.068
            pz = 0.042 + 0.014 * math.cos(a)
            hc_pts.append((px, py, pz))
        add_polyline_tube(bm_met, hc_pts, 0.010, segs=8)
        # Anodized ratchet buckles + release levers on both straps
        add_bevel_box(bm_met, (0.032, 0.020, 0.016), (0.020, 0.060, 0.078), rot=(0.45, 0, 0), bevel_width=0.002)
        add_bevel_box(bm_met, (0.026, 0.016, 0.014), (0.098, 0.054, 0.052), rot=(0.45, 0, 0), bevel_width=0.002)
        # Forward-lean adjuster block on back of highback
        add_bevel_box(bm_met, (0.018, 0.030, 0.028), (-0.106, 0.0, 0.088), rot=(0, 0.22, 0), bevel_width=0.003)
        # Center mounting disc ring
        add_torus(bm_met, (0.0, 0.0, 0.019), (0, 0, 1), 0.036, 0.004, major_segs=14, minor_segs=5)
        bmesh.ops.transform(bm_met, matrix=xf, verts=bm_met.verts)
        new_obj_from_bmesh(f"BindMetal_{tag}", bm_met, mats["mat_metal"], col)

        # Cupped Ergonomic Highback SEATED DIRECTLY INSIDE HEELCUP with 12° Forward Lean!
        # Built with 2 curved sculpted side rails + cupped top arch (creating a real weight-relief cutout!)
        bm_hb = bmesh.new()
        def hb_pt(tr, tc):
            # tr in 0..1 (bottom seated at z=0.036 inside heelcup -> top at z=0.205)
            # tc in -1..1 (wraps strongly around calf!)
            z = 0.036 + tr * 0.168
            # 12 deg forward lean (+X toward toes!)
            lean_x = -0.114 + tr * 0.042
            w = 0.072 * (1.0 - 0.14 * (tr ** 1.8))
            cup_depth = 0.054 * (1.0 - 0.12 * tr)
            ang = tc * 1.25
            px = lean_x + (1.0 - math.cos(ang)) * cup_depth
            py = math.sin(ang) * w
            return Vector((px, py, z))

        # Left & right sculpted curved ribs + bottom & top cupped bridges (leaving a crisp center cutout!)
        def add_hb_patch(tr0, tr1, tc0, tc1, nr=4, nc=4):
            grid = []
            for r in range(nr + 1):
                tr = tr0 + (tr1 - tr0) * (r / nr)
                row = []
                for c in range(nc + 1):
                    tc = tc0 + (tc1 - tc0) * (c / nc)
                    row.append(bm_hb.verts.new(hb_pt(tr, tc)))
                grid.append(row)
            for r in range(nr):
                for c in range(nc):
                    bm_hb.faces.new((grid[r][c], grid[r][c + 1], grid[r + 1][c + 1], grid[r + 1][c]))

        add_hb_patch(0.0, 0.28, -1.0, 1.0, nr=3, nc=8)    # Lower solid heel cup integration
        add_hb_patch(0.72, 1.0, -0.92, 0.92, nr=3, nc=8)  # Upper cupped calf arch
        add_hb_patch(0.28, 0.72, -1.0, -0.35, nr=4, nc=3) # Left sculpted pillar
        add_hb_patch(0.28, 0.72, 0.35, 1.0, nr=4, nc=3)   # Right sculpted pillar

        bmesh.ops.solidify(bm_hb, geom=bm_hb.faces[:], thickness=0.011)
        bmesh.ops.transform(bm_hb, matrix=xf, verts=bm_hb.verts)
        new_obj_from_bmesh(f"BindHighback_{tag}", bm_hb, mats["mat_primary"], col)

        # Anodized cyan strap spines & highback top rim accent (mat_accent)
        bm_acc = bmesh.new()
        add_polyline_tube(bm_acc, ankle_pts[1:10], 0.007, segs=6)
        add_polyline_tube(bm_acc, toe_pts[1:8], 0.005, segs=6)
        # Top curved accent lip on highback
        lip_pts = [hb_pt(0.98, -0.82 + 1.64 * k / 6.0) for k in range(7)]
        add_polyline_tube(bm_acc, lip_pts, 0.0065, segs=6)
        bmesh.ops.transform(bm_acc, matrix=xf, verts=bm_acc.verts)
        new_obj_from_bmesh(f"BindAccent_{tag}", bm_acc, mats["mat_accent"], col)

    # Authentic freestyle duck stance (+15° front, -15° rear)
    build_binding(0.27, 15.0, "Front")
    build_binding(-0.27, -15.0, "Rear")

    return join_collection_to_single_object(col, "Vehicle_Board", ground_to_zero=True)


# ---------------------------------------------------------------------------
# 2. TWIN-TIP FREESTYLE SKIS (ski.glb) — v2 Steel Edges & Dual-Wire Ski Brakes
# ---------------------------------------------------------------------------
def ski_profile_z(y, half_len=0.86, contact_y=0.54, camber=0.011):
    ay = abs(y)
    if ay <= contact_y:
        u = ay / contact_y
        return camber * (1.0 - u * u)
    else:
        kick = 0.112 if y > 0 else 0.088
        u = min(1.0, (ay - contact_y) / (half_len - contact_y))
        return kick * (u ** 2.10)


def ski_half_width(y, half_len=0.86, contact_y=0.54):
    ay = abs(y)
    tip_hw = 0.060 if y >= 0 else 0.056
    waist_hw = 0.044
    if ay <= contact_y:
        u = ay / contact_y
        return waist_hw + (tip_hw - waist_hw) * (u * u)
    else:
        u = min(1.0, (ay - contact_y) / (half_len - contact_y))
        return max(0.007, tip_hw * ((1.0 - u ** 2.60) ** 0.43))


def ski_thickness(y, half_len=0.86, contact_y=0.54):
    ay = abs(y)
    if ay <= contact_y:
        return 0.0155 - 0.004 * (ay / contact_y)
    u = min(1.0, (ay - contact_y) / (half_len - contact_y))
    return 0.0115 - 0.005 * u


def build_skis(mats, col):
    ski_mats = [
        mats["mat_primary"],
        mats["mat_dark"],
        mats["mat_metal"],
        mats["mat_accent"],
        mats["mat_secondary"],
        mats["mat_white"],
        mats["mat_emissive"],
    ]

    for sx in (-0.19, 0.19):
        tag = "L" if sx < 0 else "R"
        half_len = 0.86
        n_y = 40
        ys = [-half_len + (2.0 * half_len) * i / (n_y - 1) for i in range(n_y)]

        bm = bmesh.new()
        rings = []
        for y in ys:
            z0 = ski_profile_z(y)
            hw = ski_half_width(y)
            th = ski_thickness(y)
            edge_w = min(0.005, hw * 0.25)
            bev_w = min(0.0075, hw * 0.35)
            # Prominent gleaming brushed-steel edge bevel around base perimeter!
            pts_xz = [
                (sx - hw + edge_w, z0),
                (sx - hw - 0.0018, z0 + 0.0004),
                (sx - hw - 0.0024, z0 + 0.0048),  # Gleaming steel edge!
                (sx - hw + 0.001, z0 + th - 0.0024),
                (sx - hw + bev_w, z0 + th + 0.0013),
                (sx + hw - bev_w, z0 + th + 0.0013),
                (sx + hw - 0.001, z0 + th - 0.0024),
                (sx + hw + 0.0024, z0 + 0.0048),  # Gleaming steel edge!
                (sx + hw + 0.0018, z0 + 0.0004),
                (sx + hw - edge_w, z0),
            ]
            rings.append([bm.verts.new((x, y, z)) for (x, z) in pts_xz])

        seg_mat = [2, 2, 3, 0, 0, 0, 3, 2, 2, 1]
        for i in range(n_y - 1):
            r0, r1 = rings[i], rings[i + 1]
            for s in range(10):
                ns = (s + 1) % 10
                f = bm.faces.new((r0[s], r0[ns], r1[ns], r1[s]))
                f.material_index = seg_mat[s]

        bm.faces.new(list(reversed(rings[0]))).material_index = 2
        bm.faces.new(rings[-1]).material_index = 2

        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)

        def add_ski_panel(y0, y1, widths_start, widths_end, mat_idx, lift=0.0016, steps=6):
            pl = pr = None
            for k in range(steps + 1):
                t = k / steps
                y = y0 + (y1 - y0) * t
                z = ski_profile_z(y) + ski_thickness(y) + 0.0013 + lift
                hw = ski_half_width(y) - 0.008
                left, right = (a + (b - a) * t for a, b in zip(widths_start, widths_end))
                vl = bm.verts.new((sx + hw * left, y, z))
                vr = bm.verts.new((sx + hw * right, y, z))
                if pl is not None:
                    f = bm.faces.new((pl, pr, vr, vl))
                    f.material_index = mat_idx
                pl, pr = vl, vr

        add_ski_panel(-0.77, -0.36, (-0.9, 0.9), (-0.84, -0.42), 3, steps=12)
        add_ski_panel(0.36, 0.79, (0.32, 0.86), (-0.90, 0.90), 3, steps=12)
        add_ski_panel(-0.67, -0.30, (-0.12, 0.21), (0.50, 0.87), 4, lift=0.0032, steps=12)
        add_ski_panel(0.28, 0.67, (-0.87, -0.50), (-0.19, 0.14), 4, lift=0.0032, steps=12)

        mesh = bpy.data.meshes.new(f"SkiDeck_{tag}")
        bm.to_mesh(mesh)
        bm.free()
        for m in ski_mats:
            mesh.materials.append(m)
        finalize_mesh(mesh, 38.0)
        col.objects.link(bpy.data.objects.new(f"SkiDeck_{tag}", mesh))

        # Detailed Alpine Freestyle Binding + Dual-Wire Ski Brakes
        z_mid = ski_profile_z(-0.04) + ski_thickness(-0.04) + 0.002
        bm_d = bmesh.new()
        add_bevel_box(bm_d, (0.070, 0.36, 0.014), (sx, -0.04, z_mid + 0.007), bevel_width=0.003)
        add_bevel_box(bm_d, (0.076, 0.098, 0.028), (sx, 0.140, z_mid + 0.022), bevel_width=0.004)
        add_bevel_box(bm_d, (0.068, 0.120, 0.026), (sx, -0.215, z_mid + 0.021), bevel_width=0.004)
        # Rubber ski-brake tips on both sides
        for side_w in (-1, 1):
            add_bevel_box(bm_d, (0.012, 0.036, 0.014), (sx + side_w * 0.060, -0.285, z_mid + 0.018), rot=(-0.25, 0, 0), bevel_width=0.002)
        new_obj_from_bmesh(f"SkiBindDark_{tag}", bm_d, mats["mat_dark"], col)

        bm_s = bmesh.new()
        add_bevel_box(bm_s, (0.064, 0.082, 0.058), (sx, -0.228, z_mid + 0.054), rot=(-0.22, 0, 0), bevel_width=0.006)
        add_bevel_box(bm_s, (0.080, 0.060, 0.026), (sx, 0.148, z_mid + 0.036), rot=(0.15, 0, 0), bevel_width=0.005)
        new_obj_from_bmesh(f"SkiBindSec_{tag}", bm_s, mats["mat_secondary"], col)

        bm_p = bmesh.new()
        add_bevel_box(bm_p, (0.052, 0.066, 0.022), (sx, -0.262, z_mid + 0.076), rot=(-0.48, 0, 0), bevel_width=0.004)
        add_bevel_box(bm_p, (0.056, 0.048, 0.016), (sx, 0.168, z_mid + 0.046), rot=(0.24, 0, 0), bevel_width=0.003)
        new_obj_from_bmesh(f"SkiBindPri_{tag}", bm_p, mats["mat_primary"], col)

        # Prominent Dual-Wire Ski Brakes + Metallic Clamping Wings & Pivots
        bm_m = bmesh.new()
        for side_w in (-1, 1):
            add_bevel_box(
                bm_m,
                (0.020, 0.052, 0.026),
                (sx + side_w * 0.038, 0.108, z_mid + 0.032),
                rot=(0, 0, side_w * 0.35),
                bevel_width=0.002,
            )
            # Clearly readable bent dual-wire ski brake arm protruding neatly past waist
            brake_pts = [
                (sx + side_w * 0.034, -0.155, z_mid + 0.026),
                (sx + side_w * 0.056, -0.168, z_mid + 0.042),
                (sx + side_w * 0.062, -0.242, z_mid + 0.036),
                (sx + side_w * 0.060, -0.280, z_mid + 0.020),
            ]
            add_polyline_tube(bm_m, brake_pts, 0.0052, segs=6)
        # Heel pivot axle & retention lip
        add_tube(bm_m, (sx - 0.040, -0.215, z_mid + 0.042), (sx + 0.040, -0.215, z_mid + 0.042), 0.008, 0.008, segs=8)
        add_bevel_box(bm_m, (0.054, 0.024, 0.016), (sx, -0.180, z_mid + 0.058), bevel_width=0.002)
        new_obj_from_bmesh(f"SkiBindMet_{tag}", bm_m, mats["mat_metal"], col)

        bm_a = bmesh.new()
        add_bevel_box(bm_a, (0.046, 0.032, 0.009), (sx, 0.092, z_mid + 0.017), bevel_width=0.002)
        add_bevel_box(bm_a, (0.068, 0.022, 0.018), (sx, -0.224, z_mid + 0.056), bevel_width=0.002)
        new_obj_from_bmesh(f"SkiBindAcc_{tag}", bm_a, mats["mat_accent"], col)

    return join_collection_to_single_object(col, "Vehicle_Skis", ground_to_zero=True)


# ---------------------------------------------------------------------------
# 3. FULL-SUSPENSION DOWNHILL MTB (bike.glb) — v2 < 180 KB + Cranks, Calipers, DH Treads
# ---------------------------------------------------------------------------
def build_bike(mats, col):
    wheel_r = 0.335
    rim_r = 0.276
    tire_tube_r = 0.047
    rear_y = -0.605
    front_y = 0.575
    axle_z = wheel_r

    bb = Vector((0.0, -0.055, 0.340))
    head_top = Vector((0.0, 0.295, 0.855))
    head_bot = Vector((0.0, 0.355, 0.725))
    seat_top = Vector((0.0, -0.215, 0.695))
    seat_mid = Vector((0.0, -0.150, 0.545))
    rear_axle = Vector((0.0, rear_y, axle_z))
    front_axle = Vector((0.0, front_y, axle_z))

    bm_dark = bmesh.new()
    bm_sec = bmesh.new()
    bm_met = bmesh.new()
    bm_acc = bmesh.new()
    bm_pri = bmesh.new()
    bm_wht = bmesh.new()
    bm_emi = bmesh.new()

    # --- WHEELS (Optimized < 185 KB total! Chunky staggered Maxxis-style DH lugs!) ---
    for w_idx, wy in enumerate((rear_y, front_y)):
        c = Vector((0.0, wy, axle_z))
        # Chunky tire carcass (20 x 7 smooth shaded)
        add_torus(bm_dark, c, (1, 0, 0), wheel_r - tire_tube_r, tire_tube_r, major_segs=20, minor_segs=7)

        # 18 chunky staggered trapezoidal DH lugs (8 verts each, zero bevel bloat!)
        n_knobs = 18
        for k in range(n_knobs):
            ang = 2.0 * math.pi * k / n_knobs
            radial = Vector((0.0, math.cos(ang), math.sin(ang)))
            rot_x = ang - math.pi * 0.5
            if k % 2 == 0:
                p = c + radial * (wheel_r - 0.005)
                add_tapered_lug(bm_dark, (0.052, 0.032), (0.038, 0.022), 0.016, p, rot=(rot_x, 0, 0))
            else:
                for sx in (-0.031, 0.031):
                    p = c + radial * (wheel_r - 0.012) + Vector((sx, 0, 0))
                    add_tapered_lug(
                        bm_dark,
                        (0.024, 0.030),
                        (0.016, 0.020),
                        0.017,
                        p,
                        rot=(rot_x, -0.45 if sx > 0 else 0.45, 0),
                    )

        # Deep-section alloy rim
        add_torus(bm_sec, c, (1, 0, 0), rim_r, 0.019, major_segs=18, minor_segs=6)
        # 4 crisp rim decal arcs
        for q in range(4):
            qa = q * (math.pi * 0.5) + 0.4
            rp = c + Vector((0.0, math.cos(qa) * rim_r, math.sin(qa) * rim_r))
            add_box(bm_acc if q % 2 == 0 else bm_wht, (0.040, 0.022, 0.056), rp, rot=(qa, 0, 0))

        # CNC Hub & axle
        add_tube(bm_acc, (0.050, wy, axle_z), (-0.050, wy, axle_z), 0.023, 0.023, segs=8)
        add_tube(bm_met, (0.070, wy, axle_z), (-0.070, wy, axle_z), 0.011, 0.011, segs=6)

        # 12 crossed stainless spokes per wheel
        n_spokes = 12
        for s in range(n_spokes):
            a_rim = 2.0 * math.pi * s / n_spokes
            side = 1 if s % 2 == 0 else -1
            a_hub = a_rim + side * 0.34
            p_hub = c + Vector((side * 0.036, math.cos(a_hub) * 0.024, math.sin(a_hub) * 0.024))
            p_rim = c + Vector((0.0, math.cos(a_rim) * (rim_r - 0.012), math.sin(a_rim) * (rim_r - 0.012)))
            add_tube(bm_met, p_hub, p_rim, 0.0025, 0.0025, segs=3, cap=False)

        # 203mm Brake Disc Rotor (-X side) + Prominent Hydraulic Caliper clamping rotor!
        rotor_x = -0.044
        add_torus(bm_met, (rotor_x, wy, axle_z), (1, 0, 0), 0.098, 0.011, major_segs=16, minor_segs=4)
        for sp in range(5):
            sa = 2.0 * math.pi * sp / 5
            p_in = Vector((rotor_x, wy + math.cos(sa) * 0.022, axle_z + math.sin(sa) * 0.022))
            p_out = Vector((rotor_x, wy + math.cos(sa + 0.25) * 0.094, axle_z + math.sin(sa + 0.25) * 0.094))
            add_tube(bm_met, p_in, p_out, 0.005, 0.004, segs=3, cap=False)

        # Hydraulic brake caliper straddling rotor + cyan piston cap
        cal_y = wy - 0.078 if w_idx == 1 else wy + 0.075
        cal_z = axle_z + 0.070
        add_box(bm_dark, (0.040, 0.056, 0.040), (rotor_x - 0.004, cal_y, cal_z))
        add_box(bm_acc, (0.044, 0.022, 0.020), (rotor_x - 0.004, cal_y, cal_z))

    # Stepped 5-cog Rear DH Cassette (+X side of rear wheel, super visible!)
    for cog_r, cx in ((0.068, 0.032), (0.057, 0.039), (0.047, 0.046), (0.037, 0.053), (0.028, 0.060)):
        add_tube(bm_met, (cx - 0.003, rear_y, axle_z), (cx + 0.003, rear_y, axle_z), cog_r, cog_r, segs=12)

    # --- HYDROFORMED MAIN FRAME (Smooth ovalized hydroformed tubing) ---
    add_tube(bm_pri, head_bot, head_top, 0.033, 0.030, segs=8)
    add_box(bm_emi, (0.016, 0.014, 0.052), (0.0, 0.348, 0.795), rot=(-0.44, 0, 0))

    dt_pts = [
        head_bot + Vector((0, -0.015, 0.015)),
        Vector((0.0, 0.21, 0.56)),
        Vector((0.0, 0.07, 0.40)),
        bb + Vector((0, 0.02, 0.01)),
    ]
    add_polyline_tube(bm_pri, dt_pts, [0.040, 0.047, 0.048, 0.037], segs=8, oval_ratio=1.35)
    guard_pts = [p + Vector((0, 0.018, -0.028)) for p in dt_pts[1:]]
    add_polyline_tube(bm_dark, guard_pts, [0.022, 0.024, 0.024], segs=5, oval_ratio=0.55)
    for sx in (-0.045, 0.045):
        add_tube(bm_wht, (sx, 0.24, 0.60), (sx, 0.06, 0.42), 0.0055, 0.0065, segs=4)

    tt_pts = [
        head_top + Vector((0, -0.015, -0.018)),
        Vector((0.0, 0.078, 0.748)),
        seat_top + Vector((0, 0.01, -0.024)),
    ]
    add_polyline_tube(bm_pri, tt_pts, [0.030, 0.032, 0.027], segs=8, oval_ratio=1.32)
    add_tube(bm_pri, (0.0, -0.08, 0.72), seat_mid + Vector((0, 0, 0.03)), 0.016, 0.015, segs=6)
    add_tube(bm_pri, bb, seat_top, 0.025, 0.023, segs=8)
    add_tube(bm_sec, (-0.052, bb.y, bb.z), (0.052, bb.y, bb.z), 0.032, 0.032, segs=8)

    # --- REAR SWINGARM + CNC ROCKER LINK + HELICAL COIL SHOCK ---
    for sx in (-1, 1):
        cs_pts = [
            Vector((sx * 0.040, bb.y - 0.015, bb.z + 0.010)),
            Vector((sx * 0.064, -0.26, 0.325)),
            Vector((sx * 0.066, rear_y, axle_z)),
        ]
        add_polyline_tube(bm_pri, cs_pts, [0.018, 0.016, 0.014], segs=6)
        ss_pts = [
            Vector((sx * 0.066, rear_y, axle_z + 0.018)),
            Vector((sx * 0.058, -0.37, 0.51)),
            Vector((sx * 0.040, -0.20, 0.605)),
        ]
        add_polyline_tube(bm_pri, ss_pts, [0.013, 0.015, 0.015], segs=6)
        add_tube(bm_acc, (sx * 0.036, -0.20, 0.605), (sx * 0.032, -0.10, 0.585), 0.013, 0.015, segs=5)
        add_tube(bm_acc, (sx * 0.032, -0.10, 0.585), (sx * 0.030, -0.16, 0.535), 0.012, 0.012, segs=5)

    sh_top = Vector((0.0, -0.105, 0.585))
    sh_bot = Vector((0.0, 0.045, 0.435))
    add_tube(bm_met, sh_top, sh_bot, 0.012, 0.012, segs=6)
    add_tube(bm_dark, sh_top + Vector((0, 0.032, 0.018)), sh_top + Vector((0, 0.092, -0.042)), 0.014, 0.014, segs=6)

    # Compact smooth helical coil spring (22 steps x 4 segs)
    sh_dir = (sh_bot - sh_top).normalized()
    sh_len = (sh_bot - sh_top).length
    sh_x = Vector((1, 0, 0))
    sh_y = sh_dir.cross(sh_x).normalized()
    coil_pts = []
    turns = 5.5
    steps = 22
    for k in range(steps + 1):
        t = k / steps
        ang = 2.0 * math.pi * turns * t
        d = 0.025 + t * (sh_len - 0.050)
        coil_pts.append(sh_top + sh_dir * d + (sh_x * math.cos(ang) + sh_y * math.sin(ang)) * 0.025)
    add_polyline_tube(bm_acc, coil_pts, 0.0058, segs=4, cap=True)

    # --- DUAL-CROWN DOWNHILL FRONT FORK + MUDGUARD ---
    fork_dir = (front_axle - (head_top + Vector((0, 0.038, 0.055)))).normalized()
    fork_top_c = front_axle - fork_dir * 0.625
    fork_mid_c = front_axle - fork_dir * 0.385
    crown_up_c = front_axle - fork_dir * 0.595
    crown_lo_c = front_axle - fork_dir * 0.485

    for sx in (-0.070, 0.070):
        off = Vector((sx, 0, 0))
        add_tube(bm_met, fork_top_c + off, fork_mid_c + off, 0.020, 0.020, segs=8)
        add_tube(bm_acc, fork_mid_c + off, front_axle + off, 0.029, 0.024, segs=8)
        add_tube(bm_dark, fork_mid_c + off + fork_dir * 0.012, fork_mid_c + off - fork_dir * 0.012, 0.027, 0.027, segs=8)
        add_tube(bm_dark, fork_mid_c + off + fork_dir * 0.065, fork_mid_c + off + fork_dir * 0.13, 0.030, 0.029, segs=6)

    for cc in (crown_up_c, crown_lo_c):
        add_box(bm_dark, (0.176, 0.050, 0.020), cc, rot=(-0.44, 0, 0))
    arch_c = fork_mid_c + fork_dir * 0.022
    arch_pts = [
        arch_c + Vector((-0.070, 0, 0)),
        arch_c + Vector((-0.052, 0.035, 0.028)),
        arch_c + Vector((0.0, 0.048, 0.038)),
        arch_c + Vector((0.052, 0.035, 0.028)),
        arch_c + Vector((0.070, 0, 0)),
    ]
    add_polyline_tube(bm_sec, arch_pts, 0.012, segs=5)
    add_box(bm_dark, (0.095, 0.16, 0.010), arch_c + Vector((0.0, 0.04, 0.018)), rot=(-0.30, 0, 0))

    # --- COCKPIT: DIRECT-MOUNT STEM, WIDE RISER BARS, GRIPS, BRAKE LEVERS ---
    stem_pos = crown_up_c + Vector((0.0, 0.022, 0.036))
    add_box(bm_met, (0.050, 0.060, 0.032), stem_pos)
    bar_pts = [
        stem_pos + Vector((-0.39, -0.055, 0.036)),
        stem_pos + Vector((-0.24, -0.022, 0.032)),
        stem_pos + Vector((-0.09, 0.0, 0.008)),
        stem_pos + Vector((0.0, 0.0, 0.005)),
        stem_pos + Vector((0.09, 0.0, 0.008)),
        stem_pos + Vector((0.24, -0.022, 0.032)),
        stem_pos + Vector((0.39, -0.055, 0.036)),
    ]
    add_polyline_tube(bm_dark, bar_pts, [0.012, 0.013, 0.016, 0.018, 0.016, 0.013, 0.012], segs=6)
    for sx in (-1, 1):
        g0 = stem_pos + Vector((sx * 0.255, -0.026, 0.033))
        g1 = stem_pos + Vector((sx * 0.395, -0.056, 0.037))
        add_tube(bm_acc, g0, g1, 0.0175, 0.0175, segs=6)
        add_tube(bm_met, g0, g0 + (g1 - g0) * 0.10, 0.019, 0.019, segs=6)
        lv0 = stem_pos + Vector((sx * 0.22, -0.018, 0.025))
        lv1 = stem_pos + Vector((sx * 0.31, 0.035, 0.012))
        add_tube(bm_met, lv0, lv1, 0.0055, 0.0045, segs=4)

    # --- SCULPTED MTB RACING SADDLE & DROPPER SEATPOST ---
    post_top = seat_top + Vector((0.0, -0.042, 0.125))
    add_tube(bm_met, seat_top, post_top, 0.016, 0.016, segs=6)
    add_tube(bm_acc, seat_top + Vector((0, 0, -0.012)), seat_top + Vector((0, 0, 0.016)), 0.026, 0.026, segs=6)
    sad_c = post_top + Vector((0.0, 0.012, 0.030))
    add_bevel_box(bm_dark, (0.140, 0.120, 0.034), sad_c + Vector((0, -0.060, 0.010)), rot=(0.20, 0, 0), bevel_width=0.012, segments=1)
    add_bevel_box(bm_dark, (0.095, 0.110, 0.028), sad_c + Vector((0, 0.015, 0.002)), rot=(0.06, 0, 0), bevel_width=0.010, segments=1)
    add_bevel_box(bm_dark, (0.048, 0.105, 0.022), sad_c + Vector((0, 0.095, -0.006)), rot=(-0.05, 0, 0), bevel_width=0.008, segments=1)
    add_box(bm_wht, (0.144, 0.070, 0.010), sad_c + Vector((0, -0.058, 0.012)), rot=(0.20, 0, 0))
    for sx in (-0.026, 0.026):
        add_tube(bm_met, sad_c + Vector((sx, -0.075, -0.018)), sad_c + Vector((sx, 0.065, -0.016)), 0.004, 0.004, segs=4)

    # --- DRIVETRAIN: FORGED 180-DEG CRANK ARMS, CHAINRING, FLAT DH PEDALS, CHAIN ---
    add_tube(bm_met, (0.052, bb.y, bb.z), (0.060, bb.y, bb.z), 0.078, 0.078, segs=12)
    add_tube(bm_dark, (0.060, bb.y, bb.z), (0.065, bb.y, bb.z), 0.052, 0.052, segs=10)
    crank_ang = 0.66
    for side in (-1, 1):
        cx = side * 0.076
        dy = side * math.cos(crank_ang) * 0.175
        dz = side * math.sin(crank_ang) * 0.175
        p_bb = Vector((cx, bb.y, bb.z))
        p_ped = Vector((cx, bb.y + dy, bb.z + dz))
        add_tube(bm_met, p_bb, p_ped, 0.018, 0.014, segs=6)
        add_tube(bm_acc, (side * 0.062, bb.y, bb.z), (side * 0.088, bb.y, bb.z), 0.016, 0.016, segs=6)
        p_out = p_ped + Vector((side * 0.098, 0, 0))
        add_tube(bm_met, p_ped, p_out, 0.007, 0.007, segs=5)
        add_box(bm_acc, (0.098, 0.096, 0.018), p_ped + Vector((side * 0.054, 0, 0)))

    add_tube(bm_dark, (0.054, bb.y, bb.z + 0.076), (0.046, rear_y, axle_z + 0.054), 0.006, 0.006, segs=4)
    add_tube(bm_dark, (0.054, bb.y, bb.z - 0.076), (0.050, rear_y + 0.03, axle_z - 0.068), 0.006, 0.006, segs=4)
    add_box(bm_dark, (0.024, 0.044, 0.062), (0.060, rear_y + 0.02, axle_z - 0.058), rot=(0.35, 0, 0))

    new_obj_from_bmesh("BikeDark", bm_dark, mats["mat_dark"], col)
    new_obj_from_bmesh("BikeSec", bm_sec, mats["mat_secondary"], col)
    new_obj_from_bmesh("BikeMet", bm_met, mats["mat_metal"], col)
    new_obj_from_bmesh("BikeAcc", bm_acc, mats["mat_accent"], col)
    new_obj_from_bmesh("BikePri", bm_pri, mats["mat_primary"], col)
    new_obj_from_bmesh("BikeWht", bm_wht, mats["mat_white"], col)
    new_obj_from_bmesh("BikeEmi", bm_emi, mats["mat_emissive"], col)

    return join_collection_to_single_object(col, "Vehicle_Bike", ground_to_zero=True)


# ---------------------------------------------------------------------------
# 4. AERODYNAMIC ROCKET WINGSUIT RIG (wingsuit.glb) — v2 Deep Ram-Air Cells & Nozzle Petals
# ---------------------------------------------------------------------------
def build_wingsuit(mats, col):
    """
    Centered around torso height Z = 1.05 in Blender (Y = 1.05 in Three.js).
    Faces +Y (chest/forward -> -Z in Three.js), dorsal jetpack on -Y (+Z in Three.js).
    Wingspan ~2.10m (X from -1.05 to +1.05).
    """
    wing_mats = [
        mats["mat_primary"],    # 0
        mats["mat_secondary"],  # 1
        mats["mat_accent"],     # 2
        mats["mat_dark"],       # 3
        mats["mat_emissive"],   # 4
        mats["mat_metal"],      # 5
        mats["mat_white"],      # 6
    ]

    bm_wings = bmesh.new()

    def build_ram_air_panel(lead_fn, trail_fn, n_cells=6, sub_per_cell=3, n_chord=7, max_thick=0.088, mat_pattern=None, mirror_x=1.0):
        n_u = n_cells * sub_per_cell
        upper_grid = []
        lower_grid = []
        for iu in range(n_u + 1):
            u = iu / n_u
            p_lead = Vector(lead_fn(u))
            p_trail = Vector(trail_fn(u))
            p_lead.x *= mirror_x
            p_trail.x *= mirror_x

            # Deeply pressurized ram-air cell pillowing with sharp pinched rib channels!
            cell_phase = (u * n_cells) % 1.0
            if iu == n_u:
                cell_phase = 0.0
            pillow = 0.16 + 0.84 * (math.sin(math.pi * cell_phase) ** 0.72)
            span_taper = 1.0 - 0.42 * (u ** 1.35)
            local_thick = max_thick * pillow * span_taper

            # Subtle scalloped trailing-edge wave per inflated cell!
            p_trail.z -= 0.018 * math.sin(math.pi * cell_phase) * span_taper

            u_row_top = []
            u_row_bot = []
            for ic in range(n_chord + 1):
                c = ic / n_chord
                base = p_lead.lerp(p_trail, c)
                if c < 1e-4 or c > 0.9999:
                    airfoil = 0.0
                else:
                    # Full cambered NACA-style ram-air airfoil profile (thickest at ~30% chord)
                    airfoil = (c ** 0.42) * (1.0 - c) * 2.55
                camber = -0.028 * math.sin(math.pi * c) * span_taper

                y_dorsal = base.y + camber - local_thick * airfoil * 0.68
                y_ventral = base.y + camber + local_thick * airfoil * 0.32

                u_row_top.append(bm_wings.verts.new((base.x, y_dorsal, base.z)))
                u_row_bot.append(bm_wings.verts.new((base.x, y_ventral, base.z)))
            upper_grid.append(u_row_top)
            lower_grid.append(u_row_bot)

        for iu in range(n_u):
            cell_idx = iu // sub_per_cell
            for ic in range(n_chord):
                if ic == 0:
                    m_idx = 1  # Dark reinforced leading edge
                elif mat_pattern is not None:
                    m_idx = mat_pattern(cell_idx, ic, n_cells, n_chord)
                else:
                    m_idx = 0 if cell_idx % 2 == 0 else 1

                f1 = bm_wings.faces.new((
                    upper_grid[iu][ic],
                    upper_grid[iu + 1][ic],
                    upper_grid[iu + 1][ic + 1],
                    upper_grid[iu][ic + 1],
                ))
                f1.material_index = m_idx

                f2 = bm_wings.faces.new((
                    lower_grid[iu][ic],
                    lower_grid[iu][ic + 1],
                    lower_grid[iu + 1][ic + 1],
                    lower_grid[iu + 1][ic],
                ))
                f2.material_index = m_idx

        for iu_end, rev in ((0, False), (n_u, True)):
            for ic in range(n_chord):
                quad = (
                    upper_grid[iu_end][ic],
                    lower_grid[iu_end][ic],
                    lower_grid[iu_end][ic + 1],
                    upper_grid[iu_end][ic + 1],
                )
                if rev:
                    quad = tuple(reversed(quad))
                bm_wings.faces.new(quad).material_index = 1

    # Swept aerodynamic leading edge (shoulder -> swept batwing tip)
    def arm_lead(u):
        x = 0.20 + 0.85 * u
        y = -0.07 * (u ** 1.35)
        z = 1.48 - 0.30 * (u ** 1.15)
        return (x, y, z)

    # Graceful concave swept delta/batwing trailing edge (NOT a straight triangle!)
    def arm_trail(u):
        x = 0.19 + 0.86 * (u ** 0.84)
        y = -0.05 * u
        # Concave batwing arc curving inward gracefully from ankle up to wingtip
        z = 0.45 + 0.70 * (u ** 1.48)
        return (x, y, z)

    def arm_livery(cell_idx, ic, n_cells, n_chord):
        if cell_idx == n_cells - 1 or ic == n_chord - 1:
            return 1
        boundary = 1 + cell_idx // 2
        if ic == boundary:
            return 6
        return 0 if ic < boundary else 2

    for mx in (-1.0, 1.0):
        build_ram_air_panel(arm_lead, arm_trail, n_cells=6, sub_per_cell=3, n_chord=6, max_thick=0.088, mat_pattern=arm_livery, mirror_x=mx)

    # Inflated 4-cell Ram-Air Leg Wing
    def leg_lead(u):
        s = (u - 0.5) * 2.0
        return (s * 0.14, 0.0, 0.90 - 0.03 * abs(s))

    def leg_trail(u):
        s = (u - 0.5) * 2.0
        return (s * 0.24, -0.01, 0.42 + 0.04 * (1.0 - s * s))

    def leg_livery(cell_idx, ic, n_cells, n_chord):
        if cell_idx in (0, 3):
            return 1
        if ic == n_chord - 1:
            return 6
        return 0

    build_ram_air_panel(leg_lead, leg_trail, n_cells=4, sub_per_cell=3, n_chord=5, max_thick=0.056, mat_pattern=leg_livery, mirror_x=1.0)

    bmesh.ops.recalc_face_normals(bm_wings, faces=bm_wings.faces)
    mesh_w = bpy.data.meshes.new("WingsuitAirfoils")
    bm_wings.to_mesh(mesh_w)
    bm_wings.free()
    for m in wing_mats:
        mesh_w.materials.append(m)
    finalize_mesh(mesh_w, 42.0)
    col.objects.link(bpy.data.objects.new("WingsuitAirfoils", mesh_w))

    # --- AEROSPACE HARNESS, RAM-AIR INTAKES, CARBON JETPACK & TURBINE PETALS ---
    bm_dark = bmesh.new()
    bm_pri = bmesh.new()
    bm_sec = bmesh.new()
    bm_acc = bmesh.new()
    bm_met = bmesh.new()
    bm_wht = bmesh.new()
    bm_emi = bmesh.new()

    for mx in (-1.0, 1.0):
        spar_pts = [Vector((arm_lead(u)[0] * mx, arm_lead(u)[1] + 0.012, arm_lead(u)[2]))
                    for u in (0.0, 0.25, 0.5, 0.75, 1.0)]
        add_polyline_tube(bm_sec, spar_pts, [0.050, 0.055, 0.045, 0.038, 0.029], segs=9)
        binding = [pt + Vector((0, -0.048, -0.017)) for pt in spar_pts]
        add_polyline_tube(bm_wht, binding, [0.008, 0.008, 0.007, 0.007, 0.005], segs=5)
        tip = spar_pts[-1]
        # Swept aerodynamic wingtip sharklet
        add_bevel_box(bm_sec, (0.016, 0.080, 0.110), tip + Vector((mx * 0.014, -0.032, -0.008)), rot=(0.24, mx * 0.25, 0), bevel_width=0.003)
        # 3 Recessed dark ram-air intake mouths along leading edge
        for u_vent in (0.22, 0.46, 0.70):
            vp = Vector(arm_lead(u_vent))
            vp.x *= mx
            add_box(bm_dark, (0.082, 0.044, 0.028), vp + Vector((0, -0.051, -0.030)), rot=(0.25, 0, -mx * 0.34))

    # Ripstop torso harness + shoulder armor + straps
    add_bevel_box(bm_sec, (0.34, 0.16, 0.52), (0.0, 0.0, 1.19), bevel_width=0.040, segments=2)
    for mx in (-1.0, 1.0):
        add_bevel_box(bm_pri, (0.14, 0.14, 0.11), (mx * 0.21, 0.0, 1.44), rot=(0, mx * 0.35, 0), bevel_width=0.024, segments=1)
        # Shoulder-to-chest ripstop harness straps wrapping cleanly over shoulders
        strap_pts = [
            (mx * 0.13, -0.14, 1.42),
            (mx * 0.14, 0.0, 1.49),
            (mx * 0.14, 0.092, 1.44),
            (mx * 0.11, 0.092, 0.96),
        ]
        add_polyline_tube(bm_dark, strap_pts, 0.018, segs=6, oval_ratio=0.45)
        add_box(bm_met, (0.044, 0.020, 0.032), (mx * 0.12, 0.098, 1.24))
    add_bevel_box(bm_acc, (0.10, 0.026, 0.056), (0.0, 0.094, 1.24), bevel_width=0.004)
    add_bevel_box(bm_dark, (0.35, 0.18, 0.068), (0.0, 0.0, 0.95), bevel_width=0.016)

    # Dorsal Carbon-Fiber Jetpack Fuselage + Louver Vents + Stabilizer Winglets
    add_bevel_box(bm_dark, (0.38, 0.18, 0.48), (0.0, -0.18, 1.27), bevel_width=0.026, segments=2)
    add_bevel_box(bm_pri, (0.24, 0.14, 0.40), (0.0, -0.24, 1.30), rot=(0.12, 0, 0), bevel_width=0.022, segments=1)
    add_bevel_box(bm_wht, (0.14, 0.05, 0.26), (0.0, -0.30, 1.31), rot=(0.12, 0, 0), bevel_width=0.008)
    add_bevel_box(bm_sec, (0.028, 0.12, 0.25), (0.0, -0.33, 1.35), rot=(0.24, 0, 0), bevel_width=0.005)
    add_box(bm_emi, (0.036, 0.020, 0.19), (0.0, -0.324, 1.30), rot=(0.12, 0, 0))
    # Intake cooling louver slats on upper dorsal cowl
    for lz in (1.42, 1.45, 1.48):
        add_box(bm_dark, (0.15, 0.035, 0.012), (0.0, -0.265, lz), rot=(-0.35, 0, 0))
    for mx in (-1.0, 1.0):
        add_bevel_box(bm_acc, (0.15, 0.024, 0.13), (mx * 0.25, -0.22, 1.40), rot=(0.15, mx * 0.22, -mx * 0.28), bevel_width=0.004)

    # Twin Angled Aerospace Turbine Thruster Pods + Segmented Titanium Nozzle Petals + Glowing Rings
    for mx in (-1.0, 1.0):
        pod_top = Vector((mx * 0.23, -0.24, 1.43))
        pod_bot = Vector((mx * 0.26, -0.30, 0.98))
        pod_axis = (pod_bot - pod_top).normalized()
        pod_len = (pod_bot - pod_top).length

        # Build local frame around pod_axis for nozzle petals
        ref = Vector((1, 0, 0))
        px_dir = (ref - pod_axis * ref.dot(pod_axis)).normalized()
        py_dir = pod_axis.cross(px_dir).normalized()

        add_bevel_box(bm_dark, (0.12, 0.08, 0.14), (mx * 0.16, -0.22, 1.23), bevel_width=0.006)
        p_in = pod_top + pod_axis * 0.03
        p_mid = pod_top + pod_axis * (pod_len * 0.55)
        p_out = pod_top + pod_axis * (pod_len * 0.84)
        add_tube(bm_met, p_in, p_mid, 0.068, 0.078, segs=14)
        add_tube(bm_met, p_mid, p_out, 0.078, 0.068, segs=14)
        add_tube(bm_dark, pod_top + pod_axis * 0.11, pod_top + pod_axis * 0.30, 0.084, 0.083, segs=14)
        add_tube(bm_acc, pod_top + pod_axis * 0.13, pod_top + pod_axis * 0.165, 0.086, 0.086, segs=14)

        # Front air intake ring + compressor cone
        add_torus(bm_acc, pod_top + pod_axis * 0.02, pod_axis, 0.068, 0.011, major_segs=14, minor_segs=6)
        add_tube(bm_dark, pod_top + pod_axis * 0.02, pod_top + pod_axis * 0.08, 0.056, 0.050, segs=12)
        add_tube(bm_met, pod_top + pod_axis * 0.01, pod_top + pod_axis * 0.07, 0.008, 0.026, segs=10)

        # Segmented Titanium Vectoring Exhaust Nozzle Petals (8 petals around nozzle!)
        for k in range(8):
            ang = 2.0 * math.pi * k / 8
            rad_v = px_dir * math.cos(ang) + py_dir * math.sin(ang)
            pt0 = p_out + rad_v * 0.064
            pt1 = pod_bot + rad_v * 0.054
            add_tube(bm_met, pt0, pt1, 0.013, 0.010, segs=4)

        # Glowing Afterburner Exhaust Ring + Inner Plasma Core
        add_torus(bm_emi, pod_bot - pod_axis * 0.008, pod_axis, 0.050, 0.011, major_segs=14, minor_segs=6)
        add_tube(bm_emi, pod_bot - pod_axis * 0.045, pod_bot - pod_axis * 0.002, 0.036, 0.044, segs=12)

    new_obj_from_bmesh("WingDark", bm_dark, mats["mat_dark"], col)
    new_obj_from_bmesh("WingPri", bm_pri, mats["mat_primary"], col)
    new_obj_from_bmesh("WingSec", bm_sec, mats["mat_secondary"], col)
    new_obj_from_bmesh("WingAcc", bm_acc, mats["mat_accent"], col)
    new_obj_from_bmesh("WingMet", bm_met, mats["mat_metal"], col)
    new_obj_from_bmesh("WingWht", bm_wht, mats["mat_white"], col)
    new_obj_from_bmesh("WingEmi", bm_emi, mats["mat_emissive"], col)

    return join_collection_to_single_object(col, "Vehicle_Wingsuit", ground_to_zero=False, target_center_z=1.05)


# ---------------------------------------------------------------------------
# Export & Studio Cycles Contact Sheet Rendering (Auto-Framed, Clean, Fast)
# ---------------------------------------------------------------------------
def export_vehicle_glb(obj, filepath):
    os.makedirs(os.path.dirname(filepath), exist_ok=True)
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.export_scene.gltf(
        filepath=filepath,
        export_format="GLB",
        use_selection=True,
        export_yup=True,
        export_materials="EXPORT",
        export_apply=True,
        export_normals=True,
        export_texcoords=False,
    )
    size_kb = os.path.getsize(filepath) / 1024.0
    print(f"  Exported {filepath} ({size_kb:.1f} KB)")
    return size_kb


def setup_studio_scene(samples=64):
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = samples
    scene.cycles.use_denoising = False
    scene.cycles.use_adaptive_sampling = True
    scene.cycles.adaptive_threshold = 0.015
    scene.cycles.sample_clamp_direct = 8.0
    scene.cycles.sample_clamp_indirect = 2.5
    scene.cycles.max_bounces = 4
    scene.cycles.diffuse_bounces = 2
    scene.cycles.glossy_bounces = 2
    scene.render.resolution_x = 800
    scene.render.resolution_y = 450
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.view_settings.view_transform = "AgX" if "AgX" in [i.identifier for i in scene.view_settings.bl_rna.properties["view_transform"].enum_items] else "Filmic"
    scene.view_settings.exposure = 0.30

    world = bpy.data.worlds.new("StudioWorld")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    bg.inputs["Color"].default_value = (0.065, 0.090, 0.135, 1.0)
    bg.inputs["Strength"].default_value = 0.95

    bpy.ops.mesh.primitive_plane_add(size=22.0, location=(0, 0, -0.0005))
    floor = bpy.context.active_object
    floor.name = "StudioFloor"
    fmat = bpy.data.materials.new("StudioFloorMat")
    fmat.use_nodes = True
    bsdf = fmat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (0.065, 0.085, 0.125, 1.0)
    bsdf.inputs["Roughness"].default_value = 0.28
    bsdf.inputs["Metallic"].default_value = 0.10
    floor.data.materials.append(fmat)

    def add_area_light(name, loc, target, energy, size, color):
        ldata = bpy.data.lights.new(name=name, type="AREA")
        ldata.energy = energy
        ldata.size = size
        ldata.color = color
        lobj = bpy.data.objects.new(name=name, object_data=ldata)
        scene.collection.objects.link(lobj)
        lobj.location = Vector(loc)
        direction = Vector(target) - lobj.location
        lobj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
        return lobj

    add_area_light("KeyLight", (3.0, 2.4, 3.6), (0, 0, 0.5), 520, 2.4, (1.0, 0.97, 0.93))
    add_area_light("FillLight", (-3.2, 2.0, 2.0), (0, 0, 0.5), 220, 2.8, (0.80, 0.90, 1.0))
    add_area_light("RimLight", (-2.0, -3.2, 2.6), (0, 0, 0.6), 440, 2.0, (0.76, 0.94, 1.0))
    add_area_light("TopSoft", (0.0, 0.2, 4.6), (0, 0, 0.5), 180, 3.2, (0.96, 0.98, 1.0))

    cdata = bpy.data.cameras.new("StudioCam")
    cdata.lens = 45.0
    cobj = bpy.data.objects.new("StudioCam", cdata)
    scene.collection.objects.link(cobj)
    scene.camera = cobj
    return scene, cobj, floor


def render_tile(scene, cam, obj, cam_loc, target, filepath, floor=None, floor_z=-0.0005):
    if floor is not None:
        floor.location.z = floor_z
    cam.location = Vector(cam_loc)
    direction = Vector(target) - cam.location
    cam.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    scene.render.filepath = filepath
    bpy.ops.render.render(write_still=True)


def stitch_contact_sheet(tile_paths, labels, out_path):
    """Composite 4x (800x450) Cycles renders into a crisp 1600x900 studio contact sheet."""
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    py_code = r"""
import sys
from PIL import Image, ImageDraw, ImageFont

out_path = sys.argv[1]
tiles = sys.argv[2:6]
labels = sys.argv[6:10]

canvas = Image.new("RGB", (1600, 900), (14, 18, 28))
positions = [(0, 0), (800, 0), (0, 450), (800, 450)]

for path, pos, label in zip(tiles, positions, labels):
    im = Image.open(path).convert("RGB").resize((800, 450))
    canvas.paste(im, pos)

draw = ImageDraw.Draw(canvas)
draw.line([(800, 0), (800, 900)], fill=(52, 68, 96), width=3)
draw.line([(0, 450), (1600, 450)], fill=(52, 68, 96), width=3)

try:
    font = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 19)
except Exception:
    font = ImageFont.load_default()

for pos, label in zip(positions, labels):
    x, y = pos[0] + 16, pos[1] + 12
    bbox = draw.textbbox((x, y), label, font=font)
    pad = 8
    draw.rectangle([bbox[0]-pad, bbox[1]-pad//2, bbox[2]+pad, bbox[3]+pad//2], fill=(10, 14, 24))
    draw.text((x, y), label, fill=(235, 245, 255), font=font)

canvas.save(out_path)
print("Saved contact sheet:", out_path)
"""
    subprocess.run(["python3", "-c", py_code, out_path, *tile_paths, *labels], check=True)


# ---------------------------------------------------------------------------
# Main Pipeline
# ---------------------------------------------------------------------------
def main():
    out_dir, render_out, samples, skip_render = parse_args()
    os.makedirs(out_dir, exist_ok=True)

    # Generous 18-20% studio camera margins on ALL 4 vehicles (zero clipping!)
    builders = [
        ("board", "BOARD — board.glb (1.75m Twin-Tip)", build_board, (1.62, 1.48, 0.96), (0.0, 0.0, 0.08), -0.0005),
        ("ski", "SKIS — ski.glb (1.72m Twin-Tip Pair)", build_skis, (1.72, 1.56, 0.98), (0.0, 0.0, 0.06), -0.0005),
        # Bike framed from right-front 3/4 (+X side) so cranks, chainring, cassette, coil shock, dual-crown fork & bars ALL shine!
        ("bike", "DOWNHILL MTB — bike.glb (1.85m Full-Sus)", build_bike, (2.38, 1.42, 1.12), (0.0, -0.02, 0.49), -0.0005),
        # Wingsuit framed generously from back-3/4 dorsal angle so BOTH 2.1m ram-air wingtips, leg wing & jetpack fit cleanly!
        ("wingsuit", "ROCKET WINGSUIT — wingsuit.glb (2.1m Span)", build_wingsuit, (1.95, -3.15, 1.62), (0.0, -0.05, 1.00), 0.12),
    ]

    tile_paths = []
    labels = []

    for key, label, fn, cam_loc, cam_target, floor_z in builders:
        print(f"\n=== Building {key} ===")
        clear_scene()
        mats = create_standard_materials(key)
        col = bpy.data.collections.new(f"Col_{key}")
        bpy.context.scene.collection.children.link(col)

        obj = fn(mats, col)
        report_bounds(obj)

        glb_path = os.path.join(out_dir, f"{key}.glb")
        size_kb = export_vehicle_glb(obj, glb_path)
        if size_kb >= 200.0:
            print(f"  WARNING: {glb_path} is {size_kb:.1f} KB (>= 200 KB limit!)")

        if render_out and not skip_render:
            scene, cam, floor = setup_studio_scene(samples=samples)
            tile_path = os.path.join(os.path.dirname(render_out), f"_tile_{key}_v2.png")
            os.makedirs(os.path.dirname(tile_path), exist_ok=True)
            render_tile(scene, cam, obj, cam_loc, cam_target, tile_path, floor=floor, floor_z=floor_z)
            tile_paths.append(tile_path)
            labels.append(f"{label}  [{size_kb:.0f} KB]")

    if render_out and not skip_render and len(tile_paths) == 4:
        stitch_contact_sheet(tile_paths, labels, render_out)


if __name__ == "__main__":
    main()
