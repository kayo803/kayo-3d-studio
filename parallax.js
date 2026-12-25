'use strict';
/* Kayo 3D Studio v1.3.7 – 3D-Hintergrund Test (Parallax mit 3 Bildern).
   Bilder bleiben nur lokal im Browser (IndexedDB), nichts wird hochgeladen. */
(function(root){
  const FACTORS=[24,56,104]; // Hinten langsam, Mitte mittel, Vorne deutlich schnell
  const BASE_SCALE=[1.22,1.38,1.58]; // größer, damit keine Ränder sichtbar werden
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  function calcOffsets(yaw,pitch,strength,pan,zoom){
    const s=clamp(Number(strength)||0,0,2);
    const x=-Math.sin(Number(yaw)||0), y=((Number(pitch)||0)-0.35);
    const px=clamp(Number(pan&&pan.x)||0,-1,1), py=clamp(Number(pan&&pan.y)||0,-1,1);
    const z=clamp(Number(zoom)||0,-2,1); // -2 = ganzes Bild, 0 = normal, 1 = nah
    const damp=z<0?Math.max(0.12,1+z*0.44):1; // rausgezoomt: weniger Versatz, Bild bleibt drin
    return FACTORS.map((f,i)=>{
      const factor=z>=0?1+z*(0.08+i*0.05):1+z*0.30; // -2 -> 0.40
      return {x:clamp((x*f+px*f*1.7)*s*damp,-f*1.6,f*1.6),
        y:clamp((y*f*0.8+py*f*1.15)*s*damp,-f*1.1,f*1.1),
        scale:BASE_SCALE[i]*factor};
    });
  }
  function gestureState(state,dx,dy,zoomDelta){
    const st=state||{pan:{x:0,y:0},zoom:0};
    st.pan.x=clamp(st.pan.x+(Number(dx)||0)/130,-1,1);
    st.pan.y=clamp(st.pan.y+(Number(dy)||0)/170,-1,1);
    st.zoom=clamp(st.zoom+(Number(zoomDelta)||0),-2,1);
    return st;
  }
  const api={calcOffsets,gestureState,FACTORS,BASE_SCALE};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  root.KayoParallax=api;
  if(typeof document==='undefined')return;

  const $=s=>document.querySelector(s);
  const keys=['back','mid','front'];
  const labels={back:'Hinten',mid:'Mitte',front:'Vorne'};
  let enabled=true,strength=1;
  try{enabled=localStorage.getItem('kayo3d-bg-on')!=='0';
      const v=parseFloat(localStorage.getItem('kayo3d-bg-strength2'));
      if(isFinite(v))strength=Math.max(0,Math.min(2,v));}catch(_){}
  const cur=FACTORS.map((f,i)=>({x:0,y:0,scale:BASE_SCALE[i]}));
  const gesture={pan:{x:0,y:0},zoom:0};
  let lastYaw=0.6,lastPitch=0.35,raf=0;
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
    document.body.classList.toggle('bg-fit',gesture.zoom<=-1.4);
    const zo=$('#bgZoomOut');if(zo)zo.textContent=zoomPercent()+' %';
  }
  function zoomPercent(){const z=gesture.zoom;return Math.round((z>=0?1+z*0.12:1+z*0.30)*100);}
  function render(){
    raf=0;if(!enabled)return;
    const target=calcOffsets(lastYaw,lastPitch,strength,gesture.pan,gesture.zoom);
    let moving=false;
    keys.forEach((key,i)=>{
      cur[i].x+=(target[i].x-cur[i].x)*0.38;
      cur[i].y+=(target[i].y-cur[i].y)*0.38;
      cur[i].scale+=(target[i].scale-cur[i].scale)*0.38;
      if(Math.abs(target[i].x-cur[i].x)>0.05||Math.abs(target[i].y-cur[i].y)>0.05||
         Math.abs(target[i].scale-cur[i].scale)>0.001)moving=true;
      const el=$('#bgLayer-'+key);
      if(el)el.style.transform='translate3d('+cur[i].x.toFixed(2)+'px,'+cur[i].y.toFixed(2)+'px,0) scale('+cur[i].scale.toFixed(4)+')';
    });
    if(moving&&root.requestAnimationFrame)raf=root.requestAnimationFrame(render);
  }
  function kick(){if(enabled&&!raf&&root.requestAnimationFrame)raf=root.requestAnimationFrame(render);else render();}
  api.update=function(yaw,pitch){lastYaw=Number(yaw)||0;lastPitch=Number(pitch)||0;kick();};
  api.gesture=function(dx,dy,zoomDelta){gestureState(gesture,dx,dy,zoomDelta);syncUi();kick();return gesture;};
  api.zoomBy=function(d){gestureState(gesture,0,0,Number(d)||0);syncUi();kick();
    note(gesture.zoom<=-1.4?'Ganzes Bild sichtbar.':('Hintergrund-Zoom '+zoomPercent()+' %.'));return gesture.zoom;};
  api.fit=function(){gesture.zoom=-2;gesture.pan.x=0;gesture.pan.y=0;syncUi();kick();
    note('Ganzes Bild sichtbar.');return gesture.zoom;};
  api.zoomReset=function(){gesture.zoom=0;syncUi();kick();return gesture.zoom;};
  api.state=function(){return {pan:{x:gesture.pan.x,y:gesture.pan.y},zoom:gesture.zoom,cur:cur.map(o=>({x:o.x,y:o.y,scale:o.scale}))};};

  document.addEventListener('DOMContentLoaded',()=>{
    syncUi();
    keys.forEach(key=>{
      const input=$('#bgFile-'+key),rm=$('#bgRemove-'+key);
      if(input)input.addEventListener('change',async()=>{
        const f=input.files&&input.files[0];input.value='';if(!f)return;
        if(!/^image\/(png|jpeg|webp)$/.test(f.type)){note('Bitte PNG, JPG oder WebP wählen.');return;}
        applyLayer(key,f,f.name);
        try{await idbSet(key,{blob:f,name:f.name});
          note(labels[key]+' gespeichert (nur auf diesem Gerät). Ziehen oder 2 Finger: Ebenen bewegen sich unterschiedlich.');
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
      note(enabled?'3D-Hintergrund an. Ziehen oder 2 Finger bewegen die Ebenen.':'3D-Hintergrund aus.');if(enabled)kick();});
    document.querySelectorAll('[data-bgzoom]').forEach(btn=>{
      let lastZoomTap=0; // pro Button: Touch+Click nicht doppelt, andere Buttons sofort
      const go=e=>{const now=Date.now();if(now-lastZoomTap<350)return;lastZoomTap=now;
        if(e){e.preventDefault();e.stopPropagation();}
        const k=btn.getAttribute('data-bgzoom');
        if(k==='out')api.zoomBy(-0.4);else if(k==='in')api.zoomBy(0.4);
        else if(k==='fit')api.fit();else if(k==='reset')api.zoomReset();};
      btn.addEventListener('touchend',go,{passive:false});
      btn.addEventListener('click',go);
    });
    const r=$('#bgStrength');
    if(r)r.addEventListener('input',()=>{strength=(parseFloat(r.value)||0)/100;syncUi();
      try{localStorage.setItem('kayo3d-bg-strength2',String(strength));}catch(_){}kick();});
  });
})(typeof window!=='undefined'?window:globalThis);
