'use strict';
async function withTemporaryFolder(run) {
  const root=await navigator.storage.getDirectory();
  const prefix='video-calidad-';
  // A tab that closed unexpectedly releases its lock. Never remove an active job.
  for await (const name of root.keys()) {
    if(!/^video-calidad-[a-f0-9-]{36}$/.test(name)) continue;
    await navigator.locks.request(name,{ifAvailable:true},async lock=>{
      if(lock) await root.removeEntry(name,{recursive:true}).catch(()=>{});
    });
  }
  const name=prefix+crypto.randomUUID();
  return navigator.locks.request(name,async()=>{
    const dir=await root.getDirectoryHandle(name,{create:true});
    try {return await run(dir);}
    finally {await root.removeEntry(name,{recursive:true}).catch(()=>{});}
  });
}

async function stageTracks(plan,dir,signal,report) {
  const files=[];
  let total=0,index=0;
  for(const track of plan.tracks) {
    signal.throwIfAborted();
    const handle=await dir.getFileHandle(track.type+'.mp4',{create:true});
    const sink=await handle.createWritable();
    try {
      for(const url of track.urls) {
        signal.throwIfAborted();
        index++;
        const response=await mediaResponse(url,signal,track.type);
        if(!response.body)throw Error('El servidor devolvió una pista vacía.');
        for await(const bytes of response.body) {
          signal.throwIfAborted();
          await sink.write(bytes);
          total+=bytes.byteLength;
          report(index,total);
        }
      }
      await sink.close();
    } catch(e) {await sink.abort().catch(()=>{});throw e;}
    files.push({file:await handle.getFile(),type:track.type});
  }
  return {files,total};
}

async function saveResult(file,signal) {
  signal.throwIfAborted();
  const url=URL.createObjectURL(file);
  try {
    const id=await chrome.downloads.download({url,filename:'video-calidad.mkv',saveAs:true});
    await new Promise((resolve,reject)=>{
      function finish(error) {
        chrome.downloads.onChanged.removeListener(check);
        signal.removeEventListener('abort',cancel);
        if(error)reject(error);else resolve();
      }
      function check(d) {
        if(d.id!==id)return;
        if(d.state?.current==='complete')finish();
        if(d.state?.current==='interrupted')finish(Error('Guardado interrumpido.'));
      }
      function cancel(){chrome.downloads.cancel(id).catch(()=>{});finish(signal.reason);}
      chrome.downloads.onChanged.addListener(check);
      signal.addEventListener('abort',cancel,{once:true});
      if(signal.aborted)return cancel();
      chrome.downloads.search({id}).then(([d])=>{
        if(!d)return finish(Error('No se encuentra la descarga.'));
        check({id,state:{current:d.state}});
      }).catch(finish);
    });
  } finally {URL.revokeObjectURL(url);}
}

async function progressiveDownload(plan,signal,report) {
  await withTemporaryFolder(async dir=>{
    const mb=n=>(n/1048576).toFixed(1)+' MiB';
    let next=0;
    const update=message=>{if(Date.now()>=next){report(message);next=Date.now()+200;}};
    const {files,total}=await stageTracks(plan,dir,signal,(i,n)=>
      update('Descargando '+i+'/'+plan.urls.length+' · '+mb(n)));
    signal.throwIfAborted();
    const target=await dir.getFileHandle('result.mkv',{create:true});
    const sink=await target.createWritable();
    report('Uniendo imagen y sonido…');
    try {
      await VideoMux.mux(files,sink,signal,n=>update('Uniendo pistas · '+mb(n)+' de '+mb(total)));
    } catch(e) {await sink.abort().catch(()=>{});throw e;}
    for(const {type} of files)await dir.removeEntry(type+'.mp4');
    report('Guardando el MKV… Mantén abierta esta pestaña.');
    await saveResult(await target.getFile(),signal);
  });
}
