import {TESTNET, networkIdentity} from '../src/lib/network.js';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
// Read only. No account, keystore, signing or transaction API is used.
export async function inspectTestnet({fetchImpl = fetch, now = () => new Date().toISOString()} = {}) {
  const startedAt = now(), calls = [];
  async function rpc(method, params = []) {
    const request = {jsonrpc:'2.0', id:calls.length + 1, method, params};
    const response = await fetchImpl(TESTNET.rpc, {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(request), signal:AbortSignal.timeout(15000)});
    if (!response.ok) throw Error(`${method}: HTTP ${response.status}`);
    const body = await response.json();
    if (body.error || body.id !== request.id || body.jsonrpc !== '2.0' || body.result == null) throw Error(`${method}: invalid RPC response`);
    calls.push({request, response:body});
    return body.result;
  }
  const observedGenesis = await rpc('chain_getBlockHash', [0]);
  const identity = networkIdentity(observedGenesis);
  // A different network must not inherit the configured Testnet label or history.
  if (identity !== 'matches-opening-genesis') throw Error(`Genesis mismatch: ${observedGenesis}. Stop and review network identity.`);
  const finalizedHash = await rpc('chain_getFinalizedHead');
  if (!/^0x[0-9a-f]{64}$/i.test(finalizedHash)) throw Error('Invalid finalized hash');
  const header = await rpc('chain_getHeader', [finalizedHash]);
  const runtime = await rpc('state_getRuntimeVersion', [finalizedHash]);
  const metadata = await rpc('state_getMetadata', [finalizedHash]);
  if (!/^0x(?:[0-9a-f]{2})+$/i.test(metadata)) throw Error('Invalid runtime metadata');
  return {format:'proofline-testnet-inspection', version:1, startedAt, finishedAt:now(), network:TESTNET, identity, observedGenesis, finalizedHash, header, runtime,
    metadataSha256:createHash('sha256').update(Buffer.from(metadata.slice(2),'hex')).digest('hex'), calls,
    assurance:'RPC-reported finalized head; no independent finality or storage-proof verification',
    settlement:'not evaluated', vouchers:'not evaluated'};
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try { console.log(JSON.stringify(await inspectTestnet(), null, 2)); }
  catch (error) { console.error(error.message); process.exitCode = 1; }
}
