// Kayo 3D Studio – Update-fähiger Offline-Cache. Nur App-Dateien, keine Nutzerdaten.
// v1.3.5: HTML/CSS/JS/version.json immer zuerst frisch vom Netz, damit keine
// neue index.html mit alter app.js/style.css aus dem Cache gemischt wird.
const VERSION='1.3.5';
const CACHE='kayo3d-v'+VERSION;
const ASSETS=['./','index.html','style.css?v='+VERSION,'parallax.js?v='+VERSION,'start.js?v='+VERSION,'generator.js?v='+VERSION,'app.js?v='+VERSION,'manifest.webmanifest','version.json','icons/icon.svg'];
self.addEventListener('install',e=>{self.skipWaiting();e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS)));});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('kayo3d-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));});
self.addEventListener('message',e=>{if(e.data&&e.data.type==='SKIP_WAITING')self.skipWaiting();});
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);
  if(e.request.method!=='GET'||u.origin!==location.origin)return;
  const fresh=e.request.mode==='navigate'||/\/(version\.json|index\.html|app\.js|generator\.js|parallax\.js|start\.js|style\.css|manifest\.webmanifest|sw\.js)$/.test(u.pathname)||u.pathname.endsWith('/');
  if(fresh){
    e.respondWith(fetch(e.request,{cache:'no-store'}).then(r=>{
      const c=r.clone();caches.open(CACHE).then(x=>x.put(e.request,c));return r;
    }).catch(()=>caches.match(e.request,{ignoreSearch:true}).then(h=>h||caches.match('index.html'))));
    return;
  }
  e.respondWith(caches.match(e.request).then(hit=>hit||fetch(e.request).then(r=>{
    const c=r.clone();caches.open(CACHE).then(x=>x.put(e.request,c));return r;
  }).catch(()=>caches.match('index.html'))));
});
