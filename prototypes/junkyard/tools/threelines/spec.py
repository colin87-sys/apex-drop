# THREE LINES, PR 0: one feature spec from the three packs (offline). Every record is one real placement, built from its own meshes and capsules at its
# recorded transform, then moved with its line's block (PLAN 3.2): the block's 4 x 4 is applied to every world matrix and capsule end, nothing else.
#
#   spec world  x, z: the composite lattice frame (the hub centre at 0, 0); y: the source y + the block's whole-unit shift - the composite base, so the
#               stored ground sample v reads v * SCALE exactly as the source ground did (compose.py). The map frame (heightfield.js) is px = x, pz = z,
#               py = y - y0 with y0 = -base * SCALE (the hub pad at py 0).
#   parts       ground (a ride mesh: take-offs, pads, spines, the volcano), roof (a top ridden and passed beside: stairs, decks), rail (one capsule of a
#               rail chain), visual (drawn, no collision: rail bodies without a collider in the pack, molders, which the game does not collide with).
#   meshes      local vertices as stored in the pack (Float32), keyed by pack and file; the matrix carries everything else.
# Writes threelines_spec.json and threelines_geom.npz into <out dir>, and mesh_check.json (PLAN 9.2: the instanced mesh against the pack's baked world
# OBJ, per renderer).
#   python3 -I tools/threelines/spec.py <out dir>
import sys, os, json, re
import numpy as np
import packs, meshio
from packs import ROOT
from compose import blocks_for, SCALE

