# Testnet context and feed reliability update

Prepared December 11, 2026. Local implementation; not published or deployed.

## Proposed PR

Title: Clarify FLOP Testnet context and make archive feed failures visible

Proofline's Overview and About now explain the boundary between off-chain
Technocore claims and Testnet settlement. They link to official network information
and the Testnet explorer, and date the context statement. Room statistics are not
presented as payment evidence or airdrop credit.

The daily digest now times out failed reads and distinguishes unavailable data
from an empty digest. Overview shows statistics generation time, warns about stale
snapshots, and offers manual refresh. Bounded feed reads cover response bodies.

A shared configuration pins the official opening Testnet genesis. A read-only
inspection CLI records the reported finalized header, runtime and raw metadata at
one block; it stops on a different genesis or any RPC failure. No wallet linkage,
settlement inference, scheduled collector, signing or spending is introduced.

## Validation

- Build, generated-file consistency, JavaScript syntax and diff whitespace checks pass.
- 187 of 191 tests pass, including all seven new tests. Four existing ownership CLI
  tests fail with `listen EPERM` because this environment forbids binding localhost.
- The daily renderer test harness now strips both ES imports and injects the real
  feed helper with a fixture fetch. This accommodates the new shared feed module.
- Direct network attempts fail DNS resolution for the live site and Testnet RPC.
  The CLI consequently exits without producing a successful inspection. Live
  rendering and runtime metadata decoding have not been verified.

## Provenance and scope

Fresh GitHub main lookup: `409fb4b7bce3958351b3295398ab536cbf0968e6`, source tree
`0cf9e5976d09ba22bd89179aecf6dda42dd72b57`. The local starting revision
`acab4ea44ce7baa4b218c7b8b5d866858460fe91` has that same source tree. Existing
November settlement prototype files remain in their original checkout and were
not copied into this release.

Official opening identity source, read December 11:
https://docs.flop.network/networks/testnet

Current statistics retrieved through GitHub:
https://raw.githubusercontent.com/wyc4t/proofline-technocore/archive-data/stats/latest.json
Generation observed: December 11, 2026, 07:55:14.500 UTC. This establishes that the
feed was being generated; it does not establish that a browser could fetch it.

## Next implementation gate

Capture live metadata from a network-enabled environment and decode the actual
settlement/voucher event schemas before implementing an adapter. Preserve exact
session and block references. Case-level settlement also requires explicit case to
session attribution. DID and wallet proofs, aggregate voucher balances and session
settlement must retain separate meanings. The activation block and reward rules
have not been independently refreshed in this update.
