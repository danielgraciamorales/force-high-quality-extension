const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const path=require('node:path');const {JSDOM}=require('jsdom');
const root=path.join(__dirname,'..');
test('DASH download plans preserve URLs, expand segments and reject encryption',()=>{
const w=new JSDOM('',{runScripts:'outside-only'}).window;w.eval(fs.readFileSync(path.join(root,'download-plan.js'),'utf8'));
const wrap=s=>`<MPD xmlns="urn:mpeg:dash:schema:mpd:2011" type="static" mediaPresentationDuration="PT6S"><Period>${s}</Period></MPD>`;
const item=xml=>({xml,base:'https://vod.mediasetinfinity.es/video/web.mpd'});
const rep='<Representation id="v" width="1920" height="1080" bandwidth="2000000"/>';
const p=w.downloadPlan.plan(item(wrap('<AdaptationSet contentType="video"><SegmentTemplate initialization="$RepresentationID$-init.mp4" media="$RepresentationID$-$Number%03d$.m4s" duration="2"/>'+rep+'</AdaptationSet>')));
assert.equal(p.urls.length,4);assert(p.urls[1].endsWith('v-001.m4s'));
const t=w.downloadPlan.plan(item(wrap('<AdaptationSet contentType="video"><SegmentTemplate initialization="init.mp4" media="$Time$.m4s"><SegmentTimeline><S t="0" d="2" r="-1"/></SegmentTimeline></SegmentTemplate>'+rep+'</AdaptationSet>')));assert(t.urls[3].endsWith('/4.m4s'));
assert.throws(()=>w.downloadPlan.plan(item(wrap('<ContentProtection/>'))),/protegido/);
assert.throws(()=>w.downloadPlan.safeURL('https://localhost/a','https://www.instagram.com'),/no compatible/);
assert.throws(()=>w.downloadPlan.safeURL('https://fbcdn.net.evil.example/a','https://www.instagram.com'),/no compatible/);
const q=w.downloadPlan.plan(item(wrap('<AdaptationSet contentType="video"><Representation width="1080" height="1920" bandwidth="100"><BaseURL>https://video.cdninstagram.com/a.mp4?token=abc</BaseURL><SegmentBase indexRange="10-20"/></Representation></AdaptationSet>')));assert(q.urls[0].endsWith('token=abc'));w.close();
});
test('Packaged WebAssembly can remux video without a native executable',async()=>{
global.self={location:{href:'http://localhost/ffmpeg-core.js'}};
const base=path.join(root,'vendor');const core=await require(path.join(base,'ffmpeg-core.js'))({wasmBinary:fs.readFileSync(path.join(base,'ffmpeg-core.wasm'))});
core.exec('-f','lavfi','-i','color=c=black:s=32x32:d=0.1','-c:v','libx264','test.mp4');assert.equal(core.ret,0);core.reset();core.exec('-i','test.mp4','-c','copy','output.mkv');assert.equal(core.ret,0);assert(core.FS.readFile('output.mkv').length>100);
});
