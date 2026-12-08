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
    ],
    'maple': [
        (8, 'cat138', 'line', 1), (8, 'cat136', 'optional', None), (8, 'cat134', 'line', 2), (8, 'cat84', 'neighbour', None), (8, 'cat81', 'neighbour', None), (8, 'cat82', 'neighbour', None),
        (8, 'cat83', 'neighbour', None), (8, 'cat41', 'neighbour', None), (8, 'cat42', 'neighbour', None), (8, 'cat108', 'neighbour', None), (8, 'cat65', 'neighbour', None),
        (9, 'cat123', 'line', 3), (9, 'cat147', 'line', 4), (9, 'cat158', 'neighbour', None), (9, 'cat149', 'neighbour', None), (9, 'cat58', 'neighbour', None), (9, 'cat33', 'neighbour', None),
        (10, 'cat186', 'line', 5), (10, 'cat18', 'neighbour', None), (10, 'cat4', 'neighbour', None),
        (11, 'cat155', 'line', 6), (11, 'cat22', 'neighbour', None), (11, 'cat88', 'neighbour', None), (11, 'cat49', 'line', 8), (11, 'cat156', 'optional', None),
        (12, 'cat161', 'neighbour', None), (12, 'cat164', 'neighbour', None), (12, 'cat167', 'neighbour', None), (12, 'cat0', 'neighbour', None),
    ],
    'petrov': [
        (13, 'go2077', 'line', 1), (13, 'go2466', 'line', 2), (13, 'go2107', 'line', 3),
        (14, 'go2129', 'line', 4), (14, 'go2126', 'line', 5), (14, 'go3712', 'line', 6),
        (15, 'go1792', 'line', 7), (15, 'go2200', 'line', 8), (15, 'go625', 'line', 9), (15, 'go2090', 'optional', 10), (15, 'go397', 'line', 11), (15, 'go254', 'line', 12), (15, 'go1741', 'line', 13),
        (16, 'go2169', 'line', 14), (16, 'go1151', 'line', 15), (16, 'go2121', 'line', 16), (16, 'go1611', 'line', 17), (16, 'go2118', 'line', 18), (16, 'go4192', 'line', 19),
        (17, 'go2179', 'optional', 20),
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
        wm = (self.lf.get(go) or self.r2.get(go) or self.r1.get(go) or self.r3.get(go) or self.pall.get(go))['wm']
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
class Petrov:
    def __init__(self):
        r = f'{ROOT}/petrov/petrov_datapack'; self.r = r
        self.line = {f['go']: f for f in json.load(open(f'{r}/line.json'))['features']}
        self.r1 = {q['go']: q for q in json.load(open(f'{r}/kicker_placements_R1.json'))}
        self.r3 = {q['go']: q for q in json.load(open(f'{r}/rails_R3.json'))}
        self.r2 = {q['go']: q for q in json.load(open(f'{r}/authored_jumps_R2.json'))}

    def record(self, go, O):
        f = self.line[go]
        parts, kind = [], {'kicker': 'kicker'}.get(f['kind'], 'roof')
        baked = meshio.read_obj(f'{self.r}/{f["world_obj"]}') if f.get('world_obj') else {}
        if go in self.r1:
            q = self.r1[go]; kind = 'kicker'
            # the COL and the visual are siblings under KickFixScale (one local transform: a quarter turn about x, scale 0.0254, and an offset of 0 or -0.5
            # root units that differs by placement): the visual's matrix is fitted to its baked world copy (exact to 0.14 mm) and the COL uses the same
            vis = [e for e in q['elements'] if e['element_type'] == 0][0]; col = [e for e in q['elements'] if e['element_type'] == 3][0]
            V, F = meshio.one_mesh(f'{self.r}/{vis["original_mesh_file"]}')
            g = [k for k in baked if 'ParkKickFeature03' in k and 'MOLD' not in k]
            M, err = meshio.fit_affine(V, baked[g[0]][0])
            O.checks.append(dict(id=f'PETROV-go{go}', part='ParkKickFeature03 (fitted: the COL takes this matrix)', n=len(V), max_m=err, ok=bool(err < 1e-3)))
            Vc, Fc = meshio.one_mesh(f'{self.r}/{col["original_mesh_file"]}')
            key = O.mesh('pv:' + os.path.basename(col['original_mesh_file'])[:-4], Vc, Fc)
            parts.append(dict(role='ground', shape='mesh', mesh=key, matrix=M.reshape(-1).tolist()))
            t = q['takeoff']
            rec_t = dict(launch_xyz=t['lip_xyz'], lip_xyz=t['lip_xyz'], forward_xz=t['axis_xz'], heading_deg=float(np.degrees(np.arctan2(*t['axis_xz'])) % 360),
                         angle_deg=t['lip_angle_deg'], lip_angle_deg=t['lip_angle_deg'], width_m=t['width_m'], length_m=t['ramp_length_m'], lip_height_m=t['lip_height_above_terrain_m'],
                         v_real=(f.get('sim') or {}).get('speed_takeoff_m_s') or (f.get('sim') or {}).get('takeoff_speed_m_s'), flights=t.get('ballistic_landing'), source='petrov_datapack/kicker_placements_R1.json')
        else:
            rec_t = None
            for g, (V, F) in baked.items():
                if SKIP_VIS.search(g): continue
                key = O.mesh('pvw:' + os.path.basename(f['world_obj'])[:-4] + ':' + g, V, F)
                parts.append(dict(role='roof', shape='mesh', mesh=key, matrix=np.eye(4).reshape(-1).tolist()))
        if go in self.r3:
            kind = 'rail' if kind == 'roof' and not re.search('Stair|Garden', f['name']) else kind
            for chi, ch in enumerate(self.r3[go]['chains']):
                for si, c in enumerate(chain_caps(ch['segments'])):
                    parts.append(dict(role='rail', shape='capsule', chain=chi, segment_index=si, capsule=c))
        rec = dict(src=f'go{go}', name=f['name'], kind=kind, wm=f['wm'], parts=parts)
        if rec_t: rec['takeoff'] = rec_t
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
