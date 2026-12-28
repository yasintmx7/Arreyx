import type { ServerResponse } from 'node:http';
import { ApiError, boundary, fail, jsonBody, send, type ApiRequest } from '../src/lib/server-upstream.js';
import { stocksForNetwork, registeredBaseStock, baseStockPools, baseStockCandles } from '../src/lib/base-stock-data.js';
import { stockNetwork, type StockChainId } from '../src/lib/stock-networks.js';
import { quoteBaseStock } from '../src/lib/base-stock-quote.js';
export function stockLocation(req: ApiRequest, chainId: StockChainId = 8453) {
  const raw = process.env.VERCEL === '1' ? req.headers['x-vercel-ip-country'] : undefined;
  const country = typeof raw === 'string' && /^[A-Z]{2}$/.test(raw) ? raw : null;
  const restricted = country && (chainId === 4663 ? ['US', 'CA', 'GB', 'CH'] : ['US']).includes(country);
  const allowed = (process.env.DIRECT_STOCKS_ALLOWED_COUNTRIES ?? '').split(',').map(c => c.trim().toUpperCase()).filter(Boolean);
  const enabled = process.env.DIRECT_STOCK_TRADING_ENABLED === 'true';
  const locationAllowed = !!country && !restricted && enabled && allowed.includes(country);
  return { country, locationAllowed, message: restricted ? 'The issuer restricts stock-token trading in this location.' : !country ? 'Location verification is unavailable. Trading cannot be enabled.' : !enabled || !allowed.includes(country) ? 'Direct stock trading is unavailable for this deployment or location.' : 'Location check passed. You must also meet the issuer’s eligibility terms; location alone does not establish eligibility.' };
}
export default async function handler(req: ApiRequest, res: ServerResponse) {
  try {
    boundary(req);
    const url = new URL(req.url ?? '/', 'http://localhost');
    const resource = url.searchParams.get('resource') ?? 'assets';
    const chainId = Number(url.searchParams.get('chainId') ?? '8453') as StockChainId;
    const network = stockNetwork(chainId);
    if (req.method === 'POST' && resource === 'quote') {
      const body = await jsonBody(req);
      const location = stockLocation(req, chainId);
      if (!location.locationAllowed || body.eligibilityAcknowledged !== true) throw new ApiError(403, location.locationAllowed ? 'Confirm issuer eligibility before requesting a trade.' : location.message);
      for (const key of ['stock', 'payment', 'side', 'amount', 'recipient']) if (typeof body[key] !== 'string') throw new ApiError(400, 'Invalid quote request.');
      if (!Number.isInteger(body.slippageBps) || Number(body.slippageBps) < 1 || Number(body.slippageBps) > 300) throw new ApiError(400, 'Slippage must be 0.01%–3%.');
      send(res, 200, await quoteBaseStock({ chainId, stock: body.stock as string, payment: body.payment as string, side: body.side as string, amount: body.amount as string, recipient: body.recipient as string, slippageBps: body.slippageBps as number }));
      return;
    }
    if (req.method !== 'GET') throw new ApiError(405, 'Method not allowed.');
    if (resource === 'eligibility') { send(res, 200, stockLocation(req, chainId)); return; }
    if (resource === 'assets') { send(res, 200, { assets: await stocksForNetwork(chainId), source: `${network.issuer} public stock registry` }); return; }
    const token = await registeredBaseStock(url.searchParams.get('address') ?? '', chainId);
    if (resource === 'market') { send(res, 200, { token, pools: await baseStockPools(token.address, chainId), retrievedAt: Date.now(), source: `DexScreener ${network.name} pools` }); return; }
    if (resource === 'candles') { send(res, 200, { candles: await baseStockCandles(token.address, url.searchParams.get('pool') ?? '', url.searchParams.get('range') ?? '24H', chainId), source: 'GeckoTerminal actual pool OHLCV' }); return; }
    throw new ApiError(400, 'Unknown resource.');
  } catch (error) { fail(res, error); }
}
