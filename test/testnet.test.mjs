import test from 'node:test';
import assert from 'node:assert/strict';
import {fetchFeed, feedFreshness} from '../src/lib/feed.js';
import {TESTNET, networkIdentity} from '../src/lib/network.js';
import {inspectTestnet} from '../scripts/inspect-testnet.mjs';

test('feed failures remain failures; empty data remains distinguishable', async () => {
  assert.deepEqual(await fetchFeed('feed', {fetchImpl:async()=>({ok:true,json:async()=>({days:[]})})}), {days:[]});
  await assert.rejects(fetchFeed('feed', {fetchImpl:async()=>({ok:false,status:503})}), /503/);
  await assert.rejects(fetchFeed('feed', {fetchImpl:async()=>({ok:true,json:async()=>{throw Error('bad JSON')}})}), /bad JSON/);
});
test('feed timeout covers hanging response bodies and aborts the request', async () => {
  let signal;
  await assert.rejects(fetchFeed('feed', {timeoutMs:10, fetchImpl:async(_, options)=>{signal=options.signal;return {ok:true,json:()=>new Promise(()=>{})}}}), /timed out/);
  assert.equal(signal.aborted,true);
});
test('freshness distinguishes old, missing and future timestamps', () => {
  const now=Date.parse('2026-12-11T12:00:00Z');
  assert.equal(feedFreshness('2026-12-11T11:00:00Z',now),'recent snapshot');
  assert.equal(feedFreshness('2026-12-10T11:00:00Z',now),'stale snapshot');
  assert.equal(feedFreshness(null,now),'freshness unknown');
  assert.equal(feedFreshness('2026-12-12T11:00:00Z',now),'timestamp ahead of clock');
});
test('chain inspection stops immediately on wrong genesis', async () => {
  let calls=0;
  await assert.rejects(inspectTestnet({fetchImpl:async(_,options)=>{calls++;const req=JSON.parse(options.body);return {ok:true,json:async()=>({jsonrpc:'2.0',id:req.id,result:'0x'+'ab'.repeat(32)})}}}), /Genesis mismatch/);
  assert.equal(calls,1);
  assert.throws(()=>networkIdentity('0x'), /Invalid/);
});
test('all historical reads use the same reported finalized block and preserve responses', async () => {
  const hash='0x'+'cd'.repeat(32), requests=[];
  const results={'chain_getBlockHash':TESTNET.genesisHash,'chain_getFinalizedHead':hash,'chain_getHeader':{number:'0x10'},'state_getRuntimeVersion':{specVersion:1},'state_getMetadata':'0x6d657461'};
  const report=await inspectTestnet({fetchImpl:async(_,options)=>{const req=JSON.parse(options.body);requests.push(req);return {ok:true,json:async()=>({jsonrpc:'2.0',id:req.id,result:results[req.method]})}}});
  assert.equal(report.calls.length,5);
  assert.deepEqual(requests.slice(2).map(r=>r.params),[[hash],[hash],[hash]]);
  assert.equal(report.settlement,'not evaluated');
  assert.equal(report.metadataSha256.length,64);
});
test('inspection stops on service errors without retrying or reading further',async()=>{
  let calls=0;
  await assert.rejects(inspectTestnet({fetchImpl:async()=>{calls++;return {ok:false,status:503}}}),/503/);
  assert.equal(calls,1);
});

test('built overview renders figures and reports feed failures instead of keeping loading text', async () => {
  const {default:fs}=await import('node:fs');
  const {default:vm}=await import('node:vm');
  const code=fs.readFileSync('dist/overview.js','utf8');
  for(const failed of [false,true]){
    const nodes=new Map(),document={getElementById:id=>{if(!nodes.has(id))nodes.set(id,{textContent:'Loading…'});return nodes.get(id)}};
    const fetchImpl=async url=>{
      if(failed)return {ok:false,status:503};
      const data=url.includes('stats/latest')?{generated_at:new Date().toISOString(),rooms:{kibble:{jobs:{records:12},outcomes:{with_result_pct:50},signatures:{valid:20}}}}:url.includes('daily/index')?{days:[]}:{messages:[],last_seq:0};
      return {ok:true,json:async()=>data,text:async()=>''};
    };
    vm.runInNewContext(code,{document,fetch:fetchImpl,AbortController,setTimeout,clearTimeout,setInterval(){},console});
    await new Promise(resolve=>setImmediate(resolve));
    assert.equal(nodes.get('sJobs').textContent,failed?'—':'12');
    assert.match(nodes.get('sDetail').textContent,failed?/unavailable/:/recent snapshot/);
    assert.match(nodes.get('latestDay').textContent,failed?/unavailable/:/No daily digest/);
  }
});
