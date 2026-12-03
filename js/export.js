'use strict';
/* ===== Ekspor =====
   Utama : render OFFLINE frame demi frame (WebCodecs H.264 + AAC -> MP4). Hasil tidak ikut lag,
           walau HP lambat, karena setiap frame ditunggu sampai selesai digambar.
   Cadangan: rekam kanvas real-time (MediaRecorder) bila browser tidak mendukung WebCodecs. */
let mr,ch,resURL,wake,cancel=false;
const FPS=30,SR=48000;
const MIMES=['video/mp4;codecs=avc1,mp4a.40.2','video/mp4;codecs=avc1,opus','video/mp4;codecs=avc1','video/mp4',
  'video/webm;codecs=vp9,opus','video/webm;codecs=vp8,opus','video/webm'];
const sleep=ms=>new Promise(r=>setTimeout(r,ms));

async function keepAwake(on){
  try{if(on){wake=await navigator.wakeLock.request('screen')}else if(wake){await wake.release();wake=null}}catch(e){}
}
function setBtn(busy){
  $('br').textContent=busy?'■ Batalkan':'● Ekspor MP4';
  $('prog').hidden=!busy;if(busy)$('prog').value=0;
}
function showResult(blob,isMp4){
  const ext=isMp4?'mp4':'webm';
  if(resURL)URL.revokeObjectURL(resURL);
  resURL=URL.createObjectURL(blob);
  $('res').innerHTML='<video controls playsinline src="'+resURL+'"></video>'
    +'<div class="row"><a class="btn p" href="'+resURL+'" download="hasil-border.'+ext+'">Unduh '+ext.toUpperCase()+'</a></div>'
    +'<p class="mu">'+(isMp4?'MP4 1080×1920, siap untuk Instastory.':'Browser ini hanya bisa WebM, bukan MP4. Pakai Chrome/Edge/Safari terbaru untuk MP4.')
    +' Jika unduh tidak jalan, tekan lama video lalu simpan.</p>';
}

/* geser video ke waktu t dan tunggu frame-nya siap */
function seekTo(v,t){
  return new Promise(res=>{
    const max=(isFinite(v.duration)?v.duration:t+1)-.001;
    t=Math.min(Math.max(t,0),Math.max(0,max));
    if(Math.abs(v.currentTime-t)<.001&&v.readyState>=2){res();return}
    let fin=false;
    const done=()=>{if(fin)return;fin=true;v.removeEventListener('seeked',done);clearTimeout(tm);res()};
    const tm=setTimeout(done,4000);
    v.addEventListener('seeked',done);
    v.currentTime=t;
  });
}


/* Border video (VP9 alpha) sangat mahal di-seek. Jadi tiap frame border cukup di-seek SEKALI,
   disimpan sebagai PNG kecil, lalu putaran berikutnya hanya men-decode PNG itu. */
let bcv=null;
async function prepBorder(l,t){
  const n=Math.max(1,Math.round(l.dur*FPS)),k=Math.round((t%l.dur)*FPS)%n;
  l.bc=l.bc||[];
  if(l.bc[k]){try{l.over=await createImageBitmap(l.bc[k]);return}catch(e){l.bc[k]=null}}
  await seekTo(l.el,k/FPS);
  try{
    bcv=bcv||document.createElement('canvas');
    if(bcv.width!==l.el.videoWidth||bcv.height!==l.el.videoHeight){bcv.width=l.el.videoWidth;bcv.height=l.el.videoHeight}
    const c2=bcv.getContext('2d');c2.clearRect(0,0,bcv.width,bcv.height);c2.drawImage(l.el,0,0);
    const b=await new Promise(ok=>bcv.toBlob(ok,'image/png'));
    if(b)l.bc[k]=b;
  }catch(err){/* gagal menyimpan cache: pakai video langsung frame ini */}
}

/* campur audio semua video (sesuai waktu mulai) jadi satu buffer */
async function mixAudio(tot){
  const Off=window.OfflineAudioContext||window.webkitOfflineAudioContext;
  if(!Off)return null;
  const oc=new Off(2,Math.ceil(tot*SR),SR);let n=0;
  for(const l of vids()){
    try{
      const ab=await (await fetch(l.el.src)).arrayBuffer();
      const b=await new Promise((ok,no)=>oc.decodeAudioData(ab,ok,no));
      const s=oc.createBufferSource();s.buffer=b;s.connect(oc.destination);s.start(l.start);n++;
    }catch(e){/* video tanpa suara / gagal didekode: lewati */}
  }
  return n?await oc.startRendering():null;
}
async function encodeAudio(buf,aenc){
  const c0=buf.getChannelData(0),c1=buf.numberOfChannels>1?buf.getChannelData(1):c0,N=buf.length,STEP=4096;
  for(let i=0;i<N&&!cancel;i+=STEP){
    const n=Math.min(STEP,N-i),d=new Float32Array(n*2);
    d.set(c0.subarray(i,i+n),0);d.set(c1.subarray(i,i+n),n);
    const ad=new AudioData({format:'f32-planar',sampleRate:SR,numberOfFrames:n,numberOfChannels:2,timestamp:Math.round(i/SR*1e6),data:d});
    aenc.encode(ad);ad.close();
    while(aenc.encodeQueueSize>16)await sleep(2);
  }
  await aenc.flush();
}

