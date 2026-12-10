# The honest count of Shredders' rider clips in use (/mnt/project-files/animation-port/PLAN_REV.md section 11): by name,
# distinct, clearly visible when fired, and seen in typical play. Must print 55 / 55 / 55 / 55 on a3a8596b.
#   python3 -I tools/shredders/count_used.py /home/user/shx/animation/clips_summary.txt . [shots/census/ext-clips.json] [shots/census/all.json]
#   (the second argument is prototypes/junkyard; the census files come from tools/variants/census.mjs)
#   --verify  also re-check the TWIN and LOW lists by FK (whole-clip distance and largest change when fired), so they
#             cannot drift (needs /home/user/shredclips: gen_shredClips.py's data setup)
import re, sys, glob, os, json
argv = [a for a in sys.argv if a != '--verify']; verify = '--verify' in sys.argv
summ, root = argv[1], argv[2]
extmap = json.load(open(argv[3])) if len(argv) > 3 else {}    # { id: [clip, ...] }  (census.mjs)
cens = json.load(open(argv[4])) if len(argv) > 4 else {}      # { id: { typical: shownEpisodes, cut: bool } }
cens = cens.get('ids', cens) if isinstance(cens.get('ids'), dict) else cens   # census.mjs writes { ..., ids: {...} }
names = []
for l in open(summ):
    if 'HUMANOID' in l or 'len=' not in l: continue
    m = re.match(r'(\d+)_(.*?)\s+len=', l.rstrip('\n'))
    if m and m.group(2) != 'Skydancer_inflate': names.append(m.group(2))
assert len(names) == 225, len(names)
word = lambda n: re.compile(r'(?<![A-Za-z0-9_])' + re.escape(n) + r'(?![A-Za-z0-9_])')
NEW_TOOLS = {'gen_shredClips.py', 'shredFrames.py', 'fit_ext.mjs', 'count_used.py'}
old = [p for p in glob.glob(os.path.join(root, 'tools/shredders/*')) if os.path.isfile(p)
       and not os.path.basename(p).startswith('spec_') and os.path.basename(p) not in NEW_TOOLS]
old += [p for p in glob.glob(os.path.join(root, 'src/render/poseAnim/shred*Data*.js')) if '/shredClip' not in p]
txt = [open(p, errors='ignore').read() for p in old]
base = {n for n in names if any(word(n).search(t) for t in txt)}
shipped = set()
for p in glob.glob(os.path.join(root, 'src/render/poseAnim/shredClipData_*.js')):
    shipped |= set(re.findall(r"src['\"]?\s*:\s*['\"]([^'\"@]+)@", open(p).read()))
listed = {c for cl in extmap.values() for c in cl}
new = (shipped & listed) - base
TWIN = {'crailtweakleft', 'bsshifty', 'bsshiftyprepare', 'bsshiftyleft', 'bsshiftyright', 'bsshiftytweak',
        'bsshiftytweakright', 'boardTakeoffFB', 'armrightrot'}
LOW = {'methodleft', 'melonleft', 'crailleft', 'tailgrabprepare', 'muteprepare', 'stalefishprepare', 'crailprepare',
       'seatbeltprepare', 'stalefishtweakright', 'seatbelttweakleft', 'seatbelttweakright', 'spinRightSlow'}
cut = {c for i, v in cens.items() if v.get('cut') for c in extmap.get(i, [])}
distinct = new - TWIN
visible = distinct - LOW - cut
typical = {c for c in visible if any(cens.get(i, {}).get('typical', 0) >= 3 for i, cl in extmap.items() if c in cl)}
print(f'base {len(base)} (audit rule; 53 without crail/seatbelt pose-file names)')
print(f'by name   {len(base) + len(new)} / 225  (+{len(new)})')
print(f'distinct  {len(base) + len(distinct)} / 225  (+{len(distinct)})')
print(f'visible   {len(base) + len(visible)} / 225  (+{len(visible)})')
if cens: print(f'typical   {len(base)} + {len(typical)} / 225  (new clips seen >= 3 times in 30 min of the typical bot)')
print('names only in spec or comments, not counted:', sorted({n for n in names if n not in base and n not in new
      and any(word(n).search(open(p).read()) for p in glob.glob(os.path.join(root, 'tools/shredders/spec_*.json')))}))

