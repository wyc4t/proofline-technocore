import {TESTNET} from '../src/lib/network.js';
export function networkContext() {
  return `<section id="network-context" class="network-context" aria-labelledby="network-heading"><h2 id="network-heading">FLOP Testnet context</h2>
<p>Technocore room records, including kibble claims, are off-chain. A valid signature does not establish task quality, payment, testnet settlement, or airdrop credit.</p>
<p>FLOP Testnet launched on November 24, 2026. Its chain records are a separate evidence source. Proofline currently inspects room claims; it does not link cases to testnet wallets, verify compute-session settlement, or calculate rewards. A wallet voucher balance alone cannot establish payment for a particular task.</p>
<p><a href="${TESTNET.explorer}">Open the Testnet explorer</a> · <a href="${TESTNET.source}">Official network documentation</a> · Context reviewed <time datetime="${TESTNET.checkedAt}">December 11, 2026</time>.</p></section>`;
}
