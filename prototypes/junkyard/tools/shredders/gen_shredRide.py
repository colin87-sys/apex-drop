import sys, json; sys.path.insert(0,'/home/user/shredclips')
from fk import *
S=0.87  # their leg (thigh+calf 0.75 m) -> ours (0.65 m)
def frame(name,t):
  c=C[name]; P=pose(c,t); g=lambda k:P['Bip01 '+k][0]*0.037
  bp,bq=P['Snowboard']; bp=bp*0.037; B=qmat(bq); up=B[:,2]; nose=B[:,1]; toe=np.cross(up,nose)
  R=np.stack([toe,up,nose],1)
  rel=lambda p: (R.T@(p-bp))*np.array([1,1,-1])   # ours: x toes, y up, z tail
  pel=rel(g('Pelvis')); neck=rel(g('Neck'))
  tv=neck-pel
  fwd=np.degrees(np.arctan2(tv[0],tv[1]))
  side=np.degrees(np.arctan2(tv[2],tv[1]))  # + toward the tail
  def yawOf(a,b):  # line a->b (L->R, R toward tail +z): angle of the across-axis from the board's long axis, + = opened toward the nose
    d=rel(b)-rel(a); return np.degrees(np.arctan2(-d[0],d[2]))
  hy=yawOf(g('L Thigh'),g('R Thigh')); cy=yawOf(g('L UpperArm'),g('R UpperArm'))
  k=[]
  for s in 'LR':
    a=g(s+' Thigh')-g(s+' Calf'); b=g(s+' Foot')-g(s+' Calf')
    k.append(180-np.degrees(np.arccos(a@b/np.linalg.norm(a)/np.linalg.norm(b))))
  hl=rel(g('L Hand'))-pel; hr=rel(g('R Hand'))-pel
  ank=(rel(g('L Foot'))[1]+rel(g('R Foot'))[1])/2
  # board roll vs the snow (Root): + toes down
  rr=np.degrees(np.arctan2(up[0],up[1]))
  return dict(hipX=round(pel[0]*S,3), hipY=round(0.205+0.03+(pel[1]-ank)*S,3), hipZ=round(pel[2]*S,3),
    torso=round(fwd,1), side=round(side,1), hipYaw=round(hy,1), chestYaw=round(cy,1), knee=round((k[0]+k[1])/2,1),
    hL=[round(v*S,3) for v in hl], hR=[round(v*S,3) for v in hr], roll=round(rr,1))
out={}
for name,n in [('ridingidle',1),('carveleft',5),('carveright',5),('carveLeftTransition',3),('carveRightTransition',3),('carvestraight',5)]:
  L=C[name]['len']; out[name]=[frame(name, L*i/(n-1) if n>1 else 0) for i in range(n)]
for k,v in out.items():
  print(k)
  for f in v: print('  ',f)
json.dump(out,open('/tmp/shredRide.json','w'))
