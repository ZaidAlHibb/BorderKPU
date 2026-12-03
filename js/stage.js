'use strict';
/* ===== Pemutaran, gambar kanvas, sentuhan ===== */
function setPlayLabel(){$('bp').textContent=playing?'⏸ Jeda':'▶ Putar'}
function pauseAll(){L.forEach(l=>{if(l.t==='v'||l.t==='b')l.el.pause()})}

/* border video: biarkan berputar sendiri (loop). Seek border mahal, jadi hanya saat slider digeser. */
function syncB(){
  L.forEach(l=>{if(l.t!=='b')return;const v=l.el,loc=T%l.dur;
    if(playing){if(v.paused){v.currentTime=loc;v.play().catch(()=>{})}}
    else{if(!v.paused)v.pause();if(Math.abs(v.currentTime-loc)>.1)v.currentTime=loc}});
}
function sync(){
  syncB();
  vids().forEach(l=>{const v=l.el,loc=T-l.start;
    if(act(l)){
      if(playing){if(v.paused){v.currentTime=Math.max(0,loc);v.play().catch(()=>{})}
        else if(Math.abs(v.currentTime-loc)>.8)v.currentTime=loc}   /* toleransi longgar: tidak loncat-loncat */
      else{if(!v.paused)v.pause();if(Math.abs(v.currentTime-loc)>.05)v.currentTime=loc}
    }else{
      if(!v.paused)v.pause();
      if(!playing){const c=Math.min(Math.max(loc,0),l.dur-.05);if(Math.abs(v.currentTime-c)>.05)v.currentTime=c}
    }});
}

/* gambar satu frame ke kanvas (dipakai pratinjau dan render offline) */
function drawScene(showSel){
  cx.fillStyle=bgc;cx.fillRect(0,0,W,H);
  L.forEach(l=>{
    if(l.t==='t')drawT(l);
    else if(l.t==='b'){cx.save();cx.globalCompositeOperation=l.bm;try{cx.drawImage(l.over||l.el,l.x,l.y,l.w,l.h)}catch(e){}cx.restore()}
    else if(l.t==='i'||act(l)){try{cx.drawImage(l.el,l.x,l.y,l.w,l.h)}catch(e){}}
  });
  if(showSel&&sel!=null){const l=S();
    cx.save();cx.strokeStyle='#2f6df6';cx.lineWidth=4;cx.setLineDash([14,9]);cx.strokeRect(l.x,l.y,l.w,l.h);
    cx.setLineDash([]);cx.fillStyle='#2f6df6';cx.fillRect(l.x+l.w-28,l.y+l.h-28,56,56);cx.restore()}
}

let lastUi=0;
function frame(ts){
  if(off){last=ts;requestAnimationFrame(frame);return}   /* saat render offline, pratinjau live dimatikan */
  const dt=last?Math.min(.25,(ts-last)/1000):0;last=ts;
  if(playing){T+=dt;
    if(T>=total()){if(rec)stopRec();else{playing=false;T=0;pauseAll();setPlayLabel()}}}
  sync();
  drawScene(true);
  if(ts-lastUi>120){lastUi=ts;                       /* DOM tidak perlu diubah tiap frame */
    if(!drag)$('sk').value=T;
    $('tm').textContent=T.toFixed(1)+' / '+total().toFixed(1)+' dtk'}
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

function upd(){$('sk').max=total()}
function togglePlay(){
  if(!L.length||rec)return;
  if(ac&&ac.state==='suspended')ac.resume();
  if(!playing&&T>=total())T=0;
  playing=!playing;setPlayLabel();if(!playing)pauseAll();
}
$('bp').onclick=togglePlay;
$('sk').oninput=e=>{if(rec)return;T=+e.target.value;if(playing){playing=false;setPlayLabel();pauseAll()}};

/* ===== Sentuhan: geser, tarik pojok, cubit dua jari ===== */
const ptrs=new Map(),dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
function pt(e){const r=cv.getBoundingClientRect();return{x:(e.clientX-r.left)*W/r.width,y:(e.clientY-r.top)*H/r.height}}

cv.onpointerdown=e=>{
  if(rec)return;
  const p=pt(e);ptrs.set(e.pointerId,p);cv.setPointerCapture(e.pointerId);
  if(ptrs.size===2&&sel!=null){const [a,b]=[...ptrs.values()];drag={m:'pinch',d:Math.max(1,dist(a,b)),o:{...S()}};return}
  if(ptrs.size>1)return;
  if(sel!=null){const l=S();
    if(Math.abs(p.x-(l.x+l.w))<60&&Math.abs(p.y-(l.y+l.h))<60){drag={m:'rs',p,o:{...l}};return}}
  for(let i=L.length-1;i>=0;i--){const l=L[i];
    if(l.lock)continue;
    if(p.x>=l.x&&p.x<=l.x+l.w&&p.y>=l.y&&p.y<=l.y+l.h){sel=i;drag={m:'mv',p,o:{...l}};ui();return}}
};
cv.onpointermove=e=>{
  if(!drag||!ptrs.has(e.pointerId))return;
  const p=pt(e);ptrs.set(e.pointerId,p);const l=S();if(!l)return;
  if(drag.m==='pinch'){
    if(ptrs.size<2)return;const [a,b]=[...ptrs.values()],s=dist(a,b)/drag.d,o=drag.o;
    if(l.t==='t')l.size=Math.max(10,o.size*s);
    else{const w=Math.max(60,o.w*s);l.w=w;l.h=o.h*w/o.w;l.x=o.x+o.w/2-l.w/2;l.y=o.y+o.h/2-l.h/2}
    return;
  }
  const dx=p.x-drag.p.x,dy=p.y-drag.p.y;
  if(drag.m==='mv'){l.x=drag.o.x+dx;l.y=drag.o.y+dy;if(l.mid!=null)l.mid=l.x+l.w/2}
  else if(l.t==='t'){l.size=Math.max(10,drag.o.size*(drag.o.w+dx)/drag.o.w)}
  else{const w=Math.max(60,drag.o.w+dx);l.w=w;l.h=w*drag.o.h/drag.o.w}
};
const endPtr=e=>{ptrs.delete(e.pointerId);if(ptrs.size===0||(drag&&drag.m==='pinch'&&ptrs.size<2))drag=null};
cv.onpointerup=endPtr;cv.onpointercancel=endPtr;
