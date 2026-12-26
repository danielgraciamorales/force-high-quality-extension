const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {JSDOM}=require('jsdom');
const code=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');

test('Reel visible, precarga y cambio de pestaña',()=>{
 const w=new JSDOM('<video></video><video></video>',{url:'https://www.instagram.com/reels/example/',runScripts:'outside-only'}).window;
 const listeners=[];
 w.chrome={runtime:{id:'test',onMessage:{addListener:f=>listeners.push(f)}}};
 w.eval(code('download-bridge.js'));w.eval(code('instagram-status.js'));
 const send=kind=>{let result;for(const f of listeners)f({kind},{id:'test'},r=>result=r);return result;};
 const [hidden,v]=w.document.querySelectorAll('video');
 v.getBoundingClientRect=()=>({left:0,top:0,right:400,bottom:750});
 for(const [key,value] of Object.entries({duration:12.01,videoWidth:848,videoHeight:1508,paused:false}))Object.defineProperty(v,key,{value});
 const add=(id,sec,width,height)=>w.videoManifests.set(id,{page:w.location.href,xml:'<MPD mediaPresentationDuration="PT'+sec+'S"><Period><Representation id="'+id+'" width="'+width+'" height="'+height+'"/></Period></MPD>'});
 add('first',22,1080,1920);add('current',12,848,1508);add('last',7,720,1280);
 assert.equal(send('status').actual,'848 × 1508');
 assert.equal(send('status').maximum,'848 × 1508');
 send('freezeVideo');v.getBoundingClientRect=hidden.getBoundingClientRect.bind(hidden);
 const list=send('downloadCandidates').items;
 assert.equal(list.length,1);assert.match(list[0].xml,/current/);
 assert.equal(send('status').matched,false);
 w.close();
});
test('Reintento por rango, errores de red y respuesta parcial',async()=>{
 const w=new JSDOM('',{runScripts:'outside-only'}).window;
 w.eval(code('download-plan.js'));w.eval(code('media-response.js'));
 const signal=new AbortController().signal,url='https://a.fbcdn.net/movie.mp4?private=1';
 let calls=0;
 w.fetch=async(u,o)=>{calls++;assert.equal(o.redirect,'follow');if(calls===1)throw TypeError('Failed to fetch');assert.equal(o.headers.Range,'bytes=0-');return new Response('123',{status:206,headers:{'content-range':'bytes 0-2/3'}});};
 assert.equal((await w.mediaResponse(url,signal,'video')).status,206);
 w.fetch=async()=>new Response('1',{status:206,headers:{'content-range':'bytes 0-0/3'}});
 await assert.rejects(w.mediaResponse(url,signal,'audio'),/parte de la pista/);
 w.fetch=async()=>{throw TypeError('Failed to fetch');};
 await assert.rejects(w.mediaResponse(url,signal,'audio'),e=>e.message.includes('Audio · a.fbcdn.net')&&!e.message.includes('private'));
 w.close();
});
