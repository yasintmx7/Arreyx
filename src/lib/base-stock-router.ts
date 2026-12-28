import { encodeFunctionData, isAddress, parseAbi, type Address, type Hex } from 'viem';
import type { StockQuote } from './base-stock-types.js';
import type { StockChainId } from './stock-networks.js';

// Same official Base deployments used by Stockline. No arbitrary router calldata is accepted.
export const STOCK_USDC = '0x833589fcd6edb6e08f4c7c32d4f71b54bda02913' as const;
export const STOCK_WETH = '0x4200000000000000000000000000000000000006' as const;
export const stockPayments = [{ address: STOCK_USDC, symbol: 'USDC', decimals: 6 }, { address: STOCK_WETH, symbol: 'WETH', decimals: 18 }] as const;
export function paymentsFor(chainId: StockChainId): readonly { address: Address; symbol: string; decimals: number }[] { return chainId === 8453 ? stockPayments : [{ address: '0x5fc5360d0400a0fd4f2af552add042d716f1d168', symbol: 'USDG', decimals: 6 }, { address: '0x0bd7d308f8e1639fab988df18a8011f41eacad73', symbol: 'WETH', decimals: 18 }]; }
export const robinhoodStockSource = { name: 'Uniswap V3', kind: 'uni', factory: '0x1f7d7550b1b028f7571e69a784071f0205fd2efa', quoter: '0x33e885ed0ec9bf04ecfb19341582aadcb4c8a9e7', router: '0xcaf681a66d020601342297493863e78c959e5cb2', fees: [100, 500, 3000, 10000] } as const;
export const stockSources = [
  { name: 'Uniswap V3', kind: 'uni', factory: '0x33128a8fc17869897dce68ed026d694621f6fdfd', quoter: '0x3d4e44eb1374240ce5f1b871ab261cd16335b76a', router: '0x2626664c2603336e57b271c5c0b26f421741e481', fees: [100, 500, 3000, 10000] },
  { name: 'Aerodrome Slipstream', kind: 'slip', factory: '0x5e7bb104d84c7cb9b682aac2f3d509f5f406809a', quoter: '0x254cf9e1e6e233aa1ac962cb9b05b2cfeaae15b0', router: '0xbe6d8f0d05cc4be24d5167a3ef062215be6d18a5', fees: [1, 10, 50, 100, 200, 2000] },
  { name: 'Aerodrome Slipstream Caps', kind: 'slip', factory: '0xade65c38cd4849adba595a4323a8c7ddfe89716a', quoter: '0x3d4c22254f86f64b7ec90ab8f7aec1fbfd271c6c', router: '0xcbbb8035cac7d4b3ca7abb74cf7bdf900215ce0d', fees: [1, 10, 50, 100, 200, 2000] },
  { name: 'Aerodrome Slipstream V3', kind: 'slip', factory: '0xf8f2eb4940cfe7d13603dddd87f123820fc061ef', quoter: '0x514c8b5f54112481e28028f1166bd78501089259', router: '0x698cb2b6dd822994581fea6ea4fc755d1363a92f', fees: [1, 10, 50, 100, 200, 2000] },
] as const;
export function sourcesFor(chainId: StockChainId) { return chainId === 8453 ? stockSources : [robinhoodStockSource] as const; }
export const stockClassic = { factory: '0x420dd381b31aef6683db6b902084cb0ffece40da', router: '0xcf77a3ba9a5ca399b7c97c74d54e5b1beb874e43' } as const;
export const stockQuoterAbi = parseAbi(['function quoteExactInput(bytes path,uint256 amountIn) returns (uint256 amountOut,uint160[] sqrtPriceX96AfterList,uint32[] initializedTicksCrossedList,uint256 gasEstimate)']);
export const stockUniAbi = parseAbi(['function exactInput((bytes path,address recipient,uint256 amountIn,uint256 amountOutMinimum) params) payable returns (uint256 amountOut)', 'function multicall(uint256 deadline,bytes[] data) payable returns (bytes[] results)']);
export const stockSlipAbi = parseAbi(['function exactInput((bytes path,address recipient,uint256 deadline,uint256 amountIn,uint256 amountOutMinimum) params) payable returns (uint256 amountOut)']);
export const stockClassicAbi = parseAbi(['function getAmountsOut(uint256 amountIn,(address from,address to,bool stable,address factory)[] routes) view returns (uint256[] amounts)', 'function swapExactTokensForTokens(uint256 amountIn,uint256 amountOutMin,(address from,address to,bool stable,address factory)[] routes,address to,uint256 deadline) returns (uint256[] amounts)']);
export const stockFactoryAbi = (kind: 'uni' | 'slip') => parseAbi([`function getPool(address,address,${kind === 'uni' ? 'uint24' : 'int24'}) view returns (address)`]);
export function encodeStockPath(tokens: readonly Address[], fees: readonly number[]): Hex {
  if (tokens.length !== fees.length + 1 || fees.length < 1 || fees.length > 2 || !tokens.every(token => isAddress(token)) || !fees.every(f => Number.isInteger(f) && f > 0 && f < 2 ** 24)) throw Error('Invalid stock swap path.');
  return ('0x' + tokens.map((token, index) => token.slice(2).toLowerCase() + (index < fees.length ? fees[index].toString(16).padStart(6, '0') : '')).join('')) as Hex;
}
export function stockMinimum(amountOut: bigint, bps: number) {
  if (!Number.isInteger(bps) || bps < 1 || bps > 300 || amountOut <= 0n) throw Error('Invalid amount or slippage.');
  return amountOut * BigInt(10000 - bps) / 10000n;
}
export function validateStockQuote(quote: StockQuote, expected: { chainId: StockChainId; stock: string; tokenIn: string; tokenOut: string; recipient: string; amountIn: bigint; slippageBps: number }, now = Date.now()) {
  const same = (a: string, b: string) => typeof a === 'string' && typeof b === 'string' && a.toLowerCase() === b.toLowerCase();
  if (![8453, 4663].includes(quote.chainId) || quote.chainId !== expected.chainId || !isAddress(quote.recipient) || /^0x0{40}$/i.test(quote.recipient) || !same(quote.stock, expected.stock) || !same(quote.tokenIn, expected.tokenIn) || !same(quote.tokenOut, expected.tokenOut) || !same(quote.recipient, expected.recipient) || quote.amountIn !== String(expected.amountIn) || quote.slippageBps !== expected.slippageBps || expected.amountIn <= 0n || expected.amountIn >= 2n ** 256n || same(quote.tokenIn, quote.tokenOut)) throw Error('The quote does not match this wallet, token pair or amount.');
  const isBuy = same(quote.tokenOut, quote.stock), isSell = same(quote.tokenIn, quote.stock);
  const payments = paymentsFor(quote.chainId);
  if (isBuy === isSell || !payments.some(p => same(p.address, isBuy ? quote.tokenIn : quote.tokenOut))) throw Error('Unsupported stock/payment pair.');
  if (!Number.isSafeInteger(quote.createdAt) || now - quote.createdAt >= 20000 || quote.createdAt > now + 1000 || !Number.isSafeInteger(quote.deadline) || quote.deadline * 1000 <= now || quote.deadline * 1000 > now + 181000) throw Error('Quote expired. Request a fresh review.');
  if (!/^[1-9]\d{0,77}$/.test(quote.amountOut) || BigInt(quote.amountOut) >= 2n ** 256n || !/^[1-9]\d{0,77}$/.test(quote.minAmountOut) || BigInt(quote.minAmountOut) !== stockMinimum(BigInt(quote.amountOut), quote.slippageBps)) throw Error('Invalid minimum received.');
  if (quote.kind === 'classic') {
    if (quote.chainId !== 8453 || !same(quote.router, stockClassic.router) || quote.protocol !== 'Aerodrome Classic' || !Array.isArray(quote.routes) || quote.routes.length < 1 || quote.routes.length > 2 || !same(quote.routes[0].from, quote.tokenIn) || !same(quote.routes.at(-1)!.to, quote.tokenOut)) throw Error('Invalid Aerodrome route.');
    quote.routes.forEach((r, i) => { if (!isAddress(r.from) || !isAddress(r.to) || typeof r.stable !== 'boolean' || !same(r.factory, stockClassic.factory) || (i > 0 && (!same(r.from, quote.routes[i - 1].to) || !stockPayments.some(p => same(p.address, r.from))))) throw Error('Unsupported route hop.'); });
  } else {
    const source = sourcesFor(quote.chainId).find(s => same(s.router, quote.router) && s.kind === quote.kind && s.name === quote.protocol);
    if (!source || !/^0x[\da-f]+$/i.test(quote.path) || ![88, 134].includes(quote.path.length) || !same('0x' + quote.path.slice(2, 42), quote.tokenIn) || !same('0x' + quote.path.slice(-40), quote.tokenOut)) throw Error('Unsupported router or token path.');
    for (let start = 42; start < quote.path.length; start += 46) { const fee = Number.parseInt(quote.path.slice(start, start + 6), 16); if (!(source.fees as readonly number[]).includes(fee)) throw Error('Unsupported pool fee.'); if (start + 46 < quote.path.length && !payments.some(p => same(p.address, '0x' + quote.path.slice(start + 6, start + 46)))) throw Error('Unsupported intermediary token.'); }
  }
}
export function stockSwapData(quote: StockQuote): Hex {
  const common = { path: quote.path, recipient: quote.recipient, amountIn: BigInt(quote.amountIn), amountOutMinimum: BigInt(quote.minAmountOut) };
  if (quote.kind === 'uni') { const call = encodeFunctionData({ abi: stockUniAbi, functionName: 'exactInput', args: [common] }); return encodeFunctionData({ abi: stockUniAbi, functionName: 'multicall', args: [BigInt(quote.deadline), [call]] }); }
  if (quote.kind === 'slip') return encodeFunctionData({ abi: stockSlipAbi, functionName: 'exactInput', args: [{ ...common, deadline: BigInt(quote.deadline) }] });
  return encodeFunctionData({ abi: stockClassicAbi, functionName: 'swapExactTokensForTokens', args: [common.amountIn, common.amountOutMinimum, quote.routes, quote.recipient, BigInt(quote.deadline)] });
}
