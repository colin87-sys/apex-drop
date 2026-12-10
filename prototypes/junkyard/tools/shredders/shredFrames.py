# The four retarget frames of the existing generators, loaded WITHOUT running their file writes (animation port B0,
# /mnt/project-files/animation-port/PLAN_REV.md 3.3 and 6.6). Each generator is run with runpy under a run_name that is
# not '__main__' (so gen_shredGrabs.py's writes and every 'scan' branch stay off), inside a fresh temp directory whose
# src/render/poseAnim/ catches the top-level writes of gen_shredPoses.py, gen_shredGround.py and gen_shredRails.py. Every
# file under the repo's src/render/poseAnim/ and tools/shredders/ is hashed before and after, and a change raises.
#
#   from shredFrames import load, frames
#   f = frames()            # {'board': fn, 'grab': fn, 'snow': fn, 'rail': fn}: fn(clip, t) -> {channel: value}
#   C = load('grab')['C']   # the clip library (fk.py's), {clip: {'len': s, ...}}
#
# The generators read fk.py and clips.json from /home/user/shredclips (gen_shredClips.py's header: the data setup).
import contextlib, hashlib, io, os, runpy, sys, tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, '..', '..'))  # prototypes/junkyard
GEN = {'board': 'gen_shredPoses.py', 'grab': 'gen_shredGrabs.py', 'snow': 'gen_shredGround.py', 'rail': 'gen_shredRails.py'}
GUARDED = [os.path.join(ROOT, 'src', 'render', 'poseAnim'), HERE]


def repo_hashes():
  """sha256 of every file under the guarded folders (src/render/poseAnim, tools/shredders)."""
  out = {}
  for d in GUARDED:
    for base, dirs, files in os.walk(d):
      dirs[:] = [x for x in dirs if x != '__pycache__']
      for f in files:
        p = os.path.join(base, f)
        with open(p, 'rb') as fh: out[os.path.relpath(p, ROOT)] = hashlib.sha256(fh.read()).hexdigest()
  return out


_CACHE = {}


def load(kind):
  """The generator module behind frame type `kind` ('board' | 'grab' | 'snow' | 'rail'), run in a temp cwd: its globals
  (frame, C, PICK, ...). Raises if any guarded repo file changed while it ran."""
  if kind in _CACHE: return _CACHE[kind]
  path = os.path.join(HERE, GEN[kind])
  before = repo_hashes()
  cwd, argv = os.getcwd(), sys.argv
  with tempfile.TemporaryDirectory(prefix='shredframes-') as tmp:
    os.makedirs(os.path.join(tmp, 'src', 'render', 'poseAnim'))
    try:
      os.chdir(tmp)
      sys.argv = [path]  # (gen_shredPoses.py reads sys.argv[1:] for 'flip'; nothing of the caller's)
      with contextlib.redirect_stdout(io.StringIO()):
        g = runpy.run_path(path, run_name='shredlib')
    finally:
      os.chdir(cwd); sys.argv = argv
  after = repo_hashes()
  if after != before:
    changed = sorted(k for k in set(before) | set(after) if before.get(k) != after.get(k))
    raise RuntimeError('shredFrames: loading %s changed repo files: %s' % (GEN[kind], changed))
  _CACHE[kind] = g
  return g


def frames():
  """{'board', 'grab', 'snow', 'rail'} -> fn(clip, t) -> dict of channels (board: gen_shredPoses.frame's dict only)."""
  b = load('board')['frame']
  return {'board': lambda n, t: b(n, t)[0], 'grab': load('grab')['frame'], 'snow': load('snow')['frame'], 'rail': load('rail')['frame']}


def clips():
  """the clip library every generator reads (fk.C)"""
  return load('grab')['C']
