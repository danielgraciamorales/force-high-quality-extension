const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const code=name=>fs.readFileSync(path.join(__dirname,'..',name),'utf8');

test('El módulo empaquetado conserva vídeo y audio en el MKV',async()=>{
 const {Input,BufferSource,MATROSKA}=await import('mediabunny');
 const mux=vm.runInThisContext(code('vendor/mux.js')+'\nVideoMux.mux');
 const files=['black','silence'].map((name,i)=>({type:i?'audio':'video',file:new Blob([fs.readFileSync(path.join(__dirname,name+'.mp4'))])}));
 const data=new Uint8Array(65536);
 let end=0;
 const stream=new WritableStream({write({data:bytes,position}){data.set(bytes,position);end=Math.max(end,position+bytes.length);}});
 await mux(files,stream,new AbortController().signal,()=>{});
 const input=new Input({formats:[MATROSKA],source:new BufferSource(data.slice(0,end))});
 assert.equal(await (await input.getPrimaryVideoTrack()).getCodec(),'avc');
 assert.equal(await (await input.getPrimaryAudioTrack()).getCodec(),'aac');
 assert.ok(Math.abs(await input.computeDuration()-1)<0.1);
 input.dispose();
});

test('Escribe más de 250 MiB sin acumular los bloques y aborta al cancelar',async()=>{
 const chunk=new Uint8Array(1024*1024);
 const ctx=vm.createContext({mediaResponse:async()=>({body:(async function*(){for(let i=0;i<130;i++)yield chunk;})()})});
 vm.runInContext(code('progressive.js'),ctx);
 let count=0,aborted=false;
 const sink={async write(b){assert.equal(b,chunk);count++;},async close(){},async abort(){aborted=true;}};
 const dir={getFileHandle:async()=>({createWritable:async()=>sink,getFile:async()=>({})})};
 const plan={tracks:[{type:'video',urls:['a','b']}]};
 const c=new AbortController();
 const result=await ctx.stageTracks(plan,dir,c.signal,()=>{});
 assert.equal(result.total,260*1024*1024);
 assert.equal(count,260);
 await assert.rejects(ctx.stageTracks(plan,dir,c.signal,()=>c.abort()),{name:'AbortError'});
 assert.equal(aborted,true);
});
