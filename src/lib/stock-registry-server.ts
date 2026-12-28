import { ApiError, apiKey, upstream } from './server-upstream.js';
export type StockAsset = {
    tokenDecimals?: number;
    tradingCapabilities?: Record<string, { whole?: string; fractional?: string }>;
    id: string;
    tokenSymbol: string;
    tokenName: string;
    currentMultiplier: string;
    status: string;
    deployments: {
        chainId: number;
        contractAddress: string;
    }[];
};
let cached: {
    at: number;
    assets: StockAsset[];
} | null = null;
export function requireStocksApproval() { if (process.env.NEXT_PUBLIC_ENABLE_STOCKS !== 'true' || process.env.LIFI_RWA_APPROVED !== 'true')
    throw new ApiError(404, 'Stocks are not enabled. LI.FI approval is required.'); }
export async function stockRegistry() { if (cached && Date.now() - cached.at < 30000)
    return cached.assets; const body = await upstream<{
    assets: StockAsset[];
}>('https://api.robinhood.com/rhj/assets'); if (!Array.isArray(body.assets))
    throw new ApiError(502, 'Verified stock-token registry is unavailable.'); const assets = body.assets.filter(asset => asset.id && asset.tokenSymbol && asset.status === 'ASSET_STATUS_ACTIVE' && Number.isFinite(Number(asset.currentMultiplier)) && Number(asset.currentMultiplier) > 0 && Array.isArray(asset.deployments)).map(asset => ({ ...asset, deployments: asset.deployments.filter(d => Number.isSafeInteger(d.chainId) && /^0x[a-fA-F0-9]{40}$/.test(d.contractAddress)) })).filter(asset => asset.deployments.length); cached = { at: Date.now(), assets }; return assets; }
export async function identifyStock(chainId: number, address: string) { return (await stockRegistry()).find(asset => asset.deployments.some(d => d.chainId === chainId && d.contractAddress.toLowerCase() === address.toLowerCase())); }
export async function stockPrice(asset: StockAsset, chainId: number, address: string) { const response = await upstream<{
    quotes: {
        bid: string;
        ask: string;
        isTradingHalt?: boolean;
        generatedAt: string;
        deployments: {
            chainId: number;
            contractAddress: string;
        }[];
    }[];
}>(`https://api.robinhood.com/rhj/prices/${encodeURIComponent(asset.tokenSymbol)}`); const quote = response.quotes?.find(q => q.deployments?.some(d => d.chainId === chainId && d.contractAddress.toLowerCase() === address.toLowerCase())); if (!quote)
    throw new ApiError(502, 'A matching token price is unavailable.'); const multiplier = Number(asset.currentMultiplier); const bid = Number(quote.bid) * multiplier, ask = Number(quote.ask) * multiplier; if (!Number.isFinite(bid) || !Number.isFinite(ask) || bid <= 0 || ask <= 0)
    throw new ApiError(502, 'A valid token-denominated price is unavailable.'); return { bid, ask, halted: quote.isTradingHalt === true, at: quote.generatedAt }; }
export function privateLifiHeaders() { return { 'x-lifi-api-key': apiKey(), 'content-type': 'application/json' }; }
