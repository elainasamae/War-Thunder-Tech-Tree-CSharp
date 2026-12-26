/* Mio | Original parameter rig. Coordinates on the standing chibi illustration, in pixels. */
(function(G){
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),ease=x=>x*x*(3-2*x),ramp=(a,b,x)=>ease(clamp((x-a)/(b-a))),mix=(a,b,x)=>a+x*(b-a);
const sin=Math.sin,cos=Math.cos,pi=Math.PI;
const keys=[
 ['ParamAngleX',[-30,30],0,'左右转头'],['ParamAngleY',[-30,30],0,'俯仰'],['ParamAngleZ',[-30,0,30],0,'歪头'],
 ['ParamBodyAngleX',[-10,10],0,'重心'],['ParamBreath',[-1,0,1],0,'呼吸与起伏'],
 ['ParamEyeBallX',[-1,1],0,'视线 X'],['ParamEyeBallY',[-1,1],0,'视线 Y'],
 ['ParamEyeLOpen',[0,.22,1],1,'角色左眼'],['ParamEyeROpen',[0,.22,1],1,'角色右眼'],
 ['ParamMouthForm',[-1,0,1],0,'微笑'],['ParamWave',[-1,-.5,0,.5,1],0,'招手'],
 ['ParamHairBack',[-1,1],0,'发梢'],['ParamHairFront',[-1,1],0,'呆毛与发带'],
 ['ParamRibbon',[-1,1],0,'裙摆与吊饰'],
 ['ParamLift',[0,1],0,'提起'],['ParamSwing',[-1,0,1],0,'身体悬摆'],['ParamKick',[-1,0,1],0,'双腿轻摆'],
 ['ParamMouthOpenY',[0,.28,1],0,'嘴巴开合'],['ParamBlush',[0,1],0,'害羞红晕'],
 ['ParamTwinkle',[0,1],0,'星星眼'],['ParamHairTips',[-1,0,1],0,'长发末端'],
 ['ParamArmRaise',[0,.25,.49,.51,.75,1],0,'举手打招呼'],
 ['ParamCarryTurn',[0,.25,.5,.75,1],0,'侧身提起角度']
];
const DEFAULT=keys.map(p=>p[2]),ORDER=keys.map(p=>p[0]);
const common=[0,1,2,3,4,14],lower=[3,4,13,14,15];
const limb=[14,15,16,22],pendant=[13,14,15,22];
const bindings={
 SideCoat:[14,15,22],SideHead:[14,15,20,22],SideSmile:[14,15,20,22],SideHandNear:limb,SideHandFar:limb,
 SideFootNear:limb,SideFootFar:limb,SideTasselNear:pendant,SideTasselFar:pendant,
 RibbonStarR:lower,RibbonStarL:lower,BootsAndLegs:[3,4,14,15],HairBackR:[...common,11,15,20],HairBackL:[...common,11,15,20],Skirt:lower,Coat:[...common,15],
 RestArm:[3,4,14,15,21],SleeveR:[3,4,10,14,15,21],PalmR:[3,4,10,14,15,21],Head:common,HairBow:[...common,12],Ahoge:[...common,12],
 EaglePin:common,Smile:[...common,9,17],Laugh:[...common,9,17],Flush:[...common,18],
 GlintR:[...common,5,6,8,19],GlintL:[...common,5,6,7,19],Twinkle:[...common,19],EyeROpen:[...common,5,6,8],EyeLOpen:[...common,5,6,7]
};
const isHead=name=>/^(Head|HairBow|Ahoge|EaglePin|Smile|Eye|Laugh|Glint|Flush|Twinkle)/.test(name);
// Mesh accents use solid swatches from this model's existing atlas. The same triangles
// are emitted for Cubism and WebGL. Canvas uses the polygon outlines as a fallback.
const palette={
 berry:[1142,1026,'#75364a'],rose:[1310,410,'#ed968e'],light:[1614,398,'#fcc2b9'],
 coral:[1318,410,'#a34b53'],gold:[146,642,'#e7a14d'],white:[1034,778,'#fffefa']
};
function expressionMesh(m){
 const {name}=m,xy=[],uv=[],tri=[],shapes=[];
 function spot(x,y,w,h,color,n=18,star=false,slant=0){
  const start=xy.length,[u,v,css]=palette[color];
  shapes.push({start:start+1,n,css});
  function vertex(a,b){xy.push([a,b]);uv.push([u/2048,v/2048])}
  vertex(x,y);
  for(let k=0;k<n;k++){
   const a=k*2*pi/n,r=star&&k%2?.28:1;
   vertex(x+r*(cos(a)*w+sin(a)*slant),y+r*sin(a)*h);
   tri.push([start,start+1+(k+1)%n,start+1+k]);
  }
 }
 if(name==='Laugh'){
  spot(610,508,32,23,'berry',24);
  spot(610,510,28,18.5,'coral',24);
  spot(610,517,21,10,'rose',18);
  spot(603,517,8,3.3,'light',12);
 }
 if(name==='Flush')for(const side of [-1,1]){
  const x=609+side*121;
  spot(x,481,33,12,'rose');
  for(let k=-1;k<=1;k++)spot(x+k*13,482,2.5,8,'coral',8,false,-3.5);
 }
 if(name==='GlintR'||name==='GlintL'){
  const x=name==='GlintR'?526:690;
  spot(x,440,29,33,'gold',8,true);
  spot(x,440,23,29,'white',8,true);
  spot(x+19,424,9,11,'white',8,true);
 }
 if(name==='Twinkle'){
  for(const [x,y,r] of [[235,266,30],[184,337,14],[1042,221,26],[1079,304,16]]){
   spot(x,y,r,1.33*r,'gold',8,true);spot(x,y,r*.67,.94*r,'white',8,true);
  }
 }
 return {...m,xy,uv,tri,shapes,bindings:bindings[name],face:true};
}
function paintAccents(ctx,m,p){
 const out=m.xy2||(m.xy2=new Float32Array(m.xy.length*2)),alpha=animate(m,p,out);
 if(alpha<.005)return;
 ctx.save();ctx.globalAlpha=alpha;
 for(const {start,n,css} of m.shapes){
  ctx.fillStyle=css;ctx.beginPath();
  for(let i=start;i<start+n;i++)ctx.lineTo(out[i*2],out[i*2+1]);
  ctx.closePath();ctx.fill();
 }
 ctx.restore();
}
function mesh(m){
 if(m.accent)return expressionMesh(m);
 const cols=Math.ceil(m.w/m.step),rows=Math.ceil(m.h/m.step),uv=[],xy=[],tri=[];
 for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
  const u=i*m.w/cols,v=j*m.h/rows;
  xy.push([u+m.l,v+m.t]);
  uv.push([(m.u+i*(m.tw||m.w)/cols)/2048,(m.v+j*(m.th||m.h)/rows)/2048]);
  if(j<rows&&i<cols){const a=j*(cols+1)+i,b=a+1,c=a+cols+1,d=c+1;tri.push([a,c,b],[c,d,b])}
 }
 return {...m,xy,uv,tri,bindings:bindings[m.name],face:isHead(m.name)};
}
// The relaxed and bent sleeves meet halfway through the gesture at the shoulder.
function armPose(name,p){
 const rest=name==='RestArm',amount=p[21],raised=clamp((amount-.49)/.02);
 return {x:471,y:654,angle:rest?Math.min(amount,.5)*1.21:Math.min(0,Math.max(amount,.5)-1)*1.46,
         opacity:rest?1-raised:raised};
}
// The side view has its own articulated silhouette. Every piece turns about
// the white collar behind the neck. Local motion trails that turn.
// (706,264) in the 1536 x 1024 side artwork, where the hair meets the collar.
const grip={x:560,y:486};
// The two end views use the articulated rig. Between them we pass through
// four oblique drawings per side and one shared forward-facing drawing.
function turnFrame(p){
 return 5-Math.round(5*Math.abs(p.carryYaw??-1));
}
function mirrorView(p){
 return p.carryYaw>0 && turnFrame(p)!==5;
}
// State belongs to one pointer capture. The nape follows the pointer exactly;
// rotations below it retain their velocity through a stop or a change of view.
function startCarry(){
 const joint=()=>({angle:0,speed:0});
 return {vx:0,vy:0,lift:0,roll:joint(),load:joint(),head:joint(),legs:joint(),
         hands:joint(),hair:joint(),stars:joint(),trail:joint()};
}
function spring(j,target,frequency,damping,limit,dt){
 j.speed+=((target-j.angle)*frequency*frequency-2*damping*frequency*j.speed)*dt;
 j.angle=clamp(j.angle+dt*j.speed,-limit,limit);
 if(j.angle*j.speed>0&&Math.abs(j.angle)>=limit)j.speed=0;
}
function stepCarry(s,dt,vx,vy,lift){
 // Input is measured in four figure widths per second. Filter event bursts
 // before deriving acceleration. Substeps keep the damped joints stable.
 const steps=Math.ceil(dt*120),h=dt/steps,k=1-Math.exp(-h*21);
 const catchUp=Math.max(0,lift-s.lift)/steps;
 s.lift=lift;
 for(let i=0;i<steps;i++){
  const ax=(clamp(vx,-1.65,1.65)-s.vx)*k/h;
  const ay=(clamp(vy,-1.65,1.65)-s.vy)*k/h;
  s.vx+=ax*h;s.vy+=ay*h;
  // A short impulse when the collar catches. Moving up increases the load;
  // braking or lowering the hand briefly unloads the shoulders.
  s.load.speed+=23*catchUp;
  spring(s.load,-.115*ay-.20*s.vy,15,.34,1.25,h);
  const load=s.load.angle;
  const r=s.roll;
  const gravity=109*clamp(1-.026*ay,.46,1.65);
  r.speed+=(1.85*ax+12.6*s.vx-gravity*sin(r.angle)-8.1*r.speed)*h;
  r.angle=clamp(r.angle+r.speed*h,-.31,.31);
  if(r.angle*r.speed>0&&Math.abs(r.angle)>=.31)r.speed=0;
  // The hips and head settle before the pendants and loose hair.
  const drag=.011*ax+.10*s.vx;
  spring(s.head,load,21,.62,1.2,h);
  spring(s.legs,.095*load-.004*ay,13,.48,.135,h);
  // In a vertical lift, loose pieces trail the motion of the shoulders.
  spring(s.trail,load,12,.43,1.15,h);
  spring(s.hands,drag-.55*r.angle,17,.40,.27,h);
  spring(s.hair,.62*drag+.035*s.vx-.25*r.angle,10,.46,.175,h);
  spring(s.stars,1.45*drag-.8*r.angle,14,.32,.36,h);
 }
}
function sideJoint(name,p){
 const sign=mirrorView(p)?-1:1,swing=sign*p[15],drift=p[16],motion=p.carryMotion;
 const angle=.31*p[22]*Math.abs(p.carryYaw??-1)+.04*swing;
 const trail=motion?.trail.angle||0;
 const hand=motion?sign*motion.hands.angle-.084*trail:.10*swing;
 const leg=motion?motion.legs.angle:0;
 const star=motion?sign*motion.stars.angle-.157*trail:.17*swing;
 let x=grip.x,y=grip.y,a=0;
 switch(name){
  case 'SideFootNear': x=844;y=797;a=leg+.018*drift-.014*swing;break;
  case 'SideFootFar': x=884;y=767;a=.94*leg-.016*drift-.012*swing;break;
  case 'SideHandNear': x=578;y=762;a=hand+.037*drift-.30*angle;break;
  case 'SideHandFar': x=477;y=762;a=.90*hand-.033*drift-.29*angle;break;
  case 'SideTasselNear': x=678;y=818;a=.13*p[13]+star-.41*angle;break;
  case 'SideTasselFar': x=762;y=812;a=.16*p[13]+1.12*star-.44*angle;break;
  case 'SideHead': x=290;y=797;a=clamp(.068*p[20]+(motion?sign*motion.hair.angle+.122*trail:.087*swing)-.12*angle,-.218,.218);break;
 }
 const nod=-.026*p[22]-.013*p[20]-.008*swing-(motion?.head.angle||0)*.124;
 return {x,y,a,angle,nod};
}
function animate(m,p,out){
 if(!m.side)return (1-p[14])*frontPose(m,p,out);
 const joint=sideJoint(m.name,p),C=cos(joint.angle),S=sin(joint.angle);
 const hair=m.name==='SideHead',face=hair||m.name==='SideSmile',leg=m.name.startsWith('SideFoot');
 const reflect=mirrorView(p)?-1:1;
 const nod=joint.nod;
 let i=0;
 for(const [x,y] of m.xy){
  // Pin the roots inside the overlapping seams. Swing straight legs from the hips.
  const weight=hair?ramp(797,1032,y)*ramp(433,261,x):
   leg?ramp(joint.y,joint.y+54,y):ramp(joint.y,joint.y+46,y);
  const a=joint.a*weight,X=x-joint.x,Y=y-joint.y;
  let u=joint.x+cos(a)*X-sin(a)*Y,v=joint.y+sin(a)*X+cos(a)*Y;
  if(face){
   // The mouth and lower face share the very same nod, including on pickup.
   const t=nod*ramp(463,330,x)*ramp(1130,775,y),dx=u-481,dy=v-589;
   u=481+cos(t)*dx-sin(t)*dy;v=589+sin(t)*dx+cos(t)*dy;
  }
  u-=grip.x;v-=grip.y;
  out[i++]=grip.x+reflect*(C*u-S*v);out[i++]=grip.y+S*u+C*v;
 }
 return p[14];
}
function frontPose(m,p,out){
 const name=m.name,turn=p[0]/30,nod=p[1]/30,tilt=-p[2]*.00365,weight=p[3]/10,breath=p[4],wave=p[10],wind=p[11],flutter=p[12],silk=p[13],
  glint=name==='GlintR'||name==='GlintL',right=name==='EyeROpen'||name==='GlintR',eye=right||name==='EyeLOpen'||glint,ex=right?526:690,ey=438,open=eye?p[right?8:7]:1;
 const palm=name==='PalmR',sleeve=name==='SleeveR',hair=name.startsWith('HairBack'),star=name.startsWith('RibbonStar');
 const arm=palm||sleeve||name==='RestArm'?armPose(name,p):null;
 const legs=name==='BootsAndLegs',pendulum=legs||star||hair||arm||name==='Coat'||name==='Skirt';
 const swing=p[15]*.25;
 let idx=0;
 for(const [x,y] of m.xy){
  let u=x,v=y;
  if(eye){
   const ax=x-ex,ay=y-ey,field=ramp(54,24,Math.abs(ax))*ramp(43,19,Math.abs(ay));
   u+=p[5]*7.6*field*open;v-=p[6]*5*field*open;
   const q=1-open;v-=q*(ay*.64-1.3);
  }
  if(name==='Laugh'){
   const curve=(p[9]+1)*.5,aperture=.38+.62*p[17];
   u=610+(x-610)*(.48+.54*curve)*(.75+.25*p[17]);
   v=508+(y-508)*aperture*(y<508?1-curve*.60:1+.08*curve);
  }
  if(name==='Smile'){
   let q=(x-610)/23;
   u+=p[9]*q*2.6;v+=(1.6-5*q*q)*p[9];
  }
  if(palm||sleeve){
   const a=wave*.022*ramp(437,350,x),cx=451,cy=650;
   if(palm){
    const f=ramp(605,528,y),aa=wave*.355*f,bx=314,by=576;
    u=bx+cos(aa)*(x-bx)-sin(aa)*(y-by);v=by+sin(aa)*(x-bx)+cos(aa)*(y-by);
   }
   const X=u-cx,Y=v-cy;u=cx+cos(a)*X-sin(a)*Y;v=cy+sin(a)*X+cos(a)*Y;
  }
  if(arm&&arm.angle){
   const X=u-arm.x,Y=v-arm.y;
   u=arm.x+cos(arm.angle)*X-sin(arm.angle)*Y;
   v=arm.y+sin(arm.angle)*X+cos(arm.angle)*Y;
  }
  if(hair){
   // Pin the roots, shoulder seams and the hair touching the hem. The ends lag the mid-lengths.
   const side=name==='HairBackR'?-1:1,d=(x-612)*side;
   const stretch=ramp(548,910,y)*ramp(290,426,d)*(1-.5*Math.abs(p[15]));
   const tips=ramp(609,941,y)*ramp(283,415,d);
   const draft=p[20]*(1-.65*Math.abs(p[15])),leeward=Math.max(0,draft*side);
   u+=stretch*(30*wind+side*4*breath)+tips*(48*draft+side*26*leeward);
   v+=stretch*(-side*wind*6+3*breath)-tips*(14*Math.abs(draft)+38*leeward);
   if(p.updraft){
    u+=side*tips*p.updraft*34;
    v-=tips*p.updraft*88;
   }
  }
  if(star){
   const s=name==='RibbonStarR'?-1:1,pend=ramp(980,1120,y);
   u+=pend*(30*silk+s*2*breath);v-=pend*(silk*3*s+breath);
  }
  if(name==='Skirt'||star||name==='BootsAndLegs'){
   const t=ramp(765,966,y)*(name==='BootsAndLegs'?0:1);
   u+=7*silk*t;v+=silk*t*(x-604)*.017;
  }
  if(name==='Ahoge'){const t=ramp(598,433,x)*ramp(182,117,y);u+=flutter*t*28;v+=flutter*t*22}
  if(name==='HairBow'){const t=ramp(888,1030,x)*ramp(302,522,y);u+=t*36*flutter;v-=t*42*flutter}
  // Same continuous neck field for all pieces crossing the collar.
  const sampleY=name==='Laugh'?508:eye?v:y;
  const f=arm?0:ramp(690,483,sampleY)*ramp(365,450,x)+ramp(459,362,y)*(1-ramp(365,450,x));
  if(f>0){
   const nx=(u-608)/292,ny=(v-398)/263;
   const depth=clamp(1-.7*nx*nx-.42*ny*ny),morph=depth*depth;
   u+=f*(turn*(10+22*morph)+nod*1.6);
   v-=f*(nod*(12+10*morph)+turn*nx*1.9);
   const a=tilt*f,X=u-609,Y=v-551;
   u=609+cos(a)*X-sin(a)*Y;v=551+sin(a)*X+cos(a)*Y;
  }
  const w=ramp(1130,626,y),b=ramp(961,570,y);
  u+=weight*(w*17+ramp(760,308,y)*5)+(x-612)*.008*breath*b*ramp(167,389,y);
  v+=weight*w*(x-612)*.012-10.5*breath*b;
  if(breath<0){
   // Flex through the knees with the soles fixed.
   v-=breath*32*ramp(1190,654,y);
   u-=breath*.036*(x-606)*ramp(1070,854,y)*ramp(545,730,y);
  }
  if(pendulum&&swing){
   // Blend through the collar across all overlapping meshes, including the back hair.
   const edge=hair?ramp(315,460,Math.abs(x-608)):0;
   const a=swing*ramp(522,820+70*edge,y),X=u-608,Y=v-568;
   u=608+cos(a)*X-sin(a)*Y;v=568+sin(a)*X+cos(a)*Y;
  }
  out[idx++]=u;out[idx++]=v;
 }
 if(arm)return arm.opacity;
 if(name==='Smile')return 1-clamp(p[17]/.28);
 if(name==='Laugh')return clamp(p[17]/.28);
 if(name==='Flush')return .61*p[18];
 if(name==='Twinkle')return p[19];
 if(glint)return clamp((open-.22)/.78)*p[19];
 return eye?clamp(open/.22):1
}
function envelope(t,a,b,c,d){return ramp(a,b,t)*(1-ramp(c,d,t))}
// The coat hangs from the back collar. Tuck the head, with a little lag as the body swings.
function carryPose(p,lift,swing,kick,flutter,dip=0){
 const s=clamp(swing,-1,1);
 p[14]=lift>=.40?1:0;p[15]=s;p[16]=kick*lift;
 p[22]=p[14]?1-ramp(.40,1,lift):0;
 p[20]=mix(p[20],clamp(.75*flutter-.4*s,-1,1),lift);
 p[0]=mix(p[0],-2*s,lift);
 p[1]=mix(p[1],clamp(-19-7*dip+1.6*flutter,-29,-12),lift);
 p[2]=mix(p[2],-2*flutter,lift)+16*s;
 p[3]=mix(p[3],0,lift);
 p[5]=mix(p[5],.28*s,lift);p[6]=mix(p[6],-.36-.09*dip,lift);
 p[9]=mix(p[9],.62,lift);
 p[10]=mix(p[10],.38*kick-.32*s,lift);
 p[11]=clamp(p[11]*(1-.8*lift)-.32*s+.26*flutter*lift,-1,1);
 p[12]=clamp(p[12]*(1-.75*lift)+.8*s-.45*flutter*lift,-1,1);
 p[13]=clamp(p[13]*(1-lift)-.85*s+.4*kick*lift,-1,1);
 return p;
}
// Roll from the profile toward the viewer, brace for contact, and let
// the hair and ribbons settle a little later than the feet.
function fallPose(p,f,toss){
 const strength=toss.strength,dir=toss.dir;
 const air=ramp(.12,.93,f.flight)*(1-ramp(-.035,.09,f.hit));
 const blink=envelope(f.hit,-.045,.015,.094,.19);
 const brace=clamp(f.squash/.17);
 const settle=Math.max(0,f.hit),after=sin(settle*25)*Math.exp(-settle*6);
 const recoil=f.rebound/toss.bounce;
 const surprise=ramp(.12,.85,f.flight)*(1-ramp(-.025,.025,f.hit));
 // Look up on ascent, then glance down as the hair starts floating up.
 const down=toss.v<0?ramp(-180,470,f.vy):1;
 const wind=toss.v<0?clamp(f.vy/780,-.45,1):1;
 const reach=clamp(air+.58*recoil);
 p[1]=mix(p[1],mix(12,-17,down),air)+6*recoil-10*brace;
 p[2]+=dir*(8*after-6*air);
 p[4]=mix(p[4],-1,brace);
 p[6]=mix(p[6],mix(.82,-.91,down),air);
 p[7]=p[8]=mix(p[7],1,surprise)*(1-blink);
 p[9]=mix(p[9],-.85,surprise);
 p[17]=.76*surprise;
 p[21]=.95*reach;
 p[10]=dir*.65*reach;
 p[11]=clamp(p[11]+dir*(.42*air-.55*after),-1,1);
 p[12]=clamp(p[12]+.84*air*wind-.7*after,-1,1);
 p[13]=clamp(p[13]+dir*(.66*air-.75*after),-1,1);
 p.updraft=strength*(air*wind-.38*after);
 return dir*strength*(8*air-5*after);
}
// Each action fades back to the same breathing and wind cycle.
const durations={idle:8,wave:2.3,happy:2,nod:1.9,wink:1.5,lift:2.8,fall:1.6,
 giggle:2.1,curious:2.5,shy:2.6,sparkle:2.4,yawn:3.2,sway:3.1,gust:3.3};