# ---- what is built, by PR (PLAN 8). role: line (on the ridden line), neighbour (a real placement beside it), optional (a real side option) ----
SELECT = {
    'peak': [
        (3, 'go3331', 'line', 2), (3, 'go7768', 'neighbour', None), (3, 'go7798', 'neighbour', None), (3, 'go7769', 'neighbour', None), (3, 'go9504', 'neighbour', None),
        (4, 'go7759', 'line', 3), (4, 'go7948', 'line', 4), (4, 'go7752', 'neighbour', None),
        (5, 'go1082', 'line', 5), (5, 'go1087', 'line', 6),
        (6, 'go7775', 'line', 8), (6, 'go7757', 'neighbour', None), (6, 'go7749', 'neighbour', None), (6, 'go7770', 'neighbour', None), (6, 'go7748', 'neighbour', None),
        (6, 'go7763', 'neighbour', None), (6, 'go7766', 'neighbour', None), (6, 'go8158', 'neighbour', None), (6, 'go8159', 'neighbour', None), (6, 'go9657', 'neighbour', None),
        (6, 'go9658', 'neighbour', None), (6, 'go5805', 'neighbour', None), (6, 'go7984', 'neighbour', None), (6, 'go7981', 'neighbour', None), (6, 'go5847', 'neighbour', None),
        (7, 'go1071', 'neighbour', None), (7, 'go9934', 'line', 10), (7, 'go9937', 'neighbour', None), (7, 'go4859', 'neighbour', None), (7, 'go7750', 'line', 11),
        # the owner's playtest ("way too much empty space"): every other placement the pack can build within 45 m of the line (landings, the molding, the
        # other ParkKickFeature08s, hip, quarter-pipe take-off, spine, pads, rail platforms, bars and pipes), built as neighbours. Left out: Helipad (4) at the
        # hub and the RailPlacer helper.
        (17, 'go6648', 'neighbour', None), (17, 'go3227', 'neighbour', None), (17, 'go3221', 'neighbour', None), (17, 'go3228', 'neighbour', None), (17, 'go785', 'neighbour', None), (17, 'go1044', 'neighbour', None), (17, 'go2276', 'neighbour', None), (17, 'go1106', 'neighbour', None), (17, 'go7773', 'neighbour', None), (17, 'go3222', 'neighbour', None), (17, 'go3274', 'neighbour', None), (17, 'go7587', 'neighbour', None), (17, 'go3223', 'neighbour', None), (17, 'go9148', 'neighbour', None), (17, 'go3224', 'neighbour', None), (17, 'go1091', 'neighbour', None), (17, 'go1053', 'neighbour', None), (17, 'go4844', 'neighbour', None), (17, 'go1077', 'neighbour', None), (17, 'go1094', 'neighbour', None), (17, 'go1055', 'neighbour', None), (17, 'go7982', 'neighbour', None), (17, 'go9606', 'neighbour', None), (17, 'go4158', 'neighbour', None), (17, 'go3276', 'neighbour', None), (17, 'go1074', 'neighbour', None), (17, 'go1103', 'neighbour', None), (17, 'go1075', 'neighbour', None), (17, 'go9607', 'neighbour', None), (17, 'go7983', 'neighbour', None), (17, 'go6612', 'neighbour', None), (17, 'go4159', 'neighbour', None), (17, 'go7802', 'neighbour', None), (17, 'go2277', 'neighbour', None), (17, 'go9848', 'neighbour', None), (17, 'go9747', 'neighbour', None), (17, 'go1059', 'neighbour', None), (17, 'go9655', 'neighbour', None),
    ],
    'maple': [
        (8, 'cat138', 'line', 1), (8, 'cat136', 'optional', None), (8, 'cat134', 'line', 2), (8, 'cat84', 'neighbour', None), (8, 'cat81', 'neighbour', None), (8, 'cat82', 'neighbour', None),
        (8, 'cat83', 'neighbour', None), (8, 'cat41', 'neighbour', None), (8, 'cat42', 'neighbour', None), (8, 'cat108', 'neighbour', None), (8, 'cat65', 'neighbour', None),
        (9, 'cat123', 'line', 3), (9, 'cat147', 'line', 4), (9, 'cat158', 'neighbour', None), (9, 'cat149', 'neighbour', None), (9, 'cat58', 'neighbour', None), (9, 'cat33', 'neighbour', None),
        (10, 'cat186', 'line', 5), (10, 'cat18', 'neighbour', None), (10, 'cat4', 'neighbour', None),
        (11, 'cat155', 'line', 6), (11, 'cat22', 'neighbour', None), (11, 'cat88', 'neighbour', None), (11, 'cat49', 'optional', None), (11, 'cat156', 'line', 8),
        (12, 'cat161', 'neighbour', None), (12, 'cat164', 'neighbour', None), (12, 'cat167', 'neighbour', None), (12, 'cat0', 'neighbour', None),
        # the owner's playtest ("way too much empty space"): every other placement of the pack with a collider, rail or stamp within 45 m of the lane
        # (kickers, spine, pads, butter pads, pipes, street rails, mailboxes, a box, stairs, a quarter-pipe take-off), built as neighbours.
        # Left out: landing stamp 49 (static-batched: not extracted yet), the winch, the snow fences, flags, gates and the snowmobile (no collider), two helper planes.
        (17, 'cat159', 'neighbour', None), (17, 'cat32', 'neighbour', None), (17, 'cat24', 'neighbour', None), (17, 'cat77', 'neighbour', None), (17, 'cat34', 'neighbour', None), (17, 'cat118', 'neighbour', None), (17, 'cat132', 'neighbour', None), (17, 'cat137', 'neighbour', None), (17, 'cat129', 'neighbour', None), (17, 'cat25', 'neighbour', None), (17, 'cat127', 'neighbour', None), (17, 'cat113', 'neighbour', None), (17, 'cat61', 'neighbour', None), (17, 'cat67', 'neighbour', None), (17, 'cat141', 'neighbour', None), (17, 'cat142', 'neighbour', None), (17, 'cat54', 'neighbour', None), (17, 'cat140', 'neighbour', None), (17, 'cat70', 'neighbour', None), (17, 'cat139', 'neighbour', None), (17, 'cat72', 'neighbour', None), (17, 'cat66', 'neighbour', None), (17, 'cat62', 'neighbour', None), (17, 'cat86', 'neighbour', None), (17, 'cat44', 'neighbour', None), (17, 'cat133', 'neighbour', None), (17, 'cat104', 'neighbour', None), (17, 'cat64', 'neighbour', None), (17, 'cat63', 'neighbour', None),
    ],
    'petrov': [
        # WallSlider 625 and the Y stairs 397: the pack's line passes beside them (line.json treatment 'beside_line', rail ends over 3 m off), so they are
        # built as neighbours and the guide keeps the pack's path (a line role would lead the rider onto their rails and past kicker 2203)
        # PLAN 7.3: 2203 is the line's kicker unless the ride shows 2090 flows. It does (taken at 15.5 m/s from the pack's path, 1.1 s of air, riding on);
        # 2203 stands 4 m off that path where it bends east and a passive rider coming off 2200's landing in the air passes it, so 2090 is the line, 2203 the option
        (13, 'go2077', 'line', 1), (13, 'go2466', 'line', 2), (13, 'go2107', 'line', 3), (13, 'go2079', 'neighbour', None), (13, 'go2186', 'neighbour', None),
        (13, 'go2087', 'neighbour', None),
        (14, 'go2129', 'line', 4), (14, 'go2126', 'line', 5), (14, 'go3712', 'line', 6), (14, 'go2881', 'neighbour', None), (14, 'go1721', 'neighbour', None),
        (14, 'go2111', 'neighbour', None), (14, 'go2089', 'neighbour', None), (14, 'go2117', 'neighbour', None), (14, 'go2161', 'neighbour', None), (14, 'go209', 'neighbour', None),
        (15, 'go1792', 'line', 7), (15, 'go2200', 'line', 8), (15, 'go625', 'neighbour', None), (15, 'go2203', 'optional', None), (15, 'go2090', 'line', 10), (15, 'go627', 'neighbour', None), (15, 'go397', 'neighbour', None), (15, 'go254', 'line', 12), (15, 'go1741', 'line', 13),
        (16, 'go2147', 'neighbour', None), (16, 'go2184', 'neighbour', None), (16, 'go2177', 'neighbour', None), (16, 'go3112', 'neighbour', None),
        (16, 'go2169', 'line', 14), (16, 'go1151', 'line', 15), (16, 'go2121', 'line', 16), (16, 'go1611', 'line', 17), (16, 'go2118', 'line', 18), (16, 'go4192', 'line', 19),
        # PLAN 4.2, 7.3: the line ends on the flat after 4192; kicker 2179 (112 m on, past the S-bend) and the branch 2127 with LONG_Triple_Pipes 2464 are options
        (17, 'go2179', 'optional', None), (17, 'go2127', 'optional', None), (17, 'go2464', 'optional', None),
        # the owner's playtest: every other feature of the scene within 45 m of the line that the pack does not carry (the 33 other ParkKickFeature08s,
        # pipes, boxes, ledges, wall rails, wallrides, two ShortStraightKickers), read straight from the scene: tools/threelines/scene_extract.py on
        # world_scenes_industrial.bundle with these ids, merged into petrov/scene_extract. The buildings' concrete stairs are left to the scenery.
        (17, 'go2477', 'neighbour', None), (17, 'go2144', 'neighbour', None), (17, 'go2108', 'neighbour', None), (17, 'go2080', 'neighbour', None), (17, 'go2886', 'neighbour', None), (17, 'go2088', 'neighbour', None), (17, 'go2104', 'neighbour', None), (17, 'go2083', 'neighbour', None), (17, 'go8296', 'neighbour', None), (17, 'go2716', 'neighbour', None), (17, 'go2146', 'neighbour', None), (17, 'go2176', 'neighbour', None), (17, 'go2195', 'neighbour', None), (17, 'go2715', 'neighbour', None), (17, 'go2163', 'neighbour', None), (17, 'go2707', 'neighbour', None), (17, 'go2194', 'neighbour', None), (17, 'go2074', 'neighbour', None), (17, 'go2191', 'neighbour', None), (17, 'go2882', 'neighbour', None), (17, 'go1146', 'neighbour', None), (17, 'go2885', 'neighbour', None), (17, 'go2136', 'neighbour', None), (17, 'go2181', 'neighbour', None), (17, 'go8693', 'neighbour', None), (17, 'go8706', 'neighbour', None), (17, 'go2143', 'neighbour', None), (17, 'go2156', 'neighbour', None), (17, 'go467', 'neighbour', None), (17, 'go2160', 'neighbour', None), (17, 'go2199', 'neighbour', None), (17, 'go1642', 'neighbour', None), (17, 'go1205', 'neighbour', None), (17, 'go351', 'neighbour', None), (17, 'go1125', 'neighbour', None), (17, 'go8703', 'neighbour', None), (17, 'go1107', 'neighbour', None), (17, 'go2096', 'neighbour', None), (17, 'go3109', 'neighbour', None), (17, 'go3115', 'neighbour', None), (17, 'go2193', 'neighbour', None), (17, 'go2086', 'neighbour', None), (17, 'go2085', 'neighbour', None), (17, 'go347', 'neighbour', None), (17, 'go2130', 'neighbour', None), (17, 'go317', 'neighbour', None), (17, 'go3700', 'neighbour', None), (17, 'go2713', 'neighbour', None), (17, 'go2708', 'neighbour', None), (17, 'go2710', 'neighbour', None), (17, 'go227', 'neighbour', None), (17, 'go2702', 'neighbour', None), (17, 'go2091', 'neighbour', None), (17, 'go1095', 'neighbour', None), (17, 'go2709', 'neighbour', None), (17, 'go2703', 'neighbour', None), (17, 'go2714', 'neighbour', None), (17, 'go2151', 'neighbour', None), (17, 'go2711', 'neighbour', None), (17, 'go2705', 'neighbour', None), (17, 'go2474', 'neighbour', None), (17, 'go2097', 'neighbour', None),
    ],
}
LINE_ID = {'peak': 'PEAK', 'maple': 'MAPLE', 'petrov': 'PETROV'}
SKIP_VIS = re.compile(r'Paint|Impost|MOLD|paint', re.I)


