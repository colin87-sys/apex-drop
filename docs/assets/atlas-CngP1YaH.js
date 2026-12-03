import{C as e,Ct as t,G as n,In as r,St as i,Xn as a,Yn as o,ct as s,hr as c,kn as l,m as u,mr as d,pr as ee,st as te,u as ne,wt as re,yt as f}from"./three.core-CG8lv8eg.js";import{t as ie}from"./GLTFLoader-BUHkWvUc.js";var p={uSunDir:{value:new d(.3,.6,-.7).normalize()},uSunColor:{value:new u(1,.96,.88)},uFogColor:{value:new u(`#bcd9f2`)},uFogDensity:{value:.0016},uFogHeightFalloff:{value:.012},uFogBaseY:{value:0},uFogStart:{value:25},uInscatterColor:{value:new u(1,.85,.6)},uInscatterPower:{value:8},uAbyssColor:{value:new u(`#5a4a9a`)},uAbyssY:{value:-1e6},uTime:{value:0},uWind:{value:new ee(.6,.2)},uCameraPos:{value:new d},uExposure:{value:1},uSkyZenith:{value:new u(`#0b3fb0`)},uSkyMid:{value:new u(`#2a78e0`)},uSkyHorizon:{value:new u(`#b9d6f2`)},uSkyHorizonSun:{value:new u(`#e8eef5`)},uSkyBelow:{value:new u(`#c8d8ea`)},uSkyShape:{value:new c(.22,7,3,.18)},uSkyGlow:{value:new c(.18,.45,0,1)},uFogRGB:{value:new c(.7,.9,1.25,1)},uInscatterStrength:{value:.6},uDeck:{value:new d(0,.26,400)},uAbyssRange:{value:60},uAbyssAmount:{value:0}};function ae(e,t){p.uCameraPos.value.copy(e.position),p.uTime.value=t}var m=`
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform vec3 uFogColor;
uniform float uFogDensity;
uniform float uFogHeightFalloff;
uniform float uFogBaseY;
uniform float uFogStart;
uniform vec3 uInscatterColor;
uniform float uInscatterPower;
uniform float uInscatterStrength;
uniform vec3 uAbyssColor;
uniform float uAbyssY;
uniform float uAbyssRange;
uniform float uAbyssAmount;
uniform vec3 uCameraPos;
uniform vec3 uSkyZenith;
uniform vec3 uSkyMid;
uniform vec3 uSkyHorizon;
uniform vec3 uSkyHorizonSun;
uniform vec3 uSkyBelow;
uniform vec4 uSkyShape;
uniform vec4 uSkyGlow;
uniform vec4 uFogRGB;
uniform vec3 uDeck;

// Sky radiance without sun disc and clouds: zenith/mid/horizon gradient, warm horizon under the
// sun, below-horizon haze, broad Mie corona. d must be normalised.
vec3 apexSkyBase(vec3 d) {
  float yc = max(d.y, 0.0);
  float tH = 1.0 - exp(-yc * uSkyShape.y);
  float tZ = smoothstep(uSkyShape.x, uSkyShape.x * 2.5 + 0.15, yc);
  vec2 sxz = uSunDir.xz;
  float sl = length(sxz);
  float hl = length(d.xz);
  float az = (sl > 1e-4 && hl > 1e-4) ? dot(d.xz, sxz) / (sl * hl) * 0.5 + 0.5 : 0.5;
  float warm = pow(az, uSkyShape.z) * (1.0 - smoothstep(0.0, uSkyShape.w, yc));
  vec3 col = mix(uSkyHorizon, uSkyHorizonSun, warm);
  col = mix(col, uSkyMid, tH * (1.0 - warm * 0.6)); // the warm sun side reaches higher
  col = mix(col, uSkyZenith, tZ);
  col = mix(col, uSkyBelow, smoothstep(-0.015, -0.12, d.y));
  float mu = max(dot(d, uSunDir), 0.0);
  float mu2 = mu * mu;
  float mu6 = mu2 * mu2 * mu2;
  col += uSunColor * (uSkyGlow.x * mu6 + uSkyGlow.y * pow(mu, 60.0));
  return col * uSkyGlow.w;
}
`,h=m+`
varying vec3 vApWorldPos;

vec3 apexAerial(vec3 col, vec3 wp) {
  vec3 v = wp - uCameraPos;
  float dist = length(v);
  vec3 dir = v / max(dist, 1e-3);
  float d = max(0.0, dist - uFogStart);
  // Height-attenuated exponential fog integrated along the view ray.
  float h0 = uCameraPos.y - uFogBaseY;
  float k = uFogHeightFalloff;
  float dy = dir.y * d;
  float e0 = exp(-k * h0);
  float hf = (abs(k * dy) > 1e-4) ? (e0 - exp(-k * (h0 + dy))) / (k * dy) : e0;
  float tau = uFogDensity * d * clamp(hf, 0.0, 6.0);
  vec3 amount = min(vec3(1.0) - exp(-tau * uFogRGB.xyz), vec3(uFogRGB.w));
  // Fog colour: the sky behind the fragment (the horizon for downward rays) plus sun in-scatter.
  vec3 sd = normalize(vec3(dir.x, max(dir.y, 0.0), dir.z) + vec3(0.0, 1e-4, 0.0));
  vec3 fogCol = apexSkyBase(sd);
  float mu = max(dot(dir, uSunDir), 0.0);
  fogCol += uInscatterColor * uSunColor * (pow(mu, uInscatterPower) * uInscatterStrength);
  col = mix(col, fogCol, amount);
  // Abyss: violet depth below the track deck (the deck plane follows the track's descent).
  // uAbyssY is the tint's top at the camera; it descends with the deck along the track.
  float top = uAbyssY + uDeck.y * clamp(wp.z - uCameraPos.z, -uDeck.z, uDeck.z);
  float abyss = smoothstep(top, top - uAbyssRange, wp.y);
  col = mix(col, uAbyssColor * uSkyGlow.w, abyss * uAbyssAmount * (0.55 + 0.4 * (1.0 - exp(-dist * 0.01))));
  return col;
}
`,g=`
  gl_FragColor.rgb = apexAerial(gl_FragColor.rgb, vApWorldPos);
`,_={materials:new Set,onCreate:[]},oe=`
varying vec3 vApWorldPos;
`,se=`
{
  vec4 apWP = vec4(transformed, 1.0);
  #ifdef USE_BATCHING
    apWP = batchingMatrix * apWP;
  #endif
  #ifdef USE_INSTANCING
    apWP = instanceMatrix * apWP;
  #endif
  vApWorldPos = (modelMatrix * apWP).xyz;
}
`;function v(){return{...p}}function y(e,t,n){let r=e.userData;if(!r.__hooks){r.__hooks=[],Object.prototype.hasOwnProperty.call(e,`onBeforeCompile`)&&typeof e.onBeforeCompile==`function`&&r.__hooks.push({key:`own`,fn:e.onBeforeCompile});let t=e.customProgramCacheKey?e.customProgramCacheKey.bind(e):()=>``;e.onBeforeCompile=function(e,t){for(let n of r.__hooks)n.fn.call(this,e,t)},e.customProgramCacheKey=function(){return t()+`|`+r.__hooks.map(e=>e.key).join(`,`)}}return r.__hooks.some(e=>e.key===t)||(r.__hooks.push({key:t,fn:n}),e.needsUpdate=!0),e}function ce(e,t){let n=e.onBeforeCompile,r=e.userData.__hooks||[];e.userData.__hooks=null,delete e.onBeforeCompile,y(e,t,function(e,t){n.call(this,e,t)});for(let t of r)y(e,t.key,t.fn);return e}function le(e){Object.assign(e.uniforms,p),e.vertexShader=e.vertexShader.replace(`#include <common>`,`#include <common>
`+oe).replace(`#include <project_vertex>`,`#include <project_vertex>
`+se),e.fragmentShader=e.fragmentShader.replace(`#include <common>`,`#include <common>
`+h).replace(`#include <fog_fragment>`,g+`
#include <fog_fragment>`)}function b(e){if(!e||e.userData.__adopted)return e;if(e.userData.__adopted=!0,e.isShaderMaterial||e.isRawShaderMaterial||e.isSpriteMaterial||e.isPointsMaterial)return _.materials.add(e),e;y(e,`aerial`,le),_.materials.add(e);for(let t of _.onCreate)t(e);return e}function ue(e){e.traverse(e=>{e.material&&(Array.isArray(e.material)?e.material.forEach(b):b(e.material))})}var x={standard:re,physical:t,lambert:i,basic:f};function de(e,t={}){let n=x[e],r=n?new n(t):e(t);return r.userData.family=typeof e==`string`?e:e.name,b(r)}async function fe(e,t,n){e.compileAsync?await e.compileAsync(t,n):e.compile(t,n)}var S=0,C=[],w=[];function T(){if(!w.length)return;let e=w;w=[],e.forEach(e=>e())}function pe(){return S}function E(e){S++;let t=()=>{if(S--,T(),S===0){let e=C;C=[],e.forEach(e=>e())}};return e.then(t,e=>{console.error(`[next/assets] load failed`,e),t()}),e}function D(e){return`./`.replace(/\/$/,``)+`/`+e.replace(/^\//,``)}new ie;var me=new a,O=new Map;function he(e,{srgb:t=!0,repeat:n=!0,bitmap:i=!1}={}){let a=`${e}|${t}|${n}|${i}`;if(!O.has(a)){let s=i&&typeof createImageBitmap<`u`?ge().loadAsync(D(e)).then(e=>{let t=new o(e);return t.flipY=!1,t.needsUpdate=!0,t}):me.loadAsync(D(e));O.set(a,E(s.then(e=>(t&&(e.colorSpace=r),n&&(e.wrapS=e.wrapT=l),e.anisotropy=4,e))))}return O.get(a)}var k=null;function ge(){return k||(k=new n,k.setOptions({imageOrientation:`flipY`,premultiplyAlpha:`none`,colorSpaceConversion:`none`})),k}var A=[],j=new Set,M=new Set;function N(e){A.push(e);for(let t of j)e(t)}function P(e,t){e&&!j.has(e)&&F(e),t&&!j.has(t)&&F(t)}function F(e){j.add(e),typeof performance<`u`&&performance.mark&&performance.mark(`apex:biome-request:${e}`);let t=[];for(let n of A){let r=n(e);r&&typeof r.then==`function`&&t.push(r)}E(Promise.all(t)).then(()=>{M.add(e),typeof performance<`u`&&performance.mark&&performance.mark(`apex:biome-loaded:${e}`)})}function I(){return{requested:[...j],loaded:[...M]}}var L=[],R={frames:0,maxFrameMs:0,maxStepMs:0,maxStepName:``,steps:0,slow:[]},z=()=>typeof performance<`u`?performance.now():Date.now();function _e(e,t){let n,r,i=new Promise((e,t)=>{n=e,r=t});return L.push({name:e,gen:t,resolve:n,reject:r}),T(),E(i)}function B(e){let t=z(),n;try{n=e.gen.next()}catch(n){return L.splice(L.indexOf(e),1),e.reject(n),z()-t}let r=z()-t;return R.steps++,r>R.maxStepMs&&(R.maxStepMs=r,R.maxStepName=e.name),r>2&&R.slow.length<64&&R.slow.push({name:e.name,ms:+r.toFixed(2)}),n.done&&(L.splice(L.indexOf(e),1),e.resolve(n.value)),r}function ve(e=2){if(!L.length)return 0;let t=z();do B(L[0]);while(L.length&&z()-t<e);let n=z()-t;return R.frames++,n>R.maxFrameMs&&(R.maxFrameMs=n),n}function ye(){return L.length}async function be(e=6e4){let t=z();for(;;){for(;L.length;)B(L[0]);if(S===0||z()-t>e)return;await new Promise(e=>{w.push(e),setTimeout(e,50)})}}var V={SOLID:0,CHEVRON:1,CHEVRON2:2,CROWN:3,XMARK:4,BOLT:5,STAR:6,DRIPS:7,SPLAT:8,SMILEY:9,ZIGZAG:10,HAZARD:11,ARROW:12,WILD:13,STARSTICKER:14,BURST:15},H=1/256;function xe(e,t=[0,0,0,0]){let n=e%4,r=Math.floor(e/4),i=.25;return t[0]=n*i+H,t[1]=1-(r+1)*i+H,t[2]=(n+1)*i-H,t[3]=1-r*i-H,t}function U(e,t,n,r){let i=xe(e,Se);return r[0]=i[0]+(i[2]-i[0])*t,r[1]=i[1]+(i[3]-i[1])*n,r}var Se=[0,0,0,0],Ce=(()=>{let e=[0,0];return U(V.SOLID,.5,.5,e),e})();function we(e){let t=e>>>0;return()=>{t=t+0x6d2b79f5>>>0;let e=t;return e=Math.imul(e^e>>>15,e|1),e^=e+Math.imul(e^e>>>7,e|61),((e^e>>>14)>>>0)/4294967296}}var W=`#07080c`,G=`#ffffff`,K=null;function Te(){if(K)return K;if(typeof document>`u`)return K=new e(new Uint8Array([255,255,255,255]),1,1),K.needsUpdate=!0,K;let t=document.createElement(`canvas`);t.width=t.height=1024;let n=t.getContext(`2d`),i=we(229);for(let e=0;e<16;e++)n.save(),n.translate(e%4*256,Math.floor(e/4)*256),n.beginPath(),n.rect(0,0,256,256),n.clip(),Ee[e](n,i),n.restore();let a=new ne(t);return a.colorSpace=r,a.anisotropy=8,a.generateMipmaps=!0,a.minFilter=s,a.magFilter=te,a.name=`course:graffitiAtlas`,K=a,a}function q(e,t){e.beginPath(),e.moveTo(t[0],t[1]);for(let n=2;n<t.length;n+=2)e.lineTo(t[n],t[n+1]);e.closePath()}function J(e,t,n,r,i,a){e.fillStyle=a,e.beginPath(),e.moveTo(t-i/2,n),e.lineTo(t-i*.32,n+r),e.arc(t,n+r,i*.42,Math.PI,0,!0),e.lineTo(t+i/2,n),e.closePath(),e.fill()}function Y(e,t,n,r,i,a,o,s,c){for(let l=0;l<a;l++){let u=n+(r-n)*(l+.2+t()*.6)/a;t()<.25||J(e,u,i-2,10+t()*o,s*(.6+t()*.6),c)}}function X(e,t,n,r,i,a,o,s,c=3.2){e.fillStyle=s;for(let s=0;s<o;s++){let o=t()*Math.PI*2,s=.75+t()**.6*.5,l=n+Math.cos(o)*i*s,u=r+Math.sin(o)*a*s;e.beginPath(),e.arc(l,u,1+t()*c,0,Math.PI*2),e.fill()}}function Z(e,t,n,r,i,a=-Math.PI/2){e.beginPath();for(let o=0;o<10;o++){let s=o%2?i:r,c=a+o*Math.PI/5,l=t+Math.cos(c)*s,u=n+Math.sin(c)*s;o?e.lineTo(l,u):e.moveTo(l,u)}e.closePath()}function Q(e,t,n,r,i,a){e.beginPath(),e.moveTo(t+a,n),e.arcTo(t+r,n,t+r,n+i,a),e.arcTo(t+r,n+i,t,n+i,a),e.arcTo(t,n+i,t,n,a),e.arcTo(t,n,t+r,n,a),e.closePath()}function $(e,t,n,r=`rgba(0,0,0,0.10)`){e.save(),e.globalCompositeOperation=`source-atop`,e.fillStyle=r;for(let r=0;r<n;r++)e.beginPath(),e.arc(t()*256,t()*256,.8+t()*2.2,0,Math.PI*2),e.fill();e.restore()}var Ee=[e=>{e.fillStyle=G,e.fillRect(0,0,256,256)},(e,t)=>{e.fillStyle=G,q(e,[14,132,128,22,242,132,242,214,128,104,14,214]),e.fill(),Y(e,t,26,230,206,10,38,13,G),X(e,t,128,130,120,90,40,G,2.6),$(e,t,220)},(e,t)=>{e.fillStyle=G;for(let t of[22,118])q(e,[t,40,t+46,40,t+116,128,t+46,216,t,216,t+70,128]),e.fill();Y(e,t,24,230,210,8,30,10,G),X(e,t,128,128,124,100,40,G,2.4),$(e,t,200)},(e,t)=>{e.strokeStyle=G,e.lineWidth=20,e.lineJoin=`miter`,e.lineCap=`round`,e.beginPath(),e.moveTo(44,176),e.lineTo(34,66),e.lineTo(88,124),e.lineTo(128,48),e.lineTo(168,124),e.lineTo(222,66),e.lineTo(212,176),e.closePath(),e.stroke(),e.beginPath(),e.moveTo(40,204),e.lineTo(218,198),e.stroke(),Y(e,t,40,216,206,6,34,9,G);for(let[t,n]of[[34,52],[128,32],[222,52]])e.fillStyle=G,e.beginPath(),e.arc(t,n,11,0,Math.PI*2),e.fill();X(e,t,128,130,116,100,60,G,2.4)},(e,t)=>{e.save(),e.translate(128,128),e.rotate(-.12),Q(e,-100,-100,200,200,26),e.fillStyle=W,e.fill(),Q(e,-88,-88,176,176,18),e.fillStyle=`#f3ead8`,e.fill(),e.strokeStyle=`#7a2a8c`,e.lineWidth=34,e.lineCap=`butt`,e.beginPath(),e.moveTo(-58,-58),e.lineTo(58,58),e.moveTo(58,-58),e.lineTo(-58,58),e.stroke(),e.restore(),$(e,t,160,`rgba(60,30,60,0.12)`)},(e,t)=>{q(e,[150,18,58,140,116,140,84,238,200,100,140,100,186,18]),e.lineJoin=`miter`,e.strokeStyle=W,e.lineWidth=16,e.stroke(),e.fillStyle=G,e.fill(),X(e,t,128,128,100,112,30,G,2.2),$(e,t,160)},(e,t)=>{Z(e,128,116,104,44),e.lineJoin=`round`,e.strokeStyle=W,e.lineWidth=15,e.stroke(),e.fillStyle=G,e.fill(),Y(e,t,62,194,180,6,48,11,G),$(e,t,200)},(e,t)=>{e.fillStyle=G,e.beginPath(),e.moveTo(0,0),e.lineTo(256,0),e.lineTo(256,30);for(let n=256;n>=0;n-=16)e.lineTo(n,26+t()*18);e.lineTo(0,30),e.closePath(),e.fill();for(let n=0;n<13;n++)J(e,8+n*19.5+t()*8,30,20+t()**1.6*190,9+t()*8,G)},(e,t)=>{e.fillStyle=G,e.beginPath();for(let n=0;n<=26;n++){let r=n/26*Math.PI*2,i=62+t()*26+(n%3==0?t()*46:0),a=128+Math.cos(r)*i,o=128+Math.sin(r)*i*.9;n?e.lineTo(a,o):e.moveTo(a,o)}e.closePath(),e.fill();for(let n=0;n<16;n++){let n=t()*Math.PI*2,r=96+t()*26;e.beginPath(),e.arc(128+Math.cos(n)*r,128+Math.sin(n)*r*.9,4+t()*9,0,Math.PI*2),e.fill()}X(e,t,128,128,118,108,80,G,2.6)},(e,t)=>{e.fillStyle=W,e.beginPath(),e.arc(128,124,102,0,Math.PI*2),e.fill(),e.fillStyle=`#ffd21f`,e.beginPath(),e.arc(128,124,90,0,Math.PI*2),e.fill(),J(e,170,200,40,14,`#ffd21f`),e.fillStyle=W,e.beginPath(),e.ellipse(96,100,11,20,0,0,Math.PI*2),e.ellipse(160,100,11,20,0,0,Math.PI*2),e.fill(),e.strokeStyle=W,e.lineWidth=13,e.lineCap=`round`,e.beginPath(),e.arc(128,128,54,.25*Math.PI,.75*Math.PI),e.stroke(),$(e,t,140,`rgba(120,60,0,0.12)`)},(e,t)=>{let n=[14,168,58,84,92,160,132,72,166,150,204,64,244,124];e.lineJoin=`miter`,e.lineCap=`butt`,e.miterLimit=6,e.strokeStyle=W,e.lineWidth=44,e.beginPath(),e.moveTo(n[0],n[1]);for(let t=2;t<n.length;t+=2)e.lineTo(n[t],n[t+1]);e.stroke(),e.strokeStyle=G,e.lineWidth=28,e.stroke(),Y(e,t,30,230,176,6,40,9,G),X(e,t,128,120,120,70,30,G,2.2)},e=>{e.fillStyle=`#ffc61a`,e.fillRect(0,0,256,256),e.fillStyle=W;for(let t=-4;t<6;t++){let n=t*64;q(e,[n,256,n+32,256,n+32+256,0,n+256,0]),e.fill()}},(e,t)=>{e.fillStyle=G,q(e,[20,98,136,98,136,44,236,128,136,212,136,158,20,158]),e.fill(),Y(e,t,24,136,156,6,56,10,G),Y(e,t,140,200,190,2,30,9,G),X(e,t,128,128,120,96,40,G,2.4),$(e,t,200)},(e,t)=>{let n=[],r=20;for(let e=0;e<4;e++){let e=40+t()*20,i=50+t()*40,a=190+t()*30;n.push([r,a,r+e*.2,i,r+e*.65,i+30+t()*30,r+e,i-10,r+e*.9,a-20,r+e*.55,a-50,r+e*.35,a]),r+=e+6}let i=(t,r,i,a)=>{for(let o of n)q(e,o.map((e,n)=>e+(n%2?r:t))),a&&(e.lineJoin=`round`,e.strokeStyle=W,e.lineWidth=14,e.stroke()),e.fillStyle=i,e.fill()};i(9,9,`#22e6ff`,!0),i(0,0,`#ff2e88`,!0),e.strokeStyle=G,e.lineWidth=6,e.lineCap=`round`;for(let t of n)e.beginPath(),e.moveTo(t[2]+6,t[3]+14),e.lineTo(t[2]+10,t[3]+44),e.stroke();Y(e,t,30,230,206,7,34,9,`#ff2e88`)},(e,t)=>{e.fillStyle=W,e.beginPath(),e.arc(128,128,108,0,Math.PI*2),e.fill(),e.fillStyle=`#f3ead8`,e.beginPath(),e.arc(128,128,96,0,Math.PI*2),e.fill(),Z(e,128,134,76,32),e.fillStyle=`#ff2e88`,e.fill(),e.strokeStyle=W,e.lineWidth=9,e.stroke(),$(e,t,120,`rgba(80,0,40,0.12)`)},(e,t)=>{e.beginPath();for(let n=0;n<22;n++){let r=n/22*Math.PI*2,i=n%2?46+t()*10:92+t()*26,a=128+Math.cos(r)*i,o=128+Math.sin(r)*i*.86;n?e.lineTo(a,o):e.moveTo(a,o)}e.closePath(),e.lineJoin=`miter`,e.strokeStyle=W,e.lineWidth=14,e.stroke(),e.fillStyle=G,e.fill(),$(e,t,160)}];export{ce as C,p as D,m as E,ae as O,_ as S,h as T,ue as _,D as a,de as b,he as c,ye as d,ve as f,P as g,E as h,Te as i,N as l,_e as m,Ce as n,I as o,be as p,U as r,R as s,V as t,pe as u,v,g as w,fe as x,y};