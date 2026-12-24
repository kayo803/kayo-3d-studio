'use strict';
/* Kayo 3D Studio v1.3.1 – Startbildschirm: Weiter / Neu / Öffnen / Generator / Hintergrund */
(function(root){
  function summarizeLast(savedText,metaText){
    try{
      const p=JSON.parse(savedText||'null');
      const objs=p&&Array.isArray(p.objects)?p.objects:[];
      if(!objs.length)return{available:false,label:'Noch kein letztes Projekt gespeichert.'};
      let meta={};try{meta=JSON.parse(metaText||'{}')||{};}catch(_){}
      const names=objs.slice(0,3).map(o=>o&&o.name).filter(Boolean).join(', ');
      let when='';
      const t=meta.savedAt||p.savedAt;
      if(t){const d=new Date(t);if(!isNaN(d))when=' · '+d.toLocaleString('de-DE',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'});}
      return{available:true,label:(names||objs.length+' Objekt(e)')+when};
    }catch(_){return{available:false,label:'Letztes Projekt nicht lesbar.'};}
  }
  const api={summarizeLast};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  root.KayoStart=api;
  if(typeof document==='undefined')return;
  document.addEventListener('DOMContentLoaded',()=>{
    const overlay=document.querySelector('#startScreen');if(!overlay)return;
    const params=new URLSearchParams(location.search);
    if(params.get('embed')==='1'||params.get('start')==='0'){overlay.hidden=true;return;}
    const info=summarizeLast(localStorage.getItem('kayo3d-project'),localStorage.getItem('kayo3d-project-meta'));
    const last=document.querySelector('#startLastInfo');if(last)last.textContent=info.label;
    const cont=document.querySelector('#startContinue');if(cont)cont.disabled=!info.available;
    const studio=()=>root.KayoStudio||{};
    const bind=(id,fn)=>{const b=document.querySelector(id);if(b)b.addEventListener('click',()=>{overlay.hidden=true;fn(studio());});};
    bind('#startContinue',s=>s.continueLast&&s.continueLast());
    bind('#startNew',s=>s.newScene&&s.newScene());
    bind('#startOpen',s=>s.openFile&&s.openFile());
    bind('#startGenerator',s=>s.showGenerator&&s.showGenerator());
    bind('#startBackground',s=>s.showBackground&&s.showBackground());
    const home=document.querySelector('#startBtn');
    if(home)home.addEventListener('click',()=>{
      const i2=summarizeLast(localStorage.getItem('kayo3d-project'),localStorage.getItem('kayo3d-project-meta'));
      if(last)last.textContent=i2.label;if(cont)cont.disabled=!i2.available;
      overlay.hidden=false;});
  });
})(typeof window!=='undefined'?window:globalThis);