class Out:
    def __init__(self):
        self.meshes = {}  # key -> (V float32, F)
        self.checks = []

    def mesh(self, key, V, F):
        if key not in self.meshes:
            self.meshes[key] = (np.asarray(V, np.float32), np.asarray(F, np.int32))
        return key


def chain_caps(segs):
    return [dict(a=list(map(float, s['start'])), b=list(map(float, s['end'])), r=float(s['radius'])) for s in segs if s.get('active', True) and not s.get('trigger')]


# ------------------------------------------------------------------------------------------------ Peak Park
class Peak:
    def __init__(self):
        r = f'{ROOT}/peakpark_top'; self.r = r
        self.lf = {f['go']: f for f in json.load(open(f'{r}/line/line_features.json'))['features'] if f.get('go')}
        self.r2 = {q['go']: q for q in json.load(open(f'{r}/extra/authored_jumps_R2.json'))}
        self.r1 = {q['go']: q for q in json.load(open(f'{r}/extra/kicker_placements_R1.json'))}
        self.r3 = {q['go']: q for q in json.load(open(f'{r}/extra/rails_R3.json'))}
        self.bend = {}
        for q in json.load(open(f'{r}/extra/bend_rails_R3.json')):
            self.bend.setdefault(q['placement_go'], []).append(q)
        self.jumps = {q['go']: q for q in json.load(open(f'{r}/jumps.json'))['jumps'] if q.get('go')}
        self.pall = {q['go']: q for q in json.load(open(f'{r}/extra/placements_all.json'))}

    def world_obj(self, go):
        f = self.lf.get(go, {}).get('mesh', {}).get('world_file')
        if f: return f'{self.r}/{f}'
        d = f'{self.r}/extra/meshes_world'
        c = [x for x in os.listdir(d) if x.endswith(f'__go{go}.obj')]
        return f'{d}/{c[0]}' if c else None

    def record(self, go, O):
        name = (self.lf.get(go) or self.r2.get(go) or self.r1.get(go) or self.r3.get(go) or self.pall.get(go))['name']
        wm = next(src[go]['wm'] for src in (self.lf, self.r2, self.r1, self.r3, self.pall) if go in src and 'wm' in src[go]) # (rails_R3 rows carry none)
        parts, kind = [], 'shape'
        wobj = self.world_obj(go)
        baked = meshio.read_obj(wobj) if wobj else {}
        if go in self.r1:  # ParkKickFeature08: the COL mesh through root @ local (rotation -90 about x, scale 0.0254, at the root)
            q = self.r1[go]; kind = 'kicker'
            root = np.array(q['wm'], float).reshape(4, 4)
            for c in q['child_visual']:
                Rr = meshio.q2m(q['quat_xyzw']); Rc = meshio.q2m(c['world_quat'])
                L = np.eye(4); L[:3, :3] = np.round(Rr.T @ Rc, 6) * c['rel_scale'][0]
                M = root @ L
                el = [e for e in q['elements'] if e.get('target_transform') == c['name']]
                if not el: continue
                V, F = meshio.one_mesh(f'{self.r}/extra/{el[0]["original_mesh_file"]}')
                key = O.mesh('pk:' + os.path.basename(el[0]['original_mesh_file'])[:-4], V, F)
                if c['name'].endswith('_COL'):
                    parts.append(dict(role='ground', shape='mesh', mesh=key, matrix=M.reshape(-1).tolist()))
                else:
                    g = [k for k in baked if k.startswith(c['name'] + '__go')]
                    if g: O.checks.append(check(f'PEAK-go{go}', c['name'], V, M, baked[g[0]][0]))
        elif go in self.r2:  # authored shapes and take-offs: each collider mesh through root @ TRS(rel)
            q = self.r2[go]
            kind = 'kicker' if re.search('Takeoff|Kicker|QP', q['name']) else 'shape'
            root = np.array(q['wm'], float).reshape(4, 4)
            for m in q['meshes']:
                if not m.get('collider_file'): continue
                M = root @ meshio.trs(m['rel_pos'], m['rel_quat'], m['rel_scale'])
                V, F = meshio.one_mesh(f'{self.r}/extra/{m["collider_file"]}')
                key = O.mesh('pk:' + os.path.basename(m['collider_file'])[:-4], V, F)
                solid = self.lf.get(go, {}).get('solid', True)
                parts.append(dict(role='ground' if solid else 'visual', shape='mesh', mesh=key, matrix=M.reshape(-1).tolist()))
                g = [k for k in baked if k.startswith(re.sub(r'[^A-Za-z0-9]', '_', m['child']) + '__go') or k.endswith(f'__go{m["go"]}')]
                if g: O.checks.append(check(f'PEAK-go{go}', m['child'], V, M, baked[g[0]][0]))
        if go in self.r3:
            kind = 'rail'
            for ci, ch in enumerate(self.r3[go]['chains']):
                for si, c in enumerate(chain_caps(ch['segments'])):
                    parts.append(dict(role='rail', shape='capsule', chain=ci, segment_index=si, capsule=c))
        lfr = self.lf.get(go, {}).get('rail')
        if lfr and not any(p['role'] == 'rail' for p in parts):
            kind = 'rail'
            for ci, ch in enumerate(lfr['chains']):
                for si, c in enumerate(chain_caps(ch['segments'])):
                    parts.append(dict(role='rail', shape='capsule', chain=ci, segment_index=si, capsule=c))
        # drawn bodies: the baked world groups that are not a collider already built (rail bodies, the fallen tree, molders), identity matrix
        built = {p.get('mesh') for p in parts}
        for g, (V, F) in baked.items():
            if SKIP_VIS.search(g): continue
            if kind in ('kicker', 'shape') and any(p['role'] in ('ground', 'visual') for p in parts): continue
            key = O.mesh('pkw:' + g, V, F)
            parts.append(dict(role='visual', shape='mesh', mesh=key, matrix=np.eye(4).reshape(-1).tolist()))
        rec = dict(src=f'go{go}', name=name, kind=kind, wm=wm, parts=parts)
        j = self.jumps.get(go)
        if j and kind == 'kicker':
            import ast
            bal = j.get('ballistic_landing_game'); bal = ast.literal_eval(bal) if isinstance(bal, str) else bal
            sim = j.get('sim'); sim = ast.literal_eval(sim) if isinstance(sim, str) else sim
            gh = j.get('ghost'); gh = ast.literal_eval(gh) if isinstance(gh, str) else gh
            rec['takeoff'] = dict(launch_xyz=j['launch_xyz'], lip_xyz=j['lip_xyz'], forward_xz=j['forward_xz'], heading_deg=j['heading_deg_from_north'],
                                  angle_deg=j['launch_angle_deg'], lip_angle_deg=j['lip_angle_deg'], width_m=j['width_m'], length_m=j['length_m'],
                                  lip_height_m=j['lip_height_above_terrain_m'], v_real=(sim or {}).get('v_takeoff_mps'), flights=bal, sim=sim, ghost=gh, source='peakpark_top/jumps.json')
        return rec


