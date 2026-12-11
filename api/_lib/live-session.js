import {TypeRegistry,Metadata} from '@polkadot/types';
import {createHash} from 'node:crypto';
import {findUnknownExtensions} from '@polkadot/types/extrinsic/signedExtensions';
import {TESTNET,networkIdentity} from '../../src/lib/network.js';
import {sessionAmount} from '../../src/lib/session-receipt.js';
const EVENTS_KEY='0x26aa394eea5630e07c48ae0c9558cef780d41e5e16056765bc8461851072c9d7';
const HASH=/^0x[0-9a-f]{64}$/i;
export class LookupError extends Error {constructor(message,status=502){super(message);this.status=status;}}
export function validateLookup(tx,block){
 if(typeof tx!=='string'||!HASH.test(tx)||typeof block!=='string'||! /^(0|[1-9][0-9]{0,9})$/.test(block))throw new LookupError('Enter a 0x transaction hash and a decimal block number.',400);
 return {tx:tx.toLowerCase(),block:Number(block)};
}
export function decodeSessionBlock({metadata,block,eventsHex,tx}){
 const registry=new TypeRegistry();registry.setMetadata(new Metadata(registry,metadata));
 const extrinsics=block.block.extrinsics;
 const index=extrinsics.findIndex(hex=>registry.hash(Buffer.from(hex.slice(2),'hex')).toHex().toLowerCase()===tx);
 if(index<0)throw new LookupError('Transaction not found in this block. Check both identifiers.',404);
 const records=registry.createType('Vec<EventRecord>',eventsHex);
 const own=Array.from(records).filter(r=>r.phase.isApplyExtrinsic&&r.phase.asApplyExtrinsic.toNumber()===index);
 const events=own.map(({event},offset)=>{
  const data={};Array.from(event.data).forEach((v,i)=>{const field=event.meta.fields[i];const name=field.name.isSome?field.name.unwrap().toString():String(i);data[name.replace(/_([a-z])/g,(_,c)=>c.toUpperCase())]=v.toJSON()});
  return {section:event.section,method:event.method,data,capturedEventOffset:offset};
 });
 const ext=registry.createType('Extrinsic',extrinsics[index]);
 if(ext.isSigned&&findUnknownExtensions(registry.signedExtensions).length)throw new LookupError('Unsupported signed extensions in historical metadata; interpretation stopped.');
 return {extrinsicIndex:index,extrinsicHex:ext.toHex(),call:{section:ext.method.section,method:ext.method.method},events,rawPhaseRecords:own.map(r=>r.toHex())};
}
export function interpretSessionEvents(events){
 const failed=events.some(e=>e.section==='system'&&e.method==='ExtrinsicFailed');
 const success=events.filter(e=>e.section==='system'&&e.method==='ExtrinsicSuccess').length===1&&!failed;
 const terminal=events.filter(e=>e.section==='computeChannel'&&['Settled','TimedOutRefunded'].includes(e.method));
 if(terminal.length>1)throw new LookupError('Multiple terminal channel events; no single-session interpretation is available.');
 const event=terminal[0];let outcome=failed?'transaction failed':success?'transaction succeeded; no supported terminal event':'transaction outcome unknown';
 let channelId=null,payment=null,refund=null;
 if(event&&success){
  if(!HASH.test(event.data.channelId))throw new LookupError('Unsupported channel event layout.');
  channelId=event.data.channelId;
  if(event.method==='Settled'){outcome='settlement observed';payment={minerPaidRaw:sessionAmount(event.data.minerPaid),cooperative:event.data.cooperative===true};}
  else {outcome='timeout refund observed';refund={grossRaw:sessionAmount(event.data.refunded)};}
 }
 const fees=events.filter(e=>e.section==='transactionPayment'&&e.method==='TransactionFeePaid');
 if(fees.length>1)throw new LookupError('Ambiguous transaction fee events.');
 const fee=fees[0]?{payer:fees[0].data.who,amountRaw:sessionAmount(fees[0].data.actualFee),tipRaw:sessionAmount(fees[0].data.tip)}:null;
 // List raw asset issuance without classifying any asset as an Agent voucher.
 const assetIssuances=success?events.filter(e=>e.section==='assets'&&e.method==='Issued').map(e=>({assetId:String(e.data.assetId),owner:String(e.data.owner),amountRaw:sessionAmount(e.data.amount)})):[];
 return {outcome,channelId,payment,refund,transactionFee:fee,assetIssuances,voucherAttribution:'not established'};
}
export async function lookupLiveSession(input,{fetchImpl=fetch,decode=decodeSessionBlock,now=()=>new Date().toISOString()}={}){
 const {tx,block:height}=validateLookup(input.tx,input.block),startedAt=now(),calls=[];
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),22000);
 async function rpc(method,params=[]){
  const request={jsonrpc:'2.0',id:calls.length+1,method,params};
  const response=await fetchImpl(TESTNET.rpc,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(request),signal:controller.signal,redirect:'error'});
  if(!response.ok)throw new LookupError('Testnet RPC returned HTTP '+response.status+'. No automatic retry was made.');
  const reader=response.body?.getReader();let bytes=0,text='';
  if(reader){const chunks=[];try{while(true){const {done,value}=await reader.read();if(done)break;bytes+=value.byteLength;if(bytes>6000000){await reader.cancel();throw new LookupError('RPC response exceeds the lookup size limit.')}chunks.push(Buffer.from(value));}text=Buffer.concat(chunks).toString('utf8')}finally{reader.releaseLock()}}
  else text=await response.text();
  if(Buffer.byteLength(text)>6000000)throw new LookupError('RPC response exceeds the lookup size limit.');
  let body;try{body=JSON.parse(text)}catch{throw new LookupError('Testnet RPC returned invalid JSON.')}
  if(body.jsonrpc!=='2.0'||body.id!==request.id||body.error||body.result==null)throw new LookupError('RPC data is unavailable. Historical state may be pruned or the method unavailable.');
  calls.push({request,response:body});return body.result;
 }
 try{
  const genesis=await rpc('chain_getBlockHash',[0]);
  if(networkIdentity(genesis)!=='matches-opening-genesis')throw new LookupError('Network genesis mismatch. Lookup stopped.',409);
  const finalizedHead=await rpc('chain_getFinalizedHead');if(!HASH.test(finalizedHead))throw new LookupError('Invalid finalized head.');
  const head=await rpc('chain_getHeader',[finalizedHead]);
  if(typeof head.number!=='string'||!/^0x[0-9a-f]+$/i.test(head.number))throw new LookupError('Invalid finalized height.');
  if(BigInt(height)>BigInt(head.number))throw new LookupError('Requested block is beyond the RPC-reported finalized head.',409);
  const blockHash=await rpc('chain_getBlockHash',[height]);if(!HASH.test(blockHash))throw new LookupError('Invalid block hash.');
  const block=await rpc('chain_getBlock',[blockHash]);
  if(!block.block?.header||BigInt(block.block.header.number)!==BigInt(height)||!HASH.test(block.block.header.parentHash))throw new LookupError('Block response mismatch.');
  // Execution uses the parent state runtime, including at runtime-upgrade blocks.
  const metadata=await rpc('state_getMetadata',[block.block.header.parentHash]);
  if(typeof metadata!=='string'||!/^0x(?:[0-9a-f]{2})+$/i.test(metadata))throw new LookupError('Invalid historical metadata.');
  const eventsHex=await rpc('state_getStorage',[EVENTS_KEY,blockHash]);
  const decoded=decode({metadata,block,eventsHex,tx});
  const summary=interpretSessionEvents(decoded.events);
  return {format:'proofline-live-session-receipt',version:1,startedAt,observedAt:now(),network:{label:TESTNET.label,genesisHash:genesis,rpc:TESTNET.rpc},locator:{txHash:tx,blockHash,blockNumber:String(height),extrinsicIndex:decoded.extrinsicIndex},finality:{kind:'reported by configured RPC',head:finalizedHead,number:BigInt(head.number).toString()},...summary,call:decoded.call,metadata:{at:block.block.header.parentHash,sha256:createHash('sha256').update(Buffer.from(metadata.slice(2),'hex')).digest('hex')},evidence:{extrinsicHex:decoded.extrinsicHex,events:decoded.events,rawPhaseRecords:decoded.rawPhaseRecords,rpcCalls:calls},limitations:['Single RPC trust boundary; block inclusion, state proofs and finality are not independently verified.','Only this transaction is inspected. Opening escrow, previous turns and other lifecycle transactions are not reconstructed.','Asset issuance is shown in raw units; voucher role, payer attribution and campaign eligibility are not inferred.','No inference correctness, task quality or airdrop allocation is established.']};
 }catch(error){if(controller.signal.aborted)throw new LookupError('Testnet lookup timed out. No automatic retry was made.',504);if(error instanceof LookupError)throw error;throw new LookupError('Lookup could not decode or retrieve the required historical data.');}
 finally{clearTimeout(timer)}
}
