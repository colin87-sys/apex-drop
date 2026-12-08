# THREE LINES, PR 0: the 40 m neighbour census of PLAN 5.2. Every placement of each pack within 40 m of its line path, with its arc position s,
# its side offset, its kind and (for take-offs) the angle between its riding direction and the line. A placement is a candidate fill when it is a
# ridable feature (take-off, rail, box, ledge, stairs, pad, pipe, spine, wallride) and its riding direction is within 30 degrees of the path
# (or it has none: rails ride either way). The gaps of PLAN 5.3 are listed with the candidates that fall inside them.
#   python3 -I tools/threelines/census.py <out dir>      writes census.json and census.md
import sys, json, re
import numpy as np
import packs

FEATURE = re.compile(r'Jump Takeoff|ParkKick|Kicker|Rail|Pipe|Box|Ledge|Stair|Pad|Spine|Wallride|WallSlider|Slider|QP|Volcano|Crater|Mailbox|Tanker|Platform|Fallen|Bonk|Butter|Dome|Roller|Hip|Tree', re.I)
NOT = re.compile(r'stamp|paint|decal|impostor|molder|QSection|Landing lines|fence|flag|sign|net|tree_|pine|rock', re.I)


def arc(p):
    return np.r_[0, np.cumsum(np.hypot(np.diff(p[:, 0]), np.diff(p[:, 2])))]


def project(path, x, z):
    s = arc(path)
    d = np.hypot(path[:, 0] - x, path[:, 2] - z)
    k = int(d.argmin())
    a = path[max(k - 2, 0)]; b = path[min(k + 2, len(path) - 1)]
    t = np.array([b[0] - a[0], b[2] - a[2]]); t /= np.hypot(*t) or 1
    off = (x - path[k, 0]) * t[1] - (z - path[k, 2]) * t[0]  # + = right of the riding direction (x east, z north, seen from above)
    head = np.degrees(np.arctan2(t[0], t[1])) % 360
    return float(s[k]), float(d[k]), float(off), float(head)


def fwd_heading(wm):
    f = np.array([wm[2], wm[10]], float)  # the local +z axis in world xz
    return float(np.degrees(np.arctan2(f[0], f[1])) % 360) if np.hypot(*f) > 1e-9 else None


def rows_peak(P):
    r = f'{packs.ROOT}/peakpark_top'
    pl = json.load(open(f'{r}/extra/placements_all.json'))
    out = []
    for q in pl:
        if not q.get('active_in_hierarchy', True):
            continue
        out.append(dict(src=q['go'], key=f'go{q["go"]}', name=q['name'], pos=q['pos'], heading=fwd_heading(q['wm'])))
    return out, P['path'][160:-60], 159.1  # s counted from TP0 (the pre-roll is 159 m of path); the run-out is not the line


def rows_maple(P):
    r = f'{packs.ROOT}/maple/maple_lower_datapack'
    pl = json.load(open(f'{r}/placements_lower_area.json'))
    return [dict(src=q['cat_index'], key=f'cat{q["cat_index"]}', name=q['name'], pos=q['pos'], heading=fwd_heading(q['wm']), kind=q['kind'], active=q['active']) for q in pl], P['path'][52:], 0.0


def rows_petrov(P):
    r = f'{packs.ROOT}/petrov/petrov_datapack'
    f = json.load(open(f'{r}/furniture_within_25m.json'))
    out = [dict(src=q['go'], key=f'go{q["go"]}', name=q['name'], pos=q['pos'], heading=None, kind=q['feature_kind'] or q['role']) for q in f if q['name'] not in ('PETROV_VILLAGE_TOP', 'PETROV_VILLAGE_CENTRAL', 'PETROV_VILLAGE_LOW')]
    for q in P['line']['features']:
        out.append(dict(src=q['go'], key=f'go{q["go"]}', name=q['name'], pos=q['pos'], heading=None, kind=q['kind'], on_line=True))
    return out, P['full'], 0.0


