'use strict';
/* ===== Ekspor (rekam kanvas + audio) ===== */
let mr,ch,resURL,wake;
const MIMES=['video/mp4;codecs=avc1,mp4a.40.2','video/mp4;codecs=avc1,opus','video/mp4;codecs=avc1','video/mp4',
  'video/webm;codecs=vp9,opus','video/webm;codecs=vp8,opus','video/webm'];

async function keepAwake(on){
  try{if(on){wake=await navigator.wakeLock.request('screen')}else if(wake){await wake.release();wake=null}}catch(e){}
}

function record(){
  if(rec){stopRec();return}
  if(!vids().length){toast('Tambah minimal satu video dulu');return}
  if(typeof MediaRecorder==='undefined'){toast('Browser ini belum mendukung perekaman');return}
  if(ac&&ac.state==='suspended')ac.resume();
  const mime=MIMES.find(m=>MediaRecorder.isTypeSupported(m)),isMp4=!!mime&&mime.startsWith('video/mp4');
  const st=cv.captureStream(30);
  if(dest)dest.stream.getAudioTracks().forEach(t=>st.addTrack(t));
  mr=new MediaRecorder(st,{mimeType:mime,videoBitsPerSecond:10e6});ch=[];
  mr.ondataavailable=e=>e.data.size&&ch.push(e.data);
  mr.onstop=()=>{
    rec=false;keepAwake(false);
    $('br').textContent='● Ekspor MP4';$('prog').hidden=true;$('st').textContent='Selesai';
    const ext=isMp4?'mp4':'webm';
    if(resURL)URL.revokeObjectURL(resURL);
    resURL=URL.createObjectURL(new Blob(ch,{type:isMp4?'video/mp4':'video/webm'}));
    $('res').innerHTML='<video controls playsinline src="'+resURL+'"></video>'
      +'<div class="row"><a class="btn p" href="'+resURL+'" download="hasil-border.'+ext+'">Unduh '+ext.toUpperCase()+'</a></div>'
      +'<p class="mu">'+(isMp4?'MP4 1080×1920, siap untuk Instastory.':'Browser ini hanya bisa WebM, bukan MP4. Pakai Chrome/Edge versi terbaru untuk MP4.')
      +' Jika unduh tidak jalan, tekan lama video lalu simpan.</p>';
  };
  rec=true;keepAwake(true);
  $('res').innerHTML='';$('br').textContent='■ Hentikan';$('prog').hidden=false;$('prog').value=0;
  $('st').textContent='Merekam… biarkan layar menyala sampai selesai';
  T=0;playing=true;setPlayLabel();mr.start(500);
}
function stopRec(){
  playing=false;setPlayLabel();pauseAll();
  if(mr&&mr.state!=='inactive')mr.stop();
}
$('br').onclick=record;