def check(rid, part, V, M, W):
    """PLAN 9.2: the pack's local mesh through our matrix against the pack's baked world copy (same vertex count, same order)."""
    if len(V) != len(W):
        return dict(id=rid, part=part, ok=None, note=f'vertex counts differ ({len(V)} local, {len(W)} baked)')
    d = np.abs(meshio.apply(M, V) - W).max()
    return dict(id=rid, part=part, n=len(V), max_m=float(d), ok=bool(d < 1e-3))


# scenery (not in the plan's census, found by the picture check): rocks, pillars, flags, eagles, frames, houses, billboards within the line's 40 m core.
# Drawn from their own baked world meshes (LOD0 only: no LOD1, Simplification or impostor copies), no collision (reported: the pack gives their colliders as
# boxes and hulls; none stands on the ridden line).
SCENERY = re.compile(r'Rock|Pillar|Flags|Eagle|Frame_|House|Helipad|billboard|Floor_0')
LOD_DUP = re.compile(r'LOD[1-9]|Simplification|Impostor', re.I)


def peak_scenery(R, O, core=40.0):
    path = packs.peak()['path']
    out = []
    for go, q in sorted(R.pall.items()):
        if q.get('active_in_hierarchy') in (False, 'False') or not SCENERY.search(q['prefab_name']): continue
        p = json.loads(q['pos']) if isinstance(q['pos'], str) else q['pos']
        if np.hypot(path[:, 0] - p[0], path[:, 2] - p[2]).min() > core: continue
        wobj = R.world_obj(go)
        if not wobj: continue
        parts = []
        # a child whose mesh is a lower LOD (its mesh name says Simplification, LOD1, Impostor) is a duplicate of the LOD0 body
        ch = q['children'] if isinstance(q['children'], list) else __import__('ast').literal_eval(q['children'])
        dup = {re.sub(r'[^A-Za-z0-9]+', '_', c['name']) for c in ch if LOD_DUP.search(c.get('mesh_name') or '') or LOD_DUP.search(c['name'])}
        for g, (V, F) in meshio.read_obj(wobj).items():
            if SKIP_VIS.search(g) or LOD_DUP.search(g) or g.split('__go')[0] in dup or not len(F): continue
            parts.append(dict(role='visual', shape='mesh', mesh=O.mesh('pkw:' + g, V, F), matrix=np.eye(4).reshape(-1).tolist()))
        if parts:
            wm = json.loads(q['wm']) if isinstance(q['wm'], str) else q['wm']
            out.append(dict(src=f'go{go}', name=q['name'], kind='scenery', wm=wm, parts=parts))
    return out


