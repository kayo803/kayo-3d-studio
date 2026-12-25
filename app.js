'use strict';
/* Kayo 3D Studio MVP – lokale 3D-Bearbeitung ohne Fremd-Bibliotheken (offline-fähig).
   GPU-Server wird nur nach ausdrücklichem Klick für KI kontaktiert. */
const $=s=>document.querySelector(s);
if(new URLSearchParams(location.search).get('embed')==='1')document.body.classList.add('embed');
const APP_VERSION='1.4.0';let swReg=null,updateReloading=false;
function setUpdateBtn(t,dis){const b=document.querySelector('#updateBtn');if(b){b.textContent=t;b.disabled=!!dis;}}
async function checkUpdate(manual){
  if(!('serviceWorker'in navigator)||!(location.protocol==='https:'||location.hostname==='localhost')){
    if(manual)status('Update geht nur über HTTPS oder localhost. Daten bleiben erhalten.');return;}
  try{
    setUpdateBtn('🔄 Prüfe…',true);
    const r=await fetch('version.json?t='+Date.now(),{cache:'no-store'});const v=r.ok?await r.json():null;
    if(swReg)await swReg.update();
    const waiting=swReg&&(swReg.waiting||swReg.installing);
    if(waiting||(v&&v.version&&v.version!==APP_VERSION)){
      setUpdateBtn('⬇ Update installieren',false);
      status('🔔 Neue Version '+(v?v.version:'')+' bereit.'+((v&&Array.isArray(v.news)&&v.news.length)?' Neu: '+v.news.join(' · ')+'.':'')+' Tippe „Update installieren“ – Daten werden gesichert, App startet neu, Projekt bleibt erhalten.');
      const b=document.querySelector('#updateBtn');
      b.onclick=async()=>{try{if(startDone)localStorage.setItem('kayo3d-project',JSON.stringify(projectJSON()));}catch(_){}
        setUpdateBtn('⬇ Installiere… Neustart…',true);status('Daten gesichert. Update wird installiert, App startet neu…');
        const w=swReg&&(swReg.waiting||swReg.installing);
        if(w)w.postMessage({type:'SKIP_WAITING'});
        else{try{if(window.caches){const ks=await caches.keys();await Promise.all(ks.filter(k=>k.startsWith('kayo3d-')).map(k=>caches.delete(k)));}}catch(_){}
          const u=new URL(location.href);u.searchParams.set('v',(v&&v.version)||APP_VERSION);u.searchParams.set('t',Date.now());location.replace(u.toString());}};
    }else{setUpdateBtn('🔄 Update',false);if(manual)status('Du hast die neueste Version v'+APP_VERSION+'.');}
  }catch(e){setUpdateBtn('🔄 Update',false);if(manual)status('Update-Prüfung fehlgeschlagen (offline?). Daten bleiben erhalten.');}
}
if('serviceWorker'in navigator&&(location.protocol==='https:'||location.hostname==='localhost')){
  navigator.serviceWorker.register('sw.js',{updateViaCache:'none'}).then(r=>{swReg=r;
    r.addEventListener('updatefound',()=>{const w=r.installing;if(w)w.addEventListener('statechange',()=>{if(w.state==='installed'&&navigator.serviceWorker.controller)checkUpdate(false);});});
    checkUpdate(false);
  }).catch(()=>{});
  navigator.serviceWorker.addEventListener('controllerchange',()=>{if(updateReloading)return;updateReloading=true;location.reload();});
}
document.addEventListener('DOMContentLoaded',()=>{const b=document.querySelector('#updateBtn');if(b&&!b.onclick)b.onclick=()=>checkUpdate(true);});
let deferredInstall=null;
addEventListener('beforeinstallprompt',e=>{e.preventDefault();deferredInstall=e;$('#installBtn').hidden=false;});
$('#installBtn').onclick=async()=>{if(deferredInstall){deferredInstall.prompt();await deferredInstall.userChoice;deferredInstall=null;$('#installBtn').hidden=true;}};

/* ---------- Geometrie ---------- */
function normals(pos,idx){const n=new Float32Array(pos.length);
  for(let i=0;i<idx.length;i+=3){const[a,b,c]=[idx[i],idx[i+1],idx[i+2]];
    const ax=pos[a*3],ay=pos[a*3+1],az=pos[a*3+2];
    const ux=pos[b*3]-ax,uy=pos[b*3+1]-ay,uz=pos[b*3+2]-az;
    const vx=pos[c*3]-ax,vy=pos[c*3+1]-ay,vz=pos[c*3+2]-az;
    const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;
    for(const k of[a,b,c]){n[k*3]+=nx;n[k*3+1]+=ny;n[k*3+2]+=nz;}}
  for(let i=0;i<n.length;i+=3){const l=Math.hypot(n[i],n[i+1],n[i+2]);if(l<1e-9){n[i]=0;n[i+1]=1;n[i+2]=0;}else{n[i]/=l;n[i+1]/=l;n[i+2]/=l;}}
  return n;}
function geo(pos,idx){pos=new Float32Array(pos);
 const clean=[];for(let i=0;i<idx.length;i+=3){const[a,b,c]=[idx[i]*3,idx[i+1]*3,idx[i+2]*3];
  const ux=pos[b]-pos[a],uy=pos[b+1]-pos[a+1],uz=pos[b+2]-pos[a+2],
        vx=pos[c]-pos[a],vy=pos[c+1]-pos[a+1],vz=pos[c+2]-pos[a+2];
  if(Math.hypot(uy*vz-uz*vy,uz*vx-ux*vz,ux*vy-uy*vx)>1e-10)clean.push(idx[i],idx[i+1],idx[i+2]);}
 idx=new Uint32Array(clean);
  let r=0;for(let i=0;i<pos.length;i+=3)r=Math.max(r,Math.hypot(pos[i],pos[i+1],pos[i+2]));
  const uv=new Float32Array(pos.length/3*2);for(let i=0,j=0;i<pos.length;i+=3,j+=2){const x=pos[i],y=pos[i+1],z=pos[i+2];uv[j]=0.5+Math.atan2(z,x)/(2*Math.PI);uv[j+1]=0.5-Math.asin(Math.max(-1,Math.min(1,y/(Math.hypot(x,y,z)||1))))/Math.PI;}return{pos,nor:normals(pos,idx),idx,uv,radius:r||1};}
function prim(kind){
  const P=[],I=[];const quad=(a,b,c,d)=>{const s=P.length/3;P.push(...a,...b,...c,...d);I.push(s,s+1,s+2,s,s+2,s+3);};
  if(kind==='cube'){const a=.7;
    quad([-a,-a,a],[a,-a,a],[a,a,a],[-a,a,a]);quad([a,-a,-a],[-a,-a,-a],[-a,a,-a],[a,a,-a]);
    quad([-a,a,a],[a,a,a],[a,a,-a],[-a,a,-a]);quad([-a,-a,-a],[a,-a,-a],[a,-a,a],[-a,-a,a]);
    quad([a,-a,a],[a,-a,-a],[a,a,-a],[a,a,a]);quad([-a,-a,-a],[-a,-a,a],[-a,a,a],[-a,a,-a]);}
  else{const seg=kind==='sphere'?28:32,rings=kind==='sphere'?20:1;
    const pt=(u,v)=>{const t=u*Math.PI*2;
      if(kind==='sphere'){const p=v*Math.PI;return[Math.sin(p)*Math.cos(t)*.8,Math.cos(p)*.8,Math.sin(p)*Math.sin(t)*.8];}
      if(kind==='cylinder')return[Math.cos(t)*.55,v?-.8:.8,Math.sin(t)*.55];
      if(kind==='cone')return v?[0,.9,0]:[Math.cos(t)*.7,-.8,Math.sin(t)*.7];
      const q=v*Math.PI*2;return[(0.62+0.26*Math.cos(q))*Math.cos(t),0.26*Math.sin(q),(0.62+0.26*Math.cos(q))*Math.sin(t)];};
    const rows=kind==='torus'?18:(kind==='sphere'?rings:1);
    for(let j=0;j<rows;j++)for(let i=0;i<seg;i++){
      const v0=j/rows,v1=(j+1)/rows;
      quad(pt(i/seg,v0),pt((i+1)/seg,v0),pt((i+1)/seg,v1),pt(i/seg,v1));}
    if(kind==='cylinder'||kind==='cone'){ // Deckel/Boden als Fächer
      const cap=(y,flip)=>{const s=P.length/3;P.push(0,y,0);
        for(let i=0;i<seg;i++){const t=i/seg*Math.PI*2;P.push(Math.cos(t)*(kind==='cone'?.7:.55),y,Math.sin(t)*(kind==='cone'?.7:.55));}
        for(let i=0;i<seg;i++)flip?I.push(s,s+1+(i+1)%seg,s+1+i):I.push(s,s+1+i,s+1+(i+1)%seg);};
      cap(-.8,true);if(kind==='cylinder')cap(.8,false);}}
  return geo(P,I);}

