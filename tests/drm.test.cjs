const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const root=path.join(__dirname,'..');
const source=f=>fs.readFileSync(path.join(root,f),'utf8');
test('DRM signals follow visible video and reset on source changes',()=>{
 const events={};let listener;
 class Video {constructor(){this.currentSrc='blob:one';this.paused=false;this.mediaKeys=null;this.visible=true;}getBoundingClientRect(){return this.visible?{width:100,height:100,top:0,left:0,bottom:100,right:100}:{width:0,height:0};}}
 const v=new Video();const videos=[v];
 const chrome={runtime:{id:'test',onMessage:{addListener:f=>listener=f}}};
 vm.runInNewContext(source('drm-status.js'),{chrome,HTMLVideoElement:Video,document:{addEventListener:(k,f)=>events[k]=f,querySelectorAll:()=>videos},innerWidth:1000,innerHeight:1000});
 const status=()=>{let value;listener({kind:'getDrmStatus'},{id:'test'},r=>value=r.detected);return value;};
 assert.equal(status(),false);
 events.encrypted({target:v});assert.equal(status(),true);
 v.currentSrc='blob:two';assert.equal(status(),false);
 events.encrypted({target:v});events.loadstart({target:v});assert.equal(status(),false);
 v.mediaKeys={};assert.equal(status(),true);
 v.visible=false;assert.equal(status(),false);
 videos.push(new Video());assert.equal(status(),false);
 let called=false;listener({kind:'getDrmStatus'},{id:'foreign'},()=>called=true);assert.equal(called,false);
});
test('Popup shows and clears warning; settings button opens only settings',async()=>{
 const nodes=new Map();const get=id=>{if(!nodes.has(id))nodes.set(id,{hidden:true,addEventListener(k,f){this[k]=f;}});return nodes.get(id);};
 let detected=true,opened;
 const chrome={runtime:{sendMessage:async()=>({enabled:true})},tabs:{query:async()=>[],sendMessage:async()=>({detected}),create:async x=>opened=x.url}};
 const context=vm.createContext({chrome,document:{getElementById:get},URL,setInterval:()=>{},window:{}});
 vm.runInContext(source('popup.js'),context);await new Promise(r=>setImmediate(r));
 await vm.runInContext('refreshDrmStatus()',context);assert.equal(get('drm-warning').hidden,false);
 detected=false;await vm.runInContext('refreshDrmStatus()',context);assert.equal(get('drm-warning').hidden,true);
 await get('open-system').click();assert.equal(opened,'chrome://settings/system');
});
test('Detector is registered for both supported sites',()=>{
 const m=JSON.parse(source('manifest.json'));assert.equal(m.version,'2.1.0');
 for(const c of m.content_scripts)assert(c.js.includes('drm-status.js'));
 assert(!m.permissions.includes('debugger'));
});