# ------------------------------------------------------------------------------------------------ Maple Acres
class Maple:
    def __init__(self):
        r = f'{ROOT}/maple/maple_lower_datapack'; self.r = r
        self.pl = {q['cat_index']: q for q in json.load(open(f'{r}/placements_lower_area.json'))}
        self.r3 = {q['cat_index']: q for q in json.load(open(f'{r}/rails_R3.json'))}
        self.jumps = {q['cat_index']: q for q in json.load(open(f'{r}/jumps.json'))['jumps']}
        self.r1 = {q['go']: q for q in json.load(open(f'{r}/kicker_placements_R1.json'))}

    def record(self, ci, O):
        q = self.pl[ci]
        parts, kind = [], {'rail': 'rail', 'kicker_authored': 'kicker', 'kicker_param': 'kicker', 'shape': 'shape', 'street_furniture': 'roof', 'furniture': 'roof',
                           'gate': 'gate', 'landing_stamp': 'stamp'}[q['kind']]
        meshes = q['meshes']
        if q['kind'] == 'kicker_param':
            meshes = self.r1[q['go']]['meshes']
        cols = [m for m in meshes if m['role'] == 'collider' and m.get('file') and m.get('active', True)]
        for m in cols:
            V, F = meshio.one_mesh(f'{self.r}/{m["file"]}')
            key = O.mesh('ma:' + os.path.basename(m['file'])[:-4], V, F)
            role = 'ground' if kind in ('kicker', 'shape') else 'roof'
            # PLAN 7.6: a mesh with a MeshTerrainMolder is not a ride surface (Rail Platform 01 (158): its top lies 5.9 m under to 2.1 m over the
            # terrain the rider rides); it is drawn only. (A parametric kicker's COL, from kicker_placements_R1, is not affected.)
            if 'MeshTerrainMolder' in (q.get('components') or []) and q['kind'] != 'kicker_param': role = 'visual'
            parts.append(dict(role=role, shape='mesh', mesh=key, matrix=m['world_matrix']))
        if ci in self.r3:
            kind = 'rail'
            for chi, ch in enumerate(self.r3[ci]['chains']):
                for si, c in enumerate(chain_caps(ch['segments'])):
                    parts.append(dict(role='rail', shape='capsule', chain=chi, segment_index=si, capsule=c))
        # drawn bodies: render meshes with a file that are not a collider (rail bodies, gates, the sign)
        colfiles = {m['file'] for m in cols}
        for m in q['meshes']:
            if m['role'] != 'render' or not m.get('file') or m['file'] in colfiles or SKIP_VIS.search(m.get('name') or '') or not m.get('active', True): continue
            # a deformed rail's undeformed spline template (the shared RailSectionTube mesh: 53 m long at 149's matrix); its baked Tube_Deformed copy is drawn
            if re.search(r'RailSectionTube', m['file']): continue
            V, F = meshio.one_mesh(f'{self.r}/{m["file"]}')
            key = O.mesh('ma:' + os.path.basename(m['file'])[:-4], V, F)
            parts.append(dict(role='visual', shape='mesh', mesh=key, matrix=m['world_matrix']))
        if q['kind'] == 'landing_stamp':
            # static-batched in the scene (no mesh file in the pack): the world-space submesh of its Combined Mesh, extracted from the scene bundle
            # (tools/threelines/combined.py); its top equals the pack's landing_stamp layer at every 0.5 m cell. A ride surface (the pack's ride_surface)
            V, F = meshio.one_mesh(f'{ROOT}/maple/stamps_extracted/stamp_cat{ci}.obj')
            key = O.mesh(f'ma:stamp_cat{ci}', V, F)
            parts.append(dict(role='ground', shape='mesh', mesh=key, matrix=np.eye(4).reshape(-1).tolist()))
        rec = dict(src=f'cat{ci}', name=q['name'], kind=kind, wm=q['wm'], parts=parts)
        j = self.jumps.get(ci)
        if j and kind == 'kicker':
            rec['takeoff'] = dict(launch_xyz=j['lip_xyz'], lip_xyz=j['lip_xyz'], forward_xz=j['forward_xz'], heading_deg=j['heading_deg_from_north'], angle_deg=j['lip_angle_deg'],
                                  lip_angle_deg=j['lip_angle_deg'], width_m=j['width_m'], length_m=j['length_m'], lip_height_m=j['lip_height_above_terrain_m'],
                                  v_real=None, flights=j.get('ballistic_landing'), source='maple_lower_datapack/jumps.json')
        return rec


# ------------------------------------------------------------------------------------------------ Petrov
def box_mesh():
    V = np.array([[x, y, z] for x in (-.5, .5) for y in (-.5, .5) for z in (-.5, .5)], np.float32)
    F = np.array([[0, 1, 3], [0, 3, 2], [4, 6, 7], [4, 7, 5], [0, 4, 5], [0, 5, 1], [2, 3, 7], [2, 7, 6], [0, 2, 6], [0, 6, 4], [1, 5, 7], [1, 7, 3]], np.int32)
    return V, F


def tube_mesh(n=12):
    """A unit capsule's body along z: radius 1, z from -0.5 to 0.5, closed ends (scaled per collider: the hemispheres are left out)."""
    a = np.linspace(0, 2 * np.pi, n, endpoint=False)
    ring = np.c_[np.cos(a), np.sin(a)]
    V = np.r_[np.c_[ring, np.full(n, -.5)], np.c_[ring, np.full(n, .5)], [[0, 0, -.5], [0, 0, .5]]].astype(np.float32)
    F = []
    for i in range(n):
        j = (i + 1) % n
        F += [[i, j, n + j], [i, n + j, n + i], [2 * n, j, i], [2 * n + 1, n + i, n + j]]
    return V, np.array(F, np.int32)


