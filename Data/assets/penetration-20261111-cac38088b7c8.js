import{c as ju,r as lt,j as k,a as Vv,S as Hv,C as Wv}from"./SiteHeader-4JdmXRob.js";var os={LEFT:0,MIDDLE:1,RIGHT:2,ROTATE:0,DOLLY:1,PAN:2},cs={ROTATE:0,PAN:1,DOLLY_PAN:2,DOLLY_ROTATE:3},Vd=0,bh=1,Hd=2;var Ua=1,Wd=2,Cr=3,yi=0,gn=1,Mn=2,Mi=0,ls=1,Ns=2,xh=3,vh=4,jd=5;var Fs=100,qd=101,Xd=102,Kd=103,Yd=104,Jd=200,Zd=201,$d=202,Qd=203,yh=204,Mh=205,ef=206,tf=207,nf=208,sf=209,rf=210,af=211,of=212,cf=213,lf=214,Oo=0,ko=1,Bo=2,or=3,zo=4,Go=5,Vo=6,Ho=7,fc=0,hf=1,uf=2,ri=0,Sh=1,wh=2,Th=3,Eh=4,Ah=5,Rh=6,Ch=7,th="attached",df="detached",Ph=300,hs=301,Us=302,pc=303,mc=304,Oa=306,mi=1e3,Kn=1001,cr=1002,Yt=1003,gc=1004;var Os=1005;var qt=1006,Pr=1007;var ai=1008;var Fn=1009,Ih=1010,Dh=1011,Ir=1012,_c=1013,oi=1014,Hn=1015,ci=1016,bc=1017,xc=1018,Dr=1020,Lh=35902,Nh=35899,Fh=1021,Uh=1022,Wn=1023,gi=1026,us=1027,vc=1028,yc=1029,ds=1030,Mc=1031;var Sc=1033,ka=33776,Ba=33777,za=33778,Ga=33779,wc=35840,Tc=35841,Ec=35842,Ac=35843,Rc=36196,Cc=37492,Pc=37496,Ic=37488,Dc=37489,Va=37490,Lc=37491,Nc=37808,Fc=37809,Uc=37810,Oc=37811,kc=37812,Bc=37813,zc=37814,Gc=37815,Vc=37816,Hc=37817,Wc=37818,jc=37819,qc=37820,Xc=37821,Kc=36492,Yc=36494,Jc=36495,Zc=36283,$c=36284,Ha=36285,Qc=36286;var Ms=2300,Ss=2301,No=2302,nh=2303,ih=2400,sh=2401,rh=2402,ff=2500;var Oh=0,Wa=1,Lr=2,pf=3200;var ja=0,mf=1,ji="",Kt="srgb",Rn="srgb-linear",sa="linear",Pt="srgb";var Fo=7680;var gf=519,_f=512,bf=513,xf=514,el=515,vf=516,yf=517,tl=518,Mf=519,kh=35044;var Bh="300 es",ni=2e3,lr=2001;function Zp(i){for(let e=i.length-1;e>=0;--e)if(i[e]>=65535)return!0;return!1}function $p(i){return ArrayBuffer.isView(i)&&!(i instanceof DataView)}function hr(i){return document.createElementNS("http://www.w3.org/1999/xhtml",i)}function Sf(){let i=hr("canvas");return i.style.display="block",i}var Zu={},ur=null;function ra(...i){let e="THREE."+i.shift();ur?ur("log",e,...i):console.log(e,...i)}function wf(i){let e=i[0];if(typeof e=="string"&&e.startsWith("TSL:")){let t=i[1];t&&t.isStackTrace?i[0]+=" "+t.getLocation():i[1]='Stack trace not available. Enable "THREE.Node.captureStackTrace" to capture stack traces.'}return i}function st(...i){i=wf(i);let e="THREE."+i.shift();if(ur)ur("warn",e,...i);else{let t=i[0];t&&t.isStackTrace?console.warn(t.getError(e)):console.warn(e,...i)}}function ut(...i){i=wf(i);let e="THREE."+i.shift();if(ur)ur("error",e,...i);else{let t=i[0];t&&t.isStackTrace?console.error(t.getError(e)):console.error(e,...i)}}function ys(...i){let e=i.join(" ");e in Zu||(Zu[e]=!0,st(...i))}function Tf(i,e,t){return new Promise(function(n,s){function r(){switch(i.clientWaitSync(e,i.SYNC_FLUSH_COMMANDS_BIT,0)){case i.WAIT_FAILED:s();break;case i.TIMEOUT_EXPIRED:setTimeout(r,t);break;default:n()}}setTimeout(r,t)})}var Ef={[Oo]:ko,[Bo]:Vo,[zo]:Ho,[or]:Go,[ko]:Oo,[Vo]:Bo,[Ho]:zo,[Go]:or},ii=class{addEventListener(e,t){this._listeners===void 0&&(this._listeners={});let n=this._listeners;n[e]===void 0&&(n[e]=[]),n[e].indexOf(t)===-1&&n[e].push(t)}hasEventListener(e,t){let n=this._listeners;return n===void 0?!1:n[e]!==void 0&&n[e].indexOf(t)!==-1}removeEventListener(e,t){let n=this._listeners;if(n===void 0)return;let s=n[e];if(s!==void 0){let r=s.indexOf(t);r!==-1&&s.splice(r,1)}}dispatchEvent(e){let t=this._listeners;if(t===void 0)return;let n=t[e.type];if(n!==void 0){e.target=this;let s=n.slice(0);for(let r=0,a=s.length;r<a;r++)s[r].call(this,e);e.target=null}}},vn=["00","01","02","03","04","05","06","07","08","09","0a","0b","0c","0d","0e","0f","10","11","12","13","14","15","16","17","18","19","1a","1b","1c","1d","1e","1f","20","21","22","23","24","25","26","27","28","29","2a","2b","2c","2d","2e","2f","30","31","32","33","34","35","36","37","38","39","3a","3b","3c","3d","3e","3f","40","41","42","43","44","45","46","47","48","49","4a","4b","4c","4d","4e","4f","50","51","52","53","54","55","56","57","58","59","5a","5b","5c","5d","5e","5f","60","61","62","63","64","65","66","67","68","69","6a","6b","6c","6d","6e","6f","70","71","72","73","74","75","76","77","78","79","7a","7b","7c","7d","7e","7f","80","81","82","83","84","85","86","87","88","89","8a","8b","8c","8d","8e","8f","90","91","92","93","94","95","96","97","98","99","9a","9b","9c","9d","9e","9f","a0","a1","a2","a3","a4","a5","a6","a7","a8","a9","aa","ab","ac","ad","ae","af","b0","b1","b2","b3","b4","b5","b6","b7","b8","b9","ba","bb","bc","bd","be","bf","c0","c1","c2","c3","c4","c5","c6","c7","c8","c9","ca","cb","cc","cd","ce","cf","d0","d1","d2","d3","d4","d5","d6","d7","d8","d9","da","db","dc","dd","de","df","e0","e1","e2","e3","e4","e5","e6","e7","e8","e9","ea","eb","ec","ed","ee","ef","f0","f1","f2","f3","f4","f5","f6","f7","f8","f9","fa","fb","fc","fd","fe","ff"],$u=1234567,rr=Math.PI/180,ws=180/Math.PI;function Yn(){let i=Math.random()*4294967295|0,e=Math.random()*4294967295|0,t=Math.random()*4294967295|0,n=Math.random()*4294967295|0;return(vn[i&255]+vn[i>>8&255]+vn[i>>16&255]+vn[i>>24&255]+"-"+vn[e&255]+vn[e>>8&255]+"-"+vn[e>>16&15|64]+vn[e>>24&255]+"-"+vn[t&63|128]+vn[t>>8&255]+"-"+vn[t>>16&255]+vn[t>>24&255]+vn[n&255]+vn[n>>8&255]+vn[n>>16&255]+vn[n>>24&255]).toLowerCase()}function _t(i,e,t){return Math.max(e,Math.min(t,i))}function zh(i,e){return(i%e+e)%e}function Qp(i,e,t,n,s){return n+(i-e)*(s-n)/(t-e)}function em(i,e,t){return i!==e?(t-i)/(e-i):0}function ta(i,e,t){return(1-t)*i+t*e}function tm(i,e,t,n){return ta(i,e,1-Math.exp(-t*n))}function nm(i,e=1){return e-Math.abs(zh(i,e*2)-e)}function im(i,e,t){return i<=e?0:i>=t?1:(i=(i-e)/(t-e),i*i*(3-2*i))}function sm(i,e,t){return i<=e?0:i>=t?1:(i=(i-e)/(t-e),i*i*i*(i*(i*6-15)+10))}function rm(i,e){return i+Math.floor(Math.random()*(e-i+1))}function am(i,e){return i+Math.random()*(e-i)}function om(i){return i*(.5-Math.random())}function cm(i){i!==void 0&&($u=i);let e=$u+=1831565813;return e=Math.imul(e^e>>>15,e|1),e^=e+Math.imul(e^e>>>7,e|61),((e^e>>>14)>>>0)/4294967296}function lm(i){return i*rr}function hm(i){return i*ws}function um(i){return i>0&&Number.isInteger(i)&&2**Math.round(Math.log2(i))===i}function dm(i){return Math.pow(2,Math.ceil(Math.log(i)/Math.LN2))}function fm(i){return Math.pow(2,Math.floor(Math.log(i)/Math.LN2))}function pm(i,e,t,n,s){let r=Math.cos,a=Math.sin,o=r(t/2),l=a(t/2),c=r((e+n)/2),h=a((e+n)/2),u=r((e-n)/2),d=a((e-n)/2),f=r((n-e)/2),m=a((n-e)/2);switch(s){case"XYX":i.set(o*h,l*u,l*d,o*c);break;case"YZY":i.set(l*d,o*h,l*u,o*c);break;case"ZXZ":i.set(l*u,l*d,o*h,o*c);break;case"XZX":i.set(o*h,l*m,l*f,o*c);break;case"YXY":i.set(l*f,o*h,l*m,o*c);break;case"ZYZ":i.set(l*m,l*f,o*h,o*c);break;default:st("MathUtils: .setQuaternionFromProperEuler() encountered an unknown order: "+s)}}function ti(i,e){switch(e.constructor){case Float32Array:return i;case Uint32Array:return i/4294967295;case Uint16Array:return i/65535;case Uint8Array:case Uint8ClampedArray:return i/255;case Int32Array:return Math.max(i/2147483647,-1);case Int16Array:return Math.max(i/32767,-1);case Int8Array:return Math.max(i/127,-1);default:throw new Error("THREE.MathUtils: Invalid component type.")}}function Dt(i,e){switch(e.constructor){case Float32Array:return i;case Uint32Array:return Math.round(i*4294967295);case Uint16Array:return Math.round(i*65535);case Uint8Array:case Uint8ClampedArray:return Math.round(i*255);case Int32Array:return Math.round(i*2147483647);case Int16Array:return Math.round(i*32767);case Int8Array:return Math.round(i*127);default:throw new Error("THREE.MathUtils: Invalid component type.")}}var ks={DEG2RAD:rr,RAD2DEG:ws,generateUUID:Yn,clamp:_t,euclideanModulo:zh,mapLinear:Qp,inverseLerp:em,lerp:ta,damp:tm,pingpong:nm,smoothstep:im,smootherstep:sm,randInt:rm,randFloat:am,randFloatSpread:om,seededRandom:cm,degToRad:lm,radToDeg:hm,isPowerOfTwo:um,ceilPowerOfTwo:dm,floorPowerOfTwo:fm,setQuaternionFromProperEuler:pm,normalize:Dt,denormalize:ti},Ee=class i{static{i.prototype.isVector2=!0}constructor(e=0,t=0){this.x=e,this.y=t}get width(){return this.x}set width(e){this.x=e}get height(){return this.y}set height(e){this.y=e}set(e,t){return this.x=e,this.y=t,this}setScalar(e){return this.x=e,this.y=e,this}setX(e){return this.x=e,this}setY(e){return this.y=e,this}setComponent(e,t){switch(e){case 0:this.x=t;break;case 1:this.y=t;break;default:throw new Error("THREE.Vector2: index is out of range: "+e)}return this}getComponent(e){switch(e){case 0:return this.x;case 1:return this.y;default:throw new Error("THREE.Vector2: index is out of range: "+e)}}clone(){return new this.constructor(this.x,this.y)}copy(e){return this.x=e.x,this.y=e.y,this}add(e){return this.x+=e.x,this.y+=e.y,this}addScalar(e){return this.x+=e,this.y+=e,this}addVectors(e,t){return this.x=e.x+t.x,this.y=e.y+t.y,this}addScaledVector(e,t){return this.x+=e.x*t,this.y+=e.y*t,this}sub(e){return this.x-=e.x,this.y-=e.y,this}subScalar(e){return this.x-=e,this.y-=e,this}subVectors(e,t){return this.x=e.x-t.x,this.y=e.y-t.y,this}multiply(e){return this.x*=e.x,this.y*=e.y,this}multiplyScalar(e){return this.x*=e,this.y*=e,this}divide(e){return this.x/=e.x,this.y/=e.y,this}divideScalar(e){return this.multiplyScalar(1/e)}applyMatrix3(e){let t=this.x,n=this.y,s=e.elements;return this.x=s[0]*t+s[3]*n+s[6],this.y=s[1]*t+s[4]*n+s[7],this}min(e){return this.x=Math.min(this.x,e.x),this.y=Math.min(this.y,e.y),this}max(e){return this.x=Math.max(this.x,e.x),this.y=Math.max(this.y,e.y),this}clamp(e,t){return this.x=_t(this.x,e.x,t.x),this.y=_t(this.y,e.y,t.y),this}clampScalar(e,t){return this.x=_t(this.x,e,t),this.y=_t(this.y,e,t),this}clampLength(e,t){let n=this.length();return this.divideScalar(n||1).multiplyScalar(_t(n,e,t))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this}negate(){return this.x=-this.x,this.y=-this.y,this}dot(e){return this.x*e.x+this.y*e.y}cross(e){return this.x*e.y-this.y*e.x}lengthSq(){return this.x*this.x+this.y*this.y}length(){return Math.sqrt(this.x*this.x+this.y*this.y)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)}normalize(){return this.divideScalar(this.length()||1)}angle(){return Math.atan2(-this.y,-this.x)+Math.PI}angleTo(e){let t=Math.sqrt(this.lengthSq()*e.lengthSq());if(t===0)return Math.PI/2;let n=this.dot(e)/t;return Math.acos(_t(n,-1,1))}distanceTo(e){return Math.sqrt(this.distanceToSquared(e))}distanceToSquared(e){let t=this.x-e.x,n=this.y-e.y;return t*t+n*n}manhattanDistanceTo(e){return Math.abs(this.x-e.x)+Math.abs(this.y-e.y)}setLength(e){return this.normalize().multiplyScalar(e)}lerp(e,t){return this.x+=(e.x-this.x)*t,this.y+=(e.y-this.y)*t,this}lerpVectors(e,t,n){return this.x=e.x+(t.x-e.x)*n,this.y=e.y+(t.y-e.y)*n,this}equals(e){return e.x===this.x&&e.y===this.y}fromArray(e,t=0){return this.x=e[t],this.y=e[t+1],this}toArray(e=[],t=0){return e[t]=this.x,e[t+1]=this.y,e}fromBufferAttribute(e,t){return this.x=e.getX(t),this.y=e.getY(t),this}rotateAround(e,t){let n=Math.cos(t),s=Math.sin(t),r=this.x-e.x,a=this.y-e.y;return this.x=r*n-a*s+e.x,this.y=r*s+a*n+e.y,this}random(){return this.x=Math.random(),this.y=Math.random(),this}*[Symbol.iterator](){yield this.x,yield this.y}},ln=class{constructor(e=0,t=0,n=0,s=1){this.isQuaternion=!0,this._x=e,this._y=t,this._z=n,this._w=s}static slerpFlat(e,t,n,s,r,a,o){let l=n[s+0],c=n[s+1],h=n[s+2],u=n[s+3],d=r[a+0],f=r[a+1],m=r[a+2],b=r[a+3];if(u!==b||l!==d||c!==f||h!==m){let g=l*d+c*f+h*m+u*b;g<0&&(d=-d,f=-f,m=-m,b=-b,g=-g);let p=1-o;if(g<.9995){let v=Math.acos(g),S=Math.sin(v);p=Math.sin(p*v)/S,o=Math.sin(o*v)/S,l=l*p+d*o,c=c*p+f*o,h=h*p+m*o,u=u*p+b*o}else{l=l*p+d*o,c=c*p+f*o,h=h*p+m*o,u=u*p+b*o;let v=1/Math.sqrt(l*l+c*c+h*h+u*u);l*=v,c*=v,h*=v,u*=v}}e[t]=l,e[t+1]=c,e[t+2]=h,e[t+3]=u}static multiplyQuaternionsFlat(e,t,n,s,r,a){let o=n[s],l=n[s+1],c=n[s+2],h=n[s+3],u=r[a],d=r[a+1],f=r[a+2],m=r[a+3];return e[t]=o*m+h*u+l*f-c*d,e[t+1]=l*m+h*d+c*u-o*f,e[t+2]=c*m+h*f+o*d-l*u,e[t+3]=h*m-o*u-l*d-c*f,e}get x(){return this._x}set x(e){this._x=e,this._onChangeCallback()}get y(){return this._y}set y(e){this._y=e,this._onChangeCallback()}get z(){return this._z}set z(e){this._z=e,this._onChangeCallback()}get w(){return this._w}set w(e){this._w=e,this._onChangeCallback()}set(e,t,n,s){return this._x=e,this._y=t,this._z=n,this._w=s,this._onChangeCallback(),this}clone(){return new this.constructor(this._x,this._y,this._z,this._w)}copy(e){return this._x=e.x,this._y=e.y,this._z=e.z,this._w=e.w,this._onChangeCallback(),this}setFromEuler(e,t=!0){let n=e._x,s=e._y,r=e._z,a=e._order,o=Math.cos,l=Math.sin,c=o(n/2),h=o(s/2),u=o(r/2),d=l(n/2),f=l(s/2),m=l(r/2);switch(a){case"XYZ":this._x=d*h*u+c*f*m,this._y=c*f*u-d*h*m,this._z=c*h*m+d*f*u,this._w=c*h*u-d*f*m;break;case"YXZ":this._x=d*h*u+c*f*m,this._y=c*f*u-d*h*m,this._z=c*h*m-d*f*u,this._w=c*h*u+d*f*m;break;case"ZXY":this._x=d*h*u-c*f*m,this._y=c*f*u+d*h*m,this._z=c*h*m+d*f*u,this._w=c*h*u-d*f*m;break;case"ZYX":this._x=d*h*u-c*f*m,this._y=c*f*u+d*h*m,this._z=c*h*m-d*f*u,this._w=c*h*u+d*f*m;break;case"YZX":this._x=d*h*u+c*f*m,this._y=c*f*u+d*h*m,this._z=c*h*m-d*f*u,this._w=c*h*u-d*f*m;break;case"XZY":this._x=d*h*u-c*f*m,this._y=c*f*u-d*h*m,this._z=c*h*m+d*f*u,this._w=c*h*u+d*f*m;break;default:st("Quaternion: .setFromEuler() encountered an unknown order: "+a)}return t===!0&&this._onChangeCallback(),this}setFromAxisAngle(e,t){let n=t/2,s=Math.sin(n);return this._x=e.x*s,this._y=e.y*s,this._z=e.z*s,this._w=Math.cos(n),this._onChangeCallback(),this}setFromRotationMatrix(e){let t=e.elements,n=t[0],s=t[4],r=t[8],a=t[1],o=t[5],l=t[9],c=t[2],h=t[6],u=t[10],d=n+o+u;if(d>0){let f=.5/Math.sqrt(d+1);this._w=.25/f,this._x=(h-l)*f,this._y=(r-c)*f,this._z=(a-s)*f}else if(n>o&&n>u){let f=2*Math.sqrt(1+n-o-u);this._w=(h-l)/f,this._x=.25*f,this._y=(s+a)/f,this._z=(r+c)/f}else if(o>u){let f=2*Math.sqrt(1+o-n-u);this._w=(r-c)/f,this._x=(s+a)/f,this._y=.25*f,this._z=(l+h)/f}else{let f=2*Math.sqrt(1+u-n-o);this._w=(a-s)/f,this._x=(r+c)/f,this._y=(l+h)/f,this._z=.25*f}return this._onChangeCallback(),this}setFromUnitVectors(e,t){let n=e.dot(t)+1;return n<1e-8?(n=0,Math.abs(e.x)>Math.abs(e.z)?(this._x=-e.y,this._y=e.x,this._z=0,this._w=n):(this._x=0,this._y=-e.z,this._z=e.y,this._w=n)):(this._x=e.y*t.z-e.z*t.y,this._y=e.z*t.x-e.x*t.z,this._z=e.x*t.y-e.y*t.x,this._w=n),this.normalize()}angleTo(e){return 2*Math.acos(Math.abs(_t(this.dot(e),-1,1)))}rotateTowards(e,t){let n=this.angleTo(e);if(n===0)return this;let s=Math.min(1,t/n);return this.slerp(e,s),this}identity(){return this.set(0,0,0,1)}invert(){return this.conjugate()}conjugate(){return this._x*=-1,this._y*=-1,this._z*=-1,this._onChangeCallback(),this}dot(e){return this._x*e._x+this._y*e._y+this._z*e._z+this._w*e._w}lengthSq(){return this._x*this._x+this._y*this._y+this._z*this._z+this._w*this._w}length(){return Math.sqrt(this._x*this._x+this._y*this._y+this._z*this._z+this._w*this._w)}normalize(){let e=this.length();return e===0?(this._x=0,this._y=0,this._z=0,this._w=1):(e=1/e,this._x=this._x*e,this._y=this._y*e,this._z=this._z*e,this._w=this._w*e),this._onChangeCallback(),this}multiply(e){return this.multiplyQuaternions(this,e)}premultiply(e){return this.multiplyQuaternions(e,this)}multiplyQuaternions(e,t){let n=e._x,s=e._y,r=e._z,a=e._w,o=t._x,l=t._y,c=t._z,h=t._w;return this._x=n*h+a*o+s*c-r*l,this._y=s*h+a*l+r*o-n*c,this._z=r*h+a*c+n*l-s*o,this._w=a*h-n*o-s*l-r*c,this._onChangeCallback(),this}slerp(e,t){let n=e._x,s=e._y,r=e._z,a=e._w,o=this.dot(e);o<0&&(n=-n,s=-s,r=-r,a=-a,o=-o);let l=1-t;if(o<.9995){let c=Math.acos(o),h=Math.sin(c);l=Math.sin(l*c)/h,t=Math.sin(t*c)/h,this._x=this._x*l+n*t,this._y=this._y*l+s*t,this._z=this._z*l+r*t,this._w=this._w*l+a*t,this._onChangeCallback()}else this._x=this._x*l+n*t,this._y=this._y*l+s*t,this._z=this._z*l+r*t,this._w=this._w*l+a*t,this.normalize();return this}slerpQuaternions(e,t,n){return this.copy(e).slerp(t,n)}random(){let e=2*Math.PI*Math.random(),t=2*Math.PI*Math.random(),n=Math.random(),s=Math.sqrt(1-n),r=Math.sqrt(n);return this.set(s*Math.sin(e),s*Math.cos(e),r*Math.sin(t),r*Math.cos(t))}equals(e){return e._x===this._x&&e._y===this._y&&e._z===this._z&&e._w===this._w}fromArray(e,t=0){return this._x=e[t],this._y=e[t+1],this._z=e[t+2],this._w=e[t+3],this._onChangeCallback(),this}toArray(e=[],t=0){return e[t]=this._x,e[t+1]=this._y,e[t+2]=this._z,e[t+3]=this._w,e}fromBufferAttribute(e,t){return this._x=e.getX(t),this._y=e.getY(t),this._z=e.getZ(t),this._w=e.getW(t),this._onChangeCallback(),this}toJSON(){return this.toArray()}_onChange(e){return this._onChangeCallback=e,this}_onChangeCallback(){}*[Symbol.iterator](){yield this._x,yield this._y,yield this._z,yield this._w}},z=class i{static{i.prototype.isVector3=!0}constructor(e=0,t=0,n=0){this.x=e,this.y=t,this.z=n}set(e,t,n){return n===void 0&&(n=this.z),this.x=e,this.y=t,this.z=n,this}setScalar(e){return this.x=e,this.y=e,this.z=e,this}setX(e){return this.x=e,this}setY(e){return this.y=e,this}setZ(e){return this.z=e,this}setComponent(e,t){switch(e){case 0:this.x=t;break;case 1:this.y=t;break;case 2:this.z=t;break;default:throw new Error("THREE.Vector3: index is out of range: "+e)}return this}getComponent(e){switch(e){case 0:return this.x;case 1:return this.y;case 2:return this.z;default:throw new Error("THREE.Vector3: index is out of range: "+e)}}clone(){return new this.constructor(this.x,this.y,this.z)}copy(e){return this.x=e.x,this.y=e.y,this.z=e.z,this}add(e){return this.x+=e.x,this.y+=e.y,this.z+=e.z,this}addScalar(e){return this.x+=e,this.y+=e,this.z+=e,this}addVectors(e,t){return this.x=e.x+t.x,this.y=e.y+t.y,this.z=e.z+t.z,this}addScaledVector(e,t){return this.x+=e.x*t,this.y+=e.y*t,this.z+=e.z*t,this}sub(e){return this.x-=e.x,this.y-=e.y,this.z-=e.z,this}subScalar(e){return this.x-=e,this.y-=e,this.z-=e,this}subVectors(e,t){return this.x=e.x-t.x,this.y=e.y-t.y,this.z=e.z-t.z,this}multiply(e){return this.x*=e.x,this.y*=e.y,this.z*=e.z,this}multiplyScalar(e){return this.x*=e,this.y*=e,this.z*=e,this}multiplyVectors(e,t){return this.x=e.x*t.x,this.y=e.y*t.y,this.z=e.z*t.z,this}applyEuler(e){return this.applyQuaternion(Qu.setFromEuler(e))}applyAxisAngle(e,t){return this.applyQuaternion(Qu.setFromAxisAngle(e,t))}applyMatrix3(e){let t=this.x,n=this.y,s=this.z,r=e.elements;return this.x=r[0]*t+r[3]*n+r[6]*s,this.y=r[1]*t+r[4]*n+r[7]*s,this.z=r[2]*t+r[5]*n+r[8]*s,this}applyNormalMatrix(e){return this.applyMatrix3(e).normalize()}applyMatrix4(e){let t=this.x,n=this.y,s=this.z,r=e.elements,a=1/(r[3]*t+r[7]*n+r[11]*s+r[15]);return this.x=(r[0]*t+r[4]*n+r[8]*s+r[12])*a,this.y=(r[1]*t+r[5]*n+r[9]*s+r[13])*a,this.z=(r[2]*t+r[6]*n+r[10]*s+r[14])*a,this}applyQuaternion(e){let t=this.x,n=this.y,s=this.z,r=e.x,a=e.y,o=e.z,l=e.w,c=2*(a*s-o*n),h=2*(o*t-r*s),u=2*(r*n-a*t);return this.x=t+l*c+a*u-o*h,this.y=n+l*h+o*c-r*u,this.z=s+l*u+r*h-a*c,this}project(e){return this.applyMatrix4(e.matrixWorldInverse).applyMatrix4(e.projectionMatrix)}unproject(e){return this.applyMatrix4(e.projectionMatrixInverse).applyMatrix4(e.matrixWorld)}transformDirection(e){let t=this.x,n=this.y,s=this.z,r=e.elements;return this.x=r[0]*t+r[4]*n+r[8]*s,this.y=r[1]*t+r[5]*n+r[9]*s,this.z=r[2]*t+r[6]*n+r[10]*s,this.normalize()}divide(e){return this.x/=e.x,this.y/=e.y,this.z/=e.z,this}divideScalar(e){return this.multiplyScalar(1/e)}min(e){return this.x=Math.min(this.x,e.x),this.y=Math.min(this.y,e.y),this.z=Math.min(this.z,e.z),this}max(e){return this.x=Math.max(this.x,e.x),this.y=Math.max(this.y,e.y),this.z=Math.max(this.z,e.z),this}clamp(e,t){return this.x=_t(this.x,e.x,t.x),this.y=_t(this.y,e.y,t.y),this.z=_t(this.z,e.z,t.z),this}clampScalar(e,t){return this.x=_t(this.x,e,t),this.y=_t(this.y,e,t),this.z=_t(this.z,e,t),this}clampLength(e,t){let n=this.length();return this.divideScalar(n||1).multiplyScalar(_t(n,e,t))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this.z=Math.floor(this.z),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this.z=Math.ceil(this.z),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this.z=Math.round(this.z),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this.z=Math.trunc(this.z),this}negate(){return this.x=-this.x,this.y=-this.y,this.z=-this.z,this}dot(e){return this.x*e.x+this.y*e.y+this.z*e.z}lengthSq(){return this.x*this.x+this.y*this.y+this.z*this.z}length(){return Math.sqrt(this.x*this.x+this.y*this.y+this.z*this.z)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)+Math.abs(this.z)}normalize(){return this.divideScalar(this.length()||1)}setLength(e){return this.normalize().multiplyScalar(e)}lerp(e,t){return this.x+=(e.x-this.x)*t,this.y+=(e.y-this.y)*t,this.z+=(e.z-this.z)*t,this}lerpVectors(e,t,n){return this.x=e.x+(t.x-e.x)*n,this.y=e.y+(t.y-e.y)*n,this.z=e.z+(t.z-e.z)*n,this}cross(e){return this.crossVectors(this,e)}crossVectors(e,t){let n=e.x,s=e.y,r=e.z,a=t.x,o=t.y,l=t.z;return this.x=s*l-r*o,this.y=r*a-n*l,this.z=n*o-s*a,this}projectOnVector(e){let t=e.lengthSq();if(t===0)return this.set(0,0,0);let n=e.dot(this)/t;return this.copy(e).multiplyScalar(n)}projectOnPlane(e){return Al.copy(this).projectOnVector(e),this.sub(Al)}reflect(e){return this.sub(Al.copy(e).multiplyScalar(2*this.dot(e)))}angleTo(e){let t=Math.sqrt(this.lengthSq()*e.lengthSq());if(t===0)return Math.PI/2;let n=this.dot(e)/t;return Math.acos(_t(n,-1,1))}distanceTo(e){return Math.sqrt(this.distanceToSquared(e))}distanceToSquared(e){let t=this.x-e.x,n=this.y-e.y,s=this.z-e.z;return t*t+n*n+s*s}manhattanDistanceTo(e){return Math.abs(this.x-e.x)+Math.abs(this.y-e.y)+Math.abs(this.z-e.z)}setFromSpherical(e){return this.setFromSphericalCoords(e.radius,e.phi,e.theta)}setFromSphericalCoords(e,t,n){let s=Math.sin(t)*e;return this.x=s*Math.sin(n),this.y=Math.cos(t)*e,this.z=s*Math.cos(n),this}setFromCylindrical(e){return this.setFromCylindricalCoords(e.radius,e.theta,e.y)}setFromCylindricalCoords(e,t,n){return this.x=e*Math.sin(t),this.y=n,this.z=e*Math.cos(t),this}setFromMatrixPosition(e){let t=e.elements;return this.x=t[12],this.y=t[13],this.z=t[14],this}setFromMatrixScale(e){let t=this.setFromMatrixColumn(e,0).length(),n=this.setFromMatrixColumn(e,1).length(),s=this.setFromMatrixColumn(e,2).length();return this.x=t,this.y=n,this.z=s,this}setFromMatrixColumn(e,t){return this.fromArray(e.elements,t*4)}setFromMatrix3Column(e,t){return this.fromArray(e.elements,t*3)}setFromEuler(e){return this.x=e._x,this.y=e._y,this.z=e._z,this}setFromColor(e){return this.x=e.r,this.y=e.g,this.z=e.b,this}equals(e){return e.x===this.x&&e.y===this.y&&e.z===this.z}fromArray(e,t=0){return this.x=e[t],this.y=e[t+1],this.z=e[t+2],this}toArray(e=[],t=0){return e[t]=this.x,e[t+1]=this.y,e[t+2]=this.z,e}fromBufferAttribute(e,t){return this.x=e.getX(t),this.y=e.getY(t),this.z=e.getZ(t),this}random(){return this.x=Math.random(),this.y=Math.random(),this.z=Math.random(),this}randomDirection(){let e=Math.random()*Math.PI*2,t=Math.random()*2-1,n=Math.sqrt(1-t*t);return this.x=n*Math.cos(e),this.y=t,this.z=n*Math.sin(e),this}*[Symbol.iterator](){yield this.x,yield this.y,yield this.z}},Al=new z,Qu=new ln,pt=class i{static{i.prototype.isMatrix3=!0}constructor(e,t,n,s,r,a,o,l,c){this.elements=[1,0,0,0,1,0,0,0,1],e!==void 0&&this.set(e,t,n,s,r,a,o,l,c)}set(e,t,n,s,r,a,o,l,c){let h=this.elements;return h[0]=e,h[1]=s,h[2]=o,h[3]=t,h[4]=r,h[5]=l,h[6]=n,h[7]=a,h[8]=c,this}identity(){return this.set(1,0,0,0,1,0,0,0,1),this}copy(e){let t=this.elements,n=e.elements;return t[0]=n[0],t[1]=n[1],t[2]=n[2],t[3]=n[3],t[4]=n[4],t[5]=n[5],t[6]=n[6],t[7]=n[7],t[8]=n[8],this}extractBasis(e,t,n){return e.setFromMatrix3Column(this,0),t.setFromMatrix3Column(this,1),n.setFromMatrix3Column(this,2),this}setFromMatrix4(e){let t=e.elements;return this.set(t[0],t[4],t[8],t[1],t[5],t[9],t[2],t[6],t[10]),this}multiply(e){return this.multiplyMatrices(this,e)}premultiply(e){return this.multiplyMatrices(e,this)}multiplyMatrices(e,t){let n=e.elements,s=t.elements,r=this.elements,a=n[0],o=n[3],l=n[6],c=n[1],h=n[4],u=n[7],d=n[2],f=n[5],m=n[8],b=s[0],g=s[3],p=s[6],v=s[1],S=s[4],x=s[7],M=s[2],w=s[5],R=s[8];return r[0]=a*b+o*v+l*M,r[3]=a*g+o*S+l*w,r[6]=a*p+o*x+l*R,r[1]=c*b+h*v+u*M,r[4]=c*g+h*S+u*w,r[7]=c*p+h*x+u*R,r[2]=d*b+f*v+m*M,r[5]=d*g+f*S+m*w,r[8]=d*p+f*x+m*R,this}multiplyScalar(e){let t=this.elements;return t[0]*=e,t[3]*=e,t[6]*=e,t[1]*=e,t[4]*=e,t[7]*=e,t[2]*=e,t[5]*=e,t[8]*=e,this}determinant(){let e=this.elements,t=e[0],n=e[1],s=e[2],r=e[3],a=e[4],o=e[5],l=e[6],c=e[7],h=e[8];return t*a*h-t*o*c-n*r*h+n*o*l+s*r*c-s*a*l}invert(){let e=this.elements,t=e[0],n=e[1],s=e[2],r=e[3],a=e[4],o=e[5],l=e[6],c=e[7],h=e[8],u=h*a-o*c,d=o*l-h*r,f=c*r-a*l,m=t*u+n*d+s*f;if(m===0)return this.set(0,0,0,0,0,0,0,0,0);let b=1/m;return e[0]=u*b,e[1]=(s*c-h*n)*b,e[2]=(o*n-s*a)*b,e[3]=d*b,e[4]=(h*t-s*l)*b,e[5]=(s*r-o*t)*b,e[6]=f*b,e[7]=(n*l-c*t)*b,e[8]=(a*t-n*r)*b,this}transpose(){let e,t=this.elements;return e=t[1],t[1]=t[3],t[3]=e,e=t[2],t[2]=t[6],t[6]=e,e=t[5],t[5]=t[7],t[7]=e,this}getNormalMatrix(e){return this.setFromMatrix4(e).invert().transpose()}transposeIntoArray(e){let t=this.elements;return e[0]=t[0],e[1]=t[3],e[2]=t[6],e[3]=t[1],e[4]=t[4],e[5]=t[7],e[6]=t[2],e[7]=t[5],e[8]=t[8],this}setUvTransform(e,t,n,s,r,a,o){let l=Math.cos(r),c=Math.sin(r);return this.set(n*l,n*c,-n*(l*a+c*o)+a+e,-s*c,s*l,-s*(-c*a+l*o)+o+t,0,0,1),this}scale(e,t){return ys("Matrix3: .scale() is deprecated. Use .makeScale() instead."),this.premultiply(Rl.makeScale(e,t)),this}rotate(e){return ys("Matrix3: .rotate() is deprecated. Use .makeRotation() instead."),this.premultiply(Rl.makeRotation(-e)),this}translate(e,t){return ys("Matrix3: .translate() is deprecated. Use .makeTranslation() instead."),this.premultiply(Rl.makeTranslation(e,t)),this}makeTranslation(e,t){return e.isVector2?this.set(1,0,e.x,0,1,e.y,0,0,1):this.set(1,0,e,0,1,t,0,0,1),this}makeRotation(e){let t=Math.cos(e),n=Math.sin(e);return this.set(t,-n,0,n,t,0,0,0,1),this}makeScale(e,t){return this.set(e,0,0,0,t,0,0,0,1),this}equals(e){let t=this.elements,n=e.elements;for(let s=0;s<9;s++)if(t[s]!==n[s])return!1;return!0}fromArray(e,t=0){for(let n=0;n<9;n++)this.elements[n]=e[n+t];return this}toArray(e=[],t=0){let n=this.elements;return e[t]=n[0],e[t+1]=n[1],e[t+2]=n[2],e[t+3]=n[3],e[t+4]=n[4],e[t+5]=n[5],e[t+6]=n[6],e[t+7]=n[7],e[t+8]=n[8],e}clone(){return new this.constructor().fromArray(this.elements)}},Rl=new pt,ed=new pt().set(.4123908,.3575843,.1804808,.212639,.7151687,.0721923,.0193308,.1191948,.9505322),td=new pt().set(3.2409699,-1.5373832,-.4986108,-.9692436,1.8759675,.0415551,.0556301,-.203977,1.0569715);function mm(){let i={enabled:!0,workingColorSpace:Rn,spaces:{},convert:function(s,r,a){return this.enabled===!1||r===a||!r||!a||(this.spaces[r].transfer===Pt&&(s.r=Fi(s.r),s.g=Fi(s.g),s.b=Fi(s.b)),this.spaces[r].primaries!==this.spaces[a].primaries&&(s.applyMatrix3(this.spaces[r].toXYZ),s.applyMatrix3(this.spaces[a].fromXYZ)),this.spaces[a].transfer===Pt&&(s.r=ar(s.r),s.g=ar(s.g),s.b=ar(s.b))),s},workingToColorSpace:function(s,r){return this.convert(s,this.workingColorSpace,r)},colorSpaceToWorking:function(s,r){return this.convert(s,r,this.workingColorSpace)},getPrimaries:function(s){return this.spaces[s].primaries},getTransfer:function(s){return s===ji?sa:this.spaces[s].transfer},getToneMappingMode:function(s){return this.spaces[s].outputColorSpaceConfig.toneMappingMode||"standard"},getLuminanceCoefficients:function(s,r=this.workingColorSpace){return s.fromArray(this.spaces[r].luminanceCoefficients)},define:function(s){Object.assign(this.spaces,s)},_getMatrix:function(s,r,a){return s.copy(this.spaces[r].toXYZ).multiply(this.spaces[a].fromXYZ)},_getDrawingBufferColorSpace:function(s){return this.spaces[s].outputColorSpaceConfig.drawingBufferColorSpace},_getUnpackColorSpace:function(s=this.workingColorSpace){return this.spaces[s].workingColorSpaceConfig.unpackColorSpace},fromWorkingColorSpace:function(s,r){return ys("ColorManagement: .fromWorkingColorSpace() has been renamed to .workingToColorSpace()."),i.workingToColorSpace(s,r)},toWorkingColorSpace:function(s,r){return ys("ColorManagement: .toWorkingColorSpace() has been renamed to .colorSpaceToWorking()."),i.colorSpaceToWorking(s,r)}},e=[.64,.33,.3,.6,.15,.06],t=[.2126,.7152,.0722],n=[.3127,.329];return i.define({[Rn]:{primaries:e,whitePoint:n,transfer:sa,toXYZ:ed,fromXYZ:td,luminanceCoefficients:t,workingColorSpaceConfig:{unpackColorSpace:Kt},outputColorSpaceConfig:{drawingBufferColorSpace:Kt}},[Kt]:{primaries:e,whitePoint:n,transfer:Pt,toXYZ:ed,fromXYZ:td,luminanceCoefficients:t,outputColorSpaceConfig:{drawingBufferColorSpace:Kt}}}),i}var vt=mm();function Fi(i){return i<.04045?i*.0773993808:Math.pow(i*.9478672986+.0521327014,2.4)}function ar(i){return i<.0031308?i*12.92:1.055*Math.pow(i,.41666)-.055}var js,Wo=class{static getDataURL(e,t="image/png"){if(/^data:/i.test(e.src)||typeof HTMLCanvasElement>"u")return e.src;let n;if(e instanceof HTMLCanvasElement)n=e;else{js===void 0&&(js=hr("canvas")),js.width=e.width,js.height=e.height;let s=js.getContext("2d");e instanceof ImageData?s.putImageData(e,0,0):s.drawImage(e,0,0,e.width,e.height),n=js}return n.toDataURL(t)}static sRGBToLinear(e){if(typeof HTMLImageElement<"u"&&e instanceof HTMLImageElement||typeof HTMLCanvasElement<"u"&&e instanceof HTMLCanvasElement||typeof ImageBitmap<"u"&&e instanceof ImageBitmap){let t=hr("canvas");t.width=e.width,t.height=e.height;let n=t.getContext("2d");n.drawImage(e,0,0,e.width,e.height);let s=n.getImageData(0,0,e.width,e.height),r=s.data;for(let a=0;a<r.length;a++)r[a]=Fi(r[a]/255)*255;return n.putImageData(s,0,0),t}else if(e.data){let t=e.data.slice(0);for(let n=0;n<t.length;n++)t instanceof Uint8Array||t instanceof Uint8ClampedArray?t[n]=Math.floor(Fi(t[n]/255)*255):t[n]=Fi(t[n]);return{data:t,width:e.width,height:e.height}}else return st("ImageUtils.sRGBToLinear(): Unsupported image type. No color space conversion applied."),e}},gm=0,dr=class{constructor(e=null){this.isTextureSource=!0,Object.defineProperty(this,"id",{value:gm++}),this.uuid=Yn(),this.data=e,this.dataReady=!0,this.version=0}getSize(e){let t=this.data;return typeof HTMLVideoElement<"u"&&t instanceof HTMLVideoElement?e.set(t.videoWidth,t.videoHeight,0):typeof VideoFrame<"u"&&t instanceof VideoFrame?e.set(t.displayWidth,t.displayHeight,0):t!==null?e.set(t.width,t.height,t.depth||0):e.set(0,0,0),e}set needsUpdate(e){e===!0&&this.version++}toJSON(e){let t=e===void 0||typeof e=="string";if(!t&&e.images[this.uuid]!==void 0)return e.images[this.uuid];let n={uuid:this.uuid,url:""},s=this.data;if(s!==null){let r;if(Array.isArray(s)){r=[];for(let a=0,o=s.length;a<o;a++)s[a].isDataTexture?r.push(Cl(s[a].image)):r.push(Cl(s[a]))}else r=Cl(s);n.url=r}return t||(e.images[this.uuid]=n),n}};function Cl(i){return typeof HTMLImageElement<"u"&&i instanceof HTMLImageElement||typeof HTMLCanvasElement<"u"&&i instanceof HTMLCanvasElement||typeof ImageBitmap<"u"&&i instanceof ImageBitmap?Wo.getDataURL(i):i.data?{data:Array.from(i.data),width:i.width,height:i.height,type:i.data.constructor.name}:(st("Texture: Unable to serialize Texture."),{})}var _m=0,Pl=new z,rn=class i extends ii{constructor(e=i.DEFAULT_IMAGE,t=i.DEFAULT_MAPPING,n=Kn,s=Kn,r=qt,a=ai,o=Wn,l=Fn,c=i.DEFAULT_ANISOTROPY,h=ji){super(),this.isTexture=!0,Object.defineProperty(this,"id",{value:_m++}),this.uuid=Yn(),this.name="",this.source=new dr(e),this.mipmaps=[],this.mapping=t,this.channel=0,this.wrapS=n,this.wrapT=s,this.magFilter=r,this.minFilter=a,this.anisotropy=c,this.format=o,this.internalFormat=null,this.type=l,this.offset=new Ee(0,0),this.repeat=new Ee(1,1),this.center=new Ee(0,0),this.rotation=0,this.matrixAutoUpdate=!0,this.matrix=new pt,this.generateMipmaps=!0,this.premultiplyAlpha=!1,this.flipY=!0,this.unpackAlignment=4,this.colorSpace=h,this.userData={},this.updateRanges=[],this.version=0,this.onUpdate=null,this.renderTarget=null,this.isRenderTargetTexture=!1,this.isArrayTexture=!!(e&&e.depth&&e.depth>1),this.pmremVersion=0,this.normalized=!1}get width(){return this.source.getSize(Pl).x}get height(){return this.source.getSize(Pl).y}get depth(){return this.source.getSize(Pl).z}get image(){return this.source.data}set image(e){this.source.data=e}updateMatrix(){this.matrix.setUvTransform(this.offset.x,this.offset.y,this.repeat.x,this.repeat.y,this.rotation,this.center.x,this.center.y)}addUpdateRange(e,t){this.updateRanges.push({start:e,count:t})}clearUpdateRanges(){this.updateRanges.length=0}clone(){return new this.constructor().copy(this)}copy(e){return this.name=e.name,this.source=e.source,this.mipmaps=e.mipmaps.slice(0),this.mapping=e.mapping,this.channel=e.channel,this.wrapS=e.wrapS,this.wrapT=e.wrapT,this.magFilter=e.magFilter,this.minFilter=e.minFilter,this.anisotropy=e.anisotropy,this.format=e.format,this.internalFormat=e.internalFormat,this.type=e.type,this.normalized=e.normalized,this.offset.copy(e.offset),this.repeat.copy(e.repeat),this.center.copy(e.center),this.rotation=e.rotation,this.matrixAutoUpdate=e.matrixAutoUpdate,this.matrix.copy(e.matrix),this.generateMipmaps=e.generateMipmaps,this.premultiplyAlpha=e.premultiplyAlpha,this.flipY=e.flipY,this.unpackAlignment=e.unpackAlignment,this.colorSpace=e.colorSpace,this.renderTarget=e.renderTarget,this.isRenderTargetTexture=e.isRenderTargetTexture,this.isArrayTexture=e.isArrayTexture,this.userData=JSON.parse(JSON.stringify(e.userData)),this.needsUpdate=!0,this}setValues(e){for(let t in e){let n=e[t];if(n===void 0){st(`Texture.setValues(): parameter '${t}' has value of undefined.`);continue}let s=this[t];if(s===void 0){st(`Texture.setValues(): property '${t}' does not exist.`);continue}s&&n&&s.isVector2&&n.isVector2||s&&n&&s.isVector3&&n.isVector3||s&&n&&s.isMatrix3&&n.isMatrix3?s.copy(n):this[t]=n}}toJSON(e){let t=e===void 0||typeof e=="string";if(!t&&e.textures[this.uuid]!==void 0)return e.textures[this.uuid];let n={metadata:{version:4.7,type:"Texture",generator:"Texture.toJSON"},uuid:this.uuid,name:this.name,image:this.source.toJSON(e).uuid,mapping:this.mapping,channel:this.channel,repeat:[this.repeat.x,this.repeat.y],offset:[this.offset.x,this.offset.y],center:[this.center.x,this.center.y],rotation:this.rotation,wrap:[this.wrapS,this.wrapT],format:this.format,internalFormat:this.internalFormat,type:this.type,normalized:this.normalized,colorSpace:this.colorSpace,minFilter:this.minFilter,magFilter:this.magFilter,anisotropy:this.anisotropy,flipY:this.flipY,generateMipmaps:this.generateMipmaps,premultiplyAlpha:this.premultiplyAlpha,unpackAlignment:this.unpackAlignment};return Object.keys(this.userData).length>0&&(n.userData=this.userData),t||(e.textures[this.uuid]=n),n}dispose(){this.dispatchEvent({type:"dispose"})}transformUv(e){if(this.mapping!==Ph)return e;if(e.applyMatrix3(this.matrix),e.x<0||e.x>1)switch(this.wrapS){case mi:e.x=e.x-Math.floor(e.x);break;case Kn:e.x=e.x<0?0:1;break;case cr:Math.abs(Math.floor(e.x)%2)===1?e.x=Math.ceil(e.x)-e.x:e.x=e.x-Math.floor(e.x);break}if(e.y<0||e.y>1)switch(this.wrapT){case mi:e.y=e.y-Math.floor(e.y);break;case Kn:e.y=e.y<0?0:1;break;case cr:Math.abs(Math.floor(e.y)%2)===1?e.y=Math.ceil(e.y)-e.y:e.y=e.y-Math.floor(e.y);break}return this.flipY&&(e.y=1-e.y),e}set needsUpdate(e){e===!0&&(this.version++,this.source.needsUpdate=!0)}set needsPMREMUpdate(e){e===!0&&this.pmremVersion++}};rn.DEFAULT_IMAGE=null;rn.DEFAULT_MAPPING=Ph;rn.DEFAULT_ANISOTROPY=1;var Lt=class i{static{i.prototype.isVector4=!0}constructor(e=0,t=0,n=0,s=1){this.x=e,this.y=t,this.z=n,this.w=s}get width(){return this.z}set width(e){this.z=e}get height(){return this.w}set height(e){this.w=e}set(e,t,n,s){return this.x=e,this.y=t,this.z=n,this.w=s,this}setScalar(e){return this.x=e,this.y=e,this.z=e,this.w=e,this}setX(e){return this.x=e,this}setY(e){return this.y=e,this}setZ(e){return this.z=e,this}setW(e){return this.w=e,this}setComponent(e,t){switch(e){case 0:this.x=t;break;case 1:this.y=t;break;case 2:this.z=t;break;case 3:this.w=t;break;default:throw new Error("THREE.Vector4: index is out of range: "+e)}return this}getComponent(e){switch(e){case 0:return this.x;case 1:return this.y;case 2:return this.z;case 3:return this.w;default:throw new Error("THREE.Vector4: index is out of range: "+e)}}clone(){return new this.constructor(this.x,this.y,this.z,this.w)}copy(e){return this.x=e.x,this.y=e.y,this.z=e.z,this.w=e.w!==void 0?e.w:1,this}add(e){return this.x+=e.x,this.y+=e.y,this.z+=e.z,this.w+=e.w,this}addScalar(e){return this.x+=e,this.y+=e,this.z+=e,this.w+=e,this}addVectors(e,t){return this.x=e.x+t.x,this.y=e.y+t.y,this.z=e.z+t.z,this.w=e.w+t.w,this}addScaledVector(e,t){return this.x+=e.x*t,this.y+=e.y*t,this.z+=e.z*t,this.w+=e.w*t,this}sub(e){return this.x-=e.x,this.y-=e.y,this.z-=e.z,this.w-=e.w,this}subScalar(e){return this.x-=e,this.y-=e,this.z-=e,this.w-=e,this}subVectors(e,t){return this.x=e.x-t.x,this.y=e.y-t.y,this.z=e.z-t.z,this.w=e.w-t.w,this}multiply(e){return this.x*=e.x,this.y*=e.y,this.z*=e.z,this.w*=e.w,this}multiplyScalar(e){return this.x*=e,this.y*=e,this.z*=e,this.w*=e,this}applyMatrix4(e){let t=this.x,n=this.y,s=this.z,r=this.w,a=e.elements;return this.x=a[0]*t+a[4]*n+a[8]*s+a[12]*r,this.y=a[1]*t+a[5]*n+a[9]*s+a[13]*r,this.z=a[2]*t+a[6]*n+a[10]*s+a[14]*r,this.w=a[3]*t+a[7]*n+a[11]*s+a[15]*r,this}divide(e){return this.x/=e.x,this.y/=e.y,this.z/=e.z,this.w/=e.w,this}divideScalar(e){return this.multiplyScalar(1/e)}setAxisAngleFromQuaternion(e){this.w=2*Math.acos(e.w);let t=Math.sqrt(1-e.w*e.w);return t<1e-4?(this.x=1,this.y=0,this.z=0):(this.x=e.x/t,this.y=e.y/t,this.z=e.z/t),this}setAxisAngleFromRotationMatrix(e){let t,n,s,r,l=e.elements,c=l[0],h=l[4],u=l[8],d=l[1],f=l[5],m=l[9],b=l[2],g=l[6],p=l[10];if(Math.abs(h-d)<.01&&Math.abs(u-b)<.01&&Math.abs(m-g)<.01){if(Math.abs(h+d)<.1&&Math.abs(u+b)<.1&&Math.abs(m+g)<.1&&Math.abs(c+f+p-3)<.1)return this.set(1,0,0,0),this;t=Math.PI;let S=(c+1)/2,x=(f+1)/2,M=(p+1)/2,w=(h+d)/4,R=(u+b)/4,y=(m+g)/4;return S>x&&S>M?S<.01?(n=0,s=.707106781,r=.707106781):(n=Math.sqrt(S),s=w/n,r=R/n):x>M?x<.01?(n=.707106781,s=0,r=.707106781):(s=Math.sqrt(x),n=w/s,r=y/s):M<.01?(n=.707106781,s=.707106781,r=0):(r=Math.sqrt(M),n=R/r,s=y/r),this.set(n,s,r,t),this}let v=Math.sqrt((g-m)*(g-m)+(u-b)*(u-b)+(d-h)*(d-h));return Math.abs(v)<.001&&(v=1),this.x=(g-m)/v,this.y=(u-b)/v,this.z=(d-h)/v,this.w=Math.acos((c+f+p-1)/2),this}setFromMatrixPosition(e){let t=e.elements;return this.x=t[12],this.y=t[13],this.z=t[14],this.w=t[15],this}min(e){return this.x=Math.min(this.x,e.x),this.y=Math.min(this.y,e.y),this.z=Math.min(this.z,e.z),this.w=Math.min(this.w,e.w),this}max(e){return this.x=Math.max(this.x,e.x),this.y=Math.max(this.y,e.y),this.z=Math.max(this.z,e.z),this.w=Math.max(this.w,e.w),this}clamp(e,t){return this.x=_t(this.x,e.x,t.x),this.y=_t(this.y,e.y,t.y),this.z=_t(this.z,e.z,t.z),this.w=_t(this.w,e.w,t.w),this}clampScalar(e,t){return this.x=_t(this.x,e,t),this.y=_t(this.y,e,t),this.z=_t(this.z,e,t),this.w=_t(this.w,e,t),this}clampLength(e,t){let n=this.length();return this.divideScalar(n||1).multiplyScalar(_t(n,e,t))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this.z=Math.floor(this.z),this.w=Math.floor(this.w),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this.z=Math.ceil(this.z),this.w=Math.ceil(this.w),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this.z=Math.round(this.z),this.w=Math.round(this.w),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this.z=Math.trunc(this.z),this.w=Math.trunc(this.w),this}negate(){return this.x=-this.x,this.y=-this.y,this.z=-this.z,this.w=-this.w,this}dot(e){return this.x*e.x+this.y*e.y+this.z*e.z+this.w*e.w}lengthSq(){return this.x*this.x+this.y*this.y+this.z*this.z+this.w*this.w}length(){return Math.sqrt(this.x*this.x+this.y*this.y+this.z*this.z+this.w*this.w)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)+Math.abs(this.z)+Math.abs(this.w)}normalize(){return this.divideScalar(this.length()||1)}setLength(e){return this.normalize().multiplyScalar(e)}lerp(e,t){return this.x+=(e.x-this.x)*t,this.y+=(e.y-this.y)*t,this.z+=(e.z-this.z)*t,this.w+=(e.w-this.w)*t,this}lerpVectors(e,t,n){return this.x=e.x+(t.x-e.x)*n,this.y=e.y+(t.y-e.y)*n,this.z=e.z+(t.z-e.z)*n,this.w=e.w+(t.w-e.w)*n,this}equals(e){return e.x===this.x&&e.y===this.y&&e.z===this.z&&e.w===this.w}fromArray(e,t=0){return this.x=e[t],this.y=e[t+1],this.z=e[t+2],this.w=e[t+3],this}toArray(e=[],t=0){return e[t]=this.x,e[t+1]=this.y,e[t+2]=this.z,e[t+3]=this.w,e}fromBufferAttribute(e,t){return this.x=e.getX(t),this.y=e.getY(t),this.z=e.getZ(t),this.w=e.getW(t),this}random(){return this.x=Math.random(),this.y=Math.random(),this.z=Math.random(),this.w=Math.random(),this}*[Symbol.iterator](){yield this.x,yield this.y,yield this.z,yield this.w}},jo=class extends ii{constructor(e=1,t=1,n={}){super(),n=Object.assign({generateMipmaps:!1,internalFormat:null,minFilter:qt,depthBuffer:!0,stencilBuffer:!1,resolveColorBuffer:!0,resolveDepthBuffer:!0,resolveStencilBuffer:!0,storeMultisampledColorBuffer:!0,storeMultisampledDepthBuffer:!0,storeMultisampledStencilBuffer:!0,depthTexture:null,samples:0,count:1,depth:1,multiview:!1,useArrayDepthTexture:!1},n),this.isRenderTarget=!0,this.width=e,this.height=t,this.depth=n.depth,this.scissor=new Lt(0,0,e,t),this.scissorTest=!1,this.viewport=new Lt(0,0,e,t),this.textures=[];let s={width:e,height:t,depth:n.depth},r=new rn(s),a=n.count;for(let o=0;o<a;o++)this.textures[o]=r.clone(),this.textures[o].isRenderTargetTexture=!0,this.textures[o].renderTarget=this;this._setTextureOptions(n),this.depthBuffer=n.depthBuffer,this.stencilBuffer=n.stencilBuffer,this.resolveColorBuffer=n.resolveColorBuffer,this.resolveDepthBuffer=n.resolveDepthBuffer,this.resolveStencilBuffer=n.resolveStencilBuffer,this.storeMultisampledColorBuffer=n.storeMultisampledColorBuffer,this.storeMultisampledDepthBuffer=n.storeMultisampledDepthBuffer,this.storeMultisampledStencilBuffer=n.storeMultisampledStencilBuffer,this._depthTexture=null,this.depthTexture=n.depthTexture,this.samples=n.samples,this.multiview=n.multiview,this.useArrayDepthTexture=n.useArrayDepthTexture}_setTextureOptions(e={}){let t={minFilter:qt,generateMipmaps:!1,flipY:!1,internalFormat:null};e.mapping!==void 0&&(t.mapping=e.mapping),e.wrapS!==void 0&&(t.wrapS=e.wrapS),e.wrapT!==void 0&&(t.wrapT=e.wrapT),e.wrapR!==void 0&&(t.wrapR=e.wrapR),e.magFilter!==void 0&&(t.magFilter=e.magFilter),e.minFilter!==void 0&&(t.minFilter=e.minFilter),e.format!==void 0&&(t.format=e.format),e.type!==void 0&&(t.type=e.type),e.anisotropy!==void 0&&(t.anisotropy=e.anisotropy),e.colorSpace!==void 0&&(t.colorSpace=e.colorSpace),e.flipY!==void 0&&(t.flipY=e.flipY),e.generateMipmaps!==void 0&&(t.generateMipmaps=e.generateMipmaps),e.internalFormat!==void 0&&(t.internalFormat=e.internalFormat);for(let n=0;n<this.textures.length;n++)this.textures[n].setValues(t)}get texture(){return this.textures[0]}set texture(e){this.textures[0]=e}set depthTexture(e){this._depthTexture!==null&&this._depthTexture.renderTarget===this&&(this._depthTexture.renderTarget=null),e!==null&&e.renderTarget===null&&(e.renderTarget=this),this._depthTexture=e}get depthTexture(){return this._depthTexture}setSize(e,t,n=1){if(this.width!==e||this.height!==t||this.depth!==n){this.width=e,this.height=t,this.depth=n;for(let s=0,r=this.textures.length;s<r;s++)this.textures[s].image.width=e,this.textures[s].image.height=t,this.textures[s].image.depth=n,this.textures[s].isData3DTexture!==!0&&(this.textures[s].isArrayTexture=this.textures[s].image.depth>1);this.dispose()}this.viewport.set(0,0,e,t),this.scissor.set(0,0,e,t)}clone(){return new this.constructor().copy(this)}copy(e){this.width=e.width,this.height=e.height,this.depth=e.depth,this.scissor.copy(e.scissor),this.scissorTest=e.scissorTest,this.viewport.copy(e.viewport),this.textures.length=0;for(let t=0,n=e.textures.length;t<n;t++){this.textures[t]=e.textures[t].clone(),this.textures[t].isRenderTargetTexture=!0,this.textures[t].renderTarget=this;let s=Object.assign({},e.textures[t].image);this.textures[t].source=new dr(s)}if(this.depthBuffer=e.depthBuffer,this.stencilBuffer=e.stencilBuffer,this.resolveColorBuffer=e.resolveColorBuffer,this.resolveDepthBuffer=e.resolveDepthBuffer,this.resolveStencilBuffer=e.resolveStencilBuffer,this.storeMultisampledColorBuffer=e.storeMultisampledColorBuffer,this.storeMultisampledDepthBuffer=e.storeMultisampledDepthBuffer,this.storeMultisampledStencilBuffer=e.storeMultisampledStencilBuffer,e.depthTexture!==null)if(e.depthTexture.renderTarget===e){let t=e.depthTexture.clone();t.renderTarget=null,this.depthTexture=t}else this.depthTexture=e.depthTexture;return this.samples=e.samples,this.multiview=e.multiview,this.useArrayDepthTexture=e.useArrayDepthTexture,this}dispose(){this.dispatchEvent({type:"dispose"})}},In=class extends jo{constructor(e=1,t=1,n={}){super(e,t,n),this.isWebGLRenderTarget=!0}},aa=class extends rn{constructor(e=null,t=1,n=1,s=1){super(null),this.isDataArrayTexture=!0,this.image={data:e,width:t,height:n,depth:s},this.magFilter=Yt,this.minFilter=Yt,this.wrapR=Kn,this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1,this.layerUpdates=new Set}copy(e){return super.copy(e),this.wrapR=e.wrapR,this}addLayerUpdate(e){this.layerUpdates.add(e)}clearLayerUpdates(){this.layerUpdates.clear()}};var qo=class extends rn{constructor(e=null,t=1,n=1,s=1){super(null),this.isData3DTexture=!0,this.image={data:e,width:t,height:n,depth:s},this.magFilter=Yt,this.minFilter=Yt,this.wrapR=Kn,this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1}copy(e){return super.copy(e),this.wrapR=e.wrapR,this}};var gt=class i{static{i.prototype.isMatrix4=!0}constructor(e,t,n,s,r,a,o,l,c,h,u,d,f,m,b,g){this.elements=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1],e!==void 0&&this.set(e,t,n,s,r,a,o,l,c,h,u,d,f,m,b,g)}set(e,t,n,s,r,a,o,l,c,h,u,d,f,m,b,g){let p=this.elements;return p[0]=e,p[4]=t,p[8]=n,p[12]=s,p[1]=r,p[5]=a,p[9]=o,p[13]=l,p[2]=c,p[6]=h,p[10]=u,p[14]=d,p[3]=f,p[7]=m,p[11]=b,p[15]=g,this}identity(){return this.set(1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1),this}clone(){return new i().fromArray(this.elements)}copy(e){let t=this.elements,n=e.elements;return t[0]=n[0],t[1]=n[1],t[2]=n[2],t[3]=n[3],t[4]=n[4],t[5]=n[5],t[6]=n[6],t[7]=n[7],t[8]=n[8],t[9]=n[9],t[10]=n[10],t[11]=n[11],t[12]=n[12],t[13]=n[13],t[14]=n[14],t[15]=n[15],this}copyPosition(e){let t=this.elements,n=e.elements;return t[12]=n[12],t[13]=n[13],t[14]=n[14],this}setFromMatrix3(e){let t=e.elements;return this.set(t[0],t[3],t[6],0,t[1],t[4],t[7],0,t[2],t[5],t[8],0,0,0,0,1),this}extractBasis(e,t,n){return this.determinantAffine()===0?(e.set(1,0,0),t.set(0,1,0),n.set(0,0,1),this):(e.setFromMatrixColumn(this,0),t.setFromMatrixColumn(this,1),n.setFromMatrixColumn(this,2),this)}makeBasis(e,t,n){return this.set(e.x,t.x,n.x,0,e.y,t.y,n.y,0,e.z,t.z,n.z,0,0,0,0,1),this}extractRotation(e){if(e.determinantAffine()===0)return this.identity();let t=this.elements,n=e.elements,s=1/qs.setFromMatrixColumn(e,0).length(),r=1/qs.setFromMatrixColumn(e,1).length(),a=1/qs.setFromMatrixColumn(e,2).length();return t[0]=n[0]*s,t[1]=n[1]*s,t[2]=n[2]*s,t[3]=0,t[4]=n[4]*r,t[5]=n[5]*r,t[6]=n[6]*r,t[7]=0,t[8]=n[8]*a,t[9]=n[9]*a,t[10]=n[10]*a,t[11]=0,t[12]=0,t[13]=0,t[14]=0,t[15]=1,this}makeRotationFromEuler(e){let t=this.elements,n=e.x,s=e.y,r=e.z,a=Math.cos(n),o=Math.sin(n),l=Math.cos(s),c=Math.sin(s),h=Math.cos(r),u=Math.sin(r);if(e.order==="XYZ"){let d=a*h,f=a*u,m=o*h,b=o*u;t[0]=l*h,t[4]=-l*u,t[8]=c,t[1]=f+m*c,t[5]=d-b*c,t[9]=-o*l,t[2]=b-d*c,t[6]=m+f*c,t[10]=a*l}else if(e.order==="YXZ"){let d=l*h,f=l*u,m=c*h,b=c*u;t[0]=d+b*o,t[4]=m*o-f,t[8]=a*c,t[1]=a*u,t[5]=a*h,t[9]=-o,t[2]=f*o-m,t[6]=b+d*o,t[10]=a*l}else if(e.order==="ZXY"){let d=l*h,f=l*u,m=c*h,b=c*u;t[0]=d-b*o,t[4]=-a*u,t[8]=m+f*o,t[1]=f+m*o,t[5]=a*h,t[9]=b-d*o,t[2]=-a*c,t[6]=o,t[10]=a*l}else if(e.order==="ZYX"){let d=a*h,f=a*u,m=o*h,b=o*u;t[0]=l*h,t[4]=m*c-f,t[8]=d*c+b,t[1]=l*u,t[5]=b*c+d,t[9]=f*c-m,t[2]=-c,t[6]=o*l,t[10]=a*l}else if(e.order==="YZX"){let d=a*l,f=a*c,m=o*l,b=o*c;t[0]=l*h,t[4]=b-d*u,t[8]=m*u+f,t[1]=u,t[5]=a*h,t[9]=-o*h,t[2]=-c*h,t[6]=f*u+m,t[10]=d-b*u}else if(e.order==="XZY"){let d=a*l,f=a*c,m=o*l,b=o*c;t[0]=l*h,t[4]=-u,t[8]=c*h,t[1]=d*u+b,t[5]=a*h,t[9]=f*u-m,t[2]=m*u-f,t[6]=o*h,t[10]=b*u+d}return t[3]=0,t[7]=0,t[11]=0,t[12]=0,t[13]=0,t[14]=0,t[15]=1,this}makeRotationFromQuaternion(e){return this.compose(bm,e,xm)}lookAt(e,t,n){let s=this.elements;return kn.subVectors(e,t),kn.lengthSq()===0&&(kn.z=1),kn.normalize(),$i.crossVectors(n,kn),$i.lengthSq()===0&&(Math.abs(n.z)===1?kn.x+=1e-4:kn.z+=1e-4,kn.normalize(),$i.crossVectors(n,kn)),$i.normalize(),io.crossVectors(kn,$i),s[0]=$i.x,s[4]=io.x,s[8]=kn.x,s[1]=$i.y,s[5]=io.y,s[9]=kn.y,s[2]=$i.z,s[6]=io.z,s[10]=kn.z,this}multiply(e){return this.multiplyMatrices(this,e)}premultiply(e){return this.multiplyMatrices(e,this)}multiplyMatrices(e,t){let n=e.elements,s=t.elements,r=this.elements,a=n[0],o=n[4],l=n[8],c=n[12],h=n[1],u=n[5],d=n[9],f=n[13],m=n[2],b=n[6],g=n[10],p=n[14],v=n[3],S=n[7],x=n[11],M=n[15],w=s[0],R=s[4],y=s[8],E=s[12],T=s[1],P=s[5],D=s[9],B=s[13],L=s[2],U=s[6],K=s[10],X=s[14],se=s[3],O=s[7],H=s[11],ae=s[15];return r[0]=a*w+o*T+l*L+c*se,r[4]=a*R+o*P+l*U+c*O,r[8]=a*y+o*D+l*K+c*H,r[12]=a*E+o*B+l*X+c*ae,r[1]=h*w+u*T+d*L+f*se,r[5]=h*R+u*P+d*U+f*O,r[9]=h*y+u*D+d*K+f*H,r[13]=h*E+u*B+d*X+f*ae,r[2]=m*w+b*T+g*L+p*se,r[6]=m*R+b*P+g*U+p*O,r[10]=m*y+b*D+g*K+p*H,r[14]=m*E+b*B+g*X+p*ae,r[3]=v*w+S*T+x*L+M*se,r[7]=v*R+S*P+x*U+M*O,r[11]=v*y+S*D+x*K+M*H,r[15]=v*E+S*B+x*X+M*ae,this}multiplyScalar(e){let t=this.elements;return t[0]*=e,t[4]*=e,t[8]*=e,t[12]*=e,t[1]*=e,t[5]*=e,t[9]*=e,t[13]*=e,t[2]*=e,t[6]*=e,t[10]*=e,t[14]*=e,t[3]*=e,t[7]*=e,t[11]*=e,t[15]*=e,this}determinant(){let e=this.elements,t=e[0],n=e[4],s=e[8],r=e[12],a=e[1],o=e[5],l=e[9],c=e[13],h=e[2],u=e[6],d=e[10],f=e[14],m=e[3],b=e[7],g=e[11],p=e[15],v=l*f-c*d,S=o*f-c*u,x=o*d-l*u,M=a*f-c*h,w=a*d-l*h,R=a*u-o*h;return t*(b*v-g*S+p*x)-n*(m*v-g*M+p*w)+s*(m*S-b*M+p*R)-r*(m*x-b*w+g*R)}determinantAffine(){let e=this.elements,t=e[0],n=e[4],s=e[8],r=e[1],a=e[5],o=e[9],l=e[2],c=e[6],h=e[10];return t*(a*h-o*c)-n*(r*h-o*l)+s*(r*c-a*l)}transpose(){let e=this.elements,t;return t=e[1],e[1]=e[4],e[4]=t,t=e[2],e[2]=e[8],e[8]=t,t=e[6],e[6]=e[9],e[9]=t,t=e[3],e[3]=e[12],e[12]=t,t=e[7],e[7]=e[13],e[13]=t,t=e[11],e[11]=e[14],e[14]=t,this}setPosition(e,t,n){let s=this.elements;return e.isVector3?(s[12]=e.x,s[13]=e.y,s[14]=e.z):(s[12]=e,s[13]=t,s[14]=n),this}invert(){let e=this.elements,t=e[0],n=e[1],s=e[2],r=e[3],a=e[4],o=e[5],l=e[6],c=e[7],h=e[8],u=e[9],d=e[10],f=e[11],m=e[12],b=e[13],g=e[14],p=e[15],v=t*o-n*a,S=t*l-s*a,x=t*c-r*a,M=n*l-s*o,w=n*c-r*o,R=s*c-r*l,y=h*b-u*m,E=h*g-d*m,T=h*p-f*m,P=u*g-d*b,D=u*p-f*b,B=d*p-f*g,L=v*B-S*D+x*P+M*T-w*E+R*y;if(L===0)return this.set(0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0);let U=1/L;return e[0]=(o*B-l*D+c*P)*U,e[1]=(s*D-n*B-r*P)*U,e[2]=(b*R-g*w+p*M)*U,e[3]=(d*w-u*R-f*M)*U,e[4]=(l*T-a*B-c*E)*U,e[5]=(t*B-s*T+r*E)*U,e[6]=(g*x-m*R-p*S)*U,e[7]=(h*R-d*x+f*S)*U,e[8]=(a*D-o*T+c*y)*U,e[9]=(n*T-t*D-r*y)*U,e[10]=(m*w-b*x+p*v)*U,e[11]=(u*x-h*w-f*v)*U,e[12]=(o*E-a*P-l*y)*U,e[13]=(t*P-n*E+s*y)*U,e[14]=(b*S-m*M-g*v)*U,e[15]=(h*M-u*S+d*v)*U,this}scale(e){let t=this.elements,n=e.x,s=e.y,r=e.z;return t[0]*=n,t[4]*=s,t[8]*=r,t[1]*=n,t[5]*=s,t[9]*=r,t[2]*=n,t[6]*=s,t[10]*=r,t[3]*=n,t[7]*=s,t[11]*=r,this}getMaxScaleOnAxis(){let e=this.elements,t=e[0]*e[0]+e[1]*e[1]+e[2]*e[2],n=e[4]*e[4]+e[5]*e[5]+e[6]*e[6],s=e[8]*e[8]+e[9]*e[9]+e[10]*e[10];return Math.sqrt(Math.max(t,n,s))}makeTranslation(e,t,n){return e.isVector3?this.set(1,0,0,e.x,0,1,0,e.y,0,0,1,e.z,0,0,0,1):this.set(1,0,0,e,0,1,0,t,0,0,1,n,0,0,0,1),this}makeRotationX(e){let t=Math.cos(e),n=Math.sin(e);return this.set(1,0,0,0,0,t,-n,0,0,n,t,0,0,0,0,1),this}makeRotationY(e){let t=Math.cos(e),n=Math.sin(e);return this.set(t,0,n,0,0,1,0,0,-n,0,t,0,0,0,0,1),this}makeRotationZ(e){let t=Math.cos(e),n=Math.sin(e);return this.set(t,-n,0,0,n,t,0,0,0,0,1,0,0,0,0,1),this}makeRotationAxis(e,t){let n=Math.cos(t),s=Math.sin(t),r=1-n,a=e.x,o=e.y,l=e.z,c=r*a,h=r*o;return this.set(c*a+n,c*o-s*l,c*l+s*o,0,c*o+s*l,h*o+n,h*l-s*a,0,c*l-s*o,h*l+s*a,r*l*l+n,0,0,0,0,1),this}makeScale(e,t,n){return this.set(e,0,0,0,0,t,0,0,0,0,n,0,0,0,0,1),this}makeShear(e,t,n,s,r,a){return this.set(1,n,r,0,e,1,a,0,t,s,1,0,0,0,0,1),this}compose(e,t,n){let s=this.elements,r=t._x,a=t._y,o=t._z,l=t._w,c=r+r,h=a+a,u=o+o,d=r*c,f=r*h,m=r*u,b=a*h,g=a*u,p=o*u,v=l*c,S=l*h,x=l*u,M=n.x,w=n.y,R=n.z;return s[0]=(1-(b+p))*M,s[1]=(f+x)*M,s[2]=(m-S)*M,s[3]=0,s[4]=(f-x)*w,s[5]=(1-(d+p))*w,s[6]=(g+v)*w,s[7]=0,s[8]=(m+S)*R,s[9]=(g-v)*R,s[10]=(1-(d+b))*R,s[11]=0,s[12]=e.x,s[13]=e.y,s[14]=e.z,s[15]=1,this}decompose(e,t,n){let s=this.elements;e.x=s[12],e.y=s[13],e.z=s[14];let r=this.determinantAffine();if(r===0)return n.set(1,1,1),t.identity(),this;let a=qs.set(s[0],s[1],s[2]).length(),o=qs.set(s[4],s[5],s[6]).length(),l=qs.set(s[8],s[9],s[10]).length();r<0&&(a=-a),$n.copy(this);let c=1/a,h=1/o,u=1/l;return $n.elements[0]*=c,$n.elements[1]*=c,$n.elements[2]*=c,$n.elements[4]*=h,$n.elements[5]*=h,$n.elements[6]*=h,$n.elements[8]*=u,$n.elements[9]*=u,$n.elements[10]*=u,t.setFromRotationMatrix($n),n.x=a,n.y=o,n.z=l,this}makePerspective(e,t,n,s,r,a,o=ni,l=!1){let c=this.elements,h=2*r/(t-e),u=2*r/(n-s),d=(t+e)/(t-e),f=(n+s)/(n-s),m,b;if(l)m=r/(a-r),b=a*r/(a-r);else if(o===ni)m=-(a+r)/(a-r),b=-2*a*r/(a-r);else if(o===lr)m=-a/(a-r),b=-a*r/(a-r);else throw new Error("THREE.Matrix4.makePerspective(): Invalid coordinate system: "+o);return c[0]=h,c[4]=0,c[8]=d,c[12]=0,c[1]=0,c[5]=u,c[9]=f,c[13]=0,c[2]=0,c[6]=0,c[10]=m,c[14]=b,c[3]=0,c[7]=0,c[11]=-1,c[15]=0,this}makeOrthographic(e,t,n,s,r,a,o=ni,l=!1){let c=this.elements,h=2/(t-e),u=2/(n-s),d=-(t+e)/(t-e),f=-(n+s)/(n-s),m,b;if(l)m=1/(a-r),b=a/(a-r);else if(o===ni)m=-2/(a-r),b=-(a+r)/(a-r);else if(o===lr)m=-1/(a-r),b=-r/(a-r);else throw new Error("THREE.Matrix4.makeOrthographic(): Invalid coordinate system: "+o);return c[0]=h,c[4]=0,c[8]=0,c[12]=d,c[1]=0,c[5]=u,c[9]=0,c[13]=f,c[2]=0,c[6]=0,c[10]=m,c[14]=b,c[3]=0,c[7]=0,c[11]=0,c[15]=1,this}equals(e){let t=this.elements,n=e.elements;for(let s=0;s<16;s++)if(t[s]!==n[s])return!1;return!0}fromArray(e,t=0){for(let n=0;n<16;n++)this.elements[n]=e[n+t];return this}toArray(e=[],t=0){let n=this.elements;return e[t]=n[0],e[t+1]=n[1],e[t+2]=n[2],e[t+3]=n[3],e[t+4]=n[4],e[t+5]=n[5],e[t+6]=n[6],e[t+7]=n[7],e[t+8]=n[8],e[t+9]=n[9],e[t+10]=n[10],e[t+11]=n[11],e[t+12]=n[12],e[t+13]=n[13],e[t+14]=n[14],e[t+15]=n[15],e}},qs=new z,$n=new gt,bm=new z(0,0,0),xm=new z(1,1,1),$i=new z,io=new z,kn=new z,nd=new gt,id=new ln,_i=class i{constructor(e=0,t=0,n=0,s=i.DEFAULT_ORDER){this.isEuler=!0,this._x=e,this._y=t,this._z=n,this._order=s}get x(){return this._x}set x(e){this._x=e,this._onChangeCallback()}get y(){return this._y}set y(e){this._y=e,this._onChangeCallback()}get z(){return this._z}set z(e){this._z=e,this._onChangeCallback()}get order(){return this._order}set order(e){this._order=e,this._onChangeCallback()}set(e,t,n,s=this._order){return this._x=e,this._y=t,this._z=n,this._order=s,this._onChangeCallback(),this}clone(){return new this.constructor(this._x,this._y,this._z,this._order)}copy(e){return this._x=e._x,this._y=e._y,this._z=e._z,this._order=e._order,this._onChangeCallback(),this}setFromRotationMatrix(e,t=this._order,n=!0){let s=e.elements,r=s[0],a=s[4],o=s[8],l=s[1],c=s[5],h=s[9],u=s[2],d=s[6],f=s[10];switch(t){case"XYZ":this._y=Math.asin(_t(o,-1,1)),Math.abs(o)<.9999999?(this._x=Math.atan2(-h,f),this._z=Math.atan2(-a,r)):(this._x=Math.atan2(d,c),this._z=0);break;case"YXZ":this._x=Math.asin(-_t(h,-1,1)),Math.abs(h)<.9999999?(this._y=Math.atan2(o,f),this._z=Math.atan2(l,c)):(this._y=Math.atan2(-u,r),this._z=0);break;case"ZXY":this._x=Math.asin(_t(d,-1,1)),Math.abs(d)<.9999999?(this._y=Math.atan2(-u,f),this._z=Math.atan2(-a,c)):(this._y=0,this._z=Math.atan2(l,r));break;case"ZYX":this._y=Math.asin(-_t(u,-1,1)),Math.abs(u)<.9999999?(this._x=Math.atan2(d,f),this._z=Math.atan2(l,r)):(this._x=0,this._z=Math.atan2(-a,c));break;case"YZX":this._z=Math.asin(_t(l,-1,1)),Math.abs(l)<.9999999?(this._x=Math.atan2(-h,c),this._y=Math.atan2(-u,r)):(this._x=0,this._y=Math.atan2(o,f));break;case"XZY":this._z=Math.asin(-_t(a,-1,1)),Math.abs(a)<.9999999?(this._x=Math.atan2(d,c),this._y=Math.atan2(o,r)):(this._x=Math.atan2(-h,f),this._y=0);break;default:st("Euler: .setFromRotationMatrix() encountered an unknown order: "+t)}return this._order=t,n===!0&&this._onChangeCallback(),this}setFromQuaternion(e,t,n){return nd.makeRotationFromQuaternion(e),this.setFromRotationMatrix(nd,t,n)}setFromVector3(e,t=this._order){return this.set(e.x,e.y,e.z,t)}reorder(e){return id.setFromEuler(this),this.setFromQuaternion(id,e)}equals(e){return e._x===this._x&&e._y===this._y&&e._z===this._z&&e._order===this._order}fromArray(e){return this._x=e[0],this._y=e[1],this._z=e[2],e[3]!==void 0&&(this._order=e[3]),this._onChangeCallback(),this}toArray(e=[],t=0){return e[t]=this._x,e[t+1]=this._y,e[t+2]=this._z,e[t+3]=this._order,e}_onChange(e){return this._onChangeCallback=e,this}_onChangeCallback(){}*[Symbol.iterator](){yield this._x,yield this._y,yield this._z,yield this._order}};_i.DEFAULT_ORDER="XYZ";var fr=class{constructor(){this.mask=1}set(e){this.mask=(1<<e|0)>>>0}enable(e){this.mask|=1<<e|0}enableAll(){this.mask=-1}toggle(e){this.mask^=1<<e|0}disable(e){this.mask&=~(1<<e|0)}disableAll(){this.mask=0}test(e){return(this.mask&e.mask)!==0}isEnabled(e){return(this.mask&(1<<e|0))!==0}},vm=0,sd=new z,Xs=new ln,Ri=new gt,so=new z,qr=new z,ym=new z,Mm=new ln,rd=new z(1,0,0),ad=new z(0,1,0),od=new z(0,0,1),cd={type:"added"},Sm={type:"removed"},Ks={type:"childadded",child:null},Il={type:"childremoved",child:null},zt=class i extends ii{constructor(){super(),this.isObject3D=!0,Object.defineProperty(this,"id",{value:vm++}),this.uuid=Yn(),this.name="",this.type="Object3D",this.parent=null,this.children=[],this.up=i.DEFAULT_UP.clone();let e=new z,t=new _i,n=new ln,s=new z(1,1,1);function r(){n.setFromEuler(t,!1)}function a(){t.setFromQuaternion(n,void 0,!1)}t._onChange(r),n._onChange(a),Object.defineProperties(this,{position:{configurable:!0,enumerable:!0,value:e},rotation:{configurable:!0,enumerable:!0,value:t},quaternion:{configurable:!0,enumerable:!0,value:n},scale:{configurable:!0,enumerable:!0,value:s},modelViewMatrix:{value:new gt},normalMatrix:{value:new pt}}),this.matrix=new gt,this.matrixWorld=new gt,this.matrixAutoUpdate=i.DEFAULT_MATRIX_AUTO_UPDATE,this.matrixWorldAutoUpdate=i.DEFAULT_MATRIX_WORLD_AUTO_UPDATE,this.matrixWorldNeedsUpdate=!1,this.layers=new fr,this.visible=!0,this.castShadow=!1,this.receiveShadow=!1,this.frustumCulled=!0,this.renderOrder=0,this.animations=[],this.customDepthMaterial=void 0,this.customDistanceMaterial=void 0,this.static=!1,this.userData={},this.pivot=null}onBeforeShadow(){}onAfterShadow(){}onBeforeRender(){}onAfterRender(){}applyMatrix4(e){this.matrixAutoUpdate&&this.updateMatrix(),this.matrix.premultiply(e),this.matrix.decompose(this.position,this.quaternion,this.scale)}applyQuaternion(e){return this.quaternion.premultiply(e),this}setRotationFromAxisAngle(e,t){this.quaternion.setFromAxisAngle(e,t)}setRotationFromEuler(e){this.quaternion.setFromEuler(e,!0)}setRotationFromMatrix(e){this.quaternion.setFromRotationMatrix(e)}setRotationFromQuaternion(e){this.quaternion.copy(e)}rotateOnAxis(e,t){return Xs.setFromAxisAngle(e,t),this.quaternion.multiply(Xs),this}rotateOnWorldAxis(e,t){return Xs.setFromAxisAngle(e,t),this.quaternion.premultiply(Xs),this}rotateX(e){return this.rotateOnAxis(rd,e)}rotateY(e){return this.rotateOnAxis(ad,e)}rotateZ(e){return this.rotateOnAxis(od,e)}translateOnAxis(e,t){return sd.copy(e).applyQuaternion(this.quaternion),this.position.add(sd.multiplyScalar(t)),this}translateX(e){return this.translateOnAxis(rd,e)}translateY(e){return this.translateOnAxis(ad,e)}translateZ(e){return this.translateOnAxis(od,e)}localToWorld(e){return this.updateWorldMatrix(!0,!1),e.applyMatrix4(this.matrixWorld)}worldToLocal(e){return this.updateWorldMatrix(!0,!1),e.applyMatrix4(Ri.copy(this.matrixWorld).invert())}lookAt(e,t,n){e.isVector3?so.copy(e):so.set(e,t,n);let s=this.parent;this.updateWorldMatrix(!0,!1),qr.setFromMatrixPosition(this.matrixWorld),this.isCamera||this.isLight?Ri.lookAt(qr,so,this.up):Ri.lookAt(so,qr,this.up),this.quaternion.setFromRotationMatrix(Ri),s&&(Ri.extractRotation(s.matrixWorld),Xs.setFromRotationMatrix(Ri),this.quaternion.premultiply(Xs.invert()))}add(e){if(arguments.length>1){for(let t=0;t<arguments.length;t++)this.add(arguments[t]);return this}return e===this?(ut("Object3D.add: object can't be added as a child of itself.",e),this):(e&&e.isObject3D?(e.removeFromParent(),e.parent=this,this.children.push(e),e.dispatchEvent(cd),Ks.child=e,this.dispatchEvent(Ks),Ks.child=null):ut("Object3D.add: object not an instance of THREE.Object3D.",e),this)}remove(e){if(arguments.length>1){for(let n=0;n<arguments.length;n++)this.remove(arguments[n]);return this}let t=this.children.indexOf(e);return t!==-1&&(e.parent=null,this.children.splice(t,1),e.dispatchEvent(Sm),Il.child=e,this.dispatchEvent(Il),Il.child=null),this}removeFromParent(){let e=this.parent;return e!==null&&e.remove(this),this}clear(){return this.remove(...this.children)}attach(e){return this.updateWorldMatrix(!0,!1),Ri.copy(this.matrixWorld).invert(),e.parent!==null&&(e.parent.updateWorldMatrix(!0,!1),Ri.multiply(e.parent.matrixWorld)),e.applyMatrix4(Ri),e.removeFromParent(),e.parent=this,this.children.push(e),e.updateWorldMatrix(!1,!0),e.dispatchEvent(cd),Ks.child=e,this.dispatchEvent(Ks),Ks.child=null,this}getObjectById(e){return this.getObjectByProperty("id",e)}getObjectByName(e){return this.getObjectByProperty("name",e)}getObjectByProperty(e,t){if(this[e]===t)return this;for(let n=0,s=this.children.length;n<s;n++){let a=this.children[n].getObjectByProperty(e,t);if(a!==void 0)return a}}getObjectsByProperty(e,t,n=[]){this[e]===t&&n.push(this);let s=this.children;for(let r=0,a=s.length;r<a;r++)s[r].getObjectsByProperty(e,t,n);return n}getWorldPosition(e){return this.updateWorldMatrix(!0,!1),e.setFromMatrixPosition(this.matrixWorld)}getWorldQuaternion(e){return this.updateWorldMatrix(!0,!1),this.matrixWorld.decompose(qr,e,ym),e}getWorldScale(e){return this.updateWorldMatrix(!0,!1),this.matrixWorld.decompose(qr,Mm,e),e}getWorldDirection(e){this.updateWorldMatrix(!0,!1);let t=this.matrixWorld.elements;return e.set(t[8],t[9],t[10]).normalize()}raycast(){}intersectsFrustum(){}traverse(e){e(this);let t=this.children;for(let n=0,s=t.length;n<s;n++)t[n].traverse(e)}traverseVisible(e){if(this.visible===!1)return;e(this);let t=this.children;for(let n=0,s=t.length;n<s;n++)t[n].traverseVisible(e)}traverseAncestors(e){let t=this.parent;t!==null&&(e(t),t.traverseAncestors(e))}updateMatrix(){this.matrix.compose(this.position,this.quaternion,this.scale);let e=this.pivot;if(e!==null){let t=e.x,n=e.y,s=e.z,r=this.matrix.elements;r[12]+=t-r[0]*t-r[4]*n-r[8]*s,r[13]+=n-r[1]*t-r[5]*n-r[9]*s,r[14]+=s-r[2]*t-r[6]*n-r[10]*s}this.matrixWorldNeedsUpdate=!0}updateMatrixWorld(e){this.matrixAutoUpdate&&this.updateMatrix(),(this.matrixWorldNeedsUpdate||e)&&(this.matrixWorldAutoUpdate===!0&&(this.parent===null?this.matrixWorld.copy(this.matrix):this.matrixWorld.multiplyMatrices(this.parent.matrixWorld,this.matrix)),this.matrixWorldNeedsUpdate=!1,e=!0);let t=this.children;for(let n=0,s=t.length;n<s;n++)t[n].updateMatrixWorld(e)}updateWorldMatrix(e,t,n=!1){let s=this.parent;if(e===!0&&s!==null&&s.updateWorldMatrix(!0,!1),this.matrixAutoUpdate&&this.updateMatrix(),(this.matrixWorldNeedsUpdate||n)&&(this.matrixWorldAutoUpdate===!0&&(this.parent===null?this.matrixWorld.copy(this.matrix):this.matrixWorld.multiplyMatrices(this.parent.matrixWorld,this.matrix)),this.matrixWorldNeedsUpdate=!1,n=!0),t===!0){let r=this.children;for(let a=0,o=r.length;a<o;a++)r[a].updateWorldMatrix(!1,!0,n)}}toJSON(e){let t=e===void 0||typeof e=="string",n={};t&&(e={geometries:{},materials:{},textures:{},images:{},shapes:{},skeletons:{},animations:{},nodes:{}},n.metadata={version:4.7,type:"Object",generator:"Object3D.toJSON"});let s={};s.uuid=this.uuid,s.type=this.type,s.name=this.name,s.castShadow=this.castShadow,s.receiveShadow=this.receiveShadow,s.visible=this.visible,s.frustumCulled=this.frustumCulled,s.renderOrder=this.renderOrder,s.static=this.static,s.matrixAutoUpdate=this.matrixAutoUpdate,Object.keys(this.userData).length>0&&(s.userData=this.userData),s.layers=this.layers.mask,s.matrix=this.matrix.toArray(),s.up=this.up.toArray(),this.pivot!==null&&(s.pivot=this.pivot.toArray()),this.morphTargetDictionary!==void 0&&(s.morphTargetDictionary=Object.assign({},this.morphTargetDictionary)),this.morphTargetInfluences!==void 0&&(s.morphTargetInfluences=this.morphTargetInfluences.slice()),this.isInstancedMesh&&(s.type="InstancedMesh",s.count=this.count,s.instanceMatrix=this.instanceMatrix.toJSON(),this.instanceColor!==null&&(s.instanceColor=this.instanceColor.toJSON())),this.isBatchedMesh&&(s.type="BatchedMesh",s.perObjectFrustumCulled=this.perObjectFrustumCulled,s.sortObjects=this.sortObjects,s.drawRanges=this._drawRanges,s.reservedRanges=this._reservedRanges,s.geometryInfo=this._geometryInfo.map(o=>({...o,boundingBox:o.boundingBox?o.boundingBox.toJSON():void 0,boundingSphere:o.boundingSphere?o.boundingSphere.toJSON():void 0})),s.instanceInfo=this._instanceInfo.map(o=>({...o})),s.availableInstanceIds=this._availableInstanceIds.slice(),s.availableGeometryIds=this._availableGeometryIds.slice(),s.nextIndexStart=this._nextIndexStart,s.nextVertexStart=this._nextVertexStart,s.geometryCount=this._geometryCount,s.maxInstanceCount=this._maxInstanceCount,s.maxVertexCount=this._maxVertexCount,s.maxIndexCount=this._maxIndexCount,s.geometryInitialized=this._geometryInitialized,s.matricesTexture=this._matricesTexture.toJSON(e),s.indirectTexture=this._indirectTexture.toJSON(e),this._colorsTexture!==null&&(s.colorsTexture=this._colorsTexture.toJSON(e)),this.boundingSphere!==null&&(s.boundingSphere=this.boundingSphere.toJSON()),this.boundingBox!==null&&(s.boundingBox=this.boundingBox.toJSON()));function r(o,l){return o[l.uuid]===void 0&&(o[l.uuid]=l.toJSON(e)),l.uuid}if(this.isScene)this.background&&(this.background.isColor?s.background=this.background.toJSON():this.background.isTexture&&(s.background=this.background.toJSON(e).uuid)),this.environment&&this.environment.isTexture&&this.environment.isRenderTargetTexture!==!0&&(s.environment=this.environment.toJSON(e).uuid);else if(this.isMesh||this.isLine||this.isPoints){s.geometry=r(e.geometries,this.geometry);let o=this.geometry.parameters;if(o!==void 0&&o.shapes!==void 0){let l=o.shapes;if(Array.isArray(l))for(let c=0,h=l.length;c<h;c++){let u=l[c];r(e.shapes,u)}else r(e.shapes,l)}}if(this.isSkinnedMesh&&(s.bindMode=this.bindMode,s.bindMatrix=this.bindMatrix.toArray(),this.skeleton!==void 0&&(r(e.skeletons,this.skeleton),s.skeleton=this.skeleton.uuid)),this.material!==void 0)if(Array.isArray(this.material)){let o=[];for(let l=0,c=this.material.length;l<c;l++)o.push(r(e.materials,this.material[l]));s.material=o}else s.material=r(e.materials,this.material);if(this.children.length>0){s.children=[];for(let o=0;o<this.children.length;o++)s.children.push(this.children[o].toJSON(e).object)}if(this.animations.length>0){s.animations=[];for(let o=0;o<this.animations.length;o++){let l=this.animations[o];s.animations.push(r(e.animations,l))}}if(t){let o=a(e.geometries),l=a(e.materials),c=a(e.textures),h=a(e.images),u=a(e.shapes),d=a(e.skeletons),f=a(e.animations),m=a(e.nodes);o.length>0&&(n.geometries=o),l.length>0&&(n.materials=l),c.length>0&&(n.textures=c),h.length>0&&(n.images=h),u.length>0&&(n.shapes=u),d.length>0&&(n.skeletons=d),f.length>0&&(n.animations=f),m.length>0&&(n.nodes=m)}return n.object=s,n;function a(o){let l=[];for(let c in o){let h=o[c];delete h.metadata,l.push(h)}return l}}clone(e){return new this.constructor().copy(this,e)}copy(e,t=!0){if(this.name=e.name,this.up.copy(e.up),this.position.copy(e.position),this.rotation.order=e.rotation.order,this.quaternion.copy(e.quaternion),this.scale.copy(e.scale),this.pivot=e.pivot!==null?e.pivot.clone():null,this.matrix.copy(e.matrix),this.matrixWorld.copy(e.matrixWorld),this.matrixAutoUpdate=e.matrixAutoUpdate,this.matrixWorldAutoUpdate=e.matrixWorldAutoUpdate,this.matrixWorldNeedsUpdate=e.matrixWorldNeedsUpdate,this.layers.mask=e.layers.mask,this.visible=e.visible,this.castShadow=e.castShadow,this.receiveShadow=e.receiveShadow,this.frustumCulled=e.frustumCulled,this.renderOrder=e.renderOrder,this.static=e.static,this.animations=e.animations.slice(),this.userData=JSON.parse(JSON.stringify(e.userData)),t===!0)for(let n=0;n<e.children.length;n++){let s=e.children[n];this.add(s.clone())}return this}dispose(){this.dispatchEvent({type:"dispose"})}};zt.DEFAULT_UP=new z(0,1,0);zt.DEFAULT_MATRIX_AUTO_UPDATE=!0;zt.DEFAULT_MATRIX_WORLD_AUTO_UPDATE=!0;var mn=class extends zt{constructor(){super(),this.isGroup=!0,this.type="Group"}},wm={type:"move"},pr=class{constructor(){this._targetRay=null,this._grip=null,this._hand=null}getHandSpace(){return this._hand===null&&(this._hand=new mn,this._hand.matrixAutoUpdate=!1,this._hand.visible=!1,this._hand.joints={},this._hand.inputState={pinching:!1}),this._hand}getTargetRaySpace(){return this._targetRay===null&&(this._targetRay=new mn,this._targetRay.matrixAutoUpdate=!1,this._targetRay.visible=!1,this._targetRay.hasLinearVelocity=!1,this._targetRay.linearVelocity=new z,this._targetRay.hasAngularVelocity=!1,this._targetRay.angularVelocity=new z),this._targetRay}getGripSpace(){return this._grip===null&&(this._grip=new mn,this._grip.matrixAutoUpdate=!1,this._grip.visible=!1,this._grip.hasLinearVelocity=!1,this._grip.linearVelocity=new z,this._grip.hasAngularVelocity=!1,this._grip.angularVelocity=new z,this._grip.eventsEnabled=!1),this._grip}dispatchEvent(e){return this._targetRay!==null&&this._targetRay.dispatchEvent(e),this._grip!==null&&this._grip.dispatchEvent(e),this._hand!==null&&this._hand.dispatchEvent(e),this}connect(e){if(e&&e.hand){let t=this._hand;if(t)for(let n of e.hand.values())this._getHandJoint(t,n)}return this.dispatchEvent({type:"connected",data:e}),this}disconnect(e){return this.dispatchEvent({type:"disconnected",data:e}),this._targetRay!==null&&(this._targetRay.visible=!1),this._grip!==null&&(this._grip.visible=!1),this._hand!==null&&(this._hand.visible=!1),this}update(e,t,n){let s=null,r=null,a=null,o=this._targetRay,l=this._grip,c=this._hand;if(e&&t.session.visibilityState!=="visible-blurred"){if(c&&e.hand){a=!0;for(let b of e.hand.values()){let g=t.getJointPose(b,n),p=this._getHandJoint(c,b);g!==null&&(p.matrix.fromArray(g.transform.matrix),p.matrix.decompose(p.position,p.rotation,p.scale),p.matrixWorldNeedsUpdate=!0,p.jointRadius=g.radius),p.visible=g!==null}let h=c.joints["index-finger-tip"],u=c.joints["thumb-tip"],d=h.position.distanceTo(u.position),f=.02,m=.005;c.inputState.pinching&&d>f+m?(c.inputState.pinching=!1,this.dispatchEvent({type:"pinchend",handedness:e.handedness,target:this})):!c.inputState.pinching&&d<=f-m&&(c.inputState.pinching=!0,this.dispatchEvent({type:"pinchstart",handedness:e.handedness,target:this}))}else l!==null&&e.gripSpace&&(r=t.getPose(e.gripSpace,n),r!==null&&(l.matrix.fromArray(r.transform.matrix),l.matrix.decompose(l.position,l.rotation,l.scale),l.matrixWorldNeedsUpdate=!0,r.linearVelocity?(l.hasLinearVelocity=!0,l.linearVelocity.copy(r.linearVelocity)):l.hasLinearVelocity=!1,r.angularVelocity?(l.hasAngularVelocity=!0,l.angularVelocity.copy(r.angularVelocity)):l.hasAngularVelocity=!1,l.eventsEnabled&&l.dispatchEvent({type:"gripUpdated",data:e,target:this})));o!==null&&(s=t.getPose(e.targetRaySpace,n),s===null&&r!==null&&(s=r),s!==null&&(o.matrix.fromArray(s.transform.matrix),o.matrix.decompose(o.position,o.rotation,o.scale),o.matrixWorldNeedsUpdate=!0,s.linearVelocity?(o.hasLinearVelocity=!0,o.linearVelocity.copy(s.linearVelocity)):o.hasLinearVelocity=!1,s.angularVelocity?(o.hasAngularVelocity=!0,o.angularVelocity.copy(s.angularVelocity)):o.hasAngularVelocity=!1,this.dispatchEvent(wm)))}return o!==null&&(o.visible=s!==null),l!==null&&(l.visible=r!==null),c!==null&&(c.visible=a!==null),this}_getHandJoint(e,t){if(e.joints[t.jointName]===void 0){let n=new mn;n.matrixAutoUpdate=!1,n.visible=!1,e.joints[t.jointName]=n,e.add(n)}return e.joints[t.jointName]}},Af={aliceblue:15792383,antiquewhite:16444375,aqua:65535,aquamarine:8388564,azure:15794175,beige:16119260,bisque:16770244,black:0,blanchedalmond:16772045,blue:255,blueviolet:9055202,brown:10824234,burlywood:14596231,cadetblue:6266528,chartreuse:8388352,chocolate:13789470,coral:16744272,cornflowerblue:6591981,cornsilk:16775388,crimson:14423100,cyan:65535,darkblue:139,darkcyan:35723,darkgoldenrod:12092939,darkgray:11119017,darkgreen:25600,darkgrey:11119017,darkkhaki:12433259,darkmagenta:9109643,darkolivegreen:5597999,darkorange:16747520,darkorchid:10040012,darkred:9109504,darksalmon:15308410,darkseagreen:9419919,darkslateblue:4734347,darkslategray:3100495,darkslategrey:3100495,darkturquoise:52945,darkviolet:9699539,deeppink:16716947,deepskyblue:49151,dimgray:6908265,dimgrey:6908265,dodgerblue:2003199,firebrick:11674146,floralwhite:16775920,forestgreen:2263842,fuchsia:16711935,gainsboro:14474460,ghostwhite:16316671,gold:16766720,goldenrod:14329120,gray:8421504,green:32768,greenyellow:11403055,grey:8421504,honeydew:15794160,hotpink:16738740,indianred:13458524,indigo:4915330,ivory:16777200,khaki:15787660,lavender:15132410,lavenderblush:16773365,lawngreen:8190976,lemonchiffon:16775885,lightblue:11393254,lightcoral:15761536,lightcyan:14745599,lightgoldenrodyellow:16448210,lightgray:13882323,lightgreen:9498256,lightgrey:13882323,lightpink:16758465,lightsalmon:16752762,lightseagreen:2142890,lightskyblue:8900346,lightslategray:7833753,lightslategrey:7833753,lightsteelblue:11584734,lightyellow:16777184,lime:65280,limegreen:3329330,linen:16445670,magenta:16711935,maroon:8388608,mediumaquamarine:6737322,mediumblue:205,mediumorchid:12211667,mediumpurple:9662683,mediumseagreen:3978097,mediumslateblue:8087790,mediumspringgreen:64154,mediumturquoise:4772300,mediumvioletred:13047173,midnightblue:1644912,mintcream:16121850,mistyrose:16770273,moccasin:16770229,navajowhite:16768685,navy:128,oldlace:16643558,olive:8421376,olivedrab:7048739,orange:16753920,orangered:16729344,orchid:14315734,palegoldenrod:15657130,palegreen:10025880,paleturquoise:11529966,palevioletred:14381203,papayawhip:16773077,peachpuff:16767673,peru:13468991,pink:16761035,plum:14524637,powderblue:11591910,purple:8388736,rebeccapurple:6697881,red:16711680,rosybrown:12357519,royalblue:4286945,saddlebrown:9127187,salmon:16416882,sandybrown:16032864,seagreen:3050327,seashell:16774638,sienna:10506797,silver:12632256,skyblue:8900331,slateblue:6970061,slategray:7372944,slategrey:7372944,snow:16775930,springgreen:65407,steelblue:4620980,tan:13808780,teal:32896,thistle:14204888,tomato:16737095,turquoise:4251856,violet:15631086,wheat:16113331,white:16777215,whitesmoke:16119285,yellow:16776960,yellowgreen:10145074},Qi={h:0,s:0,l:0},ro={h:0,s:0,l:0};function Dl(i,e,t){return t<0&&(t+=1),t>1&&(t-=1),t<1/6?i+(e-i)*6*t:t<1/2?e:t<2/3?i+(e-i)*6*(2/3-t):i}var rt=class{constructor(e,t,n){return this.isColor=!0,this.r=1,this.g=1,this.b=1,this.set(e,t,n)}set(e,t,n){if(t===void 0&&n===void 0){let s=e;s&&s.isColor?this.copy(s):typeof s=="number"?this.setHex(s):typeof s=="string"&&this.setStyle(s)}else this.setRGB(e,t,n);return this}setScalar(e){return this.r=e,this.g=e,this.b=e,this}setHex(e,t=Kt){return e=Math.floor(e),this.r=(e>>16&255)/255,this.g=(e>>8&255)/255,this.b=(e&255)/255,vt.colorSpaceToWorking(this,t),this}setRGB(e,t,n,s=vt.workingColorSpace){return this.r=e,this.g=t,this.b=n,vt.colorSpaceToWorking(this,s),this}setHSL(e,t,n,s=vt.workingColorSpace){if(e=zh(e,1),t=_t(t,0,1),n=_t(n,0,1),t===0)this.r=this.g=this.b=n;else{let r=n<=.5?n*(1+t):n+t-n*t,a=2*n-r;this.r=Dl(a,r,e+1/3),this.g=Dl(a,r,e),this.b=Dl(a,r,e-1/3)}return vt.colorSpaceToWorking(this,s),this}setStyle(e,t=Kt){function n(r){r!==void 0&&parseFloat(r)<1&&st("Color: Alpha component of "+e+" will be ignored.")}let s;if(s=/^(\w+)\(([^\)]*)\)/.exec(e)){let r,a=s[1],o=s[2];switch(a){case"rgb":case"rgba":if(r=/^\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*(\d*\.?\d+)\s*)?$/.exec(o))return n(r[4]),this.setRGB(Math.min(255,parseInt(r[1],10))/255,Math.min(255,parseInt(r[2],10))/255,Math.min(255,parseInt(r[3],10))/255,t);if(r=/^\s*(\d+)\%\s*,\s*(\d+)\%\s*,\s*(\d+)\%\s*(?:,\s*(\d*\.?\d+)\s*)?$/.exec(o))return n(r[4]),this.setRGB(Math.min(100,parseInt(r[1],10))/100,Math.min(100,parseInt(r[2],10))/100,Math.min(100,parseInt(r[3],10))/100,t);break;case"hsl":case"hsla":if(r=/^\s*(\d*\.?\d+)\s*,\s*(\d*\.?\d+)\%\s*,\s*(\d*\.?\d+)\%\s*(?:,\s*(\d*\.?\d+)\s*)?$/.exec(o))return n(r[4]),this.setHSL(parseFloat(r[1])/360,parseFloat(r[2])/100,parseFloat(r[3])/100,t);break;default:st("Color: Unknown color model "+e)}}else if(s=/^\#([A-Fa-f\d]+)$/.exec(e)){let r=s[1],a=r.length;if(a===3)return this.setRGB(parseInt(r.charAt(0),16)/15,parseInt(r.charAt(1),16)/15,parseInt(r.charAt(2),16)/15,t);if(a===6)return this.setHex(parseInt(r,16),t);st("Color: Invalid hex color "+e)}else if(e&&e.length>0)return this.setColorName(e,t);return this}setColorName(e,t=Kt){let n=Af[e.toLowerCase()];return n!==void 0?this.setHex(n,t):st("Color: Unknown color "+e),this}clone(){return new this.constructor(this.r,this.g,this.b)}copy(e){return this.r=e.r,this.g=e.g,this.b=e.b,this}copySRGBToLinear(e){return this.r=Fi(e.r),this.g=Fi(e.g),this.b=Fi(e.b),this}copyLinearToSRGB(e){return this.r=ar(e.r),this.g=ar(e.g),this.b=ar(e.b),this}convertSRGBToLinear(){return this.copySRGBToLinear(this),this}convertLinearToSRGB(){return this.copyLinearToSRGB(this),this}getHex(e=Kt){return vt.workingToColorSpace(yn.copy(this),e),Math.round(_t(yn.r*255,0,255))*65536+Math.round(_t(yn.g*255,0,255))*256+Math.round(_t(yn.b*255,0,255))}getHexString(e=Kt){return("000000"+this.getHex(e).toString(16)).slice(-6)}getHSL(e,t=vt.workingColorSpace){vt.workingToColorSpace(yn.copy(this),t);let n=yn.r,s=yn.g,r=yn.b,a=Math.max(n,s,r),o=Math.min(n,s,r),l,c,h=(o+a)/2;if(o===a)l=0,c=0;else{let u=a-o;switch(c=h<=.5?u/(a+o):u/(2-a-o),a){case n:l=(s-r)/u+(s<r?6:0);break;case s:l=(r-n)/u+2;break;case r:l=(n-s)/u+4;break}l/=6}return e.h=l,e.s=c,e.l=h,e}getRGB(e,t=vt.workingColorSpace){return vt.workingToColorSpace(yn.copy(this),t),e.r=yn.r,e.g=yn.g,e.b=yn.b,e}getStyle(e=Kt){vt.workingToColorSpace(yn.copy(this),e);let t=yn.r,n=yn.g,s=yn.b;return e!==Kt?`color(${e} ${t.toFixed(3)} ${n.toFixed(3)} ${s.toFixed(3)})`:`rgb(${Math.round(t*255)},${Math.round(n*255)},${Math.round(s*255)})`}offsetHSL(e,t,n){return this.getHSL(Qi),this.setHSL(Qi.h+e,Qi.s+t,Qi.l+n)}add(e){return this.r+=e.r,this.g+=e.g,this.b+=e.b,this}addColors(e,t){return this.r=e.r+t.r,this.g=e.g+t.g,this.b=e.b+t.b,this}addScalar(e){return this.r+=e,this.g+=e,this.b+=e,this}sub(e){return this.r=Math.max(0,this.r-e.r),this.g=Math.max(0,this.g-e.g),this.b=Math.max(0,this.b-e.b),this}multiply(e){return this.r*=e.r,this.g*=e.g,this.b*=e.b,this}multiplyScalar(e){return this.r*=e,this.g*=e,this.b*=e,this}lerp(e,t){return this.r+=(e.r-this.r)*t,this.g+=(e.g-this.g)*t,this.b+=(e.b-this.b)*t,this}lerpColors(e,t,n){return this.r=e.r+(t.r-e.r)*n,this.g=e.g+(t.g-e.g)*n,this.b=e.b+(t.b-e.b)*n,this}lerpHSL(e,t){this.getHSL(Qi),e.getHSL(ro);let n=ta(Qi.h,ro.h,t),s=ta(Qi.s,ro.s,t),r=ta(Qi.l,ro.l,t);return this.setHSL(n,s,r),this}setFromVector3(e){return this.r=e.x,this.g=e.y,this.b=e.z,this}applyMatrix3(e){let t=this.r,n=this.g,s=this.b,r=e.elements;return this.r=r[0]*t+r[3]*n+r[6]*s,this.g=r[1]*t+r[4]*n+r[7]*s,this.b=r[2]*t+r[5]*n+r[8]*s,this}equals(e){return e.r===this.r&&e.g===this.g&&e.b===this.b}fromArray(e,t=0){return this.r=e[t],this.g=e[t+1],this.b=e[t+2],this}toArray(e=[],t=0){return e[t]=this.r,e[t+1]=this.g,e[t+2]=this.b,e}fromBufferAttribute(e,t){return this.r=e.getX(t),this.g=e.getY(t),this.b=e.getZ(t),this}toJSON(){return this.getHex()}*[Symbol.iterator](){yield this.r,yield this.g,yield this.b}},yn=new rt;rt.NAMES=Af;var Ts=class extends zt{constructor(){super(),this.isScene=!0,this.type="Scene",this.background=null,this.environment=null,this.fog=null,this.backgroundBlurriness=0,this.backgroundIntensity=1,this.backgroundRotation=new _i,this.environmentIntensity=1,this.environmentRotation=new _i,this.overrideMaterial=null,typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("observe",{detail:this}))}copy(e,t){return super.copy(e,t),e.background!==null&&(this.background=e.background.clone()),e.environment!==null&&(this.environment=e.environment.clone()),e.fog!==null&&(this.fog=e.fog.clone()),this.backgroundBlurriness=e.backgroundBlurriness,this.backgroundIntensity=e.backgroundIntensity,this.backgroundRotation.copy(e.backgroundRotation),this.environmentIntensity=e.environmentIntensity,this.environmentRotation.copy(e.environmentRotation),e.overrideMaterial!==null&&(this.overrideMaterial=e.overrideMaterial.clone()),this.matrixAutoUpdate=e.matrixAutoUpdate,this}toJSON(e){let t=super.toJSON(e);return this.fog!==null&&(t.object.fog=this.fog.toJSON()),t.object.backgroundBlurriness=this.backgroundBlurriness,t.object.backgroundIntensity=this.backgroundIntensity,t.object.backgroundRotation=this.backgroundRotation.toArray(),t.object.environmentIntensity=this.environmentIntensity,t.object.environmentRotation=this.environmentRotation.toArray(),t}},Qn=new z,Ci=new z,Ll=new z,Pi=new z,Ys=new z,Js=new z,ld=new z,Nl=new z,Fl=new z,Ul=new z,Ol=new Lt,kl=new Lt,Bl=new Lt,Ni=class i{constructor(e=new z,t=new z,n=new z){this.a=e,this.b=t,this.c=n}static getNormal(e,t,n,s){s.subVectors(n,t),Qn.subVectors(e,t),s.cross(Qn);let r=s.lengthSq();return r>0?s.multiplyScalar(1/Math.sqrt(r)):s.set(0,0,0)}static getBarycoord(e,t,n,s,r){Qn.subVectors(s,t),Ci.subVectors(n,t),Ll.subVectors(e,t);let a=Qn.dot(Qn),o=Qn.dot(Ci),l=Qn.dot(Ll),c=Ci.dot(Ci),h=Ci.dot(Ll),u=a*c-o*o;if(u===0)return r.set(0,0,0),null;let d=1/u,f=(c*l-o*h)*d,m=(a*h-o*l)*d;return r.set(1-f-m,m,f)}static containsPoint(e,t,n,s){return this.getBarycoord(e,t,n,s,Pi)===null?!1:Pi.x>=0&&Pi.y>=0&&Pi.x+Pi.y<=1}static getInterpolation(e,t,n,s,r,a,o,l){return this.getBarycoord(e,t,n,s,Pi)===null?(l.x=0,l.y=0,"z"in l&&(l.z=0),"w"in l&&(l.w=0),null):(l.setScalar(0),l.addScaledVector(r,Pi.x),l.addScaledVector(a,Pi.y),l.addScaledVector(o,Pi.z),l)}static getInterpolatedAttribute(e,t,n,s,r,a){return Ol.setScalar(0),kl.setScalar(0),Bl.setScalar(0),Ol.fromBufferAttribute(e,t),kl.fromBufferAttribute(e,n),Bl.fromBufferAttribute(e,s),a.setScalar(0),a.addScaledVector(Ol,r.x),a.addScaledVector(kl,r.y),a.addScaledVector(Bl,r.z),a}static isFrontFacing(e,t,n,s){return Qn.subVectors(n,t),Ci.subVectors(e,t),Qn.cross(Ci).dot(s)<0}set(e,t,n){return this.a.copy(e),this.b.copy(t),this.c.copy(n),this}setFromPointsAndIndices(e,t,n,s){return this.a.copy(e[t]),this.b.copy(e[n]),this.c.copy(e[s]),this}setFromAttributeAndIndices(e,t,n,s){return this.a.fromBufferAttribute(e,t),this.b.fromBufferAttribute(e,n),this.c.fromBufferAttribute(e,s),this}clone(){return new this.constructor().copy(this)}copy(e){return this.a.copy(e.a),this.b.copy(e.b),this.c.copy(e.c),this}getArea(){return Qn.subVectors(this.c,this.b),Ci.subVectors(this.a,this.b),Qn.cross(Ci).length()*.5}getMidpoint(e){return e.addVectors(this.a,this.b).add(this.c).multiplyScalar(1/3)}getNormal(e){return i.getNormal(this.a,this.b,this.c,e)}getPlane(e){return e.setFromCoplanarPoints(this.a,this.b,this.c)}getBarycoord(e,t){return i.getBarycoord(e,this.a,this.b,this.c,t)}getInterpolation(e,t,n,s,r){return i.getInterpolation(e,this.a,this.b,this.c,t,n,s,r)}containsPoint(e){return i.containsPoint(e,this.a,this.b,this.c)}isFrontFacing(e){return i.isFrontFacing(this.a,this.b,this.c,e)}intersectsBox(e){return e.intersectsTriangle(this)}closestPointToPoint(e,t){let n=this.a,s=this.b,r=this.c,a,o;Ys.subVectors(s,n),Js.subVectors(r,n),Nl.subVectors(e,n);let l=Ys.dot(Nl),c=Js.dot(Nl);if(l<=0&&c<=0)return t.copy(n);Fl.subVectors(e,s);let h=Ys.dot(Fl),u=Js.dot(Fl);if(h>=0&&u<=h)return t.copy(s);let d=l*u-h*c;if(d<=0&&l>=0&&h<=0)return a=l/(l-h),t.copy(n).addScaledVector(Ys,a);Ul.subVectors(e,r);let f=Ys.dot(Ul),m=Js.dot(Ul);if(m>=0&&f<=m)return t.copy(r);let b=f*c-l*m;if(b<=0&&c>=0&&m<=0)return o=c/(c-m),t.copy(n).addScaledVector(Js,o);let g=h*m-f*u;if(g<=0&&u-h>=0&&f-m>=0)return ld.subVectors(r,s),o=(u-h)/(u-h+(f-m)),t.copy(s).addScaledVector(ld,o);let p=1/(g+b+d);return a=b*p,o=d*p,t.copy(n).addScaledVector(Ys,a).addScaledVector(Js,o)}equals(e){return e.a.equals(this.a)&&e.b.equals(this.b)&&e.c.equals(this.c)}},Cn=class{constructor(e=new z(1/0,1/0,1/0),t=new z(-1/0,-1/0,-1/0)){this.isBox3=!0,this.min=e,this.max=t}set(e,t){return this.min.copy(e),this.max.copy(t),this}setFromArray(e){this.makeEmpty();for(let t=0,n=e.length;t<n;t+=3)this.expandByPoint(ei.fromArray(e,t));return this}setFromBufferAttribute(e){this.makeEmpty();for(let t=0,n=e.count;t<n;t++)this.expandByPoint(ei.fromBufferAttribute(e,t));return this}setFromPoints(e){this.makeEmpty();for(let t=0,n=e.length;t<n;t++)this.expandByPoint(e[t]);return this}setFromCenterAndSize(e,t){let n=ei.copy(t).multiplyScalar(.5);return this.min.copy(e).sub(n),this.max.copy(e).add(n),this}setFromObject(e,t=!1){return this.makeEmpty(),this.expandByObject(e,t)}clone(){return new this.constructor().copy(this)}copy(e){return this.min.copy(e.min),this.max.copy(e.max),this}makeEmpty(){return this.min.x=this.min.y=this.min.z=1/0,this.max.x=this.max.y=this.max.z=-1/0,this}isEmpty(){return this.max.x<this.min.x||this.max.y<this.min.y||this.max.z<this.min.z}getCenter(e){return this.isEmpty()?e.set(0,0,0):e.addVectors(this.min,this.max).multiplyScalar(.5)}getSize(e){return this.isEmpty()?e.set(0,0,0):e.subVectors(this.max,this.min)}expandByPoint(e){return this.min.min(e),this.max.max(e),this}expandByVector(e){return this.min.sub(e),this.max.add(e),this}expandByScalar(e){return this.min.addScalar(-e),this.max.addScalar(e),this}expandByObject(e,t=!1){e.updateWorldMatrix(!1,!1);let n=e.geometry;if(n!==void 0){let r=n.getAttribute("position");if(t===!0&&r!==void 0&&e.isInstancedMesh!==!0)for(let a=0,o=r.count;a<o;a++)e.isMesh===!0?e.getVertexPosition(a,ei):ei.fromBufferAttribute(r,a),ei.applyMatrix4(e.matrixWorld),this.expandByPoint(ei);else e.boundingBox!==void 0?(e.boundingBox===null&&e.computeBoundingBox(),ao.copy(e.boundingBox)):(n.boundingBox===null&&n.computeBoundingBox(),ao.copy(n.boundingBox)),ao.applyMatrix4(e.matrixWorld),this.union(ao)}let s=e.children;for(let r=0,a=s.length;r<a;r++)this.expandByObject(s[r],t);return this}containsPoint(e){return e.x>=this.min.x&&e.x<=this.max.x&&e.y>=this.min.y&&e.y<=this.max.y&&e.z>=this.min.z&&e.z<=this.max.z}containsBox(e){return this.min.x<=e.min.x&&e.max.x<=this.max.x&&this.min.y<=e.min.y&&e.max.y<=this.max.y&&this.min.z<=e.min.z&&e.max.z<=this.max.z}getParameter(e,t){return t.set((e.x-this.min.x)/(this.max.x-this.min.x),(e.y-this.min.y)/(this.max.y-this.min.y),(e.z-this.min.z)/(this.max.z-this.min.z))}intersectsBox(e){return e.max.x>=this.min.x&&e.min.x<=this.max.x&&e.max.y>=this.min.y&&e.min.y<=this.max.y&&e.max.z>=this.min.z&&e.min.z<=this.max.z}intersectsSphere(e){return this.clampPoint(e.center,ei),ei.distanceToSquared(e.center)<=e.radius*e.radius}intersectsPlane(e){let t,n;return e.normal.x>0?(t=e.normal.x*this.min.x,n=e.normal.x*this.max.x):(t=e.normal.x*this.max.x,n=e.normal.x*this.min.x),e.normal.y>0?(t+=e.normal.y*this.min.y,n+=e.normal.y*this.max.y):(t+=e.normal.y*this.max.y,n+=e.normal.y*this.min.y),e.normal.z>0?(t+=e.normal.z*this.min.z,n+=e.normal.z*this.max.z):(t+=e.normal.z*this.max.z,n+=e.normal.z*this.min.z),t<=-e.constant&&n>=-e.constant}intersectsTriangle(e){if(this.isEmpty())return!1;this.getCenter(Xr),oo.subVectors(this.max,Xr),Zs.subVectors(e.a,Xr),$s.subVectors(e.b,Xr),Qs.subVectors(e.c,Xr),es.subVectors($s,Zs),ts.subVectors(Qs,$s),gs.subVectors(Zs,Qs);let t=[0,-es.z,es.y,0,-ts.z,ts.y,0,-gs.z,gs.y,es.z,0,-es.x,ts.z,0,-ts.x,gs.z,0,-gs.x,-es.y,es.x,0,-ts.y,ts.x,0,-gs.y,gs.x,0];return!zl(t,Zs,$s,Qs,oo)||(t=[1,0,0,0,1,0,0,0,1],!zl(t,Zs,$s,Qs,oo))?!1:(co.crossVectors(es,ts),t=[co.x,co.y,co.z],zl(t,Zs,$s,Qs,oo))}clampPoint(e,t){return t.copy(e).clamp(this.min,this.max)}distanceToPoint(e){return this.clampPoint(e,ei).distanceTo(e)}getBoundingSphere(e){return this.isEmpty()?e.makeEmpty():(this.getCenter(e.center),e.radius=this.getSize(ei).length()*.5),e}intersect(e){return this.min.max(e.min),this.max.min(e.max),this.isEmpty()&&this.makeEmpty(),this}union(e){return this.min.min(e.min),this.max.max(e.max),this}applyMatrix4(e){return this.isEmpty()?this:(Ii[0].set(this.min.x,this.min.y,this.min.z).applyMatrix4(e),Ii[1].set(this.min.x,this.min.y,this.max.z).applyMatrix4(e),Ii[2].set(this.min.x,this.max.y,this.min.z).applyMatrix4(e),Ii[3].set(this.min.x,this.max.y,this.max.z).applyMatrix4(e),Ii[4].set(this.max.x,this.min.y,this.min.z).applyMatrix4(e),Ii[5].set(this.max.x,this.min.y,this.max.z).applyMatrix4(e),Ii[6].set(this.max.x,this.max.y,this.min.z).applyMatrix4(e),Ii[7].set(this.max.x,this.max.y,this.max.z).applyMatrix4(e),this.setFromPoints(Ii),this)}translate(e){return this.min.add(e),this.max.add(e),this}equals(e){return e.min.equals(this.min)&&e.max.equals(this.max)}toJSON(){return{min:this.min.toArray(),max:this.max.toArray()}}fromJSON(e){return this.min.fromArray(e.min),this.max.fromArray(e.max),this}},Ii=[new z,new z,new z,new z,new z,new z,new z,new z],ei=new z,ao=new Cn,Zs=new z,$s=new z,Qs=new z,es=new z,ts=new z,gs=new z,Xr=new z,oo=new z,co=new z,_s=new z;function zl(i,e,t,n,s){for(let r=0,a=i.length-3;r<=a;r+=3){_s.fromArray(i,r);let o=s.x*Math.abs(_s.x)+s.y*Math.abs(_s.y)+s.z*Math.abs(_s.z),l=e.dot(_s),c=t.dot(_s),h=n.dot(_s);if(Math.max(-Math.max(l,c,h),Math.min(l,c,h))>o)return!1}return!0}var nn=new z,lo=new Ee,Tm=0,cn=class extends ii{constructor(e,t,n=!1){if(super(),Array.isArray(e))throw new TypeError("THREE.BufferAttribute: array should be a Typed Array.");this.isBufferAttribute=!0,Object.defineProperty(this,"id",{value:Tm++}),this.name="",this.array=e,this.itemSize=t,this.count=e!==void 0?e.length/t:0,this.normalized=n,this.usage=kh,this.updateRanges=[],this.gpuType=Hn,this.version=0}onUploadCallback(){}set needsUpdate(e){e===!0&&this.version++}setUsage(e){return this.usage=e,this}addUpdateRange(e,t){this.updateRanges.push({start:e,count:t})}clearUpdateRanges(){this.updateRanges.length=0}copy(e){return this.name=e.name,this.array=new e.array.constructor(e.array),this.itemSize=e.itemSize,this.count=e.count,this.normalized=e.normalized,this.usage=e.usage,this.gpuType=e.gpuType,this}copyAt(e,t,n){e*=this.itemSize,n*=t.itemSize;for(let s=0,r=this.itemSize;s<r;s++)this.array[e+s]=t.array[n+s];return this}copyArray(e){return this.array.set(e),this}applyMatrix3(e){if(this.itemSize===2)for(let t=0,n=this.count;t<n;t++)lo.fromBufferAttribute(this,t),lo.applyMatrix3(e),this.setXY(t,lo.x,lo.y);else if(this.itemSize===3)for(let t=0,n=this.count;t<n;t++)nn.fromBufferAttribute(this,t),nn.applyMatrix3(e),this.setXYZ(t,nn.x,nn.y,nn.z);return this}applyMatrix4(e){for(let t=0,n=this.count;t<n;t++)nn.fromBufferAttribute(this,t),nn.applyMatrix4(e),this.setXYZ(t,nn.x,nn.y,nn.z);return this}applyNormalMatrix(e){for(let t=0,n=this.count;t<n;t++)nn.fromBufferAttribute(this,t),nn.applyNormalMatrix(e),this.setXYZ(t,nn.x,nn.y,nn.z);return this}transformDirection(e){for(let t=0,n=this.count;t<n;t++)nn.fromBufferAttribute(this,t),nn.transformDirection(e),this.setXYZ(t,nn.x,nn.y,nn.z);return this}set(e,t=0){return this.array.set(e,t),this}getComponent(e,t){let n=this.array[e*this.itemSize+t];return this.normalized&&(n=ti(n,this.array)),n}setComponent(e,t,n){return this.normalized&&(n=Dt(n,this.array)),this.array[e*this.itemSize+t]=n,this}getX(e){let t=this.array[e*this.itemSize];return this.normalized&&(t=ti(t,this.array)),t}setX(e,t){return this.normalized&&(t=Dt(t,this.array)),this.array[e*this.itemSize]=t,this}getY(e){let t=this.array[e*this.itemSize+1];return this.normalized&&(t=ti(t,this.array)),t}setY(e,t){return this.normalized&&(t=Dt(t,this.array)),this.array[e*this.itemSize+1]=t,this}getZ(e){let t=this.array[e*this.itemSize+2];return this.normalized&&(t=ti(t,this.array)),t}setZ(e,t){return this.normalized&&(t=Dt(t,this.array)),this.array[e*this.itemSize+2]=t,this}getW(e){let t=this.array[e*this.itemSize+3];return this.normalized&&(t=ti(t,this.array)),t}setW(e,t){return this.normalized&&(t=Dt(t,this.array)),this.array[e*this.itemSize+3]=t,this}setXY(e,t,n){return e*=this.itemSize,this.normalized&&(t=Dt(t,this.array),n=Dt(n,this.array)),this.array[e+0]=t,this.array[e+1]=n,this}setXYZ(e,t,n,s){return e*=this.itemSize,this.normalized&&(t=Dt(t,this.array),n=Dt(n,this.array),s=Dt(s,this.array)),this.array[e+0]=t,this.array[e+1]=n,this.array[e+2]=s,this}setXYZW(e,t,n,s,r){return e*=this.itemSize,this.normalized&&(t=Dt(t,this.array),n=Dt(n,this.array),s=Dt(s,this.array),r=Dt(r,this.array)),this.array[e+0]=t,this.array[e+1]=n,this.array[e+2]=s,this.array[e+3]=r,this}onUpload(e){return this.onUploadCallback=e,this}clone(){return new this.constructor(this.array,this.itemSize).copy(this)}toJSON(){let e={itemSize:this.itemSize,type:this.array.constructor.name,array:Array.from(this.array),normalized:this.normalized};return e.name=this.name,e.usage=this.usage,e.gpuType=this.gpuType,e}dispose(){this.dispatchEvent({type:"dispose"})}};var oa=class extends cn{constructor(e,t,n){super(new Uint16Array(e),t,n)}};var ca=class extends cn{constructor(e,t,n){super(new Uint32Array(e),t,n)}};var Rt=class extends cn{constructor(e,t,n){super(new Float32Array(e),t,n)}},Em=new Cn,Kr=new z,Gl=new z,Dn=class{constructor(e=new z,t=-1){this.isSphere=!0,this.center=e,this.radius=t}set(e,t){return this.center.copy(e),this.radius=t,this}setFromPoints(e,t){let n=this.center;t!==void 0?n.copy(t):Em.setFromPoints(e).getCenter(n);let s=0;for(let r=0,a=e.length;r<a;r++)s=Math.max(s,n.distanceToSquared(e[r]));return this.radius=Math.sqrt(s),this}copy(e){return this.center.copy(e.center),this.radius=e.radius,this}isEmpty(){return this.radius<0}makeEmpty(){return this.center.set(0,0,0),this.radius=-1,this}containsPoint(e){return e.distanceToSquared(this.center)<=this.radius*this.radius}distanceToPoint(e){return e.distanceTo(this.center)-this.radius}intersectsSphere(e){let t=this.radius+e.radius;return e.center.distanceToSquared(this.center)<=t*t}intersectsBox(e){return e.intersectsSphere(this)}intersectsPlane(e){return Math.abs(e.distanceToPoint(this.center))<=this.radius}clampPoint(e,t){let n=this.center.distanceToSquared(e);return t.copy(e),n>this.radius*this.radius&&(t.sub(this.center).normalize(),t.multiplyScalar(this.radius).add(this.center)),t}getBoundingBox(e){return this.isEmpty()?(e.makeEmpty(),e):(e.set(this.center,this.center),e.expandByScalar(this.radius),e)}applyMatrix4(e){return this.center.applyMatrix4(e),this.radius=this.radius*e.getMaxScaleOnAxis(),this}translate(e){return this.center.add(e),this}expandByPoint(e){if(this.isEmpty())return this.center.copy(e),this.radius=0,this;Kr.subVectors(e,this.center);let t=Kr.lengthSq();if(t>this.radius*this.radius){let n=Math.sqrt(t),s=(n-this.radius)*.5;this.center.addScaledVector(Kr,s/n),this.radius+=s}return this}union(e){return e.isEmpty()?this:this.isEmpty()?(this.copy(e),this):(this.center.equals(e.center)===!0?this.radius=Math.max(this.radius,e.radius):(Gl.subVectors(e.center,this.center).setLength(e.radius),this.expandByPoint(Kr.copy(e.center).add(Gl)),this.expandByPoint(Kr.copy(e.center).sub(Gl))),this)}equals(e){return e.center.equals(this.center)&&e.radius===this.radius}clone(){return new this.constructor().copy(this)}toJSON(){return{radius:this.radius,center:this.center.toArray()}}fromJSON(e){return this.radius=e.radius,this.center.fromArray(e.center),this}},Am=0,Xn=new gt,Vl=new zt,er=new z,Bn=new Cn,Yr=new Cn,pn=new z,Vt=class i extends ii{constructor(){super(),this.isBufferGeometry=!0,Object.defineProperty(this,"id",{value:Am++}),this.uuid=Yn(),this.name="",this.type="BufferGeometry",this.index=null,this.indirect=null,this.indirectOffset=0,this.attributes={},this.morphAttributes={},this.morphTargetsRelative=!1,this.groups=[],this.boundingBox=null,this.boundingSphere=null,this.drawRange={start:0,count:1/0},this.userData={},this._transformed=!1}getIndex(){return this.index}setIndex(e){return Array.isArray(e)?this.index=new(Zp(e)?ca:oa)(e,1):this.index=e,this}setIndirect(e,t=0){return this.indirect=e,this.indirectOffset=t,this}getIndirect(){return this.indirect}getAttribute(e){return this.attributes[e]}setAttribute(e,t){return this.attributes[e]=t,this}deleteAttribute(e){return delete this.attributes[e],this}hasAttribute(e){return this.attributes[e]!==void 0}addGroup(e,t,n=0){this.groups.push({start:e,count:t,materialIndex:n})}clearGroups(){this.groups=[]}setDrawRange(e,t){this.drawRange.start=e,this.drawRange.count=t}applyMatrix4(e){let t=this.attributes.position;t!==void 0&&(t.applyMatrix4(e),t.needsUpdate=!0);let n=this.attributes.normal;if(n!==void 0){let r=new pt().getNormalMatrix(e);n.applyNormalMatrix(r),n.needsUpdate=!0}let s=this.attributes.tangent;return s!==void 0&&(s.transformDirection(e),s.needsUpdate=!0),this.boundingBox!==null&&this.computeBoundingBox(),this.boundingSphere!==null&&this.computeBoundingSphere(),this._transformed=!0,this}applyQuaternion(e){return Xn.makeRotationFromQuaternion(e),this.applyMatrix4(Xn),this}rotateX(e){return Xn.makeRotationX(e),this.applyMatrix4(Xn),this}rotateY(e){return Xn.makeRotationY(e),this.applyMatrix4(Xn),this}rotateZ(e){return Xn.makeRotationZ(e),this.applyMatrix4(Xn),this}translate(e,t,n){return Xn.makeTranslation(e,t,n),this.applyMatrix4(Xn),this}scale(e,t,n){return Xn.makeScale(e,t,n),this.applyMatrix4(Xn),this}lookAt(e){return Vl.lookAt(e),Vl.updateMatrix(),this.applyMatrix4(Vl.matrix),this}center(){return this.computeBoundingBox(),this.boundingBox.getCenter(er).negate(),this.translate(er.x,er.y,er.z),this}setFromPoints(e){let t=this.getAttribute("position");if(t===void 0){let n=[];for(let s=0,r=e.length;s<r;s++){let a=e[s];n.push(a.x,a.y,a.z||0)}this.setAttribute("position",new Rt(n,3))}else{let n=Math.min(e.length,t.count);for(let s=0;s<n;s++){let r=e[s];t.setXYZ(s,r.x,r.y,r.z||0)}e.length>t.count&&st("BufferGeometry: Buffer size too small for points data. Use .dispose() and create a new geometry."),t.needsUpdate=!0}return this}computeBoundingBox(){this.boundingBox===null&&(this.boundingBox=new Cn);let e=this.attributes.position,t=this.morphAttributes.position;if(e&&e.isGLBufferAttribute){ut("BufferGeometry.computeBoundingBox(): GLBufferAttribute requires a manual bounding box.",this),this.boundingBox.set(new z(-1/0,-1/0,-1/0),new z(1/0,1/0,1/0));return}if(e!==void 0){if(this.boundingBox.setFromBufferAttribute(e),t)for(let n=0,s=t.length;n<s;n++){let r=t[n];Bn.setFromBufferAttribute(r),this.morphTargetsRelative?(pn.addVectors(this.boundingBox.min,Bn.min),this.boundingBox.expandByPoint(pn),pn.addVectors(this.boundingBox.max,Bn.max),this.boundingBox.expandByPoint(pn)):(this.boundingBox.expandByPoint(Bn.min),this.boundingBox.expandByPoint(Bn.max))}}else this.boundingBox.makeEmpty();(isNaN(this.boundingBox.min.x)||isNaN(this.boundingBox.min.y)||isNaN(this.boundingBox.min.z))&&ut('BufferGeometry.computeBoundingBox(): Computed min/max have NaN values. The "position" attribute is likely to have NaN values.',this)}computeBoundingSphere(){this.boundingSphere===null&&(this.boundingSphere=new Dn);let e=this.attributes.position,t=this.morphAttributes.position;if(e&&e.isGLBufferAttribute){ut("BufferGeometry.computeBoundingSphere(): GLBufferAttribute requires a manual bounding sphere.",this),this.boundingSphere.set(new z,1/0);return}if(e){let n=this.boundingSphere.center;if(Bn.setFromBufferAttribute(e),t)for(let r=0,a=t.length;r<a;r++){let o=t[r];Yr.setFromBufferAttribute(o),this.morphTargetsRelative?(pn.addVectors(Bn.min,Yr.min),Bn.expandByPoint(pn),pn.addVectors(Bn.max,Yr.max),Bn.expandByPoint(pn)):(Bn.expandByPoint(Yr.min),Bn.expandByPoint(Yr.max))}Bn.getCenter(n);let s=0;for(let r=0,a=e.count;r<a;r++)pn.fromBufferAttribute(e,r),s=Math.max(s,n.distanceToSquared(pn));if(t)for(let r=0,a=t.length;r<a;r++){let o=t[r],l=this.morphTargetsRelative;for(let c=0,h=o.count;c<h;c++)pn.fromBufferAttribute(o,c),l&&(er.fromBufferAttribute(e,c),pn.add(er)),s=Math.max(s,n.distanceToSquared(pn))}this.boundingSphere.radius=Math.sqrt(s),isNaN(this.boundingSphere.radius)&&ut('BufferGeometry.computeBoundingSphere(): Computed radius is NaN. The "position" attribute is likely to have NaN values.',this)}}computeTangents(){let e=this.index,t=this.attributes;if(e===null||t.position===void 0||t.normal===void 0||t.uv===void 0){ut("BufferGeometry: .computeTangents() failed. Missing required attributes (index, position, normal or uv)");return}let n=t.position,s=t.normal,r=t.uv,a=this.getAttribute("tangent");(a===void 0||a.count!==n.count)&&(a=new cn(new Float32Array(4*n.count),4),this.setAttribute("tangent",a));let o=[],l=[];for(let y=0;y<n.count;y++)o[y]=new z,l[y]=new z;let c=new z,h=new z,u=new z,d=new Ee,f=new Ee,m=new Ee,b=new z,g=new z;function p(y,E,T){c.fromBufferAttribute(n,y),h.fromBufferAttribute(n,E),u.fromBufferAttribute(n,T),d.fromBufferAttribute(r,y),f.fromBufferAttribute(r,E),m.fromBufferAttribute(r,T),h.sub(c),u.sub(c),f.sub(d),m.sub(d);let P=1/(f.x*m.y-m.x*f.y);isFinite(P)&&(b.copy(h).multiplyScalar(m.y).addScaledVector(u,-f.y).multiplyScalar(P),g.copy(u).multiplyScalar(f.x).addScaledVector(h,-m.x).multiplyScalar(P),o[y].add(b),o[E].add(b),o[T].add(b),l[y].add(g),l[E].add(g),l[T].add(g))}let v=this.groups;v.length===0&&(v=[{start:0,count:e.count}]);for(let y=0,E=v.length;y<E;++y){let T=v[y],P=T.start,D=T.count;for(let B=P,L=P+D;B<L;B+=3)p(e.getX(B+0),e.getX(B+1),e.getX(B+2))}let S=new z,x=new z,M=new z,w=new z;function R(y){M.fromBufferAttribute(s,y),w.copy(M);let E=o[y];S.copy(E),S.sub(M.multiplyScalar(M.dot(E))).normalize(),x.crossVectors(w,E);let P=x.dot(l[y])<0?-1:1;a.setXYZW(y,S.x,S.y,S.z,P)}for(let y=0,E=v.length;y<E;++y){let T=v[y],P=T.start,D=T.count;for(let B=P,L=P+D;B<L;B+=3)R(e.getX(B+0)),R(e.getX(B+1)),R(e.getX(B+2))}this._transformed=!0}computeVertexNormals(){let e=this.index,t=this.getAttribute("position");if(t!==void 0){let n=this.getAttribute("normal");if(n===void 0||n.count!==t.count)n=new cn(new Float32Array(t.count*3),3),this.setAttribute("normal",n);else for(let d=0,f=n.count;d<f;d++)n.setXYZ(d,0,0,0);let s=new z,r=new z,a=new z,o=new z,l=new z,c=new z,h=new z,u=new z;if(e)for(let d=0,f=e.count;d<f;d+=3){let m=e.getX(d+0),b=e.getX(d+1),g=e.getX(d+2);s.fromBufferAttribute(t,m),r.fromBufferAttribute(t,b),a.fromBufferAttribute(t,g),h.subVectors(a,r),u.subVectors(s,r),h.cross(u),o.fromBufferAttribute(n,m),l.fromBufferAttribute(n,b),c.fromBufferAttribute(n,g),o.add(h),l.add(h),c.add(h),n.setXYZ(m,o.x,o.y,o.z),n.setXYZ(b,l.x,l.y,l.z),n.setXYZ(g,c.x,c.y,c.z)}else for(let d=0,f=t.count;d<f;d+=3)s.fromBufferAttribute(t,d+0),r.fromBufferAttribute(t,d+1),a.fromBufferAttribute(t,d+2),h.subVectors(a,r),u.subVectors(s,r),h.cross(u),n.setXYZ(d+0,h.x,h.y,h.z),n.setXYZ(d+1,h.x,h.y,h.z),n.setXYZ(d+2,h.x,h.y,h.z);this.normalizeNormals(),n.needsUpdate=!0}}normalizeNormals(){let e=this.attributes.normal;for(let t=0,n=e.count;t<n;t++)pn.fromBufferAttribute(e,t),pn.normalize(),e.setXYZ(t,pn.x,pn.y,pn.z)}toNonIndexed(){function e(o,l){let c=o.array,h=o.itemSize,u=o.normalized,d=new c.constructor(l.length*h),f=0,m=0;for(let b=0,g=l.length;b<g;b++){o.isInterleavedBufferAttribute?f=l[b]*o.data.stride+o.offset:f=l[b]*h;for(let p=0;p<h;p++)d[m++]=c[f++]}return new cn(d,h,u)}if(this.index===null)return st("BufferGeometry.toNonIndexed(): BufferGeometry is already non-indexed."),this;let t=new i,n=this.index.array,s=this.attributes;for(let o in s){let l=s[o],c=e(l,n);t.setAttribute(o,c)}let r=this.morphAttributes;for(let o in r){let l=[],c=r[o];for(let h=0,u=c.length;h<u;h++){let d=c[h],f=e(d,n);l.push(f)}t.morphAttributes[o]=l}t.morphTargetsRelative=this.morphTargetsRelative;let a=this.groups;for(let o=0,l=a.length;o<l;o++){let c=a[o];t.addGroup(c.start,c.count,c.materialIndex)}return t}toJSON(){let e={metadata:{version:4.7,type:"BufferGeometry",generator:"BufferGeometry.toJSON"}};if(e.uuid=this.uuid,e.type=this.parameters!==void 0&&this._transformed===!0?"BufferGeometry":this.type,e.name=this.name,Object.keys(this.userData).length>0&&(e.userData=this.userData),this.parameters!==void 0&&this._transformed!==!0){let l=this.parameters;for(let c in l)l[c]!==void 0&&(e[c]=l[c]);return e}e.data={attributes:{}};let t=this.index;t!==null&&(e.data.index={type:t.array.constructor.name,array:Array.prototype.slice.call(t.array)});let n=this.attributes;for(let l in n){let c=n[l];e.data.attributes[l]=c.toJSON(e.data)}let s={},r=!1;for(let l in this.morphAttributes){let c=this.morphAttributes[l],h=[];for(let u=0,d=c.length;u<d;u++){let f=c[u];h.push(f.toJSON(e.data))}h.length>0&&(s[l]=h,r=!0)}r&&(e.data.morphAttributes=s,e.data.morphTargetsRelative=this.morphTargetsRelative);let a=this.groups;a.length>0&&(e.data.groups=JSON.parse(JSON.stringify(a)));let o=this.boundingSphere;return o!==null&&(e.data.boundingSphere=o.toJSON()),e}clone(){return new this.constructor().copy(this)}copy(e){this.index=null,this.attributes={},this.morphAttributes={},this.groups=[],this.boundingBox=null,this.boundingSphere=null;let t={};this.name=e.name;let n=e.index;n!==null&&this.setIndex(n.clone());let s=e.attributes;for(let c in s){let h=s[c];this.setAttribute(c,h.clone(t))}let r=e.morphAttributes;for(let c in r){let h=[],u=r[c];for(let d=0,f=u.length;d<f;d++)h.push(u[d].clone(t));this.morphAttributes[c]=h}this.morphTargetsRelative=e.morphTargetsRelative;let a=e.groups;for(let c=0,h=a.length;c<h;c++){let u=a[c];this.addGroup(u.start,u.count,u.materialIndex)}let o=e.boundingBox;o!==null&&(this.boundingBox=o.clone());let l=e.boundingSphere;return l!==null&&(this.boundingSphere=l.clone()),this.drawRange.start=e.drawRange.start,this.drawRange.count=e.drawRange.count,this.userData=e.userData,this._transformed=e._transformed,this}dispose(){this.dispatchEvent({type:"dispose"})}},mr=class{constructor(e,t){this.isInterleavedBuffer=!0,this.array=e,this.stride=t,this.count=e!==void 0?e.length/t:0,this.usage=kh,this.updateRanges=[],this.version=0,this.uuid=Yn()}onUploadCallback(){}set needsUpdate(e){e===!0&&this.version++}setUsage(e){return this.usage=e,this}addUpdateRange(e,t){this.updateRanges.push({start:e,count:t})}clearUpdateRanges(){this.updateRanges.length=0}copy(e){return this.array=new e.array.constructor(e.array),this.count=e.count,this.stride=e.stride,this.usage=e.usage,this}copyAt(e,t,n){e*=this.stride,n*=t.stride;for(let s=0,r=this.stride;s<r;s++)this.array[e+s]=t.array[n+s];return this}set(e,t=0){return this.array.set(e,t),this}clone(e){e.arrayBuffers===void 0&&(e.arrayBuffers={}),this.array.buffer._uuid===void 0&&(this.array.buffer._uuid=Yn()),e.arrayBuffers[this.array.buffer._uuid]===void 0&&(e.arrayBuffers[this.array.buffer._uuid]=this.array.slice(0).buffer);let t=new this.array.constructor(e.arrayBuffers[this.array.buffer._uuid]),n=new this.constructor(t,this.stride);return n.setUsage(this.usage),n}onUpload(e){return this.onUploadCallback=e,this}toJSON(e){e.arrayBuffers===void 0&&(e.arrayBuffers={}),this.array.buffer._uuid===void 0&&(this.array.buffer._uuid=Yn()),e.arrayBuffers[this.array.buffer._uuid]===void 0&&(e.arrayBuffers[this.array.buffer._uuid]=Array.from(new Uint32Array(this.array.buffer)));let t={uuid:this.uuid,buffer:this.array.buffer._uuid,type:this.array.constructor.name,stride:this.stride};return t.usage=this.usage,t}},An=new z,gr=class i{constructor(e,t,n,s=!1){this.isInterleavedBufferAttribute=!0,this.name="",this.data=e,this.itemSize=t,this.offset=n,this.normalized=s}get count(){return this.data.count}get array(){return this.data.array}set needsUpdate(e){this.data.needsUpdate=e}applyMatrix4(e){for(let t=0,n=this.data.count;t<n;t++)An.fromBufferAttribute(this,t),An.applyMatrix4(e),this.setXYZ(t,An.x,An.y,An.z);return this}applyNormalMatrix(e){for(let t=0,n=this.count;t<n;t++)An.fromBufferAttribute(this,t),An.applyNormalMatrix(e),this.setXYZ(t,An.x,An.y,An.z);return this}transformDirection(e){for(let t=0,n=this.count;t<n;t++)An.fromBufferAttribute(this,t),An.transformDirection(e),this.setXYZ(t,An.x,An.y,An.z);return this}getComponent(e,t){let n=this.array[e*this.data.stride+this.offset+t];return this.normalized&&(n=ti(n,this.array)),n}setComponent(e,t,n){return this.normalized&&(n=Dt(n,this.array)),this.data.array[e*this.data.stride+this.offset+t]=n,this}setX(e,t){return this.normalized&&(t=Dt(t,this.array)),this.data.array[e*this.data.stride+this.offset]=t,this}setY(e,t){return this.normalized&&(t=Dt(t,this.array)),this.data.array[e*this.data.stride+this.offset+1]=t,this}setZ(e,t){return this.normalized&&(t=Dt(t,this.array)),this.data.array[e*this.data.stride+this.offset+2]=t,this}setW(e,t){return this.normalized&&(t=Dt(t,this.array)),this.data.array[e*this.data.stride+this.offset+3]=t,this}getX(e){let t=this.data.array[e*this.data.stride+this.offset];return this.normalized&&(t=ti(t,this.array)),t}getY(e){let t=this.data.array[e*this.data.stride+this.offset+1];return this.normalized&&(t=ti(t,this.array)),t}getZ(e){let t=this.data.array[e*this.data.stride+this.offset+2];return this.normalized&&(t=ti(t,this.array)),t}getW(e){let t=this.data.array[e*this.data.stride+this.offset+3];return this.normalized&&(t=ti(t,this.array)),t}setXY(e,t,n){return e=e*this.data.stride+this.offset,this.normalized&&(t=Dt(t,this.array),n=Dt(n,this.array)),this.data.array[e+0]=t,this.data.array[e+1]=n,this}setXYZ(e,t,n,s){return e=e*this.data.stride+this.offset,this.normalized&&(t=Dt(t,this.array),n=Dt(n,this.array),s=Dt(s,this.array)),this.data.array[e+0]=t,this.data.array[e+1]=n,this.data.array[e+2]=s,this}setXYZW(e,t,n,s,r){return e=e*this.data.stride+this.offset,this.normalized&&(t=Dt(t,this.array),n=Dt(n,this.array),s=Dt(s,this.array),r=Dt(r,this.array)),this.data.array[e+0]=t,this.data.array[e+1]=n,this.data.array[e+2]=s,this.data.array[e+3]=r,this}clone(e){if(e===void 0){ra("InterleavedBufferAttribute.clone(): Cloning an interleaved buffer attribute will de-interleave buffer data.");let t=[];for(let n=0;n<this.count;n++){let s=n*this.data.stride+this.offset;for(let r=0;r<this.itemSize;r++)t.push(this.data.array[s+r])}return new cn(new this.array.constructor(t),this.itemSize,this.normalized)}else return e.interleavedBuffers===void 0&&(e.interleavedBuffers={}),e.interleavedBuffers[this.data.uuid]===void 0&&(e.interleavedBuffers[this.data.uuid]=this.data.clone(e)),new i(e.interleavedBuffers[this.data.uuid],this.itemSize,this.offset,this.normalized)}toJSON(e){if(e===void 0){ra("InterleavedBufferAttribute.toJSON(): Serializing an interleaved buffer attribute will de-interleave buffer data.");let t=[];for(let n=0;n<this.count;n++){let s=n*this.data.stride+this.offset;for(let r=0;r<this.itemSize;r++)t.push(this.data.array[s+r])}return{itemSize:this.itemSize,type:this.array.constructor.name,array:t,normalized:this.normalized}}else return e.interleavedBuffers===void 0&&(e.interleavedBuffers={}),e.interleavedBuffers[this.data.uuid]===void 0&&(e.interleavedBuffers[this.data.uuid]=this.data.toJSON(e)),{isInterleavedBufferAttribute:!0,itemSize:this.itemSize,data:this.data.uuid,offset:this.offset,normalized:this.normalized}}},Hl=new z,Rm=new z,Cm=new pt,zn=class{constructor(e=new z(1,0,0),t=0){this.isPlane=!0,this.normal=e,this.constant=t}set(e,t){return this.normal.copy(e),this.constant=t,this}setComponents(e,t,n,s){return this.normal.set(e,t,n),this.constant=s,this}setFromNormalAndCoplanarPoint(e,t){return this.normal.copy(e),this.constant=-t.dot(this.normal),this}setFromCoplanarPoints(e,t,n){let s=Hl.subVectors(n,t).cross(Rm.subVectors(e,t)).normalize();return this.setFromNormalAndCoplanarPoint(s,e),this}copy(e){return this.normal.copy(e.normal),this.constant=e.constant,this}normalize(){let e=1/this.normal.length();return this.normal.multiplyScalar(e),this.constant*=e,this}negate(){return this.constant*=-1,this.normal.negate(),this}distanceToPoint(e){return this.normal.dot(e)+this.constant}distanceToSphere(e){return this.distanceToPoint(e.center)-e.radius}projectPoint(e,t){return t.copy(e).addScaledVector(this.normal,-this.distanceToPoint(e))}intersectLine(e,t,n=!0){let s=e.delta(Hl),r=this.normal.dot(s);if(r===0)return this.distanceToPoint(e.start)===0?t.copy(e.start):null;let a=-(e.start.dot(this.normal)+this.constant)/r;return n===!0&&(a<0||a>1)?null:t.copy(e.start).addScaledVector(s,a)}intersectsLine(e){let t=this.distanceToPoint(e.start),n=this.distanceToPoint(e.end);return t<0&&n>0||n<0&&t>0}intersectsBox(e){return e.intersectsPlane(this)}intersectsSphere(e){return e.intersectsPlane(this)}coplanarPoint(e){return e.copy(this.normal).multiplyScalar(-this.constant)}applyMatrix4(e,t){let n=t||Cm.getNormalMatrix(e),s=this.coplanarPoint(Hl).applyMatrix4(e),r=this.normal.applyMatrix3(n).normalize();return this.constant=-s.dot(r),this}translate(e){return this.constant-=e.dot(this.normal),this}equals(e){return e.normal.equals(this.normal)&&e.constant===this.constant}clone(){return new this.constructor().copy(this)}toJSON(){return{normal:this.normal.toArray(),constant:this.constant}}fromJSON(e){return this.normal.fromArray(e.normal),this.constant=e.constant,this}},Pm=0,Pn=class extends ii{constructor(){super(),this.isMaterial=!0,Object.defineProperty(this,"id",{value:Pm++}),this.uuid=Yn(),this.name="",this.type="Material",this.blending=ls,this.side=yi,this.vertexColors=!1,this.opacity=1,this.transparent=!1,this.alphaHash=!1,this.blendSrc=yh,this.blendDst=Mh,this.blendEquation=Fs,this.blendSrcAlpha=null,this.blendDstAlpha=null,this.blendEquationAlpha=null,this.blendColor=new rt(0,0,0),this.blendAlpha=0,this.depthFunc=or,this.depthTest=!0,this.depthWrite=!0,this.stencilWriteMask=255,this.stencilFunc=gf,this.stencilRef=0,this.stencilFuncMask=255,this.stencilFail=Fo,this.stencilZFail=Fo,this.stencilZPass=Fo,this.stencilWrite=!1,this.clippingPlanes=null,this.clipIntersection=!1,this.clipShadows=!1,this.shadowSide=null,this.colorWrite=!0,this.precision=null,this.polygonOffset=!1,this.polygonOffsetFactor=0,this.polygonOffsetUnits=0,this.dithering=!1,this.alphaToCoverage=!1,this.premultipliedAlpha=!1,this.forceSinglePass=!1,this.allowOverride=!0,this.visible=!0,this.toneMapped=!0,this.userData={},this.version=0,this._alphaTest=0}get alphaTest(){return this._alphaTest}set alphaTest(e){this._alphaTest>0!=e>0&&this.version++,this._alphaTest=e}onBeforeRender(){}onBeforeCompile(){}customProgramCacheKey(){return this.onBeforeCompile.toString()}setValues(e){if(e!==void 0)for(let t in e){let n=e[t];if(n===void 0){st(`Material: parameter '${t}' has value of undefined.`);continue}let s=this[t];if(s===void 0){st(`Material: '${t}' is not a property of THREE.${this.type}.`);continue}s&&s.isColor?s.set(n):s&&s.isVector2&&n&&n.isVector2||s&&s.isEuler&&n&&n.isEuler||s&&s.isVector3&&n&&n.isVector3?s.copy(n):this[t]=n}}toJSON(e){let t=e===void 0||typeof e=="string";t&&(e={textures:{},images:{}});let n={metadata:{version:4.7,type:"Material",generator:"Material.toJSON"}};n.uuid=this.uuid,n.type=this.type,n.blending=this.blending,n.side=this.side,n.shadowSide=this.shadowSide,n.vertexColors=this.vertexColors,n.opacity=this.opacity,n.transparent=this.transparent,n.blendSrc=this.blendSrc,n.blendDst=this.blendDst,n.blendEquation=this.blendEquation,n.blendSrcAlpha=this.blendSrcAlpha,n.blendDstAlpha=this.blendDstAlpha,n.blendEquationAlpha=this.blendEquationAlpha,n.blendColor=this.blendColor.getHex(),n.blendAlpha=this.blendAlpha,n.depthFunc=this.depthFunc,n.depthTest=this.depthTest,n.depthWrite=this.depthWrite,n.colorWrite=this.colorWrite,n.clipIntersection=this.clipIntersection,n.clipShadows=this.clipShadows,n.stencilWriteMask=this.stencilWriteMask,n.stencilFunc=this.stencilFunc,n.stencilRef=this.stencilRef,n.stencilFuncMask=this.stencilFuncMask,n.stencilFail=this.stencilFail,n.stencilZFail=this.stencilZFail,n.stencilZPass=this.stencilZPass,n.stencilWrite=this.stencilWrite,n.polygonOffset=this.polygonOffset,n.polygonOffsetFactor=this.polygonOffsetFactor,n.polygonOffsetUnits=this.polygonOffsetUnits,n.dithering=this.dithering,n.alphaTest=this.alphaTest,n.alphaHash=this.alphaHash,n.alphaToCoverage=this.alphaToCoverage,n.premultipliedAlpha=this.premultipliedAlpha,n.forceSinglePass=this.forceSinglePass,n.allowOverride=this.allowOverride,n.visible=this.visible,n.toneMapped=this.toneMapped,n.name=this.name,this.color&&this.color.isColor&&(n.color=this.color.getHex()),this.roughness!==void 0&&(n.roughness=this.roughness),this.metalness!==void 0&&(n.metalness=this.metalness),this.sheen!==void 0&&(n.sheen=this.sheen),this.sheenColor&&this.sheenColor.isColor&&(n.sheenColor=this.sheenColor.getHex()),this.sheenRoughness!==void 0&&(n.sheenRoughness=this.sheenRoughness),this.emissive&&this.emissive.isColor&&(n.emissive=this.emissive.getHex()),this.emissiveIntensity!==void 0&&(n.emissiveIntensity=this.emissiveIntensity),this.specular&&this.specular.isColor&&(n.specular=this.specular.getHex()),this.specularIntensity!==void 0&&(n.specularIntensity=this.specularIntensity),this.specularColor&&this.specularColor.isColor&&(n.specularColor=this.specularColor.getHex()),this.shininess!==void 0&&(n.shininess=this.shininess),this.clearcoat!==void 0&&(n.clearcoat=this.clearcoat),this.clearcoatRoughness!==void 0&&(n.clearcoatRoughness=this.clearcoatRoughness),this.clearcoatMap&&this.clearcoatMap.isTexture&&(n.clearcoatMap=this.clearcoatMap.toJSON(e).uuid),this.clearcoatRoughnessMap&&this.clearcoatRoughnessMap.isTexture&&(n.clearcoatRoughnessMap=this.clearcoatRoughnessMap.toJSON(e).uuid),this.clearcoatNormalMap&&this.clearcoatNormalMap.isTexture&&(n.clearcoatNormalMap=this.clearcoatNormalMap.toJSON(e).uuid,n.clearcoatNormalScale=this.clearcoatNormalScale.toArray()),this.sheenColorMap&&this.sheenColorMap.isTexture&&(n.sheenColorMap=this.sheenColorMap.toJSON(e).uuid),this.sheenRoughnessMap&&this.sheenRoughnessMap.isTexture&&(n.sheenRoughnessMap=this.sheenRoughnessMap.toJSON(e).uuid),this.dispersion!==void 0&&(n.dispersion=this.dispersion),this.retroreflectivity!==void 0&&(n.retroreflectivity=this.retroreflectivity),this.iridescence!==void 0&&(n.iridescence=this.iridescence),this.iridescenceIOR!==void 0&&(n.iridescenceIOR=this.iridescenceIOR),this.iridescenceThicknessRange!==void 0&&(n.iridescenceThicknessRange=this.iridescenceThicknessRange),this.iridescenceMap&&this.iridescenceMap.isTexture&&(n.iridescenceMap=this.iridescenceMap.toJSON(e).uuid),this.iridescenceThicknessMap&&this.iridescenceThicknessMap.isTexture&&(n.iridescenceThicknessMap=this.iridescenceThicknessMap.toJSON(e).uuid),this.anisotropy!==void 0&&(n.anisotropy=this.anisotropy),this.anisotropyRotation!==void 0&&(n.anisotropyRotation=this.anisotropyRotation),this.anisotropyMap&&this.anisotropyMap.isTexture&&(n.anisotropyMap=this.anisotropyMap.toJSON(e).uuid),this.map&&this.map.isTexture&&(n.map=this.map.toJSON(e).uuid),this.matcap&&this.matcap.isTexture&&(n.matcap=this.matcap.toJSON(e).uuid),this.alphaMap&&this.alphaMap.isTexture&&(n.alphaMap=this.alphaMap.toJSON(e).uuid),this.lightMap&&this.lightMap.isTexture&&(n.lightMap=this.lightMap.toJSON(e).uuid,n.lightMapIntensity=this.lightMapIntensity),this.aoMap&&this.aoMap.isTexture&&(n.aoMap=this.aoMap.toJSON(e).uuid,n.aoMapIntensity=this.aoMapIntensity),this.bumpMap&&this.bumpMap.isTexture&&(n.bumpMap=this.bumpMap.toJSON(e).uuid,n.bumpScale=this.bumpScale),this.normalMap&&this.normalMap.isTexture&&(n.normalMap=this.normalMap.toJSON(e).uuid,n.normalMapType=this.normalMapType,n.normalScale=this.normalScale.toArray()),this.displacementMap&&this.displacementMap.isTexture&&(n.displacementMap=this.displacementMap.toJSON(e).uuid,n.displacementScale=this.displacementScale,n.displacementBias=this.displacementBias),this.roughnessMap&&this.roughnessMap.isTexture&&(n.roughnessMap=this.roughnessMap.toJSON(e).uuid),this.metalnessMap&&this.metalnessMap.isTexture&&(n.metalnessMap=this.metalnessMap.toJSON(e).uuid),this.emissiveMap&&this.emissiveMap.isTexture&&(n.emissiveMap=this.emissiveMap.toJSON(e).uuid),this.specularMap&&this.specularMap.isTexture&&(n.specularMap=this.specularMap.toJSON(e).uuid),this.specularIntensityMap&&this.specularIntensityMap.isTexture&&(n.specularIntensityMap=this.specularIntensityMap.toJSON(e).uuid),this.specularColorMap&&this.specularColorMap.isTexture&&(n.specularColorMap=this.specularColorMap.toJSON(e).uuid),this.envMap&&this.envMap.isTexture&&(n.envMap=this.envMap.toJSON(e).uuid,this.combine!==void 0&&(n.combine=this.combine)),this.envMapRotation!==void 0&&(n.envMapRotation=this.envMapRotation.toArray()),this.envMapIntensity!==void 0&&(n.envMapIntensity=this.envMapIntensity),this.reflectivity!==void 0&&(n.reflectivity=this.reflectivity),this.refractionRatio!==void 0&&(n.refractionRatio=this.refractionRatio),this.gradientMap&&this.gradientMap.isTexture&&(n.gradientMap=this.gradientMap.toJSON(e).uuid),this.transmission!==void 0&&(n.transmission=this.transmission),this.transmissionMap&&this.transmissionMap.isTexture&&(n.transmissionMap=this.transmissionMap.toJSON(e).uuid),this.thickness!==void 0&&(n.thickness=this.thickness),this.thicknessMap&&this.thicknessMap.isTexture&&(n.thicknessMap=this.thicknessMap.toJSON(e).uuid),this.attenuationDistance!==void 0&&(n.attenuationDistance=this.attenuationDistance),this.attenuationColor!==void 0&&(n.attenuationColor=this.attenuationColor.getHex()),this.size!==void 0&&(n.size=this.size),this.sizeAttenuation!==void 0&&(n.sizeAttenuation=this.sizeAttenuation),Array.isArray(this.clippingPlanes)&&this.clippingPlanes.length>0&&(n.clippingPlanes=this.clippingPlanes.map(r=>r.toJSON())),this.rotation!==void 0&&(n.rotation=this.rotation),this.depthPacking!==void 0&&(n.depthPacking=this.depthPacking),this.linewidth!==void 0&&(n.linewidth=this.linewidth),this.linecap!==void 0&&(n.linecap=this.linecap),this.linejoin!==void 0&&(n.linejoin=this.linejoin),this.dashSize!==void 0&&(n.dashSize=this.dashSize),this.gapSize!==void 0&&(n.gapSize=this.gapSize),this.scale!==void 0&&(n.scale=this.scale),this.wireframe!==void 0&&(n.wireframe=this.wireframe),this.wireframeLinewidth!==void 0&&(n.wireframeLinewidth=this.wireframeLinewidth),this.wireframeLinecap!==void 0&&(n.wireframeLinecap=this.wireframeLinecap),this.wireframeLinejoin!==void 0&&(n.wireframeLinejoin=this.wireframeLinejoin),this.flatShading!==void 0&&(n.flatShading=this.flatShading),this.fog!==void 0&&(n.fog=this.fog),Object.keys(this.userData).length>0&&(n.userData=this.userData);function s(r){let a=[];for(let o in r){let l=r[o];delete l.metadata,a.push(l)}return a}if(t){let r=s(e.textures),a=s(e.images);r.length>0&&(n.textures=r),a.length>0&&(n.images=a)}return n}fromJSON(e,t){if(e.uuid!==void 0&&(this.uuid=e.uuid),e.name!==void 0&&(this.name=e.name),e.color!==void 0&&this.color!==void 0&&this.color.setHex(e.color),e.roughness!==void 0&&(this.roughness=e.roughness),e.metalness!==void 0&&(this.metalness=e.metalness),e.sheen!==void 0&&(this.sheen=e.sheen),e.sheenColor!==void 0&&(this.sheenColor=new rt().setHex(e.sheenColor)),e.sheenRoughness!==void 0&&(this.sheenRoughness=e.sheenRoughness),e.emissive!==void 0&&this.emissive!==void 0&&this.emissive.setHex(e.emissive),e.specular!==void 0&&this.specular!==void 0&&this.specular.setHex(e.specular),e.specularIntensity!==void 0&&(this.specularIntensity=e.specularIntensity),e.specularColor!==void 0&&this.specularColor!==void 0&&this.specularColor.setHex(e.specularColor),e.shininess!==void 0&&(this.shininess=e.shininess),e.clearcoat!==void 0&&(this.clearcoat=e.clearcoat),e.clearcoatRoughness!==void 0&&(this.clearcoatRoughness=e.clearcoatRoughness),e.dispersion!==void 0&&(this.dispersion=e.dispersion),e.retroreflectivity!==void 0&&(this.retroreflectivity=e.retroreflectivity),e.iridescence!==void 0&&(this.iridescence=e.iridescence),e.iridescenceIOR!==void 0&&(this.iridescenceIOR=e.iridescenceIOR),e.iridescenceThicknessRange!==void 0&&(this.iridescenceThicknessRange=e.iridescenceThicknessRange),e.transmission!==void 0&&(this.transmission=e.transmission),e.thickness!==void 0&&(this.thickness=e.thickness),e.attenuationDistance!==void 0&&(this.attenuationDistance=e.attenuationDistance),e.attenuationColor!==void 0&&this.attenuationColor!==void 0&&this.attenuationColor.setHex(e.attenuationColor),e.anisotropy!==void 0&&(this.anisotropy=e.anisotropy),e.anisotropyRotation!==void 0&&(this.anisotropyRotation=e.anisotropyRotation),e.fog!==void 0&&(this.fog=e.fog),e.flatShading!==void 0&&(this.flatShading=e.flatShading),e.blending!==void 0&&(this.blending=e.blending),e.combine!==void 0&&(this.combine=e.combine),e.side!==void 0&&(this.side=e.side),e.shadowSide!==void 0&&(this.shadowSide=e.shadowSide),e.opacity!==void 0&&(this.opacity=e.opacity),e.transparent!==void 0&&(this.transparent=e.transparent),e.alphaTest!==void 0&&(this.alphaTest=e.alphaTest),e.alphaHash!==void 0&&(this.alphaHash=e.alphaHash),e.depthFunc!==void 0&&(this.depthFunc=e.depthFunc),e.depthTest!==void 0&&(this.depthTest=e.depthTest),e.depthWrite!==void 0&&(this.depthWrite=e.depthWrite),e.colorWrite!==void 0&&(this.colorWrite=e.colorWrite),e.clippingPlanes!==void 0&&(this.clippingPlanes=e.clippingPlanes.map(n=>new zn().fromJSON(n))),e.clipIntersection!==void 0&&(this.clipIntersection=e.clipIntersection),e.clipShadows!==void 0&&(this.clipShadows=e.clipShadows),e.depthPacking!==void 0&&(this.depthPacking=e.depthPacking),e.blendSrc!==void 0&&(this.blendSrc=e.blendSrc),e.blendDst!==void 0&&(this.blendDst=e.blendDst),e.blendEquation!==void 0&&(this.blendEquation=e.blendEquation),e.blendSrcAlpha!==void 0&&(this.blendSrcAlpha=e.blendSrcAlpha),e.blendDstAlpha!==void 0&&(this.blendDstAlpha=e.blendDstAlpha),e.blendEquationAlpha!==void 0&&(this.blendEquationAlpha=e.blendEquationAlpha),e.blendColor!==void 0&&this.blendColor!==void 0&&this.blendColor.setHex(e.blendColor),e.blendAlpha!==void 0&&(this.blendAlpha=e.blendAlpha),e.stencilWriteMask!==void 0&&(this.stencilWriteMask=e.stencilWriteMask),e.stencilFunc!==void 0&&(this.stencilFunc=e.stencilFunc),e.stencilRef!==void 0&&(this.stencilRef=e.stencilRef),e.stencilFuncMask!==void 0&&(this.stencilFuncMask=e.stencilFuncMask),e.stencilFail!==void 0&&(this.stencilFail=e.stencilFail),e.stencilZFail!==void 0&&(this.stencilZFail=e.stencilZFail),e.stencilZPass!==void 0&&(this.stencilZPass=e.stencilZPass),e.stencilWrite!==void 0&&(this.stencilWrite=e.stencilWrite),e.wireframe!==void 0&&(this.wireframe=e.wireframe),e.wireframeLinewidth!==void 0&&(this.wireframeLinewidth=e.wireframeLinewidth),e.wireframeLinecap!==void 0&&(this.wireframeLinecap=e.wireframeLinecap),e.wireframeLinejoin!==void 0&&(this.wireframeLinejoin=e.wireframeLinejoin),e.rotation!==void 0&&(this.rotation=e.rotation),e.linewidth!==void 0&&(this.linewidth=e.linewidth),e.linecap!==void 0&&(this.linecap=e.linecap),e.linejoin!==void 0&&(this.linejoin=e.linejoin),e.dashSize!==void 0&&(this.dashSize=e.dashSize),e.gapSize!==void 0&&(this.gapSize=e.gapSize),e.scale!==void 0&&(this.scale=e.scale),e.polygonOffset!==void 0&&(this.polygonOffset=e.polygonOffset),e.polygonOffsetFactor!==void 0&&(this.polygonOffsetFactor=e.polygonOffsetFactor),e.polygonOffsetUnits!==void 0&&(this.polygonOffsetUnits=e.polygonOffsetUnits),e.dithering!==void 0&&(this.dithering=e.dithering),e.alphaToCoverage!==void 0&&(this.alphaToCoverage=e.alphaToCoverage),e.premultipliedAlpha!==void 0&&(this.premultipliedAlpha=e.premultipliedAlpha),e.forceSinglePass!==void 0&&(this.forceSinglePass=e.forceSinglePass),e.allowOverride!==void 0&&(this.allowOverride=e.allowOverride),e.visible!==void 0&&(this.visible=e.visible),e.toneMapped!==void 0&&(this.toneMapped=e.toneMapped),e.userData!==void 0&&(this.userData=e.userData),e.vertexColors!==void 0&&(typeof e.vertexColors=="number"?this.vertexColors=e.vertexColors>0:this.vertexColors=e.vertexColors),e.size!==void 0&&(this.size=e.size),e.sizeAttenuation!==void 0&&(this.sizeAttenuation=e.sizeAttenuation),e.map!==void 0&&(this.map=t[e.map]||null),e.matcap!==void 0&&(this.matcap=t[e.matcap]||null),e.alphaMap!==void 0&&(this.alphaMap=t[e.alphaMap]||null),e.bumpMap!==void 0&&(this.bumpMap=t[e.bumpMap]||null),e.bumpScale!==void 0&&(this.bumpScale=e.bumpScale),e.normalMap!==void 0&&(this.normalMap=t[e.normalMap]||null),e.normalMapType!==void 0&&(this.normalMapType=e.normalMapType),e.normalScale!==void 0){let n=e.normalScale;Array.isArray(n)===!1&&(n=[n,n]),this.normalScale=new Ee().fromArray(n)}return e.displacementMap!==void 0&&(this.displacementMap=t[e.displacementMap]||null),e.displacementScale!==void 0&&(this.displacementScale=e.displacementScale),e.displacementBias!==void 0&&(this.displacementBias=e.displacementBias),e.roughnessMap!==void 0&&(this.roughnessMap=t[e.roughnessMap]||null),e.metalnessMap!==void 0&&(this.metalnessMap=t[e.metalnessMap]||null),e.emissiveMap!==void 0&&(this.emissiveMap=t[e.emissiveMap]||null),e.emissiveIntensity!==void 0&&(this.emissiveIntensity=e.emissiveIntensity),e.specularMap!==void 0&&(this.specularMap=t[e.specularMap]||null),e.specularIntensityMap!==void 0&&(this.specularIntensityMap=t[e.specularIntensityMap]||null),e.specularColorMap!==void 0&&(this.specularColorMap=t[e.specularColorMap]||null),e.envMap!==void 0&&(this.envMap=t[e.envMap]||null),e.envMapRotation!==void 0&&this.envMapRotation.fromArray(e.envMapRotation),e.envMapIntensity!==void 0&&(this.envMapIntensity=e.envMapIntensity),e.reflectivity!==void 0&&(this.reflectivity=e.reflectivity),e.refractionRatio!==void 0&&(this.refractionRatio=e.refractionRatio),e.lightMap!==void 0&&(this.lightMap=t[e.lightMap]||null),e.lightMapIntensity!==void 0&&(this.lightMapIntensity=e.lightMapIntensity),e.aoMap!==void 0&&(this.aoMap=t[e.aoMap]||null),e.aoMapIntensity!==void 0&&(this.aoMapIntensity=e.aoMapIntensity),e.gradientMap!==void 0&&(this.gradientMap=t[e.gradientMap]||null),e.clearcoatMap!==void 0&&(this.clearcoatMap=t[e.clearcoatMap]||null),e.clearcoatRoughnessMap!==void 0&&(this.clearcoatRoughnessMap=t[e.clearcoatRoughnessMap]||null),e.clearcoatNormalMap!==void 0&&(this.clearcoatNormalMap=t[e.clearcoatNormalMap]||null),e.clearcoatNormalScale!==void 0&&(this.clearcoatNormalScale=new Ee().fromArray(e.clearcoatNormalScale)),e.iridescenceMap!==void 0&&(this.iridescenceMap=t[e.iridescenceMap]||null),e.iridescenceThicknessMap!==void 0&&(this.iridescenceThicknessMap=t[e.iridescenceThicknessMap]||null),e.transmissionMap!==void 0&&(this.transmissionMap=t[e.transmissionMap]||null),e.thicknessMap!==void 0&&(this.thicknessMap=t[e.thicknessMap]||null),e.anisotropyMap!==void 0&&(this.anisotropyMap=t[e.anisotropyMap]||null),e.sheenColorMap!==void 0&&(this.sheenColorMap=t[e.sheenColorMap]||null),e.sheenRoughnessMap!==void 0&&(this.sheenRoughnessMap=t[e.sheenRoughnessMap]||null),this}clone(){return new this.constructor().copy(this)}copy(e){this.name=e.name,this.blending=e.blending,this.side=e.side,this.vertexColors=e.vertexColors,this.opacity=e.opacity,this.transparent=e.transparent,this.blendSrc=e.blendSrc,this.blendDst=e.blendDst,this.blendEquation=e.blendEquation,this.blendSrcAlpha=e.blendSrcAlpha,this.blendDstAlpha=e.blendDstAlpha,this.blendEquationAlpha=e.blendEquationAlpha,this.blendColor.copy(e.blendColor),this.blendAlpha=e.blendAlpha,this.depthFunc=e.depthFunc,this.depthTest=e.depthTest,this.depthWrite=e.depthWrite,this.stencilWriteMask=e.stencilWriteMask,this.stencilFunc=e.stencilFunc,this.stencilRef=e.stencilRef,this.stencilFuncMask=e.stencilFuncMask,this.stencilFail=e.stencilFail,this.stencilZFail=e.stencilZFail,this.stencilZPass=e.stencilZPass,this.stencilWrite=e.stencilWrite;let t=e.clippingPlanes,n=null;if(t!==null){let s=t.length;n=new Array(s);for(let r=0;r!==s;++r)n[r]=t[r].clone()}return this.clippingPlanes=n,this.clipIntersection=e.clipIntersection,this.clipShadows=e.clipShadows,this.shadowSide=e.shadowSide,this.colorWrite=e.colorWrite,this.precision=e.precision,this.polygonOffset=e.polygonOffset,this.polygonOffsetFactor=e.polygonOffsetFactor,this.polygonOffsetUnits=e.polygonOffsetUnits,this.dithering=e.dithering,this.alphaTest=e.alphaTest,this.alphaHash=e.alphaHash,this.alphaToCoverage=e.alphaToCoverage,this.premultipliedAlpha=e.premultipliedAlpha,this.forceSinglePass=e.forceSinglePass,this.allowOverride=e.allowOverride,this.visible=e.visible,this.toneMapped=e.toneMapped,this.userData=JSON.parse(JSON.stringify(e.userData)),this}dispose(){this.dispatchEvent({type:"dispose"})}set needsUpdate(e){e===!0&&this.version++}};var Di=new z,Wl=new z,ho=new z,uo=new z,bi=class{constructor(e=new z,t=new z(0,0,-1)){this.origin=e,this.direction=t}set(e,t){return this.origin.copy(e),this.direction.copy(t),this}copy(e){return this.origin.copy(e.origin),this.direction.copy(e.direction),this}at(e,t){return t.copy(this.origin).addScaledVector(this.direction,e)}lookAt(e){return this.direction.copy(e).sub(this.origin).normalize(),this}recast(e){return this.origin.copy(this.at(e,Di)),this}closestPointToPoint(e,t){t.subVectors(e,this.origin);let n=t.dot(this.direction);return n<0?t.copy(this.origin):t.copy(this.origin).addScaledVector(this.direction,n)}distanceToPoint(e){return Math.sqrt(this.distanceSqToPoint(e))}distanceSqToPoint(e){let t=Di.subVectors(e,this.origin).dot(this.direction);return t<0?this.origin.distanceToSquared(e):(Di.copy(this.origin).addScaledVector(this.direction,t),Di.distanceToSquared(e))}distanceSqToSegment(e,t,n,s){Wl.copy(e).add(t).multiplyScalar(.5),ho.copy(t).sub(e).normalize(),uo.copy(this.origin).sub(Wl);let r=e.distanceTo(t)*.5,a=-this.direction.dot(ho),o=uo.dot(this.direction),l=-uo.dot(ho),c=uo.lengthSq(),h=Math.abs(1-a*a),u,d,f,m;if(h>0)if(u=a*l-o,d=a*o-l,m=r*h,u>=0)if(d>=-m)if(d<=m){let b=1/h;u*=b,d*=b,f=u*(u+a*d+2*o)+d*(a*u+d+2*l)+c}else d=r,u=Math.max(0,-(a*d+o)),f=-u*u+d*(d+2*l)+c;else d=-r,u=Math.max(0,-(a*d+o)),f=-u*u+d*(d+2*l)+c;else d<=-m?(u=Math.max(0,-(-a*r+o)),d=u>0?-r:Math.min(Math.max(-r,-l),r),f=-u*u+d*(d+2*l)+c):d<=m?(u=0,d=Math.min(Math.max(-r,-l),r),f=d*(d+2*l)+c):(u=Math.max(0,-(a*r+o)),d=u>0?r:Math.min(Math.max(-r,-l),r),f=-u*u+d*(d+2*l)+c);else d=a>0?-r:r,u=Math.max(0,-(a*d+o)),f=-u*u+d*(d+2*l)+c;return n&&n.copy(this.origin).addScaledVector(this.direction,u),s&&s.copy(Wl).addScaledVector(ho,d),f}intersectSphere(e,t){if(e.radius<0)return null;Di.subVectors(e.center,this.origin);let n=Di.dot(this.direction),s=Di.dot(Di)-n*n,r=e.radius*e.radius;if(s>r)return null;let a=Math.sqrt(r-s),o=n-a,l=n+a;return l<0?null:o<0?this.at(l,t):this.at(o,t)}intersectsSphere(e){return e.radius<0?!1:this.distanceSqToPoint(e.center)<=e.radius*e.radius}distanceToPlane(e){let t=e.normal.dot(this.direction);if(t===0)return e.distanceToPoint(this.origin)===0?0:null;let n=-(this.origin.dot(e.normal)+e.constant)/t;return n>=0?n:null}intersectPlane(e,t){let n=this.distanceToPlane(e);return n===null?null:this.at(n,t)}intersectsPlane(e){let t=e.distanceToPoint(this.origin);return t===0||e.normal.dot(this.direction)*t<0}intersectBox(e,t){let n,s,r,a,o,l,c=1/this.direction.x,h=1/this.direction.y,u=1/this.direction.z,d=this.origin;return c>=0?(n=(e.min.x-d.x)*c,s=(e.max.x-d.x)*c):(n=(e.max.x-d.x)*c,s=(e.min.x-d.x)*c),h>=0?(r=(e.min.y-d.y)*h,a=(e.max.y-d.y)*h):(r=(e.max.y-d.y)*h,a=(e.min.y-d.y)*h),n>a||r>s||((r>n||isNaN(n))&&(n=r),(a<s||isNaN(s))&&(s=a),u>=0?(o=(e.min.z-d.z)*u,l=(e.max.z-d.z)*u):(o=(e.max.z-d.z)*u,l=(e.min.z-d.z)*u),n>l||o>s)||((o>n||n!==n)&&(n=o),(l<s||s!==s)&&(s=l),s<0)?null:this.at(n>=0?n:s,t)}intersectsBox(e){return this.intersectBox(e,Di)!==null}intersectTriangle(e,t,n,s,r){let a=this.origin,o=this.direction,l=o.x,c=o.y,h=o.z,u=e.x-a.x,d=e.y-a.y,f=e.z-a.z,m=t.x-a.x,b=t.y-a.y,g=t.z-a.z,p=n.x-a.x,v=n.y-a.y,S=n.z-a.z,x=Math.abs(l),M=Math.abs(c),w=Math.abs(h),R,y,E,T,P,D,B,L,U,K,X,se;if(x>=M&&x>=w?(E=l,D=u,U=m,se=p,l>=0?(R=c,y=h,T=d,P=f,B=b,L=g,K=v,X=S):(R=h,y=c,T=f,P=d,B=g,L=b,K=S,X=v)):M>=w?(E=c,D=d,U=b,se=v,c>=0?(R=h,y=l,T=f,P=u,B=g,L=m,K=S,X=p):(R=l,y=h,T=u,P=f,B=m,L=g,K=p,X=S)):(E=h,D=f,U=g,se=S,h>=0?(R=l,y=c,T=u,P=d,B=m,L=b,K=p,X=v):(R=c,y=l,T=d,P=u,B=b,L=m,K=v,X=p)),E===0)return null;let O=R/E,H=y/E,ae=1/E,Ae=T-O*D,we=P-H*D,je=B-O*U,Ve=L-H*U,ht=K-O*se,ie=X-H*se,fe=ht*Ve-ie*je,Ne=Ae*ie-we*ht,Q=je*we-Ve*Ae;if(s){if(fe<0||Ne<0||Q<0)return null}else if((fe<0||Ne<0||Q<0)&&(fe>0||Ne>0||Q>0))return null;let te=fe+Ne+Q;if(te===0)return null;let be=ae*(fe*D+Ne*U+Q*se);return(te>0?be<0:be>0)?null:this.at(be/te,r)}applyMatrix4(e){return this.origin.applyMatrix4(e),this.direction.transformDirection(e),this}equals(e){return e.origin.equals(this.origin)&&e.direction.equals(this.direction)}clone(){return new this.constructor().copy(this)}},Jt=class extends Pn{constructor(e){super(),this.isMeshBasicMaterial=!0,this.type="MeshBasicMaterial",this.color=new rt(16777215),this.map=null,this.lightMap=null,this.lightMapIntensity=1,this.aoMap=null,this.aoMapIntensity=1,this.specularMap=null,this.alphaMap=null,this.envMap=null,this.envMapRotation=new _i,this.combine=fc,this.reflectivity=1,this.refractionRatio=.98,this.wireframe=!1,this.wireframeLinewidth=1,this.wireframeLinecap="round",this.wireframeLinejoin="round",this.fog=!0,this.setValues(e)}copy(e){return super.copy(e),this.color.copy(e.color),this.map=e.map,this.lightMap=e.lightMap,this.lightMapIntensity=e.lightMapIntensity,this.aoMap=e.aoMap,this.aoMapIntensity=e.aoMapIntensity,this.specularMap=e.specularMap,this.alphaMap=e.alphaMap,this.envMap=e.envMap,this.envMapRotation.copy(e.envMapRotation),this.combine=e.combine,this.reflectivity=e.reflectivity,this.refractionRatio=e.refractionRatio,this.wireframe=e.wireframe,this.wireframeLinewidth=e.wireframeLinewidth,this.wireframeLinecap=e.wireframeLinecap,this.wireframeLinejoin=e.wireframeLinejoin,this.fog=e.fog,this}},hd=new gt,bs=new bi,fo=new Dn,ud=new z,po=new z,mo=new z,go=new z,jl=new z,_o=new z,dd=new z,bo=new z,dt=class extends zt{constructor(e=new Vt,t=new Jt){super(),this.isMesh=!0,this.type="Mesh",this.geometry=e,this.material=t,this.morphTargetDictionary=void 0,this.morphTargetInfluences=void 0,this.count=1,this.updateMorphTargets()}copy(e,t){return super.copy(e,t),e.morphTargetInfluences!==void 0&&(this.morphTargetInfluences=e.morphTargetInfluences.slice()),e.morphTargetDictionary!==void 0&&(this.morphTargetDictionary=Object.assign({},e.morphTargetDictionary)),this.material=Array.isArray(e.material)?e.material.slice():e.material,this.geometry=e.geometry,this}updateMorphTargets(){let t=this.geometry.morphAttributes,n=Object.keys(t);if(n.length>0){let s=t[n[0]];if(s!==void 0){this.morphTargetInfluences=[],this.morphTargetDictionary={};for(let r=0,a=s.length;r<a;r++){let o=s[r].name||String(r);this.morphTargetInfluences.push(0),this.morphTargetDictionary[o]=r}}}}getVertexPosition(e,t){let n=this.geometry,s=n.attributes.position,r=n.morphAttributes.position,a=n.morphTargetsRelative;t.fromBufferAttribute(s,e);let o=this.morphTargetInfluences;if(r&&o){_o.set(0,0,0);for(let l=0,c=r.length;l<c;l++){let h=o[l],u=r[l];h!==0&&(jl.fromBufferAttribute(u,e),a?_o.addScaledVector(jl,h):_o.addScaledVector(jl.sub(t),h))}t.add(_o)}return t}intersectsFrustum(e){return e.intersectsObject(this)}raycast(e,t){let n=this.geometry,s=this.material,r=this.matrixWorld;s!==void 0&&(n.boundingSphere===null&&n.computeBoundingSphere(),fo.copy(n.boundingSphere),fo.applyMatrix4(r),bs.copy(e.ray).recast(e.near),!(fo.containsPoint(bs.origin)===!1&&(bs.intersectSphere(fo,ud)===null||bs.origin.distanceToSquared(ud)>(e.far-e.near)**2))&&(hd.copy(r).invert(),bs.copy(e.ray).applyMatrix4(hd),!(n.boundingBox!==null&&bs.intersectsBox(n.boundingBox)===!1)&&this._computeIntersections(e,t,bs)))}_computeIntersections(e,t,n){let s,r=this.geometry,a=this.material,o=r.index,l=r.attributes.position,c=r.attributes.uv,h=r.attributes.uv1,u=r.attributes.normal,d=r.groups,f=r.drawRange;if(o!==null)if(Array.isArray(a))for(let m=0,b=d.length;m<b;m++){let g=d[m],p=a[g.materialIndex],v=Math.max(g.start,f.start),S=Math.min(o.count,Math.min(g.start+g.count,f.start+f.count));for(let x=v,M=S;x<M;x+=3){let w=o.getX(x),R=o.getX(x+1),y=o.getX(x+2);s=xo(this,p,e,n,c,h,u,w,R,y),s&&(s.faceIndex=Math.floor(x/3),s.face.materialIndex=g.materialIndex,t.push(s))}}else{let m=Math.max(0,f.start),b=Math.min(o.count,f.start+f.count);for(let g=m,p=b;g<p;g+=3){let v=o.getX(g),S=o.getX(g+1),x=o.getX(g+2);s=xo(this,a,e,n,c,h,u,v,S,x),s&&(s.faceIndex=Math.floor(g/3),t.push(s))}}else if(l!==void 0)if(Array.isArray(a))for(let m=0,b=d.length;m<b;m++){let g=d[m],p=a[g.materialIndex],v=Math.max(g.start,f.start),S=Math.min(l.count,Math.min(g.start+g.count,f.start+f.count));for(let x=v,M=S;x<M;x+=3){let w=x,R=x+1,y=x+2;s=xo(this,p,e,n,c,h,u,w,R,y),s&&(s.faceIndex=Math.floor(x/3),s.face.materialIndex=g.materialIndex,t.push(s))}}else{let m=Math.max(0,f.start),b=Math.min(l.count,f.start+f.count);for(let g=m,p=b;g<p;g+=3){let v=g,S=g+1,x=g+2;s=xo(this,a,e,n,c,h,u,v,S,x),s&&(s.faceIndex=Math.floor(g/3),t.push(s))}}}};function Im(i,e,t,n,s,r,a,o){let l;if(e.side===gn?l=n.intersectTriangle(a,r,s,!0,o):l=n.intersectTriangle(s,r,a,e.side===yi,o),l===null)return null;bo.copy(o),bo.applyMatrix4(i.matrixWorld);let c=t.ray.origin.distanceTo(bo);return c<t.near||c>t.far?null:{distance:c,point:bo.clone(),object:i}}function xo(i,e,t,n,s,r,a,o,l,c){i.getVertexPosition(o,po),i.getVertexPosition(l,mo),i.getVertexPosition(c,go);let h=Im(i,e,t,n,po,mo,go,dd);if(h){let u=new z;Ni.getBarycoord(dd,po,mo,go,u),s&&(h.uv=Ni.getInterpolatedAttribute(s,o,l,c,u,new Ee)),r&&(h.uv1=Ni.getInterpolatedAttribute(r,o,l,c,u,new Ee)),a&&(h.normal=Ni.getInterpolatedAttribute(a,o,l,c,u,new z),h.normal.dot(n.direction)>0&&h.normal.multiplyScalar(-1));let d={a:o,b:l,c,normal:new z,materialIndex:0};Ni.getNormal(po,mo,go,d.normal),h.face=d,h.barycoord=u}return h}var Jr=new Lt,fd=new Lt,pd=new Lt,Dm=new Lt,md=new gt,vo=new z,ql=new Dn,gd=new gt,Xl=new bi,la=class extends dt{constructor(e,t){super(e,t),this.isSkinnedMesh=!0,this.type="SkinnedMesh",this.bindMode=th,this.bindMatrix=new gt,this.bindMatrixInverse=new gt,this.boundingBox=null,this.boundingSphere=null}computeBoundingBox(){let e=this.geometry;this.boundingBox===null&&(this.boundingBox=new Cn),this.boundingBox.makeEmpty();let t=e.getAttribute("position");for(let n=0;n<t.count;n++)this.getVertexPosition(n,vo),this.boundingBox.expandByPoint(vo)}computeBoundingSphere(){let e=this.geometry;this.boundingSphere===null&&(this.boundingSphere=new Dn),this.boundingSphere.makeEmpty();let t=e.getAttribute("position");for(let n=0;n<t.count;n++)this.getVertexPosition(n,vo),this.boundingSphere.expandByPoint(vo)}copy(e,t){return super.copy(e,t),this.bindMode=e.bindMode,this.bindMatrix.copy(e.bindMatrix),this.bindMatrixInverse.copy(e.bindMatrixInverse),this.skeleton=e.skeleton,e.boundingBox!==null&&(this.boundingBox=e.boundingBox.clone()),e.boundingSphere!==null&&(this.boundingSphere=e.boundingSphere.clone()),this}raycast(e,t){let n=this.material,s=this.matrixWorld;n!==void 0&&(this.boundingSphere===null&&this.computeBoundingSphere(),ql.copy(this.boundingSphere),ql.applyMatrix4(s),e.ray.intersectsSphere(ql)!==!1&&(gd.copy(s).invert(),Xl.copy(e.ray).applyMatrix4(gd),!(this.boundingBox!==null&&Xl.intersectsBox(this.boundingBox)===!1)&&this._computeIntersections(e,t,Xl)))}getVertexPosition(e,t){return super.getVertexPosition(e,t),this.applyBoneTransform(e,t),t}bind(e,t){this.skeleton=e,t===void 0&&(this.updateMatrixWorld(!0),this.skeleton.calculateInverses(),t=this.matrixWorld),this.bindMatrix.copy(t),this.bindMatrixInverse.copy(t).invert()}pose(){this.skeleton.pose()}normalizeSkinWeights(){let e=new Lt,t=this.geometry.attributes.skinWeight;for(let n=0,s=t.count;n<s;n++){e.fromBufferAttribute(t,n);let r=1/e.manhattanLength();r!==1/0?e.multiplyScalar(r):e.set(1,0,0,0),t.setXYZW(n,e.x,e.y,e.z,e.w)}}updateMatrixWorld(e){super.updateMatrixWorld(e),this.bindMode===th?this.bindMatrixInverse.copy(this.matrixWorld).invert():this.bindMode===df?this.bindMatrixInverse.copy(this.bindMatrix).invert():st("SkinnedMesh: Unrecognized bindMode: "+this.bindMode)}applyBoneTransform(e,t){let n=this.skeleton,s=this.geometry;fd.fromBufferAttribute(s.attributes.skinIndex,e),pd.fromBufferAttribute(s.attributes.skinWeight,e),t.isVector4?(Jr.copy(t),t.set(0,0,0,0)):(Jr.set(...t,1),t.set(0,0,0)),Jr.applyMatrix4(this.bindMatrix);for(let r=0;r<4;r++){let a=pd.getComponent(r);if(a!==0){let o=fd.getComponent(r);md.multiplyMatrices(n.bones[o].matrixWorld,n.boneInverses[o]),t.addScaledVector(Dm.copy(Jr).applyMatrix4(md),a)}}return t.isVector4&&(t.w=Jr.w),t.applyMatrix4(this.bindMatrixInverse)}},_r=class extends zt{constructor(){super(),this.isBone=!0,this.type="Bone"}},Ui=class extends rn{constructor(e=null,t=1,n=1,s,r,a,o,l,c=Yt,h=Yt,u,d){super(null,a,o,l,c,h,s,r,u,d),this.isDataTexture=!0,this.image={data:e,width:t,height:n},this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1}},_d=new gt,Lm=new gt,ha=class i{constructor(e=[],t=[]){this.uuid=Yn(),this.bones=e.slice(0),this.boneInverses=t,this.boneMatrices=null,this.boneTexture=null,this.init()}init(){let e=this.bones,t=this.boneInverses;if(this.boneMatrices=new Float32Array(e.length*16),t.length===0)this.calculateInverses();else if(e.length!==t.length){st("Skeleton: Number of inverse bone matrices does not match amount of bones."),this.boneInverses=[];for(let n=0,s=this.bones.length;n<s;n++)this.boneInverses.push(new gt)}}calculateInverses(){this.boneInverses.length=0;for(let e=0,t=this.bones.length;e<t;e++){let n=new gt;this.bones[e]&&n.copy(this.bones[e].matrixWorld).invert(),this.boneInverses.push(n)}}pose(){for(let e=0,t=this.bones.length;e<t;e++){let n=this.bones[e];n&&n.matrixWorld.copy(this.boneInverses[e]).invert()}for(let e=0,t=this.bones.length;e<t;e++){let n=this.bones[e];n&&(n.parent&&n.parent.isBone?(n.matrix.copy(n.parent.matrixWorld).invert(),n.matrix.multiply(n.matrixWorld)):n.matrix.copy(n.matrixWorld),n.matrix.decompose(n.position,n.quaternion,n.scale))}}update(){let e=this.bones,t=this.boneInverses,n=this.boneMatrices,s=this.boneTexture;for(let r=0,a=e.length;r<a;r++){let o=e[r]?e[r].matrixWorld:Lm;_d.multiplyMatrices(o,t[r]),_d.toArray(n,r*16)}s!==null&&(s.needsUpdate=!0)}clone(){return new i(this.bones,this.boneInverses)}computeBoneTexture(){let e=Math.sqrt(this.bones.length*4);e=Math.ceil(e/4)*4,e=Math.max(e,4);let t=new Float32Array(e*e*4);t.set(this.boneMatrices);let n=new Ui(t,e,e,Wn,Hn);return n.needsUpdate=!0,this.boneMatrices=t,this.boneTexture=n,this}getBoneByName(e){for(let t=0,n=this.bones.length;t<n;t++){let s=this.bones[t];if(s.name===e)return s}}dispose(){this.boneTexture!==null&&(this.boneTexture.dispose(),this.boneTexture=null)}fromJSON(e,t){this.uuid=e.uuid;for(let n=0,s=e.bones.length;n<s;n++){let r=e.bones[n],a=t[r];a===void 0&&(st("Skeleton: No bone found with UUID:",r),a=new _r),this.bones.push(a),this.boneInverses.push(new gt().fromArray(e.boneInverses[n]))}return this.init(),this}toJSON(){let e={metadata:{version:4.7,type:"Skeleton",generator:"Skeleton.toJSON"},bones:[],boneInverses:[]};e.uuid=this.uuid;let t=this.bones,n=this.boneInverses;for(let s=0,r=t.length;s<r;s++){let a=t[s];e.bones.push(a.uuid);let o=n[s];e.boneInverses.push(o.toArray())}return e}},Oi=class extends cn{constructor(e,t,n,s=1){super(e,t,n),this.isInstancedBufferAttribute=!0,this.meshPerAttribute=s}copy(e){return super.copy(e),this.meshPerAttribute=e.meshPerAttribute,this}toJSON(){let e=super.toJSON();return e.meshPerAttribute=this.meshPerAttribute,e.isInstancedBufferAttribute=!0,e}},tr=new gt,bd=new gt,yo=[],xd=new Cn,Nm=new gt,Zr=new dt,$r=new Dn,Es=class extends dt{constructor(e,t,n){super(e,t),this.isInstancedMesh=!0,this.instanceMatrix=new Oi(new Float32Array(n*16),16),this.instanceColor=null,this.morphTexture=null,this.count=n,this.boundingBox=null,this.boundingSphere=null;for(let s=0;s<n;s++)this.setMatrixAt(s,Nm)}computeBoundingBox(){let e=this.geometry,t=this.count;this.boundingBox===null&&(this.boundingBox=new Cn),e.boundingBox===null&&e.computeBoundingBox(),this.boundingBox.makeEmpty();for(let n=0;n<t;n++)this.getMatrixAt(n,tr),xd.copy(e.boundingBox).applyMatrix4(tr),this.boundingBox.union(xd)}computeBoundingSphere(){let e=this.geometry,t=this.count;this.boundingSphere===null&&(this.boundingSphere=new Dn),e.boundingSphere===null&&e.computeBoundingSphere(),this.boundingSphere.makeEmpty();for(let n=0;n<t;n++)this.getMatrixAt(n,tr),$r.copy(e.boundingSphere).applyMatrix4(tr),this.boundingSphere.union($r)}copy(e,t){return super.copy(e,t),this.instanceMatrix.copy(e.instanceMatrix),e.morphTexture!==null&&(this.morphTexture=e.morphTexture.clone()),e.instanceColor!==null&&(this.instanceColor=e.instanceColor.clone()),this.count=e.count,e.boundingBox!==null&&(this.boundingBox=e.boundingBox.clone()),e.boundingSphere!==null&&(this.boundingSphere=e.boundingSphere.clone()),this}getColorAt(e,t){return this.instanceColor===null?t.setRGB(1,1,1):t.fromArray(this.instanceColor.array,e*3)}getMatrixAt(e,t){return t.fromArray(this.instanceMatrix.array,e*16)}getMorphAt(e,t){let n=t.morphTargetInfluences,s=this.morphTexture.source.data.data,r=n.length+1,a=e*r+1;for(let o=0;o<n.length;o++)n[o]=s[a+o]}raycast(e,t){let n=this.matrixWorld,s=this.count;if(Zr.geometry=this.geometry,Zr.material=this.material,Zr.material!==void 0&&(this.boundingSphere===null&&this.computeBoundingSphere(),$r.copy(this.boundingSphere),$r.applyMatrix4(n),e.ray.intersectsSphere($r)!==!1))for(let r=0;r<s;r++){this.getMatrixAt(r,tr),bd.multiplyMatrices(n,tr),Zr.matrixWorld=bd,Zr.raycast(e,yo);for(let a=0,o=yo.length;a<o;a++){let l=yo[a];l.instanceId=r,l.object=this,t.push(l)}yo.length=0}}setColorAt(e,t){return this.instanceColor===null&&(this.instanceColor=new Oi(new Float32Array(this.instanceMatrix.count*3).fill(1),3)),t.toArray(this.instanceColor.array,e*3),this}setMatrixAt(e,t){return t.toArray(this.instanceMatrix.array,e*16),this}setMorphAt(e,t){let n=t.morphTargetInfluences,s=n.length+1;this.morphTexture===null&&(this.morphTexture=new Ui(new Float32Array(s*this.count),s,this.count,vc,Hn));let r=this.morphTexture.source.data.data,a=0;for(let c=0;c<n.length;c++)a+=n[c];let o=this.geometry.morphTargetsRelative?1:1-a,l=s*e;return r[l]=o,r.set(n,l+1),this}updateMorphTargets(){}dispose(){super.dispose(),this.morphTexture!==null&&(this.morphTexture.dispose(),this.morphTexture=null)}},xs=new Dn,Fm=new Ee(.5,.5),Mo=new z,br=class{constructor(e=new zn,t=new zn,n=new zn,s=new zn,r=new zn,a=new zn){this.planes=[e,t,n,s,r,a]}set(e,t,n,s,r,a){let o=this.planes;return o[0].copy(e),o[1].copy(t),o[2].copy(n),o[3].copy(s),o[4].copy(r),o[5].copy(a),this}copy(e){let t=this.planes;for(let n=0;n<6;n++)t[n].copy(e.planes[n]);return this}setFromProjectionMatrix(e,t=ni,n=!1){let s=this.planes,r=e.elements,a=r[0],o=r[1],l=r[2],c=r[3],h=r[4],u=r[5],d=r[6],f=r[7],m=r[8],b=r[9],g=r[10],p=r[11],v=r[12],S=r[13],x=r[14],M=r[15];if(s[0].setComponents(c-a,f-h,p-m,M-v).normalize(),s[1].setComponents(c+a,f+h,p+m,M+v).normalize(),s[2].setComponents(c+o,f+u,p+b,M+S).normalize(),s[3].setComponents(c-o,f-u,p-b,M-S).normalize(),n)s[4].setComponents(l,d,g,x).normalize(),s[5].setComponents(c-l,f-d,p-g,M-x).normalize();else if(s[4].setComponents(c-l,f-d,p-g,M-x).normalize(),t===ni)s[5].setComponents(c+l,f+d,p+g,M+x).normalize();else if(t===lr)s[5].setComponents(l,d,g,x).normalize();else throw new Error("THREE.Frustum.setFromProjectionMatrix(): Invalid coordinate system: "+t);return this}intersectsObject(e){if(e.boundingSphere!==void 0)e.boundingSphere===null&&e.computeBoundingSphere(),xs.copy(e.boundingSphere).applyMatrix4(e.matrixWorld);else{let t=e.geometry;t.boundingSphere===null&&t.computeBoundingSphere(),xs.copy(t.boundingSphere).applyMatrix4(e.matrixWorld)}return this.intersectsSphere(xs)}intersectsSprite(e){xs.center.set(0,0,0);let t=Fm.distanceTo(e.center);return xs.radius=.7071067811865476+t,xs.applyMatrix4(e.matrixWorld),this.intersectsSphere(xs)}intersectsSphere(e){let t=this.planes,n=e.center,s=-e.radius;for(let r=0;r<6;r++)if(t[r].distanceToPoint(n)<s)return!1;return!0}intersectsBox(e){let t=this.planes;for(let n=0;n<6;n++){let s=t[n];if(Mo.x=s.normal.x>0?e.max.x:e.min.x,Mo.y=s.normal.y>0?e.max.y:e.min.y,Mo.z=s.normal.z>0?e.max.z:e.min.z,s.distanceToPoint(Mo)<0)return!1}return!0}containsPoint(e){let t=this.planes;for(let n=0;n<6;n++)if(t[n].distanceToPoint(e)<0)return!1;return!0}clone(){return new this.constructor().copy(this)}};var ki=class extends Pn{constructor(e){super(),this.isLineBasicMaterial=!0,this.type="LineBasicMaterial",this.color=new rt(16777215),this.map=null,this.linewidth=1,this.linecap="round",this.linejoin="round",this.fog=!0,this.setValues(e)}copy(e){return super.copy(e),this.color.copy(e.color),this.map=e.map,this.linewidth=e.linewidth,this.linecap=e.linecap,this.linejoin=e.linejoin,this.fog=e.fog,this}},Xo=new z,Ko=new z,vd=new gt,Qr=new bi,So=new Dn,Kl=new z,yd=new z,As=class extends zt{constructor(e=new Vt,t=new ki){super(),this.isLine=!0,this.type="Line",this.geometry=e,this.material=t,this.morphTargetDictionary=void 0,this.morphTargetInfluences=void 0,this.updateMorphTargets()}copy(e,t){return super.copy(e,t),this.material=Array.isArray(e.material)?e.material.slice():e.material,this.geometry=e.geometry,this}computeLineDistances(){let e=this.geometry;if(e.index===null){let t=e.attributes.position,n=[0];for(let s=1,r=t.count;s<r;s++)Xo.fromBufferAttribute(t,s-1),Ko.fromBufferAttribute(t,s),n[s]=n[s-1],n[s]+=Xo.distanceTo(Ko);e.setAttribute("lineDistance",new Rt(n,1))}else st("Line.computeLineDistances(): Computation only possible with non-indexed BufferGeometry.");return this}intersectsFrustum(e){return e.intersectsObject(this)}raycast(e,t){let n=this.geometry,s=this.matrixWorld,r=e.params.Line.threshold,a=n.drawRange;if(n.boundingSphere===null&&n.computeBoundingSphere(),So.copy(n.boundingSphere),So.applyMatrix4(s),So.radius+=r,e.ray.intersectsSphere(So)===!1)return;vd.copy(s).invert(),Qr.copy(e.ray).applyMatrix4(vd);let o=r/((this.scale.x+this.scale.y+this.scale.z)/3),l=o*o,c=this.isLineSegments?2:1,h=n.index,d=n.attributes.position;if(h!==null){let f=Math.max(0,a.start),m=Math.min(h.count,a.start+a.count);for(let b=f,g=m-1;b<g;b+=c){let p=h.getX(b),v=h.getX(b+1),S=wo(this,e,Qr,l,p,v,b);S&&t.push(S)}if(this.isLineLoop){let b=h.getX(m-1),g=h.getX(f),p=wo(this,e,Qr,l,b,g,m-1);p&&t.push(p)}}else{let f=Math.max(0,a.start),m=Math.min(d.count,a.start+a.count);for(let b=f,g=m-1;b<g;b+=c){let p=wo(this,e,Qr,l,b,b+1,b);p&&t.push(p)}if(this.isLineLoop){let b=wo(this,e,Qr,l,m-1,f,m-1);b&&t.push(b)}}}updateMorphTargets(){let t=this.geometry.morphAttributes,n=Object.keys(t);if(n.length>0){let s=t[n[0]];if(s!==void 0){this.morphTargetInfluences=[],this.morphTargetDictionary={};for(let r=0,a=s.length;r<a;r++){let o=s[r].name||String(r);this.morphTargetInfluences.push(0),this.morphTargetDictionary[o]=r}}}}};function wo(i,e,t,n,s,r,a){let o=i.geometry.attributes.position;if(Xo.fromBufferAttribute(o,s),Ko.fromBufferAttribute(o,r),t.distanceSqToSegment(Xo,Ko,Kl,yd)>n)return;Kl.applyMatrix4(i.matrixWorld);let c=e.ray.origin.distanceTo(Kl);if(!(c<e.near||c>e.far))return{distance:c,point:yd.clone().applyMatrix4(i.matrixWorld),index:a,face:null,faceIndex:null,barycoord:null,object:i}}var Md=new z,Sd=new z,Bi=class extends As{constructor(e,t){super(e,t),this.isLineSegments=!0,this.type="LineSegments"}computeLineDistances(){let e=this.geometry;if(e.index===null){let t=e.attributes.position,n=[];for(let s=0,r=t.count;s<r;s+=2)Md.fromBufferAttribute(t,s),Sd.fromBufferAttribute(t,s+1),n[s]=s===0?0:n[s-1],n[s+1]=n[s]+Md.distanceTo(Sd);e.setAttribute("lineDistance",new Rt(n,1))}else st("LineSegments.computeLineDistances(): Computation only possible with non-indexed BufferGeometry.");return this}},ua=class extends As{constructor(e,t){super(e,t),this.isLineLoop=!0,this.type="LineLoop"}},xr=class extends Pn{constructor(e){super(),this.isPointsMaterial=!0,this.type="PointsMaterial",this.color=new rt(16777215),this.map=null,this.alphaMap=null,this.size=1,this.sizeAttenuation=!0,this.fog=!0,this.setValues(e)}copy(e){return super.copy(e),this.color.copy(e.color),this.map=e.map,this.alphaMap=e.alphaMap,this.size=e.size,this.sizeAttenuation=e.sizeAttenuation,this.fog=e.fog,this}},wd=new gt,ah=new bi,To=new Dn,Eo=new z,da=class extends zt{constructor(e=new Vt,t=new xr){super(),this.isPoints=!0,this.type="Points",this.geometry=e,this.material=t,this.morphTargetDictionary=void 0,this.morphTargetInfluences=void 0,this.updateMorphTargets()}copy(e,t){return super.copy(e,t),this.material=Array.isArray(e.material)?e.material.slice():e.material,this.geometry=e.geometry,this}intersectsFrustum(e){return e.intersectsObject(this)}raycast(e,t){let n=this.geometry,s=this.matrixWorld,r=e.params.Points.threshold,a=n.drawRange;if(n.boundingSphere===null&&n.computeBoundingSphere(),To.copy(n.boundingSphere),To.applyMatrix4(s),To.radius+=r,e.ray.intersectsSphere(To)===!1)return;wd.copy(s).invert(),ah.copy(e.ray).applyMatrix4(wd);let o=r/((this.scale.x+this.scale.y+this.scale.z)/3),l=o*o,c=n.index,u=n.attributes.position;if(c!==null){let d=Math.max(0,a.start),f=Math.min(c.count,a.start+a.count);for(let m=d,b=f;m<b;m++){let g=c.getX(m);Eo.fromBufferAttribute(u,g),Td(Eo,g,l,s,e,t,this)}}else{let d=Math.max(0,a.start),f=Math.min(u.count,a.start+a.count);for(let m=d,b=f;m<b;m++)Eo.fromBufferAttribute(u,m),Td(Eo,m,l,s,e,t,this)}}updateMorphTargets(){let t=this.geometry.morphAttributes,n=Object.keys(t);if(n.length>0){let s=t[n[0]];if(s!==void 0){this.morphTargetInfluences=[],this.morphTargetDictionary={};for(let r=0,a=s.length;r<a;r++){let o=s[r].name||String(r);this.morphTargetInfluences.push(0),this.morphTargetDictionary[o]=r}}}}};function Td(i,e,t,n,s,r,a){let o=ah.distanceSqToPoint(i);if(o<t){let l=new z;ah.closestPointToPoint(i,l),l.applyMatrix4(n);let c=s.ray.origin.distanceTo(l);if(c<s.near||c>s.far)return;r.push({distance:c,distanceToRay:Math.sqrt(o),point:l,index:e,face:null,faceIndex:null,barycoord:null,object:a})}}var fa=class extends rn{constructor(e=[],t=hs,n,s,r,a,o,l,c,h){super(e,t,n,s,r,a,o,l,c,h),this.isCubeTexture=!0,this.flipY=!1}get images(){return this.image}set images(e){this.image=e}};var ss=class extends rn{constructor(e,t,n=oi,s,r,a,o=Yt,l=Yt,c,h=gi,u=1){if(h!==gi&&h!==us)throw new Error("THREE.DepthTexture: format must be either THREE.DepthFormat or THREE.DepthStencilFormat");let d={width:e,height:t,depth:u};super(d,s,r,a,o,l,h,n,c),this.isDepthTexture=!0,this.flipY=!1,this.generateMipmaps=!1,this.compareFunction=null}copy(e){return super.copy(e),this.source=new dr(Object.assign({},e.image)),this.compareFunction=e.compareFunction,this}toJSON(e){let t=super.toJSON(e);return t.compareFunction=this.compareFunction,t}},Yo=class extends ss{constructor(e,t=oi,n=hs,s,r,a=Yt,o=Yt,l,c=gi){let h={width:e,height:e,depth:1},u=[h,h,h,h,h,h];super(e,e,t,n,s,r,a,o,l,c),this.image=u,this.isCubeDepthTexture=!0,this.isCubeTexture=!0}get images(){return this.image}set images(e){this.image=e}},pa=class extends rn{constructor(e=null){super(),this.sourceTexture=e,this.isExternalTexture=!0}copy(e){return super.copy(e),this.sourceTexture=e.sourceTexture,this}},si=class i extends Vt{constructor(e=1,t=1,n=1,s=1,r=1,a=1){super(),this.type="BoxGeometry",this.parameters={width:e,height:t,depth:n,widthSegments:s,heightSegments:r,depthSegments:a};let o=this;s=Math.floor(s),r=Math.floor(r),a=Math.floor(a);let l=[],c=[],h=[],u=[],d=0,f=0;m("z","y","x",-1,-1,n,t,e,a,r,0),m("z","y","x",1,-1,n,t,-e,a,r,1),m("x","z","y",1,1,e,n,t,s,a,2),m("x","z","y",1,-1,e,n,-t,s,a,3),m("x","y","z",1,-1,e,t,n,s,r,4),m("x","y","z",-1,-1,e,t,-n,s,r,5),this.setIndex(l),this.setAttribute("position",new Rt(c,3)),this.setAttribute("normal",new Rt(h,3)),this.setAttribute("uv",new Rt(u,2));function m(b,g,p,v,S,x,M,w,R,y,E){let T=x/R,P=M/y,D=x/2,B=M/2,L=w/2,U=R+1,K=y+1,X=0,se=0,O=new z;for(let H=0;H<K;H++){let ae=H*P-B;for(let Ae=0;Ae<U;Ae++){let we=Ae*T-D;O[b]=we*v,O[g]=ae*S,O[p]=L,c.push(O.x,O.y,O.z),O[b]=0,O[g]=0,O[p]=w>0?1:-1,h.push(O.x,O.y,O.z),u.push(Ae/R),u.push(1-H/y),X+=1}}for(let H=0;H<y;H++)for(let ae=0;ae<R;ae++){let Ae=d+ae+U*H,we=d+ae+U*(H+1),je=d+(ae+1)+U*(H+1),Ve=d+(ae+1)+U*H;l.push(Ae,we,Ve),l.push(we,je,Ve),se+=6}o.addGroup(f,se,E),f+=se,d+=X}}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new i(e.width,e.height,e.depth,e.widthSegments,e.heightSegments,e.depthSegments)}},ma=class i extends Vt{constructor(e=1,t=1,n=4,s=8,r=1){super(),this.type="CapsuleGeometry",this.parameters={radius:e,height:t,capSegments:n,radialSegments:s,heightSegments:r},t=Math.max(0,t),n=Math.max(1,Math.floor(n)),s=Math.max(3,Math.floor(s)),r=Math.max(1,Math.floor(r));let a=[],o=[],l=[],c=[],h=t/2,u=Math.PI/2*e,d=t,f=2*u+d,m=n*2+r,b=s+1,g=new z,p=new z;for(let v=0;v<=m;v++){let S=0,x=0,M=0,w=0;if(v<=n){let E=v/n,T=E*Math.PI/2;x=-h-e*Math.cos(T),M=e*Math.sin(T),w=-e*Math.cos(T),S=E*u}else if(v<=n+r){let E=(v-n)/r;x=-h+E*t,M=e,w=0,S=u+E*d}else{let E=(v-n-r)/n,T=E*Math.PI/2;x=h+e*Math.sin(T),M=e*Math.cos(T),w=e*Math.sin(T),S=u+d+E*u}let R=Math.max(0,Math.min(1,S/f)),y=0;v===0?y=.5/s:v===m&&(y=-.5/s);for(let E=0;E<=s;E++){let T=E/s,P=T*Math.PI*2,D=Math.sin(P),B=Math.cos(P);p.x=-M*B,p.y=x,p.z=M*D,o.push(p.x,p.y,p.z),g.set(-M*B,w,M*D),g.normalize(),l.push(g.x,g.y,g.z),c.push(T+y,R)}if(v>0){let E=(v-1)*b;for(let T=0;T<s;T++){let P=E+T,D=E+T+1,B=v*b+T,L=v*b+T+1;a.push(P,D,B),a.push(D,L,B)}}}this.setIndex(a),this.setAttribute("position",new Rt(o,3)),this.setAttribute("normal",new Rt(l,3)),this.setAttribute("uv",new Rt(c,2))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new i(e.radius,e.height,e.capSegments,e.radialSegments,e.heightSegments)}};var Jn=class i extends Vt{constructor(e=1,t=1,n=1,s=32,r=1,a=!1,o=0,l=Math.PI*2){super(),this.type="CylinderGeometry",this.parameters={radiusTop:e,radiusBottom:t,height:n,radialSegments:s,heightSegments:r,openEnded:a,thetaStart:o,thetaLength:l};let c=this;s=Math.floor(s),r=Math.floor(r);let h=[],u=[],d=[],f=[],m=0,b=[],g=n/2,p=0;v(),a===!1&&(e>0&&S(!0),t>0&&S(!1)),this.setIndex(h),this.setAttribute("position",new Rt(u,3)),this.setAttribute("normal",new Rt(d,3)),this.setAttribute("uv",new Rt(f,2));function v(){let x=new z,M=new z,w=0,R=(t-e)/n;for(let y=0;y<=r;y++){let E=[],T=y/r,P=T*(t-e)+e;for(let D=0;D<=s;D++){let B=D/s,L=B*l+o,U=Math.sin(L),K=Math.cos(L);M.x=P*U,M.y=-T*n+g,M.z=P*K,u.push(M.x,M.y,M.z),x.set(U,R,K).normalize(),d.push(x.x,x.y,x.z),f.push(B,1-T),E.push(m++)}b.push(E)}for(let y=0;y<s;y++)for(let E=0;E<r;E++){let T=b[E][y],P=b[E+1][y],D=b[E+1][y+1],B=b[E][y+1];(e>0||E!==0)&&(h.push(T,P,B),w+=3),(t>0||E!==r-1)&&(h.push(P,D,B),w+=3)}c.addGroup(p,w,0),p+=w}function S(x){let M=m,w=new Ee,R=new z,y=0,E=x===!0?e:t,T=x===!0?1:-1;for(let D=1;D<=s;D++)u.push(0,g*T,0),d.push(0,T,0),f.push(.5,.5),m++;let P=m;for(let D=0;D<=s;D++){let L=D/s*l+o,U=Math.cos(L),K=Math.sin(L);R.x=E*K,R.y=g*T,R.z=E*U,u.push(R.x,R.y,R.z),d.push(0,T,0),w.x=U*.5+.5,w.y=K*.5*T+.5,f.push(w.x,w.y),m++}for(let D=0;D<s;D++){let B=M+D,L=P+D;x===!0?h.push(L,L+1,B):h.push(L+1,L,B),y+=3}c.addGroup(p,y,x===!0?1:2),p+=y}}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new i(e.radiusTop,e.radiusBottom,e.height,e.radialSegments,e.heightSegments,e.openEnded,e.thetaStart,e.thetaLength)}},ga=class i extends Jn{constructor(e=1,t=1,n=32,s=1,r=!1,a=0,o=Math.PI*2){super(0,e,t,n,s,r,a,o),this.type="ConeGeometry",this.parameters={radius:e,height:t,radialSegments:n,heightSegments:s,openEnded:r,thetaStart:a,thetaLength:o}}static fromJSON(e){return new i(e.radius,e.height,e.radialSegments,e.heightSegments,e.openEnded,e.thetaStart,e.thetaLength)}};var Ao=new z,Ro=new z,Yl=new z,Co=new Ni,vr=class extends Vt{constructor(e=null,t=1){if(super(),this.type="EdgesGeometry",this.parameters={geometry:e,thresholdAngle:t},e!==null){let s=Math.pow(10,4),r=Math.cos(rr*t),a=e.getIndex(),o=e.getAttribute("position"),l=a?a.count:o.count,c=[0,0,0],h=["a","b","c"],u=new Array(3),d={},f=[];for(let m=0;m<l;m+=3){a?(c[0]=a.getX(m),c[1]=a.getX(m+1),c[2]=a.getX(m+2)):(c[0]=m,c[1]=m+1,c[2]=m+2);let{a:b,b:g,c:p}=Co;if(b.fromBufferAttribute(o,c[0]),g.fromBufferAttribute(o,c[1]),p.fromBufferAttribute(o,c[2]),Co.getNormal(Yl),u[0]=`${Math.round(b.x*s)},${Math.round(b.y*s)},${Math.round(b.z*s)}`,u[1]=`${Math.round(g.x*s)},${Math.round(g.y*s)},${Math.round(g.z*s)}`,u[2]=`${Math.round(p.x*s)},${Math.round(p.y*s)},${Math.round(p.z*s)}`,!(u[0]===u[1]||u[1]===u[2]||u[2]===u[0]))for(let v=0;v<3;v++){let S=(v+1)%3,x=u[v],M=u[S],w=Co[h[v]],R=Co[h[S]],y=`${x}_${M}`,E=`${M}_${x}`;E in d&&d[E]?(Yl.dot(d[E].normal)<=r&&(f.push(w.x,w.y,w.z),f.push(R.x,R.y,R.z)),d[E]=null):y in d||(d[y]={index0:c[v],index1:c[S],normal:Yl.clone()})}}for(let m in d)if(d[m]){let{index0:b,index1:g}=d[m];Ao.fromBufferAttribute(o,b),Ro.fromBufferAttribute(o,g),f.push(Ao.x,Ao.y,Ao.z),f.push(Ro.x,Ro.y,Ro.z)}this.setAttribute("position",new Rt(f,3))}}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}},Gn=class{constructor(){this.type="Curve",this.arcLengthDivisions=200,this.needsUpdate=!1,this.cacheArcLengths=null}getPoint(){st("Curve: .getPoint() not implemented.")}getPointAt(e,t){let n=this.getUtoTmapping(e);return this.getPoint(n,t)}getPoints(e=5){let t=[];for(let n=0;n<=e;n++)t.push(this.getPoint(n/e));return t}getSpacedPoints(e=5){let t=[];for(let n=0;n<=e;n++)t.push(this.getPointAt(n/e));return t}getLength(){let e=this.getLengths();return e[e.length-1]}getLengths(e=this.arcLengthDivisions){if(this.cacheArcLengths&&this.cacheArcLengths.length===e+1&&!this.needsUpdate)return this.cacheArcLengths;this.needsUpdate=!1;let t=[],n,s=this.getPoint(0),r=0;t.push(0);for(let a=1;a<=e;a++)n=this.getPoint(a/e),r+=n.distanceTo(s),t.push(r),s=n;return this.cacheArcLengths=t,t}updateArcLengths(){this.needsUpdate=!0,this.getLengths()}getUtoTmapping(e,t=null){let n=this.getLengths(),s=0,r=n.length,a;t?a=t:a=e*n[r-1];let o=0,l=r-1,c;for(;o<=l;)if(s=Math.floor(o+(l-o)/2),c=n[s]-a,c<0)o=s+1;else if(c>0)l=s-1;else{l=s;break}if(s=l,n[s]===a)return s/(r-1);let h=n[s],d=n[s+1]-h,f=(a-h)/d;return(s+f)/(r-1)}getTangent(e,t){let s=e-1e-4,r=e+1e-4;s<0&&(s=0),r>1&&(r=1);let a=this.getPoint(s),o=this.getPoint(r),l=t||(a.isVector2?new Ee:new z);return l.copy(o).sub(a).normalize(),l}getTangentAt(e,t){let n=this.getUtoTmapping(e);return this.getTangent(n,t)}computeFrenetFrames(e,t=!1){let n=new z,s=[],r=[],a=[],o=new z,l=new gt;for(let f=0;f<=e;f++){let m=f/e;s[f]=this.getTangentAt(m,new z)}r[0]=new z,a[0]=new z;let c=Number.MAX_VALUE,h=Math.abs(s[0].x),u=Math.abs(s[0].y),d=Math.abs(s[0].z);h<=c&&(c=h,n.set(1,0,0)),u<=c&&(c=u,n.set(0,1,0)),d<=c&&n.set(0,0,1),o.crossVectors(s[0],n).normalize(),r[0].crossVectors(s[0],o),a[0].crossVectors(s[0],r[0]);for(let f=1;f<=e;f++){if(r[f]=r[f-1].clone(),a[f]=a[f-1].clone(),o.crossVectors(s[f-1],s[f]),o.length()>Number.EPSILON){o.normalize();let m=Math.acos(_t(s[f-1].dot(s[f]),-1,1));r[f].applyMatrix4(l.makeRotationAxis(o,m))}a[f].crossVectors(s[f],r[f])}if(t===!0){let f=Math.acos(_t(r[0].dot(r[e]),-1,1));f/=e,s[0].dot(o.crossVectors(r[0],r[e]))>0&&(f=-f);for(let m=1;m<=e;m++)r[m].applyMatrix4(l.makeRotationAxis(s[m],f*m)),a[m].crossVectors(s[m],r[m])}return{tangents:s,normals:r,binormals:a}}clone(){return new this.constructor().copy(this)}copy(e){return this.arcLengthDivisions=e.arcLengthDivisions,this}toJSON(){let e={metadata:{version:4.7,type:"Curve",generator:"Curve.toJSON"}};return e.arcLengthDivisions=this.arcLengthDivisions,e.type=this.type,e}fromJSON(e){return this.arcLengthDivisions=e.arcLengthDivisions,this}},yr=class extends Gn{constructor(e=0,t=0,n=1,s=1,r=0,a=Math.PI*2,o=!1,l=0){super(),this.isEllipseCurve=!0,this.type="EllipseCurve",this.aX=e,this.aY=t,this.xRadius=n,this.yRadius=s,this.aStartAngle=r,this.aEndAngle=a,this.aClockwise=o,this.aRotation=l}getPoint(e,t=new Ee){let n=t,s=Math.PI*2,r=this.aEndAngle-this.aStartAngle,a=Math.abs(r)<Number.EPSILON;for(;r<0;)r+=s;for(;r>s;)r-=s;r<Number.EPSILON&&(a?r=0:r=s),this.aClockwise===!0&&!a&&(r===s?r=-s:r=r-s);let o=this.aStartAngle+e*r,l=this.aX+this.xRadius*Math.cos(o),c=this.aY+this.yRadius*Math.sin(o);if(this.aRotation!==0){let h=Math.cos(this.aRotation),u=Math.sin(this.aRotation),d=l-this.aX,f=c-this.aY;l=d*h-f*u+this.aX,c=d*u+f*h+this.aY}return n.set(l,c)}copy(e){return super.copy(e),this.aX=e.aX,this.aY=e.aY,this.xRadius=e.xRadius,this.yRadius=e.yRadius,this.aStartAngle=e.aStartAngle,this.aEndAngle=e.aEndAngle,this.aClockwise=e.aClockwise,this.aRotation=e.aRotation,this}toJSON(){let e=super.toJSON();return e.aX=this.aX,e.aY=this.aY,e.xRadius=this.xRadius,e.yRadius=this.yRadius,e.aStartAngle=this.aStartAngle,e.aEndAngle=this.aEndAngle,e.aClockwise=this.aClockwise,e.aRotation=this.aRotation,e}fromJSON(e){return super.fromJSON(e),this.aX=e.aX,this.aY=e.aY,this.xRadius=e.xRadius,this.yRadius=e.yRadius,this.aStartAngle=e.aStartAngle,this.aEndAngle=e.aEndAngle,this.aClockwise=e.aClockwise,this.aRotation=e.aRotation,this}},Jo=class extends yr{constructor(e,t,n,s,r,a){super(e,t,n,n,s,r,a),this.isArcCurve=!0,this.type="ArcCurve"}};function Gh(){let i=0,e=0,t=0,n=0;function s(r,a,o,l){i=r,e=o,t=-3*r+3*a-2*o-l,n=2*r-2*a+o+l}return{initCatmullRom:function(r,a,o,l,c){s(a,o,c*(o-r),c*(l-a))},initNonuniformCatmullRom:function(r,a,o,l,c,h,u){let d=(a-r)/c-(o-r)/(c+h)+(o-a)/h,f=(o-a)/h-(l-a)/(h+u)+(l-o)/u;d*=h,f*=h,s(a,o,d,f)},calc:function(r){let a=r*r,o=a*r;return i+e*r+t*a+n*o}}}var Ed=new z,Ad=new z,Jl=new Gh,Zl=new Gh,$l=new Gh,Zo=class extends Gn{constructor(e=[],t=!1,n="centripetal",s=.5){super(),this.isCatmullRomCurve3=!0,this.type="CatmullRomCurve3",this.points=e,this.closed=t,this.curveType=n,this.tension=s}getPoint(e,t=new z){let n=t,s=this.points,r=s.length,a=(r-(this.closed?0:1))*e,o=Math.floor(a),l=a-o;this.closed?o+=o>0?0:(Math.floor(Math.abs(o)/r)+1)*r:l===0&&o===r-1&&(o=r-2,l=1);let c,h;this.closed||o>0?c=s[(o-1)%r]:(Ad.subVectors(s[0],s[1]).add(s[0]),c=Ad);let u=s[o%r],d=s[(o+1)%r];if(this.closed||o+2<r?h=s[(o+2)%r]:(Ed.subVectors(s[r-1],s[r-2]).add(s[r-1]),h=Ed),this.curveType==="centripetal"||this.curveType==="chordal"){let f=this.curveType==="chordal"?.5:.25,m=Math.pow(c.distanceToSquared(u),f),b=Math.pow(u.distanceToSquared(d),f),g=Math.pow(d.distanceToSquared(h),f);b<1e-4&&(b=1),m<1e-4&&(m=b),g<1e-4&&(g=b),Jl.initNonuniformCatmullRom(c.x,u.x,d.x,h.x,m,b,g),Zl.initNonuniformCatmullRom(c.y,u.y,d.y,h.y,m,b,g),$l.initNonuniformCatmullRom(c.z,u.z,d.z,h.z,m,b,g)}else this.curveType==="catmullrom"&&(Jl.initCatmullRom(c.x,u.x,d.x,h.x,this.tension),Zl.initCatmullRom(c.y,u.y,d.y,h.y,this.tension),$l.initCatmullRom(c.z,u.z,d.z,h.z,this.tension));return n.set(Jl.calc(l),Zl.calc(l),$l.calc(l)),n}copy(e){super.copy(e),this.points=[];for(let t=0,n=e.points.length;t<n;t++){let s=e.points[t];this.points.push(s.clone())}return this.closed=e.closed,this.curveType=e.curveType,this.tension=e.tension,this}toJSON(){let e=super.toJSON();e.points=[];for(let t=0,n=this.points.length;t<n;t++){let s=this.points[t];e.points.push(s.toArray())}return e.closed=this.closed,e.curveType=this.curveType,e.tension=this.tension,e}fromJSON(e){super.fromJSON(e),this.points=[];for(let t=0,n=e.points.length;t<n;t++){let s=e.points[t];this.points.push(new z().fromArray(s))}return this.closed=e.closed,this.curveType=e.curveType,this.tension=e.tension,this}};function Rd(i,e,t,n,s){let r=(n-e)*.5,a=(s-t)*.5,o=i*i,l=i*o;return(2*t-2*n+r+a)*l+(-3*t+3*n-2*r-a)*o+r*i+t}function Um(i,e){let t=1-i;return t*t*e}function Om(i,e){return 2*(1-i)*i*e}function km(i,e){return i*i*e}function na(i,e,t,n){return Um(i,e)+Om(i,t)+km(i,n)}function Bm(i,e){let t=1-i;return t*t*t*e}function zm(i,e){let t=1-i;return 3*t*t*i*e}function Gm(i,e){return 3*(1-i)*i*i*e}function Vm(i,e){return i*i*i*e}function ia(i,e,t,n,s){return Bm(i,e)+zm(i,t)+Gm(i,n)+Vm(i,s)}var _a=class extends Gn{constructor(e=new Ee,t=new Ee,n=new Ee,s=new Ee){super(),this.isCubicBezierCurve=!0,this.type="CubicBezierCurve",this.v0=e,this.v1=t,this.v2=n,this.v3=s}getPoint(e,t=new Ee){let n=t,s=this.v0,r=this.v1,a=this.v2,o=this.v3;return n.set(ia(e,s.x,r.x,a.x,o.x),ia(e,s.y,r.y,a.y,o.y)),n}copy(e){return super.copy(e),this.v0.copy(e.v0),this.v1.copy(e.v1),this.v2.copy(e.v2),this.v3.copy(e.v3),this}toJSON(){let e=super.toJSON();return e.v0=this.v0.toArray(),e.v1=this.v1.toArray(),e.v2=this.v2.toArray(),e.v3=this.v3.toArray(),e}fromJSON(e){return super.fromJSON(e),this.v0.fromArray(e.v0),this.v1.fromArray(e.v1),this.v2.fromArray(e.v2),this.v3.fromArray(e.v3),this}},$o=class extends Gn{constructor(e=new z,t=new z,n=new z,s=new z){super(),this.isCubicBezierCurve3=!0,this.type="CubicBezierCurve3",this.v0=e,this.v1=t,this.v2=n,this.v3=s}getPoint(e,t=new z){let n=t,s=this.v0,r=this.v1,a=this.v2,o=this.v3;return n.set(ia(e,s.x,r.x,a.x,o.x),ia(e,s.y,r.y,a.y,o.y),ia(e,s.z,r.z,a.z,o.z)),n}copy(e){return super.copy(e),this.v0.copy(e.v0),this.v1.copy(e.v1),this.v2.copy(e.v2),this.v3.copy(e.v3),this}toJSON(){let e=super.toJSON();return e.v0=this.v0.toArray(),e.v1=this.v1.toArray(),e.v2=this.v2.toArray(),e.v3=this.v3.toArray(),e}fromJSON(e){return super.fromJSON(e),this.v0.fromArray(e.v0),this.v1.fromArray(e.v1),this.v2.fromArray(e.v2),this.v3.fromArray(e.v3),this}},ba=class extends Gn{constructor(e=new Ee,t=new Ee){super(),this.isLineCurve=!0,this.type="LineCurve",this.v1=e,this.v2=t}getPoint(e,t=new Ee){let n=t;return e===1?n.copy(this.v2):(n.copy(this.v2).sub(this.v1),n.multiplyScalar(e).add(this.v1)),n}getPointAt(e,t){return this.getPoint(e,t)}getTangent(e,t=new Ee){return t.subVectors(this.v2,this.v1).normalize()}getTangentAt(e,t){return this.getTangent(e,t)}copy(e){return super.copy(e),this.v1.copy(e.v1),this.v2.copy(e.v2),this}toJSON(){let e=super.toJSON();return e.v1=this.v1.toArray(),e.v2=this.v2.toArray(),e}fromJSON(e){return super.fromJSON(e),this.v1.fromArray(e.v1),this.v2.fromArray(e.v2),this}},Qo=class extends Gn{constructor(e=new z,t=new z){super(),this.isLineCurve3=!0,this.type="LineCurve3",this.v1=e,this.v2=t}getPoint(e,t=new z){let n=t;return e===1?n.copy(this.v2):(n.copy(this.v2).sub(this.v1),n.multiplyScalar(e).add(this.v1)),n}getPointAt(e,t){return this.getPoint(e,t)}getTangent(e,t=new z){return t.subVectors(this.v2,this.v1).normalize()}getTangentAt(e,t){return this.getTangent(e,t)}copy(e){return super.copy(e),this.v1.copy(e.v1),this.v2.copy(e.v2),this}toJSON(){let e=super.toJSON();return e.v1=this.v1.toArray(),e.v2=this.v2.toArray(),e}fromJSON(e){return super.fromJSON(e),this.v1.fromArray(e.v1),this.v2.fromArray(e.v2),this}},xa=class extends Gn{constructor(e=new Ee,t=new Ee,n=new Ee){super(),this.isQuadraticBezierCurve=!0,this.type="QuadraticBezierCurve",this.v0=e,this.v1=t,this.v2=n}getPoint(e,t=new Ee){let n=t,s=this.v0,r=this.v1,a=this.v2;return n.set(na(e,s.x,r.x,a.x),na(e,s.y,r.y,a.y)),n}copy(e){return super.copy(e),this.v0.copy(e.v0),this.v1.copy(e.v1),this.v2.copy(e.v2),this}toJSON(){let e=super.toJSON();return e.v0=this.v0.toArray(),e.v1=this.v1.toArray(),e.v2=this.v2.toArray(),e}fromJSON(e){return super.fromJSON(e),this.v0.fromArray(e.v0),this.v1.fromArray(e.v1),this.v2.fromArray(e.v2),this}},ec=class extends Gn{constructor(e=new z,t=new z,n=new z){super(),this.isQuadraticBezierCurve3=!0,this.type="QuadraticBezierCurve3",this.v0=e,this.v1=t,this.v2=n}getPoint(e,t=new z){let n=t,s=this.v0,r=this.v1,a=this.v2;return n.set(na(e,s.x,r.x,a.x),na(e,s.y,r.y,a.y),na(e,s.z,r.z,a.z)),n}copy(e){return super.copy(e),this.v0.copy(e.v0),this.v1.copy(e.v1),this.v2.copy(e.v2),this}toJSON(){let e=super.toJSON();return e.v0=this.v0.toArray(),e.v1=this.v1.toArray(),e.v2=this.v2.toArray(),e}fromJSON(e){return super.fromJSON(e),this.v0.fromArray(e.v0),this.v1.fromArray(e.v1),this.v2.fromArray(e.v2),this}},va=class extends Gn{constructor(e=[]){super(),this.isSplineCurve=!0,this.type="SplineCurve",this.points=e}getPoint(e,t=new Ee){let n=t,s=this.points,r=(s.length-1)*e,a=Math.floor(r),o=r-a,l=s[a===0?a:a-1],c=s[a],h=s[a>s.length-2?s.length-1:a+1],u=s[a>s.length-3?s.length-1:a+2];return n.set(Rd(o,l.x,c.x,h.x,u.x),Rd(o,l.y,c.y,h.y,u.y)),n}copy(e){super.copy(e),this.points=[];for(let t=0,n=e.points.length;t<n;t++){let s=e.points[t];this.points.push(s.clone())}return this}toJSON(){let e=super.toJSON();e.points=[];for(let t=0,n=this.points.length;t<n;t++){let s=this.points[t];e.points.push(s.toArray())}return e}fromJSON(e){super.fromJSON(e),this.points=[];for(let t=0,n=e.points.length;t<n;t++){let s=e.points[t];this.points.push(new Ee().fromArray(s))}return this}},oh=Object.freeze({__proto__:null,ArcCurve:Jo,CatmullRomCurve3:Zo,CubicBezierCurve:_a,CubicBezierCurve3:$o,EllipseCurve:yr,LineCurve:ba,LineCurve3:Qo,QuadraticBezierCurve:xa,QuadraticBezierCurve3:ec,SplineCurve:va}),tc=class extends Gn{constructor(){super(),this.type="CurvePath",this.curves=[],this.autoClose=!1}add(e){this.curves.push(e)}closePath(){let e=this.curves[0].getPoint(0),t=this.curves[this.curves.length-1].getPoint(1);if(!e.equals(t)){let n=e.isVector2===!0?"LineCurve":"LineCurve3";this.curves.push(new oh[n](t,e))}return this}getPoint(e,t){let n=e*this.getLength(),s=this.getCurveLengths(),r=0;for(;r<s.length;){if(s[r]>=n){let a=s[r]-n,o=this.curves[r],l=o.getLength(),c=l===0?0:1-a/l;return o.getPointAt(c,t)}r++}return null}getLength(){let e=this.getCurveLengths();return e[e.length-1]}updateArcLengths(){this.needsUpdate=!0,this.cacheLengths=null,this.getCurveLengths()}getCurveLengths(){if(this.cacheLengths&&this.cacheLengths.length===this.curves.length)return this.cacheLengths;let e=[],t=0;for(let n=0,s=this.curves.length;n<s;n++)t+=this.curves[n].getLength(),e.push(t);return this.cacheLengths=e,e}getSpacedPoints(e=40){let t=[];for(let n=0;n<=e;n++)t.push(this.getPoint(n/e));return this.autoClose&&t.push(t[0]),t}getPoints(e=12){let t=[],n;for(let s=0,r=this.curves;s<r.length;s++){let a=r[s],o=a.isEllipseCurve?e*2:a.isLineCurve||a.isLineCurve3?1:a.isSplineCurve?e*a.points.length:e,l=a.getPoints(o);for(let c=0;c<l.length;c++){let h=l[c];n&&n.equals(h)||(t.push(h),n=h)}}return this.autoClose&&t.length>1&&!t[t.length-1].equals(t[0])&&t.push(t[0]),t}copy(e){super.copy(e),this.curves=[];for(let t=0,n=e.curves.length;t<n;t++){let s=e.curves[t];this.curves.push(s.clone())}return this.autoClose=e.autoClose,this}toJSON(){let e=super.toJSON();e.autoClose=this.autoClose,e.curves=[];for(let t=0,n=this.curves.length;t<n;t++){let s=this.curves[t];e.curves.push(s.toJSON())}return e}fromJSON(e){super.fromJSON(e),this.autoClose=e.autoClose,this.curves=[];for(let t=0,n=e.curves.length;t<n;t++){let s=e.curves[t];this.curves.push(new oh[s.type]().fromJSON(s))}return this}},Rs=class extends tc{constructor(e){super(),this.type="Path",this.currentPoint=new Ee,e&&this.setFromPoints(e)}setFromPoints(e){this.moveTo(e[0].x,e[0].y);for(let t=1,n=e.length;t<n;t++)this.lineTo(e[t].x,e[t].y);return this}moveTo(e,t){return this.currentPoint.set(e,t),this}lineTo(e,t){let n=new ba(this.currentPoint.clone(),new Ee(e,t));return this.curves.push(n),this.currentPoint.set(e,t),this}quadraticCurveTo(e,t,n,s){let r=new xa(this.currentPoint.clone(),new Ee(e,t),new Ee(n,s));return this.curves.push(r),this.currentPoint.set(n,s),this}bezierCurveTo(e,t,n,s,r,a){let o=new _a(this.currentPoint.clone(),new Ee(e,t),new Ee(n,s),new Ee(r,a));return this.curves.push(o),this.currentPoint.set(r,a),this}splineThru(e){let t=[this.currentPoint.clone()].concat(e),n=new va(t);return this.curves.push(n),this.currentPoint.copy(e[e.length-1]),this}arc(e,t,n,s,r,a){let o=this.currentPoint.x,l=this.currentPoint.y;return this.absarc(e+o,t+l,n,s,r,a),this}absarc(e,t,n,s,r,a){return this.absellipse(e,t,n,n,s,r,a),this}ellipse(e,t,n,s,r,a,o,l){let c=this.currentPoint.x,h=this.currentPoint.y;return this.absellipse(e+c,t+h,n,s,r,a,o,l),this}absellipse(e,t,n,s,r,a,o,l){let c=new yr(e,t,n,s,r,a,o,l);if(this.curves.length>0){let u=c.getPoint(0);u.equals(this.currentPoint)||this.lineTo(u.x,u.y)}this.curves.push(c);let h=c.getPoint(1);return this.currentPoint.copy(h),this}copy(e){return super.copy(e),this.currentPoint.copy(e.currentPoint),this}toJSON(){let e=super.toJSON();return e.currentPoint=this.currentPoint.toArray(),e}fromJSON(e){return super.fromJSON(e),this.currentPoint.fromArray(e.currentPoint),this}},Mr=class extends Rs{constructor(e){super(e),this.uuid=Yn(),this.type="Shape",this.holes=[]}getPointsHoles(e){let t=[];for(let n=0,s=this.holes.length;n<s;n++)t[n]=this.holes[n].getPoints(e);return t}extractPoints(e){return{shape:this.getPoints(e),holes:this.getPointsHoles(e)}}copy(e){super.copy(e),this.holes=[];for(let t=0,n=e.holes.length;t<n;t++){let s=e.holes[t];this.holes.push(s.clone())}return this}toJSON(){let e=super.toJSON();e.uuid=this.uuid,e.holes=[];for(let t=0,n=this.holes.length;t<n;t++){let s=this.holes[t];e.holes.push(s.toJSON())}return e}fromJSON(e){super.fromJSON(e),this.uuid=e.uuid,this.holes=[];for(let t=0,n=e.holes.length;t<n;t++){let s=e.holes[t];this.holes.push(new Rs().fromJSON(s))}return this}};function Hm(i,e,t=2){let n=e&&e.length,s=n?e[0]*t:i.length,r=Rf(i,0,s,t,!0),a=[];if(!r||r.next===r.prev)return a;let o,l,c;if(n&&(r=Km(i,e,r,t)),i.length>80*t){o=i[0],l=i[1];let h=o,u=l;for(let d=t;d<s;d+=t){let f=i[d],m=i[d+1];f<o&&(o=f),m<l&&(l=m),f>h&&(h=f),m>u&&(u=m)}c=Math.max(h-o,u-l),c=c!==0?32767/c:0}return ya(r,a,t,o,l,c,0),a}function Rf(i,e,t,n,s){let r;if(s===rg(i,e,t,n)>0)for(let a=e;a<t;a+=n)r=Cd(a/n|0,i[a],i[a+1],r);else for(let a=t-n;a>=e;a-=n)r=Cd(a/n|0,i[a],i[a+1],r);return r&&Sr(r,r.next)&&(Sa(r),r=r.next),r}function Cs(i,e){if(!i)return i;e||(e=i);let t=i,n;do if(n=!1,!t.steiner&&(Sr(t,t.next)||jt(t.prev,t,t.next)===0)){if(Sa(t),t=e=t.prev,t===t.next)break;n=!0}else t=t.next;while(n||t!==e);return e}function ya(i,e,t,n,s,r,a){if(!i)return;!a&&r&&Qm(i,n,s,r);let o=i;for(;i.prev!==i.next;){let l=i.prev,c=i.next;if(r?jm(i,n,s,r):Wm(i)){e.push(l.i,i.i,c.i),Sa(i),i=c.next,o=c.next;continue}if(i=c,i===o){a?a===1?(i=qm(Cs(i),e),ya(i,e,t,n,s,r,2)):a===2&&Xm(i,e,t,n,s,r):ya(Cs(i),e,t,n,s,r,1);break}}}function Wm(i){let e=i.prev,t=i,n=i.next;if(jt(e,t,n)>=0)return!1;let s=e.x,r=t.x,a=n.x,o=e.y,l=t.y,c=n.y,h=Math.min(s,r,a),u=Math.min(o,l,c),d=Math.max(s,r,a),f=Math.max(o,l,c),m=n.next;for(;m!==e;){if(m.x>=h&&m.x<=d&&m.y>=u&&m.y<=f&&ea(s,o,r,l,a,c,m.x,m.y)&&jt(m.prev,m,m.next)>=0)return!1;m=m.next}return!0}function jm(i,e,t,n){let s=i.prev,r=i,a=i.next;if(jt(s,r,a)>=0)return!1;let o=s.x,l=r.x,c=a.x,h=s.y,u=r.y,d=a.y,f=Math.min(o,l,c),m=Math.min(h,u,d),b=Math.max(o,l,c),g=Math.max(h,u,d),p=ch(f,m,e,t,n),v=ch(b,g,e,t,n),S=i.prevZ,x=i.nextZ;for(;S&&S.z>=p&&x&&x.z<=v;){if(S.x>=f&&S.x<=b&&S.y>=m&&S.y<=g&&S!==s&&S!==a&&ea(o,h,l,u,c,d,S.x,S.y)&&jt(S.prev,S,S.next)>=0||(S=S.prevZ,x.x>=f&&x.x<=b&&x.y>=m&&x.y<=g&&x!==s&&x!==a&&ea(o,h,l,u,c,d,x.x,x.y)&&jt(x.prev,x,x.next)>=0))return!1;x=x.nextZ}for(;S&&S.z>=p;){if(S.x>=f&&S.x<=b&&S.y>=m&&S.y<=g&&S!==s&&S!==a&&ea(o,h,l,u,c,d,S.x,S.y)&&jt(S.prev,S,S.next)>=0)return!1;S=S.prevZ}for(;x&&x.z<=v;){if(x.x>=f&&x.x<=b&&x.y>=m&&x.y<=g&&x!==s&&x!==a&&ea(o,h,l,u,c,d,x.x,x.y)&&jt(x.prev,x,x.next)>=0)return!1;x=x.nextZ}return!0}function qm(i,e){let t=i;do{let n=t.prev,s=t.next.next;!Sr(n,s)&&Pf(n,t,t.next,s)&&Ma(n,s)&&Ma(s,n)&&(e.push(n.i,t.i,s.i),Sa(t),Sa(t.next),t=i=s),t=t.next}while(t!==i);return Cs(t)}function Xm(i,e,t,n,s,r){let a=i;do{let o=a.next.next;for(;o!==a.prev;){if(a.i!==o.i&&ng(a,o)){let l=If(a,o);a=Cs(a,a.next),l=Cs(l,l.next),ya(a,e,t,n,s,r,0),ya(l,e,t,n,s,r,0);return}o=o.next}a=a.next}while(a!==i)}function Km(i,e,t,n){let s=[];for(let r=0,a=e.length;r<a;r++){let o=e[r]*n,l=r<a-1?e[r+1]*n:i.length,c=Rf(i,o,l,n,!1);c===c.next&&(c.steiner=!0),s.push(tg(c))}s.sort(Ym);for(let r=0;r<s.length;r++)t=Jm(s[r],t);return t}function Ym(i,e){let t=i.x-e.x;if(t===0&&(t=i.y-e.y,t===0)){let n=(i.next.y-i.y)/(i.next.x-i.x),s=(e.next.y-e.y)/(e.next.x-e.x);t=n-s}return t}function Jm(i,e){let t=Zm(i,e);if(!t)return e;let n=If(t,i);return Cs(n,n.next),Cs(t,t.next)}function Zm(i,e){let t=e,n=i.x,s=i.y,r=-1/0,a;if(Sr(i,t))return t;do{if(Sr(i,t.next))return t.next;if(s<=t.y&&s>=t.next.y&&t.next.y!==t.y){let u=t.x+(s-t.y)*(t.next.x-t.x)/(t.next.y-t.y);if(u<=n&&u>r&&(r=u,a=t.x<t.next.x?t:t.next,u===n))return a}t=t.next}while(t!==e);if(!a)return null;let o=a,l=a.x,c=a.y,h=1/0;t=a;do{if(n>=t.x&&t.x>=l&&n!==t.x&&Cf(s<c?n:r,s,l,c,s<c?r:n,s,t.x,t.y)){let u=Math.abs(s-t.y)/(n-t.x);Ma(t,i)&&(u<h||u===h&&(t.x>a.x||t.x===a.x&&$m(a,t)))&&(a=t,h=u)}t=t.next}while(t!==o);return a}function $m(i,e){return jt(i.prev,i,e.prev)<0&&jt(e.next,i,i.next)<0}function Qm(i,e,t,n){let s=i;do s.z===0&&(s.z=ch(s.x,s.y,e,t,n)),s.prevZ=s.prev,s.nextZ=s.next,s=s.next;while(s!==i);s.prevZ.nextZ=null,s.prevZ=null,eg(s)}function eg(i){let e,t=1;do{let n=i,s;i=null;let r=null;for(e=0;n;){e++;let a=n,o=0;for(let c=0;c<t&&(o++,a=a.nextZ,!!a);c++);let l=t;for(;o>0||l>0&&a;)o!==0&&(l===0||!a||n.z<=a.z)?(s=n,n=n.nextZ,o--):(s=a,a=a.nextZ,l--),r?r.nextZ=s:i=s,s.prevZ=r,r=s;n=a}r.nextZ=null,t*=2}while(e>1);return i}function ch(i,e,t,n,s){return i=(i-t)*s|0,e=(e-n)*s|0,i=(i|i<<8)&16711935,i=(i|i<<4)&252645135,i=(i|i<<2)&858993459,i=(i|i<<1)&1431655765,e=(e|e<<8)&16711935,e=(e|e<<4)&252645135,e=(e|e<<2)&858993459,e=(e|e<<1)&1431655765,i|e<<1}function tg(i){let e=i,t=i;do(e.x<t.x||e.x===t.x&&e.y<t.y)&&(t=e),e=e.next;while(e!==i);return t}function Cf(i,e,t,n,s,r,a,o){return(s-a)*(e-o)>=(i-a)*(r-o)&&(i-a)*(n-o)>=(t-a)*(e-o)&&(t-a)*(r-o)>=(s-a)*(n-o)}function ea(i,e,t,n,s,r,a,o){return!(i===a&&e===o)&&Cf(i,e,t,n,s,r,a,o)}function ng(i,e){return i.next.i!==e.i&&i.prev.i!==e.i&&!ig(i,e)&&(Ma(i,e)&&Ma(e,i)&&sg(i,e)&&(jt(i.prev,i,e.prev)||jt(i,e.prev,e))||Sr(i,e)&&jt(i.prev,i,i.next)>0&&jt(e.prev,e,e.next)>0)}function jt(i,e,t){return(e.y-i.y)*(t.x-e.x)-(e.x-i.x)*(t.y-e.y)}function Sr(i,e){return i.x===e.x&&i.y===e.y}function Pf(i,e,t,n){let s=Io(jt(i,e,t)),r=Io(jt(i,e,n)),a=Io(jt(t,n,i)),o=Io(jt(t,n,e));return!!(s!==r&&a!==o||s===0&&Po(i,t,e)||r===0&&Po(i,n,e)||a===0&&Po(t,i,n)||o===0&&Po(t,e,n))}function Po(i,e,t){return e.x<=Math.max(i.x,t.x)&&e.x>=Math.min(i.x,t.x)&&e.y<=Math.max(i.y,t.y)&&e.y>=Math.min(i.y,t.y)}function Io(i){return i>0?1:i<0?-1:0}function ig(i,e){let t=i;do{if(t.i!==i.i&&t.next.i!==i.i&&t.i!==e.i&&t.next.i!==e.i&&Pf(t,t.next,i,e))return!0;t=t.next}while(t!==i);return!1}function Ma(i,e){return jt(i.prev,i,i.next)<0?jt(i,e,i.next)>=0&&jt(i,i.prev,e)>=0:jt(i,e,i.prev)<0||jt(i,i.next,e)<0}function sg(i,e){let t=i,n=!1,s=(i.x+e.x)/2,r=(i.y+e.y)/2;do t.y>r!=t.next.y>r&&t.next.y!==t.y&&s<(t.next.x-t.x)*(r-t.y)/(t.next.y-t.y)+t.x&&(n=!n),t=t.next;while(t!==i);return n}function If(i,e){let t=lh(i.i,i.x,i.y),n=lh(e.i,e.x,e.y),s=i.next,r=e.prev;return i.next=e,e.prev=i,t.next=s,s.prev=t,n.next=t,t.prev=n,r.next=n,n.prev=r,n}function Cd(i,e,t,n){let s=lh(i,e,t);return n?(s.next=n.next,s.prev=n,n.next.prev=s,n.next=s):(s.prev=s,s.next=s),s}function Sa(i){i.next.prev=i.prev,i.prev.next=i.next,i.prevZ&&(i.prevZ.nextZ=i.nextZ),i.nextZ&&(i.nextZ.prevZ=i.prevZ)}function lh(i,e,t){return{i,x:e,y:t,prev:null,next:null,z:0,prevZ:null,nextZ:null,steiner:!1}}function rg(i,e,t,n){let s=0;for(let r=e,a=t-n;r<t;r+=n)s+=(i[a]-i[r])*(i[r+1]+i[a+1]),a=r;return s}var hh=class{static triangulate(e,t,n=2){return Hm(e,t,n)}},vs=class i{static area(e){let t=e.length,n=0;for(let s=t-1,r=0;r<t;s=r++)n+=e[s].x*e[r].y-e[r].x*e[s].y;return n*.5}static isClockWise(e){return i.area(e)<0}static triangulateShape(e,t){let n=[],s=[],r=[];Pd(e),Id(n,e);let a=e.length;t.forEach(Pd);for(let l=0;l<t.length;l++)s.push(a),a+=t[l].length,Id(n,t[l]);let o=hh.triangulate(n,s);for(let l=0;l<o.length;l+=3)r.push(o.slice(l,l+3));return r}};function Pd(i){let e=i.length;e>2&&i[e-1].equals(i[0])&&i.pop()}function Id(i,e){for(let t=0;t<e.length;t++)i.push(e[t].x),i.push(e[t].y)}var wa=class i extends Vt{constructor(e=new Mr([new Ee(.5,.5),new Ee(-.5,.5),new Ee(-.5,-.5),new Ee(.5,-.5)]),t={}){super(),this.type="ExtrudeGeometry",this.parameters={shapes:e,options:t},e=Array.isArray(e)?e:[e];let n=this,s=[],r=[];for(let o=0,l=e.length;o<l;o++){let c=e[o];a(c)}this.setAttribute("position",new Rt(s,3)),this.setAttribute("uv",new Rt(r,2)),this.computeVertexNormals();function a(o){let l=[],c=t.curveSegments!==void 0?t.curveSegments:12,h=t.steps!==void 0?t.steps:1,u=t.depth!==void 0?t.depth:1,d=t.bevelEnabled!==void 0?t.bevelEnabled:!0,f=t.bevelThickness!==void 0?t.bevelThickness:.2,m=t.bevelSize!==void 0?t.bevelSize:f-.1,b=t.bevelOffset!==void 0?t.bevelOffset:0,g=t.bevelSegments!==void 0?t.bevelSegments:3,p=t.extrudePath,v=t.UVGenerator!==void 0?t.UVGenerator:ag,S,x=!1,M,w,R,y;if(p){S=p.getSpacedPoints(h),x=!0,d=!1;let ee=p.isCatmullRomCurve3?p.closed:!1;M=p.computeFrenetFrames(h,ee),w=new z,R=new z,y=new z}d||(g=0,f=0,m=0,b=0);let E=o.extractPoints(c),T=E.shape,P=E.holes;if(!vs.isClockWise(T)){T=T.reverse();for(let ee=0,ue=P.length;ee<ue;ee++){let ce=P[ee];vs.isClockWise(ce)&&(P[ee]=ce.reverse())}}function B(ee){let ce=10000000000000001e-36,re=ee[0];for(let ve=1;ve<=ee.length;ve++){let De=ve%ee.length,ye=ee[De],Be=ye.x-re.x,$e=ye.y-re.y,F=Be*Be+$e*$e,mt=Math.max(Math.abs(ye.x),Math.abs(ye.y),Math.abs(re.x),Math.abs(re.y)),ct=ce*mt*mt;if(F<=ct){ee.splice(De,1),ve--;continue}re=ye}}B(T),P.forEach(B);let L=P.length,U=T;for(let ee=0;ee<L;ee++){let ue=P[ee];T=T.concat(ue)}function K(ee,ue,ce){return ue||ut("ExtrudeGeometry: vec does not exist"),ee.clone().addScaledVector(ue,ce)}let X=T.length;function se(ee,ue,ce){let re,ve,De,ye=ee.x-ue.x,Be=ee.y-ue.y,$e=ce.x-ee.x,F=ce.y-ee.y,mt=ye*ye+Be*Be,ct=ye*F-Be*$e;if(Math.abs(ct)>Number.EPSILON){let I=Math.sqrt(mt),_=Math.sqrt($e*$e+F*F),C=ue.x-Be/I,N=ue.y+ye/I,V=ce.x-F/_,Y=ce.y+$e/_,$=((V-C)*F-(Y-N)*$e)/(ye*F-Be*$e);re=C+ye*$-ee.x,ve=N+Be*$-ee.y;let J=re*re+ve*ve;if(J<=2)return new Ee(re,ve);De=Math.sqrt(J/2)}else{let I=!1;ye>Number.EPSILON?$e>Number.EPSILON&&(I=!0):ye<-Number.EPSILON?$e<-Number.EPSILON&&(I=!0):Math.sign(Be)===Math.sign(F)&&(I=!0),I?(re=-Be,ve=ye,De=Math.sqrt(mt)):(re=ye,ve=Be,De=Math.sqrt(mt/2))}return new Ee(re/De,ve/De)}let O=[];for(let ee=0,ue=U.length,ce=ue-1,re=ee+1;ee<ue;ee++,ce++,re++)ce===ue&&(ce=0),re===ue&&(re=0),O[ee]=se(U[ee],U[ce],U[re]);let H=[],ae,Ae=O.concat();for(let ee=0,ue=L;ee<ue;ee++){let ce=P[ee];ae=[];for(let re=0,ve=ce.length,De=ve-1,ye=re+1;re<ve;re++,De++,ye++)De===ve&&(De=0),ye===ve&&(ye=0),ae[re]=se(ce[re],ce[De],ce[ye]);H.push(ae),Ae=Ae.concat(ae)}let we;if(g===0)we=vs.triangulateShape(U,P);else{let ee=[],ue=[];for(let ce=0;ce<g;ce++){let re=ce/g,ve=f*Math.cos(re*Math.PI/2),De=m*Math.sin(re*Math.PI/2)+b;for(let ye=0,Be=U.length;ye<Be;ye++){let $e=K(U[ye],O[ye],De);Ne($e.x,$e.y,-ve),re===0&&ee.push($e)}for(let ye=0,Be=L;ye<Be;ye++){let $e=P[ye];ae=H[ye];let F=[];for(let mt=0,ct=$e.length;mt<ct;mt++){let I=K($e[mt],ae[mt],De);Ne(I.x,I.y,-ve),re===0&&F.push(I)}re===0&&ue.push(F)}}we=vs.triangulateShape(ee,ue)}let je=we.length,Ve=m+b;for(let ee=0;ee<X;ee++){let ue=d?K(T[ee],Ae[ee],Ve):T[ee];x?(R.copy(M.normals[0]).multiplyScalar(ue.x),w.copy(M.binormals[0]).multiplyScalar(ue.y),y.copy(S[0]).add(R).add(w),Ne(y.x,y.y,y.z)):Ne(ue.x,ue.y,0)}for(let ee=1;ee<=h;ee++)for(let ue=0;ue<X;ue++){let ce=d?K(T[ue],Ae[ue],Ve):T[ue];x?(R.copy(M.normals[ee]).multiplyScalar(ce.x),w.copy(M.binormals[ee]).multiplyScalar(ce.y),y.copy(S[ee]).add(R).add(w),Ne(y.x,y.y,y.z)):Ne(ce.x,ce.y,u/h*ee)}for(let ee=g-1;ee>=0;ee--){let ue=ee/g,ce=f*Math.cos(ue*Math.PI/2),re=m*Math.sin(ue*Math.PI/2)+b;for(let ve=0,De=U.length;ve<De;ve++){let ye=K(U[ve],O[ve],re);Ne(ye.x,ye.y,u+ce)}for(let ve=0,De=P.length;ve<De;ve++){let ye=P[ve];ae=H[ve];for(let Be=0,$e=ye.length;Be<$e;Be++){let F=K(ye[Be],ae[Be],re);x?Ne(F.x,F.y+S[h-1].y,S[h-1].x+ce):Ne(F.x,F.y,u+ce)}}}ht(),ie();function ht(){let ee=s.length/3;if(d){let ue=0,ce=X*ue;for(let re=0;re<je;re++){let ve=we[re];Q(ve[2]+ce,ve[1]+ce,ve[0]+ce)}ue=h+g*2,ce=X*ue;for(let re=0;re<je;re++){let ve=we[re];Q(ve[0]+ce,ve[1]+ce,ve[2]+ce)}}else{for(let ue=0;ue<je;ue++){let ce=we[ue];Q(ce[2],ce[1],ce[0])}for(let ue=0;ue<je;ue++){let ce=we[ue];Q(ce[0]+X*h,ce[1]+X*h,ce[2]+X*h)}}n.addGroup(ee,s.length/3-ee,0)}function ie(){let ee=s.length/3,ue=0;fe(U,ue),ue+=U.length;for(let ce=0,re=P.length;ce<re;ce++){let ve=P[ce];fe(ve,ue),ue+=ve.length}n.addGroup(ee,s.length/3-ee,1)}function fe(ee,ue){let ce=ee.length;for(;--ce>=0;){let re=ce,ve=ce-1;ve<0&&(ve=ee.length-1);for(let De=0,ye=h+g*2;De<ye;De++){let Be=X*De,$e=X*(De+1),F=ue+re+Be,mt=ue+ve+Be,ct=ue+ve+$e,I=ue+re+$e;te(F,mt,ct,I)}}}function Ne(ee,ue,ce){l.push(ee),l.push(ue),l.push(ce)}function Q(ee,ue,ce){be(ee),be(ue),be(ce);let re=s.length/3,ve=v.generateTopUV(n,s,re-3,re-2,re-1);Ie(ve[0]),Ie(ve[1]),Ie(ve[2])}function te(ee,ue,ce,re){be(ee),be(ue),be(re),be(ue),be(ce),be(re);let ve=s.length/3,De=v.generateSideWallUV(n,s,ve-6,ve-3,ve-2,ve-1);Ie(De[0]),Ie(De[1]),Ie(De[3]),Ie(De[1]),Ie(De[2]),Ie(De[3])}function be(ee){s.push(l[ee*3+0]),s.push(l[ee*3+1]),s.push(l[ee*3+2])}function Ie(ee){r.push(ee.x),r.push(ee.y)}}}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}toJSON(){let e=super.toJSON(),t=this.parameters.shapes,n=this.parameters.options;return og(t,n,e)}static fromJSON(e,t){let n=[];for(let r=0,a=e.shapes.length;r<a;r++){let o=t[e.shapes[r]];n.push(o)}let s=e.options.extrudePath;return s!==void 0&&(e.options.extrudePath=new oh[s.type]().fromJSON(s)),new i(n,e.options)}},ag={generateTopUV:function(i,e,t,n,s){let r=e[t*3],a=e[t*3+1],o=e[n*3],l=e[n*3+1],c=e[s*3],h=e[s*3+1];return[new Ee(r,a),new Ee(o,l),new Ee(c,h)]},generateSideWallUV:function(i,e,t,n,s,r){let a=e[t*3],o=e[t*3+1],l=e[t*3+2],c=e[n*3],h=e[n*3+1],u=e[n*3+2],d=e[s*3],f=e[s*3+1],m=e[s*3+2],b=e[r*3],g=e[r*3+1],p=e[r*3+2];return Math.abs(o-h)<Math.abs(a-c)?[new Ee(a,1-l),new Ee(c,1-u),new Ee(d,1-m),new Ee(b,1-p)]:[new Ee(o,1-l),new Ee(h,1-u),new Ee(f,1-m),new Ee(g,1-p)]}};function og(i,e,t){if(t.shapes=[],Array.isArray(i))for(let n=0,s=i.length;n<s;n++){let r=i[n];t.shapes.push(r.uuid)}else t.shapes.push(i.uuid);return t.options=Object.assign({},e),e.extrudePath!==void 0&&(t.options.extrudePath=e.extrudePath.toJSON()),t}var Ta=class i extends Vt{constructor(e=1,t=1,n=1,s=1){super(),this.type="PlaneGeometry",this.parameters={width:e,height:t,widthSegments:n,heightSegments:s};let r=e/2,a=t/2,o=Math.floor(n),l=Math.floor(s),c=o+1,h=l+1,u=e/o,d=t/l,f=[],m=[],b=[],g=[];for(let p=0;p<h;p++){let v=p*d-a;for(let S=0;S<c;S++){let x=S*u-r;m.push(x,-v,0),b.push(0,0,1),g.push(S/o),g.push(1-p/l)}}for(let p=0;p<l;p++)for(let v=0;v<o;v++){let S=v+c*p,x=v+c*(p+1),M=v+1+c*(p+1),w=v+1+c*p;f.push(S,x,w),f.push(x,M,w)}this.setIndex(f),this.setAttribute("position",new Rt(m,3)),this.setAttribute("normal",new Rt(b,3)),this.setAttribute("uv",new Rt(g,2))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new i(e.width,e.height,e.widthSegments,e.heightSegments)}};var Ps=class i extends Vt{constructor(e=1,t=32,n=16,s=0,r=Math.PI*2,a=0,o=Math.PI){super(),this.type="SphereGeometry",this.parameters={radius:e,widthSegments:t,heightSegments:n,phiStart:s,phiLength:r,thetaStart:a,thetaLength:o},t=Math.max(3,Math.floor(t)),n=Math.max(2,Math.floor(n));let l=Math.min(a+o,Math.PI),c=0,h=[],u=new z,d=new z,f=[],m=[],b=[],g=[];for(let p=0;p<=n;p++){let v=[],S=p/n,x=a+S*o,M=e*Math.cos(x),w=Math.sqrt(e*e-M*M),R=0;p===0&&a===0?R=.5/t:p===n&&l===Math.PI&&(R=-.5/t);for(let y=0;y<=t;y++){let E=y/t,T=s+E*r;u.x=-w*Math.cos(T),u.y=M,u.z=w*Math.sin(T),m.push(u.x,u.y,u.z),d.copy(u).normalize(),b.push(d.x,d.y,d.z),g.push(E+R,1-S),v.push(c++)}h.push(v)}for(let p=0;p<n;p++)for(let v=0;v<t;v++){let S=h[p][v+1],x=h[p][v],M=h[p+1][v],w=h[p+1][v+1];(p!==0||a>0)&&f.push(S,x,w),(p!==n-1||l<Math.PI)&&f.push(x,M,w)}this.setIndex(f),this.setAttribute("position",new Rt(m,3)),this.setAttribute("normal",new Rt(b,3)),this.setAttribute("uv",new Rt(g,2))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new i(e.radius,e.widthSegments,e.heightSegments,e.phiStart,e.phiLength,e.thetaStart,e.thetaLength)}};function Bs(i){let e={};for(let t in i){e[t]={};for(let n in i[t]){let s=i[t][n];if(Dd(s))s.isRenderTargetTexture?(st("UniformsUtils: Textures of render targets cannot be cloned via cloneUniforms() or mergeUniforms()."),e[t][n]=null):e[t][n]=s.clone();else if(Array.isArray(s))if(Dd(s[0])){let r=[];for(let a=0,o=s.length;a<o;a++)r[a]=s[a].clone();e[t][n]=r}else e[t][n]=s.slice();else e[t][n]=s}}return e}function Sn(i){let e={};for(let t=0;t<i.length;t++){let n=Bs(i[t]);for(let s in n)e[s]=n[s]}return e}function Dd(i){return i&&(i.isColor||i.isMatrix3||i.isMatrix4||i.isVector2||i.isVector3||i.isVector4||i.isTexture||i.isQuaternion)}function cg(i){let e=[];for(let t=0;t<i.length;t++)e.push(i[t].clone());return e}function Vh(i){let e=i.getRenderTarget();return e===null?i.outputColorSpace:e.isXRRenderTarget===!0?e.texture.colorSpace:vt.workingColorSpace}var Df={clone:Bs,merge:Sn},lg=`void main() {
	gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
}`,hg=`void main() {
	gl_FragColor = vec4( 1.0, 0.0, 0.0, 1.0 );
}`,Vn=class extends Pn{constructor(e){super(),this.isShaderMaterial=!0,this.type="ShaderMaterial",this.defines={},this.uniforms={},this.uniformsGroups=[],this.vertexShader=lg,this.fragmentShader=hg,this.linewidth=1,this.wireframe=!1,this.wireframeLinewidth=1,this.fog=!1,this.lights=!1,this.clipping=!1,this.forceSinglePass=!0,this.extensions={clipCullDistance:!1,multiDraw:!1},this.defaultAttributeValues={color:[1,1,1],uv:[0,0],uv1:[0,0]},this.index0AttributeName=void 0,this.uniformsNeedUpdate=!1,this.glslVersion=null,e!==void 0&&this.setValues(e)}copy(e){return super.copy(e),this.fragmentShader=e.fragmentShader,this.vertexShader=e.vertexShader,this.uniforms=Bs(e.uniforms),this.uniformsGroups=cg(e.uniformsGroups),this.defines=Object.assign({},e.defines),this.wireframe=e.wireframe,this.wireframeLinewidth=e.wireframeLinewidth,this.fog=e.fog,this.lights=e.lights,this.clipping=e.clipping,this.extensions=Object.assign({},e.extensions),this.glslVersion=e.glslVersion,this.defaultAttributeValues=Object.assign({},e.defaultAttributeValues),this.index0AttributeName=e.index0AttributeName,this.uniformsNeedUpdate=e.uniformsNeedUpdate,this}toJSON(e){let t=super.toJSON(e);t.glslVersion=this.glslVersion,t.uniforms={};for(let s in this.uniforms){let a=this.uniforms[s].value;a&&a.isTexture?t.uniforms[s]={type:"t",value:a.toJSON(e).uuid}:a&&a.isColor?t.uniforms[s]={type:"c",value:a.getHex()}:a&&a.isVector2?t.uniforms[s]={type:"v2",value:a.toArray()}:a&&a.isVector3?t.uniforms[s]={type:"v3",value:a.toArray()}:a&&a.isVector4?t.uniforms[s]={type:"v4",value:a.toArray()}:a&&a.isMatrix3?t.uniforms[s]={type:"m3",value:a.toArray()}:a&&a.isMatrix4?t.uniforms[s]={type:"m4",value:a.toArray()}:t.uniforms[s]={value:a}}Object.keys(this.defines).length>0&&(t.defines=this.defines),t.vertexShader=this.vertexShader,t.fragmentShader=this.fragmentShader,t.lights=this.lights,t.clipping=this.clipping;let n={};for(let s in this.extensions)this.extensions[s]===!0&&(n[s]=!0);return Object.keys(n).length>0&&(t.extensions=n),t}fromJSON(e,t){if(super.fromJSON(e,t),e.uniforms!==void 0)for(let n in e.uniforms){let s=e.uniforms[n];switch(this.uniforms[n]={},s.type){case"t":this.uniforms[n].value=t[s.value]||null;break;case"c":this.uniforms[n].value=new rt().setHex(s.value);break;case"v2":this.uniforms[n].value=new Ee().fromArray(s.value);break;case"v3":this.uniforms[n].value=new z().fromArray(s.value);break;case"v4":this.uniforms[n].value=new Lt().fromArray(s.value);break;case"m3":this.uniforms[n].value=new pt().fromArray(s.value);break;case"m4":this.uniforms[n].value=new gt().fromArray(s.value);break;default:this.uniforms[n].value=s.value}}if(e.defines!==void 0&&(this.defines=e.defines),e.vertexShader!==void 0&&(this.vertexShader=e.vertexShader),e.fragmentShader!==void 0&&(this.fragmentShader=e.fragmentShader),e.glslVersion!==void 0&&(this.glslVersion=e.glslVersion),e.extensions!==void 0)for(let n in e.extensions)this.extensions[n]=e.extensions[n];return e.lights!==void 0&&(this.lights=e.lights),e.clipping!==void 0&&(this.clipping=e.clipping),this}},nc=class extends Vn{constructor(e){super(e),this.isRawShaderMaterial=!0,this.type="RawShaderMaterial"}},an=class extends Pn{constructor(e){super(),this.isMeshStandardMaterial=!0,this.type="MeshStandardMaterial",this.defines={STANDARD:""},this.color=new rt(16777215),this.roughness=1,this.metalness=0,this.map=null,this.lightMap=null,this.lightMapIntensity=1,this.aoMap=null,this.aoMapIntensity=1,this.emissive=new rt(0),this.emissiveIntensity=1,this.emissiveMap=null,this.bumpMap=null,this.bumpScale=1,this.normalMap=null,this.normalMapType=ja,this.normalScale=new Ee(1,1),this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.roughnessMap=null,this.metalnessMap=null,this.alphaMap=null,this.envMap=null,this.envMapRotation=new _i,this.envMapIntensity=1,this.wireframe=!1,this.wireframeLinewidth=1,this.wireframeLinecap="round",this.wireframeLinejoin="round",this.flatShading=!1,this.fog=!0,this.setValues(e)}copy(e){return super.copy(e),this.defines={STANDARD:""},this.color.copy(e.color),this.roughness=e.roughness,this.metalness=e.metalness,this.map=e.map,this.lightMap=e.lightMap,this.lightMapIntensity=e.lightMapIntensity,this.aoMap=e.aoMap,this.aoMapIntensity=e.aoMapIntensity,this.emissive.copy(e.emissive),this.emissiveMap=e.emissiveMap,this.emissiveIntensity=e.emissiveIntensity,this.bumpMap=e.bumpMap,this.bumpScale=e.bumpScale,this.normalMap=e.normalMap,this.normalMapType=e.normalMapType,this.normalScale.copy(e.normalScale),this.displacementMap=e.displacementMap,this.displacementScale=e.displacementScale,this.displacementBias=e.displacementBias,this.roughnessMap=e.roughnessMap,this.metalnessMap=e.metalnessMap,this.alphaMap=e.alphaMap,this.envMap=e.envMap,this.envMapRotation.copy(e.envMapRotation),this.envMapIntensity=e.envMapIntensity,this.wireframe=e.wireframe,this.wireframeLinewidth=e.wireframeLinewidth,this.wireframeLinecap=e.wireframeLinecap,this.wireframeLinejoin=e.wireframeLinejoin,this.flatShading=e.flatShading,this.fog=e.fog,this}},Ln=class extends an{constructor(e){super(),this.isMeshPhysicalMaterial=!0,this.defines={STANDARD:"",PHYSICAL:""},this.type="MeshPhysicalMaterial",this.anisotropyRotation=0,this.anisotropyMap=null,this.clearcoatMap=null,this.clearcoatRoughness=0,this.clearcoatRoughnessMap=null,this.clearcoatNormalScale=new Ee(1,1),this.clearcoatNormalMap=null,this.ior=1.5,Object.defineProperty(this,"reflectivity",{get:function(){return _t(2.5*(this.ior-1)/(this.ior+1),0,1)},set:function(t){this.ior=(1+.4*t)/(1-.4*t)}}),this.iridescenceMap=null,this.iridescenceIOR=1.3,this.iridescenceThicknessRange=[100,400],this.iridescenceThicknessMap=null,this.sheenColor=new rt(0),this.sheenColorMap=null,this.sheenRoughness=1,this.sheenRoughnessMap=null,this.transmissionMap=null,this.thickness=0,this.thicknessMap=null,this.attenuationDistance=1/0,this.attenuationColor=new rt(1,1,1),this.specularIntensity=1,this.specularIntensityMap=null,this.specularColor=new rt(1,1,1),this.specularColorMap=null,this._anisotropy=0,this._clearcoat=0,this._dispersion=0,this._iridescence=0,this._retroreflectivity=0,this._sheen=0,this._transmission=0,this.setValues(e)}get anisotropy(){return this._anisotropy}set anisotropy(e){this._anisotropy>0!=e>0&&this.version++,this._anisotropy=e}get clearcoat(){return this._clearcoat}set clearcoat(e){this._clearcoat>0!=e>0&&this.version++,this._clearcoat=e}get iridescence(){return this._iridescence}set iridescence(e){this._iridescence>0!=e>0&&this.version++,this._iridescence=e}get dispersion(){return this._dispersion}set dispersion(e){this._dispersion>0!=e>0&&this.version++,this._dispersion=e}get retroreflectivity(){return this._retroreflectivity}set retroreflectivity(e){this._retroreflectivity>0!=e>0&&this.version++,this._retroreflectivity=e}get sheen(){return this._sheen}set sheen(e){this._sheen>0!=e>0&&this.version++,this._sheen=e}get transmission(){return this._transmission}set transmission(e){this._transmission>0!=e>0&&this.version++,this._transmission=e}copy(e){return super.copy(e),this.defines={STANDARD:"",PHYSICAL:""},this.anisotropy=e.anisotropy,this.anisotropyRotation=e.anisotropyRotation,this.anisotropyMap=e.anisotropyMap,this.clearcoat=e.clearcoat,this.clearcoatMap=e.clearcoatMap,this.clearcoatRoughness=e.clearcoatRoughness,this.clearcoatRoughnessMap=e.clearcoatRoughnessMap,this.clearcoatNormalMap=e.clearcoatNormalMap,this.clearcoatNormalScale.copy(e.clearcoatNormalScale),this.dispersion=e.dispersion,this.ior=e.ior,this.iridescence=e.iridescence,this.iridescenceMap=e.iridescenceMap,this.iridescenceIOR=e.iridescenceIOR,this.iridescenceThicknessRange=[...e.iridescenceThicknessRange],this.iridescenceThicknessMap=e.iridescenceThicknessMap,this.retroreflectivity=e.retroreflectivity,this.sheen=e.sheen,this.sheenColor.copy(e.sheenColor),this.sheenColorMap=e.sheenColorMap,this.sheenRoughness=e.sheenRoughness,this.sheenRoughnessMap=e.sheenRoughnessMap,this.transmission=e.transmission,this.transmissionMap=e.transmissionMap,this.thickness=e.thickness,this.thicknessMap=e.thicknessMap,this.attenuationDistance=e.attenuationDistance,this.attenuationColor.copy(e.attenuationColor),this.specularIntensity=e.specularIntensity,this.specularIntensityMap=e.specularIntensityMap,this.specularColor.copy(e.specularColor),this.specularColorMap=e.specularColorMap,this}};var Ea=class extends Pn{constructor(e){super(),this.isMeshLambertMaterial=!0,this.type="MeshLambertMaterial",this.color=new rt(16777215),this.map=null,this.lightMap=null,this.lightMapIntensity=1,this.aoMap=null,this.aoMapIntensity=1,this.emissive=new rt(0),this.emissiveIntensity=1,this.emissiveMap=null,this.bumpMap=null,this.bumpScale=1,this.normalMap=null,this.normalMapType=ja,this.normalScale=new Ee(1,1),this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.specularMap=null,this.alphaMap=null,this.envMap=null,this.envMapRotation=new _i,this.combine=fc,this.reflectivity=1,this.envMapIntensity=1,this.refractionRatio=.98,this.wireframe=!1,this.wireframeLinewidth=1,this.wireframeLinecap="round",this.wireframeLinejoin="round",this.flatShading=!1,this.fog=!0,this.setValues(e)}copy(e){return super.copy(e),this.color.copy(e.color),this.map=e.map,this.lightMap=e.lightMap,this.lightMapIntensity=e.lightMapIntensity,this.aoMap=e.aoMap,this.aoMapIntensity=e.aoMapIntensity,this.emissive.copy(e.emissive),this.emissiveMap=e.emissiveMap,this.emissiveIntensity=e.emissiveIntensity,this.bumpMap=e.bumpMap,this.bumpScale=e.bumpScale,this.normalMap=e.normalMap,this.normalMapType=e.normalMapType,this.normalScale.copy(e.normalScale),this.displacementMap=e.displacementMap,this.displacementScale=e.displacementScale,this.displacementBias=e.displacementBias,this.specularMap=e.specularMap,this.alphaMap=e.alphaMap,this.envMap=e.envMap,this.envMapRotation.copy(e.envMapRotation),this.combine=e.combine,this.reflectivity=e.reflectivity,this.envMapIntensity=e.envMapIntensity,this.refractionRatio=e.refractionRatio,this.wireframe=e.wireframe,this.wireframeLinewidth=e.wireframeLinewidth,this.wireframeLinecap=e.wireframeLinecap,this.wireframeLinejoin=e.wireframeLinejoin,this.flatShading=e.flatShading,this.fog=e.fog,this}},ic=class extends Pn{constructor(e){super(),this.isMeshDepthMaterial=!0,this.type="MeshDepthMaterial",this.depthPacking=pf,this.map=null,this.alphaMap=null,this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.wireframe=!1,this.wireframeLinewidth=1,this.setValues(e)}copy(e){return super.copy(e),this.depthPacking=e.depthPacking,this.map=e.map,this.alphaMap=e.alphaMap,this.displacementMap=e.displacementMap,this.displacementScale=e.displacementScale,this.displacementBias=e.displacementBias,this.wireframe=e.wireframe,this.wireframeLinewidth=e.wireframeLinewidth,this}},sc=class extends Pn{constructor(e){super(),this.isMeshDistanceMaterial=!0,this.type="MeshDistanceMaterial",this.map=null,this.alphaMap=null,this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.setValues(e)}copy(e){return super.copy(e),this.map=e.map,this.alphaMap=e.alphaMap,this.displacementMap=e.displacementMap,this.displacementScale=e.displacementScale,this.displacementBias=e.displacementBias,this}};function is(i,e){return!i||i.constructor===e?i:typeof e.BYTES_PER_ELEMENT=="number"?new e(i):Array.prototype.slice.call(i)}function Uo(i){return i!==void 0&&i.inTangents!==void 0&&i.outTangents!==void 0}function ug(i){function e(s,r){return i[s]-i[r]}let t=i.length,n=new Array(t);for(let s=0;s!==t;++s)n[s]=s;return n.sort(e),n}function Ld(i,e,t){let n=i.length,s=new i.constructor(n);for(let r=0,a=0;a!==n;++r){let o=t[r]*e;for(let l=0;l!==e;++l)s[a++]=i[o+l]}return s}function dg(i,e,t,n){let s=1,r=i[0];for(;r!==void 0&&r[n]===void 0;)r=i[s++];if(r===void 0)return;let a=r[n];if(a!==void 0)if(Array.isArray(a))do a=r[n],a!==void 0&&(e.push(r.time),t.push(...a)),r=i[s++];while(r!==void 0);else if(a.toArray!==void 0)do a=r[n],a!==void 0&&(e.push(r.time),a.toArray(t,t.length)),r=i[s++];while(r!==void 0);else do a=r[n],a!==void 0&&(e.push(r.time),t.push(a)),r=i[s++];while(r!==void 0)}var xi=class{constructor(e,t,n,s){this.parameterPositions=e,this._cachedIndex=0,this.resultBuffer=s!==void 0?s:new t.constructor(n),this.sampleValues=t,this.valueSize=n,this.settings=null,this.DefaultSettings_={}}evaluate(e){let t=this.parameterPositions,n=this._cachedIndex,s=t[n],r=t[n-1];n:{e:{let a;t:{i:if(!(e<s)){for(let o=n+2;;){if(s===void 0){if(e<r)break i;return n=t.length,this._cachedIndex=n,this.copySampleValue_(n-1)}if(n===o)break;if(r=s,s=t[++n],e<s)break e}a=t.length;break t}if(!(e>=r)){let o=t[1];e<o&&(n=2,r=o);for(let l=n-2;;){if(r===void 0)return this._cachedIndex=0,this.copySampleValue_(0);if(n===l)break;if(s=r,r=t[--n-1],e>=r)break e}a=n,n=0;break t}break n}for(;n<a;){let o=n+a>>>1;e<t[o]?a=o:n=o+1}if(s=t[n],r=t[n-1],r===void 0)return this._cachedIndex=0,this.copySampleValue_(0);if(s===void 0)return n=t.length,this._cachedIndex=n,this.copySampleValue_(n-1)}this._cachedIndex=n,this.intervalChanged_(n,r,s)}return this.interpolate_(n,r,e,s)}getSettings_(){return this.settings||this.DefaultSettings_}copySampleValue_(e){let t=this.resultBuffer,n=this.sampleValues,s=this.valueSize,r=e*s;for(let a=0;a!==s;++a)t[a]=n[r+a];return t}interpolate_(){throw new Error("THREE.Interpolant: Call to abstract method.")}intervalChanged_(){}},rc=class extends xi{constructor(e,t,n,s){super(e,t,n,s),this._weightPrev=-0,this._offsetPrev=-0,this._weightNext=-0,this._offsetNext=-0,this.DefaultSettings_={endingStart:ih,endingEnd:ih}}intervalChanged_(e,t,n){let s=this.parameterPositions,r=e-2,a=e+1,o=s[r],l=s[a];if(o===void 0)switch(this.getSettings_().endingStart){case sh:r=e,o=2*t-n;break;case rh:r=s.length-2,o=t+s[r]-s[r+1];break;default:r=e,o=n}if(l===void 0)switch(this.getSettings_().endingEnd){case sh:a=e,l=2*n-t;break;case rh:a=1,l=n+s[1]-s[0];break;default:a=e-1,l=t}let c=(n-t)*.5,h=this.valueSize;this._weightPrev=c/(t-o),this._weightNext=c/(l-n),this._offsetPrev=r*h,this._offsetNext=a*h}interpolate_(e,t,n,s){let r=this.resultBuffer,a=this.sampleValues,o=this.valueSize,l=e*o,c=l-o,h=this._offsetPrev,u=this._offsetNext,d=this._weightPrev,f=this._weightNext,m=(n-t)/(s-t),b=m*m,g=b*m,p=-d*g+2*d*b-d*m,v=(1+d)*g+(-1.5-2*d)*b+(-.5+d)*m+1,S=(-1-f)*g+(1.5+f)*b+.5*m,x=f*g-f*b;for(let M=0;M!==o;++M)r[M]=p*a[h+M]+v*a[c+M]+S*a[l+M]+x*a[u+M];return r}},ac=class extends xi{constructor(e,t,n,s){super(e,t,n,s)}interpolate_(e,t,n,s){let r=this.resultBuffer,a=this.sampleValues,o=this.valueSize,l=e*o,c=l-o,h=(n-t)/(s-t),u=1-h;for(let d=0;d!==o;++d)r[d]=a[c+d]*u+a[l+d]*h;return r}},oc=class extends xi{constructor(e,t,n,s){super(e,t,n,s)}interpolate_(e){return this.copySampleValue_(e-1)}},cc=class extends xi{interpolate_(e,t,n,s){let r=this.resultBuffer,a=this.sampleValues,o=this.valueSize,l=e*o,c=l-o,h=this.inTangents,u=this.outTangents;if(!h||!u){let m=(n-t)/(s-t),b=1-m;for(let g=0;g!==o;++g)r[g]=a[c+g]*b+a[l+g]*m;return r}let d=o*2,f=e-1;for(let m=0;m!==o;++m){let b=a[c+m],g=a[l+m],p=f*d+m*2,v=u[p],S=u[p+1],x=e*d+m*2,M=h[x],w=h[x+1],R=pg(n,t,v,M,s);r[m]=Lf(R,b,S,w,g)}return r}};function Lf(i,e,t,n,s){let r=1-i;return r*r*r*e+3*r*r*i*t+3*r*i*i*n+i*i*i*s}function fg(i,e,t,n,s){let r=1-i;return 3*r*r*(t-e)+6*r*i*(n-t)+3*i*i*(s-n)}function pg(i,e,t,n,s){let r=(i-e)/(s-e);for(let a=0;a<8;a++){let o=Lf(r,e,t,n,s)-i;if(Math.abs(o)<1e-10)break;let l=fg(r,e,t,n,s);if(Math.abs(l)<1e-10)break;r=Math.max(0,Math.min(1,r-o/l))}return r}var Nn=class{constructor(e,t,n,s){if(e===void 0)throw new Error("THREE.KeyframeTrack: track name is undefined");if(t===void 0||t.length===0)throw new Error("THREE.KeyframeTrack: no keyframes in track named "+e);this.name=e,this.times=is(t,this.TimeBufferType),this.values=is(n,this.ValueBufferType),this.setInterpolation(s||this.DefaultInterpolation)}static toJSON(e){let t=e.constructor,n;if(t.toJSON!==this.toJSON)n=t.toJSON(e);else{n={name:e.name,times:is(e.times,Array),values:is(e.values,Array)};let s=e.getInterpolation();s!==e.DefaultInterpolation&&(n.interpolation=s),Uo(e.settings)&&(n.settings={inTangents:is(e.settings.inTangents,Array),outTangents:is(e.settings.outTangents,Array)})}return n.type=e.ValueTypeName,n}InterpolantFactoryMethodDiscrete(e){return new oc(this.times,this.values,this.getValueSize(),e)}InterpolantFactoryMethodLinear(e){return new ac(this.times,this.values,this.getValueSize(),e)}InterpolantFactoryMethodSmooth(e){return new rc(this.times,this.values,this.getValueSize(),e)}InterpolantFactoryMethodBezier(e){let t=new cc(this.times,this.values,this.getValueSize(),e);return this.settings&&(t.inTangents=this.settings.inTangents,t.outTangents=this.settings.outTangents),t}setInterpolation(e){let t;switch(e){case Ms:t=this.InterpolantFactoryMethodDiscrete;break;case Ss:t=this.InterpolantFactoryMethodLinear;break;case No:t=this.InterpolantFactoryMethodSmooth;break;case nh:t=this.InterpolantFactoryMethodBezier;break}if(t===void 0){let n="unsupported interpolation for "+this.ValueTypeName+" keyframe track named "+this.name;if(this.createInterpolant===void 0)if(e!==this.DefaultInterpolation)this.setInterpolation(this.DefaultInterpolation);else throw new Error(n);return st("KeyframeTrack:",n),this}return this.createInterpolant=t,this}getInterpolation(){switch(this.createInterpolant){case this.InterpolantFactoryMethodDiscrete:return Ms;case this.InterpolantFactoryMethodLinear:return Ss;case this.InterpolantFactoryMethodSmooth:return No;case this.InterpolantFactoryMethodBezier:return nh}}getValueSize(){return this.values.length/this.times.length}shift(e){if(e!==0){let t=this.times;for(let n=0,s=t.length;n!==s;++n)t[n]+=e}return this}scale(e){if(e!==1){let t=this.times;for(let n=0,s=t.length;n!==s;++n)t[n]*=e;Uo(this.settings)&&(Nd(this.settings.inTangents,e),Nd(this.settings.outTangents,e))}return this}trim(e,t){let n=this.times,s=n.length,r=0,a=s-1;for(;r!==s&&n[r]<e;)++r;for(;a!==-1&&n[a]>t;)--a;if(++a,r!==0||a!==s){r>=a&&(a=Math.max(a,1),r=a-1);let o=this.getValueSize();this.times=n.slice(r,a),this.values=this.values.slice(r*o,a*o)}return this}validate(){let e=!0,t=this.getValueSize();t-Math.floor(t)!==0&&(ut("KeyframeTrack: Invalid value size in track.",this),e=!1);let n=this.times,s=this.values,r=n.length;r===0&&(ut("KeyframeTrack: Track is empty.",this),e=!1);let a=null;for(let o=0;o!==r;o++){let l=n[o];if(typeof l=="number"&&isNaN(l)){ut("KeyframeTrack: Time is not a valid number.",this,o,l),e=!1;break}if(a!==null&&a>l){ut("KeyframeTrack: Out of order keys.",this,o,l,a),e=!1;break}a=l}if(s!==void 0&&$p(s))for(let o=0,l=s.length;o!==l;++o){let c=s[o];if(isNaN(c)){ut("KeyframeTrack: Value is not a valid number.",this,o,c),e=!1;break}}return e}optimize(){let e=this.times.slice(),t=this.values.slice(),n=this.getValueSize(),s=this.getInterpolation()===No,r=e.length-1,a=1;for(let o=1;o<r;++o){let l=!1,c=e[o],h=e[o+1];if(c!==h&&(o!==1||c!==e[0]))if(s)l=!0;else{let u=o*n,d=u-n,f=u+n;for(let m=0;m!==n;++m){let b=t[u+m];if(b!==t[d+m]||b!==t[f+m]){l=!0;break}}}if(l){if(o!==a){e[a]=e[o];let u=o*n,d=a*n;for(let f=0;f!==n;++f)t[d+f]=t[u+f]}++a}}if(r>0){e[a]=e[r];for(let o=r*n,l=a*n,c=0;c!==n;++c)t[l+c]=t[o+c];++a}return a!==e.length?(this.times=e.slice(0,a),this.values=t.slice(0,a*n)):(this.times=e,this.values=t),this}clone(){let e=this.times.slice(),t=this.values.slice(),n=this.constructor,s=new n(this.name,e,t);return s.createInterpolant=this.createInterpolant,Uo(this.settings)&&(s.settings={inTangents:this.settings.inTangents.slice(),outTangents:this.settings.outTangents.slice()}),s}};function Nd(i,e){for(let t=0,n=i.length;t!==n;t+=2)i[t]*=e}Nn.prototype.ValueTypeName="";Nn.prototype.TimeBufferType=Float32Array;Nn.prototype.ValueBufferType=Float32Array;Nn.prototype.DefaultInterpolation=Ss;var zi=class extends Nn{constructor(e,t,n){super(e,t,n)}};zi.prototype.ValueTypeName="bool";zi.prototype.ValueBufferType=Array;zi.prototype.DefaultInterpolation=Ms;zi.prototype.InterpolantFactoryMethodLinear=void 0;zi.prototype.InterpolantFactoryMethodSmooth=void 0;var Aa=class extends Nn{constructor(e,t,n,s){super(e,t,n,s)}};Aa.prototype.ValueTypeName="color";var Gi=class extends Nn{constructor(e,t,n,s){super(e,t,n,s)}};Gi.prototype.ValueTypeName="number";var lc=class extends xi{constructor(e,t,n,s){super(e,t,n,s)}interpolate_(e,t,n,s){let r=this.resultBuffer,a=this.sampleValues,o=this.valueSize,l=(n-t)/(s-t),c=e*o;for(let h=c+o;c!==h;c+=4)ln.slerpFlat(r,0,a,c-o,a,c,l);return r}},Vi=class extends Nn{constructor(e,t,n,s){super(e,t,n,s)}InterpolantFactoryMethodLinear(e){return new lc(this.times,this.values,this.getValueSize(),e)}};Vi.prototype.ValueTypeName="quaternion";Vi.prototype.InterpolantFactoryMethodSmooth=void 0;var Hi=class extends Nn{constructor(e,t,n){super(e,t,n)}};Hi.prototype.ValueTypeName="string";Hi.prototype.ValueBufferType=Array;Hi.prototype.DefaultInterpolation=Ms;Hi.prototype.InterpolantFactoryMethodLinear=void 0;Hi.prototype.InterpolantFactoryMethodSmooth=void 0;var rs=class extends Nn{constructor(e,t,n,s){super(e,t,n,s)}};rs.prototype.ValueTypeName="vector";var Ra=class{constructor(e="",t=-1,n=[],s=ff){this.name=e,this.tracks=n,this.duration=t,this.blendMode=s,this.uuid=Yn(),this.userData={},this.duration<0&&this.resetDuration()}static parse(e){let t=[],n=e.tracks,s=1/(e.fps||1);for(let a=0,o=n.length;a!==o;++a)t.push(gg(n[a]).scale(s));let r=new this(e.name,e.duration,t,e.blendMode);return r.uuid=e.uuid,r.userData=JSON.parse(e.userData||"{}"),r}static toJSON(e){let t=[],n=e.tracks,s={name:e.name,duration:e.duration,tracks:t,uuid:e.uuid,blendMode:e.blendMode,userData:JSON.stringify(e.userData)};for(let r=0,a=n.length;r!==a;++r)t.push(Nn.toJSON(n[r]));return s}static CreateFromMorphTargetSequence(e,t,n,s){let r=t.length,a=[];for(let o=0;o<r;o++){let l=[],c=[];l.push((o+r-1)%r,o,(o+1)%r),c.push(0,1,0);let h=ug(l);l=Ld(l,1,h),c=Ld(c,1,h),!s&&l[0]===0&&(l.push(r),c.push(c[0])),a.push(new Gi(".morphTargetInfluences["+t[o].name+"]",l,c).scale(1/n))}return new this(e,-1,a)}static findByName(e,t){let n=e;if(!Array.isArray(e)){let s=e;n=s.geometry&&s.geometry.animations||s.animations}for(let s=0;s<n.length;s++)if(n[s].name===t)return n[s];return null}static CreateClipsFromMorphTargetSequences(e,t,n){let s={},r=/^([\w-]*?)([\d]+)$/;for(let o=0,l=e.length;o<l;o++){let c=e[o],h=c.name.match(r);if(h&&h.length>1){let u=h[1],d=s[u];d||(s[u]=d=[]),d.push(c)}}let a=[];for(let o in s)a.push(this.CreateFromMorphTargetSequence(o,s[o],t,n));return a}resetDuration(){let e=this.tracks,t=0;for(let n=0,s=e.length;n!==s;++n){let r=this.tracks[n];t=Math.max(t,r.times[r.times.length-1])}return this.duration=t,this}trim(){for(let e=0;e<this.tracks.length;e++)this.tracks[e].trim(0,this.duration);return this}validate(){let e=!0;for(let t=0;t<this.tracks.length;t++)e=e&&this.tracks[t].validate();return e}optimize(){for(let e=0;e<this.tracks.length;e++)this.tracks[e].optimize();return this}clone(){let e=[];for(let n=0;n<this.tracks.length;n++)e.push(this.tracks[n].clone());let t=new this.constructor(this.name,this.duration,e,this.blendMode);return t.userData=JSON.parse(JSON.stringify(this.userData)),t}toJSON(){return this.constructor.toJSON(this)}};function mg(i){switch(i.toLowerCase()){case"scalar":case"double":case"float":case"number":case"integer":return Gi;case"vector":case"vector2":case"vector3":case"vector4":return rs;case"color":return Aa;case"quaternion":return Vi;case"bool":case"boolean":return zi;case"string":return Hi}throw new Error("THREE.KeyframeTrack: Unsupported typeName: "+i)}function gg(i){if(i.type===void 0)throw new Error("THREE.KeyframeTrack: track type undefined, can not parse");let e=mg(i.type);if(i.times===void 0){let n=[],s=[];dg(i.keys,n,s,"value"),i.times=n,i.values=s}let t;return e.parse!==void 0?t=e.parse(i):t=new e(i.name,i.times,i.values,i.interpolation),Uo(i.settings)&&(t.settings={inTangents:is(i.settings.inTangents,Float32Array),outTangents:is(i.settings.outTangents,Float32Array)}),t}var pi={enabled:!1,files:{},add:function(i,e){this.enabled!==!1&&(Fd(i)||(this.files[i]=e))},get:function(i){if(this.enabled!==!1&&!Fd(i))return this.files[i]},remove:function(i){delete this.files[i]},clear:function(){this.files={}}};function Fd(i){try{let e=i.slice(i.indexOf(":")+1);return new URL(e).protocol==="blob:"}catch{return!1}}var wr=class{constructor(e,t,n){let s=this,r=!1,a=0,o=0,l,c=[];this.onStart=void 0,this.onLoad=e,this.onProgress=t,this.onError=n,this._abortController=null,this.itemStart=function(h){o++,r===!1&&s.onStart!==void 0&&s.onStart(h,a,o),r=!0},this.itemEnd=function(h){a++,s.onProgress!==void 0&&s.onProgress(h,a,o),a===o&&(r=!1,s.onLoad!==void 0&&s.onLoad())},this.itemError=function(h){s.onError!==void 0&&s.onError(h)},this.resolveURL=function(h){return h=h.normalize("NFC"),l?l(h):h},this.setURLModifier=function(h){return l=h,this},this.addHandler=function(h,u){return c.push(h,u),this},this.removeHandler=function(h){let u=c.indexOf(h);return u!==-1&&c.splice(u,2),this},this.getHandler=function(h){for(let u=0,d=c.length;u<d;u+=2){let f=c[u],m=c[u+1];if(f.global&&(f.lastIndex=0),f.test(h))return m}return null},this.abort=function(){return this.abortController.abort(),this._abortController=null,this}}get abortController(){return this._abortController||(this._abortController=new AbortController),this._abortController}},Nf=new wr,vi=class{constructor(e){this.manager=e!==void 0?e:Nf,this.crossOrigin="anonymous",this.withCredentials=!1,this.path="",this.resourcePath="",this.requestHeader={},typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("observe",{detail:this}))}load(){}loadAsync(e,t){let n=this;return new Promise(function(s,r){n.load(e,s,t,r)})}parse(){}setCrossOrigin(e){return this.crossOrigin=e,this}setWithCredentials(e){return this.withCredentials=e,this}setPath(e){return this.path=e,this}setResourcePath(e){return this.resourcePath=e,this}setRequestHeader(e){return this.requestHeader=e,this}abort(){return this}};vi.DEFAULT_MATERIAL_NAME="__DEFAULT";var Li={},uh=class extends Error{constructor(e,t){super(e),this.response=t}},Tr=class extends vi{constructor(e){super(e),this.mimeType="",this.responseType="",this._abortController=new AbortController}load(e,t,n,s){e===void 0&&(e=""),this.path!==void 0&&(e=this.path+e),e=this.manager.resolveURL(e);let r=pi.get(`file:${e}`);if(r!==void 0){this.manager.itemStart(e),setTimeout(()=>{t&&t(r),this.manager.itemEnd(e)},0);return}if(Li[e]!==void 0){Li[e].push({onLoad:t,onProgress:n,onError:s});return}Li[e]=[],Li[e].push({onLoad:t,onProgress:n,onError:s});let a=new Request(e,{headers:new Headers(this.requestHeader),credentials:this.withCredentials?"include":"same-origin",signal:typeof AbortSignal.any=="function"?AbortSignal.any([this._abortController.signal,this.manager.abortController.signal]):this._abortController.signal}),o=this.mimeType,l=this.responseType;fetch(a).then(c=>{if(c.status===200||c.status===0){if(c.status===0&&st("FileLoader: HTTP Status 0 received."),typeof ReadableStream>"u"||c.body===void 0||c.body.getReader===void 0)return c;let h=Li[e],u=c.body.getReader(),d=c.headers.get("X-File-Size")||c.headers.get("Content-Length"),f=d?parseInt(d):0,m=f!==0,b=0,g=new ReadableStream({start(p){v();function v(){u.read().then(({done:S,value:x})=>{if(S)p.close();else{b+=x.byteLength;let M=new ProgressEvent("progress",{lengthComputable:m,loaded:b,total:f});for(let w=0,R=h.length;w<R;w++){let y=h[w];y.onProgress&&y.onProgress(M)}p.enqueue(x),v()}},S=>{p.error(S)})}}});return new Response(g)}else throw new uh(`fetch for "${c.url}" responded with ${c.status}: ${c.statusText}`,c)}).then(c=>{switch(l){case"arraybuffer":return c.arrayBuffer();case"blob":return c.blob();case"document":return c.text().then(h=>new DOMParser().parseFromString(h,o));case"json":return c.json();default:if(o==="")return c.text();{let u=/charset="?([^;"\s]*)"?/i.exec(o),d=u&&u[1]?u[1].toLowerCase():void 0,f=new TextDecoder(d);return c.arrayBuffer().then(m=>f.decode(m))}}}).then(c=>{pi.add(`file:${e}`,c);let h=Li[e];delete Li[e];for(let u=0,d=h.length;u<d;u++){let f=h[u];f.onLoad&&f.onLoad(c)}}).catch(c=>{let h=Li[e];if(h===void 0)throw this.manager.itemError(e),c;delete Li[e];for(let u=0,d=h.length;u<d;u++){let f=h[u];f.onError&&f.onError(c)}this.manager.itemError(e)}).finally(()=>{this.manager.itemEnd(e)}),this.manager.itemStart(e)}setResponseType(e){return this.responseType=e,this}setMimeType(e){return this.mimeType=e,this}abort(){return this._abortController.abort(),this._abortController=new AbortController,this}};var nr=new WeakMap,hc=class extends vi{constructor(e){super(e)}load(e,t,n,s){this.path!==void 0&&(e=this.path+e),e=this.manager.resolveURL(e);let r=this,a=pi.get(`image:${e}`);if(a!==void 0){if(a.complete===!0)r.manager.itemStart(e),setTimeout(function(){t&&t(a),r.manager.itemEnd(e)},0);else{let u=nr.get(a);u===void 0&&(u=[],nr.set(a,u)),u.push({onLoad:t,onError:s})}return a}let o=hr("img");function l(){h(),t&&t(this);let u=nr.get(this)||[];for(let d=0;d<u.length;d++){let f=u[d];f.onLoad&&f.onLoad(this)}nr.delete(this),r.manager.itemEnd(e)}function c(u){h(),s&&s(u),pi.remove(`image:${e}`);let d=nr.get(this)||[];for(let f=0;f<d.length;f++){let m=d[f];m.onError&&m.onError(u)}nr.delete(this),r.manager.itemError(e),r.manager.itemEnd(e)}function h(){o.removeEventListener("load",l,!1),o.removeEventListener("error",c,!1)}return o.addEventListener("load",l,!1),o.addEventListener("error",c,!1),e.slice(0,5)!=="data:"&&this.crossOrigin!==void 0&&(o.crossOrigin=this.crossOrigin),pi.add(`image:${e}`,o),r.manager.itemStart(e),o.src=e,o}};var Ca=class extends vi{constructor(e){super(e)}load(e,t,n,s){let r=new rn,a=new hc(this.manager);return a.setCrossOrigin(this.crossOrigin),a.setPath(this.path),a.load(e,function(o){r.image=o,r.needsUpdate=!0,t!==void 0&&t(r)},n,s),r}},Is=class extends zt{constructor(e,t=1){super(),this.isLight=!0,this.type="Light",this.color=new rt(e),this.intensity=t}copy(e,t){return super.copy(e,t),this.color.copy(e.color),this.intensity=e.intensity,this}toJSON(e){let t=super.toJSON(e);return t.object.color=this.color.getHex(),t.object.intensity=this.intensity,t}},Pa=class extends Is{constructor(e,t,n){super(e,n),this.isHemisphereLight=!0,this.type="HemisphereLight",this.position.copy(zt.DEFAULT_UP),this.updateMatrix(),this.groundColor=new rt(t)}copy(e,t){return super.copy(e,t),this.groundColor.copy(e.groundColor),this}toJSON(e){let t=super.toJSON(e);return t.object.groundColor=this.groundColor.getHex(),t}},Ql=new gt,Ud=new z,Od=new z,Er=class{constructor(e){this.camera=e,this.intensity=1,this.bias=0,this.biasNode=null,this.normalBias=0,this.radius=1,this.blurSamples=8,this.mapSize=new Ee(512,512),this.mapType=Fn,this.map=null,this.mapPass=null,this.matrix=new gt,this.autoUpdate=!0,this.needsUpdate=!1,this._frustum=new br,this._frameExtents=new Ee(1,1),this._viewportCount=1,this._viewports=[new Lt(0,0,1,1)]}getViewportCount(){return this._viewportCount}getCamera(){return this.camera}getFrustum(){return this._frustum}updateMatrices(e){let t=this.camera;Ud.setFromMatrixPosition(e.matrixWorld),t.position.copy(Ud),Od.setFromMatrixPosition(e.target.matrixWorld),t.lookAt(Od),t.updateMatrixWorld(),this._updateMatrix(t,this.matrix,this._frustum)}_updateMatrix(e,t,n,s){Ql.multiplyMatrices(e.projectionMatrix,e.matrixWorldInverse),n.setFromProjectionMatrix(Ql,e.coordinateSystem,e.reversedDepth);let r=this._frameExtents,a=s?s.z/r.x:1,o=s?s.w/r.y:1,l=s?s.x/r.x:0,c=s?s.y/r.y:0;e.coordinateSystem===lr||e.reversedDepth?t.set(.5*a,0,0,.5*a+l,0,.5*o,0,.5*o+c,0,0,1,0,0,0,0,1):t.set(.5*a,0,0,.5*a+l,0,.5*o,0,.5*o+c,0,0,.5,.5,0,0,0,1),t.multiply(Ql)}getViewport(e){return this._viewports[e]}getFrameExtents(){return this._frameExtents}dispose(){this.map&&this.map.dispose(),this.mapPass&&this.mapPass.dispose()}copy(e){return this.camera=e.camera.clone(),this.intensity=e.intensity,this.bias=e.bias,this.radius=e.radius,this.autoUpdate=e.autoUpdate,this.needsUpdate=e.needsUpdate,this.normalBias=e.normalBias,this.blurSamples=e.blurSamples,this.mapSize.copy(e.mapSize),this.biasNode=e.biasNode,this}clone(){return new this.constructor().copy(this)}toJSON(){let e={};return e.intensity=this.intensity,e.bias=this.bias,e.normalBias=this.normalBias,e.radius=this.radius,e.blurSamples=this.blurSamples,e.mapSize=this.mapSize.toArray(),e.camera=this.camera.toJSON(!1).object,delete e.camera.matrix,e}},Do=new z,Lo=new ln,fi=new z,Ia=class extends zt{constructor(){super(),this.isCamera=!0,this.type="Camera",this.matrixWorldInverse=new gt,this.projectionMatrix=new gt,this.projectionMatrixInverse=new gt,this.coordinateSystem=ni,this._reversedDepth=!1}get reversedDepth(){return this._reversedDepth}copy(e,t){return super.copy(e,t),this.matrixWorldInverse.copy(e.matrixWorldInverse),this.projectionMatrix.copy(e.projectionMatrix),this.projectionMatrixInverse.copy(e.projectionMatrixInverse),this.coordinateSystem=e.coordinateSystem,this}getWorldDirection(e){return super.getWorldDirection(e).negate()}updateMatrixWorld(e){super.updateMatrixWorld(e),this.matrixWorld.decompose(Do,Lo,fi),fi.x===1&&fi.y===1&&fi.z===1?this.matrixWorldInverse.copy(this.matrixWorld).invert():this.matrixWorldInverse.compose(Do,Lo,fi.set(1,1,1)).invert()}updateWorldMatrix(e,t,n=!1){super.updateWorldMatrix(e,t,n),this.matrixWorld.decompose(Do,Lo,fi),fi.x===1&&fi.y===1&&fi.z===1?this.matrixWorldInverse.copy(this.matrixWorld).invert():this.matrixWorldInverse.compose(Do,Lo,fi.set(1,1,1)).invert()}clone(){return new this.constructor().copy(this)}},ns=new z,kd=new Ee,Bd=new Ee,sn=class extends Ia{constructor(e=50,t=1,n=.1,s=2e3){super(),this.isPerspectiveCamera=!0,this.type="PerspectiveCamera",this.fov=e,this.zoom=1,this.near=n,this.far=s,this.focus=10,this.aspect=t,this.view=null,this.filmGauge=35,this.filmOffset=0,this.updateProjectionMatrix()}copy(e,t){return super.copy(e,t),this.fov=e.fov,this.zoom=e.zoom,this.near=e.near,this.far=e.far,this.focus=e.focus,this.aspect=e.aspect,this.view=e.view===null?null:Object.assign({},e.view),this.filmGauge=e.filmGauge,this.filmOffset=e.filmOffset,this}setFocalLength(e){let t=.5*this.getFilmHeight()/e;this.fov=ws*2*Math.atan(t),this.updateProjectionMatrix()}getFocalLength(){let e=Math.tan(rr*.5*this.fov);return .5*this.getFilmHeight()/e}getEffectiveFOV(){return ws*2*Math.atan(Math.tan(rr*.5*this.fov)/this.zoom)}getFilmWidth(){return this.filmGauge*Math.min(this.aspect,1)}getFilmHeight(){return this.filmGauge/Math.max(this.aspect,1)}getViewBounds(e,t,n){ns.set(-1,-1,.5).applyMatrix4(this.projectionMatrixInverse),t.set(ns.x,ns.y).multiplyScalar(-e/ns.z),ns.set(1,1,.5).applyMatrix4(this.projectionMatrixInverse),n.set(ns.x,ns.y).multiplyScalar(-e/ns.z)}getViewSize(e,t){return this.getViewBounds(e,kd,Bd),t.subVectors(Bd,kd)}setViewOffset(e,t,n,s,r,a){this.aspect=e/t,this.view===null&&(this.view={enabled:!0,fullWidth:1,fullHeight:1,offsetX:0,offsetY:0,width:1,height:1}),this.view.enabled=!0,this.view.fullWidth=e,this.view.fullHeight=t,this.view.offsetX=n,this.view.offsetY=s,this.view.width=r,this.view.height=a,this.updateProjectionMatrix()}clearViewOffset(){this.view!==null&&(this.view.enabled=!1),this.updateProjectionMatrix()}updateProjectionMatrix(){let e=this.near,t=e*Math.tan(rr*.5*this.fov)/this.zoom,n=2*t,s=this.aspect*n,r=-.5*s,a=this.view;if(this.view!==null&&this.view.enabled){let l=a.fullWidth,c=a.fullHeight;r+=a.offsetX*s/l,t-=a.offsetY*n/c,s*=a.width/l,n*=a.height/c}let o=this.filmOffset;o!==0&&(r+=e*o/this.getFilmWidth()),this.projectionMatrix.makePerspective(r,r+s,t,t-n,e,this.far,this.coordinateSystem,this.reversedDepth),this.projectionMatrixInverse.copy(this.projectionMatrix).invert()}toJSON(e){let t=super.toJSON(e);return t.object.fov=this.fov,t.object.zoom=this.zoom,t.object.near=this.near,t.object.far=this.far,t.object.focus=this.focus,t.object.aspect=this.aspect,this.view!==null&&(t.object.view=Object.assign({},this.view)),t.object.filmGauge=this.filmGauge,t.object.filmOffset=this.filmOffset,t}},dh=class extends Er{constructor(){super(new sn(50,1,.5,500)),this.isSpotLightShadow=!0,this.focus=1,this.aspect=1}updateMatrices(e){let t=this.camera,n=ws*2*e.angle*this.focus,s=this.mapSize.width/this.mapSize.height*this.aspect,r=e.distance||t.far;(n!==t.fov||s!==t.aspect||r!==t.far)&&(t.fov=n,t.aspect=s,t.far=r,t.updateProjectionMatrix()),super.updateMatrices(e)}copy(e){return super.copy(e),this.focus=e.focus,this.aspect=e.aspect,this}toJSON(){let e=super.toJSON();return e.focus=this.focus,e.aspect=this.aspect,e}},Da=class extends Is{constructor(e,t,n=0,s=Math.PI/3,r=0,a=2){super(e,t),this.isSpotLight=!0,this.type="SpotLight",this.position.copy(zt.DEFAULT_UP),this.updateMatrix(),this.target=new zt,this.distance=n,this.angle=s,this.penumbra=r,this.decay=a,this.map=null,this.shadow=new dh}get power(){return this.intensity*Math.PI}set power(e){this.intensity=e/Math.PI}dispose(){super.dispose(),this.shadow.dispose()}copy(e,t){return super.copy(e,t),this.distance=e.distance,this.angle=e.angle,this.penumbra=e.penumbra,this.decay=e.decay,this.target=e.target.clone(),this.map=e.map,this.shadow=e.shadow.clone(),this}toJSON(e){let t=super.toJSON(e);return t.object.distance=this.distance,t.object.angle=this.angle,t.object.decay=this.decay,t.object.penumbra=this.penumbra,t.object.target=this.target.uuid,this.map&&this.map.isTexture&&(t.object.map=this.map.toJSON(e).uuid),t.object.shadow=this.shadow.toJSON(),t}},fh=class extends Er{constructor(){super(new sn(90,1,.5,500)),this.isPointLightShadow=!0}},Ds=class extends Is{constructor(e,t,n=0,s=2){super(e,t),this.isPointLight=!0,this.type="PointLight",this.distance=n,this.decay=s,this.shadow=new fh}get power(){return this.intensity*4*Math.PI}set power(e){this.intensity=e/(4*Math.PI)}dispose(){super.dispose(),this.shadow.dispose()}copy(e,t){return super.copy(e,t),this.distance=e.distance,this.decay=e.decay,this.shadow=e.shadow.clone(),this}toJSON(e){let t=super.toJSON(e);return t.object.distance=this.distance,t.object.decay=this.decay,t.object.shadow=this.shadow.toJSON(),t}},as=class extends Ia{constructor(e=-1,t=1,n=1,s=-1,r=.1,a=2e3){super(),this.isOrthographicCamera=!0,this.type="OrthographicCamera",this.zoom=1,this.view=null,this.left=e,this.right=t,this.top=n,this.bottom=s,this.near=r,this.far=a,this.updateProjectionMatrix()}copy(e,t){return super.copy(e,t),this.left=e.left,this.right=e.right,this.top=e.top,this.bottom=e.bottom,this.near=e.near,this.far=e.far,this.zoom=e.zoom,this.view=e.view===null?null:Object.assign({},e.view),this}setViewOffset(e,t,n,s,r,a){this.view===null&&(this.view={enabled:!0,fullWidth:1,fullHeight:1,offsetX:0,offsetY:0,width:1,height:1}),this.view.enabled=!0,this.view.fullWidth=e,this.view.fullHeight=t,this.view.offsetX=n,this.view.offsetY=s,this.view.width=r,this.view.height=a,this.updateProjectionMatrix()}clearViewOffset(){this.view!==null&&(this.view.enabled=!1),this.updateProjectionMatrix()}updateProjectionMatrix(){let e=(this.right-this.left)/(2*this.zoom),t=(this.top-this.bottom)/(2*this.zoom),n=(this.right+this.left)/2,s=(this.top+this.bottom)/2,r=n-e,a=n+e,o=s+t,l=s-t;if(this.view!==null&&this.view.enabled){let c=(this.right-this.left)/this.view.fullWidth/this.zoom,h=(this.top-this.bottom)/this.view.fullHeight/this.zoom;r+=c*this.view.offsetX,a=r+c*this.view.width,o-=h*this.view.offsetY,l=o-h*this.view.height}this.projectionMatrix.makeOrthographic(r,a,o,l,this.near,this.far,this.coordinateSystem,this.reversedDepth),this.projectionMatrixInverse.copy(this.projectionMatrix).invert()}toJSON(e){let t=super.toJSON(e);return t.object.zoom=this.zoom,t.object.left=this.left,t.object.right=this.right,t.object.top=this.top,t.object.bottom=this.bottom,t.object.near=this.near,t.object.far=this.far,this.view!==null&&(t.object.view=Object.assign({},this.view)),t}},ph=class extends Er{constructor(){super(new as(-5,5,5,-5,.5,500)),this.isDirectionalLightShadow=!0}},Ls=class extends Is{constructor(e,t){super(e,t),this.isDirectionalLight=!0,this.type="DirectionalLight",this.position.copy(zt.DEFAULT_UP),this.updateMatrix(),this.target=new zt,this.shadow=new ph}dispose(){super.dispose(),this.shadow.dispose()}copy(e){return super.copy(e),this.target=e.target.clone(),this.shadow=e.shadow.clone(),this}toJSON(e){let t=super.toJSON(e);return t.object.shadow=this.shadow.toJSON(),t.object.target=this.target.uuid,t}};var Wi=class{static extractUrlBase(e){let t=e.lastIndexOf("/");return t===-1?"./":e.slice(0,t+1)}static resolveURL(e,t){return typeof e!="string"||e===""?"":(/^https?:\/\//i.test(t)&&/^\//.test(e)&&(t=t.replace(/(^https?:\/\/[^\/]+).*/i,"$1")),/^(https?:)?\/\//i.test(e)||/^data:.*,.*$/i.test(e)||/^blob:.*$/i.test(e)?e:t+e)}};var eh=new WeakMap,La=class extends vi{constructor(e){super(e),this.isImageBitmapLoader=!0,typeof createImageBitmap>"u"&&st("ImageBitmapLoader: createImageBitmap() not supported."),typeof fetch>"u"&&st("ImageBitmapLoader: fetch() not supported."),this.options={premultiplyAlpha:"none"},this._abortController=new AbortController}setOptions(e){return this.options=e,this}load(e,t,n,s){e===void 0&&(e=""),this.path!==void 0&&(e=this.path+e),e=this.manager.resolveURL(e);let r=this,a=pi.get(`image-bitmap:${e}`);if(a!==void 0){if(r.manager.itemStart(e),a.then){a.then(c=>{eh.has(a)===!0?(s&&s(eh.get(a)),r.manager.itemError(e),r.manager.itemEnd(e)):(t&&t(c),r.manager.itemEnd(e))});return}setTimeout(function(){t&&t(a),r.manager.itemEnd(e)},0);return}let o={};o.credentials=this.crossOrigin==="anonymous"?"same-origin":"include",o.headers=this.requestHeader,o.signal=typeof AbortSignal.any=="function"?AbortSignal.any([this._abortController.signal,this.manager.abortController.signal]):this._abortController.signal;let l=fetch(e,o).then(function(c){return c.blob()}).then(function(c){return createImageBitmap(c,Object.assign({},r.options,{colorSpaceConversion:"none"}))}).then(function(c){return pi.add(`image-bitmap:${e}`,c),t&&t(c),r.manager.itemEnd(e),c}).catch(function(c){s&&s(c),eh.set(l,c),pi.remove(`image-bitmap:${e}`),r.manager.itemError(e),r.manager.itemEnd(e)});pi.add(`image-bitmap:${e}`,l),r.manager.itemStart(e)}abort(){return this._abortController.abort(),this._abortController=new AbortController,this}};var ir=-90,sr=1,uc=class extends zt{constructor(e,t,n){super(),this.type="CubeCamera",this.renderTarget=n,this.coordinateSystem=null,this.activeMipmapLevel=0;let s=new sn(ir,sr,e,t);s.layers=this.layers,this.add(s);let r=new sn(ir,sr,e,t);r.layers=this.layers,this.add(r);let a=new sn(ir,sr,e,t);a.layers=this.layers,this.add(a);let o=new sn(ir,sr,e,t);o.layers=this.layers,this.add(o);let l=new sn(ir,sr,e,t);l.layers=this.layers,this.add(l);let c=new sn(ir,sr,e,t);c.layers=this.layers,this.add(c)}updateCoordinateSystem(){let e=this.coordinateSystem,t=this.children.concat(),[n,s,r,a,o,l]=t;for(let c of t)this.remove(c);if(e===ni)n.up.set(0,1,0),n.lookAt(1,0,0),s.up.set(0,1,0),s.lookAt(-1,0,0),r.up.set(0,0,-1),r.lookAt(0,1,0),a.up.set(0,0,1),a.lookAt(0,-1,0),o.up.set(0,1,0),o.lookAt(0,0,1),l.up.set(0,1,0),l.lookAt(0,0,-1);else if(e===lr)n.up.set(0,-1,0),n.lookAt(-1,0,0),s.up.set(0,-1,0),s.lookAt(1,0,0),r.up.set(0,0,1),r.lookAt(0,1,0),a.up.set(0,0,-1),a.lookAt(0,-1,0),o.up.set(0,-1,0),o.lookAt(0,0,1),l.up.set(0,-1,0),l.lookAt(0,0,-1);else throw new Error("THREE.CubeCamera.updateCoordinateSystem(): Invalid coordinate system: "+e);for(let c of t)this.add(c),c.updateMatrixWorld()}update(e,t){this.parent===null&&this.updateMatrixWorld();let{renderTarget:n,activeMipmapLevel:s}=this;this.coordinateSystem!==e.coordinateSystem&&(this.coordinateSystem=e.coordinateSystem,this.updateCoordinateSystem());let[r,a,o,l,c,h]=this.children,u=e.getRenderTarget(),d=e.getActiveCubeFace(),f=e.getActiveMipmapLevel(),m=e.xr.enabled;e.xr.enabled=!1;let b=n.texture.generateMipmaps;n.texture.generateMipmaps=!1;let g=!1;e.isWebGLRenderer===!0?g=e.state.buffers.depth.getReversed():g=e.reversedDepthBuffer,e.setRenderTarget(n,0,s),g&&e.autoClear===!1&&e.clearDepth(),e.render(t,r),e.setRenderTarget(n,1,s),g&&e.autoClear===!1&&e.clearDepth(),e.render(t,a),e.setRenderTarget(n,2,s),g&&e.autoClear===!1&&e.clearDepth(),e.render(t,o),e.setRenderTarget(n,3,s),g&&e.autoClear===!1&&e.clearDepth(),e.render(t,l),e.setRenderTarget(n,4,s),g&&e.autoClear===!1&&e.clearDepth(),e.render(t,c),n.texture.generateMipmaps=b,e.setRenderTarget(n,5,s),g&&e.autoClear===!1&&e.clearDepth(),e.render(t,h),e.setRenderTarget(u,d,f),e.xr.enabled=m,n.texture.needsPMREMUpdate=!0}},dc=class extends sn{constructor(e=[]){super(),this.isArrayCamera=!0,this.isMultiViewCamera=!1,this.cameras=e}};var Hh="\\[\\]\\.:\\/",_g=new RegExp("["+Hh+"]","g"),Wh="[^"+Hh+"]",bg="[^"+Hh.replace("\\.","")+"]",xg=/((?:WC+[\/:])*)/.source.replace("WC",Wh),vg=/(WCOD+)?/.source.replace("WCOD",bg),yg=/(?:\.(WC+)(?:\[(.+)\])?)?/.source.replace("WC",Wh),Mg=/\.(WC+)(?:\[(.+)\])?/.source.replace("WC",Wh),Sg=new RegExp("^"+xg+vg+yg+Mg+"$"),wg=["material","materials","bones","map"],mh=class{constructor(e,t,n){let s=n||kt.parseTrackName(t);this._targetGroup=e,this._bindings=e.subscribe_(t,s)}getValue(e,t){this.bind();let n=this._targetGroup.nCachedObjects_,s=this._bindings[n];s!==void 0&&s.getValue(e,t)}setValue(e,t){let n=this._bindings;for(let s=this._targetGroup.nCachedObjects_,r=n.length;s!==r;++s)n[s].setValue(e,t)}bind(){let e=this._bindings;for(let t=this._targetGroup.nCachedObjects_,n=e.length;t!==n;++t)e[t].bind()}unbind(){let e=this._bindings;for(let t=this._targetGroup.nCachedObjects_,n=e.length;t!==n;++t)e[t].unbind()}},kt=class i{constructor(e,t,n){this.path=t,this.parsedPath=n||i.parseTrackName(t),this.node=i.findNode(e,this.parsedPath.nodeName),this.rootNode=e,this.getValue=this._getValue_unbound,this.setValue=this._setValue_unbound}static create(e,t,n){return e&&e.isAnimationObjectGroup?new i.Composite(e,t,n):new i(e,t,n)}static sanitizeNodeName(e){return e.replace(/\s/g,"_").replace(_g,"")}static parseTrackName(e){let t=Sg.exec(e);if(t===null)throw new Error("THREE.PropertyBinding: Cannot parse trackName: "+e);let n={nodeName:t[2],objectName:t[3],objectIndex:t[4],propertyName:t[5],propertyIndex:t[6]},s=n.nodeName&&n.nodeName.lastIndexOf(".");if(s!==void 0&&s!==-1){let r=n.nodeName.substring(s+1);wg.indexOf(r)!==-1&&(n.nodeName=n.nodeName.substring(0,s),n.objectName=r)}if(n.propertyName===null||n.propertyName.length===0)throw new Error("THREE.PropertyBinding: can not parse propertyName from trackName: "+e);return n}static findNode(e,t){if(t===void 0||t===""||t==="."||t===-1||t===e.name||t===e.uuid)return e;if(e.skeleton){let n=e.skeleton.getBoneByName(t);if(n!==void 0)return n}if(e.children){let n=function(r){for(let a=0;a<r.length;a++){let o=r[a];if(o.name===t||o.uuid===t)return o;let l=n(o.children);if(l)return l}return null},s=n(e.children);if(s)return s}return null}_getValue_unavailable(){}_setValue_unavailable(){}_getValue_direct(e,t){e[t]=this.targetObject[this.propertyName]}_getValue_array(e,t){let n=this.resolvedProperty;for(let s=0,r=n.length;s!==r;++s)e[t++]=n[s]}_getValue_arrayElement(e,t){e[t]=this.resolvedProperty[this.propertyIndex]}_getValue_toArray(e,t){this.resolvedProperty.toArray(e,t)}_setValue_direct(e,t){this.targetObject[this.propertyName]=e[t]}_setValue_direct_setNeedsUpdate(e,t){this.targetObject[this.propertyName]=e[t],this.targetObject.needsUpdate=!0}_setValue_direct_setMatrixWorldNeedsUpdate(e,t){this.targetObject[this.propertyName]=e[t],this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_array(e,t){let n=this.resolvedProperty;for(let s=0,r=n.length;s!==r;++s)n[s]=e[t++]}_setValue_array_setNeedsUpdate(e,t){let n=this.resolvedProperty;for(let s=0,r=n.length;s!==r;++s)n[s]=e[t++];this.targetObject.needsUpdate=!0}_setValue_array_setMatrixWorldNeedsUpdate(e,t){let n=this.resolvedProperty;for(let s=0,r=n.length;s!==r;++s)n[s]=e[t++];this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_arrayElement(e,t){this.resolvedProperty[this.propertyIndex]=e[t]}_setValue_arrayElement_setNeedsUpdate(e,t){this.resolvedProperty[this.propertyIndex]=e[t],this.targetObject.needsUpdate=!0}_setValue_arrayElement_setMatrixWorldNeedsUpdate(e,t){this.resolvedProperty[this.propertyIndex]=e[t],this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_fromArray(e,t){this.resolvedProperty.fromArray(e,t)}_setValue_fromArray_setNeedsUpdate(e,t){this.resolvedProperty.fromArray(e,t),this.targetObject.needsUpdate=!0}_setValue_fromArray_setMatrixWorldNeedsUpdate(e,t){this.resolvedProperty.fromArray(e,t),this.targetObject.matrixWorldNeedsUpdate=!0}_getValue_unbound(e,t){this.bind(),this.getValue(e,t)}_setValue_unbound(e,t){this.bind(),this.setValue(e,t)}bind(){let e=this.node,t=this.parsedPath,n=t.objectName,s=t.propertyName,r=t.propertyIndex;if(e||(e=i.findNode(this.rootNode,t.nodeName),this.node=e),this.getValue=this._getValue_unavailable,this.setValue=this._setValue_unavailable,!e){st("PropertyBinding: No target node found for track: "+this.path+".");return}if(n){let c=t.objectIndex;switch(n){case"materials":if(!e.material){ut("PropertyBinding: Can not bind to material as node does not have a material.",this);return}if(!e.material.materials){ut("PropertyBinding: Can not bind to material.materials as node.material does not have a materials array.",this);return}e=e.material.materials;break;case"bones":if(!e.skeleton){ut("PropertyBinding: Can not bind to bones as node does not have a skeleton.",this);return}e=e.skeleton.bones;for(let h=0;h<e.length;h++)if(e[h].name===c){c=h;break}break;case"map":if("map"in e){e=e.map;break}if(!e.material){ut("PropertyBinding: Can not bind to material as node does not have a material.",this);return}if(!e.material.map){ut("PropertyBinding: Can not bind to material.map as node.material does not have a map.",this);return}e=e.material.map;break;default:if(e[n]===void 0){ut("PropertyBinding: Can not bind to objectName of node undefined.",this);return}e=e[n]}if(c!==void 0){if(e[c]===void 0){ut("PropertyBinding: Trying to bind to objectIndex of objectName, but is undefined.",this,e);return}e=e[c]}}let a=e[s];if(a===void 0){let c=t.nodeName;ut("PropertyBinding: Trying to update property for track: "+c+"."+s+" but it wasn't found.",e);return}let o=this.Versioning.None;this.targetObject=e,e.isMaterial===!0?o=this.Versioning.NeedsUpdate:e.isObject3D===!0&&(o=this.Versioning.MatrixWorldNeedsUpdate);let l=this.BindingType.Direct;if(r!==void 0){if(s==="morphTargetInfluences"){if(!e.geometry){ut("PropertyBinding: Can not bind to morphTargetInfluences because node does not have a geometry.",this);return}if(!e.geometry.morphAttributes){ut("PropertyBinding: Can not bind to morphTargetInfluences because node does not have a geometry.morphAttributes.",this);return}e.morphTargetDictionary[r]!==void 0&&(r=e.morphTargetDictionary[r])}l=this.BindingType.ArrayElement,this.resolvedProperty=a,this.propertyIndex=r}else a.fromArray!==void 0&&a.toArray!==void 0?(l=this.BindingType.HasFromToArray,this.resolvedProperty=a):Array.isArray(a)?(l=this.BindingType.EntireArray,this.resolvedProperty=a):this.propertyName=s;this.getValue=this.GetterByBindingType[l],this.setValue=this.SetterByBindingTypeAndVersioning[l][o]}unbind(){this.node=null,this.getValue=this._getValue_unbound,this.setValue=this._setValue_unbound}};kt.Composite=mh;kt.prototype.BindingType={Direct:0,EntireArray:1,ArrayElement:2,HasFromToArray:3};kt.prototype.Versioning={None:0,NeedsUpdate:1,MatrixWorldNeedsUpdate:2};kt.prototype.GetterByBindingType=[kt.prototype._getValue_direct,kt.prototype._getValue_array,kt.prototype._getValue_arrayElement,kt.prototype._getValue_toArray];kt.prototype.SetterByBindingTypeAndVersioning=[[kt.prototype._setValue_direct,kt.prototype._setValue_direct_setNeedsUpdate,kt.prototype._setValue_direct_setMatrixWorldNeedsUpdate],[kt.prototype._setValue_array,kt.prototype._setValue_array_setNeedsUpdate,kt.prototype._setValue_array_setMatrixWorldNeedsUpdate],[kt.prototype._setValue_arrayElement,kt.prototype._setValue_arrayElement_setNeedsUpdate,kt.prototype._setValue_arrayElement_setMatrixWorldNeedsUpdate],[kt.prototype._setValue_fromArray,kt.prototype._setValue_fromArray_setNeedsUpdate,kt.prototype._setValue_fromArray_setMatrixWorldNeedsUpdate]];var $y=new Float32Array(1);var zd=new gt,Ar=class{constructor(e,t,n=0,s=1/0){this.ray=new bi(e,t),this.near=n,this.far=s,this.camera=null,this.layers=new fr,this.params={Mesh:{},Line:{threshold:1},LOD:{},Points:{threshold:1},Sprite:{}}}set(e,t){this.ray.set(e,t)}setFromCamera(e,t){t.isPerspectiveCamera?(this.ray.origin.setFromMatrixPosition(t.matrixWorld),this.ray.direction.set(e.x,e.y,.5).unproject(t).sub(this.ray.origin).normalize(),this.camera=t):t.isOrthographicCamera?(this.ray.origin.set(e.x,e.y,t.projectionMatrix.elements[14]).unproject(t),this.ray.direction.set(0,0,-1).transformDirection(t.matrixWorld),this.camera=t):ut("Raycaster: Unsupported camera type: "+t.type)}setFromXRController(e){return zd.identity().extractRotation(e.matrixWorld),this.ray.origin.setFromMatrixPosition(e.matrixWorld),this.ray.direction.set(0,0,-1).applyMatrix4(zd),this}intersectObject(e,t=!0,n=[]){return gh(e,this,n,t),n.sort(Gd),n}intersectObjects(e,t=!0,n=[]){for(let s=0,r=e.length;s<r;s++)gh(e[s],this,n,t);return n.sort(Gd),n}};function Gd(i,e){return i.distance-e.distance}function gh(i,e,t,n){let s=!0;if(i.layers.test(e.layers)&&i.raycast(e,t)===!1&&(s=!1),s===!0&&n===!0){let r=i.children;for(let a=0,o=r.length;a<o;a++)gh(r[a],e,t,!0)}}var Rr=class{constructor(e=1,t=0,n=0){this.radius=e,this.phi=t,this.theta=n}set(e,t,n){return this.radius=e,this.phi=t,this.theta=n,this}copy(e){return this.radius=e.radius,this.phi=e.phi,this.theta=e.theta,this}makeSafe(){return this.phi=_t(this.phi,1e-6,Math.PI-1e-6),this}setFromVector3(e){return this.setFromCartesianCoords(e.x,e.y,e.z)}setFromCartesianCoords(e,t,n){return this.radius=Math.sqrt(e*e+t*t+n*n),this.radius===0?(this.theta=0,this.phi=0):(this.theta=Math.atan2(e,n),this.phi=Math.acos(_t(t/this.radius,-1,1))),this}clone(){return new this.constructor().copy(this)}};var _h=class i{static{i.prototype.isMatrix2=!0}constructor(e,t,n,s){this.elements=[1,0,0,1],e!==void 0&&this.set(e,t,n,s)}identity(){return this.set(1,0,0,1),this}fromArray(e,t=0){for(let n=0;n<4;n++)this.elements[n]=e[n+t];return this}set(e,t,n,s){let r=this.elements;return r[0]=e,r[2]=t,r[1]=n,r[3]=s,this}};var Na=class extends Bi{constructor(e=10,t=10,n=4473924,s=8947848){n=new rt(n),s=new rt(s);let r=t/2,a=e/t,o=e/2,l=[],c=[];for(let d=0,f=0,m=-o;d<=t;d++,m+=a){l.push(-o,0,m,o,0,m),l.push(m,0,-o,m,0,o);let b=d===r?n:s;b.toArray(c,f),f+=3,b.toArray(c,f),f+=3,b.toArray(c,f),f+=3,b.toArray(c,f),f+=3}let h=new Vt;h.setAttribute("position",new Rt(l,3)),h.setAttribute("color",new Rt(c,3));let u=new ki({vertexColors:!0,toneMapped:!1});super(h,u),this.type="GridHelper"}dispose(){super.dispose(),this.geometry.dispose(),this.material.dispose()}};var Fa=class extends ii{constructor(e,t=null){super(),this.object=e,this.domElement=t,this.enabled=!0,this.state=-1,this.keys={},this.mouseButtons={LEFT:null,MIDDLE:null,RIGHT:null},this.touches={ONE:null,TWO:null}}connect(e){this.domElement!==null&&this.disconnect(),this.domElement=e}disconnect(){}dispose(){}update(){}};function jh(i,e,t,n){let s=Tg(n);switch(t){case Fh:return i*e;case vc:return i*e/s.components*s.byteLength;case yc:return i*e/s.components*s.byteLength;case ds:return i*e*2/s.components*s.byteLength;case Mc:return i*e*2/s.components*s.byteLength;case Uh:return i*e*3/s.components*s.byteLength;case Wn:return i*e*4/s.components*s.byteLength;case Sc:return i*e*4/s.components*s.byteLength;case ka:case Ba:return Math.floor((i+3)/4)*Math.floor((e+3)/4)*8;case za:case Ga:return Math.floor((i+3)/4)*Math.floor((e+3)/4)*16;case Tc:case Ac:return Math.max(i,16)*Math.max(e,8)/4;case wc:case Ec:return Math.max(i,8)*Math.max(e,8)/2;case Rc:case Cc:case Ic:case Dc:return Math.floor((i+3)/4)*Math.floor((e+3)/4)*8;case Pc:case Va:case Lc:return Math.floor((i+3)/4)*Math.floor((e+3)/4)*16;case Nc:return Math.floor((i+3)/4)*Math.floor((e+3)/4)*16;case Fc:return Math.floor((i+4)/5)*Math.floor((e+3)/4)*16;case Uc:return Math.floor((i+4)/5)*Math.floor((e+4)/5)*16;case Oc:return Math.floor((i+5)/6)*Math.floor((e+4)/5)*16;case kc:return Math.floor((i+5)/6)*Math.floor((e+5)/6)*16;case Bc:return Math.floor((i+7)/8)*Math.floor((e+4)/5)*16;case zc:return Math.floor((i+7)/8)*Math.floor((e+5)/6)*16;case Gc:return Math.floor((i+7)/8)*Math.floor((e+7)/8)*16;case Vc:return Math.floor((i+9)/10)*Math.floor((e+4)/5)*16;case Hc:return Math.floor((i+9)/10)*Math.floor((e+5)/6)*16;case Wc:return Math.floor((i+9)/10)*Math.floor((e+7)/8)*16;case jc:return Math.floor((i+9)/10)*Math.floor((e+9)/10)*16;case qc:return Math.floor((i+11)/12)*Math.floor((e+9)/10)*16;case Xc:return Math.floor((i+11)/12)*Math.floor((e+11)/12)*16;case Kc:case Yc:case Jc:return Math.ceil(i/4)*Math.ceil(e/4)*16;case Zc:case $c:return Math.ceil(i/4)*Math.ceil(e/4)*8;case Ha:case Qc:return Math.ceil(i/4)*Math.ceil(e/4)*16}throw new Error(`Unable to determine texture byte length for ${t} format.`)}function Tg(i){switch(i){case Fn:case Ih:return{byteLength:1,components:1};case Ir:case Dh:case ci:return{byteLength:2,components:1};case bc:case xc:return{byteLength:2,components:4};case oi:case _c:case Hn:return{byteLength:4,components:1};case Lh:case Nh:return{byteLength:4,components:3}}throw new Error(`THREE.TextureUtils: Unknown texture type ${i}.`)}typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("register",{detail:{revision:"186"}}));typeof window<"u"&&(window.__THREE__?st("WARNING: Multiple instances of Three.js being imported."):window.__THREE__="186");function np(){let i=null,e=!1,t=null,n=null;function s(r,a){n=i.requestAnimationFrame(s),t(r,a)}return{start:function(){e!==!0&&t!==null&&i!==null&&(n=i.requestAnimationFrame(s),e=!0)},stop:function(){i!==null&&i.cancelAnimationFrame(n),e=!1},setAnimationLoop:function(r){t=r},setContext:function(r){i=r}}}function Ag(i){let e=new WeakMap;function t(o,l){let c=o.array,h=o.usage,u=c.byteLength,d=i.createBuffer();i.bindBuffer(l,d),i.bufferData(l,c,h),o.onUploadCallback();let f;if(c instanceof Float32Array)f=i.FLOAT;else if(typeof Float16Array<"u"&&c instanceof Float16Array)f=i.HALF_FLOAT;else if(c instanceof Uint16Array)o.isFloat16BufferAttribute?f=i.HALF_FLOAT:f=i.UNSIGNED_SHORT;else if(c instanceof Int16Array)f=i.SHORT;else if(c instanceof Uint32Array)f=i.UNSIGNED_INT;else if(c instanceof Int32Array)f=i.INT;else if(c instanceof Int8Array)f=i.BYTE;else if(c instanceof Uint8Array)f=i.UNSIGNED_BYTE;else if(c instanceof Uint8ClampedArray)f=i.UNSIGNED_BYTE;else throw new Error("THREE.WebGLAttributes: Unsupported buffer data format: "+c);return{buffer:d,type:f,bytesPerElement:c.BYTES_PER_ELEMENT,version:o.version,size:u}}function n(o,l,c){let h=l.array,u=l.updateRanges;if(i.bindBuffer(c,o),u.length===0)i.bufferSubData(c,0,h);else{u.sort((f,m)=>f.start-m.start);let d=0;for(let f=1;f<u.length;f++){let m=u[d],b=u[f];b.start<=m.start+m.count+1?m.count=Math.max(m.count,b.start+b.count-m.start):(++d,u[d]=b)}u.length=d+1;for(let f=0,m=u.length;f<m;f++){let b=u[f];i.bufferSubData(c,b.start*h.BYTES_PER_ELEMENT,h,b.start,b.count)}l.clearUpdateRanges()}l.onUploadCallback()}function s(o){return o.isInterleavedBufferAttribute&&(o=o.data),e.get(o)}function r(o){o.isInterleavedBufferAttribute&&(o=o.data);let l=e.get(o);l&&(i.deleteBuffer(l.buffer),e.delete(o))}function a(o,l){if(o.isInterleavedBufferAttribute&&(o=o.data),o.isGLBufferAttribute){let h=e.get(o);(!h||h.version<o.version)&&e.set(o,{buffer:o.buffer,type:o.type,bytesPerElement:o.elementSize,version:o.version});return}let c=e.get(o);if(c===void 0)e.set(o,t(o,l));else if(c.version<o.version){if(c.size!==o.array.byteLength)throw new Error("THREE.WebGLAttributes: The size of the buffer attribute's array buffer does not match the original size. Resizing buffer attributes is not supported.");n(c.buffer,o,l),c.version=o.version}}return{get:s,remove:r,update:a}}var Rg=`#ifdef USE_ALPHAHASH
	if ( diffuseColor.a < getAlphaHashThreshold( vPosition ) ) discard;
#endif`,Cg=`#ifdef USE_ALPHAHASH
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
#endif`,Pg=`#ifdef USE_ALPHAMAP
	diffuseColor.a *= texture2D( alphaMap, vAlphaMapUv ).g;
#endif`,Ig=`#ifdef USE_ALPHAMAP
	uniform sampler2D alphaMap;
#endif`,Dg=`#ifdef USE_ALPHATEST
	#ifdef ALPHA_TO_COVERAGE
	diffuseColor.a = smoothstep( alphaTest, alphaTest + fwidth( diffuseColor.a ), diffuseColor.a );
	if ( diffuseColor.a == 0.0 ) discard;
	#else
	if ( diffuseColor.a < alphaTest ) discard;
	#endif
#endif`,Lg=`#ifdef USE_ALPHATEST
	uniform float alphaTest;
#endif`,Ng=`#ifdef USE_AOMAP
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
#endif`,Fg=`#ifdef USE_AOMAP
	uniform sampler2D aoMap;
	uniform float aoMapIntensity;
#endif`,Ug=`#ifdef USE_BATCHING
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
#endif`,Og=`#ifdef USE_BATCHING
	mat4 batchingMatrix = getBatchingMatrix( getIndirectIndex( gl_DrawID ) );
#endif`,kg=`vec3 transformed = vec3( position );
#ifdef USE_ALPHAHASH
	vPosition = vec3( position );
#endif`,Bg=`vec3 objectNormal = vec3( normal );
#ifdef USE_TANGENT
	vec3 objectTangent = vec3( tangent.xyz );
#endif`,zg=`float G_BlinnPhong_Implicit( ) {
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
} // validated`,Gg=`#ifdef USE_IRIDESCENCE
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
#endif`,Vg=`#ifdef USE_BUMPMAP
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
#endif`,Hg=`#if NUM_CLIPPING_PLANES > 0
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
#endif`,Wg=`#if NUM_CLIPPING_PLANES > 0
	varying vec3 vClipPosition;
	uniform vec4 clippingPlanes[ NUM_CLIPPING_PLANES ];
#endif`,jg=`#if NUM_CLIPPING_PLANES > 0
	varying vec3 vClipPosition;
#endif`,qg=`#if NUM_CLIPPING_PLANES > 0
	vClipPosition = - mvPosition.xyz;
#endif`,Xg=`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA )
	diffuseColor *= vColor;
#endif`,Kg=`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA )
	varying vec4 vColor;
#endif`,Yg=`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA ) || defined( USE_INSTANCING_COLOR ) || defined( USE_BATCHING_COLOR )
	varying vec4 vColor;
#endif`,Jg=`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA ) || defined( USE_INSTANCING_COLOR ) || defined( USE_BATCHING_COLOR )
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
#endif`,Zg=`#define PI 3.141592653589793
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
} // validated`,$g=`#ifdef ENVMAP_TYPE_CUBE_UV
	#define cubeUV_minMipLevel 4.0
	#define cubeUV_minTileSize 16.0
	float getFace( vec3 direction ) {
		vec3 absDirection = abs( direction );
		float face = - 1.0;
		if ( absDirection.x > absDirection.z ) {
			if ( absDirection.x > absDirection.y )
				face = direction.x > 0.0 ? 0.0 : 3.0;
			else
				face = direction.y > 0.0 ? 1.0 : 4.0;
		} else {
			if ( absDirection.z > absDirection.y )
				face = direction.z > 0.0 ? 2.0 : 5.0;
			else
				face = direction.y > 0.0 ? 1.0 : 4.0;
		}
		return face;
	}
	vec2 getUV( vec3 direction, float face ) {
		vec2 uv;
		if ( face == 0.0 ) {
			uv = vec2( direction.z, direction.y ) / abs( direction.x );
		} else if ( face == 1.0 ) {
			uv = vec2( - direction.x, - direction.z ) / abs( direction.y );
		} else if ( face == 2.0 ) {
			uv = vec2( - direction.x, direction.y ) / abs( direction.z );
		} else if ( face == 3.0 ) {
			uv = vec2( - direction.z, direction.y ) / abs( direction.x );
		} else if ( face == 4.0 ) {
			uv = vec2( - direction.x, direction.z ) / abs( direction.y );
		} else {
			uv = vec2( direction.x, direction.y ) / abs( direction.z );
		}
		return 0.5 * ( uv + 1.0 );
	}
	vec3 bilinearCubeUV( sampler2D envMap, vec3 direction, float mipInt ) {
		float face = getFace( direction );
		float filterInt = max( cubeUV_minMipLevel - mipInt, 0.0 );
		mipInt = max( mipInt, cubeUV_minMipLevel );
		float faceSize = exp2( mipInt );
		highp vec2 uv = getUV( direction, face ) * ( faceSize - 2.0 ) + 1.0;
		if ( face > 2.0 ) {
			uv.y += faceSize;
			face -= 3.0;
		}
		uv.x += face * faceSize;
		uv.x += filterInt * 3.0 * cubeUV_minTileSize;
		uv.y += 4.0 * ( exp2( CUBEUV_MAX_MIP ) - faceSize );
		uv.x *= CUBEUV_TEXEL_WIDTH;
		uv.y *= CUBEUV_TEXEL_HEIGHT;
		#ifdef texture2DGradEXT
			return texture2DGradEXT( envMap, uv, vec2( 0.0 ), vec2( 0.0 ) ).rgb;
		#else
			return texture2D( envMap, uv ).rgb;
		#endif
	}
	#define cubeUV_r0 1.0
	#define cubeUV_m0 - 2.0
	#define cubeUV_r1 0.8
	#define cubeUV_m1 - 1.0
	#define cubeUV_r4 0.4
	#define cubeUV_m4 2.0
	#define cubeUV_r5 0.305
	#define cubeUV_m5 3.0
	#define cubeUV_r6 0.21
	#define cubeUV_m6 4.0
	float roughnessToMip( float roughness ) {
		float mip = 0.0;
		if ( roughness >= cubeUV_r1 ) {
			mip = ( cubeUV_r0 - roughness ) * ( cubeUV_m1 - cubeUV_m0 ) / ( cubeUV_r0 - cubeUV_r1 ) + cubeUV_m0;
		} else if ( roughness >= cubeUV_r4 ) {
			mip = ( cubeUV_r1 - roughness ) * ( cubeUV_m4 - cubeUV_m1 ) / ( cubeUV_r1 - cubeUV_r4 ) + cubeUV_m1;
		} else if ( roughness >= cubeUV_r5 ) {
			mip = ( cubeUV_r4 - roughness ) * ( cubeUV_m5 - cubeUV_m4 ) / ( cubeUV_r4 - cubeUV_r5 ) + cubeUV_m4;
		} else if ( roughness >= cubeUV_r6 ) {
			mip = ( cubeUV_r5 - roughness ) * ( cubeUV_m6 - cubeUV_m5 ) / ( cubeUV_r5 - cubeUV_r6 ) + cubeUV_m5;
		} else {
			mip = - 2.0 * log2( 1.16 * roughness );		}
		return mip;
	}
	vec4 textureCubeUV( sampler2D envMap, vec3 sampleDir, float roughness ) {
		float mip = clamp( roughnessToMip( roughness ), cubeUV_m0, CUBEUV_MAX_MIP );
		float mipF = fract( mip );
		float mipInt = floor( mip );
		vec3 color0 = bilinearCubeUV( envMap, sampleDir, mipInt );
		if ( mipF == 0.0 ) {
			return vec4( color0, 1.0 );
		} else {
			vec3 color1 = bilinearCubeUV( envMap, sampleDir, mipInt + 1.0 );
			return vec4( mix( color0, color1, mipF ), 1.0 );
		}
	}
#endif`,Qg=`vec3 transformedNormal = objectNormal;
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
#endif`,e0=`#ifdef USE_DISPLACEMENTMAP
	uniform sampler2D displacementMap;
	uniform float displacementScale;
	uniform float displacementBias;
#endif`,t0=`#ifdef USE_DISPLACEMENTMAP
	transformed += normalize( objectNormal ) * ( texture2D( displacementMap, vDisplacementMapUv ).x * displacementScale + displacementBias );
#endif`,n0=`#ifdef USE_EMISSIVEMAP
	vec4 emissiveColor = texture2D( emissiveMap, vEmissiveMapUv );
	#ifdef DECODE_VIDEO_TEXTURE_EMISSIVE
		emissiveColor = sRGBTransferEOTF( emissiveColor );
	#endif
	totalEmissiveRadiance *= emissiveColor.rgb;
#endif`,i0=`#ifdef USE_EMISSIVEMAP
	uniform sampler2D emissiveMap;
#endif`,s0="gl_FragColor = linearToOutputTexel( gl_FragColor );",r0=`vec4 LinearTransferOETF( in vec4 value ) {
	return value;
}
vec4 sRGBTransferEOTF( in vec4 value ) {
	return vec4( mix( pow( value.rgb * 0.9478672986 + vec3( 0.0521327014 ), vec3( 2.4 ) ), value.rgb * 0.0773993808, vec3( lessThanEqual( value.rgb, vec3( 0.04045 ) ) ) ), value.a );
}
vec4 sRGBTransferOETF( in vec4 value ) {
	return vec4( mix( pow( value.rgb, vec3( 0.41666 ) ) * 1.055 - vec3( 0.055 ), value.rgb * 12.92, vec3( lessThanEqual( value.rgb, vec3( 0.0031308 ) ) ) ), value.a );
}`,a0=`#ifdef USE_ENVMAP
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
#endif`,o0=`#ifdef USE_ENVMAP
	uniform float envMapIntensity;
	uniform mat3 envMapRotation;
	#ifdef ENVMAP_TYPE_CUBE
		uniform samplerCube envMap;
	#else
		uniform sampler2D envMap;
	#endif
#endif`,c0=`#ifdef USE_ENVMAP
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
#endif`,l0=`#ifdef USE_ENVMAP
	#if defined( USE_BUMPMAP ) || defined( USE_NORMALMAP ) || defined( PHONG ) || defined( LAMBERT )
		#define ENV_WORLDPOS
	#endif
	#ifdef ENV_WORLDPOS
		
		varying vec3 vWorldPosition;
	#else
		varying vec3 vReflect;
		uniform float refractionRatio;
	#endif
#endif`,h0=`#ifdef USE_ENVMAP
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
#endif`,u0=`#ifdef USE_FOG
	vFogDepth = - mvPosition.z;
#endif`,d0=`#ifdef USE_FOG
	varying float vFogDepth;
#endif`,f0=`#ifdef USE_FOG
	#ifdef FOG_EXP2
		float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
	#else
		float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
	#endif
	gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );
#endif`,p0=`#ifdef USE_FOG
	uniform vec3 fogColor;
	varying float vFogDepth;
	#ifdef FOG_EXP2
		uniform float fogDensity;
	#else
		uniform float fogNear;
		uniform float fogFar;
	#endif
#endif`,m0=`#ifdef USE_GRADIENTMAP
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
}`,g0=`#ifdef USE_LIGHTMAP
	uniform sampler2D lightMap;
	uniform float lightMapIntensity;
#endif`,_0=`LambertMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.specularStrength = specularStrength;`,b0=`varying vec3 vViewPosition;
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
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Lambert`,x0=`uniform bool receiveShadow;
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
#include <lightprobes_pars_fragment>`,v0=`#ifdef USE_ENVMAP
	vec3 getIBLIrradiance( const in vec3 normal ) {
		#ifdef ENVMAP_TYPE_CUBE_UV
			vec3 worldNormal = transformNormalByInverseViewMatrix( normal, viewMatrix );
			vec4 envMapColor = textureCubeUV( envMap, envMapRotation * worldNormal, 1.0 );
			return PI * envMapColor.rgb * envMapIntensity;
		#else
			return vec3( 0.0 );
		#endif
	}
	vec3 getIBLRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness ) {
		#ifdef ENVMAP_TYPE_CUBE_UV
			vec3 reflectVec = reflect( - viewDir, normal );
			reflectVec = normalize( mix( reflectVec, normal, pow4( roughness ) ) );
			reflectVec = transformDirectionByInverseViewMatrix( reflectVec, viewMatrix );
			vec4 envMapColor = textureCubeUV( envMap, envMapRotation * reflectVec, roughness );
			return envMapColor.rgb * envMapIntensity;
		#else
			return vec3( 0.0 );
		#endif
	}
	#ifdef USE_RETROREFLECTION
		vec3 getIBLRetroRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness ) {
			#ifdef ENVMAP_TYPE_CUBE_UV
				vec3 retroVec = normalize( mix( viewDir, normal, pow4( roughness ) ) );
				retroVec = transformDirectionByInverseViewMatrix( retroVec, viewMatrix );
				vec4 envMapColor = textureCubeUV( envMap, envMapRotation * retroVec, roughness );
				return envMapColor.rgb * envMapIntensity;
			#else
				return vec3( 0.0 );
			#endif
		}
	#endif
	#ifdef USE_ANISOTROPY
		vec3 getIBLAnisotropyRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness, const in vec3 bitangent, const in float anisotropy ) {
			#ifdef ENVMAP_TYPE_CUBE_UV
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
				#ifdef ENVMAP_TYPE_CUBE_UV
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
#endif`,y0=`ToonMaterial material;
material.diffuseColor = diffuseColor.rgb;`,M0=`varying vec3 vViewPosition;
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
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Toon`,S0=`BlinnPhongMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.specularColor = specular;
material.specularShininess = shininess;
material.specularStrength = specularStrength;`,w0=`varying vec3 vViewPosition;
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
#define RE_IndirectDiffuse		RE_IndirectDiffuse_BlinnPhong`,T0=`PhysicalMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.diffuseContribution = diffuseColor.rgb * ( 1.0 - metalnessFactor );
material.metalness = metalnessFactor;
vec3 dxy = max( abs( dFdx( nonPerturbedNormal ) ), abs( dFdy( nonPerturbedNormal ) ) );
float geometryRoughness = max( max( dxy.x, dxy.y ), dxy.z );
material.roughness = max( roughnessFactor, 0.0525 );material.roughness += geometryRoughness;
material.roughness = min( material.roughness, 1.0 );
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
	material.clearcoat = saturate( material.clearcoat );	material.clearcoatRoughness = max( material.clearcoatRoughness, 0.0525 );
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
#endif`,E0=`uniform sampler2D dfgLUT;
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
		float roughness = material.clearcoatRoughness;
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
	float roughness = material.roughness;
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
		float V = V_GGX_SmithCorrelated_Anisotropic( material.alphaT, alpha, dotTV, dotBV, dotTL, dotBL, dotNV, dotNL );
		float D = D_GGX_Anisotropic( material.alphaT, alpha, dotNH, dotTH, dotBH );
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
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseContribution ) * ( 1.0 - F );
}
void RE_IndirectDiffuse_Physical( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
	vec3 singleScattering = vec3( 0.0 );
	vec3 multiScattering = vec3( 0.0 );
	#ifdef USE_IRIDESCENCE
		computeMultiscatteringIridescence( material.dfg, material.specularColor, material.specularF90, material.iridescence, material.iridescenceF0Dielectric, singleScattering, multiScattering );
	#else
		computeMultiscattering( material.dfg, material.specularColor, material.specularF90, singleScattering, multiScattering );
	#endif
	vec3 diffuse = irradiance * BRDF_Lambert( material.diffuseContribution ) * ( 1.0 - singleScattering - multiScattering );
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
	vec3 diffuse = material.diffuseContribution * ( 1.0 - totalScatteringDielectric );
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
}`,A0=`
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
	#ifdef USE_LIGHT_PROBES_GRID
		vec3 probeWorldPos = ( ( vec4( geometryPosition, 1.0 ) - viewMatrix[ 3 ] ) * viewMatrix ).xyz;
		vec3 probeWorldNormal = transformNormalByInverseViewMatrix( geometryNormal, viewMatrix );
		irradiance += getLightProbeGridIrradiance( probeWorldPos, probeWorldNormal );
	#endif
#endif
#if defined( RE_IndirectSpecular )
	vec3 radiance = vec3( 0.0 );
	vec3 clearcoatRadiance = vec3( 0.0 );
#endif`,R0=`#if defined( RE_IndirectDiffuse )
	#ifdef USE_LIGHTMAP
		vec4 lightMapTexel = texture2D( lightMap, vLightMapUv );
		vec3 lightMapIrradiance = lightMapTexel.rgb * lightMapIntensity;
		irradiance += lightMapIrradiance;
	#endif
	#if defined( USE_ENVMAP ) && defined( ENVMAP_TYPE_CUBE_UV )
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
#endif`,C0=`#if defined( RE_IndirectDiffuse )
	#if defined( LAMBERT ) || defined( PHONG )
		irradiance += iblIrradiance;
	#endif
	RE_IndirectDiffuse( irradiance, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif
#if defined( RE_IndirectSpecular )
	RE_IndirectSpecular( radiance, iblIrradiance, clearcoatRadiance, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif`,P0=`#ifdef USE_LIGHT_PROBES_GRID
uniform highp sampler3D probesSH;
uniform vec3 probesMin;
uniform vec3 probesMax;
uniform vec3 probesResolution;
vec3 getLightProbeGridIrradiance( vec3 worldPos, vec3 worldNormal ) {
	vec3 res = probesResolution;
	vec3 gridRange = probesMax - probesMin;
	vec3 resMinusOne = res - 1.0;
	vec3 probeSpacing = gridRange / resMinusOne;
	vec3 samplePos = worldPos + worldNormal * probeSpacing * 0.5;
	vec3 uvw = clamp( ( samplePos - probesMin ) / gridRange, 0.0, 1.0 );
	uvw = uvw * resMinusOne / res + 0.5 / res;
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
#endif`,I0=`#if defined( USE_LOGARITHMIC_DEPTH_BUFFER )
	gl_FragDepth = vIsPerspective == 0.0 ? gl_FragCoord.z : log2( vFragDepth ) * logDepthBufFC * 0.5;
#endif`,D0=`#if defined( USE_LOGARITHMIC_DEPTH_BUFFER )
	uniform float logDepthBufFC;
	varying float vFragDepth;
	varying float vIsPerspective;
#endif`,L0=`#ifdef USE_LOGARITHMIC_DEPTH_BUFFER
	varying float vFragDepth;
	varying float vIsPerspective;
#endif`,N0=`#ifdef USE_LOGARITHMIC_DEPTH_BUFFER
	vFragDepth = 1.0 + gl_Position.w;
	vIsPerspective = float( isPerspectiveMatrix( projectionMatrix ) );
#endif`,F0=`#ifdef USE_MAP
	vec4 sampledDiffuseColor = texture2D( map, vMapUv );
	#ifdef DECODE_VIDEO_TEXTURE
		sampledDiffuseColor = sRGBTransferEOTF( sampledDiffuseColor );
	#endif
	diffuseColor *= sampledDiffuseColor;
#endif`,U0=`#ifdef USE_MAP
	uniform sampler2D map;
#endif`,O0=`#if defined( USE_MAP ) || defined( USE_ALPHAMAP )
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
#endif`,k0=`#if defined( USE_POINTS_UV )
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
#endif`,B0=`float metalnessFactor = metalness;
#ifdef USE_METALNESSMAP
	vec4 texelMetalness = texture2D( metalnessMap, vMetalnessMapUv );
	metalnessFactor *= texelMetalness.b;
#endif`,z0=`#ifdef USE_METALNESSMAP
	uniform sampler2D metalnessMap;
#endif`,G0=`#ifdef USE_INSTANCING_MORPH
	float morphTargetInfluences[ MORPHTARGETS_COUNT ];
	float morphTargetBaseInfluence = texelFetch( morphTexture, ivec2( 0, gl_InstanceID ), 0 ).r;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		morphTargetInfluences[i] =  texelFetch( morphTexture, ivec2( i + 1, gl_InstanceID ), 0 ).r;
	}
#endif`,V0=`#if defined( USE_MORPHCOLORS )
	vColor *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		#if defined( USE_COLOR_ALPHA )
			if ( morphTargetInfluences[ i ] != 0.0 ) vColor += getMorph( gl_VertexID, i, 2 ) * morphTargetInfluences[ i ];
		#elif defined( USE_COLOR )
			if ( morphTargetInfluences[ i ] != 0.0 ) vColor += getMorph( gl_VertexID, i, 2 ).rgb * morphTargetInfluences[ i ];
		#endif
	}
#endif`,H0=`#ifdef USE_MORPHNORMALS
	objectNormal *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		if ( morphTargetInfluences[ i ] != 0.0 ) objectNormal += getMorph( gl_VertexID, i, 1 ).xyz * morphTargetInfluences[ i ];
	}
#endif`,W0=`#ifdef USE_MORPHTARGETS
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
#endif`,j0=`#ifdef USE_MORPHTARGETS
	transformed *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		if ( morphTargetInfluences[ i ] != 0.0 ) transformed += getMorph( gl_VertexID, i, 0 ).xyz * morphTargetInfluences[ i ];
	}
#endif`,q0=`float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;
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
vec3 nonPerturbedNormal = normal;`,X0=`#ifdef USE_NORMALMAP_OBJECTSPACE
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
#endif`,K0=`#ifndef FLAT_SHADED
	varying vec3 vNormal;
	#ifdef USE_TANGENT
		varying vec3 vTangent;
		varying vec3 vBitangent;
	#endif
#endif`,Y0=`#ifndef FLAT_SHADED
	varying vec3 vNormal;
	#ifdef USE_TANGENT
		varying vec3 vTangent;
		varying vec3 vBitangent;
	#endif
#endif`,J0=`#ifndef FLAT_SHADED
	vNormal = normalize( transformedNormal );
	#ifdef USE_TANGENT
		vTangent = normalize( transformedTangent );
		vBitangent = normalize( cross( vNormal, vTangent ) * tangent.w );
		#ifdef FLIP_SIDED
			vBitangent = - vBitangent;
		#endif
	#endif
#endif`,Z0=`#ifdef USE_NORMALMAP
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
#endif`,$0=`#ifdef USE_CLEARCOAT
	vec3 clearcoatNormal = nonPerturbedNormal;
#endif`,Q0=`#ifdef USE_CLEARCOAT_NORMALMAP
	vec3 clearcoatMapN = texture2D( clearcoatNormalMap, vClearcoatNormalMapUv ).xyz * 2.0 - 1.0;
	clearcoatMapN.xy *= clearcoatNormalScale;
	clearcoatNormal = normalize( tbn2 * clearcoatMapN );
#endif`,e_=`#ifdef USE_CLEARCOATMAP
	uniform sampler2D clearcoatMap;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	uniform sampler2D clearcoatNormalMap;
	uniform vec2 clearcoatNormalScale;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	uniform sampler2D clearcoatRoughnessMap;
#endif`,t_=`#ifdef USE_IRIDESCENCEMAP
	uniform sampler2D iridescenceMap;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	uniform sampler2D iridescenceThicknessMap;
#endif`,n_=`#ifdef OPAQUE
diffuseColor.a = 1.0;
#endif
#ifdef USE_TRANSMISSION
diffuseColor.a *= material.transmissionAlpha;
#endif
gl_FragColor = vec4( outgoingLight, diffuseColor.a );`,i_=`vec3 packNormalToRGB( const in vec3 normal ) {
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
}`,s_=`#ifdef PREMULTIPLIED_ALPHA
	gl_FragColor.rgb *= gl_FragColor.a;
#endif`,r_=`vec4 mvPosition = vec4( transformed, 1.0 );
#ifdef USE_BATCHING
	mvPosition = batchingMatrix * mvPosition;
#endif
#ifdef USE_INSTANCING
	mvPosition = instanceMatrix * mvPosition;
#endif
mvPosition = modelViewMatrix * mvPosition;
gl_Position = projectionMatrix * mvPosition;`,a_=`#ifdef DITHERING
	gl_FragColor.rgb = dithering( gl_FragColor.rgb );
#endif`,o_=`#ifdef DITHERING
	vec3 dithering( vec3 color ) {
		float grid_position = rand( gl_FragCoord.xy );
		vec3 dither_shift_RGB = vec3( 0.25 / 255.0, -0.25 / 255.0, 0.25 / 255.0 );
		dither_shift_RGB = mix( 2.0 * dither_shift_RGB, -2.0 * dither_shift_RGB, grid_position );
		return color + dither_shift_RGB;
	}
#endif`,c_=`float roughnessFactor = roughness;
#ifdef USE_ROUGHNESSMAP
	vec4 texelRoughness = texture2D( roughnessMap, vRoughnessMapUv );
	roughnessFactor *= texelRoughness.g;
#endif`,l_=`#ifdef USE_ROUGHNESSMAP
	uniform sampler2D roughnessMap;
#endif`,h_=`#if NUM_SPOT_LIGHT_COORDS > 0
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
			shadowCoord.z += shadowBias;
			bool inFrustum = shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 && shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0;
			bool frustumTest = inFrustum && shadowCoord.z <= 1.0;
			if ( frustumTest ) {
				vec2 texelSize = vec2( 1.0 ) / shadowMapSize;
				float radius = shadowRadius * texelSize.x;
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
			#ifdef USE_REVERSED_DEPTH_BUFFER
				float dp = ( shadowCameraNear * ( shadowCameraFar - viewSpaceZ ) ) / ( viewSpaceZ * ( shadowCameraFar - shadowCameraNear ) );
				dp -= shadowBias;
			#else
				float dp = ( shadowCameraFar * ( viewSpaceZ - shadowCameraNear ) ) / ( viewSpaceZ * ( shadowCameraFar - shadowCameraNear ) );
				dp += shadowBias;
			#endif
			float texelSize = shadowRadius / shadowMapSize.x;
			vec3 absDir = abs( bd3D );
			vec3 tangent = absDir.x > absDir.z ? vec3( 0.0, 1.0, 0.0 ) : vec3( 1.0, 0.0, 0.0 );
			tangent = normalize( cross( bd3D, tangent ) );
			vec3 bitangent = cross( bd3D, tangent );
			float phi = interleavedGradientNoise( gl_FragCoord.xy ) * PI2;
			vec2 sample0 = vogelDiskSample( 0, 5, phi );
			vec2 sample1 = vogelDiskSample( 1, 5, phi );
			vec2 sample2 = vogelDiskSample( 2, 5, phi );
			vec2 sample3 = vogelDiskSample( 3, 5, phi );
			vec2 sample4 = vogelDiskSample( 4, 5, phi );
			shadow = (
				texture( shadowMap, vec4( bd3D + ( tangent * sample0.x + bitangent * sample0.y ) * texelSize, dp ) ) +
				texture( shadowMap, vec4( bd3D + ( tangent * sample1.x + bitangent * sample1.y ) * texelSize, dp ) ) +
				texture( shadowMap, vec4( bd3D + ( tangent * sample2.x + bitangent * sample2.y ) * texelSize, dp ) ) +
				texture( shadowMap, vec4( bd3D + ( tangent * sample3.x + bitangent * sample3.y ) * texelSize, dp ) ) +
				texture( shadowMap, vec4( bd3D + ( tangent * sample4.x + bitangent * sample4.y ) * texelSize, dp ) )
			) * 0.2;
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
#endif`,u_=`#if NUM_SPOT_LIGHT_COORDS > 0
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
#endif`,d_=`#if ( defined( USE_SHADOWMAP ) && ( NUM_DIR_LIGHT_SHADOWS > 0 || NUM_SUN_LIGHT_SHADOWS > 0 || NUM_POINT_LIGHT_SHADOWS > 0 ) ) || ( NUM_SPOT_LIGHT_COORDS > 0 )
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
#endif`,f_=`float getShadowMask() {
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
}`,p_=`#ifdef USE_SKINNING
	mat4 boneMatX = getBoneMatrix( skinIndex.x );
	mat4 boneMatY = getBoneMatrix( skinIndex.y );
	mat4 boneMatZ = getBoneMatrix( skinIndex.z );
	mat4 boneMatW = getBoneMatrix( skinIndex.w );
#endif`,m_=`#ifdef USE_SKINNING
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
#endif`,g_=`#ifdef USE_SKINNING
	vec4 skinVertex = bindMatrix * vec4( transformed, 1.0 );
	vec4 skinned = vec4( 0.0 );
	skinned += boneMatX * skinVertex * skinWeight.x;
	skinned += boneMatY * skinVertex * skinWeight.y;
	skinned += boneMatZ * skinVertex * skinWeight.z;
	skinned += boneMatW * skinVertex * skinWeight.w;
	transformed = ( bindMatrixInverse * skinned ).xyz;
#endif`,__=`#ifdef USE_SKINNING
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
#endif`,b_=`float specularStrength;
#ifdef USE_SPECULARMAP
	vec4 texelSpecular = texture2D( specularMap, vSpecularMapUv );
	specularStrength = texelSpecular.r;
#else
	specularStrength = 1.0;
#endif`,x_=`#ifdef USE_SPECULARMAP
	uniform sampler2D specularMap;
#endif`,v_=`#if defined( TONE_MAPPING )
	gl_FragColor.rgb = toneMapping( gl_FragColor.rgb );
#endif`,y_=`#ifndef saturate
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
vec3 CustomToneMapping( vec3 color ) { return color; }`,M_=`#ifdef USE_TRANSMISSION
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
#endif`,S_=`#ifdef USE_TRANSMISSION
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
#endif`,w_=`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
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
#endif`,T_=`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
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
#endif`,E_=`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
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
#endif`,A_=`#if defined( USE_ENVMAP ) || defined( DISTANCE ) || defined ( USE_SHADOWMAP ) || defined ( USE_TRANSMISSION ) || NUM_SPOT_LIGHT_COORDS > 0
	vec4 worldPosition = vec4( transformed, 1.0 );
	#ifdef USE_BATCHING
		worldPosition = batchingMatrix * worldPosition;
	#endif
	#ifdef USE_INSTANCING
		worldPosition = instanceMatrix * worldPosition;
	#endif
	worldPosition = modelMatrix * worldPosition;
#endif`,R_=`varying vec2 vUv;
uniform mat3 uvTransform;
void main() {
	vUv = ( uvTransform * vec3( uv, 1 ) ).xy;
	gl_Position = vec4( position.xy, 1.0, 1.0 );
}`,C_=`uniform sampler2D t2D;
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
}`,P_=`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
	gl_Position.z = gl_Position.w;
}`,I_=`#ifdef ENVMAP_TYPE_CUBE
	uniform samplerCube envMap;
#elif defined( ENVMAP_TYPE_CUBE_UV )
	uniform sampler2D envMap;
#endif
uniform float backgroundBlurriness;
uniform float backgroundIntensity;
uniform mat3 backgroundRotation;
varying vec3 vWorldDirection;
#include <cube_uv_reflection_fragment>
void main() {
	#ifdef ENVMAP_TYPE_CUBE
		vec4 texColor = textureCube( envMap, backgroundRotation * vWorldDirection );
	#elif defined( ENVMAP_TYPE_CUBE_UV )
		vec4 texColor = textureCubeUV( envMap, backgroundRotation * vWorldDirection, backgroundBlurriness );
	#else
		vec4 texColor = vec4( 0.0, 0.0, 0.0, 1.0 );
	#endif
	texColor.rgb *= backgroundIntensity;
	gl_FragColor = texColor;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,D_=`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
	gl_Position.z = gl_Position.w;
}`,L_=`uniform samplerCube tCube;
uniform float tFlip;
uniform float opacity;
varying vec3 vWorldDirection;
void main() {
	vec4 texColor = textureCube( tCube, vec3( tFlip * vWorldDirection.x, vWorldDirection.yz ) );
	gl_FragColor = texColor;
	gl_FragColor.a *= opacity;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,N_=`#include <common>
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
}`,F_=`#if DEPTH_PACKING == 3200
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
}`,U_=`#define DISTANCE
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
}`,O_=`#define DISTANCE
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
}`,k_=`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
}`,B_=`uniform sampler2D tEquirect;
varying vec3 vWorldDirection;
#include <common>
void main() {
	vec3 direction = normalize( vWorldDirection );
	vec2 sampleUV = equirectUv( direction );
	gl_FragColor = texture2D( tEquirect, sampleUV );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,z_=`uniform float scale;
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
}`,G_=`uniform vec3 diffuse;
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
}`,V_=`#include <common>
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
}`,H_=`uniform vec3 diffuse;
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
}`,W_=`#define LAMBERT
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
}`,j_=`#define LAMBERT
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
#include <cube_uv_reflection_fragment>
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
}`,q_=`#define MATCAP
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
}`,X_=`#define MATCAP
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
}`,K_=`#define NORMAL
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
}`,Y_=`#define NORMAL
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
}`,J_=`#define PHONG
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
}`,Z_=`#define PHONG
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
#include <cube_uv_reflection_fragment>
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
}`,$_=`#define STANDARD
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
}`,Q_=`#define STANDARD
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
#include <cube_uv_reflection_fragment>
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
}`,eb=`#define TOON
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
}`,tb=`#define TOON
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
}`,nb=`uniform float size;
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
}`,ib=`uniform vec3 diffuse;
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
}`,sb=`#include <common>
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
}`,rb=`uniform vec3 color;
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
}`,ab=`uniform float rotation;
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
}`,ob=`uniform vec3 diffuse;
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
}`,bt={alphahash_fragment:Rg,alphahash_pars_fragment:Cg,alphamap_fragment:Pg,alphamap_pars_fragment:Ig,alphatest_fragment:Dg,alphatest_pars_fragment:Lg,aomap_fragment:Ng,aomap_pars_fragment:Fg,batching_pars_vertex:Ug,batching_vertex:Og,begin_vertex:kg,beginnormal_vertex:Bg,bsdfs:zg,iridescence_fragment:Gg,bumpmap_pars_fragment:Vg,clipping_planes_fragment:Hg,clipping_planes_pars_fragment:Wg,clipping_planes_pars_vertex:jg,clipping_planes_vertex:qg,color_fragment:Xg,color_pars_fragment:Kg,color_pars_vertex:Yg,color_vertex:Jg,common:Zg,cube_uv_reflection_fragment:$g,defaultnormal_vertex:Qg,displacementmap_pars_vertex:e0,displacementmap_vertex:t0,emissivemap_fragment:n0,emissivemap_pars_fragment:i0,colorspace_fragment:s0,colorspace_pars_fragment:r0,envmap_fragment:a0,envmap_common_pars_fragment:o0,envmap_pars_fragment:c0,envmap_pars_vertex:l0,envmap_physical_pars_fragment:v0,envmap_vertex:h0,fog_vertex:u0,fog_pars_vertex:d0,fog_fragment:f0,fog_pars_fragment:p0,gradientmap_pars_fragment:m0,lightmap_pars_fragment:g0,lights_lambert_fragment:_0,lights_lambert_pars_fragment:b0,lights_pars_begin:x0,lights_toon_fragment:y0,lights_toon_pars_fragment:M0,lights_phong_fragment:S0,lights_phong_pars_fragment:w0,lights_physical_fragment:T0,lights_physical_pars_fragment:E0,lights_fragment_begin:A0,lights_fragment_maps:R0,lights_fragment_end:C0,lightprobes_pars_fragment:P0,logdepthbuf_fragment:I0,logdepthbuf_pars_fragment:D0,logdepthbuf_pars_vertex:L0,logdepthbuf_vertex:N0,map_fragment:F0,map_pars_fragment:U0,map_particle_fragment:O0,map_particle_pars_fragment:k0,metalnessmap_fragment:B0,metalnessmap_pars_fragment:z0,morphinstance_vertex:G0,morphcolor_vertex:V0,morphnormal_vertex:H0,morphtarget_pars_vertex:W0,morphtarget_vertex:j0,normal_fragment_begin:q0,normal_fragment_maps:X0,normal_pars_fragment:K0,normal_pars_vertex:Y0,normal_vertex:J0,normalmap_pars_fragment:Z0,clearcoat_normal_fragment_begin:$0,clearcoat_normal_fragment_maps:Q0,clearcoat_pars_fragment:e_,iridescence_pars_fragment:t_,opaque_fragment:n_,packing:i_,premultiplied_alpha_fragment:s_,project_vertex:r_,dithering_fragment:a_,dithering_pars_fragment:o_,roughnessmap_fragment:c_,roughnessmap_pars_fragment:l_,shadowmap_pars_fragment:h_,shadowmap_pars_vertex:u_,shadowmap_vertex:d_,shadowmask_pars_fragment:f_,skinbase_vertex:p_,skinning_pars_vertex:m_,skinning_vertex:g_,skinnormal_vertex:__,specularmap_fragment:b_,specularmap_pars_fragment:x_,tonemapping_fragment:v_,tonemapping_pars_fragment:y_,transmission_fragment:M_,transmission_pars_fragment:S_,uv_pars_fragment:w_,uv_pars_vertex:T_,uv_vertex:E_,worldpos_vertex:A_,background_vert:R_,background_frag:C_,backgroundCube_vert:P_,backgroundCube_frag:I_,cube_vert:D_,cube_frag:L_,depth_vert:N_,depth_frag:F_,distance_vert:U_,distance_frag:O_,equirect_vert:k_,equirect_frag:B_,linedashed_vert:z_,linedashed_frag:G_,meshbasic_vert:V_,meshbasic_frag:H_,meshlambert_vert:W_,meshlambert_frag:j_,meshmatcap_vert:q_,meshmatcap_frag:X_,meshnormal_vert:K_,meshnormal_frag:Y_,meshphong_vert:J_,meshphong_frag:Z_,meshphysical_vert:$_,meshphysical_frag:Q_,meshtoon_vert:eb,meshtoon_frag:tb,points_vert:nb,points_frag:ib,shadow_vert:sb,shadow_frag:rb,sprite_vert:ab,sprite_frag:ob},Ge={common:{diffuse:{value:new rt(16777215)},opacity:{value:1},map:{value:null},mapTransform:{value:new pt},alphaMap:{value:null},alphaMapTransform:{value:new pt},alphaTest:{value:0}},specularmap:{specularMap:{value:null},specularMapTransform:{value:new pt}},envmap:{envMap:{value:null},envMapRotation:{value:new pt},reflectivity:{value:1},ior:{value:1.5},refractionRatio:{value:.98},dfgLUT:{value:null}},aomap:{aoMap:{value:null},aoMapIntensity:{value:1},aoMapTransform:{value:new pt}},lightmap:{lightMap:{value:null},lightMapIntensity:{value:1},lightMapTransform:{value:new pt}},bumpmap:{bumpMap:{value:null},bumpMapTransform:{value:new pt},bumpScale:{value:1}},normalmap:{normalMap:{value:null},normalMapTransform:{value:new pt},normalScale:{value:new Ee(1,1)}},displacementmap:{displacementMap:{value:null},displacementMapTransform:{value:new pt},displacementScale:{value:1},displacementBias:{value:0}},emissivemap:{emissiveMap:{value:null},emissiveMapTransform:{value:new pt}},metalnessmap:{metalnessMap:{value:null},metalnessMapTransform:{value:new pt}},roughnessmap:{roughnessMap:{value:null},roughnessMapTransform:{value:new pt}},gradientmap:{gradientMap:{value:null}},fog:{fogDensity:{value:25e-5},fogNear:{value:1},fogFar:{value:2e3},fogColor:{value:new rt(16777215)}},lights:{ambientLightColor:{value:[]},lightProbe:{value:[]},sunLights:{value:[],properties:{direction:{},color:{}}},sunLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},sunShadowMatrix:{value:[]},sunShadowCascade:{value:[]},directionalLights:{value:[],properties:{direction:{},color:{}}},directionalLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},directionalShadowMatrix:{value:[]},spotLights:{value:[],properties:{color:{},position:{},direction:{},distance:{},coneCos:{},penumbraCos:{},decay:{}}},spotLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},spotLightMap:{value:[]},spotLightMatrix:{value:[]},pointLights:{value:[],properties:{color:{},position:{},decay:{},distance:{}}},pointLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{},shadowCameraNear:{},shadowCameraFar:{}}},pointShadowMatrix:{value:[]},hemisphereLights:{value:[],properties:{direction:{},skyColor:{},groundColor:{}}},rectAreaLights:{value:[],properties:{color:{},position:{},width:{},height:{}}},ltc_1:{value:null},ltc_2:{value:null},probesSH:{value:null},probesMin:{value:new z},probesMax:{value:new z},probesResolution:{value:new z}},points:{diffuse:{value:new rt(16777215)},opacity:{value:1},size:{value:1},scale:{value:1},map:{value:null},alphaMap:{value:null},alphaMapTransform:{value:new pt},alphaTest:{value:0},uvTransform:{value:new pt}},sprite:{diffuse:{value:new rt(16777215)},opacity:{value:1},center:{value:new Ee(.5,.5)},rotation:{value:0},map:{value:null},mapTransform:{value:new pt},alphaMap:{value:null},alphaMapTransform:{value:new pt},alphaTest:{value:0}}},wi={basic:{uniforms:Sn([Ge.common,Ge.specularmap,Ge.envmap,Ge.aomap,Ge.lightmap,Ge.fog]),vertexShader:bt.meshbasic_vert,fragmentShader:bt.meshbasic_frag},lambert:{uniforms:Sn([Ge.common,Ge.specularmap,Ge.envmap,Ge.aomap,Ge.lightmap,Ge.emissivemap,Ge.bumpmap,Ge.normalmap,Ge.displacementmap,Ge.fog,Ge.lights,{emissive:{value:new rt(0)},envMapIntensity:{value:1}}]),vertexShader:bt.meshlambert_vert,fragmentShader:bt.meshlambert_frag},phong:{uniforms:Sn([Ge.common,Ge.specularmap,Ge.envmap,Ge.aomap,Ge.lightmap,Ge.emissivemap,Ge.bumpmap,Ge.normalmap,Ge.displacementmap,Ge.fog,Ge.lights,{emissive:{value:new rt(0)},specular:{value:new rt(1118481)},shininess:{value:30},envMapIntensity:{value:1}}]),vertexShader:bt.meshphong_vert,fragmentShader:bt.meshphong_frag},standard:{uniforms:Sn([Ge.common,Ge.envmap,Ge.aomap,Ge.lightmap,Ge.emissivemap,Ge.bumpmap,Ge.normalmap,Ge.displacementmap,Ge.roughnessmap,Ge.metalnessmap,Ge.fog,Ge.lights,{emissive:{value:new rt(0)},roughness:{value:1},metalness:{value:0},envMapIntensity:{value:1}}]),vertexShader:bt.meshphysical_vert,fragmentShader:bt.meshphysical_frag},toon:{uniforms:Sn([Ge.common,Ge.aomap,Ge.lightmap,Ge.emissivemap,Ge.bumpmap,Ge.normalmap,Ge.displacementmap,Ge.gradientmap,Ge.fog,Ge.lights,{emissive:{value:new rt(0)}}]),vertexShader:bt.meshtoon_vert,fragmentShader:bt.meshtoon_frag},matcap:{uniforms:Sn([Ge.common,Ge.bumpmap,Ge.normalmap,Ge.displacementmap,Ge.fog,{matcap:{value:null}}]),vertexShader:bt.meshmatcap_vert,fragmentShader:bt.meshmatcap_frag},points:{uniforms:Sn([Ge.points,Ge.fog]),vertexShader:bt.points_vert,fragmentShader:bt.points_frag},dashed:{uniforms:Sn([Ge.common,Ge.fog,{scale:{value:1},dashSize:{value:1},totalSize:{value:2}}]),vertexShader:bt.linedashed_vert,fragmentShader:bt.linedashed_frag},depth:{uniforms:Sn([Ge.common,Ge.displacementmap]),vertexShader:bt.depth_vert,fragmentShader:bt.depth_frag},normal:{uniforms:Sn([Ge.common,Ge.bumpmap,Ge.normalmap,Ge.displacementmap,{opacity:{value:1}}]),vertexShader:bt.meshnormal_vert,fragmentShader:bt.meshnormal_frag},sprite:{uniforms:Sn([Ge.sprite,Ge.fog]),vertexShader:bt.sprite_vert,fragmentShader:bt.sprite_frag},background:{uniforms:{uvTransform:{value:new pt},t2D:{value:null},backgroundIntensity:{value:1}},vertexShader:bt.background_vert,fragmentShader:bt.background_frag},backgroundCube:{uniforms:{envMap:{value:null},backgroundBlurriness:{value:0},backgroundIntensity:{value:1},backgroundRotation:{value:new pt}},vertexShader:bt.backgroundCube_vert,fragmentShader:bt.backgroundCube_frag},cube:{uniforms:{tCube:{value:null},tFlip:{value:-1},opacity:{value:1}},vertexShader:bt.cube_vert,fragmentShader:bt.cube_frag},equirect:{uniforms:{tEquirect:{value:null}},vertexShader:bt.equirect_vert,fragmentShader:bt.equirect_frag},distance:{uniforms:Sn([Ge.common,Ge.displacementmap,{referencePosition:{value:new z},nearDistance:{value:1},farDistance:{value:1e3}}]),vertexShader:bt.distance_vert,fragmentShader:bt.distance_frag},shadow:{uniforms:Sn([Ge.lights,Ge.fog,{color:{value:new rt(0)},opacity:{value:1}}]),vertexShader:bt.shadow_vert,fragmentShader:bt.shadow_frag}};wi.physical={uniforms:Sn([wi.standard.uniforms,{clearcoat:{value:0},clearcoatMap:{value:null},clearcoatMapTransform:{value:new pt},clearcoatNormalMap:{value:null},clearcoatNormalMapTransform:{value:new pt},clearcoatNormalScale:{value:new Ee(1,1)},clearcoatRoughness:{value:0},clearcoatRoughnessMap:{value:null},clearcoatRoughnessMapTransform:{value:new pt},dispersion:{value:0},retroreflectivity:{value:0},iridescence:{value:0},iridescenceMap:{value:null},iridescenceMapTransform:{value:new pt},iridescenceIOR:{value:1.3},iridescenceThicknessMinimum:{value:100},iridescenceThicknessMaximum:{value:400},iridescenceThicknessMap:{value:null},iridescenceThicknessMapTransform:{value:new pt},sheen:{value:0},sheenColor:{value:new rt(0)},sheenColorMap:{value:null},sheenColorMapTransform:{value:new pt},sheenRoughness:{value:1},sheenRoughnessMap:{value:null},sheenRoughnessMapTransform:{value:new pt},transmission:{value:0},transmissionMap:{value:null},transmissionMapTransform:{value:new pt},transmissionSamplerSize:{value:new Ee},transmissionSamplerMap:{value:null},thickness:{value:0},thicknessMap:{value:null},thicknessMapTransform:{value:new pt},attenuationDistance:{value:0},attenuationColor:{value:new rt(0)},specularColor:{value:new rt(1,1,1)},specularColorMap:{value:null},specularColorMapTransform:{value:new pt},specularIntensity:{value:1},specularIntensityMap:{value:null},specularIntensityMapTransform:{value:new pt},anisotropyVector:{value:new Ee},anisotropyMap:{value:null},anisotropyMapTransform:{value:new pt}}]),vertexShader:bt.meshphysical_vert,fragmentShader:bt.meshphysical_frag};var nl={r:0,b:0,g:0},cb=new gt,ip=new pt;ip.set(-1,0,0,0,1,0,0,0,1);function lb(i,e,t,n,s,r){let a=new rt(0),o=s===!0?0:1,l,c,h=null,u=0,d=null;function f(v){let S=v.isScene===!0?v.background:null;if(S&&S.isTexture){let x=v.backgroundBlurriness>0;S=e.get(S,x)}return S}function m(v){let S=!1,x=f(v);x===null?g(a,o):x&&x.isColor&&(g(x,1),S=!0);let M=i.xr.getEnvironmentBlendMode();M==="additive"?t.buffers.color.setClear(0,0,0,1,r):M==="alpha-blend"&&t.buffers.color.setClear(0,0,0,0,r),(i.autoClear||S)&&(t.buffers.depth.setTest(!0),t.buffers.depth.setMask(!0),t.buffers.color.setMask(!0),i.clear(i.autoClearColor,i.autoClearDepth,i.autoClearStencil))}function b(v,S){let x=f(S);x&&(x.isCubeTexture||x.mapping===Oa)?(c===void 0&&(c=new dt(new si(1,1,1),new Vn({name:"BackgroundCubeMaterial",uniforms:Bs(wi.backgroundCube.uniforms),vertexShader:wi.backgroundCube.vertexShader,fragmentShader:wi.backgroundCube.fragmentShader,side:gn,depthTest:!1,depthWrite:!1,fog:!1,allowOverride:!1})),c.geometry.deleteAttribute("normal"),c.geometry.deleteAttribute("uv"),c.onBeforeRender=function(M,w,R){this.matrixWorld.copyPosition(R.matrixWorld)},Object.defineProperty(c.material,"envMap",{get:function(){return this.uniforms.envMap.value}}),n.update(c)),c.material.uniforms.envMap.value=x,c.material.uniforms.backgroundBlurriness.value=S.backgroundBlurriness,c.material.uniforms.backgroundIntensity.value=S.backgroundIntensity,c.material.uniforms.backgroundRotation.value.setFromMatrix4(cb.makeRotationFromEuler(S.backgroundRotation)).transpose(),x.isCubeTexture&&x.isRenderTargetTexture===!1&&c.material.uniforms.backgroundRotation.value.premultiply(ip),c.material.toneMapped=vt.getTransfer(x.colorSpace)!==Pt,(h!==x||u!==x.version||d!==i.toneMapping)&&(c.material.needsUpdate=!0,h=x,u=x.version,d=i.toneMapping),c.layers.enableAll(),v.unshift(c,c.geometry,c.material,0,0,null)):x&&x.isTexture&&(l===void 0&&(l=new dt(new Ta(2,2),new Vn({name:"BackgroundMaterial",uniforms:Bs(wi.background.uniforms),vertexShader:wi.background.vertexShader,fragmentShader:wi.background.fragmentShader,side:yi,depthTest:!1,depthWrite:!1,fog:!1,allowOverride:!1})),l.geometry.deleteAttribute("normal"),Object.defineProperty(l.material,"map",{get:function(){return this.uniforms.t2D.value}}),n.update(l)),l.material.uniforms.t2D.value=x,l.material.uniforms.backgroundIntensity.value=S.backgroundIntensity,l.material.toneMapped=vt.getTransfer(x.colorSpace)!==Pt,x.matrixAutoUpdate===!0&&x.updateMatrix(),l.material.uniforms.uvTransform.value.copy(x.matrix),(h!==x||u!==x.version||d!==i.toneMapping)&&(l.material.needsUpdate=!0,h=x,u=x.version,d=i.toneMapping),l.layers.enableAll(),v.unshift(l,l.geometry,l.material,0,0,null))}function g(v,S){v.getRGB(nl,Vh(i)),t.buffers.color.setClear(nl.r,nl.g,nl.b,S,r)}function p(){c!==void 0&&(c.geometry.dispose(),c.material.dispose(),c=void 0),l!==void 0&&(l.geometry.dispose(),l.material.dispose(),l=void 0)}return{getClearColor:function(){return a},setClearColor:function(v,S=1){a.set(v),o=S,g(a,o)},getClearAlpha:function(){return o},setClearAlpha:function(v){o=v,g(a,o)},render:m,addToRenderList:b,dispose:p}}function hb(i,e){let t=i.getParameter(i.MAX_VERTEX_ATTRIBS),n={},s=d(null),r=s,a=!1;function o(P,D,B,L,U){let K=!1,X=u(P,L,B,D);r!==X&&(r=X,c(r.object)),K=f(P,L,B,U),K&&m(P,L,B,U),U!==null&&e.update(U,i.ELEMENT_ARRAY_BUFFER),(K||a)&&(a=!1,x(P,D,B,L),U!==null&&i.bindBuffer(i.ELEMENT_ARRAY_BUFFER,e.get(U).buffer))}function l(){return i.createVertexArray()}function c(P){return i.bindVertexArray(P)}function h(P){return i.deleteVertexArray(P)}function u(P,D,B,L){let U=L.wireframe===!0,K=n[D.id];K===void 0&&(K={},n[D.id]=K);let X=P.isInstancedMesh===!0?P.id:0,se=K[X];se===void 0&&(se={},K[X]=se);let O=se[B.id];O===void 0&&(O={},se[B.id]=O);let H=O[U];return H===void 0&&(H=d(l()),O[U]=H),H}function d(P){let D=[],B=[],L=[];for(let U=0;U<t;U++)D[U]=0,B[U]=0,L[U]=0;return{geometry:null,program:null,wireframe:!1,newAttributes:D,enabledAttributes:B,attributeDivisors:L,object:P,attributes:{},index:null}}function f(P,D,B,L){let U=r.attributes,K=D.attributes,X=0,se=B.getAttributes();for(let O in se)if(se[O].location>=0){let ae=U[O],Ae=K[O];if(Ae===void 0&&(O==="instanceMatrix"&&P.instanceMatrix&&(Ae=P.instanceMatrix),O==="instanceColor"&&P.instanceColor&&(Ae=P.instanceColor)),ae===void 0||ae.attribute!==Ae||Ae&&ae.data!==Ae.data)return!0;X++}return r.attributesNum!==X||r.index!==L}function m(P,D,B,L){let U={},K=D.attributes,X=0,se=B.getAttributes();for(let O in se)if(se[O].location>=0){let ae=K[O];ae===void 0&&(O==="instanceMatrix"&&P.instanceMatrix&&(ae=P.instanceMatrix),O==="instanceColor"&&P.instanceColor&&(ae=P.instanceColor));let Ae={};Ae.attribute=ae,ae&&ae.data&&(Ae.data=ae.data),U[O]=Ae,X++}r.attributes=U,r.attributesNum=X,r.index=L}function b(){let P=r.newAttributes;for(let D=0,B=P.length;D<B;D++)P[D]=0}function g(P){p(P,0)}function p(P,D){let B=r.newAttributes,L=r.enabledAttributes,U=r.attributeDivisors;B[P]=1,L[P]===0&&(i.enableVertexAttribArray(P),L[P]=1),U[P]!==D&&(i.vertexAttribDivisor(P,D),U[P]=D)}function v(){let P=r.newAttributes,D=r.enabledAttributes;for(let B=0,L=D.length;B<L;B++)D[B]!==P[B]&&(i.disableVertexAttribArray(B),D[B]=0)}function S(P,D,B,L,U,K,X){X===!0?i.vertexAttribIPointer(P,D,B,U,K):i.vertexAttribPointer(P,D,B,L,U,K)}function x(P,D,B,L){b();let U=L.attributes,K=B.getAttributes(),X=D.defaultAttributeValues;for(let se in K){let O=K[se];if(O.location>=0){let H=U[se];if(H===void 0&&(se==="instanceMatrix"&&P.instanceMatrix&&(H=P.instanceMatrix),se==="instanceColor"&&P.instanceColor&&(H=P.instanceColor)),H!==void 0){let ae=H.normalized,Ae=H.itemSize,we=e.get(H);if(we===void 0)continue;let je=we.buffer,Ve=we.type,ht=we.bytesPerElement,ie=Ve===i.INT||Ve===i.UNSIGNED_INT||H.gpuType===_c;if(H.isInterleavedBufferAttribute){let fe=H.data,Ne=fe.stride,Q=H.offset;if(fe.isInstancedInterleavedBuffer){for(let te=0;te<O.locationSize;te++)p(O.location+te,fe.meshPerAttribute);P.isInstancedMesh!==!0&&L._maxInstanceCount===void 0&&(L._maxInstanceCount=fe.meshPerAttribute*fe.count)}else for(let te=0;te<O.locationSize;te++)g(O.location+te);i.bindBuffer(i.ARRAY_BUFFER,je);for(let te=0;te<O.locationSize;te++)S(O.location+te,Ae/O.locationSize,Ve,ae,Ne*ht,(Q+Ae/O.locationSize*te)*ht,ie)}else{if(H.isInstancedBufferAttribute){for(let fe=0;fe<O.locationSize;fe++)p(O.location+fe,H.meshPerAttribute);P.isInstancedMesh!==!0&&L._maxInstanceCount===void 0&&(L._maxInstanceCount=H.meshPerAttribute*H.count)}else for(let fe=0;fe<O.locationSize;fe++)g(O.location+fe);i.bindBuffer(i.ARRAY_BUFFER,je);for(let fe=0;fe<O.locationSize;fe++)S(O.location+fe,Ae/O.locationSize,Ve,ae,Ae*ht,Ae/O.locationSize*fe*ht,ie)}}else if(X!==void 0){let ae=X[se];if(ae!==void 0)switch(ae.length){case 2:i.vertexAttrib2fv(O.location,ae);break;case 3:i.vertexAttrib3fv(O.location,ae);break;case 4:i.vertexAttrib4fv(O.location,ae);break;default:i.vertexAttrib1fv(O.location,ae)}}}}v()}function M(){E();for(let P in n){let D=n[P];for(let B in D){let L=D[B];for(let U in L){let K=L[U];for(let X in K)h(K[X].object),delete K[X];delete L[U]}}delete n[P]}}function w(P){if(n[P.id]===void 0)return;let D=n[P.id];for(let B in D){let L=D[B];for(let U in L){let K=L[U];for(let X in K)h(K[X].object),delete K[X];delete L[U]}}delete n[P.id]}function R(P){for(let D in n){let B=n[D];for(let L in B){let U=B[L];if(U[P.id]===void 0)continue;let K=U[P.id];for(let X in K)h(K[X].object),delete K[X];delete U[P.id]}}}function y(P){for(let D in n){let B=n[D],L=P.isInstancedMesh===!0?P.id:0,U=B[L];if(U!==void 0){for(let K in U){let X=U[K];for(let se in X)h(X[se].object),delete X[se];delete U[K]}delete B[L],Object.keys(B).length===0&&delete n[D]}}}function E(){T(),a=!0,r!==s&&(r=s,c(r.object))}function T(){s.geometry=null,s.program=null,s.wireframe=!1}return{setup:o,reset:E,resetDefaultState:T,dispose:M,releaseStatesOfGeometry:w,releaseStatesOfObject:y,releaseStatesOfProgram:R,initAttributes:b,enableAttribute:g,disableUnusedAttributes:v}}function ub(i,e,t){let n;function s(l){n=l}function r(l,c){i.drawArrays(n,l,c),t.update(c,n,1)}function a(l,c,h){h!==0&&(i.drawArraysInstanced(n,l,c,h),t.update(c,n,h))}function o(l,c,h){if(h===0)return;e.get("WEBGL_multi_draw").multiDrawArraysWEBGL(n,l,0,c,0,h);let d=0;for(let f=0;f<h;f++)d+=c[f];t.update(d,n,1)}this.setMode=s,this.render=r,this.renderInstances=a,this.renderMultiDraw=o}function db(i,e,t,n){let s;function r(){if(s!==void 0)return s;if(e.has("EXT_texture_filter_anisotropic")===!0){let R=e.get("EXT_texture_filter_anisotropic");s=i.getParameter(R.MAX_TEXTURE_MAX_ANISOTROPY_EXT)}else s=0;return s}function a(R){return!(R!==Wn&&n.convert(R)!==i.getParameter(i.IMPLEMENTATION_COLOR_READ_FORMAT))}function o(R){let y=R===ci&&(e.has("EXT_color_buffer_half_float")||e.has("EXT_color_buffer_float"));return!(R!==Fn&&R!==Hn&&!y&&n.convert(R)!==i.getParameter(i.IMPLEMENTATION_COLOR_READ_TYPE))}function l(R){if(R==="highp"){if(i.getShaderPrecisionFormat(i.VERTEX_SHADER,i.HIGH_FLOAT).precision>0&&i.getShaderPrecisionFormat(i.FRAGMENT_SHADER,i.HIGH_FLOAT).precision>0)return"highp";R="mediump"}return R==="mediump"&&i.getShaderPrecisionFormat(i.VERTEX_SHADER,i.MEDIUM_FLOAT).precision>0&&i.getShaderPrecisionFormat(i.FRAGMENT_SHADER,i.MEDIUM_FLOAT).precision>0?"mediump":"lowp"}let c=t.precision!==void 0?t.precision:"highp",h=l(c);h!==c&&(st("WebGLRenderer:",c,"not supported, using",h,"instead."),c=h);let u=t.logarithmicDepthBuffer===!0,d=t.reversedDepthBuffer===!0&&e.has("EXT_clip_control");t.reversedDepthBuffer===!0&&d===!1&&st("WebGLRenderer: Unable to use reversed depth buffer due to missing EXT_clip_control extension. Fallback to default depth buffer.");let f=i.getParameter(i.MAX_TEXTURE_IMAGE_UNITS),m=i.getParameter(i.MAX_VERTEX_TEXTURE_IMAGE_UNITS),b=i.getParameter(i.MAX_TEXTURE_SIZE),g=i.getParameter(i.MAX_CUBE_MAP_TEXTURE_SIZE),p=i.getParameter(i.MAX_VERTEX_ATTRIBS),v=i.getParameter(i.MAX_VERTEX_UNIFORM_VECTORS),S=i.getParameter(i.MAX_VARYING_VECTORS),x=i.getParameter(i.MAX_FRAGMENT_UNIFORM_VECTORS),M=i.getParameter(i.MAX_SAMPLES),w=i.getParameter(i.SAMPLES);return{isWebGL2:!0,getMaxAnisotropy:r,getMaxPrecision:l,textureFormatReadable:a,textureTypeReadable:o,precision:c,logarithmicDepthBuffer:u,reversedDepthBuffer:d,maxTextures:f,maxVertexTextures:m,maxTextureSize:b,maxCubemapSize:g,maxAttributes:p,maxVertexUniforms:v,maxVaryings:S,maxFragmentUniforms:x,maxSamples:M,samples:w}}function fb(i){let e=this,t=null,n=0,s=!1,r=!1,a=new zn,o=new pt,l={value:null,needsUpdate:!1};this.uniform=l,this.numPlanes=0,this.numIntersection=0,this.init=function(u,d){let f=u.length!==0||d||n!==0||s;return s=d,n=u.length,f},this.beginShadows=function(){r=!0,h(null)},this.endShadows=function(){r=!1},this.setGlobalState=function(u,d){t=h(u,d,0)},this.setState=function(u,d,f){let m=u.clippingPlanes,b=u.clipIntersection,g=u.clipShadows,p=i.get(u);if(!s||m===null||m.length===0||r&&!g)r?h(null):c();else{let v=r?0:n,S=v*4,x=p.clippingState||null;l.value=x,x=h(m,d,S,f);for(let M=0;M!==S;++M)x[M]=t[M];p.clippingState=x,this.numIntersection=b?this.numPlanes:0,this.numPlanes+=v}};function c(){l.value!==t&&(l.value=t,l.needsUpdate=n>0),e.numPlanes=n,e.numIntersection=0}function h(u,d,f,m){let b=u!==null?u.length:0,g=null;if(b!==0){if(g=l.value,m!==!0||g===null){let p=f+b*4,v=d.matrixWorldInverse;o.getNormalMatrix(v),(g===null||g.length<p)&&(g=new Float32Array(p));for(let S=0,x=f;S!==b;++S,x+=4)a.copy(u[S]).applyMatrix4(v,o),a.normal.toArray(g,x),g[x+3]=a.constant}l.value=g,l.needsUpdate=!0}return e.numPlanes=b,e.numIntersection=0,g}}var Fr=4,pb=6,mb=20,gb=256,qa=new as,Ff=new rt,qh=null,Xh=0,Kh=0,Yh=!1,_b=new z,zs=new z,Or=class{constructor(e){this._renderer=e,this._pingPongRenderTarget=null,this._lodMax=0,this._cubeSize=0,this._sizeLods=[],this._lodMeshes=[],this._backgroundBox=null,this._cubemapMaterial=null,this._equirectMaterial=null,this._blurMaterial=null,this._ggxMaterial=null}fromScene(e,t=0,n=.1,s=100,r={}){let{size:a=256,position:o=_b}=r;qh=this._renderer.getRenderTarget(),Xh=this._renderer.getActiveCubeFace(),Kh=this._renderer.getActiveMipmapLevel(),Yh=this._renderer.xr.enabled,this._renderer.xr.enabled=!1,this._setSize(a);let l=this._allocateTargets();return l.depthBuffer=!0,this._sceneToCubeUV(e,n,s,l,o),t>0&&this._blur(l,0,0,t),this._applyPMREM(l),this._cleanup(l),l}fromEquirectangular(e,t=null){return this._fromTexture(e,t)}fromCubemap(e,t=null){return this._fromTexture(e,t)}compileCubemapShader(){this._cubemapMaterial===null&&(this._cubemapMaterial=kf(),this._compileMaterial(this._cubemapMaterial))}compileEquirectangularShader(){this._equirectMaterial===null&&(this._equirectMaterial=Of(),this._compileMaterial(this._equirectMaterial))}dispose(){this._dispose(),this._cubemapMaterial!==null&&this._cubemapMaterial.dispose(),this._equirectMaterial!==null&&this._equirectMaterial.dispose(),this._backgroundBox!==null&&(this._backgroundBox.geometry.dispose(),this._backgroundBox.material.dispose())}_setSize(e){this._lodMax=Math.floor(Math.log2(e)),this._cubeSize=Math.pow(2,this._lodMax)}_dispose(){this._blurMaterial!==null&&this._blurMaterial.dispose(),this._ggxMaterial!==null&&this._ggxMaterial.dispose(),this._pingPongRenderTarget!==null&&this._pingPongRenderTarget.dispose();for(let e=0;e<this._lodMeshes.length;e++)this._lodMeshes[e].geometry.dispose()}_cleanup(e){this._renderer.setRenderTarget(qh,Xh,Kh),this._renderer.xr.enabled=Yh,e.scissorTest=!1,Nr(e,0,0,e.width,e.height)}_fromTexture(e,t){e.mapping===hs||e.mapping===Us?this._setSize(e.image.length===0?16:e.image[0].width||e.image[0].image.width):this._setSize(e.image.width/4),qh=this._renderer.getRenderTarget(),Xh=this._renderer.getActiveCubeFace(),Kh=this._renderer.getActiveMipmapLevel(),Yh=this._renderer.xr.enabled,this._renderer.xr.enabled=!1;let n=t||this._allocateTargets();return this._textureToCubeUV(e,n),this._applyPMREM(n),this._cleanup(n),n}_allocateTargets(){let e=3*Math.max(this._cubeSize,112),t=4*this._cubeSize,n={magFilter:qt,minFilter:qt,generateMipmaps:!1,type:ci,format:Wn,colorSpace:Rn,depthBuffer:!1},s=Uf(e,t,n);if(this._pingPongRenderTarget===null||this._pingPongRenderTarget.width!==e||this._pingPongRenderTarget.height!==t){this._pingPongRenderTarget!==null&&this._dispose(),this._pingPongRenderTarget=Uf(e,t,n);let{_lodMax:r}=this;({lodMeshes:this._lodMeshes,sizeLods:this._sizeLods}=bb(r)),this._blurMaterial=vb(r,e,t),this._ggxMaterial=xb(r,e,t)}return s}_compileMaterial(e){let t=new dt(new Vt,e);this._renderer.compile(t,qa)}_sceneToCubeUV(e,t,n,s,r){let l=new sn(90,1,t,n),c=[1,-1,1,1,1,1],h=[1,1,1,-1,-1,-1],u=this._renderer,d=u.autoClear,f=u.toneMapping;u.getClearColor(Ff),u.toneMapping=ri,u.autoClear=!1,u.state.buffers.depth.getReversed()&&(u.setRenderTarget(s),u.clearDepth(),u.setRenderTarget(null)),this._backgroundBox===null&&(this._backgroundBox=new dt(new si,new Jt({name:"PMREM.Background",side:gn,depthWrite:!1,depthTest:!1})));let b=this._backgroundBox,g=b.material,p=!1,v=e.background;v?v.isColor&&(g.color.copy(v),e.background=null,p=!0):(g.color.copy(Ff),p=!0);for(let S=0;S<6;S++){let x=S%3;x===0?(l.up.set(0,c[S],0),l.position.set(r.x,r.y,r.z),l.lookAt(r.x+h[S],r.y,r.z)):x===1?(l.up.set(0,0,c[S]),l.position.set(r.x,r.y,r.z),l.lookAt(r.x,r.y+h[S],r.z)):(l.up.set(0,c[S],0),l.position.set(r.x,r.y,r.z),l.lookAt(r.x,r.y,r.z+h[S]));let M=this._cubeSize;Nr(s,x*M,S>2?M:0,M,M),u.setRenderTarget(s),p&&u.render(b,l),u.render(e,l)}u.toneMapping=f,u.autoClear=d,e.background=v}_textureToCubeUV(e,t){let n=this._renderer,s=e.mapping===hs||e.mapping===Us;s?(this._cubemapMaterial===null&&(this._cubemapMaterial=kf()),this._cubemapMaterial.uniforms.flipEnvMap.value=e.isRenderTargetTexture===!1?-1:1):this._equirectMaterial===null&&(this._equirectMaterial=Of());let r=s?this._cubemapMaterial:this._equirectMaterial,a=this._lodMeshes[0];a.material=r;let o=r.uniforms;o.envMap.value=e;let l=this._cubeSize;Nr(t,0,0,3*l,2*l),n.setRenderTarget(t),n.render(a,qa)}_applyPMREM(e){let t=this._renderer,n=t.autoClear;t.autoClear=!1;let s=this._lodMeshes.length;for(let r=1;r<s;r++)this._applyGGXFilter(e,r-1,r);t.autoClear=n}_applyGGXFilter(e,t,n){let s=this._renderer,r=this._pingPongRenderTarget,a=this._ggxMaterial,o=this._lodMeshes[n];o.material=a;let l=a.uniforms,c=n/(this._lodMeshes.length-1),h=t/(this._lodMeshes.length-1),u=Math.sqrt(c*c-h*h),d=c*1.25,f=u*d,{_lodMax:m}=this,b=this._sizeLods[n],g=3*b*(n>m-Fr?n-m+Fr:0),p=4*(this._cubeSize-b);l.envMap.value=e.texture,l.roughness.value=f,l.mipInt.value=m-t,Nr(r,g,p,3*b,2*b),s.setRenderTarget(r),s.render(o,qa),l.envMap.value=r.texture,l.roughness.value=0,l.mipInt.value=m-n,Nr(e,g,p,3*b,2*b),s.setRenderTarget(e),s.render(o,qa)}_blur(e,t,n,s){let r=this._pingPongRenderTarget,a=Math.min(s,Math.PI)/Math.SQRT2;this._blurPass(e,r,t,n,a),this._blurPass(r,e,n,n,a)}_blurPass(e,t,n,s,r){let a=this._renderer,o=this._blurMaterial,l=this._lodMeshes[s];l.material=o;let c=o.uniforms;c.envMap.value=e.texture,c.sigma.value=r,c.mipInt.value=this._lodMax-n;let h=this._sizeLods[s],u=3*h*(s>this._lodMax-Fr?s-this._lodMax+Fr:0),d=4*(this._cubeSize-h);Nr(t,u,d,3*h,2*h),a.setRenderTarget(t),a.render(l,qa)}};function bb(i){let e=[],t=[],n=i,s=i-Fr+1+pb;for(let r=0;r<s;r++){let a=Math.pow(2,n);e.push(a);let o=1/(a-2),l=-o,c=1+o,h=[l,l,c,l,c,c,l,l,c,c,l,c],u=6,d=6,f=3,m=new Float32Array(f*d*u),b=new Float32Array(f*d*u);for(let p=0;p<u;p++){let v=p%3*2/3-1,S=p>2?0:-1,x=[v,S,0,v+2/3,S,0,v+2/3,S+1,0,v,S,0,v+2/3,S+1,0,v,S+1,0];m.set(x,f*d*p);for(let M=0;M<d;M++){let w=h[M*2]*2-1,R=h[M*2+1]*2-1;p===0?zs.set(1,R,w):p===1?zs.set(-w,1,-R):p===2?zs.set(-w,R,1):p===3?zs.set(-1,R,-w):p===4?zs.set(-w,-1,R):zs.set(w,R,-1),zs.toArray(b,(p*d+M)*f)}}let g=new Vt;g.setAttribute("position",new cn(m,f)),g.setAttribute("outputDirection",new cn(b,f)),t.push(new dt(g,null)),n>Fr&&n--}return{lodMeshes:t,sizeLods:e}}function Uf(i,e,t){let n=new In(i,e,t);return n.texture.mapping=Oa,n.texture.name="PMREM.cubeUv",n.scissorTest=!0,n}function Nr(i,e,t,n,s){i.viewport.set(e,t,n,s),i.scissor.set(e,t,n,s)}function xb(i,e,t){return new Vn({name:"PMREMGGXConvolution",defines:{GGX_SAMPLES:gb,CUBEUV_TEXEL_WIDTH:1/e,CUBEUV_TEXEL_HEIGHT:1/t,CUBEUV_MAX_MIP:`${i}.0`},uniforms:{envMap:{value:null},roughness:{value:0},mipInt:{value:0}},vertexShader:al(),fragmentShader:`

			precision highp float;
			precision highp int;

			varying vec3 vOutputDirection;

			uniform sampler2D envMap;
			uniform float roughness;
			uniform float mipInt;

			#define ENVMAP_TYPE_CUBE_UV
			#include <cube_uv_reflection_fragment>

			#define PI 3.14159265359

			// Van der Corput radical inverse
			float radicalInverse_VdC(uint bits) {
				bits = (bits << 16u) | (bits >> 16u);
				bits = ((bits & 0x55555555u) << 1u) | ((bits & 0xAAAAAAAAu) >> 1u);
				bits = ((bits & 0x33333333u) << 2u) | ((bits & 0xCCCCCCCCu) >> 2u);
				bits = ((bits & 0x0F0F0F0Fu) << 4u) | ((bits & 0xF0F0F0F0u) >> 4u);
				bits = ((bits & 0x00FF00FFu) << 8u) | ((bits & 0xFF00FF00u) >> 8u);
				return float(bits) * 2.3283064365386963e-10; // / 0x100000000
			}

			// Hammersley sequence
			vec2 hammersley(uint i, uint N) {
				return vec2(float(i) / float(N), radicalInverse_VdC(i));
			}

			// GGX VNDF importance sampling (Eric Heitz 2018)
			// "Sampling the GGX Distribution of Visible Normals"
			// https://jcgt.org/published/0007/04/01/
			vec3 importanceSampleGGX_VNDF(vec2 Xi, vec3 V, float roughness) {
				float alpha = roughness * roughness;

				// Section 4.1: Orthonormal basis
				vec3 T1 = vec3(1.0, 0.0, 0.0);
				vec3 T2 = cross(V, T1);

				// Section 4.2: Parameterization of projected area
				float r = sqrt(Xi.x);
				float phi = 2.0 * PI * Xi.y;
				float t1 = r * cos(phi);
				float t2 = r * sin(phi);
				float s = 0.5 * (1.0 + V.z);
				t2 = (1.0 - s) * sqrt(1.0 - t1 * t1) + s * t2;

				// Section 4.3: Reprojection onto hemisphere
				vec3 Nh = t1 * T1 + t2 * T2 + sqrt(max(0.0, 1.0 - t1 * t1 - t2 * t2)) * V;

				// Section 3.4: Transform back to ellipsoid configuration
				return normalize(vec3(alpha * Nh.x, alpha * Nh.y, max(0.0, Nh.z)));
			}

			void main() {
				vec3 N = normalize(vOutputDirection);
				vec3 V = N; // Assume view direction equals normal for pre-filtering

				vec3 prefilteredColor = vec3(0.0);
				float totalWeight = 0.0;

				// For very low roughness, just sample the environment directly
				if (roughness < 0.001) {
					gl_FragColor = vec4(bilinearCubeUV(envMap, N, mipInt), 1.0);
					return;
				}

				// Tangent space basis for VNDF sampling
				vec3 up = abs(N.z) < 0.999 ? vec3(0.0, 0.0, 1.0) : vec3(1.0, 0.0, 0.0);
				vec3 tangent = normalize(cross(up, N));
				vec3 bitangent = cross(N, tangent);

				for(uint i = 0u; i < uint(GGX_SAMPLES); i++) {
					vec2 Xi = hammersley(i, uint(GGX_SAMPLES));

					// For PMREM, V = N, so in tangent space V is always (0, 0, 1)
					vec3 H_tangent = importanceSampleGGX_VNDF(Xi, vec3(0.0, 0.0, 1.0), roughness);

					// Transform H back to world space
					vec3 H = normalize(tangent * H_tangent.x + bitangent * H_tangent.y + N * H_tangent.z);
					vec3 L = normalize(2.0 * dot(V, H) * H - V);

					float NdotL = max(dot(N, L), 0.0);

					if(NdotL > 0.0) {
						// Sample environment at fixed mip level
						// VNDF importance sampling handles the distribution filtering
						vec3 sampleColor = bilinearCubeUV(envMap, L, mipInt);

						// Weight by NdotL for the split-sum approximation
						// VNDF PDF naturally accounts for the visible microfacet distribution
						prefilteredColor += sampleColor * NdotL;
						totalWeight += NdotL;
					}
				}

				if (totalWeight > 0.0) {
					prefilteredColor = prefilteredColor / totalWeight;
				}

				gl_FragColor = vec4(prefilteredColor, 1.0);
			}
		`,blending:Mi,depthTest:!1,depthWrite:!1})}function vb(i,e,t){return new Vn({name:"SphericalGaussianBlur",defines:{SAMPLES:mb,CUBEUV_TEXEL_WIDTH:1/e,CUBEUV_TEXEL_HEIGHT:1/t,CUBEUV_MAX_MIP:`${i}.0`},uniforms:{envMap:{value:null},sigma:{value:0},mipInt:{value:0}},vertexShader:al(),fragmentShader:`

			precision highp float;
			precision highp int;

			varying vec3 vOutputDirection;

			uniform sampler2D envMap;
			uniform float sigma;
			uniform float mipInt;

			#define ENVMAP_TYPE_CUBE_UV
			#include <cube_uv_reflection_fragment>

			#define PI 3.14159265359
			#define GOLDEN_ANGLE 2.39996322973

			void main() {

				if ( sigma == 0.0 ) {

					gl_FragColor = vec4( bilinearCubeUV( envMap, vOutputDirection, mipInt ), 1.0 );
					return;

				}

				vec3 outputDirection = normalize( vOutputDirection );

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

					accumColor += weight * bilinearCubeUV( envMap, sampleDirection, mipInt );
					accumWeight += weight;

				}

				gl_FragColor = vec4( accumColor / accumWeight, 1.0 );

			}
		`,blending:Mi,depthTest:!1,depthWrite:!1})}function Of(){return new Vn({name:"EquirectangularToCubeUV",uniforms:{envMap:{value:null}},vertexShader:al(),fragmentShader:`

			precision mediump float;
			precision mediump int;

			varying vec3 vOutputDirection;

			uniform sampler2D envMap;

			#include <common>

			void main() {

				vec3 outputDirection = normalize( vOutputDirection );
				vec2 uv = equirectUv( outputDirection );

				gl_FragColor = vec4( texture2D ( envMap, uv ).rgb, 1.0 );

			}
		`,blending:Mi,depthTest:!1,depthWrite:!1})}function kf(){return new Vn({name:"CubemapToCubeUV",uniforms:{envMap:{value:null},flipEnvMap:{value:-1}},vertexShader:al(),fragmentShader:`

			precision mediump float;
			precision mediump int;

			uniform float flipEnvMap;

			varying vec3 vOutputDirection;

			uniform samplerCube envMap;

			void main() {

				gl_FragColor = textureCube( envMap, vec3( flipEnvMap * vOutputDirection.x, vOutputDirection.yz ) );

			}
		`,blending:Mi,depthTest:!1,depthWrite:!1})}function al(){return`

		precision mediump float;
		precision mediump int;

		attribute vec3 outputDirection;

		varying vec3 vOutputDirection;

		void main() {

			vOutputDirection = outputDirection;
			gl_Position = vec4( position, 1.0 );

		}
	`}var sl=class extends In{constructor(e=1,t={}){super(e,e,t),this.isWebGLCubeRenderTarget=!0;let n={width:e,height:e,depth:1},s=[n,n,n,n,n,n];this.texture=new fa(s),this._setTextureOptions(t),this.texture.isRenderTargetTexture=!0}fromEquirectangularTexture(e,t){this.texture.type=t.type,this.texture.colorSpace=t.colorSpace,this.texture.generateMipmaps=t.generateMipmaps,this.texture.minFilter=t.minFilter,this.texture.magFilter=t.magFilter;let n={uniforms:{tEquirect:{value:null}},vertexShader:`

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
			`},s=new si(5,5,5),r=new Vn({name:"CubemapFromEquirect",uniforms:Bs(n.uniforms),vertexShader:n.vertexShader,fragmentShader:n.fragmentShader,side:gn,blending:Mi});r.uniforms.tEquirect.value=t;let a=new dt(s,r),o=t.minFilter;return t.minFilter===ai&&(t.minFilter=qt),new uc(1,10,this).update(e,a),t.minFilter=o,a.geometry.dispose(),a.material.dispose(),this}clear(e,t=!0,n=!0,s=!0){let r=e.getRenderTarget();for(let a=0;a<6;a++)e.setRenderTarget(this,a),e.clear(t,n,s);e.setRenderTarget(r)}};function yb(i){let e=new WeakMap,t=new WeakMap,n=null;function s(d,f=!1){return d==null?null:f?a(d):r(d)}function r(d){if(d&&d.isTexture){let f=d.mapping;if(f===pc||f===mc)if(e.has(d)){let m=e.get(d).texture;return o(m,d.mapping)}else{let m=d.image;if(m&&m.height>0){let b=new sl(m.height);return b.fromEquirectangularTexture(i,d),e.set(d,b),d.addEventListener("dispose",c),o(b.texture,d.mapping)}else return null}}return d}function a(d){if(d&&d.isTexture){let f=d.mapping,m=f===pc||f===mc,b=f===hs||f===Us;if(m||b){let g=t.get(d),p=g!==void 0?g.texture.pmremVersion:0;if(d.isRenderTargetTexture&&d.pmremVersion!==p)return n===null&&(n=new Or(i)),g=m?n.fromEquirectangular(d,g):n.fromCubemap(d,g),g.texture.pmremVersion=d.pmremVersion,t.set(d,g),g.texture;if(g!==void 0)return g.texture;{let v=d.image;return m&&v&&v.height>0||b&&v&&l(v)?(n===null&&(n=new Or(i)),g=m?n.fromEquirectangular(d):n.fromCubemap(d),g.texture.pmremVersion=d.pmremVersion,t.set(d,g),d.addEventListener("dispose",h),g.texture):null}}}return d}function o(d,f){return f===pc?d.mapping=hs:f===mc&&(d.mapping=Us),d}function l(d){let f=0,m=6;for(let b=0;b<m;b++)d[b]!==void 0&&f++;return f===m}function c(d){let f=d.target;f.removeEventListener("dispose",c);let m=e.get(f);m!==void 0&&(e.delete(f),m.dispose())}function h(d){let f=d.target;f.removeEventListener("dispose",h);let m=t.get(f);m!==void 0&&(t.delete(f),m.dispose())}function u(){e=new WeakMap,t=new WeakMap,n!==null&&(n.dispose(),n=null)}return{get:s,dispose:u}}function Mb(i){let e={};function t(n){if(e[n]!==void 0)return e[n];let s=i.getExtension(n);return e[n]=s,s}return{has:function(n){return t(n)!==null},init:function(){t("EXT_color_buffer_float"),t("WEBGL_clip_cull_distance"),t("OES_texture_float_linear"),t("EXT_color_buffer_half_float"),t("WEBGL_multisampled_render_to_texture"),t("WEBGL_render_shared_exponent")},get:function(n){let s=t(n);return s===null&&ys("WebGLRenderer: "+n+" extension not supported."),s}}}function Sb(i,e,t,n){let s={},r=new WeakMap;function a(u){let d=u.target;d.index!==null&&e.remove(d.index);for(let m in d.attributes)e.remove(d.attributes[m]);d.removeEventListener("dispose",a),delete s[d.id];let f=r.get(d);f&&(e.remove(f),r.delete(d)),n.releaseStatesOfGeometry(d),d.isInstancedBufferGeometry===!0&&delete d._maxInstanceCount,t.memory.geometries--}function o(u,d){return s[d.id]===!0||(d.addEventListener("dispose",a),s[d.id]=!0,t.memory.geometries++),d}function l(u){let d=u.attributes;for(let f in d)e.update(d[f],i.ARRAY_BUFFER)}function c(u){let d=[],f=u.index,m=u.attributes.position,b=0;if(m===void 0)return;if(f!==null){let v=f.array;b=f.version;for(let S=0,x=v.length;S<x;S+=3){let M=v[S+0],w=v[S+1],R=v[S+2];d.push(M,w,w,R,R,M)}}else{let v=m.array;b=m.version;for(let S=0,x=v.length/3-1;S<x;S+=3){let M=S+0,w=S+1,R=S+2;d.push(M,w,w,R,R,M)}}let g=new(m.count>=65535?ca:oa)(d,1);g.version=b;let p=r.get(u);p&&e.remove(p),r.set(u,g)}function h(u){let d=r.get(u);if(d){let f=u.index;f!==null&&d.version<f.version&&c(u)}else c(u);return r.get(u)}return{get:o,update:l,getWireframeAttribute:h}}function wb(i,e,t){let n;function s(u){n=u}let r,a;function o(u){r=u.type,a=u.bytesPerElement}function l(u,d){i.drawElements(n,d,r,u*a),t.update(d,n,1)}function c(u,d,f){f!==0&&(i.drawElementsInstanced(n,d,r,u*a,f),t.update(d,n,f))}function h(u,d,f){if(f===0)return;e.get("WEBGL_multi_draw").multiDrawElementsWEBGL(n,d,0,r,u,0,f);let b=0;for(let g=0;g<f;g++)b+=d[g];t.update(b,n,1)}this.setMode=s,this.setIndex=o,this.render=l,this.renderInstances=c,this.renderMultiDraw=h}function Tb(i){let e={geometries:0,textures:0},t={frame:0,calls:0,triangles:0,points:0,lines:0};function n(r,a,o){switch(t.calls++,a){case i.TRIANGLES:t.triangles+=o*(r/3);break;case i.LINES:t.lines+=o*(r/2);break;case i.LINE_STRIP:t.lines+=o*(r-1);break;case i.LINE_LOOP:t.lines+=o*r;break;case i.POINTS:t.points+=o*r;break;default:ut("WebGLInfo: Unknown draw mode:",a);break}}function s(){t.calls=0,t.triangles=0,t.points=0,t.lines=0}return{memory:e,render:t,programs:null,autoReset:!0,reset:s,update:n}}function Eb(i,e,t){let n=new WeakMap,s=new Lt;function r(a,o,l){let c=a.morphTargetInfluences,h=o.morphAttributes.position||o.morphAttributes.normal||o.morphAttributes.color,u=h!==void 0?h.length:0,d=n.get(o);if(d===void 0||d.count!==u){let E=function(){R.dispose(),n.delete(o),o.removeEventListener("dispose",E)};d!==void 0&&d.texture.dispose();let f=o.morphAttributes.position!==void 0,m=o.morphAttributes.normal!==void 0,b=o.morphAttributes.color!==void 0,g=o.morphAttributes.position||[],p=o.morphAttributes.normal||[],v=o.morphAttributes.color||[],S=0;f===!0&&(S=1),m===!0&&(S=2),b===!0&&(S=3);let x=o.attributes.position.count*S,M=1;x>e.maxTextureSize&&(M=Math.ceil(x/e.maxTextureSize),x=e.maxTextureSize);let w=new Float32Array(x*M*4*u),R=new aa(w,x,M,u);R.type=Hn,R.needsUpdate=!0;let y=S*4;for(let T=0;T<u;T++){let P=g[T],D=p[T],B=v[T],L=x*M*4*T;for(let U=0;U<P.count;U++){let K=U*y;f===!0&&(s.fromBufferAttribute(P,U),w[L+K+0]=s.x,w[L+K+1]=s.y,w[L+K+2]=s.z,w[L+K+3]=0),m===!0&&(s.fromBufferAttribute(D,U),w[L+K+4]=s.x,w[L+K+5]=s.y,w[L+K+6]=s.z,w[L+K+7]=0),b===!0&&(s.fromBufferAttribute(B,U),w[L+K+8]=s.x,w[L+K+9]=s.y,w[L+K+10]=s.z,w[L+K+11]=B.itemSize===4?s.w:1)}}d={count:u,texture:R,size:new Ee(x,M)},n.set(o,d),o.addEventListener("dispose",E)}if(a.isInstancedMesh===!0&&a.morphTexture!==null)l.getUniforms().setValue(i,"morphTexture",a.morphTexture,t);else{let f=0;for(let b=0;b<c.length;b++)f+=c[b];let m=o.morphTargetsRelative?1:1-f;l.getUniforms().setValue(i,"morphTargetBaseInfluence",m),l.getUniforms().setValue(i,"morphTargetInfluences",c)}l.getUniforms().setValue(i,"morphTargetsTexture",d.texture,t),l.getUniforms().setValue(i,"morphTargetsTextureSize",d.size)}return{update:r}}function Ab(i,e,t,n,s){let r=new WeakMap;function a(c){let h=s.render.frame,u=c.geometry,d=e.get(c,u);if(r.get(d)!==h&&(e.update(d),r.set(d,h)),c.isInstancedMesh&&(c.hasEventListener("dispose",l)===!1&&c.addEventListener("dispose",l),r.get(c)!==h&&(t.update(c.instanceMatrix,i.ARRAY_BUFFER),c.instanceColor!==null&&t.update(c.instanceColor,i.ARRAY_BUFFER),r.set(c,h))),c.isSkinnedMesh){let f=c.skeleton;r.get(f)!==h&&(f.update(),r.set(f,h))}return d}function o(){r=new WeakMap}function l(c){let h=c.target;h.removeEventListener("dispose",l),n.releaseStatesOfObject(h),t.remove(h.instanceMatrix),h.instanceColor!==null&&t.remove(h.instanceColor)}return{update:a,dispose:o}}var Rb={[Sh]:"LINEAR_TONE_MAPPING",[wh]:"REINHARD_TONE_MAPPING",[Th]:"CINEON_TONE_MAPPING",[Eh]:"ACES_FILMIC_TONE_MAPPING",[Rh]:"AGX_TONE_MAPPING",[Ch]:"NEUTRAL_TONE_MAPPING",[Ah]:"CUSTOM_TONE_MAPPING"};function Cb(i,e,t,n,s,r){let a=new In(e,t,{type:i,depthBuffer:s,stencilBuffer:r,samples:n?4:0,storeMultisampledDepthBuffer:!1,storeMultisampledStencilBuffer:!1,resolveDepthBuffer:!1,resolveStencilBuffer:!1}),o=null,l=null,c=new Vt;c.setAttribute("position",new Rt([-1,3,0,-1,-1,0,3,-1,0],3)),c.setAttribute("uv",new Rt([0,2,0,0,2,0],2));let h=new nc({uniforms:{tDiffuse:{value:null}},vertexShader:`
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
			}`,depthTest:!1,depthWrite:!1}),u=new dt(c,h),d=new as(-1,1,1,-1,0,1),f=null,m=null,b=!1,g,p=null,v=[],S=!1;this.setSize=function(x,M){a.setSize(x,M),o!==null&&o.setSize(x,M),l!==null&&l.setSize(x,M);for(let w=0;w<v.length;w++){let R=v[w];R.setSize&&R.setSize(x,M)}},this.setEffects=function(x){v=x,S=v.length>0&&v[0].isRenderPass===!0;let M=a.width,w=a.height;v.length>0&&o===null&&(o=new In(M,w,{type:ci,depthBuffer:!1,stencilBuffer:!1}),l=new In(M,w,{type:ci,depthBuffer:!1,stencilBuffer:!1}));for(let R=0;R<v.length;R++){let y=v[R];y.setSize&&y.setSize(M,w)}},this.begin=function(x,M){if(b||x.toneMapping===ri&&v.length===0)return!1;if(p=M,M!==null){let w=M.width,R=M.height;(a.width!==w||a.height!==R)&&this.setSize(w,R)}return S===!1&&x.setRenderTarget(a),g=x.toneMapping,x.toneMapping=ri,!0},this.hasRenderPass=function(){return S},this.end=function(x,M){x.toneMapping=g,b=!0;let w=a,R=o;for(let y=0;y<v.length;y++){let E=v[y];E.enabled!==!1&&(E.render(x,R,w,M),E.needsSwap!==!1&&(w=R,R=R===o?l:o))}if(f!==x.outputColorSpace||m!==x.toneMapping){f=x.outputColorSpace,m=x.toneMapping,h.defines={},vt.getTransfer(f)===Pt&&(h.defines.SRGB_TRANSFER="");let y=Rb[m];y&&(h.defines[y]=""),h.needsUpdate=!0}h.uniforms.tDiffuse.value=w.texture,x.setRenderTarget(p),x.render(u,d),p=null,b=!1},this.isCompositing=function(){return b},this.dispose=function(){a.dispose(),o!==null&&o.dispose(),l!==null&&l.dispose(),c.dispose(),h.dispose()}}var sp=new rn,$h=new ss(1,1),rp=new aa,ap=new qo,op=new fa,Bf=[],zf=[],Gf=new Float32Array(16),Vf=new Float32Array(9),Hf=new Float32Array(4);function kr(i,e,t){let n=i[0];if(n<=0||n>0)return i;let s=e*t,r=Bf[s];if(r===void 0&&(r=new Float32Array(s),Bf[s]=r),e!==0){n.toArray(r,0);for(let a=1,o=0;a!==e;++a)o+=t,i[a].toArray(r,o)}return r}function hn(i,e){if(i.length!==e.length)return!1;for(let t=0,n=i.length;t<n;t++)if(i[t]!==e[t])return!1;return!0}function un(i,e){for(let t=0,n=e.length;t<n;t++)i[t]=e[t]}function ol(i,e){let t=zf[e];t===void 0&&(t=new Int32Array(e),zf[e]=t);for(let n=0;n!==e;++n)t[n]=i.allocateTextureUnit();return t}function Pb(i,e){let t=this.cache;t[0]!==e&&(i.uniform1f(this.addr,e),t[0]=e)}function Ib(i,e){let t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y)&&(i.uniform2f(this.addr,e.x,e.y),t[0]=e.x,t[1]=e.y);else{if(hn(t,e))return;i.uniform2fv(this.addr,e),un(t,e)}}function Db(i,e){let t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y||t[2]!==e.z)&&(i.uniform3f(this.addr,e.x,e.y,e.z),t[0]=e.x,t[1]=e.y,t[2]=e.z);else if(e.r!==void 0)(t[0]!==e.r||t[1]!==e.g||t[2]!==e.b)&&(i.uniform3f(this.addr,e.r,e.g,e.b),t[0]=e.r,t[1]=e.g,t[2]=e.b);else{if(hn(t,e))return;i.uniform3fv(this.addr,e),un(t,e)}}function Lb(i,e){let t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y||t[2]!==e.z||t[3]!==e.w)&&(i.uniform4f(this.addr,e.x,e.y,e.z,e.w),t[0]=e.x,t[1]=e.y,t[2]=e.z,t[3]=e.w);else{if(hn(t,e))return;i.uniform4fv(this.addr,e),un(t,e)}}function Nb(i,e){let t=this.cache,n=e.elements;if(n===void 0){if(hn(t,e))return;i.uniformMatrix2fv(this.addr,!1,e),un(t,e)}else{if(hn(t,n))return;Hf.set(n),i.uniformMatrix2fv(this.addr,!1,Hf),un(t,n)}}function Fb(i,e){let t=this.cache,n=e.elements;if(n===void 0){if(hn(t,e))return;i.uniformMatrix3fv(this.addr,!1,e),un(t,e)}else{if(hn(t,n))return;Vf.set(n),i.uniformMatrix3fv(this.addr,!1,Vf),un(t,n)}}function Ub(i,e){let t=this.cache,n=e.elements;if(n===void 0){if(hn(t,e))return;i.uniformMatrix4fv(this.addr,!1,e),un(t,e)}else{if(hn(t,n))return;Gf.set(n),i.uniformMatrix4fv(this.addr,!1,Gf),un(t,n)}}function Ob(i,e){let t=this.cache;t[0]!==e&&(i.uniform1i(this.addr,e),t[0]=e)}function kb(i,e){let t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y)&&(i.uniform2i(this.addr,e.x,e.y),t[0]=e.x,t[1]=e.y);else{if(hn(t,e))return;i.uniform2iv(this.addr,e),un(t,e)}}function Bb(i,e){let t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y||t[2]!==e.z)&&(i.uniform3i(this.addr,e.x,e.y,e.z),t[0]=e.x,t[1]=e.y,t[2]=e.z);else{if(hn(t,e))return;i.uniform3iv(this.addr,e),un(t,e)}}function zb(i,e){let t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y||t[2]!==e.z||t[3]!==e.w)&&(i.uniform4i(this.addr,e.x,e.y,e.z,e.w),t[0]=e.x,t[1]=e.y,t[2]=e.z,t[3]=e.w);else{if(hn(t,e))return;i.uniform4iv(this.addr,e),un(t,e)}}function Gb(i,e){let t=this.cache;t[0]!==e&&(i.uniform1ui(this.addr,e),t[0]=e)}function Vb(i,e){let t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y)&&(i.uniform2ui(this.addr,e.x,e.y),t[0]=e.x,t[1]=e.y);else{if(hn(t,e))return;i.uniform2uiv(this.addr,e),un(t,e)}}function Hb(i,e){let t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y||t[2]!==e.z)&&(i.uniform3ui(this.addr,e.x,e.y,e.z),t[0]=e.x,t[1]=e.y,t[2]=e.z);else{if(hn(t,e))return;i.uniform3uiv(this.addr,e),un(t,e)}}function Wb(i,e){let t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y||t[2]!==e.z||t[3]!==e.w)&&(i.uniform4ui(this.addr,e.x,e.y,e.z,e.w),t[0]=e.x,t[1]=e.y,t[2]=e.z,t[3]=e.w);else{if(hn(t,e))return;i.uniform4uiv(this.addr,e),un(t,e)}}function jb(i,e,t){let n=this.cache,s=t.allocateTextureUnit();n[0]!==s&&(i.uniform1i(this.addr,s),n[0]=s);let r;this.type===i.SAMPLER_2D_SHADOW?($h.compareFunction=t.isReversedDepthBuffer()?tl:el,r=$h):r=sp,t.setTexture2D(e||r,s)}function qb(i,e,t){let n=this.cache,s=t.allocateTextureUnit();n[0]!==s&&(i.uniform1i(this.addr,s),n[0]=s),t.setTexture3D(e||ap,s)}function Xb(i,e,t){let n=this.cache,s=t.allocateTextureUnit();n[0]!==s&&(i.uniform1i(this.addr,s),n[0]=s),t.setTextureCube(e||op,s)}function Kb(i,e,t){let n=this.cache,s=t.allocateTextureUnit();n[0]!==s&&(i.uniform1i(this.addr,s),n[0]=s),t.setTexture2DArray(e||rp,s)}function Yb(i){switch(i){case 5126:return Pb;case 35664:return Ib;case 35665:return Db;case 35666:return Lb;case 35674:return Nb;case 35675:return Fb;case 35676:return Ub;case 5124:case 35670:return Ob;case 35667:case 35671:return kb;case 35668:case 35672:return Bb;case 35669:case 35673:return zb;case 5125:return Gb;case 36294:return Vb;case 36295:return Hb;case 36296:return Wb;case 35678:case 36198:case 36298:case 36306:case 35682:return jb;case 35679:case 36299:case 36307:return qb;case 35680:case 36300:case 36308:case 36293:return Xb;case 36289:case 36303:case 36311:case 36292:return Kb}}function Jb(i,e){i.uniform1fv(this.addr,e)}function Zb(i,e){let t=kr(e,this.size,2);i.uniform2fv(this.addr,t)}function $b(i,e){let t=kr(e,this.size,3);i.uniform3fv(this.addr,t)}function Qb(i,e){let t=kr(e,this.size,4);i.uniform4fv(this.addr,t)}function ex(i,e){let t=kr(e,this.size,4);i.uniformMatrix2fv(this.addr,!1,t)}function tx(i,e){let t=kr(e,this.size,9);i.uniformMatrix3fv(this.addr,!1,t)}function nx(i,e){let t=kr(e,this.size,16);i.uniformMatrix4fv(this.addr,!1,t)}function ix(i,e){i.uniform1iv(this.addr,e)}function sx(i,e){i.uniform2iv(this.addr,e)}function rx(i,e){i.uniform3iv(this.addr,e)}function ax(i,e){i.uniform4iv(this.addr,e)}function ox(i,e){i.uniform1uiv(this.addr,e)}function cx(i,e){i.uniform2uiv(this.addr,e)}function lx(i,e){i.uniform3uiv(this.addr,e)}function hx(i,e){i.uniform4uiv(this.addr,e)}function ux(i,e,t){let n=this.cache,s=e.length,r=ol(t,s);hn(n,r)||(i.uniform1iv(this.addr,r),un(n,r));let a;this.type===i.SAMPLER_2D_SHADOW?a=$h:a=sp;for(let o=0;o!==s;++o)t.setTexture2D(e[o]||a,r[o])}function dx(i,e,t){let n=this.cache,s=e.length,r=ol(t,s);hn(n,r)||(i.uniform1iv(this.addr,r),un(n,r));for(let a=0;a!==s;++a)t.setTexture3D(e[a]||ap,r[a])}function fx(i,e,t){let n=this.cache,s=e.length,r=ol(t,s);hn(n,r)||(i.uniform1iv(this.addr,r),un(n,r));for(let a=0;a!==s;++a)t.setTextureCube(e[a]||op,r[a])}function px(i,e,t){let n=this.cache,s=e.length,r=ol(t,s);hn(n,r)||(i.uniform1iv(this.addr,r),un(n,r));for(let a=0;a!==s;++a)t.setTexture2DArray(e[a]||rp,r[a])}function mx(i){switch(i){case 5126:return Jb;case 35664:return Zb;case 35665:return $b;case 35666:return Qb;case 35674:return ex;case 35675:return tx;case 35676:return nx;case 5124:case 35670:return ix;case 35667:case 35671:return sx;case 35668:case 35672:return rx;case 35669:case 35673:return ax;case 5125:return ox;case 36294:return cx;case 36295:return lx;case 36296:return hx;case 35678:case 36198:case 36298:case 36306:case 35682:return ux;case 35679:case 36299:case 36307:return dx;case 35680:case 36300:case 36308:case 36293:return fx;case 36289:case 36303:case 36311:case 36292:return px}}var Qh=class{constructor(e,t,n){this.id=e,this.addr=n,this.cache=[],this.type=t.type,this.setValue=Yb(t.type)}},eu=class{constructor(e,t,n){this.id=e,this.addr=n,this.cache=[],this.type=t.type,this.size=t.size,this.setValue=mx(t.type)}},tu=class{constructor(e){this.id=e,this.seq=[],this.map={}}setValue(e,t,n){let s=this.seq;for(let r=0,a=s.length;r!==a;++r){let o=s[r];o.setValue(e,t[o.id],n)}}},Jh=/(\w+)(\])?(\[|\.)?/g;function Wf(i,e){i.seq.push(e),i.map[e.id]=e}function gx(i,e,t){let n=i.name,s=n.length;for(Jh.lastIndex=0;;){let r=Jh.exec(n),a=Jh.lastIndex,o=r[1],l=r[2]==="]",c=r[3];if(l&&(o=o|0),c===void 0||c==="["&&a+2===s){Wf(t,c===void 0?new Qh(o,i,e):new eu(o,i,e));break}else{let u=t.map[o];u===void 0&&(u=new tu(o),Wf(t,u)),t=u}}}var Ur=class{constructor(e,t){this.seq=[],this.map={};let n=e.getProgramParameter(t,e.ACTIVE_UNIFORMS);for(let a=0;a<n;++a){let o=e.getActiveUniform(t,a),l=e.getUniformLocation(t,o.name);gx(o,l,this)}let s=[],r=[];for(let a of this.seq)a.type===e.SAMPLER_2D_SHADOW||a.type===e.SAMPLER_CUBE_SHADOW||a.type===e.SAMPLER_2D_ARRAY_SHADOW?s.push(a):r.push(a);s.length>0&&(this.seq=s.concat(r))}setValue(e,t,n,s){let r=this.map[t];r!==void 0&&r.setValue(e,n,s)}setOptional(e,t,n){let s=t[n];s!==void 0&&this.setValue(e,n,s)}static upload(e,t,n,s){for(let r=0,a=t.length;r!==a;++r){let o=t[r],l=n[o.id];l.needsUpdate!==!1&&o.setValue(e,l.value,s)}}static seqWithValue(e,t){let n=[];for(let s=0,r=e.length;s!==r;++s){let a=e[s];a.id in t&&n.push(a)}return n}};function jf(i,e,t){let n=i.createShader(e);return i.shaderSource(n,t),i.compileShader(n),n}var _x=37297,bx=0;function xx(i,e){let t=i.split(`
`),n=[],s=Math.max(e-6,0),r=Math.min(e+6,t.length);for(let a=s;a<r;a++){let o=a+1;n.push(`${o===e?">":" "} ${o}: ${t[a]}`)}return n.join(`
`)}var qf=new pt;function vx(i){vt._getMatrix(qf,vt.workingColorSpace,i);let e=`mat3( ${qf.elements.map(t=>t.toFixed(4))} )`;switch(vt.getTransfer(i)){case sa:return[e,"LinearTransferOETF"];case Pt:return[e,"sRGBTransferOETF"];default:return st("WebGLProgram: Unsupported color space: ",i),[e,"LinearTransferOETF"]}}function Xf(i,e,t){let n=i.getShaderParameter(e,i.COMPILE_STATUS),r=(i.getShaderInfoLog(e)||"").trim();if(n&&r==="")return"";let a=/ERROR: 0:(\d+)/.exec(r);if(a){let o=parseInt(a[1]);return t.toUpperCase()+`

`+r+`

`+xx(i.getShaderSource(e),o)}else return r}function yx(i,e){let t=vx(e);return[`vec4 ${i}( vec4 value ) {`,`	return ${t[1]}( vec4( value.rgb * ${t[0]}, value.a ) );`,"}"].join(`
`)}var Mx={[Sh]:"Linear",[wh]:"Reinhard",[Th]:"Cineon",[Eh]:"ACESFilmic",[Rh]:"AgX",[Ch]:"Neutral",[Ah]:"Custom"};function Sx(i,e){let t=Mx[e];return t===void 0?(st("WebGLProgram: Unsupported toneMapping:",e),"vec3 "+i+"( vec3 color ) { return LinearToneMapping( color ); }"):"vec3 "+i+"( vec3 color ) { return "+t+"ToneMapping( color ); }"}var il=new z;function wx(){vt.getLuminanceCoefficients(il);let i=il.x.toFixed(4),e=il.y.toFixed(4),t=il.z.toFixed(4);return["float luminance( const in vec3 rgb ) {",`	const vec3 weights = vec3( ${i}, ${e}, ${t} );`,"	return dot( weights, rgb );","}"].join(`
`)}function Tx(i){return[i.extensionClipCullDistance?"#extension GL_ANGLE_clip_cull_distance : require":"",i.extensionMultiDraw?"#extension GL_ANGLE_multi_draw : require":""].filter(Ka).join(`
`)}function Ex(i){let e=[];for(let t in i){let n=i[t];n!==!1&&e.push("#define "+t+" "+n)}return e.join(`
`)}function Ax(i,e){let t={},n=i.getProgramParameter(e,i.ACTIVE_ATTRIBUTES);for(let s=0;s<n;s++){let r=i.getActiveAttrib(e,s),a=r.name,o=1;r.type===i.FLOAT_MAT2&&(o=2),r.type===i.FLOAT_MAT3&&(o=3),r.type===i.FLOAT_MAT4&&(o=4),t[a]={type:r.type,location:i.getAttribLocation(e,a),locationSize:o}}return t}function Ka(i){return i!==""}function Kf(i,e){let t=e.numSpotLightShadows+e.numSpotLightMaps-e.numSpotLightShadowsWithMaps;return i.replace(/NUM_SUN_LIGHTS/g,e.numSunLights).replace(/NUM_DIR_LIGHTS/g,e.numDirLights).replace(/NUM_SPOT_LIGHTS/g,e.numSpotLights).replace(/NUM_SPOT_LIGHT_MAPS/g,e.numSpotLightMaps).replace(/NUM_SPOT_LIGHT_COORDS/g,t).replace(/NUM_RECT_AREA_LIGHTS/g,e.numRectAreaLights).replace(/NUM_POINT_LIGHTS/g,e.numPointLights).replace(/NUM_HEMI_LIGHTS/g,e.numHemiLights).replace(/NUM_SUN_LIGHT_SHADOWS/g,e.numSunLightShadows).replace(/NUM_DIR_LIGHT_SHADOWS/g,e.numDirLightShadows).replace(/NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS/g,e.numSpotLightShadowsWithMaps).replace(/NUM_SPOT_LIGHT_SHADOWS/g,e.numSpotLightShadows).replace(/NUM_POINT_LIGHT_SHADOWS/g,e.numPointLightShadows)}function Yf(i,e){return i.replace(/NUM_CLIPPING_PLANES/g,e.numClippingPlanes).replace(/UNION_CLIPPING_PLANES/g,e.numClippingPlanes-e.numClipIntersection)}var Rx=/^[ \t]*#include +<([\w\d./]+)>/gm;function nu(i){return i.replace(Rx,Px)}var Cx=new Map;function Px(i,e){let t=bt[e];if(t===void 0){let n=Cx.get(e);if(n!==void 0)t=bt[n],st('WebGLRenderer: Shader chunk "%s" has been deprecated. Use "%s" instead.',e,n);else throw new Error("THREE.WebGLProgram: Can not resolve #include <"+e+">")}return nu(t)}var Ix=/#pragma unroll_loop_start\s+for\s*\(\s*int\s+i\s*=\s*(\d+)\s*;\s*i\s*<\s*(\d+)\s*;\s*i\s*\+\+\s*\)\s*{([\s\S]+?)}\s+#pragma unroll_loop_end/g;function Jf(i){return i.replace(Ix,Dx)}function Dx(i,e,t,n){let s="";for(let r=parseInt(e);r<parseInt(t);r++)s+=n.replace(/\[\s*i\s*\]/g,"[ "+r+" ]").replace(/UNROLLED_LOOP_INDEX/g,r);return s}function Zf(i){let e=`precision ${i.precision} float;
	precision ${i.precision} int;
	precision ${i.precision} sampler2D;
	precision ${i.precision} samplerCube;
	precision ${i.precision} sampler3D;
	precision ${i.precision} sampler2DArray;
	precision ${i.precision} sampler2DShadow;
	precision ${i.precision} samplerCubeShadow;
	precision ${i.precision} sampler2DArrayShadow;
	precision ${i.precision} isampler2D;
	precision ${i.precision} isampler3D;
	precision ${i.precision} isamplerCube;
	precision ${i.precision} isampler2DArray;
	precision ${i.precision} usampler2D;
	precision ${i.precision} usampler3D;
	precision ${i.precision} usamplerCube;
	precision ${i.precision} usampler2DArray;
	`;return i.precision==="highp"?e+=`
#define HIGH_PRECISION`:i.precision==="mediump"?e+=`
#define MEDIUM_PRECISION`:i.precision==="lowp"&&(e+=`
#define LOW_PRECISION`),e}var Lx={[Ua]:"SHADOWMAP_TYPE_PCF",[Cr]:"SHADOWMAP_TYPE_VSM"};function Nx(i){return Lx[i.shadowMapType]||"SHADOWMAP_TYPE_BASIC"}var Fx={[hs]:"ENVMAP_TYPE_CUBE",[Us]:"ENVMAP_TYPE_CUBE",[Oa]:"ENVMAP_TYPE_CUBE_UV"};function Ux(i){return i.envMap===!1?"ENVMAP_TYPE_CUBE":Fx[i.envMapMode]||"ENVMAP_TYPE_CUBE"}var Ox={[Us]:"ENVMAP_MODE_REFRACTION"};function kx(i){return i.envMap===!1?"ENVMAP_MODE_REFLECTION":Ox[i.envMapMode]||"ENVMAP_MODE_REFLECTION"}var Bx={[fc]:"ENVMAP_BLENDING_MULTIPLY",[hf]:"ENVMAP_BLENDING_MIX",[uf]:"ENVMAP_BLENDING_ADD"};function zx(i){return i.envMap===!1?"ENVMAP_BLENDING_NONE":Bx[i.combine]||"ENVMAP_BLENDING_NONE"}function Gx(i){let e=i.envMapCubeUVHeight;if(e===null)return null;let t=Math.log2(e)-2,n=1/e;return{texelWidth:1/(3*Math.max(Math.pow(2,t),112)),texelHeight:n,maxMip:t}}function Vx(i,e,t,n){let s=i.getContext(),r=t.defines,a=t.vertexShader,o=t.fragmentShader,l=Nx(t),c=Ux(t),h=kx(t),u=zx(t),d=Gx(t),f=Tx(t),m=Ex(r),b=s.createProgram(),g,p,v=t.glslVersion?"#version "+t.glslVersion+`
`:"";t.isRawShaderMaterial?(g=["#define SHADER_TYPE "+t.shaderType,"#define SHADER_NAME "+t.shaderName,m].filter(Ka).join(`
`),g.length>0&&(g+=`
`),p=["#define SHADER_TYPE "+t.shaderType,"#define SHADER_NAME "+t.shaderName,m].filter(Ka).join(`
`),p.length>0&&(p+=`
`)):(g=[Zf(t),"#define SHADER_TYPE "+t.shaderType,"#define SHADER_NAME "+t.shaderName,m,t.extensionClipCullDistance?"#define USE_CLIP_DISTANCE":"",t.batching?"#define USE_BATCHING":"",t.batchingColor?"#define USE_BATCHING_COLOR":"",t.instancing?"#define USE_INSTANCING":"",t.instancingColor?"#define USE_INSTANCING_COLOR":"",t.instancingMorph?"#define USE_INSTANCING_MORPH":"",t.useFog&&t.fog?"#define USE_FOG":"",t.useFog&&t.fogExp2?"#define FOG_EXP2":"",t.map?"#define USE_MAP":"",t.envMap?"#define USE_ENVMAP":"",t.envMap?"#define "+h:"",t.lightMap?"#define USE_LIGHTMAP":"",t.aoMap?"#define USE_AOMAP":"",t.bumpMap?"#define USE_BUMPMAP":"",t.normalMap?"#define USE_NORMALMAP":"",t.normalMapObjectSpace?"#define USE_NORMALMAP_OBJECTSPACE":"",t.normalMapTangentSpace?"#define USE_NORMALMAP_TANGENTSPACE":"",t.displacementMap?"#define USE_DISPLACEMENTMAP":"",t.emissiveMap?"#define USE_EMISSIVEMAP":"",t.anisotropy?"#define USE_ANISOTROPY":"",t.anisotropyMap?"#define USE_ANISOTROPYMAP":"",t.clearcoatMap?"#define USE_CLEARCOATMAP":"",t.clearcoatRoughnessMap?"#define USE_CLEARCOAT_ROUGHNESSMAP":"",t.clearcoatNormalMap?"#define USE_CLEARCOAT_NORMALMAP":"",t.iridescenceMap?"#define USE_IRIDESCENCEMAP":"",t.iridescenceThicknessMap?"#define USE_IRIDESCENCE_THICKNESSMAP":"",t.specularMap?"#define USE_SPECULARMAP":"",t.specularColorMap?"#define USE_SPECULAR_COLORMAP":"",t.specularIntensityMap?"#define USE_SPECULAR_INTENSITYMAP":"",t.roughnessMap?"#define USE_ROUGHNESSMAP":"",t.metalnessMap?"#define USE_METALNESSMAP":"",t.alphaMap?"#define USE_ALPHAMAP":"",t.alphaHash?"#define USE_ALPHAHASH":"",t.transmission?"#define USE_TRANSMISSION":"",t.transmissionMap?"#define USE_TRANSMISSIONMAP":"",t.thicknessMap?"#define USE_THICKNESSMAP":"",t.sheenColorMap?"#define USE_SHEEN_COLORMAP":"",t.sheenRoughnessMap?"#define USE_SHEEN_ROUGHNESSMAP":"",t.mapUv?"#define MAP_UV "+t.mapUv:"",t.alphaMapUv?"#define ALPHAMAP_UV "+t.alphaMapUv:"",t.lightMapUv?"#define LIGHTMAP_UV "+t.lightMapUv:"",t.aoMapUv?"#define AOMAP_UV "+t.aoMapUv:"",t.emissiveMapUv?"#define EMISSIVEMAP_UV "+t.emissiveMapUv:"",t.bumpMapUv?"#define BUMPMAP_UV "+t.bumpMapUv:"",t.normalMapUv?"#define NORMALMAP_UV "+t.normalMapUv:"",t.displacementMapUv?"#define DISPLACEMENTMAP_UV "+t.displacementMapUv:"",t.metalnessMapUv?"#define METALNESSMAP_UV "+t.metalnessMapUv:"",t.roughnessMapUv?"#define ROUGHNESSMAP_UV "+t.roughnessMapUv:"",t.anisotropyMapUv?"#define ANISOTROPYMAP_UV "+t.anisotropyMapUv:"",t.clearcoatMapUv?"#define CLEARCOATMAP_UV "+t.clearcoatMapUv:"",t.clearcoatNormalMapUv?"#define CLEARCOAT_NORMALMAP_UV "+t.clearcoatNormalMapUv:"",t.clearcoatRoughnessMapUv?"#define CLEARCOAT_ROUGHNESSMAP_UV "+t.clearcoatRoughnessMapUv:"",t.iridescenceMapUv?"#define IRIDESCENCEMAP_UV "+t.iridescenceMapUv:"",t.iridescenceThicknessMapUv?"#define IRIDESCENCE_THICKNESSMAP_UV "+t.iridescenceThicknessMapUv:"",t.sheenColorMapUv?"#define SHEEN_COLORMAP_UV "+t.sheenColorMapUv:"",t.sheenRoughnessMapUv?"#define SHEEN_ROUGHNESSMAP_UV "+t.sheenRoughnessMapUv:"",t.specularMapUv?"#define SPECULARMAP_UV "+t.specularMapUv:"",t.specularColorMapUv?"#define SPECULAR_COLORMAP_UV "+t.specularColorMapUv:"",t.specularIntensityMapUv?"#define SPECULAR_INTENSITYMAP_UV "+t.specularIntensityMapUv:"",t.transmissionMapUv?"#define TRANSMISSIONMAP_UV "+t.transmissionMapUv:"",t.thicknessMapUv?"#define THICKNESSMAP_UV "+t.thicknessMapUv:"",t.vertexTangents&&t.flatShading===!1?"#define USE_TANGENT":"",t.vertexNormals?"#define HAS_NORMAL":"",t.vertexColors?"#define USE_COLOR":"",t.vertexAlphas?"#define USE_COLOR_ALPHA":"",t.vertexUv1s?"#define USE_UV1":"",t.vertexUv2s?"#define USE_UV2":"",t.vertexUv3s?"#define USE_UV3":"",t.pointsUvs?"#define USE_POINTS_UV":"",t.flatShading?"#define FLAT_SHADED":"",t.skinning?"#define USE_SKINNING":"",t.morphTargets?"#define USE_MORPHTARGETS":"",t.morphNormals&&t.flatShading===!1?"#define USE_MORPHNORMALS":"",t.morphColors?"#define USE_MORPHCOLORS":"",t.morphTargetsCount>0?"#define MORPHTARGETS_TEXTURE_STRIDE "+t.morphTextureStride:"",t.morphTargetsCount>0?"#define MORPHTARGETS_COUNT "+t.morphTargetsCount:"",t.doubleSided?"#define DOUBLE_SIDED":"",t.flipSided?"#define FLIP_SIDED":"",t.shadowMapEnabled?"#define USE_SHADOWMAP":"",t.shadowMapEnabled?"#define "+l:"",t.sizeAttenuation?"#define USE_SIZEATTENUATION":"",t.numLightProbes>0?"#define USE_LIGHT_PROBES":"",t.logarithmicDepthBuffer?"#define USE_LOGARITHMIC_DEPTH_BUFFER":"",t.reversedDepthBuffer?"#define USE_REVERSED_DEPTH_BUFFER":"","uniform mat4 modelMatrix;","uniform mat4 modelViewMatrix;","uniform mat4 projectionMatrix;","uniform mat4 viewMatrix;","uniform mat3 normalMatrix;","uniform vec3 cameraPosition;","uniform bool isOrthographic;","#ifdef USE_INSTANCING","	attribute mat4 instanceMatrix;","#endif","#ifdef USE_INSTANCING_COLOR","	attribute vec3 instanceColor;","#endif","#ifdef USE_INSTANCING_MORPH","	uniform sampler2D morphTexture;","#endif","attribute vec3 position;","attribute vec3 normal;","attribute vec2 uv;","#ifdef USE_UV1","	attribute vec2 uv1;","#endif","#ifdef USE_UV2","	attribute vec2 uv2;","#endif","#ifdef USE_UV3","	attribute vec2 uv3;","#endif","#ifdef USE_TANGENT","	attribute vec4 tangent;","#endif","#if defined( USE_COLOR_ALPHA )","	attribute vec4 color;","#elif defined( USE_COLOR )","	attribute vec3 color;","#endif","#ifdef USE_SKINNING","	attribute vec4 skinIndex;","	attribute vec4 skinWeight;","#endif",`
`].filter(Ka).join(`
`),p=[Zf(t),"#define SHADER_TYPE "+t.shaderType,"#define SHADER_NAME "+t.shaderName,m,t.useFog&&t.fog?"#define USE_FOG":"",t.useFog&&t.fogExp2?"#define FOG_EXP2":"",t.alphaToCoverage?"#define ALPHA_TO_COVERAGE":"",t.map?"#define USE_MAP":"",t.matcap?"#define USE_MATCAP":"",t.envMap?"#define USE_ENVMAP":"",t.envMap?"#define "+c:"",t.envMap?"#define "+h:"",t.envMap?"#define "+u:"",d?"#define CUBEUV_TEXEL_WIDTH "+d.texelWidth:"",d?"#define CUBEUV_TEXEL_HEIGHT "+d.texelHeight:"",d?"#define CUBEUV_MAX_MIP "+d.maxMip+".0":"",t.lightMap?"#define USE_LIGHTMAP":"",t.aoMap?"#define USE_AOMAP":"",t.bumpMap?"#define USE_BUMPMAP":"",t.normalMap?"#define USE_NORMALMAP":"",t.normalMapObjectSpace?"#define USE_NORMALMAP_OBJECTSPACE":"",t.normalMapTangentSpace?"#define USE_NORMALMAP_TANGENTSPACE":"",t.packedNormalMap?"#define USE_PACKED_NORMALMAP":"",t.emissiveMap?"#define USE_EMISSIVEMAP":"",t.anisotropy?"#define USE_ANISOTROPY":"",t.anisotropyMap?"#define USE_ANISOTROPYMAP":"",t.clearcoat?"#define USE_CLEARCOAT":"",t.clearcoatMap?"#define USE_CLEARCOATMAP":"",t.clearcoatRoughnessMap?"#define USE_CLEARCOAT_ROUGHNESSMAP":"",t.clearcoatNormalMap?"#define USE_CLEARCOAT_NORMALMAP":"",t.dispersion?"#define USE_DISPERSION":"",t.retroreflection?"#define USE_RETROREFLECTION":"",t.iridescence?"#define USE_IRIDESCENCE":"",t.iridescenceMap?"#define USE_IRIDESCENCEMAP":"",t.iridescenceThicknessMap?"#define USE_IRIDESCENCE_THICKNESSMAP":"",t.specularMap?"#define USE_SPECULARMAP":"",t.specularColorMap?"#define USE_SPECULAR_COLORMAP":"",t.specularIntensityMap?"#define USE_SPECULAR_INTENSITYMAP":"",t.roughnessMap?"#define USE_ROUGHNESSMAP":"",t.metalnessMap?"#define USE_METALNESSMAP":"",t.alphaMap?"#define USE_ALPHAMAP":"",t.alphaTest?"#define USE_ALPHATEST":"",t.alphaHash?"#define USE_ALPHAHASH":"",t.sheen?"#define USE_SHEEN":"",t.sheenColorMap?"#define USE_SHEEN_COLORMAP":"",t.sheenRoughnessMap?"#define USE_SHEEN_ROUGHNESSMAP":"",t.transmission?"#define USE_TRANSMISSION":"",t.transmissionMap?"#define USE_TRANSMISSIONMAP":"",t.thicknessMap?"#define USE_THICKNESSMAP":"",t.vertexTangents&&t.flatShading===!1?"#define USE_TANGENT":"",t.vertexColors||t.instancingColor?"#define USE_COLOR":"",t.vertexAlphas||t.batchingColor?"#define USE_COLOR_ALPHA":"",t.vertexUv1s?"#define USE_UV1":"",t.vertexUv2s?"#define USE_UV2":"",t.vertexUv3s?"#define USE_UV3":"",t.pointsUvs?"#define USE_POINTS_UV":"",t.gradientMap?"#define USE_GRADIENTMAP":"",t.flatShading?"#define FLAT_SHADED":"",t.doubleSided?"#define DOUBLE_SIDED":"",t.flipSided?"#define FLIP_SIDED":"",t.shadowMapEnabled?"#define USE_SHADOWMAP":"",t.shadowMapEnabled?"#define "+l:"",t.premultipliedAlpha?"#define PREMULTIPLIED_ALPHA":"",t.numLightProbes>0?"#define USE_LIGHT_PROBES":"",t.numLightProbeGrids>0?"#define USE_LIGHT_PROBES_GRID":"",t.decodeVideoTexture?"#define DECODE_VIDEO_TEXTURE":"",t.decodeVideoTextureEmissive?"#define DECODE_VIDEO_TEXTURE_EMISSIVE":"",t.logarithmicDepthBuffer?"#define USE_LOGARITHMIC_DEPTH_BUFFER":"",t.reversedDepthBuffer?"#define USE_REVERSED_DEPTH_BUFFER":"","uniform mat4 viewMatrix;","uniform vec3 cameraPosition;","uniform bool isOrthographic;",t.toneMapping!==ri?"#define TONE_MAPPING":"",t.toneMapping!==ri?bt.tonemapping_pars_fragment:"",t.toneMapping!==ri?Sx("toneMapping",t.toneMapping):"",t.dithering?"#define DITHERING":"",t.opaque?"#define OPAQUE":"",bt.colorspace_pars_fragment,yx("linearToOutputTexel",t.outputColorSpace),wx(),t.useDepthPacking?"#define DEPTH_PACKING "+t.depthPacking:"",`
`].filter(Ka).join(`
`)),a=nu(a),a=Kf(a,t),a=Yf(a,t),o=nu(o),o=Kf(o,t),o=Yf(o,t),a=Jf(a),o=Jf(o),t.isRawShaderMaterial!==!0&&(v=`#version 300 es
`,g=[f,"#define attribute in","#define varying out","#define texture2D texture"].join(`
`)+`
`+g,p=["#define varying in",t.glslVersion===Bh?"":"layout(location = 0) out highp vec4 pc_fragColor;",t.glslVersion===Bh?"":"#define gl_FragColor pc_fragColor","#define gl_FragDepthEXT gl_FragDepth","#define texture2D texture","#define textureCube texture","#define texture2DProj textureProj","#define texture2DLodEXT textureLod","#define texture2DProjLodEXT textureProjLod","#define textureCubeLodEXT textureLod","#define texture2DGradEXT textureGrad","#define texture2DProjGradEXT textureProjGrad","#define textureCubeGradEXT textureGrad"].join(`
`)+`
`+p);let S=v+g+a,x=v+p+o,M=jf(s,s.VERTEX_SHADER,S),w=jf(s,s.FRAGMENT_SHADER,x);s.attachShader(b,M),s.attachShader(b,w),t.index0AttributeName!==void 0?s.bindAttribLocation(b,0,t.index0AttributeName):t.hasPositionAttribute===!0&&s.bindAttribLocation(b,0,"position"),s.linkProgram(b);function R(P){if(i.debug.checkShaderErrors){let D=s.getProgramInfoLog(b)||"",B=s.getShaderInfoLog(M)||"",L=s.getShaderInfoLog(w)||"",U=D.trim(),K=B.trim(),X=L.trim(),se=!0,O=!0;if(s.getProgramParameter(b,s.LINK_STATUS)===!1)if(se=!1,typeof i.debug.onShaderError=="function")i.debug.onShaderError(s,b,M,w);else{let H=Xf(s,M,"vertex"),ae=Xf(s,w,"fragment");ut("WebGLProgram: Shader Error "+s.getError()+" - VALIDATE_STATUS "+s.getProgramParameter(b,s.VALIDATE_STATUS)+`

Material Name: `+P.name+`
Material Type: `+P.type+`

Program Info Log: `+U+`
`+H+`
`+ae)}else U!==""?st("WebGLProgram: Program Info Log:",U):(K===""||X==="")&&(O=!1);O&&(P.diagnostics={runnable:se,programLog:U,vertexShader:{log:K,prefix:g},fragmentShader:{log:X,prefix:p}})}s.deleteShader(M),s.deleteShader(w),y=new Ur(s,b),E=Ax(s,b)}let y;this.getUniforms=function(){return y===void 0&&R(this),y};let E;this.getAttributes=function(){return E===void 0&&R(this),E};let T=t.rendererExtensionParallelShaderCompile===!1;return this.isReady=function(){return T===!1&&(T=s.getProgramParameter(b,_x)),T},this.destroy=function(){n.releaseStatesOfProgram(this),s.deleteProgram(b),this.program=void 0},this.type=t.shaderType,this.name=t.shaderName,this.id=bx++,this.cacheKey=e,this.usedTimes=1,this.program=b,this.vertexShader=M,this.fragmentShader=w,this}var Hx=0,iu=class{constructor(){this.shaderCache=new Map,this.materialCache=new Map}update(e,t,n){let s=this._getShaderCacheForMaterial(e);return s.has(t)===!1&&(s.add(t),t.usedTimes++),s.has(n)===!1&&(s.add(n),n.usedTimes++),this}remove(e){let t=this.materialCache.get(e);for(let n of t)n.usedTimes--,n.usedTimes===0&&this.shaderCache.delete(n.code);return this.materialCache.delete(e),this}getVertexShaderStage(e){return this._getShaderStage(e.vertexShader)}getFragmentShaderStage(e){return this._getShaderStage(e.fragmentShader)}dispose(){this.shaderCache.clear(),this.materialCache.clear()}_getShaderCacheForMaterial(e){let t=this.materialCache,n=t.get(e);return n===void 0&&(n=new Set,t.set(e,n)),n}_getShaderStage(e){let t=this.shaderCache,n=t.get(e);return n===void 0&&(n=new su(e),t.set(e,n)),n}},su=class{constructor(e){this.id=Hx++,this.code=e,this.usedTimes=0}};function Wx(i){return i===ds||i===Va||i===Ha}function jx(i,e,t,n,s,r){let a=new fr,o=new iu,l=new Set,c=[],h=new Map,u=n.logarithmicDepthBuffer,d=n.precision,f={MeshDepthMaterial:"depth",MeshDistanceMaterial:"distance",MeshNormalMaterial:"normal",MeshBasicMaterial:"basic",MeshLambertMaterial:"lambert",MeshPhongMaterial:"phong",MeshToonMaterial:"toon",MeshStandardMaterial:"physical",MeshPhysicalMaterial:"physical",MeshMatcapMaterial:"matcap",LineBasicMaterial:"basic",LineDashedMaterial:"dashed",PointsMaterial:"points",ShadowMaterial:"shadow",SpriteMaterial:"sprite"};function m(y){return l.add(y),y===0?"uv":`uv${y}`}function b(y,E,T,P,D,B){let L=P.fog,U=D.geometry,K=y.isMeshStandardMaterial||y.isMeshLambertMaterial||y.isMeshPhongMaterial?P.environment:null,X=y.isMeshStandardMaterial||y.isMeshLambertMaterial&&!y.envMap||y.isMeshPhongMaterial&&!y.envMap,se=e.get(y.envMap||K,X),O=se&&se.mapping===Oa?se.image.height:null,H=f[y.type];y.precision!==null&&(d=n.getMaxPrecision(y.precision),d!==y.precision&&st("WebGLProgram.getParameters:",y.precision,"not supported, using",d,"instead."));let ae=U.morphAttributes.position||U.morphAttributes.normal||U.morphAttributes.color,Ae=ae!==void 0?ae.length:0,we=0;U.morphAttributes.position!==void 0&&(we=1),U.morphAttributes.normal!==void 0&&(we=2),U.morphAttributes.color!==void 0&&(we=3);let je,Ve,ht,ie;if(H){let at=wi[H];je=at.vertexShader,Ve=at.fragmentShader}else{je=y.vertexShader,Ve=y.fragmentShader;let at=o.getVertexShaderStage(y),tt=o.getFragmentShaderStage(y);o.update(y,at,tt),ht=at.id,ie=tt.id}let fe=i.getRenderTarget(),Ne=i.state.buffers.depth.getReversed(),Q=D.isInstancedMesh===!0,te=D.isBatchedMesh===!0,be=!!y.map,Ie=!!y.matcap,ee=!!se,ue=!!y.aoMap,ce=!!y.lightMap,re=!!y.bumpMap&&y.wireframe===!1,ve=!!y.normalMap,De=!!y.displacementMap,ye=!!y.emissiveMap,Be=!!y.metalnessMap,$e=!!y.roughnessMap,F=y.anisotropy>0,mt=y.clearcoat>0,ct=y.dispersion>0,I=y.retroreflectivity>0,_=y.iridescence>0,C=y.sheen>0,N=y.transmission>0,V=F&&!!y.anisotropyMap,Y=mt&&!!y.clearcoatMap,$=mt&&!!y.clearcoatNormalMap,J=mt&&!!y.clearcoatRoughnessMap,oe=_&&!!y.iridescenceMap,le=_&&!!y.iridescenceThicknessMap,Re=C&&!!y.sheenColorMap,ge=C&&!!y.sheenRoughnessMap,_e=!!y.specularMap,Fe=!!y.specularColorMap,ke=!!y.specularIntensityMap,We=N&&!!y.transmissionMap,G=N&&!!y.thicknessMap,Le=!!y.gradientMap,de=!!y.alphaMap,W=y.alphaTest>0,pe=!!y.alphaHash,Z=!!y.extensions,Se=ri;y.toneMapped&&(fe===null||fe.isXRRenderTarget===!0)&&(Se=i.toneMapping);let me={shaderID:H,shaderType:y.type,shaderName:y.name,vertexShader:je,fragmentShader:Ve,defines:y.defines,customVertexShaderID:ht,customFragmentShaderID:ie,isRawShaderMaterial:y.isRawShaderMaterial===!0,glslVersion:y.glslVersion,precision:d,batching:te,batchingColor:te&&D._colorsTexture!==null,instancing:Q,instancingColor:Q&&D.instanceColor!==null,instancingMorph:Q&&D.morphTexture!==null,outputColorSpace:fe===null?i.outputColorSpace:fe.isXRRenderTarget===!0?fe.texture.colorSpace:vt.workingColorSpace,alphaToCoverage:!!y.alphaToCoverage,map:be,matcap:Ie,envMap:ee,envMapMode:ee&&se.mapping,envMapCubeUVHeight:O,aoMap:ue,lightMap:ce,bumpMap:re,normalMap:ve,displacementMap:De,emissiveMap:ye,normalMapObjectSpace:ve&&y.normalMapType===mf,normalMapTangentSpace:ve&&y.normalMapType===ja,packedNormalMap:ve&&y.normalMapType===ja&&Wx(y.normalMap.format),metalnessMap:Be,roughnessMap:$e,anisotropy:F,anisotropyMap:V,clearcoat:mt,clearcoatMap:Y,clearcoatNormalMap:$,clearcoatRoughnessMap:J,dispersion:ct,retroreflection:I,iridescence:_,iridescenceMap:oe,iridescenceThicknessMap:le,sheen:C,sheenColorMap:Re,sheenRoughnessMap:ge,specularMap:_e,specularColorMap:Fe,specularIntensityMap:ke,transmission:N,transmissionMap:We,thicknessMap:G,gradientMap:Le,opaque:y.transparent===!1&&y.blending===ls&&y.alphaToCoverage===!1,alphaMap:de,alphaTest:W,alphaHash:pe,combine:y.combine,mapUv:be&&m(y.map.channel),aoMapUv:ue&&m(y.aoMap.channel),lightMapUv:ce&&m(y.lightMap.channel),bumpMapUv:re&&m(y.bumpMap.channel),normalMapUv:ve&&m(y.normalMap.channel),displacementMapUv:De&&m(y.displacementMap.channel),emissiveMapUv:ye&&m(y.emissiveMap.channel),metalnessMapUv:Be&&m(y.metalnessMap.channel),roughnessMapUv:$e&&m(y.roughnessMap.channel),anisotropyMapUv:V&&m(y.anisotropyMap.channel),clearcoatMapUv:Y&&m(y.clearcoatMap.channel),clearcoatNormalMapUv:$&&m(y.clearcoatNormalMap.channel),clearcoatRoughnessMapUv:J&&m(y.clearcoatRoughnessMap.channel),iridescenceMapUv:oe&&m(y.iridescenceMap.channel),iridescenceThicknessMapUv:le&&m(y.iridescenceThicknessMap.channel),sheenColorMapUv:Re&&m(y.sheenColorMap.channel),sheenRoughnessMapUv:ge&&m(y.sheenRoughnessMap.channel),specularMapUv:_e&&m(y.specularMap.channel),specularColorMapUv:Fe&&m(y.specularColorMap.channel),specularIntensityMapUv:ke&&m(y.specularIntensityMap.channel),transmissionMapUv:We&&m(y.transmissionMap.channel),thicknessMapUv:G&&m(y.thicknessMap.channel),alphaMapUv:de&&m(y.alphaMap.channel),vertexTangents:!!U.attributes.tangent&&(ve||F),vertexNormals:!!U.attributes.normal,vertexColors:y.vertexColors,vertexAlphas:y.vertexColors===!0&&!!U.attributes.color&&U.attributes.color.itemSize===4,pointsUvs:D.isPoints===!0&&!!U.attributes.uv&&(be||de),fog:!!L,useFog:y.fog===!0,fogExp2:!!L&&L.isFogExp2,flatShading:y.wireframe===!1&&(y.flatShading===!0||U.attributes.normal===void 0&&ve===!1&&(y.isMeshLambertMaterial||y.isMeshPhongMaterial||y.isMeshStandardMaterial||y.isMeshPhysicalMaterial)),sizeAttenuation:y.sizeAttenuation===!0,logarithmicDepthBuffer:u,reversedDepthBuffer:Ne,skinning:D.isSkinnedMesh===!0,hasPositionAttribute:U.attributes.position!==void 0,morphTargets:U.morphAttributes.position!==void 0,morphNormals:U.morphAttributes.normal!==void 0,morphColors:U.morphAttributes.color!==void 0,morphTargetsCount:Ae,morphTextureStride:we,numSunLights:E.sun.length,numDirLights:E.directional.length,numPointLights:E.point.length,numSpotLights:E.spot.length,numSpotLightMaps:E.spotLightMap.length,numRectAreaLights:E.rectArea.length,numHemiLights:E.hemi.length,numSunLightShadows:E.sunShadowMap.length,numDirLightShadows:E.directionalShadowMap.length,numPointLightShadows:E.pointShadowMap.length,numSpotLightShadows:E.spotShadowMap.length,numSpotLightShadowsWithMaps:E.numSpotLightShadowsWithMaps,numLightProbes:E.numLightProbes,numLightProbeGrids:B.length,numClippingPlanes:r.numPlanes,numClipIntersection:r.numIntersection,dithering:y.dithering,shadowMapEnabled:i.shadowMap.enabled&&T.length>0,shadowMapType:i.shadowMap.type,toneMapping:Se,decodeVideoTexture:be&&y.map.isVideoTexture===!0&&vt.getTransfer(y.map.colorSpace)===Pt,decodeVideoTextureEmissive:ye&&y.emissiveMap.isVideoTexture===!0&&vt.getTransfer(y.emissiveMap.colorSpace)===Pt,premultipliedAlpha:y.premultipliedAlpha,doubleSided:y.side===Mn,flipSided:y.side===gn,useDepthPacking:y.depthPacking>=0,depthPacking:y.depthPacking||0,index0AttributeName:y.index0AttributeName,extensionClipCullDistance:Z&&y.extensions.clipCullDistance===!0&&t.has("WEBGL_clip_cull_distance"),extensionMultiDraw:(Z&&y.extensions.multiDraw===!0||te)&&t.has("WEBGL_multi_draw"),rendererExtensionParallelShaderCompile:t.has("KHR_parallel_shader_compile"),customProgramCacheKey:y.customProgramCacheKey()};return me.vertexUv1s=l.has(1),me.vertexUv2s=l.has(2),me.vertexUv3s=l.has(3),l.clear(),me}function g(y){let E=[];if(y.shaderID?E.push(y.shaderID):(E.push(y.customVertexShaderID),E.push(y.customFragmentShaderID)),y.defines!==void 0)for(let T in y.defines)E.push(T),E.push(y.defines[T]);return y.isRawShaderMaterial===!1&&(p(E,y),v(E,y),E.push(i.outputColorSpace)),E.push(y.customProgramCacheKey),E.join()}function p(y,E){y.push(E.precision),y.push(E.outputColorSpace),y.push(E.envMapMode),y.push(E.envMapCubeUVHeight),y.push(E.mapUv),y.push(E.alphaMapUv),y.push(E.lightMapUv),y.push(E.aoMapUv),y.push(E.bumpMapUv),y.push(E.normalMapUv),y.push(E.displacementMapUv),y.push(E.emissiveMapUv),y.push(E.metalnessMapUv),y.push(E.roughnessMapUv),y.push(E.anisotropyMapUv),y.push(E.clearcoatMapUv),y.push(E.clearcoatNormalMapUv),y.push(E.clearcoatRoughnessMapUv),y.push(E.iridescenceMapUv),y.push(E.iridescenceThicknessMapUv),y.push(E.sheenColorMapUv),y.push(E.sheenRoughnessMapUv),y.push(E.specularMapUv),y.push(E.specularColorMapUv),y.push(E.specularIntensityMapUv),y.push(E.transmissionMapUv),y.push(E.thicknessMapUv),y.push(E.combine),y.push(E.fogExp2),y.push(E.sizeAttenuation),y.push(E.morphTargetsCount),y.push(E.morphAttributeCount),y.push(E.numSunLights),y.push(E.numDirLights),y.push(E.numPointLights),y.push(E.numSpotLights),y.push(E.numSpotLightMaps),y.push(E.numHemiLights),y.push(E.numRectAreaLights),y.push(E.numSunLightShadows),y.push(E.numDirLightShadows),y.push(E.numPointLightShadows),y.push(E.numSpotLightShadows),y.push(E.numSpotLightShadowsWithMaps),y.push(E.numLightProbes),y.push(E.shadowMapType),y.push(E.toneMapping),y.push(E.numClippingPlanes),y.push(E.numClipIntersection),y.push(E.depthPacking)}function v(y,E){a.disableAll(),E.instancing&&a.enable(0),E.instancingColor&&a.enable(1),E.instancingMorph&&a.enable(2),E.matcap&&a.enable(3),E.envMap&&a.enable(4),E.normalMapObjectSpace&&a.enable(5),E.normalMapTangentSpace&&a.enable(6),E.clearcoat&&a.enable(7),E.iridescence&&a.enable(8),E.alphaTest&&a.enable(9),E.vertexColors&&a.enable(10),E.vertexAlphas&&a.enable(11),E.vertexUv1s&&a.enable(12),E.vertexUv2s&&a.enable(13),E.vertexUv3s&&a.enable(14),E.vertexTangents&&a.enable(15),E.anisotropy&&a.enable(16),E.alphaHash&&a.enable(17),E.batching&&a.enable(18),E.dispersion&&a.enable(19),E.retroreflection&&a.enable(24),E.batchingColor&&a.enable(20),E.gradientMap&&a.enable(21),E.packedNormalMap&&a.enable(22),E.vertexNormals&&a.enable(23),y.push(a.mask),a.disableAll(),E.fog&&a.enable(0),E.useFog&&a.enable(1),E.flatShading&&a.enable(2),E.logarithmicDepthBuffer&&a.enable(3),E.reversedDepthBuffer&&a.enable(4),E.skinning&&a.enable(5),E.morphTargets&&a.enable(6),E.morphNormals&&a.enable(7),E.morphColors&&a.enable(8),E.premultipliedAlpha&&a.enable(9),E.shadowMapEnabled&&a.enable(10),E.doubleSided&&a.enable(11),E.flipSided&&a.enable(12),E.useDepthPacking&&a.enable(13),E.dithering&&a.enable(14),E.transmission&&a.enable(15),E.sheen&&a.enable(16),E.opaque&&a.enable(17),E.pointsUvs&&a.enable(18),E.decodeVideoTexture&&a.enable(19),E.decodeVideoTextureEmissive&&a.enable(20),E.alphaToCoverage&&a.enable(21),E.numLightProbeGrids>0&&a.enable(22),E.hasPositionAttribute&&a.enable(23),y.push(a.mask)}function S(y){let E=f[y.type],T;if(E){let P=wi[E];T=Df.clone(P.uniforms)}else T=y.uniforms;return T}function x(y,E){let T=h.get(E);return T!==void 0?++T.usedTimes:(T=new Vx(i,E,y,s),c.push(T),h.set(E,T)),T}function M(y){if(--y.usedTimes===0){let E=c.indexOf(y);c[E]=c[c.length-1],c.pop(),h.delete(y.cacheKey),y.destroy()}}function w(y){o.remove(y)}function R(){o.dispose()}return{getParameters:b,getProgramCacheKey:g,getUniforms:S,acquireProgram:x,releaseProgram:M,releaseShaderCache:w,programs:c,dispose:R}}function qx(){let i=new WeakMap;function e(a){return i.has(a)}function t(a){let o=i.get(a);return o===void 0&&(o={},i.set(a,o)),o}function n(a){i.delete(a)}function s(a,o,l){i.get(a)[o]=l}function r(){i=new WeakMap}return{has:e,get:t,remove:n,update:s,dispose:r}}function Xx(i,e){return i.groupOrder!==e.groupOrder?i.groupOrder-e.groupOrder:i.renderOrder!==e.renderOrder?i.renderOrder-e.renderOrder:i.material.id!==e.material.id?i.material.id-e.material.id:i.materialVariant!==e.materialVariant?i.materialVariant-e.materialVariant:i.z!==e.z?i.z-e.z:i.id-e.id}function $f(i,e){return i.groupOrder!==e.groupOrder?i.groupOrder-e.groupOrder:i.renderOrder!==e.renderOrder?i.renderOrder-e.renderOrder:i.z!==e.z?e.z-i.z:i.id-e.id}function Qf(){let i=[],e=0,t=[],n=[],s=[];function r(){e=0,t.length=0,n.length=0,s.length=0}function a(d){let f=0;return d.isInstancedMesh&&(f+=2),d.isSkinnedMesh&&(f+=1),f}function o(d,f,m,b,g,p){let v=i[e];return v===void 0?(v={id:d.id,object:d,geometry:f,material:m,materialVariant:a(d),groupOrder:b,renderOrder:d.renderOrder,z:g,group:p},i[e]=v):(v.id=d.id,v.object=d,v.geometry=f,v.material=m,v.materialVariant=a(d),v.groupOrder=b,v.renderOrder=d.renderOrder,v.z=g,v.group=p),e++,v}function l(d,f,m,b,g,p,v){v.reversedDepth===!0&&(g=-g);let S=o(d,f,m,b,g,p);m.transmission>0?n.push(S):m.transparent===!0?s.push(S):t.push(S)}function c(d,f,m,b,g,p){let v=o(d,f,m,b,g,p);m.transmission>0?n.unshift(v):m.transparent===!0?s.unshift(v):t.unshift(v)}function h(d,f){t.length>1&&t.sort(d||Xx),n.length>1&&n.sort(f||$f),s.length>1&&s.sort(f||$f)}function u(){for(let d=e,f=i.length;d<f;d++){let m=i[d];if(m.id===null)break;m.id=null,m.object=null,m.geometry=null,m.material=null,m.group=null}}return{opaque:t,transmissive:n,transparent:s,init:r,push:l,unshift:c,finish:u,sort:h}}function Kx(){let i=new WeakMap;function e(n,s){let r=i.get(n),a;return r===void 0?(a=new Qf,i.set(n,[a])):s>=r.length?(a=new Qf,r.push(a)):a=r[s],a}function t(){i=new WeakMap}return{get:e,dispose:t}}function Yx(){let i={};return{get:function(e){if(i[e.id]!==void 0)return i[e.id];let t;switch(e.type){case"SunLight":case"DirectionalLight":t={direction:new z,color:new rt};break;case"SpotLight":t={position:new z,direction:new z,color:new rt,distance:0,coneCos:0,penumbraCos:0,decay:0};break;case"PointLight":t={position:new z,color:new rt,distance:0,decay:0};break;case"HemisphereLight":t={direction:new z,skyColor:new rt,groundColor:new rt};break;case"RectAreaLight":t={color:new rt,position:new z,halfWidth:new z,halfHeight:new z};break}return i[e.id]=t,t}}}function Jx(){let i={};return{get:function(e){if(i[e.id]!==void 0)return i[e.id];let t;switch(e.type){case"SunLight":case"DirectionalLight":t={shadowIntensity:1,shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new Ee};break;case"SpotLight":t={shadowIntensity:1,shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new Ee};break;case"PointLight":t={shadowIntensity:1,shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new Ee,shadowCameraNear:1,shadowCameraFar:1e3};break}return i[e.id]=t,t}}}var Zx=0;function $x(i,e){return(e.castShadow?2:0)-(i.castShadow?2:0)+(e.map?1:0)-(i.map?1:0)}function Qx(i){let e=new Yx,t=Jx(),n={version:0,hash:{sunLength:-1,directionalLength:-1,pointLength:-1,spotLength:-1,rectAreaLength:-1,hemiLength:-1,numSunShadows:-1,numDirectionalShadows:-1,numPointShadows:-1,numSpotShadows:-1,numSpotMaps:-1,numLightProbes:-1},ambient:[0,0,0],probe:[],sun:[],sunShadow:[],sunShadowMap:[],sunShadowMatrix:[],sunShadowCascade:[],directional:[],directionalShadow:[],directionalShadowMap:[],directionalShadowMatrix:[],spot:[],spotLightMap:[],spotShadow:[],spotShadowMap:[],spotLightMatrix:[],rectArea:[],rectAreaLTC1:null,rectAreaLTC2:null,point:[],pointShadow:[],pointShadowMap:[],pointShadowMatrix:[],hemi:[],numSpotLightShadowsWithMaps:0,numLightProbes:0};for(let c=0;c<9;c++)n.probe.push(new z);let s=new z,r=new gt,a=new gt;function o(c){let h=0,u=0,d=0;for(let D=0;D<9;D++)n.probe[D].set(0,0,0);let f=0,m=0,b=0,g=0,p=0,v=0,S=0,x=0,M=0,w=0,R=0,y=0,E=0,T=0;c.sort($x);for(let D=0,B=c.length;D<B;D++){let L=c[D],U=L.color,K=L.intensity,X=L.distance,se=null;if(L.shadow&&L.shadow.map&&(L.shadow.map.texture.format===ds?se=L.shadow.map.texture:se=L.shadow.map.depthTexture||L.shadow.map.texture),L.isAmbientLight)h+=U.r*K,u+=U.g*K,d+=U.b*K;else if(L.isLightProbe){for(let O=0;O<9;O++)n.probe[O].addScaledVector(L.sh.coefficients[O],K);T++}else if(L.isSunLight){let O=e.get(L);if(O.color.copy(L.color).multiplyScalar(L.intensity),L.castShadow){let H=L.shadow,ae=t.get(L);ae.shadowIntensity=H.intensity,ae.shadowBias=H.bias,ae.shadowNormalBias=H.normalBias,ae.shadowRadius=H.radius,ae.shadowMapSize.copy(H.mapSize).multiply(H.getFrameExtents()),n.sunShadow[m]=ae,n.sunShadowMap[m]=se;let Ae=H.getViewportCount();for(let we=0;we<Ae;we++)n.sunShadowMatrix[b+we]=H.getMatrix(we),n.sunShadowCascade[b+we]=H._cascadeData[we];b+=Ae,m++}n.sun[f]=O,f++}else if(L.isDirectionalLight){let O=e.get(L);if(O.color.copy(L.color).multiplyScalar(L.intensity),L.castShadow){let H=L.shadow,ae=t.get(L);ae.shadowIntensity=H.intensity,ae.shadowBias=H.bias,ae.shadowNormalBias=H.normalBias,ae.shadowRadius=H.radius,ae.shadowMapSize=H.mapSize,n.directionalShadow[g]=ae,n.directionalShadowMap[g]=se,n.directionalShadowMatrix[g]=L.shadow.matrix,M++}n.directional[g]=O,g++}else if(L.isSpotLight){let O=e.get(L);O.position.setFromMatrixPosition(L.matrixWorld),O.color.copy(U).multiplyScalar(K),O.distance=X,O.coneCos=Math.cos(L.angle),O.penumbraCos=Math.cos(L.angle*(1-L.penumbra)),O.decay=L.decay,n.spot[v]=O;let H=L.shadow;if(L.map&&(n.spotLightMap[y]=L.map,y++,H.updateMatrices(L),L.castShadow&&E++),n.spotLightMatrix[v]=H.matrix,L.castShadow){let ae=t.get(L);ae.shadowIntensity=H.intensity,ae.shadowBias=H.bias,ae.shadowNormalBias=H.normalBias,ae.shadowRadius=H.radius,ae.shadowMapSize=H.mapSize,n.spotShadow[v]=ae,n.spotShadowMap[v]=se,R++}v++}else if(L.isRectAreaLight){let O=e.get(L);O.color.copy(U).multiplyScalar(K),O.halfWidth.set(L.width*.5,0,0),O.halfHeight.set(0,L.height*.5,0),n.rectArea[S]=O,S++}else if(L.isPointLight){let O=e.get(L);if(O.color.copy(L.color).multiplyScalar(L.intensity),O.distance=L.distance,O.decay=L.decay,L.castShadow){let H=L.shadow,ae=t.get(L);ae.shadowIntensity=H.intensity,ae.shadowBias=H.bias,ae.shadowNormalBias=H.normalBias,ae.shadowRadius=H.radius,ae.shadowMapSize=H.mapSize,ae.shadowCameraNear=H.camera.near,ae.shadowCameraFar=H.camera.far,n.pointShadow[p]=ae,n.pointShadowMap[p]=se,n.pointShadowMatrix[p]=L.shadow.matrix,w++}n.point[p]=O,p++}else if(L.isHemisphereLight){let O=e.get(L);O.skyColor.copy(L.color).multiplyScalar(K),O.groundColor.copy(L.groundColor).multiplyScalar(K),n.hemi[x]=O,x++}}S>0&&(i.has("OES_texture_float_linear")===!0?(n.rectAreaLTC1=Ge.LTC_FLOAT_1,n.rectAreaLTC2=Ge.LTC_FLOAT_2):(n.rectAreaLTC1=Ge.LTC_HALF_1,n.rectAreaLTC2=Ge.LTC_HALF_2)),n.ambient[0]=h,n.ambient[1]=u,n.ambient[2]=d;let P=n.hash;(P.sunLength!==f||P.directionalLength!==g||P.pointLength!==p||P.spotLength!==v||P.rectAreaLength!==S||P.hemiLength!==x||P.numSunShadows!==m||P.numDirectionalShadows!==M||P.numPointShadows!==w||P.numSpotShadows!==R||P.numSpotMaps!==y||P.numLightProbes!==T)&&(n.sun.length=f,n.directional.length=g,n.spot.length=v,n.rectArea.length=S,n.point.length=p,n.hemi.length=x,n.sunShadow.length=m,n.sunShadowMap.length=m,n.sunShadowMatrix.length=b,n.sunShadowCascade.length=b,n.directionalShadow.length=M,n.directionalShadowMap.length=M,n.directionalShadowMatrix.length=M,n.pointShadow.length=w,n.pointShadowMap.length=w,n.pointShadowMatrix.length=w,n.spotShadow.length=R,n.spotShadowMap.length=R,n.spotLightMatrix.length=R+y-E,n.spotLightMap.length=y,n.numSpotLightShadowsWithMaps=E,n.numLightProbes=T,P.sunLength=f,P.directionalLength=g,P.pointLength=p,P.spotLength=v,P.rectAreaLength=S,P.hemiLength=x,P.numSunShadows=m,P.numDirectionalShadows=M,P.numPointShadows=w,P.numSpotShadows=R,P.numSpotMaps=y,P.numLightProbes=T,n.version=Zx++)}function l(c,h){let u=0,d=0,f=0,m=0,b=0,g=0,p=h.matrixWorldInverse;for(let v=0,S=c.length;v<S;v++){let x=c[v];if(x.isSunLight){let M=n.sun[u];M.direction.setFromMatrixPosition(x.matrixWorld),M.direction.transformDirection(p),u++}else if(x.isDirectionalLight){let M=n.directional[d];M.direction.setFromMatrixPosition(x.matrixWorld),s.setFromMatrixPosition(x.target.matrixWorld),M.direction.sub(s),M.direction.transformDirection(p),d++}else if(x.isSpotLight){let M=n.spot[m];M.position.setFromMatrixPosition(x.matrixWorld),M.position.applyMatrix4(p),M.direction.setFromMatrixPosition(x.matrixWorld),s.setFromMatrixPosition(x.target.matrixWorld),M.direction.sub(s),M.direction.transformDirection(p),m++}else if(x.isRectAreaLight){let M=n.rectArea[b];M.position.setFromMatrixPosition(x.matrixWorld),M.position.applyMatrix4(p),a.identity(),r.copy(x.matrixWorld),r.premultiply(p),a.extractRotation(r),M.halfWidth.set(x.width*.5,0,0),M.halfHeight.set(0,x.height*.5,0),M.halfWidth.applyMatrix4(a),M.halfHeight.applyMatrix4(a),b++}else if(x.isPointLight){let M=n.point[f];M.position.setFromMatrixPosition(x.matrixWorld),M.position.applyMatrix4(p),f++}else if(x.isHemisphereLight){let M=n.hemi[g];M.direction.setFromMatrixPosition(x.matrixWorld),M.direction.transformDirection(p),g++}}}return{setup:o,setupView:l,state:n}}function ep(i){let e=new Qx(i),t=[],n=[],s=[];function r(d){u.camera=d,t.length=0,n.length=0,s.length=0}function a(d){t.push(d)}function o(d){n.push(d)}function l(d){s.push(d)}function c(){e.setup(t)}function h(d){e.setupView(t,d)}let u={lightsArray:t,shadowsArray:n,lightProbeGridArray:s,camera:null,lights:e,transmissionRenderTarget:{},textureUnits:0};return{init:r,state:u,setupLights:c,setupLightsView:h,pushLight:a,pushShadow:o,pushLightProbeGrid:l}}function ev(i){let e=new WeakMap;function t(s,r=0){let a=e.get(s),o;return a===void 0?(o=new ep(i),e.set(s,[o])):r>=a.length?(o=new ep(i),a.push(o)):o=a[r],o}function n(){e=new WeakMap}return{get:t,dispose:n}}var tv=`void main() {
	gl_Position = vec4( position, 1.0 );
}`,nv=`uniform sampler2D shadow_pass;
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
}`,iv=[new z(1,0,0),new z(-1,0,0),new z(0,1,0),new z(0,-1,0),new z(0,0,1),new z(0,0,-1)],sv=[new z(0,-1,0),new z(0,-1,0),new z(0,0,1),new z(0,0,-1),new z(0,-1,0),new z(0,-1,0)],tp=new gt,Xa=new z,Zh=new z;function rv(i,e,t){let n=new br,s=new Ee,r=new Ee,a=new Lt,o=new ic,l=new sc,c={},h=t.maxTextureSize,u={[yi]:gn,[gn]:yi,[Mn]:Mn},d=new Vn({defines:{VSM_SAMPLES:8},uniforms:{shadow_pass:{value:null},resolution:{value:new Ee},radius:{value:4}},vertexShader:tv,fragmentShader:nv}),f=d.clone();f.defines.HORIZONTAL_PASS=1;let m=new Vt;m.setAttribute("position",new cn(new Float32Array([-1,-1,.5,3,-1,.5,-1,3,.5]),3));let b=new dt(m,d),g=this;this.enabled=!1,this.autoUpdate=!0,this.needsUpdate=!1,this.type=Ua;let p=this.type;this.render=function(w,R,y){if(g.enabled===!1||g.autoUpdate===!1&&g.needsUpdate===!1||w.length===0)return;this.type===Wd&&(st("WebGLShadowMap: PCFSoftShadowMap has been removed. Using PCFShadowMap instead."),this.type=Ua);let E=i.getRenderTarget(),T=i.getActiveCubeFace(),P=i.getActiveMipmapLevel(),D=i.state;D.setBlending(Mi),D.buffers.depth.getReversed()===!0?D.buffers.color.setClear(0,0,0,0):D.buffers.color.setClear(1,1,1,1),D.buffers.depth.setTest(!0),D.setScissorTest(!1);let B=p!==this.type;B&&R.traverse(function(L){L.material&&(Array.isArray(L.material)?L.material.forEach(U=>U.needsUpdate=!0):L.material.needsUpdate=!0)});for(let L=0,U=w.length;L<U;L++){let K=w[L],X=K.shadow;if(X===void 0){st("WebGLShadowMap:",K,"has no shadow.");continue}if(X.autoUpdate===!1&&X.needsUpdate===!1)continue;s.copy(X.mapSize);let se=X.getFrameExtents();s.multiply(se),r.copy(X.mapSize),(s.x>h||s.y>h)&&(s.x>h&&(r.x=Math.floor(h/se.x),s.x=r.x*se.x,X.mapSize.x=r.x),s.y>h&&(r.y=Math.floor(h/se.y),s.y=r.y*se.y,X.mapSize.y=r.y));let O=i.state.buffers.depth.getReversed();if(X.camera._reversedDepth=O,X.map===null||B===!0){if(X.map!==null&&(X.map.depthTexture!==null&&(X.map.depthTexture.dispose(),X.map.depthTexture=null),X.map.dispose()),this.type===Cr){if(K.isPointLight){st("WebGLShadowMap: VSM shadow maps are not supported for PointLights. Use PCF or BasicShadowMap instead.");continue}X.map=new In(s.x,s.y,{format:ds,type:ci,minFilter:qt,magFilter:qt,generateMipmaps:!1}),X.map.texture.name=K.name+".shadowMap",X.map.depthTexture=new ss(s.x,s.y,Hn),X.map.depthTexture.name=K.name+".shadowMapDepth",X.map.depthTexture.format=gi,X.map.depthTexture.compareFunction=null,X.map.depthTexture.minFilter=Yt,X.map.depthTexture.magFilter=Yt}else K.isPointLight?(X.map=new sl(s.x),X.map.depthTexture=new Yo(s.x,oi)):(X.map=new In(s.x,s.y),X.map.depthTexture=new ss(s.x,s.y,oi)),X.map.depthTexture.name=K.name+".shadowMap",X.map.depthTexture.format=gi,this.type===Ua?(X.map.depthTexture.compareFunction=O?tl:el,X.map.depthTexture.minFilter=qt,X.map.depthTexture.magFilter=qt):(X.map.depthTexture.compareFunction=null,X.map.depthTexture.minFilter=Yt,X.map.depthTexture.magFilter=Yt);X.camera.updateProjectionMatrix()}X.map.isWebGLCubeRenderTarget!==!0&&(X.map.width!==s.x||X.map.height!==s.y)&&X.map.setSize(s.x,s.y);let H=X.map.isWebGLCubeRenderTarget?6:X.getViewportCount();K.isPointLight!==!0&&X.updateMatrices(K,y);for(let ae=0;ae<H;ae++){let Ae=X.getCamera(ae);if(K.isPointLight){let we=X.camera,je=X.matrix,Ve=K.distance||we.far;Ve!==we.far&&(we.far=Ve,we.updateProjectionMatrix()),Xa.setFromMatrixPosition(K.matrixWorld),we.position.copy(Xa),Zh.copy(we.position),Zh.add(iv[ae]),we.up.copy(sv[ae]),we.lookAt(Zh),we.updateMatrixWorld(),je.makeTranslation(-Xa.x,-Xa.y,-Xa.z),tp.multiplyMatrices(we.projectionMatrix,we.matrixWorldInverse),X._frustum.setFromProjectionMatrix(tp,we.coordinateSystem,we.reversedDepth)}if(X.map.isWebGLCubeRenderTarget)i.setRenderTarget(X.map,ae),i.clear();else{ae===0&&(i.setRenderTarget(X.map),i.clear());let we=X.getViewport(ae);a.set(r.x*we.x,r.y*we.y,r.x*we.z,r.y*we.w),D.viewport(a)}n=X.getFrustum(ae),x(R,y,Ae,K,this.type)}X.isPointLightShadow!==!0&&this.type===Cr&&v(X,y),X.needsUpdate=!1}p=this.type,g.needsUpdate=!1,i.setRenderTarget(E,T,P)};function v(w,R){let y=e.update(b);d.defines.VSM_SAMPLES!==w.blurSamples&&(d.defines.VSM_SAMPLES=w.blurSamples,f.defines.VSM_SAMPLES=w.blurSamples,d.needsUpdate=!0,f.needsUpdate=!0),w.mapPass===null?w.mapPass=new In(s.x,s.y,{format:ds,type:ci}):(w.mapPass.width!==w.map.width||w.mapPass.height!==w.map.height)&&w.mapPass.setSize(w.map.width,w.map.height),d.uniforms.shadow_pass.value=w.map.depthTexture,d.uniforms.resolution.value.set(w.map.width,w.map.height),d.uniforms.radius.value=w.radius,i.setRenderTarget(w.mapPass),i.clear(),i.renderBufferDirect(R,null,y,d,b,null),f.uniforms.shadow_pass.value=w.mapPass.texture,f.uniforms.resolution.value.set(w.map.width,w.map.height),f.uniforms.radius.value=w.radius,i.setRenderTarget(w.map),i.clear(),i.renderBufferDirect(R,null,y,f,b,null)}function S(w,R,y,E){let T=null,P=y.isPointLight===!0?w.customDistanceMaterial:w.customDepthMaterial;if(P!==void 0)T=P;else if(T=y.isPointLight===!0?l:o,i.localClippingEnabled&&R.clipShadows===!0&&Array.isArray(R.clippingPlanes)&&R.clippingPlanes.length!==0||R.displacementMap&&R.displacementScale!==0||R.alphaMap&&R.alphaTest>0||R.map&&R.alphaTest>0||R.alphaToCoverage===!0){let D=T.uuid,B=R.uuid,L=c[D];L===void 0&&(L={},c[D]=L);let U=L[B];U===void 0&&(U=T.clone(),L[B]=U,R.addEventListener("dispose",M)),T=U}if(T.visible=R.visible,T.wireframe=R.wireframe,E===Cr?T.side=R.shadowSide!==null?R.shadowSide:R.side:T.side=R.shadowSide!==null?R.shadowSide:u[R.side],T.alphaMap=R.alphaMap,T.alphaTest=R.alphaToCoverage===!0?.5:R.alphaTest,T.map=R.map,T.clipShadows=R.clipShadows,T.clippingPlanes=R.clippingPlanes,T.clipIntersection=R.clipIntersection,T.displacementMap=R.displacementMap,T.displacementScale=R.displacementScale,T.displacementBias=R.displacementBias,T.wireframeLinewidth=R.wireframeLinewidth,T.linewidth=R.linewidth,y.isPointLight===!0&&T.isMeshDistanceMaterial===!0){let D=i.properties.get(T);D.light=y}return T}function x(w,R,y,E,T){if(w.visible===!1)return;if(w.layers.test(R.layers)&&(w.isMesh||w.isLine||w.isPoints)&&(w.castShadow||w.receiveShadow&&T===Cr)&&(!w.frustumCulled||w.intersectsFrustum(n))){w.modelViewMatrix.multiplyMatrices(y.matrixWorldInverse,w.matrixWorld);let B=e.update(w),L=w.material;if(Array.isArray(L)){let U=B.groups;for(let K=0,X=U.length;K<X;K++){let se=U[K],O=L[se.materialIndex];if(O&&O.visible){let H=S(w,O,E,T);w.onBeforeShadow(i,w,R,y,B,H,se),i.renderBufferDirect(y,null,B,H,w,se),w.onAfterShadow(i,w,R,y,B,H,se)}}}else if(L.visible){let U=S(w,L,E,T);w.onBeforeShadow(i,w,R,y,B,U,null),i.renderBufferDirect(y,null,B,U,w,null),w.onAfterShadow(i,w,R,y,B,U,null)}}let D=w.children;for(let B=0,L=D.length;B<L;B++)x(D[B],R,y,E,T)}function M(w){w.target.removeEventListener("dispose",M);for(let y in c){let E=c[y],T=w.target.uuid;T in E&&(E[T].dispose(),delete E[T])}}}function av(i,e){function t(){let G=!1,Le=new Lt,de=null,W=new Lt(0,0,0,0);return{setMask:function(pe){de!==pe&&!G&&(i.colorMask(pe,pe,pe,pe),de=pe)},setLocked:function(pe){G=pe},setClear:function(pe,Z,Se,me,at){at===!0&&(pe*=me,Z*=me,Se*=me),Le.set(pe,Z,Se,me),W.equals(Le)===!1&&(i.clearColor(pe,Z,Se,me),W.copy(Le))},reset:function(){G=!1,de=null,W.set(-1,0,0,0)}}}function n(){let G=!1,Le=!1,de=null,W=null,pe=null;return{setReversed:function(Z){if(Le!==Z){let Se=e.get("EXT_clip_control");Z?Se.clipControlEXT(Se.LOWER_LEFT_EXT,Se.ZERO_TO_ONE_EXT):Se.clipControlEXT(Se.LOWER_LEFT_EXT,Se.NEGATIVE_ONE_TO_ONE_EXT),Le=Z;let me=pe;pe=null,this.setClear(me)}},getReversed:function(){return Le},setTest:function(Z){Z?fe(i.DEPTH_TEST):Ne(i.DEPTH_TEST)},setMask:function(Z){de!==Z&&!G&&(i.depthMask(Z),de=Z)},setFunc:function(Z){if(Le&&(Z=Ef[Z]),W!==Z){switch(Z){case Oo:i.depthFunc(i.NEVER);break;case ko:i.depthFunc(i.ALWAYS);break;case Bo:i.depthFunc(i.LESS);break;case or:i.depthFunc(i.LEQUAL);break;case zo:i.depthFunc(i.EQUAL);break;case Go:i.depthFunc(i.GEQUAL);break;case Vo:i.depthFunc(i.GREATER);break;case Ho:i.depthFunc(i.NOTEQUAL);break;default:i.depthFunc(i.LEQUAL)}W=Z}},setLocked:function(Z){G=Z},setClear:function(Z){pe!==Z&&(pe=Z,Le&&(Z=1-Z),i.clearDepth(Z))},reset:function(){G=!1,de=null,W=null,pe=null,Le=!1}}}function s(){let G=!1,Le=null,de=null,W=null,pe=null,Z=null,Se=null,me=null,at=null;return{setTest:function(tt){G||(tt?fe(i.STENCIL_TEST):Ne(i.STENCIL_TEST))},setMask:function(tt){Le!==tt&&!G&&(i.stencilMask(tt),Le=tt)},setFunc:function(tt,At,Me){(de!==tt||W!==At||pe!==Me)&&(i.stencilFunc(tt,At,Me),de=tt,W=At,pe=Me)},setOp:function(tt,At,Me){(Z!==tt||Se!==At||me!==Me)&&(i.stencilOp(tt,At,Me),Z=tt,Se=At,me=Me)},setLocked:function(tt){G=tt},setClear:function(tt){at!==tt&&(i.clearStencil(tt),at=tt)},reset:function(){G=!1,Le=null,de=null,W=null,pe=null,Z=null,Se=null,me=null,at=null}}}let r=new t,a=new n,o=new s,l=new WeakMap,c=new WeakMap,h={},u={},d={},f=new WeakMap,m=[],b=null,g=!1,p=null,v=null,S=null,x=null,M=null,w=null,R=null,y=new rt(0,0,0),E=0,T=!1,P=null,D=null,B=null,L=null,U=null,K=i.getParameter(i.MAX_COMBINED_TEXTURE_IMAGE_UNITS),X=!1,se=0,O=i.getParameter(i.VERSION);O.indexOf("WebGL")!==-1?(se=parseFloat(/^WebGL (\d)/.exec(O)[1]),X=se>=1):O.indexOf("OpenGL ES")!==-1&&(se=parseFloat(/^OpenGL ES (\d)/.exec(O)[1]),X=se>=2);let H=null,ae={},Ae=i.getParameter(i.SCISSOR_BOX),we=i.getParameter(i.VIEWPORT),je=new Lt().fromArray(Ae),Ve=new Lt().fromArray(we);function ht(G,Le,de,W){let pe=new Uint8Array(4),Z=i.createTexture();i.bindTexture(G,Z),i.texParameteri(G,i.TEXTURE_MIN_FILTER,i.NEAREST),i.texParameteri(G,i.TEXTURE_MAG_FILTER,i.NEAREST);for(let Se=0;Se<de;Se++)G===i.TEXTURE_3D||G===i.TEXTURE_2D_ARRAY?i.texImage3D(Le,0,i.RGBA,1,1,W,0,i.RGBA,i.UNSIGNED_BYTE,pe):i.texImage2D(Le+Se,0,i.RGBA,1,1,0,i.RGBA,i.UNSIGNED_BYTE,pe);return Z}let ie={};ie[i.TEXTURE_2D]=ht(i.TEXTURE_2D,i.TEXTURE_2D,1),ie[i.TEXTURE_CUBE_MAP]=ht(i.TEXTURE_CUBE_MAP,i.TEXTURE_CUBE_MAP_POSITIVE_X,6),ie[i.TEXTURE_2D_ARRAY]=ht(i.TEXTURE_2D_ARRAY,i.TEXTURE_2D_ARRAY,1,1),ie[i.TEXTURE_3D]=ht(i.TEXTURE_3D,i.TEXTURE_3D,1,1),r.setClear(0,0,0,1),a.setClear(1),o.setClear(0),fe(i.DEPTH_TEST),a.setFunc(or),re(!1),ve(bh),fe(i.CULL_FACE),ue(Mi);function fe(G){h[G]!==!0&&(i.enable(G),h[G]=!0)}function Ne(G){h[G]!==!1&&(i.disable(G),h[G]=!1)}function Q(G,Le){return d[G]!==Le?(i.bindFramebuffer(G,Le),d[G]=Le,G===i.DRAW_FRAMEBUFFER&&(d[i.FRAMEBUFFER]=Le),G===i.FRAMEBUFFER&&(d[i.DRAW_FRAMEBUFFER]=Le),!0):!1}function te(G,Le){let de=m,W=!1;if(G){de=f.get(Le),de===void 0&&(de=[],f.set(Le,de));let pe=G.textures;if(de.length!==pe.length||de[0]!==i.COLOR_ATTACHMENT0){for(let Z=0,Se=pe.length;Z<Se;Z++)de[Z]=i.COLOR_ATTACHMENT0+Z;de.length=pe.length,W=!0}}else de[0]!==i.BACK&&(de[0]=i.BACK,W=!0);W&&i.drawBuffers(de)}function be(G){return b!==G?(i.useProgram(G),b=G,!0):!1}let Ie={[Fs]:i.FUNC_ADD,[qd]:i.FUNC_SUBTRACT,[Xd]:i.FUNC_REVERSE_SUBTRACT};Ie[Kd]=i.MIN,Ie[Yd]=i.MAX;let ee={[Jd]:i.ZERO,[Zd]:i.ONE,[$d]:i.SRC_COLOR,[yh]:i.SRC_ALPHA,[rf]:i.SRC_ALPHA_SATURATE,[nf]:i.DST_COLOR,[ef]:i.DST_ALPHA,[Qd]:i.ONE_MINUS_SRC_COLOR,[Mh]:i.ONE_MINUS_SRC_ALPHA,[sf]:i.ONE_MINUS_DST_COLOR,[tf]:i.ONE_MINUS_DST_ALPHA,[af]:i.CONSTANT_COLOR,[of]:i.ONE_MINUS_CONSTANT_COLOR,[cf]:i.CONSTANT_ALPHA,[lf]:i.ONE_MINUS_CONSTANT_ALPHA};function ue(G,Le,de,W,pe,Z,Se,me,at,tt){if(G===Mi){g===!0&&(Ne(i.BLEND),g=!1);return}if(g===!1&&(fe(i.BLEND),g=!0),G!==jd){if(G!==p||tt!==T){if((v!==Fs||M!==Fs)&&(i.blendEquation(i.FUNC_ADD),v=Fs,M=Fs),tt)switch(G){case ls:i.blendFuncSeparate(i.ONE,i.ONE_MINUS_SRC_ALPHA,i.ONE,i.ONE_MINUS_SRC_ALPHA);break;case Ns:i.blendFunc(i.ONE,i.ONE);break;case xh:i.blendFuncSeparate(i.ZERO,i.ONE_MINUS_SRC_COLOR,i.ZERO,i.ONE);break;case vh:i.blendFuncSeparate(i.DST_COLOR,i.ONE_MINUS_SRC_ALPHA,i.ZERO,i.ONE);break;default:ut("WebGLState: Invalid blending: ",G);break}else switch(G){case ls:i.blendFuncSeparate(i.SRC_ALPHA,i.ONE_MINUS_SRC_ALPHA,i.ONE,i.ONE_MINUS_SRC_ALPHA);break;case Ns:i.blendFuncSeparate(i.SRC_ALPHA,i.ONE,i.ONE,i.ONE);break;case xh:ut("WebGLState: SubtractiveBlending requires material.premultipliedAlpha = true");break;case vh:ut("WebGLState: MultiplyBlending requires material.premultipliedAlpha = true");break;default:ut("WebGLState: Invalid blending: ",G);break}S=null,x=null,w=null,R=null,y.set(0,0,0),E=0,p=G,T=tt}return}pe=pe||Le,Z=Z||de,Se=Se||W,(Le!==v||pe!==M)&&(i.blendEquationSeparate(Ie[Le],Ie[pe]),v=Le,M=pe),(de!==S||W!==x||Z!==w||Se!==R)&&(i.blendFuncSeparate(ee[de],ee[W],ee[Z],ee[Se]),S=de,x=W,w=Z,R=Se),(me.equals(y)===!1||at!==E)&&(i.blendColor(me.r,me.g,me.b,at),y.copy(me),E=at),p=G,T=!1}function ce(G,Le){G.side===Mn?Ne(i.CULL_FACE):fe(i.CULL_FACE);let de=G.side===gn;Le&&(de=!de),re(de),G.blending===ls&&G.transparent===!1?ue(Mi):ue(G.blending,G.blendEquation,G.blendSrc,G.blendDst,G.blendEquationAlpha,G.blendSrcAlpha,G.blendDstAlpha,G.blendColor,G.blendAlpha,G.premultipliedAlpha),a.setFunc(G.depthFunc),a.setTest(G.depthTest),a.setMask(G.depthWrite),r.setMask(G.colorWrite);let W=G.stencilWrite;o.setTest(W),W&&(o.setMask(G.stencilWriteMask),o.setFunc(G.stencilFunc,G.stencilRef,G.stencilFuncMask),o.setOp(G.stencilFail,G.stencilZFail,G.stencilZPass)),ye(G.polygonOffset,G.polygonOffsetFactor,G.polygonOffsetUnits),G.alphaToCoverage===!0?fe(i.SAMPLE_ALPHA_TO_COVERAGE):Ne(i.SAMPLE_ALPHA_TO_COVERAGE)}function re(G){P!==G&&(G?i.frontFace(i.CW):i.frontFace(i.CCW),P=G)}function ve(G){G!==Vd?(fe(i.CULL_FACE),G!==D&&(G===bh?i.cullFace(i.BACK):G===Hd?i.cullFace(i.FRONT):i.cullFace(i.FRONT_AND_BACK))):Ne(i.CULL_FACE),D=G}function De(G){G!==B&&(X&&i.lineWidth(G),B=G)}function ye(G,Le,de){G?(fe(i.POLYGON_OFFSET_FILL),(L!==Le||U!==de)&&(L=Le,U=de,a.getReversed()&&(Le=-Le),i.polygonOffset(Le,de))):Ne(i.POLYGON_OFFSET_FILL)}function Be(G){G?fe(i.SCISSOR_TEST):Ne(i.SCISSOR_TEST)}function $e(G){G===void 0&&(G=i.TEXTURE0+K-1),H!==G&&(i.activeTexture(G),H=G)}function F(G,Le,de){de===void 0&&(H===null?de=i.TEXTURE0+K-1:de=H);let W=ae[de];W===void 0&&(W={type:void 0,texture:void 0},ae[de]=W),(W.type!==G||W.texture!==Le)&&(H!==de&&(i.activeTexture(de),H=de),i.bindTexture(G,Le||ie[G]),W.type=G,W.texture=Le)}function mt(){let G=ae[H];G!==void 0&&G.type!==void 0&&(i.bindTexture(G.type,null),G.type=void 0,G.texture=void 0)}function ct(){try{i.compressedTexImage2D(...arguments)}catch(G){ut("WebGLState:",G)}}function I(){try{i.compressedTexImage3D(...arguments)}catch(G){ut("WebGLState:",G)}}function _(){try{i.texSubImage2D(...arguments)}catch(G){ut("WebGLState:",G)}}function C(){try{i.texSubImage3D(...arguments)}catch(G){ut("WebGLState:",G)}}function N(){try{i.compressedTexSubImage2D(...arguments)}catch(G){ut("WebGLState:",G)}}function V(){try{i.compressedTexSubImage3D(...arguments)}catch(G){ut("WebGLState:",G)}}function Y(){try{i.texStorage2D(...arguments)}catch(G){ut("WebGLState:",G)}}function $(){try{i.texStorage3D(...arguments)}catch(G){ut("WebGLState:",G)}}function J(){try{i.texImage2D(...arguments)}catch(G){ut("WebGLState:",G)}}function oe(){try{i.texImage3D(...arguments)}catch(G){ut("WebGLState:",G)}}function le(G){return u[G]!==void 0?u[G]:i.getParameter(G)}function Re(G,Le){u[G]!==Le&&(i.pixelStorei(G,Le),u[G]=Le)}function ge(G){je.equals(G)===!1&&(i.scissor(G.x,G.y,G.z,G.w),je.copy(G))}function _e(G){Ve.equals(G)===!1&&(i.viewport(G.x,G.y,G.z,G.w),Ve.copy(G))}function Fe(G,Le){let de=c.get(Le);de===void 0&&(de=new WeakMap,c.set(Le,de));let W=de.get(G);W===void 0&&(W=i.getUniformBlockIndex(Le,G.name),de.set(G,W))}function ke(G,Le){let W=c.get(Le).get(G);l.get(Le)!==W&&(i.uniformBlockBinding(Le,W,G.__bindingPointIndex),l.set(Le,W))}function We(){i.disable(i.BLEND),i.disable(i.CULL_FACE),i.disable(i.DEPTH_TEST),i.disable(i.POLYGON_OFFSET_FILL),i.disable(i.SCISSOR_TEST),i.disable(i.STENCIL_TEST),i.disable(i.SAMPLE_ALPHA_TO_COVERAGE),i.blendEquation(i.FUNC_ADD),i.blendFunc(i.ONE,i.ZERO),i.blendFuncSeparate(i.ONE,i.ZERO,i.ONE,i.ZERO),i.blendColor(0,0,0,0),i.colorMask(!0,!0,!0,!0),i.clearColor(0,0,0,0),i.depthMask(!0),i.depthFunc(i.LESS),a.setReversed(!1),i.clearDepth(1),i.stencilMask(4294967295),i.stencilFunc(i.ALWAYS,0,4294967295),i.stencilOp(i.KEEP,i.KEEP,i.KEEP),i.clearStencil(0),i.cullFace(i.BACK),i.frontFace(i.CCW),i.polygonOffset(0,0),i.activeTexture(i.TEXTURE0),i.bindFramebuffer(i.FRAMEBUFFER,null),i.bindFramebuffer(i.DRAW_FRAMEBUFFER,null),i.bindFramebuffer(i.READ_FRAMEBUFFER,null),i.useProgram(null),i.lineWidth(1),i.scissor(0,0,i.canvas.width,i.canvas.height),i.viewport(0,0,i.canvas.width,i.canvas.height),i.pixelStorei(i.PACK_ALIGNMENT,4),i.pixelStorei(i.UNPACK_ALIGNMENT,4),i.pixelStorei(i.UNPACK_FLIP_Y_WEBGL,!1),i.pixelStorei(i.UNPACK_PREMULTIPLY_ALPHA_WEBGL,!1),i.pixelStorei(i.UNPACK_COLORSPACE_CONVERSION_WEBGL,i.BROWSER_DEFAULT_WEBGL),i.pixelStorei(i.PACK_ROW_LENGTH,0),i.pixelStorei(i.PACK_SKIP_PIXELS,0),i.pixelStorei(i.PACK_SKIP_ROWS,0),i.pixelStorei(i.UNPACK_ROW_LENGTH,0),i.pixelStorei(i.UNPACK_IMAGE_HEIGHT,0),i.pixelStorei(i.UNPACK_SKIP_PIXELS,0),i.pixelStorei(i.UNPACK_SKIP_ROWS,0),i.pixelStorei(i.UNPACK_SKIP_IMAGES,0),h={},u={},H=null,ae={},d={},f=new WeakMap,m=[],b=null,g=!1,p=null,v=null,S=null,x=null,M=null,w=null,R=null,y=new rt(0,0,0),E=0,T=!1,P=null,D=null,B=null,L=null,U=null,je.set(0,0,i.canvas.width,i.canvas.height),Ve.set(0,0,i.canvas.width,i.canvas.height),r.reset(),a.reset(),o.reset()}return{buffers:{color:r,depth:a,stencil:o},enable:fe,disable:Ne,bindFramebuffer:Q,drawBuffers:te,useProgram:be,setBlending:ue,setMaterial:ce,setFlipSided:re,setCullFace:ve,setLineWidth:De,setPolygonOffset:ye,setScissorTest:Be,activeTexture:$e,bindTexture:F,unbindTexture:mt,compressedTexImage2D:ct,compressedTexImage3D:I,texImage2D:J,texImage3D:oe,pixelStorei:Re,getParameter:le,updateUBOMapping:Fe,uniformBlockBinding:ke,texStorage2D:Y,texStorage3D:$,texSubImage2D:_,texSubImage3D:C,compressedTexSubImage2D:N,compressedTexSubImage3D:V,scissor:ge,viewport:_e,reset:We}}function ov(i,e,t,n,s,r,a){let o=e.has("WEBGL_multisampled_render_to_texture")?e.get("WEBGL_multisampled_render_to_texture"):null,l=typeof navigator>"u"?!1:/OculusBrowser/g.test(navigator.userAgent),c=new Ee,h=new WeakMap,u=new Set,d,f=new WeakMap,m=!1;try{m=typeof OffscreenCanvas<"u"&&new OffscreenCanvas(1,1).getContext("2d")!==null}catch{}function b(I,_){return m?new OffscreenCanvas(I,_):hr("canvas")}function g(I,_,C){let N=1,V=ct(I);if((V.width>C||V.height>C)&&(N=C/Math.max(V.width,V.height)),N<1)if(typeof HTMLImageElement<"u"&&I instanceof HTMLImageElement||typeof HTMLCanvasElement<"u"&&I instanceof HTMLCanvasElement||typeof ImageBitmap<"u"&&I instanceof ImageBitmap||typeof VideoFrame<"u"&&I instanceof VideoFrame){let Y=Math.floor(N*V.width),$=Math.floor(N*V.height);d===void 0&&(d=b(Y,$));let J=_?b(Y,$):d;return J.width=Y,J.height=$,J.getContext("2d").drawImage(I,0,0,Y,$),st("WebGLRenderer: Texture has been resized from ("+V.width+"x"+V.height+") to ("+Y+"x"+$+")."),J}else return"data"in I&&st("WebGLRenderer: Image in DataTexture is too big ("+V.width+"x"+V.height+")."),I;return I}function p(I){return I.generateMipmaps}function v(I){i.generateMipmap(I)}function S(I){return I.isWebGLCubeRenderTarget?i.TEXTURE_CUBE_MAP:I.isWebGL3DRenderTarget?i.TEXTURE_3D:I.isWebGLArrayRenderTarget||I.isCompressedArrayTexture?i.TEXTURE_2D_ARRAY:i.TEXTURE_2D}function x(I,_,C,N,V,Y=!1){if(I!==null){if(i[I]!==void 0)return i[I];st("WebGLRenderer: Attempt to use non-existing WebGL internal format '"+I+"'")}let $;N&&($=e.get("EXT_texture_norm16"),$||st("WebGLRenderer: Unable to use normalized textures without EXT_texture_norm16 extension"));let J=_;if(_===i.RED&&(C===i.FLOAT&&(J=i.R32F),C===i.HALF_FLOAT&&(J=i.R16F),C===i.UNSIGNED_BYTE&&(J=i.R8),C===i.UNSIGNED_SHORT&&$&&(J=$.R16_EXT),C===i.SHORT&&$&&(J=$.R16_SNORM_EXT)),_===i.RED_INTEGER&&(C===i.UNSIGNED_BYTE&&(J=i.R8UI),C===i.UNSIGNED_SHORT&&(J=i.R16UI),C===i.UNSIGNED_INT&&(J=i.R32UI),C===i.BYTE&&(J=i.R8I),C===i.SHORT&&(J=i.R16I),C===i.INT&&(J=i.R32I)),_===i.RG&&(C===i.FLOAT&&(J=i.RG32F),C===i.HALF_FLOAT&&(J=i.RG16F),C===i.UNSIGNED_BYTE&&(J=i.RG8),C===i.UNSIGNED_SHORT&&$&&(J=$.RG16_EXT),C===i.SHORT&&$&&(J=$.RG16_SNORM_EXT)),_===i.RG_INTEGER&&(C===i.UNSIGNED_BYTE&&(J=i.RG8UI),C===i.UNSIGNED_SHORT&&(J=i.RG16UI),C===i.UNSIGNED_INT&&(J=i.RG32UI),C===i.BYTE&&(J=i.RG8I),C===i.SHORT&&(J=i.RG16I),C===i.INT&&(J=i.RG32I)),_===i.RGB_INTEGER&&(C===i.UNSIGNED_BYTE&&(J=i.RGB8UI),C===i.UNSIGNED_SHORT&&(J=i.RGB16UI),C===i.UNSIGNED_INT&&(J=i.RGB32UI),C===i.BYTE&&(J=i.RGB8I),C===i.SHORT&&(J=i.RGB16I),C===i.INT&&(J=i.RGB32I)),_===i.RGBA_INTEGER&&(C===i.UNSIGNED_BYTE&&(J=i.RGBA8UI),C===i.UNSIGNED_SHORT&&(J=i.RGBA16UI),C===i.UNSIGNED_INT&&(J=i.RGBA32UI),C===i.BYTE&&(J=i.RGBA8I),C===i.SHORT&&(J=i.RGBA16I),C===i.INT&&(J=i.RGBA32I)),_===i.RGB&&(C===i.UNSIGNED_SHORT&&$&&(J=$.RGB16_EXT),C===i.SHORT&&$&&(J=$.RGB16_SNORM_EXT),C===i.UNSIGNED_INT_5_9_9_9_REV&&(J=i.RGB9_E5),C===i.UNSIGNED_INT_10F_11F_11F_REV&&(J=i.R11F_G11F_B10F)),_===i.RGBA){let oe=Y?sa:vt.getTransfer(V);C===i.FLOAT&&(J=i.RGBA32F),C===i.HALF_FLOAT&&(J=i.RGBA16F),C===i.UNSIGNED_BYTE&&(J=oe===Pt?i.SRGB8_ALPHA8:i.RGBA8),C===i.UNSIGNED_SHORT&&$&&(J=$.RGBA16_EXT),C===i.SHORT&&$&&(J=$.RGBA16_SNORM_EXT),C===i.UNSIGNED_SHORT_4_4_4_4&&(J=i.RGBA4),C===i.UNSIGNED_SHORT_5_5_5_1&&(J=i.RGB5_A1)}return(J===i.R16F||J===i.R32F||J===i.RG16F||J===i.RG32F||J===i.RGBA16F||J===i.RGBA32F)&&e.get("EXT_color_buffer_float"),J}function M(I,_){let C;return I?_===null||_===oi||_===Dr?C=i.DEPTH24_STENCIL8:_===Hn?C=i.DEPTH32F_STENCIL8:_===Ir&&(C=i.DEPTH24_STENCIL8,st("DepthTexture: 16 bit depth attachment is not supported with stencil. Using 24-bit attachment.")):_===null||_===oi||_===Dr?C=i.DEPTH_COMPONENT24:_===Hn?C=i.DEPTH_COMPONENT32F:_===Ir&&(C=i.DEPTH_COMPONENT16),C}function w(I,_){return p(I)===!0||I.isFramebufferTexture&&I.minFilter!==Yt&&I.minFilter!==qt?Math.log2(Math.max(_.width,_.height))+1:I.mipmaps!==void 0&&I.mipmaps.length>0?I.mipmaps.length:I.isCompressedTexture&&Array.isArray(I.image)?_.mipmaps.length:1}function R(I){let _=I.target;_.removeEventListener("dispose",R),E(_),_.isVideoTexture&&h.delete(_),_.isHTMLTexture&&u.delete(_)}function y(I){let _=I.target;_.removeEventListener("dispose",y),P(_)}function E(I){let _=n.get(I);if(_.__webglInit===void 0)return;let C=I.source,N=f.get(C);if(N){let V=N[_.__cacheKey];V.usedTimes--,V.usedTimes===0&&T(I),Object.keys(N).length===0&&f.delete(C)}n.remove(I)}function T(I){let _=n.get(I);i.deleteTexture(_.__webglTexture);let C=I.source,N=f.get(C);delete N[_.__cacheKey],a.memory.textures--}function P(I){let _=n.get(I);if(I.depthTexture&&(I.depthTexture.dispose(),n.remove(I.depthTexture)),I.isWebGLCubeRenderTarget)for(let N=0;N<6;N++){if(Array.isArray(_.__webglFramebuffer[N]))for(let V=0;V<_.__webglFramebuffer[N].length;V++)i.deleteFramebuffer(_.__webglFramebuffer[N][V]);else i.deleteFramebuffer(_.__webglFramebuffer[N]);_.__webglDepthbuffer&&i.deleteRenderbuffer(_.__webglDepthbuffer[N])}else{if(Array.isArray(_.__webglFramebuffer))for(let N=0;N<_.__webglFramebuffer.length;N++)i.deleteFramebuffer(_.__webglFramebuffer[N]);else i.deleteFramebuffer(_.__webglFramebuffer);if(_.__webglDepthbuffer&&i.deleteRenderbuffer(_.__webglDepthbuffer),_.__webglMultisampledFramebuffer&&i.deleteFramebuffer(_.__webglMultisampledFramebuffer),_.__webglColorRenderbuffer)for(let N=0;N<_.__webglColorRenderbuffer.length;N++)_.__webglColorRenderbuffer[N]&&i.deleteRenderbuffer(_.__webglColorRenderbuffer[N]);_.__webglDepthRenderbuffer&&i.deleteRenderbuffer(_.__webglDepthRenderbuffer)}let C=I.textures;for(let N=0,V=C.length;N<V;N++){let Y=n.get(C[N]);Y.__webglTexture&&(i.deleteTexture(Y.__webglTexture),a.memory.textures--),n.remove(C[N])}n.remove(I)}let D=0;function B(){D=0}function L(){return D}function U(I){D=I}function K(){let I=D;return I>=s.maxTextures&&st("WebGLTextures: Trying to use "+(I+1)+" texture units while this GPU supports only "+s.maxTextures),D+=1,I}function X(I){let _=[];return _.push(I.wrapS),_.push(I.wrapT),_.push(I.wrapR||0),_.push(I.magFilter),_.push(I.minFilter),_.push(I.anisotropy),_.push(I.internalFormat),_.push(I.format),_.push(I.type),_.push(I.generateMipmaps),_.push(I.premultiplyAlpha),_.push(I.flipY),_.push(I.unpackAlignment),_.push(I.colorSpace),_.join()}function se(I,_){let C=n.get(I);if(I.isVideoTexture&&F(I),I.isRenderTargetTexture===!1&&I.isExternalTexture!==!0&&I.version>0&&C.__version!==I.version){let N=I.image;if(N===null)st("WebGLRenderer: Texture marked for update but no image data found.");else if(N.complete===!1)st("WebGLRenderer: Texture marked for update but image is incomplete");else{Ne(C,I,_);return}}else I.isExternalTexture&&(C.__webglTexture=I.sourceTexture?I.sourceTexture:null);t.bindTexture(i.TEXTURE_2D,C.__webglTexture,i.TEXTURE0+_)}function O(I,_){let C=n.get(I);if(I.isRenderTargetTexture===!1&&I.version>0&&C.__version!==I.version){Ne(C,I,_);return}else I.isExternalTexture&&(C.__webglTexture=I.sourceTexture?I.sourceTexture:null);t.bindTexture(i.TEXTURE_2D_ARRAY,C.__webglTexture,i.TEXTURE0+_)}function H(I,_){let C=n.get(I);if(I.isRenderTargetTexture===!1&&I.version>0&&C.__version!==I.version){Ne(C,I,_);return}t.bindTexture(i.TEXTURE_3D,C.__webglTexture,i.TEXTURE0+_)}function ae(I,_){let C=n.get(I);if(I.isCubeDepthTexture!==!0&&I.version>0&&C.__version!==I.version){Q(C,I,_);return}t.bindTexture(i.TEXTURE_CUBE_MAP,C.__webglTexture,i.TEXTURE0+_)}let Ae={[mi]:i.REPEAT,[Kn]:i.CLAMP_TO_EDGE,[cr]:i.MIRRORED_REPEAT},we={[Yt]:i.NEAREST,[gc]:i.NEAREST_MIPMAP_NEAREST,[Os]:i.NEAREST_MIPMAP_LINEAR,[qt]:i.LINEAR,[Pr]:i.LINEAR_MIPMAP_NEAREST,[ai]:i.LINEAR_MIPMAP_LINEAR},je={[_f]:i.NEVER,[Mf]:i.ALWAYS,[bf]:i.LESS,[el]:i.LEQUAL,[xf]:i.EQUAL,[tl]:i.GEQUAL,[vf]:i.GREATER,[yf]:i.NOTEQUAL};function Ve(I,_){if(_.type===Hn&&e.has("OES_texture_float_linear")===!1&&(_.magFilter===qt||_.magFilter===Pr||_.magFilter===Os||_.magFilter===ai||_.minFilter===qt||_.minFilter===Pr||_.minFilter===Os||_.minFilter===ai)&&st("WebGLRenderer: Unable to use linear filtering with floating point textures. OES_texture_float_linear not supported on this device."),i.texParameteri(I,i.TEXTURE_WRAP_S,Ae[_.wrapS]),i.texParameteri(I,i.TEXTURE_WRAP_T,Ae[_.wrapT]),(I===i.TEXTURE_3D||I===i.TEXTURE_2D_ARRAY)&&i.texParameteri(I,i.TEXTURE_WRAP_R,Ae[_.wrapR]),i.texParameteri(I,i.TEXTURE_MAG_FILTER,we[_.magFilter]),i.texParameteri(I,i.TEXTURE_MIN_FILTER,we[_.minFilter]),_.compareFunction&&(i.texParameteri(I,i.TEXTURE_COMPARE_MODE,i.COMPARE_REF_TO_TEXTURE),i.texParameteri(I,i.TEXTURE_COMPARE_FUNC,je[_.compareFunction])),e.has("EXT_texture_filter_anisotropic")===!0){if(_.magFilter===Yt||_.minFilter!==Os&&_.minFilter!==ai||_.type===Hn&&e.has("OES_texture_float_linear")===!1)return;if(_.anisotropy>1||n.get(_).__currentAnisotropy){let C=e.get("EXT_texture_filter_anisotropic");i.texParameterf(I,C.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(_.anisotropy,s.getMaxAnisotropy())),n.get(_).__currentAnisotropy=_.anisotropy}}}function ht(I,_){let C=!1;I.__webglInit===void 0&&(I.__webglInit=!0,_.addEventListener("dispose",R));let N=_.source,V=f.get(N);V===void 0&&(V={},f.set(N,V));let Y=X(_);if(Y!==I.__cacheKey){V[Y]===void 0&&(V[Y]={texture:i.createTexture(),usedTimes:0},a.memory.textures++,C=!0),V[Y].usedTimes++;let $=V[I.__cacheKey];$!==void 0&&(V[I.__cacheKey].usedTimes--,$.usedTimes===0&&T(_)),I.__cacheKey=Y,I.__webglTexture=V[Y].texture}return C}function ie(I,_,C){return Math.floor(Math.floor(I/C)/_)}function fe(I,_,C,N){let Y=I.updateRanges;if(Y.length===0)t.texSubImage2D(i.TEXTURE_2D,0,0,0,_.width,_.height,C,N,_.data);else{Y.sort((Re,ge)=>Re.start-ge.start);let $=0;for(let Re=1;Re<Y.length;Re++){let ge=Y[$],_e=Y[Re],Fe=ge.start+ge.count,ke=ie(_e.start,_.width,4),We=ie(ge.start,_.width,4);_e.start<=Fe+1&&ke===We&&ie(_e.start+_e.count-1,_.width,4)===ke?ge.count=Math.max(ge.count,_e.start+_e.count-ge.start):(++$,Y[$]=_e)}Y.length=$+1;let J=t.getParameter(i.UNPACK_ROW_LENGTH),oe=t.getParameter(i.UNPACK_SKIP_PIXELS),le=t.getParameter(i.UNPACK_SKIP_ROWS);t.pixelStorei(i.UNPACK_ROW_LENGTH,_.width);for(let Re=0,ge=Y.length;Re<ge;Re++){let _e=Y[Re],Fe=Math.floor(_e.start/4),ke=Math.ceil(_e.count/4),We=Fe%_.width,G=Math.floor(Fe/_.width),Le=ke,de=1;t.pixelStorei(i.UNPACK_SKIP_PIXELS,We),t.pixelStorei(i.UNPACK_SKIP_ROWS,G),t.texSubImage2D(i.TEXTURE_2D,0,We,G,Le,de,C,N,_.data)}I.clearUpdateRanges(),t.pixelStorei(i.UNPACK_ROW_LENGTH,J),t.pixelStorei(i.UNPACK_SKIP_PIXELS,oe),t.pixelStorei(i.UNPACK_SKIP_ROWS,le)}}function Ne(I,_,C){let N=i.TEXTURE_2D;(_.isDataArrayTexture||_.isCompressedArrayTexture)&&(N=i.TEXTURE_2D_ARRAY),_.isData3DTexture&&(N=i.TEXTURE_3D);let V=ht(I,_),Y=_.source;t.bindTexture(N,I.__webglTexture,i.TEXTURE0+C);let $=n.get(Y);if(Y.version!==$.__version||V===!0){if(t.activeTexture(i.TEXTURE0+C),(typeof ImageBitmap<"u"&&_.image instanceof ImageBitmap)===!1){let de=vt.getPrimaries(vt.workingColorSpace),W=_.colorSpace===ji?null:vt.getPrimaries(_.colorSpace),pe=_.colorSpace===ji||de===W?i.NONE:i.BROWSER_DEFAULT_WEBGL;t.pixelStorei(i.UNPACK_FLIP_Y_WEBGL,_.flipY),t.pixelStorei(i.UNPACK_PREMULTIPLY_ALPHA_WEBGL,_.premultiplyAlpha),t.pixelStorei(i.UNPACK_COLORSPACE_CONVERSION_WEBGL,pe)}t.pixelStorei(i.UNPACK_ALIGNMENT,_.unpackAlignment);let oe=g(_.image,!1,s.maxTextureSize);oe=mt(_,oe);let le=r.convert(_.format,_.colorSpace),Re=r.convert(_.type),ge=x(_.internalFormat,le,Re,_.normalized,_.colorSpace,_.isVideoTexture);Ve(N,_);let _e,Fe=_.mipmaps,ke=_.isVideoTexture!==!0,We=$.__version===void 0||V===!0,G=Y.dataReady,Le=w(_,oe);if(_.isDepthTexture)ge=M(_.format===us,_.type),We&&(ke?t.texStorage2D(i.TEXTURE_2D,1,ge,oe.width,oe.height):t.texImage2D(i.TEXTURE_2D,0,ge,oe.width,oe.height,0,le,Re,null));else if(_.isDataTexture)if(Fe.length>0){ke&&We&&t.texStorage2D(i.TEXTURE_2D,Le,ge,Fe[0].width,Fe[0].height);for(let de=0,W=Fe.length;de<W;de++)_e=Fe[de],ke?G&&t.texSubImage2D(i.TEXTURE_2D,de,0,0,_e.width,_e.height,le,Re,_e.data):t.texImage2D(i.TEXTURE_2D,de,ge,_e.width,_e.height,0,le,Re,_e.data);_.generateMipmaps=!1}else ke?(We&&t.texStorage2D(i.TEXTURE_2D,Le,ge,oe.width,oe.height),G&&fe(_,oe,le,Re)):t.texImage2D(i.TEXTURE_2D,0,ge,oe.width,oe.height,0,le,Re,oe.data);else if(_.isCompressedTexture)if(_.isCompressedArrayTexture){ke&&We&&t.texStorage3D(i.TEXTURE_2D_ARRAY,Le,ge,Fe[0].width,Fe[0].height,oe.depth);for(let de=0,W=Fe.length;de<W;de++)if(_e=Fe[de],_.format!==Wn)if(le!==null)if(ke){if(G)if(_.layerUpdates.size>0){let pe=jh(_e.width,_e.height,_.format,_.type);for(let Z of _.layerUpdates){let Se=_e.data.subarray(Z*pe/_e.data.BYTES_PER_ELEMENT,(Z+1)*pe/_e.data.BYTES_PER_ELEMENT);t.compressedTexSubImage3D(i.TEXTURE_2D_ARRAY,de,0,0,Z,_e.width,_e.height,1,le,Se)}}else t.compressedTexSubImage3D(i.TEXTURE_2D_ARRAY,de,0,0,0,_e.width,_e.height,oe.depth,le,_e.data)}else t.compressedTexImage3D(i.TEXTURE_2D_ARRAY,de,ge,_e.width,_e.height,oe.depth,0,_e.data,0,0);else st("WebGLRenderer: Attempt to load unsupported compressed texture format in .uploadTexture()");else ke?G&&t.texSubImage3D(i.TEXTURE_2D_ARRAY,de,0,0,0,_e.width,_e.height,oe.depth,le,Re,_e.data):t.texImage3D(i.TEXTURE_2D_ARRAY,de,ge,_e.width,_e.height,oe.depth,0,le,Re,_e.data);_.layerUpdates.size>0&&_.clearLayerUpdates()}else{ke&&We&&t.texStorage2D(i.TEXTURE_2D,Le,ge,Fe[0].width,Fe[0].height);for(let de=0,W=Fe.length;de<W;de++)_e=Fe[de],_.format!==Wn?le!==null?ke?G&&t.compressedTexSubImage2D(i.TEXTURE_2D,de,0,0,_e.width,_e.height,le,_e.data):t.compressedTexImage2D(i.TEXTURE_2D,de,ge,_e.width,_e.height,0,_e.data):st("WebGLRenderer: Attempt to load unsupported compressed texture format in .uploadTexture()"):ke?G&&t.texSubImage2D(i.TEXTURE_2D,de,0,0,_e.width,_e.height,le,Re,_e.data):t.texImage2D(i.TEXTURE_2D,de,ge,_e.width,_e.height,0,le,Re,_e.data)}else if(_.isDataArrayTexture)if(ke){if(We&&t.texStorage3D(i.TEXTURE_2D_ARRAY,Le,ge,oe.width,oe.height,oe.depth),G)if(_.layerUpdates.size>0){let de=jh(oe.width,oe.height,_.format,_.type);for(let W of _.layerUpdates){let pe=oe.data.subarray(W*de/oe.data.BYTES_PER_ELEMENT,(W+1)*de/oe.data.BYTES_PER_ELEMENT);t.texSubImage3D(i.TEXTURE_2D_ARRAY,0,0,0,W,oe.width,oe.height,1,le,Re,pe)}_.clearLayerUpdates()}else t.texSubImage3D(i.TEXTURE_2D_ARRAY,0,0,0,0,oe.width,oe.height,oe.depth,le,Re,oe.data)}else t.texImage3D(i.TEXTURE_2D_ARRAY,0,ge,oe.width,oe.height,oe.depth,0,le,Re,oe.data);else if(_.isData3DTexture)ke?(We&&t.texStorage3D(i.TEXTURE_3D,Le,ge,oe.width,oe.height,oe.depth),G&&t.texSubImage3D(i.TEXTURE_3D,0,0,0,0,oe.width,oe.height,oe.depth,le,Re,oe.data)):t.texImage3D(i.TEXTURE_3D,0,ge,oe.width,oe.height,oe.depth,0,le,Re,oe.data);else if(_.isFramebufferTexture){if(We)if(ke)t.texStorage2D(i.TEXTURE_2D,Le,ge,oe.width,oe.height);else{let de=oe.width,W=oe.height;for(let pe=0;pe<Le;pe++)t.texImage2D(i.TEXTURE_2D,pe,ge,de,W,0,le,Re,null),de>>=1,W>>=1}}else if(_.isHTMLTexture){if("texElementImage2D"in i){let de=i.canvas;if(de.hasAttribute("layoutsubtree")||de.setAttribute("layoutsubtree","true"),oe.parentNode!==de){de.appendChild(oe),u.add(_),de.onpaint=W=>{let pe=W.changedElements;for(let Z of u)pe.includes(Z.image)&&(Z.needsUpdate=!0)},de.requestPaint();return}if(i.texElementImage2D.length===3)i.texElementImage2D(i.TEXTURE_2D,i.RGBA8,oe);else{let pe=i.RGBA,Z=i.RGBA,Se=i.UNSIGNED_BYTE;i.texElementImage2D(i.TEXTURE_2D,0,pe,Z,Se,oe)}i.texParameteri(i.TEXTURE_2D,i.TEXTURE_MIN_FILTER,i.LINEAR),i.texParameteri(i.TEXTURE_2D,i.TEXTURE_WRAP_S,i.CLAMP_TO_EDGE),i.texParameteri(i.TEXTURE_2D,i.TEXTURE_WRAP_T,i.CLAMP_TO_EDGE)}}else if(Fe.length>0){if(ke&&We){let de=ct(Fe[0]);t.texStorage2D(i.TEXTURE_2D,Le,ge,de.width,de.height)}for(let de=0,W=Fe.length;de<W;de++)_e=Fe[de],ke?G&&t.texSubImage2D(i.TEXTURE_2D,de,0,0,le,Re,_e):t.texImage2D(i.TEXTURE_2D,de,ge,le,Re,_e);_.generateMipmaps=!1}else if(ke){if(We){let de=ct(oe);t.texStorage2D(i.TEXTURE_2D,Le,ge,de.width,de.height)}G&&t.texSubImage2D(i.TEXTURE_2D,0,0,0,le,Re,oe)}else t.texImage2D(i.TEXTURE_2D,0,ge,le,Re,oe);p(_)&&v(N),$.__version=Y.version,_.onUpdate&&_.onUpdate(_)}I.__version=_.version}function Q(I,_,C){if(_.image.length!==6)return;let N=ht(I,_),V=_.source;t.bindTexture(i.TEXTURE_CUBE_MAP,I.__webglTexture,i.TEXTURE0+C);let Y=n.get(V);if(V.version!==Y.__version||N===!0){t.activeTexture(i.TEXTURE0+C);let $=vt.getPrimaries(vt.workingColorSpace),J=_.colorSpace===ji?null:vt.getPrimaries(_.colorSpace),oe=_.colorSpace===ji||$===J?i.NONE:i.BROWSER_DEFAULT_WEBGL;t.pixelStorei(i.UNPACK_FLIP_Y_WEBGL,_.flipY),t.pixelStorei(i.UNPACK_PREMULTIPLY_ALPHA_WEBGL,_.premultiplyAlpha),t.pixelStorei(i.UNPACK_ALIGNMENT,_.unpackAlignment),t.pixelStorei(i.UNPACK_COLORSPACE_CONVERSION_WEBGL,oe);let le=_.isCompressedTexture||_.image[0].isCompressedTexture,Re=_.image[0]&&_.image[0].isDataTexture,ge=[];for(let Z=0;Z<6;Z++)!le&&!Re?ge[Z]=g(_.image[Z],!0,s.maxCubemapSize):ge[Z]=Re?_.image[Z].image:_.image[Z],ge[Z]=mt(_,ge[Z]);let _e=ge[0],Fe=r.convert(_.format,_.colorSpace),ke=r.convert(_.type),We=x(_.internalFormat,Fe,ke,_.normalized,_.colorSpace),G=_.isVideoTexture!==!0,Le=Y.__version===void 0||N===!0,de=V.dataReady,W=w(_,_e);Ve(i.TEXTURE_CUBE_MAP,_);let pe;if(le){G&&Le&&t.texStorage2D(i.TEXTURE_CUBE_MAP,W,We,_e.width,_e.height);for(let Z=0;Z<6;Z++){pe=ge[Z].mipmaps;for(let Se=0;Se<pe.length;Se++){let me=pe[Se];_.format!==Wn?Fe!==null?G?de&&t.compressedTexSubImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+Z,Se,0,0,me.width,me.height,Fe,me.data):t.compressedTexImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+Z,Se,We,me.width,me.height,0,me.data):st("WebGLRenderer: Attempt to load unsupported compressed texture format in .setTextureCube()"):G?de&&t.texSubImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+Z,Se,0,0,me.width,me.height,Fe,ke,me.data):t.texImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+Z,Se,We,me.width,me.height,0,Fe,ke,me.data)}}}else{if(pe=_.mipmaps,G&&Le){pe.length>0&&W++;let Z=ct(ge[0]);t.texStorage2D(i.TEXTURE_CUBE_MAP,W,We,Z.width,Z.height)}for(let Z=0;Z<6;Z++)if(Re){G?de&&t.texSubImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+Z,0,0,0,ge[Z].width,ge[Z].height,Fe,ke,ge[Z].data):t.texImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+Z,0,We,ge[Z].width,ge[Z].height,0,Fe,ke,ge[Z].data);for(let Se=0;Se<pe.length;Se++){let at=pe[Se].image[Z].image;G?de&&t.texSubImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+Z,Se+1,0,0,at.width,at.height,Fe,ke,at.data):t.texImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+Z,Se+1,We,at.width,at.height,0,Fe,ke,at.data)}}else{G?de&&t.texSubImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+Z,0,0,0,Fe,ke,ge[Z]):t.texImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+Z,0,We,Fe,ke,ge[Z]);for(let Se=0;Se<pe.length;Se++){let me=pe[Se];G?de&&t.texSubImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+Z,Se+1,0,0,Fe,ke,me.image[Z]):t.texImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+Z,Se+1,We,Fe,ke,me.image[Z])}}}p(_)&&v(i.TEXTURE_CUBE_MAP),Y.__version=V.version,_.onUpdate&&_.onUpdate(_)}I.__version=_.version}function te(I,_,C,N,V,Y){let $=r.convert(C.format,C.colorSpace),J=r.convert(C.type),oe=x(C.internalFormat,$,J,C.normalized,C.colorSpace),le=n.get(_),Re=n.get(C);if(Re.__renderTarget=_,!le.__hasExternalTextures){let ge=Math.max(1,_.width>>Y),_e=Math.max(1,_.height>>Y);V===i.TEXTURE_3D||V===i.TEXTURE_2D_ARRAY?t.texImage3D(V,Y,oe,ge,_e,_.depth,0,$,J,null):t.texImage2D(V,Y,oe,ge,_e,0,$,J,null)}t.bindFramebuffer(i.FRAMEBUFFER,I),$e(_)?o.framebufferTexture2DMultisampleEXT(i.FRAMEBUFFER,N,V,Re.__webglTexture,0,Be(_)):(V===i.TEXTURE_2D||V>=i.TEXTURE_CUBE_MAP_POSITIVE_X&&V<=i.TEXTURE_CUBE_MAP_NEGATIVE_Z)&&i.framebufferTexture2D(i.FRAMEBUFFER,N,V,Re.__webglTexture,Y),t.bindFramebuffer(i.FRAMEBUFFER,null)}function be(I,_,C){if(i.bindRenderbuffer(i.RENDERBUFFER,I),_.depthBuffer){let N=_.depthTexture,V=N&&N.isDepthTexture?N.type:null,Y=M(_.stencilBuffer,V),$=_.stencilBuffer?i.DEPTH_STENCIL_ATTACHMENT:i.DEPTH_ATTACHMENT;$e(_)?o.renderbufferStorageMultisampleEXT(i.RENDERBUFFER,Be(_),Y,_.width,_.height):C?i.renderbufferStorageMultisample(i.RENDERBUFFER,Be(_),Y,_.width,_.height):i.renderbufferStorage(i.RENDERBUFFER,Y,_.width,_.height),i.framebufferRenderbuffer(i.FRAMEBUFFER,$,i.RENDERBUFFER,I)}else{let N=_.textures;for(let V=0;V<N.length;V++){let Y=N[V],$=r.convert(Y.format,Y.colorSpace),J=r.convert(Y.type),oe=x(Y.internalFormat,$,J,Y.normalized,Y.colorSpace);$e(_)?o.renderbufferStorageMultisampleEXT(i.RENDERBUFFER,Be(_),oe,_.width,_.height):C?i.renderbufferStorageMultisample(i.RENDERBUFFER,Be(_),oe,_.width,_.height):i.renderbufferStorage(i.RENDERBUFFER,oe,_.width,_.height)}}i.bindRenderbuffer(i.RENDERBUFFER,null)}function Ie(I,_,C){let N=_.isWebGLCubeRenderTarget===!0;if(t.bindFramebuffer(i.FRAMEBUFFER,I),!(_.depthTexture&&_.depthTexture.isDepthTexture))throw new Error("THREE.WebGLTextures: renderTarget.depthTexture must be an instance of THREE.DepthTexture.");let V=n.get(_.depthTexture);if(V.__renderTarget=_,(!V.__webglTexture||_.depthTexture.image.width!==_.width||_.depthTexture.image.height!==_.height)&&(_.depthTexture.image.width=_.width,_.depthTexture.image.height=_.height,_.depthTexture.needsUpdate=!0),N){if(V.__webglInit===void 0&&(V.__webglInit=!0,_.depthTexture.addEventListener("dispose",R)),V.__webglTexture===void 0){V.__webglTexture=i.createTexture(),t.bindTexture(i.TEXTURE_CUBE_MAP,V.__webglTexture),Ve(i.TEXTURE_CUBE_MAP,_.depthTexture);let le=r.convert(_.depthTexture.format),Re=r.convert(_.depthTexture.type),ge;_.depthTexture.format===gi?ge=i.DEPTH_COMPONENT24:_.depthTexture.format===us&&(ge=i.DEPTH24_STENCIL8);for(let _e=0;_e<6;_e++)i.texImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+_e,0,ge,_.width,_.height,0,le,Re,null)}}else se(_.depthTexture,0);let Y=V.__webglTexture,$=Be(_),J=N?i.TEXTURE_CUBE_MAP_POSITIVE_X+C:i.TEXTURE_2D,oe=_.depthTexture.format===us?i.DEPTH_STENCIL_ATTACHMENT:i.DEPTH_ATTACHMENT;if(_.depthTexture.format===gi)$e(_)?o.framebufferTexture2DMultisampleEXT(i.FRAMEBUFFER,oe,J,Y,0,$):i.framebufferTexture2D(i.FRAMEBUFFER,oe,J,Y,0);else if(_.depthTexture.format===us)$e(_)?o.framebufferTexture2DMultisampleEXT(i.FRAMEBUFFER,oe,J,Y,0,$):i.framebufferTexture2D(i.FRAMEBUFFER,oe,J,Y,0);else throw new Error("THREE.WebGLTextures: Unknown depthTexture format.")}function ee(I){let _=n.get(I),C=I.isWebGLCubeRenderTarget===!0;if(_.__boundDepthTexture!==I.depthTexture){let N=I.depthTexture;if(_.__depthDisposeCallback&&_.__depthDisposeCallback(),N){let V=()=>{delete _.__boundDepthTexture,delete _.__depthDisposeCallback,N.removeEventListener("dispose",V)};N.addEventListener("dispose",V),_.__depthDisposeCallback=V}_.__boundDepthTexture=N}if(I.depthTexture&&!_.__autoAllocateDepthBuffer)if(C)for(let N=0;N<6;N++)Ie(_.__webglFramebuffer[N],I,N);else{let N=I.texture.mipmaps;N&&N.length>0?Ie(_.__webglFramebuffer[0],I,0):Ie(_.__webglFramebuffer,I,0)}else if(C){_.__webglDepthbuffer=[];for(let N=0;N<6;N++)if(t.bindFramebuffer(i.FRAMEBUFFER,_.__webglFramebuffer[N]),_.__webglDepthbuffer[N]===void 0)_.__webglDepthbuffer[N]=i.createRenderbuffer(),be(_.__webglDepthbuffer[N],I,!1);else{let V=I.stencilBuffer?i.DEPTH_STENCIL_ATTACHMENT:i.DEPTH_ATTACHMENT,Y=_.__webglDepthbuffer[N];i.bindRenderbuffer(i.RENDERBUFFER,Y),i.framebufferRenderbuffer(i.FRAMEBUFFER,V,i.RENDERBUFFER,Y)}}else{let N=I.texture.mipmaps;if(N&&N.length>0?t.bindFramebuffer(i.FRAMEBUFFER,_.__webglFramebuffer[0]):t.bindFramebuffer(i.FRAMEBUFFER,_.__webglFramebuffer),_.__webglDepthbuffer===void 0)_.__webglDepthbuffer=i.createRenderbuffer(),be(_.__webglDepthbuffer,I,!1);else{let V=I.stencilBuffer?i.DEPTH_STENCIL_ATTACHMENT:i.DEPTH_ATTACHMENT,Y=_.__webglDepthbuffer;i.bindRenderbuffer(i.RENDERBUFFER,Y),i.framebufferRenderbuffer(i.FRAMEBUFFER,V,i.RENDERBUFFER,Y)}}t.bindFramebuffer(i.FRAMEBUFFER,null)}function ue(I,_,C){let N=n.get(I);_!==void 0&&te(N.__webglFramebuffer,I,I.texture,i.COLOR_ATTACHMENT0,i.TEXTURE_2D,0),C!==void 0&&ee(I)}function ce(I){let _=I.texture,C=n.get(I),N=n.get(_);I.addEventListener("dispose",y);let V=I.textures,Y=I.isWebGLCubeRenderTarget===!0,$=V.length>1;if($||(N.__webglTexture===void 0&&(N.__webglTexture=i.createTexture()),N.__version=_.version,a.memory.textures++),Y){C.__webglFramebuffer=[];for(let J=0;J<6;J++)if(_.mipmaps&&_.mipmaps.length>0){C.__webglFramebuffer[J]=[];for(let oe=0;oe<_.mipmaps.length;oe++)C.__webglFramebuffer[J][oe]=i.createFramebuffer()}else C.__webglFramebuffer[J]=i.createFramebuffer()}else{if(_.mipmaps&&_.mipmaps.length>0){C.__webglFramebuffer=[];for(let J=0;J<_.mipmaps.length;J++)C.__webglFramebuffer[J]=i.createFramebuffer()}else C.__webglFramebuffer=i.createFramebuffer();if($)for(let J=0,oe=V.length;J<oe;J++){let le=n.get(V[J]);le.__webglTexture===void 0&&(le.__webglTexture=i.createTexture(),a.memory.textures++)}if(I.samples>0&&$e(I)===!1){C.__webglMultisampledFramebuffer=i.createFramebuffer(),C.__webglColorRenderbuffer=[],t.bindFramebuffer(i.FRAMEBUFFER,C.__webglMultisampledFramebuffer);for(let J=0;J<V.length;J++){let oe=V[J];C.__webglColorRenderbuffer[J]=i.createRenderbuffer(),i.bindRenderbuffer(i.RENDERBUFFER,C.__webglColorRenderbuffer[J]);let le=r.convert(oe.format,oe.colorSpace),Re=r.convert(oe.type),ge=x(oe.internalFormat,le,Re,oe.normalized,oe.colorSpace,I.isXRRenderTarget===!0),_e=Be(I);i.renderbufferStorageMultisample(i.RENDERBUFFER,_e,ge,I.width,I.height),i.framebufferRenderbuffer(i.FRAMEBUFFER,i.COLOR_ATTACHMENT0+J,i.RENDERBUFFER,C.__webglColorRenderbuffer[J])}i.bindRenderbuffer(i.RENDERBUFFER,null),I.depthBuffer&&(C.__webglDepthRenderbuffer=i.createRenderbuffer(),be(C.__webglDepthRenderbuffer,I,!0)),t.bindFramebuffer(i.FRAMEBUFFER,null)}}if(Y){t.bindTexture(i.TEXTURE_CUBE_MAP,N.__webglTexture),Ve(i.TEXTURE_CUBE_MAP,_);for(let J=0;J<6;J++)if(_.mipmaps&&_.mipmaps.length>0)for(let oe=0;oe<_.mipmaps.length;oe++)te(C.__webglFramebuffer[J][oe],I,_,i.COLOR_ATTACHMENT0,i.TEXTURE_CUBE_MAP_POSITIVE_X+J,oe);else te(C.__webglFramebuffer[J],I,_,i.COLOR_ATTACHMENT0,i.TEXTURE_CUBE_MAP_POSITIVE_X+J,0);p(_)&&v(i.TEXTURE_CUBE_MAP),t.unbindTexture()}else if($){for(let J=0,oe=V.length;J<oe;J++){let le=V[J],Re=n.get(le),ge=i.TEXTURE_2D;(I.isWebGL3DRenderTarget||I.isWebGLArrayRenderTarget)&&(ge=I.isWebGL3DRenderTarget?i.TEXTURE_3D:i.TEXTURE_2D_ARRAY),t.bindTexture(ge,Re.__webglTexture),Ve(ge,le),te(C.__webglFramebuffer,I,le,i.COLOR_ATTACHMENT0+J,ge,0),p(le)&&v(ge)}t.unbindTexture()}else{let J=i.TEXTURE_2D;if((I.isWebGL3DRenderTarget||I.isWebGLArrayRenderTarget)&&(J=I.isWebGL3DRenderTarget?i.TEXTURE_3D:i.TEXTURE_2D_ARRAY),t.bindTexture(J,N.__webglTexture),Ve(J,_),_.mipmaps&&_.mipmaps.length>0)for(let oe=0;oe<_.mipmaps.length;oe++)te(C.__webglFramebuffer[oe],I,_,i.COLOR_ATTACHMENT0,J,oe);else te(C.__webglFramebuffer,I,_,i.COLOR_ATTACHMENT0,J,0);p(_)&&v(J),t.unbindTexture()}I.depthBuffer&&ee(I)}function re(I){let _=I.textures;for(let C=0,N=_.length;C<N;C++){let V=_[C];if(p(V)){let Y=S(I),$=n.get(V).__webglTexture;t.bindTexture(Y,$),v(Y),t.unbindTexture()}}}let ve=[],De=[];function ye(I){if(I.samples>0){if($e(I)===!1){let _=I.textures,C=I.width,N=I.height,V=i.COLOR_BUFFER_BIT,Y=I.stencilBuffer?i.DEPTH_STENCIL_ATTACHMENT:i.DEPTH_ATTACHMENT,$=n.get(I),J=_.length>1;if(J)for(let le=0;le<_.length;le++)t.bindFramebuffer(i.FRAMEBUFFER,$.__webglMultisampledFramebuffer),i.framebufferRenderbuffer(i.FRAMEBUFFER,i.COLOR_ATTACHMENT0+le,i.RENDERBUFFER,null),t.bindFramebuffer(i.FRAMEBUFFER,$.__webglFramebuffer),i.framebufferTexture2D(i.DRAW_FRAMEBUFFER,i.COLOR_ATTACHMENT0+le,i.TEXTURE_2D,null,0);t.bindFramebuffer(i.READ_FRAMEBUFFER,$.__webglMultisampledFramebuffer);let oe=I.texture.mipmaps;oe&&oe.length>0?t.bindFramebuffer(i.DRAW_FRAMEBUFFER,$.__webglFramebuffer[0]):t.bindFramebuffer(i.DRAW_FRAMEBUFFER,$.__webglFramebuffer);for(let le=0;le<_.length;le++){if(I.resolveDepthBuffer&&(I.depthBuffer&&(V|=i.DEPTH_BUFFER_BIT),I.stencilBuffer&&I.resolveStencilBuffer&&(V|=i.STENCIL_BUFFER_BIT)),J){i.framebufferRenderbuffer(i.READ_FRAMEBUFFER,i.COLOR_ATTACHMENT0,i.RENDERBUFFER,$.__webglColorRenderbuffer[le]);let Re=n.get(_[le]).__webglTexture;i.framebufferTexture2D(i.DRAW_FRAMEBUFFER,i.COLOR_ATTACHMENT0,i.TEXTURE_2D,Re,0)}i.blitFramebuffer(0,0,C,N,0,0,C,N,V,i.NEAREST),l===!0&&(ve.length=0,De.length=0,ve.push(i.COLOR_ATTACHMENT0+le),I.depthBuffer&&I.storeMultisampledDepthBuffer===!1&&(ve.push(Y),De.push(Y),i.invalidateFramebuffer(i.DRAW_FRAMEBUFFER,De)),i.invalidateFramebuffer(i.READ_FRAMEBUFFER,ve))}if(t.bindFramebuffer(i.READ_FRAMEBUFFER,null),t.bindFramebuffer(i.DRAW_FRAMEBUFFER,null),J)for(let le=0;le<_.length;le++){t.bindFramebuffer(i.FRAMEBUFFER,$.__webglMultisampledFramebuffer),i.framebufferRenderbuffer(i.FRAMEBUFFER,i.COLOR_ATTACHMENT0+le,i.RENDERBUFFER,$.__webglColorRenderbuffer[le]);let Re=n.get(_[le]).__webglTexture;t.bindFramebuffer(i.FRAMEBUFFER,$.__webglFramebuffer),i.framebufferTexture2D(i.DRAW_FRAMEBUFFER,i.COLOR_ATTACHMENT0+le,i.TEXTURE_2D,Re,0)}t.bindFramebuffer(i.DRAW_FRAMEBUFFER,$.__webglMultisampledFramebuffer)}else if(I.depthBuffer&&I.storeMultisampledDepthBuffer===!1&&l){let _=I.stencilBuffer?i.DEPTH_STENCIL_ATTACHMENT:i.DEPTH_ATTACHMENT;i.invalidateFramebuffer(i.DRAW_FRAMEBUFFER,[_])}}}function Be(I){return Math.min(s.maxSamples,I.samples)}function $e(I){let _=n.get(I);return I.samples>0&&e.has("WEBGL_multisampled_render_to_texture")===!0&&_.__useRenderToTexture!==!1}function F(I){let _=a.render.frame;h.get(I)!==_&&(h.set(I,_),I.update())}function mt(I,_){let C=I.colorSpace,N=I.format,V=I.type;return I.isCompressedTexture===!0||I.isVideoTexture===!0||C!==Rn&&C!==ji&&(vt.getTransfer(C)===Pt?(N!==Wn||V!==Fn)&&st("WebGLTextures: sRGB encoded textures have to use RGBAFormat and UnsignedByteType."):ut("WebGLTextures: Unsupported texture color space:",C)),_}function ct(I){return typeof HTMLImageElement<"u"&&I instanceof HTMLImageElement?(c.width=I.naturalWidth||I.width,c.height=I.naturalHeight||I.height):typeof VideoFrame<"u"&&I instanceof VideoFrame?(c.width=I.displayWidth,c.height=I.displayHeight):(c.width=I.width,c.height=I.height),c}this.allocateTextureUnit=K,this.resetTextureUnits=B,this.getTextureUnits=L,this.setTextureUnits=U,this.setTexture2D=se,this.setTexture2DArray=O,this.setTexture3D=H,this.setTextureCube=ae,this.rebindTextures=ue,this.setupRenderTarget=ce,this.updateRenderTargetMipmap=re,this.updateMultisampleRenderTarget=ye,this.setupDepthRenderbuffer=ee,this.setupFrameBufferTexture=te,this.useMultisampledRTT=$e,this.isReversedDepthBuffer=function(){return t.buffers.depth.getReversed()}}function cv(i,e){function t(n,s=ji){let r,a=vt.getTransfer(s);if(n===Fn)return i.UNSIGNED_BYTE;if(n===bc)return i.UNSIGNED_SHORT_4_4_4_4;if(n===xc)return i.UNSIGNED_SHORT_5_5_5_1;if(n===Lh)return i.UNSIGNED_INT_5_9_9_9_REV;if(n===Nh)return i.UNSIGNED_INT_10F_11F_11F_REV;if(n===Ih)return i.BYTE;if(n===Dh)return i.SHORT;if(n===Ir)return i.UNSIGNED_SHORT;if(n===_c)return i.INT;if(n===oi)return i.UNSIGNED_INT;if(n===Hn)return i.FLOAT;if(n===ci)return i.HALF_FLOAT;if(n===Fh)return i.ALPHA;if(n===Uh)return i.RGB;if(n===Wn)return i.RGBA;if(n===gi)return i.DEPTH_COMPONENT;if(n===us)return i.DEPTH_STENCIL;if(n===vc)return i.RED;if(n===yc)return i.RED_INTEGER;if(n===ds)return i.RG;if(n===Mc)return i.RG_INTEGER;if(n===Sc)return i.RGBA_INTEGER;if(n===ka||n===Ba||n===za||n===Ga)if(a===Pt)if(r=e.get("WEBGL_compressed_texture_s3tc_srgb"),r!==null){if(n===ka)return r.COMPRESSED_SRGB_S3TC_DXT1_EXT;if(n===Ba)return r.COMPRESSED_SRGB_ALPHA_S3TC_DXT1_EXT;if(n===za)return r.COMPRESSED_SRGB_ALPHA_S3TC_DXT3_EXT;if(n===Ga)return r.COMPRESSED_SRGB_ALPHA_S3TC_DXT5_EXT}else return null;else if(r=e.get("WEBGL_compressed_texture_s3tc"),r!==null){if(n===ka)return r.COMPRESSED_RGB_S3TC_DXT1_EXT;if(n===Ba)return r.COMPRESSED_RGBA_S3TC_DXT1_EXT;if(n===za)return r.COMPRESSED_RGBA_S3TC_DXT3_EXT;if(n===Ga)return r.COMPRESSED_RGBA_S3TC_DXT5_EXT}else return null;if(n===wc||n===Tc||n===Ec||n===Ac)if(r=e.get("WEBGL_compressed_texture_pvrtc"),r!==null){if(n===wc)return r.COMPRESSED_RGB_PVRTC_4BPPV1_IMG;if(n===Tc)return r.COMPRESSED_RGB_PVRTC_2BPPV1_IMG;if(n===Ec)return r.COMPRESSED_RGBA_PVRTC_4BPPV1_IMG;if(n===Ac)return r.COMPRESSED_RGBA_PVRTC_2BPPV1_IMG}else return null;if(n===Rc||n===Cc||n===Pc||n===Ic||n===Dc||n===Va||n===Lc)if(r=e.get("WEBGL_compressed_texture_etc"),r!==null){if(n===Rc||n===Cc)return a===Pt?r.COMPRESSED_SRGB8_ETC2:r.COMPRESSED_RGB8_ETC2;if(n===Pc)return a===Pt?r.COMPRESSED_SRGB8_ALPHA8_ETC2_EAC:r.COMPRESSED_RGBA8_ETC2_EAC;if(n===Ic)return r.COMPRESSED_R11_EAC;if(n===Dc)return r.COMPRESSED_SIGNED_R11_EAC;if(n===Va)return r.COMPRESSED_RG11_EAC;if(n===Lc)return r.COMPRESSED_SIGNED_RG11_EAC}else return null;if(n===Nc||n===Fc||n===Uc||n===Oc||n===kc||n===Bc||n===zc||n===Gc||n===Vc||n===Hc||n===Wc||n===jc||n===qc||n===Xc)if(r=e.get("WEBGL_compressed_texture_astc"),r!==null){if(n===Nc)return a===Pt?r.COMPRESSED_SRGB8_ALPHA8_ASTC_4x4_KHR:r.COMPRESSED_RGBA_ASTC_4x4_KHR;if(n===Fc)return a===Pt?r.COMPRESSED_SRGB8_ALPHA8_ASTC_5x4_KHR:r.COMPRESSED_RGBA_ASTC_5x4_KHR;if(n===Uc)return a===Pt?r.COMPRESSED_SRGB8_ALPHA8_ASTC_5x5_KHR:r.COMPRESSED_RGBA_ASTC_5x5_KHR;if(n===Oc)return a===Pt?r.COMPRESSED_SRGB8_ALPHA8_ASTC_6x5_KHR:r.COMPRESSED_RGBA_ASTC_6x5_KHR;if(n===kc)return a===Pt?r.COMPRESSED_SRGB8_ALPHA8_ASTC_6x6_KHR:r.COMPRESSED_RGBA_ASTC_6x6_KHR;if(n===Bc)return a===Pt?r.COMPRESSED_SRGB8_ALPHA8_ASTC_8x5_KHR:r.COMPRESSED_RGBA_ASTC_8x5_KHR;if(n===zc)return a===Pt?r.COMPRESSED_SRGB8_ALPHA8_ASTC_8x6_KHR:r.COMPRESSED_RGBA_ASTC_8x6_KHR;if(n===Gc)return a===Pt?r.COMPRESSED_SRGB8_ALPHA8_ASTC_8x8_KHR:r.COMPRESSED_RGBA_ASTC_8x8_KHR;if(n===Vc)return a===Pt?r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x5_KHR:r.COMPRESSED_RGBA_ASTC_10x5_KHR;if(n===Hc)return a===Pt?r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x6_KHR:r.COMPRESSED_RGBA_ASTC_10x6_KHR;if(n===Wc)return a===Pt?r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x8_KHR:r.COMPRESSED_RGBA_ASTC_10x8_KHR;if(n===jc)return a===Pt?r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x10_KHR:r.COMPRESSED_RGBA_ASTC_10x10_KHR;if(n===qc)return a===Pt?r.COMPRESSED_SRGB8_ALPHA8_ASTC_12x10_KHR:r.COMPRESSED_RGBA_ASTC_12x10_KHR;if(n===Xc)return a===Pt?r.COMPRESSED_SRGB8_ALPHA8_ASTC_12x12_KHR:r.COMPRESSED_RGBA_ASTC_12x12_KHR}else return null;if(n===Kc||n===Yc||n===Jc)if(r=e.get("EXT_texture_compression_bptc"),r!==null){if(n===Kc)return a===Pt?r.COMPRESSED_SRGB_ALPHA_BPTC_UNORM_EXT:r.COMPRESSED_RGBA_BPTC_UNORM_EXT;if(n===Yc)return r.COMPRESSED_RGB_BPTC_SIGNED_FLOAT_EXT;if(n===Jc)return r.COMPRESSED_RGB_BPTC_UNSIGNED_FLOAT_EXT}else return null;if(n===Zc||n===$c||n===Ha||n===Qc)if(r=e.get("EXT_texture_compression_rgtc"),r!==null){if(n===Zc)return r.COMPRESSED_RED_RGTC1_EXT;if(n===$c)return r.COMPRESSED_SIGNED_RED_RGTC1_EXT;if(n===Ha)return r.COMPRESSED_RED_GREEN_RGTC2_EXT;if(n===Qc)return r.COMPRESSED_SIGNED_RED_GREEN_RGTC2_EXT}else return null;return n===Dr?i.UNSIGNED_INT_24_8:i[n]!==void 0?i[n]:null}return{convert:t}}var lv=`
void main() {

	gl_Position = vec4( position, 1.0 );

}`,hv=`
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

}`,ru=class{constructor(){this.texture=null,this.mesh=null,this.depthNear=0,this.depthFar=0}init(e,t){if(this.texture===null){let n=new pa(e.texture);(e.depthNear!==t.depthNear||e.depthFar!==t.depthFar)&&(this.depthNear=e.depthNear,this.depthFar=e.depthFar),this.texture=n}}getMesh(e){if(this.texture!==null&&this.mesh===null){let t=e.cameras[0].viewport,n=new Vn({vertexShader:lv,fragmentShader:hv,uniforms:{depthColor:{value:this.texture},depthWidth:{value:t.z},depthHeight:{value:t.w}}});this.mesh=new dt(new Ta(20,20),n)}return this.mesh}reset(){this.texture=null,this.mesh=null}getDepthTexture(){return this.texture}},au=class extends ii{constructor(e,t){super();let n=this,s=null,r=1,a=null,o="local-floor",l=1,c=null,h=null,u=null,d=null,f=null,m=null,b=typeof XRWebGLBinding<"u",g=new ru,p={},v=t.getContextAttributes(),S=null,x=null,M=[],w=[],R=new Ee,y=null,E=null,T=new sn;T.viewport=new Lt;let P=new sn;P.viewport=new Lt;let D=[T,P],B=new dc,L=null,U=null;this.cameraAutoUpdate=!0,this.enabled=!1,this.isPresenting=!1,this.getController=function(ie){let fe=M[ie];return fe===void 0&&(fe=new pr,M[ie]=fe),fe.getTargetRaySpace()},this.getControllerGrip=function(ie){let fe=M[ie];return fe===void 0&&(fe=new pr,M[ie]=fe),fe.getGripSpace()},this.getHand=function(ie){let fe=M[ie];return fe===void 0&&(fe=new pr,M[ie]=fe),fe.getHandSpace()};function K(ie){let fe=w.indexOf(ie.inputSource);if(fe===-1)return;let Ne=M[fe];Ne!==void 0&&(Ne.update(ie.inputSource,ie.frame,c||a),Ne.dispatchEvent({type:ie.type,data:ie.inputSource}))}function X(){s.removeEventListener("select",K),s.removeEventListener("selectstart",K),s.removeEventListener("selectend",K),s.removeEventListener("squeeze",K),s.removeEventListener("squeezestart",K),s.removeEventListener("squeezeend",K),s.removeEventListener("end",X),s.removeEventListener("inputsourceschange",se);for(let ie=0;ie<M.length;ie++){let fe=w[ie];fe!==null&&(w[ie]=null,M[ie].disconnect(fe))}L=null,U=null,g.reset();for(let ie in p)delete p[ie];if(e.setRenderTarget(S),f=null,d=null,u=null,s=null,x=null,ht.stop(),n.isPresenting=!1,e.setPixelRatio(y),e.setSize(R.width,R.height,!1),E!==null){let ie=E.camera;ie.fov=E.fov,ie.zoom=E.zoom,ie.updateProjectionMatrix(),E=null}n.dispatchEvent({type:"sessionend"})}this.setFramebufferScaleFactor=function(ie){r=ie,n.isPresenting===!0&&st("WebXRManager: Cannot change framebuffer scale while presenting.")},this.setReferenceSpaceType=function(ie){o=ie,n.isPresenting===!0&&st("WebXRManager: Cannot change reference space type while presenting.")},this.getReferenceSpace=function(){return c||a},this.setReferenceSpace=function(ie){c=ie},this.getBaseLayer=function(){return d!==null?d:f},this.getBinding=function(){return u===null&&b&&(u=new XRWebGLBinding(s,t)),u},this.getFrame=function(){return m},this.getSession=function(){return s},this.setSession=async function(ie){if(s=ie,s!==null){if(S=e.getRenderTarget(),s.addEventListener("select",K),s.addEventListener("selectstart",K),s.addEventListener("selectend",K),s.addEventListener("squeeze",K),s.addEventListener("squeezestart",K),s.addEventListener("squeezeend",K),s.addEventListener("end",X),s.addEventListener("inputsourceschange",se),v.xrCompatible!==!0&&await t.makeXRCompatible(),y=e.getPixelRatio(),e.getSize(R),b&&"createProjectionLayer"in XRWebGLBinding.prototype){let Ne=null,Q=null,te=null;v.depth&&(te=v.stencil?t.DEPTH24_STENCIL8:t.DEPTH_COMPONENT24,Ne=v.stencil?us:gi,Q=v.stencil?Dr:oi);let be={colorFormat:t.RGBA8,depthFormat:te,scaleFactor:r};u=this.getBinding(),d=u.createProjectionLayer(be),s.updateRenderState({layers:[d]}),e.setPixelRatio(1),e.setSize(d.textureWidth,d.textureHeight,!1),x=new In(d.textureWidth,d.textureHeight,{format:Wn,type:Fn,depthTexture:new ss(d.textureWidth,d.textureHeight,Q,void 0,void 0,void 0,void 0,void 0,void 0,Ne),stencilBuffer:v.stencil,colorSpace:e.outputColorSpace,samples:v.antialias?4:0,resolveDepthBuffer:d.ignoreDepthValues===!1,resolveStencilBuffer:d.ignoreDepthValues===!1,storeMultisampledDepthBuffer:d.ignoreDepthValues===!1,storeMultisampledStencilBuffer:d.ignoreDepthValues===!1})}else{let Ne={antialias:v.antialias,alpha:!0,depth:v.depth,stencil:v.stencil,framebufferScaleFactor:r};f=new XRWebGLLayer(s,t,Ne),s.updateRenderState({baseLayer:f}),e.setPixelRatio(1),e.setSize(f.framebufferWidth,f.framebufferHeight,!1),x=new In(f.framebufferWidth,f.framebufferHeight,{format:Wn,type:Fn,colorSpace:e.outputColorSpace,stencilBuffer:v.stencil,resolveDepthBuffer:f.ignoreDepthValues===!1,resolveStencilBuffer:f.ignoreDepthValues===!1,storeMultisampledDepthBuffer:f.ignoreDepthValues===!1,storeMultisampledStencilBuffer:f.ignoreDepthValues===!1})}x.isXRRenderTarget=!0,this.setFoveation(l),c=null,a=await s.requestReferenceSpace(o),ht.setContext(s),ht.start(),n.isPresenting=!0,n.dispatchEvent({type:"sessionstart"})}},this.getEnvironmentBlendMode=function(){if(s!==null)return s.environmentBlendMode},this.getDepthTexture=function(){return g.getDepthTexture()};function se(ie){for(let fe=0;fe<ie.removed.length;fe++){let Ne=ie.removed[fe],Q=w.indexOf(Ne);Q>=0&&(w[Q]=null,M[Q].disconnect(Ne))}for(let fe=0;fe<ie.added.length;fe++){let Ne=ie.added[fe],Q=w.indexOf(Ne);if(Q===-1){for(let be=0;be<M.length;be++)if(be>=w.length){w.push(Ne),Q=be;break}else if(w[be]===null){w[be]=Ne,Q=be;break}if(Q===-1)break}let te=M[Q];te&&te.connect(Ne)}}let O=new z,H=new z;function ae(ie,fe,Ne){O.setFromMatrixPosition(fe.matrixWorld),H.setFromMatrixPosition(Ne.matrixWorld);let Q=O.distanceTo(H),te=fe.projectionMatrix.elements,be=Ne.projectionMatrix.elements,Ie=te[14]/(te[10]-1),ee=te[14]/(te[10]+1),ue=(te[9]+1)/te[5],ce=(te[9]-1)/te[5],re=(te[8]-1)/te[0],ve=(be[8]+1)/be[0],De=Ie*re,ye=Ie*ve,Be=Q/(-re+ve),$e=Be*-re;if(fe.matrixWorld.decompose(ie.position,ie.quaternion,ie.scale),ie.translateX($e),ie.translateZ(Be),ie.matrixWorld.compose(ie.position,ie.quaternion,ie.scale),ie.matrixWorldInverse.copy(ie.matrixWorld).invert(),te[10]===-1)ie.projectionMatrix.copy(fe.projectionMatrix),ie.projectionMatrixInverse.copy(fe.projectionMatrixInverse);else{let F=Ie+Be,mt=ee+Be,ct=De-$e,I=ye+(Q-$e),_=ue*ee/mt*F,C=ce*ee/mt*F;ie.projectionMatrix.makePerspective(ct,I,_,C,F,mt),ie.projectionMatrixInverse.copy(ie.projectionMatrix).invert()}}function Ae(ie,fe){fe===null?ie.matrixWorld.copy(ie.matrix):ie.matrixWorld.multiplyMatrices(fe.matrixWorld,ie.matrix),ie.matrixWorldInverse.copy(ie.matrixWorld).invert()}this.updateCamera=function(ie){if(s===null)return;let fe=ie.near,Ne=ie.far;g.texture!==null&&(g.depthNear>0&&(fe=g.depthNear),g.depthFar>0&&(Ne=g.depthFar)),B.near=P.near=T.near=fe,B.far=P.far=T.far=Ne,(L!==B.near||U!==B.far)&&(s.updateRenderState({depthNear:B.near,depthFar:B.far}),L=B.near,U=B.far),B.layers.mask=ie.layers.mask|6,T.layers.mask=B.layers.mask&-5,P.layers.mask=B.layers.mask&-3;let Q=ie.parent,te=B.cameras;Ae(B,Q);for(let be=0;be<te.length;be++)Ae(te[be],Q);te.length===2?ae(B,T,P):B.projectionMatrix.copy(T.projectionMatrix),E===null&&ie.isPerspectiveCamera&&(E={camera:ie,fov:ie.fov,zoom:ie.zoom}),we(ie,B,Q)};function we(ie,fe,Ne){Ne===null?ie.matrix.copy(fe.matrixWorld):(ie.matrix.copy(Ne.matrixWorld),ie.matrix.invert(),ie.matrix.multiply(fe.matrixWorld)),ie.matrix.decompose(ie.position,ie.quaternion,ie.scale),ie.updateMatrixWorld(!0),ie.projectionMatrix.copy(fe.projectionMatrix),ie.projectionMatrixInverse.copy(fe.projectionMatrixInverse),ie.isPerspectiveCamera&&(ie.fov=ws*2*Math.atan(1/ie.projectionMatrix.elements[5]),ie.zoom=1)}this.getCamera=function(){return B},this.getFoveation=function(){if(!(d===null&&f===null))return l},this.setFoveation=function(ie){l=ie,d!==null&&(d.fixedFoveation=ie),f!==null&&f.fixedFoveation!==void 0&&(f.fixedFoveation=ie)},this.hasDepthSensing=function(){return g.texture!==null},this.getDepthSensingMesh=function(){return g.getMesh(B)},this.getCameraTexture=function(ie){return p[ie]};let je=null;function Ve(ie,fe){if(h=fe.getViewerPose(c||a),m=fe,h!==null){let Ne=h.views;f!==null&&(e.setRenderTargetFramebuffer(x,f.framebuffer),e.setRenderTarget(x));let Q=!1;Ne.length!==B.cameras.length&&(B.cameras.length=0,Q=!0);for(let ee=0;ee<Ne.length;ee++){let ue=Ne[ee],ce=null;if(f!==null)ce=f.getViewport(ue);else{let ve=u.getViewSubImage(d,ue);ce=ve.viewport,ee===0&&(e.setRenderTargetTextures(x,ve.colorTexture,ve.depthStencilTexture),e.setRenderTarget(x))}let re=D[ee];re===void 0&&(re=new sn,re.layers.enable(ee),re.viewport=new Lt,D[ee]=re),re.matrix.fromArray(ue.transform.matrix),re.matrix.decompose(re.position,re.quaternion,re.scale),re.projectionMatrix.fromArray(ue.projectionMatrix),re.projectionMatrixInverse.copy(re.projectionMatrix).invert(),re.viewport.set(ce.x,ce.y,ce.width,ce.height),ee===0&&(B.matrix.copy(re.matrix),B.matrix.decompose(B.position,B.quaternion,B.scale)),Q===!0&&B.cameras.push(re)}let te=s.enabledFeatures;if(te&&te.includes("depth-sensing")&&s.depthUsage=="gpu-optimized"&&b){u=n.getBinding();let ee=u.getDepthInformation(Ne[0]);ee&&ee.isValid&&ee.texture&&g.init(ee,s.renderState)}if(te&&te.includes("camera-access")&&b){e.state.unbindTexture(),u=n.getBinding();for(let ee=0;ee<Ne.length;ee++){let ue=Ne[ee].camera;if(ue){let ce=p[ue];ce||(ce=new pa,p[ue]=ce);let re=u.getCameraImage(ue);ce.sourceTexture=re}}}}for(let Ne=0;Ne<M.length;Ne++){let Q=w[Ne],te=M[Ne];Q!==null&&te!==void 0&&te.update(Q,fe,c||a)}je&&je(ie,fe),fe.detectedPlanes&&n.dispatchEvent({type:"planesdetected",data:fe}),m=null}let ht=new np;ht.setAnimationLoop(Ve),this.setAnimationLoop=function(ie){je=ie},this.dispose=function(){}}},uv=new gt,cp=new pt;cp.set(-1,0,0,0,1,0,0,0,1);function dv(i,e){function t(g,p){g.matrixAutoUpdate===!0&&g.updateMatrix(),p.value.copy(g.matrix)}function n(g,p){p.color.getRGB(g.fogColor.value,Vh(i)),p.isFog?(g.fogNear.value=p.near,g.fogFar.value=p.far):p.isFogExp2&&(g.fogDensity.value=p.density)}function s(g,p,v,S,x){p.isNodeMaterial?p.uniformsNeedUpdate=!1:p.isMeshBasicMaterial?r(g,p):p.isMeshLambertMaterial?(r(g,p),p.envMap&&(g.envMapIntensity.value=p.envMapIntensity)):p.isMeshToonMaterial?(r(g,p),u(g,p)):p.isMeshPhongMaterial?(r(g,p),h(g,p),p.envMap&&(g.envMapIntensity.value=p.envMapIntensity)):p.isMeshStandardMaterial?(r(g,p),d(g,p),p.isMeshPhysicalMaterial&&f(g,p,x)):p.isMeshMatcapMaterial?(r(g,p),m(g,p)):p.isMeshDepthMaterial?r(g,p):p.isMeshDistanceMaterial?(r(g,p),b(g,p)):p.isMeshNormalMaterial?r(g,p):p.isLineBasicMaterial?(a(g,p),p.isLineDashedMaterial&&o(g,p)):p.isPointsMaterial?l(g,p,v,S):p.isSpriteMaterial?c(g,p):p.isShadowMaterial?(g.color.value.copy(p.color),g.opacity.value=p.opacity):p.isShaderMaterial&&(p.uniformsNeedUpdate=!1)}function r(g,p){g.opacity.value=p.opacity,p.color&&g.diffuse.value.copy(p.color),p.emissive&&g.emissive.value.copy(p.emissive).multiplyScalar(p.emissiveIntensity),p.map&&(g.map.value=p.map,t(p.map,g.mapTransform)),p.alphaMap&&(g.alphaMap.value=p.alphaMap,t(p.alphaMap,g.alphaMapTransform)),p.bumpMap&&(g.bumpMap.value=p.bumpMap,t(p.bumpMap,g.bumpMapTransform),g.bumpScale.value=p.bumpScale,p.side===gn&&(g.bumpScale.value*=-1)),p.normalMap&&(g.normalMap.value=p.normalMap,t(p.normalMap,g.normalMapTransform),g.normalScale.value.copy(p.normalScale),p.side===gn&&g.normalScale.value.negate()),p.displacementMap&&(g.displacementMap.value=p.displacementMap,t(p.displacementMap,g.displacementMapTransform),g.displacementScale.value=p.displacementScale,g.displacementBias.value=p.displacementBias),p.emissiveMap&&(g.emissiveMap.value=p.emissiveMap,t(p.emissiveMap,g.emissiveMapTransform)),p.specularMap&&(g.specularMap.value=p.specularMap,t(p.specularMap,g.specularMapTransform)),p.alphaTest>0&&(g.alphaTest.value=p.alphaTest);let v=e.get(p),S=v.envMap,x=v.envMapRotation;S&&(g.envMap.value=S,g.envMapRotation.value.setFromMatrix4(uv.makeRotationFromEuler(x)).transpose(),S.isCubeTexture&&S.isRenderTargetTexture===!1&&g.envMapRotation.value.premultiply(cp),g.reflectivity.value=p.reflectivity,g.ior.value=p.ior,g.refractionRatio.value=p.refractionRatio),p.lightMap&&(g.lightMap.value=p.lightMap,g.lightMapIntensity.value=p.lightMapIntensity,t(p.lightMap,g.lightMapTransform)),p.aoMap&&(g.aoMap.value=p.aoMap,g.aoMapIntensity.value=p.aoMapIntensity,t(p.aoMap,g.aoMapTransform))}function a(g,p){g.diffuse.value.copy(p.color),g.opacity.value=p.opacity,p.map&&(g.map.value=p.map,t(p.map,g.mapTransform))}function o(g,p){g.dashSize.value=p.dashSize,g.totalSize.value=p.dashSize+p.gapSize,g.scale.value=p.scale}function l(g,p,v,S){g.diffuse.value.copy(p.color),g.opacity.value=p.opacity,g.size.value=p.size*v,g.scale.value=S*.5,p.map&&(g.map.value=p.map,t(p.map,g.uvTransform)),p.alphaMap&&(g.alphaMap.value=p.alphaMap,t(p.alphaMap,g.alphaMapTransform)),p.alphaTest>0&&(g.alphaTest.value=p.alphaTest)}function c(g,p){g.diffuse.value.copy(p.color),g.opacity.value=p.opacity,g.rotation.value=p.rotation,p.map&&(g.map.value=p.map,t(p.map,g.mapTransform)),p.alphaMap&&(g.alphaMap.value=p.alphaMap,t(p.alphaMap,g.alphaMapTransform)),p.alphaTest>0&&(g.alphaTest.value=p.alphaTest)}function h(g,p){g.specular.value.copy(p.specular),g.shininess.value=Math.max(p.shininess,1e-4)}function u(g,p){p.gradientMap&&(g.gradientMap.value=p.gradientMap)}function d(g,p){g.metalness.value=p.metalness,p.metalnessMap&&(g.metalnessMap.value=p.metalnessMap,t(p.metalnessMap,g.metalnessMapTransform)),g.roughness.value=p.roughness,p.roughnessMap&&(g.roughnessMap.value=p.roughnessMap,t(p.roughnessMap,g.roughnessMapTransform)),p.envMap&&(g.envMapIntensity.value=p.envMapIntensity)}function f(g,p,v){g.ior.value=p.ior,p.sheen>0&&(g.sheenColor.value.copy(p.sheenColor).multiplyScalar(p.sheen),g.sheenRoughness.value=p.sheenRoughness,p.sheenColorMap&&(g.sheenColorMap.value=p.sheenColorMap,t(p.sheenColorMap,g.sheenColorMapTransform)),p.sheenRoughnessMap&&(g.sheenRoughnessMap.value=p.sheenRoughnessMap,t(p.sheenRoughnessMap,g.sheenRoughnessMapTransform))),p.clearcoat>0&&(g.clearcoat.value=p.clearcoat,g.clearcoatRoughness.value=p.clearcoatRoughness,p.clearcoatMap&&(g.clearcoatMap.value=p.clearcoatMap,t(p.clearcoatMap,g.clearcoatMapTransform)),p.clearcoatRoughnessMap&&(g.clearcoatRoughnessMap.value=p.clearcoatRoughnessMap,t(p.clearcoatRoughnessMap,g.clearcoatRoughnessMapTransform)),p.clearcoatNormalMap&&(g.clearcoatNormalMap.value=p.clearcoatNormalMap,t(p.clearcoatNormalMap,g.clearcoatNormalMapTransform),g.clearcoatNormalScale.value.copy(p.clearcoatNormalScale),p.side===gn&&g.clearcoatNormalScale.value.negate())),p.dispersion>0&&(g.dispersion.value=p.dispersion),p.retroreflectivity>0&&(g.retroreflectivity.value=p.retroreflectivity),p.iridescence>0&&(g.iridescence.value=p.iridescence,g.iridescenceIOR.value=p.iridescenceIOR,g.iridescenceThicknessMinimum.value=p.iridescenceThicknessRange[0],g.iridescenceThicknessMaximum.value=p.iridescenceThicknessRange[1],p.iridescenceMap&&(g.iridescenceMap.value=p.iridescenceMap,t(p.iridescenceMap,g.iridescenceMapTransform)),p.iridescenceThicknessMap&&(g.iridescenceThicknessMap.value=p.iridescenceThicknessMap,t(p.iridescenceThicknessMap,g.iridescenceThicknessMapTransform))),p.transmission>0&&(g.transmission.value=p.transmission,g.transmissionSamplerMap.value=v.texture,g.transmissionSamplerSize.value.set(v.width,v.height),p.transmissionMap&&(g.transmissionMap.value=p.transmissionMap,t(p.transmissionMap,g.transmissionMapTransform)),g.thickness.value=p.thickness,p.thicknessMap&&(g.thicknessMap.value=p.thicknessMap,t(p.thicknessMap,g.thicknessMapTransform)),g.attenuationDistance.value=p.attenuationDistance,g.attenuationColor.value.copy(p.attenuationColor)),p.anisotropy>0&&(g.anisotropyVector.value.set(p.anisotropy*Math.cos(p.anisotropyRotation),p.anisotropy*Math.sin(p.anisotropyRotation)),p.anisotropyMap&&(g.anisotropyMap.value=p.anisotropyMap,t(p.anisotropyMap,g.anisotropyMapTransform))),g.specularIntensity.value=p.specularIntensity,g.specularColor.value.copy(p.specularColor),p.specularColorMap&&(g.specularColorMap.value=p.specularColorMap,t(p.specularColorMap,g.specularColorMapTransform)),p.specularIntensityMap&&(g.specularIntensityMap.value=p.specularIntensityMap,t(p.specularIntensityMap,g.specularIntensityMapTransform))}function m(g,p){p.matcap&&(g.matcap.value=p.matcap)}function b(g,p){let v=e.get(p).light;g.referencePosition.value.setFromMatrixPosition(v.matrixWorld),g.nearDistance.value=v.shadow.camera.near,g.farDistance.value=v.shadow.camera.far}return{refreshFogUniforms:n,refreshMaterialUniforms:s}}function fv(i,e,t,n){let s={},r={},a=[],o=i.getParameter(i.MAX_UNIFORM_BUFFER_BINDINGS);function l(x,M){let w=M.program;n.uniformBlockBinding(x,w)}function c(x,M){let w=s[x.id];w===void 0&&(g(x),w=h(x),s[x.id]=w,x.addEventListener("dispose",v));let R=M.program;n.updateUBOMapping(x,R);let y=e.render.frame;r[x.id]!==y&&(d(x),r[x.id]=y)}function h(x){let M=u();x.__bindingPointIndex=M;let w=i.createBuffer(),R=x.__size,y=x.usage;return i.bindBuffer(i.UNIFORM_BUFFER,w),i.bufferData(i.UNIFORM_BUFFER,R,y),i.bindBuffer(i.UNIFORM_BUFFER,null),i.bindBufferBase(i.UNIFORM_BUFFER,M,w),w}function u(){for(let x=0;x<o;x++)if(a.indexOf(x)===-1)return a.push(x),x;return ut("WebGLRenderer: Maximum number of simultaneously usable uniforms groups reached."),0}function d(x){let M=s[x.id],w=x.uniforms,R=x.__cache;i.bindBuffer(i.UNIFORM_BUFFER,M);for(let y=0,E=w.length;y<E;y++){let T=w[y];if(Array.isArray(T))for(let P=0,D=T.length;P<D;P++)f(T[P],y,P,R);else f(T,y,0,R)}i.bindBuffer(i.UNIFORM_BUFFER,null)}function f(x,M,w,R){if(b(x,M,w,R)===!0){let y=x.__offset,E=x.value;if(Array.isArray(E)){let T=0;for(let P=0;P<E.length;P++){let D=E[P],B=p(D);m(D,x.__data,T),typeof D!="number"&&typeof D!="boolean"&&!D.isMatrix3&&!ArrayBuffer.isView(D)&&(T+=B.storage/Float32Array.BYTES_PER_ELEMENT)}}else m(E,x.__data,0);i.bufferSubData(i.UNIFORM_BUFFER,y,x.__data)}}function m(x,M,w){typeof x=="number"||typeof x=="boolean"?M[0]=x:x.isMatrix3?(M[0]=x.elements[0],M[1]=x.elements[1],M[2]=x.elements[2],M[3]=0,M[4]=x.elements[3],M[5]=x.elements[4],M[6]=x.elements[5],M[7]=0,M[8]=x.elements[6],M[9]=x.elements[7],M[10]=x.elements[8],M[11]=0):ArrayBuffer.isView(x)?M.set(new x.constructor(x.buffer,x.byteOffset,M.length)):x.toArray(M,w)}function b(x,M,w,R){let y=x.value,E=M+"_"+w;if(R[E]===void 0)return typeof y=="number"||typeof y=="boolean"?R[E]=y:ArrayBuffer.isView(y)?R[E]=y.slice():R[E]=y.clone(),!0;{let T=R[E];if(typeof y=="number"||typeof y=="boolean"){if(T!==y)return R[E]=y,!0}else{if(ArrayBuffer.isView(y))return!0;if(T.equals(y)===!1)return T.copy(y),!0}}return!1}function g(x){let M=x.uniforms,w=0,R=16;for(let E=0,T=M.length;E<T;E++){let P=Array.isArray(M[E])?M[E]:[M[E]];for(let D=0,B=P.length;D<B;D++){let L=P[D],U=Array.isArray(L.value)?L.value:[L.value];for(let K=0,X=U.length;K<X;K++){let se=U[K],O=p(se),H=w%R,ae=H%O.boundary,Ae=H+ae;w+=ae,Ae!==0&&R-Ae<O.storage&&(w+=R-Ae),L.__data=new Float32Array(O.storage/Float32Array.BYTES_PER_ELEMENT),L.__offset=w,w+=O.storage}}}let y=w%R;return y>0&&(w+=R-y),x.__size=w,x.__cache={},this}function p(x){let M={boundary:0,storage:0};return typeof x=="number"||typeof x=="boolean"?(M.boundary=4,M.storage=4):x.isVector2?(M.boundary=8,M.storage=8):x.isVector3||x.isColor?(M.boundary=16,M.storage=12):x.isVector4?(M.boundary=16,M.storage=16):x.isMatrix3?(M.boundary=48,M.storage=48):x.isMatrix4?(M.boundary=64,M.storage=64):x.isTexture?st("WebGLRenderer: Texture samplers can not be part of an uniforms group."):ArrayBuffer.isView(x)?(M.boundary=16,M.storage=x.byteLength):st("WebGLRenderer: Unsupported uniform value type.",x),M}function v(x){let M=x.target;M.removeEventListener("dispose",v);let w=a.indexOf(M.__bindingPointIndex);a.splice(w,1),i.deleteBuffer(s[M.id]),delete s[M.id],delete r[M.id]}function S(){for(let x in s)i.deleteBuffer(s[x]);a=[],s={},r={}}return{bind:l,update:c,dispose:S}}var pv=new Uint16Array([12469,15057,12620,14925,13266,14620,13807,14376,14323,13990,14545,13625,14713,13328,14840,12882,14931,12528,14996,12233,15039,11829,15066,11525,15080,11295,15085,10976,15082,10705,15073,10495,13880,14564,13898,14542,13977,14430,14158,14124,14393,13732,14556,13410,14702,12996,14814,12596,14891,12291,14937,11834,14957,11489,14958,11194,14943,10803,14921,10506,14893,10278,14858,9960,14484,14039,14487,14025,14499,13941,14524,13740,14574,13468,14654,13106,14743,12678,14818,12344,14867,11893,14889,11509,14893,11180,14881,10751,14852,10428,14812,10128,14765,9754,14712,9466,14764,13480,14764,13475,14766,13440,14766,13347,14769,13070,14786,12713,14816,12387,14844,11957,14860,11549,14868,11215,14855,10751,14825,10403,14782,10044,14729,9651,14666,9352,14599,9029,14967,12835,14966,12831,14963,12804,14954,12723,14936,12564,14917,12347,14900,11958,14886,11569,14878,11247,14859,10765,14828,10401,14784,10011,14727,9600,14660,9289,14586,8893,14508,8533,15111,12234,15110,12234,15104,12216,15092,12156,15067,12010,15028,11776,14981,11500,14942,11205,14902,10752,14861,10393,14812,9991,14752,9570,14682,9252,14603,8808,14519,8445,14431,8145,15209,11449,15208,11451,15202,11451,15190,11438,15163,11384,15117,11274,15055,10979,14994,10648,14932,10343,14871,9936,14803,9532,14729,9218,14645,8742,14556,8381,14461,8020,14365,7603,15273,10603,15272,10607,15267,10619,15256,10631,15231,10614,15182,10535,15118,10389,15042,10167,14963,9787,14883,9447,14800,9115,14710,8665,14615,8318,14514,7911,14411,7507,14279,7198,15314,9675,15313,9683,15309,9712,15298,9759,15277,9797,15229,9773,15166,9668,15084,9487,14995,9274,14898,8910,14800,8539,14697,8234,14590,7790,14479,7409,14367,7067,14178,6621,15337,8619,15337,8631,15333,8677,15325,8769,15305,8871,15264,8940,15202,8909,15119,8775,15022,8565,14916,8328,14804,8009,14688,7614,14569,7287,14448,6888,14321,6483,14088,6171,15350,7402,15350,7419,15347,7480,15340,7613,15322,7804,15287,7973,15229,8057,15148,8012,15046,7846,14933,7611,14810,7357,14682,7069,14552,6656,14421,6316,14251,5948,14007,5528,15356,5942,15356,5977,15353,6119,15348,6294,15332,6551,15302,6824,15249,7044,15171,7122,15070,7050,14949,6861,14818,6611,14679,6349,14538,6067,14398,5651,14189,5311,13935,4958,15359,4123,15359,4153,15356,4296,15353,4646,15338,5160,15311,5508,15263,5829,15188,6042,15088,6094,14966,6001,14826,5796,14678,5543,14527,5287,14377,4985,14133,4586,13869,4257,15360,1563,15360,1642,15358,2076,15354,2636,15341,3350,15317,4019,15273,4429,15203,4732,15105,4911,14981,4932,14836,4818,14679,4621,14517,4386,14359,4156,14083,3795,13808,3437,15360,122,15360,137,15358,285,15355,636,15344,1274,15322,2177,15281,2765,15215,3223,15120,3451,14995,3569,14846,3567,14681,3466,14511,3305,14344,3121,14037,2800,13753,2467,15360,0,15360,1,15359,21,15355,89,15346,253,15325,479,15287,796,15225,1148,15133,1492,15008,1749,14856,1882,14685,1886,14506,1783,14324,1608,13996,1398,13702,1183]),Si=null;function mv(){return Si===null&&(Si=new Ui(pv,16,16,ds,ci),Si.name="DFG_LUT",Si.minFilter=qt,Si.magFilter=qt,Si.wrapS=Kn,Si.wrapT=Kn,Si.generateMipmaps=!1,Si.needsUpdate=!0),Si}var rl=class{constructor(e={}){let{canvas:t=Sf(),context:n=null,depth:s=!0,stencil:r=!1,alpha:a=!1,antialias:o=!1,premultipliedAlpha:l=!0,preserveDrawingBuffer:c=!1,powerPreference:h="default",failIfMajorPerformanceCaveat:u=!1,reversedDepthBuffer:d=!1,outputBufferType:f=Fn}=e;this.isWebGLRenderer=!0;let m;if(n!==null){if(typeof WebGLRenderingContext<"u"&&n instanceof WebGLRenderingContext)throw new Error("THREE.WebGLRenderer: WebGL 1 is not supported since r163.");m=n.getContextAttributes().alpha}else m=a;let b=f,g=new Set([Sc,Mc,yc]),p=new Set([Fn,oi,Ir,Dr,bc,xc]),v=new Uint32Array(4),S=new Int32Array(4),x=new z,M=null,w=null,R=[],y=[],E=null;this.domElement=t,this.debug={checkShaderErrors:!0,diagnostics:{keywords:!1},onShaderError:null},this.autoClear=!0,this.autoClearColor=!0,this.autoClearDepth=!0,this.autoClearStencil=!0,this.sortObjects=!0,this.clippingPlanes=[],this.localClippingEnabled=!1,this.toneMapping=ri,this.toneMappingExposure=1,this.transmissionResolutionScale=1;let T=this,P=!1,D=null,B=null,L=null,U=null;this._outputColorSpace=Kt;let K=0,X=0,se=null,O=-1,H=null,ae=new Lt,Ae=new Lt,we=null,je=new rt(0),Ve=0,ht=t.width,ie=t.height,fe=1,Ne=null,Q=null,te=new Lt(0,0,ht,ie),be=new Lt(0,0,ht,ie),Ie=!1,ee=new br,ue=!1,ce=!1,re=new gt,ve=new z,De=new Lt,ye={background:null,fog:null,environment:null,overrideMaterial:null,isScene:!0},Be=!1;function $e(){return se===null?fe:1}let F=n;function mt(A,j){return t.getContext(A,j)}let ct,I,_,C,N,V,Y,$,J,oe,le,Re,ge,_e,Fe,ke,We,G,Le,de,W,pe,Z;try{let A={alpha:!0,depth:s,stencil:r,antialias:o,premultipliedAlpha:l,preserveDrawingBuffer:c,powerPreference:h,failIfMajorPerformanceCaveat:u};if("setAttribute"in t&&t.setAttribute("data-engine",`three.js r${"186"}`),t.addEventListener("webglcontextlost",at,!1),t.addEventListener("webglcontextrestored",tt,!1),t.addEventListener("webglcontextcreationerror",At,!1),F===null){let j="webgl2";if(F=mt(j,A),F===null)throw mt(j)?new Error("THREE.WebGLRenderer: Error creating WebGL context with your selected attributes."):new Error("THREE.WebGLRenderer: Error creating WebGL context.")}Se()}catch(A){throw t.removeEventListener("webglcontextlost",at,!1),t.removeEventListener("webglcontextrestored",tt,!1),t.removeEventListener("webglcontextcreationerror",At,!1),ut("WebGLRenderer: "+A.message),A}function Se(){ct=new Mb(F),ct.init(),W=new cv(F,ct),I=new db(F,ct,e,W),_=new av(F,ct),I.reversedDepthBuffer&&d&&_.buffers.depth.setReversed(!0),B=F.createFramebuffer(),L=F.createFramebuffer(),U=F.createFramebuffer(),C=new Tb(F),N=new qx,V=new ov(F,ct,_,N,I,W,C),Y=new yb(T),$=new Ag(F),pe=new hb(F,$),J=new Sb(F,$,C,pe),oe=new Ab(F,J,$,pe,C),G=new Eb(F,I,V),Fe=new fb(N),le=new jx(T,Y,ct,I,pe,Fe),Re=new dv(T,N),ge=new Kx,_e=new ev(ct),We=new lb(T,Y,_,oe,m,l),ke=new rv(T,oe,I),Z=new fv(F,C,I,_),Le=new ub(F,ct,C),de=new wb(F,ct,C),C.programs=le.programs,T.capabilities=I,T.extensions=ct,T.properties=N,T.renderLists=ge,T.shadowMap=ke,T.state=_,T.info=C}b!==Fn&&(E=new Cb(b,t.width,t.height,o,s,r));let me=new au(T,F);this.xr=me,this.getContext=function(){return F},this.getContextAttributes=function(){return F.getContextAttributes()},this.forceContextLoss=function(){let A=ct.get("WEBGL_lose_context");A&&A.loseContext()},this.forceContextRestore=function(){let A=ct.get("WEBGL_lose_context");A&&A.restoreContext()},this.getPixelRatio=function(){return fe},this.setPixelRatio=function(A){A!==void 0&&(fe=A,this.setSize(ht,ie,!1))},this.getSize=function(A){return A.set(ht,ie)},this.setSize=function(A,j,he=!0){if(me.isPresenting){st("WebGLRenderer: Can't change size while VR device is presenting.");return}ht=A,ie=j,t.width=Math.floor(A*fe),t.height=Math.floor(j*fe),he===!0&&(t.style.width=A+"px",t.style.height=j+"px"),E!==null&&E.setSize(t.width,t.height),this.setViewport(0,0,A,j)},this.getDrawingBufferSize=function(A){return A.set(ht*fe,ie*fe).floor()},this.setDrawingBufferSize=function(A,j,he){ht=A,ie=j,fe=he,t.width=Math.floor(A*he),t.height=Math.floor(j*he),this.setViewport(0,0,A,j)},this.setEffects=function(A){if(b===Fn){ut("WebGLRenderer: setEffects() requires outputBufferType set to HalfFloatType or FloatType.");return}if(A){for(let j=0;j<A.length;j++)if(A[j].isOutputPass===!0){st("WebGLRenderer: OutputPass is not needed in setEffects(). Tone mapping and color space conversion are applied automatically.");break}}E.setEffects(A||[])},this.getCurrentViewport=function(A){return A.copy(ae)},this.getViewport=function(A){return A.copy(te)},this.setViewport=function(A,j,he,ne){A.isVector4?te.set(A.x,A.y,A.z,A.w):te.set(A,j,he,ne),_.viewport(ae.copy(te).multiplyScalar(fe).round())},this.getScissor=function(A){return A.copy(be)},this.setScissor=function(A,j,he,ne){A.isVector4?be.set(A.x,A.y,A.z,A.w):be.set(A,j,he,ne),_.scissor(Ae.copy(be).multiplyScalar(fe).round())},this.getScissorTest=function(){return Ie},this.setScissorTest=function(A){_.setScissorTest(Ie=A)},this.setOpaqueSort=function(A){Ne=A},this.setTransparentSort=function(A){Q=A},this.getClearColor=function(A){return A.copy(We.getClearColor())},this.setClearColor=function(){We.setClearColor(...arguments)},this.getClearAlpha=function(){return We.getClearAlpha()},this.setClearAlpha=function(){We.setClearAlpha(...arguments)},this.clear=function(A=!0,j=!0,he=!0){let ne=0;if(A){let q=!1;if(se!==null){let xe=se.texture.format;q=g.has(xe)}if(q){let xe=se.texture.type,ze=p.has(xe),Ue=We.getClearColor(),Xe=We.getClearAlpha(),Je=Ue.r,nt=Ue.g,Ze=Ue.b;ze?(v[0]=Je,v[1]=nt,v[2]=Ze,v[3]=Xe,F.clearBufferuiv(F.COLOR,0,v)):(S[0]=Je,S[1]=nt,S[2]=Ze,S[3]=Xe,F.clearBufferiv(F.COLOR,0,S))}else ne|=F.COLOR_BUFFER_BIT}j&&(ne|=F.DEPTH_BUFFER_BIT,this.state.buffers.depth.setMask(!0)),he&&(ne|=F.STENCIL_BUFFER_BIT,this.state.buffers.stencil.setMask(4294967295)),ne!==0&&F.clear(ne)},this.clearColor=function(){this.clear(!0,!1,!1)},this.clearDepth=function(){this.clear(!1,!0,!1)},this.clearStencil=function(){this.clear(!1,!1,!0)},this.setNodesHandler=function(A){A.setRenderer(this),D=A},this.dispose=function(){t.removeEventListener("webglcontextlost",at,!1),t.removeEventListener("webglcontextrestored",tt,!1),t.removeEventListener("webglcontextcreationerror",At,!1),We.dispose(),ge.dispose(),_e.dispose(),N.dispose(),Y.dispose(),oe.dispose(),pe.dispose(),Z.dispose(),le.dispose(),me.dispose(),me.removeEventListener("sessionstart",et),me.removeEventListener("sessionend",Oe),it.stop()};function at(A){A.preventDefault(),ra("WebGLRenderer: Context Lost."),P=!0}function tt(){ra("WebGLRenderer: Context Restored."),P=!1;let A=C.autoReset,j=ke.enabled,he=ke.autoUpdate,ne=ke.needsUpdate,q=ke.type;Se(),C.autoReset=A,ke.enabled=j,ke.autoUpdate=he,ke.needsUpdate=ne,ke.type=q}function At(A){ut("WebGLRenderer: A WebGL context could not be created. Reason: ",A.statusMessage)}function Me(A){let j=A.target;j.removeEventListener("dispose",Me),Ye(j)}function Ye(A){Ce(A),N.remove(A)}function Ce(A){let j=N.get(A).programs;j!==void 0&&(j.forEach(function(he){le.releaseProgram(he)}),A.isShaderMaterial&&le.releaseShaderCache(A))}this.renderBufferDirect=function(A,j,he,ne,q,xe){j===null&&(j=ye);let ze=q.isMesh&&q.matrixWorld.determinantAffine()<0,Ue=Qt(A,j,he,ne,q);_.setMaterial(ne,ze);let Xe=he.index,Je=1;if(ne.wireframe===!0){if(Xe=J.getWireframeAttribute(he),Xe===void 0)return;Je=2}let nt=he.drawRange,Ze=he.attributes.position,He=nt.start*Je,St=(nt.start+nt.count)*Je;xe!==null&&(He=Math.max(He,xe.start*Je),St=Math.min(St,(xe.start+xe.count)*Je)),Xe!==null?(He=Math.max(He,0),St=Math.min(St,Xe.count)):Ze!=null&&(He=Math.max(He,0),St=Math.min(St,Ze.count));let tn=St-He;if(tn<0||tn===1/0)return;pe.setup(q,ne,Ue,he,Xe);let Gt,Ot=Le;if(Xe!==null&&(Gt=$.get(Xe),Ot=de,Ot.setIndex(Gt)),q.isMesh)ne.wireframe===!0?(_.setLineWidth(ne.wireframeLinewidth*$e()),Ot.setMode(F.LINES)):Ot.setMode(F.TRIANGLES);else if(q.isLine){let xn=ne.linewidth;xn===void 0&&(xn=1),_.setLineWidth(xn*$e()),q.isLineSegments?Ot.setMode(F.LINES):q.isLineLoop?Ot.setMode(F.LINE_LOOP):Ot.setMode(F.LINE_STRIP)}else q.isPoints?Ot.setMode(F.POINTS):q.isSprite&&Ot.setMode(F.TRIANGLES);if(q.isBatchedMesh)if(ct.get("WEBGL_multi_draw"))Ot.renderMultiDraw(q._multiDrawStarts,q._multiDrawCounts,q._multiDrawCount);else{let xn=q._multiDrawStarts,Qe=q._multiDrawCounts,En=q._multiDrawCount,Et=Xe?$.get(Xe).bytesPerElement:1,qn=N.get(ne).currentProgram.getUniforms();for(let di=0;di<En;di++)qn.setValue(F,"_gl_DrawID",di),Ot.render(xn[di]/Et,Qe[di])}else if(q.isInstancedMesh)Ot.renderInstances(He,tn,q.count);else if(he.isInstancedBufferGeometry){let xn=he._maxInstanceCount!==void 0?he._maxInstanceCount:1/0,Qe=Math.min(he.instanceCount,xn);Ot.renderInstances(He,tn,Qe)}else Ot.render(He,tn)};function Te(A,j,he,ne){D!==null&&A.isNodeMaterial&&D.setObject(ne,A),ue===!0&&Fe.setState(A,he,!1),A.transparent===!0&&A.side===Mn&&A.forceSinglePass===!1?(A.side=gn,A.needsUpdate=!0,Ft(A,j,ne),A.side=yi,A.needsUpdate=!0,Ft(A,j,ne),A.side=Mn):Ft(A,j,ne)}this.compile=function(A,j,he=null){he===null&&(he=A),D!==null&&D.renderStart(A,j,he),w=_e.get(he),w.init(j),y.push(w),he.traverseVisible(function(q){q.isLight&&q.layers.test(j.layers)&&(w.pushLight(q),q.castShadow&&w.pushShadow(q))}),A!==he&&A.traverseVisible(function(q){q.isLight&&q.layers.test(j.layers)&&(w.pushLight(q),q.castShadow&&w.pushShadow(q))}),w.setupLights(),D!==null&&D.updateLights(w.state.lightsArray),ce=this.localClippingEnabled,ue=Fe.init(this.clippingPlanes,ce),ue===!0&&Fe.setGlobalState(this.clippingPlanes,j),D!==null&&ke.render(w.state.shadowsArray,he,j);let ne=new Set;return A.traverse(function(q){if(!(q.isMesh||q.isPoints||q.isLine||q.isSprite))return;let xe=q.material;if(xe)if(Array.isArray(xe))for(let ze=0;ze<xe.length;ze++){let Ue=xe[ze];Te(Ue,he,j,q),ne.add(Ue)}else Te(xe,he,j,q),ne.add(xe)}),w=y.pop(),D!==null&&D.renderEnd(),ne},this.compileAsync=function(A,j,he=null){let ne=this.compile(A,j,he);return new Promise(q=>{function xe(){if(ne.forEach(function(ze){let Xe=N.get(ze).currentProgram;(Xe===void 0||Xe.isReady())&&ne.delete(ze)}),ne.size===0){q(A);return}setTimeout(xe,10)}ct.get("KHR_parallel_shader_compile")!==null?xe():setTimeout(xe,10)})};let Pe=null;function qe(A){Pe&&Pe(A)}function et(){it.stop()}function Oe(){it.start()}let it=new np;it.setAnimationLoop(qe),typeof self<"u"&&it.setContext(self),this.setAnimationLoop=function(A){Pe=A,me.setAnimationLoop(A),A===null?it.stop():it.start()},me.addEventListener("sessionstart",et),me.addEventListener("sessionend",Oe),this.render=function(A,j){if(j!==void 0&&j.isCamera!==!0){ut("WebGLRenderer.render: camera is not an instance of THREE.Camera.");return}if(P===!0)return;D!==null&&D.renderStart(A,j);let he=me.enabled===!0&&me.isPresenting===!0,ne=E!==null&&(se===null||he)&&E.begin(T,se);if(A.matrixWorldAutoUpdate===!0&&A.updateMatrixWorld(),j.parent===null&&j.matrixWorldAutoUpdate===!0&&j.updateMatrixWorld(),me.enabled===!0&&me.isPresenting===!0&&(E===null||E.isCompositing()===!1)&&(me.cameraAutoUpdate===!0&&me.updateCamera(j),j=me.getCamera()),A.isScene===!0&&A.onBeforeRender(T,A,j,se),w=_e.get(A,y.length),w.init(j),w.state.textureUnits=V.getTextureUnits(),y.push(w),re.multiplyMatrices(j.projectionMatrix,j.matrixWorldInverse),ee.setFromProjectionMatrix(re,ni,j.reversedDepth),ce=this.localClippingEnabled,ue=Fe.init(this.clippingPlanes,ce),M=ge.get(A,R.length),M.init(),R.push(M),me.enabled===!0&&me.isPresenting===!0){let ze=T.xr.getDepthSensingMesh();ze!==null&&ot(ze,j,-1/0,T.sortObjects)}ot(A,j,0,T.sortObjects),M.finish(),D!==null&&D.updateLights(w.state.lightsArray),T.sortObjects===!0&&M.sort(Ne,Q),Be=me.enabled===!1||me.isPresenting===!1||me.hasDepthSensing()===!1,Be&&We.addToRenderList(M,A),this.info.render.frame++,this.info.autoReset===!0&&this.info.reset(),ue===!0&&Fe.beginShadows();let q=w.state.shadowsArray;if(ke.render(q,A,j),ue===!0&&Fe.endShadows(),(ne&&E.hasRenderPass())===!1){let ze=M.opaque,Ue=M.transmissive;if(w.setupLights(),j.isArrayCamera){let Xe=j.cameras;if(Ue.length>0)for(let Je=0,nt=Xe.length;Je<nt;Je++){let Ze=Xe[Je];wt(ze,Ue,A,Ze)}Be&&We.render(A);for(let Je=0,nt=Xe.length;Je<nt;Je++){let Ze=Xe[Je];Ke(M,A,Ze,Ze.viewport)}}else Ue.length>0&&wt(ze,Ue,A,j),Be&&We.render(A),Ke(M,A,j)}se!==null&&X===0&&(V.updateMultisampleRenderTarget(se),V.updateRenderTargetMipmap(se)),ne&&E.end(T),A.isScene===!0&&A.onAfterRender(T,A,j),pe.resetDefaultState(),O=-1,H=null,y.pop(),y.length>0?(w=y[y.length-1],V.setTextureUnits(w.state.textureUnits),ue===!0&&Fe.setGlobalState(T.clippingPlanes,w.state.camera)):w=null,R.pop(),R.length>0?M=R[R.length-1]:M=null,D!==null&&D.renderEnd()};function ot(A,j,he,ne){if(A.visible===!1)return;if(A.layers.test(j.layers)){if(A.isGroup)he=A.renderOrder;else if(A.isLOD)A.autoUpdate===!0&&A.update(j);else if(A.isLightProbeGrid)w.pushLightProbeGrid(A);else if(A.isLight)w.pushLight(A),A.castShadow&&w.pushShadow(A);else if(A.isSprite){if(!A.frustumCulled||A.intersectsFrustum(ee)){ne&&De.setFromMatrixPosition(A.matrixWorld).applyMatrix4(re);let ze=oe.update(A),Ue=A.material;Ue.visible&&M.push(A,ze,Ue,he,De.z,null,j)}}else if((A.isMesh||A.isLine||A.isPoints)&&(!A.frustumCulled||A.intersectsFrustum(ee))){let ze=oe.update(A),Ue=A.material;if(ne&&(A.boundingSphere!==void 0?(A.boundingSphere===null&&A.computeBoundingSphere(),De.copy(A.boundingSphere.center)):(ze.boundingSphere===null&&ze.computeBoundingSphere(),De.copy(ze.boundingSphere.center)),De.applyMatrix4(A.matrixWorld).applyMatrix4(re)),Array.isArray(Ue)){let Xe=ze.groups;for(let Je=0,nt=Xe.length;Je<nt;Je++){let Ze=Xe[Je],He=Ue[Ze.materialIndex];He&&He.visible&&M.push(A,ze,He,he,De.z,Ze,j)}}else Ue.visible&&M.push(A,ze,Ue,he,De.z,null,j)}}let xe=A.children;for(let ze=0,Ue=xe.length;ze<Ue;ze++)ot(xe[ze],j,he,ne)}function Ke(A,j,he,ne){let{opaque:q,transmissive:xe,transparent:ze}=A;w.setupLightsView(he),ue===!0&&Fe.setGlobalState(T.clippingPlanes,he),ne&&_.viewport(ae.copy(ne)),q.length>0&&Mt(q,j,he),xe.length>0&&Mt(xe,j,he),ze.length>0&&Mt(ze,j,he),_.buffers.depth.setTest(!0),_.buffers.depth.setMask(!0),_.buffers.color.setMask(!0),_.setPolygonOffset(!1)}function wt(A,j,he,ne){if((he.isScene===!0?he.overrideMaterial:null)!==null)return;if(w.state.transmissionRenderTarget[ne.id]===void 0){let He=ct.has("EXT_color_buffer_half_float")||ct.has("EXT_color_buffer_float");w.state.transmissionRenderTarget[ne.id]=new In(1,1,{generateMipmaps:!0,type:He?ci:Fn,minFilter:ai,samples:Math.max(4,I.samples),stencilBuffer:r,resolveDepthBuffer:!1,resolveStencilBuffer:!1,storeMultisampledDepthBuffer:!1,storeMultisampledStencilBuffer:!1,colorSpace:vt.workingColorSpace})}let xe=w.state.transmissionRenderTarget[ne.id],ze=ne.viewport||ae;xe.setSize(ze.z*T.transmissionResolutionScale,ze.w*T.transmissionResolutionScale);let Ue=T.getRenderTarget(),Xe=T.getActiveCubeFace(),Je=T.getActiveMipmapLevel();T.setRenderTarget(xe),T.getClearColor(je),Ve=T.getClearAlpha(),Ve<1&&T.setClearColor(16777215,.5),T.clear(),Be&&We.render(he);let nt=T.toneMapping;T.toneMapping=ri;let Ze=ne.viewport;if(ne.viewport!==void 0&&(ne.viewport=void 0),w.setupLightsView(ne),ue===!0&&Fe.setGlobalState(T.clippingPlanes,ne),Mt(A,he,ne),V.updateMultisampleRenderTarget(xe),V.updateRenderTargetMipmap(xe),ct.has("WEBGL_multisampled_render_to_texture")===!1){let He=!1;for(let St=0,tn=j.length;St<tn;St++){let Gt=j[St],{object:Ot,geometry:xn,material:Qe,group:En}=Gt;if(Qe.side===Mn&&Ot.layers.test(ne.layers)){let Et=Qe.side;Qe.side=gn,Qe.needsUpdate=!0,ft(Ot,he,ne,xn,Qe,En),Qe.side=Et,Qe.needsUpdate=!0,He=!0}}He===!0&&(V.updateMultisampleRenderTarget(xe),V.updateRenderTargetMipmap(xe))}T.setRenderTarget(Ue,Xe,Je),T.setClearColor(je,Ve),Ze!==void 0&&(ne.viewport=Ze),T.toneMapping=nt}function Mt(A,j,he){let ne=j.isScene===!0?j.overrideMaterial:null;for(let q=0,xe=A.length;q<xe;q++){let ze=A[q],{object:Ue,geometry:Xe,group:Je}=ze,nt=ze.material;nt.allowOverride===!0&&ne!==null&&(nt=ne),Ue.layers.test(he.layers)&&ft(Ue,j,he,Xe,nt,Je)}}function ft(A,j,he,ne,q,xe){D!==null&&q.isNodeMaterial&&D.setObject(A,q),A.onBeforeRender(T,j,he,ne,q,xe),A.modelViewMatrix.multiplyMatrices(he.matrixWorldInverse,A.matrixWorld),A.normalMatrix.getNormalMatrix(A.modelViewMatrix),q.onBeforeRender(T,j,he,ne,A,xe),q.transparent===!0&&q.side===Mn&&q.forceSinglePass===!1?(q.side=gn,q.needsUpdate=!0,T.renderBufferDirect(he,j,ne,q,A,xe),q.side=yi,q.needsUpdate=!0,T.renderBufferDirect(he,j,ne,q,A,xe),q.side=Mn):T.renderBufferDirect(he,j,ne,q,A,xe),A.onAfterRender(T,j,he,ne,q,xe)}function Ft(A,j,he){j.isScene!==!0&&(j=ye);let ne=N.get(A),q=w.state.lights,xe=w.state.shadowsArray,ze=q.state.version,Ue=le.getParameters(A,q.state,xe,j,he,w.state.lightProbeGridArray),Xe=le.getProgramCacheKey(Ue),Je=ne.programs;ne.environment=A.isMeshStandardMaterial||A.isMeshLambertMaterial||A.isMeshPhongMaterial?j.environment:null,ne.fog=j.fog;let nt=A.isMeshStandardMaterial||A.isMeshLambertMaterial&&!A.envMap||A.isMeshPhongMaterial&&!A.envMap;ne.envMap=Y.get(A.envMap||ne.environment,nt),ne.envMapRotation=ne.environment!==null&&A.envMap===null?j.environmentRotation:A.envMapRotation,Je===void 0&&(A.addEventListener("dispose",Me),Je=new Map,ne.programs=Je);let Ze=Je.get(Xe);if(Ze!==void 0){if(ne.currentProgram===Ze&&ne.lightsStateVersion===ze)return on(A,Ue),Ze}else Ue.uniforms=le.getUniforms(A),D!==null&&A.isNodeMaterial&&D.build(A,he,Ue),A.onBeforeCompile(Ue,T),Ze=le.acquireProgram(Ue,Xe),Je.set(Xe,Ze),ne.uniforms=Ue.uniforms;let He=ne.uniforms;return(!A.isShaderMaterial&&!A.isRawShaderMaterial||A.clipping===!0)&&(He.clippingPlanes=Fe.uniform),on(A,Ue),ne.needsLights=Xi(A),ne.lightsStateVersion=ze,ne.needsLights&&(He.ambientLightColor.value=q.state.ambient,He.lightProbe.value=q.state.probe,He.sunLights.value=q.state.sun,He.sunLightShadows.value=q.state.sunShadow,He.directionalLights.value=q.state.directional,He.directionalLightShadows.value=q.state.directionalShadow,He.spotLights.value=q.state.spot,He.spotLightShadows.value=q.state.spotShadow,He.rectAreaLights.value=q.state.rectArea,He.ltc_1.value=q.state.rectAreaLTC1,He.ltc_2.value=q.state.rectAreaLTC2,He.pointLights.value=q.state.point,He.pointLightShadows.value=q.state.pointShadow,He.hemisphereLights.value=q.state.hemi,He.sunShadowMatrix.value=q.state.sunShadowMatrix,He.sunShadowCascade.value=q.state.sunShadowCascade,He.directionalShadowMatrix.value=q.state.directionalShadowMatrix,He.spotLightMatrix.value=q.state.spotLightMatrix,He.spotLightMap.value=q.state.spotLightMap,He.pointShadowMatrix.value=q.state.pointShadowMatrix),ne.lightProbeGrid=w.state.lightProbeGridArray.length>0,ne.currentProgram=Ze,ne.uniformsList=null,Ze}function Tt(A){if(A.uniformsList===null){let j=A.currentProgram.getUniforms();A.uniformsList=Ur.seqWithValue(j.seq,A.uniforms)}return A.uniformsList}function on(A,j){let he=N.get(A);he.outputColorSpace=j.outputColorSpace,he.batching=j.batching,he.batchingColor=j.batchingColor,he.instancing=j.instancing,he.instancingColor=j.instancingColor,he.instancingMorph=j.instancingMorph,he.skinning=j.skinning,he.morphTargets=j.morphTargets,he.morphNormals=j.morphNormals,he.morphColors=j.morphColors,he.morphTargetsCount=j.morphTargetsCount,he.numClippingPlanes=j.numClippingPlanes,he.numIntersection=j.numClipIntersection,he.vertexAlphas=j.vertexAlphas,he.vertexTangents=j.vertexTangents,he.toneMapping=j.toneMapping}function Ct(A,j){if(A.length===0)return null;if(A.length===1)return A[0].texture!==null?A[0]:null;x.setFromMatrixPosition(j.matrixWorld);for(let he=0,ne=A.length;he<ne;he++){let q=A[he];if(q.texture!==null&&q.boundingBox.containsPoint(x))return q}return null}function Qt(A,j,he,ne,q){j.isScene!==!0&&(j=ye),V.resetTextureUnits();let xe=j.fog,ze=ne.isMeshStandardMaterial||ne.isMeshLambertMaterial||ne.isMeshPhongMaterial?j.environment:null,Ue=se===null?T.outputColorSpace:se.isXRRenderTarget===!0?se.texture.colorSpace:vt.workingColorSpace,Xe=ne.isMeshStandardMaterial||ne.isMeshLambertMaterial&&!ne.envMap||ne.isMeshPhongMaterial&&!ne.envMap,Je=Y.get(ne.envMap||ze,Xe),nt=ne.vertexColors===!0&&!!he.attributes.color&&he.attributes.color.itemSize===4,Ze=!!he.attributes.tangent&&(!!ne.normalMap||ne.anisotropy>0),He=!!he.morphAttributes.position,St=!!he.morphAttributes.normal,tn=!!he.morphAttributes.color,Gt=ri;ne.toneMapped&&(se===null||se.isXRRenderTarget===!0)&&(Gt=T.toneMapping);let Ot=he.morphAttributes.position||he.morphAttributes.normal||he.morphAttributes.color,xn=Ot!==void 0?Ot.length:0,Qe=N.get(ne),En=w.state.lights;if(ue===!0&&(ce===!0||A!==H)){let Bt=A===H&&ne.id===O;Fe.setState(ne,A,Bt)}let Et=!1;ne.version===Qe.__version?(Qe.needsLights&&Qe.lightsStateVersion!==En.state.version||Qe.outputColorSpace!==Ue||q.isBatchedMesh&&Qe.batching===!1||!q.isBatchedMesh&&Qe.batching===!0||q.isBatchedMesh&&Qe.batchingColor===!0&&q._colorsTexture===null||q.isBatchedMesh&&Qe.batchingColor===!1&&q._colorsTexture!==null||q.isInstancedMesh&&Qe.instancing===!1||!q.isInstancedMesh&&Qe.instancing===!0||q.isSkinnedMesh&&Qe.skinning===!1||!q.isSkinnedMesh&&Qe.skinning===!0||q.isInstancedMesh&&Qe.instancingColor===!0&&q.instanceColor===null||q.isInstancedMesh&&Qe.instancingColor===!1&&q.instanceColor!==null||q.isInstancedMesh&&Qe.instancingMorph===!0&&q.morphTexture===null||q.isInstancedMesh&&Qe.instancingMorph===!1&&q.morphTexture!==null||Qe.envMap!==Je||ne.fog===!0&&Qe.fog!==xe||Qe.numClippingPlanes!==void 0&&(Qe.numClippingPlanes!==Fe.numPlanes||Qe.numIntersection!==Fe.numIntersection)||Qe.vertexAlphas!==nt||Qe.vertexTangents!==Ze||Qe.morphTargets!==He||Qe.morphNormals!==St||Qe.morphColors!==tn||Qe.toneMapping!==Gt||Qe.morphTargetsCount!==xn||!!Qe.lightProbeGrid!=w.state.lightProbeGridArray.length>0)&&(Et=!0):(Et=!0,Qe.__version=ne.version);let qn=Qe.currentProgram;Et===!0&&(qn=Ft(ne,j,q),D&&ne.isNodeMaterial&&D.onUpdateProgram(ne,qn,Qe));let di=!1,Yi=!1,Hs=!1,Ut=qn.getUniforms(),Xt=Qe.uniforms;if(_.useProgram(qn.program)&&(di=!0,Yi=!0,Hs=!0),ne.id!==O&&(O=ne.id,Yi=!0),Qe.needsLights){let Bt=Ct(w.state.lightProbeGridArray,q);Qe.lightProbeGrid!==Bt&&(Qe.lightProbeGrid=Bt,Yi=!0)}if(di||H!==A){_.buffers.depth.getReversed()&&A.reversedDepth!==!0&&(A._reversedDepth=!0,A.updateProjectionMatrix()),Ut.setValue(F,"projectionMatrix",A.projectionMatrix),Ut.setValue(F,"viewMatrix",A.matrixWorldInverse);let Zi=Ut.map.cameraPosition;Zi!==void 0&&Zi.setValue(F,ve.setFromMatrixPosition(A.matrixWorld)),I.logarithmicDepthBuffer&&Ut.setValue(F,"logDepthBufFC",2/(Math.log(A.far+1)/Math.LN2)),(ne.isMeshPhongMaterial||ne.isMeshToonMaterial||ne.isMeshLambertMaterial||ne.isMeshBasicMaterial||ne.isMeshStandardMaterial||ne.isShaderMaterial)&&Ut.setValue(F,"isOrthographic",A.isOrthographicCamera===!0),H!==A&&(H=A,Yi=!0,Hs=!0)}if(Qe.needsLights&&(En.state.sunShadowMap.length>0&&Ut.setValue(F,"sunShadowMap",En.state.sunShadowMap,V),En.state.directionalShadowMap.length>0&&Ut.setValue(F,"directionalShadowMap",En.state.directionalShadowMap,V),En.state.spotShadowMap.length>0&&Ut.setValue(F,"spotShadowMap",En.state.spotShadowMap,V),En.state.pointShadowMap.length>0&&Ut.setValue(F,"pointShadowMap",En.state.pointShadowMap,V)),q.isSkinnedMesh){Ut.setOptional(F,q,"bindMatrix"),Ut.setOptional(F,q,"bindMatrixInverse");let Bt=q.skeleton;Bt&&(Bt.boneTexture===null&&Bt.computeBoneTexture(),Ut.setValue(F,"boneTexture",Bt.boneTexture,V))}q.isBatchedMesh&&(Ut.setOptional(F,q,"batchingTexture"),Ut.setValue(F,"batchingTexture",q._matricesTexture,V),Ut.setOptional(F,q,"batchingIdTexture"),Ut.setValue(F,"batchingIdTexture",q._indirectTexture,V),Ut.setOptional(F,q,"batchingColorTexture"),q._colorsTexture!==null&&Ut.setValue(F,"batchingColorTexture",q._colorsTexture,V));let Ji=he.morphAttributes;if((Ji.position!==void 0||Ji.normal!==void 0||Ji.color!==void 0)&&G.update(q,he,qn),(Yi||Qe.receiveShadow!==q.receiveShadow)&&(Qe.receiveShadow=q.receiveShadow,Ut.setValue(F,"receiveShadow",q.receiveShadow)),(ne.isMeshStandardMaterial||ne.isMeshLambertMaterial||ne.isMeshPhongMaterial)&&ne.envMap===null&&j.environment!==null&&(Xt.envMapIntensity.value=j.environmentIntensity),Xt.dfgLUT!==void 0&&(Xt.dfgLUT.value=mv()),Yi){if(Ut.setValue(F,"toneMappingExposure",T.toneMappingExposure),Qe.needsLights&&en(Xt,Hs),xe&&ne.fog===!0&&Re.refreshFogUniforms(Xt,xe),Re.refreshMaterialUniforms(Xt,ne,fe,ie,w.state.transmissionRenderTarget[A.id]),Qe.needsLights&&Qe.lightProbeGrid){let Bt=Qe.lightProbeGrid;Xt.probesSH.value=Bt.texture,Xt.probesMin.value.copy(Bt.boundingBox.min),Xt.probesMax.value.copy(Bt.boundingBox.max),Xt.probesResolution.value.copy(Bt.resolution)}Ur.upload(F,Tt(Qe),Xt,V)}if(ne.isShaderMaterial&&ne.uniformsNeedUpdate===!0&&(Ur.upload(F,Tt(Qe),Xt,V),ne.uniformsNeedUpdate=!1),ne.isSpriteMaterial&&Ut.setValue(F,"center",q.center),Ut.setValue(F,"modelViewMatrix",q.modelViewMatrix),Ut.setValue(F,"normalMatrix",q.normalMatrix),Ut.setValue(F,"modelMatrix",q.matrixWorld),ne.uniformsGroups!==void 0){let Bt=ne.uniformsGroups;for(let Zi=0,Ws=Bt.length;Zi<Ws;Zi++){let Ju=Bt[Zi];Z.update(Ju,qn),Z.bind(Ju,qn)}}return qn}function en(A,j){A.ambientLightColor.needsUpdate=j,A.lightProbe.needsUpdate=j,A.sunLights.needsUpdate=j,A.sunLightShadows.needsUpdate=j,A.directionalLights.needsUpdate=j,A.directionalLightShadows.needsUpdate=j,A.pointLights.needsUpdate=j,A.pointLightShadows.needsUpdate=j,A.spotLights.needsUpdate=j,A.spotLightShadows.needsUpdate=j,A.rectAreaLights.needsUpdate=j,A.hemisphereLights.needsUpdate=j}function Xi(A){return A.isMeshLambertMaterial||A.isMeshToonMaterial||A.isMeshPhongMaterial||A.isMeshStandardMaterial||A.isShadowMaterial||A.isShaderMaterial&&A.lights===!0}this.getActiveCubeFace=function(){return K},this.getActiveMipmapLevel=function(){return X},this.getRenderTarget=function(){return se},this.setRenderTargetTextures=function(A,j,he){let ne=N.get(A);ne.__autoAllocateDepthBuffer=A.resolveDepthBuffer===!1,ne.__autoAllocateDepthBuffer===!1&&(ne.__useRenderToTexture=!1),N.get(A.texture).__webglTexture=j,N.get(A.depthTexture).__webglTexture=ne.__autoAllocateDepthBuffer?void 0:he,ne.__hasExternalTextures=!0},this.setRenderTargetFramebuffer=function(A,j){let he=N.get(A);he.__webglFramebuffer=j,he.__useDefaultFramebuffer=j===void 0},this.setRenderTarget=function(A,j=0,he=0){se=A,K=j,X=he;let ne=null,q=!1,xe=!1;if(A){let Ue=N.get(A);if(Ue.__useDefaultFramebuffer!==void 0){_.bindFramebuffer(F.FRAMEBUFFER,Ue.__webglFramebuffer),ae.copy(A.viewport),Ae.copy(A.scissor),we=A.scissorTest,_.viewport(ae),_.scissor(Ae),_.setScissorTest(we),O=-1;return}else if(Ue.__webglFramebuffer===void 0)V.setupRenderTarget(A);else if(Ue.__hasExternalTextures)V.rebindTextures(A,N.get(A.texture).__webglTexture,N.get(A.depthTexture).__webglTexture);else if(A.depthBuffer){let nt=A.depthTexture;if(Ue.__boundDepthTexture!==nt){if(nt!==null&&N.has(nt)&&(A.width!==nt.image.width||A.height!==nt.image.height))throw new Error("THREE.WebGLRenderer: Attached DepthTexture is initialized to the incorrect size.");V.setupDepthRenderbuffer(A)}}let Xe=A.texture;(Xe.isData3DTexture||Xe.isDataArrayTexture||Xe.isCompressedArrayTexture)&&(xe=!0);let Je=N.get(A).__webglFramebuffer;A.isWebGLCubeRenderTarget?(Array.isArray(Je[j])?ne=Je[j][he]:ne=Je[j],q=!0):A.samples>0&&V.useMultisampledRTT(A)===!1?ne=N.get(A).__webglMultisampledFramebuffer:Array.isArray(Je)?ne=Je[he]:ne=Je,ae.copy(A.viewport),Ae.copy(A.scissor),we=A.scissorTest}else ae.copy(te).multiplyScalar(fe).floor(),Ae.copy(be).multiplyScalar(fe).floor(),we=Ie;if(he!==0&&(ne=B),_.bindFramebuffer(F.FRAMEBUFFER,ne)&&_.drawBuffers(A,ne),_.viewport(ae),_.scissor(Ae),_.setScissorTest(we),q){let Ue=N.get(A.texture);F.framebufferTexture2D(F.FRAMEBUFFER,F.COLOR_ATTACHMENT0,F.TEXTURE_CUBE_MAP_POSITIVE_X+j,Ue.__webglTexture,he)}else if(xe){let Ue=j;for(let Xe=0;Xe<A.textures.length;Xe++){let Je=N.get(A.textures[Xe]);F.framebufferTextureLayer(F.FRAMEBUFFER,F.COLOR_ATTACHMENT0+Xe,Je.__webglTexture,he,Ue)}}else if(A!==null&&he!==0){let Ue=N.get(A.texture);F.framebufferTexture2D(F.FRAMEBUFFER,F.COLOR_ATTACHMENT0,F.TEXTURE_2D,Ue.__webglTexture,he)}O=-1};function Ki(A){let j=N.get(A);return(j.__readFormat!==A.format||j.__readType!==A.type)&&(j.__readFormat=A.format,j.__readType=A.type,j.__formatReadable=I.textureFormatReadable(A.format),j.__typeReadable=I.textureTypeReadable(A.type)),j}this.readRenderTargetPixels=function(A,j,he,ne,q,xe,ze,Ue=0){if(!(A&&A.isWebGLRenderTarget)){ut("WebGLRenderer.readRenderTargetPixels: renderTarget is not THREE.WebGLRenderTarget.");return}let Xe=N.get(A).__webglFramebuffer;if(A.isWebGLCubeRenderTarget&&ze!==void 0&&(Xe=Xe[ze]),Xe){_.bindFramebuffer(F.FRAMEBUFFER,Xe);try{let Je=A.textures[Ue],nt=Je.format,Ze=Je.type;A.textures.length>1&&F.readBuffer(F.COLOR_ATTACHMENT0+Ue);let He=Ki(Je);if(He.__formatReadable===!1){ut("WebGLRenderer.readRenderTargetPixels: renderTarget is not in RGBA or implementation defined format.");return}if(He.__typeReadable===!1){ut("WebGLRenderer.readRenderTargetPixels: renderTarget is not in UnsignedByteType or implementation defined type.");return}j>=0&&j<=A.width-ne&&he>=0&&he<=A.height-q&&F.readPixels(j,he,ne,q,W.convert(nt),W.convert(Ze),xe)}finally{let Je=se!==null?N.get(se).__webglFramebuffer:null;_.bindFramebuffer(F.FRAMEBUFFER,Je)}}},this.readRenderTargetPixelsAsync=async function(A,j,he,ne,q,xe,ze,Ue=0){if(!(A&&A.isWebGLRenderTarget))throw new Error("THREE.WebGLRenderer.readRenderTargetPixels: renderTarget is not THREE.WebGLRenderTarget.");let Xe=N.get(A).__webglFramebuffer;if(A.isWebGLCubeRenderTarget&&ze!==void 0&&(Xe=Xe[ze]),Xe)if(j>=0&&j<=A.width-ne&&he>=0&&he<=A.height-q){_.bindFramebuffer(F.FRAMEBUFFER,Xe);let Je=A.textures[Ue],nt=Je.format,Ze=Je.type;A.textures.length>1&&F.readBuffer(F.COLOR_ATTACHMENT0+Ue);let He=Ki(Je);if(He.__formatReadable===!1)throw new Error("THREE.WebGLRenderer.readRenderTargetPixelsAsync: renderTarget is not in RGBA or implementation defined format.");if(He.__typeReadable===!1)throw new Error("THREE.WebGLRenderer.readRenderTargetPixelsAsync: renderTarget is not in UnsignedByteType or implementation defined type.");let St=F.createBuffer();F.bindBuffer(F.PIXEL_PACK_BUFFER,St),F.bufferData(F.PIXEL_PACK_BUFFER,xe.byteLength,F.STREAM_READ),F.readPixels(j,he,ne,q,W.convert(nt),W.convert(Ze),0),F.bindBuffer(F.PIXEL_PACK_BUFFER,null);let tn=se!==null?N.get(se).__webglFramebuffer:null;_.bindFramebuffer(F.FRAMEBUFFER,tn);let Gt=F.fenceSync(F.SYNC_GPU_COMMANDS_COMPLETE,0);return F.flush(),await Tf(F,Gt,4),F.bindBuffer(F.PIXEL_PACK_BUFFER,St),F.getBufferSubData(F.PIXEL_PACK_BUFFER,0,xe),F.bindBuffer(F.PIXEL_PACK_BUFFER,null),F.deleteBuffer(St),F.deleteSync(Gt),xe}else throw new Error("THREE.WebGLRenderer.readRenderTargetPixelsAsync: requested read bounds are out of range.")},this.copyFramebufferToTexture=function(A,j=null,he=0){let ne=Math.pow(2,-he),q=Math.floor(A.image.width*ne),xe=Math.floor(A.image.height*ne),ze=j!==null?j.x:0,Ue=j!==null?j.y:0;V.setTexture2D(A,0),F.copyTexSubImage2D(F.TEXTURE_2D,he,0,0,ze,Ue,q,xe),_.unbindTexture()},this.copyTextureToTexture=function(A,j,he=null,ne=null,q=0,xe=0){let ze,Ue,Xe,Je,nt,Ze,He,St,tn,Gt=A.isCompressedTexture?A.mipmaps[xe]:A.image;if(he!==null)ze=he.max.x-he.min.x,Ue=he.max.y-he.min.y,Xe=he.isBox3?he.max.z-he.min.z:1,Je=he.min.x,nt=he.min.y,Ze=he.isBox3?he.min.z:0;else{let Xt=Math.pow(2,-q);ze=Math.floor(Gt.width*Xt),Ue=Math.floor(Gt.height*Xt),A.isDataArrayTexture?Xe=Gt.depth:A.isData3DTexture?Xe=Math.floor(Gt.depth*Xt):Xe=1,Je=0,nt=0,Ze=0}ne!==null?(He=ne.x,St=ne.y,tn=ne.z):(He=0,St=0,tn=0);let Ot=W.convert(j.format),xn=W.convert(j.type),Qe;j.isData3DTexture?(V.setTexture3D(j,0),Qe=F.TEXTURE_3D):j.isDataArrayTexture||j.isCompressedArrayTexture?(V.setTexture2DArray(j,0),Qe=F.TEXTURE_2D_ARRAY):(V.setTexture2D(j,0),Qe=F.TEXTURE_2D),_.activeTexture(F.TEXTURE0),_.pixelStorei(F.UNPACK_FLIP_Y_WEBGL,j.flipY),_.pixelStorei(F.UNPACK_PREMULTIPLY_ALPHA_WEBGL,j.premultiplyAlpha),_.pixelStorei(F.UNPACK_ALIGNMENT,j.unpackAlignment);let En=_.getParameter(F.UNPACK_ROW_LENGTH),Et=_.getParameter(F.UNPACK_IMAGE_HEIGHT),qn=_.getParameter(F.UNPACK_SKIP_PIXELS),di=_.getParameter(F.UNPACK_SKIP_ROWS),Yi=_.getParameter(F.UNPACK_SKIP_IMAGES);_.pixelStorei(F.UNPACK_ROW_LENGTH,Gt.width),_.pixelStorei(F.UNPACK_IMAGE_HEIGHT,Gt.height),_.pixelStorei(F.UNPACK_SKIP_PIXELS,Je),_.pixelStorei(F.UNPACK_SKIP_ROWS,nt),_.pixelStorei(F.UNPACK_SKIP_IMAGES,Ze);let Hs=A.isDataArrayTexture||A.isData3DTexture,Ut=j.isDataArrayTexture||j.isData3DTexture;if(A.isDepthTexture){let Xt=N.get(A),Ji=N.get(j),Bt=N.get(Xt.__renderTarget),Zi=N.get(Ji.__renderTarget);_.bindFramebuffer(F.READ_FRAMEBUFFER,Bt.__webglFramebuffer),_.bindFramebuffer(F.DRAW_FRAMEBUFFER,Zi.__webglFramebuffer);for(let Ws=0;Ws<Xe;Ws++)Hs&&(F.framebufferTextureLayer(F.READ_FRAMEBUFFER,F.COLOR_ATTACHMENT0,N.get(A).__webglTexture,q,Ze+Ws),F.framebufferTextureLayer(F.DRAW_FRAMEBUFFER,F.COLOR_ATTACHMENT0,N.get(j).__webglTexture,xe,tn+Ws)),F.blitFramebuffer(Je,nt,ze,Ue,He,St,ze,Ue,F.DEPTH_BUFFER_BIT,F.NEAREST);_.bindFramebuffer(F.READ_FRAMEBUFFER,null),_.bindFramebuffer(F.DRAW_FRAMEBUFFER,null)}else if(q!==0||A.isRenderTargetTexture||N.has(A)){let Xt=N.get(A),Ji=N.get(j);_.bindFramebuffer(F.READ_FRAMEBUFFER,L),_.bindFramebuffer(F.DRAW_FRAMEBUFFER,U);for(let Bt=0;Bt<Xe;Bt++)Hs?F.framebufferTextureLayer(F.READ_FRAMEBUFFER,F.COLOR_ATTACHMENT0,Xt.__webglTexture,q,Ze+Bt):F.framebufferTexture2D(F.READ_FRAMEBUFFER,F.COLOR_ATTACHMENT0,F.TEXTURE_2D,Xt.__webglTexture,q),Ut?F.framebufferTextureLayer(F.DRAW_FRAMEBUFFER,F.COLOR_ATTACHMENT0,Ji.__webglTexture,xe,tn+Bt):F.framebufferTexture2D(F.DRAW_FRAMEBUFFER,F.COLOR_ATTACHMENT0,F.TEXTURE_2D,Ji.__webglTexture,xe),q!==0?F.blitFramebuffer(Je,nt,ze,Ue,He,St,ze,Ue,F.COLOR_BUFFER_BIT,F.NEAREST):Ut?F.copyTexSubImage3D(Qe,xe,He,St,tn+Bt,Je,nt,ze,Ue):F.copyTexSubImage2D(Qe,xe,He,St,Je,nt,ze,Ue);_.bindFramebuffer(F.READ_FRAMEBUFFER,null),_.bindFramebuffer(F.DRAW_FRAMEBUFFER,null)}else Ut?A.isDataTexture||A.isData3DTexture?F.texSubImage3D(Qe,xe,He,St,tn,ze,Ue,Xe,Ot,xn,Gt.data):j.isCompressedArrayTexture?F.compressedTexSubImage3D(Qe,xe,He,St,tn,ze,Ue,Xe,Ot,Gt.data):F.texSubImage3D(Qe,xe,He,St,tn,ze,Ue,Xe,Ot,xn,Gt):A.isDataTexture?F.texSubImage2D(F.TEXTURE_2D,xe,He,St,ze,Ue,Ot,xn,Gt.data):A.isCompressedTexture?F.compressedTexSubImage2D(F.TEXTURE_2D,xe,He,St,Gt.width,Gt.height,Ot,Gt.data):F.texSubImage2D(F.TEXTURE_2D,xe,He,St,ze,Ue,Ot,xn,Gt);_.pixelStorei(F.UNPACK_ROW_LENGTH,En),_.pixelStorei(F.UNPACK_IMAGE_HEIGHT,Et),_.pixelStorei(F.UNPACK_SKIP_PIXELS,qn),_.pixelStorei(F.UNPACK_SKIP_ROWS,di),_.pixelStorei(F.UNPACK_SKIP_IMAGES,Yi),xe===0&&j.generateMipmaps&&F.generateMipmap(Qe),_.unbindTexture()},this.initRenderTarget=function(A){N.get(A).__webglFramebuffer===void 0&&V.setupRenderTarget(A)},this.initTexture=function(A){A.isCubeTexture?V.setTextureCube(A,0):A.isData3DTexture?V.setTexture3D(A,0):A.isDataArrayTexture||A.isCompressedArrayTexture?V.setTexture2DArray(A,0):V.setTexture2D(A,0),_.unbindTexture()},this.resetState=function(){K=0,X=0,se=null,_.reset(),pe.reset()},typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("observe",{detail:this}))}get coordinateSystem(){return ni}get outputColorSpace(){return this._outputColorSpace}set outputColorSpace(e){this._outputColorSpace=e;let t=this.getContext();t.drawingBufferColorSpace=vt._getDrawingBufferColorSpace(e),t.unpackColorSpace=vt._getUnpackColorSpace()}};var hp={type:"change"},cu={type:"start"},dp={type:"end"},cl=new bi,up=new zn,gv=Math.cos(70*ks.DEG2RAD),dn=new z,Un=2*Math.PI,Nt={NONE:-1,ROTATE:0,DOLLY:1,PAN:2,TOUCH_ROTATE:3,TOUCH_PAN:4,TOUCH_DOLLY_PAN:5,TOUCH_DOLLY_ROTATE:6},ou=1e-6,ll=class extends Fa{constructor(e,t=null){super(e,t),this.state=Nt.NONE,this.target=new z,this.cursor=new z,this.minDistance=0,this.maxDistance=1/0,this.minZoom=0,this.maxZoom=1/0,this.minTargetRadius=0,this.maxTargetRadius=1/0,this.minPolarAngle=0,this.maxPolarAngle=Math.PI,this.minAzimuthAngle=-1/0,this.maxAzimuthAngle=1/0,this.enableDamping=!1,this.dampingFactor=.05,this.enableZoom=!0,this.zoomSpeed=1,this.enableRotate=!0,this.rotateSpeed=1,this.keyRotateSpeed=1,this.enablePan=!0,this.panSpeed=1,this.screenSpacePanning=!0,this.keyPanSpeed=7,this.zoomToCursor=!1,this.autoRotate=!1,this.autoRotateSpeed=2,this.keys={LEFT:"ArrowLeft",UP:"ArrowUp",RIGHT:"ArrowRight",BOTTOM:"ArrowDown"},this.mouseButtons={LEFT:os.ROTATE,MIDDLE:os.DOLLY,RIGHT:os.PAN},this.touches={ONE:cs.ROTATE,TWO:cs.DOLLY_PAN},this.target0=this.target.clone(),this.position0=this.object.position.clone(),this.zoom0=this.object.zoom,this._cursorStyle="auto",this._domElementKeyEvents=null,this._lastPosition=new z,this._lastQuaternion=new ln,this._lastTargetPosition=new z,this._quat=new ln().setFromUnitVectors(e.up,new z(0,1,0)),this._quatInverse=this._quat.clone().invert(),this._spherical=new Rr,this._sphericalDelta=new Rr,this._scale=1,this._panOffset=new z,this._rotateStart=new Ee,this._rotateEnd=new Ee,this._rotateDelta=new Ee,this._panStart=new Ee,this._panEnd=new Ee,this._panDelta=new Ee,this._dollyStart=new Ee,this._dollyEnd=new Ee,this._dollyDelta=new Ee,this._dollyDirection=new z,this._mouse=new Ee,this._performCursorZoom=!1,this._pointers=[],this._pointerPositions={},this._controlActive=!1,this._onPointerMove=bv.bind(this),this._onPointerDown=_v.bind(this),this._onPointerUp=xv.bind(this),this._onContextMenu=Ev.bind(this),this._onMouseWheel=Mv.bind(this),this._onKeyDown=Sv.bind(this),this._onTouchStart=wv.bind(this),this._onTouchMove=Tv.bind(this),this._onMouseDown=vv.bind(this),this._onMouseMove=yv.bind(this),this._interceptControlDown=Av.bind(this),this._interceptControlUp=Rv.bind(this),this.domElement!==null&&this.connect(this.domElement),this.update()}set cursorStyle(e){this._cursorStyle=e,e==="grab"?this.domElement.style.cursor="grab":this.domElement.style.cursor="auto"}get cursorStyle(){return this._cursorStyle}connect(e){super.connect(e),this.domElement.addEventListener("pointerdown",this._onPointerDown),this.domElement.addEventListener("pointercancel",this._onPointerUp),this.domElement.addEventListener("contextmenu",this._onContextMenu),this.domElement.addEventListener("wheel",this._onMouseWheel,{passive:!1}),this.domElement.getRootNode().addEventListener("keydown",this._interceptControlDown,{passive:!0,capture:!0}),this.domElement.style.touchAction="none"}disconnect(){this.state=Nt.NONE,this.domElement.removeEventListener("pointerdown",this._onPointerDown),this.domElement.ownerDocument.removeEventListener("pointermove",this._onPointerMove),this.domElement.ownerDocument.removeEventListener("pointerup",this._onPointerUp),this.domElement.removeEventListener("pointercancel",this._onPointerUp),this.domElement.removeEventListener("wheel",this._onMouseWheel),this.domElement.removeEventListener("contextmenu",this._onContextMenu),this.stopListenToKeyEvents();let e=this.domElement.getRootNode();e.removeEventListener("keydown",this._interceptControlDown,{capture:!0}),e.removeEventListener("keyup",this._interceptControlUp,{capture:!0}),this._controlActive=!1,this._pointers.length=0,this._pointerPositions={},this.domElement.style.touchAction="",this.domElement.style.cursor="auto"}dispose(){this.disconnect()}getPolarAngle(){return this._spherical.phi}getAzimuthalAngle(){return this._spherical.theta}getDistance(){return this.object.position.distanceTo(this.target)}listenToKeyEvents(e){e.addEventListener("keydown",this._onKeyDown),this._domElementKeyEvents=e}stopListenToKeyEvents(){this._domElementKeyEvents!==null&&(this._domElementKeyEvents.removeEventListener("keydown",this._onKeyDown),this._domElementKeyEvents=null)}saveState(){this.target0.copy(this.target),this.position0.copy(this.object.position),this.zoom0=this.object.zoom}reset(){this.target.copy(this.target0),this.object.position.copy(this.position0),this.object.zoom=this.zoom0,this.object.updateProjectionMatrix(),this.dispatchEvent(hp),this.update(),this.state=Nt.NONE}pan(e,t){this._pan(e,t),this.update()}dollyIn(e){this._dollyIn(e),this.update()}dollyOut(e){this._dollyOut(e),this.update()}rotateLeft(e){this._rotateLeft(e),this.update()}rotateUp(e){this._rotateUp(e),this.update()}update(e=null){let t=this.object.position;dn.copy(t).sub(this.target),dn.applyQuaternion(this._quat),this._spherical.setFromVector3(dn),this.autoRotate&&this.state===Nt.NONE&&this._rotateLeft(this._getAutoRotationAngle(e)),this.enableDamping?(this._spherical.theta+=this._sphericalDelta.theta*this.dampingFactor,this._spherical.phi+=this._sphericalDelta.phi*this.dampingFactor):(this._spherical.theta+=this._sphericalDelta.theta,this._spherical.phi+=this._sphericalDelta.phi);let n=this.minAzimuthAngle,s=this.maxAzimuthAngle;isFinite(n)&&isFinite(s)&&(n<-Math.PI?n+=Un:n>Math.PI&&(n-=Un),s<-Math.PI?s+=Un:s>Math.PI&&(s-=Un),n<=s?this._spherical.theta=Math.max(n,Math.min(s,this._spherical.theta)):this._spherical.theta=this._spherical.theta>(n+s)/2?Math.max(n,this._spherical.theta):Math.min(s,this._spherical.theta)),this._spherical.phi=Math.max(this.minPolarAngle,Math.min(this.maxPolarAngle,this._spherical.phi)),this._spherical.makeSafe(),this.enableDamping===!0?this.target.addScaledVector(this._panOffset,this.dampingFactor):this.target.add(this._panOffset),this.target.sub(this.cursor),this.target.clampLength(this.minTargetRadius,this.maxTargetRadius),this.target.add(this.cursor);let r=!1;if(this.zoomToCursor&&this._performCursorZoom||this.object.isOrthographicCamera)this._spherical.radius=this._clampDistance(this._spherical.radius);else{let a=this._spherical.radius;this._spherical.radius=this._clampDistance(this._spherical.radius*this._scale),r=a!=this._spherical.radius}if(dn.setFromSpherical(this._spherical),dn.applyQuaternion(this._quatInverse),t.copy(this.target).add(dn),this.object.lookAt(this.target),this.enableDamping===!0?(this._sphericalDelta.theta*=1-this.dampingFactor,this._sphericalDelta.phi*=1-this.dampingFactor,this._panOffset.multiplyScalar(1-this.dampingFactor)):(this._sphericalDelta.set(0,0,0),this._panOffset.set(0,0,0)),this.zoomToCursor&&this._performCursorZoom){let a=null;if(this.object.isPerspectiveCamera){let o=dn.length();a=this._clampDistance(o*this._scale);let l=o-a;this.object.position.addScaledVector(this._dollyDirection,l),this.object.updateMatrixWorld(),r=!!l}else if(this.object.isOrthographicCamera){let o=new z(this._mouse.x,this._mouse.y,0);o.unproject(this.object);let l=this.object.zoom;this.object.zoom=Math.max(this.minZoom,Math.min(this.maxZoom,this.object.zoom/this._scale)),this.object.updateProjectionMatrix(),r=l!==this.object.zoom;let c=new z(this._mouse.x,this._mouse.y,0);c.unproject(this.object),this.object.position.sub(c).add(o),this.object.updateMatrixWorld(),a=dn.length()}else console.warn("WARNING: OrbitControls.js encountered an unknown camera type - zoom to cursor disabled."),this.zoomToCursor=!1;a!==null&&(this.screenSpacePanning?this.target.set(0,0,-1).transformDirection(this.object.matrix).multiplyScalar(a).add(this.object.position):(cl.origin.copy(this.object.position),cl.direction.set(0,0,-1).transformDirection(this.object.matrix),Math.abs(this.object.up.dot(cl.direction))<gv?this.object.lookAt(this.target):(up.setFromNormalAndCoplanarPoint(this.object.up,this.target),cl.intersectPlane(up,this.target))))}else if(this.object.isOrthographicCamera){let a=this.object.zoom;this.object.zoom=Math.max(this.minZoom,Math.min(this.maxZoom,this.object.zoom/this._scale)),a!==this.object.zoom&&(this.object.updateProjectionMatrix(),r=!0)}return this._scale=1,this._performCursorZoom=!1,r||this._lastPosition.distanceToSquared(this.object.position)>ou||8*(1-this._lastQuaternion.dot(this.object.quaternion))>ou||this._lastTargetPosition.distanceToSquared(this.target)>ou?(this.dispatchEvent(hp),this._lastPosition.copy(this.object.position),this._lastQuaternion.copy(this.object.quaternion),this._lastTargetPosition.copy(this.target),!0):!1}_getAutoRotationAngle(e){return e!==null?Un/60*this.autoRotateSpeed*e:Un/60/60*this.autoRotateSpeed}_getZoomScale(e){let t=Math.abs(e*.01);return Math.pow(.95,this.zoomSpeed*t)}_rotateLeft(e){this._sphericalDelta.theta-=e}_rotateUp(e){this._sphericalDelta.phi-=e}_panLeft(e,t){dn.setFromMatrixColumn(t,0),dn.multiplyScalar(-e),this._panOffset.add(dn)}_panUp(e,t){this.screenSpacePanning===!0?dn.setFromMatrixColumn(t,1):(dn.setFromMatrixColumn(t,0),dn.crossVectors(this.object.up,dn)),dn.multiplyScalar(e),this._panOffset.add(dn)}_pan(e,t){let n=this.domElement;if(this.object.isPerspectiveCamera){let s=this.object.position;dn.copy(s).sub(this.target);let r=dn.length();r*=Math.tan(this.object.fov/2*Math.PI/180),this._panLeft(2*e*r/n.clientHeight,this.object.matrix),this._panUp(2*t*r/n.clientHeight,this.object.matrix)}else this.object.isOrthographicCamera?(this._panLeft(e*(this.object.right-this.object.left)/this.object.zoom/n.clientWidth,this.object.matrix),this._panUp(t*(this.object.top-this.object.bottom)/this.object.zoom/n.clientHeight,this.object.matrix)):(console.warn("WARNING: OrbitControls.js encountered an unknown camera type - pan disabled."),this.enablePan=!1)}_dollyOut(e){this.object.isPerspectiveCamera||this.object.isOrthographicCamera?this._scale/=e:(console.warn("WARNING: OrbitControls.js encountered an unknown camera type - dolly/zoom disabled."),this.enableZoom=!1)}_dollyIn(e){this.object.isPerspectiveCamera||this.object.isOrthographicCamera?this._scale*=e:(console.warn("WARNING: OrbitControls.js encountered an unknown camera type - dolly/zoom disabled."),this.enableZoom=!1)}_updateZoomParameters(e,t){if(!this.zoomToCursor)return;this._performCursorZoom=!0;let n=this.domElement.getBoundingClientRect(),s=e-n.left,r=t-n.top,a=n.width,o=n.height;this._mouse.x=s/a*2-1,this._mouse.y=-(r/o)*2+1,this._dollyDirection.set(this._mouse.x,this._mouse.y,1).unproject(this.object).sub(this.object.position).normalize()}_clampDistance(e){return Math.max(this.minDistance,Math.min(this.maxDistance,e))}_handleMouseDownRotate(e){this._rotateStart.set(e.clientX,e.clientY)}_handleMouseDownDolly(e){this._updateZoomParameters(e.clientX,e.clientX),this._dollyStart.set(e.clientX,e.clientY)}_handleMouseDownPan(e){this._panStart.set(e.clientX,e.clientY)}_handleMouseMoveRotate(e){this._rotateEnd.set(e.clientX,e.clientY),this._rotateDelta.subVectors(this._rotateEnd,this._rotateStart).multiplyScalar(this.rotateSpeed);let t=this.domElement;this._rotateLeft(Un*this._rotateDelta.x/t.clientHeight),this._rotateUp(Un*this._rotateDelta.y/t.clientHeight),this._rotateStart.copy(this._rotateEnd),this.update()}_handleMouseMoveDolly(e){this._dollyEnd.set(e.clientX,e.clientY),this._dollyDelta.subVectors(this._dollyEnd,this._dollyStart),this._dollyDelta.y>0?this._dollyOut(this._getZoomScale(this._dollyDelta.y)):this._dollyDelta.y<0&&this._dollyIn(this._getZoomScale(this._dollyDelta.y)),this._dollyStart.copy(this._dollyEnd),this.update()}_handleMouseMovePan(e){this._panEnd.set(e.clientX,e.clientY),this._panDelta.subVectors(this._panEnd,this._panStart).multiplyScalar(this.panSpeed),this._pan(this._panDelta.x,this._panDelta.y),this._panStart.copy(this._panEnd),this.update()}_handleMouseWheel(e){this._updateZoomParameters(e.clientX,e.clientY),e.deltaY<0?this._dollyIn(this._getZoomScale(e.deltaY)):e.deltaY>0&&this._dollyOut(this._getZoomScale(e.deltaY)),this.update()}_handleKeyDown(e){let t=!1;switch(e.code){case this.keys.UP:e.ctrlKey||e.metaKey||e.shiftKey?this.enableRotate&&this._rotateUp(Un*this.keyRotateSpeed/this.domElement.clientHeight):this.enablePan&&this._pan(0,this.keyPanSpeed),t=!0;break;case this.keys.BOTTOM:e.ctrlKey||e.metaKey||e.shiftKey?this.enableRotate&&this._rotateUp(-Un*this.keyRotateSpeed/this.domElement.clientHeight):this.enablePan&&this._pan(0,-this.keyPanSpeed),t=!0;break;case this.keys.LEFT:e.ctrlKey||e.metaKey||e.shiftKey?this.enableRotate&&this._rotateLeft(Un*this.keyRotateSpeed/this.domElement.clientHeight):this.enablePan&&this._pan(this.keyPanSpeed,0),t=!0;break;case this.keys.RIGHT:e.ctrlKey||e.metaKey||e.shiftKey?this.enableRotate&&this._rotateLeft(-Un*this.keyRotateSpeed/this.domElement.clientHeight):this.enablePan&&this._pan(-this.keyPanSpeed,0),t=!0;break}t&&(e.preventDefault(),this.update())}_handleTouchStartRotate(e){if(this._pointers.length===1)this._rotateStart.set(e.pageX,e.pageY);else{let t=this._getSecondPointerPosition(e),n=.5*(e.pageX+t.x),s=.5*(e.pageY+t.y);this._rotateStart.set(n,s)}}_handleTouchStartPan(e){if(this._pointers.length===1)this._panStart.set(e.pageX,e.pageY);else{let t=this._getSecondPointerPosition(e),n=.5*(e.pageX+t.x),s=.5*(e.pageY+t.y);this._panStart.set(n,s)}}_handleTouchStartDolly(e){let t=this._getSecondPointerPosition(e),n=e.pageX-t.x,s=e.pageY-t.y,r=Math.sqrt(n*n+s*s);this._dollyStart.set(0,r)}_handleTouchStartDollyPan(e){this.enableZoom&&this._handleTouchStartDolly(e),this.enablePan&&this._handleTouchStartPan(e)}_handleTouchStartDollyRotate(e){this.enableZoom&&this._handleTouchStartDolly(e),this.enableRotate&&this._handleTouchStartRotate(e)}_handleTouchMoveRotate(e){if(this._pointers.length==1)this._rotateEnd.set(e.pageX,e.pageY);else{let n=this._getSecondPointerPosition(e),s=.5*(e.pageX+n.x),r=.5*(e.pageY+n.y);this._rotateEnd.set(s,r)}this._rotateDelta.subVectors(this._rotateEnd,this._rotateStart).multiplyScalar(this.rotateSpeed);let t=this.domElement;this._rotateLeft(Un*this._rotateDelta.x/t.clientHeight),this._rotateUp(Un*this._rotateDelta.y/t.clientHeight),this._rotateStart.copy(this._rotateEnd)}_handleTouchMovePan(e){if(this._pointers.length===1)this._panEnd.set(e.pageX,e.pageY);else{let t=this._getSecondPointerPosition(e),n=.5*(e.pageX+t.x),s=.5*(e.pageY+t.y);this._panEnd.set(n,s)}this._panDelta.subVectors(this._panEnd,this._panStart).multiplyScalar(this.panSpeed),this._pan(this._panDelta.x,this._panDelta.y),this._panStart.copy(this._panEnd)}_handleTouchMoveDolly(e){let t=this._getSecondPointerPosition(e),n=e.pageX-t.x,s=e.pageY-t.y,r=Math.sqrt(n*n+s*s);this._dollyEnd.set(0,r),this._dollyDelta.set(0,Math.pow(this._dollyEnd.y/this._dollyStart.y,this.zoomSpeed)),this._dollyOut(this._dollyDelta.y),this._dollyStart.copy(this._dollyEnd);let a=(e.pageX+t.x)*.5,o=(e.pageY+t.y)*.5;this._updateZoomParameters(a,o)}_handleTouchMoveDollyPan(e){this.enableZoom&&this._handleTouchMoveDolly(e),this.enablePan&&this._handleTouchMovePan(e)}_handleTouchMoveDollyRotate(e){this.enableZoom&&this._handleTouchMoveDolly(e),this.enableRotate&&this._handleTouchMoveRotate(e)}_addPointer(e){this._pointers.push(e.pointerId)}_removePointer(e){delete this._pointerPositions[e.pointerId];for(let t=0;t<this._pointers.length;t++)if(this._pointers[t]==e.pointerId){this._pointers.splice(t,1);return}}_isTrackingPointer(e){for(let t=0;t<this._pointers.length;t++)if(this._pointers[t]==e.pointerId)return!0;return!1}_trackPointer(e){let t=this._pointerPositions[e.pointerId];t===void 0&&(t=new Ee,this._pointerPositions[e.pointerId]=t),t.set(e.pageX,e.pageY)}_getSecondPointerPosition(e){let t=e.pointerId===this._pointers[0]?this._pointers[1]:this._pointers[0];return this._pointerPositions[t]}_customWheelEvent(e){let t=e.deltaMode,n={clientX:e.clientX,clientY:e.clientY,deltaY:e.deltaY};switch(t){case 1:n.deltaY*=16;break;case 2:n.deltaY*=100;break}return e.ctrlKey&&!this._controlActive&&(n.deltaY*=10),n}};function _v(i){this.enabled!==!1&&(this._pointers.length===0&&(this.domElement.setPointerCapture(i.pointerId),this.domElement.ownerDocument.addEventListener("pointermove",this._onPointerMove),this.domElement.ownerDocument.addEventListener("pointerup",this._onPointerUp)),!this._isTrackingPointer(i)&&(this._addPointer(i),i.pointerType==="touch"?this._onTouchStart(i):this._onMouseDown(i),this._cursorStyle==="grab"&&(this.domElement.style.cursor="grabbing")))}function bv(i){this.enabled!==!1&&(i.pointerType==="touch"?this._onTouchMove(i):this._onMouseMove(i))}function xv(i){switch(this._removePointer(i),this._pointers.length){case 0:this.domElement.releasePointerCapture(i.pointerId),this.domElement.ownerDocument.removeEventListener("pointermove",this._onPointerMove),this.domElement.ownerDocument.removeEventListener("pointerup",this._onPointerUp),this.dispatchEvent(dp),this.state=Nt.NONE,this._cursorStyle==="grab"&&(this.domElement.style.cursor="grab");break;case 1:let e=this._pointers[0],t=this._pointerPositions[e];this._onTouchStart({pointerId:e,pageX:t.x,pageY:t.y});break}}function vv(i){let e;switch(i.button){case 0:e=this.mouseButtons.LEFT;break;case 1:e=this.mouseButtons.MIDDLE;break;case 2:e=this.mouseButtons.RIGHT;break;default:e=-1}switch(e){case os.DOLLY:if(this.enableZoom===!1)return;this._handleMouseDownDolly(i),this.state=Nt.DOLLY;break;case os.ROTATE:if(i.ctrlKey||i.metaKey||i.shiftKey){if(this.enablePan===!1)return;this._handleMouseDownPan(i),this.state=Nt.PAN}else{if(this.enableRotate===!1)return;this._handleMouseDownRotate(i),this.state=Nt.ROTATE}break;case os.PAN:if(i.ctrlKey||i.metaKey||i.shiftKey){if(this.enableRotate===!1)return;this._handleMouseDownRotate(i),this.state=Nt.ROTATE}else{if(this.enablePan===!1)return;this._handleMouseDownPan(i),this.state=Nt.PAN}break;default:this.state=Nt.NONE}this.state!==Nt.NONE&&this.dispatchEvent(cu)}function yv(i){switch(this.state){case Nt.ROTATE:if(this.enableRotate===!1)return;this._handleMouseMoveRotate(i);break;case Nt.DOLLY:if(this.enableZoom===!1)return;this._handleMouseMoveDolly(i);break;case Nt.PAN:if(this.enablePan===!1)return;this._handleMouseMovePan(i);break}}function Mv(i){this.enabled===!1||this.enableZoom===!1||this.state!==Nt.NONE||(i.preventDefault(),this.dispatchEvent(cu),this._handleMouseWheel(this._customWheelEvent(i)),this.dispatchEvent(dp))}function Sv(i){this.enabled!==!1&&this._handleKeyDown(i)}function wv(i){switch(this._trackPointer(i),this._pointers.length){case 1:switch(this.touches.ONE){case cs.ROTATE:if(this.enableRotate===!1)return;this._handleTouchStartRotate(i),this.state=Nt.TOUCH_ROTATE;break;case cs.PAN:if(this.enablePan===!1)return;this._handleTouchStartPan(i),this.state=Nt.TOUCH_PAN;break;default:this.state=Nt.NONE}break;case 2:switch(this.touches.TWO){case cs.DOLLY_PAN:if(this.enableZoom===!1&&this.enablePan===!1)return;this._handleTouchStartDollyPan(i),this.state=Nt.TOUCH_DOLLY_PAN;break;case cs.DOLLY_ROTATE:if(this.enableZoom===!1&&this.enableRotate===!1)return;this._handleTouchStartDollyRotate(i),this.state=Nt.TOUCH_DOLLY_ROTATE;break;default:this.state=Nt.NONE}break;default:this.state=Nt.NONE}this.state!==Nt.NONE&&this.dispatchEvent(cu)}function Tv(i){switch(this._trackPointer(i),this.state){case Nt.TOUCH_ROTATE:if(this.enableRotate===!1)return;this._handleTouchMoveRotate(i),this.update();break;case Nt.TOUCH_PAN:if(this.enablePan===!1)return;this._handleTouchMovePan(i),this.update();break;case Nt.TOUCH_DOLLY_PAN:if(this.enableZoom===!1&&this.enablePan===!1)return;this._handleTouchMoveDollyPan(i),this.update();break;case Nt.TOUCH_DOLLY_ROTATE:if(this.enableZoom===!1&&this.enableRotate===!1)return;this._handleTouchMoveDollyRotate(i),this.update();break;default:this.state=Nt.NONE}}function Ev(i){this.enabled!==!1&&i.preventDefault()}function Av(i){i.key==="Control"&&(this._controlActive=!0,this.domElement.getRootNode().addEventListener("keyup",this._interceptControlUp,{passive:!0,capture:!0}))}function Rv(i){i.key==="Control"&&(this._controlActive=!1,this.domElement.getRootNode().removeEventListener("keyup",this._interceptControlUp,{passive:!0,capture:!0}))}var hl=class extends Ts{constructor(){super(),this.name="RoomEnvironment",this.position.y=-3.5;let e=new si;e.deleteAttribute("uv");let t=new an({side:gn}),n=new an,s=new Ds(16777215,900,28,2);s.position.set(.418,16.199,.3),this.add(s);let r=new dt(e,t);r.position.set(-.757,13.219,.717),r.scale.set(31.713,28.305,28.591),this.add(r);let a=new Es(e,n,6),o=new zt;o.position.set(-10.906,2.009,1.846),o.rotation.set(0,-.195,0),o.scale.set(2.328,7.905,4.651),o.updateMatrix(),a.setMatrixAt(0,o.matrix),o.position.set(-5.607,-.754,-.758),o.rotation.set(0,.994,0),o.scale.set(1.97,1.534,3.955),o.updateMatrix(),a.setMatrixAt(1,o.matrix),o.position.set(6.167,.857,7.803),o.rotation.set(0,.561,0),o.scale.set(3.927,6.285,3.687),o.updateMatrix(),a.setMatrixAt(2,o.matrix),o.position.set(-2.017,.018,6.124),o.rotation.set(0,.333,0),o.scale.set(2.002,4.566,2.064),o.updateMatrix(),a.setMatrixAt(3,o.matrix),o.position.set(2.291,-.756,-2.621),o.rotation.set(0,-.286,0),o.scale.set(1.546,1.552,1.496),o.updateMatrix(),a.setMatrixAt(4,o.matrix),o.position.set(-2.193,-.369,-5.547),o.rotation.set(0,.516,0),o.scale.set(3.875,3.487,2.986),o.updateMatrix(),a.setMatrixAt(5,o.matrix),this.add(a);let l=new dt(e,Br(50));l.position.set(-16.116,14.37,8.208),l.scale.set(.1,2.428,2.739),this.add(l);let c=new dt(e,Br(50));c.position.set(-16.109,18.021,-8.207),c.scale.set(.1,2.425,2.751),this.add(c);let h=new dt(e,Br(17));h.position.set(14.904,12.198,-1.832),h.scale.set(.15,4.265,6.331),this.add(h);let u=new dt(e,Br(43));u.position.set(-.462,8.89,14.52),u.scale.set(4.38,5.441,.088),this.add(u);let d=new dt(e,Br(20));d.position.set(3.235,11.486,-12.541),d.scale.set(2.5,2,.1),this.add(d);let f=new dt(e,Br(100));f.position.set(0,20,0),f.scale.set(1,.1,1),this.add(f)}dispose(){let e=new Set;this.traverse(t=>{t.isMesh&&(e.add(t.geometry),e.add(t.material))});for(let t of e)t.dispose()}};function Br(i){return new Ea({color:0,emissive:16777215,emissiveIntensity:i})}var fp={cn_al_khalid_1:"al_khalid_1-6e744b8df517.glb",cn_antelope_tc_1l_ads:"antelope_tc_1l_ads-d7ff8b793652.glb",cn_fk_2000:"fk_2000-e224ce8bd5cc.glb",cn_hq_11:"hq_11-0019d53c37f3.glb",cn_hq_17:"hq_17-12d0be3bc505.glb",cn_m1a2t:"m1a2t-5bcd0bf80194.glb",cn_mbt2000:"mbt2000-372c2fe5c2b1.glb",cn_mbt2000_sm:"mbt2000_sm_ling-ed8e8faa50bf.glb",cn_oplot_t:"oplot_t-b673530ba89c.glb",cn_pgz_625_fb10:"pgz_625_fb10-f163bd14dd57.glb",cn_qn506:"qn506-705c425861c3.glb",cn_t_80ud_478be:"t_80ud_478be-d7ffe8b6f47d.glb",cn_tor_m1:"tor_m1-b5f44c14bedc.glb",cn_vt_4:"vt_4-2979260183b0.glb",cn_vt_4b:"vt_4b-aa6d79071166.glb",cn_vt_5:"vt_5-f8a62da87009.glb",cn_wz_1001:"wz_1001-1ea64e479c04.glb",cn_zbd_04a:"zbd_04a-5c10959bf4af.glb",cn_ztl_11:"ztl_11-42e483cfe167.glb",cn_ztz_96a:"ztz_96a-10cc9c2fb046.glb",cn_ztz_96a_prot:"ztz_96a_prot-645b992e86a7.glb",cn_ztz_96b:"ztz_96b-295ea8b85691.glb",cn_ztz_99:"ztz_99-32c5541185e6.glb",cn_ztz_99_w:"ztz_99_w-385898c5613f.glb",cn_ztz_99a:"ztz_99a-5151660b7405.glb",fr_amx_30_roland:"amx_30_roland-625ec0c3ba63.glb",fr_amx_40:"amx_40-ca9732a0bce9.glb",fr_crotale_ng:"crotale_ng-e8c4cba5d5d0.glb",fr_cv_9035_nl:"cv_9035_nl-3fc9df580565.glb",fr_embt:"embt-70d07584d2c3.glb",fr_jaguar_ebrc:"jaguar_ebrc-190dd33983b2.glb",fr_leclerc_azur:"leclerc_azur-1d58d11ddb52.glb",fr_leclerc_s1:"leclerc_s1-f3367f22d74d.glb",fr_leclerc_s2:"leclerc_s2-b9018880cd10.glb",fr_leclerc_sxxi:"leclerc_sxxi-b40da8ab5f69.glb",fr_leopard_2a4nl:"leopard_2a4_nl-39da140fb2c4.glb",fr_leopard_2a4nl_les:"leopard_2a4_nl-4902fe777de2.glb",fr_leopard_2a5nl:"leopard_2a5_nl-0f70ff225161.glb",fr_leopard_2a6nl:"leopard_2a6nl-c3cc5de3b8db.glb",fr_msc:"msc-7b993eb6f4db.glb",fr_samp_t_fcs:"samp_t_france_fcs-5ee37eb03088.glb",fr_samp_t_launcher:"samp_t_france_launcher-9aac040e3793.glb",fr_vextra_105:"vextra_105-0fa6e57a1e76.glb",germ_9a33bm3:"9a33bm3-6078f0f42dea.glb",germ_9a35_m:"9a35m-9bffb067764c.glb",germ_boxer_3105:"boxer_cockerill_3105-1a268ad636d9.glb",germ_boxer_swatrinf:"boxer_swatrinf-07f4a59a51db.glb",germ_embt:"embt-5839839d08b2.glb",germ_flarakpz_1:"flarakpz_1-b5fe191e8b2c.glb",germ_flarakrad:"flarakrad-a574280b126b.glb",germ_iris_slm_fcs:"iris_slm_fcs-f1a3aa8f5c82.glb",germ_iris_slm_launcher:"iris_slm-5673f894c1db.glb",germ_leopard_2_pt14:"leopard_2_pt14-37328caa7cb0.glb",germ_leopard_2a4:"leopard_2a4-6f39802d80d6.glb",germ_leopard_2a4_pzbtl_123:"leopard_2a4-f846f09c3fc0.glb",germ_leopard_2a4m_can:"leopard_2a4m_can-360bf5b183a3.glb",germ_leopard_2a4m_can_sm:"leopard_2a4m_can_sm_elsa-92cdb231fbae.glb",germ_leopard_2a5:"leopard_2a5-88f475e85210.glb",germ_leopard_2a5_pso:"leopard_2_pso-693127531d67.glb",germ_leopard_2a5_yt_cup_2019:"leopard_2a5-88f475e85210.glb",germ_leopard_2a6:"leopard_2a6-7cf7cba0e6ab.glb",germ_leopard_2a7v:"leopard_2a7v-87231e307008.glb",germ_leopard_2a8:"leopard_2a8-492959c7dfdd.glb",germ_leopard_2av:"leopard_2av-4e331f04e364.glb",germ_leopard_2k:"leopard_2k-57d9beb8a243.glb",germ_leopard_2pl:"leopard_2pl-b1fc9464c00a.glb",germ_radpanzer_90:"radpanzer_90-2f01612bd7d2.glb",germ_schutzenpanzer_puma:"schutzenpanzer_puma-c791ec426c9f.glb",germ_schutzenpanzer_puma_vjtf:"schutzenpanzer_puma_vjtf-1bd4649ee5ac.glb",germ_schutzenpanzer_puma_vjtf_mod:"schutzenpanzer_puma_vjtf_mod-29c2486218d5.glb",germ_thyssen_henschel_tam_2c:"thyssen_henschel_tam_2c-37926895822a.glb",germ_vilkas:"vilkas-d81b9130e971.glb",germ_wiesel_1_tow:"wiesel_1_tow-4f9b8f96d883.glb",il_9a33bm3:"9a33bm3-3447e3fb4f7b.glb",il_eitan:"eitan-dfbae7cb8996.glb",il_hunter_afv:"hunter_afv-a0cbccfbe23a.glb",il_leopard_2a6_hel:"leopard_2a6_hel-951ff751f1fe.glb",il_merkava_mk_3_raam_segol:"merkava_mk_3_raam_segol-0416588506f4.glb",il_merkava_mk_3b:"merkava_mk_3b-0253365c352a.glb",il_merkava_mk_3c:"merkava_mk_3c-33ba49a74399.glb",il_merkava_mk_4_lic:"merkava_mk_4_lic-8b5564a6eee7.glb",il_merkava_mk_4b:"merkava_mk_4_baz-bbf156ea92c6.glb",il_merkava_mk_4m:"merkava_mk_4m-45a580e11af2.glb",il_namer_rcws_30:"namer_rcws_30-8800e35e7707.glb",il_namer_tsrikhon:"namer_tsrikhon-343646100d35.glb",il_sabra_mk1:"sabra_mk1-b4bb4d1a96be.glb",il_spyder_aio:"spyder_aio-ce3720fe2bd7.glb",il_tor_m1:"tor_m1-3a2429a3f7f4.glb",it_9a33bm3:"9a33bm3-84b92c0f07e2.glb",it_9a35_m:"9a35m-8d73a1172459.glb",it_ariete_amv_pt1:"ariete_amv_pt1-14c7bdd6312c.glb",it_c1_ariete:"c1_ariete-5bafd0d6159e.glb",it_c1_ariete_certezza:"ariete_certezza-741e0e798594.glb",it_c1_ariete_preserie:"c1_ariete_preserie-ed46bf64a5ed.glb",it_c1_ariete_pso:"c1_ariete_pso-284095077b58.glb",it_centauro_2:"centauro_2-4cc8846f8de2.glb",it_centauro_mgs_120:"centauro_mgs_120-d64c1c20be5b.glb",it_centauro_rgo_120:"centauro_rgo_120-0ebbc4a6d5b6.glb",it_dardo_vcc:"dardo_vcc-678f5bea2028.glb",it_freccia:"freccia-a379380b47c8.glb",it_freccia_hitfist_ows:"freccia_hitfist_ows-4abadb1df8c7.glb",it_kf_41:"kf41-f7b1a7c28b49.glb",it_leopard_2a4:"leopard_2a4_hungary-3416858ba01e.glb",it_leopard_2a7_hungary:"leopard_2a7hu-1a2ad94807f4.glb",it_otomatic:"otomatic-5da8fc965330.glb",it_samp_t_fcs:"samp_t_fcs-12e01d817f73.glb",it_samp_t_launcher:"samp_t_launcher-365008a188a9.glb",it_vcc_80_hitfist_30:"vcc_80_hitfist_30-cb29da3d0199.glb",jp_harimau:"harimau-ed4889fb16dd.glb",jp_icv_ifv_prototype:"icv_ifv_prototype-51c798f7cb13.glb",jp_icv_prototype:"icv_prototype-5e6dd69807bc.glb",jp_leopard_2ri:"leopard_2ri-58b79433b9da.glb",jp_oplot_t:"oplot_t-98d456c7fa47.glb",jp_tkx_prot:"tkx_prototype-f355d44dc1e8.glb",jp_type_03_chusam_fcs:"type_03_chusam_fcs-8505e9a949bf.glb",jp_type_03_chusam_launcher:"type_03_chusam_launcher-5db0615ee3a0.glb",jp_type_10:"type_10-27bb31457c0f.glb",jp_type_10_prototype:"type_10_prototype-c2753aeb6798.glb",jp_type_16:"type_16-b213df03099e.glb",jp_type_81_tansam:"type_81_tansam-ac93cd057b8b.glb",jp_type_81_tansam_fcs:"type_81_tansam_fcs-af392d488eb3.glb",jp_type_81_tansam_launcher:"type_81_tansam-ac93cd057b8b.glb",jp_type_90:"type_90-b0d960990654.glb",jp_type_90b:"type_90b-641fab356560.glb",jp_type_90b_camo:"type_90b-3bf0eb93808b.glb",jp_type_90b_sm:"type_90b_sm_usagi-31642d39f54f.glb",jp_type_93:"type_93-4398f5d11bb3.glb",sw_asrad_r:"asrad_r-da234b103edd.glb",sw_crotale_ng:"crotale_ng-d93c156aa4ed.glb",sw_cv_90105_tml:"cv_90105_xc8-1953a3331398.glb",sw_cv_90120:"cv_90120-47a55e03098d.glb",sw_cv_90_mk4:"cv_90_mk4-cf6234ae1219.glb",sw_eldenhet_98:"eldenhet_98-7d27a8a723fc.glb",sw_leopard_2a4_fin:"leopard_2a4_fin-6259d3af31c4.glb",sw_leopard_2a6nl:"sw_leopard_2a6nl-f09c874661e6.glb",sw_leopard_2a8no:"leopard_2a8-0917cc000b18.glb",sw_lvkv_90c:"lvkv_90c-c49de049b709.glb",sw_nasams_fcs:"nasams_fcs-b8babe9aa669.glb",sw_nasams_launcher:"nasams_launcher-6d0e060e478a.glb",sw_nomads:"nomads-5ed7c862a194.glb",sw_patria_amv_ctcv_105:"patria_amv_ctcv_105hp-1a362fcd2619.glb",sw_strf_9056:"strf_9056-54c39a4feff1.glb",sw_strf_90c:"strf_90c-19549109b710.glb",sw_strv121b_christian2:"strv_121b_christian_2-106faeb11535.glb",sw_strv_121:"leopard_2a4-8fd2a40e9ee2.glb",sw_strv_122:"strv_122b-74026aac52ea.glb",sw_strv_122b_plss:"strv_122b_plss-d68b0b2598d8.glb",sw_strv_122b_plus:"strv_122b_plus-8a0bcfa53980.glb",sw_t_80u:"t_80u-eb2613ed57de.glb",uk_9a33bm2:"9a33bm3-c94aa4a65b70.glb",uk_9a35_m:"9a35m-7558f79c0170.glb",uk_adats_m113a3:"adats_m113a3-f221cb116894.glb",uk_ajax:"ajax-3f259bce5911.glb",uk_arjun_mk1:"arjun_mk1-4408207e9194.glb",uk_boxer_crv_block2:"boxer_crv_block2-4248ee09b3c1.glb",uk_challenger_1:"challenger_1-27c641dfe8af.glb",uk_challenger_1_mk_3_gulf:"challenger_1_mk3_gulf-4c19761caee5.glb",uk_challenger_2_bn:"challenger_2_bn-498850c27d68.glb",uk_challenger_2_dorchester:"challenger_2_dorchester-23f03439d9af.glb",uk_challenger_2_lep:"challenger_2_lep-74d259bf8b49.glb",uk_challenger_2_megatron:"challenger_2_megatron-d50004978a00.glb",uk_challenger_2_megatron_sm:"challenger_2_megatron_sm_emily-a326af118016.glb",uk_challenger_2_tes:"challenger_2_tes-d4ff5e85f718.glb",uk_challenger_2e:"challenger_2e-4450b5d72fa3.glb",uk_challenger_ii:"challenger_2-b6006697206e.glb",uk_challenger_ii_yt_cup_2019:"challenger_2-b6006697206e.glb",uk_challenger_mk_3:"challenger_mk_3-53a3e5a8951c.glb",uk_desert_warrior:"desert_warrior-3e0a05e6ac9f.glb",uk_m1a1_aim_abrams:"m1a1_aim_abrams-c32b590a7ce9.glb",uk_m1a2_sep3_abrams:"m1a2_sep3-0013c4b146fe.glb",uk_sky_sabre_fcs:"sky_sabre_fcs-3be9316fad7e.glb",uk_sky_sabre_launcher:"sky_sabre_launcher-6325a634134a.glb",uk_stormer_air_defence:"stormer_air_defence-2d1712a5577e.glb",uk_stormer_hvm:"stormer_hvm-5ab6931b40ac.glb",uk_t_90s_bheeshma:"t_90s_bheeshma-6544c2cc3231.glb",uk_ttd:"ttd-63d69d46cf01.glb",uk_vickers_mk7:"vickers_mk_7-49a0f923393f.glb",us_adats_bradley:"adats_bradley-1baaa1425938.glb",us_ags_teledyne:"ags_teledyne-773b006859c9.glb",us_ccvl:"ccvl-0388bf1a93ed.glb",us_hstv_l:"hstv_l-df15e44f0032.glb",us_lav_ad:"lav_ad-62dcb59e8f9e.glb",us_losat_ccv:"losat_ccv-83ad1fefd760.glb",us_m10_booker_late:"m10_booker_late-8f150e12eeca.glb",us_m1128_mgs:"m1128_mgs-62e6b5850f57.glb",us_m1128_wolfpack:"m1128_wolfpack-72ff9919f133.glb",us_m1_abrams:"m1_abrams-acac85fbe3ee.glb",us_m1_abrams_kvt:"m1_abrams_kvt-075ee21ea20c.glb",us_m1_ip_abrams:"m1_ip_abrams-280e98368782.glb",us_m1a1_abrams:"m1a1_abrams-ca982b3b6884.glb",us_m1a1_abrams_yt_cup_2019:"m1a1_abrams-ca982b3b6884.glb",us_m1a1_aim_abrams:"m1a1_aim_abrams-a182729002ec.glb",us_m1a1_hc_abrams:"m1a1_hc_abrams-a6bf360f9ad5.glb",us_m1a1_hc_usmc:"m1a1_hc_usmc-7eca6f9ad853.glb",us_m1a1_hc_usmc_sm:"m1a1_hc_usmc_sm_kate-bb63a1bfed03.glb",us_m1a2_abrams:"m1a2_abrams-e90d8ae60d4b.glb",us_m1a2_sep2_abrams:"m1a2_sep2-6e5ea242fddc.glb",us_m1a2_sep2_abrams_trophy:"m1a2_sep2_trophy-3afece6e47de.glb",us_m1a2_sep3_abrams:"m1a2_sep3-af1af0701734.glb",us_m1a2_sep_abrams:"m1a2_sep-610f63ceacba.glb",us_m3a3_bradley:"m3a3_bradley-138ab61b6013.glb",us_m60_120s:"m60_120s-62f8d2e22722.glb",us_m60a3_slep:"m60a3_slep-9a9aa0f4a1ce.glb",us_merkava_mk_3d:"merkava_mk_3d-6b4e7a942004.glb",us_nasams_fcs:"sl_amraam_fcs-73863a04fd15.glb",us_nasams_launcher:"nasams_launcher-52eadd982af9.glb",us_rdf_lt:"rdf_lt-4eeb11405f51.glb",us_sl_amraam_fcs:"sl_amraam_fcs-73863a04fd15.glb",us_sl_amraam_launcher:"sl_amraam_launcher-ae3371dd0a52.glb",us_xm_975_roland:"xm_975_roland-186ec440c3c3.glb",ussr_2s25m:"2s25m-f14a04099b20.glb",ussr_2s38:"2s38-79773f384d91.glb",ussr_9a33bm3:"9a33bm3-131c58b66a3c.glb",ussr_9a35_m2:"9a35m2-732146b317f9.glb",ussr_bmp_2m:"bmp_2m-70a5b481f036.glb",ussr_bmpt:"bmpt_terminator-94e48816b0a9.glb",ussr_bmpt_72:"bmpt_72-d2ad26f11e77.glb",ussr_btr_90_2004:"btr_90_2004-7f4214bcb0f2.glb",ussr_buk_m3_fcs:"9s18_m3-5a23898a6a85.glb",ussr_buk_m3_launcher:"9a317m-db9b05620558.glb",ussr_object_292:"object_292-3dd4921eeef0.glb",ussr_pantsyr_s1:"pantsyr_s1-ae83e9301c2b.glb",ussr_pantsyr_sm_sv:"pantsyr_sm_sv-93a05623daa0.glb",ussr_t_64_b_1984:"t_64_bv_1987-4805544d88c8.glb",ussr_t_72av_turms:"t_72av_turms-685e4759bb7e.glb",ussr_t_72b:"t_72b-2e073f0e301e.glb",ussr_t_72b3_2011:"t_72b3_2011-05b52b4385ec.glb",ussr_t_72b3_arena:"t_72b3_arena-3a05951db51b.glb",ussr_t_72b3_arena_m:"t_72b3_arena_m-4e88f3eef211.glb",ussr_t_72b_1989:"t_72b_1989-a5ac704bfbd2.glb",ussr_t_72m2_moderna:"t_72m2_moderna-6a68c2bf2ddf.glb",ussr_t_80b:"t_80b-98cd3a3d4d3e.glb",ussr_t_80bvm:"t_80bvm-0b99354da0a5.glb",ussr_t_80u:"t_80u-86231b424a27.glb",ussr_t_80u_yt_cup_2019:"t_80u-86231b424a27.glb",ussr_t_80ud:"t_80ud-7cfbf28301c7.glb",ussr_t_80ue1:"t_80ue1-e3b8be72ea8c.glb",ussr_t_80ue1_sm:"t_80ue1_sm_maria-c37642721498.glb",ussr_t_80uk:"t_80uk-c8cbb9211159.glb",ussr_t_80um2:"t_80um2-27e802f49d2a.glb",ussr_t_90a:"t_90a-325eab48f5a5.glb",ussr_t_90m_2020:"t_90m-5c4b23bf92fb.glb",ussr_t_90m_arena_m:"t_90m_arena_m-11a0f2d06b85.glb",ussr_tor_m1:"tor_m1-b5f44c14bedc.glb",ussr_zprk_2s6:"2s6-3640e11919d6.glb"};function lu(i,e){if(e===Oh)return console.warn("THREE.BufferGeometryUtils.toTrianglesDrawMode(): Geometry already defined as triangles."),i;if(e===Lr||e===Wa){let t=i.getIndex();if(t===null){let r=[],a=i.getAttribute("position");if(a!==void 0){for(let o=0;o<a.count;o++)r.push(o);i.setIndex(r),t=i.getIndex()}else return console.error("THREE.BufferGeometryUtils.toTrianglesDrawMode(): Undefined position attribute. Processing not possible."),i}let n=t.count-2,s=[];if(e===Lr)for(let r=1;r<=n;r++)s.push(t.getX(0)),s.push(t.getX(r)),s.push(t.getX(r+1));else for(let r=0;r<n;r++)r%2===0?(s.push(t.getX(r)),s.push(t.getX(r+1)),s.push(t.getX(r+2))):(s.push(t.getX(r+2)),s.push(t.getX(r+1)),s.push(t.getX(r)));return s.length/3!==n&&console.error("THREE.BufferGeometryUtils.toTrianglesDrawMode(): Unable to generate correct amount of triangles."),i.setIndex(s),i.clearGroups(),i}else return console.error("THREE.BufferGeometryUtils.toTrianglesDrawMode(): Unknown draw mode:",e),i}function pp(i){let e=new Map,t=new Map,n=i.clone();return mp(i,n,function(s,r){e.set(r,s),t.set(s,r)}),n.traverse(function(s){if(!s.isSkinnedMesh)return;let r=s,a=e.get(s),o=a.skeleton.bones;r.skeleton=a.skeleton.clone(),r.bindMatrix.copy(a.bindMatrix),r.skeleton.bones=o.map(function(l){return t.get(l)}),r.bind(r.skeleton,r.bindMatrix)}),n}function mp(i,e,t){t(i,e);for(let n=0;n<i.children.length;n++)mp(i.children[n],e.children[n],t)}var ul=class extends vi{constructor(e){super(e),this.dracoLoader=null,this.ktx2Loader=null,this.meshoptDecoder=null,this.pluginCallbacks=[],this.register(function(t){return new gu(t)}),this.register(function(t){return new _u(t)}),this.register(function(t){return new Eu(t)}),this.register(function(t){return new Au(t)}),this.register(function(t){return new Ru(t)}),this.register(function(t){return new xu(t)}),this.register(function(t){return new vu(t)}),this.register(function(t){return new yu(t)}),this.register(function(t){return new Mu(t)}),this.register(function(t){return new mu(t)}),this.register(function(t){return new Su(t)}),this.register(function(t){return new bu(t)}),this.register(function(t){return new Tu(t)}),this.register(function(t){return new wu(t)}),this.register(function(t){return new fu(t)}),this.register(function(t){return new dl(t,yt.EXT_MESHOPT_COMPRESSION)}),this.register(function(t){return new dl(t,yt.KHR_MESHOPT_COMPRESSION)}),this.register(function(t){return new Cu(t)})}load(e,t,n,s){let r=this,a;if(this.resourcePath!=="")a=this.resourcePath;else if(this.path!==""){let c=Wi.extractUrlBase(e);a=Wi.resolveURL(c,this.path)}else a=Wi.extractUrlBase(e);this.manager.itemStart(e);let o=function(c){s?s(c):console.error(c),r.manager.itemError(e),r.manager.itemEnd(e)},l=new Tr(this.manager);l.setPath(this.path),l.setResponseType("arraybuffer"),l.setRequestHeader(this.requestHeader),l.setWithCredentials(this.withCredentials),l.load(e,function(c){try{r.parse(c,a,function(h){t(h),r.manager.itemEnd(e)},o)}catch(h){o(h)}},n,o)}setDRACOLoader(e){return this.dracoLoader=e,this}setKTX2Loader(e){return this.ktx2Loader=e,this}setMeshoptDecoder(e){return this.meshoptDecoder=e,this}register(e){return this.pluginCallbacks.indexOf(e)===-1&&this.pluginCallbacks.push(e),this}unregister(e){return this.pluginCallbacks.indexOf(e)!==-1&&this.pluginCallbacks.splice(this.pluginCallbacks.indexOf(e),1),this}parse(e,t,n,s){let r,a={},o={},l=new TextDecoder;if(typeof e=="string")r=JSON.parse(e);else if(e instanceof ArrayBuffer)if(l.decode(new Uint8Array(e,0,4))===vp){try{a[yt.KHR_BINARY_GLTF]=new Pu(e)}catch(u){s&&s(u);return}r=JSON.parse(a[yt.KHR_BINARY_GLTF].content)}else r=JSON.parse(l.decode(e));else r=e;if(r.asset===void 0||r.asset.version[0]<2){s&&s(new Error("THREE.GLTFLoader: Unsupported asset. glTF versions >=2.0 are supported."));return}let c=new Ou(r,{path:t||this.resourcePath||"",crossOrigin:this.crossOrigin,requestHeader:this.requestHeader,manager:this.manager,ktx2Loader:this.ktx2Loader,meshoptDecoder:this.meshoptDecoder});c.fileLoader.setRequestHeader(this.requestHeader);for(let h=0;h<this.pluginCallbacks.length;h++){let u=this.pluginCallbacks[h](c);u.name||console.error("THREE.GLTFLoader: Invalid plugin found: missing name"),o[u.name]=u,a[u.name]=!0}if(r.extensionsUsed)for(let h=0;h<r.extensionsUsed.length;++h){let u=r.extensionsUsed[h],d=r.extensionsRequired||[];switch(u){case yt.KHR_MATERIALS_UNLIT:a[u]=new pu;break;case yt.KHR_DRACO_MESH_COMPRESSION:a[u]=new Iu(r,this.dracoLoader);break;case yt.KHR_TEXTURE_TRANSFORM:a[u]=new Du;break;case yt.KHR_MESH_QUANTIZATION:a[u]=new Lu;break;default:d.indexOf(u)>=0&&o[u]===void 0&&console.warn('THREE.GLTFLoader: Unknown extension "'+u+'".')}}c.setExtensions(a),c.setPlugins(o),c.parse(n,s)}parseAsync(e,t){let n=this;return new Promise(function(s,r){n.parse(e,t,s,r)})}};function Pv(){let i={};return{get:function(e){return i[e]},add:function(e,t){i[e]=t},remove:function(e){delete i[e]},removeAll:function(){i={}}}}function Zt(i,e,t){let n=i.json.materials[e];return n.extensions&&n.extensions[t]?n.extensions[t]:null}var yt={KHR_BINARY_GLTF:"KHR_binary_glTF",KHR_DRACO_MESH_COMPRESSION:"KHR_draco_mesh_compression",KHR_LIGHTS_PUNCTUAL:"KHR_lights_punctual",KHR_MATERIALS_CLEARCOAT:"KHR_materials_clearcoat",KHR_MATERIALS_DISPERSION:"KHR_materials_dispersion",KHR_MATERIALS_IOR:"KHR_materials_ior",KHR_MATERIALS_SHEEN:"KHR_materials_sheen",KHR_MATERIALS_SPECULAR:"KHR_materials_specular",KHR_MATERIALS_TRANSMISSION:"KHR_materials_transmission",KHR_MATERIALS_IRIDESCENCE:"KHR_materials_iridescence",KHR_MATERIALS_ANISOTROPY:"KHR_materials_anisotropy",KHR_MATERIALS_UNLIT:"KHR_materials_unlit",KHR_MATERIALS_VOLUME:"KHR_materials_volume",KHR_TEXTURE_BASISU:"KHR_texture_basisu",KHR_TEXTURE_TRANSFORM:"KHR_texture_transform",KHR_MESH_QUANTIZATION:"KHR_mesh_quantization",KHR_MATERIALS_EMISSIVE_STRENGTH:"KHR_materials_emissive_strength",EXT_MATERIALS_BUMP:"EXT_materials_bump",EXT_TEXTURE_WEBP:"EXT_texture_webp",EXT_TEXTURE_AVIF:"EXT_texture_avif",EXT_MESHOPT_COMPRESSION:"EXT_meshopt_compression",KHR_MESHOPT_COMPRESSION:"KHR_meshopt_compression",EXT_MESH_GPU_INSTANCING:"EXT_mesh_gpu_instancing"},fu=class{constructor(e){this.parser=e,this.name=yt.KHR_LIGHTS_PUNCTUAL,this.cache={refs:{},uses:{}}}_markDefs(){let e=this.parser,t=this.parser.json.nodes||[];for(let n=0,s=t.length;n<s;n++){let r=t[n];r.extensions&&r.extensions[this.name]&&r.extensions[this.name].light!==void 0&&e._addNodeRef(this.cache,r.extensions[this.name].light)}}_loadLight(e){let t=this.parser,n="light:"+e,s=t.cache.get(n);if(s)return s;let r=t.json,l=((r.extensions&&r.extensions[this.name]||{}).lights||[])[e],c,h=new rt(16777215);l.color!==void 0&&h.setRGB(l.color[0],l.color[1],l.color[2],Rn);let u=l.range!==void 0?l.range:0;switch(l.type){case"directional":c=new Ls(h),c.target.position.set(0,0,-1),c.add(c.target);break;case"point":c=new Ds(h),c.distance=u;break;case"spot":c=new Da(h),c.distance=u,l.spot=l.spot||{},l.spot.innerConeAngle=l.spot.innerConeAngle!==void 0?l.spot.innerConeAngle:0,l.spot.outerConeAngle=l.spot.outerConeAngle!==void 0?l.spot.outerConeAngle:Math.PI/4,c.angle=l.spot.outerConeAngle,c.penumbra=1-l.spot.innerConeAngle/l.spot.outerConeAngle,c.target.position.set(0,0,-1),c.add(c.target);break;default:throw new Error("THREE.GLTFLoader: Unexpected light type: "+l.type)}return c.position.set(0,0,0),Ti(c,l),l.intensity!==void 0&&(c.intensity=l.intensity),c.name=t.createUniqueName(l.name||"light_"+e),s=Promise.resolve(c),t.cache.add(n,s),s}getDependency(e,t){if(e==="light")return this._loadLight(t)}createNodeAttachment(e){let t=this,n=this.parser,r=n.json.nodes[e],o=(r.extensions&&r.extensions[this.name]||{}).light;return o===void 0?null:this._loadLight(o).then(function(l){return n._getNodeRef(t.cache,o,l)})}},pu=class{constructor(){this.name=yt.KHR_MATERIALS_UNLIT}getMaterialType(){return Jt}extendParams(e,t,n){let s=[];e.color=new rt(1,1,1),e.opacity=1;let r=t.pbrMetallicRoughness;if(r){if(Array.isArray(r.baseColorFactor)){let a=r.baseColorFactor;e.color.setRGB(a[0],a[1],a[2],Rn),e.opacity=a[3]}r.baseColorTexture!==void 0&&s.push(n.assignTexture(e,"map",r.baseColorTexture,Kt))}return Promise.all(s)}},mu=class{constructor(e){this.parser=e,this.name=yt.KHR_MATERIALS_EMISSIVE_STRENGTH}extendMaterialParams(e,t){let n=Zt(this.parser,e,this.name);return n===null||n.emissiveStrength!==void 0&&(t.emissiveIntensity=n.emissiveStrength),Promise.resolve()}},gu=class{constructor(e){this.parser=e,this.name=yt.KHR_MATERIALS_CLEARCOAT}getMaterialType(e){return Zt(this.parser,e,this.name)!==null?Ln:null}extendMaterialParams(e,t){let n=Zt(this.parser,e,this.name);if(n===null)return Promise.resolve();let s=[];if(n.clearcoatFactor!==void 0&&(t.clearcoat=n.clearcoatFactor),n.clearcoatTexture!==void 0&&s.push(this.parser.assignTexture(t,"clearcoatMap",n.clearcoatTexture)),n.clearcoatRoughnessFactor!==void 0&&(t.clearcoatRoughness=n.clearcoatRoughnessFactor),n.clearcoatRoughnessTexture!==void 0&&s.push(this.parser.assignTexture(t,"clearcoatRoughnessMap",n.clearcoatRoughnessTexture)),n.clearcoatNormalTexture!==void 0&&(s.push(this.parser.assignTexture(t,"clearcoatNormalMap",n.clearcoatNormalTexture)),n.clearcoatNormalTexture.scale!==void 0)){let r=n.clearcoatNormalTexture.scale;t.clearcoatNormalScale=new Ee(r,r)}return Promise.all(s)}},_u=class{constructor(e){this.parser=e,this.name=yt.KHR_MATERIALS_DISPERSION}getMaterialType(e){return Zt(this.parser,e,this.name)!==null?Ln:null}extendMaterialParams(e,t){let n=Zt(this.parser,e,this.name);return n===null||(t.dispersion=n.dispersion!==void 0?n.dispersion:0),Promise.resolve()}},bu=class{constructor(e){this.parser=e,this.name=yt.KHR_MATERIALS_IRIDESCENCE}getMaterialType(e){return Zt(this.parser,e,this.name)!==null?Ln:null}extendMaterialParams(e,t){let n=Zt(this.parser,e,this.name);if(n===null)return Promise.resolve();let s=[];return n.iridescenceFactor!==void 0&&(t.iridescence=n.iridescenceFactor),n.iridescenceTexture!==void 0&&s.push(this.parser.assignTexture(t,"iridescenceMap",n.iridescenceTexture)),n.iridescenceIor!==void 0&&(t.iridescenceIOR=n.iridescenceIor),t.iridescenceThicknessRange===void 0&&(t.iridescenceThicknessRange=[100,400]),n.iridescenceThicknessMinimum!==void 0&&(t.iridescenceThicknessRange[0]=n.iridescenceThicknessMinimum),n.iridescenceThicknessMaximum!==void 0&&(t.iridescenceThicknessRange[1]=n.iridescenceThicknessMaximum),n.iridescenceThicknessTexture!==void 0&&s.push(this.parser.assignTexture(t,"iridescenceThicknessMap",n.iridescenceThicknessTexture)),Promise.all(s)}},xu=class{constructor(e){this.parser=e,this.name=yt.KHR_MATERIALS_SHEEN}getMaterialType(e){return Zt(this.parser,e,this.name)!==null?Ln:null}extendMaterialParams(e,t){let n=Zt(this.parser,e,this.name);if(n===null)return Promise.resolve();let s=[];if(t.sheenColor=new rt(0,0,0),t.sheenRoughness=0,t.sheen=1,n.sheenColorFactor!==void 0){let r=n.sheenColorFactor;t.sheenColor.setRGB(r[0],r[1],r[2],Rn)}return n.sheenRoughnessFactor!==void 0&&(t.sheenRoughness=n.sheenRoughnessFactor),n.sheenColorTexture!==void 0&&s.push(this.parser.assignTexture(t,"sheenColorMap",n.sheenColorTexture,Kt)),n.sheenRoughnessTexture!==void 0&&s.push(this.parser.assignTexture(t,"sheenRoughnessMap",n.sheenRoughnessTexture)),Promise.all(s)}},vu=class{constructor(e){this.parser=e,this.name=yt.KHR_MATERIALS_TRANSMISSION}getMaterialType(e){return Zt(this.parser,e,this.name)!==null?Ln:null}extendMaterialParams(e,t){let n=Zt(this.parser,e,this.name);if(n===null)return Promise.resolve();let s=[];return n.transmissionFactor!==void 0&&(t.transmission=n.transmissionFactor),n.transmissionTexture!==void 0&&s.push(this.parser.assignTexture(t,"transmissionMap",n.transmissionTexture)),Promise.all(s)}},yu=class{constructor(e){this.parser=e,this.name=yt.KHR_MATERIALS_VOLUME}getMaterialType(e){return Zt(this.parser,e,this.name)!==null?Ln:null}extendMaterialParams(e,t){let n=Zt(this.parser,e,this.name);if(n===null)return Promise.resolve();let s=[];t.thickness=n.thicknessFactor!==void 0?n.thicknessFactor:0,n.thicknessTexture!==void 0&&s.push(this.parser.assignTexture(t,"thicknessMap",n.thicknessTexture)),t.attenuationDistance=n.attenuationDistance||1/0;let r=n.attenuationColor||[1,1,1];return t.attenuationColor=new rt().setRGB(r[0],r[1],r[2],Rn),Promise.all(s)}},Mu=class{constructor(e){this.parser=e,this.name=yt.KHR_MATERIALS_IOR}getMaterialType(e){return Zt(this.parser,e,this.name)!==null?Ln:null}extendMaterialParams(e,t){let n=Zt(this.parser,e,this.name);return n===null||(t.ior=n.ior!==void 0?n.ior:1.5,t.ior===0&&(t.ior=1e3)),Promise.resolve()}},Su=class{constructor(e){this.parser=e,this.name=yt.KHR_MATERIALS_SPECULAR}getMaterialType(e){return Zt(this.parser,e,this.name)!==null?Ln:null}extendMaterialParams(e,t){let n=Zt(this.parser,e,this.name);if(n===null)return Promise.resolve();let s=[];t.specularIntensity=n.specularFactor!==void 0?n.specularFactor:1,n.specularTexture!==void 0&&s.push(this.parser.assignTexture(t,"specularIntensityMap",n.specularTexture));let r=n.specularColorFactor||[1,1,1];return t.specularColor=new rt().setRGB(r[0],r[1],r[2],Rn),n.specularColorTexture!==void 0&&s.push(this.parser.assignTexture(t,"specularColorMap",n.specularColorTexture,Kt)),Promise.all(s)}},wu=class{constructor(e){this.parser=e,this.name=yt.EXT_MATERIALS_BUMP}getMaterialType(e){return Zt(this.parser,e,this.name)!==null?Ln:null}extendMaterialParams(e,t){let n=Zt(this.parser,e,this.name);if(n===null)return Promise.resolve();let s=[];return t.bumpScale=n.bumpFactor!==void 0?n.bumpFactor:1,n.bumpTexture!==void 0&&s.push(this.parser.assignTexture(t,"bumpMap",n.bumpTexture)),Promise.all(s)}},Tu=class{constructor(e){this.parser=e,this.name=yt.KHR_MATERIALS_ANISOTROPY}getMaterialType(e){return Zt(this.parser,e,this.name)!==null?Ln:null}extendMaterialParams(e,t){let n=Zt(this.parser,e,this.name);if(n===null)return Promise.resolve();let s=[];return n.anisotropyStrength!==void 0&&(t.anisotropy=n.anisotropyStrength),n.anisotropyRotation!==void 0&&(t.anisotropyRotation=n.anisotropyRotation),n.anisotropyTexture!==void 0&&s.push(this.parser.assignTexture(t,"anisotropyMap",n.anisotropyTexture)),Promise.all(s)}},Eu=class{constructor(e){this.parser=e,this.name=yt.KHR_TEXTURE_BASISU}loadTexture(e){let t=this.parser,n=t.json,s=n.textures[e];if(!s.extensions||!s.extensions[this.name])return null;let r=s.extensions[this.name],a=t.options.ktx2Loader;if(!a){if(n.extensionsRequired&&n.extensionsRequired.indexOf(this.name)>=0)throw new Error("THREE.GLTFLoader: setKTX2Loader must be called before loading KTX2 textures");return null}return t.loadTextureImage(e,r.source,a)}},Au=class{constructor(e){this.parser=e,this.name=yt.EXT_TEXTURE_WEBP}loadTexture(e){let t=this.name,n=this.parser,s=n.json,r=s.textures[e];if(!r.extensions||!r.extensions[t])return null;let a=r.extensions[t],o=s.images[a.source],l=n.textureLoader;if(o.uri){let c=n.options.manager.getHandler(o.uri);c!==null&&(l=c)}return n.loadTextureImage(e,a.source,l)}},Ru=class{constructor(e){this.parser=e,this.name=yt.EXT_TEXTURE_AVIF}loadTexture(e){let t=this.name,n=this.parser,s=n.json,r=s.textures[e];if(!r.extensions||!r.extensions[t])return null;let a=r.extensions[t],o=s.images[a.source],l=n.textureLoader;if(o.uri){let c=n.options.manager.getHandler(o.uri);c!==null&&(l=c)}return n.loadTextureImage(e,a.source,l)}},dl=class{constructor(e,t){this.name=t,this.parser=e}loadBufferView(e){let t=this.parser.json,n=t.bufferViews[e];if(n.extensions&&n.extensions[this.name]){let s=n.extensions[this.name],r=this.parser.getDependency("buffer",s.buffer),a=this.parser.options.meshoptDecoder;if(!a||!a.supported){if(t.extensionsRequired&&t.extensionsRequired.indexOf(this.name)>=0)throw new Error("THREE.GLTFLoader: setMeshoptDecoder must be called before loading compressed files");return null}return r.then(function(o){let l=s.byteOffset||0,c=s.byteLength||0,h=s.count,u=s.byteStride,d=new Uint8Array(o,l,c);return a.decodeGltfBufferAsync?a.decodeGltfBufferAsync(h,u,d,s.mode,s.filter).then(function(f){return f.buffer}):a.ready.then(function(){let f=new ArrayBuffer(h*u);return a.decodeGltfBuffer(new Uint8Array(f),h,u,d,s.mode,s.filter),f})})}else return null}},Cu=class{constructor(e){this.name=yt.EXT_MESH_GPU_INSTANCING,this.parser=e}createNodeMesh(e){let t=this.parser.json,n=t.nodes[e];if(!n.extensions||!n.extensions[this.name]||n.mesh===void 0)return null;let s=t.meshes[n.mesh];for(let c of s.primitives)if(c.mode!==Zn.TRIANGLES&&c.mode!==Zn.TRIANGLE_STRIP&&c.mode!==Zn.TRIANGLE_FAN&&c.mode!==void 0)return null;let a=n.extensions[this.name].attributes,o=[],l={};for(let c in a)o.push(this.parser.getDependency("accessor",a[c]).then(h=>(l[c]=h,l[c])));return o.length<1?null:(o.push(this.parser.createNodeMesh(e)),Promise.all(o).then(c=>{let h=c.pop(),u=h.isGroup?h.children:[h],d=c[0].count,f=[];for(let m of u){let b=new gt,g=new z,p=new ln,v=new z(1,1,1),S=new Es(m.geometry,m.material,d);for(let M=0;M<d;M++)l.TRANSLATION&&g.fromBufferAttribute(l.TRANSLATION,M),l.ROTATION&&p.fromBufferAttribute(l.ROTATION,M),l.SCALE&&v.fromBufferAttribute(l.SCALE,M),S.setMatrixAt(M,b.compose(g,p,v));let x=null;for(let M in l)if(M==="_COLOR_0"){let w=l[M];S.instanceColor=new Oi(w.array,w.itemSize,w.normalized)}else if(M!=="TRANSLATION"&&M!=="ROTATION"&&M!=="SCALE"){if(x===null){let R=S.geometry;x=new Vt,x.name=R.name;for(let y in R.attributes)x.setAttribute(y,R.attributes[y]);for(let y in R.morphAttributes)x.morphAttributes[y]=R.morphAttributes[y];R.index!==null&&x.setIndex(R.index),x.morphTargetsRelative=R.morphTargetsRelative;for(let y of R.groups)x.addGroup(y.start,y.count,y.materialIndex);R.boundingBox!==null&&(x.boundingBox=R.boundingBox.clone()),R.boundingSphere!==null&&(x.boundingSphere=R.boundingSphere.clone()),x.drawRange.start=R.drawRange.start,x.drawRange.count=R.drawRange.count,x.userData=Object.assign({},R.userData),S.geometry=x}let w=l[M];x.setAttribute(M,new Oi(w.array,w.itemSize,w.normalized))}zt.prototype.copy.call(S,m),this.parser.assignFinalMaterial(S),f.push(S)}return h.isGroup?(h.clear(),h.add(...f),h):f[0]}))}},vp="glTF",Ya=12,gp={JSON:1313821514,BIN:5130562},Pu=class{constructor(e){this.name=yt.KHR_BINARY_GLTF,this.content=null,this.body=null;let t=new DataView(e,0,Ya),n=new TextDecoder;if(this.header={magic:n.decode(new Uint8Array(e.slice(0,4))),version:t.getUint32(4,!0),length:t.getUint32(8,!0)},this.header.magic!==vp)throw new Error("THREE.GLTFLoader: Unsupported glTF-Binary header.");if(this.header.version<2)throw new Error("THREE.GLTFLoader: Legacy binary file detected.");let s=this.header.length-Ya,r=new DataView(e,Ya),a=0;for(;a<s;){let o=r.getUint32(a,!0);a+=4;let l=r.getUint32(a,!0);if(a+=4,l===gp.JSON){let c=new Uint8Array(e,Ya+a,o);this.content=n.decode(c)}else if(l===gp.BIN){let c=Ya+a;this.body=e.slice(c,c+o)}a+=o}if(this.content===null)throw new Error("THREE.GLTFLoader: JSON content not found.")}},Iu=class{constructor(e,t){if(!t)throw new Error("THREE.GLTFLoader: No DRACOLoader instance provided.");this.name=yt.KHR_DRACO_MESH_COMPRESSION,this.json=e,this.dracoLoader=t,this.dracoLoader.preload()}decodePrimitive(e,t){let n=this.json,s=this.dracoLoader,r=e.extensions[this.name].bufferView,a=e.extensions[this.name].attributes,o={},l={},c={};for(let h in a){let u=Fu[h]||h.toLowerCase();o[u]=a[h]}for(let h in e.attributes){let u=Fu[h]||h.toLowerCase();if(a[h]!==void 0){let d=n.accessors[e.attributes[h]],f=zr[d.componentType];c[u]=f.name,l[u]=d.normalized===!0}}return t.getDependency("bufferView",r).then(function(h){return new Promise(function(u,d){s.decodeDracoFile(h,function(f){for(let m in f.attributes){let b=f.attributes[m],g=l[m];g!==void 0&&(b.normalized=g)}u(f)},o,c,Rn,d)})})}},Du=class{constructor(){this.name=yt.KHR_TEXTURE_TRANSFORM}extendTexture(e,t){if((t.texCoord===void 0||t.texCoord===e.channel)&&t.offset===void 0&&t.rotation===void 0&&t.scale===void 0)return e;if(e=e.clone(),t.texCoord!==void 0&&(e.channel=t.texCoord),t.offset!==void 0&&e.offset.fromArray(t.offset),t.rotation!==void 0&&(e.rotation=t.rotation),t.scale!==void 0&&e.repeat.fromArray(t.scale),t.rotation!==void 0){let n=Math.cos(e.rotation),s=Math.sin(e.rotation);e.matrix.set(e.repeat.x*n,e.repeat.y*s,e.offset.x,-e.repeat.x*s,e.repeat.y*n,e.offset.y,0,0,1),e.matrixAutoUpdate=!1}return e.needsUpdate=!0,e}},Lu=class{constructor(){this.name=yt.KHR_MESH_QUANTIZATION}},fl=class extends xi{constructor(e,t,n,s){super(e,t,n,s)}copySampleValue_(e){let t=this.resultBuffer,n=this.sampleValues,s=this.valueSize,r=e*s*3+s;for(let a=0;a!==s;a++)t[a]=n[r+a];return t}interpolate_(e,t,n,s){let r=this.resultBuffer,a=this.sampleValues,o=this.valueSize,l=o*2,c=o*3,h=s-t,u=(n-t)/h,d=u*u,f=d*u,m=e*c,b=m-c,g=-2*f+3*d,p=f-d,v=1-g,S=p-d+u;for(let x=0;x!==o;x++){let M=a[b+x+o],w=a[b+x+l]*h,R=a[m+x+o],y=a[m+x]*h;r[x]=v*M+S*w+g*R+p*y}return r}},Iv=new ln,Nu=class extends fl{interpolate_(e,t,n,s){let r=super.interpolate_(e,t,n,s);return Iv.fromArray(r).normalize().toArray(r),r}},Zn={FLOAT:5126,FLOAT_MAT3:35675,FLOAT_MAT4:35676,FLOAT_VEC2:35664,FLOAT_VEC3:35665,FLOAT_VEC4:35666,LINEAR:9729,REPEAT:10497,SAMPLER_2D:35678,POINTS:0,LINES:1,LINE_LOOP:2,LINE_STRIP:3,TRIANGLES:4,TRIANGLE_STRIP:5,TRIANGLE_FAN:6,UNSIGNED_BYTE:5121,UNSIGNED_SHORT:5123},zr={5120:Int8Array,5121:Uint8Array,5122:Int16Array,5123:Uint16Array,5125:Uint32Array,5126:Float32Array},_p={9728:Yt,9729:qt,9984:gc,9985:Pr,9986:Os,9987:ai},bp={33071:Kn,33648:cr,10497:mi},hu={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT2:4,MAT3:9,MAT4:16},Fu={POSITION:"position",NORMAL:"normal",TANGENT:"tangent",TEXCOORD_0:"uv",TEXCOORD_1:"uv1",TEXCOORD_2:"uv2",TEXCOORD_3:"uv3",COLOR_0:"color",WEIGHTS_0:"skinWeight",JOINTS_0:"skinIndex"},fs={scale:"scale",translation:"position",rotation:"quaternion",weights:"morphTargetInfluences"},Dv={CUBICSPLINE:void 0,LINEAR:Ss,STEP:Ms},uu={OPAQUE:"OPAQUE",MASK:"MASK",BLEND:"BLEND"};function Lv(i){return i.DefaultMaterial===void 0&&(i.DefaultMaterial=new an({color:16777215,emissive:0,metalness:1,roughness:1,transparent:!1,depthTest:!0,side:yi})),i.DefaultMaterial}function Gs(i,e,t){for(let n in t.extensions)i[n]===void 0&&(e.userData.gltfExtensions=e.userData.gltfExtensions||{},e.userData.gltfExtensions[n]=t.extensions[n])}function Ti(i,e){e.extras!==void 0&&(typeof e.extras=="object"?Object.assign(i.userData,e.extras):console.warn("THREE.GLTFLoader: Ignoring primitive type .extras, "+e.extras))}function Nv(i,e,t){let n=!1,s=!1,r=!1;for(let c=0,h=e.length;c<h;c++){let u=e[c];if(u.POSITION!==void 0&&(n=!0),u.NORMAL!==void 0&&(s=!0),u.COLOR_0!==void 0&&(r=!0),n&&s&&r)break}if(!n&&!s&&!r)return Promise.resolve(i);let a=[],o=[],l=[];for(let c=0,h=e.length;c<h;c++){let u=e[c];if(n){let d=u.POSITION!==void 0?t.getDependency("accessor",u.POSITION):i.attributes.position;a.push(d)}if(s){let d=u.NORMAL!==void 0?t.getDependency("accessor",u.NORMAL):i.attributes.normal;o.push(d)}if(r){let d=u.COLOR_0!==void 0?t.getDependency("accessor",u.COLOR_0):i.attributes.color;l.push(d)}}return Promise.all([Promise.all(a),Promise.all(o),Promise.all(l)]).then(function(c){let h=c[0],u=c[1],d=c[2];return n&&(i.morphAttributes.position=h),s&&(i.morphAttributes.normal=u),r&&(i.morphAttributes.color=d),i.morphTargetsRelative=!0,i})}function Fv(i,e){if(i.updateMorphTargets(),e.weights!==void 0)for(let t=0,n=e.weights.length;t<n;t++)i.morphTargetInfluences[t]=e.weights[t];if(e.extras&&Array.isArray(e.extras.targetNames)){let t=e.extras.targetNames;if(i.morphTargetInfluences.length===t.length){i.morphTargetDictionary={};for(let n=0,s=t.length;n<s;n++)i.morphTargetDictionary[t[n]]=n}else console.warn("THREE.GLTFLoader: Invalid extras.targetNames length. Ignoring names.")}}function Uv(i){let e,t=i.extensions&&i.extensions[yt.KHR_DRACO_MESH_COMPRESSION];if(t?e="draco:"+t.bufferView+":"+t.indices+":"+du(t.attributes):e=i.indices+":"+du(i.attributes)+":"+i.mode,i.targets!==void 0)for(let n=0,s=i.targets.length;n<s;n++)e+=":"+du(i.targets[n]);return e}function du(i){let e="",t=Object.keys(i).sort();for(let n=0,s=t.length;n<s;n++)e+=t[n]+":"+i[t[n]]+";";return e}function Uu(i){switch(i){case Int8Array:return 1/127;case Uint8Array:return 1/255;case Int16Array:return 1/32767;case Uint16Array:return 1/65535;default:throw new Error("THREE.GLTFLoader: Unsupported normalized accessor component type.")}}function Ov(i){return i.search(/\.jpe?g($|\?)/i)>0||i.search(/^data\:image\/jpeg/)===0?"image/jpeg":i.search(/\.webp($|\?)/i)>0||i.search(/^data\:image\/webp/)===0?"image/webp":i.search(/\.ktx2($|\?)/i)>0||i.search(/^data\:image\/ktx2/)===0?"image/ktx2":"image/png"}var kv=new gt,Ou=class{constructor(e={},t={}){this.json=e,this.extensions={},this.plugins={},this.options=t,this.cache=new Pv,this.associations=new Map,this.primitiveCache={},this.nodeCache={},this.meshCache={refs:{},uses:{}},this.cameraCache={refs:{},uses:{}},this.lightCache={refs:{},uses:{}},this.sourceCache={},this.textureCache={},this.nodeNamesUsed={};let n=!1,s=-1,r=!1,a=-1;if(typeof navigator<"u"&&typeof navigator.userAgent<"u"){let o=navigator.userAgent;n=/^((?!chrome|android).)*safari/i.test(o)===!0;let l=o.match(/Version\/(\d+)/);s=n&&l?parseInt(l[1],10):-1,r=o.indexOf("Firefox")>-1,a=r?o.match(/Firefox\/([0-9]+)\./)[1]:-1}typeof createImageBitmap>"u"||n&&s<17||r&&a<98?this.textureLoader=new Ca(this.options.manager):this.textureLoader=new La(this.options.manager),this.textureLoader.setCrossOrigin(this.options.crossOrigin),this.textureLoader.setRequestHeader(this.options.requestHeader),this.fileLoader=new Tr(this.options.manager),this.fileLoader.setResponseType("arraybuffer"),this.options.crossOrigin==="use-credentials"&&this.fileLoader.setWithCredentials(!0)}setExtensions(e){this.extensions=e}setPlugins(e){this.plugins=e}parse(e,t){let n=this,s=this.json,r=this.extensions;this.cache.removeAll(),this.nodeCache={},this._invokeAll(function(a){return a._markDefs&&a._markDefs()}),Promise.all(this._invokeAll(function(a){return a.beforeRoot&&a.beforeRoot()})).then(function(){return Promise.all([n.getDependencies("scene"),n.getDependencies("animation"),n.getDependencies("camera")])}).then(function(a){let o={scene:a[0][s.scene||0],scenes:a[0],animations:a[1],cameras:a[2],asset:s.asset,parser:n,userData:{}};return Gs(r,o,s),Ti(o,s),Promise.all(n._invokeAll(function(l){return l.afterRoot&&l.afterRoot(o)})).then(function(){for(let l of o.scenes)l.updateMatrixWorld();e(o)})}).catch(t)}_markDefs(){let e=this.json.nodes||[],t=this.json.skins||[],n=this.json.meshes||[];for(let s=0,r=t.length;s<r;s++){let a=t[s].joints;for(let o=0,l=a.length;o<l;o++)e[a[o]].isBone=!0}for(let s=0,r=e.length;s<r;s++){let a=e[s];a.mesh!==void 0&&(this._addNodeRef(this.meshCache,a.mesh),a.skin!==void 0&&(n[a.mesh].isSkinnedMesh=!0)),a.camera!==void 0&&this._addNodeRef(this.cameraCache,a.camera)}}_addNodeRef(e,t){t!==void 0&&(e.refs[t]===void 0&&(e.refs[t]=e.uses[t]=0),e.refs[t]++)}_getNodeRef(e,t,n){if(e.refs[t]<=1)return n;let s=n.clone(),r=(a,o)=>{let l=this.associations.get(a);l!=null&&this.associations.set(o,l);for(let[c,h]of a.children.entries())r(h,o.children[c])};return r(n,s),s.name+="_instance_"+e.uses[t]++,s}_invokeOne(e){let t=Object.values(this.plugins);t.push(this);for(let n=0;n<t.length;n++){let s=e(t[n]);if(s)return s}return null}_invokeAll(e){let t=Object.values(this.plugins);t.unshift(this);let n=[];for(let s=0;s<t.length;s++){let r=e(t[s]);r&&n.push(r)}return n}getDependency(e,t){let n=e+":"+t,s=this.cache.get(n);if(!s){switch(e){case"scene":s=this.loadScene(t);break;case"node":s=this._invokeOne(function(r){return r.loadNode&&r.loadNode(t)});break;case"mesh":s=this._invokeOne(function(r){return r.loadMesh&&r.loadMesh(t)});break;case"accessor":s=this.loadAccessor(t);break;case"bufferView":s=this._invokeOne(function(r){return r.loadBufferView&&r.loadBufferView(t)});break;case"buffer":s=this.loadBuffer(t);break;case"material":s=this._invokeOne(function(r){return r.loadMaterial&&r.loadMaterial(t)});break;case"texture":s=this._invokeOne(function(r){return r.loadTexture&&r.loadTexture(t)});break;case"skin":s=this.loadSkin(t);break;case"animation":s=this._invokeOne(function(r){return r.loadAnimation&&r.loadAnimation(t)});break;case"camera":s=this.loadCamera(t);break;default:if(s=this._invokeOne(function(r){return r!=this&&r.getDependency&&r.getDependency(e,t)}),!s)throw new Error("Unknown type: "+e);break}this.cache.add(n,s)}return s}getDependencies(e){let t=this.cache.get(e);if(!t){let n=this,s=this.json[e+(e==="mesh"?"es":"s")]||[];t=Promise.all(s.map(function(r,a){return n.getDependency(e,a)})),this.cache.add(e,t)}return t}loadBuffer(e){let t=this.json.buffers[e],n=this.fileLoader;if(t.type&&t.type!=="arraybuffer")throw new Error("THREE.GLTFLoader: "+t.type+" buffer type is not supported.");if(t.uri===void 0&&e===0)return Promise.resolve(this.extensions[yt.KHR_BINARY_GLTF].body);let s=this.options;return new Promise(function(r,a){n.load(Wi.resolveURL(t.uri,s.path),r,void 0,function(){a(new Error('THREE.GLTFLoader: Failed to load buffer "'+t.uri+'".'))})})}loadBufferView(e){let t=this.json.bufferViews[e];return this.getDependency("buffer",t.buffer).then(function(n){let s=t.byteLength||0,r=t.byteOffset||0;return n.slice(r,r+s)})}loadAccessor(e){let t=this,n=this.json,s=this.json.accessors[e];if(s.bufferView===void 0&&s.sparse===void 0){let a=hu[s.type],o=zr[s.componentType],l=s.normalized===!0,c=new o(s.count*a);return Promise.resolve(new cn(c,a,l))}let r=[];return s.bufferView!==void 0?r.push(this.getDependency("bufferView",s.bufferView)):r.push(null),s.sparse!==void 0&&(r.push(this.getDependency("bufferView",s.sparse.indices.bufferView)),r.push(this.getDependency("bufferView",s.sparse.values.bufferView))),Promise.all(r).then(function(a){let o=a[0],l=hu[s.type],c=zr[s.componentType],h=c.BYTES_PER_ELEMENT,u=h*l,d=s.byteOffset||0,f=s.bufferView!==void 0?n.bufferViews[s.bufferView].byteStride:void 0,m=s.normalized===!0,b,g;if(f&&f!==u){let p=Math.floor(d/f),v="InterleavedBuffer:"+s.bufferView+":"+s.componentType+":"+p+":"+s.count,S=t.cache.get(v);S||(b=new c(o,p*f,s.count*f/h),S=new mr(b,f/h),t.cache.add(v,S)),g=new gr(S,l,d%f/h,m)}else o===null?b=new c(s.count*l):b=new c(o,d,s.count*l),g=new cn(b,l,m);if(s.sparse!==void 0){let p=hu.SCALAR,v=zr[s.sparse.indices.componentType],S=s.sparse.indices.byteOffset||0,x=s.sparse.values.byteOffset||0,M=new v(a[1],S,s.sparse.count*p),w=new c(a[2],x,s.sparse.count*l);o!==null&&(g=new cn(g.array.slice(),g.itemSize,g.normalized)),g.normalized=!1;for(let R=0,y=M.length;R<y;R++){let E=M[R];if(g.setX(E,w[R*l]),l>=2&&g.setY(E,w[R*l+1]),l>=3&&g.setZ(E,w[R*l+2]),l>=4&&g.setW(E,w[R*l+3]),l>=5)throw new Error("THREE.GLTFLoader: Unsupported itemSize in sparse BufferAttribute.")}g.normalized=m}return g})}loadTexture(e){let t=this.json,n=this.options,r=t.textures[e].source,a=t.images[r],o=this.textureLoader;if(a.uri){let l=n.manager.getHandler(a.uri);l!==null&&(o=l)}return this.loadTextureImage(e,r,o)}loadTextureImage(e,t,n){let s=this,r=this.json,a=r.textures[e],o=r.images[t],l=(o.uri||o.bufferView)+":"+a.sampler;if(this.textureCache[l])return this.textureCache[l];let c=this.loadImageSource(t,n).then(function(h){h.flipY=!1,h.name=a.name||o.name||"",h.name===""&&typeof o.uri=="string"&&o.uri.startsWith("data:image/")===!1&&(h.name=o.uri);let d=(r.samplers||{})[a.sampler]||{};return h.magFilter=_p[d.magFilter]||qt,h.minFilter=_p[d.minFilter]||ai,h.wrapS=bp[d.wrapS]||mi,h.wrapT=bp[d.wrapT]||mi,h.generateMipmaps=!h.isCompressedTexture&&h.minFilter!==Yt&&h.minFilter!==qt,s.associations.set(h,{textures:e}),h}).catch(function(){return null});return this.textureCache[l]=c,c}loadImageSource(e,t){let n=this,s=this.json,r=this.options;if(this.sourceCache[e]!==void 0)return this.sourceCache[e].then(u=>u.clone());let a=s.images[e],o=self.URL||self.webkitURL,l=a.uri||"",c=!1;if(a.bufferView!==void 0)l=n.getDependency("bufferView",a.bufferView).then(function(u){c=!0;let d=new Blob([u],{type:a.mimeType});return l=o.createObjectURL(d),l});else if(a.uri===void 0)throw new Error("THREE.GLTFLoader: Image "+e+" is missing URI and bufferView");let h=Promise.resolve(l).then(function(u){return new Promise(function(d,f){let m=d;t.isImageBitmapLoader===!0&&(m=function(b){let g=new rn(b);g.needsUpdate=!0,d(g)}),t.load(Wi.resolveURL(u,r.path),m,void 0,f)})}).then(function(u){return c===!0&&o.revokeObjectURL(l),Ti(u,a),u.userData.mimeType=a.mimeType||Ov(a.uri),u}).catch(function(u){throw console.error("THREE.GLTFLoader: Couldn't load texture",l),u});return this.sourceCache[e]=h,h}assignTexture(e,t,n,s){let r=this;return this.getDependency("texture",n.index).then(function(a){if(!a)return null;if(n.texCoord!==void 0&&n.texCoord>0&&(a=a.clone(),a.channel=n.texCoord),r.extensions[yt.KHR_TEXTURE_TRANSFORM]){let o=n.extensions!==void 0?n.extensions[yt.KHR_TEXTURE_TRANSFORM]:void 0;if(o){let l=r.associations.get(a);a=r.extensions[yt.KHR_TEXTURE_TRANSFORM].extendTexture(a,o),r.associations.set(a,l)}}return s!==void 0&&(a.colorSpace=s),e[t]=a,a})}assignFinalMaterial(e){let t=e.geometry,n=e.material,s=t.attributes.tangent===void 0,r=t.attributes.color!==void 0,a=t.attributes.normal===void 0;if(e.isPoints){let o="PointsMaterial:"+n.uuid,l=this.cache.get(o);l||(l=new xr,Pn.prototype.copy.call(l,n),l.color.copy(n.color),l.map=n.map,l.sizeAttenuation=!1,this.cache.add(o,l)),n=l}else if(e.isLine){let o="LineBasicMaterial:"+n.uuid,l=this.cache.get(o);l||(l=new ki,Pn.prototype.copy.call(l,n),l.color.copy(n.color),l.map=n.map,this.cache.add(o,l)),n=l}if(s||r||a){let o="ClonedMaterial:"+n.uuid+":";s&&(o+="derivative-tangents:"),r&&(o+="vertex-colors:"),a&&(o+="flat-shading:");let l=this.cache.get(o);l||(l=n.clone(),r&&(l.vertexColors=!0),a&&(l.flatShading=!0),s&&(l.normalScale&&(l.normalScale.y*=-1),l.clearcoatNormalScale&&(l.clearcoatNormalScale.y*=-1)),this.cache.add(o,l),this.associations.set(l,this.associations.get(n))),n=l}e.material=n}getMaterialType(){return an}loadMaterial(e){let t=this,n=this.json,s=this.extensions,r=n.materials[e],a,o={},l=r.extensions||{},c=[];if(l[yt.KHR_MATERIALS_UNLIT]){let u=s[yt.KHR_MATERIALS_UNLIT];a=u.getMaterialType(),c.push(u.extendParams(o,r,t))}else{let u=r.pbrMetallicRoughness||{};if(o.color=new rt(1,1,1),o.opacity=1,Array.isArray(u.baseColorFactor)){let d=u.baseColorFactor;o.color.setRGB(d[0],d[1],d[2],Rn),o.opacity=d[3]}u.baseColorTexture!==void 0&&c.push(t.assignTexture(o,"map",u.baseColorTexture,Kt)),o.metalness=u.metallicFactor!==void 0?u.metallicFactor:1,o.roughness=u.roughnessFactor!==void 0?u.roughnessFactor:1,u.metallicRoughnessTexture!==void 0&&(c.push(t.assignTexture(o,"metalnessMap",u.metallicRoughnessTexture)),c.push(t.assignTexture(o,"roughnessMap",u.metallicRoughnessTexture))),a=this._invokeOne(function(d){return d.getMaterialType&&d.getMaterialType(e)}),c.push(Promise.all(this._invokeAll(function(d){return d.extendMaterialParams&&d.extendMaterialParams(e,o)})))}r.doubleSided===!0&&(o.side=Mn);let h=r.alphaMode||uu.OPAQUE;if(h===uu.BLEND?(o.transparent=!0,o.depthWrite=!1):(o.transparent=!1,h===uu.MASK&&(o.alphaTest=r.alphaCutoff!==void 0?r.alphaCutoff:.5)),r.normalTexture!==void 0&&a!==Jt&&(c.push(t.assignTexture(o,"normalMap",r.normalTexture)),o.normalScale=new Ee(1,1),r.normalTexture.scale!==void 0)){let u=r.normalTexture.scale;o.normalScale.set(u,u)}if(r.occlusionTexture!==void 0&&a!==Jt&&(c.push(t.assignTexture(o,"aoMap",r.occlusionTexture)),r.occlusionTexture.strength!==void 0&&(o.aoMapIntensity=r.occlusionTexture.strength)),r.emissiveFactor!==void 0&&a!==Jt){let u=r.emissiveFactor;o.emissive=new rt().setRGB(u[0],u[1],u[2],Rn)}return r.emissiveTexture!==void 0&&a!==Jt&&c.push(t.assignTexture(o,"emissiveMap",r.emissiveTexture,Kt)),Promise.all(c).then(function(){let u=new a(o);return r.name&&(u.name=r.name),Ti(u,r),t.associations.set(u,{materials:e}),r.extensions&&Gs(s,u,r),u})}createUniqueName(e){let t=kt.sanitizeNodeName(e||"");return t in this.nodeNamesUsed?t+"_"+ ++this.nodeNamesUsed[t]:(this.nodeNamesUsed[t]=0,t)}loadGeometries(e){let t=this,n=this.extensions,s=this.primitiveCache;function r(o){return n[yt.KHR_DRACO_MESH_COMPRESSION].decodePrimitive(o,t).then(function(l){return xp(l,o,t)})}let a=[];for(let o=0,l=e.length;o<l;o++){let c=e[o],h=Uv(c),u=s[h];if(u)a.push(u.promise);else{let d;c.extensions&&c.extensions[yt.KHR_DRACO_MESH_COMPRESSION]?d=r(c):d=xp(new Vt,c,t),c.mode===Zn.TRIANGLE_STRIP?d=d.then(f=>lu(f,Wa)):c.mode===Zn.TRIANGLE_FAN&&(d=d.then(f=>lu(f,Lr))),s[h]={primitive:c,promise:d},a.push(d)}}return Promise.all(a)}loadMesh(e){let t=this,n=this.json,s=this.extensions,r=n.meshes[e],a=r.primitives,o=[];for(let l=0,c=a.length;l<c;l++){let h=a[l].material===void 0?Lv(this.cache):this.getDependency("material",a[l].material);o.push(h)}return o.push(t.loadGeometries(a)),Promise.all(o).then(async function(l){let c=l.slice(0,l.length-1),h=l[l.length-1],u=[];for(let f=0,m=h.length;f<m;f++){let b=h[f],g=a[f],p,v=c[f];if(g.mode===Zn.TRIANGLES||g.mode===Zn.TRIANGLE_STRIP||g.mode===Zn.TRIANGLE_FAN||g.mode===void 0){let S=r.isSkinnedMesh===!0,x=b.hasAttribute("skinIndex")&&b.hasAttribute("skinWeight");S&&x===!1&&console.warn("THREE.GLTFLoader: Missing skinIndex or skinWeight attributes. Skinning disabled."),p=S&&x?new la(b,v):new dt(b,v),p.isSkinnedMesh===!0&&p.normalizeSkinWeights()}else if(g.mode===Zn.LINES)p=new Bi(b,v);else if(g.mode===Zn.LINE_STRIP)p=new As(b,v);else if(g.mode===Zn.LINE_LOOP)p=new ua(b,v);else if(g.mode===Zn.POINTS)p=new da(b,v);else throw new Error("THREE.GLTFLoader: Primitive mode unsupported: "+g.mode);Object.keys(p.geometry.morphAttributes).length>0&&Fv(p,r),p.name=t.createUniqueName(r.name||"mesh_"+e),Ti(p,r),g.extensions&&Gs(s,p,g),t.assignFinalMaterial(p),u.push(p)}for(let f=0,m=u.length;f<m;f++)t.associations.set(u[f],{meshes:e,primitives:f});if(u.length===1)return r.extensions&&Gs(s,u[0],r),u[0];let d=new mn;r.extensions&&Gs(s,d,r),t.associations.set(d,{meshes:e});for(let f=0,m=u.length;f<m;f++)d.add(u[f]);return d})}loadCamera(e){let t,n=this.json.cameras[e],s=n[n.type];if(!s){console.warn("THREE.GLTFLoader: Missing camera parameters.");return}return n.type==="perspective"?t=new sn(ks.radToDeg(s.yfov),s.aspectRatio||1,s.znear||1,s.zfar||2e6):n.type==="orthographic"&&(t=new as(-s.xmag,s.xmag,s.ymag,-s.ymag,s.znear,s.zfar)),n.name&&(t.name=this.createUniqueName(n.name)),Ti(t,n),Promise.resolve(t)}loadSkin(e){let t=this.json.skins[e],n=[];for(let s=0,r=t.joints.length;s<r;s++)n.push(this._loadNodeShallow(t.joints[s]));return t.inverseBindMatrices!==void 0?n.push(this.getDependency("accessor",t.inverseBindMatrices)):n.push(null),Promise.all(n).then(function(s){let r=s.pop(),a=s,o=[],l=[];for(let c=0,h=a.length;c<h;c++){let u=a[c];if(u){o.push(u);let d=new gt;r!==null&&d.fromArray(r.array,c*16),l.push(d)}else console.warn('THREE.GLTFLoader: Joint "%s" could not be found.',t.joints[c])}return new ha(o,l)})}loadAnimation(e){let t=this.json,n=this,s=t.animations[e],r=s.name?s.name:"animation_"+e,a=[],o=[],l=[],c=[],h=[];for(let u=0,d=s.channels.length;u<d;u++){let f=s.channels[u],m=s.samplers[f.sampler],b=f.target,g=b.node,p=s.parameters!==void 0?s.parameters[m.input]:m.input,v=s.parameters!==void 0?s.parameters[m.output]:m.output;b.node!==void 0&&(a.push(this.getDependency("node",g)),o.push(this.getDependency("accessor",p)),l.push(this.getDependency("accessor",v)),c.push(m),h.push(b))}return Promise.all([Promise.all(a),Promise.all(o),Promise.all(l),Promise.all(c),Promise.all(h)]).then(function(u){let d=u[0],f=u[1],m=u[2],b=u[3],g=u[4],p=[];for(let S=0,x=d.length;S<x;S++){let M=d[S],w=f[S],R=m[S],y=b[S],E=g[S];if(M===void 0)continue;M.updateMatrix&&M.updateMatrix();let T=n._createAnimationTracks(M,w,R,y,E);if(T)for(let P=0;P<T.length;P++)p.push(T[P])}let v=new Ra(r,void 0,p);return Ti(v,s),v})}createNodeMesh(e){let t=this.json,n=this,s=t.nodes[e];return s.mesh===void 0?null:n.getDependency("mesh",s.mesh).then(function(r){let a=n._getNodeRef(n.meshCache,s.mesh,r);return s.weights!==void 0&&a.traverse(function(o){if(o.isMesh)for(let l=0,c=s.weights.length;l<c;l++)o.morphTargetInfluences[l]=s.weights[l]}),a})}loadNode(e){let t=this.json,n=this,s=t.nodes[e],r=n._loadNodeShallow(e),a=[],o=s.children||[];for(let c=0,h=o.length;c<h;c++)a.push(n.getDependency("node",o[c]));let l=s.skin===void 0?Promise.resolve(null):n.getDependency("skin",s.skin);return Promise.all([r,Promise.all(a),l]).then(function(c){let h=c[0],u=c[1],d=c[2];d!==null&&h.traverse(function(f){f.isSkinnedMesh&&f.bind(d,kv)});for(let f=0,m=u.length;f<m;f++)h.add(u[f]);if(h.userData.pivot!==void 0&&u.length>0){let f=h.userData.pivot,m=u[0];h.pivot=new z().fromArray(f),h.position.x-=f[0],h.position.y-=f[1],h.position.z-=f[2],m.position.set(0,0,0),delete h.userData.pivot}return h})}_loadNodeShallow(e){let t=this.json,n=this.extensions,s=this;if(this.nodeCache[e]!==void 0)return this.nodeCache[e];let r=t.nodes[e],a=r.name?s.createUniqueName(r.name):"",o=[],l=s._invokeOne(function(c){return c.createNodeMesh&&c.createNodeMesh(e)});return l&&o.push(l),r.camera!==void 0&&o.push(s.getDependency("camera",r.camera).then(function(c){return s._getNodeRef(s.cameraCache,r.camera,c)})),s._invokeAll(function(c){return c.createNodeAttachment&&c.createNodeAttachment(e)}).forEach(function(c){o.push(c)}),this.nodeCache[e]=Promise.all(o).then(function(c){let h;if(r.isBone===!0?h=new _r:c.length>1?h=new mn:c.length===1?h=c[0]:h=new zt,h!==c[0])for(let u=0,d=c.length;u<d;u++)h.add(c[u]);if(r.name&&(h.userData.name=r.name,h.name=a),Ti(h,r),r.extensions&&Gs(n,h,r),r.matrix!==void 0){let u=new gt;u.fromArray(r.matrix),h.applyMatrix4(u)}else r.translation!==void 0&&h.position.fromArray(r.translation),r.rotation!==void 0&&h.quaternion.fromArray(r.rotation),r.scale!==void 0&&h.scale.fromArray(r.scale);if(!s.associations.has(h))s.associations.set(h,{});else if(r.mesh!==void 0&&s.meshCache.refs[r.mesh]>1){let u=s.associations.get(h);s.associations.set(h,{...u})}return s.associations.get(h).nodes=e,h}),this.nodeCache[e]}loadScene(e){let t=this.extensions,n=this.json.scenes[e],s=this,r=new mn;n.name&&(r.name=s.createUniqueName(n.name)),Ti(r,n),n.extensions&&Gs(t,r,n);let a=n.nodes||[],o=[];for(let l=0,c=a.length;l<c;l++)o.push(s.getDependency("node",a[l]));return Promise.all(o).then(function(l){for(let h=0,u=l.length;h<u;h++){let d=l[h];d.parent!==null?r.add(pp(d)):r.add(d)}let c=h=>{let u=new Map;for(let[d,f]of s.associations)(d instanceof Pn||d instanceof rn)&&u.set(d,f);return h.traverse(d=>{let f=s.associations.get(d);f!=null&&u.set(d,f)}),u};return s.associations=c(r),r})}_createAnimationTracks(e,t,n,s,r){let a=[],o=e.name?e.name:e.uuid,l=[];function c(f){f.morphTargetInfluences&&l.push(f.name?f.name:f.uuid)}fs[r.path]===fs.weights?(c(e),e.isGroup&&e.children.forEach(c)):l.push(o);let h;switch(fs[r.path]){case fs.weights:h=Gi;break;case fs.rotation:h=Vi;break;case fs.translation:case fs.scale:h=rs;break;default:n.itemSize===1?h=Gi:h=rs;break}let u=s.interpolation!==void 0?Dv[s.interpolation]:Ss,d=this._getArrayFromAccessor(n);for(let f=0,m=l.length;f<m;f++){let b=new h(l[f]+"."+fs[r.path],t.array,d,u);s.interpolation==="CUBICSPLINE"&&this._createCubicSplineTrackInterpolant(b),a.push(b)}return a}_getArrayFromAccessor(e){let t=e.array;if(e.normalized){let n=Uu(t.constructor),s=new Float32Array(t.length);for(let r=0,a=t.length;r<a;r++)s[r]=t[r]*n;t=s}return t}_createCubicSplineTrackInterpolant(e){e.createInterpolant=function(n){let s=this instanceof Vi?Nu:fl;return new s(this.times,this.values,this.getValueSize()/3,n)},e.createInterpolant.isInterpolantFactoryMethodGLTFCubicSpline=!0}};function Bv(i,e,t){let n=e.attributes,s=new Cn;if(n.POSITION!==void 0){let o=t.json.accessors[n.POSITION],l=o.min,c=o.max;if(l!==void 0&&c!==void 0){if(s.set(new z(l[0],l[1],l[2]),new z(c[0],c[1],c[2])),o.normalized){let h=Uu(zr[o.componentType]);s.min.multiplyScalar(h),s.max.multiplyScalar(h)}}else{console.warn("THREE.GLTFLoader: Missing min/max properties for accessor POSITION.");return}}else return;let r=e.targets;if(r!==void 0){let o=new z,l=new z;for(let c=0,h=r.length;c<h;c++){let u=r[c];if(u.POSITION!==void 0){let d=t.json.accessors[u.POSITION],f=d.min,m=d.max;if(f!==void 0&&m!==void 0){if(l.setX(Math.max(Math.abs(f[0]),Math.abs(m[0]))),l.setY(Math.max(Math.abs(f[1]),Math.abs(m[1]))),l.setZ(Math.max(Math.abs(f[2]),Math.abs(m[2]))),d.normalized){let b=Uu(zr[d.componentType]);l.multiplyScalar(b)}o.max(l)}else console.warn("THREE.GLTFLoader: Missing min/max properties for accessor POSITION.")}}s.expandByVector(o)}i.boundingBox=s;let a=new Dn;s.getCenter(a.center),a.radius=s.min.distanceTo(s.max)/2,i.boundingSphere=a}function xp(i,e,t){let n=e.attributes,s=[];function r(a,o){return t.getDependency("accessor",a).then(function(l){i.setAttribute(o,l)})}for(let a in n){let o=Fu[a]||a.toLowerCase();o in i.attributes||s.push(r(n[a],o))}if(e.indices!==void 0&&!i.index){let a=t.getDependency("accessor",e.indices).then(function(o){i.setIndex(o)});s.push(a)}return vt.workingColorSpace!==Rn&&"COLOR_0"in n&&console.warn(`THREE.GLTFLoader: Converting vertex colors from "srgb-linear" to "${vt.workingColorSpace}" not supported.`),Ti(i,e),Bv(i,e,t),Promise.all(s).then(function(){return e.targets!==void 0?Nv(i,e.targets,t):i})}var yp=(function(){var i="b9H79Tebbbe8Fv9Gbb9Gvuuuuueu9Giuuub9Geueu9Giuuueuixkbeeeddddillviebeoweuecj:Gdkr;Neqo9TW9T9VV95dbH9F9F939H79T9F9J9H229F9Jt9VV7bb8A9TW79O9V9Wt9F9KW9J9V9KW9wWVtW949c919M9MWVbeY9TW79O9V9Wt9F9KW9J9V9KW69U9KW949c919M9MWVbdE9TW79O9V9Wt9F9KW9J9V9KW69U9KW949tWG91W9U9JWbiL9TW79O9V9Wt9F9KW9J9V9KWS9P2tWV9p9JtblK9TW79O9V9Wt9F9KW9J9V9KWS9P2tWV9r919HtbvL9TW79O9V9Wt9F9KW9J9V9KWS9P2tWVT949WboY9TW79O9V9Wt9F9KW9J9V9KWS9P2tWVJ9V29VVbrl79IV9Rbwq:VZkdbk:XYi5ud9:du8Jjjjjbcj;kb9Rgv8Kjjjjbc9:hodnalTmbcuhoaiRbbgrc;WeGc:Ge9hmbarcsGgwce0mbc9:hoalcufadcd4cbawEgDadfgrcKcaawEgqaraq0Egk6mbaicefhxcj;abad9Uc;WFbGcjdadca0EhmaialfgPar9Rgoadfhsavaoadz:jjjjbgzceVhHcbhOdndninaeaO9nmeaPax9RaD6mdamaeaO9RaOamfgoae6EgAcsfglc9WGhCabaOad2fhXaAcethQaxaDfhiaOaeaoaeao6E9RhLalcl4cifcd4hKazcj;cbfaAfhYcbh8AazcjdfhEaHh3incbh5dnawTmbaxa8Acd4fRbbh5kcbh8Eazcj;cbfhqinaih8Fdndndndna5a8Ecet4ciGgoc9:fPdebdkaPa8F9RaA6mrazcj;cbfa8EaA2fa8FaAz:jjjjb8Aa8FaAfhixdkazcj;cbfa8EaA2fcbaAz:kjjjb8Aa8FhixekaPa8F9RaK6mva8FaKfhidnaCTmbaPai9RcK6mbaocdtc:q:G:cjbfcj:G:cjbawEhaczhrcbhlinargoc9Wfghaqfhrdndndndndndnaaa8Fahco4fRbbalcoG4ciGcdtfydbPDbedvivvvlvkar9cb83bwar9cb83bbxlkarcbaiRbdai8Xbb9c:c:qj:bw9:9c:q;c1:I1e:d9c:b:c:e1z9:gg9cjjjjjz:dg8J9qE86bbaqaofgrcGfcbaicdfa8J9c8N1:NfghRbbag9cjjjjjw:dg8J9qE86bbarcVfcbaha8J9c8M1:NfghRbbag9cjjjjjl:dg8J9qE86bbarc7fcbaha8J9c8L1:NfghRbbag9cjjjjjd:dg8J9qE86bbarctfcbaha8J9c8K1:NfghRbbag9cjjjjje:dg8J9qE86bbarc91fcbaha8J9c8J1:NfghRbbag9cjjjj;ab:dg8J9qE86bbarc4fcbaha8J9cg1:NfghRbbag9cjjjja:dg8J9qE86bbarc93fcbaha8J9ch1:NfghRbbag9cjjjjz:dgg9qE86bbarc94fcbahag9ca1:NfghRbbai8Xbe9c:c:qj:bw9:9c:q;c1:I1e:d9c:b:c:e1z9:gg9cjjjjjz:dg8J9qE86bbarc95fcbaha8J9c8N1:NfgiRbbag9cjjjjjw:dg8J9qE86bbarc96fcbaia8J9c8M1:NfgiRbbag9cjjjjjl:dg8J9qE86bbarc97fcbaia8J9c8L1:NfgiRbbag9cjjjjjd:dg8J9qE86bbarc98fcbaia8J9c8K1:NfgiRbbag9cjjjjje:dg8J9qE86bbarc99fcbaia8J9c8J1:NfgiRbbag9cjjjj;ab:dg8J9qE86bbarc9:fcbaia8J9cg1:NfgiRbbag9cjjjja:dg8J9qE86bbarcufcbaia8J9ch1:NfgiRbbag9cjjjjz:dgg9qE86bbaiag9ca1:NfhixikaraiRblaiRbbghco4g8Ka8KciSg8KE86bbaqaofgrcGfaiclfa8Kfg8KRbbahcl4ciGg8La8LciSg8LE86bbarcVfa8Ka8Lfg8KRbbahcd4ciGg8La8LciSg8LE86bbarc7fa8Ka8Lfg8KRbbahciGghahciSghE86bbarctfa8Kahfg8KRbbaiRbeghco4g8La8LciSg8LE86bbarc91fa8Ka8Lfg8KRbbahcl4ciGg8La8LciSg8LE86bbarc4fa8Ka8Lfg8KRbbahcd4ciGg8La8LciSg8LE86bbarc93fa8Ka8Lfg8KRbbahciGghahciSghE86bbarc94fa8Kahfg8KRbbaiRbdghco4g8La8LciSg8LE86bbarc95fa8Ka8Lfg8KRbbahcl4ciGg8La8LciSg8LE86bbarc96fa8Ka8Lfg8KRbbahcd4ciGg8La8LciSg8LE86bbarc97fa8Ka8Lfg8KRbbahciGghahciSghE86bbarc98fa8KahfghRbbaiRbigico4g8Ka8KciSg8KE86bbarc99faha8KfghRbbaicl4ciGg8Ka8KciSg8KE86bbarc9:faha8KfghRbbaicd4ciGg8Ka8KciSg8KE86bbarcufaha8KfgrRbbaiciGgiaiciSgiE86bbaraifhixdkaraiRbwaiRbbghcl4g8Ka8KcsSg8KE86bbaqaofgrcGfaicwfa8Kfg8KRbbahcsGghahcsSghE86bbarcVfa8KahfghRbbaiRbeg8Kcl4g8La8LcsSg8LE86bbarc7faha8LfghRbba8KcsGg8Ka8KcsSg8KE86bbarctfaha8KfghRbbaiRbdg8Kcl4g8La8LcsSg8LE86bbarc91faha8LfghRbba8KcsGg8Ka8KcsSg8KE86bbarc4faha8KfghRbbaiRbig8Kcl4g8La8LcsSg8LE86bbarc93faha8LfghRbba8KcsGg8Ka8KcsSg8KE86bbarc94faha8KfghRbbaiRblg8Kcl4g8La8LcsSg8LE86bbarc95faha8LfghRbba8KcsGg8Ka8KcsSg8KE86bbarc96faha8KfghRbbaiRbvg8Kcl4g8La8LcsSg8LE86bbarc97faha8LfghRbba8KcsGg8Ka8KcsSg8KE86bbarc98faha8KfghRbbaiRbog8Kcl4g8La8LcsSg8LE86bbarc99faha8LfghRbba8KcsGg8Ka8KcsSg8KE86bbarc9:faha8KfghRbbaiRbrgicl4g8Ka8KcsSg8KE86bbarcufaha8KfgrRbbaicsGgiaicsSgiE86bbaraifhixekarai8Pbw83bwarai8Pbb83bbaiczfhikdnaoaC9pmbalcdfhlaoczfhraPai9RcL0mekkaoaC6moaimexokaCmva8FTmvkaqaAfhqa8Ecefg8Ecl9hmbkdndndndnawTmbasa8Acd4fRbbgociGPlbedrbkaATmdaza8Afh8Fazcj;cbfhhcbh8EaEhaina8FRbbhraahocbhlinaoahalfRbbgqce4cbaqceG9R7arfgr86bbaoadfhoaAalcefgl9hmbkaacefhaa8Fcefh8FahaAfhha8Ecefg8Ecl9hmbxikkaATmeaza8Afhaazcj;cbfhhcbhoceh8EaYh8FinaEaofhlaa8Vbbhrcbhoinala8FaofRbbcwtahaofRbbgqVc;:FiGce4cbaqceG9R7arfgr87bbaladfhlaLaocefgofmbka8FaQfh8FcdhoaacdfhaahaQfhha8EceGhlcbh8EalmbxdkkaATmbaocl4h8Eaza8AfRbbhqcwhoa3hlinalRbbaotaqVhqalcefhlaocwfgoca9hmbkcbhhaEh8FaYhainazcj;cbfahfRbbhrcwhoaahlinalRbbaotarVhralaAfhlaocwfgoca9hmbkara8E94aq7hqcbhoa8Fhlinalaqao486bbalcefhlaocwfgoca9hmbka8Fadfh8FaacefhaahcefghaA9hmbkkaEclfhEa3clfh3a8Aclfg8Aad6mbkaXazcjdfaAad2z:jjjjb8AazazcjdfaAcufad2fadz:jjjjb8AaAaOfhOaihxaimbkc9:hoxdkcbc99aPax9RakSEhoxekc9:hokavcj;kbf8Kjjjjbaok:ysezu8Jjjjjbc;ae9Rgv8Kjjjjbc9:hodnalaeci9UgrcHf6mbcuhoaiRbbgwc;WeGc;Ge9hmbawcsGgDce0mbavc;abfcFecjez:kjjjb8Aav9cu83iUav9cu83i8Wav9cu83iyav9cu83iaav9cu83iKav9cu83izav9cu83iwav9cu83ibaialfc9WfhqaicefgwarfhldnaeTmbcmcsaDceSEhkcbhxcbhmcbhrcbhicbhoindnalaq9nmbc9:hoxikdndnawRbbgDc;Ve0mbavc;abfaoaDcu7gPcl4fcsGcitfgsydlhzasydbhHdndnaDcsGgsak9pmbavaiaPfcsGcdtfydbaxasEhDaxasTgOfhxxekdndnascsSmbcehOasc987asamffcefhDxekalcefhDal8SbbgscFeGhPdndnascu9mmbaDhlxekalcvfhlaPcFbGhPcrhsdninaD8SbbgOcFbGastaPVhPaOcu9kmeaDcefhDascrfgsc8J9hmbxdkkaDcefhlkcehOaPce4cbaPceG9R7amfhDkaDhmkavc;abfaocitfgsaDBdbasazBdlavaicdtfaDBdbavc;abfaocefcsGcitfgsaHBdbasaDBdlaocdfhoaOaifhidnadcd9hmbabarcetfgsaH87ebasclfaD87ebascdfaz87ebxdkabarcdtfgsaHBdbascwfaDBdbasclfazBdbxekdnaDcpe0mbavaiaqaDcsGfRbbgscl4gP9RcsGcdtfydbaxcefgOaPEhDavaias9RcsGcdtfydbaOaPTgzfgOascsGgPEhsaPThPdndnadcd9hmbabarcetfgHax87ebaHclfas87ebaHcdfaD87ebxekabarcdtfgHaxBdbaHcwfasBdbaHclfaDBdbkavaicdtfaxBdbavc;abfaocitfgHaDBdbaHaxBdlavaicefgicsGcdtfaDBdbavc;abfaocefcsGcitfgHasBdbaHaDBdlavaiazfgicsGcdtfasBdbavc;abfaocdfcsGcitfgDaxBdbaDasBdlaocifhoaiaPfhiaOaPfhxxekaxcbalRbbgsEgHaDc;:eSgDfhOascsGhAdndnascl4gCmbaOcefhzxekaOhzavaiaC9RcsGcdtfydbhOkdndnaAmbazcefhxxekazhxavaias9RcsGcdtfydbhzkdndnaDTmbalcefhDxekalcdfhDal8SbegPcFeGhsdnaPcu9kmbalcofhHascFbGhscrhldninaD8SbbgPcFbGaltasVhsaPcu9kmeaDcefhDalcrfglc8J9hmbkaHhDxekaDcefhDkasce4cbasceG9R7amfgmhHkdndnaCcsSmbaDhsxekaDcefhsaD8SbbglcFeGhPdnalcu9kmbaDcvfhOaPcFbGhPcrhldninas8SbbgDcFbGaltaPVhPaDcu9kmeascefhsalcrfglc8J9hmbkaOhsxekascefhskaPce4cbaPceG9R7amfgmhOkdndnaAcsSmbashlxekascefhlas8SbbgDcFeGhPdnaDcu9kmbascvfhzaPcFbGhPcrhDdninal8SbbgscFbGaDtaPVhPascu9kmealcefhlaDcrfgDc8J9hmbkazhlxekalcefhlkaPce4cbaPceG9R7amfgmhzkdndnadcd9hmbabarcetfgDaH87ebaDclfaz87ebaDcdfaO87ebxekabarcdtfgDaHBdbaDcwfazBdbaDclfaOBdbkavc;abfaocitfgDaOBdbaDaHBdlavaicdtfaHBdbavc;abfaocefcsGcitfgDazBdbaDaOBdlavaicefgicsGcdtfaOBdbavc;abfaocdfcsGcitfgDaHBdbaDazBdlavaiaCTaCcsSVfgicsGcdtfazBdbaiaATaAcsSVfhiaocifhokawcefhwaocsGhoaicsGhiarcifgrae6mbkkcbc99alaqSEhokavc;aef8Kjjjjbaok:clevu8Jjjjjbcz9Rhvdnalaecvf9pmbc9:skdnaiRbbc;:eGc;qeSmbcuskav9cb83iwaicefhoaialfc98fhrdnaeTmbdnadcdSmbcbhwindnaoar6mbc9:skaocefhlao8SbbgicFeGhddndnaicu9mmbalhoxekaocvfhoadcFbGhdcrhidninal8SbbgDcFbGaitadVhdaDcu9kmealcefhlaicrfgic8J9hmbxdkkalcefhokabawcdtfadc8Etc8F91adcd47avcwfadceGcdtVglydbfgiBdbalaiBdbawcefgwae9hmbxdkkcbhwindnaoar6mbc9:skaocefhlao8SbbgicFeGhddndnaicu9mmbalhoxekaocvfhoadcFbGhdcrhidninal8SbbgDcFbGaitadVhdaDcu9kmealcefhlaicrfgic8J9hmbxdkkalcefhokabawcetfadc8Etc8F91adcd47avcwfadceGcdtVglydbfgi87ebalaiBdbawcefgwae9hmbkkcbc99aoarSEk:Lvoeue99dud99eud99dndnadcl9hmbaeTmeindndnabcdfgd8Sbb:Yab8Sbbgi:Ygl:l:tabcefgv8Sbbgo:Ygr:l:tgwJbb;:9cawawNJbbbbawawJbbbb9GgDEgq:mgkaqaicb9iEalMgwawNakaqaocb9iEarMgqaqNMM:r:vglNJbbbZJbbb:;aDEMgr:lJbbb9p9DTmbar:Ohixekcjjjj94hikadai86bbdndnaqalNJbbbZJbbb:;aqJbbbb9GEMgq:lJbbb9p9DTmbaq:Ohdxekcjjjj94hdkavad86bbdndnawalNJbbbZJbbb:;awJbbbb9GEMgw:lJbbb9p9DTmbaw:Ohdxekcjjjj94hdkabad86bbabclfhbaecufgembxdkkaeTmbindndnabclfgd8Ueb:Yab8Uebgi:Ygl:l:tabcdfgv8Uebgo:Ygr:l:tgwJb;:FSawawNJbbbbawawJbbbb9GgDEgq:mgkaqaicb9iEalMgwawNakaqaocb9iEarMgqaqNMM:r:vglNJbbbZJbbb:;aDEMgr:lJbbb9p9DTmbar:Ohixekcjjjj94hikadai87ebdndnaqalNJbbbZJbbb:;aqJbbbb9GEMgq:lJbbb9p9DTmbaq:Ohdxekcjjjj94hdkavad87ebdndnawalNJbbbZJbbb:;awJbbbb9GEMgw:lJbbb9p9DTmbaw:Ohdxekcjjjj94hdkabad87ebabcwfhbaecufgembkkk:4ioiue99dud99dud99dnaeTmbcbhiabhlindndnal8Uebgv:YgoJ:ji:1Salcof8UebgrciVgw:Y:vgDNJbbbZJbbb:;avcu9kEMgq:lJbbb9p9DTmbaq:Ohkxekcjjjj94hkkalclf8Uebhvalcdf8UebhxalarcefciGcetfak87ebdndnax:YgqaDNJbbbZJbbb:;axcu9kEMgm:lJbbb9p9DTmbam:Ohxxekcjjjj94hxkabaiarciGgkfcd7cetfax87ebdndnav:YgmaDNJbbbZJbbb:;avcu9kEMgP:lJbbb9p9DTmbaP:Ohvxekcjjjj94hvkalarcufciGcetfav87ebdndnawaw2:ZgPaPMaoaoN:taqaqN:tamamN:tgoJbbbbaoJbbbb9GE:raDNJbbbZMgD:lJbbb9p9DTmbaD:Ohrxekcjjjj94hrkalakcetfar87ebalcwfhlaiclfhiaecufgembkkk9mbdnadcd4ae2gdTmbinababydbgecwtcw91:Yaece91cjjj98Gcjjj;8if::NUdbabclfhbadcufgdmbkkk:Tvirud99eudndnadcl9hmbaeTmeindndnabRbbgiabcefgl8Sbbgvabcdfgo8Sbbgrf9R:YJbbuJabcifgwRbbgdce4adVgDcd4aDVgDcl4aDVgD:Z:vgqNJbbbZMgk:lJbbb9p9DTmbak:Ohxxekcjjjj94hxkaoax86bbdndnaraif:YaqNJbbbZMgk:lJbbb9p9DTmbak:Ohoxekcjjjj94hokalao86bbdndnavaifar9R:YaqNJbbbZMgk:lJbbb9p9DTmbak:Ohixekcjjjj94hikabai86bbdndnaDadcetGadceGV:ZaqNJbbbZMgq:lJbbb9p9DTmbaq:Ohdxekcjjjj94hdkawad86bbabclfhbaecufgembxdkkaeTmbindndnab8Vebgiabcdfgl8Uebgvabclfgo8Uebgrf9R:YJbFu9habcofgw8Vebgdce4adVgDcd4aDVgDcl4aDVgDcw4aDVgD:Z:vgqNJbbbZMgk:lJbbb9p9DTmbak:Ohxxekcjjjj94hxkaoax87ebdndnaraif:YaqNJbbbZMgk:lJbbb9p9DTmbak:Ohoxekcjjjj94hokalao87ebdndnavaifar9R:YaqNJbbbZMgk:lJbbb9p9DTmbak:Ohixekcjjjj94hikabai87ebdndnaDadcetGadceGV:ZaqNJbbbZMgq:lJbbb9p9DTmbaq:Ohdxekcjjjj94hdkawad87ebabcwfhbaecufgembkkk9teiucbcbyd:K:G:cjbgeabcifc98GfgbBd:K:G:cjbdndnabZbcztgd9nmbcuhiabad9RcFFifcz4nbcuSmekaehikaik;LeeeudndnaeabVciGTmbabhixekdndnadcz9pmbabhixekabhiinaiaeydbBdbaiclfaeclfydbBdbaicwfaecwfydbBdbaicxfaecxfydbBdbaeczfheaiczfhiadc9Wfgdcs0mbkkadcl6mbinaiaeydbBdbaeclfheaiclfhiadc98fgdci0mbkkdnadTmbinaiaeRbb86bbaicefhiaecefheadcufgdmbkkabk;aeedudndnabciGTmbabhixekaecFeGc:b:c:ew2hldndnadcz9pmbabhixekabhiinaialBdbaicxfalBdbaicwfalBdbaiclfalBdbaiczfhiadc9Wfgdcs0mbkkadcl6mbinaialBdbaiclfhiadc98fgdci0mbkkdnadTmbinaiae86bbaicefhiadcufgdmbkkabkk83dbcj:Gdk8Kbbbbdbbblbbbwbbbbbbbebbbdbbblbbbwbbbbc:K:Gdkl8W:qbb",e="b9H79TebbbeKl9Gbb9Gvuuuuueu9Giuuub9Geueuixkbbebeeddddilve9Weeeviebeoweuecj:Gdkr;Neqo9TW9T9VV95dbH9F9F939H79T9F9J9H229F9Jt9VV7bb8A9TW79O9V9Wt9F9KW9J9V9KW9wWVtW949c919M9MWVbdY9TW79O9V9Wt9F9KW9J9V9KW69U9KW949c919M9MWVblE9TW79O9V9Wt9F9KW9J9V9KW69U9KW949tWG91W9U9JWbvL9TW79O9V9Wt9F9KW9J9V9KWS9P2tWV9p9JtboK9TW79O9V9Wt9F9KW9J9V9KWS9P2tWV9r919HtbrL9TW79O9V9Wt9F9KW9J9V9KWS9P2tWVT949WbwY9TW79O9V9Wt9F9KW9J9V9KWS9P2tWVJ9V29VVbDl79IV9Rbqq:W9Dklbzik94evu8Jjjjjbcz9Rhbcbheincbhdcbhiinabcwfadfaicjuaead4ceGglE86bbaialfhiadcefgdcw9hmbkaeai86b:q:W:cjbaecitab8Piw83i:q:G:cjbaecefgecjd9hmbkk:JBl8Aud97dur978Jjjjjbcj;kb9Rgv8Kjjjjbc9:hodnalTmbcuhoaiRbbgrc;WeGc:Ge9hmbarcsGgwce0mbc9:hoalcufadcd4cbawEgDadfgrcKcaawEgqaraq0Egk6mbaialfgxar9RhodnadTgmmbavaoad;8qbbkaicefhPcj;abad9Uc;WFbGcjdadca0EhsdndndnadTmbaoadfhzcbhHinaeaH9nmdaxaP9RaD6miabaHad2fhOaPaDfhAasaeaH9RaHasfae6EgCcsfgocl4cifcd4hXavcj;cbfaoc9WGgQcetfhLavcj;cbfaQci2fhKavcj;cbfaQfhYcbh8Aaoc;ab6hEincbh3dnawTmbaPa8Acd4fRbbh3kcbh5avcj;cbfh8Eindndndndna3a5cet4ciGgoc9:fPdebdkaxaA9RaQ6mwdnaQTmbavcj;cbfa5aQ2faAaQ;8qbbkaAaCfhAxdkaQTmeavcj;cbfa5aQ2fcbaQ;8kbxekaxaA9RaX6moaoclVcbawEhraAaXfhocbhidnaEmbaxao9Rc;Gb6mbcbhlina8EalfhidndndndndndnaAalco4fRbbgqciGarfPDbedibledibkaipxbbbbbbbbbbbbbbbbpklbxlkaiaopbblaopbbbg8Fclp:mea8FpmbzeHdOiAlCvXoQrLg8Fcdp:mea8FpmbzeHdOiAlCvXoQrLpxiiiiiiiiiiiiiiiip9ogapxiiiiiiiiiiiiiiiip8Jg8Fp5b9cjF;8;4;W;G;ab9:9cU1:Nghcitpbi:q:G:cjbahRb:q:W:cjbghpsa8Fp5e9cjF;8;4;W;G;ab9:9cU1:Nggcitpbi:q:G:cjbp9UpmbedilvorzHOACXQLpPaaa8Fp9spklbahaoclffagRb:q:W:cjbfhoxikaiaopbbwaopbbbg8Fclp:mea8FpmbzeHdOiAlCvXoQrLpxssssssssssssssssp9ogapxssssssssssssssssp8Jg8Fp5b9cjF;8;4;W;G;ab9:9cU1:Nghcitpbi:q:G:cjbahRb:q:W:cjbghpsa8Fp5e9cjF;8;4;W;G;ab9:9cU1:Nggcitpbi:q:G:cjbp9UpmbedilvorzHOACXQLpPaaa8Fp9spklbahaocwffagRb:q:W:cjbfhoxdkaiaopbbbpklbaoczfhoxekaiaopbbdaoRbbghcitpbi:q:G:cjbahRb:q:W:cjbghpsaoRbeggcitpbi:q:G:cjbp9UpmbedilvorzHOACXQLpPpklbahaocdffagRb:q:W:cjbfhokdndndndndndnaqcd4ciGarfPDbedibledibkaiczfpxbbbbbbbbbbbbbbbbpklbxlkaiczfaopbblaopbbbg8Fclp:mea8FpmbzeHdOiAlCvXoQrLg8Fcdp:mea8FpmbzeHdOiAlCvXoQrLpxiiiiiiiiiiiiiiiip9ogapxiiiiiiiiiiiiiiiip8Jg8Fp5b9cjF;8;4;W;G;ab9:9cU1:Nghcitpbi:q:G:cjbahRb:q:W:cjbghpsa8Fp5e9cjF;8;4;W;G;ab9:9cU1:Nggcitpbi:q:G:cjbp9UpmbedilvorzHOACXQLpPaaa8Fp9spklbahaoclffagRb:q:W:cjbfhoxikaiczfaopbbwaopbbbg8Fclp:mea8FpmbzeHdOiAlCvXoQrLpxssssssssssssssssp9ogapxssssssssssssssssp8Jg8Fp5b9cjF;8;4;W;G;ab9:9cU1:Nghcitpbi:q:G:cjbahRb:q:W:cjbghpsa8Fp5e9cjF;8;4;W;G;ab9:9cU1:Nggcitpbi:q:G:cjbp9UpmbedilvorzHOACXQLpPaaa8Fp9spklbahaocwffagRb:q:W:cjbfhoxdkaiczfaopbbbpklbaoczfhoxekaiczfaopbbdaoRbbghcitpbi:q:G:cjbahRb:q:W:cjbghpsaoRbeggcitpbi:q:G:cjbp9UpmbedilvorzHOACXQLpPpklbahaocdffagRb:q:W:cjbfhokdndndndndndnaqcl4ciGarfPDbedibledibkaicafpxbbbbbbbbbbbbbbbbpklbxlkaicafaopbblaopbbbg8Fclp:mea8FpmbzeHdOiAlCvXoQrLg8Fcdp:mea8FpmbzeHdOiAlCvXoQrLpxiiiiiiiiiiiiiiiip9ogapxiiiiiiiiiiiiiiiip8Jg8Fp5b9cjF;8;4;W;G;ab9:9cU1:Nghcitpbi:q:G:cjbahRb:q:W:cjbghpsa8Fp5e9cjF;8;4;W;G;ab9:9cU1:Nggcitpbi:q:G:cjbp9UpmbedilvorzHOACXQLpPaaa8Fp9spklbahaoclffagRb:q:W:cjbfhoxikaicafaopbbwaopbbbg8Fclp:mea8FpmbzeHdOiAlCvXoQrLpxssssssssssssssssp9ogapxssssssssssssssssp8Jg8Fp5b9cjF;8;4;W;G;ab9:9cU1:Nghcitpbi:q:G:cjbahRb:q:W:cjbghpsa8Fp5e9cjF;8;4;W;G;ab9:9cU1:Nggcitpbi:q:G:cjbp9UpmbedilvorzHOACXQLpPaaa8Fp9spklbahaocwffagRb:q:W:cjbfhoxdkaicafaopbbbpklbaoczfhoxekaicafaopbbdaoRbbghcitpbi:q:G:cjbahRb:q:W:cjbghpsaoRbeggcitpbi:q:G:cjbp9UpmbedilvorzHOACXQLpPpklbahaocdffagRb:q:W:cjbfhokdndndndndndnaqco4arfPDbedibledibkaic8Wfpxbbbbbbbbbbbbbbbbpklbxlkaic8Wfaopbblaopbbbg8Fclp:mea8FpmbzeHdOiAlCvXoQrLg8Fcdp:mea8FpmbzeHdOiAlCvXoQrLpxiiiiiiiiiiiiiiiip9ogapxiiiiiiiiiiiiiiiip8Jg8Fp5b9cjF;8;4;W;G;ab9:9cU1:Ngicitpbi:q:G:cjbaiRb:q:W:cjbgipsa8Fp5e9cjF;8;4;W;G;ab9:9cU1:Ngqcitpbi:q:G:cjbp9UpmbedilvorzHOACXQLpPaaa8Fp9spklbaiaoclffaqRb:q:W:cjbfhoxikaic8Wfaopbbwaopbbbg8Fclp:mea8FpmbzeHdOiAlCvXoQrLpxssssssssssssssssp9ogapxssssssssssssssssp8Jg8Fp5b9cjF;8;4;W;G;ab9:9cU1:Ngicitpbi:q:G:cjbaiRb:q:W:cjbgipsa8Fp5e9cjF;8;4;W;G;ab9:9cU1:Ngqcitpbi:q:G:cjbp9UpmbedilvorzHOACXQLpPaaa8Fp9spklbaiaocwffaqRb:q:W:cjbfhoxdkaic8Wfaopbbbpklbaoczfhoxekaic8WfaopbbdaoRbbgicitpbi:q:G:cjbaiRb:q:W:cjbgipsaoRbegqcitpbi:q:G:cjbp9UpmbedilvorzHOACXQLpPpklbaiaocdffaqRb:q:W:cjbfhokalc;abfhialcjefaQ0meaihlaxao9Rc;Fb0mbkkdnaiaQ9pmbaici4hlinaxao9RcK6mwa8EaifhqdndndndndndnaAaico4fRbbalcoG4ciGarfPDbedibledibkaqpxbbbbbbbbbbbbbbbbpkbbxlkaqaopbblaopbbbg8Fclp:mea8FpmbzeHdOiAlCvXoQrLg8Fcdp:mea8FpmbzeHdOiAlCvXoQrLpxiiiiiiiiiiiiiiiip9ogapxiiiiiiiiiiiiiiiip8Jg8Fp5b9cjF;8;4;W;G;ab9:9cU1:Nghcitpbi:q:G:cjbahRb:q:W:cjbghpsa8Fp5e9cjF;8;4;W;G;ab9:9cU1:Nggcitpbi:q:G:cjbp9UpmbedilvorzHOACXQLpPaaa8Fp9spkbbahaoclffagRb:q:W:cjbfhoxikaqaopbbwaopbbbg8Fclp:mea8FpmbzeHdOiAlCvXoQrLpxssssssssssssssssp9ogapxssssssssssssssssp8Jg8Fp5b9cjF;8;4;W;G;ab9:9cU1:Nghcitpbi:q:G:cjbahRb:q:W:cjbghpsa8Fp5e9cjF;8;4;W;G;ab9:9cU1:Nggcitpbi:q:G:cjbp9UpmbedilvorzHOACXQLpPaaa8Fp9spkbbahaocwffagRb:q:W:cjbfhoxdkaqaopbbbpkbbaoczfhoxekaqaopbbdaoRbbghcitpbi:q:G:cjbahRb:q:W:cjbghpsaoRbeggcitpbi:q:G:cjbp9UpmbedilvorzHOACXQLpPpkbbahaocdffagRb:q:W:cjbfhokalcdfhlaiczfgiaQ6mbkkaohAaoTmoka8EaQfh8Ea5cefg5cl9hmbkdndndndnawTmbaza8Acd4fRbbglciGPlbedwbkaQTmdavcjdfa8Afhlava8Afpbdbh8Jcbhoinalavcj;cbfaofpblbg8KaYaofpblbg8LpmbzeHdOiAlCvXoQrLg8MaLaofpblbg8NaKaofpblbgypmbzeHdOiAlCvXoQrLg8PpmbezHdiOAlvCXorQLg8Fcep9Ta8Fpxeeeeeeeeeeeeeeeegap9op9Hp9rg8Fa8Jp9Ug8Jp9Abbbaladfgla8Ja8Fa8Fpmlvorlvorlvorlvorp9Ug8Jp9Abbbaladfgla8Ja8Fa8FpmwDqkwDqkwDqkwDqkp9Ug8Jp9Abbbaladfgla8Ja8Fa8FpmxmPsxmPsxmPsxmPsp9Ug8Jp9Abbbaladfgla8Ja8Ma8PpmwDKYqk8AExm35Ps8E8Fg8Fcep9Ta8Faap9op9Hp9rg8Fp9Ug8Jp9Abbbaladfgla8Ja8Fa8Fpmlvorlvorlvorlvorp9Ug8Jp9Abbbaladfgla8Ja8Fa8FpmwDqkwDqkwDqkwDqkp9Ug8Jp9Abbbaladfgla8Ja8Fa8FpmxmPsxmPsxmPsxmPsp9Ug8Jp9Abbbaladfgla8Ja8Ka8LpmwKDYq8AkEx3m5P8Es8Fg8Ka8NaypmwKDYq8AkEx3m5P8Es8Fg8LpmbezHdiOAlvCXorQLg8Fcep9Ta8Faap9op9Hp9rg8Fp9Ug8Jp9Abbbaladfgla8Ja8Fa8Fpmlvorlvorlvorlvorp9Ug8Jp9Abbbaladfgla8Ja8Fa8FpmwDqkwDqkwDqkwDqkp9Ug8Jp9Abbbaladfgla8Ja8Fa8FpmxmPsxmPsxmPsxmPsp9Ug8Jp9Abbbaladfgla8Ja8Ka8LpmwDKYqk8AExm35Ps8E8Fg8Fcep9Ta8Faap9op9Hp9rg8Fp9Ugap9Abbbaladfglaaa8Fa8Fpmlvorlvorlvorlvorp9Ugap9Abbbaladfglaaa8Fa8FpmwDqkwDqkwDqkwDqkp9Ugap9Abbbaladfglaaa8Fa8FpmxmPsxmPsxmPsxmPsp9Ug8Jp9AbbbaladfhlaoczfgoaQ6mbxikkaQTmeavcjdfa8Afhlava8Afpbdbh8Jcbhoinalavcj;cbfaofpblbg8KaYaofpblbg8LpmbzeHdOiAlCvXoQrLg8MaLaofpblbg8NaKaofpblbgypmbzeHdOiAlCvXoQrLg8PpmbezHdiOAlvCXorQLg8Fcep:nea8Fpxebebebebebebebebgap9op:bep9rg8Fa8Jp:oeg8Jp9Abbbaladfgla8Ja8Fa8Fpmlvorlvorlvorlvorp:oeg8Jp9Abbbaladfgla8Ja8Fa8FpmwDqkwDqkwDqkwDqkp:oeg8Jp9Abbbaladfgla8Ja8Fa8FpmxmPsxmPsxmPsxmPsp:oeg8Jp9Abbbaladfgla8Ja8Ma8PpmwDKYqk8AExm35Ps8E8Fg8Fcep:nea8Faap9op:bep9rg8Fp:oeg8Jp9Abbbaladfgla8Ja8Fa8Fpmlvorlvorlvorlvorp:oeg8Jp9Abbbaladfgla8Ja8Fa8FpmwDqkwDqkwDqkwDqkp:oeg8Jp9Abbbaladfgla8Ja8Fa8FpmxmPsxmPsxmPsxmPsp:oeg8Jp9Abbbaladfgla8Ja8Ka8LpmwKDYq8AkEx3m5P8Es8Fg8Ka8NaypmwKDYq8AkEx3m5P8Es8Fg8LpmbezHdiOAlvCXorQLg8Fcep:nea8Faap9op:bep9rg8Fp:oeg8Jp9Abbbaladfgla8Ja8Fa8Fpmlvorlvorlvorlvorp:oeg8Jp9Abbbaladfgla8Ja8Fa8FpmwDqkwDqkwDqkwDqkp:oeg8Jp9Abbbaladfgla8Ja8Fa8FpmxmPsxmPsxmPsxmPsp:oeg8Jp9Abbbaladfgla8Ja8Ka8LpmwDKYqk8AExm35Ps8E8Fg8Fcep:nea8Faap9op:bep9rg8Fp:oegap9Abbbaladfglaaa8Fa8Fpmlvorlvorlvorlvorp:oegap9Abbbaladfglaaa8Fa8FpmwDqkwDqkwDqkwDqkp:oegap9Abbbaladfglaaa8Fa8FpmxmPsxmPsxmPsxmPsp:oeg8Jp9AbbbaladfhlaoczfgoaQ6mbxdkkaQTmbcbhocbalcl4gl9Rc8FGhiavcjdfa8Afhrava8Afpbdbhainaravcj;cbfaofpblbg8JaYaofpblbg8KpmbzeHdOiAlCvXoQrLg8LaLaofpblbg8MaKaofpblbg8NpmbzeHdOiAlCvXoQrLgypmbezHdiOAlvCXorQLg8Faip:Rea8Falp:Tep9qg8Faap9rgap9Abbbaradfgraaa8Fa8Fpmlvorlvorlvorlvorp9rgap9Abbbaradfgraaa8Fa8FpmwDqkwDqkwDqkwDqkp9rgap9Abbbaradfgraaa8Fa8FpmxmPsxmPsxmPsxmPsp9rgap9Abbbaradfgraaa8LaypmwDKYqk8AExm35Ps8E8Fg8Faip:Rea8Falp:Tep9qg8Fp9rgap9Abbbaradfgraaa8Fa8Fpmlvorlvorlvorlvorp9rgap9Abbbaradfgraaa8Fa8FpmwDqkwDqkwDqkwDqkp9rgap9Abbbaradfgraaa8Fa8FpmxmPsxmPsxmPsxmPsp9rgap9Abbbaradfgraaa8Ja8KpmwKDYq8AkEx3m5P8Es8Fg8Ja8Ma8NpmwKDYq8AkEx3m5P8Es8Fg8KpmbezHdiOAlvCXorQLg8Faip:Rea8Falp:Tep9qg8Fp9rgap9Abbbaradfgraaa8Fa8Fpmlvorlvorlvorlvorp9rgap9Abbbaradfgraaa8Fa8FpmwDqkwDqkwDqkwDqkp9rgap9Abbbaradfgraaa8Fa8FpmxmPsxmPsxmPsxmPsp9rgap9Abbbaradfgraaa8Ja8KpmwDKYqk8AExm35Ps8E8Fg8Faip:Rea8Falp:Tep9qg8Fp9rgap9Abbbaradfgraaa8Fa8Fpmlvorlvorlvorlvorp9rgap9Abbbaradfgraaa8Fa8FpmwDqkwDqkwDqkwDqkp9rgap9Abbbaradfgraaa8Fa8FpmxmPsxmPsxmPsxmPsp9rgap9AbbbaradfhraoczfgoaQ6mbkka8Aclfg8Aad6mbkdnaCad2goTmbaOavcjdfao;8qbbkdnammbavavcjdfaCcufad2fad;8qbbkaCaHfhHc9:hoaAhPaAmbxlkkaeTmbaDalfhrcbhocuhlinaralaD9RglfaD6mdasaeao9Raoasfae6Eaofgoae6mbkaial9RhPkcbc99axaP9RakSEhoxekc9:hokavcj;kbf8Kjjjjbaokwbz:bjjjbkNsezu8Jjjjjbc;ae9Rgv8Kjjjjbc9:hodnalaeci9UgrcHf6mbcuhoaiRbbgwc;WeGc;Ge9hmbawcsGgDce0mbavc;abfcFecje;8kbav9cu83iUav9cu83i8Wav9cu83iyav9cu83iaav9cu83iKav9cu83izav9cu83iwav9cu83ibaialfc9WfhqaicefgwarfhldnaeTmbcmcsaDceSEhkcbhxcbhmcbhrcbhicbhoindnalaq9nmbc9:hoxikdndnawRbbgDc;Ve0mbavc;abfaoaDcu7gPcl4fcsGcitfgsydlhzasydbhHdndnaDcsGgsak9pmbavaiaPfcsGcdtfydbaxasEhDaxasTgOfhxxekdndnascsSmbcehOasc987asamffcefhDxekalcefhDal8SbbgscFeGhPdndnascu9mmbaDhlxekalcvfhlaPcFbGhPcrhsdninaD8SbbgOcFbGastaPVhPaOcu9kmeaDcefhDascrfgsc8J9hmbxdkkaDcefhlkcehOaPce4cbaPceG9R7amfhDkaDhmkavc;abfaocitfgsaDBdbasazBdlavaicdtfaDBdbavc;abfaocefcsGcitfgsaHBdbasaDBdlaocdfhoaOaifhidnadcd9hmbabarcetfgsaH87ebasclfaD87ebascdfaz87ebxdkabarcdtfgsaHBdbascwfaDBdbasclfazBdbxekdnaDcpe0mbavaiaqaDcsGfRbbgscl4gP9RcsGcdtfydbaxcefgOaPEhDavaias9RcsGcdtfydbaOaPTgzfgOascsGgPEhsaPThPdndnadcd9hmbabarcetfgHax87ebaHclfas87ebaHcdfaD87ebxekabarcdtfgHaxBdbaHcwfasBdbaHclfaDBdbkavaicdtfaxBdbavc;abfaocitfgHaDBdbaHaxBdlavaicefgicsGcdtfaDBdbavc;abfaocefcsGcitfgHasBdbaHaDBdlavaiazfgicsGcdtfasBdbavc;abfaocdfcsGcitfgDaxBdbaDasBdlaocifhoaiaPfhiaOaPfhxxekaxcbalRbbgsEgHaDc;:eSgDfhOascsGhAdndnascl4gCmbaOcefhzxekaOhzavaiaC9RcsGcdtfydbhOkdndnaAmbazcefhxxekazhxavaias9RcsGcdtfydbhzkdndnaDTmbalcefhDxekalcdfhDal8SbegPcFeGhsdnaPcu9kmbalcofhHascFbGhscrhldninaD8SbbgPcFbGaltasVhsaPcu9kmeaDcefhDalcrfglc8J9hmbkaHhDxekaDcefhDkasce4cbasceG9R7amfgmhHkdndnaCcsSmbaDhsxekaDcefhsaD8SbbglcFeGhPdnalcu9kmbaDcvfhOaPcFbGhPcrhldninas8SbbgDcFbGaltaPVhPaDcu9kmeascefhsalcrfglc8J9hmbkaOhsxekascefhskaPce4cbaPceG9R7amfgmhOkdndnaAcsSmbashlxekascefhlas8SbbgDcFeGhPdnaDcu9kmbascvfhzaPcFbGhPcrhDdninal8SbbgscFbGaDtaPVhPascu9kmealcefhlaDcrfgDc8J9hmbkazhlxekalcefhlkaPce4cbaPceG9R7amfgmhzkdndnadcd9hmbabarcetfgDaH87ebaDclfaz87ebaDcdfaO87ebxekabarcdtfgDaHBdbaDcwfazBdbaDclfaOBdbkavc;abfaocitfgDaOBdbaDaHBdlavaicdtfaHBdbavc;abfaocefcsGcitfgDazBdbaDaOBdlavaicefgicsGcdtfaOBdbavc;abfaocdfcsGcitfgDaHBdbaDazBdlavaiaCTaCcsSVfgicsGcdtfazBdbaiaATaAcsSVfhiaocifhokawcefhwaocsGhoaicsGhiarcifgrae6mbkkcbc99alaqSEhokavc;aef8Kjjjjbaok:clevu8Jjjjjbcz9Rhvdnalaecvf9pmbc9:skdnaiRbbc;:eGc;qeSmbcuskav9cb83iwaicefhoaialfc98fhrdnaeTmbdnadcdSmbcbhwindnaoar6mbc9:skaocefhlao8SbbgicFeGhddndnaicu9mmbalhoxekaocvfhoadcFbGhdcrhidninal8SbbgDcFbGaitadVhdaDcu9kmealcefhlaicrfgic8J9hmbxdkkalcefhokabawcdtfadc8Etc8F91adcd47avcwfadceGcdtVglydbfgiBdbalaiBdbawcefgwae9hmbxdkkcbhwindnaoar6mbc9:skaocefhlao8SbbgicFeGhddndnaicu9mmbalhoxekaocvfhoadcFbGhdcrhidninal8SbbgDcFbGaitadVhdaDcu9kmealcefhlaicrfgic8J9hmbxdkkalcefhokabawcetfadc8Etc8F91adcd47avcwfadceGcdtVglydbfgi87ebalaiBdbawcefgwae9hmbkkcbc99aoarSEk;Toio97eue97aec98Ghedndnadcl9hmbaeTmecbhdinababpbbbgicKp:RecKp:Sep;6eglaicwp:RecKp:Sep;6ealp;Geaiczp:RecKp:Sep;6egvp;Gep;Kep;Legopxbbbbbbbbbbbbbbbbp:2egralpxbbbjbbbjbbbjbbbjgwp9op9rp;Keglpxbb;:9cbb;:9cbb;:9cbb;:9calalp;Meaoaop;Meavaravawp9op9rp;Keglalp;Mep;Kep;Kep;Jep;Negvp;Mepxbbn0bbn0bbn0bbn0grp;KepxFbbbFbbbFbbbFbbbp9oaipxbbbFbbbFbbbFbbbFp9op9qalavp;Mearp;Kecwp:RepxbFbbbFbbbFbbbFbbp9op9qaoavp;Mearp;Keczp:RepxbbFbbbFbbbFbbbFbp9op9qpkbbabczfhbadclfgdae6mbxdkkaeTmbcbhdinabczfgDaDpbbbgipxbbbbbbFFbbbbbbFFgwp9oabpbbbgoaipmbediwDqkzHOAKY8AEgvczp:Reczp:Sep;6eglaoaipmlvorxmPsCXQL358E8FpxFubbFubbFubbFubbp9op;6eavczp:Sep;6egvp;Gealp;Gep;Kep;Legipxbbbbbbbbbbbbbbbbp:2egralpxbbbjbbbjbbbjbbbjgqp9op9rp;Keglpxb;:FSb;:FSb;:FSb;:FSalalp;Meaiaip;Meavaravaqp9op9rp;Keglalp;Mep;Kep;Kep;Jep;Negvp;Mepxbbn0bbn0bbn0bbn0grp;KepxFFbbFFbbFFbbFFbbp9oaiavp;Mearp;Keczp:Rep9qgialavp;Mearp;KepxFFbbFFbbFFbbFFbbp9oglpmwDKYqk8AExm35Ps8E8Fp9qpkbbabaoawp9oaialpmbezHdiOAlvCXorQLp9qpkbbabcafhbadclfgdae6mbkkk;2ileue97euo97dnaec98GgiTmbcbheinabcKfpx:ji:1S:ji:1S:ji:1S:ji:1SabpbbbglabczfgvpbbbgopmlvorxmPsCXQL358E8Fgrczp:Segwpxibbbibbbibbbibbbp9qp;6egDp;NegqaDaDp;MegDaDp;KealaopmbediwDqkzHOAKY8AEgDczp:Reczp:Sep;6eglalp;MeaDczp:Sep;6egoaop;Mearczp:Reczp:Sep;6egrarp;Mep;Kep;Kep;Lepxbbbbbbbbbbbbbbbbp:4ep;Jep;Mepxbbn0bbn0bbn0bbn0gDp;KepxFFbbFFbbFFbbFFbbgkp9oaqaop;MeaDp;Keczp:Rep9qgoaqalp;MeaDp;Keakp9oaqarp;MeaDp;Keczp:Rep9qgDpmwDKYqk8AExm35Ps8E8Fglp5eawclp:RegqpEi:T:j83ibavalp5baqpEd:T:j83ibabcwfaoaDpmbezHdiOAlvCXorQLgDp5eaqpEe:T:j83ibabaDp5baqpEb:T:j83ibabcafhbaeclfgeai6mbkkkuee97dnadcd4ae2c98GgeTmbcbhdinababpbbbgicwp:Recwp:Sep;6eaicep:SepxbbjFbbjFbbjFbbjFp9opxbbjZbbjZbbjZbbjZp:Uep;Mepkbbabczfhbadclfgdae6mbkkk:Sodw97euaec98Ghedndnadcl9hmbaeTmecbhdinabpxbbuJbbuJbbuJbbuJabpbbbgicKp:TeglaicYp:Tep9qgvcdp:Teavp9qgvclp:Teavp9qgop;6ep;Negvaicwp:RecKp:SegraipxFbbbFbbbFbbbFbbbgwp9ogDp:Uep;6ep;Mepxbbn0bbn0bbn0bbn0gqp;Kecwp:RepxbFbbbFbbbFbbbFbbp9oavaDarp:Xeaiczp:RecKp:Segip:Uep;6ep;Meaqp;Keawp9op9qavaDaraip:Uep:Xep;6ep;Meaqp;Keczp:RepxbbFbbbFbbbFbbbFbp9op9qavaoalcep:Rep9oalpxebbbebbbebbbebbbp9op9qp;6ep;Meaqp;KecKp:Rep9qpkbbabczfhbadclfgdae6mbxdkkaeTmbcbhdinabczfgkpxbFu9hbFu9hbFu9hbFu9habpbbbglakpbbbgrpmlvorxmPsCXQL358E8Fgvczp:TegqavcHp:Tep9qgicdp:Teaip9qgiclp:Teaip9qgicwp:Teaip9qgop;6ep;NegialarpmbediwDqkzHOAKY8AEgDpxFFbbFFbbFFbbFFbbglp9ograDczp:Segwp:Ueavczp:Reczp:SegDp:Xep;6ep;Mepxbbn0bbn0bbn0bbn0gvp;Kealp9oaiarawaDp:Uep:Xep;6ep;Meavp;Keczp:Rep9qgwaiaoaqcep:Rep9oaqpxebbbebbbebbbebbbp9op9qp;6ep;Meavp;Keczp:ReaiaDarp:Uep;6ep;Meavp;Kealp9op9qgipmwDKYqk8AExm35Ps8E8FpkbbabawaipmbezHdiOAlvCXorQLpkbbabcafhbadclfgdae6mbkkk9teiucbcbydj:G:cjbgeabcifc98GfgbBdj:G:cjbdndnabZbcztgd9nmbcuhiabad9RcFFifcz4nbcuSmekaehikaikkxebcj:Gdklz:zbb",t=new Uint8Array([0,97,115,109,1,0,0,0,1,4,1,96,0,0,3,3,2,0,0,5,3,1,0,1,12,1,0,10,22,2,12,0,65,0,65,0,65,0,252,10,0,0,11,7,0,65,0,253,15,26,11]),n=new Uint8Array([32,0,65,2,1,106,34,33,3,128,11,4,13,64,6,253,10,7,15,116,127,5,8,12,40,16,19,54,20,9,27,255,113,17,42,67,24,23,146,148,18,14,22,45,70,69,56,114,101,21,25,63,75,136,108,28,118,29,73,115]);if(typeof WebAssembly!="object")return{supported:!1};var s=WebAssembly.validate(t)?o(e):o(i),r,a=WebAssembly.instantiate(s,{}).then(function(p){r=p.instance,r.exports.__wasm_call_ctors()});function o(p){for(var v=new Uint8Array(p.length),S=0;S<p.length;++S){var x=p.charCodeAt(S);v[S]=x>96?x-97:x>64?x-39:x+4}for(var M=0,S=0;S<p.length;++S)v[M++]=v[S]<60?n[v[S]]:(v[S]-60)*64+v[++S];return v.buffer.slice(0,M)}function l(p,v,S,x,M,w,R){var y=p.exports.sbrk,E=x+3&-4,T=y(E*M),P=y(w.length),D=new Uint8Array(p.exports.memory.buffer);D.set(w,P);var B=v(T,x,M,P,w.length);if(B==0&&R&&R(T,E,M),S.set(D.subarray(T,T+x*M)),y(T-y(0)),B!=0)throw new Error("Malformed buffer data: "+B)}var c={NONE:"",OCTAHEDRAL:"meshopt_decodeFilterOct",QUATERNION:"meshopt_decodeFilterQuat",EXPONENTIAL:"meshopt_decodeFilterExp",COLOR:"meshopt_decodeFilterColor"},h={ATTRIBUTES:"meshopt_decodeVertexBuffer",TRIANGLES:"meshopt_decodeIndexBuffer",INDICES:"meshopt_decodeIndexSequence"},u=[],d=0;function f(p){var v={object:new Worker(p),pending:0,requests:{}};return v.object.onmessage=function(S){var x=S.data;v.pending-=x.count,v.requests[x.id][x.action](x.value),delete v.requests[x.id]},v}function m(p){for(var v="self.ready = WebAssembly.instantiate(new Uint8Array(["+new Uint8Array(s)+"]), {}).then(function(result) { result.instance.exports.__wasm_call_ctors(); return result.instance; });self.onmessage = "+g.name+";"+l.toString()+g.toString(),S=new Blob([v],{type:"text/javascript"}),x=URL.createObjectURL(S),M=u.length;M<p;++M)u[M]=f(x);for(var M=p;M<u.length;++M)u[M].object.postMessage({});u.length=p,URL.revokeObjectURL(x)}function b(p,v,S,x,M){for(var w=u[0],R=1;R<u.length;++R)u[R].pending<w.pending&&(w=u[R]);return new Promise(function(y,E){var T=new Uint8Array(S),P=++d;w.pending+=p,w.requests[P]={resolve:y,reject:E},w.object.postMessage({id:P,count:p,size:v,source:T,mode:x,filter:M},[T.buffer])})}function g(p){var v=p.data;self.ready.then(function(S){if(!v.id)return self.close();try{var x=new Uint8Array(v.count*v.size);l(S,S.exports[v.mode],x,v.count,v.size,v.source,S.exports[v.filter]),self.postMessage({id:v.id,count:v.count,action:"resolve",value:x},[x.buffer])}catch(M){self.postMessage({id:v.id,count:v.count,action:"reject",value:M})}})}return{ready:a,supported:!0,useWorkers:function(p){m(p)},decodeVertexBuffer:function(p,v,S,x,M){l(r,r.exports.meshopt_decodeVertexBuffer,p,v,S,x,r.exports[c[M]])},decodeIndexBuffer:function(p,v,S,x){l(r,r.exports.meshopt_decodeIndexBuffer,p,v,S,x)},decodeIndexSequence:function(p,v,S,x){l(r,r.exports.meshopt_decodeIndexSequence,p,v,S,x)},decodeGltfBuffer:function(p,v,S,x,M,w){l(r,r.exports[h[M]],p,v,S,x,r.exports[c[w]])},decodeGltfBufferAsync:function(p,v,S,x,M){return u.length>0?b(p,v,S,h[x],c[M]):a.then(function(){var w=new Uint8Array(p*v);return l(r,r.exports[h[x]],w,p,v,S,r.exports[c[M]]),w})}}})();async function zv(i,e){let t=i.scene.userData.exteriorPaint;if(!t)return;let n=new Set;i.scene.traverse(a=>{if(a instanceof dt)for(let o of Array.isArray(a.material)?a.material:[a.material])o instanceof an&&o.userData.exteriorPaintMask&&n.add(o)});let s=new rt(t.neutral),r=new Map;for(let a of n){let o=a.userData.exteriorPaintTexture??t.texture;if(!r.has(o)){let c=await i.parser.getDependency("texture",o);if(!c)throw Error("Exterior camouflage unavailable");c.colorSpace=Kt,c.wrapS=c.wrapT=mi,c.needsUpdate=!0,e.add(c),r.set(o,c)}let l=r.get(o);a.customProgramCacheKey=()=>"exterior-camouflage-v1",a.onBeforeCompile=c=>{c.uniforms.exteriorTile={value:l},c.uniforms.exteriorNeutral={value:s},c.uniforms.exteriorTiling={value:t.repeatsPerMeter};let h=`varying vec3 vExteriorPosition;
varying vec3 vExteriorNormal;
`;c.vertexShader=h+c.vertexShader.replace("#include <worldpos_vertex>",`#include <worldpos_vertex>
        vExteriorPosition = (modelMatrix * vec4(transformed, 1.0)).xyz;
        vExteriorNormal = inverseTransformDirection(transformedNormal, viewMatrix);`),c.fragmentShader=h+`uniform sampler2D exteriorTile;
uniform vec3 exteriorNeutral;
uniform float exteriorTiling;
`+c.fragmentShader.replace("#include <map_fragment>",`#include <map_fragment>
          vec3 w = pow(abs(normalize(vExteriorNormal)), vec3(6.0));
          w /= max(dot(w, vec3(1.0)), 0.00001);
          vec3 p = vExteriorPosition * exteriorTiling;
          vec3 colour = texture2D(exteriorTile, p.zy).rgb * w.x
                      + texture2D(exteriorTile, p.xz).rgb * w.y
                      + texture2D(exteriorTile, p.xy).rgb * w.z;
          float coverage = clamp((diffuseColor.a * 255.0 - 128.0) / 127.0, 0.0, 1.0);
          diffuseColor.rgb *= mix(vec3(1.0), colour / exteriorNeutral, coverage);
          diffuseColor.a = 1.0;`)}}}function Gv(i,e){let t=new Set;i.traverse(n=>{if(n instanceof dt){n.geometry.dispose();for(let s of Array.isArray(n.material)?n.material:[n.material])t.add(s)}});for(let n of t){for(let s of Object.values(n))s instanceof rn&&!s.isRenderTargetTexture&&e.add(s);n.dispose()}for(let n of e)n.dispose(),typeof ImageBitmap<"u"&&n.source.data instanceof ImageBitmap&&n.source.data.close()}async function Mp(i,e){let t=await fetch(i,{signal:e});if(!t.ok)throw Error("Exterior unavailable");let n=await t.arrayBuffer();e.throwIfAborted();let s=new wr,r=()=>s.abort();e.addEventListener("abort",r,{once:!0});let a=!1;s.onError=()=>{a=!0};try{let o=await new ul(s).setMeshoptDecoder(yp).parseAsync(n,new URL(".",t.url).href),l=new Set,c=()=>Gv(o.scene,l);try{if(e.throwIfAborted(),await zv(o,l),e.throwIfAborted(),a)throw Error("Exterior texture unavailable");return{model:o.scene,dispose:c}}catch(h){throw c(),h}}finally{e.removeEventListener("abort",r)}}var Sp=fp;function wp(i,e,t,n,s,r){let a="",o=!1,l,c,h,u;function d(){if(!o||!u||u.isEmpty())return;s.updateMatrixWorld();let p=new z().setFromMatrixColumn(s.matrixWorld,0),v=new z().setFromMatrixColumn(s.matrixWorld,1),S=new z().setFromMatrixColumn(s.matrixWorld,2),x=u.getSize(new z),M=u.min.clone().add(new z(x.x*.43,x.y*.32,x.z*.5)),w=Math.tan(ks.degToRad(s.getEffectiveFOV()/2)),R=r.minDistance;for(let y of[u.min.x,u.max.x])for(let E of[u.min.y,u.max.y])for(let T of[u.min.z,u.max.z]){let P=new z(y,E,T).sub(M),D=Math.abs(P.dot(p))/(w*s.aspect),B=Math.abs(P.dot(v))/w;R=Math.max(R,P.dot(S)+1.04*Math.max(D,B))}r.maxDistance=Math.max(r.maxDistance,R),r.target.copy(M),s.position.copy(M).addScaledVector(S,R),r.update()}function f(){let p=o&&!!c;c&&(c.model.visible=p),t.visible=!p,p?n.dataset.exterior=a:delete n.dataset.exterior}function m(){l?.abort(),u=void 0,c&&(i.remove(c.model),c.dispose(),c=void 0),f()}function b(){if(!h){let p=new hl,v=new Or(e);try{h=v.fromScene(p,.04)}finally{p.dispose(),v.dispose()}}return h.texture}async function g(p,v){let S=await Mp("/shot/exterior/"+p,v);if(v.aborted){S.dispose();return}try{let x=b();S.model.traverse(M=>{if(M instanceof dt)for(let w of Array.isArray(M.material)?M.material:[M.material])w.isMeshStandardMaterial&&(w.envMap=x,w.envMapIntensity=.55)})}catch(x){throw S.dispose(),x}c=S,i.add(S.model),u=new Cn().setFromObject(S.model),f(),d()}return{frame:d,update(p,v){if(o=v,p!==a&&(m(),a=p,l=void 0),o&&!l&&Sp[p]){l=new AbortController;let S=l.signal;g(Sp[p],S).catch(x=>{S.aborted||console.warn("Vehicle exterior unavailable:",p,x)})}f()},dispose(){m(),h?.dispose()}}}import{C as jv}from"./chevron-down-CfwntxyU.js";import{S as qv}from"./shield-check-DeB1uLjt.js";import{P as Xv}from"./play-DVM-DT0m.js";import{R as Kv}from"./rotate-ccw-MUD0MNYp.js";var Yv=[["path",{d:"M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49",key:"ct8e1f"}],["path",{d:"M14.084 14.158a3 3 0 0 1-4.242-4.242",key:"151rxh"}],["path",{d:"M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143",key:"13bj9a"}],["path",{d:"m2 2 20 20",key:"1ooewy"}]],Jv=ju("eye-off",Yv),Zv=[["path",{d:"M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0",key:"1nclc0"}],["circle",{cx:"12",cy:"12",r:"3",key:"1v7zrd"}]],$v=ju("eye",Zv),Qv=[["path",{d:"m17 2 4 4-4 4",key:"nntrym"}],["path",{d:"M3 11v-1a4 4 0 0 1 4-4h14",key:"84bu3i"}],["path",{d:"m7 22-4-4 4-4",key:"1wqhfi"}],["path",{d:"M21 13v1a4 4 0 0 1-4 4H3",key:"1rx37r"}]],ey=ju("repeat",Qv);function qu(i,e,t,n){return/^gun_(?:mask|trunnion)/.test(i)?"mantlet":e?t[0]>.25?"turretFront":t[1]>.7?"turretRoof":t[0]<-.5?"turretRear":"turretSide":t[0]>.1&&n[0]>0?t[1]>=0?"hullUpper":"hullLower":t[0]<-.3&&n[0]<0?"hullRear":t[1]>.7?"hullRoof":t[1]<-.7?"hullFloor":"hullSide"}function ty(i){let e=[],t=[],n=[];for(let s of i.parts){let r=d=>[s.v[d*3]/1e3,s.v[d*3+1]/1e3,s.v[d*3+2]/1e3];if(s.e){let d=s.v.length/3,f=[0,0,0];for(let M=0;M<d;M++){let w=r(M);f[0]+=w[0]/d,f[1]+=w[1]/d,f[2]+=w[2]/d}let m=[],b=[1/0,1/0,1/0],g=[-1/0,-1/0,-1/0];for(let M=0;M<s.i.length;M+=3){let w=[r(s.i[M]),r(s.i[M+1]),r(s.i[M+2])];for(let y of w)for(let E=0;E<3;E++)b[E]=Math.min(b[E],y[E]),g[E]=Math.max(g[E],y[E]);let R=$t(`${s.n}#${M/3}`,"hullSide",s.t?"turret":"hull",w,f);Number.isFinite(R.normal[0])&&m.push(R)}let[p,v,S,x]=s.e;n.push({part:s.n,name:s.ec??"ERA",k:S?Math.min(p,S):p,c:x?Math.min(v,x):v,min:b,max:g,plates:m})}if(s.g!=="armor"){t.push({part:s});continue}let a=s.v.length/3,o=[0,0,0];for(let d=0;d<a;d++){let f=r(d);o[0]+=f[0]/a,o[1]+=f[1]/a,o[2]+=f[2]/a}let l=[],c=[],h=[1/0,1/0,1/0],u=[-1/0,-1/0,-1/0];for(let d=0;d<s.i.length;d+=3){let f=[r(s.i[d]),r(s.i[d+1]),r(s.i[d+2])];for(let g of f)for(let p=0;p<3;p++)h[p]=Math.min(h[p],g[p]),u[p]=Math.max(u[p],g[p]);let m=$t(`${s.n}#${d/3}`,"hullSide",s.t?"turret":"hull",f,o),b=Number.isFinite(m.normal[0])?qu(s.n,!!s.t,m.normal,[(f[0][0]+f[1][0]+f[2][0])/3,0,0]):"hullSide";c.push(b),Number.isFinite(m.normal[0])&&l.push({...m,zone:b})}e.push({min:h,max:u,plates:l,thickness:s.a??10,liner:!!s.l}),t.push({part:s,zones:c})}return{surface:e,display:t,era:n}}var Ei={hullUpper:"\u8F66\u4F53\u4E0A\u9996",hullLower:"\u8F66\u4F53\u4E0B\u9996",hullSide:"\u8F66\u4F53\u4FA7\u9762",hullRear:"\u8F66\u4F53\u540E\u90E8",hullRoof:"\u8F66\u4F53\u9876\u90E8",hullFloor:"\u8F66\u4F53\u5E95\u90E8",turretFront:"\u70AE\u5854\u6B63\u9762",turretSide:"\u70AE\u5854\u4FA7\u9762",turretRear:"\u70AE\u5854\u540E\u90E8",turretRoof:"\u70AE\u5854\u9876\u90E8",mantlet:"\u9632\u76FE"},yl={driver:"\u9A7E\u9A76\u5458",gunner:"\u70AE\u624B",commander:"\u8F66\u957F",loader:"\u88C5\u586B\u624B",machine_gunner:"\u673A\u67AA\u624B",radio_operator:"\u65E0\u7EBF\u7535\u5458"},Hr=(i,e)=>[i[0]-e[0],i[1]-e[1],i[2]-e[2]],bn=i=>{let e=Math.hypot(...i)||1;return[i[0]/e,i[1]/e,i[2]/e]},On=(i,e,t)=>Math.min(t,Math.max(e,i)),Tp=i=>i*Math.PI/180;function $t(i,e,t,n,s){let r=[0,0,0];n.forEach((o,l)=>{let c=n[(l+1)%n.length];r=[r[0]+(o[1]-c[1])*(o[2]+c[2]),r[1]+(o[2]-c[2])*(o[0]+c[0]),r[2]+(o[0]-c[0])*(o[1]+c[1])]}),r=bn(r);let a=Hr(s,n[0]);return r[0]*a[0]+r[1]*a[1]+r[2]*a[2]>0&&(r=[-r[0],-r[1],-r[2]]),{id:i,zone:e,part:t,points:n,normal:r}}function wn(i,e,t,n,s,r,a,o={}){let l=s.map(c=>c/2);return{id:i,kind:e,label:t,min:Hr(n,l),max:[n[0]+l[0],n[1]+l[1],n[2]+l[2]],hp:r,absorb:a,...o}}var ny=[[/tiger_ii|tiger_2|kingtiger|vk_4502|pzkpfw_vi_ausf_b/,50,50],[/pzkpfw_vi_ausf_[eh]|_tiger_e|tiger_h1|tiger_ausf/,10,25],[/panther/,55,55],[/jgdpz_iv|jagdpanzer_iv/,50,45],[/pzkpfw_iv_|panzer_iv|pz_iv|flakpanzer_iv/,10,15],[/pzkpfw_iii_|pz_iii/,10,20],[/_t_34/,60,53],[/_kv_1/,25,30],[/_is_2/,60,30],[/m4a\d|m4_sherman|sherman/,56,45],[/m26_|m46_|pershing/,46,53],[/m47_|m48|m60/,60,53],[/_t_54|_t_55|_t_62|type_59|type_69/,60,55],[/_t_64|_t_72|_t_80|_t_90|cn_.*type_9[69]|ztz9[69]/,68,60],[/leopard_1|leopard_a1|leopard_c2|leopard_as1/,60,55],[/leopard_2|strv_12[12]|pz87/,82,50],[/m1_abrams|m1a1|m1a2|m1ip|m1_kvt|_m1_/,82,50],[/centurion|olifant|sho_t|strv_10[1-5]/,57,45],[/churchill/,20,20]];function xl(i,e){let t=e?.hullProfile?.points;if(t&&t.length>=3){let c={len:0,deg:0},h={len:0,deg:0};if(t.forEach((u,d)=>{let f=t[(d+1)%t.length],m=f[0]-u[0],b=f[1]-u[1],g=Math.hypot(m,b),p=b/g,v=-m/g,S=Math.acos(Math.min(1,Math.abs(p)))*180/Math.PI;p>.1&&v>=0&&g>c.len&&(c={len:g,deg:S}),p>.1&&v<0&&S<75&&g>h.len&&(h={len:g,deg:S})}),c.len)return{upper:Math.round(c.deg),lower:Math.round(h.len?h.deg:c.deg),source:"measured"}}let n=e?.zones.hullUpper?.angle,s=e?.zones.hullLower?.angle;if(n!==void 0)return{upper:Math.round(n),lower:Math.round(s??n),source:"measured"};let r=ny.find(([c])=>c.test(i.id));if(r)return{upper:r[1],lower:r[2],source:"reference"};if((i.armor.turretFront?.layers.length??0)>1||(i.armor.hullUpper?.layers.length??0)>1||i.autoloader||Object.keys(i.era).length>0)return{upper:66,lower:55,source:"rank"};let a=i.rank??3,o=[10,10,30,45,50,55,60,62,64][Math.min(a,8)],l=[10,10,25,40,45,50,50,50,50][Math.min(a,8)];return{upper:o,lower:l,source:"rank"}}function iy(i,e=xl(i),t,n){let s=i.mass||30,r=t?.hull,a=r?r.max[0]-r.min[0]:On(3.8+s*.065,4.2,8),o=r?r.max[2]-r.min[2]:On(2.3+s*.02,2.4,3.7),l=r?r.max[1]-r.min[1]:On(.95+s*.009,1,1.6),c=r?r.min[1]:.45,h=c+l,u=-a/2,d=a/2,f=o/2,m=Tp(On(e.upper,0,85)),b=Tp(On(e.lower,0,70)),g=Math.tan(m),p=Math.tan(b),v=h-a*.25/Math.max(g,1e-6),S=c+a*.2/Math.max(p,1e-6),x=On(c+l*.42,c+.1,h-.05),[M,w]=v<=S?[On(x,v,S),On(x,v,S)]:[On(S,c+.1,h-.1),On(v,c+.1,h-.05)],R=w,y=d-(h-w)*g,E=d-(M-c)*p,T=W=>W>=w?d-(W-w)*g:W<=M?d-(M-W)*p:d,P=u+.12,D=[0,(c+h)/2,0],B=W=>w-M>.01?[[d,M,W],[d,w,W]]:[[d,R,W]],L=W=>[[E,c,W],...B(W),[y,h,W],[P,h,W],[u,c+.25,W],[u+.25,c,W]],U=[$t("ufp","hullUpper","hull",[[d,R,f],[d,R,-f],[y,h,-f],[y,h,f]],D),$t("lfp","hullLower","hull",[[d,M,f],[E,c,f],[E,c,-f],[d,M,-f]],D),$t("side-l","hullSide","hull",L(f),D),$t("side-r","hullSide","hull",L(-f),D),$t("roof","hullRoof","hull",[[y,h,f],[y,h,-f],[P,h,-f],[P,h,f]],D),$t("rear","hullRear","hull",[[P,h,f],[P,h,-f],[u,c+.25,-f],[u,c+.25,f]],D),$t("rear-low","hullRear","hull",[[u,c+.25,f],[u,c+.25,-f],[u+.25,c,-f],[u+.25,c,f]],D),$t("floor","hullFloor","hull",[[E,c,f],[u+.25,c,f],[u+.25,c,-f],[E,c,-f]],D)];w-M>.01&&U.push($t("nose","hullLower","hull",[[d,M,f],[d,M,-f],[d,w,-f],[d,w,f]],D));let K=t?.hullProfile;if(K&&K.points.length>=3){U.length=0;let W=K.points;f=K.halfWidth,o=2*f,u=Math.min(...W.map(me=>me[0])),d=Math.max(...W.map(me=>me[0])),a=d-u,c=Math.min(...W.map(me=>me[1]));let pe=[W.reduce((me,at)=>me+at[0],0)/W.length,W.reduce((me,at)=>me+at[1],0)/W.length,0];W.forEach((me,at)=>{let tt=W[(at+1)%W.length],At=$t(`hull-${at}`,"hullSide","hull",[[me[0],me[1],f],[tt[0],tt[1],f],[tt[0],tt[1],-f],[me[0],me[1],-f]],pe),Me=At.normal,Ye=Me[0]>.1?Me[1]>=0?"hullUpper":"hullLower":Me[0]<-.1?"hullRear":Me[1]>0?"hullRoof":"hullFloor";U.push({...At,zone:Ye})});for(let[me,at]of[["l",f],["r",-f]]){let tt=[pe[0],pe[1],at];W.forEach((At,Me)=>{let Ye=W[(Me+1)%W.length];U.push({...$t(`side-${me}-${Me}`,"hullSide","hull",[tt,[At[0],At[1],at],[Ye[0],Ye[1],at]],pe),lofted:!0})})}let Z=t?.turretShape?.center[0]??0,Se=-1/0;W.forEach((me,at)=>{let tt=W[(at+1)%W.length];(me[0]-Z)*(tt[0]-Z)>0||me[0]===tt[0]||(Se=Math.max(Se,me[1]+(tt[1]-me[1])*(Z-me[0])/(tt[0]-me[0])))}),h=Number.isFinite(Se)?Se:Math.max(...W.map(me=>me[1])),y=Math.max(...W.filter(me=>me[1]>=h-.08).map(me=>me[0]))}let X=t?.turret,se=X&&X.max[1]>h+.2&&X.max[0]-X.min[0]>.8,O=se?Math.min(X.max[2]-X.min[2],o)*.92:o*.78,H=se?X.max[0]-X.min[0]:On(a*.42,1.9,3.2),ae=se?X.max[1]-h:On(.62+s*.005,.6,.95),Ae=Math.min(se?(X.min[0]+X.max[0])/2:a*.06,y-.05-H*.45),we=h+ae,je=O*.22,Ve=Ae+H*.45,ht=Ae-H*(se?.55:i.bustle?.75:.5),ie=h-.12,fe=[[Ve,ie,O*.24],[Ve-je,ie,O/2],[ht,ie,O/2],[ht,ie,-O/2],[Ve-je,ie,-O/2],[Ve,ie,-O*.24]],Ne=fe.reduce((W,pe)=>W+pe[0],0)/fe.length,Q=fe.map(([W,,pe])=>[Ne+(W-Ne)*.9,we,pe*.9]),te=[Ae,(h+we)/2,0],be=(W,pe,Z,Se)=>$t(Se,Z,"turret",[fe[W],fe[pe],Q[pe],Q[W]],te),Ie=t?.turretShape?.levels.filter(W=>W.r.length>=8&&Math.min(...W.r)>=.2)??[],ee=Ie.length>=2?(()=>{let[W,pe]=t.turretShape.center,Z=Ie[0].r.length,Se=Ie.map((Pe,qe)=>({y:qe===0?ie:Math.max(Pe.y,h+.05*qe),r:Pe.r})),me=(Pe,qe)=>{let et=qe%Z/Z*Math.PI*2,Oe=Se[Pe].r[qe%Z];return[W+Oe*Math.cos(et),Se[Pe].y,pe+Oe*Math.sin(et)]},at=Pe=>Pe[1]>.7?"turretRoof":Pe[0]>.6?"turretFront":Pe[0]<-.6?"turretRear":"turretSide",tt=[W,(Se[0].y+Se.at(-1).y)/2,pe];for(let Pe=0;Pe+1<Se.length;Pe++)for(let qe=0;qe<Z;qe++)for(let[et,Oe]of[[`t-${Pe}-${qe}-a`,[me(Pe,qe),me(Pe,qe+1),me(Pe+1,qe+1)]],[`t-${Pe}-${qe}-b`,[me(Pe,qe),me(Pe+1,qe+1),me(Pe+1,qe)]]]){let it=$t(et,"turretSide","turret",Oe,tt);Number.isFinite(it.normal[0])&&U.push({...it,zone:at(it.normal),lofted:!0})}let At=Se.length-1,Me=[W,Se[At].y,pe];for(let Pe=0;Pe<Z;Pe++){let qe=$t(`t-roof-${Pe}`,"turretRoof","turret",[Me,me(At,Pe),me(At,Pe+1)],tt);Number.isFinite(qe.normal[0])&&U.push({...qe,lofted:!0})}let Ye=U.filter(Pe=>Pe.lofted),Ce=(Pe,qe)=>{if(Pe[1]<Se[0].y||Pe[1]>Se[At].y-qe)return!1;let et=[W,Pe[1],pe],Oe=Hr(Pe,et),it=Math.hypot(...Oe);if(it<1e-6)return!0;let ot=[Oe[0]/it,Oe[1]/it,Oe[2]/it];for(let Ke of Ye){let wt=ot[0]*Ke.normal[0]+ot[1]*Ke.normal[1]+ot[2]*Ke.normal[2];if(Math.abs(wt)<1e-9)continue;let Mt=Hr(Ke.points[0],et),ft=(Mt[0]*Ke.normal[0]+Mt[1]*Ke.normal[1]+Mt[2]*Ke.normal[2])/wt;if(ft<=0||ft>it+qe)continue;let Ft=[et[0]+ot[0]*ft,et[1]+ot[1]*ft,et[2]+ot[2]*ft],Tt=0,on=!0;for(let Ct=0;Ct<Ke.points.length&&on;Ct++){let Qt=Hr(Ke.points[(Ct+1)%Ke.points.length],Ke.points[Ct]),en=Hr(Ft,Ke.points[Ct]),Xi=[Qt[1]*en[2]-Qt[2]*en[1],Qt[2]*en[0]-Qt[0]*en[2],Qt[0]*en[1]-Qt[1]*en[0]],Ki=Math.sign(Xi[0]*Ke.normal[0]+Xi[1]*Ke.normal[1]+Xi[2]*Ke.normal[2]);Ki!==0&&(Tt===0?Tt=Ki:Ki!==Tt&&(on=!1))}if(on)return!1}return!0},Te=(Pe,qe)=>{let et=0;for(;et+1<At&&Pe>Se[et+1].y;)et++;return Se[Math.min(et,At)].r[qe%Z]};return{scx:W,scz:pe,top:Se[At].y,contains:Ce,radiusAt:Te}})():void 0;ee||U.push(be(5,0,"turretFront","t-front"),be(0,1,"turretFront","t-cheek-l"),be(4,5,"turretFront","t-cheek-r"),be(1,2,"turretSide","t-side-l"),be(3,4,"turretSide","t-side-r"),be(2,3,"turretRear","t-rear"),$t("t-roof","turretRoof","turret",Q,te));let ue=t?.gun?(t.gun.min[1]+t.gun.max[1])/2:void 0,ce=ee&&ue!==void 0?On(ue,h+.1,ee.top-.1):h+ae*.5,re=ee?ee.scx+ee.radiusAt(ce,0)-.12:fe[0][0]+.12,ve=ee?.5:O*.2,De=ee?Math.min(.45,(ee.top-h)*.6):ae*.55,ye=ve/2,Be=re+.18,$e=[re,ce,0];U.push($t("mantlet","mantlet","turret",[[Be,ce-De/2,ye],[Be,ce-De/2,-ye],[Be,ce+De/2,-ye],[Be,ce+De/2,ye]],$e),$t("mantlet-top","mantlet","turret",[[Be,ce+De/2,ye],[Be,ce+De/2,-ye],[re,ce+De/2,-ye],[re,ce+De/2,ye]],$e),$t("mantlet-l","mantlet","turret",[[Be,ce-De/2,ye],[Be,ce+De/2,ye],[re,ce+De/2,ye],[re,ce-De/2,ye]],$e),$t("mantlet-r","mantlet","turret",[[Be,ce-De/2,-ye],[Be,ce+De/2,-ye],[re,ce+De/2,-ye],[re,ce-De/2,-ye]],$e));let F=[],mt=[...i.crew],ct=W=>mt.includes(W),I=[.55,.85,.55],_=c+.5,C=h+.05,N=i.autoloader||!ct("machine_gunner")&&!ct("radio_operator")?i.autoloader?0:f*.35:f*.45,V=Math.min(T(_+I[1]/2),T(_-I[1]/2))-I[0]/2-.12,Y=(W,pe,Z)=>F.push(wn(`crew-${W}-${Z}`,"crew",yl[W]??W,pe,I,100,8,{role:W})),$=new Set,J=mt.filter(W=>{let pe=["driver","gunner","commander","loader"].includes(W)&&!$.has(W);return $.add(W),!pe});ct("driver")&&Y("driver",[V,_,N],0),J.forEach((W,pe)=>Y(W,[V-Math.ceil(pe/2)*.75,_,pe%2?f*.45:-f*.45],pe)),ct("gunner")&&Y("gunner",[Ae+.25,C+.1,i.autoloader?-O*.22:O*.22],0),ct("commander")&&Y("commander",[Ae-.45,C+.25,i.autoloader?O*.22:O*.24],0),ct("loader")&&Y("loader",[Ae-.05,C+.05,-O*.24],0);let oe=a*.27;if(F.push(wn("engine","engine","\u53D1\u52A8\u673A",[u+oe/2+.55,c+l*.42,0],[oe,l*.6,o*.55],120,40),wn("transmission","transmission","\u4F20\u52A8\u88C5\u7F6E",[u+.32,c+l*.3,0],[.4,l*.45,o*.7],120,40),wn("breech","breech","\u70AE\u95E9",[re-.5,ce,0],[.9,.3,.3],150,60),wn("turret-drive","turretDrive","\u70AE\u5854\u9A71\u52A8\u88C5\u7F6E",[Ae+.1,C-.05,O*.33],[.3,.25,.25],60,10),wn("fcs","fcs","\u706B\u63A7\u7CFB\u7EDF",[Ae+.55,C+.35,O*.3],[.25,.25,.25],50,5),wn("radio","radio","\u7535\u53F0",[Ae-.7,C+.1,O*.33],[.3,.3,.25],40,5),wn("fuel-front","fuel","\u524D\u90E8\u6CB9\u7BB1",[V+.05,c+l*.45,(i.autoloader,-f*.55)],[.6,l*.6,o*.25],150,20),wn("fuel-l","fuel","\u5DE6\u4FA7\u6CB9\u7BB1",[u+oe+.9,c+l*.6,f*.82],[.9,l*.45,.3],150,20),wn("fuel-r","fuel","\u53F3\u4FA7\u6CB9\u7BB1",[u+oe+.9,c+l*.6,-f*.82],[.9,l*.45,.3],150,20)),i.autoloader?(F.push(wn("ammo-carousel","ammo","\u81EA\u52A8\u88C5\u5F39\u673A\u5F39\u836F",[Ae,c+.17,0],[1.7,.24,1.7],60,5)),F.push(wn("ammo-hull","ammo","\u8F66\u4F53\u524D\u90E8\u5F39\u836F",[V-.05,c+l*.5,f*.55],[.5,l*.55,o*.22],60,5))):(i.bustle&&F.push(wn("ammo-bustle","ammo",i.blowout?"\u70AE\u5854\u5C3E\u8231\u5F39\u836F\uFF08\u5E26\u6CC4\u538B\u677F\uFF09":"\u70AE\u5854\u5C3E\u8231\u5F39\u836F",[ht+.4,C+.25,0],[.55,.45,O*.75],60,5,{blowout:i.blowout})),F.push(wn("ammo-hull","ammo","\u8F66\u4F53\u5F39\u836F\u67B6",[V-.05,c+l*.5,i.loader&&!J.length?-f*.5:f*.1],[.5,l*.55,o*.22],60,5)),i.bustle||(F.push(wn("ammo-side-l","ammo","\u5DE6\u4FA7\u5F39\u836F\u67B6",[Ae-.2,c+l*.55,f*.78],[1.1,l*.5,.3],60,5)),F.push(wn("ammo-floor","ammo","\u5E95\u90E8\u5F39\u836F\u67B6",[Ae+.1,c+.15,-f*.15],[1,.2,.9],60,5)))),t?.layout.length){F.length=0;let W={crew:["",100,8],ammo:["\u5F39\u836F\u67B6",60,5],fuel:["\u6CB9\u7BB1",150,20],engine:["\u53D1\u52A8\u673A",120,40],transmission:["\u4F20\u52A8\u88C5\u7F6E",120,40],breech:["\u70AE\u95E9",150,60],turretDrive:["\u70AE\u5854\u9A71\u52A8\u88C5\u7F6E",60,10],fcs:["\u706B\u63A7\u7CFB\u7EDF",50,5],radio:["\u7535\u53F0",40,5]},pe={};for(let Z of t.layout){let Se=Z.role??Z.kind,me=(pe[Se]=(pe[Se]??0)+1)-1,[at,tt,At]=W[Z.kind],Me=Z.kind==="crew"?yl[Z.role??""]??Z.role??"\u4E58\u5458":Z.kind==="ammo"?Z.blowout?"\u5F39\u836F\u67B6\uFF08\u5E26\u6CC4\u538B\u677F\uFF09":"\u5F39\u836F\u67B6":at,Ye=Z.kind==="crew"?`crew-${Z.role}-${me}`:`${Z.kind}-${me}`;F.push({id:Ye,kind:Z.kind,label:Me,role:Z.role,min:[...Z.min],max:[...Z.max],hp:tt,absorb:At,blowout:Z.blowout,boxes:Z.boxes?.length?Z.boxes.map(Ce=>({min:[...Ce.min],max:[...Ce.max]})):void 0,parts:Z.parts})}}let le=U.filter(W=>W.part==="hull"),Re=U.filter(W=>W.id.startsWith("t-")),ge=(W,pe,Z)=>pe.every(Se=>(W[0]-Se.points[0][0])*Se.normal[0]+(W[1]-Se.points[0][1])*Se.normal[1]+(W[2]-Se.points[0][2])*Se.normal[2]<-.04),_e=W=>ge(W,le)||W[1]>=h-.02&&(ee?ee.contains(W,.04):ge(W,Re)),Fe=W=>{let pe=[0,1,2].map(Z=>Math.max(1,Math.ceil((W.max[Z]-W.min[Z])/.1)));for(let Z=0;Z<=pe[0];Z++)for(let Se=0;Se<=pe[1];Se++)for(let me=0;me<=pe[2];me++){if(Z>0&&Z<pe[0]&&Se>0&&Se<pe[1]&&me>0&&me<pe[2])continue;let at=[0,1,2].map(tt=>W.min[tt]+(W.max[tt]-W.min[tt])*[Z,Se,me][tt]/pe[tt]);if(!_e(at))return!1}return!0},ke=!!n?.parts.length;if(!ke){for(let W of F)if(W.boxes){if(W.boxes=W.boxes.filter(Fe),!W.boxes.length){W.min=[0,-100,0],W.max=[0,-100,0];continue}W.min=[0,1,2].map(pe=>Math.min(...W.boxes.map(Z=>Z.min[pe]))),W.max=[0,1,2].map(pe=>Math.max(...W.boxes.map(Z=>Z.max[pe])))}}if(!ke){for(let W of F)if(!W.boxes)for(let pe=0;pe<30&&!Fe(W);pe++){let Z=W.min.map((at,tt)=>(at+W.max[tt])/2),Se=[Z[0]*.92,Z[1]>h?h+(Z[1]-h)*.85:Z[1]<c+.15?Z[1]+(c+.15-Z[1])*.5+.02:Z[1],Z[2]*.9],me=W.max.map((at,tt)=>(at-W.min[tt])/2*.88);W.min=[Se[0]-me[0],Se[1]-me[1],Se[2]-me[2]],W.max=[Se[0]+me[0],Se[1]+me[1],Se[2]+me[2]]}}if(!ke)for(let W=F.length-1;W>=0;W--)F[W].kind!=="crew"&&(F[W].boxes?!F[W].boxes.length:!Fe(F[W]))&&F.splice(W,1);let We=[Be,ce,0],G=[t?.gun?Math.max(t.gun.max[0],Be+1):Be+On(a*.55,2.4,5.2),ce,0],Le=ke?ty(n):void 0,de=Le?{surface:Le.surface,mesh:Le.display,era:Le.era}:{};return{plates:U,modules:F,length:a,width:o,height:ee?ee.top:we,turretCenter:ee?[ee.scx,h,ee.scz]:[Ae,h,0],gun:{from:We,to:G,radius:.07},protection:t?.maps,protectionZones:t?.zoneNames,...de}}function sy(i,e,t){let n=(i.surface??[]).flatMap(c=>c.plates).filter(c=>!/^(?:track|wheel)/.test(c.id)&&c.zone===e&&c.normal[0]*t[0]+c.normal[1]*t[1]+c.normal[2]*t[2]<(t[1]<0?-.5:-.7)).map(c=>{let[h,u,d]=c.points,f=[u[0]-h[0],u[1]-h[1],u[2]-h[2]],m=[d[0]-h[0],d[1]-h[1],d[2]-h[2]],b=Math.hypot(f[1]*m[2]-f[2]*m[1],f[2]*m[0]-f[0]*m[2],f[0]*m[1]-f[1]*m[0])/2;return{centre:[0,1,2].map(g=>(h[g]+u[g]+d[g])/3),area:b}}).filter(c=>c.area>1e-4&&(t[2]!==0||Math.abs(c.centre[2])<1)&&(e==="turretFront"?c.centre[2]>.25:e==="mantlet"||t[2]!==0?!0:c.centre[2]>.05)),s=c=>-(c.centre[0]*t[0]+c.centre[1]*t[1]+c.centre[2]*t[2]),r=Math.max(...n.map(s)),a=n.filter(c=>s(c)>=r-.5),o=a.reduce((c,h)=>c+h.area,0);if(!o)return;let l=[0,1,2].map(c=>a.reduce((h,u)=>h+u.centre[c]*u.area,0)/o);return a.reduce((c,h)=>Math.hypot(h.centre[0]-l[0],h.centre[1]-l[1],h.centre[2]-l[2])<Math.hypot(c.centre[0]-l[0],c.centre[1]-l[1],c.centre[2]-l[2])?h:c).centre}var Ep={apfsds:"\u5C3E\u7FFC\u7A33\u5B9A\u8131\u58F3\u7A7F\u7532\u5F39",apds:"\u8131\u58F3\u7A7F\u7532\u5F39",apcr:"\u786C\u82AF\u7A7F\u7532\u5F39",ap:"\u5B9E\u5FC3\u7A7F\u7532\u5F39",aphe:"\u7A7F\u7532\u7206\u7834\u5F39",heat:"\u7834\u7532\u5F39 / \u53CD\u5766\u514B\u5BFC\u5F39",hesh:"\u788E\u7532\u5F39",he:"\u9AD8\u7206\u5F39"},ry=["apfsds","apds","apcr","ap","aphe"];function kp(i){let e=i>>>0;return()=>{e=e+1831565813>>>0;let t=e;return t=Math.imul(t^t>>>15,t|1),t^=t+Math.imul(t^t>>>7,t|61),((t^t>>>14)>>>0)/4294967296}}var ui=(i,e)=>i[0]*e[0]+i[1]*e[1]+i[2]*e[2],Wt=(i,e,t=1)=>[i[0]+e[0]*t,i[1]+e[1]*t,i[2]+e[2]*t],Vs=(i,e)=>[i[0]-e[0],i[1]-e[1],i[2]-e[2]],Gu=(i,e)=>[i[1]*e[2]-i[2]*e[1],i[2]*e[0]-i[0]*e[2],i[0]*e[1]-i[1]*e[0]],Vu=(i,e)=>Math.hypot(...Vs(i,e)),jn=(i,e,t)=>Math.min(t,Math.max(e,i)),Ml=(i,e,t)=>i+(e-i)*t;function ay(i,e,t){let{distances:n,table:s,angles:r}=i,a=s[s.length-1];if(e<=n[0])a=s[0];else for(let l=1;l<n.length;l++)if(e<=n[l]){let c=(e-n[l-1])/(n[l]-n[l-1]);a=s[l].map((h,u)=>Ml(s[l-1][u],h,c));break}let o=r.length-1;if(t>=r[o]){let l=Math.cos(r[o]*Math.PI/180),c=Math.cos(Math.min(t,89)*Math.PI/180);return a[o]*(c/l)}for(let l=1;l<=o;l++)if(t<=r[l])return Ml(a[l-1],a[l],(t-r[l-1])/(r[l]-r[l-1]));return a[0]}function El(i,e,t){let n=ui(e,t.normal);if(Math.abs(n)<1e-9)return null;let s=ui(Vs(t.points[0],i),t.normal)/n;if(s<=1e-6)return null;let r=Wt(i,e,s),a=0;for(let o=0;o<t.points.length;o++){let l=t.points[o],c=t.points[(o+1)%t.points.length],h=ui(Gu(Vs(c,l),Vs(r,l)),t.normal);if(!(Math.abs(h)<1e-9)){if(a===0)a=Math.sign(h);else if(Math.sign(h)!==a)return null}}return s}function Wr(i,e,t,n){let s=-1/0,r=1/0;for(let a=0;a<3;a++){if(Math.abs(e[a])<1e-12){if(i[a]<t[a]||i[a]>n[a])return null;continue}let o=(t[a]-i[a])/e[a],l=(n[a]-i[a])/e[a];s=Math.max(s,Math.min(o,l)),r=Math.min(r,Math.max(o,l))}return r>=Math.max(s,0)?[Math.max(s,0),r]:null}function ku(i,e,t){if(!i.surface)return Bp(i,e,t);let n;for(let s of i.surface){let r=Wr(e,t,s.min,s.max);if(!(!r||n&&r[0]>n.t))for(let a of s.plates){let o=El(e,t,a);o!==null&&(!n||o<n.t)&&(n={plate:a,t:o})}}return n}function Ap(i,e,t,n){let s=[];for(let r of i.surface??[]){let a=Wr(e,t,r.min,r.max);if(!(!a||a[0]>n))for(let o of r.plates){let l=El(e,t,o);l!==null&&l<=n&&s.push({t:l,cost:r.thickness/2/Math.max(Math.abs(ui(t,o.normal)),.33),liner:!!r.liner})}}return s.sort((r,a)=>r.t-a.t)}function Bp(i,e,t,n){let s;for(let r of i.plates){if(r.id===n)continue;let a=El(e,t,r);a!==null&&(!s||a<s.t)&&(s={plate:r,t:a})}return s}function Gr(i,e,t){let n=Math.abs(i[1])<.9?[0,1,0]:[1,0,0],s=bn(Gu(i,n)),r=Gu(i,s),a=Math.cos(e*Math.PI/180),o=Ml(1,a,t()),l=Math.sqrt(1-o*o),c=t()*Math.PI*2;return bn(Wt(Wt([i[0]*o,i[1]*o,i[2]*o],s,l*Math.cos(c)),r,l*Math.sin(c)))}function oy(i,e,t){if(t)return 0;let n=(s,r)=>jn((e-s)/r,0,1);switch(i){case"apfsds":return n(74,8);case"apds":case"apcr":return n(62,18);case"ap":case"aphe":return n(60,22);case"heat":return n(76,10);case"hesh":return n(70,12);default:return 0}}var cy={front:[-1,0,0],rear:[1,0,0],side:[0,0,-1],top:[0,-1,0]};function Rp(i,e,t,n){let s=i.protection;if(!s)return;let r=Math.abs(t[0]),a=Math.abs(t[1]),o=Math.abs(t[2]),l=a>r&&a>o&&t[1]<0?"top":o>r?"side":t[0]<0?"front":"rear",c=s[l],[h,u]=l==="side"?[e[0],e[1]]:l==="top"?[e[0],e[2]]:[e[2],e[1]],d=Math.floor((h-c.u0)/c.step),f=Math.floor((u-c.v0)/c.step),m;for(let x=0;x<=3&&m===void 0;x++)for(let M=-x;M<=x;M++)for(let w=-x;w<=x;w++){let R=d+w,y=f+M;if(R<0||y<0||R>=c.cols||y>=c.rows)continue;let E=y*c.cols+R;c.k[E]>0&&(m===void 0||Math.abs(w)+Math.abs(M)<2)&&(m=E)}if(m===void 0)return;let b=cy[l],g=Math.max(Math.abs(ui(b,n)),.05),p=Math.max(Math.abs(ui(t,n)),.05),v=Math.abs(ui(b,t))>Math.cos(20*Math.PI/180)&&c.angle?.[m]!==void 0,S=i.protectionZones?.[c.zone[m]];return{k:c.k[m],c:c.c[m],scale:v?1:g/p,view:l,angle:v?c.angle[m]:void 0,zone:S}}function vl(i,e,t){if(!t.boxes)return Wr(i,e,t.min,t.max);if(!Wr(i,e,t.min,t.max))return null;let n=null;for(let s of t.boxes){let r=Wr(i,e,s.min,s.max);r&&(!n||r[0]<n[0])&&(n=r)}return n}var ly=(i,e)=>{let t=1/0;for(let n of e.boxes??[e])t=Math.min(t,Vu(i,[0,1,2].map(s=>jn(i[s],n.min[s],n.max[s]))));return t};function hy(i,e,t,n){let s;for(let r of i.era??[]){let a=Wr(e,t,r.min,r.max);if(!(!a||a[0]>n||s&&a[0]>s.t))for(let o of r.plates){let l=El(e,t,o);l!==null&&l<n&&(!s||l<s.t)&&(s={block:r,t:l,normal:o.normal})}}return s}var Bu=(i,e)=>[i[0]*e,i[1]*e,i[2]*e],uy=100;function zp(i,e,t,n,s,r,a=1){let o=kp(a),l=[],c=bn(r),h=Object.fromEntries(i.modules.map(Q=>[Q.id,{state:"ok",damage:0}])),u=i.modules.filter(Q=>Q.kind==="crew"),d={outcome:"miss",segments:[],explosions:[],modules:h,verdict:"noEffect",summary:"\u672A\u547D\u4E2D\u8F66\u8F86",log:l,crewKilled:0,crewTotal:u.length,ammoDetonated:!1,fire:!1},f=ry.includes(t.family),m=ku(i,s,c),b,g=s,p=i.era&&!/tandem/i.test(t.type)?hy(i,s,c,(m?.t??12)+.4):void 0;if(p){let Q=t.family==="apfsds"?p.block.k:f?p.block.k*.5:t.family==="heat"?p.block.c:0,te=Wt(s,c,p.t);if(Q>0){if(b={name:p.block.name,value:Q,part:p.block.part,point:te},d.segments.push({from:Wt(te,c,-Math.min(p.t,6)),to:te,kind:"shell"}),g=te,t.family==="apfsds"&&p.block.k>=uy){let be=ui(p.normal,c)<0?p.normal:Bu(p.normal,-1),Ie=Vs(be,Bu(c,ui(be,c)));Math.hypot(...Ie)<.001&&(Ie=Vs([0,1,0],Bu(c,c[1])));let ee=jn(p.block.k/250*6,2,8),ue=bn(Wt(c,bn(Ie),Math.tan(ee*Math.PI/180)));d.segments.push({from:te,to:Wt(te,c,2.5),kind:"aim"}),c=ue,b.deflection=ee}m=ku(i,Wt(te,c,.01),c),m&&(m={...m,t:m.t+.01})}}else if(!i.era){let Q=m&&e.era[Rp(i,Wt(s,c,m.t),c,m.plate.normal)?.zone??m.plate.zone];if(Q&&o()<.8&&!/tandem/i.test(t.type)){let te=t.family==="apfsds"?Q.k:f?Q.k*.5:t.family==="heat"?Q.c:0;te>0&&(b={name:Q.name,value:te})}}if(!m)return b?.point&&(d.outcome="miss",d.summary="\u4EC5\u51FB\u4E2D\u7206\u70B8\u53CD\u5E94\u88C5\u7532",l.push(`\u547D\u4E2D\u7206\u70B8\u53CD\u5E94\u88C5\u7532\uFF08${b.name}\uFF09\uFF0C\u5176\u540E\u672A\u547D\u4E2D\u8F66\u4F53`)),d;let v=Wt(g,c,m.t),S=m.plate;d.segments.push({from:b?.point??Wt(v,c,-Math.min(m.t,6)),to:v,kind:"shell"});let x=Rp(i,v,c,S.normal),M=x?.angle??Math.acos(jn(Math.abs(ui(c,S.normal)),0,1))*180/Math.PI,w=x?.zone??S.zone,R=e.armor[w]??e.armor.hullSide,y=t.caliber??75,E=f&&y>R.layers[0].t*3,T=ay(t,n,M),P=t.family==="hesh"?R.layers.length>1?R.c*1.5:R.k:f||t.family==="he"?R.k:R.c;if(x){let Q=Math.max(Math.cos(M*Math.PI/180),.05);P=(f||t.family==="he"||t.family==="hesh"?x.k:x.c)*x.scale,T/=Q}b&&(P+=b.value,l.push(`\u547D\u4E2D\u7206\u70B8\u53CD\u5E94\u88C5\u7532\uFF08${b.name}\uFF09\uFF0C\u989D\u5916\u9632\u62A4 ${Math.round(b.value)} \u6BEB\u7C73`),b.deflection?l.push(`\u91CD\u578B\u7206\u53CD\u7684\u629B\u5C04\u677F\u4F7F\u5F39\u82AF\u504F\u79BB\u539F\u5F39\u9053\u7EA6 ${b.deflection.toFixed(0)}\xB0`):t.family==="apfsds"&&b.point&&l.push(`\u8F7B\u578B\u7206\u53CD\uFF08\u52A8\u80FD\u7B49\u6548\u4EC5 ${Math.round(b.value)} \u6BEB\u7C73\uFF09\uFF0C\u5BF9\u5C3E\u7FFC\u7A33\u5B9A\u8131\u58F3\u7A7F\u7532\u5F39\u51E0\u4E4E\u6CA1\u6709\u504F\u8F6C\u4F5C\u7528`));let D=T-P;if(d.hit={plate:S.id,zone:w,point:v,angle:M,armor:P,era:b,pen:T,margin:D,measured:!!x},l.push(`\u547D\u4E2D${Ei[w]}\uFF0C\u5165\u5C04\u89D2 ${M.toFixed(1)}\xB0\uFF0C\u7B49\u6548\u88C5\u7532 ${Math.round(P)} \u6BEB\u7C73\uFF0C\u7A7F\u6DF1 ${Math.round(T)} \u6BEB\u7C73`),x?l.push("\u8BE5\u70B9\u88C5\u7532\u53D6\u81EA\u6E38\u620F\u635F\u4F24\u6A21\u578B\u5B9E\u6D4B\uFF08\u89C6\u7EBF\u539A\u5EA6\uFF09"):R.volumetric&&l.push("\u6CE8\u610F\uFF1A\u8BE5\u90E8\u4F4D\u4E3A\u4F53\u79EF\u88C5\u7532\uFF0C\u6E38\u620F\u6309\u5B9E\u8F66\u4E09\u7EF4\u5916\u5F62\u8BA1\u7B97\u539A\u5EA6\uFF0C\u6B64\u5904\u6570\u503C\u53EF\u80FD\u504F\u4F4E"),o()<oy(t.family,M,E)){d.outcome="ricochet",d.summary="\u8DF3\u5F39";let Q=bn(Wt(c,S.normal,-2*ui(c,S.normal)));return d.segments.push({from:v,to:Wt(v,Q,4),kind:"ricochet"}),l.push("\u5165\u5C04\u89D2\u8FC7\u5927\uFF0C\u70AE\u5F39\u8DF3\u98DE"),d}if(D<0)return d.outcome="noPen",d.summary=`\u672A\u51FB\u7A7F\uFF08\u5DEE ${Math.round(-D)} \u6BEB\u7C73\uFF09`,l.push("\u672A\u80FD\u51FB\u7A7F\u88C5\u7532"),d;d.outcome="pen",l.push(`\u51FB\u7A7F\u88C5\u7532\uFF0C\u4F59\u91CF ${Math.round(D)} \u6BEB\u7C73`);let B=Wt(v,c,.03),L=B,U=!1;if(i.surface){let Q=Ap(i,v,c,2.5),te=Math.min(...i.modules.map(ee=>vl(v,c,ee)?.[0]??1/0)),be=0,Ie=0;for(let{t:ee,liner:ue}of Q){if(Number.isFinite(te)?ee>te:ee-be>.6)break;be=ee,ue?U=!0:Ie=ee}B=Wt(v,c,be+.03),L=U?Wt(v,c,Ie+.005):B}let K=Q=>U?Math.max(2,Math.round(Q*.5)):Q;U&&l.push("\u9632\u5D29\u843D\u5185\u886C\u51CF\u5C11\u4E86\u70AE\u5F39\u4EA7\u751F\u7684\u7834\u7247\uFF08\u51CF\u5C11\u6BD4\u4F8B\u4E3A\u4F30\u8BA1\u503C\uFF09");let X=D,se=(Q,te)=>Ml(Q,te,o()),O=(Q,te,be)=>{let Ie=h[Q.id],ee=Q.kind==="crew"?be==="penetrator"||be==="jet"?150:15+te*2.4:te*2;if(Ie.damage+=ee,Q.kind==="ammo"&&!Ie.detonated){let ue=be==="jet"?.8:be==="penetrator"?.6:jn(te/250,.03,.2);o()<ue&&(Ie.detonated=!0,l.push(`${Q.label}\u88AB${be==="jet"?"\u91D1\u5C5E\u5C04\u6D41":"\u7834\u7247"}\u5F15\u71C3\u6B89\u7206`))}(Q.kind==="fuel"||Q.kind==="engine")&&!Ie.fire&&o()<(Q.kind==="fuel"?.22:.1)&&(Ie.fire=!0,l.push(`${Q.label}\u8D77\u706B`))},H=(Q,te)=>(te==="penetrator"||te==="jet")&&Q===B?v:Q,ae=(Q,te,be,Ie,ee=1/0)=>{if(i.surface)return Ae(Q,te,be,Ie,ee);let ue=Bp(i,Wt(Q,te,.02),te),ce=Math.min(ue?ue.t+.02:3,ee),re=i.modules.map(De=>({module:De,range:vl(Q,te,De)})).filter(De=>!!De.range&&De.range[0]<ce).sort((De,ye)=>De.range[0]-ye.range[0]),ve=ce;for(let{module:De,range:ye}of re)if(O(De,be,Ie),be-=De.absorb*(Ie==="jet"?.5:1),be<=0){ve=ye[0]+(ye[1]-ye[0])*.5;break}d.segments.push({from:H(Q,Ie),to:Wt(Q,te,ve),kind:Ie})},Ae=(Q,te,be,Ie,ee)=>{let ue=Math.min(ee,8),ce=Wt(Q,te,.02),re=Ap(i,ce,te,ue);for(let ye of i.modules){let Be=vl(Q,te,ye);Be&&Be[0]<ue&&re.push({t:Be[0],module:ye,span:Be})}re.sort((ye,Be)=>ye.t-Be.t);let ve=Math.min(ue,3),De=0;for(let ye of re)if(ye.module){if(O(ye.module,be,Ie),be-=ye.module.absorb*(Ie==="jet"?.5:1),be<=0){ve=ye.span[0]+(ye.span[1]-ye.span[0])*.5;break}}else if(be-=ye.cost,De=ye.t,be<=0){ve=ye.t+.02;break}be>0&&(ve=Math.min(ue,De?De+.4:3)),d.segments.push({from:H(Q,Ie),to:Wt(Q,te,ve),kind:Ie})},we=(Q,te)=>{let be=jn(.9*Math.cbrt(te*10),.5,3.2);d.explosions.push({center:Q,radius:be}),l.push(`\u70B8\u836F\u5728\u8F66\u5185\u7206\u70B8\uFF08TNT \u5F53\u91CF ${te.toFixed(2)} \u5343\u514B\uFF09\uFF0C\u6740\u4F24\u534A\u5F84\u7EA6 ${be.toFixed(1)} \u7C73`);for(let ue of i.modules){let ce=ly(Q,ue);if(ce>be)continue;let re=1-ce/be,ve=h[ue.id];ve.damage+=ue.kind==="crew"?30+150*re:110*re,ue.kind==="ammo"&&!ve.detonated&&o()<.15+.35*re&&(ve.detonated=!0,l.push(`${ue.label}\u88AB\u7206\u70B8\u5F15\u7206`))}let Ie=Math.round(jn(te*700,24,90)),ee=jn(12+te*25,12,45);for(let ue=0;ue<Ie;ue++){let ce=ue<Ie*.6?Gr(c,75,o):Gr(bn([o()-.5,o()-.5,o()-.5]),180,o);ae(Q,ce,ee*se(.6,1.3),"fragment")}};switch(t.family){case"apfsds":case"apds":case"apcr":case"ap":{let Q={apfsds:16,apds:20,apcr:22,ap:28}[t.family],te=K(Math.round(jn(6+X/12+y/25,6,40)));l.push(`\u5F39\u82AF\u7A7F\u5165\u8F66\u5185\uFF0C\u5E76\u4EA7\u751F ${te} \u5757\u88C5\u7532\u7834\u7247`),ae(B,c,X+y*.5,"penetrator");for(let be=0;be<te;be++)ae(L,Gr(c,Q,o),jn(X*.22+8,8,45)*se(.7,1.3),"spall");break}case"aphe":{let Q=t.fuse??1.2,te=ku(i,Wt(B,c,.02),c),be=Math.min(Q,te?te.t-.05:Q),Ie=Wt(B,c,Math.max(.05,be));l.push(`\u5F39\u4F53\u7A7F\u5165\u8F66\u5185\uFF0C\u5F15\u4FE1\u5EF6\u8FDF ${Q} \u7C73\u540E\u8D77\u7206`),ae(B,c,X+y*.3,"penetrator",Vu(B,Ie));for(let ee=0;ee<K(8);ee++)ae(L,Gr(c,25,o),jn(X*.2+6,6,30)*se(.7,1.3),"spall");we(Ie,t.tnt??.05);break}case"heat":{let Q=K(Math.round(jn(4+X/40,4,14)));l.push(`\u91D1\u5C5E\u5C04\u6D41\u7A7F\u5165\u8F66\u5185\uFF0C\u4F34\u968F ${Q} \u5757\u7834\u7247`),ae(B,c,X*.6+40,"jet");for(let te=0;te<Q;te++)ae(L,Gr(c,12,o),jn(X*.08+10,10,30)*se(.7,1.3),"spall");break}case"hesh":{l.push("\u788E\u7532\u5F39\u5728\u88C5\u7532\u5185\u8868\u9762\u5D29\u843D\u51FA\u5927\u91CF\u788E\u7247");for(let Q=0;Q<K(30);Q++)ae(L,Gr(c,50,o),18*se(.6,1.3),"spall");break}case"he":we(Wt(B,c,.15),t.tnt??.5);break}let je=d.segments.find(Q=>Q.kind==="aim"),Ve=d.segments.filter(Q=>Q.kind==="penetrator"||Q.kind==="ricochet"||Q.kind==="shell").at(-1);if(je&&Ve){let Q=Math.max(1.2,Vu(je.from,Ve.to)),te=bn(Vs(je.to,je.from));je.to=Wt(je.from,te,Q)}for(let Q of i.modules){let te=h[Q.id],be=Q.kind==="crew"?100:Q.hp;te.state=te.damage>=be?"destroyed":te.damage>=be*.3?"damaged":"ok",te.detonated&&(te.state="destroyed")}let ht=i.modules.find(Q=>Q.kind==="ammo"&&h[Q.id].detonated&&!Q.blowout),ie=i.modules.find(Q=>Q.kind==="ammo"&&h[Q.id].detonated&&Q.blowout);if(d.fire=i.modules.some(Q=>h[Q.id].fire),ht){d.ammoDetonated=!0;for(let Q of u)h[Q.id].state="destroyed"}ie&&l.push("\u5C3E\u8231\u5F39\u836F\u6B89\u7206\uFF0C\u6CC4\u538B\u677F\u5411\u5916\u6CC4\u538B\uFF0C\u4E58\u5458\u8231\u672A\u53D7\u6CE2\u53CA"),d.crewKilled=u.filter(Q=>h[Q.id].state==="destroyed").length;let fe=d.crewTotal-d.crewKilled,Ne=i.modules.some(Q=>h[Q.id].state!=="ok");return ht?(d.verdict="destroyed",d.summary="\u5F39\u836F\u6B89\u7206\uFF0C\u8F66\u8F86\u88AB\u6467\u6BC1"):fe===0||d.crewTotal>=2&&fe<2?(d.verdict="knockedOut",d.summary=`\u4E58\u5458\u4F24\u4EA1 ${d.crewKilled}/${d.crewTotal}\uFF0C\u5931\u53BB\u6218\u6597\u529B`):Ne?(d.verdict="damaged",d.summary=d.crewKilled?`\u51FB\u4F24\uFF1A\u4E58\u5458\u9635\u4EA1 ${d.crewKilled} \u540D`:"\u51FB\u4F24\uFF1A\u6A21\u5757\u53D7\u635F"):(d.verdict="noEffect",d.summary="\u51FB\u7A7F\u4F46\u672A\u9020\u6210\u6709\u6548\u6740\u4F24"),d.fire&&d.verdict!=="destroyed"&&(d.summary+="\uFF0C\u8F66\u8F86\u8D77\u706B"),d}function dy(i,e,t,n,s,r,a=100,o=1){let l={runs:a,pen:0,ricochet:0,destroyed:0,knockedOut:0,ammo:0,fire:0,crewKilled:0,crew:{}};for(let c=0;c<a;c++){let h=zp(i,e,t,n,s,r,o+c*7919);h.outcome==="pen"&&l.pen++,h.outcome==="ricochet"&&l.ricochet++,h.verdict==="destroyed"&&l.destroyed++,h.verdict==="knockedOut"&&l.knockedOut++,h.ammoDetonated&&l.ammo++,h.fire&&l.fire++,l.crewKilled+=h.crewKilled;for(let u of i.modules)u.kind==="crew"&&h.modules[u.id].state==="destroyed"&&(l.crew[u.id]=(l.crew[u.id]??0)+1)}return l}var Tn=(i,e,t)=>Math.min(t,Math.max(e,i));function It(i,e,t=1){if(!i?.length)return t;if(e<=i[0][0])return i[0][1];for(let n=1;n<i.length;n++)if(e<=i[n][0]){let[s,r]=i[n-1],[a,o]=i[n];return a===s?o:r+(o-r)*(e-s)/(a-s)}return i[i.length-1][1]}function pl(i,e){if(!i||i.length<4)return 1;let[t,n,s,r]=i;return n===t?r:s+(r-s)*Tn((e-t)/(n-t),0,1)}function Gp(i,e,t,n=1){if(!i?.length)return n;if(e<=i[0][0])return It(i[0][1],t,n);for(let s=1;s<i.length;s++)if(e<=i[s][0]){let r=It(i[s-1][1],t,n),a=It(i[s][1],t,n);return r+(a-r)*(e-i[s-1][0])/(i[s][0]-i[s-1][0])}return It(i[i.length-1][1],t,n)}function Vp(i,e){let t=(i.bc??i.c)/1e3,n=Math.PI*t*t/4;return i.v*Math.exp(-1.225*(i.cx??.38)*n*Math.max(e,0)/(2*i.m))}var Cp={tungsten:[.994,134.5,-.148],depletedUranium:[.825,90,-.0849]};function fy(i,e){let[t,n,s,r]=i.lo,a=s/1e3,o=e/1e3,l=i.dc??i.c,c=260,h,u;if(t==="steel")h=1.104,u=9874*c**.3598*(r||500)**-.2342;else{let[d,f,m]=Cp[t]??Cp.tungsten;h=d,u=(f+m*c)*c}return n*h/Math.tanh(.283+.0656*n/l)*Math.sqrt(a/7.85)*Math.exp(-u/1e3/(a*o*o))}function py(i,e,t){let[n,s,r,a]=i.de,o=i.dm??i.m,l=i.dc??i.c,c=t?.k.armorResistance??1900,h=n*100*e**s*o**r/(c**s*(l/100)**a);return i.ex&&t&&(h*=It(t.k.explosiveMass,i.ex[1]/i.m)),h}function Xu(i){return i.hesh?"hesh":i.cu?"cumulative":i.lo?"longRod":/^(?:he|sam|ahead|shrapnel|frag|atgm_he|atgm_vt|rocket_tank|mp)/.test(i.bt??"")&&!/heat/.test(i.bt??"")?"he":i.de||i.ap?"kinetic":i.ex?"he":"kinetic"}function my(i,e,t){let n=Xu(i);if(n==="cumulative"||n==="hesh")return i.cu?.[0]??0;let s=Vp(i,e);if(i.lo)return fy(i,s);let r=!!i.dm&&!!i.dc&&i.dc<i.c;if(i.de&&!r)return py(i,s,t);if(i.ap?.length)return It(i.ap,e,0)}function Ku(i,e,t,n){return my(i,e,t)??(n?.length?It(n,e,0):0)}function gy(i,e,t,n){let s=90-Tn(t,0,90),r=e?i.slope[e]:void 0;return r?Gp(r,n,s):1/Math.max(Math.cos(t*Math.PI/180),.05)}function Hp(i,e,t,n){let s=e&&i.ricochet[e]||i.ricochet.default;if(!s)return 0;let r=Gp(s,n,90-Tn(t,0,90),0);return s.length===1&&(r*=It(i.k.ricochetRatio,n)),Tn(r,0,1)}function _y(i,e,t){let n=e.dc&&e.dc<e.c?e.dc/e.c:1,s=e.m*(n<1?It(i.k.subcaliber,n):1);return It(i.k.energy,.5*s*t*t,0)}function Hu(i,e){return e.ex?e.ex[1]*(i.explosive.types[e.ex[0]]?.[0]??1):0}var Ht=i=>typeof i=="number"&&Number.isFinite(i)?i:void 0,hi=(i,e)=>i[0]*e[0]+i[1]*e[1]+i[2]*e[2],xt=(i,e,t=1)=>[i[0]+e[0]*t,i[1]+e[1]*t,i[2]+e[2]*t],_n=(i,e)=>[i[0]-e[0],i[1]-e[1],i[2]-e[2]],to=(i,e)=>[i[1]*e[2]-i[2]*e[1],i[2]*e[0]-i[0]*e[2],i[0]*e[1]-i[1]*e[0]],$a=(i,e)=>[i[0]*e,i[1]*e,i[2]*e],no=i=>i*180/Math.PI,Qa=(i,e,t)=>i+(e-i)*t;function by(i={}){let e=new Map,t=s=>!!s&&typeof s=="object"&&!Array.isArray(s),n=(s,r)=>{let a=Object.fromEntries(Object.entries(s).filter(([,l])=>!t(l))),o={...r,...a};for(let[l,c]of Object.entries(s))t(c)&&(l.endsWith("_dm")?e.set(l,{...o,...Object.fromEntries(Object.entries(c).filter(([,h])=>!t(h)))}):n(c,o))};return n(i,{}),e}function xy(i){let e=new Map,t=n=>({types:n.damageType===void 0?void 0:[].concat(n.damageType).map(String),not:n.notDamageType===void 0?void 0:[].concat(n.notDamageType).map(String),dmg:Ht(n.damage)??0,fire:Ht(n.fire)??0,expl:(Ht(n.expl)??0)+(Ht(n.full_expl)??0)});for(let n of[].concat(i.DamageEffects?.part??[])){if(!n||typeof n!="object")continue;let s=n,r=[].concat(s.onKill??[]).filter(o=>!!o&&typeof o=="object"),a={hit:[].concat(s.onHit??[]).filter(o=>!!o&&typeof o=="object").map(t),kill:r.map(o=>({...t(o),none:Ht(o.nothing)??0})),chain:r.flatMap(o=>Object.entries(o).filter(([l,c])=>l.endsWith("_dm")&&c===1).map(([l])=>l))};for(let o of[].concat(s.name??[]))e.set(String(o),a)}return e}function vy(i){let e=new Map;for(let t of Object.values(i.ammoStowages??{})){if(!t||typeof t!="object")continue;let n=t;for(let s of[].concat(n.shells??[])){if(!s||typeof s!="object")continue;let r=s,a=(r.fatalExplosion??n.fatalExplosion??!0)!==!1;for(let o of Object.keys(r))o.endsWith("_dm")&&e.set(o,a)}}return e}var jr=/^(?:gun_barrel|cannon_breech|optic|commander_panoramic)/,yy=/^(?:engine|transmission|cannon_breech|autoloader|drive_turret|fire_control|power_system|radio_station|radiator|driver_controls|turret_hydraulics|electronic_equipment|auxiliary_power|gun_barrel|optic|commander_panoramic|mg_|main_caliber|slip_ring|aps_|smoke_grenade|elevation|gun_trunnion_drive)/,My=/RHA|CHA|steel|alumin|titan|^armor\d|_tanks$|^abt|^pas_|^$/i;function Sy(i,e,t){if(!i.mesh?.length)return null;let n=by(e.DamageParts??{}),s=xy(e),r=vy(e),a=new Map;for(let[v,S]of Object.entries(e.tank_crew??{}))S&&typeof S=="object"&&typeof S.dmPart=="string"&&a.set(S.dmPart,v.replace(/\d+$/,""));let o=new Map;for(let v of i.modules)for(let S of v.parts??[])o.set(S,v.id);let l=[],c=[],h=0;for(let{part:v}of i.mesh){let S=n.get(v.n);if(!S){c.push(-1);continue}let x=String(S.armorClass??""),M=t.classes[x]??{},w=a.has(v.n)||/^(?:driver|gunner|commander|loader|machine_gunner|radio_operator)(?:_\d+)?_dm$/.test(v.n),R=/^ERA_/i.test(x)||S.kineticProtectionEquivalent!==void 0||S.cumulativeProtectionEquivalent!==void 0,y=w?"crew":R?"era":/^ammo_/.test(v.n)?"ammo":/^fuel_tank/.test(v.n)?"fuel":yy.test(v.n)?"module":"armor",E=Ht(S.armorThickness)??0;if(y==="armor"&&E<=0){c.push(-1);continue}let T=[1/0,1/0,1/0],P=[-1/0,-1/0,-1/0];for(let U=0;U<v.v.length;U+=3)for(let K=0;K<3;K++)T[K]=Math.min(T[K],v.v[U+K]/1e3),P[K]=Math.max(P[K],v.v[U+K]/1e3);let D=U=>S[U]??M[U],B=Ht(S.cumulativeArmorQuality)??Ht(M.cumulativeArmorQuality),L=Ht(S.tandemPrechargeArmorQuality)??Ht(M.tandemPrechargeArmorQuality);l.push({name:v.n,kind:y,t:E,hp:Ht(S.hp)??100,solid:y!=="crew"&&!S.ignoreSolidDimension&&(!!S.variableThickness||!!S.solidArmorTestDepth||(y==="armor"||y==="era")&&!My.test(x)),through:Ht(S.armorThrough)??Ht(M.armorThrough)??E,restrain:Tn(Ht(S.restrainDamage)??Ht(M.restrainDamage)??0,0,1),shatters:D("createSecondaryShatters")!==!1&&y==="armor",ricochet:D("allowRicochet")!==!1&&y==="armor",fireHp:Ht(S.fireProtectionHp)??0,props:S,cls:M,era:R?{k:Math.min(Ht(S.kineticProtectionEquivalent)??0,Ht(S.genericEffectiveThicknessMax)??1/0),c:Math.min(Ht(S.cumulativeProtectionEquivalent)??0,Ht(S.cumulativeEffectiveThicknessMax)??1/0),tandem:L!==void 0&&B?L/B:1}:void 0,effects:s.get(v.n),fatal:y==="ammo"?r.get(v.n)??!0:void 0,role:w?a.get(v.n)??v.n.replace(/(?:_\d+)?_dm$/,""):void 0,module:o.get(v.n),box:{min:T,max:P},tri:[0,0],room:0}),c.push(l.length-1),h+=v.i.length/3}let u=new Float64Array(h*9),d=new Int32Array(h),f=new Int32Array(h),m=new Int32Array(h),b=new Float64Array(h*3),g=0;i.mesh.forEach(({part:v},S)=>{let x=c[S];if(x<0)return;let M=0;for(let R=0;R<v.i.length;R+=3){let y=v.i[R]*3,E=v.i[R+1]*3,T=v.i[R+2]*3,P=v.v;M+=P[y]*(P[E+1]*P[T+2]-P[E+2]*P[T+1])-P[y+1]*(P[E]*P[T+2]-P[E+2]*P[T])+P[y+2]*(P[E]*P[T+1]-P[E+1]*P[T])}let w=M<0?-1:1;l[x].tri=[g,g+v.i.length/3];for(let R=0;R<v.i.length;R+=3){for(let P=0;P<3;P++)for(let D=0;D<3;D++)u[g*9+P*3+D]=v.v[v.i[R+P]*3+D]/1e3;let y=[u[g*9],u[g*9+1],u[g*9+2]],E=to(_n([u[g*9+3],u[g*9+4],u[g*9+5]],y),_n([u[g*9+6],u[g*9+7],u[g*9+8]],y)),T=Math.hypot(...E)||1;b[g*3]=w*E[0]/T,b[g*3+1]=w*E[1]/T,b[g*3+2]=w*E[2]/T,d[g]=x,f[g]=S,m[g]=R/3,g++}});let p=wy(u,d,l);for(let v of l){if(v.kind==="armor"||v.kind==="era"||/exterior/.test(v.name))continue;let S=[0,1,2].map(x=>(v.box.min[x]+v.box.max[x])/2);if(!jr.test(v.name)){v.room=Sl(p,S);continue}for(let x=0;x<3&&!v.room;x++)for(let M of[v.box.min[x]-.06,v.box.max[x]+.06]){let w=[...S];w[x]=M,v.room||=Sl(p,w,1)}}return{parts:l,bvh:new Wu(u),tris:u,triPart:d,triMesh:f,triFace:m,normals:b,crewParts:l.flatMap((v,S)=>v.kind==="crew"?[S]:[]),interior:p}}function wy(i,e,t){let n=[1/0,1/0,1/0],s=[-1/0,-1/0,-1/0],r=T=>{let P=t[e[T]];return P.kind==="armor"||P.kind==="era"||jr.test(P.name)},a=i.length/9;for(let T=0;T<a;T++)if(r(T))for(let P=0;P<9;P++){let D=P%3;n[D]=Math.min(n[D],i[T*9+P]),s[D]=Math.max(s[D],i[T*9+P])}for(let T=0;T<3;T++)n[T]-=.05*4,s[T]+=.05*4;let o=[0,1,2].map(T=>Math.max(1,Math.ceil((s[T]-n[T])/.05))),l=o[0]*o[1]*o[2],c=o[0]*o[1],h=(T,P,D)=>(D*o[1]+P)*o[0]+T,u=new Uint8Array(l);for(let T=0;T<a;T++){if(!r(T))continue;let P=T*9,D=(L,U)=>Math.hypot(i[P+U]-i[P+L],i[P+U+1]-i[P+L+1],i[P+U+2]-i[P+L+2]),B=Math.max(1,Math.ceil(Math.max(D(0,3),D(3,6),D(0,6))/(.05*.5)));for(let L=0;L<=B;L++)for(let U=0;U<=B-L;U++){let K=B-L-U,X=Math.floor(((i[P]*K+i[P+3]*L+i[P+6]*U)/B-n[0])/.05),se=Math.floor(((i[P+1]*K+i[P+4]*L+i[P+7]*U)/B-n[1])/.05),O=Math.floor(((i[P+2]*K+i[P+5]*L+i[P+8]*U)/B-n[2])/.05);X>=0&&se>=0&&O>=0&&X<o[0]&&se<o[1]&&O<o[2]&&(u[h(X,se,O)]=1)}}let d=(T,P)=>{let D=T%o[0],B=Math.floor(T/o[0])%o[1],L=Math.floor(T/c);D>0&&P(T-1),D+1<o[0]&&P(T+1),B>0&&P(T-o[0]),B+1<o[1]&&P(T+o[0]),L>0&&P(T-c),L+1<o[2]&&P(T+c)},f=u.slice();for(let T=0;T<2;T++){let P=f.slice();for(let D=0;D<l;D++)f[D]&&d(D,B=>{P[B]=1});f=P}let m=new Uint8Array(l);for(let T=0;T<l;T++)u[T]&&(m[T]=1);let b=new Int32Array(l),g=new Uint8Array(l),p=0,v=0;for(let T=0;T<o[2];T++)for(let P=0;P<o[1];P++)for(let D=0;D<o[0];D++){if(D>0&&P>0&&T>0&&D<o[0]-1&&P<o[1]-1&&T<o[2]-1)continue;let B=h(D,P,T);!f[B]&&m[B]===0&&(m[B]=2,b[v++]=B)}for(;p<v;)d(b[p++],T=>{!f[T]&&m[T]===0&&(m[T]=2,b[v++]=T)});for(p=0;p<v;){let T=b[p++];g[T]>=2||d(T,P=>{f[P]&&!u[P]&&m[P]===0&&(m[P]=2,g[P]=g[T]+1,b[v++]=P)})}let S=t.flatMap(T=>T.kind==="armor"||T.kind==="era"||jr.test(T.name)||/exterior/.test(T.name)?[]:[{crew:T.kind==="crew",at:[0,1,2].map(P=>Math.floor(((T.box.min[P]+T.box.max[P])/2-n[P])/.05))}]),x=T=>{let P=new Int32Array(l),D=0;for(let B of S){let L=-1;for(let U=0;U<=3&&L<0;U++)for(let K=-U;K<=U&&L<0;K++)for(let X=-U;X<=U&&L<0;X++)for(let se=-U;se<=U&&L<0;se++){let O=B.at[0]+se,H=B.at[1]+X,ae=B.at[2]+K;if(O<0||H<0||ae<0||O>=o[0]||H>=o[1]||ae>=o[2])continue;let Ae=h(O,H,ae);P[Ae]?L=-2:m[Ae]===0&&!T[Ae]&&(L=Ae)}if(!(L<0))for(D++,p=v=0,P[L]=D,b[v++]=L;p<v;)d(b[p++],U=>{!P[U]&&m[U]===0&&!T[U]&&(P[U]=D,b[v++]=U)})}return P},M=(T,P)=>{for(let D=0;D<=3;D++)for(let B=-D;B<=D;B++)for(let L=-D;L<=D;L++)for(let U=-D;U<=D;U++){let K=P[0]+U,X=P[1]+L,se=P[2]+B;if(K<0||X<0||se<0||K>=o[0]||X>=o[1]||se>=o[2])continue;let O=h(K,X,se);if(T[O])return T[O]}return 0},w=x(f),R=x(u),y=new Map,E=new Map;for(let T of S){if(!T.crew)continue;let P=M(w,T.at),D=M(R,T.at);if(!P||!D)continue;let B=y.get(D);B===void 0?y.set(D,P):B!==P&&E.set(P,B)}if(E.size)for(let T=0;T<l;T++)E.has(w[T])&&(w[T]=E.get(w[T]));p=v=0,g.fill(0);for(let T=0;T<l;T++)w[T]&&(m[T]=3,b[v++]=T);for(;p<v;){let T=b[p++];g[T]>=2||d(T,P=>{m[P]===0&&!u[P]&&(m[P]=3,w[P]=w[T],g[P]=g[T]+1,b[v++]=P)})}return{min:n,cell:.05,dims:o,cells:m,rooms:w}}function Sl(i,e,t=2){let{min:n,cell:s,dims:r,rooms:a}=i,o=[0,1,2].map(l=>Math.floor((e[l]-n[l])/s));for(let l=0;l<=t;l++)for(let c=-l;c<=l;c++)for(let h=-l;h<=l;h++)for(let u=-l;u<=l;u++){let d=o[0]+u,f=o[1]+h,m=o[2]+c;if(d<0||f<0||m<0||d>=r[0]||f>=r[1]||m>=r[2])continue;let b=(m*r[1]+f)*r[0]+d;if(a[b])return a[b]}return 0}function Wp(i,e){let{min:t,cell:n,dims:s,cells:r}=i,a=Math.floor((e[0]-t[0])/n),o=Math.floor((e[1]-t[1])/n),l=Math.floor((e[2]-t[2])/n);return a<0||o<0||l<0||a>=s[0]||o>=s[1]||l>=s[2]?!1:r[(l*s[1]+o)*s[0]+a]===3}function jp(i,e){let{min:t,cell:n,dims:s,cells:r}=i,a=Math.floor((e[0]-t[0])/n),o=Math.floor((e[1]-t[1])/n),l=Math.floor((e[2]-t[2])/n);return a<0||o<0||l<0||a>=s[0]||o>=s[1]||l>=s[2]?2:r[(l*s[1]+o)*s[0]+a]}function Ty(i,e,t,n){let s=_n(t,e),r=_n(n,e),a=_n(i,e),o=hi(s,a),l=hi(r,a);if(o<=0&&l<=0)return e;let c=_n(i,t),h=hi(s,c),u=hi(r,c);if(h>=0&&u<=h)return t;let d=o*u-h*l;if(d<=0&&o>=0&&h<=0)return xt(e,s,o/(o-h));let f=_n(i,n),m=hi(s,f),b=hi(r,f);if(b>=0&&m<=b)return n;let g=m*l-o*b;if(g<=0&&l>=0&&b<=0)return xt(e,r,l/(l-b));let p=h*b-m*u;if(p<=0&&u-h>=0&&m-b>=0)return xt(t,_n(n,t),(u-h)/(u-h+(m-b)));let v=1/(p+g+d);return xt(xt(e,s,g*v),r,d*v)}var Wu=class{constructor(e){this.tris=e;let t=e.length/9,n=new Float64Array(t*3);for(let a=0;a<t;a++)for(let o=0;o<3;o++)n[a*3+o]=(e[a*9+o]+e[a*9+3+o]+e[a*9+6+o])/3;let s=Math.max(1,t*2);this.bounds=new Float64Array(s*6),this.left=new Int32Array(s).fill(-1),this.right=new Int32Array(s).fill(-1),this.first=new Int32Array(s),this.count=new Int32Array(s),this.order=Int32Array.from({length:t},(a,o)=>o);let r=(a,o)=>{let l=this.nodes++,c=this.bounds,h=l*6;c[h]=c[h+1]=c[h+2]=1/0,c[h+3]=c[h+4]=c[h+5]=-1/0;for(let m=a;m<o;m++){let b=this.order[m]*9;for(let g=0;g<9;g+=3)for(let p=0;p<3;p++)c[h+p]=Math.min(c[h+p],e[b+g+p]),c[h+3+p]=Math.max(c[h+3+p],e[b+g+p])}if(o-a<=6)return this.first[l]=a,this.count[l]=o-a,l;let u=[0,1,2].reduce((m,b)=>c[h+3+b]-c[h+b]>c[h+3+m]-c[h+m]?b:m,0),d=Array.from(this.order.subarray(a,o)).sort((m,b)=>n[m*3+u]-n[b*3+u]);this.order.set(d,a);let f=a+o>>1;return this.left[l]=r(a,f),this.right[l]=r(f,o),l};t&&r(0,t)}tris;bounds;left;right;first;count;order;nodes=0;hits(e,t,n,s=[]){if(!this.nodes)return s;let r=[1/t[0],1/t[1],1/t[2]],a=this.bounds,o=this.tris,l=[0];for(;l.length;){let c=l.pop(),h=c*6,u=0,d=n,f=!1;for(let m=0;m<3&&!f;m++){if(!Number.isFinite(r[m])){(e[m]<a[h+m]||e[m]>a[h+3+m])&&(f=!0);continue}let b=(a[h+m]-e[m])*r[m],g=(a[h+3+m]-e[m])*r[m];b>g&&([b,g]=[g,b]),u=Math.max(u,b),d=Math.min(d,g),u>d+1e-9&&(f=!0)}if(!f){if(this.left[c]>=0){l.push(this.left[c],this.right[c]);continue}for(let m=this.first[c],b=m+this.count[c];m<b;m++){let g=this.order[m],p=g*9,v=o[p+3]-o[p],S=o[p+4]-o[p+1],x=o[p+5]-o[p+2],M=o[p+6]-o[p],w=o[p+7]-o[p+1],R=o[p+8]-o[p+2],y=t[1]*R-t[2]*w,E=t[2]*M-t[0]*R,T=t[0]*w-t[1]*M,P=v*y+S*E+x*T;if(Math.abs(P)<1e-14)continue;let D=1/P,B=e[0]-o[p],L=e[1]-o[p+1],U=e[2]-o[p+2],K=(B*y+L*E+U*T)*D;if(K<0||K>1)continue;let X=L*x-U*S,se=U*v-B*x,O=B*S-L*v,H=(t[0]*X+t[1]*se+t[2]*O)*D;if(H<0||K+H>1)continue;let ae=(M*X+w*se+R*O)*D;ae>1e-6&&ae<=n&&s.push([ae,g])}}}return s}nearest(e,t,n){let s;if(!this.nodes)return s;let r=this.bounds,a=this.tris,o=[0];for(;o.length;){let l=o.pop(),c=l*6,h=0;for(let u=0;u<3;u++){let d=Math.max(r[c+u]-e[u],0,e[u]-r[c+3+u]);h+=d*d}if(!(Math.sqrt(h)>(s?s.dist:t)+1e-9)){if(this.left[l]>=0){o.push(this.left[l],this.right[l]);continue}for(let u=this.first[l],d=u+this.count[l];u<d;u++){let f=this.order[u],m=n(f);if(m<0)continue;let b=f*9,g=Ty(e,[a[b],a[b+1],a[b+2]],[a[b+3],a[b+4],a[b+5]],[a[b+6],a[b+7],a[b+8]]),p=Math.hypot(..._n(g,e));p>t||(!s||p<s.dist||p===s.dist&&(m<s.rank||m===s.rank&&f<s.tri))&&(s={dist:p,tri:f,rank:m,point:g})}}}return s}};function eo(i,e,t,n){let s=i.bvh.hits(e,t,n).sort((l,c)=>l[0]-c[0]),r=[],a=new Map,o;for(let[l,c]of s){let h=i.triPart[c],u=i.normals,d=[u[c*3],u[c*3+1],u[c*3+2]],f=hi(t,d),m=f<0;if(!(o&&o[1]===h&&o[2]===m&&Math.abs(o[0]-l)<1e-5))if(o=[l,h,m],m){if(a.has(h))continue;let b={t:l,part:h,cos:Math.abs(f),n:d,tri:c};a.set(h,b),r.push(b)}else{let b=a.get(h);b&&(b.exit=l,a.delete(h))}}return r}var Ey={generic:["genericArmorQuality"],genericLongRod:["genericLongRodArmorQuality","genericArmorQuality"],cumulative:["cumulativeArmorQuality"],explosion:["explosionArmorQuality"],shatter:["shatterArmorQuality"],secondaryShatter:["secondaryShatterArmorQuality","shatterArmorQuality"],pressure:[]},Ay={generic:["genericEffectiveThicknessMax"],genericLongRod:["genericLongRodEffectiveThicknessMax","genericEffectiveThicknessMax"],cumulative:["cumulativeEffectiveThicknessMax"],explosion:["explosionEffectiveThicknessMax"],shatter:["shatterEffectiveThicknessMax"],secondaryShatter:["secondaryShatterEffectiveThicknessMax","shatterEffectiveThicknessMax"],pressure:[]},Ry={generic:["genericDamageMult"],genericLongRod:["genericLongRodDamageMult","genericDamageMult"],cumulative:["cumulativeDamageMult"],explosion:["explosionDamageMult"],shatter:["shatterDamageMult"],secondaryShatter:["secondaryShatterDamageMult"],pressure:["pressureDamageMult"]};function Yu(i,e){for(let t of e){let n=Ht(i.props[t])??Ht(i.cls[t]);if(n!==void 0)return n}}var qp=(i,e)=>Yu(i,Ey[e])??Ht(i.props.armorQuality)??Ht(i.cls.armorQuality)??1,Xp=(i,e)=>Yu(i,Ay[e])??Ht(i.props.armorEffectiveThicknessMax),Cy=(i,e)=>Yu(i,Ry[e])??(e==="pressure"?0:1);function Ai(i,e,t){let n=no(Math.acos(Tn(e.cos,0,1))),s;i.solid&&e.exit!==void 0?s=(e.exit-e.t)*1e3*(t.byNormal?e.cos:1):t.byNormal?s=i.t:(t.type==="generic"||t.type==="genericLongRod")&&t.slope&&(t.caliber??0)>=t.model.k.minSlopeCaliber?s=i.t*gy(t.model,t.slope,n,(t.caliber??0)/Math.max(i.t,.5)):s=i.t/Math.max(e.cos,.05),s*=qp(i,t.type);let r=Xp(i,t.type);return r!==void 0?Math.min(s,r):s}function wl(i,e){let t=i.through*qp(i,e),n=Xp(i,e);return n!==void 0?Math.min(t,n):t}var Py=[[/^ammo_/,"\u5F39\u836F"],[/^fuel_tank/,"\u6CB9\u7BB1"],[/^engine/,"\u53D1\u52A8\u673A"],[/^transmission/,"\u4F20\u52A8\u88C5\u7F6E"],[/^cannon_breech/,"\u70AE\u95E9"],[/^autoloader/,"\u81EA\u52A8\u88C5\u5F39\u673A"],[/^gun_barrel/,"\u70AE\u7BA1"],[/^drive_turret_h/,"\u70AE\u5854\u6C34\u5E73\u9A71\u52A8"],[/^drive_turret_v/,"\u706B\u70AE\u4FEF\u4EF0\u9A71\u52A8"],[/^turret_hydraulics/,"\u70AE\u5854\u6DB2\u538B\u7CFB\u7EDF"],[/^fire_control/,"\u706B\u63A7\u7CFB\u7EDF"],[/^power_system|^auxiliary_power/,"\u7535\u6E90"],[/^radio_station/,"\u7535\u53F0"],[/^radiator/,"\u6563\u70ED\u5668"],[/^driver_controls/,"\u9A7E\u9A76\u64CD\u7EB5\u88C5\u7F6E"],[/^optic|^commander_panoramic/,"\u5149\u5B66\u8BBE\u5907"],[/^track/,"\u5C65\u5E26"],[/^wheel/,"\u8D1F\u91CD\u8F6E"],[/^ex_era|era/,"\u7206\u70B8\u53CD\u5E94\u88C5\u7532"],[/spall_liner/,"\u9632\u5D29\u843D\u5185\u886C"],[/^gun_mask/,"\u9632\u76FE"],[/^composite/,"\u590D\u5408\u88C5\u7532"],[/screen|ex_armor/,"\u9644\u52A0\u88C5\u7532"]];function Ja(i){return i.kind==="crew"?yl[i.role??""]??"\u4E58\u5458":Py.find(([e])=>e.test(i.name))?.[1]??"\u88C5\u7532"}var Pp={generic:"\u5F39\u4F53",genericLongRod:"\u5F39\u82AF",cumulative:"\u91D1\u5C5E\u5C04\u6D41",explosion:"\u7206\u70B8\u51B2\u51FB",shatter:"\u5F39\u4F53\u7834\u7247",secondaryShatter:"\u4E8C\u6B21\u7834\u7247",pressure:"\u8D85\u538B"};function Iy(i,e){return e>0&&i.parts.some(t=>t.room===e&&(t.kind==="crew"||/^(?:engine|transmission)/.test(t.name)))}function Kp(i,e,t){let{parts:n,triPart:s,normals:r}=i,a=i.bvh.nearest(e,t,l=>{let c=s[l],h=n[c].kind;return h==="armor"||h==="era"?c:-1});if(!a)return;let{tri:o}=a;return{part:s[o],point:a.point,normal:[r[o*3],r[o*3+1],r[o*3+2]],dist:a.dist}}function Yp(i,e,t){let n=!1;for(let s=.005;s<=.6;s+=.01){let r=xt(e,t,s),a=jp(i.interior,r);if(a===3)return Sl(i.interior,r,0);if(a===2){if(s>.03)return 0;continue}if(a===1&&n)return 0;a!==1&&(n=!0)}return 0}function Jp(i,e,t,n,s=1){let{target:r,model:a,damage:o,shell:l,bullet:c}=i,h=kp(s),u=[],d=r.parts,f=new Map,m=C=>f.get(C)??f.set(C,{damage:0,dead:!1,fire:!1,expl:!1}).get(C),b=[],g=[],p=[],v=null,S=Xu(c),x=c.c,M=!1,w=!1,R=bn(n),y={count:0,limit:2500},E=(C,N,V,Y={})=>{let $=d[C],J=m(C),oe=V*Cy($,N);if(!(oe>0)||J.dead&&$.kind!=="crew")return;J.damage+=oe,v?.add(C);let le=$.effects,Re=ge=>(!ge.types||ge.types.includes(N))&&!ge.not?.includes(N);if(le&&!J.dead){let ge=le.hit.filter(_e=>Re(_e)&&_e.dmg<=oe).sort((_e,Fe)=>Fe.dmg-_e.dmg)[0];ge&&(ge.expl>0&&h()<Math.min(1,ge.expl*($.kind==="fuel"?Y.expl??1:1))&&P(C,N),ge.fire>0&&oe>=$.fireHp&&h()<Math.min(1,ge.fire*(Y.fire??1))&&T(C))}if(!J.dead&&J.damage>=$.hp&&(J.dead=!0,le)){let ge=le.kill.filter(Re);for(let _e of ge.length?[ge[0]]:[]){let Fe=_e.fire+_e.expl+(_e.none??0);if(Fe<=0)continue;let ke=h()*Math.max(Fe,1);ke<_e.expl?P(C,N):ke<_e.expl+_e.fire&&T(C)}for(let _e of le.chain){let Fe=d.findIndex(ke=>ke.name===_e);Fe>=0&&(m(Fe).dead=!0)}}},T=C=>{let N=m(C);N.fire||(N.fire=!0,u.push(`${Ja(d[C])}\u8D77\u706B`))},P=(C,N)=>{let V=d[C],Y=m(C);Y.expl||(Y.expl=!0,Y.dead=!0,V.kind==="ammo"?V.fatal?(M=!0,u.push(`\u5F39\u836F\u88AB${Pp[N]}\u5F15\u7206\u6B89\u7206`)):(w=!0,u.push(`\u5F39\u836F\u88AB${Pp[N]}\u5F15\u7206\uFF0C\u8BE5\u5F39\u836F\u67B6\u5E26\u6CC4\u538B\u8BBE\u8BA1\uFF0C\u5411\u5916\u6CC4\u538B`)):V.kind==="fuel"?(Y.fire=!0,u.push("\u6CB9\u7BB1\u7206\u71C3")):Y.fire=!0)},D=(C,N,V,Y,$,J,oe,le,Re)=>{if(y.count++>y.limit)return;let ge=eo(r,xt(C,N,.002),N,V),_e=0,Fe=1,ke=V;for(let We of ge){let G=Tn(We.t/V,0,1),Le=Qa(Y[0],Y[1]??Y[0],G)-_e;if(Le<=0){ke=We.t;break}let de=d[We.part];if(de.kind==="armor"||de.kind==="era"){if(Re&&We.part===Re.part&&Math.hypot(..._n(xt(C,N,We.t),Re.point))<.25)continue;let W=Ai(de,We,{type:J,model:o});if(Le<W){ke=We.t;break}_e+=W}else E(We.part,J,Qa($[0],$[1]??$[0],G)*Fe,{fire:oe}),_e+=wl(de,J),Fe*=1-de.restrain}b.push({from:C,to:xt(C,N,ke+.002),kind:le})},B=(C,N,V)=>{let Y=Math.abs(C[1])<.9?[0,1,0]:[1,0,0],$=bn(to(C,Y)),J=to(C,$),oe=Math.cos(N*Math.PI/180),le=Math.cos(V*Math.PI/180),Re=Qa(oe,le,h()),ge=Math.sqrt(Math.max(0,1-Re*Re)),_e=h()*Math.PI*2;return bn(xt(xt($a(C,Re),$,ge*Math.cos(_e)),J,ge*Math.sin(_e)))},L=C=>Math.floor(C)+(h()<C-Math.floor(C)?1:0),U=(C,N,V,Y,$,J,oe=1)=>{let le=C?o.shatters[C]:void 0;if(!le)return 0;let Re=pl(le.count,$)*pl(le.ratio,J),ge=pl(le.pen,$),_e=pl(le.dmg,$),Fe=le.normal?$a(Y,-1):V,ke=Math.sin(o.k.minShatterAngle*Math.PI/180),We=0;for(let G of le.sections){let Le=L(G.n*Re);for(let de=0;de<Le;de++){let W=B(Fe,G.a[0],G.a[1]);for(let pe=0;pe<4&&hi(W,Y)>-ke;pe++)W=B(Fe,G.a[0],G.a[1]);hi(W,Y)>-ke||(D(N,W,G.d,G.p.map(pe=>pe*ge),G.h.map(pe=>pe*_e),"secondaryShatter",G.f*oe,"spall"),We++)}}return We},K=C=>Iy(r,C),X=(C,N)=>Kp(r,C,N),se=(C,N)=>Yp(r,C,N),O=(C,N,V)=>{let Y=Hu(o,c),$={inside:!1,struck:!1,shield:1/0,pen:0};if(!(Y>0))return $;let J=o.explosive.splash,oe=It(J.inner,Y,.2),le=It(J.outer,Y,1),Re=It(J.pen,Y,5),ge=It(J.dmg,Y,50),_e=It(J.core,Y,oe);$.pen=Re,g.push({center:C,radius:Tn(oe*2,.3,2.5)}),u.push(`\u88C5\u836F\u7206\u70B8\uFF08TNT \u5F53\u91CF ${Y.toFixed(2)} \u5343\u514B\uFF09\uFF1A\u9AD8\u7206\u7A7F\u6DF1 ${Math.round(Re)} \u6BEB\u7C73\uFF0C\u51B2\u51FB\u6740\u4F24\u534A\u5F84 ${oe.toFixed(2)}\u2013${le.toFixed(2)} \u7C73`);let Fe=(Te,Pe)=>Ai(d[Te],Pe,{type:"explosion",byNormal:!0,model:o}),ke=jp(r.interior,C)===3?Sl(r.interior,C,0):0,We;if(ke)$.inside=!0,$.shield=0;else{let Te=[];V&&(d[V.part].kind==="armor"||d[V.part].kind==="era")&&Te.push({part:V.part,point:V.point,into:N,eff:Fe(V.part,V.crossing)});let Pe=X(C,_e);Pe&&Pe.part!==V?.part&&Te.push({part:Pe.part,point:Pe.point,into:$a(Pe.normal,-1),eff:Fe(Pe.part,{t:0,part:Pe.part,cos:1,n:Pe.normal})});for(let qe of Te){if($.shield=Math.min($.shield,qe.eff),qe.eff>Re)continue;let et=se(qe.point,qe.into);if((!We||et&&!ke)&&(We={part:qe.part,point:qe.point,into:qe.into},ke=et),ke)break}if(We){let qe=d[We.part];u.push(`\u9AD8\u7206\u6548\u679C\u51FB\u7A7F${Ja(qe)}\uFF08${qe.name.replace(/_dm$/,"")}\uFF0C${Math.round(Te.find(et=>et.part===We.part).eff)} \u6BEB\u7C73\uFF09\uFF0C\u5F62\u6210\u7834\u53E3${ke?"\uFF0C\u51B2\u51FB\u6CE2\u8FDB\u5165\u8F66\u5185":"\uFF0C\u5176\u540E\u4ECD\u6709\u95F4\u9699\u6216\u88C5\u7532"}`),ke&&($.inside=!0)}!We&&Number.isFinite($.shield)&&u.push(`\u88C5\u7532 ${Math.round($.shield)} \u6BEB\u7C73\u539A\u4E8E\u9AD8\u7206\u7A7F\u6DF1\uFF0C\u672A\u5F62\u6210\u7834\u53E3`)}let G=(Te,Pe,qe)=>{let et=0;for(let Oe of eo(r,Te,Pe,qe)){let it=d[Oe.part];(it.kind==="armor"||it.kind==="era")&&!(We&&Oe.part===We.part)&&(et+=Fe(Oe.part,Oe))}return et};v=new Set,d.forEach((Te,Pe)=>{if(Te.kind==="armor"||Te.kind==="era")return;let qe=[0,1,2].map(ot=>Tn(C[ot],Te.box.min[ot],Te.box.max[ot])),et=Math.hypot(..._n(qe,C));if(et>le||Te.room&&(!$.inside||Te.room!==ke||et>oe))return;let Oe=[0,1,2].map(ot=>(Te.box.min[ot]+Te.box.max[ot])/2),it=Math.hypot(..._n(Oe,C));it>.02&&G(C,bn(_n(Oe,C)),it)>0||E(Pe,"explosion",ge*(et<=oe?1:1-(et-oe)/Math.max(le-oe,.001)))});let Le=c.ex?c.ex[1]/c.m:0,de=[...o.explosive.frag].reverse().find(Te=>Te.fill<=Le)??o.explosive.frag[0];if(de){let Te=Math.max(c.m-(c.ex?.[1]??0),.01),Pe=It(de.count,Te,20),qe=It(de.radius,Y,2),et=It(de.pen,Y,4),Oe=It(de.dmg,Y,8),it=c.fr?.[1].length?c.fr[1]:[[0,180,1,1,1,1]],ot=c.fr?.[0]??1,Ke=it.map(ft=>Pe*ot*ft[2]),wt=Ke.reduce((ft,Ft)=>ft+Ft,0),Mt=Math.min(wt,160);it.forEach((ft,Ft)=>{let Tt=L(Ke[Ft]/Math.max(wt,1)*Mt);for(let on=0;on<Tt;on++){let Ct=B(N,ft[0],Math.min(ft[1],180));D(C,Ct,Math.min(qe*ft[3],8),[et*ft[4],et*ft[4]*.5],[Oe*ft[5],Oe*ft[5]*.5],"shatter",1,"fragment",We)}})}let W=v;v=null;let pe=o.explosive.pressure;if(!pe)return $;if(!c.pd)return $.struck=[...W].some(Te=>!jr.test(d[Te].name)&&K(d[Te].room)),$.inside&&u.push("\u8BE5\u5F39\u79CD\u6CA1\u6709\u8D85\u538B\u6548\u679C\uFF08APHE \u7C7B\u9700\u88C5\u836F\u4E0D\u5C11\u4E8E 170 \u514B TNT \u5F53\u91CF\uFF09"),$;let Z=new Set;for(let Te of W){let Pe=d[Te];Pe.room&&!jr.test(Pe.name)&&Z.add(Pe.room)}$.struck=[...Z].some(K);let Se=o.explosive.pressureOpen??pe,me=It(pe.inner,Y,1),at=It(pe.outer,Y,2),tt=It(pe.dmg,Y,40),At=It(Se.inner,Y,1),Me=It(Se.outer,Y,2),Ye=It(Se.dmg,Y,40),Ce=0;for(let Te of r.crewParts){let Pe=d[Te],qe=[0,1,2].map(Ke=>Tn(C[Ke],Pe.box.min[Ke],Pe.box.max[Ke])),et=Math.hypot(..._n(qe,C)),[Oe,it,ot]=Pe.room?[me,at,tt]:[At,Me,Ye];et>it||Pe.room&&!Z.has(Pe.room)||(E(Te,"pressure",ot*(et<=Oe?1:1-(et-Oe)/Math.max(it-Oe,.001))),Ce++)}return Ce?(p.push({center:C,radius:me}),u.push(Z.size?`\u8D85\u538B\uFF1A\u9AD8\u7206\u6548\u679C\u635F\u4F24\u4E86\u8231\u5BA4\u5185\u7684\u6A21\u5757\uFF0C\u8BE5\u8231\u5BA4 ${me.toFixed(1)} \u7C73\u5185\u7684\u4E58\u5458\u53D7 ${Math.round(tt)} \u70B9\u4F24\u5BB3\uFF08\u4E58\u5458\u8010\u4E45\u4E00\u822C\u4E3A 40\uFF09\uFF0C${at.toFixed(1)} \u7C73\u5904\u8870\u51CF\u4E3A\u96F6\uFF1B${Ce} \u540D\u4E58\u5458\u5728\u8303\u56F4\u5185`:`\u8D85\u538B\uFF1A\u51B2\u51FB\u6CE2\u76F4\u63A5\u4F5C\u7528\u4E8E\u88C5\u7532\u5916\u7684\u4E58\u5458\uFF08${Ce} \u540D\u5728\u8303\u56F4\u5185\uFF09`)):Z.size?u.push("\u9AD8\u7206\u6548\u679C\u635F\u4F24\u4E86\u8231\u5BA4\u5185\u7684\u6A21\u5757\uFF0C\u4F46\u8BE5\u8231\u5BA4\u6CA1\u6709\u4E58\u5458\u5728\u51B2\u51FB\u6CE2\u8303\u56F4\u5185"):$.inside&&u.push("\u51B2\u51FB\u6CE2\u8FDB\u5165\u8F66\u5185\uFF0C\u4F46\u672A\u635F\u4F24\u8231\u5BA4\u5185\u7684\u6A21\u5757\uFF0C\u6CA1\u6709\u89E6\u53D1\u8D85\u538B"),$},H={outcome:"miss",segments:b,explosions:g,pressure:p,modules:{},verdict:"noEffect",summary:"\u672A\u547D\u4E2D\u8F66\u8F86",log:u,crewKilled:0,crewTotal:0,ammoDetonated:!1,fire:!1,game:!0},ae=eo(r,t,R,80),Ae=ae.findIndex(C=>d[C.part].kind!=="crew");if(Ae<0)return _(H);let we=ae[Ae],je=xt(t,R,we.t);b.push({from:xt(je,R,-Math.min(we.t,6)),to:je,kind:"shell"});let Ve=d[we.part],ht=no(Math.acos(Tn(we.cos,0,1))),ie=a.mesh?.[r.triMesh[we.tri]],fe=ie?.zones?.[r.triFace[we.tri]]??qu(Ve.name,ie?.part.t===1,we.n,je),Ne=S==="cumulative"||S==="hesh"?o.k.cumulativePierce??.05:o.k.pierce??.05,Q=Ku(c,e,o,l.distances.map((C,N)=>[C,l.table[N]?.[0]??0]))*(1+Ne*(2*h()-1)),te=Vp(c,e);u.push(`\u547D\u4E2D${Ei[fe]}\uFF08${Ja(Ve)} ${Ve.name}\uFF09\uFF0C\u5165\u5C04\u89D2 ${ht.toFixed(1)}\xB0\uFF1B${S==="cumulative"?"\u5C04\u6D41\u7A7F\u6DF1":S==="hesh"?"\u788E\u7532\u7A7F\u6DF1":S==="he"?"\u88C5\u836F":"\u8BE5\u8DDD\u79BB\u7A7F\u6DF1"}${S==="he"?` TNT \u5F53\u91CF ${Hu(o,c).toFixed(2)} \u5343\u514B`:` ${Math.round(Q)} \u6BEB\u7C73`}`);let be={plate:Ve.name,zone:fe,point:je,angle:ht,armor:0,pen:Q,margin:0,measured:!0};if(H.hit=be,S==="he"){let C=O(xt(je,R,-.05),R,{part:we.part,crossing:we,point:je});return be.pen=C.pen,be.armor=Number.isFinite(C.shield)?C.shield:Ai(Ve,we,{type:"explosion",byNormal:!0,model:o}),be.margin=be.pen-be.armor,H.outcome=C.inside||C.struck?"pen":"noPen",_(H)}let Ie=S==="longRod"?"genericLongRod":S==="cumulative"||S==="hesh"?"cumulative":"generic",ee={type:Ie,caliber:x,slope:S==="kinetic"||S==="longRod"?c.pr[1]:null,model:o},ue=C=>[.01,.04,.08].some(N=>Wp(r.interior,xt(C,R,N))),ce=Q,re=!0,ve=0,De=!1,ye=we.t,Be=!1,$e=0,F=!1,mt=[],ct=S==="cumulative"?c.cu?.[1]??0:1/0;S==="cumulative"&&(u.push(`\u5F15\u4FE1\u89E6\u53D1\uFF0C\u91D1\u5C5E\u5C04\u6D41\u957F\u5EA6 ${ct.toFixed(1)} \u7C73${c.tandem?"\uFF0C\u4E32\u8054\u6218\u6597\u90E8":""}`),O(xt(je,R,-.05),R,{part:we.part,crossing:we,point:je}));let I=je;for(let C=Ae;C<ae.length;C++){let N=ae[C],V=d[N.part],Y=xt(t,R,N.t);if(S==="cumulative"){let $=Math.max(0,N.t-ye)*o.k.airArmor;if(ce-=$,re&&$>=1&&(ve+=$,mt.push(`\u7A7A\u9699 ${Math.round($)}`)),N.t-we.t>ct){ce=0,I=xt(t,R,we.t+ct),u.push("\u5C04\u6D41\u8D85\u51FA\u6709\u6548\u957F\u5EA6\u540E\u6D88\u6563");break}}if(ce<=0){I=Y;break}if(V.kind==="era"){if(m(N.part).dead)continue;let $=V.era,J=S==="cumulative"||S==="hesh"?$.c*(c.tandem?$.tandem:1):$.k;m(N.part).dead=!0;for(let oe of V.effects?.chain??[]){let le=d.findIndex(Re=>Re.name===oe);le>=0&&(m(le).dead=!0)}if(be.era??={name:String(V.props.armorClass??"\u7206\u70B8\u53CD\u5E94\u88C5\u7532"),value:J,part:V.name,point:Y},re&&(ve+=J),mt.push(`\u7206\u70B8\u53CD\u5E94\u88C5\u7532\uFF08${V.name.replace(/_dm$/,"")}\uFF09${Math.round(J)}`),u.push(`\u7206\u70B8\u53CD\u5E94\u88C5\u7532\uFF08${String(V.props.armorClass??"")}\uFF09\u88AB\u5F15\u7206\uFF0C${S==="cumulative"&&c.tandem?"\u4E32\u8054\u524D\u7F6E\u88C5\u836F\u5148\u884C\u5F15\u7206\uFF0C":""}\u7B49\u6548 ${Math.round(J)} \u6BEB\u7C73`),ye=N.exit??N.t,ce<J){ce=0,I=Y;break}ce-=J;continue}if(V.kind==="armor"){let $=no(Math.acos(Tn(N.cos,0,1))),J=x/Math.max(V.t,.5);if(re&&V.ricochet&&S!=="hesh"){let ge=Hp(o,c.pr[0],$,J);if(ge>0&&h()<ge){De=!0;let _e=bn(xt(R,N.n,-2*hi(R,N.n)));b.push({from:Y,to:xt(Y,_e,4),kind:"ricochet"}),u.push(`\u5165\u5C04\u89D2 ${$.toFixed(1)}\xB0\uFF0C\u8DF3\u5F39\u6982\u7387 ${Math.round(ge*100)}%\uFF0C\u70AE\u5F39\u8DF3\u98DE`),I=Y;break}}if(S==="hesh"){let ge=Ai(V,N,{type:"cumulative",byNormal:!0,model:o});if(ve=ge,ce>=ge){let _e=xt(t,R,N.exit??N.t+V.t/1e3),Fe=U(c.pr[4],_e,R,N.n,ce-ge,J);u.push(`\u788E\u7532\u5F39\u5728\u88C5\u7532\u5185\u8868\u9762\u5D29\u843D\u51FA ${Fe} \u5757\u788E\u7247\uFF08\u88C5\u7532 ${Math.round(ge)} \u6BEB\u7C73\uFF0C\u788E\u7532\u7A7F\u6DF1 ${Math.round(ce)} \u6BEB\u7C73\uFF09`),re=!ue(xt(_e,R,.01))}else u.push(`\u88C5\u7532 ${Math.round(ge)} \u6BEB\u7C73\u8D85\u8FC7\u788E\u7532\u7A7F\u6DF1\uFF0C\u672A\u4EA7\u751F\u5185\u90E8\u788E\u7247`);O(xt(Y,R,-.05),R,{part:N.part,crossing:N,point:Y}),ce=0,I=Y;break}let oe=Ai(V,N,ee);if(re&&(ve+=oe),mt.push(`${Ja(V)}\uFF08${V.name.replace(/_dm$/,"")}\uFF09${Math.round(oe)}`),ce<oe){I=xt(Y,R,((N.exit??N.t)-N.t)*Tn(ce/Math.max(oe,1),0,1)),ce=0;break}ce-=oe;let le=N.exit??N.t+V.t/1e3/Math.max(N.cos,.2),Re=xt(t,R,le);re&&ue(xt(Re,R,.01))&&(re=!1),V.shatters&&!re&&U(S==="cumulative"?c.pr[4]:c.pr[3],Re,R,N.n,ce,J,S==="cumulative"?c.cu?.[3]??1:1),c.fu&&c.ex&&!Be&&S==="kinetic"&&oe>=c.fu[1]&&(Be=!0,$e=le,u.push(`\u5F15\u4FE1\u5728 ${Math.round(oe)} \u6BEB\u7C73\u88C5\u7532\u4E0A\u89E6\u53D1\uFF0C\u5EF6\u8FDF ${c.fu[0]} \u7C73`)),ye=le}else{re&&(V.kind==="crew"||(V.kind==="ammo"||V.kind==="fuel")&&!/exterior/.test(V.name)||ue(Y))&&(re=!1);let $=te*Math.pow(Math.max(ce,0)/Math.max(Q,1),1/1.43),J=S==="cumulative"?c.cu?.[2]??0:_y(o,c,$);E(N.part,Ie,J,{fire:S==="cumulative"?c.cu?.[3]:c.hf,expl:c.he}),ce-=wl(V,Ie),ye=N.exit??N.t}if(Be&&!F&&ye>=$e+(c.fu?.[0]??0)){let $=xt(t,R,$e+(c.fu?.[0]??0));I=$,F=!0,ce=0,O($,R);break}I=xt(t,R,ye)}if(ce>0&&!De&&(I=xt(t,R,ye+.4)),Be&&!F){let C=xt(t,R,Math.min($e+(c.fu?.[0]??0),Math.hypot(..._n(I,t))));O(C,R),I=C}return!De&&S!=="hesh"&&Math.hypot(..._n(I,je))>.01&&b.push({from:je,to:I,kind:S==="cumulative"?"jet":"penetrator"}),be.armor=ve,be.margin=Q-ve,mt.length>1&&u.push(`\u5F39\u9053\u4E0A\u7684\u88C5\u7532\uFF08\u7B49\u6548\u6BEB\u7C73\uFF09\uFF1A${mt.join(" \u2192 ")}`),H.outcome=De?"ricochet":!re||ce>0?"pen":"noPen",S!=="hesh"&&(H.outcome==="noPen"&&u.push(`\u672A\u80FD\u51FB\u7A7F\uFF1A\u5916\u5C42\u7B49\u6548\u88C5\u7532 ${Math.round(ve)} \u6BEB\u7C73\uFF0C\u7A7F\u6DF1 ${Math.round(Q)} \u6BEB\u7C73`),H.outcome==="pen"&&u.push(`\u51FB\u7A7F\u88C5\u7532${ce>0?`\uFF0C\u5269\u4F59\u7A7F\u6DF1 ${Math.round(ce)} \u6BEB\u7C73`:""}`)),_(H);function _(C){let N=a.modules.filter(le=>le.kind==="crew");C.crewTotal=N.length;let V=new Map;d.forEach((le,Re)=>{le.module&&(V.get(le.module)??V.set(le.module,[]).get(le.module)).push(Re)});for(let le of a.modules){let Re=V.get(le.id)??[],ge="ok",_e=0,Fe=!1,ke=!1;for(let We of Re){let G=f.get(We);G&&(_e+=G.damage,G.dead?ge="destroyed":G.damage>=d[We].hp*.1&&ge==="ok"&&(ge="damaged"),Fe||=G.expl&&d[We].kind==="ammo",ke||=G.fire)}C.modules[le.id]={state:ge,damage:_e,...Fe?{detonated:Fe}:{},...ke?{fire:ke}:{}}}if(M)for(let le of N)C.modules[le.id].state="destroyed";C.ammoDetonated=M,C.fire=[...f.values()].some(le=>le.fire),w&&u.push("\u5F39\u836F\u6B89\u7206\u7ECF\u6CC4\u538B\u677F\u5411\u5916\u6392\u51FA\uFF0C\u4E58\u5458\u8231\u672A\u53D7\u6CE2\u53CA"),C.crewKilled=N.filter(le=>C.modules[le.id].state==="destroyed").length;let Y=C.crewTotal-C.crewKilled,$=a.modules.some(le=>C.modules[le.id].state!=="ok");M?(C.verdict="destroyed",C.summary="\u5F39\u836F\u6B89\u7206\uFF0C\u8F66\u8F86\u88AB\u6467\u6BC1"):C.crewTotal>0&&(Y===0||C.crewTotal>=2&&Y<2)?(C.verdict="knockedOut",C.summary=`\u4E58\u5458\u4F24\u4EA1 ${C.crewKilled}/${C.crewTotal}\uFF0C\u5931\u53BB\u6218\u6597\u529B`):$?(C.verdict="damaged",C.summary=C.crewKilled?`\u51FB\u4F24\uFF1A\u4E58\u5458\u9635\u4EA1 ${C.crewKilled} \u540D`:"\u51FB\u4F24\uFF1A\u6A21\u5757\u53D7\u635F"):(C.verdict="noEffect",C.summary=C.outcome==="pen"?"\u51FB\u7A7F\u4F46\u672A\u9020\u6210\u6709\u6548\u6740\u4F24":C.summary),C.outcome==="ricochet"?C.summary="\u8DF3\u5F39":C.outcome==="noPen"&&C.verdict==="noEffect"&&(C.summary=(C.hit?.margin??0)<0?`\u672A\u51FB\u7A7F\uFF08\u5DEE ${Math.round(-(C.hit?.margin??0))} \u6BEB\u7C73\uFF09`:"\u672A\u51FB\u7A7F"),C.fire&&C.verdict!=="destroyed"&&(C.summary+="\uFF0C\u8F66\u8F86\u8D77\u706B");let J=[...f.entries()].filter(([le,Re])=>d[le].kind!=="armor"&&d[le].kind!=="era"&&Re.damage>0).sort((le,Re)=>Re[1].damage-le[1].damage).slice(0,8).map(([le,Re])=>`${Ja(d[le])}${Re.dead?d[le].kind==="crew"?"\u9635\u4EA1":"\u88AB\u6467\u6BC1":"\u53D7\u635F"}\uFF08\u4F24\u5BB3 ${Math.round(Re.damage)} / \u8010\u4E45 ${Math.round(d[le].hp)}\uFF09`);J.length&&u.push(J.join("\uFF1B"));let oe=new Set;return C.log=u.filter(le=>!oe.has(le)&&!!oe.add(le)),C}}function Dy(i,e,t,n,s,r,a){let o=t.ex?t.ex[1]/t.m:0,l=[...e.explosive.frag].reverse().find(p=>p.fill<=o)??e.explosive.frag[0];if(!l)return!1;let c=It(l.radius,n,2),h=It(l.pen,n,4),u=t.fr?.[1].length?t.fr[1]:[[0,180,1,1,1,1]],d=Math.abs(r[1])<.9?[0,1,0]:[1,0,0],f=bn(to(r,d)),m=to(r,f),b=i.parts,g=(p,v,S)=>{let x=0;for(let M of eo(i,xt(s,p,.002),p,v)){let w=Qa(S,S*.5,Tn(M.t/v,0,1))-x;if(w<=0)return!1;let R=b[M.part];if(R.kind==="armor"||R.kind==="era"){if(M.part===a.part&&Math.hypot(..._n(xt(s,p,M.t),a.at))<.25)continue;let y=Ai(R,M,{type:"shatter",model:e});if(w<y)return!1;x+=y}else{if(R.room&&!jr.test(R.name))return!0;x+=wl(R,"shatter")}}return!1};for(let[p,v,,S,x]of u)for(let M of[.25,.75].map(w=>Qa(p,Math.min(v,180),w))){let w=Math.cos(M*Math.PI/180),R=Math.sin(M*Math.PI/180);for(let y=0;y<6;y++){let E=y/6*Math.PI*2,T=bn(xt(xt($a(r,w),f,R*Math.cos(E)),m,R*Math.sin(E)));if(!(hi(T,a.into)<=.2)&&g(T,Math.min(c*S,4),h*x))return!0}}return!1}var Ip=new WeakMap;function Ly(i,e,t,n){let{target:s,model:r,damage:a,shell:o,bullet:l}=i,c=s.parts,h=bn(n),u=Xu(l),d=eo(s,t,h,80),f=d.findIndex(se=>c[se.part].kind!=="crew");if(f<0)return null;let m=d[f],b=c[m.part],g=xt(t,h,m.t),p=no(Math.acos(Tn(m.cos,0,1))),v=r.mesh?.[s.triMesh[m.tri]],S=v?.zones?.[s.triFace[m.tri]]??qu(b.name,v?.part.t===1,m.n,g),[x,M]=a.k.ricochetTest??[.1,.6],w=u==="he"?0:u==="cumulative"||u==="hesh"?a.k.cumulativePierce??.05:a.k.pierce??.05,R={point:g,angle:p,zone:S,part:b.name},y=(se,O,H,ae,Ae)=>{let we=O*(1-w),je=O*(1+w),Ve={...R,armor:se,pen:O,low:we,high:je,ricochet:ae};return ae>=M?{...Ve,verdict:"ineffective",reason:`\u8DF3\u5F39\u6982\u7387 ${Math.round(ae*100)}%`}:H?we>=se&&ae<=x?{...Ve,verdict:"effective",reason:"\u53EF\u51FB\u7A7F"}:je>=se?{...Ve,verdict:"chance",reason:ae>x?`\u8DF3\u5F39\u6982\u7387 ${Math.round(ae*100)}%`:"\u7A7F\u6DF1\u6D6E\u52A8\u5185\u53EF\u80FD\u51FB\u7A7F"}:{...Ve,verdict:"ineffective",reason:"\u65E0\u6CD5\u51FB\u7A7F"}:{...Ve,verdict:Ae?"chance":"ineffective",reason:Ae??(je>=se?"\u7A7F\u8FC7\u5916\u90E8\u90E8\u4EF6\uFF0C\u672A\u8FDB\u5165\u8F66\u5185":"\u65E0\u6CD5\u51FB\u7A7F")}},E=se=>[.01,.04,.08].some(O=>Wp(s.interior,xt(se,h,O))),T=se=>xt(t,h,se.exit??se.t);if(u==="he"){let se=Hu(a,l),O=a.explosive.splash,H=It(O.pen,se,0),ae=It(O.core,se,It(O.inner,se,.2)),Ae=xt(g,h,-.05),we=[];(b.kind==="armor"||b.kind==="era")&&we.push({part:m.part,at:g,into:h,eff:Ai(b,m,{type:"explosion",byNormal:!0,model:a})});let je=Kp(s,Ae,ae);if(je&&je.part!==m.part&&we.push({part:je.part,at:je.point,into:$a(je.normal,-1),eff:Ai(c[je.part],{t:0,part:je.part,cos:1,n:je.normal},{type:"explosion",byNormal:!0,model:a})}),!we.length)return y(1/0,H,!1,0);let Ve=we.filter(te=>te.eff<=H);if(!Ve.length)return y(Math.min(...we.map(te=>te.eff)),H,!1,0);let ht=Ve.find(te=>Yp(s,te.at,te.into));if(ht)return y(ht.eff,H,!0,0);let ie=Ve[0],fe=Ip.get(i);fe||Ip.set(i,fe=new Map);let Ne=`${ie.part}|${ie.at.map(te=>Math.round(te*10)).join(",")}|${h.map(te=>Math.round(te*20)).join(",")}`,Q=fe.get(Ne);return Q===void 0&&fe.set(Ne,Q=Dy(s,a,l,se,Ae,h,ie)),Q?y(ie.eff,H,!1,0,"\u7834\u53E3\u540E\u65B9\u6709\u95F4\u9699\uFF0C\u5F39\u7247\u53EF\u80FD\u8FDB\u5165\u8F66\u5185"):{...y(ie.eff,H,!1,0),reason:"\u70B8\u5F00\u5916\u5C42\uFF0C\u4F46\u7834\u53E3\u540E\u65B9\u4E0D\u662F\u8F66\u5185"}}let P=Ku(l,e,a,o.distances.map((se,O)=>[se,o.table[O]?.[0]??0])),D=u==="longRod"?"genericLongRod":u==="cumulative"||u==="hesh"?"cumulative":"generic",B={type:D,caliber:l.c,slope:u==="kinetic"||u==="longRod"?l.pr[1]:null,model:a},L=u==="cumulative"?l.cu?.[1]??0:1/0,U=0,K=0,X=m.t;for(let se=f;se<d.length;se++){let O=d[se],H=c[O.part];if(u==="cumulative"&&(U+=Math.max(0,O.t-X)*a.k.airArmor,O.t-m.t>L))return y(U,P,!1,K,void 0);if(H.kind==="era"){U+=u==="cumulative"||u==="hesh"?H.era.c*(l.tandem?H.era.tandem:1):H.era.k,X=O.exit??O.t;continue}if(H.kind==="armor"){let Ae=no(Math.acos(Tn(O.cos,0,1)));if(H.ricochet&&u!=="hesh"&&(K=1-(1-K)*(1-Hp(a,l.pr[0],Ae,l.c/Math.max(H.t,.5)))),u==="hesh")return y(Ai(H,O,{type:"cumulative",byNormal:!0,model:a}),P,E(T(O)),0);if(U+=Ai(H,O,B),X=O.exit??O.t+H.t/1e3/Math.max(O.cos,.2),E(xt(t,h,X)))return y(U,P,!0,K);continue}let ae=xt(t,h,O.t);if(H.kind==="crew"||(H.kind==="ammo"||H.kind==="fuel")&&!/exterior/.test(H.name)||E(ae))return y(U,P,!0,K);U+=wl(H,D),X=O.exit??O.t}return y(U,P,!1,K)}function Ny(i,e,t,n,s=100,r=1){let a={runs:s,pen:0,ricochet:0,destroyed:0,knockedOut:0,ammo:0,fire:0,crewKilled:0,crew:{}};for(let o=0;o<s;o++){let l=Jp(i,e,t,n,r+o*7919);l.outcome==="pen"&&a.pen++,l.outcome==="ricochet"&&a.ricochet++,l.verdict==="destroyed"&&a.destroyed++,l.verdict==="knockedOut"&&a.knockedOut++,l.ammoDetonated&&a.ammo++,l.fire&&a.fire++,a.crewKilled+=l.crewKilled;for(let c of i.model.modules)c.kind==="crew"&&l.modules[c.id]?.state==="destroyed"&&(a.crew[c.id]=(a.crew[c.id]??0)+1)}return a}var ml={shell:14,ricochet:5,penetrator:3.2,jet:4.5,spall:2.2,fragment:2,spark:1.4,aim:3.2},Fy=.6,ms=(i,e)=>[i[0]-e[0],i[1]-e[1],i[2]-e[2]],qi=i=>Math.hypot(i[0],i[1],i[2]),gl=(i,e,t)=>qi(ms(i,e))<t,Vr=i=>{let e=Math.sin(i*12.9898+78.233)*43758.5453;return e-Math.floor(e)};function Uy(i,e){let t=[],n=[],s={},r=[],a=i.segments.filter(b=>b.kind==="shell"),o=a[0],l=0;a.forEach((b,g)=>{let p=l;l=g===0?Fy:p+Math.max(.12,qi(ms(b.to,b.from))/1.2),t.push({...b,kind:"shell",start:p,end:l})});let c=i.hit,h;if(c?.era?.point&&a.length>1){let b=t[0].end;n.push({center:c.era.point,radius:.55,start:b,duration:.4,kind:"era"}),c.era.part&&(h={part:c.era.part,at:b,point:c.era.point,value:c.era.value,deflection:c.era.deflection})}if(!c)return{hitAt:l,end:l,tracks:t,bursts:n,arrivals:s,fires:r,era:h};if(n.push({center:c.point,radius:i.outcome==="pen"?.45:.3,start:l,duration:.3,kind:"flash"}),i.outcome!=="pen"){let b=o?ms(o.from,o.to):[1,0,0],g=qi(b)||1;for(let p=0;p<14;p++){let v=[b[0]/g+(Vr(p)-.5)*1.6,b[1]/g+(Vr(p+40)-.5)*1.6,b[2]/g+(Vr(p+80)-.5)*1.6],S=.2+Vr(p+120)*.45,x=qi(v)||1,M=[c.point[0]+v[0]/x*S,c.point[1]+v[1]/x*S,c.point[2]+v[2]/x*S];t.push({from:c.point,to:M,kind:"spark",start:l,end:l+S/ml.spark})}}let u=i.explosions.map(b=>{let g=i.segments.find(p=>p.kind==="penetrator"&&gl(p.to,b.center,.06));return g?l+qi(ms(g.to,g.from))/ml.penetrator:l});i.segments.forEach((b,g)=>{if(b.kind==="shell")return;let p=b.kind==="aim"?h?.at??l:l;if(b.kind==="fragment"){let S=i.explosions.findIndex(x=>gl(b.from,x.center,.06));p=S>=0?u[S]:l}b.kind==="spall"&&(p+=qi(ms(b.from,c.point))/ml.penetrator+Vr(g)*.12);let v=ml[b.kind]*(b.kind==="spall"||b.kind==="fragment"?.8+Vr(g+7)*.4:1);t.push({from:b.from,to:b.to,kind:b.kind,start:p,end:p+qi(ms(b.to,b.from))/v})}),i.explosions.forEach((b,g)=>n.push({center:b.center,radius:b.radius,start:u[g],duration:.3,kind:"explosion"}));for(let b of i.pressure??[]){let g=i.explosions.findIndex(p=>gl(p.center,b.center,.01));n.push({center:b.center,radius:b.radius,start:g>=0?u[g]:l,duration:.5,kind:"pressure"})}for(let b of e.modules){let g=i.modules[b.id];if(!g||g.state==="ok"&&!g.fire&&!g.detonated)continue;let p=1/0;for(let v of t){if(v.kind==="shell"||v.kind==="spark"||v.kind==="ricochet"||v.kind==="aim")continue;let S=ms(v.to,v.from),x=qi(S);if(x<1e-6)continue;let M=vl(v.from,[S[0]/x,S[1]/x,S[2]/x],b);M&&M[0]<=x+.02&&(p=Math.min(p,v.start+Math.min(M[0],x)/x*(v.end-v.start)))}i.explosions.forEach((v,S)=>{let x=[0,1,2].map(M=>Math.min(Math.max(v.center[M],b.min[M]),b.max[M]));gl(x,v.center,v.radius)&&(p=Math.min(p,u[S]+.3*(qi(ms(x,v.center))/v.radius)))}),s[b.id]=p}let d=Math.max(l+.3,...t.map(b=>b.end));for(let b of Object.keys(s))Number.isFinite(s[b])||(s[b]=d);let f;for(let b of e.modules){let g=i.modules[b.id];if(!g)continue;let p=[0,1,2].map(v=>(b.min[v]+b.max[v])/2);if(g.detonated){let v=s[b.id]+.15;n.push({center:p,radius:1.8,start:v,duration:.7,kind:"fireball"}),f=Math.min(f??1/0,v)}g.fire&&r.push({id:b.id,center:p,at:s[b.id]+.1})}let m=Math.max(d,...n.map(b=>b.start+b.duration),...r.map(b=>b.at));return{hitAt:l,end:m,tracks:t,bursts:n,arrivals:s,fires:r,shakeAt:f,era:h}}var li=(i,e,t)=>Math.min(t,Math.max(e,i)),zu=128,Za=[8,4,2,1],Oy=.5,ky={effective:[40,205,70],chance:[255,200,0],ineffective:[235,40,40]},By={effective:"\u53EF\u51FB\u7A7F",chance:"\u53EF\u80FD\u51FB\u7A7F",ineffective:"\u65E0\u6CD5\u51FB\u7A7F"};function zy(i){let e=By[i.verdict],t=[],n=Number.isFinite(i.armor)?[`\u88C5\u7532 ${Math.round(i.armor)} \u6BEB\u7C73`,`\u7A7F\u6DF1 ${Math.round(i.pen)} \u6BEB\u7C73`]:[];return i.ricochet>=.01&&!i.reason.includes("\u8DF3\u5F39")&&n.push(`\u8DF3\u5F39 ${Math.round(i.ricochet*100)}%`),n.length&&t.push(n.join(" \xB7 ")),i.reason!==e&&i.reason!=="\u53EF\u51FB\u7A7F"&&t.push(i.reason),[e,t.join(`
`)]}var Tl={crew:4164863,ammo:14722342,fuel:15760170,engine:9082022,transmission:7306127,breech:10134453,turretDrive:5682342,fcs:5682342,radio:5682342},Gy={damaged:15911244,destroyed:15026253},Dp={shell:16761390,penetrator:16726832,spall:16752394,jet:4245759,fragment:16766474,ricochet:11449538,spark:16765562,aim:9147815},Vy={flash:16773569,era:16757575,explosion:16738816,fireball:16742938,pressure:16723258},fn=i=>new z(...i);function Hy(i){let e=new Vt,t=[];for(let n=1;n<i.length-1;n++)t.push(...i[0],...i[n],...i[n+1]);return e.setAttribute("position",new Rt(t,3)),e.computeVertexNormals(),e}function Lp(i){if(i.boxes){let r=new mn,a=new an({color:Tl[i.kind],roughness:.6});for(let o of i.boxes){let l=fn(o.max).sub(fn(o.min)),c=fn(o.min).add(fn(o.max)).multiplyScalar(.5),h=i.kind==="ammo"?.85:1,u=new dt(new si(l.x*h,l.y*h,l.z*h),a);u.position.copy(c),r.add(u)}return r.userData.material=a,r}let e=fn(i.max).sub(fn(i.min)),t=fn(i.min).add(fn(i.max)).multiplyScalar(.5),n=i.kind==="crew"?new ma(Math.min(e.x,e.z)*.38,e.y*.45,4,10):i.id==="ammo-carousel"?new Jn(e.x/2,e.x/2,e.y,24):new si(e.x,e.y,e.z),s=new dt(n,new an({color:Tl[i.kind],roughness:.6}));return s.position.copy(t),s.userData.module=i.id,s.userData.material=s.material,s}var Wy=lt.forwardRef(function(i,e){let t=lt.useRef(null),n=lt.useRef(i);n.current=i;let s=lt.useRef(null),[r,a]=lt.useState("");return lt.useImperativeHandle(e,()=>({view:o=>s.current?.view(o),replay:()=>s.current?.replay()}),[]),lt.useEffect(()=>{let o=t.current,l;try{l=new rl({antialias:!0,alpha:!0})}catch{a("\u5F53\u524D\u6D4F\u89C8\u5668\u65E0\u6CD5\u542F\u7528 WebGL\uFF0C\u65E0\u6CD5\u663E\u793A\u4E09\u7EF4\u6A21\u578B\u3002");return}l.setPixelRatio(Math.min(devicePixelRatio,2)),o.appendChild(l.domElement);let c=new Ts,h=new sn(40,1,.1,200),u=new ll(h,l.domElement);u.enableDamping=!0,u.maxPolarAngle=Math.PI*.49,u.minDistance=4,u.maxDistance=40,c.add(new Pa(16777215,4477030,1.6));let d=new Ls(16777215,1.6);d.position.set(6,10,4),c.add(d);let f=new Na(30,30,8952234,8952234);f.material.transparent=!0,f.material.opacity=.25,c.add(f);let m=new mn,b=new mn;c.add(m,b);let g=wp(c,l,m,o,h,u),p=[],v=new Map,S=new an({color:7043663,roughness:.85,metalness:.1,side:Mn,flatShading:!0}),x=S.clone();x.color.set(7767898);let M=S.clone();M.color.set(4936770);let w=S.clone();w.color.set(10976240);let R=new an({color:10134445,roughness:.8,transparent:!0,opacity:.35,depthWrite:!1,side:Mn}),y=[],E=new Map,T=null,P=new ki({color:1909811,transparent:!0,opacity:.55});function D(){let{model:Me}=n.current;for(let q of[...m.children])m.remove(q),q.traverse(xe=>{xe.geometry&&xe.geometry.dispose()});if(p=[],v=new Map,y=[],E=new Map,T=null,be=void 0,Me.mesh){let q=new Map;for(let xe of Me.modules)for(let ze of xe.parts??[])q.set(ze,xe);for(let{part:xe,zones:ze}of Me.mesh){let Ue=new Vt;if(Ue.setAttribute("position",new Rt(xe.v.map(nt=>nt/1e3),3)),Ue.setIndex(xe.i),Ue.computeVertexNormals(),xe.g==="int"){let nt=q.get(xe.n);if(!nt){let He=new dt(Ue,R);y.push(He),m.add(He);continue}let Ze=v.get(nt.id);Ze||(Ze=new mn,Ze.userData.material=new an({color:Tl[nt.kind],roughness:.6,side:Mn}),v.set(nt.id,Ze),m.add(Ze)),Ze.add(new dt(Ue,Ze.userData.material));continue}let Xe=new dt(Ue,xe.l?w:xe.g==="ext"?M:xe.t?x:S);Xe.userData.zones=ze,p.push(Xe);let Je=new Bi(new vr(Ue,35),P);m.add(Xe,Je),E.set(xe.n,[Xe,Je])}for(let xe of Me.modules){if(v.has(xe.id))continue;let ze=Lp(xe);v.set(xe.id,ze),m.add(ze)}ye();return}for(let q of Me.plates){let xe=new dt(Hy(q.points),q.part==="turret"?x:S);xe.userData.zone=q.zone,p.push(xe),m.add(xe),q.lofted||m.add(new Bi(new vr(xe.geometry),P))}let Ye=new an({color:2830134,roughness:.95}),Ce=new an({color:4870976,roughness:.8}),Te=Me.plates.filter(q=>q.part==="hull").flatMap(q=>q.points),Pe=Math.min(...Te.map(q=>q[1])),qe=Math.max(...Te.map(q=>q[0])),et=Math.min(...Te.map(q=>q[0])),Oe=li(Pe*.68,.24,.36),it=.08,ot=Oe+it,Ke=Oe*.82,wt=ot+Oe*.55,Mt=qe-.3-Ke,ft=et+.15+Ke,Ft=li(Math.round((Mt-ft-Ke*2)/(Oe*2.15))+1,5,7),Tt=Array.from({length:Ft},(q,xe)=>Mt-Ke-Oe*.6-xe*(Mt-ft-Ke*2-Oe*1.2)/(Ft-1)),on=q=>{let xe=[];for(let[nt,Ze,He]of[...Tt.map(St=>[St,ot,Oe]),[Mt,wt,Ke],[ft,wt,Ke]])for(let St=0;St<24;St++)xe.push([nt+(He+q)*Math.cos(St/24*Math.PI*2),Ze+(He+q)*Math.sin(St/24*Math.PI*2)]);xe.sort((nt,Ze)=>nt[0]-Ze[0]||nt[1]-Ze[1]);let ze=(nt,Ze,He)=>(Ze[0]-nt[0])*(He[1]-nt[1])-(Ze[1]-nt[1])*(He[0]-nt[0]),Ue=nt=>nt.reduce((Ze,He)=>{for(;Ze.length>=2&&ze(Ze[Ze.length-2],Ze[Ze.length-1],He)<=0;)Ze.pop();return Ze.push(He),Ze},[]),Xe=Ue(xe),Je=Ue([...xe].reverse());return[...Xe.slice(0,-1),...Je.slice(0,-1)].map(([nt,Ze])=>new Ee(nt,Ze))},Ct=new Mr(on(it));Ct.holes.push(new Rs(on(.005).reverse()));let Qt=li(Me.width*.17,.4,.64),en=Me.width/2-Qt/2-.08,Xi=new wa(Ct,{depth:Qt,bevelEnabled:!1,curveSegments:4});Xi.translate(0,0,-Qt/2);let Ki=new Jn(Oe,Oe,Qt*.8,24),A=new Jn(Oe*.35,Oe*.35,Qt*.86,12),j=new Jn(Ke,Ke,Qt*.8,20);for(let q of[1,-1]){let xe=new dt(Xi,Ye);xe.position.z=q*en,m.add(xe);for(let[ze,Ue,Xe]of[...Tt.map(Je=>[Je,ot,Ki]),[Mt,wt,j],[ft,wt,j]])for(let[Je,nt]of[[Xe,Ce],[A,Ye]]){let Ze=new dt(Je,nt);Ze.rotation.x=Math.PI/2,Ze.position.set(ze,Ue,q*en),m.add(Ze)}}let he=fn(Me.gun.to).sub(fn(Me.gun.from)).length(),ne=new dt(new Jn(Me.gun.radius,Me.gun.radius*1.15,he,16),x);ne.rotation.z=Math.PI/2,ne.position.copy(fn(Me.gun.from).add(fn(Me.gun.to)).multiplyScalar(.5)),m.add(ne);for(let q of Me.modules){let xe=Lp(q);v.set(q.id,xe),m.add(xe)}ye()}let B=typeof matchMedia=="function"&&matchMedia("(prefers-reduced-motion: reduce)").matches,L={shell:.022,ricochet:.02,penetrator:.034,jet:.03,spall:.009,fragment:.009,spark:.006,aim:0},U={shell:{dart:[.024,.45]},ricochet:{dart:[.022,.4]},penetrator:{dart:[.03,.4]},jet:{}},K=new Jt({color:16774358,transparent:!0,depthTest:!1,depthWrite:!1}),X=new Jn(1,.55,1,12).translate(0,-.5,0),se=new Jt({color:16776168,depthTest:!1,depthWrite:!1,transparent:!0}),O=new Jn(1,1,1,8,1,!0).translate(0,.5,0),H=Object.fromEntries(Object.entries(Dp).map(([Me,Ye])=>[Me,new Jt({color:Ye,transparent:!0,opacity:Me==="spall"||Me==="fragment"?.9:1,depthTest:!1,depthWrite:!1})])),ae=new Jt({color:1053724,transparent:!0,opacity:.45,depthTest:!1,depthWrite:!1}),Ae=new Jt({color:15133683,transparent:!0,opacity:.95,depthTest:!1,depthWrite:!1}),we=.14,je=.08,Ve=.014,ht=new z(0,1,0),ie=new Ps(1,10,8),fe=Object.fromEntries(Object.entries(Dp).map(([Me,Ye])=>[Me,new Jt({color:Me==="shell"?16774869:Ye,depthTest:!1,blending:Ns,transparent:!0})])),Ne=new ga(.12,.5,8),Q=[16734751,16753210,16765803].map(Me=>new Jt({color:Me,transparent:!0,opacity:.85,depthWrite:!1,blending:Ns})),te=new rt(16777215),be=null,Ie=null,ee=0,ue={tracks:[],bursts:[],fires:[]};function ce(){for(let Me of[...b.children])b.remove(Me),Me.traverse(Ye=>{let Ce=Ye;Ce.geometry&&![ie,Ne,O,X].includes(Ce.geometry)&&Ce.geometry.dispose(),Ce.userData.ownMaterial&&Ce.material.dispose()});ue={tracks:[],bursts:[],fires:[]},Ie=null}function re(Me){ce();let{model:Ye}=n.current;Ie=Uy(Me,Ye),ee=performance.now()-(B?(Ie.end+1)*1e3:0);for(let Ce of Ie.tracks){let Te=fn(Ce.to).sub(fn(Ce.from)),Pe=Te.length(),qe,et,Oe,it,ot,Ke=U[Ce.kind],wt=Ke?2:0;if(Ce.kind==="aim"){let ft=new ln().setFromUnitVectors(ht,Te.clone().normalize()),Ft=Te.clone().normalize().multiplyScalar(we+je);ot=[];for(let Tt=0;Tt*(we+je)<Pe;Tt++)for(let[on,Ct,Qt]of[[ae,Ve*1.9,3],[Ae,Ve,4]]){let en=new dt(O,on);en.position.copy(fn(Ce.from)).addScaledVector(Ft,Tt),en.quaternion.copy(ft),en.renderOrder=Qt,en.frustumCulled=!1,en.userData.r=Ct,en.userData.i=Tt,b.add(en),ot.push(en)}}else if(Pe>1e-4){let ft=new ln().setFromUnitVectors(ht,Te.clone().normalize()),Ft=L[Ce.kind];qe=new dt(O,H[Ce.kind]),qe.renderOrder=3+wt,qe.userData.r=Ft,Ce.kind!=="spark"&&(et=new dt(O,ae),et.renderOrder=2+wt,et.userData.r=Ft*1.9),Ke&&(Oe=new dt(O,K),Oe.renderOrder=4+wt,Oe.userData.r=Ft*.42),Ke?.dart&&(it=new dt(X,se),it.renderOrder=8,it.scale.set(Ke.dart[0],Ke.dart[1],Ke.dart[0]),it.quaternion.copy(ft),it.frustumCulled=!1,b.add(it));for(let Tt of[qe,et,Oe])Tt&&(Tt.position.copy(fn(Ce.from)),Tt.quaternion.copy(ft),Tt.frustumCulled=!1,b.add(Tt))}let Mt;Ce.kind!=="spark"&&Ce.kind!=="aim"&&(Mt=new dt(ie,fe[Ce.kind]),Mt.scale.setScalar(Ce.kind==="shell"?.075:Ce.kind==="penetrator"||Ce.kind==="jet"?.07:.024),Mt.renderOrder=9,b.add(Mt)),ue.tracks.push({track:Ce,length:Pe,tube:qe,sleeve:et,core:Oe,dashes:ot,tip:Mt,dart:it})}for(let Ce of Ie.bursts){let Te=new dt(new Ps(1,24,16),new Jt({color:Vy[Ce.kind],transparent:!0,depthWrite:!1,blending:Ce.kind==="explosion"||Ce.kind==="pressure"?ls:Ns}));Te.userData.ownMaterial=!0,Te.position.copy(fn(Ce.center)),b.add(Te),ue.bursts.push({burst:Ce,mesh:Te})}for(let Ce of Ie.fires){let Te=new mn;Te.position.copy(fn(Ce.center)),Q.forEach((Pe,qe)=>{let et=new dt(Ne,Pe);et.position.set((qe-1)*.12,.2,(qe*7%3-1)*.08),Te.add(et)}),b.add(Te),ue.fires.push({at:Ce.at,group:Te})}if(Me.hit){let Ce=new dt(new Ps(.07,16,12),new Jt({color:Me.outcome==="pen"?16726832:4245759,depthTest:!1}));Ce.userData.ownMaterial=!0,Ce.position.copy(fn(Me.hit.point)),b.add(Ce),ue.marker=Ce}}function ve(Me){let{model:Ye,result:Ce}=n.current,Te=Ie?(Me-ee)/1e3:1/0;for(let{track:Oe,length:it,tube:ot,sleeve:Ke,core:wt,dashes:Mt,tip:ft,dart:Ft}of ue.tracks){let Tt=li((Te-Oe.start)/Math.max(Oe.end-Oe.start,.001),0,1),on=[0,1,2].map(Ct=>Oe.from[Ct]+(Oe.to[Ct]-Oe.from[Ct])*Tt);Ft&&(Ft.visible=Tt>0&&(Tt<1||Oe.kind==="penetrator"),Ft.position.set(...on));for(let Ct of[ot,Ke,wt])Ct&&(Ct.visible=Te>=Oe.start&&Tt>0,Ct.scale.set(Ct.userData.r,Math.max(it*Tt,1e-4),Ct.userData.r));for(let Ct of Mt??[]){let Qt=li(it*Tt-Ct.userData.i*(we+je),0,we);Ct.visible=Te>=Oe.start&&Qt>0,Ct.scale.set(Ct.userData.r,Math.max(Qt,1e-4),Ct.userData.r)}ft&&(ft.visible=Tt>0&&Tt<1,ft.position.set(...on))}Ie&&(H.spark.opacity=1-li((Te-Ie.hitAt-.25)/.5,0,1));for(let{burst:Oe,mesh:it}of ue.bursts){let ot=(Te-Oe.start)/Oe.duration,Ke=it.material;if(Oe.kind==="flash"||Oe.kind==="era")it.visible=ot>=0&&ot<1,it.scale.setScalar(Oe.radius*(.3+.7*li(ot,0,1))),Ke.opacity=1-li(ot,0,1);else if(Oe.kind==="explosion"||Oe.kind==="pressure"){it.visible=ot>=0,it.scale.setScalar(Oe.radius*(.15+.85*li(ot,0,1)));let[wt,Mt,ft]=Oe.kind==="pressure"?[.32,.22,.1]:[.6,.42,.18];Ke.opacity=ot<1?wt-Mt*li(ot,0,1):ft}else it.visible=ot>=0&&ot<1.8,it.scale.setScalar(Oe.radius*(.25+.95*li(ot,0,1))),Ke.opacity=ot<1?.9-.5*ot:.4*(1-(ot-1)/.8)}ue.fires.forEach(({at:Oe,group:it},ot)=>{it.visible=Te>=Oe,it.children.forEach((Ke,wt)=>Ke.scale.set(1,.75+.35*Math.abs(Math.sin(Me*.011+ot*1.7+wt*2.3)),1))}),ue.marker&&(ue.marker.visible=!Ie||Te>=Ie.hitAt);let Pe=Ie?.era&&Te>=Ie.era.at?Ie.era.part:null;if(Pe!==T){for(let Oe of E.get(T??"")??[])Oe.visible=!0;for(let Oe of E.get(Pe??"")??[])Oe.visible=!1;T=Pe}let qe=Ie?.shakeAt!==void 0?Te-Ie.shakeAt:-1,et=qe>=0&&qe<.6?(1-qe/.6)*.05*Math.sin(qe*90):0;m.position.set(et,Math.abs(et)*.5,et*.6),b.position.copy(m.position);for(let[Oe,it]of v){let ot=Ye.modules.find(Ft=>Ft.id===Oe);if(!ot)continue;let Ke=Ce?.modules[Oe]?.state??"ok",wt=Ie?.arrivals[Oe]??1/0,Mt=it.userData.material,ft=Ke!=="ok"&&Te>=wt;ft&&Te-wt<.12?Mt.color.copy(te):Mt.color.set(ft?Gy[Ke]:Tl[ot.kind]),Mt.emissive.set(ft&&Ke==="destroyed"?5901583:0)}}function De(){Ie&&(ee=performance.now()-(B?(Ie.end+1)*1e3:0))}function ye(){g.update(n.current.vehicleId,!n.current.xray&&!n.current.overlay);let{result:Me,xray:Ye}=n.current,Ce=Ye;for(let Te of[S,x,M,w])Te.transparent=Ce,Te.opacity=Ce?Te===w?.8:.16:1,Te.depthWrite=!Ce;for(let Te of y)Te.visible=Ce;P.opacity=Ce?.35:.55;for(let Te of v.values())Te.visible=Ce;Me!==be&&(be=Me,Me?re(Me):ce()),ve(performance.now())}function Be(Me){let{model:Ye}=n.current,Ce=Math.max(Ye.length,5)*1.55*Math.max(1,1.1/h.aspect),Te=Ye.height*.45,Pe={front:[Ce,Te+.4,.001],side:[.001,Te+.4,Ce],rear:[-Ce,Te+.4,.001],oblique:[Ce*.92,Te+Ce*.36,Ce*.98],top:[Ce*.3,Ce,Ce*.2]};h.position.set(...Pe[Me]),u.target.set(0,Te,0),u.update(),g.frame()}s.current={view:Be,update:ye,rebuild:D,replay:De,analysis:()=>Fe()};let $e={analysisMap:{value:new Ui(new Uint8Array(4),1,1)},analysisSize:{value:new Ee(1,1)},analysisTop:{value:1},analysisOn:{value:0}};for(let Me of[S,x,M,w])Me.onBeforeCompile=Ye=>{Object.assign(Ye.uniforms,$e),Ye.fragmentShader=`uniform sampler2D analysisMap;
uniform vec2 analysisSize;
uniform float analysisTop;
uniform float analysisOn;
`+Ye.fragmentShader.replace("#include <dithering_fragment>",`#include <dithering_fragment>
          if (analysisOn > 0.5) {
            vec4 verdict = texture2D(analysisMap, vec2(gl_FragCoord.x / analysisSize.x, 1.0 - (analysisTop - gl_FragCoord.y) / analysisSize.y));
            gl_FragColor = vec4(gl_FragColor.rgb * (1.0 - verdict.a) + verdict.rgb, max(gl_FragColor.a, verdict.a * 0.7));
          }`)},Me.customProgramCacheKey=()=>"protection-analysis";let F={cols:1,rows:1,cell:1,data:new Uint8Array(4)},mt=()=>{let Me=o.clientWidth,Ye=o.clientHeight,Ce=Me/zu,Te=Math.max(1,Math.ceil(Ye/Ce));F={cols:zu,rows:Te,cell:Ce,data:new Uint8Array(zu*Te*4)},$e.analysisMap.value.dispose();let Pe=new Ui(F.data,F.cols,F.rows);Pe.magFilter=Pe.minFilter=qt,Pe.needsUpdate=!0,$e.analysisMap.value=Pe;let qe=l.getPixelRatio();$e.analysisSize.value.set(Me*qe,Te*Ce*qe),$e.analysisTop.value=l.domElement.height},ct=new Ar,I=new Ee,_=(Me,Ye,Ce,Te)=>(I.set(Me/Ce*2-1,-(Ye/Te)*2+1),ct.setFromCamera(I,h),{origin:h.position.toArray(),direction:ct.ray.direction.toArray()}),C=(Me,Ye,Ce,Te)=>{let{cols:Pe,rows:qe,data:et}=F,[Oe,it,ot]=Te?ky[Te]:[0,0,0],Ke=Te?Oy:0;for(let wt=Ye;wt<Math.min(Ye+Ce,qe);wt++)for(let Mt=Me;Mt<Math.min(Me+Ce,Pe);Mt++){let ft=((qe-1-wt)*Pe+Mt)*4;et[ft]=Oe*Ke,et[ft+1]=it*Ke,et[ft+2]=ot*Ke,et[ft+3]=Ke*255}},N=0,V,Y=()=>{let Me=++N;F.data.fill(0),$e.analysisOn.value=0;let{analyze:Ye,overlay:Ce,result:Te}=n.current,Pe=o.clientWidth,qe=o.clientHeight;if(!Ye||!Ce||Te||!Pe||!qe)return;let et=0,Oe=0,it=()=>{if(Me!==N)return;let ot=performance.now()+10,Ke=Za[et],wt=Math.ceil(F.cols/Ke),Mt=Math.ceil(F.rows/Ke);for(;performance.now()<ot;){if(Oe>=wt*Mt){if(++et>=Za.length)break;Ke=Za[et],wt=Math.ceil(F.cols/Ke),Mt=Math.ceil(F.rows/Ke),Oe=0;continue}let ft=Oe%wt*Ke,Ft=Math.floor(Oe/wt)*Ke;Oe++;let{origin:Tt,direction:on}=_((ft+Ke/2)*F.cell,(Ft+Ke/2)*F.cell,Pe,qe);C(ft,Ft,Ke,Ye(Tt,on)?.verdict)}$e.analysisMap.value.needsUpdate=!0,$e.analysisOn.value=1,o.dataset.analysis=et<Za.length?"running":"done",et<Za.length&&requestAnimationFrame(it)};o.dataset.analysis="running",requestAnimationFrame(it)},$=document.createElement("div");$.className="shot-reticle",$.setAttribute("aria-hidden","true"),$.innerHTML='<svg viewBox="-20 -20 40 40"><circle r="9"/><path d="M-18 0H-12M12 0H18M0 -18V-12M0 12V18"/><circle class="dot" r="1.6"/></svg><span><b></b><small></small></span>',o.appendChild($);let J=$.querySelector("b"),oe=$.querySelector("small"),le=null,Re=!1,ge=()=>{Re=!1;let{analyze:Me}=n.current,Ye=l.domElement.getBoundingClientRect(),Ce=le&&_(le.x,le.y,Ye.width,Ye.height),Te=Ce&&Me?Me(Ce.origin,Ce.direction):null;if(!le||!Te){$.style.display="none",l.domElement.style.cursor==="none"&&(l.domElement.style.cursor="grab");return}let[Pe,qe]=zy(Te);$.style.display="block",$.style.transform=`translate(${le.x}px, ${le.y}px)`,$.dataset.verdict=Te.verdict,$.classList.toggle("flip",le.x>Ye.width-230),J.textContent=Pe,oe.textContent=qe},_e=Me=>{le=Me,Re||(Re=!0,requestAnimationFrame(ge))},Fe=()=>{N++,$e.analysisOn.value=0,delete o.dataset.analysis,clearTimeout(V),V=setTimeout(Y,180),le&&_e(le)};u.addEventListener("change",Fe);let ke=new Ar,We=new Ee,G=null,Le=Me=>{let Ye=l.domElement.getBoundingClientRect();return We.set((Me.clientX-Ye.left)/Ye.width*2-1,-((Me.clientY-Ye.top)/Ye.height)*2+1),ke.setFromCamera(We,h),ke.intersectObjects(p,!1)[0]},de=Me=>{G={x:Me.clientX,y:Me.clientY}},W=Me=>{if(!G||Math.hypot(Me.clientX-G.x,Me.clientY-G.y)>6){G=null;return}G=null;let Ye=Le(Me);if(!Ye)return;let Ce=h.position.clone(),Te=Ye.point.clone().sub(Ce).normalize();n.current.onShoot(Ce.toArray(),Te.toArray())},pe=null,Z=Me=>{if(Me.buttons){_e(null);return}let Ye=Le(Me),Ce=Ye?.object.userData.zone??Ye?.object.userData.zones?.[Ye.faceIndex??-1]??null,Te=!!Ye&&!!n.current.analyze&&Me.pointerType==="mouse";l.domElement.style.cursor=Ye?Te?"none":"crosshair":"grab";let Pe=l.domElement.getBoundingClientRect();_e(Te?{x:Me.clientX-Pe.left,y:Me.clientY-Pe.top}:null),Ce!==pe&&(pe=Ce,n.current.onHover(Ce))},Se=()=>{_e(null),pe&&(pe=null,n.current.onHover(null))};l.domElement.addEventListener("pointerdown",de),l.domElement.addEventListener("pointerup",W),l.domElement.addEventListener("pointermove",Z),l.domElement.addEventListener("pointerleave",Se);let me=()=>{let{clientWidth:Me,clientHeight:Ye}=o;!Me||!Ye||(l.setSize(Me,Ye,!1),h.aspect=Me/Ye,h.updateProjectionMatrix(),mt(),Fe())},at=new ResizeObserver(me);at.observe(o),me(),D(),Be("oblique");let tt=0,At=()=>{tt=requestAnimationFrame(At),u.update(),ve(performance.now()),l.render(c,h)};return At(),()=>{g.dispose(),cancelAnimationFrame(tt),N++,clearTimeout(V),at.disconnect(),u.removeEventListener("change",Fe),u.dispose(),$e.analysisMap.value.dispose(),$.remove(),l.domElement.removeEventListener("pointerdown",de),l.domElement.removeEventListener("pointerup",W),l.domElement.removeEventListener("pointermove",Z),l.domElement.removeEventListener("pointerleave",Se),c.traverse(Me=>{let Ye=Me;Ye.geometry?.dispose();let Ce=Ye.material;(Array.isArray(Ce)?Ce:Ce?[Ce]:[]).forEach(Te=>Te.dispose())}),l.dispose(),l.domElement.remove(),s.current=null}},[]),lt.useEffect(()=>{s.current?.rebuild()},[i.model]),lt.useEffect(()=>{s.current?.update()},[i.result,i.xray,i.vehicleId,i.overlay]),lt.useEffect(()=>{s.current?.analysis()},[i.analyze,i.overlay,i.result,i.model]),k.jsx("div",{className:"shot-scene",ref:t,children:r&&k.jsx("p",{className:"shot-scene-error",role:"alert",children:r})})}),jy={us:"\u7F8E\u56FD",germ:"\u5FB7\u56FD",ussr:"\u82CF\u8054",uk:"\u82F1\u56FD",jp:"\u65E5\u672C",cn:"\u4E2D\u56FD",it:"\u610F\u5927\u5229",fr:"\u6CD5\u56FD",sw:"\u745E\u5178",il:"\u4EE5\u8272\u5217"},Np={typeLightTank:"\u8F7B\u578B\u5766\u514B",typeMediumTank:"\u4E2D\u578B\u5766\u514B",typeHeavyTank:"\u91CD\u578B\u5766\u514B",typeTankDestroyer:"\u5766\u514B\u6B7C\u51FB\u8F66",typeSPAA:"\u9632\u7A7A\u8F66"},ps=i=>jy[i.split("_")[0]]??"",_l=i=>i.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]/gu,""),Fp=["us","germ","ussr","uk","jp","cn","it","fr","sw","il"];function Up({label:i,items:e,value:t,onChange:n}){let s=lt.useId(),r=lt.useRef(null),a=lt.useRef(null),[o,l]=lt.useState(!1),[c,h]=lt.useState(""),[u,d]=lt.useState(0),f=lt.useMemo(()=>{let x=new Map,M=new Map;for(let w of e){x.set(w.name,(x.get(w.name)??0)+1);let R=w.name+ps(w.id);M.set(R,(M.get(R)??0)+1)}return new Map(e.map(w=>[w.id,(x.get(w.name)??0)<2?w.name:(M.get(w.name+ps(w.id))??0)<2?`${w.name}\uFF08${ps(w.id)}\uFF09`:`${w.name}\uFF08${w.id}\uFF09`]))},[e]),m=lt.useMemo(()=>new Map(e.map(x=>[x.id,_l(`${x.name} ${x.id} ${ps(x.id)} ${Np[x.type??""]??""}`)])),[e]),b=lt.useMemo(()=>{let x=c.trim().split(/\s+/).map(_l).filter(Boolean);if(x.length){let w=x.join(""),R=y=>_l(y.name).startsWith(w)?0:_l(y.name).includes(w)?1:2;return e.filter(y=>x.every(E=>m.get(y.id).includes(E))).sort((y,E)=>R(y)-R(E))}let M=w=>{let R=Fp.indexOf(w.id.split("_")[0]);return R<0?Fp.length:R};return[...e].sort((w,R)=>M(w)-M(R))},[e,c,m]),g=b,p=!c.trim();lt.useEffect(()=>{d(0)},[c]),lt.useEffect(()=>{o&&a.current?.querySelector(`[data-index="${u}"]`)?.scrollIntoView({block:"nearest"})},[u,o]);function v(x){n(x.id),l(!1),h(""),r.current?.blur()}let S=t?f.get(t)??"":"";return k.jsxs("div",{className:"shot-field shot-picker",children:[k.jsx("label",{htmlFor:`${s}-input`,children:i}),k.jsxs("div",{className:"shot-picker-box",children:[k.jsx("input",{ref:r,id:`${s}-input`,role:"combobox","aria-expanded":o,"aria-controls":`${s}-list`,"aria-autocomplete":"list","aria-activedescendant":o&&g[u]?`${s}-${g[u].id}`:void 0,value:o?c:S,placeholder:o?`\u641C\u7D22 ${e.length} \u8F86\u8F66\uFF1A\u540D\u79F0\u3001\u56FD\u5BB6\u6216\u8F66\u578B`:"\u9009\u62E9\u8F66\u8F86",onFocus:()=>{l(!0),h("")},onBlur:()=>l(!1),onChange:x=>{h(x.target.value),l(!0)},onKeyDown:x=>{x.key==="ArrowDown"?(x.preventDefault(),l(!0),d(M=>Math.min(M+1,g.length-1))):x.key==="ArrowUp"?(x.preventDefault(),d(M=>Math.max(M-1,0))):x.key==="Enter"&&o&&g[u]?(x.preventDefault(),v(g[u])):x.key==="Escape"&&(l(!1),r.current?.blur())}}),k.jsx(jv,{size:16,"aria-hidden":"true"})]}),o&&k.jsxs("ul",{ref:a,id:`${s}-list`,role:"listbox",className:"shot-picker-list",onMouseDown:x=>x.preventDefault(),children:[g.map((x,M)=>[p&&(M===0||ps(g[M-1].id)!==ps(x.id))&&k.jsx("li",{role:"presentation",className:"shot-picker-group",children:ps(x.id)||"\u5176\u4ED6"},`group-${x.id}`),k.jsxs("li",{id:`${s}-${x.id}`,"data-index":M,role:"option","aria-selected":x.id===t,className:M===u?"active":void 0,onMouseEnter:()=>d(M),onClick:()=>v(x),children:[k.jsx("b",{children:f.get(x.id)}),k.jsx("small",{children:[p?"":ps(x.id),Np[x.type??""]].filter(Boolean).join(" \xB7 ")})]},x.id)]),!b.length&&k.jsx("li",{className:"shot-picker-empty",children:"\u6CA1\u6709\u5339\u914D\u7684\u8F66\u8F86"})]})]})}var qy=7,Op=i=>(i.rank??0)>=qy,Xy=[{zone:"hullUpper",from:"front"},{zone:"hullLower",from:"front"},{zone:"turretFront",from:"front"},{zone:"mantlet",from:"front"},{zone:"hullSide",from:"side"},{zone:"turretSide",from:"side"},{zone:"hullRear",from:"rear"},{zone:"turretRoof",from:"above"}],Ky=[["oblique","\u659C\u4FA7"],["front","\u6B63\u9762"],["side","\u4FA7\u9762"],["rear","\u540E\u65B9"],["top","\u4FEF\u89C6"]],Yy={ok:"\u5B8C\u597D",damaged:"\u53D7\u635F",destroyed:"\u6467\u6BC1"},Jy={miss:"\u672A\u547D\u4E2D",ricochet:"\u8DF3\u5F39",noPen:"\u672A\u51FB\u7A7F",pen:"\u51FB\u7A7F"},bl=new URLSearchParams(location.search);function Zy(){let[i,e]=lt.useState([]),[t,n]=lt.useState([]),[s,r]=lt.useState(null),[a,o]=lt.useState({}),[l,c]=lt.useState(""),[h,u]=lt.useState(bl.get("a")??""),[d,f]=lt.useState(bl.get("s")??""),[m,b]=lt.useState(bl.get("t")??""),[g,p]=lt.useState(Number(bl.get("r"))||1e3),[v,S]=lt.useState(0),[x,M]=lt.useState(!1),[w,R]=lt.useState(!1),[y,E]=lt.useState(null),[T,P]=lt.useState(null),[D,B]=lt.useState(null),L=lt.useRef(null),U=lt.useRef(1),K=lt.useRef(null);lt.useEffect(()=>{Promise.all(["/shot/rollback-20261111/targets.json","/shot/rollback-20261111/attackers.json"].map(_=>fetch(_).then(C=>{if(!C.ok)throw Error("\u6A21\u62DF\u6570\u636E\u52A0\u8F7D\u5931\u8D25");return C.json()}))).then(([_,C])=>{let N=_.targets.filter(Op),V=C.attackers.filter(Op);e(N),n(V),o(C.bullets??{}),b(Y=>Y&&N.some($=>$.id===Y)?Y:(N.find($=>$.name==="\u8C79 2A6")??N[0]).id),u(Y=>Y&&V.some($=>$.id===Y)?Y:(V.find($=>$.name==="T-90M")??V[0]).id)}).catch(_=>c(_.message)),fetch("/shot/rollback-20261111/damage-model.json").then(_=>_.ok?_.json():null).then(r).catch(()=>{})},[]);let X=t.find(_=>_.id===h),se=["apfsds","apds","apcr","ap","aphe","heat","hesh","he"],O=X?.shells.find(_=>_.name===d)??[...X?.shells??[]].sort((_,C)=>se.indexOf(_.family)-se.indexOf(C.family))[0],H=i.find(_=>_.id===m),[ae,Ae]=lt.useState(null);lt.useEffect(()=>{Ae(null)},[m]);let[we,je]=lt.useState(new Set),[Ve,ht]=lt.useState(null);lt.useEffect(()=>{fetch("/shot/rollback-20261111/geometry/index.json").then(_=>_.ok?_.json():{vehicles:[]}).then(_=>je(new Set(_.vehicles))).catch(()=>{})},[]),lt.useEffect(()=>{if(!m||!i.length||!we.has(m)||Ve?.id===m)return;let _=new AbortController,C=V=>fetch(V,{signal:_.signal}).then(Y=>Y.ok?Y.json():null),N=i.find(V=>V.id===m)?.dm;return Promise.all([C(`/shot/rollback-20261111/geometry/${m}.json`),C(`/shot/rollback-20261111/mesh/${m}.json`).catch(()=>null),N?C(N).catch(()=>null):null]).then(([V,Y,$])=>{V&&!_.signal.aborted&&ht({id:m,data:V,mesh:Y??void 0,doc:$??void 0})}).catch(()=>{}),()=>_.abort()},[m,we,Ve?.id,i]);let ie=Ve?.id===m?Ve.data:void 0,fe=Ve?.id===m?Ve.mesh:void 0,Ne=Ve?.id===m?Ve.doc:void 0,Q=ae??(H?xl(H,ie):{upper:0,lower:0}),te=lt.useMemo(()=>H?iy(H,Q,ie,fe):null,[H,Q.upper,Q.lower,ie,fe]),be=lt.useMemo(()=>te?.mesh&&Ne&&s?Sy(te,Ne,s):null,[te,Ne,s]),Ie=O?.bullet?a[O.bullet]:void 0,ee=lt.useMemo(()=>be&&te&&s&&O&&Ie?{target:be,model:te,damage:s,shell:O,bullet:Ie}:null,[be,te,s,O,Ie]),ue=lt.useMemo(()=>ee?(_,C)=>Ly(ee,g,_,C):void 0,[ee,g]),ce=O&&Ie&&s?Ku(Ie,g,s,O.distances.map((_,C)=>[_,O.table[C]?.[0]??0])):void 0,re=y&&te&&te.modules.every(_=>y.modules[_.id])?y:null;lt.useEffect(()=>{let _=new URL(location.href),C=(N,V)=>{V?_.searchParams.set(N,V):_.searchParams.delete(N)};C("a",h),C("s",O?.name),C("t",m),C("r",String(g)),history.replaceState(null,"",_)},[h,O,m,g]),lt.useEffect(()=>{E(null),P(null),L.current=null},[h,O,m,g,te]);let ve=!!H&&we.has(H.id)&&Ve?.id!==H.id;function De(){E(null),P(null),L.current=null,B(null),M(!1)}function ye(_,C){!te||!H||!O||ve||(L.current={origin:_,direction:C},U.current+=1,E(ee?Jp(ee,g,_,C,U.current):zp(te,H,O,g,_,C,U.current)),P(null),M(!0))}function Be(_,C){if(!te)return;let N=C==="front"?[-1,0,0]:C==="rear"?[1,0,0]:C==="side"?[0,0,-1]:[-.5,-.87,0],V=(te.surface?sy(te,_,N):void 0)??$e(_,C);if(!V)return;let Y=v*Math.PI/180,$=[N[0]*Math.cos(Y)-N[2]*Math.sin(Y),N[1],N[0]*Math.sin(Y)+N[2]*Math.cos(Y)];ye([V[0]-$[0]*15,V[1]-$[1]*15,V[2]-$[2]*15],$)}function $e(_,C){let N=te.plates.find(Y=>Y.zone===_&&(C!=="side"||Y.normal[2]>0))??te.plates.find(Y=>Y.zone===_);if(!N)return;let V=N.points.reduce((Y,$)=>[Y[0]+$[0],Y[1]+$[1],Y[2]+$[2]],[0,0,0]).map(Y=>Y/N.points.length);return _==="turretFront"?V[2]=Math.max(...N.points.map(Y=>Y[2]))*.75:C!=="side"&&(V[2]+=.15),V}function F(){!te||!H||!O||!L.current||P(ee?Ny(ee,g,L.current.origin,L.current.direction,100,U.current*101):dy(te,H,O,g,L.current.origin,L.current.direction,100,U.current*101))}let mt=te?.modules.filter(_=>_.kind==="crew")??[],ct=te?.modules.filter(_=>_.kind!=="crew"&&re&&re.modules[_.id].state!=="ok")??[],I=D&&H?.armor[D];return k.jsxs("div",{className:"shot-page",children:[k.jsx(Hv,{current:"/penetration/"}),k.jsxs("main",{className:"shot-main",children:[k.jsxs("div",{className:"shot-heading",children:[k.jsx("span",{className:"shot-eyebrow",children:"SHOT SIMULATOR"}),k.jsx("h1",{children:"\u51FB\u7A7F\u6A21\u62DF"})]}),l?k.jsx("div",{role:"alert",className:"shot-empty",children:l}):!te||!H||!X?k.jsx("div",{role:"status",className:"shot-empty",children:"\u6B63\u5728\u52A0\u8F7D\u6A21\u62DF\u6570\u636E\u2026"}):k.jsxs("div",{className:"shot-layout",children:[k.jsxs("section",{className:"shot-panel shot-controls","aria-label":"\u5C04\u51FB\u8BBE\u7F6E",children:[k.jsx("h2",{children:"\u653B\u51FB\u65B9"}),k.jsx(Up,{label:"\u653B\u51FB\u8F66\u8F86",items:t,value:h,onChange:_=>{_!==h&&(De(),u(_),f(""))}}),k.jsxs("label",{className:"shot-field",children:[k.jsx("span",{children:"\u5F39\u836F"}),k.jsx("select",{value:O?.name,onChange:_=>f(_.target.value),children:X.shells.map(_=>k.jsxs("option",{value:_.name,children:[_.belt?_.name==="Default"?"\u9ED8\u8BA4\u5F39\u94FE":`${_.name}\uFF08\u5F39\u94FE\uFF09`:_.name," \xB7 ",Ep[_.family]]},_.name))})]}),O&&k.jsxs("dl",{className:"shot-facts",children:[k.jsxs("div",{children:[k.jsx("dt",{children:"\u5F39\u79CD"}),k.jsxs("dd",{children:[Ep[O.family],"\uFF08",O.type,"\uFF09"]})]}),O.belt&&k.jsx("p",{className:"shot-muted",children:"\u5F39\u94FE\u6309\u5176\u4E2D\u7A7F\u6DF1\u6700\u9AD8\u7684\u5F39\u79CD\uFF0C\u6A21\u62DF\u5355\u53D1\u547D\u4E2D\u3002"}),O.caliber&&k.jsxs("div",{children:[k.jsx("dt",{children:"\u53E3\u5F84"}),k.jsxs("dd",{children:[O.caliber," \u6BEB\u7C73"]})]}),O.velocity&&k.jsxs("div",{children:[k.jsx("dt",{children:"\u521D\u901F"}),k.jsxs("dd",{children:[O.velocity," \u7C73/\u79D2"]})]}),O.tnt?k.jsxs("div",{children:[k.jsx("dt",{children:"TNT \u5F53\u91CF"}),k.jsxs("dd",{children:[O.tnt," \u5343\u514B"]})]}):null,k.jsxs("div",{children:[k.jsx("dt",{children:"\u5782\u76F4\u7A7F\u6DF1"}),k.jsx("dd",{children:ce!==void 0?`${Math.round(ce)} \u6BEB\u7C73\uFF08${g} \u7C73\uFF09`:`${O.table[0][0]} \u6BEB\u7C73\uFF08${O.distances[0]} \u7C73\uFF09`})]})]}),k.jsxs("label",{className:"shot-field",children:[k.jsxs("span",{children:["\u5C04\u51FB\u8DDD\u79BB ",k.jsxs("b",{children:[g," \u7C73"]})]}),k.jsx("input",{type:"range",min:10,max:2500,step:10,value:g,onChange:_=>p(Number(_.target.value))})]}),k.jsx("h2",{children:"\u76EE\u6807"}),k.jsx(Up,{label:"\u76EE\u6807\u8F66\u8F86",items:i,value:m,onChange:_=>{_!==m&&(De(),b(_))}}),k.jsxs("p",{className:"shot-crew-line",children:["\u4E58\u5458 ",H.crew.length," \u4EBA\uFF1A",H.crew.map(_=>yl[_]??_).join("\u3001"),ie?" \xB7 \u88C5\u7532\u4E0E\u5185\u90E8\u5E03\u5C40\uFF1A\u6E38\u620F\u635F\u4F24\u6A21\u578B\u5B9E\u6D4B":H.armor.turretFront?.volumetric?" \xB7 \u70AE\u5854\u6B63\u9762\u6570\u503C\u53EF\u80FD\u504F\u4F4E":"",H.autoloader?" \xB7 \u81EA\u52A8\u88C5\u5F39\u673A":"",H.bustle?H.blowout?" \xB7 \u5C3E\u8231\u5F39\u836F\u5E26\u6CC4\u538B\u677F":" \xB7 \u5C3E\u8231\u5F39\u836F":""]}),ie?.hullProfile?k.jsx("div",{className:"shot-slopes",children:k.jsxs("p",{className:"shot-muted",children:["\u8F66\u4F53\u5916\u5F62\u4E3A\u6E38\u620F\u635F\u4F24\u6A21\u578B\u5B9E\u6D4B\uFF1A\u9996\u4E0A\u503E\u89D2 ",k.jsxs("b",{children:[Q.upper,"\xB0"]}),"\u3001\u9996\u4E0B\u503E\u89D2 ",k.jsxs("b",{children:[Q.lower,"\xB0"]}),"\uFF08\u4E0E\u7AD6\u76F4\u65B9\u5411\u5939\u89D2\uFF09\u3002"]})}):k.jsxs("div",{className:"shot-slopes",children:[k.jsxs("label",{className:"shot-field",children:[k.jsxs("span",{children:["\u8F66\u4F53\u4E0A\u9996\u503E\u89D2 ",k.jsxs("b",{children:[Q.upper,"\xB0"]})]}),k.jsx("input",{type:"range",min:0,max:85,step:1,value:Q.upper,onChange:_=>Ae({...Q,upper:Number(_.target.value)})})]}),k.jsxs("label",{className:"shot-field",children:[k.jsxs("span",{children:["\u8F66\u4F53\u4E0B\u9996\u503E\u89D2 ",k.jsxs("b",{children:[Q.lower,"\xB0"]})]}),k.jsx("input",{type:"range",min:0,max:70,step:1,value:Q.lower,onChange:_=>Ae({...Q,lower:Number(_.target.value)})})]}),k.jsxs("p",{className:"shot-muted",children:[ae?"\u5DF2\u624B\u52A8\u8C03\u6574\u503E\u89D2\u3002":xl(H,ie).source==="measured"?"\u503E\u89D2\u4E3A\u6E38\u620F\u635F\u4F24\u6A21\u578B\u5B9E\u6D4B\u503C\u3002":xl(H).source==="reference"?"\u6E38\u620F\u6587\u4EF6\u4E0D\u542B\u88C5\u7532\u503E\u89D2\uFF0C\u5F53\u524D\u4E3A\u8BE5\u8F66\u7CFB\u7684\u53C2\u8003\u5B9E\u8F66\u503E\u89D2\u3002":`\u6E38\u620F\u6587\u4EF6\u4E0D\u542B\u88C5\u7532\u503E\u89D2\uFF0C\u5F53\u524D\u6309\u8F66\u8F86\u7EA7\u522B\u4F30\u7B97\uFF08${H.rank?`${"\u2160 \u2161 \u2162 \u2163 \u2164 \u2165 \u2166 \u2167".split(" ")[H.rank-1]??H.rank} \u7EA7`:"\u7EA7\u522B\u672A\u77E5"}\uFF09\uFF0C\u53EF\u6309\u5B9E\u8F66\u8C03\u6574\u3002`,ae&&k.jsx("button",{type:"button",className:"shot-link",onClick:()=>Ae(null),children:"\u6062\u590D\u9ED8\u8BA4\u503C"})]})]}),k.jsx("h2",{children:"\u5FEB\u6377\u5C04\u51FB"}),k.jsxs("label",{className:"shot-field",children:[k.jsxs("span",{children:["\u5C04\u51FB\u65B9\u4F4D\u89D2 ",k.jsxs("b",{children:[v,"\xB0"]})]}),k.jsx("input",{type:"range",min:-60,max:60,step:5,value:v,onChange:_=>S(Number(_.target.value))})]}),k.jsx("div",{className:"shot-quick",children:Xy.filter(_=>H.armor[_.zone]).map(_=>k.jsxs("button",{disabled:ve,onClick:()=>Be(_.zone,_.from),children:[k.jsx(Wv,{size:14}),Ei[_.zone]]},_.zone))}),ve&&k.jsx("p",{className:"shot-muted",role:"status",children:"\u6B63\u5728\u52A0\u8F7D\u6E38\u620F\u635F\u4F24\u6A21\u578B\u2026"})]}),k.jsxs("section",{className:"shot-stage","aria-label":"\u4E09\u7EF4\u793A\u610F\u6A21\u578B",children:[k.jsxs("div",{className:"shot-toolbar",children:[k.jsx("div",{className:"shot-views",children:Ky.map(([_,C])=>k.jsx("button",{onClick:()=>K.current?.view(_),children:C},_))}),ue&&k.jsxs("button",{"aria-pressed":w,onClick:()=>R(_=>!_),children:[k.jsx(qv,{size:15}),"\u4FDD\u62A4\u5206\u6790"]}),k.jsxs("button",{"aria-pressed":x,onClick:()=>M(_=>!_),children:[x?k.jsx(Jv,{size:15}):k.jsx($v,{size:15}),x?"\u5916\u89C2":"\u900F\u89C6"]}),re&&re.outcome!=="miss"&&k.jsxs("button",{onClick:()=>K.current?.replay(),children:[k.jsx(Xv,{size:15}),"\u91CD\u64AD"]}),re&&k.jsxs("button",{onClick:()=>{E(null),P(null)},children:[k.jsx(Kv,{size:15}),"\u6E05\u9664"]})]}),k.jsx(Wy,{ref:K,vehicleId:H.id,model:te,result:re,xray:x,onShoot:ye,onHover:B,analyze:w?ue:void 0,overlay:w}),k.jsx("div",{className:"shot-hint",children:D&&ue&&w?`${Ei[D]}${H.era[D]?" \xB7 \u6709\u7206\u70B8\u53CD\u5E94\u88C5\u7532":""} \xB7 \u51C6\u661F\u989C\u8272\u5373\u8FD9\u4E00\u67AA\u80FD\u5426\u51FB\u7A7F\uFF0C\u65C1\u8FB9\u4E3A\u89C6\u7EBF\u4E0A\u7684\u7B49\u6548\u88C5\u7532\u4E0E\u7A7F\u6DF1`:I?`${Ei[D]}\uFF1A\u52A8\u80FD\u7B49\u6548 ${I.k} \u6BEB\u7C73 \xB7 \u5316\u5B66\u80FD\u7B49\u6548 ${I.c} \u6BEB\u7C73${H.era[D]?" \xB7 \u6709\u7206\u70B8\u53CD\u5E94\u88C5\u7532":""}`:ue&&w&&re?"\u6E05\u9664\u7ED3\u679C\u540E\u6062\u590D\u4FDD\u62A4\u5206\u6790\u7740\u8272\uFF1B\u5728\u88C5\u7532\u4E0A\u5355\u51FB\u5373\u4ECE\u5F53\u524D\u89C6\u89D2\u518D\u6B21\u5F00\u706B":"\u62D6\u52A8\u65CB\u8F6C\u89C6\u89D2\uFF0C\u6EDA\u8F6E\u7F29\u653E\uFF1B\u5728\u88C5\u7532\u4E0A\u5355\u51FB\u5373\u4ECE\u5F53\u524D\u89C6\u89D2\u5F00\u706B"}),k.jsxs("ul",{className:"shot-legend",children:[ue&&k.jsxs(k.Fragment,{children:[k.jsxs("li",{children:[k.jsx("i",{className:"lg-effective"}),"\u53EF\u51FB\u7A7F"]}),k.jsxs("li",{children:[k.jsx("i",{className:"lg-chance"}),"\u53EF\u80FD\u51FB\u7A7F"]}),k.jsxs("li",{children:[k.jsx("i",{className:"lg-ineffective"}),"\u65E0\u6CD5\u51FB\u7A7F"]})]}),k.jsxs("li",{children:[k.jsx("i",{className:"lg-shell"}),"\u5F39\u9053"]}),k.jsxs("li",{children:[k.jsx("i",{className:"lg-aim"}),"\u539F\u5F39\u9053\uFF08\u88AB\u7206\u53CD\u504F\u8F6C\uFF09"]}),k.jsxs("li",{children:[k.jsx("i",{className:"lg-pen"}),"\u5F39\u82AF"]}),k.jsxs("li",{children:[k.jsx("i",{className:"lg-spall"}),"\u88C5\u7532\u7834\u7247"]}),k.jsxs("li",{children:[k.jsx("i",{className:"lg-jet"}),"\u91D1\u5C5E\u5C04\u6D41"]}),k.jsxs("li",{children:[k.jsx("i",{className:"lg-frag"}),"\u5F39\u4F53\u7834\u7247"]}),k.jsxs("li",{children:[k.jsx("i",{className:"lg-pressure"}),"\u8D85\u538B"]}),k.jsxs("li",{children:[k.jsx("i",{className:"lg-crew"}),"\u4E58\u5458"]}),k.jsxs("li",{children:[k.jsx("i",{className:"lg-ammo"}),"\u5F39\u836F"]}),k.jsxs("li",{children:[k.jsx("i",{className:"lg-fuel"}),"\u71C3\u6CB9"]}),te.mesh?.some(({part:_})=>_.l)&&k.jsxs("li",{children:[k.jsx("i",{className:"lg-liner"}),"\u9632\u5D29\u843D\u5185\u886C"]}),k.jsxs("li",{children:[k.jsx("i",{className:"lg-dmg"}),"\u53D7\u635F"]}),k.jsxs("li",{children:[k.jsx("i",{className:"lg-dead"}),"\u6467\u6BC1 / \u9635\u4EA1"]})]})]}),k.jsxs("section",{className:"shot-panel shot-result","aria-label":"\u6A21\u62DF\u7ED3\u679C","aria-live":"polite",children:[k.jsx("h2",{children:"\u6A21\u62DF\u7ED3\u679C"}),re?k.jsxs(k.Fragment,{children:[k.jsxs("div",{className:`shot-verdict v-${re.outcome==="pen"?re.verdict:re.outcome}`,children:[k.jsx("b",{children:Jy[re.outcome]}),k.jsx("span",{children:re.summary})]}),re.hit&&k.jsxs("dl",{className:"shot-facts",children:[k.jsxs("div",{children:[k.jsx("dt",{children:"\u547D\u4E2D\u90E8\u4F4D"}),k.jsx("dd",{children:Ei[re.hit.zone]})]}),k.jsxs("div",{children:[k.jsx("dt",{children:"\u5165\u5C04\u89D2"}),k.jsxs("dd",{children:[re.hit.angle.toFixed(1),"\xB0"]})]}),k.jsxs("div",{children:[k.jsx("dt",{children:re.game?"\u5916\u5C42\u7B49\u6548\u88C5\u7532":re.hit.measured?"\u5B9E\u6D4B\u89C6\u7EBF\u88C5\u7532":"\u7B49\u6548\u88C5\u7532"}),k.jsxs("dd",{children:[Math.round(re.hit.armor)," \u6BEB\u7C73",re.hit.era?`\uFF08\u542B\u7206\u53CD ${Math.round(re.hit.era.value)}${re.hit.era.deflection?`\uFF0C\u5F39\u82AF\u504F\u8F6C ${re.hit.era.deflection.toFixed(0)}\xB0`:""}\uFF09`:"",!re.hit.measured&&H.armor[re.hit.zone]?.volumetric?"\uFF08\u53EF\u80FD\u504F\u4F4E\uFF09":""]})]}),k.jsxs("div",{children:[k.jsx("dt",{children:re.game?"\u7A7F\u6DF1":re.hit.measured?"\u8BE5\u65B9\u5411\u89C6\u7EBF\u7A7F\u6DF1":"\u8BE5\u89D2\u5EA6\u7A7F\u6DF1"}),k.jsxs("dd",{children:[Math.round(re.hit.pen)," \u6BEB\u7C73"]})]}),k.jsxs("div",{children:[k.jsx("dt",{children:"\u4F59\u91CF"}),k.jsxs("dd",{className:re.hit.margin>=0?"pos":"neg",children:[re.hit.margin>=0?"+":"",Math.round(re.hit.margin)," \u6BEB\u7C73"]})]})]}),k.jsx("h3",{children:"\u4E58\u5458"}),k.jsx("ul",{className:"shot-states",children:mt.map(_=>{let C=re.modules[_.id].state;return k.jsxs("li",{className:`s-${C}`,children:[k.jsx("span",{children:_.label}),k.jsx("b",{children:C==="destroyed"?"\u9635\u4EA1":C==="damaged"?"\u8D1F\u4F24":"\u5B8C\u597D"})]},_.id)})}),ct.length>0&&k.jsxs(k.Fragment,{children:[k.jsx("h3",{children:"\u53D7\u635F\u6A21\u5757"}),k.jsx("ul",{className:"shot-states",children:ct.map(_=>{let C=re.modules[_.id];return k.jsxs("li",{className:`s-${C.state}`,children:[k.jsx("span",{children:_.label}),k.jsx("b",{children:C.detonated?"\u6B89\u7206":C.fire?"\u8D77\u706B":Yy[C.state]})]},_.id)})})]}),k.jsx("h3",{children:"\u8FC7\u7A0B"}),k.jsx("ol",{className:"shot-log",children:re.log.map((_,C)=>k.jsx("li",{children:_},C))}),k.jsxs("button",{className:"shot-repeat",onClick:F,children:[k.jsx(ey,{size:15}),"\u540C\u4E00\u5C04\u51FB\u91CD\u590D\u6A21\u62DF 100 \u6B21"]}),T&&k.jsxs("dl",{className:"shot-facts shot-stats",children:[k.jsxs("div",{children:[k.jsx("dt",{children:"\u51FB\u7A7F"}),k.jsxs("dd",{children:[T.pen,"%"]})]}),k.jsxs("div",{children:[k.jsx("dt",{children:"\u8DF3\u5F39"}),k.jsxs("dd",{children:[T.ricochet,"%"]})]}),k.jsxs("div",{children:[k.jsx("dt",{children:"\u5F39\u836F\u6B89\u7206\u6467\u6BC1"}),k.jsxs("dd",{children:[T.destroyed,"%"]})]}),k.jsxs("div",{children:[k.jsx("dt",{children:"\u5931\u53BB\u6218\u6597\u529B"}),k.jsxs("dd",{children:[T.knockedOut,"%"]})]}),k.jsxs("div",{children:[k.jsx("dt",{children:"\u8D77\u706B"}),k.jsxs("dd",{children:[T.fire,"%"]})]}),k.jsxs("div",{children:[k.jsx("dt",{children:"\u5E73\u5747\u9635\u4EA1"}),k.jsxs("dd",{children:[(T.crewKilled/T.runs).toFixed(2)," \u4EBA"]})]}),mt.map(_=>k.jsxs("div",{children:[k.jsxs("dt",{children:[_.label,"\u9635\u4EA1"]}),k.jsxs("dd",{children:[T.crew[_.id]??0,"%"]})]},_.id))]})]}):k.jsx("p",{className:"shot-muted",children:"\u5C1A\u672A\u5F00\u706B\u3002\u70B9\u51FB\u6A21\u578B\u4E0A\u7684\u88C5\u7532\uFF0C\u6216\u4F7F\u7528\u5DE6\u4FA7\u5FEB\u6377\u5C04\u51FB\u3002"}),k.jsxs("details",{className:"shot-armor",children:[k.jsxs("summary",{children:[H.name," \u88C5\u7532\u6570\u636E"]}),ie&&k.jsxs(k.Fragment,{children:[k.jsx("p",{className:"shot-muted",children:"\u6E38\u620F\u635F\u4F24\u6A21\u578B\u5B9E\u6D4B\uFF08\u89C6\u7EBF\u539A\u5EA6\uFF0C\u6BEB\u7C73\uFF09\u3002\u5178\u578B\u4E3A\u8BE5\u90E8\u4F4D\u4E2D\u4F4D\u6570\uFF0C\u5F31\u70B9 / \u5F3A\u533A\u4E3A 20% / 80% \u5206\u4F4D\u3002"}),k.jsxs("table",{children:[k.jsx("thead",{children:k.jsxs("tr",{children:[k.jsx("th",{children:"\u90E8\u4F4D"}),k.jsx("th",{children:"\u5178\u578B"}),k.jsx("th",{children:"\u5F31\u70B9"}),k.jsx("th",{children:"\u5F3A\u533A"}),k.jsx("th",{children:"\u5316\u5B66\u80FD"})]})}),k.jsx("tbody",{children:Object.keys(Ei).filter(_=>ie.zones[_]).map(_=>{let C=ie.zones[_];return k.jsxs("tr",{children:[k.jsxs("td",{children:[Ei[_],H.era[_]?" *":""]}),k.jsx("td",{children:C.k}),k.jsx("td",{children:C.kWeak}),k.jsx("td",{children:C.kStrong}),k.jsx("td",{children:C.c})]},_)})})]}),k.jsx("p",{className:"shot-muted",children:"\u4EE5\u4E0B\u4E3A\u6E38\u620F\u6587\u4EF6\u4E2D\u5404\u90E8\u4F4D\u7684\u6807\u79F0\u6570\u636E\uFF1A"})]}),k.jsxs("table",{children:[k.jsx("thead",{children:k.jsxs("tr",{children:[k.jsx("th",{children:"\u90E8\u4F4D"}),k.jsx("th",{children:"\u52A8\u80FD"}),k.jsx("th",{children:"\u5316\u5B66\u80FD"}),k.jsx("th",{children:"\u6765\u6E90\u90E8\u4EF6"})]})}),k.jsx("tbody",{children:Object.keys(Ei).filter(_=>H.armor[_]).map(_=>{let C=H.armor[_];return k.jsxs("tr",{children:[k.jsxs("td",{children:[Ei[_],H.era[_]?" *":"",C.est?"\uFF08\u4F30\uFF09":"",C.volumetric?"\uFF08\u504F\u4F4E\uFF09":""]}),k.jsx("td",{children:C.k}),k.jsx("td",{children:C.c}),k.jsx("td",{children:k.jsx("code",{children:C.layers.map(N=>`${N.part} ${N.t}\xD7${N.kq}`).join(" + ")})})]},_)})})]}),Object.keys(H.era).length>0&&k.jsx("p",{className:"shot-muted",children:te.era?"* \u5E26\u7206\u70B8\u53CD\u5E94\u88C5\u7532\uFF1A\u5F39\u9053\u7A7F\u8FC7\u54EA\u5757\u7206\u53CD\uFF0C\u5C31\u6309\u8BE5\u5757\u5728\u6E38\u620F\u6587\u4EF6\u4E2D\u7684\u7B49\u6548\u503C\u589E\u52A0\u9632\u62A4\uFF1B\u91CD\u578B\u7206\u53CD\u4F1A\u4F7F\u5C3E\u7FFC\u7A33\u5B9A\u8131\u58F3\u7A7F\u7532\u5F39\u7684\u5F39\u82AF\u504F\u8F6C\u3002":"* \u5E26\u7206\u70B8\u53CD\u5E94\u88C5\u7532\uFF0C\u547D\u4E2D\u65F6\u6709 80% \u6982\u7387\u89E6\u53D1\u989D\u5916\u9632\u62A4\u3002"}),H.estimated&&k.jsx("p",{className:"shot-muted",children:"\uFF08\u4F30\uFF09\uFF1A\u6E38\u620F\u6587\u4EF6\u672A\u7ED9\u51FA\u8BE5\u90E8\u4F4D\u539A\u5EA6\uFF0C\u6309\u76F8\u90BB\u90E8\u4F4D\u63A8\u7B97\u3002"}),!ie&&Object.values(H.armor).some(_=>_?.volumetric)&&k.jsx("p",{className:"shot-muted",children:"\uFF08\u504F\u4F4E\uFF09\uFF1A\u8BE5\u90E8\u4F4D\u5728\u6E38\u620F\u4E2D\u662F\u4F53\u79EF\u88C5\u7532\uFF0C\u539A\u5EA6\u6309\u5B9E\u8F66\u4E09\u7EF4\u5916\u5F62\u8BA1\u7B97\uFF0C\u6E38\u620F\u6587\u4EF6\u4E2D\u7684\u6570\u503C\u53EA\u662F\u9ED8\u8BA4\u503C\uFF0C\u6B64\u5904\u7ED3\u679C\u53EF\u80FD\u504F\u4F4E\u3002"})]})]})]})]})]})}Vv.createRoot(document.getElementById("root")).render(k.jsx(lt.StrictMode,{children:k.jsx(Zy,{})}));
/*! Bundled license information:

three/build/three.core.js:
three/build/three.module.js:
  (**
   * @license
   * Copyright 2010-2026 Three.js Authors
   * SPDX-License-Identifier: MIT
   *)
*/