/* ---------- Zustand ---------- */
let objects=[],sel=-1,idSeq=1,startDone=false;const texRegistry={};let texSeq=1;
const NAMES={cube:'Würfel',sphere:'Kugel',cylinder:'Zylinder',cone:'Kegel',torus:'Ring'};
function addObject(name,g,kind){document.body.classList.remove('bg-mode');const o={id:idSeq++,name,kind:kind||null,g,
  pos:[objects.length%3-1,0,0],rot:[0,0,0],scale:1,color:'#37c8ff',metal:.15,rough:.45,wire:false,emissive:'#000000',emissiveI:0,material:'Standard'};
  objects.push(o);sel=objects.length-1;refresh();return o;}
function status(t){$('#status').textContent=t;}
let undoStack=[],redoStack=[],histLock=false;
function snapshot(){try{return JSON.stringify(projectJSON());}catch(_){return null;}}
function pushHist(){if(histLock||!objects.length&&!undoStack.length)return;const s=snapshot();if(!s||s.length>4000000)return;if(undoStack[undoStack.length-1]!==s){undoStack.push(s);if(undoStack.length>40)undoStack.shift();redoStack=[];updateHistBtns();}}
function updateHistBtns(){const u=$('#undoBtn'),r=$('#redoBtn');if(u)u.disabled=undoStack.length<2;if(r)r.disabled=!redoStack.length;}
function restoreHist(s){histLock=true;loadProject(JSON.parse(s));histLock=false;updateHistBtns();}

/* ---------- WebGL ---------- */
const cv=$('#gl'),gl=cv.getContext('webgl',{antialias:true});
if(!gl)status('WebGL nicht verfügbar auf diesem Gerät.');
const VS=`attribute vec3 p;attribute vec3 n;attribute vec2 uv;uniform mat4 mvp;uniform mat4 model;varying vec3 N;varying vec3 W;varying vec2 UV;
void main(){vec4 w=model*vec4(p,1.);W=w.xyz;N=normalize(mat3(model)*n);UV=uv;gl_Position=mvp*vec4(p,1.);}`;
const FS=`precision mediump float;varying vec3 N;varying vec3 W;varying vec2 UV;uniform sampler2D tex;uniform float useTex;
uniform vec4 col;uniform float alphaCut;uniform vec3 cam;uniform float metal;uniform float rough;uniform float sel;uniform vec3 emis;
void main(){vec3 n=normalize(N);vec3 L=normalize(vec3(.5,.8,.6));vec3 V=normalize(cam-W);
float dif=max(dot(n,L),0.);float spec=pow(max(dot(reflect(-L,n),V),0.),mix(8.,90.,1.-rough));
vec4 texel=useTex>.5?texture2D(tex,UV):vec4(1.);vec3 base=texel.rgb*col.rgb;float alpha=texel.a*col.a;if(alpha<alphaCut)discard;
vec3 c=base*(.28+.75*dif)+spec*mix(vec3(.25),base,metal)*(.35+.65*(1.-rough));
c+=emis+sel*vec3(.10,.08,0.);gl_FragColor=vec4(c,alpha);}`;
function shader(t,s){const h=gl.createShader(t);gl.shaderSource(h,s);gl.compileShader(h);return h;}
/* v1.4.0: Ohne WebGL darf app.js nicht abstürzen – UI/Schnellleiste bleiben bedienbar. */
const prog=gl?gl.createProgram():null;
if(gl){gl.attachShader(prog,shader(gl.VERTEX_SHADER,VS));gl.attachShader(prog,shader(gl.FRAGMENT_SHADER,FS));gl.linkProgram(prog);gl.useProgram(prog);}
const U={};if(gl)for(const n of['mvp','model','col','cam','metal','rough','sel','emis','tex','useTex','alphaCut'])U[n]=gl.getUniformLocation(prog,n);
const aP=gl?gl.getAttribLocation(prog,'p'):0,aN=gl?gl.getAttribLocation(prog,'n'):0,aUV=gl?gl.getAttribLocation(prog,'uv'):0;
function buf(data,target){const b=gl.createBuffer();gl.bindBuffer(target,b);gl.bufferData(target,data,gl.STATIC_DRAW);return b;}
function ensureBuffers(o){if(o.bufs)return;o.bufs={p:buf(o.g.pos,gl.ARRAY_BUFFER),
  n:buf(o.g.nor,gl.ARRAY_BUFFER),uv:buf(o.g.uv||new Float32Array(o.g.pos.length/3*2),gl.ARRAY_BUFFER),
  i:buf(o.g.idx,gl.ELEMENT_ARRAY_BUFFER)};
  if(o.tex&&o.tex.base&&!o.glTex){o.glTex=gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D,o.glTex);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([255,255,255,255]));
    const url=URL.createObjectURL(new Blob([o.tex.base.bytes],{type:o.tex.base.mime}));
    const img=new Image();img.onload=()=>{gl.bindTexture(gl.TEXTURE_2D,o.glTex);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.REPEAT);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
      gl.generateMipmap(gl.TEXTURE_2D);URL.revokeObjectURL(url);};
    img.src=url;}}
/* Matrizen (Spalten-major wie WebGL) */
const I4=()=>[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1];
function mul(a,b){const o=new Array(16);for(let c=0;c<4;c++)for(let r=0;r<4;r++)
  o[c*4+r]=a[r]*b[c*4]+a[4+r]*b[c*4+1]+a[8+r]*b[c*4+2]+a[12+r]*b[c*4+3];return o;}
function persp(f,asp,n,fa){const t=1/Math.tan(f/2);return[t/asp,0,0,0,0,t,0,0,0,0,(fa+n)/(n-fa),-1,0,0,2*fa*n/(n-fa),0];}
function look(e,c){const z=norm(sub(e,c)),x=norm(cross([0,1,0],z)),y=cross(z,x);
  return[x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-dot(x,e),-dot(y,e),-dot(z,e),1];}
const sub=(a,b)=>a.map((v,i)=>v-b[i]),dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const norm=a=>{const l=Math.hypot(...a)||1;return a.map(v=>v/l);};
function model(o){const[rx,ry,rz]=o.rot.map(d=>d*Math.PI/180),s=o.scale;
  const Rx=[1,0,0,0,0,Math.cos(rx),Math.sin(rx),0,0,-Math.sin(rx),Math.cos(rx),0,0,0,0,1];
  const Ry=[Math.cos(ry),0,-Math.sin(ry),0,0,1,0,0,Math.sin(ry),0,Math.cos(ry),0,0,0,0,1];
  const Rz=[Math.cos(rz),Math.sin(rz),0,0,-Math.sin(rz),Math.cos(rz),0,0,0,0,1,0,0,0,0,1];
  let m=mul(Rz,mul(Ry,Rx));m=mul([s,0,0,0,0,s,0,0,0,0,s,0,0,0,0,1],m);
  m[12]=o.pos[0];m[13]=o.pos[1];m[14]=o.pos[2];return m;}
const cam={yaw:.6,pitch:.35,dist:6};
function eye(){return[Math.sin(cam.yaw)*Math.cos(cam.pitch)*cam.dist,
  Math.sin(cam.pitch)*cam.dist,Math.cos(cam.yaw)*Math.cos(cam.pitch)*cam.dist];}
function draw(){if(window.KayoParallax)KayoParallax.update(cam.yaw,cam.pitch);if(!gl)return;const dpr=Math.min(devicePixelRatio||1,2);
  const w=cv.clientWidth*dpr|0,h=cv.clientHeight*dpr|0;
  if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h;}
  gl.viewport(0,0,w,h);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  gl.enable(gl.DEPTH_TEST);gl.enable(gl.CULL_FACE);
  const vp=mul(persp(0.9,w/h,.1,100),look(eye(),[0,0,0]));
  objects.forEach((o,i)=>{ensureBuffers(o);const m=model(o);
    gl.uniformMatrix4fv(U.mvp,false,mul(vp,m));gl.uniformMatrix4fv(U.model,false,m);
    const c=parseInt(o.color.slice(1),16);
    gl.uniform4f(U.col,(c>>16&255)/255,(c>>8&255)/255,(c&255)/255,o.baseFactor?o.baseFactor[3]:1);gl.uniform1f(U.alphaCut,o.tex&&o.tex.alphaMode==='MASK'?(o.tex.alphaCutoff!==undefined?o.tex.alphaCutoff:.5):0);
    gl.uniform3fv(U.cam,eye());gl.uniform1f(U.metal,o.metal);
    gl.uniform1f(U.rough,o.rough);gl.uniform1f(U.sel,i===sel?1:0);const ec=parseInt((o.emissive||'#000000').slice(1),16),ei=o.emissiveI||0;gl.uniform3f(U.emis,(ec>>16&255)/255*ei,(ec>>8&255)/255*ei,(ec&255)/255*ei);
    gl.bindBuffer(gl.ARRAY_BUFFER,o.bufs.p);gl.enableVertexAttribArray(aP);gl.vertexAttribPointer(aP,3,gl.FLOAT,false,0,0);
    gl.bindBuffer(gl.ARRAY_BUFFER,o.bufs.n);gl.enableVertexAttribArray(aN);gl.vertexAttribPointer(aN,3,gl.FLOAT,false,0,0);
    gl.bindBuffer(gl.ARRAY_BUFFER,o.bufs.uv);gl.enableVertexAttribArray(aUV);gl.vertexAttribPointer(aUV,2,gl.FLOAT,false,0,0);
    gl.activeTexture(gl.TEXTURE0);gl.uniform1i(U.tex,0);
    gl.uniform1f(U.useTex,o.glTex?1:0);if(o.glTex)gl.bindTexture(gl.TEXTURE_2D,o.glTex);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,o.bufs.i);
    if(o.tex&&o.tex.doubleSided)gl.disable(gl.CULL_FACE);else gl.enable(gl.CULL_FACE);
    if(o.tex&&o.tex.alphaMode==='BLEND'){gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);}
    gl.drawElements(o.wire?gl.LINES:gl.TRIANGLES,o.g.idx.length,gl.UNSIGNED_INT,0);
    gl.depthMask(true);gl.disable(gl.BLEND);});
  requestAnimationFrame(draw);}
