// APEX DROP course redesign: pacing analyzer for the CURRENT generator (plans/course-redesign, section 2).
// Run: node tools/course/pacing-baseline.mjs
// Places every interactive element at the time a home-vehicle rider reaches it (zone home speed),
// sums intensity weights with a Gaussian (sigma 0.6 s) and reports calm share, longest calm and
// intense stretches, peaks per minute and gaps. Grow this into tools/course/pacing.mjs (section 10.2).
import { MountainTerrain } from '../../src/sim/terrain.js';
import { CourseGenerator } from '../../src/sim/course.js';
import { ZONES, TRACK } from '../../src/sim/constants.js';
const CYC = 4 * TRACK.biomeLength;
const W = {rail:0.6,kicker:0.9,rings:0.8,smash:0.6,pipe:0.6,mk:0.5,mkHero:0.7,pad:0.3,gate:0.3,thermal:0.4,needle:0.7,target:0.4,chasm:1.0,crate:0.3};
const speed = {freeride_drop:52, board_park:47.5, bike_downhill:64.5, freeride_canyon:56, wing_corridor:66, freeride_sunset:56, ski_slalom:63.7};
function run(seed){
 const t=new MountainTerrain(seed), c=new CourseGenerator(t,seed); const ev=new Map();
 for(let s=0;s<CYC*2;s+=5){ c.update(s);
  for(const f of c.features) ev.set('f'+f.id,{s:f.s,w:W[f.type]}); for(const k of c.miniKickers) ev.set('k'+k.id,{s:k.s,w:k.hero?W.mkHero:W.mk});
  for(const p of c.pads) ev.set('p'+p.id,{s:p.s,w:W.pad}); for(const g of c.slalomGates) ev.set('g'+g.id,{s:g.s,w:W.gate});
  for(const e of c.skyEvents) ev.set('e'+e.id,{s:e.s,w:W[e.kind]}); for(const l of c.chasmLaunchers) ev.set('c'+l.id,{s:l.sLip,w:1});
  for(const o of c.obstacles) if(o.kind==='crate') ev.set('o'+o.id,{s:o.s,w:W.crate}); }
 // convert s->time using zone home speed
 const T=[]; let time=0; const dtS=1; const times=new Float64Array(CYC*2+1);
 for(let s=0;s<=CYC*2;s++){ times[s]=time; const z=ZONES.find(z=>(s%CYC)>=z.startS && (s%CYC)<z.endS); time+=dtS/speed[z.id]; }
 const total=time; const N=Math.ceil(total*20); const I=new Float64Array(N);
 for(const e of ev.values()){ const te=times[Math.min(Math.round(e.s),times.length-1)]; for(let i=0;i<N;i++){ const d=i/20-te; I[i]+=e.w*Math.exp(-d*d/(2*0.6*0.6)); } }
 let calm=0, hi=0, run=0, maxHi=0, runCalm=0, maxCalm=0; for(let i=0;i<N;i++){ const v=Math.min(1,I[i]); if(v<0.25){calm++; runCalm++; maxCalm=Math.max(maxCalm,runCalm);} else runCalm=0; if(v>0.6){run++; maxHi=Math.max(maxHi,run);} else run=0; }
 let peaks=0; for(let i=1;i<N-1;i++){ const v=Math.min(1,I[i]); if(v>=0.8 && I[i]>=I[i-1] && I[i]>I[i+1]) peaks++; }
 // gaps between events in seconds
 const ts=[...ev.values()].map(e=>times[Math.min(Math.round(e.s),times.length-1)]).sort((a,b)=>a-b); const gaps=ts.slice(1).map((x,i)=>x-ts[i]).filter(g=>g>0.05).sort((a,b)=>a-b);
 return {lapSeconds:(total/2).toFixed(1), calmShare:(calm/N).toFixed(2), longestCalm_s:(maxCalm/20).toFixed(1), longestIntense_s:(maxHi/20).toFixed(1), peaksPerMin:(peaks/(total/60)).toFixed(1), medianGap_s:gaps[Math.floor(gaps.length/2)].toFixed(2), p90Gap_s:gaps[Math.floor(gaps.length*0.9)].toFixed(2)};
}
for (const seed of [1337, 229, 77]) console.log(seed, run(seed));
