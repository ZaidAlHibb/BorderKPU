'use strict';
/* ===== Antarmuka: tab, daftar layer, kontrol, tombol ===== */

/* tab (HP) */
document.querySelectorAll('.tabbar button').forEach(b=>b.onclick=()=>{
  document.body.dataset.tab=b.dataset.t;
  document.querySelectorAll('.tabbar button').forEach(x=>x.classList.toggle('on',x===b));
});

/* pemilih file */
const pick=(id,fn)=>{$(id).onchange=e=>{[...e.target.files].forEach(f=>fn(f));e.target.value=''}};
pick('pickV',addV);pick('pickI',f=>addI(f));pick('pickB',f=>addB(f));
$('addVid').onclick=()=>$('pickV').click();
$('addImg').onclick=()=>$('pickI').click();
$('addVB').onclick=()=>$('pickB').click();
$('addF').onclick=()=>$('pickF').click();
$('addT').onclick=addT;
$('addJ').onclick=()=>addPT('j');
$('addK').onclick=()=>addPT('k');
$('kpumAll').onclick=kpumAll;
$('kpumB').onclick=async()=>{try{if(await kpumBorder())toast('Border KPUM ditambahkan')}catch(e){toast('Gagal memuat border')}};
$('kpumI').onclick=async()=>{try{if(await kpumImage())toast('Border gambar KPUM ditambahkan')}catch(e){toast('Gagal membuat versi gambar')}};

/* font */
function fillF(){$('tf').innerHTML=FONTS.map(f=>'<option>'+f+'</option>').join('')}fillF();
document.fonts.load('100px Bridge');document.fonts.load('100px "Open Sans"','Aa');
$('pickF').onchange=async e=>{
  for(const f of e.target.files){
    const n=f.name.replace(/\.[^.]+$/,'');
    try{const ff=new FontFace(n,'url('+URL.createObjectURL(f)+')');await ff.load();document.fonts.add(ff);
      if(!FONTS.includes(n))FONTS.push(n);fillF();
      if(sel!=null&&S().t==='t'){S().font=n;ui()}toast('Font dimuat: '+n)}
    catch(err){toast('Font gagal dimuat: '+f.name)}
  }
  e.target.value='';
};

/* kontrol layer terpilih */
const on=(id,ev,fn)=>$(id).addEventListener(ev,e=>{if(sel!=null)fn(S(),e.target)});
on('stn','input',(l,t)=>{l.start=Math.max(0,+t.value||0);ui(false)});
const doTrim=()=>{const l=S();if(!l||l.t!=='v')return;trim(l,parseT($('tin').value),parseT($('tout').value));
  $('tin').value=fmtT(l.in);$('tout').value=fmtT(l.in+l.dur);$('stn').value=l.start.toFixed(1);ui(false);
  if(!playing&&T>total())T=total()};
$('tin').onchange=doTrim;$('tout').onchange=doTrim;
on('lk','change',(l,t)=>l.lock=t.checked);
on('bm','change',(l,t)=>l.bm=t.value);
on('tt','input',(l,t)=>{l.text=t.value;ui(false)});
on('tf','change',(l,t)=>l.font=t.value);
on('ts','input',(l,t)=>l.size=Math.max(10,+t.value||10));
on('tc','input',(l,t)=>l.color=t.value);
on('tow','input',(l,t)=>l.ow=+t.value||0);
on('toc','input',(l,t)=>l.oc=t.value);
on('tb','change',(l,t)=>l.bold=t.checked);
$('mvUp').onclick=()=>mv(1);$('mvDn').onclick=()=>mv(-1);
$('fitW').onclick=fitW;$('fitH').onclick=fitH;$('ctr').onclick=ctr;$('del').onclick=del;

/* gambar ulang daftar layer + panel kontrol. full=false: jangan timpa isi kolom yang sedang diketik */
function ui(full=true){
  $('ls').innerHTML=L.length?'':'<p class="mu empty">Belum ada layer.</p>';
  for(let i=L.length-1;i>=0;i--){
    const l=L[i],d=document.createElement('div');d.className='ly'+(i===sel?' on':'');
    d.innerHTML='<b></b><span class="mu"></span>';
    d.firstChild.textContent=l.t==='t'?'🔤 '+l.text.split('\n')[0]:(l.t==='v'?'🎬 ':l.t==='b'?'🎞 ':'🖼 ')+l.name;
    d.lastChild.textContent=l.t==='v'?fmtT(l.start)+' → '+fmtT(l.start+l.dur):l.t==='t'?'teks':l.t==='b'?'border video':'border';
    d.onclick=()=>{sel=i;ui()};$('ls').appendChild(d);
  }
  $('ctl').hidden=sel==null;$('noSel').hidden=sel!=null;
  if(sel!=null&&full){
    const l=S();
    $('stw').hidden=l.t!=='v';$('trw').hidden=l.t!=='v';$('txw').hidden=l.t!=='t';$('bmw').hidden=l.t!=='b';
    if(l.t==='v'){$('stn').value=l.start.toFixed(1);$('tin').value=fmtT(l.in);$('tout').value=fmtT(l.in+l.dur);
      $('trn').textContent='Durasi asli '+fmtT(l.full)+'. Tulis dengan format menit:detik, misalnya 1:30.'}
    if(l.t==='b')$('bm').value=l.bm;
    if(l.t==='t'){$('tt').value=l.text;$('tf').value=l.font;$('ts').value=Math.round(l.size);$('tc').value=l.color;
      $('tow').value=l.ow;$('toc').value=l.oc;$('tb').checked=!!l.bold}
    $('lk').checked=!!l.lock;
    $('mvUp').disabled=sel===L.length-1;$('mvDn').disabled=sel===0;
  }
  upd();
}
ui();