/* Hinweis: UNSIGNED_INT braucht OES_element_index_uint (WebGL1) */
if(gl&&!gl.getExtension('OES_element_index_uint'))status('Gerät: große Modelle evtl. nicht darstellbar (Index-Erweiterung fehlt).');

/* ---------- Kamera + Auswahl (Touch/Maus) ---------- */
const pointers=new Map();let moved=0,lastPinch=0;
cv.addEventListener('pointerdown',e=>{cv.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId,[e.clientX,e.clientY]);moved=0;});
cv.addEventListener('pointermove',e=>{if(!pointers.has(e.pointerId))return;
  const prev=pointers.get(e.pointerId);pointers.set(e.pointerId,[e.clientX,e.clientY]);
  if(pointers.size===1){const dx=e.clientX-prev[0],dy=e.clientY-prev[1];moved+=Math.abs(dx)+Math.abs(dy);
    cam.yaw-=dx*.008;cam.pitch=Math.max(-1.4,Math.min(1.4,cam.pitch+dy*.008));
    if(window.KayoParallax)KayoParallax.gesture(dx,dy,0);}
  else if(pointers.size===2){const p=[...pointers.values()];
    const d=Math.hypot(p[0][0]-p[1][0],p[0][1]-p[1][1]);
    const dx=e.clientX-prev[0],dy=e.clientY-prev[1];
    let zoomDelta=0;
    if(lastPinch&&d>0){cam.dist=Math.max(2,Math.min(20,cam.dist*lastPinch/d));
      zoomDelta=Math.max(-.14,Math.min(.14,Math.log(d/lastPinch)*2.4));}
    if(window.KayoParallax)KayoParallax.gesture(dx,dy,zoomDelta);
    lastPinch=d;moved+=9;}});
const endPointer=e=>{if(pointers.size===1&&moved<6)pick(e);
  pointers.delete(e.pointerId);if(pointers.size<2)lastPinch=0;};
cv.addEventListener('pointerup',endPointer);cv.addEventListener('pointercancel',endPointer);
cv.addEventListener('wheel',e=>{e.preventDefault();
  cam.dist=Math.max(2,Math.min(20,cam.dist*(e.deltaY>0?1.1:.9)));
  if(window.KayoParallax)KayoParallax.gesture(0,0,e.deltaY>0?-.06:.06);},{passive:false});
function pick(e){const r=cv.getBoundingClientRect();
  const nx=((e.clientX-r.left)/r.width)*2-1,ny=1-((e.clientY-r.top)/r.height)*2;
  const e0=eye(),fwd=norm(sub([0,0,0],e0)),right=norm(cross(fwd,[0,1,0])),up=cross(right,fwd);
  const t=Math.tan(.45),asp=r.width/r.height;
  const dir=norm([fwd[0]+right[0]*nx*t*asp+up[0]*ny*t,
                  fwd[1]+right[1]*nx*t*asp+up[1]*ny*t,
                  fwd[2]+right[2]*nx*t*asp+up[2]*ny*t]);
  let best=-1,bd=1e9;objects.forEach((o,i)=>{const oc=sub(o.pos,e0),tc=dot(oc,dir);
    if(tc<0)return;const d2=dot(oc,oc)-tc*tc,rad=o.g.radius*o.scale;
    if(d2<rad*rad&&tc<bd){bd=tc;best=i;}});
  if(best>=0){sel=best;refresh();}}

/* ---------- UI ---------- */
const SLIDERS=[['pos0','X',-3,3,.01],['pos1','Y',-3,3,.01],['pos2','Z',-3,3,.01],
  ['rot0','Dreh. X',-180,180,1],['rot1','Dreh. Y',-180,180,1],['rot2','Dreh. Z',-180,180,1],
  ['scale','Größe',.1,3,.01],['metal','Metallic',0,1,.01],['rough','Rauheit',0,1,.01]];
const sliderEls={};
for(const[key,label,min,max,step]of SLIDERS){const d=document.createElement('div');d.className='slider';
  d.innerHTML=`<span>${label}</span><input type="range" min="${min}" max="${max}" step="${step}"><output></output>`;
  const inp=d.querySelector('input'),out=d.querySelector('output');sliderEls[key]={inp,out};
  const applySlider=()=>{const v=parseFloat(inp.value);out.value=(Math.round(v*100)/100);
    const o=objects[sel];if(!o){if(document.body.classList.contains('bg-mode'))status('Hintergrund-Modus: 3 Bilder wählen, ziehen oder zoomen. Objekt-Regler wirken erst mit Modell.');else status('Objekt-Regler: erst Objekt hinzufügen oder Datei öffnen.');return;}
    o.dirty=true;
    if(key.startsWith('pos'))o.pos[+key[3]]=v;else if(key.startsWith('rot'))o.rot[+key[3]]=v;else o[key]=v;
    autosave();};
  inp.disabled=false;inp.addEventListener('input',applySlider);inp.addEventListener('change',()=>{applySlider();if(objects[sel])pushHist();});$('#sliders').appendChild(d);}
function refresh(){const ul=$('#objList');ul.innerHTML='';
  objects.forEach((o,i)=>{const li=document.createElement('li');li.textContent=o.name;
    li.className=i===sel?'sel':'';li.onclick=()=>{sel=i;refresh();};ul.appendChild(li);});
  const o=objects[sel];
  for(const[key]of SLIDERS){const{inp,out}=sliderEls[key];inp.disabled=false;
    if(o){const v=key.startsWith('pos')?o.pos[+key[3]]:key.startsWith('rot')?o.rot[+key[3]]:o[key];
      inp.value=v;out.value=Math.round(v*100)/100;}
    else out.value=Math.round((parseFloat(inp.value)||0)*100)/100;}
  if(o){$('#color').value=o.color;$('#wire').checked=o.wire;}
  if(o){$('#emissive').value=o.emissive||'#000000';$('#emissiveI').value=o.emissiveI||0;}status(document.body.classList.contains('bg-mode')&&!o?'Hintergrund-Modus: 3 Bilder wählen, ziehen oder zoomen.':(o?`${o.name} · ${o.g.idx.length/3|0} Dreiecke · ${o.material||'Standard'}`:'Kein Objekt'));autosave();pushHist();}
document.querySelectorAll('[data-add]').forEach(b=>b.onclick=()=>{
  addObject(NAMES[b.dataset.add],prim(b.dataset.add),b.dataset.add);});
$('#color').oninput=e=>{const o=objects[sel];if(o){o.color=e.target.value;o.dirty=true;autosave();}};$('#color').onchange=()=>pushHist();
$('#wire').onchange=e=>{const o=objects[sel];if(o){o.wire=e.target.checked;autosave();}};
$('#delBtn').onclick=()=>{if(sel>=0){objects.splice(sel,1);sel=Math.min(sel,objects.length-1);refresh();}};
$('#dupBtn').onclick=()=>{const o=objects[sel];if(!o)return;
  const c=addObject(o.name+' Kopie',o.g,o.kind);
  Object.assign(c,{pos:[o.pos[0]+.6,o.pos[1],o.pos[2]],rot:[...o.rot],scale:o.scale,
    color:o.color,metal:o.metal,rough:o.rough,wire:o.wire,emissive:o.emissive,emissiveI:o.emissiveI,material:o.material});refresh();};

