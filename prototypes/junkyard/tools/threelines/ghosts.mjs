// THREE LINES: the dressing items with no body (tools/threelines/dress_solids.py's header). Needs /tmp/dressbb.json (see dress_solids.py).
process.env.JJ_MAP='threelines'; process.env.TL_NO_DRESS_SOLIDS='1';
const L=await import('../../src/park/layout.js');
const C=await import('../../src/park/colliders.js');
const T=await import('../../src/park/terrain.js');
const fs=await import('fs');
const D=JSON.parse(fs.readFileSync('/tmp/dressbb.json'));
const boxes=[];
for(const c of C.COLLIDERS){if(c.cls==='soft')continue;if(c.shape==='box'){const b=c.box;boxes.push([b.x0,b.z0,b.x1,b.z1]);}else if(c.aabb3){const a=c.aabb3;boxes.push([a.x0,a.z0,a.x1,a.z1]);}else if(c.a){const r=c.r;boxes.push([Math.min(c.a[0],c.b[0])-r,Math.min(c.a[2],c.b[2])-r,Math.max(c.a[0],c.b[0])+r,Math.max(c.a[2],c.b[2])+r]);}}
const tb=(tri)=>{const b=[1e9,1e9,-1e9,-1e9];for(let i=0;i<tri.length;i+=3){b[0]=Math.min(b[0],tri[i]);b[1]=Math.min(b[1],tri[i+2]);b[2]=Math.max(b[2],tri[i]);b[3]=Math.max(b[3],tri[i+2]);}return b};
for(const q of L.ROOFS)boxes.push(tb(q.tri));for(const q of L.MESH_SURFACES)if(q.tri)boxes.push(tb(q.tri));
for(const r of L.RAILS){const P=r.ptsFull||r.pts;boxes.push([Math.min(...P.map(p=>p[0]))-.3,Math.min(...P.map(p=>p[1]))-.3,Math.max(...P.map(p=>p[0]))+.3,Math.max(...P.map(p=>p[1]))+.3]);}
const lineD=(x,z,line)=>{const P=L.LINES[line];let d=1e9;for(const p of P)d=Math.min(d,Math.hypot(p[0]-x,p[1]-z));return d};
const cov=(b)=>{const A=Math.max(1e-3,(b[2]-b[0])*(b[3]-b[1]));let s=0;for(const o of boxes){const w=Math.min(b[2],o[2])-Math.max(b[0],o[0]),h=Math.min(b[3],o[3])-Math.max(b[1],o[1]);if(w>0&&h>0)s+=w*h;}return Math.min(1,s/A)};
const res=[];
for(const it of D){const [x0,z0,x1,z1,y0,y1]=it.b;const cx=(x0+x1)/2,cz=(z0+z1)/2;const sn=T.snowAt(cx,cz);const h=y1-Math.max(y0,sn);
 if(h<0.8||y0>sn+1.5)continue; if(x1-x0>80||z1-z0>80)continue; const ld=lineD(cx,cz,it.line);if(ld>150)continue;
 const c=cov(it.b);if(c<0.3)res.push({line:it.line,name:it.name,go:it.go,h:+h.toFixed(1),w:+(x1-x0).toFixed(1),d:+(z1-z0).toFixed(1),ld:+ld.toFixed(0),c:+c.toFixed(2),at:[+cx.toFixed(0),+cz.toFixed(0)]});}
const by={};for(const r of res){const k=r.line+' '+r.name.replace(/ \(\d+\)$/,'');by[k]=(by[k]||0)+1}
console.error('no body',res.length,'of',D.length);console.error(Object.entries(by).sort((a,b)=>b[1]-a[1]).slice(0,30).map(e=>e.join(': ')).join('\n'));
process.stdout.write(JSON.stringify(res));