def scene_capsule(e, c):
    """A CapsuleCollider's axis ends in world (the hemisphere centres, as the pack's rails_R3 gives them: exact on 3712) and its world radius."""
    M = np.array(e['wm'], float).reshape(4, 4); ax = np.eye(3)[c['direction']]; cc = np.array(c['center'], float)
    half = max(c['height'] / 2 - c['radius'], 0)
    sc = np.linalg.norm(M[:3, :3], axis=0); r = c['radius'] * max(sc[i] for i in range(3) if i != c['direction'])
    return (M @ np.r_[cc - ax * half, 1])[:3], (M @ np.r_[cc + ax * half, 1])[:3], float(r)


def chain_up(caps, join=1.0):
    """Capsules into chains in riding order: each chain grows from either end by the nearest free capsule end within `join` m."""
    free = list(caps); chains = []
    while free:
        ch = [free.pop(0)]
        while True:
            best = None
            for i, (a, b, r) in enumerate(free):
                for end, (p, q) in (('tail', (a, b)), ('tail', (b, a)), ('head', (b, a)), ('head', (a, b))):
                    ref = ch[-1][1] if end == 'tail' else ch[0][0]
                    d = np.linalg.norm((p if end == 'tail' else q) - ref)
                    if d <= join and (best is None or d < best[0]): best = (d, i, end, p, q)
            if not best: break
            _, i, end, p, q = best; r = free.pop(i)[2]
            if end == 'tail': ch.append((p, q, r))
            else: ch.insert(0, (p, q, r))
        chains.append(ch)
    return chains


