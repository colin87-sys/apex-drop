# Converts the decoded clip library (ShreddersExtract/animation/raw/clips_all.json: per clip, bone path -> [[t, x, y, z, w]]
# rotation keys and [[t, x, y, z]] position keys) to the clips.json that fk.py reads (bone names, parents, keys sampled
# at 30 fps). Checked against the earlier extract: flipcrouchforward at 0.133 s gives shredPoseData.js's ball to 0.001.
#   python3 -I conv_clips.py clips_all.json /home/user/shredclips/clips.json [clip names...]
import json,sys
import numpy as np
d=json.load(open(sys.argv[1])); want=sys.argv[3:]
out={}
def samp(keys,t,n):
    ts=[k[0] for k in keys]
    if t<=ts[0]: return keys[0][1:]
    if t>=ts[-1]: return keys[-1][1:]
    i=0
    while ts[i+1]<t: i+=1
    f=(t-ts[i])/(ts[i+1]-ts[i]); a=np.array(keys[i][1:]); b=np.array(keys[i+1][1:])
    if n==4 and a@b<0: b=-b
    return list(a+(b-a)*f)
for key,v in d.items():
    nm=v.get('name')
    if not nm or not isinstance(v.get('rot'),dict): continue
    if want and nm not in want: continue
    paths=sorted(set(v['rot'])|set(v['pos']), key=lambda p:(p.count('/'),p))
    idx={p:i for i,p in enumerate(paths)}
    L=v['len']; nf=max(1,round(L*30)); ts=[L*i/nf for i in range(nf+1)]
    c={'p':[p.split('/')[-1] for p in paths],'par':[idx.get(p.rsplit('/',1)[0],-1) if '/' in p else -1 for p in paths],'t':ts,'len':L,
       'rot':[[samp(v['rot'][p],t,4) for t in ts] if p in v['rot'] and v['rot'][p] else [[0,0,0,1]]*len(ts) for p in paths],
       'pos':[[samp(v['pos'][p],t,3) for t in ts] if p in v['pos'] and v['pos'][p] else [] for p in paths]}
    if nm in out: print('dup',nm,key,file=sys.stderr)
    out[nm]=c
json.dump(out,open(sys.argv[2],'w'))
print(len(out), [ (n,len(c['p']),round(c['len'],3)) for n,c in out.items()][:12])
c=out[want[0]] if want else None
if c: print(c['p']); print(c['par'])
