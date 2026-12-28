import { createPublicClient, fallback, http, erc20Abi, zeroAddress, isAddress, type Address } from 'viem';
import { registeredBaseStock } from './base-stock-data.js';
import { sourcesFor, paymentsFor, stockClassic, stockClassicAbi, stockFactoryAbi, stockQuoterAbi, encodeStockPath, stockMinimum, validateStockQuote } from './base-stock-router.js';
import { stockChain, type StockChainId } from './stock-networks.js';
import { identifyStock, stockPrice } from './stock-registry-server.js';
import type { StockQuote } from './base-stock-types.js';
import { ApiError } from './server-upstream.js';
export function stockReadClient(chainId: StockChainId = 8453) { const chain = stockChain(chainId); return createPublicClient({ chain, transport: fallback([chainId === 8453 ? process.env.BASE_RPC_URL : process.env.ROBINHOOD_RPC_URL, ...chain.rpcUrls.default.http].filter((s): s is string => !!s).map(url => http(url, { timeout: 12000, retryCount: 0 }))), batch: { multicall: { batchSize: 8192 } } }); }
export async function quoteBaseStock(input: { chainId: StockChainId; stock: string; payment: string; side: string; amount: string; recipient: string; slippageBps: number }): Promise<StockQuote> {
  const token = await registeredBaseStock(input.stock, input.chainId);
  if (input.chainId === 4663) { const asset = await identifyStock(4663, input.stock); if (!asset || (await stockPrice(asset, 4663, input.stock)).halted) throw new ApiError(422, 'Issuer price is unavailable or trading is halted.'); }
  if (token.paused) throw new ApiError(422, 'The issuer has paused transfers for this token.');
  const stockPayments = paymentsFor(input.chainId), stockSources = sourcesFor(input.chainId);
  const payment = stockPayments.find(p => p.address === input.payment.toLowerCase());
  if (!payment || !['buy', 'sell'].includes(input.side) || !isAddress(input.recipient) || input.recipient === zeroAddress || !/^[1-9]\d{0,77}$/.test(input.amount) || BigInt(input.amount) >= 2n ** 256n) throw new ApiError(400, 'Invalid payment token, amount or connected wallet.');
  const amount = BigInt(input.amount); stockMinimum(1n, input.slippageBps);
  const client = stockReadClient(input.chainId);
  const [decimals, paymentDecimals] = await Promise.all([client.readContract({ address: token.address, abi: erc20Abi, functionName: 'decimals' }), client.readContract({ address: payment.address, abi: erc20Abi, functionName: 'decimals' })]);
  if (decimals !== token.decimals || paymentDecimals !== payment.decimals) throw new ApiError(422, 'Onchain decimals do not match registry/payment metadata.');
  const tokenIn = input.side === 'buy' ? payment.address : token.address, tokenOut = input.side === 'buy' ? token.address : payment.address;
  const bridges = stockPayments.filter(p => p.address !== tokenIn.toLowerCase() && p.address !== tokenOut.toLowerCase()).map(p => p.address);
  const pairs: [Address, Address][] = [[tokenIn, tokenOut], ...bridges.flatMap(b => [[tokenIn, b], [b, tokenOut]] as [Address, Address][])];
  const lookups = stockSources.flatMap(source => pairs.flatMap((pair, index) => source.fees.map(fee => ({ source, pair, index, fee }))));
  const pools = await client.multicall({ contracts: lookups.map(l => ({ address: l.source.factory, abi: stockFactoryAbi(l.source.kind), functionName: 'getPool', args: [...l.pair, l.fee] })), allowFailure: true });
  const available = lookups.flatMap((l, i) => pools[i].status === 'success' && typeof pools[i].result === 'string' && isAddress(pools[i].result) && pools[i].result !== zeroAddress ? [{ ...l, pool: pools[i].result as Address }] : []);
  const paths: { source: typeof stockSources[number]; tokens: Address[]; fees: number[]; pools: Address[] }[] = [];
  for (const source of stockSources) { const own = available.filter(p => p.source === source); for (const p of own.filter(p => p.index === 0)) paths.push({ source, tokens: [tokenIn, tokenOut], fees: [p.fee], pools: [p.pool] }); for (let i = 0; i < bridges.length; i++) for (const a of own.filter(p => p.index === 1 + i * 2)) for (const b of own.filter(p => p.index === 2 + i * 2)) paths.push({ source, tokens: [tokenIn, bridges[i], tokenOut], fees: [a.fee, b.fee], pools: [a.pool, b.pool] }); }
  const candidates = paths.slice(0, 160).map(p => ({ ...p, path: encodeStockPath(p.tokens, p.fees) }));
  const classicRoutes: StockQuote['routes'][] = [false, true].map(stable => [{ from: tokenIn, to: tokenOut, stable, factory: stockClassic.factory }]);
  for (const bridge of bridges) for (const a of [false, true]) for (const b of [false, true]) classicRoutes.push([{ from: tokenIn, to: bridge, stable: a, factory: stockClassic.factory }, { from: bridge, to: tokenOut, stable: b, factory: stockClassic.factory }]);
  const [results, classic] = await Promise.all([
    client.multicall({ contracts: candidates.map(p => ({ address: p.source.quoter, abi: stockQuoterAbi, functionName: 'quoteExactInput' as const, args: [p.path, amount] as const })), allowFailure: true, batchSize: 3072 }),
    input.chainId === 8453 ? client.multicall({ contracts: classicRoutes.map(routes => ({ address: stockClassic.router, abi: stockClassicAbi, functionName: 'getAmountsOut' as const, args: [amount, routes] as const })), allowFailure: true }) : Promise.resolve([]),
  ]);
  const options: { output: bigint; kind: StockQuote['kind']; router: Address; protocol: string; path: StockQuote['path']; routes: StockQuote['routes']; pools: string[] }[] = [];
  results.forEach((r, i) => { if (r.status === 'success' && Array.isArray(r.result) && typeof r.result[0] === 'bigint' && r.result[0] > 0n) { const p = candidates[i]; options.push({ output: r.result[0], kind: p.source.kind, router: p.source.router, protocol: p.source.name, path: p.path, routes: [], pools: p.pools }); } });
  classic.forEach((r, i) => { if (r.status === 'success' && Array.isArray(r.result)) { const output = r.result.at(-1); if (typeof output === 'bigint' && output > 0n) options.push({ output, kind: 'classic', router: stockClassic.router, protocol: 'Aerodrome Classic', path: '0x', routes: classicRoutes[i], pools: [] }); } });
  options.sort((a, b) => a.output > b.output ? -1 : a.output < b.output ? 1 : 0);
  const best = options[0];
  if (!best || stockMinimum(best.output, input.slippageBps) <= 0n) throw new ApiError(422, 'No supported direct Uniswap/Aerodrome route for this amount. Try another asset or size.');
  const createdAt = Date.now();
  const quote: StockQuote = { chainId: input.chainId, stock: token.address, tokenIn, tokenOut, recipient: input.recipient, amountIn: String(amount), amountOut: String(best.output), minAmountOut: String(stockMinimum(best.output, input.slippageBps)), slippageBps: input.slippageBps, router: best.router, protocol: best.protocol, kind: best.kind, path: best.path, routes: best.routes, pools: best.pools, createdAt, deadline: Math.floor(createdAt / 1000) + 180 };
  validateStockQuote(quote, { chainId: input.chainId, stock: token.address, tokenIn, tokenOut, recipient: input.recipient, amountIn: amount, slippageBps: input.slippageBps });
  return quote;
}
