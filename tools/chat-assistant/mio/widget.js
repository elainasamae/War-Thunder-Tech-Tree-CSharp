// Track the last stroke, not the distance since pickup. Use the same clock
// for mouse and touch, independently of the render rate.
function trackStroke(points,x,y,t){
  const last=points[points.length-1];
  if(last&&last.x===x&&last.y===y)return;
  points.push({x,y,t});
  while(points.length>2&&points[1].t<t-92)points.shift();
}
function startThrow(points,t,at,box){
  if(points.length<2)return;
  const last=points[points.length-1];
  if(t-last.t>65)return;
  // Follow the final continuous stroke in either direction. Ignore a few
  // pixels of pointer jitter, but never borrow speed from a previous stroke.
  let first=last,dir=0;
  for(let i=points.length-2;i>=0;i--){
    const pt=points[i];
    if(pt.t<t-100&&i<points.length-2)break;
    const delta=first.y-pt.y;
    if(!dir&&Math.abs(delta)>4)dir=Math.sign(delta);
    if(dir*delta < -4)break;
    if(dir*delta>0)first=pt;
  }
  const dx=last.x-first.x,dy=Math.abs(last.y-first.y),dt=Math.max(.016,(t-first.t)/1000);
  const speed=dy/dt;
  if(dy<Math.max(19,box.size*.16)||speed<520||dy<Math.abs(dx)*.72)return;
  const cap=(v,a,b)=>Math.max(a,Math.min(b,v));
  const launch=cap(speed*.72,360,1050),g=3100;
  // Set the apex below the header. A capped launch comes naturally to rest
  // at the top of the arc instead of hitting an invisible ceiling.
  const room=Math.max(0,at.y-box.t);
  const v=dir<0?-Math.min(launch,Math.sqrt(2*g*room)):launch;
  const distance=box.b-at.y;
  if(!distance&&!v)return;
  const impact=Math.sqrt(v*v+2*g*distance);
  const duration=(impact-v)/g;
  const drift=cap(dx/dt*.58,-780,780)*(1-Math.exp(-3.8*duration))/3.8;
  const endX=cap(at.x+drift,box.l,box.r);
  const strength=cap(impact/1750,.4,1);
  const bounce=Math.min(.36*box.size,Math.pow(.22*impact,2)/(2*g));
  return {t,x:at.x,y:at.y,v,g,distance,duration,endX,strength,bounce,
    hop:Math.sqrt(8*bounce/g),dir:Math.sign(dx)||1};
}
function throwFrame(f,t,box){
  const age=Math.max(0,(t-f.t)/1000),hit=age-f.duration;
  const drift=f.duration?Math.expm1(-3.8*Math.min(age,f.duration))/Math.expm1(-3.8*f.duration):1;
  const x=f.x+(f.endX-f.x)*drift;
  // Keep the landing surface aligned with the live toolbar, even on resize.
  const travel=f.v*age+.5*f.g*age*age;
  const base=Math.max(0,box.b-f.y);
  const floor=travel<0?Math.min(box.b-box.t,base-travel):
    f.distance?base*Math.max(0,1-travel/f.distance):0;
  const arc=u=>u>0&&u<1?4*u*(1-u):0;
  const first=hit-.074,second=first-f.hop-.046;
  const rebound=f.bounce*(arc(first/f.hop)+.13*arc(second/(f.hop*.36)));
  const squash=f.strength*(.205*arc(hit/.074)+.072*arc((first-f.hop)/.046)+
    .024*arc((second-.36*f.hop)/.045));
  const flight=Math.min(1,age/Math.min(.24,Math.max(.095,f.duration)));
  return {x,y:box.b-floor-rebound,vy:f.v+f.g*age,hit,flight,squash,rebound,done:hit>=.69};
}
/* Mounted by bundle.cjs after the assistant's existing event handlers.
 * Keep the real launcher for a11y and the original chat API for history/focus. */
