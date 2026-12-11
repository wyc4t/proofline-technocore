import {TESTNET, networkIdentity} from './network.js';

const hash = (value, name) => {
  if (typeof value !== 'string' || !/^0x[0-9a-f]{64}$/i.test(value)) throw Error(`Invalid ${name}`);
  return value.toLowerCase();
};
export function sessionAmount(value) {
  if (typeof value === 'number') {
    if (!Number.isSafeInteger(value) || value < 0) throw Error('Unsafe amount');
    value = String(value);
  }
  if (typeof value !== 'string' || !/^(?:0|[1-9][0-9]*|0x[0-9a-f]+)$/i.test(value)) throw Error('Invalid amount');
  const n = BigInt(value);
  if (n >= 2n ** 128n) throw Error('Amount exceeds u128');
  return n.toString();
}
const amount = sessionAmount;
const one = (events, section, method) => {
  const found = events.filter(e => e?.section === section && e.method === method);
  if (found.length !== 1) throw Error(`Expected one ${section}.${method}`);
  return found[0];
};

// Checks consistency of retained decoded observations. Never authenticates the
// source, re-decodes raw SCALE bytes, or verifies block inclusion/finality.
export function sessionReceipt(capture) {
  if (capture?.format !== 'proofline-session-capture' || capture.version !== 1) throw Error('Unsupported capture');
  if (capture.source?.kind !== 'retained-rpc-observation' || !/^[0-9a-f]{64}$/.test(capture.source.originalSha256 || '')) throw Error('Missing source provenance');
  let identity = 'not retained in capture';
  if (capture.observedGenesis != null) {
    if (networkIdentity(capture.observedGenesis) !== 'matches-opening-genesis') throw Error('Genesis mismatch');
    identity = 'capture reports opening Testnet genesis';
  }
  const channelId = hash(capture.channelId, 'channel ID'), terminal = capture.terminal;
  const locator = {txHash:hash(terminal?.txHash,'transaction hash'),blockHash:hash(terminal?.blockHash,'block hash'),blockNumber:amount(terminal?.blockNumber)};
  if (!Number.isSafeInteger(terminal.extrinsicIndex) || terminal.extrinsicIndex < 0) throw Error('Invalid extrinsic index');
  locator.extrinsicIndex = terminal.extrinsicIndex;
  const events = terminal.events;
  if (!Array.isArray(events)) throw Error('Missing decoded events');
  if (events.some(e => e?.section === 'system' && e.method === 'ExtrinsicFailed')) throw Error('Captured transaction failed');
  one(events,'system','ExtrinsicSuccess');
  const terminals = events.filter(e => e?.section === 'computeChannel' && ['Settled','TimedOutRefunded'].includes(e.method));
  if (terminals.length !== 1) throw Error('Missing or ambiguous terminal event');
  const event = terminals[0];
  if (hash(event.data?.channelId,'event channel ID') !== channelId) throw Error('Terminal channel mismatch');
  const fees = events.filter(e => e?.section === 'transactionPayment' && e.method === 'TransactionFeePaid');
  if (fees.length > 1) throw Error('Ambiguous terminal fee');
  const fee = fees.length ? {payer:fees[0].data.who,amountRaw:amount(fees[0].data.actualFee),tipRaw:amount(fees[0].data.tip)} : null;
  const receipt = {
    format:'proofline-session-receipt',version:1,channelId,
    network:{expectedGenesis:TESTNET.genesisHash,identity},
    source:{...capture.source},locator,
    assurance:'Retained capture consistency checked; chain authenticity and finality not independently verified.',
    finality:{kind:'reported by capture',head:hash(capture.reportedFinalizedHead,'reported finalized head')},
    outcome:event.method === 'Settled' ? 'settlement observed in capture' : 'timeout refund observed in capture',
    terminalFee:fee,voucher:{status:'not established'},
    limitations:['No inference correctness or task quality assessment.','Events are treated as belonging to the captured extrinsic; phase binding has not been reverified.','No airdrop allocation or current voucher conversion rule is inferred.'],
  };
  if (event.method === 'Settled') {
    receipt.payment = {minerPaidRaw:amount(event.data.minerPaid),cooperative:event.data.cooperative === true};
    if (capture.opening) receipt.opening = {
      txHash:hash(capture.opening.txHash,'opening transaction'),blockHash:hash(capture.opening.blockHash,'opening block'),
      blockNumber:amount(capture.opening.block),feeRaw:amount(capture.opening.feeRaw),escrowRaw:amount(capture.opening.escrowRaw),
      assurance:'Opening fields reported by capture; opening-to-channel event binding not checked.',
    };
    const candidate = capture.voucherCandidate;
    if (candidate) {
      if (hash(candidate.txHash,'voucher transaction') !== locator.txHash || hash(candidate.blockHash,'voucher block') !== locator.blockHash) throw Error('Voucher locator mismatch');
      const assetId = hash(candidate.assetId,'voucher asset');
      if (typeof candidate.owner !== 'string' || !candidate.owner) throw Error('Missing voucher owner');
      const mints = events.filter(e => e?.section === 'assets' && e.method === 'Issued' && hash(e.data?.assetId,'issued asset') === assetId && e.data.owner === candidate.owner);
      if (mints.length !== 1 || amount(mints[0].data.amount) !== amount(candidate.amount)) throw Error('Voucher mint mismatch');
      receipt.voucher = {status:'matching asset issuance in captured extrinsic',assetId,owner:candidate.owner,amountRaw:amount(candidate.amount),
        limitation:'Instrument role, decimals, payer binding and campaign eligibility not independently checked. Not an allocation guarantee.'};
    }
  } else {
    const gross = amount(event.data.refunded);
    receipt.refund = {grossRaw:gross,feeRaw:null,netAfterRefundFeeRaw:null};
    const summary = capture.refundSummary;
    if (summary) {
      if (amount(summary.grossRefundRaw) !== gross || !fee || fee.payer !== summary.payer || amount(summary.actualFeeRaw) !== fee.amountRaw) throw Error('Refund summary mismatch');
      const transfers = events.filter(e => e?.section === 'balances' && e.method === 'Transfer' && e.data.to === summary.payer && amount(e.data.amount) === gross);
      if (transfers.length !== 1) throw Error('Refund transfer mismatch');
      const net = BigInt(gross) - BigInt(fee.amountRaw);
      if (net < 0n || amount(summary.netRefundRaw) !== net.toString()) throw Error('Refund arithmetic mismatch');
      receipt.refund = {grossRaw:gross,feeRaw:fee.amountRaw,netAfterRefundFeeRaw:net.toString(),recipient:summary.payer};
    }
  }
  return receipt;
}