/* ---------- Import: GLB / OBJ / STL / Projekt-JSON (alles lokal) ---------- */
function normalize(g){const p=g.pos;let mn=[1e9,1e9,1e9],mx=[-1e9,-1e9,-1e9];
  for(let i=0;i<p.length;i+=3)for(let k=0;k<3;k++){mn[k]=Math.min(mn[k],p[i+k]);mx[k]=Math.max(mx[k],p[i+k]);}
  const c=mn.map((v,k)=>(v+mx[k])/2),s=2.2/Math.max(...mx.map((v,k)=>v-mn[k]),1e-6);
  const np=new Float32Array(p.length);
  for(let i=0;i<p.length;i+=3)for(let k=0;k<3;k++)np[i+k]=(p[i+k]-c[k])*s;
  return geo(np,g.idx);}
function parseGLB(buf){const dv=new DataView(buf);
  if(dv.getUint32(0,true)!==0x46546C67)throw new Error('Keine GLB-Datei');
  let off=12,json=null,bin=null;
  while(off<buf.byteLength){const len=dv.getUint32(off,true),type=dv.getUint32(off+4,true);
    const chunk=buf.slice(off+8,off+8+len);
    if(type===0x4E4F534A)json=JSON.parse(new TextDecoder().decode(chunk));
    if(type===0x004E4942)bin=chunk;off+=8+len;}
  const acc=i=>{const a=json.accessors[i],bv=json.bufferViews[a.bufferView];
    const types={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16},n=types[a.type];
    const Arr={5120:Int8Array,5121:Uint8Array,5122:Int16Array,5123:Uint16Array,5125:Uint32Array,5126:Float32Array}[a.componentType];
    const stride=bv.byteStride||n*Arr.BYTES_PER_ELEMENT,start=(bv.byteOffset||0)+(a.byteOffset||0);
    const out=new Float32Array(a.count*n),src=new Arr(bin);
    const norm=a.normalized?(a.componentType===5121?1/255:a.componentType===5123?1/65535:1):1;
    for(let j=0;j<a.count;j++)for(let k=0;k<n;k++)
      out[j*n+k]=src[(start+j*stride)/Arr.BYTES_PER_ELEMENT+k]*norm;
    return out;};
  const imgBytes=ti=>{if(ti===undefined||!json.textures||!json.textures[ti])return null;
    const tx=json.textures[ti],src=tx.source!==undefined?tx.source:(tx.extensions&&tx.extensions.EXT_texture_webp&&tx.extensions.EXT_texture_webp.source);
    if(src===undefined||!json.images[src])return null;
    const im=json.images[src];
    if(im.bufferView===undefined)return null; // externe URI: nicht eingebettet
    const bv=json.bufferViews[im.bufferView];
    return{bytes:new Uint8Array(bin.slice(bv.byteOffset||0,(bv.byteOffset||0)+bv.byteLength)),
      mime:im.mimeType||'image/png'};};
  const nodeMat=nd=>{if(nd.matrix)return nd.matrix.slice();
    const t=nd.translation||[0,0,0],q=nd.rotation||[0,0,0,1],s=nd.scale||[1,1,1];
    const[x,y,z,w]=q;
    const r=[1-2*(y*y+z*z),2*(x*y+z*w),2*(x*z-y*w),0,2*(x*y-z*w),1-2*(x*x+z*z),2*(y*z+x*w),0,
             2*(x*z+y*w),2*(y*z-x*w),1-2*(x*x+y*y),0,0,0,0,1];
    let m=mul(r,[s[0],0,0,0,0,s[1],0,0,0,0,s[2],0,0,0,0,1]);
    m[12]=t[0];m[13]=t[1];m[14]=t[2];return m;};
  const out=[];
  const walk=(ni,parent,path)=>{const nd=json.nodes[ni],m=mul(parent,nodeMat(nd));const myPath=(path?path+'/':'')+(nd.name||('Node'+ni));
    if(nd.mesh!==undefined){const mesh=json.meshes[nd.mesh];
      mesh.primitives.forEach((pr,pi)=>{if(pr.mode!==undefined&&pr.mode!==4)return;
        const rawPos=acc(pr.attributes.POSITION),pos=new Float32Array(rawPos.length);
        for(let i=0;i<rawPos.length;i+=3){const[x,y,z]=[rawPos[i],rawPos[i+1],rawPos[i+2]];
          pos[i]=m[0]*x+m[4]*y+m[8]*z+m[12];pos[i+1]=m[1]*x+m[5]*y+m[9]*z+m[13];
          pos[i+2]=m[2]*x+m[6]*y+m[10]*z+m[14];}
        let idx;if(pr.indices!==undefined)idx=new Uint32Array(acc(pr.indices));
        else{idx=new Uint32Array(rawPos.length/3);for(let j=0;j<idx.length;j++)idx[j]=j;}
        const g=geo(pos,idx);
        if(pr.attributes.NORMAL!==undefined){const rn=acc(pr.attributes.NORMAL),nor=new Float32Array(rn.length);
          for(let i=0;i<rn.length;i+=3){const nx=m[0]*rn[i]+m[4]*rn[i+1]+m[8]*rn[i+2],
            ny=m[1]*rn[i]+m[5]*rn[i+1]+m[9]*rn[i+2],nz=m[2]*rn[i]+m[6]*rn[i+1]+m[10]*rn[i+2],
            l=Math.hypot(nx,ny,nz)||1;nor[i]=nx/l;nor[i+1]=ny/l;nor[i+2]=nz/l;}
          g.nor=nor;}
        if(pr.attributes.TEXCOORD_0!==undefined)g.uv=acc(pr.attributes.TEXCOORD_0);
        const mat=(json.materials||[])[pr.material]||{},pbr=mat.pbrMetallicRoughness||{};
        const tex={base:imgBytes(pbr.baseColorTexture&&pbr.baseColorTexture.index),
          mr:imgBytes(pbr.metallicRoughnessTexture&&pbr.metallicRoughnessTexture.index),
          normal:imgBytes(mat.normalTexture&&mat.normalTexture.index),
          ao:imgBytes(mat.occlusionTexture&&mat.occlusionTexture.index),
          emissiveTex:imgBytes(mat.emissiveTexture&&mat.emissiveTexture.index),
          doubleSided:!!mat.doubleSided,alphaMode:mat.alphaMode||'OPAQUE',alphaCutoff:mat.alphaCutoff};
        const bf=pbr.baseColorFactor||[1,1,1,1],ef=mat.emissiveFactor||[0,0,0];
        const hex=v=>'#'+v.slice(0,3).map(c=>Math.round(Math.max(0,Math.min(1,c))*255).toString(16).padStart(2,'0')).join('');
        out.push({nodePath:myPath,name:(nd.name||mesh.name||'GLB')+(mesh.primitives.length>1?' '+(pi+1):''),g,tex,
          color:tex.base?'#ffffff':hex(bf),baseFactor:bf,
          metal:pbr.metallicFactor!==undefined?pbr.metallicFactor:1,
          rough:pbr.roughnessFactor!==undefined?pbr.roughnessFactor:1,
          emissive:hex(ef),emissiveI:Math.max(...ef,0),
          material:mat.name||'Original (GLB)'});});}
    for(const c of nd.children||[])walk(c,m,myPath);};
  const scene=json.scenes[json.scene||0];
  for(const ni of scene.nodes)walk(ni,I4(),'');
  if(!out.length)throw new Error('GLB ohne Dreiecks-Mesh');
  // Gemeinsam einpassen (Originalgeometrie bleibt, nur Objekt-Skala/Position)
  let mn=[1e9,1e9,1e9],mx=[-1e9,-1e9,-1e9];
  for(const o of out)for(let i=0;i<o.g.pos.length;i+=3)for(let k=0;k<3;k++){
    mn[k]=Math.min(mn[k],o.g.pos[i+k]);mx[k]=Math.max(mx[k],o.g.pos[i+k]);}
  const size=Math.max(...mx.map((v,k)=>v-mn[k]),1e-6),fit=2.6/size;
  const c=mn.map((v,k)=>(v+mx[k])/2);
  for(const o of out){o.fitScale=fit;o.fitPos=c.map(v=>-v*fit);
    o.hasSkin=(json.skins||[]).length>0;o.animCount=(json.animations||[]).length;}
  out.hasSkin=(json.skins||[]).length>0;out.animCount=(json.animations||[]).length;
  out.nodeCount=(json.nodes||[]).length;return out;}
function parseOBJ(text){const V=[],P=[],I=[];
  for(const line of text.split('\n')){const t=line.trim().split(/\s+/);
    if(t[0]==='v')V.push([+t[1],+t[2],+t[3]]);
    else if(t[0]==='f'){const f=t.slice(1).map(s=>{let i=parseInt(s.split('/')[0]);
      return i<0?V.length+i:i-1;});
      for(let j=1;j<f.length-1;j++)for(const k of[f[0],f[j],f[j+1]]){P.push(...V[k]);I.push(P.length/3-1);}}}
  if(!P.length)throw new Error('OBJ ohne Flächen');return normalize(geo(P,I));}
