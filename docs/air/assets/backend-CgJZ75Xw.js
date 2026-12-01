const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["./alpine-63tf59tf.js","./three.core-CG8lv8eg.js","./atlas-CngP1YaH.js","./GLTFLoader-BUHkWvUc.js","./features-BWqmLlad.js","./layer-DBY3re14.js","./constants-jlbxu-Rj.js","./canyon-BD9y5YA7.js","./chasm-P_3mhOWN.js","./instancing-DWH-AkxX.js","./sunset-D88RZ5CC.js"])))=>i.map(i=>d[i]);
import{i as e,n as t,r as n,t as r}from"./rivals-CZ-toKR0.js";import{i,r as a}from"./backend-DRpIji9K.js";import{C as o,D as s,E as c,O as l,S as u,T as d,_ as f,a as p,b as m,c as h,d as g,f as _,g as v,h as y,i as b,l as x,m as S,o as C,p as w,s as T,t as E,u as D,v as O,w as k,x as ee,y as A}from"./atlas-CngP1YaH.js";import{A as j,Bt as M,C as N,D as P,E as F,Et as I,F as L,Ft as R,Gn as te,H as z,In as B,J as ne,K as re,Mt as ie,Nt as ae,Rn as oe,U as se,V as ce,Wn as le,X as ue,Z as de,_t as fe,a as pe,ar as me,c as he,ct as ge,hr as V,ht as _e,k as ve,kn as ye,lr as be,m as H,mr as U,nr as xe,pr as W,q as Se,qt as Ce,s as G,st as we,tr as Te,u as Ee,ut as De,vr as Oe,vt as ke,wt as Ae,yt as je,zn as Me}from"./three.core-CG8lv8eg.js";import{a as Ne,c as K,i as Pe,n as Fe,o as Ie,r as Le,s as Re,t as ze}from"./layer-DBY3re14.js";import{A as Be,C as Ve,D as He,E as Ue,F as q,I as We,M as Ge,N as Ke,O as qe,P as Je,S as Ye,T as Xe,_ as J,a as Ze,b as Qe,c as $e,d as et,f as tt,g as nt,h as rt,i as it,j as at,k as ot,l as st,m as ct,n as lt,o as ut,p as dt,r as ft,s as pt,t as mt,u as ht,v as gt,w as _t,x as Y,y as vt}from"./features-BWqmLlad.js";import{y as yt}from"./constants-jlbxu-Rj.js";import{x as bt}from"./rider-BVN9F007.js";var xt={high:{id:`high`,shadowCascades:3,shadowMapSize:2048,msaa:4,bloom:!0,lightShafts:!0,groundCover:1,crowd:1,foliageDensity:1,drawDistance:1,shellNearDs:2,riderShadowProxy:!1,fxaa:!1,maxDpr:2,pixelBudget:4976640},medium:{id:`medium`,shadowCascades:2,shadowMapSize:1024,msaa:0,bloom:!0,lightShafts:!1,groundCover:.55,crowd:.5,foliageDensity:.7,drawDistance:.8,shellNearDs:2,riderShadowProxy:!1,fxaa:!0,maxDpr:1.5,pixelBudget:2073600},low:{id:`low`,shadowCascades:1,shadowMapSize:1024,msaa:0,bloom:!1,lightShafts:!1,groundCover:.25,crowd:.25,foliageDensity:.45,drawDistance:.65,shellNearDs:4,riderShadowProxy:!0,fxaa:!0,maxDpr:1.25,pixelBudget:144e4}},St=[`high`,`medium`,`low`],Ct=[`lightShafts`,`farCascade`,`groundCover`,`crowd`];function wt(e,t){let n=new URLSearchParams(e||``).get(`tier`);return n&&xt[n]?{tier:n,forced:!0}:{tier:t?`medium`:`high`,forced:!1}}var Tt=class{constructor({tier:e,forced:t=!1,enabled:n=!0,onChange:r=()=>{}}){this.tierId=e,this.forced=t,this.enabled=n,this.onChange=r,this.resScale=1,this.shed=new Set,this.refreshMs=16.7,this._acc=0,this._samples=[],this._long=0,this._calm=0,this._hot=0,this._settle=2,this._probeWait=5,this._probe=null}get tier(){return xt[this.tierId]}knob(e){let t=this.tier;return this.shed.has(e)?e!==`lightShafts`&&(t[e]||0)*.5:t[e]}_down(){if(this.resScale>.6)return this.resScale=Math.max(.6,+(this.resScale-.1).toFixed(2)),!0;let e=Ct.find(e=>!this.shed.has(e));if(e)return this.shed.add(e),!0;if(!this.forced&&this._hot>=3){let e=St.indexOf(this.tierId);if(e<St.length-1)return this.tierId=St[e+1],this.shed.clear(),this.resScale=.85,!0}return!1}_up(){return this.shed.size?(this.shed.delete([...this.shed].pop()),!0):this.resScale<1&&(this.resScale=Math.min(1,+(this.resScale+.05).toFixed(2)),!0)}sample(e,t){if(!this.enabled||e>1e3||(e>100?this._long++:this._samples.push(e),this._acc+=Math.min(t,.25),this._acc<1))return;let n=this._samples.sort((e,t)=>e-t),r=n.length,i=r?n[Math.floor(r*.1)]:0,a=r?n[Math.min(r-1,Math.floor(r*.9))]:1/0,o=this._long;if(this._samples.length=0,this._long=0,this._acc=0,r>=20&&!o&&a<=i*1.15&&(this.refreshMs=Math.max(6.5,Math.min(this.refreshMs,i))),this._settle>0){this._settle--;return}let s=a>this.refreshMs*1.4||o>=3,c=!1;s?(this._calm=0,this._hot++,this._probe&&(this._probe=null,this._probeWait=Math.min(60,this._probeWait*2)),c=this._down()):(this._hot=0,this._probe&&++this._probe.windows>=2&&(this._probe=null,this._probeWait=Math.max(5,Math.round(this._probeWait*.75))),!this._probe&&++this._calm>=this._probeWait&&(this._calm=0,c=this._up(),c&&(this._probe={windows:0}))),c&&(this._settle=1,this.onChange(this))}},Et=[`sky`,`vista`,`terrainShell`,`track`,`scenery`,`course`,`localRider`,`remoteRiders`,`fx`,`post`,`legacyCourse`,`legacyRiders`,`legacyFx`,`untagged`];function Dt(e){let t=e;for(;t;){if(t.userData&&t.userData.budget)return t.userData.budget;t=t.parent}return`untagged`}var Ot=class{constructor(){this.main={},this.shadow={},this.trisMain={},this.untaggedNames=new Set,this.reset()}reset(){for(let e of Et)this.main[e]=0,this.shadow[e]=0,this.trisMain[e]=0}instrument(e){let t=this;e.traverse(e=>{if(!(e.isMesh||e.isPoints||e.isLine||e.isSprite)||e.userData.__budgetHooked)return;e.userData.__budgetHooked=!0;let n=e.onBeforeRender,r=e.onBeforeShadow;e.onBeforeRender=function(e,r,i,a,o,s){let c=Dt(this);t.main[c]=(t.main[c]||0)+1,c===`untagged`&&t.untaggedNames.add(this.name||this.type);let l=a.index?a.index.count:a.attributes.position?a.attributes.position.count:0,u=Math.min(l,a.drawRange.count),d=this.isInstancedMesh?this.count:1;t.trisMain[c]=(t.trisMain[c]||0)+u/3*d,n&&n.call(this,e,r,i,a,o,s)},e.onBeforeShadow=function(...e){let n=Dt(this);t.shadow[n]=(t.shadow[n]||0)+1,r&&r.apply(this,e)}})}snapshot(){let e={};for(let t of Et)(this.main[t]||this.shadow[t])&&(e[t]={main:this.main[t],shadow:this.shadow[t],tris:Math.round(this.trisMain[t])});return e}};function kt(){let e=document.createElement(`pre`);return e.style.cssText=`position:fixed;left:8px;top:8px;z-index:99999;margin:0;padding:6px 8px;background:rgba(0,0,0,.7);color:#9ff;font:11px/1.3 monospace;pointer-events:none;white-space:pre`,document.body.appendChild(e),{show(t,n,r=``){let i=Object.entries(t).map(([e,t])=>`${e.padEnd(13)} ${String(t.main).padStart(4)} ${String(t.shadow).padStart(4)} ${String(Math.round(t.tris/1e3)).padStart(5)}k`);e.textContent=`category      main shdw  tris\n${i.join(`
`)}\nrenderer.info calls ${n.render.calls} tris ${n.render.triangles} progs ${n.programs?n.programs.length:`?`}\n${r}`}}}var At=7200,jt=3e3;function Mt(e,t){let n=new Float64Array(At),r=new Float32Array(At),i=new Float32Array(At),o=new Float32Array(At),s=new Uint16Array(At),c=new Uint32Array(At),l=new Uint8Array(At),u=new Uint8Array(At),d={high:0,medium:1,low:2},f=[`high`,`medium`,`low`],p=0,m=0,h=0,g=0,_=0,v=[],y=[],b=[],x=[],S=[],C=0,w=0,T=0,E=0,D=performance.now(),O=`${Date.now().toString(36)}-${Math.random().toString(36).slice(2,8)}`,k=a(new URLSearchParams(location.search)).get(`logurl`),ee=k&&k!==`off`?k.replace(/\/$/,``):null,A=(e,t)=>{v.length>=jt&&v.shift(),v.push([Math.round(performance.now()-D),e,t])},j={passive:!0,capture:!0};window.addEventListener(`keydown`,e=>!e.repeat&&A(`keydown`,e.code),j),window.addEventListener(`keyup`,e=>A(`keyup`,e.code),j),window.addEventListener(`pointerdown`,e=>A(`pointerdown`,`${e.pointerType} ${Math.round(e.clientX)},${Math.round(e.clientY)}`),j),window.addEventListener(`pointerup`,e=>A(`pointerup`,e.pointerType),j),window.addEventListener(`touchstart`,e=>A(`touchstart`,e.touches.length),j),window.addEventListener(`gamepadconnected`,e=>A(`gamepad`,`connected ${e.gamepad.id}`),j),window.addEventListener(`gamepaddisconnected`,e=>A(`gamepad`,`disconnected ${e.gamepad.id}`),j),document.addEventListener(`visibilitychange`,()=>A(`visibility`,document.visibilityState),j);let M=[],N=()=>{let e=navigator.getGamepads?navigator.getGamepads():[];for(let t of e){if(!t)continue;let e=M[t.index]||0,n=0;for(let e=0;e<t.buttons.length&&e<31;e++)t.buttons[e].pressed&&(n|=1<<e);n!==e&&A(`pad`,`${t.index} buttons ${n.toString(2)}`),M[t.index]=n}},P=()=>{let t=e.getContext(),n=``;try{let e=t.getExtension(`WEBGL_debug_renderer_info`);n=e?`${t.getParameter(e.UNMASKED_VENDOR_WEBGL)} | ${t.getParameter(e.UNMASKED_RENDERER_WEBGL)}`:t.getParameter(t.RENDERER)}catch{}let r=document.querySelector(`script[type="module"][src]`);return{build:r?r.getAttribute(`src`):`dev`,url:location.pathname+location.search,userAgent:navigator.userAgent,gpu:n,maxTexture:t.getParameter(t.MAX_TEXTURE_SIZE),dpr:window.devicePixelRatio,viewport:[window.innerWidth,window.innerHeight],screen:[screen.width,screen.height],drawingBuffer:[t.drawingBufferWidth,t.drawingBufferHeight],cores:navigator.hardwareConcurrency||null,memoryGB:navigator.deviceMemory||null}},F=e=>{if(!e.length)return null;let n=Float32Array.from(e).sort(),r=n.reduce((e,t)=>e+t,0),i=e=>n[Math.min(n.length-1,Math.floor(n.length*e))],a=t.refreshMs||16.7,o=0,s=0;for(let t of e)t>a*1.5&&(o+=Math.max(1,Math.round(t/a)-1)),t>50&&s++;return{frames:e.length,seconds:+(r/1e3).toFixed(1),avgFps:+(1e3/(r/e.length)).toFixed(1),low1Fps:+(1e3/i(.99)).toFixed(1),p50Ms:+i(.5).toFixed(2),p90Ms:+i(.9).toFixed(2),p99Ms:+i(.99).toFixed(2),maxMs:+n[n.length-1].toFixed(1),refreshMs:+a.toFixed(2),droppedFrames:o,hitchesOver50ms:s}},I=()=>{let a=m,d=(p-a+At)%At,h=[],g=[];for(let e=0;e<a;e++){let t=(d+e)%At;h.push([Math.round(n[t]-D),+r[t].toFixed(2),+i[t].toFixed(2),+o[t].toFixed(2),s[t],c[t],l[t]/100,f[u[t]]]),r[t]>0&&g.push(r[t])}let _=window.__apexDrop;return{kind:`apex-perf-log`,version:1,session:O,recordedAt:new Date().toISOString(),device:P(),summary:F(g),scaler:{tier:t.tierId,resScale:t.resScale,shed:[...t.shed],refreshMs:t.refreshMs},programs:e.info.programs?e.info.programs.length:null,state:_&&_.getState?_.getState():null,frameColumns:[`tMs`,`intervalMs`,`worldMs`,`submitMs`,`calls`,`tris`,`resScale`,`tier`],frames:h,sampleColumns:[`tMs`,`state`,`distM`,`speed`,`biome`,`vehicle`],samples:y.slice(),eventColumns:[`tMs`,`type`,`detail`],events:v.slice()}},L=()=>{let e=I();return{kind:`apex-perf-log`,version:1,compact:!0,session:O,recordedAt:e.recordedAt,device:e.device,summary:e.summary,scaler:e.scaler,programs:e.programs,state:e.state,perSecondColumns:`tMs,frames,avgMs,p90Ms,maxMs,worldMs,submitMs,calls,tris,tier,resScale,state,distM,biome`,perSecond:b.join(`
`),longFrames:x.map(e=>e.join(`,`)).join(`
`),events:v.slice(-800).map(e=>e.join(`,`)).join(`
`)}},R=document.createElement(`div`);R.style.cssText=`position:fixed;right:6px;top:calc(env(safe-area-inset-top) + 64px);z-index:99999;display:flex;gap:6px;font:600 11px/1 system-ui,sans-serif`;let te=(e,t)=>{let n=document.createElement(`button`);n.textContent=e,n.style.cssText=`padding:7px 9px;border:1px solid #9f9;border-radius:6px;background:rgba(0,0,0,.75);color:#9f9;font:inherit`,n.addEventListener(`click`,r=>{r.stopPropagation(),t(n,e)}),n.addEventListener(`pointerdown`,e=>e.stopPropagation()),n.addEventListener(`touchstart`,e=>e.stopPropagation(),{passive:!0}),R.appendChild(n)},z=(e,t,n)=>{e.textContent=n,setTimeout(()=>e.textContent=t,1500)};te(`Copy log`,async(e,t)=>{let n=JSON.stringify(I());try{await navigator.clipboard.writeText(n),z(e,t,`Copied`)}catch{z(e,t,`Copy blocked`)}}),te(`Download log`,(e,t)=>{let n=JSON.stringify(I()),r=URL.createObjectURL(new Blob([n],{type:`application/json`})),i=document.createElement(`a`);i.href=r,i.download=`apex-perf-${new Date().toISOString().replace(/[:.]/g,`-`)}.json`,document.body.appendChild(i),i.click(),i.remove(),setTimeout(()=>URL.revokeObjectURL(r),5e3),z(e,t,`Saved`)});let B=document.createElement(`span`);B.style.cssText=`align-self:center;padding:3px 6px;border-radius:4px;background:rgba(0,0,0,.6);color:#9f9;font:10px/1.2 monospace`,B.textContent=`log: recording`,R.prepend(B),document.body.appendChild(R);let ne=!1,re=-1,ie=0,ae=window.claude&&window.claude.use?window.claude.use(`db`).catch(()=>null):Promise.resolve(null),oe=async()=>{let e=await ae;if(!e&&!ee)return null;let t=L();return e?(await e.doc(`perflog/${O}`).set(t),{id:O,where:`artifact`}):(await fetch(`${ee}/api/perf-log`,{method:`POST`,headers:{"Content-Type":`application/json`},body:JSON.stringify(t)})).json()},se=e=>{if(ne||h===re||h<30)return;ne=!0;let t=h;oe().then(n=>{re=t,n&&(B.textContent=n&&n.id?`log sent ${new Date().toTimeString().slice(0,5)} (${e})`:`log: ${n&&n.error?n.error:`rejected`}`)}).catch(e=>{B.textContent=`log: upload failed${e&&e.code?` `+e.code:``}`}).finally(()=>{ne=!1})};document.addEventListener(`visibilitychange`,()=>document.visibilityState===`hidden`&&se(`hidden`));let ce=``,le={work(e){_+=e},frame(e,a,f){if(n[p]=e,r[p]=g?e-g:0,i[p]=_,o[p]=a,s[p]=Math.min(65535,f.render.calls),c[p]=f.render.triangles,l[p]=Math.round(t.resScale*100),u[p]=d[t.tierId]??0,p=(p+1)%At,m=Math.min(At,m+1),h++,g){let n=e-g;S.push(n),n>(t.refreshMs||16.7)*2&&x.length<2e3&&x.push([Math.round(e-D),+n.toFixed(1)])}if(C+=_,w+=a,T||=e,e-T>=1e3&&S.length){let n=S.length,r=S.slice().sort((e,t)=>e-t),i=r.reduce((e,t)=>e+t,0)/n,a=window.__apexDrop,o=a&&a.game,s=``;try{let e=o&&o.terrain&&o.terrain.getBiomeInfo(o.s||0);s=e&&e.biome&&e.biome.id||``}catch{}b.push([Math.round(e-D),n,i.toFixed(1),r[Math.min(n-1,Math.floor(n*.9))].toFixed(1),r[n-1].toFixed(0),(C/n).toFixed(2),(w/n).toFixed(2),f.render.calls,f.render.triangles,t.tierId,t.resScale.toFixed(2),a&&a.getState?a.getState():``,o?Math.round(o.s||0):``,s].join(`,`)),b.length>1200&&b.shift(),S=[],C=0,w=0,T=e}if(g=e,_=0,e>=ie&&(ie&&se(`30 s`),ie=e+3e4),e>=E){E=e+1e3,N();let t=window.__apexDrop,n=t&&t.getState?t.getState():``;ce===`play`&&n!==`play`&&se(`run ${n}`),ce=n;let r=t&&t.game;if(r){let n=``;try{let e=r.terrain&&r.terrain.getBiomeInfo(r.s||0);n=e&&e.biome&&e.biome.id||``}catch{}y.push([Math.round(e-D),t.getState?t.getState():``,Math.round(r.s||0),Math.round(r.speed||0),n,r.vehicle||``]),y.length>600&&y.shift()}}else navigator.getGamepads&&!(p&7)&&N()},snapshot:I,compact:L};return window.__apexPerfLog=le,le}var Nt={swapAt:.5,rise:.5,fall:.5,swapWidth:.3,farHide:.32,fogDensity:2.2,fogStart:.6,fogMax:1,fogClimb:.6,skyVeil:.9,skyVeilZenith:.45,skyVeilReach:.5,mist:.35,sunDip:.35,vistaSink:0},Pt={},Ft=new Map;function It(e,t){let n=e+`>`+t,r=Ft.get(n);return r||(r={...Nt,...Pt[n]||{}},Ft.set(n,r)),r}var Lt=e=>e<0?0:e>1?1:e,Rt=e=>{let t=Lt(e);return t*t*(3-2*t)};function zt(){return{a:``,b:``,t:0,front:0,swap:0,farId:``,farVis:1,params:Nt}}function Bt(e,t=zt()){let n=e.biome.id,r=e.nextBiome.id,i=Lt(e.blend||0),a=It(n,r);if(t.a=n,t.b=r,t.t=i,t.params=a,i<=0||n===r)return t.front=0,t.swap=0,t.farId=n,t.farVis=1,t;let o=a.swapAt;return t.front=i<=o?Rt((i-(o-a.rise))/Math.max(1e-4,a.rise)):1-Rt((i-o)/Math.max(1e-4,a.fall)),t.swap=Rt((i-(o-a.swapWidth*.5))/Math.max(1e-4,a.swapWidth)),i<o?(t.farId=n,t.farVis=1-Rt((i-(o-a.farHide))/Math.max(1e-4,a.farHide))):(t.farId=r,t.farVis=Rt((i-o)/Math.max(1e-4,a.farHide))),t}var Vt=`zenith.skyMid.horizon.horizonSun.below.sunGlow.sunDiscColor.sunDiscShade.raysColor.raysColor2.sunWarmColor.inkColor.cloudHi.cloudLit.cloudShade.cloudDeep.cloudRim.seaLit.seaShade.seaGap.mistColor.abyssColor.cardLit.cardShade.panoMist.cirrusTop.cirrusUnder`.split(`.`),Ht={sunAzimuth:30,sunElevation:35,sunColor:`#fff4dc`,sunDisc:18,sunSize:.9,sunCore:.45,sunDiscColor:`#fff6d0`,sunDiscShade:`#ffc84a`,sunDiscDots:0,sunRingDots:0,sunHalo:.35,sunHaloSize:3.5,sunGlow:`#fff0d0`,coronaWide:.04,coronaMid:0,raysCount:16,raysStrength:0,raysLength:40,raysOverCloud:.3,raysColor:`#ffe9a0`,raysFan:0,raysSpread:70,raysWidth:1,raysColor2:`#ff8a1a`,sunWarm:0,sunWarmSize:12,sunWarmColor:`#ffe6b0`,zenith:`#1d3fb8`,skyMid:`#3566e0`,horizon:`#6e9bf2`,horizonSun:`#9cc0fa`,below:`#5a78d8`,midHeight:.22,horizonSharp:7,horizonSunPow:3,horizonSunHeight:.18,skyIntensity:1,skyBrush:0,skyBrushX:3,skyBrushY:16,inkColor:`#16123a`,inkOuter:3,inkInner:1.6,panoInk:1,halftonePx:5.5,cloudAEl:1.5,cloudASpread:2,cloudACells:36,cloudACover:0,cloudASquash:.7,cloudASize:.4,cloudAHaze:.3,cloudAOpacity:1,cloudBEl:9,cloudBSpread:8,cloudBCells:18,cloudBCover:0,cloudBSquash:.85,cloudBSize:.4,cloudBHaze:0,cloudBOpacity:1,cloudTower:1,cloudTail:0,cloudSculpt:.32,cloudHi:`#fff6dc`,cloudLit:`#f8cf8a`,cloudShade:`#9c86d6`,cloudDeep:`#5a48b0`,cloudRim:`#fff2c0`,cloudTopBias:.5,cloudRimAmount:.8,cloudFront:.35,cloudSoft:.9,cloudToon:.03,cloudHiThreshold:.74,cloudTerminator:.22,cloudHalftone:.85,cirrusCover:0,cirrusEl:16,cirrusSpread:7,cirrusCells:20,cirrusLength:.9,cirrusThick:.45,cirrusSlant:12,cirrusOpacity:1,cirrusTop:`#ffffff`,cirrusUnder:`#b8a6f0`,seaAmount:0,seaDepth:600,seaCover:.9,seaPuff:450,seaFar:16e3,seaMid:6500,seaNear:2600,seaPuffy:1,seaHaze:4e-5,seaRim:.5,seaLit:`#ffffff`,seaShade:`#a29ae6`,seaGap:`#6a5ac8`,mistAmount:0,mistOffset:55,mistSpacing:14,mistCover:.5,mistNear:160,mistFar:420,mistColor:`#c8d4fa`,cardDensity:0,cardCell:600,cardWidth:300,cardAspect:.4,cardOffset:40,cardJitter:30,cardNear:150,cardLit:`#ffffff`,cardShade:`#9c90e0`,panoAmount:1,panoGain:2,panoHaze:.1,panoHazeHeight:4e3,panoMistTop:-600,panoMistSoft:250,panoMistAmount:0,panoMist:`#9cb0f0`,fogDensity:6e-4,fogHeightFalloff:.006,fogBaseOffset:25,fogStart:40,fogR:.9,fogG:.95,fogB:1.05,fogMax:.85,inscatter:`#fff0d8`,inscatterPower:6,inscatterStrength:.15,abyssColor:`#5a30b8`,abyssAmount:0,abyssDepth:25,abyssRange:60,envIntensity:.5,envBelow:`#c8d4e4`},Ut={alpine:{sunAzimuth:30,sunElevation:11,sunColor:`#fff1d8`,sunSize:2,sunCore:.5,sunDiscColor:`#fffbe6`,sunDiscShade:`#ffe27a`,sunDiscDots:0,sunHalo:.55,sunHaloSize:4,sunGlow:`#ffd870`,sunRingDots:0,raysCount:5,raysStrength:.8,raysLength:40,raysOverCloud:.1,raysColor:`#ffd860`,zenith:`#1c3cb4`,skyMid:`#2f5ed8`,horizon:`#6a98f0`,horizonSun:`#a8c4f6`,below:`#6a86e0`,midHeight:.1,horizonSharp:10,horizonSunHeight:.25,cloudACover:.75,cloudAEl:2.2,cloudASpread:2,cloudACells:26,cloudASquash:.7,cloudASize:.46,cloudAHaze:.18,cloudBCover:.8,cloudBEl:7,cloudBSpread:5,cloudBCells:12,cloudBSquash:.8,cloudBSize:.42,cloudTower:1.2,cloudSculpt:.4,cloudHi:`#fff6da`,cloudLit:`#f9c97e`,cloudShade:`#9a82cc`,cloudDeep:`#5c4aa8`,cloudRim:`#fff1b0`,cloudTopBias:.55,seaAmount:0,mistAmount:.1,mistOffset:60,mistColor:`#b4c4f6`,fogDensity:3e-4,fogHeightFalloff:.005,inscatter:`#fff2c8`,inscatterStrength:.15,envIntensity:.5,envBelow:`#dfe4f5`,panoHaze:.07,panoMistAmount:0,cirrusCover:.45,cirrusEl:22,cirrusSpread:6,cirrusCells:14,cirrusThick:1,cirrusTop:`#ffffff`,cirrusUnder:`#a8b0f0`,cirrusLength:.5,cirrusSlant:5,skyBrush:.08,fogMax:.7,coronaWide:.06,raysSpread:150,raysWidth:1.15,sunWarm:.6,sunWarmSize:15,sunWarmColor:`#ffecbc`},canyon:{sunAzimuth:-45,sunElevation:57,sunColor:`#fff0d4`,zenith:`#0a3cb8`,skyMid:`#1a54d4`,horizon:`#5c9cf6`,horizonSun:`#86b8f8`,below:`#7c78e0`,midHeight:.12,horizonSharp:9,cloudACover:.35,cloudAEl:1.5,cloudASpread:3,cloudACells:30,cloudASquash:.7,cloudASize:.46,cloudAHaze:.1,cloudBCover:.6,cloudBEl:6,cloudBSpread:4,cloudBCells:11,cloudBSquash:.78,cloudBSize:.46,cloudTower:1.1,cloudSculpt:.4,cloudTail:0,cloudHi:`#fff8e2`,cloudLit:`#fbe0b0`,cloudShade:`#ab98e2`,cloudDeep:`#6c5ac8`,cloudRim:`#ffffff`,cloudTopBias:1.1,seaAmount:0,mistAmount:0,fogDensity:1e-4,fogHeightFalloff:.004,inscatter:`#fff0d8`,inscatterStrength:.05,envIntensity:.35,envBelow:`#d9906a`,panoHaze:.07,panoMistAmount:0,sunGlow:`#fff4d0`,cirrusCover:.85,cirrusEl:17,cirrusSpread:7,cirrusCells:20,cirrusLength:.6,cirrusThick:1.2,cirrusSlant:7,cirrusTop:`#ffffff`,cirrusUnder:`#a898f0`,fogMax:.5,skyBrush:.07,cloudFront:.6,cloudTerminator:-.05,cloudHalftone:.6,sunWarm:.35,sunWarmSize:22,sunWarmColor:`#fff0c8`},chasm:{cardShade:`#8a6ae6`,cardLit:`#ff9cc8`,cardNear:200,cardJitter:40,cardOffset:120,cardAspect:.36,cardWidth:560,cardCell:420,cardDensity:.9,sunAzimuth:33,sunElevation:14.5,sunColor:`#ffdcc0`,sunSize:1.6,sunCore:.5,sunDiscColor:`#fffbe0`,sunHalo:.55,sunHaloSize:3.5,sunGlow:`#ffd070`,sunRingDots:0,raysCount:5,raysStrength:.75,raysLength:44,raysOverCloud:.1,raysColor:`#ffcc66`,zenith:`#2416bc`,skyMid:`#5a3cd4`,horizon:`#c26ee0`,horizonSun:`#ffa8a8`,below:`#7a4ad8`,midHeight:.12,horizonSharp:8,horizonSunPow:2,horizonSunHeight:.2,cloudACover:1,cloudAEl:6,cloudASpread:2,cloudACells:22,cloudASquash:.8,cloudASize:.5,cloudAHaze:.05,cloudBCover:.85,cloudBEl:7,cloudBSpread:7,cloudBCells:11,cloudBSquash:.7,cloudBSize:.48,cloudTower:1.3,cloudSculpt:.4,cloudHi:`#ffe6a6`,cloudLit:`#ff8cb8`,cloudShade:`#7c5ee0`,cloudDeep:`#4428b0`,cloudRim:`#ffd6a0`,cloudTopBias:.65,cloudRimAmount:.9,seaAmount:1,seaDepth:600,seaCover:.95,seaPuff:520,seaPuffy:1,seaLit:`#ff9cc8`,seaShade:`#8a6ae6`,seaGap:`#5a38c8`,seaRim:.6,seaHaze:4e-5,mistAmount:0,mistColor:`#c09ae8`,fogDensity:3e-4,fogHeightFalloff:.004,fogR:.9,fogG:.95,fogB:1,inscatter:`#ffcfae`,inscatterPower:5,inscatterStrength:.2,abyssColor:`#5a2ec0`,abyssAmount:1,abyssDepth:18,abyssRange:40,envIntensity:.4,envBelow:`#b4a0ec`,panoMistAmount:0,panoHaze:.1,cirrusCover:0,cirrusEl:22,cirrusSpread:6,cirrusCells:14,cirrusThick:.4,cirrusTop:`#ffd0ec`,cirrusUnder:`#9a7ae8`,sunDiscDots:0,skyBrush:.07,cloudFront:.6,raysSpread:150,raysWidth:1.15,sunWarm:.55,sunWarmSize:15,sunWarmColor:`#ffc4a8`},sunset:{sunAzimuth:-24,sunElevation:9.5,sunColor:`#ffb070`,sunSize:5.5,sunCore:0,sunDiscColor:`#ffe62a`,sunDiscShade:`#ff9a1a`,sunDiscDots:.75,sunHalo:.4,sunHaloSize:2,sunGlow:`#ffc23a`,sunRingDots:.6,raysCount:22,raysStrength:.8,raysLength:48,raysOverCloud:.1,raysColor:`#ffdc3c`,zenith:`#5a1ab8`,skyMid:`#d8309c`,horizon:`#ff6a1e`,horizonSun:`#ffc02a`,below:`#7c2aa8`,midHeight:.2,horizonSharp:4,horizonSunPow:1.2,horizonSunHeight:.45,cloudACover:.7,cloudAEl:3,cloudASpread:3,cloudACells:26,cloudASquash:.55,cloudASize:.46,cloudAHaze:.1,cloudBCover:.75,cloudBEl:11,cloudBSpread:14,cloudBCells:16,cloudBSquash:.5,cloudBSize:.46,cloudTower:.6,cloudSculpt:.4,cloudTail:0,cloudHi:`#ffd27a`,cloudLit:`#ff5c96`,cloudShade:`#8a2ab4`,cloudDeep:`#4c1690`,cloudRim:`#ffb070`,cloudTopBias:-.2,cloudRimAmount:1,cloudFront:.2,seaAmount:0,mistAmount:.1,mistOffset:55,mistColor:`#a050c0`,fogDensity:3e-4,fogHeightFalloff:.005,fogR:.9,fogG:.95,fogB:1,inscatter:`#ff9a50`,inscatterPower:4,inscatterStrength:.3,envIntensity:.35,envBelow:`#d6a8c4`,panoHaze:.1,panoMist:`#9040b0`,panoMistTop:-250,panoMistAmount:0,cirrusCover:.75,cirrusEl:13,cirrusSpread:8,cirrusCells:16,cirrusLength:.65,cirrusThick:1.2,cirrusSlant:6,cirrusTop:`#ff7ab4`,cirrusUnder:`#ffb84a`,skyBrush:.08,raysFan:1,raysColor2:`#ff8c1e`,sunWarm:.3,sunWarmSize:18,sunWarmColor:`#ffb440`}};function Wt(e,t){return{...Ht,...Ut[e]||Ut.alpine,...t||{}}}var Gt=null;function Kt(e){Gt=e}var qt=e=>(e=Math.min(1,Math.max(0,e)),e<=.0031308?12.92*e:1.055*e**(1/2.4)-.055),Jt=e=>e<=.04045?e/12.92:((e+.055)/1.055)**2.4,Yt=[.6274,.3293,.0433,.0691,.9195,.0113,.0164,.088,.8956],Xt=[1.6605,-.5876,-.0728,-.1246,1.1329,-.0083,-.0182,-.1006,1.1187],Zt=[.856627153315983,.0951212405381588,.0482516061458583,.137318972929847,.761241990602591,.101439036467562,.11189821299995,.0767994186031903,.811302368396859],Qt=[1.1271005818144368,-.11060664309660323,-.016493938717834573,-.1413297634984383,1.157823702216272,-.016493938717834257,-.14132976349843826,-.11060664309660294,1.2519364065950405];function $t(e,t,n){let r=t[0],i=t[1],a=t[2];return n[0]=e[0]*r+e[1]*i+e[2]*a,n[1]=e[3]*r+e[4]*i+e[5]*a,n[2]=e[6]*r+e[7]*i+e[8]*a,n}var en=[0,0,0],tn=[0,0,0];function nn(e,t){$t(Yt,e,en),$t(Zt,en,tn);for(let e=0;e<3;e++){let t=Math.log2(Math.max(tn[e],1e-10));t=Math.min(1,Math.max(0,(t+12.47393)/16.499999));let n=t*t,r=n*n;tn[e]=15.5*r*n-40.14*r*t+31.96*r-6.868*n*t+.4298*n+.1191*t-.00232}$t(Qt,tn,en);for(let e=0;e<3;e++)en[e]=Math.max(0,en[e])**2.2;$t(Xt,en,t);for(let e=0;e<3;e++)t[e]=qt(t[e]);return t}function rn(e,t){let n=e[0],r=e[1],i=e[2],a=Math.min(n,r,i),o=a<.08?a-6.25*a*a:.04;n-=o,r-=o,i-=o;let s=Math.max(n,r,i),c=.76;if(s>=c){let e=.24,t=1-e*e/(s+e-c);n*=t/s,r*=t/s,i*=t/s;let a=1-1/(.15*(s-t)+1);n+=(t-n)*a,r+=(t-r)*a,i+=(t-i)*a}return t[0]=qt(n),t[1]=qt(r),t[2]=qt(i),t}function an(e,t){for(let n=0;n<3;n++)t[n]=qt(e[n]);return t}function on(e){if(Gt)return Gt;let t=e?e.toneMapping:0;return t===6?nn:t===7?rn:an}function sn(e,t,n=new H){let r=on(t),i=new H(e),a=[qt(i.r),qt(i.g),qt(i.b)],o=a.map(e=>Math.log(Math.max(Jt(e),.001))),s=[0,0,0],c=[0,0,0],l=[0,0,0],u=[0,0,0,0,0,0,0,0,0],d=.001;for(let e=0;e<60;e++){for(let e=0;e<3;e++)l[e]=Math.exp(o[e]);r(l,s);let e=s[0]-a[0],t=s[1]-a[1],n=s[2]-a[2];if(e*e+t*t+n*n<1e-9)break;for(let e=0;e<3;e++){for(let t=0;t<3;t++)l[t]=Math.exp(o[t]+(t===e?d:0));r(l,c);for(let t=0;t<3;t++)u[t*3+e]=(c[t]-s[t])/d}let i=[0,0,0,0,0,0,0,0,0],f=[0,0,0],p=[e,t,n];for(let e=0;e<3;e++){for(let t=0;t<3;t++){let n=0;for(let r=0;r<3;r++)n+=u[r*3+e]*u[r*3+t];i[e*3+t]=n+(e===t?1e-5:0)}let t=0;for(let n=0;n<3;n++)t+=u[n*3+e]*p[n];f[e]=t}let m=i[0]*(i[4]*i[8]-i[5]*i[7])-i[1]*(i[3]*i[8]-i[5]*i[6])+i[2]*(i[3]*i[7]-i[4]*i[6]);if(Math.abs(m)<1e-14)break;let h=[(i[4]*i[8]-i[5]*i[7])/m,(i[2]*i[7]-i[1]*i[8])/m,(i[1]*i[5]-i[2]*i[4])/m,(i[5]*i[6]-i[3]*i[8])/m,(i[0]*i[8]-i[2]*i[6])/m,(i[2]*i[3]-i[0]*i[5])/m,(i[3]*i[7]-i[4]*i[6])/m,(i[1]*i[6]-i[0]*i[7])/m,(i[0]*i[4]-i[1]*i[3])/m];for(let e=0;e<3;e++){let t=h[e*3]*f[0]+h[e*3+1]*f[1]+h[e*3+2]*f[2];o[e]=Math.min(4.1,Math.max(-9,o[e]-Math.max(-1,Math.min(1,t))))}}return n.setRGB(Math.exp(o[0]),Math.exp(o[1]),Math.exp(o[2]),De)}var cn=[-105,105],ln=[-8,20],un=[`alpine`,`canyon`,`chasm`,`sunset`],dn=null;function fn(){return dn||(dn=new N(new Uint8Array([0,0,0,0]),1,1),dn.needsUpdate=!0),dn}function pn(){return{uPanoA:{value:fn()},uPanoDA:{value:fn()},uPanoB:{value:fn()},uPanoDB:{value:fn()},uPanoFx:{value:new V(0,2,.05,1500)},uPanoMist:{value:new V(-600,250,.6,1)},uPanoMistCol:{value:new H}}}var mn=class{constructor(e,t=null){this.u=e,this.renderer=t,this.tex={},this._a=``,this._b=``,x(e=>this._load(e))}_load(e){if(!un.includes(e)||this.tex[e])return null;let t={c:null,d:null};this.tex[e]=t;let n=this.renderer,r=t=>S(`pano:${e}`,(function*(){return n&&n.initTexture&&n.initTexture(t),yield,t})()),i=h(`assets/env/${e}/skypano.webp`,{srgb:!0,repeat:!1,bitmap:!0}).then(r).then(e=>{t.c=e,this._a=this._b=``}),a=h(`assets/env/${e}/skypanod.png`,{srgb:!1,repeat:!1,bitmap:!0}).then(e=>(e.generateMipmaps=!1,e.minFilter=we,r(e))).then(e=>{t.d=e,this._a=this._b=``});return Promise.all([i,a])}_bind(e,t,n){let r=this.tex[e],i=r&&r.c&&r.d;this.u[t].value=i?r.c:fn(),this.u[n].value=i?r.d:fn()}update(e,t,n){e!==this._a&&(this._a=e,this._bind(e,`uPanoA`,`uPanoDA`)),t!==this._b&&(this._b=t,this._bind(t,`uPanoB`,`uPanoDB`)),this.u.uPanoFx.value.x=e===t?0:n}},hn=`
uniform sampler2D uPanoA;
uniform sampler2D uPanoDA;
uniform sampler2D uPanoB;
uniform sampler2D uPanoDB;
uniform vec4 uPanoFx;
uniform vec4 uPanoMist;
uniform vec3 uPanoMistCol;

vec4 apexPano(vec3 d, out float alt, out float dist) {
  alt = 0.0;
  dist = 1e6;
  float elr = asin(clamp(d.y, -1.0, 1.0));
  float azr = atan(d.x, -d.z);
  float el = elr * 57.29578;
  float az = azr * 57.29578;
  vec2 uv = vec2((az - (${cn[0].toFixed(1)})) / ${(cn[1]-cn[0]).toFixed(1)},
                 (el - (${ln[0].toFixed(1)})) / ${(ln[1]-ln[0]).toFixed(1)});
  if (uv.y > 1.0 || uv.y < 0.0 || uv.x < 0.0 || uv.x > 1.0 || uPanoMist.w < 0.001) return vec4(0.0);
  vec4 c = texture2D(uPanoA, uv);
  // r: log distance, g: shadow-face mask (halftone), b: ink (silhouettes and ridge lines)
  vec3 dn = texture2D(uPanoDA, uv).rgb;
  if (uPanoFx.x > 0.001) {
    c = mix(c, texture2D(uPanoB, uv), uPanoFx.x);
    dn = mix(dn, texture2D(uPanoDB, uv).rgb, uPanoFx.x);
  }
  c.a *= smoothstep(0.0, 0.06, uv.x) * smoothstep(1.0, 0.94, uv.x) * uPanoMist.w;
  if (c.a < 0.002) return vec4(0.0);
  dist = 1000.0 * exp(dn.r * 4.3820266); // ln 80
  alt = dist * d.y;
  vec3 col = c.rgb * uPanoFx.y;
  // halftone screen on the shadow faces (dome anchored, like the clouds), darker toward the foot
  float px = max(length(fwidth(d)), 1e-5) * 0.7;
  vec2 g = vec2(azr * cos(elr), elr) / uHalf.x;
  col *= 1.0 - 0.38 * apexDots(g, smoothstep(0.15, 0.9, dn.g) * 0.55, px / uHalf.x);
  // ink: the baked mask is soft after magnification; re-sharpen it
  float ink = smoothstep(0.3, 0.6, dn.b) * uInkFx.z;
  col = mix(col, uInk, ink);
  // aerial perspective, thinning with altitude, blue first (uFogRGB). Grows with sqrt(distance)
  // (not linearly) so the 3 layers land on evenly spaced haze steps.
  float tau = sqrt(dist * 0.001) * uPanoFx.z * exp(-max(alt, -400.0) / uPanoFx.w);
  vec3 amount = vec3(1.0) - exp(-tau * uFogRGB.xyz);
  vec3 sd = normalize(vec3(d.x, max(d.y, 0.0) + 0.004, d.z));
  vec3 fogCol = apexSkyBase(sd);
  float mu = max(dot(sd, uSunDir), 0.0);
  fogCol += uInscatterColor * uSunColor * (pow(mu, uInscatterPower) * uInscatterStrength);
  col = mix(col, fogCol, amount);
  // valley mist banks: the low ground fades into a soft mist layer
  float m = smoothstep(uPanoMist.x + uPanoMist.y, uPanoMist.x - uPanoMist.y, alt);
  col = mix(col, uPanoMistCol * uSkyGlow.w, m * uPanoMist.z);
  return vec4(col, c.a);
}
`,gn=256,_n=null;function vn(e){return(t,n)=>{let r=t*374761393+n*668265263+e*0x7fffffff|0;return r=Math.imul(r^r>>>13,0x4bf19f61),r^=r>>>16,(r>>>0)/4294967296}}function yn(e,t,n,r){let i=vn(t),a=new Float32Array(e*e),o=new Float32Array(e*e);for(let t=0;t<e;t++)for(let n=0;n<e;n++){let r=i(n,t)*Math.PI*2;a[t*e+n]=Math.cos(r),o[t*e+n]=Math.sin(r)}let s=gn/e,c=new Float32Array(gn*gn),l=1/0,u=-1/0,d=e=>e*e*e*(e*(e*6-15)+10);for(let t=0;t<gn;t++){let n=t/s,r=Math.floor(n),i=n-r,f=(r+1)%e,p=d(i);for(let n=0;n<gn;n++){let m=n/s,h=Math.floor(m),g=m-h,_=(h+1)%e,v=(t,n,r,i)=>a[n*e+t]*r+o[n*e+t]*i,y=v(h,r,g,i),b=v(_,r,g-1,i),x=v(h,f,g,i-1),S=v(_,f,g-1,i-1),C=d(g),w=y+(b-y)*C,T=w+(x+(S-x)*C-w)*p;c[t*gn+n]=T,T<l&&(l=T),T>u&&(u=T)}}let f=1/Math.max(1e-6,u-l);for(let e=0;e<gn*gn;e++)n[e*4+r]=Math.round((c[e]-l)*f*255)}function bn(){if(_n)return _n;let e=new Uint8Array(gn*gn*4);yn(4,11,e,0),yn(8,23,e,1),yn(16,37,e,2),yn(32,53,e,3);let t=new N(e,gn,gn,Ce,me);return t.wrapS=t.wrapT=ye,t.magFilter=we,t.minFilter=ge,t.generateMipmaps=!0,t.anisotropy=4,t.colorSpace=``,t.name=`sky:noise`,t.needsUpdate=!0,_n=t,t}function xn(){let e=(e,t,n,r)=>({value:new V(e,t,n,r)}),t=()=>({value:new H});return{uTime:s.uTime,uCloudA:e(.03,.03,.3,.4),uCloudB:e(.15,.1,.5,.3),uCloudA2:e(.8,.4,.4,1),uCloudB2:e(.9,.42,.15,1),uCloudShape:e(1,0,.5,0),uCloudHi:t(),uCloudLit:t(),uCloudShade:t(),uCloudDeep:t(),uCloudRim:t(),uCirrus:e(.2,.08,.4,0),uCirrus2:e(.6,.004,.2,1),uCirrusTop:t(),uCirrusUnder:t(),uCloudFx:e(.5,.5,1,.12),uCloudFx2:e(.45,.55,.8,0),uInk:t(),uInkFx:e(2.6,1.3,1,1),uHalf:e(.004,1,0,0),uRays:e(14,0,.6,.3),uRaysCol:t(),uRays2:e(0,1.2,1,0),uRaysCol2:t(),uSunWarm:e(0,.25,0,0),uSunWarmCol:t(),uSea:e(0,600,.9,450),uSeaRows:e(16e3,6500,2600,1),uSeaLit:t(),uSeaShade:t(),uSeaGap:t(),uSeaShape:e(8e-5,.5,0,0),uSun:e(18,.0096,.35,3.2),uSun2:e(.45,.6,.5,0),uSunDiscCol:t(),uSunDiscShade:t(),uSunGlowCol:{value:new H(1,.8,.5)},...pn(),uBrush:e(0,3,14,0),uNoise:{value:bn()},uEnvBelow:t(),uFront:e(0,0,.5,0)}}var Sn=`
varying vec3 vDir;
void main() {
  vDir = position;
  vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  gl_Position = p.xyww;
}
`,Cn=`
uniform vec4 uHalf;
uniform vec3 uInk;
uniform vec4 uInkFx;
// Halftone dot coverage for a density 0..1. g = dome coordinates in dot cells; aa = one pixel in
// cells. 45 degree screen, round dots growing into each other at full density.
float apexDots(vec2 g, float dens, float aa) {
  if (dens < 0.01) return 0.0;
  vec2 p = vec2(g.x + g.y, g.y - g.x) * 0.70710678;
  vec2 f = fract(p) - 0.5;
  float r = sqrt(min(dens, 1.0)) * 0.64;
  // the tiniest dots fade out instead of stopping at a hard density edge
  return (1.0 - smoothstep(r - aa, r + aa, length(f))) * smoothstep(0.01, 0.08, dens);
}
`,wn=`
${c}
${Cn}
uniform float uTime;
uniform vec4 uCloudA;
uniform vec4 uCloudB;
uniform vec4 uCloudA2;
uniform vec4 uCloudB2;
uniform vec4 uCloudShape;
uniform vec3 uCloudHi;
uniform vec3 uCloudLit;
uniform vec3 uCloudShade;
uniform vec3 uCloudDeep;
uniform vec3 uCloudRim;
uniform vec4 uCirrus;
uniform vec4 uCirrus2;
uniform vec3 uCirrusTop;
uniform vec3 uCirrusUnder;
uniform vec4 uCloudFx;
uniform vec4 uCloudFx2;
uniform vec4 uRays;
uniform vec3 uRaysCol;
uniform vec4 uRays2;
uniform vec3 uRaysCol2;
uniform vec4 uSunWarm;
uniform vec3 uSunWarmCol;
uniform vec4 uSea;
uniform vec4 uSeaRows;
uniform vec4 uSeaShape;
uniform vec3 uSeaLit;
uniform vec3 uSeaShade;
uniform vec3 uSeaGap;
uniform vec4 uSun;
uniform vec4 uSun2;
uniform vec3 uSunDiscCol;
uniform vec3 uSunDiscShade;
uniform vec3 uSunGlowCol;
uniform vec3 uEnvBelow;
uniform vec4 uFront;
uniform vec4 uBrush;
uniform sampler2D uNoise;
varying vec3 vDir;
${hn}

const float PI = 3.14159265;
const float TAU = 6.2831853;

float hsh(float n) { return fract(sin(n * 91.3458 + 17.137) * 47453.5453); }
float smin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
float wrapA(float a) { return a - TAU * floor((a + PI) / TAU); }

// Light direction in the local frame of something seen at azimuth az (x right, y up, z toward
// the viewer).
vec3 localLight(float az) {
  float sAz = atan(uSunDir.x, -uSunDir.z);
  float dA = sAz - az;
  float ch = length(uSunDir.xz);
  return vec3(sin(dA) * ch, uSunDir.y, -cos(dA) * ch);
}

// Painted light term of a normal: always partly from the front (a backlit cloud still shows a
// lit side), tops biased lit (alpine) or under-lit (sunset) by uCloudFx.x.
float paintLight(vec3 n3, vec3 L) {
  vec3 Lp = normalize(vec3(L.x, L.y + uCloudFx.x, max(L.z, 0.0) + uCloudFx2.x));
  return dot(n3, Lp);
}

// Cel colour of a cloud surface: t = light term, g = halftone coords, aa = pixel in cells,
// low = 0 top .. 1 bottom of the cloud, sunNear = closeness to the sun. A painted lit gradient
// (hot gold at the terminator to cream with a hard highlight step), a WARM-TO-COOL shade (peach-
// lilac bounce just under the terminator, lilac, then blue-violet toward the underside), and a
// TWO-SCALE GRADED halftone: fine dots grow from nothing just on the lit side of the terminator,
// and a coarser screen takes over in the core shadow and the underside where the dots merge.
vec3 celCloud(float t, vec2 g, float aa, float low, float sunNear, out float litOut) {
  float tw = uCloudFx.w;
  float th = uCloudFx2.w;
  float lit = smoothstep(th - tw, th + tw, t);
  float hiS = smoothstep(uCloudFx2.y - tw, uCloudFx2.y + tw, t);
  float grad = smoothstep(th, uCloudFx2.y + 0.25, t);
  vec3 litC = mix(uCloudLit, uCloudHi, max(hiS, grad * 0.55));
  litC = mix(litC, uCloudHi, sunNear * 0.5);
  float deep = clamp(smoothstep(th - 0.05, th - 0.75, t) * 0.6 + low * 0.7, 0.0, 1.0);
  vec3 warmSh = mix(uCloudShade, uCloudLit, 0.32);
  vec3 shC = mix(warmSh, uCloudShade, smoothstep(th - 0.02, th - 0.3, t));
  shC = mix(shC, mix(uCloudShade, uCloudDeep, 0.6), deep * deep);
  vec3 c = mix(shC, litC, lit);
  float densF = smoothstep(th + 0.22, th - 0.45, t) * (1.0 - deep) * uCloudFx2.z * 0.75;
  float densC = smoothstep(0.25, 1.0, deep) * uCloudFx2.z;
  float dF = apexDots(g, densF, aa);
  float dC = apexDots(g * 0.62 + 0.31, densC, aa * 0.62);
  vec3 dotC = mix(uCloudShade, uCloudDeep, 0.55 + 0.45 * (1.0 - lit));
  c = mix(c, dotC, max(dF * (1.0 - lit * 0.4), dC));
  litOut = lit;
  return c;
}

// One band of towering cumulus. az/el in radians, px = pixel angle, sunNear = closeness of the
// pixel to the sun (0..1, backlit silver lining). Each cloud is a BILLOWING cauliflower built
// from lobes of many sizes: big skirt billows low on the flanks, shoulder lobes along the upper
// arc and small crown lobes riding on top, all irregularly placed per cloud and smooth-unioned,
// then cut by a gently wavy, flattish base. The first lobe (front to back) that holds a pixel
// owns its shading normal, so the cel terminator follows every billow; toward the underside the
// normals fade into one cloud-wide normal, so the base is one shaded mass (no row of lens
// shapes). Ink only on the outer silhouette, heavy and broken on the shaded underside, thinning
// to nothing on the lit tops. Returns premultiplied colour + alpha.
vec4 cloudBand(float az, float el, float px, vec4 B, vec4 B2, float seed, vec3 hz, vec2 g, float aa, float inkScale, float sunNear) {
  float cw = B.z;
  float hwMax = cw * B2.y;
  float tower = uCloudShape.x;
  float Hmax = 0.75 + 0.6 * tower * 1.4 + 0.5;
  if (el < B.x - B.y * 0.5 - hwMax * 0.3 * B2.x || el > B.x + B.y * 0.5 + hwMax * Hmax * B2.x) return vec4(0.0);
  float f = az / cw;
  float k0 = floor(f);
  float k1 = k0 + (fract(f) < 0.5 ? -1.0 : 1.0);
  float best = 1e5;
  vec3 bn = vec3(0.0, 0.0, 1.0);
  float bAz = 0.0;
  float bLow = 0.0;
  float bAng = 0.0;
  float bS = 0.0;
  for (int j = 0; j < 2; j++) {
    float k = j == 0 ? k0 : k1;
    float s = mod(k, floor(TAU / cw + 0.5)) * 1.618 + seed;
    if (hsh(s) > B.w) continue;
    float cAz = (k + 0.5 + (hsh(s + 1.3) - 0.5) * 0.3) * cw;
    float hw = hwMax * (0.6 + 0.4 * hsh(s + 2.7));
    float baseEl = B.x + (hsh(s + 3.9) - 0.5) * B.y;
    float tw = tower * (0.6 + 0.8 * hsh(s + 4.4));
    float H = 0.75 + 0.6 * tw; // cloud height in half widths
    vec2 q = vec2(wrapA(az - cAz) * cos(el), (el - baseEl) / B2.x) / hw;
    if (abs(q.x) > 1.35 || q.y > H + 0.5 || q.y < -0.25) continue;
    float lean = (hsh(s + 6.1) - 0.5) * 0.3; // the crown leans to one side
    // painted turbulence: a gentle domain warp so no lobe edge is a clean arc
    vec2 qw = q + vec2(0.03 * sin(q.y * 23.0 + s * 3.0) + 0.015 * sin(q.y * 51.0 + s),
                       0.025 * sin(q.x * 19.0 + s * 2.0) + 0.012 * sin(q.x * 47.0 + s * 5.0));
    // core body (fills the inside; it owns only what no lobe covers)
    vec2 cc = vec2(lean * 0.3, H * 0.4);
    vec2 ab = vec2(0.6, H * 0.38);
    vec2 dq = (qw - cc) / ab;
    float d0 = (length(dq) - 1.0) * min(ab.x, ab.y);
    float sd = d0;
    vec2 ownN = vec2(0.0);
    bool owned = false;
    float nearD = 1e5;
    vec2 nearN = dq;
    #ifdef SKY_LQ
    const int NL = 9;
    const float N0 = 3.0;
    const float N1 = 6.0;
    #else
    const int NL = 15;
    const float N0 = 4.0;
    const float N1 = 9.0;
    #endif
    for (int i = 0; i < NL; i++) {
      float fi = float(i);
      float h1 = hsh(s + fi * 3.1);
      float h2 = hsh(s + fi * 7.3);
      float h3 = hsh(s + fi * 5.7 + 0.4);
      vec2 c;
      float r;
      if (fi < N0) {
        // skirt billows: big, low on the flanks and the front, sizes varied
        float u = (fi + 0.5 + (h1 - 0.5) * 0.7) / N0 * 2.0 - 1.0;
        r = 0.2 + 0.18 * h2;
        c = vec2(u * 0.78, r * 0.7 + 0.04 + h3 * 0.08);
      } else if (fi < N1) {
        // shoulders along the upper arc: medium, irregular spacing
        float a = mix(0.08, 0.92, (fi - N0 + 0.5 + (h1 - 0.5) * 0.8) / (N1 - N0)) * PI;
        r = (0.17 + 0.17 * h2) * (0.75 + 0.45 * sin(a));
        c = cc + vec2(cos(a) * (0.55 + 0.12 * h3) + lean * sin(a) * 0.4, sin(a) * H * (0.4 + 0.08 * h3));
      } else {
        // crown: small lobes riding the top, some tiny
        float a = mix(0.22, 0.78, (fi - N1 + 0.5 + (h1 - 0.5) * 0.9) / (float(NL) - N1)) * PI;
        r = 0.08 + 0.13 * h2 * h2 + 0.03;
        c = cc + vec2(cos(a) * (0.38 + 0.1 * h3) + lean * 0.8, sin(a) * H * (0.62 + 0.1 * h3));
      }
      r *= 1.0 - abs(c.x) * 0.1;
      vec2 e = qw - c;
      float le = length(e);
      // break the perfect circle: each lobe carries its own ring of small sub-billows
      // (cauliflower), strongest on the upper side, flat toward the base
      float bumps = sin(atan(e.y, e.x) * (4.0 + floor(h2 * 4.0)) + h1 * 6.3) * (0.5 + 0.5 * e.y / max(le, 1e-4));
      float d = le - r * (1.0 + 0.09 * bumps);
      sd = smin(sd, d, 0.025 + 0.02 * h3);
      if (!owned && d < 0.0) { owned = true; ownN = e / r; }
      if (d < nearD) { nearD = d; nearN = e / r; }
    }
    // flattish, gently wavy base; the ends curl up into the skirt billows
    float yb = 0.03 * sin(q.x * 9.0 + s * 5.0) + 0.025 * sin(q.x * 4.3 + s) + 0.018 * sin(q.x * 21.0 + s * 3.0)
             + 0.3 * pow(abs(q.x), 3.0);
    float cut = yb - q.y;
    float hcut = clamp(0.5 + 0.5 * (cut - sd) / 0.05, 0.0, 1.0);
    sd = mix(sd, cut, hcut) + 0.05 * hcut * (1.0 - hcut);
    if (!owned) ownN = d0 < 0.0 ? dq * 0.85 : nearN;
    if (sd < best) {
      best = sd;
      vec2 pn = ownN;
      if (dot(pn, pn) > 1.0) pn = normalize(pn);
      // whole-cloud dome normal; lobes bulge it on the upper body, the underside stays one mass
      vec2 gn = vec2(q.x * 0.8, (q.y - H * 0.45) / (H * 0.6));
      float lowW = 1.0 - smoothstep(0.12, H * 0.42, q.y);
      vec2 n2 = mix(gn, pn, uCloudShape.z * (1.0 - 0.85 * lowW));
      float l2 = min(dot(n2, n2), 1.0);
      bn = vec3(n2, sqrt(1.0 - l2));
      bAz = cAz;
      bLow = 1.0 - smoothstep(0.0, H * 0.6, q.y);
      bAng = atan(q.y - H * 0.4, q.x);
      bS = s;
      best = sd * hw;
    }
  }
  float soft = px * uCloudFx.z;
  float a = 1.0 - smoothstep(-soft, soft, best);
  if (a < 0.002) return vec4(0.0);
  vec3 L = localLight(bAz);
  float t = paintLight(bn, L) - bLow * 0.3;
  float lit;
  vec3 c = celCloud(t, g, aa, bLow, sunNear, lit);
  // hard rim on the sun-facing silhouette, just inside the ink; wider and hotter near the sun
  vec2 lxy = normalize(L.xy + vec2(0.0, 0.2));
  float facing = smoothstep(0.1, 0.5, dot(normalize(bn.xy + 1e-4), lxy));
  float rimW = px * inkScale * (5.0 + 9.0 * sunNear);
  float rim = (1.0 - smoothstep(rimW * 0.75, rimW, -best)) * max(facing, sunNear) * min(uCloudFx.y + sunNear, 1.0);
  c = mix(c, uCloudRim, rim);
  // ink on the outer silhouette only: heavy on the shaded underside, varying along the edge like
  // a brush (thick / thin pulses), thinning to nothing on the lit tops (a broken line)
  float sl = smoothstep(-0.4, 0.55, dot(normalize(bn.xy + 1e-4), lxy));
  float pulse = 0.55 + 0.45 * sin(bAng * 9.0 + bS * 4.0) * sin(bAng * 4.0 + bS * 2.3 + 1.0);
  float wOut = px * inkScale * uInkFx.x * mix(1.5, 0.0, sl) * mix(1.0, pulse, 0.5 + 0.5 * sl) * (1.0 - 0.5 * sunNear);
  float inkO = (1.0 - smoothstep(wOut - px * 0.6, wOut + px * 0.6, -best)) * smoothstep(px * 0.3, px * 0.9, wOut);
  c = mix(c, uInk, inkO);
  c = mix(c, hz, B2.z);
  float al = a * B2.w;
  return vec4(c * uSkyGlow.w * al, al);
}

// Swept cirrus: long tapered BRUSHSTROKE clouds, pointed at both ends (a fat belly just behind
// the head, a long tapering tail), gently bowed, each with a thinner companion stroke laid under
// it. Painted in 3 cel tones: a hard lit leading (upper) edge, the top colour, and the underside
// colour with a few halftone dots, plus a thin ink lick under the belly. Never a card edge and no
// ruled bristle lines. Returns premultiplied colour + alpha.
vec4 cirrusBand(float az, float el, float px, vec2 g, float aa, float inkScale) {
  float cw = uCirrus.z;
  float reach = cw * uCirrus2.x * 1.3;
  if (el < uCirrus.x - uCirrus.y - reach * 0.5 || el > uCirrus.x + uCirrus.y + reach * 0.5) return vec4(0.0);
  float f = az / cw;
  float k0 = floor(f);
  vec4 acc = vec4(0.0);
  for (int j = -1; j <= 1; j++) {
    float k = k0 + float(j);
    float s0 = mod(k, floor(TAU / cw + 0.5)) * 2.371 + 41.0;
    if (hsh(s0) > uCirrus.w) continue;
    float cAz0 = (k + 0.5 + (hsh(s0 + 1.1) - 0.5) * 0.6) * cw;
    float cEl0 = uCirrus.x + (hsh(s0 + 2.3) - 0.5) * 2.0 * uCirrus.y;
    float len0 = cw * uCirrus2.x * (0.55 + 0.6 * hsh(s0 + 3.7));
    float T0 = uCirrus2.y * (0.6 + 0.7 * hsh(s0 + 6.6));
    float ang = uCirrus2.z * (0.5 + hsh(s0 + 4.1)) + (hsh(s0 + 9.4) - 0.5) * 0.3;
    float ca = cos(ang);
    float sa = sin(ang);
    for (int m = 0; m < 2; m++) {
      // m = 0: the main stroke; m = 1: a thinner, shorter companion under it, shifted back
      float fm = float(m);
      float s = s0 + fm * 13.7;
      float len = len0 * (1.0 - 0.35 * fm);
      float T = T0 * (1.0 - 0.45 * fm);
      vec2 p = vec2(wrapA(az - cAz0) * cos(el), el - cEl0);
      vec2 r = vec2(p.x * ca + p.y * sa, -p.x * sa + p.y * ca);
      r += fm * vec2(len0 * (0.25 + 0.2 * hsh(s + 1.0)), T0 * 2.1);
      float u = r.x / len;
      if (abs(u) > 1.0) continue;
      float bend = len * 0.1 * (u * u - 0.33) * (hsh(s + 5.5) * 2.0 - 0.7) + len * 0.03 * sin(u * 3.0 + hsh(s + 7.7) * 6.0);
      float v = (r.y - bend) / T;
      // pointed both ends: belly just behind the head (u = -0.45), long tail to u = 1
      float uu = (u + 0.45) / (u < -0.45 ? 0.55 : 1.45);
      float prof = pow(max(1.0 - uu * uu, 0.0), 0.85);
      // feathered brush edge: the outline frays more toward the tail
      float fray = smoothstep(-0.2, 0.9, u);
      float wob = prof * (0.9 + 0.1 * sin(u * 17.0 + hsh(s + 8.1) * 6.0)
                  + fray * (0.18 * sin(u * 43.0 + hsh(s + 3.3) * 9.0) + 0.1 * sin(u * 97.0 + v * 2.0)));
      if (abs(v) > wob + 0.3) continue;
      float pxv = px / T;
      float al = 1.0 - smoothstep(wob - pxv, wob + pxv, abs(v));
      if (al < 0.002) continue;
      float vn = v / max(wob, 1e-3); // -1 underside .. 1 top edge
      vec3 c = mix(uCirrusUnder, uCirrusTop, smoothstep(-0.25, -0.05, vn));
      // hard lit leading edge along the top
      float rimW = min(0.35, pxv * 3.0 * inkScale);
      c = mix(c, uCloudRim, step(1.0 - rimW / max(wob, 1e-3), vn) * smoothstep(-0.9, -0.4, u) * smoothstep(0.9, 0.5, u));
      c = mix(c, mix(uCirrusUnder, uCloudDeep, 0.45), apexDots(g * 1.3, smoothstep(-0.1, -0.95, vn) * 0.5 * uCloudFx2.z, aa * 1.3));
      // a thin ink lick under the belly only
      float wI = pxv * inkScale * 1.2;
      float ink = (1.0 - smoothstep(wI * 0.5, wI * 1.2, wob - abs(v))) * step(v, 0.0) * smoothstep(0.45, 0.75, prof) * (1.0 - fm);
      c = mix(c, uInk, ink * 0.85);
      al *= uCirrus2.w;
      acc = acc * (1.0 - al) + vec4(c * uSkyGlow.w * al, al);
    }
  }
  return acc;
}

// One row of the cloud sea at distance D: a chain of round puffs on a horizontal line, everything
// below the line filled. Inked top edge, halftone body. Returns colour + alpha (straight).
vec4 seaRow(float az, float el, float px, float D, float seed, vec3 hz, float cover, vec2 g, float aa, float inkScale) {
  float rowEl = -atan(uSea.y / D);
  float R = uSea.w / D; // puff radius (rad)
  float squash = 0.55;
  float cw = R * 1.6;
  float f = az / cw;
  float k0 = floor(f);
  float sd = (rowEl - el) / squash;
  float own = 1e5;
  vec3 pc = vec3(0.0, rowEl, R);
  float puffy = uSeaRows.w;
  if (puffy > 0.001 && el > rowEl - R && el < rowEl + R * 1.3 * squash) {
    for (int j = -1; j <= 1; j++) {
      float k = k0 + float(j);
      float s = k * 1.618 + seed;
      if (hsh(s) > cover) continue;
      float r = R * (0.65 + 0.55 * hsh(s + 2.1)) * puffy;
      float cAz = (k + 0.5 + (hsh(s + 1.3) - 0.5) * 0.5) * cw;
      vec2 c = vec2(cAz, rowEl + (hsh(s + 3.3) - 0.35) * r * 0.5);
      vec2 dq = vec2(wrapA(az - c.x) * cos(el), (el - c.y) / squash);
      float d = length(dq) - r;
      if (d < own) { own = d; pc = vec3(c, r); }
      sd = smin(sd, d, R * 0.12);
    }
  }
  float a = 1.0 - smoothstep(-px * 1.2, px * 1.2, sd);
  if (a < 0.002) return vec4(0.0);
  vec3 L = localLight(az);
  float lit = 0.0;
  if (own < 0.0) {
    vec2 n2 = vec2(wrapA(az - pc.x) * cos(el), (el - pc.y) / squash) / pc.z;
    float l2 = min(dot(n2, n2), 1.0);
    float t = paintLight(vec3(n2, sqrt(1.0 - l2)), L);
    lit = smoothstep(uCloudFx2.w - uCloudFx.w, uCloudFx2.w + uCloudFx.w, t) * smoothstep(0.0, -px * 2.0, own);
  }
  float body = clamp((rowEl - el) / max(R * 2.5, 1e-4), 0.0, 1.0);
  vec3 c = mix(uSeaShade, uSeaGap, step(0.45, body));
  c = mix(c, uSeaGap, apexDots(g, (0.25 + body) * uCloudFx2.z * 0.8, aa));
  c = mix(c, uSeaLit, lit);
  float rim = smoothstep(-px * 6.0, 0.0, sd) * (1.0 - body) * uSeaShape.y * smoothstep(-0.2, 0.6, -L.z + L.y);
  c = mix(c, uCloudRim, rim * 0.6);
  float wOut = px * inkScale * uInkFx.y * 1.2;
  float ink = 1.0 - smoothstep(wOut - px * 0.6, wOut + px * 0.6, -sd);
  c = mix(c, uInk, ink * (1.0 - body));
  c = mix(c, hz, 1.0 - exp(-D * uSeaShape.x));
  return vec4(c, a);
}

void main() {
  vec3 d = normalize(vDir);
  vec3 col = apexSkyBase(d);
  float mu = dot(d, uSunDir);
  vec3 hzDir = normalize(vec3(d.x, 0.0, d.z) + vec3(1e-4, 0.0, 0.0));
  vec3 hz = apexSkyBase(hzDir);
  float occl = 0.0;

#ifndef SKY_ENV
  float az = atan(d.x, -d.z);
  float el = asin(clamp(d.y, -1.0, 1.0));
  float px = max(length(fwidth(d)), 1e-5) * 0.7;
  float inkScale = uInkFx.w;
  // dome-anchored halftone coordinates
  vec2 g = vec2(az * cos(el), el) / uHalf.x;
  float aa = px / uHalf.x;

  // ---- brushed paint: long horizontal dry-brush streaks in the gradient (one noise tap),
  // strongest mid-sky, fading toward the horizon and the zenith
  if (uBrush.x > 0.001) {
    vec2 bu = vec2(az * uBrush.y / TAU + el * 0.35, el * uBrush.z / TAU);
    vec4 nz = texture2D(uNoise, bu);
    float br = dot(nz, vec4(0.25, 0.45, 0.3, 0.0)) - 0.5;
    float bw = smoothstep(0.02, 0.15, d.y) * (1.0 - smoothstep(0.55, 0.9, d.y));
    col *= 1.0 + uBrush.x * bw * clamp(br * 4.0, -1.0, 1.0);
  }

  // ---- sun position on the image plane (round at any FOV) ----
  vec3 vd = mat3(viewMatrix) * d;
  vec3 vs = mat3(viewMatrix) * uSunDir;
  float sang;
  vec2 ip = vec2(0.0);
  bool front = vs.z < -0.05 && vd.z < -0.05;
  if (front) {
    ip = vd.xy / -vd.z - vs.xy / -vs.z;
    sang = length(ip) * -vs.z;
  } else {
    sang = acos(clamp(mu, -1.0, 1.0));
  }
  float R = uSun.y;

  // ---- god-ray shafts: additive warm gold wedges of random width and length, soft edged,
  // brightest at the sun and falling off along their length (no hard ends), behind the clouds
  // ---- warm wash around the sun: the deep blue warms to cream / peach toward the disc
  if (uSunWarm.x > 0.001) {
    float sa = acos(clamp(mu, -1.0, 1.0));
    float ww = exp(-sa / uSunWarm.y);
    // lighten through the sky's own light sun-side blue first, cream only close in (a straight
    // blue -> cream mix greys out in the middle)
    vec3 wc = mix(uSkyHorizonSun * uSkyGlow.w * 1.15, uSunWarmCol * uSkyGlow.w, smoothstep(0.35, 0.85, ww));
    col = mix(col, wc, uSunWarm.x * smoothstep(0.0, 0.7, ww));
  }

  float rays = 0.0;
  if (uRays.y > 0.001 && front && sang < uRays.z) {
    float ang = atan(ip.y, ip.x);
    float waA = px / max(sang, 1e-4); // one pixel, in radians of angle around the sun
    float nearS = exp(-sang / (R * 6.0));
    float start = smoothstep(R * 0.9, R * 1.5, sang);
    if (uRays2.x < 0.5) {
      // a FEW broad, uneven warm-gold shafts falling away from the sun (toward the screen centre
      // and down), each its own width, length and strength, a brighter spine, hard cel edges.
      // Drawn behind the clouds, so they show through the gaps between them.
      vec2 sIp = vs.xy / -vs.z;
      vec2 sdir = normalize(-sIp + vec2(1e-4, 0.0));
      float a0 = atan(sdir.y, sdir.x);
      float sh = 0.0;
      for (int k = 0; k < 6; k++) {
        float fk = float(k);
        if (fk >= uRays.x) break;
        float h1 = hsh(fk * 3.7 + 1.3);
        float h2 = hsh(fk * 5.3 + 2.9);
        float h3 = hsh(fk * 7.1 + 0.7);
        float ak = a0 + uRays2.y * ((fk + 0.5) / uRays.x - 0.5 + (h1 - 0.5) * 0.55 / uRays.x);
        float wk = mix(0.035, 0.11, h2) * uRays2.z;
        float da = abs(wrapA(ang - ak));
        float edge = 1.0 - smoothstep(wk * 0.7 - waA, wk + waA, da);
        float spine = 1.0 - 0.45 * smoothstep(0.0, wk, da);
        float lenk = uRays.z * (0.5 + 0.5 * h3);
        float fall = 1.0 - smoothstep(lenk * 0.25, lenk, sang);
        sh = min(sh + edge * spine * fall * (0.55 + 0.45 * hsh(fk * 9.7 + 4.0)), 1.0);
      }
      rays = sh * start * uRays.y;
      // hot core next to the disc: the shafts are solid warm gold there, fading to a light
      // cream-gold glaze over the sky farther out
      col = mix(col, uRaysCol * uSkyGlow.w * (1.0 + 1.2 * nearS), min(rays * (0.55 + 0.45 * nearS), 1.0));
    } else {
      // a FULL radial fan of wedges alternating two warm hues (sunset), uneven widths
      float th = (ang + 0.07 * sin(ang * 3.0 + 1.0) + 0.04 * sin(ang * 7.0 + 2.0)) / TAU * uRays.x;
      float pxTh = waA * uRays.x / TAU;
      float par = clamp(0.5 + sin(PI * th) / (PI * max(pxTh, 1e-4) * 2.0), 0.0, 1.0);
      float kc = floor(th);
      float lenk = uRays.z * (0.65 + 0.35 * hsh(mod(kc, uRays.x) + 5.1));
      float fall = 1.0 - smoothstep(lenk * 0.2, lenk, sang);
      vec3 wc = mix(uRaysCol2, uRaysCol, par);
      rays = fall * start * uRays.y;
      col = mix(col, wc * uSkyGlow.w * (1.0 + 0.6 * nearS), min(rays * mix(0.65, 1.0, par), 1.0));
      rays *= par;
    }
  }

  // ---- fine halftone glow around the sun: dot density fades smoothly outward (no ring edge)
  if (uSun2.z > 0.001 && front) {
    float x = sang / R;
    float dens = uSun2.z * exp(-max(x - 1.0, 0.0) / max(uSun.w * 0.4, 0.1));
    col = mix(col, uSunGlowCol * uSkyGlow.w, apexDots(g * 1.6 + 0.25, dens, aa * 1.6));
  }
  float sunNear = front ? exp(-sang / max(uRays.z * 0.22, R * 3.0)) : 0.0;

  // ---- swept cirrus streaks (behind the cumulus) ----
  if (uCirrus.w > 0.001) {
    vec4 ci = cirrusBand(az, el, px, g, aa, inkScale);
    col = col * (1.0 - ci.a) + ci.rgb;
  }

  // ---- sculpted cumulus: far band (A) under the near band (B) ----
  #ifndef SKY_LQ
  if (uCloudA.w > 0.001) {
    vec4 cA = cloudBand(az, el, px, uCloudA, uCloudA2, 3.17, hz, g, aa, inkScale * 0.7, sunNear);
    col = col * (1.0 - cA.a) + cA.rgb;
    occl = max(occl, cA.a);
  }
  #endif
  if (uCloudB.w > 0.001) {
    vec4 cB = cloudBand(az, el, px, uCloudB, uCloudB2, 11.9, hz, g, aa, inkScale, sunNear);
    col = col * (1.0 - cB.a) + cB.rgb;
    occl = max(occl, cB.a);
  }
  // rays cross in front of the clouds only faintly (they come from behind them)
  col *= 1.0 + rays * uRays.w * occl;
#endif

  // ---- far ranges (baked cel layers), aerial haze ----
  float pAlt, pDist;
  vec4 pano = apexPano(d, pAlt, pDist);
  col = mix(col, pano.rgb, pano.a);
  occl = max(occl, pano.a);

#ifndef SKY_ENV
  // ---- cloud sea / valley haze: 3 receding rows, each in front of the ranges behind it ----
  if (uSea.x > 0.001 && d.y < 0.03) {
    #ifndef SKY_LQ
    vec4 r0 = seaRow(az, el, px, uSeaRows.x, 5.3, hz, uSea.z, g, aa, inkScale * 0.6);
    r0.a *= uSea.x * (pDist > uSeaRows.x ? 1.0 : 1.0 - pano.a);
    col = mix(col, r0.rgb * uSkyGlow.w, r0.a);
    #endif
    vec4 r1 = seaRow(az, el, px, uSeaRows.y, 8.9, hz, uSea.z, g, aa, inkScale * 0.8);
    r1.a *= uSea.x * (pDist > uSeaRows.y ? 1.0 : 1.0 - pano.a);
    col = mix(col, r1.rgb * uSkyGlow.w, r1.a);
    vec4 r2 = seaRow(az, el, px, uSeaRows.z, 2.1, hz, uSea.z, g, aa, inkScale);
    r2.a *= uSea.x * (pDist > uSeaRows.z ? 1.0 : 1.0 - pano.a);
    col = mix(col, r2.rgb * uSkyGlow.w, r2.a);
  }

  // ---- sun: hard disc (hot core, display rim colour, halftone lower half) + flat halo ----
  float saa = max(fwidth(sang), 1e-5) * 1.2;
  float disc = 1.0 - smoothstep(R - saa, R + saa, sang);
  float vis = 1.0 - occl;
  if (disc > 0.0) {
    vec2 u = front ? ip * -vs.z / R : vec2(0.0);
    float lowSide = clamp(0.5 - 0.5 * (u.y * 0.8 - u.x * 0.6), 0.0, 1.0); // lower right half
    vec3 dc = mix(uSunDiscCol, uSunDiscShade, apexDots(g, smoothstep(0.35, 1.0, lowSide) * uSun2.y, aa));
    // solid, blown-out disc: the hot core is the disc colour pushed to high radiance (white-yellow
    // after the tone curve), never a darker or tinted centre
    float core = (1.0 - smoothstep(uSun2.x * R - saa, uSun2.x * R + saa * 4.0, sang)) * step(0.001, uSun2.x);
    float mx = max(max(uSunDiscCol.r, uSunDiscCol.g), max(uSunDiscCol.b, 1e-3));
    vec3 sc = mix(dc * uSkyGlow.w, uSunDiscCol / mx * uSun.x, core);
    col = mix(col, sc, disc * vis);
  }
  // flat halo: an even glow out to uSun.w disc radii with a soft edge
  float x = sang / R;
  // soft halo bleeding into the clouds: exponential falloff, no circular edge
  float halo = uSun.z * exp(-max(x - 1.0, 0.0) / max(uSun.w * 0.45, 0.1));
  col = mix(col, uSunGlowCol * uSkyGlow.w, halo * (1.0 - disc) * (1.0 - occl * 0.6));
  // weather front (biome hand-off): everything, sun included, sinks into the horizon haze
  if (uFront.x > 0.001) {
    float veil = mix(uFront.x, uFront.y, smoothstep(0.0, uFront.z, max(d.y, 0.0)));
    col = mix(col, hz, veil);
  }
#else
  col = mix(col, uEnvBelow * uSkyGlow.w, smoothstep(-0.02, -0.25, d.y));
#endif
  gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
}
`;function Tn(e,{env:t=!1,lq:n=!1}={}){let r={};return t&&(r.SKY_ENV=``),n&&(r.SKY_LQ=``),new Me({name:t?`sky:dome-env`:`sky:dome`,defines:r,uniforms:{...s,...e},vertexShader:Sn,fragmentShader:wn,side:1,depthWrite:!1,depthTest:!t,fog:!1})}var En=3600;function Dn(e){let t=new R(2,2,6,40);t.rotateX(-Math.PI/2);let n=t.attributes.position.count,r=t.index.array,i=new Float32Array(n*3*e),a=new Float32Array(n*e),o=[];for(let s=0;s<e;s++){i.set(t.attributes.position.array,s*n*3),a.fill(s,s*n,(s+1)*n);for(let e=0;e<r.length;e++)o.push(r[e]+s*n)}let s=new he;return s.setAttribute(`position`,new G(i,3)),s.setAttribute(`aSlice`,new G(a,1)),s.setIndex(o),s.boundingSphere=new le(new U,1e7),t.dispose(),s}var On=`
attribute float aSlice;
uniform vec3 uCameraPos;
uniform vec3 uDeck;
uniform vec4 uMistShape; // offset below deck, spacing, radius, flat-beyond distance
varying vec3 vApWorldPos;
varying float vSlice;
void main() {
  vec2 xz = position.xz * uMistShape.z + uCameraPos.xz;
  float dz = clamp(xz.y - uCameraPos.z, -uMistShape.w, uMistShape.w);
  float y = uDeck.x - uMistShape.x - aSlice * uMistShape.y + uDeck.y * dz;
  vec3 wp = vec3(xz.x, y, xz.y);
  vApWorldPos = wp;
  vSlice = aSlice;
  gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
}
`,kn=`
${d}
uniform sampler2D uNoise;
uniform float uTime;
uniform vec4 uMist; // amount, cover, near, far
uniform vec3 uMistColor;
uniform vec4 uMistShape;
uniform float uLayers;
varying float vSlice;
void main() {
  vec3 wp = vApWorldPos;
  // toy look: one big low-frequency octave -> large soft flat banks, no wisps
  vec2 p = wp.xz * 0.0011 + vec2(uTime * 0.002 * (1.0 + vSlice * 0.4), vSlice * 0.371);
  float n = texture2D(uNoise, p).r;
  float a = smoothstep(uMist.y - 0.12, uMist.y + 0.22, n);
  float dist = length(wp.xz - uCameraPos.xz);
  a *= smoothstep(uMist.z, uMist.w, dist) * (1.0 - smoothstep(uMistShape.z * 0.55, uMistShape.z * 0.95, dist));
  // Top sheet densest; lower sheets thin out and darken slightly (self-shadowed).
  float layerK = 1.0 - vSlice / max(uLayers, 1.0) * 0.45;
  a *= uMist.x * layerK * (1.6 / uLayers);
  vec3 dir = normalize(wp - uCameraPos);
  float mu = max(dot(dir, uSunDir), 0.0);
  vec3 col = uMistColor * uSkyGlow.w * (0.8 + 0.2 * layerK);
  col += uInscatterColor * uSunColor * (pow(mu, uInscatterPower) * uInscatterStrength * 0.3);
  col = apexAerial(col, wp);
  gl_FragColor = vec4(col, clamp(a, 0.0, 1.0));
}
`,An=class{constructor(e=3){this.layers=e,this.uniforms={...s,uNoise:{value:bn()},uMist:{value:new V(.5,.5,160,420)},uMistColor:{value:new H(`#e6eefa`)},uMistShape:{value:new V(55,14,En,450)},uLayers:{value:e}},this.material=new Me({name:`sky:mist`,uniforms:this.uniforms,vertexShader:On,fragmentShader:kn,transparent:!0,depthWrite:!1,fog:!1}),this.mesh=new ke(Dn(e),this.material),this.mesh.name=`sky:mist`,this.mesh.frustumCulled=!1,this.mesh.renderOrder=-5,this.mesh.userData.budget=`sky`}set(e,t,n,r,i,a){this.uniforms.uMist.value.set(e,t,n,r);let o=this.uniforms.uMistShape.value;o.x=i,o.y=a,this.mesh.visible=e>.002}},jn=`
attribute vec2 aCell; // cell offset from the camera cell (integer)
uniform vec3 uCameraPos;
uniform vec3 uDeck;
uniform vec4 uCards;  // density, cell size (m), width (m), height/width
uniform vec4 uCards2; // offset below deck (m), height jitter (m), near fade (m), grid half-extent (cells)
varying vec3 vApWorldPos;
varying vec2 vUv;
varying float vSeed;
varying float vFade;
varying vec3 vRight;
varying vec3 vToCam;

float h1(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

void main() {
  float C = uCards.y;
  vec2 camCell = floor(uCameraPos.xz / C);
  vec2 cell = camCell + aCell;
  float r0 = h1(cell);
  float r1 = h1(cell + 17.31);
  float r2 = h1(cell + 41.77);
  float r3 = h1(cell + 73.13);
  float present = step(r0, uCards.x);
  vec2 cxz = (cell + 0.15 + 0.7 * vec2(r1, r2)) * C;
  float dz = clamp(cxz.y - uCameraPos.z, -uDeck.z, uDeck.z);
  float baseY = uDeck.x + uDeck.y * dz - uCards2.x - r3 * uCards2.y;
  float w = uCards.z * (0.55 + 0.9 * r1 * r2 + 0.25 * r3);
  float h = w * uCards.w * (0.75 + 0.5 * r2);
  vec3 center = vec3(cxz.x, baseY, cxz.y);
  vec3 toCam = uCameraPos - center;
  toCam.y = 0.0;
  float dist = length(toCam);
  toCam /= max(dist, 1e-3);
  vec3 right = vec3(toCam.z, 0.0, -toCam.x);
  // Fade at the grid edge (no pop when a cell scrolls in) and near the camera.
  float edge = uCards2.w * C;
  vFade = present * (1.0 - smoothstep(edge * 0.6, edge * 0.95, dist)) * smoothstep(uCards2.z, uCards2.z * 1.8, dist);
  vec3 wp = center + right * (position.x * w) + vec3(0.0, (position.y + 0.5) * h, 0.0);
  if (vFade <= 0.0) wp = center; // degenerate: rasterises nothing
  vApWorldPos = wp;
  vUv = vec2(position.x + 0.5, position.y + 0.5);
  vSeed = floor(r0 * 97.0) + floor(r1 * 89.0) * 101.0; // integer: the fragment hash needs it exact
  vRight = right;
  vToCam = toCam;
  gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
}
`,Mn=`
${d}
${Cn}
uniform vec3 uCloudDeep;
uniform vec3 uCloudRim;
uniform vec3 uCloudHi;
uniform vec3 uCardLit;
uniform vec3 uCardShade;
uniform vec4 uCardFx; // top bias, toon step width
uniform vec4 uCards;
varying vec2 vUv;
varying float vSeed;
varying float vFade;
varying vec3 vRight;
varying vec3 vToCam;
float hsh(float n) { return fract(sin(n * 91.3458 + 17.137) * 47453.5453); }
float smin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
void main() {
  if (vFade <= 0.001) discard;
  // Painted cumulus: smooth union of 7 round puffs of varied size (round in world space), flat base.
  float hgt = 2.0 * uCards.w; // card height in half widths
  vec2 q = vec2(vUv.x * 2.0 - 1.0, vUv.y * hgt);
  float fit = min(1.0, hgt / 0.78);
  float s = floor(vSeed + 0.5) * 0.0137; // varyings interpolate inexactly: snap back to the integer
  float sd = 1e5;
  float own = 1e5;
  float frontMin = 1e5;
  float inner = 1e5;
  float near = 1e5;
  vec3 pc = vec3(0.0, 0.0, 1.0);
  vec3 pn = pc;
  // centre puff in front, then outward: the first puff containing the pixel owns it, and ink runs
  // along the edge of any puff in front of the owner
  for (int i = 0; i < 7; i++) {
    // centre first, then alternating outward: big billows in the middle, smaller toward the ends,
    // sizes and heights varied per card (a billowing cumulus crown, not a row of equal humps)
    float fi = i == 0 ? 3.0 : i == 1 ? 2.0 : i == 2 ? 4.0 : i == 3 ? 1.0 : i == 4 ? 5.0 : i == 5 ? 0.0 : 6.0;
    float x = -0.72 + fi * 0.24 + (hsh(s + fi * 3.1) - 0.5) * 0.14;
    float r = (0.16 + 0.24 * hsh(s + fi * 7.3)) * (1.0 - abs(x) * 0.55) * fit;
    vec2 c = vec2(x, r * (0.55 + 0.5 * hsh(s + fi * 1.7)) + 0.02);
    float d = length(q - c) - r;
    sd = smin(sd, d, 0.05);
    if (d < 0.0 && own >= 0.0) { own = d; pc = vec3(c, r); inner = frontMin; }
    if (d < near) { near = d; pn = vec3(c, r); }
    frontMin = min(frontMin, d);
  }
  if (own >= 0.0) pc = pn;
  sd = max(sd, -q.y + 0.02);
  float aa = max(fwidth(sd), 1e-4) * 1.2;
  float a = 1.0 - smoothstep(-aa, aa, sd);
  if (a < 0.004) discard;
  vec2 n2 = mix((q - pc.xy) / pc.z, vec2(q.x * 0.9, (q.y - hgt * 0.35) / (hgt * 0.5)), 0.5);
  float l2 = min(dot(n2, n2), 1.0);
  vec3 N = vRight * n2.x + vec3(0.0, n2.y, 0.0) + vToCam * sqrt(1.0 - l2);
  // painted light: never fully from behind (a backlit card still shows a lit side), tops biased lit
  float back = min(dot(uSunDir, vToCam), 0.0);
  vec3 Lp = normalize(uSunDir - vToCam * back + vToCam * 0.45 + vec3(0.0, uCardFx.x, 0.0));
  float t = dot(N, Lp);
  float lit = smoothstep(-uCardFx.y, uCardFx.y, t - 0.05);
  // painted lit gradient: pink-gold toward a hot highlight on the tops facing the light
  vec3 col = mix(uCardShade, mix(uCardLit, uCloudHi, smoothstep(0.35, 0.75, t) * 0.75), lit);
  // halftone (dome anchored, like the sky): shade dots across the terminator, deep dots in the shade
  vec3 dir = normalize(vApWorldPos - uCameraPos);
  float el = asin(clamp(dir.y, -1.0, 1.0));
  vec2 g = vec2(atan(dir.x, -dir.z) * cos(el), el) / uHalf.x;
  float px = max(length(fwidth(dir)), 1e-5) * 0.7;
  float hdot = px / uHalf.x;
  col = mix(col, uCardShade, apexDots(g, (1.0 - smoothstep(0.05, 0.4, t)) * lit * 0.7, hdot));
  col = mix(col, uCloudDeep, apexDots(g + 0.5, (1.0 - lit) * (0.2 + 0.5 * (1.0 - q.y / hgt)), hdot));
  // rim on the sun side, ink on the silhouette (heavier underneath) and between puffs
  float ow = aa / 1.2 * uInkFx.w;
  float inkO = 1.0 - smoothstep(ow * 1.6, ow * 2.6, -sd);
  float inkI = 1.0 - smoothstep(ow * 0.7, ow * 1.5, inner);
  col = mix(col, uCloudRim, (1.0 - smoothstep(ow * 2.6, ow * 5.0, -sd)) * smoothstep(0.3, 0.7, t) * 0.8);
  col = mix(col, uInk, max(inkO * smoothstep(0.08, 0.3, q.y / hgt), inkI * 0.7 * step(0.0, -sd - ow * 3.0)));
  col *= uSkyGlow.w;
  // half the aerial fade: the sea keeps its cel colours and ink instead of turning to milk
  col = mix(col, apexAerial(col, vApWorldPos), 0.5);
  // the base melts into the haze below (cards stand in a sea: no hard flat bottoms)
  a *= smoothstep(0.0, 0.35, q.y / hgt);
  gl_FragColor = vec4(col, a * vFade);
}
`,Nn=class{constructor(e=8,t=null){this.grid=e;let n=e/2,r=new R(1,1),i=new Se;i.index=r.index,i.setAttribute(`position`,r.attributes.position);let a=new Float32Array(e*e*2),o=0;for(let t=0;t<e;t++)for(let r=0;r<e;r++)a[o++]=r-n,a[o++]=t-n;i.setAttribute(`aCell`,new re(a,2)),i.instanceCount=e*e,i.boundingSphere=new le(new U,1e7),this.uniforms={...s,uCards:{value:new V(0,600,260,.45)},uCards2:{value:new V(40,30,140,n)},uCardLit:{value:new H},uCardShade:{value:new H},uCardFx:{value:new V(.5,.12,0,0)},uHalf:t?t.uHalf:{value:new V(.004,1,0,0)},uInk:t?t.uInk:{value:new H},uInkFx:t?t.uInkFx:{value:new V(2.4,1.2,1,1)},uCloudDeep:t?t.uCloudDeep:{value:new H},uCloudRim:t?t.uCloudRim:{value:new H},uCloudHi:t?t.uCloudHi:{value:new H(1,1,1)}},this.material=new Me({name:`sky:cards`,uniforms:this.uniforms,vertexShader:jn,fragmentShader:Mn,transparent:!0,depthWrite:!1,fog:!1}),this.mesh=new ke(i,this.material),this.mesh.name=`sky:cards`,this.mesh.frustumCulled=!1,this.mesh.renderOrder=-4,this.mesh.userData.budget=`sky`}set(e,t,n,r,i,a,o){this.uniforms.uCards.value.set(e,t,n,r);let s=this.uniforms.uCards2.value;s.x=i,s.y=a,s.z=o,this.mesh.visible=e>.002}},Pn=Math.PI/180,Fn=Object.keys(Ht).filter(e=>typeof Ht[e]==`string`),In=Object.keys(Ht).filter(e=>typeof Ht[e]==`number`),Ln=.26;function Rn(e,t){let n={colors:{},nums:{},sunDir:new U};for(let r of Fn)n.colors[r]=Vt.includes(r)&&t?sn(e[r],t):new H(e[r]);for(let t of In)n.nums[t]=e[t];let r=e.sunAzimuth*Pn,i=e.sunElevation*Pn;return n.sunDir.set(Math.sin(r)*Math.cos(i),Math.sin(i),-Math.cos(r)*Math.cos(i)).normalize(),n}var zn=class{constructor(e){this.ctx=e,this.environment=null,this.compiled=new Map,this.p=Rn(Wt(`alpine`),null),this._toneKey=-1,this._blendKey=``,this._envKey=``,this.overrides={};let t=e.tier&&e.tier.id,n=t===`medium`||t===`low`;this._lowTier=t===`low`,this.uniforms=xn(),this.uniforms.uZenith=s.uSkyZenith,this.uniforms.uHorizon=s.uSkyHorizon,this.pano=new mn(this.uniforms,e.renderer),this._front=0,this._farVis=1,this._fp=null,this.material=Tn(this.uniforms,{lq:n}),this.mesh=new ke(new te(100,48,24),this.material),this.mesh.name=`sky:dome`,this.mesh.frustumCulled=!1,this.mesh.renderOrder=-10,this.mesh.userData.budget=`sky`,e.scene.add(this.mesh),this.mist=new An(t===`high`||!t?3:2),e.scene.add(this.mist.mesh),this.cards=new Nn(t===`high`||!t?8:6,this.uniforms),e.scene.add(this.cards.mesh),this.envScene=new oe,this.envMesh=new ke(this.mesh.geometry,Tn(this.uniforms,{env:!0,lq:!0})),this.envMesh.frustumCulled=!1,this.envScene.add(this.envMesh),this.pmrem=null,this.envRT=null}setBiomeOverrides(e,t){this.overrides[e]=t||{},this.compiled.delete(e),this._blendKey=``,this._envKey=``}_get(e){let t=this.compiled.get(e);return t||(t=Rn(Wt(e,this.overrides[e]),this.ctx.renderer),this.compiled.set(e,t)),t}_blend(e,t,n,r=0,i=1){this._front=r,this._farVis=i;let a=this.p;for(let r of Fn)a.colors[r].copy(e.colors[r]).lerp(t.colors[r],n);for(let r of In)a.nums[r]=e.nums[r]+(t.nums[r]-e.nums[r])*n;a.sunDir.copy(e.sunDir).lerp(t.sunDir,n).normalize(),this._apply()}_apply(){let{colors:e,nums:t,sunDir:n}=this.p,r=s,i=this.uniforms;r.uSunDir.value.copy(n),r.uSunColor.value.copy(e.sunColor),r.uSkyZenith.value.copy(e.zenith),r.uSkyMid.value.copy(e.skyMid),r.uSkyHorizon.value.copy(e.horizon),r.uSkyHorizonSun.value.copy(e.horizonSun),r.uSkyBelow.value.copy(e.below),r.uSkyShape.value.set(t.midHeight,t.horizonSharp,t.horizonSunPow,t.horizonSunHeight),r.uSkyGlow.value.set(t.coronaWide,t.coronaMid,0,t.skyIntensity);let a=this._fp?this._front:0,o=this._fp;r.uFogColor.value.copy(e.horizon),r.uFogDensity.value=t.fogDensity*(1+(a?o.fogDensity*a:0)),r.uFogHeightFalloff.value=t.fogHeightFalloff*(1-(a?o.fogClimb*a:0)),r.uFogStart.value=t.fogStart*(1-(a?o.fogStart*a:0)),r.uFogRGB.value.set(t.fogR,t.fogG,t.fogB,t.fogMax+(1-t.fogMax)*(a?o.fogMax*a:0)),i.uFront.value.set(a?o.skyVeil*a:0,a?o.skyVeilZenith*a:0,o?o.skyVeilReach:.5,0),r.uInscatterColor.value.copy(e.inscatter),r.uInscatterPower.value=t.inscatterPower,r.uInscatterStrength.value=t.inscatterStrength,r.uAbyssColor.value.copy(e.abyssColor),r.uAbyssRange.value=t.abyssRange,r.uAbyssAmount.value=t.abyssAmount,i.uEnvBelow.value.copy(e.envBelow);let c=Math.PI*2/Math.max(1,Math.round(t.cloudACells)),l=Math.PI*2/Math.max(1,Math.round(t.cloudBCells));i.uCloudA.value.set(t.cloudAEl*Pn,t.cloudASpread*Pn,c,t.cloudACover),i.uCloudA2.value.set(t.cloudASquash,t.cloudASize,t.cloudAHaze,t.cloudAOpacity),i.uCloudB.value.set(t.cloudBEl*Pn,t.cloudBSpread*Pn,l,t.cloudBCover),i.uCloudB2.value.set(t.cloudBSquash,t.cloudBSize,t.cloudBHaze,t.cloudBOpacity),i.uCloudShape.value.set(t.cloudTower,t.cloudTail,t.cloudSculpt,0),i.uCloudHi.value.copy(e.cloudHi),i.uCloudLit.value.copy(e.cloudLit),i.uCloudShade.value.copy(e.cloudShade),i.uCloudDeep.value.copy(e.cloudDeep),i.uCloudRim.value.copy(e.cloudRim);let u=Math.PI*2/Math.max(1,Math.round(t.cirrusCells));i.uCirrus.value.set(t.cirrusEl*Pn,t.cirrusSpread*Pn,u,t.cirrusCover),i.uCirrus2.value.set(t.cirrusLength,t.cirrusThick*Pn,t.cirrusSlant*Pn,t.cirrusOpacity),i.uCirrusTop.value.copy(e.cirrusTop),i.uCirrusUnder.value.copy(e.cirrusUnder),i.uCloudFx.value.set(t.cloudTopBias,t.cloudRimAmount,t.cloudSoft,t.cloudToon),i.uCloudFx2.value.set(t.cloudFront,t.cloudHiThreshold,t.cloudHalftone,t.cloudTerminator),i.uInk.value.copy(e.inkColor),i.uInkFx.value.set(t.inkOuter,t.inkInner,t.panoInk,i.uInkFx.value.w),i.uHalf.value.y=1,this._halfPx=t.halftonePx,i.uRays.value.set(Math.round(t.raysCount),t.raysStrength,t.raysLength*Pn,t.raysOverCloud),i.uRaysCol.value.copy(e.raysColor),i.uRays2.value.set(+(t.raysFan>.5),t.raysSpread*Pn,t.raysWidth,0),i.uRaysCol2.value.copy(e.raysColor2),i.uSunWarm.value.set(t.sunWarm,t.sunWarmSize*Pn,0,0),i.uSunWarmCol.value.copy(e.sunWarmColor),i.uSea.value.set(t.seaAmount,t.seaDepth,t.seaCover,t.seaPuff),i.uSeaRows.value.set(t.seaFar,t.seaMid,t.seaNear,t.seaPuffy),i.uSeaLit.value.copy(e.seaLit),i.uSeaShade.value.copy(e.seaShade),i.uSeaGap.value.copy(e.seaGap),i.uSeaShape.value.set(t.seaHaze,t.seaRim,0,0),i.uSun.value.set(t.sunDisc,t.sunSize*Pn,t.sunHalo,t.sunHaloSize),i.uSun2.value.set(t.sunCore,t.sunDiscDots,t.sunRingDots,0),i.uSunDiscCol.value.copy(e.sunDiscColor),i.uSunDiscShade.value.copy(e.sunDiscShade),i.uSunGlowCol.value.copy(e.sunGlow),i.uBrush.value.set(t.skyBrush,t.skyBrushX,t.skyBrushY,0),i.uPanoFx.value.set(i.uPanoFx.value.x,t.panoGain,t.panoHaze,t.panoHazeHeight),i.uPanoMist.value.set(t.panoMistTop,t.panoMistSoft,t.panoMistAmount,t.panoAmount*this._farVis),i.uPanoMistCol.value.copy(e.panoMist),this.mist.uniforms.uMistColor.value.copy(e.mistColor),this.mist.set(t.mistAmount+(a?o.mist*a:0),t.mistCover,t.mistNear,t.mistFar,t.mistOffset,t.mistSpacing);let d=this.cards.uniforms;d.uCardLit.value.copy(e.cardLit),d.uCardShade.value.copy(e.cardShade),d.uCardFx.value.set(t.cloudTopBias,t.cloudToon,0,0),this.cards.set(t.cardDensity,t.cardCell,t.cardWidth,t.cardAspect,t.cardOffset,t.cardJitter,t.cardNear)}_screenScale(){let e=this.ctx.camera,t=this.ctx.renderer;if(!t||!t.getDrawingBufferSize)return;t.getDrawingBufferSize(this._dbs||=new W);let n=Math.max(1,this._dbs.y),r=e&&e.fov?e.fov*Pn:60*Pn,i=n/941,a=this._lowTier?1.35:1,o=(this._halfPx||5.5)*i*a*r/n,s=2**(Math.round(Math.log2(o)*4)/4),c=this.uniforms;c.uHalf.value.x=s,c.uInkFx.value.w=i*(this._lowTier?.8:1)}_regenEnv(){let{renderer:e,scene:n}=this.ctx;this.pmrem||=new t(e);let r=this.pmrem.fromScene(this.envScene,0,.1,1e3,{size:256});this.envRT&&this.envRT.dispose(),this.envRT=r,this.environment=r.texture,n.environment=r.texture}update(e){let t=e.biomeInfo,n=e.cameraPos,r=this.ctx.renderer.toneMapping;r!==this._toneKey&&(this._toneKey=r,this.compiled.clear(),this._blendKey=``,this._envKey=``);let i=e.transition;if(t&&i){this._fp=i.params;let e=i.a+`|`+i.b+`|`+i.t,t=this._get(i.a),n=this._get(i.b),r=i.swap<.25?0:i.swap<.75?.5:1,a=r===0?i.a:r===1?i.b:i.a+`|`+i.b;a!==this._envKey&&(this._envKey=a,this.pano.update(r<1?i.a:i.b,r<1?i.a:i.b,0),this._blend(t,n,r,0,1),this._regenEnv(),this._blendKey=``),e!==this._blendKey&&(this._blendKey=e,this._blend(t,n,i.swap,i.front,i.farVis)),this.pano.update(i.farId,i.farId,0)}let a=this.p.nums,o=this.ctx.ground&&this.ctx.ground.terrain,c=o?o.baseY(Math.max(0,-n.z)):n.y-3;s.uDeck.value.set(c,Ln,400),s.uFogBaseY.value=c-a.fogBaseOffset,s.uAbyssY.value=c-a.abyssDepth,this.ctx.scene.environmentIntensity=a.envIntensity,this.mesh.position.copy(n),this._screenScale()}},Bn={keySwing:1,keyAz:105,keyElev:26,rimHero:.95,rimHeroStart:.5,toonGrad:.9,formLit:.6,formCore:.5,formWarm:.7,formAmt:1,formGnd:.7,formGndAt:-.5,formGndTo:-.14,heroSide:.85,heroUp:.55,heroFront:.3},Vn={alpine:{sunColor:`#f6f8ff`,sunIntensity:2.6,hemiSky:`#c8ccff`,hemiGround:`#d4d0f0`,hemiIntensity:2.6,envIntensity:.2,hemiWithEnv:.65,contactTint:.12,clarity:0,rim:.5,rimSky:.1,exposure:1.28,shadowSoftness:1,tone:[.78,0],lift:[0,0,.02],gamma:[1,1,1],gain:[1,1,1],saturation:1.28,contrast:1.18,pivot:.42,shadowTint:`#3a3cff`,shadowAmt:.08,highTint:`#ffffff`,highAmt:0,balance:.35,vignette:.12,vignetteColor:`#1a1a60`,white:2.5,emissive:5,bloom:.55,bloomThreshold:3,bloomScatter:.45,shafts:0,starburst:0,sunHalo:0,toon:1,toonEdge:.06,toonEdge2:.5,toonMid:1,toonSoft:.018,toonForm:.1,toonSpec:.35,shade:`#6a5cf4`,shadeAmt:.7,shadeMul:`#c8c0ff`,shadeMulAmt:.5,dotColor:`#6a58d8`,dotCell:6.5,dotCov:.3,dotFringe:.6,dotAmt:1,ink:1,inkNear:90,inkFar:320,inkFarW:.5,inkTaper0:12,inkTaper1:120,inkCrease:.75,rimColor:`#ff3cc8`,rimPost:.9,rimTerrain:0,rimTop:0,rimNear:45,rimFar:110,formLo:`#c4c0ff`,formHi:`#ffe2b0`,formCoreCol:`#7c70e8`},canyon:{sunColor:`#fff6e8`,sunIntensity:2.6,hemiSky:`#b0a0ff`,hemiGround:`#c07850`,hemiIntensity:1.5,envIntensity:.3,hemiWithEnv:.65,contactTint:.1,clarity:0,rim:.5,rimSky:.1,exposure:1.12,shadowSoftness:1,tone:[.78,0],lift:[.01,0,.025],gamma:[1,1,1],gain:[1,1,1],saturation:1.28,contrast:1.18,pivot:.42,shadowTint:`#8a30d0`,shadowAmt:.16,highTint:`#fff0d8`,highAmt:.02,balance:.32,vignette:.12,vignetteColor:`#3a1040`,white:2.5,emissive:5,bloom:.5,bloomThreshold:3.1,bloomScatter:.45,shafts:0,starburst:0,sunHalo:0,toon:1,toonEdge:.06,toonEdge2:.5,toonMid:1,toonSoft:.018,toonForm:.1,toonSpec:.35,shade:`#a03cb4`,shadeAmt:.65,shadeMul:`#d8a0e8`,shadeMulAmt:.55,dotColor:`#7a2878`,dotCell:6.5,dotCov:.3,dotFringe:.6,dotAmt:1,ink:1,inkNear:90,inkFar:320,inkFarW:.5,inkTaper0:12,inkTaper1:120,inkCrease:.75,rimColor:`#22e6ff`,rimPost:.9,rimTerrain:0,rimTop:0,rimNear:45,rimFar:110,formLo:`#e8a8c8`,formHi:`#ffe0a8`,formCoreCol:`#a060b8`},chasm:{sunColor:`#fff2ea`,sunIntensity:4.6,hemiSky:`#98a8ff`,hemiGround:`#c4c8f4`,hemiIntensity:1.9,envIntensity:.3,hemiWithEnv:.65,contactTint:.12,clarity:0,rim:.5,rimSky:.1,exposure:1.12,shadowSoftness:1,tone:[.74,0],lift:[0,0,.03],gamma:[1,1,1],gain:[1,1,1],saturation:1.28,contrast:1.18,pivot:.42,shadowTint:`#4a40ff`,shadowAmt:.1,highTint:`#ffffff`,highAmt:0,balance:.38,vignette:.12,vignetteColor:`#2a1060`,white:2.5,emissive:5,bloom:.55,bloomThreshold:3,bloomScatter:.45,shafts:0,starburst:0,sunHalo:0,toon:1,toonEdge:.06,toonEdge2:.5,toonMid:1,toonSoft:.018,toonForm:.1,toonSpec:.35,shade:`#6a6cf4`,shadeAmt:.65,shadeMul:`#c4c4ff`,shadeMulAmt:.5,dotColor:`#5a48d0`,dotCell:6.5,dotCov:.3,dotFringe:.6,dotAmt:1,ink:1,inkNear:90,inkFar:320,inkFarW:.5,inkTaper0:12,inkTaper1:120,inkCrease:.75,rimColor:`#c6ff2e`,rimPost:.9,rimTerrain:0,rimTop:0,rimNear:45,rimFar:110,formLo:`#bcc8ff`,formHi:`#fff0d0`,formCoreCol:`#7078f0`},sunset:{sunColor:`#ffd8c4`,sunIntensity:2.8,hemiSky:`#9a8cff`,hemiGround:`#e0b0d8`,hemiIntensity:2.4,envIntensity:.3,hemiWithEnv:.65,contactTint:.12,clarity:0,rim:.5,rimSky:.1,exposure:1.15,shadowSoftness:1,tone:[.74,0],lift:[.015,0,.035],gamma:[1,1,1],gain:[1.02,1,1],saturation:1.28,contrast:1.18,pivot:.42,shadowTint:`#7a30ff`,shadowAmt:.16,highTint:`#ffd8b8`,highAmt:.04,balance:.36,vignette:.12,vignetteColor:`#2a0c40`,white:2.5,emissive:5,bloom:.8,bloomThreshold:3,bloomScatter:.45,shafts:0,starburst:0,sunHalo:0,toon:1,toonEdge:.06,toonEdge2:.5,toonMid:1,toonSoft:.018,toonForm:.1,toonSpec:.35,shade:`#8a4cf0`,shadeAmt:.65,shadeMul:`#d0a8ff`,shadeMulAmt:.55,dotColor:`#6a2ab8`,dotCell:6.5,dotCov:.3,dotFringe:.6,dotAmt:1,ink:1,inkNear:90,inkFar:320,inkFarW:.5,inkTaper0:12,inkTaper1:120,inkCrease:.75,rimColor:`#ff2e88`,rimPost:.9,rimTerrain:0,rimTop:0,rimNear:45,rimFar:110,formLo:`#e4b4ff`,formHi:`#ffd0a8`,formCoreCol:`#9a5ce0`}},Hn={high:{cascades:3,mapSize:2048,shadowFar:240,splits:[.06,.25,1],fade:!0,bloomLevels:4,bloomToHalf:!0,fxaa:!1,sharpen:0,ink:3,dotScale:1},medium:{cascades:2,mapSize:1024,shadowFar:150,splits:[.16,1],fade:!1,bloomLevels:3,bloomToHalf:!1,fxaa:!0,sharpen:0,ink:2,dotScale:1},low:{cascades:1,mapSize:1024,shadowFar:55,splits:[1],fade:!1,bloomLevels:0,bloomToHalf:!1,fxaa:!0,sharpen:0,ink:1,dotScale:1.3}},Un=new fe,Wn=class e{constructor(e){e||={},this.zNear=e.webGL===!0?-1:0,this.zFar=1,this.vertices={near:[new U,new U,new U,new U],far:[new U,new U,new U,new U]},e.projectionMatrix!==void 0&&this.setFromProjectionMatrix(e.projectionMatrix,e.maxFar||1e4),e.reversedDepth===!0&&(this.zNear=1,this.zFar=0)}setFromProjectionMatrix(e,t){let n=this.zNear,r=this.zFar,i=e.elements[11]===0;return Un.copy(e).invert(),this.vertices.near[0].set(1,1,n),this.vertices.near[1].set(1,-1,n),this.vertices.near[2].set(-1,-1,n),this.vertices.near[3].set(-1,1,n),this.vertices.near.forEach(function(e){e.applyMatrix4(Un)}),this.vertices.far[0].set(1,1,r),this.vertices.far[1].set(1,-1,r),this.vertices.far[2].set(-1,-1,r),this.vertices.far[3].set(-1,1,r),this.vertices.far.forEach(function(e){e.applyMatrix4(Un);let n=Math.abs(e.z);i?e.z*=Math.min(t/n,1):e.multiplyScalar(Math.min(t/n,1))}),this.vertices}split(t,n){for(;t.length>n.length;)n.push(new e);n.length=t.length;let r=this.vertices.near[0].z,i=this.vertices.far[0].z;for(let e=0;e<t.length;e++){let a=n[e];if(e===0)for(let e=0;e<4;e++)a.vertices.near[e].copy(this.vertices.near[e]);else{let n=(t[e-1]*i-r)/(i-r);for(let e=0;e<4;e++)a.vertices.near[e].lerpVectors(this.vertices.near[e],this.vertices.far[e],n)}if(e===t.length-1)for(let e=0;e<4;e++)a.vertices.far[e].copy(this.vertices.far[e]);else{let n=(t[e]*i-r)/(i-r);for(let e=0;e<4;e++)a.vertices.far[e].lerpVectors(this.vertices.near[e],this.vertices.far[e],n)}}}toSpace(e,t){for(let n=0;n<4;n++)t.vertices.near[n].copy(this.vertices.near[n]).applyMatrix4(e),t.vertices.far[n].copy(this.vertices.far[n]).applyMatrix4(e)}},Gn={lights_fragment_begin:`
vec3 geometryPosition = - vViewPosition;
vec3 geometryNormal = normal;
vec3 geometryViewDir = ( isOrthographic ) ? vec3( 0, 0, 1 ) : normalize( vViewPosition );

vec3 geometryClearcoatNormal = vec3( 0.0 );

#ifdef USE_CLEARCOAT

	geometryClearcoatNormal = clearcoatNormal;

#endif

#ifdef USE_IRIDESCENCE

	float dotNVi = saturate( dot( normal, geometryViewDir ) );

	if ( material.iridescenceThickness == 0.0 ) {

		material.iridescence = 0.0;

	} else {

		material.iridescence = saturate( material.iridescence );

	}

	if ( material.iridescence > 0.0 ) {

		vec3 iridescenceFresnelDielectric = evalIridescence( 1.0, material.iridescenceIOR, dotNVi, material.iridescenceThickness, material.specularColor );
		vec3 iridescenceFresnelMetallic = evalIridescence( 1.0, material.iridescenceIOR, dotNVi, material.iridescenceThickness, material.diffuseColor );

		material.iridescenceFresnel = mix( iridescenceFresnelDielectric, iridescenceFresnelMetallic, material.metalness );

		// Iridescence F0 approximation
		material.iridescenceF0Dielectric = Schlick_to_F0( iridescenceFresnelDielectric, 1.0, dotNVi );
		material.iridescenceF0Metallic = Schlick_to_F0( iridescenceFresnelMetallic, 1.0, dotNVi );

	}

#endif

#ifdef STANDARD

	float dotNVms = saturate( dot( geometryNormal, geometryViewDir ) );

	material.dfg = texture2D( dfgLUT, vec2( material.roughness, dotNVms ) ).rg;

	#if ( NUM_SUN_LIGHTS > 0 || NUM_DIR_LIGHTS > 0 || NUM_POINT_LIGHTS > 0 || NUM_SPOT_LIGHTS > 0 )

		// Multi-scattering energy compensation for direct lighting
		// Based on "Practical Multiple Scattering Compensation for Microfacet Models"
		// https://blog.selfshadow.com/publications/turquin/ms_comp_final.pdf

		// Energy of the single-scattering lobe in a white furnace ( F0 = F90 = 1 )
		float EssMs = material.dfg.x + material.dfg.y;

		// Compensate for the energy lost to multiple scattering, tinting the added term by F0 ( equation 16 )
		material.multiScatteringCompensation = 1.0 + material.specularColorBlended * ( 1.0 / EssMs - 1.0 );

	#endif

#endif

IncidentLight directLight;

#if ( NUM_POINT_LIGHTS > 0 ) && defined( RE_Direct )

	PointLight pointLight;
	#if defined( USE_SHADOWMAP ) && NUM_POINT_LIGHT_SHADOWS > 0
	PointLightShadow pointLightShadow;
	#endif

	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_POINT_LIGHTS; i ++ ) {

		pointLight = pointLights[ i ];

		getPointLightInfo( pointLight, geometryPosition, directLight );

		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_POINT_LIGHT_SHADOWS ) && ( defined( SHADOWMAP_TYPE_PCF ) || defined( SHADOWMAP_TYPE_BASIC ) )
		pointLightShadow = pointLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getPointShadow( pointShadowMap[ i ], pointLightShadow.shadowMapSize, pointLightShadow.shadowIntensity, pointLightShadow.shadowBias, pointLightShadow.shadowRadius, vPointShadowCoord[ i ], pointLightShadow.shadowCameraNear, pointLightShadow.shadowCameraFar ) : 1.0;

		#endif

		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );

	}
	#pragma unroll_loop_end

#endif

#if ( NUM_SPOT_LIGHTS > 0 ) && defined( RE_Direct )

	SpotLight spotLight;
 	vec4 spotColor;
	vec3 spotLightCoord;
	bool inSpotLightMap;

	#if defined( USE_SHADOWMAP ) && NUM_SPOT_LIGHT_SHADOWS > 0
	SpotLightShadow spotLightShadow;
	#endif

	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHTS; i ++ ) {

		spotLight = spotLights[ i ];

		getSpotLightInfo( spotLight, geometryPosition, directLight );

  		// spot lights are ordered [shadows with maps, shadows without maps, maps without shadows, none]
		#if ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS )
		#define SPOT_LIGHT_MAP_INDEX UNROLLED_LOOP_INDEX
		#elif ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
		#define SPOT_LIGHT_MAP_INDEX NUM_SPOT_LIGHT_MAPS
		#else
		#define SPOT_LIGHT_MAP_INDEX ( UNROLLED_LOOP_INDEX - NUM_SPOT_LIGHT_SHADOWS + NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS )
		#endif
		#if ( SPOT_LIGHT_MAP_INDEX < NUM_SPOT_LIGHT_MAPS )
			spotLightCoord = vSpotLightCoord[ i ].xyz / vSpotLightCoord[ i ].w;
			inSpotLightMap = all( lessThan( abs( spotLightCoord * 2. - 1. ), vec3( 1.0 ) ) );
			spotColor = texture2D( spotLightMap[ SPOT_LIGHT_MAP_INDEX ], spotLightCoord.xy );
			directLight.color = inSpotLightMap ? directLight.color * spotColor.rgb : directLight.color;
		#endif
		#undef SPOT_LIGHT_MAP_INDEX

		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
		spotLightShadow = spotLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( spotShadowMap[ i ], spotLightShadow.shadowMapSize, spotLightShadow.shadowIntensity, spotLightShadow.shadowBias, spotLightShadow.shadowRadius, vSpotLightCoord[ i ] ) : 1.0;

		#endif

		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );

	}
	#pragma unroll_loop_end

#endif

#if ( NUM_SUN_LIGHTS > 0 ) && defined( RE_Direct )

	SunLight sunLight;
	#if defined( USE_SHADOWMAP ) && NUM_SUN_LIGHT_SHADOWS > 0
	SunLightShadow sunLightShadow;
	#endif

	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SUN_LIGHTS; i ++ ) {

		sunLight = sunLights[ i ];

		getSunLightInfo( sunLight, directLight );

		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_SUN_LIGHT_SHADOWS )
		sunLightShadow = sunLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getSunShadow( sunShadowMap[ i ], sunLightShadow, UNROLLED_LOOP_INDEX ) : 1.0;
		#endif

		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );

	}
	#pragma unroll_loop_end

#endif

#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct ) && defined( USE_CSM ) && defined( CSM_CASCADES )

	DirectionalLight directionalLight;
	float linearDepth = (vViewPosition.z) / (shadowFar - cameraNear);
	#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
	DirectionalLightShadow directionalLightShadow;
	#endif

	#if defined( USE_SHADOWMAP ) && defined( CSM_FADE )
		vec2 cascade;
		float cascadeCenter;
		float closestEdge;
		float margin;
		float csmx;
		float csmy;

		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_DIR_LIGHTS; i ++ ) {

			directionalLight = directionalLights[ i ];
			getDirectionalLightInfo( directionalLight, directLight );

			#if ( UNROLLED_LOOP_INDEX < NUM_DIR_LIGHT_SHADOWS )
				// NOTE: Depth gets larger away from the camera.
				// cascade.x is closer, cascade.y is further
				cascade = CSM_cascades[ i ];
				cascadeCenter = ( cascade.x + cascade.y ) / 2.0;
				closestEdge = linearDepth < cascadeCenter ? cascade.x : cascade.y;
				margin = 0.25 * pow( closestEdge, 2.0 );
				csmx = cascade.x - margin / 2.0;
				csmy = cascade.y + margin / 2.0;
				if( linearDepth >= csmx && ( linearDepth < csmy || UNROLLED_LOOP_INDEX == CSM_CASCADES - 1 ) ) {

					float dist = min( linearDepth - csmx, csmy - linearDepth );
					float ratio = clamp( dist / margin, 0.0, 1.0 );

					vec3 prevColor = directLight.color;
					directionalLightShadow = directionalLightShadows[ i ];
					directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;

					bool shouldFadeLastCascade = UNROLLED_LOOP_INDEX == CSM_CASCADES - 1 && linearDepth > cascadeCenter;
					directLight.color = mix( prevColor, directLight.color, shouldFadeLastCascade ? ratio : 1.0 );

					ReflectedLight prevLight = reflectedLight;
					RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );

					bool shouldBlend = UNROLLED_LOOP_INDEX != CSM_CASCADES - 1 || UNROLLED_LOOP_INDEX == CSM_CASCADES - 1 && linearDepth < cascadeCenter;
					float blendRatio = shouldBlend ? ratio : 1.0;

					reflectedLight.directDiffuse = mix( prevLight.directDiffuse, reflectedLight.directDiffuse, blendRatio );
					reflectedLight.directSpecular = mix( prevLight.directSpecular, reflectedLight.directSpecular, blendRatio );
					reflectedLight.indirectDiffuse = mix( prevLight.indirectDiffuse, reflectedLight.indirectDiffuse, blendRatio );
					reflectedLight.indirectSpecular = mix( prevLight.indirectSpecular, reflectedLight.indirectSpecular, blendRatio );

				}
			#endif

		}
		#pragma unroll_loop_end
	#elif defined (USE_SHADOWMAP)

		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_DIR_LIGHTS; i ++ ) {

			directionalLight = directionalLights[ i ];
			getDirectionalLightInfo( directionalLight, directLight );

			#if ( UNROLLED_LOOP_INDEX < NUM_DIR_LIGHT_SHADOWS )

				directionalLightShadow = directionalLightShadows[ i ];
				if(linearDepth >= CSM_cascades[UNROLLED_LOOP_INDEX].x && linearDepth < CSM_cascades[UNROLLED_LOOP_INDEX].y) directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;

				if(linearDepth >= CSM_cascades[UNROLLED_LOOP_INDEX].x && (linearDepth < CSM_cascades[UNROLLED_LOOP_INDEX].y || UNROLLED_LOOP_INDEX == CSM_CASCADES - 1)) RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );

			#endif

		}
		#pragma unroll_loop_end

	#elif ( NUM_DIR_LIGHT_SHADOWS > 0 )
		// note: no loop here - all CSM lights are in fact one light only
		getDirectionalLightInfo( directionalLights[0], directLight );
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );

	#endif

	#if ( NUM_DIR_LIGHTS > NUM_DIR_LIGHT_SHADOWS)
		// compute the lights not casting shadows (if any)

		#pragma unroll_loop_start
		for ( int i = NUM_DIR_LIGHT_SHADOWS; i < NUM_DIR_LIGHTS; i ++ ) {

			directionalLight = directionalLights[ i ];

			getDirectionalLightInfo( directionalLight, directLight );

			RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );

		}
		#pragma unroll_loop_end

	#endif

#endif


#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct ) && !defined( USE_CSM ) && !defined( CSM_CASCADES )

	DirectionalLight directionalLight;
	#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
	DirectionalLightShadow directionalLightShadow;
	#endif

	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_DIR_LIGHTS; i ++ ) {

		directionalLight = directionalLights[ i ];

		getDirectionalLightInfo( directionalLight, directLight );

		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_DIR_LIGHT_SHADOWS )
		directionalLightShadow = directionalLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;
		#endif

		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );

	}
	#pragma unroll_loop_end

#endif

#if ( NUM_RECT_AREA_LIGHTS > 0 ) && defined( RE_Direct_RectArea )

	RectAreaLight rectAreaLight;

	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_RECT_AREA_LIGHTS; i ++ ) {

		rectAreaLight = rectAreaLights[ i ];
		RE_Direct_RectArea( rectAreaLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );

	}
	#pragma unroll_loop_end

#endif

#if defined( RE_IndirectDiffuse )

	vec3 iblIrradiance = vec3( 0.0 );

	vec3 irradiance = getAmbientLightIrradiance( ambientLightColor );

	#if defined( USE_LIGHT_PROBES )

		irradiance += getLightProbeIrradiance( lightProbe, geometryNormal );

	#endif

	#if ( NUM_HEMI_LIGHTS > 0 )

		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_HEMI_LIGHTS; i ++ ) {

			irradiance += getHemisphereLightIrradiance( hemisphereLights[ i ], geometryNormal );

		}
		#pragma unroll_loop_end

	#endif

	#ifdef USE_LIGHT_PROBES_GRID

		vec3 probeWorldPos = ( ( vec4( geometryPosition, 1.0 ) - viewMatrix[ 3 ] ) * viewMatrix ).xyz;
		vec3 probeWorldNormal = transformNormalByInverseViewMatrix( geometryNormal, viewMatrix );
		irradiance += getLightProbeGridIrradiance( probeWorldPos, probeWorldNormal );

	#endif

#endif

#if defined( RE_IndirectSpecular )

	vec3 radiance = vec3( 0.0 );
	vec3 clearcoatRadiance = vec3( 0.0 );

#endif
`,lights_pars_begin:`
#if defined( USE_CSM ) && defined( CSM_CASCADES )
uniform vec2 CSM_cascades[CSM_CASCADES];
uniform float cameraNear;
uniform float shadowFar;
#endif
	`+n.lights_pars_begin},Kn=new fe,qn=new Wn({webGL:!0}),Jn=new U,Yn=new U,Xn=new pe,Zn=[],Qn=[],$n=new fe,er=new fe,tr=new U(0,1,0),nr=class{constructor(e){this.camera=e.camera,this.parent=e.parent,this.cascades=e.cascades||3,this.maxFar=e.maxFar||1e5,this.mode=e.mode||`practical`,this.shadowMapSize=e.shadowMapSize||2048,this.shadowBias=e.shadowBias||1e-6,this.lightDirection=e.lightDirection||new U(1,-1,1).normalize(),this.lightIntensity=e.lightIntensity||3,this.lightNear=e.lightNear||1,this.lightFar=e.lightFar||2e3,this.lightMargin=e.lightMargin||200,this.customSplitsCallback=e.customSplitsCallback,this.fade=!1,this.mainFrustum=new Wn({webGL:!0}),this.frustums=[],this.breaks=[],this.lights=[],this.shaders=new Map,this._createLights(),this.updateFrustums(),this._injectInclude()}_createLights(){for(let e=0;e<this.cascades;e++){let e=new P(0xffffff,this.lightIntensity);e.castShadow=!0,e.shadow.mapSize.width=this.shadowMapSize,e.shadow.mapSize.height=this.shadowMapSize,e.shadow.camera.near=this.lightNear,e.shadow.camera.far=this.lightFar,e.shadow.bias=this.shadowBias,this.parent.add(e),this.parent.add(e.target),this.lights.push(e)}}_initCascades(){let e=this.camera;e.updateProjectionMatrix(),this.mainFrustum.setFromProjectionMatrix(e.projectionMatrix,this.maxFar),this.mainFrustum.split(this.breaks,this.frustums)}_updateShadowBounds(){let e=this.frustums;for(let t=0;t<e.length;t++){let e=this.lights[t].shadow.camera,n=this.frustums[t],r=n.vertices.near,i=n.vertices.far,a=i[0],o;o=a.distanceTo(i[2])>a.distanceTo(r[2])?i[2]:r[2];let s=a.distanceTo(o);if(this.fade){let e=this.camera,t=Math.max(e.far,this.maxFar),r=.25*(n.vertices.far[0].z/(t-e.near))**2*(t-e.near);s+=r}e.left=-s/2,e.right=s/2,e.top=s/2,e.bottom=-s/2,e.updateProjectionMatrix()}}_getBreaks(){let e=this.camera,t=Math.min(e.far,this.maxFar);switch(this.breaks.length=0,this.mode){case`uniform`:n(this.cascades,e.near,t,this.breaks);break;case`logarithmic`:r(this.cascades,e.near,t,this.breaks);break;case`practical`:i(this.cascades,e.near,t,.5,this.breaks);break;case`custom`:this.customSplitsCallback===void 0&&console.error(`CSM: Custom split scheme callback not defined.`),this.customSplitsCallback(this.cascades,e.near,t,this.breaks)}function n(e,t,n,r){for(let i=1;i<e;i++)r.push((t+(n-t)*i/e)/n);r.push(1)}function r(e,t,n,r){for(let i=1;i<e;i++)r.push(t*(n/t)**(i/e)/n);r.push(1)}function i(e,t,i,a,o){Zn.length=0,Qn.length=0,r(e,t,i,Qn),n(e,t,i,Zn);for(let t=1;t<e;t++)o.push(_e.lerp(Zn[t-1],Qn[t-1],a));o.push(1)}}update(){let e=this.camera,t=this.frustums;$n.lookAt(Yn,this.lightDirection,tr),er.copy($n).invert();for(let n=0;n<t.length;n++){let r=this.lights[n],i=r.shadow.camera,a=(i.right-i.left)/this.shadowMapSize,o=(i.top-i.bottom)/this.shadowMapSize;Kn.multiplyMatrices(er,e.matrixWorld),t[n].toSpace(Kn,qn);let s=qn.vertices.near,c=qn.vertices.far;Xn.makeEmpty();for(let e=0;e<4;e++)Xn.expandByPoint(s[e]),Xn.expandByPoint(c[e]);Xn.getCenter(Jn),Jn.z=Xn.max.z+this.lightMargin,Jn.x=Math.floor(Jn.x/a)*a,Jn.y=Math.floor(Jn.y/o)*o,Jn.applyMatrix4($n),r.position.copy(Jn),r.target.position.copy(Jn),r.target.position.x+=this.lightDirection.x,r.target.position.y+=this.lightDirection.y,r.target.position.z+=this.lightDirection.z}}_injectInclude(){n.lights_fragment_begin=Gn.lights_fragment_begin,n.lights_pars_begin=Gn.lights_pars_begin}setupMaterial(e){e.defines=e.defines||{},e.defines.USE_CSM=1,e.defines.CSM_CASCADES=this.cascades,this.fade&&(e.defines.CSM_FADE=``);let t=[],n=this,r=this.shaders;e.onBeforeCompile=function(i){let a=Math.min(n.camera.far,n.maxFar);n._getExtendedBreaks(t),i.uniforms.CSM_cascades={value:t},i.uniforms.cameraNear={value:n.camera.near},i.uniforms.shadowFar={value:a},r.set(e,i)},r.set(e,null)}_updateUniforms(){let e=Math.min(this.camera.far,this.maxFar);this.shaders.forEach(function(t,n){if(t!==null){let n=t.uniforms;this._getExtendedBreaks(n.CSM_cascades.value),n.cameraNear.value=this.camera.near,n.shadowFar.value=e}!this.fade&&`CSM_FADE`in n.defines?(delete n.defines.CSM_FADE,n.needsUpdate=!0):this.fade&&!(`CSM_FADE`in n.defines)&&(n.defines.CSM_FADE=``,n.needsUpdate=!0)},this)}_getExtendedBreaks(e){for(;e.length<this.breaks.length;)e.push(new W);e.length=this.breaks.length;for(let t=0;t<this.cascades;t++){let n=this.breaks[t],r=this.breaks[t-1]||0;e[t].x=r,e[t].y=n}}updateFrustums(){this._getBreaks(),this._initCascades(),this._updateShadowBounds(),this._updateUniforms()}remove(){for(let e=0;e<this.lights.length;e++)this.parent.remove(this.lights[e].target),this.parent.remove(this.lights[e])}dispose(){let e=this.shaders;e.forEach(function(e,t){delete t.onBeforeCompile,delete t.defines.USE_CSM,delete t.defines.CSM_CASCADES,delete t.defines.CSM_FADE,e!==null&&(delete e.uniforms.CSM_cascades,delete e.uniforms.cameraNear,delete e.uniforms.shadowFar),t.needsUpdate=!0}),e.clear()}},rr=e=>e&&(e.isMeshStandardMaterial||e.isMeshLambertMaterial||e.isMeshPhongMaterial||e.isMeshToonMaterial);function ir(){let e=n.lights_fragment_begin,t=e.indexOf(`#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct ) && !defined( USE_CSM ) && !defined( CSM_CASCADES )`),r=e.indexOf(`#if ( NUM_RECT_AREA_LIGHTS > 0 )`,t);t<0||r<0||(n.lights_fragment_begin=e.slice(0,t)+`
#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct ) && !defined( USE_CSM )
	getDirectionalLightInfo( directionalLights[ 0 ], directLight );
	#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
	directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ 0 ], directionalLightShadows[ 0 ].shadowMapSize, directionalLightShadows[ 0 ].shadowIntensity, directionalLightShadows[ 0 ].shadowBias, directionalLightShadows[ 0 ].shadowRadius, vDirectionalShadowCoord[ 0 ] ) : 1.0;
	#endif
	RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif

`+e.slice(r))}function ar(e){let t=n.shadowmap_pars_fragment;if(t.includes(`APEX_PCF`))return;let r=t.indexOf(`vec2 texelSize = vec2( 1.0 ) / shadowMapSize;`),i=t.indexOf(`) * 0.2;`,r);if(r<0||i<0)return;let a=e>=9?`// APEX_PCF 3x3
				vec2 texelSize = vec2( 1.0 ) / shadowMapSize;
				vec2 o = max( shadowRadius * 0.6, 0.75 ) * texelSize;
				shadow = (
					texture( shadowMap, vec3( shadowCoord.xy, shadowCoord.z ) ) * 0.2 +
					( texture( shadowMap, vec3( shadowCoord.xy + vec2( o.x, 0.0 ), shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy - vec2( o.x, 0.0 ), shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + vec2( 0.0, o.y ), shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy - vec2( 0.0, o.y ), shadowCoord.z ) ) ) * 0.12 +
					( texture( shadowMap, vec3( shadowCoord.xy + o, shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy - o, shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + vec2( o.x, -o.y ), shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + vec2( -o.x, o.y ), shadowCoord.z ) ) ) * 0.08 )
				`:`// APEX_PCF 2x2
				vec2 texelSize = vec2( 1.0 ) / shadowMapSize;
				vec2 o = max( shadowRadius * 0.4, 0.6 ) * texelSize;
				shadow = (
					texture( shadowMap, vec3( shadowCoord.xy + o, shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy - o, shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + vec2( o.x, -o.y ), shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + vec2( -o.x, o.y ), shadowCoord.z ) )
				) * 0.25
				`;n.shadowmap_pars_fragment=t.slice(0,r)+a+t.slice(i+7)}var or=new U,sr=class{constructor(e){this.ctx=e,this.csm=null,this.cfg=null,this.frame=0,this.farFrusta=new Set,this.nearOnly=new WeakSet,this._setup=new WeakMap,this.softness=1,this._fov=0,this._aspect=0,this._near=0,this._dirty=!0,this._slowFar=!1;let t=this;this._intersects=function(e){return!t.farFrusta.has(e)&&Object.getPrototypeOf(this).intersectsFrustum.call(this,e)},u.onCreate.push(e=>this.setupMaterial(e))}configure(e){if(this.cfg&&this.cfg.cascades===e.cascades&&this.cfg.mapSize===e.mapSize&&this.cfg.shadowFar===e.shadowFar){this.cfg=e;return}let{scene:t,camera:n}=this.ctx,r=new U(-.3,-.6,.7).normalize(),i=null,a=3;this.csm&&(r=this.csm.lightDirection.clone(),i=this.csm.lights[0].color.clone(),a=this.csm.lights[0].intensity,this.csm.remove()),this.cfg=e;let o=e.splits;this.csm=new nr({camera:n,parent:t,cascades:e.cascades,maxFar:e.shadowFar,mode:`custom`,customSplitsCallback:(e,t,n,r)=>{for(let t=0;t<e;t++)r.push(o[t])},shadowMapSize:e.mapSize,lightDirection:r,lightIntensity:a,lightNear:1,lightFar:900,lightMargin:260}),this.csm.fade=e.fade,ir(),ar(e.cascades>=3?9:4),this.farFrusta.clear(),this.csm.lights.forEach((e,t)=>{i&&e.color.copy(i),e.name=`csm:${t}`,e.shadow.camera.layers.enable(1),e.shadow.autoUpdate=!1,e.shadow.needsUpdate=!0,t>0&&this.farFrusta.add(e.shadow.getFrustum())}),this.csm.updateFrustums(),this._applyBias();for(let e of u.materials)this.setupMaterial(e,!0);this._dirty=!0}_applyBias(){let e=this.csm;e.lights.forEach((t,n)=>{let r=t.shadow.camera,i=(r.right-r.left)/e.shadowMapSize;t.shadow.bias=-12e-5*(n+1),t.shadow.normalBias=Math.max(.01,i*1.6);let a=e.shadowMapSize/2048;t.shadow.radius=Math.max(1,(n===0?2.6:n===1?1.9:1.4)*this.softness*a)})}setupMaterial(e,t=!1){this.csm&&rr(e)&&(this._setup.get(e)!==this.csm||t)&&(this._setup.set(e,this.csm),this.csm.setupMaterial(e),o(e,`csm`),e.needsUpdate=!0)}nearCascadeOnly(e){e.traverse(e=>{e.isMesh&&!this.nearOnly.has(e)&&(this.nearOnly.add(e),e.intersectsFrustum=this._intersects)})}setSoftness(e){Math.abs(e-this.softness)<.02||(this.softness=e,this._applyBias())}setSlowFar(e){this._slowFar=e}update(e,t,n){let r=this.csm,i=this.ctx.camera;(i.fov!==this._fov||i.aspect!==this._aspect||i.near!==this._near)&&(this._fov=i.fov,this._aspect=i.aspect,this._near=i.near,r.updateFrustums(),this._applyBias(),this._dirty=!0),i.updateMatrixWorld();let a=i.position;a.distanceToSquared(or)>36&&(this._dirty=!0),or.copy(a),r.lightDirection.copy(e).negate();for(let e of r.lights)e.color.copy(t),e.intensity=n;r.update();let o=this.frame++,s=r.lights.length;for(let e=0;e<s;e++){let t;t=this._dirty||e===0?!0:s===2||e===1?(o&1)==1:this._slowFar?(o&15)==2:(o&3)==2,t&&(r.lights[e].shadow.needsUpdate=!0)}this._dirty=!1}forceUpdate(){this._dirty=!0}},cr=`
varying vec2 vUv;
void main() {
  vUv = position.xy * 0.5 + 0.5;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`,lr=`
uniform sampler2D tSrc;
uniform vec2 uTexel;     // source texel
uniform float uExposure;
uniform vec3 uThreshold; // threshold, knee, clamp
varying vec2 vUv;
float gL = 0.0; // running sum of unthresholded luma (alpha channel: local average for clarity)
vec3 pick(vec2 uv) {
  vec3 c = min(texture2D(tSrc, uv).rgb * uExposure, vec3(uThreshold.z));
  gL += min(dot(c, vec3(0.2126, 0.7152, 0.0722)), 2.0);
  float br = max(c.r, max(c.g, c.b));
  float k = uThreshold.y;
  float rq = clamp(br - uThreshold.x + k, 0.0, 2.0 * k);
  rq = rq * rq / (4.0 * k + 1e-4);
  float w = max(rq, br - uThreshold.x) / max(br, 1e-4);
  return c * w;
}
float kw(vec3 c) { return 1.0 / (1.0 + max(c.r, max(c.g, c.b))); }
void main() {
  vec3 a = pick(vUv + uTexel * vec2(-1.0, -1.0));
  vec3 b = pick(vUv + uTexel * vec2( 1.0, -1.0));
  vec3 c = pick(vUv + uTexel * vec2(-1.0,  1.0));
  vec3 d = pick(vUv + uTexel * vec2( 1.0,  1.0));
  float wa = kw(a), wb = kw(b), wc = kw(c), wd = kw(d);
  gl_FragColor = vec4((a * wa + b * wb + c * wc + d * wd) / (wa + wb + wc + wd), gL * 0.25);
}`,ur=`
uniform sampler2D tSrc;
uniform vec2 uTexel; // source texel
varying vec2 vUv;
void main() {
  vec4 s = texture2D(tSrc, vUv) * 4.0;
  s += texture2D(tSrc, vUv + uTexel * vec2(-1.0, -1.0));
  s += texture2D(tSrc, vUv + uTexel * vec2( 1.0, -1.0));
  s += texture2D(tSrc, vUv + uTexel * vec2(-1.0,  1.0));
  s += texture2D(tSrc, vUv + uTexel * vec2( 1.0,  1.0));
  gl_FragColor = s * 0.125;
}`,dr=`
uniform sampler2D tLow;   // smaller level (being upsampled)
uniform sampler2D tHigh;  // this level's downsample, summed back in
uniform vec2 uTexel;      // low texel
uniform float uMix;
varying vec2 vUv;
void main() {
  vec2 t = uTexel;
  vec4 s = texture2D(tLow, vUv + vec2(-2.0 * t.x, 0.0));
  s += texture2D(tLow, vUv + vec2( 2.0 * t.x, 0.0));
  s += texture2D(tLow, vUv + vec2(0.0, -2.0 * t.y));
  s += texture2D(tLow, vUv + vec2(0.0,  2.0 * t.y));
  s += texture2D(tLow, vUv + vec2(-t.x, -t.y)) * 2.0;
  s += texture2D(tLow, vUv + vec2( t.x, -t.y)) * 2.0;
  s += texture2D(tLow, vUv + vec2(-t.x,  t.y)) * 2.0;
  s += texture2D(tLow, vUv + vec2( t.x,  t.y)) * 2.0;
  // rgb: bloom, the coarser levels scaled by uMix (< 1 keeps the glow tight: emissives get a
  // strong core, the sun no wide milky halo); a: plain sum of the levels' average luma
  vec4 h = texture2D(tHigh, vUv);
  s /= 12.0;
  gl_FragColor = vec4(s.rgb * uMix + h.rgb, s.a + h.a);
}`,fr=`
uniform sampler2D tSrc;   // half-res bright pass
uniform vec2 uSun;        // sun position in uv
uniform float uAspect;
varying vec2 vUv;
#define N 28
void main() {
  vec2 d = (uSun - vUv);
  float len = length(d * vec2(uAspect, 1.0));
  vec2 stepUv = d * (0.92 / float(N));
  vec2 uv = vUv;
  float decay = 1.0;
  vec3 acc = vec3(0.0);
  float j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  uv += stepUv * j;
  for (int i = 0; i < N; i++) {
    vec3 c = texture2D(tSrc, uv).rgb;
    acc += min(c, vec3(4.0)) * decay;
    decay *= 0.955;
    uv += stepUv;
  }
  acc /= float(N);
  float fall = 1.0 / (1.0 + len * len * 6.0);
  gl_FragColor = vec4(acc * fall, 1.0);
}`,pr=`
uniform sampler2D tScene;
uniform sampler2D tBloom;
uniform sampler2D tShafts;
uniform vec2 uTexel;
uniform float uExposure;
uniform float uBloom;
uniform vec3 uShaft;
uniform vec3 uTone;      // shoulder start, highlight desaturation, 1 / curve(white point)
uniform float uWhite;    // white point
uniform vec3 uLift;
uniform vec3 uGammaInv;
uniform vec3 uGain;
uniform float uSat;
uniform vec2 uContrast;
uniform vec3 uShadowTint;
uniform vec3 uHighTint;
uniform float uBalance;
uniform vec2 uVig;       // amount, aspect
uniform vec3 uVigColor;
uniform float uSharpen;
uniform vec4 uSun;       // sun uv (xy), starburst strength (z), aspect (w)
uniform vec3 uSunColor;
uniform float uSunHalo;  // soft halo around the visible sun
uniform vec2 uClarity;   // strength, 1 / number of summed levels
varying vec2 vUv;

#ifdef INK
// Ink outlines from the scene depth (no extra pass, no normal buffer). 1/z is affine in screen
// space on any plane, so its second difference is ~0 on flat and gently curved surfaces and
// large where the surface steps back (silhouettes) or folds away from the camera (convex
// creases: the normal reconstructed from depth changes). One-sided (only where the centre is
// NEARER than its neighbours' average), so the line sits on the front object and is as wide as
// the tap radius. Weight varies: silhouettes use a wide radius that tapers with view distance
// (near objects get the heavy line), creases (high tier) a 1-texel radius (thin line).
uniform sampler2D tDepth;
uniform vec4 uInk;       // strength, silhouette radius near (texels), fade start, fade end (view metres)
uniform vec4 uInkW;      // far radius factor, taper start, taper end (view metres), crease strength
uniform vec2 uInkThr;    // silhouette threshold low, high (relative second difference of 1/z)
uniform vec3 uInkThr2;   // full-width line threshold low, high; thin line radius factor
uniform vec2 uCreaseThr; // crease threshold low, high (1-texel second difference)
uniform vec2 uNearFar;   // camera near, far
uniform vec3 uInkCol;    // display-space ink colour
// Screen-space rim: a hard coloured band just inside silhouettes on the side facing away from
// the sun (and on top), one or two depth taps. Full strength on rim-class materials (scene alpha
// 0: riders, course, props), weak on terrain.
uniform vec4 uRim;       // radius (texels), strength, fade start, fade end (view metres)
uniform vec4 uRimDir;    // xy: screen direction away from the sun, z: terrain factor, w: top-rim weight
uniform vec3 uRimCol;    // display-space rim colour
float invZ(vec2 uv) {
  float d = texture2D(tDepth, uv).x;
  return (uNearFar.y - d * (uNearFar.y - uNearFar.x)) / (uNearFar.x * uNearFar.y);
}
// second difference of 1/z at radius o (cross; + diagonals on high)
float inkE(vec2 uv, float w0, vec2 o) {
  float wl = invZ(uv - vec2(o.x, 0.0));
  float wr = invZ(uv + vec2(o.x, 0.0));
  float wd = invZ(uv - vec2(0.0, o.y));
  float wu = invZ(uv + vec2(0.0, o.y));
  return max(2.0 * w0 - wl - wr, 2.0 * w0 - wd - wu);
}
// cls: 1 = rim class (riders, course, props), 0 = terrain
float inkMask(vec2 uv, float cls, out float z0) {
  float w0 = invZ(uv);
  z0 = 1.0 / w0;
  if (z0 > uInk.w) return 0.0;
  float rad = uInk.y * mix(1.0, uInkW.x, smoothstep(uInkW.y, uInkW.z, z0));
  vec2 o = uTexel * rad;
  float e = inkE(uv, w0, o);
#ifdef INK_DIAG
  vec2 q = o * 0.7071;
  float wa = invZ(uv + q);
  float wb = invZ(uv - q);
  float wc = invZ(uv + vec2(q.x, -q.y));
  float wdg = invZ(uv + vec2(-q.x, q.y));
  e = max(e, max(2.0 * w0 - wa - wb, 2.0 * w0 - wc - wdg));
#endif
#ifdef INK_INNER
  // weight varies with silhouette strength: the full-width line only where the surface behind
  // is much farther (outer silhouettes against the far ground / sky), a line about half as wide
  // on every other depth step (an arm over the torso, a feature's foot on the snow)
  float k = smoothstep(uInkThr2.x, uInkThr2.y, e / w0);
  vec2 oi = uTexel * max(1.0, rad * uInkThr2.z);
  k = max(k, smoothstep(uInkThr.x, uInkThr.y, inkE(uv, w0, oi) / w0));
#else
  float k = smoothstep(uInkThr.x, uInkThr.y, e / w0);
#endif
#ifdef INK_CREASE
  {
    vec2 t = uTexel;
    float ce = inkE(uv, w0, t);
    // creases only near the camera and never on the terrain (no scratches across open snow)
    float cf = (1.0 - smoothstep(uInk.z * 0.35, uInk.z * 0.8, z0)) * cls;
    k = max(k, smoothstep(uCreaseThr.x, uCreaseThr.y, ce / w0) * uInkW.w * cf);
  }
#endif
  return k * uInk.x * (1.0 - smoothstep(uInk.z, uInk.w, z0));
}
float rimTap(vec2 uv, vec2 dir, float z0) {
  float rad = uRim.x * mix(1.0, uInkW.x, smoothstep(uInkW.y, uInkW.z, z0));
  float zs = 1.0 / invZ(uv + dir * uTexel * rad);
  return smoothstep(0.1, 0.2, (zs - z0) / z0) * step(0.5, zs - z0);
}
float rimMask(vec2 uv, float z0, float cls) {
  if (z0 > uRim.w) return 0.0;
  float j = rimTap(uv, uRimDir.xy, z0);
#ifdef RIM_TOP
  j = max(j, rimTap(uv, vec2(0.0, 1.0), z0) * uRimDir.w);
#endif
  return j * mix(uRimDir.z, 1.0, cls) * uRim.y * (1.0 - smoothstep(uRim.z, uRim.w, z0));
}
#endif

float luma(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }

#ifdef FXAA
float lumaT(vec3 c) { float l = luma(c); return sqrt(l / (1.0 + l)); }
vec3 fxaa(vec2 uv, vec3 rgbM) {
  vec2 t = uTexel;
  float lNW = lumaT(texture2D(tScene, uv + vec2(-t.x, -t.y)).rgb);
  float lNE = lumaT(texture2D(tScene, uv + vec2( t.x, -t.y)).rgb);
  float lSW = lumaT(texture2D(tScene, uv + vec2(-t.x,  t.y)).rgb);
  float lSE = lumaT(texture2D(tScene, uv + vec2( t.x,  t.y)).rgb);
  float lM = lumaT(rgbM);
  float lMin = min(lM, min(min(lNW, lNE), min(lSW, lSE)));
  float lMax = max(lM, max(max(lNW, lNE), max(lSW, lSE)));
  if (lMax - lMin < max(0.0312, lMax * 0.125)) return rgbM;
  vec2 dir = vec2(-((lNW + lNE) - (lSW + lSE)), ((lNW + lSW) - (lNE + lSE)));
  float reduce = max((lNW + lNE + lSW + lSE) * 0.03125, 1.0 / 128.0);
  float rcp = 1.0 / (min(abs(dir.x), abs(dir.y)) + reduce);
  dir = clamp(dir * rcp, -8.0, 8.0) * t;
  vec3 a = 0.5 * (texture2D(tScene, uv + dir * (1.0 / 3.0 - 0.5)).rgb + texture2D(tScene, uv + dir * (2.0 / 3.0 - 0.5)).rgb);
  vec3 b = a * 0.5 + 0.25 * (texture2D(tScene, uv - dir * 0.5).rgb + texture2D(tScene, uv + dir * 0.5).rgb);
  float lB = lumaT(b);
  return (lB < lMin || lB > lMax) ? a : b;
}
#endif

// Khronos PBR Neutral with tunable shoulder start, highlight desaturation and white point: hue-preserving,
// so saturated paint and emissives keep their colour instead of washing toward white.
vec3 neutralTone(vec3 color) {
  float x = min(color.r, min(color.g, color.b));
  float offset = x < 0.08 ? x - 6.25 * x * x : 0.04;
  color -= offset;
  float peak = max(color.r, max(color.g, color.b));
  float start = uTone.x;
  if (peak < start) return color * uTone.z;
  float d = 1.0 - start;
  float newPeak = 1.0 - d * d / (peak + d - start);
  color *= newPeak / peak;
  // highlight desaturation stops growing at the white point (1 / uTone.z ~ curve(white)), so
  // emissives pushed past it keep their hue instead of washing to pastel
  float g = 1.0 - 1.0 / (uTone.y * max(min(peak, uWhite) - newPeak, 0.0) + 1.0);
  // ... but light sources far past it (the sun disc) still burn to white
  g = max(g, smoothstep(uWhite * 3.0, uWhite * 16.0, peak));
  // normalised so the white point maps to 1: display white is reachable at a finite radiance,
  // so the display-referred sky stays below it and below the bloom threshold
  return mix(color, vec3(newPeak), g) * uTone.z;
}

#ifdef TONE_AGX
vec3 agxContrast(vec3 x) {
  vec3 x2 = x * x; vec3 x4 = x2 * x2;
  return + 15.5 * x4 * x2 - 40.14 * x4 * x + 31.96 * x4 - 6.868 * x2 * x + 0.4298 * x2 + 0.1191 * x - 0.00232;
}
vec3 agxTone(vec3 color) {
  const mat3 LINEAR_SRGB_TO_LINEAR_REC2020 = mat3(vec3(0.6274, 0.0691, 0.0164), vec3(0.3293, 0.9195, 0.0880), vec3(0.0433, 0.0113, 0.8956));
  const mat3 LINEAR_REC2020_TO_LINEAR_SRGB = mat3(vec3(1.6605, -0.1246, -0.0182), vec3(-0.5876, 1.1329, -0.1006), vec3(-0.0728, -0.0083, 1.1187));
  const mat3 AgXInsetMatrix = mat3(vec3(0.856627153315983, 0.137318972929847, 0.11189821299995), vec3(0.0951212405381588, 0.761241990602591, 0.0767994186031903), vec3(0.0482516061458583, 0.101439036467562, 0.811302368396859));
  const mat3 AgXOutsetMatrix = mat3(vec3(1.1271005818144368, -0.1413297634984383, -0.14132976349843826), vec3(-0.11060664309660323, 1.157823702216272, -0.11060664309660294), vec3(-0.016493938717834573, -0.016493938717834257, 1.2519364065950405));
  const float AgxMinEv = -12.47393; const float AgxMaxEv = 4.026069;
  color = LINEAR_SRGB_TO_LINEAR_REC2020 * color;
  color = AgXInsetMatrix * color;
  color = max(color, 1e-10);
  color = log2(color);
  color = (color - AgxMinEv) / (AgxMaxEv - AgxMinEv);
  color = clamp(color, 0.0, 1.0);
  color = agxContrast(color);
  color = AgXOutsetMatrix * color;
  color = pow(max(vec3(0.0), color), vec3(2.2));
  color = LINEAR_REC2020_TO_LINEAR_SRGB * color;
  return clamp(color, 0.0, 1.0);
}
#endif

void main() {
  vec2 uv = vUv;
  vec4 c0 = texture2D(tScene, uv);
  vec3 c = c0.rgb;
#ifdef FXAA
  c = fxaa(uv, c);
#endif
#ifdef SHARPEN
  {
    vec3 n = texture2D(tScene, uv + vec2(0.0, uTexel.y)).rgb + texture2D(tScene, uv - vec2(0.0, uTexel.y)).rgb
           + texture2D(tScene, uv + vec2(uTexel.x, 0.0)).rgb + texture2D(tScene, uv - vec2(uTexel.x, 0.0)).rgb;
    float lc = luma(c), la = luma(n) * 0.25;
    c *= 1.0 + uSharpen * clamp((lc - la) / (lc + la + 1e-3), -0.2, 0.2);
  }
#endif
  c *= uExposure;
#ifdef BLOOM
  vec4 bl = texture2D(tBloom, uv);
  {
    // clarity: local contrast against the bloom chain's multi-scale average luma, so gentle
    // form shading (sun vs shade sides, dips) reads stronger without crushing the range
    float lc = luma(c) + 0.02;
    float la = bl.a * uClarity.y + 0.02;
    c *= clamp(pow(lc / la, uClarity.x), 0.72, 1.3);
  }
  c += bl.rgb * uBloom;
#endif
#ifdef SHAFTS
  c += texture2D(tShafts, uv).rgb * uShaft;
#endif
#ifdef BLOOM
  if (uSun.z + uSunHalo > 0.0) {
    // starburst: thin streaks around the sun, scaled by whether the sun disc is actually
    // visible (so it fades when the sun goes behind a ridge or the ring)
    vec2 d = (uv - uSun.xy) * vec2(uSun.w, 1.0);
    float r = length(d);
    float a = atan(d.y, d.x);
    // one tap of the scene at the sun centre: the disc is ~50+ radiance, anything in front of
    // it (ridge, ring, rider) is far below, so this is a cheap exact occlusion test
    float seen = smoothstep(4.0, 16.0, luma(texture2D(tScene, uSun.xy).rgb));
    float rays = pow(abs(cos(a * 3.0)), 60.0) + 0.6 * pow(abs(cos(a * 3.0 + 0.5236)), 90.0) + 0.35 * pow(abs(cos(a * 8.0 + 0.3)), 30.0);
    float fall = exp(-r * 14.0) * 0.8 + exp(-r * 6.0) * 0.12;
    // plus a soft warm halo hugging the disc (the sky itself stays below the bloom threshold)
    float halo = uSunHalo * (exp(-r * 38.0) + 0.12 * exp(-r * 9.0));
    c += uSunColor * ((rays * fall * uSun.z + halo) * seen);
  }
#endif
  // vignette in HDR (bright things such as the sun stay bright), tinted
  {
    vec2 q = (uv - 0.5) * vec2(uVig.y, 1.0);
    float v = smoothstep(0.35, 1.05, length(q) * 1.1);
    c *= mix(vec3(1.0), uVigColor, v * uVig.x);
  }
#ifdef TONE_AGX
  c = agxTone(c);
#else
  c = clamp(neutralTone(max(c, 0.0)), 0.0, 1.0);
#endif
  // split tone: multiply by a tint that runs from shadow to highlight colour (luma-normalised)
  float l = luma(c);
  float hw = smoothstep(0.0, 1.0, clamp(l / max(uBalance * 2.0, 1e-3), 0.0, 1.0));
  c *= mix(uShadowTint, uHighTint, hw);
  l = luma(c);
  c = max(mix(vec3(l), c, uSat), c * 0.25); // saturation never pushes a channel to zero
  // to gamma space for contrast and lift/gamma/gain
  vec3 p = pow(c, vec3(1.0 / 2.2));
  // contrast as a two-sided power curve through the pivot: slope uContrast.x at the pivot, but
  // 0 and 1 stay put, so darks roll off instead of clipping to black (no crushed shadows)
  {
    float pv = uContrast.y;
    vec3 lo = pv * pow(clamp(p / pv, 0.0, 1.0), vec3(uContrast.x));
    vec3 hi = 1.0 - (1.0 - pv) * pow(clamp((1.0 - p) / (1.0 - pv), 0.0, 1.0), vec3(uContrast.x));
    p = mix(lo, hi, step(pv, p));
  }
  p = p * uGain + uLift * (1.0 - p);
  p = pow(max(p, 0.0), uGammaInv);
#ifdef INK
  {
    float z0;
    float cls = 1.0 - clamp(c0.a, 0.0, 1.0);
    float ink = inkMask(uv, cls, z0);
    p = mix(p, uRimCol, rimMask(uv, z0, cls));
    p = mix(p, uInkCol, ink);
  }
#endif
  // dither against banding in sky gradients
  float ign = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  p += (ign - 0.5) / 255.0;
  gl_FragColor = vec4(clamp(p, 0.0, 1.0), 1.0);
}`;function mr(e,t,n={}){return new Me({vertexShader:cr,fragmentShader:e,uniforms:t,defines:n,depthTest:!1,depthWrite:!1,toneMapped:!1})}function hr(e,t,n={}){return new Oe(Math.max(1,e),Math.max(1,t),{type:z,format:Ce,minFilter:we,magFilter:we,depthBuffer:!1,generateMipmaps:!1,...n})}var gr=class{constructor(e,t,n){this.renderer=e,this.scene=t,this.camera=n,this.size=new W(1,1),this.cfg=null,this.samples=0,this.levels=0,this.toHalf=!1,this.shaftsOn=!1,this.sceneRT=null,this.down=[],this.up=[],this.shaftRT=null;let r=new he;r.setAttribute(`position`,new G(new Float32Array([-1,-1,0,3,-1,0,-1,3,0]),3)),this.quad=new ke(r,null),this.quad.frustumCulled=!1,this.quad.userData.budget=`post`,this.quadScene=new oe,this.quadScene.add(this.quad),this.quadCam=new ie(-1,1,1,-1,0,1),this.uPre={tSrc:{value:null},uTexel:{value:new W},uExposure:{value:1},uThreshold:{value:new U(1.2,.5,40)}},this.preMat=mr(lr,this.uPre),this.uDown={tSrc:{value:null},uTexel:{value:new W}},this.downMat=mr(ur,this.uDown),this.uUp={tLow:{value:null},tHigh:{value:null},uTexel:{value:new W},uMix:{value:1}},this.upMat=mr(dr,this.uUp),this.uShafts={tSrc:{value:null},uSun:{value:new W(.5,.5)},uAspect:{value:1}},this.shaftMat=mr(fr,this.uShafts),this.u={tScene:{value:null},tBloom:{value:null},tShafts:{value:null},uTexel:{value:new W},uExposure:{value:1},uBloom:{value:.5},uShaft:{value:new U},uTone:{value:new U(.76,.15,1)},uWhite:{value:2.5},uLift:{value:new U},uGammaInv:{value:new U(1,1,1)},uGain:{value:new U(1,1,1)},uSat:{value:1},uContrast:{value:new W(1,.45)},uShadowTint:{value:new U(1,1,1)},uHighTint:{value:new U(1,1,1)},uBalance:{value:.35},uVig:{value:new W(.25,1.78)},uVigColor:{value:new U(.1,.1,.2)},uSharpen:{value:.3},uSun:{value:new V(.5,.5,0,1)},uSunColor:{value:new U(1,1,1)},uSunHalo:{value:0},uClarity:{value:new W(0,1)},tDepth:{value:null},uInk:{value:new V(.85,1,80,300)},uInkW:{value:new V(.4,20,140,.8)},uInkThr:{value:new W(.05,.14)},uInkThr2:{value:new U(.2,.36,.5)},uCreaseThr:{value:new W(.012,.03)},uRim:{value:new V(5,.85,50,110)},uRimDir:{value:new V(-1,0,.2,.6)},uRimCol:{value:new U(1,.3,.8)},uNearFar:{value:new W(.3,6e3)},uInkCol:{value:new U}},this.inkWidth=5.8,this.rimWidth=3,this.u.uInkCol.value.set(7/255,8/255,12/255),this.finalMat=mr(pr,this.u),this.toneOverride=null,this.inkOn=!1,this.scatter=.7,this.bloomStrength=.5}configure(e){this.cfg=e;let t=this.finalMat.defines;for(let e of Object.keys(t))delete t[e];e.ink>0&&(t.INK=``),e.ink>1&&(t.INK_INNER=``),e.ink>2&&(t.INK_DIAG=``),e.ink>2&&(t.INK_CREASE=``),e.ink>2&&(t.RIM_TOP=``),e.fxaa&&(t.FXAA=``),e.sharpen>0&&!e.fxaa&&(t.SHARPEN=``),e.bloomLevels>0&&(t.BLOOM=``),e.shafts&&(t.SHAFTS=``),this.toneOverride===`agx`&&(t.TONE_AGX=``),this.u.uSharpen.value=e.sharpen,this.finalMat.needsUpdate=!0;let n=e.ink>0,r=e.msaa!==this.samples||e.bloomLevels!==this.levels||e.bloomToHalf!==this.toHalf||!!e.shafts!==this.shaftsOn||n!==this.inkOn;this.inkOn=n,this.samples=e.msaa,this.levels=e.bloomLevels,this.toHalf=e.bloomToHalf,this.shaftsOn=!!e.shafts,(r||!this.sceneRT)&&this._alloc()}_dispose(){this.sceneRT&&(this.sceneRT.depthTexture&&this.sceneRT.depthTexture.dispose(),this.sceneRT.dispose());for(let e of this.down)e.dispose();for(let e of this.up)e&&e.dispose();this.shaftRT&&this.shaftRT.dispose(),this.down=[],this.up=[],this.shaftRT=null}_alloc(){this._dispose();let e=this.size.x,t=this.size.y,n=null;this.inkOn&&(n=new F(e,t,be),n.minFilter=I,n.magFilter=I),this.sceneRT=hr(e,t,{depthBuffer:!0,samples:this.samples,depthTexture:n}),this.sceneRT.texture.name=`post:scene`,this.u.tDepth.value=n;for(let n=0;n<this.levels;n++){let r=2<<n;this.down.push(hr(Math.ceil(e/r),Math.ceil(t/r)))}let r=+!this.toHalf;for(let n=0;n<this.levels-1;n++)this.up.push(n>=r?hr(Math.ceil(e/(2<<n)),Math.ceil(t/(2<<n))):null);this.shaftsOn&&(this.shaftRT=hr(Math.ceil(e/4),Math.ceil(t/4),{type:me}))}setSize(e,t){e=Math.max(1,Math.floor(e)),t=Math.max(1,Math.floor(t)),e===this.size.x&&t===this.size.y&&this.sceneRT||(this.size.set(e,t),this.cfg&&this._alloc())}setInk(e,t,n){let r=this.u,i=this.size.y/1080,a=this.inkWidth*i*(this.cfg&&this.cfg.ink===1?.62:1);r.uInk.value.set(e.strength*Math.min(1,a),Math.max(1,a),e.near,e.far),r.uInkW.value.set(e.farWidth,e.taperStart,e.taperEnd,e.crease),r.uNearFar.value.set(n.near,n.far),r.uRim.value.set(Math.max(1.5,(this.inkWidth+this.rimWidth)*i),t.strength,t.near,t.far),r.uRimDir.value.set(t.dir.x,t.dir.y,t.terrain,t.top)}_pass(e,t){this.quad.material=e,this.renderer.setRenderTarget(t),this.renderer.render(this.quadScene,this.quadCam)}render(e,t){let n=this.renderer;n.setRenderTarget(this.sceneRT),n.render(this.scene,this.camera);let r=this.sceneRT.texture,i=this.size.x,a=this.size.y,o=this.u;if(this.levels>0){this.uPre.tSrc.value=r,this.uPre.uTexel.value.set(1/i,1/a),this.uPre.uExposure.value=o.uExposure.value,this._pass(this.preMat,this.down[0]);for(let e=1;e<this.levels;e++){let t=this.down[e-1];this.uDown.tSrc.value=t.texture,this.uDown.uTexel.value.set(1/t.width,1/t.height),this._pass(this.downMat,this.down[e])}let n=this.down[this.levels-1],s=+!this.toHalf;for(let e=this.levels-2;e>=s;e--)this.uUp.tLow.value=n.texture,this.uUp.tHigh.value=this.down[e].texture,this.uUp.uTexel.value.set(.5/n.width,.5/n.height),this.uUp.uMix.value=this.scatter,this._pass(this.upMat,this.up[e]),n=this.up[e];o.tBloom.value=n.texture;let c=Math.max(1,this.levels-s);o.uClarity.value.y=1/c;let l=0;for(let e=0,t=1;e<c;e++,t*=this.scatter)l+=t;o.uBloom.value=this.bloomStrength/l,this.shaftsOn&&t>.001&&e?(this.uShafts.tSrc.value=this.down[0].texture,this.uShafts.uSun.value.copy(e),this.uShafts.uAspect.value=i/a,this._pass(this.shaftMat,this.shaftRT),o.tShafts.value=this.shaftRT.texture):(o.uShaft.value.set(0,0,0),o.tShafts.value=this.shaftRT?this.shaftRT.texture:null)}o.tScene.value=r,o.uTexel.value.set(1/i,1/a),o.uVig.value.y=i/a,this._pass(this.finalMat,null)}},_r=(e,t,n)=>.2126*e+.7152*t+.0722*n,vr=e=>Math.min(1,Math.max(0,e)),yr=e=>e*e*(3-2*e);function br(e,t,n){let r=Math.max(1e-4,_r(t.r,t.g,t.b));return e[0]=1+(t.r/r-1)*n,e[1]=1+(t.g/r-1)*n,e[2]=1+(t.b/r-1)*n,e}function xr(e,t){if(e<t)return e;let n=1-t;return 1-n*n/(e+n-t)}function Sr(e,t,n,r){let i=Math.min(e[0],e[1],e[2]),a=i<.08?i-6.25*i*i:.04;e[0]-=a,e[1]-=a,e[2]-=a;let o=Math.max(e[0],e[1],e[2]);if(o<t)return e;let s=1-t,c=1-s*s/(o+s-t),l=c/o,u=1-1/(n*Math.max(Math.min(o,r)-c,0)+1),d=Math.min(1,Math.max(0,(o-r*3)/(r*13)));u=Math.max(u,d*d*(3-2*d));for(let t=0;t<3;t++)e[t]=e[t]*l+(c-e[t]*l)*u;return e}function Cr(e){let t=br([0,0,0],e.shadowTint,e.shadowAmt),n=br([0,0,0],e.highTint,e.highAmt),r=[0,0,0],i=1/xr(e.white,e.tone[0]);return(a,o)=>{for(let t=0;t<3;t++)r[t]=Math.max(0,a[t]*e.exposure);Sr(r,e.tone[0],e.tone[1],e.white);for(let e=0;e<3;e++)r[e]=vr(r[e]*i);let s=_r(r[0],r[1],r[2]),c=yr(vr(s/Math.max(e.balance*2,.001)));for(let e=0;e<3;e++)r[e]*=t[e]+(n[e]-t[e])*c;s=_r(r[0],r[1],r[2]);for(let t=0;t<3;t++){let n=Math.max(r[t]*.25,s+(r[t]-s)*e.saturation);n**=1/2.2;let i=e.pivot;n=n<i?i*vr(n/i)**+e.contrast:1-(1-i)*vr((1-n)/(1-i))**+e.contrast,n=n*e.gain[t]+e.lift[t]*(1-n),n=Math.max(n,0)**(1/e.gamma[t]),o[t]=vr(n)}return o}}var wr={uApexToonKey:{value:1},uApexToonBand:{value:new V(.06,.5,1,.018)},uApexToonAmt:{value:1},uApexToonForm:{value:.1},uApexToonShade:{value:new V(1,1,1,0)},uApexToonSpec:{value:.5},uApexToonGrad:{value:0}},Tr={uApexDot:{value:new V(6,.35,.12,1)},uApexDotCol:{value:new U(.5,.45,.9)},uApexShadeMul:{value:new V(1,1,1,0)},uApexDotEdge:{value:new W(.06,.018)},uApexDotFar:{value:new U(60,400,.4)}},Er=`
uniform float uApexToonKey;
uniform vec4 uApexToonBand;
uniform float uApexToonAmt;
uniform float uApexToonForm;
float apexToonRamp( float x ) {
  float w = uApexToonBand.w;
  float a = smoothstep( uApexToonBand.x - w, uApexToonBand.x + w, x );
  float b = smoothstep( uApexToonBand.y - w, uApexToonBand.y + w, x );
  // faint painted gradient across the lit band (not a band: a slow ramp)
  float f = 1.0 - uApexToonForm * ( 1.0 - smoothstep( uApexToonBand.x, 0.75, x ) );
  return ( a * uApexToonBand.z + b * ( 1.0 - uApexToonBand.z ) ) * f;
}
float apexToonLit = 0.0; // how lit this fragment is (0 shade .. 1 lit), for the shade hue / halftone
float apexToonK = 0.0;   // N.L x shadow (the ramp input), for the halftone fringe
float apexToonN = -1.0;  // raw N.L of the key (the form gradient's core shadow)
vec3 apexToonIrradiance( float ndl, vec3 col ) {
  apexToonN = max( apexToonN, ndl );
  float n = saturate( ndl );
  float s = clamp( max( col.r, max( col.g, col.b ) ) / max( uApexToonKey, 1e-4 ), 0.0, 1.0 );
  vec3 full = col / max( s, 1e-3 );
  float r = apexToonRamp( n * s );
  apexToonLit = max( apexToonLit, smoothstep( uApexToonBand.x - uApexToonBand.w, uApexToonBand.x + uApexToonBand.w, n * s ) );
  apexToonK = max( apexToonK, n * s );
  return mix( n * col, r * full, uApexToonAmt );
}
`,Dr=`
{
  vec3 tInd = reflectedLight.indirectDiffuse;
  vec3 tAlb = max( diffuseColor.rgb, vec3( 1e-3 ) );
  float tAMx = max( tAlb.r, max( tAlb.g, tAlb.b ) );
  float tAMn = min( tAlb.r, min( tAlb.g, tAlb.b ) );
  float tSat = ( tAMx - tAMn ) / tAMx;
  // ambient level the surface receives (albedo divided out, luma-weighted)
  float tIrr = dot( tInd, vec3( 0.2126, 0.7152, 0.0722 ) ) / max( dot( tAlb, vec3( 0.2126, 0.7152, 0.0722 ) ), 1e-3 );
  vec3 tHue = uApexToonShade.rgb * tAMx * tIrr;
  // self-lit surfaces (ring tubes, signs: emissive >= ~0.4) keep their own hue in shade
  float tE = max( totalEmissiveRadiance.r, max( totalEmissiveRadiance.g, totalEmissiveRadiance.b ) );
  float tW = uApexToonShade.a * ( 1.0 - apexToonLit ) * ( 1.0 - smoothstep( 0.1, 0.4, tE ) ) * mix( 1.0, 0.3, tSat );
  reflectedLight.indirectDiffuse = mix( tInd, tHue, tW );
  // painted gradient on big lit faces: saturated paint runs "value down, chroma up" toward
  // grazing view angles (yellow -> orange across a kicker face, pink -> magenta); whites and
  // greys are untouched (albedo / its max is ~1 there)
  float tG = uApexToonGrad * apexToonLit * smoothstep( 0.15, 0.95, 1.0 - saturate( dot( normalize( geometryNormal ), geometryViewDir ) ) );
  reflectedLight.directDiffuse *= mix( vec3( 1.0 ), tAlb / tAMx, tG * smoothstep( 0.15, 0.5, tSat ) );
  // matte paint: weaker sun highlights, and no grazing-angle fireflies
  reflectedLight.directSpecular = min( reflectedLight.directSpecular * uApexToonSpec, vec3( 1.0 ) );
  reflectedLight.indirectSpecular = min( reflectedLight.indirectSpecular, vec3( 1.5 ) );
}
`,Or={uApexHeroKey:{value:new U(.8,.5,.3).normalize()}},kr=[`lights_physical_pars_fragment`,`lights_lambert_pars_fragment`,`lights_phong_pars_fragment`],Ar=/vec3 irradiance = dotNL \* directLight\.color;/g,jr=`vec3 irradiance = apexToonIrradiance( dot( geometryNormal, directLight.direction ), directLight.color );`,Mr={};function Nr(e){if(Mr[e]===void 0){let t=n[e]||``;Mr[e]=Ar.test(t)?Er+t.replace(Ar,jr):null,Ar.lastIndex=0}return Mr[e]}function Pr(e){let t=e.fragmentShader,n=!1;for(let e of kr){let r=`#include <${e}>`;if(!t.includes(r))continue;let i=Nr(e);i&&(t=t.replace(r,i),n=!0)}n&&t.includes(`#include <lights_fragment_end>`)&&(Object.assign(e.uniforms,wr),t=t.replace(`#include <common>`,`#include <common>
uniform vec4 uApexToonShade;
uniform float uApexToonSpec;
uniform float uApexToonGrad;`).replace(`#include <lights_fragment_end>`,`#include <lights_fragment_end>
`+Dr),e.fragmentShader=t)}function Fr(e){let t=`apexToonIrradiance( dot( geometryNormal, directLight.direction )`;e.fragmentShader.includes(t)&&(Object.assign(e.uniforms,Or),e.fragmentShader=e.fragmentShader.replace(`#include <common>`,`#include <common>
uniform vec3 uApexHeroKey;`).split(t).join(`apexToonIrradiance( dot( geometryNormal, uApexHeroKey )`))}var Ir={uApexForm:{value:new V(.5,.45,.6,1)},uApexFormLo:{value:new U(.8,.78,1)},uApexFormHi:{value:new U(1.05,.95,.8)},uApexFormCore:{value:new U(.6,.55,.9)},uApexFormEl:{value:new U(-.5,-.14,.5)}},Lr=`
uniform vec4 uApexForm;
uniform vec3 uApexFormLo;
uniform vec3 uApexFormHi;
uniform vec3 uApexFormCore;
float apexFormK = 1.0; // N.L x shadow of the key (relative to a fully lit face)
uniform vec3 uApexFormEl; // ground ramp: elevation where it is full, where it ends, strength
// lit: 0 shade .. 1 lit; k: N.L x shadow; ndl: raw N.L; up: normal . world up; kf: N.L of flat
// ground; el: sine of the fragment's elevation seen from the camera (world, pitch independent);
// keep: 0 = none
vec3 apexForm( vec3 col, float lit, float k, float ndl, float up, float kf, float el, vec3 alb, float keep ) {
  // saturated paint grades in its own hue (value down, chroma up: yellow -> orange, orange ->
  // red), never toward the biome tint (lavender on yellow = grey, indigo on orange = brown)
  vec3 fA = max( alb, vec3( 1e-3 ) );
  float fMx = max( fA.r, max( fA.g, fA.b ) );
  vec3 fHue = fA / fMx;
  float fPaint = smoothstep( 0.25, 0.65, ( fMx - min( fA.r, min( fA.g, fA.b ) ) ) / fMx );
  vec3 fLoT = mix( uApexFormLo, mix( vec3( 0.72 ), vec3( 1.0 ), fHue * fHue ), fPaint );
  vec3 fCoT = mix( uApexFormCore, mix( vec3( 0.45 ), vec3( 0.95 ), fHue * fHue ), fPaint );
  float r = k / max( kf, 0.2 );
  float lo = ( 1.0 - smoothstep( 0.12, 0.95, r ) ) * uApexForm.x;
  float hi = smoothstep( 1.05, 1.7, r ) * uApexForm.z;
  // painted value ramp over the whole view: the ground at the player's feet runs cool and a
  // little deeper (an illustrator's foreground), lit faces above eye level warm up (gold peaks)
  float gnd = ( 1.0 - smoothstep( uApexFormEl.x, uApexFormEl.y, el ) ) * uApexFormEl.z;
  hi = max( hi, smoothstep( 0.03, 0.3, el ) * uApexForm.z * 0.6 );
  vec3 litM = mix( vec3( 1.0 ), fLoT, max( lo, gnd ) ) * mix( vec3( 1.0 ), uApexFormHi, hi );
  float core = smoothstep( -0.02, -0.55, ndl ) * ( 1.0 - 0.6 * clamp( up, 0.0, 1.0 ) ) * uApexForm.y;
  vec3 shM = mix( vec3( 1.0 ), fCoT, max( core, gnd * 0.6 ) );
  return col * mix( vec3( 1.0 ), mix( shM, litM, lit ), keep * uApexForm.w );
}
`,Rr=`
{
  #if NUM_DIR_LIGHTS > 0
    vec3 fSun = directionalLights[ 0 ].color * RECIPROCAL_PI;
  #else
    vec3 fSun = vec3( 0.0 );
  #endif
  const vec3 fLm = vec3( 0.2126, 0.7152, 0.0722 );
  float fRef = dot( diffuseColor.rgb * fSun, fLm );
  apexFormK = fRef > 1e-6 ? dot( reflectedLight.directDiffuse, fLm ) / fRef : 0.0;
}
`;function zr(e,t,n){return`
{
  #if NUM_DIR_LIGHTS > 0
    vec3 fL = directionalLights[ 0 ].direction;
  #else
    vec3 fL = vec3( 0.0, 1.0, 0.0 );
  #endif
  vec3 fUpV = normalize( ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz );
  float fE = max( totalEmissiveRadiance.r, max( totalEmissiveRadiance.g, totalEmissiveRadiance.b ) );
  float fEl = dot( -vViewPosition, fUpV ) / max( length( vViewPosition ), 1e-3 );
  outgoingLight = apexForm( outgoingLight, ${e}, ${t}, ${n}, dot( normal, fUpV ), dot( fUpV, fL ), fEl, diffuseColor.rgb, 1.0 - smoothstep( 0.1, 0.4, fE ) );
}
`}function Br(e){let t=e.fragmentShader;if(!t.includes(`#include <lights_fragment_end>`)||!t.includes(`#include <opaque_fragment>`)||!t.includes(`totalEmissiveRadiance`)||!t.includes(`#include <normal_fragment_begin>`)||!t.includes(`vViewPosition`))return;let n;if(t.includes(`apexToonLit`))n=zr(`apexToonLit`,`apexToonK`,`apexToonN`);else if(t.includes(`vec2 tBandE`))t=t.replace(`#include <lights_fragment_end>`,Rr+`
#include <lights_fragment_end>`),n=zr(`smoothstep( tBandE.x - 0.02, tBandE.x + 0.02, apexFormK * tVis )`,`apexFormK * tVis`,`dot( normal, fL )`);else return;Object.assign(e.uniforms,Ir),t=t.replace(`#include <common>`,`#include <common>
`+Lr).replace(`#include <opaque_fragment>`,n+`
#include <opaque_fragment>`),e.fragmentShader=t}var Vr=`
uniform vec4 uApexDot;
uniform vec3 uApexDotCol;
uniform vec4 uApexShadeMul;
uniform vec2 uApexDotEdge;
uniform vec3 uApexDotFar;
float apexHtK = 1.0;
// coverage 0..~0.75 of a 45-degree dot grid in screen pixels, anti-aliased over ~1 px
float apexDotMask( float cov ) {
  vec2 p = gl_FragCoord.xy / uApexDot.x;
  p = vec2( p.x + p.y, p.y - p.x ) * 0.70710678;
  vec2 f = fract( p ) - 0.5;
  float r = sqrt( clamp( cov, 0.0, 0.75 ) * 0.31831 );
  float aa = 0.8 / uApexDot.x;
  return ( 1.0 - smoothstep( r - aa, r + aa, length( f ) ) ) * step( 0.004, cov );
}
// shade multiplier + dots on a colour. lit: 0 shade .. 1 lit; k: N.L x shadow; edge: terminator
vec3 apexHalftone( vec3 col, float lit, float k, float edge, float keep, float dist ) {
  float sh = 1.0 - lit;
  col *= mix( vec3( 1.0 ), uApexShadeMul.rgb, sh * uApexShadeMul.a * keep );
  // dots ONLY inside the shade band (lit faces stay clean paint); uApexDot.z is a narrow dot
  // fringe on the shade side of the terminator, fading in from the edge (follows the form)
  float cov = uApexDot.y * sh * ( 1.0 - uApexDot.z * ( 1.0 - smoothstep( 0.0, edge, k ) ) );
  // far surfaces keep fewer dots (distant ranges read as tone, not speckle)
  float far = mix( 1.0, uApexDotFar.z, smoothstep( uApexDotFar.x, uApexDotFar.y, dist ) );
  float d = apexDotMask( cov ) * uApexDot.w * keep * far;
  return col * mix( vec3( 1.0 ), uApexDotCol, d );
}
`,Hr=`
{
  #if NUM_DIR_LIGHTS > 0
    vec3 hSun = directionalLights[ 0 ].color * RECIPROCAL_PI;
  #else
    vec3 hSun = vec3( 0.0 );
  #endif
  const vec3 hL = vec3( 0.2126, 0.7152, 0.0722 );
  float hRef = dot( diffuseColor.rgb * hSun, hL );
  apexHtK = hRef > 1e-6 ? dot( reflectedLight.directDiffuse, hL ) / hRef : 0.0;
}
`;function Ur(e,t,n){return`
{
  float hE = max( totalEmissiveRadiance.r, max( totalEmissiveRadiance.g, totalEmissiveRadiance.b ) );
  float hKeep = 1.0 - smoothstep( 0.1, 0.4, hE );
  outgoingLight = apexHalftone( outgoingLight, ${e}, ${t}, ${n}, hKeep, length( vViewPosition ) );
}
`}function Wr(e){let t=e.fragmentShader;if(!t.includes(`#include <lights_fragment_end>`)||!t.includes(`#include <opaque_fragment>`)||t.includes(`tDots(`)||t.includes(`uCourseHT`)||!t.includes(`totalEmissiveRadiance`)||!t.includes(`vViewPosition`))return;let n;t.includes(`apexToonLit`)?n=Ur(`apexToonLit`,`apexToonK`,`uApexToonBand.x`):(t=t.replace(`#include <lights_fragment_end>`,Hr+`
#include <lights_fragment_end>`),n=t.includes(`vec2 tBandE`)?Ur(`smoothstep( tBandE.x, tBandE.y, apexHtK * tVis )`,`apexHtK * tVis`,`tBandE.y`):Ur(`smoothstep( uApexDotEdge.x - uApexDotEdge.y, uApexDotEdge.x + uApexDotEdge.y, apexHtK )`,`apexHtK`,`uApexDotEdge.x`)),Object.assign(e.uniforms,Tr),t=t.replace(`#include <common>`,`#include <common>
`+Vr).replace(`#include <opaque_fragment>`,n+`
#include <opaque_fragment>`),e.fragmentShader=t}var Gr=`contactTint.clarity.rim.rimSky.sunIntensity.hemiIntensity.envIntensity.hemiWithEnv.exposure.shadowSoftness.saturation.contrast.pivot.shadowAmt.highAmt.balance.vignette.bloom.bloomThreshold.bloomScatter.shafts.starburst.sunHalo.white.emissive.toon.toonEdge.toonEdge2.toonMid.toonSoft.toonForm.shadeAmt.toonSpec.ink.inkNear.inkFar.inkFarW.inkTaper0.inkTaper1.inkCrease.shadeMulAmt.dotCell.dotCov.dotFringe.dotAmt.rimPost.rimTerrain.rimTop.rimNear.rimFar.keySwing.keyAz.keyElev.rimHero.rimHeroStart.toonGrad.formLit.formCore.formWarm.formAmt.formGnd.formGndAt.formGndTo.heroSide.heroUp.heroFront`.split(`.`),Kr=[`sunColor`,`hemiSky`,`hemiGround`,`shadowTint`,`highTint`,`vignetteColor`,`shade`,`shadeMul`,`dotColor`,`rimColor`,`formLo`,`formHi`,`formCoreCol`],qr=[`lift`,`gamma`,`gain`,`tone`];function Jr(e){let t={...Bn,...e},n={};for(let e of Gr)n[e]=t[e];for(let e of Kr)n[e]=new H(t[e]);for(let e of qr)n[e]=t[e].slice();return n}function Yr(){let e={};for(let t of Gr)e[t]=0;for(let t of Kr)e[t]=new H;for(let t of qr)e[t]=[0,0,0];return e}var Xr=new U,Zr=new U,Qr=new W,$r=new W,ei={strength:1,near:90,far:320,farWidth:.4,taperStart:12,taperEnd:120,crease:.7},ti={strength:1,near:45,far:110,terrain:0,top:.5,dir:new W(-1,0)},ni={uApexRim:{value:new U},uApexRimSky:{value:new U},uApexRimSun:{value:new U(0,1,0)},uApexRimHero:{value:new W(.5,.95)}},ri=`
uniform vec3 uApexRim;
uniform vec3 uApexRimSky;
uniform vec3 uApexRimSun;
uniform vec2 uApexRimHero;
`;function ii(e){return`
{
  vec3 rimS = normalize( ( viewMatrix * vec4( uApexRimSun, 0.0 ) ).xyz );
  vec3 rimV = geometryViewDir;
  vec3 rimN = normalize( geometryNormal );
  float rimX = 1.0 - saturate( dot( rimN, rimV ) );
  // away from the key in screen space (kicker side)
  float rimSd = smoothstep( -0.15, 0.25, -dot( normalize( rimN.xy + 1e-4 ), normalize( rimS.xy + 1e-4 ) ) );
  // toward the key in screen space (the hero's lit side)
  float rimSk = smoothstep( -0.05, 0.35, dot( normalize( rimN.xy + 1e-4 ), normalize( rimS.xy + 1e-4 ) ) );
  float rimUp = ( vec4( rimN, 0.0 ) * viewMatrix ).y;
${e?`  // hero (rider): a wide HARD band on the KEY side only (lit edge), none on the shade side;
  // the rider's ramp reads the hero key (uApexHeroKey, view space)
  rimS = uApexHeroKey;
  rimSk = smoothstep( -0.05, 0.35, dot( normalize( rimN.xy + 1e-4 ), normalize( rimS.xy + 1e-4 ) ) );
  float rimF = smoothstep( uApexRimHero.x, uApexRimHero.x + 0.025, rimX );
  float rimK = rimF * rimSk * smoothstep( 0.0, 0.2, dot( rimN, rimS ) ) * ( 1.0 - smoothstep( 0.4, 0.75, rimUp ) ) * uApexRimHero.y;`:`  float rimF = smoothstep( 0.66, 0.7, rimX );
  float rimK = rimF * ( 0.35 + 0.65 * rimSk ) * ( 1.0 - smoothstep( 0.45, 0.8, rimUp ) ) * 0.8;`}
  outgoingLight = mix( outgoingLight, uApexRim, saturate( rimK ) );
  float rimE = smoothstep( 0.66, 0.7, rimX ) * ( 1.0 - smoothstep( 0.3, 0.8, rimUp ) );
  outgoingLight += uApexRimSky * rimE * mix( diffuseColor.rgb, vec3( 1.0 ), 0.6 );
}
`}var ai=`
#if defined( OPAQUE ) && !defined( PREMULTIPLIED_ALPHA )
  gl_FragColor.a = 0.0; // rim class for the post rim
#endif
`;function oi(e){let t=ii(e);return function(n){if(!n.fragmentShader.includes(`#include <opaque_fragment>`)||!n.fragmentShader.includes(`#include <lights_fragment_begin>`))return;Object.assign(n.uniforms,ni),e&&Object.assign(n.uniforms,Or);let r=e&&!n.fragmentShader.includes(`uniform vec3 uApexHeroKey;`)?ri+`uniform vec3 uApexHeroKey;
`:ri;n.fragmentShader=n.fragmentShader.replace(`#include <common>`,`#include <common>
`+r).replace(`#include <opaque_fragment>`,t+`
#include <opaque_fragment>
`+ai)}}var si=oi(!1),ci=oi(!0),li=e=>!!e.userData.apexHero||!e.userData.family&&!e.userData.noHero,ui={uApexGlow:{value:1}},di=`
{
  float glowE = max( totalEmissiveRadiance.r, max( totalEmissiveRadiance.g, totalEmissiveRadiance.b ) );
  totalEmissiveRadiance *= mix( 1.0, uApexGlow, smoothstep( 0.8, 1.1, glowE ) );
}
`;function fi(e){e.fragmentShader.includes(`#include <aomap_fragment>`)&&e.fragmentShader.includes(`totalEmissiveRadiance`)&&(Object.assign(e.uniforms,ui),e.fragmentShader=e.fragmentShader.replace(`#include <common>`,`#include <common>
uniform float uApexGlow;`).replace(`#include <aomap_fragment>`,di+`
#include <aomap_fragment>`))}var pi=e=>e&&(e.isMeshStandardMaterial||e.isMeshLambertMaterial||e.isMeshPhongMaterial||e.isMeshToonMaterial),mi=null;function hi(){if(mi)return mi;let e=document.createElement(`canvas`);e.width=e.height=128;let t=e.getContext(`2d`),n=t.createRadialGradient(64,64,0,64,64,64);return n.addColorStop(0,`rgba(255,255,255,0.92)`),n.addColorStop(.2,`rgba(255,255,255,0.7)`),n.addColorStop(.38,`rgba(255,255,255,0.3)`),n.addColorStop(.55,`rgba(255,255,255,0.08)`),n.addColorStop(.72,`rgba(255,255,255,0)`),t.fillStyle=n,t.fillRect(0,0,128,128),mi=new Ee(e),mi.colorSpace=B,mi}var gi=e=>.2126*e.r+.7152*e.g+.0722*e.b;function _i(e,t,n){let r=Math.max(1e-4,gi(t));e.set(1+(t.r/r-1)*n,1+(t.g/r-1)*n,1+(t.b/r-1)*n)}var vi=class{constructor(e){this.ctx=e;let{scene:t,renderer:n,camera:r}=e,i=new URLSearchParams(window.location.search);this.greykit=i.get(`greykit`)===`1`,n.shadowMap.enabled=!0,n.shadowMap.type=1,n.shadowMap.autoUpdate=!0,n.toneMapping=0,n.toneMappingExposure=1,this.params={};for(let[e,t]of Object.entries(Vn))this.params[e]=Jr(t);this.cur=Yr(),this.hemi=new se(`#7d93ff`,`#e8eef8`,2),this.hemi.name=`next:hemi`,t.add(this.hemi),this.greykit&&u.onCreate.push(e=>this._grey(e));for(let e of u.materials)this.greykit&&this._grey(e);this.shadows=new sr(e);let a=e=>{if(!pi(e))return;let t=li(e);t&&!e.userData.noToon&&A(e,`heroKey`,Fr),t||e.userData.noForm||this.greykit||A(e,`form`,Br),!e.userData.noRim&&!/^fx:/.test(e.name||``)&&A(e,`rim`,t?ci:si),t||e.userData.noHalftone||this.greykit||A(e,`halftone`,Wr)},o=(e,t)=>{pi(e)&&!e.userData.noToon&&A(e,`toon`,Pr),pi(e)&&!this.greykit&&A(e,`glow`,fi),t?a(e):queueMicrotask(()=>a(e))};u.onCreate.push(e=>o(e,!1));for(let e of u.materials)o(e,!0);this.post=new gr(n,t,r);let s=i.get(`tonemap`);s===`agx`&&(this.post.toneOverride=`agx`),this._registerDisplayCurve(s===`agx`),this.fallbackEnv={},this.greykit||this._buildFallbackEnv(),this.contact=null,this.apex=0,this.apexTarget=0,this._tierKey=``,this._sunVisible=0,this._dotScale=1,this._configure(),this.resize()}_registerDisplayCurve(e){if(e)return;let t={};for(let[e,n]of Object.entries(this.params))t[e]=Cr(n);let n=`alpine`,r=this.ctx.sky;if(r&&typeof r._get==`function`&&!r.__apexCurve){r.__apexCurve=!0;let e=r._get.bind(r);r._get=r=>(n=t[r]?r:`alpine`,e(r))}Kt((e,r)=>t[n](e,r))}_grey(e){if(!e||e.isShaderMaterial||e.isRawShaderMaterial)return;e.color&&e.color.setRGB(.42,.42,.42);let t=e.transparent||e.alphaTest>0;`map`in e&&!t&&(e.map=null),`emissive`in e&&e.emissive&&e.emissive.setRGB(0,0,0),`emissiveMap`in e&&(e.emissiveMap=null),e.vertexColors=!1,`metalness`in e&&(e.metalness=0),`roughness`in e&&(e.roughness=.85),e.needsUpdate=!0}_configure(){let{scaler:e}=this.ctx,t=e?e.tier:this.ctx.tier,n=t.id||`high`,r=Hn[n]||Hn.high,i=Object.values(Vn).some(e=>e.shafts>0)&&!!(e?e.knob(`lightShafts`):t.lightShafts),a=!!(e&&e.shed.has(`farCascade`)),o=`${n}|${i}|${a}`;o!==this._tierKey&&(this._tierKey=o,this._dotScale=r.dotScale||1,this.shadows.configure(r),this.shadows.setSlowFar(a),this.post.configure({msaa:t.msaa||0,bloomLevels:t.bloom?r.bloomLevels:0,bloomToHalf:r.bloomToHalf,fxaa:r.fxaa,sharpen:r.sharpen,shafts:i,ink:this.greykit?0:r.ink}))}_blend(e){let t=this.params[e.a]||this.params.alpine,n=this.params[e.b]||t,r=e.swap,i=this.cur;for(let e of Gr)i[e]=t[e]+(n[e]-t[e])*r;for(let e of Kr)i[e].copy(t[e]).lerp(n[e],r);for(let e of qr)for(let a=0;a<t[e].length;a++)i[e][a]=t[e][a]+(n[e][a]-t[e][a])*r;return i}nearCascadeOnly(e){this.shadows.nearCascadeOnly(e)}adoptRider(e){if(!e)return;e.root&&this.nearCascadeOnly(e.root),this._riderRoot=e.root||null,this._riderBlob=e.shadow||null;let t=e.shadow;if(!t||!t.material||t.userData.__apexContact)return;t.userData.__apexContact=!0,t.userData.budget=`localRider`;let n=t.material;n.map=hi(),n.color.setRGB(.05,.06,.12),n.needsUpdate=!0,this.contact=t}_buildFallbackEnv(){let{renderer:e}=this.ctx,n=new t(e),r=new te(10,32,16),i=new Me({side:1,depthWrite:!1,uniforms:{uZen:{value:new H},uHor:{value:new H},uGnd:{value:new H},uSun:{value:new H},uDir:{value:new U}},vertexShader:`varying vec3 vD; void main() { vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,fragmentShader:`
        uniform vec3 uZen, uHor, uGnd, uSun, uDir; varying vec3 vD;
        void main() {
          vec3 d = normalize(vD);
          float up = clamp(d.y, -1.0, 1.0);
          vec3 sky = mix(uHor, uZen, pow(max(up, 0.0), 0.45));
          vec3 c = up >= 0.0 ? sky : mix(uHor, uGnd, smoothstep(0.0, 0.25, -up));
          float s = max(dot(d, uDir), 0.0);
          c += uSun * (pow(s, 24.0) * 1.5 + pow(s, 4.0) * 0.25);
          gl_FragColor = vec4(c, 1.0);
        }`}),a=new ke(r,i),o=new oe;o.add(a);let s=i.uniforms;for(let[e,t]of Object.entries(Ut)){let r=Vn[e]||Vn.alpine;s.uZen.value.set(t.zenith),s.uHor.value.set(t.horizon),s.uGnd.value.set(r.hemiGround).multiplyScalar(.55),s.uSun.value.set(t.sunColor);let i=_e.degToRad(t.sunAzimuth),a=_e.degToRad(t.sunElevation);s.uDir.value.set(Math.sin(i)*Math.cos(a),Math.sin(a),-Math.cos(i)*Math.cos(a)).normalize();let c=n.fromScene(o,0,.1,100,{size:64});this.fallbackEnv[e]=c.texture}r.dispose(),i.dispose(),n.dispose()}update(e){let{scene:t,camera:n,sky:r}=this.ctx,i=e.transition,a=this._blend(i),o=this._keyDir(s.uSunDir.value,a);this.apex+=(this.apexTarget-this.apex)*.12;let c=this.apex,l=Math.max(0,o.y),u=_e.smoothstep(l,0,.12),d=a.sunIntensity*(.55+.45*u)*(1-i.params.sunDip*i.front);this.shadows.update(o,a.sunColor,d),this.shadows.setSoftness(a.shadowSoftness);let f=r&&r.environment||this.fallbackEnv[i.swap<.5?i.a:i.b]||null;t.environment!==f&&(t.environment=f);let p=!!t.environment;this.hemi.color.copy(a.hemiSky),this.hemi.groundColor.copy(a.hemiGround),this.hemi.intensity=a.hemiIntensity*(p?a.hemiWithEnv:1),p&&(t.environmentIntensity=a.envIntensity),ni.uApexRim.value.set(a.rimColor.r,a.rimColor.g,a.rimColor.b).multiplyScalar(a.rim),ni.uApexRimSky.value.set(a.hemiSky.r,a.hemiSky.g,a.hemiSky.b).multiplyScalar(a.rimSky),ni.uApexRimSun.value.copy(o),ni.uApexRimHero.value.set(a.rimHeroStart,this.greykit?0:a.rimHero),wr.uApexToonKey.value=Math.max(a.sunColor.r,a.sunColor.g,a.sunColor.b)*d,wr.uApexToonBand.value.set(a.toonEdge,a.toonEdge2,a.toonMid,a.toonSoft),wr.uApexToonAmt.value=a.toon,wr.uApexToonForm.value=a.toonForm;{let e=Math.max(1e-4,a.shade.r,a.shade.g,a.shade.b);wr.uApexToonShade.value.set(a.shade.r/e,a.shade.g/e,a.shade.b/e,this.greykit?0:a.shadeAmt)}wr.uApexToonSpec.value=a.toonSpec,wr.uApexToonGrad.value=this.greykit?0:a.toonGrad,Ir.uApexForm.value.set(a.formLit,a.formCore,a.formWarm,this.greykit?0:a.formAmt),Ir.uApexFormLo.value.set(a.formLo.r,a.formLo.g,a.formLo.b),Ir.uApexFormHi.value.set(a.formHi.r,a.formHi.g,a.formHi.b),Ir.uApexFormCore.value.set(a.formCoreCol.r,a.formCoreCol.g,a.formCoreCol.b),Ir.uApexFormEl.value.set(a.formGndAt,a.formGndTo,a.formGnd);{Xr.copy(o).transformDirection(n.matrixWorldInverse);let e=_e.clamp(Xr.x*3,-1,1);Or.uApexHeroKey.value.set(e*a.heroSide,a.heroUp,a.heroFront).normalize()}{let e=Tr,t=this._dotScale*Math.max(.5,this.post.size.y/1080);e.uApexDot.value.set(Math.max(3,a.dotCell*t),a.dotCov,a.dotFringe,a.dotAmt),e.uApexDotCol.value.set(a.dotColor.r,a.dotColor.g,a.dotColor.b),e.uApexShadeMul.value.set(a.shadeMul.r,a.shadeMul.g,a.shadeMul.b,a.shadeMulAmt),e.uApexDotEdge.value.set(a.toonEdge,a.toonSoft)}{Xr.copy(o).transformDirection(n.matrixWorldInverse);let e=Xr.x,t=Xr.y,r=Math.hypot(e,t);r<.001?(e=0,t=-1):(e/=r,t/=r),ei.strength=a.ink,ei.near=a.inkNear,ei.far=a.inkFar,ei.farWidth=a.inkFarW,ei.taperStart=a.inkTaper0,ei.taperEnd=a.inkTaper1,ei.crease=a.inkCrease,ti.strength=this.greykit?0:a.rimPost,ti.near=a.rimNear,ti.far=a.rimFar,ti.terrain=a.rimTerrain,ti.top=a.rimTop,ti.dir.set(e,t),this.post.setInk(ei,ti,n);let i=this.post.u.uRimCol.value;i.set(a.rimColor.r,a.rimColor.g,a.rimColor.b),i.set(i.x**(1/2.2),i.y**(1/2.2),i.z**(1/2.2))}if(this._riderRoot){let e=this._riderBlob;this._riderRoot.traverse(t=>{t.isMesh&&t!==e&&t.receiveShadow&&(t.receiveShadow=!1)})}this.contact&&!this.greykit&&this.contact.material.color.copy(a.hemiSky).multiplyScalar(a.contactTint);let m=this.post.u,h=a.exposure*(1+.05*c);m.uExposure.value=h,s.uExposure.value=h,this.post.bloomStrength=a.bloom*(1+.7*c),this.post.scatter=a.bloomScatter,this.post.uPre.uThreshold.value.set(a.bloomThreshold*(1-.08*c),.15,8),m.uTone.value.set(a.tone[0],a.tone[1],1/xr(a.white,a.tone[0])),m.uWhite.value=a.white,ui.uApexGlow.value=a.emissive*(1+.3*c),m.uLift.value.set(a.lift[0],a.lift[1],a.lift[2]),m.uGammaInv.value.set(1/a.gamma[0],1/a.gamma[1],1/a.gamma[2]),m.uGain.value.set(a.gain[0]*(1+.03*c),a.gain[1]*(1+.015*c),a.gain[2]),m.uSat.value=a.saturation+.1*c,m.uContrast.value.set(a.contrast,a.pivot),_i(m.uShadowTint.value,a.shadowTint,a.shadowAmt),_i(m.uHighTint.value,a.highTint,a.highAmt),m.uBalance.value=a.balance,m.uVig.value.x=a.vignette,m.uClarity.value.x=a.clarity,m.uVigColor.value.set(a.vignetteColor.r,a.vignetteColor.g,a.vignetteColor.b),this._shaft=0;let g=0,_=s.uSunDir.value;n.getWorldDirection(Zr);let v=Zr.dot(_);if(v>.05){Xr.copy(n.position).addScaledVector(_,1e3).project(n);let e=Math.max(Math.abs(Xr.x),Math.abs(Xr.y));g=_e.smoothstep(1.6-e,0,.6)*_e.smoothstep(v,.05,.35),Qr.set(Xr.x*.5+.5,Xr.y*.5+.5)}this.post.shaftsOn&&a.shafts>.001&&(this._shaft=a.shafts*g),m.uShaft.value.set(a.sunColor.r,a.sunColor.g,a.sunColor.b).multiplyScalar(this._shaft);let y=g>0&&Qr.x>0&&Qr.x<1&&Qr.y>0&&Qr.y<1;m.uSun.value.set(Qr.x,Qr.y,y?a.starburst*g:0,m.uVig.value.y),m.uSunHalo.value=y?a.sunHalo*g:0;let b=s.uSunColor.value;m.uSunColor.value.set(b.r*.5+.5,b.g*.5+.5,b.b*.5+.5)}_keyDir(e,t){let n=this._key||=new U;if(!(t.keySwing>0))return n.copy(e);let r=_e.smoothstep(e.x,-.12,.12),i=_e.degToRad(t.keyAz),a=_e.degToRad(t.keyElev),o=Math.sin(i)*Math.cos(a);return n.set(o*(2*r-1),Math.sin(a),-Math.cos(i)*Math.cos(a)),n.normalize().lerp(e,1-Math.min(1,t.keySwing)).normalize()}resize(){this._configure();let e=this.ctx.renderer.getDrawingBufferSize($r);this.post.setSize(e.x,e.y)}setApexIntensity(e){this.apexTarget=Math.max(0,Math.min(1,Number(e)||0))}render(){this.post.render(this._shaft>0?Qr:null,this._shaft||0)}};function yi(e){let t=[];for(let n=e.length-1;n>=0;n--)t.push(-e[n]);for(let n of e)(n!==0||t[t.length-1]!==0)&&t.push(n);return t}function bi(){let e=[0];for(let t=1;t<=14;t++)e.push(13.8*t/14);for(let t=1;t<=9;t++)e.push(13.8+(Ne-13.8)*t/9);return e.push(19.15,20),e}function xi(){let e=[];for(let t=20;t<=60;t+=2)e.push(t);for(let t=65;t<=150;t+=5)e.push(t);for(let t=160;t<=350;t+=10)e.push(t);for(let t=370;t<=650;t+=20)e.push(t);return e.push(820,1100,1600,2400),e}function Si(){let e=[0,3.5,7,10.5,13.8,16.5,Ne,20];for(let t=24;t<=60;t+=4)e.push(t);for(let t=68;t<=150;t+=8)e.push(t);for(let t=165;t<=350;t+=15)e.push(t);for(let t=375;t<=650;t+=25)e.push(t);return e.push(820,1100,1600,2400),e}var Ci=(()=>{let e=yi(bi());return{u:[e[0],...e,e[e.length-1]],skirt:[1,...e.map(()=>0),1]}})(),wi=(()=>{let e=xi(),t=e.map(e=>-e).reverse();return{u:[...t,...e],hole:t.length}})(),Ti={u:yi(Si())};function Ei(e,t){let n=Ut[e]||Ut.alpine,r=n.sunAzimuth*Math.PI/180,i=Math.max(15,n.sunElevation||30)*Math.PI/180;return t[0]=Math.cos(r),t[1]=Math.sin(r),t[2]=Math.tan(i),t}var Di=Fe.map(e=>Ei(e,new Float32Array(3))),Oi=Fe.map(e=>({alpine:0,canyon:1,chasm:2,sunset:3})[e]??0),ki=[0,1,2,3].map(e=>Di[Math.max(0,Oi.indexOf(e))]),Ai=[4,10,21,42,85,170],ji=[9,26,65,160];function Mi(e,t,n,r,i,a,o,s){let c=r<0?-1:1,l=Re(n/110+c*31,r/110,1),u=Re(n/48-7,r/48+c*5,1),d=0,f=0,p=0;if(t===0||t===3){let r=t===3;if(d=1-K(.36,.5+.06*u,o),i>30){let e=(r?200:250)+70*l;f=K(30,52,i)*(1-K(e-25,e+5,a))*K(.64,.72,o)*K(-.35,-.2,l+.35*u)}r&&c>0&&i>180&&i<450&&(p=e.glacierMask(n,i))}else if(t===1){if(d=1-K(.6,.78,o),f=K(.1,.35,u+.25*l)*K(2,8,i)*.85,c>0){let t=e.riverD(n);f=Math.max(f,(1-K(12,30,Math.abs(i-t)))*K(.75,.9,o))}f*=1-d}else{let e=1-K(.58,.78,o),t=K(.15,.35,u)*.9;p=e*(1-t),d=e*t}s[0]=d,s[1]=f,s[2]=p,s[3]=.5+.5*l}function Ni(e,t){return e<=0||t<1e-6?0:e/Math.hypot(e,t)}var Pi=new Float32Array(4),Fi=.2,Ii=.72,Li=30,Ri=new Float32Array(4),zi=new Float32Array(4),Bi=class{constructor({cols:e,chunkLen:t,ds:n,margin:r=2,trackMaskOn:i=!0,skirtDrop:a=.8,macroAO:o=!0,march:s=Ai,warp:c=[]}){this.macroAO=o,this.march=s,this.u=Float64Array.from(e.u),this.skirt=e.skirt?Uint8Array.from(e.skirt):null,this.nc=this.u.length,this.chunkLen=t,this.ds=n,this.nr=Math.round(t/n)+1,this.M=r,this.trackMaskOn=i,this.skirtDrop=a;let l=this.nr+2*r;this.H=new Float64Array(l*this.nc),this.U=new Float64Array(l*this.nc),this.warped=new Uint8Array(l),this.EDGE=new Float64Array(l*2),this.segs=[];let u=0;for(let[e,t]of c){let n=-1,r=-1;for(let i=0;i<this.nc;i++)this.skirt&&this.skirt[i]||(n<0&&Math.abs(this.u[i]-e)<1e-6&&(n=i),Math.abs(this.u[i]-t)<1e-6&&(r=i));n>=0&&r>n+1&&(this.segs.push([n,r]),u=Math.max(u,Math.ceil((this.u[r]-this.u[n])/Fi)))}this.wV=new Float64Array(u+1),this.wC=new Float64Array(u+1);let d=this.nr*this.nc;this.nv=d,this.pos=new Float32Array(d*3),this.nrm=new Float32Array(d*3),this.su=new Float32Array(d*2),this.col=new Uint8Array(d*4),this.mat=new Uint8Array(d*4),this.hm=null,this.c=-1,this.phase=2,this.row=0}indexTemplate(e=-1){let t=[],n=this.nc;for(let r=0;r<this.nr-1;r++)for(let i=0;i<n-1;i++){if(i===e)continue;let a=r*n+i,o=a+1,s=a+n,c=s+1;t.push(a,o,c,a,c,s)}return t}start(e,t){this.hm=e,this.c=t,this.s0=t*this.chunkLen,this.phase=0,this.row=-this.M}get busy(){return this.phase<2}step(){return this.phase===0?(this._heightsRow(this.row),this.row++,this.row>=this.nr+this.M&&(this.phase=1,this.row=0),!1):this.phase!==1||(this._finishRow(this.row),this.row++,this.row>=this.nr&&(this.phase=2,!0))}_columns(e,t){let n=this.hm,r=this.nc,i=this.U,a=e*r;for(let e=0;e<r;e++)i[a+e]=this.u[e];if(this.warped[e]=0,!n.rift||this.segs.length===0)return;let o=n.riftFloor(t);if(!(o>.5))return;let s=Ii*K(.5,12,o),c=this.wV,l=this.wC;for(let r=0;r<this.segs.length;r++){let o=this.segs[r][0],u=this.segs[r][1],d=this.u[o],f=this.u[u],p=Math.max(1,Math.ceil((f-d)/Fi)),m=(f-d)/p,h=!1;for(let e=0;e<=p;e++){let r=d+e*m;n.voidDepth(t,r)>0&&(h=!0),c[e]=n.heightAt(t,r,!1)}if(!h)continue;let g=0;for(let e=0;e<p;e++){let t=(c[e+1]-c[e])/m;g+=Math.min(Li,Math.sqrt(1+t*t))}let _=u-o,v=o;l[0]=0;for(let e=0;e<p;e++){let t=d+(e+.5)*m;for(;v<u-1&&this.u[v+1]<=t;)v++;let n=1/(_*(this.u[v+1]-this.u[v])),r=(c[e+1]-c[e])/m,i=Math.min(Li,Math.sqrt(1+r*r))/g;l[e+1]=l[e]+((1-s)*n+s*i/m)*m}let y=l[p],b=0;for(let e=o+1;e<u;e++){let t=(e-o)/_*y;for(;b<p-1&&l[b+1]<t;)b++;let n=l[b+1]-l[b],r=n>1e-12?(t-l[b])/n:0;i[a+e]=d+(b+Ie(r,0,1))*m}this.warped[e]=1}if(this.warped[e]&&this.skirt)for(let e=0;e<r;e++)this.skirt[e]&&(i[a+e]=i[a+(e===0?1:e-1)])}_heightsRow(e){let t=this.hm,n=this.s0+e*this.ds,r=e+this.M;this._columns(r,n);let i=r*this.nc;for(let e=0;e<this.nc;e++)this.H[i+e]=t.heightAt(n,this.U[i+e]);this.EDGE[r*2]=t.edgeY(n,-1),this.EDGE[r*2+1]=t.edgeY(n,1)}_rowH(e,t,n){let r=this.nc;if(!this.warped[e]&&!this.warped[t])return this.H[e*r+n];let i=this.U[t*r+n],a=this.U,o=e*r;if(i<=a[o])return this.H[o];if(i>=a[o+r-1])return this.H[o+r-1];let s=0,c=r-1;for(;c-s>1;){let e=s+c>>1;a[o+e]<=i?s=e:c=e}let l=a[o+c]-a[o+s],u=l>1e-9?(i-a[o+s])/l:0;return this.H[o+s]+(this.H[o+c]-this.H[o+s])*u}_finishRow(e){let t=this.hm,n=t.t,r=this.nc,i=this.M,a=this.ds,o=this.s0+e*a,s=n.centerX(o),c=e+i,l=this.H,u=this.U,d=c*r,f=Ri;f.set(t.weights(o));let p=f[0],m=f[1],h=f[2],g=f[3],_=n.baseY(o),v=h,y=t.chasmDepth(o)>0;for(let n=0;n<r;n++){let b=e*r+n,x=u[d+n],S=this.skirt&&this.skirt[n],C=l[c*r+n],w=n>0?n-1:n,T=n<r-1?n+1:n,E=u[d+T]-u[d+w],D=E>1e-6?(l[c*r+T]-l[c*r+w])/E:0;S&&(D=0);let O=(this._rowH(c+1,c,n)-this._rowH(c-1,c,n))/(2*a),k=-D,ee=1,A=O,j=1/Math.hypot(k,ee,A);k*=j,ee*=j,A*=j;let M=b*3;this.pos[M]=s+x,this.pos[M+1]=S?C-this.skirtDrop:C,this.pos[M+2]=-o,this.nrm[M]=k,this.nrm[M+1]=ee,this.nrm[M+2]=A,this.su[b*2]=o,this.su[b*2+1]=x;let N=0;N+=Ni(this._rowH(c-i,c,n)-C,i*a),N+=Ni(this._rowH(c+i,c,n)-C,i*a);let P=Math.max(0,n-2),F=Math.min(r-1,n+2);N+=Ni(l[c*r+P]-C,Math.abs(x-u[d+P])),N+=Ni(l[c*r+F]-C,Math.abs(x-u[d+F]));let I=4;this.macroAO&&(N+=Ni(t.heightAt(o,x-26,!1)-C,26),N+=Ni(t.heightAt(o,x+26,!1)-C,26),I+=2);let L=Ie(1-N/I*1.1,.4,1),R=ki[p>=m&&p>=h&&p>=g?0:m>=h&&m>=g?1:h>=g?2:3],te=1,z=this.march;for(let e=0;e<z.length;e++){let n=z[e],r=C+.4+R[2]*n,i=(t.heightAt(o+R[0]*n,x+R[1]*n,!1)-r)/(.6+n*.06),a=Ie(1-i,0,1);if(a<te&&(te=a),te<=0)break}let B=t.heightAt(o,x+12,!1)-t.heightAt(o,x-12,!1),ne=t.heightAt(o+12,x,!1)-t.heightAt(o-12,x,!1),re=Math.max(ee,24/Math.hypot(B,ne,24)),ie=Math.abs(x),ae=ie-Ne,oe=C-this.EDGE[c*2+(x<0?0:1)];zi[0]=zi[1]=zi[2]=zi[3]=0;for(let e=0;e<4;e++){let n=f[e];n<=0||(Mi(t,e,o,x,ae,oe,e===0||e===3?re:ee,Pi),zi[0]+=Pi[0]*n,zi[1]+=Pi[1]*n,zi[2]+=Pi[2]*n,zi[3]+=Pi[3]*n)}let se=b*4;this.col[se]=Math.round(Ie(zi[0],0,1)*255),this.col[se+1]=Math.round(Ie(zi[1],0,1)*255),this.col[se+2]=Math.round(Ie(zi[2],0,1)*255),this.col[se+3]=Math.round(Ie(zi[3],0,1)*255);let ce=this.trackMaskOn?1-K(16.5,19.6,ie):0,le=_-C,ue;t.rift?ue=K(20,115,le)*.6:(ue=K(10,60,le)*(.55+.45*K(40,120,le)),y&&ie<22&&le>20&&(ue=Math.max(ue,.96*(1-K(19,22,ie))*K(20,40,le)))),ue*=v,this.mat[se]=Math.round(ce*255),this.mat[se+1]=Math.round(L*255),this.mat[se+2]=Math.round(te*255),this.mat[se+3]=Math.round(ue*255)}}},Vi=class{constructor({name:e,builder:t,slots:n,holeAfter:r=-1,material:i,budget:a}){this.name=e,this.slots=n,this.vps=t.nv,this.builder=t;let o=n*this.vps,s=new he,c=(e,t,n=!1)=>{let r=new G(e,t,n);return r.setUsage(ve),r};s.setAttribute(`position`,c(new Float32Array(o*3),3)),s.setAttribute(`normal`,c(new Float32Array(o*3),3)),s.setAttribute(`aSU`,c(new Float32Array(o*2),2)),s.setAttribute(`aTCol`,c(new Uint8Array(o*4),4,!0)),s.setAttribute(`aTMat`,c(new Uint8Array(o*4),4,!0));let l=t.indexTemplate(r),u=new Uint32Array(l.length*n);for(let e=0;e<n;e++){let t=e*this.vps;for(let n=0;n<l.length;n++)u[e*l.length+n]=l[n]+t}s.setIndex(new G(u,1)),s.boundingSphere=new le(new U,1e7),this.geometry=s,this.mesh=new ke(s,i),this.mesh.name=e,this.mesh.frustumCulled=!1,this.mesh.castShadow=!1,this.mesh.receiveShadow=!0,this.mesh.matrixAutoUpdate=!1,this.mesh.userData.budget=a,this.resident=new Float64Array(n).fill(NaN)}slotOf(e){return(e%this.slots+this.slots)%this.slots}has(e){return this.resident[this.slotOf(e)]===e}commit(e,t=this.builder){let n=this.slotOf(e),r=n*this.vps,i=this.geometry.attributes;this._put(i.position,t.pos,3,r),this._put(i.normal,t.nrm,3,r),this._put(i.aSU,t.su,2,r),this._put(i.aTCol,t.col,4,r),this._put(i.aTMat,t.mat,4,r),this.resident[n]=e}_put(e,t,n,r){e.array.set(t,r*n),e.addUpdateRange(r*n,this.vps*n),e.needsUpdate=!0}clear(){let e=this.geometry.attributes;e.position.array.fill(0),e.position.clearUpdateRanges(),e.position.needsUpdate=!0,this.resident.fill(NaN)}};function Hi(e,t,n,r){let i=new Float32Array(e*e),a=1,o=0;for(let s=0;s<n;s++){let n=t<<s,c=new Float32Array(n*n),l=r*9781+s*6271>>>0;for(let e=0;e<n*n;e++)l=l*1664525+0x3c6ef35f>>>0,c[e]=l/4294967296;for(let t=0;t<e;t++){let r=t/e*n,o=Math.floor(r),s=r-o;s=s*s*(3-2*s);let l=o%n,u=(o+1)%n;for(let r=0;r<e;r++){let o=r/e*n,d=Math.floor(o),f=o-d;f=f*f*(3-2*f);let p=d%n,m=(d+1)%n,h=c[l*n+p]+(c[l*n+m]-c[l*n+p])*f,g=c[u*n+p]+(c[u*n+m]-c[u*n+p])*f;i[t*e+r]+=(h+(g-h)*s)*a}}o+=a,a*=.5}let s=1/0,c=-1/0;for(let e=0;e<i.length;e++)i[e]/=o,s=Math.min(s,i[e]),c=Math.max(c,i[e]);for(let e=0;e<i.length;e++)i[e]=(i[e]-s)/(c-s);return i}function Ui(e,t,n){let r=new Float32Array(t*t*2),i=n*7919+13>>>0;for(let e=0;e<t*t*2;e++)i=i*1664525+0x3c6ef35f>>>0,r[e]=i/4294967296;let a=new Float32Array(e*e),o=e/t;for(let n=0;n<e;n++)for(let i=0;i<e;i++){let s=Math.floor(i/o),c=Math.floor(n/o),l=1e9;for(let e=-1;e<=1;e++)for(let a=-1;a<=1;a++){let u=s+a,d=c+e,f=(u%t+t)%t,p=(d%t+t)%t,m=(u+r[(p*t+f)*2])*o,h=(d+r[(p*t+f)*2+1])*o,g=Math.hypot(m-i,h-n)/o;g<l&&(l=g)}a[n*e+i]=Math.min(1,l/1.1)}return a}var Wi=null;function Gi(){if(Wi)return Wi;let e=Hi(128,4,3,1),t=Hi(128,8,2,2),n=Ui(128,8,3),r=new Uint8Array(65536),i=12345;for(let a=0;a<16384;a++)i=i*1664525+0x3c6ef35f>>>0,r[a*4]=Math.round(e[a]*255),r[a*4+1]=Math.round(t[a]*255),r[a*4+2]=i>>>24,r[a*4+3]=Math.round(n[a]*255);let a=new N(r,128,128,Ce,me);return a.wrapS=a.wrapT=ye,a.magFilter=we,a.minFilter=ge,a.generateMipmaps=!0,a.anisotropy=4,a.colorSpace=``,a.needsUpdate=!0,Wi=a,a}var Ki={uTDot:{value:new V(6,1,1,1)},uTLook:{value:new V(1.4,1,.4,0)}},qi=`
uniform vec4 uTDot;
uniform vec4 uTLook;
// comic dot screen in screen space, 45 degree grid; r = dot radius in cells (0 .. 0.62)
float tDots(float r) {
  vec2 p = gl_FragCoord.xy / uTDot.x;
  p = vec2(p.x + p.y, p.y - p.x) * 0.70710678;
  float d = length(fract(p) - 0.5);
  float aa = 0.9 / uTDot.x;
  return (1.0 - smoothstep(r - aa, r + aa, d)) * step(0.03, r);
}
`,Ji=`
  {
    const vec3 tLum = vec3(0.2126, 0.7152, 0.0722);
    #if NUM_DIR_LIGHTS > 0
      vec3 tSunE = directionalLights[ 0 ].color * RECIPROCAL_PI;
      vec3 tSunD = directionalLights[ 0 ].direction;
    #else
      vec3 tSunE = vec3(0.0);
      vec3 tSunD = vec3(0.0, 1.0, 0.0);
    #endif
    float tNdl = dot(normal, tSunD);
    float tRef = dot(diffuseColor.rgb * tSunE, tLum);
    // sun term of the standard lighting (N.L x CSM shadow) relative to a fully lit facing surface
    float tK = tRef > 1e-6 ? dot(reflectedLight.directDiffuse, tLum) / tRef : 0.0;
    tK *= tVis;
    // how lit flat ground is at this sun height
    float tKf = max(dot(normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz), tSunD), 0.12);
    vec3 tIrr = reflectedLight.indirectDiffuse / max(diffuseColor.rgb, vec3(1e-3));
    vec3 tLitE = tSunE * 0.72 + tIrr;
    float tLitL = max(dot(tLitE, tLum), 1e-4);
    tLevel = tLitL;
    vec3 tHue = mix(vec3(1.0), tLitE / tLitL, 0.3);           // the key's hue, lightly
    float tFw = clamp(fwidth(tK) * 0.7, 0.003, 0.05);
    float tE = max(tBandE.x + tBrush * 0.2 * tKf, 0.03);       // brushy terminator
    float tBand = smoothstep(tE - tFw, tE + tFw, tK);           // one hard cel edge
    float tRamp = 1.0 - smoothstep(tE, tE + tBandE.y, tK);
    float tMidE = max(tKf - 0.15 + tBrush * 0.07, tE + 0.05);
    float tMid = (1.0 - smoothstep(tMidE - tFw, tMidE + tFw, tK)) * tMidK;
    float tHiE = max(tKf + 0.22, 0.8) + tBrush * 0.04;
    float tHiB = smoothstep(tHiE - tFw, tHiE + tFw, tK);
    float tDeepK = clamp(0.45 - 0.55 * tNdl, 0.0, 1.0);        // turned away from the sun
    tDeepK = max(tDeepK, (1.0 - tAO) * 1.6);
    vec3 tLitC = tLit * tLitL * tHue * uTLook.x;
    vec3 tShC = tShd * tLitL * 0.96 * uTLook.y;
    vec3 tMidC = mix(tLitC, tShC, uTLook.z);
    tLitC = mix(mix(tLitC, tHi * tLitL * tHue * uTLook.x, tHiB), tMidC, tMid);
    vec3 tDeepC = tShC * tShd * 1.25;                          // deeper and more saturated
    // dot screen: deep dots in the shadow (denser in the core, thinner toward the lit edge),
    // shadow dots on the lit side past the terminator
    float tCore = smoothstep(tE, 0.0, tK);
    float tDS = tDots(mix(0.16, 0.5, clamp(max(tDeepK, tCore * 0.6), 0.0, 1.0))) * tHT * uTDot.y;
    float tFar = smoothstep(120.0, 700.0, length(vViewPosition));  // fewer lit-side dots far off
    float tDL = tDots(0.44 * tRamp * tRamp * (1.0 - 0.6 * tFar)) * tHT * uTDot.y;
    vec3 tShOut = mix(tShC, tDeepC, tDS * 0.85);
    vec3 tLitOut = mix(tLitC, mix(tLitC, tShC, 0.85), tDL);
    vec3 tOut = mix(tShOut, tLitOut, tBand);
    tOut *= mix(1.0, tAO, 0.3);
    reflectedLight.directDiffuse = tOut;
    reflectedLight.indirectDiffuse = vec3(0.0);
    reflectedLight.directSpecular = vec3(0.0);
    reflectedLight.indirectSpecular = vec3(0.0);
  }
`,Yi=`
attribute vec2 aSU;
attribute vec4 aTCol;
attribute vec4 aTMat;
uniform vec2 uTSink;
uniform vec4 uTHazeB;
varying vec2 vSU;
varying vec4 vTCol;
varying vec4 vTMat;
varying vec4 vBio;
varying vec3 vTWorld;
varying vec3 vTNw;
vec4 tBiomeW(float s) {
  float c = mod(max(s, 0.0), 3360.0);
  float idx = floor(c / 840.0);
  float ls = c - idx * 840.0;
  float b = clamp((ls - 785.0) / 55.0, 0.0, 1.0);
  vec4 ids = vec4(0.0, 1.0, 2.0, 3.0);
  vec4 cur = vec4(equal(vec4(idx), ids));
  vec4 nxt = vec4(equal(vec4(mod(idx + 1.0, 4.0)), ids));
  return cur * (1.0 - b) + nxt * b;
}
`,Xi=`
  // far ring: sink rows already covered by the finer near ring (hidden under it)
  if (aSU.x > uTSink.x + 0.01 && aSU.x < uTSink.y - 0.01) transformed.y -= 45.0;
  vSU = vec2(mod(aSU.x, 2048.0), aSU.y);
  vTCol = aTCol;
  vTMat = aTMat;
  vBio = tBiomeW(aSU.x);
  vTWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;
  vTNw = normalize(mat3(modelMatrix) * objectNormal);
`,Zi=`
uniform sampler2D uTNoise;
uniform float uTTime;
uniform vec3 uTPal[72];
uniform vec3 uTBands[8];
uniform vec3 uTAbyssCol;
uniform vec3 uTAbyssHi;
uniform vec3 uTAbyssTop;
uniform vec4 uTSplat[16];
uniform int uTSplatN;
uniform vec3 uTNeon[5];
varying vec2 vSU;
varying vec4 vTCol;
varying vec4 vTMat;
varying vec4 vBio;
varying vec3 vTWorld;
varying vec3 vTNw;

float tHash(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
// Voronoi: x = distance to the nearest cell border, y/z = per-cell random values.
vec3 tVoronoi(vec2 p, float wantBorder) {
  vec2 ip = floor(p);
  vec2 fp = fract(p);
  float d1 = 8.0;
  vec2 mr = vec2(0.0);
  vec2 id = vec2(0.0);
  for (int j = -1; j <= 1; j++) {
    for (int i = -1; i <= 1; i++) {
      vec2 g = vec2(float(i), float(j));
      vec2 o = 0.15 + 0.7 * vec2(tHash(ip + g), tHash(ip + g + 17.3));
      vec2 r = g + o - fp;
      float d = dot(r, r);
      if (d < d1) { d1 = d; mr = r; id = ip + g; }
    }
  }
  // exact distance to the border (second pass, as in the classic facet-edge Voronoi); only on ice
  if (wantBorder < 0.5) return vec3(1.0, tHash(id + 5.1), tHash(id + 9.7));
  float bd = 8.0;
  for (int j = -1; j <= 1; j++) {
    for (int i = -1; i <= 1; i++) {
      vec2 g = vec2(float(i), float(j));
      vec2 o = 0.15 + 0.7 * vec2(tHash(ip + g), tHash(ip + g + 17.3));
      vec2 r = g + o - fp;
      vec2 dd = r - mr;
      if (dot(dd, dd) > 1e-5) bd = min(bd, dot(0.5 * (mr + r), normalize(dd)));
    }
  }
  return vec3(bd, tHash(id + 5.1), tHash(id + 9.7));
}
// antialiased step at edge e of x
float tStep(float e, float x, float fw) { return smoothstep(e - fw, e + fw, x); }

// One field of tapered brush strokes along the fall line, in track space (su = (s, u), metres).
// The track is cut into columns W wide; each column into strokes L.x..L.y long, a fraction p of
// them painted, each with its own half width (hw.x..hw.y), a fat head, a thin tail, a slight
// slant (up to 'slant' x its length) and a wobbling edge. x = coverage, y = per-stroke hash.
vec2 tStroke(vec2 su, float W, vec2 L, vec2 hw, float p, float slant, float bend, float seed, float fwU) {
  float cu = floor(su.y / W);
  float h0 = tHash(vec2(cu, seed));
  float len = mix(L.x, L.y, tHash(vec2(cu, seed + 7.7)));
  float sp = (su.x + h0 * 311.0) / len;
  float si = floor(sp);
  float sf = fract(sp);
  float h2 = tHash(vec2(cu + si * 17.0, seed + 3.3));
  float h3 = tHash(vec2(cu - si * 13.0, seed + 5.1));
  float w = mix(hw.x, hw.y, h3);
  float room = max(W * 0.5 - w - abs(slant) * len * 0.5 - abs(bend) * len * 0.17, 0.0);
  float c = (cu + 0.5) * W + (h2 * 2.0 - 1.0) * room;
  c += slant * (sf - 0.5) * len * (h3 > 0.5 ? 1.0 : -1.0);
  c += bend * ((sf - 0.5) * (sf - 0.5) - 0.083) * len * (h0 - 0.5) * 2.0;  // a gentle arc
  float prof = pow(max(sin(3.14159 * sf), 0.0), 0.55) * (1.0 - 0.45 * sf);
  float hwid = w * prof * (0.86 + 0.14 * sin(su.x * 0.9 + h2 * 40.0));
  float d = abs(su.y - c);
  float on = step(1.0 - p, fract(h2 * 7.31 + h3 * 3.17));
  return vec2((1.0 - smoothstep(hwid - fwU, hwid + fwU, d)) * on, h3);
}

// one biome's (lit, shadow, highlight) albedo for this fragment. b = biome index 0..3.
void tBiomeAlb(int b, float groomed, float rockW, float vegW, float iceW, float slope,
               vec4 strokes, float rut, vec3 bandLit, vec3 bandShd, vec3 iceL, vec3 iceS,
               inout vec3 lit, inout vec3 shd, inout vec3 hi, float w) {
  int o = b * 18;
  vec3 gl = uTPal[o + 0];
  vec3 gs = uTPal[o + 1];
  vec3 gh = uTPal[o + 16];
  gl = mix(gl, uTPal[o + 2], groomed); gs = mix(gs, uTPal[o + 3], groomed);
  // steeper ground leans toward the sweep colour
  gl = mix(gl, uTPal[o + 4], slope * 0.6); gs = mix(gs, uTPal[o + 5], slope * 0.4);
  gh = mix(gh, uTPal[o + 4], slope * 0.6);
  // painted sweeps (mid tone, a few deeper), dark slashes, light carve / dry-brush lines
  // (the highlight band carries the same strokes, so they never vanish on sun-facing slopes)
  vec3 deep = mix(uTPal[o + 4], uTPal[o + 14], 0.4);
  gl = mix(gl, uTPal[o + 4], strokes.x * 0.9); gh = mix(gh, uTPal[o + 4], strokes.x * 0.9);
  gs = mix(gs, uTPal[o + 5], strokes.x * 0.5);
  gl = mix(gl, deep, strokes.y * 0.9); gh = mix(gh, deep, strokes.y * 0.9);
  gs = mix(gs, uTPal[o + 15], strokes.y * 0.4);
  gl = mix(gl, uTPal[o + 12], strokes.w * 0.85); gh = mix(gh, uTPal[o + 12], strokes.w * 0.85);
  gs = mix(gs, uTPal[o + 13], strokes.w * 0.6);
  float dk = max(strokes.z, rut * 0.85);
  gl = mix(gl, uTPal[o + 14], dk); gh = mix(gh, uTPal[o + 14], dk);
  gs = mix(gs, uTPal[o + 15], dk);
  vec3 rl = uTPal[o + 6];
  vec3 rs = uTPal[o + 7];
  if (b == 1) { rl = bandLit; rs = bandShd; }
  else { rl *= iceS.y; rs *= iceS.z; } // strata tone
  vec3 vl = uTPal[o + 8];
  gl = mix(gl, vl, vegW); gs = mix(gs, uTPal[o + 9], vegW); gh = mix(gh, vl * 1.2, vegW);
  gl = mix(gl, rl, rockW); gs = mix(gs, rs, rockW); gh = mix(gh, mix(rl, uTPal[o + 16], 0.45), rockW);
  // ice: per-facet tone; iceS.x = how far the facet faces the sky (cyan lit tops)
  vec3 il = mix(uTPal[o + 10] * iceL, vec3(0.2, 0.86, 1.0), iceS.x);
  gl = mix(gl, il, iceW);
  gs = mix(gs, mix(uTPal[o + 11], vec3(0.22, 0.2, 0.85), iceS.x * 0.5), iceW);
  gh = mix(gh, mix(il, vec3(0.55, 0.97, 1.0), 0.6), iceW);
  lit += gl * w;
  shd += gs * w;
  hi += gh * w;
}

float tSdBox(vec2 p, vec2 b) { vec2 d = abs(p) - b; return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0); }
// spray-paint tag shapes in a unit frame (x across, y forward / 'up'): 0 crown outline with drips,
// 1 sticker X with a white rim. Returns the signed distance-ish field (< 0 inside).
float tTag(vec2 p, float kind, float seed, float fw) {
  if (kind < 0.5) {
    // crown: band + three spikes, drawn as a thick sprayed outline
    float t = p.x + 1.0;
    float tri = abs(fract(t) - 0.5) * 2.0;           // 1 at the spikes, 0 between
    float top = -0.02 + 0.8 * tri;
    float body = max(max(abs(p.x) - 1.0, -0.62 - p.y), (p.y - top) * 0.62);
    float th = 0.1 + 0.025 * sin(p.x * 5.0 + seed);
    float sd = abs(body) - th;
    // spike balls
    for (int k = 0; k < 3; k++) {
      vec2 c = vec2(float(k) - 1.0, 0.86);
      sd = min(sd, length(p - c) - 0.13);
    }
    // drips running back from the band
    float dx = p.x * 3.0 + 0.5 + seed;
    float di = floor(dx);
    float dh = tHash(vec2(di, seed));
    float dl = 0.25 + 0.6 * dh;
    float dw = 0.05 * step(0.35, dh) * step(abs(p.x), 1.0);
    float dc = abs(fract(dx) - 0.5) / 3.0;
    float dy = -0.62 - p.y;
    if (dw > 0.0) {
      sd = min(sd, max(dc - dw, max(-dy, dy - dl)));
      sd = min(sd, length(vec2(dc, dy - dl)) - dw * 1.7);
    }
    return sd;
  }
  // sticker X: two crossed bars
  vec2 q = vec2(p.x + p.y, p.y - p.x) * 0.7071;
  return min(tSdBox(q, vec2(0.95, 0.22)), tSdBox(q, vec2(0.22, 0.95)));
}

// neon paint splats at lane splits and landings, crown tags and X stickers between the lanes
// (course positions, NextTerrain._splats). z < 0 marks a tag of size -z.
// returns rgb = colour, a = coverage
vec4 tSplats(vec2 su, float fw) {
  vec4 acc = vec4(0.0);
  for (int i = 0; i < 16; i++) {
    if (i >= uTSplatN) break;
    vec4 sp = uTSplat[i];
    vec2 d = vec2(su.x - sp.x, su.y - sp.y);
    d.x = mod(d.x + 1024.0, 2048.0) - 1024.0;
    float ci = floor(sp.w);
    float seed = fract(sp.w) * 61.0;
    float m;
    float ink = 0.0;
    if (sp.z < 0.0) {
      // tag: stretched 2.6x down the fall line so it reads upright from the chase camera
      float R = -sp.z;
      vec2 p = vec2(d.y, d.x / 2.6) / R;
      if (dot(p, p) > 4.0) continue;
      float kind = ci >= 5.0 ? 1.0 : 0.0;
      ci = mod(ci, 5.0);
      float tf = fw / R * 1.2;
      float sd = tTag(p, kind, seed, tf);
      // paint, a dark ink rim (crown) or a white sticker rim + ink (X)
      float rimW = kind > 0.5 ? 0.16 : 0.07;
      m = 1.0 - smoothstep(rimW - tf, rimW + tf, sd);
      ink = smoothstep(-tf, tf, sd);
      if (kind > 0.5) ink = mix(ink, 2.0, smoothstep(-tf, tf, sd - 0.09)); // 2 = ink outside white

    } else {
      d.x *= 0.55; // thrown down the fall line
      float R = sp.z;
      float r = length(d);
      if (r > R * 2.1) continue;
      float a = atan(d.y, d.x);
      float spike = pow(max(0.0, sin(a * 7.0 + seed * 3.1)), 10.0);
      float edge = R * (0.76 + 0.12 * sin(a * 5.0 + seed) + 0.07 * sin(a * 9.0 + seed * 2.3) + 0.05 * sin(a * 14.0 + seed * 1.7) + 0.3 * spike);
      m = 1.0 - smoothstep(edge - fw, edge + fw, r);
      // flung droplets: one small dot per angular sector (about half of them), stretched outward
      float sec = floor((a / 6.2831853 + 0.5) * 22.0);
      float hs = fract(sin(sec * 12.9898 + seed * 4.1) * 43758.5453);
      float ca = (sec + 0.5) / 22.0 * 6.2831853 - 3.14159265;
      vec2 dir = vec2(cos(ca), sin(ca));
      vec2 dq = d - dir * R * (1.02 + 0.55 * hs);
      dq = vec2(dot(dq, dir) * 0.6, dot(dq, vec2(-dir.y, dir.x)));
      float dr = R * (0.025 + 0.045 * fract(hs * 7.3)) * step(0.45, hs);
      m = max(m, 1.0 - smoothstep(dr - fw, dr + fw, length(dq)));
    }
    if (m > acc.a) {
      int k = int(ci);
      vec3 c = uTNeon[0];
      if (k == 1) c = uTNeon[1];
      else if (k == 2) c = uTNeon[2];
      else if (k == 3) c = uTNeon[3];
      else if (k == 4) c = uTNeon[4];
      if (ink > 0.0) {
        // crown: ink rim; X: white rim then ink
        vec3 rimC = ci >= 0.0 && ink <= 1.0 && sp.z < 0.0 && floor(sp.w) >= 5.0 ? vec3(1.0) : vec3(0.03, 0.01, 0.06);
        c = mix(c, rimC, min(ink, 1.0));
        c = mix(c, vec3(0.03, 0.01, 0.06), max(ink - 1.0, 0.0));
      }
      acc = vec4(c, m);
    }
  }
  return acc;
}
`,Qi=`
  vec3 tNw = normalize(vTNw);
  float tAU = abs(vSU.y);
  float tFwU = max(fwidth(vSU.y), 1e-4);
  float tFwS = max(fwidth(vSU.x), 1e-4);
  // groomed piste fades into the off-piste snow over a wide painted gradient (no stripe)
  float tGroomed = 1.0 - smoothstep(13.0, 20.0, tAU);
  float tSlope = 1.0 - smoothstep(0.6, 0.92, tNw.y);
  // vertex weights -> crisper colour blocks
  float tRockW = smoothstep(0.42, 0.58, vTCol.r);
  float tVegW = smoothstep(0.4, 0.56, vTCol.g) * (1.0 - tRockW);
  float tIceW = smoothstep(0.4, 0.56, vTCol.b);
  // the piste itself stays piste
  tRockW *= 1.0 - tGroomed;
  tVegW *= 1.0 - tGroomed;
  float tBare = (1.0 - tRockW) * (1.0 - tIceW) * (1.0 - tVegW);
  // brush noise for the band edges: long and streaky down the fall line
  float tBrush = (texture2D(uTNoise, vec2(vSU.y / 11.0, vSU.x / 80.0)).r - 0.5) * 2.4;

  // ---- painted brush strokes along the fall line, in track space: big mid-tone sweeps, a few
  // deeper ones, dark tapered slashes (fewer on the lane centre line), light carve lines
  vec4 tStr = vec4(0.0);
  float tRut = 0.0;
  float tRutHi = 0.0;
  {
    vec2 su = vec2(vSU.x, vSU.y + 1.3 * sin(vSU.x * 0.019 + 1.7) + 0.6 * sin(vSU.x * 0.047 + 0.4));
    float fade = 1.0 - smoothstep(0.25, 0.8, tFwU);
    tStr.x = tStroke(su, 8.0, vec2(16.0, 44.0), vec2(1.4, 3.4), 0.5, 0.03, 0.06, 1.0, tFwU).x * fade;
    tStr.y = tStroke(su + vec2(53.0, 3.5), 10.0, vec2(12.0, 30.0), vec2(0.9, 2.4), 0.26, 0.05, 0.06, 2.0, tFwU).x * fade;
    if (uTDot.z > 0.5) {
      float centre = mix(0.45, 1.0, smoothstep(2.5, 7.0, tAU));
      tStr.z = tStroke(su + vec2(17.0, 1.1), 4.2, vec2(6.0, 16.0), vec2(0.22, 0.55), 0.24, 0.1, 0.08, 3.0, tFwU).x
             * (1.0 - smoothstep(0.06, 0.2, tFwU)) * centre;
      tStr.w = tStroke(su + vec2(5.0, 0.2), 1.1, vec2(4.0, 14.0), vec2(0.05, 0.13) * (1.0 + 0.6 * vBio.y), 0.4 + 0.25 * vBio.y, 0.0, 0.1 * vBio.y, 4.0, tFwU).x
             * (1.0 - smoothstep(0.04, 0.12, tFwU));
      // canyon: tyre ruts wandering down the trail, each with a cream lip on one side
      if (vBio.y > 0.001) {
        float s = vSU.x;
        for (int k = 0; k < 4; k++) {
          float fk = float(k);
          float base = (fk - 1.5) * 3.4 + 0.4 * sin(fk * 2.1);
          float uc = base + 0.8 * sin(s * 0.021 + fk * 1.9) + 0.35 * sin(s * 0.067 + fk * 4.1);
          float on = smoothstep(-0.35, 0.05, sin(s * 0.013 + fk * 2.3) + 0.5 * sin(s * 0.041 + fk));
          float rw = 0.42 + 0.14 * sin(s * 0.05 + fk * 3.0);
          float dd = vSU.y - uc;
          tRut = max(tRut, (1.0 - smoothstep(rw - tFwU, rw + tFwU, abs(dd))) * on);
          tRutHi = max(tRutHi, (1.0 - smoothstep(0.09 - tFwU, 0.09 + tFwU, abs(dd - rw - 0.16))) * on);
        }
        float rf = (1.0 - smoothstep(0.08, 0.25, tFwU)) * (1.0 - smoothstep(10.0, 16.0, tAU)) * vBio.y;
        tRut *= rf;
        tRutHi *= rf;
      }
    }
    tStr *= tBare;
    tRut *= tBare;
    tRutHi *= tBare;
  }

  // ---- rock strata: broad world-height bands (canyon: rust / ochre / orange / plum; elsewhere
  // two tones of the biome rock), broken, tapered ink strokes along the band borders
  vec2 tSideUV = abs(tNw.y) > 0.75 ? vTWorld.xz : (abs(tNw.x) > abs(tNw.z) ? vTWorld.zy : vTWorld.xy);
  vec3 tBandL = vec3(1.0);
  vec3 tBandS = vec3(1.0);
  float tStrata = 1.0;
  float tInk = 0.0;
  if (tRockW > 0.01) {
    float H = mix(5.5, 7.5, vBio.y);
    float by = (vTWorld.y + 3.5 * sin(vTWorld.x * 0.011 + vTWorld.z * 0.007)) / H;
    float bi = floor(by);
    float bf = fract(by);
    float bw = max(fwidth(by), 1e-4);
    float h0 = tHash(vec2(bi, 3.1));
    float h1 = tHash(vec2(bi + 1.0, 3.1));
    float e = smoothstep(1.0 - bw, 1.0, bf);
    if (vBio.y > 0.001) {
      int i0 = int(floor(h0 * 3.999));
      int i1 = int(floor(h1 * 3.999));
      tBandL = mix(uTBands[i0 * 2], uTBands[i1 * 2], e);
      tBandS = mix(uTBands[i0 * 2 + 1], uTBands[i1 * 2 + 1], e);
    }
    tStrata = mix(h0 > 0.5 ? 1.0 : 0.82, h1 > 0.5 ? 1.0 : 0.82, e);
    float dB = min(bf, 1.0 - bf);
    // dashes along the face: 9-20 m long, ~60% drawn, tapered, each its own weight
    float hx = (tSideUV.x + tSideUV.y * 0.3) / mix(16.0, 11.0, vBio.y) + bi * 0.37;
    float di = floor(hx);
    float df = fract(hx);
    float dOn = step(mix(0.4, 0.25, vBio.y) + 0.5 * vBio.z, tHash(vec2(di, bi + 2.0)));
    float tp = smoothstep(0.0, 0.18, df) * smoothstep(1.0, 0.7, df);
    float wInk = (0.012 + 0.035 * tHash(vec2(di, bi + 5.0))) * tp * dOn;
    float inkB = 1.0 - smoothstep(wInk, wInk + bw * 1.5, dB);
    tInk = max(tInk, inkB * (1.0 - smoothstep(0.03, 0.1, bw)) * tRockW);
  }
  // ---- rock and ice: big hard facet planes (Voronoi), each its own tilt and tone; ice facets
  // carry cyan bevel highlights on some edges and thin ink on others
  vec3 tFacetN = vec3(0.0);
  vec3 tIceL = vec3(1.0);
  vec3 tIceS = vec3(0.0);
  float tIceHi = 0.0;
  float tFacW = max(tRockW, tIceW);
  if (tFacW > 0.01) {
    vec2 cell = mix(vec2(1.0 / 30.0, 1.0 / 36.0), vec2(1.0 / 24.0, 1.0 / 34.0), tIceW);
    vec2 vp = tSideUV * cell;
    float vfw = length(fwidth(vp));
    float far = smoothstep(0.08, 0.3, vfw); // facets resolve to flat colour far off
    vec3 vo = tVoronoi(vp, step(0.01, uTDot.w) * step(0.01, tIceW));
    float tone = floor(vo.y * 2.999) - 1.0; // -1, 0, 1
    tIceL = vec3(1.0 + tone * 0.2, 1.0 + tone * 0.14, 1.0) * (1.0 - far) + far;
    tFacetN = (vec3(vo.y, 0.3, vo.z) - vec3(0.5, 0.0, 0.5)) * 1.2 * tFacW * (1.0 - far);
    if (tIceW > 0.01) {
      float ew = 0.012 + 0.03 * vo.z;
      float edge = 1.0 - smoothstep(ew, ew + vfw * 1.2, vo.x);
      float hiOn = step(0.55, vo.y);
      tIceHi = edge * hiOn * (1.0 - far) * tIceW;
      tInk = max(tInk, edge * (1.0 - hiOn) * step(0.25, vo.z) * 0.85 * (1.0 - far) * tIceW);
      // vertical light streaks inside the crystal faces
      float sx = tSideUV.x / 7.0 + 0.25 * sin(tSideUV.y * 0.08 + vo.y * 6.0);
      float sfw = max(fwidth(sx), 1e-4);
      float sOn = step(0.62, tHash(vec2(floor(sx), floor(vo.z * 9.0))));
      float sd = abs(fract(sx) - 0.5);
      tIceHi = max(tIceHi, (1.0 - smoothstep(0.06 - sfw, 0.06 + sfw, sd)) * sOn * (1.0 - far) * tIceW * 0.8);
    }
  }
  vec3 tNf = normalize(tNw + tFacetN);
  // ice: electric blue, cyan on the faces turned up to the sky
  // (.y = the strata tone of non-canyon rock, lit / shadow)
  tIceS = vec3(smoothstep(0.5, 0.8, tNf.y), tStrata, 0.5 + 0.5 * tStrata);

  vec3 tLit = vec3(0.0);
  vec3 tShd = vec3(0.0);
  vec3 tHi = vec3(0.0);
  if (vBio.x > 0.001) tBiomeAlb(0, tGroomed, tRockW, tVegW, tIceW, tSlope, tStr, tRut, tBandL, tBandS, tIceL, tIceS, tLit, tShd, tHi, vBio.x);
  if (vBio.y > 0.001) tBiomeAlb(1, tGroomed, tRockW, tVegW, tIceW, tSlope, tStr, tRut, tBandL, tBandS, tIceL, tIceS, tLit, tShd, tHi, vBio.y);
  if (vBio.z > 0.001) tBiomeAlb(2, tGroomed, tRockW, tVegW, tIceW, tSlope, tStr, tRut, tBandL, tBandS, tIceL, tIceS, tLit, tShd, tHi, vBio.z);
  if (vBio.w > 0.001) tBiomeAlb(3, tGroomed, tRockW, tVegW, tIceW, tSlope, tStr, tRut, tBandL, tBandS, tIceL, tIceS, tLit, tShd, tHi, vBio.w);
  // ruts: cream lip on the lit side
  tLit = mix(tLit, tHi, tRutHi * 0.9);
  // ice bevel highlights
  tLit = mix(tLit, vec3(0.62, 1.0, 1.0), tIceHi);
  tHi = mix(tHi, vec3(0.8, 1.0, 1.0), tIceHi);
  tShd = mix(tShd, vec3(0.3, 0.42, 1.0), tIceHi * 0.7);
  // big soft tone patches (vertex-rate: no texture detail)
  float tTone = 0.975 + 0.05 * vTCol.a;
  tLit *= tTone;
  tShd *= tTone;
  // canyon pebbles: sparse, ink-outlined, a cream lit cap (off the lane centre)
  if (vBio.y > 0.001 && uTDot.z > 0.5 && tAU > 2.2) {
    vec2 pc = vSU.yx / vec2(2.3, 2.9);
    vec2 ip = floor(pc);
    vec2 fp = fract(pc);
    float ph = tHash(ip + 31.7);
    float pfw = max(tFwU / 2.3, tFwS / 2.9);
    if (ph > 0.8 && pfw < 0.06) {
      vec2 c = 0.3 + 0.4 * vec2(tHash(ip + 3.3), tHash(ip + 8.9));
      float r = 0.06 + 0.07 * tHash(ip + 5.5);
      vec2 d = (fp - c) * vec2(1.0, 0.75);
      float dl = length(d);
      float body = 1.0 - smoothstep(r - pfw, r + pfw, dl);
      float ink = body * smoothstep(r * 0.7 - pfw, r * 0.7 + pfw, dl);
      float cap = body * step(0.0, d.y + d.x * 0.3) * (1.0 - ink);
      float pw = body * vBio.y * tBare * (1.0 - smoothstep(0.03, 0.06, pfw));
      tLit = mix(tLit, mix(uTBands[2], tHi, cap), pw);
      tShd = mix(tShd, uTBands[7], pw);
      tHi = mix(tHi, mix(uTBands[2], tHi, cap), pw);
      tInk = max(tInk, ink * pw);
    }
  }
  // neon paint splats and tags on the track (gameplay lane colours)
  if (uTSplatN > 0 && tAU < 24.0) {
    vec4 spl = tSplats(vSU, max(tFwS * 0.55, tFwU) * 1.2);
    tLit = mix(tLit, spl.rgb, spl.a);
    tHi = mix(tHi, spl.rgb, spl.a);
    tShd = mix(tShd, spl.rgb * vec3(0.5, 0.42, 0.75), spl.a);
  }
  // in-shader ink (rock strata, ice facet edges, pebbles): near-black plum
  tInk *= uTDot.w;
  tLit = mix(tLit, vec3(0.012, 0.006, 0.02), tInk);
  tHi = mix(tHi, vec3(0.012, 0.006, 0.02), tInk);
  tShd = mix(tShd, vec3(0.008, 0.004, 0.016), tInk);
  float tVis = vTMat.z;
  float tAO = mix(vTMat.y, 1.0, tIceW * 0.6); // ice walls stay luminous in their creases
  float tHT = 1.0;
  float tLevel = 1.0;
  float tMidK = 1.0 - 0.4 * tIceW;
  vec2 tBandE = vec2(0.1, 0.17);
  diffuseColor.rgb = tLit;
`,$i=`
  if (vTMat.w > 0.002) {
    // the void below the chasm deck / down the Rift: a sea of painted cumulus in layers going down
    // into depth: pink lit tops, violet bodies, deep indigo gaps, a dark ink rim on each layer's edge
    float depthK = smoothstep(0.35, 1.0, vTMat.w);
    vec2 wp = vTWorld.xz + vec2(uTTime * 0.6, uTTime * 0.4);
    float big = texture2D(uTNoise, wp / 520.0).r;
    float bil = 1.0 - texture2D(uTNoise, wp / 170.0 + 0.37).a;   // round billows (worley)
    float bil2 = 1.0 - texture2D(uTNoise, wp / 75.0 + 0.71).a;
    float v = big * 0.55 + bil * 0.45 + bil2 * 0.18 - depthK * 0.35;
    float vfw = max(fwidth(v), 1e-3);
    float l1 = smoothstep(0.42 - vfw, 0.42 + vfw, v);          // cloud body
    float l2 = smoothstep(0.62 - vfw, 0.62 + vfw, v);          // lit cap
    float rim = (1.0 - smoothstep(0.0, vfw * 1.6, abs(v - 0.42))) * 0.8 + (1.0 - smoothstep(0.0, vfw * 1.2, abs(v - 0.62))) * 0.35;
    vec3 ab = mix(uTAbyssCol, uTAbyssHi, l1);
    ab = mix(ab, uTAbyssTop, l2);
    // halftone in the gaps and on the shaded bodies
    float dts = tDots(mix(0.18, 0.42, 1.0 - l1) * (1.0 - l2));
    ab = mix(ab, ab * vec3(0.55, 0.45, 0.85), dts * 0.8);
    ab = mix(ab, vec3(0.06, 0.02, 0.16), rim * (1.0 - smoothstep(0.02, 0.08, vfw)));
    ab = mix(ab, uTAbyssCol * 0.8, depthK * 0.35);
    gl_FragColor.rgb = mix(gl_FragColor.rgb, ab * tLevel * uTAbyssLevel, vTMat.w);
  }
`;function ea(e){return m(e=>{let t=new Ae(e);return t.userData.noRim=!0,t.userData.noToon=!0,t.userData.noHalftone=!0,t},e)}function ta(e){return new H(e)}var na={alpine:{ground:[`#f2f3ff`,`#6f6fe0`],groomed:[`#fafbff`,`#7578e6`],sweep:[`#a3a0e8`,`#5652cc`],rock:[`#7c84da`,`#3a2f9a`],veg:[`#3f63c2`,`#26216e`],ice:[`#5ab4ff`,`#5a3fd0`],streak:[`#b8b8f0`,`#5d5ccf`],slash:[`#2c2c9e`,`#1c1670`],hi:[`#ffffff`,`#ffffff`]},canyon:{ground:[`#f08a3c`,`#8f3270`],groomed:[`#f39242`,`#963a74`],sweep:[`#ffb45a`,`#7a2a62`],rock:[`#d74f19`,`#6e2258`],veg:[`#d99a3a`,`#7a2f66`],ice:[`#5ad0e8`,`#4a4ab8`],streak:[`#ffc988`,`#b0508a`],slash:[`#8a2010`,`#4c1450`],hi:[`#ffd9a0`,`#ffd9a0`]},chasm:{ground:[`#f2f4ff`,`#7466e8`],groomed:[`#eef6ff`,`#6f74ea`],sweep:[`#a2aaee`,`#5250cc`],rock:[`#4a6ae0`,`#3a2aa8`],veg:[`#4a6ae0`,`#2e2690`],ice:[`#2f7cff`,`#5b36d0`],streak:[`#b2c0f4`,`#5e58d8`],slash:[`#2a2aa8`,`#1a1470`],hi:[`#ffffff`,`#ffffff`]},sunset:{ground:[`#fbe8ee`,`#8c4fd8`],groomed:[`#fff0f0`,`#9656dc`],sweep:[`#d6a0dc`,`#7038c0`],rock:[`#f39a4a`,`#5a2a9e`],veg:[`#4a3f9a`,`#2c1a66`],ice:[`#c0d8ff`,`#7a5ae0`],streak:[`#e2aed6`,`#7c46cc`],slash:[`#4a1e8e`,`#2a0f5e`],hi:[`#fff6e8`,`#fff6e8`]}},ra=[[`#d4501c`,`#7a2258`],[`#f0a23a`,`#9a3f66`],[`#e8702a`,`#8a2a64`],[`#9a3d78`,`#4e1a5a`]],ia=[`#22e6ff`,`#ffd21f`,`#c6ff2e`,`#d74f19`,`#ff2e88`],aa={rail:0,kicker:1,rings:2,smash:3,pipe:4},oa=[`alpine`,`canyon`,`chasm`,`sunset`],sa=[`ground`,`groomed`,`sweep`,`rock`,`veg`,`ice`,`streak`,`slash`,`hi`],ca={uTNoise:null,uTTime:s.uTime,uTPal:{value:oa.flatMap(e=>sa.flatMap(t=>na[e][t].map(ta)))},uTBands:{value:ra.flatMap(e=>e.map(ta))},uTAbyssCol:{value:ta(`#3a1f96`)},uTAbyssHi:{value:ta(`#9a4fe0`)},uTAbyssTop:{value:ta(`#ff8fd0`)},uTAbyssLevel:{value:.9},uTHazeB:{value:new V(.85,.4,.9,.85)},uTSplat:{value:Array.from({length:16},()=>new V)},uTSplatN:{value:0},uTNeon:{value:ia.map(ta)},...Ki};function la({name:e=`terrain`}={}){ca.uTNoise||={value:Gi()};let t=ea({roughness:1,metalness:0});t.name=e,t.userData.family=`Terrain`;let n={...ca,uTSink:{value:new W(1e9,-1e9)}};return t.userData.terrainUniforms=n,A(t,`terrain`,e=>{Object.assign(e.uniforms,n),e.vertexShader=e.vertexShader.replace(`#include <common>`,`#include <common>
`+Yi).replace(`#include <begin_vertex>`,`#include <begin_vertex>
`+Xi).replace(`#include <fog_vertex>`,`#include <fog_vertex>
vApWorldPos = cameraPosition + (vApWorldPos - cameraPosition) * dot(vBio, uTHazeB);`),e.fragmentShader=e.fragmentShader.replace(`#include <common>`,`#include <common>
uniform float uTAbyssLevel;
`+qi+Zi).replace(`#include <color_fragment>`,`#include <color_fragment>
`+Qi).replace(`#include <normal_fragment_maps>`,`#include <normal_fragment_maps>
normal = normalize((viewMatrix * vec4(tNf, 0.0)).xyz);`).replace(`#include <lights_fragment_end>`,`#include <lights_fragment_end>
`+Ji).replace(`#include <opaque_fragment>`,`#include <opaque_fragment>
`+$i)}),t}var ua=[`alpine`,`canyon`,`chasm`,`sunset`],da=2200,fa={alpine:420,canyon:260,chasm:420,sunset:420},pa=`
attribute vec4 aVA;
attribute vec4 aVB;
uniform float uVHaze;
varying vec4 vVA;
varying vec4 vVB;
varying vec3 vVLocal;
`,ma=`
  vVA = aVA;
  vVB = aVB;
  vVLocal = position;
`,ha=`
uniform vec3 uVLit[5];
uniform vec3 uVShd[5];
uniform vec3 uVBands[8];
uniform float uVKind;
uniform vec3 uVLayer;
uniform float uVLowAmt;
uniform float uVVeil;
uniform float uVInk;
varying vec4 vVA;
varying vec4 vVB;
varying vec3 vVLocal;
float vHash(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
`,ga=`
  // firmer material edges than a soft vertex blend (a fully hard step on per-vertex values
  // draws grid teeth on the coarse polar mesh); water and snow lines inked
  vec4 vM = vec4(vVA.x, vVA.y, vVA.z, vVB.x);
  vec4 vMw = max(fwidth(vM), vec4(0.06));
  vec4 vMs = smoothstep(0.5 - vMw, 0.5 + vMw, vM);
  float vSnow = vMs.x;
  float vRock = vMs.y;
  float vVeg = vMs.z;
  float vWater = vMs.w;
  vec4 vMi = 1.0 - smoothstep(vec4(0.0), max(fwidth(vM), vec4(1e-3)) * 1.6, abs(vM - 0.5));
  float vEdgeInk = max(vMi.w, vMi.x * 0.5) * uVInk * 0.8;
  vec3 tLit = uVLit[0];
  vec3 tShd = uVShd[0];
  vec3 rl = uVLit[1];
  vec3 rs = uVShd[1];
  if (uVKind > 0.5 && uVKind < 1.5) {
    // canyon: broad horizontal rock bands (the same four colours as the near canyon walls)
    float by = vVLocal.y / 42.0;
    float bw = max(fwidth(by), 1e-4);
    float bi = floor(by);
    float e = smoothstep(1.0 - bw, 1.0, fract(by));
    int i0 = int(floor(vHash(bi + 3.1) * 3.999));
    int i1 = int(floor(vHash(bi + 4.1) * 3.999));
    rl = mix(uVBands[i0 * 2], uVBands[i1 * 2], e);
    rs = mix(uVBands[i0 * 2 + 1], uVBands[i1 * 2 + 1], e);
  }
  tLit = mix(tLit, uVLit[4], vVeg);  tShd = mix(tShd, uVShd[4], vVeg);
  tLit = mix(tLit, rl, vRock);       tShd = mix(tShd, rs, vRock);
  tLit = mix(tLit, uVLit[2], vSnow); tShd = mix(tShd, uVShd[2], vSnow);
  tLit = mix(tLit, uVLit[3], vWater); tShd = mix(tShd, uVShd[3], vWater);
  // one tone per big facet
  float vTone = 0.95 + 0.1 * vVB.z;
  tLit *= vTone;
  tShd *= vTone;
  // crease ink: where the surface turns fast per metre (ridges, mesa rims, facet aretes);
  // the post ink fades out long before the vista, so the far ranges ink themselves
  {
    float vCurv = length(fwidth(normalize(vNormal))) / max(length(fwidth(vVLocal)), 1e-3);
    float vInk = max(smoothstep(0.018, 0.04, vCurv) * uVInk, vEdgeInk);
    tLit = mix(tLit, vec3(0.03, 0.015, 0.06), vInk);
    tShd = mix(tShd, vec3(0.02, 0.01, 0.05), vInk);
  }
  float tVis = vVB.w;
  float tAO = vVA.w;
  float tLevel = 1.0;
  float tHT = 1.0;
  vec3 tHi = mix(tLit * 1.1, uVLit[2] * 1.06, vSnow);
  float tMidK = 0.8;
  float tBrush = 0.0;
  vec2 tBandE = vec2(0.14, 0.26);
  diffuseColor.rgb = tLit;
`,_a=`
  {
    // depth layers: a flat step of sky-coloured haze per layer (near hills / middle / back range),
    // and low valleys sinking into it; the aerial fog still adds its own distance fade on top
    vec3 vDir = normalize(vVLocal);
    vec3 vHz = apexSkyBase(vDir);
    float lay = vVB.y;
    // (interpolated, not thresholded: a hard step on a per-vertex value draws grid teeth)
    float amt = lay < 0.5 ? mix(uVLayer.x, uVLayer.y, lay * 2.0) : mix(uVLayer.y, uVLayer.z, lay * 2.0 - 1.0);
    float low = (1.0 - smoothstep(-330.0, -150.0, vVLocal.y)) * uVLowAmt;
    gl_FragColor.rgb = mix(gl_FragColor.rgb, vHz, clamp(max(amt, low), 0.0, 1.0));
    // WS11 weather front: the whole range fades into the horizon haze while it is swapped (the
    // same horizontal-direction sky colour the dome's front veil uses, so a fully veiled range
    // has no silhouette against the veiled sky behind it)
    if (uVVeil > 0.0) {
      vec3 vHz0 = apexSkyBase(normalize(vec3(vDir.x, 0.0, vDir.z) + vec3(1e-4, 0.0, 0.0)));
      gl_FragColor.rgb = mix(gl_FragColor.rgb, vHz0, uVVeil);
    }
  }
`,va={alpine:{kind:0,haze:.3,layer:[.03,.12,.24],lowAmt:.35,ground:[`#3a56c0`,`#22207a`],rock:[`#5560cc`,`#2a2490`],snow:[`#fff3d6`,`#6a6ade`],water:[`#7ad8ff`,`#4a52c8`],veg:[`#3550b8`,`#201c70`]},canyon:{kind:1,haze:.035,layer:[0,.03,.08],lowAmt:0,ground:[`#f09048`,`#8a3070`],rock:[`#d74f19`,`#6e2258`],snow:[`#f6e4c8`,`#a05a9c`],water:[`#2ad0e0`,`#2a60c0`],veg:[`#d99a3a`,`#7a2f66`]},chasm:{kind:2,haze:.35,layer:[.04,.16,.3],lowAmt:.75,ground:[`#d8f0ff`,`#5a4ad8`],rock:[`#3d8bff`,`#4a2ac0`],snow:[`#f2f6ff`,`#6a5ae6`],water:[`#d8f0ff`,`#5a4ad8`],veg:[`#3d8bff`,`#4a2ac0`]},sunset:{kind:3,haze:.28,layer:[.03,.1,.22],lowAmt:.4,ground:[`#6a3ab0`,`#2c1a6a`],rock:[`#f59a48`,`#4e2486`],snow:[`#ffd49a`,`#8a48d8`],water:[`#f0c0e0`,`#8a5ae0`],veg:[`#4a3590`,`#2a1866`]}},ya=[`ground`,`rock`,`snow`,`water`,`veg`],ba=24;function*xa(e,t){let n=new DataView(e);if(String.fromCharCode(n.getUint8(0),n.getUint8(1),n.getUint8(2),n.getUint8(3))!==`VST2`)throw Error(`bad vista file`);let r=n.getUint32(4,!0),i=n.getUint32(8,!0),a=n.getFloat32(12,!0),o=n.getFloat32(16,!0),s=n.getFloat32(20,!0),c=n.getFloat32(24,!0),l=n.getFloat32(28,!0),u=r*i,d=32,f=new Uint16Array(e,d,u);d+=u*2;let p=new Int8Array(e,d,u*4);d+=u*4;let m=new Uint8Array(e,d,u*4);d+=u*4;let h=new Uint8Array(e,d,u*4),g=new Float32Array(u*3),_=new Float32Array(u*3),v=new Uint32Array(r*(i-1)*6),y=new Float32Array(i);for(let e=0;e<i;e++)y[e]=a*(o/a)**(e/(i-1));let b=0;for(let e=0;e<r;e++){let n=e/r,a=Math.PI*(2*n-1),o=a-s*Math.sin(a),u=Math.sin(o),d=Math.cos(o),m=(e+1)%r;for(let n=0;n<i;n++){let r=e*i+n;g[r*3]=u*y[n],g[r*3+1]=c+f[r]*l-t,g[r*3+2]=-d*y[n];let a=p[r*4]/127,o=p[r*4+1]/127,s=p[r*4+2]/127,h=1/Math.hypot(a,o,s);if(_[r*3]=a*h,_[r*3+1]=o*h,_[r*3+2]=s*h,n<i-1){let e=r,t=m*i+n;v[b++]=e,v[b++]=t,v[b++]=e+1,v[b++]=t,v[b++]=t+1,v[b++]=e+1}}e%ba===23&&(yield)}let x=new he;return x.setAttribute(`position`,new G(g,3)),x.setAttribute(`normal`,new G(_,3)),x.setAttribute(`aVA`,new G(new Uint8Array(m),4,!0)),x.setAttribute(`aVB`,new G(new Uint8Array(h),4,!0)),x.setIndex(new G(v,1)),x.boundingSphere=new le(new U,o+3e3),x}function Sa(e){let t=va[e],n=ea({roughness:1,metalness:0});n.name=`vista-${e}`,n.userData.family=`Vista`;let r=e=>new H(e),i={uVLit:{value:ya.map(e=>r(t[e][0]))},uVShd:{value:ya.map(e=>r(t[e][1]))},uVBands:{value:ra.flatMap(e=>e.map(r))},uVHaze:{value:t.haze},uVKind:{value:t.kind},uVLayer:{value:new U(...t.layer)},uVLowAmt:{value:t.lowAmt},uVVeil:{value:0},uVInk:{value:.85}};return n.userData.vistaUniforms=i,A(n,`vista`,e=>{Object.assign(e.uniforms,i,Ki),e.vertexShader=e.vertexShader.replace(`#include <common>`,`#include <common>
`+pa).replace(`#include <begin_vertex>`,`#include <begin_vertex>
`+ma).replace(`#include <fog_vertex>`,`#include <fog_vertex>
vApWorldPos = cameraPosition + (vApWorldPos - cameraPosition) * uVHaze;`),e.fragmentShader=e.fragmentShader.replace(`#include <common>`,`#include <common>
`+qi+ha).replace(`#include <color_fragment>`,`#include <color_fragment>
`+ga).replace(`#include <lights_fragment_end>`,`#include <lights_fragment_end>
`+Ji).replace(`#include <opaque_fragment>`,`#include <opaque_fragment>
`+_a)}),n}var Ca=class{constructor(e,t){this.ctx=e,this.group=new ce,this.group.name=`terrain:vista`,this.group.userData.budget=`vista`,t.add(this.group),this.meshes={},x(e=>this._load(e))}_load(e){return!ua.includes(e)||this.meshes[e]!==void 0?null:(this.meshes[e]=null,y(fetch(p(`assets/env/${e}/vista.bin`)).then(t=>t.ok?t.arrayBuffer():Promise.reject(Error(`vista ${e}: ${t.status}`))).then(t=>S(`vista:${e}`,xa(t,fa[e]))).then(t=>{let n=Sa(e),r=new ke(t,n);r.name=`vista:${e}`,r.frustumCulled=!1,r.castShadow=!1,r.receiveShadow=!1,r.visible=!1,r.renderOrder=1,this.meshes[e]=r,this.group.add(r)})))}frame(e){let t=e.transition;if(!t)return;let n=e.cameraPos;this.group.position.set(n.x,n.y,n.z);let r=t.farVis,i=t.params.vistaSink||0;for(let e of ua){let n=this.meshes[e];if(!n)continue;let a=e===t.farId&&r>.002;if(n.visible=a,!a)continue;n.material.userData.vistaUniforms.uVVeil.value=1-r;let o=r*r*(3-2*r);n.position.y=-(1-o)*da*i}}},wa=Le*Fe.length,Ta=`
attribute vec2 aW; // x: across (-1..1), y: along (m)
varying vec2 vW;
varying vec3 vWWorld;
`,Ea=`
  vW = aW;
  vWWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;
`,Da=`
uniform sampler2D uWNoise;
uniform float uWTime;
uniform float uWSpeed;
uniform vec3 uWDeep;
uniform vec3 uWShallow;
uniform vec3 uWShade;
varying vec2 vW;
varying vec3 vWWorld;
`,Oa=`
  float wt = uWTime * uWSpeed;
  float across = abs(vW.x);
  float fw = max(fwidth(across), 1e-3);
  // painted streaks drifting downstream (low frequency, crisp edges)
  float st = texture2D(uWNoise, vec2(vW.x * 0.35, vW.y * 0.012 - wt * 0.02)).r;
  float streak = smoothstep(0.62, 0.66, st) * (1.0 - smoothstep(0.55, 0.75, across));
  vec3 tLit = mix(uWDeep, uWShallow, smoothstep(0.5 - fw, 0.5 + fw, across));
  tLit = mix(tLit, uWShallow * 1.15, streak * 0.8);
  float foam = smoothstep(0.86 - fw, 0.86 + fw, across);
  tLit = mix(tLit, vec3(0.86, 0.84, 0.8), foam);
  vec3 tShd = mix(uWShade, tLit * 0.6, 0.35);
  float tVis = 1.0;
  float tAO = 1.0;
  float tLevel = 1.0;
  float tHT = 0.6;
  vec3 tHi = tLit;
  float tMidK = 0.0;
  float tBrush = 0.0;
  vec2 tBandE = vec2(0.1, 0.2);
  diffuseColor.rgb = tLit;
`;function ka(e){let t=ea({roughness:1,metalness:0});t.name=`water`,t.userData.family=`Water`;let n={uWNoise:{value:Gi()},uWTime:s.uTime,uWSpeed:{value:e.speed},uWDeep:{value:new H(e.deep)},uWShallow:{value:new H(e.shallow)},uWShade:{value:new H(e.shade)}};return A(t,`water`,e=>{Object.assign(e.uniforms,n,Ki),e.vertexShader=e.vertexShader.replace(`#include <common>`,`#include <common>
`+Ta).replace(`#include <begin_vertex>`,`#include <begin_vertex>
`+Ea),e.fragmentShader=e.fragmentShader.replace(`#include <common>`,`#include <common>
`+qi+Da).replace(`#include <color_fragment>`,`#include <color_fragment>
`+Oa).replace(`#include <lights_fragment_end>`,`#include <lights_fragment_end>
`+Ji)}),t}var Aa=class{constructor(e,{name:t,biome:n,ds:r,cols:i,mat:a,path:o}){this.biomeIdx=Fe.indexOf(n),this.ds=r,this.cols=i,this.path=o,this.rows=Math.round(Le/r)+1;let s=this.rows*i,c=new he;c.setAttribute(`position`,new G(new Float32Array(s*3),3)),c.setAttribute(`normal`,new G(new Float32Array(s*3),3)),c.setAttribute(`aW`,new G(new Float32Array(s*2),2));let l=[];for(let e=0;e<this.rows-1;e++)for(let t=0;t<i-1;t++){let n=e*i+t;l.push(n,n+1,n+i+1,n,n+i+1,n+i)}c.setIndex(l),c.boundingSphere=new le(new U,1e7),this.mesh=new ke(c,a),this.mesh.name=t,this.mesh.frustumCulled=!1,this.mesh.castShadow=!1,this.mesh.receiveShadow=!0,this.mesh.matrixAutoUpdate=!1,this.mesh.visible=!1,this.mesh.userData.budget=`terrainShell`,e.add(this.mesh),this.instance=NaN,this.tmp=new Float64Array(3)}reset(){this.instance=NaN,this.mesh.visible=!1}update(e,t,n){let r=NaN,i=Math.floor((n-100)/wa);for(let e=i;e<=i+1&&Number.isNaN(r);e++){let t=e*wa+this.biomeIdx*Le;t+Le>n-100&&t<n+1200&&t>=0&&(r=t)}if(Number.isNaN(r)){this.mesh.visible=!1;return}if(this.mesh.visible=!0,r===this.instance)return;this.instance=r;let a=this.mesh.geometry.attributes,o=a.position.array,s=a.aW.array,c=a.normal.array,l=this.tmp;for(let n=0;n<this.rows;n++){let i=r+n*this.ds;this.path(t,i,l);let a=e.centerX(i);for(let e=0;e<this.cols;e++){let t=e/(this.cols-1)*2-1,u=n*this.cols+e;o[u*3]=a+l[0]+t*l[1],o[u*3+1]=l[2],o[u*3+2]=-i,c[u*3]=0,c[u*3+1]=1,c[u*3+2]=0,s[u*2]=t,s[u*2+1]=i-r}}a.position.needsUpdate=!0,a.normal.needsUpdate=!0,a.aW.needsUpdate=!0}},ja=class{constructor(e,t){this.ctx=e,this.group=new ce,this.group.name=`terrain:water`,this.group.userData.budget=`terrainShell`,t.add(this.group),this.t=null,this.hm=null,this.river=new Aa(this.group,{name:`water:river`,biome:`canyon`,ds:6,cols:6,mat:ka({speed:1,deep:`#2a9fb4`,shallow:`#62d2d2`,shade:`#3363d7`}),path:(e,t,n)=>{let r=e.riverD(t),i=Ne+r,a=e.heightAt(t,i);n[0]=i,n[1]=13,n[2]=a+2.3-40*K(770,805,e.localS(t))}}),this.stream=new Aa(this.group,{name:`water:stream`,biome:`alpine`,ds:3,cols:4,mat:ka({speed:1.6,deep:`#3aa8c8`,shallow:`#7cdce0`,shade:`#3363d7`}),path:(e,t,n)=>{let r=e.streamD(t),i=-(Ne+r);n[0]=i,n[1]=2.4,n[2]=e.heightAt(t,i)+1.1-20*K(770,800,e.localS(t))}})}setTerrain(e,t){this.t=e,this.hm=t,this.river.reset(),this.stream.reset()}update(e){this.hm&&(this.river.update(this.t,this.hm,e),this.stream.update(this.t,this.hm,e))}},Ma=Le*Fe.length,Na=[[125,315],[505,695]],Pa=[[8,27,.8,0],[20,28,.85,.4],[34,30,.9,.75],[70,34,.98,1]],Fa=5,Ia=9,La=`
attribute vec4 aAb; // x: across (-1..1), y: along the gap (0..1), z: tone, w: opacity
varying vec4 vAb;
varying vec3 vAbW;
`,Ra=`
  vAb = aAb;
  vAbW = (modelMatrix * vec4(transformed, 1.0)).xyz;
`,za=`
uniform sampler2D uAbNoise;
uniform float uAbTime;
uniform vec3 uAbTop;
uniform vec3 uAbMid;
uniform vec3 uAbDeep;
uniform vec3 uAbSunCol;
uniform float uAbLevel;
varying vec4 vAb;
varying vec3 vAbW;
`,Ba=`
  {
    // a sea of painted cumulus: crisp billow edges with a dark ink rim, a pink lit cap on each
    // billow (upper layers), violet bodies with a halftone dot screen, deep indigo further down
    float tone = vAb.z;
    vec2 q = vAbW.xz + vec2(tone * 37.0, tone * 113.0);
    vec2 drift = vec2(uAbTime * 0.25, -uAbTime * 0.4) * (1.0 - 0.5 * tone);
    float b1 = texture2D(uAbNoise, (q + drift) / 140.0).r;                // large heaps
    float b2 = texture2D(uAbNoise, (q - drift * 0.6) / 220.0).a;          // worley: round billows
    float b3 = texture2D(uAbNoise, (q + drift * 0.3) / 70.0).a;           // small lobes on the rims
    float dens = b1 * 0.75 + (1.0 - b2) * 0.55 + (1.0 - b3) * 0.12 - 0.5;
    float fw = max(fwidth(dens), 1e-3);
    float c0 = mix(0.36, 0.05, tone);
    float cov = smoothstep(c0 - fw, c0 + fw, dens);
    // soft against the walls and at the gap ends
    float edge = (1.0 - smoothstep(0.55, 1.0, abs(vAb.x))) * smoothstep(0.0, 0.12, vAb.y) * smoothstep(1.0, 0.88, vAb.y);
    float a = cov * edge * vAb.w;
    float lit = smoothstep(c0 + 0.18 - fw, c0 + 0.18 + fw, dens) * (1.0 - tone);
    vec3 c = mix(uAbMid, uAbTop, lit);
    c = mix(c, uAbDeep, tone * 0.8);
    // halftone dots on the shaded bodies (not on the lit caps)
    vec2 hp = gl_FragCoord.xy / 6.5;
    hp = vec2(hp.x + hp.y, hp.y - hp.x) * 0.70710678;
    float hd = length(fract(hp) - 0.5);
    float hr = 0.32 * (1.0 - lit) * (0.6 + 0.4 * tone);
    c = mix(c, c * vec3(0.55, 0.42, 0.8), (1.0 - smoothstep(hr - 0.1, hr + 0.1, hd)) * 0.8);
    // ink rim just inside each billow edge (thinning with depth)
    float rim = 1.0 - smoothstep(0.0, fw * (2.2 - tone), dens - c0);
    c = mix(c, vec3(0.08, 0.02, 0.2), rim * 0.85 * (1.0 - 0.5 * tone));
    diffuseColor = vec4(c * uAbLevel, a);
  }
`;function Va(){let e=m(`basic`,{transparent:!0,depthWrite:!1,side:2});e.name=`abyss-clouds`,e.userData.family=`Cloud`;let t={uAbNoise:{value:Gi()},uAbTime:s.uTime,uAbTop:{value:new H(`#ffa6dc`)},uAbMid:{value:new H(`#a45ae2`)},uAbDeep:{value:new H(`#4a2aa8`)},uAbSunCol:s.uSunColor,uAbLevel:{value:1.1}};return A(e,`abyss`,e=>{Object.assign(e.uniforms,t),e.vertexShader=e.vertexShader.replace(`#include <common>`,`#include <common>
`+La).replace(`#include <begin_vertex>`,`#include <begin_vertex>
`+Ra),e.fragmentShader=e.fragmentShader.replace(`#include <common>`,`#include <common>
`+za).replace(`#include <color_fragment>`,`#include <color_fragment>
`+Ba)}),e}var Ha=class{constructor(e){this.biomeIdx=Fe.indexOf(`chasm`);let t=Na.map(([e,t])=>Math.round((t-e)/Fa)+1);this.rowsPer=t;let n=0;for(let e of t)n+=e*Ia*Pa.length;let r=new he;r.setAttribute(`position`,new G(new Float32Array(n*3),3)),r.setAttribute(`aAb`,new G(new Float32Array(n*4),4));let i=[],a=0;for(let e=0;e<Na.length;e++){for(let n=Pa.length-1;n>=0;n--){let r=t[e],o=a+n*r*Ia;for(let e=0;e<r-1;e++)for(let t=0;t<8;t++){let n=o+e*Ia+t;i.push(n,n+Ia,n+1,n+1,n+Ia,n+Ia+1)}}a+=Pa.length*t[e]*Ia}r.setIndex(i),r.boundingSphere=new le(new U,1e7),this.mesh=new ke(r,Va()),this.mesh.name=`terrain:abyssClouds`,this.mesh.frustumCulled=!1,this.mesh.castShadow=!1,this.mesh.receiveShadow=!1,this.mesh.matrixAutoUpdate=!1,this.mesh.visible=!1,this.mesh.renderOrder=2,this.mesh.userData.budget=`terrainShell`,e.add(this.mesh),this.instance=NaN}reset(){this.instance=NaN,this.mesh.visible=!1}update(e,t){if(typeof e.riftAt==`function`){this.mesh.visible=!1;return}let n=NaN,r=Math.floor((t-400)/Ma);for(let e=r;e<=r+1&&Number.isNaN(n);e++){let r=e*Ma+this.biomeIdx*Le;r+700>t-50&&r+120<t+1300&&r>=0&&(n=r)}if(Number.isNaN(n)){this.mesh.visible=!1;return}if(this.mesh.visible=!0,n===this.instance)return;this.instance=n;let i=this.mesh.geometry.attributes.position.array,a=this.mesh.geometry.attributes.aAb.array,o=0;for(let t=0;t<Na.length;t++){let[r,s]=Na[t],c=this.rowsPer[t];for(let t=0;t<Pa.length;t++){let[l,u,d,f]=Pa[t];for(let t=0;t<c;t++){let p=r+(s-r)*t/(c-1),m=n+p,h=e.centerX(m),g=e.baseY(m)-l;for(let e=0;e<Ia;e++){let t=e/8*2-1,n=l<40?Math.min(u,Ne+9):u;i[o*3]=h+t*n,i[o*3+1]=g,i[o*3+2]=-m,a[o*4]=t,a[o*4+1]=(p-r)/(s-r),a[o*4+2]=f,a[o*4+3]=d,o++}}}}this.mesh.geometry.attributes.position.needsUpdate=!0,this.mesh.geometry.attributes.aAb.needsUpdate=!0}},Ua=32,Wa=96,Ga=64,Ka=360,qa=96,Ja=1150,Ya=1.5,Xa=5,Za=32,Qa=16,$a=60,eo=420,to=[];for(let e=0;e<40;e++)to.push({s:0,u:0,r:0,w:0,d:0});var no=new W,ro=0,io=0;function ao(e,t,n,r,i){if(ro>=to.length)return;let a=e-io;if(a<-60||a>eo)return;let o=to[ro++];o.s=e,o.u=t,o.r=n,o.w=r+(i*.6180339887%1*.98+.01),o.d=a<0?-a*3:a}var oo=160,so=class{constructor(e){this.ctx=e,this.root=new ce,this.root.name=`next:terrain`,this.root.userData.budget=`terrainShell`,e.scene.add(this.root),this.terrain=null,this.hm=null,this.matNear=la({name:`terrain-near`}),this.matFar=la({name:`terrain-far`}),this.trackB=new Bi({cols:Ci,chunkLen:Ua,ds:1,margin:1,macroAO:!1,march:ji,warp:[[-20,20]]}),this.nearB=this._nearBuilder(this._shellDs()),this.farB=new Bi({cols:Ti,chunkLen:Wa,ds:8,margin:1,warp:[[-60,60]]});let t=Math.ceil(424/Ua)+2,n=Math.ceil(1246/Wa)+2;this.track=new Vi({name:`terrain:track`,builder:this.trackB,slots:t,material:this.matNear,budget:`track`}),this.nearSlots=t,this.near=this._nearRing(),this.far=new Vi({name:`terrain:shellFar`,builder:this.farB,slots:n,material:this.matFar,budget:`terrainShell`}),this.track.mesh.renderOrder=-2,this.near.mesh.renderOrder=-1,this.root.add(this.track.mesh,this.near.mesh,this.far.mesh),this.vista=new Ca(e,this.root),this.water=new ja(e,this.root),this.abyss=new Ha(this.root),this.nearJob={c:0,stage:-1},this.farJob={c:0,active:!1},this.s=0}_shellDs(){let e=this.ctx.tier;return e&&e.shellNearDs||2}_nearBuilder(e){return new Bi({cols:wi,chunkLen:Ua,ds:e,margin:2,trackMaskOn:!1,warp:[[-60,-20],[20,60]]})}_nearRing(){return new Vi({name:`terrain:shellNear`,builder:this.nearB,slots:this.nearSlots,holeAfter:wi.hole-1,material:this.matNear,budget:`terrainShell`})}_syncTier(){let e=this._shellDs();if(e===this.nearB.ds)return;let t=this.near.mesh;this.nearB=this._nearBuilder(e),this.near=this._nearRing(),this.near.mesh.renderOrder=t.renderOrder,this.root.remove(t),t.geometry.dispose(),this.root.add(this.near.mesh),this.nearJob.stage===1&&(this.nearJob.stage=-1)}setTerrain(e){this.terrain===e&&this.hm&&this.hm.seedKey===e.seed||(this.terrain=e,this.hm=new Pe(e),this.hm.seedKey=e.seed,this.track.clear(),this.near.clear(),this.far.clear(),this.nearJob.stage=-1,this.farJob.active=!1,this.water.setTerrain(e,this.hm),this.abyss.reset())}heightAt(e,t){return this.hm?this.hm.heightAt(e,t):this.terrain?this.terrain.groundY(e,t):0}_pickJob(e){let t=1/0,n=0,r=0,i=Math.floor((e-Ga)/Ua),a=Math.floor((e+Ka)/Ua);for(let o=Math.max(0,i);o<=a;o++){if(this.track.has(o)&&this.near.has(o))continue;let i=Math.abs(o*Ua+Ua*.5-e);i<t&&(t=i,n=1,r=o)}let o=Math.floor((e-qa)/Wa),s=Math.floor((e+Ja)/Wa);for(let i=Math.max(0,o);i<=s;i++){if(this.far.has(i))continue;let a=Math.max(0,i*Wa-e)+120;a<t&&(t=a,n=2,r=i)}return n===1?(this.nearJob.c=r,this.nearJob.stage=0,this.trackB.start(this.hm,r),!0):n===2&&(this.farJob.c=r,this.farJob.active=!0,this.farB.start(this.hm,r),!0)}_work(e,t){let n=performance.now();for(;!(this.nearJob.stage<0&&!this.farJob.active&&!this._pickJob(e));){if(this.nearJob.stage===0)this.trackB.step()&&(this.nearJob.stage=1,this.nearB.start(this.hm,this.nearJob.c));else if(this.nearJob.stage===1){if(this.nearB.step()){let t=this.nearJob.c,n=Math.floor((e-Ga)/Ua),r=Math.floor((e+Ka)/Ua);t>=n-1&&t<=r+1&&(this.track.commit(t),this.near.commit(t)),this.nearJob.stage=-1}}else if(this.farJob.active&&this.farB.step()){let t=this.farJob.c,n=Math.floor((e-qa)/Wa),r=Math.floor((e+Ja)/Wa);t>=n-1&&t<=r+1&&this.far.commit(t),this.farJob.active=!1}if(performance.now()-n>t)break}}_updateSink(e){let t=Math.floor(e/Ua),n=this.matFar.userData.terrainUniforms.uTSink.value;if(!(this.track.has(t)&&this.near.has(t))){n.set(1e9,-1e9);return}let r=t,i=t;for(;this.track.has(r-1)&&this.near.has(r-1);)r--;for(;this.track.has(i+1)&&this.near.has(i+1);)i++;n.set(r*Ua,(i+1)*Ua)}update(e){this.terrain&&this.terrain===e.terrain||this.setTerrain(e.terrain),this._syncTier(),this.s=e.s,this._work(e.s,this.readyAround(e.s)?Ya:Xa),this._updateSink(e.s),this.water.update(e.s),this.abyss.update(this.terrain,e.s),this._splats(e)}_splats(e){let t=ca,n=e.course&&e.course.forks;ro=0;let r=io=e.s;if(n)for(let e=0;e<n.length;e++){let t=n[e];if(t.sEnd<r-$a||t.s>r+eo)continue;let i=t.lanes||[];i[0]&&i[1]&&ao(t.s-5,(i[0].u+i[1].u)*.5,-1.1,[4,1,0][t.id%3],t.id*3+7),i[1]&&i[2]&&ao(t.s-5,(i[1].u+i[2].u)*.5,-1.1,[1,4,2][t.id%3],t.id*3+8);for(let e=0;e<i.length;e++){let t=i[e];if(!t)continue;let n=aa[t.type];n!==void 0&&(ao(t.s-13,t.u,5.2,n,t.id*3+1),t.type===`kicker`?ao(t.sEnd+26,t.u*.8,3.8,n,t.id*3+2):t.type===`rail`&&ao(t.sEnd+5,t.u,2.4,n,t.id*3+2))}}let i=ro;for(let e=1;e<i;e++){let t=to[e],n=e-1;for(;n>=0&&to[n].d>t.d;)to[n+1]=to[n],n--;to[n+1]=t}let a=Math.min(i,Qa),o=t.uTSplat.value;for(let e=0;e<a;e++){let t=to[e];o[e].set((t.s%2048+2048)%2048,t.u,t.r,t.w)}t.uTSplatN.value=a}readyAround(e){let t=Math.max(0,Math.floor((e-Za)/Ua)),n=Math.floor((e+oo)/Ua);for(let e=t;e<=n;e++)if(!(this.track.has(e)&&this.near.has(e)))return!1;return!0}buildAllNow(e){this.terrain&&this.terrain===e.terrain||this.setTerrain(e.terrain),this._syncTier(),this.s=e.s,this._work(e.s,1e9),this._updateSink(e.s),this.water.update(e.s),this.abyss.update(this.terrain,e.s),this._splats(e)}frame(e){this.vista.frame(e);let t=this.ctx.renderer;t&&t.getDrawingBufferSize&&t.getDrawingBufferSize(no);let n=no.y>0?no.y:1080,r=this.ctx.tier,i=r&&r.id===`low`,a=ca.uTDot.value,o=Tr&&Tr.uApexDot&&Tr.uApexDot.value.x;a.x=o>0?o:Math.max(3,n/1080*(i?7:5.5)),a.y=1,a.z=+!i,a.w=+!i}},co=new le(new U,1e7),lo=new fe,uo=class{constructor(e,t,n,r,{castShadow:i=!1}={}){this.name=e,this.capacity=r;let a=new ne(t,n,r);a.name=`course:${e}`,a.instanceMatrix.setUsage(ve),a.count=0,a.visible=!1,a.castShadow=i,a.receiveShadow=!0,a.frustumCulled=!0,a.boundingSphere=co,a.matrixAutoUpdate=!1,this.mesh=a,this.n=0}begin(){this.n=0}push(e,t,n,r=0,i=0,a=0,o=1,s=o,c=o){this.n>=this.capacity||(Ge(e,t,n,r,i,a,o,s,c,lo),this.mesh.setMatrixAt(this.n++,lo))}end(){let e=this.mesh;e.count=this.n,e.visible=this.n>0,this.n&&(e.instanceMatrix.clearUpdateRanges(),e.instanceMatrix.addUpdateRange(0,this.n*16),e.instanceMatrix.needsUpdate=!0)}get tris(){let e=this.mesh.geometry;return(e.index?e.index.count:e.attributes.position.count)/3*this.n}};function fo(e){let t=new We;return e(t),ot(t)}var X=(e,t,n,r=0,i=0,a=0,o=1,s=1,c=1)=>Ge(e,t,n,r,i,a,o,s,c,new fe),po=new fe;function mo(e,t){let n=e.index?e.toNonIndexed():e,r=n.attributes.position,i=new he;i.setAttribute(`position`,r),i.setAttribute(`normal`,n.attributes.normal);let a=new Float32Array(r.count*3),o=new U;for(let e=0;e<r.count;e+=3){o.set(0,0,0);for(let t=0;t<3;t++)o.x+=r.getX(e+t)/3,o.y+=r.getY(e+t)/3,o.z+=r.getZ(e+t)/3;let n=t(e/3,o);for(let t=0;t<3;t++)a.set([n.r,n.g,n.b],(e+t)*3)}return i.setAttribute(`color`,new G(a,3)),i}var ho=new H(3126566);function go(e,t,n,r,i,a){let o=Je.rings,s=(t,n,r,i,a,o,s)=>e.grid(t.length,2,(e,o,s)=>{let c=t[e],l=o?i:n;return s.set(Math.cos(c)*l,Math.sin(c)*l,o?a:r)},o,s),c=[];for(let e=0;e<=a;e++)c.push(e/a*Math.PI*2);let l=e=>(r,i)=>{let o=c[Math.min(r,a)],s=(t+n)/2;return i.set(Math.cos(o)*(s+(s-e)*.01),Math.sin(o)*(s+(s-e)*.01),0)},u=()=>q.ink;s(c,n-i,r,n,r-i,u,l(n)),s(c,n,r-i,n,-r+i,()=>ho,l(n+.1)),s(c,n,-r+i,n-i,-r,u,l(n)),s(c,t+i,-r,t,-r+i,()=>ho,l(t)),s(c,t,-r+i,t,r-i,()=>o.light,l(t-.1)),s(c,t,r-i,t+i,r,()=>ho,l(t));let d=Math.max(2,Math.round(a/8));for(let a of[1,-1]){for(let c=0;c<8;c++){let l=[];for(let e=0;e<=d;e++)l.push((c+e/d)/8*Math.PI*2);let u=c%2?ho:o.body;s(a>0?l:l.slice().reverse(),t+i,a*r,n-i,a*r,()=>u,(e,t)=>t.set(0,0,-a));let f=c/8*Math.PI*2+.06,p=(c+1)/8*Math.PI*2-.06,m=c===(a>0?1:5);gt(e,m?E.CROWN:E.CHEVRON2,m?q.pink:q.cream,(e,o,s)=>{let c=a>0?p-(p-f)*e:f+(p-f)*e,l=t+i+.03+(n-t-2*i-.06)*o;return s.set(Math.cos(c)*l,Math.sin(c)*l,a*(r+.006))},e=>e.set(Math.cos((f+p)/2)*(t+n)*.5,Math.sin((f+p)/2)*(t+n)*.5,0),2,5)}s(a>0?c:c.slice().reverse(),t+i-.005,a*(r+.004),t+i+.03,a*(r+.004),u,(e,t)=>t.set(0,0,-a))}}function _o(){let e={};return e.star=fo(e=>{let t=Be(1.15,.5,.46,.12),n=t.groups&&t.groups.length?t.groups[0].count:0;e.geo(mo(t,(e,t)=>e*3<n?t.x+t.y>.2?q.yellowLight:q.yellow:q.pink),X(0,0,0),null)}),e.gem=fo(e=>{e.geo(mo(qe(.6),(e,t)=>t.y>0?t.x<0&&t.z>0?q.white:t.x*t.z>0?q.yellowLight:q.yellow:t.x*t.z>0?q.orangeLight:q.pink),X(0,0,0,0,0,0,.62,1.12,.62),null)}),e.crate=fo(e=>{let t=Je.smash;e.geo(Y(2.2,2.2,2.2,.16),X(0,0,0),t.body);for(let n of[-1,1])for(let r of[-1,1])e.geo(Y(.36,2.34,.36,.08),X(n*.99,0,r*.99),t.deep);for(let n of[-1,1]){for(let r of[-1,1])e.geo(Ye(2,.32,.32),X(0,+n,+r),t.deep);for(let r of[-1,1])e.geo(Ye(.32,.32,2),X(+r,+n,0),t.deep)}for(let t of[`+z`,`-z`,`+x`,`-x`])J(e,po,E.CHEVRON2,q.white,t,0,0,0,1.1,1.1,1.1,1.45,1.15,0,.12,.02),J(e,po,E.HAZARD,q.white,t,0,0,0,1.1,1.1,1.1,1.5,.3,0,-.62,.02);J(e,po,E.SPLAT,q.cyan,`+x`,0,0,0,1.1,1.1,1.1,.8,.8,.45,-.25,.035),J(e,po,E.BOLT,q.yellow,`-z`,0,0,0,1.1,1.1,1.1,.6,.75,.5,.3,.035),J(e,po,E.CROWN,q.white,`+y`,0,0,0,1.1,1.1,1.1,1.4,1.3,0,0,.02)}),e.repair=fo(e=>{e.geo(Y(2.2,2.2,2.2,.2),X(0,0,0),Je.rings.body);let t=[[0,0,0],[0,Math.PI/2,0],[0,Math.PI,0],[0,-Math.PI/2,0],[-Math.PI/2,0,0]];for(let[n,r]of t){let t=new U(0,0,1.12).applyEuler(new j(n,r,0));e.geo(Y(1.3,.4,.08,.04),X(t.x,t.y,t.z,n,r,0),q.white),e.geo(Y(.4,1.3,.08,.04),X(t.x,t.y,t.z,n,r,0),q.white)}}),e.hoop=fo(e=>go(e,.94,1.32,.1,.045,48)),e.ringGlow=fo(e=>{let t=.935;e.grid(33,2,(e,n,r)=>{let i=e/32*Math.PI*2;return r.set(Math.cos(i)*t,Math.sin(i)*t,n?.075:-.075)},()=>q.glowLime,(e,t)=>{let n=e/32*Math.PI*2;return t.set(Math.cos(n)*2,Math.sin(n)*2,0)});for(let t of[1,-1])e.grid(33,2,(e,n,r)=>{let i=e/32*Math.PI*2,a=n?.985:.935;return r.set(Math.cos(i)*a,Math.sin(i)*a,t*.104)},()=>q.glowLime,(e,n)=>n.set(0,0,-t))}),e.targetCore=fo(e=>{e.geo(qe(1.5),X(0,0,0,0,0,0,1,1.5,1),q.glowCyan)}),e.targetGyro=fo(e=>{e.geo(at(3.3,.34,6,28),X(0,0,0),q.yellow);for(let t=0;t<4;t++){let n=t/4*Math.PI*2;e.geo(Y(.95,.95,.95,.12),X(Math.cos(n)*3.3,Math.sin(n)*3.3,0,0,0,n),q.ink)}}),e.thermal=fo(e=>{e.geo(Ve(5.2,3.2,1.25,.55),X(0,0,0),Je.rings.body);for(let t of[.29,-.29])e.geo(Ve(3.7,2.2,.42,.04),X(0,.12,t),q.white)}),e.pine=fo(e=>{e.geo(Xe(.3,.42,1.6,6),X(0,.8,0),q.bark),e.geo(_t(2,2.6,7),X(0,2.3,0),q.pineDeep),e.geo(_t(1.3,.7,7),X(0,3.25,0),q.snow),e.geo(_t(1.55,2.2,7),X(0,3.6,0,0,.4,0),q.pine),e.geo(_t(.95,.6,7),X(0,4.45,0,0,.4,0),q.snow),e.geo(_t(1.05,1.9,7),X(0,4.8,0,0,.8,0),q.pineDeep),e.geo(_t(.52,.8,7),X(0,5.75,0,0,.8,0),q.snow)}),e.rock=fo(e=>{e.geo(Ue(1.45),X(0,1,0,0,0,0,1.2,.85,1.1),q.plum),e.geo(He(1),X(.1,1.95,0,0,.5,0,1.25,.32,1.1),q.snow)}),e.hoodoo=fo(e=>{e.geo(Xe(1.45,1.7,1.5,7),X(0,.75,0),q.rust),e.geo(Xe(1.15,1.4,1.3,7),X(0,2.15,0,0,.3,0),q.ochre),e.geo(Xe(.95,1.1,1,7),X(0,3.3,0,0,.6,0),q.rust),e.geo(Xe(1.5,1.25,.5,7),X(0,4.05,0),q.plum)}),e.icePillar=fo(e=>{e.geo(Xe(.9,1.2,2.6,6),X(0,1.3,0),q.ice),e.geo(_t(.9,1.6,6),X(0,3.4,0),q.iceLight),e.geo(_t(.7,1.8,5),X(1,.8,.2,0,.5,-.45),q.iceDeep)}),e}var vo=yt.length,yo=yt.length+1,bo=class{constructor(){if(this.texture=null,typeof document>`u`)return;let e=document.createElement(`canvas`);e.width=1024,e.height=1024,this.canvas=e,this.ctx=e.getContext(`2d`),this.rowH=e.height/10;for(let e=0;e<yt.length;e++)this.draw(e,yt[e].name,yt[e].subtitle,yt[e].color);this.draw(vo,`SKY CHASM DROP`,`FLARE WINGSUIT · RINGS AHEAD`,`#c6ff2e`),this.draw(yo,`PERSONAL BEST`,`RECORD FINISH LINE`,`#ffd21f`);let t=new Ee(e);t.colorSpace=B,t.anisotropy=4,t.generateMipmaps=!0,t.minFilter=ge,this.texture=t}slotForZone(e){let t=yt.findIndex(t=>t.id===e);return t<0?0:t}draw(e,t,n,r){let i=this.ctx;if(!i)return;let a=this.canvas.width,o=this.rowH,s=e*o;i.clearRect(0,s,a,o),i.fillStyle=`#2a1240`,i.fillRect(0,s,a,o);for(let e of[0,a-70]){i.save(),i.beginPath(),i.rect(e,s,70,o),i.clip(),i.fillStyle=r,i.fillRect(e,s,70,o),i.fillStyle=`#07080c`;for(let t=-2;t<6;t++){let n=e+t*34;i.beginPath(),i.moveTo(n,s+o),i.lineTo(n+17,s+o),i.lineTo(n+17+o*.6,s),i.lineTo(n+o*.6,s),i.closePath(),i.fill()}i.restore()}i.fillStyle=`#07080c`,i.fillRect(70,s,6,o),i.fillRect(a-70-6,s,6,o),i.textAlign=`center`,i.textBaseline=`middle`;let c=(e,t,n)=>{let r=t;for(i.font=`italic ${n} ${r}px Impact, "Arial Black", system-ui, sans-serif`;i.measureText(e).width>a-190&&r>12;)r-=2,i.font=`italic ${n} ${r}px Impact, "Arial Black", system-ui, sans-serif`};c(t,Math.round(o*.52),900),i.lineJoin=`round`,i.fillStyle=r,i.fillText(t,a/2+5,s+o*.4+5),i.strokeStyle=`#07080c`,i.lineWidth=8,i.strokeText(t,a/2,s+o*.4),i.fillStyle=`#ffffff`,i.fillText(t,a/2,s+o*.4),c(n,Math.round(o*.2),800),i.fillStyle=r,i.fillText(n,a/2,s+o*.8)}setRecord(e){this.texture&&(this.draw(yo,`PERSONAL BEST · ${e}M`,`RECORD FINISH LINE`,`#ffd21f`),this.texture.needsUpdate=!0)}},xo=new fe,So=new H,Co=new U(0,1,0),wo=17.4,To=17.15,Eo=2,Do=3,Oo=e=>e?e.type:null,ko=new Map,Ao=e=>{let t=ko.get(e);return t||ko.set(e,t=e.clone().multiplyScalar(1/Ke)),t};function jo(e,t){let n=e.s-62,r=Math.min(e.sEnd+6,e.s+52),i=n+t*4,a=n+t*Math.round((e.s-2-n)/t);return{sA:n,sB:r,sQ:i,sMid:a,cuts:[n,i,a,r]}}function Mo(e,t,n,r=-1){let i=n.biomeId||t.getBiomeInfo(n.s).biome.id;if(i===`chasm`)return;if(r===6)return Vo(e,t,n,i);if(r<0){for(let r=0;r<7;r++)Mo(e,t,n,r);return}let a=nt(n.id+101+r*7),o=e.lit,s=i===`canyon`,c=s?5.6:6.4,{sA:l,sB:u,sQ:d,cuts:f}=jo(n,c),p=r%Do,m=p===2,h=f[p],g=f[p+1],_=m?u:g+c*.2,v=n.lanes||[],y=r<Do?-1:1,b=Oo(v[y<0?0:2]),x=b?Je[b]:null,S=y<0?`+x`:`-x`,C=y<0?1:-1,w=l+.5,T=n.s+22,D=b===`rail`,O=d,k=Math.min(O+c*4,n.s-zo-4.4),ee=b===`pipe`&&!s;if(D){let n=Math.max(h,w),r=Math.min(m?_:g,T);r>n+1&&Lo(e,t,y,n,r,n<=w+.01,r>=T-.01,c,l,a);for(let i=n+6;i<r-4;i+=14+a()*6)vt(e.decal,t,tt,E.SPLAT,x.body,i,y*(14.2+a()*1.2),5.2+a()*1.5,4.6+a(),mt-.02+a()*.004,a()*6.28)}ee&&O>=h&&O<g&&(Ro(e,t,{sA:O,sB:k,side:y,lane:x,R:a}),vt(e.decal,t,tt,E.SPLAT,x.body,O+6,y*14.6,6,5.4,mt-.018,a()*6.28),vt(e.decal,t,tt,E.SPLAT,q.yellow,O+16,y*15,3.6,3.2,mt-.016,a()*6.28));let A=Math.round((h-l)/c);for(let e=h;e+c*.8<_;e+=c,A++){let r=e+c/2;if(ee&&r>O&&r<k)continue;let l=y*(wo+(D&&r>w&&r<T?Eo:0)),u=tt(t,e,l,0,new U),d=tt(t,e+c,l,0,new U),f=tt(t,r,l,0,new U),p=tt(t,r,l-y*.6,0,new U).y,m=Math.min(u.y,d.y,f.y,p)-.6,h=x&&r>n.s-34&&r<n.s+30,g=h&&A%2==0&&!D,_=h&&!g,v=lt(t,r,new U(f.x,m,f.z));if(s){Po(o,v,f.y-m,A,a,S,C);continue}let j=(g?4.4:3)+(f.y-m)+(a()-.5)*.3,M=c-.35,N=.9,P=g?x.body:i===`sunset`&&!g?A%2?q.cream:q.orange:A%3==2?q.lavender:q.concrete;ct(o,Y(N,rt(j),M,.2),v,0,j/2,0,P),ct(o,Y(1.2,.36,M+.1,.1),v,0,j+.1,0,g?x.deep:q.concreteDeep),ct(o,Ye(.96,.07,M+.02),v,y*-.02,j+.3,0,g?x.light:q.creamShade);let F=N/2,I=j/2,L=M/2,R=j/2,te=f.y-m,z=j-te,B=e=>e-R;J(o,v,E.HAZARD,q.white,S,0,R,0,F,I,L,M*.96,.45,0,B(te+.3),.02),J(o,v,E.DRIPS,g?x.deep:q.plumDeep,S,0,R,0,F,I,L,M*.9,1,0,B(j-.55),.03);let ne=te+z*.52;if(g){let e=b===`pipe`?E.STAR:b===`kicker`?E.CHEVRON2:b===`rings`?E.CROWN:E.CHEVRON2,t=b===`pipe`?q.yellow:b===`kicker`?q.ink:b===`rings`?q.pink:q.white;if(b===`pipe`){for(let e of[-1.9,0,1.9])J(o,v,E.STAR,t,S,0,R,0,F,I,L,1.9,1.9,e,B(ne+.45),.04);J(o,v,E.ZIGZAG,q.white,S,0,R,0,F,I,L,M*.85,1.1,0,B(te+1.05),.045)}else J(o,v,e,t,S,0,R,0,F,I,L,(e===E.CHEVRON2?3.6:2.2)*C,2.4,-.9*C,B(ne+.2),.04),J(o,v,dt(a,[E.WILD,E.SPLAT,E.XMARK]),q.white,S,0,R,0,F,I,L,1.8,1.4,1.9*C,B(ne-.3),.05)}else if(A%2==0)J(o,v,E.CHEVRON2,q.white,S,0,R,0,F,I,L,3.4*C,1.9,-.8*C,B(ne+.1),.04),J(o,v,dt(a,[E.CROWN,E.XMARK,E.BOLT,E.STARSTICKER]),dt(a,[q.yellow,q.pink,q.cyan]),S,0,R,0,F,I,L,1.2,1.2,2*C,B(ne+.3),.05);else if(_){let e=D?dt(a,[E.BOLT,E.CROWN,E.SPLAT]):dt(a,[E.CROWN,E.BURST,E.SPLAT]);J(o,v,e,D&&e===E.BOLT?q.yellow:x.body,S,0,R,0,F,I,L,2.6,2.3,1.2*C,B(ne+.2),.04),J(o,v,E.CHEVRON2,q.white,S,0,R,0,F,I,L,2.4*C,1.3,-1.7*C,B(ne-.2),.05)}else a()<.5?J(o,v,E.WILD,q.white,S,0,R,0,F,I,L,4.4,2.2,0,B(ne),.04):(J(o,v,dt(a,[E.CROWN,E.ZIGZAG,E.BURST]),dt(a,[q.pink,q.yellow,q.cyan]),S,0,R,0,F,I,L,3,2,-.6,B(ne),.04),J(o,v,E.SPLAT,dt(a,[q.cyan,q.pink,q.violet]),S,0,R,0,F,I,L,1.6,1.5,2,B(ne-.4),.05))}}var No=[[E.BOLT,q.yellow],[E.SPLAT,q.pink],[E.CROWN,q.cream],[E.XMARK,q.white]];function Po(e,t,n,r,i,a,o){if(r%4==3)return;let s=3.3,c=r%3==1?2:1;for(let l=0;l<c;l++){let c=l?s*.82:s,u=n+c/2-.2+l*s*.97,d=(i()-.5)*.22;Ge(l?(i()-.5)*.4:0,u,0,0,d,0,1,1,1,xo),xo.premultiply(t);let f=xo.clone();e.geo(Y(c,c,c,.26),f,q.orange);let p=(e,t,n,r,i,a)=>Ge(e,t,n,0,0,0,r,i,a,new fe).premultiply(f);e.geo(Y(c-.36,.12,c-.36,.04),p(0,c/2+.01,0,1,1,1),q.orangeLight);for(let t of[-1,1])e.geo(Y(c+.06,.34,c+.06,.08),p(0,t*(c/2-.2),0,1,1,1),q.orangeDeep);let m=c/2+.04;J(e,f,E.CHEVRON2,q.cream,a,0,0,0,m,m,m,c*.78*o,c*.56,0,.06,.03),J(e,f,E.HAZARD,q.white,a,0,0,0,m,m,m,c*.84,.3,0,-c*.5+.52,.025);for(let t of[`+z`,`-z`])J(e,f,E.CHEVRON2,q.cream,t,0,0,0,m,m,m,c*.7*(t===`+z`?o:-o),c*.5,0,.06,.03);let[h,g]=No[(r+l*2)%No.length];J(e,f,h,g,a,0,0,0,m,m,m,c*.34,c*.36,c*.3*o,-c*.12,.045),J(e,f,h,g,`+z`,0,0,0,m,m,m,c*.3,c*.32,-c*.28,-c*.15,.045)}}var Fo=.5,Io=1.45;function Lo(e,t,n,r,i,a,o,s,c,l){let u=Je.rail,d=n*To,f=(e,n)=>tt(t,e,d,Io,n),p=Math.max(2,Math.ceil((i-r)/1.6)),m=[],h=[],g=[],_=new U,v=new U,y=(e,t)=>(f(e-.3,_),f(e+.3,v),t.subVectors(_,v).normalize()),b=f(r,new U),x=y(r,new U);if(a)for(let e=3;e>=1;e--){let t=e/3*(Math.PI/2);m.push(b.clone().addScaledVector(x,Fo*Math.sin(t))),h.push(Fo*Math.cos(t)+1e-4),g.push(r)}for(let e=0;e<=p;e++){let t=r+(i-r)*e/p;m.push(f(t,new U)),h.push(Fo),g.push(t)}if(o){let e=f(i,new U),t=y(i,new U);for(let n=1;n<=3;n++){let r=n/3*(Math.PI/2);m.push(e.clone().addScaledVector(t,-.5*Math.sin(r))),h.push(Fo*Math.cos(r)+1e-4),g.push(i)}}let S=new U,C=new U,w=new U,T=e=>{y(e,S),C.crossVectors(S,Co).normalize(),w.crossVectors(C,S)};e.lit.grid(m.length,10,(e,t,n)=>{T(g[e]);let r=t/10*Math.PI*2;return n.copy(m[e]).addScaledVector(C,Math.cos(r)*h[e]).addScaledVector(w,Math.sin(r)*h[e])},(e,t)=>{let n=Math.sin(t/10*Math.PI*2);return h[e]<Fo*.99||n<-.45?u.deep:n>.75?u.light:u.body},(e,t)=>t.copy(m[e]),null,!0);{let t=p+1,n=new U;e.glow.grid(t,2,(e,a,o)=>{let s=r+.4+(i-r-.8)*e/(t-1);T(s),f(s,n);let c=Math.PI*.5+(a?.34:.04);return o.copy(n).addScaledVector(C,Math.cos(c)*.512).addScaledVector(w,Math.sin(c)*.512)},()=>q.glowCream,(e,n)=>f(r+.4+(i-r-.8)*e/(t-1),n))}let D=new U;for(let a=0;c+1.6+a*s<i-.6;a++){let o=c+1.6+a*s;if(o<r)continue;let p=f(o,new U),m=tt(t,o,d,0,new U),h=lt(t,o,m),g=rt(p.y-m.y+.3);ct(e.lit,Y(.62,g,.62,.1),h,0,g/2-.3,0,q.plumDeep);let _=.6;ct(e.lit,Y(1.1,_,1.1,.12),h,0,_/2-.12,0,q.concrete);for(let t of[`+z`,`-z`,`+x`,`-x`])J(e.lit,h,E.HAZARD,q.white,t,0,_/2-.12,0,.55,_/2,.55,.92,.3,0,.02);for(let t of[`+z`,`-z`,`+x`,`-x`]){let n=dt(l,[E.BOLT,E.XMARK,E.STARSTICKER,E.BOLT,E.CROWN,E.SMILEY]),r=n===E.BOLT||n===E.CROWN?q.yellow:q.white;J(e.lit,h,n,r,t,0,g*.42,0,.31,0,.31,.56,.56)}let v=o+1,y=o+2.6+l()*1.2;if(y<i-.3)for(let t of[-1,1])gt(e.lit,E.DRIPS,u.body,(e,n,r)=>{let i=t>0?v+(y-v)*e:y-(y-v)*e;return T(i),f(i,D),r.copy(D).addScaledVector(C,t*.03).addScaledVector(w,-.25-(1-n))},e=>(T((v+y)/2),f((v+y)/2,e),e.addScaledVector(C,-t).addScaledVector(w,-.5)),2,4);let b=o+s*.5;if(b<i-.8){let t=dt(l,[E.STARSTICKER,E.SMILEY,E.XMARK]),r=.85/Fo,i=n<0?Math.PI:0;gt(e.lit,t,q.white,(e,t,a)=>{let o=b+(n<0?e-.5:.5-e)*.9;T(o),f(o,D);let s=i+(n<0?.5-t:t-.5)*r;return a.copy(D).addScaledVector(C,Math.cos(s)*.516).addScaledVector(w,Math.sin(s)*.516)},e=>f(b,e),4,2)}}}function Ro(e,t,{sA:n,sB:r,side:i,lane:a,R:o}){let s=e.lit,c=16.75,l=3.6,u=4.7,d=Math.max(6,Math.ceil((r-n)/1.6)),f=e=>i*(c+e),p=e=>t.groundY(e,i*c),m=e=>Math.min(0,t.groundY(e,f(u))-p(e))-.5,h=(e,n,r,i)=>i.set(t.centerX(e)+f(n),p(e)+r,-e),g=l*Math.PI/2,_=g+2.4,v=new W,y=new W,b=(e,t,n)=>{if(e<=g){let r=e/l;return n&&n.set(-Math.sin(r),Math.cos(r)),t.set(l*Math.sin(r),l-l*Math.cos(r))}return n&&n.set(-1,0),t.set(l,l+(e-g))},x=(e,t)=>e===0?t.set(-.35,-.3):b(_*(e-1)/9,t,null),S=e=>n+(r-n)*e/d,C=(e,t)=>h(S(e),4.15,2,t);s.grid(d+1,11,(e,t,n)=>(x(t,v),h(S(e),v.x,v.y,n)),(e,t)=>{let n=t/10;return n<.4?So.copy(a.deep).lerp(a.body,n/.4):So.copy(a.body).lerp(a.light,(n-.4)/.6)},C),s.grid(d+1,2,(e,t,n)=>h(S(e),t?u:l,6,n),()=>a.deep,C),s.grid(d+1,2,(e,t,n)=>h(S(e),u,t?6:m(S(e)),n),(e,t)=>t?a.body:a.deep,C);let w=.3,T=[];for(let e=0;e<=d;e++)T.push(h(S(e),3.66,6.04,new U));let D=new U,O=new U,k=new U;s.grid(d+1,8,(e,t,n)=>{D.subVectors(T[Math.min(d,e+1)],T[Math.max(0,e-1)]).normalize(),O.crossVectors(D,Co).normalize(),k.crossVectors(O,D);let r=t/8*Math.PI*2;return n.copy(T[e]).addScaledVector(O,Math.cos(r)*w).addScaledVector(k,Math.sin(r)*w)},(e,t)=>Math.sin(t/8*Math.PI*2)>.5?q.cream:q.concrete,(e,t)=>t.copy(T[e]),null,!0);for(let e of[0,d]){let t=S(e),n=[h(t,u,m(t),new U)];for(let e=0;e<11;e++)x(e,v),n.push(h(t,v.x,v.y,new U));n.push(h(t,u,6,new U)),s.fan(n,a.deep,h(S(e===0?.5:d-.5),l,1.5,new U))}for(let e of[n,r]){let n=h(e,2.0500000000000003,0,new U),r=lt(t,e,n),a=6.7-m(e),c=5.3,l=m(e)+a/2;ct(s,Y(rt(c),rt(a),1,.2),r,0,l,0,q.cream),ct(s,Y(rt(5.46),.32,1.16,.08),r,0,l+a/2+.1,0,q.yellow);for(let e of[`+z`,`-z`])J(s,r,E.HAZARD,q.white,e,0,l,0,c/2,a/2,.5,c*.94,1.1,0,-l+.7,.02);let u=i<0?`+x`:`-x`;J(s,r,E.HAZARD,q.white,u,0,l,0,c/2,a/2,.5,.9,1.1,0,-l+.7,.02),J(s,r,dt(o,[E.STARSTICKER,E.SMILEY,E.XMARK]),q.white,u,0,l,0,c/2,a/2,.5,.8,.8,0,-l+2.4,.04)}let ee=-i,A=r-n,j=e=>t=>h(e,4.15,1.2,t),M=(e,t,i,a,o,c,l=.05,u=5,d=s)=>{gt(d,e,t,(e,t,s)=>{let u=Math.min(r-.6,Math.max(n+.6,i+ee*(e-.5)*a)),d=Math.min(_-.15,Math.max(.1,o+(t-.5)*c));return b(d,v,y),h(u,v.x+y.x*l,v.y+y.y*l,s)},j(i),u,3)},N=A/3.4;for(let t=0;t<3;t++)M(E.STAR,Ao(q.yellow),n+N*(.95+t*.85)+(t===1?.3:0),4.2,g-.25+(t===1?.3:0),4.2,.06,6,e.glow);for(let e of[.3,.64])M(E.ZIGZAG,q.cream,n+A*e,8,1.45,1.9,.045,5);M(E.CROWN,dt(o,[q.cyan,q.cyanLight]),n+A*.9,2.6,g+.4,2.4,.055),M(E.SPLAT,q.cyan,n+A*.1,2.8,2.2,2.6,.04),M(E.ARROW,q.white,n+A*.82,3.2,1,1.4,.05,4);for(let e=n+2.6;e<r-2;e+=4.8)gt(s,E.DRIPS,q.white,(t,n,r)=>{let i=e+ee*(t-.5)*4.6;return b(_-.12-(1-n)*1.4,v,y),h(i,v.x+y.x*.04,v.y+y.y*.04,r)},j(e),2,3);let P=t.getBiomeInfo(n).biome.id===`canyon`?q.dirt:q.snow;for(let e=n+1.5;e<r;e+=3.6+o()*2){let n=h(e,-.1,-.15,new U),r=lt(t,e,n);ct(s,He(1),r,0,0,0,P,0,o()*3,0,1+o()*.6,.38,1.6+o())}}var zo=9,Bo=19.2;function Vo(e,t,n,r){let i=e.lit,a=nt(n.id+977),o=n.s-zo,s=tt(t,o,0,0,new U),c=lt(t,o,s),l=10.8,u=1.5,d=1.4,f=1.8,p=r===`sunset`?q.cream:q.concrete;for(let e of[-1,1]){let n=e*Bo,r=tt(t,o,n,0,new U).y-s.y,a=rt(12.3-r+.4);ct(i,Y(f,a,f,.28),c,n,12.3-a/2,0,p);let u=1.8,d=r+u/2-.35;ct(i,Y(2.8,u,2.8,.24),c,n,d,0,q.concreteDeep);for(let e of[`+z`,`-z`,`+x`,`-x`])J(i,c,E.HAZARD,q.white,e,n,d,0,1.4,u/2,1.4,2.6,.8,0,.12);let m=e<0?E.CROWN:E.BOLT;J(i,c,m,e<0?q.pink:q.yellow,`+z`,n,r+(l-r)*.55,0,f/2,0,f/2,1.5,1.5),J(i,c,E.CHEVRON,q.white,`+z`,n,r+(l-r)*.3,0,f/2,0,f/2,1.5,1.2),J(i,c,E.STARSTICKER,q.white,e<0?`+x`:`-x`,n,r+(l-r)*.45,0,f/2,0,f/2,1.1,1.1)}let m=rt(40.8),h=11.55;ct(i,Y(m,u,d,.3),c,0,h,0,q.plum),ct(i,Ye(m-.5,.1,1.0999999999999999),c,0,12.31,0,q.lavender);let g=d/2;for(let e of[`+z`,`-z`]){for(let t of[-1,1])J(i,c,E.HAZARD,q.white,e,t*18,h,0,0,0,g,4.2,u*.9,0,0,.02);J(i,c,E.WILD,q.white,e,0,h,0,0,0,g,5,u*1.05,(e===`+z`?1:-1)*4.3,0,.03),J(i,c,E.BURST,q.yellow,e,0,h,0,0,0,g,1.8,1.5,(e===`+z`?-1:1)*4.3,0,.035)}let _=n.lanes||[];for(let t of _){if(!t)continue;let n=Je[t.type]||Je.kicker,r=t.u,o=6.2,s=3.6,l=.5,u=10.25-s/2;ct(i,Y(o,s,l,.18),c,r,u,0,n.deep);for(let e of[-1,1])ct(i,Xe(.1,.1,.8,5),c,r+e*(o/2-.7),10.5,0,q.ink);let d=Ao(n.body);Qe(e.glow,c,E.SOLID,d,r,u,.262,1,0,0,0,1,0,5.86,3.2600000000000002),Qe(e.glow,c,E.SOLID,d,r,u,-.262,-1,0,0,0,1,0,5.86,3.2600000000000002),Ho(e.glow,c,t.type,r,u,o,s,l/2,a)}}function Ho(e,t,n,r,i,a,o,s,c){let l=(n,c,l,u,d,f,p=.03,m=`+z`)=>J(e,t,n,Ao(c),m,r,i,0,a/2,o/2,s,l,u,d,f,p);if(n===`kicker`){for(let e=0;e<3;e++)l(E.CHEVRON,q.ink,3.8,1.55,0,-1.05+e*.95,.03+e*.006);l(E.CROWN,q.pink,1.2,1.1,-2.2,1.05,.05)}else if(n===`rail`)l(E.BOLT,q.yellow,2.2,2.7,-.4,.05,.04),l(E.CHEVRON2,q.white,1.9,1.3,1.85,.3,.035),l(E.STARSTICKER,q.white,1.1,1.1,-2.3,-.9,.05);else if(n===`pipe`){for(let e of[-1.95,0,1.95])l(E.STAR,q.yellow,1.95,1.95,e,e===0?.45:.15,.04);l(E.ZIGZAG,q.white,5,.9,0,-1.2,.045)}else n===`rings`?(l(E.CROWN,q.pink,2.4,2.2,-1.2,.2,.04),l(E.CHEVRON,q.ink,2,1.4,1.6,.2,.035)):(l(E.CHEVRON2,q.cream,3.4,2,-.6,.15,.035),l(E.BOLT,q.yellow,1.4,1.8,2.1,.1,.045));l(E.DRIPS,q.ink,a*.9,.9,0,-o/2+.75,.025),l(dt(c,[E.WILD,E.SPLAT,E.CROWN]),q.white,3,1.8,0,0,.03,`-z`)}function Uo(e,t,n,r){let i=e.lit,a=t.getBiomeInfo(n.s).biome.id,o=r(t,n.s,0,0,new U),s=lt(t,n.s,o),c=n.h+4.6,l=a===`sunset`?q.cream:q.concrete,u=[];for(let e of[-1,1]){let r=e*Bo,a=tt(t,n.s,r,0,new U).y-o.y,d=rt(c+1.4-a+.4);ct(i,Y(1.1,d,1.1,.18),s,r,c+1.4-d/2,0,l);let f=1.4;ct(i,Y(2,f,2,.2),s,r,a+f/2-.3,0,q.concreteDeep);for(let e of[`+z`,`-z`,`+x`,`-x`])J(i,s,E.HAZARD,q.white,e,r,a+f/2-.3,0,1,f/2,1,1.8,.62,0,.1);ct(i,Y(2.6,.5,.7,.1),s,r-e*.5,c+.9,0,q.yellow),ct(i,Y(1.3,.4,1.3,.1),s,r,c+1.6,0,q.ink),J(i,s,e<0?E.CROWN:E.BOLT,e<0?q.pink:q.yellow,`+z`,r,a+(c-a)*.5,0,.55,0,.55,1,1),u.push(new U(r-e*1.4,c+.7,0))}let d=new U(n.u,c-.6,0),f=[];for(let e=0;e<=10;e++){let t=e/10,n=u[0].x+(u[1].x-u[0].x)*t,r=(d.x-u[0].x)/(u[1].x-u[0].x),i=u[0].y,a=(i-d.y)/Math.max(.001,4*r*(1-r));f.push(new U(n,i-4*a*t*(1-t),0))}for(let e=0;e<10;e++){let t=f[e],n=f[e+1],r=t.distanceTo(n),a=Math.atan2(n.y-t.y,n.x-t.x);ct(i,Ye(rt(r+.06),.16,.16),s,(t.x+n.x)/2,(t.y+n.y)/2,0,q.ink,0,0,a)}let p=d.y-.05,m=n.h+3.3;p>m+.1&&ct(i,Ye(.14,rt(p-m),.14),s,n.u,(p+m)/2,0,q.ink);let h=[q.pink,q.yellow,q.cyan,q.lime];for(let e=1;e<10;e+=2){let t=f[e];Qe(i,s,E.SOLID,h[(e>>1)%4],t.x,t.y-.55,.02,1,0,0,0,1,0,.9,1),Qe(i,s,E.SOLID,h[(e>>1)%4],t.x,t.y-.55,-.02,-1,0,0,0,1,0,.9,1)}}var Wo=[`lit`,`decal`,`glow`,`label`],Go=[],Ko={uCourseShade:{value:new V(.85,.8,0,0)},uCourseHT:{value:new V(1,1,.6,0)},uApexDot:Tr.uApexDot},qo=`
uniform vec4 uCourseShade;
uniform vec4 uCourseHT;
uniform vec4 uApexDot;
vec3 csRgb2Hsv( vec3 c ) {
  vec4 K = vec4( 0.0, -1.0 / 3.0, 2.0 / 3.0, -1.0 );
  vec4 p = mix( vec4( c.bg, K.wz ), vec4( c.gb, K.xy ), step( c.b, c.g ) );
  vec4 q = mix( vec4( p.xyw, c.r ), vec4( c.r, p.yzx ), step( p.x, c.r ) );
  float d = q.x - min( q.w, q.y );
  return vec3( abs( q.z + ( q.w - q.y ) / ( 6.0 * d + 1e-6 ) ), d / ( q.x + 1e-6 ), q.x );
}
vec3 csHsv2Rgb( vec3 c ) {
  vec3 p = abs( fract( c.xxx + vec3( 1.0, 2.0 / 3.0, 1.0 / 3.0 ) ) * 6.0 - 3.0 );
  return c.z * mix( vec3( 1.0 ), clamp( p - 1.0, 0.0, 1.0 ), c.y );
}
// comic shade of a paint hue: yellow -> orange, orange -> red, pink -> magenta, lime -> green,
// cyan -> blue (never toward brown / grey)
float csShift( float h ) {
  return h < 0.09 ? -0.012 : ( h < 0.2 ? -0.05 : ( h > 0.8 ? -0.06 : 0.07 ) );
}
`,Jo=e=>`
{
  vec3 hkA = diffuseColor.rgb;
  float hkMax = max( hkA.r, max( hkA.g, hkA.b ) );
  float hkSat = ( hkMax - min( hkA.r, min( hkA.g, hkA.b ) ) ) / max( hkMax, 1e-3 );
  vec3 hkL = vec3( 0.2126, 0.7152, 0.0722 );
  vec3 hkI = reflectedLight.indirectDiffuse;
  float hkW = smoothstep( 0.18, 0.6, hkSat );
  vec3 hkKeep = dot( hkI, hkL ) * hkA / max( dot( hkA, hkL ), 1e-3 );
  vec3 hkOut = mix( hkI, hkKeep, 0.92 * hkW );
  hkOut = max( hkOut, hkA * uCourseShade.x * hkW );
  ${e?`
  float htShade = 1.0 - apexToonLit;
  vec3 htHue = uApexToonShade.rgb / max( max( uApexToonShade.r, max( uApexToonShade.g, uApexToonShade.b ) ), 1e-3 );
  // white paint and concrete in shade: a light tint of the biome shade hue, never mud
  hkOut = max( hkOut, hkA * uCourseShade.y * mix( vec3( 1.0 ), htHue, 0.55 ) * ( 1.0 - hkW ) );
  // saturated paint shifts to its comic shade hue in shade (same value, more saturation)
  vec3 htHsv = csRgb2Hsv( max( hkOut, vec3( 1e-4 ) ) );
  float htSh = csShift( htHsv.x );
  vec3 htHalf = csHsv2Rgb( vec3( fract( htHsv.x + htSh * 0.5 ), min( 1.0, htHsv.y * 1.05 ), htHsv.z ) );
  hkOut = mix( hkOut, htHalf, hkW * htShade );
  vec2 htP = gl_FragCoord.xy / max( uCourseHT.x * uApexDot.x, 2.0 );
  htP = vec2( htP.x + htP.y, htP.x - htP.y ) * 0.70710678;
  float htD = length( fract( htP ) - 0.5 );
  float htR = 0.46 * sqrt( clamp( htShade * uCourseHT.y, 0.0, 1.0 ) );
  float htM = ( 1.0 - smoothstep( htR - 0.06, htR + 0.06, htD ) ) * htShade * step( 0.001, uCourseHT.y );
  // inside a dot: saturated paint takes its full comic shade hue (a little deeper, more
  // saturated); whites and concrete go deeper toward the biome shade hue
  vec3 htPaint = csHsv2Rgb( vec3( fract( htHsv.x + htSh ), min( 1.0, htHsv.y * 1.12 + 0.08 ), htHsv.z * min( 1.0, uCourseHT.z * 1.35 ) ) );
  vec3 htDeep = mix( hkOut * uCourseHT.z * mix( vec3( 1.0 ), htHue, 0.5 ), htPaint, hkW );
  hkOut = mix( hkOut, htDeep, htM );`:``}
  reflectedLight.indirectDiffuse = hkOut;
}
`;function Yo(e){if(!e.fragmentShader.includes(`#include <aomap_fragment>`))return;let t=e.fragmentShader.includes(`apexToonLit`)&&e.fragmentShader.includes(`uApexToonShade`);Object.assign(e.uniforms,Ko),e.fragmentShader=e.fragmentShader.replace(`#include <common>`,`#include <common>
`+qo).replace(`#include <aomap_fragment>`,Jo(t)+`
#include <aomap_fragment>`)}var Xo={high:[1,1,.6],medium:[1,1,.62],low:[1.15,.85,.66]},Zo={uCourseFog:{value:.45}},Qo=`gl_FragColor.rgb = apexAerial(gl_FragColor.rgb, vApWorldPos);`;function $o(e){e.fragmentShader.includes(Qo)&&(Object.assign(e.uniforms,Zo),e.fragmentShader=e.fragmentShader.replace(`#include <common>`,`#include <common>
uniform float uCourseFog;`).replace(Qo,`{ vec3 cfC = gl_FragColor.rgb; gl_FragColor.rgb = mix( cfC, apexAerial( cfC, vApWorldPos ), uCourseFog ); }`))}var es={uCourseNear:{value:new V(1.6,3.6,6,1)}},ts=`
if ( uCourseNear.w > 0.5 ) {
  float cnF = smoothstep( uCourseNear.x, uCourseNear.y, distance( vApWorldPos, cameraPosition ) );
  if ( cnF < 0.999 ) {
    vec2 cnP = gl_FragCoord.xy / max( uCourseNear.z, 2.0 );
    cnP = vec2( cnP.x + cnP.y, cnP.x - cnP.y ) * 0.70710678;
    if ( length( fract( cnP ) - 0.5 ) > 0.72 * cnF ) discard;
  }
}
`;function ns(e){e.fragmentShader.includes(`varying vec3 vApWorldPos`)&&e.fragmentShader.includes(`#include <clipping_planes_fragment>`)&&(Object.assign(e.uniforms,es),e.fragmentShader=e.fragmentShader.replace(`#include <common>`,`#include <common>
uniform vec4 uCourseNear;`).replace(`#include <clipping_planes_fragment>`,`#include <clipping_planes_fragment>
`+ts))}var rs=-1,is=(e,t)=>-(e*8+t+10),Z=new U,as=class{constructor(e){this.ctx=e,this.terrain=null,this._frame=0,this.entities=new Map,this.recordDist=0,this.root=new ce,this.root.name=`next:course`,this.root.userData.budget=`course`,e.scene.add(this.root);let t=b();this.atlasTex=t;let n=m(`standard`,{vertexColors:!0,roughness:.82,metalness:0,map:t,alphaTest:.5});n.name=`course:lit`,n.userData.noHalftone=!0,A(n,`courseShade`,Yo),A(n,`courseFog`,$o),A(n,`courseNear`,ns);let r=m(`standard`,{vertexColors:!0,roughness:.9,metalness:0,map:t,alphaTest:.5,polygonOffset:!0,polygonOffsetFactor:-2,polygonOffsetUnits:-4});r.name=`course:decal`,r.userData.noHalftone=!0,A(r,`courseShade`,Yo),A(r,`courseNear`,ns);let i=m(`basic`,{vertexColors:!0,map:t,alphaTest:.5});i.color.setScalar(Ke),i.name=`course:glow`,A(i,`courseFog`,$o),A(i,`courseNear`,ns);let a=m(`basic`,{vertexColors:!0,map:t,alphaTest:.5});a.name=`course:paint`,A(a,`courseFog`,$o),A(a,`courseNear`,ns),this.atlas=new bo;let o=m(`basic`,{map:this.atlas.texture});o.name=`course:label`,this.mats={lit:n,decal:r,glow:i,label:o,paint:a},this.layers={lit:new ze({name:`lit`,maxVerts:11e4,maxIdx:33e4,material:n,castShadow:!0}),decal:new ze({name:`decal`,maxVerts:24e3,maxIdx:72e3,material:r}),glow:new ze({name:`glow`,maxVerts:3e4,maxIdx:9e4,material:i}),label:new ze({name:`label`,maxVerts:400,maxIdx:600,material:o})};for(let e of Wo)this.root.add(this.layers[e].mesh);let s=_o(),c=(e,t,n,r,i=!1)=>{let a=new uo(e,t,n,r,{castShadow:i});return this.root.add(a.mesh),a};this.pools={star:c(`star`,s.star,n,48),gem:c(`gem`,s.gem,n,256),crate:c(`crate`,s.crate,n,64,!0),repair:c(`repair`,s.repair,n,16,!0),hoop:c(`hoop`,s.hoop,a,32),ringGlow:c(`ringGlow`,s.ringGlow,i,32),targetCore:c(`targetCore`,s.targetCore,i,16),targetGyro:c(`targetGyro`,s.targetGyro,n,16),thermal:c(`thermal`,s.thermal,a,48),pine:c(`pine`,s.pine,n,48,!0),rock:c(`rock`,s.rock,n,48,!0),hoodoo:c(`hoodoo`,s.hoodoo,n,48,!0),icePillar:c(`icePillar`,s.icePillar,n,48,!0)},this._poolList=Object.values(this.pools),this._nearOnlyDone=!1,this._castTier=null,this._sweep=(e,t)=>{e.seen!==this._frame&&t!==rs&&this._remove(t,e)}}setTerrain(e){this.terrain&&e!==this.terrain&&this._clearAll(),this.terrain=e}reset(e,t){this.terrain=e.terrain,this._clearAll(),this.syncRecordArch(t||0)}_clearAll(){for(let e of Wo)this.layers[e].clear();this.entities.clear(),this.recordDist=0}_build(e,t,n){let r={lit:new We,decal:new We,glow:new We,label:new We},i=this.terrain;switch(e){case`feature`:it(r,i,t);break;case`mini`:Ze(r,i,t);break;case`chasm`:ft(r,i,t,vo);break;case`zone`:ht(r,i,t,this.atlas.slotForZone(t.zoneId));break;case`pad`:pt(r,i,t,n);break;case`gate`:st(r,i,t,n);break;case`needle`:ut(r,i,t,n);break;case`record`:$e(r,i,t,yo);break;case`flank`:Mo(r,i,t.fork,t.piece);break;case`target`:i.getBiomeInfo(t.s).biome.id!==`chasm`&&Uo(r,i,t,et)}let a={};for(let e of Wo)a[e]=r[e].empty?null:r[e].build();return a}_touch(e,t,n,r=!1){let i=this.entities.get(e);if(!i){let a=this._build(t,n,!1);i={kind:t,entries:{},alt:null,flashed:!1,seen:0};for(let e of Wo)i.entries[e]=a[e]?this.layers[e].add(a[e]):null;if(r){let e=this._build(t,n,!0);i.alt={};for(let t of Wo)i.alt[t]=e[t]?e[t].col:null}this.entities.set(e,i)}return i.seen=this._frame,i}_flash(e){if(!e.flashed&&e.alt){e.flashed=!0;for(let t of Wo)e.alt[t]&&e.entries[t]&&this.layers[t].recolor(e.entries[t],e.alt[t])}}_remove(e,t){for(let e of Wo)t.entries[e]&&this.layers[e].remove(t.entries[e]);this.entities.delete(e)}syncRecordArch(e){let t=e&&e>=100?Math.round(e):0;if(t===this.recordDist)return;let n=this.entities.get(rs);if(n&&this._remove(rs,n),this.recordDist=t,!t||!this.terrain)return;this.atlas.setRecord(t);let r=this._build(`record`,t,!1),i={kind:`record`,entries:{},alt:null,flashed:!1,seen:1/0};for(let e of Wo)i.entries[e]=r[e]?this.layers[e].add(r[e]):null;this.entities.set(rs,i)}_syncMerged(e){for(let t of e.features||Go)this._touch(t.id,`feature`,t);let t=this._flankAll===!0&&null;for(let n of e.forks||Go)for(let e=0;e<7;e++){let r=is(n.id,e),i=this.entities.get(r);i?i.seen=this._frame:t||(this._touch(r,`flank`,{fork:n,piece:e}),t===!1&&(t=!0))}for(let t of e.chasmLaunchers||Go)this._touch(t.id,`chasm`,t);for(let t of e.zoneGates||Go)this._touch(t.id,`zone`,t);for(let t of e.miniKickers||Go)this._touch(t.id,`mini`,t);for(let t of e.pads||Go){let e=this._touch(t.id,`pad`,t,!0);(t.triggered||t.butterAwarded)&&this._flash(e)}for(let t of e.slalomGates||Go){let e=this._touch(t.id,`gate`,t,!0);t.passed&&this._flash(e)}for(let t of e.skyEvents||Go){if(t.kind===`target`){this._touch(t.id,`target`,t);continue}if(t.kind!==`needle`)continue;let e=this._touch(t.id,`needle`,t,!0);t.triggered&&this._flash(e)}this.entities.forEach(this._sweep)}_syncDynamic(e,t,n){let r=this.terrain,i=this.pools,a=this._poolList;for(let e=0;e<a.length;e++)a[e].begin();for(let n of e.features||Go){let e=-Math.atan(r.centerXSlope(n.s));if(n.type===`pipe`&&n.stars)for(let a of n.stars)a.collected||(tt(r,a.s,a.u,a.h,Z),i.star.push(Z.x,Z.y,Z.z,0,e+t*2.6+a.id,0));else if(n.type===`rings`&&n.rings)for(let e of n.rings)this._ring(e,t,1.4);else if(n.type===`smash`&&n.crates)for(let a of n.crates)a.smashed||(tt(r,a.s,a.u,1.3,Z),a.isRepairShard?i.repair.push(Z.x,Z.y,Z.z,0,t*1.4,0,1.15):i.crate.push(Z.x,Z.y,Z.z,0,e+a.id%3*.12-.12,0,1.15))}for(let n of e.chasmLaunchers||Go)for(let e of n.rings||Go)this._ring(e,t,1.2);for(let t of e.obstacles||Go){if(t.smashed)continue;tt(r,t.s,t.u,0,Z);let e=t.id*1.7%6.283;t.kind===`crate`?i.crate.push(Z.x,Z.y+1.05,Z.z,0,e,0,2.1/2.2):t.kind===`pine`?i.pine.push(Z.x,Z.y,Z.z,0,e,0,.95):t.kind===`hoodoo`?i.hoodoo.push(Z.x,Z.y,Z.z,0,e,0,.92):t.kind===`icePillar`?i.icePillar.push(Z.x,Z.y,Z.z,0,e,0):i.rock.push(Z.x,Z.y,Z.z,0,e,0)}let o=(typeof n.s==`number`?n.s:-1/0)-.3;for(let n of e.pickups||Go)n.collected||n.s<o||(tt(r,n.s,n.u,n.h,Z),i.gem.push(Z.x,Z.y,Z.z,Math.sin(t*2.5+n.s)*.25,t*3+n.s*.2,0));for(let n of e.skyEvents||Go)if(n.kind===`thermal`){et(r,n.s,n.u,n.h,Z);let e=Z.y-6,a=this.ctx.camera,o=a?Math.atan2(a.position.x-Z.x,a.position.z-Z.z):-Math.atan(r.centerXSlope(n.s));for(let n=0;n<4;n++){let r=(t*.55+n/4)%1;i.thermal.push(Z.x,e+r*22,Z.z,0,o,0,.7+r*.5)}}else if(n.kind===`target`&&!n.triggered){et(r,n.s,n.u,n.h,Z);let e=-Math.atan(r.centerXSlope(n.s));i.targetCore.push(Z.x,Z.y,Z.z,0,t*2.2,0),i.targetGyro.push(Z.x,Z.y,Z.z,0,e,t*.9+n.id)}for(let e=0;e<a.length;e++)a[e].end()}_ring(e,t,n){if(e.collected)return;let r=this.terrain;et(r,e.s,e.u,e.h,Z);let i=-Math.atan(r.centerXSlope(e.s));this.pools.hoop.push(Z.x,Z.y,Z.z,0,i,t*n*.5+e.id,e.radius),this.pools.ringGlow.push(Z.x,Z.y,Z.z,0,i,0,e.radius)}_tierShadows(){let e=this.ctx.tier?this.ctx.tier.id:`high`;if(e===this._castTier)return;this._castTier=e;let t=Xo[e]||Xo.medium;Ko.uCourseHT.value.set(t[0],t[1],t[2],0),es.uCourseNear.value.z=Math.max(4,Tr.uApexDot.value.x*t[0]),this.layers.lit.mesh.castShadow=e!==`low`;for(let t of[`crate`,`repair`,`pine`,`rock`,`hoodoo`,`icePillar`])this.pools[t].mesh.castShadow=e!==`low`}update(e,t){if(this.terrain&&e.terrain===this.terrain||this.setTerrain(e.terrain),this._frame++,!this._nearOnlyDone&&this.ctx.lighting&&this.ctx.lighting.nearCascadeOnly){for(let e of[`crate`,`repair`,`pine`,`rock`,`hoodoo`,`icePillar`])this.ctx.lighting.nearCascadeOnly(this.pools[e].mesh);this._nearOnlyDone=!0}this._tierShadows();let n=e.course;this._syncMerged(n);for(let e of Wo)if(this.layers[e].packing){this.layers[e].step(6e3);break}this._syncDynamic(n,e.time||0,e),typeof e.bestDist==`number`&&this.syncRecordArch(e.bestDist)}buildAllNow(e){if(this.terrain&&e.terrain===this.terrain){this._flankAll=!0,this._syncMerged(e.course),this._flankAll=!1;for(let e of Wo)for(;this.layers[e].packing;)this.layers[e].step(1e9)}}stats(){let e={};for(let t of Wo)e[t]=Math.round(this.layers[t].drawTris);for(let t in this.pools)e[t]=Math.round(this.pools[t].tris);return e}},os={alpine:()=>i(()=>import(`./alpine-63tf59tf.js`),__vite__mapDeps([0,1,2,3,4,5,6]),import.meta.url),canyon:()=>i(()=>import(`./canyon-BD9y5YA7.js`),__vite__mapDeps([7,2,1,3,5,6]),import.meta.url),chasm:()=>i(()=>import(`./chasm-P_3mhOWN.js`),__vite__mapDeps([8,1,9,2,3]),import.meta.url),sunset:()=>i(()=>import(`./sunset-D88RZ5CC.js`),__vite__mapDeps([10,1,2,3,9,5,6,4]),import.meta.url)},ss=class{constructor(e){this.ctx=e,this.kits=[],this.byId={},this.terrain=null,this.lastGame=null,x(e=>this._load(e))}_load(e){let t=os[e];return!t||this.byId[e]!==void 0?null:(this.byId[e]=null,y(t().then(t=>{let n=t.createKit(this.ctx);this.byId[e]=n,this.kits.push(n),this.terrain&&n.setTerrain(this.terrain),this.lastGame&&n.update(this.lastGame,0)})))}setTerrain(e){this.terrain=e;for(let t of this.kits)t.setTerrain(e)}update(e,t){this.lastGame=e;for(let n of this.kits)n.update(e,t)}frame(e){for(let t of this.kits)t.frame(e)}},cs={high:6,medium:3,low:2},ls=class{constructor(e){this.ctx=e,this.view=new r(e.scene),this.view.root.name=`next:legacyRiders`,this.view.root.userData.budget=`legacyRiders`,this._frame=0}update(e,t){this.view.update(e,t),this._frame&31||f(this.view.root),this._capToyHeroes(),this._frame++}_capToyHeroes(){let e=this.view.animHeroes;if(!e||!e.length)return;let t=(this.ctx.scaler?this.ctx.scaler.tier:this.ctx.tier||{}).id||`high`,n=cs[t]??6,r=t===`high`;for(let t=0;t<e.length;t++){let i=e[t];if(!i)continue;let a=i.rig.root;if(a.userData.budget=`remoteToy`,this._frame&31||f(a),a.visible){if(t>=n){a.visible=!1;let e=this.view.pool[t];e&&e.rotPivot&&(e.rotPivot.visible=!0)}else(this._frame&15)==t%16&&a.traverse(e=>{(e.isMesh||e.isSkinnedMesh)&&(e.castShadow=r)})}}}},us=.07,ds=6,fs=new U,ps=new U,ms=new M,hs=new he;function gs(e,t){let n=e.attributes.position;if(!n)return null;e.boundingBox||e.computeBoundingBox();let r=e.boundingBox,i=Math.max(r.max.x-r.min.x,r.max.y-r.min.y,r.max.z-r.min.z,1e-6),a=Math.max(1e-5,Math.min(t,i/ds)),o=Math.ceil(i/a)+2,s=n.count,c=new Int32Array(s),l=new Map,u=[];for(let e=0;e<s;e++){let t=n.getX(e),i=n.getY(e),s=n.getZ(e),d=Math.floor((t-r.min.x)/a)+o*(Math.floor((i-r.min.y)/a)+o*Math.floor((s-r.min.z)/a)),f=l.get(d);f===void 0&&(f=l.size,l.set(d,f),u.push(0,0,0,0)),c[e]=f,u[f*4]+=t,u[f*4+1]+=i,u[f*4+2]+=s,u[f*4+3]++}let d=l.size,f=new Float32Array(d*3);for(let e=0;e<d;e++){let t=u[e*4+3];f[e*3]=u[e*4]/t,f[e*3+1]=u[e*4+1]/t,f[e*3+2]=u[e*4+2]/t}let p=e.index,m=Math.max(0,e.drawRange.start),h=p?p.count:s,g=Math.min(h,m+e.drawRange.count),_=[],v=new Set;for(let e=m;e+2<g;e+=3){let t=c[p?p.getX(e):e],n=c[p?p.getX(e+1):e+1],r=c[p?p.getX(e+2):e+2];if(t===n||n===r||t===r)continue;let i=Math.min(t,n,r),a=Math.max(t,n,r),o=t+n+r-i-a,s=(i*d+o)*d+a;v.has(s)||(v.add(s),_.push(t,n,r))}if(!_.length)return null;let y=new he;return y.setAttribute(`position`,new G(f,3)),y.setIndex(d>65535?new xe(_,1):new Te(_,1)),y.computeBoundingSphere(),y}var _s=class{constructor(){this.enabled=!1,this.material=new je({side:2,colorWrite:!1}),this.material.name=`riderShadowProxy`,this.material.userData.__adopted=!0,this.proxies=new Map,this.geos=new WeakMap,this._stamp=0}sync(e,t){if(!e)return;if(!t){this.enabled&&this._disable();return}this.enabled=!0;let n=++this._stamp;e.traverse(e=>{if(!e.isMesh||e.userData.apexShadowProxy||e.isSkinnedMesh||e.isInstancedMesh)return;let t=this.proxies.get(e);e.castShadow&&(e.castShadow=!1,t||(t=this._makeProxy(e),this.proxies.set(e,t)),e.userData.apexShadowProxied=!0),t&&(t.userData.stamp=n,t.userData.srcGeo!==e.geometry&&this._setGeometry(t,e),t.parent!==e&&e.add(t))});for(let[e,t]of this.proxies)t.userData.stamp!==n&&(this.proxies.delete(e),t.parent&&t.parent.remove(t),this._release(t.geometry))}_release(e){if(e!==hs){for(let t of this.proxies.values())if(t.geometry===e)return;e.dispose()}}_makeProxy(e){let t=new ke(hs,this.material);return t.name=`${e.name||`mesh`}:shadowProxy`,t.layers.set(1),t.castShadow=!0,t.receiveShadow=!1,t.userData.apexShadowProxy=!0,t.userData.shadowOnly=!0,t.userData.stamp=this._stamp,this._setGeometry(t,e),e.add(t),t}_setGeometry(e,t){let n=t.geometry;e.userData.srcGeo=n;let r=this.geos.get(n);r===void 0&&(t.updateWorldMatrix(!0,!1),t.matrixWorld.decompose(ps,ms,fs),r=gs(n,us/Math.max(1e-4,(Math.abs(fs.x)+Math.abs(fs.y)+Math.abs(fs.z))/3)),this.geos.set(n,r)),e.geometry=r||hs,e.visible=!!r}_disable(){this.enabled=!1;let e=new Set;for(let[t,n]of this.proxies)t.userData.apexShadowProxied&&(t.castShadow=!0),t.userData.apexShadowProxied=!1,n.parent&&n.parent.remove(n),n.geometry!==hs&&e.add(n.geometry);this.proxies.clear();for(let t of e)t.dispose()}stats(){let e=0,t=0;for(let[n,r]of this.proxies){if(!r.visible||!r.geometry.index)continue;e+=r.geometry.index.count/3;let i=n.geometry.index;t+=(i?i.count:n.geometry.attributes.position.count)/3}return{proxies:this.proxies.size,tris:Math.round(e),sourceTris:Math.round(t)}}};function vs(e){e.vertexShader=e.vertexShader.replace(`#include <common>`,`#include <common>
varying vec2 vPuffUv;`).replace(`#include <begin_vertex>`,`#include <begin_vertex>
vPuffUv = uv * 2.0 - 1.0;`),e.fragmentShader=e.fragmentShader.replace(`#include <common>`,`#include <common>
varying vec2 vPuffUv;`).replace(`#include <clipping_planes_fragment>`,`#include <clipping_planes_fragment>
float puffR2 = dot( vPuffUv, vPuffUv );
if ( puffR2 > 1.0 ) discard;`).replace(`#include <normal_fragment_maps>`,`#include <normal_fragment_maps>
normal = vec3( vPuffUv.x, vPuffUv.y, sqrt( max( 1.0 - puffR2, 0.0 ) ) );
normal = normalize( normal + normalize( ( viewMatrix * vec4( uSunDir, 0.0 ) ).xyz ) * 0.85 + vec3( 0.0, 0.25, 0.0 ) );`)}var ys=class{constructor(e,t=400){this.cap=t;let n=t;this.px=new Float32Array(n),this.py=new Float32Array(n),this.pz=new Float32Array(n),this.vx=new Float32Array(n),this.vy=new Float32Array(n),this.vz=new Float32Array(n),this.age=new Float32Array(n),this.life=new Float32Array(n),this.size=new Float32Array(n),this.grow=new Float32Array(n),this.drag=new Float32Array(n),this.grav=new Float32Array(n),this.squash=new Float32Array(n),this.cr=new Float32Array(n),this.cg=new Float32Array(n),this.cb=new Float32Array(n),this.alive=new Uint8Array(n),this.cursor=0,this.live=0;let r=new R(2,2);r.deleteAttribute(`normal`),r.setAttribute(`normal`,new L([0,0,1,0,0,1,0,0,1,0,0,1],3));let i=m(`lambert`,{color:0xffffff});i.name=`fx:puff`,i.userData.noRim=!0,A(i,`fxPuff`,vs),this.mesh=new ne(r,i,t),this.mesh.name=`fx:puffs`,this.mesh.instanceMatrix.setUsage(ve),this.mesh.instanceColor=new re(new Float32Array(t*3),3),this.mesh.instanceColor.setUsage(ve),this.mesh.count=0,this.mesh.frustumCulled=!1,this.mesh.castShadow=!1,this.mesh.receiveShadow=!1,this.mesh.userData.budget=`fx`,e.add(this.mesh)}clear(){this.alive.fill(0),this.live=0,this.mesh.count=0}spawn(e,t,n,r,i,a,o,s,c,l=.5,u=1.6,d=3){let f=this.cursor;this.cursor=(f+1)%this.cap,this.alive[f]=1,this.px[f]=e,this.py[f]=t,this.pz[f]=n,this.vx[f]=r,this.vy[f]=i,this.vz[f]=a,this.age[f]=0,this.life[f]=Math.max(.05,s),this.size[f]=o,this.grow[f]=l,this.drag[f]=u,this.grav[f]=d,this.squash[f]=.84+Math.random()*.16,this.cr[f]=c.r,this.cg[f]=c.g,this.cb[f]=c.b}update(e,t){let n=t.matrixWorld.elements,r=n[0],i=n[1],a=n[2],o=n[4],s=n[5],c=n[6],l=n[8],u=n[9],d=n[10],f=n[12],p=n[13],m=n[14],h=this.mesh.instanceMatrix.array,g=this.mesh.instanceColor.array,_=0;for(let t=0;t<this.cap;t++){if(!this.alive[t])continue;let n=this.age[t]+=e,v=this.life[t];if(n>=v){this.alive[t]=0;continue}let y=Math.exp(-this.drag[t]*e);this.vx[t]*=y,this.vz[t]*=y,this.vy[t]=this.vy[t]*y-this.grav[t]*e;let b=this.px[t]+=this.vx[t]*e,x=this.py[t]+=this.vy[t]*e,S=this.pz[t]+=this.vz[t]*e,C=n/v,w=1;if(C<.16){let e=C/.16-1;w=1+2.2*e*e*e+1.2*e*e}let T=C>.6?(C-.6)/.4:0,E=1-T*T*(3-2*T),D=b-f,O=x-p,k=S-m,ee=Math.sqrt(D*D+O*O+k*k),A=ee<2?0:ee>7?1:(ee-2)/5,j=this.size[t]*w*(1+this.grow[t]*C)*E*A*A*(3-2*A);if(j<.01)continue;let M=j*this.squash[t],N=.5*j/Math.max(ee,.001),P=_*16;h[P]=r*j,h[P+1]=i*j,h[P+2]=a*j,h[P+3]=0,h[P+4]=o*M,h[P+5]=s*M,h[P+6]=c*M,h[P+7]=0,h[P+8]=l*j,h[P+9]=u*j,h[P+10]=d*j,h[P+11]=0,h[P+12]=b-D*N,h[P+13]=x-O*N,h[P+14]=S-k*N,h[P+15]=1;let F=_*3;g[F]=this.cr[t],g[F+1]=this.cg[t],g[F+2]=this.cb[t],_++}if(this.live=_,this.mesh.count=_,_){let e=this.mesh.instanceMatrix;e.clearUpdateRanges(),e.addUpdateRange(0,_*16),e.needsUpdate=!0;let t=this.mesh.instanceColor;t.clearUpdateRanges(),t.addUpdateRange(0,_*3),t.needsUpdate=!0}}},bs=.34,xs=.707;function Ss(){let e=[0,0,0],t=[0];for(let n=0;n<8;n++){let r=n*Math.PI/4;e.push(Math.cos(r),Math.sin(r),0),t.push(n&1?1:0)}let n=[];for(let e=0;e<8;e++)n.push(0,1+e,1+(e+1)%8);let r=new he;return r.setAttribute(`position`,new L(e,3)),r.setAttribute(`aInner`,new L(t,1)),r.setIndex(n),r}function Cs(e){e.vertexShader=e.vertexShader.replace(`#include <common>`,`#include <common>
attribute float aInner;
attribute float iShape;`).replace(`#include <begin_vertex>`,`#include <begin_vertex>
transformed.xy *= mix( 1.0, iShape, aInner );`)}var ws=class{constructor(e,t=420){this.cap=t;let n=t;this.px=new Float32Array(n),this.py=new Float32Array(n),this.pz=new Float32Array(n),this.vx=new Float32Array(n),this.vy=new Float32Array(n),this.vz=new Float32Array(n),this.age=new Float32Array(n),this.life=new Float32Array(n),this.size=new Float32Array(n),this.grav=new Float32Array(n),this.drag=new Float32Array(n),this.roll=new Float32Array(n),this.spin=new Float32Array(n),this.shape=new Float32Array(n),this.twinkle=new Uint8Array(n),this.cr=new Float32Array(n),this.cg=new Float32Array(n),this.cb=new Float32Array(n),this.alive=new Uint8Array(n),this.cursor=0,this.live=0;let r=Ss();this.shapeAttr=new re(new Float32Array(n),1),this.shapeAttr.setUsage(ve),r.setAttribute(`iShape`,this.shapeAttr);let i=m(`basic`,{color:0xffffff,side:2});i.name=`fx:bits`,A(i,`fxStar`,Cs),this.mesh=new ne(r,i,n),this.mesh.name=`fx:bits`,this.mesh.instanceMatrix.setUsage(ve),this.mesh.instanceColor=new re(new Float32Array(n*3),3),this.mesh.instanceColor.setUsage(ve),this.mesh.count=0,this.mesh.frustumCulled=!1,this.mesh.castShadow=!1,this.mesh.receiveShadow=!1,this.mesh.userData.budget=`fx`,e.add(this.mesh)}clear(){this.alive.fill(0),this.live=0,this.mesh.count=0}countTwinkles(){let e=0;for(let t=0;t<this.cap;t++)this.alive[t]&&this.twinkle[t]&&e++;return e}spawn(e,t,n,r,i,a,o,s,c,l=1,u=bs,d=12,f=.6,p=0){let m=this.cursor;this.cursor=(m+1)%this.cap,this.alive[m]=1,this.px[m]=e,this.py[m]=t,this.pz[m]=n,this.vx[m]=r,this.vy[m]=i,this.vz[m]=a,this.age[m]=0,this.life[m]=Math.max(.05,s),this.size[m]=o,this.grav[m]=d,this.drag[m]=f;let h=u<.5;this.roll[m]=h?Math.random()*6.283:0,this.spin[m]=h?(Math.random()-.5)*9:0,this.shape[m]=u,this.twinkle[m]=p,this.cr[m]=c.r*l,this.cg[m]=c.g*l,this.cb[m]=c.b*l}update(e,t){let n=t.matrixWorld.elements,r=n[0],i=n[1],a=n[2],o=n[4],s=n[5],c=n[6],l=n[8],u=n[9],d=n[10],f=n[12],p=n[13],m=n[14],h=this.mesh.instanceMatrix.array,g=this.mesh.instanceColor.array,_=this.shapeAttr.array,v=0;for(let t=0;t<this.cap;t++){if(!this.alive[t])continue;let n=this.age[t]+=e,y=this.life[t];if(n>=y){this.alive[t]=0;continue}let b=Math.exp(-this.drag[t]*e);this.vx[t]*=b,this.vz[t]*=b,this.vy[t]=this.vy[t]*b-this.grav[t]*e;let x=this.px[t]+=this.vx[t]*e,S=this.py[t]+=this.vy[t]*e,C=this.pz[t]+=this.vz[t]*e,w=n/y,T;this.twinkle[t]?(T=Math.sin(Math.PI*Math.min(1,w*1.15)),T*=T):T=(w<.1?w/.1:1)*(1-w*w);let E=x-f,D=S-p,O=C-m,k=Math.sqrt(E*E+D*D+O*O),ee=k<.8?0:k>2.5?1:(k-.8)/1.7,A=this.size[t]*T*ee;if(A<.004)continue;let j=this.roll[t]+this.spin[t]*n,M=Math.cos(j)*A,N=Math.sin(j)*A,P=v*16;h[P]=r*M+o*N,h[P+1]=i*M+s*N,h[P+2]=a*M+c*N,h[P+3]=0,h[P+4]=o*M-r*N,h[P+5]=s*M-i*N,h[P+6]=c*M-a*N,h[P+7]=0,h[P+8]=l*A,h[P+9]=u*A,h[P+10]=d*A,h[P+11]=0,h[P+12]=x,h[P+13]=S,h[P+14]=C,h[P+15]=1;let F=v*3;g[F]=this.cr[t],g[F+1]=this.cg[t],g[F+2]=this.cb[t],_[v]=this.shape[t],v++}if(this.live=v,this.mesh.count=v,v){let e=this.mesh.instanceMatrix;e.clearUpdateRanges(),e.addUpdateRange(0,v*16),e.needsUpdate=!0;let t=this.mesh.instanceColor;t.clearUpdateRanges(),t.addUpdateRange(0,v*3),t.needsUpdate=!0;let n=this.shapeAttr;n.clearUpdateRanges(),n.addUpdateRange(0,v),n.needsUpdate=!0}}},Q=e=>new H(e),Ts={snow:{puff:[Q(`#f6f0e6`),Q(`#f1e9dc`),Q(`#e6dcee`)],bit:[Q(`#ffffff`),Q(`#f1e9dc`)],sparkle:Q(`#fff6e2`),sparkleGain:1.25,sparkleMode:`glint`,trench:Q(`#c9bfe6`),trenchA:.85},dirt:{puff:[Q(`#ddb07a`),Q(`#cf9459`),Q(`#bd6a3c`)],bit:[Q(`#8e3f1c`),Q(`#b5532a`),Q(`#6e2f17`)],sparkle:Q(`#f2c886`),sparkleGain:.95,sparkleMode:`mote`,trench:Q(`#a8785e`),trenchA:.8},ice:{puff:[Q(`#f2f5fa`),Q(`#e1eaf6`),Q(`#d3d9f2`)],bit:[Q(`#e8f6ff`),Q(`#bfe4ff`)],sparkle:Q(`#c8eeff`),sparkleGain:1.4,sparkleMode:`glitter`,trench:Q(`#c3cdee`),trenchA:.8},sunset:{puff:[Q(`#f7e8d8`),Q(`#f1dccb`),Q(`#e8d2e2`)],bit:[Q(`#fff4ea`),Q(`#f3dcc8`)],sparkle:Q(`#ffdca6`),sparkleGain:1.2,sparkleMode:`glint`,trench:Q(`#d2b9d6`),trenchA:.85}};function Es(e){return e?e.id===`sunset`?Ts.sunset:Ts[e.surface]||Ts.snow:Ts.snow}var Ds=Q(`#f1e9dc`),Os=Q(`#35d6e8`),ks=Q(`#ffc93a`),As=[Q(`#7ff3ff`),Q(`#35d6e8`)],js=[Q(`#ffd23a`),Q(`#ff8a2a`)],Ms=[Q(`#35d6e8`),Q(`#ffd23a`),Q(`#f1e9dc`)],Ns=Q(`#f6f1e8`);function Ps(e){let t=Math.max(e.r,e.g,e.b),n=Math.min(e.r,e.g,e.b);return t>.001?(t-n)/t:0}var Fs=32,Is=1.6,Ls=13,Rs=`
attribute vec3 aDir;
attribute vec4 aInfo;
attribute vec3 aColor;
uniform float uNow;
uniform float uLife;
varying vec3 vCol;
varying float vAlpha;
varying float vSide;
varying vec3 vApWorldPos;
void main() {
  float age = (uNow - aInfo.x) / (uLife * max(aInfo.w, 0.05));
  float live = step(age, 1.0) * step(-0.01, age);
  float k = clamp(1.0 - age, 0.0, 1.0);
  vec3 wp = position;
  vec3 toCam = cameraPosition - wp;
  float dc = length(toCam);
  vec3 side = cross(aDir, toCam);
  float sl = length(side);
  side = sl > 1e-5 ? side / sl : vec3(1.0, 0.0, 0.0);
  float nearF = smoothstep(1.2, 6.0, dc);
  float w = aInfo.z * pow(k, 0.65) * live * (0.35 + 0.65 * nearF);
  wp += side * aInfo.y * w * 0.5;
  vCol = aColor;
  vSide = aInfo.y;
  vAlpha = live * pow(k, 0.9) * nearF;
  vApWorldPos = wp;
  gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
}
`,zs=`
uniform vec3 uCream;
varying vec3 vCol;
varying float vAlpha;
varying float vSide;
${d}
void main() {
  if (vAlpha < 0.01) discard;
  float core = 1.0 - smoothstep(0.26, 0.36, abs(vSide));
  gl_FragColor = vec4(mix(vCol, uCream, core * 0.85), min(1.0, vAlpha * 1.15));
  ${k}
}
`,Bs=class{constructor(e,t=14,n=.6){this.trails=t,this.life=n;let r=t*Fs;this.data=new Float32Array(r*4*Ls);for(let e=0;e<r*4;e++)this.data[e*Ls+6]=-1e6,this.data[e*Ls+9]=1;let i=new ue(this.data,Ls);i.setUsage(ve),this.ib=i;let a=new he;a.setAttribute(`position`,new de(i,3,0)),a.setAttribute(`aDir`,new de(i,3,3)),a.setAttribute(`aInfo`,new de(i,4,6)),a.setAttribute(`aColor`,new de(i,3,10));let o=new(r*4>65535?Uint32Array:Uint16Array)(r*6);for(let e=0;e<r;e++){let t=e*4;o.set([t,t+1,t+2,t+2,t+1,t+3],e*6)}a.setIndex(new G(o,1)),a.boundingSphere=new le(new U,1e9),this.uniforms={...O(),uNow:{value:0},uLife:{value:n},uCream:{value:Ds.clone()}};let s=new Me({uniforms:this.uniforms,vertexShader:Rs,fragmentShader:zs,transparent:!0,depthWrite:!1,side:2});s.name=`fx:ribbon`,this.mesh=new ke(a,s),this.mesh.name=`fx:ribbons`,this.mesh.frustumCulled=!1,this.mesh.renderOrder=4,this.mesh.userData.budget=`fx`,e.add(this.mesh),this.cursor=new Int32Array(t),this.has=new Uint8Array(t),this.lx=new Float32Array(t),this.ly=new Float32Array(t),this.lz=new Float32Array(t),this.lt=new Float32Array(t),this.now=0,this._dirty=!1,this._lastTouched=new Float32Array(t).fill(-1e6)}clear(){for(let e=0;e<this.data.length/Ls;e++)this.data[e*Ls+6]=-1e6;this.has.fill(0),this.ib.clearUpdateRanges(),this.ib.needsUpdate=!0}breakTrail(e){this.has[e]=0}busy(e){return this.now-this._lastTouched[e]<this.life}_writeQuad(e,t,n,r,i,a,o,s,c,l,u,d,f){let p=o-n,m=s-r,h=c-i,g=Math.sqrt(p*p+m*m+h*h)||1;p/=g,m/=g,h/=g;let _=(e*Fs+t)*4,v=this.data;for(let e=0;e<4;e++){let t=(_+e)*Ls,g=e>=2;v[t]=g?o:n,v[t+1]=g?s:r,v[t+2]=g?c:i,v[t+3]=p,v[t+4]=m,v[t+5]=h,v[t+6]=g?l:a,v[t+7]=e&1?1:-1,v[t+8]=u,v[t+9]=f,v[t+10]=d.r,v[t+11]=d.g,v[t+12]=d.b}this.ib.addUpdateRange(_*Ls,52),this._dirty=!0}point(e,t,n,r,i,a,o=1){if(this._lastTouched[e]=this.now,!this.has[e]){this.has[e]=1,this.lx[e]=t,this.ly[e]=n,this.lz[e]=r,this.lt[e]=this.now;return}let s=t-this.lx[e],c=n-this.ly[e],l=r-this.lz[e],u=s*s+c*c+l*l;u>400?(this.lx[e]=t,this.ly[e]=n,this.lz[e]=r,this.lt[e]=this.now):u<1e-6||(this._writeQuad(e,this.cursor[e],this.lx[e],this.ly[e],this.lz[e],this.lt[e],t,n,r,this.now,i,a,o),u>=Is*Is&&(this.cursor[e]=(this.cursor[e]+1)%Fs,this.lx[e]=t,this.ly[e]=n,this.lz[e]=r,this.lt[e]=this.now))}tick(e){this.now+=e,this.uniforms.uNow.value=this.now}flush(){let e=-1e9;for(let t=0;t<this.trails;t++)e=Math.max(e,this._lastTouched[t]);this.mesh.visible=this.now-e<this.life*1.05,this._dirty&&=(this.ib.needsUpdate=!0,!1)}},Vs=2;function Hs(){let e=new he;return e.setAttribute(`position`,new L([0,0,0,.3,.5,0,.3,-.5,0,1,0,0],3)),e.setIndex([0,2,1,1,2,3]),e}var Us=class{constructor(e,t=12){this.n=t,this.group=new ce,this.group.name=`fx:speedLines`,this.group.userData.budget=`fx`;let n=m(`basic`,{color:Ns,transparent:!0,opacity:0,depthTest:!1,depthWrite:!1,side:2});n.name=`fx:streak`,this.mat=n,this.mesh=new ne(Hs(),n,t),this.mesh.name=`fx:streaks`,this.mesh.instanceMatrix.setUsage(ve),this.mesh.count=0,this.mesh.frustumCulled=!1,this.mesh.renderOrder=20,this.group.add(this.mesh),e.add(this.group),this.ang=new Float32Array(t),this.ph=new Float32Array(t),this.rate=new Float32Array(t),this.len=new Float32Array(t);for(let e=0;e<t;e++)this._respawn(e,Math.random());this.intensity=0,this.target=0}_respawn(e,t=0){let n=e&1?0:Math.PI;this.ang[e]=n+(Math.random()-.5)*1.9,this.ph[e]=t,this.rate[e]=2.2+Math.random()*1.6,this.len[e]=.55+Math.random()*.5}setTarget(e){this.target=e}clear(){this.intensity=0,this.target=0,this.mesh.count=0}update(e,t){this.intensity+=(this.target-this.intensity)*Math.min(1,e*6);let n=this.intensity;if(!t||n<.03){this.mesh.count=0;return}this.group.position.copy(t.position),this.group.quaternion.copy(t.quaternion),this.group.updateMatrixWorld(!0);let r=Vs*Math.tan(t.fov*Math.PI/360),i=r*t.aspect,a=Math.max(2,Math.round(this.n*Math.min(1,.35+n))),o=this.mesh.instanceMatrix.array,s=0;for(let t=0;t<a;t++){this.ph[t]+=e*this.rate[t]*(.7+n),this.ph[t]>=1&&this._respawn(t);let a=this.ph[t],c=this.ang[t],l=Math.cos(c),u=Math.sin(c),d=.8+.22*a,f=l*i*d,p=u*r*d,m=Math.sin(Math.PI*a),h=this.len[t]*r*.55*m*(.6+.6*n),g=r*.012*(.6+.6*n)*m;if(h<.001)continue;let _=s*16;o[_]=-l*h,o[_+1]=-u*h,o[_+2]=0,o[_+3]=0,o[_+4]=u*g,o[_+5]=-l*g,o[_+6]=0,o[_+7]=0,o[_+8]=0,o[_+9]=0,o[_+10]=1,o[_+11]=0,o[_+12]=f,o[_+13]=p,o[_+14]=-2,o[_+15]=1,s++}this.mesh.count=s,this.mat.opacity=Math.min(.75,.25+n*.6);let c=this.mesh.instanceMatrix;c.clearUpdateRanges(),c.addUpdateRange(0,s*16),c.needsUpdate=!0}},Ws={high:{spray:12,trails:6,rate:1,sparkles:40},medium:{spray:8,trails:6,rate:.85,sparkles:30},low:{spray:5,trails:3,rate:.7,sparkles:18}},Gs=12,Ks=6,$=Math.random,qs=e=>e[$()*e.length|0],Js=class{constructor(e){this.ctx=e;let t=e.scene;this.puffs=new ys(t,400),this.bits=new ws(t,420),this.ribbons=new Bs(t,14,.6),this.lines=new Us(t,12),this.objects=[this.puffs.mesh,this.bits.mesh,this.ribbons.mesh,this.lines.group],this.fx=Ts.snow,this.rider=null,this.accent=Os.clone(),this._accentKey=null,this._frame=0,this._emitted=!1,this.fwd=new U(0,0,-1),this.right=new U(1,0,0),this.vel=new U,this._c=new H,this._c2=new H,this.acc={spray:0,bits:0,rail:0,boost:0},this.remoteAcc=new Float32Array(256),this.selIdx=new Int32Array(Gs),this.selD=new Float32Array(Gs),this.wingIdx=new Int32Array(Ks),this.wingD=new Float32Array(Ks),this.slotOwner=new Int32Array(Ks).fill(-1),this.slotSeen=new Uint8Array(Ks),this.slotColor=Array.from({length:Ks},()=>new H),this.slotColorKey=Array(Ks).fill(null)}get caps(){let e=this.ctx.tier;return Ws[e&&e.id||`high`]||Ws.high}setLocalRider(e){this.rider=e,this._accentKey=null}clear(){this.puffs.clear(),this.bits.clear(),this.ribbons.clear(),this.lines.clear(),this.slotOwner.fill(-1),this.remoteAcc.fill(0);for(let e in this.acc)this.acc[e]=0}_syncAccent(){let e=this.rider&&this.rider.outfit,t=e&&e.colourway;if(t===this._accentKey)return;this._accentKey=t;let n=t?bt(t):null;n&&n.accent?this.accent.set(n.accent).lerp(Ds,.12):this.accent.copy(Os)}_frameAt(e,t,n,r){let i=e.centerXSlope(t),a=e.baseYSlope(t);n.set(i,a,-1).normalize(),r.set(1,0,i).normalize()}_spray(e,t,n,r,i,a,o,s,c,l,u,d,f=1){let p=this.fx,m=p===Ts.dirt,h=c*(.22+$()*.35),g=.15+$()*.45,_=.8+$()*.1,v=c*(1.6+u*4+$()*2.2)-l*2.5,y=m?1.4+$()*1.8+u*1.2:1.8+$()*2.2+u*2.4,b=(m?.2+$()*.18:.15+$()*.15+u*.08)*d,x=(m?.75+$()*.4:.45+$()*.3)*f,S=this.fwd;this.puffs.spawn(e+o*h-S.x*g,t+.1+$()*.15,n+s*h-S.z*g,r*_+o*v,i*_+y,a*_+s*v,b,x,qs(p.puff),m?1.7:1,m?1:1.35,m?.6:5)}_chip(e,t,n,r,i,a,o,s,c,l){let u=this.fx,d=u===Ts.dirt,f=u===Ts.ice,p=c*(2+$()*4+l*3),m=.82;this.bits.spawn(e+o*c*.3,t+.15,n+s*c*.3,r*m+o*p+($()-.5)*2,i*m+2.8+$()*3.5,a*m+s*p,d?.07+$()*.06:.06+$()*.05,.4+$()*.25,qs(u.bit),f?1.3:1,d?xs:f?bs:xs,16,.4)}burst(e,t,n,r,{color:i=0xffffff,speed:a=8,up:o=6,size:s=.9,life:c=.55,gravity:l=18}={}){let u=this._c.set(i),d=Ps(u)>.32,f=this.fx,p=this.vel.x*.8,m=this.vel.y*.5,h=this.vel.z*.8,g=Math.min(1.6,Math.max(.6,s/.9)),_=d?Math.min(10,Math.max(4,Math.round(r*.35))):Math.min(16,Math.max(6,Math.round(r*.7))),v=$()*6.283;for(let r=0;r<_;r++){let i=v+r/_*6.283+($()-.5)*.3,s=Math.cos(i),l=Math.sin(i),y=a*(.4+$()*.22),b=d?this._c2.copy(qs(f.puff)).lerp(u,.45):qs(f.puff);this.puffs.spawn(e+s*.45,t+.12+$()*.15,n+l*.45,p+s*y,m+o*(.12+$()*.18),h+l*y,(.3+$()*.16)*g,Math.max(.42,c*(.9+$()*.45)),b,.65,2.4,1.5)}let y=Math.min(28,Math.round(d?r*.7:r*.25));for(let r=0;r<y;r++){let r=$()*6.283,i=a*(.35+$()*.7);this.bits.spawn(e+($()-.5)*.5,t+.2+$()*.4,n+($()-.5)*.5,p+Math.cos(r)*i,m+o*(.5+$()*.7),h+Math.sin(r)*i,(d?.13+$()*.08:.07+$()*.05)*g,c*(.85+$()*.5),d?u:qs(f.bit),d?1.2:1,d?bs:xs,l*.8,.7)}}emitContinuous(e,t,n){if(this._emitted=!0,!e||!e.terrain)return;this._frame&63||this._syncAccent();let r=e.terrain;this.fx=Es(e.getBiomeInfo().biome);let i=this.caps,a=this.fwd,o=this.right;this._frameAt(r,e.s,a,o);let s=e.speed||0;this.vel.copy(a).multiplyScalar(s);let c=s*3.6,l=Math.max(0,Math.min(1,(c-125)/90));c>110&&e.boosting&&(l+=.3),e.apexActiveT>0&&(l+=.25),this.lines.setTarget(Math.min(1,l));let u=t.x,d=t.y,f=t.z,p=this.vel.x,m=this.vel.y,h=this.vel.z,g=o.x,_=o.z,v=Math.min(1,e.carveIntensity||0),y=e.steerSmooth||0,b=y>=0?-1:1,x=i.rate;if(e.mode===`ground`&&(e.h||0)<=.3&&s>14&&!r.getChasmInfo(e.s).inChasm){let t=this.fx===Ts.dirt,r=(t?34+30*v:30+60*v)*x*Math.min(1.3,s/40);this.acc.spray+=r*n;let i=e.vehicle===`ski`;for(;this.acc.spray>=1;){--this.acc.spray;let e=i&&$()<.35?-b:b;this._spray(u,d,f,p,m,h,g,_,e,y,v,1)}let a=(t?12+14*v:this.fx===Ts.ice?10:v>.3?10*v:0)*x;for(this.acc.bits+=a*n;this.acc.bits>=1;)--this.acc.bits,this._chip(u,d,f,p,m,h,g,_,b,v)}else this.acc.spray=this.acc.bits=0;if(e.mode===`rail`)for(this.acc.rail+=45*n;this.acc.rail>=1;){--this.acc.rail;let e=($()-.5)*9;this.bits.spawn(u+($()-.5)*.3,d+.05,f+($()-.5)*.3,p*.7+g*e,m*.7+2+$()*4.5,h*.7+_*e,.09+$()*.06,.28+$()*.18,qs(Ms),1.25,bs,16,.5)}if(e.boosting||e.apexActiveT>0){let t=e.apexActiveT>0;for(this.acc.boost+=26*x*n;this.acc.boost>=1;)--this.acc.boost,this.bits.spawn(u-a.x*.7+($()-.5)*.5,d+.45+($()-.5)*.4,f-a.z*.7+($()-.5)*.5,p*.72+($()-.5)*1.5,m*.72+($()-.5)*1.2,h*.72+($()-.5)*1.5,.1+$()*.07,.24+$()*.1,qs(t?js:As),1.3,$()<.5?bs:xs,0,.4)}let S=this.ribbons;if(e.vehicle===`wing`&&e.mode===`air`){let t=e.proximityActive?ks:this.accent;S.point(0,u-g*1.15,d+1.35,f-_*1.15,.26,t,1),S.point(1,u+g*1.15,d+1.35,f+_*1.15,.26,t,1)}else S.breakTrail(0),S.breakTrail(1);this._emitRemote(e,u,d,f,n,i)}_emitRemote(e,t,n,r,i,a){let o=e.rivals,s=this.ribbons;if(!o||!o.length){for(let e=0;e<Ks;e++)this.slotOwner[e]>=0&&(s.breakTrail(2+e*2),s.breakTrail(3+e*2),this.slotOwner[e]=-1);return}let c=e.terrain,l=Math.min(Gs,a.spray),u=Math.min(Ks,a.trails),d=0,f=0;for(let i=0;i<o.length;i++){let a=o[i],s=a.s-e.s;if(s<-8||s>130||(a.downedT||0)>0)continue;let p=a.h||0,m=c.centerX(a.s)+a.u,h=c.baseY(a.s)+c.crossOffset(a.s,a.u)+p,g=-a.s,_=m-t,v=h-n,y=g-r,b=_*_+v*v+y*y;if(a.vehicle===`wing`&&p>.5){if(b>16900||u===0)continue;f=Ys(this.wingIdx,this.wingD,f,u,i,b)}else if(p<=.3){if(b>5625||l===0)continue;d=Ys(this.selIdx,this.selD,d,l,i,b)}}let p=this.fwd,m=this.right,h=a.rate;for(let e=0;e<d;e++){let t=this.selIdx[e],n=o[t],r=n.speed||30;if(r<12||c.getChasmInfo(n.s).inChasm)continue;this._frameAt(c,n.s,p,m);let a=c.centerX(n.s)+n.u,s=c.baseY(n.s)+c.crossOffset(n.s,n.u),l=-n.s,u=Math.max(-1,Math.min(1,(n.vu||0)*.35)),d=u>=0?-1:1,f=(12+(n.boosting?6:0))*h,g=t&255;for(this.remoteAcc[g]+=f*i;this.remoteAcc[g]>=1;)--this.remoteAcc[g],this._spray(a,s,l,p.x*r,p.y*r,p.z*r,m.x,m.z,d,u,.2,.75,.6)}this.slotSeen.fill(0);for(let e=0;e<f;e++){let t=this.wingIdx[e],n=-1;for(let e=0;e<Ks;e++)this.slotOwner[e]===t&&(n=e);n>=0&&(this.slotSeen[n]=1)}for(let e=0;e<Ks;e++)this.slotOwner[e]>=0&&!this.slotSeen[e]&&(s.breakTrail(2+e*2),s.breakTrail(3+e*2),this.slotOwner[e]=-1);for(let e=0;e<f;e++){let t=this.wingIdx[e],n=o[t],r=-1;for(let e=0;e<Ks;e++)this.slotOwner[e]===t&&(r=e);if(r<0){for(let e=0;e<Ks&&r<0;e++)this.slotOwner[e]<0&&!s.busy(2+e*2)&&(r=e);for(let e=0;e<Ks&&r<0;e++)this.slotOwner[e]<0&&(r=e);if(r<0)continue;this.slotOwner[r]=t,s.breakTrail(2+r*2),s.breakTrail(3+r*2)}let i=n.color||null;this.slotColorKey[r]!==i&&(this.slotColorKey[r]=i,i?this.slotColor[r].set(i).lerp(Ds,.15):this.slotColor[r].copy(Os)),this._frameAt(c,n.s,p,m);let a=c.centerX(n.s)+n.u,l=c.baseY(n.s)+c.crossOffset(n.s,n.u)+(n.h||0),u=-n.s,d=this.slotColor[r];s.point(2+r*2,a-m.x*1.2,l+.6,u-m.z*1.2,.16,d,.55),s.point(3+r*2,a+m.x*1.2,l+.6,u+m.z*1.2,.16,d,.55)}}_ambient(e,t){if(!e||!e.terrain)return;let n=this.caps.sparkles,r=this.bits.countTwinkles(),i=this.fx,a=e.terrain,o=t.position,s=-o.z;for(let e=0;e<3&&r<n;e++,r++){let e=s+4+$()*38,t=($()*2-1)*14,n=a.centerX(e)+t,r=-e;if(i.sparkleMode===`glint`){let o=a.groundY(e,t)+.1;this.bits.spawn(n,o,r,0,0,0,.09+$()*.08,.6+$()*.7,i.sparkle,i.sparkleGain,bs,0,0,1)}else if(i.sparkleMode===`mote`){let o=a.groundY(e,t)+.4+$()*3.5;this.bits.spawn(n,o,r,($()-.5)*.6,.25+$()*.3,($()-.5)*.6,.05+$()*.04,1.4+$()*1.2,i.sparkle,i.sparkleGain,xs,0,0,1)}else{let e=o.y-3+$()*8;this.bits.spawn(n,e,r,($()-.5)*.4,-.2-$()*.3,($()-.5)*.4,.07+$()*.06,.8+$()*.7,i.sparkle,i.sparkleGain,bs,0,0,1)}}}update(e,t,n){this._frame++;let r=this._emitted;this._emitted=!1,r||(this.lines.setTarget(0),n&&n.terrain&&n.getBiomeInfo&&(this.fx=Es(n.getBiomeInfo().biome))),this.ribbons.tick(e),t&&(this._ambient(n,t),this.puffs.update(e,t),this.bits.update(e,t),this.lines.update(e,t),this.ribbons.flush())}};function Ys(e,t,n,r,i,a){if(n===r&&a>=t[r-1])return n;let o=n<r?n:r-1;for(;o>0&&t[o-1]>a;)e[o]=e[o-1],t[o]=t[o-1],o--;return e[o]=i,t[o]=a,n<r?n+1:n}var Xs=480,Zs=6,Qs=3,$s=.3,ec=.06,tc=`
attribute vec4 aTint;
varying vec4 vTint;
varying float vDist;
void main() {
  vTint = aTint;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vDist = length(wp.xyz - cameraPosition);
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`,nc=`
varying vec4 vTint;
varying float vDist;
void main() {
  float a = vTint.a * (1.0 - smoothstep(90.0, 160.0, vDist));
  gl_FragColor = vec4(mix(vec3(1.0), vTint.rgb, a), 1.0);
}
`,rc=class{constructor(e,t=null){this.ground=t,this.pos=new Float32Array(Xs*Zs*3),this.tint=new Float32Array(Xs*Zs*4),this.age=new Float32Array(Xs),this.on=new Uint8Array(Xs),this.base=new Float32Array(Xs*4);let n=new he;this.posAttr=new G(this.pos,3).setUsage(ve),this.tintAttr=new G(this.tint,4).setUsage(ve),n.setAttribute(`position`,this.posAttr),n.setAttribute(`aTint`,this.tintAttr),n.boundingSphere=new le(new U,1e9);let r=new Me({vertexShader:tc,fragmentShader:nc,transparent:!0,depthWrite:!1,blending:4,premultipliedAlpha:!0,side:2,polygonOffset:!0,polygonOffsetFactor:-4,polygonOffsetUnits:-4});r.name=`fx:trench`,this.mesh=new ke(n,r),this.mesh.name=`fx:trench`,this.mesh.frustumCulled=!1,this.mesh.renderOrder=2,this.mesh.userData.budget=`fx`,e.add(this.mesh),this.cursor=0,this.live=0,this.hasPrev=!1,this.prevS=0,this.prevU=0,this.prevVehicle=null,this.edges=[new Float32Array(6),new Float32Array(6)],this.edgeOk=[!1,!1],this._e=new Float32Array(6)}clear(){this.on.fill(0),this.pos.fill(0),this.tint.fill(0),this.posAttr.needsUpdate=!0,this.tintAttr.needsUpdate=!0,this.cursor=0,this.live=0,this.mesh.visible=!1,this.hasPrev=!1,this.prevVehicle=null,this.edgeOk[0]=this.edgeOk[1]=!1}_h(e,t,n){let r=e.groundY(t,n);if(this.ground&&this.ground.heightAt){let e=this.ground.heightAt(t,n);if(Number.isFinite(e))return Math.max(r,e)}return r}_edge(e,t,n,r,i){let a=e.centerX(t),o=this._h(e,t,n);i[0]=a+n-r,i[1]=Math.max(this._h(e,t,n-r),o-.04)+ec,i[2]=-t,i[3]=a+n+r,i[4]=Math.max(this._h(e,t,n+r),o-.04)+ec,i[5]=-t}_stamp(e,t,n,r){let i=this.cursor;this.cursor=(i+1)%Xs;let a=this.pos,o=i*Zs*3;a[o]=e[0],a[o+1]=e[1],a[o+2]=e[2],a[o+3]=e[3],a[o+4]=e[4],a[o+5]=e[5],a[o+6]=t[0],a[o+7]=t[1],a[o+8]=t[2],a[o+9]=e[3],a[o+10]=e[4],a[o+11]=e[5],a[o+12]=t[3],a[o+13]=t[4],a[o+14]=t[5],a[o+15]=t[0],a[o+16]=t[1],a[o+17]=t[2],this.on[i]=1,this.age[i]=0,this.base[i*4]=n.r,this.base[i*4+1]=n.g,this.base[i*4+2]=n.b,this.base[i*4+3]=r;let s=this.tint;for(let e=0;e<Zs;e++){let t=(i*Zs+e)*4;s[t]=n.r,s[t+1]=n.g,s[t+2]=n.b,s[t+3]=r}this.live++,this._posDirty=!0}update(e,t,n){this.hasPrev&&(e.s<this.prevS-5||e.s>this.prevS+30)&&this.clear();let r=0,i=this.tint;for(let e=0;e<Xs;e++){if(!this.on[e])continue;let t=this.age[e]+=n,a=e*Zs*4,o=0;if(t>=Qs)this.on[e]=0;else{let n=Math.max(0,(t/Qs-.5)/.5);o=this.base[e*4+3]*(1-n*n),r++}for(let t=0;t<Zs;t++)i[a+t*4]=this.base[e*4],i[a+t*4+1]=this.base[e*4+1],i[a+t*4+2]=this.base[e*4+2],i[a+t*4+3]=o}(r||this.live)&&(this.tintAttr.needsUpdate=!0),this.live=r;let a=e.terrain.getChasmInfo(e.s),o=e.mode===`ground`&&e.h<=.25&&!a.inChasm;if((!o||this.prevVehicle!==e.vehicle)&&(this.hasPrev=!1,this.edgeOk[0]=this.edgeOk[1]=!1,this.prevVehicle=e.vehicle,!o))return this._finish();let s=e.s-this.prevS;if(this.hasPrev&&s<$s)return this._finish();let c=Es(e.terrain.getBiomeInfo(e.s).biome),l=Math.min(1,e.carveIntensity||0),u=c.trenchA*(.85+.15*l),d=e.vehicle,f,p,m,h;d===`ski`?(f=2,p=-.24,m=.24,h=.12):d===`bike`?(f=1,p=0,m=0,h=.16):d===`wing`?(f=2,p=-.2,m=.2,h=.1):(f=1,p=0,m=0,h=.36-l*.05);let g=this.hasPrev?Math.min(8,Math.max(1,Math.ceil(s/1.1))):1,_=this.hasPrev?this.prevS:e.s,v=this.hasPrev?this.prevU:e.u;for(let t=1;t<=g;t++){let n=t/g,r=_+(e.s-_)*n,i=v+(e.u-v)*n;for(let t=0;t<f;t++)this._edge(e.terrain,r,i+(t?m:p),h,this._e),this.hasPrev&&this.edgeOk[t]&&this._stamp(this.edges[t],this._e,c.trench,u),this.edges[t].set(this._e),this.edgeOk[t]=!0;f<2&&(this.edgeOk[1]=!1),this.hasPrev=!0}return this.prevS=e.s,this.prevU=e.u,this._finish()}_finish(){this._posDirty&&(this.posAttr.needsUpdate=!0,this._posDirty=!1,this.tintAttr.needsUpdate=!0),this.mesh.visible=this.live>0||this.hasPrev}};function ic(e){let t=new Js(e),n=new rc(e.scene,e.ground||null),r=new U,i=new Float64Array(64);function a(e,a,o,s=.9){if(!e||!e.terrain)return;let c=e.terrain,l=1/60,u=Math.max(1,Math.round(s/l)),d=e.s,f=e.u,p=e.speed||0,m=e.rivals||[];i.length<m.length&&(i=new Float64Array(m.length));for(let e=0;e<m.length;e++)i[e]=m[e].s;let h=e.mode!==`ground`,g=e=>h?c.baseY(e)+c.crossOffset(e,f):c.groundY(e,f),_=a.x-(c.centerX(d)+f),v=a.y-g(d);t.clear(),n.clear();try{for(let a=0;a<u;a++){let s=(u-1-a)*l,h=d-p*s;e.s=h;for(let e=0;e<m.length;e++)m[e].s=i[e]-(m[e].speed||0)*s;r.set(c.centerX(h)+f+_,g(h)+v,-h),n.update(e,r,l),t.emitContinuous(e,r,l),t.update(l,o,e)}}finally{e.s=d;for(let e=0;e<m.length;e++)m[e].s=i[e]}}return{tracks:n,particles:t,warmup:a,setLocalRider:e=>t.setLocalRider(e)}}var ac=2;function oc({canvas:t,isMobile:n}){let r=a(new URLSearchParams(window.location.search)),{tier:i,forced:o}=wt(r.toString(),n),s=new e({canvas:t,antialias:!1,alpha:!1,stencil:!1,depth:!0,powerPreference:`high-performance`});s.info.autoReset=!1,s.debug.checkShaderErrors=r.has(`debug`)||r.has(`shot`),s.outputColorSpace=B;let c=new oe;c.fog=null;let u=new ae(64,window.innerWidth/window.innerHeight,.3,6e3);c.add(u);let d=new Tt({tier:i,forced:o,enabled:r.get(`autoscale`)!==`0`&&!r.has(`shot`),onChange:()=>z.resize(window.innerWidth,window.innerHeight)}),p={scene:c,renderer:s,camera:u,isMobile:n,scaler:d,get tier(){return d.tier}},m=new zn(p);p.sky=m;let h=new vi(p);p.lighting=h;let y=r.get(`debug`)===`budget`||window.__apexBudget?new Ot:null,b=r.get(`debug`)===`budget`?kt():null,x=r.get(`perf`)===`1`?sc():null,S=r.get(`log`)===`1`?Mt(s,d):null,E=x||S?{work(e){x&&x.work(e),S&&S.work(e)},frame(e,t,n,r){x&&x.frame(e,t,n,r),S&&S.frame(e,t,n)}}:null,O=null,k=null,A=null,j=null,M=null,N=new _s,P=0,F=performance.now(),I=zt(),L={cameraPos:u.position,biomeInfo:null,riderPos:null,time:0,transition:I},R=!1,te={terrain:null,update(e,t){let n=E?performance.now():0;j=e,te.terrain=e.terrain,O.update(e,t),k.update(e,t),A.update(e,t),E&&E.work(performance.now()-n)}},z={kind:`next`,renderer:s,scene:c,camera:u,world:te,sky:m,lighting:h,scaler:d,budget:y,rivals:null,tracks:null,particles:null,transition:I,resize(e,t){let n=d.tier,r=Math.min(window.devicePixelRatio||1,n.maxDpr),i=Math.max(.5,Math.min(r,Math.sqrt(n.pixelBudget/Math.max(1,e*t)))*d.resScale);s.setPixelRatio(i),s.setSize(e,t,!1),u.aspect=e/t,u.updateProjectionMatrix(),h.resize(e,t)},initWorld(e){O=new so(p),p.ground=O,O.setTerrain(e.terrain),k=new as(p),k.setTerrain(e.terrain),A=new ss(p),A.setTerrain(e.terrain),te.terrain=e.terrain,z.terrainView=O,z.course=k,z.kits=A},initActors(){let e=new ls(p);z.rivals=e;let t=ic(p);z.fx=t,z.tracks=t.tracks,z.particles=t.particles},adoptRider(e){M=e,e.root.userData.budget=`localRider`,f(e.root),z.fx&&z.fx.setLocalRider(e),h.adoptRider?h.adoptRider(e):h.nearCascadeOnly&&h.nearCascadeOnly(e.root),N.sync(e.root,d.tier.riderShadowProxy)},resetForRun(e,t){te.terrain=e.terrain,O.setTerrain(e.terrain),k.reset(e,t),A.setTerrain(e.terrain)},setTerrain(e){te.terrain=e.terrain,O.setTerrain(e.terrain),k.setTerrain(e.terrain),A.setTerrain(e.terrain)},updateLighting(e,t,n){let r=E?performance.now():0;L.biomeInfo=t,Bt(t,I),v(I.a,I.b),_(ac),L.riderPos=n,L.time=j?j.time:0,l(u,L.time),m.update(L),h.update(L),O.frame(L),A.frame(L),E&&E.work(performance.now()-r)},setApexIntensity(e){h.setApexIntensity(e)},async shotWarmup(e,t){z.fx&&z.fx.warmup(e,t.root.position,u)},async whenReady(){j&&O.buildAllNow&&O.buildAllNow(j),j&&k.buildAllNow&&k.buildAllNow(j),await w(),f(c),await ee(s,c,u)},render(){let e=performance.now(),t=(e-F)/1e3;d.sample(e-F,t),F=e,M&&!(P&31)&&(f(M.root),h.nearCascadeOnly&&h.nearCascadeOnly(M.root)),M&&N.sync(M.root,d.tier.riderShadowProxy),s.info.reset(),y&&(y.instrument(c),y.reset());let n=E?performance.now():0;h.render(),E&&E.frame(e,performance.now()-n,s.info,d),y&&(z.budgetSnapshot=y.snapshot(),b&&!(P&7)&&b.show(z.budgetSnapshot,s.info,`tier ${d.tierId} res ${d.resScale.toFixed(2)}`)),P++,!R&&j&&D()===0&&O.readyAround&&O.readyAround(j.s)&&(R=!0,performance.mark(`apex:first-playable`))},streamStats(){return{pending:D(),jobs:g(),firstPlayable:R,...C(),jobStats:{...T,slow:T.slow.slice()}}},stats(){let e=s.info;return{tier:d.tierId,resScale:d.resScale,programs:e.programs?e.programs.length:0,textures:e.memory.textures,geometries:e.memory.geometries,calls:e.render.calls,triangles:e.render.triangles,budget:z.budgetSnapshot||null,riderShadowProxy:N.enabled?N.stats():null}}};return z}function sc(){let e=document.createElement(`pre`);e.style.cssText=`position:fixed;left:6px;top:38%;z-index:99999;margin:0;padding:4px 8px;background:rgba(0,0,0,.72);color:#9f9;font:10px/1.3 monospace;pointer-events:none;white-space:pre;border-radius:4px`,document.body.appendChild(e);let t=0,n=0,r=[],i=0,a=0,o=0;return{work(e){a+=e},frame(s,c,l,u){if(t){let e=s-t;r.push(e),e>50&&o++}if(t=s,i+=c,s-n<1e3)return;n=s;let d=r.length||1,f=r.slice().sort((e,t)=>e-t),p=f.reduce((e,t)=>e+t,0)/d,m=f[Math.min(f.length-1,Math.floor(f.length*.9))]||0,h=f[f.length-1]||0;e.textContent=`${(1e3/p).toFixed(0)} fps  avg ${p.toFixed(1)}  p90 ${m.toFixed(1)}  max ${h.toFixed(0)} ms\nworld ${(a/d).toFixed(1)}  submit ${(i/d).toFixed(1)} ms  hitches ${o}\ncalls ${l.render.calls}  tris ${(l.render.triangles/1e3).toFixed(0)}k  progs ${l.programs?l.programs.length:`?`}\n${u.tierId} x${u.resScale.toFixed(2)}${u.shed.size?` -`+[...u.shed].join(`,-`):``}  vsync ${(u.refreshMs||0).toFixed(1)} ms`,r.length=0,i=0,a=0}}}export{oc as createBackend};