class Petrov:
    """Line features from the pack (line.json, kicker_placements_R1, rails_R3, baked world OBJs). Every ParkKickFeature08 also from the scene itself
    (petrov/scene_extract, tools/threelines/scene_extract.py on world_scenes_industrial.bundle): its COL's world matrix from the Transform chain.
    The COL sits at the Model's origin while the visual may carry an offset of -0.5 Model units (2077, 2126, 2161, 2200, 2090: 2.4 to 8.5 cm), so the
    COL does not take the visual's matrix. The pack's take-off profiles were measured on the true COL (within 1.6 cm), so they stand."""
    def __init__(self):
        r = f'{ROOT}/petrov/petrov_datapack'; self.r = r
        self.line = {f['go']: f for f in json.load(open(f'{r}/line.json'))['features']}
        self.r1 = {q['go']: q for q in json.load(open(f'{r}/kicker_placements_R1.json'))}
        self.r3 = {q['go']: q for q in json.load(open(f'{r}/rails_R3.json'))}
        self.r2 = {q['go']: q for q in json.load(open(f'{r}/authored_jumps_R2.json'))}
        self.fur = {q['go']: q for q in json.load(open(f'{r}/furniture_within_25m.json'))}
        X = f'{ROOT}/petrov/scene_extract'; self.X = X
        self.scene = {int(k): v for k, v in json.load(open(f'{X}/placements.json')).items()}
        self.terrain = packs.petrov()['terrain']

    def pkf(self, go):
        E = {e['name']: e for e in self.scene.get(go, [])}
        return E if 'ParkKickFeature03_COL' in E else None

    def derived_takeoff(self, go, W, F):
        """A ParkKickFeature08 with no take-off in the pack: its lip from its own COL, the pack's way (riding axis = the root's local axis that 2077's
        pack axis gives; centreline at mid width; lip at the profile's top; angle over the last 3 m). On 2077 and 2107 this lands within 0.4 m and
        1.6 degrees of the pack's own numbers."""
        R = lambda g: (lambda M: M / np.linalg.norm(M, axis=0))(np.array(self.scene[g][0]['wm'], float).reshape(4, 4)[:3, :3])
        if self.pkf(go):
            ax = R(go) @ (R(2077).T @ np.array([-0.3633, 0, 0.9317])); a = np.array([ax[0], ax[2]])
        else:  # another kicker (ShortStraightKicker 3112): the riding axis is up its top's slope (a plane fitted to the top over a 0.25 m grid)
            lo, hi = W[:, [0, 2]].min(0), W[:, [0, 2]].max(0)
            G = [(x, z, meshio.top_at(W, F, x, z)) for x in np.arange(lo[0], hi[0], 0.25) for z in np.arange(lo[1], hi[1], 0.25)]
            G = np.array([g for g in G if not np.isnan(g[2])])
            a = np.linalg.lstsq(np.c_[G[:, 0], G[:, 1], np.ones(len(G))], G[:, 2], rcond=None)[0][:2]
        a = a / np.linalg.norm(a); n = np.array([-a[1], a[0]])
        xz = W[:, [0, 2]]; pn, pa = xz @ n, xz @ a; cn = (pn.min() + pn.max()) / 2
        ss = np.arange(pa.min() - 0.1, pa.max() + 0.1, 0.05)
        h = np.array([meshio.top_at(W, F, *(a * s + n * cn)) for s in ss]); ok = ~np.isnan(h); ss, h = ss[ok], h[ok]
        i = int(np.argmax(h)); lip = a * ss[i] + n * cn; y3 = np.interp(ss[i] - 3, ss, h)
        lxyz = [float(lip[0]), float(h[i]), float(lip[1])]
        return dict(launch_xyz=lxyz, lip_xyz=lxyz, forward_xz=a.tolist(), heading_deg=float(np.degrees(np.arctan2(a[0], a[1])) % 360),
                    angle_deg=float(np.degrees(np.arctan2(h[i] - y3, 3))), lip_angle_deg=float(np.degrees(np.arctan2(h[i] - y3, 3))), width_m=float(pn.max() - pn.min()),
                    length_m=float(ss[i] - ss[0]), lip_height_m=float(h[i] - self.terrain.y(lip[0], lip[1])), v_real=None, flights=None,
                    source='derived from the COL (petrov/scene_extract), no pack take-off')

    def from_scene(self, go, parts, O):
        """A placement the pack has no meshes or rails for (WallRAIL 2881, Flat pipe 1721, RoofRail 209), straight from the scene: every active,
        enabled, non-trigger collider at its world matrix (a box as a box, a capsule with a Rail script as a rail capsule, any other capsule as a solid
        tube, a mesh collider as its mesh), and every renderer's own triangles (a static-batched one from its Combined Mesh) drawn."""
        caps = []
        for e in self.scene[go]:
            if not e['active']: continue
            M = np.array(e['wm'], float).reshape(4, 4); scripts = {c.get('script') for c in e['comps'] if c['type'] == 'MonoBehaviour'}
            for c in e['comps']:
                if c.get('enabled') is False or c.get('trigger'): continue
                if c['type'] == 'BoxCollider':
                    T = np.eye(4); T[:3, :3] = np.diag(c['size']); T[:3, 3] = c['center']
                    parts.append(dict(role='roof', shape='mesh', mesh=O.mesh('pv:box', *box_mesh()), matrix=(M @ T).reshape(-1).tolist(), src_go=e['go']))
                elif c['type'] == 'CapsuleCollider':
                    a, b, r = scene_capsule(e, c)
                    if 'Rail' in scripts: caps.append((a, b, r)); continue
                    L = np.linalg.norm(b - a); z = (b - a) / L; x = np.cross([0, 1, 0], z); x = x / np.linalg.norm(x) if np.linalg.norm(x) > 1e-6 else np.array([1., 0, 0]); y = np.cross(z, x)
                    T = np.eye(4); T[:3, 0], T[:3, 1], T[:3, 2], T[:3, 3] = x * r, y * r, z * L, (a + b) / 2
                    parts.append(dict(role='roof', shape='mesh', mesh=O.mesh('pv:tube', *tube_mesh()), matrix=T.reshape(-1).tolist(), src_go=e['go']))
                elif c['type'] == 'MeshCollider' and c.get('mesh') and not SKIP_VIS.search(c['mesh'][1]):
                    z = np.load(f'{self.X}/{c["mesh"][0]}.npz')
                    parts.append(dict(role='ground' if re.search('Kicker', e['name']) else 'roof', shape='mesh', mesh=O.mesh('pvs:' + c['mesh'][0], z['v'], z['f']), matrix=M.reshape(-1).tolist(), src_go=e['go']))
                elif c['type'] == 'MeshRenderer' and c.get('enabled') and not SKIP_VIS.search(e['name']) and not LOD_DUP.search(e['name']):
                    if c.get('world_mesh'):
                        z = np.load(f'{self.X}/{c["world_mesh"]}.npz')
                        # LONG_Triple_Pipes' Cyl colliders point into another asset file this extract does not read: its pipes body stands in for them, as the
                        # pack does for 2466 (solid, the rail capsule on top)
                        parts.append(dict(role='roof' if e['name'] == 'pipes_models' else 'visual', shape='mesh', mesh=O.mesh('pvs:' + c['world_mesh'], z['v'], z['f']), matrix=np.eye(4).reshape(-1).tolist(), src_go=e['go']))
                    else:
                        mf = [x for x in e['comps'] if x['type'] == 'MeshFilter' and x.get('mesh')]
                        if mf and not mf[0]['mesh'][1].startswith('Combined Mesh') and not LOD_DUP.search(mf[0]['mesh'][1]):
                            z = np.load(f'{self.X}/{mf[0]["mesh"][0]}.npz')
                            parts.append(dict(role='visual', shape='mesh', mesh=O.mesh('pvs:' + mf[0]['mesh'][0], z['v'], z['f']), matrix=M.reshape(-1).tolist(), src_go=e['go']))
        for chi, ch in enumerate(chain_up(caps)):
            for si, (a, b, r) in enumerate(ch):
                parts.append(dict(role='rail', shape='capsule', chain=chi, segment_index=si, capsule=dict(a=a.tolist(), b=b.tolist(), r=r)))
        return 'rail' if caps else 'kicker' if any(p['role'] == 'ground' for p in parts) else 'roof'

    def record(self, go, O):
        f = self.line.get(go) or (dict(self.fur[go], kind=self.fur[go]['feature_kind'], wm=self.scene[go][0]['wm']) if go in self.fur else
                                   dict(name=self.scene[go][0]['name'], kind='scene', wm=self.scene[go][0]['wm']))
        parts, kind = [], {'kicker': 'kicker'}.get(f['kind'], 'roof')
        baked = meshio.read_obj(f'{self.r}/{f["world_obj"]}') if f.get('world_obj') else {}
        E = self.pkf(go); rec_t = None
        if E:
            kind = 'kicker'
            Mc = np.array(E['ParkKickFeature03_COL']['wm'], float).reshape(4, 4); Mv = np.array(E['ParkKickFeature03']['wm'], float).reshape(4, 4)
            Vc, Fc = meshio.one_mesh(f'{self.r}/meshes/ParkKickFeature08_COL__shared_845.obj')
            key = O.mesh('pv:ParkKickFeature08_COL__shared_845', Vc, Fc)
            parts.append(dict(role='ground', shape='mesh', mesh=key, matrix=Mc.reshape(-1).tolist()))
            g = [k for k in baked if 'ParkKickFeature03' in k and 'MOLD' not in k]
            if g:  # PLAN 9.2: the visual through its own scene matrix against the pack's baked world copy
                V, _ = meshio.one_mesh(f'{self.r}/meshes/ParkKickFeature08__shared_844.obj')
                O.checks.append(check(f'PETROV-go{go}', 'ParkKickFeature03 (scene matrix)', V, Mv, baked[g[0]][0]))
            if go in self.r1:
                t = self.r1[go]['takeoff']
                rec_t = dict(launch_xyz=t['lip_xyz'], lip_xyz=t['lip_xyz'], forward_xz=t['axis_xz'], heading_deg=float(np.degrees(np.arctan2(*t['axis_xz'])) % 360),
                             angle_deg=t['lip_angle_deg'], lip_angle_deg=t['lip_angle_deg'], width_m=t['width_m'], length_m=t['ramp_length_m'], lip_height_m=t['lip_height_above_terrain_m'],
                             v_real=(f.get('sim') or {}).get('speed_takeoff_m_s') or (f.get('sim') or {}).get('takeoff_speed_m_s'), flights=t.get('ballistic_landing'), source='petrov_datapack/kicker_placements_R1.json')
            else:
                rec_t = self.derived_takeoff(go, meshio.apply(Mc, Vc), Fc)
        elif not baked and go in self.scene:
            kind = self.from_scene(go, parts, O)
            if kind == 'kicker':
                gp = [p for p in parts if p['role'] == 'ground'][0]; V, F = O.meshes[gp['mesh']]
                rec_t = self.derived_takeoff(go, meshio.apply(np.array(gp['matrix'], float).reshape(4, 4), V.astype(float)), F)
        else:
            for g, (V, F) in baked.items():
                if SKIP_VIS.search(g): continue
                key = O.mesh('pvw:' + os.path.basename(f['world_obj'])[:-4] + ':' + g, V, F)
                # a decal (painted marks laid on the stairs and walls; no collider in the game) is drawn, not ridden
                parts.append(dict(role='visual' if re.search('Decal', g) else 'roof', shape='mesh', mesh=key, matrix=np.eye(4).reshape(-1).tolist()))
        if go in self.r3:
            kind = 'rail' if kind == 'roof' and not re.search('Stair|Garden', f['name']) else kind
            for chi, ch in enumerate(self.r3[go]['chains']):
                for si, c in enumerate(chain_caps(ch['segments'])):
                    parts.append(dict(role='rail', shape='capsule', chain=chi, segment_index=si, capsule=c))
        wm = f['wm']; wm = json.loads(wm) if isinstance(wm, str) else wm
        rec = dict(src=f'go{go}', name=f['name'], kind=kind, wm=wm, parts=parts)
        if rec_t: rec['takeoff'] = rec_t
        sim = f.get('sim') if go in self.line else None  # the pack's line simulation from rest (PLAN 9.4: Petrov's reference)
        if sim: rec['pack_sim'] = {k: sim.get(k) for k in ('speed_entry_m_s', 'speed_exit_m_s', 't_entry_s', 't_exit_s', 'takeoff_speed_m_s', 'air_time_s', 'air_distance_m')}
        return rec


