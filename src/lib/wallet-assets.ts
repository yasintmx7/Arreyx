import { formatUnits, getAddress } from 'viem';
import bs58 from 'bs58';
import { getCatalogChains, getCatalogTokens } from './lifi-catalog';
import { solanaRpcUrl } from './network-config';

export const SOLANA_ID = 1151111081099710;
export const WALLET_NETWORKS = [
  { id: 1, name: 'Ethereum', symbol: 'ETH', api: 'https://eth.blockscout.com', explorer: 'https://eth.blockscout.com', logo: '/home/networks/ethereum.svg' },
  { id: 8453, name: 'Base', symbol: 'ETH', api: 'https://base.blockscout.com', explorer: 'https://base.blockscout.com', logo: '/home/networks/base.svg' },
  { id: 42161, name: 'Arbitrum', symbol: 'ETH', api: 'https://arbitrum.blockscout.com', explorer: 'https://arbitrum.blockscout.com', logo: '/home/networks/arbitrum.svg' },
  { id: 10, name: 'OP Mainnet', symbol: 'ETH', api: 'https://optimism.blockscout.com', explorer: 'https://optimism.blockscout.com', logo: '/home/networks/optimism.svg' },
  { id: 100, name: 'Gnosis', symbol: 'xDAI', api: 'https://gnosis.blockscout.com', explorer: 'https://gnosis.blockscout.com', logo: null },
  { id: SOLANA_ID, name: 'Solana', symbol: 'SOL', api: null, explorer: 'https://explorer.solana.com', logo: '/home/networks/solana.svg' },
] as const;
export type WalletNetwork = typeof WALLET_NETWORKS[number];
export type WalletAsset = { key: string; chainId: number; address: string | null; symbol: string; name: string; amount: string; usd: number | null; icon: string | null };
export type WalletAssetResult = { assets: WalletAsset[]; unavailable: string[]; readable: boolean };
export type WalletAccounts = { evm: string | null; solana: string | null };
const zeroAddress = '0x0000000000000000000000000000000000000000';
const SOL_PROGRAMS = ['TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA', 'TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb'];
export function validEvm(value: unknown): value is string { return typeof value === 'string' && /^0x[\da-fA-F]{40}$/.test(value) && value.toLowerCase() !== zeroAddress; }
export function validSolana(value: unknown): value is string { if (typeof value !== 'string' || value.length < 32 || value.length > 44) return false; try { return bs58.decode(value).length === 32; } catch { return false; } }
export function shortAddress(address: string) { return `${address.slice(0, 6)}…${address.slice(-4)}`; }
const text = (value: unknown, fallback: string, max = 70) => typeof value === 'string' && value.trim() ? value.trim().slice(0, max) : fallback;
const decimal = (value: unknown) => typeof value === 'number' ? value : typeof value === 'string' && /^\d{1,3}$/.test(value) ? Number(value) : NaN;
function rawAmount(value: unknown): bigint | null { if (typeof value !== 'string' || !/^\d{1,80}$/.test(value)) return null; try { return BigInt(value); } catch { return null; } }
export function knownUsd(amount: string, price: unknown): number | null {
  if ((typeof price !== 'string' && typeof price !== 'number') || String(price).trim() === '') return null;
  const unitPrice = Number(price), quantity = Number(amount), usd = quantity * unitPrice;
  return Number.isFinite(unitPrice) && unitPrice >= 0 && Number.isFinite(usd) && usd >= 0 ? usd : null;
}
export function formatAssetAmount(amount: string) {
  const [whole, fraction = ''] = amount.split('.');
  if (whole === '0' && fraction && Number(amount) < 0.000001) return '<0.000001';
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const visible = fraction.slice(0, whole === '0' ? 8 : 5).replace(/0+$/, '');
  if (grouped.length > 18) return new Intl.NumberFormat('en-US', { notation: 'scientific', maximumFractionDigits: 3 }).format(Number(amount));
  return visible ? `${grouped}.${visible}` : grouped;
}
export function walletMoney(value: number) { return value > 0 && value < .01 ? '<$0.01' : new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', ...(value >= 1e9 ? { notation: 'compact' as const } : {}) }).format(value); }
function makeAsset(network: WalletNetwork, address: string | null, raw: bigint, decimals: number, symbol: string, name: string, price: unknown, icon: string | null): WalletAsset | null {
  if (raw <= 0n || !Number.isInteger(decimals) || decimals < 0 || decimals > 255) return null;
  const amount = formatUnits(raw, decimals);
  return { key: `${network.id}:${address && network.id !== SOLANA_ID ? address.toLowerCase() : address ?? 'native'}`, chainId: network.id, address, name, symbol, amount, usd: knownUsd(amount, price), icon };
}
function record(value: unknown): Record<string, unknown> | null { return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : null; }
export function parseIndexedTokens(network: WalletNetwork, data: unknown): WalletAsset[] {
  if (!Array.isArray(data)) throw Error('Invalid token response');
  const result = new Map<string, WalletAsset>();
  for (const row of data) {
    const entry = record(row), token = record(entry?.token);
    if (!entry || !token || token.type !== 'ERC-20') continue;
    const address = token.address_hash ?? token.address;
    const amount = rawAmount(entry.value);
    if (!validEvm(address) || amount == null) continue;
    const asset = makeAsset(network, address.toLowerCase(), amount, decimal(token.decimals), text(token.symbol, shortAddress(address), 30), text(token.name, 'Unknown token'), token.exchange_rate, typeof token.icon_url === 'string' ? token.icon_url : null);
    if (asset) result.set(asset.key, asset);
  }
  return [...result.values()];
}
async function fetchJson(url: string, signal: AbortSignal, init?: RequestInit): Promise<unknown> {
  const response = await fetch(url, { ...init, signal: AbortSignal.any([signal, AbortSignal.timeout(12000)]) });
  if (!response.ok) throw Error(`Balance provider returned ${response.status}`);
  return response.json();
}
async function loadEvm(network: WalletNetwork, account: string, signal: AbortSignal): Promise<WalletAssetResult> {
  const address = getAddress(account.toLowerCase());
  const endpoint = `${network.api}/api/v2/addresses/${address}`;
  const [native, tokens] = await Promise.allSettled([
    fetchJson(endpoint, signal).then(data => { const info = record(data); const balance = rawAmount(info?.coin_balance); if (balance == null) throw Error('Native balance unavailable'); return makeAsset(network, null, balance, 18, network.symbol, network.symbol === 'ETH' ? 'Ether' : 'xDai', info?.exchange_rate, network.symbol === 'ETH' ? '/home/networks/ethereum.svg' : network.logo); }),
    fetchJson(`${endpoint}/token-balances`, signal).then(data => parseIndexedTokens(network, data)),
  ]);
  return { assets: [...(native.status === 'fulfilled' && native.value ? [native.value] : []), ...(tokens.status === 'fulfilled' ? tokens.value : [])], unavailable: native.status === 'rejected' || tokens.status === 'rejected' ? [network.name] : [], readable: native.status === 'fulfilled' || tokens.status === 'fulfilled' };
}
async function solanaRpc(method: string, params: unknown[], signal: AbortSignal) {
  const data = record(await fetchJson(solanaRpcUrl, signal, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) }));
  if (!data || data.error || !('result' in data)) throw Error('Solana balance unavailable');
  return data.result;
}
async function loadSolana(network: WalletNetwork, account: string, signal: AbortSignal): Promise<WalletAssetResult> {
  const [native, ...tokenResults] = await Promise.allSettled([
    solanaRpc('getBalance', [account, { commitment: 'confirmed' }], signal).then(data => { const value = record(data)?.value; if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0) throw Error('Invalid SOL balance'); return BigInt(value); }),
    ...SOL_PROGRAMS.map(programId => solanaRpc('getTokenAccountsByOwner', [account, { programId }, { encoding: 'jsonParsed', commitment: 'confirmed' }], signal).then(data => { const value = record(data)?.value; if (!Array.isArray(value)) throw Error('Invalid SPL balance response'); return value; })),
  ]);
  const [chains, tokens] = await Promise.all([getCatalogChains().catch(() => []), getCatalogTokens(SOLANA_ID).catch(() => [])]);
  const nativeToken = chains.find(chain => chain.id === SOLANA_ID)?.nativeToken;
  const tokenMap = new Map(tokens.map(token => [token.address, token]));
  const assets: WalletAsset[] = [];
  if (native.status === 'fulfilled' && typeof native.value === 'bigint') { const asset = makeAsset(network, null, native.value, 9, 'SOL', 'Solana', nativeToken?.priceUSD, network.logo); if (asset) assets.push(asset); }
  const mintBalances = new Map<string, { raw: bigint; decimals: number }>();
  for (const result of tokenResults) if (result.status === 'fulfilled' && Array.isArray(result.value)) for (const item of result.value) {
    const info = record(record(record(record(record(item)?.account)?.data)?.parsed)?.info);
    const amount = record(info?.tokenAmount), mint = info?.mint, raw = rawAmount(amount?.amount), decimals = decimal(amount?.decimals);
    if (!validSolana(mint) || raw === null || !Number.isInteger(decimals) || decimals < 0 || decimals > 255) continue;
    const previous = mintBalances.get(mint); if (previous && previous.decimals !== decimals) continue;
    mintBalances.set(mint, { raw: (previous?.raw ?? 0n) + raw, decimals });
  }
  for (const [mint, balance] of mintBalances) { const token = tokenMap.get(mint); const asset = makeAsset(network, mint, balance.raw, balance.decimals, token?.symbol || shortAddress(mint), token?.name || 'SPL token', token?.priceUSD, token?.logoURI ?? null); if (asset) assets.push(asset); }
  return { assets, unavailable: native.status === 'rejected' || tokenResults.some(r => r.status === 'rejected') ? [network.name] : [], readable: native.status === 'fulfilled' || tokenResults.some(r => r.status === 'fulfilled') };
}
export async function loadWalletAssets(account: string, signal: AbortSignal): Promise<WalletAssetResult> {
  const evm = validEvm(account), solana = validSolana(account);
  if (!evm && !solana) return { assets: [], unavailable: ['Unsupported wallet'], readable: false };
  const networks = WALLET_NETWORKS.filter(n => evm ? n.api !== null : n.id === SOLANA_ID);
  const results = await Promise.allSettled(networks.map(n => evm ? loadEvm(n, account, signal) : loadSolana(n, account, signal)));
  const assets = results.flatMap(r => r.status === 'fulfilled' ? r.value.assets : []).sort((a, b) => (b.usd ?? -1) - (a.usd ?? -1) || a.symbol.localeCompare(b.symbol));
  return { assets, unavailable: results.flatMap((r, i) => r.status === 'fulfilled' ? r.value.unavailable : [networks[i].name]), readable: results.some(r => r.status === 'fulfilled' && r.value.readable) };
}
