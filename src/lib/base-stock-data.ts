import { isAddress, getAddress } from 'viem';
import { ApiError, upstream } from './server-upstream.js';
import type { BaseStock, StockCandle, StockPool } from './base-stock-types.js';
import { stockRegistry } from './stock-registry-server.js';
import { stockNetwork, type StockChainId } from './stock-networks.js';

const registryUrl = 'https://api.coinbase.com/v1/tokenized-stocks';
type RegistryRow = { contract_address?: string; name?: string; symbol?: string; decimals?: number; multiplier?: number; paused_features?: number[]; nav_price?: number; nav_price_updated_at?: string };
let cached: { at: number; rows: BaseStock[] } | null = null;
let pending: Promise<BaseStock[]> | null = null;
export function normalizeBaseStock(row: RegistryRow): BaseStock | null {
  if (!row.contract_address || !isAddress(row.contract_address) || !row.name || !row.symbol || !Number.isInteger(row.decimals) || row.decimals! < 0 || row.decimals! > 36) return null;
  const multiplier = row.multiplier ?? 1;
  if (!Number.isFinite(multiplier) || multiplier <= 0) return null;
  return { address: getAddress(row.contract_address), chainId: 8453, name: row.name.slice(0, 120), symbol: row.symbol.slice(0, 32), decimals: row.decimals!, multiplier, paused: row.paused_features?.includes(0) === true, nav: typeof row.nav_price === 'number' && Number.isFinite(row.nav_price) && row.nav_price > 0 ? row.nav_price : null, navAt: row.nav_price_updated_at && Number.isFinite(Date.parse(row.nav_price_updated_at)) ? row.nav_price_updated_at : null };
}
export async function baseStockRegistry(): Promise<BaseStock[]> {
  if (cached && Date.now() - cached.at < 30000) return cached.rows;
  if (pending) return pending;
  pending = (async () => {
    const rows = new Map<string, BaseStock>();
    const cursors = new Set<string>();
    let cursor = '';
    for (let page = 0; page < 10; page++) {
      const query = new URLSearchParams({ page_size: '500', include_zero_supply: 'false', ...(cursor ? { page_token: cursor } : {}) });
      const body = await upstream<{ tokens?: RegistryRow[]; next_page_token?: string }>(`${registryUrl}?${query}`);
      if (body.tokens !== undefined && !Array.isArray(body.tokens)) throw new ApiError(502, 'Invalid stock registry response.');
      for (const row of body.tokens ?? []) { const token = normalizeBaseStock(row); if (token) rows.set(token.address.toLowerCase(), token); }
      cursor = body.next_page_token ?? '';
      if (!cursor) { const result = [...rows.values()].sort((a, b) => a.symbol.localeCompare(b.symbol)); cached = { at: Date.now(), rows: result }; return result; }
      if (cursors.has(cursor)) throw new ApiError(502, 'Stock registry pagination repeated.');
      cursors.add(cursor);
    }
    throw new ApiError(502, 'Stock registry pagination limit reached.');
  })().finally(() => { pending = null; });
  return pending;
}
export async function stocksForNetwork(chainId: StockChainId): Promise<BaseStock[]> {
  stockNetwork(chainId);
  if (chainId === 8453) return baseStockRegistry();
  return (await stockRegistry()).flatMap(asset => {
    const decimals = asset.tokenDecimals;
    if (!Number.isInteger(decimals) || decimals! < 0 || decimals! > 36) return [];
    const paused = !['market', 'extended', 'overnight'].every(session => asset.tradingCapabilities?.[session]?.fractional === 'TRADING_STATUS_TRADABLE');
    return asset.deployments.filter(d => d.chainId === chainId).map(d => ({ address: getAddress(d.contractAddress), chainId, issuer: 'Robinhood' as const, name: asset.tokenName, symbol: asset.tokenSymbol, decimals: decimals!, multiplier: Number(asset.currentMultiplier), paused, nav: null, navAt: null }));
  });
}
export async function registeredBaseStock(address: string, chainId: StockChainId = 8453) {
  if (!isAddress(address)) throw new ApiError(400, 'Enter a valid Base stock contract.');
  const token = (await stocksForNetwork(chainId)).find(t => t.address.toLowerCase() === address.toLowerCase());
  if (!token) throw new ApiError(400, 'This chain/address is not in the selected issuer registry.');
  return token;
}
const poolCache = new Map<string, { at: number; rows: StockPool[] }>();
const numeric = (value: unknown) => value != null && value !== '' && Number.isFinite(Number(value)) && Number(value) >= 0 ? Number(value) : null;
export async function baseStockPools(address: string, chainId: StockChainId = 8453): Promise<StockPool[]> {
  const network = stockNetwork(chainId);
  const identity = address.toLowerCase();
  const key = `${chainId}:${identity}`;
  const hit = poolCache.get(key);
  if (hit && Date.now() - hit.at < 20000) return hit.rows;
  const body = await upstream<{ chainId?: string; pairAddress?: string; dexId?: string; baseToken?: { address?: string }; priceUsd?: string; liquidity?: { usd?: number }; volume?: { h24?: number } }[]>(`https://api.dexscreener.com/token-pairs/v1/${network.dex}/${address}`);
  if (!Array.isArray(body)) throw new ApiError(502, 'Pool data is unavailable.');
  const rows = body.filter(p => p.chainId === network.dex && p.baseToken?.address?.toLowerCase() === identity && /^0x[\da-fA-F]{40}(?:[\da-fA-F]{24})?$/.test(p.pairAddress ?? '')).map(p => ({ address: p.pairAddress!, protocol: p.dexId ?? 'Unknown DEX', price: numeric(p.priceUsd), liquidity: numeric(p.liquidity?.usd), volume: numeric(p.volume?.h24) })).sort((a, b) => (b.liquidity ?? 0) - (a.liquidity ?? 0));
  if (poolCache.size > 200) poolCache.clear();
  poolCache.set(key, { at: Date.now(), rows });
  return rows;
}
export function normalizeStockCandles(input: unknown): StockCandle[] {
  if (!Array.isArray(input)) throw new ApiError(502, 'Historical candles are unavailable.');
  const rows = new Map<number, StockCandle>();
  for (const row of input) {
    if (!Array.isArray(row) || row.length < 6 || !row.slice(0, 6).every(v => typeof v === 'number' && Number.isFinite(v))) continue;
    const [time, open, high, low, close, volume] = row;
    if (time <= 0 || time > Date.now() / 1000 + 60 || low <= 0 || high < Math.max(open, close) || low > Math.min(open, close) || volume < 0) continue;
    rows.set(time, { time, open, high, low, close, volume });
  }
  return [...rows.values()].sort((a, b) => a.time - b.time);
}
const candleCache = new Map<string, { at: number; rows: StockCandle[] }>();
export async function baseStockCandles(token: string, pool: string, range: string, chainId: StockChainId = 8453) {
  const network = stockNetwork(chainId);
  if (!(await baseStockPools(token, chainId)).some(p => p.address.toLowerCase() === pool.toLowerCase())) throw new ApiError(400, 'Chart pool is not a matching stock market.');
  const frames: Record<string, [string, number, number]> = { '24H': ['hour', 1, 24], '7D': ['hour', 4, 42], '30D': ['day', 1, 30] };
  if (!frames[range]) throw new ApiError(400, 'Unsupported chart range.');
  const key = `${chainId}:${token}:${pool}:${range}`;
  const hit = candleCache.get(key);
  if (hit && Date.now() - hit.at < 60000) return hit.rows;
  const metadata = await upstream<{ data?: { relationships?: { base_token?: { data?: { id?: string } }; quote_token?: { data?: { id?: string } } } } }>(`https://api.geckoterminal.com/api/v2/networks/${network.gecko}/pools/${pool}`);
  const relationship = metadata.data?.relationships;
  const identity = `${network.gecko}_${token.toLowerCase()}`;
  const side = relationship?.base_token?.data?.id?.toLowerCase() === identity ? 'base' : relationship?.quote_token?.data?.id?.toLowerCase() === identity ? 'quote' : null;
  if (!side) throw new ApiError(502, 'Chart provider does not identify this stock in the selected pool.');
  const [frame, aggregate, limit] = frames[range];
  const body = await upstream<{ data?: { attributes?: { ohlcv_list?: unknown } } }>(`https://api.geckoterminal.com/api/v2/networks/${network.gecko}/pools/${pool}/ohlcv/${frame}?aggregate=${aggregate}&limit=${limit}&currency=usd&token=${side}`);
  const rows = normalizeStockCandles(body.data?.attributes?.ohlcv_list);
  if (candleCache.size > 200) candleCache.clear();
  candleCache.set(key, { at: Date.now(), rows });
  return rows;
}
