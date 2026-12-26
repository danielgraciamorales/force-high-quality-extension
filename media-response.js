async function mediaResponse(url,signal,type) {
  const host=new URL(downloadPlan.safeURL(url)).hostname;
  const label=(type==='audio'?'Audio':'Vídeo')+' · '+host;
  for(let attempt=0;attempt<2;attempt++){
    signal.throwIfAborted();
    let response;
    try {
      response=await fetch(url,{signal,credentials:'omit',redirect:'follow',
        ...(attempt?{headers:{Range:'bytes=0-'},cache:'no-store'}:{})});
    } catch (error) {
      signal.throwIfAborted();
      if(!attempt)continue;
      throw Error(label+' · Error de red tras dos intentos. Recarga el vídeo y vuelve a abrir la descarga. Comprueba el acceso de la extensión al servidor.');
    }
    if(response.url)downloadPlan.safeURL(response.url);
    if(!response.ok){
      if(!attempt && response.status>=500)continue;
      throw Error(label+' · HTTP '+response.status+([401,403,410].includes(response.status)?'. El enlace puede haber caducado. Recarga el vídeo.':''));
    }
    if(response.status===206){
      const m=/^bytes 0-(\d+)\/(\d+)$/i.exec(response.headers.get('content-range')||'');
      if(!m||Number(m[1])+1!==Number(m[2]))throw Error(label+' · El servidor solo entregó parte de la pista.');
    }
    if(/text\/html|application\/json/i.test(response.headers.get('content-type')||''))throw Error(label+' · El servidor no devolvió un vídeo.');
    return response;
  }
}
