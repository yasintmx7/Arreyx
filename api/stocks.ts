import type { ServerResponse } from 'node:http';
import { ApiError, boundary, fail, send, type ApiRequest } from '../src/lib/server-upstream.js';
import { requireStocksApproval, stockRegistry, stockPrice } from '../src/lib/stock-registry-server.js';
export default async function handler(req: ApiRequest, res: ServerResponse) { try {
    boundary(req);
    if (req.method !== 'GET')
        throw new ApiError(405, 'Method not allowed.');
    const query = new URL(req.url ?? '/', 'http://localhost').searchParams;
    const resource = query.get('resource') ?? 'assets';
    if (!['assets', 'price'].includes(resource)) requireStocksApproval();
    const assets = await stockRegistry();
    if (resource === 'assets') {
        send(res, 200, { executionEnabled: process.env.NEXT_PUBLIC_ENABLE_STOCKS === 'true' && process.env.LIFI_RWA_APPROVED === 'true', assets: assets.map(asset => ({ id: asset.id, name: asset.tokenName, symbol: asset.tokenSymbol, deployments: asset.deployments })) });
        return;
    }
    if (resource !== 'price')
        throw new ApiError(400, 'Unknown resource.');
    const asset = assets.find(a => a.id === query.get('id'));
    const chain = Number(query.get('chainId'));
    const address = query.get('address') ?? '';
    if (!asset || !asset.deployments.some(d => d.chainId === chain && d.contractAddress.toLowerCase() === address.toLowerCase()))
        throw new ApiError(400, 'Token identity is not verified.');
    send(res, 200, await stockPrice(asset, chain, address));
}
catch (error) {
    fail(res, error);
} }