const gestures=['curious','giggle','shy','sparkle','yawn'];
function react(p,action,a,dir){
 const env=(b,c,d)=>envelope(a,0,b,c,d);
 if(action==='giggle'){
  const e=env(.31,1.38,1.94),laugh=.5-.5*cos(15*a);
  p[1]+=e*(6-laugh*16);p[2]+=e*14;p[3]-=3*e;
  p[4]=mix(p[4],1-1.8*laugh,e);p[7]*=1-e;p[8]*=1-e;
  p[9]=e;p[17]=e*(.96-.3*laugh);p[18]=e*.82;
  p[10]+=e*(.4*sin(14*a)+.15);p[12]+=e*.24*cos(15*a-.6);
 }
 if(action==='curious'){
  const e=env(.46,1.65,2.35),b=env(.23,.55,.94);
  p[2]+=dir*26*e;p[0]-=dir*9*e;p[1]+=8*b-7*e;
  p[3]-=dir*7*e;p[4]=mix(p[4],1,e);p[9]=-e;
  p[17]=e*(.45+.34*b);p[10]+=e*.56;p[12]-=.43*dir*b;
  const lids=1-envelope(a,1.37,1.46,1.51,1.66);p[7]*=lids;p[8]*=lids;
 }
 if(action==='shy'){
  const e=env(.46,1.61,2.48);
  p[1]-=e*22;p[2]+=e*(13+5*sin(a*5.2));p[3]-=e*6;
  p[4]=mix(p[4],-.56,e);p[5]=mix(p[5],-.82,e);p[6]=mix(p[6],-.67,e);
  p[18]=e;p[9]=-.67*e;p[10]-=.58*e;
  const lids=1-envelope(a,.53,.73,1.28,1.55);p[7]*=lids;p[8]*=lids;
 }
 if(action==='sparkle'){
  const e=env(.29,1.66,2.28),b=.5-.5*cos(a*11);
  p[4]=mix(p[4],-.85+1.85*b,e);p[1]+=e*(3+b*12);p[2]-=e*(8+4*b);
  p[3]+=e*4;p[10]+=e*.93*sin(13*a);p[9]=e;
  p[17]=e*(.63+.31*b);p[18]=e*.55;p[19]=e*(.82+.18*sin(a*13));
  p[7]=mix(p[7],1,e);p[8]=mix(p[8],1,e);p[11]+=e*.25*sin(11*a-1.2);
 }
 if(action==='yawn'){
  const e=env(.82,1.7,2.58),d=envelope(a,1.8,2.32,2.56,3.15);
  p[1]+=e*18-21*d;p[2]-=e*16+7*d;p[3]+=5*e;
  p[4]=mix(mix(p[4],1,e),-.85,d);p[9]=-e;p[17]=envelope(a,.33,.96,1.41,2.03);
  const lids=1-envelope(a,.14,.54,2.15,2.66);
  p[7]*=lids;p[8]*=lids;p[10]-=.84*e;p[18]=.45*e;
 }
 if(action==='sway'){
  const e=env(.34,2.36,3.02),s=sin(5*a)*dir;
  p[3]+=e*8.8*s;p[2]-=e*26*s;p[0]+=e*11*s;p[1]+=e*5*cos(10*a);
  p[4]=mix(p[4],.08+.88*cos(10*a),e);p[10]=.88*e*sin(10*a-.8);p[9]=e;
  p[7]*=1-envelope(a,.77,.91,1.07,1.22);p[8]*=1-envelope(a,1.38,1.52,1.71,1.84);
  p[11]-=e*.37*sin(5*a-.6);p[20]-=e*.44*sin(5*a-1.1);p[13]-=.57*e*sin(5*a-.7);
 }
 if(action==='gust'){
  // Two pulses move from the forelock to the bow, curls and ribbons with a damped return.
  const air=t=>{
   if(t<=0)return 0;
   const amount=envelope(t,0,.36,1.52,2.39);
   const pulse=1-.38*envelope(t,.54,.84,.86,1.17);
   const tail=Math.max(0,t-1.92);
   return dir*(amount*pulse+.11*amount*sin(12*t)-.41*sin(7*tail)*Math.exp(-2.7*tail)*ramp(2.93,2.52,t));
  };
  const e=env(.45,1.67,2.65),a1=air(a),a2=air(a-.12),a3=air(a-.3);
  p[12]=mix(p[12],a1,e)+.18*a1;
  p[11]=mix(p[11],a2,e)+.14*a2;
  p[20]=mix(p[20],a3,env(.52,2.11,3.05))+.19*a3;
  p[13]=mix(p[13],air(a-.2),e);
  p[2]+=15*a1;p[3]+=6*a2;p[0]-=dir*13*e;p[1]-=8*e;p[10]+=.41*a2;
  p[9]=-e;p[17]=.59*envelope(a,.12,.26,.46,.88);
  p[dir>0?8:7]*=1-envelope(a,.35,.55,1.53,2.01);
  p[dir>0?7:8]*=1-envelope(a,.52,.65,1.18,1.54);
  p[18]=.38*e;
 }
}
function pose(t,action='',at=0,lookX=0,lookY=0,dir=1){
 const p=DEFAULT.slice(),q=t*pi/4,activity=action==='wave'?envelope(at,0,.29,1.58,2.12):0;
 p[0]=lookX*15+sin(q)*2.5;p[1]=lookY*13+sin(2*q+.3)*2.2;
 p[2]=sin(q+.4)*4.4-1.9*cos(2*q);
 p[3]=sin(q)*.95;p[4]=.32-.32*cos(2*q);p[5]=lookX*.86;p[6]=lookY*.85;
 p[21]=action==='wave'?envelope(at,0,.37,1.77,2.24):0;
 p[10]=activity*(.83*sin(10.9*at-.6)+.11);
 p[11]=.33*sin(2*q-.50)+.16*sin(3*q-.82)+.08*sin(7*q)+activity*.25*sin(10.9*at-1.96);
 p[12]=.31*sin(2*q)+.19*sin(5*q)+.09*sin(9*q)+activity*.26*sin(10.9*at-2.08);
 p[13]=.27*sin(2*q-.75)+.18*sin(3*q-1.2);
 p[20]=.36*sin(2*q-.87)+.16*sin(3*q-1.28)+.08*sin(7*q-.95);
 let blink=1;
 for(const s of [2.34,5.88,6.21]) blink*=1-envelope(((t%8)+8)%8,s,s+.085,s+.108,s+.228);
 p[7]=p[8]=blink;
 if(action==='wave'){
  p[2]+=activity*13;p[1]+=activity*3;p[3]+=activity*3;p[9]=activity*.96;p[4]=mix(p[4],1,activity*.54);
 }
 if(action==='happy'){
  const e=envelope(at,.04,.36,1.19,1.82);p[7]=p[8]=blink*(1-envelope(at,.19,.38,1.02,1.28));p[9]=e;
  p[2]+=e*15;p[1]+=e*6;p[3]-=e*2.5;p[12]+=e*.27;
 }
 if(action==='nod'){
  const e=envelope(at,0,.18,1.25,1.72),d=.5-.5*cos(at*8.47);
  p[1]-=e*(d*25-4);p[2]-=e*6;p[9]=e*.55;p[3]-=2*e;p[4]=mix(p[4],1-d,e*.87);p[12]-=e*.28*sin(8.47*at-.86);
  p[7]=p[8]=blink*(1-envelope(at,.25,.33,.42,.55));
 }
 if(action==='wink'){
  const e=envelope(at,0,.3,.69,1.32);p[8]*=1-envelope(at,.16,.26,.65,.83);p[2]-=12*e;p[9]=e*.8;p[10]+=.58*e;p[12]-=.21*e;
 }
 if(action==='lift'){
  const h=envelope(at,0,.16,2.17,2.37);
  carryPose(p,h,.84*h*sin(5.05*at),sin(4.6*at),sin(5.05*at-.82),envelope(at,.025,.14,.17,.52));
 }
 react(p,action,at,dir);
 return p.map((v,i)=>clamp(v,keys[i][1][0],keys[i][1].at(-1)))
}
// Eyes reach the pointer ahead of the slower head and shoulders.
function follow(p,x,y,eyeX,eyeY,action,age){
 p[0]=clamp(p[0]+11*x,-30,30);
 p[1]=clamp(p[1]+8*y,-30,30);
 p[2]=clamp(p[2]-11*x,-30,30);
 p[3]=clamp(p[3]+x*3,-10,10);
 const keep=action==='shy'?envelope(age,0,.46,1.61,2.48):0;
 p[5]=mix(eyeX,p[5],keep);p[6]=mix(eyeY,p[6],keep);
}
const rig={keys,DEFAULT,ORDER,mesh,animate,grip,startCarry,stepCarry,turnFrame,mirrorView,sideJoint,armPose,pose,carryPose,fallPose,follow,isHead,paintAccents,durations,gestures};
if(typeof module!=='undefined')module.exports=rig;else G.MioRig=rig
})(globalThis);
