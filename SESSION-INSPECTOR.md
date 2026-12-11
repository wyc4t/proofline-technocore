# Session inspector — step 1

Prepared December 11, 2026. Local branch: `feat/session-receipts`.
Not published, merged or deployed. Builds on the Testnet context update in PR #32.

## Completed

A browser-compatible receipt model and read-only offline CLI normalize two retained
FLOP-EXP-004 observations: a cooperative settlement and a timeout refund. No live
requests, signing, spending or additional inference sessions were performed.

Fixtures are allowlisted projections of the original captured reports. Their
manifest pins the exact projection bytes and records original source file hashes.
The original evidence remains under `research/FLOP-EXP-004-proofline-benchmark/`.
No benchmark prompts, responses or wallet balances are copied into the fixtures.

The model checks recorded transaction success, one terminal channel event, exact
channel/transaction/block references, precise integer amounts, and matching asset
issuance when a candidate is supplied. Refund summaries must match the recorded
transfer, fee payer and arithmetic. The CLI also requires a caller-supplied capture
digest. Hash checks establish integrity against that pin, not source authenticity.

## What the retained examples show

| Example | Retained amounts and outcome |
| --- | --- |
| Cooperative settlement | 0.5 FLOP escrow advanced; 0.012203421094874632 FLOP opening fee; 0.425 FLOP miner payment. A matching Assets.Issued event is retained separately in raw asset units. |
| Timeout refund | 0.5 FLOP gross refund; 0.015600799040882934 FLOP refund transaction fee; 0.484399200959117066 FLOP net credit after that fee. This does not include the earlier opening fee. |

These are historical capture observations, not freshly checked chain facts.
No voucher balance change is used to infer issuance. Instrument role, decimals,
payer binding and campaign eligibility are not independently rechecked. No airdrop
allocation, task-quality result or inference-correctness claim is produced.

The settled capture embeds the opening Testnet genesis. The refund capture does
not embed a genesis value or observation timestamp. Those fields remain unknown;
its experiment context must not be presented as independently checked identity.
Raw SCALE phase records are retained but not decoded by this parser. Decoded event
phase binding, block inclusion and finality remain assertions of the original
capture runner. A future live adapter must retrieve historical metadata and
establish those bindings explicitly.

## Reproduce

Run from this checkout. This prints receipts and performs no network or writes:

```sh
node --input-type=module -e 'import fs from "node:fs"; import {readSessionReceipt} from "./scripts/session-receipt.mjs"; const root="test/fixtures/testnet/"; const m=JSON.parse(fs.readFileSync(root+"manifest.json")); for(const f of m.fixtures) console.log(JSON.stringify(readSessionReceipt(root+f.file,f.sha256),null,2));'
```

Eight focused tests cover valid captures, failure and missing-success events,
channel/genesis mismatch, ambiguous terminal events, missing or conflicting mint
evidence, refund arithmetic, exact large integers and changed capture bytes.
`npm run check` checks that existing generated assets remain current.

## Step 2 completed locally

A new `/sessions` page in the existing Proofline application renders the two
retained examples. It is linked from the shared navigation and Overview. Users
can switch examples, open direct `#settled` and `#refunded` links, inspect exact
amounts and source references, open the historical transaction in FLOPScan, and
download the normalized receipt, example capture and manifest.

The page is generated from pinned captures at build time and makes no live chain
requests. Both examples and downloads remain in static HTML without JavaScript;
a small script enhances example switching. Untrusted captured text is escaped.
Native FLOP amounts use 18 base-unit decimal places with exact raw values shown;
asset issuance stays in raw units without guessing instrument decimals.

Validation: all 13 receipt/page tests pass. The full suite has 200 passes and four
existing ownership CLI tests blocked by `listen EPERM` on localhost. Build,
generated-file consistency, script syntax and whitespace checks pass. Browser
policy blocked file-URL preview, so visual layout has not been inspected in a
browser. No public branch update, PR, deployment, signing or spending occurred.

## Proposed follow-up PR

Title: Add historical Testnet session examples and downloadable evidence receipts

Proofline gains a Sessions page with a captured cooperative settlement and timeout
refund. It separates escrow, miner payment and transaction fees, preserves unknown
network evidence, and offers downloadable JSON receipts and source captures.
Build-time integrity and consistency checks reject altered or conflicting inputs.
All examples are explicitly historical; live lookup is not available yet.

Validation: 200 tests pass; four existing localhost-server tests are blocked by
the workspace. Build and generated-file checks pass. Browser preview remains
unverified because local file URLs are blocked.

This change builds on the Testnet context update in PR #32 and includes the receipt
model from step 1. It does not merge or deploy either update.

## Next step

Add one bounded live lookup adapter after fresh read-only Testnet metadata and
historical-event access have been verified. Do not silently route
Testnet identifiers to the connected Devnet service. No leaderboard, wallet
connection or DID-to-wallet binding is needed for this first inspector.