if verify:
  # (the auditor's /tmp/aud/dup.py and the planner's /tmp/plan/gdelta.py methods, PLAN_REV.md 4.3) a twin: every one of
  # 8 evenly spaced frames within 2 cm of its partner's (9 joints in the board's frame); a [low] clip: its end's largest
  # channel change against the reference it is laid over (gen_shredPoses frame) under 0.15 m / rad, or for spinRightSlow
  # its joints within 0.15 m of spinLeftSlow mirrored
  sys.dont_write_bytecode = True
  sys.path.insert(0, os.path.join(os.path.abspath(root), 'tools', 'shredders'))
  import numpy as np
  import shredFrames
  C = shredFrames.clips(); fk = sys.modules['fk']; K = 0.037
  J = ['Bip01 Pelvis', 'Bip01 Head', 'Bip01 L Hand', 'Bip01 R Hand', 'Bip01 L Calf', 'Bip01 R Calf', 'Bip01 L Foot', 'Bip01 R Foot', 'Bip01 Spine2']
  def bf(n, t):
    c = C[n]; P = fk.pose(c, min(t, c['len'])); pb, qb = P['Snowboard']; R = fk.qmat(qb)
    return np.array([R.T @ (P[j][0] - pb) if j in P else np.full(3, np.nan) for j in J])
  # (mirrored along the board: the nose axis negated, L <-> R swapped; our z, as clipSample.mirror)
  def mir(a):
    b = a.copy(); b[:, 1] *= -1; b[[2, 3]] = b[[3, 2]]; b[[4, 5]] = b[[5, 4]]; b[[6, 7]] = b[[7, 6]]; return b
  d = lambda a, b: float(np.nanmax(np.linalg.norm(a - b, axis=1)))
  def same(a, b, k=8):
    L = min(C[a]['len'], C[b]['len']); return max(d(bf(a, L * i / (k - 1)), bf(b, L * i / (k - 1))) for i in range(k)) * K
  PAIRS = {'crailtweakleft': 'crailtweak', 'bsshifty': 'fsshifty', 'bsshiftyprepare': 'fsshiftyprepare', 'bsshiftyleft': 'fsshiftyleft',
           'bsshiftyright': 'fsshiftyright', 'bsshiftytweak': 'fsshiftytweak', 'bsshiftytweakright': 'bsshiftytweakleft',
           'boardTakeoffFB': 'jumpBoardFB', 'armrightrot': 'armleftrot'}
  bad = []
  for a, b in PAIRS.items():
    x = same(a, b); print('twin %-20s ~ %-18s %.3f m' % (a, b, x))
    if x > 0.02: bad.append('twin %s %.3f' % (a, x))
  board = shredFrames.load('board')['frame']
  CH = ['hipY', 'yaw', 'twist', 'bend', 'side', 'hLx', 'hLy', 'hLz', 'hRx', 'hRy', 'hRz']
  REFG = {'methodleft': 'method', 'melonleft': 'melon', 'crailleft': 'crail', 'tailgrabprepare': 'tailgrab', 'muteprepare': 'mute',
          'stalefishprepare': 'stalefish', 'crailprepare': 'crail', 'seatbeltprepare': 'seatbelt', 'stalefishtweakright': 'stalefish',
          'seatbelttweakleft': 'seatbelttweak', 'seatbelttweakright': 'seatbelttweak'}
  for n, g in REFG.items():
    base = board(g, min(0.33, C[g]['len']))[0]; f = board(n, C[n]['len'])[0]
    x = max(abs(f[k] - base[k]) for k in CH); print('low  %-20s vs %-10s %.3f' % (n, g, x))
    if x >= 0.15: bad.append('low %s %.3f' % (n, x))
  L = min(C['spinRightSlow']['len'], C['spinLeftSlow']['len'])
  x = max(d(bf('spinRightSlow', L * i / 7), mir(bf('spinLeftSlow', L * i / 7))) for i in range(8)) * K
  print('low  %-20s vs spinLeftSlow mirrored %.3f m' % ('spinRightSlow', x))
  if x >= 0.15: bad.append('low spinRightSlow %.3f' % x)
  print('verify:', 'ok' if not bad else 'DRIFT ' + ', '.join(bad))