function parseSTL(buf){const dv=new DataView(buf),P=[],I=[];
  const tri=(a,b,c)=>{for(const v of[a,b,c]){P.push(...v);I.push(P.length/3-1);}};
  if(buf.byteLength>=84&&84+dv.getUint32(80,true)*50===buf.byteLength){
    const n=dv.getUint32(80,true);
    for(let i=0;i<n;i++){const o=84+i*50,v=[];
      for(let k=0;k<3;k++)v.push([dv.getFloat32(o+12+k*12,true),
        dv.getFloat32(o+16+k*12,true),dv.getFloat32(o+20+k*12,true)]);tri(...v);}}
  else{const vs=[...new TextDecoder().decode(buf).matchAll(/vertex\s+([\d.eE+-]+)\s+([\d.eE+-]+)\s+([\d.eE+-]+)/g)]
      .map(m=>[+m[1],+m[2],+m[3]]);
    for(let i=0;i+2<vs.length;i+=3)tri(vs[i],vs[i+1],vs[i+2]);}
  if(!P.length)throw new Error('STL leer');return normalize(geo(P,I));}
$('#openFile').onchange=async e=>{const f=e.target.files[0];if(!f)return;
  try{const ext=f.name.split('.').pop().toLowerCase();
    if(ext==='json'){loadProject(JSON.parse(await f.text()));status('Projekt geladen: '+f.name);}
    else if(ext==='glb'){importGLBBuffer(await f.arrayBuffer(),f.name);}
    else{const g=ext==='obj'?parseOBJ(await f.text()):parseSTL(await f.arrayBuffer());
      addObject(f.name.replace(/\.[^.]+$/,''),g);status('Importiert (lokal): '+f.name);}}
  catch(err){status('Fehler: '+err.message);}e.target.value='';};

function importGLBBuffer(buf,fileName){
  const parts=parseGLB(buf);
  const origId='orig'+(texSeq++);texRegistry[origId]={originalGLB:new Uint8Array(buf),
    hasSkin:parts.hasSkin,animCount:parts.animCount,nodeCount:parts.nodeCount,fileName};
  for(const part of parts){const o=addObject(part.name,part.g);
    const texId='tex'+(texSeq++);texRegistry[texId]=part.tex;
    Object.assign(o,{pos:part.fitPos,scale:part.fitScale,color:part.color,
      baseFactor:part.baseFactor,metal:part.metal,rough:part.rough,
      emissive:part.emissive,emissiveI:part.emissiveI,material:part.material,
      tex:part.tex,texId,nodePath:part.nodePath,origId,dirty:false});}
  sel=objects.length-parts.length;refresh();
  status(`GLB importiert: ${parts.length} Teil(e), Originaltexturen/PBR/Transparenz erhalten (${fileName})`+
    (parts.hasSkin||parts.animCount?` · ⚠ Skelett/Animationen (${parts.animCount}) werden in Vorschau nicht abgespielt; unverändert exportiert bleibt Original-GLB byte-identisch, nach Bearbeitung gehen sie verloren.`:'')+
    ` · Hierarchie: ${parts.nodeCount} Nodes (Transformationen erhalten, Export als Gruppe).`);
  return parts;}

/* ---------- Export / Projekt ---------- */
function exportOBJ(){let out='# Kayo 3D Studio\n',base=1;
  for(const o of objects){const m=model(o);out+=`o ${o.name}\n`;
    for(let i=0;i<o.g.pos.length;i+=3){const[x,y,z]=[o.g.pos[i],o.g.pos[i+1],o.g.pos[i+2]];
      out+=`v ${(m[0]*x+m[4]*y+m[8]*z+m[12]).toFixed(5)} ${(m[1]*x+m[5]*y+m[9]*z+m[13]).toFixed(5)} ${(m[2]*x+m[6]*y+m[10]*z+m[14]).toFixed(5)}\n`;}
    for(let i=0;i<o.g.idx.length;i+=3)
      out+=`f ${base+o.g.idx[i]} ${base+o.g.idx[i+1]} ${base+o.g.idx[i+2]}\n`;
    base+=o.g.pos.length/3;}
  return out;}
function download(name,content,type){const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([content],{type}));a.download=name;a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),4000);}
$('#exportBtn').onclick=()=>{download('kayo-3d-studio.obj',exportOBJ(),'text/plain');
  status('OBJ exportiert (lokal).');};
function projectJSON(){return{app:'kayo-3d-studio',version:1,objects:objects.map(o=>({
  name:o.name,kind:o.kind,pos:o.pos,rot:o.rot,scale:o.scale,color:o.color,
  metal:o.metal,rough:o.rough,wire:o.wire,emissive:o.emissive,emissiveI:o.emissiveI,material:o.material,texId:o.texId||null,baseFactor:o.baseFactor||null,
  geometry:o.kind?null:{pos:[...o.g.pos],nor:[...o.g.nor],uv:o.g.uv?[...o.g.uv]:null,idx:[...o.g.idx]}}))};}
function loadProject(p){objects=[];sel=-1;
  for(const s of p.objects||[]){let g;if(s.kind)g=prim(s.kind);else{g=geo(s.geometry.pos,s.geometry.idx);
      if(s.geometry.nor)g.nor=new Float32Array(s.geometry.nor);
      if(s.geometry.uv)g.uv=new Float32Array(s.geometry.uv);}
    const o=addObject(s.name,g,s.kind);
    Object.assign(o,{pos:s.pos,rot:s.rot,scale:s.scale,color:s.color,
      metal:s.metal,rough:s.rough,wire:s.wire,emissive:s.emissive||'#000000',emissiveI:s.emissiveI||0,material:s.material||'Standard',texId:s.texId||null,tex:s.texId?texRegistry[s.texId]||null:null,baseFactor:s.baseFactor||null});}
  sel=objects.length?0:-1;refresh();}
$('#saveBtn').onclick=()=>download('kayo-projekt.json',JSON.stringify(projectJSON()),'application/json');
let saveTimer=0;
function autosave(){if(!startDone)return;clearTimeout(saveTimer);saveTimer=setTimeout(()=>{
  try{const j=projectJSON();j.savedAt=new Date().toISOString();
    localStorage.setItem('kayo3d-project',JSON.stringify(j));
    localStorage.setItem('kayo3d-project-meta',JSON.stringify({savedAt:j.savedAt,names:objects.map(o=>o.name)}));
  }catch(_){/* zu groß: nur Datei-Export, letztes Projekt bleibt */}},400);}

/* ---------- Generator Bild→3D (Etappe 2): nur auf Klick, Kostenwarnung ---------- */
let genFile=null,genPreviewUrl=null,genAbort=null,genResultBlob=null,genResultName='kayo-generator.glb';
$('#gpuUrl').value=localStorage.getItem('kayo3d-gpu')||'';
$('#genApiName').value=localStorage.getItem('kayo3d-gen-api')||'';
function genState(t){$('#gpuState').textContent=t;}
function genRefresh(keepState){
  const ok=!!genFile&&!!$('#gpuUrl').value.trim()&&!genAbort;
  $('#gpuSend').disabled=!ok;
  $('#genCancel').hidden=!genAbort;
  $('#genProgress').hidden=!genAbort;
  if(!genAbort&&!keepState)genState(!genFile?'Bitte Bild auswählen.':!$('#gpuUrl').value.trim()?
    'Bild bereit. Bitte Server-URL eintragen.':'Bereit. Generieren startet den Job auf deinem Server (deine Kosten).');}
$('#gpuUrl').addEventListener('input',()=>{localStorage.setItem('kayo3d-gpu',$('#gpuUrl').value.trim());genRefresh();});
$('#genApiName').addEventListener('input',()=>localStorage.setItem('kayo3d-gen-api',$('#genApiName').value.trim()));
$('#genImage').onchange=e=>{const f=e.target.files[0];e.target.value='';if(!f)return;
  if(!/image\/(png|jpeg|webp)/.test(f.type)&&!/\.(png|jpe?g|webp)$/i.test(f.name)){
    genState('Bitte PNG, JPG oder WebP wählen.');return;}
  if(f.size>25*1024*1024){genState('Bild zu groß (max. 25 MB).');return;}
  genFile=f;if(genPreviewUrl)URL.revokeObjectURL(genPreviewUrl);
  genPreviewUrl=URL.createObjectURL(f);$('#genPreview').src=genPreviewUrl;
  $('#genImageName').textContent=f.name+' · '+(f.size/1024).toFixed(0)+' KB';
  $('#genPreviewWrap').hidden=false;genRefresh();};
$('#genImageRemove').onclick=()=>{genFile=null;$('#genPreviewWrap').hidden=true;
  if(genPreviewUrl){URL.revokeObjectURL(genPreviewUrl);genPreviewUrl=null;}genRefresh();};
