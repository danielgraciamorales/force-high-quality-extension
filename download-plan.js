(() => {
const child=(n,k)=>Array.from(n.children).find(x=>x.localName===k);
const children=(n,k)=>Array.from(n.children).filter(x=>x.localName===k);
const duration=s=>{const m=/^PT(?:(\d+(?:\.\d+)?)H)?(?:(\d+(?:\.\d+)?)M)?(?:(\d+(?:\.\d+)?)S)?$/.exec(s||'');return m?3600*(+m[1]||0)+60*(+m[2]||0)+(+m[3]||0):0;};
function safeURL(s,base){const u=new URL(s,base);if(u.protocol!=='https:'||u.username||u.password||!/(^|\.)(fbcdn\.net|cdninstagram\.com|mediasetinfinity\.es|mitele\.es)$/.test(u.hostname))throw Error('Servidor multimedia no compatible: '+u.hostname);return u.href;}
function plan(item){
 if(item.url)return {label:'Archivo directo (formato original)',direct:safeURL(item.url,item.page),urls:[safeURL(item.url,item.page)]};
 const d=new DOMParser().parseFromString(item.xml,'application/xml');const root=d.documentElement;
 if(root.localName!=='MPD'||d.querySelector('parsererror'))throw Error('Manifiesto no válido');
 if(d.getElementsByTagNameNS('*','ContentProtection').length)throw Error('Contenido cifrado/protegido: descarga no disponible');
 const periods=children(root,'Period');if(root.getAttribute('type')!=='static'||periods.length!==1)throw Error('Solo vídeos estáticos con un periodo');
 const period=periods[0],secs=duration(period.getAttribute('duration')||root.getAttribute('mediaPresentationDuration'));
 const tracks=[];
 for(const type of ['video','audio']){
 const reps=[];
 for(const set of children(period,'AdaptationSet'))for(const r of children(set,'Representation')){
 const mime=r.getAttribute('mimeType')||set.getAttribute('mimeType')||'';
 if(set.getAttribute('contentType')!==type&&!mime.startsWith(type+'/'))continue;
 reps.push({r,set,w:+(r.getAttribute('width')||set.getAttribute('width')),h:+(r.getAttribute('height')||set.getAttribute('height')),b:+r.getAttribute('bandwidth')});}
 reps.sort((a,b)=>b.w*b.h-a.w*a.h||b.b-a.b);const t=reps[0];if(!t)continue;
 if(t.r.hasAttribute('dependencyId'))throw Error('Pista dependiente no compatible');
 let base=item.base;for(const n of [root,period,t.set,t.r]){const b=child(n,'BaseURL');if(b)base=new URL(b.textContent.trim(),base).href;}
 const template=child(t.r,'SegmentTemplate')||child(t.set,'SegmentTemplate')||child(period,'SegmentTemplate');
 const list=child(t.r,'SegmentList')||child(t.set,'SegmentList');const urls=[];
 const add=u=>{if(urls.length>=10000)throw Error('Demasiados fragmentos');urls.push(safeURL(u,base));};
 if(template){
 const scale=+(template.getAttribute('timescale')||1),offset=+(template.getAttribute('presentationTimeOffset')||0);let number=+(template.getAttribute('startNumber')||1);
 const replace=(s,time)=>s.replace(/\$\$/g,'\u0000').replace(/\$(RepresentationID|Bandwidth|Number|Time)(?:%0(\d+)d)?\$/g,(_,k,p)=>String({RepresentationID:t.r.id,Bandwidth:t.b,Number:number,Time:time}[k]).padStart(Math.min(20,+p||0),'0')).replace(/\u0000/g,'$');
 const init=template.getAttribute('initialization'),media=template.getAttribute('media');if(!init||!media)throw Error('Plantilla incompleta');add(replace(init,0));
 const timeline=child(template,'SegmentTimeline');
 if(timeline){let time=0;const ss=children(timeline,'S');for(let i=0;i<ss.length;i++){const s=ss[i];if(s.hasAttribute('t'))time=+s.getAttribute('t');const step=+s.getAttribute('d');let repeat=+(s.getAttribute('r')||0);if(!(step>0))throw Error('Duración de fragmento inválida');if(repeat<0){const end=ss[i+1]?.hasAttribute('t')?+ss[i+1].getAttribute('t'):secs*scale+offset;if(!(end>time))throw Error('Duración desconocida');repeat=Math.ceil((end-time)/step)-1;}if(repeat>10000)throw Error('Demasiados fragmentos');for(let j=0;j<=repeat;j++){add(replace(media,time));time+=step;number++;}}}
 else{const step=+template.getAttribute('duration');if(!(step>0&&secs>0))throw Error('Duración desconocida');for(let i=0;i<Math.ceil(secs*scale/step);i++){add(replace(media,i*step));number++;}}
 }else if(list){const init=child(list,'Initialization');if(!init||init.hasAttribute('range'))throw Error('Lista con rangos no compatible');add(init.getAttribute('sourceURL'));for(const s of children(list,'SegmentURL')){if(s.hasAttribute('mediaRange'))throw Error('Lista con rangos no compatible');add(s.getAttribute('media'));}}
 else{if(!child(t.r,'BaseURL')&&!child(t.set,'BaseURL'))throw Error('No hay archivo multimedia completo');add(base);}
 tracks.push({type,urls,w:t.w,h:t.h});
 }
 if(!tracks.some(t=>t.type==='video'))throw Error('Sin pista de vídeo');const v=tracks.find(t=>t.type==='video');
 return {label:`${v.w} × ${v.h} · ${Math.round(secs)} s · ${tracks.some(t=>t.type==='audio')?'vídeo y audio':'sin pista de audio separada'}`,tracks,urls:tracks.flatMap(t=>t.urls)};
}
window.downloadPlan={plan,safeURL};
})();
