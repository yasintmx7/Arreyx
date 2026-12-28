import type { Quote, RelayChain } from '@relayprotocol/relay-sdk';
export type RelayToken = { chainId: number; address: `0x${string}`; name: string; symbol: string; decimals: number; metadata?: { rwa?: unknown } };
export type RelayNetwork = RelayChain & { vmType: 'evm'; id: number; currency: { address: string; symbol: string; name: string; decimals: number }; protocol: { v2: { chainId: string; depository: string } }; httpRpcUrl: string };
export type RelayTerms = { originChainId: number; destinationChainId: number; originCurrency: string; destinationCurrency: string; user: string; recipient: string; amount: string; slippageTolerance: string };
export type RelayTransaction = { chainId: number; from: `0x${string}`; to: `0x${string}`; data: `0x${string}`; value: string; kind: 'approve' | 'deposit' };
export type RelayReview = { quote: Quote; terms: RelayTerms; transactions: RelayTransaction[]; createdAt: number; deadline: number; minimumAmount: string; expectedAmount: string };
