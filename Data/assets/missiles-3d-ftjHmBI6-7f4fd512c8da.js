import{c as Ct,r as x,j as a,a as An,S as Pn,C as In}from"./SiteHeader-4JdmXRob-d5f49711b984.js";import{s as Ln,u as xn,T as Cn,M as kn,a as yn,q as Nn,C as Oe,m as ft,c as Tn,b as Dn,B as Xn,d as Rn}from"./telemetry-DSnuSQ3S-728be0e0775d.js";import{C as Hn,V as y,Q as we,R as Bt,O as Ut,M as Vt,a as Ae,L as vn,b as ne,B as te,c as Ge,F as Pt,d as m,e as gt,f as de,T as Qe,S as qe,E as $n,P as Fn,D as Yn,I as Bn,g as Ot,h as We,W as Un,i as kt,j as bn,k as On,l as jt,U as Sn,m as Zt,n as Et,o as ht,p as Zn,q as Ee,r as Qn,s as qn,t as Gn,u as Wn,G as Dt,A as Vn,v as tn,w as wt,x as Kn,y as Jn,z as ei}from"./OrbitControls-BoXzoIqX.js";import{R as nn}from"./rotate-ccw-MUD0MNYp-a913aa35c8ed.js";import{L as zt}from"./lock-keyhole-C3vY9ZfP-e3d63e398061.js";import{P as ti}from"./pause-C-rvLpsg-adc6a6758371.js";import{P as ni}from"./play-DVM-DT0m-d68b1ffa1659.js";import"./radar-CUGptlPR-ce8b82e750d5.js";const ii=[["path",{d:"M7 7h10v10",key:"1tivn9"}],["path",{d:"M7 17 17 7",key:"1vkiza"}]],sn=Ct("arrow-up-right",ii);const si=[["circle",{cx:"12",cy:"12",r:"3",key:"1v7zrd"}],["path",{d:"M3 7V5a2 2 0 0 1 2-2h2",key:"aa7l1z"}],["path",{d:"M17 3h2a2 2 0 0 1 2 2v2",key:"4qcy5o"}],["path",{d:"M21 17v2a2 2 0 0 1-2 2h-2",key:"6vwrx8"}],["path",{d:"M7 21H5a2 2 0 0 1-2-2v-2",key:"ioqczr"}]],ai=Ct("focus",si);const oi=[["circle",{cx:"12",cy:"16",r:"1",key:"1au0dj"}],["rect",{width:"18",height:"12",x:"3",y:"10",rx:"2",key:"l0tzu3"}],["path",{d:"M7 10V7a5 5 0 0 1 9.33-2.5",key:"car5b7"}]],Mn=Ct("lock-keyhole-open",oi);const ri=[["path",{d:"M5 3v16h16",key:"1mqmf9"}],["path",{d:"m5 19 6-6",key:"jh6hbb"}],["path",{d:"m2 6 3-3 3 3",key:"tkyvxa"}],["path",{d:"m18 16 3 3-3 3",key:"1d4glt"}]],li=Ct("move-3d",ri),Ce=new Bt,F=new y,je=new y,R=new we,an={X:new y(1,0,0),Y:new y(0,1,0),Z:new y(0,0,1)},Xt={type:"change"},on={type:"mouseDown",mode:null},rn={type:"mouseUp",mode:null},ln={type:"objectChange"};class ci extends Hn{constructor(e,t=null){super(void 0,t);const s=new fi(this);this._root=s;const n=new gi;this._gizmo=n,s.add(n);const o=new wi;this._plane=o,s.add(o);const i=this;function l(_,D){let Q=D;Object.defineProperty(i,_,{get:function(){return Q!==void 0?Q:D},set:function(q){Q!==q&&(Q=q,o[_]=q,n[_]=q,i.dispatchEvent({type:_+"-changed",value:q}),i.dispatchEvent(Xt))}}),i[_]=D,o[_]=D,n[_]=D}l("camera",e),l("object",void 0),l("enabled",!0),l("axis",null),l("mode","translate"),l("translationSnap",null),l("rotationSnap",null),l("scaleSnap",null),l("space","world"),l("size",1),this.viewport=null,l("dragging",!1),l("showX",!0),l("showY",!0),l("showZ",!0),l("showXY",!0),l("showYZ",!0),l("showXZ",!0),l("showXYZE",!0),l("showE",!0),l("minX",-1/0),l("maxX",1/0),l("minY",-1/0),l("maxY",1/0),l("minZ",-1/0),l("maxZ",1/0);const p=new y,g=new y,f=new we,w=new we,S=new y,L=new we,j=new y,E=new y,b=new y,M=0,P=new y;l("worldPosition",p),l("worldPositionStart",g),l("worldQuaternion",f),l("worldQuaternionStart",w),l("cameraPosition",S),l("cameraQuaternion",L),l("pointStart",j),l("pointEnd",E),l("rotationAxis",b),l("rotationAngle",M),l("eye",P),this._offset=new y,this._startNorm=new y,this._endNorm=new y,this._cameraScale=new y,this._parentPosition=new y,this._parentQuaternion=new we,this._parentQuaternionInv=new we,this._parentScale=new y,this._worldScaleStart=new y,this._worldQuaternionInv=new we,this._worldScale=new y,this._positionStart=new y,this._quaternionStart=new we,this._scaleStart=new y,this._getPointer=hi.bind(this),this._onPointerDown=ui.bind(this),this._onPointerHover=di.bind(this),this._onPointerMove=pi.bind(this),this._onPointerUp=mi.bind(this),t!==null&&this.connect(t)}connect(e){super.connect(e),this.domElement.addEventListener("pointerdown",this._onPointerDown),this.domElement.addEventListener("pointermove",this._onPointerHover),this.domElement.addEventListener("pointerup",this._onPointerUp),this.domElement.style.touchAction="none"}disconnect(){this.domElement.removeEventListener("pointerdown",this._onPointerDown),this.domElement.removeEventListener("pointermove",this._onPointerHover),this.domElement.removeEventListener("pointermove",this._onPointerMove),this.domElement.removeEventListener("pointerup",this._onPointerUp),this.domElement.style.touchAction=""}getHelper(){return this._root}pointerHover(e){if(this.object===void 0||this.dragging===!0)return;e!==null&&Ce.setFromCamera(e,this.camera);const t=Rt(this._gizmo.picker[this.mode],Ce);t?this.axis=t.object.name:this.axis=null}pointerDown(e){if(!(this.object===void 0||this.dragging===!0||e!=null&&e.button!==0)&&this.axis!==null){e!==null&&Ce.setFromCamera(e,this.camera);const t=Rt(this._plane,Ce,!0);t&&(this.object.updateMatrixWorld(),this.object.parent.updateMatrixWorld(),this._positionStart.copy(this.object.position),this._quaternionStart.copy(this.object.quaternion),this._scaleStart.copy(this.object.scale),this.object.matrixWorld.decompose(this.worldPositionStart,this.worldQuaternionStart,this._worldScaleStart),this.pointStart.copy(t.point).sub(this.worldPositionStart)),this.dragging=!0,on.mode=this.mode,this.dispatchEvent(on)}}pointerMove(e){const t=this.axis,s=this.mode,n=this.object;let o=this.space;if(s==="scale"?o="local":(t==="E"||t==="XYZE"||t==="XYZ")&&(o="world"),n===void 0||t===null||this.dragging===!1||e!==null&&e.button!==-1)return;e!==null&&Ce.setFromCamera(e,this.camera);const i=Rt(this._plane,Ce,!0);if(i){if(this.pointEnd.copy(i.point).sub(this.worldPositionStart),s==="translate")this._offset.copy(this.pointEnd).sub(this.pointStart),o==="local"&&t!=="XYZ"&&this._offset.applyQuaternion(this._worldQuaternionInv),t.indexOf("X")===-1&&(this._offset.x=0),t.indexOf("Y")===-1&&(this._offset.y=0),t.indexOf("Z")===-1&&(this._offset.z=0),o==="local"&&t!=="XYZ"?this._offset.applyQuaternion(this._quaternionStart).divide(this._parentScale):this._offset.applyQuaternion(this._parentQuaternionInv).divide(this._parentScale),n.position.copy(this._offset).add(this._positionStart),this.translationSnap&&(o==="local"&&(n.position.applyQuaternion(R.copy(this._quaternionStart).invert()),t.search("X")!==-1&&(n.position.x=Math.round(n.position.x/this.translationSnap)*this.translationSnap),t.search("Y")!==-1&&(n.position.y=Math.round(n.position.y/this.translationSnap)*this.translationSnap),t.search("Z")!==-1&&(n.position.z=Math.round(n.position.z/this.translationSnap)*this.translationSnap),n.position.applyQuaternion(this._quaternionStart)),o==="world"&&(n.getWorldPosition(F),t.search("X")!==-1&&(F.x=Math.round(F.x/this.translationSnap)*this.translationSnap),t.search("Y")!==-1&&(F.y=Math.round(F.y/this.translationSnap)*this.translationSnap),t.search("Z")!==-1&&(F.z=Math.round(F.z/this.translationSnap)*this.translationSnap),n.position.copy(n.parent.worldToLocal(F)))),n.position.x=Math.max(this.minX,Math.min(this.maxX,n.position.x)),n.position.y=Math.max(this.minY,Math.min(this.maxY,n.position.y)),n.position.z=Math.max(this.minZ,Math.min(this.maxZ,n.position.z));else if(s==="scale"){if(t.search("XYZ")!==-1){let l=this.pointEnd.length()/this.pointStart.length();this.pointEnd.dot(this.pointStart)<0&&(l*=-1),je.set(l,l,l)}else F.copy(this.pointStart),je.copy(this.pointEnd),F.applyQuaternion(this._worldQuaternionInv),je.applyQuaternion(this._worldQuaternionInv),je.divide(F),t.search("X")===-1&&(je.x=1),t.search("Y")===-1&&(je.y=1),t.search("Z")===-1&&(je.z=1);n.scale.copy(this._scaleStart).multiply(je),this.scaleSnap&&(t.search("X")!==-1&&(n.scale.x=Math.round(n.scale.x/this.scaleSnap)*this.scaleSnap||this.scaleSnap),t.search("Y")!==-1&&(n.scale.y=Math.round(n.scale.y/this.scaleSnap)*this.scaleSnap||this.scaleSnap),t.search("Z")!==-1&&(n.scale.z=Math.round(n.scale.z/this.scaleSnap)*this.scaleSnap||this.scaleSnap))}else if(s==="rotate"){this._offset.copy(this.pointEnd).sub(this.pointStart);const l=20/this.worldPosition.distanceTo(F.setFromMatrixPosition(this.camera.matrixWorld));let p=!1;t==="XYZE"?(this.rotationAxis.copy(this._offset).cross(this.eye).normalize(),this.rotationAngle=this._offset.dot(F.copy(this.rotationAxis).cross(this.eye))*l):(t==="X"||t==="Y"||t==="Z")&&(this.rotationAxis.copy(an[t]),F.copy(an[t]),o==="local"&&F.applyQuaternion(this.worldQuaternion),F.cross(this.eye),F.length()===0?p=!0:this.rotationAngle=this._offset.dot(F.normalize())*l),(t==="E"||p)&&(this.rotationAxis.copy(this.eye),this.rotationAngle=this.pointEnd.angleTo(this.pointStart),this._startNorm.copy(this.pointStart).normalize(),this._endNorm.copy(this.pointEnd).normalize(),this.rotationAngle*=this._endNorm.cross(this._startNorm).dot(this.eye)<0?1:-1),this.rotationSnap&&(this.rotationAngle=Math.round(this.rotationAngle/this.rotationSnap)*this.rotationSnap),o==="local"&&t!=="E"&&t!=="XYZE"?(n.quaternion.copy(this._quaternionStart),n.quaternion.multiply(R.setFromAxisAngle(this.rotationAxis,this.rotationAngle)).normalize()):(this.rotationAxis.applyQuaternion(this._parentQuaternionInv),n.quaternion.copy(R.setFromAxisAngle(this.rotationAxis,this.rotationAngle)),n.quaternion.multiply(this._quaternionStart).normalize())}this.dispatchEvent(Xt),this.dispatchEvent(ln)}}pointerUp(e){e!==null&&e.button!==0||(this.dragging&&this.axis!==null&&(rn.mode=this.mode,this.dispatchEvent(rn)),this.dragging=!1,this.axis=null)}dispose(){this.disconnect(),this._root.dispose()}attach(e){return this.object=e,this._root.visible=!0,this}detach(){return this.object=void 0,this.axis=null,this._root.visible=!1,this}reset(){this.enabled&&this.dragging&&(this.object.position.copy(this._positionStart),this.object.quaternion.copy(this._quaternionStart),this.object.scale.copy(this._scaleStart),this.dispatchEvent(Xt),this.dispatchEvent(ln),this.pointStart.copy(this.pointEnd))}getRaycaster(){return Ce}getMode(){return this.mode}setMode(e){this.mode=e}setTranslationSnap(e){this.translationSnap=e}setRotationSnap(e){this.rotationSnap=e}setScaleSnap(e){this.scaleSnap=e}setSize(e){this.size=e}setSpace(e){this.space=e}setColors(e,t,s,n){const o=this._gizmo.materialLib;o.xAxis.color.set(e),o.yAxis.color.set(t),o.zAxis.color.set(s),o.active.color.set(n),o.xAxisTransparent.color.set(e),o.yAxisTransparent.color.set(t),o.zAxisTransparent.color.set(s),o.activeTransparent.color.set(n),o.xAxis._color&&o.xAxis._color.set(e),o.yAxis._color&&o.yAxis._color.set(t),o.zAxis._color&&o.zAxis._color.set(s),o.active._color&&o.active._color.set(n),o.xAxisTransparent._color&&o.xAxisTransparent._color.set(e),o.yAxisTransparent._color&&o.yAxisTransparent._color.set(t),o.zAxisTransparent._color&&o.zAxisTransparent._color.set(s),o.activeTransparent._color&&o.activeTransparent._color.set(n)}}function hi(c){if(this.domElement.ownerDocument.pointerLockElement)return{x:0,y:0,button:c.button};{const e=this.domElement.getBoundingClientRect(),t=this.viewport;let s,n,o,i;return t!==null?(s=t.x,n=e.height-t.y-t.w,o=t.z,i=t.w):(s=0,n=0,o=e.width,i=e.height),{x:(c.clientX-e.left-s)/o*2-1,y:-(c.clientY-e.top-n)/i*2+1,button:c.button}}}function di(c){if(this.enabled)switch(c.pointerType){case"mouse":case"pen":this.pointerHover(this._getPointer(c));break}}function ui(c){this.enabled&&(document.pointerLockElement||this.domElement.setPointerCapture(c.pointerId),this.domElement.addEventListener("pointermove",this._onPointerMove),this.pointerHover(this._getPointer(c)),this.pointerDown(this._getPointer(c)))}function pi(c){this.enabled&&this.pointerMove(this._getPointer(c))}function mi(c){this.enabled&&(this.domElement.releasePointerCapture(c.pointerId),this.domElement.removeEventListener("pointermove",this._onPointerMove),this.pointerUp(this._getPointer(c)))}function Rt(c,e,t){const s=e.intersectObject(c,!0);for(let n=0;n<s.length;n++)if(s[n].object.visible||t)return s[n];return!1}const xt=new $n,T=new y(0,1,0),cn=new y(0,0,0),hn=new Vt,yt=new we,At=new we,me=new y,It=new Vt,rt=new y(1,0,0),Ne=new y(0,1,0),lt=new y(0,0,1),vt=new y,st=new y,at=new y;class fi extends Ut{constructor(e){super(),this.isTransformControlsRoot=!0,this.controls=e,this.visible=!1}updateMatrixWorld(e){const t=this.controls;t.object!==void 0&&(t.object.updateMatrixWorld(),t.object.parent===null?console.error("TransformControls: The attached 3D object must be a part of the scene graph."):t.object.parent.matrixWorld.decompose(t._parentPosition,t._parentQuaternion,t._parentScale),t.object.matrixWorld.decompose(t.worldPosition,t.worldQuaternion,t._worldScale),t._parentQuaternionInv.copy(t._parentQuaternion).invert(),t._worldQuaternionInv.copy(t.worldQuaternion).invert()),t.camera.updateMatrixWorld(),t.camera.matrixWorld.decompose(t.cameraPosition,t.cameraQuaternion,t._cameraScale),t.camera.isOrthographicCamera?t.camera.getWorldDirection(t.eye).negate():t.eye.copy(t.cameraPosition).sub(t.worldPosition).normalize(),this.parent&&(It.copy(this.parent.matrixWorld).invert(),It.decompose(this.position,this.quaternion,this.scale)),super.updateMatrixWorld(e)}dispose(){this.traverse(function(e){e.geometry&&e.geometry.dispose(),e.material&&e.material.dispose()})}}class gi extends Ut{constructor(){super(),this.isTransformControlsGizmo=!0,this.type="TransformControlsGizmo";const e=new Ae({depthTest:!1,depthWrite:!1,fog:!1,toneMapped:!1,transparent:!0}),t=new vn({depthTest:!1,depthWrite:!1,fog:!1,toneMapped:!1,transparent:!0}),s=e.clone();s.opacity=.15;const n=t.clone();n.opacity=.5;const o=e.clone();o.color.setHex(16711680);const i=e.clone();i.color.setHex(65280);const l=e.clone();l.color.setHex(255);const p=e.clone();p.color.setHex(16711680),p.opacity=.5;const g=e.clone();g.color.setHex(65280),g.opacity=.5;const f=e.clone();f.color.setHex(255),f.opacity=.5;const w=e.clone();w.opacity=.25;const S=e.clone();S.color.setHex(16776960),S.opacity=.25;const L=e.clone();L.color.setHex(16776960);const j=e.clone();j.color.setHex(7895160),this.materialLib={xAxis:o,yAxis:i,zAxis:l,active:L,xAxisTransparent:p,yAxisTransparent:g,zAxisTransparent:f,activeTransparent:S};const E=new ne(0,.04,.1,12);E.translate(0,.05,0);const b=new te(.08,.08,.08);b.translate(0,.04,0);const M=new Ge;M.setAttribute("position",new Pt([0,0,0,1,0,0],3));const P=new ne(.0075,.0075,.5,3);P.translate(0,.25,0);function _(H,U){const Z=new Qe(H,.0075,3,64,U*Math.PI*2);return Z.rotateY(Math.PI/2),Z.rotateX(Math.PI/2),Z}function D(){const H=new Ge;return H.setAttribute("position",new Pt([0,0,0,1,1,1],3)),H}const Q={X:[[new m(E,o),[.5,0,0],[0,0,-Math.PI/2]],[new m(E,o),[-.5,0,0],[0,0,Math.PI/2]],[new m(P,o),[0,0,0],[0,0,-Math.PI/2]]],Y:[[new m(E,i),[0,.5,0]],[new m(E,i),[0,-.5,0],[Math.PI,0,0]],[new m(P,i)]],Z:[[new m(E,l),[0,0,.5],[Math.PI/2,0,0]],[new m(E,l),[0,0,-.5],[-Math.PI/2,0,0]],[new m(P,l),null,[Math.PI/2,0,0]]],XYZ:[[new m(new gt(.1,0),w),[0,0,0]]],XY:[[new m(new te(.15,.15,.01),f),[.15,.15,0]]],YZ:[[new m(new te(.15,.15,.01),p),[0,.15,.15],[0,Math.PI/2,0]]],XZ:[[new m(new te(.15,.15,.01),g),[.15,0,.15],[-Math.PI/2,0,0]]]},q={X:[[new m(new ne(.2,0,.6,4),s),[.3,0,0],[0,0,-Math.PI/2]],[new m(new ne(.2,0,.6,4),s),[-.3,0,0],[0,0,Math.PI/2]]],Y:[[new m(new ne(.2,0,.6,4),s),[0,.3,0]],[new m(new ne(.2,0,.6,4),s),[0,-.3,0],[0,0,Math.PI]]],Z:[[new m(new ne(.2,0,.6,4),s),[0,0,.3],[Math.PI/2,0,0]],[new m(new ne(.2,0,.6,4),s),[0,0,-.3],[-Math.PI/2,0,0]]],XYZ:[[new m(new gt(.2,0),s)]],XY:[[new m(new te(.2,.2,.01),s),[.15,.15,0]]],YZ:[[new m(new te(.2,.2,.01),s),[0,.15,.15],[0,Math.PI/2,0]]],XZ:[[new m(new te(.2,.2,.01),s),[.15,0,.15],[-Math.PI/2,0,0]]]},Se={START:[[new m(new gt(.01,2),n),null,null,null,"helper"]],END:[[new m(new gt(.01,2),n),null,null,null,"helper"]],DELTA:[[new de(D(),n),null,null,null,"helper"]],X:[[new de(M,n),[-1e3,0,0],null,[1e6,1,1],"helper"]],Y:[[new de(M,n),[0,-1e3,0],[0,0,Math.PI/2],[1e6,1,1],"helper"]],Z:[[new de(M,n),[0,0,-1e3],[0,-Math.PI/2,0],[1e6,1,1],"helper"]]},B={XYZE:[[new m(_(.5,1),j),null,[0,Math.PI/2,0]]],X:[[new m(_(.5,.5),o)]],Y:[[new m(_(.5,.5),i),null,[0,0,-Math.PI/2]]],Z:[[new m(_(.5,.5),l),null,[0,Math.PI/2,0]]],E:[[new m(_(.75,1),S),null,[0,Math.PI/2,0]]]},Re={AXIS:[[new de(M,n),[-1e3,0,0],null,[1e6,1,1],"helper"]]},ye={XYZE:[[new m(new qe(.25,10,8),s)]],X:[[new m(new Qe(.5,.1,4,24),s),[0,0,0],[0,-Math.PI/2,-Math.PI/2]]],Y:[[new m(new Qe(.5,.1,4,24),s),[0,0,0],[Math.PI/2,0,0]]],Z:[[new m(new Qe(.5,.1,4,24),s),[0,0,0],[0,0,-Math.PI/2]]],E:[[new m(new Qe(.75,.1,2,24),s)]]},oe={X:[[new m(b,o),[.5,0,0],[0,0,-Math.PI/2]],[new m(P,o),[0,0,0],[0,0,-Math.PI/2]],[new m(b,o),[-.5,0,0],[0,0,Math.PI/2]]],Y:[[new m(b,i),[0,.5,0]],[new m(P,i)],[new m(b,i),[0,-.5,0],[0,0,Math.PI]]],Z:[[new m(b,l),[0,0,.5],[Math.PI/2,0,0]],[new m(P,l),[0,0,0],[Math.PI/2,0,0]],[new m(b,l),[0,0,-.5],[-Math.PI/2,0,0]]],XY:[[new m(new te(.15,.15,.01),f),[.15,.15,0]]],YZ:[[new m(new te(.15,.15,.01),p),[0,.15,.15],[0,Math.PI/2,0]]],XZ:[[new m(new te(.15,.15,.01),g),[.15,0,.15],[-Math.PI/2,0,0]]],XYZ:[[new m(new te(.1,.1,.1),w)]]},re={X:[[new m(new ne(.2,0,.6,4),s),[.3,0,0],[0,0,-Math.PI/2]],[new m(new ne(.2,0,.6,4),s),[-.3,0,0],[0,0,Math.PI/2]]],Y:[[new m(new ne(.2,0,.6,4),s),[0,.3,0]],[new m(new ne(.2,0,.6,4),s),[0,-.3,0],[0,0,Math.PI]]],Z:[[new m(new ne(.2,0,.6,4),s),[0,0,.3],[Math.PI/2,0,0]],[new m(new ne(.2,0,.6,4),s),[0,0,-.3],[-Math.PI/2,0,0]]],XY:[[new m(new te(.2,.2,.01),s),[.15,.15,0]]],YZ:[[new m(new te(.2,.2,.01),s),[0,.15,.15],[0,Math.PI/2,0]]],XZ:[[new m(new te(.2,.2,.01),s),[.15,0,.15],[-Math.PI/2,0,0]]],XYZ:[[new m(new te(.2,.2,.2),s),[0,0,0]]]},Me={X:[[new de(M,n),[-1e3,0,0],null,[1e6,1,1],"helper"]],Y:[[new de(M,n),[0,-1e3,0],[0,0,Math.PI/2],[1e6,1,1],"helper"]],Z:[[new de(M,n),[0,0,-1e3],[0,-Math.PI/2,0],[1e6,1,1],"helper"]]};function C(H){const U=new Ut;for(const Z in H)for(let ie=H[Z].length;ie--;){const A=H[Z][ie][0].clone(),O=H[Z][ie][1],$=H[Z][ie][2],ue=H[Z][ie][3],se=H[Z][ie][4];A.name=Z,A.tag=se,O&&A.position.set(O[0],O[1],O[2]),$&&A.rotation.set($[0],$[1],$[2]),ue&&A.scale.set(ue[0],ue[1],ue[2]),A.updateMatrix();const Ie=A.geometry.clone();Ie.applyMatrix4(A.matrix),A.geometry=Ie,A.renderOrder=1/0,A.position.set(0,0,0),A.rotation.set(0,0,0),A.scale.set(1,1,1),U.add(A)}return U}this.gizmo={},this.picker={},this.helper={},this.add(this.gizmo.translate=C(Q)),this.add(this.gizmo.rotate=C(B)),this.add(this.gizmo.scale=C(oe)),this.add(this.picker.translate=C(q)),this.add(this.picker.rotate=C(ye)),this.add(this.picker.scale=C(re)),this.add(this.helper.translate=C(Se)),this.add(this.helper.rotate=C(Re)),this.add(this.helper.scale=C(Me)),this.picker.translate.visible=!1,this.picker.rotate.visible=!1,this.picker.scale.visible=!1}updateMatrixWorld(e){const s=(this.mode==="scale"?"local":this.space)==="local"?this.worldQuaternion:At;this.gizmo.translate.visible=this.mode==="translate",this.gizmo.rotate.visible=this.mode==="rotate",this.gizmo.scale.visible=this.mode==="scale",this.helper.translate.visible=this.mode==="translate",this.helper.rotate.visible=this.mode==="rotate",this.helper.scale.visible=this.mode==="scale";let n=[];n=n.concat(this.picker[this.mode].children),n=n.concat(this.gizmo[this.mode].children),n=n.concat(this.helper[this.mode].children);for(let o=0;o<n.length;o++){const i=n[o];i.visible=!0,i.rotation.set(0,0,0),i.position.copy(this.worldPosition);let l;if(this.camera.isOrthographicCamera?l=(this.camera.top-this.camera.bottom)/this.camera.zoom:l=this.worldPosition.distanceTo(this.cameraPosition)*Math.min(1.9*Math.tan(Math.PI*this.camera.fov/360)/this.camera.zoom,7),i.scale.set(1,1,1).multiplyScalar(l*this.size/4),i.tag==="helper"){i.visible=!1,i.name==="AXIS"?(i.visible=!!this.axis,this.axis==="X"&&(R.setFromEuler(xt.set(0,0,0)),i.quaternion.copy(s).multiply(R),Math.abs(T.copy(rt).applyQuaternion(s).dot(this.eye))>.9&&(i.visible=!1)),this.axis==="Y"&&(R.setFromEuler(xt.set(0,0,Math.PI/2)),i.quaternion.copy(s).multiply(R),Math.abs(T.copy(Ne).applyQuaternion(s).dot(this.eye))>.9&&(i.visible=!1)),this.axis==="Z"&&(R.setFromEuler(xt.set(0,Math.PI/2,0)),i.quaternion.copy(s).multiply(R),Math.abs(T.copy(lt).applyQuaternion(s).dot(this.eye))>.9&&(i.visible=!1)),this.axis==="XYZE"&&(R.setFromEuler(xt.set(0,Math.PI/2,0)),T.copy(this.rotationAxis),i.quaternion.setFromRotationMatrix(hn.lookAt(cn,T,Ne)),i.quaternion.multiply(R),i.visible=this.dragging),this.axis==="E"&&(i.visible=!1)):i.name==="START"?(i.position.copy(this.worldPositionStart),i.visible=this.dragging):i.name==="END"?(i.position.copy(this.worldPosition),i.visible=this.dragging):i.name==="DELTA"?(i.position.copy(this.worldPositionStart),i.quaternion.copy(this.worldQuaternionStart),F.set(1e-10,1e-10,1e-10).add(this.worldPositionStart).sub(this.worldPosition).multiplyScalar(-1),F.applyQuaternion(this.worldQuaternionStart.clone().invert()),i.scale.copy(F),i.visible=this.dragging):(i.quaternion.copy(s),this.dragging?i.position.copy(this.worldPositionStart):i.position.copy(this.worldPosition),this.axis&&(i.visible=this.axis.search(i.name)!==-1));continue}i.quaternion.copy(s),this.mode==="translate"||this.mode==="scale"?(i.name==="X"&&Math.abs(T.copy(rt).applyQuaternion(s).dot(this.eye))>.99&&(i.scale.set(1e-10,1e-10,1e-10),i.visible=!1),i.name==="Y"&&Math.abs(T.copy(Ne).applyQuaternion(s).dot(this.eye))>.99&&(i.scale.set(1e-10,1e-10,1e-10),i.visible=!1),i.name==="Z"&&Math.abs(T.copy(lt).applyQuaternion(s).dot(this.eye))>.99&&(i.scale.set(1e-10,1e-10,1e-10),i.visible=!1),i.name==="XY"&&Math.abs(T.copy(lt).applyQuaternion(s).dot(this.eye))<.2&&(i.scale.set(1e-10,1e-10,1e-10),i.visible=!1),i.name==="YZ"&&Math.abs(T.copy(rt).applyQuaternion(s).dot(this.eye))<.2&&(i.scale.set(1e-10,1e-10,1e-10),i.visible=!1),i.name==="XZ"&&Math.abs(T.copy(Ne).applyQuaternion(s).dot(this.eye))<.2&&(i.scale.set(1e-10,1e-10,1e-10),i.visible=!1)):this.mode==="rotate"&&(yt.copy(s),T.copy(this.eye).applyQuaternion(R.copy(s).invert()),i.name.search("E")!==-1&&i.quaternion.setFromRotationMatrix(hn.lookAt(this.eye,cn,Ne)),i.name==="X"&&(R.setFromAxisAngle(rt,Math.atan2(-T.y,T.z)),R.multiplyQuaternions(yt,R),i.quaternion.copy(R)),i.name==="Y"&&(R.setFromAxisAngle(Ne,Math.atan2(T.x,T.z)),R.multiplyQuaternions(yt,R),i.quaternion.copy(R)),i.name==="Z"&&(R.setFromAxisAngle(lt,Math.atan2(T.y,T.x)),R.multiplyQuaternions(yt,R),i.quaternion.copy(R))),i.visible=i.visible&&(i.name.indexOf("X")===-1||this.showX),i.visible=i.visible&&(i.name.indexOf("Y")===-1||this.showY),i.visible=i.visible&&(i.name.indexOf("Z")===-1||this.showZ),i.visible=i.visible&&(i.name.indexOf("E")===-1||this.showX&&this.showY&&this.showZ),i.visible=i.visible&&(i.name.indexOf("XY")===-1||this.showXY),i.visible=i.visible&&(i.name.indexOf("YZ")===-1||this.showYZ),i.visible=i.visible&&(i.name.indexOf("XZ")===-1||this.showXZ),i.visible=i.visible&&(i.name!=="E"||this.showE),i.visible=i.visible&&(i.name!=="XYZE"||this.showXYZE),i.material._color=i.material._color||i.material.color.clone(),i.material._opacity=i.material._opacity||i.material.opacity,i.material.color.copy(i.material._color),i.material.opacity=i.material._opacity,this.enabled&&this.axis&&(i.name===this.axis?(i.material.color.copy(this.materialLib.active.color),i.material.opacity=1):this.axis.split("").some(function(p){return i.name===p})&&(i.material.color.copy(this.materialLib.active.color),i.material.opacity=1))}super.updateMatrixWorld(e)}}class wi extends m{constructor(){super(new Fn(1e5,1e5,2,2),new Ae({visible:!1,wireframe:!0,side:Yn,transparent:!0,opacity:.1,toneMapped:!1})),this.isTransformControlsPlane=!0,this.type="TransformControlsPlane"}updateMatrixWorld(e){let t=this.space;switch(this.position.copy(this.worldPosition),this.mode==="scale"&&(t="local"),vt.copy(rt).applyQuaternion(t==="local"?this.worldQuaternion:At),st.copy(Ne).applyQuaternion(t==="local"?this.worldQuaternion:At),at.copy(lt).applyQuaternion(t==="local"?this.worldQuaternion:At),T.copy(st),this.mode){case"translate":case"scale":switch(this.axis){case"X":T.copy(this.eye).cross(vt),me.copy(vt).cross(T);break;case"Y":T.copy(this.eye).cross(st),me.copy(st).cross(T);break;case"Z":T.copy(this.eye).cross(at),me.copy(at).cross(T);break;case"XY":me.copy(at);break;case"YZ":me.copy(vt);break;case"XZ":T.copy(at),me.copy(st);break;case"XYZ":case"E":me.set(0,0,0);break}break;default:me.set(0,0,0)}me.length()===0?this.quaternion.copy(this.cameraQuaternion):(It.lookAt(F.set(0,0,0),me,T),this.quaternion.setFromRotationMatrix(It)),super.updateMatrixWorld(e)}}const dn=new kt,bt=new y;class _n extends Bn{constructor(){super(),this.isLineSegmentsGeometry=!0,this.type="LineSegmentsGeometry";const e=[-1,2,0,1,2,0,-1,1,0,1,1,0,-1,0,0,1,0,0,-1,-1,0,1,-1,0],t=[-1,2,1,2,-1,1,1,1,-1,-1,1,-1,-1,-2,1,-2],s=[0,2,1,2,3,1,2,4,3,4,5,3,4,6,5,6,7,5];this.setIndex(s),this.setAttribute("position",new Pt(e,3)),this.setAttribute("uv",new Pt(t,2))}applyMatrix4(e){const t=this.attributes.instanceStart,s=this.attributes.instanceEnd;return t!==void 0&&(t.applyMatrix4(e),s.applyMatrix4(e),t.needsUpdate=!0),this.boundingBox!==null&&this.computeBoundingBox(),this.boundingSphere!==null&&this.computeBoundingSphere(),this}setPositions(e){let t;e instanceof Float32Array?t=e:Array.isArray(e)&&(t=new Float32Array(e));const s=new Ot(t,6,1);return this.setAttribute("instanceStart",new We(s,3,0)),this.setAttribute("instanceEnd",new We(s,3,3)),this.instanceCount=this.attributes.instanceStart.count,this.computeBoundingBox(),this.computeBoundingSphere(),this}setColors(e){let t;e instanceof Float32Array?t=e:Array.isArray(e)&&(t=new Float32Array(e));const s=new Ot(t,6,1);return this.setAttribute("instanceColorStart",new We(s,3,0)),this.setAttribute("instanceColorEnd",new We(s,3,3)),this}fromWireframeGeometry(e){return this.setPositions(e.attributes.position.array),this}fromEdgesGeometry(e){return this.setPositions(e.attributes.position.array),this}fromMesh(e){return this.fromWireframeGeometry(new Un(e.geometry)),this}fromLineSegments(e){const t=e.geometry;return this.setPositions(t.attributes.position.array),this}computeBoundingBox(){this.boundingBox===null&&(this.boundingBox=new kt);const e=this.attributes.instanceStart,t=this.attributes.instanceEnd;e!==void 0&&t!==void 0&&(this.boundingBox.setFromBufferAttribute(e),dn.setFromBufferAttribute(t),this.boundingBox.union(dn))}computeBoundingSphere(){this.boundingSphere===null&&(this.boundingSphere=new bn),this.boundingBox===null&&this.computeBoundingBox();const e=this.attributes.instanceStart,t=this.attributes.instanceEnd;if(e!==void 0&&t!==void 0){const s=this.boundingSphere.center;this.boundingBox.getCenter(s);let n=0;for(let o=0,i=e.count;o<i;o++)bt.fromBufferAttribute(e,o),n=Math.max(n,s.distanceToSquared(bt)),bt.fromBufferAttribute(t,o),n=Math.max(n,s.distanceToSquared(bt));this.boundingSphere.radius=Math.sqrt(n),isNaN(this.boundingSphere.radius)&&console.error("THREE.LineSegmentsGeometry.computeBoundingSphere(): Computed radius is NaN. The instanced position data is likely to have NaN values.",this)}}toJSON(){}}Et.line={worldUnits:{value:1},linewidth:{value:1},resolution:{value:new Zt},dashOffset:{value:0},dashScale:{value:1},dashSize:{value:1},gapSize:{value:1}};jt.line={uniforms:Sn.merge([Et.common,Et.fog,Et.line]),vertexShader:`
		#include <common>
		#include <color_pars_vertex>
		#include <fog_pars_vertex>
		#include <logdepthbuf_pars_vertex>
		#include <clipping_planes_pars_vertex>

		uniform float linewidth;
		uniform vec2 resolution;

		attribute vec3 instanceStart;
		attribute vec3 instanceEnd;

		attribute vec3 instanceColorStart;
		attribute vec3 instanceColorEnd;

		#ifdef WORLD_UNITS

			varying vec4 worldPos;
			varying vec3 worldStart;
			varying vec3 worldEnd;

			#ifdef USE_DASH

				varying vec2 vUv;

			#endif

		#else

			varying vec2 vUv;

		#endif

		#ifdef USE_DASH

			uniform float dashScale;
			attribute float instanceDistanceStart;
			attribute float instanceDistanceEnd;
			varying float vLineDistance;

		#endif

		float trimSegmentAlpha( const in vec4 start, const in vec4 end ) {

			// compute the interpolation factor needed to trim the segment so it terminates
			// between the camera plane and the near plane

			// conservative estimate of the near plane
			float a = projectionMatrix[ 2 ][ 2 ]; // 3nd entry in 3th column
			float b = projectionMatrix[ 3 ][ 2 ]; // 3nd entry in 4th column

			// we need different nearEstimate formula for reversed and default depth buffer
			// a is positive with a reversed depth buffer so it can be used for controlling the code flow
			float nearEstimate = ( a > 0.0 ) ? ( - b / ( a + 1.0 ) ) : ( - 0.5 * b / a );

			return ( nearEstimate - start.z ) / ( end.z - start.z );

		}

		void main() {

			#ifdef USE_COLOR

				vColor.xyz = ( position.y < 0.5 ) ? instanceColorStart : instanceColorEnd;

			#endif

			float aspect = resolution.x / resolution.y;

			// camera space
			vec4 start = modelViewMatrix * vec4( instanceStart, 1.0 );
			vec4 end = modelViewMatrix * vec4( instanceEnd, 1.0 );

			#ifdef USE_DASH

				float lineDistanceStart = dashScale * instanceDistanceStart;
				float lineDistanceEnd = dashScale * instanceDistanceEnd;

			#endif

			#ifdef WORLD_UNITS

				worldStart = start.xyz;
				worldEnd = end.xyz;

			#else

				vUv = uv;

			#endif

			// special case for perspective projection, and segments that terminate either in, or behind, the camera plane
			// clearly the gpu firmware has a way of addressing this issue when projecting into ndc space
			// but we need to perform ndc-space calculations in the shader, so we must address this issue directly
			// perhaps there is a more elegant solution -- WestLangley

			bool perspective = ( projectionMatrix[ 2 ][ 3 ] == - 1.0 ); // 4th entry in the 3rd column

			if ( perspective ) {

				if ( start.z < 0.0 && end.z >= 0.0 ) {

					float alpha = trimSegmentAlpha( start, end );
					end.xyz = mix( start.xyz, end.xyz, alpha );

					#ifdef USE_DASH

						lineDistanceEnd = mix( lineDistanceStart, lineDistanceEnd, alpha );

					#endif

				} else if ( end.z < 0.0 && start.z >= 0.0 ) {

					float alpha = trimSegmentAlpha( end, start );
					start.xyz = mix( end.xyz, start.xyz, alpha );

					#ifdef USE_DASH

						lineDistanceStart = mix( lineDistanceEnd, lineDistanceStart, alpha );

					#endif

				}

			}

			#ifdef USE_DASH

				vLineDistance = ( position.y < 0.5 ) ? lineDistanceStart : lineDistanceEnd;
				vUv = uv;

			#endif

			// clip space
			vec4 clipStart = projectionMatrix * start;
			vec4 clipEnd = projectionMatrix * end;

			// ndc space
			vec3 ndcStart = clipStart.xyz / clipStart.w;
			vec3 ndcEnd = clipEnd.xyz / clipEnd.w;

			// direction
			vec2 dir = ndcEnd.xy - ndcStart.xy;

			// account for clip-space aspect ratio
			dir.x *= aspect;
			dir = normalize( dir );

			#ifdef WORLD_UNITS

				vec3 worldDir = normalize( end.xyz - start.xyz );
				vec3 tmpFwd = normalize( mix( start.xyz, end.xyz, 0.5 ) );
				vec3 worldUp = normalize( cross( worldDir, tmpFwd ) );
				vec3 worldFwd = cross( worldDir, worldUp );
				worldPos = position.y < 0.5 ? start: end;

				// height offset
				float hw = linewidth * 0.5;
				worldPos.xyz += position.x < 0.0 ? hw * worldUp : - hw * worldUp;

				// don't extend the line if we're rendering dashes because we
				// won't be rendering the endcaps
				#ifndef USE_DASH

					// cap extension
					worldPos.xyz += position.y < 0.5 ? - hw * worldDir : hw * worldDir;

					// add width to the box
					worldPos.xyz += worldFwd * hw;

					// endcaps
					if ( position.y > 1.0 || position.y < 0.0 ) {

						worldPos.xyz -= worldFwd * 2.0 * hw;

					}

				#endif

				// project the worldpos
				vec4 clip = projectionMatrix * worldPos;

				// shift the depth of the projected points so the line
				// segments overlap neatly
				vec3 clipPose = ( position.y < 0.5 ) ? ndcStart : ndcEnd;
				clip.z = clipPose.z * clip.w;

			#else

				vec2 offset = vec2( dir.y, - dir.x );
				// undo aspect ratio adjustment
				dir.x /= aspect;
				offset.x /= aspect;

				// sign flip
				if ( position.x < 0.0 ) offset *= - 1.0;

				// endcaps
				if ( position.y < 0.0 ) {

					offset += - dir;

				} else if ( position.y > 1.0 ) {

					offset += dir;

				}

				// adjust for linewidth
				offset *= linewidth;

				// adjust for clip-space to screen-space conversion // maybe resolution should be based on viewport ...
				offset /= resolution.y;

				// select end
				vec4 clip = ( position.y < 0.5 ) ? clipStart : clipEnd;

				// back to clip space
				offset *= clip.w;

				clip.xy += offset;

			#endif

			gl_Position = clip;

			vec4 mvPosition = ( position.y < 0.5 ) ? start : end; // this is an approximation

			#include <logdepthbuf_vertex>
			#include <clipping_planes_vertex>
			#include <fog_vertex>

		}
		`,fragmentShader:`
		uniform vec3 diffuse;
		uniform float opacity;
		uniform float linewidth;

		#ifdef USE_DASH

			uniform float dashOffset;
			uniform float dashSize;
			uniform float gapSize;

		#endif

		varying float vLineDistance;

		#ifdef WORLD_UNITS

			varying vec4 worldPos;
			varying vec3 worldStart;
			varying vec3 worldEnd;

			#ifdef USE_DASH

				varying vec2 vUv;

			#endif

		#else

			varying vec2 vUv;

		#endif

		#include <common>
		#include <color_pars_fragment>
		#include <fog_pars_fragment>
		#include <logdepthbuf_pars_fragment>
		#include <clipping_planes_pars_fragment>

		vec2 closestLineToLine(vec3 p1, vec3 p2, vec3 p3, vec3 p4) {

			float mua;
			float mub;

			vec3 p13 = p1 - p3;
			vec3 p43 = p4 - p3;

			vec3 p21 = p2 - p1;

			float d1343 = dot( p13, p43 );
			float d4321 = dot( p43, p21 );
			float d1321 = dot( p13, p21 );
			float d4343 = dot( p43, p43 );
			float d2121 = dot( p21, p21 );

			float denom = d2121 * d4343 - d4321 * d4321;

			float numer = d1343 * d4321 - d1321 * d4343;

			mua = numer / denom;
			mua = clamp( mua, 0.0, 1.0 );
			mub = ( d1343 + d4321 * ( mua ) ) / d4343;
			mub = clamp( mub, 0.0, 1.0 );

			return vec2( mua, mub );

		}

		void main() {

			float alpha = opacity;
			vec4 diffuseColor = vec4( diffuse, alpha );

			#include <clipping_planes_fragment>

			#ifdef USE_DASH

				if ( vUv.y < - 1.0 || vUv.y > 1.0 ) discard; // discard endcaps

				if ( mod( vLineDistance + dashOffset, dashSize + gapSize ) > dashSize ) discard; // todo - FIX

			#endif

			#ifdef WORLD_UNITS

				// Find the closest points on the view ray and the line segment
				vec3 rayEnd = normalize( worldPos.xyz ) * 1e5;
				vec3 lineDir = worldEnd - worldStart;
				vec2 params = closestLineToLine( worldStart, worldEnd, vec3( 0.0, 0.0, 0.0 ), rayEnd );

				vec3 p1 = worldStart + lineDir * params.x;
				vec3 p2 = rayEnd * params.y;
				vec3 delta = p1 - p2;
				float len = length( delta );
				float norm = len / linewidth;

				#ifndef USE_DASH

					#ifdef USE_ALPHA_TO_COVERAGE

						float dnorm = fwidth( norm );
						alpha = 1.0 - smoothstep( 0.5 - dnorm, 0.5 + dnorm, norm );

					#else

						if ( norm > 0.5 ) {

							discard;

						}

					#endif

				#endif

			#else

				#ifdef USE_ALPHA_TO_COVERAGE

					// artifacts appear on some hardware if a derivative is taken within a conditional
					float a = vUv.x;
					float b = ( vUv.y > 0.0 ) ? vUv.y - 1.0 : vUv.y + 1.0;
					float len2 = a * a + b * b;
					float dlen = fwidth( len2 );

					if ( abs( vUv.y ) > 1.0 ) {

						alpha = 1.0 - smoothstep( 1.0 - dlen, 1.0 + dlen, len2 );

					}

				#else

					if ( abs( vUv.y ) > 1.0 ) {

						float a = vUv.x;
						float b = ( vUv.y > 0.0 ) ? vUv.y - 1.0 : vUv.y + 1.0;
						float len2 = a * a + b * b;

						if ( len2 > 1.0 ) discard;

					}

				#endif

			#endif

			#include <logdepthbuf_fragment>
			#include <color_fragment>

			gl_FragColor = vec4( diffuseColor.rgb, alpha );

			#include <tonemapping_fragment>
			#include <colorspace_fragment>
			#include <fog_fragment>
			#include <premultiplied_alpha_fragment>

		}
		`};class Kt extends On{constructor(e){super({type:"LineMaterial",uniforms:Sn.clone(jt.line.uniforms),vertexShader:jt.line.vertexShader,fragmentShader:jt.line.fragmentShader,clipping:!0}),this.isLineMaterial=!0,this.setValues(e)}get color(){return this.uniforms.diffuse.value}set color(e){this.uniforms.diffuse.value=e}get worldUnits(){return"WORLD_UNITS"in this.defines}set worldUnits(e){e===!0!==this.worldUnits&&(this.needsUpdate=!0),e===!0?this.defines.WORLD_UNITS="":delete this.defines.WORLD_UNITS}get linewidth(){return this.uniforms.linewidth.value}set linewidth(e){this.uniforms.linewidth&&(this.uniforms.linewidth.value=e)}get dashed(){return"USE_DASH"in this.defines}set dashed(e){e===!0!==this.dashed&&(this.needsUpdate=!0),e===!0?this.defines.USE_DASH="":delete this.defines.USE_DASH}get dashScale(){return this.uniforms.dashScale.value}set dashScale(e){this.uniforms.dashScale.value=e}get dashSize(){return this.uniforms.dashSize.value}set dashSize(e){this.uniforms.dashSize.value=e}get dashOffset(){return this.uniforms.dashOffset.value}set dashOffset(e){this.uniforms.dashOffset.value=e}get gapSize(){return this.uniforms.gapSize.value}set gapSize(e){this.uniforms.gapSize.value=e}get opacity(){return this.uniforms.opacity.value}set opacity(e){this.uniforms&&(this.uniforms.opacity.value=e)}get resolution(){return this.uniforms.resolution.value}set resolution(e){this.uniforms.resolution.value.copy(e)}get alphaToCoverage(){return"USE_ALPHA_TO_COVERAGE"in this.defines}set alphaToCoverage(e){this.defines&&(e===!0!==this.alphaToCoverage&&(this.needsUpdate=!0),e===!0?this.defines.USE_ALPHA_TO_COVERAGE="":delete this.defines.USE_ALPHA_TO_COVERAGE)}}const Ht=new ht,un=new y,pn=new y,W=new ht,V=new ht,fe=new ht,$t=new y,Ft=new Vt,K=new Zn,mn=new y,St=new kt,Mt=new bn,ge=new ht;let xe,De;function fn(c,e,t){return ge.set(0,0,-e,1).applyMatrix4(c.projectionMatrix),ge.multiplyScalar(1/ge.w),ge.x=De/t.width,ge.y=De/t.height,ge.applyMatrix4(c.projectionMatrixInverse),ge.multiplyScalar(1/ge.w),Math.abs(Math.max(ge.x,ge.y))}function xi(c,e){const t=c.matrixWorld,s=c.geometry,n=s.attributes.instanceStart,o=s.attributes.instanceEnd,i=Math.min(s.instanceCount,n.count);for(let l=0,p=i;l<p;l++){K.start.fromBufferAttribute(n,l),K.end.fromBufferAttribute(o,l),K.applyMatrix4(t);const g=new y,f=new y;xe.distanceSqToSegment(K.start,K.end,f,g),f.distanceTo(g)<De*.5&&e.push({point:f,pointOnLine:g,distance:xe.origin.distanceTo(f),object:c,face:null,faceIndex:l,uv:null,uv1:null})}}function yi(c,e,t){const s=e.projectionMatrix,o=c.material.resolution,i=c.matrixWorld,l=c.geometry,p=l.attributes.instanceStart,g=l.attributes.instanceEnd,f=Math.min(l.instanceCount,p.count),w=-e.near;xe.at(1,fe),fe.w=1,fe.applyMatrix4(e.matrixWorldInverse),fe.applyMatrix4(s),fe.multiplyScalar(1/fe.w),fe.x*=o.x/2,fe.y*=o.y/2,fe.z=0,$t.copy(fe),Ft.multiplyMatrices(e.matrixWorldInverse,i);for(let S=0,L=f;S<L;S++){if(W.fromBufferAttribute(p,S),V.fromBufferAttribute(g,S),W.w=1,V.w=1,W.applyMatrix4(Ft),V.applyMatrix4(Ft),W.z>w&&V.z>w)continue;if(W.z>w){const _=W.z-V.z,D=(W.z-w)/_;W.lerp(V,D)}else if(V.z>w){const _=V.z-W.z,D=(V.z-w)/_;V.lerp(W,D)}W.applyMatrix4(s),V.applyMatrix4(s),W.multiplyScalar(1/W.w),V.multiplyScalar(1/V.w),W.x*=o.x/2,W.y*=o.y/2,V.x*=o.x/2,V.y*=o.y/2,K.start.copy(W),K.start.z=0,K.end.copy(V),K.end.z=0;const E=K.closestPointToPointParameter($t,!0);K.at(E,mn);const b=Ee.lerp(W.z,V.z,E),M=b>=-1&&b<=1,P=$t.distanceTo(mn)<De*.5;if(M&&P){K.start.fromBufferAttribute(p,S),K.end.fromBufferAttribute(g,S),K.start.applyMatrix4(i),K.end.applyMatrix4(i);const _=new y,D=new y;xe.distanceSqToSegment(K.start,K.end,D,_),t.push({point:D,pointOnLine:_,distance:xe.origin.distanceTo(D),object:c,face:null,faceIndex:S,uv:null,uv1:null})}}}class vi extends m{constructor(e=new _n,t=new Kt({color:Math.random()*16777215})){super(e,t),this.isLineSegments2=!0,this.type="LineSegments2"}computeLineDistances(){const e=this.geometry,t=e.attributes.instanceStart,s=e.attributes.instanceEnd,n=new Float32Array(2*t.count);for(let i=0,l=0,p=t.count;i<p;i++,l+=2)un.fromBufferAttribute(t,i),pn.fromBufferAttribute(s,i),n[l]=l===0?0:n[l-1],n[l+1]=n[l]+un.distanceTo(pn);const o=new Ot(n,2,1);return e.setAttribute("instanceDistanceStart",new We(o,1,0)),e.setAttribute("instanceDistanceEnd",new We(o,1,1)),this}raycast(e,t){const s=this.material.worldUnits,n=e.camera;if(n===null&&!s&&console.error('LineSegments2: "Raycaster.camera" needs to be set in order to raycast against LineSegments2 while worldUnits is set to false.'),s===!1&&(this.material.resolution.x===0||this.material.resolution.y===0))return;const o=e.params.Line2!==void 0&&e.params.Line2.threshold||0;xe=e.ray;const i=this.matrixWorld,l=this.geometry,p=this.material;De=p.linewidth+o,l.boundingSphere===null&&l.computeBoundingSphere(),Mt.copy(l.boundingSphere).applyMatrix4(i);let g;if(s)g=De*.5;else{const w=Math.max(n.near,Mt.distanceToPoint(xe.origin));g=fn(n,w,p.resolution)}if(Mt.radius+=g,xe.intersectsSphere(Mt)===!1)return;l.boundingBox===null&&l.computeBoundingBox(),St.copy(l.boundingBox).applyMatrix4(i);let f;if(s)f=De*.5;else{const w=Math.max(n.near,St.distanceToPoint(xe.origin));f=fn(n,w,p.resolution)}St.expandByScalar(f),xe.intersectsBox(St)!==!1&&(s?xi(this,t):yi(this,n,t))}onBeforeRender(e){const t=this.material.uniforms;t&&t.resolution&&(e.getViewport(Ht),this.material.uniforms.resolution.value.set(Ht.z,Ht.w))}}class Qt extends _n{constructor(){super(),this.isLineGeometry=!0,this.type="LineGeometry"}setPositions(e){const t=e.length-3,s=new Float32Array(2*t);for(let n=0;n<t;n+=3)s[2*n]=e[n],s[2*n+1]=e[n+1],s[2*n+2]=e[n+2],s[2*n+3]=e[n+3],s[2*n+4]=e[n+4],s[2*n+5]=e[n+5];return super.setPositions(s),this}setColors(e){const t=e.length-3,s=new Float32Array(2*t);for(let n=0;n<t;n+=3)s[2*n]=e[n],s[2*n+1]=e[n+1],s[2*n+2]=e[n+2],s[2*n+3]=e[n+3],s[2*n+4]=e[n+4],s[2*n+5]=e[n+5];return super.setColors(s),this}setFromPoints(e){const t=e.length-1,s=new Float32Array(6*t);for(let n=0;n<t;n++)s[6*n]=e[n].x,s[6*n+1]=e[n].y,s[6*n+2]=e[n].z||0,s[6*n+3]=e[n+1].x,s[6*n+4]=e[n+1].y,s[6*n+5]=e[n+1].z||0;return super.setPositions(s),this}fromLine(e){const t=e.geometry;return this.setPositions(t.attributes.position.array),this}}class bi extends vi{constructor(e=new Qt,t=new Kt({color:Math.random()*16777215})){super(e,t),this.isLine2=!0,this.type="Line2"}}const Pe=["X","Y","Z"],Si={launcher:[0,5e3,0],target:[12e3,5e3,6e3]},Ve=(c,e)=>Math.hypot(...c.map((t,s)=>t-e[s])),qt=(c,e)=>c.map((t,s)=>t||e!=="free"&&e!==Pe[s]);function Gt(c,e,t,s,n){const o=l=>({position:[...c],error:l});if(!e.every(Number.isFinite)||n!==null&&(!Number.isFinite(n)||n<0))return o("请输入有效的坐标和距离");let i=e.map((l,p)=>s[p]?c[p]:l);if(n!==null){const l=Pe.map((f,w)=>w).filter(f=>!s[f]),p=i.reduce((f,w,S)=>f+(s[S]?(w-t[S])**2:0),0),g=n**2-p;if(g<-1e-4)return o("距离太短，无法同时保持已固定的坐标");if(l.length===0){if(Math.abs(Ve(i,t)-n)>.001)return o("所有坐标已固定，无法调整距离")}else{const f=Math.sqrt(Math.max(0,g));let w=i.map((L,j)=>s[j]?0:L-t[j]),S=Math.hypot(...w);S<1e-6&&(w=c.map((L,j)=>s[j]?0:L-t[j]),S=Math.hypot(...w),S<1e-6&&(w[l[0]]=1,S=1)),i=i.map((L,j)=>s[j]?L:t[j]+w[j]*f/S)}}return i[1]<-1e-6||i[1]>25000.000001?o("高度 Y 需在 0–25,000 米之间；请调整其他坐标或解除约束"):Math.abs(i[0])>1e5||Math.abs(i[2])>1e5?o("X、Z 坐标需在 ±100,000 米之间"):{position:i}}function Mi(c,e,t,s,n,o){if(n[e]&&t!==c[e])return{position:[...c],error:"该坐标已固定，请先解除坐标锁定"};const i=[...c];i[e]=t;const l=Gt(i,i,s,n.map((p,g)=>p||g===e),o);return l.error?{...l,position:[...c]}:l}const gn={launchSpeed:1200,targetSpeed:0,targetHeading:180,autoAim:!0,pitch:0,heading:0};function _i(c,e,t){const s=Pe.map((p,g)=>g).filter(p=>!t[p]);if(!s.length)return null;const n=1-t.reduce((p,g,f)=>p+(g?c[f]**2:0),0);if(n<0)return null;let o=s.map(p=>e[p]),i=Math.hypot(...o);i<1e-9&&(o=s.map(p=>c[p]),i=Math.hypot(...o),i<1e-9&&(o[0]=1,i=1));const l=[...c];return s.forEach((p,g)=>l[p]=o[g]*Math.sqrt(n)/i),l}function ji(c){const e=t=>Math.round(t*10)/10;return{heading:e(Math.atan2(c[2],c[0])*180/Math.PI),pitch:e(Math.asin(Math.min(1,Math.max(-1,c[1]/(Math.hypot(...c)||1))))*180/Math.PI)}}function Xe(c,e){const t=c*Math.PI/180,s=e*Math.PI/180;return[Math.cos(s)*Math.cos(t),Math.sin(s),Math.cos(s)*Math.sin(t)]}function ct(c){const[e,t,s]=c.target.map((n,o)=>n-c.launcher[o]);return{heading:Math.atan2(s,e)*180/Math.PI,elevation:Math.atan2(t,Math.hypot(e,s))*180/Math.PI}}function Wt(c){const e=c.rocket.guidance,t=e?.launchAngleMax;if(t!==void 0){const[n,o=n]=Array.isArray(t)?t:[t];return{horizontal:n,vertical:o,source:"launchAngleMax"}}const s=e?.radarSeeker?.lockAngleMax??e?.opticalSeeker?.lockAngleMax;return s!==void 0?{horizontal:s,vertical:s,source:"lockAngleMax"}:null}function Ei(c,e){if(e.autoAim)return{horizontal:0,vertical:0,total:0};const t=ct(c),s=Math.abs(((e.heading-t.heading+180)%360+360)%360-180),n=Math.abs(e.pitch-t.elevation),o=Xe(e.heading,e.pitch),i=Xe(t.heading,t.elevation),l=Math.acos(Math.min(1,Math.max(-1,o[0]*i[0]+o[1]*i[1]+o[2]*i[2])))*180/Math.PI;return{horizontal:s,vertical:n,total:l}}function zi(c,e){const t=ct(c),s=e.autoAim?{heading:t.heading,pitch:t.elevation}:e,n=Xe(s.heading,s.pitch);let o=[-n[2],0,n[0]];const i=Math.hypot(...o);o=i<1e-9?[0,0,1]:o.map(f=>f/i);const l=[o[1]*n[2]-o[2]*n[1],o[2]*n[0]-o[0]*n[2],o[0]*n[1]-o[1]*n[0]],p=Xe(t.heading,t.elevation),g=f=>f[0]*p[0]+f[1]*p[1]+f[2]*p[2];return{azimuth:Math.atan2(g(o),g(n))*180/Math.PI,elevation:Math.asin(Math.min(1,Math.max(-1,g(l))))*180/Math.PI,distance:Ve(c.launcher,c.target)}}const Jt=c=>!!(c.rocket.guidance?.radarSeeker||c.rocket.guidance?.inertialGuidance?.datalink);function jn(c,e,t,s){const n=s&&Jt(c)?Ai(c,e,t,s):void 0;return n!==void 0?n:En(c,e,t)}function Ai(c,e,t,s){const{radar:n}=s,o=zi(e,t),i=`载机${s.name}的雷达${n.name?`（${n.name}）`:""}`,l=f=>f[0]===-f[1]?`±${f[1]}°`:`${f[0]}°～${f[1]}°`;if(o.distance>n.range)return{message:`目标距离 ${(o.distance/1e3).toFixed(1)} km，超出${i}最大探测距离 ${(n.range/1e3).toFixed(0)} km，游戏中无法发射`};if(o.azimuth<n.azimuth[0]||o.azimuth>n.azimuth[1]||o.elevation<n.elevation[0]||o.elevation>n.elevation[1])return{message:`目标在机头方位 ${o.azimuth.toFixed(1)}°、俯仰 ${o.elevation.toFixed(1)}°，超出${i}跟踪范围（方位 ${l(n.azimuth)}、俯仰 ${l(n.elevation)}），游戏中无法发射`};const p=c.rocket.guidance;return!!(p?.inertialNavigation||p?.inertialGuidance)&&p?.launchAngleMax===void 0?null:En(c,e,t)}function En(c,e,t){const s=Wt(c);if(!s)return null;const n=Ei(e,t);if(!(s.source==="lockAngleMax"||s.horizontal===s.vertical?n.total>s.horizontal+1e-9:n.horizontal>s.horizontal+1e-9||n.vertical>s.vertical+1e-9))return null;const i=s.horizontal===s.vertical?`${s.horizontal}°`:`水平 ${s.horizontal}°、垂直 ${s.vertical}°`;return{limit:s,off:n,message:s.source==="lockAngleMax"?`目标偏离发射方向 ${n.total.toFixed(1)}°，超出导引头锁定角 ${i}，游戏中无法发射`:`目标偏离发射方向 ${n.total.toFixed(1)}°，超出最大离轴发射角 ${i}，游戏中无法发射`}}function Pi(c,e,t,s){const[n,o,i]=e.launcher,l=e.target[0]-n,p=e.target[2]-i,g=Math.hypot(l,p),f=Math.atan2(p,l),w=t.autoAim?Math.atan2(e.target[1]-o,g)*180/Math.PI:t.pitch,S=jn(c,e,t,s),L=Ln(c,{launchAltitude:o,targetAltitude:e.target[1],distance:g,launchSpeed:t.launchSpeed,launchAngle:w,targetSpeed:t.targetSpeed,targetCourse:t.targetHeading-f*180/Math.PI,launchHeading:t.autoAim?0:((t.heading-f*180/Math.PI+180)%360+360)%360-180}),j=Math.cos(f),E=Math.sin(f),b=S?[L.samples[0],{...L.samples[0],t:0}]:L.samples;return{...L,...S?{reason:`无法发射：${S.message}`,closest:L.samples[0].distance,peakSpeed:L.samples[0].speed,peakAltitude:o}:{},samples:b.map(M=>({...M,x:n+j*M.x-E*M.z,z:i+E*M.x+j*M.z,tx:n+j*M.tx-E*M.tz,tz:i+E*M.tx+j*M.tz,velocityX:j*M.velocityX-E*M.velocityZ,velocityZ:E*M.velocityX+j*M.velocityZ,bodyX:j*M.bodyX-E*M.bodyZ,bodyZ:E*M.bodyX+j*M.bodyZ}))}}const ze=c=>new y(...c),_t={launcher:14722342,target:15033167},Ii=15771932,ot=34,Ze=6,Li=(c,e)=>ze(Xe(c,e)),Ci=x.forwardRef(function(e,t){const{missileName:s}=xn(),n=x.useRef(null),o=x.useRef(null),i=x.useRef(null),l=x.useRef(null),[p,g]=x.useState(!1);x.useEffect(()=>g(!1),[e.flight,e.dragging]);const f=x.useRef(e);f.current=e;const w=x.useRef(null),[S,L]=x.useState("");return x.useImperativeHandle(t,()=>({view:j=>w.current?.view(j),fit:()=>w.current?.fit()}),[]),x.useEffect(()=>{const j=n.current;let E;try{E=new Qn({antialias:!0,alpha:!1})}catch{L("浏览器未能启动三维渲染。请开启硬件加速后重新加载此测试页。");return}E.setPixelRatio(Math.min(window.devicePixelRatio,2)),E.setClearColor(15330276),E.domElement.setAttribute("aria-label","三维弹道场景，拖动彩色箭头移动点位"),E.domElement.dataset.testid="scene-canvas",j.prepend(E.domElement);const b=new qn,M=new Gn(42,1,10,3e6),P=new Wn(M,E.domElement);P.enableDamping=!0,P.dampingFactor=.1,P.minDistance=300,P.maxDistance=12e5,P.maxPolarAngle=Math.PI*.49;const _=new ci(M,E.domElement);_.setMode("translate"),_.setSpace("world"),_.setSize(.86),_.setColors(14314873,2664836,6195934,15972689),b.add(_.getHelper());const D=new Dt(6e4,60,10725786,13620166);let Q=6e4,q=[10725786,13620166];b.add(D);const Se=new Vn(7e3);Se.setColors(14314873,2664836,6195934),Se.position.y=4,b.add(Se);const B={};["launcher","target"].forEach(h=>{const d=new tn;d.userData.point=h,d.add(new m(new qe(1,24,16),new Ae({color:_t[h]})));const X=new m(new Qe(1.45,.09,8,32),new Ae({color:_t[h],transparent:!0,opacity:.55}));X.rotation.x=Math.PI/2,d.add(X),d.position.copy(ze(f.current.points[h])),B[h]=d,b.add(d)});const Re=["launcher","target"].map(h=>{const d=new de(new Ge,new wt({color:_t[h],dashSize:140,gapSize:100,transparent:!0,opacity:.35}));return b.add(d),d}),ye=new de(new Ge,new wt({color:9740472,dashSize:240,gapSize:180,transparent:!0,opacity:.7}));b.add(ye);const oe=new Kt({color:11038464,linewidth:3}),re=new bi(new Qt,oe);b.add(re);const Me=new de(new Ge,new wt({color:15630433,dashSize:150,gapSize:100,transparent:!0,opacity:.6}));b.add(Me);const C=new m(new qe(1,16,12),new Ae({color:9327061}));b.add(C);const H=new m(new qe(1,16,12),new Ae({color:_t.target}));b.add(H);const U=new tn,Z=new Ae({color:Ii,depthTest:!1,transparent:!0}),ie=new m(new ne(.6,.6,ot-Ze-1.5).translate(0,(ot-Ze-1.5)/2+1.5,0),Z),A=new m(new Kn(2.4,Ze,18).translate(0,ot-Ze/2,0),Z),O=new m(new qe(5.5,12,8).translate(0,ot-Ze/2,0),new Ae({transparent:!0,opacity:0,depthWrite:!1}));for(const h of[ie,A,O])h.renderOrder=20;U.add(ie,A,O),b.add(U);const $=new Jn(new ei(new qe(1,28,16)),new vn({color:10134426,transparent:!0,opacity:.1}));$.visible=!1,b.add($);const ue=()=>{const h=document.documentElement.dataset.theme==="dark";E.setClearColor(h?987928:15330276),q=h?[4608092,2436149]:[10725786,13620166];const d=new Dt(Q,Q/1e3,...q);D.geometry.dispose(),D.geometry=d.geometry,d.material.dispose(),oe.color.setHex(h?14722342:11038464),C.material.color.setHex(h?12817407:9327061)};ue(),window.addEventListener("wt-theme-change",ue);let se,Ie="",Ke=null,He=0,le=!1;const ce=(h,d)=>{h.geometry.dispose(),h.geometry=new Ge().setFromPoints(d),h.material instanceof wt&&h.computeLineDistances()},pe=(h="perspective")=>{const d=f.current,X=new kt().setFromPoints([ze(d.points.launcher),ze(d.points.target),...d.flight?.samples.map(k=>new y(k.x,k.y,k.z))??[]]),ee=X.getCenter(new y),v=Math.max(X.getSize(new y).length(),5e3),z={perspective:new y(.9,.8,1.2),top:new y(0,1,1e-4),front:new y(0,.18,1),side:new y(1,.18,0)};M.position.copy(ee).add(z[h].normalize().multiplyScalar(v*Math.max(1.7,1.4/M.aspect))),M.up.set(0,1,0),P.target.copy(ee),P.update()};w.current={view:h=>pe(h),fit:()=>pe()};const Le=()=>{const{width:h,height:d}=j.getBoundingClientRect();M.aspect=Math.max(h,1)/Math.max(d,1),M.updateProjectionMatrix(),E.setSize(h,d,!1),oe.resolution.set(h,d)},he=new ResizeObserver(Le);he.observe(j),Le(),pe();const $e=h=>{if(h.button!==0||_.dragging||_.axis!==null)return;const d=E.domElement.getBoundingClientRect(),X=new Bt;X.setFromCamera(new Zt((h.clientX-d.left)/d.width*2-1,-(h.clientY-d.top)/d.height*2+1),M);const ee=X.intersectObjects(Object.values(B),!0)[0];if(ee){let v=ee.object;for(;v&&!v.userData.point;)v=v.parent;v&&f.current.onSelect(v.userData.point)}};E.domElement.addEventListener("pointerdown",$e);let ae=null,ve=null;const dt=h=>{const d=E.domElement.getBoundingClientRect(),X=new Bt;return X.setFromCamera(new Zt((h.clientX-d.left)/d.width*2-1,-(h.clientY-d.top)/d.height*2+1),M),X},Je=h=>{if(!ae)return;const d=dt(h).ray,X=B.launcher.position,ee=X.clone().addScaledVector(new y(0,1,0).applyQuaternion(U.quaternion),ae.radius),z=X.clone().sub(d.origin).dot(d.direction),k=d.origin.clone().addScaledVector(d.direction,z),Y=k.distanceTo(X);let G;if(Y<=ae.radius){const Ye=Math.sqrt(ae.radius**2-Y**2),Be=d.origin.clone().addScaledVector(d.direction,z-Ye),it=d.origin.clone().addScaledVector(d.direction,z+Ye);G=Be.distanceTo(ee)<=it.distanceTo(ee)?Be:it}else G=k;const pt=G.sub(X).normalize();if(!Number.isFinite(pt.x))return;const{aim:tt,aimLocks:Nt}=f.current,be=_i(Xe(tt.heading,tt.pitch),pt.toArray(),Nt);if(!be)return;const nt=ji(be);ve=[nt.heading,nt.pitch]},Fe=h=>{!ae||h.pointerId!==ae.pointer||(h.preventDefault(),Je(h))},_e=h=>{!ae||h.pointerId!==ae.pointer||(ae=null,P.enabled=!0,window.removeEventListener("pointermove",Fe),window.removeEventListener("pointerup",_e),window.removeEventListener("pointercancel",_e))},et=h=>{h.button!==0||_.axis!==null||_.dragging||f.current.aimLocks.every(Boolean)||dt(h).intersectObject(O,!1).length&&(h.stopPropagation(),h.preventDefault(),ae={radius:(ot-Ze/2)*B.launcher.scale.x,pointer:h.pointerId},P.enabled=!1,window.addEventListener("pointermove",Fe,{passive:!1}),window.addEventListener("pointerup",_e),window.addEventListener("pointercancel",_e))};j.addEventListener("pointerdown",et,{capture:!0}),_.addEventListener("dragging-changed",h=>{P.enabled=!h.value,f.current.onDrag(!!h.value)}),_.addEventListener("objectChange",()=>{const h=Ke;if(!h)return;const d=f.current.onMove(h,B[h].position.toArray());B[h].position.set(...d)});const ut=()=>{if(le)return;const h=f.current;Ke!==h.active&&!_.dragging&&(Ke=h.active,_.attach(B[h.active]));const d=qt(h.locks[h.active],h.mode);_.showX=!d[0],_.showY=!d[1],_.showZ=!d[2],_.showXY=!d[0]&&!d[1],_.showYZ=!d[1]&&!d[2],_.showXZ=!d[0]&&!d[2],_.enabled=!d.every(Boolean);const X=JSON.stringify(h.points);if(X!==Ie){Ie=X;const v=Math.ceil(Math.max(6e4,Math.max(Math.abs(h.points.target[0]-h.points.launcher[0]),Math.abs(h.points.target[2]-h.points.launcher[2]))*1.5+2e4)/1e3)*1e3;if(v!==Q){const z=new Dt(v,v/1e3,...q);D.geometry.dispose(),D.geometry=z.geometry,z.material.dispose(),Q=v}D.position.set(Math.round((h.points.launcher[0]+h.points.target[0])/2e3)*1e3,0,Math.round((h.points.launcher[2]+h.points.target[2])/2e3)*1e3),["launcher","target"].forEach((z,k)=>{B[z].position.copy(ze(h.points[z])),ce(Re[k],[ze(h.points[z]),new y(h.points[z][0],0,h.points[z][2])])}),ce(ye,[ze(h.points.launcher),ze(h.points.target)])}if($.visible=h.radius!==null,h.radius!==null&&($.position.copy(B[h.active==="launcher"?"target":"launcher"].position),$.scale.setScalar(h.radius)),se!==h.flight&&(se=h.flight,re.geometry.dispose(),re.geometry=new Qt,h.flight&&(re.geometry.setPositions(h.flight.samples.flatMap(v=>[v.x,v.y,v.z])),re.computeLineDistances(),ce(Me,h.flight.samples.map(v=>new y(v.tx,v.ty,v.tz))))),re.visible=!!h.flight&&!h.dragging,Me.visible=!!h.flight&&!h.dragging,C.visible=!!h.flight&&!h.dragging,H.visible=!!h.flight&&!h.dragging&&h.time>0,h.flight){const v=h.flight.samples;let z=v.findIndex(G=>G.t>=h.time);z<0&&(z=v.length-1);const k=v[Math.max(0,z-1)],Y=v[z];if(k&&Y){const G=Y.t===k.t?0:Ee.clamp((h.time-k.t)/(Y.t-k.t),0,1);C.position.set(Ee.lerp(k.x,Y.x,G),Ee.lerp(k.y,Y.y,G),Ee.lerp(k.z,Y.z,G)),H.position.set(Ee.lerp(k.tx,Y.tx,G),Ee.lerp(k.ty,Y.ty,G),Ee.lerp(k.tz,Y.tz,G)),C.scale.setScalar(M.position.distanceTo(C.position)/180),H.scale.setScalar(M.position.distanceTo(H.position)/160)}}if(["launcher","target"].forEach(v=>{const z=B[v];z.scale.setScalar(M.position.distanceTo(z.position)/180);const k=v==="launcher"?o.current:i.current;if(k){const Y=z.position.clone().project(M),G=j.getBoundingClientRect();k.style.left=`${(Y.x+1)*.5*G.width}px`,k.style.top=`${(1-Y.y)*.5*G.height}px`,k.style.visibility=Y.z>1||Y.z<-1||Math.abs(Y.x)>1||Math.abs(Y.y)>1?"hidden":"visible"}}),ve){const[v,z]=ve;ve=null,(v!==h.aim.heading||z!==h.aim.pitch)&&h.onAim(v,z)}U.position.copy(B.launcher.position),U.scale.copy(B.launcher.scale),U.quaternion.setFromUnitVectors(new y(0,1,0),Li(h.aim.heading,h.aim.pitch)),U.visible=!h.dragging,P.update(),E.render(b,M);const ee=l.current;if(ee){const v=C.position.clone().project(M),z=C.visible&&v.z>=-1&&v.z<=1&&Math.abs(v.x)<=1&&Math.abs(v.y)<=1;ee.style.display=z?"":"none",z&&(ee.style.left=`${(v.x+1)*.5*j.clientWidth}px`,ee.style.top=`${(1-v.y)*.5*j.clientHeight}px`)}He=requestAnimationFrame(ut)};return He=requestAnimationFrame(ut),()=>{le=!0,cancelAnimationFrame(He),he.disconnect(),window.removeEventListener("wt-theme-change",ue),w.current=null,E.domElement.removeEventListener("pointerdown",$e),j.removeEventListener("pointerdown",et,{capture:!0}),window.removeEventListener("pointermove",Fe),window.removeEventListener("pointerup",_e),window.removeEventListener("pointercancel",_e),_.dispose(),P.dispose(),b.traverse(h=>{const d=h;d.geometry?.dispose(),Array.isArray(d.material)?d.material.forEach(X=>X.dispose()):d.material?.dispose()}),E.dispose(),E.domElement.remove()}},[]),a.jsxs("div",{className:"scene",ref:n,children:[S&&a.jsx("div",{className:"scene-error",role:"alert",children:S}),!S&&a.jsxs(a.Fragment,{children:[a.jsxs("button",{ref:o,className:`scene-label launcher ${e.active==="launcher"?"active":""}`,onClick:()=>e.onSelect("launcher"),children:["发射点 ",a.jsx("span",{children:"A"})]}),a.jsxs("button",{ref:i,className:`scene-label target ${e.active==="target"?"active":""}`,onClick:()=>e.onSelect("target"),children:["目标点 ",a.jsx("span",{children:"B"})]}),e.flight&&a.jsx("button",{ref:l,className:"scene-missile-hotspot","aria-label":`查看 ${s(e.flight.missile)} 当前参数`,"aria-describedby":p?Cn:void 0,onMouseEnter:()=>g(!0),onMouseLeave:j=>{document.activeElement!==j.currentTarget&&g(!1)},onFocus:()=>g(!0),onBlur:()=>g(!1),onClick:()=>g(!0),onKeyDown:j=>{j.key==="Escape"&&g(!1)}}),p&&e.flight&&l.current&&!e.dragging&&a.jsx(kn,{flight:e.flight,sample:yn(e.flight,e.time),time:e.time,color:"#8e51d5",anchor:l.current}),a.jsxs("div",{className:"scene-help",children:[a.jsx("span",{className:"desktop-scene-help",children:"拖动彩色箭头摆放 · 拖动黄色箭头调整发射方向 · 左键旋转 · 右键平移 · 滚轮缩放 · 悬停导弹查看参数"}),a.jsx("span",{className:"mobile-scene-help",children:"拖动彩色箭头摆放 · 拖动黄色箭头调整发射方向 · 单指旋转 · 双指缩放 / 平移 · 点击导弹查看参数"})]}),a.jsxs("div",{className:"axis-legend",children:[a.jsx("span",{className:"x",children:"X"}),a.jsx("span",{className:"y",children:"Y 高度"}),a.jsx("span",{className:"z",children:"Z"}),a.jsx("small",{children:"网格 1 km · 各轴等比例"})]})]})]})}),ke=(c,e=0)=>c.toLocaleString("zh-CN",{maximumFractionDigits:e}),Te=c=>String(Math.round(c*10)/10),Yt=c=>c==="launcher"?"target":"launcher",Lt=c=>c[0]===-c[1]?`±${c[1]}°`:`${c[0]}°～${c[1]}°`;function wn(c,e){if(e&&Jt(c)){const{radar:i}=e,l=Wt(c),p=!!(c.rocket.guidance?.inertialNavigation||c.rocket.guidance?.inertialGuidance),g=l&&(!p||c.rocket.guidance?.launchAngleMax!==void 0)?`，且偏离发射方向不超过 ${l.horizontal===l.vertical?`${l.horizontal}°`:`水平 ${l.horizontal}°、垂直 ${l.vertical}°`}`:"";return`可发射范围：目标在载机雷达跟踪范围内（机头方位 ${Lt(i.azimuth)}、俯仰 ${Lt(i.elevation)}、${(i.range/1e3).toFixed(0)} km 内）${g}`}const t=Wt(c);if(!t)return"";const{horizontal:s,vertical:n,source:o}=t;return`可发射范围：目标偏离发射方向不超过 ${s===n?`${s}°`:`水平 ${s}°、垂直 ${n}°`}（游戏数据 ${o==="lockAngleMax"?"导引头锁定角":"最大离轴发射角"}）`}function ki({id:c,point:e,locks:t,active:s,select:n,freeze:o,commit:i}){const[l,p]=x.useState(e.map(Te));x.useEffect(()=>p(e.map(Te)),[e]);const g=c==="launcher"?"发射点":"目标点",f=w=>{if(l[w]===Te(e[w]))return;const S=[...e];S[w]=l[w].trim()===""?NaN:Number(l[w]);const L=i(S,w);p(L.map(Te))};return a.jsxs("section",{className:`point-card ${c} ${s?"selected":""}`,children:[a.jsxs("button",{className:"point-heading",onClick:n,"aria-pressed":s,children:[a.jsx("span",{className:"point-dot"}),a.jsx("strong",{children:g}),a.jsx("small",{children:s?"正在摆放":"点击选择"})]}),a.jsx("div",{className:"coordinates",children:Pe.map((w,S)=>a.jsxs("div",{className:"coord-field",children:[a.jsxs("label",{className:w.toLowerCase(),htmlFor:`${c}-${w}`,children:[w,S===1&&a.jsx("small",{children:"高度"})]}),a.jsxs("div",{className:"coord-input",children:[a.jsx("input",{id:`${c}-${w}`,"data-testid":`${c}-${w}`,"aria-label":`${g} ${w} 坐标`,type:"number",step:"100",value:l[S],disabled:t[S],onFocus:n,onChange:L=>p(l.map((j,E)=>S===E?L.target.value:j)),onBlur:()=>f(S),onKeyDown:L=>{L.key==="Enter"&&L.currentTarget.blur()}}),a.jsx("span",{children:"m"})]}),a.jsx("button",{className:`axis-lock ${t[S]?"locked":""}`,title:t[S]?`解除 ${g} ${w} 坐标锁定`:`固定 ${g} ${w} 坐标`,"aria-label":`固定 ${g} ${w} 坐标`,"aria-pressed":t[S],onClick:()=>o(S),children:t[S]?a.jsx(zt,{size:14}):a.jsx(Mn,{size:14})})]},w))})]})}function Ni(){const{missileName:c,chinese:e,toggleChinese:t}=xn(),[s]=x.useState(Nn),n=s==="sam"?{launcher:[0,0,0],target:[1e4,3e3,0]}:Si,o=s==="sam"?{...gn,launchSpeed:0,targetSpeed:900,targetHeading:90}:gn,[i,l]=x.useState([]),[p,g]=x.useState(Oe[s].selected[0]),[f,w]=x.useState(""),[S,L]=x.useState(""),[j,E]=x.useState(0),[b,M]=x.useState(structuredClone(n)),P=x.useRef(b),[_,D]=x.useState(b),[Q,q]=x.useState("launcher"),Se=x.useRef(Q);Se.current=Q;const[B,Re]=x.useState({launcher:[!1,!1,!1],target:[!1,!1,!1]}),ye=x.useRef(B);ye.current=B;const[oe,re]=x.useState("free"),Me=x.useRef(oe);Me.current=oe;const[C,H]=x.useState(null),U=x.useRef(C);U.current=C;const[Z,ie]=x.useState(Te(Ve(n.launcher,n.target))),[A,O]=x.useState(o),[$,ue]=x.useState([!1,!1,!1]),[se,Ie]=x.useState(!1),Ke=x.useRef(!1),[He,le]=x.useState(""),[ce,pe]=x.useState(0),[Le,he]=x.useState(!1),[$e,ae]=x.useState(2),ve=x.useRef(null),[dt,Je]=x.useState("perspective");x.useEffect(()=>{const r=new AbortController;return L(""),Promise.all(ft.map(async u=>{const I=Tn(u),N=await fetch(I,{signal:r.signal});if(!N.ok)throw Error("导弹参数加载失败，请重试。");const J=await N.json();if(!J.missiles?.length)throw Error("导弹参数加载失败，请重试。");return J})).then(u=>{if(r.signal.aborted)return;const I=u.flatMap((N,J)=>N.missiles.map(Ue=>({...Ue,category:Oe[ft[J]].category})));l([...new Map(I.map(N=>[N.id,N])).values()])}).catch(u=>{r.signal.aborted||L(u.message)}),()=>r.abort()},[j]);const[Fe,_e]=x.useState([]),[et,ut]=x.useState("");x.useEffect(()=>{const r=new AbortController;return fetch("/aircraft-radars.json",{signal:r.signal}).then(u=>u.ok?u.json():{aircraft:[]}).then(u=>_e(u.aircraft??[])).catch(()=>{}),()=>r.abort()},[]);const h=Fe.find(r=>r.id===et)??null,d=i.find(r=>r.id===p),X=i.filter(r=>Dn(r,f)),ee=i.filter(r=>r.id===p||X.includes(r)).sort((r,u)=>c(r).localeCompare(c(u))),v=x.useMemo(()=>!d||Ve(_.launcher,_.target)<20?null:Pi(d,_,A,h),[d,_,A,h]),z=v?.samples.at(-1)?.t??0;x.useEffect(()=>{pe(0),he(!1)},[v]),x.useEffect(()=>{if(!Le||se)return;let r=performance.now(),u=0;const I=N=>{const J=Math.min((N-r)/1e3,.1)*$e;r=N,pe(Ue=>Math.min(z,Ue+J)),u=requestAnimationFrame(I)};return u=requestAnimationFrame(I),()=>cancelAnimationFrame(u)},[Le,se,z,$e]),x.useEffect(()=>{ce>=z&&z>0&&he(!1)},[ce,z]);const k=x.useCallback((r,u,I=!1,N)=>{const J=P.current,Ue=I?qt(ye.current[r],Me.current):ye.current[r],mt=N===void 0?Gt(J[r],u,J[Yt(r)],Ue,U.current):Mi(J[r],N,u[N],J[Yt(r)],Ue,U.current);if(le(mt.error??""),!mt.error){const Tt={...J,[r]:mt.position};P.current=Tt,M(Tt),he(!1),I||D(Tt)}return mt.position},[]),Y=x.useCallback(r=>{Ke.current=r,Ie(r),he(!1),r||D(P.current)},[]),G=(r,u)=>{Re(I=>({...I,[r]:I[r].map((N,J)=>J===u?!N:N)})),le("")},pt=()=>{if(C!==null){H(null),U.current=null,le("");return}const r=Ve(P.current.launcher,P.current.target);H(r),U.current=r,ie(Te(r)),le("")},tt=()=>{const r=Z.trim()===""?NaN:Number(Z);if(!Number.isFinite(r)||r<20||r>2e5){le("锁定距离需在 20–200,000 米之间");return}const u=Se.current,I=P.current,N=Gt(I[u],I[u],I[Yt(u)],ye.current[u],r);if(N.error){le(N.error);return}H(r),U.current=r,k(u,N.position),ie(Te(r))},Nt=()=>{const r=structuredClone(n);P.current=r,M(r),D(r),H(null),U.current=null,Re({launcher:[!1,!1,!1],target:[!1,!1,!1]}),re("free"),q("launcher"),O(o),g(Oe[s].selected[0]),w(""),pe(0),he(!1),le(""),Je("perspective"),requestAnimationFrame(()=>ve.current?.view("perspective"))},be=v?yn(v,ce):null,nt=ct(b),Ye=A.autoAim?{heading:nt.heading,pitch:nt.elevation}:{heading:A.heading,pitch:A.pitch},Be=d?jn(d,b,A,h):null,it=Ve(b.launcher,b.target),zn=Math.hypot(b.target[0]-b.launcher[0],b.target[2]-b.launcher[2]),en=qt(B[Q],oe).filter(r=>!r).length;return a.jsxs("div",{className:"app",children:[a.jsx(Pn,{current:"/missiles/"}),a.jsxs("div",{className:"topbar",children:[a.jsx("div",{className:"brand-icon",children:a.jsx(Xn,{size:24})}),a.jsxs("div",{children:[a.jsxs("div",{className:"eyebrow",children:["MISSILE LAB ",a.jsx("span",{children:"3D"})]}),a.jsx("h1",{children:"三维弹道"})]}),a.jsxs("button",{className:"button reset",onClick:Nt,children:[a.jsx(nn,{size:15}),"重置场景"]})]}),a.jsx(Rn,{current:"3d",type:ft.find(r=>Oe[r].category===d?.category)??s}),a.jsxs("main",{className:"workspace",children:[a.jsxs("aside",{className:"panel",children:[a.jsxs("div",{className:"section-heading",children:[a.jsx(li,{size:18}),a.jsx("h2",{children:"摆放点位"}),a.jsx("span",{children:"单位：米"})]}),a.jsx("p",{className:"muted intro",children:"选中一个点，拖动场景内的箭头；坐标输入后按回车或移出输入框。"}),["launcher","target"].map(r=>a.jsx(ki,{id:r,point:b[r],locks:B[r],active:Q===r,select:()=>q(r),freeze:u=>G(r,u),commit:(u,I)=>k(r,u,!1,I)},r)),a.jsxs("div",{className:"drag-control",children:[a.jsx("label",{htmlFor:"drag-mode",children:"拖动方式"}),a.jsxs("select",{id:"drag-mode",value:oe,onChange:r=>{re(r.target.value),le("")},children:[a.jsx("option",{value:"free",children:"自由移动"}),a.jsx("option",{value:"X",children:"仅沿 X 轴"}),a.jsx("option",{value:"Y",children:"仅沿 Y 轴（高度）"}),a.jsx("option",{value:"Z",children:"仅沿 Z 轴"})]})]}),a.jsxs("div",{className:`distance-control ${C!==null?"enabled":""}`,children:[a.jsxs("label",{className:"check-row",children:[a.jsx("input",{"data-testid":"distance-lock",type:"checkbox",checked:C!==null,onChange:pt}),a.jsx(zt,{size:15}),a.jsx("strong",{children:"锁定双方距离"})]}),a.jsx("p",{className:"muted",children:"约束初始摆放的三维直线距离，另一点保持原位。"}),C!==null&&a.jsxs("div",{className:"distance-edit",children:[a.jsx("input",{"aria-label":"锁定距离",type:"number",min:"20",max:"200000",value:Z,onChange:r=>ie(r.target.value),onKeyDown:r=>{r.key==="Enter"&&tt()}}),a.jsx("span",{children:"m"}),a.jsx("button",{onClick:tt,children:"应用"})]}),C!==null&&en===1&&a.jsx("p",{className:"constraint-tip",children:"当前只允许沿一轴移动，固定距离后仅有两个可用位置。切换自由移动可沿等距圆或球面摆放。"}),en===0&&a.jsx("p",{className:"constraint-tip",children:"当前点的三个坐标均已固定，请解除坐标锁或切换拖动方式。"})]}),a.jsxs("div",{className:"section-heading conditions-heading",children:[a.jsx(In,{size:17}),a.jsx("h2",{children:"飞行条件"})]}),a.jsx("label",{className:"field-label",htmlFor:"missile-search",children:"导弹型号"}),a.jsx("button",{className:"button",onClick:t,"aria-label":"切换导弹名称语言",children:e?"中文名称":"English names"}),a.jsx("input",{id:"missile-search",className:"missile-search",type:"search","aria-label":"搜索三维导弹型号",placeholder:"搜索 AIM-120、R-73、AGM-65…",value:f,onChange:r=>w(r.target.value)}),a.jsxs("select",{id:"missile",value:p,onChange:r=>{const u=i.find(I=>I.id===r.target.value);u?.category==="surface-to-air"&&d?.category!=="surface-to-air"?O(I=>({...I,launchSpeed:0})):u?.category!=="surface-to-air"&&d?.category==="surface-to-air"&&O(I=>({...I,launchSpeed:Math.max(100,I.launchSpeed)})),g(r.target.value)},children:[!i.length&&a.jsx("option",{value:p,children:S?"型号加载失败":"正在加载导弹…"}),ft.map(r=>a.jsx("optgroup",{label:Oe[r].label,children:ee.filter(u=>u.category===Oe[r].category).map(u=>a.jsx("option",{value:u.id,children:c(u)},u.id))},r))]}),a.jsx("p",{className:"catalog-note",children:f?`${X.length} 个匹配型号 · 当前型号保留显示`:`可用 ${i.length} 个型号 · 空空 / 空对地 / 地对空`}),S&&a.jsxs("div",{className:"catalog-error",role:"alert",children:[S,a.jsx("button",{onClick:()=>E(r=>r+1),children:"重新加载"})]}),a.jsx("label",{className:"field-label",htmlFor:"launch-aircraft",children:"载机"}),a.jsxs("select",{id:"launch-aircraft","aria-label":"载机",value:et,onChange:r=>ut(r.target.value),children:[a.jsx("option",{value:"",children:"不指定（仅按导弹参数判断）"}),Fe.map(r=>a.jsxs("option",{value:r.id,children:[r.name,r.radar.name?` · ${r.radar.name}`:""]},r.id))]}),h&&a.jsxs("p",{className:"catalog-note",children:[`雷达 ${h.radar.name||"—"}：跟踪方位 ${Lt(h.radar.azimuth)}、俯仰 ${Lt(h.radar.elevation)}，最大探测 ${(h.radar.range/1e3).toFixed(0)} km`,d&&!Jt(d)?"；该导弹不依赖载机雷达":""]}),d?.category==="air-to-ground"&&a.jsxs("button",{className:"ground-button",onClick:()=>{q("target"),k("target",[b.target[0],0,b.target[2]],!1,1)},children:["将目标点放至地面 ",a.jsx(sn,{size:13})]}),d?.category==="surface-to-air"&&a.jsxs(a.Fragment,{children:[a.jsxs("button",{className:"ground-button",onClick:()=>{q("launcher"),k("launcher",[b.launcher[0],0,b.launcher[2]],!1,1),O(r=>({...r,launchSpeed:0}))},children:["将发射点放至地面 ",a.jsx(sn,{size:13})]}),a.jsx("p",{className:"catalog-note",children:"平台速度可为 0；弹射初速采用导弹参数，制导为近似模拟。"})]}),a.jsxs("div",{className:"flight-fields",children:[a.jsxs("label",{children:[d?.category==="surface-to-air"?"发射平台速度":"发射速度"," ",a.jsx("span",{children:"km/h"}),a.jsx("input",{"aria-label":d?.category==="surface-to-air"?"发射平台速度":"发射速度",type:"number",value:A.launchSpeed,min:d?.category==="surface-to-air"?0:100,max:"3000",step:"100",onChange:r=>O(u=>({...u,launchSpeed:Math.min(3e3,Math.max(d?.category==="surface-to-air"?0:100,Number(r.target.value)))}))})]}),a.jsxs("label",{children:["目标速度 ",a.jsx("span",{children:"km/h"}),a.jsx("input",{"aria-label":"目标速度",type:"number",value:A.targetSpeed,min:"0",max:"3000",step:"100",onChange:r=>O(u=>({...u,targetSpeed:Math.min(3e3,Math.max(0,Number(r.target.value)))}))})]})]}),A.targetSpeed>0&&a.jsxs("label",{className:"setting-row",children:["目标水平航向"," ",a.jsx("input",{"aria-label":"目标水平航向",type:"number",value:A.targetHeading,min:"-360",max:"360",onChange:r=>O(u=>({...u,targetHeading:Math.min(360,Math.max(-360,Number(r.target.value)))}))}),a.jsx("span",{children:"°，0° 沿 +X"})]}),a.jsxs("label",{className:"check-row aim",children:[a.jsx("input",{type:"checkbox",checked:A.autoAim,onChange:r=>{const u=r.target.checked,I=ct(b);O(N=>u?{...N,autoAim:u}:{...N,autoAim:u,heading:Math.round(I.heading),pitch:Math.round(I.elevation)})}}),"发射方向自动对准目标"]}),a.jsxs("div",{className:"aim-locks",role:"group","aria-label":"拖动黄色箭头时锁定飞行方向分量",children:[a.jsx("span",{children:"拖动箭头时锁定"}),Pe.map((r,u)=>a.jsxs("button",{className:`axis-lock aim-axis ${r.toLowerCase()} ${$[u]?"locked":""}`,"aria-label":`锁定飞行方向 ${r} 分量`,"aria-pressed":$[u],title:$[u]?`解除飞行方向 ${r} 分量锁定`:`锁定飞行方向 ${r} 分量`,onClick:()=>ue(I=>I.map((N,J)=>J===u?!N:N)),children:[$[u]?a.jsx(zt,{size:13}):a.jsx(Mn,{size:13}),r]},r))]}),$.some(Boolean)&&a.jsx("div",{className:"aim-lock-note",children:$.every(Boolean)?"三个分量都已锁定，箭头不能拖动":$[1]&&!$[0]&&!$[2]?"保持俯仰角，只改变水平方向":`${Pe.filter((r,u)=>$[u]).join("、")} 分量保持 ${Pe.filter((r,u)=>$[u]).map(r=>Xe(Ye.heading,Ye.pitch)[Pe.indexOf(r)].toFixed(2)).join("、")}`}),!A.autoAim&&a.jsxs("label",{className:"setting-row",children:["发射水平方向"," ",a.jsx("input",{"aria-label":"发射水平方向",type:"number",value:A.heading,min:"-360",max:"360",onChange:r=>O(u=>({...u,heading:Math.min(360,Math.max(-360,Number(r.target.value)))}))}),a.jsxs("span",{children:["°，0° 沿 +X，目标在 ",Math.round(ct(b).heading),"°"]})]}),d&&(Be||!A.autoAim&&wn(d,h))&&a.jsx("div",{className:`aim-limit ${Be?"blocked":""}`,role:"status",children:Be?.message??wn(d,h)}),!A.autoAim&&a.jsxs("label",{className:"setting-row",children:["发射俯仰角"," ",a.jsx("input",{"aria-label":"发射俯仰角",type:"number",value:A.pitch,min:"-90",max:"90",onChange:r=>O(u=>({...u,pitch:Math.min(90,Math.max(-90,Number(r.target.value)))}))}),a.jsx("span",{children:"°"})]}),a.jsx("div",{className:"test-note",children:"弹道沿用现有近似模型，用于游戏趋势展示。"})]}),a.jsxs("section",{className:"stage",children:[a.jsxs("div",{className:"stage-toolbar",children:[a.jsxs("div",{className:"stage-title",children:[a.jsx("span",{className:"live-dot"}),se?"正在摆放，松开后更新弹道":"三维工作区"]}),a.jsxs("div",{className:"view-controls",children:[[["perspective","透视"],["top","俯视"],["front","正视"],["side","侧视"]].map(([r,u])=>a.jsx("button",{"aria-pressed":dt===r,onClick:()=>{Je(r),ve.current?.view(r)},children:u},r)),a.jsx("button",{title:"完整显示两点与弹道","aria-label":"完整显示两点与弹道",onClick:()=>{Je("perspective"),ve.current?.fit()},children:a.jsx(ai,{size:16})})]})]}),a.jsx(Ci,{ref:ve,points:b,active:Q,locks:B,mode:oe,radius:C,flight:v,time:ce,dragging:se,onSelect:q,onMove:(r,u)=>k(r,u,!0),onDrag:Y,aim:Ye,onAim:(r,u)=>O(I=>({...I,autoAim:!1,heading:r,pitch:u})),aimLocks:$}),a.jsxs("div",{className:"scene-summary",children:[a.jsxs("div",{children:[a.jsx("small",{children:"双方直线距离"}),a.jsxs("strong",{"data-testid":"separation",children:[ke(it,1)," ",a.jsx("span",{children:"m"}),C!==null&&a.jsx(zt,{size:13})]})]}),a.jsxs("div",{children:[a.jsx("small",{children:"水平距离"}),a.jsxs("strong",{children:[ke(zn,1)," ",a.jsx("span",{children:"m"})]})]}),a.jsxs("div",{children:[a.jsx("small",{children:"目标高度差"}),a.jsxs("strong",{children:[ke(b.target[1]-b.launcher[1],1)," ",a.jsx("span",{children:"m"})]})]}),a.jsxs("div",{className:"trajectory-key",children:[a.jsx("span",{}),"导弹弹道",a.jsx("i",{}),"飞行中位置"]})]}),a.jsx("div",{className:"message-area",role:"status",children:He?a.jsx("span",{className:"error-text",children:He}):it<20?"两点至少间隔 20 米才会生成弹道":C!==null?`已锁定 ${ke(C,1)} m · 淡蓝色球面显示当前点的等距范围`:"锁按钮固定对应坐标；拖动方式只限制鼠标摆放，坐标框可单独编辑。"}),a.jsxs("div",{className:"playback",children:[a.jsx("button",{className:"play-button","aria-label":Le?"暂停弹道":"播放弹道",disabled:!v||se,onClick:()=>{ce>=z&&pe(0),he(r=>!r)},children:Le?a.jsx(ti,{size:18}):a.jsx(ni,{size:18})}),a.jsx("button",{className:"replay","aria-label":"回到发射时刻",onClick:()=>{pe(0),he(!1)},children:a.jsx(nn,{size:16})}),a.jsxs("div",{className:"timeline",children:[a.jsxs("div",{children:[a.jsxs("strong",{children:[ce.toFixed(1)," s"]}),a.jsxs("small",{children:[z.toFixed(1)," s"]})]}),a.jsx("input",{"aria-label":"弹道时间",type:"range",min:"0",max:z||1,step:"0.05",value:ce,disabled:!v||se,onChange:r=>{he(!1),pe(Number(r.target.value))}})]}),a.jsxs("select",{"aria-label":"播放倍速",value:$e,onChange:r=>ae(Number(r.target.value)),children:[a.jsx("option",{value:1,children:"1×"}),a.jsx("option",{value:2,children:"2×"}),a.jsx("option",{value:4,children:"4×"})]})]}),a.jsxs("div",{className:"telemetry",children:[a.jsxs("div",{children:[a.jsx("small",{children:"当前速度"}),a.jsxs("strong",{children:[be?ke(be.speed):"—"," ",a.jsx("span",{children:"km/h"})]})]}),a.jsxs("div",{children:[a.jsx("small",{children:"当前高度"}),a.jsxs("strong",{children:[be?ke(be.y):"—"," ",a.jsx("span",{children:"m"})]})]}),a.jsxs("div",{children:[a.jsx("small",{children:"当前距目标"}),a.jsxs("strong",{children:[be?ke(be.distance):"—"," ",a.jsx("span",{children:"m"})]})]}),a.jsxs("div",{className:"result",children:[a.jsx("small",{children:"模拟结果"}),a.jsx("strong",{className:!se&&v?.outcome?`outcome-${v.outcome}`:void 0,children:se?"等待摆放完成":v?.reason??"等待有效点位"})]})]})]})]})]})}An.createRoot(document.getElementById("root")).render(a.jsx(Ni,{}));