$('#gpuTest').onclick=async()=>{
  let base;try{base=KayoGenerator.normBase($('#gpuUrl').value);}
  catch(e){genState(e.message);return;}
  localStorage.setItem('kayo3d-gpu',base);$('#gpuUrl').value=base;
  genState('Prüfe Verbindung … (nur Lesen, kein Job, keine Generierung)');
  try{const d=await KayoGenerator.discover(fetch,base);
    const ep=KayoGenerator.chooseEndpoint(d.endpoints,$('#genApiName').value.trim());
    genState(ep?'✅ Server erreichbar. Generator-Endpunkt: /'+ep.name+'. Bild wählen und generieren.':
      '⚠ Server erreichbar, aber kein Generator-Endpunkt erkannt. API-Namen unter „Erweitert“ eintragen.');
  }catch(e){
    try{await fetch(base,{method:'GET',mode:'no-cors',cache:'no-store'});
      genState('⚠ Server antwortet, aber API nicht lesbar (CORS oder kein Gradio). Generieren kann so scheitern – Gradio-Link mit CORS nötig.');
    }catch(_){genState('❌ Nicht erreichbar. Läuft der Server, stimmt die URL? Es wurde nichts gestartet.');}}
  genRefresh(true);};
$('#genCancel').onclick=()=>{if(genAbort){genAbort.abort();
  genState('Abgebrochen. Hinweis: Ein schon laufender Server-Job kann noch weiterlaufen und Kosten verursachen – Server ggf. selbst stoppen.');}};
$('#genDownload').onclick=()=>{if(genResultBlob)download(genResultName,genResultBlob,'model/gltf-binary');};
$('#gpuSend').onclick=async()=>{
  if(!genFile||genAbort)return;
  let base;try{base=KayoGenerator.normBase($('#gpuUrl').value);}
  catch(e){genState(e.message);return;}
  if(!confirm('3D generieren?\n\nDer Job läuft auf deinem GPU-Server und kann Kosten verursachen. Nichts wird automatisch gestartet oder verlängert.'))return;
  genAbort=new AbortController();genResultBlob=null;$('#genDownload').hidden=true;$('#genRaw').hidden=true;genRefresh();
  try{
    const r=await KayoGenerator.run(fetch,base,genFile,
      {apiName:$('#genApiName').value.trim(),signal:genAbort.signal,onStatus:genState});
    if(!r.glbUrl){$('#genRaw').hidden=false;
      $('#genRaw').textContent='⚠ Ergebnis ohne GLB-Link. Roh-Ergebnis: '+JSON.stringify(r.result).slice(0,500);
      genState('Fertig, aber kein GLB im Ergebnis gefunden. Roh-Ergebnis unten – bitte Screenshot an Pamuk.');
      return;}
    genState('Fertig! GLB wird heruntergeladen und importiert …');
    const resp=await fetch(r.glbUrl,{cache:'no-store',signal:genAbort.signal});
    if(!resp.ok)throw new Error('GLB-Download Fehler '+resp.status);
    const buf=await resp.arrayBuffer();
    genResultBlob=new Blob([buf],{type:'model/gltf-binary'});
    genResultName='kayo-generator-'+new Date().toISOString().slice(0,19).replace(/[:T]/g,'-')+'.glb';
    $('#genDownload').hidden=false;
    $('#genRaw').hidden=false;$('#genRaw').innerHTML='Ergebnis: <a href="'+r.glbUrl+'" target="_blank" rel="noopener">GLB-Link öffnen</a>';
    importGLBBuffer(buf,genResultName);
    genState('✅ Fertig! Modell ist im Editor. Mit „Ergebnis-GLB herunterladen“ kannst du es speichern.');
    if(document.body.classList.contains('panel-hidden')===false&&innerWidth<=820)
      document.body.classList.add('panel-hidden');
  }catch(e){
    genState(e&&e.name==='AbortError'?'Abgebrochen. Server-Job kann noch laufen – ggf. Server selbst stoppen.':
      '❌ Fehler: '+(e.message||e)+' Es wurde kein neuer Server gestartet.');
  }finally{genAbort=null;genRefresh(true);
    if(genResultBlob)genState('✅ Fertig! Modell ist im Editor. Ergebnis-GLB unten herunterladbar.');}};
genRefresh();

/* ---------- Artwork-Integration (optional, postMessage) ---------- */
$('#sendArtwork').onclick=()=>{const msg={type:'kayo3d:project',project:projectJSON(),obj:exportOBJ()};
  if(window.parent!==window){window.parent.postMessage(msg,'*');status('An Artwork gesendet.');}
  else status('Eigenständig geöffnet – kein Artwork-Fenster. Projekt über 💾 speichern.');};
addEventListener('message',e=>{const d=e.data||{};
  if(d.type==='kayo3d:load'&&d.project)loadProject(d.project);});


/* ---------- Etappe 1: Materialbibliothek, Editor, QC, GLB-PBR-Export ---------- */
const MATERIALS={
 Standard:{color:'#37c8ff',metal:.15,rough:.45,emissive:'#000000',emissiveI:0,pattern:'plain'},
 Metall:{color:'#b8c4d4',metal:.95,rough:.28,emissive:'#000000',emissiveI:0,pattern:'brushed'},
 Gold:{color:'#d8a928',metal:1,rough:.24,emissive:'#000000',emissiveI:0,pattern:'brushed'},
 Stein:{color:'#8a8d90',metal:0,rough:.92,emissive:'#000000',emissiveI:0,pattern:'noise'},
 Holz:{color:'#8a5a33',metal:0,rough:.78,emissive:'#000000',emissiveI:0,pattern:'wood'},
 Haut:{color:'#c98d64',metal:0,rough:.62,emissive:'#000000',emissiveI:0,pattern:'noise'},
 Fell:{color:'#6b4a2f',metal:0,rough:.95,emissive:'#000000',emissiveI:0,pattern:'fur'},
 Schuppen:{color:'#2e9e6b',metal:.25,rough:.5,emissive:'#000000',emissiveI:0,pattern:'scales'},
 Neon:{color:'#12333d',metal:.1,rough:.35,emissive:'#00e5ff',emissiveI:1.2,pattern:'plain'},
 Kristall:{color:'#7fd8ff',metal:.1,rough:.18,emissive:'#2266aa',emissiveI:.35,pattern:'noise'}};
for(const name of Object.keys(MATERIALS)){const b=document.createElement('button');b.textContent=name;
 b.onclick=()=>{const o=objects[sel];if(!o){status('Erst Objekt auswählen.');return;}
  Object.assign(o,MATERIALS[name],{material:name});refresh();status('Material: '+name);};
 $('#matLib').appendChild(b);}
$('#emissive').oninput=e=>{const o=objects[sel];if(o){o.emissive=e.target.value;autosave();}};
$('#emissive').onchange=()=>pushHist();
$('#emissiveI').oninput=e=>{const o=objects[sel];if(o){o.emissiveI=parseFloat(e.target.value);autosave();}};
$('#emissiveI').onchange=()=>pushHist();
$('#undoBtn').onclick=()=>{if(undoStack.length<2)return;redoStack.push(undoStack.pop());restoreHist(undoStack[undoStack.length-1]);status('Rückgängig.');};
$('#redoBtn').onclick=()=>{if(!redoStack.length)return;const s=redoStack.pop();undoStack.push(s);restoreHist(s);status('Wiederholt.');};
addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();e.shiftKey?$('#redoBtn').click():$('#undoBtn').click();}
 if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='y'){e.preventDefault();$('#redoBtn').click();}});
$('#centerBtn').onclick=()=>{const o=objects[sel];if(o){o.pos=[0,0,0];refresh();}};
$('#groundBtn').onclick=()=>{const o=objects[sel];if(!o)return;let mn=1e9;for(let i=1;i<o.g.pos.length;i+=3)mn=Math.min(mn,o.g.pos[i]);o.pos[1]=-mn*o.scale;refresh();};
$('#mirrorBtn').onclick=()=>{const o=objects[sel];if(!o)return;const pos=new Float32Array(o.g.pos);
 for(let i=0;i<pos.length;i+=3)pos[i]*=-1;const idx=new Uint32Array(o.g.idx);
 for(let i=0;i<idx.length;i+=3){const t=idx[i+1];idx[i+1]=idx[i+2];idx[i+2]=t;}
 o.g=geo(pos,idx);o.kind=null;o.bufs=null;refresh();status('Gespiegelt (X), Winding korrigiert.');};
