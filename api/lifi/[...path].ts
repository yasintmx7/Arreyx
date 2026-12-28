import type { ServerResponse } from 'node:http';
import { ApiError, boundary, fail, jsonBody, send, upstream, requireStockRegion, type ApiRequest } from '../../src/lib/server-upstream.js';
import { identifyStock, privateLifiHeaders, requireStocksApproval, stockPrice } from '../../src/lib/stock-registry-server.js';
const paths = new Set(['chains', 'tokens', 'token', 'tools', 'connections', 'quote', 'quote/toAmount', 'quote/contractCalls', 'status', 'advanced/routes', 'advanced/stepTransaction', 'advanced/possibilities', 'gas/suggestion', 'analytics/transfers', 'relayer/quote', 'relayer/relay', 'advanced/relay', 'patcher']);
const address = (value: unknown) => typeof value === 'string' && /^0x[a-fA-F0-9]{40}$/.test(value) && !/^0x0{40}$/.test(value);
export default async function handler(req: ApiRequest, res: ServerResponse) {
    try {
        boundary(req);
        requireStocksApproval();
        const url = new URL(req.url ?? '/', 'http://localhost');
        const endpoint = url.pathname.replace(/^\/api\/lifi\//, '').replace(/\/$/, '');
    if (!paths.has(endpoint) && !/^gas\/suggestion\/\d{1,16}$/.test(endpoint) && !/^relayer\/status\/[A-Za-z0-9_-]{1,200}$/.test(endpoint))
            throw new ApiError(404, 'Unknown provider endpoint.');
        if (!['GET', 'POST'].includes(req.method ?? ''))
            throw new ApiError(405, 'Method not allowed.');
        const body = req.method === 'POST' ? await jsonBody(req) : Object.fromEntries(url.searchParams);
    if (['quote', 'quote/toAmount', 'quote/contractCalls', 'relayer/quote', 'advanced/routes'].includes(endpoint)) {
            requireStockRegion(req);
            if (!address(body.fromAddress) || !address(body.toAddress))
                throw new ApiError(400, 'Connect your real wallet before requesting an eligible route.');
            const fromChain = Number(body.fromChain ?? body.fromChainId), toChain = Number(body.toChain ?? body.toChainId);
            const fromToken = String(body.fromToken ?? body.fromTokenAddress ?? ''), toToken = String(body.toToken ?? body.toTokenAddress ?? '');
            const fromStock = await identifyStock(fromChain, fromToken), toStock = await identifyStock(toChain, toToken);
            if (!fromStock && !toStock)
                throw new ApiError(400, 'A verified stock-token contract is required.');
            const stock = toStock ?? fromStock!;
            const price = await stockPrice(stock, toStock ? toChain : fromChain, toStock ? toToken : fromToken);
            if (price.halted)
                throw new ApiError(403, 'The issuer reports that trading is halted.');
            const amount = body.fromAmount ?? body.toAmount;
            if (typeof amount !== 'string' || !/^\d+$/.test(amount) || BigInt(amount) <= 0n || BigInt(amount) >= 2n ** 256n)
                throw new ApiError(400, 'Enter a valid amount.');
        }
        if (req.method === 'POST' && endpoint === 'advanced/routes') {
            const options = body.options && typeof body.options === 'object' && !Array.isArray(body.options) ? body.options as Record<string, unknown> : {};
            body.options = { ...options, integrator: 'ArreyX', skipSimulation: false };
        }
        else if (req.method === 'POST' && (endpoint === 'quote' || endpoint === 'quote/toAmount')) {
            body.integrator = 'ArreyX';
            body.skipSimulation = false;
        }
        else if (req.method === 'GET') {
            url.searchParams.set('integrator', 'ArreyX');
            if (endpoint === 'quote')
                url.searchParams.set('skipSimulation', 'false');
        }
        const query = req.method === 'GET' ? `?${url.searchParams.toString()}` : '';
        const response = await upstream<unknown>(`https://li.quest/v1/${endpoint}${query}`, { method: req.method, headers: privateLifiHeaders(), ...(req.method === 'POST' ? { body: JSON.stringify(body) } : {}) });
        send(res, 200, response);
    }
    catch (error) {
        fail(res, error);
    }
}
