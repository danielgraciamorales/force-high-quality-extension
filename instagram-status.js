(() => {
  const filtered = new Set();
  const cache = new WeakMap();
  let snapshot;
  function current() {
    const area = v => {
      const r=v.getBoundingClientRect();
      return Math.max(0,Math.min(innerWidth,r.right)-Math.max(0,r.left)) *
        Math.max(0,Math.min(innerHeight,r.bottom)-Math.max(0,r.top));
    };
    return [...document.querySelectorAll('video')].filter(v=>area(v)>0)
      .sort((a,b)=>Number(a.paused)-Number(b.paused)||area(b)-area(a))[0];
  }
  function parse(item) {
    if(cache.has(item)) return cache.get(item);
    const doc=new DOMParser().parseFromString(item.xml,'application/xml');
    const attr=doc.documentElement.getAttribute('mediaPresentationDuration') ||
      doc.querySelector('Period')?.getAttribute('duration');
    const m=/^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+(?:\.\d+)?)S)?$/.exec(attr);
    const seconds=m?3600*(+m[1]||0)+60*(+m[2]||0)+(+m[3]||0):0;
    const tracks=[...doc.getElementsByTagNameNS('*','Representation')].map(r=>({
      id:r.id,w:+r.getAttribute('width'),h:+r.getAttribute('height'),b:+r.getAttribute('bandwidth')
    })).filter(t=>t.w&&t.h).sort((a,b)=>b.w*b.h-a.w*a.h||b.b-a.b);
    const result={seconds,tracks};
    cache.set(item,result);
    return result;
  }
  window.addEventListener('message',e=>{
    if(e.origin!==location.origin||e.source!==window||e.data?.channel!=='ig-filter-result'||!Array.isArray(e.data.ids))return;
    for(const id of e.data.ids) if(typeof id==='string'&&id) filtered.add(id);
    while(filtered.size>100)filtered.delete(filtered.values().next().value);
  });
  function selection() {
    const video=current();
    const actual=video?.videoWidth?video.videoWidth+' × '+video.videoHeight:'Sin vídeo visible';
    const items=[...window.videoManifests.values()].reverse();
    const similar=items.filter(i=>{
      const {seconds,tracks}=parse(i);
      return seconds>0 && video && Math.abs(seconds-video.duration)<0.55 &&
        tracks.some(t=>t.w===video.videoWidth&&t.h===video.videoHeight);
    });
    const unique=new Map();
    for(const i of similar){
      const id=parse(i).tracks[0].id || i.xml;
      if(!unique.has(id))unique.set(id,i);
    }
    const candidate=unique.size===1?[...unique.values()][0]:null;
    const best=candidate && parse(candidate).tracks[0];
    const matched=!!best&&filtered.has(best.id)&&best.w===video.videoWidth&&best.h===video.videoHeight;
    const status=best?'Máximo estimado por duración y resolución: '+best.w+' × '+best.h+
      '. '+(matched?'La resolución coincide.':'No se ha confirmado la pista máxima en reproducción.'):
      'No se ha identificado un manifiesto único para el vídeo visible. Puede haber precargas.';
    const list=candidate?[{...candidate,match:'Coincidencia probable · '}]:
      items.filter(i=>i.page===location.href||similar.includes(i)).map(i=>({...i,match:'Sin verificar · '}));
    const direct=video && /^https:/.test(video.currentSrc) && !video.mediaKeys && !window.videoEncrypted(video)?
      [{url:video.currentSrc,page:location.href,match:'Vídeo visible · '}]:[];
    return {actual,status,matched,items:list,direct};
  }
  window.igCandidates=useSnapshot=>{
    const value=useSnapshot&&snapshot&&Date.now()-snapshot.time<15000?snapshot.value:selection();
    snapshot=null;
    return {items:value.items,direct:value.direct};
  };
  chrome.runtime.onMessage.addListener((m,s,reply)=>{
    if(s.id!==chrome.runtime.id)return;
    if(m.kind==='freezeVideo'){snapshot={time:Date.now(),value:selection()};reply(true);}
    if(m.kind==='status'){const {actual,status,matched}=selection();reply({actual,status,matched});}
  });
})();
