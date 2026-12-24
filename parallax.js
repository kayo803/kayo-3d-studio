'use strict';
/* Kayo 3D Studio v1.3.1 – 3D-Hintergrund Test (Parallax mit 3 Bildern).
   Bilder bleiben nur lokal im Browser (IndexedDB), nichts wird hochgeladen. */
(function(root){
  const FACTORS=[7,16,30]; // Hinten bewegt sich wenig, Vorne am stärksten
  function calcOffsets(yaw,pitch,strength){
    const s=Math.max(0,Math.min(1,Number(strength)||0));
    const x=-Math.sin(Number(yaw)||0), y=((Number(pitch)||0)-0.35);
    return FACTORS.map(f=>({x:x*f*s,y:y*f*0.55*s}));
  }
  const api={calcOffsets,FACTORS};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  root.KayoParallax=api;
  if(typeof document==='undefined')return;

  const $=s=>document.querySelector(s);
  const keys=['back','mid','front'];
  const labels={back:'Hinten',mid:'Mitte',front:'Vorne'};
  let enabled=true,strength=0.5;
  try{enabled=localStorage.getItem('kayo3d-bg-on')!=='0';
      const v=parseFloat(localStorage.getItem('kayo3d-bg-strength'));
      if(isFinite(v))strength=Math.max(0,Math.min(1,v));}catch(_){}
  const cur=FACTORS.map(()=>({x:0,y:0}));
  const urls={};

  /* IndexedDB: Bilder lokal speichern, damit sie nach Neustart da sind */
  function idb(){return new Promise((res,rej)=>{
    if(!root.indexedDB)return rej(new Error('kein IndexedDB'));
    const r=indexedDB.open('kayo3d-bg',1);
    r.onupgradeneeded=()=>r.result.createObjectStore('layers');
    r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error);});}
  async function idbSet(k,v){const db=await idb();return new Promise((res,rej)=>{
    const tx=db.transaction('layers','readwrite');tx.objectStore('layers').put(v,k);
    tx.oncomplete=()=>res();tx.onerror=()=>rej(tx.error);});}
  async function idbGet(k){const db=await idb();return new Promise((res,rej)=>{
    const q=db.transaction('layers').objectStore('layers').get(k);
    q.onsuccess=()=>res(q.result||null);q.onerror=()=>rej(q.error);});}
  async function idbDel(k){const db=await idb();return new Promise((res,rej)=>{
    const tx=db.transaction('layers','readwrite');tx.objectStore('layers').delete(k);
    tx.oncomplete=()=>res();tx.onerror=()=>rej(tx.error);});}

  function note(t){const el=$('#bgState');if(el)el.textContent=t;}
  function applyLayer(key,blob,name){
    const layer=$('#bgLayer-'+key),img=$('#bgThumb-'+key),rm=$('#bgRemove-'+key),nm=$('#bgName-'+key);
    if(urls[key])URL.revokeObjectURL(urls[key]);
    if(blob){urls[key]=URL.createObjectURL(blob);
      layer.style.backgroundImage='url("'+urls[key]+'")';layer.classList.add('has-image');
      if(img){img.src=urls[key];img.hidden=false;}
      if(rm)rm.hidden=false;if(nm)nm.textContent=name||labels[key];
    }else{delete urls[key];layer.style.backgroundImage='';layer.classList.remove('has-image');
      if(img){img.removeAttribute('src');img.hidden=true;}
      if(rm)rm.hidden=true;if(nm)nm.textContent='Test-Farbverlauf';}
  }
  function syncUi(){
    document.body.classList.toggle('bg-off',!enabled);
    const t=$('#bgToggle');if(t)t.checked=enabled;
    const r=$('#bgStrength');if(r)r.value=Math.round(strength*100);
    const o=$('#bgStrengthOut');if(o)o.textContent=Math.round(strength*100)+' %';
  }
  api.update=function(yaw,pitch){
    if(!enabled)return;
    const target=calcOffsets(yaw,pitch,strength);
    keys.forEach((key,i)=>{
      cur[i].x+=(target[i].x-cur[i].x)*0.08;
      cur[i].y+=(target[i].y-cur[i].y)*0.08;
      const el=$('#bgLayer-'+key);
      if(el)el.style.transform='translate3d('+cur[i].x.toFixed(2)+'px,'+cur[i].y.toFixed(2)+'px,0)';
    });
  };

  document.addEventListener('DOMContentLoaded',()=>{
    syncUi();
    keys.forEach(key=>{
      const input=$('#bgFile-'+key),rm=$('#bgRemove-'+key);
      if(input)input.addEventListener('change',async()=>{
        const f=input.files&&input.files[0];input.value='';if(!f)return;
        if(!/^image\/(png|jpeg|webp)$/.test(f.type)){note('Bitte PNG, JPG oder WebP wählen.');return;}
        applyLayer(key,f,f.name);
        try{await idbSet(key,{blob:f,name:f.name});
          note(labels[key]+' gespeichert (nur auf diesem Gerät). Modell drehen: Ebenen bewegen sich unterschiedlich.');
        }catch(_){note(labels[key]+' gesetzt, aber lokales Speichern ging nicht – nach Neustart bitte neu auswählen.');}
      });
      if(rm)rm.addEventListener('click',async()=>{
        applyLayer(key,null);try{await idbDel(key);}catch(_){}
        note(labels[key]+' entfernt, Test-Farbverlauf wieder da.');});
      idbGet(key).then(v=>{if(v&&v.blob)applyLayer(key,v.blob,v.name);}).catch(()=>{});
    });
    const t=$('#bgToggle');
    if(t)t.addEventListener('change',()=>{enabled=t.checked;syncUi();
      try{localStorage.setItem('kayo3d-bg-on',enabled?'1':'0');}catch(_){}
      note(enabled?'3D-Hintergrund an. Modell drehen und Ebenen ansehen.':'3D-Hintergrund aus.');});
    const r=$('#bgStrength');
    if(r)r.addEventListener('input',()=>{strength=(parseFloat(r.value)||0)/100;syncUi();
      try{localStorage.setItem('kayo3d-bg-strength',String(strength));}catch(_){}});
  });
})(typeof window!=='undefined'?window:globalThis);
