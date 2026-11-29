(function(){let e=document.createElement(`link`).relList;if(e&&e.supports&&e.supports(`modulepreload`))return;for(let e of document.querySelectorAll(`link[rel="modulepreload"]`))n(e);new MutationObserver(e=>{for(let t of e)if(t.type===`childList`)for(let e of t.addedNodes)e.tagName===`LINK`&&e.rel===`modulepreload`&&n(e)}).observe(document,{childList:!0,subtree:!0});function t(e){let t={};return e.integrity&&(t.integrity=e.integrity),e.referrerPolicy&&(t.referrerPolicy=e.referrerPolicy),t.credentials=e.crossOrigin===`use-credentials`?`include`:e.crossOrigin===`anonymous`?`omit`:`same-origin`,t}function n(e){if(e.ep)return;e.ep=!0;let n=t(e);fetch(e.href,n)}})();var e=1e3,t=1001,n=1002,r=1003,i=1004,a=1005,o=1006,s=1007,c=1008,l=1009,u=1010,d=1011,f=1012,p=1013,m=1014,h=1015,g=1016,_=1017,v=1018,y=1020,b=35902,x=35899,S=1021,C=1022,w=1023,T=1026,E=1027,D=1028,O=1029,k=1030,A=1031,ee=1033,j=33776,te=33777,M=33778,ne=33779,N=35840,re=35841,ie=35842,ae=35843,oe=36196,se=37492,ce=37496,le=37488,P=37489,ue=37490,de=37491,fe=37808,pe=37809,me=37810,he=37811,ge=37812,_e=37813,ve=37814,ye=37815,be=37816,xe=37817,Se=37818,Ce=37819,we=37820,Te=37821,Ee=36492,De=36494,Oe=36495,ke=36283,Ae=36284,je=36285,Me=36286,Ne=2300,Pe=2301,F=2302,Fe=2303,Ie=2400,Le=2401,I=2402,Re=3200,ze=`srgb`,L=`srgb-linear`,Be=`linear`,Ve=`srgb`,He=7680,Ue=35044,We=35048,Ge=2e3;function Ke(e){for(let t=e.length-1;t>=0;--t)if(e[t]>=65535)return!0;return!1}function qe(e){return ArrayBuffer.isView(e)&&!(e instanceof DataView)}function Je(e){return document.createElementNS(`http://www.w3.org/1999/xhtml`,e)}function Ye(){let e=Je(`canvas`);return e.style.display=`block`,e}var Xe={};function Ze(...e){let t=`THREE.`+e.shift();console.log(t,...e)}function Qe(e){let t=e[0];if(typeof t==`string`&&t.startsWith(`TSL:`)){let t=e[1];t&&t.isStackTrace?e[0]+=` `+t.getLocation():e[1]=`Stack trace not available. Enable "THREE.Node.captureStackTrace" to capture stack traces.`}return e}function R(...e){e=Qe(e);let t=`THREE.`+e.shift();{let n=e[0];n&&n.isStackTrace?console.warn(n.getError(t)):console.warn(t,...e)}}function z(...e){e=Qe(e);let t=`THREE.`+e.shift();{let n=e[0];n&&n.isStackTrace?console.error(n.getError(t)):console.error(t,...e)}}function $e(...e){let t=e.join(` `);t in Xe||(Xe[t]=!0,R(...e))}function et(e,t,n){return new Promise(function(r,i){function a(){switch(e.clientWaitSync(t,e.SYNC_FLUSH_COMMANDS_BIT,0)){case e.WAIT_FAILED:i();break;case e.TIMEOUT_EXPIRED:setTimeout(a,n);break;default:r()}}setTimeout(a,n)})}var tt={0:0,2:6,4:4,3:5,1:1,6:2,7:7,5:3},nt=class{addEventListener(e,t){this._listeners===void 0&&(this._listeners={});let n=this._listeners;n[e]===void 0&&(n[e]=[]),n[e].indexOf(t)===-1&&n[e].push(t)}hasEventListener(e,t){let n=this._listeners;return n!==void 0&&n[e]!==void 0&&n[e].indexOf(t)!==-1}removeEventListener(e,t){let n=this._listeners;if(n===void 0)return;let r=n[e];if(r!==void 0){let e=r.indexOf(t);e!==-1&&r.splice(e,1)}}dispatchEvent(e){let t=this._listeners;if(t===void 0)return;let n=t[e.type];if(n!==void 0){e.target=this;let t=n.slice(0);for(let n=0,r=t.length;n<r;n++)t[n].call(this,e);e.target=null}}},rt=`00.01.02.03.04.05.06.07.08.09.0a.0b.0c.0d.0e.0f.10.11.12.13.14.15.16.17.18.19.1a.1b.1c.1d.1e.1f.20.21.22.23.24.25.26.27.28.29.2a.2b.2c.2d.2e.2f.30.31.32.33.34.35.36.37.38.39.3a.3b.3c.3d.3e.3f.40.41.42.43.44.45.46.47.48.49.4a.4b.4c.4d.4e.4f.50.51.52.53.54.55.56.57.58.59.5a.5b.5c.5d.5e.5f.60.61.62.63.64.65.66.67.68.69.6a.6b.6c.6d.6e.6f.70.71.72.73.74.75.76.77.78.79.7a.7b.7c.7d.7e.7f.80.81.82.83.84.85.86.87.88.89.8a.8b.8c.8d.8e.8f.90.91.92.93.94.95.96.97.98.99.9a.9b.9c.9d.9e.9f.a0.a1.a2.a3.a4.a5.a6.a7.a8.a9.aa.ab.ac.ad.ae.af.b0.b1.b2.b3.b4.b5.b6.b7.b8.b9.ba.bb.bc.bd.be.bf.c0.c1.c2.c3.c4.c5.c6.c7.c8.c9.ca.cb.cc.cd.ce.cf.d0.d1.d2.d3.d4.d5.d6.d7.d8.d9.da.db.dc.dd.de.df.e0.e1.e2.e3.e4.e5.e6.e7.e8.e9.ea.eb.ec.ed.ee.ef.f0.f1.f2.f3.f4.f5.f6.f7.f8.f9.fa.fb.fc.fd.fe.ff`.split(`.`),it=1234567,at=Math.PI/180,ot=180/Math.PI;function st(){let e=Math.random()*0xffffffff|0,t=Math.random()*0xffffffff|0,n=Math.random()*0xffffffff|0,r=Math.random()*0xffffffff|0;return(rt[e&255]+rt[e>>8&255]+rt[e>>16&255]+rt[e>>24&255]+`-`+rt[t&255]+rt[t>>8&255]+`-`+rt[t>>16&15|64]+rt[t>>24&255]+`-`+rt[n&63|128]+rt[n>>8&255]+`-`+rt[n>>16&255]+rt[n>>24&255]+rt[r&255]+rt[r>>8&255]+rt[r>>16&255]+rt[r>>24&255]).toLowerCase()}function ct(e,t,n){return Math.max(t,Math.min(n,e))}function lt(e,t){return(e%t+t)%t}function ut(e,t,n,r,i){return r+(e-t)*(i-r)/(n-t)}function dt(e,t,n){return e===t?0:(n-e)/(t-e)}function ft(e,t,n){return(1-n)*e+n*t}function pt(e,t,n,r){return ft(e,t,1-Math.exp(-n*r))}function mt(e,t=1){return t-Math.abs(lt(e,t*2)-t)}function ht(e,t,n){return e<=t?0:e>=n?1:(e=(e-t)/(n-t),e*e*(3-2*e))}function gt(e,t,n){return e<=t?0:e>=n?1:(e=(e-t)/(n-t),e*e*e*(e*(e*6-15)+10))}function _t(e,t){return e+Math.floor(Math.random()*(t-e+1))}function vt(e,t){return e+Math.random()*(t-e)}function yt(e){return e*(.5-Math.random())}function bt(e){e!==void 0&&(it=e);let t=it+=0x6d2b79f5;return t=Math.imul(t^t>>>15,t|1),t^=t+Math.imul(t^t>>>7,t|61),((t^t>>>14)>>>0)/4294967296}function xt(e){return e*at}function St(e){return e*ot}function Ct(e){return e>0&&Number.isInteger(e)&&2**Math.round(Math.log2(e))===e}function wt(e){return 2**Math.ceil(Math.log(e)/Math.LN2)}function Tt(e){return 2**Math.floor(Math.log(e)/Math.LN2)}function Et(e,t,n,r,i){let a=Math.cos,o=Math.sin,s=a(n/2),c=o(n/2),l=a((t+r)/2),u=o((t+r)/2),d=a((t-r)/2),f=o((t-r)/2),p=a((r-t)/2),m=o((r-t)/2);switch(i){case`XYX`:e.set(s*u,c*d,c*f,s*l);break;case`YZY`:e.set(c*f,s*u,c*d,s*l);break;case`ZXZ`:e.set(c*d,c*f,s*u,s*l);break;case`XZX`:e.set(s*u,c*m,c*p,s*l);break;case`YXY`:e.set(c*p,s*u,c*m,s*l);break;case`ZYZ`:e.set(c*m,c*p,s*u,s*l);break;default:R(`MathUtils: .setQuaternionFromProperEuler() encountered an unknown order: `+i)}}function Dt(e){switch(e.constructor){case Uint32Array:return 0xffffffff;case Uint16Array:return 65535;case Uint8Array:case Uint8ClampedArray:return 255;case Int32Array:return 0x7fffffff;case Int16Array:return 32767;case Int8Array:return 127;default:return}}function Ot(e,t){if(t.constructor===Float32Array)return e;let n=Dt(t);if(n===void 0)throw Error(`THREE.MathUtils: Invalid component type.`);return Math.max(e/n,-1)}function kt(e,t){if(t.constructor===Float32Array)return e;let n=Dt(t);if(n===void 0)throw Error(`THREE.MathUtils: Invalid component type.`);return Math.round(e*n)}var At={DEG2RAD:at,RAD2DEG:ot,generateUUID:st,clamp:ct,euclideanModulo:lt,mapLinear:ut,inverseLerp:dt,lerp:ft,damp:pt,pingpong:mt,smoothstep:ht,smootherstep:gt,randInt:_t,randFloat:vt,randFloatSpread:yt,seededRandom:bt,degToRad:xt,radToDeg:St,isPowerOfTwo:Ct,ceilPowerOfTwo:wt,floorPowerOfTwo:Tt,setQuaternionFromProperEuler:Et,normalize:kt,denormalize:Ot},B=class{static{this.prototype.isVector2=!0}constructor(e=0,t=0){this.x=e,this.y=t}get width(){return this.x}set width(e){this.x=e}get height(){return this.y}set height(e){this.y=e}set(e,t){return this.x=e,this.y=t,this}setScalar(e){return this.x=e,this.y=e,this}setX(e){return this.x=e,this}setY(e){return this.y=e,this}setComponent(e,t){switch(e){case 0:this.x=t;break;case 1:this.y=t;break;default:throw Error(`THREE.Vector2: index is out of range: `+e)}return this}getComponent(e){switch(e){case 0:return this.x;case 1:return this.y;default:throw Error(`THREE.Vector2: index is out of range: `+e)}}clone(){return new this.constructor(this.x,this.y)}copy(e){return this.x=e.x,this.y=e.y,this}add(e){return this.x+=e.x,this.y+=e.y,this}addScalar(e){return this.x+=e,this.y+=e,this}addVectors(e,t){return this.x=e.x+t.x,this.y=e.y+t.y,this}addScaledVector(e,t){return this.x+=e.x*t,this.y+=e.y*t,this}sub(e){return this.x-=e.x,this.y-=e.y,this}subScalar(e){return this.x-=e,this.y-=e,this}subVectors(e,t){return this.x=e.x-t.x,this.y=e.y-t.y,this}multiply(e){return this.x*=e.x,this.y*=e.y,this}multiplyScalar(e){return this.x*=e,this.y*=e,this}divide(e){return this.x/=e.x,this.y/=e.y,this}divideScalar(e){return this.multiplyScalar(1/e)}applyMatrix3(e){let t=this.x,n=this.y,r=e.elements;return this.x=r[0]*t+r[3]*n+r[6],this.y=r[1]*t+r[4]*n+r[7],this}min(e){return this.x=Math.min(this.x,e.x),this.y=Math.min(this.y,e.y),this}max(e){return this.x=Math.max(this.x,e.x),this.y=Math.max(this.y,e.y),this}clamp(e,t){return this.x=ct(this.x,e.x,t.x),this.y=ct(this.y,e.y,t.y),this}clampScalar(e,t){return this.x=ct(this.x,e,t),this.y=ct(this.y,e,t),this}clampLength(e,t){let n=this.length();return this.divideScalar(n||1).multiplyScalar(ct(n,e,t))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this}negate(){return this.x=-this.x,this.y=-this.y,this}dot(e){return this.x*e.x+this.y*e.y}cross(e){return this.x*e.y-this.y*e.x}lengthSq(){return this.x*this.x+this.y*this.y}length(){return Math.sqrt(this.x*this.x+this.y*this.y)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)}normalize(){return this.divideScalar(this.length()||1)}angle(){return Math.atan2(-this.y,-this.x)+Math.PI}angleTo(e){let t=Math.sqrt(this.lengthSq()*e.lengthSq());if(t===0)return Math.PI/2;let n=this.dot(e)/t;return Math.acos(ct(n,-1,1))}distanceTo(e){return Math.sqrt(this.distanceToSquared(e))}distanceToSquared(e){let t=this.x-e.x,n=this.y-e.y;return t*t+n*n}manhattanDistanceTo(e){return Math.abs(this.x-e.x)+Math.abs(this.y-e.y)}setLength(e){return this.normalize().multiplyScalar(e)}lerp(e,t){return this.x+=(e.x-this.x)*t,this.y+=(e.y-this.y)*t,this}lerpVectors(e,t,n){return this.x=e.x+(t.x-e.x)*n,this.y=e.y+(t.y-e.y)*n,this}equals(e){return e.x===this.x&&e.y===this.y}fromArray(e,t=0){return this.x=e[t],this.y=e[t+1],this}toArray(e=[],t=0){return e[t]=this.x,e[t+1]=this.y,e}fromBufferAttribute(e,t){return this.x=e.getX(t),this.y=e.getY(t),this}rotateAround(e,t){let n=Math.cos(t),r=Math.sin(t),i=this.x-e.x,a=this.y-e.y;return this.x=i*n-a*r+e.x,this.y=i*r+a*n+e.y,this}random(){return this.x=Math.random(),this.y=Math.random(),this}*[Symbol.iterator](){yield this.x,yield this.y}},jt=class{constructor(e=0,t=0,n=0,r=1){this.isQuaternion=!0,this._x=e,this._y=t,this._z=n,this._w=r}static slerpFlat(e,t,n,r,i,a,o){let s=n[r+0],c=n[r+1],l=n[r+2],u=n[r+3],d=i[a+0],f=i[a+1],p=i[a+2],m=i[a+3];if(u!==m||s!==d||c!==f||l!==p){let e=s*d+c*f+l*p+u*m;e<0&&(d=-d,f=-f,p=-p,m=-m,e=-e);let t=1-o;if(e<.9995){let n=Math.acos(e),r=Math.sin(n);t=Math.sin(t*n)/r,o=Math.sin(o*n)/r,s=s*t+d*o,c=c*t+f*o,l=l*t+p*o,u=u*t+m*o}else{s=s*t+d*o,c=c*t+f*o,l=l*t+p*o,u=u*t+m*o;let e=1/Math.sqrt(s*s+c*c+l*l+u*u);s*=e,c*=e,l*=e,u*=e}}e[t]=s,e[t+1]=c,e[t+2]=l,e[t+3]=u}static multiplyQuaternionsFlat(e,t,n,r,i,a){let o=n[r],s=n[r+1],c=n[r+2],l=n[r+3],u=i[a],d=i[a+1],f=i[a+2],p=i[a+3];return e[t]=o*p+l*u+s*f-c*d,e[t+1]=s*p+l*d+c*u-o*f,e[t+2]=c*p+l*f+o*d-s*u,e[t+3]=l*p-o*u-s*d-c*f,e}get x(){return this._x}set x(e){this._x=e,this._onChangeCallback()}get y(){return this._y}set y(e){this._y=e,this._onChangeCallback()}get z(){return this._z}set z(e){this._z=e,this._onChangeCallback()}get w(){return this._w}set w(e){this._w=e,this._onChangeCallback()}set(e,t,n,r){return this._x=e,this._y=t,this._z=n,this._w=r,this._onChangeCallback(),this}clone(){return new this.constructor(this._x,this._y,this._z,this._w)}copy(e){return this._x=e.x,this._y=e.y,this._z=e.z,this._w=e.w,this._onChangeCallback(),this}setFromEuler(e,t=!0){let n=e._x,r=e._y,i=e._z,a=e._order,o=Math.cos,s=Math.sin,c=o(n/2),l=o(r/2),u=o(i/2),d=s(n/2),f=s(r/2),p=s(i/2);switch(a){case`XYZ`:this._x=d*l*u+c*f*p,this._y=c*f*u-d*l*p,this._z=c*l*p+d*f*u,this._w=c*l*u-d*f*p;break;case`YXZ`:this._x=d*l*u+c*f*p,this._y=c*f*u-d*l*p,this._z=c*l*p-d*f*u,this._w=c*l*u+d*f*p;break;case`ZXY`:this._x=d*l*u-c*f*p,this._y=c*f*u+d*l*p,this._z=c*l*p+d*f*u,this._w=c*l*u-d*f*p;break;case`ZYX`:this._x=d*l*u-c*f*p,this._y=c*f*u+d*l*p,this._z=c*l*p-d*f*u,this._w=c*l*u+d*f*p;break;case`YZX`:this._x=d*l*u+c*f*p,this._y=c*f*u+d*l*p,this._z=c*l*p-d*f*u,this._w=c*l*u-d*f*p;break;case`XZY`:this._x=d*l*u-c*f*p,this._y=c*f*u-d*l*p,this._z=c*l*p+d*f*u,this._w=c*l*u+d*f*p;break;default:R(`Quaternion: .setFromEuler() encountered an unknown order: `+a)}return t===!0&&this._onChangeCallback(),this}setFromAxisAngle(e,t){let n=t/2,r=Math.sin(n);return this._x=e.x*r,this._y=e.y*r,this._z=e.z*r,this._w=Math.cos(n),this._onChangeCallback(),this}setFromRotationMatrix(e){let t=e.elements,n=t[0],r=t[4],i=t[8],a=t[1],o=t[5],s=t[9],c=t[2],l=t[6],u=t[10],d=n+o+u;if(d>0){let e=.5/Math.sqrt(d+1);this._w=.25/e,this._x=(l-s)*e,this._y=(i-c)*e,this._z=(a-r)*e}else if(n>o&&n>u){let e=2*Math.sqrt(1+n-o-u);this._w=(l-s)/e,this._x=.25*e,this._y=(r+a)/e,this._z=(i+c)/e}else if(o>u){let e=2*Math.sqrt(1+o-n-u);this._w=(i-c)/e,this._x=(r+a)/e,this._y=.25*e,this._z=(s+l)/e}else{let e=2*Math.sqrt(1+u-n-o);this._w=(a-r)/e,this._x=(i+c)/e,this._y=(s+l)/e,this._z=.25*e}return this._onChangeCallback(),this}setFromUnitVectors(e,t){let n=e.dot(t)+1;return n<1e-8?(n=0,Math.abs(e.x)>Math.abs(e.z)?(this._x=-e.y,this._y=e.x,this._z=0,this._w=n):(this._x=0,this._y=-e.z,this._z=e.y,this._w=n)):(this._x=e.y*t.z-e.z*t.y,this._y=e.z*t.x-e.x*t.z,this._z=e.x*t.y-e.y*t.x,this._w=n),this.normalize()}angleTo(e){return 2*Math.acos(Math.abs(ct(this.dot(e),-1,1)))}rotateTowards(e,t){let n=this.angleTo(e);if(n===0)return this;let r=Math.min(1,t/n);return this.slerp(e,r),this}identity(){return this.set(0,0,0,1)}invert(){return this.conjugate()}conjugate(){return this._x*=-1,this._y*=-1,this._z*=-1,this._onChangeCallback(),this}dot(e){return this._x*e._x+this._y*e._y+this._z*e._z+this._w*e._w}lengthSq(){return this._x*this._x+this._y*this._y+this._z*this._z+this._w*this._w}length(){return Math.sqrt(this._x*this._x+this._y*this._y+this._z*this._z+this._w*this._w)}normalize(){let e=this.length();return e===0?(this._x=0,this._y=0,this._z=0,this._w=1):(e=1/e,this._x*=e,this._y*=e,this._z*=e,this._w*=e),this._onChangeCallback(),this}multiply(e){return this.multiplyQuaternions(this,e)}premultiply(e){return this.multiplyQuaternions(e,this)}multiplyQuaternions(e,t){let n=e._x,r=e._y,i=e._z,a=e._w,o=t._x,s=t._y,c=t._z,l=t._w;return this._x=n*l+a*o+r*c-i*s,this._y=r*l+a*s+i*o-n*c,this._z=i*l+a*c+n*s-r*o,this._w=a*l-n*o-r*s-i*c,this._onChangeCallback(),this}slerp(e,t){let n=e._x,r=e._y,i=e._z,a=e._w,o=this.dot(e);o<0&&(n=-n,r=-r,i=-i,a=-a,o=-o);let s=1-t;if(o<.9995){let e=Math.acos(o),c=Math.sin(e);s=Math.sin(s*e)/c,t=Math.sin(t*e)/c,this._x=this._x*s+n*t,this._y=this._y*s+r*t,this._z=this._z*s+i*t,this._w=this._w*s+a*t,this._onChangeCallback()}else this._x=this._x*s+n*t,this._y=this._y*s+r*t,this._z=this._z*s+i*t,this._w=this._w*s+a*t,this.normalize();return this}slerpQuaternions(e,t,n){return this.copy(e).slerp(t,n)}random(){let e=2*Math.PI*Math.random(),t=2*Math.PI*Math.random(),n=Math.random(),r=Math.sqrt(1-n),i=Math.sqrt(n);return this.set(r*Math.sin(e),r*Math.cos(e),i*Math.sin(t),i*Math.cos(t))}equals(e){return e._x===this._x&&e._y===this._y&&e._z===this._z&&e._w===this._w}fromArray(e,t=0){return this._x=e[t],this._y=e[t+1],this._z=e[t+2],this._w=e[t+3],this._onChangeCallback(),this}toArray(e=[],t=0){return e[t]=this._x,e[t+1]=this._y,e[t+2]=this._z,e[t+3]=this._w,e}fromBufferAttribute(e,t){return this._x=e.getX(t),this._y=e.getY(t),this._z=e.getZ(t),this._w=e.getW(t),this._onChangeCallback(),this}toJSON(){return this.toArray()}_onChange(e){return this._onChangeCallback=e,this}_onChangeCallback(){}*[Symbol.iterator](){yield this._x,yield this._y,yield this._z,yield this._w}},V=class{static{this.prototype.isVector3=!0}constructor(e=0,t=0,n=0){this.x=e,this.y=t,this.z=n}set(e,t,n){return n===void 0&&(n=this.z),this.x=e,this.y=t,this.z=n,this}setScalar(e){return this.x=e,this.y=e,this.z=e,this}setX(e){return this.x=e,this}setY(e){return this.y=e,this}setZ(e){return this.z=e,this}setComponent(e,t){switch(e){case 0:this.x=t;break;case 1:this.y=t;break;case 2:this.z=t;break;default:throw Error(`THREE.Vector3: index is out of range: `+e)}return this}getComponent(e){switch(e){case 0:return this.x;case 1:return this.y;case 2:return this.z;default:throw Error(`THREE.Vector3: index is out of range: `+e)}}clone(){return new this.constructor(this.x,this.y,this.z)}copy(e){return this.x=e.x,this.y=e.y,this.z=e.z,this}add(e){return this.x+=e.x,this.y+=e.y,this.z+=e.z,this}addScalar(e){return this.x+=e,this.y+=e,this.z+=e,this}addVectors(e,t){return this.x=e.x+t.x,this.y=e.y+t.y,this.z=e.z+t.z,this}addScaledVector(e,t){return this.x+=e.x*t,this.y+=e.y*t,this.z+=e.z*t,this}sub(e){return this.x-=e.x,this.y-=e.y,this.z-=e.z,this}subScalar(e){return this.x-=e,this.y-=e,this.z-=e,this}subVectors(e,t){return this.x=e.x-t.x,this.y=e.y-t.y,this.z=e.z-t.z,this}multiply(e){return this.x*=e.x,this.y*=e.y,this.z*=e.z,this}multiplyScalar(e){return this.x*=e,this.y*=e,this.z*=e,this}multiplyVectors(e,t){return this.x=e.x*t.x,this.y=e.y*t.y,this.z=e.z*t.z,this}applyEuler(e){return this.applyQuaternion(Nt.setFromEuler(e))}applyAxisAngle(e,t){return this.applyQuaternion(Nt.setFromAxisAngle(e,t))}applyMatrix3(e){let t=this.x,n=this.y,r=this.z,i=e.elements;return this.x=i[0]*t+i[3]*n+i[6]*r,this.y=i[1]*t+i[4]*n+i[7]*r,this.z=i[2]*t+i[5]*n+i[8]*r,this}applyNormalMatrix(e){return this.applyMatrix3(e).normalize()}applyMatrix4(e){let t=this.x,n=this.y,r=this.z,i=e.elements,a=1/(i[3]*t+i[7]*n+i[11]*r+i[15]);return this.x=(i[0]*t+i[4]*n+i[8]*r+i[12])*a,this.y=(i[1]*t+i[5]*n+i[9]*r+i[13])*a,this.z=(i[2]*t+i[6]*n+i[10]*r+i[14])*a,this}applyQuaternion(e){let t=this.x,n=this.y,r=this.z,i=e.x,a=e.y,o=e.z,s=e.w,c=2*(a*r-o*n),l=2*(o*t-i*r),u=2*(i*n-a*t);return this.x=t+s*c+a*u-o*l,this.y=n+s*l+o*c-i*u,this.z=r+s*u+i*l-a*c,this}project(e){return this.applyMatrix4(e.matrixWorldInverse).applyMatrix4(e.projectionMatrix)}unproject(e){return this.applyMatrix4(e.projectionMatrixInverse).applyMatrix4(e.matrixWorld)}transformDirection(e){let t=this.x,n=this.y,r=this.z,i=e.elements;return this.x=i[0]*t+i[4]*n+i[8]*r,this.y=i[1]*t+i[5]*n+i[9]*r,this.z=i[2]*t+i[6]*n+i[10]*r,this.normalize()}divide(e){return this.x/=e.x,this.y/=e.y,this.z/=e.z,this}divideScalar(e){return this.multiplyScalar(1/e)}min(e){return this.x=Math.min(this.x,e.x),this.y=Math.min(this.y,e.y),this.z=Math.min(this.z,e.z),this}max(e){return this.x=Math.max(this.x,e.x),this.y=Math.max(this.y,e.y),this.z=Math.max(this.z,e.z),this}clamp(e,t){return this.x=ct(this.x,e.x,t.x),this.y=ct(this.y,e.y,t.y),this.z=ct(this.z,e.z,t.z),this}clampScalar(e,t){return this.x=ct(this.x,e,t),this.y=ct(this.y,e,t),this.z=ct(this.z,e,t),this}clampLength(e,t){let n=this.length();return this.divideScalar(n||1).multiplyScalar(ct(n,e,t))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this.z=Math.floor(this.z),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this.z=Math.ceil(this.z),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this.z=Math.round(this.z),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this.z=Math.trunc(this.z),this}negate(){return this.x=-this.x,this.y=-this.y,this.z=-this.z,this}dot(e){return this.x*e.x+this.y*e.y+this.z*e.z}lengthSq(){return this.x*this.x+this.y*this.y+this.z*this.z}length(){return Math.sqrt(this.x*this.x+this.y*this.y+this.z*this.z)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)+Math.abs(this.z)}normalize(){return this.divideScalar(this.length()||1)}setLength(e){return this.normalize().multiplyScalar(e)}lerp(e,t){return this.x+=(e.x-this.x)*t,this.y+=(e.y-this.y)*t,this.z+=(e.z-this.z)*t,this}lerpVectors(e,t,n){return this.x=e.x+(t.x-e.x)*n,this.y=e.y+(t.y-e.y)*n,this.z=e.z+(t.z-e.z)*n,this}cross(e){return this.crossVectors(this,e)}crossVectors(e,t){let n=e.x,r=e.y,i=e.z,a=t.x,o=t.y,s=t.z;return this.x=r*s-i*o,this.y=i*a-n*s,this.z=n*o-r*a,this}projectOnVector(e){let t=e.lengthSq();if(t===0)return this.set(0,0,0);let n=e.dot(this)/t;return this.copy(e).multiplyScalar(n)}projectOnPlane(e){return Mt.copy(this).projectOnVector(e),this.sub(Mt)}reflect(e){return this.sub(Mt.copy(e).multiplyScalar(2*this.dot(e)))}angleTo(e){let t=Math.sqrt(this.lengthSq()*e.lengthSq());if(t===0)return Math.PI/2;let n=this.dot(e)/t;return Math.acos(ct(n,-1,1))}distanceTo(e){return Math.sqrt(this.distanceToSquared(e))}distanceToSquared(e){let t=this.x-e.x,n=this.y-e.y,r=this.z-e.z;return t*t+n*n+r*r}manhattanDistanceTo(e){return Math.abs(this.x-e.x)+Math.abs(this.y-e.y)+Math.abs(this.z-e.z)}setFromSpherical(e){return this.setFromSphericalCoords(e.radius,e.phi,e.theta)}setFromSphericalCoords(e,t,n){let r=Math.sin(t)*e;return this.x=r*Math.sin(n),this.y=Math.cos(t)*e,this.z=r*Math.cos(n),this}setFromCylindrical(e){return this.setFromCylindricalCoords(e.radius,e.theta,e.y)}setFromCylindricalCoords(e,t,n){return this.x=e*Math.sin(t),this.y=n,this.z=e*Math.cos(t),this}setFromMatrixPosition(e){let t=e.elements;return this.x=t[12],this.y=t[13],this.z=t[14],this}setFromMatrixScale(e){let t=this.setFromMatrixColumn(e,0).length(),n=this.setFromMatrixColumn(e,1).length(),r=this.setFromMatrixColumn(e,2).length();return this.x=t,this.y=n,this.z=r,this}setFromMatrixColumn(e,t){return this.fromArray(e.elements,t*4)}setFromMatrix3Column(e,t){return this.fromArray(e.elements,t*3)}setFromEuler(e){return this.x=e._x,this.y=e._y,this.z=e._z,this}setFromColor(e){return this.x=e.r,this.y=e.g,this.z=e.b,this}equals(e){return e.x===this.x&&e.y===this.y&&e.z===this.z}fromArray(e,t=0){return this.x=e[t],this.y=e[t+1],this.z=e[t+2],this}toArray(e=[],t=0){return e[t]=this.x,e[t+1]=this.y,e[t+2]=this.z,e}fromBufferAttribute(e,t){return this.x=e.getX(t),this.y=e.getY(t),this.z=e.getZ(t),this}random(){return this.x=Math.random(),this.y=Math.random(),this.z=Math.random(),this}randomDirection(){let e=Math.random()*Math.PI*2,t=Math.random()*2-1,n=Math.sqrt(1-t*t);return this.x=n*Math.cos(e),this.y=t,this.z=n*Math.sin(e),this}*[Symbol.iterator](){yield this.x,yield this.y,yield this.z}},Mt=new V,Nt=new jt,H=class{static{this.prototype.isMatrix3=!0}constructor(e,t,n,r,i,a,o,s,c){this.elements=[1,0,0,0,1,0,0,0,1],e!==void 0&&this.set(e,t,n,r,i,a,o,s,c)}set(e,t,n,r,i,a,o,s,c){let l=this.elements;return l[0]=e,l[1]=r,l[2]=o,l[3]=t,l[4]=i,l[5]=s,l[6]=n,l[7]=a,l[8]=c,this}identity(){return this.set(1,0,0,0,1,0,0,0,1),this}copy(e){let t=this.elements,n=e.elements;return t[0]=n[0],t[1]=n[1],t[2]=n[2],t[3]=n[3],t[4]=n[4],t[5]=n[5],t[6]=n[6],t[7]=n[7],t[8]=n[8],this}extractBasis(e,t,n){return e.setFromMatrix3Column(this,0),t.setFromMatrix3Column(this,1),n.setFromMatrix3Column(this,2),this}setFromMatrix4(e){let t=e.elements;return this.set(t[0],t[4],t[8],t[1],t[5],t[9],t[2],t[6],t[10]),this}multiply(e){return this.multiplyMatrices(this,e)}premultiply(e){return this.multiplyMatrices(e,this)}multiplyMatrices(e,t){let n=e.elements,r=t.elements,i=this.elements,a=n[0],o=n[3],s=n[6],c=n[1],l=n[4],u=n[7],d=n[2],f=n[5],p=n[8],m=r[0],h=r[3],g=r[6],_=r[1],v=r[4],y=r[7],b=r[2],x=r[5],S=r[8];return i[0]=a*m+o*_+s*b,i[3]=a*h+o*v+s*x,i[6]=a*g+o*y+s*S,i[1]=c*m+l*_+u*b,i[4]=c*h+l*v+u*x,i[7]=c*g+l*y+u*S,i[2]=d*m+f*_+p*b,i[5]=d*h+f*v+p*x,i[8]=d*g+f*y+p*S,this}multiplyScalar(e){let t=this.elements;return t[0]*=e,t[3]*=e,t[6]*=e,t[1]*=e,t[4]*=e,t[7]*=e,t[2]*=e,t[5]*=e,t[8]*=e,this}determinant(){let e=this.elements,t=e[0],n=e[1],r=e[2],i=e[3],a=e[4],o=e[5],s=e[6],c=e[7],l=e[8];return t*a*l-t*o*c-n*i*l+n*o*s+r*i*c-r*a*s}invert(){let e=this.elements,t=e[0],n=e[1],r=e[2],i=e[3],a=e[4],o=e[5],s=e[6],c=e[7],l=e[8],u=l*a-o*c,d=o*s-l*i,f=c*i-a*s,p=t*u+n*d+r*f;if(p===0)return this.set(0,0,0,0,0,0,0,0,0);let m=1/p;return e[0]=u*m,e[1]=(r*c-l*n)*m,e[2]=(o*n-r*a)*m,e[3]=d*m,e[4]=(l*t-r*s)*m,e[5]=(r*i-o*t)*m,e[6]=f*m,e[7]=(n*s-c*t)*m,e[8]=(a*t-n*i)*m,this}transpose(){let e,t=this.elements;return e=t[1],t[1]=t[3],t[3]=e,e=t[2],t[2]=t[6],t[6]=e,e=t[5],t[5]=t[7],t[7]=e,this}getNormalMatrix(e){return this.setFromMatrix4(e).invert().transpose()}transposeIntoArray(e){let t=this.elements;return e[0]=t[0],e[1]=t[3],e[2]=t[6],e[3]=t[1],e[4]=t[4],e[5]=t[7],e[6]=t[2],e[7]=t[5],e[8]=t[8],this}setUvTransform(e,t,n,r,i,a,o){let s=Math.cos(i),c=Math.sin(i);return this.set(n*s,n*c,-n*(s*a+c*o)+a+e,-r*c,r*s,-r*(-c*a+s*o)+o+t,0,0,1),this}scale(e,t){return $e(`Matrix3: .scale() is deprecated. Use .makeScale() instead.`),this.premultiply(Pt.makeScale(e,t)),this}rotate(e){return $e(`Matrix3: .rotate() is deprecated. Use .makeRotation() instead.`),this.premultiply(Pt.makeRotation(-e)),this}translate(e,t){return $e(`Matrix3: .translate() is deprecated. Use .makeTranslation() instead.`),this.premultiply(Pt.makeTranslation(e,t)),this}makeTranslation(e,t){return e.isVector2?this.set(1,0,e.x,0,1,e.y,0,0,1):this.set(1,0,e,0,1,t,0,0,1),this}makeRotation(e){let t=Math.cos(e),n=Math.sin(e);return this.set(t,-n,0,n,t,0,0,0,1),this}makeScale(e,t){return this.set(e,0,0,0,t,0,0,0,1),this}equals(e){let t=this.elements,n=e.elements;for(let e=0;e<9;e++)if(t[e]!==n[e])return!1;return!0}fromArray(e,t=0){for(let n=0;n<9;n++)this.elements[n]=e[n+t];return this}toArray(e=[],t=0){let n=this.elements;return e[t]=n[0],e[t+1]=n[1],e[t+2]=n[2],e[t+3]=n[3],e[t+4]=n[4],e[t+5]=n[5],e[t+6]=n[6],e[t+7]=n[7],e[t+8]=n[8],e}clone(){return new this.constructor().fromArray(this.elements)}},Pt=new H,Ft=new H().set(.4123908,.3575843,.1804808,.212639,.7151687,.0721923,.0193308,.1191948,.9505322),It=new H().set(3.2409699,-1.5373832,-.4986108,-.9692436,1.8759675,.0415551,.0556301,-.203977,1.0569715);function Lt(){let e={enabled:!0,workingColorSpace:L,spaces:{},convert:function(e,t,n){return this.enabled===!1||t===n||!t||!n||(this.spaces[t].transfer===`srgb`&&(e.r=zt(e.r),e.g=zt(e.g),e.b=zt(e.b)),this.spaces[t].primaries!==this.spaces[n].primaries&&(e.applyMatrix3(this.spaces[t].toXYZ),e.applyMatrix3(this.spaces[n].fromXYZ)),this.spaces[n].transfer===`srgb`&&(e.r=Bt(e.r),e.g=Bt(e.g),e.b=Bt(e.b))),e},workingToColorSpace:function(e,t){return this.convert(e,this.workingColorSpace,t)},colorSpaceToWorking:function(e,t){return this.convert(e,t,this.workingColorSpace)},getPrimaries:function(e){return this.spaces[e].primaries},getTransfer:function(e){return e===``?Be:this.spaces[e].transfer},getToneMappingMode:function(e){return this.spaces[e].outputColorSpaceConfig.toneMappingMode||`standard`},getLuminanceCoefficients:function(e,t=this.workingColorSpace){return e.fromArray(this.spaces[t].luminanceCoefficients)},define:function(e){Object.assign(this.spaces,e)},_getMatrix:function(e,t,n){return e.copy(this.spaces[n].fromXYZ).multiply(this.spaces[t].toXYZ)},_getDrawingBufferColorSpace:function(e){return this.spaces[e].outputColorSpaceConfig.drawingBufferColorSpace},_getUnpackColorSpace:function(e=this.workingColorSpace){return this.spaces[e].workingColorSpaceConfig.unpackColorSpace}},t=[.64,.33,.3,.6,.15,.06],n=[.2126,.7152,.0722],r=[.3127,.329];return e.define({[L]:{primaries:t,whitePoint:r,transfer:Be,toXYZ:Ft,fromXYZ:It,luminanceCoefficients:n,workingColorSpaceConfig:{unpackColorSpace:ze},outputColorSpaceConfig:{drawingBufferColorSpace:ze}},[ze]:{primaries:t,whitePoint:r,transfer:Ve,toXYZ:Ft,fromXYZ:It,luminanceCoefficients:n,outputColorSpaceConfig:{drawingBufferColorSpace:ze}}}),e}var Rt=Lt();function zt(e){return e<.04045?e*.0773993808:(e*.9478672986+.0521327014)**2.4}function Bt(e){return e<.0031308?e*12.92:1.055*e**.41666-.055}var Vt,Ht=class{static getDataURL(e,t=`image/png`){if(/^data:/i.test(e.src)||typeof HTMLCanvasElement>`u`)return e.src;let n;if(e instanceof HTMLCanvasElement)n=e;else{Vt===void 0&&(Vt=Je(`canvas`)),Vt.width=e.width,Vt.height=e.height;let t=Vt.getContext(`2d`);e instanceof ImageData?t.putImageData(e,0,0):t.drawImage(e,0,0,e.width,e.height),n=Vt}return n.toDataURL(t)}static sRGBToLinear(e){if(typeof HTMLImageElement<`u`&&e instanceof HTMLImageElement||typeof HTMLCanvasElement<`u`&&e instanceof HTMLCanvasElement||typeof ImageBitmap<`u`&&e instanceof ImageBitmap){let t=Je(`canvas`);t.width=e.width,t.height=e.height;let n=t.getContext(`2d`);n.drawImage(e,0,0,e.width,e.height);let r=n.getImageData(0,0,e.width,e.height),i=r.data;for(let e=0;e<i.length;e++)i[e]=zt(i[e]/255)*255;return n.putImageData(r,0,0),t}if(e.data){let t=e.data.slice(0);for(let e=0;e<t.length;e++)t instanceof Uint8Array||t instanceof Uint8ClampedArray?t[e]=Math.floor(zt(t[e]/255)*255):t[e]=zt(t[e]);return{data:t,width:e.width,height:e.height}}return R(`ImageUtils.sRGBToLinear(): Unsupported image type. No color space conversion applied.`),e}},Ut=0,Wt=class{constructor(e=null){this.isTextureSource=!0,Object.defineProperty(this,"id",{value:Ut++}),this.uuid=st(),this.data=e,this.dataReady=!0,this.version=0}getSize(e){let t=this.data;return typeof HTMLVideoElement<`u`&&t instanceof HTMLVideoElement?e.set(t.videoWidth,t.videoHeight,0):typeof VideoFrame<`u`&&t instanceof VideoFrame?e.set(t.displayWidth,t.displayHeight,0):t===null?e.set(0,0,0):e.set(t.width||0,t.height||0,t.depth||0),e}set needsUpdate(e){e===!0&&this.version++}toJSON(e){let t=e===void 0||typeof e==`string`;if(!t&&e.images[this.uuid]!==void 0)return e.images[this.uuid];let n={uuid:this.uuid,url:``},r=this.data;if(r!==null){let e;if(Array.isArray(r)){e=[];for(let t=0,n=r.length;t<n;t++)r[t].isDataTexture?e.push(Gt(r[t].image)):e.push(Gt(r[t]))}else e=Gt(r);n.url=e}return t||(e.images[this.uuid]=n),n}};function Gt(e){return typeof HTMLImageElement<`u`&&e instanceof HTMLImageElement||typeof HTMLCanvasElement<`u`&&e instanceof HTMLCanvasElement||typeof ImageBitmap<`u`&&e instanceof ImageBitmap?Ht.getDataURL(e):e.data?{data:Array.from(e.data),width:e.width,height:e.height,type:e.data.constructor.name}:(R(`Texture: Unable to serialize Texture.`),{})}var Kt=0,qt=new V,Jt=class r extends nt{constructor(e=r.DEFAULT_IMAGE,n=r.DEFAULT_MAPPING,i=t,a=t,s=o,u=c,d=w,f=l,p=r.DEFAULT_ANISOTROPY,m=``){super(),this.isTexture=!0,Object.defineProperty(this,"id",{value:Kt++}),this.uuid=st(),this.name=``,this.source=new Wt(e),this.mipmaps=[],this.mapping=n,this.channel=0,this.wrapS=i,this.wrapT=a,this.magFilter=s,this.minFilter=u,this.anisotropy=p,this.format=d,this.internalFormat=null,this.type=f,this.offset=new B(0,0),this.repeat=new B(1,1),this.center=new B(0,0),this.rotation=0,this.matrixAutoUpdate=!0,this.matrix=new H,this.generateMipmaps=!0,this.mipmapsAutoUpdate=!0,this.premultiplyAlpha=!1,this.flipY=!0,this.unpackAlignment=4,this.colorSpace=m,this.userData={},this.updateRanges=[],this.version=0,this.onUpdate=null,this.renderTarget=null,this.isRenderTargetTexture=!1,this.isArrayTexture=!!(e&&e.depth&&e.depth>1),this.pmremVersion=0,this.isPMREMTexture=!1,this.normalized=!1}get width(){return this.source.getSize(qt).x}get height(){return this.source.getSize(qt).y}get depth(){return this.source.getSize(qt).z}get image(){return this.source.data}set image(e){this.source.data=e}updateMatrix(){this.matrix.setUvTransform(this.offset.x,this.offset.y,this.repeat.x,this.repeat.y,this.rotation,this.center.x,this.center.y)}addUpdateRange(e,t){this.updateRanges.push({start:e,count:t})}clearUpdateRanges(){this.updateRanges.length=0}clone(){return new this.constructor().copy(this)}copy(e){return this.name=e.name,this.source=e.source,this.mipmaps=e.mipmaps.slice(0),this.mapping=e.mapping,this.channel=e.channel,this.wrapS=e.wrapS,this.wrapT=e.wrapT,this.magFilter=e.magFilter,this.minFilter=e.minFilter,this.anisotropy=e.anisotropy,this.format=e.format,this.internalFormat=e.internalFormat,this.type=e.type,this.normalized=e.normalized,this.offset.copy(e.offset),this.repeat.copy(e.repeat),this.center.copy(e.center),this.rotation=e.rotation,this.matrixAutoUpdate=e.matrixAutoUpdate,this.matrix.copy(e.matrix),this.generateMipmaps=e.generateMipmaps,this.mipmapsAutoUpdate=e.mipmapsAutoUpdate,this.premultiplyAlpha=e.premultiplyAlpha,this.flipY=e.flipY,this.unpackAlignment=e.unpackAlignment,this.colorSpace=e.colorSpace,this.renderTarget=e.renderTarget,this.isRenderTargetTexture=e.isRenderTargetTexture,this.isPMREMTexture=e.isPMREMTexture,this.isArrayTexture=e.isArrayTexture,this.userData=JSON.parse(JSON.stringify(e.userData)),this.needsUpdate=!0,this}setValues(e){for(let t in e){let n=e[t];if(n===void 0){R(`Texture.setValues(): parameter '${t}' has value of undefined.`);continue}let r=this[t];r===void 0?R(`Texture.setValues(): property '${t}' does not exist.`):r&&n&&r.isVector2&&n.isVector2||r&&n&&r.isVector3&&n.isVector3||r&&n&&r.isMatrix3&&n.isMatrix3?r.copy(n):this[t]=n}}toJSON(e){let t=e===void 0||typeof e==`string`;if(!t&&e.textures[this.uuid]!==void 0)return e.textures[this.uuid];let n={metadata:{version:4.7,type:`Texture`,generator:`Texture.toJSON`},uuid:this.uuid,name:this.name,image:this.source.toJSON(e).uuid,mapping:this.mapping,channel:this.channel,repeat:[this.repeat.x,this.repeat.y],offset:[this.offset.x,this.offset.y],center:[this.center.x,this.center.y],rotation:this.rotation,wrap:[this.wrapS,this.wrapT],format:this.format,internalFormat:this.internalFormat,type:this.type,normalized:this.normalized,colorSpace:this.colorSpace,minFilter:this.minFilter,magFilter:this.magFilter,anisotropy:this.anisotropy,flipY:this.flipY,generateMipmaps:this.generateMipmaps,mipmapsAutoUpdate:this.mipmapsAutoUpdate,premultiplyAlpha:this.premultiplyAlpha,unpackAlignment:this.unpackAlignment};return Object.keys(this.userData).length>0&&(n.userData=this.userData),t||(e.textures[this.uuid]=n),n}dispose(){this.dispatchEvent({type:`dispose`})}transformUv(r){if(this.mapping!==300)return r;if(r.applyMatrix3(this.matrix),r.x<0||r.x>1)switch(this.wrapS){case e:r.x-=Math.floor(r.x);break;case t:r.x=r.x<0?0:1;break;case n:Math.abs(Math.floor(r.x)%2)===1?r.x=Math.ceil(r.x)-r.x:r.x-=Math.floor(r.x)}if(r.y<0||r.y>1)switch(this.wrapT){case e:r.y-=Math.floor(r.y);break;case t:r.y=r.y<0?0:1;break;case n:Math.abs(Math.floor(r.y)%2)===1?r.y=Math.ceil(r.y)-r.y:r.y-=Math.floor(r.y)}return this.flipY&&(r.y=1-r.y),r}set needsUpdate(e){e===!0&&(this.version++,this.source.needsUpdate=!0)}set needsPMREMUpdate(e){e===!0&&this.pmremVersion++}};Jt.DEFAULT_IMAGE=null,Jt.DEFAULT_MAPPING=300,Jt.DEFAULT_ANISOTROPY=1;var Yt=class{static{this.prototype.isVector4=!0}constructor(e=0,t=0,n=0,r=1){this.x=e,this.y=t,this.z=n,this.w=r}get width(){return this.z}set width(e){this.z=e}get height(){return this.w}set height(e){this.w=e}set(e,t,n,r){return this.x=e,this.y=t,this.z=n,this.w=r,this}setScalar(e){return this.x=e,this.y=e,this.z=e,this.w=e,this}setX(e){return this.x=e,this}setY(e){return this.y=e,this}setZ(e){return this.z=e,this}setW(e){return this.w=e,this}setComponent(e,t){switch(e){case 0:this.x=t;break;case 1:this.y=t;break;case 2:this.z=t;break;case 3:this.w=t;break;default:throw Error(`THREE.Vector4: index is out of range: `+e)}return this}getComponent(e){switch(e){case 0:return this.x;case 1:return this.y;case 2:return this.z;case 3:return this.w;default:throw Error(`THREE.Vector4: index is out of range: `+e)}}clone(){return new this.constructor(this.x,this.y,this.z,this.w)}copy(e){return this.x=e.x,this.y=e.y,this.z=e.z,this.w=e.w===void 0?1:e.w,this}add(e){return this.x+=e.x,this.y+=e.y,this.z+=e.z,this.w+=e.w,this}addScalar(e){return this.x+=e,this.y+=e,this.z+=e,this.w+=e,this}addVectors(e,t){return this.x=e.x+t.x,this.y=e.y+t.y,this.z=e.z+t.z,this.w=e.w+t.w,this}addScaledVector(e,t){return this.x+=e.x*t,this.y+=e.y*t,this.z+=e.z*t,this.w+=e.w*t,this}sub(e){return this.x-=e.x,this.y-=e.y,this.z-=e.z,this.w-=e.w,this}subScalar(e){return this.x-=e,this.y-=e,this.z-=e,this.w-=e,this}subVectors(e,t){return this.x=e.x-t.x,this.y=e.y-t.y,this.z=e.z-t.z,this.w=e.w-t.w,this}multiply(e){return this.x*=e.x,this.y*=e.y,this.z*=e.z,this.w*=e.w,this}multiplyScalar(e){return this.x*=e,this.y*=e,this.z*=e,this.w*=e,this}applyMatrix4(e){let t=this.x,n=this.y,r=this.z,i=this.w,a=e.elements;return this.x=a[0]*t+a[4]*n+a[8]*r+a[12]*i,this.y=a[1]*t+a[5]*n+a[9]*r+a[13]*i,this.z=a[2]*t+a[6]*n+a[10]*r+a[14]*i,this.w=a[3]*t+a[7]*n+a[11]*r+a[15]*i,this}divide(e){return this.x/=e.x,this.y/=e.y,this.z/=e.z,this.w/=e.w,this}divideScalar(e){return this.multiplyScalar(1/e)}setAxisAngleFromQuaternion(e){this.w=2*Math.acos(e.w);let t=Math.sqrt(1-e.w*e.w);return t<1e-4?(this.x=1,this.y=0,this.z=0):(this.x=e.x/t,this.y=e.y/t,this.z=e.z/t),this}setAxisAngleFromRotationMatrix(e){let t,n,r,i,a=.01,o=.1,s=e.elements,c=s[0],l=s[4],u=s[8],d=s[1],f=s[5],p=s[9],m=s[2],h=s[6],g=s[10];if(Math.abs(l-d)<a&&Math.abs(u-m)<a&&Math.abs(p-h)<a){if(Math.abs(l+d)<o&&Math.abs(u+m)<o&&Math.abs(p+h)<o&&Math.abs(c+f+g-3)<o)return this.set(1,0,0,0),this;t=Math.PI;let e=(c+1)/2,s=(f+1)/2,_=(g+1)/2,v=(l+d)/4,y=(u+m)/4,b=(p+h)/4;return e>s&&e>_?e<a?(n=0,r=.707106781,i=.707106781):(n=Math.sqrt(e),r=v/n,i=y/n):s>_?s<a?(n=.707106781,r=0,i=.707106781):(r=Math.sqrt(s),n=v/r,i=b/r):_<a?(n=.707106781,r=.707106781,i=0):(i=Math.sqrt(_),n=y/i,r=b/i),this.set(n,r,i,t),this}let _=Math.sqrt((h-p)*(h-p)+(u-m)*(u-m)+(d-l)*(d-l));return Math.abs(_)<.001&&(_=1),this.x=(h-p)/_,this.y=(u-m)/_,this.z=(d-l)/_,this.w=Math.acos((c+f+g-1)/2),this}setFromMatrixPosition(e){let t=e.elements;return this.x=t[12],this.y=t[13],this.z=t[14],this.w=t[15],this}min(e){return this.x=Math.min(this.x,e.x),this.y=Math.min(this.y,e.y),this.z=Math.min(this.z,e.z),this.w=Math.min(this.w,e.w),this}max(e){return this.x=Math.max(this.x,e.x),this.y=Math.max(this.y,e.y),this.z=Math.max(this.z,e.z),this.w=Math.max(this.w,e.w),this}clamp(e,t){return this.x=ct(this.x,e.x,t.x),this.y=ct(this.y,e.y,t.y),this.z=ct(this.z,e.z,t.z),this.w=ct(this.w,e.w,t.w),this}clampScalar(e,t){return this.x=ct(this.x,e,t),this.y=ct(this.y,e,t),this.z=ct(this.z,e,t),this.w=ct(this.w,e,t),this}clampLength(e,t){let n=this.length();return this.divideScalar(n||1).multiplyScalar(ct(n,e,t))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this.z=Math.floor(this.z),this.w=Math.floor(this.w),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this.z=Math.ceil(this.z),this.w=Math.ceil(this.w),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this.z=Math.round(this.z),this.w=Math.round(this.w),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this.z=Math.trunc(this.z),this.w=Math.trunc(this.w),this}negate(){return this.x=-this.x,this.y=-this.y,this.z=-this.z,this.w=-this.w,this}dot(e){return this.x*e.x+this.y*e.y+this.z*e.z+this.w*e.w}lengthSq(){return this.x*this.x+this.y*this.y+this.z*this.z+this.w*this.w}length(){return Math.sqrt(this.x*this.x+this.y*this.y+this.z*this.z+this.w*this.w)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)+Math.abs(this.z)+Math.abs(this.w)}normalize(){return this.divideScalar(this.length()||1)}setLength(e){return this.normalize().multiplyScalar(e)}lerp(e,t){return this.x+=(e.x-this.x)*t,this.y+=(e.y-this.y)*t,this.z+=(e.z-this.z)*t,this.w+=(e.w-this.w)*t,this}lerpVectors(e,t,n){return this.x=e.x+(t.x-e.x)*n,this.y=e.y+(t.y-e.y)*n,this.z=e.z+(t.z-e.z)*n,this.w=e.w+(t.w-e.w)*n,this}equals(e){return e.x===this.x&&e.y===this.y&&e.z===this.z&&e.w===this.w}fromArray(e,t=0){return this.x=e[t],this.y=e[t+1],this.z=e[t+2],this.w=e[t+3],this}toArray(e=[],t=0){return e[t]=this.x,e[t+1]=this.y,e[t+2]=this.z,e[t+3]=this.w,e}fromBufferAttribute(e,t){return this.x=e.getX(t),this.y=e.getY(t),this.z=e.getZ(t),this.w=e.getW(t),this}random(){return this.x=Math.random(),this.y=Math.random(),this.z=Math.random(),this.w=Math.random(),this}*[Symbol.iterator](){yield this.x,yield this.y,yield this.z,yield this.w}},Xt=class extends nt{constructor(e=1,t=1,n={}){super(),n=Object.assign({generateMipmaps:!1,internalFormat:null,minFilter:o,depthBuffer:!0,stencilBuffer:!1,resolveColorBuffer:!0,resolveDepthBuffer:!0,resolveStencilBuffer:!0,storeMultisampledColorBuffer:!0,storeMultisampledDepthBuffer:!0,storeMultisampledStencilBuffer:!0,depthTexture:null,samples:0,count:1,depth:1,multiview:!1,useArrayDepthTexture:!1},n),this.isRenderTarget=!0,this.width=e,this.height=t,this.depth=n.depth,this.scissor=new Yt(0,0,e,t),this.scissorTest=!1,this.viewport=new Yt(0,0,e,t),this.textures=[];let r=n.count;for(let i=0;i<r;i++)this.textures[i]=new Jt({width:e,height:t,depth:n.depth}),this.textures[i].isRenderTargetTexture=!0,this.textures[i].renderTarget=this;this._setTextureOptions(n),this.depthBuffer=n.depthBuffer,this.stencilBuffer=n.stencilBuffer,this.resolveColorBuffer=n.resolveColorBuffer,this.resolveDepthBuffer=n.resolveDepthBuffer,this.resolveStencilBuffer=n.resolveStencilBuffer,this.storeMultisampledColorBuffer=n.storeMultisampledColorBuffer,this.storeMultisampledDepthBuffer=n.storeMultisampledDepthBuffer,this.storeMultisampledStencilBuffer=n.storeMultisampledStencilBuffer,this._depthTexture=null,this.depthTexture=n.depthTexture,this.samples=n.samples,this.multiview=n.multiview,this.useArrayDepthTexture=n.useArrayDepthTexture}_setTextureOptions(e={}){let t={minFilter:o,generateMipmaps:!1,flipY:!1,internalFormat:null};e.mapping!==void 0&&(t.mapping=e.mapping),e.wrapS!==void 0&&(t.wrapS=e.wrapS),e.wrapT!==void 0&&(t.wrapT=e.wrapT),e.wrapR!==void 0&&(t.wrapR=e.wrapR),e.magFilter!==void 0&&(t.magFilter=e.magFilter),e.minFilter!==void 0&&(t.minFilter=e.minFilter),e.format!==void 0&&(t.format=e.format),e.type!==void 0&&(t.type=e.type),e.anisotropy!==void 0&&(t.anisotropy=e.anisotropy),e.colorSpace!==void 0&&(t.colorSpace=e.colorSpace),e.flipY!==void 0&&(t.flipY=e.flipY),e.generateMipmaps!==void 0&&(t.generateMipmaps=e.generateMipmaps),e.mipmapsAutoUpdate!==void 0&&(t.mipmapsAutoUpdate=e.mipmapsAutoUpdate),e.internalFormat!==void 0&&(t.internalFormat=e.internalFormat);for(let e=0;e<this.textures.length;e++)this.textures[e].setValues(t)}get texture(){return this.textures[0]}set texture(e){this.textures[0]=e}set depthTexture(e){this._depthTexture!==null&&this._depthTexture.renderTarget===this&&(this._depthTexture.renderTarget=null),e!==null&&e.renderTarget===null&&(e.renderTarget=this),this._depthTexture=e}get depthTexture(){return this._depthTexture}setSize(e,t,n=1){if(this.width!==e||this.height!==t||this.depth!==n){this.width=e,this.height=t,this.depth=n;for(let r=0,i=this.textures.length;r<i;r++)this.textures[r].image.width=e,this.textures[r].image.height=t,this.textures[r].image.depth=n,this.textures[r].isData3DTexture!==!0&&(this.textures[r].isArrayTexture=this.textures[r].image.depth>1);this.dispose()}this.viewport.set(0,0,e,t),this.scissor.set(0,0,e,t)}clone(){return new this.constructor().copy(this)}copy(e){this.width=e.width,this.height=e.height,this.depth=e.depth,this.scissor.copy(e.scissor),this.scissorTest=e.scissorTest,this.viewport.copy(e.viewport),this.textures.length=0;for(let t=0,n=e.textures.length;t<n;t++){this.textures[t]=e.textures[t].clone(),this.textures[t].isRenderTargetTexture=!0,this.textures[t].renderTarget=this;let n=Object.assign({},e.textures[t].image);this.textures[t].source=new Wt(n)}if(this.depthBuffer=e.depthBuffer,this.stencilBuffer=e.stencilBuffer,this.resolveColorBuffer=e.resolveColorBuffer,this.resolveDepthBuffer=e.resolveDepthBuffer,this.resolveStencilBuffer=e.resolveStencilBuffer,this.storeMultisampledColorBuffer=e.storeMultisampledColorBuffer,this.storeMultisampledDepthBuffer=e.storeMultisampledDepthBuffer,this.storeMultisampledStencilBuffer=e.storeMultisampledStencilBuffer,e.depthTexture!==null){if(e.depthTexture.renderTarget===e){let t=e.depthTexture.clone();t.renderTarget=null,this.depthTexture=t}else this.depthTexture=e.depthTexture}else this.depthTexture=null;return this.samples=e.samples,this.multiview=e.multiview,this.useArrayDepthTexture=e.useArrayDepthTexture,this}dispose(){this.dispatchEvent({type:`dispose`})}},Zt=class extends Xt{constructor(e=1,t=1,n={}){super(e,t,n),this.isWebGLRenderTarget=!0}},Qt=class extends Jt{constructor(e=null,n=1,i=1,a=1){super(null),this.isDataArrayTexture=!0,this.image={data:e,width:n,height:i,depth:a},this.magFilter=r,this.minFilter=r,this.wrapR=t,this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1,this.layerUpdates=new Set}copy(e){return super.copy(e),this.wrapR=e.wrapR,this}addLayerUpdate(e){this.layerUpdates.add(e)}clearLayerUpdates(){this.layerUpdates.clear()}},$t=class extends Jt{constructor(e=null,n=1,i=1,a=1){super(null),this.isData3DTexture=!0,this.image={data:e,width:n,height:i,depth:a},this.magFilter=r,this.minFilter=r,this.wrapR=t,this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1}copy(e){return super.copy(e),this.wrapR=e.wrapR,this}},en=class e{static{this.prototype.isMatrix4=!0}constructor(e,t,n,r,i,a,o,s,c,l,u,d,f,p,m,h){this.elements=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1],e!==void 0&&this.set(e,t,n,r,i,a,o,s,c,l,u,d,f,p,m,h)}set(e,t,n,r,i,a,o,s,c,l,u,d,f,p,m,h){let g=this.elements;return g[0]=e,g[4]=t,g[8]=n,g[12]=r,g[1]=i,g[5]=a,g[9]=o,g[13]=s,g[2]=c,g[6]=l,g[10]=u,g[14]=d,g[3]=f,g[7]=p,g[11]=m,g[15]=h,this}identity(){return this.set(1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1),this}clone(){return new e().fromArray(this.elements)}copy(e){let t=this.elements,n=e.elements;return t[0]=n[0],t[1]=n[1],t[2]=n[2],t[3]=n[3],t[4]=n[4],t[5]=n[5],t[6]=n[6],t[7]=n[7],t[8]=n[8],t[9]=n[9],t[10]=n[10],t[11]=n[11],t[12]=n[12],t[13]=n[13],t[14]=n[14],t[15]=n[15],this}copyPosition(e){let t=this.elements,n=e.elements;return t[12]=n[12],t[13]=n[13],t[14]=n[14],this}setFromMatrix3(e){let t=e.elements;return this.set(t[0],t[3],t[6],0,t[1],t[4],t[7],0,t[2],t[5],t[8],0,0,0,0,1),this}extractBasis(e,t,n){return this.determinantAffine()===0?(e.set(1,0,0),t.set(0,1,0),n.set(0,0,1),this):(e.setFromMatrixColumn(this,0),t.setFromMatrixColumn(this,1),n.setFromMatrixColumn(this,2),this)}makeBasis(e,t,n){return this.set(e.x,t.x,n.x,0,e.y,t.y,n.y,0,e.z,t.z,n.z,0,0,0,0,1),this}extractRotation(e){if(e.determinantAffine()===0)return this.identity();let t=this.elements,n=e.elements,r=1/tn.setFromMatrixColumn(e,0).length(),i=1/tn.setFromMatrixColumn(e,1).length(),a=1/tn.setFromMatrixColumn(e,2).length();return t[0]=n[0]*r,t[1]=n[1]*r,t[2]=n[2]*r,t[3]=0,t[4]=n[4]*i,t[5]=n[5]*i,t[6]=n[6]*i,t[7]=0,t[8]=n[8]*a,t[9]=n[9]*a,t[10]=n[10]*a,t[11]=0,t[12]=0,t[13]=0,t[14]=0,t[15]=1,this}makeRotationFromEuler(e){let t=this.elements,n=e.x,r=e.y,i=e.z,a=Math.cos(n),o=Math.sin(n),s=Math.cos(r),c=Math.sin(r),l=Math.cos(i),u=Math.sin(i);if(e.order===`XYZ`){let e=a*l,n=a*u,r=o*l,i=o*u;t[0]=s*l,t[4]=-s*u,t[8]=c,t[1]=n+r*c,t[5]=e-i*c,t[9]=-o*s,t[2]=i-e*c,t[6]=r+n*c,t[10]=a*s}else if(e.order===`YXZ`){let e=s*l,n=s*u,r=c*l,i=c*u;t[0]=e+i*o,t[4]=r*o-n,t[8]=a*c,t[1]=a*u,t[5]=a*l,t[9]=-o,t[2]=n*o-r,t[6]=i+e*o,t[10]=a*s}else if(e.order===`ZXY`){let e=s*l,n=s*u,r=c*l,i=c*u;t[0]=e-i*o,t[4]=-a*u,t[8]=r+n*o,t[1]=n+r*o,t[5]=a*l,t[9]=i-e*o,t[2]=-a*c,t[6]=o,t[10]=a*s}else if(e.order===`ZYX`){let e=a*l,n=a*u,r=o*l,i=o*u;t[0]=s*l,t[4]=r*c-n,t[8]=e*c+i,t[1]=s*u,t[5]=i*c+e,t[9]=n*c-r,t[2]=-c,t[6]=o*s,t[10]=a*s}else if(e.order===`YZX`){let e=a*s,n=a*c,r=o*s,i=o*c;t[0]=s*l,t[4]=i-e*u,t[8]=r*u+n,t[1]=u,t[5]=a*l,t[9]=-o*l,t[2]=-c*l,t[6]=n*u+r,t[10]=e-i*u}else if(e.order===`XZY`){let e=a*s,n=a*c,r=o*s,i=o*c;t[0]=s*l,t[4]=-u,t[8]=c*l,t[1]=e*u+i,t[5]=a*l,t[9]=n*u-r,t[2]=r*u-n,t[6]=o*l,t[10]=i*u+e}return t[3]=0,t[7]=0,t[11]=0,t[12]=0,t[13]=0,t[14]=0,t[15]=1,this}makeRotationFromQuaternion(e){return this.compose(rn,e,an)}lookAt(e,t,n){let r=this.elements;return cn.subVectors(e,t),cn.lengthSq()===0&&(cn.z=1),cn.normalize(),on.crossVectors(n,cn),on.lengthSq()===0&&(Math.abs(n.z)===1?cn.x+=1e-4:cn.z+=1e-4,cn.normalize(),on.crossVectors(n,cn)),on.normalize(),sn.crossVectors(cn,on),r[0]=on.x,r[4]=sn.x,r[8]=cn.x,r[1]=on.y,r[5]=sn.y,r[9]=cn.y,r[2]=on.z,r[6]=sn.z,r[10]=cn.z,this}multiply(e){return this.multiplyMatrices(this,e)}premultiply(e){return this.multiplyMatrices(e,this)}multiplyMatrices(e,t){let n=e.elements,r=t.elements,i=this.elements,a=n[0],o=n[4],s=n[8],c=n[12],l=n[1],u=n[5],d=n[9],f=n[13],p=n[2],m=n[6],h=n[10],g=n[14],_=n[3],v=n[7],y=n[11],b=n[15],x=r[0],S=r[4],C=r[8],w=r[12],T=r[1],E=r[5],D=r[9],O=r[13],k=r[2],A=r[6],ee=r[10],j=r[14],te=r[3],M=r[7],ne=r[11],N=r[15];return i[0]=a*x+o*T+s*k+c*te,i[4]=a*S+o*E+s*A+c*M,i[8]=a*C+o*D+s*ee+c*ne,i[12]=a*w+o*O+s*j+c*N,i[1]=l*x+u*T+d*k+f*te,i[5]=l*S+u*E+d*A+f*M,i[9]=l*C+u*D+d*ee+f*ne,i[13]=l*w+u*O+d*j+f*N,i[2]=p*x+m*T+h*k+g*te,i[6]=p*S+m*E+h*A+g*M,i[10]=p*C+m*D+h*ee+g*ne,i[14]=p*w+m*O+h*j+g*N,i[3]=_*x+v*T+y*k+b*te,i[7]=_*S+v*E+y*A+b*M,i[11]=_*C+v*D+y*ee+b*ne,i[15]=_*w+v*O+y*j+b*N,this}multiplyScalar(e){let t=this.elements;return t[0]*=e,t[4]*=e,t[8]*=e,t[12]*=e,t[1]*=e,t[5]*=e,t[9]*=e,t[13]*=e,t[2]*=e,t[6]*=e,t[10]*=e,t[14]*=e,t[3]*=e,t[7]*=e,t[11]*=e,t[15]*=e,this}determinant(){let e=this.elements,t=e[0],n=e[4],r=e[8],i=e[12],a=e[1],o=e[5],s=e[9],c=e[13],l=e[2],u=e[6],d=e[10],f=e[14],p=e[3],m=e[7],h=e[11],g=e[15],_=s*f-c*d,v=o*f-c*u,y=o*d-s*u,b=a*f-c*l,x=a*d-s*l,S=a*u-o*l;return t*(m*_-h*v+g*y)-n*(p*_-h*b+g*x)+r*(p*v-m*b+g*S)-i*(p*y-m*x+h*S)}determinantAffine(){let e=this.elements,t=e[0],n=e[4],r=e[8],i=e[1],a=e[5],o=e[9],s=e[2],c=e[6],l=e[10];return t*(a*l-o*c)-n*(i*l-o*s)+r*(i*c-a*s)}transpose(){let e=this.elements,t;return t=e[1],e[1]=e[4],e[4]=t,t=e[2],e[2]=e[8],e[8]=t,t=e[6],e[6]=e[9],e[9]=t,t=e[3],e[3]=e[12],e[12]=t,t=e[7],e[7]=e[13],e[13]=t,t=e[11],e[11]=e[14],e[14]=t,this}setPosition(e,t,n){let r=this.elements;return e.isVector3?(r[12]=e.x,r[13]=e.y,r[14]=e.z):(r[12]=e,r[13]=t,r[14]=n),this}invert(){let e=this.elements,t=e[0],n=e[1],r=e[2],i=e[3],a=e[4],o=e[5],s=e[6],c=e[7],l=e[8],u=e[9],d=e[10],f=e[11],p=e[12],m=e[13],h=e[14],g=e[15],_=t*o-n*a,v=t*s-r*a,y=t*c-i*a,b=n*s-r*o,x=n*c-i*o,S=r*c-i*s,C=l*m-u*p,w=l*h-d*p,T=l*g-f*p,E=u*h-d*m,D=u*g-f*m,O=d*g-f*h,k=_*O-v*D+y*E+b*T-x*w+S*C;if(k===0)return this.set(0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0);let A=1/k;return e[0]=(o*O-s*D+c*E)*A,e[1]=(r*D-n*O-i*E)*A,e[2]=(m*S-h*x+g*b)*A,e[3]=(d*x-u*S-f*b)*A,e[4]=(s*T-a*O-c*w)*A,e[5]=(t*O-r*T+i*w)*A,e[6]=(h*y-p*S-g*v)*A,e[7]=(l*S-d*y+f*v)*A,e[8]=(a*D-o*T+c*C)*A,e[9]=(n*T-t*D-i*C)*A,e[10]=(p*x-m*y+g*_)*A,e[11]=(u*y-l*x-f*_)*A,e[12]=(o*w-a*E-s*C)*A,e[13]=(t*E-n*w+r*C)*A,e[14]=(m*v-p*b-h*_)*A,e[15]=(l*b-u*v+d*_)*A,this}scale(e){let t=this.elements,n=e.x,r=e.y,i=e.z;return t[0]*=n,t[4]*=r,t[8]*=i,t[1]*=n,t[5]*=r,t[9]*=i,t[2]*=n,t[6]*=r,t[10]*=i,t[3]*=n,t[7]*=r,t[11]*=i,this}getMaxScaleOnAxis(){let e=this.elements,t=e[0]*e[0]+e[1]*e[1]+e[2]*e[2],n=e[4]*e[4]+e[5]*e[5]+e[6]*e[6],r=e[8]*e[8]+e[9]*e[9]+e[10]*e[10];return Math.sqrt(Math.max(t,n,r))}makeTranslation(e,t,n){return e.isVector3?this.set(1,0,0,e.x,0,1,0,e.y,0,0,1,e.z,0,0,0,1):this.set(1,0,0,e,0,1,0,t,0,0,1,n,0,0,0,1),this}makeRotationX(e){let t=Math.cos(e),n=Math.sin(e);return this.set(1,0,0,0,0,t,-n,0,0,n,t,0,0,0,0,1),this}makeRotationY(e){let t=Math.cos(e),n=Math.sin(e);return this.set(t,0,n,0,0,1,0,0,-n,0,t,0,0,0,0,1),this}makeRotationZ(e){let t=Math.cos(e),n=Math.sin(e);return this.set(t,-n,0,0,n,t,0,0,0,0,1,0,0,0,0,1),this}makeRotationAxis(e,t){let n=Math.cos(t),r=Math.sin(t),i=1-n,a=e.x,o=e.y,s=e.z,c=i*a,l=i*o;return this.set(c*a+n,c*o-r*s,c*s+r*o,0,c*o+r*s,l*o+n,l*s-r*a,0,c*s-r*o,l*s+r*a,i*s*s+n,0,0,0,0,1),this}makeScale(e,t,n){return this.set(e,0,0,0,0,t,0,0,0,0,n,0,0,0,0,1),this}makeShear(e,t,n,r,i,a){return this.set(1,n,i,0,e,1,a,0,t,r,1,0,0,0,0,1),this}compose(e,t,n){let r=this.elements,i=t._x,a=t._y,o=t._z,s=t._w,c=i+i,l=a+a,u=o+o,d=i*c,f=i*l,p=i*u,m=a*l,h=a*u,g=o*u,_=s*c,v=s*l,y=s*u,b=n.x,x=n.y,S=n.z;return r[0]=(1-(m+g))*b,r[1]=(f+y)*b,r[2]=(p-v)*b,r[3]=0,r[4]=(f-y)*x,r[5]=(1-(d+g))*x,r[6]=(h+_)*x,r[7]=0,r[8]=(p+v)*S,r[9]=(h-_)*S,r[10]=(1-(d+m))*S,r[11]=0,r[12]=e.x,r[13]=e.y,r[14]=e.z,r[15]=1,this}decompose(e,t,n){let r=this.elements;e.x=r[12],e.y=r[13],e.z=r[14];let i=this.determinantAffine();if(i===0)return n.set(1,1,1),t.identity(),this;let a=tn.set(r[0],r[1],r[2]).length(),o=tn.set(r[4],r[5],r[6]).length(),s=tn.set(r[8],r[9],r[10]).length();i<0&&(a=-a),nn.copy(this);let c=1/a,l=1/o,u=1/s;return nn.elements[0]*=c,nn.elements[1]*=c,nn.elements[2]*=c,nn.elements[4]*=l,nn.elements[5]*=l,nn.elements[6]*=l,nn.elements[8]*=u,nn.elements[9]*=u,nn.elements[10]*=u,t.setFromRotationMatrix(nn),n.x=a,n.y=o,n.z=s,this}makePerspective(e,t,n,r,i,a,o=Ge,s=!1){let c=this.elements,l=2*i/(t-e),u=2*i/(n-r),d=(t+e)/(t-e),f=(n+r)/(n-r),p,m;if(s)p=i/(a-i),m=a*i/(a-i);else if(o===2e3)p=-(a+i)/(a-i),m=-2*a*i/(a-i);else if(o===2001)p=-a/(a-i),m=-a*i/(a-i);else throw Error(`THREE.Matrix4.makePerspective(): Invalid coordinate system: `+o);return c[0]=l,c[4]=0,c[8]=d,c[12]=0,c[1]=0,c[5]=u,c[9]=f,c[13]=0,c[2]=0,c[6]=0,c[10]=p,c[14]=m,c[3]=0,c[7]=0,c[11]=-1,c[15]=0,this}makeOrthographic(e,t,n,r,i,a,o=Ge,s=!1){let c=this.elements,l=2/(t-e),u=2/(n-r),d=-(t+e)/(t-e),f=-(n+r)/(n-r),p,m;if(s)p=1/(a-i),m=a/(a-i);else if(o===2e3)p=-2/(a-i),m=-(a+i)/(a-i);else if(o===2001)p=-1/(a-i),m=-i/(a-i);else throw Error(`THREE.Matrix4.makeOrthographic(): Invalid coordinate system: `+o);return c[0]=l,c[4]=0,c[8]=0,c[12]=d,c[1]=0,c[5]=u,c[9]=0,c[13]=f,c[2]=0,c[6]=0,c[10]=p,c[14]=m,c[3]=0,c[7]=0,c[11]=0,c[15]=1,this}equals(e){let t=this.elements,n=e.elements;for(let e=0;e<16;e++)if(t[e]!==n[e])return!1;return!0}fromArray(e,t=0){for(let n=0;n<16;n++)this.elements[n]=e[n+t];return this}toArray(e=[],t=0){let n=this.elements;return e[t]=n[0],e[t+1]=n[1],e[t+2]=n[2],e[t+3]=n[3],e[t+4]=n[4],e[t+5]=n[5],e[t+6]=n[6],e[t+7]=n[7],e[t+8]=n[8],e[t+9]=n[9],e[t+10]=n[10],e[t+11]=n[11],e[t+12]=n[12],e[t+13]=n[13],e[t+14]=n[14],e[t+15]=n[15],e}},tn=new V,nn=new en,rn=new V(0,0,0),an=new V(1,1,1),on=new V,sn=new V,cn=new V,ln=new en,un=new jt,dn=class e{constructor(t=0,n=0,r=0,i=e.DEFAULT_ORDER){this.isEuler=!0,this._x=t,this._y=n,this._z=r,this._order=i}get x(){return this._x}set x(e){this._x=e,this._onChangeCallback()}get y(){return this._y}set y(e){this._y=e,this._onChangeCallback()}get z(){return this._z}set z(e){this._z=e,this._onChangeCallback()}get order(){return this._order}set order(e){this._order=e,this._onChangeCallback()}set(e,t,n,r=this._order){return this._x=e,this._y=t,this._z=n,this._order=r,this._onChangeCallback(),this}clone(){return new this.constructor(this._x,this._y,this._z,this._order)}copy(e){return this._x=e._x,this._y=e._y,this._z=e._z,this._order=e._order,this._onChangeCallback(),this}setFromRotationMatrix(e,t=this._order,n=!0){let r=e.elements,i=r[0],a=r[4],o=r[8],s=r[1],c=r[5],l=r[9],u=r[2],d=r[6],f=r[10];switch(t){case`XYZ`:this._y=Math.asin(ct(o,-1,1)),Math.abs(o)<.9999999?(this._x=Math.atan2(-l,f),this._z=Math.atan2(-a,i)):(this._x=Math.atan2(d,c),this._z=0);break;case`YXZ`:this._x=Math.asin(-ct(l,-1,1)),Math.abs(l)<.9999999?(this._y=Math.atan2(o,f),this._z=Math.atan2(s,c)):(this._y=Math.atan2(-u,i),this._z=0);break;case`ZXY`:this._x=Math.asin(ct(d,-1,1)),Math.abs(d)<.9999999?(this._y=Math.atan2(-u,f),this._z=Math.atan2(-a,c)):(this._y=0,this._z=Math.atan2(s,i));break;case`ZYX`:this._y=Math.asin(-ct(u,-1,1)),Math.abs(u)<.9999999?(this._x=Math.atan2(d,f),this._z=Math.atan2(s,i)):(this._x=0,this._z=Math.atan2(-a,c));break;case`YZX`:this._z=Math.asin(ct(s,-1,1)),Math.abs(s)<.9999999?(this._x=Math.atan2(-l,c),this._y=Math.atan2(-u,i)):(this._x=0,this._y=Math.atan2(o,f));break;case`XZY`:this._z=Math.asin(-ct(a,-1,1)),Math.abs(a)<.9999999?(this._x=Math.atan2(d,c),this._y=Math.atan2(o,i)):(this._x=Math.atan2(-l,f),this._y=0);break;default:R(`Euler: .setFromRotationMatrix() encountered an unknown order: `+t)}return this._order=t,n===!0&&this._onChangeCallback(),this}setFromQuaternion(e,t,n){return ln.makeRotationFromQuaternion(e),this.setFromRotationMatrix(ln,t,n)}setFromVector3(e,t=this._order){return this.set(e.x,e.y,e.z,t)}reorder(e){return un.setFromEuler(this),this.setFromQuaternion(un,e)}equals(e){return e._x===this._x&&e._y===this._y&&e._z===this._z&&e._order===this._order}fromArray(e){return this._x=e[0],this._y=e[1],this._z=e[2],e[3]!==void 0&&(this._order=e[3]),this._onChangeCallback(),this}toArray(e=[],t=0){return e[t]=this._x,e[t+1]=this._y,e[t+2]=this._z,e[t+3]=this._order,e}_onChange(e){return this._onChangeCallback=e,this}_onChangeCallback(){}*[Symbol.iterator](){yield this._x,yield this._y,yield this._z,yield this._order}};dn.DEFAULT_ORDER=`XYZ`;var fn=class{constructor(){this.mask=1}set(e){this.mask=1<<e>>>0}enable(e){this.mask|=1<<e}enableAll(){this.mask=-1}toggle(e){this.mask^=1<<e}disable(e){this.mask&=~(1<<e)}disableAll(){this.mask=0}test(e){return(this.mask&e.mask)!==0}isEnabled(e){return!!(this.mask&1<<e)}},pn=0,mn=new V,hn=new jt,gn=new en,_n=new V,vn=new V,yn=new V,bn=new jt,xn=new V(1,0,0),Sn=new V(0,1,0),Cn=new V(0,0,1),wn={type:`added`},Tn={type:`removed`},En={type:`childadded`,child:null},Dn={type:`childremoved`,child:null},On=class e extends nt{constructor(){super(),this.isObject3D=!0,Object.defineProperty(this,"id",{value:pn++}),this.uuid=st(),this.name=``,this.type=`Object3D`,this.parent=null,this.children=[],this.up=e.DEFAULT_UP.clone();let t=new V,n=new dn,r=new jt,i=new V(1,1,1);function a(){r.setFromEuler(n,!1)}function o(){n.setFromQuaternion(r,void 0,!1)}n._onChange(a),r._onChange(o),Object.defineProperties(this,{position:{configurable:!0,enumerable:!0,value:t},rotation:{configurable:!0,enumerable:!0,value:n},quaternion:{configurable:!0,enumerable:!0,value:r},scale:{configurable:!0,enumerable:!0,value:i},modelViewMatrix:{value:new en},normalMatrix:{value:new H}}),this.matrix=new en,this.matrixWorld=new en,this.matrixAutoUpdate=e.DEFAULT_MATRIX_AUTO_UPDATE,this.matrixWorldAutoUpdate=e.DEFAULT_MATRIX_WORLD_AUTO_UPDATE,this.matrixWorldNeedsUpdate=!1,this.layers=new fn,this.visible=!0,this.castShadow=!1,this.receiveShadow=!1,this.frustumCulled=!0,this.renderOrder=0,this.animations=[],this.customDepthMaterial=void 0,this.customDistanceMaterial=void 0,this.static=!1,this.userData={},this.pivot=null}onBeforeShadow(){}onAfterShadow(){}onBeforeRender(){}onAfterRender(){}applyMatrix4(e){this.matrixAutoUpdate&&this.updateMatrix(),this.matrix.premultiply(e),this.matrix.decompose(this.position,this.quaternion,this.scale),this.pivot!==null&&this.position.copy(this.pivot).applyMatrix4(this.matrix).sub(this.pivot)}applyQuaternion(e){return this.quaternion.premultiply(e),this}setRotationFromAxisAngle(e,t){this.quaternion.setFromAxisAngle(e,t)}setRotationFromEuler(e){this.quaternion.setFromEuler(e,!0)}setRotationFromMatrix(e){this.quaternion.setFromRotationMatrix(e)}setRotationFromQuaternion(e){this.quaternion.copy(e)}rotateOnAxis(e,t){return hn.setFromAxisAngle(e,t),this.quaternion.multiply(hn),this}rotateOnWorldAxis(e,t){return hn.setFromAxisAngle(e,t),this.quaternion.premultiply(hn),this}rotateX(e){return this.rotateOnAxis(xn,e)}rotateY(e){return this.rotateOnAxis(Sn,e)}rotateZ(e){return this.rotateOnAxis(Cn,e)}translateOnAxis(e,t){return mn.copy(e).applyQuaternion(this.quaternion),this.position.add(mn.multiplyScalar(t)),this}translateX(e){return this.translateOnAxis(xn,e)}translateY(e){return this.translateOnAxis(Sn,e)}translateZ(e){return this.translateOnAxis(Cn,e)}localToWorld(e){return this.updateWorldMatrix(!0,!1),e.applyMatrix4(this.matrixWorld)}worldToLocal(e){return this.updateWorldMatrix(!0,!1),e.applyMatrix4(gn.copy(this.matrixWorld).invert())}lookAt(e,t,n){e.isVector3?_n.copy(e):_n.set(e,t,n);let r=this.parent;this.updateWorldMatrix(!0,!1),vn.setFromMatrixPosition(this.matrixWorld),this.isCamera||this.isLight?gn.lookAt(vn,_n,this.up):gn.lookAt(_n,vn,this.up),this.quaternion.setFromRotationMatrix(gn),r&&(gn.extractRotation(r.matrixWorld),hn.setFromRotationMatrix(gn),this.quaternion.premultiply(hn.invert()))}add(e){if(arguments.length>1){for(let e=0;e<arguments.length;e++)this.add(arguments[e]);return this}return e===this?(z(`Object3D.add: object can't be added as a child of itself.`,e),this):(e&&e.isObject3D?(e.removeFromParent(),e.parent=this,this.children.push(e),e.dispatchEvent(wn),En.child=e,this.dispatchEvent(En),En.child=null):z(`Object3D.add: object not an instance of THREE.Object3D.`,e),this)}remove(e){if(arguments.length>1){for(let e=0;e<arguments.length;e++)this.remove(arguments[e]);return this}let t=this.children.indexOf(e);return t!==-1&&(e.parent=null,this.children.splice(t,1),e.dispatchEvent(Tn),Dn.child=e,this.dispatchEvent(Dn),Dn.child=null),this}removeFromParent(){let e=this.parent;return e!==null&&e.remove(this),this}clear(){return this.remove(...this.children)}attach(e){return this.updateWorldMatrix(!0,!1),gn.copy(this.matrixWorld).invert(),e.parent!==null&&(e.parent.updateWorldMatrix(!0,!1),gn.multiply(e.parent.matrixWorld)),e.applyMatrix4(gn),e.removeFromParent(),e.parent=this,this.children.push(e),e.updateWorldMatrix(!1,!0),e.dispatchEvent(wn),En.child=e,this.dispatchEvent(En),En.child=null,this}getObjectById(e){return this.getObjectByProperty(`id`,e)}getObjectByName(e){return this.getObjectByProperty(`name`,e)}getObjectByProperty(e,t){if(this[e]===t)return this;for(let n=0,r=this.children.length;n<r;n++){let r=this.children[n].getObjectByProperty(e,t);if(r!==void 0)return r}}getObjectsByProperty(e,t,n=[]){this[e]===t&&n.push(this);let r=this.children;for(let i=0,a=r.length;i<a;i++)r[i].getObjectsByProperty(e,t,n);return n}getWorldPosition(e){return this.updateWorldMatrix(!0,!1),e.setFromMatrixPosition(this.matrixWorld)}getWorldQuaternion(e){return this.updateWorldMatrix(!0,!1),this.matrixWorld.decompose(vn,e,yn),e}getWorldScale(e){return this.updateWorldMatrix(!0,!1),this.matrixWorld.decompose(vn,bn,e),e}getWorldDirection(e){this.updateWorldMatrix(!0,!1);let t=this.matrixWorld.elements;return e.set(t[8],t[9],t[10]).normalize()}raycast(){}intersectsFrustum(){return!0}traverse(e){e(this);let t=this.children;for(let n=0,r=t.length;n<r;n++)t[n].traverse(e)}traverseVisible(e){if(this.visible===!1)return;e(this);let t=this.children;for(let n=0,r=t.length;n<r;n++)t[n].traverseVisible(e)}traverseAncestors(e){let t=this.parent;t!==null&&(e(t),t.traverseAncestors(e))}updateMatrix(){this.matrix.compose(this.position,this.quaternion,this.scale);let e=this.pivot;if(e!==null){let t=e.x,n=e.y,r=e.z,i=this.matrix.elements;i[12]+=t-i[0]*t-i[4]*n-i[8]*r,i[13]+=n-i[1]*t-i[5]*n-i[9]*r,i[14]+=r-i[2]*t-i[6]*n-i[10]*r}this.matrixWorldNeedsUpdate=!0}updateMatrixWorld(e){this.matrixAutoUpdate&&this.updateMatrix(),(this.matrixWorldNeedsUpdate||e)&&(this.matrixWorldAutoUpdate===!0&&(this.parent===null?this.matrixWorld.copy(this.matrix):this.matrixWorld.multiplyMatrices(this.parent.matrixWorld,this.matrix)),this.matrixWorldNeedsUpdate=!1,e=!0);let t=this.children;for(let n=0,r=t.length;n<r;n++)t[n].updateMatrixWorld(e)}updateWorldMatrix(e,t,n=!1){let r=this.parent;if(e===!0&&r!==null&&r.updateWorldMatrix(!0,!1),this.matrixAutoUpdate&&this.updateMatrix(),(this.matrixWorldNeedsUpdate||n)&&(this.matrixWorldAutoUpdate===!0&&(this.parent===null?this.matrixWorld.copy(this.matrix):this.matrixWorld.multiplyMatrices(this.parent.matrixWorld,this.matrix)),this.matrixWorldNeedsUpdate=!1,n=!0),t===!0){let e=this.children;for(let t=0,r=e.length;t<r;t++)e[t].updateWorldMatrix(!1,!0,n)}}toJSON(e){let t=e===void 0||typeof e==`string`,n={};t&&(e={geometries:{},materials:{},textures:{},images:{},shapes:{},skeletons:{},animations:{},nodes:{}},n.metadata={version:4.7,type:`Object`,generator:`Object3D.toJSON`});let r={};r.uuid=this.uuid,r.type=this.type,r.name=this.name,r.castShadow=this.castShadow,r.receiveShadow=this.receiveShadow,r.visible=this.visible,r.frustumCulled=this.frustumCulled,r.renderOrder=this.renderOrder,r.static=this.static,r.matrixAutoUpdate=this.matrixAutoUpdate,Object.keys(this.userData).length>0&&(r.userData=this.userData),r.layers=this.layers.mask,r.matrix=this.matrix.toArray(),r.up=this.up.toArray(),this.pivot!==null&&(r.pivot=this.pivot.toArray()),this.morphTargetDictionary!==void 0&&(r.morphTargetDictionary=Object.assign({},this.morphTargetDictionary)),this.morphTargetInfluences!==void 0&&(r.morphTargetInfluences=this.morphTargetInfluences.slice()),this.isInstancedMesh&&(r.type=`InstancedMesh`,r.count=this.count,r.instanceMatrix=this.instanceMatrix.toJSON(),this.instanceColor!==null&&(r.instanceColor=this.instanceColor.toJSON())),this.isBatchedMesh&&(r.type=`BatchedMesh`,r.perObjectFrustumCulled=this.perObjectFrustumCulled,r.sortObjects=this.sortObjects,r.drawRanges=this._drawRanges,r.reservedRanges=this._reservedRanges,r.geometryInfo=this._geometryInfo.map(e=>({...e,boundingBox:e.boundingBox?e.boundingBox.toJSON():void 0,boundingSphere:e.boundingSphere?e.boundingSphere.toJSON():void 0})),r.instanceInfo=this._instanceInfo.map(e=>({...e})),r.availableInstanceIds=this._availableInstanceIds.slice(),r.availableGeometryIds=this._availableGeometryIds.slice(),r.nextIndexStart=this._nextIndexStart,r.nextVertexStart=this._nextVertexStart,r.geometryCount=this._geometryCount,r.maxInstanceCount=this._maxInstanceCount,r.maxVertexCount=this._maxVertexCount,r.maxIndexCount=this._maxIndexCount,r.geometryInitialized=this._geometryInitialized,r.matricesTexture=this._matricesTexture.toJSON(e),r.indirectTexture=this._indirectTexture.toJSON(e),this._colorsTexture!==null&&(r.colorsTexture=this._colorsTexture.toJSON(e)),this.boundingSphere!==null&&(r.boundingSphere=this.boundingSphere.toJSON()),this.boundingBox!==null&&(r.boundingBox=this.boundingBox.toJSON()));function i(t,n){return t[n.uuid]===void 0&&(t[n.uuid]=n.toJSON(e)),n.uuid}if(this.isScene)this.background&&(this.background.isColor?r.background=this.background.toJSON():this.background.isTexture&&(r.background=this.background.toJSON(e).uuid)),this.environment&&this.environment.isTexture&&this.environment.isRenderTargetTexture!==!0&&(r.environment=this.environment.toJSON(e).uuid);else if(this.isMesh||this.isLine||this.isPoints){r.geometry=i(e.geometries,this.geometry);let t=this.geometry.parameters;if(t!==void 0&&t.shapes!==void 0){let n=t.shapes;if(Array.isArray(n))for(let t=0,r=n.length;t<r;t++){let r=n[t];i(e.shapes,r)}else i(e.shapes,n)}}if(this.isSkinnedMesh&&(r.bindMode=this.bindMode,r.bindMatrix=this.bindMatrix.toArray(),this.skeleton!==void 0&&(i(e.skeletons,this.skeleton),r.skeleton=this.skeleton.uuid)),this.material!==void 0){if(Array.isArray(this.material)){let t=[];for(let n=0,r=this.material.length;n<r;n++)t.push(i(e.materials,this.material[n]));r.material=t}else r.material=i(e.materials,this.material)}if(this.children.length>0){r.children=[];for(let t=0;t<this.children.length;t++)r.children.push(this.children[t].toJSON(e).object)}if(this.animations.length>0){r.animations=[];for(let t=0;t<this.animations.length;t++){let n=this.animations[t];r.animations.push(i(e.animations,n))}}if(t){let t=a(e.geometries),r=a(e.materials),i=a(e.textures),o=a(e.images),s=a(e.shapes),c=a(e.skeletons),l=a(e.animations),u=a(e.nodes);t.length>0&&(n.geometries=t),r.length>0&&(n.materials=r),i.length>0&&(n.textures=i),o.length>0&&(n.images=o),s.length>0&&(n.shapes=s),c.length>0&&(n.skeletons=c),l.length>0&&(n.animations=l),u.length>0&&(n.nodes=u)}return n.object=r,n;function a(e){let t=[];for(let n in e){let r=e[n];delete r.metadata,t.push(r)}return t}}clone(e){return new this.constructor().copy(this,e)}copy(e,t=!0){if(this.name=e.name,this.up.copy(e.up),this.position.copy(e.position),this.rotation.order=e.rotation.order,this.quaternion.copy(e.quaternion),this.scale.copy(e.scale),this.pivot=e.pivot===null?null:e.pivot.clone(),this.matrix.copy(e.matrix),this.matrixWorld.copy(e.matrixWorld),this.matrixAutoUpdate=e.matrixAutoUpdate,this.matrixWorldAutoUpdate=e.matrixWorldAutoUpdate,this.matrixWorldNeedsUpdate=e.matrixWorldNeedsUpdate,this.layers.mask=e.layers.mask,this.visible=e.visible,this.castShadow=e.castShadow,this.receiveShadow=e.receiveShadow,this.frustumCulled=e.frustumCulled,this.renderOrder=e.renderOrder,this.static=e.static,this.animations=e.animations.slice(),this.userData=JSON.parse(JSON.stringify(e.userData)),t===!0)for(let t=0;t<e.children.length;t++){let n=e.children[t];this.add(n.clone())}return this}dispose(){this.dispatchEvent({type:`dispose`})}};On.DEFAULT_UP=new V(0,1,0),On.DEFAULT_MATRIX_AUTO_UPDATE=!0,On.DEFAULT_MATRIX_WORLD_AUTO_UPDATE=!0;var U=class extends On{constructor(){super(),this.isGroup=!0,this.type=`Group`}},kn={type:`move`},An=class{constructor(){this._targetRay=null,this._grip=null,this._hand=null}getHandSpace(){return this._hand===null&&(this._hand=new U,this._hand.matrixAutoUpdate=!1,this._hand.visible=!1,this._hand.joints={},this._hand.inputState={pinching:!1}),this._hand}getTargetRaySpace(){return this._targetRay===null&&(this._targetRay=new U,this._targetRay.matrixAutoUpdate=!1,this._targetRay.visible=!1,this._targetRay.hasLinearVelocity=!1,this._targetRay.linearVelocity=new V,this._targetRay.hasAngularVelocity=!1,this._targetRay.angularVelocity=new V),this._targetRay}getGripSpace(){return this._grip===null&&(this._grip=new U,this._grip.matrixAutoUpdate=!1,this._grip.visible=!1,this._grip.hasLinearVelocity=!1,this._grip.linearVelocity=new V,this._grip.hasAngularVelocity=!1,this._grip.angularVelocity=new V,this._grip.eventsEnabled=!1),this._grip}dispatchEvent(e){return this._targetRay!==null&&this._targetRay.dispatchEvent(e),this._grip!==null&&this._grip.dispatchEvent(e),this._hand!==null&&this._hand.dispatchEvent(e),this}connect(e){if(e&&e.hand){let t=this._hand;if(t)for(let n of e.hand.values())this._getHandJoint(t,n)}return this.dispatchEvent({type:`connected`,data:e}),this}disconnect(e){return this.dispatchEvent({type:`disconnected`,data:e}),this._targetRay!==null&&(this._targetRay.visible=!1),this._grip!==null&&(this._grip.visible=!1),this._hand!==null&&(this._hand.visible=!1),this}update(e,t,n){let r=null,i=null,a=null,o=this._targetRay,s=this._grip,c=this._hand;if(e&&t.session.visibilityState!==`visible-blurred`){if(c&&e.hand){a=!0;for(let r of e.hand.values()){let e=t.getJointPose(r,n),i=this._getHandJoint(c,r);e!==null&&(i.matrix.fromArray(e.transform.matrix),i.matrix.decompose(i.position,i.quaternion,i.scale),i.matrixWorldNeedsUpdate=!0,i.jointRadius=e.radius),i.visible=e!==null}let r=c.joints[`index-finger-tip`],i=c.joints[`thumb-tip`],o=r.position.distanceTo(i.position);c.inputState.pinching&&o>.025?(c.inputState.pinching=!1,this.dispatchEvent({type:`pinchend`,handedness:e.handedness,target:this})):!c.inputState.pinching&&o<=.015&&(c.inputState.pinching=!0,this.dispatchEvent({type:`pinchstart`,handedness:e.handedness,target:this}))}else s!==null&&e.gripSpace&&(i=t.getPose(e.gripSpace,n),i!==null&&(s.matrix.fromArray(i.transform.matrix),s.matrix.decompose(s.position,s.quaternion,s.scale),s.matrixWorldNeedsUpdate=!0,i.linearVelocity?(s.hasLinearVelocity=!0,s.linearVelocity.copy(i.linearVelocity)):s.hasLinearVelocity=!1,i.angularVelocity?(s.hasAngularVelocity=!0,s.angularVelocity.copy(i.angularVelocity)):s.hasAngularVelocity=!1,s.eventsEnabled&&s.dispatchEvent({type:`gripUpdated`,data:e,target:this})));o!==null&&(r=t.getPose(e.targetRaySpace,n),r===null&&i!==null&&(r=i),r!==null&&(o.matrix.fromArray(r.transform.matrix),o.matrix.decompose(o.position,o.quaternion,o.scale),o.matrixWorldNeedsUpdate=!0,r.linearVelocity?(o.hasLinearVelocity=!0,o.linearVelocity.copy(r.linearVelocity)):o.hasLinearVelocity=!1,r.angularVelocity?(o.hasAngularVelocity=!0,o.angularVelocity.copy(r.angularVelocity)):o.hasAngularVelocity=!1,this.dispatchEvent(kn)))}return o!==null&&(o.visible=r!==null),s!==null&&(s.visible=i!==null),c!==null&&(c.visible=a!==null),this}_getHandJoint(e,t){if(e.joints[t.jointName]===void 0){let n=new U;n.matrixAutoUpdate=!1,n.visible=!1,e.joints[t.jointName]=n,e.add(n)}return e.joints[t.jointName]}},jn={aliceblue:0xf0f8ff,antiquewhite:0xfaebd7,aqua:65535,aquamarine:8388564,azure:0xf0ffff,beige:0xf5f5dc,bisque:0xffe4c4,black:0,blanchedalmond:0xffebcd,blue:255,blueviolet:9055202,brown:0xa52a2a,burlywood:0xdeb887,cadetblue:6266528,chartreuse:8388352,chocolate:0xd2691e,coral:0xff7f50,cornflowerblue:6591981,cornsilk:0xfff8dc,crimson:0xdc143c,cyan:65535,darkblue:139,darkcyan:35723,darkgoldenrod:0xb8860b,darkgray:0xa9a9a9,darkgreen:25600,darkgrey:0xa9a9a9,darkkhaki:0xbdb76b,darkmagenta:9109643,darkolivegreen:5597999,darkorange:0xff8c00,darkorchid:0x9932cc,darkred:9109504,darksalmon:0xe9967a,darkseagreen:9419919,darkslateblue:4734347,darkslategray:3100495,darkslategrey:3100495,darkturquoise:52945,darkviolet:9699539,deeppink:0xff1493,deepskyblue:49151,dimgray:6908265,dimgrey:6908265,dodgerblue:2003199,firebrick:0xb22222,floralwhite:0xfffaf0,forestgreen:2263842,fuchsia:0xff00ff,gainsboro:0xdcdcdc,ghostwhite:0xf8f8ff,gold:0xffd700,goldenrod:0xdaa520,gray:8421504,green:32768,greenyellow:0xadff2f,grey:8421504,honeydew:0xf0fff0,hotpink:0xff69b4,indianred:0xcd5c5c,indigo:4915330,ivory:0xfffff0,khaki:0xf0e68c,lavender:0xe6e6fa,lavenderblush:0xfff0f5,lawngreen:8190976,lemonchiffon:0xfffacd,lightblue:0xadd8e6,lightcoral:0xf08080,lightcyan:0xe0ffff,lightgoldenrodyellow:0xfafad2,lightgray:0xd3d3d3,lightgreen:9498256,lightgrey:0xd3d3d3,lightpink:0xffb6c1,lightsalmon:0xffa07a,lightseagreen:2142890,lightskyblue:8900346,lightslategray:7833753,lightslategrey:7833753,lightsteelblue:0xb0c4de,lightyellow:0xffffe0,lime:65280,limegreen:3329330,linen:0xfaf0e6,magenta:0xff00ff,maroon:8388608,mediumaquamarine:6737322,mediumblue:205,mediumorchid:0xba55d3,mediumpurple:9662683,mediumseagreen:3978097,mediumslateblue:8087790,mediumspringgreen:64154,mediumturquoise:4772300,mediumvioletred:0xc71585,midnightblue:1644912,mintcream:0xf5fffa,mistyrose:0xffe4e1,moccasin:0xffe4b5,navajowhite:0xffdead,navy:128,oldlace:0xfdf5e6,olive:8421376,olivedrab:7048739,orange:0xffa500,orangered:0xff4500,orchid:0xda70d6,palegoldenrod:0xeee8aa,palegreen:0x98fb98,paleturquoise:0xafeeee,palevioletred:0xdb7093,papayawhip:0xffefd5,peachpuff:0xffdab9,peru:0xcd853f,pink:0xffc0cb,plum:0xdda0dd,powderblue:0xb0e0e6,purple:8388736,rebeccapurple:6697881,red:0xff0000,rosybrown:0xbc8f8f,royalblue:4286945,saddlebrown:9127187,salmon:0xfa8072,sandybrown:0xf4a460,seagreen:3050327,seashell:0xfff5ee,sienna:0xa0522d,silver:0xc0c0c0,skyblue:8900331,slateblue:6970061,slategray:7372944,slategrey:7372944,snow:0xfffafa,springgreen:65407,steelblue:4620980,tan:0xd2b48c,teal:32896,thistle:0xd8bfd8,tomato:0xff6347,turquoise:4251856,violet:0xee82ee,wheat:0xf5deb3,white:0xffffff,whitesmoke:0xf5f5f5,yellow:0xffff00,yellowgreen:0x9acd32},Mn={h:0,s:0,l:0},Nn={h:0,s:0,l:0};function Pn(e,t,n){return n<0&&(n+=1),n>1&&--n,n<1/6?e+(t-e)*6*n:n<.5?t:n<2/3?e+(t-e)*6*(2/3-n):e}var W=class{constructor(e,t,n){return this.isColor=!0,this.r=1,this.g=1,this.b=1,this.set(e,t,n)}set(e,t,n){if(t===void 0&&n===void 0){let t=e;t&&t.isColor?this.copy(t):typeof t==`number`?this.setHex(t):typeof t==`string`&&this.setStyle(t)}else this.setRGB(e,t,n);return this}setScalar(e){return this.r=e,this.g=e,this.b=e,this}setHex(e,t=ze){return e=Math.floor(e),this.r=(e>>16&255)/255,this.g=(e>>8&255)/255,this.b=(e&255)/255,Rt.colorSpaceToWorking(this,t),this}setRGB(e,t,n,r=Rt.workingColorSpace){return this.r=e,this.g=t,this.b=n,Rt.colorSpaceToWorking(this,r),this}setHSL(e,t,n,r=Rt.workingColorSpace){if(e=lt(e,1),t=ct(t,0,1),n=ct(n,0,1),t===0)this.r=this.g=this.b=n;else{let r=n<=.5?n*(1+t):n+t-n*t,i=2*n-r;this.r=Pn(i,r,e+1/3),this.g=Pn(i,r,e),this.b=Pn(i,r,e-1/3)}return Rt.colorSpaceToWorking(this,r),this}setStyle(e,t=ze){function n(t){t!==void 0&&parseFloat(t)<1&&R(`Color: Alpha component of `+e+` will be ignored.`)}let r;if(r=/^(\w+)\(([^\)]*)\)/.exec(e)){let i,a=r[1],o=r[2];switch(a){case`rgb`:case`rgba`:if(i=/^\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*(\d+(?:\.\d+)?|\.\d+)\s*)?$/.exec(o))return n(i[4]),this.setRGB(Math.min(255,parseInt(i[1],10))/255,Math.min(255,parseInt(i[2],10))/255,Math.min(255,parseInt(i[3],10))/255,t);if(i=/^\s*(\d+(?:\.\d+)?|\.\d+)\%\s*,\s*(\d+(?:\.\d+)?|\.\d+)\%\s*,\s*(\d+(?:\.\d+)?|\.\d+)\%\s*(?:,\s*(\d+(?:\.\d+)?|\.\d+)\s*)?$/.exec(o))return n(i[4]),this.setRGB(Math.min(100,parseFloat(i[1]))/100,Math.min(100,parseFloat(i[2]))/100,Math.min(100,parseFloat(i[3]))/100,t);break;case`hsl`:case`hsla`:if(i=/^\s*([+-]?(?:\d+(?:\.\d+)?|\.\d+))\s*,\s*(\d+(?:\.\d+)?|\.\d+)\%\s*,\s*(\d+(?:\.\d+)?|\.\d+)\%\s*(?:,\s*(\d+(?:\.\d+)?|\.\d+)\s*)?$/.exec(o))return n(i[4]),this.setHSL(parseFloat(i[1])/360,parseFloat(i[2])/100,parseFloat(i[3])/100,t);break;default:R(`Color: Unknown color model `+e)}}else if(r=/^\#([A-Fa-f\d]+)$/.exec(e)){let n=r[1],i=n.length;if(i===3)return this.setRGB(parseInt(n.charAt(0),16)/15,parseInt(n.charAt(1),16)/15,parseInt(n.charAt(2),16)/15,t);if(i===6)return this.setHex(parseInt(n,16),t);R(`Color: Invalid hex color `+e)}else if(e&&e.length>0)return this.setColorName(e,t);return this}setColorName(e,t=ze){let n=jn[e.toLowerCase()];return n===void 0?R(`Color: Unknown color `+e):this.setHex(n,t),this}clone(){return new this.constructor(this.r,this.g,this.b)}copy(e){return this.r=e.r,this.g=e.g,this.b=e.b,this}copySRGBToLinear(e){return this.r=zt(e.r),this.g=zt(e.g),this.b=zt(e.b),this}copyLinearToSRGB(e){return this.r=Bt(e.r),this.g=Bt(e.g),this.b=Bt(e.b),this}convertSRGBToLinear(){return this.copySRGBToLinear(this),this}convertLinearToSRGB(){return this.copyLinearToSRGB(this),this}getHex(e=ze){return Rt.workingToColorSpace(Fn.copy(this),e),Math.round(ct(Fn.r*255,0,255))*65536+Math.round(ct(Fn.g*255,0,255))*256+Math.round(ct(Fn.b*255,0,255))}getHexString(e=ze){return(`000000`+this.getHex(e).toString(16)).slice(-6)}getHSL(e,t=Rt.workingColorSpace){Rt.workingToColorSpace(Fn.copy(this),t);let n=Fn.r,r=Fn.g,i=Fn.b,a=Math.max(n,r,i),o=Math.min(n,r,i),s,c,l=(o+a)/2;if(o===a)s=0,c=0;else{let e=a-o;switch(c=l<=.5?e/(a+o):e/(2-a-o),a){case n:s=(r-i)/e+(r<i?6:0);break;case r:s=(i-n)/e+2;break;case i:s=(n-r)/e+4}s/=6}return e.h=s,e.s=c,e.l=l,e}getRGB(e,t=Rt.workingColorSpace){return Rt.workingToColorSpace(Fn.copy(this),t),e.r=Fn.r,e.g=Fn.g,e.b=Fn.b,e}getStyle(e=ze){Rt.workingToColorSpace(Fn.copy(this),e);let t=Fn.r,n=Fn.g,r=Fn.b;return e===`srgb`?`rgb(${Math.round(t*255)},${Math.round(n*255)},${Math.round(r*255)})`:`color(${e} ${t.toFixed(3)} ${n.toFixed(3)} ${r.toFixed(3)})`}offsetHSL(e,t,n){return this.getHSL(Mn),this.setHSL(Mn.h+e,Mn.s+t,Mn.l+n)}add(e){return this.r+=e.r,this.g+=e.g,this.b+=e.b,this}addColors(e,t){return this.r=e.r+t.r,this.g=e.g+t.g,this.b=e.b+t.b,this}addScalar(e){return this.r+=e,this.g+=e,this.b+=e,this}sub(e){return this.r=Math.max(0,this.r-e.r),this.g=Math.max(0,this.g-e.g),this.b=Math.max(0,this.b-e.b),this}multiply(e){return this.r*=e.r,this.g*=e.g,this.b*=e.b,this}multiplyScalar(e){return this.r*=e,this.g*=e,this.b*=e,this}lerp(e,t){return this.r+=(e.r-this.r)*t,this.g+=(e.g-this.g)*t,this.b+=(e.b-this.b)*t,this}lerpColors(e,t,n){return this.r=e.r+(t.r-e.r)*n,this.g=e.g+(t.g-e.g)*n,this.b=e.b+(t.b-e.b)*n,this}lerpHSL(e,t){this.getHSL(Mn),e.getHSL(Nn);let n=ft(Mn.h,Nn.h,t),r=ft(Mn.s,Nn.s,t),i=ft(Mn.l,Nn.l,t);return this.setHSL(n,r,i),this}setFromVector3(e){return this.r=e.x,this.g=e.y,this.b=e.z,this}applyMatrix3(e){let t=this.r,n=this.g,r=this.b,i=e.elements;return this.r=i[0]*t+i[3]*n+i[6]*r,this.g=i[1]*t+i[4]*n+i[7]*r,this.b=i[2]*t+i[5]*n+i[8]*r,this}equals(e){return e.r===this.r&&e.g===this.g&&e.b===this.b}fromArray(e,t=0){return this.r=e[t],this.g=e[t+1],this.b=e[t+2],this}toArray(e=[],t=0){return e[t]=this.r,e[t+1]=this.g,e[t+2]=this.b,e}fromBufferAttribute(e,t){return this.r=e.getX(t),this.g=e.getY(t),this.b=e.getZ(t),this}toJSON(){return this.getHex()}*[Symbol.iterator](){yield this.r,yield this.g,yield this.b}},Fn=new W;W.NAMES=jn;var In=class e{constructor(e,t=25e-5){this.isFogExp2=!0,this.name=``,this.color=new W(e),this.density=t}clone(){return new e(this.color,this.density)}toJSON(){return{type:`FogExp2`,name:this.name,color:this.color.getHex(),density:this.density}}},Ln=class extends On{constructor(){super(),this.isScene=!0,this.type=`Scene`,this.background=null,this.environment=null,this.fog=null,this.backgroundBlurriness=0,this.backgroundIntensity=1,this.backgroundRotation=new dn,this.environmentIntensity=1,this.environmentRotation=new dn,this.overrideMaterial=null,typeof __THREE_DEVTOOLS__<`u`&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent(`observe`,{detail:this}))}copy(e,t){return super.copy(e,t),this.background=e.background===null?null:e.background.clone(),this.environment=e.environment===null?null:e.environment.clone(),this.fog=e.fog===null?null:e.fog.clone(),this.backgroundBlurriness=e.backgroundBlurriness,this.backgroundIntensity=e.backgroundIntensity,this.backgroundRotation.copy(e.backgroundRotation),this.environmentIntensity=e.environmentIntensity,this.environmentRotation.copy(e.environmentRotation),this.overrideMaterial=e.overrideMaterial===null?null:e.overrideMaterial.clone(),this.matrixAutoUpdate=e.matrixAutoUpdate,this}toJSON(e){let t=super.toJSON(e);return this.fog!==null&&(t.object.fog=this.fog.toJSON()),t.object.backgroundBlurriness=this.backgroundBlurriness,t.object.backgroundIntensity=this.backgroundIntensity,t.object.backgroundRotation=this.backgroundRotation.toArray(),t.object.environmentIntensity=this.environmentIntensity,t.object.environmentRotation=this.environmentRotation.toArray(),t}},Rn=new V,zn=new V,Bn=new V,Vn=new V,Hn=new V,Un=new V,Wn=new V,Gn=new V,Kn=new V,qn=new V,Jn=new Yt,Yn=new Yt,Xn=new Yt,Zn=class e{constructor(e=new V,t=new V,n=new V){this.a=e,this.b=t,this.c=n}static getNormal(e,t,n,r){r.subVectors(n,t),Rn.subVectors(e,t),r.cross(Rn);let i=r.lengthSq();return i>0?r.multiplyScalar(1/Math.sqrt(i)):r.set(0,0,0)}static getBarycoord(e,t,n,r,i){Rn.subVectors(r,t),zn.subVectors(n,t),Bn.subVectors(e,t);let a=Rn.dot(Rn),o=Rn.dot(zn),s=Rn.dot(Bn),c=zn.dot(zn),l=zn.dot(Bn),u=a*c-o*o;if(u===0)return i.set(0,0,0),null;let d=1/u,f=(c*s-o*l)*d,p=(a*l-o*s)*d;return i.set(1-f-p,p,f)}static containsPoint(e,t,n,r){return this.getBarycoord(e,t,n,r,Vn)!==null&&Vn.x>=0&&Vn.y>=0&&Vn.x+Vn.y<=1}static getInterpolation(e,t,n,r,i,a,o,s){return this.getBarycoord(e,t,n,r,Vn)===null?(s.x=0,s.y=0,`z`in s&&(s.z=0),`w`in s&&(s.w=0),null):(s.setScalar(0),s.addScaledVector(i,Vn.x),s.addScaledVector(a,Vn.y),s.addScaledVector(o,Vn.z),s)}static getInterpolatedAttribute(e,t,n,r,i,a){return Jn.setScalar(0),Yn.setScalar(0),Xn.setScalar(0),Jn.fromBufferAttribute(e,t),Yn.fromBufferAttribute(e,n),Xn.fromBufferAttribute(e,r),a.setScalar(0),a.addScaledVector(Jn,i.x),a.addScaledVector(Yn,i.y),a.addScaledVector(Xn,i.z),a}static isFrontFacing(e,t,n,r){return Rn.subVectors(n,t),zn.subVectors(e,t),Rn.cross(zn).dot(r)<0}set(e,t,n){return this.a.copy(e),this.b.copy(t),this.c.copy(n),this}setFromPointsAndIndices(e,t,n,r){return this.a.copy(e[t]),this.b.copy(e[n]),this.c.copy(e[r]),this}setFromAttributeAndIndices(e,t,n,r){return this.a.fromBufferAttribute(e,t),this.b.fromBufferAttribute(e,n),this.c.fromBufferAttribute(e,r),this}clone(){return new this.constructor().copy(this)}copy(e){return this.a.copy(e.a),this.b.copy(e.b),this.c.copy(e.c),this}getArea(){return Rn.subVectors(this.c,this.b),zn.subVectors(this.a,this.b),Rn.cross(zn).length()*.5}getMidpoint(e){return e.addVectors(this.a,this.b).add(this.c).multiplyScalar(1/3)}getNormal(t){return e.getNormal(this.a,this.b,this.c,t)}getPlane(e){return e.setFromCoplanarPoints(this.a,this.b,this.c)}getBarycoord(t,n){return e.getBarycoord(t,this.a,this.b,this.c,n)}getInterpolation(t,n,r,i,a){return e.getInterpolation(t,this.a,this.b,this.c,n,r,i,a)}containsPoint(t){return e.containsPoint(t,this.a,this.b,this.c)}isFrontFacing(t){return e.isFrontFacing(this.a,this.b,this.c,t)}intersectsBox(e){return e.intersectsTriangle(this)}closestPointToPoint(e,t){let n=this.a,r=this.b,i=this.c,a,o;Hn.subVectors(r,n),Un.subVectors(i,n),Gn.subVectors(e,n);let s=Hn.dot(Gn),c=Un.dot(Gn);if(s<=0&&c<=0)return t.copy(n);Kn.subVectors(e,r);let l=Hn.dot(Kn),u=Un.dot(Kn);if(l>=0&&u<=l)return t.copy(r);let d=s*u-l*c;if(d<=0&&s>=0&&l<=0&&s-l>0)return a=s/(s-l),t.copy(n).addScaledVector(Hn,a);qn.subVectors(e,i);let f=Hn.dot(qn),p=Un.dot(qn);if(p>=0&&f<=p)return t.copy(i);let m=f*c-s*p;if(m<=0&&c>=0&&p<=0)return o=c/(c-p),t.copy(n).addScaledVector(Un,o);let h=l*p-f*u;if(h<=0&&u-l>=0&&f-p>=0)return Wn.subVectors(i,r),o=(u-l)/(u-l+(f-p)),t.copy(r).addScaledVector(Wn,o);let g=1/(h+m+d);return a=m*g,o=d*g,t.copy(n).addScaledVector(Hn,a).addScaledVector(Un,o)}equals(e){return e.a.equals(this.a)&&e.b.equals(this.b)&&e.c.equals(this.c)}},Qn=class{constructor(e=new V(1/0,1/0,1/0),t=new V(-1/0,-1/0,-1/0)){this.isBox3=!0,this.min=e,this.max=t}set(e,t){return this.min.copy(e),this.max.copy(t),this}setFromArray(e){this.makeEmpty();for(let t=0,n=e.length;t<n;t+=3)this.expandByPoint(er.fromArray(e,t));return this}setFromBufferAttribute(e){this.makeEmpty();for(let t=0,n=e.count;t<n;t++)this.expandByPoint(er.fromBufferAttribute(e,t));return this}setFromPoints(e){this.makeEmpty();for(let t=0,n=e.length;t<n;t++)this.expandByPoint(e[t]);return this}setFromCenterAndSize(e,t){let n=er.copy(t).multiplyScalar(.5);return this.min.copy(e).sub(n),this.max.copy(e).add(n),this}setFromObject(e,t=!1){return this.makeEmpty(),this.expandByObject(e,t)}clone(){return new this.constructor().copy(this)}copy(e){return this.min.copy(e.min),this.max.copy(e.max),this}makeEmpty(){return this.min.x=this.min.y=this.min.z=1/0,this.max.x=this.max.y=this.max.z=-1/0,this}isEmpty(){return this.max.x<this.min.x||this.max.y<this.min.y||this.max.z<this.min.z}getCenter(e){return this.isEmpty()?e.set(0,0,0):e.addVectors(this.min,this.max).multiplyScalar(.5)}getSize(e){return this.isEmpty()?e.set(0,0,0):e.subVectors(this.max,this.min)}expandByPoint(e){return this.min.min(e),this.max.max(e),this}expandByVector(e){return this.min.sub(e),this.max.add(e),this}expandByScalar(e){return this.min.addScalar(-e),this.max.addScalar(e),this}expandByObject(e,t=!1){e.updateWorldMatrix(!1,!1);let n=e.geometry;if(n!==void 0){let r=n.getAttribute(`position`);if(t===!0&&r!==void 0&&e.isInstancedMesh!==!0&&e.isBatchedMesh!==!0)for(let t=0,n=r.count;t<n;t++)e.isMesh===!0?e.getVertexPosition(t,er):er.fromBufferAttribute(r,t),er.applyMatrix4(e.matrixWorld),this.expandByPoint(er);else e.boundingBox===void 0?(n.boundingBox===null&&n.computeBoundingBox(),tr.copy(n.boundingBox)):(e.boundingBox===null&&e.computeBoundingBox(),tr.copy(e.boundingBox)),tr.applyMatrix4(e.matrixWorld),this.union(tr)}let r=e.children;for(let e=0,n=r.length;e<n;e++)this.expandByObject(r[e],t);return this}containsPoint(e){return e.x>=this.min.x&&e.x<=this.max.x&&e.y>=this.min.y&&e.y<=this.max.y&&e.z>=this.min.z&&e.z<=this.max.z}containsBox(e){return this.min.x<=e.min.x&&e.max.x<=this.max.x&&this.min.y<=e.min.y&&e.max.y<=this.max.y&&this.min.z<=e.min.z&&e.max.z<=this.max.z}getParameter(e,t){return t.set((e.x-this.min.x)/(this.max.x-this.min.x),(e.y-this.min.y)/(this.max.y-this.min.y),(e.z-this.min.z)/(this.max.z-this.min.z))}intersectsBox(e){return e.max.x>=this.min.x&&e.min.x<=this.max.x&&e.max.y>=this.min.y&&e.min.y<=this.max.y&&e.max.z>=this.min.z&&e.min.z<=this.max.z}intersectsSphere(e){return this.clampPoint(e.center,er),er.distanceToSquared(e.center)<=e.radius*e.radius}intersectsPlane(e){let t,n;return e.normal.x>0?(t=e.normal.x*this.min.x,n=e.normal.x*this.max.x):(t=e.normal.x*this.max.x,n=e.normal.x*this.min.x),e.normal.y>0?(t+=e.normal.y*this.min.y,n+=e.normal.y*this.max.y):(t+=e.normal.y*this.max.y,n+=e.normal.y*this.min.y),e.normal.z>0?(t+=e.normal.z*this.min.z,n+=e.normal.z*this.max.z):(t+=e.normal.z*this.max.z,n+=e.normal.z*this.min.z),t<=-e.constant&&n>=-e.constant}intersectsTriangle(e){if(this.isEmpty())return!1;this.getCenter(cr),lr.subVectors(this.max,cr),nr.subVectors(e.a,cr),rr.subVectors(e.b,cr),ir.subVectors(e.c,cr),ar.subVectors(rr,nr),or.subVectors(ir,rr),sr.subVectors(nr,ir);let t=[0,-ar.z,ar.y,0,-or.z,or.y,0,-sr.z,sr.y,ar.z,0,-ar.x,or.z,0,-or.x,sr.z,0,-sr.x,-ar.y,ar.x,0,-or.y,or.x,0,-sr.y,sr.x,0];return!fr(t,nr,rr,ir,lr)||(t=[1,0,0,0,1,0,0,0,1],!fr(t,nr,rr,ir,lr))?!1:(ur.crossVectors(ar,or),t=[ur.x,ur.y,ur.z],fr(t,nr,rr,ir,lr))}clampPoint(e,t){return t.copy(e).clamp(this.min,this.max)}distanceToPoint(e){return this.clampPoint(e,er).distanceTo(e)}getBoundingSphere(e){return this.isEmpty()?e.makeEmpty():(this.getCenter(e.center),e.radius=this.getSize(er).length()*.5),e}intersect(e){return this.min.max(e.min),this.max.min(e.max),this.isEmpty()&&this.makeEmpty(),this}union(e){return this.min.min(e.min),this.max.max(e.max),this}applyMatrix4(e){return this.isEmpty()||($n[0].set(this.min.x,this.min.y,this.min.z).applyMatrix4(e),$n[1].set(this.min.x,this.min.y,this.max.z).applyMatrix4(e),$n[2].set(this.min.x,this.max.y,this.min.z).applyMatrix4(e),$n[3].set(this.min.x,this.max.y,this.max.z).applyMatrix4(e),$n[4].set(this.max.x,this.min.y,this.min.z).applyMatrix4(e),$n[5].set(this.max.x,this.min.y,this.max.z).applyMatrix4(e),$n[6].set(this.max.x,this.max.y,this.min.z).applyMatrix4(e),$n[7].set(this.max.x,this.max.y,this.max.z).applyMatrix4(e),this.setFromPoints($n)),this}translate(e){return this.min.add(e),this.max.add(e),this}equals(e){return e.min.equals(this.min)&&e.max.equals(this.max)}toJSON(){return{min:this.min.toArray(),max:this.max.toArray()}}fromJSON(e){return this.min.fromArray(e.min),this.max.fromArray(e.max),this}},$n=[new V,new V,new V,new V,new V,new V,new V,new V],er=new V,tr=new Qn,nr=new V,rr=new V,ir=new V,ar=new V,or=new V,sr=new V,cr=new V,lr=new V,ur=new V,dr=new V;function fr(e,t,n,r,i){for(let a=0,o=e.length-3;a<=o;a+=3){dr.fromArray(e,a);let o=i.x*Math.abs(dr.x)+i.y*Math.abs(dr.y)+i.z*Math.abs(dr.z),s=t.dot(dr),c=n.dot(dr),l=r.dot(dr);if(Math.max(-Math.max(s,c,l),Math.min(s,c,l))>o)return!1}return!0}var pr=new V,mr=new B,hr=0,gr=class extends nt{constructor(e,t,n=!1){if(super(),Array.isArray(e))throw TypeError(`THREE.BufferAttribute: array should be a Typed Array.`);this.isBufferAttribute=!0,Object.defineProperty(this,"id",{value:hr++}),this.name=``,this.array=e,this.itemSize=t,this.count=e===void 0?0:e.length/t,this.normalized=n,this.usage=Ue,this.updateRanges=[],this.gpuType=h,this.version=0,this._normalizationScale=e===void 0?void 0:Dt(e)}onUploadCallback(){}set needsUpdate(e){e===!0&&this.version++}setUsage(e){return this.usage=e,this}addUpdateRange(e,t){this.updateRanges.push({start:e,count:t})}clearUpdateRanges(){this.updateRanges.length=0}copy(e){return this.name=e.name,this.array=new e.array.constructor(e.array),this.itemSize=e.itemSize,this.count=e.count,this.normalized=e.normalized,this.usage=e.usage,this.gpuType=e.gpuType,this._normalizationScale=e._normalizationScale,this}copyAt(e,t,n){e*=this.itemSize,n*=t.itemSize;for(let r=0,i=this.itemSize;r<i;r++)this.array[e+r]=t.array[n+r];return this}copyArray(e){return this.array.set(e),this}applyMatrix3(e){if(this.itemSize===2)for(let t=0,n=this.count;t<n;t++)mr.fromBufferAttribute(this,t),mr.applyMatrix3(e),this.setXY(t,mr.x,mr.y);else if(this.itemSize===3)for(let t=0,n=this.count;t<n;t++)pr.fromBufferAttribute(this,t),pr.applyMatrix3(e),this.setXYZ(t,pr.x,pr.y,pr.z);return this}applyMatrix4(e){for(let t=0,n=this.count;t<n;t++)pr.fromBufferAttribute(this,t),pr.applyMatrix4(e),this.setXYZ(t,pr.x,pr.y,pr.z);return this}applyNormalMatrix(e){for(let t=0,n=this.count;t<n;t++)pr.fromBufferAttribute(this,t),pr.applyNormalMatrix(e),this.setXYZ(t,pr.x,pr.y,pr.z);return this}transformDirection(e){for(let t=0,n=this.count;t<n;t++)pr.fromBufferAttribute(this,t),pr.transformDirection(e),this.setXYZ(t,pr.x,pr.y,pr.z);return this}set(e,t=0){return this.array.set(e,t),this}getComponent(e,t){let n=this.array[e*this.itemSize+t];return this.normalized&&(n=this._denormalize(n)),n}setComponent(e,t,n){return this.normalized&&(n=this._normalize(n)),this.array[e*this.itemSize+t]=n,this}getX(e){let t=this.array[e*this.itemSize];return this.normalized&&(t=this._denormalize(t)),t}setX(e,t){return this.normalized&&(t=this._normalize(t)),this.array[e*this.itemSize]=t,this}getY(e){let t=this.array[e*this.itemSize+1];return this.normalized&&(t=this._denormalize(t)),t}setY(e,t){return this.normalized&&(t=this._normalize(t)),this.array[e*this.itemSize+1]=t,this}getZ(e){let t=this.array[e*this.itemSize+2];return this.normalized&&(t=this._denormalize(t)),t}setZ(e,t){return this.normalized&&(t=this._normalize(t)),this.array[e*this.itemSize+2]=t,this}getW(e){let t=this.array[e*this.itemSize+3];return this.normalized&&(t=this._denormalize(t)),t}setW(e,t){return this.normalized&&(t=this._normalize(t)),this.array[e*this.itemSize+3]=t,this}setXY(e,t,n){return e*=this.itemSize,this.normalized&&(t=this._normalize(t),n=this._normalize(n)),this.array[e+0]=t,this.array[e+1]=n,this}setXYZ(e,t,n,r){return e*=this.itemSize,this.normalized&&(t=this._normalize(t),n=this._normalize(n),r=this._normalize(r)),this.array[e+0]=t,this.array[e+1]=n,this.array[e+2]=r,this}setXYZW(e,t,n,r,i){return e*=this.itemSize,this.normalized&&(t=this._normalize(t),n=this._normalize(n),r=this._normalize(r),i=this._normalize(i)),this.array[e+0]=t,this.array[e+1]=n,this.array[e+2]=r,this.array[e+3]=i,this}onUpload(e){return this.onUploadCallback=e,this}clone(){return new this.constructor(this.array,this.itemSize).copy(this)}toJSON(){let e={itemSize:this.itemSize,type:this.array.constructor.name,array:Array.from(this.array),normalized:this.normalized};return e.name=this.name,e.usage=this.usage,e.gpuType=this.gpuType,e}dispose(){this.dispatchEvent({type:`dispose`})}_denormalize(e){let t=this._normalizationScale;return t===void 0?Ot(e,this.array):Math.max(e/t,-1)}_normalize(e){let t=this._normalizationScale;return t===void 0?kt(e,this.array):Math.round(e*t)}},_r=class extends gr{constructor(e,t,n){super(new Uint16Array(e),t,n)}},vr=class extends gr{constructor(e,t,n){super(new Uint32Array(e),t,n)}},yr=class extends gr{constructor(e,t,n){super(new Float32Array(e),t,n)}},br=new Qn,xr=new V,Sr=new V,Cr=class{constructor(e=new V,t=-1){this.isSphere=!0,this.center=e,this.radius=t}set(e,t){return this.center.copy(e),this.radius=t,this}setFromPoints(e,t){let n=this.center;t===void 0?br.setFromPoints(e).getCenter(n):n.copy(t);let r=0;for(let t=0,i=e.length;t<i;t++)r=Math.max(r,n.distanceToSquared(e[t]));return this.radius=Math.sqrt(r),this}copy(e){return this.center.copy(e.center),this.radius=e.radius,this}isEmpty(){return this.radius<0}makeEmpty(){return this.center.set(0,0,0),this.radius=-1,this}containsPoint(e){return e.distanceToSquared(this.center)<=this.radius*this.radius}distanceToPoint(e){return e.distanceTo(this.center)-this.radius}intersectsSphere(e){let t=this.radius+e.radius;return e.center.distanceToSquared(this.center)<=t*t}intersectsBox(e){return e.intersectsSphere(this)}intersectsPlane(e){return Math.abs(e.distanceToPoint(this.center))<=this.radius}clampPoint(e,t){let n=this.center.distanceToSquared(e);return t.copy(e),n>this.radius*this.radius&&(t.sub(this.center).normalize(),t.multiplyScalar(this.radius).add(this.center)),t}getBoundingBox(e){return this.isEmpty()?(e.makeEmpty(),e):(e.set(this.center,this.center),e.expandByScalar(this.radius),e)}applyMatrix4(e){return this.center.applyMatrix4(e),this.radius*=e.getMaxScaleOnAxis(),this}translate(e){return this.center.add(e),this}expandByPoint(e){if(this.isEmpty())return this.center.copy(e),this.radius=0,this;xr.subVectors(e,this.center);let t=xr.lengthSq();if(t>this.radius*this.radius){let e=Math.sqrt(t),n=(e-this.radius)*.5;this.center.addScaledVector(xr,n/e),this.radius+=n}return this}union(e){return e.isEmpty()?this:this.isEmpty()?(this.copy(e),this):(this.center.equals(e.center)===!0?this.radius=Math.max(this.radius,e.radius):(Sr.subVectors(e.center,this.center).setLength(e.radius),this.expandByPoint(xr.copy(e.center).add(Sr)),this.expandByPoint(xr.copy(e.center).sub(Sr))),this)}equals(e){return e.center.equals(this.center)&&e.radius===this.radius}clone(){return new this.constructor().copy(this)}toJSON(){return{radius:this.radius,center:this.center.toArray()}}fromJSON(e){return this.radius=e.radius,this.center.fromArray(e.center),this}},wr=0,Tr=new en,Er=new On,Dr=new V,Or=new Qn,kr=new Qn,Ar=new V,jr=class e extends nt{constructor(){super(),this.isBufferGeometry=!0,Object.defineProperty(this,"id",{value:wr++}),this.uuid=st(),this.name=``,this.type=`BufferGeometry`,this.index=null,this.indirect=null,this.indirectOffset=0,this.attributes={},this.morphAttributes={},this.morphTargetsRelative=!1,this.groups=[],this.boundingBox=null,this.boundingSphere=null,this.drawRange={start:0,count:1/0},this.userData={},this._transformed=!1}getIndex(){return this.index}setIndex(e){return this.index=Array.isArray(e)?new(Ke(e)?vr:_r)(e,1):e,this}setIndirect(e,t=0){return this.indirect=e,this.indirectOffset=t,this}getIndirect(){return this.indirect}getAttribute(e){return this.attributes[e]}setAttribute(e,t){return this.attributes[e]=t,this}deleteAttribute(e){return delete this.attributes[e],this}hasAttribute(e){return this.attributes[e]!==void 0}addGroup(e,t,n=0){this.groups.push({start:e,count:t,materialIndex:n})}clearGroups(){this.groups=[]}setDrawRange(e,t){this.drawRange.start=e,this.drawRange.count=t}applyMatrix4(e){let t=this.attributes.position;t!==void 0&&(t.applyMatrix4(e),t.needsUpdate=!0);let n=this.attributes.normal;if(n!==void 0){let t=new H().getNormalMatrix(e);n.applyNormalMatrix(t),n.needsUpdate=!0}let r=this.attributes.tangent;return r!==void 0&&(r.transformDirection(e),r.needsUpdate=!0),this.boundingBox!==null&&this.computeBoundingBox(),this.boundingSphere!==null&&this.computeBoundingSphere(),this._transformed=!0,this}applyQuaternion(e){return Tr.makeRotationFromQuaternion(e),this.applyMatrix4(Tr),this}rotateX(e){return Tr.makeRotationX(e),this.applyMatrix4(Tr),this}rotateY(e){return Tr.makeRotationY(e),this.applyMatrix4(Tr),this}rotateZ(e){return Tr.makeRotationZ(e),this.applyMatrix4(Tr),this}translate(e,t,n){return Tr.makeTranslation(e,t,n),this.applyMatrix4(Tr),this}scale(e,t,n){return Tr.makeScale(e,t,n),this.applyMatrix4(Tr),this}lookAt(e){return Er.lookAt(e),Er.updateMatrix(),this.applyMatrix4(Er.matrix),this}center(){return this.computeBoundingBox(),this.boundingBox.getCenter(Dr).negate(),this.translate(Dr.x,Dr.y,Dr.z),this}setFromPoints(e){let t=this.getAttribute(`position`);if(t===void 0){let t=[];for(let n=0,r=e.length;n<r;n++){let r=e[n];t.push(r.x,r.y,r.z||0)}this.setAttribute(`position`,new yr(t,3))}else{let n=Math.min(e.length,t.count);for(let r=0;r<n;r++){let n=e[r];t.setXYZ(r,n.x,n.y,n.z||0)}e.length>t.count&&R(`BufferGeometry: Buffer size too small for points data. Use .dispose() and create a new geometry.`),t.needsUpdate=!0}return this}computeBoundingBox(){this.boundingBox===null&&(this.boundingBox=new Qn);let e=this.attributes.position,t=this.morphAttributes.position;if(e&&e.isGLBufferAttribute)z(`BufferGeometry.computeBoundingBox(): GLBufferAttribute requires a manual bounding box.`,this),this.boundingBox.set(new V(-1/0,-1/0,-1/0),new V(1/0,1/0,1/0));else{if(e!==void 0){if(this.boundingBox.setFromBufferAttribute(e),t)for(let e=0,n=t.length;e<n;e++){let n=t[e];Or.setFromBufferAttribute(n),this.morphTargetsRelative?(Ar.addVectors(this.boundingBox.min,Or.min),this.boundingBox.expandByPoint(Ar),Ar.addVectors(this.boundingBox.max,Or.max),this.boundingBox.expandByPoint(Ar)):(this.boundingBox.expandByPoint(Or.min),this.boundingBox.expandByPoint(Or.max))}}else this.boundingBox.makeEmpty();(isNaN(this.boundingBox.min.x)||isNaN(this.boundingBox.min.y)||isNaN(this.boundingBox.min.z))&&z(`BufferGeometry.computeBoundingBox(): Computed min/max have NaN values. The "position" attribute is likely to have NaN values.`,this)}}computeBoundingSphere(){this.boundingSphere===null&&(this.boundingSphere=new Cr);let e=this.attributes.position,t=this.morphAttributes.position;if(e&&e.isGLBufferAttribute)z(`BufferGeometry.computeBoundingSphere(): GLBufferAttribute requires a manual bounding sphere.`,this),this.boundingSphere.set(new V,1/0);else if(e){let n=this.boundingSphere.center;if(Or.setFromBufferAttribute(e),t)for(let e=0,n=t.length;e<n;e++){let n=t[e];kr.setFromBufferAttribute(n),this.morphTargetsRelative?(Ar.addVectors(Or.min,kr.min),Or.expandByPoint(Ar),Ar.addVectors(Or.max,kr.max),Or.expandByPoint(Ar)):(Or.expandByPoint(kr.min),Or.expandByPoint(kr.max))}Or.getCenter(n);let r=0;for(let t=0,i=e.count;t<i;t++)Ar.fromBufferAttribute(e,t),r=Math.max(r,n.distanceToSquared(Ar));if(t)for(let i=0,a=t.length;i<a;i++){let a=t[i],o=this.morphTargetsRelative;for(let t=0,i=a.count;t<i;t++)Ar.fromBufferAttribute(a,t),o&&(Dr.fromBufferAttribute(e,t),Ar.add(Dr)),r=Math.max(r,n.distanceToSquared(Ar))}this.boundingSphere.radius=Math.sqrt(r),isNaN(this.boundingSphere.radius)&&z(`BufferGeometry.computeBoundingSphere(): Computed radius is NaN. The "position" attribute is likely to have NaN values.`,this)}}computeTangents(){let e=this.index,t=this.attributes;if(e===null||t.position===void 0||t.normal===void 0||t.uv===void 0){z(`BufferGeometry: .computeTangents() failed. Missing required attributes (index, position, normal or uv)`);return}let n=t.position,r=t.normal,i=t.uv,a=this.getAttribute(`tangent`);(a===void 0||a.count!==n.count)&&(a=new gr(new Float32Array(4*n.count),4),this.setAttribute(`tangent`,a));let o=[],s=[],c=new Uint8Array(n.count);for(let e=0;e<n.count;e++)o[e]=new V,s[e]=new V;let l=new V,u=new V,d=new V,f=new B,p=new B,m=new B,h=new V,g=new V;function _(e,t,r){c[e]=c[t]=c[r]=1,l.fromBufferAttribute(n,e),u.fromBufferAttribute(n,t),d.fromBufferAttribute(n,r),f.fromBufferAttribute(i,e),p.fromBufferAttribute(i,t),m.fromBufferAttribute(i,r),u.sub(l),d.sub(l),p.sub(f),m.sub(f);let a=1/(p.x*m.y-m.x*p.y);isFinite(a)&&(h.copy(u).multiplyScalar(m.y).addScaledVector(d,-p.y).multiplyScalar(a),g.copy(d).multiplyScalar(p.x).addScaledVector(u,-m.x).multiplyScalar(a),o[e].add(h),o[t].add(h),o[r].add(h),s[e].add(g),s[t].add(g),s[r].add(g))}let v=this.groups;v.length===0&&(v=[{start:0,count:e.count}]);for(let t=0,n=v.length;t<n;++t){let n=v[t],r=n.start,i=n.count;for(let t=r,n=r+i;t<n;t+=3)_(e.getX(t+0),e.getX(t+1),e.getX(t+2))}let y=new V,b=new V,x=new V,S=new V;function C(e){x.fromBufferAttribute(r,e),S.copy(x);let t=o[e];y.copy(t),y.sub(x.multiplyScalar(x.dot(t))).normalize(),b.crossVectors(S,t);let n=b.dot(s[e])<0?-1:1;a.setXYZW(e,y.x,y.y,y.z,n)}for(let e=0,t=n.count;e<t;++e)c[e]&&C(e);this._transformed=!0}computeVertexNormals(){let e=this.index,t=this.getAttribute(`position`);if(t!==void 0){let n=this.getAttribute(`normal`);if(n===void 0||n.count!==t.count)n=new gr(new Float32Array(t.count*3),3),this.setAttribute(`normal`,n);else for(let e=0,t=n.count;e<t;e++)n.setXYZ(e,0,0,0);let r=new V,i=new V,a=new V,o=new V,s=new V,c=new V,l=new V,u=new V;if(e)for(let d=0,f=e.count;d<f;d+=3){let f=e.getX(d+0),p=e.getX(d+1),m=e.getX(d+2);r.fromBufferAttribute(t,f),i.fromBufferAttribute(t,p),a.fromBufferAttribute(t,m),l.subVectors(a,i),u.subVectors(r,i),l.cross(u),o.fromBufferAttribute(n,f),s.fromBufferAttribute(n,p),c.fromBufferAttribute(n,m),o.add(l),s.add(l),c.add(l),n.setXYZ(f,o.x,o.y,o.z),n.setXYZ(p,s.x,s.y,s.z),n.setXYZ(m,c.x,c.y,c.z)}else for(let e=0,o=t.count;e<o;e+=3)r.fromBufferAttribute(t,e+0),i.fromBufferAttribute(t,e+1),a.fromBufferAttribute(t,e+2),l.subVectors(a,i),u.subVectors(r,i),l.cross(u),n.setXYZ(e+0,l.x,l.y,l.z),n.setXYZ(e+1,l.x,l.y,l.z),n.setXYZ(e+2,l.x,l.y,l.z);this.normalizeNormals(),n.needsUpdate=!0}}normalizeNormals(){let e=this.attributes.normal;for(let t=0,n=e.count;t<n;t++)Ar.fromBufferAttribute(e,t),Ar.normalize(),e.setXYZ(t,Ar.x,Ar.y,Ar.z)}toNonIndexed(){function t(e,t){let n=e.array,r=e.itemSize,i=e.normalized,a=new n.constructor(t.length*r),o=0,s=0;for(let i=0,c=t.length;i<c;i++){o=e.isInterleavedBufferAttribute?t[i]*e.data.stride+e.offset:t[i]*r;for(let e=0;e<r;e++)a[s++]=n[o++]}return new gr(a,r,i)}if(this.index===null)return R(`BufferGeometry.toNonIndexed(): BufferGeometry is already non-indexed.`),this;let n=new e,r=this.index.array,i=this.attributes;for(let e in i){let a=t(i[e],r);n.setAttribute(e,a)}let a=this.morphAttributes;for(let e in a){let i=[],o=a[e];for(let e=0,n=o.length;e<n;e++){let n=t(o[e],r);i.push(n)}n.morphAttributes[e]=i}n.morphTargetsRelative=this.morphTargetsRelative;let o=this.groups;for(let e=0,t=o.length;e<t;e++){let t=o[e];n.addGroup(t.start,t.count,t.materialIndex)}return n}toJSON(){let e={metadata:{version:4.7,type:`BufferGeometry`,generator:`BufferGeometry.toJSON`}};if(e.uuid=this.uuid,e.type=this.parameters!==void 0&&this._transformed===!0?`BufferGeometry`:this.type,e.name=this.name,Object.keys(this.userData).length>0&&(e.userData=this.userData),this.parameters!==void 0&&this._transformed!==!0){let t=this.parameters;for(let n in t)t[n]!==void 0&&(e[n]=t[n]);return e}e.data={attributes:{}};let t=this.index;t!==null&&(e.data.index={type:t.array.constructor.name,array:Array.prototype.slice.call(t.array)});let n=this.attributes;for(let t in n){let r=n[t];e.data.attributes[t]=r.toJSON(e.data)}let r={},i=!1;for(let t in this.morphAttributes){let n=this.morphAttributes[t],a=[];for(let t=0,r=n.length;t<r;t++){let r=n[t];a.push(r.toJSON(e.data))}a.length>0&&(r[t]=a,i=!0)}i&&(e.data.morphAttributes=r,e.data.morphTargetsRelative=this.morphTargetsRelative);let a=this.groups;a.length>0&&(e.data.groups=JSON.parse(JSON.stringify(a)));let o=this.boundingSphere;return o!==null&&(e.data.boundingSphere=o.toJSON()),e}clone(){return new this.constructor().copy(this)}copy(e){this.index=null,this.attributes={},this.morphAttributes={},this.groups=[],this.boundingBox=null,this.boundingSphere=null;let t={};this.name=e.name;let n=e.index;n!==null&&this.setIndex(n.clone());let r=e.attributes;for(let e in r){let n=r[e];this.setAttribute(e,n.clone(t))}let i=e.morphAttributes;for(let e in i){let n=[],r=i[e];for(let e=0,i=r.length;e<i;e++)n.push(r[e].clone(t));this.morphAttributes[e]=n}this.morphTargetsRelative=e.morphTargetsRelative;let a=e.groups;for(let e=0,t=a.length;e<t;e++){let t=a[e];this.addGroup(t.start,t.count,t.materialIndex)}let o=e.boundingBox;o!==null&&(this.boundingBox=o.clone());let s=e.boundingSphere;return s!==null&&(this.boundingSphere=s.clone()),this.drawRange.start=e.drawRange.start,this.drawRange.count=e.drawRange.count,this.userData=e.userData,this._transformed=e._transformed,this}dispose(){this.dispatchEvent({type:`dispose`})}},Mr=class{constructor(e,t){this.isInterleavedBuffer=!0,this.array=e,this.stride=t,this.count=e===void 0?0:e.length/t,this.usage=Ue,this.updateRanges=[],this.version=0,this.uuid=st()}onUploadCallback(){}set needsUpdate(e){e===!0&&this.version++}setUsage(e){return this.usage=e,this}addUpdateRange(e,t){this.updateRanges.push({start:e,count:t})}clearUpdateRanges(){this.updateRanges.length=0}copy(e){return this.array=new e.array.constructor(e.array),this.count=e.count,this.stride=e.stride,this.usage=e.usage,this}copyAt(e,t,n){e*=this.stride,n*=t.stride;for(let r=0,i=this.stride;r<i;r++)this.array[e+r]=t.array[n+r];return this}set(e,t=0){return this.array.set(e,t),this}clone(e){e.arrayBuffers===void 0&&(e.arrayBuffers={});let t=Nr(this.array);e.arrayBuffers[t]===void 0&&(e.arrayBuffers[t]=this.array.slice(0).buffer);let n=new this.array.constructor(e.arrayBuffers[t]),r=new this.constructor(n,this.stride);return r.setUsage(this.usage),r}onUpload(e){return this.onUploadCallback=e,this}toJSON(e){e.arrayBuffers===void 0&&(e.arrayBuffers={});let t=Nr(this.array);e.arrayBuffers[t]===void 0&&(e.arrayBuffers[t]=Array.from(new Uint32Array(this.array.slice(0).buffer)));let n={uuid:this.uuid,buffer:t,type:this.array.constructor.name,stride:this.stride};return n.usage=this.usage,n}};function Nr(e){return e.buffer._uuid===void 0&&(e.buffer._uuid=st()),e.byteOffset===0&&e.byteLength===e.buffer.byteLength?e.buffer._uuid:e.buffer._uuid+`:`+e.byteOffset+`:`+e.byteLength}var Pr=new V,Fr=class e{constructor(e,t,n,r=!1){this.isInterleavedBufferAttribute=!0,this.name=``,this.data=e,this.itemSize=t,this.offset=n,this.normalized=r,this._normalizationScale=e===void 0?void 0:Dt(e.array)}get count(){return this.data.count}get array(){return this.data.array}set needsUpdate(e){this.data.needsUpdate=e}applyMatrix4(e){for(let t=0,n=this.data.count;t<n;t++)Pr.fromBufferAttribute(this,t),Pr.applyMatrix4(e),this.setXYZ(t,Pr.x,Pr.y,Pr.z);return this}applyNormalMatrix(e){for(let t=0,n=this.count;t<n;t++)Pr.fromBufferAttribute(this,t),Pr.applyNormalMatrix(e),this.setXYZ(t,Pr.x,Pr.y,Pr.z);return this}transformDirection(e){for(let t=0,n=this.count;t<n;t++)Pr.fromBufferAttribute(this,t),Pr.transformDirection(e),this.setXYZ(t,Pr.x,Pr.y,Pr.z);return this}getComponent(e,t){let n=this.array[e*this.data.stride+this.offset+t];return this.normalized&&(n=this._denormalize(n)),n}setComponent(e,t,n){return this.normalized&&(n=this._normalize(n)),this.data.array[e*this.data.stride+this.offset+t]=n,this}setX(e,t){return this.normalized&&(t=this._normalize(t)),this.data.array[e*this.data.stride+this.offset]=t,this}setY(e,t){return this.normalized&&(t=this._normalize(t)),this.data.array[e*this.data.stride+this.offset+1]=t,this}setZ(e,t){return this.normalized&&(t=this._normalize(t)),this.data.array[e*this.data.stride+this.offset+2]=t,this}setW(e,t){return this.normalized&&(t=this._normalize(t)),this.data.array[e*this.data.stride+this.offset+3]=t,this}getX(e){let t=this.data.array[e*this.data.stride+this.offset];return this.normalized&&(t=this._denormalize(t)),t}getY(e){let t=this.data.array[e*this.data.stride+this.offset+1];return this.normalized&&(t=this._denormalize(t)),t}getZ(e){let t=this.data.array[e*this.data.stride+this.offset+2];return this.normalized&&(t=this._denormalize(t)),t}getW(e){let t=this.data.array[e*this.data.stride+this.offset+3];return this.normalized&&(t=this._denormalize(t)),t}setXY(e,t,n){return e=e*this.data.stride+this.offset,this.normalized&&(t=this._normalize(t),n=this._normalize(n)),this.data.array[e+0]=t,this.data.array[e+1]=n,this}setXYZ(e,t,n,r){return e=e*this.data.stride+this.offset,this.normalized&&(t=this._normalize(t),n=this._normalize(n),r=this._normalize(r)),this.data.array[e+0]=t,this.data.array[e+1]=n,this.data.array[e+2]=r,this}setXYZW(e,t,n,r,i){return e=e*this.data.stride+this.offset,this.normalized&&(t=this._normalize(t),n=this._normalize(n),r=this._normalize(r),i=this._normalize(i)),this.data.array[e+0]=t,this.data.array[e+1]=n,this.data.array[e+2]=r,this.data.array[e+3]=i,this}clone(t){if(t===void 0){Ze(`InterleavedBufferAttribute.clone(): Cloning an interleaved buffer attribute will de-interleave buffer data.`);let e=[];for(let t=0;t<this.count;t++){let n=t*this.data.stride+this.offset;for(let t=0;t<this.itemSize;t++)e.push(this.data.array[n+t])}return new gr(new this.array.constructor(e),this.itemSize,this.normalized)}return t.interleavedBuffers===void 0&&(t.interleavedBuffers={}),t.interleavedBuffers[this.data.uuid]===void 0&&(t.interleavedBuffers[this.data.uuid]=this.data.clone(t)),new e(t.interleavedBuffers[this.data.uuid],this.itemSize,this.offset,this.normalized)}toJSON(e){if(e===void 0){Ze(`InterleavedBufferAttribute.toJSON(): Serializing an interleaved buffer attribute will de-interleave buffer data.`);let e=[];for(let t=0;t<this.count;t++){let n=t*this.data.stride+this.offset;for(let t=0;t<this.itemSize;t++)e.push(this.data.array[n+t])}return{itemSize:this.itemSize,type:this.array.constructor.name,array:e,normalized:this.normalized}}return e.interleavedBuffers===void 0&&(e.interleavedBuffers={}),e.interleavedBuffers[this.data.uuid]===void 0&&(e.interleavedBuffers[this.data.uuid]=this.data.toJSON(e)),{isInterleavedBufferAttribute:!0,itemSize:this.itemSize,data:this.data.uuid,offset:this.offset,normalized:this.normalized}}_denormalize(e){let t=this._normalizationScale;return t===void 0?Ot(e,this.data.array):Math.max(e/t,-1)}_normalize(e){let t=this._normalizationScale;return t===void 0?kt(e,this.data.array):Math.round(e*t)}},Ir=new V,Lr=new V,Rr=new H,zr=class{constructor(e=new V(1,0,0),t=0){this.isPlane=!0,this.normal=e,this.constant=t}set(e,t){return this.normal.copy(e),this.constant=t,this}setComponents(e,t,n,r){return this.normal.set(e,t,n),this.constant=r,this}setFromNormalAndCoplanarPoint(e,t){return this.normal.copy(e),this.constant=-t.dot(this.normal),this}setFromCoplanarPoints(e,t,n){let r=Ir.subVectors(n,t).cross(Lr.subVectors(e,t)).normalize();return this.setFromNormalAndCoplanarPoint(r,e),this}copy(e){return this.normal.copy(e.normal),this.constant=e.constant,this}normalize(){let e=1/this.normal.length();return this.normal.multiplyScalar(e),this.constant*=e,this}negate(){return this.constant*=-1,this.normal.negate(),this}distanceToPoint(e){return this.normal.dot(e)+this.constant}distanceToSphere(e){return this.distanceToPoint(e.center)-e.radius}projectPoint(e,t){return t.copy(e).addScaledVector(this.normal,-this.distanceToPoint(e))}intersectLine(e,t,n=!0){let r=e.delta(Ir),i=this.normal.dot(r);if(i===0)return this.distanceToPoint(e.start)===0?t.copy(e.start):null;let a=-(e.start.dot(this.normal)+this.constant)/i;return n===!0&&(a<0||a>1)?null:t.copy(e.start).addScaledVector(r,a)}intersectsLine(e){let t=this.distanceToPoint(e.start),n=this.distanceToPoint(e.end);return t<0&&n>0||n<0&&t>0}intersectsBox(e){return e.intersectsPlane(this)}intersectsSphere(e){return e.intersectsPlane(this)}coplanarPoint(e){return e.copy(this.normal).multiplyScalar(-this.constant)}applyMatrix4(e,t){let n=t||Rr.getNormalMatrix(e),r=this.coplanarPoint(Ir).applyMatrix4(e),i=this.normal.applyMatrix3(n).normalize();return this.constant=-r.dot(i),this}translate(e){return this.constant-=e.dot(this.normal),this}equals(e){return e.normal.equals(this.normal)&&e.constant===this.constant}clone(){return new this.constructor().copy(this)}toJSON(){return{normal:this.normal.toArray(),constant:this.constant}}fromJSON(e){return this.normal.fromArray(e.normal),this.constant=e.constant,this}},Br=0,Vr=class extends nt{constructor(){super(),this.isMaterial=!0,Object.defineProperty(this,"id",{value:Br++}),this.uuid=st(),this.name=``,this.type=`Material`,this.blending=1,this.side=0,this.vertexColors=!1,this.opacity=1,this.transparent=!1,this.alphaHash=!1,this.blendSrc=204,this.blendDst=205,this.blendEquation=100,this.blendSrcAlpha=null,this.blendDstAlpha=null,this.blendEquationAlpha=null,this.blendColor=new W(0,0,0),this.blendAlpha=0,this.depthFunc=3,this.depthTest=!0,this.depthWrite=!0,this.stencilWriteMask=255,this.stencilFunc=519,this.stencilRef=0,this.stencilFuncMask=255,this.stencilFail=He,this.stencilZFail=He,this.stencilZPass=He,this.stencilWrite=!1,this.clippingPlanes=null,this.clipIntersection=!1,this.clipShadows=!1,this.shadowSide=null,this.colorWrite=!0,this.precision=null,this.polygonOffset=!1,this.polygonOffsetFactor=0,this.polygonOffsetUnits=0,this.dithering=!1,this.alphaToCoverage=!1,this.premultipliedAlpha=!1,this.forceSinglePass=!1,this.allowOverride=!0,this.visible=!0,this.toneMapped=!0,this.userData={},this.version=0,this._alphaTest=0}get alphaTest(){return this._alphaTest}set alphaTest(e){this._alphaTest>0!=e>0&&this.version++,this._alphaTest=e}onBeforeRender(){}onBeforeCompile(){}customProgramCacheKey(){return this.onBeforeCompile.toString()}setValues(e){if(e!==void 0)for(let t in e){let n=e[t];if(n===void 0){R(`Material: parameter '${t}' has value of undefined.`);continue}let r=this[t];r===void 0?R(`Material: '${t}' is not a property of THREE.${this.type}.`):r&&r.isColor?r.set(n):r&&r.isVector2&&n&&n.isVector2||r&&r.isEuler&&n&&n.isEuler||r&&r.isVector3&&n&&n.isVector3?r.copy(n):this[t]=n}}toJSON(e){let t=e===void 0||typeof e==`string`;t&&(e={textures:{},images:{}});let n={metadata:{version:4.7,type:`Material`,generator:`Material.toJSON`}};n.uuid=this.uuid,n.type=this.type,n.blending=this.blending,n.side=this.side,n.shadowSide=this.shadowSide,n.vertexColors=this.vertexColors,n.opacity=this.opacity,n.transparent=this.transparent,n.blendSrc=this.blendSrc,n.blendDst=this.blendDst,n.blendEquation=this.blendEquation,n.blendSrcAlpha=this.blendSrcAlpha,n.blendDstAlpha=this.blendDstAlpha,n.blendEquationAlpha=this.blendEquationAlpha,n.blendColor=this.blendColor.getHex(),n.blendAlpha=this.blendAlpha,n.depthFunc=this.depthFunc,n.depthTest=this.depthTest,n.depthWrite=this.depthWrite,n.colorWrite=this.colorWrite,n.clipIntersection=this.clipIntersection,n.clipShadows=this.clipShadows,n.stencilWriteMask=this.stencilWriteMask,n.stencilFunc=this.stencilFunc,n.stencilRef=this.stencilRef,n.stencilFuncMask=this.stencilFuncMask,n.stencilFail=this.stencilFail,n.stencilZFail=this.stencilZFail,n.stencilZPass=this.stencilZPass,n.stencilWrite=this.stencilWrite,n.polygonOffset=this.polygonOffset,n.polygonOffsetFactor=this.polygonOffsetFactor,n.polygonOffsetUnits=this.polygonOffsetUnits,n.dithering=this.dithering,n.alphaTest=this.alphaTest,n.alphaHash=this.alphaHash,n.alphaToCoverage=this.alphaToCoverage,n.premultipliedAlpha=this.premultipliedAlpha,n.forceSinglePass=this.forceSinglePass,n.allowOverride=this.allowOverride,n.visible=this.visible,n.toneMapped=this.toneMapped,n.name=this.name,this.color&&this.color.isColor&&(n.color=this.color.getHex()),this.roughness!==void 0&&(n.roughness=this.roughness),this.metalness!==void 0&&(n.metalness=this.metalness),this.sheen!==void 0&&(n.sheen=this.sheen),this.sheenColor&&this.sheenColor.isColor&&(n.sheenColor=this.sheenColor.getHex()),this.sheenRoughness!==void 0&&(n.sheenRoughness=this.sheenRoughness),this.emissive&&this.emissive.isColor&&(n.emissive=this.emissive.getHex()),this.emissiveIntensity!==void 0&&(n.emissiveIntensity=this.emissiveIntensity),this.specular&&this.specular.isColor&&(n.specular=this.specular.getHex()),this.specularIntensity!==void 0&&(n.specularIntensity=this.specularIntensity),this.specularColor&&this.specularColor.isColor&&(n.specularColor=this.specularColor.getHex()),this.shininess!==void 0&&(n.shininess=this.shininess),this.clearcoat!==void 0&&(n.clearcoat=this.clearcoat),this.clearcoatRoughness!==void 0&&(n.clearcoatRoughness=this.clearcoatRoughness),this.diffuseRoughness!==void 0&&(n.diffuseRoughness=this.diffuseRoughness),this.diffuseRoughnessMap&&this.diffuseRoughnessMap.isTexture&&(n.diffuseRoughnessMap=this.diffuseRoughnessMap.toJSON(e).uuid),this.clearcoatMap&&this.clearcoatMap.isTexture&&(n.clearcoatMap=this.clearcoatMap.toJSON(e).uuid),this.clearcoatRoughnessMap&&this.clearcoatRoughnessMap.isTexture&&(n.clearcoatRoughnessMap=this.clearcoatRoughnessMap.toJSON(e).uuid),this.clearcoatNormalMap&&this.clearcoatNormalMap.isTexture&&(n.clearcoatNormalMap=this.clearcoatNormalMap.toJSON(e).uuid,n.clearcoatNormalScale=this.clearcoatNormalScale.toArray()),this.sheenColorMap&&this.sheenColorMap.isTexture&&(n.sheenColorMap=this.sheenColorMap.toJSON(e).uuid),this.sheenRoughnessMap&&this.sheenRoughnessMap.isTexture&&(n.sheenRoughnessMap=this.sheenRoughnessMap.toJSON(e).uuid),this.dispersion!==void 0&&(n.dispersion=this.dispersion),this.retroreflectivity!==void 0&&(n.retroreflectivity=this.retroreflectivity),this.iridescence!==void 0&&(n.iridescence=this.iridescence),this.iridescenceIOR!==void 0&&(n.iridescenceIOR=this.iridescenceIOR),this.iridescenceThicknessMinimum!==void 0&&(n.iridescenceThicknessMinimum=this.iridescenceThicknessMinimum),this.iridescenceThicknessMaximum!==void 0&&(n.iridescenceThicknessMaximum=this.iridescenceThicknessMaximum),this.iridescenceMap&&this.iridescenceMap.isTexture&&(n.iridescenceMap=this.iridescenceMap.toJSON(e).uuid),this.iridescenceThicknessMap&&this.iridescenceThicknessMap.isTexture&&(n.iridescenceThicknessMap=this.iridescenceThicknessMap.toJSON(e).uuid),this.anisotropy!==void 0&&(n.anisotropy=this.anisotropy),this.anisotropyRotation!==void 0&&(n.anisotropyRotation=this.anisotropyRotation),this.anisotropyMap&&this.anisotropyMap.isTexture&&(n.anisotropyMap=this.anisotropyMap.toJSON(e).uuid),this.map&&this.map.isTexture&&(n.map=this.map.toJSON(e).uuid),this.matcap&&this.matcap.isTexture&&(n.matcap=this.matcap.toJSON(e).uuid),this.alphaMap&&this.alphaMap.isTexture&&(n.alphaMap=this.alphaMap.toJSON(e).uuid),this.lightMap&&this.lightMap.isTexture&&(n.lightMap=this.lightMap.toJSON(e).uuid,n.lightMapIntensity=this.lightMapIntensity),this.aoMap&&this.aoMap.isTexture&&(n.aoMap=this.aoMap.toJSON(e).uuid,n.aoMapIntensity=this.aoMapIntensity),this.bumpMap&&this.bumpMap.isTexture&&(n.bumpMap=this.bumpMap.toJSON(e).uuid,n.bumpScale=this.bumpScale),this.normalMap&&this.normalMap.isTexture&&(n.normalMap=this.normalMap.toJSON(e).uuid,n.normalMapType=this.normalMapType,n.normalScale=this.normalScale.toArray()),this.displacementMap&&this.displacementMap.isTexture&&(n.displacementMap=this.displacementMap.toJSON(e).uuid,n.displacementScale=this.displacementScale,n.displacementBias=this.displacementBias),this.roughnessMap&&this.roughnessMap.isTexture&&(n.roughnessMap=this.roughnessMap.toJSON(e).uuid),this.metalnessMap&&this.metalnessMap.isTexture&&(n.metalnessMap=this.metalnessMap.toJSON(e).uuid),this.emissiveMap&&this.emissiveMap.isTexture&&(n.emissiveMap=this.emissiveMap.toJSON(e).uuid),this.specularMap&&this.specularMap.isTexture&&(n.specularMap=this.specularMap.toJSON(e).uuid),this.specularIntensityMap&&this.specularIntensityMap.isTexture&&(n.specularIntensityMap=this.specularIntensityMap.toJSON(e).uuid),this.specularColorMap&&this.specularColorMap.isTexture&&(n.specularColorMap=this.specularColorMap.toJSON(e).uuid),this.envMap&&this.envMap.isTexture&&(n.envMap=this.envMap.toJSON(e).uuid,this.combine!==void 0&&(n.combine=this.combine)),this.envMapRotation!==void 0&&(n.envMapRotation=this.envMapRotation.toArray()),this.envMapIntensity!==void 0&&(n.envMapIntensity=this.envMapIntensity),this.reflectivity!==void 0&&(n.reflectivity=this.reflectivity),this.refractionRatio!==void 0&&(n.refractionRatio=this.refractionRatio),this.gradientMap&&this.gradientMap.isTexture&&(n.gradientMap=this.gradientMap.toJSON(e).uuid),this.transmission!==void 0&&(n.transmission=this.transmission),this.transmissionMap&&this.transmissionMap.isTexture&&(n.transmissionMap=this.transmissionMap.toJSON(e).uuid),this.thickness!==void 0&&(n.thickness=this.thickness),this.thicknessMap&&this.thicknessMap.isTexture&&(n.thicknessMap=this.thicknessMap.toJSON(e).uuid),this.attenuationDistance!==void 0&&(n.attenuationDistance=this.attenuationDistance),this.attenuationColor!==void 0&&(n.attenuationColor=this.attenuationColor.getHex()),this.size!==void 0&&(n.size=this.size),this.sizeAttenuation!==void 0&&(n.sizeAttenuation=this.sizeAttenuation),Array.isArray(this.clippingPlanes)&&this.clippingPlanes.length>0&&(n.clippingPlanes=this.clippingPlanes.map(e=>e.toJSON())),this.rotation!==void 0&&(n.rotation=this.rotation),this.depthPacking!==void 0&&(n.depthPacking=this.depthPacking),this.linewidth!==void 0&&(n.linewidth=this.linewidth),this.linecap!==void 0&&(n.linecap=this.linecap),this.linejoin!==void 0&&(n.linejoin=this.linejoin),this.dashSize!==void 0&&(n.dashSize=this.dashSize),this.gapSize!==void 0&&(n.gapSize=this.gapSize),this.scale!==void 0&&(n.scale=this.scale),this.wireframe!==void 0&&(n.wireframe=this.wireframe),this.wireframeLinewidth!==void 0&&(n.wireframeLinewidth=this.wireframeLinewidth),this.wireframeLinecap!==void 0&&(n.wireframeLinecap=this.wireframeLinecap),this.wireframeLinejoin!==void 0&&(n.wireframeLinejoin=this.wireframeLinejoin),this.flatShading!==void 0&&(n.flatShading=this.flatShading),this.fog!==void 0&&(n.fog=this.fog),Object.keys(this.userData).length>0&&(n.userData=this.userData);function r(e){let t=[];for(let n in e){let r=e[n];delete r.metadata,t.push(r)}return t}if(t){let t=r(e.textures),i=r(e.images);t.length>0&&(n.textures=t),i.length>0&&(n.images=i)}return n}fromJSON(e,t){if(e.uuid!==void 0&&(this.uuid=e.uuid),e.name!==void 0&&(this.name=e.name),e.color!==void 0&&this.color!==void 0&&this.color.setHex(e.color),e.roughness!==void 0&&(this.roughness=e.roughness),e.metalness!==void 0&&(this.metalness=e.metalness),e.sheen!==void 0&&(this.sheen=e.sheen),e.sheenColor!==void 0&&(this.sheenColor=new W().setHex(e.sheenColor)),e.sheenRoughness!==void 0&&(this.sheenRoughness=e.sheenRoughness),e.emissive!==void 0&&this.emissive!==void 0&&this.emissive.setHex(e.emissive),e.specular!==void 0&&this.specular!==void 0&&this.specular.setHex(e.specular),e.specularIntensity!==void 0&&(this.specularIntensity=e.specularIntensity),e.specularColor!==void 0&&this.specularColor!==void 0&&this.specularColor.setHex(e.specularColor),e.shininess!==void 0&&(this.shininess=e.shininess),e.clearcoat!==void 0&&(this.clearcoat=e.clearcoat),e.clearcoatRoughness!==void 0&&(this.clearcoatRoughness=e.clearcoatRoughness),e.diffuseRoughness!==void 0&&(this.diffuseRoughness=e.diffuseRoughness),e.dispersion!==void 0&&(this.dispersion=e.dispersion),e.retroreflectivity!==void 0&&(this.retroreflectivity=e.retroreflectivity),e.iridescence!==void 0&&(this.iridescence=e.iridescence),e.iridescenceIOR!==void 0&&(this.iridescenceIOR=e.iridescenceIOR),e.iridescenceThicknessMinimum!==void 0&&(this.iridescenceThicknessMinimum=e.iridescenceThicknessMinimum),e.iridescenceThicknessMaximum!==void 0&&(this.iridescenceThicknessMaximum=e.iridescenceThicknessMaximum),e.iridescenceThicknessRange!==void 0&&(this.iridescenceThicknessMinimum=e.iridescenceThicknessRange[0],this.iridescenceThicknessMaximum=e.iridescenceThicknessRange[1]),e.transmission!==void 0&&(this.transmission=e.transmission),e.thickness!==void 0&&(this.thickness=e.thickness),e.attenuationDistance!==void 0&&(this.attenuationDistance=e.attenuationDistance),e.attenuationColor!==void 0&&this.attenuationColor!==void 0&&this.attenuationColor.setHex(e.attenuationColor),e.anisotropy!==void 0&&(this.anisotropy=e.anisotropy),e.anisotropyRotation!==void 0&&(this.anisotropyRotation=e.anisotropyRotation),e.fog!==void 0&&(this.fog=e.fog),e.flatShading!==void 0&&(this.flatShading=e.flatShading),e.blending!==void 0&&(this.blending=e.blending),e.combine!==void 0&&(this.combine=e.combine),e.side!==void 0&&(this.side=e.side),e.shadowSide!==void 0&&(this.shadowSide=e.shadowSide),e.opacity!==void 0&&(this.opacity=e.opacity),e.transparent!==void 0&&(this.transparent=e.transparent),e.alphaTest!==void 0&&(this.alphaTest=e.alphaTest),e.alphaHash!==void 0&&(this.alphaHash=e.alphaHash),e.depthFunc!==void 0&&(this.depthFunc=e.depthFunc),e.depthTest!==void 0&&(this.depthTest=e.depthTest),e.depthWrite!==void 0&&(this.depthWrite=e.depthWrite),e.colorWrite!==void 0&&(this.colorWrite=e.colorWrite),e.clippingPlanes!==void 0&&(this.clippingPlanes=e.clippingPlanes.map(e=>new zr().fromJSON(e))),e.clipIntersection!==void 0&&(this.clipIntersection=e.clipIntersection),e.clipShadows!==void 0&&(this.clipShadows=e.clipShadows),e.depthPacking!==void 0&&(this.depthPacking=e.depthPacking),e.blendSrc!==void 0&&(this.blendSrc=e.blendSrc),e.blendDst!==void 0&&(this.blendDst=e.blendDst),e.blendEquation!==void 0&&(this.blendEquation=e.blendEquation),e.blendSrcAlpha!==void 0&&(this.blendSrcAlpha=e.blendSrcAlpha),e.blendDstAlpha!==void 0&&(this.blendDstAlpha=e.blendDstAlpha),e.blendEquationAlpha!==void 0&&(this.blendEquationAlpha=e.blendEquationAlpha),e.blendColor!==void 0&&this.blendColor!==void 0&&this.blendColor.setHex(e.blendColor),e.blendAlpha!==void 0&&(this.blendAlpha=e.blendAlpha),e.stencilWriteMask!==void 0&&(this.stencilWriteMask=e.stencilWriteMask),e.stencilFunc!==void 0&&(this.stencilFunc=e.stencilFunc),e.stencilRef!==void 0&&(this.stencilRef=e.stencilRef),e.stencilFuncMask!==void 0&&(this.stencilFuncMask=e.stencilFuncMask),e.stencilFail!==void 0&&(this.stencilFail=e.stencilFail),e.stencilZFail!==void 0&&(this.stencilZFail=e.stencilZFail),e.stencilZPass!==void 0&&(this.stencilZPass=e.stencilZPass),e.stencilWrite!==void 0&&(this.stencilWrite=e.stencilWrite),e.wireframe!==void 0&&(this.wireframe=e.wireframe),e.wireframeLinewidth!==void 0&&(this.wireframeLinewidth=e.wireframeLinewidth),e.wireframeLinecap!==void 0&&(this.wireframeLinecap=e.wireframeLinecap),e.wireframeLinejoin!==void 0&&(this.wireframeLinejoin=e.wireframeLinejoin),e.rotation!==void 0&&(this.rotation=e.rotation),e.linewidth!==void 0&&(this.linewidth=e.linewidth),e.linecap!==void 0&&(this.linecap=e.linecap),e.linejoin!==void 0&&(this.linejoin=e.linejoin),e.dashSize!==void 0&&(this.dashSize=e.dashSize),e.gapSize!==void 0&&(this.gapSize=e.gapSize),e.scale!==void 0&&(this.scale=e.scale),e.polygonOffset!==void 0&&(this.polygonOffset=e.polygonOffset),e.polygonOffsetFactor!==void 0&&(this.polygonOffsetFactor=e.polygonOffsetFactor),e.polygonOffsetUnits!==void 0&&(this.polygonOffsetUnits=e.polygonOffsetUnits),e.dithering!==void 0&&(this.dithering=e.dithering),e.alphaToCoverage!==void 0&&(this.alphaToCoverage=e.alphaToCoverage),e.premultipliedAlpha!==void 0&&(this.premultipliedAlpha=e.premultipliedAlpha),e.forceSinglePass!==void 0&&(this.forceSinglePass=e.forceSinglePass),e.allowOverride!==void 0&&(this.allowOverride=e.allowOverride),e.visible!==void 0&&(this.visible=e.visible),e.toneMapped!==void 0&&(this.toneMapped=e.toneMapped),e.userData!==void 0&&(this.userData=e.userData),e.vertexColors!==void 0&&(this.vertexColors=typeof e.vertexColors==`number`?e.vertexColors>0:e.vertexColors),e.size!==void 0&&(this.size=e.size),e.sizeAttenuation!==void 0&&(this.sizeAttenuation=e.sizeAttenuation),e.map!==void 0&&(this.map=t[e.map]||null),e.matcap!==void 0&&(this.matcap=t[e.matcap]||null),e.alphaMap!==void 0&&(this.alphaMap=t[e.alphaMap]||null),e.bumpMap!==void 0&&(this.bumpMap=t[e.bumpMap]||null),e.bumpScale!==void 0&&(this.bumpScale=e.bumpScale),e.normalMap!==void 0&&(this.normalMap=t[e.normalMap]||null),e.normalMapType!==void 0&&(this.normalMapType=e.normalMapType),e.normalScale!==void 0){let t=e.normalScale;Array.isArray(t)===!1&&(t=[t,t]),this.normalScale=new B().fromArray(t)}return e.displacementMap!==void 0&&(this.displacementMap=t[e.displacementMap]||null),e.displacementScale!==void 0&&(this.displacementScale=e.displacementScale),e.displacementBias!==void 0&&(this.displacementBias=e.displacementBias),e.roughnessMap!==void 0&&(this.roughnessMap=t[e.roughnessMap]||null),e.metalnessMap!==void 0&&(this.metalnessMap=t[e.metalnessMap]||null),e.emissiveMap!==void 0&&(this.emissiveMap=t[e.emissiveMap]||null),e.emissiveIntensity!==void 0&&(this.emissiveIntensity=e.emissiveIntensity),e.specularMap!==void 0&&(this.specularMap=t[e.specularMap]||null),e.specularIntensityMap!==void 0&&(this.specularIntensityMap=t[e.specularIntensityMap]||null),e.specularColorMap!==void 0&&(this.specularColorMap=t[e.specularColorMap]||null),e.envMap!==void 0&&(this.envMap=t[e.envMap]||null),e.envMapRotation!==void 0&&this.envMapRotation.fromArray(e.envMapRotation),e.envMapIntensity!==void 0&&(this.envMapIntensity=e.envMapIntensity),e.reflectivity!==void 0&&(this.reflectivity=e.reflectivity),e.refractionRatio!==void 0&&(this.refractionRatio=e.refractionRatio),e.lightMap!==void 0&&(this.lightMap=t[e.lightMap]||null),e.lightMapIntensity!==void 0&&(this.lightMapIntensity=e.lightMapIntensity),e.aoMap!==void 0&&(this.aoMap=t[e.aoMap]||null),e.aoMapIntensity!==void 0&&(this.aoMapIntensity=e.aoMapIntensity),e.gradientMap!==void 0&&(this.gradientMap=t[e.gradientMap]||null),e.clearcoatMap!==void 0&&(this.clearcoatMap=t[e.clearcoatMap]||null),e.clearcoatRoughnessMap!==void 0&&(this.clearcoatRoughnessMap=t[e.clearcoatRoughnessMap]||null),e.clearcoatNormalMap!==void 0&&(this.clearcoatNormalMap=t[e.clearcoatNormalMap]||null),e.clearcoatNormalScale!==void 0&&(this.clearcoatNormalScale=new B().fromArray(e.clearcoatNormalScale)),e.diffuseRoughnessMap!==void 0&&(this.diffuseRoughnessMap=t[e.diffuseRoughnessMap]||null),e.iridescenceMap!==void 0&&(this.iridescenceMap=t[e.iridescenceMap]||null),e.iridescenceThicknessMap!==void 0&&(this.iridescenceThicknessMap=t[e.iridescenceThicknessMap]||null),e.transmissionMap!==void 0&&(this.transmissionMap=t[e.transmissionMap]||null),e.thicknessMap!==void 0&&(this.thicknessMap=t[e.thicknessMap]||null),e.anisotropyMap!==void 0&&(this.anisotropyMap=t[e.anisotropyMap]||null),e.sheenColorMap!==void 0&&(this.sheenColorMap=t[e.sheenColorMap]||null),e.sheenRoughnessMap!==void 0&&(this.sheenRoughnessMap=t[e.sheenRoughnessMap]||null),this}clone(){return new this.constructor().copy(this)}copy(e){this.name=e.name,this.blending=e.blending,this.side=e.side,this.vertexColors=e.vertexColors,this.opacity=e.opacity,this.transparent=e.transparent,this.blendSrc=e.blendSrc,this.blendDst=e.blendDst,this.blendEquation=e.blendEquation,this.blendSrcAlpha=e.blendSrcAlpha,this.blendDstAlpha=e.blendDstAlpha,this.blendEquationAlpha=e.blendEquationAlpha,this.blendColor.copy(e.blendColor),this.blendAlpha=e.blendAlpha,this.depthFunc=e.depthFunc,this.depthTest=e.depthTest,this.depthWrite=e.depthWrite,this.stencilWriteMask=e.stencilWriteMask,this.stencilFunc=e.stencilFunc,this.stencilRef=e.stencilRef,this.stencilFuncMask=e.stencilFuncMask,this.stencilFail=e.stencilFail,this.stencilZFail=e.stencilZFail,this.stencilZPass=e.stencilZPass,this.stencilWrite=e.stencilWrite;let t=e.clippingPlanes,n=null;if(t!==null){let e=t.length;n=Array(e);for(let r=0;r!==e;++r)n[r]=t[r].clone()}return this.clippingPlanes=n,this.clipIntersection=e.clipIntersection,this.clipShadows=e.clipShadows,this.shadowSide=e.shadowSide,this.colorWrite=e.colorWrite,this.precision=e.precision,this.polygonOffset=e.polygonOffset,this.polygonOffsetFactor=e.polygonOffsetFactor,this.polygonOffsetUnits=e.polygonOffsetUnits,this.dithering=e.dithering,this.alphaTest=e.alphaTest,this.alphaHash=e.alphaHash,this.alphaToCoverage=e.alphaToCoverage,this.premultipliedAlpha=e.premultipliedAlpha,this.forceSinglePass=e.forceSinglePass,this.allowOverride=e.allowOverride,this.visible=e.visible,this.toneMapped=e.toneMapped,this.userData=JSON.parse(JSON.stringify(e.userData)),this}dispose(){this.dispatchEvent({type:`dispose`})}set needsUpdate(e){e===!0&&this.version++}},Hr=class extends Vr{constructor(e){super(),this.isSpriteMaterial=!0,this.type=`SpriteMaterial`,this.color=new W(0xffffff),this.map=null,this.alphaMap=null,this.rotation=0,this.sizeAttenuation=!0,this.transparent=!0,this.fog=!0,this.setValues(e)}copy(e){return super.copy(e),this.color.copy(e.color),this.map=e.map,this.alphaMap=e.alphaMap,this.rotation=e.rotation,this.sizeAttenuation=e.sizeAttenuation,this.fog=e.fog,this}},Ur,Wr=new V,Gr=new V,Kr=new V,qr=new B,Jr=new B,Yr=new en,Xr=new V,Zr=new V,Qr=new V,$r=new B,ei=new B,ti=new B,ni=class extends On{constructor(e=new Hr){if(super(),this.isSprite=!0,this.type=`Sprite`,Ur===void 0){Ur=new jr;let e=new Mr(new Float32Array([-.5,-.5,0,0,0,.5,-.5,0,1,0,.5,.5,0,1,1,-.5,.5,0,0,1]),5);Ur.setIndex([0,1,2,0,2,3]),Ur.setAttribute(`position`,new Fr(e,3,0,!1)),Ur.setAttribute(`uv`,new Fr(e,2,3,!1))}this.geometry=Ur,this.material=e,this.center=new B(.5,.5),this.count=1}intersectsFrustum(e){return e.intersectsSprite(this)}raycast(e,t){e.camera===null&&z(`Sprite: "Raycaster.camera" needs to be set in order to raycast against sprites.`),Gr.setFromMatrixScale(this.matrixWorld),Yr.copy(e.camera.matrixWorld),this.modelViewMatrix.multiplyMatrices(e.camera.matrixWorldInverse,this.matrixWorld),Kr.setFromMatrixPosition(this.modelViewMatrix),e.camera.isPerspectiveCamera&&this.material.sizeAttenuation===!1&&Gr.multiplyScalar(-Kr.z);let n=this.material.rotation,r,i;n!==0&&(i=Math.cos(n),r=Math.sin(n));let a=this.center;ri(Xr.set(-.5,-.5,0),Kr,a,Gr,r,i),ri(Zr.set(.5,-.5,0),Kr,a,Gr,r,i),ri(Qr.set(.5,.5,0),Kr,a,Gr,r,i),$r.set(0,0),ei.set(1,0),ti.set(1,1);let o=e.ray.intersectTriangle(Xr,Zr,Qr,!1,Wr);if(o===null&&(ri(Zr.set(-.5,.5,0),Kr,a,Gr,r,i),ei.set(0,1),o=e.ray.intersectTriangle(Xr,Qr,Zr,!1,Wr),o===null))return;let s=e.ray.origin.distanceTo(Wr);s<e.near||s>e.far||t.push({distance:s,point:Wr.clone(),uv:Zn.getInterpolation(Wr,Xr,Zr,Qr,$r,ei,ti,new B),face:null,object:this})}copy(e,t){return super.copy(e,t),e.center!==void 0&&this.center.copy(e.center),this.material=e.material,this}toJSON(e){let t=super.toJSON(e);return t.object.center=this.center.toArray(),t}};function ri(e,t,n,r,i,a){qr.subVectors(e,n).addScalar(.5).multiply(r),i===void 0?Jr.copy(qr):(Jr.x=a*qr.x-i*qr.y,Jr.y=i*qr.x+a*qr.y),e.copy(t),e.x+=Jr.x,e.y+=Jr.y,e.applyMatrix4(Yr)}var ii=new V,ai=new V,oi=new V,si=new V,ci=class{constructor(e=new V,t=new V(0,0,-1)){this.origin=e,this.direction=t}set(e,t){return this.origin.copy(e),this.direction.copy(t),this}copy(e){return this.origin.copy(e.origin),this.direction.copy(e.direction),this}at(e,t){return t.copy(this.origin).addScaledVector(this.direction,e)}lookAt(e){return this.direction.copy(e).sub(this.origin).normalize(),this}recast(e){return this.origin.copy(this.at(e,ii)),this}closestPointToPoint(e,t){t.subVectors(e,this.origin);let n=t.dot(this.direction);return n<0?t.copy(this.origin):t.copy(this.origin).addScaledVector(this.direction,n)}distanceToPoint(e){return Math.sqrt(this.distanceSqToPoint(e))}distanceSqToPoint(e){let t=ii.subVectors(e,this.origin).dot(this.direction);return t<0?this.origin.distanceToSquared(e):(ii.copy(this.origin).addScaledVector(this.direction,t),ii.distanceToSquared(e))}distanceSqToSegment(e,t,n,r){ai.copy(e).add(t).multiplyScalar(.5),oi.copy(t).sub(e).normalize(),si.copy(this.origin).sub(ai);let i=e.distanceTo(t)*.5,a=-this.direction.dot(oi),o=si.dot(this.direction),s=-si.dot(oi),c=si.lengthSq(),l=Math.abs(1-a*a),u,d,f,p;if(l>0){if(u=a*s-o,d=a*o-s,p=i*l,u>=0){if(d>=-p){if(d<=p){let e=1/l;u*=e,d*=e,f=u*(u+a*d+2*o)+d*(a*u+d+2*s)+c}else d=i,u=Math.max(0,-(a*d+o)),f=-u*u+d*(d+2*s)+c}else d=-i,u=Math.max(0,-(a*d+o)),f=-u*u+d*(d+2*s)+c}else d<=-p?(u=Math.max(0,-(-a*i+o)),d=u>0?-i:Math.min(Math.max(-i,-s),i),f=-u*u+d*(d+2*s)+c):d<=p?(u=0,d=Math.min(Math.max(-i,-s),i),f=d*(d+2*s)+c):(u=Math.max(0,-(a*i+o)),d=u>0?i:Math.min(Math.max(-i,-s),i),f=-u*u+d*(d+2*s)+c)}else d=a>0?-i:i,u=Math.max(0,-(a*d+o)),f=-u*u+d*(d+2*s)+c;return n&&n.copy(this.origin).addScaledVector(this.direction,u),r&&r.copy(ai).addScaledVector(oi,d),f}intersectSphere(e,t){if(e.radius<0)return null;ii.subVectors(e.center,this.origin);let n=ii.dot(this.direction),r=ii.dot(ii)-n*n,i=e.radius*e.radius;if(r>i)return null;let a=Math.sqrt(i-r),o=n-a,s=n+a;return s<0?null:o<0?this.at(s,t):this.at(o,t)}intersectsSphere(e){return e.radius<0?!1:this.distanceSqToPoint(e.center)<=e.radius*e.radius}distanceToPlane(e){let t=e.normal.dot(this.direction);if(t===0)return e.distanceToPoint(this.origin)===0?0:null;let n=-(this.origin.dot(e.normal)+e.constant)/t;return n>=0?n:null}intersectPlane(e,t){let n=this.distanceToPlane(e);return n===null?null:this.at(n,t)}intersectsPlane(e){let t=e.distanceToPoint(this.origin);return t===0||e.normal.dot(this.direction)*t<0}intersectBox(e,t){let n,r,i,a,o,s,c=1/this.direction.x,l=1/this.direction.y,u=1/this.direction.z,d=this.origin;return c>=0?(n=(e.min.x-d.x)*c,r=(e.max.x-d.x)*c):(n=(e.max.x-d.x)*c,r=(e.min.x-d.x)*c),l>=0?(i=(e.min.y-d.y)*l,a=(e.max.y-d.y)*l):(i=(e.max.y-d.y)*l,a=(e.min.y-d.y)*l),n>a||i>r||((i>n||isNaN(n))&&(n=i),(a<r||isNaN(r))&&(r=a),u>=0?(o=(e.min.z-d.z)*u,s=(e.max.z-d.z)*u):(o=(e.max.z-d.z)*u,s=(e.min.z-d.z)*u),n>s||o>r)||((o>n||n!==n)&&(n=o),(s<r||r!==r)&&(r=s),r<0)?null:this.at(n>=0?n:r,t)}intersectsBox(e){return this.intersectBox(e,ii)!==null}intersectTriangle(e,t,n,r,i){let a=this.origin,o=this.direction,s=o.x,c=o.y,l=o.z,u=e.x-a.x,d=e.y-a.y,f=e.z-a.z,p=t.x-a.x,m=t.y-a.y,h=t.z-a.z,g=n.x-a.x,_=n.y-a.y,v=n.z-a.z,y=Math.abs(s),b=Math.abs(c),x=Math.abs(l),S,C,w,T,E,D,O,k,A,ee,j,te;if(y>=b&&y>=x?(w=s,D=u,A=p,te=g,s>=0?(S=c,C=l,T=d,E=f,O=m,k=h,ee=_,j=v):(S=l,C=c,T=f,E=d,O=h,k=m,ee=v,j=_)):b>=x?(w=c,D=d,A=m,te=_,c>=0?(S=l,C=s,T=f,E=u,O=h,k=p,ee=v,j=g):(S=s,C=l,T=u,E=f,O=p,k=h,ee=g,j=v)):(w=l,D=f,A=h,te=v,l>=0?(S=s,C=c,T=u,E=d,O=p,k=m,ee=g,j=_):(S=c,C=s,T=d,E=u,O=m,k=p,ee=_,j=g)),w===0)return null;let M=S/w,ne=C/w,N=1/w,re=T-M*D,ie=E-ne*D,ae=O-M*A,oe=k-ne*A,se=ee-M*te,ce=j-ne*te,le=se*oe-ce*ae,P=re*ce-ie*se,ue=ae*ie-oe*re;if(r){if(le<0||P<0||ue<0)return null}else if((le<0||P<0||ue<0)&&(le>0||P>0||ue>0))return null;let de=le+P+ue;if(de===0)return null;let fe=N*(le*D+P*A+ue*te);return(de>0?fe<0:fe>0)?null:this.at(fe/de,i)}applyMatrix4(e){return this.origin.applyMatrix4(e),this.direction.transformDirection(e),this}equals(e){return e.origin.equals(this.origin)&&e.direction.equals(this.direction)}clone(){return new this.constructor().copy(this)}},li=class extends Vr{constructor(e){super(),this.isMeshBasicMaterial=!0,this.type=`MeshBasicMaterial`,this.color=new W(0xffffff),this.map=null,this.lightMap=null,this.lightMapIntensity=1,this.aoMap=null,this.aoMapIntensity=1,this.specularMap=null,this.alphaMap=null,this.envMap=null,this.envMapRotation=new dn,this.combine=0,this.reflectivity=1,this.refractionRatio=.98,this.wireframe=!1,this.wireframeLinewidth=1,this.wireframeLinecap=`round`,this.wireframeLinejoin=`round`,this.fog=!0,this.setValues(e)}copy(e){return super.copy(e),this.color.copy(e.color),this.map=e.map,this.lightMap=e.lightMap,this.lightMapIntensity=e.lightMapIntensity,this.aoMap=e.aoMap,this.aoMapIntensity=e.aoMapIntensity,this.specularMap=e.specularMap,this.alphaMap=e.alphaMap,this.envMap=e.envMap,this.envMapRotation.copy(e.envMapRotation),this.combine=e.combine,this.reflectivity=e.reflectivity,this.refractionRatio=e.refractionRatio,this.wireframe=e.wireframe,this.wireframeLinewidth=e.wireframeLinewidth,this.wireframeLinecap=e.wireframeLinecap,this.wireframeLinejoin=e.wireframeLinejoin,this.fog=e.fog,this}},ui=new en,di=new ci,fi=new Cr,pi=new V,mi=new V,hi=new V,gi=new V,_i=new V,vi=new V,yi=new V,bi=new V,G=class extends On{constructor(e=new jr,t=new li){super(),this.isMesh=!0,this.type=`Mesh`,this.geometry=e,this.material=t,this.morphTargetDictionary=void 0,this.morphTargetInfluences=void 0,this.count=1,this.updateMorphTargets()}copy(e,t){return super.copy(e,t),this.morphTargetInfluences=e.morphTargetInfluences===void 0?void 0:e.morphTargetInfluences.slice(),this.morphTargetDictionary=e.morphTargetDictionary===void 0?void 0:Object.assign({},e.morphTargetDictionary),this.material=Array.isArray(e.material)?e.material.slice():e.material,this.geometry=e.geometry,this}updateMorphTargets(){let e=this.geometry.morphAttributes,t=Object.keys(e);if(t.length>0){let n=e[t[0]];if(n!==void 0){this.morphTargetInfluences=[],this.morphTargetDictionary={};for(let e=0,t=n.length;e<t;e++){let t=n[e].name||String(e);this.morphTargetInfluences.push(0),this.morphTargetDictionary[t]=e}}}}getVertexPosition(e,t){let n=this.geometry,r=n.attributes.position,i=n.morphAttributes.position,a=n.morphTargetsRelative;t.fromBufferAttribute(r,e);let o=this.morphTargetInfluences;if(i&&o){vi.set(0,0,0);for(let n=0,r=i.length;n<r;n++){let r=o[n],s=i[n];r!==0&&(_i.fromBufferAttribute(s,e),a?vi.addScaledVector(_i,r):vi.addScaledVector(_i.sub(t),r))}t.add(vi)}return t}intersectsFrustum(e){return e.intersectsObject(this)}raycast(e,t){let n=this.geometry,r=this.material,i=this.matrixWorld;r!==void 0&&(n.boundingSphere===null&&n.computeBoundingSphere(),fi.copy(n.boundingSphere),fi.applyMatrix4(i),di.copy(e.ray).recast(e.near),fi.containsPoint(di.origin)===!1&&(di.intersectSphere(fi,pi)===null||di.origin.distanceToSquared(pi)>(e.far-e.near)**2)||(ui.copy(i).invert(),di.copy(e.ray).applyMatrix4(ui),(n.boundingBox===null||di.intersectsBox(n.boundingBox)!==!1)&&this._computeIntersections(e,t,di)))}_computeIntersections(e,t,n){let r,i=this.geometry,a=this.material,o=i.index,s=i.attributes.position,c=i.attributes.uv,l=i.attributes.uv1,u=i.attributes.normal,d=i.groups,f=i.drawRange;if(o!==null){if(Array.isArray(a))for(let i=0,s=d.length;i<s;i++){let s=d[i],p=a[s.materialIndex],m=Math.max(s.start,f.start),h=Math.min(o.count,Math.min(s.start+s.count,f.start+f.count));for(let i=m,a=h;i<a;i+=3){let a=o.getX(i),d=o.getX(i+1),f=o.getX(i+2);r=Si(this,p,e,n,c,l,u,a,d,f),r&&(r.faceIndex=Math.floor(i/3),r.face.materialIndex=s.materialIndex,t.push(r))}}else{let i=Math.max(0,f.start),s=Math.min(o.count,f.start+f.count);for(let d=i,f=s;d<f;d+=3){let i=o.getX(d),s=o.getX(d+1),f=o.getX(d+2);r=Si(this,a,e,n,c,l,u,i,s,f),r&&(r.faceIndex=Math.floor(d/3),t.push(r))}}}else if(s!==void 0){if(Array.isArray(a))for(let i=0,o=d.length;i<o;i++){let o=d[i],p=a[o.materialIndex],m=Math.max(o.start,f.start),h=Math.min(s.count,Math.min(o.start+o.count,f.start+f.count));for(let i=m,a=h;i<a;i+=3){let a=i,s=i+1,d=i+2;r=Si(this,p,e,n,c,l,u,a,s,d),r&&(r.faceIndex=Math.floor(i/3),r.face.materialIndex=o.materialIndex,t.push(r))}}else{let i=Math.max(0,f.start),o=Math.min(s.count,f.start+f.count);for(let s=i,d=o;s<d;s+=3){let i=s,o=s+1,d=s+2;r=Si(this,a,e,n,c,l,u,i,o,d),r&&(r.faceIndex=Math.floor(s/3),t.push(r))}}}}};function xi(e,t,n,r,i,a,o,s){let c;if(c=t.side===1?r.intersectTriangle(o,a,i,!0,s):r.intersectTriangle(i,a,o,t.side===0,s),c===null)return null;bi.copy(s),bi.applyMatrix4(e.matrixWorld);let l=n.ray.origin.distanceTo(bi);return l<n.near||l>n.far?null:{distance:l,point:bi.clone(),object:e}}function Si(e,t,n,r,i,a,o,s,c,l){e.getVertexPosition(s,mi),e.getVertexPosition(c,hi),e.getVertexPosition(l,gi);let u=xi(e,t,n,r,mi,hi,gi,yi);if(u){let e=new V;Zn.getBarycoord(yi,mi,hi,gi,e),i&&(u.uv=Zn.getInterpolatedAttribute(i,s,c,l,e,new B)),a&&(u.uv1=Zn.getInterpolatedAttribute(a,s,c,l,e,new B)),o&&(u.normal=Zn.getInterpolatedAttribute(o,s,c,l,e,new V),u.normal.dot(r.direction)>0&&u.normal.multiplyScalar(-1));let t={a:s,b:c,c:l,normal:new V,materialIndex:0};Zn.getNormal(mi,hi,gi,t.normal),u.face=t,u.barycoord=e}return u}var Ci=class extends Jt{constructor(e=null,t=1,n=1,i,a,o,s,c,l=r,u=r,d,f){super(null,o,s,c,l,u,i,a,d,f),this.isDataTexture=!0,this.image={data:e,width:t,height:n},this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1}},wi=class extends gr{constructor(e,t,n,r=1){super(e,t,n),this.isInstancedBufferAttribute=!0,this.meshPerAttribute=r}copy(e){return super.copy(e),this.meshPerAttribute=e.meshPerAttribute,this}toJSON(){let e=super.toJSON();return e.meshPerAttribute=this.meshPerAttribute,e.isInstancedBufferAttribute=!0,e}},Ti=new en,Ei=new en,Di=[],Oi=new Qn,ki=new en,Ai=new G,ji=new Cr,Mi=class extends G{constructor(e,t,n){super(e,t),this.isInstancedMesh=!0,this.instanceMatrix=new wi(new Float32Array(n*16),16),this.instanceColor=null,this.morphTexture=null,this.count=n,this.boundingBox=null,this.boundingSphere=null;for(let e=0;e<n;e++)this.setMatrixAt(e,ki)}computeBoundingBox(){let e=this.geometry,t=this.count;this.boundingBox===null&&(this.boundingBox=new Qn),e.boundingBox===null&&e.computeBoundingBox(),this.boundingBox.makeEmpty();for(let n=0;n<t;n++)this.getMatrixAt(n,Ti),Oi.copy(e.boundingBox).applyMatrix4(Ti),this.boundingBox.union(Oi)}computeBoundingSphere(){let e=this.geometry,t=this.count;this.boundingSphere===null&&(this.boundingSphere=new Cr),e.boundingSphere===null&&e.computeBoundingSphere(),this.boundingSphere.makeEmpty();for(let n=0;n<t;n++)this.getMatrixAt(n,Ti),ji.copy(e.boundingSphere).applyMatrix4(Ti),this.boundingSphere.union(ji)}copy(e,t){return super.copy(e,t),this.instanceMatrix.copy(e.instanceMatrix),this.morphTexture=e.morphTexture===null?null:e.morphTexture.clone(),this.instanceColor=e.instanceColor===null?null:e.instanceColor.clone(),this.count=e.count,this.boundingBox=e.boundingBox===null?null:e.boundingBox.clone(),this.boundingSphere=e.boundingSphere===null?null:e.boundingSphere.clone(),this}getColorAt(e,t){return this.instanceColor===null?t.setRGB(1,1,1):t.fromArray(this.instanceColor.array,e*3)}getMatrixAt(e,t){return t.fromArray(this.instanceMatrix.array,e*16)}getMorphAt(e,t){let n=t.morphTargetInfluences,r=this.morphTexture.source.data.data,i=e*(n.length+1)+1;for(let e=0;e<n.length;e++)n[e]=r[i+e]}raycast(e,t){let n=this.matrixWorld,r=this.count;if(Ai.geometry=this.geometry,Ai.material=this.material,Ai.material!==void 0&&(this.boundingSphere===null&&this.computeBoundingSphere(),ji.copy(this.boundingSphere),ji.applyMatrix4(n),e.ray.intersectsSphere(ji)!==!1))for(let i=0;i<r;i++){this.getMatrixAt(i,Ti),Ei.multiplyMatrices(n,Ti),Ai.matrixWorld=Ei,Ai.raycast(e,Di);for(let e=0,n=Di.length;e<n;e++){let n=Di[e];n.instanceId=i,n.object=this,t.push(n)}Di.length=0}}setColorAt(e,t){return this.instanceColor===null&&(this.instanceColor=new wi(new Float32Array(this.instanceMatrix.count*3).fill(1),3)),t.toArray(this.instanceColor.array,e*3),this}setMatrixAt(e,t){return t.toArray(this.instanceMatrix.array,e*16),this}setMorphAt(e,t){let n=t.morphTargetInfluences,r=n.length+1;this.morphTexture===null&&(this.morphTexture=new Ci(new Float32Array(r*this.count),r,this.count,D,h));let i=this.morphTexture.source.data.data,a=0;for(let e=0;e<n.length;e++)a+=n[e];let o=this.geometry.morphTargetsRelative?1:1-a,s=r*e;return i[s]=o,i.set(n,s+1),this}updateMorphTargets(){}dispose(){super.dispose(),this.instanceMatrix.dispose(),this.instanceColor!==null&&this.instanceColor.dispose(),this.morphTexture!==null&&(this.morphTexture.dispose(),this.morphTexture=null)}},Ni=new Cr,Pi=new B(.5,.5),Fi=new V,Ii=class{constructor(e=new zr,t=new zr,n=new zr,r=new zr,i=new zr,a=new zr){this.planes=[e,t,n,r,i,a]}set(e,t,n,r,i,a){let o=this.planes;return o[0].copy(e),o[1].copy(t),o[2].copy(n),o[3].copy(r),o[4].copy(i),o[5].copy(a),this}copy(e){let t=this.planes;for(let n=0;n<6;n++)t[n].copy(e.planes[n]);return this}setFromProjectionMatrix(e,t=Ge,n=!1){let r=this.planes,i=e.elements,a=i[0],o=i[1],s=i[2],c=i[3],l=i[4],u=i[5],d=i[6],f=i[7],p=i[8],m=i[9],h=i[10],g=i[11],_=i[12],v=i[13],y=i[14],b=i[15];if(r[0].setComponents(c-a,f-l,g-p,b-_).normalize(),r[1].setComponents(c+a,f+l,g+p,b+_).normalize(),r[2].setComponents(c+o,f+u,g+m,b+v).normalize(),r[3].setComponents(c-o,f-u,g-m,b-v).normalize(),n)r[4].setComponents(s,d,h,y).normalize(),r[5].setComponents(c-s,f-d,g-h,b-y).normalize();else if(r[4].setComponents(c-s,f-d,g-h,b-y).normalize(),t===2e3)r[5].setComponents(c+s,f+d,g+h,b+y).normalize();else if(t===2001)r[5].setComponents(s,d,h,y).normalize();else throw Error(`THREE.Frustum.setFromProjectionMatrix(): Invalid coordinate system: `+t);return this}intersectsObject(e){if(e.boundingSphere!==void 0)e.boundingSphere===null&&e.computeBoundingSphere(),Ni.copy(e.boundingSphere).applyMatrix4(e.matrixWorld);else{let t=e.geometry;t.boundingSphere===null&&t.computeBoundingSphere(),Ni.copy(t.boundingSphere).applyMatrix4(e.matrixWorld)}return this.intersectsSphere(Ni)}intersectsSprite(e){return Ni.center.set(0,0,0),Ni.radius=.7071067811865476+Pi.distanceTo(e.center),Ni.applyMatrix4(e.matrixWorld),this.intersectsSphere(Ni)}intersectsSphere(e){let t=this.planes,n=e.center,r=-e.radius;for(let e=0;e<6;e++)if(t[e].distanceToPoint(n)<r)return!1;return!0}intersectsBox(e){let t=this.planes;for(let n=0;n<6;n++){let r=t[n];if(Fi.x=r.normal.x>0?e.max.x:e.min.x,Fi.y=r.normal.y>0?e.max.y:e.min.y,Fi.z=r.normal.z>0?e.max.z:e.min.z,r.distanceToPoint(Fi)<0)return!1}return!0}containsPoint(e){let t=this.planes;for(let n=0;n<6;n++)if(t[n].distanceToPoint(e)<0)return!1;return!0}clone(){return new this.constructor().copy(this)}},Li=new en,Ri=class e{constructor(){this.coordinateSystem=Ge,this._frustums=[],this._count=0}setFromArrayCamera(e){let t=e.cameras,n=this._frustums;for(let e=0;e<t.length;e++){let r=t[e];Li.multiplyMatrices(r.projectionMatrix,r.matrixWorldInverse),n[e]===void 0&&(n[e]=new Ii),n[e].setFromProjectionMatrix(Li,r.coordinateSystem,r.reversedDepth)}return this._count=t.length,this}getFrustum(e){return this._frustums[e]}intersectsObject(e){let t=this._frustums;for(let n=0;n<this._count;n++)if(t[n].intersectsObject(e))return!0;return!1}intersectsSprite(e){let t=this._frustums;for(let n=0;n<this._count;n++)if(t[n].intersectsSprite(e))return!0;return!1}intersectsSphere(e){let t=this._frustums;for(let n=0;n<this._count;n++)if(t[n].intersectsSphere(e))return!0;return!1}intersectsBox(e){let t=this._frustums;for(let n=0;n<this._count;n++)if(t[n].intersectsBox(e))return!0;return!1}containsPoint(e){let t=this._frustums;for(let n=0;n<this._count;n++)if(t[n].containsPoint(e))return!0;return!1}copy(e){this.coordinateSystem=e.coordinateSystem;let t=this._frustums,n=e._frustums;for(let r=0;r<e._count;r++)t[r]===void 0&&(t[r]=new Ii),t[r].copy(n[r]);return this._count=e._count,this}clone(){return new e().copy(this)}},zi=class extends Vr{constructor(e){super(),this.isPointsMaterial=!0,this.type=`PointsMaterial`,this.color=new W(0xffffff),this.map=null,this.alphaMap=null,this.size=1,this.sizeAttenuation=!0,this.fog=!0,this.setValues(e)}copy(e){return super.copy(e),this.color.copy(e.color),this.map=e.map,this.alphaMap=e.alphaMap,this.size=e.size,this.sizeAttenuation=e.sizeAttenuation,this.fog=e.fog,this}},Bi=new en,Vi=new ci,Hi=new Cr,Ui=new V,Wi=class extends On{constructor(e=new jr,t=new zi){super(),this.isPoints=!0,this.type=`Points`,this.geometry=e,this.material=t,this.morphTargetDictionary=void 0,this.morphTargetInfluences=void 0,this.updateMorphTargets()}copy(e,t){return super.copy(e,t),this.morphTargetInfluences=e.morphTargetInfluences===void 0?void 0:e.morphTargetInfluences.slice(),this.morphTargetDictionary=e.morphTargetDictionary===void 0?void 0:Object.assign({},e.morphTargetDictionary),this.material=Array.isArray(e.material)?e.material.slice():e.material,this.geometry=e.geometry,this}intersectsFrustum(e){return e.intersectsObject(this)}raycast(e,t){let n=this.geometry,r=this.matrixWorld,i=e.params.Points.threshold,a=n.drawRange;if(n.boundingSphere===null&&n.computeBoundingSphere(),Hi.copy(n.boundingSphere),Hi.applyMatrix4(r),Hi.radius+=i,e.ray.intersectsSphere(Hi)===!1)return;Bi.copy(r).invert(),Vi.copy(e.ray).applyMatrix4(Bi);let o=i/((this.scale.x+this.scale.y+this.scale.z)/3),s=o*o,c=n.index,l=n.attributes.position;if(c!==null){let n=Math.max(0,a.start),i=Math.min(c.count,a.start+a.count);for(let a=n,o=i;a<o;a++){let n=c.getX(a);Ui.fromBufferAttribute(l,n),Gi(Ui,n,s,r,e,t,this)}}else{let n=Math.max(0,a.start),i=Math.min(l.count,a.start+a.count);for(let a=n,o=i;a<o;a++)Ui.fromBufferAttribute(l,a),Gi(Ui,a,s,r,e,t,this)}}updateMorphTargets(){let e=this.geometry.morphAttributes,t=Object.keys(e);if(t.length>0){let n=e[t[0]];if(n!==void 0){this.morphTargetInfluences=[],this.morphTargetDictionary={};for(let e=0,t=n.length;e<t;e++){let t=n[e].name||String(e);this.morphTargetInfluences.push(0),this.morphTargetDictionary[t]=e}}}}};function Gi(e,t,n,r,i,a,o){let s=Vi.distanceSqToPoint(e);if(s<n){let n=new V;Vi.closestPointToPoint(e,n),n.applyMatrix4(r);let c=i.ray.origin.distanceTo(n);if(c<i.near||c>i.far)return;a.push({distance:c,distanceToRay:Math.sqrt(s),point:n,index:t,face:null,faceIndex:null,barycoord:null,object:o})}}var Ki=class extends Jt{constructor(e=[],t=301,n,r,i,a,o,s,c,l){super(e,t,n,r,i,a,o,s,c,l),this.isCubeTexture=!0,this.flipY=!1}get images(){return this.image}set images(e){this.image=e}},qi=class extends Jt{constructor(e,t,n,r,i,a,o,s,c){super(e,t,n,r,i,a,o,s,c),this.isCanvasTexture=!0,this.needsUpdate=!0}},Ji=class extends Jt{constructor(e,t,n=m,i,a,o,s=r,c=r,l,u=T,d=1){if(u!==1026&&u!==1027)throw Error(`THREE.DepthTexture: format must be either THREE.DepthFormat or THREE.DepthStencilFormat`);super({width:e,height:t,depth:d},i,a,o,s,c,u,n,l),this.isDepthTexture=!0,this.flipY=!1,this.generateMipmaps=!1,this.compareFunction=null}copy(e){return super.copy(e),this.source=new Wt(Object.assign({},e.image)),this.compareFunction=e.compareFunction,this}toJSON(e){let t=super.toJSON(e);return t.compareFunction=this.compareFunction,t}},Yi=class extends Ji{constructor(e,t=m,n=301,i,a,o=r,s=r,c,l=T){let u={width:e,height:e,depth:1},d=[u,u,u,u,u,u];super(e,e,t,n,i,a,o,s,c,l),this.image=d,this.isCubeDepthTexture=!0,this.isCubeTexture=!0}get images(){return this.image}set images(e){this.image=e}},Xi=class extends Jt{constructor(e=null){super(),this.sourceTexture=e,this.isExternalTexture=!0}copy(e){return super.copy(e),this.sourceTexture=e.sourceTexture,this}},K=class e extends jr{constructor(e=1,t=1,n=1,r=1,i=1,a=1){super(),this.type=`BoxGeometry`,this.parameters={width:e,height:t,depth:n,widthSegments:r,heightSegments:i,depthSegments:a};let o=this;r=Math.floor(r),i=Math.floor(i),a=Math.floor(a);let s=[],c=[],l=[],u=[],d=0,f=0;p(`z`,`y`,`x`,-1,-1,n,t,e,a,i,0),p(`z`,`y`,`x`,1,-1,n,t,-e,a,i,1),p(`x`,`z`,`y`,1,1,e,n,t,r,a,2),p(`x`,`z`,`y`,1,-1,e,n,-t,r,a,3),p(`x`,`y`,`z`,1,-1,e,t,n,r,i,4),p(`x`,`y`,`z`,-1,-1,e,t,-n,r,i,5),this.setIndex(s),this.setAttribute(`position`,new yr(c,3)),this.setAttribute(`normal`,new yr(l,3)),this.setAttribute(`uv`,new yr(u,2));function p(e,t,n,r,i,a,p,m,h,g,_){let v=a/h,y=p/g,b=a/2,x=p/2,S=m/2,C=h+1,w=g+1,T=0,E=0,D=new V;for(let a=0;a<w;a++){let o=a*y-x;for(let s=0;s<C;s++)D[e]=(s*v-b)*r,D[t]=o*i,D[n]=S,c.push(D.x,D.y,D.z),D[e]=0,D[t]=0,D[n]=m>0?1:-1,l.push(D.x,D.y,D.z),u.push(s/h),u.push(1-a/g),T+=1}for(let e=0;e<g;e++)for(let t=0;t<h;t++){let n=d+t+C*e,r=d+t+C*(e+1),i=d+(t+1)+C*(e+1),a=d+(t+1)+C*e;s.push(n,r,a),s.push(r,i,a),E+=6}o.addGroup(f,E,_),f+=E,d+=T}}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(t){return new e(t.width,t.height,t.depth,t.widthSegments,t.heightSegments,t.depthSegments)}},Zi=class e extends jr{constructor(e=1,t=1,n=4,r=8,i=1){super(),this.type=`CapsuleGeometry`,this.parameters={radius:e,height:t,capSegments:n,radialSegments:r,heightSegments:i},t=Math.max(0,t),n=Math.max(1,Math.floor(n)),r=Math.max(3,Math.floor(r)),i=Math.max(1,Math.floor(i));let a=[],o=[],s=[],c=[],l=t/2,u=Math.PI/2*e,d=t,f=2*u+d,p=n*2+i,m=r+1,h=new V,g=new V;for(let _=0;_<=p;_++){let v=0,y=0,b=0,x=0;if(_<=n){let t=_/n,r=t*Math.PI/2;y=-l-e*Math.cos(r),b=e*Math.sin(r),x=-e*Math.cos(r),v=t*u}else if(_<=n+i){let r=(_-n)/i;y=-l+r*t,b=e,x=0,v=u+r*d}else{let t=(_-n-i)/n,r=t*Math.PI/2;y=l+e*Math.sin(r),b=e*Math.cos(r),x=e*Math.sin(r),v=u+d+t*u}let S=Math.max(0,Math.min(1,v/f)),C=0;_===0?C=.5/r:_===p&&(C=-.5/r);for(let e=0;e<=r;e++){let t=e/r,n=t*Math.PI*2,i=Math.sin(n),a=Math.cos(n);g.x=-b*a,g.y=y,g.z=b*i,o.push(g.x,g.y,g.z),h.set(-b*a,x,b*i),h.normalize(),s.push(h.x,h.y,h.z),c.push(t+C,S)}if(_>0){let e=(_-1)*m;for(let t=0;t<r;t++){let n=e+t,r=e+t+1,i=_*m+t,o=_*m+t+1;a.push(n,r,i),a.push(r,o,i)}}}this.setIndex(a),this.setAttribute(`position`,new yr(o,3)),this.setAttribute(`normal`,new yr(s,3)),this.setAttribute(`uv`,new yr(c,2))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(t){return new e(t.radius,t.height,t.capSegments,t.radialSegments,t.heightSegments)}},Qi=class e extends jr{constructor(e=1,t=1,n=1,r=32,i=1,a=!1,o=0,s=Math.PI*2){super(),this.type=`CylinderGeometry`,this.parameters={radiusTop:e,radiusBottom:t,height:n,radialSegments:r,heightSegments:i,openEnded:a,thetaStart:o,thetaLength:s};let c=this;r=Math.floor(r),i=Math.floor(i);let l=[],u=[],d=[],f=[],p=0,m=[],h=n/2,g=0;_(),a===!1&&(e>0&&v(!0),t>0&&v(!1)),this.setIndex(l),this.setAttribute(`position`,new yr(u,3)),this.setAttribute(`normal`,new yr(d,3)),this.setAttribute(`uv`,new yr(f,2));function _(){let a=new V,_=new V,v=0,y=(t-e)/n;for(let c=0;c<=i;c++){let l=[],g=c/i,v=g*(t-e)+e;for(let e=0;e<=r;e++){let t=e/r,i=t*s+o,c=Math.sin(i),m=Math.cos(i);_.x=v*c,_.y=-g*n+h,_.z=v*m,u.push(_.x,_.y,_.z),a.set(c,y,m).normalize(),d.push(a.x,a.y,a.z),f.push(t,1-g),l.push(p++)}m.push(l)}for(let n=0;n<r;n++)for(let r=0;r<i;r++){let a=m[r][n],o=m[r+1][n],s=m[r+1][n+1],c=m[r][n+1];(e>0||r!==0)&&(l.push(a,o,c),v+=3),(t>0||r!==i-1)&&(l.push(o,s,c),v+=3)}c.addGroup(g,v,0),g+=v}function v(n){let i=p,a=new B,m=new V,_=0,v=n===!0?e:t,y=n===!0?1:-1;for(let e=1;e<=r;e++)u.push(0,h*y,0),d.push(0,y,0),f.push(.5,.5),p++;let b=p;for(let e=0;e<=r;e++){let t=e/r*s+o,n=Math.cos(t),i=Math.sin(t);m.x=v*i,m.y=h*y,m.z=v*n,u.push(m.x,m.y,m.z),d.push(0,y,0),a.x=n*.5+.5,a.y=i*.5*y+.5,f.push(a.x,a.y),p++}for(let e=0;e<r;e++){let t=i+e,r=b+e;n===!0?l.push(r,r+1,t):l.push(r+1,r,t),_+=3}c.addGroup(g,_,n===!0?1:2),g+=_}}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(t){return new e(t.radiusTop,t.radiusBottom,t.height,t.radialSegments,t.heightSegments,t.openEnded,t.thetaStart,t.thetaLength)}},$i=class e extends Qi{constructor(e=1,t=1,n=32,r=1,i=!1,a=0,o=Math.PI*2){super(0,e,t,n,r,i,a,o),this.type=`ConeGeometry`,this.parameters={radius:e,height:t,radialSegments:n,heightSegments:r,openEnded:i,thetaStart:a,thetaLength:o}}static fromJSON(t){return new e(t.radius,t.height,t.radialSegments,t.heightSegments,t.openEnded,t.thetaStart,t.thetaLength)}},ea=class e extends jr{constructor(e=[],t=[],n=1,r=0){super(),this.type=`PolyhedronGeometry`,this.parameters={vertices:e,indices:t,radius:n,detail:r};let i=[],a=[];o(r),c(n),l(),this.setAttribute(`position`,new yr(i,3)),this.setAttribute(`normal`,new yr(i.slice(),3)),this.setAttribute(`uv`,new yr(a,2)),r===0?this.computeVertexNormals():this.normalizeNormals();function o(e){let n=new V,r=new V,i=new V;for(let a=0;a<t.length;a+=3)f(t[a+0],n),f(t[a+1],r),f(t[a+2],i),s(n,r,i,e)}function s(e,t,n,r){let i=r+1,a=[];for(let r=0;r<=i;r++){a[r]=[];let o=e.clone().lerp(n,r/i),s=t.clone().lerp(n,r/i),c=i-r;for(let e=0;e<=c;e++)e===0&&r===i?a[r][e]=o:a[r][e]=o.clone().lerp(s,e/c)}for(let e=0;e<i;e++)for(let t=0;t<2*(i-e)-1;t++){let n=Math.floor(t/2);t%2==0?(d(a[e][n+1]),d(a[e+1][n]),d(a[e][n])):(d(a[e][n+1]),d(a[e+1][n+1]),d(a[e+1][n]))}}function c(e){let t=new V;for(let n=0;n<i.length;n+=3)t.x=i[n+0],t.y=i[n+1],t.z=i[n+2],t.normalize().multiplyScalar(e),i[n+0]=t.x,i[n+1]=t.y,i[n+2]=t.z}function l(){let e=new V;for(let t=0;t<i.length;t+=3){e.x=i[t+0],e.y=i[t+1],e.z=i[t+2];let n=h(e)/2/Math.PI+.5,r=g(e)/Math.PI+.5;a.push(n,1-r)}p(),u()}function u(){for(let e=0;e<a.length;e+=6){let t=a[e+0],n=a[e+2],r=a[e+4];Math.max(t,n,r)>.9&&Math.min(t,n,r)<.1&&(t<.2&&(a[e+0]+=1),n<.2&&(a[e+2]+=1),r<.2&&(a[e+4]+=1))}}function d(e){i.push(e.x,e.y,e.z)}function f(t,n){let r=t*3;n.x=e[r+0],n.y=e[r+1],n.z=e[r+2]}function p(){let e=new V,t=new V,n=new V,r=new V,o=new B,s=new B,c=new B;for(let l=0,u=0;l<i.length;l+=9,u+=6){e.set(i[l+0],i[l+1],i[l+2]),t.set(i[l+3],i[l+4],i[l+5]),n.set(i[l+6],i[l+7],i[l+8]),o.set(a[u+0],a[u+1]),s.set(a[u+2],a[u+3]),c.set(a[u+4],a[u+5]),r.copy(e).add(t).add(n).divideScalar(3);let d=h(r);m(o,u+0,e,d),m(s,u+2,t,d),m(c,u+4,n,d)}}function m(e,t,n,r){r<0&&e.x===1&&(a[t]=e.x-1),n.x===0&&n.z===0&&(a[t]=r/2/Math.PI+.5)}function h(e){return Math.atan2(e.z,-e.x)}function g(e){return Math.atan2(-e.y,Math.sqrt(e.x*e.x+e.z*e.z))}}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(t){return new e(t.vertices,t.indices,t.radius,t.detail)}},ta=class e extends ea{constructor(e=1,t=0){let n=(1+Math.sqrt(5))/2,r=1/n,i=[-1,-1,-1,-1,-1,1,-1,1,-1,-1,1,1,1,-1,-1,1,-1,1,1,1,-1,1,1,1,0,-r,-n,0,-r,n,0,r,-n,0,r,n,-r,-n,0,-r,n,0,r,-n,0,r,n,0,-n,0,-r,n,0,-r,-n,0,r,n,0,r];super(i,[3,11,7,3,7,15,3,15,13,7,19,17,7,17,6,7,6,15,17,4,8,17,8,10,17,10,6,8,0,16,8,16,2,8,2,10,0,12,1,0,1,18,0,18,16,6,10,2,6,2,13,6,13,15,2,16,18,2,18,3,2,3,13,18,1,9,18,9,11,18,11,3,4,14,12,4,12,0,4,0,8,11,9,5,11,5,19,11,19,7,19,5,14,19,14,4,19,4,17,1,12,14,1,14,5,1,5,9],e,t),this.type=`DodecahedronGeometry`,this.parameters={radius:e,detail:t}}static fromJSON(t){return new e(t.radius,t.detail)}},na=class{constructor(){this.type=`Curve`,this.arcLengthDivisions=200,this.needsUpdate=!1,this.cacheArcLengths=null}getPoint(){R(`Curve: .getPoint() not implemented.`)}getPointAt(e,t){let n=this.getUtoTmapping(e);return this.getPoint(n,t)}getPoints(e=5){let t=[];for(let n=0;n<=e;n++)t.push(this.getPoint(n/e));return t}getSpacedPoints(e=5){let t=[];for(let n=0;n<=e;n++)t.push(this.getPointAt(n/e));return t}getLength(){let e=this.getLengths();return e[e.length-1]}getLengths(e=this.arcLengthDivisions){if(this.cacheArcLengths&&this.cacheArcLengths.length===e+1&&!this.needsUpdate)return this.cacheArcLengths;this.needsUpdate=!1;let t=[],n,r=this.getPoint(0),i=0;t.push(0);for(let a=1;a<=e;a++)n=this.getPoint(a/e),i+=n.distanceTo(r),t.push(i),r=n;return this.cacheArcLengths=t,t}updateArcLengths(){this.needsUpdate=!0,this.getLengths()}getUtoTmapping(e,t=null){let n=this.getLengths(),r=0,i=n.length,a;a=t||e*n[i-1];let o=0,s=i-1,c;for(;o<=s;)if(r=Math.floor(o+(s-o)/2),c=n[r]-a,c<0)o=r+1;else if(c>0)s=r-1;else{s=r;break}if(r=s,n[r]===a)return r/(i-1);let l=n[r],u=n[r+1]-l,d=(a-l)/u;return(r+d)/(i-1)}getTangent(e,t){let n=1e-4,r=e-n,i=e+n;r<0&&(r=0),i>1&&(i=1);let a=this.getPoint(r),o=this.getPoint(i),s=t||(a.isVector2?new B:new V);return s.copy(o).sub(a).normalize(),s}getTangentAt(e,t){let n=this.getUtoTmapping(e);return this.getTangent(n,t)}computeFrenetFrames(e,t=!1){let n=new V,r=[],i=[],a=[],o=new V,s=new en;for(let t=0;t<=e;t++){let n=t/e;r[t]=this.getTangentAt(n,new V)}i[0]=new V,a[0]=new V;let c=Number.MAX_VALUE,l=Math.abs(r[0].x),u=Math.abs(r[0].y),d=Math.abs(r[0].z);l<=c&&(c=l,n.set(1,0,0)),u<=c&&(c=u,n.set(0,1,0)),d<=c&&n.set(0,0,1),o.crossVectors(r[0],n).normalize(),i[0].crossVectors(r[0],o),a[0].crossVectors(r[0],i[0]);for(let t=1;t<=e;t++){if(i[t]=i[t-1].clone(),a[t]=a[t-1].clone(),o.crossVectors(r[t-1],r[t]),o.length()>2**-52){o.normalize();let e=Math.acos(ct(r[t-1].dot(r[t]),-1,1));i[t].applyMatrix4(s.makeRotationAxis(o,e))}a[t].crossVectors(r[t],i[t])}if(t===!0){let t=Math.acos(ct(i[0].dot(i[e]),-1,1));t/=e,r[0].dot(o.crossVectors(i[0],i[e]))>0&&(t=-t);for(let n=1;n<=e;n++)i[n].applyMatrix4(s.makeRotationAxis(r[n],t*n)),a[n].crossVectors(r[n],i[n])}return{tangents:r,normals:i,binormals:a}}clone(){return new this.constructor().copy(this)}copy(e){return this.arcLengthDivisions=e.arcLengthDivisions,this.cacheArcLengths=null,this}toJSON(){let e={metadata:{version:4.7,type:`Curve`,generator:`Curve.toJSON`}};return e.arcLengthDivisions=this.arcLengthDivisions,e.type=this.type,e}fromJSON(e){return this.arcLengthDivisions=e.arcLengthDivisions,this.cacheArcLengths=null,this}},ra=class extends na{constructor(e=0,t=0,n=1,r=1,i=0,a=Math.PI*2,o=!1,s=0){super(),this.isEllipseCurve=!0,this.type=`EllipseCurve`,this.aX=e,this.aY=t,this.xRadius=n,this.yRadius=r,this.aStartAngle=i,this.aEndAngle=a,this.aClockwise=o,this.aRotation=s}getPoint(e,t=new B){let n=t,r=Math.PI*2,i=this.aEndAngle-this.aStartAngle,a=Math.abs(i)<2**-52;for(;i<0;)i+=r;for(;i>r;)i-=r;i<2**-52&&(i=a?0:r),this.aClockwise===!0&&!a&&(i===r?i=-r:i-=r);let o=this.aStartAngle+e*i,s=this.aX+this.xRadius*Math.cos(o),c=this.aY+this.yRadius*Math.sin(o);if(this.aRotation!==0){let e=Math.cos(this.aRotation),t=Math.sin(this.aRotation),n=s-this.aX,r=c-this.aY;s=n*e-r*t+this.aX,c=n*t+r*e+this.aY}return n.set(s,c)}copy(e){return super.copy(e),this.aX=e.aX,this.aY=e.aY,this.xRadius=e.xRadius,this.yRadius=e.yRadius,this.aStartAngle=e.aStartAngle,this.aEndAngle=e.aEndAngle,this.aClockwise=e.aClockwise,this.aRotation=e.aRotation,this}toJSON(){let e=super.toJSON();return e.aX=this.aX,e.aY=this.aY,e.xRadius=this.xRadius,e.yRadius=this.yRadius,e.aStartAngle=this.aStartAngle,e.aEndAngle=this.aEndAngle,e.aClockwise=this.aClockwise,e.aRotation=this.aRotation,e}fromJSON(e){return super.fromJSON(e),this.aX=e.aX,this.aY=e.aY,this.xRadius=e.xRadius,this.yRadius=e.yRadius,this.aStartAngle=e.aStartAngle,this.aEndAngle=e.aEndAngle,this.aClockwise=e.aClockwise,this.aRotation=e.aRotation,this}},ia=class extends ra{constructor(e,t,n,r,i,a){super(e,t,n,n,r,i,a),this.isArcCurve=!0,this.type=`ArcCurve`}};function aa(){let e=0,t=0,n=0,r=0;function i(i,a,o,s){e=i,t=o,n=-3*i+3*a-2*o-s,r=2*i-2*a+o+s}return{initCatmullRom:function(e,t,n,r,a){i(t,n,a*(n-e),a*(r-t))},initNonuniformCatmullRom:function(e,t,n,r,a,o,s){let c=(t-e)/a-(n-e)/(a+o)+(n-t)/o,l=(n-t)/o-(r-t)/(o+s)+(r-n)/s;c*=o,l*=o,i(t,n,c,l)},calc:function(i){let a=i*i,o=a*i;return e+t*i+n*a+r*o}}}var oa=new V,sa=new V,ca=new aa,la=new aa,ua=new aa,da=class extends na{constructor(e=[],t=!1,n=`centripetal`,r=.5){super(),this.isCatmullRomCurve3=!0,this.type=`CatmullRomCurve3`,this.points=e,this.closed=t,this.curveType=n,this.tension=r}getPoint(e,t=new V){let n=t,r=this.points,i=r.length,a=(i-+!this.closed)*e,o=Math.floor(a),s=a-o;this.closed?o+=o>0?0:(Math.floor(Math.abs(o)/i)+1)*i:s===0&&o===i-1&&(o=i-2,s=1);let c,l;this.closed||o>0?c=r[(o-1)%i]:(sa.subVectors(r[0],r[1]).add(r[0]),c=sa);let u=r[o%i],d=r[(o+1)%i];if(this.closed||o+2<i?l=r[(o+2)%i]:(oa.subVectors(r[i-1],r[i-2]).add(r[i-1]),l=oa),this.curveType===`centripetal`||this.curveType===`chordal`){let e=this.curveType===`chordal`?.5:.25,t=c.distanceToSquared(u)**+e,n=u.distanceToSquared(d)**+e,r=d.distanceToSquared(l)**+e;n<1e-4&&(n=1),t<1e-4&&(t=n),r<1e-4&&(r=n),ca.initNonuniformCatmullRom(c.x,u.x,d.x,l.x,t,n,r),la.initNonuniformCatmullRom(c.y,u.y,d.y,l.y,t,n,r),ua.initNonuniformCatmullRom(c.z,u.z,d.z,l.z,t,n,r)}else this.curveType===`catmullrom`&&(ca.initCatmullRom(c.x,u.x,d.x,l.x,this.tension),la.initCatmullRom(c.y,u.y,d.y,l.y,this.tension),ua.initCatmullRom(c.z,u.z,d.z,l.z,this.tension));return n.set(ca.calc(s),la.calc(s),ua.calc(s)),n}copy(e){super.copy(e),this.points=[];for(let t=0,n=e.points.length;t<n;t++){let n=e.points[t];this.points.push(n.clone())}return this.closed=e.closed,this.curveType=e.curveType,this.tension=e.tension,this}toJSON(){let e=super.toJSON();e.points=[];for(let t=0,n=this.points.length;t<n;t++){let n=this.points[t];e.points.push(n.toArray())}return e.closed=this.closed,e.curveType=this.curveType,e.tension=this.tension,e}fromJSON(e){super.fromJSON(e),this.points=[];for(let t=0,n=e.points.length;t<n;t++){let n=e.points[t];this.points.push(new V().fromArray(n))}return this.closed=e.closed,this.curveType=e.curveType,this.tension=e.tension,this}};function fa(e,t,n,r,i){let a=(r-t)*.5,o=(i-n)*.5,s=e*e,c=e*s;return(2*n-2*r+a+o)*c+(-3*n+3*r-2*a-o)*s+a*e+n}function pa(e,t){let n=1-e;return n*n*t}function ma(e,t){return 2*(1-e)*e*t}function ha(e,t){return e*e*t}function ga(e,t,n,r){return pa(e,t)+ma(e,n)+ha(e,r)}function _a(e,t){let n=1-e;return n*n*n*t}function va(e,t){let n=1-e;return 3*n*n*e*t}function ya(e,t){return 3*(1-e)*e*e*t}function ba(e,t){return e*e*e*t}function xa(e,t,n,r,i){return _a(e,t)+va(e,n)+ya(e,r)+ba(e,i)}var Sa=class extends na{constructor(e=new B,t=new B,n=new B,r=new B){super(),this.isCubicBezierCurve=!0,this.type=`CubicBezierCurve`,this.v0=e,this.v1=t,this.v2=n,this.v3=r}getPoint(e,t=new B){let n=t,r=this.v0,i=this.v1,a=this.v2,o=this.v3;return n.set(xa(e,r.x,i.x,a.x,o.x),xa(e,r.y,i.y,a.y,o.y)),n}copy(e){return super.copy(e),this.v0.copy(e.v0),this.v1.copy(e.v1),this.v2.copy(e.v2),this.v3.copy(e.v3),this}toJSON(){let e=super.toJSON();return e.v0=this.v0.toArray(),e.v1=this.v1.toArray(),e.v2=this.v2.toArray(),e.v3=this.v3.toArray(),e}fromJSON(e){return super.fromJSON(e),this.v0.fromArray(e.v0),this.v1.fromArray(e.v1),this.v2.fromArray(e.v2),this.v3.fromArray(e.v3),this}},Ca=class extends na{constructor(e=new V,t=new V,n=new V,r=new V){super(),this.isCubicBezierCurve3=!0,this.type=`CubicBezierCurve3`,this.v0=e,this.v1=t,this.v2=n,this.v3=r}getPoint(e,t=new V){let n=t,r=this.v0,i=this.v1,a=this.v2,o=this.v3;return n.set(xa(e,r.x,i.x,a.x,o.x),xa(e,r.y,i.y,a.y,o.y),xa(e,r.z,i.z,a.z,o.z)),n}copy(e){return super.copy(e),this.v0.copy(e.v0),this.v1.copy(e.v1),this.v2.copy(e.v2),this.v3.copy(e.v3),this}toJSON(){let e=super.toJSON();return e.v0=this.v0.toArray(),e.v1=this.v1.toArray(),e.v2=this.v2.toArray(),e.v3=this.v3.toArray(),e}fromJSON(e){return super.fromJSON(e),this.v0.fromArray(e.v0),this.v1.fromArray(e.v1),this.v2.fromArray(e.v2),this.v3.fromArray(e.v3),this}},wa=class extends na{constructor(e=new B,t=new B){super(),this.isLineCurve=!0,this.type=`LineCurve`,this.v1=e,this.v2=t}getPoint(e,t=new B){let n=t;return e===1?n.copy(this.v2):(n.copy(this.v2).sub(this.v1),n.multiplyScalar(e).add(this.v1)),n}getPointAt(e,t){return this.getPoint(e,t)}getTangent(e,t=new B){return t.subVectors(this.v2,this.v1).normalize()}getTangentAt(e,t){return this.getTangent(e,t)}copy(e){return super.copy(e),this.v1.copy(e.v1),this.v2.copy(e.v2),this}toJSON(){let e=super.toJSON();return e.v1=this.v1.toArray(),e.v2=this.v2.toArray(),e}fromJSON(e){return super.fromJSON(e),this.v1.fromArray(e.v1),this.v2.fromArray(e.v2),this}},Ta=class extends na{constructor(e=new V,t=new V){super(),this.isLineCurve3=!0,this.type=`LineCurve3`,this.v1=e,this.v2=t}getPoint(e,t=new V){let n=t;return e===1?n.copy(this.v2):(n.copy(this.v2).sub(this.v1),n.multiplyScalar(e).add(this.v1)),n}getPointAt(e,t){return this.getPoint(e,t)}getTangent(e,t=new V){return t.subVectors(this.v2,this.v1).normalize()}getTangentAt(e,t){return this.getTangent(e,t)}copy(e){return super.copy(e),this.v1.copy(e.v1),this.v2.copy(e.v2),this}toJSON(){let e=super.toJSON();return e.v1=this.v1.toArray(),e.v2=this.v2.toArray(),e}fromJSON(e){return super.fromJSON(e),this.v1.fromArray(e.v1),this.v2.fromArray(e.v2),this}},Ea=class extends na{constructor(e=new B,t=new B,n=new B){super(),this.isQuadraticBezierCurve=!0,this.type=`QuadraticBezierCurve`,this.v0=e,this.v1=t,this.v2=n}getPoint(e,t=new B){let n=t,r=this.v0,i=this.v1,a=this.v2;return n.set(ga(e,r.x,i.x,a.x),ga(e,r.y,i.y,a.y)),n}copy(e){return super.copy(e),this.v0.copy(e.v0),this.v1.copy(e.v1),this.v2.copy(e.v2),this}toJSON(){let e=super.toJSON();return e.v0=this.v0.toArray(),e.v1=this.v1.toArray(),e.v2=this.v2.toArray(),e}fromJSON(e){return super.fromJSON(e),this.v0.fromArray(e.v0),this.v1.fromArray(e.v1),this.v2.fromArray(e.v2),this}},Da=class extends na{constructor(e=new V,t=new V,n=new V){super(),this.isQuadraticBezierCurve3=!0,this.type=`QuadraticBezierCurve3`,this.v0=e,this.v1=t,this.v2=n}getPoint(e,t=new V){let n=t,r=this.v0,i=this.v1,a=this.v2;return n.set(ga(e,r.x,i.x,a.x),ga(e,r.y,i.y,a.y),ga(e,r.z,i.z,a.z)),n}copy(e){return super.copy(e),this.v0.copy(e.v0),this.v1.copy(e.v1),this.v2.copy(e.v2),this}toJSON(){let e=super.toJSON();return e.v0=this.v0.toArray(),e.v1=this.v1.toArray(),e.v2=this.v2.toArray(),e}fromJSON(e){return super.fromJSON(e),this.v0.fromArray(e.v0),this.v1.fromArray(e.v1),this.v2.fromArray(e.v2),this}},Oa=class extends na{constructor(e=[]){super(),this.isSplineCurve=!0,this.type=`SplineCurve`,this.points=e}getPoint(e,t=new B){let n=t,r=this.points,i=(r.length-1)*e,a=Math.floor(i),o=i-a,s=r[a===0?a:a-1],c=r[a],l=r[a>r.length-2?r.length-1:a+1],u=r[a>r.length-3?r.length-1:a+2];return n.set(fa(o,s.x,c.x,l.x,u.x),fa(o,s.y,c.y,l.y,u.y)),n}copy(e){super.copy(e),this.points=[];for(let t=0,n=e.points.length;t<n;t++){let n=e.points[t];this.points.push(n.clone())}return this}toJSON(){let e=super.toJSON();e.points=[];for(let t=0,n=this.points.length;t<n;t++){let n=this.points[t];e.points.push(n.toArray())}return e}fromJSON(e){super.fromJSON(e),this.points=[];for(let t=0,n=e.points.length;t<n;t++){let n=e.points[t];this.points.push(new B().fromArray(n))}return this}},ka=Object.freeze({__proto__:null,ArcCurve:ia,CatmullRomCurve3:da,CubicBezierCurve:Sa,CubicBezierCurve3:Ca,EllipseCurve:ra,LineCurve:wa,LineCurve3:Ta,QuadraticBezierCurve:Ea,QuadraticBezierCurve3:Da,SplineCurve:Oa}),Aa=class extends na{constructor(){super(),this.type=`CurvePath`,this.curves=[],this.autoClose=!1,this.cacheLengths=null}add(e){this.curves.push(e)}closePath(){let e=this.curves[0].getPoint(0),t=this.curves[this.curves.length-1].getPoint(1);if(!e.equals(t)){let n=e.isVector2===!0?`LineCurve`:`LineCurve3`;this.curves.push(new ka[n](t,e))}return this}getPoint(e,t){let n=e*this.getLength(),r=this.getCurveLengths(),i=0;for(;i<r.length;){if(r[i]>=n){let e=r[i]-n,a=this.curves[i],o=a.getLength(),s=o===0?0:1-e/o;return a.getPointAt(s,t)}i++}return null}getLength(){let e=this.getCurveLengths();return e[e.length-1]}updateArcLengths(){this.needsUpdate=!0,this.cacheLengths=null,this.getCurveLengths()}getCurveLengths(){if(this.cacheLengths&&this.cacheLengths.length===this.curves.length)return this.cacheLengths;let e=[],t=0;for(let n=0,r=this.curves.length;n<r;n++)t+=this.curves[n].getLength(),e.push(t);return this.cacheLengths=e,e}getSpacedPoints(e=40){let t=[];for(let n=0;n<=e;n++)t.push(this.getPoint(n/e));return this.autoClose&&t.push(t[0]),t}getPoints(e=12){let t=[],n;for(let r=0,i=this.curves;r<i.length;r++){let a=i[r],o=a.isEllipseCurve?e*2:a.isLineCurve||a.isLineCurve3?1:a.isSplineCurve?e*a.points.length:e,s=a.getPoints(o);for(let e=0;e<s.length;e++){let r=s[e];n&&n.equals(r)||(t.push(r),n=r)}}return this.autoClose&&t.length>1&&!t[t.length-1].equals(t[0])&&t.push(t[0]),t}copy(e){super.copy(e),this.curves=[];for(let t=0,n=e.curves.length;t<n;t++){let n=e.curves[t];this.curves.push(n.clone())}return this.autoClose=e.autoClose,this.cacheLengths=null,this}toJSON(){let e=super.toJSON();e.autoClose=this.autoClose,e.curves=[];for(let t=0,n=this.curves.length;t<n;t++){let n=this.curves[t];e.curves.push(n.toJSON())}return e}fromJSON(e){super.fromJSON(e),this.autoClose=e.autoClose,this.curves=[];for(let t=0,n=e.curves.length;t<n;t++){let n=e.curves[t];this.curves.push(new ka[n.type]().fromJSON(n))}return this.cacheLengths=null,this}},ja=class extends Aa{constructor(e){super(),this.type=`Path`,this.currentPoint=new B,e&&this.setFromPoints(e)}setFromPoints(e){this.moveTo(e[0].x,e[0].y);for(let t=1,n=e.length;t<n;t++)this.lineTo(e[t].x,e[t].y);return this}moveTo(e,t){return this.currentPoint.set(e,t),this}lineTo(e,t){let n=new wa(this.currentPoint.clone(),new B(e,t));return this.curves.push(n),this.currentPoint.set(e,t),this}quadraticCurveTo(e,t,n,r){let i=new Ea(this.currentPoint.clone(),new B(e,t),new B(n,r));return this.curves.push(i),this.currentPoint.set(n,r),this}bezierCurveTo(e,t,n,r,i,a){let o=new Sa(this.currentPoint.clone(),new B(e,t),new B(n,r),new B(i,a));return this.curves.push(o),this.currentPoint.set(i,a),this}splineThru(e){let t=new Oa([this.currentPoint.clone()].concat(e));return this.curves.push(t),this.currentPoint.copy(e[e.length-1]),this}arc(e,t,n,r,i,a){let o=this.currentPoint.x,s=this.currentPoint.y;return this.absarc(e+o,t+s,n,r,i,a),this}absarc(e,t,n,r,i,a){return this.absellipse(e,t,n,n,r,i,a),this}ellipse(e,t,n,r,i,a,o,s){let c=this.currentPoint.x,l=this.currentPoint.y;return this.absellipse(e+c,t+l,n,r,i,a,o,s),this}absellipse(e,t,n,r,i,a,o,s){let c=new ra(e,t,n,r,i,a,o,s);if(this.curves.length>0){let e=c.getPoint(0);e.equals(this.currentPoint)||this.lineTo(e.x,e.y)}this.curves.push(c);let l=c.getPoint(1);return this.currentPoint.copy(l),this}copy(e){return super.copy(e),this.currentPoint.copy(e.currentPoint),this}toJSON(){let e=super.toJSON();return e.currentPoint=this.currentPoint.toArray(),e}fromJSON(e){return super.fromJSON(e),this.currentPoint.fromArray(e.currentPoint),this}},Ma=class extends ja{constructor(e){super(e),this.uuid=st(),this.type=`Shape`,this.holes=[]}getPointsHoles(e){let t=[];for(let n=0,r=this.holes.length;n<r;n++)t[n]=this.holes[n].getPoints(e);return t}extractPoints(e){return{shape:this.getPoints(e),holes:this.getPointsHoles(e)}}copy(e){super.copy(e),this.holes=[];for(let t=0,n=e.holes.length;t<n;t++){let n=e.holes[t];this.holes.push(n.clone())}return this}toJSON(){let e=super.toJSON();e.uuid=this.uuid,e.holes=[];for(let t=0,n=this.holes.length;t<n;t++){let n=this.holes[t];e.holes.push(n.toJSON())}return e}fromJSON(e){super.fromJSON(e),this.uuid=e.uuid,this.holes=[];for(let t=0,n=e.holes.length;t<n;t++){let n=e.holes[t];this.holes.push(new ja().fromJSON(n))}return this}};function Na(e,t,n=2){let r=t&&t.length,i=r?t[0]*n:e.length,a=Pa(e,0,i,n,!0),o=[];if(!a||a.next===a.prev)return o;let s,c,l;if(r&&(a=Va(e,t,a,n)),e.length>80*n){s=e[0],c=e[1];let t=s,r=c;for(let a=n;a<i;a+=n){let n=e[a],i=e[a+1];n<s&&(s=n),i<c&&(c=i),n>t&&(t=n),i>r&&(r=i)}l=Math.max(t-s,r-c),l=l===0?0:32767/l}return Ia(a,o,n,s,c,l,0),o}function Pa(e,t,n,r,i){let a;if(i===fo(e,t,n,r)>0)for(let i=t;i<n;i+=r)a=co(i/r|0,e[i],e[i+1],a);else for(let i=n-r;i>=t;i-=r)a=co(i/r|0,e[i],e[i+1],a);return a&&eo(a,a.next)&&(lo(a),a=a.next),a}function Fa(e,t){if(!e)return e;t||=e;let n=e,r;do if(r=!1,!n.steiner&&(eo(n,n.next)||$a(n.prev,n,n.next)===0)){if(lo(n),n=t=n.prev,n===n.next)break;r=!0}else n=n.next;while(r||n!==t);return t}function Ia(e,t,n,r,i,a,o){if(!e)return;!o&&a&&Ka(e,r,i,a);let s=e;for(;e.prev!==e.next;){let c=e.prev,l=e.next;if(a?Ra(e,r,i,a):La(e))t.push(c.i,e.i,l.i),lo(e),e=l.next,s=l.next;else if(e=l,e===s){o?o===1?(e=za(Fa(e),t),Ia(e,t,n,r,i,a,2)):o===2&&Ba(e,t,n,r,i,a):Ia(Fa(e),t,n,r,i,a,1);break}}}function La(e){let t=e.prev,n=e,r=e.next;if($a(t,n,r)>=0)return!1;let i=t.x,a=n.x,o=r.x,s=t.y,c=n.y,l=r.y,u=Math.min(i,a,o),d=Math.min(s,c,l),f=Math.max(i,a,o),p=Math.max(s,c,l),m=r.next;for(;m!==t;){if(m.x>=u&&m.x<=f&&m.y>=d&&m.y<=p&&Za(i,s,a,c,o,l,m.x,m.y)&&$a(m.prev,m,m.next)>=0)return!1;m=m.next}return!0}function Ra(e,t,n,r){let i=e.prev,a=e,o=e.next;if($a(i,a,o)>=0)return!1;let s=i.x,c=a.x,l=o.x,u=i.y,d=a.y,f=o.y,p=Math.min(s,c,l),m=Math.min(u,d,f),h=Math.max(s,c,l),g=Math.max(u,d,f),_=Ja(p,m,t,n,r),v=Ja(h,g,t,n,r),y=e.prevZ,b=e.nextZ;for(;y&&y.z>=_&&b&&b.z<=v;){if(y.x>=p&&y.x<=h&&y.y>=m&&y.y<=g&&y!==i&&y!==o&&Za(s,u,c,d,l,f,y.x,y.y)&&$a(y.prev,y,y.next)>=0||(y=y.prevZ,b.x>=p&&b.x<=h&&b.y>=m&&b.y<=g&&b!==i&&b!==o&&Za(s,u,c,d,l,f,b.x,b.y)&&$a(b.prev,b,b.next)>=0))return!1;b=b.nextZ}for(;y&&y.z>=_;){if(y.x>=p&&y.x<=h&&y.y>=m&&y.y<=g&&y!==i&&y!==o&&Za(s,u,c,d,l,f,y.x,y.y)&&$a(y.prev,y,y.next)>=0)return!1;y=y.prevZ}for(;b&&b.z<=v;){if(b.x>=p&&b.x<=h&&b.y>=m&&b.y<=g&&b!==i&&b!==o&&Za(s,u,c,d,l,f,b.x,b.y)&&$a(b.prev,b,b.next)>=0)return!1;b=b.nextZ}return!0}function za(e,t){let n=e;do{let r=n.prev,i=n.next.next;!eo(r,i)&&to(r,n,n.next,i)&&ao(r,i)&&ao(i,r)&&(t.push(r.i,n.i,i.i),lo(n),lo(n.next),n=e=i),n=n.next}while(n!==e);return Fa(n)}function Ba(e,t,n,r,i,a){let o=e;do{let e=o.next.next;for(;e!==o.prev;){if(o.i!==e.i&&Qa(o,e)){let s=so(o,e);o=Fa(o,o.next),s=Fa(s,s.next),Ia(o,t,n,r,i,a,0),Ia(s,t,n,r,i,a,0);return}e=e.next}o=o.next}while(o!==e)}function Va(e,t,n,r){let i=[];for(let n=0,a=t.length;n<a;n++){let o=Pa(e,t[n]*r,n<a-1?t[n+1]*r:e.length,r,!1);o===o.next&&(o.steiner=!0),i.push(Ya(o))}i.sort(Ha);for(let e=0;e<i.length;e++)n=Ua(i[e],n);return n}function Ha(e,t){let n=e.x-t.x;return n===0&&(n=e.y-t.y,n===0&&(n=(e.next.y-e.y)/(e.next.x-e.x)-(t.next.y-t.y)/(t.next.x-t.x))),n}function Ua(e,t){let n=Wa(e,t);if(!n)return t;let r=so(n,e);return Fa(r,r.next),Fa(n,n.next)}function Wa(e,t){let n=t,r=e.x,i=e.y,a=-1/0,o;if(eo(e,n))return n;do{if(eo(e,n.next))return n.next;if(i<=n.y&&i>=n.next.y&&n.next.y!==n.y){let e=n.x+(i-n.y)*(n.next.x-n.x)/(n.next.y-n.y);if(e<=r&&e>a&&(a=e,o=n.x<n.next.x?n:n.next,e===r))return o}n=n.next}while(n!==t);if(!o)return null;let s=o,c=o.x,l=o.y,u=1/0;n=o;do{if(r>=n.x&&n.x>=c&&r!==n.x&&Xa(i<l?r:a,i,c,l,i<l?a:r,i,n.x,n.y)){let t=Math.abs(i-n.y)/(r-n.x);ao(n,e)&&(t<u||t===u&&(n.x>o.x||n.x===o.x&&Ga(o,n)))&&(o=n,u=t)}n=n.next}while(n!==s);return o}function Ga(e,t){return $a(e.prev,e,t.prev)<0&&$a(t.next,e,e.next)<0}function Ka(e,t,n,r){let i=e;do i.z===0&&(i.z=Ja(i.x,i.y,t,n,r)),i.prevZ=i.prev,i.nextZ=i.next,i=i.next;while(i!==e);i.prevZ.nextZ=null,i.prevZ=null,qa(i)}function qa(e){let t,n=1;do{let r=e,i;e=null;let a=null;for(t=0;r;){t++;let o=r,s=0;for(let e=0;e<n&&(s++,o=o.nextZ,o);e++);let c=n;for(;s>0||c>0&&o;)s!==0&&(c===0||!o||r.z<=o.z)?(i=r,r=r.nextZ,s--):(i=o,o=o.nextZ,c--),a?a.nextZ=i:e=i,i.prevZ=a,a=i;r=o}a.nextZ=null,n*=2}while(t>1);return e}function Ja(e,t,n,r,i){return e=(e-n)*i|0,t=(t-r)*i|0,e=(e|e<<8)&0xff00ff,e=(e|e<<4)&0xf0f0f0f,e=(e|e<<2)&858993459,e=(e|e<<1)&0x55555555,t=(t|t<<8)&0xff00ff,t=(t|t<<4)&0xf0f0f0f,t=(t|t<<2)&858993459,t=(t|t<<1)&0x55555555,e|t<<1}function Ya(e){let t=e,n=e;do(t.x<n.x||t.x===n.x&&t.y<n.y)&&(n=t),t=t.next;while(t!==e);return n}function Xa(e,t,n,r,i,a,o,s){return(i-o)*(t-s)>=(e-o)*(a-s)&&(e-o)*(r-s)>=(n-o)*(t-s)&&(n-o)*(a-s)>=(i-o)*(r-s)}function Za(e,t,n,r,i,a,o,s){return(e!==o||t!==s)&&Xa(e,t,n,r,i,a,o,s)}function Qa(e,t){return e.next.i!==t.i&&e.prev.i!==t.i&&!io(e,t)&&(ao(e,t)&&ao(t,e)&&oo(e,t)&&($a(e.prev,e,t.prev)||$a(e,t.prev,t))||eo(e,t)&&$a(e.prev,e,e.next)>0&&$a(t.prev,t,t.next)>0)}function $a(e,t,n){return(t.y-e.y)*(n.x-t.x)-(t.x-e.x)*(n.y-t.y)}function eo(e,t){return e.x===t.x&&e.y===t.y}function to(e,t,n,r){let i=ro($a(e,t,n)),a=ro($a(e,t,r)),o=ro($a(n,r,e)),s=ro($a(n,r,t));return!!(i!==a&&o!==s||i===0&&no(e,n,t)||a===0&&no(e,r,t)||o===0&&no(n,e,r)||s===0&&no(n,t,r))}function no(e,t,n){return t.x<=Math.max(e.x,n.x)&&t.x>=Math.min(e.x,n.x)&&t.y<=Math.max(e.y,n.y)&&t.y>=Math.min(e.y,n.y)}function ro(e){return e>0?1:e<0?-1:0}function io(e,t){let n=e;do{if(n.i!==e.i&&n.next.i!==e.i&&n.i!==t.i&&n.next.i!==t.i&&to(n,n.next,e,t))return!0;n=n.next}while(n!==e);return!1}function ao(e,t){return $a(e.prev,e,e.next)<0?$a(e,t,e.next)>=0&&$a(e,e.prev,t)>=0:$a(e,t,e.prev)<0||$a(e,e.next,t)<0}function oo(e,t){let n=e,r=!1,i=(e.x+t.x)/2,a=(e.y+t.y)/2;do n.y>a!=n.next.y>a&&n.next.y!==n.y&&i<(n.next.x-n.x)*(a-n.y)/(n.next.y-n.y)+n.x&&(r=!r),n=n.next;while(n!==e);return r}function so(e,t){let n=uo(e.i,e.x,e.y),r=uo(t.i,t.x,t.y),i=e.next,a=t.prev;return e.next=t,t.prev=e,n.next=i,i.prev=n,r.next=n,n.prev=r,a.next=r,r.prev=a,r}function co(e,t,n,r){let i=uo(e,t,n);return r?(i.next=r.next,i.prev=r,r.next.prev=i,r.next=i):(i.prev=i,i.next=i),i}function lo(e){e.next.prev=e.prev,e.prev.next=e.next,e.prevZ&&(e.prevZ.nextZ=e.nextZ),e.nextZ&&(e.nextZ.prevZ=e.prevZ)}function uo(e,t,n){return{i:e,x:t,y:n,prev:null,next:null,z:0,prevZ:null,nextZ:null,steiner:!1}}function fo(e,t,n,r){let i=0;for(let a=t,o=n-r;a<n;a+=r)i+=(e[o]-e[a])*(e[a+1]+e[o+1]),o=a;return i}var po=class{static triangulate(e,t,n=2){return Na(e,t,n)}},mo=class e{static area(e){let t=e.length,n=0;for(let r=t-1,i=0;i<t;r=i++)n+=e[r].x*e[i].y-e[i].x*e[r].y;return n*.5}static isClockWise(t){return e.area(t)<0}static triangulateShape(e,t){let n=[],r=[],i=[];ho(e),go(n,e);let a=e.length;t.forEach(ho);for(let e=0;e<t.length;e++)r.push(a),a+=t[e].length,go(n,t[e]);let o=po.triangulate(n,r);for(let e=0;e<o.length;e+=3)i.push(o.slice(e,e+3));return i}};function ho(e){let t=e.length;t>2&&e[t-1].equals(e[0])&&e.pop()}function go(e,t){for(let n=0;n<t.length;n++)e.push(t[n].x),e.push(t[n].y)}var _o=class e extends jr{constructor(e=new Ma([new B(.5,.5),new B(-.5,.5),new B(-.5,-.5),new B(.5,-.5)]),t={}){super(),this.type=`ExtrudeGeometry`,this.parameters={shapes:e,options:t},e=Array.isArray(e)?e:[e];let n=this,r=[],i=[];for(let t=0,n=e.length;t<n;t++)a(e[t]);this.setAttribute(`position`,new yr(r,3)),this.setAttribute(`uv`,new yr(i,2)),this.computeVertexNormals();function a(e){let a=[],o=t.curveSegments===void 0?12:t.curveSegments,s=t.steps===void 0?1:t.steps,c=t.depth===void 0?1:t.depth,l=t.bevelEnabled===void 0||t.bevelEnabled,u=t.bevelThickness===void 0?.2:t.bevelThickness,d=t.bevelSize===void 0?u-.1:t.bevelSize,f=t.bevelOffset===void 0?0:t.bevelOffset,p=t.bevelSegments===void 0?3:t.bevelSegments,m=t.extrudePath,h=t.UVGenerator===void 0?vo:t.UVGenerator,g,_=!1,v,y,b,x;if(m){g=m.getSpacedPoints(s),_=!0,l=!1;let e=m.isCatmullRomCurve3?m.closed:!1;v=m.computeFrenetFrames(s,e),y=new V,b=new V,x=new V}l||(p=0,u=0,d=0,f=0);let S=e.extractPoints(o),C=S.shape,w=S.holes;if(!mo.isClockWise(C)){C=C.reverse();for(let e=0,t=w.length;e<t;e++){let t=w[e];mo.isClockWise(t)&&(w[e]=t.reverse())}}function T(e){let t=e[0];for(let n=1;n<=e.length;n++){let r=n%e.length,i=e[r],a=i.x-t.x,o=i.y-t.y,s=a*a+o*o,c=Math.max(Math.abs(i.x),Math.abs(i.y),Math.abs(t.x),Math.abs(t.y));s<=10000000000000001e-36*c*c?(e.splice(r,1),n--):t=i}}T(C),w.forEach(T);let E=w.length,D=C;for(let e=0;e<E;e++){let t=w[e];C=C.concat(t)}function O(e,t,n){return t||z(`ExtrudeGeometry: vec does not exist`),e.clone().addScaledVector(t,n)}let k=C.length;function A(e,t,n){let r,i,a,o=e.x-t.x,s=e.y-t.y,c=n.x-e.x,l=n.y-e.y,u=o*o+s*s,d=o*l-s*c;if(Math.abs(d)>2**-52){let d=Math.sqrt(u),f=Math.sqrt(c*c+l*l),p=t.x-s/d,m=t.y+o/d,h=n.x-l/f,g=n.y+c/f,_=((h-p)*l-(g-m)*c)/(o*l-s*c);r=p+o*_-e.x,i=m+s*_-e.y;let v=r*r+i*i;if(v<=2)return new B(r,i);a=Math.sqrt(v/2)}else{let e=!1;o>2**-52?c>2**-52&&(e=!0):o<-(2**-52)?c<-(2**-52)&&(e=!0):Math.sign(s)===Math.sign(l)&&(e=!0),e?(r=-s,i=o,a=Math.sqrt(u)):(r=o,i=s,a=Math.sqrt(u/2))}return new B(r/a,i/a)}let ee=[];for(let e=0,t=D.length,n=t-1,r=e+1;e<t;e++,n++,r++)n===t&&(n=0),r===t&&(r=0),ee[e]=A(D[e],D[n],D[r]);let j=[],te,M=ee.concat();for(let e=0,t=E;e<t;e++){let t=w[e];te=[];for(let e=0,n=t.length,r=n-1,i=e+1;e<n;e++,r++,i++)r===n&&(r=0),i===n&&(i=0),te[e]=A(t[e],t[r],t[i]);j.push(te),M=M.concat(te)}let ne;if(p===0)ne=mo.triangulateShape(D,w);else{let e=[],t=[];for(let n=0;n<p;n++){let r=n/p,i=u*Math.cos(r*Math.PI/2),a=d*Math.sin(r*Math.PI/2)+f;for(let t=0,n=D.length;t<n;t++){let n=O(D[t],ee[t],a);se(n.x,n.y,-i),r===0&&e.push(n)}for(let e=0,n=E;e<n;e++){let n=w[e];te=j[e];let o=[];for(let e=0,t=n.length;e<t;e++){let t=O(n[e],te[e],a);se(t.x,t.y,-i),r===0&&o.push(t)}r===0&&t.push(o)}}ne=mo.triangulateShape(e,t)}let N=ne.length,re=d+f;for(let e=0;e<k;e++){let t=l?O(C[e],M[e],re):C[e];_?(b.copy(v.normals[0]).multiplyScalar(t.x),y.copy(v.binormals[0]).multiplyScalar(t.y),x.copy(g[0]).add(b).add(y),se(x.x,x.y,x.z)):se(t.x,t.y,0)}for(let e=1;e<=s;e++)for(let t=0;t<k;t++){let n=l?O(C[t],M[t],re):C[t];_?(b.copy(v.normals[e]).multiplyScalar(n.x),y.copy(v.binormals[e]).multiplyScalar(n.y),x.copy(g[e]).add(b).add(y),se(x.x,x.y,x.z)):se(n.x,n.y,c/s*e)}for(let e=p-1;e>=0;e--){let t=e/p,n=u*Math.cos(t*Math.PI/2),r=d*Math.sin(t*Math.PI/2)+f;for(let e=0,t=D.length;e<t;e++){let t=O(D[e],ee[e],r);se(t.x,t.y,c+n)}for(let e=0,t=w.length;e<t;e++){let t=w[e];te=j[e];for(let e=0,i=t.length;e<i;e++){let i=O(t[e],te[e],r);_?se(i.x,i.y+g[s-1].y,g[s-1].x+n):se(i.x,i.y,c+n)}}}ie(),ae();function ie(){let e=r.length/3;if(l){let e=0,t=k*e;for(let e=0;e<N;e++){let n=ne[e];ce(n[2]+t,n[1]+t,n[0]+t)}e=s+p*2,t=k*e;for(let e=0;e<N;e++){let n=ne[e];ce(n[0]+t,n[1]+t,n[2]+t)}}else{for(let e=0;e<N;e++){let t=ne[e];ce(t[2],t[1],t[0])}for(let e=0;e<N;e++){let t=ne[e];ce(t[0]+k*s,t[1]+k*s,t[2]+k*s)}}n.addGroup(e,r.length/3-e,0)}function ae(){let e=r.length/3,t=0;oe(D,t),t+=D.length;for(let e=0,n=w.length;e<n;e++){let n=w[e];oe(n,t),t+=n.length}n.addGroup(e,r.length/3-e,1)}function oe(e,t){let n=e.length;for(;--n>=0;){let r=n,i=n-1;i<0&&(i=e.length-1);for(let e=0,n=s+p*2;e<n;e++){let n=k*e,a=k*(e+1);le(t+r+n,t+i+n,t+i+a,t+r+a)}}}function se(e,t,n){a.push(e),a.push(t),a.push(n)}function ce(e,t,i){P(e),P(t),P(i);let a=r.length/3,o=h.generateTopUV(n,r,a-3,a-2,a-1);ue(o[0]),ue(o[1]),ue(o[2])}function le(e,t,i,a){P(e),P(t),P(a),P(t),P(i),P(a);let o=r.length/3,s=h.generateSideWallUV(n,r,o-6,o-3,o-2,o-1);ue(s[0]),ue(s[1]),ue(s[3]),ue(s[1]),ue(s[2]),ue(s[3])}function P(e){r.push(a[e*3+0]),r.push(a[e*3+1]),r.push(a[e*3+2])}function ue(e){i.push(e.x),i.push(e.y)}}}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}toJSON(){let e=super.toJSON();return yo(this.parameters.shapes,this.parameters.options,e)}static fromJSON(t,n){let r=[];for(let e=0,i=t.shapes.length;e<i;e++){let i=n[t.shapes[e]];r.push(i)}let i=t.options.extrudePath;return i!==void 0&&(t.options.extrudePath=new ka[i.type]().fromJSON(i)),new e(r,t.options)}},vo={generateTopUV:function(e,t,n,r,i){let a=t[n*3],o=t[n*3+1],s=t[r*3],c=t[r*3+1],l=t[i*3],u=t[i*3+1];return[new B(a,o),new B(s,c),new B(l,u)]},generateSideWallUV:function(e,t,n,r,i,a){let o=t[n*3],s=t[n*3+1],c=t[n*3+2],l=t[r*3],u=t[r*3+1],d=t[r*3+2],f=t[i*3],p=t[i*3+1],m=t[i*3+2],h=t[a*3],g=t[a*3+1],_=t[a*3+2];return Math.abs(s-u)<Math.abs(o-l)?[new B(o,1-c),new B(l,1-d),new B(f,1-m),new B(h,1-_)]:[new B(s,1-c),new B(u,1-d),new B(p,1-m),new B(g,1-_)]}};function yo(e,t,n){if(n.shapes=[],Array.isArray(e))for(let t=0,r=e.length;t<r;t++){let r=e[t];n.shapes.push(r.uuid)}else n.shapes.push(e.uuid);return n.options=Object.assign({},t),t.extrudePath!==void 0&&(n.options.extrudePath=t.extrudePath.toJSON()),n}var bo=class e extends ea{constructor(e=1,t=0){let n=(1+Math.sqrt(5))/2,r=[-1,n,0,1,n,0,-1,-n,0,1,-n,0,0,-1,n,0,1,n,0,-1,-n,0,1,-n,n,0,-1,n,0,1,-n,0,-1,-n,0,1];super(r,[0,11,5,0,5,1,0,1,7,0,7,10,0,10,11,1,5,9,5,11,4,11,10,2,10,7,6,7,1,8,3,9,4,3,4,2,3,2,6,3,6,8,3,8,9,4,9,5,2,4,11,6,2,10,8,6,7,9,8,1],e,t),this.type=`IcosahedronGeometry`,this.parameters={radius:e,detail:t}}static fromJSON(t){return new e(t.radius,t.detail)}},xo=class e extends ea{constructor(e=1,t=0){super([1,0,0,-1,0,0,0,1,0,0,-1,0,0,0,1,0,0,-1],[0,2,4,0,4,3,0,3,5,0,5,2,1,2,5,1,5,3,1,3,4,1,4,2],e,t),this.type=`OctahedronGeometry`,this.parameters={radius:e,detail:t}}static fromJSON(t){return new e(t.radius,t.detail)}},So=class e extends jr{constructor(e=1,t=1,n=1,r=1){super(),this.type=`PlaneGeometry`,this.parameters={width:e,height:t,widthSegments:n,heightSegments:r};let i=e/2,a=t/2,o=Math.floor(n),s=Math.floor(r),c=o+1,l=s+1,u=e/o,d=t/s,f=[],p=[],m=[],h=[];for(let e=0;e<l;e++){let t=e*d-a;for(let n=0;n<c;n++){let r=n*u-i;p.push(r,-t,0),m.push(0,0,1),h.push(n/o),h.push(1-e/s)}}for(let e=0;e<s;e++)for(let t=0;t<o;t++){let n=t+c*e,r=t+c*(e+1),i=t+1+c*(e+1),a=t+1+c*e;f.push(n,r,a),f.push(r,i,a)}this.setIndex(f),this.setAttribute(`position`,new yr(p,3)),this.setAttribute(`normal`,new yr(m,3)),this.setAttribute(`uv`,new yr(h,2))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(t){return new e(t.width,t.height,t.widthSegments,t.heightSegments)}},Co=class e extends jr{constructor(e=1,t=32,n=16,r=0,i=Math.PI*2,a=0,o=Math.PI){super(),this.type=`SphereGeometry`,this.parameters={radius:e,widthSegments:t,heightSegments:n,phiStart:r,phiLength:i,thetaStart:a,thetaLength:o},t=Math.max(3,Math.floor(t)),n=Math.max(2,Math.floor(n));let s=Math.min(a+o,Math.PI),c=0,l=[],u=new V,d=new V,f=[],p=[],m=[],h=[];for(let f=0;f<=n;f++){let g=[],_=f/n,v=a+_*o,y=e*Math.cos(v),b=Math.sqrt(e*e-y*y),x=0;f===0&&a===0?x=.5/t:f===n&&s===Math.PI&&(x=-.5/t);for(let e=0;e<=t;e++){let n=e/t,a=r+n*i;u.x=-b*Math.cos(a),u.y=y,u.z=b*Math.sin(a),p.push(u.x,u.y,u.z),d.copy(u).normalize(),m.push(d.x,d.y,d.z),h.push(n+x,1-_),g.push(c++)}l.push(g)}for(let e=0;e<n;e++)for(let r=0;r<t;r++){let t=l[e][r+1],i=l[e][r],o=l[e+1][r],c=l[e+1][r+1];(e!==0||a>0)&&f.push(t,i,c),(e!==n-1||s<Math.PI)&&f.push(i,o,c)}this.setIndex(f),this.setAttribute(`position`,new yr(p,3)),this.setAttribute(`normal`,new yr(m,3)),this.setAttribute(`uv`,new yr(h,2))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(t){return new e(t.radius,t.widthSegments,t.heightSegments,t.phiStart,t.phiLength,t.thetaStart,t.thetaLength)}},wo=class e extends jr{constructor(e=1,t=.4,n=12,r=48,i=Math.PI*2,a=0,o=Math.PI*2){super(),this.type=`TorusGeometry`,this.parameters={radius:e,tube:t,radialSegments:n,tubularSegments:r,arc:i,thetaStart:a,thetaLength:o},n=Math.floor(n),r=Math.floor(r);let s=[],c=[],l=[],u=[],d=new V,f=new V,p=new V;for(let s=0;s<=n;s++){let m=a+s/n*o;for(let a=0;a<=r;a++){let o=a/r*i;f.x=(e+t*Math.cos(m))*Math.cos(o),f.y=(e+t*Math.cos(m))*Math.sin(o),f.z=t*Math.sin(m),c.push(f.x,f.y,f.z),d.x=e*Math.cos(o),d.y=e*Math.sin(o),p.subVectors(f,d).normalize(),l.push(p.x,p.y,p.z),u.push(a/r),u.push(s/n)}}for(let e=1;e<=n;e++)for(let t=1;t<=r;t++){let n=(r+1)*e+t-1,i=(r+1)*(e-1)+t-1,a=(r+1)*(e-1)+t,o=(r+1)*e+t;s.push(n,i,o),s.push(i,a,o)}this.setIndex(s),this.setAttribute(`position`,new yr(c,3)),this.setAttribute(`normal`,new yr(l,3)),this.setAttribute(`uv`,new yr(u,2))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(t){return new e(t.radius,t.tube,t.radialSegments,t.tubularSegments,t.arc,t.thetaStart,t.thetaLength)}},To=class e extends jr{constructor(e=new Da(new V(-1,-1,0),new V(-1,1,0),new V(1,1,0)),t=64,n=1,r=8,i=!1){super(),this.type=`TubeGeometry`,this.parameters={path:e,tubularSegments:t,radius:n,radialSegments:r,closed:i};let a=e.computeFrenetFrames(t,i);this.tangents=a.tangents,this.normals=a.normals,this.binormals=a.binormals;let o=new V,s=new V,c=new B,l=new V,u=[],d=[],f=[],p=[];m(),this.setIndex(p),this.setAttribute(`position`,new yr(u,3)),this.setAttribute(`normal`,new yr(d,3)),this.setAttribute(`uv`,new yr(f,2));function m(){for(let e=0;e<t;e++)h(e);h(i===!1?t:0),_(),g()}function h(i){l=e.getPointAt(i/t,l);let c=a.normals[i],f=a.binormals[i];for(let e=0;e<=r;e++){let t=e/r*Math.PI*2,i=Math.sin(t),a=-Math.cos(t);s.x=a*c.x+i*f.x,s.y=a*c.y+i*f.y,s.z=a*c.z+i*f.z,s.normalize(),d.push(s.x,s.y,s.z),o.x=l.x+n*s.x,o.y=l.y+n*s.y,o.z=l.z+n*s.z,u.push(o.x,o.y,o.z)}}function g(){for(let e=1;e<=t;e++)for(let t=1;t<=r;t++){let n=(r+1)*(e-1)+(t-1),i=(r+1)*e+(t-1),a=(r+1)*e+t,o=(r+1)*(e-1)+t;p.push(n,i,o),p.push(i,a,o)}}function _(){for(let e=0;e<=t;e++)for(let n=0;n<=r;n++)c.x=e/t,c.y=n/r,f.push(c.x,c.y)}}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}toJSON(){let e=super.toJSON();return e.path=this.parameters.path.toJSON(),e}static fromJSON(t){return new e(new ka[t.path.type]().fromJSON(t.path),t.tubularSegments,t.radius,t.radialSegments,t.closed)}};function Eo(e){let t={};for(let n in e){t[n]={};for(let r in e[n]){let i=e[n][r];if(Oo(i))i.isRenderTargetTexture?(R(`UniformsUtils: Textures of render targets cannot be cloned via cloneUniforms() or mergeUniforms().`),t[n][r]=null):t[n][r]=i.clone();else if(Array.isArray(i)){if(Oo(i[0])){let e=[];for(let t=0,n=i.length;t<n;t++)e[t]=i[t].clone();t[n][r]=e}else t[n][r]=i.slice()}else t[n][r]=i}}return t}function Do(e){let t={};for(let n=0;n<e.length;n++){let r=Eo(e[n]);for(let e in r)t[e]=r[e]}return t}function Oo(e){return e&&(e.isColor||e.isMatrix3||e.isMatrix4||e.isVector2||e.isVector3||e.isVector4||e.isTexture||e.isQuaternion)}function ko(e){let t=[];for(let n=0;n<e.length;n++)t.push(e[n].clone());return t}function Ao(e){let t=e.getRenderTarget();return t===null?e.outputColorSpace:t.isXRRenderTarget===!0?t.texture.colorSpace:Rt.workingColorSpace}var jo={clone:Eo,merge:Do},Mo=`void main() {
	gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
}`,No=`void main() {
	gl_FragColor = vec4( 1.0, 0.0, 0.0, 1.0 );
}`,Po=class extends Vr{constructor(e){super(),this.isShaderMaterial=!0,this.type=`ShaderMaterial`,this.defines={},this.uniforms={},this.uniformsGroups=[],this.vertexShader=Mo,this.fragmentShader=No,this.linewidth=1,this.wireframe=!1,this.wireframeLinewidth=1,this.fog=!1,this.lights=!1,this.clipping=!1,this.forceSinglePass=!0,this.extensions={clipCullDistance:!1,multiDraw:!1},this.defaultAttributeValues={color:[1,1,1],uv:[0,0],uv1:[0,0]},this.index0AttributeName=void 0,this.uniformsNeedUpdate=!1,this.glslVersion=null,e!==void 0&&this.setValues(e)}copy(e){return super.copy(e),this.fragmentShader=e.fragmentShader,this.vertexShader=e.vertexShader,this.uniforms=Eo(e.uniforms),this.uniformsGroups=ko(e.uniformsGroups),this.defines=Object.assign({},e.defines),this.wireframe=e.wireframe,this.wireframeLinewidth=e.wireframeLinewidth,this.fog=e.fog,this.lights=e.lights,this.clipping=e.clipping,this.extensions=Object.assign({},e.extensions),this.glslVersion=e.glslVersion,this.defaultAttributeValues=Object.assign({},e.defaultAttributeValues),this.index0AttributeName=e.index0AttributeName,this.uniformsNeedUpdate=e.uniformsNeedUpdate,this}toJSON(e){let t=super.toJSON(e);t.glslVersion=this.glslVersion,t.uniforms={};for(let n in this.uniforms){let r=this.uniforms[n].value;r&&r.isTexture?t.uniforms[n]={type:`t`,value:r.toJSON(e).uuid}:r&&r.isColor?t.uniforms[n]={type:`c`,value:r.getHex()}:r&&r.isVector2?t.uniforms[n]={type:`v2`,value:r.toArray()}:r&&r.isVector3?t.uniforms[n]={type:`v3`,value:r.toArray()}:r&&r.isVector4?t.uniforms[n]={type:`v4`,value:r.toArray()}:r&&r.isMatrix3?t.uniforms[n]={type:`m3`,value:r.toArray()}:r&&r.isMatrix4?t.uniforms[n]={type:`m4`,value:r.toArray()}:t.uniforms[n]={value:r}}Object.keys(this.defines).length>0&&(t.defines=this.defines),t.vertexShader=this.vertexShader,t.fragmentShader=this.fragmentShader,t.lights=this.lights,t.clipping=this.clipping;let n={};for(let e in this.extensions)this.extensions[e]===!0&&(n[e]=!0);return Object.keys(n).length>0&&(t.extensions=n),t}fromJSON(e,t){if(super.fromJSON(e,t),e.uniforms!==void 0)for(let n in e.uniforms){let r=e.uniforms[n];switch(this.uniforms[n]={},r.type){case`t`:this.uniforms[n].value=t[r.value]||null;break;case`c`:this.uniforms[n].value=new W().setHex(r.value);break;case`v2`:this.uniforms[n].value=new B().fromArray(r.value);break;case`v3`:this.uniforms[n].value=new V().fromArray(r.value);break;case`v4`:this.uniforms[n].value=new Yt().fromArray(r.value);break;case`m3`:this.uniforms[n].value=new H().fromArray(r.value);break;case`m4`:this.uniforms[n].value=new en().fromArray(r.value);break;default:this.uniforms[n].value=r.value}}if(e.defines!==void 0&&(this.defines=e.defines),e.vertexShader!==void 0&&(this.vertexShader=e.vertexShader),e.fragmentShader!==void 0&&(this.fragmentShader=e.fragmentShader),e.glslVersion!==void 0&&(this.glslVersion=e.glslVersion),e.extensions!==void 0)for(let t in e.extensions)this.extensions[t]=e.extensions[t];return e.lights!==void 0&&(this.lights=e.lights),e.clipping!==void 0&&(this.clipping=e.clipping),this}},Fo=class extends Po{constructor(e){super(e),this.isRawShaderMaterial=!0,this.type=`RawShaderMaterial`}},q=class extends Vr{constructor(e){super(),this.isMeshStandardMaterial=!0,this.type=`MeshStandardMaterial`,this.defines={STANDARD:``},this.color=new W(0xffffff),this.roughness=1,this.metalness=0,this.map=null,this.lightMap=null,this.lightMapIntensity=1,this.aoMap=null,this.aoMapIntensity=1,this.emissive=new W(0),this.emissiveIntensity=1,this.emissiveMap=null,this.bumpMap=null,this.bumpScale=1,this.normalMap=null,this.normalMapType=0,this.normalScale=new B(1,1),this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.roughnessMap=null,this.metalnessMap=null,this.alphaMap=null,this.envMap=null,this.envMapRotation=new dn,this.envMapIntensity=1,this.wireframe=!1,this.wireframeLinewidth=1,this.wireframeLinecap=`round`,this.wireframeLinejoin=`round`,this.flatShading=!1,this.fog=!0,this.setValues(e)}copy(e){return super.copy(e),this.defines={STANDARD:``},this.color.copy(e.color),this.roughness=e.roughness,this.metalness=e.metalness,this.map=e.map,this.lightMap=e.lightMap,this.lightMapIntensity=e.lightMapIntensity,this.aoMap=e.aoMap,this.aoMapIntensity=e.aoMapIntensity,this.emissive.copy(e.emissive),this.emissiveMap=e.emissiveMap,this.emissiveIntensity=e.emissiveIntensity,this.bumpMap=e.bumpMap,this.bumpScale=e.bumpScale,this.normalMap=e.normalMap,this.normalMapType=e.normalMapType,this.normalScale.copy(e.normalScale),this.displacementMap=e.displacementMap,this.displacementScale=e.displacementScale,this.displacementBias=e.displacementBias,this.roughnessMap=e.roughnessMap,this.metalnessMap=e.metalnessMap,this.alphaMap=e.alphaMap,this.envMap=e.envMap,this.envMapRotation.copy(e.envMapRotation),this.envMapIntensity=e.envMapIntensity,this.wireframe=e.wireframe,this.wireframeLinewidth=e.wireframeLinewidth,this.wireframeLinecap=e.wireframeLinecap,this.wireframeLinejoin=e.wireframeLinejoin,this.flatShading=e.flatShading,this.fog=e.fog,this}},Io=class extends Vr{constructor(e){super(),this.isMeshLambertMaterial=!0,this.type=`MeshLambertMaterial`,this.color=new W(0xffffff),this.map=null,this.lightMap=null,this.lightMapIntensity=1,this.aoMap=null,this.aoMapIntensity=1,this.emissive=new W(0),this.emissiveIntensity=1,this.emissiveMap=null,this.bumpMap=null,this.bumpScale=1,this.normalMap=null,this.normalMapType=0,this.normalScale=new B(1,1),this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.specularMap=null,this.alphaMap=null,this.envMap=null,this.envMapRotation=new dn,this.combine=0,this.reflectivity=1,this.envMapIntensity=1,this.refractionRatio=.98,this.wireframe=!1,this.wireframeLinewidth=1,this.wireframeLinecap=`round`,this.wireframeLinejoin=`round`,this.flatShading=!1,this.fog=!0,this.setValues(e)}copy(e){return super.copy(e),this.color.copy(e.color),this.map=e.map,this.lightMap=e.lightMap,this.lightMapIntensity=e.lightMapIntensity,this.aoMap=e.aoMap,this.aoMapIntensity=e.aoMapIntensity,this.emissive.copy(e.emissive),this.emissiveMap=e.emissiveMap,this.emissiveIntensity=e.emissiveIntensity,this.bumpMap=e.bumpMap,this.bumpScale=e.bumpScale,this.normalMap=e.normalMap,this.normalMapType=e.normalMapType,this.normalScale.copy(e.normalScale),this.displacementMap=e.displacementMap,this.displacementScale=e.displacementScale,this.displacementBias=e.displacementBias,this.specularMap=e.specularMap,this.alphaMap=e.alphaMap,this.envMap=e.envMap,this.envMapRotation.copy(e.envMapRotation),this.combine=e.combine,this.reflectivity=e.reflectivity,this.envMapIntensity=e.envMapIntensity,this.refractionRatio=e.refractionRatio,this.wireframe=e.wireframe,this.wireframeLinewidth=e.wireframeLinewidth,this.wireframeLinecap=e.wireframeLinecap,this.wireframeLinejoin=e.wireframeLinejoin,this.flatShading=e.flatShading,this.fog=e.fog,this}},Lo=class extends Vr{constructor(e){super(),this.isMeshDepthMaterial=!0,this.type=`MeshDepthMaterial`,this.depthPacking=Re,this.map=null,this.alphaMap=null,this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.wireframe=!1,this.wireframeLinewidth=1,this.setValues(e)}copy(e){return super.copy(e),this.depthPacking=e.depthPacking,this.map=e.map,this.alphaMap=e.alphaMap,this.displacementMap=e.displacementMap,this.displacementScale=e.displacementScale,this.displacementBias=e.displacementBias,this.wireframe=e.wireframe,this.wireframeLinewidth=e.wireframeLinewidth,this}},Ro=class extends Vr{constructor(e){super(),this.isMeshDistanceMaterial=!0,this.type=`MeshDistanceMaterial`,this.map=null,this.alphaMap=null,this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.setValues(e)}copy(e){return super.copy(e),this.map=e.map,this.alphaMap=e.alphaMap,this.displacementMap=e.displacementMap,this.displacementScale=e.displacementScale,this.displacementBias=e.displacementBias,this}};function zo(e,t){return!e||e.constructor===t?e:typeof t.BYTES_PER_ELEMENT==`number`?new t(e):Array.prototype.slice.call(e)}function Bo(e){return e!==void 0&&e.inTangents!==void 0&&e.outTangents!==void 0}var Vo=class{constructor(e,t,n,r){this.parameterPositions=e,this._cachedIndex=0,this.resultBuffer=r===void 0?new t.constructor(n):r,this.sampleValues=t,this.valueSize=n,this.settings=null,this.DefaultSettings_={}}evaluate(e){let t=this.parameterPositions,n=this._cachedIndex,r=t[n],i=t[n-1];e:{t:{let a;n:{r:if(!(e<r)){for(let a=n+2;;){if(r===void 0){if(e<i)break r;return n=t.length,this._cachedIndex=n,this.copySampleValue_(n-1)}if(n===a)break;if(i=r,r=t[++n],e<r)break t}a=t.length;break n}if(!(e>=i)){let o=t[1];e<o&&(n=2,i=o);for(let a=n-2;;){if(i===void 0)return this._cachedIndex=0,this.copySampleValue_(0);if(n===a)break;if(r=i,i=t[--n-1],e>=i)break t}a=n,n=0;break n}break e}for(;n<a;){let r=n+a>>>1;e<t[r]?a=r:n=r+1}if(r=t[n],i=t[n-1],i===void 0)return this._cachedIndex=0,this.copySampleValue_(0);if(r===void 0)return n=t.length,this._cachedIndex=n,this.copySampleValue_(n-1)}this._cachedIndex=n,this.intervalChanged_(n,i,r)}return this.interpolate_(n,i,e,r)}getSettings_(){return this.settings||this.DefaultSettings_}copySampleValue_(e){let t=this.resultBuffer,n=this.sampleValues,r=this.valueSize,i=e*r;for(let e=0;e!==r;++e)t[e]=n[i+e];return t}interpolate_(){throw Error(`THREE.Interpolant: Call to abstract method.`)}intervalChanged_(){}},Ho=class extends Vo{constructor(e,t,n,r){super(e,t,n,r),this._weightPrev=-0,this._offsetPrev=-0,this._weightNext=-0,this._offsetNext=-0,this.DefaultSettings_={endingStart:Ie,endingEnd:Ie}}intervalChanged_(e,t,n){let r=this.parameterPositions,i=e-2,a=e+1,o=r[i],s=r[a];if(o===void 0)switch(this.getSettings_().endingStart){case Le:i=e,o=2*t-n;break;case I:i=r.length-2,o=t+r[i]-r[i+1];break;default:i=e,o=n}if(s===void 0)switch(this.getSettings_().endingEnd){case Le:a=e,s=2*n-t;break;case I:a=1,s=n+r[1]-r[0];break;default:a=e-1,s=t}let c=(n-t)*.5,l=this.valueSize;this._weightPrev=c/(t-o),this._weightNext=c/(s-n),this._offsetPrev=i*l,this._offsetNext=a*l}interpolate_(e,t,n,r){let i=this.resultBuffer,a=this.sampleValues,o=this.valueSize,s=e*o,c=s-o,l=this._offsetPrev,u=this._offsetNext,d=this._weightPrev,f=this._weightNext,p=(n-t)/(r-t),m=p*p,h=m*p,g=-d*h+2*d*m-d*p,_=(1+d)*h+(-1.5-2*d)*m+(-.5+d)*p+1,v=(-1-f)*h+(1.5+f)*m+.5*p,y=f*h-f*m;for(let e=0;e!==o;++e)i[e]=g*a[l+e]+_*a[c+e]+v*a[s+e]+y*a[u+e];return i}},Uo=class extends Vo{constructor(e,t,n,r){super(e,t,n,r)}interpolate_(e,t,n,r){let i=this.resultBuffer,a=this.sampleValues,o=this.valueSize,s=e*o,c=s-o,l=(n-t)/(r-t),u=1-l;for(let e=0;e!==o;++e)i[e]=a[c+e]*u+a[s+e]*l;return i}},Wo=class extends Vo{constructor(e,t,n,r){super(e,t,n,r)}interpolate_(e){return this.copySampleValue_(e-1)}},Go=class extends Vo{interpolate_(e,t,n,r){let i=this.resultBuffer,a=this.sampleValues,o=this.valueSize,s=e*o,c=s-o,l=this.inTangents,u=this.outTangents;if(!l||!u){let e=(n-t)/(r-t),l=1-e;for(let t=0;t!==o;++t)i[t]=a[c+t]*l+a[s+t]*e;return i}let d=o*2,f=e-1;for(let p=0;p!==o;++p){let o=a[c+p],m=a[s+p],h=f*d+p*2,g=u[h],_=u[h+1],v=e*d+p*2,y=l[v],b=l[v+1],x=Jo(n,t,g,y,r);i[p]=Ko(x,o,_,b,m)}return i}};function Ko(e,t,n,r,i){let a=1-e;return a*a*a*t+3*a*a*e*n+3*a*e*e*r+e*e*e*i}function qo(e,t,n,r,i){let a=1-e;return 3*a*a*(n-t)+6*a*e*(r-n)+3*e*e*(i-r)}function Jo(e,t,n,r,i){let a=(e-t)/(i-t);for(let o=0;o<8;o++){let o=Ko(a,t,n,r,i)-e;if(Math.abs(o)<1e-10)break;let s=qo(a,t,n,r,i);if(Math.abs(s)<1e-10)break;a=Math.max(0,Math.min(1,a-o/s))}return a}var Yo=class{constructor(e,t,n,r){if(e===void 0)throw Error(`THREE.KeyframeTrack: track name is undefined`);if(t===void 0||t.length===0)throw Error(`THREE.KeyframeTrack: no keyframes in track named `+e);this.name=e,this.times=zo(t,this.TimeBufferType),this.values=zo(n,this.ValueBufferType),this.setInterpolation(r||this.DefaultInterpolation)}static toJSON(e){let t=e.constructor,n;if(t.toJSON!==this.toJSON)n=t.toJSON(e);else{n={name:e.name,times:zo(e.times,Array),values:zo(e.values,Array)};let t=e.getInterpolation();t!==e.DefaultInterpolation&&(n.interpolation=t),Bo(e.settings)&&(n.settings={inTangents:zo(e.settings.inTangents,Array),outTangents:zo(e.settings.outTangents,Array)})}return n.type=e.ValueTypeName,n}InterpolantFactoryMethodDiscrete(e){return new Wo(this.times,this.values,this.getValueSize(),e)}InterpolantFactoryMethodLinear(e){return new Uo(this.times,this.values,this.getValueSize(),e)}InterpolantFactoryMethodSmooth(e){return new Ho(this.times,this.values,this.getValueSize(),e)}InterpolantFactoryMethodBezier(e){let t=new Go(this.times,this.values,this.getValueSize(),e);return this.settings&&(t.inTangents=this.settings.inTangents,t.outTangents=this.settings.outTangents),t}setInterpolation(e){let t;switch(e){case Ne:t=this.InterpolantFactoryMethodDiscrete;break;case Pe:t=this.InterpolantFactoryMethodLinear;break;case F:t=this.InterpolantFactoryMethodSmooth;break;case Fe:t=this.InterpolantFactoryMethodBezier}if(t===void 0){let t=`unsupported interpolation for `+this.ValueTypeName+` keyframe track named `+this.name;if(this.createInterpolant===void 0){if(e!==this.DefaultInterpolation)this.setInterpolation(this.DefaultInterpolation);else throw Error(t)}return R(`KeyframeTrack:`,t),this}return this.createInterpolant=t,this}getInterpolation(){switch(this.createInterpolant){case this.InterpolantFactoryMethodDiscrete:return Ne;case this.InterpolantFactoryMethodLinear:return Pe;case this.InterpolantFactoryMethodSmooth:return F;case this.InterpolantFactoryMethodBezier:return Fe}}getValueSize(){return this.values.length/this.times.length}shift(e){if(e!==0){let t=this.times;for(let n=0,r=t.length;n!==r;++n)t[n]+=e;Bo(this.settings)&&(Xo(this.settings.inTangents,e),Xo(this.settings.outTangents,e))}return this}scale(e){if(e!==1){let t=this.times;for(let n=0,r=t.length;n!==r;++n)t[n]*=e;Bo(this.settings)&&(Zo(this.settings.inTangents,e),Zo(this.settings.outTangents,e))}return this}trim(e,t){let n=this.times,r=n.length,i=0,a=r-1;for(;i!==r&&n[i]<e;)++i;for(;a!==-1&&n[a]>t;)--a;if(++a,i!==0||a!==r){i>=a&&(a=Math.max(a,1),i=a-1);let e=this.getValueSize();this.times=n.slice(i,a),this.values=this.values.slice(i*e,a*e)}return this}validate(){let e=!0,t=this.getValueSize();t-Math.floor(t)!==0&&(z(`KeyframeTrack: Invalid value size in track.`,this),e=!1);let n=this.times,r=this.values,i=n.length;i===0&&(z(`KeyframeTrack: Track is empty.`,this),e=!1);let a=null;for(let t=0;t!==i;t++){let r=n[t];if(typeof r==`number`&&isNaN(r)){z(`KeyframeTrack: Time is not a valid number.`,this,t,r),e=!1;break}if(a!==null&&a>r){z(`KeyframeTrack: Out of order keys.`,this,t,r,a),e=!1;break}a=r}if(r!==void 0&&qe(r))for(let t=0,n=r.length;t!==n;++t){let n=r[t];if(isNaN(n)){z(`KeyframeTrack: Value is not a valid number.`,this,t,n),e=!1;break}}return e}optimize(){let e=this.times.slice(),t=this.values.slice(),n=this.getValueSize(),r=this.getInterpolation()===F,i=e.length-1,a=1;for(let o=1;o<i;++o){let i=!1,s=e[o];if(s!==e[o+1]&&(o!==1||s!==e[0])){if(r)i=!0;else{let e=o*n,r=e-n,a=e+n;for(let o=0;o!==n;++o){let n=t[e+o];if(n!==t[r+o]||n!==t[a+o]){i=!0;break}}}}if(i){if(o!==a){e[a]=e[o];let r=o*n,i=a*n;for(let e=0;e!==n;++e)t[i+e]=t[r+e]}++a}}if(i>0){e[a]=e[i];for(let e=i*n,r=a*n,o=0;o!==n;++o)t[r+o]=t[e+o];++a}return a===e.length?(this.times=e,this.values=t):(this.times=e.slice(0,a),this.values=t.slice(0,a*n)),this}clone(){let e=this.times.slice(),t=this.values.slice(),n=new this.constructor(this.name,e,t);return n.createInterpolant=this.createInterpolant,Bo(this.settings)&&(n.settings={inTangents:this.settings.inTangents.slice(),outTangents:this.settings.outTangents.slice()}),n}};function Xo(e,t){for(let n=0,r=e.length;n!==r;n+=2)e[n]+=t}function Zo(e,t){for(let n=0,r=e.length;n!==r;n+=2)e[n]*=t}Yo.prototype.ValueTypeName=``,Yo.prototype.TimeBufferType=Float32Array,Yo.prototype.ValueBufferType=Float32Array,Yo.prototype.DefaultInterpolation=Pe;var Qo=class extends Yo{constructor(e,t,n){super(e,t,n)}};Qo.prototype.ValueTypeName=`bool`,Qo.prototype.ValueBufferType=Array,Qo.prototype.DefaultInterpolation=Ne,Qo.prototype.InterpolantFactoryMethodLinear=void 0,Qo.prototype.InterpolantFactoryMethodSmooth=void 0;var $o=class extends Yo{constructor(e,t,n,r){super(e,t,n,r)}};$o.prototype.ValueTypeName=`color`;var es=class extends Yo{constructor(e,t,n,r){super(e,t,n,r)}};es.prototype.ValueTypeName=`number`;var ts=class extends Vo{constructor(e,t,n,r){super(e,t,n,r)}interpolate_(e,t,n,r){let i=this.resultBuffer,a=this.sampleValues,o=this.valueSize,s=(n-t)/(r-t),c=e*o;for(let e=c+o;c!==e;c+=4)jt.slerpFlat(i,0,a,c-o,a,c,s);return i}},ns=class extends Yo{constructor(e,t,n,r){super(e,t,n,r)}InterpolantFactoryMethodLinear(e){return new ts(this.times,this.values,this.getValueSize(),e)}};ns.prototype.ValueTypeName=`quaternion`,ns.prototype.InterpolantFactoryMethodSmooth=void 0;var rs=class extends Yo{constructor(e,t,n){super(e,t,n)}};rs.prototype.ValueTypeName=`string`,rs.prototype.ValueBufferType=Array,rs.prototype.DefaultInterpolation=Ne,rs.prototype.InterpolantFactoryMethodLinear=void 0,rs.prototype.InterpolantFactoryMethodSmooth=void 0;var is=class extends Yo{constructor(e,t,n,r){super(e,t,n,r)}};is.prototype.ValueTypeName=`vector`;var as=class extends On{static registerNode(e){this.prototype._lightNode=e}constructor(e,t=1){super(),this.isLight=!0,this.type=`Light`,this.color=new W(e),this.intensity=t}copy(e,t){return super.copy(e,t),this.color.copy(e.color),this.intensity=e.intensity,this}toJSON(e){let t=super.toJSON(e);return t.object.color=this.color.getHex(),t.object.intensity=this.intensity,t}},os=class extends as{constructor(e,t,n){super(e,n),this.isHemisphereLight=!0,this.type=`HemisphereLight`,this.position.copy(On.DEFAULT_UP),this.updateMatrix(),this.groundColor=new W(t)}copy(e,t){return super.copy(e,t),this.groundColor.copy(e.groundColor),this}toJSON(e){let t=super.toJSON(e);return t.object.groundColor=this.groundColor.getHex(),t}},ss=new en,cs=new V,ls=new V,us=class{constructor(e){this.camera=e,this.intensity=1,this.bias=0,this.biasNode=null,this.normalBias=0,this.radius=1,this.blurSamples=8,this.mapSize=new B(512,512),this.mapType=l,this.map=null,this.mapPass=null,this.matrix=new en,this.autoUpdate=!0,this.needsUpdate=!1,this._frustum=new Ii,this._frameExtents=new B(1,1),this._viewportCount=1,this._viewports=[new Yt(0,0,1,1)]}getViewportCount(){return this._viewportCount}getCamera(){return this.camera}getFrustum(){return this._frustum}updateMatrices(e){let t=this.camera;cs.setFromMatrixPosition(e.matrixWorld),t.position.copy(cs),ls.setFromMatrixPosition(e.target.matrixWorld),t.lookAt(ls),t.updateMatrixWorld(),this._updateMatrix(t,this.matrix,this._frustum)}_updateMatrix(e,t,n,r){ss.multiplyMatrices(e.projectionMatrix,e.matrixWorldInverse),n.setFromProjectionMatrix(ss,e.coordinateSystem,e.reversedDepth);let i=this._frameExtents,a=r?r.z/i.x:1,o=r?r.w/i.y:1,s=r?r.x/i.x:0,c=r?r.y/i.y:0;e.coordinateSystem===2001||e.reversedDepth?t.set(.5*a,0,0,.5*a+s,0,.5*o,0,.5*o+c,0,0,1,0,0,0,0,1):t.set(.5*a,0,0,.5*a+s,0,.5*o,0,.5*o+c,0,0,.5,.5,0,0,0,1),t.multiply(ss)}getViewport(e){return this._viewports[e]}getFrameExtents(){return this._frameExtents}dispose(){this.map&&this.map.dispose(),this.mapPass&&this.mapPass.dispose()}copy(e){return this.camera=e.camera.clone(),this.intensity=e.intensity,this.bias=e.bias,this.radius=e.radius,this.autoUpdate=e.autoUpdate,this.needsUpdate=e.needsUpdate,this.normalBias=e.normalBias,this.blurSamples=e.blurSamples,this.mapSize.copy(e.mapSize),this.mapType=e.mapType,this.biasNode=e.biasNode,this}clone(){return new this.constructor().copy(this)}toJSON(){let e={};return e.intensity=this.intensity,e.bias=this.bias,e.normalBias=this.normalBias,e.radius=this.radius,e.blurSamples=this.blurSamples,e.mapSize=this.mapSize.toArray(),e.mapType=this.mapType,e.camera=this.camera.toJSON(!1).object,delete e.camera.matrix,e}},ds=new V,fs=new jt,ps=new V,ms=class extends On{constructor(){super(),this.isCamera=!0,this.type=`Camera`,this.matrixWorldInverse=new en,this.projectionMatrix=new en,this.projectionMatrixInverse=new en,this.coordinateSystem=Ge,this._reversedDepth=!1}get reversedDepth(){return this._reversedDepth}copy(e,t){return super.copy(e,t),this.matrixWorldInverse.copy(e.matrixWorldInverse),this.projectionMatrix.copy(e.projectionMatrix),this.projectionMatrixInverse.copy(e.projectionMatrixInverse),this.coordinateSystem=e.coordinateSystem,this}getWorldDirection(e){return super.getWorldDirection(e).negate()}updateMatrixWorld(e){super.updateMatrixWorld(e),this.matrixWorld.decompose(ds,fs,ps),ps.x===1&&ps.y===1&&ps.z===1?this.matrixWorldInverse.copy(this.matrixWorld).invert():this.matrixWorldInverse.compose(ds,fs,ps.set(1,1,1)).invert()}updateWorldMatrix(e,t,n=!1){super.updateWorldMatrix(e,t,n),this.matrixWorld.decompose(ds,fs,ps),ps.x===1&&ps.y===1&&ps.z===1?this.matrixWorldInverse.copy(this.matrixWorld).invert():this.matrixWorldInverse.compose(ds,fs,ps.set(1,1,1)).invert()}clone(){return new this.constructor().copy(this)}},hs=new V,gs=new B,_s=new B,vs=class extends ms{constructor(e=50,t=1,n=.1,r=2e3){super(),this.isPerspectiveCamera=!0,this.type=`PerspectiveCamera`,this.fov=e,this.zoom=1,this.near=n,this.far=r,this.focus=10,this.aspect=t,this.view=null,this.filmGauge=35,this.filmOffset=0,this.updateProjectionMatrix()}copy(e,t){return super.copy(e,t),this.fov=e.fov,this.zoom=e.zoom,this.near=e.near,this.far=e.far,this.focus=e.focus,this.aspect=e.aspect,this.view=e.view===null?null:Object.assign({},e.view),this.filmGauge=e.filmGauge,this.filmOffset=e.filmOffset,this}setFocalLength(e){let t=.5*this.getFilmHeight()/e;this.fov=ot*2*Math.atan(t),this.updateProjectionMatrix()}getFocalLength(){let e=Math.tan(at*.5*this.fov);return .5*this.getFilmHeight()/e}getEffectiveFOV(){return ot*2*Math.atan(Math.tan(at*.5*this.fov)/this.zoom)}getFilmWidth(){return this.filmGauge*Math.min(this.aspect,1)}getFilmHeight(){return this.filmGauge/Math.max(this.aspect,1)}getViewBounds(e,t,n){hs.set(-1,-1,.5).applyMatrix4(this.projectionMatrixInverse),t.set(hs.x,hs.y).multiplyScalar(-e/hs.z),hs.set(1,1,.5).applyMatrix4(this.projectionMatrixInverse),n.set(hs.x,hs.y).multiplyScalar(-e/hs.z)}getViewSize(e,t){return this.getViewBounds(e,gs,_s),t.subVectors(_s,gs)}setViewOffset(e,t,n,r,i,a){this.aspect=e/t,this.view===null&&(this.view={enabled:!0,fullWidth:1,fullHeight:1,offsetX:0,offsetY:0,width:1,height:1}),this.view.enabled=!0,this.view.fullWidth=e,this.view.fullHeight=t,this.view.offsetX=n,this.view.offsetY=r,this.view.width=i,this.view.height=a,this.updateProjectionMatrix()}clearViewOffset(){this.view!==null&&(this.view.enabled=!1),this.updateProjectionMatrix()}updateProjectionMatrix(){let e=this.near,t=e*Math.tan(at*.5*this.fov)/this.zoom,n=2*t,r=this.aspect*n,i=-.5*r,a=this.view;if(this.view!==null&&this.view.enabled){let e=a.fullWidth,o=a.fullHeight;i+=a.offsetX*r/e,t-=a.offsetY*n/o,r*=a.width/e,n*=a.height/o}let o=this.filmOffset;o!==0&&(i+=e*o/this.getFilmWidth()),this.projectionMatrix.makePerspective(i,i+r,t,t-n,e,this.far,this.coordinateSystem,this.reversedDepth),this.projectionMatrixInverse.copy(this.projectionMatrix).invert()}toJSON(e){let t=super.toJSON(e);return t.object.fov=this.fov,t.object.zoom=this.zoom,t.object.near=this.near,t.object.far=this.far,t.object.focus=this.focus,t.object.aspect=this.aspect,this.view!==null&&(t.object.view=Object.assign({},this.view)),t.object.filmGauge=this.filmGauge,t.object.filmOffset=this.filmOffset,t}},ys=class extends ms{constructor(e=-1,t=1,n=1,r=-1,i=.1,a=2e3){super(),this.isOrthographicCamera=!0,this.type=`OrthographicCamera`,this.zoom=1,this.view=null,this.left=e,this.right=t,this.top=n,this.bottom=r,this.near=i,this.far=a,this.updateProjectionMatrix()}copy(e,t){return super.copy(e,t),this.left=e.left,this.right=e.right,this.top=e.top,this.bottom=e.bottom,this.near=e.near,this.far=e.far,this.zoom=e.zoom,this.view=e.view===null?null:Object.assign({},e.view),this}setViewOffset(e,t,n,r,i,a){this.view===null&&(this.view={enabled:!0,fullWidth:1,fullHeight:1,offsetX:0,offsetY:0,width:1,height:1}),this.view.enabled=!0,this.view.fullWidth=e,this.view.fullHeight=t,this.view.offsetX=n,this.view.offsetY=r,this.view.width=i,this.view.height=a,this.updateProjectionMatrix()}clearViewOffset(){this.view!==null&&(this.view.enabled=!1),this.updateProjectionMatrix()}updateProjectionMatrix(){let e=(this.right-this.left)/(2*this.zoom),t=(this.top-this.bottom)/(2*this.zoom),n=(this.right+this.left)/2,r=(this.top+this.bottom)/2,i=n-e,a=n+e,o=r+t,s=r-t;if(this.view!==null&&this.view.enabled){let e=(this.right-this.left)/this.view.fullWidth/this.zoom,t=(this.top-this.bottom)/this.view.fullHeight/this.zoom;i+=e*this.view.offsetX,a=i+e*this.view.width,o-=t*this.view.offsetY,s=o-t*this.view.height}this.projectionMatrix.makeOrthographic(i,a,o,s,this.near,this.far,this.coordinateSystem,this.reversedDepth),this.projectionMatrixInverse.copy(this.projectionMatrix).invert()}toJSON(e){let t=super.toJSON(e);return t.object.zoom=this.zoom,t.object.left=this.left,t.object.right=this.right,t.object.top=this.top,t.object.bottom=this.bottom,t.object.near=this.near,t.object.far=this.far,this.view!==null&&(t.object.view=Object.assign({},this.view)),t}},bs=class extends us{constructor(){super(new ys(-5,5,5,-5,.5,500)),this.isDirectionalLightShadow=!0}},xs=class extends as{constructor(e,t){super(e,t),this.isDirectionalLight=!0,this.type=`DirectionalLight`,this.position.copy(On.DEFAULT_UP),this.updateMatrix(),this.target=new On,this.shadow=new bs}dispose(){super.dispose(),this.shadow.dispose()}copy(e){return super.copy(e),this.target=e.target.clone(),this.shadow=e.shadow.clone(),this}toJSON(e){let t=super.toJSON(e);return t.object.shadow=this.shadow.toJSON(),t.object.target=this.target.uuid,t}},Ss=-90,Cs=1,ws=class extends On{constructor(e,t,n){super(),this.type=`CubeCamera`,this.renderTarget=n,this.coordinateSystem=null,this.activeMipmapLevel=0;let r=new vs(Ss,Cs,e,t);r.layers=this.layers,this.add(r);let i=new vs(Ss,Cs,e,t);i.layers=this.layers,this.add(i);let a=new vs(Ss,Cs,e,t);a.layers=this.layers,this.add(a);let o=new vs(Ss,Cs,e,t);o.layers=this.layers,this.add(o);let s=new vs(Ss,Cs,e,t);s.layers=this.layers,this.add(s);let c=new vs(Ss,Cs,e,t);c.layers=this.layers,this.add(c)}updateCoordinateSystem(){let e=this.coordinateSystem,t=this.children.concat(),[n,r,i,a,o,s]=t;for(let e of t)this.remove(e);if(e===2e3)n.up.set(0,1,0),n.lookAt(1,0,0),r.up.set(0,1,0),r.lookAt(-1,0,0),i.up.set(0,0,-1),i.lookAt(0,1,0),a.up.set(0,0,1),a.lookAt(0,-1,0),o.up.set(0,1,0),o.lookAt(0,0,1),s.up.set(0,1,0),s.lookAt(0,0,-1);else if(e===2001)n.up.set(0,-1,0),n.lookAt(-1,0,0),r.up.set(0,-1,0),r.lookAt(1,0,0),i.up.set(0,0,1),i.lookAt(0,1,0),a.up.set(0,0,-1),a.lookAt(0,-1,0),o.up.set(0,-1,0),o.lookAt(0,0,1),s.up.set(0,-1,0),s.lookAt(0,0,-1);else throw Error(`THREE.CubeCamera.updateCoordinateSystem(): Invalid coordinate system: `+e);for(let e of t)this.add(e),e.updateMatrixWorld()}update(e,t){this.parent===null&&this.updateMatrixWorld();let{renderTarget:n,activeMipmapLevel:r}=this;this.coordinateSystem!==e.coordinateSystem&&(this.coordinateSystem=e.coordinateSystem,this.updateCoordinateSystem());let[i,a,o,s,c,l]=this.children,u=e.getRenderTarget(),d=e.getActiveCubeFace(),f=e.getActiveMipmapLevel(),p=e.xr.enabled;e.xr.enabled=!1;let m=n.texture.mipmapsAutoUpdate;n.texture.mipmapsAutoUpdate=!1;let h=!1;h=e.isWebGLRenderer===!0?e.state.buffers.depth.getReversed():e.reversedDepthBuffer,e.setRenderTarget(n,0,r),h&&e.autoClear===!1&&e.clearDepth(),e.render(t,i),e.setRenderTarget(n,1,r),h&&e.autoClear===!1&&e.clearDepth(),e.render(t,a),e.setRenderTarget(n,2,r),h&&e.autoClear===!1&&e.clearDepth(),e.render(t,o),e.setRenderTarget(n,3,r),h&&e.autoClear===!1&&e.clearDepth(),e.render(t,s),e.setRenderTarget(n,4,r),h&&e.autoClear===!1&&e.clearDepth(),e.render(t,c),n.texture.mipmapsAutoUpdate=m,e.setRenderTarget(n,5,r),h&&e.autoClear===!1&&e.clearDepth(),e.render(t,l),e.setRenderTarget(u,d,f),e.xr.enabled=p,n.texture.needsPMREMUpdate=!0}},Ts=class extends vs{constructor(e=[]){super(),this.isArrayCamera=!0,this.isMultiViewCamera=!1,this.cameras=e,this.perCameraFrustumCulled=!1}},Es=class{constructor(){this._previousTime=0,this._currentTime=0,this._startTime=performance.now(),this._delta=0,this._elapsed=0,this._timescale=1,this._document=null,this._pageVisibilityHandler=null}connect(e){this._document=e,e.hidden!==void 0&&(this._pageVisibilityHandler=Ds.bind(this),e.addEventListener(`visibilitychange`,this._pageVisibilityHandler,!1))}disconnect(){this._pageVisibilityHandler!==null&&(this._document.removeEventListener(`visibilitychange`,this._pageVisibilityHandler),this._pageVisibilityHandler=null),this._document=null}getDelta(){return this._delta/1e3}getElapsed(){return this._elapsed/1e3}getTimescale(){return this._timescale}setTimescale(e){return this._timescale=e,this}reset(){return this._currentTime=performance.now()-this._startTime,this}dispose(){this.disconnect()}update(e){return this._pageVisibilityHandler!==null&&this._document.hidden===!0?this._delta=0:(this._previousTime=this._currentTime,this._currentTime=(e===void 0?performance.now():e)-this._startTime,this._delta=(this._currentTime-this._previousTime)*this._timescale,this._elapsed+=this._delta),this}};function Ds(){this._document.hidden===!1&&this.reset()}var Os=`\\[\\]\\.:\\/`,ks=RegExp(`[\\[\\]\\.:\\/]`,`g`),As=`[^\\[\\]\\.:\\/]`,js=`[^`+Os.replace(`\\.`,``)+`]`,Ms=`((?:WC+[\\/:])*)`.replace(`WC`,As),Ns=`(WCOD+)?`.replace(`WCOD`,js),Ps=`(?:\\.(WC+)(?:\\[(.+)\\])?)?`.replace(`WC`,As),Fs=`\\.(WC+)(?:\\[(.+)\\])?`.replace(`WC`,As),Is=RegExp(`^`+Ms+Ns+Ps+Fs+`$`),Ls=[`material`,`materials`,`bones`,`map`],Rs=class{constructor(e,t,n){let r=n||zs.parseTrackName(t);this._targetGroup=e,this._bindings=e.subscribe_(t,r)}getValue(e,t){this.bind();let n=this._targetGroup.nCachedObjects_,r=this._bindings[n];r!==void 0&&r.getValue(e,t)}setValue(e,t){let n=this._bindings;for(let r=this._targetGroup.nCachedObjects_,i=n.length;r!==i;++r)n[r].setValue(e,t)}bind(){let e=this._bindings;for(let t=this._targetGroup.nCachedObjects_,n=e.length;t!==n;++t)e[t].bind()}unbind(){let e=this._bindings;for(let t=this._targetGroup.nCachedObjects_,n=e.length;t!==n;++t)e[t].unbind()}},zs=class e{constructor(t,n,r){this.path=n,this.parsedPath=r||e.parseTrackName(n),this.node=e.findNode(t,this.parsedPath.nodeName),this.rootNode=t,this.getValue=this._getValue_unbound,this.setValue=this._setValue_unbound}static create(t,n,r){return t&&t.isAnimationObjectGroup?new e.Composite(t,n,r):new e(t,n,r)}static sanitizeNodeName(e){return e.replace(/\s/g,`_`).replace(ks,``)}static parseTrackName(e){let t=Is.exec(e);if(t===null)throw Error(`THREE.PropertyBinding: Cannot parse trackName: `+e);let n={nodeName:t[2],objectName:t[3],objectIndex:t[4],propertyName:t[5],propertyIndex:t[6]},r=n.nodeName&&n.nodeName.lastIndexOf(`.`);if(r!==void 0&&r!==-1){let e=n.nodeName.substring(r+1);Ls.indexOf(e)!==-1&&(n.nodeName=n.nodeName.substring(0,r),n.objectName=e)}if(n.propertyName===null||n.propertyName.length===0)throw Error(`THREE.PropertyBinding: can not parse propertyName from trackName: `+e);return n}static findNode(e,t){if(t===void 0||t===``||t===`.`||t===-1||t===e.name||t===e.uuid)return e;if(e.skeleton){let n=e.skeleton.getBoneByName(t);if(n!==void 0)return n}if(e.children){let n=function(e){for(let r=0;r<e.length;r++){let i=e[r];if(i.name===t||i.uuid===t)return i;let a=n(i.children);if(a)return a}return null},r=n(e.children);if(r)return r}return null}_getValue_unavailable(){}_setValue_unavailable(){}_getValue_direct(e,t){e[t]=this.targetObject[this.propertyName]}_getValue_array(e,t){let n=this.resolvedProperty;for(let r=0,i=n.length;r!==i;++r)e[t++]=n[r]}_getValue_arrayElement(e,t){e[t]=this.resolvedProperty[this.propertyIndex]}_getValue_toArray(e,t){this.resolvedProperty.toArray(e,t)}_setValue_direct(e,t){this.targetObject[this.propertyName]=e[t]}_setValue_direct_setNeedsUpdate(e,t){this.targetObject[this.propertyName]=e[t],this.targetObject.needsUpdate=!0}_setValue_direct_setMatrixWorldNeedsUpdate(e,t){this.targetObject[this.propertyName]=e[t],this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_array(e,t){let n=this.resolvedProperty;for(let r=0,i=n.length;r!==i;++r)n[r]=e[t++]}_setValue_array_setNeedsUpdate(e,t){let n=this.resolvedProperty;for(let r=0,i=n.length;r!==i;++r)n[r]=e[t++];this.targetObject.needsUpdate=!0}_setValue_array_setMatrixWorldNeedsUpdate(e,t){let n=this.resolvedProperty;for(let r=0,i=n.length;r!==i;++r)n[r]=e[t++];this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_arrayElement(e,t){this.resolvedProperty[this.propertyIndex]=e[t]}_setValue_arrayElement_setNeedsUpdate(e,t){this.resolvedProperty[this.propertyIndex]=e[t],this.targetObject.needsUpdate=!0}_setValue_arrayElement_setMatrixWorldNeedsUpdate(e,t){this.resolvedProperty[this.propertyIndex]=e[t],this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_fromArray(e,t){this.resolvedProperty.fromArray(e,t)}_setValue_fromArray_setNeedsUpdate(e,t){this.resolvedProperty.fromArray(e,t),this.targetObject.needsUpdate=!0}_setValue_fromArray_setMatrixWorldNeedsUpdate(e,t){this.resolvedProperty.fromArray(e,t),this.targetObject.matrixWorldNeedsUpdate=!0}_getValue_unbound(e,t){this.bind(),this.getValue(e,t)}_setValue_unbound(e,t){this.bind(),this.setValue(e,t)}bind(){let t=this.node,n=this.parsedPath,r=n.objectName,i=n.propertyName,a=n.propertyIndex;if(t||(t=e.findNode(this.rootNode,n.nodeName),this.node=t),this.getValue=this._getValue_unavailable,this.setValue=this._setValue_unavailable,!t){R(`PropertyBinding: No target node found for track: `+this.path+`.`);return}if(r){let e=n.objectIndex;switch(r){case`materials`:if(!t.material){z(`PropertyBinding: Can not bind to material as node does not have a material.`,this);return}if(!t.material.materials){z(`PropertyBinding: Can not bind to material.materials as node.material does not have a materials array.`,this);return}t=t.material.materials;break;case`bones`:if(!t.skeleton){z(`PropertyBinding: Can not bind to bones as node does not have a skeleton.`,this);return}t=t.skeleton.bones;for(let n=0;n<t.length;n++)if(t[n].name===e){e=n;break}break;case`map`:if(`map`in t){t=t.map;break}if(!t.material){z(`PropertyBinding: Can not bind to material as node does not have a material.`,this);return}if(!t.material.map){z(`PropertyBinding: Can not bind to material.map as node.material does not have a map.`,this);return}t=t.material.map;break;default:if(t[r]===void 0){z(`PropertyBinding: Can not bind to objectName of node undefined.`,this);return}t=t[r]}if(e!==void 0){if(t[e]===void 0){z(`PropertyBinding: Trying to bind to objectIndex of objectName, but is undefined.`,this,t);return}t=t[e]}}let o=t[i];if(o===void 0){z(`PropertyBinding: Trying to update property for track: `+n.nodeName+`.`+i+` but it wasn't found.`,t);return}let s=this.Versioning.None;this.targetObject=t,t.isMaterial===!0?s=this.Versioning.NeedsUpdate:t.isObject3D===!0&&(s=this.Versioning.MatrixWorldNeedsUpdate);let c=this.BindingType.Direct;if(a!==void 0){if(i===`morphTargetInfluences`){if(!t.geometry){z(`PropertyBinding: Can not bind to morphTargetInfluences because node does not have a geometry.`,this);return}if(!t.geometry.morphAttributes){z(`PropertyBinding: Can not bind to morphTargetInfluences because node does not have a geometry.morphAttributes.`,this);return}t.morphTargetDictionary[a]!==void 0&&(a=t.morphTargetDictionary[a])}c=this.BindingType.ArrayElement,this.resolvedProperty=o,this.propertyIndex=a}else o.fromArray!==void 0&&o.toArray!==void 0?(c=this.BindingType.HasFromToArray,this.resolvedProperty=o):Array.isArray(o)?(c=this.BindingType.EntireArray,this.resolvedProperty=o):this.propertyName=i;this.getValue=this.GetterByBindingType[c],this.setValue=this.SetterByBindingTypeAndVersioning[c][s]}unbind(){this.node=null,this.getValue=this._getValue_unbound,this.setValue=this._setValue_unbound}};zs.Composite=Rs,zs.prototype.BindingType={Direct:0,EntireArray:1,ArrayElement:2,HasFromToArray:3},zs.prototype.Versioning={None:0,NeedsUpdate:1,MatrixWorldNeedsUpdate:2},zs.prototype.GetterByBindingType=[zs.prototype._getValue_direct,zs.prototype._getValue_array,zs.prototype._getValue_arrayElement,zs.prototype._getValue_toArray],zs.prototype.SetterByBindingTypeAndVersioning=[[zs.prototype._setValue_direct,zs.prototype._setValue_direct_setNeedsUpdate,zs.prototype._setValue_direct_setMatrixWorldNeedsUpdate],[zs.prototype._setValue_array,zs.prototype._setValue_array_setNeedsUpdate,zs.prototype._setValue_array_setMatrixWorldNeedsUpdate],[zs.prototype._setValue_arrayElement,zs.prototype._setValue_arrayElement_setNeedsUpdate,zs.prototype._setValue_arrayElement_setMatrixWorldNeedsUpdate],[zs.prototype._setValue_fromArray,zs.prototype._setValue_fromArray_setNeedsUpdate,zs.prototype._setValue_fromArray_setMatrixWorldNeedsUpdate]],class{static{this.prototype.isMatrix2=!0}constructor(e,t,n,r){this.elements=[1,0,0,1],e!==void 0&&this.set(e,t,n,r)}identity(){return this.set(1,0,0,1),this}fromArray(e,t=0){for(let n=0;n<4;n++)this.elements[n]=e[n+t];return this}set(e,t,n,r){let i=this.elements;return i[0]=e,i[2]=t,i[1]=n,i[3]=r,this}};function Bs(e,t,n,r){let i=Vs(r);switch(n){case S:return e*t;case D:case O:return e*t/i.components*i.byteLength;case k:case A:return e*t*2/i.components*i.byteLength;case C:return e*t*3/i.components*i.byteLength;case w:case ee:return e*t*4/i.components*i.byteLength;case j:case te:return Math.floor((e+3)/4)*Math.floor((t+3)/4)*8;case M:case ne:return Math.floor((e+3)/4)*Math.floor((t+3)/4)*16;case re:case ae:return Math.max(e,16)*Math.max(t,8)/4;case N:case ie:return Math.max(e,8)*Math.max(t,8)/2;case oe:case se:case le:case P:return Math.floor((e+3)/4)*Math.floor((t+3)/4)*8;case ce:case ue:case de:case fe:return Math.floor((e+3)/4)*Math.floor((t+3)/4)*16;case pe:return Math.floor((e+4)/5)*Math.floor((t+3)/4)*16;case me:return Math.floor((e+4)/5)*Math.floor((t+4)/5)*16;case he:return Math.floor((e+5)/6)*Math.floor((t+4)/5)*16;case ge:return Math.floor((e+5)/6)*Math.floor((t+5)/6)*16;case _e:return Math.floor((e+7)/8)*Math.floor((t+4)/5)*16;case ve:return Math.floor((e+7)/8)*Math.floor((t+5)/6)*16;case ye:return Math.floor((e+7)/8)*Math.floor((t+7)/8)*16;case be:return Math.floor((e+9)/10)*Math.floor((t+4)/5)*16;case xe:return Math.floor((e+9)/10)*Math.floor((t+5)/6)*16;case Se:return Math.floor((e+9)/10)*Math.floor((t+7)/8)*16;case Ce:return Math.floor((e+9)/10)*Math.floor((t+9)/10)*16;case we:return Math.floor((e+11)/12)*Math.floor((t+9)/10)*16;case Te:return Math.floor((e+11)/12)*Math.floor((t+11)/12)*16;case Ee:case De:case Oe:return Math.ceil(e/4)*Math.ceil(t/4)*16;case ke:case Ae:return Math.ceil(e/4)*Math.ceil(t/4)*8;case je:case Me:return Math.ceil(e/4)*Math.ceil(t/4)*16}throw Error(`Unable to determine texture byte length for ${n} format.`)}function Vs(e){switch(e){case l:case u:return{byteLength:1,components:1};case f:case d:case g:return{byteLength:2,components:1};case _:case v:return{byteLength:2,components:4};case m:case p:case h:return{byteLength:4,components:1};case b:case x:return{byteLength:4,components:3}}throw Error(`THREE.TextureUtils: Unknown texture type ${e}.`)}typeof __THREE_DEVTOOLS__<`u`&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent(`register`,{detail:{revision:`187`}})),typeof window<`u`&&(window.__THREE__?R(`WARNING: Multiple instances of Three.js being imported.`):window.__THREE__=`187`);function Hs(){let e=null,t=!1,n=null,r=null;function i(t,a){r=e.requestAnimationFrame(i),n(t,a)}return{start:function(){t!==!0&&n!==null&&e!==null&&(r=e.requestAnimationFrame(i),t=!0)},stop:function(){e!==null&&e.cancelAnimationFrame(r),t=!1},setAnimationLoop:function(e){n=e},setContext:function(t){e=t}}}function Us(e){let t=new WeakMap;function n(t,n){let r=t.array,i=t.usage,a=r.byteLength,o=e.createBuffer();e.bindBuffer(n,o),e.bufferData(n,r,i),t.onUploadCallback();let s;if(r instanceof Float32Array)s=e.FLOAT;else if(typeof Float16Array<`u`&&r instanceof Float16Array)s=e.HALF_FLOAT;else if(r instanceof Uint16Array)s=t.isFloat16BufferAttribute?e.HALF_FLOAT:e.UNSIGNED_SHORT;else if(r instanceof Int16Array)s=e.SHORT;else if(r instanceof Uint32Array)s=e.UNSIGNED_INT;else if(r instanceof Int32Array)s=e.INT;else if(r instanceof Int8Array)s=e.BYTE;else if(r instanceof Uint8Array)s=e.UNSIGNED_BYTE;else if(r instanceof Uint8ClampedArray)s=e.UNSIGNED_BYTE;else throw Error(`THREE.WebGLAttributes: Unsupported buffer data format: `+r);return{buffer:o,type:s,bytesPerElement:r.BYTES_PER_ELEMENT,version:t.version,size:a}}function r(t,n,r){let i=n.array,a=n.updateRanges;if(e.bindBuffer(r,t),a.length===0)e.bufferSubData(r,0,i);else{a.sort((e,t)=>e.start-t.start);let t=0;for(let e=1;e<a.length;e++){let n=a[t],r=a[e];r.start<=n.start+n.count+1?n.count=Math.max(n.count,r.start+r.count-n.start):(++t,a[t]=r)}a.length=t+1;for(let t=0,n=a.length;t<n;t++){let n=a[t];e.bufferSubData(r,n.start*i.BYTES_PER_ELEMENT,i,n.start,n.count)}n.clearUpdateRanges()}n.onUploadCallback()}function i(e){return e.isInterleavedBufferAttribute&&(e=e.data),t.get(e)}function a(n){n.isInterleavedBufferAttribute&&(n=n.data);let r=t.get(n);r&&(e.deleteBuffer(r.buffer),t.delete(n))}function o(e,i){if(e.isInterleavedBufferAttribute&&(e=e.data),e.isGLBufferAttribute){let n=t.get(e);(!n||n.version<e.version)&&t.set(e,{buffer:e.buffer,type:e.type,bytesPerElement:e.elementSize,version:e.version});return}let a=t.get(e);if(a===void 0)t.set(e,n(e,i));else if(a.version<e.version){if(a.size!==e.array.byteLength)throw Error(`THREE.WebGLAttributes: The size of the buffer attribute's array buffer does not match the original size. Resizing buffer attributes is not supported.`);r(a.buffer,e,i),a.version=e.version}}return{get:i,remove:a,update:o}}var Ws={alphahash_fragment:`#ifdef USE_ALPHAHASH
	if ( diffuseColor.a < getAlphaHashThreshold( vPosition ) ) discard;
#endif`,alphahash_pars_fragment:`#ifdef USE_ALPHAHASH
	const float ALPHA_HASH_SCALE = 0.05;
	float hash2D( vec2 value ) {
		return fract( 1.0e4 * sin( 17.0 * value.x + 0.1 * value.y ) * ( 0.1 + abs( sin( 13.0 * value.y + value.x ) ) ) );
	}
	float hash3D( vec3 value ) {
		return hash2D( vec2( hash2D( value.xy ), value.z ) );
	}
	float getAlphaHashThreshold( vec3 position ) {
		float maxDeriv = max(
			length( dFdx( position.xyz ) ),
			length( dFdy( position.xyz ) )
		);
		float pixScale = 1.0 / ( ALPHA_HASH_SCALE * maxDeriv );
		vec2 pixScales = vec2(
			exp2( floor( log2( pixScale ) ) ),
			exp2( ceil( log2( pixScale ) ) )
		);
		vec2 alpha = vec2(
			hash3D( floor( pixScales.x * position.xyz ) ),
			hash3D( floor( pixScales.y * position.xyz ) )
		);
		float lerpFactor = fract( log2( pixScale ) );
		float x = ( 1.0 - lerpFactor ) * alpha.x + lerpFactor * alpha.y;
		float a = min( lerpFactor, 1.0 - lerpFactor );
		vec3 cases = vec3(
			x * x / ( 2.0 * a * ( 1.0 - a ) ),
			( x - 0.5 * a ) / ( 1.0 - a ),
			1.0 - ( ( 1.0 - x ) * ( 1.0 - x ) / ( 2.0 * a * ( 1.0 - a ) ) )
		);
		float threshold = ( x < ( 1.0 - a ) )
			? ( ( x < a ) ? cases.x : cases.y )
			: cases.z;
		return clamp( threshold , 1.0e-6, 1.0 );
	}
#endif`,alphamap_fragment:`#ifdef USE_ALPHAMAP
	diffuseColor.a *= texture2D( alphaMap, vAlphaMapUv ).g;
#endif`,alphamap_pars_fragment:`#ifdef USE_ALPHAMAP
	uniform sampler2D alphaMap;
#endif`,alphatest_fragment:`#ifdef USE_ALPHATEST
	#ifdef ALPHA_TO_COVERAGE
	diffuseColor.a = smoothstep( alphaTest, alphaTest + fwidth( diffuseColor.a ), diffuseColor.a );
	if ( diffuseColor.a == 0.0 ) discard;
	#else
	if ( diffuseColor.a < alphaTest ) discard;
	#endif
#endif`,alphatest_pars_fragment:`#ifdef USE_ALPHATEST
	uniform float alphaTest;
#endif`,aomap_fragment:`#ifdef USE_AOMAP
	float ambientOcclusion = ( texture2D( aoMap, vAoMapUv ).r - 1.0 ) * aoMapIntensity + 1.0;
	reflectedLight.indirectDiffuse *= ambientOcclusion;
	#if defined( USE_CLEARCOAT ) 
		clearcoatSpecularIndirect *= ambientOcclusion;
	#endif
	#if defined( USE_SHEEN ) 
		sheenSpecularIndirect *= ambientOcclusion;
	#endif
	#if defined( USE_ENVMAP ) && defined( STANDARD )
		float dotNV = saturate( dot( geometryNormal, geometryViewDir ) );
		reflectedLight.indirectSpecular *= computeSpecularOcclusion( dotNV, ambientOcclusion, material.roughness );
	#endif
#endif`,aomap_pars_fragment:`#ifdef USE_AOMAP
	uniform sampler2D aoMap;
	uniform float aoMapIntensity;
#endif`,batching_pars_vertex:`#ifdef USE_BATCHING
	#if ! defined( GL_ANGLE_multi_draw )
	#define gl_DrawID _gl_DrawID
	uniform int _gl_DrawID;
	#endif
	uniform highp sampler2D batchingTexture;
	uniform highp usampler2D batchingIdTexture;
	mat4 getBatchingMatrix( const in float i ) {
		int size = textureSize( batchingTexture, 0 ).x;
		int j = int( i ) * 4;
		int x = j % size;
		int y = j / size;
		vec4 v1 = texelFetch( batchingTexture, ivec2( x, y ), 0 );
		vec4 v2 = texelFetch( batchingTexture, ivec2( x + 1, y ), 0 );
		vec4 v3 = texelFetch( batchingTexture, ivec2( x + 2, y ), 0 );
		vec4 v4 = texelFetch( batchingTexture, ivec2( x + 3, y ), 0 );
		return mat4( v1, v2, v3, v4 );
	}
	float getIndirectIndex( const in int i ) {
		int size = textureSize( batchingIdTexture, 0 ).x;
		int x = i % size;
		int y = i / size;
		return float( texelFetch( batchingIdTexture, ivec2( x, y ), 0 ).r );
	}
#endif
#ifdef USE_BATCHING_COLOR
	uniform sampler2D batchingColorTexture;
	vec4 getBatchingColor( const in float i ) {
		int size = textureSize( batchingColorTexture, 0 ).x;
		int j = int( i );
		int x = j % size;
		int y = j / size;
		return texelFetch( batchingColorTexture, ivec2( x, y ), 0 );
	}
#endif`,batching_vertex:`#ifdef USE_BATCHING
	mat4 batchingMatrix = getBatchingMatrix( getIndirectIndex( gl_DrawID ) );
#endif`,begin_vertex:`vec3 transformed = vec3( position );
#ifdef USE_ALPHAHASH
	vPosition = vec3( position );
#endif`,beginnormal_vertex:`vec3 objectNormal = vec3( normal );
#ifdef USE_TANGENT
	vec3 objectTangent = vec3( tangent.xyz );
#endif`,bsdfs:`float G_BlinnPhong_Implicit( ) {
	return 0.25;
}
float D_BlinnPhong( const in float shininess, const in float dotNH ) {
	return RECIPROCAL_PI * ( shininess * 0.5 + 1.0 ) * pow( dotNH, shininess );
}
vec3 BRDF_BlinnPhong( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in vec3 specularColor, const in float shininess ) {
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNH = saturate( dot( normal, halfDir ) );
	float dotVH = saturate( dot( viewDir, halfDir ) );
	vec3 F = F_Schlick( specularColor, 1.0, dotVH );
	float G = G_BlinnPhong_Implicit( );
	float D = D_BlinnPhong( shininess, dotNH );
	return F * ( G * D );
} // validated`,iridescence_fragment:`#ifdef USE_IRIDESCENCE
	const mat3 XYZ_TO_REC709 = mat3(
		 3.2404542, -0.9692660,  0.0556434,
		-1.5371385,  1.8760108, -0.2040259,
		-0.4985314,  0.0415560,  1.0572252
	);
	vec3 Fresnel0ToIor( vec3 fresnel0 ) {
		vec3 sqrtF0 = sqrt( fresnel0 );
		return ( vec3( 1.0 ) + sqrtF0 ) / ( vec3( 1.0 ) - sqrtF0 );
	}
	vec3 IorToFresnel0( vec3 transmittedIor, float incidentIor ) {
		return pow2( ( transmittedIor - vec3( incidentIor ) ) / ( transmittedIor + vec3( incidentIor ) ) );
	}
	float IorToFresnel0( float transmittedIor, float incidentIor ) {
		return pow2( ( transmittedIor - incidentIor ) / ( transmittedIor + incidentIor ));
	}
	vec3 evalSensitivity( float OPD, vec3 shift ) {
		float phase = 2.0 * PI * OPD * 1.0e-9;
		vec3 val = vec3( 5.4856e-13, 4.4201e-13, 5.2481e-13 );
		vec3 pos = vec3( 1.6810e+06, 1.7953e+06, 2.2084e+06 );
		vec3 var = vec3( 4.3278e+09, 9.3046e+09, 6.6121e+09 );
		vec3 xyz = val * sqrt( 2.0 * PI * var ) * cos( pos * phase + shift ) * exp( - pow2( phase ) * var );
		xyz.x += 9.7470e-14 * sqrt( 2.0 * PI * 4.5282e+09 ) * cos( 2.2399e+06 * phase + shift[ 0 ] ) * exp( - 4.5282e+09 * pow2( phase ) );
		xyz /= 1.0685e-7;
		vec3 rgb = XYZ_TO_REC709 * xyz;
		return rgb;
	}
	vec3 evalIridescence( float outsideIOR, float eta2, float cosTheta1, float thinFilmThickness, vec3 baseF0 ) {
		vec3 I;
		float iridescenceIOR = mix( outsideIOR, eta2, smoothstep( 0.0, 0.03, thinFilmThickness ) );
		float sinTheta2Sq = pow2( outsideIOR / iridescenceIOR ) * ( 1.0 - pow2( cosTheta1 ) );
		float cosTheta2Sq = 1.0 - sinTheta2Sq;
		if ( cosTheta2Sq < 0.0 ) {
			return vec3( 1.0 );
		}
		float cosTheta2 = sqrt( cosTheta2Sq );
		float R0 = IorToFresnel0( iridescenceIOR, outsideIOR );
		float R12 = F_Schlick( R0, 1.0, cosTheta1 );
		float T121 = 1.0 - R12;
		float phi12 = 0.0;
		if ( iridescenceIOR < outsideIOR ) phi12 = PI;
		float phi21 = PI - phi12;
		vec3 baseIOR = Fresnel0ToIor( clamp( baseF0, 0.0, 0.9999 ) );		vec3 R1 = IorToFresnel0( baseIOR, iridescenceIOR );
		vec3 R23 = F_Schlick( R1, 1.0, cosTheta2 );
		vec3 phi23 = vec3( 0.0 );
		if ( baseIOR[ 0 ] < iridescenceIOR ) phi23[ 0 ] = PI;
		if ( baseIOR[ 1 ] < iridescenceIOR ) phi23[ 1 ] = PI;
		if ( baseIOR[ 2 ] < iridescenceIOR ) phi23[ 2 ] = PI;
		float OPD = 2.0 * iridescenceIOR * thinFilmThickness * cosTheta2;
		vec3 phi = vec3( phi21 ) + phi23;
		vec3 R123 = clamp( R12 * R23, 1e-5, 0.9999 );
		vec3 r123 = sqrt( R123 );
		vec3 Rs = pow2( T121 ) * R23 / ( vec3( 1.0 ) - R123 );
		vec3 C0 = R12 + Rs;
		I = C0;
		vec3 Cm = Rs - T121;
		for ( int m = 1; m <= 2; ++ m ) {
			Cm *= r123;
			vec3 Sm = 2.0 * evalSensitivity( float( m ) * OPD, float( m ) * phi );
			I += Cm * Sm;
		}
		return max( I, vec3( 0.0 ) );
	}
#endif`,bumpmap_pars_fragment:`#ifdef USE_BUMPMAP
	uniform sampler2D bumpMap;
	uniform float bumpScale;
	vec2 dHdxy_fwd() {
		vec2 dSTdx = dFdx( vBumpMapUv );
		vec2 dSTdy = dFdy( vBumpMapUv );
		float Hll = bumpScale * texture2D( bumpMap, vBumpMapUv ).x;
		float dBx = bumpScale * texture2D( bumpMap, vBumpMapUv + dSTdx ).x - Hll;
		float dBy = bumpScale * texture2D( bumpMap, vBumpMapUv + dSTdy ).x - Hll;
		return vec2( dBx, dBy );
	}
	vec3 perturbNormalArb( vec3 surf_pos, vec3 surf_norm, vec2 dHdxy, float faceDirection ) {
		vec3 vSigmaX = normalize( dFdx( surf_pos.xyz ) );
		vec3 vSigmaY = normalize( dFdy( surf_pos.xyz ) );
		vec3 vN = surf_norm;
		vec3 R1 = cross( vSigmaY, vN );
		vec3 R2 = cross( vN, vSigmaX );
		float fDet = dot( vSigmaX, R1 ) * faceDirection;
		vec3 vGrad = sign( fDet ) * ( dHdxy.x * R1 + dHdxy.y * R2 );
		return normalize( abs( fDet ) * surf_norm - vGrad );
	}
#endif`,clipping_planes_fragment:`#if NUM_CLIPPING_PLANES > 0
	vec4 plane;
	#ifdef ALPHA_TO_COVERAGE
		float distanceToPlane, distanceGradient;
		float clipOpacity = 1.0;
		#pragma unroll_loop_start
		for ( int i = 0; i < UNION_CLIPPING_PLANES; i ++ ) {
			plane = clippingPlanes[ i ];
			distanceToPlane = - dot( vClipPosition, plane.xyz ) + plane.w;
			distanceGradient = fwidth( distanceToPlane ) / 2.0;
			clipOpacity *= smoothstep( - distanceGradient, distanceGradient, distanceToPlane );
			if ( clipOpacity == 0.0 ) discard;
		}
		#pragma unroll_loop_end
		#if UNION_CLIPPING_PLANES < NUM_CLIPPING_PLANES
			float unionClipOpacity = 1.0;
			#pragma unroll_loop_start
			for ( int i = UNION_CLIPPING_PLANES; i < NUM_CLIPPING_PLANES; i ++ ) {
				plane = clippingPlanes[ i ];
				distanceToPlane = - dot( vClipPosition, plane.xyz ) + plane.w;
				distanceGradient = fwidth( distanceToPlane ) / 2.0;
				unionClipOpacity *= 1.0 - smoothstep( - distanceGradient, distanceGradient, distanceToPlane );
			}
			#pragma unroll_loop_end
			clipOpacity *= 1.0 - unionClipOpacity;
		#endif
		diffuseColor.a *= clipOpacity;
		if ( diffuseColor.a == 0.0 ) discard;
	#else
		#pragma unroll_loop_start
		for ( int i = 0; i < UNION_CLIPPING_PLANES; i ++ ) {
			plane = clippingPlanes[ i ];
			if ( dot( vClipPosition, plane.xyz ) > plane.w ) discard;
		}
		#pragma unroll_loop_end
		#if UNION_CLIPPING_PLANES < NUM_CLIPPING_PLANES
			bool clipped = true;
			#pragma unroll_loop_start
			for ( int i = UNION_CLIPPING_PLANES; i < NUM_CLIPPING_PLANES; i ++ ) {
				plane = clippingPlanes[ i ];
				clipped = ( dot( vClipPosition, plane.xyz ) > plane.w ) && clipped;
			}
			#pragma unroll_loop_end
			if ( clipped ) discard;
		#endif
	#endif
#endif`,clipping_planes_pars_fragment:`#if NUM_CLIPPING_PLANES > 0
	varying vec3 vClipPosition;
	uniform vec4 clippingPlanes[ NUM_CLIPPING_PLANES ];
#endif`,clipping_planes_pars_vertex:`#if NUM_CLIPPING_PLANES > 0
	varying vec3 vClipPosition;
#endif`,clipping_planes_vertex:`#if NUM_CLIPPING_PLANES > 0
	vClipPosition = - mvPosition.xyz;
#endif`,color_fragment:`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA )
	diffuseColor *= vColor;
#endif`,color_pars_fragment:`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA )
	varying vec4 vColor;
#endif`,color_pars_vertex:`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA ) || defined( USE_INSTANCING_COLOR ) || defined( USE_BATCHING_COLOR )
	varying vec4 vColor;
#endif`,color_vertex:`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA ) || defined( USE_INSTANCING_COLOR ) || defined( USE_BATCHING_COLOR )
	vColor = vec4( 1.0 );
#endif
#ifdef USE_COLOR_ALPHA
	vColor *= color;
#elif defined( USE_COLOR )
	vColor.rgb *= color;
#endif
#ifdef USE_INSTANCING_COLOR
	vColor.rgb *= instanceColor.rgb;
#endif
#ifdef USE_BATCHING_COLOR
	vColor *= getBatchingColor( getIndirectIndex( gl_DrawID ) );
#endif`,common:`#define PI 3.141592653589793
#define PI2 6.283185307179586
#define PI_HALF 1.5707963267948966
#define RECIPROCAL_PI 0.3183098861837907
#define RECIPROCAL_PI2 0.15915494309189535
#define EPSILON 1e-6
#ifndef saturate
#define saturate( a ) clamp( a, 0.0, 1.0 )
#endif
#define whiteComplement( a ) ( 1.0 - saturate( a ) )
float pow2( const in float x ) { return x*x; }
vec3 pow2( const in vec3 x ) { return x*x; }
float pow3( const in float x ) { return x*x*x; }
float pow4( const in float x ) { float x2 = x*x; return x2*x2; }
float max3( const in vec3 v ) { return max( max( v.x, v.y ), v.z ); }
float average( const in vec3 v ) { return dot( v, vec3( 0.3333333 ) ); }
highp float rand( const in vec2 uv ) {
	const highp float a = 12.9898, b = 78.233, c = 43758.5453;
	highp float dt = dot( uv.xy, vec2( a,b ) ), sn = mod( dt, PI );
	return fract( sin( sn ) * c );
}
#ifdef HIGH_PRECISION
	float precisionSafeLength( vec3 v ) { return length( v ); }
#else
	float precisionSafeLength( vec3 v ) {
		float maxComponent = max3( abs( v ) );
		return length( v / maxComponent ) * maxComponent;
	}
#endif
struct IncidentLight {
	vec3 color;
	vec3 direction;
	bool visible;
};
struct ReflectedLight {
	vec3 directDiffuse;
	vec3 directSpecular;
	vec3 indirectDiffuse;
	vec3 indirectSpecular;
};
#ifdef USE_ALPHAHASH
	varying vec3 vPosition;
#endif
vec3 transformDirection( in vec3 dir, in mat4 matrix ) {
	return normalize( ( matrix * vec4( dir, 0.0 ) ).xyz );
}
#define inverseTransformDirection transformDirectionByInverseViewMatrix
vec3 transformNormalByInverseViewMatrix( in vec3 normal, in mat4 viewMatrix ) {
	return normalize( ( vec4( normal, 0.0 ) * viewMatrix ).xyz );
}
vec3 transformDirectionByInverseViewMatrix( in vec3 dir, in mat4 viewMatrix ) {
	return normalize( ( vec4( dir, 0.0 ) * viewMatrix ).xyz );
}
bool isPerspectiveMatrix( mat4 m ) {
	return m[ 2 ][ 3 ] == - 1.0;
}
vec2 equirectUv( in vec3 dir ) {
	float u = atan( dir.z, dir.x ) * RECIPROCAL_PI2 + 0.5;
	float v = asin( clamp( dir.y, - 1.0, 1.0 ) ) * RECIPROCAL_PI + 0.5;
	return vec2( u, v );
}
vec3 BRDF_Lambert( const in vec3 diffuseColor ) {
	return RECIPROCAL_PI * diffuseColor;
}
vec3 F_Schlick( const in vec3 f0, const in float f90, const in float dotVH ) {
	float fresnel = exp2( ( - 5.55473 * dotVH - 6.98316 ) * dotVH );
	return f0 * ( 1.0 - fresnel ) + ( f90 * fresnel );
}
float F_Schlick( const in float f0, const in float f90, const in float dotVH ) {
	float fresnel = exp2( ( - 5.55473 * dotVH - 6.98316 ) * dotVH );
	return f0 * ( 1.0 - fresnel ) + ( f90 * fresnel );
} // validated`,defaultnormal_vertex:`vec3 transformedNormal = objectNormal;
#ifdef USE_TANGENT
	vec3 transformedTangent = objectTangent;
#endif
#ifdef USE_BATCHING
	mat3 bm = mat3( batchingMatrix );
	transformedNormal /= vec3( dot( bm[ 0 ], bm[ 0 ] ), dot( bm[ 1 ], bm[ 1 ] ), dot( bm[ 2 ], bm[ 2 ] ) );
	transformedNormal = bm * transformedNormal;
	#ifdef USE_TANGENT
		transformedTangent = bm * transformedTangent;
	#endif
#endif
#ifdef USE_INSTANCING
	mat3 im = mat3( instanceMatrix );
	transformedNormal /= vec3( dot( im[ 0 ], im[ 0 ] ), dot( im[ 1 ], im[ 1 ] ), dot( im[ 2 ], im[ 2 ] ) );
	transformedNormal = im * transformedNormal;
	#ifdef USE_TANGENT
		transformedTangent = im * transformedTangent;
	#endif
#endif
transformedNormal = normalMatrix * transformedNormal;
#ifdef FLIP_SIDED
	transformedNormal = - transformedNormal;
#endif
#ifdef USE_TANGENT
	transformedTangent = ( modelViewMatrix * vec4( transformedTangent, 0.0 ) ).xyz;
#endif`,displacementmap_pars_vertex:`#ifdef USE_DISPLACEMENTMAP
	uniform sampler2D displacementMap;
	uniform float displacementScale;
	uniform float displacementBias;
#endif`,displacementmap_vertex:`#ifdef USE_DISPLACEMENTMAP
	transformed += normalize( objectNormal ) * ( texture2D( displacementMap, vDisplacementMapUv ).x * displacementScale + displacementBias );
#endif`,emissivemap_fragment:`#ifdef USE_EMISSIVEMAP
	vec4 emissiveColor = texture2D( emissiveMap, vEmissiveMapUv );
	#ifdef DECODE_VIDEO_TEXTURE_EMISSIVE
		emissiveColor = sRGBTransferEOTF( emissiveColor );
	#endif
	totalEmissiveRadiance *= emissiveColor.rgb;
#endif`,emissivemap_pars_fragment:`#ifdef USE_EMISSIVEMAP
	uniform sampler2D emissiveMap;
#endif`,colorspace_fragment:`gl_FragColor = linearToOutputTexel( gl_FragColor );`,colorspace_pars_fragment:`vec4 LinearTransferOETF( in vec4 value ) {
	return value;
}
vec4 sRGBTransferEOTF( in vec4 value ) {
	return vec4( mix( pow( value.rgb * 0.9478672986 + vec3( 0.0521327014 ), vec3( 2.4 ) ), value.rgb * 0.0773993808, vec3( lessThanEqual( value.rgb, vec3( 0.04045 ) ) ) ), value.a );
}
vec4 sRGBTransferOETF( in vec4 value ) {
	return vec4( mix( pow( value.rgb, vec3( 0.41666 ) ) * 1.055 - vec3( 0.055 ), value.rgb * 12.92, vec3( lessThanEqual( value.rgb, vec3( 0.0031308 ) ) ) ), value.a );
}`,envmap_fragment:`#ifdef USE_ENVMAP
	#ifdef ENV_WORLDPOS
		vec3 cameraToFrag;
		if ( isOrthographic ) {
			cameraToFrag = normalize( vec3( - viewMatrix[ 0 ][ 2 ], - viewMatrix[ 1 ][ 2 ], - viewMatrix[ 2 ][ 2 ] ) );
		} else {
			cameraToFrag = normalize( vWorldPosition - cameraPosition );
		}
		vec3 worldNormal = transformNormalByInverseViewMatrix( normal, viewMatrix );
		#ifdef ENVMAP_MODE_REFLECTION
			vec3 reflectVec = reflect( cameraToFrag, worldNormal );
		#else
			vec3 reflectVec = refract( cameraToFrag, worldNormal, refractionRatio );
		#endif
	#else
		vec3 reflectVec = vReflect;
	#endif
	#ifdef ENVMAP_TYPE_CUBE
		vec4 envColor = textureCube( envMap, envMapRotation * reflectVec );
		#ifdef ENVMAP_BLENDING_MULTIPLY
			outgoingLight = mix( outgoingLight, outgoingLight * envColor.xyz, specularStrength * reflectivity );
		#elif defined( ENVMAP_BLENDING_MIX )
			outgoingLight = mix( outgoingLight, envColor.xyz, specularStrength * reflectivity );
		#elif defined( ENVMAP_BLENDING_ADD )
			outgoingLight += envColor.xyz * specularStrength * reflectivity;
		#endif
	#endif
#endif`,envmap_common_pars_fragment:`#ifdef USE_ENVMAP
	uniform float envMapIntensity;
	uniform mat3 envMapRotation;
	uniform samplerCube envMap;
	#ifdef ENVMAP_TYPE_PMREM
		float roughnessToMip( const in float roughness ) {
			float r = clamp( roughness, 0.0, 1.0 );
			return ENVMAP_MAX_LOD * r * ( 2.0 - r );
		}
	#endif
#endif`,envmap_pars_fragment:`#ifdef USE_ENVMAP
	uniform float reflectivity;
	#if defined( USE_BUMPMAP ) || defined( USE_NORMALMAP ) || defined( PHONG ) || defined( LAMBERT )
		#define ENV_WORLDPOS
	#endif
	#ifdef ENV_WORLDPOS
		varying vec3 vWorldPosition;
		uniform float refractionRatio;
	#else
		varying vec3 vReflect;
	#endif
#endif`,envmap_pars_vertex:`#ifdef USE_ENVMAP
	#if defined( USE_BUMPMAP ) || defined( USE_NORMALMAP ) || defined( PHONG ) || defined( LAMBERT )
		#define ENV_WORLDPOS
	#endif
	#ifdef ENV_WORLDPOS
		
		varying vec3 vWorldPosition;
	#else
		varying vec3 vReflect;
		uniform float refractionRatio;
	#endif
#endif`,envmap_physical_pars_fragment:`#ifdef USE_ENVMAP
	vec3 getIBLIrradiance( const in vec3 normal ) {
		#ifdef ENVMAP_TYPE_PMREM
			vec3 worldNormal = transformNormalByInverseViewMatrix( normal, viewMatrix );
			vec4 envMapColor = textureLod( envMap, envMapRotation * worldNormal, ENVMAP_MAX_LOD );
			return PI * envMapColor.rgb * envMapIntensity;
		#else
			return vec3( 0.0 );
		#endif
	}
	vec3 getIBLRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness ) {
		#ifdef ENVMAP_TYPE_PMREM
			vec3 reflectVec = reflect( - viewDir, normal );
			reflectVec = normalize( mix( reflectVec, normal, pow4( roughness ) ) );
			reflectVec = transformDirectionByInverseViewMatrix( reflectVec, viewMatrix );
			vec4 envMapColor = textureLod( envMap, envMapRotation * reflectVec, roughnessToMip( roughness ) );
			return envMapColor.rgb * envMapIntensity;
		#else
			return vec3( 0.0 );
		#endif
	}
	#ifdef USE_RETROREFLECTION
		vec3 getIBLRetroRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness ) {
			#ifdef ENVMAP_TYPE_PMREM
				vec3 retroVec = normalize( mix( viewDir, normal, pow4( roughness ) ) );
				retroVec = transformDirectionByInverseViewMatrix( retroVec, viewMatrix );
				vec4 envMapColor = textureLod( envMap, envMapRotation * retroVec, roughnessToMip( roughness ) );
				return envMapColor.rgb * envMapIntensity;
			#else
				return vec3( 0.0 );
			#endif
		}
	#endif
	#ifdef USE_ANISOTROPY
		vec3 getIBLAnisotropyRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness, const in vec3 bitangent, const in float anisotropy ) {
			#ifdef ENVMAP_TYPE_PMREM
				vec3 bentNormal = cross( bitangent, viewDir );
				bentNormal = normalize( cross( bentNormal, bitangent ) );
				bentNormal = normalize( mix( bentNormal, normal, pow2( pow2( 1.0 - anisotropy * ( 1.0 - roughness ) ) ) ) );
				return getIBLRadiance( viewDir, bentNormal, roughness );
			#else
				return vec3( 0.0 );
			#endif
		}
		#ifdef USE_RETROREFLECTION
			vec3 getIBLAnisotropyRetroRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness, const in vec3 bitangent, const in float anisotropy ) {
				#ifdef ENVMAP_TYPE_PMREM
					vec3 bentNormal = cross( bitangent, viewDir );
					bentNormal = normalize( cross( bentNormal, bitangent ) );
					bentNormal = normalize( mix( bentNormal, normal, pow2( pow2( 1.0 - anisotropy * ( 1.0 - roughness ) ) ) ) );
					return getIBLRetroRadiance( viewDir, bentNormal, roughness );
				#else
					return vec3( 0.0 );
				#endif
			}
		#endif
	#endif
#endif`,envmap_vertex:`#ifdef USE_ENVMAP
	#ifdef ENV_WORLDPOS
		vWorldPosition = worldPosition.xyz;
	#else
		vec3 cameraToVertex;
		if ( isOrthographic ) {
			cameraToVertex = normalize( vec3( - viewMatrix[ 0 ][ 2 ], - viewMatrix[ 1 ][ 2 ], - viewMatrix[ 2 ][ 2 ] ) );
		} else {
			cameraToVertex = normalize( worldPosition.xyz - cameraPosition );
		}
		vec3 worldNormal = transformNormalByInverseViewMatrix( transformedNormal, viewMatrix );
		#ifdef ENVMAP_MODE_REFLECTION
			vReflect = reflect( cameraToVertex, worldNormal );
		#else
			vReflect = refract( cameraToVertex, worldNormal, refractionRatio );
		#endif
	#endif
#endif`,fog_vertex:`#ifdef USE_FOG
	vFogDepth = - mvPosition.z;
#endif`,fog_pars_vertex:`#ifdef USE_FOG
	varying float vFogDepth;
#endif`,fog_fragment:`#ifdef USE_FOG
	#ifdef FOG_EXP2
		float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
	#else
		float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
	#endif
	gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );
#endif`,fog_pars_fragment:`#ifdef USE_FOG
	uniform vec3 fogColor;
	varying float vFogDepth;
	#ifdef FOG_EXP2
		uniform float fogDensity;
	#else
		uniform float fogNear;
		uniform float fogFar;
	#endif
#endif`,gradientmap_pars_fragment:`#ifdef USE_GRADIENTMAP
	uniform sampler2D gradientMap;
#endif
vec3 getGradientIrradiance( vec3 normal, vec3 lightDirection ) {
	float dotNL = dot( normal, lightDirection );
	vec2 coord = vec2( dotNL * 0.5 + 0.5, 0.0 );
	#ifdef USE_GRADIENTMAP
		return vec3( texture2D( gradientMap, coord ).r );
	#else
		vec2 fw = fwidth( coord ) * 0.5;
		return mix( vec3( 0.7 ), vec3( 1.0 ), smoothstep( 0.7 - fw.x, 0.7 + fw.x, coord.x ) );
	#endif
}`,lightmap_pars_fragment:`#ifdef USE_LIGHTMAP
	uniform sampler2D lightMap;
	uniform float lightMapIntensity;
#endif`,lights_lambert_fragment:`LambertMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.specularStrength = specularStrength;`,lights_lambert_pars_fragment:`varying vec3 vViewPosition;
struct LambertMaterial {
	vec3 diffuseColor;
	float specularStrength;
};
void RE_Direct_Lambert( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectDiffuse_Lambert( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_Lambert
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Lambert`,lights_pars_begin:`uniform bool receiveShadow;
uniform vec3 ambientLightColor;
#if defined( USE_LIGHT_PROBES )
	uniform vec3 lightProbe[ 9 ];
#endif
vec3 shGetIrradianceAt( in vec3 normal, in vec3 shCoefficients[ 9 ] ) {
	float x = normal.x, y = normal.y, z = normal.z;
	vec3 result = shCoefficients[ 0 ] * 0.886227;
	result += shCoefficients[ 1 ] * 2.0 * 0.511664 * y;
	result += shCoefficients[ 2 ] * 2.0 * 0.511664 * z;
	result += shCoefficients[ 3 ] * 2.0 * 0.511664 * x;
	result += shCoefficients[ 4 ] * 2.0 * 0.429043 * x * y;
	result += shCoefficients[ 5 ] * 2.0 * 0.429043 * y * z;
	result += shCoefficients[ 6 ] * ( 0.743125 * z * z - 0.247708 );
	result += shCoefficients[ 7 ] * 2.0 * 0.429043 * x * z;
	result += shCoefficients[ 8 ] * 0.429043 * ( x * x - y * y );
	return result;
}
vec3 getLightProbeIrradiance( const in vec3 lightProbe[ 9 ], const in vec3 normal ) {
	vec3 worldNormal = transformNormalByInverseViewMatrix( normal, viewMatrix );
	vec3 irradiance = shGetIrradianceAt( worldNormal, lightProbe );
	return irradiance;
}
vec3 getAmbientLightIrradiance( const in vec3 ambientLightColor ) {
	vec3 irradiance = ambientLightColor;
	return irradiance;
}
float getDistanceAttenuation( const in float lightDistance, const in float cutoffDistance, const in float decayExponent ) {
	float distanceFalloff = 1.0 / max( pow( lightDistance, decayExponent ), 0.01 );
	if ( cutoffDistance > 0.0 ) {
		distanceFalloff *= pow2( saturate( 1.0 - pow4( lightDistance / cutoffDistance ) ) );
	}
	return distanceFalloff;
}
float getSpotAttenuation( const in float coneCosine, const in float penumbraCosine, const in float angleCosine ) {
	return smoothstep( coneCosine, penumbraCosine, angleCosine );
}
#if NUM_SUN_LIGHTS > 0
	struct SunLight {
		vec3 direction;
		vec3 color;
	};
	uniform SunLight sunLights[ NUM_SUN_LIGHTS ];
	void getSunLightInfo( const in SunLight sunLight, out IncidentLight light ) {
		light.color = sunLight.color;
		light.direction = sunLight.direction;
		light.visible = true;
	}
#endif
#if NUM_DIR_LIGHTS > 0
	struct DirectionalLight {
		vec3 direction;
		vec3 color;
	};
	uniform DirectionalLight directionalLights[ NUM_DIR_LIGHTS ];
	void getDirectionalLightInfo( const in DirectionalLight directionalLight, out IncidentLight light ) {
		light.color = directionalLight.color;
		light.direction = directionalLight.direction;
		light.visible = true;
	}
#endif
#if NUM_POINT_LIGHTS > 0
	struct PointLight {
		vec3 position;
		vec3 color;
		float distance;
		float decay;
	};
	uniform PointLight pointLights[ NUM_POINT_LIGHTS ];
	void getPointLightInfo( const in PointLight pointLight, const in vec3 geometryPosition, out IncidentLight light ) {
		vec3 lVector = pointLight.position - geometryPosition;
		light.direction = normalize( lVector );
		float lightDistance = length( lVector );
		light.color = pointLight.color;
		light.color *= getDistanceAttenuation( lightDistance, pointLight.distance, pointLight.decay );
		light.visible = ( light.color != vec3( 0.0 ) );
	}
#endif
#if NUM_SPOT_LIGHTS > 0
	struct SpotLight {
		vec3 position;
		vec3 direction;
		vec3 color;
		float distance;
		float decay;
		float coneCos;
		float penumbraCos;
	};
	uniform SpotLight spotLights[ NUM_SPOT_LIGHTS ];
	void getSpotLightInfo( const in SpotLight spotLight, const in vec3 geometryPosition, out IncidentLight light ) {
		vec3 lVector = spotLight.position - geometryPosition;
		light.direction = normalize( lVector );
		float angleCos = dot( light.direction, spotLight.direction );
		float spotAttenuation = getSpotAttenuation( spotLight.coneCos, spotLight.penumbraCos, angleCos );
		if ( spotAttenuation > 0.0 ) {
			float lightDistance = length( lVector );
			light.color = spotLight.color * spotAttenuation;
			light.color *= getDistanceAttenuation( lightDistance, spotLight.distance, spotLight.decay );
			light.visible = ( light.color != vec3( 0.0 ) );
		} else {
			light.color = vec3( 0.0 );
			light.visible = false;
		}
	}
#endif
#if NUM_RECT_AREA_LIGHTS > 0
	struct RectAreaLight {
		vec3 color;
		vec3 position;
		vec3 halfWidth;
		vec3 halfHeight;
	};
	uniform sampler2D ltc_1;	uniform sampler2D ltc_2;
	uniform RectAreaLight rectAreaLights[ NUM_RECT_AREA_LIGHTS ];
#endif
#if NUM_HEMI_LIGHTS > 0
	struct HemisphereLight {
		vec3 direction;
		vec3 skyColor;
		vec3 groundColor;
	};
	uniform HemisphereLight hemisphereLights[ NUM_HEMI_LIGHTS ];
	vec3 getHemisphereLightIrradiance( const in HemisphereLight hemiLight, const in vec3 normal ) {
		float dotNL = dot( normal, hemiLight.direction );
		float hemiDiffuseWeight = 0.5 * dotNL + 0.5;
		vec3 irradiance = mix( hemiLight.groundColor, hemiLight.skyColor, hemiDiffuseWeight );
		return irradiance;
	}
#endif
#include <lightprobes_pars_fragment>`,lights_toon_fragment:`ToonMaterial material;
material.diffuseColor = diffuseColor.rgb;`,lights_toon_pars_fragment:`varying vec3 vViewPosition;
struct ToonMaterial {
	vec3 diffuseColor;
};
void RE_Direct_Toon( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in ToonMaterial material, inout ReflectedLight reflectedLight ) {
	vec3 irradiance = getGradientIrradiance( geometryNormal, directLight.direction ) * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectDiffuse_Toon( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in ToonMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_Toon
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Toon`,lights_phong_fragment:`BlinnPhongMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.specularColor = specular;
material.specularShininess = shininess;
material.specularStrength = specularStrength;`,lights_phong_pars_fragment:`varying vec3 vViewPosition;
struct BlinnPhongMaterial {
	vec3 diffuseColor;
	vec3 specularColor;
	float specularShininess;
	float specularStrength;
};
void RE_Direct_BlinnPhong( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in BlinnPhongMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
	reflectedLight.directSpecular += irradiance * BRDF_BlinnPhong( directLight.direction, geometryViewDir, geometryNormal, material.specularColor, material.specularShininess ) * material.specularStrength;
}
void RE_IndirectDiffuse_BlinnPhong( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in BlinnPhongMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_BlinnPhong
#define RE_IndirectDiffuse		RE_IndirectDiffuse_BlinnPhong`,lights_physical_fragment:`PhysicalMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.diffuseContribution = diffuseColor.rgb * ( 1.0 - metalnessFactor );
material.metalness = metalnessFactor;
vec3 dxy = max( abs( dFdx( nonPerturbedNormal ) ), abs( dFdy( nonPerturbedNormal ) ) );
float geometryRoughness = max( max( dxy.x, dxy.y ), dxy.z );
material.roughness = max( roughnessFactor, 0.045 );
material.roughness += geometryRoughness;
material.roughness = min( material.roughness, 1.0 );
#ifdef USE_DIFFUSE_ROUGHNESS
	float diffuseRoughnessFactor = diffuseRoughness;
	#ifdef USE_DIFFUSE_ROUGHNESSMAP
		diffuseRoughnessFactor *= texture2D( diffuseRoughnessMap, vDiffuseRoughnessMapUv ).r;
	#endif
	material.diffuseRoughness = saturate( diffuseRoughnessFactor );
#endif
#ifdef IOR
	material.ior = ior;
	#ifdef USE_SPECULAR
		float specularIntensityFactor = specularIntensity;
		vec3 specularColorFactor = specularColor;
		#ifdef USE_SPECULAR_COLORMAP
			specularColorFactor *= texture2D( specularColorMap, vSpecularColorMapUv ).rgb;
		#endif
		#ifdef USE_SPECULAR_INTENSITYMAP
			specularIntensityFactor *= texture2D( specularIntensityMap, vSpecularIntensityMapUv ).a;
		#endif
		material.specularF90 = mix( specularIntensityFactor, 1.0, metalnessFactor );
	#else
		float specularIntensityFactor = 1.0;
		vec3 specularColorFactor = vec3( 1.0 );
		material.specularF90 = 1.0;
	#endif
	material.specularColor = min( pow2( ( material.ior - 1.0 ) / ( material.ior + 1.0 ) ) * specularColorFactor, vec3( 1.0 ) ) * specularIntensityFactor;
	material.specularColorBlended = mix( material.specularColor, diffuseColor.rgb, metalnessFactor );
#else
	material.specularColor = vec3( 0.04 );
	material.specularColorBlended = mix( material.specularColor, diffuseColor.rgb, metalnessFactor );
	material.specularF90 = 1.0;
#endif
#ifdef USE_CLEARCOAT
	material.clearcoat = clearcoat;
	material.clearcoatRoughness = clearcoatRoughness;
	material.clearcoatF0 = vec3( 0.04 );
	material.clearcoatF90 = 1.0;
	#ifdef USE_CLEARCOATMAP
		material.clearcoat *= texture2D( clearcoatMap, vClearcoatMapUv ).x;
	#endif
	#ifdef USE_CLEARCOAT_ROUGHNESSMAP
		material.clearcoatRoughness *= texture2D( clearcoatRoughnessMap, vClearcoatRoughnessMapUv ).y;
	#endif
	material.clearcoat = saturate( material.clearcoat );	material.clearcoatRoughness = max( material.clearcoatRoughness, 0.045 );
	material.clearcoatRoughness += geometryRoughness;
	material.clearcoatRoughness = min( material.clearcoatRoughness, 1.0 );
#endif
#ifdef USE_DISPERSION
	material.dispersion = dispersion;
#endif
#ifdef USE_RETROREFLECTION
	material.retroreflectivity = retroreflectivity;
#endif
#ifdef USE_IRIDESCENCE
	material.iridescence = iridescence;
	material.iridescenceIOR = iridescenceIOR;
	#ifdef USE_IRIDESCENCEMAP
		material.iridescence *= texture2D( iridescenceMap, vIridescenceMapUv ).r;
	#endif
	#ifdef USE_IRIDESCENCE_THICKNESSMAP
		material.iridescenceThickness = (iridescenceThicknessMaximum - iridescenceThicknessMinimum) * texture2D( iridescenceThicknessMap, vIridescenceThicknessMapUv ).g + iridescenceThicknessMinimum;
	#else
		material.iridescenceThickness = iridescenceThicknessMaximum;
	#endif
#endif
#ifdef USE_SHEEN
	material.sheenColor = sheenColor;
	#ifdef USE_SHEEN_COLORMAP
		material.sheenColor *= texture2D( sheenColorMap, vSheenColorMapUv ).rgb;
	#endif
	material.sheenRoughness = clamp( sheenRoughness, 0.0001, 1.0 );
	#ifdef USE_SHEEN_ROUGHNESSMAP
		material.sheenRoughness *= texture2D( sheenRoughnessMap, vSheenRoughnessMapUv ).a;
	#endif
#endif
#ifdef USE_ANISOTROPY
	#ifdef USE_ANISOTROPYMAP
		mat2 anisotropyMat = mat2( anisotropyVector.x, anisotropyVector.y, - anisotropyVector.y, anisotropyVector.x );
		vec3 anisotropyPolar = texture2D( anisotropyMap, vAnisotropyMapUv ).rgb;
		vec2 anisotropyV = anisotropyMat * normalize( 2.0 * anisotropyPolar.rg - vec2( 1.0 ) ) * anisotropyPolar.b;
	#else
		vec2 anisotropyV = anisotropyVector;
	#endif
	material.anisotropy = length( anisotropyV );
	if( material.anisotropy == 0.0 ) {
		anisotropyV = vec2( 1.0, 0.0 );
	} else {
		anisotropyV /= material.anisotropy;
		material.anisotropy = saturate( material.anisotropy );
	}
	material.alphaT = mix( pow2( material.roughness ), 1.0, pow2( material.anisotropy ) );
	material.anisotropyT = tbn[ 0 ] * anisotropyV.x + tbn[ 1 ] * anisotropyV.y;
	material.anisotropyB = tbn[ 1 ] * anisotropyV.x - tbn[ 0 ] * anisotropyV.y;
#endif`,lights_physical_pars_fragment:`uniform sampler2D dfgLUT;
struct PhysicalMaterial {
	vec3 diffuseColor;
	vec3 diffuseContribution;
	vec3 specularColor;
	vec3 specularColorBlended;
	float roughness;
	float metalness;
	float specularF90;
	float dispersion;
	vec2 dfg;
	vec3 multiScatteringCompensation;
	#ifdef USE_DIFFUSE_ROUGHNESS
		float diffuseRoughness;
	#endif
	#ifdef USE_RETROREFLECTION
		float retroreflectivity;
	#endif
	#ifdef USE_CLEARCOAT
		float clearcoat;
		float clearcoatRoughness;
		vec3 clearcoatF0;
		float clearcoatF90;
	#endif
	#ifdef USE_IRIDESCENCE
		float iridescence;
		float iridescenceIOR;
		float iridescenceThickness;
		vec3 iridescenceFresnel;
		vec3 iridescenceF0Dielectric;
		vec3 iridescenceF0Metallic;
	#endif
	#ifdef USE_SHEEN
		vec3 sheenColor;
		float sheenRoughness;
	#endif
	#ifdef IOR
		float ior;
	#endif
	#ifdef USE_TRANSMISSION
		float transmission;
		float transmissionAlpha;
		float thickness;
		float attenuationDistance;
		vec3 attenuationColor;
	#endif
	#ifdef USE_ANISOTROPY
		float anisotropy;
		float alphaT;
		vec3 anisotropyT;
		vec3 anisotropyB;
	#endif
};
vec3 clearcoatSpecularDirect = vec3( 0.0 );
vec3 clearcoatSpecularIndirect = vec3( 0.0 );
vec3 sheenSpecularDirect = vec3( 0.0 );
vec3 sheenSpecularIndirect = vec3(0.0 );
vec3 Schlick_to_F0( const in vec3 f, const in float f90, const in float dotVH ) {
    float x = clamp( 1.0 - dotVH, 0.0, 1.0 );
    float x2 = x * x;
    float x5 = clamp( x * x2 * x2, 0.0, 0.9999 );
    return ( f - vec3( f90 ) * x5 ) / ( 1.0 - x5 );
}
#ifdef USE_DIFFUSE_ROUGHNESS
	const float EON_EPSILON = 1e-7;
	float FON_DirectionalAlbedo( const in float mu, const in float roughness, const in float A ) {
		float muComp = 1.0 - mu;
		float gOverPi = muComp * ( 0.0571085289 + muComp * ( 0.491881867 + muComp * ( - 0.332181442 + muComp * 0.0714429953 ) ) );
		return A * ( 1.0 + roughness * gOverPi );
	}
	vec3 BRDF_EON( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in vec3 diffuseColor, const in float roughness ) {
		vec3 rho = saturate( diffuseColor );
		if ( roughness <= EON_EPSILON ) return BRDF_Lambert( rho );
		float dotNL = saturate( dot( normal, lightDir ) );
		float dotNV = saturate( dot( normal, viewDir ) );
		float s = dot( lightDir, viewDir ) - dotNL * dotNV;
		float sOverT = ( s > 0.0 ) ? s / max( max( dotNL, dotNV ), EON_EPSILON ) : s;
		float A = 1.0 / ( 1.0 + ( 0.5 - 2.0 / ( 3.0 * PI ) ) * roughness );
		vec3 singleScatter = rho * RECIPROCAL_PI * A * ( 1.0 + roughness * sOverT );
		float averageAlbedo = A * ( 1.0 + ( 2.0 / 3.0 - 28.0 / ( 15.0 * PI ) ) * roughness );
		float albedoV = FON_DirectionalAlbedo( dotNV, roughness, A );
		float albedoL = FON_DirectionalAlbedo( dotNL, roughness, A );
		vec3 rhoMultiScatter = rho * rho * averageAlbedo / max( vec3( EON_EPSILON ), vec3( 1.0 ) - rho * ( 1.0 - averageAlbedo ) );
		vec3 multiScatter = rhoMultiScatter * RECIPROCAL_PI
			* max( EON_EPSILON, 1.0 - albedoV )
			* max( EON_EPSILON, 1.0 - albedoL )
			/ max( EON_EPSILON, 1.0 - averageAlbedo );
		return singleScatter + multiScatter;
	}
	vec3 EON_DirectionalAlbedo( const in vec3 diffuseColor, const in float roughness, const in float dotNV ) {
		vec3 rho = saturate( diffuseColor );
		if ( roughness <= EON_EPSILON ) return rho;
		float A = 1.0 / ( 1.0 + ( 0.5 - 2.0 / ( 3.0 * PI ) ) * roughness );
		float directionalAlbedo = FON_DirectionalAlbedo( dotNV, roughness, A );
		float averageAlbedo = A * ( 1.0 + ( 2.0 / 3.0 - 28.0 / ( 15.0 * PI ) ) * roughness );
		vec3 rhoMultiScatter = rho * rho * averageAlbedo / max( vec3( EON_EPSILON ), vec3( 1.0 ) - rho * ( 1.0 - averageAlbedo ) );
		return rho * directionalAlbedo + rhoMultiScatter * ( 1.0 - directionalAlbedo );
	}
#endif
float V_GGX_SmithCorrelated( const in float alpha, const in float dotNL, const in float dotNV ) {
	float a2 = pow2( alpha );
	float gv = dotNL * sqrt( a2 + ( 1.0 - a2 ) * pow2( dotNV ) );
	float gl = dotNV * sqrt( a2 + ( 1.0 - a2 ) * pow2( dotNL ) );
	return 0.5 / max( gv + gl, EPSILON );
}
float D_GGX( const in float alpha, const in float dotNH ) {
	float a2 = pow2( alpha );
	float denom = pow2( dotNH ) * ( a2 - 1.0 ) + 1.0;
	return RECIPROCAL_PI * a2 / pow2( denom );
}
#ifdef USE_ANISOTROPY
	float V_GGX_SmithCorrelated_Anisotropic( const in float alphaT, const in float alphaB, const in float dotTV, const in float dotBV, const in float dotTL, const in float dotBL, const in float dotNV, const in float dotNL ) {
		float gv = dotNL * length( vec3( alphaT * dotTV, alphaB * dotBV, dotNV ) );
		float gl = dotNV * length( vec3( alphaT * dotTL, alphaB * dotBL, dotNL ) );
		return 0.5 / max( gv + gl, EPSILON );
	}
	float D_GGX_Anisotropic( const in float alphaT, const in float alphaB, const in float dotNH, const in float dotTH, const in float dotBH ) {
		float a2 = alphaT * alphaB;
		highp vec3 v = vec3( alphaB * dotTH, alphaT * dotBH, a2 * dotNH );
		highp float v2 = dot( v, v );
		float w2 = a2 / v2;
		return RECIPROCAL_PI * a2 * pow2 ( w2 );
	}
#endif
#ifdef USE_CLEARCOAT
	vec3 BRDF_GGX_Clearcoat( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in PhysicalMaterial material) {
		vec3 f0 = material.clearcoatF0;
		float f90 = material.clearcoatF90;
		float roughness = max( material.clearcoatRoughness, 0.045 );
		float alpha = pow2( roughness );
		vec3 halfDir = normalize( lightDir + viewDir );
		float dotNL = saturate( dot( normal, lightDir ) );
		float dotNV = saturate( dot( normal, viewDir ) );
		float dotNH = saturate( dot( normal, halfDir ) );
		float dotVH = saturate( dot( viewDir, halfDir ) );
		vec3 F = F_Schlick( f0, f90, dotVH );
		float V = V_GGX_SmithCorrelated( alpha, dotNL, dotNV );
		float D = D_GGX( alpha, dotNH );
		return F * ( V * D );
	}
#endif
vec3 BRDF_GGX( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in PhysicalMaterial material ) {
	vec3 f0 = material.specularColorBlended;
	float f90 = material.specularF90;
	float roughness = max( material.roughness, 0.045 );
	float alpha = pow2( roughness );
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNL = saturate( dot( normal, lightDir ) );
	float dotNV = saturate( dot( normal, viewDir ) );
	float dotNH = saturate( dot( normal, halfDir ) );
	float dotVH = saturate( dot( viewDir, halfDir ) );
	vec3 F = F_Schlick( f0, f90, dotVH );
	#ifdef USE_IRIDESCENCE
		F = mix( F, material.iridescenceFresnel, material.iridescence );
	#endif
	#ifdef USE_ANISOTROPY
		float dotTL = dot( material.anisotropyT, lightDir );
		float dotTV = dot( material.anisotropyT, viewDir );
		float dotTH = dot( material.anisotropyT, halfDir );
		float dotBL = dot( material.anisotropyB, lightDir );
		float dotBV = dot( material.anisotropyB, viewDir );
		float dotBH = dot( material.anisotropyB, halfDir );
		float alphaT = max( material.alphaT, alpha );
		float V = V_GGX_SmithCorrelated_Anisotropic( alphaT, alpha, dotTV, dotBV, dotTL, dotBL, dotNV, dotNL );
		float D = D_GGX_Anisotropic( alphaT, alpha, dotNH, dotTH, dotBH );
	#else
		float V = V_GGX_SmithCorrelated( alpha, dotNL, dotNV );
		float D = D_GGX( alpha, dotNH );
	#endif
	return F * ( V * D );
}
vec2 LTC_Uv( const in vec3 N, const in vec3 V, const in float roughness ) {
	const float LUT_SIZE = 64.0;
	const float LUT_SCALE = ( LUT_SIZE - 1.0 ) / LUT_SIZE;
	const float LUT_BIAS = 0.5 / LUT_SIZE;
	float dotNV = saturate( dot( N, V ) );
	vec2 uv = vec2( roughness, sqrt( 1.0 - dotNV ) );
	uv = uv * LUT_SCALE + LUT_BIAS;
	return uv;
}
float LTC_ClippedSphereFormFactor( const in vec3 f ) {
	float l = length( f );
	return max( ( l * l + f.z ) / ( l + 1.0 ), 0.0 );
}
vec3 LTC_EdgeVectorFormFactor( const in vec3 v1, const in vec3 v2 ) {
	float x = dot( v1, v2 );
	float y = abs( x );
	float a = 0.8543985 + ( 0.4965155 + 0.0145206 * y ) * y;
	float b = 3.4175940 + ( 4.1616724 + y ) * y;
	float v = a / b;
	float theta_sintheta = ( x > 0.0 ) ? v : 0.5 * inversesqrt( max( 1.0 - x * x, 1e-7 ) ) - v;
	return cross( v1, v2 ) * theta_sintheta;
}
vec3 LTC_Evaluate( const in vec3 N, const in vec3 V, const in vec3 P, const in mat3 mInv, const in vec3 rectCoords[ 4 ] ) {
	vec3 v1 = rectCoords[ 1 ] - rectCoords[ 0 ];
	vec3 v2 = rectCoords[ 3 ] - rectCoords[ 0 ];
	vec3 lightNormal = cross( v1, v2 );
	if( dot( lightNormal, P - rectCoords[ 0 ] ) < 0.0 ) return vec3( 0.0 );
	vec3 T1, T2;
	T1 = normalize( V - N * dot( V, N ) );
	T2 = - cross( N, T1 );
	mat3 mat = mInv * transpose( mat3( T1, T2, N ) );
	vec3 coords[ 4 ];
	coords[ 0 ] = mat * ( rectCoords[ 0 ] - P );
	coords[ 1 ] = mat * ( rectCoords[ 1 ] - P );
	coords[ 2 ] = mat * ( rectCoords[ 2 ] - P );
	coords[ 3 ] = mat * ( rectCoords[ 3 ] - P );
	coords[ 0 ] = normalize( coords[ 0 ] );
	coords[ 1 ] = normalize( coords[ 1 ] );
	coords[ 2 ] = normalize( coords[ 2 ] );
	coords[ 3 ] = normalize( coords[ 3 ] );
	vec3 vectorFormFactor = vec3( 0.0 );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 0 ], coords[ 1 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 1 ], coords[ 2 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 2 ], coords[ 3 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 3 ], coords[ 0 ] );
	float result = LTC_ClippedSphereFormFactor( vectorFormFactor );
	return vec3( result );
}
#if defined( USE_SHEEN )
float D_Charlie( float roughness, float dotNH ) {
	float alpha = pow2( roughness );
	float invAlpha = 1.0 / alpha;
	float cos2h = dotNH * dotNH;
	float sin2h = max( 1.0 - cos2h, 0.0078125 );
	return ( 2.0 + invAlpha ) * pow( sin2h, invAlpha * 0.5 ) / ( 2.0 * PI );
}
float V_Neubelt( float dotNV, float dotNL ) {
	return saturate( 1.0 / ( 4.0 * ( dotNL + dotNV - dotNL * dotNV ) ) );
}
vec3 BRDF_Sheen( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, vec3 sheenColor, const in float sheenRoughness ) {
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNL = saturate( dot( normal, lightDir ) );
	float dotNV = saturate( dot( normal, viewDir ) );
	float dotNH = saturate( dot( normal, halfDir ) );
	float D = D_Charlie( sheenRoughness, dotNH );
	float V = V_Neubelt( dotNV, dotNL );
	return sheenColor * ( D * V );
}
#endif
float IBLSheenBRDF( const in vec3 normal, const in vec3 viewDir, const in float roughness ) {
	float dotNV = saturate( dot( normal, viewDir ) );
	float r2 = roughness * roughness;
	float rInv = 1.0 / ( roughness + 0.1 );
	float a = -1.9362 + 1.0678 * roughness + 0.4573 * r2 - 0.8469 * rInv;
	float b = -0.6014 + 0.5538 * roughness - 0.4670 * r2 - 0.1255 * rInv;
	float DG = exp( a * dotNV + b );
	return saturate( DG );
}
vec3 EnvironmentBRDF( const in vec3 normal, const in vec3 viewDir, const in vec3 specularColor, const in float specularF90, const in float roughness ) {
	float dotNV = saturate( dot( normal, viewDir ) );
	vec2 fab = texture2D( dfgLUT, vec2( roughness, dotNV ) ).rg;
	return specularColor * fab.x + specularF90 * fab.y;
}
#ifdef USE_IRIDESCENCE
void computeMultiscatteringIridescence( const in vec2 fab, const in vec3 specularColor, const in float specularF90, const in float iridescence, const in vec3 iridescenceF0, inout vec3 singleScatter, inout vec3 multiScatter ) {
#else
void computeMultiscattering( const in vec2 fab, const in vec3 specularColor, const in float specularF90, inout vec3 singleScatter, inout vec3 multiScatter ) {
#endif
	#ifdef USE_IRIDESCENCE
		vec3 Fr = mix( specularColor, iridescenceF0, iridescence );
	#else
		vec3 Fr = specularColor;
	#endif
	vec3 FssEss = Fr * fab.x + specularF90 * fab.y;
	float Ess = fab.x + fab.y;
	float Ems = 1.0 - Ess;
	vec3 Favg = Fr + ( 1.0 - Fr ) * 0.047619;	vec3 Fms = FssEss * Favg / ( 1.0 - Ems * Favg );
	singleScatter += FssEss;
	multiScatter += Fms * Ems;
}
#if NUM_RECT_AREA_LIGHTS > 0
	void RE_Direct_RectArea_Physical( const in RectAreaLight rectAreaLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
		vec3 normal = geometryNormal;
		vec3 viewDir = geometryViewDir;
		vec3 position = geometryPosition;
		vec3 lightPos = rectAreaLight.position;
		vec3 halfWidth = rectAreaLight.halfWidth;
		vec3 halfHeight = rectAreaLight.halfHeight;
		vec3 lightColor = rectAreaLight.color;
		float roughness = material.roughness;
		vec3 rectCoords[ 4 ];
		rectCoords[ 0 ] = lightPos + halfWidth - halfHeight;		rectCoords[ 1 ] = lightPos - halfWidth - halfHeight;
		rectCoords[ 2 ] = lightPos - halfWidth + halfHeight;
		rectCoords[ 3 ] = lightPos + halfWidth + halfHeight;
		vec2 uv = LTC_Uv( normal, viewDir, roughness );
		vec4 t1 = texture2D( ltc_1, uv );
		vec4 t2 = texture2D( ltc_2, uv );
		mat3 mInv = mat3(
			vec3( t1.x, 0, t1.y ),
			vec3(    0, 1,    0 ),
			vec3( t1.z, 0, t1.w )
		);
		vec3 fresnel = ( material.specularColorBlended * t2.x + ( material.specularF90 - material.specularColorBlended ) * t2.y );
		reflectedLight.directSpecular += lightColor * fresnel * LTC_Evaluate( normal, viewDir, position, mInv, rectCoords );
		reflectedLight.directDiffuse += lightColor * material.diffuseContribution * LTC_Evaluate( normal, viewDir, position, mat3( 1.0 ), rectCoords );
		#ifdef USE_CLEARCOAT
			vec3 Ncc = geometryClearcoatNormal;
			vec2 uvClearcoat = LTC_Uv( Ncc, viewDir, material.clearcoatRoughness );
			vec4 t1Clearcoat = texture2D( ltc_1, uvClearcoat );
			vec4 t2Clearcoat = texture2D( ltc_2, uvClearcoat );
			mat3 mInvClearcoat = mat3(
				vec3( t1Clearcoat.x, 0, t1Clearcoat.y ),
				vec3(             0, 1,             0 ),
				vec3( t1Clearcoat.z, 0, t1Clearcoat.w )
			);
			vec3 fresnelClearcoat = material.clearcoatF0 * t2Clearcoat.x + ( material.clearcoatF90 - material.clearcoatF0 ) * t2Clearcoat.y;
			clearcoatSpecularDirect += lightColor * fresnelClearcoat * LTC_Evaluate( Ncc, viewDir, position, mInvClearcoat, rectCoords );
		#endif
	}
#endif
void RE_Direct_Physical( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	#ifdef USE_CLEARCOAT
		float dotNLcc = saturate( dot( geometryClearcoatNormal, directLight.direction ) );
		vec3 ccIrradiance = dotNLcc * directLight.color;
		clearcoatSpecularDirect += ccIrradiance * BRDF_GGX_Clearcoat( directLight.direction, geometryViewDir, geometryClearcoatNormal, material );
	#endif
	#ifdef USE_SHEEN
 
 		sheenSpecularDirect += irradiance * BRDF_Sheen( directLight.direction, geometryViewDir, geometryNormal, material.sheenColor, material.sheenRoughness );
 
 		float sheenAlbedoV = IBLSheenBRDF( geometryNormal, geometryViewDir, material.sheenRoughness );
 		float sheenAlbedoL = IBLSheenBRDF( geometryNormal, directLight.direction, material.sheenRoughness );
 
 		float sheenEnergyComp = 1.0 - max3( material.sheenColor ) * max( sheenAlbedoV, sheenAlbedoL );
 
 		irradiance *= sheenEnergyComp;
 
 	#endif
	vec3 specularBRDF = BRDF_GGX( directLight.direction, geometryViewDir, geometryNormal, material );
	#ifdef USE_RETROREFLECTION
		vec3 retroViewDir = reflect( - geometryViewDir, geometryNormal );
		vec3 retroSpecularBRDF = BRDF_GGX( directLight.direction, retroViewDir, geometryNormal, material );
		specularBRDF = mix( specularBRDF, retroSpecularBRDF, saturate( material.retroreflectivity ) );
	#endif
	reflectedLight.directSpecular += irradiance * specularBRDF * material.multiScatteringCompensation;
	vec3 halfDir = normalize( directLight.direction + geometryViewDir );
	float dotVH = saturate( dot( geometryViewDir, halfDir ) );
	vec3 F = F_Schlick( material.specularColor, material.specularF90, dotVH );
	#ifdef USE_RETROREFLECTION
		vec3 retroHalfDir = normalize( directLight.direction + retroViewDir );
		float dotRetroVH = saturate( dot( retroViewDir, retroHalfDir ) );
		vec3 retroF = F_Schlick( material.specularColor, material.specularF90, dotRetroVH );
		F = mix( F, retroF, saturate( material.retroreflectivity ) );
	#endif
	#ifdef USE_DIFFUSE_ROUGHNESS
		vec3 diffuseBRDF = BRDF_EON( directLight.direction, geometryViewDir, geometryNormal, material.diffuseColor, material.diffuseRoughness ) * ( 1.0 - material.metalness );
	#else
		vec3 diffuseBRDF = BRDF_Lambert( material.diffuseContribution );
	#endif
	reflectedLight.directDiffuse += irradiance * diffuseBRDF * ( 1.0 - F );
}
void RE_IndirectDiffuse_Physical( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
	vec3 singleScattering = vec3( 0.0 );
	vec3 multiScattering = vec3( 0.0 );
	#ifdef USE_IRIDESCENCE
		computeMultiscatteringIridescence( material.dfg, material.specularColor, material.specularF90, material.iridescence, material.iridescenceF0Dielectric, singleScattering, multiScattering );
	#else
		computeMultiscattering( material.dfg, material.specularColor, material.specularF90, singleScattering, multiScattering );
	#endif
	#ifdef USE_DIFFUSE_ROUGHNESS
		float dotNV = saturate( dot( geometryNormal, geometryViewDir ) );
		vec3 diffuseAlbedo = EON_DirectionalAlbedo( material.diffuseColor, material.diffuseRoughness, dotNV ) * ( 1.0 - material.metalness );
		vec3 diffuse = irradiance * RECIPROCAL_PI * diffuseAlbedo * ( 1.0 - singleScattering - multiScattering );
	#else
		vec3 diffuse = irradiance * BRDF_Lambert( material.diffuseContribution ) * ( 1.0 - singleScattering - multiScattering );
	#endif
	#ifdef USE_SHEEN
		float sheenAlbedo = IBLSheenBRDF( geometryNormal, geometryViewDir, material.sheenRoughness );
		sheenSpecularIndirect += irradiance * material.sheenColor * sheenAlbedo * RECIPROCAL_PI;
		float sheenEnergyComp = 1.0 - max3( material.sheenColor ) * sheenAlbedo;
		diffuse *= sheenEnergyComp;
	#endif
	reflectedLight.indirectDiffuse += diffuse;
}
void RE_IndirectSpecular_Physical( const in vec3 radiance, const in vec3 irradiance, const in vec3 clearcoatRadiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight) {
	#ifdef USE_CLEARCOAT
		clearcoatSpecularIndirect += clearcoatRadiance * EnvironmentBRDF( geometryClearcoatNormal, geometryViewDir, material.clearcoatF0, material.clearcoatF90, material.clearcoatRoughness );
	#endif
	#ifdef USE_SHEEN
		sheenSpecularIndirect += irradiance * material.sheenColor * IBLSheenBRDF( geometryNormal, geometryViewDir, material.sheenRoughness ) * RECIPROCAL_PI;
 	#endif
	vec3 singleScatteringDielectric = vec3( 0.0 );
	vec3 multiScatteringDielectric = vec3( 0.0 );
	vec3 singleScatteringMetallic = vec3( 0.0 );
	vec3 multiScatteringMetallic = vec3( 0.0 );
	#ifdef USE_IRIDESCENCE
		computeMultiscatteringIridescence( material.dfg, material.specularColor, material.specularF90, material.iridescence, material.iridescenceF0Dielectric, singleScatteringDielectric, multiScatteringDielectric );
		computeMultiscatteringIridescence( material.dfg, material.diffuseColor, material.specularF90, material.iridescence, material.iridescenceF0Metallic, singleScatteringMetallic, multiScatteringMetallic );
	#else
		computeMultiscattering( material.dfg, material.specularColor, material.specularF90, singleScatteringDielectric, multiScatteringDielectric );
		computeMultiscattering( material.dfg, material.diffuseColor, material.specularF90, singleScatteringMetallic, multiScatteringMetallic );
	#endif
	vec3 singleScattering = mix( singleScatteringDielectric, singleScatteringMetallic, material.metalness );
	vec3 multiScattering = mix( multiScatteringDielectric, multiScatteringMetallic, material.metalness );
	vec3 totalScatteringDielectric = singleScatteringDielectric + multiScatteringDielectric;
	#ifdef USE_DIFFUSE_ROUGHNESS
		float dotNV = saturate( dot( geometryNormal, geometryViewDir ) );
		vec3 diffuse = EON_DirectionalAlbedo( material.diffuseColor, material.diffuseRoughness, dotNV ) * ( 1.0 - material.metalness ) * ( 1.0 - totalScatteringDielectric );
	#else
		vec3 diffuse = material.diffuseContribution * ( 1.0 - totalScatteringDielectric );
	#endif
	vec3 cosineWeightedIrradiance = irradiance * RECIPROCAL_PI;
	vec3 indirectSpecular = radiance * singleScattering;
	indirectSpecular += multiScattering * cosineWeightedIrradiance;
	vec3 indirectDiffuse = diffuse * cosineWeightedIrradiance;
	#ifdef USE_SHEEN
		float sheenAlbedo = IBLSheenBRDF( geometryNormal, geometryViewDir, material.sheenRoughness );
		float sheenEnergyComp = 1.0 - max3( material.sheenColor ) * sheenAlbedo;
		indirectSpecular *= sheenEnergyComp;
		indirectDiffuse *= sheenEnergyComp;
	#endif
	reflectedLight.indirectSpecular += indirectSpecular;
	reflectedLight.indirectDiffuse += indirectDiffuse;
}
#define RE_Direct				RE_Direct_Physical
#define RE_Direct_RectArea		RE_Direct_RectArea_Physical
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Physical
#define RE_IndirectSpecular		RE_IndirectSpecular_Physical
float computeSpecularOcclusion( const in float dotNV, const in float ambientOcclusion, const in float roughness ) {
	return saturate( pow( dotNV + ambientOcclusion, exp2( - 16.0 * roughness - 1.0 ) ) - 1.0 + ambientOcclusion );
}`,lights_fragment_begin:`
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
		material.iridescenceF0Dielectric = Schlick_to_F0( iridescenceFresnelDielectric, 1.0, dotNVi );
		material.iridescenceF0Metallic = Schlick_to_F0( iridescenceFresnelMetallic, 1.0, dotNVi );
	}
#endif
#ifdef STANDARD
	float dotNVms = saturate( dot( geometryNormal, geometryViewDir ) );
	material.dfg = texture2D( dfgLUT, vec2( material.roughness, dotNVms ) ).rg;
	#if ( NUM_SUN_LIGHTS > 0 || NUM_DIR_LIGHTS > 0 || NUM_POINT_LIGHTS > 0 || NUM_SPOT_LIGHTS > 0 )
		float EssMs = material.dfg.x + material.dfg.y;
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
#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )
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
	#if NUM_LIGHT_PROBE_GRIDS > 0
		vec3 probeWorldPos = ( ( vec4( geometryPosition, 1.0 ) - viewMatrix[ 3 ] ) * viewMatrix ).xyz;
		vec3 probeWorldNormal = transformNormalByInverseViewMatrix( geometryNormal, viewMatrix );
		int probeGrid = - 1;
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_LIGHT_PROBE_GRIDS; i ++ ) {
			if ( isInsideLightProbeGrid( probeWorldPos, probeWorldNormal, probesMin[ i ], probesMax[ i ], probesResolution[ i ] ) ) probeGrid = UNROLLED_LOOP_INDEX;
		}
		#pragma unroll_loop_end
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_LIGHT_PROBE_GRIDS; i ++ ) {
			if ( probeGrid == UNROLLED_LOOP_INDEX ) irradiance += getLightProbeGridIrradiance( probesSH[ i ], probesMin[ i ], probesMax[ i ], probesResolution[ i ], probeWorldPos, probeWorldNormal );
		}
		#pragma unroll_loop_end
	#endif
#endif
#if defined( RE_IndirectSpecular )
	vec3 radiance = vec3( 0.0 );
	vec3 clearcoatRadiance = vec3( 0.0 );
#endif`,lights_fragment_maps:`#if defined( RE_IndirectDiffuse )
	#ifdef USE_LIGHTMAP
		vec4 lightMapTexel = texture2D( lightMap, vLightMapUv );
		vec3 lightMapIrradiance = lightMapTexel.rgb * lightMapIntensity;
		irradiance += lightMapIrradiance;
	#endif
	#if defined( USE_ENVMAP ) && defined( ENVMAP_TYPE_PMREM )
		#if defined( STANDARD ) || defined( LAMBERT ) || defined( PHONG )
			iblIrradiance += getIBLIrradiance( geometryNormal );
		#endif
	#endif
#endif
#if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
	#ifdef USE_ANISOTROPY
		vec3 iblRadiance = getIBLAnisotropyRadiance( geometryViewDir, geometryNormal, material.roughness, material.anisotropyB, material.anisotropy );
	#else
		vec3 iblRadiance = getIBLRadiance( geometryViewDir, geometryNormal, material.roughness );
	#endif
	#ifdef USE_RETROREFLECTION
		#ifdef USE_ANISOTROPY
			vec3 retroIBLRadiance = getIBLAnisotropyRetroRadiance( geometryViewDir, geometryNormal, material.roughness, material.anisotropyB, material.anisotropy );
		#else
			vec3 retroIBLRadiance = getIBLRetroRadiance( geometryViewDir, geometryNormal, material.roughness );
		#endif
		iblRadiance = mix( iblRadiance, retroIBLRadiance, saturate( material.retroreflectivity ) );
	#endif
	radiance += iblRadiance;
	#ifdef USE_CLEARCOAT
		clearcoatRadiance += getIBLRadiance( geometryViewDir, geometryClearcoatNormal, material.clearcoatRoughness );
	#endif
#endif`,lights_fragment_end:`#if defined( RE_IndirectDiffuse )
	#if defined( LAMBERT ) || defined( PHONG )
		irradiance += iblIrradiance;
	#endif
	RE_IndirectDiffuse( irradiance, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif
#if defined( RE_IndirectSpecular )
	RE_IndirectSpecular( radiance, iblIrradiance, clearcoatRadiance, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif`,lightprobes_pars_fragment:`#if NUM_LIGHT_PROBE_GRIDS > 0
uniform highp sampler3D probesSH[ NUM_LIGHT_PROBE_GRIDS ];
uniform vec3 probesMin[ NUM_LIGHT_PROBE_GRIDS ];
uniform vec3 probesMax[ NUM_LIGHT_PROBE_GRIDS ];
uniform vec3 probesResolution[ NUM_LIGHT_PROBE_GRIDS ];
bool isInsideLightProbeGrid( vec3 worldPos, vec3 worldNormal, vec3 probesMin, vec3 probesMax, vec3 probesResolution ) {
	vec3 spacing = ( probesMax - probesMin ) / probesResolution;
	vec3 samplePos = worldPos + worldNormal * spacing * 0.5;
	vec3 margin = spacing * 0.01;
	return all( greaterThanEqual( samplePos, probesMin - margin ) ) && all( lessThanEqual( samplePos, probesMax + margin ) );
}
vec3 getLightProbeGridIrradiance( highp sampler3D probesSH, vec3 probesMin, vec3 probesMax, vec3 probesResolution, vec3 worldPos, vec3 worldNormal ) {
	vec3 res = probesResolution;
	vec3 gridRange = probesMax - probesMin;
	vec3 probeSpacing = gridRange / res;
	vec3 samplePos = worldPos + worldNormal * probeSpacing * 0.5;
	vec3 uvw = clamp( ( samplePos - probesMin ) / gridRange, 0.5 / res, 1.0 - 0.5 / res );
	float nz          = res.z;
	float paddedSlices = nz + 2.0;
	float atlasDepth  = 7.0 * paddedSlices;
	float uvZBase     = uvw.z * nz + 1.0;
	vec4 s0 = texture( probesSH, vec3( uvw.xy, ( uvZBase                       ) / atlasDepth ) );
	vec4 s1 = texture( probesSH, vec3( uvw.xy, ( uvZBase +       paddedSlices   ) / atlasDepth ) );
	vec4 s2 = texture( probesSH, vec3( uvw.xy, ( uvZBase + 2.0 * paddedSlices   ) / atlasDepth ) );
	vec4 s3 = texture( probesSH, vec3( uvw.xy, ( uvZBase + 3.0 * paddedSlices   ) / atlasDepth ) );
	vec4 s4 = texture( probesSH, vec3( uvw.xy, ( uvZBase + 4.0 * paddedSlices   ) / atlasDepth ) );
	vec4 s5 = texture( probesSH, vec3( uvw.xy, ( uvZBase + 5.0 * paddedSlices   ) / atlasDepth ) );
	vec4 s6 = texture( probesSH, vec3( uvw.xy, ( uvZBase + 6.0 * paddedSlices   ) / atlasDepth ) );
	vec3 c0 = s0.xyz;
	vec3 c1 = vec3( s0.w, s1.xy );
	vec3 c2 = vec3( s1.zw, s2.x );
	vec3 c3 = s2.yzw;
	vec3 c4 = s3.xyz;
	vec3 c5 = vec3( s3.w, s4.xy );
	vec3 c6 = vec3( s4.zw, s5.x );
	vec3 c7 = s5.yzw;
	vec3 c8 = s6.xyz;
	float x = worldNormal.x, y = worldNormal.y, z = worldNormal.z;
	vec3 result = c0 * 0.886227;
	result += c1 * 2.0 * 0.511664 * y;
	result += c2 * 2.0 * 0.511664 * z;
	result += c3 * 2.0 * 0.511664 * x;
	result += c4 * 2.0 * 0.429043 * x * y;
	result += c5 * 2.0 * 0.429043 * y * z;
	result += c6 * ( 0.743125 * z * z - 0.247708 );
	result += c7 * 2.0 * 0.429043 * x * z;
	result += c8 * 0.429043 * ( x * x - y * y );
	return max( result, vec3( 0.0 ) );
}
#endif`,logdepthbuf_fragment:`#if defined( USE_LOGARITHMIC_DEPTH_BUFFER )
	gl_FragDepth = vIsPerspective == 0.0 ? gl_FragCoord.z : log2( vFragDepth ) * logDepthBufFC * 0.5;
#endif`,logdepthbuf_pars_fragment:`#if defined( USE_LOGARITHMIC_DEPTH_BUFFER )
	uniform float logDepthBufFC;
	varying float vFragDepth;
	varying float vIsPerspective;
#endif`,logdepthbuf_pars_vertex:`#ifdef USE_LOGARITHMIC_DEPTH_BUFFER
	varying float vFragDepth;
	varying float vIsPerspective;
#endif`,logdepthbuf_vertex:`#ifdef USE_LOGARITHMIC_DEPTH_BUFFER
	vFragDepth = 1.0 + gl_Position.w;
	vIsPerspective = float( isPerspectiveMatrix( projectionMatrix ) );
#endif`,map_fragment:`#ifdef USE_MAP
	vec4 sampledDiffuseColor = texture2D( map, vMapUv );
	#ifdef DECODE_VIDEO_TEXTURE
		sampledDiffuseColor = sRGBTransferEOTF( sampledDiffuseColor );
	#endif
	diffuseColor *= sampledDiffuseColor;
#endif`,map_pars_fragment:`#ifdef USE_MAP
	uniform sampler2D map;
#endif`,map_particle_fragment:`#if defined( USE_MAP ) || defined( USE_ALPHAMAP )
	#if defined( USE_POINTS_UV )
		vec2 uv = vUv;
	#else
		vec2 uv = ( uvTransform * vec3( gl_PointCoord.x, 1.0 - gl_PointCoord.y, 1 ) ).xy;
	#endif
#endif
#ifdef USE_MAP
	diffuseColor *= texture2D( map, uv );
#endif
#ifdef USE_ALPHAMAP
	diffuseColor.a *= texture2D( alphaMap, uv ).g;
#endif`,map_particle_pars_fragment:`#if defined( USE_POINTS_UV )
	varying vec2 vUv;
#else
	#if defined( USE_MAP ) || defined( USE_ALPHAMAP )
		uniform mat3 uvTransform;
	#endif
#endif
#ifdef USE_MAP
	uniform sampler2D map;
#endif
#ifdef USE_ALPHAMAP
	uniform sampler2D alphaMap;
#endif`,metalnessmap_fragment:`float metalnessFactor = metalness;
#ifdef USE_METALNESSMAP
	vec4 texelMetalness = texture2D( metalnessMap, vMetalnessMapUv );
	metalnessFactor *= texelMetalness.b;
#endif`,metalnessmap_pars_fragment:`#ifdef USE_METALNESSMAP
	uniform sampler2D metalnessMap;
#endif`,morphinstance_vertex:`#ifdef USE_INSTANCING_MORPH
	float morphTargetInfluences[ MORPHTARGETS_COUNT ];
	float morphTargetBaseInfluence = texelFetch( morphTexture, ivec2( 0, gl_InstanceID ), 0 ).r;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		morphTargetInfluences[i] =  texelFetch( morphTexture, ivec2( i + 1, gl_InstanceID ), 0 ).r;
	}
#endif`,morphcolor_vertex:`#if defined( USE_MORPHCOLORS )
	#if defined( USE_COLOR_ALPHA )
		vColor *= morphTargetBaseInfluence;
	#elif defined( USE_COLOR )
		vColor.rgb *= morphTargetBaseInfluence;
	#endif
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		#if defined( USE_COLOR_ALPHA )
			if ( morphTargetInfluences[ i ] != 0.0 ) vColor += getMorph( gl_VertexID, i, 2 ) * morphTargetInfluences[ i ];
		#elif defined( USE_COLOR )
			if ( morphTargetInfluences[ i ] != 0.0 ) vColor.rgb += getMorph( gl_VertexID, i, 2 ).rgb * morphTargetInfluences[ i ];
		#endif
	}
#endif`,morphnormal_vertex:`#ifdef USE_MORPHNORMALS
	objectNormal *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		if ( morphTargetInfluences[ i ] != 0.0 ) objectNormal += getMorph( gl_VertexID, i, 1 ).xyz * morphTargetInfluences[ i ];
	}
#endif`,morphtarget_pars_vertex:`#ifdef USE_MORPHTARGETS
	#ifndef USE_INSTANCING_MORPH
		uniform float morphTargetBaseInfluence;
		uniform float morphTargetInfluences[ MORPHTARGETS_COUNT ];
	#endif
	uniform sampler2DArray morphTargetsTexture;
	uniform ivec2 morphTargetsTextureSize;
	vec4 getMorph( const in int vertexIndex, const in int morphTargetIndex, const in int offset ) {
		int texelIndex = vertexIndex * MORPHTARGETS_TEXTURE_STRIDE + offset;
		int y = texelIndex / morphTargetsTextureSize.x;
		int x = texelIndex - y * morphTargetsTextureSize.x;
		ivec3 morphUV = ivec3( x, y, morphTargetIndex );
		return texelFetch( morphTargetsTexture, morphUV, 0 );
	}
#endif`,morphtarget_vertex:`#ifdef USE_MORPHTARGETS
	transformed *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		if ( morphTargetInfluences[ i ] != 0.0 ) transformed += getMorph( gl_VertexID, i, 0 ).xyz * morphTargetInfluences[ i ];
	}
#endif`,normal_fragment_begin:`float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;
#ifdef FLAT_SHADED
	vec3 fdx = dFdx( vViewPosition );
	vec3 fdy = dFdy( vViewPosition );
	vec3 normal = normalize( cross( fdx, fdy ) );
#else
	vec3 normal = normalize( vNormal );
	#ifdef DOUBLE_SIDED
		normal *= faceDirection;
	#endif
#endif
#if defined( USE_NORMALMAP_TANGENTSPACE ) || defined( USE_CLEARCOAT_NORMALMAP ) || defined( USE_ANISOTROPY )
	#ifdef USE_TANGENT
		mat3 tbn = mat3( normalize( vTangent ), normalize( vBitangent ), normal );
	#else
		mat3 tbn = getTangentFrame( - vViewPosition, normal,
		#if defined( USE_NORMALMAP )
			vNormalMapUv
		#elif defined( USE_CLEARCOAT_NORMALMAP )
			vClearcoatNormalMapUv
		#else
			vUv
		#endif
		);
	#endif
	#ifdef DOUBLE_SIDED
		tbn[0] *= faceDirection;
		tbn[1] *= faceDirection;
	#endif
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	#ifdef USE_TANGENT
		mat3 tbn2 = mat3( normalize( vTangent ), normalize( vBitangent ), normal );
	#else
		mat3 tbn2 = getTangentFrame( - vViewPosition, normal, vClearcoatNormalMapUv );
	#endif
	#ifdef DOUBLE_SIDED
		tbn2[0] *= faceDirection;
		tbn2[1] *= faceDirection;
	#endif
#endif
vec3 nonPerturbedNormal = normal;`,normal_fragment_maps:`#ifdef USE_NORMALMAP_OBJECTSPACE
	normal = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;
	#ifdef FLIP_SIDED
		normal = - normal;
	#endif
	#ifdef DOUBLE_SIDED
		normal = normal * faceDirection;
	#endif
	normal = normalize( normalMatrix * normal );
#elif defined( USE_NORMALMAP_TANGENTSPACE )
	vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;
	#if defined( USE_PACKED_NORMALMAP )
		mapN = vec3( mapN.xy, sqrt( saturate( 1.0 - dot( mapN.xy, mapN.xy ) ) ) );
	#endif
	mapN.xy *= normalScale;
	normal = normalize( tbn * mapN );
#elif defined( USE_BUMPMAP )
	normal = perturbNormalArb( - vViewPosition, normal, dHdxy_fwd(), faceDirection );
#endif`,normal_pars_fragment:`#ifndef FLAT_SHADED
	varying vec3 vNormal;
	#ifdef USE_TANGENT
		varying vec3 vTangent;
		varying vec3 vBitangent;
	#endif
#endif`,normal_pars_vertex:`#ifndef FLAT_SHADED
	varying vec3 vNormal;
	#ifdef USE_TANGENT
		varying vec3 vTangent;
		varying vec3 vBitangent;
	#endif
#endif`,normal_vertex:`#ifndef FLAT_SHADED
	vNormal = normalize( transformedNormal );
	#ifdef USE_TANGENT
		vTangent = normalize( transformedTangent );
		vBitangent = normalize( cross( vNormal, vTangent ) * tangent.w );
		#ifdef FLIP_SIDED
			vBitangent = - vBitangent;
		#endif
	#endif
#endif`,normalmap_pars_fragment:`#ifdef USE_NORMALMAP
	uniform sampler2D normalMap;
	uniform vec2 normalScale;
#endif
#ifdef USE_NORMALMAP_OBJECTSPACE
	uniform mat3 normalMatrix;
#endif
#if ! defined ( USE_TANGENT ) && ( defined ( USE_NORMALMAP_TANGENTSPACE ) || defined ( USE_CLEARCOAT_NORMALMAP ) || defined( USE_ANISOTROPY ) )
	mat3 getTangentFrame( vec3 eye_pos, vec3 surf_norm, vec2 uv ) {
		vec3 q0 = dFdx( eye_pos.xyz );
		vec3 q1 = dFdy( eye_pos.xyz );
		vec2 st0 = dFdx( uv.st );
		vec2 st1 = dFdy( uv.st );
		vec3 N = surf_norm;
		vec3 q1perp = cross( q1, N );
		vec3 q0perp = cross( N, q0 );
		vec3 T = q1perp * st0.x + q0perp * st1.x;
		vec3 B = q1perp * st0.y + q0perp * st1.y;
		float det = max( dot( T, T ), dot( B, B ) );
		float scale = ( det == 0.0 ) ? 0.0 : inversesqrt( det );
		return mat3( T * scale, B * scale, N );
	}
#endif`,clearcoat_normal_fragment_begin:`#ifdef USE_CLEARCOAT
	vec3 clearcoatNormal = nonPerturbedNormal;
#endif`,clearcoat_normal_fragment_maps:`#ifdef USE_CLEARCOAT_NORMALMAP
	vec3 clearcoatMapN = texture2D( clearcoatNormalMap, vClearcoatNormalMapUv ).xyz * 2.0 - 1.0;
	clearcoatMapN.xy *= clearcoatNormalScale;
	clearcoatNormal = normalize( tbn2 * clearcoatMapN );
#endif`,clearcoat_pars_fragment:`#ifdef USE_CLEARCOATMAP
	uniform sampler2D clearcoatMap;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	uniform sampler2D clearcoatNormalMap;
	uniform vec2 clearcoatNormalScale;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	uniform sampler2D clearcoatRoughnessMap;
#endif`,iridescence_pars_fragment:`#ifdef USE_IRIDESCENCEMAP
	uniform sampler2D iridescenceMap;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	uniform sampler2D iridescenceThicknessMap;
#endif`,opaque_fragment:`#ifdef OPAQUE
diffuseColor.a = 1.0;
#endif
#ifdef USE_TRANSMISSION
diffuseColor.a *= material.transmissionAlpha;
#endif
gl_FragColor = vec4( outgoingLight, diffuseColor.a );`,packing:`vec3 packNormalToRGB( const in vec3 normal ) {
	return normalize( normal ) * 0.5 + 0.5;
}
vec3 unpackRGBToNormal( const in vec3 rgb ) {
	return 2.0 * rgb.xyz - 1.0;
}
const float PackUpscale = 256. / 255.;const float UnpackDownscale = 255. / 256.;const float ShiftRight8 = 1. / 256.;
const float Inv255 = 1. / 255.;
const vec4 PackFactors = vec4( 1.0, 256.0, 256.0 * 256.0, 256.0 * 256.0 * 256.0 );
const vec2 UnpackFactors2 = vec2( UnpackDownscale, 1.0 / PackFactors.g );
const vec3 UnpackFactors3 = vec3( UnpackDownscale / PackFactors.rg, 1.0 / PackFactors.b );
const vec4 UnpackFactors4 = vec4( UnpackDownscale / PackFactors.rgb, 1.0 / PackFactors.a );
vec4 packDepthToRGBA( const in float v ) {
	if( v <= 0.0 )
		return vec4( 0., 0., 0., 0. );
	if( v >= 1.0 )
		return vec4( 1., 1., 1., 1. );
	float vuf;
	float af = modf( v * PackFactors.a, vuf );
	float bf = modf( vuf * ShiftRight8, vuf );
	float gf = modf( vuf * ShiftRight8, vuf );
	return vec4( vuf * Inv255, gf * PackUpscale, bf * PackUpscale, af );
}
vec3 packDepthToRGB( const in float v ) {
	if( v <= 0.0 )
		return vec3( 0., 0., 0. );
	if( v >= 1.0 )
		return vec3( 1., 1., 1. );
	float vuf;
	float bf = modf( v * PackFactors.b, vuf );
	float gf = modf( vuf * ShiftRight8, vuf );
	return vec3( vuf * Inv255, gf * PackUpscale, bf );
}
vec2 packDepthToRG( const in float v ) {
	if( v <= 0.0 )
		return vec2( 0., 0. );
	if( v >= 1.0 )
		return vec2( 1., 1. );
	float vuf;
	float gf = modf( v * 256., vuf );
	return vec2( vuf * Inv255, gf );
}
float unpackRGBAToDepth( const in vec4 v ) {
	return dot( v, UnpackFactors4 );
}
float unpackRGBToDepth( const in vec3 v ) {
	return dot( v, UnpackFactors3 );
}
float unpackRGToDepth( const in vec2 v ) {
	return v.r * UnpackFactors2.r + v.g * UnpackFactors2.g;
}
vec4 pack2HalfToRGBA( const in vec2 v ) {
	vec4 r = vec4( v.x, fract( v.x * 255.0 ), v.y, fract( v.y * 255.0 ) );
	return vec4( r.x - r.y / 255.0, r.y, r.z - r.w / 255.0, r.w );
}
vec2 unpackRGBATo2Half( const in vec4 v ) {
	return vec2( v.x + ( v.y / 255.0 ), v.z + ( v.w / 255.0 ) );
}
float viewZToOrthographicDepth( const in float viewZ, const in float near, const in float far ) {
	return ( viewZ + near ) / ( near - far );
}
float orthographicDepthToViewZ( const in float depth, const in float near, const in float far ) {
	#ifdef USE_REVERSED_DEPTH_BUFFER
	
		return depth * ( far - near ) - far;
	#else
		return depth * ( near - far ) - near;
	#endif
}
float viewZToPerspectiveDepth( const in float viewZ, const in float near, const in float far ) {
	return ( ( near + viewZ ) * far ) / ( ( far - near ) * viewZ );
}
float perspectiveDepthToViewZ( const in float depth, const in float near, const in float far ) {
	
	#ifdef USE_REVERSED_DEPTH_BUFFER
		return ( near * far ) / ( ( near - far ) * depth - near );
	#else
		return ( near * far ) / ( ( far - near ) * depth - far );
	#endif
}`,premultiplied_alpha_fragment:`#ifdef PREMULTIPLIED_ALPHA
	gl_FragColor.rgb *= gl_FragColor.a;
#endif`,project_vertex:`vec4 mvPosition = vec4( transformed, 1.0 );
#ifdef USE_BATCHING
	mvPosition = batchingMatrix * mvPosition;
#endif
#ifdef USE_INSTANCING
	mvPosition = instanceMatrix * mvPosition;
#endif
mvPosition = modelViewMatrix * mvPosition;
gl_Position = projectionMatrix * mvPosition;`,dithering_fragment:`#ifdef DITHERING
	gl_FragColor.rgb = dithering( gl_FragColor.rgb );
#endif`,dithering_pars_fragment:`#ifdef DITHERING
	vec3 dithering( vec3 color ) {
		float grid_position = rand( gl_FragCoord.xy );
		vec3 dither_shift_RGB = vec3( 0.25 / 255.0, -0.25 / 255.0, 0.25 / 255.0 );
		dither_shift_RGB = mix( 2.0 * dither_shift_RGB, -2.0 * dither_shift_RGB, grid_position );
		return color + dither_shift_RGB;
	}
#endif`,roughnessmap_fragment:`float roughnessFactor = roughness;
#ifdef USE_ROUGHNESSMAP
	vec4 texelRoughness = texture2D( roughnessMap, vRoughnessMapUv );
	roughnessFactor *= texelRoughness.g;
#endif`,roughnessmap_pars_fragment:`#ifdef USE_ROUGHNESSMAP
	uniform sampler2D roughnessMap;
#endif`,shadowmap_pars_fragment:`#if NUM_SPOT_LIGHT_COORDS > 0
	varying vec4 vSpotLightCoord[ NUM_SPOT_LIGHT_COORDS ];
#endif
#if NUM_SPOT_LIGHT_MAPS > 0
	uniform sampler2D spotLightMap[ NUM_SPOT_LIGHT_MAPS ];
#endif
#ifdef USE_SHADOWMAP
	#if NUM_SUN_LIGHT_SHADOWS > 0
		#define SUN_LIGHT_CASCADES 2
		#if defined( SHADOWMAP_TYPE_PCF )
			uniform sampler2DShadow sunShadowMap[ NUM_SUN_LIGHT_SHADOWS ];
		#else
			uniform sampler2D sunShadowMap[ NUM_SUN_LIGHT_SHADOWS ];
		#endif
		uniform mat4 sunShadowMatrix[ NUM_SUN_LIGHT_SHADOWS * SUN_LIGHT_CASCADES ];
		uniform vec4 sunShadowCascade[ NUM_SUN_LIGHT_SHADOWS * SUN_LIGHT_CASCADES ];
		varying vec4 vSunShadowWorldPosition;
		varying vec3 vSunShadowWorldNormal;
		struct SunLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform SunLightShadow sunLightShadows[ NUM_SUN_LIGHT_SHADOWS ];
	#endif
	#if NUM_DIR_LIGHT_SHADOWS > 0
		#if defined( SHADOWMAP_TYPE_PCF )
			uniform sampler2DShadow directionalShadowMap[ NUM_DIR_LIGHT_SHADOWS ];
		#else
			uniform sampler2D directionalShadowMap[ NUM_DIR_LIGHT_SHADOWS ];
		#endif
		varying vec4 vDirectionalShadowCoord[ NUM_DIR_LIGHT_SHADOWS ];
		struct DirectionalLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform DirectionalLightShadow directionalLightShadows[ NUM_DIR_LIGHT_SHADOWS ];
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
		#if defined( SHADOWMAP_TYPE_PCF )
			uniform sampler2DShadow spotShadowMap[ NUM_SPOT_LIGHT_SHADOWS ];
		#else
			uniform sampler2D spotShadowMap[ NUM_SPOT_LIGHT_SHADOWS ];
		#endif
		struct SpotLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform SpotLightShadow spotLightShadows[ NUM_SPOT_LIGHT_SHADOWS ];
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		#if defined( SHADOWMAP_TYPE_PCF )
			uniform samplerCubeShadow pointShadowMap[ NUM_POINT_LIGHT_SHADOWS ];
		#elif defined( SHADOWMAP_TYPE_BASIC )
			uniform samplerCube pointShadowMap[ NUM_POINT_LIGHT_SHADOWS ];
		#endif
		varying vec4 vPointShadowCoord[ NUM_POINT_LIGHT_SHADOWS ];
		struct PointLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
			float shadowCameraNear;
			float shadowCameraFar;
		};
		uniform PointLightShadow pointLightShadows[ NUM_POINT_LIGHT_SHADOWS ];
	#endif
	#if defined( SHADOWMAP_TYPE_PCF )
		float interleavedGradientNoise( vec2 position ) {
			return fract( 52.9829189 * fract( dot( position, vec2( 0.06711056, 0.00583715 ) ) ) );
		}
		vec2 vogelDiskSample( int sampleIndex, int samplesCount, float phi ) {
			const float goldenAngle = 2.399963229728653;
			float r = sqrt( ( float( sampleIndex ) + 0.5 ) / float( samplesCount ) );
			float theta = float( sampleIndex ) * goldenAngle + phi;
			return vec2( cos( theta ), sin( theta ) ) * r;
		}
	#endif
	#if defined( SHADOWMAP_TYPE_PCF )
		float getShadow( sampler2DShadow shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
			float shadow = 1.0;
			shadowCoord.xyz /= shadowCoord.w;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				shadowCoord.z -= shadowBias;
			#else
				shadowCoord.z += shadowBias;
			#endif
			bool inFrustum = shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 && shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0;
			bool frustumTest = inFrustum && shadowCoord.z <= 1.0;
			if ( frustumTest ) {
				vec2 texelSize = vec2( 1.0 ) / shadowMapSize;
				vec2 radius = shadowRadius * texelSize;
				float phi = interleavedGradientNoise( gl_FragCoord.xy ) * PI2;
				shadow = (
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 0, 5, phi ) * radius, shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 1, 5, phi ) * radius, shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 2, 5, phi ) * radius, shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 3, 5, phi ) * radius, shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 4, 5, phi ) * radius, shadowCoord.z ) )
				) * 0.2;
			}
			return mix( 1.0, shadow, shadowIntensity );
		}
	#elif defined( SHADOWMAP_TYPE_VSM )
		float getShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
			float shadow = 1.0;
			shadowCoord.xyz /= shadowCoord.w;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				shadowCoord.z -= shadowBias;
			#else
				shadowCoord.z += shadowBias;
			#endif
			bool inFrustum = shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 && shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0;
			bool frustumTest = inFrustum && shadowCoord.z <= 1.0;
			if ( frustumTest ) {
				vec2 distribution = texture2D( shadowMap, shadowCoord.xy ).rg;
				float mean = distribution.x;
				float variance = distribution.y * distribution.y;
				#ifdef USE_REVERSED_DEPTH_BUFFER
					float hard_shadow = step( mean, shadowCoord.z );
				#else
					float hard_shadow = step( shadowCoord.z, mean );
				#endif
				
				if ( hard_shadow == 1.0 ) {
					shadow = 1.0;
				} else {
					variance = max( variance, 0.0000001 );
					float d = shadowCoord.z - mean;
					float p_max = variance / ( variance + d * d );
					p_max = clamp( ( p_max - 0.3 ) / 0.65, 0.0, 1.0 );
					shadow = max( hard_shadow, p_max );
				}
			}
			return mix( 1.0, shadow, shadowIntensity );
		}
	#else
		float getShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
			float shadow = 1.0;
			shadowCoord.xyz /= shadowCoord.w;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				shadowCoord.z -= shadowBias;
			#else
				shadowCoord.z += shadowBias;
			#endif
			bool inFrustum = shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 && shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0;
			bool frustumTest = inFrustum && shadowCoord.z <= 1.0;
			if ( frustumTest ) {
				float depth = texture2D( shadowMap, shadowCoord.xy ).r;
				#ifdef USE_REVERSED_DEPTH_BUFFER
					shadow = step( depth, shadowCoord.z );
				#else
					shadow = step( shadowCoord.z, depth );
				#endif
			}
			return mix( 1.0, shadow, shadowIntensity );
		}
	#endif
	#if NUM_SUN_LIGHT_SHADOWS > 0
		float getSunShadow(
			#if defined( SHADOWMAP_TYPE_PCF )
				sampler2DShadow shadowMap,
			#else
				sampler2D shadowMap,
			#endif
			SunLightShadow sunLightShadow,
			int shadowIndex
		) {
			vec4 shadowWorldPosition = vec4( vSunShadowWorldPosition.xyz + vSunShadowWorldNormal * sunLightShadow.shadowNormalBias, 1.0 );
			float viewDepth = vSunShadowWorldPosition.w;
			int cascadeOffset = shadowIndex * SUN_LIGHT_CASCADES;
			float shadow = 1.0;
			for ( int i = SUN_LIGHT_CASCADES - 1; i >= 0; i -- ) {
				vec4 cascade = sunShadowCascade[ cascadeOffset + i ];
				if ( viewDepth >= cascade.x && viewDepth < cascade.y ) {
					float cascadeShadow = getShadow(
						shadowMap,
						sunLightShadow.shadowMapSize,
						sunLightShadow.shadowIntensity,
						sunLightShadow.shadowBias,
						sunLightShadow.shadowRadius,
						sunShadowMatrix[ cascadeOffset + i ] * shadowWorldPosition
					);
					shadow = mix( cascadeShadow, shadow, smoothstep( cascade.z, cascade.y, viewDepth ) );
				}
			}
			return shadow;
		}
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
	#if defined( SHADOWMAP_TYPE_PCF )
	float getPointShadow( samplerCubeShadow shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord, float shadowCameraNear, float shadowCameraFar ) {
		float shadow = 1.0;
		vec3 lightToPosition = shadowCoord.xyz;
		vec3 bd3D = normalize( lightToPosition );
		vec3 absVec = abs( lightToPosition );
		float viewSpaceZ = max( max( absVec.x, absVec.y ), absVec.z );
		if ( viewSpaceZ - shadowCameraFar <= 0.0 && viewSpaceZ - shadowCameraNear >= 0.0 ) {
			float lightDistance = length( lightToPosition );
			float depthRange = shadowCameraFar - shadowCameraNear;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				float depthA = - shadowCameraNear / depthRange - shadowBias;
				float depthB = shadowCameraNear * shadowCameraFar / ( depthRange * lightDistance );
			#else
				float depthA = shadowCameraFar / depthRange + shadowBias;
				float depthB = - shadowCameraNear * shadowCameraFar / ( depthRange * lightDistance );
			#endif
			float texelSize = shadowRadius / shadowMapSize.x;
			vec3 absDir = abs( bd3D );
			vec3 tangent = absDir.x > absDir.z ? vec3( 0.0, 1.0, 0.0 ) : vec3( 1.0, 0.0, 0.0 );
			tangent = normalize( cross( bd3D, tangent ) );
			vec3 bitangent = cross( bd3D, tangent );
			float phi = interleavedGradientNoise( gl_FragCoord.xy ) * PI2;
			shadow = 0.0;
			for ( int i = 0; i < 5; i ++ ) {
				vec2 offset = vogelDiskSample( i, 5, phi );
				vec3 direction = bd3D + ( tangent * offset.x + bitangent * offset.y ) * texelSize;
				vec3 absDirection = abs( direction );
				float dp = depthA + depthB / max( max( absDirection.x, absDirection.y ), absDirection.z );
				shadow += texture( shadowMap, vec4( direction, dp ) );
			}
			shadow *= 0.2;
		}
		return mix( 1.0, shadow, shadowIntensity );
	}
	#elif defined( SHADOWMAP_TYPE_BASIC )
	float getPointShadow( samplerCube shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord, float shadowCameraNear, float shadowCameraFar ) {
		float shadow = 1.0;
		vec3 lightToPosition = shadowCoord.xyz;
		vec3 absVec = abs( lightToPosition );
		float viewSpaceZ = max( max( absVec.x, absVec.y ), absVec.z );
		if ( viewSpaceZ - shadowCameraFar <= 0.0 && viewSpaceZ - shadowCameraNear >= 0.0 ) {
			float dp = ( shadowCameraFar * ( viewSpaceZ - shadowCameraNear ) ) / ( viewSpaceZ * ( shadowCameraFar - shadowCameraNear ) );
			dp += shadowBias;
			vec3 bd3D = normalize( lightToPosition );
			float depth = textureCube( shadowMap, bd3D ).r;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				depth = 1.0 - depth;
			#endif
			shadow = step( dp, depth );
		}
		return mix( 1.0, shadow, shadowIntensity );
	}
	#endif
	#endif
#endif`,shadowmap_pars_vertex:`#if NUM_SPOT_LIGHT_COORDS > 0
	uniform mat4 spotLightMatrix[ NUM_SPOT_LIGHT_COORDS ];
	varying vec4 vSpotLightCoord[ NUM_SPOT_LIGHT_COORDS ];
#endif
#ifdef USE_SHADOWMAP
	#if NUM_SUN_LIGHT_SHADOWS > 0
		varying vec4 vSunShadowWorldPosition;
		varying vec3 vSunShadowWorldNormal;
	#endif
	#if NUM_DIR_LIGHT_SHADOWS > 0
		uniform mat4 directionalShadowMatrix[ NUM_DIR_LIGHT_SHADOWS ];
		varying vec4 vDirectionalShadowCoord[ NUM_DIR_LIGHT_SHADOWS ];
		struct DirectionalLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform DirectionalLightShadow directionalLightShadows[ NUM_DIR_LIGHT_SHADOWS ];
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
		struct SpotLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform SpotLightShadow spotLightShadows[ NUM_SPOT_LIGHT_SHADOWS ];
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		uniform mat4 pointShadowMatrix[ NUM_POINT_LIGHT_SHADOWS ];
		varying vec4 vPointShadowCoord[ NUM_POINT_LIGHT_SHADOWS ];
		struct PointLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
			float shadowCameraNear;
			float shadowCameraFar;
		};
		uniform PointLightShadow pointLightShadows[ NUM_POINT_LIGHT_SHADOWS ];
	#endif
#endif`,shadowmap_vertex:`#if ( defined( USE_SHADOWMAP ) && ( NUM_DIR_LIGHT_SHADOWS > 0 || NUM_SUN_LIGHT_SHADOWS > 0 || NUM_POINT_LIGHT_SHADOWS > 0 ) ) || ( NUM_SPOT_LIGHT_COORDS > 0 )
	#ifdef HAS_NORMAL
		vec3 shadowWorldNormal = transformNormalByInverseViewMatrix( transformedNormal, viewMatrix );
	#else
		vec3 shadowWorldNormal = vec3( 0.0 );
	#endif
	vec4 shadowWorldPosition;
#endif
#if defined( USE_SHADOWMAP )
	#if NUM_SUN_LIGHT_SHADOWS > 0
		vSunShadowWorldPosition = vec4( worldPosition.xyz, - mvPosition.z );
		vSunShadowWorldNormal = shadowWorldNormal;
	#endif
	#if NUM_DIR_LIGHT_SHADOWS > 0
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_DIR_LIGHT_SHADOWS; i ++ ) {
			shadowWorldPosition = worldPosition + vec4( shadowWorldNormal * directionalLightShadows[ i ].shadowNormalBias, 0 );
			vDirectionalShadowCoord[ i ] = directionalShadowMatrix[ i ] * shadowWorldPosition;
		}
		#pragma unroll_loop_end
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_POINT_LIGHT_SHADOWS; i ++ ) {
			shadowWorldPosition = worldPosition + vec4( shadowWorldNormal * pointLightShadows[ i ].shadowNormalBias, 0 );
			vPointShadowCoord[ i ] = pointShadowMatrix[ i ] * shadowWorldPosition;
		}
		#pragma unroll_loop_end
	#endif
#endif
#if NUM_SPOT_LIGHT_COORDS > 0
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHT_COORDS; i ++ ) {
		shadowWorldPosition = worldPosition;
		#if ( defined( USE_SHADOWMAP ) && UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
			shadowWorldPosition.xyz += shadowWorldNormal * spotLightShadows[ i ].shadowNormalBias;
		#endif
		vSpotLightCoord[ i ] = spotLightMatrix[ i ] * shadowWorldPosition;
	}
	#pragma unroll_loop_end
#endif`,shadowmask_pars_fragment:`float getShadowMask() {
	float shadow = 1.0;
	#ifdef USE_SHADOWMAP
	#if NUM_SUN_LIGHT_SHADOWS > 0
	SunLightShadow sunLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SUN_LIGHT_SHADOWS; i ++ ) {
		sunLight = sunLightShadows[ i ];
		shadow *= receiveShadow ? getSunShadow( sunShadowMap[ i ], sunLight, UNROLLED_LOOP_INDEX ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#if NUM_DIR_LIGHT_SHADOWS > 0
	DirectionalLightShadow directionalLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_DIR_LIGHT_SHADOWS; i ++ ) {
		directionalLight = directionalLightShadows[ i ];
		shadow *= receiveShadow ? getShadow( directionalShadowMap[ i ], directionalLight.shadowMapSize, directionalLight.shadowIntensity, directionalLight.shadowBias, directionalLight.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
	SpotLightShadow spotLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHT_SHADOWS; i ++ ) {
		spotLight = spotLightShadows[ i ];
		shadow *= receiveShadow ? getShadow( spotShadowMap[ i ], spotLight.shadowMapSize, spotLight.shadowIntensity, spotLight.shadowBias, spotLight.shadowRadius, vSpotLightCoord[ i ] ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0 && ( defined( SHADOWMAP_TYPE_PCF ) || defined( SHADOWMAP_TYPE_BASIC ) )
	PointLightShadow pointLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_POINT_LIGHT_SHADOWS; i ++ ) {
		pointLight = pointLightShadows[ i ];
		shadow *= receiveShadow ? getPointShadow( pointShadowMap[ i ], pointLight.shadowMapSize, pointLight.shadowIntensity, pointLight.shadowBias, pointLight.shadowRadius, vPointShadowCoord[ i ], pointLight.shadowCameraNear, pointLight.shadowCameraFar ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#endif
	return shadow;
}`,skinbase_vertex:`#ifdef USE_SKINNING
	mat4 boneMatX = getBoneMatrix( skinIndex.x );
	mat4 boneMatY = getBoneMatrix( skinIndex.y );
	mat4 boneMatZ = getBoneMatrix( skinIndex.z );
	mat4 boneMatW = getBoneMatrix( skinIndex.w );
#endif`,skinning_pars_vertex:`#ifdef USE_SKINNING
	uniform mat4 bindMatrix;
	uniform mat4 bindMatrixInverse;
	uniform highp sampler2D boneTexture;
	mat4 getBoneMatrix( const in float i ) {
		int size = textureSize( boneTexture, 0 ).x;
		int j = int( i ) * 4;
		int x = j % size;
		int y = j / size;
		vec4 v1 = texelFetch( boneTexture, ivec2( x, y ), 0 );
		vec4 v2 = texelFetch( boneTexture, ivec2( x + 1, y ), 0 );
		vec4 v3 = texelFetch( boneTexture, ivec2( x + 2, y ), 0 );
		vec4 v4 = texelFetch( boneTexture, ivec2( x + 3, y ), 0 );
		return mat4( v1, v2, v3, v4 );
	}
#endif`,skinning_vertex:`#ifdef USE_SKINNING
	vec4 skinVertex = bindMatrix * vec4( transformed, 1.0 );
	vec4 skinned = vec4( 0.0 );
	skinned += boneMatX * skinVertex * skinWeight.x;
	skinned += boneMatY * skinVertex * skinWeight.y;
	skinned += boneMatZ * skinVertex * skinWeight.z;
	skinned += boneMatW * skinVertex * skinWeight.w;
	transformed = ( bindMatrixInverse * skinned ).xyz;
#endif`,skinnormal_vertex:`#ifdef USE_SKINNING
	mat4 skinMatrix = mat4( 0.0 );
	skinMatrix += skinWeight.x * boneMatX;
	skinMatrix += skinWeight.y * boneMatY;
	skinMatrix += skinWeight.z * boneMatZ;
	skinMatrix += skinWeight.w * boneMatW;
	skinMatrix = bindMatrixInverse * skinMatrix * bindMatrix;
	objectNormal = vec4( skinMatrix * vec4( objectNormal, 0.0 ) ).xyz;
	#ifdef USE_TANGENT
		objectTangent = vec4( skinMatrix * vec4( objectTangent, 0.0 ) ).xyz;
	#endif
#endif`,specularmap_fragment:`float specularStrength;
#ifdef USE_SPECULARMAP
	vec4 texelSpecular = texture2D( specularMap, vSpecularMapUv );
	specularStrength = texelSpecular.r;
#else
	specularStrength = 1.0;
#endif`,specularmap_pars_fragment:`#ifdef USE_SPECULARMAP
	uniform sampler2D specularMap;
#endif`,tonemapping_fragment:`#if defined( TONE_MAPPING )
	gl_FragColor.rgb = toneMapping( gl_FragColor.rgb );
#endif`,tonemapping_pars_fragment:`#ifndef saturate
#define saturate( a ) clamp( a, 0.0, 1.0 )
#endif
uniform float toneMappingExposure;
vec3 LinearToneMapping( vec3 color ) {
	return saturate( toneMappingExposure * color );
}
vec3 ReinhardToneMapping( vec3 color ) {
	color *= toneMappingExposure;
	return saturate( color / ( vec3( 1.0 ) + color ) );
}
vec3 CineonToneMapping( vec3 color ) {
	color *= toneMappingExposure;
	color = max( vec3( 0.0 ), color - 0.004 );
	return pow( ( color * ( 6.2 * color + 0.5 ) ) / ( color * ( 6.2 * color + 1.7 ) + 0.06 ), vec3( 2.2 ) );
}
vec3 RRTAndODTFit( vec3 v ) {
	vec3 a = v * ( v + 0.0245786 ) - 0.000090537;
	vec3 b = v * ( 0.983729 * v + 0.4329510 ) + 0.238081;
	return a / b;
}
vec3 ACESFilmicToneMapping( vec3 color ) {
	const mat3 ACESInputMat = mat3(
		vec3( 0.59719, 0.07600, 0.02840 ),		vec3( 0.35458, 0.90834, 0.13383 ),
		vec3( 0.04823, 0.01566, 0.83777 )
	);
	const mat3 ACESOutputMat = mat3(
		vec3(  1.60475, -0.10208, -0.00327 ),		vec3( -0.53108,  1.10813, -0.07276 ),
		vec3( -0.07367, -0.00605,  1.07602 )
	);
	color *= toneMappingExposure / 0.6;
	color = ACESInputMat * color;
	color = RRTAndODTFit( color );
	color = ACESOutputMat * color;
	return saturate( color );
}
const mat3 LINEAR_REC2020_TO_LINEAR_SRGB = mat3(
	vec3( 1.6605, - 0.1246, - 0.0182 ),
	vec3( - 0.5876, 1.1329, - 0.1006 ),
	vec3( - 0.0728, - 0.0083, 1.1187 )
);
const mat3 LINEAR_SRGB_TO_LINEAR_REC2020 = mat3(
	vec3( 0.6274, 0.0691, 0.0164 ),
	vec3( 0.3293, 0.9195, 0.0880 ),
	vec3( 0.0433, 0.0113, 0.8956 )
);
vec3 agxDefaultContrastApprox( vec3 x ) {
	vec3 x2 = x * x;
	vec3 x4 = x2 * x2;
	return + 15.5 * x4 * x2
		- 40.14 * x4 * x
		+ 31.96 * x4
		- 6.868 * x2 * x
		+ 0.4298 * x2
		+ 0.1191 * x
		- 0.00232;
}
vec3 AgXToneMapping( vec3 color ) {
	const mat3 AgXInsetMatrix = mat3(
		vec3( 0.856627153315983, 0.137318972929847, 0.11189821299995 ),
		vec3( 0.0951212405381588, 0.761241990602591, 0.0767994186031903 ),
		vec3( 0.0482516061458583, 0.101439036467562, 0.811302368396859 )
	);
	const mat3 AgXOutsetMatrix = mat3(
		vec3( 1.1271005818144368, - 0.1413297634984383, - 0.14132976349843826 ),
		vec3( - 0.11060664309660323, 1.157823702216272, - 0.11060664309660294 ),
		vec3( - 0.016493938717834573, - 0.016493938717834257, 1.2519364065950405 )
	);
	const float AgxMinEv = - 12.47393;	const float AgxMaxEv = 4.026069;
	color *= toneMappingExposure;
	color = LINEAR_SRGB_TO_LINEAR_REC2020 * color;
	color = AgXInsetMatrix * color;
	color = max( color, 1e-10 );	color = log2( color );
	color = ( color - AgxMinEv ) / ( AgxMaxEv - AgxMinEv );
	color = clamp( color, 0.0, 1.0 );
	color = agxDefaultContrastApprox( color );
	color = AgXOutsetMatrix * color;
	color = pow( max( vec3( 0.0 ), color ), vec3( 2.2 ) );
	color = LINEAR_REC2020_TO_LINEAR_SRGB * color;
	color = clamp( color, 0.0, 1.0 );
	return color;
}
vec3 NeutralToneMapping( vec3 color ) {
	const float StartCompression = 0.8 - 0.04;
	const float Desaturation = 0.15;
	color *= toneMappingExposure;
	float x = min( color.r, min( color.g, color.b ) );
	float offset = x < 0.08 ? x - 6.25 * x * x : 0.04;
	color -= offset;
	float peak = max( color.r, max( color.g, color.b ) );
	if ( peak < StartCompression ) return color;
	float d = 1. - StartCompression;
	float newPeak = 1. - d * d / ( peak + d - StartCompression );
	color *= newPeak / peak;
	float g = 1. - 1. / ( Desaturation * ( peak - newPeak ) + 1. );
	return mix( color, vec3( newPeak ), g );
}
vec3 CustomToneMapping( vec3 color ) { return color; }`,transmission_fragment:`#ifdef USE_TRANSMISSION
	material.transmission = transmission;
	material.transmissionAlpha = 1.0;
	material.thickness = thickness;
	material.attenuationDistance = attenuationDistance;
	material.attenuationColor = attenuationColor;
	#ifdef USE_TRANSMISSIONMAP
		material.transmission *= texture2D( transmissionMap, vTransmissionMapUv ).r;
	#endif
	#ifdef USE_THICKNESSMAP
		material.thickness *= texture2D( thicknessMap, vThicknessMapUv ).g;
	#endif
	vec3 pos = vWorldPosition;
	vec3 v = normalize( cameraPosition - pos );
	vec3 n = transformNormalByInverseViewMatrix( normal, viewMatrix );
	vec4 transmitted = getIBLVolumeRefraction(
		n, v, material.roughness, material.diffuseContribution, material.specularColorBlended, material.specularF90,
		pos, modelMatrix, viewMatrix, projectionMatrix, material.dispersion, material.ior, material.thickness,
		material.attenuationColor, material.attenuationDistance );
	material.transmissionAlpha = mix( material.transmissionAlpha, transmitted.a, material.transmission );
	totalDiffuse = mix( totalDiffuse, transmitted.rgb, material.transmission );
#endif`,transmission_pars_fragment:`#ifdef USE_TRANSMISSION
	uniform float transmission;
	uniform float thickness;
	uniform float attenuationDistance;
	uniform vec3 attenuationColor;
	#ifdef USE_TRANSMISSIONMAP
		uniform sampler2D transmissionMap;
	#endif
	#ifdef USE_THICKNESSMAP
		uniform sampler2D thicknessMap;
	#endif
	uniform vec2 transmissionSamplerSize;
	uniform sampler2D transmissionSamplerMap;
	uniform mat4 modelMatrix;
	uniform mat4 projectionMatrix;
	varying vec3 vWorldPosition;
	float w0( float a ) {
		return ( 1.0 / 6.0 ) * ( a * ( a * ( - a + 3.0 ) - 3.0 ) + 1.0 );
	}
	float w1( float a ) {
		return ( 1.0 / 6.0 ) * ( a *  a * ( 3.0 * a - 6.0 ) + 4.0 );
	}
	float w2( float a ){
		return ( 1.0 / 6.0 ) * ( a * ( a * ( - 3.0 * a + 3.0 ) + 3.0 ) + 1.0 );
	}
	float w3( float a ) {
		return ( 1.0 / 6.0 ) * ( a * a * a );
	}
	float g0( float a ) {
		return w0( a ) + w1( a );
	}
	float g1( float a ) {
		return w2( a ) + w3( a );
	}
	float h0( float a ) {
		return - 1.0 + w1( a ) / ( w0( a ) + w1( a ) );
	}
	float h1( float a ) {
		return 1.0 + w3( a ) / ( w2( a ) + w3( a ) );
	}
	vec4 bicubic( sampler2D tex, vec2 uv, vec4 texelSize, float lod ) {
		uv = uv * texelSize.zw + 0.5;
		vec2 iuv = floor( uv );
		vec2 fuv = fract( uv );
		float g0x = g0( fuv.x );
		float g1x = g1( fuv.x );
		float h0x = h0( fuv.x );
		float h1x = h1( fuv.x );
		float h0y = h0( fuv.y );
		float h1y = h1( fuv.y );
		vec2 p0 = ( vec2( iuv.x + h0x, iuv.y + h0y ) - 0.5 ) * texelSize.xy;
		vec2 p1 = ( vec2( iuv.x + h1x, iuv.y + h0y ) - 0.5 ) * texelSize.xy;
		vec2 p2 = ( vec2( iuv.x + h0x, iuv.y + h1y ) - 0.5 ) * texelSize.xy;
		vec2 p3 = ( vec2( iuv.x + h1x, iuv.y + h1y ) - 0.5 ) * texelSize.xy;
		return g0( fuv.y ) * ( g0x * textureLod( tex, p0, lod ) + g1x * textureLod( tex, p1, lod ) ) +
			g1( fuv.y ) * ( g0x * textureLod( tex, p2, lod ) + g1x * textureLod( tex, p3, lod ) );
	}
	vec4 textureBicubic( sampler2D sampler, vec2 uv, float lod ) {
		vec2 fLodSize = vec2( textureSize( sampler, int( lod ) ) );
		vec2 cLodSize = vec2( textureSize( sampler, int( lod + 1.0 ) ) );
		vec2 fLodSizeInv = 1.0 / fLodSize;
		vec2 cLodSizeInv = 1.0 / cLodSize;
		vec4 fSample = bicubic( sampler, uv, vec4( fLodSizeInv, fLodSize ), floor( lod ) );
		vec4 cSample = bicubic( sampler, uv, vec4( cLodSizeInv, cLodSize ), ceil( lod ) );
		return mix( fSample, cSample, fract( lod ) );
	}
	vec3 getVolumeTransmissionRay( const in vec3 n, const in vec3 v, const in float thickness, const in float ior, const in mat4 modelMatrix ) {
		vec3 refractionVector = refract( - v, normalize( n ), 1.0 / ior );
		vec3 modelScale;
		modelScale.x = length( vec3( modelMatrix[ 0 ].xyz ) );
		modelScale.y = length( vec3( modelMatrix[ 1 ].xyz ) );
		modelScale.z = length( vec3( modelMatrix[ 2 ].xyz ) );
		return normalize( refractionVector ) * thickness * modelScale;
	}
	float applyIorToRoughness( const in float roughness, const in float ior ) {
		return roughness * clamp( ior * 2.0 - 2.0, 0.0, 1.0 );
	}
	vec4 getTransmissionSample( const in vec2 fragCoord, const in float roughness, const in float ior ) {
		float lod = log2( transmissionSamplerSize.x ) * applyIorToRoughness( roughness, ior );
		return textureBicubic( transmissionSamplerMap, fragCoord.xy, lod );
	}
	vec3 volumeAttenuation( const in float transmissionDistance, const in vec3 attenuationColor, const in float attenuationDistance ) {
		if ( isinf( attenuationDistance ) ) {
			return vec3( 1.0 );
		} else {
			vec3 attenuationCoefficient = -log( attenuationColor ) / attenuationDistance;
			vec3 transmittance = exp( - attenuationCoefficient * transmissionDistance );			return transmittance;
		}
	}
	vec4 getIBLVolumeRefraction( const in vec3 n, const in vec3 v, const in float roughness, const in vec3 diffuseColor,
		const in vec3 specularColor, const in float specularF90, const in vec3 position, const in mat4 modelMatrix,
		const in mat4 viewMatrix, const in mat4 projMatrix, const in float dispersion, const in float ior, const in float thickness,
		const in vec3 attenuationColor, const in float attenuationDistance ) {
		vec4 transmittedLight;
		vec3 transmittance;
		#ifdef USE_DISPERSION
			float halfSpread = ( ior - 1.0 ) * 0.025 * dispersion;
			vec3 iors = vec3( ior - halfSpread, ior, ior + halfSpread );
			for ( int i = 0; i < 3; i ++ ) {
				vec3 transmissionRay = getVolumeTransmissionRay( n, v, thickness, iors[ i ], modelMatrix );
				vec3 refractedRayExit = position + transmissionRay;
				vec4 ndcPos = projMatrix * viewMatrix * vec4( refractedRayExit, 1.0 );
				vec2 refractionCoords = ndcPos.xy / ndcPos.w;
				refractionCoords += 1.0;
				refractionCoords /= 2.0;
				vec4 transmissionSample = getTransmissionSample( refractionCoords, roughness, iors[ i ] );
				transmittedLight[ i ] = transmissionSample[ i ];
				transmittedLight.a += transmissionSample.a;
				transmittance[ i ] = diffuseColor[ i ] * volumeAttenuation( length( transmissionRay ), attenuationColor, attenuationDistance )[ i ];
			}
			transmittedLight.a /= 3.0;
		#else
			vec3 transmissionRay = getVolumeTransmissionRay( n, v, thickness, ior, modelMatrix );
			vec3 refractedRayExit = position + transmissionRay;
			vec4 ndcPos = projMatrix * viewMatrix * vec4( refractedRayExit, 1.0 );
			vec2 refractionCoords = ndcPos.xy / ndcPos.w;
			refractionCoords += 1.0;
			refractionCoords /= 2.0;
			transmittedLight = getTransmissionSample( refractionCoords, roughness, ior );
			transmittance = diffuseColor * volumeAttenuation( length( transmissionRay ), attenuationColor, attenuationDistance );
		#endif
		vec3 attenuatedColor = transmittance * transmittedLight.rgb;
		vec3 F = EnvironmentBRDF( n, v, specularColor, specularF90, roughness );
		float transmittanceFactor = ( transmittance.r + transmittance.g + transmittance.b ) / 3.0;
		return vec4( ( 1.0 - F ) * attenuatedColor, 1.0 - ( 1.0 - transmittedLight.a ) * transmittanceFactor );
	}
#endif`,uv_pars_fragment:`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	varying vec2 vUv;
#endif
#ifdef USE_MAP
	varying vec2 vMapUv;
#endif
#ifdef USE_ALPHAMAP
	varying vec2 vAlphaMapUv;
#endif
#ifdef USE_LIGHTMAP
	varying vec2 vLightMapUv;
#endif
#ifdef USE_AOMAP
	varying vec2 vAoMapUv;
#endif
#ifdef USE_BUMPMAP
	varying vec2 vBumpMapUv;
#endif
#ifdef USE_NORMALMAP
	varying vec2 vNormalMapUv;
#endif
#ifdef USE_EMISSIVEMAP
	varying vec2 vEmissiveMapUv;
#endif
#ifdef USE_METALNESSMAP
	varying vec2 vMetalnessMapUv;
#endif
#ifdef USE_ROUGHNESSMAP
	varying vec2 vRoughnessMapUv;
#endif
#ifdef USE_DIFFUSE_ROUGHNESSMAP
	varying vec2 vDiffuseRoughnessMapUv;
#endif
#ifdef USE_ANISOTROPYMAP
	varying vec2 vAnisotropyMapUv;
#endif
#ifdef USE_CLEARCOATMAP
	varying vec2 vClearcoatMapUv;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	varying vec2 vClearcoatNormalMapUv;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	varying vec2 vClearcoatRoughnessMapUv;
#endif
#ifdef USE_IRIDESCENCEMAP
	varying vec2 vIridescenceMapUv;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	varying vec2 vIridescenceThicknessMapUv;
#endif
#ifdef USE_SHEEN_COLORMAP
	varying vec2 vSheenColorMapUv;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	varying vec2 vSheenRoughnessMapUv;
#endif
#ifdef USE_SPECULARMAP
	varying vec2 vSpecularMapUv;
#endif
#ifdef USE_SPECULAR_COLORMAP
	varying vec2 vSpecularColorMapUv;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	varying vec2 vSpecularIntensityMapUv;
#endif
#ifdef USE_TRANSMISSIONMAP
	uniform mat3 transmissionMapTransform;
	varying vec2 vTransmissionMapUv;
#endif
#ifdef USE_THICKNESSMAP
	uniform mat3 thicknessMapTransform;
	varying vec2 vThicknessMapUv;
#endif`,uv_pars_vertex:`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	varying vec2 vUv;
#endif
#ifdef USE_MAP
	uniform mat3 mapTransform;
	varying vec2 vMapUv;
#endif
#ifdef USE_ALPHAMAP
	uniform mat3 alphaMapTransform;
	varying vec2 vAlphaMapUv;
#endif
#ifdef USE_LIGHTMAP
	uniform mat3 lightMapTransform;
	varying vec2 vLightMapUv;
#endif
#ifdef USE_AOMAP
	uniform mat3 aoMapTransform;
	varying vec2 vAoMapUv;
#endif
#ifdef USE_BUMPMAP
	uniform mat3 bumpMapTransform;
	varying vec2 vBumpMapUv;
#endif
#ifdef USE_NORMALMAP
	uniform mat3 normalMapTransform;
	varying vec2 vNormalMapUv;
#endif
#ifdef USE_DISPLACEMENTMAP
	uniform mat3 displacementMapTransform;
	varying vec2 vDisplacementMapUv;
#endif
#ifdef USE_EMISSIVEMAP
	uniform mat3 emissiveMapTransform;
	varying vec2 vEmissiveMapUv;
#endif
#ifdef USE_METALNESSMAP
	uniform mat3 metalnessMapTransform;
	varying vec2 vMetalnessMapUv;
#endif
#ifdef USE_ROUGHNESSMAP
	uniform mat3 roughnessMapTransform;
	varying vec2 vRoughnessMapUv;
#endif
#ifdef USE_DIFFUSE_ROUGHNESSMAP
	uniform mat3 diffuseRoughnessMapTransform;
	varying vec2 vDiffuseRoughnessMapUv;
#endif
#ifdef USE_ANISOTROPYMAP
	uniform mat3 anisotropyMapTransform;
	varying vec2 vAnisotropyMapUv;
#endif
#ifdef USE_CLEARCOATMAP
	uniform mat3 clearcoatMapTransform;
	varying vec2 vClearcoatMapUv;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	uniform mat3 clearcoatNormalMapTransform;
	varying vec2 vClearcoatNormalMapUv;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	uniform mat3 clearcoatRoughnessMapTransform;
	varying vec2 vClearcoatRoughnessMapUv;
#endif
#ifdef USE_SHEEN_COLORMAP
	uniform mat3 sheenColorMapTransform;
	varying vec2 vSheenColorMapUv;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	uniform mat3 sheenRoughnessMapTransform;
	varying vec2 vSheenRoughnessMapUv;
#endif
#ifdef USE_IRIDESCENCEMAP
	uniform mat3 iridescenceMapTransform;
	varying vec2 vIridescenceMapUv;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	uniform mat3 iridescenceThicknessMapTransform;
	varying vec2 vIridescenceThicknessMapUv;
#endif
#ifdef USE_SPECULARMAP
	uniform mat3 specularMapTransform;
	varying vec2 vSpecularMapUv;
#endif
#ifdef USE_SPECULAR_COLORMAP
	uniform mat3 specularColorMapTransform;
	varying vec2 vSpecularColorMapUv;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	uniform mat3 specularIntensityMapTransform;
	varying vec2 vSpecularIntensityMapUv;
#endif
#ifdef USE_TRANSMISSIONMAP
	uniform mat3 transmissionMapTransform;
	varying vec2 vTransmissionMapUv;
#endif
#ifdef USE_THICKNESSMAP
	uniform mat3 thicknessMapTransform;
	varying vec2 vThicknessMapUv;
#endif`,uv_vertex:`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	vUv = vec3( uv, 1 ).xy;
#endif
#ifdef USE_MAP
	vMapUv = ( mapTransform * vec3( MAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ALPHAMAP
	vAlphaMapUv = ( alphaMapTransform * vec3( ALPHAMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_LIGHTMAP
	vLightMapUv = ( lightMapTransform * vec3( LIGHTMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_AOMAP
	vAoMapUv = ( aoMapTransform * vec3( AOMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_BUMPMAP
	vBumpMapUv = ( bumpMapTransform * vec3( BUMPMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_NORMALMAP
	vNormalMapUv = ( normalMapTransform * vec3( NORMALMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_DISPLACEMENTMAP
	vDisplacementMapUv = ( displacementMapTransform * vec3( DISPLACEMENTMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_EMISSIVEMAP
	vEmissiveMapUv = ( emissiveMapTransform * vec3( EMISSIVEMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_METALNESSMAP
	vMetalnessMapUv = ( metalnessMapTransform * vec3( METALNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ROUGHNESSMAP
	vRoughnessMapUv = ( roughnessMapTransform * vec3( ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_DIFFUSE_ROUGHNESSMAP
	vDiffuseRoughnessMapUv = ( diffuseRoughnessMapTransform * vec3( DIFFUSE_ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ANISOTROPYMAP
	vAnisotropyMapUv = ( anisotropyMapTransform * vec3( ANISOTROPYMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOATMAP
	vClearcoatMapUv = ( clearcoatMapTransform * vec3( CLEARCOATMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	vClearcoatNormalMapUv = ( clearcoatNormalMapTransform * vec3( CLEARCOAT_NORMALMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	vClearcoatRoughnessMapUv = ( clearcoatRoughnessMapTransform * vec3( CLEARCOAT_ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_IRIDESCENCEMAP
	vIridescenceMapUv = ( iridescenceMapTransform * vec3( IRIDESCENCEMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	vIridescenceThicknessMapUv = ( iridescenceThicknessMapTransform * vec3( IRIDESCENCE_THICKNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SHEEN_COLORMAP
	vSheenColorMapUv = ( sheenColorMapTransform * vec3( SHEEN_COLORMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	vSheenRoughnessMapUv = ( sheenRoughnessMapTransform * vec3( SHEEN_ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULARMAP
	vSpecularMapUv = ( specularMapTransform * vec3( SPECULARMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULAR_COLORMAP
	vSpecularColorMapUv = ( specularColorMapTransform * vec3( SPECULAR_COLORMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	vSpecularIntensityMapUv = ( specularIntensityMapTransform * vec3( SPECULAR_INTENSITYMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_TRANSMISSIONMAP
	vTransmissionMapUv = ( transmissionMapTransform * vec3( TRANSMISSIONMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_THICKNESSMAP
	vThicknessMapUv = ( thicknessMapTransform * vec3( THICKNESSMAP_UV, 1 ) ).xy;
#endif`,worldpos_vertex:`#if defined( USE_ENVMAP ) || defined( DISTANCE ) || defined ( USE_SHADOWMAP ) || defined ( USE_TRANSMISSION ) || NUM_SPOT_LIGHT_COORDS > 0
	vec4 worldPosition = vec4( transformed, 1.0 );
	#ifdef USE_BATCHING
		worldPosition = batchingMatrix * worldPosition;
	#endif
	#ifdef USE_INSTANCING
		worldPosition = instanceMatrix * worldPosition;
	#endif
	worldPosition = modelMatrix * worldPosition;
#endif`,background_vert:`varying vec2 vUv;
uniform mat3 uvTransform;
void main() {
	vUv = ( uvTransform * vec3( uv, 1 ) ).xy;
	gl_Position = vec4( position.xy, 1.0, 1.0 );
}`,background_frag:`uniform sampler2D t2D;
uniform float backgroundIntensity;
varying vec2 vUv;
void main() {
	vec4 texColor = texture2D( t2D, vUv );
	#ifdef DECODE_VIDEO_TEXTURE
		texColor = vec4( mix( pow( texColor.rgb * 0.9478672986 + vec3( 0.0521327014 ), vec3( 2.4 ) ), texColor.rgb * 0.0773993808, vec3( lessThanEqual( texColor.rgb, vec3( 0.04045 ) ) ) ), texColor.w );
	#endif
	texColor.rgb *= backgroundIntensity;
	gl_FragColor = texColor;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,backgroundCube_vert:`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
	gl_Position.z = gl_Position.w;
}`,backgroundCube_frag:`uniform float backgroundBlurriness;
uniform float backgroundIntensity;
uniform mat3 backgroundRotation;
varying vec3 vWorldDirection;
#include <envmap_common_pars_fragment>
void main() {
	#ifdef ENVMAP_TYPE_PMREM
		vec4 texColor = textureLod( envMap, backgroundRotation * vWorldDirection, roughnessToMip( backgroundBlurriness ) );
	#else
		vec4 texColor = textureCube( envMap, backgroundRotation * vWorldDirection );
	#endif
	texColor.rgb *= backgroundIntensity;
	gl_FragColor = texColor;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,cube_vert:`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
	gl_Position.z = gl_Position.w;
}`,cube_frag:`uniform samplerCube tCube;
uniform float tFlip;
uniform float opacity;
varying vec3 vWorldDirection;
void main() {
	vec4 texColor = textureCube( tCube, vec3( tFlip * vWorldDirection.x, vWorldDirection.yz ) );
	gl_FragColor = texColor;
	gl_FragColor.a *= opacity;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,depth_vert:`#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
varying vec2 vHighPrecisionZW;
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <skinbase_vertex>
	#include <morphinstance_vertex>
	#ifdef USE_DISPLACEMENTMAP
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vHighPrecisionZW = gl_Position.zw;
}`,depth_frag:`#if DEPTH_PACKING == 3200
	uniform float opacity;
#endif
#include <common>
#include <packing>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
varying vec2 vHighPrecisionZW;
void main() {
	vec4 diffuseColor = vec4( 1.0 );
	#include <clipping_planes_fragment>
	#if DEPTH_PACKING == 3200
		diffuseColor.a = opacity;
	#endif
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <logdepthbuf_fragment>
	#ifdef USE_REVERSED_DEPTH_BUFFER
		float fragCoordZ = vHighPrecisionZW[ 0 ] / vHighPrecisionZW[ 1 ];
	#else
		float fragCoordZ = 0.5 * vHighPrecisionZW[ 0 ] / vHighPrecisionZW[ 1 ] + 0.5;
	#endif
	#if DEPTH_PACKING == 3200
		gl_FragColor = vec4( vec3( 1.0 - fragCoordZ ), opacity );
	#elif DEPTH_PACKING == 3201
		gl_FragColor = packDepthToRGBA( fragCoordZ );
	#elif DEPTH_PACKING == 3202
		gl_FragColor = vec4( packDepthToRGB( fragCoordZ ), 1.0 );
	#elif DEPTH_PACKING == 3203
		gl_FragColor = vec4( packDepthToRG( fragCoordZ ), 0.0, 1.0 );
	#endif
}`,distance_vert:`#define DISTANCE
varying vec3 vWorldPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <skinbase_vertex>
	#include <morphinstance_vertex>
	#ifdef USE_DISPLACEMENTMAP
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <worldpos_vertex>
	#include <clipping_planes_vertex>
	vWorldPosition = worldPosition.xyz;
}`,distance_frag:`#define DISTANCE
uniform vec3 referencePosition;
uniform float nearDistance;
uniform float farDistance;
varying vec3 vWorldPosition;
#include <common>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( 1.0 );
	#include <clipping_planes_fragment>
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	float dist = length( vWorldPosition - referencePosition );
	dist = ( dist - nearDistance ) / ( farDistance - nearDistance );
	dist = saturate( dist );
	gl_FragColor = vec4( dist, 0.0, 0.0, 1.0 );
}`,equirect_vert:`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
}`,equirect_frag:`uniform sampler2D tEquirect;
varying vec3 vWorldDirection;
#include <common>
void main() {
	vec3 direction = normalize( vWorldDirection );
	vec2 sampleUV = equirectUv( direction );
	gl_FragColor = texture2D( tEquirect, sampleUV );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,linedashed_vert:`uniform float scale;
attribute float lineDistance;
varying float vLineDistance;
#include <common>
#include <uv_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	vLineDistance = scale * lineDistance;
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
}`,linedashed_frag:`uniform vec3 diffuse;
uniform float opacity;
uniform float dashSize;
uniform float totalSize;
varying float vLineDistance;
#include <common>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	if ( mod( vLineDistance, totalSize ) > dashSize ) {
		discard;
	}
	vec3 outgoingLight = vec3( 0.0 );
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
}`,meshbasic_vert:`#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#if defined ( USE_ENVMAP ) || defined ( USE_SKINNING )
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinbase_vertex>
		#include <skinnormal_vertex>
		#include <defaultnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <fog_vertex>
}`,meshbasic_frag:`uniform vec3 diffuse;
uniform float opacity;
#ifndef FLAT_SHADED
	varying vec3 vNormal;
#endif
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <fog_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	#ifdef USE_LIGHTMAP
		vec4 lightMapTexel = texture2D( lightMap, vLightMapUv );
		reflectedLight.indirectDiffuse += lightMapTexel.rgb * lightMapIntensity * RECIPROCAL_PI;
	#else
		reflectedLight.indirectDiffuse += vec3( 1.0 );
	#endif
	#include <aomap_fragment>
	reflectedLight.indirectDiffuse *= diffuseColor.rgb;
	vec3 outgoingLight = reflectedLight.indirectDiffuse;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,meshlambert_vert:`#define LAMBERT
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,meshlambert_frag:`#define LAMBERT
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float opacity;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <envmap_physical_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_lambert_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_lambert_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,meshmatcap_vert:`#define MATCAP
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <color_pars_vertex>
#include <displacementmap_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
	vViewPosition = - mvPosition.xyz;
}`,meshmatcap_frag:`#define MATCAP
uniform vec3 diffuse;
uniform float opacity;
uniform sampler2D matcap;
varying vec3 vViewPosition;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <normal_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	vec3 viewDir = normalize( vViewPosition );
	vec3 x = normalize( vec3( viewDir.z, 0.0, - viewDir.x ) );
	vec3 y = cross( viewDir, x );
	vec2 uv = vec2( dot( x, normal ), dot( y, normal ) ) * 0.495 + 0.5;
	#ifdef USE_MATCAP
		vec4 matcapColor = texture2D( matcap, uv );
	#else
		vec4 matcapColor = vec4( vec3( mix( 0.2, 0.8, uv.y ) ), 1.0 );
	#endif
	vec3 outgoingLight = diffuseColor.rgb * matcapColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,meshnormal_vert:`#define NORMAL
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	varying vec3 vViewPosition;
#endif
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphinstance_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	vViewPosition = - mvPosition.xyz;
#endif
}`,meshnormal_frag:`#define NORMAL
uniform float opacity;
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	varying vec3 vViewPosition;
#endif
#include <uv_pars_fragment>
#include <normal_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( 0.0, 0.0, 0.0, opacity );
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	gl_FragColor = vec4( normalize( normal ) * 0.5 + 0.5, diffuseColor.a );
	#ifdef OPAQUE
		gl_FragColor.a = 1.0;
	#endif
}`,meshphong_vert:`#define PHONG
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphinstance_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,meshphong_frag:`#define PHONG
uniform vec3 diffuse;
uniform vec3 emissive;
uniform vec3 specular;
uniform float shininess;
uniform float opacity;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <envmap_physical_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_phong_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_phong_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + reflectedLight.directSpecular + reflectedLight.indirectSpecular + totalEmissiveRadiance;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,meshphysical_vert:`#define STANDARD
varying vec3 vViewPosition;
#ifdef USE_TRANSMISSION
	varying vec3 vWorldPosition;
#endif
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
#ifdef USE_TRANSMISSION
	vWorldPosition = worldPosition.xyz;
#endif
}`,meshphysical_frag:`#define STANDARD
#ifdef PHYSICAL
	#define IOR
	#define USE_SPECULAR
#endif
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float roughness;
uniform float metalness;
uniform float opacity;
#ifdef IOR
	uniform float ior;
#endif
#ifdef USE_SPECULAR
	uniform float specularIntensity;
	uniform vec3 specularColor;
	#ifdef USE_SPECULAR_COLORMAP
		uniform sampler2D specularColorMap;
	#endif
	#ifdef USE_SPECULAR_INTENSITYMAP
		uniform sampler2D specularIntensityMap;
	#endif
#endif
#ifdef USE_CLEARCOAT
	uniform float clearcoat;
	uniform float clearcoatRoughness;
#endif
#ifdef USE_DIFFUSE_ROUGHNESS
	uniform float diffuseRoughness;
	#ifdef USE_DIFFUSE_ROUGHNESSMAP
		uniform sampler2D diffuseRoughnessMap;
	#endif
#endif
#ifdef USE_DISPERSION
	uniform float dispersion;
#endif
#ifdef USE_RETROREFLECTION
	uniform float retroreflectivity;
#endif
#ifdef USE_IRIDESCENCE
	uniform float iridescence;
	uniform float iridescenceIOR;
	uniform float iridescenceThicknessMinimum;
	uniform float iridescenceThicknessMaximum;
#endif
#ifdef USE_SHEEN
	uniform vec3 sheenColor;
	uniform float sheenRoughness;
	#ifdef USE_SHEEN_COLORMAP
		uniform sampler2D sheenColorMap;
	#endif
	#ifdef USE_SHEEN_ROUGHNESSMAP
		uniform sampler2D sheenRoughnessMap;
	#endif
#endif
#ifdef USE_ANISOTROPY
	uniform vec2 anisotropyVector;
	#ifdef USE_ANISOTROPYMAP
		uniform sampler2D anisotropyMap;
	#endif
#endif
varying vec3 vViewPosition;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <iridescence_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_physical_pars_fragment>
#include <fog_pars_fragment>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_physical_pars_fragment>
#include <transmission_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <clearcoat_pars_fragment>
#include <iridescence_pars_fragment>
#include <roughnessmap_pars_fragment>
#include <metalnessmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <roughnessmap_fragment>
	#include <metalnessmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <clearcoat_normal_fragment_begin>
	#include <clearcoat_normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_physical_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 totalDiffuse = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;
	vec3 totalSpecular = reflectedLight.directSpecular + reflectedLight.indirectSpecular;
	#include <transmission_fragment>
	vec3 outgoingLight = totalDiffuse + totalSpecular + totalEmissiveRadiance;
	#ifdef USE_SHEEN
 
		outgoingLight = outgoingLight + sheenSpecularDirect + sheenSpecularIndirect;
 
 	#endif
	#ifdef USE_CLEARCOAT
		float dotNVcc = saturate( dot( geometryClearcoatNormal, geometryViewDir ) );
		vec3 Fcc = F_Schlick( material.clearcoatF0, material.clearcoatF90, dotNVcc );
		outgoingLight = outgoingLight * ( 1.0 - material.clearcoat * Fcc ) + ( clearcoatSpecularDirect + clearcoatSpecularIndirect ) * material.clearcoat;
	#endif
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,meshtoon_vert:`#define TOON
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,meshtoon_frag:`#define TOON
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float opacity;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <gradientmap_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_toon_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_toon_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,points_vert:`uniform float size;
uniform float scale;
#include <common>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
#ifdef USE_POINTS_UV
	varying vec2 vUv;
	uniform mat3 uvTransform;
#endif
void main() {
	#ifdef USE_POINTS_UV
		vUv = ( uvTransform * vec3( uv, 1 ) ).xy;
	#endif
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <project_vertex>
	gl_PointSize = size;
	#ifdef USE_SIZEATTENUATION
		bool isPerspective = isPerspectiveMatrix( projectionMatrix );
		if ( isPerspective ) gl_PointSize *= ( scale / - mvPosition.z );
	#endif
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <worldpos_vertex>
	#include <fog_vertex>
}`,points_frag:`uniform vec3 diffuse;
uniform float opacity;
#include <common>
#include <color_pars_fragment>
#include <map_particle_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	vec3 outgoingLight = vec3( 0.0 );
	#include <logdepthbuf_fragment>
	#include <map_particle_fragment>
	#include <color_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
}`,shadow_vert:`#include <common>
#include <batching_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <shadowmap_pars_vertex>
void main() {
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphinstance_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,shadow_frag:`uniform vec3 color;
uniform float opacity;
#include <common>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <logdepthbuf_pars_fragment>
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>
void main() {
	#include <logdepthbuf_fragment>
	gl_FragColor = vec4( color, opacity * ( 1.0 - getShadowMask() ) );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
}`,sprite_vert:`uniform float rotation;
uniform vec2 center;
#include <common>
#include <uv_pars_vertex>
#include <fog_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	vec4 mvPosition = modelViewMatrix[ 3 ];
	vec2 scale = vec2( length( modelMatrix[ 0 ].xyz ), length( modelMatrix[ 1 ].xyz ) );
	#ifndef USE_SIZEATTENUATION
		bool isPerspective = isPerspectiveMatrix( projectionMatrix );
		if ( isPerspective ) scale *= - mvPosition.z;
	#endif
	vec2 alignedPosition = ( position.xy - ( center - vec2( 0.5 ) ) ) * scale;
	vec2 rotatedPosition;
	rotatedPosition.x = cos( rotation ) * alignedPosition.x - sin( rotation ) * alignedPosition.y;
	rotatedPosition.y = sin( rotation ) * alignedPosition.x + cos( rotation ) * alignedPosition.y;
	mvPosition.xy += rotatedPosition;
	gl_Position = projectionMatrix * mvPosition;
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
}`,sprite_frag:`uniform vec3 diffuse;
uniform float opacity;
#include <common>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	vec3 outgoingLight = vec3( 0.0 );
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
}`},J={common:{diffuse:{value:new W(0xffffff)},opacity:{value:1},map:{value:null},mapTransform:{value:new H},alphaMap:{value:null},alphaMapTransform:{value:new H},alphaTest:{value:0}},specularmap:{specularMap:{value:null},specularMapTransform:{value:new H}},envmap:{envMap:{value:null},envMapRotation:{value:new H},reflectivity:{value:1},ior:{value:1.5},refractionRatio:{value:.98},dfgLUT:{value:null}},aomap:{aoMap:{value:null},aoMapIntensity:{value:1},aoMapTransform:{value:new H}},lightmap:{lightMap:{value:null},lightMapIntensity:{value:1},lightMapTransform:{value:new H}},bumpmap:{bumpMap:{value:null},bumpMapTransform:{value:new H},bumpScale:{value:1}},normalmap:{normalMap:{value:null},normalMapTransform:{value:new H},normalScale:{value:new B(1,1)}},displacementmap:{displacementMap:{value:null},displacementMapTransform:{value:new H},displacementScale:{value:1},displacementBias:{value:0}},emissivemap:{emissiveMap:{value:null},emissiveMapTransform:{value:new H}},metalnessmap:{metalnessMap:{value:null},metalnessMapTransform:{value:new H}},roughnessmap:{roughnessMap:{value:null},roughnessMapTransform:{value:new H}},gradientmap:{gradientMap:{value:null}},fog:{fogDensity:{value:25e-5},fogNear:{value:1},fogFar:{value:2e3},fogColor:{value:new W(0xffffff)}},lights:{ambientLightColor:{value:[]},lightProbe:{value:[]},sunLights:{value:[],properties:{direction:{},color:{}}},sunLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},sunShadowMatrix:{value:[]},sunShadowCascade:{value:[]},directionalLights:{value:[],properties:{direction:{},color:{}}},directionalLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},directionalShadowMatrix:{value:[]},spotLights:{value:[],properties:{color:{},position:{},direction:{},distance:{},coneCos:{},penumbraCos:{},decay:{}}},spotLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},spotLightMap:{value:[]},spotLightMatrix:{value:[]},pointLights:{value:[],properties:{color:{},position:{},decay:{},distance:{}}},pointLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{},shadowCameraNear:{},shadowCameraFar:{}}},pointShadowMatrix:{value:[]},hemisphereLights:{value:[],properties:{direction:{},skyColor:{},groundColor:{}}},rectAreaLights:{value:[],properties:{color:{},position:{},width:{},height:{}}},ltc_1:{value:null},ltc_2:{value:null},probesSH:{value:[]},probesMin:{value:[]},probesMax:{value:[]},probesResolution:{value:[]}},points:{diffuse:{value:new W(0xffffff)},opacity:{value:1},size:{value:1},scale:{value:1},map:{value:null},alphaMap:{value:null},alphaMapTransform:{value:new H},alphaTest:{value:0},uvTransform:{value:new H}},sprite:{diffuse:{value:new W(0xffffff)},opacity:{value:1},center:{value:new B(.5,.5)},rotation:{value:0},map:{value:null},mapTransform:{value:new H},alphaMap:{value:null},alphaMapTransform:{value:new H},alphaTest:{value:0}}},Gs={basic:{uniforms:Do([J.common,J.specularmap,J.envmap,J.aomap,J.lightmap,J.fog]),vertexShader:Ws.meshbasic_vert,fragmentShader:Ws.meshbasic_frag},lambert:{uniforms:Do([J.common,J.specularmap,J.envmap,J.aomap,J.lightmap,J.emissivemap,J.bumpmap,J.normalmap,J.displacementmap,J.fog,J.lights,{emissive:{value:new W(0)},envMapIntensity:{value:1}}]),vertexShader:Ws.meshlambert_vert,fragmentShader:Ws.meshlambert_frag},phong:{uniforms:Do([J.common,J.specularmap,J.envmap,J.aomap,J.lightmap,J.emissivemap,J.bumpmap,J.normalmap,J.displacementmap,J.fog,J.lights,{emissive:{value:new W(0)},specular:{value:new W(1118481)},shininess:{value:30},envMapIntensity:{value:1}}]),vertexShader:Ws.meshphong_vert,fragmentShader:Ws.meshphong_frag},standard:{uniforms:Do([J.common,J.envmap,J.aomap,J.lightmap,J.emissivemap,J.bumpmap,J.normalmap,J.displacementmap,J.roughnessmap,J.metalnessmap,J.fog,J.lights,{emissive:{value:new W(0)},roughness:{value:1},metalness:{value:0},envMapIntensity:{value:1}}]),vertexShader:Ws.meshphysical_vert,fragmentShader:Ws.meshphysical_frag},toon:{uniforms:Do([J.common,J.aomap,J.lightmap,J.emissivemap,J.bumpmap,J.normalmap,J.displacementmap,J.gradientmap,J.fog,J.lights,{emissive:{value:new W(0)}}]),vertexShader:Ws.meshtoon_vert,fragmentShader:Ws.meshtoon_frag},matcap:{uniforms:Do([J.common,J.bumpmap,J.normalmap,J.displacementmap,J.fog,{matcap:{value:null}}]),vertexShader:Ws.meshmatcap_vert,fragmentShader:Ws.meshmatcap_frag},points:{uniforms:Do([J.points,J.fog]),vertexShader:Ws.points_vert,fragmentShader:Ws.points_frag},dashed:{uniforms:Do([J.common,J.fog,{scale:{value:1},dashSize:{value:1},totalSize:{value:2}}]),vertexShader:Ws.linedashed_vert,fragmentShader:Ws.linedashed_frag},depth:{uniforms:Do([J.common,J.displacementmap]),vertexShader:Ws.depth_vert,fragmentShader:Ws.depth_frag},normal:{uniforms:Do([J.common,J.bumpmap,J.normalmap,J.displacementmap,{opacity:{value:1}}]),vertexShader:Ws.meshnormal_vert,fragmentShader:Ws.meshnormal_frag},sprite:{uniforms:Do([J.sprite,J.fog]),vertexShader:Ws.sprite_vert,fragmentShader:Ws.sprite_frag},background:{uniforms:{uvTransform:{value:new H},t2D:{value:null},backgroundIntensity:{value:1}},vertexShader:Ws.background_vert,fragmentShader:Ws.background_frag},backgroundCube:{uniforms:{envMap:{value:null},backgroundBlurriness:{value:0},backgroundIntensity:{value:1},backgroundRotation:{value:new H}},vertexShader:Ws.backgroundCube_vert,fragmentShader:Ws.backgroundCube_frag},cube:{uniforms:{tCube:{value:null},tFlip:{value:-1},opacity:{value:1}},vertexShader:Ws.cube_vert,fragmentShader:Ws.cube_frag},equirect:{uniforms:{tEquirect:{value:null}},vertexShader:Ws.equirect_vert,fragmentShader:Ws.equirect_frag},distance:{uniforms:Do([J.common,J.displacementmap,{referencePosition:{value:new V},nearDistance:{value:1},farDistance:{value:1e3}}]),vertexShader:Ws.distance_vert,fragmentShader:Ws.distance_frag},shadow:{uniforms:Do([J.lights,J.fog,{color:{value:new W(0)},opacity:{value:1}}]),vertexShader:Ws.shadow_vert,fragmentShader:Ws.shadow_frag}};Gs.physical={uniforms:Do([Gs.standard.uniforms,{clearcoat:{value:0},clearcoatMap:{value:null},clearcoatMapTransform:{value:new H},clearcoatNormalMap:{value:null},clearcoatNormalMapTransform:{value:new H},clearcoatNormalScale:{value:new B(1,1)},clearcoatRoughness:{value:0},clearcoatRoughnessMap:{value:null},clearcoatRoughnessMapTransform:{value:new H},diffuseRoughness:{value:0},diffuseRoughnessMap:{value:null},diffuseRoughnessMapTransform:{value:new H},dispersion:{value:0},retroreflectivity:{value:0},iridescence:{value:0},iridescenceMap:{value:null},iridescenceMapTransform:{value:new H},iridescenceIOR:{value:1.3},iridescenceThicknessMinimum:{value:100},iridescenceThicknessMaximum:{value:400},iridescenceThicknessMap:{value:null},iridescenceThicknessMapTransform:{value:new H},sheen:{value:0},sheenColor:{value:new W(0)},sheenColorMap:{value:null},sheenColorMapTransform:{value:new H},sheenRoughness:{value:1},sheenRoughnessMap:{value:null},sheenRoughnessMapTransform:{value:new H},transmission:{value:0},transmissionMap:{value:null},transmissionMapTransform:{value:new H},transmissionSamplerSize:{value:new B},transmissionSamplerMap:{value:null},thickness:{value:0},thicknessMap:{value:null},thicknessMapTransform:{value:new H},attenuationDistance:{value:0},attenuationColor:{value:new W(0)},specularColor:{value:new W(1,1,1)},specularColorMap:{value:null},specularColorMapTransform:{value:new H},specularIntensity:{value:1},specularIntensityMap:{value:null},specularIntensityMapTransform:{value:new H},anisotropyVector:{value:new B},anisotropyMap:{value:null},anisotropyMapTransform:{value:new H}}]),vertexShader:Ws.meshphysical_vert,fragmentShader:Ws.meshphysical_frag};var Ks={r:0,b:0,g:0},qs=new en,Js=new H;Js.set(-1,0,0,0,1,0,0,0,1);function Ys(e,t,n,r,i,a){let o=new W(0),s=i===!0?0:1,c,l,u=null,d=0,f=null;function p(e){let n=e.isScene===!0?e.background:null;if(n&&n.isTexture){let r=e.backgroundBlurriness>0;n=t.get(n,r)}return n}function m(t){let r=!1,i=p(t);i===null?g(o,s):i&&i.isColor&&(g(i,1),r=!0);let c=e.xr.getEnvironmentBlendMode();c===`additive`?n.buffers.color.setClear(0,0,0,1,a):c===`alpha-blend`&&n.buffers.color.setClear(0,0,0,0,a),(e.autoClear||r)&&(n.buffers.depth.setTest(!0),n.buffers.depth.setMask(!0),n.buffers.color.setMask(!0),e.clear(e.autoClearColor,e.autoClearDepth,e.autoClearStencil))}function h(t,n){let i=p(n);i&&i.isCubeTexture?(l===void 0&&(l=new G(new K(1,1,1),new Po({name:`BackgroundCubeMaterial`,uniforms:Eo(Gs.backgroundCube.uniforms),vertexShader:Gs.backgroundCube.vertexShader,fragmentShader:Gs.backgroundCube.fragmentShader,side:1,depthTest:!1,depthWrite:!1,fog:!1,allowOverride:!1})),l.geometry.deleteAttribute(`normal`),l.geometry.deleteAttribute(`uv`),l.onBeforeRender=function(e,t,n){this.matrixWorld.copyPosition(n.matrixWorld)},Object.defineProperty(l.material,"envMap",{get:function(){return this.uniforms.envMap.value}}),r.update(l)),l.material.uniforms.envMap.value=i,l.material.uniforms.backgroundBlurriness.value=n.backgroundBlurriness,l.material.uniforms.backgroundIntensity.value=n.backgroundIntensity,l.material.uniforms.backgroundRotation.value.setFromMatrix4(qs.makeRotationFromEuler(n.backgroundRotation)).transpose(),i.isRenderTargetTexture===!1&&l.material.uniforms.backgroundRotation.value.premultiply(Js),l.material.toneMapped=Rt.getTransfer(i.colorSpace)!==Ve,(u!==i||d!==i.version||f!==e.toneMapping)&&(l.material.needsUpdate=!0,u=i,d=i.version,f=e.toneMapping),l.layers.enableAll(),t.unshift(l,l.geometry,l.material,0,0,null)):i&&i.isTexture&&(c===void 0&&(c=new G(new So(2,2),new Po({name:`BackgroundMaterial`,uniforms:Eo(Gs.background.uniforms),vertexShader:Gs.background.vertexShader,fragmentShader:Gs.background.fragmentShader,side:0,depthTest:!1,depthWrite:!1,fog:!1,allowOverride:!1})),c.geometry.deleteAttribute(`normal`),Object.defineProperty(c.material,"map",{get:function(){return this.uniforms.t2D.value}}),r.update(c)),c.material.uniforms.t2D.value=i,c.material.uniforms.backgroundIntensity.value=n.backgroundIntensity,c.material.toneMapped=Rt.getTransfer(i.colorSpace)!==Ve,i.matrixAutoUpdate===!0&&i.updateMatrix(),c.material.uniforms.uvTransform.value.copy(i.matrix),(u!==i||d!==i.version||f!==e.toneMapping)&&(c.material.needsUpdate=!0,u=i,d=i.version,f=e.toneMapping),c.layers.enableAll(),t.unshift(c,c.geometry,c.material,0,0,null))}function g(t,r){t.getRGB(Ks,Ao(e)),n.buffers.color.setClear(Ks.r,Ks.g,Ks.b,r,a)}function _(){l!==void 0&&(l.geometry.dispose(),l.material.dispose(),l=void 0),c!==void 0&&(c.geometry.dispose(),c.material.dispose(),c=void 0)}return{getClearColor:function(){return o},setClearColor:function(e,t=1){o.set(e),s=t,g(o,s)},getClearAlpha:function(){return s},setClearAlpha:function(e){s=e,g(o,s)},render:m,addToRenderList:h,dispose:_}}function Xs(e,t){let n=e.getParameter(e.MAX_VERTEX_ATTRIBS),r={},i=f(null),a=i,o=!1;function s(n,r,i,s,c){let u=!1,f=d(n,s,i,r);a!==f&&(a=f,l(a.object)),u=p(n,s,i,c),u&&m(n,s,i,c),c!==null&&t.update(c,e.ELEMENT_ARRAY_BUFFER),(u||o)&&(o=!1,b(n,r,i,s),c!==null&&e.bindBuffer(e.ELEMENT_ARRAY_BUFFER,t.get(c).buffer))}function c(){return e.createVertexArray()}function l(t){return e.bindVertexArray(t)}function u(t){return e.deleteVertexArray(t)}function d(e,t,n,i){let a=i.wireframe===!0,o=r[t.id];o===void 0&&(o={},r[t.id]=o);let s=e.isInstancedMesh===!0?e.id:0,l=o[s];l===void 0&&(l={},o[s]=l);let u=l[n.id];u===void 0&&(u={},l[n.id]=u);let d=u[a];return d===void 0&&(d=f(c()),u[a]=d),d}function f(e){let t=[],r=[],i=[];for(let e=0;e<n;e++)t[e]=0,r[e]=0,i[e]=0;return{geometry:null,program:null,wireframe:!1,newAttributes:t,enabledAttributes:r,attributeDivisors:i,object:e,attributes:{},index:null}}function p(e,t,n,r){let i=a.attributes,o=t.attributes,s=0,c=n.getAttributes();for(let t in c)if(c[t].location>=0){let n=i[t],r=o[t];if(r===void 0&&(t===`instanceMatrix`&&e.instanceMatrix&&(r=e.instanceMatrix),t===`instanceColor`&&e.instanceColor&&(r=e.instanceColor)),n===void 0||n.attribute!==r||r&&n.data!==r.data)return!0;s++}return a.attributesNum!==s||a.index!==r}function m(e,t,n,r){let i={},o=t.attributes,s=0,c=n.getAttributes();for(let t in c)if(c[t].location>=0){let n=o[t];n===void 0&&(t===`instanceMatrix`&&e.instanceMatrix&&(n=e.instanceMatrix),t===`instanceColor`&&e.instanceColor&&(n=e.instanceColor));let r={};r.attribute=n,n&&n.data&&(r.data=n.data),i[t]=r,s++}a.attributes=i,a.attributesNum=s,a.index=r}function h(){let e=a.newAttributes;for(let t=0,n=e.length;t<n;t++)e[t]=0}function g(e){_(e,0)}function _(t,n){let r=a.newAttributes,i=a.enabledAttributes,o=a.attributeDivisors;r[t]=1,i[t]===0&&(e.enableVertexAttribArray(t),i[t]=1),o[t]!==n&&(e.vertexAttribDivisor(t,n),o[t]=n)}function v(){let t=a.newAttributes,n=a.enabledAttributes;for(let r=0,i=n.length;r<i;r++)n[r]!==t[r]&&(e.disableVertexAttribArray(r),n[r]=0)}function y(t,n,r,i,a,o,s){s===!0?e.vertexAttribIPointer(t,n,r,a,o):e.vertexAttribPointer(t,n,r,i,a,o)}function b(n,r,i,a){h();let o=a.attributes,s=i.getAttributes(),c=r.defaultAttributeValues;for(let r in s){let i=s[r];if(i.location>=0){let s=o[r];if(s===void 0&&(r===`instanceMatrix`&&n.instanceMatrix&&(s=n.instanceMatrix),r===`instanceColor`&&n.instanceColor&&(s=n.instanceColor)),s!==void 0){let r=s.normalized,o=s.itemSize,c=t.get(s);if(c===void 0)continue;let l=c.buffer,u=c.type,d=c.bytesPerElement,f=u===e.INT||u===e.UNSIGNED_INT||s.gpuType===1013;if(s.isInterleavedBufferAttribute){let t=s.data,c=t.isInterleavedBuffer===!0?t.stride:t.itemSize,p=s.offset;if(t.isInstancedInterleavedBuffer||t.isInstancedBufferAttribute){for(let e=0;e<i.locationSize;e++)_(i.location+e,t.meshPerAttribute);n.isInstancedMesh!==!0&&a._maxInstanceCount===void 0&&(a._maxInstanceCount=t.meshPerAttribute*t.count)}else for(let e=0;e<i.locationSize;e++)g(i.location+e);e.bindBuffer(e.ARRAY_BUFFER,l);for(let e=0;e<i.locationSize;e++)y(i.location+e,o/i.locationSize,u,r,c*d,(p+o/i.locationSize*e)*d,f)}else{if(s.isInstancedBufferAttribute){for(let e=0;e<i.locationSize;e++)_(i.location+e,s.meshPerAttribute);n.isInstancedMesh!==!0&&a._maxInstanceCount===void 0&&(a._maxInstanceCount=s.meshPerAttribute*s.count)}else for(let e=0;e<i.locationSize;e++)g(i.location+e);e.bindBuffer(e.ARRAY_BUFFER,l);for(let e=0;e<i.locationSize;e++)y(i.location+e,o/i.locationSize,u,r,o*d,o/i.locationSize*e*d,f)}}else if(c!==void 0){let t=c[r];if(t!==void 0)switch(t.length){case 2:e.vertexAttrib2fv(i.location,t);break;case 3:e.vertexAttrib3fv(i.location,t);break;case 4:e.vertexAttrib4fv(i.location,t);break;default:e.vertexAttrib1fv(i.location,t)}}}}v()}function x(){T();for(let e in r){let t=r[e];for(let e in t){let n=t[e];for(let e in n){let t=n[e];for(let e in t)u(t[e].object),delete t[e];delete n[e]}}delete r[e]}}function S(e){if(r[e.id]===void 0)return;let t=r[e.id];for(let e in t){let n=t[e];for(let e in n){let t=n[e];for(let e in t)u(t[e].object),delete t[e];delete n[e]}}delete r[e.id]}function C(e){for(let t in r){let n=r[t];for(let t in n){let r=n[t];if(r[e.id]===void 0)continue;let i=r[e.id];for(let e in i)u(i[e].object),delete i[e];delete r[e.id]}}}function w(e){for(let t in r){let n=r[t],i=e.isInstancedMesh===!0?e.id:0,a=n[i];if(a!==void 0){for(let e in a){let t=a[e];for(let e in t)u(t[e].object),delete t[e];delete a[e]}delete n[i],Object.keys(n).length===0&&delete r[t]}}}function T(){E(),o=!0,a!==i&&(a=i,l(a.object))}function E(){i.geometry=null,i.program=null,i.wireframe=!1}return{setup:s,reset:T,resetDefaultState:E,dispose:x,releaseStatesOfGeometry:S,releaseStatesOfObject:w,releaseStatesOfProgram:C,initAttributes:h,enableAttribute:g,disableUnusedAttributes:v}}function Zs(e,t,n){let r;this.setMode=function(e){r=e},this.render=function(t,i){e.drawArrays(r,t,i),n.update(i,r,1)},this.renderInstances=function(t,i,a){a!==0&&(e.drawArraysInstanced(r,t,i,a),n.update(i,r,a))},this.renderMultiDraw=function(e,i,a){if(a===0)return;t.get(`WEBGL_multi_draw`).multiDrawArraysWEBGL(r,e,0,i,0,a);let o=0;for(let e=0;e<a;e++)o+=i[e];n.update(o,r,1)}}function Qs(e,t,n,r){let i;function a(){if(i!==void 0)return i;if(t.has(`EXT_texture_filter_anisotropic`)===!0){let n=t.get(`EXT_texture_filter_anisotropic`);i=e.getParameter(n.MAX_TEXTURE_MAX_ANISOTROPY_EXT)}else i=0;return i}function o(t){return t===1023||r.convert(t)===e.getParameter(e.IMPLEMENTATION_COLOR_READ_FORMAT)}function s(n){let i=n===1016&&(t.has(`EXT_color_buffer_half_float`)||t.has(`EXT_color_buffer_float`));return!(n!==1009&&n!==1015&&!i&&r.convert(n)!==e.getParameter(e.IMPLEMENTATION_COLOR_READ_TYPE))}function c(t){if(t===`highp`){if(e.getShaderPrecisionFormat(e.VERTEX_SHADER,e.HIGH_FLOAT).precision>0&&e.getShaderPrecisionFormat(e.FRAGMENT_SHADER,e.HIGH_FLOAT).precision>0)return`highp`;t=`mediump`}return t===`mediump`&&e.getShaderPrecisionFormat(e.VERTEX_SHADER,e.MEDIUM_FLOAT).precision>0&&e.getShaderPrecisionFormat(e.FRAGMENT_SHADER,e.MEDIUM_FLOAT).precision>0?`mediump`:`lowp`}let l=n.precision===void 0?`highp`:n.precision,u=c(l);u!==l&&(R(`WebGLRenderer:`,l,`not supported, using`,u,`instead.`),l=u);let d=n.reversedDepthBuffer===!0&&t.has(`EXT_clip_control`),f=n.logarithmicDepthBuffer===!0&&d===!1;n.reversedDepthBuffer===!0&&d===!1&&R(`WebGLRenderer: Unable to use reversed depth buffer due to missing EXT_clip_control extension. Fallback to default depth buffer.`),n.logarithmicDepthBuffer===!0&&d===!0&&R(`WebGLRenderer: Logarithmic depth buffer is ignored when reversed depth buffer is enabled.`);let p=e.getParameter(e.MAX_TEXTURE_IMAGE_UNITS),m=e.getParameter(e.MAX_VERTEX_TEXTURE_IMAGE_UNITS),h=e.getParameter(e.MAX_TEXTURE_SIZE),g=e.getParameter(e.MAX_CUBE_MAP_TEXTURE_SIZE),_=e.getParameter(e.MAX_VERTEX_ATTRIBS),v=e.getParameter(e.MAX_VERTEX_UNIFORM_VECTORS),y=e.getParameter(e.MAX_VARYING_VECTORS),b=e.getParameter(e.MAX_FRAGMENT_UNIFORM_VECTORS),x=e.getParameter(e.MAX_SAMPLES),S=e.getParameter(e.SAMPLES);return{isWebGL2:!0,getMaxAnisotropy:a,getMaxPrecision:c,textureFormatReadable:o,textureTypeReadable:s,precision:l,logarithmicDepthBuffer:f,reversedDepthBuffer:d,maxTextures:p,maxVertexTextures:m,maxTextureSize:h,maxCubemapSize:g,maxAttributes:_,maxVertexUniforms:v,maxVaryings:y,maxFragmentUniforms:b,maxSamples:x,samples:S}}function $s(e){let t=this,n=null,r=0,i=!1,a=!1,o=new zr,s=new H,c={value:null,needsUpdate:!1};this.uniform=c,this.numPlanes=0,this.numIntersection=0,this.init=function(e,t){let n=e.length!==0||t||r!==0||i;return i=t,r=e.length,n},this.beginShadows=function(){a=!0,u(null)},this.endShadows=function(){a=!1},this.setGlobalState=function(e,t){n=u(e,t,0)},this.setState=function(t,o,s){let d=t.clippingPlanes,f=t.clipIntersection,p=t.clipShadows,m=e.get(t);if(!i||d===null||d.length===0||a&&!p)a?u(null):l();else{let e=a?0:r,t=e*4,i=m.clippingState||null;c.value=i,i=u(d,o,t,s);for(let e=0;e!==t;++e)i[e]=n[e];m.clippingState=i,this.numIntersection=f?this.numPlanes:0,this.numPlanes+=e}};function l(){c.value!==n&&(c.value=n,c.needsUpdate=r>0),t.numPlanes=r,t.numIntersection=0}function u(e,n,r,i){let a=e===null?0:e.length,l=null;if(a!==0){if(l=c.value,i!==!0||l===null){let t=r+a*4,i=n.matrixWorldInverse;s.getNormalMatrix(i),(l===null||l.length<t)&&(l=new Float32Array(t));for(let t=0,n=r;t!==a;++t,n+=4)o.copy(e[t]).applyMatrix4(i,s),o.normal.toArray(l,n),l[n+3]=o.constant}c.value=l,c.needsUpdate=!0}return t.numPlanes=a,t.numIntersection=0,l}}var ec=class extends Zt{constructor(e=1,t={}){super(e,e,t),this.isWebGLCubeRenderTarget=!0;let n={width:e,height:e,depth:1},r=[n,n,n,n,n,n];this.texture=new Ki(r),this._setTextureOptions(t),this.texture.isRenderTargetTexture=!0}fromEquirectangularTexture(e,t){this.texture.type=t.type,this.texture.colorSpace=t.colorSpace,this.texture.generateMipmaps=t.generateMipmaps,this.texture.minFilter=t.minFilter,this.texture.magFilter=t.magFilter;let n={uniforms:{tEquirect:{value:null}},vertexShader:`

				varying vec3 vWorldDirection;

				vec3 transformDirection( in vec3 dir, in mat4 matrix ) {

					return normalize( ( matrix * vec4( dir, 0.0 ) ).xyz );

				}

				void main() {

					vWorldDirection = transformDirection( position, modelMatrix );

					#include <begin_vertex>
					#include <project_vertex>

				}
			`,fragmentShader:`

				uniform sampler2D tEquirect;

				varying vec3 vWorldDirection;

				#include <common>

				void main() {

					vec3 direction = normalize( vWorldDirection );

					vec2 sampleUV = equirectUv( direction );

					gl_FragColor = texture2D( tEquirect, sampleUV );

				}
			`},r=new K(5,5,5),i=new Po({name:`CubemapFromEquirect`,uniforms:Eo(n.uniforms),vertexShader:n.vertexShader,fragmentShader:n.fragmentShader,side:1,blending:0});i.uniforms.tEquirect.value=t;let a=new G(r,i),s=t.minFilter;return t.minFilter===1008&&(t.minFilter=o),new ws(1,10,this).update(e,a),t.minFilter=s,a.geometry.dispose(),a.material.dispose(),this}clear(e,t=!0,n=!0,r=!0){let i=e.getRenderTarget();for(let i=0;i<6;i++)e.setRenderTarget(this,i),e.clear(t,n,r);e.setRenderTarget(i)}},tc=256,nc=3,rc=20,ic=256,ac=16,oc=3,sc=new V,cc=new W,lc=class e{constructor(e){this._renderer=e,this._cubeSize=0,this._sourceTarget=null,this._cubeCamera=new ws(1,10,null),this._boxMesh=new G(new K(5,5,5),null),this._cubemapMaterial=null,this._equirectMaterial=null,this._blurMaterial=null,this._ggxMaterial=null,this._integrationMaterial=null}fromScene(e,t=0,n=.1,r=100,i={}){let{size:a=256,position:o=sc}=i,s=this._renderer;this._setSize(a);let c=this._allocateTarget(),l=this._getSourceTarget(!0);t>0&&(l.texture.mipmapsAutoUpdate=!1);let u=s.autoClear,d=s.autoClearColor,f=s.autoClearDepth,p=s.autoClearStencil,m=e.background;s.autoClear=!0,s.autoClearColor=!0,s.autoClearDepth=!0,s.autoClearStencil=!0,m===null&&(e.background=s.getClearColor(cc));let h=new ws(n,r,l);return h.position.copy(o),h.update(s,e),s.autoClear=u,s.autoClearColor=d,s.autoClearDepth=f,s.autoClearStencil=p,e.background=m,t>0&&(l.texture.mipmapsAutoUpdate=!0,this._blur(c,t)),this._applyPMREM(c),c}fromEquirectangular(e,t=null){return this._fromTexture(e,t)}fromCubemap(e,t=null){return this._fromTexture(e,t)}compileCubemapShader(){this._cubemapMaterial===null&&(this._cubemapMaterial=gc(),this._compileMaterial(this._cubemapMaterial))}compileEquirectangularShader(){this._equirectMaterial===null&&(this._equirectMaterial=hc(),this._compileMaterial(this._equirectMaterial))}dispose(){this._sourceTarget!==null&&this._sourceTarget.dispose(),this._cubemapMaterial!==null&&this._cubemapMaterial.dispose(),this._equirectMaterial!==null&&this._equirectMaterial.dispose(),this._blurMaterial!==null&&this._blurMaterial.dispose(),this._ggxMaterial!==null&&this._ggxMaterial.dispose(),this._integrationMaterial!==null&&this._integrationMaterial.dispose(),this._boxMesh.geometry.dispose()}static lodToRoughness(e,t){return t>0?1-Math.sqrt(1-e/t):0}_setSize(e){this._cubeSize=Math.max(tc,Tt(e))}_fromTexture(e,t){e.mapping===301||e.mapping===302?this._setSize(e.image.length===0?tc:e.image[0].width||e.image[0].image.width):this._setSize(e.image.width/4);let n=t||this._allocateTarget();return this._textureToCubemap(e),this._applyPMREM(n),n}_allocateTarget(){let e=this._cubeSize,t=uc(e,!1,!1),n=Math.log2(e)-nc;for(let r=0;r<=n;r++)t.texture.mipmaps.push({width:e>>r,height:e>>r});return t.texture.name=`PMREM`,t.texture.isPMREMTexture=!0,t}_getSourceTarget(e=!1){let t=this._cubeSize,n=this._sourceTarget;return(n===null||n.width!==t||e&&n.depthBuffer===!1)&&(n!==null&&n.dispose(),this._sourceTarget=uc(t,!0,e)),this._sourceTarget}_compileMaterial(e){this._boxMesh.material=e,this._renderer.compile(this._boxMesh,this._cubeCamera.children[0])}_renderCube(e,t,n){let r=this._boxMesh,i=this._cubeCamera;r.material=n,i.renderTarget=e,i.activeMipmapLevel=t;let a=e.width>>t;e.viewport.set(0,0,a,a),i.update(this._renderer,r),e.viewport.set(0,0,e.width,e.height)}_textureToCubemap(e){let t;e.mapping===301||e.mapping===302?(this._cubemapMaterial===null&&(this._cubemapMaterial=gc()),t=this._cubemapMaterial,t.uniforms.flipEnvMap.value=e.isRenderTargetTexture===!1?-1:1):(this._equirectMaterial===null&&(this._equirectMaterial=hc()),t=this._equirectMaterial),t.uniforms.envMap.value=e,this._renderCube(this._getSourceTarget(),0,t)}_applyPMREM(t){this._ggxMaterial===null&&(this._ggxMaterial=fc(),this._integrationMaterial=pc());let n=this._cubeSize,r=t.texture.mipmaps.length-1,i=this._ggxMaterial.uniforms;i.envMap.value=this._sourceTarget.texture;let a=this._integrationMaterial.uniforms;a.envMap.value=this._sourceTarget.texture,a.sourceLod.value=Math.log2(n/ac);for(let o=0;o<=r;o++){let s=e.lodToRoughness(o,r);if(o>r-oc)a.roughness.value=s,this._renderCube(t,o,this._integrationMaterial);else{let e=s>0?Math.log2(n)+.5*Math.log2(6/(ic*s**4))+.5:0;i.roughness.value=s,i.lodBias.value=e,this._renderCube(t,o,this._ggxMaterial)}}}_blur(e,t){this._blurMaterial===null&&(this._blurMaterial=mc());let n=this._blurMaterial,r=n.uniforms,i=this._sourceTarget;r.sigma.value=Math.min(t,Math.PI)/Math.SQRT2,r.envMap.value=i.texture,this._renderCube(e,0,n),r.envMap.value=e.texture,this._renderCube(i,0,n)}};function uc(e,t,n){return new ec(e,{minFilter:c,generateMipmaps:t,type:g,colorSpace:L,depthBuffer:n})}function dc(e,t,n){return new Po({name:e,uniforms:t,vertexShader:Ws.cube_vert,fragmentShader:n,side:1,blending:0,depthTest:!1,depthWrite:!1})}function fc(){return dc(`PMREMGGXConvolution`,{envMap:{value:null},roughness:{value:0},lodBias:{value:0}},`

		#define GGX_SAMPLES ${ic}u

		varying vec3 vWorldDirection;

		uniform samplerCube envMap;
		uniform float roughness;
		uniform float lodBias;

		#include <common>

		// Van der Corput radical inverse
		float radicalInverse_VdC( uint bits ) {

			bits = ( bits << 16u ) | ( bits >> 16u );
			bits = ( ( bits & 0x55555555u ) << 1u ) | ( ( bits & 0xAAAAAAAAu ) >> 1u );
			bits = ( ( bits & 0x33333333u ) << 2u ) | ( ( bits & 0xCCCCCCCCu ) >> 2u );
			bits = ( ( bits & 0x0F0F0F0Fu ) << 4u ) | ( ( bits & 0xF0F0F0F0u ) >> 4u );
			bits = ( ( bits & 0x00FF00FFu ) << 8u ) | ( ( bits & 0xFF00FF00u ) >> 8u );
			return float( bits ) * 2.3283064365386963e-10; // / 0x100000000

		}

		// Hammersley sequence
		vec2 hammersley( uint i, uint N ) {

			return vec2( float( i ) / float( N ), radicalInverse_VdC( i ) );

		}

		void main() {

			vec3 N = normalize( vWorldDirection );

			// For very low roughness, just sample the environment directly
			if ( roughness < 0.001 ) {

				gl_FragColor = vec4( textureLod( envMap, N, 0.0 ).rgb, 1.0 );
				return;

			}

			float alpha = roughness * roughness;
			float alpha2 = alpha * alpha;

			// Tangent space basis for VNDF sampling
			vec3 up = abs( N.z ) < 0.999 ? vec3( 0.0, 0.0, 1.0 ) : vec3( 1.0, 0.0, 0.0 );
			vec3 tangent = normalize( cross( up, N ) );
			vec3 bitangent = cross( N, tangent );

			vec3 prefilteredColor = vec3( 0.0 );
			float totalWeight = 0.0;

			for ( uint i = 0u; i < GGX_SAMPLES; i ++ ) {

				vec2 Xi = hammersley( i, GGX_SAMPLES );

				// With V = N, sample the reflected direction directly.
				float invQ = 1.0 / ( 1.0 - Xi.x + alpha2 * Xi.x );
				float NdotL = ( 1.0 - Xi.x - alpha2 * Xi.x ) * invQ;

				if ( NdotL > 0.0 ) {

					float phi = 2.0 * PI * Xi.y;
					float sinTheta = 2.0 * alpha * sqrt( Xi.x * ( 1.0 - Xi.x ) ) * invQ;
					vec3 L = N * NdotL + ( tangent * cos( phi ) + bitangent * sin( phi ) ) * sinTheta;

					// Match the source mip to the sample's solid angle. The terms
					// independent of the sample are precomputed in lodBias.
					float d = alpha2 * invQ;
					float lod = max( log2( d ) + lodBias, 0.0 );

					// Weight by NdotL for the split-sum approximation
					prefilteredColor += textureLod( envMap, L, lod ).rgb * NdotL;
					totalWeight += NdotL;

				}

			}

			gl_FragColor = vec4( prefilteredColor / totalWeight, 1.0 );

		}
	`)}function pc(){return dc(`PMREMGGXIntegration`,{envMap:{value:null},roughness:{value:0},sourceLod:{value:0},sourceSize:{value:ac}},`

		varying vec3 vWorldDirection;

		uniform samplerCube envMap;
		uniform float roughness;
		uniform float sourceLod;
		uniform int sourceSize;

		void main() {

			vec3 N = normalize( vWorldDirection );

			float alpha = roughness * roughness;
			float alpha2 = alpha * alpha;

			float texelSize = 2.0 / float( sourceSize );

			vec3 prefilteredColor = vec3( 0.0 );
			float totalWeight = 0.0;

			// Pair opposite texels: only the one in N's hemisphere contributes.
			for ( int face = 0; face < 3; face ++ ) {

				for ( int y = 0; y < sourceSize; y ++ ) {

					for ( int x = 0; x < sourceSize; x ++ ) {

						vec2 uv = ( vec2( x, y ) + 0.5 ) * texelSize - 1.0;
						vec3 texelDirection = face == 0 ? vec3( 1.0, uv ) : ( face == 1 ? vec3( uv.x, 1.0, uv.y ) : vec3( uv, 1.0 ) );

						float invDistance = inversesqrt( 1.0 + dot( uv, uv ) );
						float NdotL = dot( N, texelDirection );
						texelDirection *= NdotL < 0.0 ? - 1.0 : 1.0;
						NdotL = abs( NdotL ) * invDistance;

						// With V = N, NdotH squared is ( 1 + NdotL ) / 2. Common factors
						// in the GGX distribution and texel solid angle cancel when normalized.
						float d = 1.0 + alpha2 + ( alpha2 - 1.0 ) * NdotL;
						float weight = NdotL * invDistance * invDistance * invDistance / ( d * d );

						prefilteredColor += textureLod( envMap, texelDirection, sourceLod ).rgb * weight;
						totalWeight += weight;

					}

				}

			}

			gl_FragColor = vec4( prefilteredColor / totalWeight, 1.0 );

		}
	`)}function mc(){return dc(`PMREMSphericalGaussianBlur`,{envMap:{value:null},sigma:{value:0}},`

		#define SAMPLES ${rc}
		#define GOLDEN_ANGLE 2.39996322973

		varying vec3 vWorldDirection;

		uniform samplerCube envMap;
		uniform float sigma;

		#include <common>

		void main() {

			vec3 outputDirection = normalize( vWorldDirection );

			vec3 up = abs( outputDirection.z ) < 0.999 ? vec3( 0.0, 0.0, 1.0 ) : vec3( 1.0, 0.0, 0.0 );
			vec3 tangent = normalize( cross( up, outputDirection ) );
			vec3 bitangent = cross( outputDirection, tangent );

			// Truncate the kernel at three standard deviations or at the antipode.
			float thetaMax = min( 3.0 * sigma, PI );
			float truncation = 1.0 - exp( - 0.5 * thetaMax * thetaMax / ( sigma * sigma ) );

			vec3 accumColor = vec3( 0.0 );
			float accumWeight = 0.0;

			for ( int i = 0; i < SAMPLES; i ++ ) {

				// Stratified inverse-CDF sampling of the Gaussian, placed on a golden-angle spiral.
				float stratum = ( float( i ) + 0.5 ) / float( SAMPLES );
				float theta = sigma * sqrt( - 2.0 * log( 1.0 - stratum * truncation ) );
				float phi = float( i ) * GOLDEN_ANGLE;

				vec3 offset = cos( phi ) * tangent + sin( phi ) * bitangent;
				vec3 sampleDirection = cos( theta ) * outputDirection + sin( theta ) * offset;

				// Correct the planar sample density to solid angle.
				float weight = sin( theta ) / theta;

				accumColor += weight * textureLod( envMap, sampleDirection, 0.0 ).rgb;
				accumWeight += weight;

			}

			gl_FragColor = vec4( accumColor / accumWeight, 1.0 );

		}
	`)}function hc(){return dc(`PMREMEquirectangularToCubemap`,{envMap:{value:null}},`

		varying vec3 vWorldDirection;

		uniform sampler2D envMap;

		#include <common>

		void main() {

			// Average four subpixel samples to preserve small, bright features.
			vec3 direction = normalize( vWorldDirection );
			vec3 dx = dFdx( direction ) * 0.25;
			vec3 dy = dFdy( direction ) * 0.25;

			vec3 color = textureLod( envMap, equirectUv( normalize( direction - dx - dy ) ), 0.0 ).rgb;
			color += textureLod( envMap, equirectUv( normalize( direction + dx - dy ) ), 0.0 ).rgb;
			color += textureLod( envMap, equirectUv( normalize( direction - dx + dy ) ), 0.0 ).rgb;
			color += textureLod( envMap, equirectUv( normalize( direction + dx + dy ) ), 0.0 ).rgb;
			gl_FragColor = vec4( color * 0.25, 1.0 );

		}
	`)}function gc(){return dc(`PMREMCubemapToCubemap`,{envMap:{value:null},flipEnvMap:{value:-1}},`

		varying vec3 vWorldDirection;

		uniform samplerCube envMap;
		uniform float flipEnvMap;

		void main() {

			gl_FragColor = vec4( textureCube( envMap, vec3( flipEnvMap * vWorldDirection.x, vWorldDirection.yz ) ).rgb, 1.0 );

		}
	`)}function _c(e){let t=new WeakMap,n=new WeakMap,r=null;function i(e,t=!1){return e==null?null:t?o(e):a(e)}function a(n){if(n&&n.isTexture){let r=n.mapping;if(r===303||r===304){if(t.has(n))return s(t.get(n).texture,n.mapping);{let r=n.image;if(r&&r.height>0){let i=new ec(r.height);return i.fromEquirectangularTexture(e,n),t.set(n,i),n.addEventListener(`dispose`,l),s(i.texture,n.mapping)}return null}}}return n}function o(t){if(t&&t.isTexture&&t.isPMREMTexture!==!0){let i=t.mapping,a=i===303||i===304,o=i===301||i===302;if(a||o){let i=n.get(t),s=i===void 0?0:i.texture.pmremVersion;if(t.isRenderTargetTexture&&t.pmremVersion!==s)return r===null&&(r=new lc(e)),i=a?r.fromEquirectangular(t,i):r.fromCubemap(t,i),i.texture.pmremVersion=t.pmremVersion,n.set(t,i),i.texture;if(i!==void 0)return i.texture;{let s=t.image;return a&&s&&s.height>0||o&&s&&c(s)?(r===null&&(r=new lc(e)),i=a?r.fromEquirectangular(t):r.fromCubemap(t),i.texture.pmremVersion=t.pmremVersion,n.set(t,i),t.addEventListener(`dispose`,u),i.texture):null}}}return t}function s(e,t){return t===303?e.mapping=301:t===304&&(e.mapping=302),e}function c(e){let t=0;for(let n=0;n<6;n++)e[n]!==void 0&&t++;return t===6}function l(e){let n=e.target;n.removeEventListener(`dispose`,l);let r=t.get(n);r!==void 0&&(t.delete(n),r.dispose())}function u(e){let t=e.target;t.removeEventListener(`dispose`,u);let r=n.get(t);r!==void 0&&(n.delete(t),r.dispose())}function d(){t=new WeakMap,n=new WeakMap,r!==null&&(r.dispose(),r=null)}return{get:i,dispose:d}}function vc(e){let t={};function n(n){if(t[n]!==void 0)return t[n];let r=e.getExtension(n);return t[n]=r,r}return{has:function(e){return n(e)!==null},init:function(){n(`EXT_color_buffer_float`),n(`WEBGL_clip_cull_distance`),n(`OES_texture_float_linear`),n(`EXT_color_buffer_half_float`),n(`WEBGL_multisampled_render_to_texture`),n(`WEBGL_render_shared_exponent`)},get:function(e){let t=n(e);return t===null&&$e(`WebGLRenderer: `+e+` extension not supported.`),t}}}function yc(e,t,n,r){let i={},a=new WeakMap,o=new FinalizationRegistry(e=>delete i[e]);function s(e){c(e.target)}function c(e){e.index!==null&&t.remove(e.index);for(let n in e.attributes)t.remove(e.attributes[n]);e.removeEventListener(`dispose`,s),delete i[e.id],o.unregister(e);let c=a.get(e);c&&(t.remove(c),a.delete(e)),r.releaseStatesOfGeometry(e),e.isInstancedBufferGeometry===!0&&delete e._maxInstanceCount,n.memory.geometries--}function l(e,t){return i[t.id]===void 0&&(t.addEventListener(`dispose`,s),i[t.id]=new WeakRef(t),o.register(t,t.id,t),n.memory.geometries++),t}function u(n){let r=n.attributes;for(let n in r)t.update(r[n],e.ARRAY_BUFFER)}function d(e){let n=e.index,r=e.attributes.position,i=0;if(r===void 0)return;let o=n===null?r.array.length/3-1:n.array.length,s=new(r.count>=65535?vr:_r)(Math.ceil(o/3)*6,1),c=s.array;if(n!==null){let e=n.array;i=n.version;for(let t=0,n=0;t<o;t+=3){let r=e[t+0],i=e[t+1],a=e[t+2];c[n++]=r,c[n++]=i,c[n++]=i,c[n++]=a,c[n++]=a,c[n++]=r}}else{i=r.version;for(let e=0,t=0;e<o;e+=3){let n=e+0,r=e+1,i=e+2;c[t++]=n,c[t++]=r,c[t++]=r,c[t++]=i,c[t++]=i,c[t++]=n}}s.version=i;let l=a.get(e);l&&t.remove(l),a.set(e,s)}function f(e){let t=a.get(e);if(t){let n=e.index;n!==null&&t.version<n.version&&d(e)}else d(e);return a.get(e)}function p(){for(let e in i){let t=i[e].deref();t!==void 0&&c(t)}}return{get:l,update:u,getWireframeAttribute:f,dispose:p}}function bc(e,t,n){let r,i,a;this.setMode=function(e){r=e},this.setIndex=function(e){i=e.type,a=e.bytesPerElement},this.render=function(t,o){e.drawElements(r,o,i,t*a),n.update(o,r,1)},this.renderInstances=function(t,o,s){s!==0&&(e.drawElementsInstanced(r,o,i,t*a,s),n.update(o,r,s))},this.renderMultiDraw=function(e,a,o){if(o===0)return;t.get(`WEBGL_multi_draw`).multiDrawElementsWEBGL(r,a,0,i,e,0,o);let s=0;for(let e=0;e<o;e++)s+=a[e];n.update(s,r,1)}}function xc(e){let t={geometries:0,textures:0},n={frame:0,calls:0,triangles:0,points:0,lines:0};function r(t,r,i){switch(n.calls++,r){case e.TRIANGLES:n.triangles+=t/3*i;break;case e.LINES:n.lines+=t/2*i;break;case e.LINE_STRIP:n.lines+=i*(t-1);break;case e.LINE_LOOP:n.lines+=i*t;break;case e.POINTS:n.points+=i*t;break;default:z(`WebGLInfo: Unknown draw mode:`,r)}}function i(){n.calls=0,n.triangles=0,n.points=0,n.lines=0}return{memory:t,render:n,programs:null,autoReset:!0,reset:i,update:r}}function Sc(e,t,n){let r=new WeakMap,i=new Yt;function a(a,o,s){let c=a.morphTargetInfluences,l=o.morphAttributes.position||o.morphAttributes.normal||o.morphAttributes.color,u=l===void 0?0:l.length,d=r.get(o);if(d===void 0||d.count!==u){d!==void 0&&d.texture.dispose();let e=o.morphAttributes.position!==void 0,n=o.morphAttributes.normal!==void 0,a=o.morphAttributes.color!==void 0,s=o.morphAttributes.position||[],c=o.morphAttributes.normal||[],l=o.morphAttributes.color||[],f=0;e===!0&&(f=1),n===!0&&(f=2),a===!0&&(f=3);let p=o.attributes.position.count*f,m=1;p>t.maxTextureSize&&(m=Math.ceil(p/t.maxTextureSize),p=t.maxTextureSize);let g=new Float32Array(p*m*4*u),_=new Qt(g,p,m,u);_.type=h,_.needsUpdate=!0;let v=f*4;for(let t=0;t<u;t++){let r=s[t],o=c[t],u=l[t],d=p*m*4*t;for(let t=0;t<r.count;t++){let s=t*v;e===!0&&(i.fromBufferAttribute(r,t),g[d+s+0]=i.x,g[d+s+1]=i.y,g[d+s+2]=i.z,g[d+s+3]=0),n===!0&&(i.fromBufferAttribute(o,t),g[d+s+4]=i.x,g[d+s+5]=i.y,g[d+s+6]=i.z,g[d+s+7]=0),a===!0&&(i.fromBufferAttribute(u,t),g[d+s+8]=i.x,g[d+s+9]=i.y,g[d+s+10]=i.z,g[d+s+11]=u.itemSize===4?i.w:1)}}d={count:u,texture:_,size:new B(p,m)},r.set(o,d);function y(){_.dispose(),r.delete(o),o.removeEventListener(`dispose`,y)}o.addEventListener(`dispose`,y)}if(a.isInstancedMesh===!0&&a.morphTexture!==null)s.getUniforms().setValue(e,`morphTexture`,a.morphTexture,n);else{let t=0;for(let e=0;e<c.length;e++)t+=c[e];let n=o.morphTargetsRelative?1:1-t;s.getUniforms().setValue(e,`morphTargetBaseInfluence`,n),s.getUniforms().setValue(e,`morphTargetInfluences`,c)}s.getUniforms().setValue(e,`morphTargetsTexture`,d.texture,n),s.getUniforms().setValue(e,`morphTargetsTextureSize`,d.size)}return{update:a}}function Cc(e,t,n,r,i){let a=new WeakMap;function o(r){let o=i.render.frame,s=r.geometry,l=t.get(r,s);if(a.get(l)!==o&&(t.update(l),a.set(l,o)),r.isInstancedMesh&&(r.hasEventListener(`dispose`,c)===!1&&r.addEventListener(`dispose`,c),a.get(r)!==o&&(n.update(r.instanceMatrix,e.ARRAY_BUFFER),r.instanceColor!==null&&n.update(r.instanceColor,e.ARRAY_BUFFER),a.set(r,o))),r.isSkinnedMesh){let e=r.skeleton;a.get(e)!==o&&(e.update(),a.set(e,o))}return l}function s(){a=new WeakMap}function c(e){let t=e.target;t.removeEventListener(`dispose`,c),r.releaseStatesOfObject(t),n.remove(t.instanceMatrix),t.instanceColor!==null&&n.remove(t.instanceColor)}return{update:o,dispose:s}}var wc={1:`LINEAR_TONE_MAPPING`,2:`REINHARD_TONE_MAPPING`,3:`CINEON_TONE_MAPPING`,4:`ACES_FILMIC_TONE_MAPPING`,6:`AGX_TONE_MAPPING`,7:`NEUTRAL_TONE_MAPPING`,5:`CUSTOM_TONE_MAPPING`};function Tc(e,t,n,r,i,a){let o=new Zt(t,n,{type:e,depthBuffer:i,stencilBuffer:a,samples:r?4:0,storeMultisampledDepthBuffer:!1,storeMultisampledStencilBuffer:!1,resolveDepthBuffer:!1,resolveStencilBuffer:!1}),s=null,c=null,l=null,u=new jr;u.setAttribute(`position`,new yr([-1,3,0,-1,-1,0,3,-1,0],3)),u.setAttribute(`uv`,new yr([0,2,0,0,2,0],2));let d=new Fo({uniforms:{tDiffuse:{value:null}},vertexShader:`
			precision highp float;

			uniform mat4 modelViewMatrix;
			uniform mat4 projectionMatrix;

			attribute vec3 position;
			attribute vec2 uv;

			varying vec2 vUv;

			void main() {
				vUv = uv;
				gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
			}`,fragmentShader:`
			precision highp float;

			uniform sampler2D tDiffuse;

			varying vec2 vUv;

			#include <tonemapping_pars_fragment>
			#include <colorspace_pars_fragment>

			void main() {
				gl_FragColor = texture2D( tDiffuse, vUv );

				#ifdef LINEAR_TONE_MAPPING
					gl_FragColor.rgb = LinearToneMapping( gl_FragColor.rgb );
				#elif defined( REINHARD_TONE_MAPPING )
					gl_FragColor.rgb = ReinhardToneMapping( gl_FragColor.rgb );
				#elif defined( CINEON_TONE_MAPPING )
					gl_FragColor.rgb = CineonToneMapping( gl_FragColor.rgb );
				#elif defined( ACES_FILMIC_TONE_MAPPING )
					gl_FragColor.rgb = ACESFilmicToneMapping( gl_FragColor.rgb );
				#elif defined( AGX_TONE_MAPPING )
					gl_FragColor.rgb = AgXToneMapping( gl_FragColor.rgb );
				#elif defined( NEUTRAL_TONE_MAPPING )
					gl_FragColor.rgb = NeutralToneMapping( gl_FragColor.rgb );
				#elif defined( CUSTOM_TONE_MAPPING )
					gl_FragColor.rgb = CustomToneMapping( gl_FragColor.rgb );
				#endif

				#ifdef SRGB_TRANSFER
					gl_FragColor = sRGBTransferOETF( gl_FragColor );
				#endif
			}`,depthTest:!1,depthWrite:!1}),f=new G(u,d),p=new ys(-1,1,1,-1,0,1),m=null,h=null,_=!1,v,b=null,x=[],S=!1;this.setSize=function(e,t){o.setSize(e,t),s!==null&&s.setSize(e,t),c!==null&&c.setSize(e,t);for(let n=0;n<x.length;n++){let r=x[n];r.setSize&&r.setSize(e,t)}},this.setEffects=function(e){x=e,S=x.length>0&&x[0].isRenderPass===!0;let t=o.width,n=o.height;x.length>0&&s===null&&(s=new Zt(t,n,{type:g,depthBuffer:!1,stencilBuffer:!1}),c=new Zt(t,n,{type:g,depthBuffer:!1,stencilBuffer:!1}));let r=i===!0&&x.some(e=>e.needsDepthTexture===!0);r!==(o.depthTexture!==null)&&(r===!0&&l===null&&(l=new Ji(t,n),a===!0&&(l.format=E,l.type=y)),o.dispose(),o.depthTexture=r?l:null,o.resolveDepthBuffer=r,o.storeMultisampledDepthBuffer=r);for(let e=0;e<x.length;e++){let i=x[e];i.setSize&&i.setSize(t,n),r&&i.needsDepthTexture===!0&&i.setDepthTexture&&i.setDepthTexture(l)}},this.begin=function(e,t){if(_||e.toneMapping===0&&x.length===0)return!1;if(b=t,t!==null){let e=t.width,n=t.height;(o.width!==e||o.height!==n)&&this.setSize(e,n)}return S===!1&&e.setRenderTarget(o),v=e.toneMapping,e.toneMapping=0,!0},this.hasRenderPass=function(){return S},this.end=function(e,t){e.toneMapping=v,_=!0;let n=o,r=s;for(let i=0;i<x.length;i++){let a=x[i];a.enabled!==!1&&(a.render(e,r,n,t),a.needsSwap!==!1&&(n=r,r=r===s?c:s))}if(m!==e.outputColorSpace||h!==e.toneMapping){m=e.outputColorSpace,h=e.toneMapping,d.defines={},Rt.getTransfer(m)===`srgb`&&(d.defines.SRGB_TRANSFER=``);let t=wc[h];t&&(d.defines[t]=``),d.needsUpdate=!0}d.uniforms.tDiffuse.value=n.texture,e.setRenderTarget(b),e.render(f,p),b=null,_=!1},this.isCompositing=function(){return _},this.dispose=function(){o.dispose(),s!==null&&s.dispose(),c!==null&&c.dispose(),u.dispose(),d.dispose()}}var Ec=new Jt,Dc=new Ji(1,1),Oc=new Yi(1),kc=new Qt,Ac=new $t,jc=new Ki,Mc=[],Nc=[],Pc=new Float32Array(16),Fc=new Float32Array(9),Ic=new Float32Array(4);function Lc(e,t,n){let r=e[0];if(r<=0||r>0)return e;let i=t*n,a=Mc[i];if(a===void 0&&(a=new Float32Array(i),Mc[i]=a),t!==0){r.toArray(a,0);for(let r=1,i=0;r!==t;++r)i+=n,e[r].toArray(a,i)}return a}function Rc(e,t){if(e.length!==t.length)return!1;for(let n=0,r=e.length;n<r;n++)if(e[n]!==t[n])return!1;return!0}function zc(e,t){for(let n=0,r=t.length;n<r;n++)e[n]=t[n]}function Bc(e,t){let n=Nc[t];n===void 0&&(n=new Int32Array(t),Nc[t]=n);for(let r=0;r!==t;++r)n[r]=e.allocateTextureUnit();return n}function Vc(e,t){let n=this.cache;n[0]!==t&&(e.uniform1f(this.addr,t),n[0]=t)}function Hc(e,t){let n=this.cache;if(t.x!==void 0)(n[0]!==t.x||n[1]!==t.y)&&(e.uniform2f(this.addr,t.x,t.y),n[0]=t.x,n[1]=t.y);else{if(Rc(n,t))return;e.uniform2fv(this.addr,t),zc(n,t)}}function Uc(e,t){let n=this.cache;if(t.x!==void 0)(n[0]!==t.x||n[1]!==t.y||n[2]!==t.z)&&(e.uniform3f(this.addr,t.x,t.y,t.z),n[0]=t.x,n[1]=t.y,n[2]=t.z);else if(t.r!==void 0)(n[0]!==t.r||n[1]!==t.g||n[2]!==t.b)&&(e.uniform3f(this.addr,t.r,t.g,t.b),n[0]=t.r,n[1]=t.g,n[2]=t.b);else{if(Rc(n,t))return;e.uniform3fv(this.addr,t),zc(n,t)}}function Wc(e,t){let n=this.cache;if(t.x!==void 0)(n[0]!==t.x||n[1]!==t.y||n[2]!==t.z||n[3]!==t.w)&&(e.uniform4f(this.addr,t.x,t.y,t.z,t.w),n[0]=t.x,n[1]=t.y,n[2]=t.z,n[3]=t.w);else{if(Rc(n,t))return;e.uniform4fv(this.addr,t),zc(n,t)}}function Gc(e,t){let n=this.cache,r=t.elements;if(r===void 0){if(Rc(n,t))return;e.uniformMatrix2fv(this.addr,!1,t),zc(n,t)}else{if(Rc(n,r))return;Ic.set(r),e.uniformMatrix2fv(this.addr,!1,Ic),zc(n,r)}}function Kc(e,t){let n=this.cache,r=t.elements;if(r===void 0){if(Rc(n,t))return;e.uniformMatrix3fv(this.addr,!1,t),zc(n,t)}else{if(Rc(n,r))return;Fc.set(r),e.uniformMatrix3fv(this.addr,!1,Fc),zc(n,r)}}function qc(e,t){let n=this.cache,r=t.elements;if(r===void 0){if(Rc(n,t))return;e.uniformMatrix4fv(this.addr,!1,t),zc(n,t)}else{if(Rc(n,r))return;Pc.set(r),e.uniformMatrix4fv(this.addr,!1,Pc),zc(n,r)}}function Jc(e,t){let n=this.cache;n[0]!==t&&(e.uniform1i(this.addr,t),n[0]=t)}function Yc(e,t){let n=this.cache;if(t.x!==void 0)(n[0]!==t.x||n[1]!==t.y)&&(e.uniform2i(this.addr,t.x,t.y),n[0]=t.x,n[1]=t.y);else{if(Rc(n,t))return;e.uniform2iv(this.addr,t),zc(n,t)}}function Xc(e,t){let n=this.cache;if(t.x!==void 0)(n[0]!==t.x||n[1]!==t.y||n[2]!==t.z)&&(e.uniform3i(this.addr,t.x,t.y,t.z),n[0]=t.x,n[1]=t.y,n[2]=t.z);else{if(Rc(n,t))return;e.uniform3iv(this.addr,t),zc(n,t)}}function Zc(e,t){let n=this.cache;if(t.x!==void 0)(n[0]!==t.x||n[1]!==t.y||n[2]!==t.z||n[3]!==t.w)&&(e.uniform4i(this.addr,t.x,t.y,t.z,t.w),n[0]=t.x,n[1]=t.y,n[2]=t.z,n[3]=t.w);else{if(Rc(n,t))return;e.uniform4iv(this.addr,t),zc(n,t)}}function Qc(e,t){let n=this.cache;n[0]!==t&&(e.uniform1ui(this.addr,t),n[0]=t)}function $c(e,t){let n=this.cache;if(t.x!==void 0)(n[0]!==t.x||n[1]!==t.y)&&(e.uniform2ui(this.addr,t.x,t.y),n[0]=t.x,n[1]=t.y);else{if(Rc(n,t))return;e.uniform2uiv(this.addr,t),zc(n,t)}}function el(e,t){let n=this.cache;if(t.x!==void 0)(n[0]!==t.x||n[1]!==t.y||n[2]!==t.z)&&(e.uniform3ui(this.addr,t.x,t.y,t.z),n[0]=t.x,n[1]=t.y,n[2]=t.z);else{if(Rc(n,t))return;e.uniform3uiv(this.addr,t),zc(n,t)}}function tl(e,t){let n=this.cache;if(t.x!==void 0)(n[0]!==t.x||n[1]!==t.y||n[2]!==t.z||n[3]!==t.w)&&(e.uniform4ui(this.addr,t.x,t.y,t.z,t.w),n[0]=t.x,n[1]=t.y,n[2]=t.z,n[3]=t.w);else{if(Rc(n,t))return;e.uniform4uiv(this.addr,t),zc(n,t)}}function nl(e){return e.version===0&&(e.compareFunction=519,e.needsUpdate=!0),e}function rl(e,t,n){let r=this.cache,i=n.allocateTextureUnit();r[0]!==i&&(e.uniform1i(this.addr,i),r[0]=i);let a;a=this.type===e.SAMPLER_2D_SHADOW?nl(Dc):Ec,n.setTexture2D(t||a,i)}function il(e,t,n){let r=this.cache,i=n.allocateTextureUnit();r[0]!==i&&(e.uniform1i(this.addr,i),r[0]=i),n.setTexture3D(t||Ac,i)}function al(e,t,n){let r=this.cache,i=n.allocateTextureUnit();r[0]!==i&&(e.uniform1i(this.addr,i),r[0]=i);let a;a=this.type===e.SAMPLER_CUBE_SHADOW?nl(Oc):jc,n.setTextureCube(t||a,i)}function ol(e,t,n){let r=this.cache,i=n.allocateTextureUnit();r[0]!==i&&(e.uniform1i(this.addr,i),r[0]=i),n.setTexture2DArray(t||kc,i)}function sl(e){switch(e){case 5126:return Vc;case 35664:return Hc;case 35665:return Uc;case 35666:return Wc;case 35674:return Gc;case 35675:return Kc;case 35676:return qc;case 5124:case 35670:return Jc;case 35667:case 35671:return Yc;case 35668:case 35672:return Xc;case 35669:case 35673:return Zc;case 5125:return Qc;case 36294:return $c;case 36295:return el;case 36296:return tl;case 35678:case 36198:case 36298:case 36306:case 35682:return rl;case 35679:case 36299:case 36307:return il;case 35680:case 36300:case 36308:case 36293:return al;case 36289:case 36303:case 36311:case 36292:return ol}}function cl(e,t){e.uniform1fv(this.addr,t)}function ll(e,t){let n=Lc(t,this.size,2);e.uniform2fv(this.addr,n)}function ul(e,t){let n=Lc(t,this.size,3);e.uniform3fv(this.addr,n)}function dl(e,t){let n=Lc(t,this.size,4);e.uniform4fv(this.addr,n)}function fl(e,t){let n=Lc(t,this.size,4);e.uniformMatrix2fv(this.addr,!1,n)}function pl(e,t){let n=Lc(t,this.size,9);e.uniformMatrix3fv(this.addr,!1,n)}function ml(e,t){let n=Lc(t,this.size,16);e.uniformMatrix4fv(this.addr,!1,n)}function hl(e,t){e.uniform1iv(this.addr,t)}function gl(e,t){e.uniform2iv(this.addr,t)}function _l(e,t){e.uniform3iv(this.addr,t)}function vl(e,t){e.uniform4iv(this.addr,t)}function yl(e,t){e.uniform1uiv(this.addr,t)}function bl(e,t){e.uniform2uiv(this.addr,t)}function xl(e,t){e.uniform3uiv(this.addr,t)}function Sl(e,t){e.uniform4uiv(this.addr,t)}function Cl(e,t,n){let r=this.cache,i=t.length,a=Bc(n,i);Rc(r,a)||(e.uniform1iv(this.addr,a),zc(r,a));let o;o=this.type===e.SAMPLER_2D_SHADOW?nl(Dc):Ec;for(let e=0;e!==i;++e)n.setTexture2D(t[e]||o,a[e])}function wl(e,t,n){let r=this.cache,i=t.length,a=Bc(n,i);Rc(r,a)||(e.uniform1iv(this.addr,a),zc(r,a));for(let e=0;e!==i;++e)n.setTexture3D(t[e]||Ac,a[e])}function Tl(e,t,n){let r=this.cache,i=t.length,a=Bc(n,i);Rc(r,a)||(e.uniform1iv(this.addr,a),zc(r,a));let o;o=this.type===e.SAMPLER_CUBE_SHADOW?nl(Oc):jc;for(let e=0;e!==i;++e)n.setTextureCube(t[e]||o,a[e])}function El(e,t,n){let r=this.cache,i=t.length,a=Bc(n,i);Rc(r,a)||(e.uniform1iv(this.addr,a),zc(r,a));for(let e=0;e!==i;++e)n.setTexture2DArray(t[e]||kc,a[e])}function Dl(e){switch(e){case 5126:return cl;case 35664:return ll;case 35665:return ul;case 35666:return dl;case 35674:return fl;case 35675:return pl;case 35676:return ml;case 5124:case 35670:return hl;case 35667:case 35671:return gl;case 35668:case 35672:return _l;case 35669:case 35673:return vl;case 5125:return yl;case 36294:return bl;case 36295:return xl;case 36296:return Sl;case 35678:case 36198:case 36298:case 36306:case 35682:return Cl;case 35679:case 36299:case 36307:return wl;case 35680:case 36300:case 36308:case 36293:return Tl;case 36289:case 36303:case 36311:case 36292:return El}}var Ol=class{constructor(e,t,n){this.id=e,this.addr=n,this.cache=[],this.type=t.type,this.setValue=sl(t.type)}},kl=class{constructor(e,t,n){this.id=e,this.addr=n,this.cache=[],this.type=t.type,this.size=t.size,this.setValue=Dl(t.type)}},Al=class{constructor(e){this.id=e,this.seq=[],this.map={}}setValue(e,t,n){let r=this.seq;for(let i=0,a=r.length;i!==a;++i){let a=r[i];a.setValue(e,t[a.id],n)}}},jl=/(\w+)(\])?(\[|\.)?/g;function Ml(e,t){e.seq.push(t),e.map[t.id]=t}function Nl(e,t,n){let r=e.name,i=r.length;for(jl.lastIndex=0;;){let a=jl.exec(r),o=jl.lastIndex,s=a[1],c=a[2]===`]`,l=a[3];if(c&&(s|=0),l===void 0||l===`[`&&o+2===i){Ml(n,l===void 0?new Ol(s,e,t):new kl(s,e,t));break}{let e=n.map[s];e===void 0&&(e=new Al(s),Ml(n,e)),n=e}}}var Pl=class{constructor(e,t){this.seq=[],this.map={};let n=e.getProgramParameter(t,e.ACTIVE_UNIFORMS);for(let r=0;r<n;++r){let n=e.getActiveUniform(t,r);Nl(n,e.getUniformLocation(t,n.name),this)}let r=[],i=[];for(let t of this.seq)t.type===e.SAMPLER_2D_SHADOW||t.type===e.SAMPLER_CUBE_SHADOW||t.type===e.SAMPLER_2D_ARRAY_SHADOW?r.push(t):i.push(t);r.length>0&&(this.seq=r.concat(i))}setValue(e,t,n,r){let i=this.map[t];i!==void 0&&i.setValue(e,n,r)}setOptional(e,t,n){let r=t[n];r!==void 0&&this.setValue(e,n,r)}static upload(e,t,n,r){for(let i=0,a=t.length;i!==a;++i){let a=t[i],o=n[a.id];o.needsUpdate!==!1&&a.setValue(e,o.value,r)}}static seqWithValue(e,t){let n=[];for(let r=0,i=e.length;r!==i;++r){let i=e[r];i.id in t&&n.push(i)}return n}};function Fl(e,t,n){let r=e.createShader(t);return e.shaderSource(r,n),e.compileShader(r),r}var Il=37297,Ll=0;function Rl(e,t){let n=e.split(`
`),r=[],i=Math.max(t-6,0),a=Math.min(t+6,n.length);for(let e=i;e<a;e++){let i=e+1;r.push(`${i===t?`>`:` `} ${i}: ${n[e]}`)}return r.join(`
`)}var zl=new H;function Bl(e){Rt._getMatrix(zl,Rt.workingColorSpace,e);let t=`mat3( ${zl.elements.map(e=>e.toFixed(4))} )`;switch(Rt.getTransfer(e)){case Be:return[t,`LinearTransferOETF`];case Ve:return[t,`sRGBTransferOETF`];default:return R(`WebGLProgram: Unsupported color space: `,e),[t,`LinearTransferOETF`]}}function Vl(e,t,n){let r=e.getShaderParameter(t,e.COMPILE_STATUS),i=(e.getShaderInfoLog(t)||``).trim();if(r&&i===``)return``;let a=/ERROR: 0:(\d+)/.exec(i);if(a){let r=parseInt(a[1]);return n.toUpperCase()+`

`+i+`

`+Rl(e.getShaderSource(t),r)}return i}function Hl(e,t){let n=Bl(t);return[`vec4 ${e}( vec4 value ) {`,`	return ${n[1]}( vec4( ${n[0]} * value.rgb, value.a ) );`,`}`].join(`
`)}var Ul={1:`Linear`,2:`Reinhard`,3:`Cineon`,4:`ACESFilmic`,6:`AgX`,7:`Neutral`,5:`Custom`};function Wl(e,t){let n=Ul[t];return n===void 0?(R(`WebGLProgram: Unsupported toneMapping:`,t),`vec3 `+e+`( vec3 color ) { return LinearToneMapping( color ); }`):`vec3 `+e+`( vec3 color ) { return `+n+`ToneMapping( color ); }`}var Gl=new V;function Kl(){return Rt.getLuminanceCoefficients(Gl),[`float luminance( const in vec3 rgb ) {`,`	const vec3 weights = vec3( ${Gl.x.toFixed(4)}, ${Gl.y.toFixed(4)}, ${Gl.z.toFixed(4)} );`,`	return dot( weights, rgb );`,`}`].join(`
`)}function ql(e){return[e.extensionClipCullDistance?`#extension GL_ANGLE_clip_cull_distance : require`:``,e.extensionMultiDraw?`#extension GL_ANGLE_multi_draw : require`:``].filter(Xl).join(`
`)}function Jl(e){let t=[];for(let n in e){let r=e[n];r!==!1&&t.push(`#define `+n+` `+r)}return t.join(`
`)}function Yl(e,t){let n={},r=e.getProgramParameter(t,e.ACTIVE_ATTRIBUTES);for(let i=0;i<r;i++){let r=e.getActiveAttrib(t,i),a=r.name,o=1;r.type===e.FLOAT_MAT2&&(o=2),r.type===e.FLOAT_MAT3&&(o=3),r.type===e.FLOAT_MAT4&&(o=4),n[a]={type:r.type,location:e.getAttribLocation(t,a),locationSize:o}}return n}function Xl(e){return e!==``}function Zl(e,t){let n=t.numSpotLightShadows+t.numSpotLightMaps-t.numSpotLightShadowsWithMaps;return e.replace(/NUM_SUN_LIGHTS/g,t.numSunLights).replace(/NUM_DIR_LIGHTS/g,t.numDirLights).replace(/NUM_SPOT_LIGHTS/g,t.numSpotLights).replace(/NUM_SPOT_LIGHT_MAPS/g,t.numSpotLightMaps).replace(/NUM_SPOT_LIGHT_COORDS/g,n).replace(/NUM_RECT_AREA_LIGHTS/g,t.numRectAreaLights).replace(/NUM_POINT_LIGHTS/g,t.numPointLights).replace(/NUM_HEMI_LIGHTS/g,t.numHemiLights).replace(/NUM_SUN_LIGHT_SHADOWS/g,t.numSunLightShadows).replace(/NUM_DIR_LIGHT_SHADOWS/g,t.numDirLightShadows).replace(/NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS/g,t.numSpotLightShadowsWithMaps).replace(/NUM_SPOT_LIGHT_SHADOWS/g,t.numSpotLightShadows).replace(/NUM_POINT_LIGHT_SHADOWS/g,t.numPointLightShadows).replace(/NUM_LIGHT_PROBE_GRIDS/g,t.numLightProbeGrids)}function Ql(e,t){return e.replace(/NUM_CLIPPING_PLANES/g,t.numClippingPlanes).replace(/UNION_CLIPPING_PLANES/g,t.numClippingPlanes-t.numClipIntersection)}var $l=/^[ \t]*#include +<([\w\d./]+)>/gm;function eu(e){return e.replace($l,tu)}function tu(e,t){let n=Ws[t];if(n===void 0)throw Error(`THREE.WebGLProgram: Can not resolve #include <`+t+`>`);return eu(n)}var nu=/#pragma unroll_loop_start\s+for\s*\(\s*int\s+i\s*=\s*(\d+)\s*;\s*i\s*<\s*(\d+)\s*;\s*i\s*\+\+\s*\)\s*{([\s\S]+?)}\s+#pragma unroll_loop_end/g;function ru(e){return e.replace(nu,iu)}function iu(e,t,n,r){let i=``;for(let e=parseInt(t);e<parseInt(n);e++)i+=r.replace(/\[\s*i\s*\]/g,`[ `+e+` ]`).replace(/UNROLLED_LOOP_INDEX/g,e);return i}function au(e){let t=`precision ${e.precision} float;
	precision ${e.precision} int;
	precision ${e.precision} sampler2D;
	precision ${e.precision} samplerCube;
	precision ${e.precision} sampler3D;
	precision ${e.precision} sampler2DArray;
	precision ${e.precision} sampler2DShadow;
	precision ${e.precision} samplerCubeShadow;
	precision ${e.precision} sampler2DArrayShadow;
	precision ${e.precision} isampler2D;
	precision ${e.precision} isampler3D;
	precision ${e.precision} isamplerCube;
	precision ${e.precision} isampler2DArray;
	precision ${e.precision} usampler2D;
	precision ${e.precision} usampler3D;
	precision ${e.precision} usamplerCube;
	precision ${e.precision} usampler2DArray;
	`;return e.precision===`highp`?t+=`
#define HIGH_PRECISION`:e.precision===`mediump`?t+=`
#define MEDIUM_PRECISION`:e.precision===`lowp`&&(t+=`
#define LOW_PRECISION`),t}var ou={1:`SHADOWMAP_TYPE_PCF`,3:`SHADOWMAP_TYPE_VSM`};function su(e){return ou[e.shadowMapType]||`SHADOWMAP_TYPE_BASIC`}var cu={302:`ENVMAP_MODE_REFRACTION`};function lu(e){return e.envMap===!1?`ENVMAP_MODE_REFLECTION`:cu[e.envMapMode]||`ENVMAP_MODE_REFLECTION`}var uu={0:`ENVMAP_BLENDING_MULTIPLY`,1:`ENVMAP_BLENDING_MIX`,2:`ENVMAP_BLENDING_ADD`};function du(e){return e.envMap===!1?`ENVMAP_BLENDING_NONE`:uu[e.combine]||`ENVMAP_BLENDING_NONE`}function fu(e,t,n,r){let i=e.getContext(),a=n.defines,o=n.vertexShader,s=n.fragmentShader,c=su(n),l=n.envMapPMREM===!0?`ENVMAP_TYPE_PMREM`:`ENVMAP_TYPE_CUBE`,u=lu(n),d=du(n),f=ql(n),p=Jl(a),m=i.createProgram(),h,g,_=n.glslVersion?`#version `+n.glslVersion+`
`:``;n.isRawShaderMaterial?(h=[`#define SHADER_TYPE `+n.shaderType,`#define SHADER_NAME `+n.shaderName,p].filter(Xl).join(`
`),h.length>0&&(h+=`
`),g=[`#define SHADER_TYPE `+n.shaderType,`#define SHADER_NAME `+n.shaderName,p].filter(Xl).join(`
`),g.length>0&&(g+=`
`)):(h=[au(n),`#define SHADER_TYPE `+n.shaderType,`#define SHADER_NAME `+n.shaderName,p,n.extensionClipCullDistance?`#define USE_CLIP_DISTANCE`:``,n.batching?`#define USE_BATCHING`:``,n.batchingColor?`#define USE_BATCHING_COLOR`:``,n.instancing?`#define USE_INSTANCING`:``,n.instancingColor?`#define USE_INSTANCING_COLOR`:``,n.instancingMorph?`#define USE_INSTANCING_MORPH`:``,n.useFog&&n.fog?`#define USE_FOG`:``,n.useFog&&n.fogExp2?`#define FOG_EXP2`:``,n.map?`#define USE_MAP`:``,n.envMap?`#define USE_ENVMAP`:``,n.envMap?`#define `+u:``,n.lightMap?`#define USE_LIGHTMAP`:``,n.aoMap?`#define USE_AOMAP`:``,n.bumpMap?`#define USE_BUMPMAP`:``,n.normalMap?`#define USE_NORMALMAP`:``,n.normalMapObjectSpace?`#define USE_NORMALMAP_OBJECTSPACE`:``,n.normalMapTangentSpace?`#define USE_NORMALMAP_TANGENTSPACE`:``,n.displacementMap?`#define USE_DISPLACEMENTMAP`:``,n.emissiveMap?`#define USE_EMISSIVEMAP`:``,n.anisotropy?`#define USE_ANISOTROPY`:``,n.anisotropyMap?`#define USE_ANISOTROPYMAP`:``,n.clearcoatMap?`#define USE_CLEARCOATMAP`:``,n.clearcoatRoughnessMap?`#define USE_CLEARCOAT_ROUGHNESSMAP`:``,n.clearcoatNormalMap?`#define USE_CLEARCOAT_NORMALMAP`:``,n.diffuseRoughnessMap?`#define USE_DIFFUSE_ROUGHNESSMAP`:``,n.iridescenceMap?`#define USE_IRIDESCENCEMAP`:``,n.iridescenceThicknessMap?`#define USE_IRIDESCENCE_THICKNESSMAP`:``,n.specularMap?`#define USE_SPECULARMAP`:``,n.specularColorMap?`#define USE_SPECULAR_COLORMAP`:``,n.specularIntensityMap?`#define USE_SPECULAR_INTENSITYMAP`:``,n.roughnessMap?`#define USE_ROUGHNESSMAP`:``,n.metalnessMap?`#define USE_METALNESSMAP`:``,n.alphaMap?`#define USE_ALPHAMAP`:``,n.alphaHash?`#define USE_ALPHAHASH`:``,n.transmission?`#define USE_TRANSMISSION`:``,n.transmissionMap?`#define USE_TRANSMISSIONMAP`:``,n.thicknessMap?`#define USE_THICKNESSMAP`:``,n.sheenColorMap?`#define USE_SHEEN_COLORMAP`:``,n.sheenRoughnessMap?`#define USE_SHEEN_ROUGHNESSMAP`:``,n.mapUv?`#define MAP_UV `+n.mapUv:``,n.alphaMapUv?`#define ALPHAMAP_UV `+n.alphaMapUv:``,n.lightMapUv?`#define LIGHTMAP_UV `+n.lightMapUv:``,n.aoMapUv?`#define AOMAP_UV `+n.aoMapUv:``,n.emissiveMapUv?`#define EMISSIVEMAP_UV `+n.emissiveMapUv:``,n.bumpMapUv?`#define BUMPMAP_UV `+n.bumpMapUv:``,n.normalMapUv?`#define NORMALMAP_UV `+n.normalMapUv:``,n.displacementMapUv?`#define DISPLACEMENTMAP_UV `+n.displacementMapUv:``,n.metalnessMapUv?`#define METALNESSMAP_UV `+n.metalnessMapUv:``,n.roughnessMapUv?`#define ROUGHNESSMAP_UV `+n.roughnessMapUv:``,n.anisotropyMapUv?`#define ANISOTROPYMAP_UV `+n.anisotropyMapUv:``,n.clearcoatMapUv?`#define CLEARCOATMAP_UV `+n.clearcoatMapUv:``,n.clearcoatNormalMapUv?`#define CLEARCOAT_NORMALMAP_UV `+n.clearcoatNormalMapUv:``,n.clearcoatRoughnessMapUv?`#define CLEARCOAT_ROUGHNESSMAP_UV `+n.clearcoatRoughnessMapUv:``,n.diffuseRoughnessMapUv?`#define DIFFUSE_ROUGHNESSMAP_UV `+n.diffuseRoughnessMapUv:``,n.iridescenceMapUv?`#define IRIDESCENCEMAP_UV `+n.iridescenceMapUv:``,n.iridescenceThicknessMapUv?`#define IRIDESCENCE_THICKNESSMAP_UV `+n.iridescenceThicknessMapUv:``,n.sheenColorMapUv?`#define SHEEN_COLORMAP_UV `+n.sheenColorMapUv:``,n.sheenRoughnessMapUv?`#define SHEEN_ROUGHNESSMAP_UV `+n.sheenRoughnessMapUv:``,n.specularMapUv?`#define SPECULARMAP_UV `+n.specularMapUv:``,n.specularColorMapUv?`#define SPECULAR_COLORMAP_UV `+n.specularColorMapUv:``,n.specularIntensityMapUv?`#define SPECULAR_INTENSITYMAP_UV `+n.specularIntensityMapUv:``,n.transmissionMapUv?`#define TRANSMISSIONMAP_UV `+n.transmissionMapUv:``,n.thicknessMapUv?`#define THICKNESSMAP_UV `+n.thicknessMapUv:``,n.vertexTangents&&n.flatShading===!1?`#define USE_TANGENT`:``,n.vertexNormals?`#define HAS_NORMAL`:``,n.vertexColors?`#define USE_COLOR`:``,n.vertexAlphas?`#define USE_COLOR_ALPHA`:``,n.vertexUv1s?`#define USE_UV1`:``,n.vertexUv2s?`#define USE_UV2`:``,n.vertexUv3s?`#define USE_UV3`:``,n.pointsUvs?`#define USE_POINTS_UV`:``,n.flatShading?`#define FLAT_SHADED`:``,n.skinning?`#define USE_SKINNING`:``,n.morphTargets?`#define USE_MORPHTARGETS`:``,n.morphNormals&&n.flatShading===!1?`#define USE_MORPHNORMALS`:``,n.morphColors?`#define USE_MORPHCOLORS`:``,n.morphTargetsCount>0?`#define MORPHTARGETS_TEXTURE_STRIDE `+n.morphTextureStride:``,n.morphTargetsCount>0?`#define MORPHTARGETS_COUNT `+n.morphTargetsCount:``,n.doubleSided?`#define DOUBLE_SIDED`:``,n.flipSided?`#define FLIP_SIDED`:``,n.shadowMapEnabled?`#define USE_SHADOWMAP`:``,n.shadowMapEnabled?`#define `+c:``,n.sizeAttenuation?`#define USE_SIZEATTENUATION`:``,n.numLightProbes>0?`#define USE_LIGHT_PROBES`:``,n.logarithmicDepthBuffer?`#define USE_LOGARITHMIC_DEPTH_BUFFER`:``,n.reversedDepthBuffer?`#define USE_REVERSED_DEPTH_BUFFER`:``,`uniform mat4 modelMatrix;`,`uniform mat4 modelViewMatrix;`,`uniform mat4 projectionMatrix;`,`uniform mat4 viewMatrix;`,`uniform mat3 normalMatrix;`,`uniform vec3 cameraPosition;`,`uniform bool isOrthographic;`,`#ifdef USE_INSTANCING`,`	attribute mat4 instanceMatrix;`,`#endif`,`#ifdef USE_INSTANCING_COLOR`,`	attribute vec3 instanceColor;`,`#endif`,`#ifdef USE_INSTANCING_MORPH`,`	uniform sampler2D morphTexture;`,`#endif`,`attribute vec3 position;`,`attribute vec3 normal;`,`attribute vec2 uv;`,`#ifdef USE_UV1`,`	attribute vec2 uv1;`,`#endif`,`#ifdef USE_UV2`,`	attribute vec2 uv2;`,`#endif`,`#ifdef USE_UV3`,`	attribute vec2 uv3;`,`#endif`,`#ifdef USE_TANGENT`,`	attribute vec4 tangent;`,`#endif`,`#if defined( USE_COLOR_ALPHA )`,`	attribute vec4 color;`,`#elif defined( USE_COLOR )`,`	attribute vec3 color;`,`#endif`,`#ifdef USE_SKINNING`,`	attribute vec4 skinIndex;`,`	attribute vec4 skinWeight;`,`#endif`,`
`].filter(Xl).join(`
`),g=[au(n),`#define SHADER_TYPE `+n.shaderType,`#define SHADER_NAME `+n.shaderName,p,n.useFog&&n.fog?`#define USE_FOG`:``,n.useFog&&n.fogExp2?`#define FOG_EXP2`:``,n.alphaToCoverage?`#define ALPHA_TO_COVERAGE`:``,n.map?`#define USE_MAP`:``,n.matcap?`#define USE_MATCAP`:``,n.envMap?`#define USE_ENVMAP`:``,n.envMap?`#define `+l:``,n.envMap?`#define `+u:``,n.envMap?`#define `+d:``,n.envMapPMREM?`#define ENVMAP_MAX_LOD `+n.envMapMaxLod+`.0`:``,n.envMapPMREM?`#define ENVMAP_SIZE `+n.envMapSize+`.0`:``,n.lightMap?`#define USE_LIGHTMAP`:``,n.aoMap?`#define USE_AOMAP`:``,n.bumpMap?`#define USE_BUMPMAP`:``,n.normalMap?`#define USE_NORMALMAP`:``,n.normalMapObjectSpace?`#define USE_NORMALMAP_OBJECTSPACE`:``,n.normalMapTangentSpace?`#define USE_NORMALMAP_TANGENTSPACE`:``,n.packedNormalMap?`#define USE_PACKED_NORMALMAP`:``,n.emissiveMap?`#define USE_EMISSIVEMAP`:``,n.anisotropy?`#define USE_ANISOTROPY`:``,n.anisotropyMap?`#define USE_ANISOTROPYMAP`:``,n.clearcoat?`#define USE_CLEARCOAT`:``,n.clearcoatMap?`#define USE_CLEARCOATMAP`:``,n.clearcoatRoughnessMap?`#define USE_CLEARCOAT_ROUGHNESSMAP`:``,n.clearcoatNormalMap?`#define USE_CLEARCOAT_NORMALMAP`:``,n.diffuseRoughness?`#define USE_DIFFUSE_ROUGHNESS`:``,n.diffuseRoughnessMap?`#define USE_DIFFUSE_ROUGHNESSMAP`:``,n.dispersion?`#define USE_DISPERSION`:``,n.retroreflection?`#define USE_RETROREFLECTION`:``,n.iridescence?`#define USE_IRIDESCENCE`:``,n.iridescenceMap?`#define USE_IRIDESCENCEMAP`:``,n.iridescenceThicknessMap?`#define USE_IRIDESCENCE_THICKNESSMAP`:``,n.specularMap?`#define USE_SPECULARMAP`:``,n.specularColorMap?`#define USE_SPECULAR_COLORMAP`:``,n.specularIntensityMap?`#define USE_SPECULAR_INTENSITYMAP`:``,n.roughnessMap?`#define USE_ROUGHNESSMAP`:``,n.metalnessMap?`#define USE_METALNESSMAP`:``,n.alphaMap?`#define USE_ALPHAMAP`:``,n.alphaTest?`#define USE_ALPHATEST`:``,n.alphaHash?`#define USE_ALPHAHASH`:``,n.sheen?`#define USE_SHEEN`:``,n.sheenColorMap?`#define USE_SHEEN_COLORMAP`:``,n.sheenRoughnessMap?`#define USE_SHEEN_ROUGHNESSMAP`:``,n.transmission?`#define USE_TRANSMISSION`:``,n.transmissionMap?`#define USE_TRANSMISSIONMAP`:``,n.thicknessMap?`#define USE_THICKNESSMAP`:``,n.vertexTangents&&n.flatShading===!1?`#define USE_TANGENT`:``,n.vertexColors||n.instancingColor?`#define USE_COLOR`:``,n.vertexAlphas||n.batchingColor?`#define USE_COLOR_ALPHA`:``,n.vertexUv1s?`#define USE_UV1`:``,n.vertexUv2s?`#define USE_UV2`:``,n.vertexUv3s?`#define USE_UV3`:``,n.pointsUvs?`#define USE_POINTS_UV`:``,n.gradientMap?`#define USE_GRADIENTMAP`:``,n.flatShading?`#define FLAT_SHADED`:``,n.doubleSided?`#define DOUBLE_SIDED`:``,n.flipSided?`#define FLIP_SIDED`:``,n.shadowMapEnabled?`#define USE_SHADOWMAP`:``,n.shadowMapEnabled?`#define `+c:``,n.premultipliedAlpha?`#define PREMULTIPLIED_ALPHA`:``,n.numLightProbes>0?`#define USE_LIGHT_PROBES`:``,n.decodeVideoTexture?`#define DECODE_VIDEO_TEXTURE`:``,n.decodeVideoTextureEmissive?`#define DECODE_VIDEO_TEXTURE_EMISSIVE`:``,n.logarithmicDepthBuffer?`#define USE_LOGARITHMIC_DEPTH_BUFFER`:``,n.reversedDepthBuffer?`#define USE_REVERSED_DEPTH_BUFFER`:``,`uniform mat4 viewMatrix;`,`uniform vec3 cameraPosition;`,`uniform bool isOrthographic;`,n.toneMapping===0?``:`#define TONE_MAPPING`,n.toneMapping===0?``:Ws.tonemapping_pars_fragment,n.toneMapping===0?``:Wl(`toneMapping`,n.toneMapping),n.dithering?`#define DITHERING`:``,n.opaque?`#define OPAQUE`:``,Ws.colorspace_pars_fragment,Hl(`linearToOutputTexel`,n.outputColorSpace),Kl(),n.useDepthPacking?`#define DEPTH_PACKING `+n.depthPacking:``,`
`].filter(Xl).join(`
`)),o=eu(o),o=Zl(o,n),o=Ql(o,n),s=eu(s),s=Zl(s,n),s=Ql(s,n),o=ru(o),s=ru(s),n.isRawShaderMaterial!==!0&&(_=`#version 300 es
`,h=[f,`#define attribute in`,`#define varying out`,`#define texture2D texture`].join(`
`)+`
`+h,g=[`#define varying in`,n.glslVersion===`300 es`?``:`layout(location = 0) out highp vec4 pc_fragColor;`,n.glslVersion===`300 es`?``:`#define gl_FragColor pc_fragColor`,`#define gl_FragDepthEXT gl_FragDepth`,`#define texture2D texture`,`#define textureCube texture`,`#define texture2DProj textureProj`,`#define texture2DLodEXT textureLod`,`#define texture2DProjLodEXT textureProjLod`,`#define textureCubeLodEXT textureLod`,`#define texture2DGradEXT textureGrad`,`#define texture2DProjGradEXT textureProjGrad`,`#define textureCubeGradEXT textureGrad`].join(`
`)+`
`+g);let v=_+h+o,y=_+g+s,b=Fl(i,i.VERTEX_SHADER,v),x=Fl(i,i.FRAGMENT_SHADER,y);i.attachShader(m,b),i.attachShader(m,x),n.index0AttributeName===void 0?n.hasPositionAttribute===!0&&i.bindAttribLocation(m,0,`position`):i.bindAttribLocation(m,0,n.index0AttributeName),i.linkProgram(m);function S(t){if(e.debug.checkShaderErrors){let n=i.getProgramInfoLog(m)||``,r=i.getShaderInfoLog(b)||``,a=i.getShaderInfoLog(x)||``,o=n.trim(),s=r.trim(),c=a.trim(),l=!0,u=!0;if(i.getProgramParameter(m,i.LINK_STATUS)===!1){if(l=!1,typeof e.debug.onShaderError==`function`)e.debug.onShaderError(i,m,b,x);else{let e=Vl(i,b,`vertex`),n=Vl(i,x,`fragment`);z(`WebGLProgram: Shader Error `+i.getError()+` - VALIDATE_STATUS `+i.getProgramParameter(m,i.VALIDATE_STATUS)+`

Material Name: `+t.name+`
Material Type: `+t.type+`

Program Info Log: `+o+`
`+e+`
`+n)}}else o===``?(s===``||c===``)&&(u=!1):R(`WebGLProgram: Program Info Log:`,o);u&&(t.diagnostics={runnable:l,programLog:o,vertexShader:{log:s,prefix:h},fragmentShader:{log:c,prefix:g}})}i.deleteShader(b),i.deleteShader(x),C=new Pl(i,m),w=Yl(i,m)}let C;this.getUniforms=function(){return C===void 0&&S(this),C};let w;this.getAttributes=function(){return w===void 0&&S(this),w};let T=n.rendererExtensionParallelShaderCompile===!1;return this.isReady=function(){return T===!1&&(T=i.getProgramParameter(m,Il)),T},this.destroy=function(){r.releaseStatesOfProgram(this),i.deleteProgram(m),this.program=void 0},this.type=n.shaderType,this.name=n.shaderName,this.id=Ll++,this.cacheKey=t,this.usedTimes=1,this.program=m,this.vertexShader=b,this.fragmentShader=x,this}var pu=0,mu=class{constructor(){this.shaderCache=new Map,this.materialCache=new Map}update(e,t,n){let r=this._getShaderCacheForMaterial(e);return r.has(t)===!1&&(r.add(t),t.usedTimes++),r.has(n)===!1&&(r.add(n),n.usedTimes++),this}remove(e){let t=this.materialCache.get(e);for(let e of t)e.usedTimes--,e.usedTimes===0&&this.shaderCache.delete(e.code);return this.materialCache.delete(e),this}getVertexShaderStage(e){return this._getShaderStage(e.vertexShader)}getFragmentShaderStage(e){return this._getShaderStage(e.fragmentShader)}dispose(){this.shaderCache.clear(),this.materialCache.clear()}_getShaderCacheForMaterial(e){let t=this.materialCache,n=t.get(e);return n===void 0&&(n=new Set,t.set(e,n)),n}_getShaderStage(e){let t=this.shaderCache,n=t.get(e);return n===void 0&&(n=new hu(e),t.set(e,n)),n}},hu=class{constructor(e){this.id=pu++,this.code=e,this.usedTimes=0}};function gu(e){return e===1030||e===37490||e===36285}function _u(e,t,n,r,i,a){let o=new fn,s=new mu,c=new Set,l=[],u=new Map,d=r.logarithmicDepthBuffer,f={MeshDepthMaterial:`depth`,MeshDistanceMaterial:`distance`,MeshNormalMaterial:`normal`,MeshBasicMaterial:`basic`,MeshLambertMaterial:`lambert`,MeshPhongMaterial:`phong`,MeshToonMaterial:`toon`,MeshStandardMaterial:`physical`,MeshPhysicalMaterial:`physical`,MeshMatcapMaterial:`matcap`,LineBasicMaterial:`basic`,LineDashedMaterial:`dashed`,PointsMaterial:`points`,ShadowMaterial:`shadow`,SpriteMaterial:`sprite`};function p(e){return c.add(e),e===0?`uv`:`uv${e}`}function m(i,o,l,u,m,h){let g=u.fog,_=m.geometry,v=i.isMeshStandardMaterial||i.isMeshLambertMaterial||i.isMeshPhongMaterial?u.environment:null,y=i.isMeshStandardMaterial||i.isMeshLambertMaterial&&!i.envMap||i.isMeshPhongMaterial&&!i.envMap,b=t.get(i.envMap||v,y),x=f[i.type],S=r.precision;i.precision!==null&&(S=r.getMaxPrecision(i.precision),S!==i.precision&&R(`WebGLProgram.getParameters:`,i.precision,`not supported, using`,S,`instead.`));let C=_.morphAttributes.position||_.morphAttributes.normal||_.morphAttributes.color,w=C===void 0?0:C.length,T=0;_.morphAttributes.position!==void 0&&(T=1),_.morphAttributes.normal!==void 0&&(T=2),_.morphAttributes.color!==void 0&&(T=3);let E,D,O,k;if(x){let e=Gs[x];E=e.vertexShader,D=e.fragmentShader}else{E=i.vertexShader,D=i.fragmentShader;let e=s.getVertexShaderStage(i),t=s.getFragmentShaderStage(i);s.update(i,e,t),O=e.id,k=t.id}let A=e.getRenderTarget(),ee=e.state.buffers.depth.getReversed(),j=m.isInstancedMesh===!0,te=m.isBatchedMesh===!0,M=!!i.map,ne=!!i.matcap,N=!!b,re=N&&b.isPMREMTexture===!0,ie=!!i.aoMap,ae=!!i.lightMap,oe=!!i.bumpMap&&i.wireframe===!1,se=!!i.normalMap,ce=!!i.displacementMap,le=!!i.emissiveMap,P=!!i.metalnessMap,ue=!!i.roughnessMap,de=i.anisotropy>0,fe=i.clearcoat>0,pe=i.diffuseRoughness>0,me=i.dispersion>0,he=i.retroreflectivity>0,ge=i.iridescence>0,_e=i.sheen>0,ve=i.transmission>0,ye=de&&!!i.anisotropyMap,be=fe&&!!i.clearcoatMap,xe=fe&&!!i.clearcoatNormalMap,Se=fe&&!!i.clearcoatRoughnessMap,Ce=pe&&!!i.diffuseRoughnessMap,we=ge&&!!i.iridescenceMap,Te=ge&&!!i.iridescenceThicknessMap,Ee=_e&&!!i.sheenColorMap,De=_e&&!!i.sheenRoughnessMap,Oe=!!i.specularMap,ke=!!i.specularColorMap,Ae=!!i.specularIntensityMap,je=ve&&!!i.transmissionMap,Me=ve&&!!i.thicknessMap,Ne=!!i.gradientMap,Pe=!!i.alphaMap,F=i.alphaTest>0,Fe=!!i.alphaHash,Ie=!!i.extensions,Le=0;i.toneMapped&&(A===null||A.isXRRenderTarget===!0)&&(Le=e.toneMapping);let I=re?b.isCompressedCubeTexture?b.image[0].mipmaps:b.mipmaps:null,Re={shaderID:x,shaderType:i.type,shaderName:i.name,vertexShader:E,fragmentShader:D,defines:i.defines,customVertexShaderID:O,customFragmentShaderID:k,isRawShaderMaterial:i.isRawShaderMaterial===!0,glslVersion:i.glslVersion,precision:S,batching:te,batchingColor:te&&m._colorsTexture!==null,instancing:j,instancingColor:j&&m.instanceColor!==null,instancingMorph:j&&m.morphTexture!==null,outputColorSpace:A===null?e.outputColorSpace:A.isXRRenderTarget===!0?A.texture.colorSpace:Rt.workingColorSpace,alphaToCoverage:!!i.alphaToCoverage,map:M,matcap:ne,envMap:N,envMapMode:N&&b.mapping,envMapPMREM:re,envMapMaxLod:re?I.length-1:null,envMapSize:re?I[0].width:null,aoMap:ie,lightMap:ae,bumpMap:oe,normalMap:se,displacementMap:ce,emissiveMap:le,normalMapObjectSpace:se&&i.normalMapType===1,normalMapTangentSpace:se&&i.normalMapType===0,packedNormalMap:se&&i.normalMapType===0&&gu(i.normalMap.format),metalnessMap:P,roughnessMap:ue,anisotropy:de,anisotropyMap:ye,clearcoat:fe,clearcoatMap:be,clearcoatNormalMap:xe,clearcoatRoughnessMap:Se,diffuseRoughness:pe,diffuseRoughnessMap:Ce,dispersion:me,retroreflection:he,iridescence:ge,iridescenceMap:we,iridescenceThicknessMap:Te,sheen:_e,sheenColorMap:Ee,sheenRoughnessMap:De,specularMap:Oe,specularColorMap:ke,specularIntensityMap:Ae,transmission:ve,transmissionMap:je,thicknessMap:Me,gradientMap:Ne,opaque:i.transparent===!1&&i.blending===1&&i.alphaToCoverage===!1,alphaMap:Pe,alphaTest:F,alphaHash:Fe,combine:i.combine,mapUv:M&&p(i.map.channel),aoMapUv:ie&&p(i.aoMap.channel),lightMapUv:ae&&p(i.lightMap.channel),bumpMapUv:oe&&p(i.bumpMap.channel),normalMapUv:se&&p(i.normalMap.channel),displacementMapUv:ce&&p(i.displacementMap.channel),emissiveMapUv:le&&p(i.emissiveMap.channel),metalnessMapUv:P&&p(i.metalnessMap.channel),roughnessMapUv:ue&&p(i.roughnessMap.channel),anisotropyMapUv:ye&&p(i.anisotropyMap.channel),clearcoatMapUv:be&&p(i.clearcoatMap.channel),clearcoatNormalMapUv:xe&&p(i.clearcoatNormalMap.channel),clearcoatRoughnessMapUv:Se&&p(i.clearcoatRoughnessMap.channel),diffuseRoughnessMapUv:Ce&&p(i.diffuseRoughnessMap.channel),iridescenceMapUv:we&&p(i.iridescenceMap.channel),iridescenceThicknessMapUv:Te&&p(i.iridescenceThicknessMap.channel),sheenColorMapUv:Ee&&p(i.sheenColorMap.channel),sheenRoughnessMapUv:De&&p(i.sheenRoughnessMap.channel),specularMapUv:Oe&&p(i.specularMap.channel),specularColorMapUv:ke&&p(i.specularColorMap.channel),specularIntensityMapUv:Ae&&p(i.specularIntensityMap.channel),transmissionMapUv:je&&p(i.transmissionMap.channel),thicknessMapUv:Me&&p(i.thicknessMap.channel),alphaMapUv:Pe&&p(i.alphaMap.channel),vertexTangents:!!_.attributes.tangent&&(se||de),vertexNormals:!!_.attributes.normal,vertexColors:i.vertexColors,vertexAlphas:i.vertexColors===!0&&!!_.attributes.color&&_.attributes.color.itemSize===4,pointsUvs:m.isPoints===!0&&!!_.attributes.uv&&(M||Pe),fog:!!g,useFog:i.fog===!0,fogExp2:!!g&&g.isFogExp2,flatShading:i.wireframe===!1&&(i.flatShading===!0||_.attributes.normal===void 0&&se===!1&&(i.isMeshLambertMaterial||i.isMeshPhongMaterial||i.isMeshStandardMaterial||i.isMeshPhysicalMaterial)),sizeAttenuation:i.sizeAttenuation===!0,logarithmicDepthBuffer:d,reversedDepthBuffer:ee,skinning:m.isSkinnedMesh===!0,hasPositionAttribute:_.attributes.position!==void 0,morphTargets:_.morphAttributes.position!==void 0,morphNormals:_.morphAttributes.normal!==void 0,morphColors:_.morphAttributes.color!==void 0,morphTargetsCount:w,morphTextureStride:T,numSunLights:o.sun.length,numDirLights:o.directional.length,numPointLights:o.point.length,numSpotLights:o.spot.length,numSpotLightMaps:o.spotLightMap.length,numRectAreaLights:o.rectArea.length,numHemiLights:o.hemi.length,numSunLightShadows:o.sunShadowMap.length,numDirLightShadows:o.directionalShadowMap.length,numPointLightShadows:o.pointShadowMap.length,numSpotLightShadows:o.spotShadowMap.length,numSpotLightShadowsWithMaps:o.numSpotLightShadowsWithMaps,numLightProbes:o.numLightProbes,numLightProbeGrids:h.filter(e=>e.texture!==null).length,numClippingPlanes:a.numPlanes,numClipIntersection:a.numIntersection,dithering:i.dithering,shadowMapEnabled:e.shadowMap.enabled&&l.length>0,shadowMapType:e.shadowMap.type,toneMapping:Le,decodeVideoTexture:M&&i.map.isVideoTexture===!0&&Rt.getTransfer(i.map.colorSpace)===`srgb`,decodeVideoTextureEmissive:le&&i.emissiveMap.isVideoTexture===!0&&Rt.getTransfer(i.emissiveMap.colorSpace)===`srgb`,premultipliedAlpha:i.premultipliedAlpha,doubleSided:i.side===2,flipSided:i.side===1,useDepthPacking:i.depthPacking>=0,depthPacking:i.depthPacking||0,index0AttributeName:i.index0AttributeName,extensionClipCullDistance:Ie&&i.extensions.clipCullDistance===!0&&n.has(`WEBGL_clip_cull_distance`),extensionMultiDraw:(Ie&&i.extensions.multiDraw===!0||te)&&n.has(`WEBGL_multi_draw`),rendererExtensionParallelShaderCompile:n.has(`KHR_parallel_shader_compile`),customProgramCacheKey:i.customProgramCacheKey()};return Re.vertexUv1s=c.has(1),Re.vertexUv2s=c.has(2),Re.vertexUv3s=c.has(3),c.clear(),Re}function h(t){let n=[];if(t.shaderID?n.push(t.shaderID):(n.push(t.customVertexShaderID),n.push(t.customFragmentShaderID)),t.defines!==void 0)for(let e in t.defines)n.push(e),n.push(t.defines[e]);return t.isRawShaderMaterial===!1&&(g(n,t),_(n,t),n.push(e.outputColorSpace)),n.push(t.customProgramCacheKey),n.join()}function g(e,t){e.push(t.precision),e.push(t.outputColorSpace),e.push(t.envMapMode),e.push(t.envMapPMREM),e.push(t.envMapMaxLod),e.push(t.envMapSize),e.push(t.mapUv),e.push(t.alphaMapUv),e.push(t.lightMapUv),e.push(t.aoMapUv),e.push(t.bumpMapUv),e.push(t.normalMapUv),e.push(t.displacementMapUv),e.push(t.emissiveMapUv),e.push(t.metalnessMapUv),e.push(t.roughnessMapUv),e.push(t.anisotropyMapUv),e.push(t.clearcoatMapUv),e.push(t.clearcoatNormalMapUv),e.push(t.clearcoatRoughnessMapUv),e.push(t.diffuseRoughnessMapUv),e.push(t.iridescenceMapUv),e.push(t.iridescenceThicknessMapUv),e.push(t.sheenColorMapUv),e.push(t.sheenRoughnessMapUv),e.push(t.specularMapUv),e.push(t.specularColorMapUv),e.push(t.specularIntensityMapUv),e.push(t.transmissionMapUv),e.push(t.thicknessMapUv),e.push(t.combine),e.push(t.fogExp2),e.push(t.sizeAttenuation),e.push(t.morphTargetsCount),e.push(t.numSunLights),e.push(t.numDirLights),e.push(t.numPointLights),e.push(t.numSpotLights),e.push(t.numSpotLightMaps),e.push(t.numHemiLights),e.push(t.numRectAreaLights),e.push(t.numSunLightShadows),e.push(t.numDirLightShadows),e.push(t.numPointLightShadows),e.push(t.numSpotLightShadows),e.push(t.numSpotLightShadowsWithMaps),e.push(t.numLightProbes),e.push(t.numLightProbeGrids),e.push(t.shadowMapType),e.push(t.toneMapping),e.push(t.numClippingPlanes),e.push(t.numClipIntersection),e.push(t.depthPacking)}function _(e,t){o.disableAll(),t.instancing&&o.enable(0),t.instancingColor&&o.enable(1),t.instancingMorph&&o.enable(2),t.matcap&&o.enable(3),t.envMap&&o.enable(4),t.normalMapObjectSpace&&o.enable(5),t.normalMapTangentSpace&&o.enable(6),t.clearcoat&&o.enable(7),t.iridescence&&o.enable(8),t.alphaTest&&o.enable(9),t.vertexColors&&o.enable(10),t.vertexAlphas&&o.enable(11),t.vertexUv1s&&o.enable(12),t.vertexUv2s&&o.enable(13),t.vertexUv3s&&o.enable(14),t.vertexTangents&&o.enable(15),t.anisotropy&&o.enable(16),t.alphaHash&&o.enable(17),t.batching&&o.enable(18),t.dispersion&&o.enable(19),t.retroreflection&&o.enable(24),t.diffuseRoughness&&o.enable(25),t.batchingColor&&o.enable(20),t.gradientMap&&o.enable(21),t.packedNormalMap&&o.enable(22),t.vertexNormals&&o.enable(23),e.push(o.mask),o.disableAll(),t.fog&&o.enable(0),t.useFog&&o.enable(1),t.flatShading&&o.enable(2),t.logarithmicDepthBuffer&&o.enable(3),t.reversedDepthBuffer&&o.enable(4),t.skinning&&o.enable(5),t.morphTargets&&o.enable(6),t.morphNormals&&o.enable(7),t.morphColors&&o.enable(8),t.premultipliedAlpha&&o.enable(9),t.shadowMapEnabled&&o.enable(10),t.doubleSided&&o.enable(11),t.flipSided&&o.enable(12),t.useDepthPacking&&o.enable(13),t.dithering&&o.enable(14),t.transmission&&o.enable(15),t.sheen&&o.enable(16),t.opaque&&o.enable(17),t.pointsUvs&&o.enable(18),t.decodeVideoTexture&&o.enable(19),t.decodeVideoTextureEmissive&&o.enable(20),t.alphaToCoverage&&o.enable(21),t.numLightProbeGrids>0&&o.enable(22),t.hasPositionAttribute&&o.enable(23),e.push(o.mask)}function v(e){let t=f[e.type],n;if(t){let e=Gs[t];n=jo.clone(e.uniforms)}else n=e.uniforms;return n}function y(t,n){let r=u.get(n);return r===void 0?(r=new fu(e,n,t,i),l.push(r),u.set(n,r)):++r.usedTimes,r}function b(e){if(--e.usedTimes===0){let t=l.indexOf(e);l[t]=l[l.length-1],l.pop(),u.delete(e.cacheKey),e.destroy()}}function x(e){s.remove(e)}function S(){s.dispose()}return{getParameters:m,getProgramCacheKey:h,getUniforms:v,acquireProgram:y,releaseProgram:b,releaseShaderCache:x,programs:l,dispose:S}}function vu(){let e=new WeakMap;function t(t){return e.has(t)}function n(t){let n=e.get(t);return n===void 0&&(n={},e.set(t,n)),n}function r(t){e.delete(t)}function i(t,n,r){e.get(t)[n]=r}function a(){e=new WeakMap}return{has:t,get:n,remove:r,update:i,dispose:a}}function yu(e,t){return e.groupOrder===t.groupOrder?e.renderOrder===t.renderOrder?e.material.id===t.material.id?e.materialVariant===t.materialVariant?e.z===t.z?e.id-t.id:e.z-t.z:e.materialVariant-t.materialVariant:e.material.id-t.material.id:e.renderOrder-t.renderOrder:e.groupOrder-t.groupOrder}function bu(e,t){return e.groupOrder===t.groupOrder?e.renderOrder===t.renderOrder?e.z===t.z?e.id-t.id:t.z-e.z:e.renderOrder-t.renderOrder:e.groupOrder-t.groupOrder}function xu(){let e=[],t=0,n=[],r=[],i=[];function a(){t=0,n.length=0,r.length=0,i.length=0}function o(e){let t=0;return e.isInstancedMesh&&(t+=2),e.isSkinnedMesh&&(t+=1),t}function s(n,r,i,a,s,c){let l=e[t];return l===void 0?(l={id:n.id,object:n,geometry:r,material:i,materialVariant:o(n),groupOrder:a,renderOrder:n.renderOrder,z:s,group:c},e[t]=l):(l.id=n.id,l.object=n,l.geometry=r,l.material=i,l.materialVariant=o(n),l.groupOrder=a,l.renderOrder=n.renderOrder,l.z=s,l.group=c),t++,l}function c(e,t,a,o,c,l,u){u.reversedDepth===!0&&(c=-c);let d=s(e,t,a,o,c,l);a.transmission>0?r.push(d):a.transparent===!0?i.push(d):n.push(d)}function l(e,t,a,o,c,l){let u=s(e,t,a,o,c,l);a.transmission>0?r.unshift(u):a.transparent===!0?i.unshift(u):n.unshift(u)}function u(e,t){n.length>1&&n.sort(e||yu),r.length>1&&r.sort(t||bu),i.length>1&&i.sort(t||bu)}function d(){for(let n=t,r=e.length;n<r;n++){let t=e[n];if(t.id===null)break;t.id=null,t.object=null,t.geometry=null,t.material=null,t.group=null}}return{opaque:n,transmissive:r,transparent:i,init:a,push:c,unshift:l,finish:d,sort:u}}function Su(){let e=new WeakMap;function t(t,n){let r=e.get(t),i;return r===void 0?(i=new xu,e.set(t,[i])):n>=r.length?(i=new xu,r.push(i)):i=r[n],i}function n(){e=new WeakMap}return{get:t,dispose:n}}function Cu(){let e={};return{get:function(t){if(e[t.id]!==void 0)return e[t.id];let n;switch(t.type){case`SunLight`:case`DirectionalLight`:n={direction:new V,color:new W};break;case`SpotLight`:n={position:new V,direction:new V,color:new W,distance:0,coneCos:0,penumbraCos:0,decay:0};break;case`PointLight`:n={position:new V,color:new W,distance:0,decay:0};break;case`HemisphereLight`:n={direction:new V,skyColor:new W,groundColor:new W};break;case`RectAreaLight`:n={color:new W,position:new V,halfWidth:new V,halfHeight:new V}}return e[t.id]=n,n}}}function wu(){let e={};return{get:function(t){if(e[t.id]!==void 0)return e[t.id];let n;switch(t.type){case`SunLight`:case`DirectionalLight`:case`SpotLight`:n={shadowIntensity:1,shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new B};break;case`PointLight`:n={shadowIntensity:1,shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new B,shadowCameraNear:1,shadowCameraFar:1e3}}return e[t.id]=n,n}}}var Tu=0;function Eu(e,t){return(t.castShadow?2:0)-(e.castShadow?2:0)+ +!!t.map-!!e.map}function Du(e){let t=new Cu,n=wu(),r={version:0,hash:{sunLength:-1,directionalLength:-1,pointLength:-1,spotLength:-1,rectAreaLength:-1,hemiLength:-1,numSunShadows:-1,numDirectionalShadows:-1,numPointShadows:-1,numSpotShadows:-1,numSpotMaps:-1,numLightProbes:-1},ambient:[0,0,0],probe:[],sun:[],sunShadow:[],sunShadowMap:[],sunShadowMatrix:[],sunShadowCascade:[],directional:[],directionalShadow:[],directionalShadowMap:[],directionalShadowMatrix:[],spot:[],spotLightMap:[],spotShadow:[],spotShadowMap:[],spotLightMatrix:[],rectArea:[],rectAreaLTC1:null,rectAreaLTC2:null,point:[],pointShadow:[],pointShadowMap:[],pointShadowMatrix:[],hemi:[],numSpotLightShadowsWithMaps:0,numLightProbes:0};for(let e=0;e<9;e++)r.probe.push(new V);let i=new V,a=new en,o=new en;function s(i){let a=0,o=0,s=0;for(let e=0;e<9;e++)r.probe[e].set(0,0,0);let c=0,l=0,u=0,d=0,f=0,p=0,m=0,h=0,g=0,_=0,v=0,y=0,b=0,x=0;i.sort(Eu);for(let e=0,S=i.length;e<S;e++){let S=i[e],C=S.color,w=S.intensity,T=S.distance,E=null;if(S.shadow&&S.shadow.map&&(E=S.shadow.map.texture.format===1030?S.shadow.map.texture:S.shadow.map.depthTexture||S.shadow.map.texture),S.isAmbientLight)a+=C.r*w,o+=C.g*w,s+=C.b*w;else if(S.isLightProbe){for(let e=0;e<9;e++)r.probe[e].addScaledVector(S.sh.coefficients[e],w);x++}else if(S.isSunLight){let e=t.get(S);if(e.color.copy(S.color).multiplyScalar(S.intensity),S.castShadow){let e=S.shadow,t=n.get(S);t.shadowIntensity=e.intensity,t.shadowBias=e.bias,t.shadowNormalBias=e.normalBias,t.shadowRadius=e.radius,t.shadowMapSize.copy(e.mapSize).multiply(e.getFrameExtents()),r.sunShadow[l]=t,r.sunShadowMap[l]=E;let i=e.getViewportCount();for(let t=0;t<i;t++)r.sunShadowMatrix[u+t]=e.getMatrix(t),r.sunShadowCascade[u+t]=e._cascadeData[t];u+=i,l++}r.sun[c]=e,c++}else if(S.isDirectionalLight){let e=t.get(S);if(e.color.copy(S.color).multiplyScalar(S.intensity),S.castShadow){let e=S.shadow,t=n.get(S);t.shadowIntensity=e.intensity,t.shadowBias=e.bias,t.shadowNormalBias=e.normalBias,t.shadowRadius=e.radius,t.shadowMapSize=e.mapSize,r.directionalShadow[d]=t,r.directionalShadowMap[d]=E,r.directionalShadowMatrix[d]=S.shadow.matrix,g++}r.directional[d]=e,d++}else if(S.isSpotLight){let e=t.get(S);e.position.setFromMatrixPosition(S.matrixWorld),e.color.copy(C).multiplyScalar(w),e.distance=T,e.coneCos=Math.cos(S.angle),e.penumbraCos=Math.cos(S.angle*(1-S.penumbra)),e.decay=S.decay,r.spot[p]=e;let i=S.shadow;if(S.map&&(r.spotLightMap[y]=S.map,y++,i.updateMatrices(S),S.castShadow&&b++),r.spotLightMatrix[p]=i.matrix,S.castShadow){let e=n.get(S);e.shadowIntensity=i.intensity,e.shadowBias=i.bias,e.shadowNormalBias=i.normalBias,e.shadowRadius=i.radius,e.shadowMapSize=i.mapSize,r.spotShadow[p]=e,r.spotShadowMap[p]=E,v++}p++}else if(S.isRectAreaLight){let e=t.get(S);e.color.copy(C).multiplyScalar(w),e.halfWidth.set(S.width*.5,0,0),e.halfHeight.set(0,S.height*.5,0),r.rectArea[m]=e,m++}else if(S.isPointLight){let e=t.get(S);if(e.color.copy(S.color).multiplyScalar(S.intensity),e.distance=S.distance,e.decay=S.decay,S.castShadow){let e=S.shadow,t=n.get(S);t.shadowIntensity=e.intensity,t.shadowBias=e.bias,t.shadowNormalBias=e.normalBias,t.shadowRadius=e.radius,t.shadowMapSize=e.mapSize,t.shadowCameraNear=e.camera.near,t.shadowCameraFar=e.camera.far,r.pointShadow[f]=t,r.pointShadowMap[f]=E,r.pointShadowMatrix[f]=S.shadow.matrix,_++}r.point[f]=e,f++}else if(S.isHemisphereLight){let e=t.get(S);e.skyColor.copy(S.color).multiplyScalar(w),e.groundColor.copy(S.groundColor).multiplyScalar(w),r.hemi[h]=e,h++}}m>0&&(e.has(`OES_texture_float_linear`)===!0?(r.rectAreaLTC1=J.LTC_FLOAT_1,r.rectAreaLTC2=J.LTC_FLOAT_2):(r.rectAreaLTC1=J.LTC_HALF_1,r.rectAreaLTC2=J.LTC_HALF_2)),r.ambient[0]=a,r.ambient[1]=o,r.ambient[2]=s;let S=r.hash;(S.sunLength!==c||S.directionalLength!==d||S.pointLength!==f||S.spotLength!==p||S.rectAreaLength!==m||S.hemiLength!==h||S.numSunShadows!==l||S.numDirectionalShadows!==g||S.numPointShadows!==_||S.numSpotShadows!==v||S.numSpotMaps!==y||S.numLightProbes!==x)&&(r.sun.length=c,r.directional.length=d,r.spot.length=p,r.rectArea.length=m,r.point.length=f,r.hemi.length=h,r.sunShadow.length=l,r.sunShadowMap.length=l,r.sunShadowMatrix.length=u,r.sunShadowCascade.length=u,r.directionalShadow.length=g,r.directionalShadowMap.length=g,r.directionalShadowMatrix.length=g,r.pointShadow.length=_,r.pointShadowMap.length=_,r.pointShadowMatrix.length=_,r.spotShadow.length=v,r.spotShadowMap.length=v,r.spotLightMatrix.length=v+y-b,r.spotLightMap.length=y,r.numSpotLightShadowsWithMaps=b,r.numLightProbes=x,S.sunLength=c,S.directionalLength=d,S.pointLength=f,S.spotLength=p,S.rectAreaLength=m,S.hemiLength=h,S.numSunShadows=l,S.numDirectionalShadows=g,S.numPointShadows=_,S.numSpotShadows=v,S.numSpotMaps=y,S.numLightProbes=x,r.version=Tu++)}function c(e,t){let n=0,s=0,c=0,l=0,u=0,d=0,f=t.matrixWorldInverse;for(let t=0,p=e.length;t<p;t++){let p=e[t];if(p.isSunLight){let e=r.sun[n];e.direction.setFromMatrixPosition(p.matrixWorld),e.direction.transformDirection(f),n++}else if(p.isDirectionalLight){let e=r.directional[s];e.direction.setFromMatrixPosition(p.matrixWorld),i.setFromMatrixPosition(p.target.matrixWorld),e.direction.sub(i),e.direction.transformDirection(f),s++}else if(p.isSpotLight){let e=r.spot[l];e.position.setFromMatrixPosition(p.matrixWorld),e.position.applyMatrix4(f),e.direction.setFromMatrixPosition(p.matrixWorld),i.setFromMatrixPosition(p.target.matrixWorld),e.direction.sub(i),e.direction.transformDirection(f),l++}else if(p.isRectAreaLight){let e=r.rectArea[u];e.position.setFromMatrixPosition(p.matrixWorld),e.position.applyMatrix4(f),o.identity(),a.copy(p.matrixWorld),a.premultiply(f),o.extractRotation(a),e.halfWidth.set(p.width*.5,0,0),e.halfHeight.set(0,p.height*.5,0),e.halfWidth.applyMatrix4(o),e.halfHeight.applyMatrix4(o),u++}else if(p.isPointLight){let e=r.point[c];e.position.setFromMatrixPosition(p.matrixWorld),e.position.applyMatrix4(f),c++}else if(p.isHemisphereLight){let e=r.hemi[d];e.direction.setFromMatrixPosition(p.matrixWorld),e.direction.transformDirection(f),d++}}}return{setup:s,setupView:c,state:r}}function Ou(e){let t=new Du(e),n=[],r=[],i=[];function a(e){u.camera=e,n.length=0,r.length=0,i.length=0}function o(e){e.isLightProbeGrid?i.push(e):n.push(e)}function s(e){r.push(e)}function c(){t.setup(n),i.sort((e,t)=>e.priority-t.priority||e.id-t.id)}function l(e){t.setupView(n,e)}let u={lightsArray:n,shadowsArray:r,lightProbeGridArray:i,camera:null,lights:t,transmissionRenderTarget:{},textureUnits:0};return{init:a,state:u,setupLights:c,setupLightsView:l,pushLight:o,pushShadow:s}}function ku(e){let t=new WeakMap;function n(n,r=0){let i=t.get(n),a;return i===void 0?(a=new Ou(e),t.set(n,[a])):r>=i.length?(a=new Ou(e),i.push(a)):a=i[r],a}function r(){t=new WeakMap}return{get:n,dispose:r}}var Au=`void main() {
	gl_Position = vec4( position, 1.0 );
}`,ju=`uniform sampler2D shadow_pass;
uniform vec2 resolution;
uniform float radius;
void main() {
	const float samples = float( VSM_SAMPLES );
	float mean = 0.0;
	float squared_mean = 0.0;
	float uvStride = samples <= 1.0 ? 0.0 : 2.0 / ( samples - 1.0 );
	float uvStart = samples <= 1.0 ? 0.0 : - 1.0;
	for ( float i = 0.0; i < samples; i ++ ) {
		float uvOffset = uvStart + i * uvStride;
		#ifdef HORIZONTAL_PASS
			vec2 distribution = texture2D( shadow_pass, ( gl_FragCoord.xy + vec2( uvOffset, 0.0 ) * radius ) / resolution ).rg;
			mean += distribution.x;
			squared_mean += distribution.y * distribution.y + distribution.x * distribution.x;
		#else
			float depth = texture2D( shadow_pass, ( gl_FragCoord.xy + vec2( 0.0, uvOffset ) * radius ) / resolution ).r;
			mean += depth;
			squared_mean += depth * depth;
		#endif
	}
	mean = mean / samples;
	squared_mean = squared_mean / samples;
	float std_dev = sqrt( max( 0.0, squared_mean - mean * mean ) );
	gl_FragColor = vec4( mean, std_dev, 0.0, 1.0 );
}`,Mu=[new V(1,0,0),new V(-1,0,0),new V(0,1,0),new V(0,-1,0),new V(0,0,1),new V(0,0,-1)],Nu=[new V(0,-1,0),new V(0,-1,0),new V(0,0,1),new V(0,0,-1),new V(0,-1,0),new V(0,-1,0)],Pu=new en,Fu=new V,Iu=new V;function Lu(e,t,n){let i=new Ii,a=new B,s=new B,c=new Yt,l=new Lo,u=new Ro,d={},f=n.maxTextureSize,p={0:1,1:0,2:2},_=new Po({defines:{VSM_SAMPLES:8},uniforms:{shadow_pass:{value:null},resolution:{value:new B},radius:{value:4}},vertexShader:Au,fragmentShader:ju}),v=_.clone();v.defines.HORIZONTAL_PASS=1;let y=new jr;y.setAttribute(`position`,new gr(new Float32Array([-1,-1,.5,3,-1,.5,-1,3,.5]),3));let b=new G(y,_),x=this;this.enabled=!1,this.autoUpdate=!0,this.needsUpdate=!1,this.type=1;let S=this.type;this.render=function(t,n,l){if(x.enabled===!1||x.autoUpdate===!1&&x.needsUpdate===!1||t.length===0)return;this.type===2&&(R(`WebGLShadowMap: PCFSoftShadowMap has been removed. Using PCFShadowMap instead.`),this.type=1);let u=e.getRenderTarget(),d=e.getActiveCubeFace(),p=e.getActiveMipmapLevel(),_=e.state;_.setBlending(0),_.buffers.depth.getReversed()===!0?_.buffers.color.setClear(0,0,0,0):_.buffers.color.setClear(1,1,1,1),_.buffers.depth.setTest(!0),_.setScissorTest(!1);let v=S!==this.type;v&&n.traverse(function(e){e.material&&(Array.isArray(e.material)?e.material.forEach(e=>e.needsUpdate=!0):e.material.needsUpdate=!0)});for(let u=0,d=t.length;u<d;u++){let d=t[u],p=d.shadow;if(p===void 0){R(`WebGLShadowMap:`,d,`has no shadow.`);continue}if(p.autoUpdate===!1&&p.needsUpdate===!1)continue;a.copy(p.mapSize);let y=p.getFrameExtents();a.multiply(y),s.copy(p.mapSize),(a.x>f||a.y>f)&&(a.x>f&&(s.x=Math.floor(f/y.x),a.x=s.x*y.x,p.mapSize.x=s.x),a.y>f&&(s.y=Math.floor(f/y.y),a.y=s.y*y.y,p.mapSize.y=s.y));let b=e.state.buffers.depth.getReversed();if(p.camera._reversedDepth=b,p.map===null||v===!0){if(p.map!==null&&(p.map.depthTexture!==null&&(p.map.depthTexture.dispose(),p.map.depthTexture=null),p.map.dispose()),this.type===3){if(d.isPointLight){R(`WebGLShadowMap: VSM shadow maps are not supported for PointLights. Use PCF or BasicShadowMap instead.`);continue}p.map=new Zt(a.x,a.y,{format:k,type:g,minFilter:o,magFilter:o,generateMipmaps:!1}),p.map.texture.name=d.name+`.shadowMap`,p.map.depthTexture=new Ji(a.x,a.y,h),p.map.depthTexture.name=d.name+`.shadowMapDepth`,p.map.depthTexture.format=T,p.map.depthTexture.compareFunction=null,p.map.depthTexture.minFilter=r,p.map.depthTexture.magFilter=r}else d.isPointLight?(p.map=new ec(a.x),p.map.depthTexture=new Yi(a.x,m)):(p.map=new Zt(a.x,a.y),p.map.depthTexture=new Ji(a.x,a.y,m)),p.map.depthTexture.name=d.name+`.shadowMap`,p.map.depthTexture.format=T,this.type===1?(p.map.depthTexture.compareFunction=b?518:515,p.map.depthTexture.minFilter=o,p.map.depthTexture.magFilter=o):(p.map.depthTexture.compareFunction=null,p.map.depthTexture.minFilter=r,p.map.depthTexture.magFilter=r);p.camera.updateProjectionMatrix()}p.map.isWebGLCubeRenderTarget!==!0&&(p.map.width!==a.x||p.map.height!==a.y)&&p.map.setSize(a.x,a.y);let x=p.map.isWebGLCubeRenderTarget?6:p.getViewportCount();d.isPointLight!==!0&&p.updateMatrices(d,l);let S=p.camera.layers.mask&0xfffffffe?p.camera.layers:l.layers;for(let t=0;t<x;t++){let r=p.getCamera(t);if(d.isPointLight){let e=p.camera,n=p.matrix,r=d.distance||e.far;r!==e.far&&(e.far=r,e.updateProjectionMatrix()),Fu.setFromMatrixPosition(d.matrixWorld),e.position.copy(Fu),Iu.copy(e.position),Iu.add(Mu[t]),e.up.copy(Nu[t]),e.lookAt(Iu),e.updateMatrixWorld(),n.makeTranslation(-Fu.x,-Fu.y,-Fu.z),Pu.multiplyMatrices(e.projectionMatrix,e.matrixWorldInverse),p._frustum.setFromProjectionMatrix(Pu,e.coordinateSystem,e.reversedDepth)}if(p.map.isWebGLCubeRenderTarget)e.setRenderTarget(p.map,t),e.clear();else{t===0&&(e.setRenderTarget(p.map),e.clear());let n=p.getViewport(t);c.set(s.x*n.x,s.y*n.y,s.x*n.z,s.y*n.w),_.viewport(c)}i=p.getFrustum(t),E(n,l,r,d,S,this.type)}p.isPointLightShadow!==!0&&this.type===3&&C(p,l),p.needsUpdate=!1}S=this.type,x.needsUpdate=!1,e.setRenderTarget(u,d,p)};function C(n,r){let i=t.update(b);_.defines.VSM_SAMPLES!==n.blurSamples&&(_.defines.VSM_SAMPLES=n.blurSamples,v.defines.VSM_SAMPLES=n.blurSamples,_.needsUpdate=!0,v.needsUpdate=!0),n.mapPass===null?n.mapPass=new Zt(a.x,a.y,{format:k,type:g}):(n.mapPass.width!==n.map.width||n.mapPass.height!==n.map.height)&&n.mapPass.setSize(n.map.width,n.map.height),_.uniforms.shadow_pass.value=n.map.depthTexture,_.uniforms.resolution.value.set(n.map.width,n.map.height),_.uniforms.radius.value=n.radius,e.setRenderTarget(n.mapPass),e.clear(),e.renderBufferDirect(r,null,i,_,b,null),v.uniforms.shadow_pass.value=n.mapPass.texture,v.uniforms.resolution.value.set(n.map.width,n.map.height),v.uniforms.radius.value=n.radius,e.setRenderTarget(n.map),e.clear(),e.renderBufferDirect(r,null,i,v,b,null)}function w(t,n,r,i){let a=null,o=r.isPointLight===!0?t.customDistanceMaterial:t.customDepthMaterial;if(o!==void 0)a=o;else if(a=r.isPointLight===!0?u:l,e.localClippingEnabled&&n.clipShadows===!0&&Array.isArray(n.clippingPlanes)&&n.clippingPlanes.length!==0||n.displacementMap&&n.displacementScale!==0||n.alphaMap&&n.alphaTest>0||n.map&&n.alphaTest>0||n.alphaToCoverage===!0){let e=a.uuid,t=n.uuid,r=d[e];r===void 0&&(r={},d[e]=r);let i=r[t];i===void 0&&(i=a.clone(),r[t]=i,n.addEventListener(`dispose`,D)),a=i}if(a.visible=n.visible,a.wireframe=n.wireframe,i===3?a.side=n.shadowSide===null?n.side:n.shadowSide:a.side=n.shadowSide===null?p[n.side]:n.shadowSide,a.alphaMap=n.alphaMap,a.alphaTest=n.alphaToCoverage===!0?.5:n.alphaTest,a.map=n.map,a.clipShadows=n.clipShadows,a.clippingPlanes=n.clippingPlanes,a.clipIntersection=n.clipIntersection,a.displacementMap=n.displacementMap,a.displacementScale=n.displacementScale,a.displacementBias=n.displacementBias,a.wireframeLinewidth=n.wireframeLinewidth,a.linewidth=n.linewidth,r.isPointLight===!0&&a.isMeshDistanceMaterial===!0){let t=e.properties.get(a);t.light=r}return a}function E(n,r,a,o,s,c){if(n.visible===!1)return;if(n.layers.test(s)&&(n.isMesh||n.isLine||n.isPoints)&&(n.castShadow||n.receiveShadow&&c===3)&&(!n.frustumCulled||n.intersectsFrustum(i))){n.modelViewMatrix.multiplyMatrices(a.matrixWorldInverse,n.matrixWorld);let i=t.update(n),s=n.material;if(Array.isArray(s)){let t=i.groups;for(let l=0,u=t.length;l<u;l++){let u=t[l],d=s[u.materialIndex];if(d&&d.visible){let t=w(n,d,o,c);n.onBeforeShadow(e,n,r,a,i,t,u),e.renderBufferDirect(a,null,i,t,n,u),n.onAfterShadow(e,n,r,a,i,t,u)}}}else if(s.visible){let t=w(n,s,o,c);n.onBeforeShadow(e,n,r,a,i,t,null),e.renderBufferDirect(a,null,i,t,n,null),n.onAfterShadow(e,n,r,a,i,t,null)}}let l=n.children;for(let e=0,t=l.length;e<t;e++)E(l[e],r,a,o,s,c)}function D(e){e.target.removeEventListener(`dispose`,D);for(let t in d){let n=d[t],r=e.target.uuid;r in n&&(n[r].dispose(),delete n[r])}}}function Ru(e,t){function n(){let t=!1,n=new Yt,r=null,i=new Yt(0,0,0,0);return{setMask:function(n){r!==n&&!t&&(e.colorMask(n,n,n,n),r=n)},setLocked:function(e){t=e},setClear:function(t,r,a,o,s){s===!0&&(t*=o,r*=o,a*=o),n.set(t,r,a,o),i.equals(n)===!1&&(e.clearColor(t,r,a,o),i.copy(n))},reset:function(){t=!1,r=null,i.set(-1,0,0,0)}}}function r(){let n=!1,r=!1,i=null,a=null,o=null;return{setReversed:function(e){if(r!==e){let n=t.get(`EXT_clip_control`);e?n.clipControlEXT(n.LOWER_LEFT_EXT,n.ZERO_TO_ONE_EXT):n.clipControlEXT(n.LOWER_LEFT_EXT,n.NEGATIVE_ONE_TO_ONE_EXT),r=e;let i=o;o=null,this.setClear(i)}},getReversed:function(){return r},setTest:function(t){t?P(e.DEPTH_TEST):ue(e.DEPTH_TEST)},setMask:function(t){i!==t&&!n&&(e.depthMask(t),i=t)},setFunc:function(t){if(r&&(t=tt[t]),a!==t){switch(t){case 0:e.depthFunc(e.NEVER);break;case 1:e.depthFunc(e.ALWAYS);break;case 2:e.depthFunc(e.LESS);break;case 3:e.depthFunc(e.LEQUAL);break;case 4:e.depthFunc(e.EQUAL);break;case 5:e.depthFunc(e.GEQUAL);break;case 6:e.depthFunc(e.GREATER);break;case 7:e.depthFunc(e.NOTEQUAL);break;default:e.depthFunc(e.LEQUAL)}a=t}},setLocked:function(e){n=e},setClear:function(t){o!==t&&(o=t,r&&(t=1-t),e.clearDepth(t))},reset:function(){n=!1,i=null,a=null,o=null,r=!1}}}function i(){let t=!1,n=null,r=null,i=null,a=null,o=null,s=null,c=null,l=null;return{setTest:function(n){t||(n?P(e.STENCIL_TEST):ue(e.STENCIL_TEST))},setMask:function(r){n!==r&&!t&&(e.stencilMask(r),n=r)},setFunc:function(t,n,o){(r!==t||i!==n||a!==o)&&(e.stencilFunc(t,n,o),r=t,i=n,a=o)},setOp:function(t,n,r){(o!==t||s!==n||c!==r)&&(e.stencilOp(t,n,r),o=t,s=n,c=r)},setLocked:function(e){t=e},setClear:function(t){l!==t&&(e.clearStencil(t),l=t)},reset:function(){t=!1,n=null,r=null,i=null,a=null,o=null,s=null,c=null,l=null}}}let a=new n,o=new r,s=new i,c={},l=new WeakMap,u={},d={},f={},p=new WeakMap,m=[],h=null,g=!1,_=null,v=null,y=null,b=null,x=null,S=null,C=null,w=new W(0,0,0),T=0,E=!1,D=null,O=null,k=null,A=null,ee=null,j=e.getParameter(e.MAX_COMBINED_TEXTURE_IMAGE_UNITS),te=!1,M=0,ne=e.getParameter(e.VERSION);ne.indexOf(`WebGL`)===-1?ne.indexOf(`OpenGL ES`)!==-1&&(M=parseFloat(/^OpenGL ES (\d)/.exec(ne)[1]),te=M>=2):(M=parseFloat(/^WebGL (\d)/.exec(ne)[1]),te=M>=1);let N=null,re={},ie=e.getParameter(e.SCISSOR_BOX),ae=e.getParameter(e.VIEWPORT),oe=new Yt().fromArray(ie),se=new Yt().fromArray(ae);function ce(t,n,r,i){let a=new Uint8Array(4),o=e.createTexture();e.bindTexture(t,o),e.texParameteri(t,e.TEXTURE_MIN_FILTER,e.NEAREST),e.texParameteri(t,e.TEXTURE_MAG_FILTER,e.NEAREST);for(let o=0;o<r;o++)t===e.TEXTURE_3D||t===e.TEXTURE_2D_ARRAY?e.texImage3D(n,0,e.RGBA,1,1,i,0,e.RGBA,e.UNSIGNED_BYTE,a):e.texImage2D(n+o,0,e.RGBA,1,1,0,e.RGBA,e.UNSIGNED_BYTE,a);return o}let le={};le[e.TEXTURE_2D]=ce(e.TEXTURE_2D,e.TEXTURE_2D,1),le[e.TEXTURE_CUBE_MAP]=ce(e.TEXTURE_CUBE_MAP,e.TEXTURE_CUBE_MAP_POSITIVE_X,6),le[e.TEXTURE_2D_ARRAY]=ce(e.TEXTURE_2D_ARRAY,e.TEXTURE_2D_ARRAY,1,1),le[e.TEXTURE_3D]=ce(e.TEXTURE_3D,e.TEXTURE_3D,1,1),a.setClear(0,0,0,1),o.setClear(1),s.setClear(0),P(e.DEPTH_TEST),o.setFunc(3),ve(!1),ye(1),P(e.CULL_FACE),ge(0);function P(t){u[t]!==!0&&(e.enable(t),u[t]=!0)}function ue(t){u[t]!==!1&&(e.disable(t),u[t]=!1)}function de(t,n){return f[t]!==n&&(e.bindFramebuffer(t,n),f[t]=n,t===e.DRAW_FRAMEBUFFER&&(f[e.FRAMEBUFFER]=n),t===e.FRAMEBUFFER&&(f[e.DRAW_FRAMEBUFFER]=n),!0)}function fe(t,n){let r=m,i=!1;if(t){r=p.get(n),r===void 0&&(r=[],p.set(n,r));let a=t.textures;if(r.length!==a.length||r[0]!==e.COLOR_ATTACHMENT0){for(let t=0,n=a.length;t<n;t++)r[t]=e.COLOR_ATTACHMENT0+t;r.length=a.length,i=!0}}else r[0]!==e.BACK&&(r[0]=e.BACK,i=!0);i&&e.drawBuffers(r)}function pe(t){return h!==t&&(e.useProgram(t),h=t,!0)}let me={100:e.FUNC_ADD,101:e.FUNC_SUBTRACT,102:e.FUNC_REVERSE_SUBTRACT};me[103]=e.MIN,me[104]=e.MAX;let he={200:e.ZERO,201:e.ONE,202:e.SRC_COLOR,204:e.SRC_ALPHA,210:e.SRC_ALPHA_SATURATE,208:e.DST_COLOR,206:e.DST_ALPHA,203:e.ONE_MINUS_SRC_COLOR,205:e.ONE_MINUS_SRC_ALPHA,209:e.ONE_MINUS_DST_COLOR,207:e.ONE_MINUS_DST_ALPHA,211:e.CONSTANT_COLOR,212:e.ONE_MINUS_CONSTANT_COLOR,213:e.CONSTANT_ALPHA,214:e.ONE_MINUS_CONSTANT_ALPHA};function ge(t,n,r,i,a,o,s,c,l,u){if(t===0)g===!0&&(ue(e.BLEND),g=!1);else if(g===!1&&(P(e.BLEND),g=!0),t!==5){if(t!==_||u!==E){if((v!==100||x!==100)&&(e.blendEquation(e.FUNC_ADD),v=100,x=100),u)switch(t){case 1:e.blendFuncSeparate(e.ONE,e.ONE_MINUS_SRC_ALPHA,e.ONE,e.ONE_MINUS_SRC_ALPHA);break;case 2:e.blendFunc(e.ONE,e.ONE);break;case 3:e.blendFuncSeparate(e.ZERO,e.ONE_MINUS_SRC_COLOR,e.ZERO,e.ONE);break;case 4:e.blendFuncSeparate(e.DST_COLOR,e.ONE_MINUS_SRC_ALPHA,e.ZERO,e.ONE);break;default:z(`WebGLState: Invalid blending: `,t)}else switch(t){case 1:e.blendFuncSeparate(e.SRC_ALPHA,e.ONE_MINUS_SRC_ALPHA,e.ONE,e.ONE_MINUS_SRC_ALPHA);break;case 2:e.blendFuncSeparate(e.SRC_ALPHA,e.ONE,e.ONE,e.ONE);break;case 3:z(`WebGLState: SubtractiveBlending requires material.premultipliedAlpha = true`);break;case 4:z(`WebGLState: MultiplyBlending requires material.premultipliedAlpha = true`);break;default:z(`WebGLState: Invalid blending: `,t)}y=null,b=null,S=null,C=null,w.set(0,0,0),T=0,_=t,E=u}}else a||=n,o||=r,s||=i,(n!==v||a!==x)&&(e.blendEquationSeparate(me[n],me[a]),v=n,x=a),(r!==y||i!==b||o!==S||s!==C)&&(e.blendFuncSeparate(he[r],he[i],he[o],he[s]),y=r,b=i,S=o,C=s),(c.equals(w)===!1||l!==T)&&(e.blendColor(c.r,c.g,c.b,l),w.copy(c),T=l),_=t,E=!1}function _e(t,n){t.side===2?ue(e.CULL_FACE):P(e.CULL_FACE);let r=t.side===1;n&&(r=!r),ve(r),t.blending===1&&t.transparent===!1?ge(0):ge(t.blending,t.blendEquation,t.blendSrc,t.blendDst,t.blendEquationAlpha,t.blendSrcAlpha,t.blendDstAlpha,t.blendColor,t.blendAlpha,t.premultipliedAlpha),o.setFunc(t.depthFunc),o.setTest(t.depthTest),o.setMask(t.depthWrite),a.setMask(t.colorWrite);let i=t.stencilWrite;s.setTest(i),i&&(s.setMask(t.stencilWriteMask),s.setFunc(t.stencilFunc,t.stencilRef,t.stencilFuncMask),s.setOp(t.stencilFail,t.stencilZFail,t.stencilZPass)),xe(t.polygonOffset,t.polygonOffsetFactor,t.polygonOffsetUnits),t.alphaToCoverage===!0?P(e.SAMPLE_ALPHA_TO_COVERAGE):ue(e.SAMPLE_ALPHA_TO_COVERAGE)}function ve(t){D!==t&&(t?e.frontFace(e.CW):e.frontFace(e.CCW),D=t)}function ye(t){t===0?ue(e.CULL_FACE):(P(e.CULL_FACE),t!==O&&(t===1?e.cullFace(e.BACK):t===2?e.cullFace(e.FRONT):e.cullFace(e.FRONT_AND_BACK))),O=t}function be(t){t!==k&&(te&&e.lineWidth(t),k=t)}function xe(t,n,r){t?(P(e.POLYGON_OFFSET_FILL),(A!==n||ee!==r)&&(A=n,ee=r,o.getReversed()&&(n=-n,r=-r),e.polygonOffset(n,r))):ue(e.POLYGON_OFFSET_FILL)}function Se(t){t?P(e.SCISSOR_TEST):ue(e.SCISSOR_TEST)}function Ce(t){t===void 0&&(t=e.TEXTURE0+j-1),N!==t&&(e.activeTexture(t),N=t)}function we(t,n,r){r===void 0&&(r=N===null?e.TEXTURE0+j-1:N);let i=re[r];i===void 0&&(i={type:void 0,texture:void 0},re[r]=i),(i.type!==t||i.texture!==n)&&(N!==r&&(e.activeTexture(r),N=r),e.bindTexture(t,n||le[t]),i.type=t,i.texture=n)}function Te(){let t=re[N];t!==void 0&&t.type!==void 0&&(e.bindTexture(t.type,null),t.type=void 0,t.texture=void 0)}function Ee(){try{e.compressedTexImage2D(...arguments)}catch(e){z(`WebGLState:`,e)}}function De(){try{e.compressedTexImage3D(...arguments)}catch(e){z(`WebGLState:`,e)}}function Oe(){try{e.texSubImage2D(...arguments)}catch(e){z(`WebGLState:`,e)}}function ke(){try{e.texSubImage3D(...arguments)}catch(e){z(`WebGLState:`,e)}}function Ae(){try{e.compressedTexSubImage2D(...arguments)}catch(e){z(`WebGLState:`,e)}}function je(){try{e.compressedTexSubImage3D(...arguments)}catch(e){z(`WebGLState:`,e)}}function Me(){try{e.texStorage2D(...arguments)}catch(e){z(`WebGLState:`,e)}}function Ne(){try{e.texStorage3D(...arguments)}catch(e){z(`WebGLState:`,e)}}function Pe(){try{e.texImage2D(...arguments)}catch(e){z(`WebGLState:`,e)}}function F(){try{e.texImage3D(...arguments)}catch(e){z(`WebGLState:`,e)}}function Fe(t){return d[t]===void 0?e.getParameter(t):d[t]}function Ie(t,n){d[t]!==n&&(e.pixelStorei(t,n),d[t]=n)}function Le(t){oe.equals(t)===!1&&(e.scissor(t.x,t.y,t.z,t.w),oe.copy(t))}function I(t){se.equals(t)===!1&&(e.viewport(t.x,t.y,t.z,t.w),se.copy(t))}function Re(t,n){let r=l.get(n);r===void 0&&(r=new WeakMap,l.set(n,r));let i=r.get(t);i===void 0&&(i=e.getUniformBlockIndex(n,t.name),e.uniformBlockBinding(n,i,i),r.set(t,i))}function ze(t,n,r){let i=l.get(n).get(t);c[i]!==r&&(e.bindBufferBase(e.UNIFORM_BUFFER,i,r),c[i]=r)}function L(){e.disable(e.BLEND),e.disable(e.CULL_FACE),e.disable(e.DEPTH_TEST),e.disable(e.POLYGON_OFFSET_FILL),e.disable(e.SCISSOR_TEST),e.disable(e.STENCIL_TEST),e.disable(e.SAMPLE_ALPHA_TO_COVERAGE),e.blendEquation(e.FUNC_ADD),e.blendFunc(e.ONE,e.ZERO),e.blendFuncSeparate(e.ONE,e.ZERO,e.ONE,e.ZERO),e.blendColor(0,0,0,0),e.colorMask(!0,!0,!0,!0),e.clearColor(0,0,0,0),e.depthMask(!0),e.depthFunc(e.LESS),o.setReversed(!1),e.clearDepth(1),e.stencilMask(0xffffffff),e.stencilFunc(e.ALWAYS,0,0xffffffff),e.stencilOp(e.KEEP,e.KEEP,e.KEEP),e.clearStencil(0),e.cullFace(e.BACK),e.frontFace(e.CCW),e.polygonOffset(0,0),e.activeTexture(e.TEXTURE0),e.bindFramebuffer(e.FRAMEBUFFER,null),e.bindFramebuffer(e.DRAW_FRAMEBUFFER,null),e.bindFramebuffer(e.READ_FRAMEBUFFER,null),e.useProgram(null),e.lineWidth(1),e.scissor(0,0,e.canvas.width,e.canvas.height),e.viewport(0,0,e.canvas.width,e.canvas.height),e.pixelStorei(e.PACK_ALIGNMENT,4),e.pixelStorei(e.UNPACK_ALIGNMENT,4),e.pixelStorei(e.UNPACK_FLIP_Y_WEBGL,!1),e.pixelStorei(e.UNPACK_PREMULTIPLY_ALPHA_WEBGL,!1),e.pixelStorei(e.UNPACK_COLORSPACE_CONVERSION_WEBGL,e.BROWSER_DEFAULT_WEBGL),e.pixelStorei(e.PACK_ROW_LENGTH,0),e.pixelStorei(e.PACK_SKIP_PIXELS,0),e.pixelStorei(e.PACK_SKIP_ROWS,0),e.pixelStorei(e.UNPACK_ROW_LENGTH,0),e.pixelStorei(e.UNPACK_IMAGE_HEIGHT,0),e.pixelStorei(e.UNPACK_SKIP_PIXELS,0),e.pixelStorei(e.UNPACK_SKIP_ROWS,0),e.pixelStorei(e.UNPACK_SKIP_IMAGES,0),u={},d={},N=null,re={},f={},c={},p=new WeakMap,m=[],h=null,g=!1,_=null,v=null,y=null,b=null,x=null,S=null,C=null,w=new W(0,0,0),T=0,E=!1,D=null,O=null,k=null,A=null,ee=null,oe.set(0,0,e.canvas.width,e.canvas.height),se.set(0,0,e.canvas.width,e.canvas.height),a.reset(),o.reset(),s.reset()}return{buffers:{color:a,depth:o,stencil:s},enable:P,disable:ue,bindFramebuffer:de,drawBuffers:fe,useProgram:pe,setBlending:ge,setMaterial:_e,setFlipSided:ve,setCullFace:ye,setLineWidth:be,setPolygonOffset:xe,setScissorTest:Se,activeTexture:Ce,bindTexture:we,unbindTexture:Te,compressedTexImage2D:Ee,compressedTexImage3D:De,texImage2D:Pe,texImage3D:F,pixelStorei:Ie,getParameter:Fe,updateUBOMapping:Re,uniformBlockBinding:ze,texStorage2D:Me,texStorage3D:Ne,texSubImage2D:Oe,texSubImage3D:ke,compressedTexSubImage2D:Ae,compressedTexSubImage3D:je,scissor:Le,viewport:I,reset:L}}function zu(l,u,d,f,p,m,h){let g=u.has(`WEBGL_multisampled_render_to_texture`)?u.get(`WEBGL_multisampled_render_to_texture`):null,_=typeof navigator>`u`?!1:/OculusBrowser/g.test(navigator.userAgent),v=new B,y=new WeakMap,b=new Set,x,S=new WeakMap,C=new Set,w=new FinalizationRegistry(e=>C.delete(e)),T=!1;try{T=typeof OffscreenCanvas<`u`&&new OffscreenCanvas(1,1).getContext(`2d`)!==null}catch{}function D(e,t){return T?new OffscreenCanvas(e,t):Je(`canvas`)}function O(e,t,n){let r=1,i=je(e);if((i.width>n||i.height>n)&&(r=n/Math.max(i.width,i.height)),r<1){if(typeof HTMLImageElement<`u`&&e instanceof HTMLImageElement||typeof HTMLCanvasElement<`u`&&e instanceof HTMLCanvasElement||typeof ImageBitmap<`u`&&e instanceof ImageBitmap||typeof VideoFrame<`u`&&e instanceof VideoFrame){let n=Math.floor(r*i.width),a=Math.floor(r*i.height);x===void 0&&(x=D(n,a));let o=t?D(n,a):x;return o.width=n,o.height=a,o.getContext(`2d`).drawImage(e,0,0,n,a),R(`WebGLRenderer: Texture has been resized from (`+i.width+`x`+i.height+`) to (`+n+`x`+a+`).`),o}return`data`in e&&R(`WebGLRenderer: Image in DataTexture is too big (`+i.width+`x`+i.height+`).`),e}return e}function k(e){return e.generateMipmaps}function A(e){l.generateMipmap(e)}function ee(e){return e.isWebGLCubeRenderTarget?l.TEXTURE_CUBE_MAP:e.isWebGL3DRenderTarget?l.TEXTURE_3D:e.isWebGLArrayRenderTarget||e.isCompressedArrayTexture?l.TEXTURE_2D_ARRAY:l.TEXTURE_2D}function j(e,t,n,r,i,a=!1){if(e!==null){if(l[e]!==void 0)return l[e];R(`WebGLRenderer: Attempt to use non-existing WebGL internal format '`+e+`'`)}let o;r&&(o=u.get(`EXT_texture_norm16`),o||R(`WebGLRenderer: Unable to use normalized textures without EXT_texture_norm16 extension`));let s=t;if(t===l.RED&&(n===l.FLOAT&&(s=l.R32F),n===l.HALF_FLOAT&&(s=l.R16F),n===l.UNSIGNED_BYTE&&(s=l.R8),n===l.UNSIGNED_SHORT&&o&&(s=o.R16_EXT),n===l.SHORT&&o&&(s=o.R16_SNORM_EXT)),t===l.RED_INTEGER&&(n===l.UNSIGNED_BYTE&&(s=l.R8UI),n===l.UNSIGNED_SHORT&&(s=l.R16UI),n===l.UNSIGNED_INT&&(s=l.R32UI),n===l.BYTE&&(s=l.R8I),n===l.SHORT&&(s=l.R16I),n===l.INT&&(s=l.R32I)),t===l.RG&&(n===l.FLOAT&&(s=l.RG32F),n===l.HALF_FLOAT&&(s=l.RG16F),n===l.UNSIGNED_BYTE&&(s=l.RG8),n===l.UNSIGNED_SHORT&&o&&(s=o.RG16_EXT),n===l.SHORT&&o&&(s=o.RG16_SNORM_EXT)),t===l.RG_INTEGER&&(n===l.UNSIGNED_BYTE&&(s=l.RG8UI),n===l.UNSIGNED_SHORT&&(s=l.RG16UI),n===l.UNSIGNED_INT&&(s=l.RG32UI),n===l.BYTE&&(s=l.RG8I),n===l.SHORT&&(s=l.RG16I),n===l.INT&&(s=l.RG32I)),t===l.RGB_INTEGER&&(n===l.UNSIGNED_BYTE&&(s=l.RGB8UI),n===l.UNSIGNED_SHORT&&(s=l.RGB16UI),n===l.UNSIGNED_INT&&(s=l.RGB32UI),n===l.BYTE&&(s=l.RGB8I),n===l.SHORT&&(s=l.RGB16I),n===l.INT&&(s=l.RGB32I)),t===l.RGBA_INTEGER&&(n===l.UNSIGNED_BYTE&&(s=l.RGBA8UI),n===l.UNSIGNED_SHORT&&(s=l.RGBA16UI),n===l.UNSIGNED_INT&&(s=l.RGBA32UI),n===l.BYTE&&(s=l.RGBA8I),n===l.SHORT&&(s=l.RGBA16I),n===l.INT&&(s=l.RGBA32I)),t===l.RGB&&(n===l.UNSIGNED_SHORT&&o&&(s=o.RGB16_EXT),n===l.SHORT&&o&&(s=o.RGB16_SNORM_EXT),n===l.UNSIGNED_INT_5_9_9_9_REV&&(s=l.RGB9_E5),n===l.UNSIGNED_INT_10F_11F_11F_REV&&(s=l.R11F_G11F_B10F)),t===l.RGBA){let e=a?Be:Rt.getTransfer(i);n===l.FLOAT&&(s=l.RGBA32F),n===l.HALF_FLOAT&&(s=l.RGBA16F),n===l.UNSIGNED_BYTE&&(s=e===`srgb`?l.SRGB8_ALPHA8:l.RGBA8),n===l.UNSIGNED_SHORT&&o&&(s=o.RGBA16_EXT),n===l.SHORT&&o&&(s=o.RGBA16_SNORM_EXT),n===l.UNSIGNED_SHORT_4_4_4_4&&(s=l.RGBA4),n===l.UNSIGNED_SHORT_5_5_5_1&&(s=l.RGB5_A1)}return(s===l.R16F||s===l.R32F||s===l.RG16F||s===l.RG32F||s===l.RGBA16F||s===l.RGBA32F)&&u.get(`EXT_color_buffer_float`),s}function te(e,t){let n;return e?t===null||t===1014||t===1020?n=l.DEPTH24_STENCIL8:t===1015?n=l.DEPTH32F_STENCIL8:t===1012&&(n=l.DEPTH24_STENCIL8,R(`DepthTexture: 16 bit depth attachment is not supported with stencil. Using 24-bit attachment.`)):t===null||t===1014||t===1020?n=l.DEPTH_COMPONENT24:t===1015?n=l.DEPTH_COMPONENT32F:t===1012&&(n=l.DEPTH_COMPONENT16),n}function M(e,t){return k(e)===!0||e.isFramebufferTexture&&e.minFilter!==1003&&e.minFilter!==1006?Math.log2(Math.max(t.width,t.height))+1:e.mipmaps.length>0?e.mipmaps.length:e.isCompressedTexture&&Array.isArray(e.image)?t.mipmaps.length:1}function ne(e){let t=new WeakRef(e);f.get(e).__ref=t,C.add(t),w.register(e,t,t)}function N(e){let t=f.get(e).__ref;t!==void 0&&(C.delete(t),w.unregister(t))}function re(e){ae(e.target)}function ie(e){oe(e.target)}function ae(e){e.removeEventListener(`dispose`,re),N(e),se(e),e.isVideoTexture&&y.delete(e),e.isHTMLTexture&&b.delete(e)}function oe(e){e.removeEventListener(`dispose`,ie),N(e),le(e)}function se(e){let t=f.get(e);if(t.__webglInit===void 0)return;let n=e.source,r=S.get(n);if(r){let i=r[t.__cacheKey];i.usedTimes--,i.usedTimes===0&&ce(e),Object.keys(r).length===0&&S.delete(n)}f.remove(e)}function ce(e){let t=f.get(e);l.deleteTexture(t.__webglTexture);let n=e.source,r=S.get(n);delete r[t.__cacheKey],h.memory.textures--}function le(e){let t=f.get(e);t.__depthDisposeCallback&&t.__depthDisposeCallback();let n=e.depthTexture;if(n&&n.renderTarget===e&&ae(n),e.isWebGLCubeRenderTarget)for(let e=0;e<6;e++){if(Array.isArray(t.__webglFramebuffer[e]))for(let n=0;n<t.__webglFramebuffer[e].length;n++)l.deleteFramebuffer(t.__webglFramebuffer[e][n]);else l.deleteFramebuffer(t.__webglFramebuffer[e]);t.__webglDepthbuffer&&l.deleteRenderbuffer(t.__webglDepthbuffer[e])}else{if(Array.isArray(t.__webglFramebuffer))for(let e=0;e<t.__webglFramebuffer.length;e++)l.deleteFramebuffer(t.__webglFramebuffer[e]);else l.deleteFramebuffer(t.__webglFramebuffer);if(t.__webglDepthbuffer&&l.deleteRenderbuffer(t.__webglDepthbuffer),t.__webglMultisampledFramebuffer&&l.deleteFramebuffer(t.__webglMultisampledFramebuffer),t.__webglColorRenderbuffer)for(let e=0;e<t.__webglColorRenderbuffer.length;e++)t.__webglColorRenderbuffer[e]&&l.deleteRenderbuffer(t.__webglColorRenderbuffer[e]);t.__webglDepthRenderbuffer&&l.deleteRenderbuffer(t.__webglDepthRenderbuffer)}let r=e.textures;for(let e=0,t=r.length;e<t;e++){let t=f.get(r[e]);t.__webglTexture&&(l.deleteTexture(t.__webglTexture),h.memory.textures--),f.remove(r[e])}f.remove(e)}let P=0;function ue(e){let t=[];return t.push(e.wrapS),t.push(e.wrapT),t.push(e.wrapR||0),t.push(e.magFilter),t.push(e.minFilter),t.push(e.anisotropy),t.push(e.internalFormat),t.push(e.format),t.push(e.type),t.push(e.generateMipmaps),t.push(e.mipmapsAutoUpdate),t.push(e.premultiplyAlpha),t.push(e.flipY),t.push(e.unpackAlignment),t.push(e.colorSpace),t.join()}function de(e,t){let n=f.get(e);if(e.isVideoTexture&&ke(e),e.isRenderTargetTexture===!1&&e.isExternalTexture!==!0&&e.version>0&&n.__version!==e.version){let r=e.image;if(r===null)R(`WebGLRenderer: Texture marked for update but no image data found.`);else if(r.complete===!1)R(`WebGLRenderer: Texture marked for update but image is incomplete`);else{be(n,e,t);return}}else e.isExternalTexture&&(n.__webglTexture=e.sourceTexture?e.sourceTexture:null);d.bindTexture(l.TEXTURE_2D,n.__webglTexture,l.TEXTURE0+t)}function fe(e,t){let n=f.get(e);e.version>0&&n.__version!==e.version?xe(n,e,t):d.bindTexture(l.TEXTURE_CUBE_MAP,n.__webglTexture,l.TEXTURE0+t)}let pe={[e]:l.REPEAT,[t]:l.CLAMP_TO_EDGE,[n]:l.MIRRORED_REPEAT},me={[r]:l.NEAREST,[i]:l.NEAREST_MIPMAP_NEAREST,[a]:l.NEAREST_MIPMAP_LINEAR,[o]:l.LINEAR,[s]:l.LINEAR_MIPMAP_NEAREST,[c]:l.LINEAR_MIPMAP_LINEAR},he={512:l.NEVER,519:l.ALWAYS,513:l.LESS,515:l.LEQUAL,514:l.EQUAL,518:l.GEQUAL,516:l.GREATER,517:l.NOTEQUAL};function ge(e,t){if(t.type===1015&&u.has(`OES_texture_float_linear`)===!1&&(t.magFilter===1006||t.magFilter===1007||t.magFilter===1005||t.magFilter===1008||t.minFilter===1006||t.minFilter===1007||t.minFilter===1005||t.minFilter===1008)&&R(`WebGLRenderer: Unable to use linear filtering with floating point textures. OES_texture_float_linear not supported on this device.`),l.texParameteri(e,l.TEXTURE_WRAP_S,pe[t.wrapS]),l.texParameteri(e,l.TEXTURE_WRAP_T,pe[t.wrapT]),(e===l.TEXTURE_3D||e===l.TEXTURE_2D_ARRAY)&&l.texParameteri(e,l.TEXTURE_WRAP_R,pe[t.wrapR]),l.texParameteri(e,l.TEXTURE_MAG_FILTER,me[t.magFilter]),l.texParameteri(e,l.TEXTURE_MIN_FILTER,me[t.minFilter]),t.compareFunction&&(l.texParameteri(e,l.TEXTURE_COMPARE_MODE,l.COMPARE_REF_TO_TEXTURE),l.texParameteri(e,l.TEXTURE_COMPARE_FUNC,he[t.compareFunction])),u.has(`EXT_texture_filter_anisotropic`)===!0){if(t.magFilter===1003||t.minFilter!==1005&&t.minFilter!==1008||t.type===1015&&u.has(`OES_texture_float_linear`)===!1)return;if(t.anisotropy>1||f.get(t).__currentAnisotropy){let n=u.get(`EXT_texture_filter_anisotropic`);l.texParameterf(e,n.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(t.anisotropy,p.getMaxAnisotropy())),f.get(t).__currentAnisotropy=t.anisotropy}}}function _e(e,t){let n=!1;e.__webglInit===void 0&&(e.__webglInit=!0,t.addEventListener(`dispose`,re),ne(t));let r=t.source,i=S.get(r);i===void 0&&(i={},S.set(r,i));let a=ue(t);if(a!==e.__cacheKey){i[a]===void 0&&(i[a]={texture:l.createTexture(),usedTimes:0},h.memory.textures++,n=!0),i[a].usedTimes++;let r=i[e.__cacheKey];r!==void 0&&(i[e.__cacheKey].usedTimes--,r.usedTimes===0&&ce(t)),e.__cacheKey=a,e.__webglTexture=i[a].texture}return n}function ve(e,t,n){return Math.floor(Math.floor(e/n)/t)}function ye(e,t,n,r){let i=e.updateRanges;if(i.length===0)d.texSubImage2D(l.TEXTURE_2D,0,0,0,t.width,t.height,n,r,t.data);else{i.sort((e,t)=>e.start-t.start);let a=0;for(let e=1;e<i.length;e++){let n=i[a],r=i[e],o=n.start+n.count,s=ve(r.start,t.width,4),c=ve(n.start,t.width,4);r.start<=o+1&&s===c&&ve(r.start+r.count-1,t.width,4)===s?n.count=Math.max(n.count,r.start+r.count-n.start):(++a,i[a]=r)}i.length=a+1;let o=d.getParameter(l.UNPACK_ROW_LENGTH),s=d.getParameter(l.UNPACK_SKIP_PIXELS),c=d.getParameter(l.UNPACK_SKIP_ROWS);d.pixelStorei(l.UNPACK_ROW_LENGTH,t.width);for(let e=0,a=i.length;e<a;e++){let a=i[e],o=Math.floor(a.start/4),s=Math.ceil(a.count/4),c=o%t.width,u=Math.floor(o/t.width),f=s;d.pixelStorei(l.UNPACK_SKIP_PIXELS,c),d.pixelStorei(l.UNPACK_SKIP_ROWS,u),d.texSubImage2D(l.TEXTURE_2D,0,c,u,f,1,n,r,t.data)}e.clearUpdateRanges(),d.pixelStorei(l.UNPACK_ROW_LENGTH,o),d.pixelStorei(l.UNPACK_SKIP_PIXELS,s),d.pixelStorei(l.UNPACK_SKIP_ROWS,c)}}function be(e,t,n){let r=l.TEXTURE_2D;(t.isDataArrayTexture||t.isCompressedArrayTexture)&&(r=l.TEXTURE_2D_ARRAY),t.isData3DTexture&&(r=l.TEXTURE_3D);let i=_e(e,t),a=t.source;d.bindTexture(r,e.__webglTexture,l.TEXTURE0+n);let o=f.get(a);if(a.version!==o.__version||i===!0){if(d.activeTexture(l.TEXTURE0+n),!(typeof ImageBitmap<`u`&&t.image instanceof ImageBitmap)){let e=Rt.getPrimaries(Rt.workingColorSpace),n=t.colorSpace===``?null:Rt.getPrimaries(t.colorSpace),r=t.colorSpace===``||e===n?l.NONE:l.BROWSER_DEFAULT_WEBGL;d.pixelStorei(l.UNPACK_FLIP_Y_WEBGL,t.flipY),d.pixelStorei(l.UNPACK_PREMULTIPLY_ALPHA_WEBGL,t.premultiplyAlpha),d.pixelStorei(l.UNPACK_COLORSPACE_CONVERSION_WEBGL,r)}d.pixelStorei(l.UNPACK_ALIGNMENT,t.unpackAlignment);let e=O(t.image,!1,p.maxTextureSize);e=Ae(t,e);let s=m.convert(t.format,t.colorSpace),c=m.convert(t.type),u=j(t.internalFormat,s,c,t.normalized,t.colorSpace,t.isVideoTexture);ge(r,t);let f,h=t.mipmaps,g=t.isVideoTexture!==!0,_=o.__version===void 0||i===!0,v=a.dataReady,y=M(t,e);if(t.isDepthTexture)u=te(t.format===E,t.type),_&&(g?d.texStorage2D(l.TEXTURE_2D,1,u,e.width,e.height):d.texImage2D(l.TEXTURE_2D,0,u,e.width,e.height,0,s,c,null));else if(t.isDataTexture){if(h.length>0){g&&_&&d.texStorage2D(l.TEXTURE_2D,y,u,h[0].width,h[0].height);for(let e=0,t=h.length;e<t;e++)f=h[e],g?v&&d.texSubImage2D(l.TEXTURE_2D,e,0,0,f.width,f.height,s,c,f.data):d.texImage2D(l.TEXTURE_2D,e,u,f.width,f.height,0,s,c,f.data);t.generateMipmaps=!1}else g?(_&&d.texStorage2D(l.TEXTURE_2D,y,u,e.width,e.height),v&&ye(t,e,s,c)):d.texImage2D(l.TEXTURE_2D,0,u,e.width,e.height,0,s,c,e.data)}else if(t.isCompressedTexture){if(t.isCompressedArrayTexture){g&&_&&d.texStorage3D(l.TEXTURE_2D_ARRAY,y,u,h[0].width,h[0].height,e.depth);for(let n=0,r=h.length;n<r;n++)if(f=h[n],t.format!==1023){if(s!==null){if(g){if(v){if(t.layerUpdates.size>0){let e=Bs(f.width,f.height,t.format,t.type);for(let r of t.layerUpdates){let t=f.data.subarray(r*e/f.data.BYTES_PER_ELEMENT,(r+1)*e/f.data.BYTES_PER_ELEMENT);d.compressedTexSubImage3D(l.TEXTURE_2D_ARRAY,n,0,0,r,f.width,f.height,1,s,t)}}else d.compressedTexSubImage3D(l.TEXTURE_2D_ARRAY,n,0,0,0,f.width,f.height,e.depth,s,f.data)}}else d.compressedTexImage3D(l.TEXTURE_2D_ARRAY,n,u,f.width,f.height,e.depth,0,f.data,0,0)}else R(`WebGLRenderer: Attempt to load unsupported compressed texture format in .uploadTexture()`)}else g?v&&d.texSubImage3D(l.TEXTURE_2D_ARRAY,n,0,0,0,f.width,f.height,e.depth,s,c,f.data):d.texImage3D(l.TEXTURE_2D_ARRAY,n,u,f.width,f.height,e.depth,0,s,c,f.data);t.layerUpdates.size>0&&t.clearLayerUpdates()}else{g&&_&&d.texStorage2D(l.TEXTURE_2D,y,u,h[0].width,h[0].height);for(let e=0,n=h.length;e<n;e++)f=h[e],t.format===1023?g?v&&d.texSubImage2D(l.TEXTURE_2D,e,0,0,f.width,f.height,s,c,f.data):d.texImage2D(l.TEXTURE_2D,e,u,f.width,f.height,0,s,c,f.data):s===null?R(`WebGLRenderer: Attempt to load unsupported compressed texture format in .uploadTexture()`):g?v&&d.compressedTexSubImage2D(l.TEXTURE_2D,e,0,0,f.width,f.height,s,f.data):d.compressedTexImage2D(l.TEXTURE_2D,e,u,f.width,f.height,0,f.data)}}else if(t.isDataArrayTexture){if(g){if(_&&d.texStorage3D(l.TEXTURE_2D_ARRAY,y,u,e.width,e.height,e.depth),v){if(t.layerUpdates.size>0){let n=Bs(e.width,e.height,t.format,t.type);for(let r of t.layerUpdates){let t=e.data.subarray(r*n/e.data.BYTES_PER_ELEMENT,(r+1)*n/e.data.BYTES_PER_ELEMENT);d.texSubImage3D(l.TEXTURE_2D_ARRAY,0,0,0,r,e.width,e.height,1,s,c,t)}t.clearLayerUpdates()}else d.texSubImage3D(l.TEXTURE_2D_ARRAY,0,0,0,0,e.width,e.height,e.depth,s,c,e.data)}}else d.texImage3D(l.TEXTURE_2D_ARRAY,0,u,e.width,e.height,e.depth,0,s,c,e.data)}else if(t.isData3DTexture)g?(_&&d.texStorage3D(l.TEXTURE_3D,y,u,e.width,e.height,e.depth),v&&d.texSubImage3D(l.TEXTURE_3D,0,0,0,0,e.width,e.height,e.depth,s,c,e.data)):d.texImage3D(l.TEXTURE_3D,0,u,e.width,e.height,e.depth,0,s,c,e.data);else if(t.isFramebufferTexture){if(_){if(g)d.texStorage2D(l.TEXTURE_2D,y,u,e.width,e.height);else{let t=e.width,n=e.height;for(let e=0;e<y;e++)d.texImage2D(l.TEXTURE_2D,e,u,t,n,0,s,c,null),t>>=1,n>>=1}}}else if(t.isHTMLTexture){if(`texElementImage2D`in l){let n=l.canvas;if(n.hasAttribute(`layoutsubtree`)||n.setAttribute(`layoutsubtree`,`true`),e.parentNode!==n){n.appendChild(e),b.add(t),n.onpaint=e=>{let t=e.changedElements;for(let e of b)t.includes(e.image)&&(e.needsUpdate=!0)},n.requestPaint();return}if(l.texElementImage2D.length===3)l.texElementImage2D(l.TEXTURE_2D,l.RGBA8,e);else{let t=l.RGBA,n=l.RGBA,r=l.UNSIGNED_BYTE;l.texElementImage2D(l.TEXTURE_2D,0,t,n,r,e)}l.texParameteri(l.TEXTURE_2D,l.TEXTURE_MIN_FILTER,l.LINEAR),l.texParameteri(l.TEXTURE_2D,l.TEXTURE_WRAP_S,l.CLAMP_TO_EDGE),l.texParameteri(l.TEXTURE_2D,l.TEXTURE_WRAP_T,l.CLAMP_TO_EDGE)}}else if(h.length>0){if(g&&_){let e=je(h[0]);d.texStorage2D(l.TEXTURE_2D,y,u,e.width,e.height)}for(let e=0,t=h.length;e<t;e++)f=h[e],g?v&&d.texSubImage2D(l.TEXTURE_2D,e,0,0,s,c,f):d.texImage2D(l.TEXTURE_2D,e,u,s,c,f);t.generateMipmaps=!1}else if(g){if(_){let t=je(e);d.texStorage2D(l.TEXTURE_2D,y,u,t.width,t.height)}v&&d.texSubImage2D(l.TEXTURE_2D,0,0,0,s,c,e)}else d.texImage2D(l.TEXTURE_2D,0,u,s,c,e);k(t)&&t.mipmapsAutoUpdate===!0&&A(r),o.__version=a.version,t.onUpdate&&t.onUpdate(t)}e.__version=t.version}function xe(e,t,n){if(t.image.length!==6)return;let r=_e(e,t),i=t.source;d.bindTexture(l.TEXTURE_CUBE_MAP,e.__webglTexture,l.TEXTURE0+n);let a=f.get(i);if(i.version!==a.__version||r===!0){d.activeTexture(l.TEXTURE0+n);let e=Rt.getPrimaries(Rt.workingColorSpace),o=t.colorSpace===``?null:Rt.getPrimaries(t.colorSpace),s=t.colorSpace===``||e===o?l.NONE:l.BROWSER_DEFAULT_WEBGL;d.pixelStorei(l.UNPACK_FLIP_Y_WEBGL,t.flipY),d.pixelStorei(l.UNPACK_PREMULTIPLY_ALPHA_WEBGL,t.premultiplyAlpha),d.pixelStorei(l.UNPACK_ALIGNMENT,t.unpackAlignment),d.pixelStorei(l.UNPACK_COLORSPACE_CONVERSION_WEBGL,s);let c=t.isCompressedTexture||t.image[0].isCompressedTexture,u=t.image[0]&&t.image[0].isDataTexture,f=[];for(let e=0;e<6;e++)!c&&!u?f[e]=O(t.image[e],!0,p.maxCubemapSize):f[e]=u?t.image[e].image:t.image[e],f[e]=Ae(t,f[e]);let h=f[0],g=m.convert(t.format,t.colorSpace),_=m.convert(t.type),v=j(t.internalFormat,g,_,t.normalized,t.colorSpace),y=t.isVideoTexture!==!0,b=a.__version===void 0||r===!0,x=i.dataReady,S=M(t,h);ge(l.TEXTURE_CUBE_MAP,t);let C;if(t.isDepthTexture){if(v=te(t.format===E,t.type),b){if(y)d.texStorage2D(l.TEXTURE_CUBE_MAP,1,v,h.width,h.height);else for(let e=0;e<6;e++)d.texImage2D(l.TEXTURE_CUBE_MAP_POSITIVE_X+e,0,v,h.width,h.height,0,g,_,null)}}else if(c){y&&b&&d.texStorage2D(l.TEXTURE_CUBE_MAP,S,v,h.width,h.height);for(let e=0;e<6;e++){C=f[e].mipmaps;for(let n=0;n<C.length;n++){let r=C[n];t.format===1023?y?x&&d.texSubImage2D(l.TEXTURE_CUBE_MAP_POSITIVE_X+e,n,0,0,r.width,r.height,g,_,r.data):d.texImage2D(l.TEXTURE_CUBE_MAP_POSITIVE_X+e,n,v,r.width,r.height,0,g,_,r.data):g===null?R(`WebGLRenderer: Attempt to load unsupported compressed texture format in .setTextureCube()`):y?x&&d.compressedTexSubImage2D(l.TEXTURE_CUBE_MAP_POSITIVE_X+e,n,0,0,r.width,r.height,g,r.data):d.compressedTexImage2D(l.TEXTURE_CUBE_MAP_POSITIVE_X+e,n,v,r.width,r.height,0,r.data)}}}else{if(C=t.mipmaps,y&&b){C.length>0&&S++;let e=je(f[0]);d.texStorage2D(l.TEXTURE_CUBE_MAP,S,v,e.width,e.height)}for(let e=0;e<6;e++)if(u){y?x&&d.texSubImage2D(l.TEXTURE_CUBE_MAP_POSITIVE_X+e,0,0,0,f[e].width,f[e].height,g,_,f[e].data):d.texImage2D(l.TEXTURE_CUBE_MAP_POSITIVE_X+e,0,v,f[e].width,f[e].height,0,g,_,f[e].data);for(let t=0;t<C.length;t++){let n=C[t].image[e].image;y?x&&d.texSubImage2D(l.TEXTURE_CUBE_MAP_POSITIVE_X+e,t+1,0,0,n.width,n.height,g,_,n.data):d.texImage2D(l.TEXTURE_CUBE_MAP_POSITIVE_X+e,t+1,v,n.width,n.height,0,g,_,n.data)}}else{y?x&&d.texSubImage2D(l.TEXTURE_CUBE_MAP_POSITIVE_X+e,0,0,0,g,_,f[e]):d.texImage2D(l.TEXTURE_CUBE_MAP_POSITIVE_X+e,0,v,g,_,f[e]);for(let t=0;t<C.length;t++){let n=C[t];y?x&&d.texSubImage2D(l.TEXTURE_CUBE_MAP_POSITIVE_X+e,t+1,0,0,g,_,n.image[e]):d.texImage2D(l.TEXTURE_CUBE_MAP_POSITIVE_X+e,t+1,v,g,_,n.image[e])}}}k(t)&&t.mipmapsAutoUpdate===!0&&A(l.TEXTURE_CUBE_MAP),a.__version=i.version,t.onUpdate&&t.onUpdate(t)}e.__version=t.version}function Se(e,t,n,r,i,a){let o=m.convert(n.format,n.colorSpace),s=m.convert(n.type),c=j(n.internalFormat,o,s,n.normalized,n.colorSpace),u=f.get(t),p=f.get(n);if(p.__renderTarget=t,!u.__hasExternalTextures){let e=Math.max(1,t.width>>a),n=Math.max(1,t.height>>a);i===l.TEXTURE_3D||i===l.TEXTURE_2D_ARRAY?d.texImage3D(i,a,c,e,n,t.depth,0,o,s,null):d.texImage2D(i,a,c,e,n,0,o,s,null)}d.bindFramebuffer(l.FRAMEBUFFER,e),Oe(t)?g.framebufferTexture2DMultisampleEXT(l.FRAMEBUFFER,r,i,p.__webglTexture,0,De(t)):(i===l.TEXTURE_2D||i>=l.TEXTURE_CUBE_MAP_POSITIVE_X&&i<=l.TEXTURE_CUBE_MAP_NEGATIVE_Z)&&l.framebufferTexture2D(l.FRAMEBUFFER,r,i,p.__webglTexture,a),d.bindFramebuffer(l.FRAMEBUFFER,null)}function Ce(e,t,n){if(l.bindRenderbuffer(l.RENDERBUFFER,e),t.depthBuffer){let r=t.depthTexture,i=r&&r.isDepthTexture?r.type:null,a=te(t.stencilBuffer,i),o=t.stencilBuffer?l.DEPTH_STENCIL_ATTACHMENT:l.DEPTH_ATTACHMENT;Oe(t)?g.renderbufferStorageMultisampleEXT(l.RENDERBUFFER,De(t),a,t.width,t.height):n?l.renderbufferStorageMultisample(l.RENDERBUFFER,De(t),a,t.width,t.height):l.renderbufferStorage(l.RENDERBUFFER,a,t.width,t.height),l.framebufferRenderbuffer(l.FRAMEBUFFER,o,l.RENDERBUFFER,e)}else{let e=t.textures;for(let r=0;r<e.length;r++){let i=e[r],a=m.convert(i.format,i.colorSpace),o=m.convert(i.type),s=j(i.internalFormat,a,o,i.normalized,i.colorSpace);Oe(t)?g.renderbufferStorageMultisampleEXT(l.RENDERBUFFER,De(t),s,t.width,t.height):n?l.renderbufferStorageMultisample(l.RENDERBUFFER,De(t),s,t.width,t.height):l.renderbufferStorage(l.RENDERBUFFER,s,t.width,t.height)}}l.bindRenderbuffer(l.RENDERBUFFER,null)}function we(e,t,n){let r=t.isWebGLCubeRenderTarget===!0;if(d.bindFramebuffer(l.FRAMEBUFFER,e),!(t.depthTexture&&t.depthTexture.isDepthTexture))throw Error(`THREE.WebGLTextures: renderTarget.depthTexture must be an instance of THREE.DepthTexture.`);let i=f.get(t.depthTexture);i.__renderTarget=t;let a=r?t.depthTexture.image[0]:t.depthTexture.image;i.__webglTexture&&a.width===t.width&&a.height===t.height||(a.width=t.width,a.height=t.height,t.depthTexture.needsUpdate=!0),r?fe(t.depthTexture,0):de(t.depthTexture,0);let o=i.__webglTexture,s=De(t),c=r?l.TEXTURE_CUBE_MAP_POSITIVE_X+n:l.TEXTURE_2D,u=t.depthTexture.format===1027?l.DEPTH_STENCIL_ATTACHMENT:l.DEPTH_ATTACHMENT;if(t.depthTexture.format===1026)Oe(t)?g.framebufferTexture2DMultisampleEXT(l.FRAMEBUFFER,u,c,o,0,s):l.framebufferTexture2D(l.FRAMEBUFFER,u,c,o,0);else if(t.depthTexture.format===1027)Oe(t)?g.framebufferTexture2DMultisampleEXT(l.FRAMEBUFFER,u,c,o,0,s):l.framebufferTexture2D(l.FRAMEBUFFER,u,c,o,0);else throw Error(`THREE.WebGLTextures: Unknown depthTexture format.`)}function Te(e){let t=f.get(e),n=e.isWebGLCubeRenderTarget===!0;if(t.__boundDepthTexture!==e.depthTexture){let n=e.depthTexture;if(t.__depthDisposeCallback&&t.__depthDisposeCallback(),n){let e=()=>{delete t.__boundDepthTexture,delete t.__depthDisposeCallback,n.removeEventListener(`dispose`,e)};n.addEventListener(`dispose`,e),t.__depthDisposeCallback=e}t.__boundDepthTexture=n}if(e.depthTexture&&!t.__autoAllocateDepthBuffer){if(n)for(let n=0;n<6;n++)we(t.__webglFramebuffer[n],e,n);else e.texture.mipmaps.length>0?we(t.__webglFramebuffer[0],e,0):we(t.__webglFramebuffer,e,0)}else if(n){t.__webglDepthbuffer=[];for(let n=0;n<6;n++)if(d.bindFramebuffer(l.FRAMEBUFFER,t.__webglFramebuffer[n]),t.__webglDepthbuffer[n]===void 0)t.__webglDepthbuffer[n]=l.createRenderbuffer(),Ce(t.__webglDepthbuffer[n],e,!1);else{let r=e.stencilBuffer?l.DEPTH_STENCIL_ATTACHMENT:l.DEPTH_ATTACHMENT,i=t.__webglDepthbuffer[n];l.bindRenderbuffer(l.RENDERBUFFER,i),l.framebufferRenderbuffer(l.FRAMEBUFFER,r,l.RENDERBUFFER,i)}}else if(e.texture.mipmaps.length>0?d.bindFramebuffer(l.FRAMEBUFFER,t.__webglFramebuffer[0]):d.bindFramebuffer(l.FRAMEBUFFER,t.__webglFramebuffer),t.__webglDepthbuffer===void 0)t.__webglDepthbuffer=l.createRenderbuffer(),Ce(t.__webglDepthbuffer,e,!1);else{let n=e.stencilBuffer?l.DEPTH_STENCIL_ATTACHMENT:l.DEPTH_ATTACHMENT,r=t.__webglDepthbuffer;l.bindRenderbuffer(l.RENDERBUFFER,r),l.framebufferRenderbuffer(l.FRAMEBUFFER,n,l.RENDERBUFFER,r)}d.bindFramebuffer(l.FRAMEBUFFER,null)}let Ee=[];function De(e){return Math.min(p.maxSamples,e.samples)}function Oe(e){let t=f.get(e);return e.samples>0&&u.has(`WEBGL_multisampled_render_to_texture`)===!0&&t.__useRenderToTexture!==!1}function ke(e){let t=h.render.frame;y.get(e)!==t&&(y.set(e,t),e.update())}function Ae(e,t){let n=e.colorSpace,r=e.format,i=e.type;return e.isCompressedTexture===!0||e.isVideoTexture===!0||n!==`srgb-linear`&&n!==``&&(Rt.getTransfer(n)===`srgb`?(r!==1023||i!==1009)&&R(`WebGLTextures: sRGB encoded textures have to use RGBAFormat and UnsignedByteType.`):z(`WebGLTextures: Unsupported texture color space:`,n)),t}function je(e){return typeof HTMLImageElement<`u`&&e instanceof HTMLImageElement?(v.width=e.naturalWidth||e.width,v.height=e.naturalHeight||e.height):typeof VideoFrame<`u`&&e instanceof VideoFrame?(v.width=e.displayWidth,v.height=e.displayHeight):(v.width=e.width,v.height=e.height),v}this.allocateTextureUnit=function(){let e=P;return e>=p.maxTextures&&R(`WebGLTextures: Trying to use `+(e+1)+` texture units while this GPU supports only `+p.maxTextures),P+=1,e},this.resetTextureUnits=function(){P=0},this.getTextureUnits=function(){return P},this.setTextureUnits=function(e){P=e},this.setTexture2D=de,this.setTexture2DArray=function(e,t){let n=f.get(e);e.isRenderTargetTexture===!1&&e.version>0&&n.__version!==e.version?be(n,e,t):(e.isExternalTexture&&(n.__webglTexture=e.sourceTexture?e.sourceTexture:null),d.bindTexture(l.TEXTURE_2D_ARRAY,n.__webglTexture,l.TEXTURE0+t))},this.setTexture3D=function(e,t){let n=f.get(e);e.isRenderTargetTexture===!1&&e.version>0&&n.__version!==e.version?be(n,e,t):d.bindTexture(l.TEXTURE_3D,n.__webglTexture,l.TEXTURE0+t)},this.setTextureCube=fe,this.rebindTextures=function(e,t,n){let r=f.get(e);t!==void 0&&Se(r.__webglFramebuffer,e,e.texture,l.COLOR_ATTACHMENT0,l.TEXTURE_2D,0),n!==void 0&&Te(e)},this.setupRenderTarget=function(e){let t=e.texture,n=f.get(e),r=f.get(t);e.addEventListener(`dispose`,ie),ne(e);let i=e.textures,a=e.isWebGLCubeRenderTarget===!0,o=i.length>1;if(o||(r.__webglTexture===void 0&&(r.__webglTexture=l.createTexture()),r.__version=t.version,h.memory.textures++),a){n.__webglFramebuffer=[];for(let e=0;e<6;e++)if(t.mipmaps.length>0){n.__webglFramebuffer[e]=[];for(let r=0;r<t.mipmaps.length;r++)n.__webglFramebuffer[e][r]=l.createFramebuffer()}else n.__webglFramebuffer[e]=l.createFramebuffer()}else{if(t.mipmaps.length>0){n.__webglFramebuffer=[];for(let e=0;e<t.mipmaps.length;e++)n.__webglFramebuffer[e]=l.createFramebuffer()}else n.__webglFramebuffer=l.createFramebuffer();if(o)for(let e=0,t=i.length;e<t;e++){let t=f.get(i[e]);t.__webglTexture===void 0&&(t.__webglTexture=l.createTexture(),h.memory.textures++)}if(e.samples>0&&Oe(e)===!1){n.__webglMultisampledFramebuffer=l.createFramebuffer(),n.__webglColorRenderbuffer=[],d.bindFramebuffer(l.FRAMEBUFFER,n.__webglMultisampledFramebuffer);for(let t=0;t<i.length;t++){let r=i[t];n.__webglColorRenderbuffer[t]=l.createRenderbuffer(),l.bindRenderbuffer(l.RENDERBUFFER,n.__webglColorRenderbuffer[t]);let a=m.convert(r.format,r.colorSpace),o=m.convert(r.type),s=j(r.internalFormat,a,o,r.normalized,r.colorSpace,e.isXRRenderTarget===!0),c=De(e);l.renderbufferStorageMultisample(l.RENDERBUFFER,c,s,e.width,e.height),l.framebufferRenderbuffer(l.FRAMEBUFFER,l.COLOR_ATTACHMENT0+t,l.RENDERBUFFER,n.__webglColorRenderbuffer[t])}l.bindRenderbuffer(l.RENDERBUFFER,null),e.depthBuffer&&(n.__webglDepthRenderbuffer=l.createRenderbuffer(),Ce(n.__webglDepthRenderbuffer,e,!0)),d.bindFramebuffer(l.FRAMEBUFFER,null)}}if(a){d.bindTexture(l.TEXTURE_CUBE_MAP,r.__webglTexture),ge(l.TEXTURE_CUBE_MAP,t);for(let r=0;r<6;r++)if(t.mipmaps.length>0)for(let i=0;i<t.mipmaps.length;i++)Se(n.__webglFramebuffer[r][i],e,t,l.COLOR_ATTACHMENT0,l.TEXTURE_CUBE_MAP_POSITIVE_X+r,i);else Se(n.__webglFramebuffer[r],e,t,l.COLOR_ATTACHMENT0,l.TEXTURE_CUBE_MAP_POSITIVE_X+r,0);k(t)?A(l.TEXTURE_CUBE_MAP):t.mipmaps.length>0&&l.texParameteri(l.TEXTURE_CUBE_MAP,l.TEXTURE_MAX_LEVEL,t.mipmaps.length-1),d.unbindTexture()}else if(o){for(let t=0,r=i.length;t<r;t++){let r=i[t],a=f.get(r),o=l.TEXTURE_2D;(e.isWebGL3DRenderTarget||e.isWebGLArrayRenderTarget)&&(o=e.isWebGL3DRenderTarget?l.TEXTURE_3D:l.TEXTURE_2D_ARRAY),d.bindTexture(o,a.__webglTexture),ge(o,r),Se(n.__webglFramebuffer,e,r,l.COLOR_ATTACHMENT0+t,o,0),k(r)&&A(o)}d.unbindTexture()}else{let i=l.TEXTURE_2D;if((e.isWebGL3DRenderTarget||e.isWebGLArrayRenderTarget)&&(i=e.isWebGL3DRenderTarget?l.TEXTURE_3D:l.TEXTURE_2D_ARRAY),d.bindTexture(i,r.__webglTexture),ge(i,t),t.mipmaps.length>0)for(let r=0;r<t.mipmaps.length;r++)Se(n.__webglFramebuffer[r],e,t,l.COLOR_ATTACHMENT0,i,r);else Se(n.__webglFramebuffer,e,t,l.COLOR_ATTACHMENT0,i,0);k(t)?A(i):t.mipmaps.length>0&&l.texParameteri(i,l.TEXTURE_MAX_LEVEL,t.mipmaps.length-1),d.unbindTexture()}e.depthBuffer&&Te(e)},this.updateRenderTargetMipmap=function(e){let t=e.textures;for(let n=0,r=t.length;n<r;n++){let r=t[n];if(k(r)&&r.mipmapsAutoUpdate===!0){let t=ee(e),n=f.get(r).__webglTexture;d.bindTexture(t,n),A(t),d.unbindTexture()}}},this.updateMultisampleRenderTarget=function(e){if(e.samples>0){if(Oe(e)===!1){let t=e.textures,n=e.width,r=e.height,i=l.COLOR_BUFFER_BIT,a=e.stencilBuffer?l.DEPTH_STENCIL_ATTACHMENT:l.DEPTH_ATTACHMENT,o=f.get(e),s=t.length>1;if(s)for(let e=0;e<t.length;e++)d.bindFramebuffer(l.FRAMEBUFFER,o.__webglMultisampledFramebuffer),l.framebufferRenderbuffer(l.FRAMEBUFFER,l.COLOR_ATTACHMENT0+e,l.RENDERBUFFER,null),d.bindFramebuffer(l.FRAMEBUFFER,o.__webglFramebuffer),l.framebufferTexture2D(l.DRAW_FRAMEBUFFER,l.COLOR_ATTACHMENT0+e,l.TEXTURE_2D,null,0);d.bindFramebuffer(l.READ_FRAMEBUFFER,o.__webglMultisampledFramebuffer),e.texture.mipmaps.length>0?d.bindFramebuffer(l.DRAW_FRAMEBUFFER,o.__webglFramebuffer[0]):d.bindFramebuffer(l.DRAW_FRAMEBUFFER,o.__webglFramebuffer);for(let c=0;c<t.length;c++){if(e.resolveDepthBuffer&&(e.depthBuffer&&(i|=l.DEPTH_BUFFER_BIT),e.stencilBuffer&&e.resolveStencilBuffer&&(i|=l.STENCIL_BUFFER_BIT)),s){l.framebufferRenderbuffer(l.READ_FRAMEBUFFER,l.COLOR_ATTACHMENT0,l.RENDERBUFFER,o.__webglColorRenderbuffer[c]);let e=f.get(t[c]).__webglTexture;l.framebufferTexture2D(l.DRAW_FRAMEBUFFER,l.COLOR_ATTACHMENT0,l.TEXTURE_2D,e,0)}l.blitFramebuffer(0,0,n,r,0,0,n,r,i,l.NEAREST),_===!0&&(Ee.length=0,Ee.push(l.COLOR_ATTACHMENT0+c),e.depthBuffer&&e.storeMultisampledDepthBuffer===!1&&Ee.push(a),l.invalidateFramebuffer(l.READ_FRAMEBUFFER,Ee))}if(d.bindFramebuffer(l.READ_FRAMEBUFFER,null),d.bindFramebuffer(l.DRAW_FRAMEBUFFER,null),s)for(let e=0;e<t.length;e++){d.bindFramebuffer(l.FRAMEBUFFER,o.__webglMultisampledFramebuffer),l.framebufferRenderbuffer(l.FRAMEBUFFER,l.COLOR_ATTACHMENT0+e,l.RENDERBUFFER,o.__webglColorRenderbuffer[e]);let n=f.get(t[e]).__webglTexture;d.bindFramebuffer(l.FRAMEBUFFER,o.__webglFramebuffer),l.framebufferTexture2D(l.DRAW_FRAMEBUFFER,l.COLOR_ATTACHMENT0+e,l.TEXTURE_2D,n,0)}d.bindFramebuffer(l.DRAW_FRAMEBUFFER,o.__webglMultisampledFramebuffer)}else if(e.depthBuffer&&e.storeMultisampledDepthBuffer===!1&&_){let t=e.stencilBuffer?l.DEPTH_STENCIL_ATTACHMENT:l.DEPTH_ATTACHMENT;l.invalidateFramebuffer(l.DRAW_FRAMEBUFFER,[t])}}},this.setupDepthRenderbuffer=Te,this.setupFrameBufferTexture=Se,this.useMultisampledRTT=Oe,this.dispose=function(){for(let e of C){let t=e.deref();t!==void 0&&(t.isRenderTarget===!0?oe(t):ae(t))}C.clear(),b.clear()}}function Bu(e,t){function n(n,r=``){let i,a=Rt.getTransfer(r);if(n===1009)return e.UNSIGNED_BYTE;if(n===1017)return e.UNSIGNED_SHORT_4_4_4_4;if(n===1018)return e.UNSIGNED_SHORT_5_5_5_1;if(n===35902)return e.UNSIGNED_INT_5_9_9_9_REV;if(n===35899)return e.UNSIGNED_INT_10F_11F_11F_REV;if(n===1010)return e.BYTE;if(n===1011)return e.SHORT;if(n===1012)return e.UNSIGNED_SHORT;if(n===1013)return e.INT;if(n===1014)return e.UNSIGNED_INT;if(n===1015)return e.FLOAT;if(n===1016)return e.HALF_FLOAT;if(n===1021)return e.ALPHA;if(n===1022)return e.RGB;if(n===1023)return e.RGBA;if(n===1026)return e.DEPTH_COMPONENT;if(n===1027)return e.DEPTH_STENCIL;if(n===1028)return e.RED;if(n===1029)return e.RED_INTEGER;if(n===1030)return e.RG;if(n===1031)return e.RG_INTEGER;if(n===1033)return e.RGBA_INTEGER;if(n===33776||n===33777||n===33778||n===33779){if(a===`srgb`){if(i=t.get(`WEBGL_compressed_texture_s3tc_srgb`),i!==null){if(n===33776)return i.COMPRESSED_SRGB_S3TC_DXT1_EXT;if(n===33777)return i.COMPRESSED_SRGB_ALPHA_S3TC_DXT1_EXT;if(n===33778)return i.COMPRESSED_SRGB_ALPHA_S3TC_DXT3_EXT;if(n===33779)return i.COMPRESSED_SRGB_ALPHA_S3TC_DXT5_EXT}else return null}else if(i=t.get(`WEBGL_compressed_texture_s3tc`),i!==null){if(n===33776)return i.COMPRESSED_RGB_S3TC_DXT1_EXT;if(n===33777)return i.COMPRESSED_RGBA_S3TC_DXT1_EXT;if(n===33778)return i.COMPRESSED_RGBA_S3TC_DXT3_EXT;if(n===33779)return i.COMPRESSED_RGBA_S3TC_DXT5_EXT}else return null}if(n===35840||n===35841||n===35842||n===35843){if(i=t.get(`WEBGL_compressed_texture_pvrtc`),i!==null){if(n===35840)return i.COMPRESSED_RGB_PVRTC_4BPPV1_IMG;if(n===35841)return i.COMPRESSED_RGB_PVRTC_2BPPV1_IMG;if(n===35842)return i.COMPRESSED_RGBA_PVRTC_4BPPV1_IMG;if(n===35843)return i.COMPRESSED_RGBA_PVRTC_2BPPV1_IMG}else return null}if(n===36196||n===37492||n===37496||n===37488||n===37489||n===37490||n===37491){if(i=t.get(`WEBGL_compressed_texture_etc`),i!==null){if(n===36196||n===37492)return a===`srgb`?i.COMPRESSED_SRGB8_ETC2:i.COMPRESSED_RGB8_ETC2;if(n===37496)return a===`srgb`?i.COMPRESSED_SRGB8_ALPHA8_ETC2_EAC:i.COMPRESSED_RGBA8_ETC2_EAC;if(n===37488)return i.COMPRESSED_R11_EAC;if(n===37489)return i.COMPRESSED_SIGNED_R11_EAC;if(n===37490)return i.COMPRESSED_RG11_EAC;if(n===37491)return i.COMPRESSED_SIGNED_RG11_EAC}else return null}if(n===37808||n===37809||n===37810||n===37811||n===37812||n===37813||n===37814||n===37815||n===37816||n===37817||n===37818||n===37819||n===37820||n===37821){if(i=t.get(`WEBGL_compressed_texture_astc`),i!==null){if(n===37808)return a===`srgb`?i.COMPRESSED_SRGB8_ALPHA8_ASTC_4x4_KHR:i.COMPRESSED_RGBA_ASTC_4x4_KHR;if(n===37809)return a===`srgb`?i.COMPRESSED_SRGB8_ALPHA8_ASTC_5x4_KHR:i.COMPRESSED_RGBA_ASTC_5x4_KHR;if(n===37810)return a===`srgb`?i.COMPRESSED_SRGB8_ALPHA8_ASTC_5x5_KHR:i.COMPRESSED_RGBA_ASTC_5x5_KHR;if(n===37811)return a===`srgb`?i.COMPRESSED_SRGB8_ALPHA8_ASTC_6x5_KHR:i.COMPRESSED_RGBA_ASTC_6x5_KHR;if(n===37812)return a===`srgb`?i.COMPRESSED_SRGB8_ALPHA8_ASTC_6x6_KHR:i.COMPRESSED_RGBA_ASTC_6x6_KHR;if(n===37813)return a===`srgb`?i.COMPRESSED_SRGB8_ALPHA8_ASTC_8x5_KHR:i.COMPRESSED_RGBA_ASTC_8x5_KHR;if(n===37814)return a===`srgb`?i.COMPRESSED_SRGB8_ALPHA8_ASTC_8x6_KHR:i.COMPRESSED_RGBA_ASTC_8x6_KHR;if(n===37815)return a===`srgb`?i.COMPRESSED_SRGB8_ALPHA8_ASTC_8x8_KHR:i.COMPRESSED_RGBA_ASTC_8x8_KHR;if(n===37816)return a===`srgb`?i.COMPRESSED_SRGB8_ALPHA8_ASTC_10x5_KHR:i.COMPRESSED_RGBA_ASTC_10x5_KHR;if(n===37817)return a===`srgb`?i.COMPRESSED_SRGB8_ALPHA8_ASTC_10x6_KHR:i.COMPRESSED_RGBA_ASTC_10x6_KHR;if(n===37818)return a===`srgb`?i.COMPRESSED_SRGB8_ALPHA8_ASTC_10x8_KHR:i.COMPRESSED_RGBA_ASTC_10x8_KHR;if(n===37819)return a===`srgb`?i.COMPRESSED_SRGB8_ALPHA8_ASTC_10x10_KHR:i.COMPRESSED_RGBA_ASTC_10x10_KHR;if(n===37820)return a===`srgb`?i.COMPRESSED_SRGB8_ALPHA8_ASTC_12x10_KHR:i.COMPRESSED_RGBA_ASTC_12x10_KHR;if(n===37821)return a===`srgb`?i.COMPRESSED_SRGB8_ALPHA8_ASTC_12x12_KHR:i.COMPRESSED_RGBA_ASTC_12x12_KHR}else return null}if(n===36492||n===36494||n===36495){if(i=t.get(`EXT_texture_compression_bptc`),i!==null){if(n===36492)return a===`srgb`?i.COMPRESSED_SRGB_ALPHA_BPTC_UNORM_EXT:i.COMPRESSED_RGBA_BPTC_UNORM_EXT;if(n===36494)return i.COMPRESSED_RGB_BPTC_SIGNED_FLOAT_EXT;if(n===36495)return i.COMPRESSED_RGB_BPTC_UNSIGNED_FLOAT_EXT}else return null}if(n===36283||n===36284||n===36285||n===36286){if(i=t.get(`EXT_texture_compression_rgtc`),i!==null){if(n===36283)return i.COMPRESSED_RED_RGTC1_EXT;if(n===36284)return i.COMPRESSED_SIGNED_RED_RGTC1_EXT;if(n===36285)return i.COMPRESSED_RED_GREEN_RGTC2_EXT;if(n===36286)return i.COMPRESSED_SIGNED_RED_GREEN_RGTC2_EXT}else return null}return n===1020?e.UNSIGNED_INT_24_8:e[n]===void 0?null:e[n]}return{convert:n}}var Vu=`
void main() {

	gl_Position = vec4( position, 1.0 );

}`,Hu=`
uniform sampler2DArray depthColor;
uniform float depthWidth;
uniform float depthHeight;

void main() {

	vec2 coord = vec2( gl_FragCoord.x / depthWidth, gl_FragCoord.y / depthHeight );

	if ( coord.x >= 1.0 ) {

		gl_FragDepth = texture( depthColor, vec3( coord.x - 1.0, coord.y, 1 ) ).r;

	} else {

		gl_FragDepth = texture( depthColor, vec3( coord.x, coord.y, 0 ) ).r;

	}

}`,Uu=class{constructor(){this.texture=null,this.mesh=null,this.depthNear=0,this.depthFar=0}init(e,t){if(this.texture===null){let n=new Xi(e.texture);(e.depthNear!==t.depthNear||e.depthFar!==t.depthFar)&&(this.depthNear=e.depthNear,this.depthFar=e.depthFar),this.texture=n}}getMesh(e){if(this.texture!==null&&this.mesh===null){let t=e.cameras[0].viewport,n=new Po({vertexShader:Vu,fragmentShader:Hu,uniforms:{depthColor:{value:this.texture},depthWidth:{value:t.z},depthHeight:{value:t.w}}});this.mesh=new G(new So(20,20),n)}return this.mesh}reset(){this.texture=null,this.mesh=null}getDepthTexture(){return this.texture}},Wu=class extends nt{constructor(e,t){super();let n=this,r=null,i=1,a=null,o=`local-floor`,s=1,c=null,u=null,d=null,f=null,p=null,h=null,g=typeof XRWebGLBinding<`u`,_=new Uu,v={},b=t.getContextAttributes(),x=null,S=null,C=[],D=[],O=new B,k=null,A=null,ee=new vs;ee.viewport=new Yt;let j=new vs;j.viewport=new Yt;let te=[ee,j],M=new Ts,ne=null,N=null;this.cameraAutoUpdate=!0,this.enabled=!1,this.isPresenting=!1,this.getController=function(e){let t=C[e];return t===void 0&&(t=new An,C[e]=t),t.getTargetRaySpace()},this.getControllerGrip=function(e){let t=C[e];return t===void 0&&(t=new An,C[e]=t),t.getGripSpace()},this.getHand=function(e){let t=C[e];return t===void 0&&(t=new An,C[e]=t),t.getHandSpace()};function re(e){let t=D.indexOf(e.inputSource);if(t===-1)return;let n=C[t];n!==void 0&&(n.update(e.inputSource,e.frame,c||a),n.dispatchEvent({type:e.type,data:e.inputSource}))}function ie(){r.removeEventListener(`select`,re),r.removeEventListener(`selectstart`,re),r.removeEventListener(`selectend`,re),r.removeEventListener(`squeeze`,re),r.removeEventListener(`squeezestart`,re),r.removeEventListener(`squeezeend`,re),r.removeEventListener(`end`,ie),r.removeEventListener(`inputsourceschange`,ae);for(let e=0;e<C.length;e++){let t=D[e];t!==null&&(D[e]=null,C[e].disconnect(t))}ne=null,N=null,_.reset();for(let e in v)delete v[e];if(e.setRenderTarget(x),p=null,f=null,d=null,r=null,S=null,P.stop(),n.isPresenting=!1,e.setPixelRatio(k),e.setSize(O.width,O.height,!1),A!==null){let e=A.camera;e.fov=A.fov,e.zoom=A.zoom,e.updateProjectionMatrix(),A=null}n.dispatchEvent({type:`sessionend`})}this.setFramebufferScaleFactor=function(e){i=e,n.isPresenting===!0&&R(`WebXRManager: Cannot change framebuffer scale while presenting.`)},this.setReferenceSpaceType=function(e){o=e,n.isPresenting===!0&&R(`WebXRManager: Cannot change reference space type while presenting.`)},this.getReferenceSpace=function(){return c||a},this.setReferenceSpace=function(e){c=e},this.getBaseLayer=function(){return f===null?p:f},this.getBinding=function(){return d===null&&g&&(d=new XRWebGLBinding(r,t)),d},this.getFrame=function(){return h},this.getSession=function(){return r},this.setSession=async function(u){if(r=u,r!==null){if(x=e.getRenderTarget(),r.addEventListener(`select`,re),r.addEventListener(`selectstart`,re),r.addEventListener(`selectend`,re),r.addEventListener(`squeeze`,re),r.addEventListener(`squeezestart`,re),r.addEventListener(`squeezeend`,re),r.addEventListener(`end`,ie),r.addEventListener(`inputsourceschange`,ae),b.xrCompatible!==!0&&await t.makeXRCompatible(),k=e.getPixelRatio(),e.getSize(O),g&&`createProjectionLayer`in XRWebGLBinding.prototype){let n=null,a=null,o=null;b.depth&&(o=b.stencil?t.DEPTH24_STENCIL8:t.DEPTH_COMPONENT24,n=b.stencil?E:T,a=b.stencil?y:m);let s={colorFormat:t.RGBA8,depthFormat:o,scaleFactor:i};d=this.getBinding(),f=d.createProjectionLayer(s),r.updateRenderState({layers:[f]}),e.setPixelRatio(1),e.setSize(f.textureWidth,f.textureHeight,!1),S=new Zt(f.textureWidth,f.textureHeight,{format:w,type:l,depthTexture:new Ji(f.textureWidth,f.textureHeight,a,void 0,void 0,void 0,void 0,void 0,void 0,n),stencilBuffer:b.stencil,colorSpace:e.outputColorSpace,samples:b.antialias?4:0,resolveDepthBuffer:f.ignoreDepthValues===!1,resolveStencilBuffer:f.ignoreDepthValues===!1,storeMultisampledDepthBuffer:f.ignoreDepthValues===!1,storeMultisampledStencilBuffer:f.ignoreDepthValues===!1})}else{let n={antialias:b.antialias,alpha:!0,depth:b.depth,stencil:b.stencil,framebufferScaleFactor:i};p=new XRWebGLLayer(r,t,n),r.updateRenderState({baseLayer:p}),e.setPixelRatio(1),e.setSize(p.framebufferWidth,p.framebufferHeight,!1),S=new Zt(p.framebufferWidth,p.framebufferHeight,{format:w,type:l,colorSpace:e.outputColorSpace,stencilBuffer:b.stencil,resolveDepthBuffer:p.ignoreDepthValues===!1,resolveStencilBuffer:p.ignoreDepthValues===!1,storeMultisampledDepthBuffer:p.ignoreDepthValues===!1,storeMultisampledStencilBuffer:p.ignoreDepthValues===!1})}S.isXRRenderTarget=!0,this.setFoveation(s),c=null,a=await r.requestReferenceSpace(o),P.setContext(r),P.start(),n.isPresenting=!0,n.dispatchEvent({type:`sessionstart`})}},this.getEnvironmentBlendMode=function(){if(r!==null)return r.environmentBlendMode},this.getDepthTexture=function(){return _.getDepthTexture()};function ae(e){for(let t=0;t<e.removed.length;t++){let n=e.removed[t],r=D.indexOf(n);r>=0&&(D[r]=null,C[r].disconnect(n))}for(let t=0;t<e.added.length;t++){let n=e.added[t],r=D.indexOf(n);if(r===-1){for(let e=0;e<C.length;e++)if(e>=D.length){D.push(n),r=e;break}else if(D[e]===null){D[e]=n,r=e;break}if(r===-1)break}let i=C[r];i&&i.connect(n)}}function oe(e,t){t===null?e.matrixWorld.copy(e.matrix):e.matrixWorld.multiplyMatrices(t.matrixWorld,e.matrix),e.matrixWorldInverse.copy(e.matrixWorld).invert()}this.updateCamera=function(e){if(r===null)return;let t=e.near,n=e.far;_.texture!==null&&(_.depthNear>0&&(t=_.depthNear),_.depthFar>0&&(n=_.depthFar)),M.near=j.near=ee.near=t,M.far=j.far=ee.far=n,(ne!==M.near||N!==M.far)&&(r.updateRenderState({depthNear:M.near,depthFar:M.far}),ne=M.near,N=M.far),M.layers.mask=e.layers.mask|6,ee.layers.mask=M.layers.mask&-5,j.layers.mask=M.layers.mask&-3;let i=e.parent,a=M.cameras;oe(M,i);for(let e=0;e<a.length;e++)oe(a[e],i);M.projectionMatrix.copy(ee.projectionMatrix),M.projectionMatrixInverse.copy(ee.projectionMatrixInverse),A===null&&e.isPerspectiveCamera&&(A={camera:e,fov:e.fov,zoom:e.zoom}),se(e,M,i)};function se(e,t,n){n===null?e.matrix.copy(t.matrixWorld):(e.matrix.copy(n.matrixWorld),e.matrix.invert(),e.matrix.multiply(t.matrixWorld)),e.matrix.decompose(e.position,e.quaternion,e.scale),e.updateMatrixWorld(!0),e.projectionMatrix.copy(t.projectionMatrix),e.projectionMatrixInverse.copy(t.projectionMatrixInverse),e.isPerspectiveCamera&&(e.fov=ot*2*Math.atan(1/e.projectionMatrix.elements[5]),e.zoom=1)}this.getCamera=function(){return M},this.getFoveation=function(){if(f!==null||p!==null)return s},this.setFoveation=function(e){s=e,f!==null&&(f.fixedFoveation=e),p!==null&&p.fixedFoveation!==void 0&&(p.fixedFoveation=e)},this.hasDepthSensing=function(){return _.texture!==null},this.getDepthSensingMesh=function(){return _.getMesh(M)},this.getCameraTexture=function(e){return v[e]};let ce=null;function le(t,i){if(u=i.getViewerPose(c||a),h=i,u!==null){let t=u.views;p!==null&&(e.setRenderTargetFramebuffer(S,p.framebuffer),e.setRenderTarget(S));let i=!1;t.length!==M.cameras.length&&(M.cameras.length=0,i=!0);for(let n=0;n<t.length;n++){let r=t[n],a=null;if(p!==null)a=p.getViewport(r);else{let t=d.getViewSubImage(f,r);a=t.viewport,n===0&&(e.setRenderTargetTextures(S,t.colorTexture,t.depthStencilTexture),e.setRenderTarget(S))}let o=te[n];o===void 0&&(o=new vs,o.layers.enable(n),o.viewport=new Yt,te[n]=o),o.matrix.fromArray(r.transform.matrix),o.matrix.decompose(o.position,o.quaternion,o.scale),o.projectionMatrix.fromArray(r.projectionMatrix),o.projectionMatrixInverse.copy(o.projectionMatrix).invert(),o.viewport.set(a.x,a.y,a.width,a.height),n===0&&(M.matrix.copy(o.matrix),M.matrix.decompose(M.position,M.quaternion,M.scale)),i===!0&&M.cameras.push(o)}let a=r.enabledFeatures;if(a&&a.includes(`depth-sensing`)&&r.depthUsage==`gpu-optimized`&&g){d=n.getBinding();let e=d.getDepthInformation(t[0]);e&&e.isValid&&e.texture&&_.init(e,r.renderState)}if(a&&a.includes(`camera-access`)&&g){e.state.unbindTexture(),d=n.getBinding();for(let e=0;e<t.length;e++){let n=t[e].camera;if(n){let e=v[n];e||(e=new Xi,v[n]=e);let t=d.getCameraImage(n);e.sourceTexture=t}}}}for(let e=0;e<C.length;e++){let t=D[e],n=C[e];t!==null&&n!==void 0&&n.update(t,i,c||a)}ce&&ce(t,i),i.detectedPlanes&&n.dispatchEvent({type:`planesdetected`,data:i}),h=null}let P=new Hs;P.setAnimationLoop(le),this.setAnimationLoop=function(e){ce=e},this.dispose=function(){}}},Gu=new en,Ku=new H;Ku.set(-1,0,0,0,1,0,0,0,1);function qu(e,t){function n(e,t){e.matrixAutoUpdate===!0&&e.updateMatrix(),t.value.copy(e.matrix)}function r(t,n){n.color.getRGB(t.fogColor.value,Ao(e)),n.isFog?(t.fogNear.value=n.near,t.fogFar.value=n.far):n.isFogExp2&&(t.fogDensity.value=n.density)}function i(e,t,n,r,i){t.isNodeMaterial?t.uniformsNeedUpdate=!1:t.isMeshBasicMaterial?a(e,t):t.isMeshLambertMaterial?(a(e,t),t.envMap&&(e.envMapIntensity.value=t.envMapIntensity)):t.isMeshToonMaterial?(a(e,t),d(e,t)):t.isMeshPhongMaterial?(a(e,t),u(e,t),t.envMap&&(e.envMapIntensity.value=t.envMapIntensity)):t.isMeshStandardMaterial?(a(e,t),f(e,t),t.isMeshPhysicalMaterial&&p(e,t,i)):t.isMeshMatcapMaterial?(a(e,t),m(e,t)):t.isMeshDepthMaterial?a(e,t):t.isMeshDistanceMaterial?(a(e,t),h(e,t)):t.isMeshNormalMaterial?a(e,t):t.isLineBasicMaterial?(o(e,t),t.isLineDashedMaterial&&s(e,t)):t.isPointsMaterial?c(e,t,n,r):t.isSpriteMaterial?l(e,t):t.isShadowMaterial?(e.color.value.copy(t.color),e.opacity.value=t.opacity):t.isShaderMaterial&&(t.uniformsNeedUpdate=!1)}function a(e,r){e.opacity.value=r.opacity,r.color&&e.diffuse.value.copy(r.color),r.emissive&&e.emissive.value.copy(r.emissive).multiplyScalar(r.emissiveIntensity),r.map&&(e.map.value=r.map,n(r.map,e.mapTransform)),r.alphaMap&&(e.alphaMap.value=r.alphaMap,n(r.alphaMap,e.alphaMapTransform)),r.bumpMap&&(e.bumpMap.value=r.bumpMap,n(r.bumpMap,e.bumpMapTransform),e.bumpScale.value=r.bumpScale,r.side===1&&(e.bumpScale.value*=-1)),r.normalMap&&(e.normalMap.value=r.normalMap,n(r.normalMap,e.normalMapTransform),e.normalScale.value.copy(r.normalScale),r.side===1&&e.normalScale.value.negate()),r.displacementMap&&(e.displacementMap.value=r.displacementMap,n(r.displacementMap,e.displacementMapTransform),e.displacementScale.value=r.displacementScale,e.displacementBias.value=r.displacementBias),r.emissiveMap&&(e.emissiveMap.value=r.emissiveMap,n(r.emissiveMap,e.emissiveMapTransform)),r.specularMap&&(e.specularMap.value=r.specularMap,n(r.specularMap,e.specularMapTransform)),r.alphaTest>0&&(e.alphaTest.value=r.alphaTest);let i=t.get(r),a=i.envMap,o=i.envMapRotation;a&&(e.envMap.value=a,e.envMapRotation.value.setFromMatrix4(Gu.makeRotationFromEuler(o)).transpose(),a.isCubeTexture&&a.isRenderTargetTexture===!1&&e.envMapRotation.value.premultiply(Ku),e.reflectivity.value=r.reflectivity,e.ior.value=r.ior,e.refractionRatio.value=r.refractionRatio),r.lightMap&&(e.lightMap.value=r.lightMap,e.lightMapIntensity.value=r.lightMapIntensity,n(r.lightMap,e.lightMapTransform)),r.aoMap&&(e.aoMap.value=r.aoMap,e.aoMapIntensity.value=r.aoMapIntensity,n(r.aoMap,e.aoMapTransform))}function o(e,t){e.diffuse.value.copy(t.color),e.opacity.value=t.opacity,t.map&&(e.map.value=t.map,n(t.map,e.mapTransform))}function s(e,t){e.dashSize.value=t.dashSize,e.totalSize.value=t.dashSize+t.gapSize,e.scale.value=t.scale}function c(e,t,r,i){e.diffuse.value.copy(t.color),e.opacity.value=t.opacity,e.size.value=t.size*r,e.scale.value=i*.5,t.map&&(e.map.value=t.map,n(t.map,e.uvTransform)),t.alphaMap&&(e.alphaMap.value=t.alphaMap,n(t.alphaMap,e.alphaMapTransform)),t.alphaTest>0&&(e.alphaTest.value=t.alphaTest)}function l(e,t){e.diffuse.value.copy(t.color),e.opacity.value=t.opacity,e.rotation.value=t.rotation,t.map&&(e.map.value=t.map,n(t.map,e.mapTransform)),t.alphaMap&&(e.alphaMap.value=t.alphaMap,n(t.alphaMap,e.alphaMapTransform)),t.alphaTest>0&&(e.alphaTest.value=t.alphaTest)}function u(e,t){e.specular.value.copy(t.specular),e.shininess.value=Math.max(t.shininess,1e-4)}function d(e,t){t.gradientMap&&(e.gradientMap.value=t.gradientMap)}function f(e,t){e.metalness.value=t.metalness,t.metalnessMap&&(e.metalnessMap.value=t.metalnessMap,n(t.metalnessMap,e.metalnessMapTransform)),e.roughness.value=t.roughness,t.roughnessMap&&(e.roughnessMap.value=t.roughnessMap,n(t.roughnessMap,e.roughnessMapTransform)),t.envMap&&(e.envMapIntensity.value=t.envMapIntensity)}function p(e,t,r){e.ior.value=t.ior,t.diffuseRoughness>0&&(e.diffuseRoughness.value=t.diffuseRoughness,t.diffuseRoughnessMap&&(e.diffuseRoughnessMap.value=t.diffuseRoughnessMap,n(t.diffuseRoughnessMap,e.diffuseRoughnessMapTransform))),t.sheen>0&&(e.sheenColor.value.copy(t.sheenColor).multiplyScalar(t.sheen),e.sheenRoughness.value=t.sheenRoughness,t.sheenColorMap&&(e.sheenColorMap.value=t.sheenColorMap,n(t.sheenColorMap,e.sheenColorMapTransform)),t.sheenRoughnessMap&&(e.sheenRoughnessMap.value=t.sheenRoughnessMap,n(t.sheenRoughnessMap,e.sheenRoughnessMapTransform))),t.clearcoat>0&&(e.clearcoat.value=t.clearcoat,e.clearcoatRoughness.value=t.clearcoatRoughness,t.clearcoatMap&&(e.clearcoatMap.value=t.clearcoatMap,n(t.clearcoatMap,e.clearcoatMapTransform)),t.clearcoatRoughnessMap&&(e.clearcoatRoughnessMap.value=t.clearcoatRoughnessMap,n(t.clearcoatRoughnessMap,e.clearcoatRoughnessMapTransform)),t.clearcoatNormalMap&&(e.clearcoatNormalMap.value=t.clearcoatNormalMap,n(t.clearcoatNormalMap,e.clearcoatNormalMapTransform),e.clearcoatNormalScale.value.copy(t.clearcoatNormalScale),t.side===1&&e.clearcoatNormalScale.value.negate())),t.dispersion>0&&(e.dispersion.value=t.dispersion),t.retroreflectivity>0&&(e.retroreflectivity.value=t.retroreflectivity),t.iridescence>0&&(e.iridescence.value=t.iridescence,e.iridescenceIOR.value=t.iridescenceIOR,e.iridescenceThicknessMinimum.value=t.iridescenceThicknessMinimum,e.iridescenceThicknessMaximum.value=t.iridescenceThicknessMaximum,t.iridescenceMap&&(e.iridescenceMap.value=t.iridescenceMap,n(t.iridescenceMap,e.iridescenceMapTransform)),t.iridescenceThicknessMap&&(e.iridescenceThicknessMap.value=t.iridescenceThicknessMap,n(t.iridescenceThicknessMap,e.iridescenceThicknessMapTransform))),t.transmission>0&&(e.transmission.value=t.transmission,e.transmissionSamplerMap.value=r.texture,e.transmissionSamplerSize.value.set(r.width,r.height),t.transmissionMap&&(e.transmissionMap.value=t.transmissionMap,n(t.transmissionMap,e.transmissionMapTransform)),e.thickness.value=t.thickness,t.thicknessMap&&(e.thicknessMap.value=t.thicknessMap,n(t.thicknessMap,e.thicknessMapTransform)),e.attenuationDistance.value=t.attenuationDistance,e.attenuationColor.value.copy(t.attenuationColor)),t.anisotropy>0&&(e.anisotropyVector.value.set(t.anisotropy*Math.cos(t.anisotropyRotation),t.anisotropy*Math.sin(t.anisotropyRotation)),t.anisotropyMap&&(e.anisotropyMap.value=t.anisotropyMap,n(t.anisotropyMap,e.anisotropyMapTransform))),e.specularIntensity.value=t.specularIntensity,e.specularColor.value.copy(t.specularColor),t.specularColorMap&&(e.specularColorMap.value=t.specularColorMap,n(t.specularColorMap,e.specularColorMapTransform)),t.specularIntensityMap&&(e.specularIntensityMap.value=t.specularIntensityMap,n(t.specularIntensityMap,e.specularIntensityMapTransform))}function m(e,t){t.matcap&&(e.matcap.value=t.matcap)}function h(e,n){let r=t.get(n).light;e.referencePosition.value.setFromMatrixPosition(r.matrixWorld),e.nearDistance.value=r.shadow.camera.near,e.farDistance.value=r.shadow.camera.far}return{refreshFogUniforms:r,refreshMaterialUniforms:i}}function Ju(e,t,n,r){let i={},a={};function o(e,t){let n=t.program;r.uniformBlockBinding(e,n,i[e.id])}function s(e,n){let o=i[e.id];o===void 0&&(m(e),o=c(e),i[e.id]=o,e.addEventListener(`dispose`,g));let s=n.program;r.updateUBOMapping(e,s);let u=t.render.frame;a[e.id]!==u&&(l(e),a[e.id]=u)}function c(t){let n=e.createBuffer(),r=t.__size,i=t.usage;return e.bindBuffer(e.UNIFORM_BUFFER,n),e.bufferData(e.UNIFORM_BUFFER,r,i),e.bindBuffer(e.UNIFORM_BUFFER,null),n}function l(t){let n=i[t.id],r=t.uniforms,a=t.__cache;e.bindBuffer(e.UNIFORM_BUFFER,n);for(let e=0,t=r.length;e<t;e++){let t=r[e];if(Array.isArray(t))for(let n=0,r=t.length;n<r;n++)u(t[n],e,n,a);else u(t,e,0,a)}e.bindBuffer(e.UNIFORM_BUFFER,null)}function u(t,n,r,i){if(f(t,n,r,i)===!0){let n=t.__offset,r=t.value;if(Array.isArray(r)){let e=0;for(let n=0;n<r.length;n++){let i=r[n],a=h(i,!0);d(i,t.__data,e),e+=a.storage/Float32Array.BYTES_PER_ELEMENT}}else d(r,t.__data,0);e.bufferSubData(e.UNIFORM_BUFFER,n,t.__data)}}function d(e,t,n){typeof e==`number`||typeof e==`boolean`?t[n]=e:e.isMatrix3?(t[n]=e.elements[0],t[n+1]=e.elements[1],t[n+2]=e.elements[2],t[n+3]=0,t[n+4]=e.elements[3],t[n+5]=e.elements[4],t[n+6]=e.elements[5],t[n+7]=0,t[n+8]=e.elements[6],t[n+9]=e.elements[7],t[n+10]=e.elements[8],t[n+11]=0):ArrayBuffer.isView(e)?t.set(e.subarray(0,t.length-n),n):e.toArray(t,n)}function f(e,t,n,r){let i=e.value,a=t+`_`+n;if(Array.isArray(i)){r[a]===void 0&&(r[a]=[]);let e=r[a],t=!1;for(let n=0;n<i.length;n++)p(i[n],e,n)===!0&&(t=!0);return t}return p(i,r,a)}function p(e,t,n){if(t[n]===void 0)return t[n]=typeof e==`number`||typeof e==`boolean`?e:ArrayBuffer.isView(e)?e.slice():e.clone(),!0;{let r=t[n];if(typeof e==`number`||typeof e==`boolean`){if(r!==e)return t[n]=e,!0}else if(ArrayBuffer.isView(e))return!0;else if(r.equals(e)===!1)return r.copy(e),!0}return!1}function m(e){let t=e.uniforms,n=0;for(let e=0,r=t.length;e<r;e++){let r=Array.isArray(t[e])?t[e]:[t[e]];for(let i=0,a=r.length;i<a;i++){let a=r[i],o=Array.isArray(a.value)?a.value:[a.value],s=Array.isArray(t[e])||Array.isArray(a.value),c=n;for(let e=0,t=o.length;e<t;e++){let t=h(o[e],s),r=n%16,i=r%t.boundary,a=r+i;n+=i,a!==0&&16-a<t.storage&&(n+=16-a),e===0&&(c=n),n+=t.storage}a.__data=new(a.type===`int`?Int32Array:a.type===`uint`?Uint32Array:Float32Array)((n-c)/Float32Array.BYTES_PER_ELEMENT),a.__offset=c}}let r=n%16;return r>0&&(n+=16-r),e.__size=n,e.__cache={},this}function h(e,t){let n={boundary:0,storage:0};return typeof e==`number`||typeof e==`boolean`?(n.boundary=4,n.storage=4):e.isVector2?(n.boundary=8,n.storage=8):e.isVector3||e.isColor?(n.boundary=16,n.storage=12):e.isVector4?(n.boundary=16,n.storage=16):e.isMatrix3?(n.boundary=16,n.storage=48):e.isMatrix4?(n.boundary=16,n.storage=64):e.isTexture?R(`WebGLRenderer: Texture samplers can not be part of an uniforms group.`):ArrayBuffer.isView(e)?(n.boundary=16,n.storage=e.byteLength):R(`WebGLRenderer: Unsupported uniform value type.`,e),t===!0&&(n.boundary=16,n.storage=Math.ceil(n.storage/16)*16),n}function g(t){let n=t.target;n.removeEventListener(`dispose`,g),e.deleteBuffer(i[n.id]),delete i[n.id],delete a[n.id]}function _(){for(let t in i)e.deleteBuffer(i[t]);i={},a={}}return{bind:o,update:s,dispose:_}}var Yu=new Uint16Array([12469,15057,12620,14925,13266,14620,13807,14376,14323,13990,14545,13625,14713,13328,14840,12882,14931,12528,14996,12233,15039,11829,15066,11525,15080,11295,15085,10976,15082,10705,15073,10495,13880,14564,13898,14542,13977,14430,14158,14124,14393,13732,14556,13410,14702,12996,14814,12596,14891,12291,14937,11834,14957,11489,14958,11194,14943,10803,14921,10506,14893,10278,14858,9960,14484,14039,14487,14025,14499,13941,14524,13740,14574,13468,14654,13106,14743,12678,14818,12344,14867,11893,14889,11509,14893,11180,14881,10751,14852,10428,14812,10128,14765,9754,14712,9466,14764,13480,14764,13475,14766,13440,14766,13347,14769,13070,14786,12713,14816,12387,14844,11957,14860,11549,14868,11215,14855,10751,14825,10403,14782,10044,14729,9651,14666,9352,14599,9029,14967,12835,14966,12831,14963,12804,14954,12723,14936,12564,14917,12347,14900,11958,14886,11569,14878,11247,14859,10765,14828,10401,14784,10011,14727,9600,14660,9289,14586,8893,14508,8533,15111,12234,15110,12234,15104,12216,15092,12156,15067,12010,15028,11776,14981,11500,14942,11205,14902,10752,14861,10393,14812,9991,14752,9570,14682,9252,14603,8808,14519,8445,14431,8145,15209,11449,15208,11451,15202,11451,15190,11438,15163,11384,15117,11274,15055,10979,14994,10648,14932,10343,14871,9936,14803,9532,14729,9218,14645,8742,14556,8381,14461,8020,14365,7603,15273,10603,15272,10607,15267,10619,15256,10631,15231,10614,15182,10535,15118,10389,15042,10167,14963,9787,14883,9447,14800,9115,14710,8665,14615,8318,14514,7911,14411,7507,14279,7198,15314,9675,15313,9683,15309,9712,15298,9759,15277,9797,15229,9773,15166,9668,15084,9487,14995,9274,14898,8910,14800,8539,14697,8234,14590,7790,14479,7409,14367,7067,14178,6621,15337,8619,15337,8631,15333,8677,15325,8769,15305,8871,15264,8940,15202,8909,15119,8775,15022,8565,14916,8328,14804,8009,14688,7614,14569,7287,14448,6888,14321,6483,14088,6171,15350,7402,15350,7419,15347,7480,15340,7613,15322,7804,15287,7973,15229,8057,15148,8012,15046,7846,14933,7611,14810,7357,14682,7069,14552,6656,14421,6316,14251,5948,14007,5528,15356,5942,15356,5977,15353,6119,15348,6294,15332,6551,15302,6824,15249,7044,15171,7122,15070,7050,14949,6861,14818,6611,14679,6349,14538,6067,14398,5651,14189,5311,13935,4958,15359,4123,15359,4153,15356,4296,15353,4646,15338,5160,15311,5508,15263,5829,15188,6042,15088,6094,14966,6001,14826,5796,14678,5543,14527,5287,14377,4985,14133,4586,13869,4257,15360,1563,15360,1642,15358,2076,15354,2636,15341,3350,15317,4019,15273,4429,15203,4732,15105,4911,14981,4932,14836,4818,14679,4621,14517,4386,14359,4156,14083,3795,13808,3437,15360,122,15360,137,15358,285,15355,636,15344,1274,15322,2177,15281,2765,15215,3223,15120,3451,14995,3569,14846,3567,14681,3466,14511,3305,14344,3121,14037,2800,13753,2467,15360,0,15360,1,15359,21,15355,89,15346,253,15325,479,15287,796,15225,1148,15133,1492,15008,1749,14856,1882,14685,1886,14506,1783,14324,1608,13996,1398,13702,1183]),Xu=null;function Zu(){return Xu===null&&(Xu=new Ci(Yu,16,16,k,g),Xu.name=`DFG_LUT`,Xu.minFilter=o,Xu.magFilter=o,Xu.wrapS=t,Xu.wrapT=t,Xu.generateMipmaps=!1,Xu.needsUpdate=!0),Xu}var Qu=class{constructor(e={}){let{canvas:t=Ye(),context:n=null,depth:r=!0,stencil:i=!1,alpha:a=!1,antialias:o=!1,premultipliedAlpha:s=!0,preserveDrawingBuffer:u=!1,powerPreference:d=`default`,failIfMajorPerformanceCaveat:p=!1,reversedDepthBuffer:h=!1,outputBufferType:b=l}=e;this.isWebGLRenderer=!0;let x;if(n!==null){if(typeof WebGLRenderingContext<`u`&&n instanceof WebGLRenderingContext)throw Error(`THREE.WebGLRenderer: WebGL 1 is not supported since r163.`);x=n.getContextAttributes().alpha}else x=a;let S=b,C=new Set([ee,A,O]),w=new Set([l,m,f,y,_,v]),T=new Uint32Array(4),E=new Int32Array(4),D={textures:[],min:[],max:[],resolution:[]},k=null,j=null,te=[],M=[],ne=null;this.domElement=t,this.debug={checkShaderErrors:!0,diagnostics:{keywords:!1},onShaderError:null},this.autoClear=!0,this.autoClearColor=!0,this.autoClearDepth=!0,this.autoClearStencil=!0,this.sortObjects=!0,this.clippingPlanes=[],this.localClippingEnabled=!1,this.toneMapping=0,this.toneMappingExposure=1,this.transmissionResolutionScale=1;let N=this,re=!1,ie=null,ae=null,oe=null,se=null;this._outputColorSpace=ze;let ce=0,le=0,P=null,ue=-1,de=null,fe=new Yt,pe=new Yt,me=null,he=new W(0),ge=0,_e=t.width,ve=t.height,ye=1,be=null,xe=null,Se=new Yt(0,0,_e,ve),Ce=new Yt(0,0,_e,ve),we=!1,Te=new Ii,Ee=new Ri,De=!1,Oe=!1,ke=new en,Ae=new V,je=new Yt,Me={background:null,fog:null,environment:null,overrideMaterial:null,isScene:!0},Ne=!1;function Pe(){return P===null?ye:1}let F=n;function Fe(e,n){return t.getContext(e,n)}let Ie,Le,I,Re,L,Be,Ve,He,Ue,We,Ke,qe,Je,Xe,Qe,$e,tt,nt,rt,it,at,ot,st;try{let e={alpha:!0,depth:r,stencil:i,antialias:o,premultipliedAlpha:s,preserveDrawingBuffer:u,powerPreference:d,failIfMajorPerformanceCaveat:p};if(`setAttribute`in t&&t.setAttribute(`data-engine`,`three.js r187`),t.addEventListener(`webglcontextlost`,ut,!1),t.addEventListener(`webglcontextrestored`,dt,!1),t.addEventListener(`webglcontextcreationerror`,ft,!1),F===null){let t=`webgl2`;if(F=Fe(t,e),F===null)throw Fe(t)?Error(`THREE.WebGLRenderer: Error creating WebGL context with your selected attributes.`):Error(`THREE.WebGLRenderer: Error creating WebGL context.`)}ct()}catch(e){throw t.removeEventListener(`webglcontextlost`,ut,!1),t.removeEventListener(`webglcontextrestored`,dt,!1),t.removeEventListener(`webglcontextcreationerror`,ft,!1),z(`WebGLRenderer: `+e.message),e}function ct(){Ie=new vc(F),Ie.init(),at=new Bu(F,Ie),Le=new Qs(F,Ie,e,at),I=new Ru(F,Ie),Le.reversedDepthBuffer&&h&&I.buffers.depth.setReversed(!0),ae=F.createFramebuffer(),oe=F.createFramebuffer(),se=F.createFramebuffer(),Re=new xc(F),L=new vu,Be=new zu(F,Ie,I,L,Le,at,Re),Ve=new _c(N),He=new Us(F),ot=new Xs(F,He),Ue=new yc(F,He,Re,ot),We=new Cc(F,Ue,He,ot,Re),nt=new Sc(F,Le,Be),Qe=new $s(L),Ke=new _u(N,Ve,Ie,Le,ot,Qe),qe=new qu(N,L),Je=new Su,Xe=new ku(Ie),tt=new Ys(N,Ve,I,We,x,s),$e=new Lu(N,We,Le),st=new Ju(F,Re,Le,I),rt=new Zs(F,Ie,Re),it=new bc(F,Ie,Re),Re.programs=Ke.programs,N.capabilities=Le,N.extensions=Ie,N.properties=L,N.renderLists=Je,N.shadowMap=$e,N.state=I,N.info=Re}S!==1009&&(ne=new Tc(S,t.width,t.height,o,r,i));let lt=new Wu(N,F);this.xr=lt,this.getContext=function(){return F},this.getContextAttributes=function(){return F.getContextAttributes()},this.forceContextLoss=function(){let e=Ie.get(`WEBGL_lose_context`);e&&e.loseContext()},this.forceContextRestore=function(){let e=Ie.get(`WEBGL_lose_context`);e&&e.restoreContext()},this.getPixelRatio=function(){return ye},this.setPixelRatio=function(e){e!==void 0&&(ye=e,this.setSize(_e,ve,!1))},this.getSize=function(e){return e.set(_e,ve)},this.setSize=function(e,n,r=!0){lt.isPresenting?R(`WebGLRenderer: Can't change size while VR device is presenting.`):(_e=e,ve=n,t.width=Math.floor(e*ye),t.height=Math.floor(n*ye),r===!0&&(t.style.width=e+`px`,t.style.height=n+`px`),ne!==null&&ne.setSize(t.width,t.height),this.setViewport(0,0,e,n))},this.getDrawingBufferSize=function(e){return e.set(_e*ye,ve*ye).floor()},this.setDrawingBufferSize=function(e,n,r){_e=e,ve=n,ye=r,t.width=Math.floor(e*r),t.height=Math.floor(n*r),this.setViewport(0,0,e,n)},this.setEffects=function(e){if(S===1009)z(`WebGLRenderer: setEffects() requires outputBufferType set to HalfFloatType or FloatType.`);else{if(e){for(let t=0;t<e.length;t++)if(e[t].isOutputPass===!0){R(`WebGLRenderer: OutputPass is not needed in setEffects(). Tone mapping and color space conversion are applied automatically.`);break}}ne.setEffects(e||[])}},this.getCurrentViewport=function(e){return e.copy(fe)},this.getViewport=function(e){return e.copy(Se)},this.setViewport=function(e,t,n,r){e.isVector4?Se.set(e.x,e.y,e.z,e.w):Se.set(e,t,n,r),I.viewport(fe.copy(Se).multiplyScalar(Pe()).round())},this.getScissor=function(e){return e.copy(Ce)},this.setScissor=function(e,t,n,r){e.isVector4?Ce.set(e.x,e.y,e.z,e.w):Ce.set(e,t,n,r),I.scissor(pe.copy(Ce).multiplyScalar(Pe()).round())},this.getScissorTest=function(){return we},this.setScissorTest=function(e){I.setScissorTest(we=e)},this.setOpaqueSort=function(e){be=e},this.setTransparentSort=function(e){xe=e},this.getClearColor=function(e){return e.copy(tt.getClearColor())},this.setClearColor=function(){tt.setClearColor(...arguments)},this.getClearAlpha=function(){return tt.getClearAlpha()},this.setClearAlpha=function(){tt.setClearAlpha(...arguments)},this.clear=function(e=!0,t=!0,n=!0){let r=0;if(e){let e=!1;if(P!==null){let t=P.texture.format;e=C.has(t)}if(e){let e=P.texture.type,t=w.has(e),n=tt.getClearColor(),r=tt.getClearAlpha(),i=n.r,a=n.g,o=n.b;t?(T[0]=i,T[1]=a,T[2]=o,T[3]=r,F.clearBufferuiv(F.COLOR,0,T)):(E[0]=i,E[1]=a,E[2]=o,E[3]=r,F.clearBufferiv(F.COLOR,0,E))}else r|=F.COLOR_BUFFER_BIT}t&&(r|=F.DEPTH_BUFFER_BIT,this.state.buffers.depth.setMask(!0)),n&&(r|=F.STENCIL_BUFFER_BIT,this.state.buffers.stencil.setMask(0xffffffff)),r!==0&&F.clear(r)},this.clearColor=function(){this.clear(!0,!1,!1)},this.clearDepth=function(){this.clear(!1,!0,!1)},this.clearStencil=function(){this.clear(!1,!1,!0)},this.setNodesHandler=function(e){e.setRenderer(this),ie=e},this.dispose=function(){t.removeEventListener(`webglcontextlost`,ut,!1),t.removeEventListener(`webglcontextrestored`,dt,!1),t.removeEventListener(`webglcontextcreationerror`,ft,!1),tt.dispose(),Je.dispose(),Xe.dispose(),Be.dispose(),L.dispose(),Ve.dispose(),We.dispose(),Ue.dispose(),ot.dispose(),st.dispose(),Ke.dispose(),lt.dispose(),lt.removeEventListener(`sessionstart`,yt),lt.removeEventListener(`sessionend`,bt),xt.stop()};function ut(e){e.preventDefault(),Ze(`WebGLRenderer: Context Lost.`),re=!0}function dt(){Ze(`WebGLRenderer: Context Restored.`),re=!1;let e=Re.autoReset,t=$e.enabled,n=$e.autoUpdate,r=$e.needsUpdate,i=$e.type;ct(),Re.autoReset=e,$e.enabled=t,$e.autoUpdate=n,$e.needsUpdate=r,$e.type=i}function ft(e){z(`WebGLRenderer: A WebGL context could not be created. Reason: `,e.statusMessage)}function pt(e){let t=e.target;t.removeEventListener(`dispose`,pt),mt(t)}function mt(e){ht(e),L.remove(e)}function ht(e){let t=L.get(e).programs;t!==void 0&&(t.forEach(function(e){Ke.releaseProgram(e)}),e.isShaderMaterial&&Ke.releaseShaderCache(e))}this.renderBufferDirect=function(e,t,n,r,i,a){t===null&&(t=Me);let o=i.isMesh&&i.matrixWorld.determinantAffine()<0,s=jt(e,t,n,r,i);I.setMaterial(r,o);let c=n.index,l=1;if(r.wireframe===!0){if(c=Ue.getWireframeAttribute(n),c===void 0)return;l=2}let u=n.drawRange,d=n.attributes.position,f=u.start*l,p=(u.start+u.count)*l;a!==null&&(f=Math.max(f,a.start*l),p=Math.min(p,(a.start+a.count)*l)),c===null?d!=null&&(f=Math.max(f,0),p=Math.min(p,d.count)):(f=Math.max(f,0),p=Math.min(p,c.count));let m=p-f;if(m<0||m===1/0)return;ot.setup(i,r,s,n,c);let h,g=rt;if(c!==null&&(h=He.get(c),g=it,g.setIndex(h)),i.isMesh)r.wireframe===!0?(I.setLineWidth(r.wireframeLinewidth*Pe()),g.setMode(F.LINES)):g.setMode(F.TRIANGLES);else if(i.isLine){let e=r.linewidth;e===void 0&&(e=1),I.setLineWidth(e*Pe()),i.isLineSegments?g.setMode(F.LINES):i.isLineLoop?g.setMode(F.LINE_LOOP):g.setMode(F.LINE_STRIP)}else i.isPoints?g.setMode(F.POINTS):i.isSprite&&g.setMode(F.TRIANGLES);if(i.isBatchedMesh){if(Ie.get(`WEBGL_multi_draw`))g.renderMultiDraw(i._multiDrawStarts,i._multiDrawCounts,i._multiDrawCount);else{let e=i._multiDrawStarts,t=i._multiDrawCounts,n=i._multiDrawCount,a=c?He.get(c).bytesPerElement:1,o=L.get(r).currentProgram.getUniforms();for(let r=0;r<n;r++)o.setValue(F,`_gl_DrawID`,r),g.render(e[r]/a,t[r])}}else if(i.isInstancedMesh)g.renderInstances(f,m,i.count);else if(n.isInstancedBufferGeometry){let e=n._maxInstanceCount===void 0?1/0:n._maxInstanceCount,t=Math.min(n.instanceCount,e);g.renderInstances(f,m,t)}else g.render(f,m)};function gt(e,t,n,r){ie!==null&&e.isNodeMaterial&&ie.setObject(r,e),De===!0&&Qe.setState(e,n,!1),e.transparent===!0&&e.side===2&&e.forceSinglePass===!1?(e.side=1,e.needsUpdate=!0,Ot(e,t,r),e.side=0,e.needsUpdate=!0,Ot(e,t,r),e.side=2):Ot(e,t,r)}this.compile=function(e,t,n=null){n===null&&(n=e),ie!==null&&ie.renderStart(e,t,n),j=Xe.get(n),j.init(t),M.push(j),n.traverseVisible(function(e){e.isLight&&e.layers.test(t.layers)&&(j.pushLight(e),e.castShadow&&j.pushShadow(e))}),e!==n&&e.traverseVisible(function(e){e.isLight&&e.layers.test(t.layers)&&(j.pushLight(e),e.castShadow&&j.pushShadow(e))}),j.setupLights(),ie!==null&&ie.updateLights(j.state.lightsArray),Oe=this.localClippingEnabled,De=Qe.init(this.clippingPlanes,Oe),De===!0&&Qe.setGlobalState(this.clippingPlanes,t),ie!==null&&$e.render(j.state.shadowsArray,n,t);let r=new Set;return e.traverse(function(e){if(!(e.isMesh||e.isPoints||e.isLine||e.isSprite))return;let i=e.material;if(i){if(Array.isArray(i))for(let a=0;a<i.length;a++){let o=i[a];gt(o,n,t,e),r.add(o)}else gt(i,n,t,e),r.add(i)}}),j=M.pop(),ie!==null&&ie.renderEnd(),r},this.compileAsync=function(e,t,n=null){let r=this.compile(e,t,n);return new Promise(t=>{function n(){r.forEach(function(e){let t=L.get(e).currentProgram;(t===void 0||t.isReady())&&r.delete(e)}),r.size===0?t(e):setTimeout(n,10)}Ie.get(`KHR_parallel_shader_compile`)===null?setTimeout(n,10):n()})};let _t=null;function vt(e){_t&&_t(e)}function yt(){xt.stop()}function bt(){xt.start()}let xt=new Hs;xt.setAnimationLoop(vt),typeof self<`u`&&xt.setContext(self),this.setAnimationLoop=function(e){_t=e,lt.setAnimationLoop(e),e===null?xt.stop():xt.start()},lt.addEventListener(`sessionstart`,yt),lt.addEventListener(`sessionend`,bt),this.render=function(e,t){if(t!==void 0&&t.isCamera!==!0){z(`WebGLRenderer.render: camera is not an instance of THREE.Camera.`);return}if(re===!0)return;ie!==null&&ie.renderStart(e,t);let n=lt.enabled===!0&&lt.isPresenting===!0,r=ne!==null&&(P===null||n)&&ne.begin(N,P);if(e.matrixWorldAutoUpdate===!0&&e.updateMatrixWorld(),t.parent===null&&t.matrixWorldAutoUpdate===!0&&t.updateMatrixWorld(),lt.enabled===!0&&lt.isPresenting===!0&&(ne===null||ne.isCompositing()===!1)&&(lt.cameraAutoUpdate===!0&&lt.updateCamera(t),t=lt.getCamera()),e.isScene===!0&&e.onBeforeRender(N,e,t,P),j=Xe.get(e,M.length),j.init(t),j.state.textureUnits=Be.getTextureUnits(),M.push(j),ke.multiplyMatrices(t.projectionMatrix,t.matrixWorldInverse),t.isArrayCamera?Ee.setFromArrayCamera(t):Te.setFromProjectionMatrix(ke,Ge,t.reversedDepth),Oe=this.localClippingEnabled,De=Qe.init(this.clippingPlanes,Oe),k=Je.get(e,te.length),k.init(),te.push(k),this.info.render.frame++,lt.enabled===!0&&lt.isPresenting===!0){let e=N.xr.getDepthSensingMesh();e!==null&&St(e,t,-1/0,N.sortObjects)}St(e,t,0,N.sortObjects),k.finish(),ie!==null&&ie.updateLights(j.state.lightsArray),N.sortObjects===!0&&k.sort(be,xe),Ne=lt.enabled===!1||lt.isPresenting===!1||lt.hasDepthSensing()===!1,Ne&&tt.addToRenderList(k,e),this.info.autoReset===!0&&this.info.reset(),De===!0&&Qe.beginShadows();let i=j.state.shadowsArray;if($e.render(i,e,t),De===!0&&Qe.endShadows(),(r&&ne.hasRenderPass())===!1){let n=k.opaque,r=k.transmissive;if(j.setupLights(),t.isArrayCamera){let i=t.cameras;if(r.length>0)for(let t=0,a=i.length;t<a;t++)wt(n,r,e,i[t]);Ne&&tt.render(e);for(let t=0,n=i.length;t<n;t++){let n=i[t];Ct(k,e,n,n.viewport)}}else r.length>0&&wt(n,r,e,t),Ne&&tt.render(e),Ct(k,e,t)}P!==null&&le===0&&(Be.updateMultisampleRenderTarget(P),Be.updateRenderTargetMipmap(P)),r&&ne.end(N),e.isScene===!0&&e.onAfterRender(N,e,t),ot.resetDefaultState(),ue=-1,de=null,M.pop(),M.length>0?(j=M[M.length-1],Be.setTextureUnits(j.state.textureUnits),De===!0&&Qe.setGlobalState(N.clippingPlanes,j.state.camera)):j=null,te.pop(),k=te.length>0?te[te.length-1]:null,ie!==null&&ie.renderEnd()};function St(e,t,n,r){if(e.visible===!1)return;if(e.layers.test(t.layers)){if(e.isGroup)n=e.renderOrder;else if(e.isLOD)e.autoUpdate===!0&&e.update(t);else if(e.isLight)j.pushLight(e),e.castShadow&&j.pushShadow(e);else if(e.isSprite){let i=t.isArrayCamera?Ee:Te;if(!e.frustumCulled||e.intersectsFrustum(i)){r&&je.setFromMatrixPosition(e.matrixWorld).applyMatrix4(ke);let i=We.update(e),a=e.material;a.visible&&k.push(e,i,a,n,je.z,null,t)}}else if(e.isMesh||e.isLine||e.isPoints){let i=t.isArrayCamera?Ee:Te;if(!e.frustumCulled||e.intersectsFrustum(i)){let i=We.update(e),a=e.material;if(r&&(e.boundingSphere===void 0?(i.boundingSphere===null&&i.computeBoundingSphere(),je.copy(i.boundingSphere.center)):(e.boundingSphere===null&&e.computeBoundingSphere(),je.copy(e.boundingSphere.center)),je.applyMatrix4(e.matrixWorld).applyMatrix4(ke)),Array.isArray(a)){let r=i.groups;for(let o=0,s=r.length;o<s;o++){let s=r[o],c=a[s.materialIndex];c&&c.visible&&k.push(e,i,c,n,je.z,s,t)}}else a.visible&&k.push(e,i,a,n,je.z,null,t)}}}let i=e.children;for(let e=0,a=i.length;e<a;e++)St(i[e],t,n,r)}function Ct(e,t,n,r){let{opaque:i,transmissive:a,transparent:o}=e;j.setupLightsView(n),De===!0&&Qe.setGlobalState(N.clippingPlanes,n),r&&I.viewport(fe.copy(r)),i.length>0&&Tt(i,t,n),a.length>0&&Tt(a,t,n),o.length>0&&Tt(o,t,n),I.buffers.depth.setTest(!0),I.buffers.depth.setMask(!0),I.buffers.color.setMask(!0),I.setPolygonOffset(!1)}function wt(e,t,n,r){if((n.isScene===!0?n.overrideMaterial:null)!==null)return;if(j.state.transmissionRenderTarget[r.id]===void 0){let e=Ie.has(`EXT_color_buffer_half_float`)||Ie.has(`EXT_color_buffer_float`);j.state.transmissionRenderTarget[r.id]=new Zt(1,1,{generateMipmaps:!0,type:e?g:l,minFilter:c,samples:Math.max(4,Le.samples),stencilBuffer:i,resolveDepthBuffer:!1,resolveStencilBuffer:!1,storeMultisampledDepthBuffer:!1,storeMultisampledStencilBuffer:!1,colorSpace:Rt.workingColorSpace})}let a=j.state.transmissionRenderTarget[r.id],o=r.viewport||fe;a.setSize(o.z*N.transmissionResolutionScale,o.w*N.transmissionResolutionScale);let s=N.getRenderTarget(),u=N.getActiveCubeFace(),d=N.getActiveMipmapLevel();N.setRenderTarget(a),N.getClearColor(he),ge=N.getClearAlpha(),ge<1&&N.setClearColor(0xffffff,.5),N.clear(),Ne&&tt.render(n);let f=N.toneMapping;N.toneMapping=0;let p=r.viewport;if(r.viewport!==void 0&&(r.viewport=void 0),j.setupLightsView(r),De===!0&&Qe.setGlobalState(N.clippingPlanes,r),Tt(e,n,r),Be.updateMultisampleRenderTarget(a),Be.updateRenderTargetMipmap(a),Ie.has(`WEBGL_multisampled_render_to_texture`)===!1){let e=!1;for(let i=0,a=t.length;i<a;i++){let{object:a,geometry:o,material:s,group:c}=t[i];if(s.side===2&&a.layers.test(r.layers)){let t=s.side;s.side=1,s.needsUpdate=!0,Et(a,n,r,o,s,c),s.side=t,s.needsUpdate=!0,e=!0}}e===!0&&(Be.updateMultisampleRenderTarget(a),Be.updateRenderTargetMipmap(a))}N.setRenderTarget(s,u,d),N.setClearColor(he,ge),p!==void 0&&(r.viewport=p),N.toneMapping=f}function Tt(e,t,n){let r=t.isScene===!0?t.overrideMaterial:null;for(let i=0,a=e.length;i<a;i++){let a=e[i],{object:o,geometry:s,group:c}=a,l=a.material;l.allowOverride===!0&&r!==null&&(l=r),o.layers.test(n.layers)&&Et(o,t,n,s,l,c)}}function Et(e,t,n,r,i,a){ie!==null&&i.isNodeMaterial&&ie.setObject(e,i),e.onBeforeRender(N,t,n,r,i,a),e.modelViewMatrix.multiplyMatrices(n.matrixWorldInverse,e.matrixWorld),e.normalMatrix.getNormalMatrix(e.modelViewMatrix),i.onBeforeRender(N,t,n,r,e,a),i.transparent===!0&&i.side===2&&i.forceSinglePass===!1?(i.side=1,i.needsUpdate=!0,N.renderBufferDirect(n,t,r,i,e,a),i.side=0,i.needsUpdate=!0,N.renderBufferDirect(n,t,r,i,e,a),i.side=2):N.renderBufferDirect(n,t,r,i,e,a),e.onAfterRender(N,t,n,r,i,a)}function Dt(e){let t=0;for(let n of e)n.texture!==null&&t++;return t}function Ot(e,t,n){t.isScene!==!0&&(t=Me);let r=L.get(e),i=j.state.lights,a=j.state.shadowsArray,o=i.state.version,s=Ke.getParameters(e,i.state,a,t,n,j.state.lightProbeGridArray),c=Ke.getProgramCacheKey(s),l=r.programs;r.environment=e.isMeshStandardMaterial||e.isMeshLambertMaterial||e.isMeshPhongMaterial?t.environment:null,r.fog=t.fog;let u=e.isMeshStandardMaterial||e.isMeshLambertMaterial&&!e.envMap||e.isMeshPhongMaterial&&!e.envMap;r.envMap=Ve.get(e.envMap||r.environment,u),r.envMapRotation=r.environment!==null&&e.envMap===null?t.environmentRotation:e.envMapRotation,l===void 0&&(e.addEventListener(`dispose`,pt),l=new Map,r.programs=l,r.programVariants=new Map);let d=l.get(c);if(d!==void 0){if(r.currentProgram===d&&r.lightsStateVersion===o)return B(e,s),d}else s.uniforms=Ke.getUniforms(e),ie!==null&&e.isNodeMaterial&&ie.build(e,n,s),e.onBeforeCompile(s,N),d=Ke.acquireProgram(s,c),l.set(c,d),r.uniforms=s.uniforms;let f=r.uniforms;return(!e.isShaderMaterial&&!e.isRawShaderMaterial||e.clipping===!0)&&(f.clippingPlanes=Qe.uniform),B(e,s),r.needsLights=Nt(e),r.lightsStateVersion=o,r.needsLights&&(f.ambientLightColor.value=i.state.ambient,f.lightProbe.value=i.state.probe,f.sunLights.value=i.state.sun,f.sunLightShadows.value=i.state.sunShadow,f.directionalLights.value=i.state.directional,f.directionalLightShadows.value=i.state.directionalShadow,f.spotLights.value=i.state.spot,f.spotLightShadows.value=i.state.spotShadow,f.rectAreaLights.value=i.state.rectArea,f.ltc_1.value=i.state.rectAreaLTC1,f.ltc_2.value=i.state.rectAreaLTC2,f.pointLights.value=i.state.point,f.pointLightShadows.value=i.state.pointShadow,f.hemisphereLights.value=i.state.hemi,f.sunShadowMatrix.value=i.state.sunShadowMatrix,f.sunShadowCascade.value=i.state.sunShadowCascade,f.directionalShadowMatrix.value=i.state.directionalShadowMatrix,f.spotLightMatrix.value=i.state.spotLightMatrix,f.spotLightMap.value=i.state.spotLightMap,f.pointShadowMatrix.value=i.state.pointShadowMatrix),r.numLightProbeGrids=Dt(j.state.lightProbeGridArray),r.currentProgram=d,r.uniformsList=null,d}function kt(e,t,n,r,i){let a=L.get(e),o=a.currentProgram.id+`,`+r+`,`+i,s=a.programVariants.get(o);return s===void 0?(s=Ot(e,t,n),a.programVariants.set(o,s)):(a.currentProgram=s,a.uniformsList=null,a.outputColorSpace=r,a.toneMapping=i),s}function At(e){if(e.uniformsList===null){let t=e.currentProgram.getUniforms();e.uniformsList=Pl.seqWithValue(t.seq,e.uniforms)}return e.uniformsList}function B(e,t){let n=L.get(e);n.outputColorSpace=t.outputColorSpace,n.batching=t.batching,n.batchingColor=t.batchingColor,n.instancing=t.instancing,n.instancingColor=t.instancingColor,n.instancingMorph=t.instancingMorph,n.skinning=t.skinning,n.morphTargets=t.morphTargets,n.morphNormals=t.morphNormals,n.morphColors=t.morphColors,n.morphTargetsCount=t.morphTargetsCount,n.numClippingPlanes=t.numClippingPlanes,n.numIntersection=t.numClipIntersection,n.vertexAlphas=t.vertexAlphas,n.vertexTangents=t.vertexTangents,n.toneMapping=t.toneMapping}function jt(e,t,n,r,i){t.isScene!==!0&&(t=Me),Be.resetTextureUnits();let a=t.fog,o=r.isMeshStandardMaterial||r.isMeshLambertMaterial||r.isMeshPhongMaterial?t.environment:null,s=P===null?N.outputColorSpace:P.isXRRenderTarget===!0?P.texture.colorSpace:Rt.workingColorSpace,c=r.isMeshStandardMaterial||r.isMeshLambertMaterial&&!r.envMap||r.isMeshPhongMaterial&&!r.envMap,l=Ve.get(r.envMap||o,c),u=r.vertexColors===!0&&!!n.attributes.color&&n.attributes.color.itemSize===4,d=!!n.attributes.tangent&&(!!r.normalMap||r.anisotropy>0),f=!!n.morphAttributes.position,p=!!n.morphAttributes.normal,m=!!n.morphAttributes.color,h=0;r.toneMapped&&(P===null||P.isXRRenderTarget===!0)&&(h=N.toneMapping);let g=n.morphAttributes.position||n.morphAttributes.normal||n.morphAttributes.color,_=g===void 0?0:g.length,v=L.get(r),y=j.state.lights;if(De===!0&&(Oe===!0||e!==de)){let t=e===de&&r.id===ue;Qe.setState(r,e,t)}let b=!1,x=!1;r.version===v.__version?v.needsLights&&v.lightsStateVersion!==y.state.version||i.isBatchedMesh&&v.batching===!1||!i.isBatchedMesh&&v.batching===!0||i.isBatchedMesh&&v.batchingColor===!0&&i._colorsTexture===null||i.isBatchedMesh&&v.batchingColor===!1&&i._colorsTexture!==null||i.isInstancedMesh&&v.instancing===!1||!i.isInstancedMesh&&v.instancing===!0||i.isSkinnedMesh&&v.skinning===!1||!i.isSkinnedMesh&&v.skinning===!0||i.isInstancedMesh&&v.instancingColor===!0&&i.instanceColor===null||i.isInstancedMesh&&v.instancingColor===!1&&i.instanceColor!==null||i.isInstancedMesh&&v.instancingMorph===!0&&i.morphTexture===null||i.isInstancedMesh&&v.instancingMorph===!1&&i.morphTexture!==null?b=!0:v.envMap===l?r.fog===!0&&v.fog!==a||v.numClippingPlanes!==void 0&&(v.numClippingPlanes!==Qe.numPlanes||v.numIntersection!==Qe.numIntersection)?b=!0:v.vertexAlphas===u&&v.vertexTangents===d&&v.morphTargets===f&&v.morphNormals===p&&v.morphColors===m&&v.morphTargetsCount===_&&v.numLightProbeGrids===Dt(j.state.lightProbeGridArray)?(v.outputColorSpace!==s||v.toneMapping!==h)&&(x=!0):b=!0:b=!0:(b=!0,v.__version=r.version);let S=v.currentProgram;(b===!0||x===!0)&&(S=x===!0?kt(r,t,i,s,h):Ot(r,t,i),ie&&r.isNodeMaterial&&ie.onUpdateProgram(r,S,v));let C=!1,w=!1,T=!1,E=S.getUniforms(),O=v.uniforms;if(I.useProgram(S.program)&&(C=!0,w=!0,T=!0),r.id!==ue&&(ue=r.id,w=!0),C||de!==e){I.buffers.depth.getReversed()&&e.reversedDepth!==!0&&(e._reversedDepth=!0,e.updateProjectionMatrix()),E.setValue(F,`projectionMatrix`,e.projectionMatrix),E.setValue(F,`viewMatrix`,e.matrixWorldInverse);let t=E.map.cameraPosition;t!==void 0&&t.setValue(F,Ae.setFromMatrixPosition(e.matrixWorld)),Le.logarithmicDepthBuffer&&E.setValue(F,`logDepthBufFC`,2/(Math.log(e.far+1)/Math.LN2)),(r.isMeshPhongMaterial||r.isMeshToonMaterial||r.isMeshLambertMaterial||r.isMeshBasicMaterial||r.isMeshStandardMaterial||r.isShaderMaterial)&&E.setValue(F,`isOrthographic`,e.isOrthographicCamera===!0),de!==e&&(de=e,w=!0,T=!0)}if(v.needsLights&&(y.state.sunShadowMap.length>0&&E.setValue(F,`sunShadowMap`,y.state.sunShadowMap,Be),y.state.directionalShadowMap.length>0&&E.setValue(F,`directionalShadowMap`,y.state.directionalShadowMap,Be),y.state.spotShadowMap.length>0&&E.setValue(F,`spotShadowMap`,y.state.spotShadowMap,Be),y.state.pointShadowMap.length>0&&E.setValue(F,`pointShadowMap`,y.state.pointShadowMap,Be)),i.isSkinnedMesh){E.setOptional(F,i,`bindMatrix`),E.setOptional(F,i,`bindMatrixInverse`);let e=i.skeleton;e&&(e.boneTexture===null&&e.computeBoneTexture(),E.setValue(F,`boneTexture`,e.boneTexture,Be))}i.isBatchedMesh&&(E.setOptional(F,i,`batchingTexture`),E.setValue(F,`batchingTexture`,i._matricesTexture,Be),E.setOptional(F,i,`batchingIdTexture`),E.setValue(F,`batchingIdTexture`,i._indirectTexture,Be),E.setOptional(F,i,`batchingColorTexture`),i._colorsTexture!==null&&E.setValue(F,`batchingColorTexture`,i._colorsTexture,Be));let k=n.morphAttributes;if((k.position!==void 0||k.normal!==void 0||k.color!==void 0)&&nt.update(i,n,S),(w||v.receiveShadow!==i.receiveShadow)&&(v.receiveShadow=i.receiveShadow,E.setValue(F,`receiveShadow`,i.receiveShadow)),(r.isMeshStandardMaterial||r.isMeshLambertMaterial||r.isMeshPhongMaterial)&&r.envMap===null&&t.environment!==null&&(O.envMapIntensity.value=t.environmentIntensity),O.dfgLUT!==void 0&&(O.dfgLUT.value=Zu()),w){if(E.setValue(F,`toneMappingExposure`,N.toneMappingExposure),v.needsLights&&Mt(O,T),a&&r.fog===!0&&qe.refreshFogUniforms(O,a),qe.refreshMaterialUniforms(O,r,ye,ve,j.state.transmissionRenderTarget[e.id]),v.needsLights&&v.numLightProbeGrids>0){let e=D,t=0;for(let n of j.state.lightProbeGridArray)n.texture!==null&&(e.textures[t]=n.texture,e.min[t]=n.boundingBox.min,e.max[t]=n.boundingBox.max,e.resolution[t]=n.resolution,t++);for(let n in e)e[n].length=t;O.probesSH.value=e.textures,O.probesMin.value=e.min,O.probesMax.value=e.max,O.probesResolution.value=e.resolution}Pl.upload(F,At(v),O,Be)}if(r.isShaderMaterial&&r.uniformsNeedUpdate===!0&&(Pl.upload(F,At(v),O,Be),r.uniformsNeedUpdate=!1),r.isSpriteMaterial&&E.setValue(F,`center`,i.center),E.setValue(F,`modelViewMatrix`,i.modelViewMatrix),E.setValue(F,`normalMatrix`,i.normalMatrix),E.setValue(F,`modelMatrix`,i.matrixWorld),r.uniformsGroups!==void 0){let e=r.uniformsGroups;for(let t=0,n=e.length;t<n;t++){let n=e[t];st.update(n,S),st.bind(n,S)}}return S}function Mt(e,t){e.ambientLightColor.needsUpdate=t,e.lightProbe.needsUpdate=t,e.sunLights.needsUpdate=t,e.sunLightShadows.needsUpdate=t,e.directionalLights.needsUpdate=t,e.directionalLightShadows.needsUpdate=t,e.pointLights.needsUpdate=t,e.pointLightShadows.needsUpdate=t,e.spotLights.needsUpdate=t,e.spotLightShadows.needsUpdate=t,e.rectAreaLights.needsUpdate=t,e.hemisphereLights.needsUpdate=t}function Nt(e){return e.isMeshLambertMaterial||e.isMeshToonMaterial||e.isMeshPhongMaterial||e.isMeshStandardMaterial||e.isShadowMaterial||e.isShaderMaterial&&e.lights===!0}this.getActiveCubeFace=function(){return ce},this.getActiveMipmapLevel=function(){return le},this.getRenderTarget=function(){return P},this.setRenderTargetTextures=function(e,t,n){let r=L.get(e);r.__autoAllocateDepthBuffer=e.resolveDepthBuffer===!1,r.__autoAllocateDepthBuffer===!1&&(r.__useRenderToTexture=!1),L.get(e.texture).__webglTexture=t,L.get(e.depthTexture).__webglTexture=r.__autoAllocateDepthBuffer?void 0:n,r.__hasExternalTextures=!0},this.setRenderTargetFramebuffer=function(e,t){let n=L.get(e);n.__webglFramebuffer=t,n.__useDefaultFramebuffer=t===void 0},this.setRenderTarget=function(e,t=0,n=0){P=e,ce=t,le=n;let r=null,i=!1,a=!1;if(e){let o=L.get(e);if(o.__useDefaultFramebuffer!==void 0){I.bindFramebuffer(F.FRAMEBUFFER,o.__webglFramebuffer),fe.copy(e.viewport),pe.copy(e.scissor),me=e.scissorTest,I.viewport(fe),I.scissor(pe),I.setScissorTest(me),ue=-1;return}if(o.__webglFramebuffer===void 0)Be.setupRenderTarget(e);else if(o.__hasExternalTextures)Be.rebindTextures(e,L.get(e.texture).__webglTexture,L.get(e.depthTexture).__webglTexture);else if(e.depthBuffer){let t=e.depthTexture;if(o.__boundDepthTexture!==t){if(t!==null&&L.has(t)&&(e.width!==t.image.width||e.height!==t.image.height))throw Error(`THREE.WebGLRenderer: Attached DepthTexture is initialized to the incorrect size.`);Be.setupDepthRenderbuffer(e)}}let s=e.texture;(s.isData3DTexture||s.isDataArrayTexture||s.isCompressedArrayTexture)&&(a=!0);let c=L.get(e).__webglFramebuffer;e.isWebGLCubeRenderTarget?(r=Array.isArray(c[t])?c[t][n]:c[t],i=!0):r=e.samples>0&&Be.useMultisampledRTT(e)===!1?L.get(e).__webglMultisampledFramebuffer:Array.isArray(c)?c[n]:c,fe.copy(e.viewport),pe.copy(e.scissor),me=e.scissorTest}else fe.copy(Se).multiplyScalar(ye).floor(),pe.copy(Ce).multiplyScalar(ye).floor(),me=we;if(n!==0&&(r=ae),I.bindFramebuffer(F.FRAMEBUFFER,r)&&I.drawBuffers(e,r),I.viewport(fe),I.scissor(pe),I.setScissorTest(me),i){let r=L.get(e.texture);F.framebufferTexture2D(F.FRAMEBUFFER,F.COLOR_ATTACHMENT0,F.TEXTURE_CUBE_MAP_POSITIVE_X+t,r.__webglTexture,n)}else if(a){let r=t;for(let t=0;t<e.textures.length;t++){let i=L.get(e.textures[t]);F.framebufferTextureLayer(F.FRAMEBUFFER,F.COLOR_ATTACHMENT0+t,i.__webglTexture,n,r)}}else if(e!==null&&n!==0){let t=L.get(e.texture);F.framebufferTexture2D(F.FRAMEBUFFER,F.COLOR_ATTACHMENT0,F.TEXTURE_2D,t.__webglTexture,n)}ue=-1};function H(e){let t=L.get(e);return(t.__readFormat!==e.format||t.__readType!==e.type)&&(t.__readFormat=e.format,t.__readType=e.type,t.__formatReadable=Le.textureFormatReadable(e.format),t.__typeReadable=Le.textureTypeReadable(e.type)),t}this.readRenderTargetPixels=function(e,t,n,r,i,a,o,s=0){if(!(e&&e.isWebGLRenderTarget)){z(`WebGLRenderer.readRenderTargetPixels: renderTarget is not THREE.WebGLRenderTarget.`);return}let c=L.get(e).__webglFramebuffer;if(e.isWebGLCubeRenderTarget&&o!==void 0&&(c=c[o],Array.isArray(c)&&(c=c[0])),c){I.bindFramebuffer(F.FRAMEBUFFER,c);try{let o=e.textures[s],c=o.format,l=o.type;e.textures.length>1&&F.readBuffer(F.COLOR_ATTACHMENT0+s);let u=H(o);if(u.__formatReadable===!1){z(`WebGLRenderer.readRenderTargetPixels: renderTarget is not in RGBA or implementation defined format.`);return}if(u.__typeReadable===!1){z(`WebGLRenderer.readRenderTargetPixels: renderTarget is not in UnsignedByteType or implementation defined type.`);return}t>=0&&t<=e.width-r&&n>=0&&n<=e.height-i&&F.readPixels(t,n,r,i,at.convert(c),at.convert(l),a)}finally{let e=P===null?null:L.get(P).__webglFramebuffer;I.bindFramebuffer(F.FRAMEBUFFER,e)}}},this.readRenderTargetPixelsAsync=async function(e,t,n,r,i,a,o,s=0){if(!(e&&e.isWebGLRenderTarget))throw Error(`THREE.WebGLRenderer.readRenderTargetPixels: renderTarget is not THREE.WebGLRenderTarget.`);let c=L.get(e).__webglFramebuffer;if(e.isWebGLCubeRenderTarget&&o!==void 0&&(c=c[o],Array.isArray(c)&&(c=c[0])),c){if(t>=0&&t<=e.width-r&&n>=0&&n<=e.height-i){I.bindFramebuffer(F.FRAMEBUFFER,c);let o=e.textures[s],l=o.format,u=o.type;e.textures.length>1&&F.readBuffer(F.COLOR_ATTACHMENT0+s);let d=H(o);if(d.__formatReadable===!1)throw Error(`THREE.WebGLRenderer.readRenderTargetPixelsAsync: renderTarget is not in RGBA or implementation defined format.`);if(d.__typeReadable===!1)throw Error(`THREE.WebGLRenderer.readRenderTargetPixelsAsync: renderTarget is not in UnsignedByteType or implementation defined type.`);let f=F.createBuffer();F.bindBuffer(F.PIXEL_PACK_BUFFER,f),F.bufferData(F.PIXEL_PACK_BUFFER,a.byteLength,F.STREAM_READ),F.readPixels(t,n,r,i,at.convert(l),at.convert(u),0),F.bindBuffer(F.PIXEL_PACK_BUFFER,null);let p=P===null?null:L.get(P).__webglFramebuffer;I.bindFramebuffer(F.FRAMEBUFFER,p);let m=F.fenceSync(F.SYNC_GPU_COMMANDS_COMPLETE,0);return F.flush(),await et(F,m,4),F.bindBuffer(F.PIXEL_PACK_BUFFER,f),F.getBufferSubData(F.PIXEL_PACK_BUFFER,0,a),F.bindBuffer(F.PIXEL_PACK_BUFFER,null),F.deleteBuffer(f),F.deleteSync(m),a}throw Error(`THREE.WebGLRenderer.readRenderTargetPixelsAsync: requested read bounds are out of range.`)}},this.copyFramebufferToTexture=function(e,t=null,n=0){let r=2**-n,i=Math.floor(e.image.width*r),a=Math.floor(e.image.height*r),o=t===null?0:t.x,s=t===null?0:t.y;Be.setTexture2D(e,0),F.copyTexSubImage2D(F.TEXTURE_2D,n,0,0,o,s,i,a),I.unbindTexture()},this.copyTextureToTexture=function(e,t,n=null,r=null,i=0,a=0){let o,s,c,l,u,d,f,p,m,h=e.isCompressedTexture?e.mipmaps[a]:e.image;if(n!==null)o=n.max.x-n.min.x,s=n.max.y-n.min.y,c=n.isBox3?n.max.z-n.min.z:1,l=n.min.x,u=n.min.y,d=n.isBox3?n.min.z:0;else{let t=2**-i;o=Math.floor(h.width*t),s=Math.floor(h.height*t),c=e.isDataArrayTexture?h.depth:e.isData3DTexture?Math.floor(h.depth*t):1,l=0,u=0,d=0}r===null?(f=0,p=0,m=0):(f=r.x,p=r.y,m=r.z);let g=at.convert(t.format),_=at.convert(t.type),v;t.isData3DTexture?(Be.setTexture3D(t,0),v=F.TEXTURE_3D):t.isDataArrayTexture||t.isCompressedArrayTexture?(Be.setTexture2DArray(t,0),v=F.TEXTURE_2D_ARRAY):(Be.setTexture2D(t,0),v=F.TEXTURE_2D),I.activeTexture(F.TEXTURE0),I.pixelStorei(F.UNPACK_FLIP_Y_WEBGL,t.flipY),I.pixelStorei(F.UNPACK_PREMULTIPLY_ALPHA_WEBGL,t.premultiplyAlpha),I.pixelStorei(F.UNPACK_ALIGNMENT,t.unpackAlignment);let y=I.getParameter(F.UNPACK_ROW_LENGTH),b=I.getParameter(F.UNPACK_IMAGE_HEIGHT),x=I.getParameter(F.UNPACK_SKIP_PIXELS),S=I.getParameter(F.UNPACK_SKIP_ROWS),C=I.getParameter(F.UNPACK_SKIP_IMAGES);I.pixelStorei(F.UNPACK_ROW_LENGTH,h.width),I.pixelStorei(F.UNPACK_IMAGE_HEIGHT,h.height),I.pixelStorei(F.UNPACK_SKIP_PIXELS,l),I.pixelStorei(F.UNPACK_SKIP_ROWS,u),I.pixelStorei(F.UNPACK_SKIP_IMAGES,d);let w=e.isDataArrayTexture||e.isData3DTexture,T=t.isDataArrayTexture||t.isData3DTexture;if(e.isDepthTexture){let n=L.get(e),r=L.get(t),h=L.get(n.__renderTarget),g=L.get(r.__renderTarget);I.bindFramebuffer(F.READ_FRAMEBUFFER,h.__webglFramebuffer),I.bindFramebuffer(F.DRAW_FRAMEBUFFER,g.__webglFramebuffer);for(let n=0;n<c;n++)w&&(F.framebufferTextureLayer(F.READ_FRAMEBUFFER,F.COLOR_ATTACHMENT0,L.get(e).__webglTexture,i,d+n),F.framebufferTextureLayer(F.DRAW_FRAMEBUFFER,F.COLOR_ATTACHMENT0,L.get(t).__webglTexture,a,m+n)),F.blitFramebuffer(l,u,l+o,u+s,f,p,f+o,p+s,F.DEPTH_BUFFER_BIT,F.NEAREST);I.bindFramebuffer(F.READ_FRAMEBUFFER,null),I.bindFramebuffer(F.DRAW_FRAMEBUFFER,null)}else if(i!==0||e.isRenderTargetTexture||L.has(e)){let n=L.get(e),r=L.get(t);I.bindFramebuffer(F.READ_FRAMEBUFFER,oe),I.bindFramebuffer(F.DRAW_FRAMEBUFFER,se);for(let e=0;e<c;e++)w?F.framebufferTextureLayer(F.READ_FRAMEBUFFER,F.COLOR_ATTACHMENT0,n.__webglTexture,i,d+e):F.framebufferTexture2D(F.READ_FRAMEBUFFER,F.COLOR_ATTACHMENT0,F.TEXTURE_2D,n.__webglTexture,i),T?F.framebufferTextureLayer(F.DRAW_FRAMEBUFFER,F.COLOR_ATTACHMENT0,r.__webglTexture,a,m+e):F.framebufferTexture2D(F.DRAW_FRAMEBUFFER,F.COLOR_ATTACHMENT0,F.TEXTURE_2D,r.__webglTexture,a),i===0?T?F.copyTexSubImage3D(v,a,f,p,m+e,l,u,o,s):F.copyTexSubImage2D(v,a,f,p,l,u,o,s):F.blitFramebuffer(l,u,l+o,u+s,f,p,f+o,p+s,F.COLOR_BUFFER_BIT,F.NEAREST);I.bindFramebuffer(F.READ_FRAMEBUFFER,null),I.bindFramebuffer(F.DRAW_FRAMEBUFFER,null)}else T?e.isDataTexture||e.isData3DTexture?F.texSubImage3D(v,a,f,p,m,o,s,c,g,_,h.data):t.isCompressedArrayTexture?F.compressedTexSubImage3D(v,a,f,p,m,o,s,c,g,h.data):F.texSubImage3D(v,a,f,p,m,o,s,c,g,_,h):e.isDataTexture?F.texSubImage2D(F.TEXTURE_2D,a,f,p,o,s,g,_,h.data):e.isCompressedTexture?F.compressedTexSubImage2D(F.TEXTURE_2D,a,f,p,h.width,h.height,g,h.data):F.texSubImage2D(F.TEXTURE_2D,a,f,p,o,s,g,_,h);I.pixelStorei(F.UNPACK_ROW_LENGTH,y),I.pixelStorei(F.UNPACK_IMAGE_HEIGHT,b),I.pixelStorei(F.UNPACK_SKIP_PIXELS,x),I.pixelStorei(F.UNPACK_SKIP_ROWS,S),I.pixelStorei(F.UNPACK_SKIP_IMAGES,C),a===0&&t.generateMipmaps===!0&&t.mipmapsAutoUpdate===!0&&F.generateMipmap(v),I.unbindTexture()},this.initRenderTarget=function(e){L.get(e).__webglFramebuffer===void 0&&Be.setupRenderTarget(e)},this.initTexture=function(e){e.isCubeTexture?Be.setTextureCube(e,0):e.isData3DTexture?Be.setTexture3D(e,0):e.isDataArrayTexture||e.isCompressedArrayTexture?Be.setTexture2DArray(e,0):Be.setTexture2D(e,0),I.unbindTexture()},this.resetState=function(){ce=0,le=0,P=null,I.reset(),ot.reset()},typeof __THREE_DEVTOOLS__<`u`&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent(`observe`,{detail:this}))}get coordinateSystem(){return Ge}get outputColorSpace(){return this._outputColorSpace}set outputColorSpace(e){this._outputColorSpace=e;let t=this.getContext();t.drawingBufferColorSpace=Rt._getDrawingBufferColorSpace(e),t.unpackColorSpace=Rt._getUnpackColorSpace()}},$u=1/60,ed={halfWidth:16.5,laneX:[-8.6,0,8.6],wallStart:13.8,wallSteepness:.14,forkSpacing:132,firstForkS:105,biomeLength:840},td={board:{id:`board`,name:`SNOWBOARD`,short:`BOARD`,key:`1`,color:`#00d4ff`,accent:`#ff6b2b`,icon:`board`,baseTopSpeed:44,boostTopSpeed:65,accel:17,carveSpeed:23,carveResponse:12,ollieVy:11.6,kickerMul:1.12,spinRate:510,flipRate:460,railBonus:1.5,grabBonus:1.45,slalomBonus:1,smashNatural:!1,isAerial:!1,uberName:`SUPERMAN BOARD-SPIN`,tagline:`Freestyle Park, Rails & Big-Air King`},ski:{id:`ski`,name:`TWIN-TIP SKIS`,short:`SKI`,key:`2`,color:`#ffe12b`,accent:`#ff3b5c`,icon:`ski`,baseTopSpeed:54,boostTopSpeed:78,accel:24,carveSpeed:30,carveResponse:18,ollieVy:11.4,kickerMul:1.04,spinRate:630,flipRate:570,railBonus:1.05,grabBonus:1.12,slalomBonus:1.45,smashNatural:!1,isAerial:!1,uberName:`HELI-CORK 1440`,tagline:`Super-G Speed & Razor Slalom Carve`},bike:{id:`bike`,name:`DOWNHILL MTB`,short:`BIKE`,key:`3`,color:`#ff6d24`,accent:`#ffd000`,icon:`bike`,baseTopSpeed:52,boostTopSpeed:76,accel:24,carveSpeed:23,carveResponse:14,ollieVy:10.6,kickerMul:1,spinRate:450,flipRate:470,railBonus:.85,grabBonus:1.2,slalomBonus:1.1,smashNatural:!0,isAerial:!1,uberName:`SEAT-GRAB BACKFLIP`,tagline:`Dirt Rocket & Crate Basher`},wing:{id:`wing`,name:`ROCKET WINGSUIT`,short:`WING`,key:`4`,color:`#10e88a`,accent:`#00f0ff`,icon:`wing`,baseTopSpeed:60,boostTopSpeed:84,accel:26,carveSpeed:29,carveResponse:11,ollieVy:13.5,kickerMul:1.12,spinRate:520,flipRate:420,railBonus:.5,grabBonus:1,slalomBonus:1,smashNatural:!1,isAerial:!0,uberName:`JET BARREL-ROLL`,tagline:`Sky-Chasm Flight & Dive-to-Flare`}},nd=[`board`,`ski`,`bike`,`wing`],rd=[{id:`alpine`,name:`BLUEBIRD SNOWPARK`,subtitle:`SUNLIT ALPINE FREESTYLE`,surface:`snow`,optimalVehicles:[`board`,`ski`],primaryOptimal:`board`,skyTop:`#0d63d8`,skyMid:`#58b4ff`,skyHorizon:`#dff3ff`,fogColor:`#cce9ff`,sunColor:`#fff6d8`,groundBase:`#f3f8ff`,groundAccent:`#dceeff`,wallColor:`#c9def5`,ambientColor:`#98c3f5`},{id:`canyon`,name:`RED ROCK CANYON`,subtitle:`DOWNHILL DIRT RIDGE`,surface:`dirt`,optimalVehicles:[`bike`],primaryOptimal:`bike`,skyTop:`#1968bf`,skyMid:`#7cb5e8`,skyHorizon:`#ffe0b3`,fogColor:`#f5cfa3`,sunColor:`#ffdf9e`,groundBase:`#d46a34`,groundAccent:`#b34b20`,wallColor:`#9e3e1b`,ambientColor:`#ffb885`},{id:`chasm`,name:`GLACIER SKY-CHASM`,subtitle:`HIGH-ALTITUDE WINGSUIT DROP`,surface:`ice`,optimalVehicles:[`wing`],primaryOptimal:`wing`,skyTop:`#083a94`,skyMid:`#2f94eb`,skyHorizon:`#ccf6ff`,fogColor:`#b3e6ff`,sunColor:`#ffffff`,groundBase:`#daf2ff`,groundAccent:`#9fd4f5`,wallColor:`#6da5d1`,ambientColor:`#88ccff`},{id:`sunset`,name:`SUNSET SUMMIT STADIUM`,subtitle:`GOLDEN HOUR SUPER-G`,surface:`snow`,optimalVehicles:[`ski`,`board`],primaryOptimal:`ski`,skyTop:`#1c2559`,skyMid:`#d9534f`,skyHorizon:`#ffc875`,fogColor:`#f5a57a`,sunColor:`#ffba66`,groundBase:`#ffece0`,groundAccent:`#f5c7ad`,wallColor:`#b36b70`,ambientColor:`#ff9d76`}],id=[{id:`freeride_drop`,name:`OPEN FREERIDE DROP`,subtitle:`ANY RIDE — FIND YOUR FLOW`,startS:0,endS:220,exclusive:null,color:`#00d4ff`},{id:`board_park`,name:`SNOWBOARD FREESTYLE PARK`,subtitle:`RAILS • BUTTER PADS • BIG AIR — BOARD +50%`,startS:220,endS:840,exclusive:`board`,color:`#00d4ff`},{id:`bike_downhill`,name:`MTB RED ROCK DOWNHILL`,subtitle:`SMASH LANES • PUMP WHOOPS • TURBO PADS — BIKE +25%`,startS:840,endS:1420,exclusive:`bike`,color:`#ff6d24`},{id:`freeride_canyon`,name:`CANYON OPEN FREERIDE`,subtitle:`OPEN RIDGE — CHOOSE YOUR LINE`,startS:1420,endS:1680,exclusive:null,color:`#ffd43b`},{id:`wing_corridor`,name:`WINGSUIT SKY CORRIDOR`,subtitle:`THERMALS • SKY NEEDLES • TARGETS • RINGS`,startS:1680,endS:2520,exclusive:`wing`,color:`#10e88a`},{id:`freeride_sunset`,name:`SUNSET OPEN FREERIDE`,subtitle:`GOLDEN HOUR — ANY RIDE FLOWS`,startS:2520,endS:2780,exclusive:null,color:`#ff8a5b`},{id:`ski_slalom`,name:`SKI SUPER-G SLALOM`,subtitle:`GIANT SLALOM • TURBO PADS — SKI +45%`,startS:2780,endS:3360,exclusive:`ski`,color:`#ffe12b`}],ad={snow:{board:1.08,ski:1.18,bike:.78,wing:.94},dirt:{board:.74,ski:.74,bike:1.24,wing:.96},ice:{board:.98,ski:1.22,bike:.8,wing:1.26}},od={rail:{id:`rail`,label:`FLOW RAIL`,short:`RAIL`,tag:`SAFE LINK + BOOST`,color:`#00e5ff`,optimal:`board`},kicker:{id:`kicker`,label:`MEGA KICKER`,short:`BIG AIR`,tag:`HUGE TRICKS + APEX`,color:`#ffb800`,optimal:`ski`},rings:{id:`rings`,label:`SKY RINGS`,short:`WING RINGS`,tag:`GLIDE +3× MULT`,color:`#10e88a`,optimal:`wing`},smash:{id:`smash`,label:`SMASH LANE`,short:`SMASH`,tag:`NITRO + SHIELD`,color:`#ff5533`,optimal:`bike`},pipe:{id:`pipe`,label:`STAR WALL`,short:`STAR PIPE`,tag:`STARS + FLOW`,color:`#ff3b8d`,optimal:`board`}},Y={fallGravityMul:1.15,lullCruiseMul:1.12,minSpeed:22,cruiseBase:36,tierSpeedBonus:4.5,maxSpeed:90,boostAccel:34,boostDrain:.28,boostPassiveRegen:.035,apexDuration:9.5,apexSpeedBoost:14,apexScoreMul:2,popBuffer:.22,coyoteTime:.14,perfectLipWindow:.14,comboWindow:4.2,maxMultiplier:30,maxShields:3,shardsForShield:3,wipeoutDuration:.85,invulnAfterWipeout:2,nearMissDist:3.4,proximityMinH:.8,proximityMaxH:5.5,wingGravity:6.8,wingPitchSpeed:8.5,wingLiftFromSpeed:.11,wingDiveSpeedBonus:18,cleanLandingDeg:44,sketchyLandingDeg:84,autoLevelRate:460,manualPitchThreshold:-.35,manualCarveMul:.72,boardManualCarveMul:.88,bikeDirtManualCarveMul:.85,manualDrag:3.5,carveFlowSteerThreshold:.65,carveFlowWindow:1.4,smashChainWindow:3.5,firstLiveCallS:140,liveCallIntervalS:180,liveCallDurationS:260},sd={board:`NOSE BUTTER`,ski:`TAIL PRESS`,bike:`WHEELIE`},cd={SPIN_540:{id:`SPIN_540`,title:`LAND A 540°+ SPIN`,target:1,rewardPts:3500},PERFECT_SWAP:{id:`PERFECT_SWAP`,title:`NAIL A PERFECT SWAP [Q]`,target:1,rewardPts:3500},SMASH_3:{id:`SMASH_3`,title:`SMASH 3 CRATES`,target:3,rewardPts:3500},RINGS_2:{id:`RINGS_2`,title:`THREAD 2 SKY RINGS`,target:2,rewardPts:3500},MANUAL_2S:{id:`MANUAL_2S`,title:`BUTTER / WHEELIE 1.5s`,target:1.5,rewardPts:3500},OVERTAKE_2:{id:`OVERTAKE_2`,title:`OVERTAKE 2 RIVALS`,target:2,rewardPts:3500}},ld=[{id:1,name:`KAI`,vehicle:`board`,color:`#00d4ff`},{id:2,name:`ZARA`,vehicle:`ski`,color:`#ffe12b`},{id:3,name:`REX`,vehicle:`bike`,color:`#ff6d24`},{id:4,name:`NOVA`,vehicle:`wing`,color:`#10e88a`}],ud={per180:250,perFlip:650,grabPerSec:600,grabBase:280,tweakMul:1.5,railPerMeter:55,switchUp:400,perfectPop:550,perfectSwap:1500,ringPass:850,smashCrate:450,starCollect:500,shardCollect:100,nearMiss:400,proximityPerSec:450,stompBonus:700,uberTrick:4500,manualStart:150,manualPerSec:180,butterPop:250,carveSlingshot:600,wingFlare:750,bikePump:300,railSpinOut:350,liveCallReward:3500,rivalOvertake:1e3,rivalTakedown:2200,slalomGate:500,freshMul:1.35,staleMul:.55,cleanMul:1.25,sketchyMul:.5},dd=class{constructor(e=1337){this.seed=e,this.p1=e*17%628/100,this.p2=e*31%628/100,this.p3=e*53%628/100}getBiomeInfo(e){let t=Math.max(0,e),n=ed.biomeLength,r=n*rd.length,i=Math.floor(t/r)+1,a=t%r,o=Math.floor(a/n)%rd.length,s=a-o*n,c=(o+1)%rd.length,l=s>n-55?Math.min(1,(s-(n-55))/55):0;return{biome:rd[o],nextBiome:rd[c],biomeIndex:o,nextIndex:c,localS:s,remaining:n-s,blend:l,tier:i}}getZoneInfo(e){let t=Math.max(0,e),n=ed.biomeLength*rd.length,r=Math.floor(t/n),i=t%n,a=0;for(let e=0;e<id.length;e++)if(i>=id[e].startS&&i<id[e].endS){a=e;break}let o=id[a],s=id[(a+1)%id.length],c=o.endS-i,l=r*n+o.startS,u=r*n+o.endS;return{zone:o,nextZone:s,zoneIndex:a,cycle:r,localS:i-o.startS,remaining:c,worldStartS:l,worldEndS:u,isExclusive:!!o.exclusive}}getChasmInfo(e){let t=this.getBiomeInfo(e);if(t.biome.id!==`chasm`)return{inChasm:!1,depth:0,edgeProgress:0,upcomingDist:null};for(let n of[{start:125,end:315},{start:505,end:695}]){if(t.localS>=n.start&&t.localS<=n.end){let r=t.localS-n.start,i=n.end-t.localS,a=Math.min(1,Math.min(r,i)/8),o=Math.max(0,e)-t.localS;return{inChasm:!0,depth:42*a,edgeProgress:(t.localS-n.start)/(n.end-n.start),gapStart:o+n.start,gapEnd:o+n.end,upcomingDist:0}}if(t.localS<n.start&&n.start-t.localS<110)return{inChasm:!1,depth:0,edgeProgress:0,upcomingDist:n.start-t.localS}}return{inChasm:!1,depth:0,edgeProgress:0,upcomingDist:null}}centerX(e){return Math.sin(e*.0052+this.p1)*32+Math.sin(e*.0115+this.p2)*14}centerXSlope(e){return Math.cos(e*.0052+this.p1)*32*.0052+Math.cos(e*.0115+this.p2)*14*.0115}baseY(e){return-.26*e+(Math.sin(e*.016+this.p2)*5.2+Math.sin(e*.038+this.p3)*1.9)}baseYSlope(e){return-.26+Math.cos(e*.016+this.p2)*5.2*.016+Math.cos(e*.038+this.p3)*1.9*.038}crossOffset(e,t){let n=Math.abs(t),r=.0065*t*t;if(n>ed.wallStart){let e=Math.min(n-ed.wallStart,4.5);r+=e*e*.065}let i=Math.sin(e*.04+t*.2+this.p1)*.22;return r+i}groundY(e,t){let n=this.getChasmInfo(e);return this.baseY(e)+this.crossOffset(e,t)-n.depth}toWorld(e,t,n=0){let r=this.centerX(e),i=this.groundY(e,t);return{x:r+t,y:i+n,z:-e}}toDeckWorld(e,t,n=0){let r=this.centerX(e),i=this.baseY(e)+this.crossOffset(e,t);return{x:r+t,y:i+n,z:-e}}};function fd(e){let t=e>>>0;return()=>{t|=0,t=t+0x6d2b79f5|0;let e=Math.imul(t^t>>>15,1|t);return e=e+Math.imul(e^e>>>7,61|e)^e,((e^e>>>14)>>>0)/4294967296}}var pd=class{constructor(e,t=1337){this.terrain=e,this.seed=t,this.rng=fd(t+7919),this.cursorS=40,this.setIndex=0,this.forkIndex=0,this.betweenIndex=0,this.nextId=1,this.forks=[],this.features=[],this.chasmLaunchers=[],this.zoneGates=[],this.pads=[],this.skyEvents=[],this.obstacles=[],this.pickups=[],this.slalomGates=[],this.miniKickers=[],this.lulls=[],this.generatedChasms=new Set,this.generatedZoneGates=new Set,this._lastPoolPick={}}update(e){let t=e+460,n=e-90;for(this._ensureZoneGates(e,t),this._ensureChasmSetpieces(e,t);this.cursorS<t;)this._spawnNextSet();this.forks=this.forks.filter(e=>e.sEnd>n),this.features=this.features.filter(e=>e.sEnd>n),this.chasmLaunchers=this.chasmLaunchers.filter(e=>e.sEnd>n),this.zoneGates=this.zoneGates.filter(e=>e.s>n),this.pads=this.pads.filter(e=>e.s+e.length>n),this.skyEvents=this.skyEvents.filter(e=>e.s>n),this.obstacles=this.obstacles.filter(e=>e.s>n),this.pickups=this.pickups.filter(e=>e.s>n&&!e.collected),this.slalomGates=this.slalomGates.filter(e=>e.s>n),this.miniKickers=this.miniKickers.filter(e=>e.s+e.length>n),this.lulls=this.lulls.filter(e=>e.sEnd>n)}_pickFromPool(e,t){let n=this._lastPoolPick[e],r=t.filter(e=>e!==n),i=r[Math.floor(this.rng()*r.length)]||t[0];return this._lastPoolPick[e]=i,i}_spawnPad(e,t,n,r=30,i=9){this._blocked(t,r)||this.pads.push({id:this.nextId++,kind:e,s:t,u:n,length:r,width:i,triggered:!1,butterAwarded:!1})}_spawnSkyEvent(e,t,n,r,i={}){this.skyEvents.push({id:this.nextId++,kind:e,s:t,u:n,h:r,radius:e===`thermal`?5.8:e===`target`?4.6:5.2,gapWidth:i.gapWidth||9.8,triggered:!1})}_ensureZoneGates(e,t){let n=ed.biomeLength*rd.length,r=Math.max(0,Math.floor((e-80)/n)),i=Math.floor((t+120)/n);for(let a=r;a<=i;a++)for(let r=0;r<id.length;r++){let i=id[r],o=a*n+i.startS;if(o<60)continue;let s=`${a}_${r}`;this.generatedZoneGates.has(s)||o<=t+40&&o>=e-40&&(this.generatedZoneGates.add(s),this.zoneGates.push({id:this.nextId++,s:o,zoneId:i.id,name:i.name,subtitle:i.subtitle,exclusive:i.exclusive,color:i.color}))}}isInLull(e){for(let t of this.lulls)if(e>=t.s&&e<=t.sEnd)return!0;return!1}_blocked(e,t){for(let n=e;n<=e+t;n+=8){let e=this.terrain.getChasmInfo(n);if(e.inChasm||e.upcomingDist!==null&&e.upcomingDist<34)return!0}return this.terrain.getChasmInfo(e-24).inChasm}_pickPhrase(){let e=[`groove`,`cruise`,`build`,`groove`,`build`,`cruise`],t=e[this.setIndex%e.length],n=this.rng();return t===`cruise`?{name:t,flow:1,lull:90+n*25,fork:!1}:t===`build`?{name:t,flow:3,lull:70+n*25,fork:!0,hero:!0}:{name:t,flow:2,lull:55+n*20,fork:!0}}_spawnNextSet(){if(this.setIndex===0){this.setIndex++,this._spawnSlalom(this.cursorS,1),this._spawnSkyEvent(`target`,76,0,11.2),this._spawnTripleFork(ed.firstForkS,!1),this.cursorS=ed.firstForkS+85;return}let e=this.terrain.getZoneInfo(this.cursorS).zone.id;this.setIndex++;let t=this.cursorS;if(e===`board_park`){let e=this._pickFromPool(`board_park`,[`jumpToRail`,`railToButter`,`doubleRail`,`pipeToKicker`,`parkFork`]),n=this.betweenIndex%2==0?0:2,r=ed.laneX[n];if(this.betweenIndex++,e===`jumpToRail`&&!this._blocked(t,100)){this._spawnMiniKicker(t,!1,r);let e=this._createFeature(`rail`,t+32,r,n,`alpine`,!0);this.features.push(e),this._spawnPad(`butter`,t+76,r*.72,34,10.5),t+=128}else if(e===`railToButter`&&!this._blocked(t,95)){let e=this._createFeature(`rail`,t,r,n,`alpine`,!0);this.features.push(e),this._spawnPad(`butter`,t+42,r*.78,36,10.5),this._spawnTuckTrail(t+46,30),t+=102}else if(e===`doubleRail`&&!this._blocked(t,100)){let e=this._createFeature(`rail`,t,r,n,`alpine`,!0),i=this._createFeature(`rail`,t+42,r*.56,1,`alpine`,!0);this.features.push(e,i),t+=100}else if(e===`pipeToKicker`&&!this._blocked(t,115)){let e=this._createFeature(`pipe`,t,r,n,`alpine`,!0);this.features.push(e),this._spawnMiniKicker(t+60,!0,0),t+=132}else this._blocked(t-15,110)?t+=36:(this.lulls.push({id:this.nextId++,s:t+4,sEnd:t+42}),this._spawnTuckTrail(t+8,30),this._spawnTripleFork(t+46,!0),t+=142);this.cursorS=t;return}if(e===`bike_downhill`){let e=this._pickFromPool(`bike_downhill`,[`smashGauntlet`,`pumpWhoops`,`boulderBash`,`canyonSlalom`,`canyonFork`]),n=this.betweenIndex%3,r=ed.laneX[n];if(this.betweenIndex++,e===`smashGauntlet`&&!this._blocked(t,90)){let e=this._createFeature(`smash`,t,r,n,`canyon`,!1);this.features.push(e),this._spawnPad(`turbo`,t+46,r*.5,24,9.5),t+=95}else if(e===`pumpWhoops`&&!this._blocked(t,138))this._spawnMiniKicker(t,!1,0),this._spawnMiniKicker(t+72,!0,0),t+=145;else if(e===`boulderBash`&&!this._blocked(t,95)){let e=this.rng()>.5?1:-1;for(let n=0;n<4;n++)this.obstacles.push({id:this.nextId++,kind:`crate`,s:t+8+n*13,u:Math.sin(n*1.1)*4.5*e,radius:1.65,height:2.3,destructible:!0,smashed:!1,nearMissed:!1});this._spawnPad(`turbo`,t+64,0,24,9.5),t+=105}else e===`canyonSlalom`&&!this._blocked(t,105)?(this._spawnSlalom(t,this.betweenIndex%2==0?1:-1,3),this._spawnPad(`turbo`,t+82,0,24,9.5),t+=120):this._blocked(t-15,110)?t+=36:(this.lulls.push({id:this.nextId++,s:t+4,sEnd:t+40}),this._spawnTuckTrail(t+8,28),this._spawnTripleFork(t+44,!1),t+=132);this.cursorS=t;return}if(e===`wing_corridor`){if(this._blocked(t,95))t+=42;else{let e=this._pickFromPool(`wing_corridor`,[`thermalVortex`,`needleThread`,`skyTargets`,`calmRingArc`,`diveFlareValley`]),n=this.betweenIndex%2==0?1:-1;if(this.betweenIndex++,e===`thermalVortex`)this._spawnSkyEvent(`thermal`,t+18,n*3.5,8),this._spawnSkyEvent(`target`,t+76,-n*3,14.5),t+=118;else if(e===`needleThread`)this._spawnSkyEvent(`needle`,t+24,n*2.5,10.5,{gapWidth:10.2}),this._spawnSkyEvent(`thermal`,t+82,-n*3,8),t+=120;else if(e===`skyTargets`)this._spawnSkyEvent(`target`,t+18,-n*4.5,11),this._spawnSkyEvent(`target`,t+72,n*4.5,13),t+=112;else if(e===`diveFlareValley`)this._spawnSkyEvent(`target`,t+16,0,13.5),this._spawnSkyEvent(`target`,t+72,n*3.5,4.8),t+=114;else{let e=this._createFeature(`rings`,t,n*3.5,1,`chasm`,!0);this.features.push(e),t+=118}}this.cursorS=t;return}if(e===`ski_slalom`){let e=this._pickFromPool(`ski_slalom`,[`giantSlalom`,`speedPadRun`,`carveRibbon`,`superGRoller`,`superGFork`]),n=this.betweenIndex%2==0?1:-1;this.betweenIndex++,e===`giantSlalom`&&!this._blocked(t,118)?(this._spawnSlalom(t,n,4),t+=122):e===`speedPadRun`&&!this._blocked(t,105)?(this._spawnPad(`turbo`,t+6,0,26,10),this._spawnMiniKicker(t+44,!0,0),t+=118):e===`carveRibbon`&&!this._blocked(t,105)?(this._spawnCarveLine(t),this._spawnSlalom(t+52,n,2),t+=112):e===`superGRoller`&&!this._blocked(t,115)?(this.lulls.push({id:this.nextId++,s:t+4,sEnd:t+42}),this._spawnTuckTrail(t+8,30),this._spawnMiniKicker(t+46,!0,0),t+=120):this._blocked(t-15,115)?t+=36:(this.lulls.push({id:this.nextId++,s:t+4,sEnd:t+44}),this._spawnTuckTrail(t+8,32),this._spawnTripleFork(t+48,!0),t+=140),this.cursorS=t;return}let n=this._pickPhrase(),r=this.betweenIndex%2==0?1:-1,i=`kicker`;for(let e=0;e<n.flow;e++){let e;e=i===`kicker`?this.rng()<.6?`slalom`:`carve`:i===`slalom`?this.rng()<.65?`kicker`:`carve`:this.rng()<.6?`kicker`:`slalom`;let n=e===`kicker`?68:e===`slalom`?76:48;this._blocked(t,n)||(e===`kicker`?this._spawnMiniKicker(t,!1):e===`slalom`?this._spawnSlalom(t,this.betweenIndex%2==0?1:-1):this._spawnCarveLine(t),this.betweenIndex++),i=e,t+=n}let a=Math.round(n.lull);if(!this._blocked(t,a)){this.lulls.push({id:this.nextId++,s:t+8,sEnd:t+a}),this._spawnTuckTrail(t+14,a-20),this._spawnPad(`butter`,t+16,-6.2*r,28,7.2);for(let e=0;e<2;e++)this.obstacles.push({id:this.nextId++,kind:`crate`,s:t+20+e*18,u:7.4*r,radius:1.55,height:2.2,destructible:!0,smashed:!1,nearMissed:!1});this.setIndex%2==0?(this._spawnSkyEvent(`thermal`,t+16,2.5*r,9),this._spawnSkyEvent(`target`,t+Math.min(a-8,70),-3.2*r,13)):this._spawnSkyEvent(`needle`,t+Math.round(a*.45),0,11.2,{gapWidth:10.6})}t+=a,n.fork&&!this._blocked(t-20,80)?(this._spawnTripleFork(t,!!n.hero),t+=n.hero?95:85):!n.fork&&!this._blocked(t,70)?(this._spawnMiniKicker(t,!0),t+=72):t+=30,this.cursorS=t}_nearAnyFork(e,t,n){for(let r of this.forks)if(e>=r.s-t&&e<=r.sEnd+n)return!0;return!1}_ensureChasmSetpieces(e,t){let n=ed.biomeLength*4,r=Math.max(0,Math.floor((e-100)/n)),i=Math.floor((t+200)/n);for(let a=r;a<=i;a++){let r=a*n+ed.biomeLength*2,i=[{idx:0,start:r+125,end:r+315},{idx:1,start:r+505,end:r+695}];for(let n of i){let r=`${a}_${n.idx}`;this.generatedChasms.has(r)||n.start<=t+40&&n.end>=e-40&&(this.generatedChasms.add(r),this._spawnChasmCorridor(n.start,n.end,a*2+n.idx))}}}_spawnChasmCorridor(e,t,n=0){let r=[],i=n%3,a=this.rng()>.5?1:-1,o=t-e;i===0?(r.push({id:this.nextId++,s:e+o*.2,u:0,h:11.2,radius:5.2,collected:!1}),this._spawnSkyEvent(`thermal`,e+o*.52,-4.2*a,8),r.push({id:this.nextId++,s:e+o*.82,u:3.4*a,h:14.2,radius:5.2,collected:!1})):i===1?(r.push({id:this.nextId++,s:e+o*.18,u:-3.2*a,h:11.5,radius:5.2,collected:!1}),this._spawnSkyEvent(`needle`,e+o*.52,2.8*a,10.8,{gapWidth:10.2}),this._spawnSkyEvent(`target`,e+o*.82,-2.5*a,12.2)):(r.push({id:this.nextId++,s:e+o*.18,u:0,h:13.5,radius:5.2,collected:!1}),r.push({id:this.nextId++,s:e+o*.5,u:-4.4*a,h:5.6,radius:5.4,collected:!1}),this._spawnSkyEvent(`target`,e+o*.82,3.6*a,14.5));let s={id:this.nextId++,s:e-16,sLip:e-1,sEnd:t+8,gapStart:e,gapEnd:t,rings:r,launched:!1};this.chasmLaunchers.push(s)}_spawnTripleFork(e,t=!1){let n=this.forks[this.forks.length-1];if(n&&e-n.s<155)return;let r=this.terrain.getBiomeInfo(e).biome.id;this.forkIndex++;let i;i=r===`canyon`?this.forkIndex%3==0?`rings`:`smash`:r===`chasm`?this.forkIndex%3==0?`pipe`:`rings`:r===`sunset`?[`pipe`,`rings`,`smash`][this.forkIndex%3]:[`rings`,`smash`,`pipe`][(this.forkIndex-1)%3];let a=[`rail`,`kicker`,i],o=[0,1,2];for(let e=o.length-1;e>0;e--){let t=Math.floor(this.rng()*(e+1));[o[e],o[t]]=[o[t],o[e]]}let s=[null,null,null],c=e+36;for(let n=0;n<3;n++){let i=o[n],l=a[n],u=ed.laneX[i],d=this._createFeature(l,e,u,i,r,t);s[i]=d,this.features.push(d),d.sEnd>c&&(c=d.sEnd)}this.forks.push({id:this.nextId++,index:this.forkIndex,s:e,sEnd:c,biomeId:r,hero:!!t,lanes:s,entered:!1})}_createFeature(e,t,n,r,i,a=!1){let o=od[e],s={id:this.nextId++,type:e,label:o.label,short:o.short,tag:o.tag,color:o.color,optimal:o.optimal,laneIdx:r,s:t,u:n,biomeId:i,triggered:!1};if(e===`rail`)return{...s,length:36,sEnd:t+36,width:3.6,height:1.55,kinkU:r===0?1.2:r===2?-1.2:this.rng()>.5?1.3:-1.3};if(e===`kicker`)return{...s,length:17,sEnd:t+17,width:a?6.4:5.8,lipHeight:a?4.6:4,launchVy:a?21.5:19.5,hero:!!a};if(e===`rings`){let e=[];for(let i=0;i<3;i++)e.push({id:this.nextId++,s:t+24+i*20,u:n+(i===1?r===0?1.5:r===2?-1.5:0:0),h:9.2+(i===1?1.8:0),radius:4.3,collected:!1});return{...s,length:13,sEnd:t+68,width:5.4,lipHeight:2.8,launchVy:18.8,rings:e}}if(e===`smash`){let e=[];for(let r=0;r<4;r++)e.push({id:this.nextId++,s:t+7+r*8.5,u:n+(r%2==0?-.4:.4),smashed:!1,isRepairShard:r===3});return{...s,length:38,sEnd:t+38,width:5.2,crates:e}}let c=[];for(let e=0;e<3;e++)c.push({id:this.nextId++,s:t+8+e*10,u:n+(r===0?-1.2:r===2?1.2:0),h:3.1+(e===1?.7:0),collected:!1});return{...s,length:34,sEnd:t+34,width:5.6,wallSide:r===0?-1:1,stars:c}}_spawnHazard(e,t,n){if(this.terrain.getChasmInfo(e).inChasm||this._nearAnyFork(e,14,14))return;let r=n===`canyon`?this.rng()<.6?`hoodoo`:`crate`:n===`chasm`?`icePillar`:this.rng()<.55?`pine`:`rock`;this.obstacles.push({id:this.nextId++,kind:r,s:e,u:t,radius:r===`pine`?1.35:1.55,height:r===`pine`?6.5:2.3,destructible:r===`crate`||r===`icePillar`,smashed:!1,nearMissed:!1})}_spawnSlalom(e,t=1,n=3){let r=this.terrain.getBiomeInfo(e).biome.id,i=[-4.2*t,4.2*t,-3.8*t,3.8*t],a=0;for(let t=0;t<n;t++){let n=e+t*26,r=i[t%i.length];this.terrain.getChasmInfo(n).inChasm||this._nearAnyFork(n,12,12)||(this.slalomGates.push({id:this.nextId++,s:n,u:r,width:7,passed:!1,color:`#ffd43b`}),this.pickups.push({id:this.nextId++,kind:`shard`,s:n,u:r,h:1.05,collected:!1}),a++)}a>0&&this._spawnHazard(e+13,t>0?9.6:-9.6,r)}_spawnMiniKicker(e,t=!1,n=null){let r=this.terrain.getBiomeInfo(e).biome.id;if(this._nearAnyFork(e,24,70))return;for(let t of this.miniKickers)if(Math.abs(t.s-e)<65)return;let i=[-7.2,0,7.2],a=typeof n==`number`?n:t?0:i[Math.floor(this.rng()*i.length)];this.miniKickers.push({id:this.nextId++,s:e,u:a,width:t?7:5.4,length:t?11:9.5,lipHeight:t?2.8:2.1,launchVy:t?17:14.8,hero:!!t,triggered:!1});let o=t?[3.2,4.4,3]:[2.5,3.4,2.3];for(let n=0;n<3;n++){let r=e+(t?13:11)+n*5.2;this.terrain.getChasmInfo(r).inChasm||this.pickups.push({id:this.nextId++,kind:`shard`,s:r,u:a,h:o[n],collected:!1})}if(!t){let t=(this.rng()*2-1)*11.5;Math.abs(t-a)<5.4&&(t=a>=0?-8.5:8.5),this._spawnHazard(e+6,t,r)}}_spawnCarveLine(e){let t=this.terrain.getBiomeInfo(e).biome.id,n=this.rng()>.5?1:-1;for(let t=0;t<6;t++){let r=e+t*8;if(this.terrain.getChasmInfo(r).inChasm)continue;let i=Math.sin(t/5*Math.PI*1.4)*7*n;this.pickups.push({id:this.nextId++,kind:`shard`,s:r,u:i,h:1,collected:!1})}this._spawnHazard(e+16,-8.8*n,t)}_spawnTuckTrail(e,t){if(t<24)return;let n=this.rng()*Math.PI*2;for(let r=0;r<=t;r+=14){let t=e+r;if(this.terrain.getChasmInfo(t).inChasm)continue;let i=Math.sin(n+r*.04)*3;this.pickups.push({id:this.nextId++,kind:`shard`,s:t,u:i,h:.95,collected:!1})}}getUpcomingFork(e){let t=null;for(let n of this.forks){let r=n.s-e;r>-12&&r<175&&(!t||r<t.dist)&&(t={fork:n,dist:r})}return t}},md={board:[{id:`indy`,name:`INDY GRAB`,pose:`grabIndy`,pts:320},{id:`method`,name:`METHOD AIR`,pose:`grabMethod`,pts:420},{id:`melon`,name:`MELON TWEAK`,pose:`grabMelon`,pts:380},{id:`japan`,name:`JAPAN AIR`,pose:`grabJapan`,pts:460},{id:`tail`,name:`TAIL PRESS`,pose:`grabTail`,pts:360}],ski:[{id:`mute`,name:`MUTE GRAB`,pose:`grabIndy`,pts:340},{id:`safety`,name:`SAFETY GRAB`,pose:`grabMelon`,pts:360},{id:`screamin`,name:`SCREAMIN SEAMEN`,pose:`grabMethod`,pts:440},{id:`daffy`,name:`DAFFY SPLIT`,pose:`grabJapan`,pts:460},{id:`tailcross`,name:`TAIL CROSS`,pose:`grabTail`,pts:400}],bike:[{id:`whip`,name:`MOTO WHIP`,pose:`grabMethod`,pts:400},{id:`superman`,name:`SUPERMAN`,pose:`grabJapan`,pts:520},{id:`tailwhip`,name:`TAILWHIP`,pose:`grabTail`,pts:480},{id:`nohand`,name:`NO-HANDER`,pose:`grabIndy`,pts:420},{id:`tabletop`,name:`TABLETOP`,pose:`grabMelon`,pts:380}],wing:[{id:`roll`,name:`AERO ROLL`,pose:`grabMethod`,pts:420},{id:`flare`,name:`SKY FLARE`,pose:`grabJapan`,pts:440},{id:`bank`,name:`KNIFE EDGE`,pose:`grabIndy`,pts:380},{id:`cobra`,name:`COBRA DIVE`,pose:`grabTail`,pts:460}]},hd={board:[`50-50 GRIND`,`BOARDSLIDE`,`NOSEPRESS`,`TAILPRESS`,`BLUNTSLIDE`],ski:[`SWITCH GRIND`,`SHIFTY SLIDE`,`PRETZEL GRIND`,`NOSE BUTTER`],bike:[`PEG GRIND`,`SPROCKET SLIDE`,`FEEBLE GRIND`,`SMITH GRIND`],wing:[`WING SKIM`,`RAIL BUZZ`]};function gd(e){return sd[e]||`MANUAL`}function _d(e,t,n){let r=md[e]||md.board;return t<-.25?r[1%r.length]:t>.25?r[2%r.length]:r[Math.abs(n)%r.length]}function vd(e,t,n){let r=Math.round(Math.abs(e)/180)*180,i=Math.abs(t);if(r>=360&&i>=1)return n===`ski`||r>=720?i>=2?`DOUBLE CORK ${r}`:`CORK ${r}`:`RODEO ${r}`;if(i>=1){let e=t>0?`BACKFLIP`:`FRONTFLIP`;return i===1?e:i===2?`DOUBLE ${e}`:`${i}× ${e}`}return r>=180?`${r}° SPIN`:``}var yd=class{constructor(e=4){this.windowSize=e,this.recent=[]}reset(){this.recent.length=0}evaluate(e){if(!e)return{freshness:`NORMAL`,mul:1};let t=this.recent.filter(t=>t===e).length;return this.recent.push(e),this.recent.length>this.windowSize&&this.recent.shift(),t===0?{freshness:`FRESH`,mul:ud.freshMul}:t===1?{freshness:`NORMAL`,mul:1}:{freshness:`STALE`,mul:ud.staleMul}}};function bd({vehicleId:e,spinDeg:t,flipCount:n,grabName:r,grabDuration:i,tweaked:a,uberDone:o,perfectPop:s,stomped:c,railSpinOut:l,landingQuality:u,freshMul:d}){let f=td[e]||td.board,p=0,m=[],h=Math.round(Math.abs(t)/180),g=Math.abs(n);h>0&&(p+=h*ud.per180*(1+(h-1)*.24)),g>0&&(p+=g*ud.perFlip*(1+(g-1)*.35)),h>=2&&g>=1&&(p*=1.35);let _=vd(t,n,e);if(_&&m.push(_),r&&i>.05){let e=(ud.grabBase+i*ud.grabPerSec)*f.grabBonus;a&&(e*=ud.tweakMul),p+=e,m.push(a?`TWEAKED ${r}`:r)}return o&&(p+=ud.uberTrick,m.unshift(`★ ÜBER ${f.uberName}`)),l&&(p+=ud.railSpinOut,m.push(`RAIL SPIN-OUT`)),s&&(p+=ud.perfectPop),c&&(p+=ud.stompBonus),p<=0?{points:0,title:``}:(p*=d||1,u===`clean`?p*=ud.cleanMul:u===`sketchy`&&(p*=ud.sketchyMul),{points:Math.round(p/10)*10,title:m.join(` + `)||`BIG AIR`})}function xd(e,t,n){return e<t?t:e>n?n:e}function Sd(e){return((e+180)%360+360)%360-180}var Cd=class{constructor(e={}){this.seed=e.seed||1337,this.startVehicle=e.vehicle&&td[e.vehicle]?e.vehicle:`board`,this.massDrop=!!e.massDrop,this.packSize=Math.max(5,Math.min(64,Math.floor(e.packSize||32))),this.terrain=new dd(this.seed),this.course=new pd(this.terrain,this.seed),this.fresh=new yd(4),this.reset(this.startVehicle,this.seed)}reset(e=this.startVehicle,t=this.seed,n={}){this.seed=t,this.startVehicle=td[e]?e:`board`,n&&n.massDrop!==void 0&&(this.massDrop=!!n.massDrop),n&&n.packSize!==void 0&&(this.packSize=Math.max(5,Math.min(64,Math.floor(n.packSize)))),this.terrain=new dd(this.seed),this.course=new pd(this.terrain,this.seed),this.fresh.reset(),this.time=0,this.over=!1,this.s=0,this.u=0,this.h=0,this.speed=32,this.vu=0,this.vy=0,this.mode=`ground`,this.vehicle=this.startVehicle,this.prevBiomeId=this.terrain.getBiomeInfo(0).biome.id,this.activeRail=null,this.railGrindDist=0,this.railSwitchCount=0,this.railGrindName=`50-50 GRIND`,this.activePipe=null,this.onKicker=null,this.popBufferT=0,this.coyoteT=0,this.crouchCharge=0,this.invulnT=1,this.wipeoutT=0,this.swapFlashT=0,this.swapWindowT=0,this.swapTargetVehicle=null,this.lastAirSwapT=0,this.airT=0,this.spinDeg=0,this.flipDeg=0,this.accumSpinDeg=0,this.accumFlipDeg=0,this.flipCount=0,this.grabbing=!1,this.grabObj=null,this.grabT=0,this.grabCount=0,this.uberInAir=!1,this.uberT=0,this.uberRepairedThisApex=!1,this.perfectPopAir=!1,this.stomping=!1,this.stompChain=0,this.fakieT=0,this.fakieYaw=0,this.wingLaunchAssistT=0,this.boost=.65,this.boosting=!1,this.apex=0,this.apexActiveT=0,this.shields=Y.maxShields,this.repairShards=0,this.score=0,this.comboPts=0,this.comboMult=1,this.comboClock=0,this.comboTricks=[],this.bestCombo=0,this.bestTrickPts=0,this.bestTrickName=`NONE`,this.tricksLanded=0,this.perfectSwaps=0,this.cratesSmashed=0,this.ringsPassed=0,this.proximityT=0,this.proximityActive=!1,this.proximityHeat=1,this.manualing=!1,this.manualT=0,this.manualLabel=``,this._manualPtAccum=0,this.carveFlow=0,this._lastCarveDir=0,this._lastCarveT=-10,this.smashChain=0,this.smashChainT=0,this.diveEnergy=0,this.wingPitch=0,this.wingFlareBurstT=0,this.airFromRail=!1,this.prevZoneId=this.terrain.getZoneInfo(0).zone.id,this.currentZoneScore=0,this.liveCall=null,this._liveCallClearT=0,this._nextLiveCallS=Y.firstLiveCallS,this._liveCallSeq=0,this.liveCallsCompleted=0,this.rivals=[],this.rivalsOvertaken=0,this.rivalsTakedown=0,this.totalRiders=this.massDrop?this.packSize:ld.length+1,this.racePos=this.totalRiders,this.bestRacePos=this.totalRiders,this._prevRacePos=this.totalRiders,this.bumpCooldownT=0,this.slipstreamT=0,this.slipstreamActive=!1,this.slipstreamCooldownT=0,this._initRivals(),this._updateRacePosition(),this.slalomStreak=0,this.slalomGatesPassed=0,this.steerSmooth=0,this.carveIntensity=0,this.isOptimalVehicle=!0,this.recommendedVehicle=this.terrain.getBiomeInfo(0).biome.primaryOptimal,this.recommendedReason=``,this.events=[],this.course.update(0),this._updateRecommendation()}getZoneInfo(){return this.terrain.getZoneInfo(this.s)}emit(e,t={}){this.events.push({type:e,time:this.time,...t})}consumeEvents(){if(this.events.length===0)return[];let e=this.events;return this.events=[],e}getVehicleSpec(){return td[this.vehicle]}getBiomeInfo(){return this.terrain.getBiomeInfo(this.s)}_updateRecommendation(){let e=this.terrain.getBiomeInfo(this.s),t=e.biome,n=this.terrain.getZoneInfo(this.s),r=n.zone,i=this.terrain.getChasmInfo(this.s),a=this.course.getUpcomingFork(this.s),o=r.exclusive?r.exclusive:t.optimalVehicles.includes(this.vehicle)?this.vehicle:t.primaryOptimal,s=r.exclusive?r.name:t.name;if(i.inChasm||i.upcomingDist!==null&&i.upcomingDist<85)o=`wing`,s=`SKY CHASM AHEAD`;else if(n.remaining<62&&n.nextZone.exclusive)o=n.nextZone.exclusive,s=`NEXT: ${n.nextZone.name}`;else if(e.remaining<65&&!n.nextZone.exclusive)o=e.nextBiome.optimalVehicles.includes(this.vehicle)?this.vehicle:e.nextBiome.primaryOptimal,s=`NEXT: ${e.nextBiome.name}`;else if(!r.exclusive&&a&&a.dist<62&&a.dist>-10){let e=a.fork.lanes[1],t=1/0;for(let n of a.fork.lanes){let r=Math.abs(this.u-n.u);r<t&&(t=r,e=n)}e&&t<5.2&&(o=e.optimal,s=e.label)}if(this.mode===`air`&&this.h>6.5){for(let e of this.course.features)if(e.type===`rings`&&e.s<=this.s+15&&e.sEnd>=this.s){o=`wing`,s=`SKY RINGS`;break}}o!==this.recommendedVehicle&&o!==this.vehicle&&(this.swapWindowT=2.6,this.swapTargetVehicle=o),this.recommendedVehicle=o,this.recommendedReason=s,this.isOptimalVehicle=i.inChasm?this.vehicle===`wing`:r.exclusive?this.vehicle===r.exclusive:this.mode===`rail`?this.vehicle===`board`||this.vehicle===`ski`:t.optimalVehicles.includes(this.vehicle)}swapVehicle(e){if(this.over||this.mode===`wipeout`||!td[e]||e===this.vehicle)return!1;let t=this.vehicle;if(this.vehicle=e,this.swapFlashT=.45,e===`wing`?this._clearManual():this.manualing&&(this.manualLabel=gd(e)),t===`ski`&&(this.carveFlow=0,this._lastCarveDir=0),t===`wing`&&(this.diveEnergy=0,this.wingPitch=0),e===`wing`&&(this.wingPitch=0),e===`wing`){let e=this.terrain.getChasmInfo(this.s),t=e.inChasm||e.upcomingDist!==null&&e.upcomingDist<48;(this.mode===`air`||t||this.h>.35)&&(this.mode=`air`,this.h=Math.max(this.h,t?4.5:1.5),this.vy=Math.max(this.vy,t?10.5:5.5),this.wingPitch=.22,this.wingLaunchAssistT=.65,this.speed=Math.min(Y.maxSpeed,Math.max(this.speed+6,46)),this.spinDeg=0,this.flipDeg=0)}return t===`wing`&&e!==`wing`&&this.mode===`air`&&(this.spinDeg=0,this.flipDeg=0,this.wingLaunchAssistT=0),(e===this.recommendedVehicle||this.swapWindowT>0&&e===this.swapTargetVehicle)&&this.time-this.lastAirSwapT>1.2?(this.lastAirSwapT=this.time,this.swapWindowT=0,this.perfectSwaps++,this._addComboPoints(ud.perfectSwap,`PERFECT SWAP!`,1),this._addBoost(.2),this._addApex(.12),this.speed=Math.min(Y.maxSpeed,this.speed+5.5),this._progressLiveCall(`PERFECT_SWAP`,1),this.emit(`perfectSwap`,{from:t,to:e,reason:this.recommendedReason})):this.emit(`vehicleSwap`,{from:t,to:e}),this._updateRecommendation(),!0}smartSwap(){let e=this.terrain.getBiomeInfo(this.s),t=this.terrain.getChasmInfo(this.s);if(this.vehicle===`wing`&&!t.inChasm&&this.h<5.5&&this.recommendedVehicle===`wing`){let t=e.biome.surface===`dirt`?`bike`:`board`;return this.swapVehicle(t)}if(this.recommendedVehicle&&this.recommendedVehicle!==this.vehicle)return this.swapVehicle(this.recommendedVehicle);if(this.mode===`air`&&this.h>4&&this.vehicle!==`wing`)return this.swapVehicle(`wing`);let n=nd.indexOf(this.vehicle);return this.swapVehicle(nd[(n+1)%nd.length])}triggerApexOverdrive(){return this.over||this.mode===`wipeout`?!1:this.apexActiveT>0&&this.mode===`air`&&!this.uberInAir?(this._triggerUberTrick(),!0):this.apex>=.99&&this.apexActiveT<=0&&(this.apex=1,this.apexActiveT=Y.apexDuration,this.uberRepairedThisApex=!1,this.boost=1,this.speed=Math.min(Y.maxSpeed,this.speed+Y.apexSpeedBoost),this.emit(`apexIgnite`,{vehicle:this.vehicle}),this.mode===`air`&&this._triggerUberTrick(),!0)}_triggerUberTrick(){this.uberInAir=!0,this.uberT=.85,this.vy=Math.max(this.vy,5.5);let e=this.getVehicleSpec();this.emit(`uberTrigger`,{name:e.uberName,vehicle:this.vehicle})}step(e=$u,t={}){if(this.over)return;if(this.time+=e,this.invulnT>0&&(this.invulnT=Math.max(0,this.invulnT-e)),this.swapFlashT>0&&(this.swapFlashT=Math.max(0,this.swapFlashT-e)),this.swapWindowT>0&&(this.swapWindowT=Math.max(0,this.swapWindowT-e)),this.popBufferT>0&&(this.popBufferT=Math.max(0,this.popBufferT-e)),this.coyoteT>0&&(this.coyoteT=Math.max(0,this.coyoteT-e)),this.uberT>0&&(this.uberT=Math.max(0,this.uberT-e)),this.wingLaunchAssistT>0&&(this.wingLaunchAssistT=Math.max(0,this.wingLaunchAssistT-e)),this.wingFlareBurstT>0&&(this.wingFlareBurstT=Math.max(0,this.wingFlareBurstT-e)),this.fakieT>0){this.fakieT=Math.max(0,this.fakieT-e);let t=this.fakieT/.55;this.fakieYaw=Math.sign(this.fakieYaw||1)*Math.PI*(t*t),this.fakieT<=0&&(this.fakieYaw=0)}if(this.smashChainT>0&&(this.smashChainT=Math.max(0,this.smashChainT-e),this.smashChainT<=0&&(this.smashChain=0)),t.jumpPressed&&(this.popBufferT=Y.popBuffer),t.swapVehicle)this.swapVehicle(t.swapVehicle);else if(t.smartSwap)this.smartSwap();else if(t.cycleVehicle){let e=nd[(nd.indexOf(this.vehicle)+1)%nd.length];this.swapVehicle(e)}if(t.apexPressed&&this.triggerApexOverdrive(),this.apexActiveT>0&&(this.apexActiveT-=e,this.apex=Math.max(0,this.apexActiveT/Y.apexDuration),this.apexActiveT<=0&&(this.apexActiveT=0,this.apex=0,this.emit(`apexEnd`))),this.mode===`wipeout`){this.wipeoutT-=e,this.speed=Math.max(14,this.speed-28*e),this.s+=this.speed*e,this.vu*=Math.exp(-8*e),this.u=xd(this.u+this.vu*e,-ed.halfWidth+2,ed.halfWidth-2),this.h=0,this.wipeoutT<=0&&(this.mode=`ground`,this.speed=32,this.spinDeg=0,this.flipDeg=0,this.invulnT=Y.invulnAfterWipeout),this.course.update(this.s),this._updateRecommendation();return}let n=xd(t.steer||0,-1,1),r=xd(t.pitch||0,-1,1),i=!!(t.boost&&(this.boost>.03||this.apexActiveT>0)),a=!!(t.grab||this.mode===`air`&&t.jumpHeld&&this.airT>.14);this.steerSmooth+=(n-this.steerSmooth)*Math.min(1,e*14),this.boosting=i,this.boost=this.apexActiveT>0?1:this.boosting?Math.max(0,this.boost-Y.boostDrain*e):Math.min(1,this.boost+Y.boostPassiveRegen*e);let o=this.terrain.getBiomeInfo(this.s),s=o.biome;s.id!==this.prevBiomeId&&(this.prevBiomeId=s.id,this.emit(`biomeChange`,{biomeId:s.id,name:s.name,subtitle:s.subtitle,optimal:s.primaryOptimal,tier:o.tier}));let c=this.terrain.getZoneInfo(this.s).zone;c.id!==this.prevZoneId&&(this.prevZoneId=c.id,this.currentZoneScore=0,this.emit(`zoneChange`,{zoneId:c.id,name:c.name,subtitle:c.subtitle,exclusive:c.exclusive,color:c.color}));let l=this.getVehicleSpec(),u=ad[s.surface]?.[this.vehicle]??1,d=(o.tier-1)*Y.tierSpeedBonus;this.inLull=(this.mode===`ground`||this.vehicle===`wing`)&&!!this.course.isInLull?.(this.s);let f=this.inLull?Y.lullCruiseMul:1,p=(l.baseTopSpeed+d)*u*f,m=this.vehicle===`wing`&&this.wingFlareBurstT>0?16:0,h=(this.boosting||this.apexActiveT>0?l.boostTopSpeed+d+(this.apexActiveT>0?Y.apexSpeedBoost:0):p)+m;if(this.manualing&&this.mode===`ground`&&!this.boosting&&this.apexActiveT<=0){let t=this.vehicle===`bike`&&s.surface===`dirt`?1.8:Y.manualDrag;this.speed=Math.max(Y.minSpeed,this.speed-t*e)}else if(this.speed<h){let t=(this.boosting||this.apexActiveT>0||m>0?Y.boostAccel:l.accel)*u;this.speed=Math.min(h,this.speed+t*e)}else{let t=this.mode===`air`?3.5:8.5;this.speed=Math.max(h,this.speed-t*e)}this.speed=xd(this.speed,Y.minSpeed,Y.maxSpeed);let g=this.s,_=this.speed*e;if(this.s+=_,this.mode===`rail`?this._stepRail(e,_,n,t):this.mode===`pipe`?this._stepPipe(e,_,n,t):this.mode===`ground`?this._stepGround(e,_,n,r,t,l,s):this.mode===`air`&&this._stepAir(e,_,n,r,a,t,l),this._checkWorldInteractions(g,e),this._stepRivals(e,g),this._stepLiveCalls(e,s),this.comboPts>0){if(this.mode===`ground`&&!this.manualing){let t=this.boosting?.45:1;this.comboClock-=e*t,this.comboClock<=0&&this._bankCombo()}else this.manualing?this.comboClock<=0&&(this.comboClock=Y.comboWindow):this.comboClock=Math.max(this.comboClock,1.4)}this.course.update(this.s),this._updateRecommendation()}_clearManual(){this.manualing=!1,this.manualT=0,this.manualLabel=``,this._manualPtAccum=0}_stepGround(e,t,n,r,i,a,o){if(this.coyoteT=Y.coyoteTime,this.proximityActive=!1,r<Y.manualPitchThreshold&&this.vehicle!==`wing`){let t=gd(this.vehicle);if(!this.manualing){this.manualing=!0,this.manualT=0,this.manualLabel=t,this._manualPtAccum=0;let e=this.comboPts>0;e&&this._addComboPoints(ud.manualStart,t,0),this.emit(`manualStart`,{label:t,vehicle:this.vehicle,linked:e})}this.manualT+=e,this.manualLabel=t;let n=this.apexActiveT>0?Y.apexScoreMul:1;this._manualPtAccum+=ud.manualPerSec*n*e;let r=Math.floor(this._manualPtAccum);r>0&&(this._manualPtAccum-=r,this.comboPts+=r,this.comboClock<=0&&(this.comboClock=Y.comboWindow)),this._progressLiveCall(`MANUAL_2S`,e)}else this.manualing&&this._clearManual();let s=1;this.manualing&&(s=this.vehicle===`board`?Y.boardManualCarveMul:this.vehicle===`bike`&&o?.surface===`dirt`?Y.bikeDirtManualCarveMul:Y.manualCarveMul);let c=n*a.carveSpeed*s;if(this.vu+=(c-this.vu)*Math.min(1,e*a.carveResponse*s),this.u+=this.vu*e,Math.abs(this.u)>ed.halfWidth-1.2&&(this.u=Math.sign(this.u)*(ed.halfWidth-1.2),this.vu*=-.2),this.carveIntensity=Math.min(1,Math.abs(this.vu)/a.carveSpeed),this.carveIntensity>.65&&(this._addBoost(.03*e),this._addApex(.015*e)),this.vehicle===`ski`){if(Math.abs(n)>Y.carveFlowSteerThreshold){let e=Math.sign(n);this._lastCarveDir===0?(this._lastCarveDir=e,this._lastCarveT=this.time):e===this._lastCarveDir?this._lastCarveT=this.time:this.time-this._lastCarveT<=Y.carveFlowWindow?(this.carveFlow++,this._lastCarveDir=e,this._lastCarveT=this.time,this.carveFlow>=3&&(this.carveFlow=0,this._addComboPoints(ud.carveSlingshot,`CARVE SLINGSHOT!`,1),this.speed=Math.min(Y.maxSpeed,this.speed+6),this._addBoost(.15),this._addApex(.08),this.emit(`carveSlingshot`,{speed:this.speed}))):(this.carveFlow=0,this._lastCarveDir=e,this._lastCarveT=this.time)}else this.time-this._lastCarveT>Y.carveFlowWindow&&(this.carveFlow=0,this._lastCarveDir=0)}this.crouchCharge=i.jumpHeld?Math.min(1,this.crouchCharge+e*2.4):Math.max(0,this.crouchCharge-e*5),this.onKicker=null,this.h=0;for(let e of this.course.chasmLaunchers)if(this.s>=e.s&&this.s<=e.sLip+3){let t=xd((this.s-e.s)/(e.sLip-e.s),0,1);if(this.h=t*t*3.4,this.s>=e.sLip-1.5&&!e.launched){e.launched=!0;let t=this.popBufferT>0,n=19.5+(t?4.5:0);t&&this.vehicle!==`wing`&&this.swapVehicle(`wing`),this.vehicle===`wing`&&(this.wingPitch=.25,this.wingLaunchAssistT=.75),this._launchAir(n,t,`CHASM LAUNCH`);return}}for(let t of this.course.features)if(!(this.s<t.s-2||this.s>t.sEnd+2)){if(t.type===`kicker`||t.type===`rings`){if(Math.abs(this.u-t.u)<=t.width*.72&&this.s<=t.s+t.length+2.5){let n=xd((this.s-t.s)/t.length,0,1);this.h=n*n*t.lipHeight,this.onKicker=t,this.u+=(t.u-this.u)*Math.min(1,e*4.5);let r=n>=.45&&this.popBufferT>0;if((n>=.85||r)&&!t.triggered){t.triggered=!0;let e=this.popBufferT>0||this.crouchCharge>.35,n=t.launchVy*a.kickerMul*(e?1.2:1);this.h=Math.max(this.h,t.lipHeight*(r?.85:1)),this._launchAir(n,e,t.type===`rings`?`THERMAL LAUNCH`:`MEGA KICKER`),e?(this._addComboPoints(ud.perfectPop,`PERFECT POP!`,1),this._addBoost(.14),this.emit(`perfectPop`,{feature:t.type})):this.emit(`kickerLaunch`,{feature:t.type});return}}}else if(t.type===`rail`){let e=this._railUAt(t,this.s);if(this.s>=t.s-1.5&&this.s<=t.sEnd-3&&Math.abs(this.u-e)<=t.width*.65){this._enterRail(t);return}}else if(t.type===`pipe`&&this.s>=t.s&&this.s<=t.sEnd-3&&Math.abs(this.u-t.u)<=t.width*.6){this._enterPipe(t);return}}for(let e of this.course.miniKickers||[]){let t=e.length||9,n=e.width||5,r=e.lipHeight||1.9,i=e.launchVy||13.8;if(this.s>=e.s-1.5&&this.s<=e.s+t+2&&Math.abs(this.u-e.u)<=n*.7){let n=xd((this.s-e.s)/t,0,1);this.h=Math.max(this.h,n*n*r),this.onKicker=e;let o=n>=.45&&this.popBufferT>0;if((n>=.82||o)&&!e.triggered){e.triggered=!0;let t=this.popBufferT>0||this.crouchCharge>.35,n=i*a.kickerMul*(t?1.18:1);this.h=Math.max(this.h,r*.85),this._launchAir(n,t,`BONUS ROLLER`),t&&(this._addComboPoints(Math.round(ud.perfectPop*.6),`BONUS POP!`,1),this._addBoost(.1)),this.emit(`miniKickerLaunch`,{kicker:e,perfect:t});return}}}if(this.terrain.getChasmInfo(this.s).inChasm)this._launchAir(this.vehicle===`wing`?12:4,!1,`CLIFF DROP`);else if(this.vehicle===`wing`&&(r>.35||this.popBufferT>0)&&!this.onKicker)this.crouchCharge=0,this.wingPitch=Math.max(.35,r),this._launchAir(a.ollieVy,!1,`ROCKET FLARE`),this.emit(`pop`,{vy:a.ollieVy,wingFlareLaunch:!0});else if(this.popBufferT>0&&!this.onKicker){let e=this.manualing,t=this.crouchCharge*3.4,n=a.ollieVy+t+(e?1.2:0);this.crouchCharge=0,this._launchAir(n,!1,e?`BUTTER POP`:`OLLIE`),e&&(this._addComboPoints(ud.butterPop,`BUTTER POP!`,1),this.emit(`butterPop`,{vy:n,vehicle:this.vehicle})),this.emit(`pop`,{vy:n})}}_railUAt(e,t){let n=xd((t-e.s)/e.length,0,1);return e.u+Math.sin(n*Math.PI)*e.kinkU}_enterRail(e){this._clearManual(),this.mode=`rail`,this.activeRail=e,this.railGrindDist=0,this.railSwitchCount=0;let t=hd[this.vehicle]||hd.board;this.railGrindName=t[Math.floor(this.s)%t.length],this.h=e.height,this.vy=0,this.spinDeg=0,this.flipDeg=0,this.grabbing=!1,this.comboClock=Y.comboWindow,this.speed=Math.max(this.speed,38),this._addComboPoints(250,this.railGrindName,1),this.emit(`railStart`,{name:this.railGrindName,feature:e})}_stepRail(e,t,n,r){let i=this.activeRail;if(!i){this.mode=`ground`;return}let a=this.getVehicleSpec(),o=this._railUAt(i,this.s);if(this.u+=(o-this.u)*Math.min(1,e*20),this.vu=0,this.h=i.height,this.railGrindDist+=t,this._addBoost(.24*e),this._addApex(.085*e),this.comboPts+=Math.round(t*ud.railPerMeter*a.railBonus),this.comboClock=Y.comboWindow,this.speed=Math.min(Y.maxSpeed,this.speed+8*e),r.grabPressed){this.railSwitchCount++;let e=hd[this.vehicle]||hd.board;this.railGrindName=e[this.railSwitchCount%e.length],this._addComboPoints(ud.switchUp*a.railBonus,`SWITCH ${this.railGrindName}`,1),this._addBoost(.08),this.emit(`railSwitch`,{name:this.railGrindName,count:this.railSwitchCount})}if(this.popBufferT>0){let e=this.s>i.sEnd-5;this.activeRail=null,this._launchAir(a.ollieVy*(e?1.35:1.15),e,`RAIL POP`,!0),this.emit(`railEnd`,{popped:!0})}else this.s>=i.sEnd&&(this.activeRail=null,this._launchAir(7.8,!1,`RAIL EXIT`,!0),this.emit(`railEnd`,{popped:!1}))}_enterPipe(e){this._clearManual(),this.mode=`pipe`,this.activePipe=e,this.vy=0,this.spinDeg=0,this.flipDeg=0,this.comboClock=Y.comboWindow,this._addComboPoints(350,`STAR WALLRIDE`,1),this.emit(`pipeStart`,{feature:e})}_stepPipe(e,t,n,r){let i=this.activePipe;if(!i){this.mode=`ground`;return}let a=xd((this.s-i.s)/i.length,0,1),o=Math.sin(a*Math.PI),s=i.u+i.wallSide*o*1.4;this.u+=(s-this.u)*Math.min(1,e*12),this.h=.6+o*3.1,this.comboPts+=Math.round(t*42),this.comboClock=Y.comboWindow,this._addApex(.08*e),this._addBoost(.12*e),this.popBufferT>0?(this.activePipe=null,this._launchAir(15.5,!0,`WALL BOOST`)):this.s>=i.sEnd&&(this.activePipe=null,this._launchAir(8.5,!1,`WALL EXIT`))}_launchAir(e,t=!1,n=`AIR`,r=!1){this._clearManual(),this.mode=`air`,this.vy=e,this.popBufferT=0,this.coyoteT=0,this.airT=0,this.spinDeg=0,this.flipDeg=0,this.accumSpinDeg=0,this.accumFlipDeg=0,this.flipCount=0,this.grabbing=!1,this.grabObj=null,this.grabT=0,this.grabCount=0,this.uberInAir=!1,this.perfectPopAir=t,this.airFromRail=r,this.stomping=!1,this.comboClock=Math.max(this.comboClock,Y.comboWindow),this.emit(`airStart`,{vy:e,perfectPop:t,source:n})}_stepAir(e,t,n,r,i,a,o){this.airT+=e;let s=this.terrain.getChasmInfo(this.s);if(this.vehicle===`wing`){let t=n*o.carveSpeed;this.vu+=(t-this.vu)*Math.min(1,e*o.carveResponse),this.u=xd(this.u+this.vu*e,-ed.halfWidth+1.2,ed.halfWidth-1.2),this.wingPitch+=(r-this.wingPitch)*Math.min(1,e*Y.wingPitchSpeed);let a=this.wingLaunchAssistT>0?4.2:0,c=this.boosting?2.4+a*.5:-1.4+a,l=c;this.wingPitch>.02?(l=c+this.wingPitch*(11.5-c),this.speed=Math.max(Y.minSpeed+6,this.speed-10*this.wingPitch*e)):this.wingPitch<-.02&&(l=c+Math.abs(this.wingPitch)*(-16-c),this.speed=Math.min(Y.maxSpeed,this.speed+28*Math.abs(this.wingPitch)*e));let u=this.wingLaunchAssistT>0&&r>=-.1?2.6:6.5;if(this.vy+=(l-this.vy)*Math.min(1,e*u),this.vy=xd(this.vy,-18,16),r<-.22)this.diveEnergy=Math.min(1,this.diveEnergy+e*1.75);else if(r>.2&&this.diveEnergy>=.28){let e=this.diveEnergy;this.diveEnergy=0,this.wingFlareBurstT=1.15,this.vy=xd(Math.max(this.vy,13.5+e*5.5),-18,17.5),this.speed=Math.min(Y.maxSpeed,this.speed+18),this._addComboPoints(ud.wingFlare,`SKY FLARE SLINGSHOT!`,1),this._addBoost(.25),this._addApex(.14),this.emit(`wingFlare`,{power:e,speed:this.speed,vy:this.vy})}else this.diveEnergy=Math.max(0,this.diveEnergy-e*.2);i?(this.grabbing||(this.grabbing=!0,this.grabObj=_d(`wing`,n,this.grabCount++),this.grabT=0),this.grabT+=e,this.spinDeg+=540*e,this.accumSpinDeg+=540*e):(this.grabbing=!1,this.spinDeg*=Math.exp(-8*e)),this.h+=this.vy*e,!s.inChasm&&this.h>=Y.proximityMinH&&this.h<=Y.proximityMaxH?(this.proximityActive=!0,this.proximityT+=e,this.proximityHeat=Math.min(4,1+Math.floor(this.proximityT/1.2)),this.comboPts+=Math.round(ud.proximityPerSec*this.proximityHeat*e),this.comboClock=Y.comboWindow,this._addBoost(.18*e),this._addApex(.11*e),Math.floor(this.proximityT*2)!==Math.floor((this.proximityT-e)*2)&&this.emit(`proximity`,{h:this.h,heat:this.proximityHeat})):(this.proximityActive=!1,this.proximityT=Math.max(0,this.proximityT-e*2),this.proximityHeat=Math.max(1,1+Math.floor(this.proximityT/1.2))),!s.inChasm&&this.h<=0?(this.h=0,this.vy=0,this._finishLanding(!0)):s.inChasm&&this.h<-14&&(this.vy=11,this.emit(`thermalSave`));return}this.proximityActive=!1;let c=n*13.5;this.vu+=(c-this.vu)*Math.min(1,e*6.5),this.u=xd(this.u+this.vu*e,-ed.halfWidth+1.2,ed.halfWidth-1.2),a.stompPressed&&this.airT>.25&&this.vy<4&&!this.stomping&&Math.abs(Sd(this.flipDeg))<65&&(this.stomping=!0,this.vy=-34,this.flipDeg=0,this.spinDeg=Math.round(this.spinDeg/180)*180,this.emit(`stompStart`));let l=this.vy<0?Y.fallGravityMul:1,u=this.airT>1.15?(this.airT-1.15)*16:0;this.vy-=(31*l+u)*e,this.h+=this.vy*e;let d=this.apexActiveT>0?1.22:1,f=this.vehicle===`board`&&this.airFromRail?1.18:1,p=!1;if(!this.stomping){if(Math.abs(n)>.15){let t=-n*o.spinRate*d*f*e;this.spinDeg+=t,this.accumSpinDeg+=Math.abs(t),p=!0}if(Math.abs(r)>.15){let t=r*o.flipRate*d*e;this.flipDeg+=t,this.accumFlipDeg+=t,this.flipCount=Math.trunc(this.accumFlipDeg/315),p=!0}}if(i&&!this.stomping?(this.grabbing||(this.grabbing=!0,this.grabObj=_d(this.vehicle,n,this.grabCount++),this.grabT=0,this.emit(`grabStart`,{name:this.grabObj.name})),this.grabT+=e):this.grabbing&&=!1,!p&&this.vy<3&&this.h<8.5){let t=Math.round(this.spinDeg/180)*180-this.spinDeg;this.spinDeg+=xd(t,-Y.autoLevelRate*e,Y.autoLevelRate*e);let n=Math.round(this.flipDeg/360)*360-this.flipDeg;this.flipDeg+=xd(n,-Y.autoLevelRate*e,Y.autoLevelRate*e)}for(let e of this.course.features)if(!(e.type!==`kicker`&&e.type!==`rings`||e.triggered)&&this.s>=e.s&&this.s<=e.s+e.length+2&&Math.abs(this.u-e.u)<=e.width*.7){let t=xd((this.s-e.s)/e.length,0,1),n=t*t*e.lipHeight;if(this.h<=n+.85){if(this.h=n,t>=.72){e.triggered=!0;let t=e.launchVy*o.kickerMul;this.vy=Math.max(this.vy,t),this.emit(`kickerLaunch`,{feature:e.type});return}this.vy=Math.max(this.vy,6.5)}}if(this.vy<3.5&&this.h<=4.6){let t=this.vehicle===`board`,n=t?4.8:3.8,r=t?6.6:5;for(let i of this.course.features)if(i.type===`rail`&&i!==this.activeRail&&this.s>=i.s-10&&this.s<=i.sEnd-2){let a=this._railUAt(i,Math.max(i.s,this.s)),o=a-this.u;if(Math.abs(o)<r&&this.vy<2&&(this.u+=o*Math.min(1,e*(t?7.5:5))),this.vy<2.2&&this.s>=i.s-2&&Math.abs(this.u-a)<n&&this.h<=i.height+1.9&&this.h>=i.height-1.3){this._awardAirTrick(`clean`),this._enterRail(i);return}}}s.inChasm&&this.h<-10?(this._triggerWipeout(`CHASM DROP — AUTO-CHUTE!`),this.over||(this.s=Math.max(this.s+6,s.gapEnd+6),this.u=0,this.h=4,this.vy=4,this.vehicle=`wing`,this.course.update(this.s))):!s.inChasm&&this.h<=0&&(this.h=0,this.vy=0,this._finishLanding(!1))}_finishLanding(e){if(e){this.mode=`ground`,(this.grabT>.1||this.uberInAir)&&this._awardAirTrick(`clean`),this.spinDeg=0,this.flipDeg=0,this.wingPitch=0,this.emit(`landClean`,{stomped:!1,wing:!0});return}let t=Math.abs(Sd(this.flipDeg)),n=(this.spinDeg%180+180)%180,r=Math.min(n,180-n),i=Sd(this.spinDeg),a=Math.abs(i)>110&&this.accumSpinDeg>=120;if(t>Y.sketchyLandingDeg&&this.airT>.35&&this.apexActiveT<=0){this._triggerWipeout(`BAD LANDING!`);return}let o=t<=Y.cleanLandingDeg&&r<=54||this.apexActiveT>0?`clean`:`sketchy`;this.mode=`ground`,this.spinDeg=0,this.flipDeg=0,a&&(this.fakieT=.55,this.fakieYaw=(i>=0?1:-1)*Math.PI),this._awardAirTrick(o),o===`clean`?(this.stomping?(this.stompChain=Math.min(4,this.stompChain+1),this.speed=Math.min(Y.maxSpeed,this.speed+10),this._addBoost(.18),this.emit(`stomp`,{chain:this.stompChain})):this.vehicle===`bike`?(this.stompChain=0,this.speed=Math.min(Y.maxSpeed,this.speed+7)):(this.stompChain=0,this.speed=Math.min(Y.maxSpeed,this.speed+3.5)),this.vehicle===`bike`&&(this.stomping&&(this.speed=Math.min(Y.maxSpeed,this.speed+7)),this._addComboPoints(ud.bikePump,`PUMP BOOST!`,0),this._addBoost(.1),this.emit(`bikePump`,{speed:this.speed,bonus:ud.bikePump})),this.emit(`landClean`,{stomped:this.stomping})):(this.stompChain=0,this.speed=Math.max(Y.minSpeed,this.speed*.84),this.emit(`landSketchy`)),this.stomping=!1,this.grabbing=!1,this.uberInAir=!1}_awardAirTrick(e){let t=this.grabT>=.45,n=`${this.vehicle}_${Math.round(this.accumSpinDeg/180)}_${this.flipCount}_${this.grabObj?.id||``}`,{freshness:r,mul:i}=this.fresh.evaluate(this.accumSpinDeg>=140||this.flipCount!==0||this.grabObj?n:``),a=this.vehicle===`board`&&this.airFromRail&&this.accumSpinDeg>=140,o=bd({vehicleId:this.vehicle,spinDeg:this.accumSpinDeg,flipCount:this.flipCount,grabName:this.grabObj?.name||``,grabDuration:this.grabT,tweaked:t,uberDone:this.uberInAir,perfectPop:this.perfectPopAir,stomped:this.stomping,railSpinOut:a,landingQuality:e,freshMul:i});if(this.airFromRail=!1,o.points<=0)return;this.tricksLanded++;let s=+(Math.abs(this.flipCount)>=1)+ +(this.accumSpinDeg>=300)+ +!!this.grabObj+ +!!a+(this.uberInAir?3:0);this._addComboPoints(o.points,o.title,Math.max(1,s));let c=Math.round(Math.abs(this.accumSpinDeg)/180)*180;c>=540&&this._progressLiveCall(`SPIN_540`,1),a&&this.emit(`railSpinOut`,{spinDeg:c,bonus:ud.railSpinOut}),this._addBoost(xd(o.points/5500,.06,.38)),this.apexActiveT<=0&&this._addApex(xd(o.points/4200,.06,.34)),this.uberInAir&&!this.uberRepairedThisApex&&this.shields<Y.maxShields&&(this.uberRepairedThisApex=!0,this.shields++,this.emit(`shieldRepair`,{shields:this.shields,source:`ÜBER TRICK!`})),o.points>this.bestTrickPts&&(this.bestTrickPts=o.points,this.bestTrickName=o.title),this.emit(`trickLanded`,{title:o.title,points:o.points,freshness:r,quality:e,uber:this.uberInAir,comboPts:this.comboPts,comboMult:this.comboMult})}_checkWorldInteractions(e,t){let n=this.getVehicleSpec().smashNatural||this.boosting||this.apexActiveT>0;for(let t of this.course.features)if(!(t.sEnd<this.s-10||t.s>this.s+25)){if(t.type===`rings`&&t.rings){for(let n of t.rings)if(!n.collected&&e<=n.s+3&&this.s>=n.s-3){let e=this.u-n.u,t=this.h-n.h;Math.hypot(e,t)<=n.radius+1.8&&(n.collected=!0,this.ringsPassed++,this._addComboPoints(ud.ringPass,`SKY RING!`,1),this._addBoost(.22),this._addApex(.16),this.speed=Math.min(Y.maxSpeed,this.speed+6),this.vy=Math.max(this.vy,6.5),this._progressLiveCall(`RINGS_2`,1),this.emit(`ringPass`,{ring:n}))}}if(t.type===`smash`&&t.crates){for(let e of t.crates)if(!e.smashed&&Math.abs(this.s-e.s)<2.6&&Math.abs(this.u-e.u)<2.4&&this.h<2.2){if(n){e.smashed=!0,this.cratesSmashed++;let t=ud.smashCrate,n=e.isRepairShard?`REPAIR SMASH!`:`CRATE SMASH!`,r=3.5;this.vehicle===`bike`&&(this.smashChain=Math.min(4,this.smashChain+1),this.smashChainT=Y.smashChainWindow,t=ud.smashCrate*this.smashChain,r=4,this.smashChain>=2&&(n=`SMASH RAMPAGE ${this.smashChain}×!`)),this._addComboPoints(t,n,1),this._addBoost(.22),this._addApex(.11),this.speed=Math.min(Y.maxSpeed,this.speed+r),e.isRepairShard&&this._collectRepairShard(),this._progressLiveCall(`SMASH_3`,1),this.emit(`crateSmash`,{crate:e,repair:e.isRepairShard,smashChain:this.smashChain})}else if(this.invulnT<=0){e.smashed=!0,this._triggerWipeout(`SMASHED BARRIER! USE BIKE [3] OR BOOST`);return}}}if(t.type===`pipe`&&t.stars)for(let e of t.stars)e.collected||Math.abs(this.s-e.s)<3.4&&Math.abs(this.u-e.u)<3.5&&Math.abs(this.h-e.h)<3.4&&(e.collected=!0,this._addComboPoints(ud.starCollect,`MULTIPLIER STAR ★`,1),this._addBoost(.14),this._addApex(.12),this.emit(`starCollect`,{star:e}))}for(let t of this.course.chasmLaunchers)for(let n of t.rings)if(!n.collected&&e<=n.s+3.5&&this.s>=n.s-3.5){let e=this.u-n.u,t=this.h-n.h;Math.hypot(e,t)<=n.radius+2.2&&(n.collected=!0,this.ringsPassed++,this._addComboPoints(ud.ringPass*1.25,`CHASM SKY RING!`,2),this._addBoost(.28),this._addApex(.18),this.vy=Math.max(this.vy,5),this.speed=Math.min(Y.maxSpeed,this.speed+6),this._progressLiveCall(`RINGS_2`,1),this.emit(`ringPass`,{ring:n,chasm:!0}))}for(let e of this.course.pickups)e.collected||Math.abs(this.s-e.s)<2.8&&Math.abs(this.u-e.u)<2.5&&this.h<3.2&&(e.collected=!0,this.score+=ud.shardCollect,this.comboPts>0&&(this.comboClock=Math.min(Y.comboWindow,this.comboClock+.35)),this._addBoost(.05),this._addApex(.025),this.emit(`shardCollect`,{pickup:e}));for(let t of this.course.slalomGates||[])if(!(t.passed||t.missed)){if(e<=t.s+2.5&&this.s>=t.s-2.5){let e=(t.width||6)*.55;if(Math.abs(this.u-t.u)<=e&&this.h<(t.height||6)){t.passed=!0,this.slalomStreak++,this.slalomGatesPassed++;let e=this.getVehicleSpec(),n=Math.round(ud.slalomGate*(e.slalomBonus||1)),r=this.vehicle===`ski`;r&&(this.speed=Math.min(Y.maxSpeed,this.speed+7.5),this.carveFlow=Math.min(3,this.carveFlow+1),this.carveFlowT=Y.carveFlowWindow);let i=r?this.slalomStreak>=3?`SUPER-G ${this.slalomStreak}×!`:`SKI SLALOM +45%!`:this.slalomStreak>=3?`SLALOM ${this.slalomStreak}×!`:`SLALOM GATE!`;this._addComboPoints(n,i,1),this._addBoost(r?.22:.15),this._addApex(r?.08:.06),this.emit(`slalomGate`,{gate:t,streak:this.slalomStreak,ski:r})}}else this.s>t.s+4&&(t.missed=!0,this.slalomStreak=0)}for(let e of this.course.pads||[])if(!(this.s<e.s||this.s>e.s+e.length)&&!(Math.abs(this.u-e.u)>e.width*.55||this.h>1.8)){if(e.kind===`turbo`&&!e.triggered)e.triggered=!0,this.speed=Math.min(Y.maxSpeed,this.speed+14),this._addBoost(.22),this._addApex(.08),this._addComboPoints(550,`TURBO PAD!`,1),this.emit(`turboPad`,{pad:e});else if(e.kind===`butter`){if(this.manualing&&!e.butterAwarded){e.butterAwarded=!0,e.triggered=!0;let t=this.vehicle===`board`,n=t?900:650;this._addComboPoints(n,t?`BUTTER PAD ×2!`:`MANUAL PAD!`,2),this._addBoost(.24),this._addApex(.1),this.emit(`butterPad`,{pad:e,manual:!0})}else e.triggered||(e.triggered=!0,this.comboClock=Math.max(this.comboClock,Y.comboWindow*.85),this._addBoost(.1),this._addComboPoints(250,`FLOW PAD!`,0),this.emit(`butterPad`,{pad:e,manual:!1}))}}for(let t of this.course.skyEvents||[])if(!t.triggered&&e<=t.s+3.5&&this.s>=t.s-3.5){let e=Math.abs(this.u-t.u),n=Math.abs(this.h-t.h);t.kind===`thermal`&&e<=t.radius&&this.h>=-6&&this.h<=28?(t.triggered=!0,this.vy=Math.max(this.vy,14),this.wingLaunchAssistT=Math.max(this.wingLaunchAssistT,.55),this.speed=Math.min(Y.maxSpeed,this.speed+8),this._addComboPoints(650,`THERMAL LIFT!`,1),this._addBoost(.28),this._addApex(.1),this.emit(`thermalLift`,{event:t})):t.kind===`needle`&&e<=t.gapWidth*.5&&n<=6.2?(t.triggered=!0,this.proximityHeat=Math.min(4,Math.max(2,this.proximityHeat+1)),this.speed=Math.min(Y.maxSpeed,this.speed+10),this._addComboPoints(1100,`THREAD THE NEEDLE!`,2),this._addBoost(.25),this._addApex(.14),this.emit(`needleThread`,{event:t})):t.kind===`target`&&e<=t.radius&&n<=t.radius&&(t.triggered=!0,this.speed=Math.min(Y.maxSpeed,this.speed+8),this._addComboPoints(750,`SKY TARGET POP!`,1),this._addBoost(.2),this._addApex(.1),this.emit(`skyTargetPop`,{event:t}))}for(let e of this.course.obstacles){if(e.smashed)continue;let t=Math.abs(this.s-e.s);if(t>3.5)continue;let r=Math.abs(this.u-e.u),i=e.height;if(t<1.8&&r<e.radius+.55&&this.h<i-.3){if(this.apexActiveT>0||e.destructible&&n){e.smashed=!0,this.cratesSmashed++;let t=ud.smashCrate,n=`APEX SMASH!`;this.vehicle===`bike`&&(this.smashChain=Math.min(4,this.smashChain+1),this.smashChainT=Y.smashChainWindow,t=ud.smashCrate*this.smashChain,this.speed=Math.min(Y.maxSpeed,this.speed+4),this.smashChain>=2&&(n=`SMASH RAMPAGE ${this.smashChain}×!`)),this._addComboPoints(t,n,1),this._addBoost(.16),this._progressLiveCall(`SMASH_3`,1),this.emit(`crateSmash`,{obstacle:e,smashChain:this.smashChain})}else if(this.invulnT<=0){e.smashed=!0,this._triggerWipeout(`OBSTACLE COLLISION!`);return}}else!e.nearMissed&&t<2.2&&r<e.radius+Y.nearMissDist&&this.h<i+1.2&&(e.nearMissed=!0,this._addComboPoints(ud.nearMiss,`CLOSE CALL!`,1),this._addBoost(.14),this._addApex(.09),this.emit(`nearMiss`,{obstacle:e}))}}_initRivals(){if(!this.massDrop){let e=[38,68,102,138],t=[-7.2,6.2,-3.5,8.2];this.rivals=ld.map((n,r)=>({id:n.id,name:n.name,vehicle:n.vehicle,baseVehicle:n.vehicle,color:n.color,s:e[r],u:t[r],h:0,vu:0,speed:34+r*2.2,laneTargetU:t[r],tier:r/Math.max(1,ld.length-1),overtaken:!1,downedT:0}));return}let e=Math.max(4,this.packSize-1),t=[`KAI`,`NOVA`,`BLITZ`,`VEX`,`ASH`,`ROK`,`JET`,`ZED`,`NYX`,`ACE`,`FLUX`,`SOL`,`RUSH`,`KIRA`,`MAV`,`ECHO`,`TORQ`,`ZANE`,`LYRA`,`DRIFT`,`APEX`,`PULSE`,`VIBE`,`STRIX`],n=[`#38f57b`,`#ff2e93`,`#00d4ff`,`#ffc400`,`#ff6b2b`,`#b967ff`,`#10e88a`,`#ff4d6d`,`#38bdf8`,`#facc15`,`#fb923c`,`#e879f9`],r=[`board`,`ski`,`bike`,`board`,`ski`],i=ed.halfWidth-2.4;this.rivals=[];for(let a=0;a<e;a++){let o=a/Math.max(1,e-1),s=o**1.48,c=((a*73+this.seed*17)%100/100-.5)*10,l=-4+s*520+c,u=(((a*.61803398875+this.seed%19*.05)%1+1)%1*2-1)*i;Math.abs(l)<12&&Math.abs(u)<2.4&&(u=u>=0?3.2:-3.2);let d=r[(a+this.seed)%r.length],f=this.terrain.getZoneInfo(Math.max(0,l)),p=f.zone&&f.zone.exclusive?f.zone.exclusive:d,m=td[p]||td.board;this.rivals.push({id:a,name:`${t[a%t.length]}-${String(a+1).padStart(2,`0`)}`,vehicle:p,baseVehicle:d,color:n[a%n.length],s:l,u,h:p===`wing`?6.2+a%5*1.1:0,vu:0,speed:m.baseTopSpeed*(.86+o*.36),laneTargetU:u,tier:o,boosting:!1,overtaken:l<0,downedT:0})}}_updateRacePosition(){let e=0;for(let t=0;t<this.rivals.length;t++)this.rivals[t].s>this.s&&e++;this.racePos=1+e,this.racePos<this.bestRacePos&&(this.bestRacePos=this.racePos)}_stepRivals(e,t){this.bumpCooldownT>0&&(this.bumpCooldownT=Math.max(0,this.bumpCooldownT-e));let n=this.massDrop,r=ed.halfWidth-2.2;for(let i=0;i<this.rivals.length;i++){let a=this.rivals[i],o=a.s,s=this.terrain.getChasmInfo(a.s);if(!a.isHuman){if(a.downedT>0)a.downedT=Math.max(0,a.downedT-e),a.boosting=!1,a.speed=Math.max(12,a.speed-25*e),a.s+=a.speed*e,a.h=Math.max(0,a.h-10*e);else{let t=this.terrain.getBiomeInfo(Math.max(0,a.s)),o=this.terrain.getZoneInfo(Math.max(0,a.s)).zone,c=a.s-this.s;if(s.inChasm||s.upcomingDist!==null&&s.upcomingDist<22){a.vehicle=`wing`;let t=6.6+a.id%5*.95;a.h+=(t-a.h)*Math.min(1,e*5)}else if(n&&o&&o.exclusive===`wing`){a.vehicle=`wing`;let t=5.5+a.id%6*1.35+Math.sin(this.time*1.4+a.id)*1.1;a.h+=(t-a.h)*Math.min(1,e*4)}else{a.vehicle=n&&o&&o.exclusive?o.exclusive:a.baseVehicle||(ld[i]?ld[i].vehicle:`board`);let t=0;if(c>-30&&c<180)for(let e=0;e<this.course.features.length;e++){let n=this.course.features[e];if(a.s>=n.s&&a.s<=n.sEnd&&Math.abs(a.u-n.u)<3.2){if(n.type===`rail`)t=n.height;else if(n.type===`kicker`){let e=xd((a.s-n.s)/n.length,0,1);t=e*e*n.lipHeight}break}}a.h+=(t-a.h)*Math.min(1,e*8)}let l;if(n){let e=td[a.vehicle]||td.board,n=.88+a.tier*.44,r=Math.sin(this.time*.65+a.id*1.3)*2.6;l=e.baseTopSpeed*n+(t.tier-1)*3+r;let i=(this.time+a.id*1.93)%(a.tier>.72?6.8:9.4),o=a.tier>.35&&i<(a.tier>.72?2.8:1.8);if(a.boosting=o,o&&(l+=a.tier>.72?12.5:7.5),l=Math.min(l,e.boostTopSpeed*(.94+a.tier*.08)),c>420)l*=.94;else if(a.tier>=.72&&c<0&&c>-75){let t=this.speed*(o?1.05:.99);l=Math.max(l,Math.min(e.boostTopSpeed*1.02,t))}}else a.boosting=!1,l=35+i*2.1+(t.tier-1)*3,c>95?l*=.85:c<-12&&(l=Math.max(l,this.speed*.82));a.speed+=(l-a.speed)*Math.min(1,e*(n?3.2:2.4)),a.s+=a.speed*e;let u=a.u;if(n){let t=Math.floor((this.time*.85+a.id*1.37)/2.8),n=Math.sin(t*12.9898+a.id*78.233+this.seed)*43758.5453;a.laneTargetU=((n-Math.floor(n))*2-1)*(r-.6),a.u+=(a.laneTargetU-a.u)*Math.min(1,e*1.9)}else{let t=(Math.floor((this.time+i*1.7)/3.2)+i+this.seed)%3;a.laneTargetU=ed.laneX[Math.abs(t)],a.u+=(a.laneTargetU-a.u)*Math.min(1,e*2.6)}a.u=xd(a.u,-r,r),a.vu=e>0?(a.u-u)/e:0}}if(!n&&a.s<this.s-45){let e=95+(a.id*37+Math.floor(Math.abs(this.s)))%56;a.s=this.s+e,a.u=ed.laneX[(a.id+Math.floor(this.time))%3],a.laneTargetU=a.u,a.h=0,a.speed=Math.max(34,this.speed*.86),a.overtaken=!1,a.downedT=0}else{if(a.downedT<=0&&Math.abs(this.s-a.s)<2.4&&Math.abs(this.u-a.u)<1.9&&Math.abs(this.h-a.h)<2.2){let e=this.u>=a.u?1:-1;this.boosting||this.apexActiveT>0||this.vehicle===`bike`?(a.downedT=2.5,a.overtaken=!0,this.rivalsTakedown++,this._addComboPoints(ud.rivalTakedown,`TAKEDOWN ${a.name}!`,2),this._addApex(.2),this._addBoost(.2),this._progressLiveCall(`OVERTAKE_2`,1),this.emit(`rivalTakedown`,{rival:a,name:a.name,massDrop:n,isHuman:!!a.isHuman,dir:-e})):(!n||this.bumpCooldownT<=0)&&(this.vu+=e*(n?4.5:10),a.u=xd(a.u-e*1.4,-r,r),n&&(this.bumpCooldownT=.45),this.emit(`rivalBump`,{rival:a,name:a.name,dir:e,massDrop:n}))}if(n&&a.overtaken&&a.s>this.s+6&&(a.overtaken=!1),!a.overtaken&&a.downedT<=0&&t<o&&this.s>=a.s&&Math.abs(this.u-a.u)<(n?18:12)){a.overtaken=!0,this.rivalsOvertaken++;let e=n?Math.round(ud.rivalOvertake*.45):ud.rivalOvertake;this._addComboPoints(e,`OVERTAKE ${a.name}!`,+!n),this._addBoost(n?.05:.12),this._progressLiveCall(`OVERTAKE_2`,1),this.emit(`rivalOvertake`,{rival:a,name:a.name,massDrop:n,racePos:this.racePos,totalRiders:this.totalRiders})}}}this.slipstreamCooldownT>0&&(this.slipstreamCooldownT=Math.max(0,this.slipstreamCooldownT-e));let i=null;if(this.mode===`ground`||this.vehicle===`wing`)for(let e=0;e<this.rivals.length;e++){let t=this.rivals[e];if(t.downedT>0)continue;let n=t.s-this.s;if(n>=4&&n<=24&&Math.abs(t.u-this.u)<=2.8&&Math.abs((t.h||0)-this.h)<=3.5){i=t;break}}i&&this.slipstreamCooldownT<=0?(this.slipstreamActive=!0,this.slipstreamT+=e,this._addBoost(.08*e),this.speed=Math.min(Y.maxSpeed,this.speed+4.5*e),this.slipstreamT>=1.15&&(this.slipstreamT=0,this.slipstreamActive=!1,this.slipstreamCooldownT=3.5,this.speed=Math.min(Y.maxSpeed,this.speed+11),this._addBoost(.18),this._addApex(.08),this._addComboPoints(650,`SLIPSTREAM SLINGSHOT!`,1),this.emit(`slipstreamBurst`,{name:i.name,isHuman:!!i.isHuman}))):(this.slipstreamActive=!1,this.slipstreamT=Math.max(0,this.slipstreamT-e*1.4));let a=this.racePos;this._updateRacePosition(),n&&this.racePos<a&&(this.racePos===1&&a>1?this.emit(`raceMilestone`,{pos:1,total:this.totalRiders,label:`1ST PLACE! LEADER!`}):this.racePos<=3&&a>3?this.emit(`raceMilestone`,{pos:this.racePos,total:this.totalRiders,label:`PODIUM · TOP 3!`}):this.racePos<=10&&a>10&&this.emit(`raceMilestone`,{pos:this.racePos,total:this.totalRiders,label:`TOP 10 PACK!`}))}_stepLiveCalls(e,t){if(this.liveCall)this.liveCall.completed?(this._liveCallClearT-=e,this._liveCallClearT<=0&&(this.liveCall=null)):this.s>=this.liveCall.expiresS&&(this.emit(`liveCallExpired`,{id:this.liveCall.id,title:this.liveCall.title}),this.liveCall=null,this._nextLiveCallS=Math.max(this._nextLiveCallS,this.s+80));else if(this.s>=this._nextLiveCallS){let e;e=t.id===`canyon`?[`SMASH_3`,`MANUAL_2S`,`OVERTAKE_2`,`PERFECT_SWAP`]:t.id===`chasm`?[`RINGS_2`,`PERFECT_SWAP`,`OVERTAKE_2`]:[`SPIN_540`,`MANUAL_2S`,`OVERTAKE_2`,`PERFECT_SWAP`,`SMASH_3`,`RINGS_2`];let n=cd[e[this._liveCallSeq++%e.length]];this.liveCall={id:n.id,title:n.title,target:n.target,progress:0,rewardPts:n.rewardPts,completed:!1,expiresS:this.s+Y.liveCallDurationS},this._nextLiveCallS=this.s+Y.liveCallIntervalS,this.emit(`liveCallStart`,{...this.liveCall})}}_progressLiveCall(e,t=1){this.liveCall&&!this.liveCall.completed&&this.liveCall.id===e&&(this.liveCall.progress=Math.min(this.liveCall.target,this.liveCall.progress+t),this.liveCall.progress>=this.liveCall.target&&(this.liveCall.completed=!0,this._liveCallClearT=1.5,this.liveCallsCompleted++,this._addComboPoints(this.liveCall.rewardPts,`CALL: ${this.liveCall.title}`,2),this._addApex(.28),this._collectRepairShard(),this.emit(`liveCallComplete`,{id:this.liveCall.id,title:this.liveCall.title,rewardPts:this.liveCall.rewardPts})))}_collectRepairShard(){this.repairShards++,this.repairShards>=Y.shardsForShield&&(this.repairShards=0,this.shields<Y.maxShields?(this.shields++,this.emit(`shieldRepair`,{shields:this.shields,source:`SHARD REPAIR!`})):this._addComboPoints(1500,`MAX SHIELD BONUS!`,2))}_addComboPoints(e,t,n=0){let r=this.apexActiveT>0?Y.apexScoreMul:1,i=Math.round(e*r);this.comboPts+=i,this.currentZoneScore=(this.currentZoneScore||0)+i,n>0&&(this.comboMult=Math.min(Y.maxMultiplier,this.comboMult+n)),this.comboClock=Y.comboWindow,t&&(this.comboTricks.push(t),this.comboTricks.length>5&&this.comboTricks.shift())}_bankCombo(){if(this.comboPts<=0)return;let e=Math.round(this.comboPts*this.comboMult);this.score+=e,this.currentZoneScore=(this.currentZoneScore||0)+Math.max(0,e-this.comboPts),e>this.bestCombo&&(this.bestCombo=e),this.emit(`comboBank`,{total:e,base:this.comboPts,mult:this.comboMult}),this.comboPts=0,this.comboMult=1,this.comboClock=0,this.comboTricks=[]}awardRevengeBonus(e=`RIVAL`){this._addComboPoints(2500,`REVENGE vs ${e}!`,1),this._addBoost(.22),this._addApex(.14),this.emit(`nemesisRevenge`,{name:e,points:2500})}applyNetworkShove(e=`RIVAL`,t=1,n=`shove`){if(this.over||this.mode===`wipeout`)return;let r=t>=0?1:-1,i=n===`apexWave`;this.vu+=r*(i?14:11),this.speed=Math.max(Y.minSpeed+6,this.speed-(i?9:12)),this.emit(`networkShoved`,{fromName:e,dir:r,kind:n})}_addBoost(e){this.boost=Math.min(1,this.boost+e)}_addApex(e){if(this.apexActiveT>0)return;let t=this.apex>=.99;this.apex=Math.min(1,this.apex+e),!t&&this.apex>=.99&&this.emit(`apexReady`)}_triggerWipeout(e=`WIPEOUT!`){let t=this.comboPts*this.comboMult;this._clearManual(),this.comboPts=0,this.comboMult=1,this.comboClock=0,this.comboTricks=[],this.activeRail=null,this.activePipe=null,this.grabbing=!1,this.stomping=!1,this.uberInAir=!1,this.airFromRail=!1,this.carveFlow=0,this.smashChain=0,this.diveEnergy=0,this.wingPitch=0,this.shields=Math.max(0,this.shields-1),this.emit(`wipeout`,{reason:e,dropped:t,shieldsLeft:this.shields}),this.shields<=0?(this.over=!0,this.mode=`wipeout`,this.emit(`gameOver`,this.getSummary())):(this.mode=`wipeout`,this.wipeoutT=Y.wipeoutDuration,this.invulnT=Y.invulnAfterWipeout)}getSummary(){let e=this.score+Math.round(this.comboPts*this.comboMult),t=e>=12e4?`APEX LEGEND`:e>=6e4?`GOLD`:e>=25e3?`SILVER`:`BRONZE`;return{score:e,distance:Math.round(this.s),bestCombo:this.bestCombo,bestTrickPts:this.bestTrickPts,bestTrickName:this.bestTrickName,tricksLanded:this.tricksLanded,perfectSwaps:this.perfectSwaps,cratesSmashed:this.cratesSmashed,ringsPassed:this.ringsPassed,rivalsOvertaken:this.rivalsOvertaken,rivalsTakedown:this.rivalsTakedown,liveCallsCompleted:this.liveCallsCompleted,slalomGatesPassed:this.slalomGatesPassed,massDrop:this.massDrop,racePos:this.racePos,bestRacePos:this.bestRacePos,totalRiders:this.totalRiders,medal:t}}getVehiclePassiveHud(){return this.vehicle===`board`?{label:this.manualing?`NOSE BUTTER`:`RAIL & GRAB +35%`,value:this.manualing?`LINKING!`:`FREESTYLE`,progress:this.manualing||this.mode===`rail`?1:.35,color:`#00d4ff`,active:this.manualing||this.mode===`rail`}:this.vehicle===`ski`?{label:`CARVE FLOW`,value:`${this.carveFlow}/3`,progress:this.carveFlow/3,color:`#ffe12b`,active:this.carveFlow>0}:this.vehicle===`bike`?{label:this.smashChain>0?`SMASH RAMPAGE`:`DIRT PUMP`,value:this.smashChain>0?`×${this.smashChain}`:this.manualing?`WHEELIE!`:`READY`,progress:this.smashChain>0?Math.min(1,this.smashChain/4):this.manualing?1:.4,color:`#ff6d24`,active:this.smashChain>0||this.manualing}:{label:this.proximityActive?`PROX HEAT ×${this.proximityHeat}`:`DIVE FLARE`,value:this.proximityActive?`SKIMMING!`:`${Math.round(this.diveEnergy*100)}%`,progress:this.proximityActive?this.proximityHeat/4:this.diveEnergy,color:`#10e88a`,active:this.proximityActive||this.diveEnergy>.1}}};function wd(e,t){let n=document.createElement(`canvas`);return n.width=e,n.height=t,n}function Td(e){let t=e>>>0;return()=>{t|=0,t=t+0x6d2b79f5|0;let e=Math.imul(t^t>>>15,1|t);return e=e+Math.imul(e^e>>>7,61|e)^e,((e^e>>>14)>>>0)/4294967296}}function Ed(){let t=wd(512,512),n=t.getContext(`2d`),r=Td(4091);n.fillStyle=`#f3f5f8`,n.fillRect(0,0,512,512);for(let e=0;e<512;e+=8){let t=n.createLinearGradient(e,0,e+8,0);t.addColorStop(0,`rgba(170, 188, 210, 0.16)`),t.addColorStop(.35,`rgba(255, 255, 255, 0.34)`),t.addColorStop(.7,`rgba(235, 242, 250, 0.08)`),t.addColorStop(1,`rgba(155, 175, 200, 0.18)`),n.fillStyle=t,n.fillRect(e,0,8,512)}for(let e=0;e<65;e++){let e=r()*512,t=r()*512,i=45+r()*110,a=1.5+r()*3.5;n.fillStyle=r()>.5?`rgba(255,255,255,0.22)`:`rgba(150,168,192,0.12)`,n.fillRect(e,t,a,i)}for(let e=0;e<3600;e++){let t=r()*512,i=r()*512,a=r();a>.86?(n.fillStyle=`rgba(255, 255, 255, 0.72)`,n.fillRect(t,i,2,2)):a>.45?(n.fillStyle=`rgba(255, 255, 255, 0.24)`,n.fillRect(t,i,2+e%4,4+e%10)):(n.fillStyle=`rgba(135, 150, 172, 0.11)`,n.fillRect(t,i,2+e%4,3+e%9))}n.fillStyle=`rgba(255, 255, 255, 0.26)`,n.fillRect(0,0,10,512),n.fillRect(502,0,10,512);let i=new qi(t);return i.wrapS=e,i.wrapT=e,i.repeat.set(3,18),i.colorSpace=ze,i.anisotropy=8,i}function Dd(){let t=wd(512,512),n=t.getContext(`2d`),r=Td(8123);n.fillStyle=`#808080`,n.fillRect(0,0,512,512);for(let e=0;e<512;e+=8){let t=n.createLinearGradient(e,0,e+8,0);t.addColorStop(0,`#4a4a4a`),t.addColorStop(.45,`#d6d6d6`),t.addColorStop(.85,`#686868`),t.addColorStop(1,`#4a4a4a`),n.fillStyle=t,n.fillRect(e,0,8,512)}for(let e=0;e<90;e++){let e=r()*512,t=r()*512,i=18+r()*44,a=4+r()*10;n.fillStyle=r()>.5?`rgba(225,225,225,0.22)`:`rgba(55,55,55,0.22)`,n.fillRect(e,t,i,a)}for(let e=0;e<4800;e++){let t=r()*512,i=r()*512;n.fillStyle=r()>.5?`rgba(255,255,255,0.28)`:`rgba(25,25,25,0.26)`,n.fillRect(t,i,2,2+e%4)}let i=new qi(t);return i.wrapS=e,i.wrapT=e,i.repeat.set(3,18),i.anisotropy=8,i}function Od(){let t=wd(256,256),n=t.getContext(`2d`),r=Td(9973);n.fillStyle=`#b8b8b8`,n.fillRect(0,0,256,256);for(let e=0;e<256;e+=8)n.fillStyle=`rgba(130,130,130,0.45)`,n.fillRect(e+2,0,3,256);for(let e=0;e<950;e++){let e=r()*256,t=r()*256;n.fillStyle=r()>.35?`#353535`:`#e0e0e0`,n.fillRect(e,t,2,2)}let i=new qi(t);return i.wrapS=e,i.wrapT=e,i.repeat.set(3,18),i}function kd(e=0){let t=wd(512,256),n=t.getContext(`2d`),r=Td(1337+e*211),i=[{base:`#a93c1e`,dark:`#6b2210`,light:`#d6603b`,g1:`#00f0ff`,g2:`#ff2e93`,g3:`#ffe12b`,tag:`APEX`},{base:`#1d456b`,dark:`#0f2740`,light:`#356da1`,g1:`#ff6d24`,g2:`#ffe12b`,g3:`#10ff96`,tag:`SHRED`},{base:`#344c3d`,dark:`#1c2c22`,light:`#53755f`,g1:`#ff3b8d`,g2:`#00e5ff`,g3:`#ffffff`,tag:`DROP`}],a=i[Math.abs(e)%i.length];n.fillStyle=a.base,n.fillRect(0,0,512,256);for(let e=24;e<488;e+=16){let t=n.createLinearGradient(e,0,e+16,0);t.addColorStop(0,a.dark),t.addColorStop(.22,a.light),t.addColorStop(.55,a.base),t.addColorStop(.85,a.dark),t.addColorStop(1,a.base),n.fillStyle=t,n.fillRect(e,18,16,220)}n.fillStyle=a.dark,n.fillRect(0,0,512,22),n.fillRect(0,234,512,22),n.fillStyle=a.light,n.fillRect(0,20,512,4),n.fillRect(0,232,512,3),n.fillStyle=a.dark,n.fillRect(0,0,24,256),n.fillRect(488,0,24,256),n.fillStyle=`#1b2028`;for(let e of[12,500])for(let t of[12,244])n.beginPath(),n.arc(e,t,5,0,Math.PI*2),n.fill();n.fillStyle=`rgba(245, 240, 228, 0.78)`,n.font=`bold 14px monospace`,n.fillText(`APXU 240891 [2]`,36,46),n.font=`10px monospace`,n.fillText(`MAX. GROSS  30,480 KG`,36,62),n.fillText(`TARE WGT     2,210 KG`,36,75),n.fillStyle=`#ffd23f`,n.fillRect(424,34,48,14),n.fillStyle=`#111111`,n.font=`bold 10px sans-serif`,n.fillText(`22G1`,435,45),n.save(),n.globalAlpha=.88;let o=n.createRadialGradient(270,142,12,270,142,145);o.addColorStop(0,a.g2),o.addColorStop(.55,`rgba(0,0,0,0.35)`),o.addColorStop(1,`rgba(0,0,0,0)`),n.fillStyle=o,n.fillRect(110,55,320,165),n.translate(272,148),n.rotate(-.07),n.textAlign=`center`,n.textBaseline=`middle`,n.font=`900 76px "Archivo Black", "Arial Black", sans-serif`,n.lineWidth=14,n.strokeStyle=`#0d1117`,n.strokeText(a.tag,4,4),n.lineWidth=8,n.strokeStyle=a.g3,n.strokeText(a.tag,0,0);let s=n.createLinearGradient(0,-40,0,36);s.addColorStop(0,a.g1),s.addColorStop(1,a.g2),n.fillStyle=s,n.fillText(a.tag,0,0),n.strokeStyle=a.g3,n.lineWidth=5,n.beginPath(),n.moveTo(-125,40),n.quadraticCurveTo(0,26,130,44),n.stroke(),n.restore();for(let e=24;e<488;e+=16)n.fillStyle=`rgba(0, 0, 0, 0.24)`,n.fillRect(e,22,3,212),n.fillStyle=`rgba(255, 255, 255, 0.14)`,n.fillRect(e+4,22,3,212);for(let e=0;e<420;e++){let e=r()*512,t=r()*256;n.fillStyle=t>200?`rgba(235, 245, 255, 0.22)`:r()>.5?`rgba(20, 14, 10, 0.18)`:`rgba(255, 255, 255, 0.1)`,n.fillRect(e,t,2+r()*6,1+r()*3)}let c=new qi(t);return c.colorSpace=ze,c.anisotropy=8,c}function Ad(){let e=wd(256,128),t=e.getContext(`2d`);t.fillStyle=`#808080`,t.fillRect(0,0,256,128);for(let e=12;e<244;e+=8){let n=t.createLinearGradient(e,0,e+8,0);n.addColorStop(0,`#202020`),n.addColorStop(.3,`#efefef`),n.addColorStop(.65,`#dcdcdc`),n.addColorStop(1,`#202020`),t.fillStyle=n,t.fillRect(e,10,8,108)}t.fillStyle=`#f0f0f0`,t.fillRect(0,0,256,10),t.fillRect(0,118,256,10);let n=new qi(e);return n.anisotropy=4,n}function jd(){let t=wd(256,256),n=t.getContext(`2d`),r=Td(5519);n.fillStyle=`#7e4e2a`,n.fillRect(0,0,256,256);for(let e=0;e<256;e+=32){let t=Math.floor((r()-.5)*26);n.fillStyle=`rgb(${128+t}, ${79+Math.floor(t*.7)}, ${42+Math.floor(t*.5)})`,n.fillRect(0,e,256,30);for(let t=0;t<18;t++){let t=e+r()*29;n.fillStyle=r()>.5?`rgba(42, 22, 8, 0.22)`:`rgba(210, 155, 96, 0.16)`,n.fillRect(0,t,256,1+r()*1.5)}n.fillStyle=`#361e0e`,n.fillRect(0,e+32-2,256,2)}let i=new qi(t);return i.wrapS=e,i.wrapT=e,i.colorSpace=ze,i}function Md(){let t=wd(256,256),n=t.getContext(`2d`),r=Td(7741),i=[`#9e3414`,`#d95b26`,`#f29544`,`#7d240c`,`#f7be74`,`#c7481c`,`#6e1f0b`,`#e87930`,`#b83d18`,`#f0a659`],a=0,o=0;for(;a<256;){let e=8+Math.floor(r()*18);n.fillStyle=i[o%i.length],n.fillRect(0,a,256,e),n.fillStyle=`rgba(42, 10, 4, 0.34)`,n.fillRect(0,a,256,2),n.fillStyle=`rgba(255, 232, 185, 0.24)`,n.fillRect(0,a+2,256,2);for(let t=0;t<5;t++)n.fillStyle=r()>.5?`rgba(255, 226, 175, 0.18)`:`rgba(55, 14, 6, 0.24)`,n.fillRect(0,a+r()*e,256,2);a+=e,o++}for(let e=0;e<80;e++)n.fillStyle=`rgba(58, 16, 6, 0.15)`,n.fillRect(r()*256,r()*256,2+r()*4,24+r()*54);let s=new qi(t);return s.wrapS=e,s.wrapT=e,s.colorSpace=ze,s.anisotropy=4,s}function Nd(n,r=`#101828`){let i=wd(256,512),a=i.getContext(`2d`);a.fillStyle=r,a.fillRect(0,0,256,512),a.fillStyle=`rgba(255,255,255,0.035)`;for(let e=0;e<512;e+=8)a.fillRect(20,e,216,2);a.fillStyle=n,a.fillRect(0,0,18,512),a.fillRect(238,0,18,512),a.fillStyle=`rgba(255,255,255,0.75)`,a.fillRect(14,0,4,512),a.fillRect(238,0,4,512),a.lineCap=`round`,a.lineJoin=`round`;for(let e=40;e<520;e+=92)a.strokeStyle=n,a.lineWidth=24,a.beginPath(),a.moveTo(46,e+48),a.lineTo(128,e),a.lineTo(210,e+48),a.stroke(),a.strokeStyle=`#ffffff`,a.lineWidth=7,a.beginPath(),a.moveTo(62,e+48),a.lineTo(128,e+10),a.lineTo(194,e+48),a.stroke();let o=new qi(i);return o.wrapS=t,o.wrapT=e,o.colorSpace=ze,o.anisotropy=8,o}function Pd(e,t,n){let r=wd(512,160),i=r.getContext(`2d`),a=i.createLinearGradient(0,0,0,160);a.addColorStop(0,`#192436`),a.addColorStop(.45,`#0c1320`),a.addColorStop(1,`#131d2d`),i.fillStyle=a,i.fillRect(0,0,512,160);for(let e=0;e<160;e+=2)i.fillStyle=e%4==0?`rgba(255,255,255,0.045)`:`rgba(0,0,0,0.08)`,i.fillRect(0,e,512,1);let o=i.createLinearGradient(90,0,420,160);o.addColorStop(0,`rgba(255,255,255,0)`),o.addColorStop(.5,`rgba(255,255,255,0.08)`),o.addColorStop(1,`rgba(255,255,255,0)`),i.fillStyle=o,i.fillRect(0,14,512,132),i.fillStyle=n,i.fillRect(0,0,512,15),i.fillRect(0,145,512,15),i.fillStyle=`rgba(255,255,255,0.7)`,i.fillRect(0,5,512,3),i.fillRect(0,150,512,3),i.save(),i.fillStyle=n;for(let e=0;e<3;e++)i.beginPath(),i.moveTo(14+e*22,145),i.lineTo(30+e*22,15),i.lineTo(42+e*22,15),i.lineTo(26+e*22,145),i.closePath(),i.fill(),i.beginPath(),i.moveTo(498-e*22,145),i.lineTo(482-e*22,15),i.lineTo(470-e*22,15),i.lineTo(486-e*22,145),i.closePath(),i.fill();i.restore(),i.fillStyle=`#94a3b8`;for(let e of[12,500])for(let t of[28,132])i.beginPath(),i.arc(e,t,4,0,Math.PI*2),i.fill();i.textAlign=`center`,i.textBaseline=`middle`,i.font=`900 54px "Archivo Black", "Arial Black", sans-serif`,i.fillStyle=`rgba(0, 0, 0, 0.65)`,i.fillText(e,259,71),i.fillStyle=`#ffffff`,i.fillText(e,256,68),i.font=`800 24px "Chakra Petch", sans-serif`,i.fillStyle=`rgba(0, 0, 0, 0.6)`,i.fillText(t,258,120),i.fillStyle=n,i.fillText(t,256,118);let s=new qi(r);return s.colorSpace=ze,s.anisotropy=8,s}function Fd(e=!1){let t=wd(256,256),n=t.getContext(`2d`),r=Td(e?3011:2049);n.fillStyle=e?`#0ea574`:`#c26b25`,n.fillRect(0,0,256,256),n.fillStyle=e?`#064e3b`:`#7a3f15`,n.fillRect(22,22,212,212);for(let t=22;t<234;t+=35){n.fillStyle=e?`rgba(16, 185, 129, ${.12+r()*.14})`:`rgba(217, 130, 52, ${.14+r()*.18})`,n.fillRect(22,t,212,33);for(let e=0;e<10;e++)n.fillStyle=r()>.5?`rgba(0,0,0,0.22)`:`rgba(255,225,180,0.12)`,n.fillRect(22,t+r()*32,212,1.5);n.fillStyle=`rgba(15, 8, 4, 0.65)`,n.fillRect(22,t+33,212,2)}n.save(),n.strokeStyle=e?`#34d399`:`#f59e0b`,n.lineWidth=26,n.beginPath(),n.moveTo(26,26),n.lineTo(230,230),n.moveTo(230,26),n.lineTo(26,230),n.stroke(),n.strokeStyle=e?`#065f46`:`#291508`,n.lineWidth=6,n.setLineDash([14,12]),n.beginPath(),n.moveTo(30,30),n.lineTo(226,226),n.moveTo(226,30),n.lineTo(30,226),n.stroke(),n.restore(),n.strokeStyle=e?`#a7f3d0`:`#f7cf62`,n.lineWidth=18,n.strokeRect(10,10,236,236),n.strokeStyle=`rgba(20, 12, 6, 0.55)`,n.lineWidth=3,n.strokeRect(20,20,216,216),n.fillStyle=`#1f2937`;for(let[e,t]of[[0,0],[224,0],[0,224],[224,224]])n.fillRect(e,t,32,32),n.fillStyle=`#cbd5e1`,n.beginPath(),n.arc(e+16,t+16,4,0,Math.PI*2),n.fill(),n.fillStyle=`#1f2937`;e&&(n.fillStyle=`rgba(0, 0, 0, 0.35)`,n.fillRect(113,77,36,108),n.fillRect(77,113,108,36),n.fillStyle=`#ffffff`,n.fillRect(110,74,36,108),n.fillRect(74,110,108,36));let i=new qi(t);return i.colorSpace=ze,i.anisotropy=4,i}function Id(e,t=`rgba(255,255,255,0)`){let n=wd(128,128),r=n.getContext(`2d`),i=r.createRadialGradient(64,64,4,64,64,62);i.addColorStop(0,e),i.addColorStop(.45,e),i.addColorStop(1,t),r.fillStyle=i,r.fillRect(0,0,128,128);let a=new qi(n);return a.colorSpace=ze,a}function Ld(){let e=wd(128,128),t=e.getContext(`2d`),n=t.createRadialGradient(64,64,18,64,64,60);n.addColorStop(0,`rgba(255, 220, 150, 0.0)`),n.addColorStop(.55,`rgba(255, 195, 110, 0.06)`),n.addColorStop(.76,`rgba(130, 235, 180, 0.22)`),n.addColorStop(.86,`rgba(255, 155, 95, 0.34)`),n.addColorStop(.95,`rgba(255, 210, 140, 0.08)`),n.addColorStop(1,`rgba(255, 210, 140, 0.0)`),t.fillStyle=n,t.fillRect(0,0,128,128);let r=new qi(e);return r.colorSpace=ze,r}function Rd(){let e=wd(512,512),t=e.getContext(`2d`),n=Td(6047);t.clearRect(0,0,512,512);for(let e=0;e<140;e++){let e=n()*Math.PI*2,r=Math.sqrt(n())*215,i=256+Math.cos(e)*r,a=256+Math.sin(e)*r,o=28+n()*68,s=t.createRadialGradient(i,a,o*.12,i,a,o),c=.16+n()*.2;s.addColorStop(0,`rgba(255, 255, 255, ${c})`),s.addColorStop(.55,`rgba(240, 248, 255, ${c*.55})`),s.addColorStop(1,`rgba(230, 242, 255, 0)`),t.fillStyle=s,t.beginPath(),t.arc(i,a,o,0,Math.PI*2),t.fill()}t.globalCompositeOperation=`destination-in`;let r=t.createRadialGradient(256,256,90,256,256,252);r.addColorStop(0,`rgba(255,255,255,0.92)`),r.addColorStop(.65,`rgba(255,255,255,0.68)`),r.addColorStop(1,`rgba(255,255,255,0)`),t.fillStyle=r,t.fillRect(0,0,512,512);let i=new qi(e);return i.colorSpace=ze,i}function zd(e,t){let n=0,r=.54,i=0,a=[4,9,17,29,49];for(let o=0;o<a.length;o++){let s=a[o],c=t*(o+1.43)+o*2.19,l=Math.sin(e*s+c)*.62+Math.cos(e*(s+1)-c*.73)*.38,u=1-Math.abs(l);n+=u*u*r,i+=r,r*=.52}return n/i}var Bd=class{constructor(e){this.group=new U,e.add(this.group),this.uniforms={uTop:{value:new W(`#0a4eb8`)},uMid:{value:new W(`#3b95ec`)},uHorizon:{value:new W(`#b8dfff`)},uSunDir:{value:new V(.42,.36,-.83).normalize()},uSunColor:{value:new W(`#fff6d8`)},uSunsetK:{value:0}};let t=new Po({uniforms:this.uniforms,side:1,depthWrite:!1,vertexShader:`
        varying vec3 vWorldDir;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldDir = normalize(position);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,fragmentShader:`
        uniform vec3 uTop;
        uniform vec3 uMid;
        uniform vec3 uHorizon;
        uniform vec3 uSunDir;
        uniform vec3 uSunColor;
        uniform float uSunsetK;
        varying vec3 vWorldDir;

        float hash21(vec2 p) {
          p = fract(p * vec2(123.34, 456.21));
          p += dot(p, p + 45.32);
          return fract(p.x * p.y);
        }

        float valueNoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          float a = hash21(i);
          float b = hash21(i + vec2(1.0, 0.0));
          float c = hash21(i + vec2(0.0, 1.0));
          float d = hash21(i + vec2(1.0, 1.0));
          return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
        }

        void main() {
          vec3 d = normalize(vWorldDir);
          float h = clamp(d.y, 0.0, 1.0);
          // Crisp alpine gradient that stays deep cobalt / twilight indigo in the upper sky
          vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.22, h));
          col = mix(col, uTop, smoothstep(0.16, 0.64, h));

          // Controlled solar glow & golden-hour horizon band (never whites-out the sky behind peaks!)
          vec3 sDir = normalize(uSunDir);
          float sunDot = max(dot(d, sDir), 0.0);
          float horizonBand = exp(-abs(d.y) * 9.0);
          col += uSunColor * pow(sunDot, 7.0) * (0.14 + uSunsetK * 0.32) * (0.35 + 0.65 * horizonBand);
          col += uSunColor * pow(sunDot, 36.0) * (0.28 + uSunsetK * 0.22);
          col += vec3(1.0, 0.99, 0.94) * pow(sunDot, 380.0) * 1.15;

          // Subtle high-altitude wispy sunlit cirrus streaks
          if (d.y > 0.05) {
            vec2 skyUv = d.xz / (d.y + 0.24) * 1.65;
            float wisp = valueNoise(skyUv * 1.45) * 0.6 + valueNoise(skyUv * 3.2 + vec2(4.2, 1.7)) * 0.4;
            float cloudMask = smoothstep(0.58, 0.86, wisp) * smoothstep(0.05, 0.24, d.y) * (1.0 - smoothstep(0.55, 0.9, d.y));
            vec3 cloudCol = mix(vec3(0.96, 0.98, 1.0), uSunColor * 1.12, 0.3 + pow(sunDot, 4.0) * 0.5 + uSunsetK * 0.45);
            col = mix(col, cloudCol, cloudMask * 0.34);
          }

          // Deep atmospheric below-horizon valley mist
          if (d.y < 0.0) {
            col = mix(uHorizon, uMid * 0.58, clamp(-d.y * 2.8, 0.0, 1.0));
          }
          gl_FragColor = vec4(col, 1.0);
        }
      `});this.dome=new G(new Co(1280,32,20),t),this.group.add(this.dome);let n=Id(`rgba(255, 252, 232, 0.96)`,`rgba(255, 205, 130, 0)`),r=Id(`rgba(255, 205, 130, 0.45)`,`rgba(255, 150, 75, 0)`),i=Ld();this.sunSprite=new ni(new Hr({map:n,transparent:!0,blending:2,depthWrite:!1,opacity:.78,fog:!1})),this.sunSprite.scale.set(115,115,1),this.group.add(this.sunSprite),this.sunHaloSprite=new ni(new Hr({map:r,transparent:!0,blending:2,depthWrite:!1,opacity:.32,fog:!1})),this.sunHaloSprite.scale.set(240,205,1),this.group.add(this.sunHaloSprite),this.flareRingA=new ni(new Hr({map:i,transparent:!0,blending:2,depthWrite:!1,opacity:.3,fog:!1})),this.flareRingA.scale.set(110,110,1),this.group.add(this.flareRingA),this.flareRingB=new ni(new Hr({map:i,transparent:!0,blending:2,depthWrite:!1,opacity:.2,fog:!1})),this.flareRingB.scale.set(64,64,1),this.group.add(this.flareRingB),this.innerMountainMat=new Io({color:0xffffff,vertexColors:!0,emissive:1717596,emissiveIntensity:.14,flatShading:!0,fog:!1}),this.outerMountainMat=new Io({color:0xffffff,vertexColors:!0,emissive:2905738,emissiveIntensity:.22,flatShading:!0,fog:!1}),this.mountainMat=this.innerMountainMat,this.mountainRing=this._buildMountainRing(),this.group.add(this.mountainRing),this.cloudSeaMat=new li({map:Rd(),color:0xdff0ff,transparent:!0,opacity:.65,depthWrite:!1,fog:!1}),this.cloudSea=new G(new So(2100,2100),this.cloudSeaMat),this.cloudSea.rotation.x=-Math.PI/2,this.cloudSea.position.y=-108,this.group.add(this.cloudSea),this.cloudMat=new li({color:0xffffff,transparent:!0,opacity:.72,fog:!1}),this.clouds=this._buildClouds(),this.group.add(this.clouds),this._tmpA=new W,this._tmpB=new W,this._white=new W(`#ffffff`),this._sunsetAmber=new W(`#ff6e2b`),this._sunsetDeep=new W(`#2c1c3d`),this._canyonWarm=new W(`#e08a52`),this._canyonTerracotta=new W(`#b84d24`),this._alpineSkyTop=new W(`#0a4eb8`),this._alpineSkyMid=new W(`#3b95ec`),this._alpineSkyHor=new W(`#b8dfff`),this._sunsetSkyTop=new W(`#141b4d`),this._sunsetSkyMid=new W(`#d94b2b`),this._sunsetSkyHor=new W(`#ffa142`),this._flareRight=new V,this._flareUp=new V}_createMountainRangeRing({radius:e,ridgeDepth:t,baseY:n,minH:r,maxH:i,radialSegs:a,heightSegs:o,seed:s,material:c,isOuter:l=!1}){let u=a+1,d=o+1,f=u*d,p=new Float32Array(f*3),m=new Float32Array(f*3),h=[],g=new Float32Array(u),_=new Float32Array(u);for(let e=0;e<u;e++){let n=e%a/a*Math.PI*2,o=zd(n,s),c=.52+.48*Math.sin(n*4+s*1.9),l=o**1.18*c;g[e]=r+l*(i-r),_[e]=(zd(n+.5,s+19.3)-.5)*t*.65}let v=0;for(let r=0;r<d;r++){let i=r/o,c=i**1.12;for(let r=0;r<u;r++){let o=r%a/a*Math.PI*2,l=Math.sin(o*21+i*5+s)*.55+Math.cos(o*37-i*3.6)*.45,u=l*(1-i*.55)*i*(t*.32),d=e-t*(1-i)+_[r]*i+u,f=n+g[r]*c+l*12*i*(1-i);p[v*3]=Math.cos(o)*d,p[v*3+1]=f,p[v*3+2]=Math.sin(o)*d,v++}}for(let e=0;e<o;e++)for(let t=0;t<a;t++){let n=e*u+t,r=n+1,i=(e+1)*u+t,a=i+1;h.push(n,r,a,n,a,i)}let y=new jr;y.setAttribute(`position`,new gr(p,3)),y.setAttribute(`color`,new gr(m,3)),y.setIndex(h),y.computeVertexNormals();let b=y.attributes.normal,x=new W(l?`#2d4568`:`#18202c`),S=new W(l?`#486894`:`#324056`),C=new W(l?`#7ea9d6`:`#6b8eb5`),w=new W(l?`#d8ecff`:`#f7fbff`),T=new W(`#fff1d4`),E=new W;for(let e=0;e<d;e++){let t=e/o;for(let r=0;r<u;r++){let a=e*u+r,o=b.getX(a),s=b.getY(a),c=b.getZ(a),l=p[a*3+1],d=At.clamp((l-n)/i,0,1),f=At.smoothstep(s*1.15+d*.38+t*.22,.62,.96),h=At.clamp(s*1.45,0,1);E.copy(x).lerp(S,h),E.lerp(w,f);let g=Math.max(0,o*.38+c*-.84);if(g>.12&&t>.4&&E.lerp(T,g*t*.34),t<.26){let e=1-t/.26;E.lerp(C,e*e*.68)}m[a*3]=E.r,m[a*3+1]=E.g,m[a*3+2]=E.b}}return y.attributes.color.needsUpdate=!0,new G(y,c)}_buildMountainRing(){let e=new U,t=this._createMountainRangeRing({radius:500,ridgeDepth:120,baseY:-105,minH:85,maxH:315,radialSegs:144,heightSegs:7,seed:1.7,material:this.innerMountainMat,isOuter:!1}),n=this._createMountainRangeRing({radius:820,ridgeDepth:175,baseY:-115,minH:155,maxH:470,radialSegs:128,heightSegs:6,seed:5.3,material:this.outerMountainMat,isOuter:!0});return e.add(t,n),e}_buildClouds(){let e=new U,t=new bo(1,1);for(let n=0;n<14;n++){let r=new U,i=n/14*Math.PI*2+.3,a=410+n%4*95,o=175+n%3*48;r.position.set(Math.cos(i)*a,o,Math.sin(i)*a),r.rotation.y=-i;for(let e=0;e<4;e++){let n=new G(t,this.cloudMat),i=(e-1.5)*24,a=e===1||e===2?1:.65;n.position.set(i,e===1?6:e===2?4:-1,e%2*9),n.scale.set(25*a+8,8.5*a+3,14*a+5),r.add(n)}e.add(r)}return e}update(e,t,n,r,i){this.group.position.set(e.x,e.y-25,e.z);let a=t.biome,o=t.nextBiome,s=t.blend,c=(e,t,n)=>{this._tmpA.set(e),this._tmpB.set(t),n.copy(this._tmpA).lerp(this._tmpB,s)};c(a.skyTop,o.skyTop,this.uniforms.uTop.value),c(a.skyMid,o.skyMid,this.uniforms.uMid.value),c(a.skyHorizon,o.skyHorizon,this.uniforms.uHorizon.value),c(a.sunColor,o.sunColor,this.uniforms.uSunColor.value);let l=+(a.id===`alpine`)*(1-s)+ +(o.id===`alpine`)*s,u=+(a.id===`sunset`)*(1-s)+ +(o.id===`sunset`)*s,d=+(a.id===`canyon`)*(1-s)+ +(o.id===`canyon`)*s;this.uniforms.uSunsetK.value=u,l>.001&&(this.uniforms.uTop.value.lerp(this._alpineSkyTop,l),this.uniforms.uMid.value.lerp(this._alpineSkyMid,l),this.uniforms.uHorizon.value.lerp(this._alpineSkyHor,l)),u>.001&&(this.uniforms.uTop.value.lerp(this._sunsetSkyTop,u),this.uniforms.uMid.value.lerp(this._sunsetSkyMid,u),this.uniforms.uHorizon.value.lerp(this._sunsetSkyHor,u));let f=this.uniforms.uSunDir.value;f.set(.38,.38-u*.22,-.84).normalize(),this.sunSprite.position.copy(f).multiplyScalar(780),this.sunHaloSprite.position.copy(f).multiplyScalar(790),this.sunHaloSprite.material.color.copy(this.uniforms.uSunColor.value),this.sunHaloSprite.material.opacity=.28+u*.22,this._flareRight.set(f.z,0,-f.x).normalize(),this._flareUp.crossVectors(this._flareRight,f).normalize(),this.flareRingA.position.copy(f).multiplyScalar(740).addScaledVector(this._flareRight,-105).addScaledVector(this._flareUp,-44),this.flareRingB.position.copy(f).multiplyScalar(720).addScaledVector(this._flareRight,-195).addScaledVector(this._flareUp,-84),this.flareRingA.material.opacity=.24+u*.16,this.flareRingB.material.opacity=.16+u*.12,i&&c(a.fogColor,o.fogColor,i.color),n&&(n.color.copy(this.uniforms.uSunColor.value),n.position.set(e.x+f.x*160,e.y+f.y*160+40,e.z+f.z*160),n.target.position.set(e.x,e.y-10,e.z-55),n.target.updateMatrixWorld()),r&&(c(a.ambientColor,o.ambientColor,r.color),c(a.wallColor,o.wallColor,r.groundColor)),this.innerMountainMat.color.copy(this._white).lerp(this._sunsetAmber,u*.45).lerp(this._canyonWarm,d*.55),this.innerMountainMat.emissive.copy(this._alpineSkyTop).lerp(this._sunsetDeep,u*.85).lerp(this._canyonTerracotta,d*.7),this.innerMountainMat.emissiveIntensity=.12+u*.12,this.outerMountainMat.color.copy(this._white).lerp(this.uniforms.uHorizon.value,.22).lerp(this._sunsetAmber,u*.42).lerp(this._canyonWarm,d*.45),this.outerMountainMat.emissive.copy(this.uniforms.uMid.value).lerp(this._sunsetAmber,u*.55),this.outerMountainMat.emissiveIntensity=.18+u*.16,this.cloudSeaMat.color.copy(this.uniforms.uHorizon.value).lerp(this.uniforms.uSunColor.value,.2+u*.4),this.cloudMat.color.copy(this.uniforms.uSunColor.value).lerp(this._white,.55-u*.22)}},Vd=96,Hd=4.5,Ud=[-44,-34,-26,-20,-16.5,-14,-11.5,-9,-6.5,-4,-1.8,0,1.8,4,6.5,9,11.5,14,16.5,20,26,34,44],Wd=Ud.length;function X(e){return e.userData=e.userData||{},e.userData.shared=!0,e}var Gd=class{constructor(e,t){this.scene=e,this.terrain=t,this.root=new U,e.add(this.root),this.featureMeshes=new Map,this.chasmMeshes=new Map,this.obstacleMeshes=new Map,this.pickupMeshes=new Map,this.slalomMeshes=new Map,this.miniKickerMeshes=new Map,this.zoneGateMeshes=new Map,this.zoneBannerCache=new Map,this.padMeshes=new Map,this.skyEventMeshes=new Map,this.sceneryBuckets=new Map,this.recordArch=null,this.recordArchTex=null,this.recordArchDist=0,this._initSharedMaterials(),this._initSharedGeometries(),this._initTerrainRibbon(),this._tmpA=new W,this._tmpB=new W,this._tmpC=new W}_initSharedMaterials(){this.terrainTex=Ed(),this.terrainBump=Dd(),this.terrainRough=Od(),this.terrainMat=X(new q({map:this.terrainTex,bumpMap:this.terrainBump,bumpScale:.28,roughnessMap:this.terrainRough,roughness:.62,metalness:.04,vertexColors:!0})),this.banners={rail:Pd(`FLOW RAIL`,`SAFE LINK · +BOOST`,`#00e5ff`),kicker:Pd(`BIG AIR`,`MEGA TRICKS · +APEX`,`#ffb800`),rings:Pd(`SKY RINGS`,`WINGSUIT [4] · +3×`,`#10e88a`),smash:Pd(`SMASH LANE`,`MTB BIKE [3] · SHIELD`,`#ff5533`),pipe:Pd(`STAR WALL`,`MULTIPLIER ★ · FLOW`,`#ff3b8d`),chasm:Pd(`SKY CHASM DROP!`,`FLARE WINGSUIT [Q]`,`#10e88a`)},this.bannerMats={};for(let[e,t]of Object.entries(this.banners))this.bannerMats[e]=X(new li({map:t}));this.chevrons={rail:Nd(`#00e5ff`,`#0b2236`),kicker:Nd(`#ffb800`,`#2b1908`),rings:Nd(`#10e88a`,`#0a291f`),smash:Nd(`#ff5533`,`#2e110c`),pipe:Nd(`#ff3b8d`,`#2b0d20`)},this.chevronMats={rail:X(new li({map:this.chevrons.rail,transparent:!0,opacity:.92})),kicker:X(new li({map:this.chevrons.kicker,side:2})),rings:X(new li({map:this.chevrons.rings})),smash:X(new li({map:this.chevrons.smash,transparent:!0,opacity:.9,side:2}))},this.crateMat=X(new q({map:Fd(!1),roughness:.78,metalness:.08})),this.repairCrateMat=X(new q({map:Fd(!0),emissive:678975,emissiveIntensity:.45,roughness:.45,metalness:.2})),this.postMat=X(new q({color:1976635,roughness:.46,metalness:.65})),this.steelBraceMat=X(new q({color:3359061,roughness:.42,metalness:.72})),this.floodLightMat=X(new li({color:0xfff4c4})),this.railCyanMat=X(new q({color:61695,emissive:47334,emissiveIntensity:.68,metalness:.72,roughness:.22}));let e=Ad();this.containerMats=[0,1,2].map(t=>X(new q({map:kd(t),bumpMap:e,bumpScale:.16,metalness:.42,roughness:.54}))),this.containerMat=this.containerMats[0],this.ringEmeraldMat=X(new q({color:1114006,emissive:52336,emissiveIntensity:.78,metalness:.35,roughness:.2})),this.ringEmeraldInnerMat=X(new li({color:0xbaffdf,transparent:!0,opacity:.88})),this.ringGoldMat=X(new q({color:0xffd23f,emissive:0xff9900,emissiveIntensity:.78,metalness:.38,roughness:.2})),this.ringGoldInnerMat=X(new li({color:0xfff5b8,transparent:!0,opacity:.88})),this.starMat=X(new q({color:0xffe14d,emissive:0xff9900,emissiveIntensity:.72,metalness:.35,roughness:.2})),this.shardMat=X(new q({color:0xffd447,emissive:0xff8800,emissiveIntensity:.65,metalness:.3,roughness:.24})),this.pineTrunkMat=X(new q({color:5387551,roughness:.92,metalness:.02})),this.pineLeafMat=X(new q({color:1725244,roughness:.84,metalness:.02,flatShading:!0})),this.pineLeafDarkMat=X(new q({color:1261101,roughness:.86,metalness:.02,flatShading:!0})),this.pineSnowMat=X(new q({color:0xf1f7ff,roughness:.56,metalness:.04,flatShading:!0})),this.rockMat=X(new q({color:6056573,roughness:.88,metalness:.06,flatShading:!0}));let t=Md();this.hoodooMat=X(new q({map:t,color:0xd96b38,roughness:.86,metalness:.02,flatShading:!0})),this.hoodooAccentMat=X(new q({map:t,color:0xb84621,roughness:.88,metalness:.02,flatShading:!0})),this.hoodooCapMat=X(new q({map:t,color:0xf2b579,roughness:.82,metalness:.03,flatShading:!0})),this.iceMat=X(new q({color:9103615,emissive:1801384,emissiveIntensity:.36,roughness:.14,metalness:.12,flatShading:!0})),this.woodMat=X(new q({map:jd(),roughness:.82,metalness:.05})),this.pipeWallMat=X(new q({color:0xedf5ff,roughness:.52,metalness:.06})),this.pipeCopingMat=X(new q({color:0xff3b8d,emissive:0xd91868,emissiveIntensity:.68,metalness:.4,roughness:.25})),this.flagRedMat=X(new li({color:0xff4522,side:2})),this.flagCyanMat=X(new li({color:54527,side:2})),this.flagGoldMat=X(new li({color:0xffb800,side:2})),this.updraftMat=X(new li({color:1114006,transparent:!0,opacity:.22,side:2,depthWrite:!1})),this.archAccentMats=new Map,this.balloonMats=[0xff5533,0xffd000,54527,1108106].map(e=>X(new q({color:e,roughness:.55,metalness:.05}))),this.whiteBasicMat=X(new li({color:0xffffff})),this.standRoofMat=X(new q({color:0xff6d24,roughness:.45,metalness:.3}));let n=document.createElement(`canvas`);n.width=4,n.height=64;let r=n.getContext(`2d`),i=r.createLinearGradient(0,64,0,0);i.addColorStop(0,`rgba(255, 255, 255, 0.95)`),i.addColorStop(.18,`rgba(255, 255, 255, 0.55)`),i.addColorStop(.55,`rgba(255, 255, 255, 0.18)`),i.addColorStop(1,`rgba(255, 255, 255, 0.0)`),r.fillStyle=i,r.fillRect(0,0,4,64);let a=new qi(n);a.needsUpdate=!0,this.slalomGlowGoldMat=X(new q({color:0xffd43b,emissive:0xffb703,emissiveIntensity:1.15,roughness:.2,metalness:.25})),this.slalomGlowCyanMat=this.slalomGlowGoldMat,this.slalomGlowEmeraldMat=X(new q({color:1114006,emissive:58998,emissiveIntensity:1.4,roughness:.18,metalness:.2})),this.slalomBeamGoldMat=X(new li({map:a,color:0xffd43b,transparent:!0,opacity:.62,side:2,depthWrite:!1,blending:2})),this.slalomBeamEmeraldMat=X(new li({map:a,color:1114006,transparent:!0,opacity:.85,side:2,depthWrite:!1,blending:2})),this.slalomStripGoldMat=X(new li({map:this.chevrons.kicker,color:0xffd43b,transparent:!0,opacity:.65,side:2,depthWrite:!1})),this.slalomStripCyanMat=this.slalomStripGoldMat,this.slalomStripEmeraldMat=X(new li({map:this.chevrons.rings,transparent:!0,opacity:.92,side:2,depthWrite:!1})),this.miniKickerSnowMat=X(new q({color:0xf4f9ff,roughness:.56,metalness:.04})),this.miniKickerDirtMat=X(new q({color:0xc95e2c,roughness:.84,metalness:.03})),this.miniKickerIceMat=X(new q({color:0xbeeaff,roughness:.26,metalness:.08})),this.miniKickerChevronMat=X(new li({map:this.chevrons.kicker,transparent:!0,opacity:.42,side:2,depthWrite:!1})),this.miniKickerLipMat=X(new q({color:0xffd23f,emissive:0xff9f00,emissiveIntensity:.78,roughness:.24,metalness:.42})),this.recordStripMat=X(new li({color:0xffd23f,transparent:!0,opacity:.82,side:2,depthWrite:!1}))}_getArchAccentMat(e){let t=this.archAccentMats.get(e);return t||(t=X(new q({color:e,emissive:e,emissiveIntensity:.72,roughness:.25,metalness:.2,side:2})),this.archAccentMats.set(e,t)),t}_initSharedGeometries(){this.geos={starOct:X(new xo(1.15,0)),shardOct:X(new xo(.68,0)),crateBox:X(new K(2.2,2.2,2.2)),obsCrateBox:X(new K(2.1,2.1,2.1)),containerBox:X(new K(2.35,1.65,9.6)),rockDodec:X(new ta(1.45,0)),icePillarCone:X(new $i(1.3,3.8,5)),chasmSpireCone:X(new $i(4.4,30,6)),pineTrunk:X(new Qi(.24,.46,2.4,7)),pineTier:X(new $i(1,1,8)),pineSnow:X(new $i(1,1,8)),hoodooCyl:X(new Qi(1,1,1,7)),flagPole:X(new Qi(.07,.08,3.6,5)),flagBanner:X(new So(1.15,.82)),ringFin:X(new K(.26,.95,.32)),balloonSphere:X(new Co(6.5,14,12)),balloonStripe:X(new wo(6.42,.72,6,18)),balloonBasket:X(new K(2,1.6,2)),railLeadStrip:X(new So(3.4,9)),unitBox:X(new K(1,1,1)),updraftCyl:X(new Qi(2.6,1.5,7.5,14,1,!0)),slalomPole:X(new Qi(.075,.1,3.3,6)),slalomCollar:X(new Qi(.115,.115,.85,6)),slalomCap:X(new Co(.14,8,6)),slalomPad:X(new Qi(.46,.56,.18,12)),slalomRing:X(new wo(.42,.065,8,18)),slalomBeam:X(new Qi(.44,.34,11.5,14,1,!0)),slalomBeamCore:X(new Qi(.14,.14,10,10,1,!0)),slalomStrip:X(new So(1,2.2)),slalomFlagTri:X(this._createTriFlagGeometry()),recordFinial:X(new xo(.68,0)),padDeck:X(new So(1,1)),padRail:X(new K(.22,.22,1)),thermalCol:X(new Qi(4.2,3,24,16,1,!0)),thermalRing:X(new wo(3.8,.14,8,22)),needlePillar:X(new Qi(.95,2.1,26,7)),needleBridge:X(new K(1,.65,1.4)),skyTargetCore:X(new xo(2.1,1)),skyTargetGyro:X(new wo(3.3,.22,8,24))},this.butterPadMat=X(new li({map:this.chevrons.rail,color:61695,transparent:!0,opacity:.78,side:2,depthWrite:!1})),this.turboPadMat=X(new li({map:this.chevrons.kicker,color:0xffb800,transparent:!0,opacity:.85,side:2,depthWrite:!1})),this.butterRailMat=X(new q({color:58879,emissive:54527,emissiveIntensity:1.2,roughness:.2})),this.turboRailMat=X(new q({color:0xffb800,emissive:0xff6d00,emissiveIntensity:1.3,roughness:.2})),this.thermalColMat=X(new li({color:1114006,transparent:!0,opacity:.24,side:2,depthWrite:!1,blending:2})),this.needleSpireMat=X(new q({color:0xbfeaff,emissive:936563,emissiveIntensity:.35,roughness:.28,metalness:.15})),this.skyTargetCoreMat=X(new q({color:0xff3b8d,emissive:0xff1e78,emissiveIntensity:1.45,roughness:.2,metalness:.3})),this.skyTargetGyroMat=X(new q({color:0xffd43b,emissive:0xffa800,emissiveIntensity:1.3,roughness:.2,metalness:.5}))}_createTriFlagGeometry(){let e=new jr,t=new Float32Array([0,.46,0,0,-.46,0,1.32,.06,0]);return e.setAttribute(`position`,new gr(t,3)),e.computeVertexNormals(),e}_disposeObject(e){e.traverse(e=>{if(e.geometry&&!(e.geometry.userData&&e.geometry.userData.shared)&&e.geometry.dispose(),e.material){let t=Array.isArray(e.material)?e.material:[e.material];for(let e of t)e&&!(e.userData&&e.userData.shared)&&e.dispose()}})}_makeStarMesh(){let e=new U,t=new G(this.geos.starOct,this.starMat);t.scale.set(1,1,.35);let n=new G(this.geos.starOct,this.starMat);return n.scale.set(1,1,.35),n.rotation.z=Math.PI/4,e.add(t,n),e}_buildSkyRing(e,t,n,r=.38){let i=new U,a=new G(new wo(e,r,12,32),t);i.add(a);let o=new G(new wo(e*.78,r*.42,8,28),n);i.add(o);for(let t=0;t<4;t++){let n=t*Math.PI/2,a=new G(this.geos.ringFin,this.steelBraceMat);a.position.set(Math.cos(n)*(e+r*.6),Math.sin(n)*(e+r*.6),0),a.rotation.z=n+Math.PI/2,i.add(a)}return i.userData.outerRing=a,i.userData.innerRing=o,i}_initTerrainRibbon(){let e=Vd*Wd,t=new Float32Array(e*3),n=new Float32Array(e*3),r=new Float32Array(e*2),i=[];for(let e=0;e<95;e++)for(let t=0;t<Wd-1;t++){let n=e*Wd+t,r=n+1,a=(e+1)*Wd+t,o=a+1;i.push(n,r,o,n,o,a)}let a=new jr;a.setAttribute(`position`,new gr(t,3)),a.setAttribute(`color`,new gr(n,3)),a.setAttribute(`uv`,new gr(r,2)),a.setIndex(i),this.terrainGeo=a,this.terrainMesh=new G(a,this.terrainMat),this.terrainMesh.frustumCulled=!1,this.terrainMesh.receiveShadow=!0,this.root.add(this.terrainMesh)}_updateTerrainRibbon(e){let t=Math.floor((e-36)/Hd),n=this.terrainGeo.attributes.position,r=this.terrainGeo.attributes.color,i=this.terrainGeo.attributes.uv,a=0;for(let e=0;e<Vd;e++){let o=(t+e)*Hd,s=this.terrain.centerX(o),c=this.terrain.getBiomeInfo(o),l=this.terrain.getChasmInfo(o);this._tmpA.set(c.biome.groundBase).lerp(this._tmpB.set(c.nextBiome.groundBase),c.blend);let u=this._tmpA.r,d=this._tmpA.g,f=this._tmpA.b;this._tmpC.set(c.biome.wallColor).lerp(this._tmpB.set(c.nextBiome.wallColor),c.blend);let p=this._tmpC.r,m=this._tmpC.g,h=this._tmpC.b;for(let e=0;e<Wd;e++){let t=Ud[e],c=Math.abs(t),g=this.terrain.groundY(o,t);if(c>ed.halfWidth){let e=c-ed.halfWidth,n=Math.sin(o*.02+t*.09)*3.8+Math.cos(o*.011-t*.06)*2.8;g+=Math.min(5.5,e*.22)+n*Math.min(1,e/14)-Math.max(0,e-24)*.16}n.setXYZ(a,s+t,g,-o),i.setXY(a,(t+44)/28,o/42);let _=0;c>14.5&&(_=Math.min(1,(c-14.5)/18));let v=1;l.inChasm&&(v=.68);let y=(u*(1-_)+p*_)*v,b=(d*(1-_)+m*_)*v,x=(f*(1-_)+h*_)*v;c>14.2&&c<17.2?r.setXYZ(a,y*.9,b*.94,Math.min(1,x*1.05)):r.setXYZ(a,y,b,x),a++}}n.needsUpdate=!0,r.needsUpdate=!0,i.needsUpdate=!0,this.terrainGeo.computeVertexNormals()}update(e,t){this._updateTerrainRibbon(e.s),this._syncFeatures(e.course.features,e.time),this._syncChasms(e.course.chasmLaunchers,e.time),this._syncObstacles(e.course.obstacles),this._syncPickups(e.course.pickups,e.time),this._syncSlalomGates(e.course.slalomGates||[],e.time),this._syncMiniKickers(e.course.miniKickers||[]),this._syncZoneGates(e.course.zoneGates||[]),this._syncPads(e.course.pads||[]),this._syncSkyEvents(e.course.skyEvents||[],e.time),typeof e.bestDist==`number`&&this.syncRecordArch(e.bestDist),this._syncScenery(e.s,e.time)}_buildArch(e,t,n=6.4,r=6.2){let i=new U,a=this._getArchAccentMat(t),o=null;for(let[t,n]of Object.entries(this.banners))if(n===e){o=this.bannerMats[t];break}o||=new li({map:e});for(let e of[-1,1]){let t=e*n/2,o=new G(this.geos.unitBox,this.postMat);o.scale.set(.52,.34,.56),o.position.set(t,.16,0),o.castShadow=!0,i.add(o);let s=new G(this.geos.unitBox,this.postMat);s.scale.set(.22,r,.34),s.position.set(t+e*.08,r*.5,0),s.rotation.z=-e*.035,s.castShadow=!0,i.add(s);let c=new G(this.geos.unitBox,a);c.scale.set(.08,r*.86,.12),c.position.set(t-e*.04,r*.48,.14),c.rotation.z=-e*.035,i.add(c)}let s=new G(this.geos.unitBox,this.steelBraceMat);s.scale.set(n+.55,.16,.28),s.position.set(0,r+.28,-.02),i.add(s);for(let e of[-n*.28,n*.28]){let t=new G(this.geos.unitBox,this.floodLightMat);t.scale.set(.38,.12,.2),t.position.set(e,r+.4,.12),i.add(t)}let c=Math.min(1.48,r*.23),l=new G(this.geos.unitBox,o);return l.scale.set(n+.4,c,.22),l.position.set(0,r-c*.38,.06),l.castShadow=!0,i.add(l),i}_buildFeatureGroup(e){let t=new U,n=this.terrain.toWorld(e.s,e.u,0),r=Math.atan2(this.terrain.baseYSlope(e.s),1),i=this._buildArch(this.banners[e.type],e.color,6.2,6.4);if(i.position.set(n.x,n.y,n.z+2.5),t.add(i),e.type===`rail`){let i=new G(this.geos.railLeadStrip,this.chevronMats.rail);i.rotation.x=-Math.PI/2+r,i.position.set(n.x,n.y+.14,n.z+4.5),t.add(i);let a=[];for(let n=0;n<=14;n++){let r=n/14,i=e.s+r*e.length,o=e.u+Math.sin(r*Math.PI)*e.kinkU,s=this.terrain.toWorld(i,o,e.height);if(a.push(new V(s.x,s.y,s.z)),n%3==0){let n=new G(this.geos.unitBox,this.postMat);n.scale.set(.28,e.height+.8,.28),n.position.set(s.x,s.y-e.height*.5,s.z),n.castShadow=!0,t.add(n);let r=new G(this.geos.unitBox,this.steelBraceMat);r.scale.set(.68,.14,.68),r.position.set(s.x,s.y-e.height-.02,s.z),t.add(r)}}let o=new G(new To(new da(a),24,.24,8,!1),this.railCyanMat);o.castShadow=!0,t.add(o);let s=e.s+e.length*.45,c=this.terrain.toWorld(s,e.u+e.kinkU*.9,.72),l=this.containerMats[Math.abs(e.id||Math.round(e.s))%this.containerMats.length],u=new G(this.geos.containerBox,l);u.position.set(c.x,c.y,c.z),u.rotation.x=r,u.castShadow=!0,u.receiveShadow=!0,t.add(u)}else if(e.type===`kicker`){let n=e.width*.5,r=[],i=[],a=[];for(let t=0;t<=10;t++){let o=t/10,s=e.s+o*e.length,c=o*o*e.lipHeight,l=this.terrain.toWorld(s,e.u-n,c),u=this.terrain.toWorld(s,e.u+n,c);if(r.push(l.x,l.y,l.z,u.x,u.y,u.z),i.push(0,o*2.5,1,o*2.5),t<10){let e=t*2;a.push(e,e+1,e+3,e,e+3,e+2)}}let o=new jr;o.setAttribute(`position`,new yr(r,3)),o.setAttribute(`uv`,new yr(i,2)),o.setIndex(a),o.computeVertexNormals();let s=new G(o,this.chevronMats.kicker);s.receiveShadow=!0,t.add(s);let c=this.terrain.toWorld(e.s+e.length,e.u,0),l=Math.max(.8,e.lipHeight-.3),u=new G(this.geos.unitBox,this.woodMat);u.scale.set(e.width-.15,l,2.2),u.position.set(c.x,c.y+l*.5-.1,c.z+1.15),u.castShadow=!0,t.add(u);for(let r of[-1,1]){let i=e.u+r*(n+.12);for(let n of[.55,.85]){let r=e.s+n*e.length,a=n*n*e.lipHeight,o=this.terrain.toWorld(r,i,0),s=Math.max(.4,a-.08),c=new G(this.geos.unitBox,this.woodMat);c.scale.set(.28,s,.28),c.position.set(o.x,o.y+s*.5,o.z),c.castShadow=!0,t.add(c)}let a=this.terrain.toWorld(e.s+e.length*.72,i,e.lipHeight*.38),o=new G(this.geos.unitBox,this.woodMat);o.scale.set(.22,.26,e.length*.55),o.position.set(a.x,a.y,a.z),o.rotation.x=.26,t.add(o);let s=this.terrain.toWorld(e.s+e.length,e.u+r*(n+.45),e.lipHeight*.4),c=new G(this.geos.flagPole,this.postMat);c.position.set(s.x,s.y+1.8,s.z);let l=new G(this.geos.flagBanner,this.flagGoldMat);l.position.set(s.x+r*.6,s.y+3.05,s.z),t.add(c,l)}}else if(e.type===`rings`){let r=this.terrain.toWorld(e.s+e.length,e.u,e.lipHeight),i=new G(this.geos.unitBox,this.chevronMats.rings);i.scale.set(e.width,.5,e.length);let a=this.terrain.toWorld(e.s+e.length*.5,e.u,e.lipHeight*.45);i.position.set(a.x,a.y,a.z),i.rotation.x=Math.atan2(r.y-n.y,e.length),t.add(i);let o=new G(this.geos.updraftCyl,this.updraftMat);o.position.set(r.x,r.y+3.2,r.z),t.add(o),t.userData.rings=[];for(let n of e.rings){let e=this.terrain.toDeckWorld(n.s,n.u,n.h),r=this._buildSkyRing(n.radius,this.ringEmeraldMat,this.ringEmeraldInnerMat,.38);r.position.set(e.x,e.y,e.z),r.userData.ringRef=n,t.add(r),t.userData.rings.push(r)}}else if(e.type===`smash`){let n=e.width*.5,r=[],i=[],a=[];for(let t=0;t<=12;t++){let o=t/12,s=e.s+o*e.length,c=this.terrain.toWorld(s,e.u-n,.14),l=this.terrain.toWorld(s,e.u+n,.14);if(r.push(c.x,c.y,c.z,l.x,l.y,l.z),i.push(0,o*5,1,o*5),t<12){let e=t*2;a.push(e,e+1,e+3,e,e+3,e+2)}}let o=new jr;o.setAttribute(`position`,new yr(r,3)),o.setAttribute(`uv`,new yr(i,2)),o.setIndex(a),o.computeVertexNormals();let s=new G(o,this.chevronMats.smash);t.add(s),t.userData.crates=[];for(let n of e.crates){let e=this.terrain.toWorld(n.s,n.u,1.15),r=new G(this.geos.crateBox,n.isRepairShard?this.repairCrateMat:this.crateMat);r.position.set(e.x,e.y,e.z),r.castShadow=!0,r.receiveShadow=!0,r.userData.crateRef=n,t.add(r),t.userData.crates.push(r)}}else if(e.type===`pipe`){let n=e.length/8+.6;for(let i=0;i<8;i++){let a=(i+.5)/8,o=e.s+a*e.length,s=Math.sin(a*Math.PI),c=this.terrain.toWorld(o,e.u+e.wallSide*1.4,1.2+s*1),l=new G(this.geos.unitBox,this.pipeWallMat);l.scale.set(1.1,3.6,n),l.position.set(c.x,c.y,c.z),l.rotation.z=e.wallSide*.42,l.rotation.x=r,l.castShadow=!0,l.receiveShadow=!0,t.add(l);let u=new G(this.geos.unitBox,this.pipeCopingMat);if(u.scale.set(.45,.45,n),u.position.set(c.x-e.wallSide*.55,c.y+1.75,c.z),u.rotation.x=r,t.add(u),i%2==0){let n=new G(this.geos.unitBox,this.postMat);n.scale.set(.28,3.2,.28),n.position.set(c.x+e.wallSide*.9,c.y-.4,c.z),n.rotation.z=-e.wallSide*.28,t.add(n)}}t.userData.stars=[];for(let n of e.stars){let e=this.terrain.toWorld(n.s,n.u,n.h),r=this._makeStarMesh();r.position.set(e.x,e.y,e.z),r.userData.starRef=n,t.add(r),t.userData.stars.push(r)}}return t}_syncFeatures(e,t){let n=new Set;for(let r of e){n.add(r.id);let e=this.featureMeshes.get(r.id);if(e||(e=this._buildFeatureGroup(r),this.featureMeshes.set(r.id,e),this.root.add(e)),e.userData.rings)for(let n of e.userData.rings)n.visible=!n.userData.ringRef.collected,n.rotation.z=t*1.4,n.userData.innerRing&&(n.userData.innerRing.rotation.z=-t*3.1);if(e.userData.crates)for(let n of e.userData.crates)n.visible=!n.userData.crateRef.smashed,n.userData.crateRef.isRepairShard&&(n.rotation.y=t*1.4);if(e.userData.stars)for(let n of e.userData.stars)n.visible=!n.userData.starRef.collected,n.rotation.y=t*2.6}for(let[e,t]of this.featureMeshes)n.has(e)||(this.root.remove(t),this._disposeObject(t),this.featureMeshes.delete(e))}_syncChasms(e,t){let n=new Set;for(let r of e){n.add(r.id);let e=this.chasmMeshes.get(r.id);if(!e){e=new U;let t=this.terrain.toDeckWorld(r.s,0,0),n=this._buildArch(this.banners.chasm,`#10e88a`,20,9.5);n.position.set(t.x,t.y,t.z),e.add(n);let i=this.terrain.toDeckWorld((r.s+r.sLip)*.5,0,1.5),a=new G(this.geos.unitBox,this.chevronMats.rings);a.scale.set(19,.6,r.sLip-r.s),a.position.set(i.x,i.y,i.z),a.rotation.x=.22,e.add(a),e.userData.rings=[];for(let t of r.rings){let n=this.terrain.toDeckWorld(t.s,t.u,t.h),r=this._buildSkyRing(t.radius,this.ringGoldMat,this.ringGoldInnerMat,.46);r.position.set(n.x,n.y,n.z),r.userData.ringRef=t,e.add(r),e.userData.rings.push(r)}for(let t=0;t<6;t++){let n=r.gapStart+14+t*16,i=(t%2==0?-1:1)*(10+t%3*4),a=this.terrain.toDeckWorld(n,i,-16),o=new G(this.geos.chasmSpireCone,this.iceMat);o.position.set(a.x,a.y,a.z),o.rotation.y=t*.9,e.add(o)}this.chasmMeshes.set(r.id,e),this.root.add(e)}if(e.userData.rings)for(let n of e.userData.rings)n.visible=!n.userData.ringRef.collected,n.rotation.z=t*1.2,n.userData.innerRing&&(n.userData.innerRing.rotation.z=-t*2.8)}for(let[e,t]of this.chasmMeshes)n.has(e)||(this.root.remove(t),this._disposeObject(t),this.chasmMeshes.delete(e))}_syncZoneGates(e){let t=new Set;for(let n of e)if(t.add(n.id),!this.zoneGateMeshes.has(n.id)){let e=this.zoneBannerCache.get(n.zoneId);e||(e=Pd(n.name,n.subtitle,n.color),this.zoneBannerCache.set(n.zoneId,e));let t=this._buildArch(e,n.color,21.5,9.4),r=this.terrain.toDeckWorld(n.s,0,0);t.position.set(r.x,r.y,r.z),this.zoneGateMeshes.set(n.id,t),this.root.add(t)}for(let[e,n]of this.zoneGateMeshes)t.has(e)||(this.root.remove(n),this._disposeObject(n),this.zoneGateMeshes.delete(e))}_syncPads(e){let t=new Set;for(let n of e){t.add(n.id);let e=this.padMeshes.get(n.id);if(!e){e=new U;let t=n.s+n.length*.5,r=this.terrain.toWorld(t,n.u,.14),i=Math.atan2(this.terrain.baseYSlope(t),1),a=n.kind===`butter`,o=new G(this.geos.padDeck,a?this.butterPadMat:this.turboPadMat);o.scale.set(n.width,n.length,1),o.rotation.x=-Math.PI/2+i,o.position.set(r.x,r.y,r.z),e.add(o);let s=a?this.butterRailMat:this.turboRailMat,c=[];for(let r of[-1,1]){let a=this.terrain.toWorld(t,n.u+r*(n.width*.5),.22),o=new G(this.geos.padRail,s);o.scale.set(1,1,n.length),o.rotation.x=i,o.position.set(a.x,a.y,a.z),e.add(o),c.push(o)}e.userData={deck:o,rails:c,flashed:!1},this.padMeshes.set(n.id,e),this.root.add(e)}if((n.triggered||n.butterAwarded)&&!e.userData.flashed){e.userData.flashed=!0,e.userData.deck.material=this.slalomStripEmeraldMat;for(let t of e.userData.rails)t.material=this.slalomGlowEmeraldMat}}for(let[e,n]of this.padMeshes)t.has(e)||(this.root.remove(n),this._disposeObject(n),this.padMeshes.delete(e))}_syncSkyEvents(e,t){let n=new Set;for(let r of e){n.add(r.id);let e=this.skyEventMeshes.get(r.id);if(!e){e=new U;let t=this.terrain.toDeckWorld(r.s,r.u,r.h);if(r.kind===`thermal`){let n=new G(this.geos.thermalCol,this.thermalColMat);n.position.set(t.x,t.y+4,t.z),e.add(n);let r=[];for(let n=0;n<3;n++){let i=new G(this.geos.thermalRing,this.slalomGlowEmeraldMat);i.rotation.x=Math.PI/2,i.position.set(t.x,t.y-6+n*7,t.z),e.add(i),r.push(i)}e.userData={kind:`thermal`,baseY:t.y-6,rings:r}}else if(r.kind===`needle`){let n=(r.gapWidth||10)*.5+1.3;for(let r of[-1,1]){let i=new G(this.geos.needlePillar,this.needleSpireMat);i.position.set(t.x+r*n,t.y-2,t.z),i.rotation.z=r*-.06,e.add(i);let a=new G(this.geos.slalomRing,this.butterRailMat);a.rotation.x=Math.PI/2,a.scale.setScalar(2.4),a.position.set(t.x+r*n,t.y+1.5,t.z),e.add(a)}let i=new G(this.geos.needleBridge,this.butterRailMat);i.scale.set(n*2,1,1),i.position.set(t.x,t.y+6.8,t.z),e.add(i),e.userData={kind:`needle`,bridge:i,flashed:!1}}else{let n=new G(this.geos.skyTargetCore,this.skyTargetCoreMat);n.position.set(t.x,t.y,t.z);let r=new G(this.geos.skyTargetGyro,this.skyTargetGyroMat);r.position.set(t.x,t.y,t.z),e.add(n,r),e.userData={kind:`target`,core:n,gyro:r,baseY:t.y}}this.skyEventMeshes.set(r.id,e),this.root.add(e)}if(e.userData.kind===`thermal`&&e.userData.rings)for(let n=0;n<e.userData.rings.length;n++){let r=e.userData.rings[n],i=(t*1.15+n/3)%1;r.position.y=e.userData.baseY+i*22;let a=.8+i*.45;r.scale.setScalar(a)}else if(e.userData.kind===`needle`&&r.triggered&&!e.userData.flashed)e.userData.flashed=!0,e.userData.bridge.material=this.slalomGlowEmeraldMat;else if(e.userData.kind===`target`){if(r.triggered)e.visible=!1;else{let n=Math.sin(t*3.6+r.id)*.55;e.userData.core.position.y=e.userData.baseY+n,e.userData.gyro.position.y=e.userData.baseY+n,e.userData.core.rotation.y=t*2.2,e.userData.gyro.rotation.x=t*2.6,e.userData.gyro.rotation.y=t*1.8}}}for(let[e,t]of this.skyEventMeshes)n.has(e)||(this.root.remove(t),this._disposeObject(t),this.skyEventMeshes.delete(e))}_buildPine(e=1){let t=new U,n=new G(this.geos.pineTrunk,this.pineTrunkMat);n.scale.set(e,e,e),n.position.y=1.15*e,n.castShadow=!0,n.receiveShadow=!0,t.add(n);let r=[{r:2.35,h:2.3,y:2.35,tiltX:.04,tiltZ:-.03,rotY:.2,snowScale:.68},{r:1.95,h:2.15,y:3.55,tiltX:-.03,tiltZ:.05,rotY:1.1,snowScale:.72},{r:1.55,h:2,y:4.7,tiltX:.05,tiltZ:.02,rotY:2.2,snowScale:.76},{r:1.15,h:1.85,y:5.75,tiltX:-.04,tiltZ:-.04,rotY:3.3,snowScale:.8},{r:.72,h:1.65,y:6.72,tiltX:.02,tiltZ:.03,rotY:4.4,snowScale:.84}];for(let n=0;n<r.length;n++){let i=r[n],a=n%2==0?this.pineLeafMat:this.pineLeafDarkMat,o=new G(this.geos.pineTier,a);o.scale.set(i.r*e,i.h*e,i.r*e),o.position.y=i.y*e,o.rotation.set(i.tiltX,i.rotY,i.tiltZ),o.castShadow=!0,o.receiveShadow=!0,t.add(o);let s=new G(this.geos.pineSnow,this.pineSnowMat);s.scale.set(i.r*i.snowScale*e,i.h*.44*e,i.r*i.snowScale*e),s.position.set(i.tiltZ*.25*e,(i.y+i.h*.31)*e,-i.tiltX*.25*e),s.rotation.set(i.tiltX*.8,i.rotY+.35,i.tiltZ*.8),s.castShadow=!0,s.receiveShadow=!0,t.add(s)}return t}_buildHoodoo(e=12,t=3.2,n=0){let r=new U,i=[{yFrac:0,hFrac:.24,rScale:1.08,mat:this.hoodooAccentMat,offX:0,offZ:0},{yFrac:.22,hFrac:.24,rScale:.84,mat:this.hoodooMat,offX:.06,offZ:-.05},{yFrac:.44,hFrac:.22,rScale:.62,mat:this.hoodooAccentMat,offX:-.05,offZ:.04},{yFrac:.64,hFrac:.2,rScale:.88,mat:this.hoodooMat,offX:.04,offZ:.03},{yFrac:.82,hFrac:.18,rScale:.96,mat:this.hoodooCapMat,offX:-.02,offZ:-.02}];for(let a=0;a<i.length;a++){let o=i[a],s=e*o.hFrac,c=t*o.rScale,l=new G(this.geos.hoodooCyl,o.mat);l.scale.set(c,s,c*(.92+(n+a)%3*.08)),l.position.set(o.offX*t,e*o.yFrac+s*.5,o.offZ*t),l.rotation.y=n*.7+a*.55,l.castShadow=!0,l.receiveShadow=!0,r.add(l)}return r}_syncObstacles(e){let t=new Set;for(let n of e)if(!n.smashed&&(t.add(n.id),!this.obstacleMeshes.has(n.id))){let e=this.terrain.toWorld(n.s,n.u,0),t;n.kind===`pine`?t=this._buildPine(.95):n.kind===`hoodoo`?t=this._buildHoodoo(3.8,1.5,Math.round(n.s)):n.kind===`icePillar`?(t=new G(this.geos.icePillarCone,this.iceMat),t.position.y=1.8,t.castShadow=!0):n.kind===`crate`?(t=new G(this.geos.obsCrateBox,this.crateMat),t.position.y=1.05,t.castShadow=!0):(t=new G(this.geos.rockDodec,this.rockMat),t.scale.set(1.2,.85,1.1),t.position.y=1,t.castShadow=!0);let r=new U;r.position.set(e.x,e.y,e.z),r.add(t),this.obstacleMeshes.set(n.id,r),this.root.add(r)}for(let[e,n]of this.obstacleMeshes)t.has(e)||(this.root.remove(n),this._disposeObject(n),this.obstacleMeshes.delete(e))}_syncPickups(e,t){let n=new Set;for(let r of e){if(r.collected)continue;n.add(r.id);let e=this.pickupMeshes.get(r.id);if(!e){let t=this.terrain.toWorld(r.s,r.u,r.h);e=new G(this.geos.shardOct,this.shardMat),e.position.set(t.x,t.y,t.z),this.pickupMeshes.set(r.id,e),this.root.add(e)}e.rotation.y=t*3+r.s*.2,e.rotation.x=Math.sin(t*2.5+r.s)*.25}for(let[e,t]of this.pickupMeshes)n.has(e)||(this.root.remove(t),this.pickupMeshes.delete(e))}_buildSlalomGate(e){let t=new U,n=e.width||7,r=n*.5,i=[],a=[],o=[];for(let n of[-1,1]){let s=this.terrain.toWorld(e.s,e.u+n*r,0),c=new G(this.geos.slalomPad,this.postMat);c.position.set(s.x,s.y+.08,s.z),t.add(c);let l=new G(this.geos.slalomRing,this.slalomGlowGoldMat);l.rotation.x=Math.PI/2,l.position.set(s.x,s.y+.19,s.z),t.add(l),i.push(l),o.push(l);let u=new G(this.geos.slalomBeam,this.slalomBeamGoldMat);u.position.set(s.x,s.y+5.75,s.z),t.add(u),a.push(u);let d=new G(this.geos.slalomBeamCore,this.slalomBeamGoldMat);d.position.set(s.x,s.y+5,s.z),t.add(d),a.push(d)}let s=this.terrain.toWorld(e.s,e.u,.12),c=Math.atan2(this.terrain.baseYSlope(e.s),1),l=new G(this.geos.slalomStrip,this.slalomStripGoldMat);return l.scale.set(n,1,1),l.rotation.x=-Math.PI/2+c,l.position.set(s.x,s.y,s.z),t.add(l),t.userData.glowParts=i,t.userData.beams=a,t.userData.rings=o,t.userData.strip=l,t.userData.wasPassed=!1,t.userData.passTime=0,t}_syncSlalomGates(e,t){let n=new Set;for(let r of e){n.add(r.id);let e=this.slalomMeshes.get(r.id);e||(e=this._buildSlalomGate(r),this.slalomMeshes.set(r.id,e),this.root.add(e));let i=e.userData.beams;if(i&&!e.userData.wasPassed){let e=.96+Math.sin(t*5.2+r.s*.15)*.06;for(let t=0;t<i.length;t++)i[t].scale.set(e,1,e)}if(r.passed&&!e.userData.wasPassed){e.userData.wasPassed=!0,e.userData.passTime=t;for(let t of e.userData.glowParts)t.material=this.slalomGlowEmeraldMat;for(let t of e.userData.beams)t.material=this.slalomBeamEmeraldMat;e.userData.strip&&(e.userData.strip.material=this.slalomStripEmeraldMat)}if(e.userData.wasPassed&&e.userData.rings){let n=t-e.userData.passTime,r=n<.45?1+Math.sin(n/.45*Math.PI)*.65:1;for(let t of e.userData.rings)t.scale.setScalar(r);if(i){let e=Math.max(.25,1-n*1.4);for(let t of i)t.scale.set(e,1+Math.min(.4,n*.9),e)}}}for(let[e,t]of this.slalomMeshes)n.has(e)||(this.root.remove(t),this._disposeObject(t),this.slalomMeshes.delete(e))}_buildMiniKicker(e){let t=new U,n=e.width*.5,r=this.terrain.getBiomeInfo(e.s).biome.id,i=r===`canyon`?this.miniKickerDirtMat:r===`chasm`?this.miniKickerIceMat:this.miniKickerSnowMat,a=[],o=[],s=[],c=[],l=[],u=[];for(let t=0;t<=6;t++){let r=t/6,i=e.s+r*e.length,a=r*r*e.lipHeight;s.push(this.terrain.toWorld(i,e.u-n,a)),c.push(this.terrain.toWorld(i,e.u+n,a)),l.push(this.terrain.toWorld(i,e.u-n*1.12,-.06)),u.push(this.terrain.toWorld(i,e.u+n*1.12,-.06))}let d=e=>(a.push(e.x,e.y,e.z),a.length/3-1);for(let e=0;e<6;e++){let t=d(s[e]),n=d(c[e]),r=d(s[e+1]),i=d(c[e+1]);o.push(t,n,i,t,i,r)}for(let e=0;e<6;e++){let t=d(l[e]),n=d(s[e]),r=d(l[e+1]),i=d(s[e+1]);o.push(t,n,i,t,i,r);let a=d(c[e]),f=d(u[e]),p=d(c[e+1]),m=d(u[e+1]);o.push(a,f,m,a,m,p)}{let e=d(s[6]),t=d(c[6]),n=d(l[6]),r=d(u[6]);o.push(e,r,t,e,n,r)}let f=new jr;f.setAttribute(`position`,new yr(a,3)),f.setIndex(o),f.computeVertexNormals();let p=new G(f,i);p.castShadow=!0,p.receiveShadow=!0,t.add(p);let m=[],h=[],g=[],_=n*.82;for(let t=0;t<=6;t++){let n=t/6,r=e.s+n*e.length,i=n*n*e.lipHeight+.05,a=this.terrain.toWorld(r,e.u-_,i),o=this.terrain.toWorld(r,e.u+_,i);if(m.push(a.x,a.y,a.z,o.x,o.y,o.z),h.push(0,n*1.6,1,n*1.6),t<6){let e=t*2;g.push(e,e+1,e+3,e,e+3,e+2)}}let v=new jr;v.setAttribute(`position`,new yr(m,3)),v.setAttribute(`uv`,new yr(h,2)),v.setIndex(g),v.computeVertexNormals();let y=new G(v,this.miniKickerChevronMat);t.add(y);let b=this.terrain.toWorld(e.s+e.length,e.u,e.lipHeight+.02),x=new G(this.geos.unitBox,this.miniKickerLipMat);return x.scale.set(e.width,.14,.24),x.position.set(b.x,b.y,b.z),t.add(x),t}_syncMiniKickers(e){let t=new Set;for(let n of e)if(t.add(n.id),!this.miniKickerMeshes.has(n.id)){let e=this._buildMiniKicker(n);this.miniKickerMeshes.set(n.id,e),this.root.add(e)}for(let[e,n]of this.miniKickerMeshes)t.has(e)||(this.root.remove(n),this._disposeObject(n),this.miniKickerMeshes.delete(e))}syncRecordArch(e){if(!e||e<100){this.recordArch&&(this.root.remove(this.recordArch),this._disposeObject(this.recordArch),this.recordArchTex&&=(this.recordArchTex.dispose(),null),this.recordArch=null,this.recordArchDist=0);return}let t=Math.round(e);if(this.recordArch&&this.recordArchDist===t)return;this.recordArch&&(this.root.remove(this.recordArch),this._disposeObject(this.recordArch),this.recordArchTex&&=(this.recordArchTex.dispose(),null));let n=Pd(`PERSONAL BEST · ${t}M`,`RECORD FINISH LINE`,`#ffd000`),r=this._buildArch(n,`#ffd000`,20,9.6);for(let e of[-1,1]){let t=new G(this.geos.recordFinial,this.ringGoldMat);t.position.set(e*10.08,10.35,0),r.add(t)}let i=Math.atan2(this.terrain.baseYSlope(e),1),a=new G(this.geos.slalomStrip,this.recordStripMat);a.scale.set(20,.7,1),a.rotation.x=-Math.PI/2+i,a.position.set(0,.14,0),r.add(a);let o=this.terrain.toDeckWorld(e,0,0),s=-Math.atan2(this.terrain.centerXSlope(e),1);r.position.set(o.x,o.y,o.z),r.rotation.y=s,this.recordArch=r,this.recordArchTex=n,this.recordArchDist=t,this.root.add(r)}_syncScenery(e,t){let n=Math.floor((e-45)/28),r=Math.floor((e+340)/28),i=new Set;for(let e=n;e<=r;e++){if(e<0)continue;i.add(e);let n=this.sceneryBuckets.get(e);n||(n=this._buildSceneryBucket(e,e*28),this.sceneryBuckets.set(e,n),this.root.add(n)),n.userData.balloon&&(n.userData.balloon.position.y=n.userData.balloonBaseY+Math.sin(t*.9+e)*2.4)}for(let[e,t]of this.sceneryBuckets)i.has(e)||(this.root.remove(t),this._disposeObject(t),this.sceneryBuckets.delete(e))}_flankWorldPos(e,t){let n=this.terrain.toWorld(e,t,0),r=Math.max(0,Math.abs(t)-ed.halfWidth);if(r>0){let i=Math.sin(e*.02+t*.09)*3.8+Math.cos(e*.011-t*.06)*2.8;n.y+=Math.min(5.5,r*.22)+i*Math.min(1,r/14)-Math.max(0,r-24)*.16}return n}_buildCanyonCliffWall(e,t,n,r,i){let a=new U,o=[{yFrac:0,hFrac:.32,xScale:1.15,zScale:1.04,inward:0,mat:this.hoodooAccentMat},{yFrac:.28,hFrac:.28,xScale:.96,zScale:.96,inward:.55,mat:this.hoodooMat},{yFrac:.54,hFrac:.26,xScale:.84,zScale:.9,inward:.25,mat:this.hoodooAccentMat},{yFrac:.78,hFrac:.22,xScale:.94,zScale:.94,inward:.85,mat:this.hoodooCapMat}];for(let s=0;s<o.length;s++){let c=o[s],l=e*c.hFrac,u=n*c.xScale,d=t*c.zScale,f=new G(this.geos.unitBox,c.mat);f.scale.set(u,l,d),f.position.set(r*(u*.35-c.inward),e*c.yFrac+l*.5,((i+s)%3-1)*1.1),f.rotation.y=((i*13+s*7)%11-5)*.025,f.castShadow=!0,f.receiveShadow=!0,a.add(f)}let s=this._buildHoodoo(e*.78,3.2+i%3*.55,i+5);return s.position.set(-r*(n*.22),0,(i%2*2-1)*4.5),a.add(s),a}_buildFloodlightTower(e,t){let n=new U,r=15.5,i=new G(this.geos.unitBox,this.postMat);i.scale.set(1.2,1,1.2),i.position.y=.5,n.add(i);let a=new G(this.geos.unitBox,this.postMat);a.scale.set(.42,r,.42),a.position.y=r*.5,a.castShadow=!0,n.add(a);let o=new G(this.geos.unitBox,t);o.scale.set(.14,r*.65,.14),o.position.set(-e*.24,r*.48,.18),n.add(o);let s=new G(this.geos.unitBox,this.steelBraceMat);s.scale.set(1.2,2.2,3.4),s.position.set(-e*.65,15,0),s.rotation.z=e*.35,n.add(s);let c=new G(this.geos.unitBox,this.floodLightMat);c.scale.set(.28,1.9,3.1),c.position.set(-e*1.18,14.78,0),c.rotation.z=e*.35,n.add(c);let l=new G(this.geos.unitBox,t);return l.scale.set(.08,4.4,1.45),l.position.set(-e*.95,7.6,0),n.add(l),n}_buildSceneryBucket(e,t){let n=new U,r=this.terrain.getBiomeInfo(t).biome.id;if(!this.terrain.getChasmInfo(t).inChasm)for(let i of[-1,1]){if(r===`canyon`){let r=19+(e*17+(i>0?7:0))%14,a=i*(ed.halfWidth+4.8+(e*5+(i>0?3:0))%4),o=this._flankWorldPos(t,a),s=this._buildCanyonCliffWall(r,27.5,11.5,i,e*7+(i>0?11:3));s.position.set(o.x,o.y-2.5,o.z),n.add(s);let c=i*(ed.halfWidth+16+e*9%7),l=this._flankWorldPos(t+9,c),u=this._buildHoodoo(22+e*11%12,4.6,e*5+i);u.position.set(l.x,l.y-3,l.z),n.add(u)}else{let a=r===`sunset`?3:4;for(let r=0;r<a;r++){let a=e*31+r*13+(i>0?17:5),o=t-11+r*7.5+(a%5-2)*1.4,s=i*(ed.halfWidth+2.4+r%2*5.2+a%9*1.35),c=this._flankWorldPos(o,s),l=.88+a*7%11*.095,u=this._buildPine(l);u.position.set(c.x,c.y-.25,c.z),u.rotation.y=a*1.37%(Math.PI*2),n.add(u)}let o=i*(ed.halfWidth+2.2+(e*7+(i>0?3:0))%5),s=this._flankWorldPos(t+4,o);for(let t=0;t<2;t++){let r=new G(this.geos.rockDodec,this.rockMat),a=.9+(e+t*3)%4*.35;r.scale.set(a*1.3,a*.78,a*1.1),r.position.set(s.x+t*i*1.6,s.y+a*.35,s.z-t*1.8),r.rotation.set(t*.4,e+t,0),r.castShadow=!0,r.receiveShadow=!0,n.add(r)}let c=i<0?this.flagRedMat:this.flagCyanMat,l=i*(ed.halfWidth-.35),u=this.terrain.toWorld(t-10,l,0),d=this.terrain.toWorld(t+4,l,0);for(let e of[u,d]){let t=new G(this.geos.unitBox,this.postMat);t.scale.set(.11,1.55,.11),t.position.set(e.x,e.y+.75,e.z),n.add(t)}let f=(u.x+d.x)*.5,p=(u.y+d.y)*.5+.85,m=(u.z+d.z)*.5,h=Math.hypot(d.x-u.x,d.y-u.y,d.z-u.z),g=new G(this.geos.unitBox,c);if(g.scale.set(.08,.78,h),g.position.set(f,p,m),g.rotation.x=Math.atan2(d.y-u.y,Math.abs(d.z-u.z)||1),n.add(g),r===`sunset`){let r=i*(ed.halfWidth+2.8),a=this._flankWorldPos(t-4,r),o=this._getArchAccentMat(i<0?`#ff6d24`:`#ffb800`),s=this._buildFloodlightTower(i,o);if(s.position.set(a.x,a.y-.2,a.z),n.add(s),e%2==0&&i===1){let e=i*(ed.halfWidth+6.5),r=this._flankWorldPos(t+6,e),a=new U;for(let e=0;e<3;e++){let t=new G(this.geos.unitBox,this.postMat);t.scale.set(2.2,1.35+e*1.15,16.5),t.position.set(e*1.75-1.5,(1.35+e*1.15)*.5,0),t.castShadow=!0,a.add(t)}for(let e of[-7.5,0,7.5]){let t=new G(this.geos.unitBox,this.steelBraceMat);t.scale.set(.32,7.4,.32),t.position.set(2.4,3.7,e),a.add(t)}let o=new G(this.geos.unitBox,this.standRoofMat);o.scale.set(7.4,.55,17.6),o.position.set(.2,7.5,0),o.rotation.z=.08,o.castShadow=!0;let s=new G(this.geos.unitBox,this.floodLightMat);s.scale.set(.55,.75,15.5),s.position.set(-2.9,6.95,0),a.add(o,s),a.position.set(r.x,r.y,r.z),n.add(a)}}}if(e%2==0){let e=i*(ed.halfWidth-.5),r=this.terrain.toWorld(t,e,0),a=new G(this.geos.flagPole,this.postMat);a.position.set(r.x,r.y+1.8,r.z);let o=new G(this.geos.flagBanner,i<0?this.flagRedMat:this.flagCyanMat);o.position.set(r.x+i*.58,r.y+3,r.z),o.rotation.y=i*.14,n.add(a,o)}}if(e%7==2){let r=e%2==0?-1:1,i=this.terrain.toDeckWorld(t,r*38,32+e%3*8),a=new U,o=new G(this.geos.balloonSphere,this.balloonMats[e%this.balloonMats.length]);o.scale.set(1,1.22,1);let s=new G(this.geos.balloonStripe,this.whiteBasicMat);s.rotation.x=Math.PI/2;let c=new G(this.geos.balloonBasket,this.woodMat);c.position.y=-9.5,a.add(o,s,c),a.position.set(i.x,i.y,i.z),n.add(a),n.userData.balloon=a,n.userData.balloonBaseY=i.y}return n}};function Kd(e,t){let n=document.createElement(`canvas`);return n.width=e,n.height=t,n}function qd(){let e=Kd(256,512),t=e.getContext(`2d`);t.fillStyle=`#0b101c`,t.fillRect(0,0,256,512);let n=t.createLinearGradient(0,0,256,512);n.addColorStop(0,`#ff1f8e`),n.addColorStop(.28,`#9b2dff`),n.addColorStop(.55,`#00e5ff`),n.addColorStop(.82,`#ff1f8e`),n.addColorStop(1,`#ffd000`),t.fillStyle=n,t.fillRect(0,0,256,512),t.fillStyle=`#0c111d`,t.beginPath(),t.moveTo(0,120),t.lineTo(256,60),t.lineTo(256,365),t.lineTo(0,425),t.closePath(),t.fill(),t.strokeStyle=`#00f5ff`,t.lineWidth=14;for(let e=0;e<4;e++){let n=148+e*56;t.beginPath(),t.moveTo(28,n+32),t.lineTo(128,n-10),t.lineTo(228,n+32),t.stroke()}t.fillStyle=`#ffffff`,t.beginPath(),t.moveTo(128,175),t.lineTo(192,278),t.lineTo(156,278),t.lineTo(128,232),t.lineTo(100,278),t.lineTo(64,278),t.closePath(),t.fill(),t.fillStyle=`#ff248e`,t.fillRect(24,38,208,14),t.fillRect(24,460,208,14),t.fillStyle=`rgba(255,255,255,0.85)`,t.fillRect(10,0,6,512),t.fillRect(240,0,6,512);let r=new qi(e);return r.colorSpace=ze,r}function Jd(){let e=Kd(128,512),t=e.getContext(`2d`),n=t.createLinearGradient(0,0,0,512);n.addColorStop(0,`#ff2e55`),n.addColorStop(.18,`#ffbe0b`),n.addColorStop(.5,`#ffe135`),n.addColorStop(.82,`#ff6b1a`),n.addColorStop(1,`#ff2e55`),t.fillStyle=n,t.fillRect(0,0,128,512),t.fillStyle=`#111827`,t.beginPath(),t.moveTo(0,120),t.lineTo(128,170),t.lineTo(128,345),t.lineTo(0,295),t.closePath(),t.fill(),t.fillStyle=`#ffffff`;for(let e=0;e<3;e++){let n=155+e*44;t.beginPath(),t.moveTo(14,n),t.lineTo(114,n+32),t.lineTo(114,n+44),t.lineTo(14,n+12),t.closePath(),t.fill()}t.fillStyle=`#ffffff`,t.fillRect(16,46,96,12),t.fillRect(16,454,96,12);let r=new qi(e);return r.colorSpace=ze,r}function Yd(){let t=Kd(512,512),n=t.getContext(`2d`),r=n.createLinearGradient(0,0,512,512);r.addColorStop(0,`#00e68a`),r.addColorStop(.5,`#00b894`),r.addColorStop(1,`#00d2ff`),n.fillStyle=r,n.fillRect(0,0,512,512),n.fillStyle=`rgba(14, 23, 38, 0.72)`;for(let e=24;e<512;e+=64)n.fillRect(e,0,20,512);n.strokeStyle=`#ffffff`,n.lineWidth=24;for(let e=60;e<500;e+=110)n.beginPath(),n.moveTo(20,e+90),n.lineTo(256,e),n.lineTo(492,e+90),n.stroke();n.strokeStyle=`#00f5ff`,n.lineWidth=10;for(let e=92;e<500;e+=110)n.beginPath(),n.moveTo(20,e+90),n.lineTo(256,e),n.lineTo(492,e+90),n.stroke();n.fillStyle=`#ff3b22`,n.fillRect(0,210,512,18),n.fillRect(0,390,512,16);let i=new qi(t);return i.wrapS=e,i.wrapT=e,i.repeat.set(.32,.32),i.offset.set(.5,.5),i.colorSpace=ze,i}function Xd(){let e=Kd(256,128),t=e.getContext(`2d`),n=t.createLinearGradient(0,0,256,128);n.addColorStop(0,`#00c8ff`),n.addColorStop(.32,`#5efcff`),n.addColorStop(.55,`#1d8cff`),n.addColorStop(.78,`#c23bff`),n.addColorStop(1,`#00f0ff`),t.fillStyle=n,t.fillRect(0,0,256,128);let r=t.createLinearGradient(0,12,0,68);r.addColorStop(0,`rgba(255,255,255,0.85)`),r.addColorStop(.45,`rgba(255,255,255,0.22)`),r.addColorStop(1,`rgba(255,255,255,0)`),t.fillStyle=r,t.fillRect(0,12,256,56);let i=new qi(e);return i.colorSpace=ze,i}function Zd(e){e.traverse(e=>{e.isMesh&&!e.userData.noShadow&&(e.castShadow=!0,e.receiveShadow=!0)})}function Qd(e,t,n,r,i,a=8){let o=new V().subVectors(t,e),s=new G(new Qi(r,n,o.length(),a),i);return s.position.addVectors(e,t).multiplyScalar(.5),s.quaternion.setFromUnitVectors(new V(0,1,0),o.normalize()),s}function $d(e,t,n,r,i=8,a=28){let o=new K(e,n,t,i,1,a),s=o.attributes.position,c=t*.5,l=e*.5;for(let e=0;e<s.count;e++){let t=s.getX(e),n=s.getY(e),i=s.getZ(e),a=Math.abs(i)/c,o=1-.08*Math.cos(a*Math.PI);if(a>.72){let e=(a-.72)/.28;o*=Math.sqrt(Math.max(.06,1-e*e*.94))}t*=o;let u=Math.cos(a*Math.PI*.5)*.018,d=0;if(a>.72){let e=(a-.72)/.28;d=e*e*r}Math.abs(t)/Math.max(.001,l*o)>.88&&n>0&&(n*=.65),s.setXYZ(e,t,n+u+d,i)}return o.computeVertexNormals(),o}var ef=class{constructor(e){this.root=new U,this.root.scale.setScalar(1.24),e.add(this.root),this.scalePivot=new U,this.rotPivot=new U,this.scalePivot.add(this.rotPivot),this.root.add(this.scalePivot),this.bodyGroup=this._buildRiderBody(),this.rotPivot.add(this.bodyGroup),this.vehicles={board:this._buildSnowboard(),ski:this._buildSkis(),bike:this._buildBike(),wing:this._buildWingsuit()};for(let[e,t]of Object.entries(this.vehicles))t.visible=!1,Zd(t),e===`wing`?this.torso.add(t):this.rotPivot.add(t);Zd(this.bodyGroup),this.swapRing=new G(new wo(1.5,.14,10,32),new li({color:61695,transparent:!0,opacity:0})),this.swapRing.rotation.x=Math.PI/2,this.swapRing.userData.noShadow=!0,this.root.add(this.swapRing),this.apexHalo=new G(new wo(1.35,.085,10,28),new li({color:0xffb800,transparent:!0,opacity:0})),this.apexHalo.position.y=1.2,this.apexHalo.userData.noShadow=!0,this.rotPivot.add(this.apexHalo),this.shadow=new G(new So(2.4,3.2),new li({map:Id(`rgba(12, 22, 42, 0.72)`,`rgba(12, 22, 42, 0)`),transparent:!0,depthWrite:!1})),this.shadow.rotation.x=-Math.PI/2,this.shadow.userData.noShadow=!0,e.add(this.shadow),this.squashY=1,this.squashVy=0,this.wheelSpin=0}_buildRiderBody(){let e=new U,t=new q({color:0xed3c1e,roughness:.44,metalness:.05}),n=new q({color:1449259,roughness:.56,metalness:.08}),r=new q({color:0xf5f8fc,roughness:.4,metalness:.04}),i=new q({color:2107964,roughness:.62,metalness:.04}),a=new q({color:1120034,roughness:.5,metalness:.12}),o=new q({color:1383206,roughness:.48,metalness:.14}),s=new q({color:0xff4c24,roughness:.35,metalness:.15}),c=new q({color:1317155,roughness:.34,metalness:.22}),l=new q({map:Xd(),color:0xffffff,emissive:36792,emissiveIntensity:.42,roughness:.1,metalness:.85}),u=new q({color:856604,roughness:.4,metalness:.25}),d=new q({color:1383206,roughness:.52,metalness:.1}),f=new q({color:1317672,roughness:.54,metalness:.14}),p=new q({color:62975,emissive:58879,emissiveIntensity:1.35,roughness:.2}),m=new q({color:0xffc800,emissive:0xffa800,emissiveIntensity:1,roughness:.2}),h=new q({color:0xffcf14,roughness:.55,metalness:.02,side:2}),g=new q({color:0xff3b22,roughness:.5,side:2});this.hipsGroup=new U,this.hipsGroup.position.set(0,.86,0),e.add(this.hipsGroup);let _=new G(new Zi(.18,.16,8,12),i);_.rotation.z=Math.PI/2,_.scale.set(1,1,.82),this.hipsGroup.add(_);let v=new G(new Qi(.225,.245,.1,14),n);v.position.y=.08,v.scale.set(1.06,1,.72),this.hipsGroup.add(v);let y=e=>{let t=new U;t.position.set(e*.155,-.02,0);let n=new G(new Zi(.108,.26,8,12),i);n.position.set(0,-.19,0),t.add(n);let c=new G(new Zi(.032,.2,6,8),r);c.position.set(e*.09,-.18,.01),t.add(c);let l=new U;l.position.set(0,-.37,0),t.add(l);let u=new G(new Co(.098,10,8),a);u.scale.set(.95,1.05,1.05),u.position.set(0,0,-.025),l.add(u);let d=new G(new Zi(.092,.25,8,12),i);d.position.set(0,-.18,.01),l.add(d);let f=new U;f.position.set(0,-.36,-.02);let p=new G(new Qi(.088,.098,.14,12),o);p.position.set(0,.04,.02);let m=new G(new Zi(.075,.14,8,10),o);m.rotation.x=Math.PI/2,m.position.set(0,-.03,-.05);let h=new G(new K(.16,.045,.31),a);h.position.set(0,-.085,-.04);let g=new G(new K(.15,.055,.08),s);return g.position.set(0,-.04,.08),f.add(p,m,h,g),l.add(f),{hip:t,knee:l}},b=y(-1),x=y(1);this.leftHip=b.hip,this.leftKnee=b.knee,this.rightHip=x.hip,this.rightKnee=x.knee,this.hipsGroup.add(this.leftHip,this.rightHip),this.torso=new U,this.torso.position.set(0,.08,0),this.hipsGroup.add(this.torso);let S=new G(new Qi(.27,.215,.56,16),t);S.position.set(0,.31,0),S.scale.set(1.08,1,.68),this.torso.add(S);let C=new G(new Zi(.18,.24,10,14),t);C.rotation.z=Math.PI/2,C.position.set(0,.55,0),C.scale.set(1.04,1,.85),this.torso.add(C);for(let e of[-1,1]){let t=new G(new Co(.145,12,10),n);t.position.set(e*.23,.56,0),t.scale.set(1.05,.72,1.05),this.torso.add(t)}let w=new G(new Qi(.268,.255,.13,16),r);w.position.set(0,.43,0),w.scale.set(1.1,1,.7),this.torso.add(w);let T=new G(new K(.032,.56,.03),n);T.position.set(0,.33,-.188),this.torso.add(T);let E=new G(new Qi(.145,.175,.13,14),n);E.position.set(0,.67,.01),this.torso.add(E);let D=new G(new Zi(.125,.1,8,12),t);D.rotation.z=Math.PI/2,D.position.set(0,.63,.13),D.scale.set(1,.85,.8),this.torso.add(D);let O=new U;O.position.set(0,.36,.21);let k=new G(new Zi(.165,.26,8,14),f);k.scale.set(1.18,1,.66),O.add(k);let A=new G(new K(.28,.2,.09),n);A.position.set(0,-.08,.09),O.add(A);let ee=new G(new K(.24,.045,.04),p);ee.position.set(0,.11,.115);let j=new G(new K(.16,.032,.04),m);j.position.set(0,.05,.115),O.add(ee,j);for(let e of[-1,1]){let t=new G(new K(.055,.42,.04),f);t.position.set(e*.15,.05,-.39),t.rotation.z=e*-.06,O.add(t)}let te=new G(new K(.32,.045,.045),f);te.position.set(0,.06,-.395);let M=new G(new K(.065,.055,.055),m);M.position.set(0,.06,-.4),O.add(te,M),this.packGroup=O,this.torso.add(O),this.head=new U,this.head.position.set(0,.85,-.01),this.torso.add(this.head);let ne=new G(new Qi(.095,.11,.12,12),n);ne.position.y=-.14,this.head.add(ne);let N=new G(new Co(.215,18,14),c);N.scale.set(.96,1.02,1.12),this.head.add(N);let re=new G(new Zi(.045,.18,6,10),n);re.rotation.x=Math.PI/2,re.position.set(0,.19,.02),this.head.add(re);let ie=new G(new K(.28,.032,.11),c);ie.position.set(0,.11,-.2),ie.rotation.x=.2,this.head.add(ie);let ae=new G(new Qi(.145,.12,.11,14,1,!1,-Math.PI*.45,Math.PI*.9),c);ae.rotation.y=Math.PI,ae.position.set(0,-.1,-.05),this.head.add(ae);let oe=new G(new Qi(.222,.218,.115,20,1,!0,Math.PI*.68,Math.PI*.64),l);oe.position.set(0,.02,-.02),this.head.add(oe);let se=new G(new wo(.22,.014,8,22,Math.PI*.66),u);se.rotation.x=Math.PI/2,se.rotation.z=Math.PI*.67,se.position.set(0,.075,-.02);let ce=se.clone();ce.position.set(0,-.035,-.02),this.head.add(se,ce);let le=new G(new Qi(.212,.212,.068,20,1,!0,-Math.PI*.68,Math.PI*1.36),r);le.position.set(0,.02,.01),this.head.add(le);let P=new G(new wo(.152,.038,8,18),h);P.rotation.x=Math.PI/2,P.position.set(0,.68,0),this.torso.add(P),this.scarfAnchor=new U,this.scarfAnchor.position.set(0,.67,0),this.torso.add(this.scarfAnchor),this.scarfSegs=[];let ue=this.scarfAnchor,de=.2;for(let e=0;e<4;e++){let t=new U;e===0?t.position.set(0,-.01,.16):t.position.set(0,0,de);let n=.135-e*.018,r=new G(new K(n,.024,.22),h);r.position.set(0,0,de*.5);let i=new G(new K(n*.34,.028,.21500000000000002),g);i.position.set(0,0,de*.5),t.add(r,i),ue.add(t),this.scarfSegs.push(t),ue=t}let fe=e=>{let i=new U;i.position.set(e*.32,.56,0);let a=new G(new Zi(.084,.21,8,12),t);a.position.set(0,-.15,0),i.add(a);let o=new U;o.position.set(0,-.29,0),i.add(o);let s=new G(new Co(.078,10,8),n);o.add(s);let c=new G(new Zi(.072,.2,8,12),t);c.position.set(0,-.14,0),o.add(c);let l=new G(new Qi(.076,.07,.06,10),r);l.position.set(0,-.24,0),o.add(l);let u=new G(new Zi(.062,.075,8,10),d);u.position.set(0,-.31,-.01),o.add(u);let f=this._buildSkiPole(e);return f.position.set(0,-.33,-.02),f.visible=!1,o.add(f),{shoulder:i,elbow:o,poleGroup:f}},pe=fe(-1),me=fe(1);return this.leftArm=pe.shoulder,this.leftElbow=pe.elbow,this.rightArm=me.shoulder,this.rightElbow=me.elbow,this.skiPoles=[pe.poleGroup,me.poleGroup],this.torso.add(this.leftArm,this.rightArm),e}_buildSkiPole(e){let t=new U,n=new q({color:0xe6294a,roughness:.3,metalness:.55}),r=new q({color:1382948,roughness:.7}),i=new q({color:0xffd000,roughness:.4}),a=new q({color:0xcbd5e1,metalness:.85,roughness:.2}),o=new U;o.rotation.x=1.18,o.rotation.z=e*-.14,t.add(o);let s=new G(new Qi(.026,.022,.16,8),r);s.position.y=.04;let c=new G(new Qi(.015,.011,1.24,8),n);c.position.y=-.62;let l=new G(new Qi(.075,.065,.018,12),i);l.position.y=-1.12;let u=new G(new $i(.013,.09,6),a);return u.rotation.x=Math.PI,u.position.y=-1.27,o.add(s,c,l,u),t}_buildSnowboard(){let e=new U,t=new q({map:qd(),emissive:2230314,emissiveIntensity:.18,roughness:.22,metalness:.16}),n=new q({color:0xdbe4ee,metalness:.9,roughness:.18}),r=new q({color:1383465,roughness:.45,metalness:.2}),i=new q({color:58879,emissive:31385,emissiveIntensity:.35,roughness:.3}),a=new G($d(.48,2.28,.055,.18,8,28),t);a.position.y=.07,e.add(a);let o=new G($d(.496,2.295,.024,.18,8,28),n);o.position.y=.056,e.add(o);for(let[t,n]of[[-.36,.24],[.36,-.24]]){let a=new U;a.position.set(0,.11,t),a.rotation.y=n;let o=new G(new K(.32,.036,.22),r),s=new G(new K(.045,.22,.19),r);s.position.set(.145,.11,0),s.rotation.z=-.18;let c=new G(new wo(.11,.022,6,12,Math.PI),i);c.rotation.y=Math.PI/2,c.position.set(.02,.08,0);let l=new G(new wo(.095,.018,6,12,Math.PI),r);l.rotation.y=Math.PI/2,l.position.set(-.09,.045,0),a.add(o,s,c,l),e.add(a)}return e}_buildSkis(){let e=new U,t=new q({map:Jd(),roughness:.24,metalness:.18}),n=new q({color:0xdce5f0,metalness:.9,roughness:.2}),r=new q({color:1449257,roughness:.42,metalness:.3}),i=new q({color:0xff2e55,roughness:.35,metalness:.25}),a=$d(.165,2.38,.042,.18,6,28),o=$d(.178,2.392,.018,.18,6,28);for(let s of[-.19,.19]){let c=new U;c.position.set(s,.06,0);let l=new G(a,t),u=new G(o,n);u.position.y=-.014,c.add(l,u);let d=new G(new K(.11,.03,.48),r);d.position.set(0,.038,.02);let f=new G(new K(.12,.065,.13),i);f.position.set(0,.068,-.17);let p=new G(new K(.115,.085,.15),r);p.position.set(0,.078,.19);let m=new G(new K(.1,.03,.11),i);m.position.set(0,.125,.2),c.add(d,f,p,m),e.add(c)}return e}_buildBike(){let e=new U,t=new q({color:0xff7b1a,emissive:7021056,emissiveIntensity:.38,roughness:.24,metalness:.58}),n=new q({color:1712690,roughness:.38,metalness:.28}),r=new q({color:0xffcc33,emissive:6045184,emissiveIntensity:.32,roughness:.14,metalness:.9}),i=new q({color:0xe2eaf4,roughness:.18,metalness:.92}),a=new q({color:1448482,roughness:.85,metalness:.05}),o=new q({color:0xffd400,emissive:7361792,emissiveIntensity:.4,roughness:.25,metalness:.45}),s=new q({color:0xff294a,emissive:5572628,emissiveIntensity:.3,roughness:.3,metalness:.4}),c=e=>{let t=new U;t.position.set(0,.48,e);let r=new G(new wo(.41,.105,10,24),a);r.rotation.y=Math.PI/2,t.add(r);for(let e=0;e<18;e++){let n=e/18*Math.PI*2,r=new G(new K(.185,.044,.072),a);r.position.set(0,Math.cos(n)*.505,Math.sin(n)*.505),r.rotation.x=-n,t.add(r)}let s=new G(new wo(.315,.034,8,22),n);s.rotation.y=Math.PI/2;let c=new G(new wo(.295,.018,6,22),o);c.rotation.y=Math.PI/2,t.add(s,c);let l=new G(new Qi(.055,.055,.18,10),i);l.rotation.z=Math.PI/2,t.add(l);for(let e=0;e<6;e++){let n=new G(new Qi(.01,.01,.62,5),i);n.rotation.x=e/6*Math.PI,t.add(n)}let u=new G(new Qi(.165,.165,.016,16),i);return u.rotation.z=Math.PI/2,u.position.x=-.085,t.add(u),t};this.frontWheel=c(-.94),this.rearWheel=c(.88),e.add(this.frontWheel,this.rearWheel);let l=new V(0,1.2,-.63),u=new V(0,.98,-.72),d=new V(0,.46,.06),f=new V(0,.9,.25),p=new V(0,1.05,.31),m=new V(-.09,.48,.88),h=new V(.09,.48,.88),g=new V(0,.8,.21);e.add(Qd(u,l,.056,.056,t,10)),e.add(Qd(l,f,.05,.058,t,10)),e.add(Qd(u,d,.068,.062,t,10)),e.add(Qd(d,f,.05,.046,t,10)),e.add(Qd(new V(-.065,.46,.08),m,.036,.028,t,8)),e.add(Qd(new V(.065,.46,.08),h,.036,.028,t,8)),e.add(Qd(new V(-.065,.8,.24),m,.032,.026,i,8)),e.add(Qd(new V(.065,.8,.24),h,.032,.026,i,8));let _=new V(0,.58,-.05);e.add(Qd(_,g,.028,.028,n,8));let v=new V().subVectors(g,_),y=new jt().setFromUnitVectors(new V(0,1,0),v.clone().normalize());for(let t=0;t<5;t++){let n=.22+t*.14,i=new G(new wo(.052,.015,6,12),r);i.position.lerpVectors(_,g,n),i.quaternion.copy(y),i.rotateX(Math.PI/2),e.add(i)}for(let t of[-1,1]){let n=t*.105,a=new V(n,.48,-.94),o=new V(n,.9,-.75),s=new V(n,1.26,-.6);e.add(Qd(a,o,.038,.042,i,10)),e.add(Qd(o,s,.032,.032,r,10))}let b=new G(new K(.26,.045,.095),n);b.position.set(0,.98,-.72);let x=new G(new K(.26,.044,.095),n);x.position.set(0,1.24,-.61);let S=new G(new K(.05,.085,.075),s);S.position.set(-.09,.58,-.84),e.add(b,x,S);let C=new G(new K(.08,.07,.12),i);C.position.set(0,1.29,-.63),e.add(C);for(let n of[-1,1]){let r=new V(0,1.3,-.64),a=new V(n*.52,1.34,-.56);e.add(Qd(r,a,.024,.022,i,8));let o=new V(n*.34,1.326,-.588);e.add(Qd(o,a,.034,.034,t,8))}e.add(Qd(f,p,.024,.024,i,8));let w=new G(new Zi(.07,.22,6,10),n);w.rotation.x=Math.PI/2,w.scale.set(1.15,1,.55),w.position.set(0,1.08,.31),e.add(w);let T=new G(new Qi(.065,.065,.17,12),n);T.rotation.z=Math.PI/2,T.position.copy(d);let E=new G(new Qi(.13,.13,.02,16),i);E.rotation.z=Math.PI/2,E.position.set(.085,.46,.06),e.add(T,E);for(let t of[-1,1]){let n=new G(new K(.12,.032,.14),r);n.position.set(t*.2,.44,.06+t*.04),e.add(n)}return e}_buildWingsuit(){let e=new U,t=new q({map:Yd(),color:0xffffff,emissive:408878,emissiveIntensity:.28,roughness:.52,metalness:.08,side:2}),n=new q({color:1450035,roughness:.48,metalness:.18}),r=new q({color:61695,emissive:55807,emissiveIntensity:1.15,roughness:.2}),i=new q({color:2503236,roughness:.26,metalness:.84}),a=new q({color:0xff6b1a,emissive:0xff5500,emissiveIntensity:1.35,roughness:.2,metalness:.5});this.wingMembraneGroup=new U,this.wingMembraneGroup.position.set(0,0,0),e.add(this.wingMembraneGroup);let o=new Ma;o.moveTo(-.26,.56),o.quadraticCurveTo(-.58,.43,-.9,.27),o.quadraticCurveTo(-.84,-.26,-.24,-.76),o.lineTo(-.17,0),o.closePath();let s=new _o(o,{depth:.022,bevelEnabled:!0,bevelThickness:.008,bevelSize:.008,bevelSegments:2});s.translate(0,0,-.011),this.wingSidePivots=[];for(let e of[-1,1]){let n=new U;n.position.set(e*.26,.56,0);let i=new G(s,t);i.position.set(-e*.26,-.56,0),e===1&&(i.scale.x=-1),n.add(i);let a=new V(0,0,.01),o=new V(e*.64,-.29,.01);n.add(Qd(a,o,.018,.013,r,6)),this.wingMembraneGroup.add(n),this.wingSidePivots.push({side:e,pivot:n})}let c=new Ma;c.moveTo(-.11,0),c.lineTo(.11,0),c.lineTo(.24,-.72),c.quadraticCurveTo(0,-.78,-.24,-.72),c.closePath();let l=new _o(c,{depth:.016,bevelEnabled:!0,bevelThickness:.006,bevelSize:.006,bevelSegments:2});l.translate(0,0,-.008),this.wingTailPivot=new U,this.wingTailPivot.position.set(0,-.05,0);let u=new G(l,t);this.wingTailPivot.add(u),this.wingMembraneGroup.add(this.wingTailPivot);let d=new G(new K(.42,.44,.14),n);d.position.set(0,.36,.24),this.wingMembraneGroup.add(d);let f=new li({color:58879,transparent:!0,opacity:.72}),p=new li({color:0xfff3c4,transparent:!0,opacity:.94}),m=new li({color:0xff8c1a,transparent:!0,opacity:.88});this.wingFlames=[],this.wingShockDiamonds=[];for(let e of[-.23,.23]){let t=new U;t.position.set(e,.28,.32),t.rotation.x=Math.PI/2-.16,t.rotation.y=e>0?.08:-.08;let n=new G(new Qi(.068,.078,.42,12),i);n.rotation.x=Math.PI/2,t.add(n);let o=new G(new wo(.076,.012,8,14),r);o.position.z=-.22,t.add(o);let s=new G(new Qi(.074,.06,.11,12),a);s.rotation.x=Math.PI/2,s.position.z=.25,t.add(s);let c=new U;c.position.z=.31;let l=new G(new $i(.075,.72,10),f);l.rotation.x=Math.PI/2,l.position.z=.36,l.userData.noShadow=!0;let u=new G(new $i(.042,.46,8),p);u.rotation.x=Math.PI/2,u.position.z=.23,u.userData.noShadow=!0;let d=new G(new xo(.036,0),m);d.scale.set(.85,.85,1.5),d.position.z=.18,d.userData.noShadow=!0;let h=new G(new xo(.026,0),m);h.scale.set(.85,.85,1.4),h.position.z=.38,h.userData.noShadow=!0,c.add(l,u,d,h),t.add(c),this.wingMembraneGroup.add(t),this.wingFlames.push(c),this.wingShockDiamonds.push(d,h)}return e}triggerSquash(e){this.squashVy+=e}update(e,t){let n=e.terrain.toDeckWorld(e.s,e.u,e.h),r=e.terrain.getChasmInfo(e.s),i=e.terrain.toWorld(e.s,e.u,0);this.root.position.set(n.x,r.inChasm?n.y:i.y+e.h,n.z);for(let[t,n]of Object.entries(this.vehicles))n.visible=t===e.vehicle;let a=e.vehicle===`ski`;for(let e of this.skiPoles)e.visible=a;this.vehicles.board.position.set(0,0,0),this.vehicles.board.rotation.set(0,0,0),this.vehicles.ski.position.set(0,0,0),this.vehicles.ski.rotation.set(0,0,0),this.squashVy+=((1-this.squashY)*120-this.squashVy*14)*t,this.squashY=Math.max(.62,Math.min(1.38,this.squashY+this.squashVy*t));let o=1/Math.sqrt(this.squashY);this.scalePivot.scale.set(o,this.squashY,o);let s=-Math.atan2(e.terrain.centerXSlope(e.s),1),c=e.mode===`ground`?Math.atan2(e.terrain.baseYSlope(e.s),1):0;this.root.rotation.set(0,s,0);let l=1-Math.exp(-15*Math.min(t,.05)),u=(e,t,n,r)=>{e.rotation.x+=(t-e.rotation.x)*l,e.rotation.y+=(n-e.rotation.y)*l,e.rotation.z+=(r-e.rotation.z)*l},d=e.vehicle===`wing`&&e.mode===`air`,f=e.vehicle===`bike`,p=e.vehicle===`board`,m=(e.crouchCharge||0)*.55+(e.boosting?.25:0),h=e.carveIntensity||0,g=e.steerSmooth||0,_=Math.max(0,1-this.squashY)*1.4,v=e.mode===`ground`&&e.speed>10?Math.sin(e.time*(f?13.5:8.5))*(f?.032:.018):0,y=f?.34+v:0,b=f?.14:0,x=0,S=p?Math.PI*.36:0,C=.81,w=-.34,T=0,E=-g*.16,D=.24,O=-g*.24,k=0,A=.45,ee=-.1,j=.45,te=.1,M=-.8,ne=-.8,N=.3,re=.1,ie=-.45,ae=.3,oe=-.1,se=.45,ce=.5,le=.1,P=.5,ue=-.1;if(d){let t=e.wingPitch||0,n=Math.min(1,(e.wingFlareBurstT||0)/.7),r=Math.max(0,-t),i=Math.max(0,t)+n*.4,a=Math.sin(e.time*18)*.025;x=-Math.PI*.48+i*.1-r*.07,y=.9+i*.04,b=.78,C=.86,w=.04+i*.16-r*.12,T=-g*.14,E=-g*.2,D=.62+i*.18-r*.14,O=-g*.26,A=.04-i*.12+Math.max(0,g)*.12+a,ee=-.14-i*.04+r*.04,j=.04-i*.12+Math.max(0,-g)*.12-a,te=.14+i*.04-r*.04,M=-.06-r*.1-Math.max(0,g)*.14,ne=-.06-r*.1-Math.max(0,-g)*.14;let o=1.08+i*.12-r*.28;N=-.06-r*.14+i*.1-g*.12,re=.18+r*.22-i*.08,ie=-o+g*.1,ae=-.06-r*.14+i*.1+g*.12,oe=-.18-r*.22+i*.08,se=o+g*.1,ce=.12+r*.18,le=0,P=.12+r*.18,ue=0}else if(f){let e=.62+m*.34+_*.32;C=.78-e*.09,w=-.74-m*.18,T=0,E=-g*.16,D=.54,O=-g*.24,A=.68+e*.2,ee=-.14,j=.58+e*.2,te=.14,M=-1.08-e*.24,ne=-.98-e*.24,N=1.05+m*.12,re=.12,ie=-.34,ae=1.05+m*.12,oe=-.12,se=.34,ce=.46+e*.14,le=.14,P=.46+e*.14,ue=-.14}else{let e=.52+m*.6+h*.32+_*.54;C=.81-e*.13+v,w=-.32-m*.44,T=p?-.26:0,E=-g*.18,D=.22+m*.22,O=p?-.44-g*.2:-g*.26,A=e*.82,ee=p?-.18:-.06,j=e*.82,te=p?.18:.06,M=-e*1.44,ne=-e*1.44,a?(N=.44+m*.2,re=.08,ie=-.34-h*.18,ae=.44+m*.2,oe=-.08,se=.34+h*.18,ce=.72,le=.08,P=.72,ue=-.08):(N=.34+m*.16,re=.12,ie=-.48-h*.26,ae=-.14,oe=-.1,se=.52+h*.26,ce=.54,le=.12,P=.48,ue=-.1)}if(e.mode===`air`&&!d){if(e.uberInAir)C=.84,w=-.88,T=0,E=0,A=-.32,ee=-.2,j=-.32,te=.2,M=-.24,ne=-.24,N=2.35,re=0,ie=-.75,ae=2.35,oe=0,se=.75,ce=.12,le=0,P=.12,ue=0;else if(e.grabbing){let t=e.grabObj&&e.grabObj.name||``,n=t.includes(`METHOD`)||t.includes(`JAPAN`);C=.62,w=-1.04,T=p?-.44:-.14,E=n?.38:.24,D=.44,O=-.32,k=-.16,A=1.48,ee=-.24,j=1.38,te=.24,M=-2.14,ne=-2.06,N=1.25,re=.24,ie=.44,ce=.32,le=0,ae=.45,oe=-.2,se=2.42,P=.2,ue=0,p?(this.vehicles.board.position.set(.16,.4,.1),this.vehicles.board.rotation.set(-.42,n?.48:.3,n?.62:.5)):a&&(this.vehicles.ski.position.set(.05,.35,.08),this.vehicles.ski.rotation.set(-.38,.32,.5))}}if(this.bodyGroup.position.x+=(0-this.bodyGroup.position.x)*l,this.bodyGroup.position.y+=(y-this.bodyGroup.position.y)*l,this.bodyGroup.position.z+=(b-this.bodyGroup.position.z)*l,u(this.bodyGroup,x,S,0),this.hipsGroup.position.y+=(C-this.hipsGroup.position.y)*l,u(this.torso,w,T,E),u(this.head,D,O,k),u(this.leftHip,A,0,ee),u(this.rightHip,j,0,te),u(this.leftKnee,M,0,0),u(this.rightKnee,ne,0,0),u(this.leftArm,N,re,ie),u(this.rightArm,ae,oe,se),u(this.leftElbow,ce,0,le),u(this.rightElbow,P,0,ue),this.packGroup&&(this.packGroup.visible=e.vehicle!==`wing`),this.wingMembraneGroup&&e.vehicle===`wing`){let t=e.wingPitch||0,n=Math.min(1,(e.wingFlareBurstT||0)/.7),r=Math.max(0,-t),i=Math.max(0,t)*.1+n*.12,a=d?Math.max(.86,1+i-r*.16):.65;if(this.wingMembraneGroup.scale.x+=(a-this.wingMembraneGroup.scale.x)*l,this.wingMembraneGroup.rotation.set(0,0,0),this.wingMembraneGroup.position.set(0,0,0),this.wingSidePivots){let t=Math.min(1.5,Math.max(.4,(e.speed||45)/55));for(let{side:n,pivot:a}of this.wingSidePivots){let o=d?Math.sin(e.time*(26+n*3.5)+n)*.045*t:0,s=d?n*(i*.14-r*.16):n*.18;u(a,0,d?-n*(i*.16+o)+g*.12:0,s)}}if(this.wingTailPivot){let r=d?Math.sin(e.time*24)*.04:0,i=d?t*.14+n*.14+r:0,a=d?-g*.14:0;u(this.wingTailPivot,i,a,0)}}if(f&&this.frontWheel&&(this.wheelSpin-=e.speed*t*2.1,this.frontWheel.rotation.x=this.wheelSpin,this.rearWheel.rotation.x=this.wheelSpin),e.vehicle===`wing`&&this.wingFlames){let t=(e.wingFlareBurstT||0)>0,n=e.boosting||e.apexActiveT>0||t,r=(t?2.45:n?1.85:.95)+Math.sin(e.time*48)*.24,i=t?1.38:n?1.15:.92;for(let e of this.wingFlames)e.scale.set(i,i,r);for(let t=0;t<this.wingShockDiamonds.length;t++){let n=this.wingShockDiamonds[t],r=.85+Math.sin(e.time*55+t*1.7)*.24;n.scale.set(.85*r,.85*r,1.5*r)}}if(e.vehicle===`wing`)this.scarfAnchor.visible=!1;else{this.scarfAnchor.visible=!0,this._qParent||=new jt,this._qParent.copy(this.bodyGroup.quaternion).multiply(this.torso.quaternion).invert(),this.scarfAnchor.quaternion.copy(this._qParent);let t=(e.speed||0)<10||(e.s||0)<1,n=Math.min(1.4,Math.max(.35,(e.speed||25)/42)),r=14+n*8;for(let i=0;i<this.scarfSegs.length;i++){let a=this.scarfSegs[i],o=e.time*r-i*1.1;if(t)a.rotation.x=(i===0?.95:.16)+Math.sin(e.time*3.5-i*.8)*.04,a.rotation.y=Math.cos(e.time*2.8-i*.7)*.05,a.rotation.z=0;else{let e=(.055+i*.035)*n,t=i===0?.28:.06;a.rotation.x=Math.max(.06,t+Math.sin(o)*e),a.rotation.y=-g*(.14+i*.05)+Math.cos(o*.85)*e*.8,a.rotation.z=Math.sin(o*.7)*.06}}}if(e.mode===`wipeout`)this.rotPivot.rotation.set(e.time*12,e.time*9,e.time*14);else if(e.mode===`air`){let t=At.degToRad(e.spinDeg),n=At.degToRad(e.flipDeg),r=d?-g*.78:-g*.22,i=d?Math.max(-.58,Math.min(.58,(e.wingPitch||0)*.48+e.vy*.022)):n;this.rotPivot.rotation.set(i,t,r)}else if(e.mode===`rail`){let t=e.vehicle===`board`?e.railSwitchCount%2==0?.55:-.55:0;this.rotPivot.rotation.set(c,t,Math.sin(e.time*14)*.08)}else{let t=-g*(a?.46:.36),n=-g*.22+(e.fakieYaw||0),r=0,i=0,o=0;if(e.manualing){let t=Math.sin(e.time*10);f?(r=.44+t*.04,i=t*.06):p?(r=.34+t*.04,o=.22*Math.sin(e.time*4.5),i=t*.07):a&&(r=.32+t*.035,i=t*.05)}this.rotPivot.rotation.set(c+r,n+o,t+i)}if(e.swapFlashT>0){let t=1-e.swapFlashT/.45;this.swapRing.visible=!0,this.swapRing.position.y=.9,this.swapRing.scale.setScalar(.6+t*2.2),this.swapRing.material.opacity=(1-t)*.95,this.swapRing.material.color.set(e.getVehicleSpec().color)}else this.swapRing.visible=!1;if(e.apexActiveT>0?(this.apexHalo.visible=!0,this.apexHalo.position.y=.24,this.apexHalo.material.opacity=.24,this.apexHalo.rotation.y=e.time*3.5,this.apexHalo.rotation.x=Math.PI/2):this.apexHalo.visible=!1,r.inChasm)this.shadow.visible=!1;else{this.shadow.visible=!0,this.shadow.position.set(i.x,i.y+.09,i.z);let t=Math.max(.15,1-e.h/18);this.shadow.scale.setScalar(.85+e.h*.06),this.shadow.material.opacity=t*.65}}},tf=8,nf=64,rf=[3732859,0xff2e93,54527,0xffc400,0xff6b2b,0xb967ff,1108106,0xff4d6d];function af(){let e=new jr,t=new Float32Array([0,.04,-.75,-1.25,-.02,.65,0,.02,.55,0,.04,-.75,0,.02,.55,1.25,-.02,.65]);return e.setAttribute(`position`,new gr(t,3)),e.computeVertexNormals(),e}var of=class{constructor(e){this.scene=e,this.root=new U,e.add(this.root),this._initSharedAssets(),this.pool=Array.from({length:tf},(e,t)=>this._buildRivalUnit(rf[t%rf.length])),this._initInstancedPack(),this._dummy=new On,this._tmpColor=new W,this._visibleBuf=[]}_initSharedAssets(){this.geos={torso:new Qi(.24,.19,.58,7),shoulder:new K(.56,.18,.24),legs:new K(.34,.62,.22),arm:new K(.11,.44,.11),helmet:new Co(.21,8,7),visor:new K(.32,.11,.14),pack:new K(.26,.34,.14),board:new K(.46,.06,2.08),ski:new K(.14,.05,2.02),skiPole:new Qi(.015,.012,1.15,5),bikeFrame:new K(.14,.54,1.32),bikeWheel:new wo(.36,.075,6,10),bikeBar:new K(.76,.065,.065),wing:af(),jetPod:new Qi(.075,.09,.46,6),chevron:new $i(.34,.56,3),shadow:new So(2.1,2.8),instBody:new K(.48,.72,.32),instDark:new K(.34,.85,.26),instGear:new K(.44,.16,1.95)},this.mats={pants:new q({color:1778483,roughness:.68,metalness:.05}),helmet:new q({color:1185828,roughness:.34,metalness:.28}),visor:new q({color:0xe6fbff,emissive:35020,emissiveIntensity:.48,roughness:.12,metalness:.85}),metal:new q({color:2503237,roughness:.4,metalness:.65}),tire:new q({color:1316896,roughness:.85,metalness:.05}),whiteStripe:new li({color:0xffffff})},this.shadowTex=Id(`rgba(12, 22, 42, 0.68)`,`rgba(12, 22, 42, 0)`)}_initInstancedPack(){let e=new q({color:0xffffff,roughness:.42,metalness:.1}),t=new q({color:1581104,roughness:.65,metalness:.12}),n=new q({color:0xffffff,roughness:.35,metalness:.2}),r=new q({color:0xffffff,roughness:.35,metalness:.15,side:2});this.instTorso=new Mi(this.geos.instBody,e,nf),this.instLegsHead=new Mi(this.geos.instDark,t,nf),this.instGear=new Mi(this.geos.instGear,n,nf),this.instWing=new Mi(this.geos.wing,r,nf);for(let e of[this.instTorso,this.instLegsHead,this.instGear,this.instWing])e.count=0,e.frustumCulled=!1,e.castShadow=!1,e.receiveShadow=!1,this.root.add(e)}_buildRivalUnit(e){let t=new U;t.scale.setScalar(1.18),t.visible=!1,this.root.add(t);let n=new U;t.add(n);let r=new U;n.add(r);let i=new q({color:e,emissive:e,emissiveIntensity:.16,roughness:.4,metalness:.08}),a=new q({color:e,emissive:e,emissiveIntensity:.24,roughness:.36,metalness:.15,side:2}),o=new li({color:e}),s=new G(this.geos.legs,this.mats.pants);s.position.y=.46,r.add(s);let c=new G(this.geos.torso,i);c.position.y=1.04,r.add(c);let l=new G(this.geos.shoulder,i);l.position.y=1.24,r.add(l);let u=new G(this.geos.pack,this.mats.pants);u.position.set(0,1.08,.19),r.add(u);for(let e of[-1,1]){let t=new G(this.geos.arm,i);t.position.set(e*.33,1.04,-.04),t.rotation.z=e*.24,t.rotation.x=-.28,r.add(t)}let d=new G(this.geos.helmet,this.mats.helmet);d.position.set(0,1.54,-.02),r.add(d);let f=new G(this.geos.visor,this.mats.visor);f.position.set(0,1.54,-.17),r.add(f);let p={},m=new U,h=new G(this.geos.board,i);h.position.y=.08,m.add(h),p.board=m;let g=new U;for(let e of[-1,1]){let t=new G(this.geos.ski,i);t.position.set(e*.18,.07,0),g.add(t);let n=new G(this.geos.skiPole,this.mats.whiteStripe);n.position.set(e*.44,.64,.18),n.rotation.x=.72,g.add(n)}p.ski=g;let _=new U,v=new G(this.geos.bikeFrame,i);v.position.set(0,.54,0),_.add(v);let y=new G(this.geos.bikeBar,this.mats.metal);y.position.set(0,.96,-.56),_.add(y);let b=[];for(let e of[-.66,.66]){let t=new G(this.geos.bikeWheel,this.mats.tire);t.rotation.y=Math.PI/2,t.position.set(0,.38,e),_.add(t),b.push(t)}p.bike=_;let x=new U,S=new G(this.geos.wing,a);S.position.set(0,1.05,.05),x.add(S);for(let e of[-1,1]){let t=new G(this.geos.jetPod,this.mats.metal);t.rotation.x=Math.PI/2,t.position.set(e*.18,1.08,.32),x.add(t)}p.wing=x;for(let e of Object.values(p))e.visible=!1,n.add(e);let C=new G(this.geos.chevron,o);C.rotation.x=Math.PI,C.position.y=3.05,t.add(C);let w=new Hr({transparent:!0,depthTest:!1,depthWrite:!1}),T=new ni(w);T.position.set(0,3.85,0),T.scale.set(3.2,.8,1),T.visible=!1,t.add(T);let E=new G(this.geos.shadow,new li({map:this.shadowTex,transparent:!0,opacity:.58,depthWrite:!1}));return E.rotation.x=-Math.PI/2,E.visible=!1,this.root.add(E),{root:t,rotPivot:n,bodyPivot:r,vehicles:p,wheels:b,marker:C,nameSprite:T,nameMat:w,lastNameKey:``,shadow:E,jacketMat:i,wingMat:a,markerMat:o,lastColor:null,leanSmooth:0,tumblePhase:0}}_getNameTexture(e,t=`#00e5ff`){this._nameTexCache||=new Map;let n=`${e}|${t}`;if(this._nameTexCache.has(n))return this._nameTexCache.get(n);let r=document.createElement(`canvas`);r.width=256,r.height=64;let i=r.getContext(`2d`);i&&(i.clearRect(0,0,256,64),i.fillStyle=`rgba(8, 16, 30, 0.82)`,i.strokeStyle=t,i.lineWidth=3,i.beginPath(),i.moveTo(24,10),i.lineTo(232,10),i.quadraticCurveTo(246,10,246,24),i.lineTo(246,40),i.quadraticCurveTo(246,54,232,54),i.lineTo(24,54),i.quadraticCurveTo(10,54,10,40),i.lineTo(10,24),i.quadraticCurveTo(10,10,24,10),i.closePath(),i.fill(),i.stroke(),i.font=`800 22px system-ui, -apple-system, sans-serif`,i.textAlign=`center`,i.textBaseline=`middle`,i.fillStyle=`#ffffff`,i.fillText(String(e||`RIDER`).slice(0,15),128,33));let a=new qi(r);return a.colorSpace=ze,this._nameTexCache.set(n,a),a}update(e,t){let n=e&&e.rivals||[],r=e&&e.time||0,i=Math.min(t||.016,.05);if(!e||!e.terrain||n.length===0){for(let e=0;e<this.pool.length;e++)this.pool[e].root.visible=!1,this.pool[e].shadow.visible=!1;this.instTorso.count=0,this.instLegsHead.count=0,this.instGear.count=0,this.instWing.count=0;return}let a=this._visibleBuf;a.length=0;for(let t=0;t<n.length;t++){let r=n[t],i=r.s-e.s;if(i<-28||i>280)continue;let o=r.h||0;if(i>-6.5&&i<2.2&&Math.abs(r.u-e.u)<1.35&&Math.abs(o-(e.h||0))<1.8)continue;let s=i*i+(r.u-e.u)*(r.u-e.u);a.push({r,distSq:s,relS:i})}let o=-1,s=-1/0;for(let e=0;e<n.length;e++)n[e].s>s&&(s=n[e].s,o=n[e].id);a.sort((e,t)=>!!e.r.isHuman==!!t.r.isHuman?e.distSq-t.distSq:e.r.isHuman?-1:1);let c=Math.min(tf,a.length);for(let t=0;t<this.pool.length;t++){let n=this.pool[t];if(t>=c){n.root.visible=!1,n.shadow.visible=!1;continue}let{r:s}=a[t],l=e.massDrop&&s.id===o;n.root.visible=!0;let u=s.color||rf[s.id%rf.length];n.lastColor!==u&&(n.lastColor=u,this._tmpColor.set(u),n.jacketMat.color.copy(this._tmpColor),n.jacketMat.emissive.copy(this._tmpColor),n.wingMat.color.copy(this._tmpColor),n.wingMat.emissive.copy(this._tmpColor)),n.jacketMat.emissiveIntensity=s.boosting?.55:.16,n.markerMat.color.set(l?0xffd000:u);let d=s.h||0,f=e.terrain.toDeckWorld(s.s,s.u,d),p=e.terrain.getChasmInfo(s.s),m=e.terrain.toWorld(s.s,s.u,0),h=p.inChasm?f.y:m.y+d,g=(s.downedT||0)>0,_=g?Math.abs(Math.sin(r*10+s.id))*.65:0;n.root.position.set(f.x,h+_,f.z);let v=-Math.atan2(e.terrain.centerXSlope(s.s),1),y=d<=.25&&!p.inChasm?Math.atan2(e.terrain.baseYSlope(s.s),1):0;n.root.rotation.set(0,v,0);let b=s.vehicle&&n.vehicles[s.vehicle]?s.vehicle:`board`;if(n.vehicles.board.visible=b===`board`,n.vehicles.ski.visible=b===`ski`,n.vehicles.bike.visible=b===`bike`,n.vehicles.wing.visible=b===`wing`,b===`bike`&&n.wheels){let e=(s.speed||35)*i*2.2;n.wheels[0].rotation.z-=e,n.wheels[1].rotation.z-=e}let x=typeof s.steer==`number`?Math.max(-1,Math.min(1,s.steer)):Math.max(-1,Math.min(1,(s.vu||0)/12));if(n.leanSmooth+=(x-n.leanSmooth)*Math.min(1,i*10),g)n.tumblePhase+=i*13.5,n.rotPivot.rotation.set(n.tumblePhase*1.15,n.tumblePhase*.9,n.tumblePhase*1.45),n.bodyPivot.rotation.set(0,0,0),n.marker.visible=!1;else{let i=d>.35||s.mode===`air`||p.inChasm,a=b===`wing`;if(n.marker.visible=!!s.isHuman||!e.massDrop||t<4,n.marker.visible&&(n.marker.position.y=(a&&i?2.45:3.05)+Math.sin(r*5.2+(Number(s.id)||t)*1.7)*.2,n.marker.rotation.y=r*2.2+(Number(s.id)||t)),n.nameSprite){if(s.isHuman&&s.name){let e=`${s.emote?`${s.emote} `:s.isTrickKing?`👑 `:s.isNemesis?`⚔ `:``}${s.name}`.slice(0,18),t=s.isTrickKing?`#ffd000`:s.isNemesis?`#ff3b5c`:typeof s.color==`string`?s.color:`#00e5ff`,r=`${e}|${t}`;n.lastNameKey!==r&&(n.lastNameKey=r,n.nameMat.map=this._getNameTexture(e,t),n.nameMat.needsUpdate=!0),n.nameSprite.visible=!0,n.nameSprite.position.y=a&&i?3.25:3.85}else n.nameSprite.visible=!1}if(a&&i){n.bodyPivot.rotation.set(-1.12,0,0);let e=Math.max(-.32,Math.min(.32,(s.vy||0)*.03));n.rotPivot.rotation.set(e,0,-n.leanSmooth*.65)}else i?(n.bodyPivot.rotation.set(-.36,b===`board`?.45:0,n.leanSmooth*.16),n.rotPivot.rotation.set(-.2+Math.sin(r*6+s.id)*.12,-n.leanSmooth*.28,-n.leanSmooth*.34)):(n.bodyPivot.rotation.set(-.22,b===`board`?.55:0,0),n.rotPivot.rotation.set(y,-n.leanSmooth*.24,-n.leanSmooth*.42))}if(p.inChasm)n.shadow.visible=!1;else{n.shadow.visible=!0,n.shadow.position.set(m.x,m.y+.09,m.z);let e=Math.max(.15,1-d/16);n.shadow.scale.setScalar(.85+d*.05),n.shadow.material.opacity=e*.58}}let l=0,u=0,d=this._dummy;for(let t=c;t<a.length&&l<nf;t++){let{r:n}=a[t],r=n.h||0,i=e.terrain.toDeckWorld(n.s,n.u,r),o=e.terrain.getChasmInfo(n.s).inChasm?i.y:e.terrain.toWorld(n.s,n.u,0).y+r,s=-Math.atan2(e.terrain.centerXSlope(n.s),1),c=Math.max(-.5,Math.min(.5,-(n.vu||0)*.032)),f=n.vehicle===`wing`,p=n.vehicle===`bike`;this._tmpColor.set(n.color||rf[n.id%rf.length]),d.position.set(i.x,o+(f?1.05:1.22),i.z),d.rotation.set(f?-1.1:-.18,s,c),d.scale.set(1.18,1.18,1.18),d.updateMatrix(),this.instTorso.setMatrixAt(l,d.matrix),this.instTorso.setColorAt(l,this._tmpColor),d.position.set(i.x,o+(f?.95:.72),i.z),d.rotation.set(f?-1.1:0,s,c*.8),d.scale.set(1.15,1.15,1.15),d.updateMatrix(),this.instLegsHead.setMatrixAt(l,d.matrix),d.position.set(i.x,o+(p?.45:.12),i.z),d.rotation.set(0,s,c*.6),f?d.scale.set(.001,.001,.001):p?d.scale.set(.65,3.2,.88):d.scale.set(1.15,1,1.15),d.updateMatrix(),this.instGear.setMatrixAt(l,d.matrix),this.instGear.setColorAt(l,this._tmpColor),f&&u<nf&&(d.position.set(i.x,o+1.18,i.z),d.rotation.set(-.12,s,c*1.4),d.scale.set(1.22,1.22,1.22),d.updateMatrix(),this.instWing.setMatrixAt(u,d.matrix),this.instWing.setColorAt(u,this._tmpColor),u++),l++}this.instTorso.count=l,this.instLegsHead.count=l,this.instGear.count=l,this.instWing.count=u,l>0&&(this.instTorso.instanceMatrix.needsUpdate=!0,this.instTorso.instanceColor&&(this.instTorso.instanceColor.needsUpdate=!0),this.instLegsHead.instanceMatrix.needsUpdate=!0,this.instGear.instanceMatrix.needsUpdate=!0,this.instGear.instanceColor&&(this.instGear.instanceColor.needsUpdate=!0)),u>0&&(this.instWing.instanceMatrix.needsUpdate=!0,this.instWing.instanceColor&&(this.instWing.instanceColor.needsUpdate=!0))}},sf=560,cf=6,lf=sf*cf,uf=7,df=.25,ff=.14,pf=new W(`#6c9ed6`),mf=new W(`#4a82c4`),hf=new W(`#5a220c`),gf=new W(`#3d1406`),_f=new W;function vf(){let n=document.createElement(`canvas`);n.width=128,n.height=128;let r=n.getContext(`2d`);r.clearRect(0,0,128,128);let i=r.createLinearGradient(0,0,128,0);i.addColorStop(0,`rgba(255,255,255,0)`),i.addColorStop(.1,`rgba(255,255,255,0.65)`),i.addColorStop(.22,`rgba(255,255,255,1.0)`),i.addColorStop(.5,`rgba(255,255,255,0.92)`),i.addColorStop(.78,`rgba(255,255,255,1.0)`),i.addColorStop(.9,`rgba(255,255,255,0.65)`),i.addColorStop(1,`rgba(255,255,255,0)`),r.fillStyle=i,r.fillRect(0,0,128,128),r.fillStyle=`rgba(255,255,255,0.32)`;for(let e=0;e<128;e+=16)r.fillRect(22,e,84,7);let a=new qi(n);return a.wrapS=t,a.wrapT=e,a}var yf=class{constructor(e){this.scene=e,this.positions=new Float32Array(lf*3),this.uvs=new Float32Array(lf*2),this.colors=new Float32Array(lf*4),this.quadAge=new Float32Array(sf),this.quadActive=new Uint8Array(sf),this.quadBaseA=new Float32Array(sf),this.geometry=new jr,this.posAttr=new gr(this.positions,3),this.uvAttr=new gr(this.uvs,2),this.colAttr=new gr(this.colors,4),this.posAttr.setUsage(We),this.colAttr.setUsage(We),this.geometry.setAttribute(`position`,this.posAttr),this.geometry.setAttribute(`uv`,this.uvAttr),this.geometry.setAttribute(`color`,this.colAttr);for(let e=0;e<sf;e++){let t=e*cf*2;this.uvs[t+0]=0,this.uvs[t+1]=0,this.uvs[t+2]=1,this.uvs[t+3]=0,this.uvs[t+4]=0,this.uvs[t+5]=1,this.uvs[t+6]=1,this.uvs[t+7]=0,this.uvs[t+8]=1,this.uvs[t+9]=1,this.uvs[t+10]=0,this.uvs[t+11]=1}this.material=new li({map:vf(),vertexColors:!0,transparent:!0,depthWrite:!1,side:2,polygonOffset:!0,polygonOffsetFactor:-4,polygonOffsetUnits:-4}),this.mesh=new G(this.geometry,this.material),this.mesh.frustumCulled=!1,this.mesh.renderOrder=3,e.add(this.mesh),this.cursor=0,this.hasPrev=!1,this.prevS=0,this.prevU=0,this.prevVehicle=null,this.prevEdges=[null,null]}clear(){this.quadActive.fill(0),this.quadAge.fill(0),this.positions.fill(0),this.colors.fill(0),this.posAttr.needsUpdate=!0,this.colAttr.needsUpdate=!0,this.cursor=0,this.hasPrev=!1,this.prevVehicle=null,this.prevEdges[0]=null,this.prevEdges[1]=null}_sampleLaneEdge(e,t,n,r){let i=e.centerX(t),a=n-r,o=n+r,s=e.groundY(t,n),c=Math.max(e.groundY(t,a),s-.04)+ff,l=Math.max(e.groundY(t,o),s-.04)+ff;return{lx:i+a,ly:c,lz:-t,rx:i+o,ry:l,rz:-t}}_stampQuad(e,t,n,r,i,a){let o=this.cursor;this.cursor=(this.cursor+1)%sf;let s=o*cf*3,c=this.positions;c[s+0]=e.lx,c[s+1]=e.ly,c[s+2]=e.lz,c[s+3]=e.rx,c[s+4]=e.ry,c[s+5]=e.rz,c[s+6]=t.lx,c[s+7]=t.ly,c[s+8]=t.lz,c[s+9]=e.rx,c[s+10]=e.ry,c[s+11]=e.rz,c[s+12]=t.rx,c[s+13]=t.ry,c[s+14]=t.rz,c[s+15]=t.lx,c[s+16]=t.ly,c[s+17]=t.lz,this.quadActive[o]=1,this.quadAge[o]=0,this.quadBaseA[o]=a;let l=o*cf*4,u=this.colors;for(let e=0;e<cf;e++){let t=l+e*4;u[t]=n,u[t+1]=r,u[t+2]=i,u[t+3]=a}this.posAttr.needsUpdate=!0,this.colAttr.needsUpdate=!0}update(e,t,n){this.hasPrev&&(e.s<this.prevS-5||e.s>this.prevS+30)&&this.clear();let r=!1,i=!1,a=this.colors,o=this.positions;for(let e=0;e<sf;e++){if(!this.quadActive[e])continue;this.quadAge[e]+=n;let t=this.quadAge[e]/uf,s=e*cf*4;if(t>=1){this.quadActive[e]=0;let t=e*cf*3;for(let e=0;e<18;e++)o[t+e]=0;for(let e=0;e<cf;e++)a[s+e*4+3]=0;i=!0,r=!0}else{let n=Math.max(0,(t-.55)/.45),i=(1-n)*(1-n),o=this.quadBaseA[e]*i;for(let e=0;e<cf;e++)a[s+e*4+3]=o;r=!0}}let s=e.terrain.getChasmInfo(e.s);if(!(e.mode===`ground`&&e.h<=.25&&!s.inChasm)){this.hasPrev=!1,this.prevEdges[0]=null,this.prevEdges[1]=null,i&&(this.posAttr.needsUpdate=!0),r&&(this.colAttr.needsUpdate=!0);return}this.prevVehicle!==e.vehicle&&(this.hasPrev=!1,this.prevEdges[0]=null,this.prevEdges[1]=null,this.prevVehicle=e.vehicle);let c=e.s-this.prevS;if(this.hasPrev&&c<df){i&&(this.posAttr.needsUpdate=!0),r&&(this.colAttr.needsUpdate=!0);return}let l=e.terrain.getBiomeInfo(e.s).biome.id===`canyon`,u=Math.min(1,e.carveIntensity||0);l?_f.copy(hf).lerp(gf,u*.65):_f.copy(pf).lerp(mf,u*.65);let d=_f.r,f=_f.g,p=_f.b,m=l?.84+u*.08:.8+u*.12,h;e.vehicle===`ski`?h=[{offset:-.26,halfW:.175},{offset:.26,halfW:.175}]:e.vehicle===`bike`?h=[{offset:0,halfW:.27}]:e.vehicle===`wing`?(h=[{offset:-.22,halfW:.14},{offset:.22,halfW:.14}],m*=.72):h=[{offset:0,halfW:.44-u*.06}];let g=this.hasPrev?Math.min(8,Math.max(1,Math.ceil(c/1.1))):1,_=this.hasPrev?this.prevS:e.s,v=this.hasPrev?this.prevU:e.u;for(let t=1;t<=g;t++){let n=t/g,r=_+(e.s-_)*n,i=v+(e.u-v)*n;for(let t=0;t<h.length;t++){let n=this._sampleLaneEdge(e.terrain,r,i+h[t].offset,h[t].halfW);this.hasPrev&&this.prevEdges[t]&&this._stampQuad(this.prevEdges[t],n,d,f,p,m),this.prevEdges[t]=n}h.length<2&&(this.prevEdges[1]=null),this.hasPrev=!0}this.prevS=e.s,this.prevU=e.u,i&&(this.posAttr.needsUpdate=!0),r&&(this.colAttr.needsUpdate=!0)}},bf=640,xf=320,Sf=360,Cf=34,wf=44,Tf=24,Ef=48;function Df(){if(typeof document>`u`)return null;let e=document.createElement(`canvas`);e.width=128,e.height=128;let t=e.getContext(`2d`);if(!t)return null;t.clearRect(0,0,128,128);for(let e of[{x:.5,y:.5,r:.48,a:.72},{x:.38,y:.44,r:.34,a:.45},{x:.63,y:.47,r:.32,a:.42},{x:.52,y:.62,r:.31,a:.38},{x:.46,y:.35,r:.28,a:.35}]){let n=e.x*128,r=e.y*128,i=e.r*128,a=t.createRadialGradient(n,r,0,n,r,i);a.addColorStop(0,`rgba(255,255,255,${e.a})`),a.addColorStop(.45,`rgba(255,255,255,${e.a*.55})`),a.addColorStop(.78,`rgba(255,255,255,${e.a*.14})`),a.addColorStop(1,`rgba(255,255,255,0)`),t.fillStyle=a,t.fillRect(0,0,128,128)}let n=new qi(e);return n.needsUpdate=!0,n}function Of(){if(typeof document>`u`)return null;let e=document.createElement(`canvas`);e.width=128,e.height=64;let t=e.getContext(`2d`);if(!t)return null;t.clearRect(0,0,128,64),t.save(),t.translate(64,32),t.scale(1,.42);let n=t.createRadialGradient(0,0,0,0,0,61.44);n.addColorStop(0,`rgba(255,255,255,1)`),n.addColorStop(.28,`rgba(255,255,255,0.85)`),n.addColorStop(.65,`rgba(255,255,255,0.22)`),n.addColorStop(1,`rgba(255,255,255,0)`),t.fillStyle=n,t.fillRect(-64,-64,128,128),t.restore();let r=new qi(e);return r.needsUpdate=!0,r}function kf(){if(typeof document>`u`)return null;let e=document.createElement(`canvas`);e.width=64,e.height=64;let t=e.getContext(`2d`);if(!t)return null;let n=t.createRadialGradient(32,32,0,32,32,30.72);n.addColorStop(0,`rgba(255,255,255,1)`),n.addColorStop(.35,`rgba(255,255,255,0.72)`),n.addColorStop(.75,`rgba(255,255,255,0.16)`),n.addColorStop(1,`rgba(255,255,255,0)`),t.fillStyle=n,t.fillRect(0,0,64,64);let r=new qi(e);return r.needsUpdate=!0,r}function Af(){if(typeof document>`u`)return null;let e=document.createElement(`canvas`);e.width=128,e.height=32;let t=e.getContext(`2d`);if(!t)return null;t.clearRect(0,0,128,32);let n=t.createLinearGradient(0,0,128,0);n.addColorStop(0,`rgba(255,255,255,0)`),n.addColorStop(.35,`rgba(255,255,255,0.45)`),n.addColorStop(.82,`rgba(255,255,255,0.95)`),n.addColorStop(1,`rgba(255,255,255,0)`),t.fillStyle=n,t.fillRect(0,0,128,32),t.globalCompositeOperation=`destination-in`;let r=t.createLinearGradient(0,0,0,32);r.addColorStop(0,`rgba(255,255,255,0)`),r.addColorStop(.5,`rgba(255,255,255,1)`),r.addColorStop(1,`rgba(255,255,255,0)`),t.fillStyle=r,t.fillRect(0,0,128,32);let i=new qi(e);return i.needsUpdate=!0,i}function jf(e,t,n){let r=n*.5,i=e-t;return i>r?i-=Math.ceil((i-r)/n)*n:i<-r&&(i+=Math.ceil((-r-i)/n)*n),t+i}var Mf=class{constructor(e){this.scene=e,this._camera=null,this.tmpColor=new W,this.tmpVecA=new V,this.tmpVecB=new V,this.tmpQuat=new jt,this.tmpMat=new en,this.tmpScale=new V,this.xAxis=new V(1,0,0),this.time=0,this.currentSurface=`snow`,this.currentBiomeId=`alpine`,this.targetSpeedIntensity=0,this.speedIntensity=0,this.targetBoostGlow=0,this.boostGlow=0,this.targetApexGlow=0,this.apexGlow=0,this.lastRiderPos=new V(0,0,0),this._emittedThisFrame=!1,this._initPuffs(e),this._initSparks(e),this._initAmbientFlurries(e),this._initSpeedStreaks(e)}_getCamera(e){if(e)return this._camera=e,e;if(this._camera)return this._camera;if(this.scene&&this.scene.children){for(let e=0;e<this.scene.children.length;e++)if(this.scene.children[e].isCamera)return this._camera=this.scene.children[e],this._camera}return null}_initPuffs(e){this.puffPool=[],this.puffCursor=0,this.puffPositions=new Float32Array(bf*3),this.puffColors=new Float32Array(bf*3),this.puffSizes=new Float32Array(bf),this.puffAlphas=new Float32Array(bf),this.puffRots=new Float32Array(bf);for(let e=0;e<bf;e++)this.puffPool.push({alive:!1,life:0,maxLife:1,x:0,y:-9999,z:0,vx:0,vy:0,vz:0,size:1,grow:1.8,alpha:.7,gravity:8,drag:1.8,rot:0,spin:0,r:1,g:1,b:1}),this.puffPositions[e*3+1]=-9999,this.puffSizes[e]=0,this.puffAlphas[e]=0;let t=new jr;t.setAttribute(`position`,new gr(this.puffPositions,3)),t.setAttribute(`aColor`,new gr(this.puffColors,3)),t.setAttribute(`aSize`,new gr(this.puffSizes,1)),t.setAttribute(`aAlpha`,new gr(this.puffAlphas,1)),t.setAttribute(`aRot`,new gr(this.puffRots,1));let n=Df(),r=new Po({uniforms:{uMap:{value:n},uHasMap:{value:+!!n},uPixelRatio:{value:Math.min(typeof window<`u`&&window.devicePixelRatio||1,2)}},vertexShader:`
        attribute vec3 aColor;
        attribute float aSize;
        attribute float aAlpha;
        attribute float aRot;
        uniform float uPixelRatio;
        varying vec3 vColor;
        varying float vAlpha;
        varying float vRot;

        void main() {
          vColor = aColor;
          vRot = aRot;
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          float dist = -mvPos.z;
          // Smoothly fade out any puff approaching the camera lens so it never obscures vision
          float nearFade = smoothstep(1.4, 3.0, dist);
          vAlpha = aAlpha * nearFade;
          gl_Position = projectionMatrix * mvPos;
          float ptSize = aSize * uPixelRatio * (410.0 / max(1.2, dist));
          gl_PointSize = clamp(ptSize, 0.0, 340.0);
        }
      `,fragmentShader:`
        uniform sampler2D uMap;
        uniform float uHasMap;
        varying vec3 vColor;
        varying float vAlpha;
        varying float vRot;

        void main() {
          if (vAlpha <= 0.005) discard;
          vec2 uv = gl_PointCoord - 0.5;
          float c = cos(vRot);
          float s = sin(vRot);
          vec2 ruv = vec2(uv.x * c - uv.y * s, uv.x * s + uv.y * c) + 0.5;
          float shapeAlpha = 1.0;
          if (uHasMap > 0.5) {
            shapeAlpha = texture2D(uMap, ruv).a;
          } else {
            shapeAlpha = smoothstep(0.5, 0.05, length(uv));
          }
          float finalAlpha = shapeAlpha * vAlpha;
          if (finalAlpha <= 0.005) discard;
          gl_FragColor = vec4(vColor, finalAlpha);
        }
      `,transparent:!0,depthWrite:!1,depthTest:!0,blending:1});this.puffPoints=new Wi(t,r),this.puffPoints.frustumCulled=!1,this.puffPoints.renderOrder=4,e.add(this.puffPoints)}_initSparks(e){this.sparkPool=[],this.sparkCursor=0;let t=new So(1,.34),n=new li({color:0xffffff,map:Of(),transparent:!0,depthWrite:!1,side:2,blending:2,toneMapped:!1});this.sparkMesh=new Mi(t,n,xf),this.sparkMesh.instanceMatrix.setUsage(We),this.sparkMesh.frustumCulled=!1,this.sparkMesh.renderOrder=5;let r=new en().makeScale(0,0,0);for(let e=0;e<xf;e++)this.sparkPool.push({alive:!1,life:0,maxLife:1,x:0,y:0,z:0,vx:0,vy:0,vz:0,size:1,stretch:1.6,gravity:16,r:1,g:1,b:1,boost:1.5}),this.sparkMesh.setMatrixAt(e,r),this.sparkMesh.setColorAt(e,this.tmpColor.setRGB(0,0,0));this.sparkMesh.instanceMatrix.needsUpdate=!0,this.sparkMesh.instanceColor&&(this.sparkMesh.instanceColor.needsUpdate=!0),e.add(this.sparkMesh)}_initAmbientFlurries(e){this.ambientPositions=new Float32Array(Sf*3),this.ambientSeeds=new Float32Array(Sf*4);for(let e=0;e<Sf;e++)this.ambientPositions[e*3]=(Math.random()-.5)*wf,this.ambientPositions[e*3+1]=(Math.random()-.5)*Tf,this.ambientPositions[e*3+2]=(Math.random()-.5)*Ef,this.ambientSeeds[e*4]=.65+Math.random()*.95,this.ambientSeeds[e*4+1]=Math.random()*Math.PI*2,this.ambientSeeds[e*4+2]=.38+Math.random()*.46,this.ambientSeeds[e*4+3]=(Math.random()-.5)*2.6;let t=new jr;t.setAttribute(`position`,new gr(this.ambientPositions,3));let n=new Float32Array(Sf);for(let e=0;e<Sf;e++)n[e]=this.ambientSeeds[e*4+2];t.setAttribute(`aSize`,new gr(n,1));let r=kf();this.ambientColor=new W(`#f5fbff`),this.ambientTargetColor=new W(`#f5fbff`),this.ambientMat=new Po({uniforms:{uMap:{value:r},uHasMap:{value:+!!r},uColor:{value:this.ambientColor},uOpacity:{value:.88},uPixelRatio:{value:Math.min(typeof window<`u`&&window.devicePixelRatio||1,2)}},vertexShader:`
        attribute float aSize;
        uniform float uPixelRatio;
        varying float vAlpha;

        void main() {
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          float dist = -mvPos.z;
          // Crisp foreground snow flurries while avoiding lens-clipping
          float nearFade = smoothstep(1.2, 2.6, dist);
          float farFade = 1.0 - smoothstep(24.0, 36.0, dist);
          vAlpha = nearFade * farFade;
          gl_Position = projectionMatrix * mvPos;
          gl_PointSize = clamp(aSize * uPixelRatio * (220.0 / max(1.3, dist)), 2.0, 26.0);
        }
      `,fragmentShader:`
        uniform sampler2D uMap;
        uniform float uHasMap;
        uniform vec3 uColor;
        uniform float uOpacity;
        varying float vAlpha;

        void main() {
          if (vAlpha <= 0.01) discard;
          float mask = uHasMap > 0.5
            ? texture2D(uMap, gl_PointCoord).a
            : smoothstep(0.5, 0.05, length(gl_PointCoord - 0.5));
          float a = mask * vAlpha * uOpacity;
          if (a <= 0.01) discard;
          gl_FragColor = vec4(uColor, a);
        }
      `,transparent:!0,depthWrite:!1,depthTest:!0,blending:1}),this.ambientPoints=new Wi(t,this.ambientMat),this.ambientPoints.frustumCulled=!1,this.ambientPoints.renderOrder=3,e.add(this.ambientPoints)}_initSpeedStreaks(e){this.streakGroup=new U,this.streakGroup.visible=!1,this.streakGroup.frustumCulled=!1;let t=new So(1,.055),n=Af();this.streakColor=new W(`#e8f8ff`),this.streakMat=new li({color:this.streakColor,map:n,transparent:!0,opacity:0,depthWrite:!1,depthTest:!1,side:2,blending:2,toneMapped:!1}),this.streakMesh=new Mi(t,this.streakMat,Cf),this.streakMesh.instanceMatrix.setUsage(We),this.streakMesh.frustumCulled=!1,this.streakMesh.renderOrder=10,this.streaks=[];for(let e=0;e<Cf;e++){let t=e/Cf*Math.PI*2+(Math.random()-.5)*.16,n=4.2+Math.random()*2.8;this.streaks.push({angle:t,radius:n,z:-2-Math.random()*14,speed:24+Math.random()*18,length:1.5+Math.random()*2})}this.streakGroup.add(this.streakMesh),e.add(this.streakGroup)}spawn({x:e,y:t,z:n,vx:r=0,vy:i=0,vz:a=0,color:o=0xffffff,size:s=1,life:c=.55,gravity:l=14,spin:u=4,kind:d=`puff`,alpha:f=.62,grow:p=1.65,drag:m=1.6,stretch:h=1.8,boost:g=1.45}){if(this.tmpColor.set(o),d===`spark`){let o=this.sparkPool[this.sparkCursor];this.sparkCursor=(this.sparkCursor+1)%xf,o.alive=!0,o.life=c,o.maxLife=c,o.x=e,o.y=t,o.z=n,o.vx=r,o.vy=i,o.vz=a,o.size=Math.min(1.8,s),o.stretch=h,o.gravity=l,o.r=this.tmpColor.r,o.g=this.tmpColor.g,o.b=this.tmpColor.b,o.boost=g;return}let _=this.puffPool[this.puffCursor];this.puffCursor=(this.puffCursor+1)%bf,_.alive=!0,_.life=c,_.maxLife=c,_.x=e,_.y=t,_.z=n,_.vx=r,_.vy=i,_.vz=a,_.size=Math.min(6,s),_.grow=p,_.alpha=f,_.gravity=l,_.drag=m,_.rot=Math.random()*Math.PI*2,_.spin=u,_.r=this.tmpColor.r,_.g=this.tmpColor.g,_.b=this.tmpColor.b}burst(e,t,n,r,{color:i=0xffffff,speed:a=8,up:o=6,size:s=.9,life:c=.55,gravity:l=18}={}){this.tmpColor.set(i);let u=Math.max(this.tmpColor.r,this.tmpColor.g,this.tmpColor.b),d=Math.min(this.tmpColor.r,this.tmpColor.g,this.tmpColor.b),f=u>.001?(u-d)/u:0;for(let u=0;u<r;u++){let r=Math.random()*Math.PI*2,d=(.35+Math.random()*.75)*a,p=Math.min(-.8,Math.sin(r)*d*.45-3.8),m=Math.cos(r)*d,h=o*(.35+Math.random()*.8);(f>.32?u%3!=0:u%4==0)?this.spawn({kind:`spark`,x:e+(Math.random()-.5)*.6,y:t+Math.random()*.5,z:n-.5+(Math.random()-.5)*.5,vx:m*1.15,vy:h*1.05,vz:p*1.1,color:i,size:s*(.45+Math.random()*.45),life:c*(.55+Math.random()*.4),gravity:l*.9,stretch:2,boost:f>.32?1.8:1.15}):this.spawn({kind:`puff`,x:e+(Math.random()-.5)*.75,y:t+Math.random()*.55,z:n-.45+(Math.random()-.5)*.55,vx:m*.75,vy:h*.72,vz:p,color:i,size:s*(.85+Math.random()*.65),life:c*(.7+Math.random()*.45),gravity:l*.45,spin:(Math.random()-.5)*4.5,alpha:.56,grow:1.75,drag:2.1})}}emitContinuous(e,t,n){this._emittedThisFrame=!0,this.lastRiderPos.copy(t);let r=e.getBiomeInfo().biome,i=r.surface;this.currentSurface=i,this.currentBiomeId=r.id;let a=e.speed*3.6,o=Math.max(0,Math.min(1,(a-125)/95)),s=e.boosting?.3:0,c=e.apexActiveT>0?.22:0;if(this.targetSpeedIntensity=Math.min(.85,o+(a>110?s+c:c*.6)),this.targetBoostGlow=e.boosting?.75:0,this.targetApexGlow=e.apexActiveT>0?.42:0,e.mode===`ground`&&e.speed>14){let n=i===`dirt`,a=i===`ice`,o=e.carveIntensity||0,s=Math.min(1.4,Math.max(.7,e.speed/42)),c=n?o>.25?8:5:o>.25?7:4;for(let i=0;i<c;i++){let c;c=n?i%3==0?0xf2ad66:i%3==1?0xe58640:0xd46a2f:a?i%2==0?0xd4f2ff:0xf2fbff:r.id===`sunset`?i%2==0?0xffe8d6:0xffcfa8:i%2==0?0xffffff:0xe4f3ff;let l=e.steerSmooth>=0?-1:1,u=n?(Math.random()-.5)*1.65+l*(.25+Math.random()*.65):(Math.random()-.5)*1.15+l*(.3+Math.random()*.7),d=n?(2.8+Math.random()*2)*(.85+o*.35):(2+Math.random()*1.4)*(.85+o*.4);this.spawn({kind:`puff`,x:t.x+u,y:t.y+.22+Math.random()*(n?.55:.35),z:t.z+.55+Math.random()*1.1,vx:-e.steerSmooth*(n?6.8:7.5)+(Math.random()-.5)*(n?4.8:3.8),vy:(n?2.4:2.6)+Math.random()*(n?3.2:2.8)+o*3,vz:(1.6+Math.random()*2.4)*s,color:c,size:d,life:n?.85+Math.random()*.3:.65+Math.random()*.25,gravity:n?2.2:5.2,spin:(Math.random()-.5)*3,alpha:n?.58+Math.random()*.2:.55+Math.random()*.18,grow:n?1.45:1.35,drag:n?2.2:1.9})}if(o>.32||n){let r=o>.45?3:1;for(let i=0;i<r;i++)this.spawn({kind:`spark`,x:t.x+(Math.random()-.5)*.8,y:t.y+.22,z:t.z+.5,vx:-e.steerSmooth*9+(Math.random()-.5)*5,vy:3.8+Math.random()*4,vz:1.5+Math.random()*2.5,color:n?0xffb86b:a?0x99f0ff:0xffffff,size:n?.42:.38,life:.3,gravity:15,stretch:1.5,boost:n?1.15:1.05})}}if(e.mode===`rail`)for(let e=0;e<5;e++)this.spawn({kind:`spark`,x:t.x+(Math.random()-.5)*.3,y:t.y+.08,z:t.z+.25,vx:(Math.random()-.5)*13,vy:3+Math.random()*6,vz:3+Math.random()*4.5,color:e%2==0?62975:0xffe44d,size:.56+Math.random()*.28,life:.28+Math.random()*.12,gravity:19,stretch:3,boost:2.4});if(e.boosting||e.apexActiveT>0){let n=e.apexActiveT>0;for(let e=0;e<2;e++){let r=n?e===0?0xffd500:0xff7b22:e===0?8452351:55807;this.spawn({kind:`spark`,x:t.x+(Math.random()-.5)*.55,y:t.y+.45+(Math.random()-.5)*.25,z:t.z+.95+Math.random()*.45,vx:(Math.random()-.5)*1.8,vy:(Math.random()-.5)*1.2,vz:(n?6.5:5.5)+Math.random()*4,color:r,size:n?.52:.48,life:.2,gravity:0,stretch:2.2,boost:n?1.5:1.4})}this.spawn({kind:`puff`,x:t.x+(Math.random()-.5)*.45,y:t.y+.58,z:t.z+1,vx:(Math.random()-.5)*1.8,vy:.9+Math.random()*1.4,vz:3.2,color:n?0xff9a3c:0xb5f3ff,size:n?1.45:.9,life:.38,gravity:-1.8,alpha:n?.42:.3,grow:1.9,drag:2.3})}if(e.vehicle===`wing`&&e.mode===`air`){let n=e.proximityActive?0xffd000:1114006;for(let e of[-1.55,1.55])this.spawn({kind:`spark`,x:t.x+e,y:t.y+.72,z:t.z+.45,vx:0,vy:0,vz:5.5,color:n,size:.48,life:.3,gravity:0,stretch:3.2,boost:1.85}),this.spawn({kind:`puff`,x:t.x+e,y:t.y+.72,z:t.z+.6,vx:e*.25,vy:.2,vz:3,color:0xe6fbff,size:.55,life:.36,gravity:0,alpha:.22,grow:2.2,drag:2})}}update(e,t=null){this.time+=e;let n=this._getCamera(t);this._emittedThisFrame||(this.targetSpeedIntensity=0,this.targetBoostGlow=0,this.targetApexGlow=0),this._emittedThisFrame=!1,this._updatePuffs(e),this._updateSparks(e),this._updateAmbientFlurries(e,n),this._updateSpeedStreaks(e,n)}_updatePuffs(e){let t=!1,n=this.puffPositions,r=this.puffColors,i=this.puffSizes,a=this.puffAlphas,o=this.puffRots;for(let s=0;s<bf;s++){let c=this.puffPool[s];if(!c.alive)continue;if(t=!0,c.life-=e,c.life<=0){c.alive=!1,a[s]=0,i[s]=0,n[s*3+1]=-9999;continue}let l=Math.max(0,1-c.drag*e);c.vx*=l,c.vz*=l,c.vy=c.vy*l-c.gravity*e,c.x+=c.vx*e,c.y+=c.vy*e,c.z+=c.vz*e,c.rot+=c.spin*e;let u=c.life/c.maxLife,d=1-u,f=Math.min(1,d*6.5),p=u*u,m=c.size*(.65+d*c.grow);n[s*3]=c.x,n[s*3+1]=c.y,n[s*3+2]=c.z,r[s*3]=c.r,r[s*3+1]=c.g,r[s*3+2]=c.b,i[s]=m,a[s]=c.alpha*f*p,o[s]=c.rot}t&&(this.puffPoints.geometry.attributes.position.needsUpdate=!0,this.puffPoints.geometry.attributes.aColor.needsUpdate=!0,this.puffPoints.geometry.attributes.aSize.needsUpdate=!0,this.puffPoints.geometry.attributes.aAlpha.needsUpdate=!0,this.puffPoints.geometry.attributes.aRot.needsUpdate=!0)}_updateSparks(e){let t=!1,n=this.tmpMat;for(let r=0;r<xf;r++){let i=this.sparkPool[r];if(!i.alive)continue;if(t=!0,i.life-=e,i.life<=0){i.alive=!1,n.makeScale(0,0,0),this.sparkMesh.setMatrixAt(r,n);continue}i.vy-=i.gravity*e,i.x+=i.vx*e,i.y+=i.vy*e,i.z+=i.vz*e;let a=i.life/i.maxLife,o=Math.hypot(i.vx,i.vy,i.vz),s=i.size*(.5+Math.min(2.4,o*.09)*i.stretch)*(.35+a*.65),c=i.size*(.35+a*.65);this.tmpVecA.set(i.x,i.y,i.z),o>.05?(this.tmpVecB.set(i.vx/o,i.vy/o,i.vz/o),this.tmpQuat.setFromUnitVectors(this.xAxis,this.tmpVecB)):this.tmpQuat.identity(),this.tmpScale.set(s,c,c),this.tmpMat.compose(this.tmpVecA,this.tmpQuat,this.tmpScale),this.sparkMesh.setMatrixAt(r,this.tmpMat);let l=a*i.boost;this.sparkMesh.setColorAt(r,this.tmpColor.setRGB(i.r*l,i.g*l,i.b*l))}t&&(this.sparkMesh.instanceMatrix.needsUpdate=!0,this.sparkMesh.instanceColor&&(this.sparkMesh.instanceColor.needsUpdate=!0))}_updateAmbientFlurries(e,t){let n=t?t.position:this.lastRiderPos,r=this.currentSurface===`dirt`,i=this.currentSurface===`ice`,a=this.currentBiomeId===`sunset`;r?(this.ambientTargetColor.set(`#ffd5a3`),this.ambientMat.uniforms.uOpacity.value+=(.62-this.ambientMat.uniforms.uOpacity.value)*Math.min(1,e*3)):i?(this.ambientTargetColor.set(`#dff7ff`),this.ambientMat.uniforms.uOpacity.value+=(.9-this.ambientMat.uniforms.uOpacity.value)*Math.min(1,e*3)):a?(this.ambientTargetColor.set(`#ffebd9`),this.ambientMat.uniforms.uOpacity.value+=(.82-this.ambientMat.uniforms.uOpacity.value)*Math.min(1,e*3)):(this.ambientTargetColor.set(`#ffffff`),this.ambientMat.uniforms.uOpacity.value+=(.88-this.ambientMat.uniforms.uOpacity.value)*Math.min(1,e*3)),this.ambientColor.lerp(this.ambientTargetColor,Math.min(1,e*2.5));let o=this.ambientPositions,s=this.ambientSeeds,c=this.time;for(let t=0;t<Sf;t++){let i=t*3,a=s[t*4],l=s[t*4+1],u=s[t*4+3],d=Math.sin(c*1.3+l)*1.4+u,f=Math.cos(c*1.1+l*1.3)*1.1,p=r?.45*a+Math.sin(c+l)*.4:-2.6*a,m=o[i]+d*e,h=o[i+1]+p*e,g=o[i+2]+f*e;m=jf(m,n.x,wf),h=jf(h,n.y,Tf),g=jf(g,n.z-12,Ef),o[i]=m,o[i+1]=h,o[i+2]=g}this.ambientPoints.geometry.attributes.position.needsUpdate=!0}_updateSpeedStreaks(e,t){let n=Math.min(1,e*7.5);if(this.speedIntensity+=(this.targetSpeedIntensity-this.speedIntensity)*n,this.boostGlow+=(this.targetBoostGlow-this.boostGlow)*n,this.apexGlow+=(this.targetApexGlow-this.apexGlow)*n,!t||this.speedIntensity<.015){this.streakGroup.visible=!1;return}this.streakGroup.visible=!0,this.streakGroup.position.copy(t.position),this.streakGroup.quaternion.copy(t.quaternion),this.apexGlow>.15?this.streakColor.setRGB(1.4,.98,.45):this.boostGlow>.15?this.streakColor.setRGB(.65,1.35,1.55):this.streakColor.setRGB(1.05,1.15,1.25),this.streakMat.opacity=Math.min(.34,this.speedIntensity*(.18+this.boostGlow*.08+this.apexGlow*.12));let r=1+this.speedIntensity*1.4+this.boostGlow*.6+this.apexGlow*.9;for(let t=0;t<Cf;t++){let n=this.streaks[t];n.z+=n.speed*r*e,n.z>-.6&&(n.z=-12-Math.random()*5,n.radius=4.2+Math.random()*2.8);let i=Math.cos(n.angle)*n.radius,a=Math.sin(n.angle)*n.radius*.64,o=n.length*(.7+this.speedIntensity*1.35);this.tmpVecA.set(i,a,n.z),this.tmpVecB.set(i*.12,a*.12,1).normalize(),this.tmpQuat.setFromUnitVectors(this.xAxis,this.tmpVecB),this.tmpScale.set(o,.55+this.speedIntensity*.65,1),this.tmpMat.compose(this.tmpVecA,this.tmpQuat,this.tmpScale),this.streakMesh.setMatrixAt(t,this.tmpMat)}this.streakMesh.instanceMatrix.needsUpdate=!0}},Nf={name:`CopyShader`,uniforms:{tDiffuse:{value:null},opacity:{value:1}},vertexShader:`

		varying vec2 vUv;

		void main() {

			vUv = uv;
			gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );

		}`,fragmentShader:`

		uniform float opacity;

		uniform sampler2D tDiffuse;

		varying vec2 vUv;

		void main() {

			vec4 texel = texture2D( tDiffuse, vUv );
			gl_FragColor = opacity * texel;


		}`},Pf=class{constructor(){this.isPass=!0,this.enabled=!0,this.needsSwap=!0,this.clear=!1,this.renderToScreen=!1}setSize(){}render(){console.error(`THREE.Pass: .render() must be implemented in derived pass.`)}dispose(){}},Ff=new ys(-1,1,1,-1,0,1),If=new class extends jr{constructor(){super(),this.setAttribute(`position`,new yr([-1,3,0,-1,-1,0,3,-1,0],3)),this.setAttribute(`uv`,new yr([0,2,0,0,2,0],2))}},Lf=class{constructor(e){this._mesh=new G(If,e)}dispose(){this._mesh.geometry.dispose()}render(e){e.render(this._mesh,Ff)}get material(){return this._mesh.material}set material(e){this._mesh.material=e}},Rf=class extends Pf{constructor(e,t=`tDiffuse`){super(),this.textureID=t,this.uniforms=null,this.material=null,e instanceof Po?(this.uniforms=e.uniforms,this.material=e):e&&(this.uniforms=jo.clone(e.uniforms),this.material=new Po({name:e.name===void 0?`unspecified`:e.name,defines:Object.assign({},e.defines),uniforms:this.uniforms,vertexShader:e.vertexShader,fragmentShader:e.fragmentShader})),this._fsQuad=new Lf(this.material)}render(e,t,n){this.uniforms[this.textureID]&&(this.uniforms[this.textureID].value=n.texture),this._fsQuad.material=this.material,this.renderToScreen?(e.setRenderTarget(null),this._fsQuad.render(e)):(e.setRenderTarget(t),this.clear&&e.clear(e.autoClearColor,e.autoClearDepth,e.autoClearStencil),this._fsQuad.render(e))}dispose(){this.material.dispose(),this._fsQuad.dispose()}},zf=class extends Pf{constructor(e,t){super(),this.scene=e,this.camera=t,this.clear=!0,this.needsSwap=!1,this.inverse=!1}render(e,t,n){let r=e.getContext(),i=e.state;i.buffers.color.setMask(!1),i.buffers.depth.setMask(!1),i.buffers.color.setLocked(!0),i.buffers.depth.setLocked(!0);let a,o;this.inverse?(a=0,o=1):(a=1,o=0),i.buffers.stencil.setTest(!0),i.buffers.stencil.setOp(r.REPLACE,r.REPLACE,r.REPLACE),i.buffers.stencil.setFunc(r.ALWAYS,a,0xffffffff),i.buffers.stencil.setClear(o),i.buffers.stencil.setLocked(!0),e.setRenderTarget(n),this.clear&&e.clear(),e.render(this.scene,this.camera),e.setRenderTarget(t),this.clear&&e.clear(),e.render(this.scene,this.camera),i.buffers.color.setLocked(!1),i.buffers.depth.setLocked(!1),i.buffers.color.setMask(!0),i.buffers.depth.setMask(!0),i.buffers.stencil.setLocked(!1),i.buffers.stencil.setFunc(r.EQUAL,1,0xffffffff),i.buffers.stencil.setOp(r.KEEP,r.KEEP,r.KEEP),i.buffers.stencil.setLocked(!0)}},Bf=class extends Pf{constructor(){super(),this.needsSwap=!1}render(e){e.state.buffers.stencil.setLocked(!1),e.state.buffers.stencil.setTest(!1)}},Vf=class{constructor(e,t){if(this.renderer=e,this._pixelRatio=e.getPixelRatio(),t===void 0){let n=e.getSize(new B);this._width=n.width,this._height=n.height,t=new Zt(this._width*this._pixelRatio,this._height*this._pixelRatio,{type:g}),t.texture.name=`EffectComposer.rt1`}else this._width=t.width,this._height=t.height;this.renderTarget1=t,this.renderTarget2=t.clone(),this.renderTarget2.texture.name=`EffectComposer.rt2`,this.writeBuffer=this.renderTarget1,this.readBuffer=this.renderTarget2,this.renderToScreen=!0,this.passes=[],this.copyPass=new Rf(Nf),this.copyPass.material.blending=0,this.timer=new Es}swapBuffers(){let e=this.readBuffer;this.readBuffer=this.writeBuffer,this.writeBuffer=e}addPass(e){this.passes.push(e),e.setSize(this._width*this._pixelRatio,this._height*this._pixelRatio)}insertPass(e,t){this.passes.splice(t,0,e),e.setSize(this._width*this._pixelRatio,this._height*this._pixelRatio)}removePass(e){let t=this.passes.indexOf(e);t!==-1&&this.passes.splice(t,1)}isLastEnabledPass(e){for(let t=e+1;t<this.passes.length;t++)if(this.passes[t].enabled)return!1;return!0}render(e){this.timer.update(),e===void 0&&(e=this.timer.getDelta());let t=this.renderer.getRenderTarget(),n=!1;for(let t=0,r=this.passes.length;t<r;t++){let r=this.passes[t];if(r.enabled!==!1){if(r.renderToScreen=this.renderToScreen&&this.isLastEnabledPass(t),r.render(this.renderer,this.writeBuffer,this.readBuffer,e,n),r.needsSwap){if(n){let t=this.renderer.getContext(),n=this.renderer.state.buffers.stencil;n.setFunc(t.NOTEQUAL,1,0xffffffff),this.copyPass.render(this.renderer,this.writeBuffer,this.readBuffer,e),n.setFunc(t.EQUAL,1,0xffffffff)}this.swapBuffers()}zf!==void 0&&(r instanceof zf?n=!0:r instanceof Bf&&(n=!1))}}this.renderer.setRenderTarget(t)}reset(e){if(e===void 0){let t=this.renderer.getSize(new B);this._pixelRatio=this.renderer.getPixelRatio(),this._width=t.width,this._height=t.height,e=this.renderTarget1.clone(),e.setSize(this._width*this._pixelRatio,this._height*this._pixelRatio)}this.renderTarget1.dispose(),this.renderTarget2.dispose(),this.renderTarget1=e,this.renderTarget2=e.clone(),this.writeBuffer=this.renderTarget1,this.readBuffer=this.renderTarget2}setSize(e,t){this._width=e,this._height=t;let n=this._width*this._pixelRatio,r=this._height*this._pixelRatio;this.renderTarget1.setSize(n,r),this.renderTarget2.setSize(n,r);for(let e=0;e<this.passes.length;e++)this.passes[e].setSize(n,r)}setPixelRatio(e){this._pixelRatio=e,this.setSize(this._width,this._height)}dispose(){this.renderTarget1.dispose(),this.renderTarget2.dispose(),this.copyPass.dispose()}},Hf=class extends Pf{constructor(e,t,n=null,r=null,i=null){super(),this.scene=e,this.camera=t,this.overrideMaterial=n,this.clearColor=r,this.clearAlpha=i,this.clear=!0,this.clearDepth=!1,this.needsSwap=!1,this.isRenderPass=!0,this._oldClearColor=new W}render(e,t,n){let r=e.autoClear;e.autoClear=!1;let i,a;this.overrideMaterial!==null&&(a=this.scene.overrideMaterial,this.scene.overrideMaterial=this.overrideMaterial),this.clearColor!==null&&(e.getClearColor(this._oldClearColor),e.setClearColor(this.clearColor,e.getClearAlpha())),this.clearAlpha!==null&&(i=e.getClearAlpha(),e.setClearAlpha(this.clearAlpha)),this.clearDepth==1&&e.clearDepth(),e.setRenderTarget(this.renderToScreen?null:n),this.clear===!0&&e.clear(e.autoClearColor,e.autoClearDepth,e.autoClearStencil),e.render(this.scene,this.camera),this.clearColor!==null&&e.setClearColor(this._oldClearColor),this.clearAlpha!==null&&e.setClearAlpha(i),this.overrideMaterial!==null&&(this.scene.overrideMaterial=a),e.autoClear=r}},Uf={name:`LuminosityHighPassShader`,uniforms:{tDiffuse:{value:null},luminosityThreshold:{value:1},smoothWidth:{value:1},defaultColor:{value:new W(0)},defaultOpacity:{value:0}},vertexShader:`

		varying vec2 vUv;

		void main() {

			vUv = uv;

			gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );

		}`,fragmentShader:`

		uniform sampler2D tDiffuse;
		uniform vec3 defaultColor;
		uniform float defaultOpacity;
		uniform float luminosityThreshold;
		uniform float smoothWidth;

		varying vec2 vUv;

		void main() {

			vec4 texel = texture2D( tDiffuse, vUv );

			float v = luminance( texel.xyz );

			vec4 outputColor = vec4( defaultColor.rgb, defaultOpacity );

			float alpha = smoothstep( luminosityThreshold, luminosityThreshold + smoothWidth, v );

			gl_FragColor = mix( outputColor, texel, alpha );

		}`},Wf=class e extends Pf{constructor(e,t=1,n,r){super(),this.strength=t,this.radius=n,this.threshold=r,this.resolution=e===void 0?new B(256,256):new B(e.x,e.y),this.clearColor=new W(0,0,0),this.needsSwap=!1,this.renderTargetsHorizontal=[],this.renderTargetsVertical=[],this.nMips=5;let i=Math.round(this.resolution.x/2),a=Math.round(this.resolution.y/2);this.renderTargetBright=new Zt(i,a,{type:g,depthBuffer:!1}),this.renderTargetBright.texture.name=`UnrealBloomPass.bright`,this.renderTargetBright.texture.generateMipmaps=!1;for(let e=0;e<this.nMips;e++){let t=new Zt(i,a,{type:g,depthBuffer:!1});t.texture.name=`UnrealBloomPass.h`+e,t.texture.generateMipmaps=!1,this.renderTargetsHorizontal.push(t);let n=new Zt(i,a,{type:g,depthBuffer:!1});n.texture.name=`UnrealBloomPass.v`+e,n.texture.generateMipmaps=!1,this.renderTargetsVertical.push(n),i=Math.round(i/2),a=Math.round(a/2)}let o=Uf;this.highPassUniforms=jo.clone(o.uniforms),this.highPassUniforms.luminosityThreshold.value=r,this.highPassUniforms.smoothWidth.value=.01,this.materialHighPassFilter=new Po({uniforms:this.highPassUniforms,vertexShader:o.vertexShader,fragmentShader:o.fragmentShader}),this.separableBlurMaterials=[];let s=[6,10,14,18,22];i=Math.round(this.resolution.x/2),a=Math.round(this.resolution.y/2);for(let e=0;e<this.nMips;e++)this.separableBlurMaterials.push(this._getSeparableBlurMaterial(s[e])),this.separableBlurMaterials[e].uniforms.invSize.value=new B(1/i,1/a),i=Math.round(i/2),a=Math.round(a/2);this.compositeMaterial=this._getCompositeMaterial(this.nMips),this.compositeMaterial.uniforms.blurTexture1.value=this.renderTargetsVertical[0].texture,this.compositeMaterial.uniforms.blurTexture2.value=this.renderTargetsVertical[1].texture,this.compositeMaterial.uniforms.blurTexture3.value=this.renderTargetsVertical[2].texture,this.compositeMaterial.uniforms.blurTexture4.value=this.renderTargetsVertical[3].texture,this.compositeMaterial.uniforms.blurTexture5.value=this.renderTargetsVertical[4].texture,this.compositeMaterial.uniforms.bloomStrength.value=t,this.compositeMaterial.uniforms.bloomRadius.value=.1;let c=[1,.8,.6,.4,.2];this.compositeMaterial.uniforms.bloomFactors.value=c,this.bloomTintColors=[new V(1,1,1),new V(1,1,1),new V(1,1,1),new V(1,1,1),new V(1,1,1)],this.compositeMaterial.uniforms.bloomTintColors.value=this.bloomTintColors,this.copyUniforms=jo.clone(Nf.uniforms),this.blendMaterial=new Po({uniforms:this.copyUniforms,vertexShader:Nf.vertexShader,fragmentShader:Nf.fragmentShader,premultipliedAlpha:!0,blending:2,depthTest:!1,depthWrite:!1,transparent:!0}),this._oldClearColor=new W,this._oldClearAlpha=1,this._basic=new li,this._fsQuad=new Lf(null)}dispose(){for(let e=0;e<this.renderTargetsHorizontal.length;e++)this.renderTargetsHorizontal[e].dispose();for(let e=0;e<this.renderTargetsVertical.length;e++)this.renderTargetsVertical[e].dispose();this.renderTargetBright.dispose();for(let e=0;e<this.separableBlurMaterials.length;e++)this.separableBlurMaterials[e].dispose();this.compositeMaterial.dispose(),this.blendMaterial.dispose(),this._basic.dispose(),this._fsQuad.dispose()}setSize(e,t){let n=Math.round(e/2),r=Math.round(t/2);this.renderTargetBright.setSize(n,r);for(let e=0;e<this.nMips;e++)this.renderTargetsHorizontal[e].setSize(n,r),this.renderTargetsVertical[e].setSize(n,r),this.separableBlurMaterials[e].uniforms.invSize.value=new B(1/n,1/r),n=Math.round(n/2),r=Math.round(r/2)}render(t,n,r,i,a){t.getClearColor(this._oldClearColor),this._oldClearAlpha=t.getClearAlpha();let o=t.autoClear;t.autoClear=!1,t.setClearColor(this.clearColor,0),a&&t.state.buffers.stencil.setTest(!1),this.renderToScreen&&(this._fsQuad.material=this._basic,this._basic.map=r.texture,t.setRenderTarget(null),t.clear(),this._fsQuad.render(t)),this.highPassUniforms.tDiffuse.value=r.texture,this.highPassUniforms.luminosityThreshold.value=this.threshold,this._fsQuad.material=this.materialHighPassFilter,t.setRenderTarget(this.renderTargetBright),t.clear(),this._fsQuad.render(t);let s=this.renderTargetBright;for(let n=0;n<this.nMips;n++)this._fsQuad.material=this.separableBlurMaterials[n],this.separableBlurMaterials[n].uniforms.colorTexture.value=s.texture,this.separableBlurMaterials[n].uniforms.direction.value=e.BlurDirectionX,t.setRenderTarget(this.renderTargetsHorizontal[n]),t.clear(),this._fsQuad.render(t),this.separableBlurMaterials[n].uniforms.colorTexture.value=this.renderTargetsHorizontal[n].texture,this.separableBlurMaterials[n].uniforms.direction.value=e.BlurDirectionY,t.setRenderTarget(this.renderTargetsVertical[n]),t.clear(),this._fsQuad.render(t),s=this.renderTargetsVertical[n];this._fsQuad.material=this.compositeMaterial,this.compositeMaterial.uniforms.bloomStrength.value=this.strength,this.compositeMaterial.uniforms.bloomRadius.value=this.radius,this.compositeMaterial.uniforms.bloomTintColors.value=this.bloomTintColors,t.setRenderTarget(this.renderTargetsHorizontal[0]),t.clear(),this._fsQuad.render(t),this._fsQuad.material=this.blendMaterial,this.copyUniforms.tDiffuse.value=this.renderTargetsHorizontal[0].texture,a&&t.state.buffers.stencil.setTest(!0),this.renderToScreen?(t.setRenderTarget(null),this._fsQuad.render(t)):(t.setRenderTarget(r),this._fsQuad.render(t)),t.setClearColor(this._oldClearColor,this._oldClearAlpha),t.autoClear=o}_getSeparableBlurMaterial(e){let t=[],n=e/3;for(let r=0;r<e;r++)t.push(.39894*Math.exp(-.5*r*r/(n*n))/n);let r=[],i=[];for(let n=1;n<e;n+=2){let a=t[n],o=n+1<e?t[n+1]:0,s=a+o;r.push((n*a+(n+1)*o)/s),i.push(s)}return new Po({defines:{KERNEL_PAIRS:r.length},uniforms:{colorTexture:{value:null},invSize:{value:new B(.5,.5)},direction:{value:new B(.5,.5)},centerWeight:{value:t[0]},gaussianOffsets:{value:r},gaussianWeights:{value:i}},vertexShader:`

				varying vec2 vUv;

				void main() {

					vUv = uv;
					gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );

				}`,fragmentShader:`

				#include <common>

				varying vec2 vUv;

				uniform sampler2D colorTexture;
				uniform vec2 invSize;
				uniform vec2 direction;
				uniform float centerWeight;
				uniform float gaussianOffsets[KERNEL_PAIRS];
				uniform float gaussianWeights[KERNEL_PAIRS];

				void main() {

					vec3 diffuseSum = texture2D( colorTexture, vUv ).rgb * centerWeight;

					for ( int i = 0; i < KERNEL_PAIRS; i ++ ) {

						vec2 uvOffset = direction * invSize * gaussianOffsets[ i ];
						vec3 sample1 = texture2D( colorTexture, vUv + uvOffset ).rgb;
						vec3 sample2 = texture2D( colorTexture, vUv - uvOffset ).rgb;
						diffuseSum += ( sample1 + sample2 ) * gaussianWeights[ i ];

					}

					gl_FragColor = vec4( diffuseSum, 1.0 );

				}`})}_getCompositeMaterial(e){return new Po({defines:{NUM_MIPS:e},uniforms:{blurTexture1:{value:null},blurTexture2:{value:null},blurTexture3:{value:null},blurTexture4:{value:null},blurTexture5:{value:null},bloomStrength:{value:1},bloomFactors:{value:null},bloomTintColors:{value:null},bloomRadius:{value:0}},vertexShader:`

				varying vec2 vUv;

				void main() {

					vUv = uv;
					gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );

				}`,fragmentShader:`

				varying vec2 vUv;

				uniform sampler2D blurTexture1;
				uniform sampler2D blurTexture2;
				uniform sampler2D blurTexture3;
				uniform sampler2D blurTexture4;
				uniform sampler2D blurTexture5;
				uniform float bloomStrength;
				uniform float bloomRadius;
				uniform float bloomFactors[NUM_MIPS];
				uniform vec3 bloomTintColors[NUM_MIPS];

				float lerpBloomFactor( const in float factor ) {

					float mirrorFactor = 1.2 - factor;
					return mix( factor, mirrorFactor, bloomRadius );

				}

				void main() {

					// 3.0 for backwards compatibility with previous alpha-based intensity
					vec3 bloom = 3.0 * bloomStrength * (
						lerpBloomFactor( bloomFactors[ 0 ] ) * bloomTintColors[ 0 ] * texture2D( blurTexture1, vUv ).rgb +
						lerpBloomFactor( bloomFactors[ 1 ] ) * bloomTintColors[ 1 ] * texture2D( blurTexture2, vUv ).rgb +
						lerpBloomFactor( bloomFactors[ 2 ] ) * bloomTintColors[ 2 ] * texture2D( blurTexture3, vUv ).rgb +
						lerpBloomFactor( bloomFactors[ 3 ] ) * bloomTintColors[ 3 ] * texture2D( blurTexture4, vUv ).rgb +
						lerpBloomFactor( bloomFactors[ 4 ] ) * bloomTintColors[ 4 ] * texture2D( blurTexture5, vUv ).rgb
					);

					float bloomAlpha = max( bloom.r, max( bloom.g, bloom.b ) );
					gl_FragColor = vec4( bloom, bloomAlpha );

				}`})}};Wf.BlurDirectionX=new B(1,0),Wf.BlurDirectionY=new B(0,1);var Gf={name:`OutputShader`,uniforms:{tDiffuse:{value:null},toneMappingExposure:{value:1}},vertexShader:`
		precision highp float;

		uniform mat4 modelViewMatrix;
		uniform mat4 projectionMatrix;

		attribute vec3 position;
		attribute vec2 uv;

		varying vec2 vUv;

		void main() {

			vUv = uv;
			gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );

		}`,fragmentShader:`

		precision highp float;

		uniform sampler2D tDiffuse;

		#include <tonemapping_pars_fragment>
		#include <colorspace_pars_fragment>

		varying vec2 vUv;

		void main() {

			gl_FragColor = texture2D( tDiffuse, vUv );

			// tone mapping

			#ifdef LINEAR_TONE_MAPPING

				gl_FragColor.rgb = LinearToneMapping( gl_FragColor.rgb );

			#elif defined( REINHARD_TONE_MAPPING )

				gl_FragColor.rgb = ReinhardToneMapping( gl_FragColor.rgb );

			#elif defined( CINEON_TONE_MAPPING )

				gl_FragColor.rgb = CineonToneMapping( gl_FragColor.rgb );

			#elif defined( ACES_FILMIC_TONE_MAPPING )

				gl_FragColor.rgb = ACESFilmicToneMapping( gl_FragColor.rgb );

			#elif defined( AGX_TONE_MAPPING )

				gl_FragColor.rgb = AgXToneMapping( gl_FragColor.rgb );

			#elif defined( NEUTRAL_TONE_MAPPING )

				gl_FragColor.rgb = NeutralToneMapping( gl_FragColor.rgb );

			#elif defined( CUSTOM_TONE_MAPPING )

				gl_FragColor.rgb = CustomToneMapping( gl_FragColor.rgb );

			#endif

			// color space

			#ifdef SRGB_TRANSFER

				gl_FragColor = sRGBTransferOETF( gl_FragColor );

			#endif

		}`},Kf=class extends Pf{constructor(){super(),this.isOutputPass=!0,this.uniforms=jo.clone(Gf.uniforms),this.material=new Fo({name:Gf.name,uniforms:this.uniforms,vertexShader:Gf.vertexShader,fragmentShader:Gf.fragmentShader}),this._fsQuad=new Lf(this.material),this._outputColorSpace=null,this._toneMapping=null}render(e,t,n){this.uniforms.tDiffuse.value=n.texture,this.uniforms.toneMappingExposure.value=e.toneMappingExposure,(this._outputColorSpace!==e.outputColorSpace||this._toneMapping!==e.toneMapping)&&(this._outputColorSpace=e.outputColorSpace,this._toneMapping=e.toneMapping,this.material.defines={},Rt.getTransfer(this._outputColorSpace)===`srgb`&&(this.material.defines.SRGB_TRANSFER=``),this._toneMapping===1?this.material.defines.LINEAR_TONE_MAPPING=``:this._toneMapping===2?this.material.defines.REINHARD_TONE_MAPPING=``:this._toneMapping===3?this.material.defines.CINEON_TONE_MAPPING=``:this._toneMapping===4?this.material.defines.ACES_FILMIC_TONE_MAPPING=``:this._toneMapping===6?this.material.defines.AGX_TONE_MAPPING=``:this._toneMapping===7?this.material.defines.NEUTRAL_TONE_MAPPING=``:this._toneMapping===5&&(this.material.defines.CUSTOM_TONE_MAPPING=``),this.material.needsUpdate=!0),this.renderToScreen===!0?(e.setRenderTarget(null),this._fsQuad.render(e)):(e.setRenderTarget(t),this.clear&&e.clear(e.autoClearColor,e.autoClearDepth,e.autoClearStencil),this._fsQuad.render(e))}dispose(){this.material.dispose(),this._fsQuad.dispose()}},qf=.94,Jf=.22,Yf=.38,Xf=class{constructor(e,t,n){this.renderer=e,this.scene=t,this.camera=n,this.enabled=!1,this.composer=null,this.renderPass=null,this.bloomPass=null,this.outputPass=null,this.renderTarget=null,this.apexIntensity=0;try{let r=new B;e.getSize(r);let i=Math.max(1,Math.floor(r.x||window.innerWidth||1280)),a=Math.max(1,Math.floor(r.y||window.innerHeight||720)),o=Math.min(e.getPixelRatio?e.getPixelRatio():1,2),s=!!(e.capabilities&&e.capabilities.isWebGL2);try{this.renderTarget=new Zt(Math.max(1,Math.floor(i*o)),Math.max(1,Math.floor(a*o)),{type:g,samples:s?4:0}),this.composer=new Vf(e,this.renderTarget)}catch{this.renderTarget=null,this.composer=new Vf(e)}this.composer.setPixelRatio(o),this.composer.setSize(i,a),this.renderPass=new Hf(t,n),this.composer.addPass(this.renderPass),this.bloomPass=new Wf(new B(i,a),Jf,Yf,qf),this.composer.addPass(this.bloomPass),this.outputPass=new Kf,this.composer.addPass(this.outputPass),this.enabled=!0}catch(e){this.enabled=!1,this.composer=null,typeof console<`u`&&console.warn&&console.warn(`[PostPipeline] Falling back to direct WebGL rendering:`,e)}}setSize(e,t){if(!this.enabled||!this.composer)return;let n=Math.max(1,Math.floor(e||1)),r=Math.max(1,Math.floor(t||1));try{let e=Math.min(this.renderer.getPixelRatio?this.renderer.getPixelRatio():1,2);this.composer.setPixelRatio(e),this.composer.setSize(n,r),this.bloomPass&&this.bloomPass.setSize&&this.bloomPass.setSize(n,r)}catch{this.enabled=!1}}setApexIntensity(e){let t=Math.max(0,Math.min(1,Number(e)||0));this.apexIntensity=t,this.bloomPass&&(this.bloomPass.strength=Jf+t*.08,this.bloomPass.radius=Yf+t*.05,this.bloomPass.threshold=qf-t*.025)}render(){if(this.enabled&&this.composer)try{this.composer.render();return}catch(e){this.enabled=!1,typeof console<`u`&&console.warn&&console.warn(`[PostPipeline] Composer render failed, falling back:`,e)}this.renderer.render(this.scene,this.camera)}dispose(){try{this.bloomPass&&this.bloomPass.dispose&&this.bloomPass.dispose(),this.outputPass&&this.outputPass.dispose&&this.outputPass.dispose(),this.composer&&this.composer.dispose&&this.composer.dispose(),this.renderTarget&&this.renderTarget.dispose&&this.renderTarget.dispose()}catch{}this.enabled=!1}},Zf=class{constructor(e){this.camera=e,this.offsetX=0,this.offsetY=2.45,this.offsetZ=6.6,this.lookOffX=0,this.lookOffY=1.2,this.fov=64,this.roll=0,this.shake=0,this.shakePhase=0,this.airDutchSign=1,this.titleAngle=0,this._wasBoosting=!1,this.boostKick=0,this.flareKick=0}addShake(e){this.shake=Math.min(1.4,this.shake+e)}snap(e,t){this.offsetX=0,this.offsetY=2.45,this.offsetZ=6.6,this.lookOffX=0,this.lookOffY=1.2,this.roll=0,this.shake=0,this._wasBoosting=!1,this.boostKick=0,this.flareKick=0,this.update(e,t,1/60,`play`)}_minClearanceY(e,t,n,r,i=2.35){let a=Math.max(0,-n),o=t-e.terrain.centerX(a),s=-99999;e.terrain.getChasmInfo(a).inChasm||(s=Math.max(s,e.terrain.groundY(a,o)+i));let c=(n+r.z)*.5,l=Math.max(0,-c);if(!e.terrain.getChasmInfo(l).inChasm){let n=(t+r.x)*.5-e.terrain.centerX(l);s=Math.max(s,e.terrain.groundY(l,n)+i*.58)}return s}update(e,t,n,r=`play`){if(r===`title`){this.titleAngle+=n*.26;let r=Math.sin(this.titleAngle)*.55,i=Math.sin(this.titleAngle*.7)*.14,a=Math.cos(this.titleAngle*.5)*.25,o=t.x-1.1+r,s=t.z+5.15+a,c=this._minClearanceY(e,o,s,t,1.25),l=Math.max(t.y+1.38+i,c);this.camera.position.set(o,l,s),this.camera.lookAt(t.x-.55,t.y-2.75,t.z-20),this.camera.rotation.z=.02*Math.sin(this.titleAngle*.5),this.camera.fov+=(56-this.camera.fov)*Math.min(1,n*5),this.camera.updateProjectionMatrix();return}let i=e.vehicle===`wing`&&e.mode===`air`,a=e.mode===`air`&&!i,o=Math.max(0,Math.min(1,(e.speed-28)/55)),s=e.carveIntensity||0;e.boosting&&!this._wasBoosting&&(this.boostKick=1,this.addShake(.26)),this._wasBoosting=!!e.boosting,this.boostKick=Math.max(0,this.boostKick-n*2.8);let c=(e.wingFlareBurstT||0)>0,l=c?Math.min(1,e.wingFlareBurstT/.7):0;this.flareKick+=(l-this.flareKick)*Math.min(1,n*(c?14:4.5)),e.mode===`ground`&&Math.abs(e.steerSmooth)>.12&&(this.airDutchSign=e.steerSmooth>=0?-1:1);let u=this.boostKick*1.25+this.flareKick*1.45,d=6.4+o*1.1+(e.boosting?.45:0)+u,f=2.45-s*.22-(e.boosting?.16:0)-this.boostKick*.22,p=1.05+this.flareKick*.65,m=33,h=-e.steerSmooth*1.15;if(a){let t=Math.max(0,e.h||0);d=Math.min(7.8,6.2+t*.08+u*.6),f=1.2-Math.min(.4,t*.025),p=.9-Math.min(.45,t*.025),m=34,h=-e.steerSmooth*1.15+this.airDutchSign*Math.min(.55,t*.04)}else i?(d=6.6+(e.proximityActive?-.95:.65)+u,f=2-(e.proximityActive?.22:0)-this.flareKick*.35,p=-.35+this.flareKick*.85,m=48,h=-e.steerSmooth*1.5):e.mode===`rail`&&(d=6+this.boostKick*.7,f=2.25,p=1,m=30);let g=-e.terrain.centerXSlope(e.s)*d*.62+h,_=Math.min(1,n*9);this.offsetX+=(g-this.offsetX)*_,this.offsetY+=(f-this.offsetY)*_,this.offsetZ+=(d-this.offsetZ)*_,this.shake=Math.max(0,this.shake-n*4.2),this.shakePhase+=n*46;let v=this.shake*this.shake*.52,y=(Math.sin(this.shakePhase)*.6+(Math.random()-.5)*.8)*v,b=(Math.cos(this.shakePhase*1.27)*.6+(Math.random()-.5)*.8)*v,x=t.x+this.offsetX,S=t.z+this.offsetZ,C=this._minClearanceY(e,x,S,t,2.35),w=Math.max(t.y+this.offsetY,C);this.camera.position.set(x+y,w+b,S);let T=e.s+m,E=e.terrain.centerX(T)+e.u*.6-t.x,D=e.terrain.baseY(T)-e.terrain.baseY(e.s),O=a?D*.22+p:D*.42+p;this.lookOffX+=(E-this.lookOffX)*Math.min(1,n*10),this.lookOffY+=(O-this.lookOffY)*Math.min(1,n*8.5),this.camera.lookAt(t.x+this.lookOffX,t.y+this.lookOffY,t.z-m);let k=-e.steerSmooth*.065;if(i)k=-e.steerSmooth*.16;else if(a){let t=Math.min(1,Math.max(0,(e.h||0)-1)/8.5);k=this.airDutchSign*(.05+t*.08)-e.steerSmooth*.04}else e.mode===`rail`&&(k=-e.steerSmooth*.085);this.roll+=(k-this.roll)*Math.min(1,n*7.2),this.camera.rotation.z+=this.roll;let A=62+o*12.5+(a?-3:0)+(e.boosting?6.5:0)+this.boostKick*7.5+this.flareKick*10.5+(e.apexActiveT>0?5.5:0)+(e.proximityActive?4.5:0);this.fov+=(A-this.fov)*Math.min(1,n*(this.boostKick>.2||this.flareKick>.2?12:6.2)),this.camera.fov=this.fov,this.camera.updateProjectionMatrix()}},Qf=class{constructor(){this.ctx=null,this.muted=!1,this.started=!1,this.master=null,this.musicGain=null,this.sfxGain=null,this.noiseBuffer=null,this.windNode=null,this.windFilter=null,this.windGain=null,this.grindGain=null,this.grindOsc=null,this.manualOsc=null,this.manualFilter=null,this.manualGain=null,this.stepIdx=0,this.stepTimer=0,this.isPlaying=!1,this.apexMode=!1,this.comboLevel=1,this.musicTier=1}unlock(){if(this.ctx){this.ctx.state===`suspended`&&this.ctx.resume().catch(()=>{});return}let e=window.AudioContext||window.webkitAudioContext;if(e)try{this.ctx=new e,this.master=this.ctx.createGain(),this.master.gain.value=this.muted?0:.55,this.master.connect(this.ctx.destination),this.musicGain=this.ctx.createGain(),this.musicGain.gain.value=.26,this.musicGain.connect(this.master),this.sfxGain=this.ctx.createGain(),this.sfxGain.gain.value=.54,this.sfxGain.connect(this.master),this._initContinuousFoley(),this.started=!0}catch{}}_initContinuousFoley(){if(!this.ctx)return;let e=this.ctx.sampleRate*2,t=this.ctx.createBuffer(1,e,this.ctx.sampleRate),n=t.getChannelData(0);for(let t=0;t<e;t++)n[t]=Math.random()*2-1;this.noiseBuffer=t,this.windNode=this.ctx.createBufferSource(),this.windNode.buffer=t,this.windNode.loop=!0,this.windFilter=this.ctx.createBiquadFilter(),this.windFilter.type=`bandpass`,this.windFilter.frequency.value=600,this.windFilter.Q.value=1.2,this.windGain=this.ctx.createGain(),this.windGain.gain.value=.001,this.windNode.connect(this.windFilter),this.windFilter.connect(this.windGain),this.windGain.connect(this.sfxGain),this.windNode.start(),this.grindOsc=this.ctx.createOscillator(),this.grindOsc.type=`sawtooth`,this.grindOsc.frequency.value=185;let r=this.ctx.createBiquadFilter();r.type=`bandpass`,r.frequency.value=1400,r.Q.value=3.5,this.grindGain=this.ctx.createGain(),this.grindGain.gain.value=1e-4,this.grindOsc.connect(r),r.connect(this.grindGain),this.grindGain.connect(this.sfxGain),this.grindOsc.start(),this.manualOsc=this.ctx.createOscillator(),this.manualOsc.type=`sawtooth`,this.manualOsc.frequency.value=220,this.manualFilter=this.ctx.createBiquadFilter(),this.manualFilter.type=`bandpass`,this.manualFilter.frequency.value=1200,this.manualFilter.Q.value=2.6,this.manualGain=this.ctx.createGain(),this.manualGain.gain.value=1e-4,this.manualOsc.connect(this.manualFilter),this.manualFilter.connect(this.manualGain),this.manualGain.connect(this.sfxGain),this.manualOsc.start()}setMuted(e){this.muted=!!e,this.master&&this.ctx&&this.master.gain.setTargetAtTime(this.muted?0:.55,this.ctx.currentTime,.04)}toggleMute(){return this.setMuted(!this.muted),this.muted}update(e,t,n){if(!this.ctx||!this.started)return;let r=this.ctx.currentTime;this.isPlaying=n&&!e.over,this.apexMode=e.apexActiveT>0,this.comboLevel=e.comboMult||1,this.musicTier=this.apexMode?4:this.comboLevel>=8?3:this.comboLevel>=4?2:1;let i=!!e.manualing,a=e.vehicle===`wing`&&e.mode===`air`,o=e.vehicle===`bike`;if(this.windGain&&this.windFilter){let t=.015,n=600,s=1.2;if(this.isPlaying){if(a){let r=typeof e.wingPitch==`number`?Math.max(-1,Math.min(1,e.wingPitch)):Math.max(-1,Math.min(1,(e.vy||0)/10)),i=Math.max(0,-r),a=Math.max(0,r),o=!!e.proximityActive,c=o?Math.max(1,e.proximityHeat||1):0;t=Math.min(.34,.07+e.speed/85*.14+i*.095+a*.03+(o?.055+c*.015:0)),n=980+e.speed*11-i*520+a*680+(o?220+c*65:0),s=1.05-i*.25+a*.55+(o?.35:0)}else{let r=e.getBiomeInfo().biome.surface===`dirt`;t=Math.min(.28,.03+e.speed/85*.14+(e.carveIntensity||0)*.08+(i?o?.065:.075:0)),n=e.mode===`air`?950+e.speed*14:o?360+e.speed*6+(i?150:0):r?380+e.speed*6+(i?260:0):680+e.speed*10+(e.carveIntensity||0)*500+(i?560:0),s=i?o?1.85:2.65:1.2}}this.windGain.gain.setTargetAtTime(t,r,.055),this.windFilter.frequency.setTargetAtTime(Math.max(120,n),r,.055),this.windFilter.Q.setTargetAtTime(Math.max(.5,s),r,.06)}if(this.manualGain&&this.manualOsc&&this.manualFilter){if(this.isPlaying&&i)o?(this.manualOsc.frequency.setTargetAtTime(88+e.speed*1.45,r,.04),this.manualFilter.frequency.setTargetAtTime(320+e.speed*5.5,r,.05),this.manualFilter.Q.setTargetAtTime(2.2,r,.05),this.manualGain.gain.setTargetAtTime(.075,r,.035)):(this.manualOsc.frequency.setTargetAtTime(480+e.speed*5.2+(e.carveIntensity||0)*90,r,.04),this.manualFilter.frequency.setTargetAtTime(1950+e.speed*18,r,.05),this.manualFilter.Q.setTargetAtTime(4.2,r,.05),this.manualGain.gain.setTargetAtTime(.055,r,.035));else if(this.isPlaying&&a&&e.proximityActive){let t=Math.max(1,e.proximityHeat||1);this.manualOsc.frequency.setTargetAtTime(210+e.speed*2.2+t*36,r,.04),this.manualFilter.frequency.setTargetAtTime(1450+t*260,r,.05),this.manualFilter.Q.setTargetAtTime(3.2,r,.05),this.manualGain.gain.setTargetAtTime(Math.min(.085,.032+t*.013),r,.04)}else this.manualGain.gain.setTargetAtTime(1e-4,r,.04)}if(this.grindGain&&this.grindOsc){let t=this.isPlaying&&e.mode===`rail`;this.grindGain.gain.setTargetAtTime(t?.14:1e-4,r,.03),t&&this.grindOsc.frequency.setTargetAtTime(175+e.speed*2.5,r,.05)}if(!this.isPlaying||this.muted)return;let s=60/(this.musicTier===4?154:this.musicTier===3?144:this.musicTier===2?140:136)/4;for(this.stepTimer+=Math.min(t,.12),this.stepTimer>s*4&&(this.stepTimer=0);this.stepTimer>=s;)this.stepTimer-=s,this._playMusicStep(this.stepIdx++)}_playMusicStep(e){if(!this.ctx||!this.musicGain)return;let t=this.ctx.currentTime,n=e%16,r=Math.floor(e/16)%4,i=this.musicTier,a=[87.31,77.78,69.3,98][r];if((n===0||n===6||n===10||i>=4&&n===14)&&this._kick(t,i>=4?.62:.55),(n===4||n===12)&&this._snare(t),i>=4){let e=n===14;this._hat(t,e?.24:n%2==1?.13:.08,e?.075:.025)}else(n%2==0||i>=3&&n===15)&&this._hat(t,n%4==2?.16:.075,.026);if(i>=4){let e=n%2==1||n===6||n===14?2:1;this._bass(t,a*e,.085,!0)}else if(n%2==0){let e=n===2||n===10||n===14?2:1;this._bass(t,a*e,.11,i>=3)}if(i>=2&&(n===3||n===6||n===11||n===14)){let e=r===1||r===2?1.2599:1.1892,n=[a*4,a*4*e,a*4*1.4983];this._synthStab(t,n,i>=4?.11:.095,i>=4?.14:.11)}if(i>=3){let e=349.23,a=[[e*2,0,e*1.782,0,e*1.498,0,e*1.782,0,e*2,0,e*2.378,0,e*2,0,e*1.782,0],[e*1.782,0,e*1.498,0,e*1.335,0,e*1.498,0,e*1.782,0,e*2,0,e*1.782,0,0,0],[e*1.587,0,e*1.782,0,e*2,0,e*2.378,0,e*2.67,0,e*2.378,0,e*2,0,e*1.782,0],[e*2,0,e*2.245,0,e*2.378,0,e*2.67,0,e*3,0,0,e*2.67,e*2.378,0,e*2,0]][r][n];a>0&&this._lead(t,a,i>=4?.15:.18,i>=4?.15:.13)}if(i>=4){let n=[1,1.1892,1.3348,1.4983,1.7818,2,2.3784,2.6697],i=a*4*n[(e+r*2)%n.length];this._arp(t,i,.155,.095)}else if(i>=2&&n%4==2){let n=[1,1.1892,1.4983,1.7818,2],i=a*4*n[(e+r)%n.length];this._arp(t,i,.08,.11)}}_kick(e,t=.55){let n=this.ctx.createOscillator(),r=this.ctx.createGain();n.frequency.setValueAtTime(150,e),n.frequency.exponentialRampToValueAtTime(40,e+.11),r.gain.setValueAtTime(t,e),r.gain.exponentialRampToValueAtTime(.001,e+.135),n.connect(r),r.connect(this.musicGain),n.start(e),n.stop(e+.145)}_snare(e){let t=this.ctx.createOscillator(),n=this.ctx.createGain();t.type=`triangle`,t.frequency.setValueAtTime(245,e),t.frequency.exponentialRampToValueAtTime(108,e+.08),n.gain.setValueAtTime(.28,e),n.gain.exponentialRampToValueAtTime(.001,e+.09),t.connect(n),n.connect(this.musicGain),t.start(e),t.stop(e+.1),this._noise(.075,2200,1400,`highpass`,.9,.16,0,this.musicGain)}_hat(e,t,n=.025){let r=this.ctx.createOscillator(),i=this.ctx.createGain();r.type=`square`,r.frequency.setValueAtTime(6400+Math.random()*1400,e),i.gain.setValueAtTime(t*.25,e),i.gain.exponentialRampToValueAtTime(.001,e+n),r.connect(i),i.connect(this.musicGain),r.start(e),r.stop(e+n+.008)}_bass(e,t,n,r=!1){let i=this.ctx.createOscillator(),a=this.ctx.createBiquadFilter(),o=this.ctx.createGain();i.type=`sawtooth`,i.frequency.setValueAtTime(t,e),a.type=`lowpass`,a.frequency.setValueAtTime(r?1150:520,e),a.frequency.exponentialRampToValueAtTime(r?420:220,e+n),o.gain.setValueAtTime(.25,e),o.gain.exponentialRampToValueAtTime(.001,e+n),i.connect(a),a.connect(o),o.connect(this.musicGain),i.start(e),i.stop(e+n+.012)}_synthStab(e,t,n,r){let i=this.ctx.createBiquadFilter(),a=this.ctx.createGain();i.type=`lowpass`,i.Q.value=2.4,i.frequency.setValueAtTime(3400,e),i.frequency.exponentialRampToValueAtTime(620,e+n),a.gain.setValueAtTime(r,e),a.gain.exponentialRampToValueAtTime(.001,e+n),i.connect(a),a.connect(this.musicGain);for(let r=0;r<t.length;r++){let a=this.ctx.createOscillator();a.type=`sawtooth`,a.frequency.setValueAtTime(t[r],e),a.connect(i),a.start(e),a.stop(e+n+.015)}}_lead(e,t,n,r){let i=this.ctx.createBiquadFilter(),a=this.ctx.createGain();i.type=`lowpass`,i.Q.value=1.6,i.frequency.setValueAtTime(2800,e),i.frequency.exponentialRampToValueAtTime(1100,e+n),a.gain.setValueAtTime(r,e),a.gain.exponentialRampToValueAtTime(.001,e+n),i.connect(a),a.connect(this.musicGain);let o=this.ctx.createOscillator();o.type=`sawtooth`,o.frequency.setValueAtTime(t,e);let s=this.ctx.createOscillator();s.type=`triangle`,s.frequency.setValueAtTime(t*1.0045,e),o.connect(i),s.connect(i),o.start(e),s.start(e),o.stop(e+n+.015),s.stop(e+n+.015)}_arp(e,t,n,r=.12){let i=this.ctx.createOscillator(),a=this.ctx.createGain();i.type=`triangle`,i.frequency.setValueAtTime(t,e),a.gain.setValueAtTime(n,e),a.gain.exponentialRampToValueAtTime(.001,e+r),i.connect(a),a.connect(this.musicGain),i.start(e),i.stop(e+r+.012)}_tone(e,t,n,r=`triangle`,i=.28,a=0){if(!this.ctx||this.muted)return;let o=this.ctx.currentTime+a,s=this.ctx.createOscillator(),c=this.ctx.createGain();s.type=r,s.frequency.setValueAtTime(e,o),t!==e&&s.frequency.exponentialRampToValueAtTime(Math.max(20,t),o+n),c.gain.setValueAtTime(i,o),c.gain.exponentialRampToValueAtTime(.001,o+n),s.connect(c),c.connect(this.sfxGain),s.start(o),s.stop(o+n+.02)}_noise(e,t,n,r=`bandpass`,i=1.5,a=.24,o=0,s=null){if(!this.ctx||this.muted||!this.noiseBuffer)return;let c=this.ctx.currentTime+o,l=this.ctx.createBufferSource();l.buffer=this.noiseBuffer;let u=this.ctx.createBiquadFilter();u.type=r,u.Q.value=i,u.frequency.setValueAtTime(Math.max(30,t),c),n!==t&&u.frequency.exponentialRampToValueAtTime(Math.max(30,n),c+e);let d=this.ctx.createGain();d.gain.setValueAtTime(a,c),d.gain.exponentialRampToValueAtTime(.001,c+e),l.connect(u),u.connect(d),d.connect(s||this.sfxGain),l.start(c,Math.random()*.8,e+.02)}_brassNote(e,t,n=.22,r=0){if(!this.ctx||this.muted)return;let i=this.ctx.currentTime+r,a=this.ctx.createBiquadFilter(),o=this.ctx.createGain();a.type=`lowpass`,a.Q.value=1.8,a.frequency.setValueAtTime(650,i),a.frequency.exponentialRampToValueAtTime(3400,i+Math.min(.045,t*.3)),a.frequency.exponentialRampToValueAtTime(1250,i+t),o.gain.setValueAtTime(.001,i),o.gain.linearRampToValueAtTime(n,i+.015),o.gain.exponentialRampToValueAtTime(.001,i+t),a.connect(o),o.connect(this.sfxGain);let s=this.ctx.createOscillator();s.type=`sawtooth`,s.frequency.setValueAtTime(e,i);let c=this.ctx.createOscillator();c.type=`sawtooth`,c.frequency.setValueAtTime(e*1.006,i),s.connect(a),c.connect(a),s.start(i),c.start(i),s.stop(i+t+.02),c.stop(i+t+.02)}playPop(e=!1){this._tone(180,e?640:420,.14,`triangle`,.32),e&&this._tone(520,980,.2,`sine`,.25,.04)}playLand(e=!0,t=!1){t?(this._tone(130,38,.26,`sawtooth`,.45),this._tone(440,880,.16,`triangle`,.22,.03)):e?this._tone(160,72,.12,`triangle`,.28):this._tone(120,55,.18,`sawtooth`,.22)}playTrick(e=1){let t=[523,587,659,784,880,1046,1175],n=t[Math.min(t.length-1,Math.max(0,e-1))];this._tone(n,n*1.25,.16,`triangle`,.26),this._tone(n*1.5,n*1.5,.18,`sine`,.18,.04)}playSwap(e=!1){this._tone(320,640,.14,`sawtooth`,.24),e&&(this._tone(523,523,.18,`triangle`,.26,.03),this._tone(659,659,.2,`triangle`,.26,.08),this._tone(1046,1046,.26,`sine`,.28,.13))}playRing(){this._tone(587,1174,.18,`sine`,.3),this._tone(880,1760,.22,`triangle`,.22,.05)}playSmash(){this._tone(180,48,.18,`sawtooth`,.42),this._tone(420,160,.12,`square`,.22)}playShard(){this._tone(880,1320,.09,`sine`,.16)}playApexIgnite(){[349,440,523,698,1046].forEach((e,t)=>this._tone(e,e*1.08,.28,`sawtooth`,.22,t*.045))}playUber(){this._tone(440,1320,.35,`sawtooth`,.28),this._tone(660,1760,.35,`triangle`,.24,.06)}playWipeout(){this._tone(210,45,.38,`sawtooth`,.42),this._tone(150,38,.42,`square`,.26,.05)}playBank(){this._tone(523,659,.12,`triangle`,.22),this._tone(784,1046,.2,`sine`,.24,.07)}playOvertake(){this._noise(.24,2400,320,`bandpass`,2.2,.34,0),this._tone(880,1320,.14,`triangle`,.24,.03),this._tone(1320,1760,.18,`sine`,.2,.07)}playTakedown(){this._tone(128,34,.3,`sawtooth`,.48,0),this._noise(.2,950,160,`lowpass`,1.4,.4,0),this._brassNote(174.61,.24,.24,.03),this._brassNote(261.63,.26,.22,.045),this._brassNote(349.23,.3,.22,.06)}playSlalomGate(e=1){let t=[523.25,587.33,659.25,783.99,880,1046.5,1174.66,1318.51,1567.98,1760],n=t[Math.min(t.length-1,Math.max(0,Math.floor(e)-1))];this._tone(n,n*1.01,.18,`triangle`,.28,0),this._tone(n*1.5,n*1.5,.2,`sine`,.2,.04),e>=4&&this._tone(n*2,n*2.02,.22,`sine`,.16,.08)}playLiveCallComplete(){[{f:349.23,d:.13,t:0},{f:415.3,d:.13,t:.085},{f:523.25,d:.14,t:.17},{f:698.46,d:.38,t:.255}].forEach(e=>this._brassNote(e.f,e.d,.24,e.t)),this._tone(1046.5,1396.91,.34,`triangle`,.18,.26)}playRecordBreak(){[349.23,440,523.25,659.25,783.99,1046.5,1396.91].forEach((e,t)=>{this._tone(e,e*1.005,.34,t%2==0?`triangle`:`sine`,.22,t*.042)}),this._brassNote(523.25,.42,.18,.24),this._brassNote(783.99,.44,.16,.26)}playManualStart(){this._noise(.11,1100,1900,`bandpass`,2.4,.16,0),this._tone(270,410,.085,`triangle`,.12,0)}playManualTick(){this._noise(.065,1650,1250,`bandpass`,2.8,.1,0)}playBikePump(){this._tone(148,62,.11,`triangle`,.36,0),this._noise(.085,1350,520,`bandpass`,2.1,.24,0),this._tone(1880,2480,.034,`square`,.14,.032),this._tone(2420,3150,.042,`triangle`,.17,.072),this._tone(310,620,.125,`triangle`,.21,.045)}playMissionComplete(){this._tone(523.25,523.25,.16,`triangle`,.25,0),this._tone(659.25,659.25,.18,`triangle`,.25,.07),this._tone(783.99,783.99,.2,`triangle`,.26,.14),this._tone(1046.5,1046.5,.34,`sine`,.28,.21)}},$f=class{constructor(e){this.canvas=e,this.keys=new Set,this.latched={jumpPressed:!1,grabPressed:!1,stompPressed:!1,apexPressed:!1,smartSwap:!1,cycleVehicle:!1,swapVehicle:null},this.touchSteer=0,this.touchPitch=0,this.touchBoost=!1,this.touchGrab=!1,this.touchJumpHeld=!1,this.touchManual=!1,this.pointerActive=!1,this.pointerId=null,this.anchorX=0,this.anchorY=0,this.startX=0,this.startY=0,this.swipeConsumed=!1,this.secondPointerId=null,this.secondTouchBoost=!1,this.secondStartX=0,this.secondStartY=0,this.secondStartTime=0,this.onPauseToggle=null,this.onMuteToggle=null,this.onStartOrRestart=null,this.isGameplayActive=()=>!0,this._bindKeyboard(),this._bindTouch()}_clearAllInputs(){this.keys.clear(),this.touchSteer=0,this.touchPitch=0,this.touchBoost=!1,this.touchGrab=!1,this.touchJumpHeld=!1,this.touchManual=!1,this.pointerActive=!1,this.pointerId=null,this.swipeConsumed=!1,this.secondPointerId=null,this.secondTouchBoost=!1}_bindKeyboard(){window.addEventListener(`keydown`,e=>{let t=e.code;(t===`Space`||t===`ArrowUp`||t===`ArrowDown`||t===`ArrowLeft`||t===`ArrowRight`||t===`Tab`)&&e.preventDefault(),this.keys.add(t),e.repeat||(t===`Escape`||t===`KeyP`?this.onPauseToggle&&this.onPauseToggle():t===`KeyM`?this.onMuteToggle&&this.onMuteToggle():(t!==`Enter`&&t!==`Space`&&t!==`KeyA`&&t!==`KeyD`&&t!==`KeyW`&&t!==`ArrowLeft`&&t!==`ArrowRight`&&t!==`ArrowUp`||!this.onStartOrRestart||!this.onStartOrRestart())&&(t===`Space`&&(this.latched.jumpPressed=!0,this.latched.grabPressed=!0),(t===`KeyJ`||t===`KeyX`||t===`KeyK`)&&(this.latched.grabPressed=!0),(t===`KeyS`||t===`ArrowDown`)&&(this.latched.stompPressed=!0),(t===`KeyF`||t===`KeyC`)&&(this.latched.apexPressed=!0),t===`KeyQ`&&(this.latched.smartSwap=!0),(t===`KeyE`||t===`Tab`)&&(this.latched.cycleVehicle=!0),t===`Digit1`&&(this.latched.swapVehicle=`board`),t===`Digit2`&&(this.latched.swapVehicle=`ski`),t===`Digit3`&&(this.latched.swapVehicle=`bike`),t===`Digit4`&&(this.latched.swapVehicle=`wing`)))},{passive:!1}),window.addEventListener(`keyup`,e=>{this.keys.delete(e.code)}),window.addEventListener(`blur`,()=>{this._clearAllInputs()}),document.addEventListener(`visibilitychange`,()=>{document.hidden&&this._clearAllInputs()})}_bindTouch(){window.addEventListener(`pointerdown`,e=>{this.isGameplayActive()&&(e.target&&e.target.closest&&e.target.closest(`button, .apx-overlay, .apx-vehicle-dock, .apx-radar-lane`)||(e.pointerType!==`mouse`||e.button===0)&&(this.pointerActive?this.secondPointerId===null&&e.pointerId!==this.pointerId&&(this.secondPointerId=e.pointerId,this.secondTouchBoost=!0,this.secondStartX=e.clientX,this.secondStartY=e.clientY,this.secondStartTime=performance.now()):(this.pointerActive=!0,this.pointerId=e.pointerId,this.anchorX=e.clientX,this.anchorY=e.clientY,this.startX=e.clientX,this.startY=e.clientY,this.swipeConsumed=!1)))}),window.addEventListener(`pointermove`,e=>{if(!this.pointerActive||e.pointerId!==this.pointerId)return;let t=e.clientX-this.anchorX,n=e.clientY-this.anchorY;if(Math.abs(t)>54&&(this.anchorX=e.clientX-Math.sign(t)*54),Math.abs(t)<5)this.touchSteer=0;else{let e=Math.max(-1,Math.min(1,t/54));this.touchSteer=Math.sign(e)*Math.abs(e)**.92}n>10?(this.touchPitch=-Math.min(1,(n-10)/36),n>90&&(this.anchorY=e.clientY-90)):n<-10?(this.touchPitch=Math.min(1,(-n-10)/36),n<-90&&(this.anchorY=e.clientY+90)):(this.touchPitch=0,this.swipeConsumed=!1),!this.swipeConsumed&&n<-36?(this.latched.jumpPressed=!0,this.swipeConsumed=!0):!this.swipeConsumed&&n>50&&(this.latched.stompPressed=!0,this.swipeConsumed=!0)});let e=e=>{if(this.secondPointerId!==null&&e.pointerId===this.secondPointerId){let t=performance.now()-this.secondStartTime,n=Math.hypot(e.clientX-this.secondStartX,e.clientY-this.secondStartY);t<220&&n<24&&(this.latched.jumpPressed=!0,this.latched.grabPressed=!0),this.secondPointerId=null,this.secondTouchBoost=!1;return}if(!this.pointerActive||e.pointerId!==this.pointerId)return;let t=Math.abs(e.clientX-this.startX),n=Math.abs(e.clientY-this.startY);t<16&&n<16&&(this.latched.jumpPressed=!0,this.latched.grabPressed=!0),this.pointerActive=!1,this.pointerId=null,this.touchSteer=0,this.touchPitch=0,this.swipeConsumed=!1};window.addEventListener(`pointerup`,e),window.addEventListener(`pointercancel`,e)}triggerSwap(e){this.latched.swapVehicle=e}triggerSmartSwap(){this.latched.smartSwap=!0}triggerCycleVehicle(){this.latched.cycleVehicle=!0}triggerApex(){this.latched.apexPressed=!0}setTouchJump(e){e&&!this.touchJumpHeld&&(this.latched.jumpPressed=!0,this.latched.grabPressed=!0),this.touchJumpHeld=!!e,this.touchGrab=!!e}setTouchBoost(e){this.touchBoost=!!e}setTouchManual(e){e&&!this.touchManual&&(this.latched.stompPressed=!0),this.touchManual=!!e}setTouchFlip(e){this.touchPitch=e,e<0&&(this.latched.stompPressed=!0)}sample(){let e=0;(this.keys.has(`KeyA`)||this.keys.has(`ArrowLeft`))&&--e,(this.keys.has(`KeyD`)||this.keys.has(`ArrowRight`))&&(e+=1),e===0&&Math.abs(this.touchSteer)>.04&&(e=this.touchSteer);let t=0;(this.keys.has(`KeyW`)||this.keys.has(`ArrowUp`))&&(t+=1),(this.keys.has(`KeyS`)||this.keys.has(`ArrowDown`))&&--t,t===0&&(this.touchManual?t=-1:Math.abs(this.touchPitch)>.05&&(t=this.touchPitch));let n=this.keys.has(`Space`)||this.touchJumpHeld,r=this.keys.has(`KeyJ`)||this.keys.has(`KeyX`)||this.keys.has(`KeyK`)||this.touchGrab||this.secondTouchBoost,i=this.keys.has(`ShiftLeft`)||this.keys.has(`ShiftRight`)||this.touchBoost||this.secondTouchBoost,a={steer:e,pitch:t,jumpHeld:n,grab:r,boost:i,jumpPressed:this.latched.jumpPressed,grabPressed:this.latched.grabPressed,stompPressed:this.latched.stompPressed,apexPressed:this.latched.apexPressed,smartSwap:this.latched.smartSwap,cycleVehicle:this.latched.cycleVehicle,swapVehicle:this.latched.swapVehicle};return this.latched.jumpPressed=!1,this.latched.grabPressed=!1,this.latched.stompPressed=!1,this.latched.apexPressed=!1,this.latched.smartSwap=!1,this.latched.cycleVehicle=!1,this.latched.swapVehicle=null,a}},ep={board:`<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><rect x="9" y="3" width="10" height="22" rx="5"/><line x1="10" y1="10" x2="18" y2="10"/><line x1="10" y1="18" x2="18" y2="18"/></svg>`,ski:`<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M10 4v19M18 4v19M8 7l2-3 2 3M16 7l2-3 2 3"/></svg>`,bike:`<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="7" cy="19" r="4.5"/><circle cx="21" cy="19" r="4.5"/><path d="M7 19l5-8h6l3 8M12 11l-2-3h3M18 11l1-4h3"/></svg>`,wing:`<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 5l11 9-5 9-6-4-6 4-5-9 11-9z"/><path d="M14 5v14"/></svg>`},tp={board:{speed:72,air:84,rail:100,smash:48},ski:{speed:80,air:96,rail:82,smash:48},bike:{speed:88,air:70,rail:60,smash:100},wing:{speed:100,air:100,rail:35,smash:55}},np={rail:`<svg class="apx-f-ico" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M2 12L16 6M5 11v4M13 7.5V15"/></svg>`,kicker:`<svg class="apx-f-ico" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 14Q10 14 15 4v10H2z"/></svg>`,rings:`<svg class="apx-f-ico" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="9" cy="9" r="6"/><circle cx="9" cy="9" r="2.2"/></svg>`,smash:`<svg class="apx-f-ico" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"><path d="M9 2l2 4.5L16 6l-3.5 3.5L15 15l-6-2.5L3 15l2.5-5.5L2 6l5 .5z"/></svg>`,pipe:`<svg class="apx-f-ico" viewBox="0 0 18 18" fill="currentColor"><path d="M9 1.5l2.3 4.8 5.2.7-3.8 3.6.9 5.2L9 13.3 4.4 15.8l.9-5.2L1.5 7l5.2-.7z"/></svg>`},rp=`<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14"/></svg>`,ip=`<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>`,ap=`<svg viewBox="0 0 24 24" width="17" height="17" fill="currentColor"><rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/></svg>`;function op(e,t){return`
    <div class="apx-stat-row">
      <span class="apx-stat-lbl">${e}</span>
      <div class="apx-stat-track"><div class="apx-stat-fill" style="width:${t}%"></div></div>
    </div>
  `}var sp=`<svg viewBox="0 0 16 16" width="10" height="10" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="3" y="7" width="10" height="7" rx="1.5"/><path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2"/></svg>`;function cp(e){let t=Math.round(Number(e)||0);if(t>=1e3){let e=t/1e3;return`${Number.isInteger(e)?e:e.toFixed(1)}K`}return String(t)}function lp(e){let t=Math.max(0,Math.floor(Number(e.current)||0)),n=Math.max(1,Math.floor(Number(e.target)||1));return e.type===`score`?`${cp(t)} / ${cp(n)}`:e.type===`distance`?`${t.toLocaleString()}m / ${n.toLocaleString()}m`:e.type===`comboMult`?`${t}× / ${n}×`:`${t} / ${n}`}function up(e){let t=Math.max(1,Math.floor(Number(e)||1)),n=t%100;if(n>=11&&n<=13)return`${t}TH`;let r=t%10;return r===1?`${t}ST`:r===2?`${t}ND`:r===3?`${t}RD`:`${t}TH`}var dp=class{constructor(e,t){this.root=e,this.cb=t||{},this.selectedStartVehicle=`board`,this.selectedMode=`mass32`,this.toastTimer=0,this.biomeBannerTimer=0,this.progression=null,this.bestDist=0,this._liveCallFlashT=0,this._liveCallFlashText=``,this._liveCallFlashReward=``,this._lastCompletedCallId=null,this.trickFeedItems=[],this._recentFeedNames=[],this._prevComboPts=0,this._prevComboMult=1,this._prevLastTrick=``,this._prevTricksLanded=0,this._lastRadarFork=null,this._buildDom()}_buildDom(){this.layer=document.createElement(`div`),this.layer.className=`apx-hud-root`,this.layer.innerHTML=`
      <!-- LIVE IN-GAME HUD -->
      <div id="apx-hud" class="apx-hud hidden">
        <!-- Speed lines radial overlay -->
        <div id="apx-speed-vignette" class="apx-speed-vignette"></div>

        <!-- TOP LEFT: Riders Republic Broadcast Score, Distance & 3 Flow Shields -->
        <div class="apx-top-left">
          <div class="apx-score-block">
            <div class="apx-label">SCORE</div>
            <div class="apx-score-line">
              <div id="apx-score" class="apx-score-val">0</div>
              <span class="apx-score-unit">PTS</span>
            </div>
          </div>
          <div class="apx-meta-row">
            <span id="apx-race-pos" class="apx-race-pos hidden">POS 24 / 32</span>
            <span id="apx-dist" class="apx-dist-pill">0 m</span>
            <span id="apx-pb-pace" class="apx-pb-pace hidden">0m TO PB</span>
            <div id="apx-shields" class="apx-shields" title="Flow Shields">
              <span class="apx-shield on"></span>
              <span class="apx-shield on"></span>
              <span class="apx-shield on"></span>
            </div>
            <span id="apx-shards" class="apx-shard-pill" title="Smash 3 repair crates to restore a Shield">REPAIR 0/3</span>
          </div>

          <!-- SSX + RIDERS REPUBLIC LIVE COMBO PILL -->
          <div id="apx-combo" class="apx-combo hidden">
            <div class="apx-combo-top">
              <span id="apx-combo-pts" class="apx-combo-pts">2,400</span>
              <span id="apx-combo-mult" class="apx-combo-mult">×4</span>
              <span id="apx-manual-tag" class="apx-manual-tag hidden">NOSE BUTTER</span>
            </div>
            <div id="apx-combo-trick" class="apx-combo-trick">BACKFLIP + INDY GRAB</div>
            <div class="apx-combo-timer"><div id="apx-combo-bar" class="apx-combo-bar"></div></div>
          </div>
        </div>

        <!-- TOP CENTER: Biome Strip + Live 3-Feature Strategic Fork Radar -->
        <div class="apx-top-center">
          <div class="apx-biome-strip">
            <span id="apx-biome-name" class="apx-biome-name">BLUEBIRD SNOWPARK</span>
            <span id="apx-tier-tag" class="apx-tier-tag">TIER 1</span>
            <div class="apx-biome-progress"><div id="apx-biome-bar" class="apx-biome-bar"></div></div>
          </div>

          <!-- 3-FEATURE STRATEGIC CHOICE RADAR -->
          <div id="apx-radar" class="apx-radar hidden">
            <div class="apx-radar-head">
              <span class="apx-radar-title"><span class="apx-radar-dot"></span>TACTICAL LINE RADAR</span>
              <span id="apx-radar-dist" class="apx-radar-dist">95m</span>
            </div>
            <div class="apx-radar-lanes">
              <div id="apx-lane-0" class="apx-radar-lane"></div>
              <div id="apx-lane-1" class="apx-radar-lane"></div>
              <div id="apx-lane-2" class="apx-radar-lane"></div>
            </div>
          </div>
        </div>

        <!-- TOP RIGHT: Audio & Pause controls + Live Lobby Trick Scoreboard -->
        <div class="apx-top-right">
          <div class="apx-top-right-btns">
            <button id="apx-btn-mute" class="apx-icon-btn" title="Mute / Unmute [M]">${rp}</button>
            <button id="apx-btn-pause" class="apx-icon-btn" title="Pause [Esc]">${ap}</button>
          </div>
          <div id="apx-live-board" class="apx-live-board hidden">
            <div class="apx-lb-head"><span>👑 TRICK KING</span><span id="apx-lb-zone" class="apx-lb-zone"></span></div>
            <div id="apx-lb-rows" class="apx-lb-rows"></div>
            <div id="apx-lb-nemesis" class="apx-lb-nemesis hidden">⚔ NEMESIS</div>
          </div>
        </div>

        <!-- 1-TAP MOBILE QUICK EMOTE DOCK (Zero Typing — Rides Beside Right Thumb!) -->
        <div id="apx-emote-dock" class="apx-emote-dock hidden">
          <div id="apx-emote-tray" class="apx-emote-tray hidden">
            <button type="button" class="apx-emote-opt" data-emote="🔥">🔥</button>
            <button type="button" class="apx-emote-opt" data-emote="⚡">⚡</button>
            <button type="button" class="apx-emote-opt" data-emote="👑">👑</button>
            <button type="button" class="apx-emote-opt" data-emote="GG">GG</button>
          </div>
          <button type="button" id="apx-emote-btn" class="apx-emote-btn" title="Send Quick Emote">🔥</button>
        </div>

        <!-- LIVE CALL MICRO-OBJECTIVE CHIP -->
        <div id="apx-live-call" class="apx-live-call hidden" aria-live="polite">
          <span id="apx-lc-badge" class="apx-lc-badge">CALL</span>
          <span id="apx-lc-text" class="apx-lc-text">LAND 540°+ SPIN (0/1)</span>
          <span id="apx-lc-reward" class="apx-lc-reward">+3.5K</span>
        </div>

        <!-- RIGHT EDGE: Iconic SSX Tricky Vertical Glowing APEX Coil Meter -->
        <button id="apx-apex-meter" class="apx-apex-meter" title="Press [F] or Click when full for APEX OVERDRIVE!">
          <div id="apx-apex-core" class="apx-apex-core"></div>
          <div id="apx-apex-label" class="apx-apex-label">APEX</div>
          <div id="apx-apex-rungs" class="apx-apex-rungs">
            ${Array.from({length:12},(e,t)=>`<div class="apx-rung" data-idx="${11-t}"></div>`).join(``)}
          </div>
          <div id="apx-apex-key" class="apx-apex-key">[F]</div>
        </button>

        <!-- RIDERS REPUBLIC STACKED GOLDEN TRICK FEED PILLS -->
        <div id="apx-trick-feed" class="apx-trick-feed" aria-live="polite"></div>

        <!-- CENTER-BOTTOM ANNOUNCER CALLOUT TOAST & NON-OVERLAPPING BIOME TRANSITION -->
        <div id="apx-toast" class="apx-toast hidden"></div>
        <div id="apx-biome-banner" class="apx-biome-banner hidden">
          <div id="apx-bb-title" class="apx-bb-title">RED ROCK CANYON</div>
          <div id="apx-bb-sub" class="apx-bb-sub">OPTIMAL: DOWNHILL MTB [Q]</div>
        </div>

        <!-- BOTTOM LEFT: Mobile Quick-Swap Pill + 4-Vehicle Multi-Sport Dock + Optimal Swap Prompt -->
        <div class="apx-bottom-left">
          <div id="apx-swap-hint" class="apx-swap-hint hidden">
            <span class="apx-swap-key">Q</span>
            <span id="apx-swap-text">OPTIMAL: BIKE</span>
          </div>
          <div id="apx-veh-passive" class="apx-veh-passive hidden">
            <div class="apx-vp-head">
              <span id="apx-vp-label" class="apx-vp-label">CARVE FLOW</span>
              <span id="apx-vp-val" class="apx-vp-val">0/3</span>
            </div>
            <div class="apx-vp-track"><div id="apx-vp-bar" class="apx-vp-bar"></div></div>
          </div>
          <button id="apx-quick-swap" class="apx-quick-swap" title="Tap to Smart-Swap or Swipe to Cycle Ride">
            <span id="apx-qs-ico" class="apx-qs-ico">${ep.ski}</span>
            <span id="apx-qs-lbl" class="apx-qs-lbl">SWAP</span>
          </button>
          <div class="apx-vehicle-dock" id="apx-vehicle-dock">
            ${nd.map(e=>{let t=td[e];return`
                <button class="apx-veh-btn" data-veh="${e}" style="--veh-col:${t.color}">
                  <span class="apx-veh-key">${t.key}</span>
                  <span class="apx-veh-ico">${ep[e]}</span>
                  <span class="apx-veh-name">${t.short}</span>
                </button>
              `}).join(``)}
          </div>
        </div>

        <!-- FIRST-SECONDS QUICK CONTROL HINT (auto-fades once riding) -->
        <div id="apx-live-hint" class="apx-live-hint">
          <span>SLIDE / <kbd>A</kbd><kbd>D</kbd> CARVE</span>
          <span>SWIPE UP / <kbd>SPACE</kbd> JUMP &amp; GRAB</span>
          <span><kbd>Q</kbd> SMART SWAP</span>
        </div>

        <!-- BOTTOM RIGHT: Riders Republic Italic KM/H Speedometer + Nitro Boost -->
        <div class="apx-bottom-right">
          <div class="apx-speed-wrap">
            <div class="apx-speed-unit">KM/H</div>
            <div id="apx-speed" class="apx-speed-val">112</div>
          </div>
          <div class="apx-action-row">
            <button id="apx-jump-btn" class="apx-jump-btn" title="Press or Hold [SPACE] to Jump / Grab">
              <span>JUMP</span>
              <small>GRAB</small>
            </button>
            <button id="apx-boost-wrap" class="apx-boost-wrap" title="Hold [SHIFT] or 2nd Finger Anywhere for NITRO BOOST">
              <span class="apx-boost-tag">NITRO <kbd>SHIFT</kbd></span>
              <div class="apx-boost-track"><div id="apx-boost-bar" class="apx-boost-bar"></div></div>
            </button>
          </div>
        </div>
      </div>

      <!-- TITLE SCREEN OVERLAY (Asymmetrical AAA Broadcast Layout — Sunlit 3D Rider & Peaks Unobstructed!) -->
      <div id="apx-title" class="apx-overlay apx-title-screen">
        <div class="apx-title-hero">
          <div class="apx-title-brand">
            <div class="apx-kicker-tag">ENDLESS MULTI-SPORT MOUNTAIN ARCADE</div>
            <h1 class="apx-logo"><span class="apx-logo-apex">APEX</span><span class="apx-logo-drop">DROP</span></h1>
            <p class="apx-tagline">
              Carve sunlit peaks, pick your line at <strong>3-feature tactical forks</strong>, and morph mid-run between Snowboard, Skis, MTB &amp; Rocket Wingsuit.
            </p>
          </div>
          <div class="apx-hero-badges">
            <div id="apx-title-rank" class="apx-rank-pill hidden">
              <div class="apx-rank-top">
                <span id="apx-rank-badge" class="apx-rank-badge">R1</span>
                <span id="apx-rank-title" class="apx-rank-title">ROOKIE</span>
                <span id="apx-rank-xp" class="apx-rank-xp">0 / 650 XP</span>
              </div>
              <div class="apx-rank-track"><div id="apx-rank-bar" class="apx-rank-bar"></div></div>
            </div>
            <div id="apx-best-pill" class="apx-best-pill">BEST: 0 PTS</div>
          </div>
        </div>

        <div class="apx-title-card">
          <div class="apx-deck-head">
            <div class="apx-picker-label">SELECT STARTING RIDE <span class="apx-picker-sub">· SWAP ANYTIME WITH 1–4 OR Q</span></div>
            <div class="apx-deck-tools">
              <label class="apx-name-wrap" title="Rider Gamertag (3–15 chars, letters/numbers/_/-)">
                <span class="apx-livery-lbl">TAG</span>
                <input
                  id="apx-name-input"
                  class="apx-name-input"
                  type="text"
                  maxlength="15"
                  autocomplete="off"
                  spellcheck="false"
                  placeholder="RIDER TAG"
                />
              </label>
              <div id="apx-livery-wrap" class="apx-livery-wrap hidden">
                <span class="apx-livery-lbl">SUIT</span>
                <div id="apx-livery-row" class="apx-livery-row"></div>
              </div>
            </div>
          </div>

          <div class="apx-veh-picker" id="apx-title-picker">
            ${nd.map(e=>{let t=td[e],n=tp[e];return`
                <button class="apx-pick-card ${e===`board`?`selected`:``}" data-pick="${e}" style="--veh-col:${t.color}">
                  <div class="apx-pick-top">
                    <span class="apx-pick-key">${t.key}</span>
                    <div class="apx-pick-ico">${ep[e]}</div>
                    <div class="apx-pick-meta">
                      <div class="apx-pick-name">${t.name}</div>
                      <div class="apx-pick-desc">${t.tagline}</div>
                    </div>
                  </div>
                  <div class="apx-stat-bars">
                    ${op(`SPEED`,n.speed)}
                    ${op(`AIR`,n.air)}
                    ${op(`RAIL`,n.rail)}
                    ${op(`SMASH`,n.smash)}
                  </div>
                </button>
              `}).join(``)}
          </div>

          <!-- COMPACT 3-MISSION PREVIEW STRIP -->
          <div id="apx-missions-strip" class="apx-missions-strip hidden">
            <span class="apx-ms-tag">MISSIONS</span>
            <div id="apx-missions-list" class="apx-missions-list"></div>
          </div>

          <div class="apx-deck-footer">
            <div class="apx-controls-bar apx-controls-desktop">
              <span><kbd>A/D</kbd> Carve &amp; Spin</span>
              <span><kbd>W/S</kbd> Flip / Wing Pitch</span>
              <span><kbd>Hold S</kbd> Butter/Wheelie</span>
              <span><kbd>Space</kbd> Jump/Grab</span>
              <span><kbd>Shift</kbd> Nitro</span>
              <span><kbd>Q</kbd> Smart Swap</span>
              <span><kbd>F</kbd> APEX</span>
            </div>
            <div class="apx-controls-bar apx-controls-mobile">
              <span><strong>1 Finger</strong> Steer &amp; Pitch</span>
              <span><strong>2nd Finger</strong> Auto-Nitro / Tap Jump</span>
              <span><strong>Swap</strong> Pill · Slide Dock · Tap Radar</span>
            </div>

            <div class="apx-title-actions">
              <div class="apx-mode-toggle" id="apx-mode-toggle" role="group" aria-label="Race Mode">
                <button type="button" class="apx-mode-btn selected" data-mode="live" title="Live 32-Player Multiplayer Lobby (Auto-Scales Rooms + Bot Backfill)">LIVE</button>
                <button type="button" class="apx-mode-btn" data-mode="mass32" title="32-Rider Mass Drop (Offline Bots)">BOTS 32</button>
                <button type="button" class="apx-mode-btn" data-mode="mass64" title="64-Rider Mega Mass Drop">MEGA 64</button>
                <button type="button" class="apx-mode-btn" data-mode="solo" title="Classic 4-Rival Freeride">SOLO</button>
              </div>
              <button type="button" id="apx-mp-chip" class="apx-mp-chip hidden" title="Click to copy invite link for friends">
                <span class="apx-mp-dot"></span>
                <span id="apx-mp-text">LIVE LOBBY</span>
              </button>
              <button id="apx-btn-play" class="apx-primary-btn">DROP IN &nbsp;▸</button>
            </div>
          </div>
        </div>
      </div>

      <!-- PAUSE OVERLAY -->
      <div id="apx-pause" class="apx-overlay hidden">
        <div class="apx-modal">
          <h2>RUN PAUSED</h2>
          <p class="apx-modal-sub">Catch your breath — the summit isn't going anywhere.</p>
          <div class="apx-modal-btns">
            <button id="apx-btn-resume" class="apx-primary-btn">RESUME</button>
            <button id="apx-btn-restart-pause" class="apx-secondary-btn">RESTART</button>
          </div>
        </div>
      </div>

      <!-- RESULTS SUMMARY OVERLAY -->
      <div id="apx-results" class="apx-overlay hidden">
        <div class="apx-modal apx-results-modal">
          <div id="apx-res-medal" class="apx-medal">GOLD RUN</div>
          <h2 id="apx-res-score" class="apx-res-score">84,250</h2>
          <div id="apx-res-newbest" class="apx-newbest hidden">★ NEW PERSONAL BEST!</div>

          <!-- ANIMATED RANK & XP PROGRESSION CARD -->
          <div id="apx-res-prog" class="apx-res-prog hidden">
            <div class="apx-rp-head">
              <div class="apx-rp-rank">
                <span id="apx-res-rank-badge" class="apx-rank-badge">R1</span>
                <span id="apx-res-rank-title" class="apx-rp-title">ROOKIE</span>
                <span id="apx-res-rankup" class="apx-rankup-badge hidden">★ RANK UP!</span>
              </div>
              <span id="apx-res-xp-gain" class="apx-xp-gain">+450 XP</span>
            </div>
            <div class="apx-rp-track"><div id="apx-res-xp-bar" class="apx-rp-bar"></div></div>
            <div class="apx-rp-foot">
              <span id="apx-res-xp-text" class="apx-rp-xp">450 / 650 XP</span>
              <span id="apx-res-unlock" class="apx-rp-unlock hidden"></span>
            </div>
          </div>

          <!-- COMPLETED MISSIONS CHECKMARKS -->
          <div id="apx-res-missions" class="apx-res-missions hidden"></div>

          <div class="apx-res-grid">
            <div class="apx-stat"><span>DISTANCE</span><strong id="apx-res-dist">1,420 m</strong></div>
            <div class="apx-stat"><span>BEST COMBO</span><strong id="apx-res-combo">24,800</strong></div>
            <div class="apx-stat"><span>BEST TRICK</span><strong id="apx-res-trick">CORK 720</strong></div>
            <div class="apx-stat"><span>PERFECT SWAPS</span><strong id="apx-res-swaps">4</strong></div>
            <div class="apx-stat"><span>SKY RINGS</span><strong id="apx-res-rings">7</strong></div>
            <div class="apx-stat"><span>CRATES SMASHED</span><strong id="apx-res-crates">12</strong></div>
            <div class="apx-stat"><span>OVERTAKES</span><strong id="apx-res-overtakes">0</strong></div>
            <div class="apx-stat"><span>LIVE CALLS</span><strong id="apx-res-calls">0</strong></div>
          </div>
          <div class="apx-modal-btns">
            <button id="apx-btn-retry" class="apx-primary-btn">DROP AGAIN [SPACE]</button>
            <button id="apx-btn-menu" class="apx-secondary-btn">CHANGE RIDE</button>
          </div>
        </div>
      </div>
    `,this.root.appendChild(this.layer),this.el={hud:this.layer.querySelector(`#apx-hud`),title:this.layer.querySelector(`#apx-title`),pause:this.layer.querySelector(`#apx-pause`),results:this.layer.querySelector(`#apx-results`),score:this.layer.querySelector(`#apx-score`),racePos:this.layer.querySelector(`#apx-race-pos`),dist:this.layer.querySelector(`#apx-dist`),pbPace:this.layer.querySelector(`#apx-pb-pace`),shields:this.layer.querySelector(`#apx-shields`),shards:this.layer.querySelector(`#apx-shards`),biomeName:this.layer.querySelector(`#apx-biome-name`),tierTag:this.layer.querySelector(`#apx-tier-tag`),biomeBar:this.layer.querySelector(`#apx-biome-bar`),radar:this.layer.querySelector(`#apx-radar`),radarDist:this.layer.querySelector(`#apx-radar-dist`),lanes:[this.layer.querySelector(`#apx-lane-0`),this.layer.querySelector(`#apx-lane-1`),this.layer.querySelector(`#apx-lane-2`)],combo:this.layer.querySelector(`#apx-combo`),comboPts:this.layer.querySelector(`#apx-combo-pts`),comboMult:this.layer.querySelector(`#apx-combo-mult`),manualTag:this.layer.querySelector(`#apx-manual-tag`),comboTrick:this.layer.querySelector(`#apx-combo-trick`),comboBar:this.layer.querySelector(`#apx-combo-bar`),liveCall:this.layer.querySelector(`#apx-live-call`),lcBadge:this.layer.querySelector(`#apx-lc-badge`),lcText:this.layer.querySelector(`#apx-lc-text`),lcReward:this.layer.querySelector(`#apx-lc-reward`),apexMeter:this.layer.querySelector(`#apx-apex-meter`),apexLabel:this.layer.querySelector(`#apx-apex-label`),apexRungs:Array.from(this.layer.querySelectorAll(`.apx-rung`)),trickFeed:this.layer.querySelector(`#apx-trick-feed`),toast:this.layer.querySelector(`#apx-toast`),biomeBanner:this.layer.querySelector(`#apx-biome-banner`),bbTitle:this.layer.querySelector(`#apx-bb-title`),bbSub:this.layer.querySelector(`#apx-bb-sub`),swapHint:this.layer.querySelector(`#apx-swap-hint`),swapText:this.layer.querySelector(`#apx-swap-text`),vehPassive:this.layer.querySelector(`#apx-veh-passive`),vpLabel:this.layer.querySelector(`#apx-vp-label`),vpVal:this.layer.querySelector(`#apx-vp-val`),vpBar:this.layer.querySelector(`#apx-vp-bar`),vehBtns:Array.from(this.layer.querySelectorAll(`.apx-veh-btn`)),vehDock:this.layer.querySelector(`#apx-vehicle-dock`),speed:this.layer.querySelector(`#apx-speed`),boostBar:this.layer.querySelector(`#apx-boost-bar`),boostWrap:this.layer.querySelector(`#apx-boost-wrap`),jumpBtn:this.layer.querySelector(`#apx-jump-btn`),quickSwap:this.layer.querySelector(`#apx-quick-swap`),qsIco:this.layer.querySelector(`#apx-qs-ico`),qsLbl:this.layer.querySelector(`#apx-qs-lbl`),liveHint:this.layer.querySelector(`#apx-live-hint`),speedVignette:this.layer.querySelector(`#apx-speed-vignette`),bestPill:this.layer.querySelector(`#apx-best-pill`),titleRank:this.layer.querySelector(`#apx-title-rank`),rankBadge:this.layer.querySelector(`#apx-rank-badge`),rankTitle:this.layer.querySelector(`#apx-rank-title`),rankXp:this.layer.querySelector(`#apx-rank-xp`),rankBar:this.layer.querySelector(`#apx-rank-bar`),liveryWrap:this.layer.querySelector(`#apx-livery-wrap`),liveryRow:this.layer.querySelector(`#apx-livery-row`),missionsStrip:this.layer.querySelector(`#apx-missions-strip`),missionsList:this.layer.querySelector(`#apx-missions-list`),resProg:this.layer.querySelector(`#apx-res-prog`),resRankBadge:this.layer.querySelector(`#apx-res-rank-badge`),resRankTitle:this.layer.querySelector(`#apx-res-rank-title`),resRankup:this.layer.querySelector(`#apx-res-rankup`),resXpGain:this.layer.querySelector(`#apx-res-xp-gain`),resXpBar:this.layer.querySelector(`#apx-res-xp-bar`),resXpText:this.layer.querySelector(`#apx-res-xp-text`),resUnlock:this.layer.querySelector(`#apx-res-unlock`),resMissions:this.layer.querySelector(`#apx-res-missions`),mpChip:this.layer.querySelector(`#apx-mp-chip`),mpText:this.layer.querySelector(`#apx-mp-text`),nameInput:this.layer.querySelector(`#apx-name-input`),liveBoard:this.layer.querySelector(`#apx-live-board`),lbZone:this.layer.querySelector(`#apx-lb-zone`),lbRows:this.layer.querySelector(`#apx-lb-rows`),lbNemesis:this.layer.querySelector(`#apx-lb-nemesis`),emoteDock:this.layer.querySelector(`#apx-emote-dock`),emoteTray:this.layer.querySelector(`#apx-emote-tray`),emoteBtn:this.layer.querySelector(`#apx-emote-btn`),btnMute:this.layer.querySelector(`#apx-btn-mute`)},this._bindButtons()}_bindButtons(){if(this.layer.querySelectorAll(`.apx-pick-card`).forEach(e=>{e.addEventListener(`click`,()=>{let t=e.dataset.pick;this.selectedStartVehicle=t,this.layer.querySelectorAll(`.apx-pick-card`).forEach(t=>t.classList.toggle(`selected`,t===e)),this.cb.onSelectStartVehicle&&this.cb.onSelectStartVehicle(t)})}),this.layer.querySelectorAll(`.apx-mode-btn`).forEach(e=>{e.addEventListener(`click`,()=>{let t=e.dataset.mode||`mass32`;this.selectedMode=t,this.layer.querySelectorAll(`.apx-mode-btn`).forEach(t=>t.classList.toggle(`selected`,t===e)),this.cb.onSelectMode&&this.cb.onSelectMode(t)})}),this.el.mpChip&&this.el.mpChip.addEventListener(`click`,()=>{this.cb.onCopyInvite&&this.cb.onCopyInvite()}),this.el.nameInput){let e=e=>String(e||``).toUpperCase().replace(/[^A-Z0-9_-]/g,``).slice(0,15);this.el.nameInput.addEventListener(`keydown`,e=>{e.stopPropagation(),e.key===`Enter`&&this.el.nameInput.blur()}),this.el.nameInput.addEventListener(`input`,()=>{let t=e(this.el.nameInput.value);this.el.nameInput.value!==t&&(this.el.nameInput.value=t)}),this.el.nameInput.addEventListener(`change`,()=>{let t=e(this.el.nameInput.value);this.el.nameInput.value=t,this.cb.onChangePlayerName&&this.cb.onChangePlayerName(t)})}this.el.emoteBtn&&this.el.emoteTray&&(this.el.emoteBtn.addEventListener(`pointerdown`,e=>{e.stopPropagation(),this.el.emoteTray.classList.toggle(`hidden`)}),this.el.emoteTray.querySelectorAll(`.apx-emote-opt`).forEach(e=>{e.addEventListener(`pointerdown`,t=>{t.stopPropagation();let n=e.dataset.emote||`🔥`;this.el.emoteBtn.textContent=n,this.el.emoteTray.classList.add(`hidden`),this.cb.onSendEmote&&this.cb.onSendEmote(n)})})),this.layer.querySelector(`#apx-btn-play`).addEventListener(`click`,()=>this.cb.onPlay(this.selectedStartVehicle)),this.layer.querySelector(`#apx-btn-pause`).addEventListener(`click`,()=>this.cb.onPause()),this.layer.querySelector(`#apx-btn-resume`).addEventListener(`click`,()=>this.cb.onResume()),this.layer.querySelector(`#apx-btn-restart-pause`).addEventListener(`click`,()=>this.cb.onRestart()),this.layer.querySelector(`#apx-btn-retry`).addEventListener(`click`,()=>this.cb.onRestart()),this.layer.querySelector(`#apx-btn-menu`).addEventListener(`click`,()=>this.cb.onShowTitle()),this.el.btnMute.addEventListener(`click`,()=>{let e=this.cb.onToggleMute();this.setMuted(e)}),this.el.apexMeter.addEventListener(`click`,()=>this.cb.onApex()),this.el.swapHint.addEventListener(`click`,()=>this.cb.onSmartSwap()),this.el.vehBtns.forEach(e=>{e.addEventListener(`click`,()=>this.cb.onSwapVehicle(e.dataset.veh))});let e=this.el.vehDock;if(e){let t=null,n=null,r=t=>{let n=e.getBoundingClientRect();if(n.width<=0)return null;let r=Math.max(0,Math.min(.999,(t-n.left)/n.width));return nd[Math.floor(r*nd.length)]||null};e.addEventListener(`pointerdown`,i=>{if(i.stopPropagation(),t=i.pointerId,e.setPointerCapture)try{e.setPointerCapture(i.pointerId)}catch{}let a=r(i.clientX);a&&(n=a,this.cb.onSwapVehicle(a))}),e.addEventListener(`pointermove`,e=>{if(t===null||e.pointerId!==t)return;e.stopPropagation();let i=r(e.clientX);i&&i!==n&&(n=i,this.cb.onSwapVehicle(i))});let i=e=>{t!==null&&e.pointerId===t&&(t=null,n=null)};e.addEventListener(`pointerup`,i),e.addEventListener(`pointercancel`,i)}this.el.lanes.forEach(e=>{e&&e.addEventListener(`pointerdown`,t=>{t.stopPropagation();let n=e.dataset.optimalVeh;n&&this.cb.onSwapVehicle&&this.cb.onSwapVehicle(n)})});let t=this.el.quickSwap;if(t){let e=null,n=0,r=!1;t.addEventListener(`pointerdown`,t=>{t.stopPropagation(),e=t.pointerId,n=t.clientX,r=!1}),t.addEventListener(`pointermove`,t=>{if(e===null||t.pointerId!==e||r)return;let i=t.clientX-n;if(Math.abs(i)>=24){r=!0;let e=nd[(nd.indexOf(this._lastVehicle||`board`)+(i>0?1:-1)+nd.length)%nd.length];this.cb.onSwapVehicle&&this.cb.onSwapVehicle(e)}}),t.addEventListener(`pointerup`,t=>{e!==null&&t.pointerId===e&&(e=null,r||this.cb.onSmartSwap&&this.cb.onSmartSwap())}),t.addEventListener(`pointercancel`,()=>{e=null})}let n=this.el.jumpBtn;n.addEventListener(`pointerdown`,e=>{e.stopPropagation(),this.cb.onJumpHold&&this.cb.onJumpHold(!0)});let r=()=>{this.cb.onJumpHold&&this.cb.onJumpHold(!1)};n.addEventListener(`pointerup`,r),n.addEventListener(`pointerleave`,r),n.addEventListener(`pointercancel`,r);let i=this.el.boostWrap;i.addEventListener(`pointerdown`,e=>{e.stopPropagation(),this.cb.onBoostHold(!0)});let a=()=>this.cb.onBoostHold(!1);i.addEventListener(`pointerup`,a),i.addEventListener(`pointerleave`,a),i.addEventListener(`pointercancel`,a)}setMuted(e){this.el.btnMute.innerHTML=e?ip:rp}setBestScore(e){this.el.bestPill.textContent=`BEST: ${Math.round(e).toLocaleString()} PTS`}setSelectedMode(e){this.selectedMode=e||`mass32`,this.layer.querySelectorAll(`.apx-mode-btn`).forEach(e=>{e.classList.toggle(`selected`,e.dataset.mode===this.selectedMode)})}setPlayerName(e){this.el.nameInput&&(this.el.nameInput.value=String(e||``).toUpperCase().replace(/[^A-Z0-9_-]/g,``).slice(0,15))}setMultiplayerStatus(e){this.el.mpChip&&this.el.mpText&&(!e||e.hidden?this.el.mpChip.classList.add(`hidden`):(this.el.mpChip.classList.remove(`hidden`,`connected`,`warn`),e.status===`connected`?(this.el.mpChip.classList.add(`connected`),this.el.mpText.textContent=`${e.roomId} · ${e.humans}/${e.maxHumans} LIVE · COPY LINK`):e.status===`connecting`?this.el.mpText.textContent=`JOINING LIVE LOBBY…`:e.status===`copied`?(this.el.mpChip.classList.add(`connected`),this.el.mpText.textContent=`✓ INVITE LINK COPIED!`):(this.el.mpChip.classList.add(`warn`),this.el.mpText.textContent=`WAKING SERVER · BOT PACK READY`)))}updateLiveBoard(e,t,n){if(!this.el.liveBoard||!this.el.emoteDock)return;let r=!!(n&&e&&e.status===`connected`);if(this.el.emoteDock.classList.toggle(`hidden`,!r),!r||!e.topScores||e.topScores.length===0){this.el.liveBoard.classList.add(`hidden`);return}this.el.liveBoard.classList.remove(`hidden`);let i=t&&t.getZoneInfo?t.getZoneInfo().zone:null,a=i&&e.zoneKings?e.zoneKings[i.id]:null;this.el.lbZone&&(this.el.lbZone.textContent=a?`★ ${a.name}`:``);let o=e.topScores.slice(0,3).map((e,t)=>`<div class="${e.isSelf?`apx-lb-row self`:`apx-lb-row`}"><span>${t===0&&e.score>=1e3?`👑 `:`${t+1}. `}${e.name}</span><b>${cp(e.score)}</b></div>`).join(``);this._lastLbHtml!==o&&(this._lastLbHtml=o,this.el.lbRows.innerHTML=o),this.el.lbNemesis&&(e.nemesisName?(this.el.lbNemesis.classList.remove(`hidden`),this.el.lbNemesis.textContent=`⚔ NEMESIS: ${e.nemesisName}`):this.el.lbNemesis.classList.add(`hidden`))}setProgression(e){this.progression=e||null,e&&(this.bestDist=Number(e.bestDist)||0,e.bestScore>0&&this.setBestScore(e.bestScore),this._renderTitleProgression())}_renderTitleProgression(){let e=this.progression;if(!e)return;let t=e.getRankInfo();if(this.el.titleRank.classList.remove(`hidden`),this.el.rankBadge.textContent=`R${t.rankNum}`,this.el.rankTitle.textContent=t.title,this.el.rankXp.textContent=t.isMax?`${t.xp.toLocaleString()} XP · MAX`:`${t.xp.toLocaleString()} / ${t.nextXp.toLocaleString()} XP`,this.el.rankBar.style.width=`${Math.round(t.progress*100)}%`,typeof e.getLiveriesWithStatus==`function`){let t=e.getLiveriesWithStatus();this.el.liveryWrap.classList.remove(`hidden`),this.el.liveryRow.innerHTML=t.map(e=>{let t=e.unlocked?``:` locked`,n=e.selected?` selected`:``,r=e.unlocked?e.name:`${e.name} (Unlocks at Rank ${e.unlockRank})`,i=e.jacket||e.jacketHex||`#ef3b24`,a=e.accent||e.accentHex||`#ffffff`;return`
            <button
              class="apx-livery-btn${t}${n}"
              data-livery="${e.id}"
              title="${r}"
              style="--liv-a:${i};--liv-b:${a}"
            >
              <span class="apx-liv-swatch"></span>
              ${e.unlocked?``:`<span class="apx-liv-lock">${sp}<em>R${e.unlockRank}</em></span>`}
            </button>
          `}).join(``),this.el.liveryRow.querySelectorAll(`.apx-livery-btn`).forEach(t=>{t.addEventListener(`click`,()=>{let n=t.dataset.livery;if(t.classList.contains(`locked`)){t.classList.remove(`shake`),t.offsetWidth,t.classList.add(`shake`);return}let r=e.selectLivery(n);r&&(this._renderTitleProgression(),this.cb.onSelectLivery&&this.cb.onSelectLivery(r))})})}let n=typeof e.getActiveMissions==`function`?e.getActiveMissions():e.activeMissions||[];n.length>0&&(this.el.missionsStrip.classList.remove(`hidden`),this.el.missionsList.innerHTML=n.slice(0,3).map(e=>`
            <div class="apx-ms-chip" title="${e.label}">
              <span class="apx-ms-dot"></span>
              <span class="apx-ms-txt">${e.short||e.label}</span>
              <span class="apx-ms-xp">+${e.xpReward}</span>
            </div>
          `).join(``))}flashLiveCallComplete(e=`LIVE CALL COMPLETE!`,t=0){this._liveCallFlashT=1.9,this._liveCallFlashText=String(e||`LIVE CALL COMPLETE!`).toUpperCase(),this._liveCallFlashReward=t>0?`+${cp(t)}`:`DONE!`}_clearTrickFeed(){this.trickFeedItems=[],this._recentFeedNames=[],this._prevComboPts=0,this._prevComboMult=1,this._prevLastTrick=``,this._prevTricksLanded=0,this._lastRadarFork=null,this._liveCallFlashT=0,this._lastCompletedCallId=null,this.el.trickFeed&&(this.el.trickFeed.innerHTML=``),this.el.liveCall&&(this.el.liveCall.classList.add(`hidden`),this.el.liveCall.classList.remove(`done`))}pushTrickFeed(e,t,n=!1,r=!1){if(!this.el.trickFeed||!e)return;let i=document.createElement(`div`);if(i.className=`apx-trick-pill${r?` uber`:``}`,r){let e=document.createElement(`span`);e.className=`apx-tp-badge uber`,e.textContent=`ÜBER!`,i.appendChild(e)}else if(n){let e=document.createElement(`span`);e.className=`apx-tp-badge fresh`,e.textContent=`FRESH!`,i.appendChild(e)}let a=document.createElement(`span`);if(a.className=`apx-tp-name`,a.textContent=String(e).toUpperCase(),i.appendChild(a),t>0){let e=document.createElement(`span`);e.className=`apx-tp-pts`,e.textContent=`+${Math.round(t).toLocaleString()}`,i.appendChild(e)}for(this.el.trickFeed.appendChild(i),this.trickFeedItems.push({el:i,ttl:r?2.8:2,fading:!1});this.trickFeedItems.length>2;){let e=this.trickFeedItems.shift();e&&e.el&&e.el.parentNode&&e.el.parentNode.removeChild(e.el)}}_tickTrickFeed(e){for(let t=this.trickFeedItems.length-1;t>=0;t--){let n=this.trickFeedItems[t];n.ttl-=e,n.ttl<=.45&&!n.fading&&(n.fading=!0,n.el.classList.add(`fade-out`)),n.ttl<=0&&(n.el.parentNode&&n.el.parentNode.removeChild(n.el),this.trickFeedItems.splice(t,1))}}setState(e,t=null,n=!1,r=null){if(this.el.title.classList.toggle(`hidden`,e!==`title`),this.el.hud.classList.toggle(`hidden`,e!==`play`),this.el.pause.classList.toggle(`hidden`,e!==`pause`),this.el.results.classList.toggle(`hidden`,e!==`results`),(e===`results`||e===`title`)&&(this.toastTimer=0,this.biomeBannerTimer=0,this.el.toast&&(this.el.toast.classList.add(`hidden`),this.el.toast.classList.remove(`pop`,`big`),this.el.toast.textContent=``),this.el.biomeBanner&&(this.el.biomeBanner.classList.add(`hidden`),this.el.biomeBanner.classList.remove(`show`,`fade-out`))),(e===`play`||e===`title`||e===`results`)&&this._clearTrickFeed(),e===`title`&&this.progression&&(this.bestDist=Number(this.progression.bestDist)||0,this._renderTitleProgression()),e===`results`&&t){let e=t.massDrop?` · ${up(t.racePos)} / ${t.totalRiders}`:``;this.layer.querySelector(`#apx-res-medal`).textContent=`${t.medal} RUN${e}`,this.layer.querySelector(`#apx-res-score`).textContent=t.score.toLocaleString(),this.layer.querySelector(`#apx-res-newbest`).classList.toggle(`hidden`,!n),this.layer.querySelector(`#apx-res-dist`).textContent=`${t.distance.toLocaleString()} m`,this.layer.querySelector(`#apx-res-combo`).textContent=t.bestCombo.toLocaleString(),this.layer.querySelector(`#apx-res-trick`).textContent=t.bestTrickName,this.layer.querySelector(`#apx-res-swaps`).textContent=String(t.perfectSwaps),this.layer.querySelector(`#apx-res-rings`).textContent=String(t.ringsPassed),this.layer.querySelector(`#apx-res-crates`).textContent=String(t.cratesSmashed);let i=t.rivalsOvertaken??t.overtakes??0,a=t.liveCallsCompleted??t.liveCalls??0,o=this.layer.querySelector(`#apx-res-overtakes`),s=this.layer.querySelector(`#apx-res-calls`);if(o&&(o.textContent=String(i)),s&&(s.textContent=String(a)),r)this._renderResultsProgression(r,t);else if(this.progression){let e=this.progression.getRankInfo(),n=typeof this.progression.evaluateActiveMissions==`function`?this.progression.evaluateActiveMissions(t):[];this._renderResultsProgression({xpGained:0,prevRank:e,newRank:e,rankedUp:!1,completedMissions:[],missionProgress:n,newlyUnlockedLiveries:[]},t)}else this.el.resProg.classList.add(`hidden`),this.el.resMissions.classList.add(`hidden`)}}_renderResultsProgression(e,t=null){let n=e.newRank,r=e.prevRank||n;if(!n){this.el.resProg.classList.add(`hidden`),this.el.resMissions.classList.add(`hidden`);return}this.el.resProg.classList.remove(`hidden`),this.el.resRankBadge.textContent=`R${n.rankNum}`,this.el.resRankTitle.textContent=n.title,this.el.resRankup.classList.toggle(`hidden`,!e.rankedUp),this.el.resProg.classList.toggle(`ranked-up`,!!e.rankedUp),this.el.resXpGain.textContent=e.xpGained>0?`+${Math.round(e.xpGained).toLocaleString()} XP`:`RANK PROGRESS`,this.el.resXpText.textContent=n.isMax?`${n.xp.toLocaleString()} XP · MAX RANK`:`${n.xp.toLocaleString()} / ${n.nextXp.toLocaleString()} XP`;let i=Array.isArray(e.newlyUnlockedLiveries)?e.newlyUnlockedLiveries:[];i.length>0?(this.el.resUnlock.textContent=`★ UNLOCKED SUIT: ${i.map(e=>e.name).join(`, `)}`,this.el.resUnlock.classList.remove(`hidden`)):this.el.resUnlock.classList.add(`hidden`);let a=e.rankedUp?0:Math.round((r.progress||0)*100),o=Math.round((n.progress||0)*100);this.el.resXpBar.style.transition=`none`,this.el.resXpBar.style.width=`${a}%`,requestAnimationFrame(()=>{requestAnimationFrame(()=>{this.el.resXpBar.style.transition=`width 0.85s cubic-bezier(0.22, 1, 0.36, 1)`,this.el.resXpBar.style.width=`${o}%`})});let s=Array.isArray(e.missionProgress)&&e.missionProgress.length>0?e.missionProgress:null;if(!s&&this.progression&&typeof this.progression.evaluateActiveMissions==`function`){let n=Array.isArray(e.completedMissions)?e.completedMissions.map(e=>({...e,current:e.target,progress:1,completed:!0})):[],r=this.progression.evaluateActiveMissions(t||{}).filter(e=>!n.some(t=>t.id===e.id));s=[...n,...r].slice(0,3)}else!s&&Array.isArray(e.completedMissions)&&e.completedMissions.length>0&&(s=e.completedMissions.map(e=>({...e,current:e.target,progress:1,completed:!0})));s&&s.length>0?(this.el.resMissions.classList.remove(`hidden`),this.el.resMissions.innerHTML=s.slice(0,3).map(e=>{let t=!!e.completed,n=t?100:Math.round(Math.max(0,Math.min(1,Number(e.progress)||0))*100),r=!t&&n>=50?` near`:``,i=t?`+${e.xpReward} XP!`:lp(e);return`
            <div class="apx-rm-item${t?` done`:` ongoing`}${r}">
              <div class="apx-rm-row">
                <span class="apx-rm-check">${t?`✓`:`◎`}</span>
                <span class="apx-rm-label">${e.label}</span>
                <span class="apx-rm-xp">${i}</span>
              </div>
              <div class="apx-rm-track"><div class="apx-rm-bar" style="width:${n}%"></div></div>
            </div>
          `}).join(``)):(this.el.resMissions.classList.add(`hidden`),this.el.resMissions.innerHTML=``)}showToast(e,t=`#ffb800`,n=!1){n&&(this.el.toast.textContent=e,this.el.toast.style.setProperty(`--toast-col`,t),this.el.toast.classList.remove(`hidden`,`pop`,`big`),this.el.toast.offsetWidth,this.el.toast.classList.add(`pop`,`big`),this.toastTimer=1.5)}showBiomeBanner(e,t,n=null){let r=td[t];this.el.bbTitle.textContent=e,this.el.bbSub.textContent=n||`OPTIMAL RIDE: ${r?r.name:`ANY`} [Q]`,this.el.biomeBanner.classList.remove(`hidden`,`show`,`fade-out`),this.el.biomeBanner.offsetWidth,this.el.biomeBanner.classList.add(`show`),this.biomeBannerTimer=1.6}update(e,t){this.toastTimer>0&&(this.toastTimer-=t,this.toastTimer<=0&&this.el.toast.classList.add(`hidden`));let n=e.course.getUpcomingFork(e.s),r=!!(n&&n.dist>-4&&n.dist<110);this.biomeBannerTimer>0&&(this.biomeBannerTimer-=t,this.biomeBannerTimer<=0||this.toastTimer>0||r?(this.biomeBannerTimer=0,this.el.biomeBanner.classList.add(`hidden`),this.el.biomeBanner.classList.remove(`fade-out`)):this.biomeBannerTimer<=.4&&this.el.biomeBanner.classList.add(`fade-out`)),this.el.liveHint&&this.el.liveHint.classList.toggle(`hidden`,e.time>3.2||r),this._tickTrickFeed(t);let i=e.comboTricks.length>0?e.comboTricks[e.comboTricks.length-1]:``,a=Math.round(e.comboPts-this._prevComboPts),o=e.tricksLanded>this._prevTricksLanded;if(e.comboPts>0&&i&&a>=180&&(i!==this._prevLastTrick||o)){let e=i.toUpperCase(),t=e.includes(`ÜBER`)||e.includes(`SUPERMAN`)||e.includes(`HELI-CORK`)||e.includes(`SEAT-GRAB`)||e.includes(`JET BARREL`),n=!this._recentFeedNames.includes(e);this._recentFeedNames.push(e),this._recentFeedNames.length>4&&this._recentFeedNames.shift(),this.pushTrickFeed(i,a,n,t)}if(this._prevComboPts=e.comboPts,this._prevLastTrick=i,this._prevTricksLanded=e.tricksLanded,this.el.score.textContent=Math.round(e.score).toLocaleString(),this.el.racePos){if(e.massDrop){this.el.racePos.classList.remove(`hidden`);let t=e.racePos||e.totalRiders,n=e.totalRiders||32;this.el.racePos.textContent=`${up(t)} / ${n}`,this.el.racePos.classList.toggle(`podium`,t<=3),this.el.racePos.classList.toggle(`leader`,t===1)}else this.el.racePos.classList.add(`hidden`)}this.el.dist.textContent=`${Math.floor(e.s).toLocaleString()} m`;let s=this.progression?Number(this.progression.bestDist)||0:this.bestDist;if(this.el.pbPace){let t=Math.ceil(s-e.s);s>0&&t<=250&&t>-150?(this.el.pbPace.classList.remove(`hidden`),t<=0?(this.el.pbPace.textContent=`★ NEW RECORD!`,this.el.pbPace.classList.add(`record`)):(this.el.pbPace.textContent=`${Math.max(1,t).toLocaleString()}m TO PB`,this.el.pbPace.classList.remove(`record`))):this.el.pbPace.classList.add(`hidden`)}this.el.shards.textContent=`REPAIR ${e.repairShards}/${Y.shardsForShield}`,this.el.shards.classList.toggle(`hidden`,e.shields>=3&&e.repairShards===0);let c=this.el.shields.children;for(let t=0;t<c.length;t++)c[t].classList.toggle(`on`,t<e.shields);this._liveCallFlashT>0&&(this._liveCallFlashT=Math.max(0,this._liveCallFlashT-t));let l=e.liveCall||e.activeLiveCall||null;if(l&&(l.completed||l.done)){let e=l.id||l.title||l.label||`done`;this._lastCompletedCallId!==e&&(this._lastCompletedCallId=e,this.flashLiveCallComplete(l.title||l.label||`LIVE CALL`,l.reward||l.bonus||0))}if(this.el.liveCall){if(this._liveCallFlashT>0)this.el.liveCall.classList.remove(`hidden`),this.el.liveCall.classList.add(`done`),this.el.lcBadge.textContent=`✓ DONE`,this.el.lcText.textContent=this._liveCallFlashText,this.el.lcReward.textContent=this._liveCallFlashReward;else if(l&&!l.completed&&!l.done){this.el.liveCall.classList.remove(`hidden`,`done`);let e=String(l.title||l.label||l.text||`LIVE CHALLENGE`).toUpperCase(),t=l.progress??l.current,n=l.target??l.goal,r=typeof t==`number`&&typeof n==`number`&&n>0?` (${Math.min(Math.floor(t),n)}/${n})`:``,i=l.reward??l.bonus??0;this.el.lcBadge.textContent=`CALL`,this.el.lcText.textContent=`${e}${r}`,this.el.lcReward.textContent=i>0?`+${cp(i)}`:``}else this.el.liveCall.classList.add(`hidden`),this.el.liveCall.classList.remove(`done`)}let u=e.getBiomeInfo();if(this.el.biomeName.textContent=u.biome.name,this.el.tierTag.textContent=`TIER ${u.tier}`,this.el.biomeBar.style.width=`${Math.min(100,u.localS/ed.biomeLength*100)}%`,r){this.el.radar.classList.remove(`hidden`),this.el.radarDist.textContent=n.dist>0?`${Math.round(n.dist)}m`:`NOW!`,this.el.radar.classList.toggle(`imminent`,n.dist<=38);let t=1,r=1/0;for(let n=0;n<3;n++){let i=Math.abs(e.u-ed.laneX[n]);i<r&&(r=i,t=n)}let i=this._lastRadarFork!==n.fork;i&&(this._lastRadarFork=n.fork);for(let e=0;e<3;e++){let r=n.fork.lanes[e],a=this.el.lanes[e];if(a.classList.toggle(`aligned`,e===t),i){a.style.setProperty(`--lane-col`,r.color),a.dataset.optimalVeh=r.optimal||``;let e=td[r.optimal];a.innerHTML=`
            <div class="apx-rl-glow"></div>
            <div class="apx-rl-top">${np[r.type]} <span>${r.short}</span></div>
            <div class="apx-rl-sub">${r.tag}</div>
            <div class="apx-rl-veh">${e?e.short:``}</div>
          `}}}else this.el.radar.classList.add(`hidden`),this._lastRadarFork=null;let d=!!e.manualing;if(e.comboPts>0||d){if(this.el.combo.classList.remove(`hidden`),this.el.combo.classList.toggle(`manualing`,d),this.el.manualTag&&(this.el.manualTag.classList.toggle(`hidden`,!d),d)){let t=e.vehicle===`bike`?`WHEELIE`:e.vehicle===`ski`?`TAIL PRESS`:`NOSE BUTTER`;this.el.manualTag.textContent=String(e.manualName||t).toUpperCase()}this.el.comboPts.textContent=Math.round(e.comboPts).toLocaleString(),this.el.comboMult.textContent=`×${e.comboMult}`,e.comboMult>this._prevComboMult&&(this.el.comboMult.classList.remove(`bump`),this.el.comboMult.offsetWidth,this.el.comboMult.classList.add(`bump`)),this._prevComboMult=e.comboMult;let t=e.mode===`air`&&e.grabObj?`${e.grabObj.name}${e.grabT>.45?` (TWEAKED!)`:``}`:e.proximityActive?`PROXIMITY SKIM!`:d?`${this.el.manualTag?this.el.manualTag.textContent:`MANUAL`} CHAIN`:e.comboTricks[e.comboTricks.length-1]||`FLOW CHAIN`;this.el.comboTrick.textContent=t,this.el.comboBar.style.width=`${Math.max(0,Math.min(100,e.comboClock/Y.comboWindow*100))}%`}else this.el.combo.classList.add(`hidden`),this.el.combo.classList.remove(`manualing`),this.el.manualTag&&this.el.manualTag.classList.add(`hidden`),this._prevComboMult=1;let f=Math.round(e.apex*12),p=e.apex>=.99,m=e.apexActiveT>0;this.el.apexMeter.classList.toggle(`ready`,p&&!m),this.el.apexMeter.classList.toggle(`active`,m),this.el.apexLabel.textContent=m?`2× PTS`:p?`2× READY`:`APEX`;for(let e of this.el.apexRungs){let t=Number(e.dataset.idx);e.classList.toggle(`lit`,t<f||m)}this._lastVehicle=e.vehicle;let h=e.recommendedVehicle,g=h&&h!==e.vehicle;if(this.el.swapHint.classList.toggle(`hidden`,!g),g){let t=td[h],n=(e.recommendedReason||``).toUpperCase(),r={"MEGA KICKER":`BIG AIR`,"FLOW RAIL":`RAIL`,"SKY RINGS":`RINGS`,"SMASH LANE":`SMASH`,"STAR WALL":`PIPE`,"BLUEBIRD SNOWPARK":`SNOW`,"RED ROCK CANYON":`CANYON`,"GLACIER SKY-CHASM":`CHASM`,"SUNSET SUMMIT STADIUM":`SUNSET`}[n]||n;this.el.swapText.textContent=`SWAP → ${t.short}${r?` · ${r}`:``}`,this.el.swapHint.style.setProperty(`--swap-col`,t.color)}if(this.el.quickSwap){let t=g?h:nd[(nd.indexOf(e.vehicle)+1)%nd.length],n=td[t]||td.board;this.el.quickSwap.classList.toggle(`urgent`,!!g),this.el.quickSwap.style.setProperty(`--qs-col`,n.color),this._lastQsTarget!==t&&(this._lastQsTarget=t,this.el.qsIco.innerHTML=ep[t]||``),this.el.qsLbl.textContent=g?n.short:`⇄ ${n.short}`}if(this.el.vehPassive){let t=null;if(typeof e.getVehiclePassiveHud==`function`)t=e.getVehiclePassiveHud();else{let n=td[e.vehicle]||td.board;if(e.vehicle===`ski`){let r=Math.max(0,Math.min(3,Math.floor(e.carveFlow||0)));t={label:`CARVE FLOW ${r}/3`,progress:r/3,color:n.color,active:r>0}}else if(e.vehicle===`bike`){let r=Math.max(0,Math.floor(e.smashRampage||e.cratesSmashed||0));t={label:r>0?`SMASH RAMPAGE ×${r}`:`SMASH RAMPAGE`,progress:Math.min(1,r/4),color:n.color,active:r>0}}else if(e.vehicle===`wing`){let r=Math.max(0,Math.min(1,Number(e.diveFlareCharge??e.diveEnergy??0)));t={label:`DIVE FLARE ${Math.round(r*100)}%`,progress:r,color:n.color,active:r>.05||e.mode===`air`}}else{let r=!!e.manualing,i=Math.max(0,Math.min(3,Math.floor(e.carveFlow||0)));t=r?{label:String(e.manualName||`NOSE BUTTER`).toUpperCase(),progress:1,color:`#00e5ff`,active:!0}:{label:`CARVE FLOW ${i}/3`,progress:i/3,color:n.color,active:i>0}}}if(t&&t.hidden!==!0&&(t.label||t.name||t.title)){let n=td[e.vehicle]||td.board,r=String(t.label||t.name||t.title).toUpperCase(),i=t.value??t.valueText??t.sub??t.tag??``,a=Number(t.progress??t.fill??t.ratio??t.pct??0);Number.isFinite(a)||(a=0),a>1&&(a/=100),a=Math.max(0,Math.min(1,a));let o=t.color||t.accent||n.color||`#00e5ff`,s=!!(t.active||t.hot||t.charged||t.ready||a>=.99),c=s||a>.02;this.el.vehPassive.classList.toggle(`hidden`,!c),this.el.vehPassive.classList.toggle(`hot`,s),this.el.vehPassive.style.setProperty(`--vp-col`,o),this.el.vpLabel.textContent=r,i?(this.el.vpVal.textContent=String(i).toUpperCase(),this.el.vpVal.classList.remove(`hidden`)):(this.el.vpVal.textContent=``,this.el.vpVal.classList.add(`hidden`)),this.el.vpBar.style.width=`${Math.round(a*100)}%`}else this.el.vehPassive.classList.add(`hidden`)}for(let t of this.el.vehBtns){let n=t.dataset.veh;t.classList.toggle(`active`,n===e.vehicle),t.classList.toggle(`recommended`,g&&n===h)}let _=Math.round(e.speed*2.75);this.el.speed.textContent=String(_),this.el.speed.classList.toggle(`overdrive`,e.boosting||m||_>=160),this.el.boostBar.style.width=`${Math.round(e.boost*100)}%`,this.el.boostWrap.classList.toggle(`boosting`,e.boosting||m);let v=Math.max(0,Math.min(1,(e.speed-45)/38))+(m?.35:0);this.el.speedVignette.style.opacity=String(Math.min(.85,v*.65)),this.el.speedVignette.classList.toggle(`apex`,m)}},fp=`apexdrop.prog.v1`,pp=[{id:`alpine`,name:`ALPINE RED`,jacket:`#ef3b24`,accent:`#ffffff`,jacketHex:`#ef3b24`,accentHex:`#ffffff`,unlockRank:1},{id:`cyber`,name:`CYBER CYAN`,jacket:`#00c8ff`,accent:`#0f172a`,jacketHex:`#00c8ff`,accentHex:`#0f172a`,unlockRank:2},{id:`solar`,name:`SOLAR GOLD`,jacket:`#ffaa00`,accent:`#1a1105`,jacketHex:`#ffaa00`,accentHex:`#1a1105`,unlockRank:4},{id:`phantom`,name:`PHANTOM CARBON`,jacket:`#1e293b`,accent:`#10e88a`,jacketHex:`#1e293b`,accentHex:`#10e88a`,unlockRank:6}],mp=[{rankNum:1,title:`ROOKIE`,minXp:0},{rankNum:2,title:`CARVER`,minXp:650},{rankNum:3,title:`FREESTYLER`,minXp:1600},{rankNum:4,title:`SHREDDER`,minXp:3e3},{rankNum:5,title:`PRO`,minXp:4800},{rankNum:6,title:`ALL-STAR`,minXp:7e3},{rankNum:7,title:`CHAMPION`,minXp:9600},{rankNum:8,title:`ICON`,minXp:12400},{rankNum:9,title:`MYTHIC`,minXp:15200},{rankNum:10,title:`APEX LEGEND`,minXp:18e3}],hp=[{id:`score_25k`,type:`score`,tier:1,target:25e3,label:`Score 25,000+ in one run`,short:`SCORE 25K+`,xpReward:350},{id:`swaps_2`,type:`swaps`,tier:1,target:2,label:`Nail 2 Perfect Swaps`,short:`2 PERFECT SWAPS`,xpReward:400},{id:`combo_5`,type:`comboMult`,tier:1,target:5,label:`Reach 5× Combo`,short:`5× COMBO`,xpReward:350},{id:`overtake_2`,type:`overtakes`,tier:1,target:2,label:`Overtake 2 Rivals`,short:`OVERTAKE 2 RIVALS`,xpReward:400},{id:`call_1`,type:`liveCalls`,tier:1,target:1,label:`Complete 1 Live Call`,short:`1 LIVE CALL`,xpReward:450},{id:`crates_4`,type:`crates`,tier:1,target:4,label:`Smash 4 Crates`,short:`SMASH 4 CRATES`,xpReward:350},{id:`rings_3`,type:`rings`,tier:1,target:3,label:`Thread 3 Sky Rings`,short:`3 SKY RINGS`,xpReward:350},{id:`dist_900`,type:`distance`,tier:1,target:900,label:`Ride 900m in one run`,short:`RIDE 900m`,xpReward:350},{id:`score_45k`,type:`score`,tier:2,target:45e3,label:`Score 45,000+ in one run`,short:`SCORE 45K+`,xpReward:500},{id:`swaps_4`,type:`swaps`,tier:2,target:4,label:`Nail 4 Perfect Swaps`,short:`4 PERFECT SWAPS`,xpReward:550},{id:`combo_8`,type:`comboMult`,tier:2,target:8,label:`Reach 8× Combo`,short:`8× COMBO`,xpReward:550},{id:`overtake_3`,type:`overtakes`,tier:2,target:3,label:`Overtake 3 Rivals`,short:`OVERTAKE 3 RIVALS`,xpReward:550},{id:`call_2`,type:`liveCalls`,tier:2,target:2,label:`Complete 2 Live Calls`,short:`2 LIVE CALLS`,xpReward:650},{id:`crates_7`,type:`crates`,tier:2,target:7,label:`Smash 7 Crates`,short:`SMASH 7 CRATES`,xpReward:500},{id:`rings_6`,type:`rings`,tier:2,target:6,label:`Thread 6 Sky Rings`,short:`6 SKY RINGS`,xpReward:550},{id:`dist_1400`,type:`distance`,tier:2,target:1400,label:`Ride 1,400m in one run`,short:`RIDE 1,400m`,xpReward:550},{id:`score_90k`,type:`score`,tier:3,target:9e4,label:`Score 90,000+ in one run`,short:`SCORE 90K+`,xpReward:800},{id:`combo_12`,type:`comboMult`,tier:3,target:12,label:`Reach 12× Combo`,short:`12× COMBO`,xpReward:800},{id:`overtake_6`,type:`overtakes`,tier:3,target:6,label:`Overtake 6 Rivals`,short:`OVERTAKE 6 RIVALS`,xpReward:800},{id:`dist_2200`,type:`distance`,tier:3,target:2200,label:`Ride 2,200m in one run`,short:`RIDE 2,200m`,xpReward:800},{id:`tricks_14`,type:`tricks`,tier:3,target:14,label:`Land 14 Tricks in one run`,short:`LAND 14 TRICKS`,xpReward:750}];function gp(){try{if(typeof localStorage<`u`)return localStorage}catch{}return null}function _p(e,t){let n=Number(t.score)||0,r=Number(t.distance)||0,i=Number(t.perfectSwaps)||0,a=Number(t.cratesSmashed)||0,o=Number(t.ringsPassed)||0,s=Number(t.tricksLanded)||0,c=Number(t.rivalsOvertaken??t.overtakes??0)||0,l=Number(t.liveCallsCompleted??t.liveCalls??0)||0,u=Number(t.bestCombo)||0,d=Number(t.maxComboMult??t.maxMult??0)||(u>=3e4?12:u>=16e3?8:u>=7e3?5:u>0?2:1);switch(e.type){case`score`:return n;case`distance`:return r;case`swaps`:return i;case`crates`:return a;case`rings`:return o;case`tricks`:return s;case`overtakes`:return c;case`liveCalls`:return l;case`comboMult`:return d;default:return 0}}var vp=class{constructor(e=fp){this.storageKey=e,this.xp=0,this.bestScore=0,this.bestDist=0,this.runsPlayed=0,this.selectedLivery=pp[0].id,this.activeMissions=[],this.completedIds=[],this.load(),this._ensureThreeMissions()}load(){let e=gp();if(e)try{let t=e.getItem(this.storageKey);if(!t)return;let n=JSON.parse(t);if(!n||typeof n!=`object`)return;if(this.xp=Math.max(0,Number(n.xp)||0),this.bestScore=Math.max(0,Number(n.bestScore)||0),this.bestDist=Math.max(0,Number(n.bestDist)||0),this.runsPlayed=Math.max(0,Number(n.runsPlayed)||0),Array.isArray(n.completedIds)&&(this.completedIds=n.completedIds.filter(e=>typeof e==`string`)),Array.isArray(n.activeMissions)){let e=new Map(hp.map(e=>[e.id,e]));this.activeMissions=n.activeMissions.map(t=>e.get(typeof t==`string`?t:t?.id)).filter(Boolean).slice(0,3)}this.selectedLivery=typeof n.selectedLivery==`string`&&this.isLiveryUnlocked(n.selectedLivery)?n.selectedLivery:pp[0].id}catch{}}save(){let e=gp();if(e)try{let t={xp:Math.round(this.xp),bestScore:Math.round(this.bestScore),bestDist:Math.round(this.bestDist),runsPlayed:this.runsPlayed,selectedLivery:this.selectedLivery,activeMissions:this.activeMissions.map(e=>e.id),completedIds:this.completedIds.slice(-30)};e.setItem(this.storageKey,JSON.stringify(t))}catch{}}getRankInfo(e=this.xp){let t=Math.max(0,Math.round(Number(e)||0)),n=0;for(let e=mp.length-1;e>=0;e--)if(t>=mp[e].minXp){n=e;break}let r=mp[n],i=mp[n+1]||null,a=!i,o=i?i.minXp:r.minXp,s=a?1:Math.max(0,Math.min(1,(t-r.minXp)/Math.max(1,i.minXp-r.minXp)));return{rankNum:r.rankNum,title:r.title,xp:t,minXp:r.minXp,nextXp:o,progress:s,isMax:a}}isLiveryUnlocked(e){let t=pp.find(t=>t.id===e);return t?this.getRankInfo().rankNum>=t.unlockRank:!1}getSelectedLivery(){let e=pp.find(e=>e.id===this.selectedLivery);return e&&this.isLiveryUnlocked(e.id)?e:pp[0]}getLiveriesWithStatus(){let e=this.getRankInfo().rankNum,t=this.getSelectedLivery().id;return pp.map(n=>({...n,unlocked:e>=n.unlockRank,selected:n.id===t}))}selectLivery(e){return this.isLiveryUnlocked(e)?(this.selectedLivery=e,this.save(),this.getSelectedLivery()):null}getActiveMissions(){return this._ensureThreeMissions(),this.activeMissions.map(e=>({...e}))}_pickFreshMission(e,t,n=1){let r=hp.filter(n=>!e.has(n.id)&&!t.has(n.type)&&!this.completedIds.includes(n.id)),i=r.filter(e=>e.tier>=n);if(i.length>0)return i.sort((e,t)=>e.tier-t.tier),i[0];if(r.length>0)return r.sort((e,t)=>e.tier-t.tier),r[0];let a=hp.filter(n=>!e.has(n.id)&&!t.has(n.type));return a.length>0?a[Math.floor(Math.random()*a.length)]:hp.filter(t=>!e.has(t.id))[0]||hp[0]}_ensureThreeMissions(){let e=this.getRankInfo().rankNum>=6?2:1,t=new Set(this.activeMissions.map(e=>e.id)),n=new Set(this.activeMissions.map(e=>e.type));for(;this.activeMissions.length<3;){let r=this._pickFreshMission(t,n,e);this.activeMissions.push(r),t.add(r.id),n.add(r.type)}}evaluateActiveMissions(e={}){return this._ensureThreeMissions(),this.activeMissions.map(t=>{let n=Math.max(0,Number(_p(t,e))||0),r=Math.min(Math.floor(n),t.target),i=t.target>0?Math.max(0,Math.min(1,n/t.target)):0,a=n>=t.target;return{...t,current:r,progress:i,completed:a}})}recordRun(e={}){this._ensureThreeMissions();let t=Math.max(0,Math.round(Number(e.score)||0)),n=Math.max(0,Math.round(Number(e.distance)||0)),r=Math.max(0,Number(e.tricksLanded)||0),i=Math.max(0,Number(e.perfectSwaps)||0),a=Math.max(0,Number(e.ringsPassed)||0),o=Math.max(0,Number(e.cratesSmashed)||0),s=Math.max(0,Number(e.rivalsOvertaken??e.overtakes??0)||0),c=Math.max(0,Number(e.liveCallsCompleted??e.liveCalls??0)||0),l=Math.max(60,Math.round(t*.0085+n*.14+r*22+i*75+a*35+o*20+s*65+c*180)),u=[],d=[],f=[];for(let t of this.activeMissions){let n=Math.max(0,Number(_p(t,e))||0),r=Math.min(Math.floor(n),t.target),i=t.target>0?Math.max(0,Math.min(1,n/t.target)):0,a=n>=t.target,o={...t,current:r,progress:i,completed:a};f.push(o),a?(u.push(o),this.completedIds.includes(t.id)||this.completedIds.push(t.id)):d.push(t)}f.sort((e,t)=>Number(t.completed)-Number(e.completed)||t.progress-e.progress);let p=u.reduce((e,t)=>e+t.xpReward,0),m=l+p,h=this.getRankInfo(this.xp);this.xp+=m;let g=this.getRankInfo(this.xp),_=g.rankNum>h.rankNum,v=pp.filter(e=>e.unlockRank>h.rankNum&&e.unlockRank<=g.rankNum),y=new Set([...d.map(e=>e.id),...u.map(e=>e.id)]),b=new Set(d.map(e=>e.type)),x=g.rankNum>=5?2:1;for(this.activeMissions=[...d];this.activeMissions.length<3;){let e=this._pickFreshMission(y,b,x);this.activeMissions.push(e),y.add(e.id),b.add(e.type)}let S=t>this.bestScore;S&&(this.bestScore=t);let C=n>this.bestDist;return C&&(this.bestDist=n),this.runsPlayed+=1,this.save(),{xpGained:m,runXp:l,missionXp:p,prevRank:h,newRank:g,rankedUp:_,completedMissions:u,missionProgress:f,newlyUnlockedLiveries:v,isNewBestScore:S,isNewBestDist:C}}},yp=1/15,bp=`https://apex-drop-mp.onrender.com`;function xp(e){return!e||typeof e!=`string`?``:e.trim().replace(/\/+$/,``)}function Sp(){try{let e=new URLSearchParams(window.location.search).get(`server`);if(e)return xp(e)}catch{}try{let e=import.meta&&void 0;if(e)return xp(e)}catch{}return bp}function Cp(){try{return(new URLSearchParams(window.location.search).get(`room`)||``).toUpperCase().replace(/[^A-Z0-9_-]/g,``).slice(0,18)||``}catch{return``}}function wp(e){return String(e||``).toUpperCase().replace(/[^A-Z0-9_-]/g,``).slice(0,15)}var Tp=class{constructor(e={}){this.serverUrl=xp(e.serverUrl??Sp()),this.playerName=wp(e.playerName||``),this.status=`offline`,this.roomId=``,this.playerId=``,this.seed=null,this.humanCount=1,this.maxHumans=32,this.ws=null,this._sendAccum=0,this._lastEmoteMs=0,this.trickKingId=``,this.topScores=[],this.zoneKings={},this.nemesisId=``,this.nemesisName=``,this._prevPlayerS=0,this.remotePlayers=new Map,this.onWelcome=e.onWelcome||null,this.onStatusChange=e.onStatusChange||null,this.onZoneKing=e.onZoneKing||null,this.onEmote=e.onEmote||null,this.onNemesis=e.onNemesis||null,this.onRevenge=e.onRevenge||null,this.onShoved=e.onShoved||null}sendShove(e,t=1){if(!e||!this.ws||this.ws.readyState!==1)return!1;try{return this.ws.send(JSON.stringify({t:`shove`,targetId:String(e),dir:t>=0?1:-1})),!0}catch{return!1}}sendApexWave(e,t){if(!this.ws||this.ws.readyState!==1)return!1;try{return this.ws.send(JSON.stringify({t:`apexWave`,s:Math.round(e*10)/10,u:Math.round(t*10)/10})),!0}catch{return!1}}sendEmote(e){let t=String(e||``).slice(0,4),n=Date.now();if(!t||n-this._lastEmoteMs<1400)return!1;if(this._lastEmoteMs=n,this.ws&&this.ws.readyState===1)try{this.ws.send(JSON.stringify({t:`emote`,icon:t}))}catch{}return!0}setPlayerName(e){return this.playerName=wp(e),this.playerName}_setStatus(e){this.status=e,this.onStatusChange&&this.onStatusChange({status:this.status,roomId:this.roomId,humans:this.humanCount,maxHumans:this.maxHumans})}isConfigured(){return!!this.serverUrl}getShareUrl(){try{let e=new URL(window.location.href);return this.roomId&&e.searchParams.set(`room`,this.roomId),this.serverUrl&&this.serverUrl!==`https://apex-drop-mp.onrender.com`&&e.searchParams.set(`server`,this.serverUrl),e.toString()}catch{return``}}async connect(e=``){this.disconnect();let t=String(e||``).toUpperCase().replace(/[^A-Z0-9_-]/g,``).slice(0,18);if(!this.serverUrl)return this.roomId=t||`LOCAL`,this.humanCount=1,this._setStatus(`unconfigured`),{ok:!1,reason:`unconfigured`,roomId:this.roomId};this._setStatus(`connecting`);try{let e=t;if(!e){let t=await fetch(`${this.serverUrl}/api/matchmake`,{method:`POST`});if(!t.ok)throw Error(`Matchmake HTTP ${t.status}`);e=(await t.json()).roomId||`PUB-1`}let n=this.serverUrl.replace(/^http/i,`ws`),r=this.playerName?`?name=${encodeURIComponent(this.playerName)}`:``,i=`${n}/ws/room/${encodeURIComponent(e)}${r}`,a=new WebSocket(i);return this.ws=a,this.roomId=e,await new Promise(t=>{let n=!1,r=e=>{n||(n=!0,t(e))},i=setTimeout(()=>{n||(this._setStatus(`error`),r({ok:!1,reason:`timeout`,roomId:e}))},35e3);a.addEventListener(`message`,t=>{try{let n=JSON.parse(t.data);n.t===`welcome`?(clearTimeout(i),this.playerId=n.id,this.roomId=n.roomId||e,this.seed=Number(n.seed)||1337,this.humanCount=Number(n.humans)||1,this.maxHumans=Number(n.maxHumans)||32,n.zoneKings&&(this.zoneKings=n.zoneKings),this._startPing(),this._setStatus(`connected`),this.onWelcome&&this.onWelcome(n),r({ok:!0,roomId:this.roomId,seed:this.seed,humans:this.humanCount})):n.t===`snap`&&Array.isArray(n.p)?this.applySnapshot(n.p,n.humans,n):n.t===`zoneKing`?(n.zoneId&&(this.zoneKings[n.zoneId]={id:n.id,name:n.name,score:n.score}),this.onZoneKing&&this.onZoneKing(n)):n.t===`emote`?this.onEmote&&this.onEmote(n):n.t===`shoved`&&this.onShoved&&this.onShoved(n)}catch{}}),a.addEventListener(`close`,()=>{clearTimeout(i),this.ws===a&&(this._stopPing(),this.ws=null,this.remotePlayers.clear(),this._setStatus(`offline`)),r({ok:!1,reason:`closed`})}),a.addEventListener(`error`,()=>{clearTimeout(i),this._setStatus(`error`),r({ok:!1,reason:`error`})})})}catch(e){return this._setStatus(`error`),{ok:!1,reason:String(e&&e.message?e.message:e)}}}_startPing(){this._stopPing(),this._pingTimer=setInterval(()=>{if(this.ws&&this.ws.readyState===1)try{this.ws.send(`{"t":"ping"}`)}catch{}},5e3)}_stopPing(){this._pingTimer&&=(clearInterval(this._pingTimer),null)}disconnect(){if(this._stopPing(),this.ws){try{this.ws.close(1e3,`leave`)}catch{}this.ws=null}this.remotePlayers.clear(),this.topScores=[],this.trickKingId=``,this.nemesisId=``,this.nemesisName=``,this.humanCount=1,this.playerId=``,this.status!==`offline`&&this._setStatus(`offline`)}applySnapshot(e,t,n=null){n&&(typeof n.trickKingId==`string`&&(this.trickKingId=n.trickKingId),n.zoneKings&&(this.zoneKings=n.zoneKings),Array.isArray(n.topScores)&&(this.topScores=n.topScores.map(e=>({id:e[0],name:e[1]||e[0],score:Number(e[2])||0,isSelf:e[0]===this.playerId}))));let r=new Set;for(let t=0;t<e.length;t++){let n=e[t],i=n[0];if(!i||i===this.playerId)continue;r.add(i);let a=Number(n[11])||0,o=typeof n[12]==`string`?n[12]:``,s=this.remotePlayers.get(i);s?(s.name=n[1]||s.name,s.color=n[2]||s.color,s.targetS=Number(n[3])||0,s.targetU=Number(n[4])||0,s.targetH=Number(n[5])||0,s.vu=Number(n[6])||0,s.targetSpeed=Number(n[7])||32,s.vehicle=n[8]||s.vehicle,s.boosting=!!n[9],s.downedT=Number(n[10])||0,s.score=a,s.emote=o,s.isTrickKing=i===this.trickKingId,s.isNemesis=i===this.nemesisId):(s={id:i,isHuman:!0,name:n[1]||i,color:n[2]||`#00e5ff`,s:Number(n[3])||0,u:Number(n[4])||0,h:Number(n[5])||0,vu:Number(n[6])||0,speed:Number(n[7])||32,vehicle:n[8]||`board`,boosting:!!n[9],downedT:Number(n[10])||0,score:a,emote:o,isTrickKing:i===this.trickKingId,isNemesis:i===this.nemesisId,wasBehindPlayer:!1,targetS:Number(n[3])||0,targetU:Number(n[4])||0,targetH:Number(n[5])||0,targetSpeed:Number(n[7])||32,overtaken:!1,tier:1},this.remotePlayers.set(i,s))}for(let e of this.remotePlayers.keys())r.has(e)||(this.remotePlayers.delete(e),e===this.nemesisId&&(this.nemesisId=``,this.nemesisName=``));let i=typeof t==`number`?t:this.remotePlayers.size+1;i!==this.humanCount&&(this.humanCount=i,this._setStatus(this.status))}syncIntoGame(e,t){if(!e)return;let n=Math.min(t||.016,.05);if(this.ws&&this.ws.readyState===1&&(this._sendAccum+=n,this._sendAccum>=yp)){this._sendAccum=0;let t=e.getZoneInfo?e.getZoneInfo():null,n=Math.round((e.score||0)+(e.comboPts||0)*(e.comboMult||1));try{this.ws.send(JSON.stringify({t:`state`,s:Math.round(e.s*10)/10,u:Math.round(e.u*100)/100,h:Math.round(e.h*100)/100,vu:Math.round(e.vu*10)/10,speed:Math.round(e.speed*10)/10,vehicle:e.vehicle,boosting:e.boosting||e.apexActiveT>0,downedT:e.mode===`wipeout`?e.wipeoutT:0,score:n,zoneId:t&&t.zone?t.zone.id:``,zoneScore:Math.round(e.currentZoneScore||0)}))}catch{}}if(this.remotePlayers.size===0){this._prevPlayerS=e.s;return}let r=Math.min(1,n*12);for(let t of this.remotePlayers.values()){let i=t.s;t.s+=t.targetSpeed*n;let a=t.targetS-t.s;if(Math.abs(a)>40?t.s=t.targetS:t.s+=a*r,t.u+=(t.targetU-t.u)*r,t.h+=(t.targetH-t.h)*r,t.speed+=(t.targetSpeed-t.speed)*r,e.s>30){if(i<this._prevPlayerS&&t.s>=e.s+1.5&&t.id!==this.nemesisId)this.nemesisId=t.id,this.nemesisName=t.name,this.onNemesis&&this.onNemesis({id:t.id,name:t.name});else if(t.id===this.nemesisId&&this._prevPlayerS<=i&&e.s>t.s+1.5){let n=t.name;this.nemesisId=``,this.nemesisName=``,e.awardRevengeBonus&&e.awardRevengeBonus(n),this.onRevenge&&this.onRevenge({id:t.id,name:n})}}t.isTrickKing=t.id===this.trickKingId,t.isNemesis=t.id===this.nemesisId}this._prevPlayerS=e.s;let i=Math.max(0,(e.totalRiders||32)-1),a=Array.from(this.remotePlayers.values()),o=e.rivals.filter(e=>!e.isHuman),s=Math.max(0,i-a.length);e.rivals=[...a,...o.slice(0,s)]}},Ep=`apexdrop.best.v1`,Dp=`apexdrop.playerName.v1`;function Op(){try{return Number(localStorage.getItem(Ep)||0)||0}catch{return 0}}function kp(e){try{localStorage.setItem(Ep,String(Math.round(e)))}catch{}}function Ap(){try{return wp(localStorage.getItem(Dp)||``)}catch{return``}}function jp(e){try{localStorage.setItem(Dp,wp(e))}catch{}}var Mp=document.getElementById(`app`),Np=document.createElement(`canvas`);Np.className=`apx-canvas`,Mp.appendChild(Np);var Pp=new Qu({canvas:Np,antialias:!0,powerPreference:`high-performance`});Pp.setPixelRatio(Math.min(window.devicePixelRatio||1,2)),Pp.outputColorSpace=ze,Pp.toneMapping=4,Pp.toneMappingExposure=1.04,Pp.shadowMap.enabled=!0,Pp.shadowMap.type=2;var Fp=new Ln,Ip=new In(`#8ec6f5`,72e-5);Fp.fog=Ip;var Lp=new vs(64,window.innerWidth/window.innerHeight,.3,1800);Fp.add(Lp);var Rp=new os(`#98c3f5`,`#c9def5`,1.1);Fp.add(Rp);var zp=new xs(`#fff6d8`,2.25);zp.position.set(80,120,-140),zp.castShadow=!0,zp.shadow.mapSize.set(2048,2048),zp.shadow.camera.near=20,zp.shadow.camera.far=360,zp.shadow.camera.left=-52,zp.shadow.camera.right=52,zp.shadow.camera.top=52,zp.shadow.camera.bottom=-52,zp.shadow.bias=-6e-4,zp.shadow.normalBias=.04,Fp.add(zp),Fp.add(zp.target);var Bp=new Xf(Pp,Fp,Lp);function Vp(){let e=window.innerWidth,t=window.innerHeight;Pp.setSize(e,t,!1),Lp.aspect=e/t,Lp.updateProjectionMatrix(),Bp.setSize(e,t)}window.addEventListener(`resize`,Vp),Vp();var Hp=`title`,Up=new vp,Wp=Math.max(Op(),Up.bestScore||0),Gp=!1,Kp=Cp(),qp=Ap(),Jp=`board`,Yp=`live`,Xp=1337;function Zp(e=Yp){return e===`mass64`?{massDrop:!0,packSize:64}:e===`solo`?{massDrop:!1,packSize:5}:{massDrop:!0,packSize:32}}var Z=new Cd({seed:Xp,vehicle:Jp,...Zp(Yp)}),Qp=new Bd(Fp),$p=new Gd(Fp,Z.terrain),em=new ef(Fp),tm=new of(Fp),nm=new yf(Fp),rm=new Mf(Fp),im=new Zf(Lp),Q=new Qf,am=new $f(Np),om={board_park:`BOARD PARK`,bike_downhill:`DOWNHILL MTB`,wing_corridor:`SKY CORRIDOR`,ski_slalom:`SKI SLALOM`},sm=new Tp({playerName:qp,onStatusChange:e=>{Yp===`live`&&$.setMultiplayerStatus(e)},onZoneKing:e=>{if(Hp!==`play`)return;let t=om[e.zoneId]||`ZONE`;Q.playApexIgnite(),$.showToast(`👑 ${e.name} CLAIMED ${t}!`,`#ffd000`,!0)},onEmote:e=>{Hp===`play`&&e.id!==sm.playerId&&Q.playShard&&Q.playShard()},onNemesis:e=>{Hp===`play`&&$.showToast(`⚔ NEMESIS: ${e.name}! PASS BACK FOR +2.5K`,`#ff3b5c`,!0)},onRevenge:e=>{if(Hp!==`play`)return;Q.playApexIgnite(),im.addShake(.45);let t=em.root.position;rm.burst(t.x,t.y+1,t.z,28,{color:0xff3b5c,speed:15,up:8,gravity:4}),$.showToast(`⚔ REVENGE vs ${e.name}! +2,500`,`#ff3b5c`,!0)},onShoved:e=>{Hp===`play`&&Z.applyNetworkShove(e.fromName||`RIVAL`,e.dir,e.kind)}});function cm(e){if(!e)return;let t=new W(e.jacket||e.jacketHex||`#ef3b24`);em.bodyGroup.traverse(e=>{e.isMesh&&e.material&&e.material.color&&(e.userData.isJacketMat||e.material.color.r>.72&&e.material.color.g<.36&&e.material.color.b<.28)&&(e.userData.isJacketMat=!0,e.material.color.copy(t))})}cm(Up.getSelectedLivery());var $=new dp(Mp,{onSelectStartVehicle:e=>{Jp=e,Z.vehicle=e,Z.swapFlashT=.4,Q.unlock(),Q.playSwap(!1)},onSelectMode:e=>{Yp=e||`mass32`,Yp===`live`?($.setMultiplayerStatus({status:`connecting`}),sm.connect(Kp).then(e=>{e&&e.ok&&e.seed&&(Xp=e.seed),Z.reset(Jp,Xp,Zp(Yp)),tm.update(Z,.016)})):(sm.disconnect(),$.setMultiplayerStatus({hidden:!0}),Z.reset(Jp,Xp,Zp(Yp)),tm.update(Z,.016)),Q.unlock(),Q.playSwap(!0)},onCopyInvite:()=>{let e=sm.getShareUrl()||window.location.href;navigator.clipboard&&navigator.clipboard.writeText&&navigator.clipboard.writeText(e).catch(()=>{}),$.setMultiplayerStatus({status:`copied`}),setTimeout(()=>{Yp===`live`&&$.setMultiplayerStatus({status:sm.status,roomId:sm.roomId,humans:sm.humanCount,maxHumans:sm.maxHumans})},1800)},onChangePlayerName:e=>{qp=sm.setPlayerName(e),jp(qp),Yp===`live`&&Hp===`title`&&sm.connect(sm.roomId||Kp)},onSendEmote:e=>{if(Q.unlock(),sm.sendEmote(e)){Q.playPop&&Q.playPop(!0);let e=em.root.position;rm.burst(e.x,e.y+1.4,e.z,14,{color:0xffd000,speed:9,up:6,gravity:2})}},onSelectLivery:e=>{Up.selectLivery(e.id),cm(Up.getSelectedLivery()),$.setProgression(Up),Q.unlock(),Q.playSwap(!0)},onPlay:e=>lm(e||Jp),onPause:()=>dm(),onResume:()=>fm(),onRestart:()=>lm(Jp),onShowTitle:()=>um(),onToggleMute:()=>(Q.unlock(),Q.toggleMute()),onSwapVehicle:e=>{Q.unlock(),am.triggerSwap(e)},onSmartSwap:()=>{Q.unlock(),am.triggerSmartSwap()},onApex:()=>{Q.unlock(),am.triggerApex()},onBoostHold:e=>{Q.unlock(),am.setTouchBoost(e)},onJumpHold:e=>{Q.unlock(),am.setTouchJump(e)}});am.isGameplayActive=()=>Hp===`play`,$.setBestScore(Wp),$.setProgression(Up),$.setSelectedMode(Yp),$.setPlayerName(qp),$.setState(`title`),Yp===`live`&&sm.connect(Kp).then(e=>{e&&e.ok&&e.seed&&(Xp=e.seed)}),am.onPauseToggle=()=>{Hp===`play`?dm():Hp===`pause`&&fm()},am.onMuteToggle=()=>{Q.unlock(),$.setMuted(Q.toggleMute())},am.onStartOrRestart=()=>Hp===`title`||Hp===`results`?(lm(Jp),!0):!1;function lm(e=Jp){Q.unlock(),document.activeElement&&document.activeElement.blur&&document.activeElement.blur(),window.focus(),Jp=e,Gp=!1,mm=-1,Xp=Yp===`live`&&sm.seed?sm.seed:(Date.now()^Math.random()*65535)&65535||1337,Z.reset(Jp,Xp,Zp(Yp)),nm.clear(),$p.terrain=Z.terrain;for(let e of[$p.featureMeshes,$p.chasmMeshes,$p.obstacleMeshes,$p.pickupMeshes,$p.sceneryBuckets,$p.slalomMeshes,$p.miniKickerMeshes])if(e){for(let t of e.values())$p.root.remove(t);e.clear()}$p.syncRecordArch&&$p.syncRecordArch(Up.bestDist||0),Hp=`play`,$.setProgression(Up),$.setState(`play`),$p.update(Z,.016),em.update(Z,.016),tm.update(Z,.016),im.snap(Z,em.root.position),$.showBiomeBanner(Z.massDrop?`MASS DROP · ${Z.totalRiders} RIDERS`:`BLUEBIRD SNOWPARK`,`board`,Z.massDrop?`CARVE THE PACK TO 1ST PLACE!`:null),Q.playPop(!0)}function um(){Hp=`title`,nm.clear(),Z.reset(Jp,Xp,Zp(Yp)),$p.terrain=Z.terrain,$.setBestScore(Wp),$.setProgression(Up),$.setState(`title`)}function dm(){Hp===`play`&&(Hp=`pause`,$.setState(`pause`))}function fm(){Hp===`pause`&&(Hp=`play`,$.setState(`play`),_m=performance.now())}var pm=0,mm=-1;function hm(e){let t=em.root.position;for(let n of e)switch(n.type){case`pop`:em.triggerSquash(3.8),Q.playPop(!1),rm.burst(t.x,t.y,t.z,10,{color:0xffffff,speed:6,up:4});break;case`perfectPop`:em.triggerSquash(5.2),Q.playPop(!0),$.showToast(`PERFECT POP! +550`,`#ffb800`),rm.burst(t.x,t.y,t.z,18,{color:0xffd000,speed:10,up:8});break;case`kickerLaunch`:em.triggerSquash(4.5),Q.playPop(!0),rm.burst(t.x,t.y,t.z,16,{color:0xffb800,speed:9,up:7});break;case`landClean`:em.triggerSquash(n.stomped?-6.5:-4),Q.playLand(!0,n.stomped),rm.burst(t.x,t.y,t.z,n.stomped?22:12,{color:n.stomped?62975:0xf4faff,speed:n.stomped?14:8,up:5}),n.stomped&&(im.addShake(.65),$.showToast(`STOMP SLAM! +700`,`#00e5ff`,!0));break;case`landSketchy`:em.triggerSquash(-3.2),im.addShake(.35),Q.playLand(!1,!1),$.showToast(`SKETCHY LANDING`,`#ff7b47`);break;case`trickLanded`:Q.playTrick(Z.comboMult),$.pushTrickFeed&&$.pushTrickFeed(n.title,n.points,n.freshness===`FRESH`,n.uber),n.uber?$.showToast(`${n.title}! +${n.points.toLocaleString()}`,`#ffd000`,!0):n.freshness===`FRESH`&&n.points>=900&&$.showToast(`FRESH! ${n.title}`,`#10e88a`);break;case`railStart`:Q.playPop(!1),$.showToast(n.name,`#00e5ff`);break;case`railSwitch`:Q.playTrick(Z.comboMult),$.showToast(`${n.name} +1×`,`#00e5ff`),rm.burst(t.x,t.y,t.z,12,{color:62975,speed:9,up:6});break;case`ringPass`:Q.playRing(),im.addShake(.25),$.showToast(n.chasm?`CHASM RING! +2×`:`SKY RING! +1×`,`#10e88a`,!!n.chasm),rm.burst(t.x,t.y,t.z,24,{color:1114006,speed:14,up:6,gravity:4});break;case`crateSmash`:Q.playSmash(),im.addShake(.45),pm=.03,rm.burst(t.x,t.y+.8,t.z,22,{color:n.repair?1114006:0xf59e0b,speed:14,up:10,size:1.5,gravity:22}),$.showToast(n.repair?`REPAIR SHARD! +1`:`SMASH! +NITRO`,n.repair?`#10e88a`:`#ff5533`);break;case`starCollect`:Q.playRing(),rm.burst(t.x,t.y+1,t.z,16,{color:0xffe14d,speed:11,up:6,gravity:6}),$.showToast(`MULTIPLIER STAR ★ +1×`,`#ff3b8d`);break;case`shardCollect`:Q.playShard();break;case`nearMiss`:Q.playTrick(Z.comboMult),$.showToast(`CLOSE CALL! +400`,`#00e5ff`);break;case`proximity`:$.showToast(`PROXIMITY SKIM!`,`#ffd000`);break;case`vehicleSwap`:{let e=td[n.to];Q.playSwap(!1),rm.burst(t.x,t.y+.8,t.z,14,{color:e.color,speed:9,up:4,gravity:4});break}case`perfectSwap`:{let e=td[n.to];Q.playSwap(!0),im.addShake(.32),rm.burst(t.x,t.y+.8,t.z,26,{color:e.color,speed:14,up:7,gravity:4}),$.showToast(`PERFECT SWAP → ${e.short}! +1500`,e.color,!0);break}case`apexReady`:Q.playApexIgnite(),$.showToast(`APEX READY! PRESS [F]`,`#ffb800`,!0);break;case`apexIgnite`:Q.playApexIgnite(),im.addShake(.7),pm=.055,rm.burst(t.x,t.y+1,t.z,36,{color:0xffb800,speed:18,up:10,gravity:6}),Yp===`live`&&sm.sendApexWave(Z.s,Z.u),$.showToast(`APEX OVERDRIVE! 2× SCORE`,`#ffb800`,!0);break;case`uberTrigger`:Q.playUber(),im.addShake(.5),pm=.045,rm.burst(t.x,t.y+1,t.z,30,{color:0xff3b8d,speed:16,up:8,gravity:4}),$.showToast(`★ ÜBER ${n.name}!`,`#ffd000`,!0);break;case`shieldRepair`:Q.playApexIgnite(),$.showToast(`SHIELD RESTORED! (${n.source})`,`#10e88a`,!0);break;case`biomeChange`:break;case`zoneChange`:Q.playSwap(!0),$.showBiomeBanner(n.name,n.exclusive,n.subtitle);break;case`comboBank`:n.total>=2e3&&(Q.playBank(),$.showToast(`BANKED +${n.total.toLocaleString()}!`,`#ffe14d`));break;case`manualStart`:Q.playManualStart&&Q.playManualStart(),em.triggerSquash(-1.8);break;case`butterPop`:Q.playPop(!0),em.triggerSquash(4.2),$.showToast(`BUTTER POP! +250`,`#00e5ff`);break;case`carveSlingshot`:Q.playApexIgnite(),im.addShake(.35),rm.burst(t.x,t.y+.4,t.z,20,{color:0xffe12b,speed:12,up:6}),$.showToast(`CARVE SLINGSHOT! +600`,`#ffe12b`,!0);break;case`wingFlare`:Q.playApexIgnite(),im.addShake(.45),rm.burst(t.x,t.y+.5,t.z,34,{color:1114006,speed:18,up:9,gravity:2}),rm.burst(t.x,t.y+.4,t.z+.6,18,{color:61695,speed:15,up:6,gravity:1}),$.showToast(`SKY FLARE SLINGSHOT! +750`,`#10e88a`,!0);break;case`bikePump`:Q.playBikePump&&Q.playBikePump(),im.addShake(.24),em.triggerSquash(-2.4),rm.burst(t.x,t.y+.35,t.z,18,{color:0xff6d24,speed:12,up:5,gravity:14}),$.showToast(`PUMP BOOST! +300`,`#ff6d24`);break;case`railSpinOut`:Q.playTrick(Z.comboMult),$.showToast(`RAIL SPIN-OUT! +350`,`#00e5ff`);break;case`rivalOvertake`:(!n.massDrop||Z.time-mm>=.28)&&(mm=Z.time,Q.playOvertake&&Q.playOvertake(),rm.burst(t.x,t.y+.8,t.z,n.massDrop?6:12,{color:58879,speed:10,up:4,gravity:5})),n.massDrop||$.showToast(`OVERTAKE ${n.name||``}! +1,000`.trim(),`#00e5ff`);break;case`raceMilestone`:Q.playApexIgnite(),im.addShake(.32),rm.burst(t.x,t.y+1,t.z,26,{color:0xffd000,speed:14,up:8,gravity:4}),$.showToast(n.label||`PACK LEADER!`,`#ffd000`,!0);break;case`rivalTakedown`:Q.playTakedown&&Q.playTakedown(),im.addShake(.75),pm=.045,rm.burst(t.x,t.y+.9,t.z,30,{color:0xff3b5c,speed:16,up:9,gravity:14}),n.isHuman&&n.rival&&Yp===`live`?(sm.sendShove(n.rival.id,n.dir),$.showToast(`💥 SHOVED ${n.name}! +20% NITRO`,`#ff3b5c`,!0)):$.showToast(`TAKEDOWN! +2,200 · +2×`,`#ff3b5c`,!0);break;case`slipstreamBurst`:Q.playApexIgnite(),im.boostKick=Math.max(im.boostKick||0,.85),rm.burst(t.x,t.y+.6,t.z,24,{color:61695,speed:15,up:5,gravity:3}),$.showToast(`SLIPSTREAM SLINGSHOT! +650`,`#00e5ff`,!0);break;case`networkShoved`:Q.playSmash(),im.addShake(.65),em.triggerSquash(-3.2),rm.burst(t.x,t.y+.9,t.z,22,{color:n.kind===`apexWave`?0xffb800:0xff3b5c,speed:14,up:7,gravity:12}),$.showToast(n.kind===`apexWave`?`★ APEX WAVE BY ${n.fromName}!`:`💥 SHOVED BY ${n.fromName}!`,n.kind===`apexWave`?`#ffb800`:`#ff3b5c`,!0);break;case`slalomGate`:Q.playSlalomGate&&Q.playSlalomGate(n.streak||1),rm.burst(t.x,t.y+.8,t.z,14,{color:1114006,speed:11,up:5,gravity:6}),$.showToast(`SLALOM GATE${n.streak>1?` ×${n.streak}`:``}! +500`,`#00e5ff`);break;case`turboPad`:Q.playApexIgnite(),im.addShake(.32),im.boostKick=Math.max(im.boostKick||0,.85),rm.burst(t.x,t.y+.35,t.z,24,{color:0xffb800,speed:15,up:6,gravity:8}),$.showToast(`TURBO PAD! +550`,`#ffb800`,!0);break;case`butterPad`:n.manual?(Q.playTrick(Z.comboMult),rm.burst(t.x,t.y+.3,t.z,22,{color:61695,speed:13,up:6,gravity:6}),$.showToast(`BUTTER PAD ×2!`,`#00f0ff`,!0)):Q.playShard();break;case`thermalLift`:Q.playApexIgnite(),im.addShake(.3),rm.burst(t.x,t.y+.6,t.z,26,{color:1114006,speed:14,up:14,gravity:1}),$.showToast(`THERMAL LIFT! +650`,`#10e88a`,!0);break;case`needleThread`:Q.playApexIgnite(),im.addShake(.42),im.flareKick=Math.max(im.flareKick||0,.9),rm.burst(t.x,t.y+.6,t.z,32,{color:61695,speed:17,up:8,gravity:2}),$.showToast(`THREAD THE NEEDLE! +1,100`,`#00f0ff`,!0);break;case`skyTargetPop`:Q.playSmash(),im.addShake(.35),rm.burst(t.x,t.y+.6,t.z,30,{color:0xff3b8d,speed:16,up:9,gravity:3}),$.showToast(`SKY TARGET POP! +750`,`#ff3b8d`,!0);break;case`miniKickerLaunch`:Q.playPop(!1),em.triggerSquash(3.5);break;case`liveCallComplete`:Q.playLiveCallComplete&&Q.playLiveCallComplete(),im.addShake(.4),$.flashLiveCallComplete&&$.flashLiveCallComplete(n.title,n.rewardPts||3500),rm.burst(t.x,t.y+1,t.z,28,{color:1114006,speed:15,up:8,gravity:5}),$.showToast(`CALL COMPLETE! +${(n.rewardPts||3500).toLocaleString()}`,`#10e88a`,!0);break;case`wipeout`:Q.playWipeout(),im.addShake(1.1),pm=.06,rm.burst(t.x,t.y+.8,t.z,30,{color:0xff4522,speed:14,up:9,gravity:20}),$.showToast(n.reason,`#ff3b5c`,!0);break;case`gameOver`:{Hp=`results`;let e=Up.recordRun(n),t=e.isNewBestScore||n.score>Wp;n.score>Wp&&(Wp=n.score,kp(Wp)),$.setBestScore(Wp),$.setProgression(Up),(e.rankedUp||e.completedMissions&&e.completedMissions.length>0)&&Q.playMissionComplete&&Q.playMissionComplete(),$.setState(`results`,n,t,e);break}}}window.__apexDrop={game:Z,progression:Up,getState:()=>Hp,startRun:lm,swapVehicle:e=>Z.swapVehicle(e),snapCamera:()=>{$p.update(Z,.016),em.update(Z,.016),tm.update(Z,.016),im.snap(Z,em.root.position)},jumpToBiome:e=>{nm.clear(),Z.s=e*TRACK.biomeLength+18,Z.u=0,Z.h=0,Z.mode=`ground`,Z.course.update(Z.s),$p.update(Z,.016),em.update(Z,.016),tm.update(Z,.016),im.snap(Z,em.root.position)}};var gm=0,_m=performance.now();function vm(e){requestAnimationFrame(vm);let t=Math.min(.05,Math.max(.001,(e-_m)/1e3));if(_m=e,Hp===`play`){if(pm>0)pm-=t;else for(gm+=t;gm>=$u;){let e=am.sample();if(Z.step($u,e),hm(Z.consumeEvents()),gm-=$u,Hp!==`play`){gm=0;break}}if(Up.bestDist>=100&&!Gp&&Z.s>=Up.bestDist){Gp=!0,Q.playRecordBreak&&Q.playRecordBreak(),im.addShake(.5);let e=em.root.position;rm.burst(e.x,e.y+1.4,e.z,38,{color:0xffd000,speed:18,up:11,gravity:6}),$.showToast(`★ NEW DISTANCE RECORD!`,`#ffd000`,!0)}Yp===`live`&&sm.syncIntoGame(Z,t),$p.update(Z,t),em.update(Z,t),tm.update(Z,t),nm.update(Z,em.root.position,t),rm.emitContinuous(Z,em.root.position,t),rm.update(t,Lp,Z),im.update(Z,em.root.position,t,`play`),Qp.update(Lp.position,Z.getBiomeInfo(),zp,Rp,Ip),Bp.setApexIntensity(+(Z.apexActiveT>0)),$.update(Z,t),$.updateLiveBoard(sm,Z,Yp===`live`),Q.update(Z,t,!0)}else Hp===`title`?(Z.time+=t,Z.s=0,Z.u=0,Z.h=0,Z.mode=`ground`,Z.steerSmooth=Math.sin(Z.time*.9)*.12,Z.carveIntensity=0,Z.swapFlashT>0&&(Z.swapFlashT=Math.max(0,Z.swapFlashT-t)),$p.update(Z,t),em.update(Z,t),rm.update(t,Lp,Z),im.update(Z,em.root.position,t,`title`),Qp.update(Lp.position,Z.getBiomeInfo(),zp,Rp,Ip),Bp.setApexIntensity(0),Q.update(Z,t,!1)):(rm.update(t*.25,Lp,Z),Q.update(Z,t,!1));Bp.render()}$p.update(Z,.016),em.update(Z,.016),im.update(Z,em.root.position,.016,`title`),Qp.update(Lp.position,Z.getBiomeInfo(),zp,Rp,Ip),requestAnimationFrame(vm);