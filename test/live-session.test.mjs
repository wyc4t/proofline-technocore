import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {lookupLiveSession,interpretSessionEvents,validateLookup} from '../api/_lib/live-session.js';
import {createSessionHandler} from '../api/session.js';
import {TESTNET} from '../src/lib/network.js';
const fixture=JSON.parse(fs.readFileSync('test/fixtures/testnet/settled.json'));
const tx=fixture.terminal.txHash,hash='0x'+'aa'.repeat(32),parent='0x'+'bb'.repeat(32);
function environment(overrides={}){
 const calls=[],results={chain_getBlockHash:params=>params[0]===0?TESTNET.genesisHash:hash,chain_getFinalizedHead:()=>hash,chain_getHeader:()=>({number:'0x200000'}),chain_getBlock:()=>({block:{header:{number:'0x13079f',parentHash:parent},extrinsics:[]}}),state_getMetadata:()=>'0x6d657461',state_getStorage:()=>'0x00',...overrides};
 const fetchImpl=async(url,options)=>{assert.equal(url,TESTNET.rpc);const request=JSON.parse(options.body);calls.push(request);return new Response(JSON.stringify({jsonrpc:'2.0',id:request.id,result:results[request.method](request.params)}))};
 const decode=()=>({events:fixture.terminal.events,extrinsicIndex:45,extrinsicHex:'0x00',call:{section:'computeChannel',method:'settle'},rawPhaseRecords:fixture.terminal.rawPhaseRecords});
 return {fetchImpl,decode,calls};
}
test('live lookup is bounded to seven fixed RPC reads and scopes historical metadata to parent',async()=>{
 const env=environment(),r=await lookupLiveSession({tx,block:'1247135'},env);
 assert.equal(env.calls.length,7);
 assert.equal(env.calls[5].method,'state_getMetadata');assert.deepEqual(env.calls[5].params,[parent]);
 assert.deepEqual(env.calls[6].params.slice(1),[hash]);
 assert.equal(r.payment.minerPaidRaw,'425000000000000000');assert.equal(r.voucherAttribution,'not established');
 assert.equal(r.assetIssuances.length,2);assert.match(r.limitations[0],/not independently verified/);
 assert.equal(r.evidence.rpcCalls.length,7);
});
test('wrong genesis stops after one call and invalid input makes no RPC calls',async()=>{
 const env=environment({chain_getBlockHash:()=>'0x'+'ff'.repeat(32)});
 await assert.rejects(lookupLiveSession({tx,block:'1247135'},env),/genesis mismatch/);assert.equal(env.calls.length,1);
 for(const input of [{tx:'http://internal',block:'1'},{tx,block:'1e6'},{tx:[tx],block:'1'},{tx,block:'-1'}])assert.throws(()=>validateLookup(input.tx,input.block));
});
test('beyond-finalized, wrong-height and service failures stop without retries',async()=>{
 const future=environment({chain_getHeader:()=>({number:'0x01'})});await assert.rejects(lookupLiveSession({tx,block:'1247135'},future),/beyond/);assert.equal(future.calls.length,3);
 const wrong=environment({chain_getBlock:()=>({block:{header:{number:'0x02',parentHash:parent}}})});await assert.rejects(lookupLiveSession({tx,block:'1247135'},wrong),/mismatch/);
 let calls=0;await assert.rejects(lookupLiveSession({tx,block:'1'},{fetchImpl:async()=>{calls++;return new Response('',{status:503})}}),/503/);assert.equal(calls,1);
});
test('failed and nonterminal transactions never become settled receipts',()=>{
 const failed=structuredClone(fixture.terminal.events);failed.push({section:'system',method:'ExtrinsicFailed'});
 assert.equal(interpretSessionEvents(failed).outcome,'transaction failed');assert.equal(interpretSessionEvents(failed).payment,null);
 const nonterminal=fixture.terminal.events.filter(e=>e.method!=='Settled');assert.equal(interpretSessionEvents(nonterminal).payment,null);
 const ambiguous=[...fixture.terminal.events,fixture.terminal.events.find(e=>e.method==='Settled')];assert.throws(()=>interpretSessionEvents(ambiguous),/Multiple/);
});
test('API rejects writes and preserves errors without exposing internals',async()=>{
 const respond=()=>({headers:{},setHeader(k,v){this.headers[k]=v},status(n){this.code=n;return this},json(body){this.body=body;return this}});
 let calls=0;const handler=createSessionHandler(async()=>{calls++;throw Error('secret backend detail')});
 const write=respond();await handler({method:'POST'},write);assert.equal(write.code,405);assert.equal(calls,0);
 const read=respond();await handler({method:'GET',query:{tx,block:'1247135'}},read);assert.equal(read.code,502);assert.equal(read.body.error,'Lookup unavailable.');assert.equal(read.headers['Cache-Control'],'no-store');
});