function installMio(host,root,fab,panel){
  // A click inside the chat or on the figure is none of the page's: no star effect behind it (user, 2026-12-24).
  host.setAttribute('data-no-click-stars','');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const style=document.createElement('style');
  style.textContent=STYLE_TEXT;
  const avatar=document.createElement('button');
  avatar.className='mio-avatar';
  avatar.type='button';
  const label=()=>{
    const cn=document.documentElement.lang.toLowerCase().startsWith('zh');
    // No title on the figure or the avatar: no box shall pop up under the pointer (user, 2026-12-24).
    avatar.setAttribute('aria-label',cn?'和澪打招呼':'Say hello to Mio');
    fab.removeAttribute('title');
  };
  const art=document.createElement('span');
  art.className='mio-art';art.setAttribute('aria-hidden','true');
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=320;
  art.append(canvas);
  const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
  const pinX=(MioRig.grip.x+63)/1380,pinY=(MioRig.grip.y+63)/1380;
  const eyeX=.487,eyeY=.36,offsetX=pinX-eyeX,offsetY=pinY-eyeY;
  // Translate between the dock's eye pivot and the nape without moving the artwork.
  function pivotShift(scale,angle){
    const c=scale*Math.cos(angle)-1,s=scale*Math.sin(angle);
    return {x:c*offsetX-s*offsetY,y:s*offsetX+c*offsetY};
  }
  art.style.setProperty('--mio-grip',(pinX*100)+'% '+(pinY*100)+'%');
  const sizeKey=()=>document.documentElement.clientWidth>=1280?'wide':innerWidth>=720?'mid':'narrow';
  const storeKey=()=>'wtwiki-mio-v1-'+sizeKey();
  function restore(){
    try{
      const p=JSON.parse(localStorage.getItem(storeKey()));
      if(Array.isArray(p)&&(p.length===2||(p.length===3&&(p[2]===1||p[2]===-1)))&&
         p.slice(0,2).every(n=>Number.isFinite(n)&&n>=0&&n<=1))return p;
    }catch{}
    return null;
  }
  let pos=restore(),key=storeKey(),drag=null,box,at={x:0,y:0},ignoreUntil=0,queued=0;
  function move(x,y,dragging=false){
    const over=dragging?box.size*.55:0;
    at={x:clamp(x,box.l-over,box.r+over),y:clamp(y,box.t,box.b)};
    fab.style.left=Math.round(at.x)+'px';fab.style.top=Math.round(at.y)+'px';
  }
  const rect=s=>{
    const el=document.querySelector(s);
    if(el&&el.getClientRects().length){const b=el.getBoundingClientRect();if(b.width>0&&b.height>0)return b}
  };
  const watched=new Set();
  let lastEdge=false;
  function fitCanvas(edge){
    lastEdge=edge;
    if(art.dataset.mode!=='mesh')return false;
    // Supersample small facial details on 1x displays, especially the tilted peek.
    const size=edge?Math.max(118,box.size*1.08):panel.hidden?box.size:70;
    const resolution=Math.round(clamp(size*Math.max(edge?1.85:1.5,window.devicePixelRatio),70,320));
    if(canvas.width===resolution)return false;
    canvas.width=canvas.height=resolution;
    return true;
  }
  // Repaint immediately when reduced motion is enabled (no animation loop).
  function syncPose(){
    const edge=presence.away(),changed=lastEdge!==edge;
    if(fitCanvas(edge)||changed||reduced.matches)draw(reduced.matches?MioRig.DEFAULT:carry?.pose||current||MioRig.DEFAULT);
  }
  function dock(dir,instant,from){
    presence.pin(dir,instant,from);
    presence.update(performance.now(),0,at,box,true);
    label();syncPose();
  }
  function expand(){
    presence.returnHome();label();remember();syncPose();play('wink');
  }
  function undock(){
    presence.reset();label();syncPose();
  }
  function place(){
    queued=0;
    if(!host.isConnected)return;
    if(key!==storeKey()){presence.reset();label();key=storeKey();pos=restore();drag=null;fab.classList.remove('mio-grab');clearCarry()}
    const w=document.documentElement.clientWidth,h=innerHeight;
    const header=rect('#site-header-root .site-header'),nav=rect('.site-header-nav'),tools=rect('.site-header-actions');
    const side=header&&tools&&nav&&header.width<300&&header.left>=-1&&header.height>h*.7&&header.width>=150;
    const gap=side?tools.top-nav.bottom-12:0;
    let size=gap>=88?Math.min(154,Math.floor(gap)):w>=1280?108:w>=720?96:w<390?78:86;
    const safe=getComputedStyle(fab);
    const bottomInset=parseFloat(safe.getPropertyValue('--mio-inset'))||0;
    let top=Math.max(6,(header&&header.width>w*.8&&header.bottom>0&&header.bottom<h*.45?header.bottom:0)+4);
    let bottom=h-8-bottomInset;
    for(const s of ['.plan-bar','.tree-bottom']){
      const r=rect(s);
      if(r&&r.top>top+size+10&&r.top<h&&r.bottom>0&&r.right>=w-size-14)bottom=Math.min(bottom,r.top-5);
    }
    size=Math.max(52,Math.min(size,w-16,bottom-top));
    box={width:w,l:5,t:top,r:Math.max(5,w-size-5),b:Math.max(top,bottom-size),size};
    fab.style.width=fab.style.height=size+'px';
    if(drag||carry?.toss)move(at.x,at.y,!!drag?.moved);
    else if(pos)move(box.l+(box.r-box.l)*pos[0],box.t+(box.b-box.t)*pos[1]);
    else move(box.r-(w>720?9:1),box.b);
    if(pos?.[2]&&!drag&&panel.hidden&&!presence.pinned())dock(pos[2],true);
    else if(reduced.matches&&presence.pinned())presence.update(performance.now(),0,at,box,true);
    syncPose();
    if(resize){
      const next=new Set(['.site-header','.site-header-actions','.site-header-nav','.tree-bottom','.plan-bar'].map(s=>document.querySelector(s)).filter(Boolean));
      for(const e of watched)if(!next.has(e)){resize.unobserve(e);watched.delete(e)}
      for(const e of next)if(!watched.has(e)){resize.observe(e);watched.add(e)}
    }
  }
  function queue(){if(!queued)queued=requestAnimationFrame(place)}
  const resize=window.ResizeObserver&&new ResizeObserver(queue);
  let act='',epoch=0,turn=0,draw,current,previous,clock=0,last=0,frame=0,deadline=0;
  let gx=0,gy=0,ex=0,ey=0,carry=null;
  const presence=createMioPresence(fab,panel,avatar,reduced);
  function clearCarry(){
    if(!carry)return;
    if(carry.toss){
      fab.style.removeProperty('--mio-floor');
      if(act==='fall'){act='';art.dataset.motion='idle'}
    }
    carry=null;
    fab.classList.remove('mio-carry');
    art.style.removeProperty('transform');
    art.style.removeProperty('transform-origin');
    art.style.removeProperty('--mio-sway');
    fab.style.removeProperty('--mio-air');
  }
  let lastFacing=-1;
  // Turn only after real horizontal travel away from the last extreme.
  // This also catches slow drags without reacting to tremor or vertical motion.
  function aimCarry(c,x){
    const advance=(x-c.extreme)*c.facing;
    if(advance>=0)c.extreme=x;
    else if(-advance>=c.threshold){
      lastFacing=c.facing=-c.facing;
      c.extreme=x;
    }
  }
  function turnCarry(c,dt){
    if(c.yaw===c.facing){c.spin=0;return}
    // Accelerate into a turn, brake near the destination. A second reversal
    // changes the velocity of this same turn instead of replaying a clip.
    const t=Math.min(dt,1/30),accel=105;
    const goal=c.facing*Math.min(6,Math.sqrt(2*accel*Math.abs(c.facing-c.yaw)));
    const next=c.spin+clamp(goal-c.spin,-accel*t,accel*t);
    // Limit travel to one drawing per refresh even on a slow display.
    c.yaw=clamp(c.yaw+(c.spin+next)*t*.5,-1,1);
    c.spin=next;
  }
  function pickup(){
    fab.classList.add('mio-grab');
    if(reduced.matches)return;
    const now=performance.now();
    // Ease the collar towards the grip without shifting the saved drop position.
    const gripX=(drag.x-drag.l)/box.size-pinX,gripY=(drag.y-drag.t)/box.size-pinY;
    const dx=drag.px-drag.x;
    if(Math.abs(dx)>=5)lastFacing=Math.sign(dx);
    carry={start:now,prev:now,x:drag.x,y:drag.y,gripX,gripY,motion:MioRig.startCarry(),drop:null,edge:drag.edgePose,
      yaw:lastFacing,facing:lastFacing,spin:0,extreme:drag.px,threshold:clamp(box.size*.08,9,13)};
    fab.classList.add('mio-carry');
    play('lift');
  }
  function carryFrame(t,p){
    const c=carry,age=Math.max(0,t-c.start)/1000;
    const toss=c.toss,flight=toss&&throwFrame(toss,t,box);
    const fall=flight ? .155*flight.flight : c.drop===null?0:(t-c.drop)/1000;
    if(flight){
      move(flight.x,flight.y);
      fab.style.setProperty('--mio-floor',(box.b-at.y).toFixed(1)+'px');
      if(flight.done){clearCarry();return}
    }else if(fall>=.52){clearCarry();return}
    // Sample displacement per frame. Integration in short steps keeps touch and mouse in sync.
    const dt=clamp((t-c.prev)/1000,1/120,.08);
    turnCarry(c,dt);
    // Measure the hand, including its first displacement and movement past an edge.
    const px=drag?.moved?drag.px:c.x,py=drag?.moved?drag.py:c.y;
    const r=clamp(age/.165,0,1),rise=r*r*(3-2*r);
    const air=rise*(1-clamp(fall/.155,0,1)**2);
    const motion=c.motion,unit=box.size*dt*4;
    MioRig.stepCarry(motion,dt,(px-c.x)/unit,(py-c.y)/unit,rise);
    c.prev=t;c.x=px;c.y=py;
    const contact=Math.max(0,fall-.155);
    const squash=flight ? flight.squash : .128*Math.exp(-contact*12)*Math.sin(contact*33);
    const yaw=c.yaw*clamp((age-.055)/.17,0,1)*clamp(1-fall/.13,0,1);
    const kick=.27*Math.sin(age*4.6+.5)+.42*motion.legs.angle/.135;
    // Downward load pulls the trailing hips down on either profile.
    const bank=motion.roll.angle+.012*Math.sin(age*4.8)-yaw*.052*motion.load.angle;
    const sway=clamp(bank/.27,-1,1)*air;
    const degrees=bank*air*180/Math.PI+(flight?MioRig.fallPose(p,flight,toss):0);
    // The physical pointer can travel farther than the clamped launcher.
    // Lock the nape to it during the hold, then ease back to the saved position.
    if(drag?.moved){
      c.gripX=(drag.px-at.x)/box.size-pinX;
      c.gripY=(drag.py-at.y)/box.size-pinY;
    }
    const blend=c.edge?1-rise:0;
    const zoom=1+.10*air+(blend?(c.edge.size/box.size-1)*blend:0);
    const lean=blend?c.edge.angle*blend:0;
    const fromEdge=blend?pivotShift(zoom,lean):null;
    const dx=air*c.gripX+(blend?(c.edge.x-c.edge.grabX)*blend/box.size+fromEdge.x:0);
    const dy=air*c.gripY+(flight?squash*(.92-pinY):0)+(blend?(c.edge.y-c.edge.grabY)*blend/box.size+fromEdge.y:0);
    const angle=degrees+lean*180/Math.PI;
    const toEdge=pivotShift(zoom,angle*Math.PI/180);
    c.startPose={x:(dx-toEdge.x)*box.size,y:(dy-toEdge.y)*box.size,scale:zoom,angle};
    const height=flight?clamp((box.b-at.y)/box.size,0,1):air;
    fab.style.setProperty('--mio-air',height.toFixed(3));
    art.style.setProperty('--mio-sway',degrees.toFixed(2)+'deg');
    art.style.transform='translate('+(100*dx).toFixed(2)+'%,'+(100*dy).toFixed(2)+'%) scale('+
      (zoom+.55*squash).toFixed(3)+','+(zoom-squash).toFixed(3)+')'+(blend?' rotate('+lean+'rad)':'');
    MioRig.carryPose(p,air,sway,kick,.52*Math.sin(age*4.1-.4),motion.head.angle);
    p.carryYaw=yaw;p.carryMotion=motion;
    c.pose=p;
  }
  const awake=()=>!document.hidden&&host.isConnected;
  function schedule(){
    if(draw&&!frame&&awake()&&!reduced.matches)frame=requestAnimationFrame(tick);
  }
  // Use the animation clock so tab hiding, a drag or reduced motion cannot queue up reactions.
  const choose=list=>list[Math.floor(Math.random()*list.length)];
  const reactions=['happy','sparkle','giggle','curious','shy','wink','yawn','sway','gust','nod','wave'];
  const peekActions=['curious','shy','yawn','wink'];
  let direction=1,priorMood='wave',bag=[],nextMood=0,nextGust=13+Math.random()*8;
  function play(kind){
    act=kind;
    direction=Math.random()<.5?-1:1;
    nextMood=clock+MioRig.durations[kind]+4.5+Math.random()*4;
    if(kind==='gust')nextGust=clock+24+Math.random()*17;
    epoch=clock;
    previous=current;
    deadline=performance.now()+1000*MioRig.durations[kind];
    art.dataset.motion=kind;
    schedule();
  }
  function idleReaction(edge){
    if(act||drag||carry||!panel.hidden)return;
    if(presence.away()){
      if(edge&&fab.dataset.peek==='watching'&&clock>=nextMood){
        priorMood=choose(peekActions.filter(k=>k!==priorMood));play(priorMood);
        nextMood=clock+13+Math.random()*9;
      }
      return;
    }
    if(clock>=nextGust){play('gust');return}
    if(clock<nextMood||nextGust-clock<4.5)return;
    if(!bag.length)bag=MioRig.gestures.slice();
    const options=bag.filter(k=>k!==priorMood);
    priorMood=choose(options.length?options:bag);
    bag.splice(bag.indexOf(priorMood),1);
    play(priorMood);
  }
  function tick(t){
    frame=0;
    if(!awake()||reduced.matches)return;
    const fast=carry||t<deadline||presence.quick(t);
    const elapsed=t-last;
    if(elapsed>=(carry?15:fast?31:66)){
      const dt=Math.min(.09,elapsed/1000);last=t;clock+=dt;
      const {aimX,aimY,edge}=presence.update(t,dt,at,box,!carry&&(!drag||(!drag.moved&&presence.pinned())));
      const rate=1-Math.exp(-dt*8),eyes=1-Math.exp(-dt*23);
      if(!drag&&!carry){
        gx+=(aimX-gx)*rate;gy+=(aimY-gy)*rate;
        ex+=(aimX-ex)*eyes;ey+=(aimY-ey)*eyes;
      }
      if(act&&clock-epoch>MioRig.durations[act]&&!drag?.moved){act='';art.dataset.motion='idle'}
      idleReaction(edge);
      const age=clock-epoch;
      let p=MioRig.pose(clock,act==='lift'?'':act,age,gx,gy,direction);
      MioRig.follow(p,gx,gy,ex,ey,act,age);
      if(act&&previous&&age<.13)p=p.map((v,i)=>previous[i]+(v-previous[i])*age/.13);
      if(p[14]>0){
        // A turn into the dock must never show two overlapping silhouettes.
        p.carryYaw=previous?.carryYaw??lastFacing;
        p.carryMotion=previous?.carryMotion;
        p[22]=1-p[14]*(1-p[22]);p[14]=p[14]>=.45?1:0;
      }
      current=p;
      if(carry){p=p.slice();carryFrame(t,p)}
      if(lastEdge!==edge)fitCanvas(edge);
      draw(p);
    }
    schedule();
  }
  function remember(dir=0,point=at){
    pos=[(point.x-box.l)/Math.max(1,box.r-box.l),(point.y-box.t)/Math.max(1,box.b-box.t)];
    if(dir)pos.push(dir);
    try{localStorage.setItem(key,JSON.stringify(pos))}catch{}
  }
  function end(e,cancelled){
    if(!drag||e.pointerId!==drag.id)return;
    const d=drag;drag=null;fab.classList.remove('mio-grab');
    if(d.moved&&!cancelled)trackStroke(d.stroke,e.clientX,e.clientY,performance.now());
    if(fab.hasPointerCapture(e.pointerId))fab.releasePointerCapture(e.pointerId);
    if(d.pinned&&!d.moved&&!cancelled){
      // Some touch browsers skip the compatibility click after pointer capture.
      // Consume the tap here, and suppress a possible synthetic click on the chat.
      ignoreUntil=performance.now()+650;
      expand();
      return;
    }
    if(d.moved||cancelled){
      ignoreUntil=performance.now()+650;
      if(cancelled){clearCarry();queue()}
      else if(d.edge){
        const from=carry?.startPose||{x:0,y:0};
        if(carry?.pose)current=carry.pose;
        clearCarry();
        const start=at.x;
        move(d.edge>0?box.l:box.r,at.y);
        remember(d.edge);
        dock(d.edge,reduced.matches,{...from,x:from.x+start-at.x});
        play('idle');
      }else{
        move(at.x,at.y);
        const now=performance.now();
        const toss=carry&&!reduced.matches&&startThrow(d.stroke,now,at,box);
        if(toss){
          carry.toss=toss;
          remember(0,{x:toss.endX,y:box.b});
          play('fall');
        }else{
          if(carry)carry.drop=Math.max(carry.start+90,now);
          remember();play('nod');
        }
      }
    }
  }
  function visibility(){
    presence.reset();presence.clearPointer();queue();
    if(reduced.matches){clearCarry();return}
    schedule();
  }
  function toggle(){
    presence.reset();presence.clearPointer();
    if(panel.hidden){fab.append(art);queue();play('wink')}
    else{clearCarry();avatar.append(art);gx=gy=ex=ey=0;queue();play('wave')}
  }
  function attach(){
    root.appendChild(style);
    const dot=panel.querySelector('.dot');
    if(dot)dot.replaceWith(avatar);else panel.querySelector('.head').prepend(avatar);
    fab.classList.add('mio');fab.setAttribute('aria-haspopup','dialog');
    label();place();toggle();
    fab.addEventListener('pointerdown',e=>{
      if(!e.isPrimary||e.button!==0||drag)return;
      ignoreUntil=0;
      if(e.pointerType==='mouse')e.preventDefault();
      const pinned=presence.pinned();
      drag={id:e.pointerId,x:e.clientX,y:e.clientY,pinned,moved:false,edge:0,stroke:[{x:e.clientX,y:e.clientY,t:performance.now()}],
        l:pinned?e.clientX-box.size*eyeX:at.x,t:pinned?e.clientY-box.size*eyeY:at.y};
      try{fab.setPointerCapture(e.pointerId)}catch{}
    });
    fab.addEventListener('pointermove',e=>{
      if(!drag||drag.id!==e.pointerId)return;
      const sx=e.clientX-drag.x,sy=e.clientY-drag.y;
      trackStroke(drag.stroke,e.clientX,e.clientY,performance.now());
      drag.px=e.clientX;drag.py=e.clientY;
      if(!drag.moved&&sx*sx+sy*sy<49)return;
      if(!drag.moved){
        if(drag.pinned){
          drag.edgePose={...presence.pose(),grabX:drag.x,grabY:drag.y};
          undock();
        }
        drag.moved=true;pickup();
        if(carry?.edge)carryFrame(carry.start,(current||MioRig.DEFAULT).slice());
      }
      if(carry)aimCarry(carry,e.clientX);
      const x=drag.l+sx,reach=box.size*.23;
      // Drag part of the figure beyond the viewport, or put the pointer on the
      // edge when the grip is near the outside of the sleeve.
      drag.edge=x<box.l-reach||e.clientX<=7?1:x>box.r+reach||e.clientX>=box.width-7?-1:0;
      move(x,drag.t+sy,true);
    });
    fab.addEventListener('pointerup',e=>end(e,false));
    fab.addEventListener('pointercancel',e=>end(e,true));
    fab.addEventListener('lostpointercapture',e=>end(e,true));
    fab.addEventListener('dragstart',e=>e.preventDefault());
    fab.addEventListener('contextmenu',e=>e.preventDefault());
    fab.addEventListener('click',e=>{
      if(e.detail&&performance.now()<ignoreUntil){e.preventDefault();e.stopImmediatePropagation();return}
      if(presence.pinned()){
        e.preventDefault();e.stopImmediatePropagation();
        expand();
      }
    },true);
    fab.addEventListener('keydown',e=>{
      const delta={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
      if(carry?.toss&&(delta||e.key==='Home'))clearCarry();
      if(presence.pinned()&&(delta||e.key==='Home'||e.key==='Escape')){
        undock();remember();
      }
      if(delta){e.preventDefault();move(at.x+delta[0]*20,at.y+delta[1]*20);remember();play('nod')}
      if(e.key==='Home'){e.preventDefault();pos=null;try{localStorage.removeItem(key)}catch{}queue()}
    });
    fab.addEventListener('pointerenter',e=>{if(!drag&&!carry&&!presence.away()&&e.pointerType==='mouse'&&clock>1.6)play('wink')});
    avatar.addEventListener('click',()=>play(reactions[turn++%reactions.length]));
    new MutationObserver(toggle).observe(panel,{attributes:true,attributeFilter:['hidden']});
    new MutationObserver(label).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
    new MutationObserver(queue).observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['data-expanded','data-sidebar']});
    new MutationObserver(queue).observe(document.documentElement,{attributes:true,attributeFilter:['data-sidebar']});
    window.addEventListener('resize',queue);window.addEventListener('pageshow',queue);
    window.addEventListener('scroll',queue,{passive:true});
    document.addEventListener('visibilitychange',visibility);
    reduced.addEventListener?.('change',visibility);
    play('idle');nextMood=clock+9+Math.random()*2;visibility();
  }
  async function init(){
    const src='data:image/webp;base64,'+TEXTURE_DATA;
    const atlas=new Image();atlas.src=src;await atlas.decode();
    const fallback=()=>{
      const flat=document.createElement('canvas');flat.width=flat.height=320;
      const c=flat.getContext('2d');if(!c)return;
      const k=atlas.width/2048;
      const layers=MESH_LAYOUT.map(m=>m.accent?MioRig.mesh(m):m);
      draw=p=>{
        c.clearRect(0,0,320,320);
        const view=p[14]>=.5?MioRig.turnFrame(p):0;
        for(const m of layers){
          if(!!m.side!==(p[14]>=.5)||(m.turn||0)!==view)continue;
          if(m.side){
            const {x,y,a,angle,nod}=MioRig.sideJoint(m.name,p);
            c.save();c.scale(320/1380,320/1380);c.translate(63,63);
            const pin=MioRig.grip;
            c.translate(pin.x,pin.y);
            if(MioRig.mirrorView(p))c.scale(-1,1);
            c.rotate(angle);c.translate(-pin.x,-pin.y);
            if(m.name==='SideHead'||m.name==='SideSmile'){
              // Keep the smile attached to the face on non-WebGL devices.
              c.translate(pin.x,pin.y);c.rotate(.54*nod);c.translate(-pin.x,-pin.y);
            }else if(a){
              c.translate(x,y);c.rotate(a);c.translate(-x,-y);
            }
            c.drawImage(atlas,m.u*k,m.v*k,(m.tw||m.w)*k,(m.th||m.h)*k,m.l,m.t,m.w,m.h);
            c.restore();continue;
          }
          const face=MioRig.isHead(m.name);
          if(m.name==='Smile'&&p[17]>=.14)continue;
          const eye=/^Eye/.test(m.name),hand=m.name==='PalmR';
          const arm=hand||m.name==='SleeveR'||m.name==='RestArm'?MioRig.armPose(m.name,p):null;
          if(arm&&!arm.opacity)continue;
          if(eye&&p[m.name==='EyeROpen'?8:7]<.44)continue;
          c.save();c.scale(320/1380,320/1380);c.translate(63,63);
          if(m.accent){
            MioRig.paintAccents(c,m,p);c.restore();continue;
          }
          if(m.name==='Ahoge'||m.name==='HairBow'){
            const curl=m.name==='Ahoge',x=curl?599:845,y=curl?113:238;
            c.translate(x,y);c.rotate((curl?-.11:-.085)*p[12]);c.translate(-x,-y);
          }
          if(m.name.startsWith('HairBack')){
            const shift=.04*p[11]+.038*p[20];
            c.translate(0,550);c.transform(1,0,shift,1,0,0);c.translate(0,-550);
          }
          if(face){
            c.translate(608+p[0]*.44,556-p[1]*.29);
            c.rotate(-p[2]*.0026);c.translate(-608,-556);
            if(eye)c.translate(4*p[5],-3*p[6]);
          }
          if(p[15]&&/^(Boots|Ribbon|Skirt|Coat|Sleeve|Palm|RestArm|HairBack)/.test(m.name)){
            c.translate(608,568);c.rotate(p[15]*.115);c.translate(-608,-568);
          }
          if(arm){
            c.globalAlpha=arm.opacity;
            c.translate(arm.x,arm.y);c.rotate(arm.angle);c.translate(-arm.x,-arm.y);
          }
          if(hand){c.translate(314,576);c.rotate(p[10]*.29);c.translate(-314,-576)}
          c.drawImage(atlas,m.u*k,m.v*k,m.w*k,m.h*k,m.l,m.t,m.w,m.h);c.restore()
        }
      };
      draw(MioRig.DEFAULT);art.replaceChildren(flat);art.dataset.mode='canvas';
    };
    try{
      if(!window.WebGLRenderingContext)throw Error();
      draw=await startMio(canvas,MESH_LAYOUT,src);
      art.dataset.mode='mesh';
      canvas.addEventListener('webglcontextlost',fallback,{once:true});
    }catch{fallback()}
    if(draw)attach();
  }
  init().catch(()=>{fab.classList.remove('mio');style.remove()});
}
