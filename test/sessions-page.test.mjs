import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import vm from 'node:vm';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {sessionOutputs,renderSessionPanel} from '../scripts/sessions.mjs';
const root=new URL('../',import.meta.url);

test('Sessions builds two pinned historical examples and downloadable exact receipts',()=>{
 const rendered=sessionOutputs(root),html=fs.readFileSync('dist/sessions.html','utf8');
 for(const [file,content] of rendered.outputs)assert.equal(fs.readFileSync(file,'utf8'),content);
 for(const id of ['settled','refunded']){
  const receipt=JSON.parse(fs.readFileSync(`dist/sessions-data/${id}.receipt.json`,'utf8'));
  const bytes=fs.readFileSync(`dist/sessions-data/${id}.capture.json`);
  assert.equal(createHash('sha256').update(bytes).digest('hex'),receipt.captureIntegrity.sha256);
  assert.match(html,new RegExp(`/sessions-data/${id}\\.receipt\\.json" download=`));
  assert.match(html,new RegExp(`id="${id}"`));
 }
 assert.match(html,/Two retained examples, not live lookup/);
 assert.match(html,/not fresh RPC reads/);
 assert.match(html,/0\.425 FLOP/);
 assert.match(html,/0\.484399200959117066 FLOP/);
 assert.match(html,/Issued amount · raw units/);
 assert.match(html,/not retained in capture/);
 assert.ok(html.includes(rendered.manifestSha256));
 assert.doesNotMatch(html,/<!-- SESSION_/);
});
test('session generation stops on changed capture bytes',()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'proofline-session-build-'));
 try{
  const fixtures=path.join(dir,'test/fixtures/testnet');fs.mkdirSync(fixtures,{recursive:true});
  fs.cpSync(new URL('test/fixtures/testnet/',root),fixtures,{recursive:true});
  fs.appendFileSync(path.join(fixtures,'settled.json'),' ');
  assert.throws(()=>sessionOutputs(pathToFileURL(dir+'/')),/SHA-256 mismatch/);
 }finally{fs.rmSync(dir,{recursive:true,force:true})}
});
test('captured text is escaped in HTML and cannot introduce markup or script',()=>{
 const r=JSON.parse(fs.readFileSync('dist/sessions-data/settled.receipt.json','utf8'));
 r.source.originalFile='<img src=x onerror="alert(1)">';r.source.observedAt='</dd><script>alert(1)</script>';
 const html=renderSessionPanel('settled',r);
 assert.ok(html.includes('&lt;img'));
 assert.ok(html.includes('&lt;script&gt;'));
 assert.doesNotMatch(html,/<img|<script>/);
});
test('session selection supports direct refund links, switching, and unknown-fragment fallback',()=>{
 const panels=[{id:'settled',hidden:false},{id:'refunded',hidden:false}];
 const links=panels.map(p=>({attrs:{href:'#'+p.id},getAttribute(k){return this.attrs[k]},setAttribute(k,v){this.attrs[k]=v},removeAttribute(k){delete this.attrs[k]}}));
 const listeners={},location={hash:'#refunded'},ctx={location,window:{addEventListener:(k,fn)=>listeners[k]=fn},document:{querySelectorAll:s=>s==='.session-panel'?panels:links}};
 vm.runInNewContext(fs.readFileSync('dist/sessions.js','utf8'),ctx);
 assert.equal(panels[0].hidden,true);assert.equal(panels[1].hidden,false);assert.equal(links[1].attrs['aria-current'],'true');
 location.hash='#settled';listeners.hashchange();assert.equal(panels[0].hidden,false);assert.equal(panels[1].hidden,true);assert.ok(!('aria-current' in links[1].attrs));
 location.hash='#unknown';listeners.hashchange();assert.equal(panels[0].hidden,false);
});
test('all generated main pages link to Sessions and live reads use only the bounded API',()=>{
 for(const file of ['site-overview','site-cases','site-daily','examples','about','sessions'])assert.match(fs.readFileSync('dist/'+file+'.html','utf8'),/href="\/sessions"/);
 assert.match(fs.readFileSync('dist/sessions.html','utf8'),/href="\/sessions" aria-current="page"/);
 assert.doesNotMatch(fs.readFileSync('dist/sessions.js','utf8'),/innerHTML|submitExtrinsic|privateKey/);
 assert.match(fs.readFileSync('dist/sessions.js','utf8'),/fetch\('\/api\/session\?/);
 // Both articles are in the HTML without hidden attributes, for no-script access.
 const html=fs.readFileSync('dist/sessions.html','utf8');assert.doesNotMatch(html,/<article[^>]*hidden/);
});
