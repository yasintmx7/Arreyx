import { ApiError } from '../../src/lib/server-upstream';
import { stockPrice, stockRegistry } from '../../src/lib/stock-registry-server';

// Cloudflare Pages Functions use Web Request/Response objects. This read-only
// endpoint serves the same public issuer data as the Vercel endpoint.
export async function onRequest({ request }: { request: Request }): Promise<Response> {
  const reply = (status: number, body: unknown) => Response.json(body, {
    status, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' },
  });
  try {
    if (request.method !== 'GET') return reply(405, { message: 'Method not allowed.' });
    const query = new URL(request.url).searchParams;
    const resource = query.get('resource') ?? 'assets';
    if (!['assets', 'price'].includes(resource)) return reply(400, { message: 'Unknown resource.' });
    const assets = await stockRegistry();
    if (resource === 'assets') {
      // Direct execution remains unavailable here until a Cloudflare execution
      // backend is configured. Browsing uses only public issuer data.
      return reply(200, { executionEnabled: false, assets: assets.map(asset => ({
        id: asset.id, name: asset.tokenName, symbol: asset.tokenSymbol, deployments: asset.deployments,
      })) });
    }
    const chain = Number(query.get('chainId'));
    const address = query.get('address') ?? '';
    const asset = assets.find(a => a.id === query.get('id') && a.deployments.some(d =>
      d.chainId === chain && d.contractAddress.toLowerCase() === address.toLowerCase()));
    if (!asset) throw new ApiError(400, 'Token identity is not verified.');
    return reply(200, await stockPrice(asset, chain, address));
  } catch (error) {
    return reply(error instanceof ApiError ? error.status : 502, {
      message: error instanceof Error ? error.message : 'Issuer data is unavailable.',
    });
  }
}