GAPS = {  # PLAN 5.3, s on each line's own arc (Peak: from TP0; Maple: from the first rail; Petrov: from the start)
    'peak': [('1 to 2', 20, 98), ('2 to 3', 128, 178), ('5 to 6', 269, 388), ('8 to 9', 537, 654)],
    'maple': [('2 to 3', 25, 100), ('3 to 4', 100, 170), ('4 to 5', 170, 265), ('8 to finish', 390, 520)],
    'petrov': [('6 to 7', 152, 238), ('13 to 14', 365, 468), ('19 to 20', 614, 726)],
}


def main(outdir):
    res = {}
    md = ['# Three lines: 40 m neighbour census (PR 0)', '',
          'Every placement within 40 m of each line path (Petrov: the pack lists objects only to 25 m; see the note). `s` is metres along the line, `off` metres to the right (+) or left (-) of the riding direction, `dh` the angle between a placement\'s forward axis and the line (rails and stairs ride either way, so it is shown only for take-offs).', '']
    for P, fn in ((packs.peak(), rows_peak), (packs.maple(), rows_maple), (packs.petrov(), rows_petrov)):
        rows, path, s0 = fn(P)
        seen, lst = set(), []
        for q in rows:
            if q['key'] in seen: continue
            s, d, off, head = project(path, q['pos'][0], q['pos'][2])
            if d > 40: continue
            seen.add(q['key'])
            feat = bool(FEATURE.search(q['name'])) and not NOT.search(q['name'])
            dh = None
            if q.get('heading') is not None and re.search(r'Takeoff|ParkKick|Kicker|QP', q['name']):
                # ParkKickFeature08's riding direction is its local -z; Jump Takeoffs ride along local +z after their 90 degree x turn (the record's own forward_xz is preferred where the pack has it)
                hh = q['heading'] + (180 if re.search('ParkKick', q['name']) else 0)
                dh = ((hh - head + 180) % 360) - 180
            lst.append(dict(key=q['key'], name=q['name'], s=round(s, 1), dist=round(d, 1), off=round(off, 1), dh=None if dh is None else round(dh), feature=feat,
                            on_line=bool(q.get('on_line')), kind=q.get('kind')))
        lst.sort(key=lambda r: r['s'])
        gaps = []
        for name, a, b in GAPS[P['id']]:
            cand = [r for r in lst if a <= r['s'] <= b and r['feature'] and (r['dh'] is None or abs(r['dh']) <= 30)]
            gaps.append(dict(gap=name, s=[a, b], candidates=[f"{r['key']} {r['name']} (s {r['s']}, off {r['off']})" for r in cand]))
        res[P['id']] = dict(placements=lst, gaps=gaps)
        md += [f'## {P["name"]}', '', f'{len(lst)} placements within 40 m, {sum(r["feature"] for r in lst)} of them ridable features.', '',
               '| gap (PLAN 5.3) | s (m) | candidate fills within 40 m, riding direction within 30 degrees |', '|---|---|---|']
        for g in gaps:
            md.append(f"| {g['gap']} | {g['s'][0]} to {g['s'][1]} | {'; '.join(g['candidates']) or 'none'} |")
        md += ['', '| source | name | s | dist | off | dh |', '|---|---|---|---|---|---|']
        for r in lst:
            if r['feature']: md.append(f"| {r['key']} | {r['name']} | {r['s']} | {r['dist']} | {r['off']} | {'' if r['dh'] is None else r['dh']} |")
        md.append('')
    md += ['Note: the Petrov pack lists placements only to 25 m from its line (`furniture_within_25m.json`). Widening it to 40 m needs a new read of the Petrov scene (planned before the Petrov PRs).', '']
    json.dump(res, open(f'{outdir}/census.json', 'w'), indent=1)
    open(f'{outdir}/census.md', 'w').write('\n'.join(md))
    for k, v in res.items():
        print(k, len(v['placements']), [(g['gap'], len(g['candidates'])) for g in v['gaps']])


if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else '.')
