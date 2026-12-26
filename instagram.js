(() => {
  'use strict';
  const original = DOMParser.prototype.parseFromString;
  const ns = 'urn:mpeg:dash:schema:mpd:2011';
  let status = 'Esperando un manifiesto DASH. Si no cambia al reproducir, esta vía no es compatible.';
  const report = () => window.postMessage({channel:'ig-quality-status',status}, location.origin);
  window.addEventListener('message', e => { if(e.source===window && e.origin===location.origin && e.data?.channel==='ig-quality-query') report(); });
  DOMParser.prototype.parseFromString = function(...args) {
    const doc = Reflect.apply(original, this, args);
    try {
      const root = doc.documentElement;
      if(root?.localName !== 'MPD' || root.namespaceURI !== ns || root.getAttribute('type') !== 'static') return doc;
      window.postMessage({channel:"quality-download",xml:new XMLSerializer().serializeToString(doc),base:location.href,page:location.href},location.origin);
      const plans = [];
      for(const set of doc.getElementsByTagNameNS(ns,'AdaptationSet')) {
        const reps = Array.from(set.children).filter(n=>n.localName==='Representation');
        if(set.getAttribute('contentType')!=='video' && !reps.some(r=>(r.getAttribute('mimeType')||set.getAttribute('mimeType')||'').startsWith('video/'))) continue;
        const tracks = reps.map(r=>({r,w:Number(r.getAttribute('width')||set.getAttribute('width')),h:Number(r.getAttribute('height')||set.getAttribute('height')),b:Number(r.getAttribute('bandwidth')),c:r.getAttribute('codecs')||set.getAttribute('codecs')}));
        if(!tracks.length || tracks.some(t=>![t.w,t.h,t.b].every(n=>Number.isFinite(n)&&n>0)||t.r.hasAttribute('dependencyId'))) return doc;
        // Compare bitrates only within the same codec family.
        const families = new Set(tracks.map(t=>t.c?.split('.')[0]));
        if(families.size!==1 || !tracks[0].c) return doc;
        tracks.sort((a,b)=>b.w*b.h-a.w*a.h||b.b-a.b);
        plans.push({set,tracks,best:tracks[0]});
      }
      for(const {set,tracks,best} of plans) {
        for(const t of tracks) if(t!==best) t.r.remove();
        for(const [key,val] of Object.entries({minWidth:best.w,maxWidth:best.w,minHeight:best.h,maxHeight:best.h,minBandwidth:best.b,maxBandwidth:best.b})) if(set.hasAttribute(key)) set.setAttribute(key,String(val));
      }
      if(plans.length) {
        window.postMessage({channel:'ig-filter-result',page:location.href,
          ids:plans.map(p=>p.best.r.id),sizes:plans.map(p=>[p.best.w,p.best.h])},location.origin);
        status='Manifiesto filtrado: '+plans.map(p=>`${p.best.w} × ${p.best.h}, ${(p.best.b/1000000).toFixed(2)} Mb/s (${p.tracks.length} variantes)`).join('; ');report();}
    } catch { return Reflect.apply(original,this,args); }
    return doc;
  };
})();
