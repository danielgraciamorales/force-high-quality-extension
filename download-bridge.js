(() => {
  const items = new Map();
  const encrypted = new WeakMap();
  document.addEventListener("encrypted",e=>{if(e.target instanceof HTMLVideoElement) encrypted.set(e.target,e.target.currentSrc);},true);
  document.addEventListener("loadstart",e=>encrypted.delete(e.target),true);
  window.addEventListener('message', e => {
    const d=e.data;
    if(e.source!==window || e.origin!==location.origin || d?.channel!=='quality-download' || d.page!==location.href || typeof d.xml!=='string' || d.xml.length>2000000) return;
    const key=d.base+'|'+d.xml;
    items.delete(key);
    items.set(key,{xml:d.xml,base:d.base,page:d.page});
    while(items.size>12) items.delete(items.keys().next().value);
  });
  window.videoManifests=items;
  window.videoEncrypted=v=>encrypted.has(v)&&encrypted.get(v)===v.currentSrc;
  chrome.runtime.onMessage.addListener((m,s,reply)=>{
    if(s.id!==chrome.runtime.id || m?.kind!=='downloadCandidates') return;
    if(location.hostname==='www.instagram.com') { reply(window.igCandidates(true)); return; }
    const videos=Array.from(document.querySelectorAll('video'));
    const direct=videos.filter(v=>/^https:/.test(v.currentSrc) && !v.mediaKeys && !(encrypted.has(v) && encrypted.get(v)===v.currentSrc)).map(v=>({url:v.currentSrc,page:location.href}));
    reply({items:[...items.values()].filter(i=>i.page===location.href),direct});
  });
})();