$('#smoothBtn').onclick=()=>{const o=objects[sel];if(!o)return;o.g.nor=normals(o.g.pos,o.g.idx);o.bufs=null;refresh();status('Normalen neu berechnet.');};
function qc(){const lines=[];let tris=0,verts=0,deg=0,nan=0,nonUnit=0;
 for(const o of objects){tris+=o.g.idx.length/3;verts+=o.g.pos.length/3;
  for(const v of o.g.pos)if(!Number.isFinite(v))nan++;
  for(let i=0;i<o.g.nor.length;i+=3){const l=Math.hypot(o.g.nor[i],o.g.nor[i+1],o.g.nor[i+2]);if(Math.abs(l-1)>.05)nonUnit++;}
  const p=o.g.pos,ix=o.g.idx;for(let i=0;i<ix.length;i+=3){const[a,b,c]=[ix[i]*3,ix[i+1]*3,ix[i+2]*3];
   const ux=p[b]-p[a],uy=p[b+1]-p[a+1],uz=p[b+2]-p[a+2],vx=p[c]-p[a],vy=p[c+1]-p[a+1],vz=p[c+2]-p[a+2];
   if(Math.hypot(uy*vz-uz*vy,uz*vx-ux*vz,ux*vy-uy*vx)<1e-10)deg++;}}
 lines.push(`Objekte ${objects.length} · Dreiecke ${tris} · Vertices ${verts}`);
 lines.push(objects.some(o=>o.tex&&o.tex.base)?'UV + Originaltexturen/PBR vorhanden (GLB)':'UV vorhanden (prozedural) · PBR-Texturen werden erzeugt');
 lines.push(deg?`⚠ ${deg} entartete Dreiecke`:'✓ Keine entarteten Dreiecke');
 lines.push(nan?`⚠ ${nan} ungültige Koordinaten`:'✓ Koordinaten gültig');
 lines.push(nonUnit?`⚠ ${nonUnit} Normalen nicht normiert (Glätten drücken)`:'✓ Normalen normiert');
 const imp=objects.filter(o=>o.origId);
 if(imp.length)lines.push(`Import: Hierarchie-Pfade ${imp.map(o=>o.nodePath).join(', ')}`);
 if(objects.some(o=>o.tex&&o.tex.alphaMode&&o.tex.alphaMode!=='OPAQUE'))lines.push('Transparenz: alphaMode/alphaCutoff erhalten');
 lines.push(tris>300000?'⚠ >300k Dreiecke: Android/Godot ggf. reduzieren (LOD nächste Etappe)':'✓ Dreieckzahl Android-tauglich (Richtwert)');
 return lines.join('\n');}
$('#qcBtn').onclick=()=>{$('#qcOut').innerText=qc();status('Qualitätskontrolle fertig.');};
/* Prozedurale PBR-Texturen als PNG (Canvas), deterministisch */
function texPNG(kind,base,rough,metal){const S=256,cv2=document.createElement('canvas');cv2.width=cv2.height=S;
 const x=cv2.getContext('2d'),img=x.createImageData(S,S);let seed=42;
 const rnd=()=>{seed=(seed*1103515245+12345)&0x7fffffff;return seed/0x7fffffff;};
 const noise=new Float32Array(S*S);for(let i=0;i<noise.length;i++)noise[i]=rnd();
 const bc=parseInt(base.slice(1),16),br=bc>>16&255,bg=bc>>8&255,bb=bc&255;
 for(let j=0;j<S;j++)for(let i=0;i<S;i++){const k=(j*S+i)*4;let f=1;
  const pat=(MATERIALS[arguments[4]]||{}).pattern||'noise';
  if(pat==='wood')f=.82+.28*Math.abs(Math.sin((i+noise[j*S+i]*18)*.22));
  else if(pat==='scales')f=.78+.35*(((i>>4)+(j>>4))%2);
  else if(pat==='fur')f=.75+.45*noise[j*S+((i+j)%S)];
  else if(pat==='brushed')f=.92+.14*noise[j*S+i%8];
  else if(pat==='plain')f=.97+.05*noise[j*S+i];
  else f=.8+.4*noise[j*S+i];
  if(kind==='base'){img.data[k]=Math.min(255,br*f);img.data[k+1]=Math.min(255,bg*f);img.data[k+2]=Math.min(255,bb*f);}
  else if(kind==='normal'){const dx=(noise[j*S+((i+1)%S)]-noise[j*S+i])*90,dy=(noise[((j+1)%S)*S+i]-noise[j*S+i])*90;
   img.data[k]=128+dx;img.data[k+1]=128+dy;img.data[k+2]=235;}
  else if(kind==='mr'){img.data[k]=255;img.data[k+1]=Math.round(255*rough*(0.85+0.3*noise[j*S+i]));img.data[k+2]=Math.round(255*metal);}
  else{const ao=Math.round(255*(0.72+0.28*noise[j*S+i]));img.data[k]=ao;img.data[k+1]=ao;img.data[k+2]=ao;}
  img.data[k+3]=255;}
 x.putImageData(img,0,0);
 const bin=atob(cv2.toDataURL('image/png').split(',')[1]),out=new Uint8Array(bin.length);
 for(let i=0;i<bin.length;i++)out[i]=bin.charCodeAt(i);return out;}
function exportGLB(){const origIds=[...new Set(objects.map(o=>o.origId).filter(Boolean))];
 if(objects.length&&origIds.length===1&&objects.every(o=>o.origId===origIds[0]&&!o.dirty)){
   const rec=texRegistry[origIds[0]];
   if(rec&&(rec.hasSkin||rec.animCount))return rec.originalGLB.slice();}
 const chunks=[],views=[],accessors=[],meshes=[],materials=[],nodes=[],images=[],textures=[];
 let offset=0;const pad4=n=>(4-(n%4))%4;
 function addView(data,target){const bytes=data instanceof Uint8Array?data:new Uint8Array(data.buffer,data.byteOffset,data.byteLength);
  const start=offset;chunks.push(bytes);offset+=bytes.length;const pd=pad4(bytes.length);
  if(pd){chunks.push(new Uint8Array(pd));offset+=pd;}
  views.push(target?{buffer:0,byteOffset:start,byteLength:bytes.length,target}:{buffer:0,byteOffset:start,byteLength:bytes.length});
  return views.length-1;}
 function addAcc(view,comp,type,count,min,max){const a={bufferView:view,componentType:comp,count,type};
  if(min)a.min=min;if(max)a.max=max;accessors.push(a);return accessors.length-1;}
 function addTex(png,mime){const v=addView(png);images.push({bufferView:v,mimeType:mime||'image/png'});
  textures.push({source:images.length-1,sampler:0});return textures.length-1;}
 for(const o of objects){const m=model(o),pos=new Float32Array(o.g.pos.length),nor=new Float32Array(o.g.nor.length);
  for(let i=0;i<o.g.pos.length;i+=3){const[x,y,z]=[o.g.pos[i],o.g.pos[i+1],o.g.pos[i+2]];
   pos[i]=m[0]*x+m[4]*y+m[8]*z+m[12];pos[i+1]=m[1]*x+m[5]*y+m[9]*z+m[13];pos[i+2]=m[2]*x+m[6]*y+m[10]*z+m[14];
   const nx=m[0]*o.g.nor[i]+m[4]*o.g.nor[i+1]+m[8]*o.g.nor[i+2],
         ny=m[1]*o.g.nor[i]+m[5]*o.g.nor[i+1]+m[9]*o.g.nor[i+2],
         nz=m[2]*o.g.nor[i]+m[6]*o.g.nor[i+1]+m[10]*o.g.nor[i+2],l=Math.hypot(nx,ny,nz)||1;
   nor[i]=nx/l;nor[i+1]=ny/l;nor[i+2]=nz/l;}
  const mn=[1e9,1e9,1e9],mx=[-1e9,-1e9,-1e9];
  for(let i=0;i<pos.length;i+=3)for(let k=0;k<3;k++){mn[k]=Math.min(mn[k],pos[i+k]);mx[k]=Math.max(mx[k],pos[i+k]);}
  const uv=o.g.uv||new Float32Array(pos.length/3*2);
  const aPos=addAcc(addView(pos,34962),5126,'VEC3',pos.length/3,mn,mx);
  const aNor=addAcc(addView(nor,34962),5126,'VEC3',nor.length/3);
  const aUv=addAcc(addView(uv,34962),5126,'VEC2',uv.length/2);
  const aIdx=addAcc(addView(new Uint32Array(o.g.idx),34963),5125,'SCALAR',o.g.idx.length);
  const matName=o.material||'Standard';
  const ec=parseInt((o.emissive||'#000000').slice(1),16),ei=o.emissiveI||0;
  const emisF=[(ec>>16&255)/255*ei,(ec>>8&255)/255*ei,(ec&255)/255*ei];
  if(o.tex&&(o.tex.base||o.tex.mr||o.tex.normal||o.tex.ao)){
    // Originaltexturen byte-identisch wieder einbetten
    const pbr={metallicFactor:o.metal,roughnessFactor:o.rough};
    if(o.baseFactor)pbr.baseColorFactor=o.baseFactor;
    if(o.tex.base)pbr.baseColorTexture={index:addTex(o.tex.base.bytes,o.tex.base.mime)};
    if(o.tex.mr)pbr.metallicRoughnessTexture={index:addTex(o.tex.mr.bytes,o.tex.mr.mime)};
    const mat={name:matName,pbrMetallicRoughness:pbr,emissiveFactor:emisF,
      doubleSided:!!o.tex.doubleSided,alphaMode:o.tex.alphaMode||'OPAQUE'};
    if(o.tex.normal)mat.normalTexture={index:addTex(o.tex.normal.bytes,o.tex.normal.mime)};
    if(o.tex.ao)mat.occlusionTexture={index:addTex(o.tex.ao.bytes,o.tex.ao.mime)};
    if(o.tex.emissiveTex)mat.emissiveTexture={index:addTex(o.tex.emissiveTex.bytes,o.tex.emissiveTex.mime)};
    materials.push(mat);
  }else{
    const tBase=addTex(texPNG('base',o.color,o.rough,o.metal,matName));
    const tNorm=addTex(texPNG('normal',o.color,o.rough,o.metal,matName));
    const tMr=addTex(texPNG('mr',o.color,o.rough,o.metal,matName));
    const tAo=addTex(texPNG('ao',o.color,o.rough,o.metal,matName));
    materials.push({name:matName,pbrMetallicRoughness:{baseColorTexture:{index:tBase},
      metallicRoughnessTexture:{index:tMr},metallicFactor:1,roughnessFactor:1},
      normalTexture:{index:tNorm},occlusionTexture:{index:tAo},emissiveFactor:emisF});
  }
  meshes.push({name:o.name,primitives:[{attributes:{POSITION:aPos,NORMAL:aNor,TEXCOORD_0:aUv},
    indices:aIdx,material:materials.length-1,mode:4}]});
  nodes.push({name:o.nodePath||o.name,mesh:meshes.length-1});}
 const binLen=offset,bin=new Uint8Array(binLen);let at=0;
 for(const c of chunks){bin.set(c,at);at+=c.length;}
 const gltf={asset:{version:'2.0',generator:'Kayo 3D Studio Etappe 1'},scene:0,
  scenes:[{nodes:[nodes.length]}],nodes:[...nodes,{name:objects[0]&&objects[0].origId?'Import-Gruppe':'Kayo Szene',children:nodes.map((_,i)=>i)}],meshes,materials,accessors,bufferViews:views,
  buffers:[{byteLength:binLen}],images,textures,
  samplers:[{magFilter:9729,minFilter:9987,wrapS:10497,wrapT:10497}]};
 if(images.some(i=>i.mimeType==='image/webp')){gltf.extensionsUsed=['EXT_texture_webp'];
  textures.forEach((t,i)=>{if(images[i].mimeType==='image/webp'){t.extensions={EXT_texture_webp:{source:i}};delete t.source;}});}
 const json=new TextEncoder().encode(JSON.stringify(gltf));
 const jPad=pad4(json.length),total=12+8+json.length+jPad+8+binLen;
 const out=new Uint8Array(total),dv=new DataView(out.buffer);
 dv.setUint32(0,0x46546C67,true);dv.setUint32(4,2,true);dv.setUint32(8,total,true);
 dv.setUint32(12,json.length+jPad,true);dv.setUint32(16,0x4E4F534A,true);
 out.set(json,20);for(let i=0;i<jPad;i++)out[20+json.length+i]=0x20;
 const bo=20+json.length+jPad;dv.setUint32(bo,binLen,true);dv.setUint32(bo+4,0x004E4942,true);
 out.set(bin,bo+8);return out;}
