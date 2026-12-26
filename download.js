const $=id=>document.getElementById(id);const tabId=Number(new URL(location.href).searchParams.get('tab'));let plans=[],controller,ffmpeg,busy=false;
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
status(first?'Selecciona el vídeo y pulsa Descargar.':'No hay una descarga compatible. Reproduce el vídeo con el filtro activado y actualiza la detección.');}catch{status('Recarga la página del vídeo después de actualizar la extensión.');}}
$('refresh').onclick=refresh;
$('cancel').onclick=()=>{controller?.abort();ffmpeg?.terminate();status('Cancelando…');};
$('start').onclick=async()=>{
 const p=plans[Number($('candidates').value)];if(!p||busy)return;
 busy=true;$('start').disabled=true;$('refresh').disabled=true;$('cancel').disabled=false;$('candidates').disabled=true;controller=new AbortController();let blobURL;
 try{
 const origins=[...new Set(p.urls.map(u=>new URL(u).origin+'/*'))];
 if(!await chrome.permissions.request({origins}))throw Error('No se concedió acceso a los servidores del vídeo');
 if(controller.signal.aborted)throw Error('Cancelado');
 if(p.direct){await chrome.downloads.download({url:p.direct,saveAs:true});status('Descarga enviada a Chrome.');return;}
 const limit=250*1024*1024;let total=0,done=0;
 ffmpeg=new FFmpegWASM.FFmpeg();status('Preparando el procesador local…');
 try { await ffmpeg.load({coreURL:chrome.runtime.getURL('vendor/ffmpeg-core.js'),wasmURL:chrome.runtime.getURL('vendor/ffmpeg-core.wasm')}); } catch { throw Error('Falló la carga local de FFmpeg. Comprueba la carpeta vendor y recarga la extensión.'); }
 const files=[];
 for(const track of p.tracks){const parts=[];for(const url of track.urls){controller.signal.throwIfAborted();status(`Descargando fragmento ${++done}/${p.urls.length} · ${(total/1048576).toFixed(1)} MiB`);const response=await mediaResponse(url,controller.signal,track.type);if(total+Number(response.headers.get('content-length'))>limit)throw Error('Supera el límite de 250 MiB');const reader=response.body.getReader();while(true){const {value,done}=await reader.read();if(done)break;total+=value.length;if(total>limit){await reader.cancel();throw Error('Supera el límite de 250 MiB');}parts.push(value);}}
 const bytes=new Uint8Array(await new Blob(parts).arrayBuffer());const name=track.type+'.mp4';await ffmpeg.writeFile(name,bytes);files.push({name,type:track.type});}
 controller.signal.throwIfAborted();status('Uniendo imagen y sonido sin recomprimir…');
 const args=files.flatMap(f=>['-i',f.name]);files.forEach((f,i)=>args.push('-map',`${i}:${f.type==='video'?'v:0':'a:0'}?`));
 if(files.length===1) args.push('-map','0:a:0?');
 args.push('-c','copy','output.mkv');const result=await ffmpeg.exec(args);if(result!==0)throw Error('No se pudieron unir las pistas');
 const bytes=await ffmpeg.readFile('output.mkv');controller.signal.throwIfAborted();blobURL=URL.createObjectURL(new Blob([bytes],{type:'video/x-matroska'}));
 const id=await chrome.downloads.download({url:blobURL,filename:'video-calidad.mkv',saveAs:true});
 status('Guardando archivo… Mantén esta pestaña abierta.');
 await new Promise((resolve,reject)=>{const check=d=>{if(d.id!==id)return;if(d.state?.current==='complete'){chrome.downloads.onChanged.removeListener(check);resolve();}if(d.state?.current==='interrupted'){chrome.downloads.onChanged.removeListener(check);reject(Error('Guardado interrumpido'));}};chrome.downloads.onChanged.addListener(check);chrome.downloads.search({id}).then(([d])=>{if(d?.state)check({id,state:{current:d.state}});});});
 status('Descarga completada.');
 }catch(e){status(controller.signal.aborted?'Descarga cancelada.':e.message || String(e));}
 finally{if(blobURL)URL.revokeObjectURL(blobURL);ffmpeg?.terminate();ffmpeg=null;busy=false;$('start').disabled=false;$('refresh').disabled=false;$('cancel').disabled=true;$('candidates').disabled=false;}
};
refresh();
