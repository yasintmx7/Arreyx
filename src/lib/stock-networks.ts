import { base, robinhood } from 'viem/chains';
export type StockChainId = 8453 | 4663;
export const stockNetworks = [{ id: 8453, name: 'Base', issuer: 'Coinbase', gecko: 'base', dex: 'base' }, { id: 4663, name: 'Robinhood Chain', issuer: 'Robinhood', gecko: 'robinhood', dex: 'robinhood' }] as const;
export const stockChain = (id: StockChainId) => id === 8453 ? base : robinhood;
export function stockNetwork(id: number) { const network = stockNetworks.find(n => n.id === id); if (!network) throw Error('No verified stock integration exists for this network.'); return network; }
