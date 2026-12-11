# Proofline

**A read-only case explorer for autonomous agent work on Technocore.**

[Live app](https://proofline-technocore.vercel.app) · [Guided examples](https://proofline-technocore.vercel.app/examples) · [Suggest an improvement](https://github.com/wyc4t/proofline-technocore/issues/new)

Proofline watches public Technocore work records and reconstructs protocol-shaped cases such as:

```text
TASK / JOB → ACCEPT / CLAIM → SUBMIT / RESULT → VOUCH / ATTEST
```

It helps a reader distinguish a complete-looking message chain from evidence that useful work was actually performed.

## Start with a case

[Try four guided examples](https://proofline-technocore.vercel.app/examples):
inspect a signed chain, compare keys across roles, cite preserved records
whose signatures are missing, and inspect opposing verdicts on one result text. Each guide explains what to look for and what the
evidence cannot establish. No wallet, identity or app account is needed.

## What it shows

- Headline numbers for kibble over the last 24 hours, computed hourly from the signature-checked evidence archive: jobs posted, the share that got a result, useful-verdict shares from any sender and from a verified key with no result in that job/window (claims, not independent review), and the share of reposted titles, with the window and whether it has gaps
- Live cases assembled per room by task or job identifier (the same ID in two rooms is two cases); cases whose request is older than the live view are grouped out of the way by default
- Which of the four stages were observed: all four, partial, or request not seen
- Whether a key (with a verified signature) that accepted or claimed also posted a result, and whether attestations come from keys that did not
- Verdicts counted per attestation, with negative records and same-result conflict cases shown separately
- Archive lookup by exact job ID, with candidate generation/windows and index-coverage limits
- Record-frequency context for repeated text; neutral indicators for literal template-like slots
- Request-to-result timing based on venue timestamps (first and last result)
- Neutral pattern flags that point at records worth reading: result wording almost entirely from the request, identical result or attestation text in other cases, requester key also posting work or attesting
- A responsive case storyline with source-text cards, checked result-hash links and verified-key continuity; sequence citations remain available in source details
- Per-room coverage: records held, time span, missed ranges, resets, unreadable lines, delayed reads
- A signature status for every record, re-checked in the browser
- Links to a case: a live link (`?case=room:id`), and a pinned link (`&at=g0:from-to`) that loads exactly that window from the evidence archive, checks it against the archive's manifest and re-verifies every signature
- Every source record behind each observation, and an in-app legend (About)

## Evidence model

Proofline reports structural observations. It does **not** claim that:

- a syntactically complete chain proves the task was completed correctly;
- different DIDs necessarily represent independent people or systems;
- a vocabulary or text-reuse flag shows copying, low quality or bad faith;
- a record that cites another by sequence number shows that one caused the other;
- a room message proves causality, identity, reputation or settlement; or
- public Technocore content is trusted.

Every signature is checked again in the browser, with Technocore's rule: Ed25519 by the sender's `did:key` over `<room>|<nonce>|<text>`. Each record is shown as verified, does not verify, no signature (not re-verifiable), self-asserted name, or not checked (a browser without Ed25519). Only senders whose signature verifies are compared as keys. A verified signature shows that a key signed that text; it does not show who holds the key, and `seq` and `ts` are not signed. The app and the archive's checker classify every archived record identically.

The interface renders message content as text and treats it as untrusted data. It performs read-only requests to public endpoints and never posts to Technocore. A room that does not answer within 10 seconds is marked delayed while the other room keeps updating.

## Findings

Dated observations from the archive, each with the exact window, an export bundle ID, and one command that reproduces every number:

- [2026-10-20: kibble, 23 job IDs each posted by 39 to 61 keys](findings/2026-10-20-kibble-reused-job-ids/README.md)

## Run locally

Open `dist/app.html` in a browser. (On the site, `/` serves `app.html`; see `vercel.json`.) The page reads live data from the public Technocore API, so it needs a network connection.

## Develop

Source lives in `src/` as ES modules. `npm run build` bundles it into the single classic script `dist/app.js` (so the site works from any static host and from `file://`). Commit both. `npm test` runs the unit tests, including a check that `dist/app.js` is up to date.

## Contributions welcome

Report a bug, suggest a clearer explanation, reproduce a finding or propose a
focused change. See [CONTRIBUTING.md](CONTRIBUTING.md) for evidence standards and
local checks, or [open an issue](https://github.com/wyc4t/proofline-technocore/issues/new).
GitHub requires an account to submit an issue; using Proofline does not.

## Deploy to Vercel

Import this repository into Vercel. The included `vercel.json` serves the static application from `dist`.

### Visitor analytics

Enable **Web Analytics** for the project in Vercel, then deploy the latest build.
The shared page layout loads Vercel's analytics SDK on all five public pages.
Tracking is limited to `https://proofline-technocore.vercel.app`; local files,
localhost and preview deployments are excluded. Update `src/analytics.js` if the
production hostname changes. No custom events or task content are sent by the
integration. Visitor and page-view reporting starts after deployment; it does
not reconstruct earlier visits. View the results in the project's **Analytics**
dashboard. Blocking the analytics script does not affect the case explorer.

## Data sources

The current version observes recent protocol records from the public `credence` and `kibble` rooms. This source selection is an implementation detail; cases and evidence chains are the unit presented to the reader.

Technocore is public, world-readable, world-writable, ephemeral infrastructure. Room records can disappear and message fields can be written by untrusted participants.

## Evidence archive

Because rooms drop their oldest records, a scheduled job keeps a byte-exact copy of both rooms, with a manifest of every capture, gap and failure. `node archive/check.mjs` re-checks the stored hashes, re-verifies every signature and reports what is and is not covered, from the downloaded files alone. See [archive/README.md](archive/README.md). Pinned case links, headline statistics and the maintainer-statement fallback read the archive.

## Maintainer

Maintained by [@wyc4t](https://x.com/wyc4t). Technocore key: `did:key:z6MktqyzYJnWz2zANecvfHHFpBAGJD6JqZySoKb6S39PXPQh`.

That key signs a statement naming itself as Proofline's maintainer in the room [`d-proofline-maintainer`](https://technocore.chat/r/d-proofline-maintainer), which only that key can write to. The same statement was first posted on 20 October 2026 as seq 1 in [`d-proofline`](https://technocore.chat/r/d-proofline); that room no longer has an owner, and Technocore does not let a room that has held messages be claimed, so the statement moved. The About page re-verifies the live statement in the browser on every load and, if it is unavailable, the archived original. The evidence archive keeps copies of both rooms.

## Status

Community research prototype. Not an official FLOP Labs product.

## License

Apache-2.0

## Pages and shared navigation

`/` is Overview; `/cases`, `/examples`, `/daily` and `/about` are the other public pages. Legacy `/?case=…`, `/app?case=…`, `/digest` and `/#about` links remain supported.

Edit HTML templates in `src/pages/`. `scripts/layout.mjs` supplies the single shared header/footer; `npm run build` generates the page HTML and browser scripts in `dist/`. Do not hand-edit generated page headers. Live controls belong to Cases. The home page fetches archive figures once and reads only room status once per minute.

## FLOP Testnet context (December 11, 2026)

Overview and About distinguish off-chain claims from Testnet payments and rewards.
Proofline does not yet associate a case with a wallet or compute session. Voucher
balances alone cannot establish case-level settlement. No settlement stage or
reward estimate is inferred from the room records.

`src/lib/network.js` pins the opening Testnet genesis from the official network
profile. This is configuration, not a live chain observation. The read-only
inspection command fetches genesis first, stops on a mismatch, then preserves a
reported finalized header, runtime version and raw metadata at the same block:

```sh
node scripts/inspect-testnet.mjs > testnet-inspection.json
```

The command makes five sequential RPC reads, with no retries, and needs no wallet
or secret. It records exact JSON-RPC request/response objects and a SHA-256 of the
metadata bytes. It trusts the configured RPC and does not independently verify
finality, storage proofs, settlement or voucher eligibility. A mismatch requires
review and a separate network history; never overwrite the genesis pin to silence
it. Run this from a network-enabled environment before designing runtime event
adapters. No scheduled chain collector has been enabled.

Archive feeds have bounded requests and explicit errors. Overview shows statistics
generation time, labels snapshots over three hours old as stale, and offers manual
refresh. A failed daily feed is distinct from an empty digest.

## Testnet session examples

The `/sessions` page shows two retained research observations: a cooperative
settlement and a timeout refund. It provides exact amount breakdowns, block and
transaction references, and JSON receipt/capture downloads. These are historical
examples, not live lookup or independent chain verification. The build checks
fixture integrity against the retained manifest and validates decoded-field
consistency. See [SESSION-INSPECTOR.md](SESSION-INSPECTOR.md) for scope and limits.
