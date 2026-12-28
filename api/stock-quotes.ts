import type { ServerResponse } from 'node:http';
import { ApiError, boundary, fail, jsonBody, send, upstream, requireStockRegion, type ApiRequest } from '../src/lib/server-upstream.js';
import { identifyStock, stockPrice } from '../src/lib/stock-registry-server.js';

const address = (value: unknown): value is string => typeof value === 'string' && /^0x[\da-fA-F]{40}$/.test(value);
export default async function handler(req: ApiRequest, res: ServerResponse) {
  try {
    boundary(req);
    requireStockRegion(req);
    if (req.method !== 'POST') throw new ApiError(405, 'Method not allowed.');
    const body = await jsonBody(req);
    const { provider, chainId, token, wallet, amount, side } = body;
    if (!['uniswap','relay'].includes(String(provider)) || !Number.isSafeInteger(chainId) || !address(token) || !address(wallet) || /^0x0{40}$/.test(wallet) || !['buy','sell'].includes(String(side)) || typeof amount !== 'string' || !/^[1-9]\d{0,77}$/.test(amount) || BigInt(amount) >= 2n ** 256n) throw new ApiError(400, 'Invalid quote parameters.');
    const stock = await identifyStock(chainId as number, token);
    if (!stock) throw new ApiError(400, 'Verified stock-token deployment required.');
    if ((await stockPrice(stock, chainId as number, token)).halted) throw new ApiError(403, 'Issuer trading is halted.');
    const native = '0x0000000000000000000000000000000000000000';
    const tokenIn = side === 'buy' ? native : token, tokenOut = side === 'buy' ? token : native;
    if (provider === 'uniswap') {
      const key = process.env.UNISWAP_API_KEY;
      if (!key) throw new ApiError(503, 'Uniswap API key is not configured.');
      const headers = { 'x-api-key': key, 'Content-Type': 'application/json', Accept: 'application/json', 'x-universal-router-version': '2.2.0' };
      const permissions = await upstream<{results: {token:string;isPermissioned:boolean;isAllowlisted?:boolean}[]}>('https://trade-api.gateway.uniswap.org/v1/permissions', {method:'POST',headers,body:JSON.stringify({walletAddress:wallet,chainId,tokens:[token]})});
      const result = permissions.results?.find(r => r.token?.toLowerCase() === token.toLowerCase());
      if (!result || (result.isPermissioned && !result.isAllowlisted)) throw new ApiError(403, 'Uniswap reports this wallet is not eligible for the token.');
      const quote = await upstream<{routing?:string;quote?:{output?:{amount?:string}};txFailureReason?:string}>('https://trade-api.gateway.uniswap.org/v1/quote', {method:'POST',headers,body:JSON.stringify({type:'EXACT_INPUT',amount,tokenIn,tokenOut,tokenInChainId:chainId,tokenOutChainId:chainId,swapper:wallet,slippageTolerance:0.5})});
      if (quote.txFailureReason || !quote.quote) throw new ApiError(422, 'Uniswap could not simulate an eligible route.');
      send(res,200,{provider, routing:quote.routing, amountOut:quote.quote.output?.amount ?? null}); return;
    }
    const key = process.env.RELAY_API_KEY;
    if (!key) throw new ApiError(503, 'Relay API key is not configured.');
    const quote = await upstream<{requestId?:string;details?:{currencyOut?:{amount?:string;minimumAmount?:string}}}>('https://api.relay.link/quote/v3', {method:'POST',headers:{'x-api-key':key,'Content-Type':'application/json'},body:JSON.stringify({user:wallet,recipient:wallet,originChainId:chainId,destinationChainId:chainId,originCurrency:tokenIn,destinationCurrency:tokenOut,amount,tradeType:'EXACT_INPUT',useDepositAddress:false})});
    if (!quote.requestId || !quote.details?.currencyOut?.amount) throw new ApiError(422, 'Relay returned no executable quote.');
    send(res,200,{provider,amountOut:quote.details.currencyOut.amount,minimumAmount:quote.details.currencyOut.minimumAmount ?? null});
  } catch(error) { fail(res,error); }
}
