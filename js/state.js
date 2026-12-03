'use strict';
/* ===== Status bersama ===== */
const W=1080,H=1920,$=id=>document.getElementById(id);
const cv=$('cv'),cx=cv.getContext('2d');
const L=[];                        // semua layer, indeks terakhir = paling depan
let sel=null,T=0,playing=false,rec=false,drag=null,last=0,ac=null,dest=null;
const FONTS=['Bridge','Open Sans','Arial','Georgia','Impact','Verdana','Courier New'];

const S=()=>L[sel];
const vids=()=>L.filter(l=>l.t==='v');
const total=()=>Math.max(.1,...vids().map(l=>l.start+l.dur));
const act=l=>T>=l.start&&T<l.start+l.dur;

/* waktu: 75 -> "1:15", dan "1:15" / "75" / "1.5" -> detik */
const fmtT=s=>{s=Math.max(0,s);const m=Math.floor(s/60),r=s-m*60;return m+':'+(r<10?'0':'')+r.toFixed(1)};
const parseT=s=>{s=String(s).trim().replace(',','.');if(s.includes(':')){const p=s.split(':');return (+p[0]||0)*60+(+p[1]||0)}return +s};

let toastT;
function toast(msg){const t=$('toast');t.textContent=msg;t.classList.add('on');clearTimeout(toastT);toastT=setTimeout(()=>t.classList.remove('on'),2600)}

/* border KPUM bawaan -> File (dari data tertanam) */
function presetFile(){
  const bin=atob(KPUM_B64),u=new Uint8Array(bin.length);
  for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);
  return new File([u],'Border KPUM FT ULM.webm',{type:'video/webm'});
}
