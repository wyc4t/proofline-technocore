// Opening network identity from official documentation, checked 2026-12-11.
// Configuration is not an observation of the currently connected chain.
export const TESTNET = Object.freeze({
  label: 'FLOP Testnet',
  chainId: 'flop_testnet',
  rpc: 'https://testnet.flop.network/',
  websocket: 'wss://testnet.flop.network/',
  genesisHash: '0x918abd58fb16306b30ef3886514cfaebffecb4de43e82b6f8ec4795c43cfd800',
  explorer: 'https://testnet.flopscan.io/',
  source: 'https://docs.flop.network/networks/testnet',
  checkedAt: '2026-12-11',
});
export function networkIdentity(observed) {
  if (typeof observed !== 'string' || !/^0x[0-9a-f]{64}$/i.test(observed)) throw Error('Invalid genesis hash');
  return observed.toLowerCase() === TESTNET.genesisHash ? 'matches-opening-genesis' : 'genesis-mismatch';
}
