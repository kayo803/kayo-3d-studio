'use strict';
/* Kayo 3D Studio v1.4.0 – 3D-Hintergrund Test (Parallax mit 3 Bildern).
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
  let enabled=true,strength=1,bird=true;
  const EFFECTS=['clouds','rain','snow','leaves','stars','fog','water','night','birds'];
  let effects={clouds:true};
  try{enabled=localStorage.getItem('kayo3d-bg-on')!=='0';bird=localStorage.getItem('kayo3d-bg-bird')!=='0';try{const fx=JSON.parse(localStorage.getItem('kayo3d-bg-effects')||'null');if(fx&&typeof fx==='object')effects=fx;}catch(_){}
      const v=parseFloat(localStorage.getItem('kayo3d-bg-strength2'));
      if(isFinite(v))strength=Math.max(0,Math.min(2,v));}catch(_){}
  let savedAuto=false;
  try{const cfg=JSON.parse(localStorage.getItem('kayo3d-bg-settings')||'null');
    if(cfg&&typeof cfg==='object'){if(typeof cfg.enabled==='boolean')enabled=cfg.enabled;if(typeof cfg.bird==='boolean')bird=cfg.bird;
      if(cfg.effects&&typeof cfg.effects==='object')effects=cfg.effects;
      if(isFinite(cfg.strength))strength=Math.max(0,Math.min(2,cfg.strength));savedAuto=!!cfg.auto;
      var savedGesture=cfg.gesture||null;var savedPhase=Number(cfg.autoPhase)||0;}}catch(_){}
  const cur=FACTORS.map((f,i)=>({x:0,y:0,scale:BASE_SCALE[i]}));
  const gesture={pan:{x:clamp(Number(savedGesture&&savedGesture.pan&&savedGesture.pan.x)||0,-1,1),y:clamp(Number(savedGesture&&savedGesture.pan&&savedGesture.pan.y)||0,-1,1)},zoom:clamp(Number(savedGesture&&savedGesture.zoom)||0,-2,1)};
  let lastYaw=0.6,lastPitch=0.35,raf=0,auto=false,autoRaf=0,autoPhase=(typeof savedPhase!=='undefined'?savedPhase:0),autoLast=0;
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
  let saveTimer=0;
  function saveSettings(now){const write=()=>{saveTimer=0;try{localStorage.setItem('kayo3d-bg-settings',JSON.stringify({enabled,bird,effects,strength,auto,autoPhase,gesture:{pan:{x:gesture.pan.x,y:gesture.pan.y},zoom:gesture.zoom},savedAt:Date.now()}));
      localStorage.setItem('kayo3d-bg-on',enabled?'1':'0');localStorage.setItem('kayo3d-bg-bird',bird?'1':'0');
      localStorage.setItem('kayo3d-bg-effects',JSON.stringify(effects));localStorage.setItem('kayo3d-bg-strength2',String(strength));
      const el=$('#bgSaved');if(el)el.textContent='✓ Automatisch gespeichert '+new Date().toLocaleTimeString('de-DE',{hour:'2-digit',minute:'2-digit'});}catch(_){const el=$('#bgSaved');if(el)el.textContent='⚠ Auto-Speichern ging nicht';}};
    if(now){if(saveTimer)clearTimeout(saveTimer);write();}else{if(saveTimer)clearTimeout(saveTimer);saveTimer=setTimeout(write,250);}}
  api.saveSettings=function(){saveSettings(true);return true;};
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
    document.body.classList.toggle('bg-bird-off',!bird);
    const bt=$('#bgBirdToggle');if(bt)bt.checked=bird;
    EFFECTS.forEach(k=>{document.body.classList.toggle('fx-'+k+'-on',!!effects[k]);const b=document.querySelector('[data-bgeffect="'+k+'"]');if(b){b.classList.toggle('active',!!effects[k]);b.setAttribute('aria-pressed',effects[k]?'true':'false');}});
    const r=$('#bgStrength');if(r)r.value=Math.round(strength*100);
    const o=$('#bgStrengthOut');if(o)o.textContent=Math.round(strength*100)+' %';
    document.body.classList.toggle('bg-fit',gesture.zoom<=-1.4);
    const zo=$('#bgZoomOut');if(zo)zo.textContent=zoomPercent()+' %';
    document.body.classList.toggle('bg-auto-on',auto);
    document.querySelectorAll('[data-bgauto]').forEach(b=>{b.setAttribute('aria-pressed',auto?'true':'false');b.classList.toggle('active',auto);b.textContent=b.id==='bgAutoBtn'?(auto?'⏸ Pause Auto-Bewegung':'▶ Start Auto-Bewegung'):(auto?'⏸':'▶');});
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
  api.gesture=function(dx,dy,zoomDelta){if(auto&&(dx||dy))api.setAuto(false);gestureState(gesture,dx,dy,zoomDelta);syncUi();saveSettings();kick();return gesture;};
  api.zoomBy=function(d){gestureState(gesture,0,0,Number(d)||0);syncUi();saveSettings();kick();
    note(gesture.zoom<=-1.4?'Ganzes Bild sichtbar.':('Hintergrund-Zoom '+zoomPercent()+' %.'));return gesture.zoom;};
  api.fit=function(){gesture.zoom=-2;gesture.pan.x=0;gesture.pan.y=0;syncUi();saveSettings();kick();
    note('Ganzes Bild sichtbar.');return gesture.zoom;};
  api.zoomReset=function(){gesture.zoom=0;syncUi();saveSettings();kick();return gesture.zoom;};
  api.state=function(){return {pan:{x:gesture.pan.x,y:gesture.pan.y},zoom:gesture.zoom,bird,auto,effects:Object.assign({},effects),cur:cur.map(o=>({x:o.x,y:o.y,scale:o.scale}))};};
  api.setBird=function(on){bird=!!on;syncUi();try{localStorage.setItem('kayo3d-bg-bird',bird?'1':'0');}catch(_){}saveSettings();note(bird?'Vogel fliegt vorbei.':'Vogel aus.');return bird;};
  api.setEffect=function(name,on){if(EFFECTS.indexOf(name)<0)return false;effects[name]=on===undefined?!effects[name]:!!on;if(name==='birds'&&effects[name]&&!bird)api.setBird(true);syncUi();try{localStorage.setItem('kayo3d-bg-effects',JSON.stringify(effects));}catch(_){}saveSettings();note('Effekt '+(effects[name]?'an: ':'aus: ')+name+'.');return effects[name];};
  function autoStep(ts){if(!auto){autoRaf=0;return;}const dt=autoLast?Math.min(50,ts-autoLast):16;autoLast=ts;autoPhase+=dt*0.00016;
    gesture.pan.x=Math.sin(autoPhase)*0.72;gesture.pan.y=Math.cos(autoPhase*0.7)*0.22;lastYaw=0.6+Math.sin(autoPhase)*0.55;lastPitch=0.35+Math.cos(autoPhase*0.7)*0.08;kick();
    if(root.requestAnimationFrame)autoRaf=root.requestAnimationFrame(autoStep);}
  api.setAuto=function(on){auto=on===undefined?!auto:!!on;autoLast=0;syncUi();saveSettings();
    if(auto){note('Auto-Bewegung läuft. Pause stoppt sie.');if(!autoRaf&&root.requestAnimationFrame)autoRaf=root.requestAnimationFrame(autoStep);else if(!root.requestAnimationFrame)autoStep(16);}
    else{note('Auto-Bewegung pausiert.');if(autoRaf&&root.cancelAnimationFrame)root.cancelAnimationFrame(autoRaf);autoRaf=0;}
    return auto;};

  document.addEventListener('DOMContentLoaded',()=>{
    syncUi();saveSettings(true);
    if(savedAuto&&enabled){api.setAuto(true);note('Einstellungen automatisch geladen. Auto-Bewegung läuft.');}
    document.addEventListener('visibilitychange',()=>{if(document.hidden)saveSettings(true);});
    root.addEventListener&&root.addEventListener('beforeunload',()=>saveSettings(true));
    (function buildEffects(){const make=(sel,n,fn)=>{const box=$(sel);if(!box||box.children.length)return;for(let i=0;i<n;i++){const el=document.createElement('i');fn(el,i);box.appendChild(el);}};
      const rnd=(a,b)=>a+((Math.sin(a*127.1+b*311.7)*43758.5453)%1+1)%1*(b-a);
      make('.fx-rain',36,(el,i)=>{el.style.left=(i*2.8+rnd(i,1)*2)+'%';el.style.animationDelay=(-rnd(i,2)*0.9)+'s';el.style.opacity=0.45+rnd(i,3)*0.5;});
      make('.fx-snow',28,(el,i)=>{const z=4+rnd(i,4)*7;el.style.left=(i*3.6+rnd(i,5)*3)+'%';el.style.width=el.style.height=z+'px';el.style.animationDuration=(6+rnd(i,6)*7)+'s';el.style.animationDelay=(-rnd(i,7)*10)+'s';});
      make('.fx-leaves',14,(el,i)=>{el.style.left=(i*7+rnd(i,8)*5)+'%';el.style.animationDuration=(7+rnd(i,9)*6)+'s';el.style.animationDelay=(-rnd(i,10)*11)+'s';});
      make('.fx-stars',42,(el,i)=>{el.style.left=rnd(i,11)*100+'%';el.style.top=rnd(i,12)*58+'%';el.style.animationDelay=(-rnd(i,13)*2)+'s';});
      make('.fx-water',24,(el,i)=>{el.style.left=(i*4.2+rnd(i,14)*3)+'%';el.style.bottom=(2+rnd(i,15)*15)+'%';el.style.animationDelay=(-rnd(i,16)*1.6)+'s';});})();
    document.querySelectorAll('[data-bgeffect]').forEach(btn=>{let lastFx=0;const go=e=>{const now=Date.now();if(now-lastFx<350)return;lastFx=now;if(e){e.preventDefault();e.stopPropagation();}api.setEffect(btn.getAttribute('data-bgeffect'));};btn.addEventListener('touchend',go,{passive:false});btn.addEventListener('click',go);});
    document.querySelectorAll('[data-bgauto]').forEach(btn=>{let lastAuto=0;const go=e=>{const now=Date.now();if(now-lastAuto<350)return;lastAuto=now;if(e){e.preventDefault();e.stopPropagation();}api.setAuto();};btn.addEventListener('touchend',go,{passive:false});btn.addEventListener('click',go);});
    keys.forEach(key=>{
      const input=$('#bgFile-'+key),rm=$('#bgRemove-'+key);
      if(input)input.addEventListener('change',async()=>{
        const f=input.files&&input.files[0];input.value='';if(!f)return;
        if(!/^image\/(png|jpeg|webp)$/.test(f.type)){note('Bitte PNG, JPG oder WebP wählen.');return;}
        applyLayer(key,f,f.name);
        try{await idbSet(key,{blob:f,name:f.name});
          saveSettings(true);note(labels[key]+' automatisch gespeichert (nur auf diesem Gerät).');
        }catch(_){note(labels[key]+' gesetzt, aber lokales Speichern ging nicht – nach Neustart bitte neu auswählen.');}
      });
      if(rm)rm.addEventListener('click',async()=>{
        applyLayer(key,null);try{await idbDel(key);}catch(_){}
        saveSettings(true);note(labels[key]+' entfernt, Test-Farbverlauf wieder da.');});
      idbGet(key).then(v=>{if(v&&v.blob)applyLayer(key,v.blob,v.name);}).catch(()=>{});
    });
    const t=$('#bgToggle');
    if(t)t.addEventListener('change',()=>{enabled=t.checked;syncUi();
      try{localStorage.setItem('kayo3d-bg-on',enabled?'1':'0');}catch(_){}
      saveSettings();note(enabled?'3D-Hintergrund an. Ziehen oder 2 Finger bewegen die Ebenen.':'3D-Hintergrund aus.');if(enabled)kick();});
    const bt=$('#bgBirdToggle');
    if(bt)bt.addEventListener('change',()=>api.setBird(bt.checked));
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
      saveSettings();kick();});
  });
})(typeof window!=='undefined'?window:globalThis);
