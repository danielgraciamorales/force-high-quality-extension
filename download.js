const $=id=>document.getElementById(id);const tabId=Number(new URL(location.href).searchParams.get('tab'));let plans=[],controller,busy=false;
const status=s=>$('status').textContent=s;
async function refresh(){if(busy)return;$('start').disabled=true;plans=[];$('candidates').replaceChildren();try{const data=await chrome.tabs.sendMessage(tabId,{kind:'downloadCandidates'},{frameId:0});for(const item of [...data.items,...data.direct]){const o=document.createElement('option');try{const p=downloadPlan.plan(item);o.value=String(plans.length);o.textContent=(item.match || '')+p.label;plans.push(p);}catch(e){o.disabled=true;o.textContent=e.message;} $('candidates').append(o);}const first=Array.from($('candidates').options).find(o=>!o.disabled);if(first)first.selected=true;
const ambiguous=first && first.textContent.startsWith('Sin verificar');
if(ambiguous){
 const prompt=new Option('Elige el vídeo por duración y resolución','',true,true);
 prompt.disabled=true;
 $('candidates').prepend(prompt);
 $('candidates').selectedIndex=0;
}
$('start').disabled=!first||ambiguous;
$('candidates').onchange=()=>{$('start').disabled=!$('candidates').value;};
status(first?'Selecciona el vídeo y pulsa Descargar.':'No hay una descarga compatible. Activa la selección de calidad, reproduce el vídeo y actualiza la lista.');}catch{status('Recarga la página del vídeo después de actualizar la extensión.');}}
$('refresh').onclick=refresh;
$('cancel').onclick=()=>{controller?.abort();status('Cancelando…');};
$('start').onclick=async()=>{
 const p=plans[Number($('candidates').value)];if(!p||busy)return;
 busy=true;$('start').disabled=true;$('refresh').disabled=true;$('cancel').disabled=false;$('candidates').disabled=true;controller=new AbortController();
 try{
 const origins=[...new Set(p.urls.map(u=>new URL(u).origin+'/*'))];
 if(!await chrome.permissions.request({origins}))throw Error('No se concedió acceso a los servidores del vídeo');
 if(controller.signal.aborted)throw Error('Cancelado');
 if(p.direct){await chrome.downloads.download({url:p.direct,saveAs:true});status('Descarga enviada a Chrome.');return;}
 await progressiveDownload(p,controller.signal,status);
 status('Descarga completada.');
 } catch(e) {
   status(controller.signal.aborted || e.name==='AbortError'?'Descarga cancelada.':
     e.name==='QuotaExceededError'?'Espacio temporal insuficiente. Libera espacio en disco y vuelve a intentarlo.':e.message || String(e));
 } finally {
   busy=false;$('start').disabled=false;$('refresh').disabled=false;$('cancel').disabled=true;$('candidates').disabled=false;
 }
};
refresh();
