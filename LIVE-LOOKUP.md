# Live Testnet transaction lookup

Prepared December 11, 2026. Local branch: `feat/live-session-lookup`.
Depends on the Sessions work in PR #33. Not published or deployed.

## User behavior

Sessions has a lookup form for transaction hash and decimal block number. The block
number is required: the first adapter uses direct RPC without a chain scan or an
unverified indexer. Results show transaction outcome, supported terminal channel,
miner payment or gross refund, transaction fee and its payer, and raw asset issues.
The user can download a JSON receipt with decoded events and raw RPC evidence.
The historical examples remain available and explicitly labeled.

## Read path and trust

GET /api/session?tx=0x…&block=1247135 validates both identifiers, then makes seven
sequential reads to the fixed official Testnet HTTP RPC:

1. chain_getBlockHash(0), checked against the configured opening genesis.
2. chain_getFinalizedHead.
3. chain_getHeader(finalizedHead), rejecting requested blocks beyond that height.
4. chain_getBlockHash(requestedHeight).
5. chain_getBlock(blockHash), checking the requested height.
6. state_getMetadata(parentHash), the runtime in the block's execution parent state.
7. state_getStorage(System.Events, blockHash).

The decoder hashes extrinsic bytes to find the requested transaction, decodes only
that extrinsic, and filters events to its ApplyExtrinsic phase. Unknown signed
extensions stop interpretation of signed extrinsics. Missing historical state,
unsupported schemas, wrong network, failed transactions and RPC errors never
become a successful settlement claim. The event mapper follows the field-naming
behavior observed in the installed official FLOP SDK 0.17.0.

The adapter uses @polkadot/types 17.0.2 and retains exact integer amounts. It trusts
one configured RPC. It does not independently verify block roots, storage proofs
or finality. A successful extrinsic without a supported terminal event remains a
successful transaction with no supported terminal event. Assets.Issued events do
not imply Agent voucher attribution, eligibility, task quality or airdrop credit.
Opening escrow and earlier session turns are not reconstructed in this version.

Requests have a 22-second abort budget, no automatic retries, a 6 MB per-response
cap and a 4 MB exported receipt cap. The client has a 28-second timeout. There is no
polling, signing, account connection, faucet claim or spending. API responses are
not cached. The endpoint accepts no arbitrary upstream URL or RPC method.

## Validation and limits

Seven focused tests cover bounded reads, historical metadata selection, rejected
inputs and wrong genesis, failure/nonterminal semantics, API method/error handling,
real SCALE decoding and the browser lookup/export/error flow. The decoder control
uses metadata from @polkadot/types-support 17.0.2 static-substrate.js and a synthetic
system.remark/ExtrinsicSuccess transaction. It is not FLOP chain evidence. An
initial attempt to construct that synthetic EventRecord from an object was
invalid; the retained fixture uses canonical encoded bytes instead.

The live verification attempt used settlement transaction
0xc40a9dd584bb5074c1fec63d464a5d976cf73587827d14d18f5a25476d33ce43,
block 1247135, and failed at network retrieval in this restricted workspace. No
successful fresh FLOP lookup or browser layout check is claimed. Dependencies and
lock entries were reused from installed packages; a clean network install was not
performed here. This is ready for a preview verification, not a claim of validated
production compatibility with the current FLOP runtime.

Required preview gate: successfully inspect that known settlement and the refund
0xdbfcc1a8f74aa043a968855b4c8ba3c230ac41040a3edcfa5e2847782e201ffa
at block 1264800, inspect an absent hash/error, test mobile rendering, and download
a receipt. If the current runtime needs custom signed-extension definitions,
review and implement them against its metadata before production merge.

Sources reviewed: https://docs.flop.network/networks/testnet (opening identity),
installed @polkadot/types 17.0.2 metadata and event decoder implementation, installed
@flop-labs/sdk 0.17.0 compute-channel/flop-submitter.js, and the retained local
FLOP-EXP-004 observations. Older sources establish historical observations only.

## Proposed PR

Title: Add read-only Testnet transaction lookup and JSON evidence export

The Sessions page accepts a transaction hash and block number, reads the exact
Testnet block, decodes historical events for that extrinsic and exports a JSON
receipt. It distinguishes settlement, refund, failed and nonterminal transactions,
and keeps raw asset issuance separate from voucher attribution.

Validation covers mocked RPC, real SCALE control decoding and browser rendering
logic. Live FLOP connectivity remains unverified in the restricted workspace; the
known settlement and refund must be checked in preview before production merge.