# ------------------------------------------------------------------------------------------------ the block move
def move_record(rec, B, base):
    """Every world matrix, capsule end and take-off point through the block (B.matrix4 with dy = (units - base) * SCALE)."""
    T = B.matrix4().copy(); T[1, 3] = (B.units - base) * SCALE
    P = lambda p: (T @ np.r_[np.asarray(p, float), 1])[:3].tolist()
    for p in rec['parts']:
        if p['shape'] == 'mesh':
            p['matrix'] = (T @ np.asarray(p['matrix'], float).reshape(4, 4)).reshape(-1).tolist()
        else:
            p['capsule'] = dict(a=P(p['capsule']['a']), b=P(p['capsule']['b']), r=p['capsule']['r'])
    rec['wm_source'] = rec.pop('wm')
    rec['wm'] = (T @ np.asarray(rec['wm_source'], float).reshape(4, 4)).reshape(-1).tolist()
    t = rec.get('takeoff')
    if t:
        for k in ('launch_xyz', 'lip_xyz'):
            t[k + '_source'] = t[k]; t[k] = P(t[k])
        t['heading_deg_source'] = t['heading_deg']; t['heading_deg'] = B.heading(t['heading_deg'])
        f = np.asarray(t['forward_xz'], float); t['forward_xz'] = (B.R @ f).tolist()
    rec['block'] = dict(T=T.reshape(-1).tolist())
    return rec


def main(outdir):
    meta = json.load(open(f'{outdir}/composite.json'))
    base = meta['base_units']
    P_all = packs.all_packs(); B_all = dict(zip([p['id'] for p in P_all], blocks_for(P_all)))
    O = Out()
    readers = {'peak': Peak(), 'maple': Maple(), 'petrov': Petrov()}
    recs = []
    for line, rows in SELECT.items():
        R = readers[line]
        for step, src, role, order in rows:
            key = int(src[2:]) if src.startswith('go') else int(src[3:])
            rec = R.record(key, O)
            rec.update(id=f'{LINE_ID[line]}-{src}', line=line, role=role, order=order, step=step)
            recs.append(move_record(rec, B_all[line], base))
    for rec in peak_scenery(readers['peak'], O):
        rec.update(id=f'PEAK-{rec["src"]}', line='peak', role='scenery', order=None, step=3)
        recs.append(move_record(rec, B_all['peak'], base))
    spec = dict(version=1, map='threelines', scale=SCALE, frame=dict(origin_xz=[0, 0], u_pz=[0, 1], r_px=[1, 0], bearing_deg=0, y0=-base * SCALE),
                composite=meta, records=recs)
    json.dump(spec, open(f'{outdir}/threelines_spec.json', 'w'))
    np.savez_compressed(f'{outdir}/threelines_geom.npz', **{f'mesh/{k}/v': v for k, (v, f) in O.meshes.items()}, **{f'mesh/{k}/f': f for k, (v, f) in O.meshes.items()})
    json.dump(O.checks, open(f'{outdir}/mesh_check.json', 'w'), indent=1)
    from collections import Counter
    print('records', len(recs), Counter(r['kind'] for r in recs), 'meshes', len(O.meshes))
    bad = [c for c in O.checks if c.get('ok') is False]
    print('mesh checks', len(O.checks), 'ok', sum(1 for c in O.checks if c.get('ok')), 'bad', [(c['id'], c['part'], round(c['max_m'], 5)) for c in bad][:10],
          'n/a', [(c['id'], c['note']) for c in O.checks if c.get('ok') is None][:5])
    for r in recs:
        if not r['parts']: print('NO PARTS', r['id'], r['name'])


if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else '.')