/* return: 'done' | 'cancel' | 'unsupported' */
async function renderOffline(){
  const M=window.Mp4Muxer;
  if(!M||!window.VideoEncoder||!window.VideoFrame)return 'unsupported';
  let vcfg=null;
  for(const c of ['avc1.640032','avc1.4d0032','avc1.42003e','avc1.420034']){
    const t={codec:c,width:W,height:H,bitrate:8e6,framerate:FPS};
    try{const r=await VideoEncoder.isConfigSupported(t);if(r&&r.supported){vcfg=t;break}}catch(e){}
  }
  if(!vcfg)return 'unsupported';

  const tot=total(),N=Math.ceil(tot*FPS);
  $('st').textContent='Menyiapkan audio…';
  let abuf=null,acfg={codec:'mp4a.40.2',sampleRate:SR,numberOfChannels:2,bitrate:128000};
  if(window.AudioEncoder&&window.AudioData){
    try{const r=await AudioEncoder.isConfigSupported(acfg);if(r&&r.supported)abuf=await mixAudio(tot)}catch(e){abuf=null}
  }

  const target=new M.ArrayBufferTarget();
  const muxer=new M.Muxer({target,video:{codec:'avc',width:W,height:H},
    ...(abuf?{audio:{codec:'aac',numberOfChannels:2,sampleRate:SR}}:{}),fastStart:'in-memory'});
  let err=null;
  const venc=new VideoEncoder({output:(c,m)=>muxer.addVideoChunk(c,m),error:e=>{err=e}});
  venc.configure(vcfg);

  off=true;playing=false;pauseAll();setPlayLabel();
  try{
    for(let i=0;i<N&&!cancel;i++){
      const t=i/FPS;T=t;
      for(const l of L){
        if(l.t==='v'&&act(l))await seekTo(l.el,t-l.start);
        else if(l.t==='b')await prepBorder(l,t);
      }
      drawScene(false);
      L.forEach(l=>{if(l.over){l.over.close();l.over=null}});
      const vf=new VideoFrame(cv,{timestamp:Math.round(i*1e6/FPS),duration:Math.round(1e6/FPS)});
      venc.encode(vf,{keyFrame:i%(FPS*2)===0});vf.close();
      while(venc.encodeQueueSize>6&&!err)await sleep(4);
      if(err)throw err;
      if(i%4===0){
        $('prog').value=i/N;$('st').textContent='Merender frame '+i+' / '+N+' …';
        $('sk').value=T;$('tm').textContent=T.toFixed(1)+' / '+tot.toFixed(1)+' dtk';
        await sleep(0);
      }
    }
    if(cancel){try{venc.close()}catch(e){}return 'cancel'}
    await venc.flush();if(err)throw err;
    venc.close();
    if(abuf){
      $('st').textContent='Menyandikan audio…';
      const aenc=new AudioEncoder({output:(c,m)=>muxer.addAudioChunk(c,m),error:e=>{err=e}});
      aenc.configure(acfg);await encodeAudio(abuf,aenc);aenc.close();
      if(err)throw err;
    }
    if(cancel)return 'cancel';
    muxer.finalize();
    showResult(new Blob([target.buffer],{type:'video/mp4'}),true);
    return 'done';
  }finally{off=false;T=0;L.forEach(l=>{if(l.over){try{l.over.close()}catch(e){}l.over=null}l.bc=null})}
}

/* cadangan: rekam kanvas real-time */
function recordRealtime(){
  if(typeof MediaRecorder==='undefined'){toast('Browser ini belum mendukung perekaman');return false}
  if(ac&&ac.state==='suspended')ac.resume();
  const mime=MIMES.find(m=>MediaRecorder.isTypeSupported(m)),isMp4=!!mime&&mime.startsWith('video/mp4');
  const st=cv.captureStream(FPS);
  if(dest)dest.stream.getAudioTracks().forEach(t=>st.addTrack(t));
  mr=new MediaRecorder(st,{mimeType:mime,videoBitsPerSecond:6e6});ch=[];
  mr.ondataavailable=e=>e.data.size&&ch.push(e.data);
  mr.onstop=()=>{
    rec=false;keepAwake(false);setBtn(false);$('st').textContent='Selesai';
    showResult(new Blob(ch,{type:isMp4?'video/mp4':'video/webm'}),isMp4);
  };
  rec=true;setBtn(true);
  $('st').textContent='Merekam (mode cadangan, real-time)… biarkan layar menyala sampai selesai';
  T=0;playing=true;setPlayLabel();mr.start(500);
  return true;
}
function stopRec(){
  playing=false;setPlayLabel();pauseAll();
  if(mr&&mr.state!=='inactive')mr.stop();
}

async function record(){
  if(rec){cancel=true;if(!off&&mr&&mr.state==='recording')stopRec();return}
  if(!vids().length){toast('Tambah minimal satu video dulu');return}
  cancel=false;$('res').innerHTML='';
  rec=true;keepAwake(true);setBtn(true);
  let r='unsupported';
  try{r=await renderOffline()}
  catch(e){console.error(e);r='unsupported';toast('Render offline gagal, pakai mode cadangan')}
  if(r==='done'){$('st').textContent='Selesai'}
  else if(r==='cancel'){$('st').textContent='Dibatalkan'}
  if(r==='done'||r==='cancel'){rec=false;keepAwake(false);setBtn(false);return}
  /* tidak didukung / gagal -> cadangan */
  rec=false;
  if(!recordRealtime()){keepAwake(false);setBtn(false)}
}
$('br').onclick=record;