test('real SCALE decoder locates extrinsic and decodes event phases using retained metadata control',async()=>{
 const {gunzipSync}=await import('node:zlib');const {decodeSessionBlock}=await import('../api/_lib/live-session.js');
 const metadata=gunzipSync(fs.readFileSync('test/fixtures/testnet/substrate-control-metadata.hex.gz')).toString();
 const control=JSON.parse(fs.readFileSync('test/fixtures/testnet/decoder-control.json','utf8'));
 const args={metadata,block:{block:{extrinsics:[control.extrinsic]}},eventsHex:control.events,tx:control.txHash};
 const result=decodeSessionBlock(args);assert.equal(result.extrinsicIndex,0);assert.equal(result.call.section,'system');assert.equal(result.call.method,'remark');
 assert.equal(result.events[0].method,'ExtrinsicSuccess');assert.ok(result.events[0].data.dispatchInfo);assert.equal(result.rawPhaseRecords.length,1);
 assert.throws(()=>decodeSessionBlock({...args,tx:'0x'+'11'.repeat(32)}),/not found/);
});

test('lookup UI renders text, exports a matching receipt, and clears old data on errors',async()=>{
 const vm=await import('node:vm'),receipt=await lookupLiveSession({tx,block:'1247135'},environment());
 class Node{constructor(){this.children=[];this.listeners={};this.value='';this.textContent=''}append(...nodes){this.children.push(...nodes)}replaceChildren(...nodes){this.children=nodes}addEventListener(k,fn){this.listeners[k]=fn}}
 const nodes=new Map();const get=id=>{if(!nodes.has(id))nodes.set(id,new Node());return nodes.get(id)};
 let ok=true,released=0;
 get('sessionTx').value=tx;get('sessionBlock').value='1247135';
 vm.runInNewContext(fs.readFileSync('dist/sessions.js','utf8'),{document:{getElementById:get,querySelectorAll:()=>[],createElement:()=>new Node()},location:{hash:''},window:{addEventListener(){}},URL:{createObjectURL:()=>'blob:receipt',revokeObjectURL(){released++}},Blob,URLSearchParams,AbortController,setTimeout,clearTimeout,fetch:async url=>{assert.ok(url.startsWith('/api/session?'));return {ok,json:async()=>ok?receipt:{error:'RPC unavailable'}}}});
 await get('sessionLookup').listeners.submit({preventDefault(){}});
 assert.match(get('sessionLookupStatus').textContent,/Lookup complete/);assert.equal(get('sessionLookupButton').disabled,false);
 assert.ok(get('sessionLiveResult').children.some(n=>n.download?.endsWith('.json')));
 ok=false;await get('sessionLookup').listeners.submit({preventDefault(){}});
 assert.equal(get('sessionLiveResult').children.length,0);assert.equal(get('sessionLookupStatus').textContent,'RPC unavailable');assert.equal(released,1);
});
