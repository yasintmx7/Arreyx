import { stockRegistry, stockPrice } from '../../src/lib/stock-registry-server';
import { ApiError } from '../../src/lib/server-upstream';

export async function onRequest({ request }: { request: Request }): Promise<Response> {
  const headers = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' };
  const reply = (body: unknown, status = 200) => Response.json(body, { status, headers });
  try {
    const url = new URL(request.url);
    const origin = request.headers.get('Origin');
    if (origin && origin !== url.origin) return reply({ message: 'Cross-origin requests are not allowed.' }, 403);
    if (request.method !== 'GET') return reply({ message: 'Method not allowed.' }, 405);
    const resource = url.searchParams.get('resource') ?? 'assets';
    if (resource !== 'assets' && resource !== 'price') return reply({ message: 'Unknown resource.' }, 400);
    const assets = await stockRegistry();
    if (resource === 'assets') return reply({ executionEnabled: false, assets: assets.map(a => ({ id: a.id, name: a.tokenName, symbol: a.tokenSymbol, deployments: a.deployments })) });
    const asset = assets.find(a => a.id === url.searchParams.get('id'));
    const chain = Number(url.searchParams.get('chainId'));
    const address = url.searchParams.get('address') ?? '';
    if (!asset || !asset.deployments.some(d => d.chainId === chain && d.contractAddress.toLowerCase() === address.toLowerCase())) return reply({ message: 'Token identity is not verified.' }, 400);
    return reply(await stockPrice(asset, chain, address));
  } catch (error) {
    return reply({ message: 'Stock provider unavailable.' }, error instanceof ApiError ? error.status : 502);
  }
}
