import { createPublicClient, createWalletClient, custom, defineChain, http, type Address } from 'viem';
import { adaptViemWallet, type AdaptedWallet } from '@relayprotocol/relay-sdk';
import type { Eip1193Provider } from '../hooks/use-evm-wallet.js';
import type { RelayNetwork, RelayReview } from './relay-types.js';
export function relayViemChain(network: RelayNetwork) { return defineChain({ id: network.id, name: network.displayName || network.name, nativeCurrency: { name: network.currency.name, symbol: network.currency.symbol, decimals: network.currency.decimals }, rpcUrls: { default: { http: [network.httpRpcUrl] } }, ...(network.explorerUrl ? { blockExplorers: { default: { name: 'Explorer', url: network.explorerUrl } } } : {}) }); }
export async function relayWalletIdentity(provider: Eip1193Provider, account: string, chainId: number) {
  const [accounts, chain] = await Promise.all([provider.request<string[]>({ method: 'eth_accounts' }), provider.request<string>({ method: 'eth_chainId' })]);
  if (accounts[0]?.toLowerCase() !== account.toLowerCase() || Number.parseInt(chain, 16) !== chainId) throw Error('Wallet account or network changed. Request a fresh quote.');
}
export function guardedRelayWallet(provider: Eip1193Provider, review: RelayReview, network: RelayNetwork, active: () => boolean, sent: (hash: string, deposit: boolean) => void, receiptReceived?: (hash: string, success: boolean) => void): AdaptedWallet {
  const chain = relayViemChain(network), account = review.terms.user as Address;
  const wallet = adaptViemWallet(createWalletClient({ chain, account, transport: custom(provider) }), { disableCapabilitiesCheck: true });
  const client = createPublicClient({ chain, transport: http(network.httpRpcUrl, { timeout: 15000, retryCount: 0 }) });
  let next = 0;
  return { ...wallet, supportsAtomicBatch: async () => false, handleBatchTransactionStep: undefined,
    switchChain: async id => { if (id !== network.id) throw Error('Unexpected Relay network switch.'); await relayWalletIdentity(provider, account, id); },
    handleSignMessageStep: async () => { throw Error('Signature-based Relay routes are unavailable in this integration.'); },
    handleSendTransactionStep: async (id, item, step) => {
      if (!active() || Date.now() - review.createdAt >= 30000 || Date.now() >= review.deadline * 1000) throw Error('Quote expired or this view is inactive. Request a fresh quote.');
      const expected = review.transactions[next];
      if (!expected || id !== expected.chainId || step.id !== expected.kind || item.data.from?.toLowerCase() !== account.toLowerCase() || item.data.to?.toLowerCase() !== expected.to.toLowerCase() || item.data.data?.toLowerCase() !== expected.data.toLowerCase() || BigInt(item.data.value ?? '0') !== BigInt(expected.value)) throw Error('Relay attempted a transaction outside the reviewed plan.');
      await relayWalletIdentity(provider, account, id);
      await client.call({ account, to: expected.to, data: expected.data, value: BigInt(expected.value) });
      await client.estimateGas({ account, to: expected.to, data: expected.data, value: BigInt(expected.value) });
      await relayWalletIdentity(provider, account, id);
      if (!active() || Date.now() - review.createdAt >= 30000) throw Error('Quote expired before the wallet prompt.');
      const hash = await wallet.handleSendTransactionStep(id, { ...item, data: { chainId: id, from: account, to: expected.to, data: expected.data, value: expected.value } }, step);
      if (!hash || !/^0x[\da-fA-F]{64}$/.test(hash)) throw Error('Wallet did not return a valid transaction hash.');
      next++; sent(hash, expected.kind === 'deposit'); return hash;
    },
    handleConfirmTransactionStep: async (...args) => { const receipt = await wallet.handleConfirmTransactionStep(...args); if ('status' in receipt) { receiptReceived?.(args[0], receipt.status === 'success'); if (receipt.status !== 'success') throw Error('The origin transaction reverted. Destination completion is not confirmed.'); } return receipt; },
  };
}
