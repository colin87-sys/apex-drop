import json, numpy as np
C=json.load(open('/home/user/shredclips/clips.json'))
def qm(a,b):
  x1,y1,z1,w1=a; x2,y2,z2,w2=b
  return np.array([w1*x2+x1*w2+y1*z2-z1*y2, w1*y2-x1*z2+y1*w2+z1*x2, w1*z2+x1*y2-y1*x2+z1*w2, w1*w2-x1*x2-y1*y2-z1*z2])
def qv(q,v):
  r=qm(qm(q,[v[0],v[1],v[2],0]),[-q[0],-q[1],-q[2],q[3]]); return r[:3]
def qmat(q):
  return np.stack([qv(q,[1,0,0]),qv(q,[0,1,0]),qv(q,[0,0,1])],axis=1)
def lerp(ks,ts,t):
  if t<=ts[0]: return np.array(ks[0])
  n=len(ts)
  if t>=ts[-1]: return np.array(ks[-1])
  i=0
  while ts[i+1]<t: i+=1
  f=(t-ts[i])/(ts[i+1]-ts[i]); return np.array(ks[i])+(np.array(ks[i+1])-np.array(ks[i]))*f
def pose(c,t):
  n=len(c['p']); wp=[None]*n; wq=[None]*n
  for i in range(n):
    q=lerp(c['rot'][i],c['t'],t); q=q/np.linalg.norm(q)
    lp=lerp(c['pos'][i],c['t'],t) if c['pos'][i] else np.zeros(3)
    p=c['par'][i]
    if p>=0: wp[i]=wp[p]+qv(wq[p],lp); wq[i]=qm(wq[p],q)
    else: wp[i]=lp; wq[i]=q
  return {nm:(wp[i],wq[i]) for i,nm in enumerate(c['p'])}
