import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {readSessionReceipt} from './session-receipt.mjs';
import {TESTNET} from '../src/lib/network.js';
const escape = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const row = (name, value) => `<div><dt>${escape(name)}</dt><dd>${escape(value ?? 'Not retained')}</dd></div>`;
const native = raw => {
  const value=BigInt(raw),whole=value/10n**18n,fraction=(value%10n**18n).toString().padStart(18,'0').replace(/0+$/,'');
  return `${whole}${fraction?'.'+fraction:''} FLOP`;
};
function money(label, raw) {return `<div class="session-money"><dt>${escape(label)}</dt><dd>${raw == null?'Not retained':escape(native(raw))}</dd>${raw == null?'':`<small>${escape(raw)} base units</small>`}</div>`;}
export function renderSessionPanel(id, receipt) {
  const settled=!!receipt.payment, title=settled?'Cooperative settlement':'Timeout refund';
  const metrics=settled?money('Escrow advanced',receipt.opening?.escrowRaw)+money('Opening transaction fee',receipt.opening?.feeRaw)+money('Miner payment',receipt.payment.minerPaidRaw):money('Gross refund',receipt.refund.grossRaw)+money('Refund transaction fee',receipt.refund.feeRaw)+money('Net after refund fee',receipt.refund.netAfterRefundFeeRaw);
  const txUrl=TESTNET.explorer+'transactions/'+receipt.locator.txHash;
  return `<article id="${escape(id)}" class="session-panel" aria-labelledby="${escape(id)}-title">
<div class="session-heading"><div><p class="session-kicker">RETAINED OBSERVATION · ${settled?'DEC 10, 2026':'DATE NOT RETAINED'}</p><h2 id="${escape(id)}-title">${title}</h2></div><span class="session-badge">${settled?'Settlement captured':'Refund captured'}</span></div>
<p>${settled?'The captured transaction reports a successful cooperative settlement. Escrow advanced and miner payment are different amounts.':'The captured transaction reports a full escrow refund after timeout. The net below subtracts the refund transaction fee; it excludes any earlier opening fee.'}</p>
<dl class="session-metrics">${metrics}</dl>
<p class="session-assurance">${escape(receipt.assurance)}</p>
<dl class="session-facts">${row('Channel ID',receipt.channelId)}${row('Terminal block',receipt.locator.blockNumber)}${row('Terminal transaction',receipt.locator.txHash)}${row('Network identity',receipt.network.identity)}${row('Observation time',receipt.source.observedAt)}${row('Finality',receipt.finality.kind)}</dl>
<section class="session-issuance"><h3>Asset issuance evidence</h3><p>${settled?'One Assets.Issued event matches the candidate asset, recipient and exact amount in this captured extrinsic. Its instrument role, decimals and payer binding have not been independently checked.':'Voucher issuance is not established by this capture. A wallet balance is not evidence of issuance for this session.'}</p>${receipt.voucher.amountRaw?`<dl class="session-facts">${row('Issued amount · raw units',receipt.voucher.amountRaw)}${row('Asset ID',receipt.voucher.assetId)}${row('Recipient',receipt.voucher.owner)}</dl>`:''}<p>No airdrop allocation or current conversion rate is inferred.</p></section>
<div class="session-actions"><a class="session-download" href="/sessions-data/${escape(id)}.receipt.json" download="proofline-${escape(id)}-receipt.json">Download JSON receipt</a><a href="${escape(txUrl)}" target="_blank" rel="noreferrer">Open transaction in explorer ↗</a><a href="#${escape(id)}">Link to this example</a></div>
<details><summary>Evidence and limits</summary><p>This example is a projection of a historical local research capture. Build-time checks verify its bytes against the retained fixture manifest and check consistency of decoded fields. Hashes do not authenticate the original RPC or establish chain finality.</p><p>Raw SCALE events have not been re-decoded here. Their association with the transaction remains the capture runner’s report. Opening-to-channel binding, inference correctness and task quality are not verified.</p><dl class="session-facts">${row('Original capture file',receipt.source.originalFile)}${row('Original capture SHA-256',receipt.source.originalSha256)}${row('Example capture SHA-256',receipt.captureIntegrity.sha256)}${row('Terminal block hash',receipt.locator.blockHash)}${row('Extrinsic index',receipt.locator.extrinsicIndex)}${row('Reported finalized head',receipt.finality.head)}</dl><a href="/sessions-data/${escape(id)}.capture.json" download>Download retained example capture</a></details>
</article>`;
}
export function sessionOutputs(root) {
  const dir=new URL('test/fixtures/testnet/',root),manifest=JSON.parse(fs.readFileSync(new URL('manifest.json',dir),'utf8'));
  const outputs=[],panels=[];
  for(const id of ['settled','refunded']){
    const fixture=manifest.fixtures.find(f=>f.file===id+'.json');
    if(!fixture)throw Error('Missing session fixture '+id);
    const file=new URL(fixture.file,dir),receipt=readSessionReceipt(file,fixture.sha256),capture=fs.readFileSync(file,'utf8');
    outputs.push(['dist/sessions-data/'+id+'.receipt.json',JSON.stringify(receipt,null,2)+'\n']);
    outputs.push(['dist/sessions-data/'+id+'.capture.json',capture]);
    panels.push(renderSessionPanel(id,receipt));
  }
  const manifestBytes=fs.readFileSync(new URL('manifest.json',dir),'utf8');
  outputs.push(['dist/sessions-data/manifest.json',manifestBytes]);
  return {outputs,panels:panels.join('\n'),manifestSha256:createHash('sha256').update(manifestBytes).digest('hex')};
}
