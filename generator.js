'use strict';
/* Kayo 3D Studio – TRELLIS/Gradio-Client (Etappe 2, v1.3.0).
   Kein Auto-Start: Netz nur nach Klick in app.js. Keine Zugangsdaten. */
(function(root){
function normBase(u){u=String(u||'').trim();if(!u)throw new Error('Bitte Server-URL eintragen.');
  if(!/^https?:\/\//i.test(u))u='https://'+u;
  const x=new URL(u);x.search='';x.hash='';
  x.pathname=x.pathname.replace(/\/(gradio_api|queue|call|upload|info)\/?$/,'').replace(/\/+$/,'');
  return x.toString().replace(/\/$/,'');}
function endpointsFromInfo(info){
  const out=[];
  const add=(name,ep)=>{if(ep&&(ep.parameters||ep.returns))out.push({name,parameters:ep.parameters||[],returns:ep.returns||[]});};
  if(info&&info.named_endpoints)for(const k of Object.keys(info.named_endpoints))add(k.replace(/^\//,''),info.named_endpoints[k]);
  if(info&&info.unnamed_endpoints)for(const k of Object.keys(info.unnamed_endpoints))add(k,info.unnamed_endpoints[k]);
  return out;}
function isImageParam(p){const t=String((p&&((p.type&&p.type.type)||p.type||p.component||p.python_type&&p.python_type.type))||'').toLowerCase();
  const l=String((p&&(p.label||p.parameter_name||p.name))||'').toLowerCase();
  return /image|filepath|file/.test(t)||/image|bild|input|photo/.test(l);}
function chooseEndpoint(eps,preferred){
  if(preferred){const p=String(preferred).replace(/^\//,'');
    const hit=eps.find(e=>e.name===p);if(hit)return hit;
    return{name:p,parameters:[{label:'image',type:'filepath'}],returns:[],assumed:true};}
  const scored=eps.map(e=>{let s=0;const n=e.name.toLowerCase();
    if(/generat|image.*3d|trellis|predict|run|mesh|glb/.test(n))s+=5;
    if(e.parameters.some(isImageParam))s+=5;
    if(JSON.stringify(e.returns).toLowerCase().includes('glb'))s+=3;
    if(/cancel|clear|reset|load|example|status/.test(n))s-=8;
    return{e,s};}).sort((a,b)=>b.s-a.s);
  return scored.length&&scored[0].s>0?scored[0].e:null;}
function buildData(ep,fileData){
  const params=(ep&&ep.parameters&&ep.parameters.length)?ep.parameters:[{label:'image',type:'filepath'}];
  let used=false;
  return params.map(p=>{
    if(!used&&isImageParam(p)){used=true;return fileData;}
    if(p.parameter_has_default&&p.parameter_default!==undefined)return p.parameter_default;
    if(p.default!==undefined)return p.default;
    const t=String((p.type&&p.type.type)||p.type||'').toLowerCase();
    if(/bool/.test(t))return false;
    if(/number|int|float|slider/.test(t))return 0;
    if(/str|text/.test(t))return '';
    return null;});}
function findGlb(v,base,seen){
  seen=seen||new Set();if(!v||typeof v!=='object'&&typeof v!=='string')return null;
  if(typeof v==='string'){
    if(/\.glb($|\?)/i.test(v))return /^https?:\/\//i.test(v)?v:base+(v.startsWith('/')?v:'/gradio_api/file='+v.replace(/^\//,''));
    return null;}
  if(seen.has(v))return null;seen.add(v);
  const cand=v.url||v.path||v.name;
  if(typeof cand==='string'&&/\.glb($|\?)/i.test(cand)){
    if(/^https?:\/\//i.test(cand))return cand;
    if(v.url)return base+(cand.startsWith('/')?cand:'/'+cand);
    return base+'/gradio_api/file='+(cand.startsWith('/')?cand.slice(1):cand);}
  for(const k of Object.keys(v)){const r=findGlb(v[k],base,seen);if(r)return r;}
  return null;}
function parseSSE(text){
  const events=[];let ev='message',data=[];
  for(const line of String(text).split(/\r?\n/)){
    if(line.startsWith('event:'))ev=line.slice(6).trim();
    else if(line.startsWith('data:'))data.push(line.slice(5).trim());
    else if(line===''){if(data.length){let d=data.join('\n');
      try{d=JSON.parse(d);}catch(_){}
      events.push({event:ev,data:d});}ev='message';data=[];}}
  if(data.length){let d=data.join('\n');try{d=JSON.parse(d);}catch(_){}
    events.push({event:ev,data:d});}
  return events;}
async function fetchJson(fetchFn,url,opts){
  const r=await fetchFn(url,opts);
  if(!r.ok)throw new Error('Server antwortet mit Fehler '+r.status+' bei '+url.split('/').slice(-2).join('/'));
  return r.json();}
async function discover(fetchFn,base){
  let last=null;
  for(const p of['/gradio_api/info','/info','/gradio_api/queue/status']){
    try{const info=await fetchJson(fetchFn,base+p,{cache:'no-store'});
      const eps=endpointsFromInfo(info);
      if(eps.length)return{info,endpoints:eps,infoPath:p};
      if(p.endsWith('status'))return{info,endpoints:[],infoPath:p};
    }catch(e){last=e;}}
  throw last||new Error('Keine Gradio-API gefunden.');}
async function upload(fetchFn,base,file,signal){
  let last=null;
  for(const p of['/gradio_api/upload','/upload']){
    try{const fd=new FormData();fd.append('files',file,file.name||'bild.png');
      const r=await fetchFn(base+p,{method:'POST',body:fd,signal});
      if(!r.ok)throw new Error('Upload Fehler '+r.status);
      const j=await r.json();const first=Array.isArray(j)?j[0]:j;
      const path=typeof first==='string'?first:(first&&(first.path||first.name));
      if(!path)throw new Error('Upload-Antwort ohne Dateipfad.');
      return{path,orig_name:file.name||'bild.png',meta:{_type:'gradio.FileData'}};
    }catch(e){if(e&&e.name==='AbortError')throw e;last=e;}}
  throw last||new Error('Bild-Upload fehlgeschlagen.');}
async function run(fetchFn,base,file,opts){
  opts=opts||{};const onStatus=opts.onStatus||(()=>{});
  onStatus('Prüfe Gradio-API …');
  let ep=null;
  try{const d=await discover(fetchFn,base);
    ep=chooseEndpoint(d.endpoints,opts.apiName);
    if(!ep)throw new Error('Kein passender Generator-Endpunkt gefunden. Bitte unter „Erweitert“ den API-Namen eintragen (z. B. generate).');
  }catch(e){
    if(opts.apiName){ep=chooseEndpoint([],opts.apiName);}
    else throw new Error('API nicht lesbar ('+(e.message||e)+'). Läuft Gradio mit CORS? Oder API-Namen unter „Erweitert“ eintragen.');}
  onStatus('Bild wird hochgeladen …');
  const fileData=await upload(fetchFn,base,file,opts.signal);
  onStatus('Generator startet auf dem Server …');
  const data=buildData(ep,fileData);
  let eventId=null,apiPrefix='/gradio_api';
  try{const j=await fetchJson(fetchFn,base+'/gradio_api/call/'+encodeURIComponent(ep.name),
    {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({data}),signal:opts.signal});
    eventId=j.event_id||j.eventId;}
  catch(e){if(e&&e.name==='AbortError')throw e;
    const j=await fetchJson(fetchFn,base+'/call/'+encodeURIComponent(ep.name),
      {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({data}),signal:opts.signal});
    eventId=j.event_id||j.eventId;apiPrefix='';}
  if(!eventId)throw new Error('Server hat keine Job-ID zurückgegeben.');
  onStatus('Generiert … bitte warten (Server arbeitet).');
  const r=await fetchFn(base+apiPrefix+'/call/'+encodeURIComponent(ep.name)+'/'+encodeURIComponent(eventId),
    {headers:{Accept:'text/event-stream'},signal:opts.signal,cache:'no-store'});
  if(!r.ok)throw new Error('Status-Abfrage Fehler '+r.status);
  let result=null;
  const handle=evs=>{for(const ev of evs){
    if(ev.event==='error')throw new Error('Generator-Fehler: '+JSON.stringify(ev.data).slice(0,300));
    if(ev.event==='complete'||ev.event==='generating'||ev.event==='message'){
      const d=ev.data;
      if(d&&typeof d==='object'&&d.progress_data)onStatus('Generiert … '+Math.round((d.progress||0)*100)+' %');
      const payload=(d&&d.output!==undefined)?d.output:d;
      if(ev.event==='complete')result=payload;}}};
  if(r.body&&r.body.getReader){
    const reader=r.body.getReader(),dec=new TextDecoder();let buf='';
    for(;;){const{done,value}=await reader.read();
      if(value)buf+=dec.decode(value,{stream:true});
      const parts=buf.split(/\n\n/);buf=parts.pop();
      if(parts.length)handle(parseSSE(parts.join('\n\n')+'\n\n'));
      if(done)break;}
    if(buf.trim())handle(parseSSE(buf));
  }else handle(parseSSE(await r.text()));
  if(result===null||result===undefined)throw new Error('Job beendet, aber kein Ergebnis erhalten.');
  return{result,glbUrl:findGlb(result,base),endpoint:ep.name};}
const api={normBase,endpointsFromInfo,chooseEndpoint,buildData,findGlb,parseSSE,discover,upload,run};
if(typeof module!=='undefined'&&module.exports)module.exports=api;
root.KayoGenerator=api;
})(typeof window!=='undefined'?window:globalThis);
