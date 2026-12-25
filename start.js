'use strict';
/* Kayo 3D Studio v1.3.4 – Startbildschirm: Weiter / Neu / Öffnen / Generator / Hintergrund */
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

  /* Panel immer bedienbar (v1.3.4): Schalter oben + Schließen im Panel. */
  function setupPanel(){
    const btn=document.querySelector('#panelBtn');
    const close=document.querySelector('#panelCloseBtn');
    const phoneMq=window.matchMedia('(max-width:600px), (max-height:500px) and (max-width:900px)');
    const sync=()=>{const hidden=document.body.classList.contains('panel-hidden');
      if(btn){btn.setAttribute('aria-expanded',hidden?'false':'true');
        btn.textContent=hidden?'☰ Panel öffnen':'☰ Panel schließen';}};
    const setHidden=(hidden,save)=>{
      document.body.classList.toggle('panel-hidden',!!hidden);sync();
      if(save&&phoneMq.matches){try{localStorage.setItem('kayo3d-panel-phone',hidden?'closed':'open');}catch(_){}}
      window.dispatchEvent(new Event('resize'));};
    try{
      const saved=localStorage.getItem('kayo3d-panel-phone');
      if(phoneMq.matches&&saved==='closed')document.body.classList.add('panel-hidden');
      else if(phoneMq.matches&&saved===null)document.body.classList.add('panel-hidden');
    }catch(_){if(phoneMq.matches)document.body.classList.add('panel-hidden');}
    if(btn)btn.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();
      setHidden(!document.body.classList.contains('panel-hidden'),true);});
    if(close)close.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();setHidden(true,true);});
    if(phoneMq.addEventListener)phoneMq.addEventListener('change',()=>{
      try{if(phoneMq.matches&&localStorage.getItem('kayo3d-panel-phone')===null)setHidden(true,false);}catch(_){}});
    sync();
    root.KayoPanel={setHidden,sync,isHidden:()=>document.body.classList.contains('panel-hidden')};
  }

  const api={summarizeLast,setupPanel};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  root.KayoStart=api;
  if(typeof document==='undefined')return;
  const init=()=>{
    setupPanel();
    const openPanelTo=(id)=>{if(root.KayoPanel)root.KayoPanel.setHidden(false,true);
      const h=id&&document.getElementById(id);if(h){h.classList.remove('closed');
        let n=h.nextElementSibling;while(n&&n.tagName!=='H2'){n.style.display='';n=n.nextElementSibling;}
        setTimeout(()=>h.scrollIntoView({behavior:'smooth',block:'start'}),60);}};
    const q=(id,fn)=>{const b=document.querySelector(id);if(b)b.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();fn();});};
    q('#quickPanel',()=>{if(root.KayoPanel)root.KayoPanel.setHidden(!root.KayoPanel.isHidden(),true);});
    q('#quickBackground',()=>openPanelTo('bgSection'));
    q('#quickOpen',()=>{const f=document.querySelector('#openFile');if(f)f.click();});
    q('#quickStart',()=>{const o=document.querySelector('#startScreen');if(o)o.hidden=false;});
    const overlay=document.querySelector('#startScreen');if(!overlay)return;
    const params=new URLSearchParams(location.search);
    if(params.get('embed')==='1'||params.get('start')==='0'){overlay.hidden=true;return;}
    const info=summarizeLast(localStorage.getItem('kayo3d-project'),localStorage.getItem('kayo3d-project-meta'));
    const last=document.querySelector('#startLastInfo');if(last)last.textContent=info.label;
    const cont=document.querySelector('#startContinue');if(cont)cont.disabled=!info.available;
    const studio=()=>root.KayoStudio||{};
    const bind=(id,fn)=>{const b=document.querySelector(id);if(b)b.addEventListener('click',()=>{overlay.hidden=true;fn(studio());if(root.KayoPanel)root.KayoPanel.sync();});};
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
  };
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})(typeof window!=='undefined'?window:globalThis);
