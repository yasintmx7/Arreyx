import { isAddress, zeroAddress } from 'viem';
import type { RelayNetwork, RelayToken } from './relay-types.js';
import { ApiError } from './server-upstream.js';
export function relayKey() { const key = process.env.RELAY_API_KEY; if (!key) throw new ApiError(503, 'Relay is not configured. Save the private RELAY_API_KEY in Vercel and redeploy.'); return key; }
export async function relayRequest<T>(path: string, body?: unknown): Promise<T> {
  const key = relayKey();
  const response = await fetch(`https://api.relay.link${path}`, { method: body === undefined ? 'GET' : 'POST', headers: { 'x-api-key': key, 'Content-Type': 'application/json', Accept: 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(20000), redirect: 'error' });
  let result: unknown; try { result = await response.json(); } catch { throw new ApiError(502, 'Relay returned an unreadable response.'); }
  if (!response.ok) { const error = result as { message?: unknown; errorCode?: unknown }; const message = typeof error.message === 'string' ? error.message.replaceAll(key, '[redacted]').slice(0, 500) : `Relay returned HTTP ${response.status}.`; throw new ApiError(response.status, `${typeof error.errorCode === 'string' ? error.errorCode + ': ' : ''}${message}`); }
  return result as T;
}
let cache: { at: number; all: RelayNetwork[] } | null = null;
export async function relayNetworks(): Promise<RelayNetwork[]> {
  if (cache && Date.now() - cache.at < 300000) return cache.all;
  const body = await relayRequest<{ chains?: RelayNetwork[] }>('/chains');
  if (!Array.isArray(body.chains)) throw new ApiError(502, 'Relay network catalog is unavailable.');
  const all = body.chains.filter(c => c.vmType === 'evm' && c.depositEnabled === true && Number.isSafeInteger(c.id) && c.currency && isAddress(c.currency.address) && Number.isInteger(c.currency.decimals) && c.currency.decimals >= 0 && c.currency.decimals <= 36 && typeof c.httpRpcUrl === 'string' && c.httpRpcUrl.startsWith('https://') && c.protocol?.v2?.chainId && isAddress(c.protocol.v2.depository));
  cache = { at: Date.now(), all }; return all;
}
export async function relayNetwork(id: number) { const network = (await relayNetworks()).find(c => c.id === id); if (!network) throw new ApiError(400, 'Relay does not support this EVM network with a verified deposit flow.'); return network; }
export async function relayCurrencies(chainId: number, options: { term?: string; address?: string } = {}): Promise<RelayToken[]> {
  const chain = await relayNetwork(chainId);
  const rows = await relayRequest<RelayToken[]>('/currencies/v2', { chainIds: [chainId], limit: 20, ...(options.term ? { term: options.term.slice(0, 128) } : {}), ...(options.address ? { address: options.address } : {}) });
  if (!Array.isArray(rows)) throw new ApiError(502, 'Relay token catalog is unavailable.');
  const tokens = rows.filter(t => t.chainId === chainId && isAddress(t.address) && t.symbol && t.name && Number.isInteger(t.decimals) && t.decimals >= 0 && t.decimals <= 36 && !t.metadata?.rwa);
  const native: RelayToken = { chainId, address: zeroAddress, symbol: chain.currency.symbol, name: chain.currency.name, decimals: chain.currency.decimals };
  return options.address ? tokens.filter(t => t.address.toLowerCase() === options.address?.toLowerCase()) : [native, ...tokens.filter(t => t.address !== zeroAddress)];
}
export async function relayCurrency(chainId: number, address: string) {
  if (!isAddress(address)) throw new ApiError(400, 'Invalid currency address.');
  const chain = await relayNetwork(chainId);
  if (address === zeroAddress) return { chainId, ...chain.currency, address: zeroAddress } as RelayToken;
  const token = (await relayCurrencies(chainId, { address })).find(t => t.address.toLowerCase() === address.toLowerCase());
  if (!token) throw new ApiError(400, 'This token is unsupported or belongs to a disabled RWA category. Stocks remain off.');
  return token;
}
