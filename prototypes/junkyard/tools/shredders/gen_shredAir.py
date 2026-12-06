import json,gzip,collections,sys
rows=json.load(gzip.open('/home/user/shred/poses.json.gz'))
S=collections.OrderedDict()
for r in rows: S.setdefault((r['file'],r['seq']),[]).append(r)
def seq(f,name):
  c=[(s,ps) for (ff,s),ps in S.items() if ff==f and s.lower()==name.lower()]
  if not c: return None
  s,ps=max(c,key=lambda x:len(x[1]))
  return {'src':f'{f[5:]}/{s}','len':ps[0]['len'],'keys':[[p['phase'],[round(v,3) for v in p['lt']],[round(v,3) for v in p['rt']]] for p in ps]}
def first(f,*names):
  for n in names:
    q=seq(f,n)
    if q: return q
G={'indy':('8107_Indy','indy'),'method':('8110_Method','method'),'tail':('8117_TailGrab','tailgrab'),'mute':('8112_Mute','mute'),
   'stalefish':('8116_Stalefish','stalefish'),'japan':('8108_Japan','japan'),'melon':('8109_Melon','melon'),'nose':('8113_Nosegrab2','nosegrab'),'rocket':('8114_Rocket','rocket')}
out={'idle':seq('8059_JumpPoseData','ArmIdleAir'),'spinL':seq('8059_JumpPoseData','SpinLeftStraightLow'),'spinR':seq('8059_JumpPoseData','SpinRightStraightLow'),
     'prepLand':{**seq('8061_PrepareLandAutoPoseData','PrepareLand'),'keys':[k for k in seq('8061_PrepareLandAutoPoseData','PrepareLand')['keys'] if k[0]==0.5]},'unbalance':seq('8059_JumpPoseData','Unbalance'),'grabs':{}}
for k,(f,n) in G.items():
  out['grabs'][k]={'start':first(f,'start'+n),'hold':first(f,n,'nosegrab'),'idle':first(f,n+'Idle','nosegrabIdle'),
    'tweak':max([q for q in [seq(f,n+'tweak1'),seq(f,n+'tweak'),seq(f,'nosegrabtweak1')] if q],key=lambda q:len(q['keys']))}
js=json.dumps(out,separators=(',',':'))
print(js)
