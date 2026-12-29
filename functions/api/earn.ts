
import { ApiError, upstream } from '../../src/lib/server-upstream';
const send = (_res: unknown, status: number, body: unknown) => Response.json(body,{status,headers:{'Cache-Control':'no-store'}});
type Vault = {
    address: string;
    chainId: number;
    name: string;
    protocol: {
        name: string;
    };
    analytics?: {
        apy?: {
            total?: number;
        };
        tvl?: {
            usd?: number;
        };
        updatedAt?: string;
    };
    syncedAt?: string;
    isTransactional?: boolean;
    verificationStatus?: string;
    lpTokens?: {
        address: string;
    }[];
};
export async function onRequest({request: req, env}: {request: Request; env: {LIFI_API_KEY?: string; LIFI_EARN_APY_UNIT?: string}}) { const res = null; try {
    if (req.headers.get('origin') && new URL(req.headers.get('origin')!).host !== new URL(req.url).host) throw new ApiError(403, 'Cross-origin requests are not allowed.');
    if (req.method !== 'GET')
        throw new ApiError(405, 'Method not allowed.');
    const url = new URL(req.url ?? '/', 'http://localhost');
    const id = url.searchParams.get('chainId') ?? '1';
    if (!/^\d{1,16}$/.test(id))
        throw new ApiError(400, 'Invalid network.');
    const body = await upstream<{
        data: Vault[];
        nextCursor?: string;
        normalizedAt?: string;
    }>(`https://earn.li.fi/v1/vaults?chainId=${id}&limit=50`, { headers: { 'x-lifi-api-key': (env.LIFI_API_KEY || (() => {throw new ApiError(503, 'This provider connection is not configured yet.');})()) } });
    if (!Array.isArray(body.data))
        throw new ApiError(502, 'Vault data is unavailable.');
    const unit = env.LIFI_EARN_APY_UNIT;
    return send(res, 200, { data: body.data.filter(v => v.address && Number.isSafeInteger(v.chainId) && v.name && v.protocol?.name).map(v => ({ address: v.address, chainId: v.chainId, name: v.name, protocol: v.protocol.name, apyPercent: typeof v.analytics?.apy?.total === 'number' && Number.isFinite(v.analytics.apy.total) && (unit === 'fraction' || unit === 'percent') ? v.analytics.apy.total * (unit === 'fraction' ? 100 : 1) : null, tvlUsd: typeof v.analytics?.tvl?.usd === 'number' && Number.isFinite(v.analytics.tvl.usd) ? v.analytics.tvl.usd : null, updatedAt: v.analytics?.updatedAt ?? v.syncedAt, isTransactional: v.isTransactional === true, flagged: v.verificationStatus === 'flagged', lpTokens: v.lpTokens ?? [] })), more: !!body.nextCursor, normalizedAt: body.normalizedAt });
}
catch (error) {
    return send(res, error instanceof ApiError ? error.status : 502, {message: 'Vault data is unavailable. Please try again later.'});
} }
