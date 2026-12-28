import type { ServerResponse } from 'node:http';
import { ApiError, boundary, fail, jsonBody, send, upstream, requireStockRegion, type ApiRequest } from '../../src/lib/server-upstream.js';
import { identifyStock, privateLifiHeaders, requireStocksApproval, stockPrice } from '../../src/lib/stock-registry-server.js';

const methods: Record<string, string> = {
    chains: 'GET', tokens: 'GET', token: 'GET', tools: 'GET', connections: 'GET',
    status: 'GET', quote: 'GET', 'quote/toAmount': 'GET',
    'advanced/routes': 'POST', 'advanced/stepTransaction': 'POST',
};
const address = (value: unknown) => typeof value === 'string' && /^0x[a-fA-F0-9]{40}$/.test(value)
    && !/^0x(?:0{40}|0{36}dead)$/i.test(value);

async function validateStockRoute(body: Record<string, unknown>) {
    if (!address(body.fromAddress) || !address(body.toAddress))
        throw new ApiError(400, 'Connect your real wallet before requesting an eligible route.');
    const fromChain = Number(body.fromChain ?? body.fromChainId), toChain = Number(body.toChain ?? body.toChainId);
    const fromToken = String(body.fromToken ?? body.fromTokenAddress ?? ''), toToken = String(body.toToken ?? body.toTokenAddress ?? '');
    const fromStock = await identifyStock(fromChain, fromToken), toStock = await identifyStock(toChain, toToken);
    if (!fromStock && !toStock) throw new ApiError(400, 'A verified stock-token contract is required.');
    const stock = toStock ?? fromStock!;
    if ((await stockPrice(stock, toStock ? toChain : fromChain, toStock ? toToken : fromToken)).halted)
        throw new ApiError(403, 'The issuer reports that trading is halted.');
    const amount = body.fromAmount ?? body.toAmount;
    if (typeof amount !== 'string' || !/^[1-9]\d{0,77}$/.test(amount) || BigInt(amount) >= 2n ** 256n)
        throw new ApiError(400, 'Enter a valid amount.');
}

export default async function handler(req: ApiRequest, res: ServerResponse) {
    try {
        boundary(req);
        requireStocksApproval();
        const url = new URL(req.url ?? '/', 'http://localhost');
        const endpoint = url.pathname.replace(/^\/api\/lifi\//, '').replace(/\/$/, '');
        if (!Object.hasOwn(methods, endpoint)) throw new ApiError(404, 'Unknown provider endpoint.');
        if (req.method !== methods[endpoint]) throw new ApiError(405, 'Method not allowed.');
        const body = req.method === 'POST' ? await jsonBody(req) : Object.fromEntries(url.searchParams);
        if (['quote', 'quote/toAmount', 'advanced/routes', 'advanced/stepTransaction'].includes(endpoint)) {
            requireStockRegion(req);
            if (endpoint === 'advanced/stepTransaction') {
                // Steps can be intermediate legs, so the stock may appear only elsewhere in the route.
                // Keep the regional gate on every leg and disallow arbitrary destination calls.
                if (body.type !== 'lifi' || body.destinationAction || !Array.isArray(body.includedSteps)
                    || body.includedSteps.some(step => !step || typeof step !== 'object' || !['swap', 'cross'].includes(step.type)))
                    throw new ApiError(400, 'Unsupported route step.');
            } else {
                await validateStockRoute(body);
            }
        }
        if (endpoint === 'advanced/routes') {
            const options = body.options && typeof body.options === 'object' && !Array.isArray(body.options)
                ? body.options as Record<string, unknown> : {};
            body.options = { ...options, integrator: 'ArreyX', skipSimulation: false };
        } else if (req.method === 'GET') {
            url.searchParams.set('integrator', 'ArreyX');
            if (endpoint === 'quote' || endpoint === 'quote/toAmount') url.searchParams.set('skipSimulation', 'false');
        }
        const query = req.method === 'GET' ? `?${url.searchParams.toString()}` : '';
        const response = await upstream<unknown>(`https://li.quest/v1/${endpoint}${query}`, {
            method: req.method, headers: privateLifiHeaders(),
            ...(req.method === 'POST' ? { body: JSON.stringify(body) } : {}),
        });
        send(res, 200, response);
    } catch (error) { fail(res, error); }
}
