'use strict';
/* ===== Menambah / mengubah layer ===== */

/* video baru selalu disisipkan di belakang border pertama */
function insertIdx(){const i=L.findIndex(q=>q.t==='i'||q.t==='b');return i<0?L.length:i}

function addI(f,extra){
  return new Promise(res=>{
    const im=new Image(),u=URL.createObjectURL(f);
    im.onload=()=>{const w=W,h=W*im.naturalHeight/im.naturalWidth;
      L.push({t:'i',el:im,name:f.name||'Border gambar',x:0,y:(H-h)/2,w,h,lock:true,...extra});sel=L.length-1;ui();res()};
    im.onerror=()=>{toast('Gambar tidak bisa dibuka');res()};
    im.src=u;
  });
}

function addV(f){
  const v=document.createElement('video');
  v.src=URL.createObjectURL(f);v.playsInline=true;v.preload='auto';
  try{ac=ac||new AudioContext();dest=dest||ac.createMediaStreamDestination();
    const s=ac.createMediaElementSource(v);s.connect(dest);s.connect(ac.destination)}catch(e){}
  v.onerror=()=>toast('Video tidak bisa dibaca: '+f.name+' (format/codec tidak didukung browser)');
  v.onloadedmetadata=()=>{
    const w=W,h=W*v.videoHeight/v.videoWidth,
          st=$('auto').checked?Math.max(0,...vids().map(l=>l.start+l.dur)):0;
    const l={t:'v',el:v,name:f.name,x:0,y:(H-h)/2,w,h,start:st,dur:v.duration,full:v.duration,in:0,lock:false};
    const i=insertIdx();L.splice(i,0,l);sel=i;v.currentTime=.01;ui()};
}

function addB(f,extra){
  return new Promise(res=>{
    const v=document.createElement('video');
    v.src=URL.createObjectURL(f);v.loop=true;v.muted=true;v.playsInline=true;v.preload='auto';
    v.onerror=()=>{toast('Border video tidak bisa dibaca: '+f.name);res()};
    v.onloadedmetadata=()=>{const w=W,h=W*v.videoHeight/v.videoWidth;
      L.push({t:'b',el:v,name:f.name,x:0,y:(H-h)/2,w,h,dur:v.duration,bm:'source-over',lock:true,...extra});
      sel=L.length-1;v.currentTime=.01;ui();res()};
  });
}

/* ===== Teks ===== */
function fnt(l){return (l.bold?'bold ':'')+l.size+'px "'+l.font+'", sans-serif'}
function mt(l){cx.font=fnt(l);const ls=l.text.split('\n');
  l.w=Math.max(20,...ls.map(s=>cx.measureText(s).width));l.h=ls.length*l.size*1.2}
function drawT(l){
  mt(l);if(l.mid!=null)l.x=l.mid-l.w/2;
  cx.save();cx.font=fnt(l);cx.textBaseline='top';cx.lineJoin='round';
  l.text.split('\n').forEach((s,i)=>{const y=l.y+i*l.size*1.2;
    if(l.ow>0){cx.lineWidth=l.ow;cx.strokeStyle=l.oc;cx.strokeText(s,l.x,y)}
    cx.fillStyle=l.color;cx.fillText(s,l.x,y)});
  cx.restore();
}
const TBASE={t:'t',font:'Bridge',color:'#ffffff',ow:0,oc:'#000000',lock:false,w:0,h:0,bold:false};

/* k='j' judul di kotak atas border; k='k' keterangan di bawah LIVE REPORT */
function addPT(k){
  const l=k==='j'?{...TBASE,k:'j',text:'Judul',size:130,x:0,y:0,mid:552}
                 :{...TBASE,k:'k',text:'penutup',font:'Open Sans',size:34,x:210,y:530,bold:true};
  mt(l);if(k==='j'){l.x=l.mid-l.w/2;l.y=205-l.h/2}
  L.push(l);sel=L.length-1;ui();
}
function addT(){
  const l={...TBASE,text:'Teks baru',size:120,x:120,y:200};
  L.push(l);sel=L.length-1;ui();
}

/* ===== Paket KPUM ===== */
const hasK=k=>L.some(l=>l.k===k);
async function kpumBorder(){
  if(hasK('border')){toast('Border KPUM sudah ada');return false}
  await addB(presetFile(),{k:'border'});return true;
}
/* versi gambar: ambil satu frame border (alpha tetap) lewat video tertanam */
async function kpumImage(){
  if(hasK('borderimg')){toast('Border gambar KPUM sudah ada');return false}
  const v=document.createElement('video');v.muted=true;v.src=URL.createObjectURL(presetFile());
  await new Promise((ok,no)=>{v.onloadeddata=ok;v.onerror=no;v.load()});
  v.currentTime=.3;await new Promise(ok=>v.onseeked=ok);
  const c=document.createElement('canvas');c.width=v.videoWidth;c.height=v.videoHeight;
  c.getContext('2d').drawImage(v,0,0);
  const blob=await new Promise(ok=>c.toBlob(ok,'image/png'));
  await addI(new File([blob],'Border KPUM FT ULM.png',{type:'image/png'}),{k:'borderimg'});
  return true;
}
async function kpumAll(){
  try{
    await document.fonts.load('100px Bridge');await document.fonts.load('bold 34px "Open Sans"');
    await kpumBorder();
    if(!hasK('j'))addPT('j');
    if(!hasK('k'))addPT('k');
    sel=L.findIndex(l=>l.k==='j');ui();
    toast('Paket KPUM siap. Tambah videomu di bawah.');
  }catch(e){toast('Gagal memuat border KPUM')}
}

/* ===== Operasi layer terpilih ===== */
function mv(d){const j=sel+d;if(sel==null||j<0||j>=L.length)return;[L[sel],L[j]]=[L[j],L[sel]];sel=j;ui()}
function del(){
  if(sel==null)return;const l=S();
  if(l.t==='v'||l.t==='b'){l.el.pause();URL.revokeObjectURL(l.el.src)}
  L.splice(sel,1);sel=L.length?L.length-1:null;ui();
}
function fitW(){
  const l=S();if(!l)return;
  if(l.t==='t'){l.x=(W-l.w)/2;if(l.mid!=null)l.mid=W/2;return}
  const r=l.h/l.w;l.w=W;l.h=W*r;l.x=0;l.y=(H-l.h)/2;
}
function fitH(){
  const l=S();if(!l)return;
  if(l.t==='t'){l.y=(H-l.h)/2;return}
  if(l.t==='i'||l.t==='b'){Object.assign(l,{x:0,y:0,w:W,h:H});return}
  const r=l.w/l.h;l.h=H;l.w=H*r;l.x=(W-l.w)/2;l.y=0;
}
/* potong video: tin/tout dalam detik sumber. Video sesudahnya ikut bergeser bila urutan otomatis aktif */
function trim(l,tin,tout){
  tin=Math.min(Math.max(0,isNaN(tin)?l.in:tin),l.full-.1);
  tout=Math.min(l.full,Math.max(tin+.1,isNaN(tout)?l.in+l.dur:tout));
  const old=l.start+l.dur,nd=tout-tin,delta=nd-l.dur;
  if($('auto').checked&&delta)vids().forEach(q=>{if(q!==l&&q.start>=old-.05)q.start=Math.max(0,q.start+delta)});
  l.in=tin;l.dur=nd;
}
function ctr(){
  const l=S();if(!l)return;
  l.x=(W-l.w)/2;l.y=(H-l.h)/2;if(l.mid!=null)l.mid=W/2;
}
