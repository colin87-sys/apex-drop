# The animation port's clip records (/mnt/project-files/animation-port/PLAN_REV.md 6.5, 6.6): Shredders' clips as our
# channels through the existing generators' own frame() functions (tools/shredders/shredFrames.py loads them without
# their file writes), with a reference delta, angle unwrap and a channel subset. Writes ONLY
# src/render/poseAnim/shredClipData_<b>.js, <b> from the spec's file name (spec_b1a.json -> shredClipData_b1a.js).
#
# Data setup (once per machine; the extract is untrusted data, read it with python3 -I):
#   mkdir -p /home/user/shredclips
#   python3 -I tools/shredders/conv_clips.py /home/user/shx/animation/raw/clips_all.json /home/user/shredclips/clips.json
#   cp tools/shredders/fk.py /home/user/shredclips/fk.py
#
# Run (from prototypes/junkyard):
#   python3 -I tools/shredders/gen_shredClips.py tools/shredders/spec_<b>.json [--out file]
#
# A spec is a JSON list of records:
#   { "key": "x.indy.leanToe", "clip": "indyright", "frame": "board" | "grab" | "snow" | "rail",
#     "at": "end" | [t, ...] | "n:K" | "loop:K",
#     "ref": {"clip": "indy", "t": 0.33, "mirror": false} | null,
#     "channels": ["hipX", ...] | null, "fit": "grip" | "legs" | null, ...anything else is copied through }
#   at   'end' the clip's last frame; [t...] those times (s, clamped to the clip); 'n:K' K frames at len*i/(K-1);
#        'loop:K' K frames at len*i/K (a loop, as gen_shredGround.loop)
#   ref  a delta record: every frame less that frame of `clip` (mirrored first when `mirror`), angles unwrapped to
#        (-pi, pi]; null: an absolute record
# Output: export const DATA = { key: { src: '<clip>@<t0>,<t1>,...', frame, at, delta, loop, fit, frames: [{ch: v}] } }
import json, math, os, sys
sys.dont_write_bytecode = True  # (no __pycache__ in tools/shredders)
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))  # (python3 -I leaves the script's folder off sys.path)
import shredFrames

# angles among the channels (unwrapped in deltas); the channels a mirror negates (variants.js SIDEWAYS)
ANGLES = {'yaw', 'twist', 'bend', 'lean', 'side', 'roll', 'bPitch', 'bYaw', 'bRoll', 'headY', 'headP'}
SIDEWAYS = {'twist', 'roll', 'side', 'yaw', 'bYaw', 'bRoll', 'headY'}
HANDS = ['hLx', 'hLy', 'hLz', 'hRx', 'hRy', 'hRz']


def unwrap(a):
  """into (-pi, pi]"""
  a = math.fmod(a, 2 * math.pi)
  if a > math.pi: a -= 2 * math.pi
  if a <= -math.pi: a += 2 * math.pi
  return a


def mirror(f):
  """ext/clipSample.js mirror(): the SIDEWAYS channels negated, the hands swapped L <-> R with z negated (index.js
  handToM; Shredders' SpinLeft / SpinRight arms agree, B0_NOTES.md)"""
  o = dict(f)
  for k in SIDEWAYS:
    if k in o: o[k] = -o[k]
  if all(k in f for k in HANDS):
    o['hLx'], o['hLy'], o['hLz'] = f['hRx'], f['hRy'], -f['hRz']
    o['hRx'], o['hRy'], o['hRz'] = f['hLx'], f['hLy'], -f['hLz']
  return o


def times(at, L):
  if at == 'end': return [L]
  if isinstance(at, list): return [min(max(0.0, float(t)), L) for t in at]
  kind, k = at.split(':'); k = int(k)
  if kind == 'n': return [L * i / (k - 1) for i in range(k)] if k > 1 else [0.0]
  if kind == 'loop': return [L * i / k for i in range(k)]
  raise ValueError('at: ' + str(at))


def record(r, F, C):
  fr = F[r['frame']]; L = C[r['clip']]['len']; ts = times(r.get('at', 'end'), L)
  ref = r.get('ref')
  base = None
  if ref:
    base = fr(ref['clip'], min(float(ref.get('t', 0)), C[ref['clip']]['len']))
    if ref.get('mirror'): base = mirror(base)
  out = []
  for t in ts:
    f = fr(r['clip'], t)
    if base is not None: f = {k: (unwrap(v - base[k]) if k in ANGLES else v - base[k]) for k, v in f.items() if k in base}
    if r.get('channels'): f = {k: v for k, v in f.items() if k in r['channels']}
    out.append({k: round(float(v), 4) for k, v in f.items()})
  rec = {'src': '%s@%s' % (r['clip'], ','.join('%g' % round(t, 4) for t in ts)), 'frame': r['frame'], 'at': r.get('at', 'end'),
         'delta': base is not None, 'loop': isinstance(r.get('at'), str) and r['at'].startswith('loop:'),
         'fit': r.get('fit'), 'frames': out}
  if ref: rec['ref'] = '%s@%g%s' % (ref['clip'], float(ref.get('t', 0)), ' mirrored' if ref.get('mirror') else '')
  for k, v in r.items():
    if k not in ('key', 'clip', 'frame', 'at', 'ref', 'channels', 'fit'): rec[k] = v
  return rec


def main(argv):
  spec_path = argv[1]
  name = os.path.basename(spec_path)
  if not (name.startswith('spec_') and name.endswith('.json')): raise SystemExit('spec file must be named spec_<b>.json')
  b = name[5:-5]
  out_path = argv[argv.index('--out') + 1] if '--out' in argv else os.path.join(shredFrames.ROOT, 'src', 'render', 'poseAnim', 'shredClipData_%s.js' % b)
  spec = json.load(open(spec_path))
  F = shredFrames.frames(); C = shredFrames.clips()
  data, clips = {}, []
  for r in spec:
    if r['key'] in data: raise SystemExit('duplicate key ' + r['key'])
    if r['clip'] not in C: raise SystemExit('no clip ' + r['clip'])
    data[r['key']] = record(r, F, C)
    if r['clip'] not in clips: clips.append(r['clip'])
  body = ',\n'.join('  %s: %s' % (json.dumps(k), json.dumps(v, separators=(',', ':'))) for k, v in data.items())
  js = ("// Shredders' clips for the animation port, batch %s (PLAN_REV.md), as our channels through the existing generators'\n"
        "// frame() functions (tools/shredders/shredFrames.py). Generated by tools/shredders/gen_shredClips.py from\n"
        "// tools/shredders/%s; do not hand-edit.\n//   clips: %s\n"
        "export const DATA = {\n%s%s};\n") % (b, name, ', '.join(clips) if clips else '(none)', body, '\n' if body else '')
  with open(out_path, 'w') as fh: fh.write(js)
  print('wrote %s: %d records, %d clips' % (out_path, len(data), len(clips)))


if __name__ == '__main__':
  main(sys.argv)
