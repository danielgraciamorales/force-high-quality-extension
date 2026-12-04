let status='Esperando el manifiesto; recarga Instagram tras instalar.';
window.addEventListener('message',e=>{if(e.source===window&&e.origin===location.origin&&e.data?.channel==='ig-quality-status'&&typeof e.data.status==='string')status=e.data.status.slice(0,600);});
window.postMessage({channel:'ig-quality-query'},location.origin);
chrome.runtime.onMessage.addListener((m,s,reply)=>{if(m.kind==='status'){const v=Array.from(document.querySelectorAll('video')).find(v=>!v.paused)||document.querySelector('video');reply({status,actual:v?`${v.videoWidth} × ${v.videoHeight}`:'Sin vídeo'});}});
