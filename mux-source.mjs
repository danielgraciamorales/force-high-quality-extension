import {Input, MP4, BlobSource, Output, StreamTarget, MkvOutputFormat,
  EncodedVideoPacketSource, EncodedAudioPacketSource, EncodedPacketSink} from 'mediabunny';

// The inputs are disk-backed Files. Never materialize either track in RAM.
export async function mux(files, writable, signal, progress) {
  const inputs = [];
  const output = new Output({format:new MkvOutputFormat(),
    target:new StreamTarget(writable,{chunked:true,chunkSize:2**20})});
  const streams = [];
  async function add(track, video) {
    if (!track) throw Error('Falta la pista de '+(video?'vídeo':'audio')+'.');
    const codec = await track.getCodec();
    const decoderConfig = await track.getDecoderConfig();
    if (!codec || !decoderConfig) throw Error('Códec incompatible o pista protegida.');
    const source = video ? new EncodedVideoPacketSource(codec) : new EncodedAudioPacketSource(codec);
    if(video) output.addVideoTrack(source);
    else output.addAudioTrack(source);
    streams.push({source, decoderConfig, iterator:new EncodedPacketSink(track).packets()});
  }
  try {
    for(const {file,type} of files) {
      signal.throwIfAborted();
      const input = new Input({formats:[MP4], source:new BlobSource(file,{maxCacheSize:4*1024*1024})});
      inputs.push(input);
      if(type==='video') {
        await add(await input.getPrimaryVideoTrack(),true);
        if(files.length===1) {
          const audio=await input.getPrimaryAudioTrack();
          if(audio) await add(audio,false);
        }
      } else await add(await input.getPrimaryAudioTrack(),false);
    }
    await output.start();
    for(const s of streams) {
      s.packet=(await s.iterator.next()).value;
      if(!s.packet) throw Error('Pista vacía.');
    }
    let bytes=0;
    while(streams.length) {
      signal.throwIfAborted();
      const s=streams.reduce((a,b)=>a.packet.timestamp<=b.packet.timestamp?a:b);
      await s.source.add(s.packet,s.decoderConfig?{decoderConfig:s.decoderConfig}:undefined);
      s.decoderConfig=null;
      bytes+=s.packet.data.byteLength;
      progress(bytes);
      s.packet=(await s.iterator.next()).value;
      if(!s.packet) {
        s.source.close();
        streams.splice(streams.indexOf(s),1);
      }
    }
    signal.throwIfAborted();
    await output.finalize();
  } catch(error) {
    await output.cancel().catch(()=>{});
    throw error;
  } finally { for(const input of inputs) input.dispose(); }
}
