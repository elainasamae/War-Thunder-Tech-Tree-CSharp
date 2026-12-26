/* Idle peeks and manual docking move the same full-body canvas. A manual dock
 * is restored by the widget and remains in place until clicked or dragged. */
function createMioPresence(fab,panel,avatar,reduced){
  const IDLE_MS=45000;
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const ease=v=>v*v*(3-2*v);
  const radians=Math.PI/180;
  let lastInput=performance.now(),lastLook=0,pointer=null,peek=null,blockClick=0;
  let face=null;
  const input=()=>{lastInput=performance.now()};
  function reset(){
    input();
    if(!peek)return;
    peek=null;
    fab.classList.remove('mio-edge','mio-pinned');
    delete fab.dataset.peek;
    for(const key of ['edge-width','edge-height','edge-x','edge-y','art-size','art-x','art-y','lean']){
      fab.style.removeProperty('--mio-'+key);
    }
  }
  function pin(dir,instant,from){
    if(peek?.pinned&&peek.dir===dir)return;
    reset();
    peek={dir,pinned:true,from,progress:instant?1:0,back:false};
    fab.classList.add('mio-edge','mio-pinned');
  }
  function returnHome(){
    input();
    if(!peek||peek.back)return;
    if(reduced.matches){reset();return}
    peek.speed=peek.pinned?3.6:2.25;
    peek.back=true;
    peek.from=null;
    peek.pinned=false;
    fab.classList.remove('mio-pinned');
  }
  function point(e){
    if(e.pointerType==='touch'||reduced.matches)return;
    if(pointer&&pointer.x===e.clientX&&pointer.y===e.clientY)return;
    input();lastLook=lastInput;
    pointer={x:e.clientX,y:e.clientY};
    if(peek&&!peek.pinned&&peek.progress>.82){
      const {left,top,w,h}=peek;
      if(e.clientX>=left-18&&e.clientX<=left+w+18&&e.clientY>=top-15&&e.clientY<=top+h+15)returnHome();
    }
  }
  function clearPointer(){pointer=null;face=null}
  function travel(t,dt,at,box){
    const {size,width}=box;
    if(!peek){
      if(t-lastInput<IDLE_MS||fab.matches(':focus-visible'))return;
      peek={dir:at.x+size/2<width/2?1:-1,progress:0,back:false};
      fab.classList.add('mio-edge');
    }
    const q=peek,d=q.dir;
    q.progress=clamp(q.progress+dt*(q.back?-q.speed:q.pinned?2.5:1.1),0,1);
    if(q.back&&q.progress===0){reset();return}
    const phase=q.back?'returning':q.progress===1?'watching':'hiding';
    if(fab.dataset.peek!==phase)fab.dataset.peek=phase;
    const prop=(k,n,unit='px')=>fab.style.setProperty('--mio-'+k,n.toFixed(2)+unit);
    // Keep the full canvas intact. Move the eye pivot just outside the viewport
    // and tip the shoulders away, independently of the small on-screen button.
    const endSize=Math.min(clamp(size*1.08,118,166),width,innerHeight);
    const endW=Math.max(44,Math.round(endSize*.29)),endH=Math.round(endSize*.55);
    const endTop=clamp(at.y+size*.38-endH*.5,box.t,Math.max(box.t,box.b+size-endH));
    const slide=ease(Math.min(1,q.progress/.81));
    const lean=ease(clamp((q.progress-.15)/.76,0,1));
    const mix=(a,b,k)=>a+(b-a)*k;
    const startX=at.x+(q.from?.x||0),startY=at.y+(q.from?.y||0);
    const s=mix(size*(q.from?.scale||1),endSize,lean);
    const w=mix(size,endW,slide),h=mix(size,endH,slide);
    const left=mix(startX,d>0?0:width-endW,slide),top=mix(startY,endTop,slide);
    if(q.left!==left||q.top!==top||q.w!==w||q.h!==h||q.size!==s){
      Object.assign(q,{left,top,w,h,size:s});
      prop('edge-width',w);prop('edge-height',h);prop('edge-x',left);prop('edge-y',top);
      prop('art-size',s);
    }
    const time=reduced.matches?0:t*.001;
    const settle=Math.sin(Math.PI*ease(clamp((q.progress-.55)/.45,0,1)));
    const extent=endSize*(-.018+.009*Math.sin(time*1.85)-.030*settle);
    const angle=mix(q.from?.angle||0,d*(52+2*Math.sin(time*1.23)+3*settle),lean);
    const x=mix(startX+size*.487,(d>0?0:width)+d*extent,slide);
    const y=mix(startY+size*.36,endTop+endH*.5+endSize*.01*Math.sin(time*2.35),slide);
    prop('art-x',x-left-.487*s);prop('art-y',y-top-.36*s);prop('lean',angle,'deg');
    q.pose={x,y,angle:angle*radians,size:s};
    return q.pose;
  }
  function update(t,dt,at,box,available){
    if(!available||!panel.hidden)reset();
    const target=available&&panel.hidden?travel(t,dt,at,box):null;
    let aimX=0,aimY=0;
    if(pointer||target){
      let origin=target||{x:at.x+box.size*.487,y:at.y+box.size*.36,angle:0,size:box.size};
      if(!panel.hidden){
        if(!face){
          const r=avatar.getBoundingClientRect();
          face={x:r.left+r.width*.5,y:r.top+r.height*.47,angle:0,size:72};
        }
        origin=face;
      }
      const x=pointer?pointer.x-origin.x:peek.dir*origin.size;
      const y=pointer?pointer.y-origin.y:0;
      const span=Math.hypot(x,y,Math.max(65,origin.size*.85));
      // Undo the lean so the pupils keep tracking in screen coordinates on either edge.
      const c=Math.cos(origin.angle),s=Math.sin(origin.angle);
      aimX=(x*c+y*s)/span;aimY=(x*s-y*c)/span;
    }
    return {aimX,aimY,edge:!!target};
  }
  function dismiss(e){
    if(!peek||e.button!==0)return;
    e.stopImmediatePropagation();
    e.preventDefault();
    blockClick=performance.now()+600;
    returnHome();
  }
  fab.addEventListener('pointerdown',e=>{
    if(peek&&!peek.pinned)dismiss(e);else blockClick=0;
  },true);
  fab.addEventListener('click',e=>{
    if(peek?.pinned)return;
    if(!e.detail){reset();return}
    if(peek||performance.now()<blockClick){e.stopImmediatePropagation();e.preventDefault();returnHome()}
  },true);
  fab.addEventListener('focus',()=>{if(!peek?.pinned)reset()});
  window.addEventListener('pointermove',point,{passive:true});
  window.addEventListener('pointerdown',e=>{input();if(e.pointerType==='touch')clearPointer()},{passive:true,capture:true});
  window.addEventListener('keydown',input,true);
  window.addEventListener('scroll',input,{passive:true});
  window.addEventListener('resize',()=>{face=null;input()});
  document.documentElement.addEventListener('pointerleave',clearPointer);
  window.addEventListener('blur',clearPointer);
  return {
    update,reset,returnHome,clearPointer,pin,pose:()=>peek?.pose,pinned:()=>!!peek?.pinned,
    quick:t=>!!(peek&&(peek.progress<1||peek.back))||t-lastLook<500,
    away:()=>!!peek
  };
}