$('#exportGlbBtn').onclick=()=>{try{download('kayo-3d-studio.glb',exportGLB(),'model/gltf-binary');
  status('GLB exportiert: PBR-Texturen eingebettet. '+qc().split('\n')[0]);}
 catch(err){status('GLB-Fehler: '+err.message);}};

/* ---------- Start ---------- */
/* v1.3.2 Startbildschirm: leer starten, letztes Projekt erst auf Auswahl laden.
   Keine Würfel/Kugel als Startobjekte. */
if(new URLSearchParams(location.search).get('embed')==='1'||new URLSearchParams(location.search).get('start')==='0')startDone=true;
refresh();
function showSection(id){document.body.classList.remove('panel-hidden');
  const h=document.getElementById(id);if(!h)return;h.classList.remove('closed');
  let n=h.nextElementSibling;while(n&&n.tagName!=='H2'){n.style.display='';n=n.nextElementSibling;}
  setTimeout(()=>h.scrollIntoView({behavior:'smooth',block:'start'}),60);}
window.KayoStudio={
  continueLast(){startDone=true;document.body.classList.remove('bg-mode');try{const saved=localStorage.getItem('kayo3d-project');
      if(saved){loadProject(JSON.parse(saved));status('Weiter geht es mit deinem letzten Projekt.');}
      else status('Kein letztes Projekt gespeichert.');}
    catch(_){status('Letztes Projekt konnte nicht geladen werden.');}},
  newScene(){startDone=true;document.body.classList.remove('bg-mode');objects=[];sel=-1;refresh();status('Neue leere Szene. Panel öffnen oder Datei öffnen. Ziehen/2 Finger bewegen den Hintergrund.');},
  openFile(){startDone=true;document.body.classList.remove('bg-mode');$('#openFile').click();},
  showGenerator(){startDone=true;document.body.classList.remove('bg-mode');showSection('genSection');status('Generator: Bild auswählen und Server-URL eintragen.');},
  showBackground(){startDone=true;document.body.classList.add('bg-mode');showSection('bgSection');if(window.KayoPanel)KayoPanel.setHidden(false,true);status('Hintergrund-Modus: Auto-Bewegung läuft. Pause unten rechts oder im Panel.');if(window.KayoParallax&&KayoParallax.setAuto)KayoParallax.setAuto(true);}
};
draw();

/* ---------- Vollbild (v1.2.0) ---------- */
(function(){const b=document.querySelector('#fullscreenBtn');if(!b)return;
 const sync=()=>{b.textContent=document.fullscreenElement?'⛶ Vollbild aus':'⛶ Vollbild';};
 document.addEventListener('fullscreenchange',sync);sync();
 b.onclick=async()=>{try{
   if(document.fullscreenElement){await document.exitFullscreen();}
   else{const el=document.documentElement;
     if(el.requestFullscreen)await el.requestFullscreen();
     else if(el.webkitRequestFullscreen)el.webkitRequestFullscreen();
     else status('Vollbild hier nicht möglich – App installieren, dann Vollbild.');
     // Querformat versuchen (nur wo erlaubt, Fehler egal)
     try{if(screen.orientation&&screen.orientation.lock)await screen.orientation.lock('landscape');}catch(_){}}
 }catch(_){status('Vollbild blockiert – App installieren, dann Vollbild.');}sync();};})();

/* Einklappbare Abschnitte. Panel-Schalter liegt in start.js, damit er auch
   unabhängig vom Editor-Code immer funktioniert (v1.3.3). */
(()=>{document.querySelectorAll('aside h2').forEach(h=>{h.title='Ein-/ausklappen';h.onclick=()=>{const closed=h.classList.toggle('closed');let n=h.nextElementSibling;while(n&&n.tagName!=='H2'){n.style.display=closed?'none':'';n=n.nextElementSibling;}};});})();

/* Schriftgröße A-/A+ v1.2.2: sichtbar skalieren, Prozent zeigen, Auswahl speichern.
   Fix: index.html lädt app.js/style.css mit ?v=1.2.2, damit alter SW-Cache
   keine neue HTML-Seite mit alter app.js ohne A+-Handler mischen kann. */
(()=>{const steps=[0.8,0.9,1,1.1,1.25,1.4,1.55];
 const saved=parseFloat(localStorage.getItem('kayo3d-ui-scale'));
 let i=steps.findIndex(x=>Math.abs(x-saved)<0.001);
 if(i<0){ // alte v1.2.1-Werte (0.85/0.95/1.05/1.15/1.3) auf nächste Stufe abbilden
   if(isFinite(saved)){i=steps.reduce((best,x,j)=>Math.abs(x-saved)<=Math.abs(steps[best]-saved)?j:best,0);}
   else i=window.matchMedia('(min-width:700px)').matches?3:2;}
 const minus=document.getElementById('fontMinusBtn'),plus=document.getElementById('fontPlusBtn'),badge=document.getElementById('fontScaleBadge');
 const apply=(announce)=>{const scale=steps[i],pct=Math.round(scale*100);
  document.documentElement.style.fontSize=(16*scale)+'px';
  document.documentElement.style.setProperty('--kayo-ui-scale',String(scale));
  if(badge)badge.textContent=pct+' %';
  if(minus)minus.disabled=i<=0;
  if(plus)plus.disabled=i>=steps.length-1;
  try{localStorage.setItem('kayo3d-ui-scale',String(scale));}catch(_){}
  window.dispatchEvent(new Event('resize'));
  if(announce&&typeof status==='function')status('Schriftgröße '+pct+' %'+(i>=steps.length-1?' (Maximum)':i<=0?' (Minimum)':''));};
 if(minus)minus.addEventListener('click',()=>{if(i>0){i--;apply(true);}});
 if(plus)plus.addEventListener('click',()=>{if(i<steps.length-1){i++;apply(true);}});
 apply(false);})();
