import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {sessionReceipt,sessionAmount} from '../src/lib/session-receipt.js';
import {readSessionReceipt} from '../scripts/session-receipt.mjs';
const directory='test/fixtures/testnet/';
const load=name=>JSON.parse(fs.readFileSync(directory+name+'.json','utf8'));
const event=(capture,method)=>capture.terminal.events.find(e=>e.method===method);

test('retained settlement separates escrow, miner payment, fees and raw asset issuance',()=>{
 const c=load('settled'),r=sessionReceipt(c);
 assert.equal(r.outcome,'settlement observed in capture');
 assert.equal(r.opening.escrowRaw,'500000000000000000');
 assert.equal(r.opening.feeRaw,'12203421094874632');
 assert.equal(r.payment.minerPaidRaw,'425000000000000000');
 assert.equal(r.voucher.amountRaw,'500000000000000000');
 assert.match(r.voucher.status,/captured extrinsic/);
 assert.match(r.assurance,/not independently verified/);
 assert.ok(!('taskQuality' in r));
});
test('retained refund preserves exact arithmetic and missing network identity',()=>{
 const r=sessionReceipt(load('refunded'));
 assert.equal(r.refund.grossRaw,'500000000000000000');
 assert.equal(r.refund.feeRaw,'15600799040882934');
 assert.equal(r.refund.netAfterRefundFeeRaw,'484399200959117066');
 assert.equal(r.network.identity,'not retained in capture');
 assert.equal(r.voucher.status,'not established');
});
test('wrong genesis, channel, missing success and failure events cannot yield a receipt',()=>{
 for(const mutate of [c=>c.observedGenesis='0x'+'ff'.repeat(32),c=>event(c,'Settled').data.channelId='0x'+'ee'.repeat(32),c=>c.terminal.events=c.terminal.events.filter(e=>e.method!=='ExtrinsicSuccess'),c=>c.terminal.events.push({section:'system',method:'ExtrinsicFailed'})]){
  const c=load('settled');mutate(c);assert.throws(()=>sessionReceipt(c));
 }
});
test('duplicate and mixed terminal events are ambiguous',()=>{
 for(const extra of [{section:'computeChannel',method:'TimedOutRefunded',data:{channelId:load('settled').channelId,refunded:'1'}},event(load('settled'),'Settled')]){
  const c=load('settled');c.terminal.events.push(extra);assert.throws(()=>sessionReceipt(c),/ambiguous/);
 }
});
test('absent mint stays unknown; claimed mint requires matching locator, recipient, asset and exact amount',()=>{
 const absent=load('settled');delete absent.voucherCandidate;assert.equal(sessionReceipt(absent).voucher.status,'not established');
 for(const mutate of [c=>c.voucherCandidate.txHash='0x'+'00'.repeat(32),c=>c.voucherCandidate.blockHash='0x'+'00'.repeat(32),c=>c.voucherCandidate.owner='different',c=>c.voucherCandidate.assetId='0x'+'00'.repeat(32),c=>c.voucherCandidate.amount='1',c=>c.terminal.events=c.terminal.events.filter(e=>e.method!=='Issued')]){
  const c=load('settled');mutate(c);assert.throws(()=>sessionReceipt(c));
 }
});
test('refund summary must match event, fee payer, exact transfer and arithmetic',()=>{
 for(const mutate of [c=>c.refundSummary.netRefundRaw='1',c=>c.refundSummary.payer='different',c=>event(c,'TimedOutRefunded').data.refunded='1',c=>c.terminal.events=c.terminal.events.filter(e=>e.method!=='Transfer')]){
  const c=load('refunded');mutate(c);assert.throws(()=>sessionReceipt(c));
 }
});
test('amounts preserve integers beyond floating precision and reject malformed or unsafe values',()=>{
 assert.equal(sessionAmount('9007199254740993'),'9007199254740993');
 assert.equal(sessionAmount('0x06f05b59d3b20000'),'500000000000000000');
 for(const bad of [9007199254740992,1.5,-1,'1.5','1e18','-1','',null,'00',(2n**128n).toString()])assert.throws(()=>sessionAmount(bad));
});
test('caller-pinned file digest detects changed bytes; matching digest does not authenticate source',()=>{
 const manifest=JSON.parse(fs.readFileSync(directory+'manifest.json','utf8'));
 for(const f of manifest.fixtures)assert.match(readSessionReceipt(directory+f.file,f.sha256).captureIntegrity.status,/not source authentication/);
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'proofline-session-'));
 try{
  const bytes=fs.readFileSync(directory+'settled.json');const pin=createHash('sha256').update(bytes).digest('hex');
  fs.writeFileSync(path.join(dir,'altered.json'),Buffer.concat([bytes,Buffer.from(' ')]));
  assert.throws(()=>readSessionReceipt(path.join(dir,'altered.json'),pin),/SHA-256 mismatch/);
 }finally{fs.rmSync(dir,{recursive:true,force:true})}
});
